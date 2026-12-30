import {colorNames} from './cards';
import { HZ, JUMP, PRESS, SEND, SLIDE, isOpen } from '../core/simulation';
import type { CoreState, GameEvent, InteractiveTarget, Order, Tray } from '../core/types';
import { backplate, layout, type Layout } from './scene';
import { clamp, cup, ease, ink, label, oval, palette, path, pearl, rect, star, trace, tray, type Pen } from './art';

interface Burst {x:number; y:number; start:number; size:number; color:number; count:number; big:boolean}
const TAU=Math.PI*2;
const sin=Math.sin;

export class CanvasRenderer {
  private c:Pen;
  private plate = document.createElement('canvas');
  private flashes:Burst[]=[];
  private stamp=0;
  private shake=0;
  private notice='';
  private until=0;
  private rejected=-1;
  private snap=-10;
  private kick=-10;
  private combo=0;
  private pixel=1;
  private l!:Layout;
  private s:CoreState;
  tutorial=false;
  hover=-1;
  constructor(private canvas:HTMLCanvasElement, s:CoreState) {
    this.c=canvas.getContext('2d')!;
    this.s=s;
    this.resize();
  }
  resize() {
    const {clientWidth:w,clientHeight:h}=this.canvas;
    this.pixel=Math.min(2,devicePixelRatio,1800/Math.max(w,h));
    this.canvas.width=this.plate.width=Math.round(w*this.pixel);
    this.canvas.height=this.plate.height=Math.round(h*this.pixel);
    this.l=layout(w,h,this.s);
    const c=this.plate.getContext('2d')!;
    c.scale(this.pixel,this.pixel);backplate(c,this.l,this.s);
    document.documentElement.style.setProperty('--hint',this.l.hintY+'px');
    this.flashes=[];
    this.render(0);
  }
  reset(s:CoreState, tutorial:boolean) {
    this.s=s;
    this.tutorial=tutorial;
    this.stamp=this.shake=this.until=0;
    this.snap=this.kick=-10;
    this.hover=this.rejected=-1;
    this.resize();
  }
  targets(all=false): InteractiveTarget[] {
    const s=this.s, l=this.l;
    if(!all && (s.orders.length===5 || s.status!=='playing'))return [];
    return s.board.filter(t=>t.row<s.rows && (all || isOpen(s,t))).map(t=>({
      id:t.id, x:l.gridX+t.col*l.stepX, y:l.gridTop+t.row*l.stepY, color:t.color,
      width:l.stepX,height:l.stepY,open:isOpen(s,t)
    }));
  }
  handle(e:GameEvent) {
    const l=this.l, s=this.s, o=e.order;
    if(e.kind==='blocked' || e.kind==='full') {
      this.rejected=e.tray!.id;
      this.notice=e.kind==='full'?'Packing up…':'Clear the arrow’s path!';
      this.until=this.stamp+.7;
    }
    if(o){
      const x=l.slot(o.slot),y=l.dockY;
      if(e.kind==='tap') {
        this.until=0; this.rejected=-1;
        this.burst(l.gridX+o.col*l.stepX,l.gridTop+o.row*l.stepY,l.tileH*.5,o.color,9);
      }
      if(e.kind==='hit'){
        this.burst(x,y-l.dockH*.29,l.dockH*.46,o.color,7);
        this.shake=.85;
      }
      if (e.kind==='snap'){
        this.snap=this.stamp; this.combo=s.combo;
        this.shake=2.6;
        this.burst(x,y,l.dockH*.92,o.color,26,true);
      }
      if (e.kind==='rush'){
        this.kick=this.stamp;
        this.burst(l.w/2,l.hintY,l.h*.21,3,44,true);
      }
    }
    if(e.kind==='win')for(let i=0;i<5;i++)this.burst(l.w*(.1+i*.2),l.h*.42,l.h*.43,i,25,true);
  }
  private burst(x:number,y:number,size:number,color:number,count:number,big=false) {
    this.flashes.push({x,y,size,color,count,start:this.stamp,big});
  }
  private particles(c:Pen) {
    const s=this.s;
    if(s.level%2===0 && s.served===s.total && s.orders.length){
      const l=this.l, last=s.orders.find(o=>o.sealed>=0 && s.tick-o.sealed<PRESS+SEND);
      if(last){
        const t=clamp((s.tick-last.sealed)/(PRESS+SEND));
        for(const d of [-1,1])for(let j=0;j<26;j++){
          const q=clamp(t*1.36-(j%6)*.055);
          const x=l.w*(.5+d*(.5-.48*q)), y=l.dockY+Math.sin(q*Math.PI)*l.dockH*(Math.cos(j*7)*.93-.54);
          star(c,x,y,(.8+sin(j)*.3)*l.font*.53*sin(q*Math.PI),j%3===0?'#fff':palette[j%5][0],j+t*5);
        }
      }
    }
    this.flashes=this.flashes.filter(b=>this.stamp-b.start<(b.big?.67:.36));
    for(const b of this.flashes) {
      const t=(this.stamp-b.start)/(b.big?.67:.36);
      for(let i=0;i<b.count;i++){
        const a=i*2.4+b.start*5;
        const d=b.size*(.34+.84*((i*13)%19)/19)*ease(t);
        const x=b.x+Math.cos(a)*d, y=b.y+sin(a)*d+b.size*(t*t-.14)*.64;
        const r=Math.min(b.size,122)*(.05+.065*(i%4)/3)*(1-t*t);
        const color=['#fffaf0','#ffda35',palette[b.color][1],'#fff'][i%4];
        c.globalAlpha=clamp(3-3*t);
        if(i%3===0)star(c,x,y,r*1.5,color,a+t*3);
        else oval(c,x,y,r*.6,r,color,'#ffffffb0',1,a+t*4);
      }
    }
    c.globalAlpha=1;
  }
  private tracks(c:Pen, l:Layout, s:CoreState){
    for(let j=0;j<2;j++){
      const y=l.railY+j*l.railH*1.095;
      const slide=1-ease((s.tick-s.feeds[j])/20);
      c.save();c.beginPath();c.rect(l.railX-l.pitch/2,y-l.railH/2,l.pitch*l.count,l.railH);c.clip();
      const beads=s.lanes[j];
      for(let i=0;i<Math.min(beads.length,l.count);i++){
        const x=l.railX+(i+slide)*l.pitch;
        const r=Math.min(l.pitch*.456,l.railH*.396);
        const f=this.stamp*3+j+i*.8;
        oval(c,x,y+r*.82,r*.76,r*.21,'#5b3a4c30');
        pearl(c,x,y+sin(f)*r*.06,r,beads[i],(f*1.6)%15<.57?2:(i+j)%5===3?1:0);
      }
      c.restore();
      if(s.level>1 && beads.length){
        const r=Math.min(l.pitch*.49,l.railH*.44),x=l.railX;
        const k=.5+.5*sin(this.stamp*6);
        oval(c,x,y,r,r,'transparent','#803924',4);
        oval(c,x,y,r,r,'transparent','#fff5a9',2+k);
        star(c,x+r*.76,y-r*.72,r*(.31+.12*k),'#fff5a1');
      }
    }
  }
  private drawTray(c:Pen,t:Tray,x:number,y:number,active:boolean,scale:number) {
    const l=this.l;
    const bump=t.id===this.rejected && this.until>this.stamp ?
      sin((this.until-this.stamp)*60)*clamp((this.until-this.stamp-.41)*5)*5 : 0;
    tray(c,x+bump,y,l.tileW*scale,l.tileH*scale,t.color,t.cap,t.dir,active);
  }
  private drawBoard(c:Pen,l:Layout,s:CoreState){
    const pulse=.5+.5*sin(this.stamp*7.2);
    const visible=s.board.filter(t=>t.row<s.rows);
    const focus=this.tutorial && !s.orders.length && visible.length ?
      (s.level===1 && !s.started ? visible[1] :
       visible.find(t=>isOpen(s,t) && (s.level===2?t.dir!==0 && s.lanes.some(q=>q[0]===t.color):t.color===s.lanes[0][0])) ?? visible.find(t=>isOpen(s,t))) : null;
    for(const t of visible) {
      if(t===focus)continue;
      const active=isOpen(s,t);
      const offset=1-ease((s.tick-t.moved)/24);
      const x=l.gridX+t.col*l.stepX;
      const y=l.gridTop+(t.row+offset*.6)*l.stepY;
      const pop=sin(Math.PI*clamp((s.tick-t.moved)/31));
      this.drawTray(c,t,x,y,active,(t.id===this.hover && active?1.035:1)+.065*pop-offset*.1);
    }
    if(!focus){
      if(this.rejected>=0 && this.until>this.stamp){
        const t=visible.find(t=>t.id===this.rejected);
        const guide=t && visible.find(b=>isOpen(s,b) && (t.dir?b.row===t.row && (b.col-t.col)*t.dir>0:b.col===t.col));
        if(guide){
          const x=l.gridX+guide.col*l.stepX,y=l.gridTop+guide.row*l.stepY;
          rect(c,x-l.tileW/2,y-l.tileH/2,l.tileW,l.tileH,l.tileH*.18,'transparent','#fff484',4+3*pulse);
        }
      }
      return;
    }
    const x=l.gridX+focus.col*l.stepX, y=l.gridTop+focus.row*l.stepY;
    const w=l.tileW,h=l.tileH;
    c.beginPath();
    c.roundRect((l.w-l.gridW)/2,l.gridY-l.gridH/2,l.gridW,l.gridH,h*.31);
    c.roundRect(x-w/2-4,y-h/2-4,w+8,h+8,h*.27);
    c.fillStyle='#61304a28';c.fill('evenodd');
    for(let i=0;i<2;i++){
      const gap=(i+1)*h*(.04+pulse*.07);
      rect(c,x-w/2-gap,y-h/2-gap,w+2*gap,h+2*gap,h*.29,'transparent',i?'#fff794c9':'#fff',h*(i?.067:.1));
    }
    this.drawTray(c,focus,x,y,true,1+.044*pulse);
    star(c,x-w*.45,y-h*.43,9+8*pulse);
    star(c,x+w*.48,y+h*.36,14-7*pulse,'#fffc96');
    const f=(this.stamp*1.23)%1;
    const lift=sin(Math.PI*f);
    const flip=focus.col===s.cols-1?-1:1;
    c.save();c.translate(x+flip*w*.08,y+h*.08);c.scale(flip,1);
    const r=Math.min(h/80,l.w/495);
    c.scale(r,r);
    c.setLineDash([4,8]);c.lineDashOffset=-this.stamp*44;
    trace(c,[6,4,37,49,42,65],'white',4);
    c.setLineDash([]);
    c.translate(19*lift,32*lift);c.rotate(-.38);
    path(c,'M-9 39 L-9 6 Q-9 -6 0 -6 Q10 -6 10 5 V24 Q19 18 26 27 Q36 22 42 32 Q55 29 56 42 L55 61 Q53 79 41 85 H9 Q1 80 -6 70 L-25 49 C-34 36 -24 27 -9 39Z','#fffdf2',ink,5);
    path(c,'M0 69 Q24 81 51 58 Q51 71 40 82 H12Z','#ffd5b8');
    rect(c,5,79,42,14,7,'#ff6184',ink,4);c.restore();
  }
  private drawOrder(c:Pen,l:Layout,s:CoreState,o:Order){
    const age=s.tick-o.start;
    const x=l.slot(o.slot),y=l.dockY;
    const size=Math.min(l.dockH*.84,l.dockStep*.88);
    if(age<SLIDE){
      const q=ease(age/SLIDE);
      const sx=l.gridX+o.col*l.stepX,sy=l.gridTop+o.row*l.stepY;
      const a=sx+(x-sx)*q+o.dir*sin(q*Math.PI)*l.stepX*.52;
      const b=sy+(y-sy)*q-sin(q*Math.PI)*l.tileH*.75;
      c.globalAlpha=1-clamp((q-.74)/.26);
      this.drawTray(c,o,a,b,true,1-.39*q);
      c.globalAlpha=clamp((q-.7)/.28);
      cup(c,a,b,size/110*q,o.color,0,o.cap,false);
      c.globalAlpha=1;return;
    }
    const sealed=o.sealed>=0;
    const t=sealed?s.tick-o.sealed:0;
    const fly=clamp((t-PRESS)/SEND);
    const pop=sin(clamp((s.tick-o.lastHit)/18)*Math.PI);
    const travel=fly**2*(l.w-x+size*1.4);
    const up=fly*l.h*.175+sin(fly*Math.PI)*size*.28;
    if(fly>0){
      for(let i=0;i<6;i++){
        const tail=travel*(.25+.105*i);
        const a=sin(i*1.24)*size*.34;
        trace(c,[x+travel-tail,y-up+a+tail*.16,x+travel,y-up+a],i%2?'#fff7bba0':'#ffffff96',size*.065);
      }
    }
    c.save();c.translate(x+travel,y-up);c.rotate(.38*fly);
    const bounce=sin(Math.PI*clamp((age-SLIDE)/23));
    const press=sin(Math.PI*clamp(t/16));
    c.scale(1+pop*.1+press*.14,1+bounce*.13-press*.18-pop*.07);
    oval(c,0,size*.45,size*.51,size*.08,'#7b352831');
    cup(c,0,0,size/110,o.color,o.filled,o.cap,sealed);
    if(sealed){
      if(t<17) {
        const q=clamp(t/17);
        c.save();c.translate(0,-size*(.55+.65*(1-ease(q))));
        c.globalAlpha=1-q*q;
        rect(c,-.62*size,-size*.12,1.24*size,size*.25,.12*size,'#f68b4d',ink,2);
        rect(c,-.48*size,-size*.07,.96*size,size*.06,.04*size,'#ffeaa5');
        c.restore();
      }
      if(t<10){
        c.globalAlpha=1-t/10;
        rect(c,-size*.63,-size*.55,size*1.26,size*1.1,size*.26,'#fffceac2');
        c.globalAlpha=1;
      }
      star(c,size*.47,-size*.39,size*.25,'#fff');
    }
    c.restore();
  }
  private flights(c:Pen,l:Layout,s:CoreState) {
    for(const f of s.flights) {
      const u=clamp((s.tick-f.start)/JUMP);
      const end=l.slot(f.order.slot);
      const startY=l.railY+f.lane*l.railH*1.095;
      const r=l.railH*.44;
      for(let i=5;i>=0;i--){
        const t=Math.max(0,u-i*.038);
        const x=l.railX+(end-l.railX)*t;
        const y=startY+(l.dockY-startY)*t*t-sin(t*Math.PI)*r*1.35;
        if(i)oval(c,x,y,r*(1-.13*i),r*(1-.13*i),palette[f.order.color][0]+'8a');
        else pearl(c,x,y,r*(1+.21*sin(t*Math.PI)-.2*t),f.order.color,1);
      }
    }
  }
  private feedback(c:Pen,l:Layout,s:CoreState){
    const x=l.w/2,y=l.hintY,z=l.font;
    const waiting=s.level>1 && s.board.length && s.orders.length<5 &&
      !s.flights.length && !s.orders.some(o=>o.sealed>=0 || s.lanes.some(q=>q[0]===o.color));
    if(waiting && !this.tutorial && this.until<=this.stamp){
      const heads=s.lanes.filter(q=>q.length).map(q=>q[0]);
      const open=s.board.some(t=>isOpen(s,t) && heads.includes(t.color));
      const names=heads.map(h=>colorNames[h]).join(' or ');
      const msg=(open?'Match ':'Uncover ')+names;
      label(c,msg,x,y,z*.94,ink,'#fff9e9',z*.22);
    } else if(s.rush>0) {
      c.save();
      c.translate(x,y);
      const pulse=1+sin(this.stamp*11)*.032;
      c.scale(pulse,pulse);
      const bw=z*9.5;
      rect(c,-bw/2,-z*.65,bw,z*1.32,z,'#bc3537','#fff9c9',2);
      rect(c,-bw/2,-z*.65,bw*s.rush/(5*HZ),z*1.32,z,'#fe632b');
      label(c,'RUSH ×2   •   '+(s.level===1 && s.served<=6?'SERVE ALL':s.combo+' STREAK'),0,1,z*.82,'#fff8be','#af3025');
      star(c,-bw/2-9,0,z*.65,'#fffd7d');star(c,bw/2+9,0,z*.66,'#fffd7d');
      c.restore();
    } else if (this.until>this.stamp || this.tutorial) {
      const prompt=s.level===2?(!s.started?'Tap a side match!':'Match leftmost boba!'):!s.started?'Tap a bright arrow!':
        !s.served?'Boba jump right in!':s.served===1?'Full cups fly out!':'Ship 3 for Rush ×2!';
      const msg=this.until>this.stamp?this.notice:prompt;
      const cx=x-(this.tutorial?z*1.66:0);
      label(c,msg,cx,y+1,z,ink,'#fff9e9',z*.24);
    } else if (s.combo>0 && this.stamp-this.snap<2.4) {
      const extra=sin(Math.PI*clamp((this.stamp-this.snap)*3));
      label(c,s.combo===1?'Sealed!':s.combo+' in a row!',x,y,z*(1+.15*extra),'#b63750','#fffaea',z*.24);
    } else {
      label(c,['Strawberry Sunrise','Matcha Garden','Night Market'][s.chapter],x,y,z*.82,'#9c5239','#ffebce',z*.16);
    }
    if(this.stamp-this.snap<.78){
      const t=(this.stamp-this.snap)/.78;
      c.globalAlpha=clamp(3-3*t);
      c.save();c.translate(x,l.dockY-l.dockH*.48-z*ease(t));
      c.rotate(-.064);
      const msg=Math.abs(this.snap-this.kick)<.02?'RUSH ×2!':this.combo===1?'POP!':'×'+this.combo+'  POP!';
      const font=z*(1.24+.33*sin(t*Math.PI));
      label(c,msg,0,3,font,'#c3355b','#802d35',font*.25);
      label(c,msg,0,0,font,'#fff9c4','#f34260',font*.15);
      c.restore();c.globalAlpha=1;
    }
  }
  render(dt:number) {
    const c=this.c,l=this.l,s=this.s;
    this.stamp+=dt;
    this.shake*=Math.exp(-dt*21);
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,this.canvas.width,this.canvas.height);
    c.drawImage(this.plate,0,0);
    c.scale(this.pixel,this.pixel);c.lineJoin=c.lineCap='round';
    c.translate(this.shake*sin(this.stamp*102),this.shake*sin(this.stamp*127));
    this.tracks(c,l,s);
    this.drawBoard(c,l,s);
    for(const o of s.orders)this.drawOrder(c,l,s,o);
    this.flights(c,l,s);
    this.particles(c);
    this.feedback(c,l,s);
  }
}
