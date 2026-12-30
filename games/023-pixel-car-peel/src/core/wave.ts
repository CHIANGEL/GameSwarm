import type {Artwork,Hue} from './art.ts'
import type {Car} from './types.ts'

type Quota=Partial<Record<Hue,number>>
export type Shells={band:number[],counts:Quota[],sizes:number[]}
export function neighbors(art:Artwork) {
  const indexes=new Map(art.cells.map(({x,y},i)=>[y*64+x,i]))
  return art.cells.map(({x,y})=>[-1,1,-64,64].map(d=>indexes.get(y*64+x+d)??-1))
}

// Grow a rim of the specified thickness, then flood connected islands of
// one paint. Crossing into a different paint costs one additional peel.
export function shells(art:Artwork,rim:number):Shells {
  const around=neighbors(art)
  const band=around.map(ns=>ns.includes(-1)?0:Infinity)
  const queue=band.flatMap((n,i)=>n===0?[i]:[])
  for(let j=0;j<queue.length;j++){
    const i=queue[j]
    for(const n of around[i])if(n>=0&&band[n]>band[i]+1){
      band[n]=band[i]+1
      queue.push(n)
    }
  }
  const counts:Quota[]=[],sizes:number[]=[]
  const depth=band.slice()
  // The outer rim can include only paint reachable from outside without
  // crossing another colour. Every subsequent island has a visible edge.
  for(const i of queue)if(depth[i])band[i]=Infinity
  for(let j=0;j<queue.length;j++){
    const i=queue[j]
    for(const n of around[i])if(n>=0){
      const same=art.cells[n].hue===art.cells[i].hue
      const d=band[i]+(same&&(band[i]>0||depth[n]<rim)?0:1)
      if(d<band[n]){band[n]=d;queue.push(n)}
    }
  }
  band.forEach((b,i)=>{
    const hue=art.cells[i].hue
    const row=counts[b]??={}
    row[hue]=(row[hue]??0)+1
    sizes[b]=(sizes[b]??0)+1
  })
  return {band,counts,sizes}
}

export interface Plan {
  band:number
  left:Quota
  remaining:number
  parked:Car[]
  heads:number[]
}
export function startPlan(s:Shells):Plan{
  return {band:0,left:{...s.counts[0]},remaining:s.sizes[0],parked:[],heads:[0,0,0,0]}
}
// One input reserves only shots on its own layer. Waiting cars have
// first claim on the next layer in launch order, regardless of frame rate.
export function dispatch(s:Shells,p:Plan,car:Car,lane:number,grant?:(id:number,band:number,shots:number)=>void):Plan {
  let {band,remaining}=p
  let left={...p.left},parked=p.parked.slice()
  const heads=p.heads.slice()
  heads[lane]++
  function spend(c:Car){
    const avail=left[c.hue]??0
    const take=Math.min(avail,c.ammo)
    if(take){
      left[c.hue]=avail-take
      remaining-=take
      grant?.(c.id,band,take)
    }
    if(take<c.ammo)parked.push({...c,ammo:c.ammo-take})
  }
  spend(car)
  while(!remaining&&band+1<s.counts.length){
    band++
    left={...s.counts[band]}
    remaining=s.sizes[band]
    const waiting=parked
    parked=[]
    waiting.forEach(spend)
  }
  return {band,remaining,left,parked,heads}
}
export function options(lanes:Car[][],p:Plan){
  return [0,1,2,3].filter(i=>lanes[i][p.heads[i]])
}
export function rank(lanes:Car[][],p:Plan){
  const score=(i:number)=>{
    const c=lanes[i][p.heads[i]]
    const ready=p.left[c.hue]??0
    const next=lanes[i][p.heads[i]+1]
    return (ready>=c.ammo?100:ready?50:0)+Math.min(ready,c.ammo)+(next&&(p.left[next.hue]??0)>0?10:0)
  }
  return options(lanes,p).sort((a,b)=>score(b)-score(a))
}
export function planner(s:Shells,lanes:Car[][]){
  const memo=new Map<string,boolean>()
  const step=(p:Plan,i:number)=>dispatch(s,p,lanes[i][p.heads[i]],i)
  function viable(p:Plan):boolean{
    if(p.parked.length>=5)return false
    if(!p.remaining)return true
    // The four cursors fix total launched ammunition. Residual quotas
    // and FIFO order distinguish different interleavings of those cars.
    const key=p.heads.join(',')+'|'+p.parked.map(c=>c.id+'.'+c.ammo).join(',')
    if(!memo.has(key))memo.set(key,rank(lanes,p).some(i=>viable(step(p,i))))
    return memo.get(key)!
  }
  return {viable,step}
}
