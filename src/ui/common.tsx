import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Crown, Download, Maximize, Music, Pause, Trophy, Users } from 'lucide-react'
import { colors, familyId, letters, prettyTime, quantity, symbols, type PublicMedia, type Send, type TeamView, type View } from '../shared/model.ts'

const route=location.pathname.replace(/\/$/,'')
export const role=route==='/tv'?'tv':route==='/admin'?'admin':'player'
export type Props={v:View,send:Send,connected:boolean}
export function uuid() {
  if(crypto.randomUUID) return crypto.randomUUID()
  const b=crypto.getRandomValues(new Uint8Array(16))
  b[6]=b[6]&15|64;b[8]=b[8]&63|128
  const hex=[...b].map(v=>v.toString(16).padStart(2,'0')).join('')
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}
export async function api(path:string,body?:unknown) {
  const blob=body instanceof Blob
  const res=await fetch('/api/'+path,body===undefined?{cache:'no-store',signal:AbortSignal.timeout(10000)}:{
    method:'POST',headers:{'X-Protobetlas':'1','Content-Type':blob?'application/octet-stream':'application/json'},
    body:blob?body:JSON.stringify(body),signal:AbortSignal.timeout(blob?120000:12000)
  })
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'Užklausa nepavyko.')
  return data
}
export function message(e:unknown) {
  return e instanceof Error&&!(e instanceof TypeError)&&e.name!=='TimeoutError'?e.message:'Ryšys nutrūko. Bandyk dar kartą.'
}
export const styleColor = (index:number)=>({'--team':colors[index]} as CSSProperties)
export function Logo({small=false}:{small?:boolean}){
  return <div className={'logo'+(small?' small':'')} aria-label="Protobetlas.exe" role="img">
    <img className="mark" src="/art/mark.svg" alt=""/><img src="/art/title.svg" alt=""/>
  </div>
}
export function FamilyTitle() {
  return <div className="family-title"><h1>Šeimos Kalėdos</h1><p>Ukmergė • Kupiškis • Vilnius</p></div>
}
export const pictureTip='Žiūrėkit ir į paveikslėlius – gali praversti.'
export const greeting='Linksmų Kalėdų! Kas laimėjo, tas pjausto tortą.'
export function Scene({festive=false}:{festive?:boolean}) {
  return <div className={'scene'+(festive?' festive':'')} aria-hidden>
    <div className="stars"/><div className="town"/><div className="flakes"/>
    {festive&&<><div className="garland"/><div className="flare f1">✦</div><div className="flare f2">✦</div></>}
  </div>
}
export function Equalizer() {
  return <span aria-hidden className="equalizer">{[5,9,13,7,11,4].map((h,i)=><i key={i} style={{height:h+'px',animationDelay:(-.11*i)+'s'}}/>)}</span>
}
export function Window({title,icon,children,tools,className=''}:{title:ReactNode,icon?:ReactNode,children:ReactNode,tools?:ReactNode,className?:string}) {
  return <section className={'window '+className}><div className="titlebar">
    <span>{icon??<Users/>}{title}</span>{tools??<Equalizer/>}</div>{children}</section>
}
export function TeamIcon({t}:{t:TeamView}){
  return t.crest?<img className="crest" alt={'Komandos „'+t.name+'“ herbas'} src={t.crest}/>:<span aria-hidden className="symbol" style={styleColor(t.index)}>{symbols[t.index]}</span>
}
export function Name({t}:{t:TeamView}) {
  return <span className="team-name" style={styleColor(t.index)}><TeamIcon t={t}/><strong>{t.name}</strong></span>
}
export const secondsLeft=(v:View,offset:number)=>Math.max(0,Math.ceil((v.paused?v.remaining:v.deadline-Math.max(v.now,Date.now()+offset))/1000))
export function Clock({v}:{v:View}){
  const [offset,setOffset]=useState(()=>v.now-Date.now())
  const [,refresh]=useState(0)
  useEffect(()=>{setOffset(v.now-Date.now())},[v.now])
  useEffect(()=>{
    if(v.deadline&&!v.paused) {
      const t=setInterval(()=>refresh(i=>i+1),200)
      return ()=>clearInterval(t)
    }
  },[v.deadline,v.paused])
  const seconds=secondsLeft(v,offset)
  const timed=v.deadline||v.paused&&v.remaining
  return <span className={'clock '+(seconds<=5&&!v.waiting&&v.deadline?'urgent':'')} aria-label={v.waiting?'Laukiame administratoriaus':timed?'Liko '+seconds+' s':'Laikas dar neskaičiuojamas'}>
    {v.paused&&<Pause/>}{v.waiting?'✓':timed?prettyTime(seconds):'–'}</span>
}
export function Rules({v}:{v:View}) {
  return <div className="rules">
    <span><Trophy/> {quantity(v.roundCount,'turas')} · {v.totalQuestions?quantity(v.totalQuestions,'klausimas'):quantity(v.count,'klausimas')+' ture'}</span>
    {v.demo&&v.people.length<=2?<span><Users/> Balsuok telefonu. Iki laiko pabaigos gali keisti atsakymą.</span>:<>
      <span><Users/> {v.packId===familyId?'Vienas telefonas – vienas balsas.':'Balsuok savo telefonu.'} Komandos atsakymą lemia dauguma.</span>
      <span><Crown/> Jei lygu, lemia kapitonas, paskui narių eilė.</span>
    </>}
    <span><Check/> Už teisingą atsakymą +1. Greitis nesvarbus.</span>
  </div>
}
export function Media({m,zoom=false}:{m:PublicMedia,zoom?:boolean}) {
  const [large,setLarge]=useState(false)
  if(m.kind==='audio') return <div className="listening"><Music/><Equalizer/><span>Garsas per TV</span></div>
  const img=<img src={m.url} alt={m.alt}/>
  if(!zoom)return img
  return <><button type="button" className="zoom" aria-label="Išdidinti paveikslą" onClick={()=>setLarge(true)}>{img}<Maximize/></button>
    {large&&<div className="lightbox" role="dialog" aria-label="Padidintas paveikslas"><div>{img}</div><button autoFocus onClick={()=>setLarge(false)}>Užverti</button></div>}</>
}
export function AnswerOptions({v,onVote,disabled=false,choice}:{v:View,onVote?:(letter:string)=>void,disabled?:boolean,choice?:string}){
  const q=v.question!
  return <div className="options">{q.options.map(o=>{
    const active=choice===o.id
    const children=<><b className="letter">{o.id.toUpperCase()}</b><span>{o.text}</span>{active&&<Check className="tick"/>}</>
    const cls='option opt-'+o.id+(active?' chosen':'')
    return onVote?<button className={cls} key={o.id} aria-pressed={active} disabled={disabled} onClick={()=>onVote(o.id)}>{children}</button>:
      <div key={o.id} className={cls}>{children}</div>
  })}</div>
}
export const answerText=(v:View,l?:string|null)=>l?l.toUpperCase()+' · '+v.question!.options[letters.indexOf(l as typeof letters[number])]?.text:'Neatsakė'
export function Pairs({v}:{v:View}) {
  return <div className="pairs" aria-label="Dovanų poros">
    {Array.from({length:v.question!.pairs!},(_,i)=><span key={i}>● ↔ ●</span>)}
    {v.question?.odd&&<span className="trio">● → ● → ● ↩</span>}
  </div>
}
export const sorted=(v:View)=>[...v.teams].sort((a,b)=>a.rank-b.rank)
export function Board({v}:{v:View}) {
  return <div className="board">
    <div className="row legend"><span>Vieta</span><span>Komanda</span><span>Pokytis</span><span>Ture</span><span>Iš viso</span></div>
    {sorted(v).map(t=><div key={t.id} className={'row'+(t.rank===1?' best':'')}>
      <b>{t.rank}.</b><Name t={t}/><strong>{t.move>0?'↑ '+t.move:t.move<0?'↓ '+(-t.move):'–'}</strong>
      <span>{t.roundScore>=0?'+':''}{t.roundScore}</span><b>{t.score}{v.packId===familyId&&v.phase==='final'&&'/'+v.totalQuestions}</b>
    </div>)}
  </div>
}
export function SaveCrest({team}:{team:TeamView}){
  const [error,setError]=useState('')
  if(!team.crest)return null
  async function save(){
    try {
      const img=new Image()
      img.src=team.crest!
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=1260;canvas.height=1320
      canvas.getContext('2d')!.drawImage(img,0,0,1260,1320)
      const a=document.createElement('a')
      a.download=team.name+'.png';a.href=canvas.toDataURL();a.click()
    } catch {setError('Nepavyko išsaugoti herbo. Pabandyk vėl.')}
  }
  return <><button className="soft" onClick={save}><Download/> Išsaugoti herbą PNG</button>{error&&<p role="alert">{error}</p>}</>
}
export function Status({v,connected}:Pick<Props,'v'|'connected'>) {
  return !connected||v.paused?<div role="status" className="notice"><Pause/> {!connected?'Jungiamasi iš naujo…':v.paused}</div>:null
}
