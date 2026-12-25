import './validation.ts'
import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, KeyRound, LockKeyhole, Monitor, ShieldCheck, UserRound, Users } from 'lucide-react'
import { api, FamilyTitle, Logo, message, role, Scene, uuid, Window } from './common.tsx'
import { familyId, type Send, type View } from '../shared/model.ts'
import { Player } from './Player.tsx'
import { TV } from './TV.tsx'
import { Admin } from './Admin.tsx'
import './main.css'
import './family.css'

type Visitor={status:'join'|'pair'|'login'|'claim',pin?:string,demo?:boolean,packId?:string}
function Entry({visitor,reload}:{visitor:Visitor,reload:()=>void}) {
  const family=visitor.packId===familyId
  const [claim,setClaim]=useState(false)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [code,setCode]=useState(()=>new URLSearchParams(location.search).get('k')?.replace(/\D/g,'').slice(0,6)||'')
  const admin=role==='admin', player=role==='player', pairing=role==='tv'
  const title=admin?'Administratorius':pairing?'TV susiejimas':claim||visitor.status==='claim'?'Vietos perėmimas':visitor.demo?'Demo · Prisijungimas':'Prisijungimas'
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalid=event.currentTarget.querySelector<HTMLInputElement>('input:invalid')
    if(invalid) {
      invalid.focus()
      setError(invalid.name==='name'?'Įrašyk 2–18 ženklų slapyvardį.':invalid.name==='password'?'Įrašyk slaptažodį.':'Įvesk šešių skaitmenų kodą.')
      return
    }
    const values=Object.fromEntries(new FormData(event.currentTarget).entries())
    setError('');setBusy(true)
    try{
      const action=visitor.status==='claim'?'withdraw':claim?'claim':'join'
      await api(admin?'login':player?'join':'pair',{...values,action})
      if(action==='join')history.replaceState(null,'',location.pathname)
      if(action==='withdraw')setClaim(false)
      reload()
    }catch(e){setError(message(e))}
    finally{setBusy(false)}
  }
  return <main className={family?'entry family':'entry'}>
    <Scene festive/>
    <div className="entry-stack">
      <header className="branding">
        <Logo/>{family?<FamilyTitle/>:<div className="edition"><i/>✦ KALĖDOS 2026 ✦<i/></div>}
      </header>
      <div className="panel-wrap">
        <img className="disc" alt="" src="/art/disc.svg"/>
        <div className="pixel-pointer" aria-hidden/>
        <Window title={title} icon={admin?<ShieldCheck/>:pairing?<Monitor/>:<Users/>} className="entry-window">
        {visitor.status==='claim'?<form className="form" onSubmit={submit}><p>Parodyk administratoriui šį numerį ir palauk patvirtinimo.</p><h1>{visitor.pin}</h1>
          <small>Prašymas galioja 3 minutes.</small>
          {error&&<div role="alert" className="error">{error}</div>}
          <button disabled={busy}>Atšaukti prašymą</button></form>:
        <form className="form" noValidate onSubmit={submit}>
          {player&&<>{family&&!claim&&<p>Dalijatės telefonu? Užtenka vieno slapyvardžio. Balsuosite kartu.</p>}
          <label>Slapyvardis<div className="input-icon"><UserRound/><input required name="name" minLength={2} maxLength={18} placeholder={claim?'Ankstesnis slapyvardis':'Kaip tave vadinti?'} autoComplete="nickname" autoCapitalize="words"/></div></label>
          <label>Partijos kodas<div className="input-icon"><KeyRound/><input className="code-input" required name="code" value={code}
            onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} pattern="[0-9]{6}" maxLength={6} inputMode="numeric" autoComplete="off" placeholder="000000"/></div></label></>}
          {pairing&&<><p>Administratoriaus lange spausk „Susieti TV“. Įvesk ten rodomą vienkartinį kodą.</p>
            <label>TV susiejimo kodas<input required autoFocus name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" className="code-input"/></label></>}
          {admin&&<label>Slaptažodis<div className="input-icon"><LockKeyhole/><input autoComplete="current-password" type="password" name="password" placeholder="Administratoriaus slaptažodis" required/></div></label>}
          {error&&<div role="alert" className="error">{error}</div>}
          <button className="primary big" disabled={busy}>{busy?'Jungiamasi…':pairing?'Susieti TV':claim?'Prašyti perimti vietą':'Prisijungti'}<ArrowRight/></button>
          {player&&<button type="button" className="link" onClick={()=>{setClaim(!claim);setError('')}}>{claim?'Grįžti į prisijungimą':'Keiti telefoną? Perimk savo vietą'}</button>}
        </form>}
        </Window>
      </div>
      {player&&<p className="privacy"><LockKeyhole size={15}/> Balsus saugome rezultatams ir partijos atkūrimui.</p>}
    </div>
  </main>
}
function App() {
  const [data,setData]=useState<View|Visitor>()
  const [connected,setConnected]=useState(false)
  const [error,setError]=useState('')
  const [reloadId,update]=useState(0)
  const reload=useCallback(()=>update(n=>n+1),[])
  const last=useRef<View|undefined>(undefined)
  const [back,setBack]=useState(false)
  useEffect(()=>{
    let stopped=false,source:EventSource|undefined,lastPulse=Date.now(),timer:ReturnType<typeof setTimeout>
    const accept=(v:View)=>{
      if(stopped)return
      lastPulse=Date.now()
      if(last.current?.gameId===v.gameId&&last.current.seq>v.seq)return
      last.current=v; setData(v)
    }
    function retry() {
      if(stopped)return
      source?.close()
      clearTimeout(timer)
      setConnected(false)
      timer=setTimeout(start,1100)
    }
    async function start(){
      try {
        const d:Visitor|View=await api('state?role='+role)
        if(stopped)return
        if('status' in d){
          last.current=undefined
          setData(d)
          if(d.status==='claim')timer=setTimeout(start,1500)
          return
        }
        if(!last.current&&role==='player'&&reloadId===0)setBack(true)
        accept(d)
        source=new EventSource('/api/events?role='+role)
        source.onopen=()=>setConnected(true)
        source.onmessage=e=>accept(JSON.parse(e.data))
        source.addEventListener('pulse',()=>{lastPulse=Date.now()})
        source.addEventListener('reset',reload)
        source.onerror=retry
      }catch{retry()}
    }
    start()
    const pulse=setInterval(()=>{if(source?.readyState===EventSource.OPEN&&Date.now()-lastPulse>12000)retry()},2500)
    const wake=()=>{if(document.visibilityState==='visible'&&last.current)reload()}
    window.addEventListener('online',reload)
    window.addEventListener('offline',retry)
    window.addEventListener('pageshow',wake)
    document.addEventListener('visibilitychange',wake)
    return ()=>{
      stopped=true;source?.close();clearTimeout(timer);clearInterval(pulse)
      window.removeEventListener('online',reload);window.removeEventListener('offline',retry)
      window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',wake)
    }
  },[reload,reloadId])
  useEffect(()=>{if(error||back){const t=setTimeout(()=>{setError('');setBack(false)},3800);return()=>clearTimeout(t)}},[error,back])
  const send:Send=useCallback(async(action,args={})=>{
    const v=last.current
    if(!v)return false
    const payload={gameId:v.gameId,attemptId:v.attemptId,cycle:v.cycle,control:v.admin?.control,commandId:uuid(),action,...args}
    try {
      await api('cmd?role='+role,payload)
      return true
    }catch(e){setError(message(e));return false}
  },[])
  if(!data)return <main className="entry"><Scene/><Logo/><p>Jungiamasi…</p></main>
  if('status' in data)return <Entry visitor={data} reload={reload}/>
  const props={v:data,send,connected}
  return <>{role==='tv'?<TV {...props}/>:role==='admin'?<Admin {...props}/>:<Player key={data.gameId} {...props}/>}
   {(error||back&&connected&&!data.paused)&&<div className={'toast'+(error?' warning':'')} role="status">{error||'Smagu, kad grįžai, '+data.me?.name+'!'}</div>}</>
}
createRoot(document.getElementById('app')!).render(<App/>)
