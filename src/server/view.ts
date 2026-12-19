import { duringQuestion, revealed, type Actor, type PublicMedia, type PublicQuestion, type View } from '../shared/model.ts'
import { digest } from './catalog.ts'
import { canReplay, leaders, rank, teamOf } from './rules.ts'
import type { Store } from './store.ts'

export type Presence={ online:Set<string>, tvOnline:boolean, volumeReady:boolean }
export function view(s:Store,viewer:Actor,presence:Presence,url:string):View {
  const g=s.game, a=g.attempt, role=viewer.role
  const slot=g.slots[Math.max(0,g.cursor)]
  const round=g.rounds[slot.round]
  const active=a&&duringQuestion(g.phase)
  const show=active&&revealed(g.phase)
  const people=g.people.map(p=>({id:p.id,name:p.name,bot:p.bot,team:teamOf(g.teams,p.id)?.id??'',online:p.bot||presence.online.has(p.id)}))
  const me=role==='player'?people.find(p=>p.id===viewer.id):undefined
  const myRoster=me&&active?teamOf(a.roster,me.id):undefined
  if(me&&myRoster) me.team=myRoster.id
  const mine=g.teams.find(t=>t.id===me?.team)
  const teams=g.teams.map(t=>{
    const roster=active?a.roster.find(r=>r.id===t.id):undefined
    const members=roster?.members??t.members
    const d=show?a.decisions[t.id]:null
    const name=role!=='admin'&&g.phase==='showcase'&&t.index>g.showcase?'Komanda '+(t.index+1):t.name
    const ready=g.crests[t.id]&&(role==='admin'||g.phase!=='showcase'||t.index<=g.showcase)
    const position=rank(g.teams,t.score)
    return {
      id:t.id,index:t.index,name,captain:role==='admin'?t.captain:roster?.captain??t.captain,
      members:role==='admin'?t.members:members, score:t.score,rank:position,roundScore:t.score-t.startScore,
      move:t.startRank-position, parts:t.slots.length, finished:t.slots.filter(p=>g.drawings[p]?.done).length,
      eligible:active&&roster?members.length:0,inactive:!!active&&!roster,
      voted:active&&(role!=='player'||me?.team===t.id)?members.filter(pid=>a.votes[pid]).length:0,
      ...(ready?{crest:'/api/crest/'+t.id+'/'+digest(g.crests[t.id]).slice(0,16)+'?role='+role}:{}),
      ...(show&&d?{choice:d.choice,gained:a.cancelled?0:d.points,tied:d.reason==='captain'||d.reason==='order'}:{})
    }
  })
  let question:PublicQuestion|undefined
  if(active&&g.phase!=='loading'&&role!=='admin'&&!a.cancelled) {
    const q=a.q
    const catalog=s.cat.edition(a.slot.version).pack.media
    function media(file:string,kind:string):PublicMedia {
      return {url:'/api/file/'+a!.id+'/'+kind+'?role='+role,alt:catalog[file].alt,kind:file.endsWith('.wav')?'audio':'image'}
    }
    question={id:q.id,text:q.question,clue:q.clue,options:q.options,
      ...(q.media?{media:media(q.media,'clue')}:{}),
      ...(show?{correct:q.correctOptionId,explanation:q.explanation,
        reveal:q.reveal?media(q.reveal,'reveal'):undefined,
        ...(a.n?{pairs:Math.floor(a.n/2)-(a.n%2),odd:!!(a.n%2)}:{}),
        credit:q.media&&catalog[q.media].url?catalog[q.media].origin:undefined}: {})}
  }
  if(role==='tv'&&g.phase==='loading'&&a) {
    const q=a.q, f=q.media
    const meta=f?s.cat.edition(a.slot.version).pack.media[f]:undefined
    question={id:q.id,text:q.question,options:q.options,clue:q.clue,
      ...(f&&meta?{media:{url:'/api/file/'+a.id+'/clue?role=tv',kind:f.endsWith('.wav')?'audio':'image',alt:meta.alt}}:{})}
  }
  const now=Date.now()
  return {
    gameId:g.id,seq:s.seq,now,role,phase:g.phase,cycle:g.cycle,open:g.open,code:g.code,url,
    rehearsal:g.rehearsal,paused:g.paused,remaining:g.remaining,deadline:g.deadline,automatic:g.automatic,
    waiting:g.waiting,settings:g.settings,teams,people,round:slot.round+1,roundTitle:round.title,
    nextTitle:g.rounds[slot.round+1]?.title,roundCount:g.rounds.length,number:slot.number,count:round.count,
    attemptId:a?.id??'',question,volumeReady:presence.volumeReady,tvOnline:presence.tvOnline,
    leadersChanged:!!(show&&a.leadersBefore.join()!==leaders(g.teams).join()),showcase:g.showcase,
    tie:!!g.tie.length,mediaReplay:g.mediaReplay,canReplay:role==='admin'&&canReplay(g),cancelled:!!a?.cancelled,
    ...(me?{me,vote:active?a.votes[me.id]:undefined,eligible:!!myRoster,
      proposals:mine&&g.phase==='naming'?Object.fromEntries(Object.entries(g.proposals).filter(([pid])=>mine.members.includes(pid))):undefined,
      drawing:g.phase==='drawing'?g.drawings[me.id]:undefined,
      slots:g.phase==='drawing'?g.teams.find(t=>t.slots.includes(me.id))?.slots:undefined}:{}),
    ...(role==='admin'?{admin:{
      control:g.control,teamCount:g.teamCount,mediaError:g.mediaError,pending:g.pending.filter(p=>p.expires>now),
      version:g.version,versions:s.cat.versions(),undo:g.undo?.title,reserves:g.reserve.length,canRetry:!!a?.cancelled,
      nextIds:g.slots.slice(Math.max(0,g.cursor+(g.phase==='round'?0:1))).map(s=>s.qid)
    }}:{})
  }
}
