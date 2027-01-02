// Real mouse and CDP touch input. Sample the displayed canvas and record both
// sides of the same trusted pointerup, before a cascade can alter the new pile.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const base='http://127.0.0.1/snap/';
const digest=()=>{
  const files=readdirSync('dist/assets').filter(f=>f.endsWith('.js'));
  assert.equal(files.length,1);
  return createHash('sha256').update(readFileSync(resolve('dist/assets',files[0]))).digest('hex');
};
const report={jsSha256:digest(),views:[],errors:[]};

// A bright rim must survive in all directions, including directly under a
// centred drag. The red queue head must still be legible inside either rim.
function pixels({cell,gold}){
  const canvas=document.querySelector('#game-canvas');
  const dpr=canvas.width/canvas.clientWidth;
  const {cells}=window.__GAME_DEBUG__.getState();
  const u=(cells[1].x-cells[0].x)*dpr;
  const r=Math.round(u*1.2),side=2*r;
  const {x,y}=cells[cell];
  const {data}=canvas.getContext('2d').getImageData(Math.round(x*dpr)-r,Math.round(y*dpr)-r,side,side);
  const rim=gold?[255,148,9]:[0,139,217];
  const arcs=new Set();
  let outline=0,red=0,tether=0;
  for(let i=0;i<side*side;i++){
    const dx=(i%side-r)/u,dy=(Math.floor(i/side)-r)/u;
    const d=Math.hypot(dx,dy);
    const j=i*4;
    if(d>.425 && d<.675 && rim.every((v,k)=>Math.abs(v-data[j+k])<14)){
      outline++;
      arcs.add(Math.floor((Math.atan2(dy,dx)+Math.PI)*6/Math.PI)%12);
    }
    if(!gold && dx<-.74 && dx>-1.15 && Math.abs(dy)<.06 &&
        Math.min(data[j],data[j+1],data[j+2])>245)tether++;
    if(d<.27 && data[j]>data[j+1]+50 && data[j+2]>data[j+1]-38)red++;
  }
  return {arcs:arcs.size,rimPixels:outline,ghostPixels:red,unitPx:Math.round(u),...(gold?{}:{tetherPixels:tether})};
}

async function run(touch){
  const viewport=touch?{width:390,height:844}:{width:1280,height:720};
  const input=touch?'touch':'mouse';
  const p=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
  const result={viewport,input,previews:[],pixels:{},drops:[],cancels:[]};
  report.views.push(result);
  p.on('pageerror',e=>report.errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await p.route('**/*',route=>{
    const url=route.request().url();
    assert(url.startsWith(base));
    return route.fulfill({path:resolve('dist',url.slice(base.length)||'index.html')});
  });
  await p.goto(base);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  if(await p.isVisible('#skip'))await (touch?p.tap('#skip'):p.click('#skip'));
  await p.evaluate(()=>{
    const read=()=>window.__GAME_DEBUG__.getState();
    document.addEventListener('pointerup',event=>{
      if(event.target.id==='game-canvas')window.release={type:event.pointerType,trusted:event.isTrusted,before:read()};
    },true);
    document.addEventListener('pointerup',event=>{
      if(event.target.id==='game-canvas')window.release.after=read();
    });
  });
  const session=await p.context().newCDPSession(p);
  const finger=(type,point)=>session.send('Input.dispatchTouchEvent',{type,
    touchPoints:point?[{x:point.x,y:point.y,id:1,radiusX:8,radiusY:8}]:[]});
  const move=point=>touch?finger('touchMove',point):p.mouse.move(point.x,point.y);
  const down=async point=>{
    if(touch)await finger('touchStart',point);
    else {await move(point);await p.mouse.down();}
  };
  const up=()=>touch?finger('touchEnd'):p.mouse.up();
  const read=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
  const start=await read();
  const {cells,slots,dragOffset}=start;
  const u=cells[1].x-cells[0].x;
  const preview=async(point,expected,raw=false)=>{
    await move(raw?point:{x:point.x,y:point.y+dragOffset[input]});
    const g=await read();
    assert(g.dragAnchor && g.selected>=0);
    if(!raw)assert(Math.hypot(g.dragAnchor.x-point.x,g.dragAnchor.y-point.y)<2);
    assert.equal(g.hover,expected,JSON.stringify({input,expected,hover:g.hover,anchor:g.dragAnchor}));
    result.previews.push(g.hover);
    return g;
  };
  const sample=async(name,cell,gold,visible=true)=>{
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const px=result.pixels[name]=await p.evaluate(pixels,{cell,gold});
    if(!visible){
      assert(px.arcs<4 && px.rimPixels<px.unitPx**2*.01,JSON.stringify({name,px}));
      return;
    }
    if(!gold)assert(px.tetherPixels>px.unitPx**2*.009,JSON.stringify({name,px}));
    if(px.arcs!==12)await p.screenshot({path:'node_modules/'+input+'-'+name+'-rim.png'});
    assert.equal(px.arcs,12,JSON.stringify({name,px}));
    assert(px.rimPixels>px.unitPx**2*.025 && px.ghostPixels>px.unitPx**2*.03,JSON.stringify({name,px}));
  };
  const release=async(at,kind,tap=false)=>{
    await up();
    const {type,trusted,before:a,after:b}=await p.evaluate(()=>window.release);
    assert(trusted && type===input && a.selected>=0);
    assert.equal(a.hover,tap?-1:at);
    assert.equal(b.hover,-1);
    if(at>=0){
      assert.equal(b.moves,a.moves+1);
      assert.deepEqual(b.board[at],a.tray[a.selected]);
      for(const [slot,q] of b.queues.entries()){
        assert(q.length===3 && q.every(stack=>stack.length));
        if(slot===a.selected)assert.deepEqual(q.slice(0,2),a.queues[slot].slice(1));
        else assert.deepEqual(q,a.queues[slot]);
      }
      result.drops.push({kind,at,concurrent:a.animating});
    }else{
      assert.equal(b.moves,a.moves);
      assert.deepEqual(b.queues,a.queues);
      assert.deepEqual(b.board,a.board);
      result.cancels.push(kind);
    }
    return a;
  };
  const shift=(i,x)=>({x:cells[i].x+x*u,y:cells[i].y});
  const ticks=()=>p.evaluate(()=>{
    const d=window.__GAME_DEBUG__;
    return [d.getAudioLog().filter(e=>e.sound==='tick').length,
      d.getHapticsLog().filter(e=>e.kind==='tick' && e.pattern[0]===8).length];
  });
  await down(slots[1]);
  await p.waitForTimeout(120);
  await preview(shift(13,.42),13);
  await p.waitForTimeout(105);
  await preview(shift(13,.45),13);
  assert.deepEqual(await ticks(),[1,1]);
  await preview(shift(13,.58),14);
  result.switchTicks=await ticks();
  assert.deepEqual(result.switchTicks,[2,2]);
  await preview(cells[9],9);
  await preview(cells[8],-1);
  await sample('occupied',9,true,false);
  await preview(shift(8,.47),-1);
  await release(-1,'occupied');
  await p.waitForTimeout(240);
  await down(slots[1]);
  await preview(shift(8,.56),9);
  await preview(slots[2],-1,true);
  await release(-1,'rack');
  await down(slots[1]);
  await preview({x:cells[0].x-1.5*u,y:cells[0].y-.91*u},-1);
  await preview({x:5,y:64},-1,true);
  await release(-1,'outside');
  await down(slots[1]);
  for(const dx of [-.76,-.94,-1.13,-1.31,-1.46])await preview(shift(0,dx),0);
  await sample('edge',0,false);
  await release(0,'edge 1.46u');
  await p.evaluate(()=>window.__GAME_DEBUG__.resetLevel());
  await down(slots[1]);
  const hit=await preview(cells[9],9);
  assert.deepEqual(hit.matchCells,[8,10]);
  await sample('bridge',9,true);
  await release(9,'centred bridge');
  await down(slots[2]);
  const lock=await preview(cells[9],-1);
  assert(lock.lockedCells.includes(9));
  await release(-1,'reserved');
  await down(slots[3]);
  await preview(cells[2],2);
  assert((await release(2,'mid-cascade')).animating);
  await p.evaluate(()=>window.__GAME_DEBUG__.resetLevel());
  await down(slots[1]);await up();
  assert.equal((await read()).selected,1);
  await down(cells[9]);
  await release(9,'two taps',true);
  await p.close();
}
const browser=await chromium.launch({args:['--no-sandbox']});
try {
  for(const mobile of [false,true])await run(mobile);
  assert.deepEqual(report.errors,[]);
  assert.equal(report.jsSha256,digest());
  writeFileSync('qa_report/snap_checks.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
} finally {await browser.close();}
