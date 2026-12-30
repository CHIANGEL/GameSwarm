import {palette,type Hue,type Artwork} from '../core/art'
export type Ctx=CanvasRenderingContext2D
export const ink='#302455'
export function rect(c:Ctx,x:number,y:number,w:number,h:number,r:number,color:string,stroke='',weight=1){
  c.beginPath();c.roundRect(x,y,w,h,r)
  if(color){c.fillStyle=color;c.fill()}
  if(stroke){c.lineWidth=weight;c.strokeStyle=stroke;c.stroke()}
}
export function label(c:Ctx,text:string,x:number,y:number,size:number,color='#fff',edge=ink,weight=size*.16){
  c.font=size+'px "Lilita One",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.strokeText(text,x,y)}
  c.fillStyle=color;c.fillText(text,x,y)
}
export function spark(c:Ctx,x:number,y:number,s:number,color:string,stroke=''){
  c.save();c.translate(x,y);c.scale(s,s)
  c.beginPath();c.moveTo(0,-1)
  for(let i=0;i<4;i++){c.quadraticCurveTo(.13,-.13,1,0);c.rotate(Math.PI/2)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=.25;c.stroke()}
  c.fillStyle=color;c.fill();c.restore()
}
// Reuse the body across the grid, track, help cards and parking bays.
const bodies=new Map<Hue,HTMLCanvasElement>()
function body(hue:Hue){
  const cached=bodies.get(hue)
  if(cached)return cached
  const cv=document.createElement('canvas')
  cv.width=208;cv.height=160
  const c=cv.getContext('2d')!
  c.translate(104,80);c.scale(2,2)
  c.lineJoin='round';c.lineCap='round'
  const [main,shade,high]=palette[hue]
  const edge='#271e46'
  rect(c,-44,-21,88,59,15,'#35205a35')
  for(const i of [-1,1]){
    rect(c,i*38-8,-18,16,48,6,'#1f1b36',edge,3)
    rect(c,i*38-6,12,12,11,4,'#4b4166')
    rect(c,i*43-6,-11,12,10,4,main,edge,3)
  }
  rect(c,-36,-33,72,60,18,shade,edge,4)
  rect(c,-34,-31,68,48,17,main)
  rect(c,-25,-29,50,22,11,high)
  rect(c,-17,-29,17,3,2,'#ffffffbc')
  rect(c,-42,-13,84,43,12,shade,edge,4)
  rect(c,-40,-13,80,35,10,main)
  const glass=new Path2D('M-31,-6 L-26,-20 Q-25,-24 -18,-24 L18,-24 Q25,-24 26,-20 L31,-6 Z')
  c.fillStyle='#352954';c.fill(glass)
  c.save();c.clip(glass)
  c.fillStyle='#6b6b9c';c.fillRect(-30,-21,60,13)
  c.transform(1,0,-.65,1,0,0)
  c.fillStyle='#bcbaf6';c.fillRect(-30,-21,9,13);c.fillRect(-17,-21,4,13)
  c.restore()
  rect(c,-32,-6,64,25,10,main)
  if(hue==='w'){rect(c,-23,-5,46,24,9,'#ffddb5')}
  for(const i of [-1,1]){
    rect(c,i*32-6,7,12,9,4,'#fffbd7',edge,2)
    rect(c,i*31-5,20,10,3,1,high)
    rect(c,i*33-4,-4,8,3,2,high)
  }
  rect(c,-14,22,28,5,2,'#261e43')
  bodies.set(hue,cv)
  return cv
}
export function car(c:Ctx,x:number,y:number,w:number,hue:Hue,ammo:number,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(w/100,w/100)
  c.drawImage(body(hue),-52,-40,104,80)
  if(ammo>0)label(c,String(ammo),0,1,ammo>99?29:37,'white','#271e46',5.5)
  c.restore()
}
// Keep a raster cache of the still cells. A jagged ink contour follows
// the current silhouette as the candy shell erodes.
export function pixels(c:Ctx,art:Artwork,size:number,gone?:Uint8Array){
  const {cells,width,height}=art
  c.save();c.translate(-width*size/2,-height*size/2)
  const border=size*.67
  c.fillStyle='#17152b'
  for(let i=0;i<cells.length;i++){
    if(gone?.[i]===2)continue
    const {x,y}=cells[i]
    c.fillRect(x*size-border,y*size-border,size+border*2,size+border*2)
  }
  for(let i=0;i<cells.length;i++){
    if(gone?.[i]===2)continue
    const a=cells[i],x=a.x*size,y=a.y*size
    c.fillStyle=a.paint;c.fillRect(x-.15,y-.15,size+.3,size+.3)
    c.fillStyle='#39144824';c.fillRect(x,y+.82*size,size,.18*size)
    c.fillRect(x+.89*size,y,.11*size,size)
    c.fillStyle='#ffffff48';c.fillRect(x+.07*size,y+.03*size,.81*size,.12*size)
    c.fillStyle='#ffffff61';c.fillRect(x+.07*size,y+.15*size,.2*size,.15*size)
  }
  c.restore()
}
export function diagrams(){
  document.querySelectorAll<HTMLCanvasElement>('article canvas').forEach((el,i)=>{
    const c=el.getContext('2d')!
    c.scale(2,2)
    if(!i){
      car(c,58,64,59,'v',16);car(c,58,32,67,'p',24)
      spark(c,25,13,10,'#ffd94b',ink)
      rect(c,73,42,13,29,7,'#fff',ink,3);rect(c,68,60,39,24,10,'#fff',ink,3)
    }else if(i===1){
      for(let x=0;x<4;x++)for(let y=0;y<3;y++)if(x!==0||y!==2)
        rect(c,44+x*16,5+y*16,16,16,2,y===0?'#ffcc36':'#ff62a8',ink,2)
      car(c,32,70,53,'p',14)
      spark(c,51,45,13,'#fff680',ink)
      rect(c,37,52,7,7,4,'#ff65b6',ink,2)
    }else{
      c.setLineDash([4,4])
      for(let j=0;j<2;j++)rect(c,5+58*j,47,52,40,8,'','#8879bb',2)
      c.setLineDash([])
      car(c,31,66,44,'y',9);car(c,85,20,48,'b',13)
      c.fillStyle=ink;c.fill(new Path2D("M75 59L85 47L95 59H89V78H81V59Z"))
    }
  })
}
export function postcard(canvas:HTMLCanvasElement,level:number,art:Artwork,peak:number,seconds:number,best:number){
  const c=canvas.getContext('2d')!
  c.save();c.scale(3,3)
  const bg=c.createLinearGradient(0,0,320,300);bg.addColorStop(0,'#d4faff');bg.addColorStop(1,'#e0c3ff')
  c.fillStyle=bg;c.fillRect(0,0,320,300)
  for(let i=0;i<18;i++){
    const x=(i*31)%90
    spark(c,i%2?x:320-x,(i*53)%190,5+i%5,i%3?'white':'#ffef57')
  }
  label(c,level===30?'ALL 30 CLEARED!':'LEVEL '+level+' CLEAR!',160,26,29,'#ffe04a')
  c.save();c.translate(160,117);pixels(c,art,134/Math.max(art.width,art.height));c.restore()
  label(c,art.name,160,200,20)
  c.save();c.translate(256,105);c.rotate(.1)
  rect(c,-32,-21,64,42,12,'#ffed69',ink,2)
  label(c,best===seconds?'NEW BEST':'BEST',0,-9,11,ink,'')
  label(c,best.toFixed(1)+'s',0,7,17,ink,'')
  c.restore()
  rect(c,12,218,296,53,15,ink)
  for(const [i,stat] of [String(art.cells.length),peak+'×',seconds.toFixed(1)+'s'].entries()){
    label(c,stat,63+i*97,237,25,i===2?'#ffee4b':'white','')
    label(c,['PIXELS','BEST COMBO','TIME'][i],63+i*97,258,12,'#d3ccff','')
  }
  label(c,'PIXEL CAR PEEL!   •   Beat my '+seconds.toFixed(1)+'s!',160,286,16,ink,'')
  c.restore()
}
