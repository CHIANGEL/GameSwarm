import {picture,type Hue,type Artwork} from './art.ts'
import type {Car,Runner,CoreState,Effect} from './types.ts'

import {convoy,levels} from './levels.ts'
import {dispatch,neighbors,planner,rank,shells,startPlan,type Plan,type Shells} from './wave.ts'

export const HZ=120, flight=15, lap=310, entry=18
const boards=new Map<number, ReturnType<typeof prepare>>()

function prepare(level:number) {
  const art=picture(level)
  const around=neighbors(art)
  if(level>1)return {art,around,lanes:convoy(level),shells:shells(art,levels[level-1].rim)}
  // The first sundae is free play, with no layered locks.
  const counts=new Map<Hue,number>()
  for(const {hue} of art.cells) counts.set(hue,(counts.get(hue)??0)+1)
  // Spread out each colour over the convoy, without rounding away a single shot.
  const cars:{hue:Hue; ammo:number; order:number}[]=[]
  for(const [hue,n] of counts) {
    const chunks=Math.max(1,Math.round(n/24))
    for(let j=0;j<chunks;j++){
      const ammo=Math.round((j+1)*n/chunks)-Math.round(j*n/chunks)
      cars.push({hue,ammo,order:(j+.2)/chunks})
    }
  }
  cars.sort((a,b)=>a.order-b.order)
  const edge=new Set(art.cells.filter((_,i)=>around[i].includes(-1)).map(c=>c.hue))
  const lanes:Car[][]=[[],[],[],[]]
  for(let j=0;cars.length;j++){
    const lane=lanes[j%4]
    let best=0,bestCost=Infinity
    cars.forEach(({order,hue},i)=>{
      const used=lanes.some(l=>l[lane.length]?.hue===hue)
      const cost=order+(used?.36:0)+(lane.at(-1)?.hue===hue?.14:0)+(j<4&&!edge.has(hue)?2:0)
      if(cost<bestCost){best=i;bestCost=cost}
    })
    const {ammo,hue}=cars.splice(best,1)[0]
    lane.push({id:j,hue,ammo})
  }
  return {art,around,lanes,shells:undefined}
}

export class GameSimulation {
  state!:CoreState
  art!:Artwork
  around!:number[][]
  lanes!:Car[][]
  slots:(Runner|null)[]=[]
  active:Runner[]=[]
  // 0 solid, 1 claimed by projectile, 2 completely peeled
  gone!:Uint8Array
  exposed=new Map<Hue,Set<number>>()
  inFlight:{cell:number;due:number}[]=[]
  tickNo=0
  plan?:Plan
  private shells?:Shells
  private credits:number[][]=[]
  private pending:Runner[]=[]
  private band=0
  private unclaimed=0
  private history:{plan:Plan;lane:number}[]=[]
  private lastPark=0
  private lastHit=0
  private nextEntry=0
  private credit=0
  private emit?:(e:Effect)=>void
  constructor(level=1,emit?:(e:Effect)=>void) {
    this.emit=emit
    this.reset(level)
  }
  reset(level=this.state.level) {
    if(!boards.has(level)) boards.set(level,prepare(level))
    const b=boards.get(level)!
    this.art=b.art
    this.shells=b.shells
    this.plan=b.shells?startPlan(b.shells):undefined
    this.band=0
    this.unclaimed=b.shells?.sizes[0]??0
    this.credits=[]
    this.history=[]
    this.pending=[]
    this.around=b.around
    this.lanes=b.lanes.map(l=>l.slice())
    this.slots=Array(5).fill(null)
    this.active=[]
    this.gone=new Uint8Array(this.art.cells.length)
    this.exposed.clear()
    this.inFlight=[]
    this.tickNo=this.lastHit=this.lastPark=this.nextEntry=this.credit=0
    this.state={level,maxLevels:30,status:'playing',moves:0,score:0,elapsedSec:0,combo:0,peak:0,total:this.gone.length}
    this.art.cells.forEach(({hue},i)=>{
      if(!this.exposed.has(hue)) this.exposed.set(hue,new Set())
      if(this.around[i].includes(-1)) this.exposed.get(hue)!.add(i)
    })
  }
  private freePath(start=this.tickNo){
    // Start in the largest gap, so two taps in the same frame stay distinct.
    const phases=this.active.filter(c=>c.start<=start).map(c=>this.phase(c,start+entry)).sort((a,b)=>a-b)
    let gap=0,center=.5
    phases.forEach((p,i)=>{
      const size=(phases[i+1]??phases[0]+1)-p
      if(size>gap){gap=size;center=(p+gap/2)%1}
    })
    return center
  }
  phase(car:Runner,t=this.tickNo){
    return (car.phase+Math.max(0,t-car.start-entry)/lap)%1
  }
  ready(hue:Hue){return this.exposed.get(hue)!.size}
  get blocked(){return !!this.plan&&this.plan.parked.length>=5}
  get queued(){return this.pending.length}
  priority(){
    if(this.state.status!=='playing'||this.blocked)return []
    if(this.plan)return rank(boards.get(this.state.level)!.lanes,this.plan)
    return [0,1,2,3].filter(i=>this.lanes[i].length).sort((i,j)=>{
      const cost=(c:Car)=> Math.min(c.ammo,this.ready(c.hue))+(this.active.some(a=>a.hue===c.hue)?0:10)
      return cost(this.lanes[j][0])-cost(this.lanes[i][0])
    })
  }
  launch(lane:number){
    if(this.state.status!=='playing'||this.blocked)return false
    const c=this.lanes[lane]?.shift()
    if(!c)return false
    const car={...c,lane,start:0,phase:0,next:0,last:-1,slot:-1}
    if(this.plan&&this.shells){
      this.history.push({plan:this.plan,lane})
      this.credits[c.id]=[]
      this.plan=dispatch(this.shells,this.plan,c,lane,(id,b,n)=>this.credits[id][b]=n)
    }
    this.state.moves++
    this.emit?.({type:'launch',car:{...car},at:this.tickNo,cell:-1})
    this.pending.push(car)
    this.admit()
    return true
  }
  // Up to five cars can simultaneously require parking. Rapid taps
  // remain in order at the entrance until the circuit has room.
  private admit(){
    while(this.pending.length&&(!this.plan||this.active.length<this.slots.filter(c=>!c).length)){
      const car=this.pending.shift()!
      car.start=Math.max(this.tickNo,this.nextEntry)
      this.nextEntry=car.start+32
      car.phase=this.freePath(car.start)
      car.next=car.start+entry
      this.active.push(car)
    }
  }
  correction(){
    if(!this.shells)return
    const {lanes}=boards.get(this.state.level)!
    const {step,viable}=planner(this.shells,lanes)
    // Walk back through the losing trace to the last recoverable choice.
    for(let i=this.history.length-1;i>=0;i--){
      const {plan,lane}=this.history[i]
      for(const alt of rank(lanes,plan)){
        if(alt!==lane&&viable(step(plan,alt)))
          return {move:i+1,lane:alt+1,car:lanes[alt][plan.heads[alt]],avoid:lane+1,prefix:this.history.slice(0,i).map(h=>h.lane)}
      }
    }
  }
  private target(c:Runner){
    if(this.plan&&!this.credits[c.id][this.band])return -1
    const choices=this.exposed.get(c.hue)!
    if(!choices.size) return -1
    const {cells,width,height}=this.art
    const a=this.phase(c)*2*Math.PI
    const p=c.last<0?{x:width*(.5+Math.sin(a)),y:height*(.5-Math.cos(a))}:cells[c.last]
    let best=-1,min=Infinity
    for(const i of choices){
      const q=cells[i],d=(p.x-q.x)**2+(p.y-q.y)**2
      if(d<min) { min=d;best=i }
      if(d<=1)break
    }
    return best
  }
  private resume(){
    for(let i=0;i<5;i++){
      const car=this.slots[i]
      if(!car||!this.ready(car.hue)||(this.plan&&!this.credits[car.id][this.band]))continue
      this.slots[i]=null
      car.start=this.tickNo
      car.phase=this.freePath()
      car.next=this.tickNo+entry
      this.active.push(car)
      this.emit?.({type:'resume',car:{...car},at:this.tickNo,cell:-1})
    }
  }
  private park(car:Runner) {
    // Only the practice sundae lets matching cars share a bay. At most six colours and at least one exposed
    // colour while unclaimed cells exist, hence at most five blocked hues.
    const match=!this.plan&&this.slots.find(c=>c?.hue===car.hue)
    car.slot=match?match.slot:this.slots.indexOf(null)
    if(car.slot<0)throw Error('No bay for blocked colour')
    if(match) match.ammo+=car.ammo
    else this.slots[car.slot]=car
    this.lastPark=this.tickNo
    this.emit?.({type:'park',car:{...car},at:this.tickNo,cell:-1})
  }
  private fire(){
    for(let i=this.active.length-1;i>=0;i--){
      const car=this.active[i]
      if(car.next>this.tickNo)continue
      const cell=this.target(car)
      if(cell<0) {
        this.active.splice(i,1)
        this.park(car)
        continue
      }
      car.ammo--
      car.last=cell
      car.next+=5 // 24 shots per game second, per car
      this.gone[cell]=1
      this.exposed.get(car.hue)!.delete(cell)
      // Reserve the exposed edge at fire time. All missiles have the
      // same flight time, so they also land strictly in peel order.
      if(this.shells){
        this.credits[car.id][this.band]--
        if(!--this.unclaimed&&this.band+1<this.shells.sizes.length){
          this.unclaimed=this.shells.sizes[++this.band]
          this.emit?.({type:'breach',at:this.tickNo})
          // Every island in the new layer touches the previous layer.
          for(let j=0;j<this.gone.length;j++){
            if(this.shells.band[j]===this.band&&this.around[j].some(n=>n<0||this.gone[n]))
              this.exposed.get(this.art.cells[j].hue)!.add(j)
          }
        }
      }
      for(const k of this.around[cell])if(k>=0&&!this.gone[k]&&(!this.shells||this.shells.band[k]===this.band))
        this.exposed.get(this.art.cells[k].hue)!.add(k)
      this.inFlight.push({cell,due:this.tickNo+flight})
      this.emit?.({type:'shoot',car:{...car},cell,at:this.tickNo})
      if(!car.ammo){
        this.active.splice(i,1)
        this.emit?.({type:'finish',car:{...car},cell,at:this.tickNo})
      }
      this.resume()
    }
    if(this.plan){
      this.admit()
      return
    }
    if(!this.active.length&&this.lanes.every(l=>!l[0]||!this.ready(l[0].hue))){
      // Bring the next shootable car to the front when all four are parked colours.
      for(const lane of this.lanes){
        const i=lane.findIndex(c=>this.ready(c.hue))
        if(i>0){lane.unshift(...lane.splice(i,1));break}
      }
    }
  }
  tick(dt:number) {
    if(!this.state.moves||this.state.status!=='playing')return
    this.credit+=dt*HZ
    while(this.credit>=1-1e-8&&this.state.status==='playing'){
      this.credit--
      this.tickNo++
      const s=this.state
      s.elapsedSec=this.tickNo/HZ
      if(this.tickNo-this.lastHit>HZ*1.45)s.combo=0
      if(this.active.length)this.fire()
      if(this.blocked&&!this.active.length&&!this.inFlight.length&&this.slots.every(Boolean)&&this.tickNo-this.lastPark>=33){
        s.status='lost'
        this.emit?.({type:'lost',at:this.tickNo})
      }
      while(this.inFlight.length&&this.inFlight[0].due<=this.tickNo){
        const {cell}=this.inFlight.shift()!
        this.gone[cell]=2
        this.lastHit=this.tickNo
        s.score++
        s.peak=Math.max(s.peak,++s.combo)
        this.emit?.({type:'hit',at:this.tickNo,cell,combo:s.combo})
        if(s.score===s.total){
          s.status='won'
          this.emit?.({type:'win',at:this.tickNo})
        }
      }
    }
  }
}
