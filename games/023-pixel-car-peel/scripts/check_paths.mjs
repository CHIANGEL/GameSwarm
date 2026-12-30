// Exact cross-check of the uniform policy, independent of Monte Carlo seeds.
// Walk the entire decision DAG, folding equivalent heads and residual queues.
// Vehicles of different paints never compete for the same shot. Their order
// across paints has no effect on the number of occupied bays after settling.
import {picture} from '../src/core/art.ts'
import {levels,convoy} from '../src/core/levels.ts'
import {shells,startPlan,dispatch,options,planner,rank} from '../src/core/wave.ts'
import {GameSimulation} from '../src/core/simulation.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const report=JSON.parse(readFileSync('qa_report/solver_report.json'))
const audit={scope:'Lv2–30. All reachable lane cursors with distinct per-color FIFO residuals. Terminal failures have a retry.',levels:[]}
for(let level=2;level<=levels.length;level++){
  const {waveTier,rim}=levels[level-1]
  const s=shells(picture(level),rim)
  const lanes=convoy(level)
  const memo=new Map()
  let edges=0,lossEdges=0,winEdges=0
  function probability(p){
    const moves=options(lanes,p)
    if(!p.remaining){
      assert(!moves.length&&!p.parked.length)
      winEdges++
      return 1
    }
    assert(moves.length,'Unfinished layer with no front car')
    assert(p.parked.length<=5)
    if(p.parked.length===5){
      lossEdges++
      return 0
    }
    const residuals=p.parked.map(c=>c.hue+c.ammo).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)
    // Total launched ammunition and its unspent part determine the current
    // layer and remaining counts. Keep the layer explicitly for clarity.
    const key=[p.band,...p.heads,...residuals].join(',')
    if(memo.has(key))return memo.get(key)
    let sum=0
    for(const lane of moves){
      edges++
      const car=lanes[lane][p.heads[lane]]
      const child=dispatch(s,p,car,lane)
      assert.equal(child.heads[lane],p.heads[lane]+1)
      sum+=probability(child)
    }
    const q=sum/moves.length
    memo.set(key,q)
    return q
  }
  const exactWeakWinRate=probability(startPlan(s))
  const sampled=report.levels[level-1].weakWinRate
  assert(exactWeakWinRate>0&&exactWeakWinRate<1)
  const range={peaked:[.1,.35],threshold:[.35,.55],breather:[.5,.65]}[waveTier]
  const inRange=exactWeakWinRate>=range[0]&&exactWeakWinRate<=range[1]
  // Check the repair sentence with the live simulation, then construct
  // a complete winning trace retaining the indicated prefix.
  const {failurePath,correction}=report.levels[level-1]
  const game=new GameSimulation(level)
  function run(path){
    for(const i of path){assert(game.launch(i));game.tick(.7)}
    game.tick(15)
    return game.state.status
  }
  assert.equal(run(failurePath),'lost')
  assert.deepEqual(game.correction(),correction)
  assert.equal(failurePath[correction.move-1],correction.avoid-1)
  const recovery=[...correction.prefix,correction.lane-1]
  const {step,viable}=planner(s,lanes)
  let p=recovery.reduce(step,startPlan(s))
  while(p.remaining){
    const lane=rank(lanes,p).find(i=>viable(step(p,i)))
    assert.notEqual(lane,undefined)
    recovery.push(lane)
    p=step(p,lane)
  }
  game.reset()
  assert.equal(run(recovery),'won')
  assert(inRange)
  audit.levels.push({level,waveTier,recovery,decisionStates:memo.size,edges,lossEdges,winEdges,exactWeakWinRate,sampled,inRange})
  console.log(level,memo.size,exactWeakWinRate.toFixed(5),inRange)
}
audit.totalDecisionStates=audit.levels.reduce((a,b)=>a+b.decisionStates,0)
audit.totalEdges=audit.levels.reduce((a,b)=>a+b.edges,0)
audit.exactLv2_10WeakAvg=audit.levels.slice(0,9).reduce((a,b)=>a+b.exactWeakWinRate,0)/9
writeFileSync('qa_report/wave_paths.json',JSON.stringify(audit,null,2)+'\n')
