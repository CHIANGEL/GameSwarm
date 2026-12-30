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

function parseStacks(code:string) {
  return code.split(' ').map(word=>word==='-' ? [] : Array.from(word,c=>'RBYPG'.indexOf(c)));
}
export function create(level=1, zen=false): CoreState {
  const spec=levels[level-1];
  const s: CoreState={level,zen,waveTier:zen?'zen':spec.waveTier,goal:zen?0:spec.goal,maxLevels:levels.length,score:0,moves:0,combo:0,
    bestChain:0,flips:0,elapsedSec:0,refills:0,shuffles:0,seed:zen?0x2a13ff+30*7531+216:spec.seed,
    status:'playing',board:field(level,zen).cells.map(()=>[]),tray:[]};
  if (!zen) {
    s.board=parseStacks(spec.board);
    s.tray=parseStacks(spec.tray);
  } else {
    garden(s,20+level%6);
    for(let i=0;i<3;i++) s.tray.push(deal(s));
  }
  return s;
}

export function match(s:CoreState,slot:number,at:number) {
  const c=top(s.tray[slot]);
  if (s.board[at].length) return 0;
  return field(s.level,s.zen).around[at].reduce((v,j)=>v+(top(s.board[j])===c?run(s.board[j]):0),0);
}
export function suggest(s:CoreState,slot=-1) {
  let best = -1, pick={slot:0,at:0};
  s.tray.forEach((a,t)=>{
    if (slot>=0 && t!==slot) return;
    s.board.forEach((b,i)=>{
      if (b.length) return;
      const n=match(s,t,i);
      const value=n ? n+run(a) : 0;
      if (value>best) {best=value;pick={slot:t,at:i};}
    });
  });
  return pick;
}

// The next stack depends only on the level seed and move number.
function nextStack(s:CoreState) {
  const color=random(s,5), size=3+random(s,3);
  const below=random(s,10)<6?1+random(s,2):0;
  return [...pieces((color+1+random(s,4))%5,below),...pieces(color,size-below)];
}

// Each transfer deletes a colour run. Rendering consumes the finite trace.
export function place(s: CoreState, slot:number, at:number): Step[] {
  const b=s.board;
  if (s.status!=='playing' || !s.tray[slot] || b[at]?.length!==0) return [];
  const {around}=field(s.level,s.zen);
  b[at]=s.tray[slot].slice();
  const steps:Step[]=[{kind:'drop',at,stack:[...b[at]]}];
  s.moves++; s.combo=0;
  let focus=at;
  for (;;) {
    const full=b.findIndex(a=>a.length>=10 && run(a)>=10);
    if (full!==-1) {
      const count=run(b[full]),color=top(b[full]);
      steps.push({kind:'clear',at:full,count,color});
      b[full].length-=count;
      s.score+=count;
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
      if ((!s.zen && s.level>1) || b.some(a=>!a.length)) break;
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
  if (!s.zen && s.score>=s.goal) s.status='won';
  if (!s.zen && s.level>1) {
    // No free space is a normal, retryable outcome after the last flip.
    if (s.status!=='won' && b.every(a=>a.length)) s.status='lost';
    s.tray[slot]=nextStack(s);
    return steps;
  }
  if (s.status==='playing' && b.filter(a=>a.length).length < (s.level<=10?5:10)) {
    garden(s,s.level<=10?5:10);
    s.refills++;
    steps.push({kind:'deal',board:b.map(a=>[...a])});
  }
  s.tray[slot]=deal(s);
  // Keep at least one playable match on the rack.
  if (s.status==='playing' && !b.some((a,i)=>!a.length && match(s,slot,i))) {
    const frontier=b.findIndex((a,i)=>a.length && around[i].some(j=>!b[j].length));
    if (frontier>=0) s.tray[slot]=pieces(top(b[frontier]),4);
  }
  return steps;
}

export const spacing = .061, flight = .235;
export function duration(step:Step) {
  switch(step.kind) {
    case 'drop': return .085;
    case 'fly': return flight+(step.count-1)*spacing;
    case 'clear': return .15;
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
