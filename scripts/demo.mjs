import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const dir='content/demo/media/'
mkdirSync(dir,{recursive:true})
const ink='#121e53', snow='#fff9e6'
const draw=(name,bg,art)=>sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="510">
  <rect width="900" height="510" fill="${ink}"/>
  <rect x="10" y="10" width="880" height="490" rx="28" fill="${bg}" stroke="${snow}" stroke-width="7"/>
  <g stroke="${ink}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round">${art}</g>
</svg>`)).png({palette:true}).toFile(dir+name+'.png')

await draw('d02','#76e5fa',`
  <path fill="none" stroke="#dcfbff" stroke-width="16" d="M92 124h92m-46-46v92 M709 379h95m-47-47v95 M171 384h43m-22-21v43 M667 105h38m-19-19v38"/>
  <g transform="rotate(-8 450 250)">
    <path d="M258 72H593L646 125V450H258Z" fill="#2045a8"/>
    <path d="M258 56H593L646 109V432H258Z" fill="#4178f8"/>
    <rect x="335" y="56" width="224" height="146" rx="6" fill="#d2e0eb"/>
    <path d="M352 75h101" stroke="white"/>
    <rect x="479" y="80" width="44" height="97" fill="${ink}"/>
    <rect x="316" y="239" width="272" height="190" rx="8" fill="${snow}"/>
    <path stroke="#6b8ebd" stroke-width="7" d="M343 277h215 M343 311h215 M343 345h126"/>
    <path d="M317 370H587V429H317Z" fill="#ffb237"/>
    <path fill="${ink}" d="M279 393h13v13h-13z M612 393h13v13h-13z"/>
  </g>`)
const biscuit=`<path fill="#dc873e" d="M0-102 28-37 99-30 47 17 61 88 0 52-61 88-47 17-99-30-28-37Z"/>
  <path transform="scale(.77)" stroke-width="9" stroke="${snow}" fill="none" d="M0-102 28-37 99-30 47 17 61 88 0 52-61 88-47 17-99-30-28-37Z"/>
  <path d="M-19-6v4 M19-6v4 M-12 17q12 13 24 0" fill="none" stroke-width="8"/>`
const mug=`<rect x="35" y="-35" width="76" height="80" rx="31" fill="none" stroke-width="30"/>
  <rect x="35" y="-35" width="76" height="80" rx="31" fill="none" stroke="#ff6574" stroke-width="12"/>
  <path d="M-85-60H70V50Q70 89 30 89H-45Q-85 89-85 50Z" fill="#ff516a"/>
  <ellipse cx="-7" cy="-60" rx="78" ry="25" fill="#8d4a2d"/>
  <ellipse cx="-7" cy="-60" rx="76" ry="21" fill="none" stroke="${snow}" stroke-width="8"/>
  <path stroke="${snow}" d="M-7-10V56M-35 6L21 40M21 6L-35 40"/>`
await draw('d06','#e1f4ff',`
  <path d="M56 255H846" stroke-dasharray="14 24" stroke-width="6" stroke="#80a1ca"/>
  ${[6,8].map((n,i)=>`<g transform="translate(0 ${132+i*246})">
    <g transform="translate(153 0)">${biscuit}</g>
    <g transform="translate(${i?443:462} 0)">${i?mug:biscuit}</g>
    <path d="M275 0h66m-33-33v66 M591-15h62M591 15h62" stroke-width="16"/>
    <text x="765" y="32" fill="${ink}" stroke="none" text-anchor="middle" font-family="Arial,sans-serif" font-size="96" font-weight="bold">${n} €</text>
  </g>`).join('')}`)
