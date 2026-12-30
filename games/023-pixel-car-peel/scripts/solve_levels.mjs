import {GameSimulation,HZ} from '../src/core/simulation.ts'
import {levels} from '../src/core/levels.ts'
import {shells} from '../src/core/wave.ts'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {performance} from 'node:perf_hooks'

const report={
  seed:230731, runsPerPolicyPerLevel:500, hz:[30,60,120],
  weak:'Uniform choice among nonempty fronts. No hints or lookahead.',
  smart:'Prefer a full volley, then a partial match. If blocked, look one car behind each front. Random ties within each match class.',
  paths:'Lane IDs 0–3, left to right. Tested every 0.9 s and also as a burst. Random trials vary pauses from one frame to 1.4 s.',
  levels:[],maxResetMs:0,deadlocks:0,deterministicSolvable:0,frameRateConsistent:true
}
let seed=report.seed
function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
const game=new GameSimulation()
function pick(smart){
  const ids=[0,1,2,3].filter(i=>game.lanes[i].length)
  if(!smart)return ids[random(ids.length)]
  const available=c=>game.plan?(game.plan.left[c.hue]??0):game.ready(c.hue)
  const full=ids.filter(i=>available(game.lanes[i][0])>=game.lanes[i][0].ammo)
  const match=full.length?full:ids.filter(i=>available(game.lanes[i][0]))
  return match.length?match[random(match.length)]:game.priority()[0]
}
function play(level,hz,policy,path,spacing=.9){
  game.reset(level)
  let next=0,peakBays=0
  const moves=[]
  for(let f=0;f<=hz*85;f++){
    if(f>=next&&!game.blocked&&game.lanes.some(l=>l.length)){
      const lane=path?path[moves.length]:policy==='exact'?game.priority()[0]:pick(policy==='smart')
      assert(game.launch(lane))
      moves.push(lane)
      next=f+(policy==='trial'||policy==='smart'?1+random(hz*1.4):Math.max(1,hz*spacing))
    }
    game.tick(1/hz)
    if(policy==='exact')peakBays=Math.max(peakBays,game.slots.filter(Boolean).length)
    const {status,score,peak,total}=game.state
    if(status==='playing')continue
    const won=status==='won'
    assert(!game.active.length&&!game.inFlight.length&&!game.queued)
    if(won){
      assert.equal(score,total)
      assert(game.gone.every(v=>v===2)&&!game.slots.some(Boolean)&&!game.lanes.flat().length)
    }else{
      assert.equal(status,'lost')
      assert(game.slots.every(Boolean)&&game.blocked&&score<total)
      assert.equal(game.plan.parked.length,5)
    }
    return {moves,ticks:game.tickNo,won,score,peak,peakBays}
  }
  assert.fail('Nonterminal stall at '+level+' after '+moves.join(''))
}
function replay(level,path,won){
  const runs=report.hz.map(hz=>{
    const hits=[]
    const sim=new GameSimulation(level,e=>{if(e.type==='hit')hits.push([e.at,e.cell])})
    for(const lane of path){
      assert(sim.launch(lane))
      for(let f=0;f<hz*.9;f++)sim.tick(1/hz)
    }
    for(let f=0;f<hz*30&&sim.state.status==='playing';f++)sim.tick(1/hz)
    assert.equal(sim.state.status,won?'won':'lost')
    return {ticks:sim.tickNo,score:sim.state.score,peak:sim.state.peak,hits}
  })
  runs.slice(1).forEach(run=>assert.deepEqual(run,runs[0]))
  for(const cadence of [0,.7,1.4])assert.equal(play(level,60,'replay',path,cadence).won,won)
  return runs.map(r=>r.ticks)
}
const ranges={intro:[0,1,.85],peaked:[.1,.35,.85],threshold:[.35,.55,.95],breather:[.50,.65,.95]}
for(let level=1;level<=30;level++){
  const {waveTier,rim}=levels[level-1]
  seed=report.seed+level*100003
  const t=performance.now()
  game.reset(level)
  report.maxResetMs=Math.max(report.maxResetMs,performance.now()-t)
  const {cells,name}=game.art
  const layers=rim?shells(game.art,rim).counts:[]
  const cars=game.lanes.flat()
  const colors=new Set(cells.map(c=>c.hue))
  assert(cells.length>=220&&cells.length<=560&&colors.size<=6&&cars.every(c=>c.ammo>0))
  for(const hue of colors)assert.equal(cars.filter(c=>c.hue===hue).reduce((a,c)=>a+c.ammo,0),cells.filter(c=>c.hue===hue).length)
  const exact=play(level,60,'exact')
  assert(exact.won)
  const solution=exact.moves
  const ticksByHz=replay(level,solution,true)
  report.deterministicSolvable++
  let weakWins=0,smartWins=0,failurePath,correction
  const n=report.runsPerPolicyPerLevel
  const distinct=new Set()
  for(let trial=0;trial<n;trial++){
    const hz=report.hz[trial%3]
    const weak=play(level,hz,'trial')
    if(weak.won)weakWins++
    else if(!failurePath||weak.moves.length<failurePath.length){
      failurePath=weak.moves
      correction=game.correction()
      assert(correction)
    }
    const smart=play(level,hz,'smart')
    if(smart.won)smartWins++
    distinct.add(smart.moves.join(''))
  }
  const lossTicksByHz=failurePath?replay(level,failurePath,false):undefined
  const weakWinRate=weakWins/n,smartWinRate=smartWins/n,seconds=ticksByHz[0]/HZ
  const [lo,hi,min]=ranges[waveTier]
  const pass=weakWinRate>=lo&&weakWinRate<=hi&&smartWinRate>=min&&seconds>=15&&seconds<=45
  report.levels.push({level,name,waveTier,pixels:cells.length,colors:colors.size,cars:cars.length,layers,
    weakWinRate,smartWinRate,weakWins,smartWins,distinctSmartPaths:distinct.size,seconds,solution,ticksByHz,
    peakBays:exact.peakBays,failurePath,correction,lossTicksByHz,pass})
  console.log(pass?'PASS':'FAIL',level,waveTier,weakWinRate,smartWinRate,seconds.toFixed(2),failurePath?.length,distinct.size)
}
const rates=report.levels.slice(1).map(l=>l.weakWinRate)
report.lv2_10_weak_avg=rates.slice(0,9).reduce((a,b)=>a+b,0)/9
report.weakWinRates=rates
// Count only strict local extrema with at least a ten-point swing on both sides.
report.turningLevels=[]
for(let i=1;i<rates.length-1;i++){
  const a=rates[i]-rates[i-1],b=rates[i+1]-rates[i]
  if(a*b<0&&Math.min(Math.abs(a),Math.abs(b))>=.1)report.turningLevels.push(i+2)
}
report.waveReversals=report.turningLevels.length
report.totalTrials=report.runsPerPolicyPerLevel*2*report.levels.length
console.log('Reversals',report.waveReversals,'Lv2–10',report.lv2_10_weak_avg,'Trials',report.totalTrials)
assert(report.maxResetMs<300&&report.waveReversals>=8&&report.lv2_10_weak_avg<=.48)
assert(report.levels.every(l=>l.pass))
mkdirSync('qa_report',{recursive:true})
writeFileSync('qa_report/solver_report.json',JSON.stringify(report,null,2)+'\n')
