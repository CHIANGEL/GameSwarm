import {GameSimulation,entry,flight,HZ} from '../core/simulation'
import type {Effect,Runner} from '../core/types'
import {palette,colorNames} from '../core/art'
import {car,ink,label,pixels,rect,spark,type Ctx} from './sprites'

const el=(id:string)=>document.getElementById(id)!
const mix=(a:number,b:number,p:number)=>a+(b-a)*p
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const ease=(t:number)=>1-(1-clamp(t))**3
const tau=Math.PI*2
type XY={x:number;y:number}

export class CanvasRenderer {
  private c:Ctx
  private bg=document.createElement('canvas')
  private sprite=document.createElement('canvas')
  private scale=1
  private unit=1
  private w=0
  private h=0
  private mid=0
  private narrow=false
  private mobile=false
  private cy=0
  private bw=0
  private bh=0
  private sy=0
  private fy=0
  private pitch=0
  private spacing=0
  private carW=0
  private cell=0
  private clock=0
  private effects:Effect[]=[]
  private rows=[-1,-1,-1,-1]
  private score=-1
  private shake=0
  private goal=-1
  private updateAt=0
  retry:ReturnType<GameSimulation['correction']>
  pressed=-1
  private guide=0
  private sim:GameSimulation
  private canvas:HTMLCanvasElement
  private lastCombo=-1
  private lastHint=''
  constructor(canvas:HTMLCanvasElement,sim:GameSimulation){
    this.canvas=canvas
    this.sim=sim
    this.c=canvas.getContext('2d',{alpha:false})!
    this.resize()
  }
  resize(){
    this.unit=Math.min(innerHeight/720,innerWidth/390)
    this.w=innerWidth/this.unit;this.h=innerHeight/this.unit
    this.mid=this.w/2
    this.narrow=this.w<1130
    this.mobile=this.w<600
    this.scale=this.unit*Math.min(2,devicePixelRatio)
    for(const cv of [this.canvas,this.bg]){
      cv.width=Math.round(this.w*this.scale);cv.height=Math.round(this.h*this.scale)
      cv.getContext('2d')!.setTransform(this.scale,0,0,this.scale,0,0)
    }
    const ui=el('ui')
    ui.classList.toggle('compact',this.narrow)
    ui.style.setProperty('--unit',this.unit+'px')
    ui.style.setProperty('--hud',this.unit*(this.mobile?1:1.02)+'px')
    this.bh=this.narrow?Math.min(this.h*.466,this.w*.98):374
    this.bw=Math.min(this.w-22,this.narrow?530:568)
    const top=this.narrow?Math.max(80,(this.h-820)*.32+80):78
    this.cy=top+this.bh/2
    const bottom=top+this.bh
    this.sy=bottom+(this.narrow?100:54)
    this.spacing=this.mobile?Math.min(61,(this.w-79)/5):77
    this.pitch=Math.min((this.w-20)/4,123)
    this.fy=this.sy+(this.mobile?87:88)
    this.carW=Math.min(this.pitch*.86,(this.h-this.fy)/1.51,102)
    const place=(id:string,x:number,y:number,size:number)=>{
      const style=el(id).style
      style.left=x*this.unit+'px';style.top=y*this.unit+'px';style.fontSize=size*this.unit+'px'
    }
    place('speed',this.bay(0).x-this.spacing*(this.mobile?1.12:1.37),this.sy,this.mobile?22:29)
    place('tip',this.narrow?this.mid:Math.max(169,this.mid-409),this.narrow?bottom+45:this.fy-3,this.mobile?17:19)
    place('notice',this.narrow?this.mid:this.mid-420,this.narrow?bottom+45:this.sy,this.mobile?17:20)
    place('chain',this.narrow?this.mid:this.mid+this.bw/2+112,this.narrow?bottom+47:this.cy,32)
    this.lastCombo=-1
    this.background()
    this.score=-1
  }
  reset(){
    this.score=-1;this.effects=[];this.rows.fill(-1);this.shake=0
    this.retry=undefined;this.goal=-1;this.lastCombo=-1;this.lastHint=''
  }
  private bay(i:number){return {x:this.mid+this.spacing*(i-2)+(this.mobile?37:0),y:this.sy}}
  private front(i:number){return {x:this.mid+(i-1.5)*this.pitch,y:this.fy}}
  targets(){
    const ids=this.sim.priority()
    if(this.guide&&ids.includes(this.goal)) ids.unshift(...ids.splice(ids.indexOf(this.goal),1))
    return ids.map(i=>{
      const pt=this.front(i)
      return {id:String(i),label:this.sim.lanes[i][0].hue,x:pt.x*this.unit,y:pt.y*this.unit,radius:this.carW*.5*this.unit}
    })
  }
  laneAt(x:number,y:number){
    const lane=Math.floor((x/this.unit-this.mid)/this.pitch+2)
    const dy=y/this.unit-this.fy
    return lane>=0&&lane<4&&dy>=-this.carW*.51&&dy<=this.carW*.45?lane:-1
  }
  private background(){
    const c=this.bg.getContext('2d')!,{w,h,mid,bw,bh,cy}=this
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#cdc4fc');sky.addColorStop(.61,'#ede7ff');sky.addColorStop(1,'#cec1f6')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    c.fillStyle='#ffffff42'
    for(let i=0;i<w/18;i++)for(let j=0;j<h/18;j++){
      c.beginPath();c.arc(i*18+j%2*9,j*18,1.7,0,tau);c.fill()
    }
    // Checker flags and soft clouds behind the elevated circuit.
    for(const side of [-1,1]){
      c.save();c.translate(mid,h);c.scale(side,1)
      c.save();c.rotate(-.36)
      for(let i=0;i<w/50;i++)for(let j=-2;j<10;j++) if((i+j)%2){
        c.fillStyle='#b19de830';c.fillRect(i*48,j*48-105,48,48)
      }
      c.restore()
      for(let i=0;i<3;i++){
        const x=[w*.42,w*.29,w*.51][i],y=-h*[.73,.39,.5][i]+side*(i===0?35:-20)
        c.fillStyle='#ffffff70'
        c.beginPath();c.moveTo(x-87,y)
        c.quadraticCurveTo(x-91,y-32,x-54,y-31)
        c.bezierCurveTo(x-53,y-86,x+24,y-91,x+31,y-39)
        c.quadraticCurveTo(x+64,y-44,x+64,y-20)
        c.quadraticCurveTo(x+90,y-21,x+91,y);c.fill()
        rect(c,x-40,y+9,55,6,3,'#ffffff7a')
      }
      for(let i=0;i<23;i++){
        const x=bw*.5+40+(i*113)%Math.max(10,mid-bw*.5-58)
        const y=-h+120+((i*47+side*31)%460)
        spark(c,x,y,[8,5,16,9,6][i%5],['#fff','#bcb0f2','#fff','#fff','#ae9cec'][i%5])
      }
      c.restore()
    }
    const r=70,b=this.mobile?36:42
    const frame=(m:number,y:number,color:string,edge='',stroke=1)=>
      rect(c,mid-bw/2+m,cy-bh/2+m+y,bw-2*m,bh-2*m,Math.max(0,r-m),color,edge,stroke)
    frame(-1,9,'#65539f39')
    frame(0,5,'#9283ca','#6c5ca1',2)
    frame(0,0,'#fff','#6e60a7',2)
    frame(5,0,'#7266a6')
    frame(8,1,'#9388c3')
    c.setLineDash([14,13]);frame(b/2+2,0,'','#f9f7ff',3);c.setLineDash([])
    frame(b-3,0,'#655997')
    frame(b,0,'#fff')
    frame(b+4,0,'#f7f3ff')
    c.save();c.clip()
    for(let i=0;i<bw;i+=19)for(let j=0;j<bh;j+=19)
      rect(c,mid-bw/2+i,cy-bh/2+j,3,3,1,'#e8e0fb')
    c.restore()
    // A race start stripe along the bottom straight.
    for(let x=0;x<3;x++)for(let y=0;y<4;y++)rect(c,mid-10+x*7,cy+bh/2-b/2-16+y*7,7.2,7.2,0,(x+y)%2?'#50437d':'white')
    for(const side of [-1,1]){
      for(const f of [0,.1]) {
        c.save();c.translate(mid+side*(bw/2-b/2-2),cy+side*(f*bh-16));c.scale(side,side)
        c.beginPath();c.moveTo(-8,-8);c.lineTo(0,-2);c.lineTo(8,-8)
        c.strokeStyle='#8275b2';c.lineWidth=8;c.stroke()
        c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.restore()
      }
    }
    for(let i=0;i<5;i++){
      const {x,y}=this.bay(i),bw=this.spacing-9,bh=this.mobile?45:53
      rect(c,x-bw/2,y-bh/2,bw,bh,13,'#9787ce8c')
      c.setLineDash([7,5]);c.lineCap='round'
      rect(c,x-bw/2,y-bh/2,bw,bh,13,'','white',3);c.setLineDash([])
    }
    const left=mid-2*this.pitch,roadY=this.fy-this.carW*.49
    rect(c,left-10,roadY,4*this.pitch+20,h-roadY+30,25,'#bcafea','#fff',5)
    for(let i=0;i<4;i++){
      const x=left+i*this.pitch
      rect(c,x+3,roadY+6,this.pitch-6,h-roadY+20,17,'#a698db')
      for(let j=0;j<7;j++)for(let k=0;k<2;k++)
        rect(c,x+this.pitch*(.15+j*.1),roadY+5+k*6,this.pitch*.1,6,1,(j+k)%2?'#f9f5ff':'#8979bc')
      if(i){
        c.setLineDash([13,12])
        c.beginPath();c.moveTo(x,roadY+26);c.lineTo(x,h)
        c.lineWidth=3;c.strokeStyle='#fff';c.stroke();c.setLineDash([])
      }
    }
  }
  private rebuild(){
    const sim=this.sim,{width,height}=sim.art
    this.cell=Math.min((this.bw-108)/width,(this.bh-(this.mobile?104:112))/height)
    const span=Math.ceil((Math.max(width,height)+3)*this.cell*this.scale)
    if(this.sprite.width!==span||this.sprite.height!==span){
      this.sprite.width=this.sprite.height=span
    }
    const c=this.sprite.getContext('2d')!
    c.resetTransform()
    c.clearRect(0,0,span,span)
    c.translate(span/2,span/2);c.scale(this.scale,this.scale)
    pixels(c,sim.art,this.cell,sim.gone)
    this.score=sim.state.score
    const pct=Math.floor(100*this.score/sim.state.total)
    el('level').textContent='LEVEL '+sim.state.level
    el('percent').textContent=pct+'%'
    const bar=el('fill')
    bar.style.transitionDuration=pct===0?'0s':'.1s'
    bar.style.width=pct+'%'
  }
  private point(cell:number){
    const {cells,width,height}=this.sim.art
    const p=cells[cell]
    return {x:this.mid+(p.x+.5-width/2)*this.cell,y:this.cy+(p.y+.5-height/2)*this.cell}
  }
  private pos(car:Runner,t=this.sim.tickNo){
    const a=this.sim.phase(car,t)*tau
    const rx=this.bw*.5-(this.mobile?20:23),ry=this.bh*.5-(this.mobile?20:23)
    const x=Math.sin(a),y=-Math.cos(a)
    // Superellipse follows the rounded rectangle.
    const d=(Math.abs(x)**6+Math.abs(y)**6)**(-1/6)
    const p=clamp((t-car.start)/entry)
    const from=car.slot>=0?this.bay(car.slot):this.front(car.lane)
    return {x:mix(from.x,this.mid+x*d*rx,p),y:mix(from.y,this.cy+y*d*ry,p)}
  }
  effect(e:Effect){
    if(e.type==='launch'){
      this.rows[e.car.lane]=e.at
      if(this.retry&&e.car.lane!==this.retry.prefix[this.sim.state.moves-1])this.retry=undefined
    }
    if(e.type==='breach')this.shake=4
    if(e.type==='hit')this.shake=e.combo%12?1.25:3.6
    this.effects.push(e)
  }
  private renderEffects(){
    const c=this.c,sim=this.sim,t=sim.tickNo
    const rush=this.effects.length>90
    for(const e of this.effects){
      const age=t-e.at
      if(e.type==='breach'&&age<50){
        const q=age/50
        c.save()
        c.globalAlpha=Math.min(1,(1-q)*2)
        for(let j=0;j<26;j++){
          const a=j*tau/26
          const d=1-(1-q)**3
          spark(c,this.mid+Math.cos(a)*d*this.bw*.41,this.cy+Math.sin(a)*d*this.bh*.42,(j%3?9:14)*(1-q),j%3?'white':'#ffe039')
        }
        label(c,'LAYER CLEAR!',this.mid,this.cy-this.bh*.22-23*q,this.mobile?26:35,'#fff05f')
        c.restore()
      }
      if(e.type==='shoot'&&age<=flight){
        const a=this.pos(e.car,e.at),b=this.point(e.cell)
        const hue=palette[e.car.hue],q=age/flight
        const x=mix(a.x,b.x,q),y=mix(a.y,b.y,q)
        const tail=Math.max(0,q-.13)
        c.beginPath();c.moveTo(mix(a.x,b.x,tail),mix(a.y,b.y,tail));c.lineTo(x,y)
        c.strokeStyle=hue[0];c.lineWidth=5;c.lineCap='round';c.stroke()
        rect(c,x-5,y-5,10,10,5,hue[0],ink,1.6);rect(c,x-3,y-3,4,4,2,'white')
      }
      if(e.type==='hit'&&age<52){
        const {x,y}=this.point(e.cell)
        const hue=sim.art.cells[e.cell].paint
        const q=age/52
        const big=e.combo%12===0
        if(q<.34)spark(c,x,y,(big?40:18)*(1-q*2),'#fff','#ffdc66')
        if(rush&&age>30)continue
        for(let i=0;i<(big?(rush?10:18):(rush?3:5));i++){
          const a=i*2.43+e.cell
          const r=(1-Math.pow(1-q,2))*(24+(i*37+e.cell)%50)*(big?1.85:1)
          const dx=x+Math.cos(a)*r,dy=y+Math.sin(a)*r+60*q*q-28*q
          const s=(1-q)*(big?11:7)
          if(rush){
            c.fillStyle=i%3?hue:'#ffda5c';c.fillRect(dx-s*.5,dy-s*.5,s,s)
            continue
          }
          c.save();c.translate(dx,dy);c.rotate(a+q*5);c.globalAlpha=Math.min(1,1.7-q*1.7)
          rect(c,-s/2,-s/2,s,s,1,i%4?hue:'#fff',i%4?'#38185762':'#ffcb44',1)
          c.restore()
        }
      }
      if((e.type==='finish'||e.type==='park')&&age<25){
        const a=this.pos(e.car,e.at),q=age/25
        if(e.type==='park'){
          const b=this.bay(e.car.slot)
          car(c,mix(a.x,b.x,ease(q)),mix(a.y,b.y,ease(q)),44,e.car.hue,e.car.ammo)
        }else spark(c,a.x,a.y,26*(1-q),'#fff890','white')
      }
    }
    this.effects=this.effects.filter(e=>t-e.at<52)
    for(const a of sim.active){
      if(t<a.start)continue
      const pt=this.pos(a)
      for(let i=6;i>0;i--){
        const p=this.pos(a,Math.max(a.start,t-i*2))
        rect(c,p.x-8+i,p.y-8+i,16-i*2,16-i*2,8,palette[a.hue][0]+'ae')
      }
      car(c,pt.x,pt.y,(this.mobile?44:51)+this.shake*1.5,a.hue,a.ammo)
    }
    for(const e of this.effects)if((e.type==='park'||e.type==='resume')&&t-e.at<48){
      const p=this.bay(e.car.slot),f=(t-e.at)/48
      c.globalAlpha=1-f
      rect(c,p.x-this.spacing/2,p.y-26,this.spacing,52,14,'','#ffb718',4)
      label(c,e.type==='park'?'P':'GO!',p.x,p.y-25-12*f,16,'#fff577')
      c.globalAlpha=1
    }
    for(const a of sim.slots)if(a&&!this.effects.some(e=>e.type==='park'&&e.car.id===a.id&&t-e.at<17)){
      const pt=this.bay(a.slot)
      car(c,pt.x,pt.y,this.spacing*.78,a.hue,a.ammo)
    }
  }
  private pointer(x:number,y:number){
    const c=this.c,t=this.clock
    const f=(Math.sin(t*6)+1)/2
    const r=this.carW*.55+f*5
    c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle='#fff';c.lineWidth=9;c.stroke()
    c.lineWidth=5;c.strokeStyle='#ffca21';c.stroke()
    const dir=x>this.w-70?-1:1
    c.save();c.translate(x+dir*(15+f*9),y+9+f*12);c.scale(dir*this.carW/95,this.carW/95);c.rotate(-.28)
    const hand=new Path2D('M-4 13V-3Q2 -12 8 -3V11Q15 5 19 14Q26 9 29 17Q39 14 39 27L37 38Q34 51 24 53H12Q5 52 0 44L-13 30Q-19 22 -12 20Q-8 18 -4 25Z')
    c.lineJoin='round';c.lineWidth=6;c.strokeStyle=ink;c.stroke(hand);c.fillStyle='#fff';c.fill(hand)
    c.restore()
    c.save()
    c.setLineDash([6,7]);c.lineDashOffset=t*42
    c.beginPath();c.moveTo(x,y-this.carW*.38);c.quadraticCurveTo(x-8,y-87,this.mid-10,this.cy+this.bh/2)
    c.strokeStyle='#ffaf13';c.lineWidth=4;c.stroke();c.restore()
  }
  render(dt:number,tutorial:boolean,wonTime:number){
    const c=this.c,sim=this.sim,s=sim.state
    this.clock+=dt
    if(s.score!==this.score)this.rebuild()
    this.shake=Math.max(0,this.shake-27*dt)
    c.drawImage(this.bg,0,0,this.w,this.h)
    const d=this.sprite.width/this.scale
    c.drawImage(this.sprite,Math.round(this.mid-d/2+this.shake*Math.cos(90*this.clock)),Math.round(this.cy-d/2+this.shake*Math.sin(70*this.clock)),d,d)
    for(let i=0;i<6;i++){
      const x=this.mid+(i%2?1:-1)*(this.bw*.31+(i%3)*6)
      const y=this.cy+(i%3-1)*this.bh*.23
      spark(c,x,y,8+Math.sin(this.clock*3+i)*3,i%2?'#ffcf35':'#b496ff')
    }
    this.guide=tutorial&&s.moves<4&&s.status==='playing'?s.moves+1:0
    const tip=el('tip')
    tip.hidden=!this.guide
    if(this.guide){
      if(this.updateAt!==s.moves||this.goal<0){
        this.goal=sim.priority()[0]
        this.updateAt=s.moves
      }
      const msg=(s.level===2?
        ['Gold arrows fire a full load!','White arrows use some ammo','Five stuck cars end the run','Check the next row, too!']:
        ['Tap a front car!','Cars shoot matching pixels!','Parked cars return on their own','Clear every pixel!'])[s.moves]
      if(this.lastHint!==msg||tip.firstElementChild!.textContent!==msg){tip.firstElementChild!.textContent=msg;this.lastHint=msg}
    }
    const notice=el('notice')
    let info=''
    if(sim.plan&&!this.guide&&s.status==='playing'){
      const {left,parked}=sim.plan
      const jam=parked.length===4
      const next=sim.lanes.map(l=>l.findIndex(a=>!!left[a.hue]))
      if(sim.blocked)info='All bays reserved!'
      else if(!next.includes(0)&&next.some(i=>i>0)){
        const n=Math.min(...next.filter(i=>i>0))
        info=(jam?'Last bay! ':'')+'Find the '+colorNames[sim.lanes[next.indexOf(n)][n].hue]+' car'
      }else if(jam)info='Last bay! Match the edge'
      else if(sim.queued>1)info=sim.queued+' cars on the way!'
      notice.classList.toggle('danger',jam||sim.blocked)
    }
    notice.hidden=!info
    if(info&&notice.textContent!==info)notice.textContent=info
    const chain=el('chain')
    const combo=s.combo>=6?s.combo:0
    // Keep the lower straight visible when a car crosses the combo banner.
    if(this.narrow){
      const crossing=sim.active.some(a=>sim.tickNo>=a.start&&sim.tickNo-a.start<entry)||this.effects.some(e=>e.type==='park'&&sim.tickNo-e.at<25)
      chain.style.opacity=crossing?'.16':'1'
    }
    chain.hidden=!combo||!!(this.narrow&&(this.guide||info))||s.status!=='playing'
    if(combo&&combo!==this.lastCombo){
      chain.textContent=combo+'× COMBO!'
      chain.style.color=combo%24<4?'#ff9ec9':'#ffed63'
      this.lastCombo=combo
    }
    if(!sim.plan&&!this.guide&&s.status==='playing'&&!s.combo&&!sim.active.length){
      for(const i of sim.priority()){
        const {x,y}=this.front(i)
        const dy=y-this.carW*.46-1.6*Math.sin(this.clock*5)
        c.beginPath();c.moveTo(x-8,dy+3);c.lineTo(x,dy-3);c.lineTo(x+8,dy+3)
        c.lineWidth=7;c.strokeStyle=ink;c.stroke();c.strokeStyle='#fff351';c.lineWidth=3;c.stroke()
      }
    }
    if(this.guide) {
      const p=this.front(this.goal)
      const glow=c.createRadialGradient(p.x,p.y,15,p.x,p.y,85)
      glow.addColorStop(0,'#fffeb4');glow.addColorStop(1,'#fff78000')
      c.fillStyle=glow;c.fillRect(p.x-85,p.y-85,170,170)
    }
    for(let i=0;i<4;i++){
      const {x,y}=this.front(i)
      const advance=this.rows[i]<0?0:1-ease((sim.tickNo-this.rows[i])/26)
      const room=this.h-this.fy-this.carW*.35
      const stride=Math.min(room/2,this.carW*.77)
      for(let j=2;j>=0;j--){
        const a=sim.lanes[i][j]
        if(!a)continue
        const highlight=!j&&this.guide&&i===this.goal
        c.globalAlpha=j?.77:1
        const size=this.carW*(j?.91:i===this.pressed?.91:highlight?1+.055*Math.sin(this.clock*6):1)
        if(j===2)c.globalAlpha*=1-advance
        car(c,x,y+(j+advance)*stride,size,a.hue,a.ammo)
        c.globalAlpha=1
        if(!j&&sim.plan&&!sim.blocked){
          const ready=sim.plan.left[a.hue]??0
          if(ready){
            const full=ready>=a.ammo
            c.save()
            c.translate(x,y+advance*stride-size*.365-2*Math.sin(this.clock*5))
            c.lineJoin='round'
            c.beginPath();c.moveTo(-13,-3);c.lineTo(0,-14);c.lineTo(13,-3);c.lineTo(9,1);c.lineTo(0,-5);c.lineTo(-9,1);c.closePath()
            c.lineWidth=4;c.strokeStyle=ink;c.stroke()
            c.fillStyle=full?'#ffdf28':'#fff';c.fill()
            c.restore()
          }
        }
      }
    }
    if(this.guide){
      // A cut-out over the queue keeps the suggested car bright without
      // dimming the illustration or making the other lanes untappable.
      const p=this.front(this.goal)
      const mask=c.createRadialGradient(p.x,p.y,this.carW*.48,p.x,p.y,this.carW*.82)
      mask.addColorStop(0,'#28164e00')
      mask.addColorStop(1,'#28164e39')
      c.beginPath()
      c.roundRect(this.mid-2*this.pitch-10,this.fy-this.carW*.49,this.pitch*4+20,this.h,24)
      c.fillStyle=mask;c.fill()
    }
    this.renderEffects()
    if(this.guide){const p=this.front(this.goal);this.pointer(p.x,p.y)}
    else if(this.retry&&this.retry.move===s.moves+1){
      const p=this.front(this.retry.lane-1)
      this.pointer(p.x,p.y)
    }
    // A score burst in the margin, clear of targets and car numbers.
    const beat=this.effects.find(e=>e.type==='hit'&&(e.combo===8||e.combo%36===0))
    if(beat?.type==='hit'&&s.status==='playing'&&!this.effects.some(e=>e.type==='breach')){
      const f=(sim.tickNo-beat.at)/52
      const right=beat.combo%72===0
      const x=this.narrow?this.mid+(right?1:-1)*this.bw*.26:this.mid-this.bw/2-109
      const y=this.narrow?this.cy-this.bh*.32:this.cy+14
      c.save();c.translate(x,y-26*f);c.rotate(-.15)
      c.globalAlpha=clamp((1-f)*4)
      const k=ease(f*7)*(this.narrow?.65:1)
      c.scale(k,k)
      for(let j=0;j<12;j++)spark(c,Math.sin(j*2.4)*(70+46*f),Math.cos(j*2.4)*(26+56*f),9*(1-f),['#ffee69','#fff','#ff77af'][j%3])
      label(c,beat.combo===8?'NICE!':beat.combo>=180?'EPIC!':right?'WOW!':'SWEET!',0,0,37,beat.combo===8?'#fff355':'#ff93d2')
      c.restore()
    }
    if(s.status==='won'){
      for(let i=0;i<216;i++){
        const a=i*2.4,v=90+(i*43)%490,q=wonTime
        const x=this.mid+Math.cos(a)*v*q,y=this.cy+Math.sin(a)*v*q+300*q*q-165*q
        c.save();c.translate(x,y);c.rotate(a+q*4)
        rect(c,-5,-8,10,16,2,['#fc527f','#7c5efa','#ffca19','#25d9ef','#fff'][i%5]);c.restore()
      }
      if(wonTime<.58)label(c,'PERFECT!',this.mid,this.cy,Math.min(66,this.w/7)*ease(wonTime*7),'#ffe331')
    }
  }
}
