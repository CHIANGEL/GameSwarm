export type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
export const palette = [
  ['#ffb5cb','#ff5487','#eb2464','#a2224c','#ffedf4'],
  ['#b6f786','#55d888','#15a877','#08775e','#edffdd'],
  ['#e9c3ff','#b882ff','#8e50e4','#6233a8','#fcf2ff'],
  ['#fff28d','#ffbb23','#ff861e','#ce5714','#fff9d6'],
  ['#ffd09e','#bb7146','#8f4730','#582838','#ffe5cd']
];
export const clamp = (x:number) => Math.max(0,Math.min(1,x));
export const ease = (x:number) => 1 - (1-clamp(x))**3;
export const ink = '#632e36';
export function gradient(c:Pen, y:number, h:number, ...colors:string[]) {
  const g = c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i) => g.addColorStop(i / (colors.length-1),color));
  return g;
}
export function paint(c:Pen, fill:Paint, stroke?:string, line=1) {
  c.fillStyle=fill;
  c.fill();
  if (stroke) {c.lineWidth=line;c.strokeStyle=stroke;c.stroke();}
}
export function rect(c:Pen,x:number,y:number,w:number,h:number,r:number,fill:Paint,stroke?:string,line=1) {
  c.beginPath();c.roundRect(x,y,w,h,r);paint(c,fill,stroke,line);
}
export function oval(c:Pen,x:number,y:number,w:number,h:number,fill:Paint,stroke?:string,line=1,angle=0) {
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,Math.PI*2);paint(c,fill,stroke,line);
}
export function trace(c:Pen,points:number[],stroke:string,line:number) {
  c.beginPath(); c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.lineWidth=line;c.strokeStyle=stroke;c.stroke();
}
export function path(c:Pen, data:string, fill:Paint, stroke?:string, line=1) {
  const p = new Path2D(data);
  c.fillStyle=fill;c.fill(p);
  if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke(p);}
}
export function label(c:Pen, text:string, x:number,y:number,size:number, color:string, border?:string, width=size*.17) {
  c.textAlign='center'; c.textBaseline='middle';
  c.font=size+'px "Lilita One",sans-serif';
  if(border){c.lineWidth=width;c.strokeStyle=border;c.strokeText(text,x,y);}
  c.fillStyle=color;c.fillText(text,x,y);
}
export function star(c:Pen,x:number,y:number,r:number,color='#fff',rotation=0){
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(r,r);
  path(c,'M0 -1 Q.16 -.16 .86 0 Q.16 .16 0 1 Q-.16 .16 -.86 0 Q-.16 -.16 0 -1',color);
  c.restore();
}
export function face(c:Pen,x:number,y:number,r:number,happy=false,blink=false) {
  c.save();c.translate(x,y);c.scale(r,r);
  for(const d of [-1,1]){
    oval(c,d*39,10,10,6,'#ff6d8099');
    if(happy || blink) {
      c.beginPath();c.moveTo(d*27-7,0);c.quadraticCurveTo(d*27,blink?1:-14,d*27+7,0);
      c.lineWidth=6;c.strokeStyle='#4b2535';c.stroke();
    } else {
      oval(c,d*27,-4,6.8,10,'#492131');
      oval(c,d*27-2,-7,2.5,3,'white');
    }
  }
  if(happy)path(c,'M-10 3 Q0 6 10 3 C10 23 -10 23 -10 3','#8f3041','#532834',3);
  else path(c,'M-8 6 Q0 18 8 6','transparent','#4b2535',4.6);
  c.restore();
}

// Small pre-rendered sprites keep gradients and bevels off the animation hot path.
const cache = new Map<string,HTMLCanvasElement>();
export function sprite(key:string,w:number,h:number,draw:(c:Pen)=>void) {
  let surface=cache.get(key);
  if (!surface){
    surface=document.createElement('canvas');surface.width=w;surface.height=h;
    const c=surface.getContext('2d')!;
    c.lineJoin='round';c.lineCap='round';draw(c);
    cache.set(key,surface);
  }
  return surface;
}
export function pearl(c:Pen,x:number,y:number,r:number,color:number,expression=0) {
  const img=sprite('p'+color+expression,152,152,b=>{
    const p=palette[color];
    b.translate(76,76);
    const g=b.createRadialGradient(-19,-30,2,-6,-8,77);
    g.addColorStop(0,p[0]);g.addColorStop(.57,p[1]);g.addColorStop(.85,p[2]);g.addColorStop(1,p[3]);
    oval(b,0,0,67,67,g,p[3],4);
    path(b,'M-54 22 Q0 82 56 19 Q48 57 0 61 Q-40 57 -54 22',p[0]+'a0');
    path(b,'M-60 -10 C-54 -63 18 -89 52 -27 C17 -55 -34 -49 -60 -10','#ffffff60');
    oval(b,-26,-39,20,10,'#fff7edec',undefined,0,-.48);
    oval(b,1,-45,6,5,'#fff9ec');
    oval(b,50,13,4,10,'#ffffff77',undefined,0,.25);
    if(expression>=0)face(b,0,10,1,expression===1,expression===2);
  });
  const d=r*1.12;
  c.drawImage(img,x-d,y-d,2*d,2*d);
}

export function tray(c:Pen,x:number,y:number,w:number,h:number,color:number,cap:number,dir:number,open:boolean) {
  const aspect=Math.round(w/h*10);
  const width=aspect*18;
  const img=sprite(['t',color,cap,dir,open,aspect].join('_'),width+30,220,b=>{
    b.translate(width/2+15,100);
    const p=palette[color], a=width/2;
    rect(b,-a+3,-65,width-6,172,44,'#78261030');
    rect(b,-a,-77,width,172,42,p[2],p[3],5);
    rect(b,-a+4,-74,width-8,159,37,gradient(b,-74,159,p[1],p[3],p[2]));
    rect(b,-a,-89,width,161,41,gradient(b,-89,161,p[0],p[1],p[2]),p[3],5);
    rect(b,-a+5,-84,width-10,150,35,'transparent','#ffffffa3',5);
    rect(b,-a+17,-74,width-34,127,28,gradient(b,-74,127,p[1],p[1],p[0]),p[2],4);
    trace(b,[-a+44,-80,-a+82,-80],'#fffdf4',6);
    const gap = Math.min(47,width*.126);
    const count=cap/2;
    for(const sign of [-1,1]) for(let i=0;i<count;i++){
      const px = sign*(gap+(a-gap-14)*((i%2+.5)/2));
      const py = -10+(Math.floor(i/2)-.5)*57;
      let cx=px,cy=py;
      if(count===2){cx=sign*(gap+a-15)/2;cy=-10+(i-.5)*57;}
      if(count===3&&i===2)cx=sign*(gap+a-15)/2;
      if(width<257 && count===3) {
        cx=sign*(gap+a-14)/2;
        cy=-10+(i-1)*36;
      }
      if(width<257 && count===4) {
        cx=sign*(gap+a-14)/2;
        cy=-10+(i-1.5)*27;
      }
      const r=width<257 && count>2 ? (count===3?15:11.8) : Math.min(26,(a-gap-18)/(count>2?4:2));
      oval(b,cx,cy+4,r,r*.93,p[4]+'a8');
      oval(b,cx,cy,r,r*.93,gradient(b,cy-r,2*r,p[3],p[2],p[1]),p[2],3);
      oval(b,cx-r*.25,cy-r*.24,r*.39,r*.24,'#ffffff38');
    }
    b.translate(0,-9); b.rotate(dir*Math.PI/2);
    const sc=Math.min(1,width/310);
    b.scale(sc,sc);
    const arrow='M-14 37 L-14 2 H-34 Q-45 2 -38 -8 L-7 -43 Q0 -50 7 -43 L38 -8 Q45 2 34 2 H14 L14 37 Q14 44 7 44 H-7 Q-14 44 -14 37';
    if(open){
      b.translate(0,5);path(b,arrow,p[3],p[3],13);
      b.translate(0,-7);path(b,arrow,'#fffefa',p[3],7);
    } else {
      b.translate(0,4);path(b,arrow,p[0],p[0],6);b.translate(0,-4);path(b,arrow,p[2],p[3]+'8c',4);
    }
  });
  c.drawImage(img,x-w/2-w*15/width,y-h*100/180,w*(width+30)/width,h*220/180);
}

export function cup(c:Pen,x:number,y:number,scale:number,color:number,n:number,cap:number,sealed:boolean,smile=true) {
  const p=palette[color];
  c.save(); c.translate(x,y); c.scale(scale,scale);
  const body='M-46 -45 L-36 47 Q-35 55 -26 56 H26 Q35 55 36 47 L46 -45 Z';
  path(c,body,'#fffcefef',p[3],5);
  c.save();c.clip(new Path2D(body));
  const surface=48-n/cap*87;
  rect(c,-47,surface,94,60-surface,0,gradient(c,surface,90,p[0],p[1],p[2]));
  oval(c,0,surface,45,6,p[0]);
  for(let i=0;i<n;i++){
    const row=Math.floor(i/3), px=(i%3-1)*22+(row%2===0?0:3);
    pearl(c,px,42-row*20,11,color,-1);
  }
  c.restore();
  path(c,'M-41 -40 L-32 42 Q-28 52 -24 40 L-31 -39 Z','#ffffffa6');
  trace(c,[34,-28,30,12],'#ffffffa0',4);
  if(smile)face(c,0,0,.88,sealed);
  if (sealed) {
    trace(c,[10,-42,23,-82],p[3],15);
    trace(c,[10,-42,23,-82],p[0],9);
    trace(c,[15,-64,23,-58],'#fff',5);
    trace(c,[19,-77,27,-71],'#fff',5);
    rect(c,-51,-56,102,18,9,p[1],p[3],4);
    rect(c,-44,-54,88,6,3,'#fff6db');
  } else {
    oval(c,0,-45,48,8,p[1],p[3],4);
    oval(c,0,-44,39,4,p[4]);
  }
  c.restore();
}
