import {field,place,run,top} from './simulation.ts';
import type { CoreState } from './types.ts';

export interface Move {slot:number; at:number}
export interface Choice extends Move {touch:number; size:number}
export function choices(s:CoreState,skip=-1) {
  const out:Choice[]=[];
  const {around}=field(s.level,s.zen);
  for(let slot=0;slot<s.tray.length;slot++) {
    if(slot===skip || !s.tray[slot].length)continue;
    const pile=s.tray[slot],c=top(pile);
    for(let at=0;at<s.board.length;at++){
      if(s.board[at].length)continue;
      let touch=0, size=run(pile);
      for(const j of around[at]) if(top(s.board[j])===c) {
        touch++;
        size+=run(s.board[j]);
      }
      out.push({slot,at,touch,size});
    }
  }
  return out;
}
export const spaces=(s:CoreState)=>s.board.reduce((n,a)=>n+Number(!a.length),0);
export function after(s:CoreState,m:Move) {
  const copy={...s,board:s.board.map(a=>a.slice()),tray:s.tray.slice(),queues:s.queues.map(q=>q.slice())};
  place(copy,m.slot,m.at);
  return copy;
}

// Both the head and its immediate successor are visible. Reusing a column
// on the second move can unlock a chain unavailable to the other heads.
export const tolerance=5;
function value(s:CoreState) {
  if(s.moves===s.moveLimit)return s.score*2;
  if(s.status==='lost')return -1e5;
  const space=spaces(s);
  return s.score*2 + Math.min(5,space)*5 + Math.min(2,space)*5 + Math.min(space,9);
}

function shortlist(s:CoreState,skip=-1) {
  const all=choices(s,skip);
  const matches=all.filter(m=>m.touch>0);
  if(matches.length<=9)return matches.length ? matches : all.slice(0,9);
  return matches.sort((a,b)=>b.touch-a.touch||b.size-a.size).slice(0,9);
}

export function plan(s:CoreState) {
  const moves=shortlist(s);
  return moves.map(m=>{
    const g=after(s,m);
    let best=value(g);
    if(g.status==='playing'){
      best=-1e5;
      for(const next of shortlist(g)){
        const h=after(g,next);
        best=Math.max(best,value(h)+h.combo*2);
      }
    }
    return {...m,value:best+value(g)*.21+g.combo*2+m.touch+g.flips*.05};
  }).sort((a,b)=>b.value-a.value);
}

// Find the first point where the packed run took a different turn. Rebuild
// the board at that point so a hint never targets a still-covered socket.
export function review(initial:CoreState, history:Move[]) {
  let state=initial;
  const route:Move[]=[];
  let fork=0;
  for(const actual of history){
    const {slot,at}=plan(state)[0];
    if(slot!==actual.slot || at!==actual.at)break;
    route.push(actual);
    fork++;
    state=after(state,actual);
  }
  const examples=[];
  while(state.status==='playing' && examples.length<2){
    const {slot,at}=plan(state)[0];
    const move={slot,at};
    route.push(move);
    examples.push({state,move});
    state=after(state,move);
  }
  return {fork,route,examples,outcome:state};
}
