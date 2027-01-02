import type { CoreState, Stack, Step } from './types.ts';

import { levels } from './levels.ts';

function honeycomb(rows: number[]) {
  const cells: {x:number,y:number}[] = [];
  rows.forEach((n,r)=>{
    for(let i=0;i<n;i++) cells.push({x:i-(n-1)/2,y:r-(rows.length-1)/2});
  });
  const around = cells.map(a => cells.flatMap((b,i) =>
    a !== b && Math.abs(b.y-a.y) <= 1 && Math.abs(b.x-a.x) <= (b.y===a.y ? 1 : .5) ? [i] : []));
  return {cells, around, width:Math.max(...rows), height:rows.length};
}
const large = honeycomb([4,5,6,7,6,5,4]);
const fields=levels.map(layout=>honeycomb(layout.rows));
export function field(level:number,zen=false) {
  if(zen) return large;
  return fields[level-1];
}
export const top = (s: Stack) => s[s.length-1] ?? -1;
export function run(s: Stack) {
  let i = s.length;
  while (i && s[i-1] === top(s)) i--;
  return s.length-i;
}
const pieces = (c: number, n: number): Stack => Array(n).fill(c);
function random(s: CoreState, n: number) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
  return Math.floor(s.seed / 4294967296 * n);
}
function shuffle(s: CoreState, a: number[]) {
  for (let i=a.length-1; i>0; --i) {
    const j=random(s,i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const colors = () => 5;

// Place only separated tops. Small pockets of matching colours surround empty sockets.
function garden(s: CoreState, count: number) {
  const {cells,around} = field(s.level,s.zen);
  const board = s.board, k = colors();
  const ring = 1 + (s.level%3);
  const order = shuffle(s,cells.map((_,i)=>i)).sort((a,b)=>{
    const weight=(i:number)=>Math.abs(Math.hypot(cells[i].x,cells[i].y*.866)-ring);
    return Math.floor(weight(a))-Math.floor(weight(b));
  });
  for (const i of order) {
    if (board[i].length) continue;
    const opts = shuffle(s, pieces(0,k).map((_,j)=>j)).filter(c => !around[i].some(j=>top(board[j])===c));
    if (!opts.length) continue;
    const c = opts[0];
    const under = random(s,10) < (s.level<=10 ? 4 : s.level<=20 ? 6 : 8) ? 2+random(s,2) : 0;
    board[i]=[...pieces((c+1+random(s,k-1))%k,under), ...pieces(c,3+random(s,3))];
    if (!--count) break;
  }
}

function deal(s: CoreState) {
  const {around} = field(s.level,s.zen);
  const available = new Set<number>();
  const other = s.tray.map(top);
  s.board.forEach((a,i)=>{
    if (a.length && around[i].some(j=>!s.board[j].length)) available.add(top(a));
  });
  const unique = [...available].filter(c=>!other.includes(c));
  const choices = unique.length ? unique : [...available];
  const c = choices.length ? choices[random(s,choices.length)] : random(s,colors());
  const n = 3+random(s,3);
  const buried = random(s,10)<(s.level<11?4:7) ? 1+random(s,2) : 0;
  return [...pieces((c+1+random(s,colors()-1))%colors(),buried),...pieces(c,n-buried)];
}

// One colour draw from the level palette excluding any neighbouring top.
// Both board construction and later arrivals consume the same seeded stream.
function chooseColor(s:CoreState,mask=0) {
  const weights=levels[s.level-1].weights;
  let sum=0;
  for(let i=0;i<weights.length;i++)if(!(mask & (1<<i)))sum+=weights[i];
  if(!sum)return -1;
  let n=random(s,sum);
  for(let i=0;i<weights.length;i++)if(!(mask & (1<<i)) && (n-=weights[i])<0)return i;
  throw Error('Empty palette');
}
function pile(s:CoreState,color:number,initial=false) {
  const spec=levels[s.level-1];
  const n=spec.thickness+random(s,4);
  const under=random(s,100)<(initial?spec.density:spec.mixture)?(1+random(s,3)):0;
  if(!under)return pieces(color,n);
  const mid=chooseColor(s,1<<color);
  const base=initial&&random(s,100)<35?pieces(chooseColor(s,1<<mid),2+random(s,2)):[];
  return [...base,...pieces(mid,under),...pieces(color,n)];
}

function opening(s:CoreState){
  const {around,cells}=field(s.level);
  if(s.level===1){
    // The centre bridge is reserved for the tutorial. A red 4 joins two
    // red 5s and exposes three more matching pairs, then a purple socket.
    const [y,g,b]=shuffle(s,[2,4,1]);
    const r=0,p=3;
    const pair=(c:number,n:number,t:number,m:number)=>[...pieces(c,n),...pieces(t,m)];
    s.board=[[],pieces(y,4),[],pieces(p,5),pair(p,2,g,4),pair(y,2,b,4),pieces(y,4),
      [],pair(g,2,r,5),[],pair(b,2,r,5),[],pieces(g,4),[],[],pieces(b,4),pieces(b,5),pieces(p,4),pieces(g,5)];
    for(const color of [b,r,g,y]){
      const head=color===r?pair(p,1,r,4):pieces(color,4);
      s.queues.push([head,color===r?pieces(p,4):arrival(s),arrival(s)]);
    }
  }else{
    let count=cells.length-levels[s.level-1].holes;
    for(const i of shuffle(s,cells.map((_,i)=>i))){
      let mask=0;
      for(const j of around[i])if(s.board[j].length)mask|=1<<top(s.board[j]);
      const c=chooseColor(s,mask);
      if(c<0)continue;
      s.board[i]=pile(s,c,true);
      if(!--count)break;
    }
    // Four different openers. Subsequent draws can repeat colours.
    let mask=0;
    for(let slot=0;slot<4;slot++){
      const color=chooseColor(s,mask);
      mask|=1<<color;
      s.queues.push([pile(s,color),arrival(s),arrival(s)]);
    }
  }
  s.tray=s.queues.map(q=>q[0]);
}

function arrival(s:CoreState){
  return pile(s,chooseColor(s));
}

export function stars(s:CoreState,score=s.score){
  return s.zen || score<s.star1?0:score<s.star2?1:score<s.star3?2:3;
}

export function create(level=1, zen=false): CoreState {
  const spec=levels[level-1];
  const s: CoreState={level,zen,waveTier:zen?'zen':spec.waveTier,goal:0,maxLevels:levels.length,score:0,moves:0,combo:0,
    bestChain:0,flips:0,elapsedSec:0,refills:0,shuffles:0,seed:zen?0x2a13ff+30*7531+216:spec.seed,
    status:'playing',board:field(level,zen).cells.map(()=>[]),tray:[],queues:[],maxPop:0,remainingTiles:0,
    moveLimit:zen?0:spec.moveLimit,star1:zen?0:spec.star1,star2:zen?0:spec.star2,star3:zen?0:spec.star3,optScore:zen?0:spec.optScore};
  if (!zen) {
    opening(s);
    s.goal=s.star1;
    s.remainingTiles=s.board.reduce((n,a)=>n+a.length,0);
  } else {
    garden(s,20+level%6);
    for(let i=0;i<4;i++) {
      const head=deal(s);
      s.tray.push(head);
      s.queues.push([head,deal(s),deal(s)]);
    }
  }
  return s;
}

export function match(s:CoreState,slot:number,at:number) {
  if(!s.tray[slot]?.length)return 0;
  const c=top(s.tray[slot]);
  if (s.board[at].length) return 0;
  return field(s.level,s.zen).around[at].reduce((v,j)=>v+(top(s.board[j])===c?run(s.board[j]):0),0);
}
export function suggest(s:CoreState,slot=-1) {
  let best = -1, pick={slot:0,at:0};
  s.tray.forEach((a,t)=>{
    if (!a.length || slot>=0 && t!==slot) return;
    s.board.forEach((b,i)=>{
      if (b.length) return;
      const n=match(s,t,i);
      const value=n ? n+run(a) : 0;
      if (value>best) {best=value;pick={slot:t,at:i};}
    });
  });
  return pick;
}

export function tileCount(s:CoreState) {
  return [...s.board,...s.queues.flat()].reduce((sum,pile)=>sum+pile.length,0);
}

export const queueCount=(s:CoreState)=>s.queues.reduce((n,q)=>n+q.length,0);

export function place(s: CoreState, slot:number, at:number): Step[] {
  const b=s.board;
  if (s.status!=='playing' || !s.tray[slot]?.length || b[at]?.length!==0) return [];
  const {around}=field(s.level,s.zen);
  b[at]=s.tray[slot].slice();
  const steps:Step[]=[{kind:'drop',at,stack:[...b[at]]}];
  s.moves++; s.combo=0;
  s.queues[slot].shift();
  s.tray[slot]=s.queues[slot][0]??[];
  if(!s.zen){
    s.queues[slot].push(arrival(s));
    s.remainingTiles+=b[at].length;
  }
  let focus=at;
  for (;;) {
    const full=b.findIndex(a=>a.length>=10 && run(a)>=10);
    if (full!==-1) {
      const count=run(b[full]),color=top(b[full]);
      s.maxPop=Math.max(s.maxPop,count);
      steps.push({kind:'clear',at:full,count,color});
      b[full].length-=count;
      s.score+=count;
      if(!s.zen)s.remainingTiles-=count;
      s.combo++;
      s.bestChain=Math.max(s.combo,s.bestChain);
      continue;
    }
    let from=-1,to=-1,weight=-1;
    for(let i=0;i<b.length;i++) {
      if (!b[i].length) continue;
      for(const j of around[i]) {
        if (top(b[i])!==top(b[j])) continue;
        // Feed the new pile first, then prefer to uncover buried colours.
        const w=(j===focus?100:0)+(run(b[i])<b[i].length?15:0)+run(b[i]);
        if (w>weight) {weight=w;from=i;to=j;}
      }
    }
    if (from===-1) {
      if (!s.zen || b.some(a=>!a.length)) break;
      // A packed board always has two equal tops (19+ stacks, <=5 colours).
      // Collect one such pair, freeing space without discarding any pieces.
      from=b.findIndex(a=>run(a)===a.length);
      if (from<0 || !b.some((a,j)=>j!==from && top(a)===top(b[from])))
        from=b.findIndex((a,i)=>b.some((d,j)=>j!==i && top(d)===top(a)));
      to=b.findIndex((a,j)=>j!==from && top(a)===top(b[from]));
      s.shuffles++;
    }
    const count=run(b[from]),color=top(b[from]);
    steps.push({kind:'fly',from,at:to,count,color});
    b[to].push(...b[from].splice(-count));
    focus=to;
    s.flips+=count;
  }
  if (!s.zen) {
    if(s.moves===s.moveLimit)s.status=stars(s)?'won':'lost';
    else if(b.every(a=>a.length))s.status='lost';
    return steps;
  }
  if (b.filter(a=>a.length).length<10) {
    const empty=b.map(a=>!a.length);
    garden(s,10);
    s.refills++;
    const additions=b.flatMap((a,at)=>empty[at] && a.length?[{at,stack:a.slice()}]:[]);
    steps.push({kind:'deal',additions});
  }
  s.queues[slot].push(deal(s));
  return steps;
}

export const spacing = .041, flight = .169;
export function duration(step:Step) {
  switch(step.kind) {
    case 'drop': return .085;
    case 'fly': return flight+(step.count-1)*spacing;
    case 'clear': return .13;
    case 'deal': return .26;
  }
}
export class Timeline {
  elapsed = 0;
  index = 0;
  steps: Step[]; constructor(steps: Step[]) {this.steps=steps;}
  get current():Step|undefined {return this.steps[this.index];}
  advance(dt:number,finish:(step:Step)=>void) {
    this.elapsed+=dt;
    while(this.current && this.elapsed+1e-9>=duration(this.current)) {
      this.elapsed-=duration(this.current);
      finish(this.steps[this.index++]);
    }
  }
}
