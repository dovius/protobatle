import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { clean, nickname, teamName } from '../shared/content.ts'
import { drawingSchema } from '../shared/drawing.ts'
import { crest } from '../shared/crest.ts'
import { defaults, familyId, familyNames, inLobby, letters, minimumPlayers, suggested, type Actor, type Command, type Phase, type Timings } from '../shared/model.ts'
import { omitImage, type Catalog } from './catalog.ts'
import { canReplay, check, code, decide, ensure, gifts, id, leaders, normalize, rank, shuffled, teamOf, type Game, type Slot, type Team } from './rules.ts'

const fallbacks=['Pingas 999','Naujas aplankas (2)','Nematomi per Skype','Kūčiukai.zip','Kaimyno Wi-Fi','Mandarinų FTP','Beveik įkelta','Trys diskeliai','Perduok per dantį','Silkė pataluose','Viršijot limitą','Žalias siuntinys']
const teamLabels=['Žydrieji','Žalieji','Oranžiniai','Rožiniai','Violetiniai','Geltonieji']
const number = (v:unknown,min:number,max:number)=>check(z.int().min(min).max(max),v,'Įvesk sveikąjį skaičių nuo '+min+' iki '+max+'.')
const reason = (v:unknown)=>check(clean(180,3),v,'Įrašyk trumpą priežastį.')
const shortPhases:Timings={naming:6,drawing:9,showcase:1.5,round:1.6,question:2.4,logic:3,locked:.5,answer:1.6,results:.65,break:2}
const demoPhases:Timings={naming:8,drawing:12,showcase:2,round:2,question:10,logic:14,locked:1,answer:4,results:1,break:4}
function availableTeam(g:Game) {
  return g.teams.reduce((a,b)=>a.members.length<=b.members.length?a:b)
}
function move(g:Game,person:string,target:Team) {
  const source=teamOf(g.teams,person)
  if(source===target) return
  ensure(!g.demo||g.people.length>2||!target.members.length,'Žaidžiant dviese kiekvienas turi savo komandą.')
  if(source) {
    source.members=source.members.filter(pid=>pid!==person)
    if(source.captain===person) source.captain=source.members[0]??''
  }
  target.members.push(person)
  target.captain ||= person
}
function form(g:Game,shuffle=false,fill=false) {
  const count=g.teamCount||suggested(g.people.length,g.packId)
  const prev=g.teams
  g.teams=Array.from({length:count},(_,index)=> (!shuffle && prev[index])||{
    id:'t'+(index+1), index, name:teamLabels[index]+' '+(index+1), captain:'', chosen:false,
    members:[], slots:[], score:0,startScore:0,startRank:1
  })
  if(shuffle||fill) {
    const required=minimumPlayers(g.demo,count,g.packId)
    ensure(g.people.length>=required,'Reikia bent '+required+' žaidėjų.')
    for(const person of shuffled(g.people)) if(!teamOf(g.teams,person.id)) move(g,person.id,availableTeam(g))
    ensure(g.teams.every(t=>t.members.length),'Yra tuščia komanda. Pakeisk komandų skaičių arba trauk burtus.')
  }
}
function compose(g:Game,t:Team) {
  g.crests[t.id]=crest(t.index,t.name,t.slots.map(p=>g.drawings[p]?.strokes??[]))
}
function newPerson(g:Game,name:string,pid:string,bot=false) {
  ensure(!g.people.some(p=>normalize(p.name)===normalize(name)),'Šis slapyvardis užimtas. Pridėk skaičių arba perimk savo vietą.')
  ensure(g.people.length<30,'Visos 30 vietų jau užimtos.')
  if(g.undo?.change.teams) g.undo=null
  g.people.push({id:pid,name,seat:1,bot})
  if(inLobby(g.phase)) form(g)
  if(g.demo||!inLobby(g.phase)) move(g,pid,availableTeam(g))
}
export function createGame(cat:Catalog,bots=0,demoVersion?:string,packId?:string):Game {
  ensure(!demoVersion||!bots,'Demo žaidžia tik prisijungę žmonės.')
  const version=demoVersion??cat.current(packId)
  const {pack}=cat.edition(version)
  const settings=pack.id===familyId?{...defaults,showcase:8,round:12,answer:18,results:2}:demoVersion?demoPhases:defaults
  const g:Game={
    id:id(),code:code(),phase:'lobby',cycle:1,control:0,version,rehearsal:bots>0,demo:!!demoVersion,
    ...(pack.id?{packId:pack.id}:{}),
    open:true,automatic:true,waiting:false,paused:'',deadline:0,remaining:0,settings:{...settings},
    people:[],teamCount:0,teams:[],proposals:{},drawings:{},crests:{},crestVersion:1,pending:[],
    rounds:pack.rounds.map(({questions,...round})=>({...round,count:questions.length})),
    slots:pack.rounds.flatMap((r,round)=>r.questions.map((q,i)=>({version,qid:q.id,round,number:i+1}))),
    reserve:pack.reserve.map(q=>({version,qid:q.id,round:0,number:0})),cursor:-1,attempt:null,showcase:0,
    tie:[],mediaReplay:0,mediaError:false,undo:null,repeat:false
  }
  if(bots) number(bots,4,30)
  form(g)
  for(let i=0;i<bots;i++) newPerson(g,'Bandomasis '+String(i+1).padStart(2,'0'),id(),true)
  return g
}
export function pause(g:Game,why:string,now:number) {
  ensure(!g.paused && !inLobby(g.phase) && g.phase!=='final')
  g.paused=why
  if(g.deadline)g.remaining=Math.max(0,g.deadline-now)
  g.deadline=0
  g.control++
}
function enter(g:Game,phase:Phase,now:number) {
  g.phase=phase
  g.cycle++
  g.control++
  g.waiting=false
  g.paused=''
  g.remaining=0
  g.undo=null
  g.mediaError=false
  const settings=g.rehearsal?shortPhases:g.settings
  let seconds=settings[phase as keyof Timings]??0
  if(phase==='question') {
    const a=g.attempt!
    const standard=g.demo?demoPhases.question:defaults.question
    seconds=a.q.seconds===standard?settings.question:Math.min(a.q.seconds,settings.logic)
    if(g.rehearsal&&a.q.media?.endsWith('.wav'))seconds=6
    a.started=now
  }
  g.deadline=seconds?now+Math.round(seconds*1000):0
}
function startRound(g:Game, now:number) {
  g.attempt=null
  for(const t of g.teams) {
    t.startScore=t.score
    t.startRank=rank(g.teams,t)
  }
  enter(g,'round',now)
}
function replaceMemory(g:Game) {
  const last=g.slots.find(s=>s.qid==='sk26-30')
  if(!last)return
  const spare=g.reserve.shift()
  ensure(spare,'Šiam rinkiniui reikia bent vieno atsarginio klausimo.')
  last.qid=spare.qid
  last.version=spare.version
}
function available(cat:Catalog,version:string,file:string) {
  try {cat.blob(cat.edition(version).hashes[file]);return true}
  catch {return false}
}
function withoutImage(g:Game,cat:Catalog) {
  const a=g.attempt!,q=a.q
  omitImage(q,cat.edition(a.slot.version).pack.media)
  if(q.id==='sk26-05')replaceMemory(g)
}
function prepare(g:Game,slot:Slot,cat:Catalog,now:number) {
  const q=cat.question(slot.version,slot.qid)
  const roster=g.teams.filter(t=>!g.tie.length||g.tie.includes(t.id)).map(({id,captain,members})=>({id,captain,members:[...members]}))
  g.attempt={id:id(),slot:{...slot},...(q.kind==='gifts'?gifts(q,g.people.length):{q:{...q}}),roster,votes:{},
    decisions:{},cancelled:false,scored:false,started:0,leadersBefore:leaders(g.teams)}
  if(g.packId===familyId) {
    if(q.media&&!available(cat,slot.version,q.media))withoutImage(g,cat)
    if(q.reveal&&!available(cat,slot.version,q.reveal))delete g.attempt.q.reveal
  }
  g.repeat=false
  enter(g,'loading',now)
}
function lock(g:Game,now:number) {
  const a=g.attempt!
  for(const team of a.roster) a.decisions[team.id]=decide(team,a.votes,a.q.correctOptionId)
  enter(g,'locked',now)
}
function award(g:Game,direction:1|-1) {
  const field=g.packId===familyId&&g.tie.length?'tiePoints':'score'
  for(const t of g.teams) t[field]=(t[field]??0)+direction*(g.attempt!.decisions[t.id]?.points??0)
}
function reveal(g:Game,now:number) {
  const a=g.attempt!
  if(!a.scored&&!a.cancelled) {
    award(g,1)
    a.scored=true
  }
  enter(g,'answer',now)
}
function advance(g:Game,cat:Catalog,now:number) {
  switch(g.phase) {
    case 'naming': {
      const pool=shuffled(g.packId===familyId?familyNames:fallbacks)
      for(const t of g.teams) {
        if(!t.chosen) t.name=pool.find(name=>g.teams.every(o=>normalize(o.name)!==normalize(name)))!
        t.slots=[...t.members]
      }
      enter(g,'drawing',now)
      break
    }
    case 'drawing':
      for(const t of g.teams) {
        for(const pid of t.slots) if(g.drawings[pid]) g.drawings[pid].done=true
        compose(g,t)
      }
      enter(g,'showcase',now)
      break
    case 'showcase':
      if(++g.showcase<g.teams.length) enter(g,'showcase',now)
      else {g.cursor=0; startRound(g,now)}
      break
    case 'round': prepare(g,g.slots[g.cursor],cat,now); break
    case 'question': lock(g,now); break
    case 'locked': reveal(g,now); break
    case 'answer': enter(g,'results',now); break
    case 'results': {
      if(g.packId===familyId&&g.slots[g.cursor].qid==='sk26-05'){
        const a=g.attempt!
        if(a.cancelled||a.q.id!=='sk26-05'||a.q.media!=='sk05.webp'||!a.imageShown)replaceMemory(g)
      }
      if(g.cursor===g.slots.length-1||g.tie.length) enter(g,'final',now)
      else if(g.slots[g.cursor+1].round!==g.slots[g.cursor].round) enter(g,'break',now)
      else prepare(g,g.slots[++g.cursor],cat,now)
      break
    }
    case 'break': g.cursor++; startRound(g,now); break
    default:ensure(false)
  }
}
function undoPoint(g:Game,title:string,keys:(keyof Game)[]) {
  g.undo={title,change:structuredClone(Object.fromEntries(keys.map(k=>[k,g[k]])))}
}
function cancel(g:Game,now:number) {
  const a=g.attempt
  ensure(a&&!a.cancelled&&['loading','question','locked','answer','results','break','final'].includes(g.phase))
  if(a.scored)award(g,-1)
  a.cancelled=true
  enter(g,'results',now)
  g.waiting=true
  g.deadline=0
}
function teamBy(g:Game,tid:unknown) {
  const t=g.teams.find(t=>t.id===tid)
  ensure(t,'Komandos nėra.')
  return t
}
function nameTeam(g:Game,t:Team,name:unknown) {
  const text=check(teamName,name,'Pavadinimui reikia 2–22 ženklų.')
  ensure(g.teams.every(team=>team===t||normalize(team.name)!==normalize(text)),'Toks komandos vardas jau yra.')
  t.name=text
  t.chosen=true
  if(g.crests[t.id]) compose(g,t)
}
export type Info = { type:string, teamId?:string, playerId?:string, detail?:unknown, annulled?:Game }
export function act(g:Game,c:Command,who:Actor,cat:Catalog,now:number,tvReady:boolean):Info {
  const {action}=c
  const a=g.attempt
  const common={type:action}
  if(who.role==='server') {
    switch(action) {
      case 'tick':
        ensure(!g.paused && g.deadline && g.deadline<=now)
        if(!g.automatic && g.phase!=='question') {
          g.deadline=0; g.waiting=true; g.control++
        } else advance(g,cat,now)
        return {type:g.waiting?'waiting':'phase'}
      case 'lostTV':pause(g,'TV atsijungė. Prijunk ekraną ir tęsk.',now); return common
      case 'restart': pause(g,'Serveris paleistas iš naujo. Galima tęsti.',Number(c.checkpoint));return common
      case 'switch':pause(g,'Partija sustabdyta keičiant vakarą.',now);return common
      case 'online': case 'offline': case 'return': return {type:action,playerId:String(c.person)}
    }
  }
  if(who.role==='tv') {
    ensure(c.cycle===g.cycle,'Ekranas atsinaujino.')
    if(action==='ready') {
      ensure(g.phase==='loading'&&a&&a.id===c.attemptId&&!g.paused&&tvReady)
      const remaining=g.remaining
      const retry=!!a.started
      enter(g,'question',now)
      if(retry)g.deadline=now+Math.max(1,remaining)
    } else if(action==='mediaError') {
      ensure(['loading','question'].includes(g.phase)&&!g.paused)
      if(g.packId===familyId&&a?.q.media&&!a.q.media.endsWith('.wav')) {
        withoutImage(g,cat)
        g.cycle++
        return common
      }
      pause(g,'TV nepavyko atverti medijos. Pakartok arba pakeisk klausimą.',now); g.mediaError=true
    } else if(action==='shown') {
      ensure(g.packId===familyId&&g.phase==='question'&&a&&a.id===c.attemptId&&a.q.media&&!g.paused)
      a.imageShown=true
    } else ensure(action==='played'&&a?.id===c.attemptId)
    return common
  }
  if(who.role==='player') {
    const pid=who.id
    if(action==='withdraw') {
      const request=g.pending.find(p=>p.id===pid)
      ensure(request,'Prašymas nebegalioja.')
      g.pending=g.pending.filter(p=>p.id!==pid)
      return {type:action,playerId:request.person}
    }
    if(action==='join'||action==='claim') {
      ensure(!g.people.some(p=>p.id===pid),'Jau prisijungta.')
      ensure(c.code===g.code,'Kodas netinka. Pažiūrėk į TV.')
      const name=check(nickname,c.name,'Įrašyk 2–18 ženklų slapyvardį.')
      if(action==='claim') {
        const person=g.people.find(p=>!p.bot&&normalize(p.name)===normalize(name))
        ensure(person,'Tokios vietos nėra. Patikrink slapyvardį.')
        g.pending=g.pending.filter(p=>p.expires>now&&p.id!==pid)
        ensure(g.pending.length<30,'Palauk, kol bus patvirtintos kitos užklausos.')
        g.pending.push({id:pid,person:person.id,pin:String(randomInt(1000,10000)),expires:now+180000})
        return {type:action,playerId:person.id}
      }
      ensure(g.open&&g.phase!=='final','Registracija uždaryta.')
      newPerson(g,name,pid)
      return {type:action,playerId:pid,teamId:teamOf(g.teams,pid)?.id}
    }
    ensure(g.people.some(p=>p.id===pid),'Vieta jau perimta. Prisijunk iš naujo.')
    const team=g.teams.find(t=>t.members.includes(pid))
    const info={type:action,playerId:pid,teamId:team?.id}
    ensure(!g.paused,'Partija pristabdyta.')
    if(action==='vote') {
      ensure(a&&a.id===c.attemptId,'Tai ankstesnio klausimo balsas.')
      ensure(g.phase==='question'&&now<g.deadline,'Laikas baigėsi.')
      const frozen=teamOf(a.roster,pid)
      ensure(frozen,'Galėsi balsuoti nuo kito klausimo.')
      const choice=check(z.enum(letters),c.choice,'Nėra tokio varianto.')
      const previous=a.votes[pid]
      a.votes[pid]=choice
      return {...info,type:previous?'changeVote':'vote',teamId:frozen.id,detail:{previous,choice}}
    }
    ensure(c.cycle===g.cycle&&!g.waiting&&(!g.deadline||now<g.deadline),'Šis etapas jau baigėsi.')
    if(action==='choose') {
      ensure(inLobby(g.phase))
      const target=teamBy(g,c.team)
      if(g.undo?.change.teams)g.undo=null
      move(g,pid,target)
      g.phase='teams'
      return {...info,teamId:target.id}
    }
    if(action==='draw') {
      ensure(g.phase==='drawing' && g.teams.some(t=>t.slots.includes(pid)),'Piešimas jau baigtas.')
      const drawing=check(drawingSchema,c.drawing,'Piešinys per didelis arba netinka jo formatas.')
      ensure(!g.drawings[pid]?.done&&drawing.rev>(g.drawings[pid]?.rev??0),'Naujesnis piešinys jau išsaugotas.')
      g.drawings[pid]=drawing
      return info
    }
    ensure(team&&g.phase==='naming')
    if(action==='suggest') g.proposals[pid]=check(teamName,c.name,'Pavadinimui reikia 2–22 ženklų.')
    else { ensure(action==='name'&&team.captain===pid);g.undo=null;nameTeam(g,team,c.name) }
    return info
  }
  ensure(who.role==='admin','Reikia administratoriaus teisių.')
  ensure(c.control===g.control,'Valdymas pasikeitė kitame lange. Patikrink būseną.')
  g.control++
  switch(action) {
    case 'open': g.open=!g.open;break
    case 'mode': g.automatic=!g.automatic
      if(g.waiting&&g.automatic&&!g.paused) advance(g,cat,now)
      break
    case 'timings': {
      const next={...g.settings}
      for(const key of Object.keys(defaults) as (keyof Timings)[]) next[key]=number((c.values as Timings)?.[key],1,300)
      g.settings=next
      break
    }
    case 'shuffle': case 'count':
      ensure(inLobby(g.phase))
      g.teamCount=check(z.union([z.literal(0),z.int().min(2).max(6)]),c.count)
      g.undo=null
      form(g,action==='shuffle')
      g.phase='teams'
      break
    case 'move': case 'captain': {
      const t=teamBy(g,c.team)
      const person=g.people.find(p=>p.id===c.person)
      ensure(person,'Dalyvio nėra.')
      if(action==='move') {
        const source=teamOf(g.teams,person.id)
        ensure(inLobby(g.phase)||!source||source.members.length>1,'Komanda negali likti tuščia.')
        undoPoint(g,'nario perkėlimą',['teams'])
        move(g,person.id,t)
        if(inLobby(g.phase)) g.phase='teams'
      } else {
        ensure(t.members.includes(person.id))
        undoPoint(g,'kapitoną',['teams'])
        t.captain=person.id
      }
      return {type:action,teamId:t.id,playerId:person.id}
    }
    case 'rename': {
      const t=teamBy(g,c.team)
      undoPoint(g,'pavadinimą',['teams','crests'])
      nameTeam(g,t,c.name)
      return {type:action,teamId:t.id}
    }
    case 'removeDrawing': {
      const pid=String(c.person)
      const t=g.teams.find(t=>t.slots.includes(pid)),drawing=g.drawings[pid]
      ensure(t&&drawing?.strokes.length,'Šiame lauke piešinio nėra.')
      g.undo={title:'piešinio pašalinimą',change:{drawings:{[pid]:{...drawing,rev:drawing.rev+2}},crests:{...g.crests}}}
      g.drawings[pid]={rev:drawing.rev+1,done:true,strokes:[]}
      if(g.crests[t.id]) compose(g,t)
      return {type:action,teamId:t.id,playerId:String(c.person),detail:{reason:reason(c.reason)}}
    }
    case 'approve': case 'deny': {
      const pending=g.pending.find(p=>p.id===c.request)
      ensure(pending&&pending.expires>now,'Prašymas nebegalioja.')
      const p=g.people.find(p=>p.id===pending.person)!
      g.pending=g.pending.filter(other=>other.person!==p.id)
      if(action==='approve') p.seat++
      return {type:action,playerId:p.id,detail:{request:pending.id}}
    }
    case 'begin':
      ensure(inLobby(g.phase))
      ensure(tvReady,'Pirmiausia prijunk TV ir įjunk garsą.')
      form(g,false,true)
      if(g.packId===familyId) {
        const first=g.slots.find(s=>s.qid==='sk26-05')
        ensure(g.reserve.length,'Šiam rinkiniui reikia bent vieno atsarginio klausimo.')
        if(!first||cat.question(first.version,first.qid).media!=='sk05.webp'||!available(cat,first.version,'sk05.webp'))replaceMemory(g)
      }
      enter(g,'naming',now); break
    case 'pause':pause(g,'Vakaras trumpam pristabdytas.',now);break
    case 'resume':
      ensure(g.paused&&tvReady&&!g.mediaError,'Prijunk TV, įjunk garsą ir patikrink mediją.')
      g.paused=''
      if(!g.waiting&&g.phase!=='loading') g.deadline=now+Math.max(1,g.remaining)
      if(g.phase!=='loading')g.remaining=0
      g.cycle++;break
    case 'extend':
      ensure(g.deadline||g.paused&&g.phase!=='loading'&&!g.waiting)
      if(g.paused) g.remaining+=15000
      else g.deadline+=15000
      break
    case 'lock':ensure(g.phase==='question'&&!g.paused);lock(g,now);break
    case 'reveal':ensure(g.phase==='locked'&&!g.paused);reveal(g,now);break
    case 'next':
      ensure(!g.paused&&g.phase!=='question'&&g.phase!=='locked')
      advance(g,cat,now); break
    case 'review':
      ensure(a?.scored&&!a.cancelled&&['results','break','final'].includes(g.phase)&&!g.paused)
      g.repeat=true;reveal(g,now);break
    case 'media':
      ensure(canReplay(g)&&(!g.paused||g.mediaError)&&tvReady)
      g.mediaReplay++
      if(g.mediaError) {
        g.mediaError=false;g.paused=''
        g.phase='loading';g.cycle++
      }
      break
    case 'score': {
      const t=teamBy(g,c.team), change=number(c.delta,-100,100)
      ensure(change!==0)
      if(g.packId===familyId) {
        const possible=g.tie.length?g.slots.length:Math.max(0,g.cursor+Number(!!a?.scored&&!a.cancelled))
        ensure(t.score+change>=0&&t.score+change<=possible,'Patikrink taškus pagal sužaistų klausimų skaičių.')
      }
      undoPoint(g,'taškų pataisą',['teams'])
      t.score+=change
      return {type:action,teamId:t.id,detail:{change,reason:reason(c.reason)}}
    }
    case 'undo': {
      ensure(g.undo,'Nėra ką atšaukti.')
      const detail={reason:reason(c.reason),title:g.undo.title}
      const {drawings,...change}=g.undo.change
      if(drawings)Object.assign(g.drawings,drawings)
      Object.assign(g,change)
      g.undo=null
      return {type:action,detail}
    }
    case 'cancel': {
      const why=reason(c.reason)
      const before=a?.scored?structuredClone({attempt:a,teams:g.teams}):null
      cancel(g,now)
      if(before) g.undo={title:'anuliavimą',change:before}
      return {type:action,detail:{reason:why}}
    }
    case 'newAttempt': case 'reserve': case 'tie': {
      const why=reason(c.reason)
      ensure(tvReady&&a)
      let annulled:Game|undefined
      if(action==='tie') {
        const first=leaders(g.teams)
        ensure(g.phase==='final'&&first.length>1,'Pirma vieta nesidalijama.')
        g.tie=first
      } else if(!a.cancelled) {
        cancel(g,now)
        annulled=structuredClone(g)
      }
      if(action==='reserve'&&g.packId===familyId&&g.reserve.length===1&&g.slots.some(s=>s.qid==='sk26-30'))
        ensure(g.cursor>g.slots.findIndex(s=>s.qid==='sk26-05'),'Vienas atsarginis klausimas dar paliktas vaizdo trikčiai.')
      const selected=action==='newAttempt'?a.slot:g.reserve.shift()
      ensure(selected,'Nebėra atsarginių klausimų.')
      prepare(g,{...selected,round:a.slot.round,number:a.slot.number},cat,now)
      return {type:action,annulled,detail:{reason:why,previous:a.id,previousSlot:a.slot}}
    }
    case 'updateSlot': {
      ensure(!g.demo,'Demo klausimai atskirti nuo vakaro klausimyno.')
      const index=g.slots.findIndex(s=>s.qid===c.qid)
      ensure(index>g.cursor||index===g.cursor&&g.phase==='round','Šis klausimas jau rodytas.')
      const old=g.slots[index].version,version=cat.current(g.packId)
      cat.question(version,g.slots[index].qid)
      ensure(old!==version,'Jau naudojama ši versija.')
      g.slots[index].version=version
      return {type:action,detail:{old,version,qid:c.qid}}
    }
    default:ensure(false,'Neatpažintas veiksmas.')
  }
  return common
}
