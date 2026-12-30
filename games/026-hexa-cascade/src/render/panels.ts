import { colors, gradient, pool, star, tile, box } from './art';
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
  const rows=[
    [stack(20,53,4,0)+arrow+'<path d="M94 24L111 30V42L94 48L77 42V30Z" fill="#8ad0ca" stroke="#fff" stroke-width="3" stroke-dasharray="5 3"/>','Drag a stack onto any empty hex.'],
    [stack(21,53,2,3)+stack(21,45,3,1)+arrow+stack(94,53,5,1),'Matching tops flip together. New colors can chain!'],
    [stack(32,53,10,2)+'<path d="M80 1L86 23L109 29L86 35L80 57L74 35L51 29L74 23Z" fill="#ffb600" stroke="white" stroke-width="3"/>','10 or more of one color pop. Fill the bar to win!']
  ];
  return '<h1 id="heading">How to play</h1>'+rows.map(([art,text])=>'<div class="rule"><svg viewBox="0 0 116 68">'+art+'</svg><span>'+text+'</span></div>').join('')+
    '<button class="action" id="resume">Got it!</button><button class="secondary" id="lesson">Replay tutorial</button>';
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

export function victory(s:CoreState,best:number) {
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
  text('HEXA CASCADE!',35,20,'#146388');
  for(let i=-2;i<=2;i++){
    c.save();c.translate(210+i*53,92+Math.abs(i)*5);c.rotate(i*.2);
    c.scale(55,55);for(let j=0;j<3;j++){tile(c,[1,3,2,0,4][i+2],j===2);c.translate(0,-.095);}
    c.restore();
  }
  star(c,69,66,16,'white');star(c,346,55,13,'#fff');
  text(s.level===30?'Reef champion!':'Level '+s.level+' clear!',155,43,'#ff4671',true);
  box(c,32,175,356,119,24,gradient(c,0,175,0,294,'#ffffffef','#eafffae8'));
  text(s.bestChain+'× Cascade',217,39,'#117899');
  text(s.score+' popped   •   '+s.flips+' flips',248,22,'#155575');
  text(s.moves+' moves    /    '+s.elapsedSec.toFixed(1)+'s    /    Best '+best+'×',276,18,'#0f8886');
  text('Can you beat my chain?',325,23,'#144e74');
}
