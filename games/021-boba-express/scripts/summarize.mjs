import {readFileSync, writeFileSync, statSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const load=file=>JSON.parse(readFileSync(file));
const smoke=load('build/smoke/playtest_summary.json');
const progress=load('build/progression.json');
const checks=readFileSync('build/checks.log','utf8');
assert(smoke.allPassed && smoke.results.length===2);
assert.equal(checks.match(/RESULT: PASSED \(0 errors, 0 warning\(s\)\)/g)?.length,2);
assert.equal(checks.match(/PASS 6\/6 /g)?.length,2);
const report={date:smoke.generatedAt,builds:[],smoke:[],chapterTransitions:progress.checkpoints};
for(const dir of ['dist','dist-crazygames']){
  const files=readdirSync(dir,{recursive:true}).map(f=>dir+'/'+f).filter(f=>statSync(f).isFile()).sort();
  const manifest=files.map(file=>({file,bytes:statSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')}));
  const js=manifest.find(f=>f.file.endsWith('.js')).sha256;
  assert.equal(progress.hash,js);
  assert(checks.includes(js));
  assert.equal(js,load('qa_report/audio_probe.json').sha256);
  report.builds.push({dir,bytes:manifest.reduce((n,f)=>n+f.bytes,0),manifest,preflight:{errors:0,warnings:0},saveSDK:'6/6'});
}
for(const {viewport,size,consoleErrors,pageErrors,failedRequests,actionsTakenCount,finalState,passed} of smoke.results){
  assert(actionsTakenCount>0 && finalState.served+finalState.orders.length>0);
  report.smoke.push({viewport,size,consoleErrors,pageErrors,failedRequests,actionsTakenCount,passed});
}
writeFileSync('qa_report/build_checks.json',JSON.stringify(report,null,2)+'\n');
