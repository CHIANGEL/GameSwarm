// Verify evidence refers to the files that will be distributed.
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const bytes=path=>readFileSync(path);
const json=path=>JSON.parse(bytes(path));
const hash=path=>createHash('sha256').update(bytes(path)).digest('hex');
const results='qa_report/';
const audit=json(results+'open_beta_audit.json');
const solver=json(results+'solver_report.json');
const probe=json(results+'audio_probe.json');
const meta=json('GAME_META.json');
const retry=json(results+'retry_checks.json');
const {builds,smoke}=json(results+'build_checks.json');
const js='assets/'+audit.js;
const digest=hash('dist/'+js);
assert.equal(meta.build_sha256,digest);
const frames=json(results+'frames.json');
assert.equal(frames.sha256,digest);
assert.deepEqual(frames.errors,[]);
assert.deepEqual(frames.rounds.map(r=>r.level),[1,6,12,18,30]);
const campaign=json(results+'campaign.json');
assert.equal(campaign.sha256,digest);
assert.deepEqual(campaign.errors,[]);
assert.equal(campaign.rounds.length,30);
for(const [i,r] of campaign.rounds.entries()){
  const level=solver.levels[i];
  assert(r.level===i+1 && r.wins===1 && r.served===level.trays && r.pearls===level.pearls);
}
assert.equal(retry.sha256,digest);
assert.deepEqual(retry.errors,[]);
assert(retry.cases.every(c=>c.throughTwoFramesMs<300 && c.tip.includes('column')));
assert.equal(audit.sha256,digest);
assert.deepEqual(audit.climax.rounds.filter(r=>r.winMs).map(r=>r.level),[1,2,3,4,5]);
assert(audit.climax.rounds.some(r=>r.level===3 && r.jamMs && r.resetMs<300));
assert(smoke.length===2 && smoke.every(s=>s.passed && s.actionsTakenCount>0));
assert.equal(builds.length,2);
for(const b of builds){
  assert.equal(b.preflight.errors+b.preflight.warnings,0);
  assert.equal(b.saveSDK,'6/6');
  for(const f of b.manifest)assert.equal(hash(f.file),f.sha256,f.file);
}
assert.equal(probe.sha256,digest);
assert.equal(probe.clipped+probe.quietPeak,0);
assert.equal(hash('dist-crazygames/'+js),digest);
assert.equal(solver.levels.length,meta.levels);
assert.equal(meta.levels,30);
assert(solver.levels.every(r=>r.hzIdentical && r.singleSettlement && r.solvable &&
  r.weakTrials===500 && r.smartTrials===500 && r.smartWinRate>=solver.smartFloor[r.waveTier] &&
  r.weakWinRate>=solver.bands[r.waveTier][0] && r.weakWinRate<=solver.bands[r.waveTier][1]));
assert(solver.waveReversals>=8 && solver.lv2_10_weak_avg<=.48);
assert.equal(solver.crashes+solver.deadlocks,0);
for(const platform of ['desktop','mobile']){
  const a=audit[platform];
  const seen=retry.cases.filter(c=>c.platform===platform).map(c=>c.level);
  assert.deepEqual(seen,Array.from({length:29},(_,i)=>i+2));
  assert(a.timeToInteractiveMs<=a.timeToFirstInputMs && a.timeToFirstInputMs<a.timeToFirstDopamineHitMs);
  assert(a.timeToFirstDopamineHitMs<4000);
  assert.equal(a.timeToFirstDopamineHitMs,meta.time_to_first_dopamine_hit_ms[platform]);
  assert.equal(a.eventsPerSecond.length,16);
  assert.equal(a.audioPeakPerSecond.length,16);
  assert(statSync(results+'open_beta_10s_'+platform+'.jpg').size<=400000);
}
for(const [name,verdict,score] of [
  ['OPEN_BETA_REPORT.md','OPEN_BETA_CERTIFIED',meta.open_beta_score],
  ['INTERNAL_PLAYTEST_REPORT.md','PLAYTEST_CERTIFIED',meta.playtest_score]]){
  const report=bytes(results+name).toString();
  assert(report.includes(digest) && report.includes(verdict));
  assert(score>=8.5 && score<=10);
}
assert.equal(meta.open_beta_verdict,'OPEN_BETA_CERTIFIED');
assert.equal(meta.verdict,'PLAYTEST_CERTIFIED');
const archive=readdirSync(results,{recursive:true});
assert(!archive.some(name=>/\.(webm|mp4)$/i.test(name)));
const stills=archive.filter(name=>/\.(jpe?g|png)$/i.test(name) && !name.startsWith('open_beta_10s_'));
assert(stills.length>=4 && stills.length<=6);
for(const root of ['dist','dist-crazygames']){
  const paths=readdirSync(root,{recursive:true}).map(f=>root+'/'+f).filter(f=>statSync(f).isFile());
  const total=paths.reduce((sum,f)=>sum+statSync(f).size,0);
  assert(total<5e6 && !paths.some(f=>f.endsWith('cover.jpg')));
  assert.equal(total,root==='dist'?meta.bundle_bytes:meta.crazygames_bundle_bytes);
  assert.equal(paths.length,builds.find(b=>b.dir===root).manifest.length);
  console.log(root,total,'bytes',paths.length,'files');
}
console.log('Evidence matches',digest);
