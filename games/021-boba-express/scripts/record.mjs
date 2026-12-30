import {mkdirSync,writeFileSync,readFileSync,renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {run,desktop,mobile,js,hash} from './browser.mjs';

const dir='/tmp/open_beta_021-boba-express';
const ffmpeg=process.env.PLAYWRIGHT_BROWSERS_PATH+'/ffmpeg-1010/ffmpeg-linux';
mkdirSync(dir,{recursive:true});
mkdirSync('qa_report',{recursive:true});

async function record(browser,url,mode){
  const touch=mode==='mobile', full=mode==='climax';
  const size=touch?mobile:desktop;
  const name=full?'full_round_climax':'first_15s_'+mode;
  const ctx=await browser.newContext({viewport:size,hasTouch:touch,isMobile:touch,recordVideo:{dir,size}});
  const page=await ctx.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const video=page.video();
  const start=performance.now();
  await page.goto(url);
  await page.waitForFunction(()=>!!window.__GAME_DEBUG__);
  const rounds=[];
  let next=touch?1450:1200;
  const intervals=[810,530,410,450,690,1080,870,1180,1050,800,1370,1150,780,1020,1180,1060];
  const levels=JSON.parse(readFileSync('qa_report/solver_report.json')).levels;
  const second=[4,7,1,5,3,9,13,2,6,0,8,10,14,11,15,12];
  let step=0, retried=false;
  for(;;){
    const state=await page.evaluate(()=>{
      const d=window.__GAME_DEBUG__,s=d.getState();
      return {now:performance.now(),level:s.level,won:s.status==='won',jam:s.status==='jammed',targets:d.getInteractiveTargets()};
    });
    if(!full && state.now>16600)break;
    if(performance.now()-start>145000)throw Error('No result in 145s');
    if(state.jam){
      assert(state.level===3 && !retried);
      await page.waitForTimeout(1800);
      const tip=await page.innerText('#tip');
      await page.click('#retry');
      const t=await page.evaluate(()=>window.__GAME_DEBUG__.getTelemetry());
      rounds.push({level:3,jamMs:Math.round(state.now),tip,resetMs:t.lastRestartMs});
      retried=true;next=state.now+2850;step=0;continue;
    }
    if(state.won){
      if(!full){await page.waitForTimeout(200);continue;}
      const report=await page.evaluate(()=>window.__GAME_DEBUG__.getTelemetry());
      rounds.push({level:state.level,winMs:Math.round(state.now),firstSnap:report.timeToFirstDopamineHitMs});
      await page.waitForTimeout(1700);
      if(state.level===5)break;
      await page.click('#next');
      next=state.now+2440;
      step=0;
    }else if(state.targets.length && state.now>=next){
      const recipe=levels[state.level-1];
      const path=state.level===2?second:state.level===3&&!retried?recipe.jamPath:recipe.solution;
      const t=state.level===1 ? step===0?state.targets.find(t=>t.id===1):state.targets[(step*7+3)%state.targets.length]
        :state.targets.find(t=>t.id===path[step]);
      assert(t,'unexpected move in '+state.level+' step '+step);
      if(touch)await page.touchscreen.tap(t.x,t.y);
      else await page.mouse.click(t.x,t.y);
      next=state.now+intervals[step++%intervals.length]*(state.level===3&&!retried ? .62 : state.level>1 ? .95 : 1);
    }else await page.waitForTimeout(Math.min(100,Math.max(26,next-state.now)));
  }
  const raw=await page.evaluate(()=>({audio:window.__GAME_DEBUG__.getAudioLog(),...window.__GAME_DEBUG__.getTelemetry()}));
  await ctx.close();
  renameSync(await video.path(),dir+'/'+name+'.webm');
  assert.deepEqual(errors,[]);
  if(full)return {video:name+'.webm',rounds};
  const {timeToInteractiveMs,timeToFirstInputMs,timeToFirstDopamineHitMs,p50FrameMs,p95FrameMs,events,audio}=raw;
  assert(timeToFirstDopamineHitMs>0 && timeToFirstDopamineHitMs<4000);
  const buckets=(list,fn)=>Array.from({length:16},(_,i)=>fn(list.filter(e=>Math.floor(e.timeMs/1000)===i)));
  const result={video:name+'.webm',size,timeToInteractiveMs,timeToFirstInputMs,timeToFirstDopamineHitMs,
    eventsPerSecond:buckets(events,arr=>arr.length),audioPeakPerSecond:buckets(audio,arr=>Math.max(0,...arr.map(e=>e.gain))),
    firstRushMs:events.find(e=>e.kind==='rush')?.timeMs,sealTimesMs:events.filter(e=>e.kind==='snap').map(e=>e.timeMs),
    p50FrameMs,p95FrameMs};
  console.log(mode,result);
  return result;
}

async function mosaic(page,mode) {
  const frames=[];
  for(let second=0;second<16;second++){
    const dest=dir+'/'+mode+second+'.png';
    execFileSync(ffmpeg,['-loglevel','error','-y','-i',dir+'/first_15s_'+mode+'.webm','-ss',String(second),
      '-frames:v','1','-vf','scale='+(mode==='desktop'?'384:216':'195:422'),dest]);
    frames.push('data:image/png;base64,'+readFileSync(dest).toString('base64'));
  }
  const result=await page.evaluate(async frames=>{
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    for(const [i,src] of frames.entries()){
      const img=new Image();img.src=src;await img.decode();
      const w=img.width,h=img.height;
      if(!i){canvas.width=4*w;canvas.height=4*(h+26);}
      const x=i%4*w,y=Math.floor(i/4)*(h+26);
      ctx.drawImage(img,x,y);
      ctx.fillStyle='#512934';ctx.fillRect(x,y+h,w,26);
      ctx.font='bold 17px sans-serif';ctx.fillStyle='#fff6df';
      ctx.fillText('t='+String(i).padStart(2,'0')+'s',x+10,y+h+19);
    }
    for(let q=.92;q>.3;q-=.04){
      const jpg=canvas.toDataURL('image/jpeg',q).split(',')[1];
      if(jpg.length*.75<400000)return jpg;
    }
  },frames);
  writeFileSync('qa_report/open_beta_10s_'+mode+'.jpg',Buffer.from(result,'base64'));
}

await run(async(browser,url)=>{
  const audit={js,sha256:hash,source:'Playwright recordVideo, normal clock, pointer input',
    metrics:'Navigation time origin. First hit = first completed cup seal. Events count game feedback. Audio peak is max scheduled voice gain, not microphone amplitude. Buckets [s,s+1).'};
  const tag=dir+"/recorded.sha256";
  if(process.argv.includes("--sheets"))assert.equal(readFileSync(tag,"utf8"),hash);
  else writeFileSync(tag,hash);
  for(const mode of ['desktop','mobile','climax']){
    const file=dir+'/'+mode+'.json';
    if(process.argv.includes('--sheets'))audit[mode]=JSON.parse(readFileSync(file));
    else {
      audit[mode]=await record(browser,url,mode);
      writeFileSync(file,JSON.stringify(audit[mode]));
    }
  }
  writeFileSync('qa_report/open_beta_audit.json',JSON.stringify(audit,null,2)+'\n');
  const page=await browser.newPage();
  for(const mode of ['desktop','mobile'])await mosaic(page,mode);
});
