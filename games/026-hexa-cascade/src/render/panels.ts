import { colors, gradient, pool, star, tile, box } from './art';
import type { ledger } from '../progress';
import { field, stars, top } from '../core/simulation';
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
const medal='<path d="M12 1 15.5 8 23 9 17.5 14.6 18.9 22 12 18.5 5.1 22 6.5 14.6 1 9 8.5 8Z"/>';
const badge='<svg viewBox="-1 -1 26 26" aria-hidden="true">'+medal+'</svg>';
const markers=[45,70,95];
export function meter(s:CoreState,score:number){
  const left=s.moveLimit-s.moves;
  $('#moves b').textContent=s.zen?'∞':String(left);
  $('#moves span').innerHTML=left===1?'Move<br>Left':'Moves<br>Left';
  $('#moves').classList.toggle('low',!s.zen && left<=3);
  $('#score').textContent=String(score);
  const bar=$('#bar'),targets=[s.star1,s.star2,s.star3];
  const n=stars(s,score);
  $('#meter').classList.toggle('zen',s.zen);
  let width=s.zen?score%100:100;
  if(!s.zen && n<3){
    // Give each late interval its own space even on narrow phone screens.
    const from=markers[n-1]??0,start=targets[n-1]??0;
    width=from+(markers[n]-from)*(score-start)/(targets[n]-start);
  }
  bar.style.width=width+'%';
  document.querySelectorAll<HTMLElement>('.mark').forEach((el,i)=>{
    if(!el.childElementCount){
      el.innerHTML=badge+'<b>'+(i+1)+'</b><small></small>';
      el.style.left=markers[i]+'%';
    }
    el.querySelector('small')!.textContent=String(targets[i]);
    el.classList.toggle('lit',n>i);
  });
  $('#meter').setAttribute('aria-label',score+' cleared'+(!s.zen && n<3?', next star at '+targets[n]:''));
}
export function rules(){
  const arrow='<path d="M44 32Q52 13 68 21M65 14L70 22L61 24" fill="none" stroke="#157497" stroke-width="4" stroke-linecap="round"/>';
  const sun='<path d="M88 4L96 23L114 31L96 40L88 60L80 40L61 31L80 23Z" fill="#ffb600" stroke="white" stroke-width="3"/>';
  const lanes=[1,0,4,3].map((color,i)=>{
    const x=16+i*28;
    return '<g transform="translate('+x+' 0) scale(.68)">'+stack(0,79,2,(color+2)%5)+stack(0,53,2,(color+3)%5)+stack(0,30,4,color)+'</g>';
  }).join('');
  const medals=[100,250,500].map((n,i)=>'<g transform="translate('+(4+i*38)+' 11)"><g fill="#ffbf13" stroke="#ec8616" stroke-width="1.5" transform="translate(3,0)">'+medal+'</g><text x="15" y="45" text-anchor="middle" fill="#155575" font-size="16">'+n+'</text></g>').join('');
  const rows=[
    [stack(20,53,4,0)+arrow+'<path d="M94 19L114 28V44L94 53L74 44V28Z" fill="#49eccc" stroke="#118893" stroke-width="3"/><g opacity=".78">'+stack(94,42,3,0)+'</g>','Drag to the glow or tap twice. No snap on filled spaces.'],
    [lanes,'Pick any front stack. Lanes refill instantly. Keep placing mid-flip!'],
    [stack(22,55,10,3)+arrow+sun+'<text x="88" y="37" font-size="18" text-anchor="middle" fill="#155575">14!</text>','Match nearby tops. At 10+, all matching tiles pop and score!'],
    [medals,'Finish your moves with a star. Don’t fill the board! More stars earn more coins.']
  ];
  return '<h1 id="heading">How to play</h1>'+rows.map(([art,text])=>'<div class="rule"><svg viewBox="0 0 116 68">'+art+'</svg><span>'+text+'</span></div>').join('')+
    '<button class="action" id="resume">Got it!</button><button class="secondary" id="lesson">Replay Guide</button>';
}
export function chapters(s:CoreState,p:ReturnType<typeof ledger>,completed:number){
  let html=`<h1 id="heading">Choose a level</h1><div class="bank"><span id="starTotal">${badge} ${p.totalStars}/90</span>
    <span id="wallet"><i></i> ${p.coins.toLocaleString('en-US')}</span></div>`;
  ['Mint Lagoon','Crystal Cove','Rainbow Reef'].forEach((name,j)=>{
    html+='<h3>'+name+'</h3><div class="grid">';
    for(let i=j*10+1;i<=j*10+10;i++){
      const count=p.bestStars[i-1],state=!s.zen&&s.level===i?'here':i<=completed?'done':'';
      const row=[1,2,3].map(k=>'<i class="'+(k<=count?'lit':'')+'">'+badge+'</i>').join('');
      html+=`<button data-level="${i}" aria-label="Level ${i}, ${count} stars" class="${state}" ${i>p.highestUnlockedLevel?'disabled':''}>${i}<span>${row}</span></button>`;
    }
    html+='</div>';
  });
  return html+'<button class="action" style="margin-top:0" id="zen">'+(s.zen?'Back to levels':'∞ Zen mode')+'</button>';
}

export function victory(s:CoreState,award:{earnedCoins:number,upgraded:boolean},age:number) {
  const c=$<HTMLCanvasElement>('#card').getContext('2d')!;
  c.setTransform(2,0,0,2,0,0);
  pool(c,420,342);
  const text=(str:string,y:number,size:number,color:string,outline=false)=>{
    c.font=size+'px Bubble'; c.textAlign='center';c.lineJoin='round';
    if (outline) {
      c.lineWidth=10;c.strokeStyle='#135a80';c.strokeText(str,210,y+3);
      c.lineWidth=7;c.strokeStyle='white';c.strokeText(str,210,y);
    }
    c.fillStyle=color;c.fillText(str,210,y);
  };
  const rank=stars(s);
  text('HEXA CASCADE!   •   LEVEL '+s.level,31,20,'#146388');
  for(let i=0;i<3;i++){
    const hit=age-.2*i;
    const lit=i<rank && hit>0;
    const pulse=lit?Math.sin(Math.min(1,hit/.32)*Math.PI)*.25:0;
    c.save();c.translate(210+(i-1)*83,i===1?78:90);c.rotate((i-1)*.18);
    c.scale(1+pulse,1+pulse);
    const r=i===1?45:39;
    c.lineJoin='round';
    star(c,0,4,r,'#166793',5);
    c.lineWidth=9;c.strokeStyle='#166793';c.stroke();
    star(c,0,0,r,'#93cacf',5);
    c.lineWidth=6;c.strokeStyle='white';c.stroke();
    if(lit){
      c.fillStyle=gradient(c,0,-r,0,r,'#fff994','#ffd736','#ff9f00');c.fill();
      c.strokeStyle='#ed8d08';c.lineWidth=2;c.stroke();
      star(c,-10,-7,8,'white');
      for(let j=0;j<6;j++){
        c.rotate(Math.PI/3);star(c,0,52+pulse*90,2+26*pulse,'white');
      }
    }
    c.restore();
  }
  for(const i of [-1,1]){
    c.save();c.translate(210+152*i,84);c.rotate(i*.23);c.scale(43,43);
    for(let j=0;j<4;j++){tile(c,[1,3,2,0][j],j===3);c.translate(0,-.109);}
    c.restore();
  }
  text(rank===3?'PERFECT!':'LEVEL COMPLETE!',165,rank===3?46:37,'#ff4671',true);
  box(c,25,180,370,117,24,gradient(c,0,180,0,297,'#fffffffa','#eafffafa'));
  const line=rank===3?s.star3+' for 3 stars':([0,s.star2,s.star3][rank]-s.score)+' to '+(rank+1)+' stars';
  text(s.score+' cleared   /   '+line,214,24,'#117899');
  text(s.maxPop+'× MAX POP    •    '+s.bestChain+'× Cascade',244,21,'#155575');
  const bounce=Math.sin(Math.min(1,Math.max(0,age-.52)/.45)*Math.PI);
  text(award.earnedCoins?'+'+award.earnedCoins+(award.upgraded?' BONUS':'')+' COINS!':'Coins already collected',280,25+4*bounce,'#b95a00');
  text('Can you beat my '+s.score+' tiles in '+s.moves+' moves?',325,20,'#144e74');
}

export function recap({examples,outcome}:ReturnType<typeof review>,s:CoreState){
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
  const low=s.moves===s.moveLimit;
  const advice=a?'Try '+a+(b?' then '+b:'')+' on the stars to '+benefit+'.':'Bridge matching tops for a bigger chain.';
  const deficit=s.star1-s.score,left=s.moveLimit-s.moves;
  const goal=low?s.score+' / '+s.star1+' · '+deficit+' more '+(deficit===1?'tile':'tiles')+' for 1 star!':
    s.score+' cleared · '+left+' '+(left===1?'move':'moves')+' left';
  return `<h1 id="heading">${low?'NOT ENOUGH CLEARED!':'Board Full!'}</h1>
    <p>${goal}</p>
    <p>${advice}</p>
    <div class="recap">${tips.join('')}</div>
    <button class="action" id="retry">Try again</button><button id="all" class="secondary">Levels</button>`;
}
