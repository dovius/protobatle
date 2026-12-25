import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const dir='content/seimos-kaledos-2026/media/'
mkdirSync(dir,{recursive:true})
const ink='#142f37',fir='#16574a',leaf='#41846a',red='#bf293b',milk='#fff2d5',gold='#fdc15d',blue='#20558e'
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
const group=(transform,art)=>`<g transform="${transform}">${art}</g>`
const path=(d,fill='none',stroke='none',width=5)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const disc=(x,y,r,fill,stroke='none',width=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const rect=(x,y,w,h,r,fill,stroke='none',width=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const label=(x,y,size,text,font='Arial, sans-serif')=>`<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${ink}">${text}</text>`
const star=(x,y,s,color=gold)=>group(`translate(${x} ${y}) scale(${s})`,path('M0-30 Q2-4 23 0 Q2 4 0 30 Q-2 4-23 0 Q-2-4 0-30',color))
const snow=repeat(103,i=>disc(13+i*97%984,i*i*47%518,1+i%4,milk))
const sprig=group('rotate(20)',path('M-20 0H224','none',ink,9)+repeat(18,i=>group('translate('+i*12+' 0)',path('M0 0L45 -44L12 0L45 42Z',i%3?fir:leaf)))+
  [[90,-14],[102,15],[120,-8]].map(([x,y])=>disc(x,y,16,red,ink,3)+disc(x-4,y-5,4,milk)).join(''))
const table=rect(0,0,1000,560,0,'#f6dfb1')+rect(0,0,1000,59,0,red)+rect(0,504,1000,56,0,red)+
  repeat(2,j=>group('translate(0 '+(30+j*502)+')',repeat(25,i=>group('translate('+i*44+' 0)',path('M-16 0L0 -16L16 0L0 16Z','none',milk,4)+disc(0,0,4,milk)))))+
  path('M0 70H1000M0 493H1000','none',red,4)
async function card(n,art) {
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="840" viewBox="0 0 1000 560" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#104751"/><stop offset="1" stop-color="#79afad"/></linearGradient>
      <radialGradient id="glow"><stop stop-color="#ffcd69" stop-opacity=".85"/><stop offset="1" stop-color="#ffcd69" stop-opacity="0"/></radialGradient>
      <pattern id="paper" width="97" height="83" patternUnits="userSpaceOnUse">${repeat(137,i=>disc(i*67%97,i*i*11%83,1+i%2*.5,i%2?milk:ink))}</pattern>
    </defs>
    ${art}
    <rect width="1000" height="560" fill="url(#paper)" opacity=".065"/>
    ${rect(10,10,980,540,20,'none',milk,5)}
  </svg>`
  await sharp(Buffer.from(svg)).webp({quality:94}).toFile(dir+'sk'+String(n).padStart(2,'0')+'.webp')
}

// Diskas sukamas pagal laikrodį iki metalinės atramos.
const dial=group('translate(500 309)',disc(0,7,199,ink)+disc(0,0,196,'#c89d6d',ink,7)+disc(0,0,182,'#5e3937',milk,5)+
  repeat(10,i=>{
    const a=-(8+29*i)*Math.PI/180,x=Math.round(142*Math.cos(a)),y=Math.round(142*Math.sin(a))
    return disc(x,y,34,ink)+disc(x,y+2,30,milk)+label(x,y+18,48,(i+1)%10)
  })+disc(0,0,97,'#c79059',ink,6)+disc(0,0,79,milk,ink,6)+disc(0,0,65,'none',red,4)+
  path('M151 46L221 77Q244 105 205 119L139 73Q128 53 151 46Z','#a7bfc0',ink,7)+
  path('M150 55L212 84','none',milk,7)+disc(205,94,8,ink))
await card(3,rect(0,0,1000,560,0,'url(#sky)')+snow+rect(0,428,1000,150,0,'#e6c997')+
  path('M145 168Q70 262 142 336Q249 423 63 480Q35 492 60 510Q101 539 300 501','none',ink,17)+
  path('M190 453L286 154H714L810 453V501Q810 524 781 524H219Q190 524 190 501Z','#8d2231',ink,9)+
  path('M191 452L286 136Q500 104 714 136L809 452Q818 489 784 489H216Q182 489 191 452Z',red,ink,8)+
  path('M223 444L302 181','none','#ff8560',13)+path('M767 444L689 181','none','#8d2231',20)+
  path('M113 124Q120 44 260 40Q500 15 740 40Q880 44 887 124L885 167Q884 192 854 192H744Q710 192 704 168L696 109Q500 83 304 109L296 168Q290 192 256 192H146Q116 192 115 167Z',red,ink,10)+
  path('M143 116Q176 66 284 63Q503 40 716 63Q829 67 857 116','none','#ff9273',12)+
  rect(101,143,198,62,20,'#9b2530',ink,9)+rect(701,143,198,62,20,'#9b2530',ink,9)+dial+
  group('translate(996 525) scale(-.82 .82) rotate(-52)',sprig)+star(62,95,1)+star(935,330,1.2))

const tape=rect(0,14,415,268,22,ink)+rect(0,0,415,268,22,'#34545b',ink,8)+
  rect(22,25,371,170,11,milk,ink,6)+rect(24,44,367,28,2,red)+rect(24,72,367,11,0,gold)+
  rect(58,94,299,84,38,ink)+rect(160,115,95,41,5,'#abc3b8')+rect(160,115,28,41,3,'#673c32')+rect(228,115,27,41,3,'#673c32')+
  [105,310].map(x=>group('translate('+x+' 136)',disc(0,0,33,milk)+disc(0,0,22,ink)+
    repeat(6,i=>group('rotate('+60*i+')',rect(-4,-26,8,13,1,milk))))).join('')+
  path('M70 264L90 212H325L345 264Z','#76908c',ink,6)+[119,296].map(x=>disc(x,242,11,ink)).join('')+
  rect(164,232,86,18,4,ink)+[28,387].map(x=>disc(x,236,7,'#abc3b8')).join('')
const pencil=rect(0,0,370,39,7,'#f6ac32',ink,7)+rect(50,5,316,10,0,'#ffe584')+
  rect(0,0,52,39,7,'#ef7b6f',ink,6)+rect(36,0,31,39,2,'#acbdad',ink,5)+
  path('M370 0L433 20L370 39Z','#ffd8a4',ink,6)+path('M410 11L433 20L410 28Z',ink)
const lid=disc(0,7,116,ink)+disc(0,0,114,blue,ink,6)+disc(0,0,101,'#3379ae',milk,4)+
  repeat(12,i=>group('rotate('+i*30+')',disc(0,87,4,milk)))+
  repeat(12,i=>group('rotate('+i*30+')',disc(0,50,21,'#dfa055')))+disc(0,0,61,'#dfa055')+
  disc(0,-3,57,'#ffcf76')+disc(0,-3,42,'none','#a95833',4)+repeat(8,i=>group('rotate('+i*45+')',disc(0,29,5,'#9c502a')))+disc(0,0,9,'#a95833')
const spool=(x,y,a,c)=>group(`translate(${x} ${y}) rotate(${a})`,
  rect(-41,-52,82,104,10,'#91512e',ink,6)+rect(-49,-65,98,22,9,'#e1a468',ink,6)+
  rect(-49,43,98,22,9,'#e1a468',ink,6)+rect(-41,-43,82,86,9,c,ink,6)+
  repeat(6,i=>path('M-34 '+(-32+i*13)+'l68 '+(i%2?6:-5),'none','#ffffff80',4))+
  path('M-25 -37V37','none','#fff6',9))
const scissors=group('translate(755 370) rotate(-10) scale(.94)',path('M-40 -8L153 -41Q146 -17 118 -12L-27 19Z','#b7c8c0',ink,6)+
  path('M-34 -21L153 31Q130 48 94 39L-48 5Z','#e7eee6',ink,6)+
  [-1,1].map(s=>group('scale(1 '+s+')',path('M-25 -4L-88 27','none',ink,25)+path('M-25 -4L-88 27','none','#e33437',14)+
    disc(-107,43,33,'#f6e1ba',ink,23)+disc(-107,43,33,'none','#e33437',14))).join('')+disc(-5,0,13,gold,ink,5))
const box=disc(746,307,226,ink)+disc(746,300,224,blue)+disc(746,281,223,'#599ac8',ink,7)+
  disc(746,281,207,'#183c68',milk,4)+disc(746,291,196,'#f6e1ba')+
  spool(630,232,-12,'#d94c68')+spool(746,185,10,'#148d79')+spool(859,229,-11,'#eb9b21')+scissors
const still=table+group('translate(-26 30)',sprig)+group('translate(521 120) scale(.93)',lid)+
  group('translate(46 135) rotate(-8 206 130) scale(.97)',tape)+group('translate(60 452) rotate(-5)',pencil)
await card(5,still+box)
await card(30,still+rect(0,0,1000,560,0,'#0e242dbb')+disc(746,291,239,milk,gold,10)+box+star(535,95,1.5)+star(965,480,1.2))

const mold='M-17 1Q-65 9-52-26C-35-83 35-83 52-26Q65 9 17 1L25 44Q30 67 0 67Q-30 67-25 44Z'
const pan=path('M-144 17L-332 71Q-369 89-344 116Q-337 125-317 119L-130 55Z','#965133',ink,9)+
  path('M-326 92L-206 58','none','#e3a15b',8)+disc(-331,98,10,ink)+
  disc(0,14,177,ink)+disc(0,0,177,'#819193',ink,9)+disc(0,0,161,'#5b7074',ink,5)+
  [-1,1].map(s=>[-1,1].map(j=>group(`translate(${s*67} ${j*71}) scale(.89)`,
    group('translate(0 6)',path(mold,'#a4b9b1','#b2bfb5',9))+path(mold,'#30434c',ink,8)+
    path('M-46 -23Q-32-66 7-58M-8 12L-16 46','none','#11292e',9)+
    path('M43 -25Q54-3 15-8M14 37Q22 59 0 56','none','#6c8689',7))).join('')).join('')
await card(9,rect(0,0,1000,560,0,'#efd5a1')+rect(0,446,1000,114,0,'#e1ba7f')+
  group('translate(500 241) scale(.93)',path('M-45-76H45V76H-45Z','#728b8a',ink,9)+
  group('translate(-196 0) rotate(-17) scale(.96)',pan)+group('translate(196 0) scale(-1 1) rotate(-17) scale(.96)',pan)+
  rect(-19,-87,38,174,13,'#9bafaa',ink,8)+path('M-18-35H18M-18 35H18','none',ink,7)))

const tree=(x,y,s,c=fir)=>group(`translate(${x} ${y}) scale(${s})`,
  path('M-5 0V-45H5V0Z',ink)+path('M0-169L-30-98L-19-100L-46-53L-30-56L-60-13L0-21L60-13L30-56L46-53L19-100L30-98Z',c)+
  path('M0-171L-29-102L0-125L28-104Z M-21-99L-46-54L-8-73Z M-32-55L-61-12L-23-32Z',milk))
const island=path('M-194 5Q-133-18-72-15Q50-38 183-1L156 15Q30 34-150 18Z',ink)+
  tree(-117,-11,.54)+tree(92,-3,.92)+tree(27,-8,.85,'#2d766b')+tree(-49,-6,1.28)+tree(51,-2,.54)+
  path('M-196 5Q-147-25-67-18Q-19-32 31-10Q112-34 187 0L135 8L81 3L13 14L-69 4L-136 12Z',milk)
const sky=rect(0,0,1000,560,0,'url(#sky)')+snow+star(136,92,.88,milk)+star(875,62,1)+star(431,45,.64)
await card(11,sky+disc(589,156,156,'url(#glow)')+disc(589,156,69,'#ffd583')+
  path('M0 204Q197 159 358 203Q500 249 671 194Q872 124 1000 185V290H0Z','#81b0ab')+
  path('M0 212Q309 252 578 222T1000 218V266H0Z',milk)+
  rect(0,239,1000,321,0,'#3b8292')+repeat(23,i=>path(`M${18+i*329%820} ${249+i*13}h${50+i*29%122}`,'none','#a0ccc4',5))+
  repeat(11,i=>path(`M${555-i%3*13} ${246+i*15}h${52+i*28%75}`,'none','#ffd583',6))+
  group('translate(755 285) scale(.88)',island)+group('translate(308 389) scale(1.14)',island)+
  path('M173 431H390M262 448H458M722 329H875M672 319H768','none',milk,6)+
  path('M0 491Q108 486 235 534Q520 564 765 520Q870 470 1000 447V560H0Z','#b7d7cc')+
  path('M0 504Q125 494 305 560H0Z M570 560Q853 532 1000 464V560Z',milk)+
  tree(1,525,1.46,ink)+tree(980,502,1.31,ink)+tree(908,519,.7))

const lamp=group('translate(287 0)',disc(0,157,243,'url(#glow)')+
  path('M-30 490V444L-15 428V225H15V428L30 444V490Z',ink)+rect(-46,477,92,21,6,ink)+
  path('M-37 233L-62 111H62L37 233Z','#ffdc78',ink,11)+path('M0 108V229','none',ink,8)+
  path('M-81 111L0 41L81 111Z',ink)+path('M-80 104L0 35L51 85L-5 65Z',milk)+disc(0,42,13,ink)+
  rect(-50,227,100,21,6,ink)+path('M-13 256H13','none',gold,7))
const dog=path('M510 498Q507 475 553 467L564 386Q514 356 523 286Q455 293 424 264L408 218L485 203Q511 133 577 140Q655 141 655 246L641 275Q730 353 742 438Q783 458 818 390Q845 410 826 451Q798 502 731 494L710 503Z','#637b80',ink,10)+
  path('M578 142Q640 151 656 224L640 308Q578 303 579 246L564 203Z','#304c58',ink,7)+
  path('M423 224L493 211Q506 159 560 151L541 191L512 222L457 240Z M532 295L581 331L583 460L562 465L574 386Z','#b0c1b6')+
  path('M705 490L596 491Q604 467 638 466Q597 421 645 394Q678 376 705 409','none',ink,9)+
  path('M617 307L655 355L622 415L605 378Z','#435b68')+disc(534,207,12,ink)+disc(530,203,4,milk)+
  path('M399 215Q434 198 447 216L421 246Z',ink)+path('M442 259Q481 265 506 247','none',ink,6)+
  path('M478 202Q494 146 546 134Q622 114 650 174L588 157L540 166Z',milk)
await card(19,sky+tree(109,423,1.8)+tree(50,425,1.17,ink)+tree(897,441,1.71)+tree(999,435,2,ink)+
  path('M0 389Q152 353 436 414Q756 451 1000 381V560H0Z','#b7d3ce')+
  path('M0 419Q215 370 460 433Q710 475 1000 395V560H0Z',milk)+
  path('M124 491Q270 457 738 482L910 513L436 528Z','#9cbebd')+lamp+dog+
  path('M434 515Q555 492 690 510Q824 497 951 526L391 540Z',milk))

await card(23,table+group('translate(-145 166) rotate(-18) scale(1.25)',tape)+
  group('translate(237 87) rotate(3 340 187)',
    rect(6,13,690,375,12,ink)+rect(0,0,690,375,10,milk,ink,7)+rect(5,5,74,365,4,red)+
    path('M91 4V370','none',ink,5)+path('M108 119H666M108 233H666M108 348H666','none','#d5a160',4)+
    repeat(4,i=>star(41,52+i*89,.89,milk))+
    ['Pamiršk mane','Vandens ženklai','Laužai'].map((name,i)=>label(385,94+i*113,64,name,'Georgia, DejaVu Serif, serif')).join(''))+
  group('translate(992 41) scale(-.84 .84) rotate(-6)',sprig)+group('translate(6 475) rotate(-22)',sprig))
