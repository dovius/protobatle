import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Eraser, RotateCcw, Trash2 } from 'lucide-react'
import { asImage, crest, pathData } from '../shared/crest.ts'
import { drawingSchema } from '../shared/drawing.ts'
import { brush, familyId, tasks, type Drawing, type Stroke, type TeamView } from '../shared/model.ts'
import { Clock, type Props } from './common.tsx'

const palette=['Tamsiai mėlyna','Mėlyna','Turkio','Žalia','Geltona','Oranžinė','Rožinė','Violetinė','Trintukas']
function recover(key:string,drawing?:Drawing):Drawing {
  const saved=drawing??{strokes:[],rev:0,done:false}
  try {
    const local=drawingSchema.safeParse(JSON.parse(localStorage.getItem(key)??'null'))
    if(!saved.done&&local.success&&local.data.rev>saved.rev) return local.data
  } catch {}
  return saved
}
export function DrawingPad({v,send,connected,team}:Props&{team:TeamView}){
  const key='pb-draw-'+v.gameId+'-'+v.me!.id
  const [drawing,setDrawing]=useState(()=>recover(key,v.drawing))
  const [color,setColor]=useState(0)
  const [size,setSize]=useState(36)
  const [limited,setLimited]=useState(false)
  const [localError,setLocalError]=useState(false)
  const pointer=useRef<number|undefined>(undefined)
  const points=useRef(0)
  const lastSent=useRef(0)
  const draft=useRef(drawing)
  const active=!drawing.done&&!v.paused&&!v.waiting
  const saved=(v.drawing?.rev??0)>=drawing.rev
  const slot=v.slots!.indexOf(v.me!.id)
  const instruction=v.packId===familyId
    ?['Nupiešk, kas dingo nuo šventinio stalo','Nupiešk eglutės viršūnę','Nupiešk dovaną, kurią sunku supakuoti'][slot%3]
    :slot===2?'Nupiešk, ko bijo varžovai':'Nupiešk '+tasks[slot%tasks.length]
  function change(strokes:Stroke[],done=false) {
    const next={rev:draft.current.rev+1,done,strokes}
    draft.current=next
    setDrawing(next)
    try {localStorage.setItem(key,JSON.stringify(next))}catch{setLocalError(true)}
  }
  useEffect(()=>{
    if(v.drawing&&(v.drawing.done||v.drawing.rev>draft.current.rev)) {
      try {localStorage.removeItem(key)}catch{}
      setDrawing(v.drawing);draft.current=v.drawing
    }
  },[v.drawing?.rev])
  useEffect(()=>{
    if(!connected||v.paused||v.waiting||saved)return
    let cancelled=false
    async function flush(){
      const current=draft.current
      if(cancelled||current.rev<=(v.drawing?.rev??0)||current.rev===lastSent.current)return
      lastSent.current=current.rev
      if(!(await send('draw',{drawing:current,cycle:v.cycle})))lastSent.current=0
    }
    const timer=setInterval(flush,450)
    if(drawing.done)flush()
    const hide=()=>{if(document.hidden)flush()}
    document.addEventListener('visibilitychange',hide)
    return ()=>{cancelled=true;clearInterval(timer);document.removeEventListener('visibilitychange',hide)}
  },[connected,v.paused,v.waiting,saved,drawing.done,v.cycle,send])
  function draw(event:PointerEvent<SVGSVGElement>,start=false) {
    if(!active||!event.isPrimary)return
    const svg=event.currentTarget
    if(start){
      if(draft.current.strokes.length>=180){setLimited(true);return}
      svg.setPointerCapture(event.pointerId)
      pointer.current=event.pointerId
      points.current=draft.current.strokes.reduce((n,s)=>n+s.points.length,0)
    }
    if(pointer.current!==event.pointerId)return
    if(points.current>=12000){setLimited(true);return}
    const bounds=svg.getBoundingClientRect()
    const unit=(p:number)=>Math.max(0,Math.min(1000,Math.round(p*1000/bounds.width)))
    const x=unit(event.clientX-bounds.left),y=unit(event.clientY-bounds.top)
    const strokes=[...draft.current.strokes]
    const line=start?{color,size,points:[]}:strokes.pop()
    if(!line)return
    const p=line.points
    if(p.length&&Math.hypot(p[p.length-2]-x,p[p.length-1]-y)<4)return
    points.current+=2
    strokes.push({...line,points:[...p,x,y]})
    change(strokes)
  }
  const plan=crest(team.index,team.name,v.slots!.map(()=>[]),slot)
  return <section className="draw-pad">
    <div className="draw-task"><img src={asImage(plan)} alt={'Mano vieta skyde – '+(slot+1)+' iš '+v.slots!.length}/><div><small>DALIS {slot+1} / {v.slots!.length}</small><h2>{instruction}</h2></div><Clock v={v}/></div>
    <div className="canvas">
      <svg role="img" aria-label="Piešimo laukas" viewBox="0 0 1000 1000"
        onPointerDown={e=>draw(e,true)} onPointerMove={e=>draw(e)}
        onPointerUp={()=>{pointer.current=undefined}} onPointerCancel={()=>{pointer.current=undefined}}>
        {drawing.strokes.map(({points,color,size},i)=><path key={i} d={pathData(points)} stroke={brush[color]} strokeWidth={size} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
      </svg>
    </div>
    {drawing.done?<div className="draw-done" role="status">{saved?'✓ Tavo dalis išsaugota. Laukiame kitų!':connected?'Siunčiama…':'Jungiamasi iš naujo…'}</div>:<>
      <div className="palette">{brush.slice(0,8).map((c,i)=>
        <button key={c} aria-label={palette[i]} aria-pressed={i===color} disabled={!active} onClick={()=>setColor(i)}>
          <span style={{background:c}}>{color===i&&<Check/>}</span>
        </button>)}</div>
      <div className="tools">
        {[16,36,72].map(n=><button key={n} disabled={!active} aria-label={'Storis '+n} aria-pressed={size===n} onClick={()=>setSize(n)}><i style={{width:Math.round(n*.3)+2}}/></button>)}
        <button disabled={!active} aria-pressed={color===8} onClick={()=>setColor(8)} aria-label="Trintukas"><Eraser/></button>
        <button aria-label="Atgal" disabled={!active||!drawing.strokes.length} onClick={()=>{setLimited(false);change(drawing.strokes.slice(0,-1))}}><RotateCcw/></button>
        <button aria-label="Išvalyti" disabled={!active||!drawing.strokes.length} onClick={()=>{if(confirm('Išvalyti visą piešinį?')){setLimited(false);change([])}}}><Trash2/></button>
      </div>
      <div className="draw-finish">
        <small aria-live="polite">{limited?'Lapas pilnas. Gali atšaukti potėpį.':localError?'Šiame įrenginyje nepavyko išsaugoti.':!drawing.rev?'Piešk pirštu':!connected?'Išsaugota telefone':saved?'✓ Išsaugota':'Siunčiama…'}</small>
        <button className="primary" disabled={!active} onClick={()=>change(drawing.strokes,true)}>Baigta <Check/></button>
      </div>
    </>}
  </section>
}
