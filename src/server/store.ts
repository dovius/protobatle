import { deepStrictEqual } from 'node:assert'
import { isDeepStrictEqual } from 'node:util'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { mkdirSync, readdirSync, renameSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { actionNames, decisionNames, inLobby, phaseNames, type Actor, type Command, type Drawing } from '../shared/model.ts'
import { Catalog, digest, transaction, type Edition } from './catalog.ts'
import { act, createGame, pause, type Info } from './game.ts'
import { code, ensure, id, RuleError, teamOf, type Game } from './rules.ts'

export const server:Actor={role:'server',id:'server'}
export const command=(g:Game,action:string,extra:Record<string,unknown>={}):Command=>({action,commandId:id(),gameId:g.id,...extra})
type Data={changes:Partial<Game>,draw?:{id:string,value?:Drawing},detail?:unknown}
export type EventRow={
  gameId:string,seq:number,eventId:string,commandId:string,at:string,type:string,
  role:string,actorId:string,playerId:string|null,teamId:string|null,roundId:string|null,
  questionId:string|null,attemptId:string|null,schema:number,data:Data
}
function delta(prev:Game|undefined,g:Game,info:Info):Data {
  const data:Data={changes:{},detail:info.detail}
  for(const key of Object.keys(g) as (keyof Game)[]) {
    if(prev&&isDeepStrictEqual(prev[key],g[key])) continue
    if(key==='drawings'&&info.playerId&&['draw','removeDrawing'].includes(info.type)) {
      data.draw={id:info.playerId,value:g.drawings[info.playerId]}
    } else Object.assign(data.changes,{[key]:g[key]})
  }
  return data
}
export function replay(events:EventRow[], snapshot?:{seq:number,state:Game}) {
  const g=snapshot?structuredClone(snapshot.state):{} as Game
  let seq=snapshot?.seq??0
  for(const event of events) {
    ensure(event.schema===1&&event.seq===++seq,'Pažeista įvykių seka.')
    Object.assign(g,structuredClone(event.data.changes))
    const d=event.data.draw
    if(d?.value) g.drawings[d.id]=structuredClone(d.value)
    else if(d) delete g.drawings[d.id]
  }
  ensure(g.id&&g.teams&&g.slots,'Trūksta partijos duomenų.')
  return g
}
function versions(events:EventRow[]) {
  const result=new Set<string>()
  for(const e of events) {
    const {version,slots,reserve,attempt}=e.data.changes
    if(version) result.add(version)
    for(const slot of [...slots??[],...reserve??[]]) result.add(slot.version)
    if(attempt) result.add(attempt.slot.version)
  }
  return [...result]
}
function decode(row:Record<string,unknown>) {
  return {...row,data:JSON.parse(String(row.data))} as EventRow
}
export function csv(events:EventRow[]) {
  const rows=[['Eilė','UTC','Veiksmas','Turas','Klausimas','Bandymas','Komanda','Narys','Slapyvardis','Balsas','Įskaitytas','Komandos atsakymas','Paaiškinimas','Pokytis','Suma']]
  const previous=new Map<string,number>()
  let g={} as Game
  for(const e of events) {
    Object.assign(g,e.data.changes)
    const action=e.type==='phase'?phaseNames[g.phase]:actionNames[e.type]??e.type
    const fields=[String(e.seq),e.at,action,e.roundId??'',e.questionId??'',e.attemptId??'']
    const a=g.attempt
    if(e.type==='vote'||e.type==='changeVote'||e.type==='rejectedVote') {
      const pid=e.playerId!
      const detail=e.data.detail as {choice?:string,reason?:string}
      rows.push([...fields,e.teamId??'',pid,g.people.find(p=>p.id===pid)?.name??'',detail.choice??'','','',detail.reason??'','',''])
      continue
    }
    const locked=e.data.changes.phase==='locked'
    if(locked&&a) for(const [pid,choice] of Object.entries(a.votes)) {
      rows.push([...fields,teamOf(a.roster,pid)?.id??'',pid,g.people.find(p=>p.id===pid)?.name??'',choice,'Taip','','','',''])
    }
    for(const t of g.teams) {
      const diff=t.score-(previous.get(t.id)??0)
      const d=a?.decisions[t.id]
      if(locked||diff||e.data.changes.phase==='answer'||e.type==='cancel')
        rows.push([...fields,t.id,'','','','',d?.choice??(d?'Neatsakė':''),d?decisionNames[d.reason]:'',String(diff),String(t.score)])
      previous.set(t.id,t.score)
    }
  }
  return '\uFEFF'+rows.map(row=>row.map(field=>'"'+(/^[=+@-]/.test(field)?"'":'')+field.replaceAll('"','""')+'"').join(';')).join('\r\n')
}
type Archive={schema:1,checkpoint:number,events:string,packages:Record<string,Edition>,files:Record<string,string>}
export class Store {
  cat:Catalog
  game!:Game
  seq=0
  archiveKey:string
  constructor(cat:Catalog,key:string) {this.cat=cat;this.archiveKey=key}
  get db() {return this.cat.db}
  row(gameId:string) {
    const row=this.db.prepare('SELECT * FROM games WHERE id=?').get(gameId)
    ensure(row,'Partija nerasta.')
    return {state:JSON.parse(String(row.state)) as Game,seq:Number(row.seq),checkpoint:Number(row.checkpoint)}
  }
  list() {
    return this.db.prepare("SELECT id,seq,updated,json_extract(state,'$.code') code,json_extract(state,'$.phase') phase,json_extract(state,'$.rehearsal') rehearsal,json_extract(state,'$.demo') demo,json_extract(state,'$.packId') packId FROM games ORDER BY updated DESC").all()
  }
  events(gameId=this.game.id,after=0) {
    return this.db.prepare('SELECT * FROM game_events WHERE gameId=? AND seq>? ORDER BY seq').all(gameId,after).map(decode)
  }
  verify(gameId=this.game.id) {
    const {state,seq}=this.row(gameId)
    const events=this.events(gameId)
    ensure(events.length===seq,'Neteisingas įvykių skaičius.')
    deepStrictEqual(replay(events),state)
    const snap=this.db.prepare('SELECT seq,state FROM snapshots WHERE gameId=? ORDER BY seq DESC LIMIT 1').get(gameId)
    if(snap) deepStrictEqual(replay(events.slice(Number(snap.seq)),{seq:Number(snap.seq),state:JSON.parse(String(snap.state))}),state)
    return {seq,phase:state.phase,versions:versions(events),scores:state.teams.map(t=>t.score)}
  }
  boot() {
    const current=this.cat.get('active')
    if(!current) return this.create(server)
    const row=this.row(current)
    this.game=row.state
    this.seq=row.seq
    if(!this.game.paused&&!inLobby(this.game.phase)&&this.game.phase!=='final')
      this.run(command(this.game,'restart',{checkpoint:row.checkpoint}),server)
  }
  checkpoint(now=Date.now()) {
    if(this.game.deadline&&!this.game.paused)
      this.db.prepare('UPDATE games SET checkpoint=? WHERE id=?').run(now,this.game.id)
  }
  insert(row:EventRow) {
    this.db.prepare('INSERT INTO game_events VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      row.gameId,row.seq,row.eventId,row.commandId,row.at,row.type,row.role,row.actorId,
      row.playerId,row.teamId,row.roundId,row.questionId,row.attemptId,row.schema,JSON.stringify(row.data))
  }
  save(next:Game,seq:number,c:Command,who:Actor,info:Info,now:number) {
    const previous=seq===1?undefined:info.type==='select'?next:this.game
    const a=next.attempt
    const before=info.annulled
    const last=before?seq+1:seq
    const row:EventRow={
      gameId:next.id,seq:last,commandId:c.commandId,eventId:id(),at:new Date(now).toISOString(),
      role:who.role,actorId:who.id,playerId:info.playerId??null,teamId:info.teamId??null,
      roundId:next.rounds[next.slots[next.cursor]?.round]?.id??null,
      questionId:a?.q.id??null,attemptId:a?.id??null,type:info.type,schema:1,data:delta(before??previous,next,info)
    }
    const state=JSON.stringify(next)
    transaction(this.db,()=>{
      if(seq===1) this.db.prepare('INSERT INTO games VALUES (?,?,?,?,?)').run(next.id,seq,state,now,now)
      else ensure(this.db.prepare('UPDATE games SET seq=?,state=?,updated=?,checkpoint=? WHERE id=? AND seq=?')
        .run(last,state,now,now,next.id,seq-1).changes===1,'Būsena pasikeitė. Atnaujink langą.')
      if(before) this.insert({...row,seq,type:'cancel',eventId:id(),commandId:id(),
        questionId:before.attempt!.q.id,attemptId:before.attempt!.id,
        data:delta(previous,before,{type:'cancel',detail:{reason:c.reason,replacement:c.commandId}})})
      this.insert(row)
      if(seq===1||last%40===0||before||next.phase!==previous?.phase)
        this.db.prepare('INSERT INTO snapshots VALUES (?,?,?)').run(next.id,last,state)
      if(seq===1||info.type==='select') this.cat.set('active',next.id)
    })
    this.game=next;this.seq=last
    return row
  }
  stopCurrent() {
    if(this.game&&!inLobby(this.game.phase)&&this.game.phase!=='final'&&!this.game.paused)
      this.run(command(this.game,'switch'),server)
  }
  create(who:Actor,bots=0,commandId=id(),demoVersion?:string,packId?:string) {
    const game=createGame(this.cat,bots,demoVersion,packId)
    this.stopCurrent()
    this.save(game,1,{action:'create',commandId,gameId:game.id},who,{type:game.demo?'demo':bots?'rehearsal':'create'},Date.now())
  }
  select(gameId:string,who:Actor,commandId=id()) {
    ensure(this.game.id!==gameId,'Partija jau atidaryta.')
    this.verify(gameId)
    this.stopCurrent()
    const {state,seq}=this.row(gameId)
    this.save(state,seq+1,command(state,'select',{commandId}),who,{type:'select'},Date.now())
  }
  find(commandId:string,gameId=this.game.id) {
    const row=this.db.prepare('SELECT * FROM game_events WHERE gameId=? AND commandId=?').get(gameId,commandId)
    if(row) return decode(row)
  }
  run(c:Command,who:Actor,tvReady=false,now=Date.now()) {
    ensure(c.gameId===this.game.id,'Partija pasikeitė. Atnaujink langą.')
    const existing=this.find(c.commandId)
    if(existing) {
      ensure(existing.actorId===who.id&&existing.role===who.role,'Netinkama komanda.')
      if(existing.type==='rejectedVote') throw new RuleError((existing.data.detail as {reason:string}).reason)
      return existing
    }
    const next=structuredClone(this.game)
    let info:Info
    try {info=act(next,c,who,this.cat,now,tvReady)}
    catch(e) {
      if(e instanceof RuleError&&who.role==='player'&&c.action==='vote') {
        this.save(this.game,this.seq+1,c,who,{type:'rejectedVote',playerId:who.id,teamId:teamOf(this.game.attempt?.roster??[],who.id)?.id,
          detail:{reason:e.message,choice:['a','b','c','d'].includes(String(c.choice))?String(c.choice):null,
            requestedAttempt:typeof c.attemptId==='string'?c.attemptId.slice(0,40):null}},now)
      }
      throw e
    }
    return this.save(next,this.seq+1,c,who,info,now)
  }
  archive(gameId=this.game.id) {
    const events=this.events(gameId)
    const packages:Archive['packages']={}, files:Archive['files']={}
    for(const v of versions(events)) {
      const edition=this.cat.edition(v)
      packages[v]=edition
      for(const h of Object.values(edition.hashes)) files[h]??=this.cat.blob(h).toString('base64')
    }
    const payload:Archive={schema:1,events:events.map(e=>JSON.stringify(e)).join('\n'),checkpoint:this.row(gameId).checkpoint,packages,files}
    const data=gzipSync(JSON.stringify(payload),{level:3})
    return Buffer.concat([createHmac('sha256',this.archiveKey).update(data).digest(),data])
  }
  async restore(archive:Buffer,who:Actor,activate=false) {
    const data=archive.subarray(32)
    ensure(archive.length>32&&timingSafeEqual(archive.subarray(0,32),createHmac('sha256',this.archiveKey).update(data).digest()),'Sugadinta kopija arba netinka atkūrimo raktas.')
    const payload:Archive=JSON.parse(gunzipSync(data,{maxOutputLength:384*1024*1024}).toString())
    ensure(payload.schema===1,'Nepalaikoma kopijos versija.')
    const events=payload.events.split('\n').map(l=>JSON.parse(l) as EventRow)
    const packages:Edition[]=[]
    for(const v of versions(events)) {
      const e=payload.packages[v]
      const entry=await this.cat.prepare(e.pack,f=>Buffer.from(payload.files[e.hashes[f]],'base64'))
      ensure(digest(JSON.stringify(entry))===v,'Nesutampa paketo kontrolinė suma.')
      packages.push(entry)
    }
    const original=replay(events),newId=id()
    for(const e of events) e.gameId=newId
    events[0].data.changes.id=newId
    const copy=replay(events)
    deepStrictEqual(copy,{...original,id:newId})
    if(!copy.paused&&!inLobby(copy.phase)&&copy.phase!=='final') pause(copy,'Atkurta kopija. Galima tęsti.',payload.checkpoint)
    copy.code=code()
    copy.pending=[]
    const now=Date.now(),state=JSON.stringify(copy),seq=events.length+1
    if((copy.demo||copy.packId)&&!this.cat.published()) await this.cat.install()
    transaction(this.db,()=>{
      for(const e of packages) this.cat.put(e,copy.demo?'demo':false)
      if(!copy.demo&&!this.cat.published(copy.packId)) this.cat.publish(copy.version)
      this.db.prepare('INSERT INTO games VALUES (?,?,?,?,?)').run(newId,seq,state,now,now)
      for(const e of events) this.insert(e)
      this.insert({...events[events.length-1],seq,commandId:id(),eventId:id(),type:'restore',actorId:who.id,
        teamId:null,playerId:null,role:who.role,at:new Date(now).toISOString(),
        data:delta({...original,id:newId},copy,{type:'restore',detail:{original:original.id}})})
      this.db.prepare('INSERT INTO snapshots VALUES (?,?,?)').run(newId,seq,state)
      if(activate) this.cat.set('active',newId)
    })
    this.verify(newId)
    if(activate) {this.game=copy;this.seq=seq}
    return newId
  }
  backup(dir:string) {
    mkdirSync(dir,{recursive:true,mode:0o700})
    const prefix=this.game.id+'-'
    const path=join(dir,prefix+String(this.seq).padStart(10,'0')+'.pbt')
    const tmp=path+'.'+id()+'.tmp'
    try {
      writeFileSync(tmp,this.archive(),{flush:true,mode:0o600})
      renameSync(tmp,path)
    } finally {rmSync(tmp,{force:true})}
    const old=readdirSync(dir).filter(f=>f.startsWith(prefix)&&f.endsWith('.pbt')).sort().slice(0,-12)
    for(const f of old) rmSync(join(dir,f),{force:true})
  }
}
