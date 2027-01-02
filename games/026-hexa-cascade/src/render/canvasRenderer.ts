import { colors, ellipse, box, hex, star, pool, gradient, tile, tau } from './art';
import { field, flight, match, run, spacing, suggest, top } from '../core/simulation';
import type {Cascade} from '../core/cascade';
import type { CoreState, InteractiveTarget, Point, Stack } from '../core/types';

type Particle={i:number;t:number;vx:number;vy:number;color:string;life:number;size:number;shape:number};
type Label={i:number;t:number;text:string;color:string;power?:number};
type ReturnFlight={from:Point;stack:Stack;age:number};
const queueSpan=1.18;
const queueDepth=[0,.65,1.255,1.56];
const queueScale=[1,.6,.57,.41];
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
  private ghost?:{stack:Stack;image:HTMLCanvasElement};
  private bits:Particle[]=[];
  private labels:Label[]=[];
  private bumps=new Map<number,number>();
  private shake=0;
  private returns=new Map<number,ReturnFlight>();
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
    this.returns.clear();this.bits=[];this.bumps.clear();this.labels=[];this.shake=0;this.slides.fill(0);this.clock=this.guideTime=0;
  }
  dragOffset(touch:boolean) {
    return touch?Math.max(1.08*this.u,52):.64*this.u;
  }
  dragAnchor(x:number,y:number,touch:boolean):Point {
    // Keep the full displacement under pointer capture. Clamping here would
    // pin a drag far outside an embedded game to a live first-row socket.
    return {x,y:y-this.dragOffset(touch)};
  }
  advanceQueue(slot:number) {
    this.returns.delete(slot);
    this.slides[slot]=.225;
  }
  returnStack(slot:number,anchor:Point,stack:Stack) {
    this.returns.set(slot,{from:anchor,stack:stack.slice(),age:0});
  }
  resize(level:number,zen=false){
    this.returns.clear();this.ghost=undefined;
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
    // The bottom hex, cascade banner and tallest selectable stack each get a band.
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
  // Drag coordinates are already lifted. Project the rack edge into that
  // same space, leaving the last row reachable even on shallow screens.
  near(x:number,y:number,v:View,tap=false) {
    const {u,cells}=this;
    if(x<0 || x>=this.w || y<0 || y>=this.h)return -1;
    const rackEdge=this.slots[0].y-.69*this.rack-(tap?0:this.dragOffset(v.touch));
    if(y>=Math.max(cells.at(-1)!.y+.34*u,rackEdge))return -1;
    let best=(tap?.65:1.68)*u,at=-1;
    for(const [i,p] of cells.entries()){
      const d=Math.hypot(x-p.x,y-p.y);
      if(!v.legal(i)){
        // A direct hit on a pile or reserved cell always vetoes redirects.
        if(d<.52*u)return -1;
      }else if(d<best){
        best=d;at=i;
      }
    }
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
  chip(id:number,face:boolean,x=0,y=0,c=this.ctx){
    c.drawImage(this.sprites[id][face?1:0],x-.6,y-.6,1.2,1.2);
  }
  private pile(p:Point,a:Stack,u:number,factor=1,offset=0,rear=0,c=this.ctx){
    if(!a.length)return;
    // Rear rows align at the face, keeping the numbers clear of the pile
    // ahead. Reserve a band for even a single chip of buried colour.
    const n=run(a),under=a.length-n;
    const front=lift(a.length)*(1-rear);
    const band=under?.19*rear:0;
    const height=rear*Math.min(under?.19:.30,n*.064);
    const aspect=1-.2*rear;
    c.save();c.translate(p.x,p.y+offset);c.scale(u*factor,u*factor*aspect);
    hex(c,.03,.073+height+band,.927,.855,'#0653694d');
    for(let i=0;i<a.length;i++){
      const face=i===a.length-1;
      const y=i<under?height+band*(under-i)/under:height*(a.length-i-1)/Math.max(1,n-1);
      this.chip(a[i],face,0,y-front*(i+1)/a.length,c);
    }
    c.translate(0,-front);
    c.textAlign='center';c.textBaseline='middle';
    c.scale(.01,.01/aspect);c.font=(32+11*rear)+'px Bubble';
    c.lineJoin='round';c.lineWidth=4.2;c.strokeStyle=colors[top(a)][3];c.fillStyle='white';
    c.strokeText(String(n),0,3);c.fillText(String(n),0,2);
    c.restore();
  }
  private drawQueue(s:CoreState,v:View,i:number,active:boolean,pulse:number,dt:number) {
    const c=this.ctx,r=this.rack,p=this.slots[i],q=s.queues[i];
    const slide=(this.slides[i]/.225)**2;
    this.slides[i]=Math.max(0,this.slides[i]-dt);
    c.save();c.translate(p.x,p.y);
    if(i===v.selected)this.returns.delete(i);
    for(let depth=2;depth>=0;depth--){
      if(!depth && (i===v.selected && v.drag || this.returns.has(i)))continue;
      const travel=queueDepth[depth]+(queueDepth[depth+1]-queueDepth[depth])*slide;
      const size=queueScale[depth]+(queueScale[depth+1]-queueScale[depth])*slide;
      const chosen=active && !depth;
      c.globalAlpha=depth===2?.96-.5*slide:1;
      if(chosen)this.ring({x:0,y:-.14*r},r*(1.06+.13*pulse),true,true);
      const scale=size*(chosen?1.015+.04*pulse:1);
      this.pile({x:0,y:travel*r},q[depth],r,scale,-(chosen?.05+.055*pulse:0)*r,depth?1:slide);
    }
    c.restore();
  }
  private drawReturns(dt:number){
    for(const [i,flight] of this.returns){
      const a=flight.from,b=this.slots[i];
      const t=clamp((flight.age+=dt)/.19);
      const q=1-(1-t)**3;
      const x=a.x+(b.x-a.x)*q;
      const y=a.y+(b.y-a.y)*q-.31*this.u*Math.sin(q*Math.PI);
      this.pile({x,y},flight.stack,this.u*(1-q)+this.rack*q);
      if(t===1)this.returns.delete(i);
    }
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
  // The payload folds into the preview on close approach. Paint the locked
  // ghost and its outline last, even above particles from a concurrent pop.
  private preview(s:CoreState,slot:number,at:number,anchor?:Point,spring=1){
    const {ctx:c,u,clock,cells}=this;
    const dest=cells[at],stack=s.tray[slot];
    const pop=run(stack)+match(s,slot,at)>=10;
    const pulse=.5+.5*Math.sin(clock*9.5);
    const rim=pop?'#ff9409':'#008bd9',glow=pop?'#ffdf21':'#35fffb';
    const flash=pop?'#fff29b':'#a4ffff';
    const width=u*(1.115+.046*pulse);
    c.save();
    c.lineJoin='round';c.lineCap='round';
    for(const i of field(s.level,s.zen).around[at]){
      if(top(s.board[i])!==top(stack))continue;
      const b=cells[i],by=b.y-u*lift(s.board[i].length);
      const w=u*(.94+.065*pulse);
      hex(c,b.x,by,w,w*.93,'#ffffa02e',rim,.077*u);
      hex(c,b.x,by,w,w*.93,undefined,flash,.05*u);
      hex(c,b.x,by,w*.91,w*.85,undefined,'white',.021*u);
      const side=b.x>dest.x?1:-1;
      c.beginPath();c.moveTo(dest.x,dest.y);
      c.quadraticCurveTo((b.x+dest.x)*.5+side*.17*u,(by+dest.y)*.5-.49*u,b.x,by-.18*u);
      c.setLineDash([u*.067,u*.074]);c.lineDashOffset=-clock*u*.77;
      c.strokeStyle=rim;c.lineWidth=.077*u;c.stroke();
      c.strokeStyle='#fffdec';c.lineWidth=.044*u;c.stroke();c.setLineDash([]);
      star(c,b.x+side*.31*u,by-.28*u,u*(.1+pulse*.07),'#ffffef');
    }
    if(anchor){
      const dx=anchor.x-dest.x,dy=anchor.y-dest.y;
      const separation=Math.hypot(dx,dy-.52*u)/u;
      const spread=clamp((separation-.51)/.47);
      // Keep the base centred at the same anchor that drives the hit test.
      // The miniature floats above it, and the tether follows the base.
      if(Math.hypot(dx,dy)>.25*u){
        c.save();
        c.shadowColor=glow;c.shadowBlur=.13*u;
        c.beginPath();c.moveTo(dest.x,dest.y);
        c.lineTo(anchor.x,anchor.y);
        c.strokeStyle=rim;c.lineWidth=.111*u;c.stroke();
        c.strokeStyle='white';c.lineWidth=.055*u;c.stroke();
        c.shadowColor='transparent';
        ellipse(c,anchor.x,anchor.y,.16*u,.103*u,rim);
        ellipse(c,anchor.x,anchor.y,.112*u,.065*u,'white');
        c.globalAlpha=spread;
        this.pile(anchor,stack,u,(.46+.22*spread)*spring,-.31*u);
        c.restore();
      }
    }
    c.translate(dest.x,dest.y);
    c.shadowColor=glow;c.shadowBlur=u*(.17+.12*pulse);
    hex(c,0,0,width,width*.941,flash,pop?'#b6520c':'#0d5687',.161*u);
    c.shadowColor='transparent';
    hex(c,0,0,width,width*.941,undefined,rim,.129*u);
    hex(c,0,0,width,width*.941,undefined,'white',.054*u);
    hex(c,0,0,width*.87,width*.81,
      gradient(c,0,-.4*u,0,.43*u,'#fff',flash,glow),glow,.058*u);
    // Composite the stack once. Reducing alpha on every individual chip
    // would turn an overlapping pile almost opaque.
    if(this.ghost?.stack!==stack){
      const layer=surface(1.2,1.8,200);
      this.pile({x:.6,y:1.2},stack,1,1,0,0,layer);
      this.ghost={stack,image:layer.canvas};
    }
    const size=.74*u;
    c.globalAlpha=(anchor?.68:.4)+.085*pulse;
    c.drawImage(this.ghost.image,-.6*size,.51*u*lift(stack.length)-1.2*size,1.2*size,1.8*size);
    c.globalAlpha=1;
    for(const side of [-1,1]){
      const x=side*.485*width,y=-side*.213*width;
      star(c,x,y,u*(.145+pulse*.051),rim);
      star(c,x,y,u*(.113+pulse*.047),'white');
    }
    c.restore();
  }
  private guide(s:CoreState,v:View,slot:number,at:number){
    const {touch}=v;
    const a=this.slots[slot],b=this.cells[at],stack=s.tray[slot];
    const c=this.ctx,u=this.u;
    const t=clamp((this.guideTime%1.72-.15)/1.08);
    const q=.5-.5*Math.cos(t*Math.PI);
    const x=a.x,y=a.y-.32*this.rack;
    const side=b.x>this.w*.5?-1:1;
    const mid=(b.x+x)/2+side*.77*u;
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
    const center=this.dragAnchor(fingerX,fingerY,touch);
    const snapped=q>.3 && this.near(center.x,center.y,v)===at;
    if(Math.hypot(fingerX-x,fingerY-y)>5){
      c.save();
      c.globalAlpha=.82*clamp(q*8);
      c.beginPath();c.moveTo(center.x,center.y);c.lineTo(fingerX,fingerY);
      c.lineCap='round';c.lineWidth=.08*u;c.strokeStyle='#136787';c.stroke();
      c.lineWidth=.042*u;c.strokeStyle='#fff8a6';c.stroke();
      if(!snapped)this.pile(center,stack,u,.79);
      c.restore();
    }
    this.preview(s,slot,at,snapped?center:undefined);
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
    const guide=!step && !this.returns.size && s.status==='playing' && !v.drag && v.selected<0 && v.tutorial;
    this.guideTime=guide?this.guideTime+dt:0;
    const assisted=s.zen||s.level===1;
    const hint=assisted && (guide || v.idle>1.65 || v.selected>=0);
    const retry=v.reminder && (v.selected<0 || v.selected===v.reminder.slot) ? v.reminder : undefined;
    const best=v.drag||this.returns.size||step||s.status!=='playing'?undefined:guide?v.guideMove??suggest(s):hint?suggest(s,v.selected):retry;
    const slot=v.selected<0?best?.slot:v.selected;
    const pulse=.5+.5*Math.sin(time*7);
    const from=step?.kind==='fly'?step:undefined;
    const started=from?Math.min(from.count,1+Math.floor(age/spacing)):0;
    const landed=from?Math.max(0,Math.min(from.count,1+Math.floor((age-flight)/spacing))):0;
    for(const [i,p] of this.cells.entries()){
      let a=v.piles[i];
      if (from) {
        if(from.from===i) a=a.slice(0,a.length-started);
        if(from.at===i && landed) a=a.concat(Array(landed).fill(from.color));
      }
      if(!a.length){
        if(v.legal(i) && best?.at===i && assisted && !guide) this.ring(p,u,true,true);
        else if(!v.drag && v.legal(i) && assisted && v.selected>=0 && match(s,v.selected,i)) this.ring(p,u);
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
    if(!assisted || step) this.cells.forEach((p,i)=>{
      if(!v.legal(i)){
        if(v.locked.has(i) && !v.piles[i].length){
          c.save();c.globalAlpha=.42;
          hex(c,p.x,p.y,u*.55,u*.51,'#47a8ae', 'white',u*.025);
          for(let j=-1;j<=1;j++)ellipse(c,p.x+j*u*.105,p.y,.031*u,.031*u,'white');
          c.restore();
        }
        return;
      }
      const active=best?.at===i && !guide;
      const matches=!v.drag && v.selected>=0 && match(s,v.selected,i)>0;
      this.ring({x:p.x,y:p.y-.11*u},u*(active ? .93 : matches ? .85 : .67),active,active);
      if(matches || active) star(c,p.x,p.y-.11*u,.105*u,active?'#fff45c':'white');
    });
    for(let i=0;i<4;i++)if(!guide || i!==slot)this.drawQueue(s,v,i,slot===i,pulse,dt);
    this.drawReturns(dt);
    if(guide && best){
      const b=this.cells[best.at];
      c.save();
      const g=c.createRadialGradient(b.x,b.y,u,b.x,b.y,Math.max(w,h)*.59);
      g.addColorStop(0,'#042c4a00');g.addColorStop(1,'#003d596a');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
      this.drawQueue(s,v,best.slot,true,pulse,dt);
      this.guide(s,v,best.slot,best.at);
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
    const anchor=v.drag?this.dragAnchor(v.drag.x,v.drag.y,v.touch):undefined;
    this.effects(dt,anchor,this.cells[v.hover]);
    if(anchor && v.selected>=0){
      v.dragTime+=dt;
      const spring=1+.09*Math.sin(23*v.dragTime)*Math.exp(-8*v.dragTime);
      if(v.hover>=0)this.preview(s,v.selected,v.hover,anchor,spring);
      else{
        ellipse(c,anchor.x,anchor.y+.18*u,.44*u,.15*u,'#14597737');
        this.pile(anchor,s.tray[v.selected],u,1.02*spring);
      }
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
  private effects(dt:number,drag?:Point,target?:Point) {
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
      const mega=power>1;
      const p=banner?{x:this.w/2,y:this.bannerY}:this.cells[b.i];
      if(!banner && b.t<.47) {
        c.save();
        const wave=1-(1-b.t/.47)**3;
        c.translate(p.x,p.y-.38*u);
        c.globalAlpha=1-b.t/.47;
        c.scale(Math.sqrt(power),Math.sqrt(power));
        c.strokeStyle='#fffbc1';c.lineWidth=(1-wave*.75)*.09*u;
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
      let x=Math.max(margin,Math.min(this.w-margin,p.x));
      const y=banner?p.y:Math.max(this.hudEdge+font*.72+10,p.y-u*(.57+1.34*b.t));
      c.save();c.globalAlpha=clamp(((banner?.94:.68)-b.t)*4);
      // Keep the drop preview in front without burying the last score.
      // A second stack can arrive while the previous MEGA label is rising.
      if(!banner && target && Math.abs(target.y-y)<u*(mega?1.33:.97)){
        const clearance=margin+.64*u;
        if(Math.abs(target.x-x)<clearance){
          const right=target.x+clearance,left=target.x-clearance;
          x=(x>=target.x && right<=this.w-margin) || left<margin ? right : left;
        }
      }
      const underPointer=drag && Math.abs(drag.x-x)<u*2 && Math.abs(drag.y-y)<u*1.22;
      const shift=underPointer && banner ? (drag.y<y-.23*u ? .67 : -1.46)*u : 0;
      this.caption(b.text,x,y+shift,font,b.color,banner?-.035:-.12);
      if(mega)this.caption('MEGA!',x,y+font*.75,font*.68,'#ff9620',-.09);
      c.restore();
    }
    this.labels=this.labels.filter(b=>b.t<(b.i<0?.94:.68));
  }
}
