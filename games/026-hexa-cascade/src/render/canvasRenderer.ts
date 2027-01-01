import { colors, ellipse, box, hex, star, pool, gradient, tile, tau } from './art';
import { field, flight, match, run, spacing, suggest, top } from '../core/simulation';
import type {Cascade} from '../core/cascade';
import type { CoreState, InteractiveTarget, Point, Stack, Step } from '../core/types';

type Particle={i:number;t:number;vx:number;vy:number;color:string;life:number;size:number;shape:number};
type Label={i:number;t:number;text:string;color:string;power?:number;gold?:boolean};
type Finale=Extract<Step,{kind:'finale'}>;
const queueSpan=1.18;
const queueDepth=[0,.865,1.515,1.89];
const queueScale=[1,.62,.49,.36];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const lift=(n:number)=>Math.min(.58,n*.082);
function surface(w:number,h:number,scale:number) {
  const buffer=document.createElement('canvas');
  buffer.width=Math.round(w*scale);buffer.height=Math.round(h*scale);
  const ctx=buffer.getContext('2d')!;
  ctx.scale(scale,scale);
  return ctx;
}
export interface View extends Cascade {
  drag?:Point; selected:number; hover:number; dragTime:number; touch:boolean;
  reminder?:{at:number,slot:number};
  guideMove?:{at:number,slot:number};
  tutorial:boolean; idle:number;
}

export class CanvasRenderer {
  ctx:CanvasRenderingContext2D;
  private back!:HTMLCanvasElement;
  private sprites=colors.map((_,i)=>[false,true].map(face=>{
    const c=surface(1.2,1.2,220);
    c.translate(.6,.6);tile(c,i,face);return c.canvas;
  }));
  private bits:Particle[]=[];
  private labels:Label[]=[];
  private bumps=new Map<number,number>();
  private shake=0;
  private slides=[0,0,0,0];
  private hudEdge=0;
  private bannerY=0;
  private clock=0;
  private guideTime=0;
  w=0; h=0; u=0; rack=0;
  cells:Point[]=[];slots:Point[]=[];
  constructor(private canvas:HTMLCanvasElement){
    this.ctx=canvas.getContext('2d',{alpha:false})!;
  }
  reset(){
    this.bits=[];this.bumps.clear();this.labels=[];this.shake=0;this.slides.fill(0);this.clock=this.guideTime=0;
  }
  dragOffset(touch:boolean) {
    return touch?Math.max(1.08*this.u,52):.64*this.u;
  }
  dragAnchor(x:number,y:number,touch:boolean):Point {
    return {x,y:Math.max(this.u*.9,y-this.dragOffset(touch))};
  }
  advanceQueue(slot:number) {
    this.slides[slot]=.225;
  }
  resize(level:number,zen=false){
    const {canvas,ctx:c}=this, w=this.w=canvas.clientWidth,h=this.h=canvas.clientHeight;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=w*dpr;canvas.height=h*dpr;
    c.setTransform(dpr,0,0,dpr,0,0);
    const {cells,width:cols,height:rows}=field(level,zen);
    const portrait=w/h<1.4 && h>520;
    const upper=this.hudEdge=document.querySelector('header')!.getBoundingClientRect().bottom;
    const hint=h>520?53:38;
    const margin=portrait?Math.min(26,Math.max(0,(h-w)*.045)):0;
    const available=h-upper-hint-margin;
    const rack=this.rack=Math.min(w*.197,available*.122,126);
    const headY=h-hint-margin-1.82*rack;
    const topEdge=upper+Math.min(20,h*.028);
    // The bottom hex, multiplier and tallest selectable stack each get a band.
    const bottom=headY-rack*1.06;
    const vertical=bottom-topEdge;
    const pitch=level===1 || zen ? .716 : portrait ? .905 : .849;
    const breathingRoom=level===1 && !portrait && !zen?1.91:2.25;
    const u=this.u=Math.min(w/(cols+.44),vertical/((rows-1)*pitch+breathingRoom));
    const center=topEdge+vertical*.5-.15*u;
    this.cells=cells.map(p=>({x:w*.5+p.x*u,y:center+p.y*pitch*u}));
    this.bannerY=(this.cells.at(-1)!.y+.57*u+bottom)*.5;
    this.slots=[-1.5,-.5,.5,1.5].map(i=>({x:w*.5+i*queueSpan*rack,y:headY}));
    document.documentElement.style.setProperty('--hint',h-margin-hint*.49+'px');
    const bg=surface(w,h,dpr);
    pool(bg,w,h);
    bg.save();bg.translate(w*.5,center);bg.scale(u,u);
    // One continuous bevel around the outside of the honeycomb.
    const shell=(width:number,dy:number,paint:string|CanvasGradient)=>{
      for (const p of cells) hex(bg,p.x,p.y*pitch+dy,width,width*.948,paint,undefined,0,.29);
    };
    bg.shadowColor='#00688b55';bg.shadowBlur=.18*u;bg.shadowOffsetY=.16*u;
    shell(1.202,.11,'#2597a8');
    bg.shadowColor='transparent';
    shell(1.20,.125,'#219aad');
    shell(1.208,.09,'#63cfc8');
    shell(1.215,.037,'#b3f0e6');
    shell(1.22,-.01,'#ffffff');
    shell(1.155,-.012,gradient(bg,0,-2,0,2,'#f5fffd','#c3f6ef','#ebfff6'));
    for(const p of cells) {
      const x=p.x,y=p.y*pitch;
      hex(bg,x,y+.02,.961,.914,'#ffffff');
      hex(bg,x,y-.003,.944,.896,gradient(bg,x,y-.34,x,y+.36,'#5bb4b8','#79ced0','#b5eee3'));
      hex(bg,x,y+.032,.91,.821,gradient(bg,x,y-.35,x,y+.39,'#81cfcd','#b5ebe0'));
      hex(bg,x,y+.04,.805,.717,undefined,'#ccfff47f',.016);
    }
    bg.restore();
    bg.save();bg.translate(w/2,headY);bg.scale(rack,rack);
    bg.shadowColor='#03698540';bg.shadowBlur=.13*rack;bg.shadowOffsetY=rack*.09;
    box(bg,-2.44,-.59,4.88,2.40,.47,'#299eae');
    bg.shadowColor='transparent';
    box(bg,-2.44,-.64,4.88,2.38,.47,'#91dacf');
    box(bg,-2.44,-.69,4.88,2.37,.47,'#ffffff');
    box(bg,-2.40,-.65,4.80,2.28,.43,gradient(bg,0,-.6,0,1.45,'#fffef1','#e4fff7','#bdede9'));
    for(let i=0;i<4;i++) {
      const x=(i-1.5)*queueSpan;
      box(bg,x-.536,-.60,1.072,2.19,.41,'#ffffff');
      box(bg,x-.514,-.58,1.028,2.14,.40,gradient(bg,0,-.4,0,1.6,'#89d1c8','#b5e8da','#93d6d7'));
      hex(bg,x,-.053,1.065,.994,'#ffffff');
      hex(bg,x,-.076,1.038,.965,gradient(bg,x,-.54,x,.41,'#56b2b8','#9ee1d8'));
      for(let side of [-1,1]){
        const cx=x+.41*side;
        bg.strokeStyle='#f6fff1';bg.lineWidth=.036;bg.lineCap='round';bg.lineJoin='round';
        for(let y of [.73,.85]){
          bg.beginPath();bg.moveTo(cx-.047,y);bg.lineTo(cx,y-.047);bg.lineTo(cx+.047,y);bg.stroke();
        }
      }
    }
    bg.restore();
    this.back=bg.canvas;
  }
  targets(s:CoreState,v:View) {
    const make=(p:Point,i:number,slot:boolean):InteractiveTarget=>({
      ...p,id:(slot?'tray-':'cell-')+i,label:slot?'Pick stack':'Drop here',radius:(slot?this.rack*.5:this.u*.52)
    });
    return v.selected<0 ? this.slots.flatMap((p,i)=>s.tray[i].length?[make(p,i,true)]:[]) : v.available().map(i=>make(this.cells[i],i,false));
  }
  pick(x:number,y:number) {
    return this.slots.findIndex(p=>Math.abs(p.x-x)<=this.rack*.57 && y>p.y-this.rack*.99 && y<p.y+this.rack*.43);
  }
  near(x:number,y:number,v:View) {
    let best=this.u*.68,at=-1;
    this.cells.forEach((p,i)=>{
      const d=Math.hypot(x-p.x,(y-p.y)*1.11);
      // A committed pile or a reserved socket never redirects a precise hit.
      if(!v.legal(i)){
        if(d<this.u*.39){best=0;at=-1;}
        return;
      }
      const distance=d-(v.hover===i ? .048*this.u : 0);
      if(distance<best){best=distance;at=i;}
    });
    return at;
  }
  celebrate(){
    const n=this.cells.length;
    for(const [j,i] of [0,Math.floor(n/2),n-1].entries()){
      for(let k=0;k<60;k++){
        const a=tau*k/60;
        this.bits.push({i,t:0,vx:Math.cos(a)*(1.5+Math.random()*3.6),vy:Math.sin(a)*3-2,
          color:k%6?colors[(j+k)%5][1]:'white',life:.65+Math.random()*.55,size:.06+.05*Math.random(),shape:k%3});
      }
    }
  }
  burst(i:number,color:number,count=0,chain=0){
    this.bumps.set(i,.21);
    const power=count>10?Math.min(1.8,1.21+.048*(count-10)):1;
    if(count) {
      this.shake=.17*power;
      this.labels=this.labels.filter(b=>b.i!==i && (b.i>=0 || chain<=1));
      this.labels.push({i,t:0,text:'+'+count+(power>1?'!':''),color:colors[color][3],power});
      if(chain>1) this.labels.push({i:-1,t:0,text:chain+'× Cascade!',color:'#ff7a13'});
    }
    const n=count?Math.floor(48*power**1.65):6;
    for(let j=0;j<n;j++){
      const a=Math.random()*tau,v=(count?1.8:.7)*(1+Math.random()*1.9)*Math.sqrt(power);
      this.bits.push({i,t:0,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.2,color:['#fffbe3',colors[color][1],colors[color][2],'#ffdf43','white'][j%5],
        life:(.62+.38*Math.random())*(count?.86:.38),shape:count?j%3:0,size:(.035+Math.random()*.082)*(count?Math.sqrt(power):.58)});
    }
  }
  finaleBurst(at:number,color:number,count:number,index:number){
    this.shake=.21;
    // Different colours can emerge from exactly the same layered stack.
    // Retire the previous number before the next one covers it.
    const p=this.cells[at];
    this.labels=this.labels.filter(b=>!b.gold ||
      Math.abs(this.cells[b.i].x-p.x)>1.28*this.u ||
      Math.abs(this.cells[b.i].y-p.y)>(.85+b.t)*this.u);
    this.labels.push({i:at,t:0,text:'+'+count,color:colors[color][3],gold:true,power:1.38});
    for(let j=0;j<72;j++){
      const angle=j*tau/72+index;
      const speed=1.8+Math.random()*3.4;
      const spark=j%4;
      this.bits.push({i:at,t:0,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-1,
        color:spark===0?'white':spark===1?'#ffde31':colors[(j+index)%5][1],
        life:.4+.36*Math.random(),shape:j%3,size:.06+.08*Math.random()});
    }
  }
  // The magnetic sweep peels each pile from the top down, then each colour
  // converges along its own curved paths. A single clock spans all colour cuts.
  private finale(step:Finale,age:number) {
    const {ctx:c,u,cells}=this;
    const first=step.total===1?1.6:.7;
    const interval=step.total>1?.9/(step.total-1):0;
    const elapsed=step.index===0?age:first+(step.index-1)*interval+age;
    const start=clamp(elapsed/.18),end=clamp((1.6-elapsed)/.15);
    c.save();
    c.fillStyle='rgba(8,86,120,'+.19*start*end+')';
    c.fillRect(0,0,this.w,this.h);
    const indexOfColor:number[]=[];
    step.groups.forEach((g,i)=>{indexOfColor[g.color]=i;});
    const flights:{x:number;y:number;angle:number;size:number;color:number;phase:number}[]=[];
    for(let i=0;i<step.piles.length;i++){
      const pile=step.piles[i],p=cells[i];
      if(!pile.length)continue;
      for(let n=0;n<pile.length;n++){
        const color=pile[n],k=indexOfColor[color];
        if(k<step.index)continue;
        const g=step.groups[k],target=cells[g.at];
        const depth=(pile.length-1-n)/pile.length;
        const arrive=first+k*interval-.035;
        const launch=k===0?first*.18:arrive-interval-.22;
        const peel=clamp((elapsed-.14*depth)/.22);
        const phase=clamp((elapsed-launch-.085*depth)/(arrive-launch-.085*depth));
        const travel=phase*phase*(3-2*phase);
        const arc=Math.sin(phase*Math.PI);
        const side=(i%2?1:-1);
        const liftY=lift(pile.length)*(1-depth);
        const x0=p.x+side*u*(.14+.12*(1-depth))*peel;
        const y0=p.y-u*(liftY+peel*(.31-.26*depth));
        const x=x0+(target.x-x0)*travel+side*arc*u*.32;
        const y=y0+(target.y-u*lift(g.count)*(1-depth)-y0)*travel-arc*u*.52;
        if(phase>0 && phase<1 && i!==g.at){
          c.lineCap='round';c.globalAlpha=.56*arc;
          c.beginPath();c.moveTo(x0,y0);
          c.quadraticCurveTo((x0+x)/2+side*u*.19*phase,(y0+y)/2-.31*u*phase,x,y);
          c.strokeStyle=colors[color][2];c.lineWidth=u*.112;c.stroke();
          c.strokeStyle='#fffbbb';c.lineWidth=u*.03;c.stroke();
          c.globalAlpha=1;
        }
        flights.push({x,y,color,angle:side*arc*.63,size:1-.2*peel-.32*arc,phase});
      }
    }
    // Draw in-flight chips above the unpeeled piles, never behind a trail.
    for(const f of flights){
      c.save();c.translate(f.x,f.y);c.rotate(f.angle);
      c.scale(u*f.size,u*f.size*(.2+.8*Math.abs(Math.cos(Math.PI*f.phase))));
      this.chip(f.color,true);c.restore();
    }
    const target=cells[step.at],phase=clamp(age/step.seconds);
    c.translate(target.x,target.y-u*.27);
    c.lineCap='round';
    for(let i=0;i<5;i++){
      const a=i*tau/5+elapsed*6,r=u*(1.17-.55*phase);
      c.strokeStyle=colors[i][1];c.lineWidth=u*.075;
      c.beginPath();c.arc(0,0,r,a,a+tau*.16);c.stroke();
      star(c,Math.cos(a)*r,Math.sin(a)*r,u*(.095+.065*phase),'#ffffa7');
    }
    c.restore();
  }
  chip(id:number,face:boolean,x=0,y=0){
    this.ctx.drawImage(this.sprites[id][face?1:0],x-.6,y-.6,1.2,1.2);
  }
  private pile(p:Point,a:Stack,u:number,factor=1,offset=0){
    if(!a.length)return;
    const c=this.ctx;
    c.save();c.translate(p.x,p.y+offset);c.scale(u*factor,u*factor);
    hex(c,.03,.073,.927,.855,'#0653694d');
    const height=lift(a.length);
    for(let i=0;i<a.length;i++) this.chip(a[i],i===a.length-1,0,-height*(i+1)/a.length);
    c.translate(0,-height);
    c.textAlign='center';c.textBaseline='middle';
    c.scale(.01,.01);c.font=factor<.65?'40px Bubble':'32px Bubble';
    c.lineJoin='round';c.lineWidth=4.2;c.strokeStyle=colors[top(a)][3];c.fillStyle='white';
    c.strokeText(String(run(a)),0,3);c.fillText(String(run(a)),0,2);
    c.restore();
  }
  private drawQueue(s:CoreState,v:View,i:number,active:boolean,pulse:number,dt:number) {
    const c=this.ctx,r=this.rack,p=this.slots[i],q=s.queues[i];
    const slide=(this.slides[i]/.225)**2;
    this.slides[i]=Math.max(0,this.slides[i]-dt);
    c.save();c.translate(p.x,p.y);
    c.textAlign='center';c.textBaseline='middle';
    if(!q.length){
      c.strokeStyle='#f4fffb';c.lineWidth=.067*r;c.lineCap='round';c.lineJoin='round';
      c.beginPath();c.moveTo(-.17*r,-.08*r);c.lineTo(-.045*r,.031*r);c.lineTo(.17*r,-.20*r);c.stroke();
      c.font=Math.max(9,.21*r)+'px Bubble';c.fillStyle='#317b89';
      c.fillText('DONE',0,.70*r);
    } else {
      for(let depth=Math.min(2,q.length-1);depth>=0;depth--){
        if(depth===0 && i===v.selected && v.drag)continue;
        const travel=queueDepth[depth]+(queueDepth[depth+1]-queueDepth[depth])*slide;
        const size=queueScale[depth]+(queueScale[depth+1]-queueScale[depth])*slide;
        const chosen=active && !depth;
        c.globalAlpha=(depth===2?.88*(1-slide):depth?.93:1);
        if(chosen) this.ring({x:0,y:-.14*r},r*(1.06+.13*pulse),true,true);
        const scale=size*(chosen?1.015+.04*pulse:1);
        this.pile({x:0,y:travel*r},q[depth],r,scale,-(chosen?.05+.055*pulse:0)*r);
      }
      c.globalAlpha=1;
      const width=.46*r, height=.276*r;
      box(c,.30*r-width/2,.185*r,width,height,.14*r,'#248199');
      box(c,.30*r-width/2,.156*r,width,height,.14*r,'#fffef4');
      box(c,.30*r-width/2+.024*r,.18*r,width-.048*r,height-.048*r,.11*r,'#16587a');
      c.fillStyle='#fff7bf';c.font=Math.max(8,.191*r)+'px Bubble';
      c.fillText('×'+q.length,.30*r,.302*r);
    }
    c.restore();
  }
  private ring(p:Point,unit:number,bright=false,active=false) {
    const c=this.ctx;
    const pulse=(1+Math.sin(this.clock*7))*.5;
    c.save();c.translate(p.x,p.y);c.scale(unit,unit);
    if(bright) {c.shadowColor='#ffec64';c.shadowBlur=unit*.18;}
    const w=active?1:bright?.86+pulse*.075:.81;
    hex(c,0,0,w,w*.93,bright?'#ffe24669':'#ffffff30',bright?'#fff45c':'#f1fffd',bright?.068:.036);
    if (bright) hex(c,0,0,w-.088,w*.93-.084,undefined,'white',.027);
    c.restore();
  }
  private guide(a:Point,b:Point,stack:Stack,touch:boolean){
    const c=this.ctx,u=this.u;
    const t=clamp((this.guideTime%1.72-.15)/1.08);
    const q=.5-.5*Math.cos(t*Math.PI);
    const x=a.x,y=a.y-.32*this.rack;
    const side=b.x>this.w*.5?-1:1;
    const mid=(b.x+x)/2+side*.77*u;
    const pulse=.5+.5*Math.sin(this.clock*9.5);
    this.ring(b,u*(1+.12*pulse),true,true);
    c.save();c.translate(b.x,b.y);c.scale(u,u);
    c.shadowColor='#ffed2d';c.shadowBlur=u*.15;
    hex(c,0,0,1.14+.12*pulse,1.07+.11*pulse,undefined,'#ffffed',.026+.015*pulse);
    for(let i=0;i<3;i++){
      c.rotate(tau/3);
      star(c,0,-.56-.06*pulse,.075+.046*pulse,'#fff9ab');
    }
    c.restore();
    c.save();
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mid,(y+b.y)/2,b.x,b.y);
    c.lineCap='round';c.lineWidth=.057*u;c.setLineDash([.051*u,.127*u]);
    c.lineDashOffset=-this.clock*u*.62;
    c.strokeStyle='#09798fb0';c.lineWidth=.092*u;c.stroke();
    c.lineWidth=.055*u;c.strokeStyle='white';c.shadowColor='#fff99e';c.shadowBlur=5;c.stroke();
    c.setLineDash([]);
    c.translate(b.x,b.y);c.rotate(Math.atan2(b.y-y,2*(b.x-mid))+Math.PI*.5);
    c.beginPath();c.moveTo(-.126*u,.14*u);c.lineTo(0,0);c.lineTo(.126*u,.14*u);
    c.strokeStyle='white';c.lineWidth=u*.073;c.lineJoin='round';c.stroke();c.restore();
    // Show a literal gesture. Only the lifted stack reaches the ring. A
    // pointer following the fingertip must reproduce the illustrated move.
    const fingerX=x*(1-q)**2+2*q*(1-q)*mid+b.x*q*q;
    const fingerY=y+(b.y+this.dragOffset(touch)-y)*q;
    if(Math.hypot(fingerX-x,fingerY-y)>5){
      const center=this.dragAnchor(fingerX,fingerY,touch);
      c.save();
      c.globalAlpha=.82*clamp(q*8);
      c.beginPath();c.moveTo(center.x,center.y);c.lineTo(fingerX,fingerY);
      c.lineCap='round';c.lineWidth=.08*u;c.strokeStyle='#136787';c.stroke();
      c.lineWidth=.042*u;c.strokeStyle='#fff8a6';c.stroke();
      this.pile(center,stack,u,.79);
      c.restore();
    }
    c.save();c.translate(fingerX,fingerY);
    const k=Math.max(.56,Math.min(1.23,this.rack/90))*(1+Math.sin(t*Math.PI)*.1);
    c.scale(fingerX<k*60?k:-k,k);c.rotate(-.28);
    const hand=new Path2D('M0 28 L0 6 Q0 -2 6 0 Q11 0 11 6 L11 18 Q18 13 22 20 Q31 17 33 24 Q44 22 43 33 L41 47 Q40 56 34 61 L10 61 L-9 38 Q-13 31 -6 29 Q-3 28 0 33 Z');
    c.fillStyle='white';c.lineWidth=3.5;c.strokeStyle='#1f5677';c.lineJoin='round';
    c.shadowOffsetY=4;c.shadowBlur=5;c.shadowColor='#063f6444';c.fill(hand);c.stroke(hand);
    box(c,8,54,30,10,4,'#ffce3f');c.stroke();c.restore();
  }
  render(s:CoreState,v:View,dt:number){
    const c=this.ctx,u=this.u,w=this.w,h=this.h;
    this.clock+=dt;
    const time=this.clock,step=v.track.current,age=v.track.elapsed;
    this.shake=Math.max(0,this.shake-dt);
    c.save();
    if(!v.drag)c.translate(this.shake*9*Math.sin(85*time),this.shake*12*Math.cos(98*time));
    c.drawImage(this.back,0,0,w,h);
    const guide=!step && s.status==='playing' && !v.drag && v.selected<0 && v.tutorial;
    this.guideTime=guide?this.guideTime+dt:0;
    const assisted=s.zen||s.level===1;
    const hint=assisted && (guide || v.idle>1.65 || v.selected>=0);
    const retry=v.reminder && (v.selected<0 || v.selected===v.reminder.slot) ? v.reminder : undefined;
    const best=step||s.status!=='playing'?undefined:guide?v.guideMove??suggest(s):hint?suggest(s,v.selected):retry;
    const slot=v.selected<0?best?.slot:v.selected;
    const pulse=.5+.5*Math.sin(time*7);
    const from=step?.kind==='fly'?step:undefined;
    const started=from?Math.min(from.count,1+Math.floor(age/spacing)):0;
    const landed=from?Math.max(0,Math.min(from.count,1+Math.floor((age-flight)/spacing))):0;
    if(step?.kind==='finale')this.finale(step,age);
    else for(const [i,p] of this.cells.entries()){
      let a=v.piles[i];
      if (from) {
        if(from.from===i) a=a.slice(0,a.length-started);
        if(from.at===i && landed) a=a.concat(Array(landed).fill(from.color));
      }
      if(!a.length){
        if(v.legal(i) && assisted && (v.hover===i||best?.at===i&&v.hover<0)) this.ring(p,u,true,v.hover===i);
        else if(v.legal(i) && assisted && v.selected>=0 && match(s,v.selected,i)) this.ring(p,u);
        continue;
      }
      const bump=this.bumps.get(i)||0;
      if(bump>0) this.bumps.set(i,Math.max(0,bump-dt));
      let scale=1+.065*Math.sin(bump/.21*Math.PI);

      if(step?.kind==='drop'&&step.at===i) scale=.85+.17*clamp(age/.08);
      this.pile(p,a,u,scale);
      if(bump>.125) {
        c.save();c.globalAlpha=(bump-.125)*4;
        hex(c,p.x,p.y-u*lift(a.length),.89*u,.813*u,'white');c.restore();
      }
    }
    // On dense boards keep marked sockets visible above the front row.
    if(step?.kind!=='finale' && (!assisted || step)) this.cells.forEach((p,i)=>{
      if(!v.legal(i)){
        if(v.locked.has(i) && !v.piles[i].length){
          c.save();c.globalAlpha=.42;
          hex(c,p.x,p.y,u*.55,u*.51,'#47a8ae', 'white',u*.025);
          for(let j=-1;j<=1;j++)ellipse(c,p.x+j*u*.105,p.y,.031*u,.031*u,'white');
          c.restore();
        }
        return;
      }
      const active=v.hover===i||best?.at===i&&v.hover<0;
      const matches=v.selected>=0 && match(s,v.selected,i)>0;
      this.ring({x:p.x,y:p.y-.11*u},u*(active ? .93 : matches ? .85 : .67),active,v.hover===i);
      if(matches || active) star(c,p.x,p.y-.11*u,.105*u,active?'#fff45c':'white');
    });
    for(let i=0;i<4;i++)if(!guide || i!==slot)this.drawQueue(s,v,i,slot===i,pulse,dt);
    if(guide && best){
      const a=this.slots[best.slot],b=this.cells[best.at];
      c.save();
      const g=c.createRadialGradient(b.x,b.y,u,b.x,b.y,Math.max(w,h)*.59);
      g.addColorStop(0,'#042c4a00');g.addColorStop(1,'#003d596a');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
      this.drawQueue(s,v,best.slot,true,pulse,dt);
      this.guide(a,b,s.tray[best.slot],v.touch);
    }
    if(from){
      const a=this.cells[from.from],b=this.cells[from.at];
      for(let i=started-1;i>=landed;i--){
        const t=clamp((age-i*spacing)/flight),arc=Math.sin(t*Math.PI);
        const x=a.x+(b.x-a.x)*t;
        const y0=a.y-u*lift(v.piles[from.from].length-i),y1=b.y-u*lift(v.piles[from.at].length+i+1);
        const y=y0+(y1-y0)*t-u*.77*arc;
        c.save();c.translate(x,y);c.rotate(.29*arc*(b.x>a.x?1:-1));
        c.scale(u*(1+.06*arc),u*(.08+.92*Math.abs(Math.cos(t*Math.PI))));
        this.chip(from.color,true);c.restore();
      }
    }
    this.effects(dt,step?.kind==='finale',v.drag?this.dragAnchor(v.drag.x,v.drag.y,v.touch):undefined);
    if(v.drag&&v.selected>=0){
      const a=s.tray[v.selected];
      const dest=this.cells[v.hover];
      v.dragTime+=dt;
      const target=top(a);
      if(dest){
        const dy=dest.y-lift(a.length)*u;
        this.ring(dest,u*1.11,true,true);
        c.save();
        c.globalAlpha=.62;this.pile(dest,a,u);c.globalAlpha=1;
        c.shadowColor='#fff883';c.shadowBlur=u*.2;
        hex(c,dest.x,dy,u*.95,u*.89,undefined,'#ffffeb',.046*u);
        for(const i of field(s.level,s.zen).around[v.hover]){
          if(top(s.board[i])!==target)continue;
          const b=this.cells[i],by=b.y-u*lift(v.piles[i].length);
          const mx=(b.x+dest.x)/2,my=(by+dy)/2-u*.24;
          c.beginPath();c.moveTo(dest.x,dy);c.quadraticCurveTo(mx,my,b.x,by);
          c.strokeStyle='#fffcaf';c.lineWidth=.042*u;c.setLineDash([u*.061,u*.065]);
          c.lineDashOffset=-time*u*.55;c.stroke();c.setLineDash([]);
          const w=u*(.96+.06*pulse);
          hex(c,b.x,by,w,w*.93,'#ffffa025','#fff456',.067*u);
          hex(c,b.x,by,w*.91,w*.85,undefined,'white',.025*u);
          star(c,b.x+.32*u,by-.28*u,u*(.1+pulse*.07),'#ffffef');
        }
        c.restore();
      }
      const p=this.dragAnchor(v.drag.x,v.drag.y,v.touch);
      const spring=1+.09*Math.sin(23*v.dragTime)*Math.exp(-8*v.dragTime);
      c.save();c.shadowColor='#05537572';c.shadowOffsetY=u*.1;c.shadowBlur=u*.19;
      ellipse(c,p.x,p.y+.18*u,.44*u,.15*u,'#14597737');
      c.shadowColor='transparent';
      if(dest)c.globalAlpha=.9;
      this.pile(p,a,u,(dest ? .79 : 1.02)*spring);
      c.restore();
    }
    c.restore();
  }
  private caption(text:string,x:number,y:number,font:number,color:string,rotation:number) {
    const c=this.ctx;
    c.save();c.translate(x,y);c.rotate(rotation);
    c.textAlign='center';c.textBaseline='middle';c.font=font+'px Bubble';
    c.lineJoin='round';c.strokeStyle='#155073';c.lineWidth=font*.24;
    c.strokeText(text,0,3);c.strokeStyle='white';c.lineWidth=font*.17;
    c.strokeText(text,0,0);c.fillStyle=color;c.fillText(text,0,0);
    c.restore();
  }
  private effects(dt:number,finale:boolean,drag?:Point) {
    const c=this.ctx,u=this.u;
    for (const b of this.bits) {
      b.t+=dt;const t=b.t;
      const p=this.cells[b.i];
      c.save();
      c.translate(p.x+u*b.vx*t,p.y+u*(-.35+b.vy*t+4.2*t*t));
      c.rotate(b.vx*t*2);const size=b.size*u*(1-clamp(t/b.life)**2);
      if (b.shape===0) star(c,0,0,size*1.65,b.color);
      if (b.shape===1) box(c,-size,-size/2,size*2,size,size*.3,b.color);
      if (b.shape===2) ellipse(c,0,0,size,size,b.color);
      c.restore();
    }
    this.bits=this.bits.filter(b=>b.t<b.life);
    for(const b of this.labels){
      b.t+=dt;
      const banner=b.i===-1;
      const power=b.power??1;
      const mega=!b.gold && power>1;
      const p=banner?{x:this.w/2,y:this.bannerY}:this.cells[b.i];
      if(banner && finale)continue;
      if(!banner && b.t<.47) {
        c.save();
        const wave=1-(1-b.t/.47)**3;
        c.translate(p.x,p.y-.38*u);
        c.globalAlpha=1-b.t/.47;
        c.scale(Math.sqrt(power),Math.sqrt(power));
        c.strokeStyle=b.gold?'#ffde37':'#fffbc1';c.lineWidth=(1-wave*.75)*.09*u;
        c.beginPath();c.ellipse(0,0,u*wave*1.45,u*wave*1.17,0,0,tau);c.stroke();
        if(power>1){
          c.lineWidth=(1-wave*.75)*.057*u;
          c.strokeStyle='#fffdf2';c.beginPath();c.ellipse(0,0,u*wave*1.1,u*wave*.86,0,0,tau);c.stroke();
        }
        const stars=power>1?16:10;
        for(let i=0;i<stars;i++){
          c.rotate(tau/stars);
          star(c,0,u*(wave*1.54+.16),u*.151,i%2 && power>1?'#ffdd32':'white');
        }
        c.restore();
      }
      const font=(banner?Math.min(this.w/8,49,u*.48):.57*u*Math.sqrt(power))*Math.min(1,.52+b.t*5.3);
      const margin=font*(mega?1.26:1.02);
      const x=Math.max(margin,Math.min(this.w-margin,p.x));
      const y=banner?p.y:Math.max(this.hudEdge+font*.72+10,p.y-u*(.56+.93*b.t));
      c.save();c.globalAlpha=clamp((.96-b.t)*4);
      const underPointer=drag && Math.abs(drag.x-x)<u*2 && Math.abs(drag.y-y)<u*1.22;
      const shift=underPointer && banner ? (drag.y<y-.23*u ? .67 : -1.46)*u : 0;
      this.caption(b.text,x,y+shift,font,b.color,banner?-.035:-.12);
      if(mega)this.caption('MEGA!',x,y+font*.75,font*.68,'#ff9620',-.09);
      c.restore();
    }
    this.labels=this.labels.filter(b=>b.t<.96);
    if(finale){
      const size=Math.min(this.w*.097,u*.52,49)*(1+.04*Math.sin(this.clock*15));
      this.caption('FINALE CASCADE!',this.w/2,this.bannerY,size,'#ff9816',-.035);
    }
  }
}
