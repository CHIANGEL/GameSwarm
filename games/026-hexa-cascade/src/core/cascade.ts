import {place,Timeline} from './simulation.ts';
import type {CoreState,Stack,Step} from './types.ts';

// 'state' is the result of all accepted drops in order. 'piles' is what has
// reached the player so far. Each pending transfer exclusively owns both ends.
// Only the initial drop can commute ahead of earlier, disjoint animations.
export class Cascade {
  state:CoreState;
  piles:Stack[];
  track=new Timeline([]);
  locked=new Set<number>();
  score=0;
  bonus=0;
  maxPop=0;
  pops:{at:number;color:number;count:number}[]=[];
  chain=0;
  bestChain=0;
  overlapping=0;
  constructor(state:CoreState){
    this.state=state;
    this.piles=state.board.map(a=>a.slice());
  }
  legal(at:number){
    return this.state.status==='playing' && this.piles[at]?.length===0 &&
      this.state.board[at].length===0 && !this.locked.has(at);
  }
  available(){
    return this.piles.flatMap((_,i)=>this.legal(i)?[i]:[]);
  }
  private reserve(){
    this.locked.clear();
    for(let i=this.track.index;i<this.track.steps.length;i++){
      const t=this.track.steps[i];
      if(t.kind==='deal')for(const item of t.additions)this.locked.add(item.at);
      else {
        this.locked.add(t.at);
        if(t.kind==='fly')this.locked.add(t.from);
      }
    }
  }
  submit(slot:number,at:number){
    if(!this.legal(at) || !this.state.tray[slot]?.length)return false;
    const moving=!!this.track.current;
    const trace=place(this.state,slot,at);
    const first=trace[0];
    if(first.kind!=='drop')throw new Error('Missing drop');
    this.piles[at]=first.stack.slice();
    if(moving){
      this.overlapping++;
      // Never rewind a live flight or replay a drop when the queue drains.
      this.track.steps=this.track.steps.slice(this.track.index).concat(trace.slice(1));
      this.track.index=0;
    }else{
      this.chain=0;
      this.track=new Timeline(trace);
    }
    this.reserve();
    return true;
  }
  advance(dt:number,finish?:(event:Step)=>void,start?:(event:Step)=>void){
    this.track.advance(dt,event=>{
      if(event.kind==='fly'){
        const from=this.piles[event.from];
        this.piles[event.at].push(...from.splice(-event.count));
      }
      if(event.kind==='finale'){
        this.piles=this.piles.map(a=>a.filter(c=>c!==event.color));
        this.score+=event.count;
        this.bonus+=25;
      }
      finish?.(event);
      this.reserve();
      const next=this.track.current;
      if(!next)return;
      if(next.kind==='clear'){
        this.piles[next.at].length-=next.count;
        this.score+=next.count;
        this.maxPop=Math.max(this.maxPop,next.count);
        this.pops.push({at:next.at,color:next.color,count:next.count});
        if(this.pops.length>120)this.pops.shift();
        this.bestChain=Math.max(this.bestChain,++this.chain);
      }else if(next.kind==='deal'){
        for(const item of next.additions)this.piles[item.at]=item.stack.slice();
      }
      start?.(next);
    });
  }
}
