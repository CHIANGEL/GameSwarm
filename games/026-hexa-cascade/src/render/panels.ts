import { colors, gradient, pool, star, tile, box } from './art';
import { field, top } from '../core/simulation';
import type { review } from '../core/planner';
import type { CoreState } from '../core/types';
export const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const icons: Record<string,string>={
  sound:'<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 9q3 3 0 6m3-10q7 7 0 14"/>',
  buzz:'<rect x="7.5" y="4" width="9" height="16" rx="2"/><path d="M4 8v8m16-8v8M1 11v2m22-2v2"/>',
  restart:'<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>'
};
export function setIcons(){
  for(const [id,path] of Object.entries(icons)) $('#'+id).innerHTML='<svg viewBox="0 0 24 24">'+path+'</svg>';
}
function stack(x:number,y:number,n:number,id:number) {
  return Array.from({length:n},(_,j)=>'<path transform="translate('+x+' '+(y-j*4)+')" d="M0 -11L17 -5V5L0 11L-17 5V-5Z" fill="'+colors[id][2]+'" stroke="white" stroke-width="1.5"/>').join('');
}
export function rules(){
  const arrow='<path d="M44 32Q52 13 68 21M65 14L70 22L61 24" fill="none" stroke="#157497" stroke-width="4" stroke-linecap="round"/>';
  const sun='<path d="M88 4L96 23L114 31L96 40L88 60L80 40L61 31L80 23Z" fill="#ffb600" stroke="white" stroke-width="3"/>';
  const lanes=[1,0,4,3].map((color,i)=>{
    const x=16+i*28;
    return '<g transform="translate('+x+' 0) scale(.71)">'+stack(0,74,2,(color+2)%5)+stack(0,40,4,color)+'</g>';
  }).join('');
  const rows=[
    [stack(20,53,4,0)+arrow+'<path d="M94 24L111 30V42L94 48L77 42V30Z" fill="#8ad0ca" stroke="#fff" stroke-width="3" stroke-dasharray="5 3"/><circle cx="94" cy="36" r="5" fill="#ff3262"/>','Center the stack on a gap, or tap both. Keep placing mid-flip!'],
    [lanes,'Pick any front stack. Watch what’s next in each lane.'],
    [stack(22,55,10,3)+arrow+sun+'<text x="88" y="37" font-size="18" text-anchor="middle" fill="#155575">14!</text>','Match neighboring tops. At 10 or more, the whole color pops!'],
    [stack(17,26,3,0)+stack(27,55,2,4)+stack(50,37,2,1)+sun,'Leave room! Empty all four lanes and the rainbow sweeps up the rest.']
  ];
  return '<h1 id="heading">How to play</h1>'+rows.map(([art,text])=>'<div class="rule"><svg viewBox="0 0 116 68">'+art+'</svg><span>'+text+'</span></div>').join('')+
    '<button class="action" id="resume">Got it!</button><button class="secondary" id="lesson">Replay Guide</button>';
}
export function chapters(s:CoreState,unlocked:number,completed:number){
  let html='<h1 id="heading">Choose a level</h1>';
  ['Mint Lagoon','Crystal Cove','Rainbow Reef'].forEach((name,j)=>{
    html+='<h3 style="font:21px Bubble;margin:0">'+name+'</h3><div class="grid" style="grid-template-columns:repeat(5,1fr)">';
    for(let i=j*10+1;i<=j*10+10;i++) html+='<button data-level="'+i+'" class="'+(!s.zen&&s.level===i?'here':i<=completed?'done':'')+'" '+(i>unlocked?'disabled':'')+'>'+i+'</button>';
    html+='</div>';
  });
  return html+'<button class="action" style="margin-top:0" id="zen">'+(s.zen?'Back to levels':'∞ Zen mode')+'</button>';
}

export function victory(s:CoreState) {
  const canvas=$<HTMLCanvasElement>('#card');
  const c=canvas.getContext('2d')!;
  c.scale(2,2);
  pool(c,420,342);
  const text=(str:string,y:number,size:number,color:string,outline=false)=>{
    c.font=size+'px Bubble'; c.textAlign='center';c.lineJoin='round';
    if (outline) {
      c.lineWidth=10;c.strokeStyle='#135a80';c.strokeText(str,210,y+3);
      c.lineWidth=7;c.strokeStyle='white';c.strokeText(str,210,y);
    }
    c.fillStyle=color;c.fillText(str,210,y);
  };
  text('HEXA CASCADE!   •   LEVEL '+s.level,35,20,'#146388');
  for(let i=-2;i<=2;i++){
    c.save();c.translate(210+i*53,92+Math.abs(i)*5);c.rotate(i*.2);
    c.scale(55,55);for(let j=0;j<3;j++){tile(c,[1,3,2,0,4][i+2],j===2);c.translate(0,-.095);}
    c.restore();
  }
  star(c,69,66,16,'white');star(c,346,55,13,'#fff');
  text('BOARD CLEARED!',155,42,'#ff4671',true);
  box(c,32,175,356,119,24,gradient(c,0,175,0,294,'#ffffffef','#eafffae8'));
  const highChain=s.bestChain>=10;
  const pop=s.maxPop+'× MAX POP',chain=s.bestChain+'× Cascade';
  text(highChain?chain:pop,214,38,'#117899');
  text((highChain?pop:chain)+'    /    '+s.elapsedSec.toFixed(1)+'s',246,23,'#155575');
  text(s.score+' cleared   •   0 left   •   +'+s.bonus+' bonus',276,18,'#0f8886');
  text('Can you beat my '+(highChain?chain:s.maxPop+'-tile pop')+'?',325,22,'#144e74');
}

export function recap({examples,outcome}:ReturnType<typeof review>){
  const names=['red','blue','yellow','purple','green'];
  const tips=examples.map(({state,move})=>{
    const {cells,width,height}=field(state.level);
    const color=top(state.tray[move.slot]);
    const board=cells.map(({x,y},i)=>{
      const id=top(state.board[i]),target=move.at===i;
      const fill=target?colors[color][2]:id<0?'#83c8ca':colors[id][1];
      return `<g transform="translate(${width*10+x*20} ${height*9+y*17})">
        <path d="M0 -10L9 -5V5L0 10L-9 5V-5Z" fill="${fill}" stroke="${target?'#164361':'white'}" stroke-width="${target?2:1}" />
        ${target?'<path d="M0-7L2-2L7 0L2 2L0 7L-2 2L-7 0L-2-2Z" fill="white"/>':''}</g>`;
    }).join('');
    const position='Lane '+(move.slot+1);
    return `<div><b>Move ${state.moves+1}</b><svg viewBox="-2 -2 ${width*20+4} ${height*18+4}">${board}</svg>${position} · ${names[color]}</div>`;
  });
  const [a,b]=examples.map(({state,move})=>names[top(state.tray[move.slot])]);
  const benefit=outcome.status==='won'?'finish this level':outcome.combo>1?'start a '+outcome.combo+'× cascade':'make room';
  return `<h1 id="heading">Board full!</h1><p>Try ${a}${b?' then '+b:''} on the stars to ${benefit}.</p>
    <div class="recap">${tips.join('')}</div>
    <button class="action" id="retry">Try again</button><button id="all" class="secondary">Levels</button>`;
}
