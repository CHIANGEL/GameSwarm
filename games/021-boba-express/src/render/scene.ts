import { gradient, oval, rect, star, trace, type Pen } from './art';
import type { CoreState } from '../core/types';

export function layout(w:number,h:number,s:CoreState) {
  const portrait=w/h<.84;
  const unit=Math.min(h/720,w/890);
  const frame=Math.min(w*.96,h*1.16);
  const railW=Math.min(w*.96, h*1.12);
  const railH=Math.min(railW*.133, h*(portrait?.066:.078));
  const railY=h*(portrait?.195:.182);
  const count=Math.max(6,Math.floor((railW-railH*1.42)/(railH*.815)));
  const pitch=(railW-railH*1.42)/count;
  const railX=(w-railW)/2+railH*.71+pitch*.5;
  const dockW=Math.min(w*.957,h*1.027);
  const dockH=Math.min(h*.155, dockW*.275);
  const dockY=h*(portrait?.404:.429);
  const dockStep=dockW*.194;
  const gridY=h*(portrait?.765:.777);
  const gridH=Math.min(h*(portrait?.391:.38),frame*(s.rows===4?.98:.85));
  const gridW=Math.min(w*.951,h*(s.rows===4?1.03:1.046));
  const stepX=(gridW-Math.min(gridW*.047,32))/s.cols;
  const stepY=(gridH-gridH*.059)/s.rows;
  const gap=Math.min(stepX*.086,stepY*.132);
  const tileW=stepX-gap, tileH=stepY-gap;
  const gridX=w/2-stepX*(s.cols-1)*.5;
  const gridTop=gridY-stepY*(s.rows-1)*.5;
  const hintY=(gridY-gridH/2+dockY+dockH/2)/2;
  const font=Math.min(h*.035,w*.046);
  return {w,h,unit,portrait,railW,railH,railX,railY,pitch,count,dockW,dockH,dockY,dockStep,
    gridY,gridH,gridW,gridX,gridTop,stepX,stepY,tileW,tileH,hintY,font,
    slot:(i:number)=>w/2+(i-2)*dockStep};
}
export type Layout = ReturnType<typeof layout>;

export function backplate(c:Pen,l:Layout,s:CoreState) {
  const {w,h,railW,railH,railY,gridW,gridH,gridY,dockW,dockH,dockY,dockStep}=l;
  const trim = ['#ec8b63','#539c7b','#9b6395'][s.chapter];
  const light = ['#fff2d7','#eaffde','#fff0f8'][s.chapter];
  c.lineJoin=c.lineCap='round';
  const k=railH/54;
  if(s.chapter===2){
    const n=Math.max(8,Math.ceil(w/68));
    for(let i=0;i<=n;i++){
      const x=i*w/n, y=(.088+Math.sin(i*3.14/n)*.032)*h;
      oval(c,x,y,k*12,k*12,'#fff78d32');
      oval(c,x,y,k*5,k*7,'#ffeb79','#fffad3',2*k);
    }
  }
  // Double glass chutes with metal ferrules and a pearl exit at the left.
  for(let i=0;i<2;i++) {
    const y=railY+i*railH*1.095, x=(w-railW)/2;
    c.save();
    c.translate(x,y);
    rect(c,0,-railH*.41,railW,railH,railH/2,'#71382044');
    rect(c,0,-railH*.5,railW,railH,railH/2,gradient(c,-railH/2,railH,'#fffff8','#f1fbff','#a6d8e6'),'#906057',2.6*k);
    rect(c,railH*.18,-railH*.40,railW-railH*.36,railH*.8,railH*.4,
      gradient(c,-railH*.4,railH*.8,'#a4c5cf','#e6f8ff','#fffdf7'),'#c4e3e9',2*k);
    for (const d of [1,-1]) {
      c.save();c.translate(d>0?0:railW,0);c.scale(d*k,k);
      rect(c,1,-26,37,52,23,gradient(c,-25,52,'#fff5d6','#ffbe7c','#ec8051'),'#96543d',2.5);
      rect(c,26,-28,13,56,6,gradient(c,-28,56,'#fffffe','#ffddb0','#ee9e6f'),'#a66149',2);
      oval(c,16,-12,7,4,'#fff8d3',undefined,0,-.6);
      if(d>0)trace(c,[20,-6,13,1,20,8],'#a65337',5);
      else oval(c,16,3,5,5,'#c56a43','#ffe6b5',2);
      c.restore();
    }
    c.restore();
  }
  const dockX=(w-dockW)/2;
  const u=Math.min(dockH/105,dockStep/115);
  c.save();c.translate(dockX,dockY-dockH/2);
  rect(c,-3*u,9*u,dockW+6*u,dockH,29*u,'#893e2750');
  rect(c,0,5*u,dockW,dockH,26*u,'#da7b4c','#ae5432',3*u);
  rect(c,0,0,dockW,dockH,26*u,gradient(c,0,dockH,'#ffefcb','#ffcc95','#ffb877'),'#a95835',3*u);
  rect(c,4*u,4*u,dockW-8*u,dockH-8*u,23*u,'transparent','#fff0c9',3*u);
  for(let i=0;i<5;i++){
    const x=l.slot(i)-dockX,y=dockH/2;
    const sw=dockStep*.91,sh=dockH*.79,sr=Math.min(19*u,sw*.21);
    rect(c,x-sw/2,y-sh/2+3*u,sw,sh,sr,'#fff1ce');
    rect(c,x-sw/2,y-sh/2,sw,sh,sr,gradient(c,y-sh/2,sh,'#df895c','#f5ae79','#ffca91'));
    c.setLineDash([7*u,7*u]);
    rect(c,x-sw/2+4*u,y-sh/2+4*u,sw-8*u,sh-8*u,sr-2*u,'transparent','#a96040',2.5*u);
    c.setLineDash([]);
    c.save();c.translate(x,y); c.scale(u*1.21,u*1.21);
    c.beginPath();c.moveTo(-15,-11);c.lineTo(-11,16);c.lineTo(11,16);c.lineTo(15,-11);c.closePath();c.fillStyle='#ffdfab93';c.fill();
    trace(c,[-15,-11,-11,16,11,16,15,-11],'#b66b47ce',4);
    trace(c,[-17,-12,17,-12],'#b66b47a6',5);
    trace(c,[4,-14,9,-24,14,-24],'#b66b47a6',4);
    for(let j=-1;j<=1;j++)oval(c,j*6,9,2,2,'#b66b47b0');
    c.restore();
  }
  c.restore();
  const v=Math.min(gridW/680,gridH/245),gx=(w-gridW)/2,gy=gridY-gridH/2;
  rect(c,gx-4*v,gy+10*v,gridW+8*v,gridH,34*v,'#96482641');
  rect(c,gx,gy+6*v,gridW,gridH,29*v,trim,'#9e513e',3*v);
  rect(c,gx,gy,gridW,gridH,29*v,light,'#b76645',3*v);
  c.setLineDash([5*v,7*v]);
  rect(c,gx+7*v,gy+6*v,gridW-14*v,gridH-12*v,22*v,'transparent',trim,2*v);
  c.setLineDash([]);
  for(let i=0;i<s.cols;i++) for(let j=0;j<s.rows;j++) {
    const x=l.gridX+i*l.stepX,y=l.gridTop+j*l.stepY;
    rect(c,x-l.tileW/2,y-l.tileH/2,l.tileW,l.tileH,16*v,'#bb70401c');
    star(c,x,y,l.tileH*.16,trim+'42');
  }
}
