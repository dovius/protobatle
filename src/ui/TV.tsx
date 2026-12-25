import { useState } from 'react'
import { ArrowRight, Check, Coffee, Crown, AudioLines as EQ, Flag, LockKeyhole, Maximize, Music, Play, QrCode, Trophy, Users, Volume2, X } from 'lucide-react'
import { duringQuestion, familyId, inLobby, phaseNames, quantity, type View } from '../shared/model.ts'
import { AnswerOptions, Board, Clock, Equalizer, FamilyTitle, Logo, Media, Name, Pairs, Scene, TeamIcon, Window, greeting, pictureTip, sorted, styleColor, type Props } from './common.tsx'
import { useTV } from './audio.ts'
import './tv.css'

type Screen={v:View}
function Ribbon({v}:{v:View}) {
  return <div className="tv-ribbon">
    <span><span className="led"/> {v.demo?'Demo':v.rehearsal?'Repeticija':'Prisijungta'}</span><Logo small/>
    <span>{v.code.replace(/^(...)/,'$1 ')}</span>
  </div>
}
function Lobby({v}:Screen) {
  const family=v.packId===familyId
  const members=v.people.length
  const rows=members>18?' dense':members>10?' many':''
  return <div className="tv-lobby">
    <header><Logo/>{family?<FamilyTitle/>:<div className="tv-edition"><span>✦</span> KALĖDOS 2026 <span>✦</span></div>}</header>
    <div className="lobby-content">
      <section className="qr-card">
        <h2><QrCode/> {v.open?'Nuskaityk ir prisijunk':'Registracija uždaryta'}</h2>
        <img src={'/api/qr?role=tv&game='+v.gameId} alt="Prisijungimo QR kodas"/>
        <strong>{v.url.replace(/^https?:\/\//,'')}</strong>
        <div className="code-box"><span>Kodas</span> {v.code.replace(/^(...)/,'$1 ')}</div>
      </section>
      <div className="party">
        <Window title={'Prisijungė '+members} tools={<span className="signal"><span className="led"/> {v.demo?'Demo':v.rehearsal?'Repeticija':'Tinkle'}</span>}>
          {!members?<div className="no-players"><img src={family?'/art/sodyba.svg':'/art/disc.svg'} alt=""/><h2>Kas pirmas?</h2>
           <p>Nuskaityk QR kodą telefonu<br/>ir įrašyk slapyvardį.</p></div>:
          <div className={'guests'+rows+(v.people.some(p=>p.name.length>14)?' wide':'')}>{v.people.map(p=>{
            const t=v.teams.find(t=>t.id===p.team)
            return <div className="guest" key={p.id} style={styleColor(t?.index??0)}>
              {t?<span className="tag">{t.captain===p.id?<Crown/>:t.index+1}</span>:<i className={'led '+(p.online?'':'away')}/>}
              <strong>{p.name}</strong>
            </div>
          })}</div>}
          <div className="lobby-teams">{v.teams.map(t=><div key={t.id} style={styleColor(t.index)}><TeamIcon t={t}/> {v.teams.length<=3?t.name:t.index+1} <b>{t.members.length}</b></div>)}</div>
        </Window>
        {family?<div className="tv-tips">
          <strong>Tartis galima. Skambinti giminėms nėra prasmės. Visi čia.</strong>
          <div><Trophy/> {quantity(v.roundCount,'turas')} · {quantity(v.totalQuestions,'klausimas')} · teisingai +1 · greitis nesvarbus</div>
        </div>:<div className="tv-tips">
          {v.demo&&members<=2?<>
            <div><Users/> {members===2?'Abu prisijungėte! Valdyme spauskite „Pradėti“.':'Dvikovai reikia dviejų žaidėjų su telefonais.'}</div>
            <div><Crown/> Kiekvienas turi savo komandą ir balsuoja už ją.</div>
          </>:<>
            <div><Users/> Balsuok telefonu · komandos atsakymą lemia dauguma.</div>
            <div><Crown/> Jei lygu, sprendžia kapitonas, paskui narių eilė.</div>
          </>}
          <div><Trophy/> {quantity(v.roundCount,'turas')} · {v.demo?quantity(v.totalQuestions,'klausimas'):'teisingai +1'} · greitis nesvarbus</div></div>}
      </div>
    </div>
  </div>
}
function Building({v}:Screen) {
  const naming=v.phase==='naming'
  const duel=v.demo&&v.people.length===2
  const rows=naming&&v.teams.some(t=>t.members.length>7)
  return <div className="tv-build">
    <Ribbon v={v}/><div className="phase-title"><h1>{naming?'Kaip vadinsitės?':'Piešiame herbus!'}</h1><Clock v={v}/></div>
    <p>{duel?(naming?'Kiekvienas telefone įrašykite savo komandos vardą.':'Nupieškite po ženklą savo komandos herbui.'):naming?'Visi siūlo pavadinimus telefonu, kapitonas išrenka vieną.':v.packId===familyId?'Žvilgtelėkit į telefoną. Kiekvienas piešia savo herbo dalį.':'Kiekvienas piešia savo dalį. Sutarsit, kur bus karūna?'}</p>
    <div className={'team-build '+(rows?'roster-rows':'count-'+v.teams.length)}>{v.teams.map(t=>
      <div key={t.id} style={styleColor(t.index)}>
        <Name t={t}/>
        {naming?<div className="team-roster">{t.members.map(pid=><span key={pid}>{t.captain===pid&&<Crown/>} {v.people.find(p=>p.id===pid)?.name}</span>)}</div>:
          <div className="progress"><b>{t.finished} / {t.parts}</b><div>{Array.from({length:t.parts},(_,i)=><i key={i} className={i<t.finished?'done':''}/>)}</div></div>}
      </div>)}</div>
    </div>
}
function Intro({v}:Screen) {
  const t=v.teams[v.showcase]
  if(v.phase==='showcase')return <div className={'showcase'+(t.members.length>10?' large':'')} key={t.id} style={styleColor(t.index)}>
    <div className="sunburst"/><h3>HERBŲ PARADAS · {v.showcase+1} / {v.teams.length}</h3>
    <TeamIcon t={t}/><h1>{t.name}</h1><p>{t.members.map(pid=>v.people.find(p=>p.id===pid)?.name).join(' · ')}</p>
  </div>
  return <div className="round-card" key={v.round}>
    <div className="sunburst"/><img src={v.packId===familyId?'/art/siaudine.svg':'/art/disc.svg'} alt=""/>
    <div className="kicker"><Equalizer/> {v.round} TURAS</div><h1>{v.roundTitle}</h1>
    <p>{v.intro||quantity(v.count,'klausimas')+' · Už kiekvieną teisingą atsakymą +1'}</p>
    {v.packId===familyId&&v.round===1&&<strong>{pictureTip}</strong>}
  </div>
}
function GameBar({v}:Screen) {
  return <div className="game-bar">
    <b>{v.tie?'LYGIOSIOS':v.round+' TURAS'}</b>
    <strong>{v.tie?'Papildomas klausimas':v.roundTitle}</strong>
    <span>{v.phase==='locked'?<><LockKeyhole/> Užrakinta</>:v.phase==='answer'?'Atsakymas':v.phase==='results'?'Rezultatai':'Klausimas'}{!v.tie&&' '+v.number+' / '+v.count}</span>
    <Clock v={v}/>
  </div>
}
function TeamScores({v}:Screen){
  return <div className={'tv-scores size-'+v.teams.length}>{sorted(v).map(t=>
    <div key={t.id} style={styleColor(t.index)} className={t.rank===1?'leader':''}>
      <TeamIcon t={t}/><div><strong>{t.name}</strong>
      <span>{t.inactive?'Stebi':<><Users/> {t.voted}/{t.eligible}</>}{t.rank===1&&<Crown/>}</span></div><b>{t.score}</b>
    </div>)}</div>
}
export function TVQuestion({v}:Screen){
  const q=v.question!,hasMedia=!!q.media
  return <div className={'tv-question'+(hasMedia?' with-media':'')+(v.phase==='locked'?' locked':'')}>
    <GameBar v={v}/>
    <div className="question-content">
      <div><h1 className={q.text.length>126?'long':''}>{q.text}</h1>
        {q.clue&&<div className="clue">{q.clue}</div>}</div>
      {q.media&&<div className="tv-media" key={v.mediaReplay}>
        {q.media.kind==='image'?<Media m={q.media}/>:<div className="audio-clue"><img src="/art/disc.svg" alt=""/>
        <div><Music/> Dabar groja <Equalizer/></div></div>}
      </div>}
    </div>
    <AnswerOptions v={v}/>
    <TeamScores v={v}/>
  </div>
}
function TVAnswer({v}:Screen){
  const q=v.question!
  const correct=q.options.find(o=>o.id===q.correct)!
  return <div className="tv-answer">
    <GameBar v={v}/>
    <div className="result-layout">
      <div className="explain">
        <h2>{q.text}</h2>
        <div className={'correct-option opt-'+correct.id}><b className="letter">{correct.id.toUpperCase()}</b><strong>{correct.text}</strong><Check/></div>
        <p>{q.explanation}</p>
        {q.reveal&&<div className="answer-media" key={v.mediaReplay}><Media m={q.reveal}/></div>}
        {q.pairs!==undefined&&<Pairs v={v}/>}
      </div>
      <div className="result-teams">
        <div className="leader-ticker">{v.leadersChanged?<><Equalizer/> Pasikeitė lyderiai!</>:<><Trophy/> Komandų rezultatai</>}</div>
        <div className="result-list">{sorted(v).map(t=>
          <div key={t.id} className={'team-result'+(t.rank===1?' first':'')} style={styleColor(t.index)}>
            <Name t={t}/>
            <span className={'pick '+(t.choice?'opt-'+t.choice:'none')}>{t.inactive?'Stebi':t.choice?.toUpperCase()??'Neatsakė'}</span>
            <b className={t.gained?'point':''}>{v.packId===familyId&&v.tie?(t.gained?'✓':'–'):'+'+(t.gained??0)}</b><strong>{t.score}</strong>
          </div>)}</div>
      </div>
    </div>
  </div>
}
function Break({v}:Screen){
  return <div className="tv-break">
    <div className="phase-title"><h1><Coffee/> {v.round} turo rezultatai</h1><Clock v={v}/></div>
    <Board v={v}/>{v.conversation&&<p>{v.conversation}</p>}
    <div className="up-next"><Equalizer/> Kitas turas <ArrowRight/> {v.nextTitle}</div>
  </div>
}
function Final({v}:Screen){
  const family=v.packId===familyId
  const first=sorted(v).filter(t=>t.rank===1)
  const podium=family?sorted(v):sorted(v).slice(0,Math.max(3,first.length))
  const rest=sorted(v).slice(podium.length)
  if(podium.length>=2) {
    const center=family?Math.floor((podium.length-1)/2):1
    podium.splice(center,0,podium.shift()!)
  }
  return <div className="finale">
    <div className="sunburst"/><div className="kicker">✦ PROTOBETLAS.EXE · {v.demo?'DEMO':family?'ŠEIMOS KALĖDOS 2026':'KALĖDOS 2026'} ✦</div>
    <h1><Trophy/> {first.length>1?'Pirmą vietą dalijasi':v.demo?'„Demo“ nugalėtojai':'Vakaro čempionai'}</h1>
    <div className={'podium size-'+podium.length}>
      {podium.map(t=><div key={t.id} className={'pod rank-'+t.rank} style={styleColor(t.index)}>
        <TeamIcon t={t}/><div className="pod-info"><h2>{t.name}</h2><p>{t.score}{family?' / '+v.totalQuestions:' tšk.'}</p></div><div className="pod-rank">{t.rank}</div>
      </div>)}
    </div>
    {!!rest.length&&<div className="rest">{rest.map(t=><div key={t.id}><b>{t.rank}.</b><Name t={t}/> {t.score} tšk.</div>)}</div>}
    {family&&<p>{greeting}</p>}
  </div>
}
export function TVSurface({v}:Screen){
  if(inLobby(v.phase))return <Lobby v={v}/>
  if(v.phase==='naming'||v.phase==='drawing')return <Building v={v}/>
  if(v.phase==='showcase'||v.phase==='round')return <Intro v={v}/>
  if(v.phase==='break')return <Break v={v}/>
  if(v.phase==='final')return <Final v={v}/>
  if(v.cancelled)return <div className="tv-message"><Flag/> Klausimas anuliuotas</div>
  if(!v.question)return null
  if(v.question.correct)return <TVAnswer v={v}/>
  const loading=v.phase==='loading'
  return <>{loading&&<div className="tv-message"><Equalizer/> Ruošiame klausimą…</div>}
    {!(loading&&v.paused)&&<div className={loading?'preload':'tv-stage'}><TVQuestion v={v}/></div>}</>
}
export function TV(props:Props){
  const {v,connected}=props
  const audio=useTV(props)
  const [tools,setTools]=useState(false)
  const volume=<label className="volume"><Volume2/><input aria-label="Garsumas" type="range" min=".05" max="1" step=".01" value={audio.volume} onChange={e=>audio.setVolume(Number(e.target.value))}/>{Math.round(audio.volume*100)} %</label>
  return <main className={v.packId===familyId?'tv family':'tv'} onErrorCapture={event=>{
    if(v.packId!==familyId&&v.phase==='question'&&!v.paused&&event.target instanceof HTMLImageElement&&event.target.closest('.tv-media'))
      props.send('mediaError',{cycle:v.cycle})
  }}>
    <Scene festive={!audio.ready||inLobby(v.phase)||v.phase==='final'}/>
    {!audio.ready?<div className="tv-start"><Logo/><Window title="Vaizdo ir garso patikra" icon={<EQ/>}>
      <div className="pad">
        <h2>Ar įskaitai nuo sofos?</h2><div className="swatches">{['A','B','C','D'].map(l=><b className={'opt-'+l.toLowerCase()} key={l}>{l}</b>)}</div>
        <p>Įjungus nuskambės keturios natos. Garsumą vėliau reguliuok viršutiniame dešiniajame kampe.</p>
        {volume}<button disabled={!connected} className="primary big" onClick={audio.enable}><Play/>Įjungti garsą ir pradėti</button>
        {audio.error&&<p className="error">{audio.error}</p>}
      </div>
    </Window></div>:
    <><div className="tv-frame"><div className="safe"><TVSurface v={v}/></div>
    {(!connected||v.paused)&&<div className="tv-overlay"><div><h1>{v.paused?'Pauzė':'Jungiamasi iš naujo…'}</h1>
      {v.paused&&<><p>{phaseNames[v.phase]}{duringQuestion(v.phase)&&(v.tie?' · Lygiosios':' · '+v.number+' / '+v.count)}</p><Clock v={v}/><p>{v.paused}</p></>}</div></div>}
    {v.waiting&&<span className="manual">Rankinis režimas · laukiame</span>}</div>
    <div className={'tv-tools'+(tools?' open':'')}>
      {tools&&<>{volume}<button onClick={()=>audio.sound?.play('ready')}>Patikrinti</button>
        <button aria-label="Visas ekranas" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}><Maximize/></button></>}
      <button aria-label={tools?'Uždaryti':'Garsas ir vaizdas'} onClick={()=>setTools(!tools)}>{tools?<X/>:<Volume2/>}</button>
    </div></>}
  </main>
}
