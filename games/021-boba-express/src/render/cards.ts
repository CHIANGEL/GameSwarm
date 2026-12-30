import {isOpen} from '../core/simulation';
import type {CoreState} from '../core/types';
import {cup, gradient, ink, label, palette, pearl, rect, star, trace, tray, type Pen} from './art';

function pen(element:HTMLCanvasElement) {
  const c=element.getContext('2d')!;
  c.lineJoin=c.lineCap='round';
  c.clearRect(0,0,element.width,element.height);
  return c;
}
function pointer(c:Pen,x:number,y:number){
  trace(c,[x-20,y,x+18,y],ink,8);
  trace(c,[x+6,y-12,x+18,y,x+6,y+12],ink,8);
}
export function illustrations(){
  const mascot=pen(document.querySelector('#mascot')!);
  cup(mascot,84,111,1.27,0,6,6,true);
  star(mascot,144,58,20,'#ffff88');
  const [a,b,c]=Array.from(document.querySelectorAll<HTMLCanvasElement>('article canvas'),pen);
  tray(a,65,72,112,77,1,4,0,true);
  pointer(a,146,70);
  cup(a,200,73,.57,1,0,4,false);
  pearl(b,34,75,27,0,1);pearl(b,89,41,24,0);
  pointer(b,118,78);
  cup(b,181,80,1,0,6,6,true);
  for(let i=0;i<3;i++)cup(c,45+i*70,77,.68,i,6,6,true);
  star(c,77,31,17,'white');star(c,161,98,18,'white');
}

// At a jam, no docked cup matches a head. Conservation guarantees
// at least one matching tray remains. Prefer a reachable, shallow one.
export const colorNames=['pink','green','purple','yellow','brown'];
export function drawTip(s:CoreState) {
  const cost=(t:CoreState['board'][number])=>isOpen(s,t)?0:t.row+1;
  const targets=s.board.filter(t=>s.lanes.some(q=>q[0]===t.color));
  const t=targets.sort((a,b)=>cost(a)-cost(b) || a.cap-b.cap)[0];
  const c=pen(document.querySelector('#tipPic')!);
  pearl(c,90,76,48,t.color,1);
  pointer(c,216,76);
  tray(c,365,78,167,103,t.color,t.cap,t.dir,true);
  const action=isOpen(s,t)?'Save a slot for':'Uncover';
  document.getElementById('tip')!.textContent=action+' the '+colorNames[t.color]+
    ' tray in column '+(t.col+1)+(isOpen(s,t)?'.':' earlier.');
}

export function drawCard(s:CoreState,time:number,best:number,boost:boolean,record:boolean){
  const c=pen(document.querySelector('#postcard')!);
  const flavor=(s.level-1)%5;
  const g=gradient(c,0,686,'#ffed96',palette[flavor][0],palette[flavor][1]);
  rect(c,0,0,840,686,0,g);
  for(let i=0;i<24;i++){
    c.save();c.translate(420,275);c.rotate(i*Math.PI/12);
    c.beginPath();c.moveTo(0,0);c.lineTo(-47,-600);c.lineTo(47,-600);c.fillStyle='#fffcaf40';c.fill();c.restore();
  }
  for(let i=0;i<48;i++){
    const x=(i*137)%840,y=i*53%666;
    star(c,x,y,6+i%15,i%3?'#fffde8':palette[i%5][1],i);
  }
  rect(c,140,25,560,57,29,ink);
  label(c,'BOBA EXPRESS!   •   LV '+s.level+'   •   '+(boost?'2× ON':'1×'),420,56,33,'#fffae3');
  label(c,s.level===30?'All 30 delivered!':s.peak===s.total?'Perfect streak!':'Order complete!',420,145,83,'#bb2948','#772d34',18);
  label(c,s.level===30?'All 30 delivered!':s.peak===s.total?'Perfect streak!':'Order complete!',420,138,83,'#fffbe1','#e93a61',11);
  cup(c,420,311,1.65,flavor,6,6,true);
  for(const sign of [-1,1]){
    pearl(c,420+sign*179,337,57,(flavor+(sign===1?2:1))%5,1);
    pearl(c,420+sign*284,267,38,(flavor+(sign===1?3:4))%5);
    star(c,420+sign*124,264,35,'#fff');
  }
  rect(c,51,431,738,149,38,'#fff9de',ink,6);
  const clock=(centis:number)=>(centis/100).toFixed(2)+'s';
  const stats=[['STREAK','×'+s.peak],[record?'NEW BEST':'YOUR TIME',clock(time)],['PEARLS',s.pearls+'']];
  stats.forEach(([name,value],i)=>{
    label(c,name,157+i*263,471,i===1?33:28,ink);
    label(c,value,157+i*263,535,i===1?Math.min(80,450/value.length):56,['#df315d','#008a6c','#873aca'][i]);
  });
  const challenge=s.total+' cups  •  Best '+clock(best)+'  •  Beat me!';
  label(c,challenge,420,635,Math.min(50,1420/challenge.length),'#fffceb',palette[flavor][3],9);
}
