// Each stamp paints individual, destructible cells. Dark and light swatches
// belong to the same car as their base hue. Ink is printed on the outer edge.
export const palette = {
  r: ['#ff3d55','#d71944','#ff7880'],
  p: ['#ff74b7','#ef4594','#ffb2cf'],
  b: ['#22d6f2','#269bee','#93f8ff'],
  y: ['#ffbf26','#f38426','#ffe579'],
  w: ['#fff9e5','#ffdab5','#ffffff'],
  g: ['#65df62','#16b580','#b4fd67'],
  v: ['#aa77ff','#7354e6','#d3aaff'],
  c: ['#b5653d','#81402f','#e8a05a'],
  k: ['#232040','#141128','#45305a'],
} as const
export type Hue = keyof typeof palette
export const colorNames:Record<Hue,string>={
  r:'red',p:'pink',b:'blue',y:'gold',w:'white',g:'green',v:'purple',c:'brown',k:'black'
}
export interface Pixel { x:number; y:number; hue:Hue; paint:string }
export type Artwork = {name:string; cells:Pixel[]; width:number; height:number}

function paint(level:number):Artwork {
  const grid = new Map<number,string>()
  const dot = (x:number,y:number,s:string) => grid.set((y+32)*128+x+32,s)
  function box(x:number,y:number,w:number,h:number,s:string) {
    for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) dot(i,j,s)
  }
  function oval(x:number,y:number,a:number,b:number,s:string) {
    for(let j=-b;j<=b;j++) for(let i=-a;i<=a;i++)
      if ((i/(a+.41))**2+(j/(b+.41))**2<=1) dot(x+i,y+j,s)
  }
  function line(x:number,y:number,X:number,Y:number,s:string,thick=1) {
    const d=Math.max(1,Math.abs(X-x),Math.abs(Y-y))
    for(let i=0;i<=d;i++) box(Math.round(x+(X-x)*i/d),Math.round(y+(Y-y)*i/d),thick,thick,s)
  }
  function rows(x:number,y:number,s:string,...widths:number[]) {
    widths.forEach((w,i)=>box(x-Math.floor(w/2),y+i,w,1,s))
  }
  function star(x:number,y:number,s='Y') {
    box(x-2,y,5,1,s);box(x,y-2,1,5,s);box(x-1,y-1,3,3,s);dot(x,y,'w')
  }
  function eyes(x:number,y:number,d=5,blush='p',wink=false) {
    for(const i of [-1,1]){
      const u=x+i*d
      box(u-1,y+2,3,1,blush)
      if(wink && i===1) {line(u+1,y-1,u,y,'k');line(u,y,u+1,y+1,'k')}
      else {box(u-1,y-1,2,3,'k');dot(u-1,y-1,'W')}
    }
    dot(x-1,y+1,'k');dot(x+1,y+1,'k');dot(x,y+2,'k')
  }
  function shine(x:number,y:number) {
    box(x,y,3,1,'W');box(x-1,y+1,1,2,'W')
  }
  function cherry(x:number,y:number) {
    line(x,y-2,x+2,y-5,'k');dot(x+3,y-5,'k')
    oval(x,y,3,3,'r-');oval(x-1,y-1,2,2,'r');box(x-2,y-2,2,1,'W')
  }
  function berry(x:number,y:number) {
    rows(x,y-2,'r-',5,7,7,7,5,3,1);rows(x-1,y-2,'r',3,5,5,5,3,1)
    dot(x-2,y,'Y');dot(x+1,y,'Y');dot(x,y+2,'Y')
    box(x-1,y-3,3,2,'g');line(x-2,y-2,x+2,y-2,'g-')
  }
  function cone(x:number,y:number) {
    rows(x,y,'y-',19,19,17,17,15,15,13,13,11,11,9,9,7,7,5,5,3)
    for(let j=1;j<16;j++) for(let i=-8+Math.floor(j/2);i<=8-Math.ceil(j/2);i++)
      if ((i+j+12)%5 && (i-j+25)%5) dot(i+x,j+y,'y')
  }
  function catEars(s:string,inset:string) {
    for(const i of [-1,1]){
      line(15+i*9,3,15+i*10,11,s,2)
      for(let j=0;j<9;j++) line(15+i*10,3+j,15+i*(9-j),3+j,s)
      for(let j=0;j<5;j++) line(15+i*9,5+j,15+i*(9-j),5+j,inset)
    }
  }
  let name=''
  switch(level){
    case 1: case 2: {
      name=level===1?'Cherry Chill':'Berry Swirl'
      const glass=level===1?'b':'v'
      rows(15,24,glass+'-',5,5,5,7,13,15,13)
      box(13,24,4,5,glass);box(14,25,1,3,glass.toUpperCase())
      box(10,28,11,1,glass);box(11,28,4,1,'W')
      rows(15,15,glass+'-',23,23,21,21,19,17,15,13,11,7)
      rows(14,16,glass,19,19,17,17,15,13,11,7)
      rows(15,15,'k',23,23);box(5,15,21,1,glass.toUpperCase())
      shine(7,17)
      if(level===1) {
        line(22,10,26,1,'y-',3);line(22,10,26,1,'Y',2)
        for(let i=0;i<3;i++)line(25-i,3+i*2,27-i,4+i*2,'y-')
      } else {
        line(8,11,4,2,'r',3);line(8,11,4,2,'W')
        for(let i=0;i<3;i++)box(5+i,4+i*2,3,1,'r-')
      }
      oval(15,13,11,5,'p-');oval(14,12,10,5,'p')
      for(const [x,y] of [[6,13],[11,14],[19,15],[24,13]]) oval(x,y,2,2,'p')
      if(level===2){oval(10,10,6,5,'y');oval(20,10,6,5,'r');oval(15,10,5,4,'p')}
      rows(15,5,'w-',5,11,13,13,17,17,19,17)
      rows(14,5,'w',5,9,11,11,15,15,17,15)
      for(const [x,y] of [[8,12],[12,11],[17,12],[21,11]]) oval(x,y,1,1,'w')
      box(11,8,2,1,'p');box(17,9,1,2,'y');box(20,10,2,1,'r')
      box(6,13,2,1,'P');dot(11,14,'W');box(22,13,2,1,'P')
      cherry(15,4);eyes(16,19,5,'p',level===2)
      break
    }
    case 3:
      name='Shortcake'
      box(4,12,23,14,'y-');box(4,12,21,13,'Y')
      for(const y of [14,20]) {box(4,y,23,3,'w');box(4,y+1,23,1,'r')}
      oval(15,12,11,4,'w-');oval(15,11,11,4,'w')
      for(let x=5;x<=25;x+=5) oval(x,13,1,2,'w')
      berry(9,8);berry(21,8);berry(15,5);eyes(16,17,6);break
    case 4:
      name='Lucky Paws'
      oval(15,22,9,7,'w-');oval(15,22,8,6,'w');catEars('w','p')
      oval(15,12,10,7,'w');oval(11,7,3,2,'y');box(8,18,15,2,'r');oval(15,20,2,2,'y')
      eyes(15,12,5,'p',true)
      for(const x of [4,23]){box(x,13,4,1,'k');box(x,15,4,1,'k')}
      oval(21,24,5,5,'y-');oval(21,23,4,4,'y');box(20,22,3,3,'Y')
      box(2,12,5,13,'w-');oval(4,10,3,4,'w');oval(4,11,1,1,'p');box(2,15,5,2,'r');break
    case 5:
      name='Double Deluxe'
      oval(15,22,12,4,'y-');box(3,21,25,3,'y')
      for(const y of [18,12]){
        box(3,y,25,4,'c-');box(4,y,23,2,'c')
        for(let i=3;i<28;i+=4)oval(i,y-1,2,1,'g')
        box(2,y-3,27,2,'Y');line(7,y-2,10,y,'y');line(10,y,13,y-2,'y')
      }
      box(3,12,25,2,'r');oval(15,9,12,6,'y-');oval(14,8,11,5,'y')
      box(3,9,25,2,'y');for(const x of [8,12,16,20,23]) box(x,x%3+5,2,1,'w')
      eyes(16,9,6,'r');break
    case 6:
      name='Bubble Tea'
      line(16,12,22,0,'v-',3);rows(15,9,'c',21,21,21,21,19,19,19,19,19,19,19,17,17,17,17,17,17,15,15,15)
      box(8,10,14,18,'w-');oval(15,9,11,3,'v');oval(15,8,10,2,'V')
      for(let j=0;j<2;j++)for(let i=0;i<4;i++)oval(9+i*4+j,23+j*3,1,1,'k')
      box(7,13,1,8,'W');eyes(16,16);break
    case 7:
      name='Shiba Smile'
      catEars('y','r');oval(15,16,12,10,'y-');oval(15,15,12,9,'y')
      oval(15,21,10,5,'w');oval(15,17,5,4,'w')
      box(8,10,4,2,'w');box(19,10,4,2,'w');eyes(16,14,6)
      rows(15,16,'k',5,3,1);box(14,20,3,4,'r');box(14,20,3,2,'p');break
    case 8:
      name='Melon Pop'
      oval(15,16,13,11,'g-');oval(15,15,12,10,'g');oval(15,14,11,9,'w');oval(15,13,10,8,'r')
      for(let y=0;y<15;y++)for(let x=0;x<30;x++) if(y<12-Math.abs(x-15)*.45)grid.delete((y+32)*128+x+32)
      for(let i=0;i<10;i++)box(6+i,9-i,19-i*2,1,'r');box(10,10,11,2,'r')
      for(const x of [10,15,20]) box(x,Math.abs(x-15)+4,1,2,'k')
      eyes(16,15,6,'p',true);break
    case 9: case 21:
      name=level===9?'Sprinkle Ring':'Donut Planet'
      if(level===21) {line(0,22,30,8,'v',3);star(3,6);star(28,25)}
      oval(15,16,12,11,'y-');oval(15,15,12,10,'y');oval(15,14,12,10,'p-');oval(15,13,11,9,'p')
      oval(15,14,4,4,'y-');oval(15,13,4,3,'k')
      for(let j=-2;j<=2;j++) for(let i=-3;i<=3;i++) if(i*i+j*j<10)grid.delete((j+45)*128+i+47)
      for(let i=0;i<16;i++) {const a=i*.393;line(Math.round(15+8*Math.sin(a)),Math.round(13+7*Math.cos(a)),Math.round(15+9*Math.sin(a)),Math.round(13+8*Math.cos(a)),['w','b','Y',level===21?'p':'r'][i%4])}
      if(level===21){line(1,23,30,10,'v',2);line(2,23,31,10,'V')}
      else eyes(16,19,6,'r');break
    case 10:
      name='Dino Dash'
      oval(13,21,9,7,'g-');line(2,17,10,23,'g',4);oval(15,22,6,6,'Y')
      for(let j=0;j<4;j++) oval(9-j,5+j*4,2,2,'r')
      oval(17,11,10,9,'g');oval(22,15,7,4,'g');oval(15,9,7,6,'G')
      box(15,8,3,4,'k');dot(15,8,'W');dot(26,13,'k');box(12,13,4,1,'p')
      box(20,17,9,1,'k');dot(23,18,'w');dot(26,18,'w')
      box(7,25,5,5,'g');box(18,25,5,5,'g');break
    case 11:
      name='Rocket Rush'
      for(let j=0;j<3;j++) rows(15+4*(j-1),21,'y',5,5,5,3,3,3,1,1,1,1)
      oval(15,20,12,6,'r-');oval(15,19,12,5,'r')
      oval(15,14,8,12,'w-');oval(14,14,7,11,'w')
      rows(15,0,'r',1,3,5,7,9,11,13,13)
      oval(15,13,5,5,'k');oval(15,13,4,4,'b-');oval(14,12,3,3,'b');shine(13,10)
      box(9,22,13,2,'r');star(3,7);break
    case 12:
      name='Panda Roll'
      for(const x of [7,23])oval(x,7,5,5,'k')
      oval(15,16,13,11,'w-');oval(15,15,13,10,'w')
      for(const x of [9,21]){oval(x,14,4,4,'k');oval(x,14,2,2,'k-');box(x-1,12,2,2,'W');box(x-2,18,5,2,'p')}
      rows(15,16,'k',3,1);box(13,19,5,1,'k');box(14,20,3,2,'r')
      line(21,26,30,13,'g-',2);oval(24,19,3,1,'g');oval(29,20,1,3,'G');break
    case 13:
      name='Pizza Party'
      rows(15,7,'y-',27,27,25,25,23,23,21,21,19,19,17,17,15,15,13,13,11,11,9,9,7,7,5,5,3)
      for(let j=0;j<21;j++)box(4+Math.floor(j/2),8+j,23-2*Math.floor(j/2),1,'Y')
      oval(15,6,13,3,'c');box(3,4,25,3,'y');box(7,4,14,1,'Y')
      for(const [x,y] of [[9,11],[20,12],[14,20]]){oval(x,y,3,3,'r-');oval(x-1,y-1,2,2,'r')}
      for(const x of [6,13,22])line(x,9,x+2,11,'g',2)
      box(10,19,2,7,'y');eyes(16,15,5,'r');break
    case 14:
      name='Sea Jelly'
      for(let i=0;i<6;i++) for(let y=15;y<27+i%2*3;y++)box(4+i*4+Math.round(1.5*Math.sin(y*.6)),y,3,1,['p','v','b'][i%3])
      oval(15,13,12,10,'v-');oval(15,12,12,10,'v');oval(13,9,8,6,'V')
      for(let i=5;i<=25;i+=5)oval(i,17,3,2,'v')
      shine(8,6);eyes(16,12);star(26,5);break
    case 15:
      name='Arcade Ghost'
      oval(15,13,11,11,'b-');oval(14,12,10,10,'b')
      box(4,13,23,11,'b');for(let i=6;i<26;i+=6)oval(i,23,2,3,'b')
      for(const x of [10,20]){oval(x,12,3,4,'w');box(x,11,3,4,'v-');dot(x,11,'W')}
      shine(8,6);box(6,17,4,2,'p');box(21,17,4,2,'p');rows(15,17,'k',3,5,5,3);star(27,4);break
    case 16:
      name='Gummy Bear'
      for(const x of [7,23]){oval(x,5,4,4,'r-');oval(x,5,3,3,'p')}
      oval(15,21,9,7,'r');oval(15,22,5,5,'p')
      for(const x of [6,24]){oval(x,19,3,4,'r-');oval(x,25,4,4,'r');shine(x-1,23)}
      oval(15,11,11,8,'r-');oval(15,10,10,8,'r');oval(15,13,5,3,'w');eyes(16,10,5,'p')
      rows(15,11,'k',3,1);shine(10,5);break
    case 17:
      name='Blue Lagoon'
      rows(5,9,'y',3,5,5,7,7,9,9,9,7,7,7,5,5,3)
      oval(16,15,11,10,'b-');oval(16,15,11,9,'b');oval(18,18,8,6,'B')
      for(const x of [11,18]){box(x,7,3,17,'y');box(x,7,1,17,'Y')}
      oval(22,13,3,3,'w');oval(23,13,2,2,'k');dot(23,12,'W')
      box(25,17,3,1,'r');oval(12,18,4,2,'b-');oval(27,5,2,2,'B');dot(27,4,'w');break
    case 18:
      name='Sweet Bunny'
      for(const x of [9,21]){oval(x,8,4,8,'w');oval(x,8,2,6,'p')}
      oval(15,19,12,10,'w-');oval(14,18,11,10,'w');eyes(16,17,6,'p')
      box(14,18,3,1,'r');line(19,28,27,21,'y-',3);line(19,28,26,21,'y',2)
      line(27,21,28,17,'g',2);line(27,21,31,19,'g',2);break
    case 19:
      name='Game Pad'
      for(const x of [6,24])oval(x,17,6,10,'v-')
      box(4,6,23,16,'v-');box(4,5,23,16,'v')
      for(const x of [6,24])oval(x,15,6,10,'v')
      box(3,12,9,3,'k');box(6,9,3,9,'k');box(4,12,7,1,'k+')
      oval(25,11,2,2,'r');oval(20,15,2,2,'y');dot(25,10,'w');dot(20,14,'w')
      box(12,18,3,2,'b');box(16,18,3,2,'b');box(10,6,11,1,'V');break
    case 20:
      name='Peachy Puff'
      line(15,8,17,1,'g-',2);oval(10,5,6,3,'g');oval(22,4,5,3,'g-')
      oval(15,18,11,11,'p-');oval(9,16,7,9,'p');oval(20,16,8,9,'p')
      rows(15,17,'p',21,21,21,19,19,17,15,13,11,9,7,5)
      line(15,9,17,12,'p-');shine(7,11);eyes(16,17,6,'r',true);star(28,7);break
    case 22:
      name='Star Pilot'
      oval(15,15,12,12,'w-');oval(15,14,12,12,'w')
      box(1,11,29,8,'r');oval(15,14,11,9,'k');oval(15,14,10,8,'v-');oval(15,12,9,6,'v')
      star(11,11);shine(18,9);box(9,24,13,4,'r');box(12,25,7,3,'b');star(28,4);break
    case 23:
      name='Tiger Cub'
      for(const x of [6,24]){oval(x,7,5,5,'y-');oval(x,7,3,3,'p')}
      oval(15,16,13,11,'y')
      for(const x of [10,15,20])rows(x,6,'k',3,3,3,1,1)
      for(const x of [2,24])for(const y of [13,18])box(x,y,5,2,'k')
      oval(15,21,9,5,'w');eyes(16,15,6);rows(15,18,'k',5,3,1)
      box(13,21,5,2,'k');box(14,22,3,2,'r');break
    case 24:
      name='Frosty Pop'
      box(13,20,5,12,'y-');box(14,22,3,9,'y')
      oval(15,10,10,10,'b');box(5,9,21,16,'b-');box(5,8,19,16,'b')
      for(const [y,s] of [[7,'w'],[12,'p'],[17,'v']] as const)for(let x=5;x<=25;x++)box(x,y+Math.round(Math.sin(x*.6)),1,5,s)
      for(const x of [8,20])box(x,18,2,6,'v')
      shine(10,4);eyes(16,12);star(28,5,'V');break
    case 25:
      name='Love Letter'
      box(2,9,27,18,'v-');box(2,9,27,16,'w')
      for(let i=0;i<12;i++) box(i+2,10+i,27-i*2,1,'w-')
      line(2,9,14,20,'v');line(16,20,28,9,'v');line(2,25,11,17,'v');line(19,17,28,25,'v')
      oval(11,11,5,5,'r');oval(19,11,5,5,'r');rows(15,12,'r',19,17,15,13,11,9,7,5,3,1)
      shine(9,8);star(26,5);star(4,5);break
    case 26:
      name='Penguin Ice'
      oval(15,15,11,13,'k')
      for(const x of [9,21]){oval(x,27,4,2,'y');oval(x,12,4,5,'w')}
      oval(15,19,9,7,'w');eyes(16,12,6);rows(15,13,'y',3,7,5,3)
      box(4,18,23,3,'r');box(20,19,4,8,'r');box(20,24,4,1,'p')
      box(3,9,2,7,'b');box(25,9,2,7,'b');break
    case 27:
      name='Golden Crown'
      rows(15,13,'y-',27,27,27,25,25,25,25,23,23,23,23,23,23,23)
      for(const x of [3,15,27]){
        for(let j=0;j<13;j++)box(Math.max(2,x-j),5+j,Math.min(28,x+j)-Math.max(2,x-j)+1,1,'y')
        oval(x,5,2,2,'Y');dot(x,4,'W')
      }
      box(4,19,23,6,'y');box(5,23,21,2,'Y')
      for(const x of [8,22])oval(x,17,2,3,'b')
      rows(15,11,'r-',1,3,5,7,9,7,5,3,1);rows(15,12,'r',1,3,5,5,3);dot(14,14,'w');break
    case 28:
      name='Matcha Frog'
      for(const x of [7,23]){oval(x,8,6,6,'g-');oval(x,8,5,5,'g')}
      oval(15,17,13,10,'g-');oval(15,16,13,9,'g');oval(15,21,10,6,'G')
      for(const x of [7,23]){oval(x,9,4,4,'w');oval(x,9,3,3,'k');box(x-1,7,2,2,'W');box(x-2,14,5,2,'p')}
      rows(15,16,'k',13,11,9,7,5,3);rows(15,18,'r',7,7,5,3)
      star(15,4);break
    case 29:
      name='Night Owl'
      catEars('v','p');oval(15,16,12,12,'v-');oval(15,19,9,9,'V')
      for(const x of [9,21]){oval(x,13,6,6,'w');oval(x,13,4,4,'k');box(x-1,10,2,2,'W');oval(x,27,3,1,'y')}
      rows(15,15,'y',5,3,1);for(const x of [10,15,20])rows(x,21,'p',3,1)
      star(28,5);break
    case 30:
      name='Rainbow Wish'
      oval(13,17,11,12,'v-')
      for(const [j,s] of ['p','y','b','v','p'].entries())oval(10-j,9+j*4,6,4,s)
      rows(16,8,'w-',9,11,13,15,17,17,17,17,17,17,17,17,17,15,15,15,13,13,13,13,13,13)
      oval(18,15,9,8,'w');box(12,16,10,13,'w');oval(25,20,6,5,'w')
      oval(27,21,4,3,'p');dot(28,20,'k')
      rows(23,0,'y',1,1,3,3,3,5,5,5,7,7);box(22,5,3,1,'W')
      rows(13,3,'w',1,3,5,5,7,7,7,7);box(12,6,2,4,'p')
      oval(17,10,5,2,'b');oval(19,9,5,2,'p')
      box(19,14,3,4,'k');box(18,13,4,1,'k');dot(19,14,'W');box(16,18,4,2,'p')
      star(7,14);break
    default: throw Error('Unknown picture')
  }
  // Omit repeated scanlines on the largest sprites to keep the silhouettes compact.
  const trims:Record<number,[number[],number[]]>={
    4:[[24],[]],5:[[22],[]],12:[[22,23],[16]],14:[[6],[]],
    16:[[7,17,22,25],[15]],18:[[4,6,14,22],[]],19:[[7,20],[]],
    20:[[15,23],[10,20]],22:[[18],[]],23:[[11,22],[]],
    28:[[12,23],[14]],29:[[24],[]],30:[[11,24,26],[10]],
  }
  const [ys,xs]=trims[level]??[[],[]]
  const cells:Pixel[]=[]
  for(const [id,s] of grid) {
    const x=id%128-32,y=Math.floor(id/128)-32
    if(xs.includes(x)||ys.includes(y)) continue
    const key=s[0].toLowerCase() as Hue
    const shade=s.endsWith('-')?1:s===key?0:2
    cells.push({x:x-xs.filter(i=>i<x).length,y:y-ys.filter(i=>i<y).length,hue:key,paint:palette[key][shade]})
  }
  const minX=Math.min(...cells.map(c=>c.x)),minY=Math.min(...cells.map(c=>c.y))
  for(const c of cells){ c.x-=minX;c.y-=minY }
  return {name,cells,width:1+Math.max(...cells.map(c=>c.x)),height:1+Math.max(...cells.map(c=>c.y))}
}
const gallery=new Map<number,Artwork>()
export function picture(level:number) {
  if(!gallery.has(level))gallery.set(level,paint(level))
  return gallery.get(level)!
}
