import sharp from 'sharp'

// Piešiama mažoje pikselių gardelėje. Naršyklė didina nekeisdama pikselių kraštų.
const dir='src/ui/art/'
let w,h,pixels
function canvas(width,height){w=width;h=height;pixels=Buffer.alloc(w*h*4)}
function save(name){return sharp(pixels,{raw:{width:w,height:h,channels:4}}).png().toFile(dir+name+'.png')}
function dot(x,y,c) {
  x=Math.round(x);y=Math.round(y)
  if(x>=0&&x<w&&y>=0&&y<h)pixels.writeUInt32BE((parseInt(c,16)*256+255)>>>0,(x+y*w)*4)
}
function rect(x,y,r,b,c) {for(let j=y;j<y+b;j++)for(let i=x;i<x+r;i++)dot(i,j,c)}
function line(x1,y1,x2,y2,c,t=1) {
  const d=Math.max(1,Math.abs(x1-x2),Math.abs(y1-y2))
  for(let i=0;i<=d;i++)rect(x1+(x2-x1)*i/d,y1+(y2-y1)*i/d,t,t,c)
}
function disk(x,y,r,c) {
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(i*i+j*j<=r*r)dot(x+i,y+j,c)
}
function tri(x,y,a,b,c) {
  for(let j=0;j<=b;j++){const pad=Math.round(a*j/b);rect(x-pad,y+j,pad*2+1,1,c)}
}
let seed=1126
function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
const ink='0a144a',dark='11227a',ice='7cbbff',blue='295ed3',snow='efffff',gold='ffbe42',warm='fff28f',pink='ff5b93'
canvas(640,214)
for(let i=0;i<640;i++) {
 const y=124+Math.round(11*Math.cos(i/37)+7*Math.cos(i/14))+random(4)
 rect(i,y,1,100,'5489fc')
}
for(let i=0;i<640;i+=6+random(7)){
 const y=114+random(32),a=6+random(15)
 rect(i,y,a,66,'3a69db');rect(i,y,a,1,ice)
 for(let xi=i+2;xi<i+a-1;xi+=3)for(let yi=y+3;yi<156;yi+=5)if(random(2))rect(xi,yi,1,2,random(2)?ice:gold)
}
function tower(x,y){
 line(x,y,x,164,dark,2)
 rect(x-1,y+39,4,91,'224cb7')
 tri(x,y+64,8,90,dark)
 line(x-1,y+67,x-5,145,'628aed',2)
 for(let i=0;i<3;i++){rect(x,y+5+i*8,2,4,'ff789b');rect(x,y+9+i*8,2,4,snow)}
 disk(x+.5,y,1,'ff6390')
 for(const [dy,b,c] of [[43,5,blue],[45,9,ice],[46,13,dark],[48,15,ink],[49,16,ice],[50,15,'295ea5'],[53,14,dark],[54,13,ink],[55,10,blue],[57,8,dark],[59,6,ink]]){
   rect(x-b,y+dy,b*2+2,3,c)
 }
 for(let i=-14;i<=14;i+=3)rect(x+i,y+50,2,2,i%2?warm:gold)
 for(let j=0;j<7;j++){
   const k=3+j*3
   line(x-k,y+68+9*j,x-1,y+68+9*j+2,'55f7db')
   line(x+1,y+68+9*j+2,x+k,y+68+9*j,'42c2db')
   dot(x-k,y+68+9*j,warm);dot(x+k,y+68+9*j,warm)
 }
}
tower(79,35)
function office(x,y,a,b,c){
  rect(x,y,a,b,dark);rect(x+1,y+1,a-2,b,c);rect(x+a-6,y+1,5,b,'17358e')
  for(let j=y+4;j<y+b-1;j+=4){
    rect(x+1,j+1,a-2,1,dark)
    for(let i=x+2;i<x+a-6;i+=3)if(random(4)!==0)rect(i,j-1,2,2,random(5)?ice:gold)
  }
  rect(x,y,a,1,'5fe1ff')
}
office(109,115,24,46,blue);office(135,99,15,67,'317ada');office(34,126,24,47,'1f40aa')
office(449,105,24,54,blue);office(424,114,21,59,'4762ce')
function gediminas(x,y){
 for(let i=-76;i<=76;i++){
  const t=Math.floor(i*i/134)+random(3)
  rect(x+i,y+34+t,1,60,'224497');rect(x+i,y+33+t,1,2,ice)
 }
 rect(x-15,y,32,37,'672e5f');rect(x-9,y,18,37,'c75452');rect(x-13,y,5,35,'eb7756')
 for(let j=y+6;j<y+35;j+=10) {
  rect(x-15,j-3,32,1,'91385c')
  for(let i=-11;i<14;i+=7){rect(x+i,j,3,6,ink);rect(x+i+1,j+1,1,4,random(3)?warm:pink)}
 }
 rect(x-16,y-2,34,4,'b9424b');rect(x-17,y-3,36,2,snow)
 rect(x-1,y-22,1,19,ink)
 for(let i=0;i<17;i++)for(let j=0;j<9;j++)dot(x+i,y+j-22+Math.round(Math.sin(i/3)),[gold,'00c16c','ff3951'][Math.floor(j/3)])
}
gediminas(548,70)
function church(x,y){
 rect(x,y,66,21,'3555ba');tri(x+32,y-17,35,17,'162e83');tri(x+32,y-14,32,13,'8bbaff')
 for(let i=x+2;i<=x+64;i+=8){rect(i,y,4,19,'dbeaff');rect(i-1,y,6,2,snow)}
 line(x-3,y,x+32,y-17,snow,2);line(x+32,y-17,x+67,y,snow,2);rect(x-3,y-1,72,2,snow)
 for(let i=0;i<3;i++){rect(x+i*31,y-(i===1?24:9),2,8,ice);dot(x+i*31,y-(i===1?24:9),snow)}
 const a=x-17
 rect(a-7,y-29,14,52,'a0b6f5');rect(a+1,y-29,6,52,'5f83dc')
 tri(a,y-49,7,21,dark);rect(a,y-58,1,14,ice);rect(a-2,y-55,5,1,snow)
 for(let b=0;b<3;b++){rect(a-8,y-28+12*b,16,2,snow);rect(a-4,y-24+12*b,3,6,dark);rect(a+2,y-24+12*b,3,6,ink)}
 disk(a,y-9,5,ink);disk(a,y-9,4,warm);line(a,y-9,a+1,y-11,ink);line(a,y-9,a-2,y-10,ink)
}
church(491,137)
for(let i=0;i<646;i+=16+random(16)){
 const y=145+random(22),a=13+random(14)
 rect(i,y,a,48,[dark,'263c9d','4b3b91','233282'][random(4)])
 tri(i+Math.floor(a/2),y-13,Math.floor(a/2)+3,13,ink)
 line(i-2,y-1,i+Math.floor(a/2),y-15,snow,2)
 line(i+Math.floor(a/2),y-15,i+a+1,y-1,ice,2)
 rect(i+2,y-11,3,7,dark)
 for(let j=0;j<4;j++)for(let k=3;k<a-2;k+=6)if(random(4)) {
   rect(i+k,y+3+j*9,3,5,random(3)?gold:ice);dot(i+k,y+3+j*9,warm);rect(i+k,y+5+j*9,3,1,'bc644a')
 }
}
for(let x=0;x<w;x++){
 const y=173+Math.round(Math.cos(x/53)*5+Math.cos(x/19)*1.5)
 rect(x,y,1,h-y,'699eea');rect(x,y,1,3,'b8daff')
}
function pine(x,y,n,lights){
  rect(x-2,y-n,5,n,ink)
  for(let j=0;j<5;j++){
    const a=Math.round((.1+.05*j)*n),b=Math.round(.32*n),ty=Math.round(y-n+j*.156*n)
    tri(x,ty,a,b,ink);tri(x,ty,a-2,b-4,'124c74')
    for(let k=-a;k<=a;k++){
      const sy=ty+b-Math.round(Math.abs(k)*.25)-Math.round(a*.15*Math.cos(k*.6))
      if(Math.abs(k)<a*.92) rect(x+k,sy-7,1,4,ice)
      if(Math.abs(k)<a*.84) rect(x+k,sy-8,1,3,k<0?snow:'badfff')
    }
    if(lights)for(let k=-a*.55;k<a*.62;k+=5){
      const ly=ty+b-2-.23*Math.abs(k)
      disk(x+k,ly,1,[gold,pink,'53f7fc','bbff61'][random(4)]);dot(x+k,ly,cream)
    }
  }
}
const cream='fffef4'
for(const item of [[13,189,102],[46,180,51],[179,185,35],[609,189,75],[635,187,115],[576,186,37],[98,196,49],[497,191,28]])pine(...item,item[2]>50)
for(let i=0;i<w;i++){
 const y=186+Math.round(Math.cos(i/76-2)*5+Math.sin(i/28)*3)
 rect(i,y,1,h-y,'c4ecff');rect(i,y-1,1,4,snow)
 const a=202+Math.round(Math.cos(i/60+1)*6)
 rect(i,a,1,22,'91caff');rect(i,a,1,3,'b3e1ff')
 if(random(3)===0)rect(i,y+6+random(9),2,1,'97ccff')
}
function lamp(x,y) {
 rect(x-1,y-32,3,33,ink);rect(x-3,y-5,7,5,ink)
 rect(x-4,y-42,9,12,ink);rect(x-3,y-41,7,9,gold);rect(x-2,y-40,4,6,warm)
 tri(x,y-48,6,6,ink);dot(x,y-49,ice)
}
lamp(63,198); lamp(586,194)
await save('vilnius')
canvas(192,96)
for(let i=0;i<95;i++) {
 const x=random(w),y=random(h)
 dot(x,y,random(2)?'85c4ff':'92affd')
}
for(const [x,y,a] of [[39,22,3],[82,79,2],[146,41,2],[183,87,1],[9,66,1],[95,11,1]]) {
 line(x-a,y,x+a,y,ice)
 line(x,y-a,x,y+a,ice)
 rect(x-1,y-1,3,3,'ddf6ff');dot(x,y,snow)
}
await save('stars')
canvas(160,35)
for(let x=0;x<160;x++) {
 const y=Math.round(21*Math.sin(Math.PI*x/160))
 rect(x,y,1,2,ink)
 if((x+10)%20===0) {
  const color=['ff527a','64e9fe','fada33','a9ff58','ef528d','ffce42','49dcff','b9f455'][Math.floor(x/20)]
  rect(x-1,y+1,3,4,ink);rect(x-2,y+5,5,5,ink);rect(x-1,y+4,3,7,ink)
  rect(x-1,y+5,3,5,color);rect(x-2,y+6,5,3,color);rect(x-1,y+6,1,2,snow)
 }
}
await save('garland')
