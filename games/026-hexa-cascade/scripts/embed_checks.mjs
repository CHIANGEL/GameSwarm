// Exercise a cold, unfocused game inside a real host document. No focus(),
// synthetic DOM gestures, preload click, or game-state injection is used.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium,devices}=createRequire(import.meta.url)('playwright');
const dir=process.env.EMBED_DIST||'dist';
const files=readdirSync(resolve(dir,'assets')).filter(f=>f.endsWith('.js'));
assert.equal(files.length,1);
const digest=()=>createHash('sha256').update(readFileSync(resolve(dir,'assets',files[0]))).digest('hex');
const report={jsSha256:digest(),browser:'Playwright Chromium',views:[],errors:[]};
const output='node_modules/qa14/embed-'+report.jsSha256.slice(0,10);
mkdirSync(output,{recursive:true});

const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.ico':'image/x-icon'};
const origin=s=>'http://127.0.0.1:'+s.address().port;
async function serve(){
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    res.setHeader('Cache-Control','no-store');
    if(path.startsWith('/host/')){
      const sandbox=path==='/host/sandbox'?'sandbox="allow-scripts allow-downloads"':'';
      res.setHeader('Content-Type','text/html');
      res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+
        '<style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}</style>'+
        '<iframe src="'+origin(game)+'/" allow="autoplay; fullscreen" '+sandbox+'></iframe>');
      return;
    }
    const file=resolve(dir,path==='/'?'index.html':'.'+path);
    if(!file.startsWith(resolve(dir)+'/') || !(extname(file) in mime))return res.writeHead(404).end();
    // Opaque sandbox origins need CORS for module scripts and local fonts.
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('Content-Type',mime[extname(file)]);
    try {res.end(readFileSync(file));}catch{res.writeHead(404).end();}
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  return server;
}
const game=await serve(),host=await serve();
const browser=await chromium.launch({channel:'chromium',args:['--no-sandbox']});

function observe(){
  window.inputs=[];
  window.addEventListener('pointermove',e=>{if(e.buttons===1)window.lastMove=[e.clientX,e.clientY];},true);
  for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture','blur','focus','resize']){
    window.addEventListener(type,e=>{
      const d=window.__GAME_DEBUG__;
      if(!d || type==='focus' && e.target!==window || type==='blur' && e.target!==window)return;
      window.inputs.push({type,ms:Math.round(performance.now()),trusted:e.isTrusted,dpr:devicePixelRatio,size:[innerWidth,innerHeight],
        focus:document.hasFocus(),paused:d.getState().paused,target:e.target.id,pointer:e.pointerType,
        position:e.pointerType?[e.clientX,e.clientY]:undefined,
        lastMove:type==='pointerup'?window.lastMove:undefined});
    },true);
  }
  // Measure the visible tutorial hand even before the iframe has focus.
  const proto=CanvasRenderingContext2D.prototype,fill=proto.fill;
  window.tips=[];
  proto.fill=function(...args){
    if(this.canvas.id==='game-canvas' && args[0] instanceof Path2D){
      const m=this.getTransform(),r=this.canvas.getBoundingClientRect();
      window.tips.push({x:m.e*r.width/this.canvas.width,y:m.f*r.height/this.canvas.height});
    }
    return fill.apply(this,args);
  };
}

async function run(mode,touch){
  const viewport=touch?{width:390,height:844}:{width:1280,height:720};
  const input=touch?'touch':'mouse',embedded=mode!=='direct';
  const tag=mode+'-'+input;
  const view={mode,input,viewport,gestures:[],pauses:[],errors:[]};
  report.views.push(view);
  const ctx=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,
    ...(touch?{userAgent:devices['Pixel 5'].userAgent,deviceScaleFactor:2}:{})});
  const p=await ctx.newPage();
  const cdp=await ctx.newCDPSession(p);
  p.on('pageerror',e=>view.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')view.errors.push(m.text());});
  // Page-level screenshots can rescale Chromium's out-of-process sandbox
  // between touchMove and touchEnd. Read the canvas without a viewport override.
  const shot=async name=>{
    const image=await frame.evaluate(()=>document.querySelector('#game-canvas').toDataURL('image/jpeg',.9));
    writeFileSync(output+'/'+tag+'-'+name+'.jpg',Buffer.from(image.split(',')[1],'base64'));
  };
  const press=async(type,point)=>{
    if(touch)return cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:point?
      [{...point,id:1,radiusX:6,radiusY:6}]:[]});
    if(point)await p.mouse.move(point.x,point.y);
    if(type==='Start')await p.mouse.down();
    if(type==='End')await p.mouse.up();
  };
  const tap=async(x,y)=>{await press('Start',{x,y});await press('End');};
  let frame;
  try {
    await p.addInitScript(observe);
    await p.goto(embedded?origin(mode==='cross'?host:game)+'/host/'+mode:origin(game)+'/');
    frame=embedded?p.frames()[1]:p.mainFrame();
    await frame.waitForFunction(()=>!!window.__GAME_DEBUG__,null,{timeout:6000});
    const state=()=>frame.evaluate(()=>window.__GAME_DEBUG__.getState());
    const idle=()=>frame.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy,null,{timeout:10000});
    const snap=()=>frame.evaluate(()=>{
      const d=window.__GAME_DEBUG__,g=d.getState(),t=d.getTelemetry();
      return {focus:document.hasFocus(),visible:!document.hidden,paused:g.paused,muted:t.muted,haptics:t.haptics,
        moves:g.moves,queues:g.queuesRemaining,elapsed:g.elapsedSec,score:g.score,step:g.step,
        selected:g.selected,hover:g.hover,audio:d.getAudioLog().length,buzz:d.getHapticsLog().length};
    });
    const button=async selector=>{
      const box=await frame.locator(selector).boundingBox();
      assert(box);
      await tap(box.x+box.width/2,box.y+box.height/2);
    };
    await sleep(900);
    view.before=await snap();
    view.hostInitial=await p.evaluate(()=>({active:document.activeElement.tagName,focus:document.hasFocus()}));
    view.initial=await frame.evaluate(()=>{
      let storage;
      try {storage=localStorage.length;}catch(e){storage=e.name;}
      const tips=window.tips;
      const travel=tips.length?Math.max(...tips.map(v=>Math.hypot(v.x-tips[0].x,v.y-tips[0].y))):0;
      return {storage,dpr:devicePixelRatio,adapter:window.__GAME_DEBUG__.save.meta().adapter,
        tips:tips.length,travel,presses:window.inputs.filter(e=>e.type==='pointerdown').length};
    });
    assert(view.before.visible && view.before.focus===!embedded && !view.initial.presses);
    assert(view.hostInitial.focus && view.hostInitial.active!=='IFRAME');
    if(mode==='sandbox')assert.equal(view.initial.storage,'SecurityError');
    if(embedded)assert(view.before.paused && view.before.muted && !view.before.haptics);
    const drag=async(from,to,slot,at)=>{
      const before=await state();
      const ups=await frame.evaluate(()=>window.inputs.filter(e=>e.type==='pointerup').length);
      await press('Start',from);
      await sleep(44);
      for(let j=1;j<=10;j++){
        await press('Move',{x:from.x+(to.x-from.x)*j/10,y:from.y+(to.y-from.y)*j/10});
        await sleep(16);
      }
      const held=await snap();
      if(!view.gestures.length)await shot('held');
      await press('End');
      // CDP can acknowledge input on the outer target before the sandbox
      // process has delivered the event. Wait for that exact trusted up.
      await frame.waitForFunction(n=>window.inputs.filter(e=>e.type==='pointerup').length===n+1,ups,{timeout:1500});
      const after=await state();
      const accepted=after.moves===before.moves+1;
      view.gestures.push({from,to,slot,at,held,accepted,visibleStacks:after.queuesRemaining,movesLeft:after.movesLeft});
      if(accepted){
        assert.equal(held.selected,slot);
        assert.equal(held.hover,at);
        assert(held.focus && !held.paused && !held.muted && held.haptics);
        assert.deepEqual(after.queues[slot].slice(0,2),before.queues[slot].slice(1));
        assert(after.queues[slot][2].length>0);
        assert.equal(after.queuesRemaining,12);
        assert.equal(after.movesLeft,before.movesLeft-1);
      }
      return accepted;
    };
    // Use the exact first-drag coordinates from the original P1 reproduction.
    const from=touch?{x:145,y:605}:{x:594,y:509};
    const to=touch?{x:192,y:409}:{x:636,y:309};
    const first=await drag(from,to,1,9);
    if(!first){
      // Retain negative-control data and fail even if a later drag recovers.
      for(let n=1;n<(touch?3:2);n++)if(await drag(from,to,1,9))break;
      throw new Error('Initial drag rejected');
    }
    assert(view.initial.travel>20,'Tutorial hand did not move before focus');
    await idle();
    const one=await state();
    assert.equal(one.pops[0].count,14);
    assert.equal(one.pops[0].at,9);
    const second=touch?{x:123,y:307}:{x:563,y:199};
    assert(await drag(from,second,1,0));
    await idle();
    const two=await state();
    assert.equal(two.pops[one.pops.length].count,12);
    assert.equal(two.pops[one.pops.length].at,0);
    assert.equal(two.moves,2);
    view.pops=two.pops.map(e=>e.count);
    await shot('two');
    const pause=async label=>{
      await sleep(85);
      const begin=await snap();
      await sleep(310);
      const end=await snap();
      view.pauses.push({label,begin,end});
      assert(begin.paused && begin.muted && !begin.haptics && begin.visible);
      assert.equal(begin.selected,-1);
      if(label==='host')assert(!begin.focus);
      assert.deepEqual(begin,end);
    };
    if(embedded){
      // The host covers no pixels during the first two drags. Only now expose
      // a small parent hit area and leave focus there until the next gesture.
      await p.evaluate(()=>{
        const b=document.createElement('button');
        b.style.cssText='position:fixed;bottom:0;left:0;width:72px;height:40px';
        b.textContent='Host';
        document.body.append(b);
      });
      await tap(35,viewport.height-20);
      await pause('host');
      assert.equal(await p.evaluate(()=>document.activeElement.tagName),'BUTTON');
    }
    const hinted=async()=>{
      const g=await state();
      const {slot,at}=g.hint;
      const a=g.slots[slot],b=g.cells[at];
      assert(await drag({x:a.x,y:a.y-12},{x:b.x,y:b.y+g.dragOffset[input]},slot,at));
    };
    await hinted();
    assert.equal((await state()).moves,3);
    await button('#help');
    await frame.waitForSelector('#resume',{timeout:2000});
    await pause('rules');
    await button('#resume');
    await idle();
    const resumed=await snap();
    assert(resumed.focus && !resumed.paused && !resumed.muted && resumed.haptics && resumed.moves===3);
    if(embedded){
      await tap(35,viewport.height-20);
      await pause('host');
    }
    await hinted();
    await idle();
    view.after=await snap();
    assert.equal(view.after.moves,4);
    assert.equal(view.after.queues,12);
    assert.equal(await frame.evaluate(()=>window.__GAME_DEBUG__.getTelemetry().misdrops),0);
    await p.screenshot({path:output+'/'+tag+'-final.jpg',quality:90});
    assert.deepEqual(view.errors,[]);
    console.log('PASS',tag,view.pops,view.after.moves);
  } finally {
    if(frame){
      view.events=await frame.evaluate(()=>window.inputs).catch(()=>[]);
      const down=view.events.filter(x=>x.type==='pointerdown' && x.target==='game-canvas');
      view.trusted=down.length===view.gestures.length && down.every(e=>e.trusted && e.pointer===input);
      writeFileSync(output+'/'+tag+'.json',JSON.stringify(view,null,2));
    }
    await ctx.close();
  }
}

try {
  for(const mode of ['sandbox','same','cross','direct']){
    await Promise.all([false,true].map(async touch=>{
      try {await run(mode,touch);}
      catch(e){
        console.error(mode,touch?'touch':'mouse',e);
        report.errors.push({mode,touch,error:String(e)});
      }
    }));
  }
  assert.equal(digest(),report.jsSha256);
  writeFileSync(output+'/results.json',JSON.stringify(report,null,2)+'\n');
  assert.deepEqual(report.errors,[]);
  assert(report.views.length===8 && report.views.every(v=>v.trusted));
  if(dir==='dist')writeFileSync('qa_report/embed_checks.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS',report.jsSha256);
} finally {
  await browser.close();
  for(const server of [host,game])server.close();
}
