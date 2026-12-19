import sharp from 'sharp'
const root='content/kaledos-2026/media/'
const input='.tmp/sources/'
const photo=(name)=>sharp(input+name)
const save=(pic,name)=>pic.webp({quality:89}).toFile(root+name+'.webp')
await save(photo('Long_exposure_of_urban_cityscape_at_night.jpg').resize(1300), 'm29')
await save(photo('Leaning_Tower_of_Pisa,_2023.jpg').resize(900),'m34')
await save(photo('AerialPhotoOfTrakaiCastle.jpg').resize(1440),'m35')
const palm='ISS-47_Palm_Jumeirah,_Dubai.jpg'
await save(photo(palm).extract({left:1840,top:2180,width:1620,height:840}).resize(1350),'m36')
await save(photo(palm).resize(1440),'m36r')
await save(photo('Vilniaus_gatvė,_Vilnius.jpg').resize(1480),'m38')
const cream='#fffdf1',navy='#151955',pink='#f95086',cyan='#47dffb',lime='#bcf848',gold='#ffb337',blue='#3157c8'
const b=(s)=>Buffer.from(s)
const svg=(html,w=960,h=600)=>b(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${html}</svg>`)
const text=(x,y,s,size=45,color=navy,attrs='')=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${color}" font-family="Arial,sans-serif" font-weight="bold" font-size="${size}" ${attrs}>${s}</text>`
const box=(x,y,w,h,r,fill,stroke='none',sw=6)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}" stroke="${stroke}" stroke-width="${sw}"/>`
const circle=(x,y,r,fill,stroke='none',sw=7)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
const path=(d,fill='none',stroke=navy,sw=8)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`
const group=(tf,s)=>`<g transform="${tf}">${s}</g>`
const arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const bg=(a=cyan,z=blue)=>`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${z}"/></linearGradient></defs>`+box(0,0,960,600,0,'url(#g)')
const star=(x,y,r=1,c=cream)=>group(`translate(${x} ${y}) scale(${r})`,path('M0 -34Q0 0 32 0Q0 0 0 34Q0 0 -32 0Q0 0 0 -34',c,c,4))
const make=async(n,s)=> sharp(svg(s)).png({palette:true,colours:230}).toFile(root+'m'+n+'.png')
const pair=await sharp({create:{width:1140,height:740,channels:3,background:navy}}).composite([
 {input:await sharp(input+'Golden_Retriever_(Pet_Dog).jpg').resize(540,720).png().toBuffer(),top:10,left:15},
 {input:await sharp('content/provenance/generation.png').resize(540,720).png().toBuffer(),top:10,left:585}
]).png().toBuffer()
await save(sharp(pair),'m43')
await save(sharp(pair).composite([{input:svg(box(10,588,1120,147,10,navy)+text(280,645,'Apurv013',44,cream)+text(280,700,'2019 · Wikimedia',36,cyan)+text(860,645,'ImageGen',44,cream)+text(860,700,'2026 · pagal tekstą',36,lime),1140,740)}]),'m43r')
await make('02r',bg('#d5fff2','#86d9ed')+box(70,50,820,500,40,cream,navy,10)+arr(4,i=>group('translate('+[320,640,640,320][i]+' '+[140,140,460,460][i]+') rotate('+i*90+')',path('M0 0H73A73 73 0 1 0 0 73Z',navy,navy,2))))
await make('16r',bg('#545999',navy)+box(128,26,704,548,50,'#c8d8e9',navy,10)+arr(12,i=>{
 const n=i+1,x=259+(i%3)*221,y=110+Math.floor(i/3)*126
 const letters=['','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ','','+',''][i]
 const mark=[4,5,6].includes(n)
 return box(x-101,y-49,201,105,24,mark?lime:cream,navy,6)+text(x-54,y+20,'123456789*0#'[i],54)+text(x+35,y+14,letters,33)+
 (mark?path('M'+(x+(n===6?24:48))+' '+(y+27)+'h24','none',pink,10):'')
}))
await make(22,bg('#492693','#151347')+arr(24,i=>star(i*383%960,i*163%600,.3+(i%3)*.2,'#ac91e0'))+
 text(480,95,'ATĖNAI  ·  2006',57,cream)+box(72,150,816,330,32,'#140f40',cyan,6)+
 box(116,206,171,38,0,'#ffca24')+box(116,244,171,38,0,'#0eb576')+box(116,282,171,38,0,'#ed5059')+
 text(564,295,'LT UNITED',88,cream)+text(472,410,'10   10   10   12',69,lime)+path('M617 432H702','none',pink,8)+text(480,548,'FINALO BALSAVIMAS',38,cyan))
const pizza=group('rotate(-10 230 280)',path('M80 90Q210 35 380 92L219 442Z','#ffcb45')+path('M80 90Q220 35 380 92','none','#bb5628',38)+[ [152,166],[263,189],[217,282] ].map(([x,y])=>circle(x,y,32,'#e34149',navy,5)).join(''))
const milk=path('M311 400Q330 339 416 332T583 266Q736 240 828 309T816 410Q750 414 746 481T507 497Q292 505 311 400',cream,navy,7)+
 group('translate(572 147) rotate(34)',path('M0 0L191 -27Q230 25 191 122L1 114Z','#bcf5f8')+path('M0 114Q39 50 0 0Q-48 54 0 114',cream)+path('M74 18L171 7','none',cream,12))
await make(23,bg('#ff7969','#df3362')+arr(12,i=>box(i*90-15,0,38,600,0,'#fa9b72'))+arr(8,i=>box(0,i*90-20,960,37,0,'#ffb17d'))+pizza+milk+
 group('rotate(-13 625 395)',box(488,345,322,135,8,cream,navy)+path('M702 349V478','none',navy,4)+path('M520 409h114m-75 -48 45 47 -45 49','none',blue,16)+arr(10,i=>box(716+i*8,363,i%3+2,90,0,navy))))
await make(24,bg('#eee5ca','#b18a61')+arr(9,i=>path('M0 '+(295+i*i*5)+'h960','none','#b58f6f',3))+
 '<ellipse cx="517" cy="498" rx="211" ry="25" fill="#806453"/>'+group('rotate(12 480 485)',
 path('M467 229V101Q485 81 503 101V229L658 329Q671 360 647 370L512 424 485 500 458 424 324 370Q303 357 314 329Z','#4a4b53')+
 path('M317 330Q487 385 654 330','none','#dbd3bc',16)+path('M470 230L343 322 452 301Z','#e7e3dd','none')+path('M481 113V201','none','#ece3d4',9))+star(660,204,.76)+star(270,271,.45))
await make(25,bg('#9c2047','#271a49')+arr(13,i=>group('translate('+(i*137%960)+' '+(i*289%610)+') rotate(-25)',path('M10 60Q60 -30 100 -5Q60 5 10 60','#be3662','none')))+
 group('rotate(-9 420 300)',box(245,63,402,497,18,cream,navy,11)+box(245,36,402,497,20,'#181928',navy,9)+path('M290 40V524','none','#414363',5)+text(468,243,'?',160,cream)+path('M353 353H578M353 414H578','none',cream,6))+
 group('translate(668 96) rotate(15)',box(0,0,30,350,10,'#f2bd78',navy,6)+path('M0 349L15 420 30 349Z',cream,navy,6))+star(170,134)+star(767,444,.6))
const coin=(x,y)=>circle(x,y,72,gold,navy,9)+circle(x,y,52,'#ffe706','#f28f13',6)+text(x,y+21,'25',52)
await make(26,bg('#47ebcb','#1c92b6')+group('translate(0 63)',coin(140,90)+coin(225,227)+coin(119,375))+path('M342 302H500M448 251L504 302 448 352','none',navy,23)+
 circle(727,297,185,cream,navy,12)+arr(44,i=>{
 const a=2.4*i,r=Math.sqrt(i)*25
 return circle(727+Math.cos(a)*r,297+Math.sin(a)*r,4+(i%7),[pink,blue,lime,gold][i%4])
 })+star(862,114)+star(578,434,.9))
const pine=(x,y,k=1)=>group('translate('+x+' '+y+') scale('+k+')',box(-10,-40,20,45,0,'#382648')+path('M0 -168L-56 -76H-33L-77 -24H77L33 -76H56Z','#0a6c76',navy,4)+path('M-29 -123L0 -168 29 -123 16 -125 0 -109 -16 -128Z',cream,'none'))
const shore=circle(775,91,53,cream)+arr(40,i=>circle(i*169%950+6,i*113%199,2+i%3,cream))+
 path('M0 209Q210 167 330 214T621 207T960 199V260H0Z','#a0e7f2','none')+
 pine(72,249,.93)+pine(199,244,1.3)+pine(878,250,1.1)+box(543,145,192,103,0,'#ff7552',navy,5)+path('M510 154L634 47 768 154Z',cream,navy,6)+box(571,184,39,42,3,gold,navy,4)+box(639,176,50,71,1,'#6a2857',navy,5)+
 path('M400 249V129','none',navy,10)+box(375,111,50,55,12,'#ffdd55',navy,7)+path('M363 113L400 75 436 113Z',pink,navy,6)
const boat=path('M247 231H384L360 268H272Z','#e92848',navy,6)+path('M263 230H369','none',cream,9)
for(const reveal of [false,true]) await make(reveal?'28r':'28',bg('#342d77','#92e6fb')+shore+box(0,260,960,340,0,'#3b85b7')+
 '<g opacity=".8" transform="translate(0 539) scale(1 -1)">'+shore+boat+'</g>'+arr(50,i=>path('M'+(i*134%965-32)+' '+(276+i*41%306)+'h'+(32+i%55),'none','#70b8d5',3))+(reveal?boat+circle(315,239,94,'none',lime,10):''))
await make(31,bg('#fbe7b4','#ef925b')+box(50,62,860,476,25,'#143c42',navy,10)+box(81,90,798,417,12,'none',cream,4)+text(480,185,'CAFFÈ',71,cream)+
 path('M135 218H825','none',cream,5)+text(365,320,'Al banco',60,cream)+text(678,320,'1,30 €',56,gold)+text(365,430,'Al tavolo',60,cream)+text(678,430,'2,60 €',56,gold))
const vents=(x,y,col)=>arr(4,i=>box(x+i*38,y,19,136,6,col))
await make(33,bg('#2187c6','#bdf7fe')+circle(185,124,70,'#ffe674')+path('M0 429H192Q255 289 350 429H760Q822 219 956 429V600H0Z','#cf8052',navy,6)+
 path('M338 523V82L528 45 673 92V508Z','#bd673f',navy,8)+path('M337 534V80L528 41V503Z','#f1b86d',navy,8)+
 group('translate(360 111) skewY(-10)',vents(0,0,navy))+group('translate(542 82) skewY(16) scale(.8 1)',vents(0,0,'#33254b'))+
 path('M322 270L526 230 683 278','none',navy,11)+path('M0 525L479 420 960 518V600H0Z','#edb371',navy,8)+path('M23 294Q168 304 225 234T302 191M257 167L304 189 277 232','none',cream,12))
const duck=(x,y)=>group('translate('+x+' '+y+')',path('M0 0H78Q72 44 31 44Q-18 44 -15 2Z',gold,navy,4)+circle(4,-16,28,'#ffdf31',navy,4)+path('M-17 -20L-45 -13 -18 -4Z','#f35316',navy,3)+circle(0,-24,5,navy))
await make('37r',bg('#e5ffe5','#baedb0')+text(474,53,'UPIŲ SCHEMA',34)+
 path('M889 477C633 493 704 302 432 277Q283 334 218 436T29 528M886 172C680 147 654 202 432 277','none','#2068d3',32)+
 duck(838,423)+duck(838,120)+text(662,106,'Ukmergė',42)+text(776,560,'Vilnius',42)+text(516,170,'Šventoji',38,blue)+text(556,425,'Neris',38,blue)+text(197,325,'Jonava',51)+circle(310,352,17,pink,navy,5)+
 path('M546 213l-18 29 32 11M549 300l-33 -1 16 26M182 455l-8 39 42 5','none',cream,9)+circle(432,276,24,gold,navy,6))
