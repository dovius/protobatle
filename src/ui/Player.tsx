import { useEffect, useRef, useState } from 'react'
import { Check, Crown, Flag, LockKeyhole, Pencil, Send as PaperPlane, Trophy, Users } from 'lucide-react'
import { familyId, familyNames, inLobby, type TeamView, type View } from '../shared/model.ts'
import { AnswerOptions, Board, Clock, Logo, Media, Name, Pairs, Rules, SaveCrest, Scene, Status, TeamIcon, Window, answerText, greeting, pictureTip, sorted, styleColor, type Props } from './common.tsx'
import { DrawingPad } from './Drawing.tsx'
import './phone.css'

function TeamBanner({team}:{team:TeamView}) {
  return <div className="team-banner" style={styleColor(team.index)}><Name t={team}/><span><Trophy/> {team.rank} vieta</span><b>{team.score} tšk.</b></div>
}
function Lobby({v,send,connected}:Props) {
  const me=v.me!
  const duel=v.demo&&v.people.length<=2
  return <>
    <div className="welcome"><span className="led"/> {v.demo&&'Demo · '}Prisijungei kaip <b>{me.name}</b></div>
    <Window title="Komandos" icon={<Users/>} tools={<span>{v.people.length} / {duel?2:30}</span>}>
      <div className="pad">
        <h2>{duel?(v.people.length<2?'Laukiame antro žaidėjo':'Abu prisijungėte!'):me.team?'Tavo komanda pažymėta':'Rinkis komandą'}</h2>
        <p>{duel?'Žaidžiant dviese kiekvienas turi savo komandą.':me.team?'Iki starto dar gali persigalvoti.':v.packId===familyId?'Susėskit po 3–5 iš skirtingų kartų arba palaukit burtų.':'Arba palauk burtų. Vietą gausi automatiškai.'}</p>
        <div className={duel?'team-list duel':'team-list'}>{v.teams.map(t=><button key={t.id} style={styleColor(t.index)} disabled={duel||!connected} aria-pressed={me.team===t.id} onClick={()=>send('choose',{team:t.id})}>
          <div><Name t={t}/>{!!t.members.length&&<small>{t.members.map(pid=>(t.captain===pid?'♛ ':'')+v.people.find(p=>p.id===pid)?.name).join(' · ')}</small>}</div>
          {t.id===me.team?<Check/>:<b>{t.members.length}</b>}
        </button>)}</div>
        {v.teams.some(t=>t.captain===me.id)&&<strong className="caption"><Crown/> Esi kapitonas. Rinksi komandos vardą.</strong>}
      </div>
    </Window>
    <div className="tips"><Rules v={v}/></div>
  </>
}
function Naming({v,send,team,connected}:Props&{team:TeamView}) {
  const captain=team.captain===v.me!.id
  const [name,setName]=useState('')
  const [sent,setSent]=useState('')
  const locked=!connected||!!v.paused||v.waiting
  const proposals=Object.entries(v.proposals??{})
  async function submit(value:string) {
    if(await send(captain?'name':'suggest',{name:value})){
      setSent(value);setName('')
    }
  }
  return <Window title="Komandos vardas" icon={<Pencil/>} tools={<Clock v={v}/>}>
    <div className="pad">
      <h2>{captain?'Tu renkiesi vardą!':'Pasiūlyk pavadinimą'}</h2>
      <p>{team.members.length===1?'Sugalvok savo komandos pavadinimą.':captain?'Įrašyk sutartą vardą arba pasirink komandos pasiūlymą.':'Kapitonas parinks vieną vardą iš visų pasiūlymų.'}</p>
      <form className="stack" onSubmit={e=>{e.preventDefault();submit(name)}}>
        <input aria-label="Komandos vardas" required maxLength={22} minLength={2} placeholder={'Pvz., '+(v.packId===familyId?familyNames[team.index]:'Pingas 999')} value={name} onChange={e=>setName(e.target.value)}/>
        <button className="primary" disabled={locked||name.trim().length<2}><PaperPlane/>{captain?'Patvirtinti vardą':'Siūlyti'}</button>
      </form>
      {sent&&<p className="accepted" role="status"><Check/> {captain?'Parinkta':'Pasiūlyta'} „{sent}“</p>}
      {team.members.length>1&&<>
        <h3>Pasiūlymai</h3>
        {proposals.length?proposals.map(([pid,text])=>captain?<button key={pid} className="soft" disabled={locked} onClick={()=>submit(text)}>{text} <Check/></button>:<p key={pid}>{text}</p>):<p>Dar laukiame idėjų.</p>}
      </>}
      <small>Nespėjus išrinkti, pavadinimą sugalvos kompiuteris.</small>
    </div>
  </Window>
}
export function PhoneQuestion({v,send,connected}:Props) {
  const q=v.question!,team=v.teams.find(t=>t.id===v.me?.team)!
  const [pending,setPending]=useState('')
  const [status,setStatus]=useState('')
  const [expired,setExpired]=useState(false)
  const original=useRef(v.vote)
  const disabled=!connected||!!v.paused||!v.eligible||expired||v.phase!=='question'
  useEffect(()=>{
    if(!v.deadline){setExpired(false);return}
    setExpired(false)
    const timer=setTimeout(()=>setExpired(true),Math.max(0,v.deadline-v.now))
    return ()=>clearTimeout(timer)
  },[v.deadline,v.now])
  useEffect(()=>{
    if(v.vote&&v.vote===pending) {setStatus(original.current?'Pakeista':'Balsas priimtas');original.current=v.vote;setPending('')}
  },[v.vote,pending])
  async function vote(choice:string) {
    if(pending||disabled||v.vote===choice)return
    setPending(choice)
    if(!(await send('vote',{choice,attemptId:v.attemptId})))setPending('')
  }
  const state=!connected?'Jungiamasi iš naujo…':!v.eligible?'Šįkart stebi':v.phase==='locked'||expired?'Laikas baigėsi':pending?'Siunčiama…':v.vote?(status||'Balsas priimtas'):'Pasirink atsakymą'
  return <div className="phone-question">
    <div className="question-top"><span>{v.tie?'Papildomas klausimas':v.round+' turas · '+v.number+' / '+v.count}</span><Clock v={v}/></div>
    <h2>{q.text}</h2>
    {q.clue&&<div className="clue">{q.clue}</div>}
    {q.media&&<Media m={q.media} zoom/>}
    <AnswerOptions v={v} onVote={vote} disabled={disabled||!!pending} choice={v.vote}/>
    <div className="voting-line"><span aria-live="polite">{v.vote&&!pending&&<Check/>}{state}</span><span><Users/> {team.voted}/{team.eligible}</span></div>
    {v.eligible&&v.vote&&!disabled&&<small>Iki užrakinimo gali pakeisti balsą.</small>}
    {!v.eligible&&!v.tie&&<small>Prisijungsi prie balsavimo nuo kito klausimo.</small>}
  </div>
}
export function PhoneAnswer({v,team}:{v:View,team:TeamView}){
  const q=v.question!
  const playoff=v.tie&&v.packId===familyId
  return <Window title={team.gained?(playoff?'Atsakėte teisingai!':'Taškas jūsų komandai!'):'Atsakymas'} icon={team.gained?<Trophy/>:<Flag/>} tools={<Clock v={v}/>}>
    <div className="pad">
      <div className="correct"><small>Teisingas atsakymas</small><h2>{answerText(v,q.correct)}</h2></div>
      <p>{q.explanation}</p>
      {q.reveal&&<Media m={q.reveal} zoom/>}{q.pairs!==undefined&&<Pairs v={v}/>}
      <div className="choice-lines">
        <div><small>Tu pasirinkai</small><strong>{v.vote?answerText(v,v.vote):'Nebalsavai'}</strong></div>
        <div><small>Komanda pasirinko</small><strong>{team.inactive?'Nedalyvavo':answerText(v,team.choice)}</strong></div>
      </div>
      <strong className="caption">{playoff?'Lygiųjų sprendimas':'Šįkart +'+(team.gained??0)} · Iš viso {team.score} tšk.</strong>
    </div>
  </Window>
}
function Stage({v,team}:Props&{team:TeamView}) {
  if(v.phase==='showcase'){
    const current=v.teams[v.showcase]
    return <section className="phone-stage" key={v.showcase}><h3>Herbų paradas · {v.showcase+1} / {v.teams.length}</h3>
      <TeamIcon t={current}/><h1>{current.name}</h1>{team.crest&&<SaveCrest team={team}/>}</section>
  }
  if(v.phase==='round')return <section className="phone-stage"><span className="kicker">{v.round} TURAS</span>
    <h1>{v.roundTitle}</h1>{v.intro&&<p>{v.intro}</p>}
    {v.packId===familyId&&v.round===1&&<strong>{pictureTip}</strong>}<TeamIcon t={team}/><Clock v={v}/></section>
  if(v.phase==='break'||v.phase==='final') {
    const final=v.phase==='final'
    const winners=sorted(v).filter(t=>t.rank===1)
    return <div className="stage-scores"><div className="question-top"><h2>{final?'Galutinė lentelė':'Pertrauka'}</h2>{!final&&<Clock v={v}/>}</div>
      {final&&<div className="phone-winners">{winners.map(t=><TeamIcon key={t.id} t={t}/>)}</div>}
      <Board v={v}/>
      {v.conversation&&<strong>{v.conversation}</strong>}
      {final&&v.packId===familyId&&<strong>{greeting}</strong>}
      {v.nextTitle&&!final&&<p>Toliau – „{v.nextTitle}“</p>}
      <SaveCrest team={team}/>
    </div>
  }
  return <section className="phone-stage"><LockKeyhole/><h2>{v.cancelled?'Klausimas anuliuotas':v.phase==='drawing'?'Komanda piešia herbą':'Ruošiame klausimą…'}</h2></section>
}
export function Player(props:Props){
  const {v}=props, team=v.teams.find(t=>t.id===v.me?.team)
  const drawing=v.phase==='drawing'&&!!v.slots
  return <main className={'phone'+(v.packId===familyId?' family':'')+(drawing?' drawing':'')}>
    <Scene festive={inLobby(v.phase)||v.phase==='final'}/>
    <div className="phone-inner">
      {inLobby(v.phase)?<Logo small/>:team&&!drawing&&<TeamBanner team={team}/>}
      <Status {...props}/>
      {inLobby(v.phase)?<Lobby {...props}/>:!team?<p>Laukiame komandos…</p>:
       v.phase==='naming'?<Naming {...props} team={team}/>:
       drawing?<DrawingPad {...props} team={team}/>:
       v.question&&['question','locked'].includes(v.phase)?<PhoneQuestion key={v.attemptId} {...props}/>:
       v.question?.correct?<PhoneAnswer v={v} team={team}/>:<Stage {...props} team={team}/>}
      {v.waiting&&<p className="waiting">Laukiame administratoriaus.</p>}
    </div>
  </main>
}
