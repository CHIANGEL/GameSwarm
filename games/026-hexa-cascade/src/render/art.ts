export type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
export const colors=[
  ['#ffb4ae','#ff6b81','#ff395f','#e2114d','#a01043'],
  ['#9cf5ff','#42cfff','#129afa','#086dd9','#1449ae'],
  ['#fff4a2','#ffdf47','#ffb919','#f68a06','#c06013'],
  ['#e6c2ff','#c588ff','#a75bfc','#7d38d9','#5620a9'],
  ['#acffdb','#47efa9','#13d698','#03ad83','#008372']
];
export const tau=Math.PI*2;
export function gradient(c:Ctx,x:number,y:number,a:number,b:number,...stops:string[]){
  const g=c.createLinearGradient(x,y,a,b);
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
  return g;
}
export function ellipse(c:Ctx,x:number,y:number,w:number,h:number,color:Paint){
  c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fillStyle=color;c.fill();
}
export function box(c:Ctx,x:number,y:number,w:number,h:number,r:number,color:Paint) {
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
}
export function hex(c:Ctx,x:number,y:number,w:number,h:number,fill?:Paint,stroke?:Paint,line=.02,round=.16){
  const dx=w/2,dy=h/2;
  const path=[[0,-dy],[dx,-dy/2],[dx,dy/2],[0,dy],[-dx,dy/2],[-dx,-dy/2]];
  c.beginPath();
  c.moveTo(x-dx/2,y-dy*.75);
  for(let i=0;i<6;i++){
    const [u,v]=path[i],[a,b]=path[(i+1)%6],[p,q]=path[(i+5)%6];
    c.lineTo(x+u+(p-u)*round,y+v+(q-v)*round);
    c.quadraticCurveTo(x+u,y+v,x+u+(a-u)*round,y+v+(b-v)*round);
  }
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
}
export function star(c:Ctx,x:number,y:number,r:number,fill:string,points=4){
  c.beginPath();
  for(let i=0;i<points*2;i++){
    const a=i*Math.PI/points;
    const d=i%2?(points===4?.28:.52)*r:r;
    c.lineTo(x+Math.sin(a)*d,y-Math.cos(a)*d);
  }
  c.closePath();c.fillStyle=fill;c.fill();
}
function palm(c:Ctx,x:number,y:number,r:number,turn:number) {
  c.save();c.translate(x,y);c.rotate(turn);c.scale(r,r);
  for(let i=-3;i<=3;i++){
    c.save();c.rotate(i*.34);
    const l=1-.032*i*i;
    c.scale(l,l);
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(.36,-.06,.68,-.3,1,.08);
    c.bezierCurveTo(.66,.014,.46,.27,0,0);
    c.fillStyle=gradient(c,.4,-.09,.48,.15,'#caff59','#4cdb74','#00ad87');c.fill();
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.7,-.06,1,.08);
    c.bezierCurveTo(.66,.014,.46,.27,0,0);
    c.fillStyle='#00787847';c.fill();
    c.strokeStyle='#bcff918f';c.lineWidth=.008;c.stroke();
    c.restore();
  }
  c.restore();
}
function blossom(c:Ctx,x:number,y:number,r:number){
  c.save();c.translate(x,y);c.scale(r,r);
  ellipse(c,0,.15,.84,.82,'#0d7e8940');
  for(let i=0;i<5;i++){
    c.rotate(tau/5);c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-.9,-.67,.03,-1.37,.35,-.78);
    c.bezierCurveTo(.55,-.4,.1,-.3,0,0);
    c.fillStyle=gradient(c,0,-.99,0,0,'#ffffff','#fff4dc','#ffb11f');c.fill();
  }
  ellipse(c,0,0,.2,.2,'#ffbd28');ellipse(c,-.05,-.05,.11,.09,'#fff685');
  c.restore();
}
export function pool(c:Ctx,w:number,h:number){
  c.fillStyle=gradient(c,0,0,w*.38,h,'#77e6d8','#c5f8db','#86ebde','#54d6df');
  c.fillRect(0,0,w,h);
  const u=Math.min(w*.48,h);
  let seed=133;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<90;i++){
    const x=rnd()*w,y=rnd()*h,r=(rnd()*.05+.009)*u;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ffffff48');g.addColorStop(1,'#ffffff00');
    ellipse(c,x,y,r,r,g);
  }
  for(let i=0;i<16;i++){
    const x=rnd()*w,y=rnd()*h,r=(.064+rnd()*.113)*u;
    for(let j=1;j<4;j++){
      c.beginPath();c.ellipse(x,y,r*j*.52,r*j*.15,-.19,j*2,j*2+2+rnd());
      c.lineWidth=u*.003;c.strokeStyle='#ffffff44';c.stroke();
    }
  }
  for(let i=0;i<58;i++){
    const x=rnd()*w,y=rnd()*h,r=(.002+rnd()*.014)*u;
    if(i%2) star(c,x,y,r,'#ffffffe0');
    else {
      ellipse(c,x,y,r,r,'#dcffff70');c.lineWidth=1;c.strokeStyle='#ffffffa8';c.stroke();
      ellipse(c,x-r*.33,y-r*.4,r*.27,r*.18,'white');
    }
  }
  const wide=w>h;
  palm(c,-u*.121,h+u*.08,u*.5,-.7);
  palm(c,w+u*.08,h+.12*u,u*.46,3.91);
  palm(c,w+.118*u,wide?h*.237:h*.33,u*.31,2.73);
  palm(c,-u*.09,h*.28,u*.26,.4);
  blossom(c,u*.09,h-.09*u,u*.067);
  blossom(c,w-u*.08,h-.052*u,u*.048);
  blossom(c,w-.055*u,(wide?h*.237:h*.33)+.013*u,u*.033);
}

// Unit-sized chip sprites baked at high resolution. Their edges remain round
// during flips and the visible side wall is shared between successive layers.
export function tile(c:Ctx,id:number,face:boolean) {
  const [light,hi,mid,lo,dark]=colors[id];
  hex(c,0,.082,.90,.827,dark);
  hex(c,0,.062,.9,.825,gradient(c,-.45,0,.45,0,lo,mid,lo,dark,lo),dark,.009);
  hex(c,0,.031,.9,.826,gradient(c,-.45,0,.45,0,mid,hi,mid,lo,mid));
  hex(c,0,0,.9,.827,gradient(c,-.28,-.35,.1,.4,light,hi,mid),lo,.009);
  if (!face) return;
  hex(c,0,-.006,.86,.786,gradient(c,.03,-.38,.04,.34,hi,mid,mid,hi),'#ffffff87',.012);
  c.save();
  c.clip();
  c.beginPath();c.moveTo(-.5,-.5);c.lineTo(.5,-.5);
  c.bezierCurveTo(.36,-.19,-.33,-.04,-.5,-.06);
  c.fillStyle=gradient(c,-.21,-.36,-.11,-.03,'#ffffff7c','#ffffff12');c.fill();
  c.restore();
  c.beginPath(); c.moveTo(-.355,-.176);c.lineTo(-.106,-.282);
  c.lineCap='round';c.strokeStyle='#ffffffaa';c.lineWidth=.03;c.stroke();
  ellipse(c,-.05,-.306,.021,.014,'#ffffffb0');
  ellipse(c,.318,.14,.044,.014,'#ffffff70');
}
