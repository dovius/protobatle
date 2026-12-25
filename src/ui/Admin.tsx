import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronDown, Clock3, Crown, Download, FileClock, Gamepad2, History, ListChecks, LockKeyhole, LogOut, Monitor, Pause, Pencil, Play, Plus, Radio, RefreshCw, Settings2, Shuffle, SlidersHorizontal, Trash2, Upload, Users, Volume2 } from 'lucide-react'
import { actionNames, decisionNames, defaults, duringQuestion, familyId, inLobby, minimumPlayers, phaseNames, quantity, suggested, timeNames, type Phase, type TeamView, type Timings, type View } from '../shared/model.ts'
import { api, Clock, Logo, message, Name, Scene, sorted, styleColor, uuid, Window, type Props } from './common.tsx'
import { Editor } from './Editor.tsx'
import './admin.css'

function Section({title,icon,children,open=false}:{title:string,icon:ReactNode,children:ReactNode,open?:boolean}){
  return <details className="section" open={open||undefined}>
    <summary>{icon}{title}<ChevronDown/></summary>
    <div className="pad">{children}</div>
  </details>
}
function Pair({v}:Pick<Props,'v'>) {
  const [pin,setPin]=useState('')
  const [error,setError]=useState('')
  useEffect(()=>{if(v.tvOnline)setPin('')},[v.tvOnline])
  async function pair(){
    try{setPin((await api('admin/pair',{})).pin);setError('')}catch(e){setError(message(e))}
  }
  return <div className="pair">
    <div className="connections"><span><Monitor/><i className={'led '+(v.tvOnline?'':'away')}/> {v.tvOnline?'TV veikia':'TV neprijungtas'}</span>
      <span><Volume2/><i className={'led '+(v.volumeReady?'':'away')}/> {v.volumeReady?'Garsas įjungtas':'Be garso'}</span></div>
    {!v.tvOnline&&<button className="soft" onClick={pair}><Monitor/> Susieti TV</button>}
    {v.tvOnline&&!v.volumeReady&&<strong>Televizoriuje įjunk garsą.</strong>}
    {v.tvOnline&&<button className="link" onClick={()=>{if(confirm('Sugeneruoti naują kodą kitam TV? Susiejus kitą ekraną, ankstesnis neteks TV teisių.'))pair()}}>Susieti kitą TV</button>}
    {pin&&<div className="pair-pin"><small>Atverk TV adresą <a href="/tv" target="_blank" rel="noreferrer">/tv</a> ir įvesk per 5 min.</small><b>{pin}</b></div>}
    {error&&<p className="error">{error}</p>}
  </div>
}
function Members({v,send,t}:{v:View,send:Props['send'],t?:TeamView}){
  const members=t?t.members:v.people.filter(p=>!p.team).map(p=>p.id)
  const [editing,setEditing]=useState('')
  const [name,setName]=useState('')
  if(!t&&!members.length)return null
  return <div className="edit-team" style={styleColor(t?.index??0)}>
    {t?<div className="team-head"><Name t={t}/><b>{t.members.length}</b><button aria-label={'Pervadinti '+t.name} onClick={()=>{setName(t.name);setEditing(editing==='name'?'':'name')}}><Pencil/></button></div>:<h3>Laukia burtų</h3>}
    {t&&editing==='name'&&<form className="split" noValidate onSubmit={async e=>{e.preventDefault();if(await send('rename',{team:t.id,name}))setEditing('')}}>
      <input aria-label="Naujas pavadinimas" value={name} onChange={e=>setName(e.target.value)} minLength={2} maxLength={22} required/>
      <button><Check/> Keisti</button>
    </form>}
    {members.map(pid=>{
      const p=v.people.find(o=>o.id===pid)!
      return <div key={pid}>
      <button className="person" onClick={()=>setEditing(editing===pid?'':pid)} aria-expanded={editing===pid}>
        <i className={'led '+(p.online?'':'away')}/>{p.name}{pid===t?.captain&&<Crown/>}<ChevronDown/>
      </button>
      {editing===pid&&<div className="stack">
        <label>Perkelti į komandą<select disabled={v.demo&&v.people.length<=2} value={p.team} onChange={e=>send('move',{person:pid,team:e.target.value})}>
          {!t&&<option value="">Pasirink</option>}
          {v.teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}
        </select></label>
        {t&&pid!==t.captain&&<button onClick={()=>send('captain',{team:t.id,person:pid})}><Crown/> Skirti kapitonu</button>}
        {t&&(v.phase==='drawing'||!!t.crest)&&<button className="danger" onClick={()=>{
          const reason=prompt('Pašalinti šio žmogaus piešinį? Įrašyk priežastį.')
          if(reason&&confirm('Tikrai pašalinti?'))send('removeDrawing',{person:pid,reason})
        }}><Trash2/> Pašalinti piešinį</button>}
      </div>}</div>
    })}
  </div>
}
function changeGame(v:View,action:string,count?:number,selected?:string,packId?:string) {
  return api('admin/game',{gameId:v.gameId,control:v.admin!.control,commandId:uuid(),action,count,selected,packId})
}
function StartDemo({v,connected}:Pick<Props,'v'|'connected'>) {
  const [error,setError]=useState('')
  async function start(){
    if(!confirm('Sukurti trumpą „Demo“ partiją? Reikės bent 2 žaidėjų. Dabartinė partija bus išsaugota.'))return
    try {await changeGame(v,'demo')}catch(e){setError(message(e))}
  }
  return <>
    <button className="demo-link" aria-label="Demo" onClick={start} disabled={!connected}><Gamepad2/> Demo <span>2 turai · 6 klausimai</span></button>
    {error&&<p role="alert" className="error">{error}</p>}
  </>
}
function Dashboard({v,connected,send}:Props) {
  const a=v.admin!, lobby=inLobby(v.phase)
  const voting=v.phase==='question'
  const active=!lobby&&v.phase!=='final'
  const hasTV=connected&&v.volumeReady
  const total=v.teams.reduce((n,t)=>n+t.eligible,0)
  const votes=v.teams.reduce((n,t)=>n+t.voted,0)
  const required=minimumPlayers(v.demo,a.teamCount,v.packId)
  const family=v.packId===familyId
  const enough=v.people.length>=required
  return <>
    <Window title={v.demo?'Demo':v.rehearsal?'Repeticija':'Valdymas'} icon={<SlidersHorizontal/>} tools={<span className="admin-code">Kodas {v.code}</span>}>
      <div className="pad">
        <div className="question-top"><h2>{phaseNames[v.phase]}</h2>{active&&<Clock v={v}/>}</div>
        {!v.demo&&<strong>{a.packs.find(p=>p.id===(v.packId||''))?.title} · {quantity(v.roundCount,'turas')} · {quantity(v.totalQuestions,'klausimas')}</strong>}
        {duringQuestion(v.phase)&&<strong>{v.tie?'Papildomas klausimas':v.round+' turas · '+v.number+' / '+v.count} · Nebalsavo {total-votes}</strong>}
        {!connected&&<div className="warn">Jungiamasi iš naujo…</div>}
        {a.storageWarning&&<div role="alert" className="warn">{a.storageWarning}</div>}
        {v.paused&&<div className="warn">{v.paused}{duringQuestion(v.phase)&&<div>Priimta balsų – {votes} iš {total}.</div>}</div>}
        {v.waiting&&<strong>Laikas baigėsi. Galima tęsti.</strong>}
        <div className="admin-teams">
          {sorted(v).map(t=><div key={t.id} style={styleColor(t.index)}>
            <Name t={t}/><small>{duringQuestion(v.phase)?t.voted+'/'+t.eligible:v.phase==='drawing'?t.finished+'/'+t.parts:t.members.length} <Users/></small><b>{t.score} tšk.</b>
          </div>)}
        </div>
        <div className="split metrics"><strong><Users/> Prisijungę {v.people.filter(p=>p.online).length} / {v.demo?Math.max(required,v.people.length):v.people.length}</strong><span>{v.automatic?'Automatinė eiga':'Rankinė eiga'}</span></div>
        {lobby?<div className="stack">
          {v.demo&&<small>2 turai po 3 klausimus · apie 2 min. Telefonais nuskaitykite tą patį QR kodą arba įveskite partijos kodą. Žaisdami dviese gausite po komandą.</small>}
          {(!v.demo||v.people.length>2)&&<div className="split"><label>Komandų skaičius<select value={a.teamCount} onChange={e=>send('count',{count:Number(e.target.value)})}>
            <option value="0">Siūloma · {suggested(v.people.length,v.packId)}</option>
            {[2,3,4,5,6].map(n=><option key={n}>{n}</option>)}
          </select></label><button disabled={!enough||!connected} onClick={()=>{
            if(!v.people.some(p=>p.team)||confirm('Iš naujo burtais paskirstyti visus žaidėjus?'))send('shuffle',{count:a.teamCount})
          }}><Shuffle/> Burtai</button></div>}
          <button className="primary big" disabled={!hasTV||!enough} onClick={()=>send('begin')}><Play/> Pradėti</button>
          {!enough&&<small>Startui reikia bent {required} žaidėjų ir TV su garsu.</small>}
          {(v.demo||family)&&v.open&&<a href={'/?k='+v.code} target="_blank" rel="noreferrer">Prisijungti kaip žaidėjui</a>}
        </div>:active&&<div className="actions">
          <button className="primary" disabled={!connected||a.mediaError||!!v.paused&&!hasTV} onClick={()=>send(v.paused?'resume':'pause')}>{v.paused?<><Play/>Tęsti</>:<><Pause/>Pauzė</>}</button>
          <button disabled={!connected||v.waiting||v.phase==='loading'} onClick={()=>send('extend')}><Plus/>15 s</button>
          <button disabled={!connected||!voting||!!v.paused} onClick={()=>send('lock')}><LockKeyhole/>Užrakinti</button>
          <button disabled={!connected||v.phase!=='locked'||!!v.paused} onClick={()=>send('reveal')}>Rodyti atsakymą</button>
          <button disabled={!hasTV||voting||['locked','loading'].includes(v.phase)||!!v.paused} className="span soft" onClick={()=>send('next')}>{v.phase==='break'?'Baigti pertrauką':'Toliau'}<ArrowRight/></button>
          {v.canReplay&&<button className={a.mediaError?"span primary":"span"} disabled={!hasTV||!!v.paused&&!a.mediaError} onClick={()=>send('media')}><RefreshCw/> Kartoti mediją</button>}
        </div>}
        {!active&&v.demo===false&&<StartDemo v={v} connected={connected}/>}
        {v.phase==='final'&&v.demo&&<strong>Demo baigėsi. Savo partiją gali atidaryti skiltyje „Partijos ir repeticija“.</strong>}
        {v.phase==='final'&&a.reserves>0&&v.teams.filter(t=>t.rank===1).length>1&&<>
          <p>Lygiąsias gali palikti arba kviesti lyderius atsakyti į atsarginį klausimą.</p>
          <button className="primary" disabled={!hasTV||!a.reserves} onClick={()=>{if(confirm('Žaisti papildomą klausimą tik tarp lyderių?'))send('tie',{reason:'Lyderių lygiosios'})}}>Papildomas klausimas</button>
        </>}
        {!v.cancelled&&['break','final','results'].includes(v.phase)&&<button onClick={()=>send('review')} disabled={!hasTV||!!v.paused}>Vėl parodyti atsakymą be taškų</button>}
        <Pair v={v}/>
      </div>
    </Window>
    {!!a.pending.length&&<div className="section pad">
      <h3>Keičia telefoną</h3>
      {a.pending.map(p=><div key={p.id} className="stack">
        <strong>{v.people.find(u=>u.id===p.person)?.name} · {p.pin}</strong>
        <div className="split"><button onClick={()=>{if(confirm('Patikrinai numerį? Senasis įrenginys neteks prieigos.'))send('approve',{request:p.id})}}>Perduoti</button>
          <button onClick={()=>send('deny',{request:p.id})}>Atmesti</button></div>
      </div>)}
    </div>}
    <Section title={'Dalyviai ('+v.people.length+')'} icon={<Users/>}>
      <button onClick={()=>send('open')}>{v.open?'Uždaryti registraciją':'Atidaryti registraciją'}</button>
      {!lobby&&<small>Balsavimo komandos sudėtis keičiama nuo kito klausimo. Nupieštos dalys lieka ankstesniame herbe.</small>}
      {v.teams.map(t=><Members key={t.id} t={t} v={v} send={send}/>)}
      <Members v={v} send={send}/>
    </Section>
    <Section title="Eiga ir trukmės" icon={<Clock3/>}>
      <button onClick={()=>send('mode')}><Radio/> {v.automatic?'Įjungti rankinį režimą':'Įjungti automatinį režimą'}</button>
      <p>{v.rehearsal?'Repeticijoje naudojami sutrumpinti laikmačiai.':'Trukmės sekundėmis galios nuo kito etapo.'}</p>
      <form className="actions" noValidate onSubmit={e=>{e.preventDefault();const values=Object.fromEntries([...new FormData(e.currentTarget)].map(([k,val])=>[k,Number(val)]));send('timings',{values})}}>
        {(Object.keys(defaults) as (keyof Timings)[]).map(k=><label key={k}>{timeNames[k]}<input type="number" name={k} defaultValue={v.settings[k]} min={1} max={300} required/></label>)}
        <button className="span primary" disabled={v.rehearsal}>Išsaugoti trukmes</button>
      </form>
    </Section>
    <Corrections {...{v,send,connected}}/>
    <HistoryPanel v={v} connected={connected}/>
  </>
}
function Corrections({v,send}:Props) {
  const a=v.admin!
  const [team,setTeam]=useState('t1')
  const [amount,setAmount]=useState('1')
  const [sign,setSign]=useState(1)
  const delta=sign*Number(amount)
  const [why,setWhy]=useState('')
  const [qid,setQid]=useState('')
  function fix(action:string,prompt:string){
    if(why.trim().length<3)return
    if(confirm(prompt))send(action,{team,delta,reason:why}).then(ok=>{if(ok)setWhy('')})
  }
  const allowed=why.trim().length>=3
  const attempt=!!v.attemptId&&v.phase!=='round'
  return <Section title="Taisymai" icon={<Settings2/>}>
    <label>Priežastis<input value={why} onChange={e=>setWhy(e.target.value)} placeholder="Įrašas privačiame žurnale" maxLength={180}/></label>
    <label>Komanda<select value={team} onChange={e=>setTeam(e.target.value)}>{v.teams.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
    <div className="split">
      <label>Pokytis<select value={sign} onChange={e=>setSign(Number(e.target.value))}><option value={1}>Pridėti</option><option value={-1}>Atimti</option></select></label>
      <label>Taškų skaičius<input type="number" inputMode="numeric" min="1" max="100" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
    </div>
    <button disabled={!allowed||!Number.isInteger(delta)||Number(amount)<1||Number(amount)>100} onClick={()=>fix('score','Pakeisti komandos „'+v.teams.find(t=>t.id===team)?.name+'“ rezultatą ('+(delta>0?'+':'')+delta+')?')}>Pataisyti taškus</button>
    {a.undo&&<button disabled={!allowed} onClick={()=>fix('undo','Atšaukti '+a.undo+'?')}>Atšaukti {a.undo}</button>}
    {attempt&&<>
      <button className="danger" disabled={!allowed||v.cancelled} onClick={()=>fix('cancel','Anuliuoti klausimą ir jo taškus?')}>Anuliuoti klausimą</button>
      <button className="danger" disabled={!allowed||!a.reserves||!v.volumeReady} onClick={()=>fix('reserve','Anuliuoti dabartinį bandymą ir atversti atsarginį klausimą?')}>Pakeisti atsarginiu ({a.reserves})</button>
      <button className="danger" disabled={!allowed||!v.volumeReady} onClick={()=>fix('newAttempt','Anuliuoti ankstesnį rezultatą ir balsuoti už tą patį klausimą iš naujo?')}>Naujas bandymas</button>
    </>}
    {a.nextIds.length>0&&<><label>Dar nerodytas klausimas<select value={qid} onChange={e=>setQid(e.target.value)}>
      <option value="">Pasirink ID</option>{a.nextIds.map(k=><option key={k}>{k}</option>)}</select></label>
      <button disabled={!qid} onClick={()=>{if(confirm('Įkelti naujausią paskelbtą '+qid+' versiją į šią partiją?'))send('updateSlot',{qid})}}>Atnaujinti iš paskelbto paketo</button></>}
  </Section>
}
type GameRow={id:string,code:string,phase:Phase,updated:number,seq:number,rehearsal:number,demo:number,packId?:string}
function HistoryPanel({v,connected}:Pick<Props,'v'|'connected'>) {
  const [packId,setPackId]=useState(v.packId||'')
  const [size,setSize]=useState('15')
  const count=Number(size)
  const [games,setGames]=useState<GameRow[]>([])
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  async function load(){try{setGames(await api('admin/games'))}catch(e){setError(message(e))}}
  useEffect(()=>{load()},[v.gameId])
  async function switchGame(action:string,selected?:string){
    if(!confirm('Pereiti į kitą partiją? Dabartinė bus išsaugota.'))return
    try {await changeGame(v,action,count,selected,packId);setError('')}
    catch(e){setError(message(e))}
  }
  async function restore(file:File){
    if(!confirm('Atkurti į atskirą kopiją? Dabartinė partija nepasikeis.'))return
    try {
      await api('admin/restore',file);await load();setError('');setStatus('Kopija atkurta. Ją gali atidaryti iš sąrašo.')
    }catch(e){setError(message(e))}
  }
  return <Section title="Partijos ir repeticija" icon={<History/>}>
    <label>Rinkinys<select value={packId} onChange={e=>setPackId(e.target.value)}>
      {v.admin!.packs.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
    </select></label>
    <button className="soft" onClick={()=>switchGame('create')}><Plus/> Nauja partija</button>
    {(v.demo||v.demo===false&&!inLobby(v.phase)&&v.phase!=='final')&&<StartDemo v={v} connected={connected}/>}
    <p>Repeticijoje laikmačiai trumpi, o imituojami dalyviai piešia ir balsuoja patys.</p>
    <label>Imituojamų dalyvių skaičius<input type="number" inputMode="numeric" min={4} max={30} value={size} onChange={e=>setSize(e.target.value)}/></label>
    <button disabled={!Number.isInteger(count)||count<4||count>30} onClick={()=>switchGame('rehearsal')}><Play/> Paleisti repeticiją</button>
    <h3>Išsaugotos partijos</h3>
    {games.map(g=><div key={g.id} className="split"><span><b>{g.code}</b> {g.demo?'Demo':g.rehearsal?'Repeticija':'Žaidimas'}{!g.demo&&<> · {v.admin!.packs.find(p=>p.id===(g.packId||''))?.title}</>}<br/><small>{phaseNames[g.id===v.gameId?v.phase:g.phase]} · {new Date(g.updated).toLocaleDateString('lt-LT')}</small></span>
      <button disabled={g.id===v.gameId} onClick={()=>switchGame('select',g.id)}>{g.id===v.gameId?'Aktyvi':'Atidaryti'}</button></div>)}
    <label className="button file-picker"><Upload/> Atkurti iš archyvo (.pbt)<input type="file" accept=".pbt" onChange={e=>{if(e.target.files?.[0])restore(e.target.files[0]);e.target.value=''}}/></label>
    {error&&<p className="error">{error}</p>}{status&&<p className="accepted">{status}</p>}
  </Section>
}
const filterNames:Record<string,string>={roundId:'Turas',questionId:'Klausimas',teamId:'Komanda',playerId:'Dalyvis',type:'Veiksmas'}
type Journal={
  people:{name:string,id:string}[],teams:{name:string,id:string}[],filters:Record<string,string[]>,total:number,
  items:{seq:number,at:string,type:string,phase?:Phase,playerId:string,teamId:string,questionId:string,
    detail?:{previous?:string,choice?:string,reason?:string,change?:number,title?:string,old?:string,version?:string,qid?:string,request?:string,original?:string},
    decisions?:Record<string,{choice?:string,reason:string,decider?:string,counts:number[],points:number}>}[]
}
function Log({v}:ScreenProps) {
  const [journal,setJournal]=useState<Journal>()
  const [games,setGames]=useState<GameRow[]>([])
  const [query,setQuery]=useState<Record<string,string>>({gameId:v.gameId})
  const [offset,setOffset]=useState(0)
  const [status,setStatus]=useState('')
  const path='admin/log?'+new URLSearchParams(query)
  function load() {api(path+'&offset='+offset).then(setJournal).catch(e=>setStatus(message(e)))}
  useEffect(()=>{api('admin/games').then(setGames).catch(e=>setStatus(message(e)))},[])
  useEffect(load,[path,offset])
  const label=(k:string,id:string)=>k==='type'?actionNames[id]??id:k==='playerId'?journal?.people.find(p=>p.id===id)?.name:k==='teamId'?journal?.teams.find(t=>t.id===id)?.name??id:id
  return <Window title="Privatus žurnalas" icon={<FileClock/>}><div className="pad">
    <label>Partija<select value={query.gameId} onChange={e=>{setQuery({gameId:e.target.value});setOffset(0)}}>{games.map(g=><option key={g.id} value={g.id}>{g.code} · {phaseNames[g.phase]}</option>)}</select></label>
    <div className="actions">
      {Object.entries(filterNames).map(([k,n])=><label key={k}>{n}<select value={query[k]??''} onChange={e=>{setQuery({...query,[k]:e.target.value});setOffset(0)}}>
        <option value="">Visi</option>{journal?.filters[k].map(val=><option key={val} value={val}>{label(k,val)||val}</option>)}
      </select></label>)}
      <button onClick={load}><RefreshCw/>Atnaujinti</button>
    </div>
    <h3>Visos partijos eksportas</h3>
    <div className="actions">{[['jsonl','JSONL'],['csv','Balsai CSV'],['archive','Atkūrimo archyvas']].map(([f,n])=>
      <a className={'button '+(f==='archive'?'span soft':'')} href={'/api/'+path+'&format='+f} key={f} download><Download/>{n}</a>)}</div>
    <button onClick={()=>api(path+'&format=check').then(data=>setStatus('Būsena sutampa. Patikrinta įvykių – '+data.seq+'.')).catch(e=>setStatus(message(e)))}><ListChecks/>Patikrinti atkūrimą</button>
    {status&&<p role="status">{status}</p>}
    {journal&&<><h3>Įvykiai ({journal.total})</h3>
      {journal.items.map(row=><div className="event" key={row.seq}>
        <small>#{row.seq} · {new Date(row.at).toLocaleTimeString('lt-LT')} · {row.questionId}</small>
        <strong>{actionNames[row.type]||row.type} {row.phase&&'· '+phaseNames[row.phase]}</strong>
        <span>{label('playerId',row.playerId)} {row.teamId&&'· '+label('teamId',row.teamId)}</span>
        {!!(row.detail||row.decisions)&&<details><summary>Duomenys</summary>
          {row.decisions?Object.entries(row.decisions).map(([id,d])=><div key={id} className="decision"><b>{label('teamId',id)} · {d.choice?.toUpperCase()??'Neatsakė'}</b>
            <span>A–D · {d.counts.join(' / ')}</span><span>{decisionNames[d.reason]} {d.decider&&'· '+label('playerId',d.decider)}</span>
            {row.phase==='answer'&&<strong>+{d.points} tšk.</strong>}</div>):
            ['vote','changeVote','rejectedVote'].includes(row.type)?<p>{row.detail?.previous&&'Prieš tai '+row.detail.previous.toUpperCase()+' → '}{row.detail?.choice?.toUpperCase()} {row.detail?.reason}</p>:
            <div className="decision">
              {row.detail?.title&&<b>Atšaukta · {row.detail.title}</b>}
              {row.detail?.change&&<b>Taškų pokytis · {row.detail.change}</b>}
              {row.detail?.reason&&<span>{row.detail.reason}</span>}
              {row.detail?.version&&<span>{row.detail.qid} · {row.detail.old?.slice(0,10)} → {row.detail.version.slice(0,10)}</span>}
              {row.detail?.request&&<small>Prašymo ID · {row.detail.request}</small>}
              {row.detail?.original&&<small>Pradinė partija · {row.detail.original}</small>}
            </div>}
        </details>}
      </div>)}
      <div className="split"><button disabled={offset===0} onClick={()=>setOffset(offset-30)}>Naujesni</button><button disabled={offset+30>=journal.total} onClick={()=>setOffset(offset+30)}>Senesni</button></div></>}
  </div></Window>
}
type ScreenProps=Pick<Props,'v'>
export function Admin(props:Props){
  const [tab,setTab]=useState('dashboard')
  const {v}=props
  function select(name:string){
    if(name===tab)return
    if(name==='editor'&&!confirm('Čia matysi teisingus atsakymus. Atverti klausimų redagavimą?'))return
    if(tab==='editor'&&!confirm('Išeiti iš redaktoriaus? Nepaskelbti pakeitimai neišliks.'))return
    setTab(name);scrollTo({top:0})
  }
  return <main className={'control-page '+tab}><Scene/>
    <div className="admin-inner">
      <header><Logo small/><button aria-label="Atsijungti" onClick={async()=>{if(confirm('Atsijungti nuo valdymo?')){await api('admin/logout',{});location.reload()}}}><LogOut/></button></header>
      <nav className="admin-nav">{[['dashboard','Valdymas'],['journal','Žurnalas'],['editor','Klausimų redagavimas']].map(([name,label])=>
        <button key={name} onClick={()=>select(name)} aria-pressed={tab===name}>{label}</button>)}</nav>
      {tab==='dashboard'?<Dashboard key={v.gameId} {...props}/>:tab==='editor'?<Editor v={v}/>:<Log v={v}/>}
    </div>
  </main>
}
