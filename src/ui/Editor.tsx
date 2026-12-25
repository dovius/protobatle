import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Copy, Pencil, Upload } from 'lucide-react'
import { allQuestions, mediaInfo, packSchema, validationError, type Pack, type Question } from '../shared/content.ts'
import { familyId, type PublicMedia, type View } from '../shared/model.ts'
import { api, message, uuid, Window } from './common.tsx'
import { TVSurface } from './TV.tsx'
import { PhoneAnswer, PhoneQuestion } from './Player.tsx'

type Edition={pack:Pack,version:string,published:string,versions:string[]}
function fields(q?:Question):Record<string,string|number|undefined|null> {
  if(!q)return {}
  return {
    'Tema':q.topic,'Sunkumas':{easy:'Lengvas',medium:'Vidutinis',hard:'Sunkus'}[q.difficulty],
    'Tipas':q.kind==='gifts'?'Dovanų poros':'Vienas atsakymas','Sekundės':q.seconds,
    'Formuluotė':q.question,'Užuomina':q.clue,
    ...Object.fromEntries(q.options.map(o=>['Variantas '+o.id.toUpperCase(),o.text])),
    'Teisingas variantas':q.correctOptionId.toUpperCase(),'Paaiškinimas':q.explanation,
    'Klausimo medija':q.media,'Atsakymo vaizdas':q.reveal,'Kaip patikrinta':q.verification.detail,
    'Šaltiniai':q.verification.urls?.join(' ')
  }
}
function Preview({v,q,pack,version,answer}:{v:View,q:Question,pack:Pack,version:string,answer:boolean}){
  const round=pack.rounds.findIndex(r=>r.questions.includes(q))
  function media(file:string):PublicMedia {
    return {alt:pack.media[file]?.alt??'',kind:file.endsWith('.wav')?'audio':'image',url:'/api/admin/asset/'+version+'/'+file}
  }
  const now=Date.now()
  const sample:View={
    ...v,packId:pack.id,paused:'',waiting:false,deadline:now+(answer?v.settings.answer:q.seconds)*1000,now,tie:false,cancelled:false,eligible:true,leadersChanged:false,
    round:Math.max(round,0)+1,roundTitle:pack.rounds[round]?.title??'Atsarginiai',phase:answer?'answer':'question',
    number:round<0?1:pack.rounds[round].questions.indexOf(q)+1,count:pack.rounds[round]?.questions.length||pack.reserve.length,
    teams:v.teams.map(t=>({...t,eligible:5,voted:3,inactive:false,score:t.score+Number(answer),gained:Number(answer),choice:answer?q.correctOptionId:null})),
    me:{id:'demo',name:'Pavyzdys',team:v.teams[0].id,online:true},
    question:{
      id:q.id,text:q.question,clue:q.clue,options:q.options,media:q.media?media(q.media):undefined,
      ...(answer?{explanation:q.explanation,correct:q.correctOptionId,reveal:q.reveal?media(q.reveal):undefined,...(q.kind==='gifts'?{pairs:6,odd:true}:{})}:{})
    }
  }
  return <section className={pack.id===familyId?'preview family':'preview'}>
    <h3>TV</h3>
    <div className="tv-frame"><div className="safe"><TVSurface v={sample}/></div></div>
    {q.media?.endsWith('.wav')&&<audio controls src={media(q.media).url}/>}
    <h3>Telefonas</h3>
    <div className="phone">{answer?<PhoneAnswer v={sample} team={sample.teams[0]}/>:<PhoneQuestion v={sample} send={async()=>false} connected/>}</div>
  </section>
}
export function Editor({v}:{v:View}){
  const [base,setBase]=useState<Edition>()
  const [original,setOriginal]=useState<Pack>()
  const [draft,setDraft]=useState<Pack>()
  const [selected,setSelected]=useState('')
  const [answer,setAnswer]=useState(false)
  const [error,setError]=useState(''),[status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  const [swapId,setSwapId]=useState('')
  async function load(version='',keep='') {
    try{
      const data:Edition=await api('admin/pack?version='+version)
      const live=data.version===data.published?data:await api('admin/pack?version='+data.published)
      setBase(data);setDraft(data.pack);setOriginal(live.pack);setSwapId('')
      setSelected(allQuestions(data.pack).find(q=>q.id===keep)?.id??data.pack.rounds[0].questions[0].id)
      setError('');setStatus('')
    }catch(e){setError(message(e))}
  }
  useEffect(()=>{load(v.admin!.packs.find(p=>p.id===v.packId)?.version)},[])
  if(!base||!draft||!original)return <p className="waiting">{error||'Atveriama…'}</p>
  const all=allQuestions(draft)
  const q=all.find(o=>o.id===selected)!
  const group=draft.rounds.find(r=>r.questions.includes(q))
  const list=group?.questions??draft.reserve
  const idx=list.indexOf(q)
  const parsed=packSchema.safeParse(draft)
  const prior=allQuestions(original)
  const differences=all.filter(o=>JSON.stringify(o)!==JSON.stringify(prior.find(p=>p.id===o.id)))
  const removed=prior.filter(p=>!all.some(o=>o.id===p.id))
  const changed=JSON.stringify(original)!==JSON.stringify(draft)
  function edit(update:(p:Pack,field:Question,items:Question[])=>void){
    const p=structuredClone(draft!)
    const items=p.rounds.find(r=>r.id===group?.id)?.questions??p.reserve
    update(p,items[idx],items)
    setDraft(p);setStatus('')
  }
  function change(values:Partial<Question>){edit((_,field)=>Object.assign(field,values))}
  async function upload(file:File,key:'media'|'reveal'){
    if(file.size>5*1024*1024){setError('Failo dydis negali viršyti 5 MB.');return}
    const alt=prompt('Trumpas neutralus vaizdo arba garso aprašas')
    if(!alt)return
    const origin=prompt('Kas sukūrė failą?')
    if(!origin)return
    const license=prompt('Kokiu leidimu jį naudoji?')
    if(!license)return
    const info=mediaInfo.safeParse({alt,origin,license})
    if(!info.success){setError(validationError(info.error));return}
    setBusy(true)
    try{
      const {name}=await api('admin/upload',file)
      if(key==='reveal'&&name.endsWith('.wav')){setError('Atskleidimui reikia paveikslo.');return}
      edit((p,field)=>{p.media[name]=info.data;field[key]=name})
      setError('')
    }catch(e){setError(message(e))}
    finally{setBusy(false)}
  }
  function swap(other?:string){
    if(!other)return
    edit((pack,field)=>{
      const target=allQuestions(pack).find(k=>k.id===other)!
      const previous={...field}
      Object.keys(field).forEach(k=>Reflect.deleteProperty(field,k))
      Object.assign(field,target,{id:previous.id})
      Object.keys(target).forEach(k=>Reflect.deleteProperty(target,k))
      Object.assign(target,previous,{id:other})
    })
  }
  async function publish(){
    if(!confirm('Paskelbti šią versiją naujoms partijoms? Vykstančios partijos turinys liks tas pats.'))return
    setBusy(true)
    try{
      const info=await api('admin/publish',{base:base!.version,published:base!.published,pack:draft})
      await load(info.version,selected)
      setStatus('Paskelbta versija '+info.version.slice(0,10)+'.')
    }catch(e){setError(message(e))}
    finally{setBusy(false)}
  }
  return <div className="editor-grid">
    <Window title="Klausimų redagavimas" icon={<Pencil/>}><div className="pad">
      <label>Rinkinys<select value={base.pack.id||''} disabled={busy} onChange={e=>{
        if(!changed||confirm('Atmesti juodraštį ir atverti kitą rinkinį?'))load(v.admin!.packs.find(p=>p.id===e.target.value)?.version)
      }}>{v.admin!.packs.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <label>Versija<select value={base.version} disabled={busy} onChange={e=>{
        if(!changed||confirm('Atmesti juodraštį ir atverti kitą versiją?'))load(e.target.value,selected)
      }}>{base.versions.map(key=><option key={key} value={key}>{key.slice(0,12)} {key===base.published?'· paskelbta':''}</option>)}</select></label>
      <label>Klausimas<select value={q.id} disabled={busy} onChange={e=>{setSelected(e.target.value);setSwapId('')}}>
        {all.map(item=><option key={item.id} value={item.id}>{item.id} · {item.topic}</option>)}
      </select></label>
      <div className="split">
        <button aria-label="Sukeisti su ankstesniu" disabled={idx===0} onClick={()=>swap(list[idx-1]?.id)}><ArrowUp/></button>
        <button aria-label="Sukeisti su kitu" disabled={idx===list.length-1} onClick={()=>swap(list[idx+1]?.id)}><ArrowDown/></button>
        <button disabled={draft.reserve.length>=30} onClick={()=>{
          const copy='kopija-'+uuid().slice(0,8)
          edit((p,field)=>p.reserve.push({...structuredClone(field),id:copy}));setSelected(copy)
        }}><Copy/> Kopijuoti į atsargą</button>
      </div>
      <div className="split"><select aria-label="Sukeisti su" value={swapId} onChange={e=>setSwapId(e.target.value)}>
        <option value="">Sukeisti su…</option>{all.filter(o=>o!==q).map(o=><option key={o.id}>{o.id}</option>)}
      </select><button disabled={!swapId} onClick={()=>swap(swapId)}>Sukeisti</button></div>
      {group&&<label>Turo pavadinimas<input maxLength={50} value={group.title} onChange={e=>edit(p=>{p.rounds.find(r=>r.id===group.id)!.title=e.target.value})}/></label>}
      <label>Tema<input value={q.topic} maxLength={60} onChange={e=>change({topic:e.target.value})}/></label>
      <div className="split"><label>Sunkumas<select value={q.difficulty} onChange={e=>change({difficulty:e.target.value as Question['difficulty']})}>
        <option value="easy">Lengvas</option><option value="medium">Vidutinis</option><option value="hard">Sunkus</option></select></label>
        <label>Sekundės<input type="number" value={q.seconds} min={10} max={60} onChange={e=>change({seconds:Number(e.target.value)})}/></label></div>
      <label>Tipas<select value={q.kind} onChange={e=>change({kind:e.target.value as Question['kind']})}><option value="choice">Vienas atsakymas</option><option value="gifts">Dovanų poros</option></select></label>
      {q.kind==='gifts'&&<small>Palik skaičių 15. Prieš klausimą serveris sukurs variantus ir paaiškinimą pagal tikrą dalyvių skaičių.</small>}
      <label>Formuluotė<textarea value={q.question} maxLength={196} onChange={e=>change({question:e.target.value})}/></label>
      <label>Užuomina<input maxLength={36} value={q.clue??''} onChange={e=>change({clue:e.target.value||undefined})}/></label>
      {q.options.map((o,i)=><div className="edit-choice" key={o.id}>
        <button className={'opt-'+o.id} aria-label={'Pažymėti teisingą '+o.id.toUpperCase()} aria-pressed={q.correctOptionId===o.id} onClick={()=>change({correctOptionId:o.id})}>{o.id.toUpperCase()}{q.correctOptionId===o.id&&<Check/>}</button>
        <input aria-label={'Variantas '+o.id} value={o.text} maxLength={54} onChange={e=>edit((_,field)=>{field.options[i].text=e.target.value})}/>
      </div>)}
      <label>Paaiškinimas<textarea value={q.explanation} maxLength={208} onChange={e=>change({explanation:e.target.value})}/></label>
      <label>Kaip patikrinta<textarea value={q.verification.detail} onChange={e=>change({verification:{...q.verification,detail:e.target.value}})}/></label>
      <label>Šaltiniai, po vieną adresą eilutėje<textarea value={q.verification.urls?.join('\n')??''} onChange={e=>{
        const urls=e.target.value.split('\n')
        change({verification:{detail:q.verification.detail,type:e.target.value?'source':'derivation',urls:e.target.value?urls:undefined}})
      }}/></label>
      {(['media','reveal'] as const).map(key=><div key={key} className="asset-field">
        <label>{key==='media'?'Klausimo medija':'Atsakymo vaizdas'}<select value={q[key]??''} onChange={e=>change({[key]:e.target.value||(key==='media'?null:undefined)})}>
          <option value="">Be failo</option>{Object.keys(draft.media).filter(f=>key==='media'||!f.endsWith('.wav')).map(f=><option key={f} value={f}>{f} · {draft.media[f].alt}</option>)}
        </select></label>
        <label className="button file-picker"><Upload/>Įkelti iki 5 MB<input type="file" accept={'.webp,.jpg,.jpeg,.png'+(key==='media'?',.wav':'')} disabled={busy} onChange={e=>{if(e.target.files?.[0])upload(e.target.files[0],key);e.target.value=''}}/></label>
      </div>)}
      <h3>Pakeitimai prieš skelbiant</h3>
      {changed?<div className="diff">
        {draft.rounds.map((r,i)=>r.title!==original.rounds[i]?.title&&<p key={r.id}>{original.rounds[i]?.title} → {r.title}</p>)}
        {removed.map(o=><p key={o.id}>Pašalinta {o.id}</p>)}
        {differences.map(o=>{
          const before=fields(prior.find(p=>p.id===o.id)),after=fields(o)
          return <div key={o.id}><b>{o.id}</b>{Object.keys(after).map(k=>
            (before[k]??'')!==(after[k]??'')&&<p key={k}>{k}
              {before[k]!=null&&<del>{before[k]}</del>}{after[k]!=null&&<ins>{after[k]}</ins>}
            </p>
          )}</div>
        })}
        {Object.entries(draft.media).map(([file,m])=>JSON.stringify(m)!==JSON.stringify(original.media[file])&&
          <p key={file}><b>Medija · {file}</b><ins>{m.alt} · {m.origin} · {m.license}</ins></p>)}
        {Object.keys(original.media).map(file=>!draft.media[file]&&<p key={file}>Pašalinta medija · {file}</p>)}
      </div>:<p>Pakeitimų nėra.</p>}
      {!parsed.success&&<p className="error">{validationError(parsed.error)}</p>}
      {error&&<p className="error">{error}</p>}{status&&<p className="accepted">{status}</p>}
      <button className="primary" disabled={!parsed.success||!changed||busy} onClick={publish}>{base.version===base.published?'Skelbti pakeitimus':'Skelbti pasirinktą versiją'}</button>
    </div></Window>
    <div className="preview-pane"><button className="soft" onClick={()=>setAnswer(!answer)}>{answer?'Peržiūrėti klausimą':'Peržiūrėti atsakymą'}</button>
      <Preview v={v} q={q} pack={draft} version={base.version} answer={answer}/></div>
  </div>
}
