// Temporary contact sheets for the reviewer, from the unedited WebMs.
import {mkdirSync,writeFileSync,readFileSync,readdirSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {run,hash} from './browser.mjs';
import assert from 'node:assert/strict';
const videos='/tmp/open_beta_021-boba-express/';
const dir=mkdtempSync('build/review-');
const audit=JSON.parse(readFileSync('qa_report/open_beta_audit.json'));
assert.equal(audit.sha256,hash);
const ffmpeg=process.env.PLAYWRIGHT_BROWSERS_PATH+'/ffmpeg-1010/ffmpeg-linux';
await run(async browser=>{
  const page=await browser.newPage();
  for(const key of ['desktop','mobile','climax']){
    const clip=audit[key].video;
    const size=key==='mobile'?'195:422':'384:216';
    mkdirSync(dir+'/'+key);
    const prefix=dir+'/'+key+'/';
    execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',videos+clip,
      '-r','1','-vf','scale='+size,prefix+'%03d.png']);
    const frames=readdirSync(prefix).sort().map(n=>'data:image/png;base64,'+readFileSync(prefix+n).toString('base64'));
    for(let i=0;i<frames.length;i+=30){
      const data=await page.evaluate(async frames=>{
        const c=document.createElement('canvas');
        const g=c.getContext('2d');
        for(const [i,src] of frames.entries()){
          const img=new Image();img.src=src;await img.decode();
          if(i===0){c.width=5*img.width;c.height=Math.ceil(frames.length/5)*img.height;}
          g.drawImage(img,i%5*img.width,Math.floor(i/5)*img.height);
        }
        return c.toDataURL('image/jpeg',.89).split(',')[1];
      },frames.slice(i,i+30));
      writeFileSync('build/'+key+'-review'+(key==='climax'?'-'+(1+i/30):'')+'.jpg',Buffer.from(data,'base64'));
    }
    console.log(clip,frames.length,'frames sampled, 1 fps');
  }
});
