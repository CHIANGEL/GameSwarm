import { colors, ellipse, box, hex, star, pool, gradient, tile, tau } from './art';
import { field, flight, match, run, spacing, suggest, top } from '../core/simulation';
import type {Cascade} from '../core/cascade';
import type { CoreState, InteractiveTarget, Point, Stack } from '../core/types';

type Particle={i:number;t:number;vx:number;vy:number;color:string;life:number;size:number;shape:number};
type Label={i:number;t:number;text:string;color:string};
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
  private clock=0;
  w=0; h=0; u=0; rack=0;
  cells:Point[]=[];slots:Point[]=[];
  constructor(private canvas:HTMLCanvasElement){
    this.ctx=canvas.getContext('2d',{alpha:false})!;
  }
  reset(){
    this.bits=[];this.bumps.clear();this.labels=[];this.shake=0;
  }
  resize(level:number,zen=false){
    const {canvas,ctx:c}=this, w=this.w=canvas.clientWidth,h=this.h=canvas.clientHeight;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=w*dpr;canvas.height=h*dpr;
    c.setTransform(dpr,0,0,dpr,0,0);
    const {cells,width:cols,height:rows}=field(level,zen);
    const portrait=w/h<1.4 && h>520;
    const upper=document.querySelector('header')!.getBoundingClientRect().bottom;
    const hint=h>520?52:38;
    const available=h-upper-hint;
    const rack=this.rack=Math.min(w*.237,available*.179,132);
    const lowerMargin=portrait ? Math.min(h*.045,Math.max(0,(h-w)*.08)) : 0;
    const bottom=h-hint-rack*1.48-lowerMargin;
    const topEdge=upper+Math.min(24,h*.04);
    const vertical=bottom-topEdge;
    // A little extra row separation makes the next colour legible in deep stacks.
    const pitch=level===1 || zen ? .716 : portrait ? .905 : .849;
    const u=this.u=Math.min(w/(cols+.44),vertical/((rows-1)*pitch+1.55));
    const center=topEdge+vertical*(portrait?.52:.5)+u*.052;
    this.cells=cells.map(p=>({x:w*.5+p.x*u,y:center+p.y*pitch*u}));
    this.slots=[-1,0,1].map(i=>({x:w*.5+i*1.29*rack,y:h-hint-.616*rack-lowerMargin}));
    document.documentElement.style.setProperty('--hint',this.slots[0].y+rack*.6+(h>520?21:16)+'px');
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
    bg.save();bg.translate(w/2,this.slots[1].y);bg.scale(rack,rack);
    bg.shadowColor='#03698540';bg.shadowBlur=.12*rack;bg.shadowOffsetY=10;
    box(bg,-1.965,-.524,3.93,1.14,.54,'#299eae');
    bg.shadowColor='transparent';
    box(bg,-1.965,-.59,3.93,1.15,.54,'#91dacf');
    box(bg,-1.965,-.665,3.93,1.153,.54,'#ffffff');
    box(bg,-1.92,-.63,3.84,1.09,.5,gradient(bg,0,-.6,0,.45,'#fffdf1','#edfff9','#cbf2e9'));
    for(let i=-1;i<=1;i++) {
      hex(bg,i*1.29,-.055,1.064,1.003,'#ffffff');
      hex(bg,i*1.29,-.084,1.071,.996,gradient(bg,0,-.5,0,.35,'#65b4b7','#b6eae2'));
    }
    bg.restore();
    this.back=bg.canvas;
  }
  targets(s:CoreState,v:View) {
    const make=(p:Point,i:number,slot:boolean):InteractiveTarget=>({
      ...p,id:(slot?'tray-':'cell-')+i,label:slot?'Pick stack':'Drop here',radius:(slot?this.rack*.6:this.u*.52)
    });
    return v.selected<0 ? this.slots.flatMap((p,i)=>s.tray[i].length?[make(p,i,true)]:[]) : v.available().map(i=>make(this.cells[i],i,false));
  }
  pick(x:number,y:number) {
    return this.slots.findIndex(p=>Math.abs(p.x-x)<=this.rack*.625 && y>p.y-this.rack*.94 && y<p.y+this.rack*.55);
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
    if(count) {
      this.shake=.17;
      this.labels=this.labels.filter(b=>b.i!==i && (b.i>=0 || chain<=1));
      this.labels.push({i,t:0,text:'+'+count,color:colors[color][3]});
      if(chain>1) this.labels.push({i:-1,t:0,text:chain+'× Cascade!',color:'#ff7a13'});
    }
    for(let j=0;j<(count?48:6);j++){
      const a=Math.random()*tau,v=(count?1.8:.7)*(1+Math.random()*1.9);
      this.bits.push({i,t:0,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.2,color:['#fffbe3',colors[color][1],colors[color][2],'#ffdf43','white'][j%5],
        life:(.62+.38*Math.random())*(count?.86:.38),shape:count?j%3:0,size:(.035+Math.random()*.082)*(count?1:.58)});
    }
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
    c.scale(.01,.01);c.font='32px Bubble';
    c.lineJoin='round';c.lineWidth=4.2;c.strokeStyle=colors[top(a)][3];c.fillStyle='white';
    c.strokeText(String(run(a)),0,3);c.fillText(String(run(a)),0,2);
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
  private guide(a:Point,b:Point){
    const c=this.ctx,u=this.u;
    const t=clamp((this.clock%1.72-.15)/1.08);
    const q=.5-.5*Math.cos(t*Math.PI);
    const x=a.x,y=a.y-.19*this.rack;
    const mid=(b.x+x)/2+.61*u;
    c.save();
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mid,(y+b.y)/2,b.x,b.y);
    c.lineCap='round';c.lineWidth=.057*u;c.setLineDash([.051*u,.127*u]);
    c.lineDashOffset=-this.clock*u*.62;
    c.strokeStyle='white';c.shadowColor='#0a4d74aa';c.shadowBlur=3;c.stroke();
    c.setLineDash([]);
    c.translate(b.x,b.y);c.rotate(Math.atan2(b.y-y,2*(b.x-mid))+Math.PI*.5);
    c.beginPath();c.moveTo(-.126*u,.14*u);c.lineTo(0,0);c.lineTo(.126*u,.14*u);
    c.strokeStyle='white';c.lineWidth=u*.073;c.lineJoin='round';c.stroke();c.restore();
    c.save();c.translate(x*(1-q)**2+2*q*(1-q)*mid+b.x*q*q,y+(b.y-y)*q);
    const k=Math.max(.56,Math.min(1.23,this.rack/90))*(1+Math.sin(t*Math.PI)*.1);
    c.scale(k,k);c.rotate(-.38);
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
    c.translate(this.shake*9*Math.sin(85*time),this.shake*12*Math.cos(98*time));
    c.drawImage(this.back,0,0,w,h);
    const guide=!step && !v.drag && v.selected<0 && v.tutorial;
    const assisted=s.zen||s.level===1;
    const hint=assisted && (guide || v.idle>1.65 || v.selected>=0);
    const retry=v.reminder && (v.selected<0 || v.selected===v.reminder.slot) ? v.reminder : undefined;
    const best=step||s.status!=='playing'?undefined:hint?suggest(s,v.selected):retry;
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
      const active=v.hover===i||best?.at===i&&v.hover<0;
      const matches=v.selected>=0 && match(s,v.selected,i)>0;
      this.ring({x:p.x,y:p.y-.11*u},u*(active ? .93 : matches ? .85 : .67),active,v.hover===i);
      if(matches || active) star(c,p.x,p.y-.11*u,.105*u,active?'#fff45c':'white');
    });
    this.slots.forEach((p,i)=>{
      if(i===v.selected && v.drag) return;
      const active=slot===i;
      if(active) this.ring({x:p.x,y:p.y-.14*this.rack},this.rack*1.23,true);
      this.pile(p,s.tray[i],this.rack,active?1.02+.04*pulse:1,-(active?.045+.065*pulse:0)*this.rack);
    });
    if(guide && best){
      const a=this.slots[best.slot],b=this.cells[best.at];
      c.save();
      const g=c.createRadialGradient(b.x,b.y,u*.76,b.x,b.y,Math.max(w,h)*.7);
      g.addColorStop(0,'#042c4a00');g.addColorStop(1,'#003d5962');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
      this.guide(a,b);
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
    this.effects(dt);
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
      const offset=v.touch?Math.max(u*1.16,66):u*1.06;
      const p={x:v.drag.x,y:Math.max(u*.96,v.drag.y-offset)};
      const spring=1+.09*Math.sin(23*v.dragTime)*Math.exp(-8*v.dragTime);
      c.save();c.shadowColor='#05537572';c.shadowOffsetY=u*.1;c.shadowBlur=u*.19;
      ellipse(c,p.x,p.y+.18*u,.44*u,.15*u,'#14597737');
      c.shadowColor='transparent';
      this.pile(p,a,u,(dest ? .94 : 1.05)*spring);
      c.restore();
    }
    c.restore();
  }
  private effects(dt:number) {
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
      const p=banner?{x:this.w/2,y:this.cells.at(-1)!.y+u*.55}:this.cells[b.i];
      if(!banner && b.t<.47) {
        c.save();
        const wave=1-(1-b.t/.47)**3;
        c.translate(p.x,p.y-.38*u);
        c.globalAlpha=1-b.t/.47;
        c.strokeStyle='#fffbc1';c.lineWidth=(1-wave*.75)*.09*u;
        c.beginPath();c.ellipse(0,0,u*wave*1.45,u*wave*1.17,0,0,tau);c.stroke();
        for(let i=0;i<10;i++){
          c.rotate(tau/10);
          star(c,0,u*(wave*1.54+.16),u*.151,'white');
        }
        c.restore();
      }
      const font=(banner?Math.min(this.w/8,54,u*.61):.57*u)*Math.min(1, .45+b.t*6);
      c.save();c.translate(p.x,p.y-u*(banner?.22*b.t:.58+.93*b.t));
      c.rotate(banner?-.07:-.12);
      c.globalAlpha=clamp((.96-b.t)*4);
      c.textAlign='center';c.textBaseline='middle';c.font=font+'px Bubble';
      c.lineJoin='round';c.strokeStyle='#155073';c.lineWidth=font*.24;
      c.strokeText(b.text,0,3);c.strokeStyle='white';c.lineWidth=font*.17;
      c.strokeText(b.text,0,0);c.fillStyle=b.color;c.fillText(b.text,0,0);
      c.restore();
    }
    this.labels=this.labels.filter(b=>b.t<.96);
  }
}
