// Observe the real Web Audio output in a test page. No production code or buffer substitution.
import assert from 'node:assert/strict';
import {writeFileSync, readFileSync} from 'node:fs';
import {run,desktop,hash} from './browser.mjs';

await run(async(browser,url)=>{
  const page=await browser.newPage({viewport:desktop});
  await page.addInitScript(()=>{
    const original=AudioNode.prototype.connect;
    const stats=window.outputProbe={peak:0,windows:0,nonzero:0,clipped:0,rate:0,quietPeak:0};
    AudioNode.prototype.connect=function(target,...args){
      if(target instanceof AudioDestinationNode){
        const analyser=this.context.createAnalyser();
        analyser.fftSize=2048;
        original.call(this,analyser);
        stats.rate=this.context.sampleRate;
        const samples=new Float32Array(analyser.fftSize);
        setInterval(()=>{
          analyser.getFloatTimeDomainData(samples);
          let peak=0;
          for(const v of samples)peak=Math.max(peak,Math.abs(v));
          stats.peak=Math.max(peak,stats.peak);
          if(peak>=1)stats.clipped++;
          if(peak>.0001)stats.nonzero++;
          if(window.checkSilence)stats.quietPeak=Math.max(stats.quietPeak,peak);
          stats.windows++;
        },16);
      }
      return original.call(this,target,...args);
    };
  });
  await page.goto(url);
  await page.waitForFunction(()=>!!window.__GAME_DEBUG__);
  await page.evaluate(()=>window.__GAME_DEBUG__.loadLevel(30));
  await page.click('#speed');
  const path=JSON.parse(readFileSync('qa_report/solver_report.json')).levels[29].solution;
  for(let i=0;i<38;i++){
    const t=await page.evaluate(id=>window.__GAME_DEBUG__.getInteractiveTargets().find(t=>t.id===id),path[0]);
    if(t){await page.mouse.click(t.x,t.y);path.shift();}
    await page.waitForTimeout(95);
    if(i===12){
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      await page.waitForTimeout(200);
      await page.evaluate(()=>{window.checkSilence=true;});
      await page.waitForTimeout(500);
      await page.evaluate(()=>{window.checkSilence=false;window.dispatchEvent(new Event('focus'));});
    }
  }
  const out=await page.evaluate(()=>({...window.outputProbe,level:window.__GAME_DEBUG__.getState().level,
    served:window.__GAME_DEBUG__.getState().served,voicesLogged:window.__GAME_DEBUG__.getAudioLog().length}));
  console.log(out);
  assert(out.peak>0 && out.served>=3 && out.nonzero>0);
  assert.equal(out.quietPeak,0);
  assert.equal(out.clipped,0);
  writeFileSync('qa_report/audio_probe.json',JSON.stringify({sha256:hash,
    method:'Chromium AnalyserNode, parallel tap before destination. 2048 samples per polling window, approx 16 ms interval. Quiet interval 200–700 ms after blur. No acoustic or hardware measurement.',...out},null,2)+'\n');
});
