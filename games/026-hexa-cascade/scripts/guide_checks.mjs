// Follow exactly the drawn fingertip. Neither cell coordinates nor the lift
// are inputs to this gesture. Debug coordinates are used only for assertions.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';

process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=process.env.GUIDE_DIST||'dist';
const files=readdirSync(resolve(dir,'assets')).filter(f=>f.endsWith('.js'));
assert.equal(files.length,1);
const digest=()=>createHash('sha256').update(readFileSync(resolve(dir,'assets',files[0]))).digest('hex');
const report={jsSha256:digest(),method:'Hand Path2D fill transform applied to (0,0), CSS coordinates. Replay the sampled curve without correcting either endpoint.',views:[],errors:[]};
const browser=await chromium.launch({args:['--no-sandbox']});
const url='http://127.0.0.1/guides/';
const legacy={currentLevel:3,highestUnlockedLevel:3,completed:2,bestScore:180,bestChain:5,
  soundEnabled:true,hapticsEnabled:true,tutorialCompleted:true,tutorialVersion:3,fast:false};

// The hand is the only filled Path2D on the game canvas. Record the actual
// matrix at fill time, forwarding the untouched path to the original method.
function captureHand(){
  const proto=CanvasRenderingContext2D.prototype;
  const fill=proto.fill;
  window.handFrames=[];
  proto.fill=function(...args){
    if(this.canvas.id==='game-canvas' && args[0] instanceof Path2D){
      const canvas=this.canvas,b=canvas.getBoundingClientRect();
      const tip=this.getTransform().transformPoint({x:0,y:0});
      window.handFrames.push({x:b.x+tip.x*b.width/canvas.width,y:b.y+tip.y*b.height/canvas.height,ms:performance.now()});
    }
    return fill.apply(this,args);
  };
}

// Locate two real holds separated by a continuous 1.08 s movement. Ignore
// a partial animation after a render reset, and the snap back at loop end.
function tracedGesture(){
  const f=window.handFrames;
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  let start=-1;
  for(let i=1,hold=0;i<f.length;i++){
    const distance=gap(f[i-1],f[i]);
    if(distance>75)start=-1;
    if(distance>.001){hold=i;continue;}
    if(i-hold<2 || f[i].ms-f[hold].ms<45)continue;
    if(start<0)start=hold;
    if(gap(f[start],f[i])<20)continue;
    if(f[hold].ms-f[start].ms>=950 && f[i].ms-f[hold].ms>=120){
      return f.slice(start,i+1);
    }
  }
  return null;
}

async function run(touch,upgrade){
  const viewport=touch?{width:390,height:844}:{width:1280,height:720};
  const context=await browser.newContext({viewport,isMobile:touch,hasTouch:touch,
    storageState:upgrade?{cookies:[],origins:[{origin:new URL(url).origin,localStorage:[
      {name:'gameswarm:026-hexa-cascade:save',value:JSON.stringify({schemaVersion:1,data:legacy})}
    ]}]}:undefined});
  const p=await context.newPage();
  const mode=touch?'touch':'mouse';
  const result={mode,viewport,level:upgrade?3:1,upgrade,steps:[]};
  report.views.push(result);
  try {
    p.on('pageerror',e=>report.errors.push(String(e)));
    p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
    await p.route('**/*',route=>{
      const file=route.request().url();
      assert(file.startsWith(url));
      return route.fulfill({path:resolve(dir,file.slice(url.length)||'index.html')});
    });
    await p.addInitScript(captureHand);
    await p.goto(url);
    await p.waitForFunction(()=>window.__GAME_DEBUG__);
    const session=await context.newCDPSession(p);
    const state=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState());
    const saved=()=>p.evaluate(()=>window.__GAME_DEBUG__.save.get());
    const finger=(type,point)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:point?[{x:point.x,y:point.y,id:1,radiusX:8,radiusY:8}]:[]
    });
    for(let i=0;i<(upgrade?1:2);i++){
      const g=await state();
      assert(g.tutorial && g.upgrade===upgrade && g.level===result.level && g.moves===i);
      assert(await p.isVisible('#skip'));
      const frames=await (await p.waitForFunction(tracedGesture,null,{timeout:8000})).jsonValue();
      const from=frames[0],to=frames.at(-1);
      const log={from,to,frames:frames.length,durationMs:Math.round(to.ms-from.ms)};
      result.steps.push(log);
      if(touch)await finger('touchStart',from);
      else {await p.mouse.move(from.x,from.y);await p.mouse.down();}
      const t0=Date.now();
      // Keep the hand's actual timing while allowing CDP input dispatch time.
      let last=from;
      for(const point of frames.slice(1)){
        if(point!==to && point.ms-last.ms<48)continue;
        await sleep(Math.max(0,point.ms-from.ms-(Date.now()-t0)));
        if(touch)await finger('touchMove',point);
        else await p.mouse.move(point.x,point.y);
        last=point;
      }
      const preview=await state();
      if(touch)await finger('touchEnd');
      else await p.mouse.up();
      const dropped=await state();
      const {slot,at}=g.hint,goal=g.cells[at];
      const drift=preview.dragAnchor?Math.hypot(preview.dragAnchor.x-goal.x,preview.dragAnchor.y-goal.y):Infinity;
      Object.assign(log,{slot,at,goal,selected:preview.selected,hover:preview.hover,anchor:preview.dragAnchor,
        driftPx:drift,accepted:dropped.moves===g.moves+1,visibleStacks:dropped.queuesRemaining,movesLeft:dropped.movesLeft});
      console.log(mode,g.level,i+1,JSON.stringify(log));
      assert(log.accepted && log.selected===slot && log.hover===at && drift<2,'Following fingertip missed target');
      assert.deepEqual(dropped.board[at],g.tray[slot]);
      assert.deepEqual(dropped.queues[slot].slice(0,2),g.queues[slot].slice(1));
      assert(dropped.queues[slot][2].length>0);
      assert.equal(dropped.queuesRemaining,12);
      assert.equal(dropped.movesLeft,g.movesLeft-1);
      if(upgrade)assert(!dropped.upgrade && !dropped.tutorial);
      await p.evaluate(()=>{window.handFrames=[];});
      await p.waitForFunction(()=>!window.__GAME_DEBUG__.getState().busy);
      const end=await state();
      log.pops=end.pops.slice(g.pops.length);
      if(!upgrade){
        assert.equal(log.pops[0].count,[14,12][i]);
        assert.equal(log.pops[0].at,at);
        assert.equal(end.score-g.score,log.pops.reduce((sum,pop)=>sum+pop.count,0));
      }
    }
    assert(!(await state()).tutorial);
    const progress=await saved();
    assert.equal(progress.tutorialVersion,4);
    assert.equal(progress.coins,0);
    if(upgrade){
      const zero=Array(30).fill(0).join(',');
      assert.deepEqual(progress,{...legacy,tutorialVersion:4,coins:0,bestStars:zero,bestCleared:zero});
    }
    const telemetry=await p.evaluate(()=>window.__GAME_DEBUG__.getTelemetry());
    result.misdrops=telemetry.misdrops;
    await p.evaluate(()=>window.__GAME_DEBUG__.save.flush());
    await p.reload();
    await p.waitForFunction(()=>window.__GAME_DEBUG__);
    const next=await state();
    assert(!next.upgrade && !next.tutorial && next.level===result.level);
    assert.deepEqual(await saved(),progress);
    result.reloaded={level:next.level,tutorial:next.tutorial,upgrade:next.upgrade,version:progress.tutorialVersion};
    assert.equal(telemetry.misdrops,0);
  } finally {
    await context.close();
  }
}
try {
  for(const upgrade of [false,true])for(const touch of [false,true]){
    try {await run(touch,upgrade);}
    catch(e){report.errors.push({touch,upgrade,error:String(e)});console.error(e);}
  }
  assert.deepEqual(report.errors,[]);
  assert.equal(report.jsSha256,digest());
  report.upgradeFixture=legacy;
  if(dir==='dist')writeFileSync('qa_report/guide_checks.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS',report.jsSha256);
} finally {
  await browser.close();
}
