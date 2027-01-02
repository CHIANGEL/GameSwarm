import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync,mkdirSync,readdirSync,renameSync,existsSync } from 'node:fs';
import { resolve,extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const {chromium}=createRequire(import.meta.url)('playwright');
process.env.FONTCONFIG_FILE=resolve('scripts/fonts.conf');
const tmp='/tmp/open_beta_026-hexa-cascade';
const report='qa_report';
mkdirSync(tmp,{recursive:true});
mkdirSync(report,{recursive:true});
mkdirSync('node_modules/v14',{recursive:true});
const file='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.js'));
const sha256=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const mime={'.css':'text/css','.js':'text/javascript','.html':'text/html','.woff2':'font/woff2'};
const server=createServer((req,res)=>{
  const path=resolve('dist',req.url==='/'?'index.html':'.'+req.url);
  if(!path.startsWith(resolve('dist')+'/')||!existsSync(path))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(readFileSync(path));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({args:['--no-sandbox']});
const audit={file,sha256:sha256(file),
  clock:'Page performance.now() from navigation. WebM starts before navigation and uses its own presentation timestamps.',
  firstFourClearsMsDefinition:'First time a single uninterrupted cascade reached four pops on this page. Not the fourth cumulative pop. See roundClocks for both events by attempt.',
  eventUnit:'Web Audio voices scheduled per second, peak is max envelope gain (not samples)',recordings:{}};
const state=page=>page.evaluate(()=>window.__GAME_DEBUG__.getState());
async function swipe(page,session,mobile,i,move) {
  const g=await state(page);
  const {slot,at}=move||g.hint;
  const a=g.slots[slot],target=g.cells[at];
  const b={x:target.x,y:target.y+g.dragOffset[mobile?'touch':'mouse']};
  const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:8,radiusY:8}]});
  if(mobile) await touch('touchStart',a.x,a.y);
  else {await page.mouse.move(a.x,a.y);await page.mouse.down();}
  const start=Date.now(),total=i===0?485:345+(i%3)*40;
  const samples=9;
  for(let j=1;j<=samples;j++) {
    const t=j/samples;
    await sleep(Math.max(0,t*total-(Date.now()-start)));
    // The opening gesture passes over a nearby socket on the way to the bridge.
    const bend=!i && g.level===1 ? (g.cells[9].x-g.cells[13].x)*1.25 : 13;
    const x=a.x+(b.x-a.x)*t-Math.sin(Math.PI*t)*bend,y=a.y+(b.y-a.y)*t;
    if(mobile) await touch('touchMove',x,y);
    else await page.mouse.move(x,y);
  }
  await sleep(!i?185:i%4===2?125:54);
  await page.waitForFunction(at=>window.__GAME_DEBUG__.getState().hover===at,at,{timeout:1500});
  const aligned=await state(page);
  assert(Math.hypot(aligned.dragAnchor.x-target.x,aligned.dragAnchor.y-target.y)<1);
  if(mobile) await touch('touchEnd');
  else await page.mouse.up();
  const after=await state(page);
  assert.equal(after.moves,g.moves+1);
  for(const [i,q] of g.queues.entries()){
    assert.equal(after.queues[i].length,3);
    if(i===slot){
      assert.deepEqual(after.queues[i].slice(0,2),q.slice(1));
      assert(after.queues[i][2].length);
    }else assert.deepEqual(after.queues[i],q);
  }
  assert.equal(after.movesLeft,g.movesLeft-1);
  return after.overlaps>g.overlaps;
}
const names={desktop:'first_15s_desktop',mobile:'first_15s_mobile',climax:'full_round_climax',wave:'wave_2_5'};
async function capture(label,mobile,round,audioOnly=false){
  const size=mobile?{width:390,height:844}:{width:1280,height:720};
  const finish=label==='finish';
  const name=finish?'first_win_card':names[label],wave=label==='wave';
  const ctx=await browser.newContext({viewport:size,isMobile:mobile,hasTouch:mobile,recordVideo:audioOnly?undefined:{dir:tmp,size}});
  const p=await ctx.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const session=await ctx.newCDPSession(p);
  const video=p.video();
  await p.goto(url,{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  if(wave)await p.evaluate(()=>window.__GAME_DEBUG__.loadLevel(2));
  const start=Date.now();
  const actions=[],results=[];
  await p.evaluate(()=>{
    window.pulses=[];
    window.unlocks=[];
    window.roundClocks=[];
    new MutationObserver(()=>{
      const {level,moves,score,chain,pops}=window.__GAME_DEBUG__.getState();
      const ms=Math.round(performance.now());
      let clock=window.roundClocks.at(-1);
      if(!clock || level!==clock.level || moves<clock.moves){
        clock={level,startMs:ms,moves,observedPops:0};
        window.roundClocks.push(clock);
      }
      clock.moves=moves;
      if(score && pops.length>clock.observedPops){
        clock.observedPops=pops.length;
        clock.firstPopMs??=ms;
        if(pops.length>=4)clock.fourthPopMs??=ms;
        if(chain>=4)clock.fourInOneChainMs??=ms;
      }
    }).observe(document.querySelector('#score'),{childList:true});
    const init=window.__GAME_DEBUG__.getState();
    window.roundClocks.push({level:init.level,startMs:Math.round(performance.now()),moves:init.moves,observedPops:0});
    const meter=document.querySelector('#meter');
    const watch=new MutationObserver(list=>{
      for(const r of list)if(r.target.matches('.mark.lit')){
        const {level,score,movesLeft}=window.__GAME_DEBUG__.getState();
        window.unlocks.push({level,movesLeft,score,rank:Number(r.target.querySelector('b').textContent),ms:Math.round(performance.now())});
      }
    });
    watch.observe(meter,{attributes:true,attributeFilter:['class'],subtree:true});
    let last=-1;
    setInterval(()=>{
      for(const entry of window.__GAME_DEBUG__.getHapticsLog()){
        if(entry.timeMs>last){
          window.pulses.push(entry);
          last=entry.timeMs;
        }
      }
    },250);
  });
  // Deliberately fill the board once to capture the review and replay in context.
  const levels=JSON.parse(readFileSync(report+'/solver_report.json')).levels;
  const wrong=levels[2].weak.lossPath;
  if(wave)assert(wrong.length>0);
  // The debug log is a ring buffer. Read the first 16 seconds before the
  // rest of a long campaign can evict them, without pausing recording.
  let earlyLog,earlyHaptics;
  let retryMs=0,retryDriverMs=0;
  let wins=0;
  while (round?wins<(wave?4:finish?1:2):Date.now()-start<16000){
    if(!earlyLog && Date.now()-start>=16000){
      earlyHaptics=await p.evaluate(()=>window.__GAME_DEBUG__.getHapticsLog());
      earlyLog=await p.evaluate(()=>window.__GAME_DEBUG__.getAudioLog());
      console.log(label,'early audio snapshot',earlyLog.length,earlyLog[0]);
    }
    const g=await state(p);
    const mistake=wave && g.level===3 && !retryMs;
    const next=(mistake?wrong:levels[g.level-1].optRoute)[g.moves];
    if(!g.busy && actions.length && !actions.at(-1).resolved){
      Object.assign(actions.at(-1),{resolved:true,chain:g.chain,spaces:g.spaces,score:g.score});
    }
    if(g.status!=='playing'){
      const {level,overlaps,boardRemaining,queuesRemaining,maxPop,remainingTiles,status,score,bestChain,moves,movesLeft,
        stars,coins,earnedCoins,starThresholds,lossReason}=g;
      const pops=g.pops.map(p=>p.count);
      assert(pops.every(n=>n>=10) && pops.reduce((n,x)=>n+x,0)===score);
      results.push({level,overlaps,boardRemaining,queuesRemaining,maxPop,pops,remainingTiles,status,score,bestChain,moves,
        movesLeft,stars,coins,earnedCoins,starThresholds,lossReason,ms:Math.round(await p.evaluate(()=>performance.now()))});
      if(actions.length)Object.assign(actions.at(-1),{resolved:true,chain:g.chain,spaces:g.spaces,score:g.score});
    }
    if(g.status==='lost'){
      assert(wave && g.level===3 && !retryMs);
      await sleep(890);
      if(!audioOnly)await p.screenshot({path:report+'/review.jpg',quality:91});
      await sleep(1550);
      await p.locator('#retry').evaluate(btn=>{
        window.retryDuration=new Promise(resolve=>{
          let down;
          btn.addEventListener('pointerdown',()=>{down=performance.now();},{once:true});
          btn.addEventListener('click',()=>requestAnimationFrame(()=>resolve(performance.now()-down)),{once:true});
        });
      });
      const now=Date.now();
      await p.locator('#retry').click();
      const fresh=await state(p);
      assert(!fresh.busy && !fresh.moves && fresh.level===3);
      retryDriverMs=Date.now()-now;
      retryMs=await p.evaluate(()=>window.retryDuration);
    } else if (g.status==='won'){
      assert.equal(g.stars,3);
      wins++;
      assert(!g.movesLeft && g.queuesRemaining===12 && g.score===levels[g.level-1].optScore);
      assert(await p.isVisible('#card'));
      if(finish){
        // Explicitly capture the static modal in a separate real-time run.
        // A compositor recording may repeat the previous frame while idle.
        await sleep(1030);
        await p.hover('#download');
        await p.screenshot({path:'node_modules/v14/first-win.jpg',quality:92});
        await sleep(900);
        await p.hover('#next');
      }else if(round){
        await sleep(1080);
        await p.hover('#next');
        await p.screenshot({path:'node_modules/v14/'+label+'-card-'+g.level+'.jpg',quality:91});
      }
      await sleep(round?1650:Math.max(300,Math.min(1230,16000-(Date.now()-start))));
      results.at(-1).nextClickMs=Math.round(await p.evaluate(()=>performance.now()));
      if(!round && Date.now()-start>=16000)break;
      await p.locator('#next').click();
      await sleep(310);
    } else if(next && g.canPlace && g.legalCells.includes(next[1])){
      // Choose moves from the replayable route, then use only real input. No
      // waiting for animation when the next desired destination is available.
      // Include real setup and inspection time in the initial reaction delay.
      // No virtual time or gameplay clock changes are used for the footage.
      const reaction=label==='climax'?810:645;
      const delay=actions.length===0?Math.max(0,reaction-(Date.now()-start)):
        round?365+actions.length%3*85:235+actions.length%3*45;
      await sleep(delay);
      const move={slot:next[0],at:next[1]};
      const concurrent=await swipe(p,session,mobile,actions.length,move);
      actions.push({level:g.level,...move,concurrent,mistake,ms:Math.round(await p.evaluate(()=>performance.now()))});
    } else await sleep(65);
    assert(Date.now()-start<(wave?260000:110000));
  }
  if(round)await sleep(900);
  const data=await p.evaluate(({earlyLog,earlyHaptics})=>{
    const debug=window.__GAME_DEBUG__,tail=debug.getAudioLog(),log=earlyLog||tail;
    const eventsPerSecond=[],audioPeakPerSecond=[];
    for(let i=0;i<=15;i++){
      const notes=log.filter(n=>Math.floor(n.timeMs/1000)===i);
      eventsPerSecond.push(notes.length);
      audioPeakPerSecond.push(Math.max(0,...notes.map(n=>n.gain)));
    }
    const {level,score}=debug.getState();
    return {...debug.getTelemetry(),eventsPerSecond,audioPeakPerSecond,level,score,elapsedMs:performance.now(),hapticEvents:debug.getHapticsLog().length,
      starUnlocks:window.unlocks,roundClocks:window.roundClocks,hapticTrace:window.pulses.map(({timeMs,kind,pattern})=>[timeMs,kind,...pattern]),
      earlyMegaVoices:log.filter(n=>n.sound==='mega'&&n.timeMs<16000).length,
      earlySlideVoices:log.filter(n=>n.sound==='slide'&&n.timeMs<16000).length,
      hoverSounds:log.filter(a=>a.sound==='tick' && a.timeMs<16000),
      hoverHaptics:(earlyHaptics||debug.getHapticsLog()).filter(a=>a.kind==='tick' && a.timeMs<16000),
      logSizeAtEnd:tail.length,oldestRetainedMs:tail[0]?.timeMs,firstNoteMs:log[0]?.timeMs};
  },{earlyLog,earlyHaptics});
  await ctx.close();
  console.log(label,'first audio/input/clear, oldest still retained',data.firstNoteMs,data.timeToFirstInputMs,data.timeToFirstDopamineHitMs,data.oldestRetainedMs);
  assert(data.firstNoteMs>0 && data.firstNoteMs<=data.timeToFirstDopamineHitMs);
  assert.equal(sha256(file),audit.sha256);
  if(audioOnly){
    assert.deepEqual(errors,[]);
    assert.equal(wins,4);
    const recheck={jsSha256:audit.sha256,description:'Separate Lv2-5 audio telemetry run. No video. Navigation clock, early snapshot taken before log eviction.',
      eventUnit:audit.eventUnit,...data,results,errors};
    writeFileSync(report+'/wave_audio_check.json',JSON.stringify(recheck,null,2)+'\n');
    console.log(recheck);
    return;
  }
  const dest=tmp+'/'+name+'.webm';
  renameSync(await video.path(),dest);
  audit.recordings[label]={...data,jsSha256:audit.sha256,overlaps:actions.filter(a=>a.concurrent).length,size,wins,results,retryMs,retryDriverMs,actions,errors,name,videoSha256:sha256(dest)};
  console.log(label,JSON.stringify(audit.recordings[label]));
  writeFileSync(tmp+'/'+name+'.json',JSON.stringify(audit.recordings[label]));
  assert.deepEqual(errors,[]);
  assert(data.timeToFirstDopamineHitMs>0 && data.timeToFirstDopamineHitMs<(wave?10000:3500));
  assert(audit.recordings[label].overlaps>0 && data.hoverSounds.length && data.hoverHaptics.length);
  if(!wave){
    assert(data.firstPopCount>=12 && data.earlyMegaVoices>0 && data.earlySlideVoices>0);
    assert(data.timeToFourthFlipMs>0 && data.timeToFourthFlipMs<4000);
    assert(data.firstFourClearsMs>data.firstDropMs && data.firstFourClearsMs-data.firstDropMs<3500);
  } else {
    assert(retryMs && retryMs<150);
    assert.equal(wins,4);
  }
  if(finish){
    assert.equal(wins,1);
    assert.equal(sha256(dest),audit.recordings[label].videoSha256);
    writeFileSync(report+'/first_win_card.json',JSON.stringify(audit.recordings[label],null,2)+'\n');
  }
}
// Independently recheck the level 2 and 3 card transitions from the wave run.
// This replay is separate from the review footage and never overwrites it.
async function cards(){
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[],checks=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.goto(url);
  await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await p.evaluate(()=>window.__GAME_DEBUG__.loadLevel(2));
  const replay=JSON.parse(readFileSync(report+'/open_beta_audit.json'));
  assert.equal(replay.sha256,audit.sha256);
  for(const level of [2,3]){
    const moves=replay.recordings.wave.actions.filter(a=>a.level===level && !a.mistake);
    for(const [i,m] of moves.entries()){
      await p.waitForFunction(at=>window.__GAME_DEBUG__.getState().legalCells.includes(at),m.at);
      await sleep(i?360:570);
      await swipe(p,null,false,i,m);
    }
    await p.waitForSelector('#card',{state:'visible'});
    const start=await p.evaluate(()=>performance.now());
    await sleep(1050);
    const bounds=await p.locator('#card').boundingBox();
    assert(bounds.width>=380 && bounds.height>=300 && bounds.x>=0 && bounds.y>=0 &&
      bounds.x+bounds.width<=1280 && bounds.y+bounds.height<=720);
    const shot='node_modules/v14/level-'+level+'.jpg';
    await p.screenshot({path:shot,quality:91});
    await sleep(650);
    const g=await state(p);
    assert(g.status==='won' && g.level===level && g.stars===3 && g.moves===moves.length);
    assert(await p.isVisible('#card') && await p.isVisible('#next'));
    const title=await p.locator('#heading').textContent();
    assert.equal(title,'PERFECT!');
    const visibleMs=Math.round(await p.evaluate(()=>performance.now())-start);
    assert(visibleMs>=1200);
    await p.click('#next');
    const next=(await state(p)).level;
    assert.equal(next,level+1);
    checks.push({level,title,bounds,moves:g.moves,score:g.score,remainingTiles:g.remainingTiles,bestChain:g.bestChain,maxPop:g.maxPop,visibleMs,next,screenshotSha256:sha256(shot)});
  }
  await p.close();
  assert.deepEqual(errors,[]);
  assert.equal(audit.sha256,sha256(file));
  writeFileSync(report+'/card_check.json',JSON.stringify({jsSha256:audit.sha256,checks,errors},null,2)+'\n');
}
async function sheet(label){
  const mobile=label==='mobile',width=mobile?182:368,height=mobile?394:207;
  const name='first_15s_'+label;
  const ffmpeg=process.env.PLAYWRIGHT_BROWSERS_PATH+'/ffmpeg-1010/ffmpeg-linux';
  const imgs=[];
  for(let i=0;i<=15;i++) {
    const path=tmp+'/'+name+'-'+i+'.png';
    execFileSync(ffmpeg,['-v','error','-y','-ss',String(i),'-i',tmp+'/'+name+'.webm','-frames:v','1','-vf','scale='+width+':'+height,path]);
    imgs.push('data:image/png;base64,'+readFileSync(path).toString('base64'));
  }
  const p=await browser.newPage();await p.goto(url);
  const jpeg=await p.evaluate(async({imgs,width,height,mobile})=>{
    const canvas=document.createElement('canvas');
    const cols=mobile?8:4;
    canvas.width=cols*width;canvas.height=(height+24)*16/cols;
    const c=canvas.getContext('2d');c.fillStyle='#14384f';c.fillRect(0,0,canvas.width,canvas.height);
    await document.fonts.ready;
    for(let i=0;i<16;i++){
      const img=new Image();img.src=imgs[i];await img.decode();
      const x=(i%cols)*width,y=Math.floor(i/cols)*(height+24);
      c.drawImage(img,x,y+24,width-1,height);
      c.fillStyle='white';c.font='16px Round';c.fillText('t='+String(i).padStart(2,'0')+'s',x+7,y+17);
    }
    for(let quality=.92;quality>.4;quality-=.04){
      const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
      if(data.length*.75<=399999)return data;
    }
  },{imgs,width,height,mobile});
  writeFileSync(report+'/open_beta_10s_'+label+'.jpg',Buffer.from(jpeg,'base64'));
  await p.close();
}
async function screens(){
  let p=await browser.newPage({viewport:{width:1280,height:720}});
  await p.goto(url);await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await p.evaluate(()=>document.fonts.ready);
  const shot=name=>p.screenshot({path:(['cascade','victory'].includes(name)?'node_modules/v14':report)+'/'+name+'.jpg',quality:92});
  await sleep(220);
  await p.click('#skip');
  await swipe(p,null,false,0);
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().chain===1);
  await sleep(199);
  await p.screenshot({path:'cover.jpg',quality:96});
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().chain===3);
  await sleep(180);
  await shot('cascade');
  await p.click('#speed');
  const route=JSON.parse(readFileSync(report+'/solver_report.json')).levels[0].optRoute;
  for(const [slot,at] of route.slice(1)){
    await p.waitForFunction(()=>{const g=window.__GAME_DEBUG__.getState();return !g.busy||g.status==='won';});
    if((await state(p)).status==='won')break;
    await swipe(p,null,false,1,{slot,at});
  }
  await p.waitForSelector('#card');
  assert.equal((await state(p)).stars,3);
  await sleep(1140);
  await shot('victory');
  await p.close();
  p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await p.goto(url);await p.waitForFunction(()=>window.__GAME_DEBUG__);
  await sleep(810);await shot('mobile');
  await p.tap('#help');await shot('rules');
  await p.tap('#resume');
  const g=await state(p),a=g.slots[1],b=g.cells[9];
  const session=await p.context().newCDPSession(p);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:b.x,y:b.y+g.dragOffset.touch}]});
  await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().hover===9);
  await sleep(220);await shot('preview');
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.close();
}
try{
  const mode=process.argv[2]||'all';
  if(mode==='finish')await capture('finish',false,true);
  if(mode==='cards')await cards();
  if(mode==='wave-audio')await capture('wave',false,true,true);
  if(mode in names)await capture(mode,mode==='mobile',mode==='wave'||mode==='climax');
  if(mode==='all'||mode==='screens')await screens();
  if(mode==='all'||mode==='capture'){
    await capture('desktop',false,false);
    await capture('mobile',true,false);
    await capture('climax',false,true);
    await capture('wave',false,true);
  }
  if(mode==='all'||mode==='sheets'||mode==='capture'){
    for(const [label,name] of Object.entries(names)) {
      const record=JSON.parse(readFileSync(tmp+'/'+name+'.json'));
      assert.equal(record.videoSha256,sha256(tmp+'/'+name+'.webm'));
      assert.equal(record.jsSha256,audit.sha256);
      audit.recordings[label]=record;
      if(label==='desktop'||label==='mobile')await sheet(label);
    }
    audit.coverSha256=sha256('cover.jpg');
    writeFileSync(report+'/open_beta_audit.json',JSON.stringify(audit,null,2)+'\n');
  }
} finally {await browser.close();server.close();}
