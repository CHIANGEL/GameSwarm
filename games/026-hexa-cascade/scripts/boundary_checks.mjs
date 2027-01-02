// Keep each release inside the browser viewport, but outside the game iframe.
// Chromium must deliver genuine captured events with out-of-bounds client coords.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync,readdirSync,writeFileSync,statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=resolve(process.env.DIST||'dist');
const out=process.env.QA_OUT||'qa_report';
const output=statSync(out,{throwIfNoEntry:false})?.isDirectory()?resolve(out,'boundary_checks.json'):out;
const digest=()=>{
  const files=readdirSync(resolve(dir,'assets')).filter(f=>f.endsWith('.js'));
  assert.equal(files.length,1);
  return createHash('sha256').update(readFileSync(resolve(dir,'assets',files[0]))).digest('hex');
};
const report={jsSha256:digest(),views:[],errors:[]};
const margin=248;
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  res.setHeader('Cache-Control','no-store');
  if(path==='/'){
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<style>body{margin:0}iframe{position:absolute;inset:'+margin+'px;border:0;width:calc(100vw - '+2*margin+'px);height:calc(100vh - '+2*margin+'px)}</style>'+
      '<iframe src="/index.html"></iframe>');
    return;
  }
  const file=resolve(dir,'.'+path);
  if(!file.startsWith(dir+'/') || !mime[extname(file)])return res.writeHead(404).end();
  res.setHeader('Content-Type',mime[extname(file)]);
  try {res.end(readFileSync(file));}catch{res.writeHead(404).end();}
});

async function run(touch){
  const width=touch?390:1280,height=720;
  const input=touch?'touch':'mouse';
  const view={input,width,height,margin,gestures:[]};
  report.views.push(view);
  const p=await browser.newPage({viewport:{width:width+2*margin,height:height+2*margin},
    isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
  p.on('pageerror',e=>report.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  const f=p.frames()[1];
  await f.waitForFunction(()=>window.__GAME_DEBUG__);
  const box=await p.locator('iframe').boundingBox();
  assert.deepEqual(box,{x:margin,y:margin,width,height});
  const session=await p.context().newCDPSession(p);
  const send=async(type,point)=>{
    const pos=point && {x:point.x+box.x,y:point.y+box.y};
    if(touch)return session.send('Input.dispatchTouchEvent',{type:'touch'+type,
      touchPoints:pos?[{...pos,id:1,radiusX:6,radiusY:6}]:[]});
    if(pos)await p.mouse.move(pos.x,pos.y);
    if(type==='Start')await p.mouse.down();
    if(type==='End')await p.mouse.up();
  };
  if(await f.isVisible('#skip'))await (touch?f.tap('#skip'):f.click('#skip'));
  await f.evaluate(()=>{
    const read=()=>window.__GAME_DEBUG__.getState();
    const sample=e=>({x:e.clientX,y:e.clientY,trusted:e.isTrusted,type:e.pointerType});
    document.addEventListener('pointerdown',()=>{window.trail={};},true);
    document.addEventListener('pointermove',e=>{
      if(e.buttons===1)window.trail.last=sample(e);
    },true);
    document.addEventListener('pointerup',e=>{
      window.trail.up=sample(e);
      window.trail.before=read();
    },true);
    document.addEventListener('pointerup',()=>{window.trail.after=read();});
  });
  const read=()=>f.evaluate(()=>window.__GAME_DEBUG__.getState());
  const state=await read();
  const {cells,slots}=state;
  const over=i=>({x:cells[i].x,y:cells[i].y+state.dragOffset[input]});
  const sides={top:{...over(0),y:-24},left:{...over(7),x:-24},right:{...over(11),x:width+24},
    bottom:{x:slots[1].x,y:height+24}};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const reenter of [false,true])for(const [edge,point] of Object.entries(sides)){
    if((await read()).moves)await f.evaluate(()=>window.__GAME_DEBUG__.resetLevel());
    const start=await read();
    await send('Start',slots[1]);
    await send('Move',over(9));
    const inside=await read();
    await send('Move',point);
    const outside=await read();
    const move=await f.evaluate(()=>window.trail.last);
    if(reenter)await send('Move',over(9));
    await send('End');
    const {up,before,after}=await f.evaluate(()=>window.trail);
    const actual=(event,where)=>event?.trusted && event.type===input &&
      Math.hypot(event.x-where.x,event.y-where.y)<2;
    const unchanged=same(start.board,after.board) && same(start.queues,after.queues) &&
      same(start.tray,after.tray) && start.moves===after.moves && start.movesLeft===after.movesLeft;
    const landed=after.moves===start.moves+1 && after.movesLeft===start.movesLeft-1 &&
      same(after.board[9],start.tray[1]) && same(after.queues[1].slice(0,2),start.queues[1].slice(1));
    const ok=actual(move,point) && actual(up,reenter?over(9):point) &&
      inside.hover===9 && outside.hover===-1 && after.selected===-1 && after.hover===-1 &&
      (reenter?before.hover===9 && landed:before.hover===-1 && unchanged);
    const detail={edge,reenter,move,up,hover:[inside.hover,outside.hover,before.hover,after.hover],
      outsideAnchor:outside.dragAnchor,moveDelta:after.moves-start.moves,unchanged,landed,ok};
    view.gestures.push(detail);
    console.log(input,JSON.stringify(detail));
    if(!ok)report.errors.push(input+' '+edge+(reenter?' re-entry':' cancel'));
  }
  // This is the original costliest failure. A release above the iframe
  // must not spend the last move or prematurely credit the two-star wallet.
  if(!touch){
    const row=JSON.parse(readFileSync('qa_report/solver_report.json')).levels[0];
    await f.evaluate(()=>window.__GAME_DEBUG__.resetLevel());
    await f.click('#speed');
    async function drag(slot,at){
      await send('Start',slots[slot]);await send('Move',over(at));await send('End');
      await f.waitForFunction(()=>!window.__GAME_DEBUG__.getState().animating);
    }
    for(const pair of row.optRoute.slice(0,-1))await drag(...pair);
    const last=await read();
    assert.equal(last.movesLeft,1);
    const [slot,at]=row.optRoute.at(-1);
    await send('Start',slots[slot]);await send('Move',over(0));
    await send('Move',{x:cells[0].x,y:-225});
    const outside=await read();
    await send('End');
    const held=await read();
    assert.equal(outside.hover,-1);
    assert.equal(held.status,'playing');
    for(const key of ['score','board','queues','coins','movesLeft','stars'])assert.deepEqual(held[key],last[key]);
    await drag(slot,at);
    const win=await read();
    assert.equal(win.status,'won');assert.equal(win.stars,3);
    assert.equal(win.score,row.optScore);assert.equal(win.earnedCoins,500);
    view.endgame={exitY:-225,movesLeft:held.movesLeft,score:held.score,beforeCoins:held.coins,
      optScore:win.score,stars:win.stars,earnedCoins:win.earnedCoins};
  }
  await p.close();
}

const browser=await chromium.launch({args:['--no-sandbox']});
try {
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  for(const touch of [false,true])await run(touch);
  assert.equal(report.jsSha256,digest());
  writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  assert.deepEqual(report.errors,[]);
} finally {
  await browser.close();
  server.close();
}
