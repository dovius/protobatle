import { brush, colors, symbols, type Stroke } from './model.ts'

const xml = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
type Tile = [number,number,number]
export function layout(n:number):Tile[] {
  switch(n) {
    case 1:return [[200,188,216]]
    case 2:return [[124,177,142],[276,177,142]]
    case 3:return [[130,131,125],[270,131,125],[200,256,106]]
    case 4:return [[130,126,116],[270,126,116],[138,251,109],[262,251,109]]
    case 5:return [[200,181,86],[105,103,82],[295,103,82],[109,265,76],[291,265,76]]
    case 6:return [[102,118,86],[200,118,86],[298,118,86],[107,218,86],[200,246,86],[293,218,86]]
  }
  const cols=Math.ceil(Math.sqrt(n*1.25)), rows=Math.ceil(n/cols)
  const size=Math.min(278/cols,220/rows)
  return Array.from({length:n},(_,i)=>[200+(i%cols-(Math.min(cols,n-Math.floor(i/cols)*cols)-1)/2)*size,183+(Math.floor(i/cols)-(rows-1)/2)*size,size-6])
}
export const pathData=(p:number[])=>'M'+(p.length===2 ? p[0]+' '+p[1]+'l.1 0' : p.join(' '))
function paths(strokes:Stroke[]) {
  return strokes.map(({color,size,points:p})=>{
    return '<path d="'+pathData(p)+'" stroke="'+brush[color]+'" stroke-width="'+size+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  }).join('')
}
export function crest(index:number, name:string, parts:Stroke[][], highlight=-1) {
  const color=colors[index], tiles=layout(Math.max(1,parts.length))
  const fields=tiles.map(([x,y,d],i)=>{
    const strokes=parts[i], selected=i===highlight
    const base=highlight<0?'#fffdf3':selected?'#ffed50':'#bdcbda'
    const symbol=highlight>=0?(selected?'★':String(i+1)):symbols[(index+i)%symbols.length]
    const figure = strokes?.length ? '<g transform="translate('+(-d/2)+' '+(-d/2)+') scale('+d/1000+')">'+paths(strokes)+'</g>' :
      `<text fill="#17255d" y="${d*.19}" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="${d*.58}">${symbol}</text>`
    return `<g transform="translate(${x} ${y})"><rect x="${-d/2-3}" y="${-d/2-3}" width="${d+6}" height="${d+6}" rx="${d*.125}" fill="${base}" stroke="${selected?'#f75694':'#17255d'}" stroke-width="${selected?8:4}"/>${figure}</g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="440" viewBox="-10 0 420 440">
  <defs>
    <linearGradient id="glass" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#07184d" stop-opacity=".42"/></linearGradient>
    <path id="shield" d="M200 25 Q272 56 366 43 L362 190 Q358 323 200 402 Q42 323 38 190 L34 43 Q128 56 200 25Z"/>
  </defs>
  <g stroke="#0a1340" stroke-linejoin="round" stroke-width="8">
    <path fill="${color}" d="M45 339L-1 329 15 365 1 391 79 381 79 344M355 339L401 329 385 365 399 391 321 381 321 344"/>
    <use href="#shield" transform="translate(0 9)" fill="#0b153f"/>
    <use href="#shield" fill="#fffdf3"/><use href="#shield" transform="translate(10 10) scale(.95)" fill="${color}" stroke-width="5"/>
    <use href="#shield" transform="translate(10 10) scale(.95)" fill="url(#glass)" stroke="none"/>
    <path d="M200 35V386M50 175H350" stroke-width="6" opacity=".3"/>
    <path d="M158 19L181 29 200 5 219 29 242 19 231 55H169Z" fill="#ffcb44" stroke-width="6"/>
    <path d="M172 43H228" stroke="#fff491" stroke-width="6"/>
  </g>
  ${fields}
  <path d="M24 325 Q200 304 376 325V381Q200 361 24 381Z" fill="#0d1b51" stroke="#fffdf3" stroke-width="5"/>
  <text x="200" y="357" text-anchor="middle" fill="#fffdf3" font-family="Arial,sans-serif" font-size="${Math.min(32,Math.floor(435/Math.max(1,name.length)))}" font-weight="bold">${xml(name)}</text>
  <path d="M198 375l5 8 10 1-7 7 2 9-10-4-9 4 2-9-7-7 10-1Z" fill="#ffdd42"/>
  </svg>`
}
export const asImage = (svg:string) => 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
