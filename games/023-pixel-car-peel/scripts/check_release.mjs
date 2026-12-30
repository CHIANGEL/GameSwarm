// Run from the game directory with the shared Node and Playwright environment.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
const {chromium}=createRequire(import.meta.url)('playwright')
const hash=b=>createHash('sha256').update(b).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const sum=dir=>{
  const files=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  return Object.fromEntries(files.map(f=>{
    const path=f.parentPath+'/'+f.name, data=readFileSync(path)
    return [path.slice(dir.length+1),{bytes:data.length,sha256:hash(data)}]
  }))
}
const report={offline:sum('dist'),crazygames:sum('dist-crazygames'),browser:[],lossChecks:[]}
for(const [key,info] of Object.entries(report.offline))if(key!=='index.html')assert.deepEqual(info,report.crazygames[key])
const solver=read('qa_report/solver_report.json')
const {deterministicSolvable,deadlocks,waveReversals,lv2_10_weak_avg}=solver
const rate=n=>Number.isFinite(n)&&n>=0&&n<=1
assert.equal(deterministicSolvable,30)
assert.equal(deadlocks,0)
assert(Number.isInteger(waveReversals)&&waveReversals>=8)
assert(rate(lv2_10_weak_avg)&&lv2_10_weak_avg<=0.48)
report.solver={deterministicSolvable,deadlocks,waveReversals,lv2_10_weak_avg}
assert(Array.isArray(solver.levels))
assert.equal(solver.levels.length,30)
for(const [i,row] of solver.levels.entries()){
  const {level,waveTier,pixels,seconds,weakWinRate,smartWinRate}=row
  assert.equal(level,i+1)
  assert(typeof waveTier==='string'&&waveTier.trim(),`Lv${level} waveTier`)
  assert(Number.isInteger(pixels)&&pixels>0,`Lv${level} pixels`)
  assert(Number.isFinite(seconds)&&seconds>=15&&seconds<=45,`Lv${level} seconds`)
  assert(rate(weakWinRate)&&rate(smartWinRate),`Lv${level} win rates`)
  for(const key of level===1?['solution']:['solution','failurePath']){
    const path=row[key]
    assert(Array.isArray(path)&&path.length>0&&path.every(id=>Number.isInteger(id)&&id>=0&&id<=3),
      `Lv${level} ${key} must be a non-empty array of lane IDs (0–3)`)
  }
}
const browser=await chromium.launch()
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const root='http://127.0.0.1/peel/'
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('**/*',r=>{
    const key=r.request().url().slice(root.length)||'index.html'
    if(!report.offline[key]){errors.push(key);return r.abort()}
    return r.fulfill({path:'dist/'+key})
  })
  await p.goto(root)
  await p.waitForFunction(()=>window.__GAME_DEBUG__)
  const api=()=>p.evaluate(()=>window.__GAME_DEBUG__.getState())
  assert.equal(await p.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').length),2)
  await p.locator('#skip').tap()
  report.tutorialChecks=[]
  for(const level of [4,7,29]){
    await p.evaluate(id=>window.__GAME_DEBUG__.loadLevel(id),level)
    const launch=async()=>{
      const {x,y}=await p.evaluate(()=>window.__GAME_DEBUG__.getInteractiveTargets()[0])
      await p.touchscreen.tap(x,y)
    }
    const demo=async()=>{
      await p.locator('#help').tap()
      await p.locator('#tutorial').tap()
      assert.equal((await api()).level,1)
      assert.equal(await p.evaluate(()=>window.__GAME_DEBUG__.save.get().currentLevel),level)
    }
    await launch()
    await p.waitForFunction(()=>window.__GAME_DEBUG__.getState().score>0)
    const before=await api()
    await demo()
    await p.locator('#skip').tap()
    assert.equal((await api()).level,level)
    assert((await api()).score>=before.score)
    await demo()
    for(let i=0;i<4;i++)await launch()
    await p.waitForFunction(id=>window.__GAME_DEBUG__.getState().level===id,level)
    assert.equal((await api()).moves,1)
    await demo()
    await p.reload()
    await p.waitForFunction(()=>window.__GAME_DEBUG__)
    assert.equal((await api()).level,level)
    report.tutorialChecks.push({level,skip:true,finish:true,reload:true})
  }
  await p.locator('#speed').tap()
  async function playPath(level,mode,path,expected){
    // Target order can change after every tap. Lane IDs keep their opening positions.
    const fronts=await p.evaluate(()=>window.__GAME_DEBUG__.getInteractiveTargets())
    const targets=new Map(fronts.map(pt=>[Number(pt.id),pt]))
    assert.equal(fronts.length,4)
    assert.deepEqual([...targets.keys()].sort(),[0,1,2,3],`Lv${level} opening lanes`)
    for(const lane of path){
      const {x,y}=targets.get(lane)
      if(mode==='touch')await p.touchscreen.tap(x,y)
      else await p.mouse.click(x,y)
    }
    await p.waitForFunction(()=>{
      const {status}=window.__GAME_DEBUG__.getState()
      return status==='won'||status==='lost'
    },null,{timeout:24000})
    const s=await api()
    assert.equal(s.level,level)
    assert.equal(s.status,expected,`Lv${level} expected ${expected} after ${path.length} taps`)
    assert.equal(s.moves,path.length,`Lv${level} accepted taps`)
    return s
  }
  async function checkLoss(level,mode,failurePath){
    const lost=await playPath(level,mode,failurePath,'lost')
    const loss=p.locator('#loss')
    await loss.waitFor({state:'visible',timeout:5000})
    const recap=p.locator('#recap').filter({hasText:/\S/})
    await recap.waitFor({state:'visible',timeout:5000})
    const text=(await recap.innerText()).trim()
    assert(text,`Lv${level} empty recap`)
    const retry=p.locator('#retry')
    // Use the browser's input clock. Playwright actionability waits and RPC
    // round trips must not count toward the restart budget.
    await retry.evaluate((button,level)=>{
      window.retryMs=null
      button.addEventListener('pointerdown',event=>{
        if(!event.isTrusted)return
        const start=event.timeStamp
        const measure=()=>{
          const s=window.__GAME_DEBUG__.getState()
          const overlay=document.querySelector('#loss')
          const hidden=!overlay?.getClientRects().length||getComputedStyle(overlay).visibility==='hidden'
          const elapsed=performance.now()-start
          if(hidden&&s.level===level&&s.status==='playing'&&s.moves===0&&s.score===0)
            window.retryMs=elapsed
          else if(elapsed<1000)requestAnimationFrame(measure)
        }
        button.addEventListener('click',measure,{once:true})
      },{capture:true,once:true})
    },level)
    if(mode==='touch')await retry.tap()
    else await retry.click()
    await p.waitForFunction(()=>Number.isFinite(window.retryMs),null,{timeout:2000})
    const retryMs=await p.evaluate(()=>window.retryMs)
    assert(retryMs>=0&&retryMs<300,`Lv${level} retry took ${retryMs} ms`)
    assert.equal((await api()).speed,2)
    report.lossChecks.push({level,mode,taps:lost.moves,recap:text,retryMs:+retryMs.toFixed(2)})
  }
  for(const {level,waveTier,pixels,seconds,weakWinRate,smartWinRate,solution,failurePath} of solver.levels){
    if(level===16){
      // The viewport promise can resolve before Chromium dispatches resize.
      await p.evaluate(()=>{window.resized=new Promise(done=>addEventListener('resize',()=>requestAnimationFrame(done),{once:true}))})
      await p.setViewportSize({width:1280,height:720})
      await p.evaluate(()=>window.resized)
    }
    const mode=level<=15?'touch':'mouse'
    const {initial,resetMs}=await p.evaluate(level=>{
      const a=window.__GAME_DEBUG__
      a.loadLevel(level)
      const t=performance.now()
      a.resetLevel()
      return {initial:a.getState(),resetMs:performance.now()-t}
    },level)
    assert.equal(initial.level,level)
    assert.equal(initial.speed,2)
    assert(resetMs<300)
    if([3,6,18,30].includes(level))await checkLoss(level,mode,failurePath)
    const start=performance.now()
    const s=await playPath(level,mode,solution,'won')
    assert.equal(s.score,pixels)
    assert.equal(s.moves,initial.lanes.flat().length)
    assert(!s.slots.some(Boolean)&&s.active.length===0)
    report.browser.push({level,mode,resetMs:+resetMs.toFixed(2),score:s.score,taps:s.moves,
      burstMs:Math.round(performance.now()-start),waveTier,seconds,weakWinRate,smartWinRate})
    console.log(level,s.score,s.moves)
  }
  await p.waitForSelector('#next')
  const file=p.waitForEvent('download')
  await p.locator('#export').click()
  const png=readFileSync(await (await file).path())
  assert.equal(png.toString('ascii',1,4),'PNG')
  report.cardBytes=png.length
  await p.locator('#next').click()
  await p.reload()
  await p.waitForFunction(()=>window.__GAME_DEBUG__)
  const {level,speed}=await p.evaluate(()=>window.__GAME_DEBUG__.getState())
  assert.equal(level,1)
  assert.equal(speed,2)
  assert.deepEqual(errors,[])
  assert.deepEqual(sum('dist'),report.offline)
  assert.deepEqual(sum('dist-crazygames'),report.crazygames)
  writeFileSync('qa_report/release_checks.json',JSON.stringify(report,null,2)+'\n')
  console.log('30/30 clear, 4 loss recaps and retries, PNG and saved loop verified')
}finally{await browser.close()}
