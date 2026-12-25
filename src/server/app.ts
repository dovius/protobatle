import express, { type Request, type Response } from 'express'
import { randomInt } from 'node:crypto'
import { z } from 'zod'
import QRCode from 'qrcode'
import { letters, inLobby, revealed, type Actor, type Command } from '../shared/model.ts'
import { Sessions, sameSecret } from './auth.ts'
import { demoRoot, digest, mime, parsePack, transaction, uploadMedia } from './catalog.ts'
import { check, code, ensure, id, RuleError } from './rules.ts'
import { command, csv, server, Store } from './store.ts'
import { view } from './view.ts'

export type Config={secret:string,url:string,backups:string}
type Connection={req:Request,res:Response,user:Actor}
export function application(s:Store,config:Config) {
  const app=express()
  const secure=config.url.startsWith('https:')
  const auth=new Sessions(config.secret,secure,s)
  const cat=s.cat
  const connections=new Set<Connection>()
  const online=new Set<string>()
  const offlineTimers=new Map<string,NodeJS.Timeout>()
  let lastTV=0,sound=false,missing=0
  let pairPin='',pairUntil=0
  let changed:NodeJS.Timeout|undefined
  let lastBackup='',backupFailure=false,closing=false
  const limits=new Map<string,{n:number,end:number}>()
  const max=(req:Request,kind:string,n:number,duration=60000)=>{
    const source=secure ? req.headers['x-real-ip']||req.ip : req.ip
    const key=kind+'-'+source
    let bucket=limits.get(key)
    if(!bucket||bucket.end<Date.now()) {bucket={n:0,end:Date.now()+duration};limits.set(key,bucket)}
    ensure(++bucket.n<=n,'Per daug bandymų. Truputį palauk.')
  }
  function presence() {
    const tvOnline=lastTV>Date.now()-6500&&Array.from(connections).some(c=>c.user.role==='tv'&&c.user.id===cat.get('primary'))
    return {online,tvOnline,volumeReady:tvOnline&&sound}
  }
  function current(user:Actor) {
    const v=view(s,user,presence(),config.url)
    if(v.admin){
      if(cat.missing.size)v.admin.storageWarning='Trūksta medijos. Atkurk iš archyvo arba pakeisk neveikiantį klausimą atsarginiu.'
      else if(backupFailure)v.admin.storageWarning='Nepavyko įrašyti kopijos. Patikrink laisvą vietą ir atsisiųsk atkūrimo archyvą iš žurnalo.'
    }
    return v
  }
  function write(c:Connection) {
    if(!auth.actor(c.req,c.user.role)) {
      c.res.end('event: reset\ndata: {}\n\n')
      connections.delete(c)
      return
    }
    if(c.res.writableLength>1024*1024) {c.res.end();return}
    c.res.write('data: '+JSON.stringify(current(c.user))+'\n\n')
  }
  function broadcast() {
    if(!changed) changed=setTimeout(()=>{
      changed=undefined
      for(const c of connections) write(c)
    },32)
  }
  function run(c:Command,user:Actor) {
    const event=s.run(c,user,presence().volumeReady)
    broadcast()
    return event
  }
  function access(req:Request,res:Response) {
    const role=req.query.role
    const user=auth.actor(req,role)
    if(user) return current(user)
    if(role==='player') {
      const session=auth.read(req,'claim')
      if(session) {
        const request=s.game.pending.find(p=>p.id===session.id&&p.expires>Date.now())
        if(request) return {status:'claim',pin:request.pin}
        const approved=s.db.prepare("SELECT playerId FROM game_events WHERE gameId=? AND type='approve' AND json_extract(data,'$.detail.request')=?").get(s.game.id,session.id)
        const owner=s.game.people.find(p=>p.id===approved?.playerId)
        if(owner&&owner.seat===session.seat) {
          auth.give(res,'player',owner.id,owner.seat)
          res.clearCookie('pb_claim')
          return current({role:'player',id:owner.id})
        }
      }
      return {status:'join',demo:!!s.game.demo,packId:s.game.packId}
    }
    return {status:role==='admin'?'login':'pair'}
  }
  app.disable('x-powered-by')
  app.use((req,res,next)=>{
    res.set({
      'Content-Security-Policy':"default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
      'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'
    })
    if(req.method==='POST') {
      const origin=req.get('origin')
      ensure(req.get('x-protobetlas')==='1'&&(!origin||origin===config.url||!secure&&origin==='http://'+req.get('host')),'Neleistina užklausa.')
    }
    next()
  })
  app.get('/health',(_req,res)=>{
    const healthy=s.db.isOpen&&!!s.game&&!backupFailure
    res.status(healthy?200:503).json({ok:healthy})
  })
  app.get('/api/state',(req,res)=>res.json(access(req,res)))
  app.get('/api/events',(req,res)=>{
    const user=auth.actor(req,req.query.role)
    if(!user) {res.status(401).end();return}
    res.set({'Content-Type':'text/event-stream','X-Accel-Buffering':'no','Connection':'keep-alive'})
    res.flushHeaders()
    const c={user,req,res}
    connections.add(c)
    const gameId=s.game.id
    if(user.role==='player') {
      clearTimeout(offlineTimers.get(user.id))
      if(!online.has(user.id)) {
        const previous=s.db.prepare("SELECT seq FROM game_events WHERE gameId=? AND playerId=? AND type IN ('online','return') LIMIT 1").get(gameId,user.id)
        online.add(user.id)
        run(command(s.game,previous?'return':'online',{person:user.id}),server)
      }
    }
    write(c)
    res.on('close',()=>{
      connections.delete(c)
      if(closing)return
      if(user.role==='tv') broadcast()
      if(user.role!=='player'||gameId!==s.game.id)return
      clearTimeout(offlineTimers.get(user.id))
      offlineTimers.set(user.id,setTimeout(()=>{
        offlineTimers.delete(user.id)
        if(![...connections].some(o=>o.user.id===user.id)&&gameId===s.game.id&&online.delete(user.id))
          run(command(s.game,'offline',{person:user.id}),server)
      },1500))
    })
  })
  app.get('/api/qr',async(req,res)=>{
    const user=auth.require(req,req.query.role)
    ensure(user.role==='tv'||user.role==='admin')
    res.type('image/png').send(await QRCode.toBuffer(config.url+'/?k='+s.game.code,
      {margin:4,width:768,errorCorrectionLevel:'M',color:{dark:'#080f3a',light:'#ffffff'}}))
  })
  app.get('/api/crest/:team/:hash',(req,res)=>{
    const user=auth.require(req,req.query.role)
    const team=s.game.teams.find(t=>t.id===req.params.team)
    const svg=team&&s.game.crests[team.id]
    ensure(team&&svg&&digest(svg).slice(0,16)===req.params.hash)
    ensure(user.role==='admin'||s.game.phase!=='showcase'||team.index<=s.game.showcase)
    res.type('image/svg+xml').send(svg)
  })
  function sendMedia(res:Response,hash:string,name:string) {
    res.type(mime[name.split('.').at(-1)!]).send(cat.blob(hash))
  }
  app.get('/api/file/:attempt/:what',(req,res)=>{
    const user=auth.require(req,req.query.role)
    const a=s.game.attempt
    ensure(a&&a.id===req.params.attempt&&!a.cancelled)
    const after=req.params.what==='reveal'
    ensure(after||req.params.what==='clue')
    ensure(!after||revealed(s.game.phase))
    ensure(s.game.phase!=='loading'||user.role==='tv')
    const file=after?a.q.reveal:a.q.media
    ensure(file)
    sendMedia(res,cat.edition(a.slot.version).hashes[file],file)
  })
  app.use('/api/admin',(req,res,next)=>{
    res.locals.user=auth.require(req,'admin')
    next()
  })
  const raw=(limit:string)=>express.raw({type:'application/octet-stream',limit})
  app.post('/api/admin/restore',raw('128mb'),async(req,res)=>{
    ensure(Buffer.isBuffer(req.body))
    const gameId=await s.restore(req.body,res.locals.user)
    res.json({gameId})
  })
  const uploads=new Map<string,string>()
  app.post('/api/admin/upload',raw('5mb'),async(req,res)=>{
    ensure(Buffer.isBuffer(req.body))
    const file=await uploadMedia(req.body)
    const hash=cat.storeBlob(file.data)
    const name=hash.slice(0,30)+'.'+file.ext
    uploads.set(name,hash)
    res.json({name})
  })
  app.use(express.json({limit:'180kb',strict:true}))
  app.post('/api/login',(req,res)=>{
    max(req,'login',12,180000)
    ensure(typeof req.body?.password==='string'&&sameSecret(req.body.password,config.secret),'Netinkamas slaptažodis.')
    auth.give(res,'admin')
    res.json({ok:true})
  })
  app.post('/api/admin/logout',(_req,res)=>{
    cat.set('logout-'+res.locals.user.id,'1')
    res.clearCookie('pb_admin')
    res.json({ok:true})
    broadcast()
  })
  app.post('/api/admin/pair',(_req,res)=>{
    pairPin=code(); pairUntil=Date.now()+300000
    res.json({pin:pairPin,expires:pairUntil})
  })
  app.post('/api/pair',(req,res)=>{
    max(req,'pair',10)
    ensure(req.body?.pin===pairPin&&pairPin&&Date.now()<pairUntil,'Kodas netinka arba nebegalioja. Gauk kitą iš administratoriaus.')
    pairPin=''
    const device=id()
    cat.set('primary',device)
    auth.give(res,'tv',device)
    sound=false;lastTV=0
    broadcast()
    res.json({ok:true})
  })
  app.post('/api/tv',(req,res)=>{
    auth.require(req,'tv')
    const before=presence()
    lastTV=Date.now()
    sound=req.body?.sound===true
    if(!before.tvOnline||before.volumeReady!==sound) broadcast()
    res.json({ok:true,now:lastTV})
  })
  app.post('/api/join',(req,res)=>{
    max(req,'join',100)
    ensure(!auth.actor(req,'player'),'Šiame įrenginyje jau prisijungta.')
    const {action,name,code:pin}=req.body??{}
    if(action==='withdraw'){
      const session=auth.read(req,'claim')
      if(session&&s.game.pending.some(p=>p.id===session.id)){
        run(command(s.game,action),{role:'player',id:session.id})
        res.clearCookie('pb_claim')
      }
      res.json({ok:true})
      return
    }
    ensure(action==='join'||action==='claim')
    const pid=id()
    run(command(s.game,action,{name,code:pin}),{role:'player',id:pid})
    if(action==='join') auth.give(res,'player',pid,1)
    else {
      const p=s.game.people.find(p=>p.id===s.game.pending.at(-1)!.person)!
      auth.give(res,'claim',pid,p.seat+1)
    }
    res.json({ok:true})
  })
  const envelope=z.looseObject({gameId:z.uuid(),commandId:z.uuid(),action:z.string().min(1).max(28)})
  app.post('/api/cmd',(req,res)=>{
    const user=auth.require(req,req.query.role)
    max(req,'cmd-'+user.id,160,10000)
    const c=check(envelope,req.body)
    const event=run(c,user)
    res.json({ok:true,seq:event.seq,now:Date.now()})
  })
  app.get('/api/admin/games',(_req,res)=>res.json(s.list()))
  app.post('/api/admin/game',async(req,res)=>{
    const data=check(envelope,req.body)
    const demoVersion=data.action==='demo'?await cat.install(demoRoot,'demo'):undefined
    ensure(data.gameId===s.game.id&&data.control===s.game.control,'Partija pasikeitė. Atnaujink langą.')
    if(data.action==='create'||data.action==='rehearsal'||data.action==='demo') {
      const bots=data.action==='rehearsal'?check(z.int().min(4).max(30),data.count):0
      const packId=check(z.string().max(41).optional(),data.packId)
      s.create(res.locals.user,bots,data.commandId,demoVersion,packId)
    } else {
      ensure(data.action==='select')
      s.select(check(z.uuid(),data.selected),res.locals.user,data.commandId)
    }
    online.clear()
    broadcast()
    res.json({ok:true})
  })
  app.get('/api/admin/log',(req,res)=>{
    const gameId=String(req.query.gameId||s.game.id)
    const {format}=req.query
    if(format==='archive') {res.attachment('protobetlas.pbt').send(s.archive(gameId));return}
    if(format==='check') {res.json(s.verify(gameId));return}
    const rows=s.events(gameId)
    if(format==='jsonl') {res.attachment('ivykiai.jsonl').type('application/x-ndjson').send(rows.map(e=>JSON.stringify(e)).join('\n')+'\n');return}
    if(format==='csv') {res.attachment('balsai.csv').type('text/csv').send(csv(rows));return}
    const fields=['roundId','questionId','teamId','playerId','type'] as const
    const filters=Object.fromEntries(fields.map(k=>[k,[...new Set(rows.map(r=>r[k]).filter(Boolean))]]))
    const decisions=(row:typeof rows[number])=>['locked','answer'].includes(row.data.changes.phase??'')?row.data.changes.attempt?.decisions:undefined
    const items=rows.filter(r=>fields.every(k=>!req.query[k]||r[k]===req.query[k]||
      k==='teamId'&&Object.hasOwn(decisions(r)??{},String(req.query[k])))).reverse()
    const offset=Math.max(0,Number(req.query.offset)||0)
    const {state}=s.row(gameId)
    const named=({id,name}:{id:string,name:string})=>({id,name})
    res.json({filters,people:state.people.map(named),teams:state.teams.map(named),total:items.length,
      items:items.slice(offset,offset+30).map(row=>{
        const {data,...r}=row
        return {...r,detail:data.detail,phase:data.changes.phase,decisions:decisions(row)}
      })})
  })
  app.get('/api/admin/pack',(req,res)=>{
    const version=String(req.query.version||cat.current())
    const {pack}=cat.edition(version)
    const versions=cat.versions().filter(v=>cat.edition(v).pack.id===pack.id)
    res.json({version,published:cat.current(pack.id),versions,pack})
  })
  app.get('/api/admin/asset/:version/:file',(req,res)=>{
    const {version,file}=req.params
    const hash=cat.edition(version).hashes[file]??uploads.get(file)
    ensure(hash)
    sendMedia(res,hash,file)
  })
  app.post('/api/admin/publish',async(req,res)=>{
    const {base,published,pack}=req.body??{}
    const original=cat.edition(base)
    const newPack=parsePack(pack)
    ensure(original.pack.id===newPack.id,'Negalima keisti rinkinio ID.')
    ensure(published===cat.current(newPack.id),'Kitas redaktorius jau paskelbė pakeitimus. Atnaujink langą.')
    const edition=await cat.prepare(newPack,f=>{
      const h=original.hashes[f]??uploads.get(f)
      ensure(h,'Nerasta medija: '+f)
      return cat.blob(h)
    })
    ensure(published===cat.current(newPack.id),'Kitas redaktorius jau paskelbė pakeitimus.')
    const version=transaction(s.db,()=>cat.put(edition))
    broadcast()
    res.json({version})
  })
  app.use(express.static('dist',{index:false,redirect:false,cacheControl:false}))
  app.get(['/','/tv','/admin'],(_req,res)=>res.sendFile('dist/index.html',{root:process.cwd()}))
  app.use((_req,res)=>res.status(404).json({error:'Puslapis nerastas.'}))
  app.use((e:Error&{status?:number},_req:Request,res:Response,_next:express.NextFunction)=>{
    if(e instanceof RuleError) res.status(400).json({error:e.message})
    else if(e.status&&e.status<500) res.status(e.status).json({error:e.status===413?'Per didelis failas.':'Netinkama užklausa.'})
    else {console.error('Užklausos klaida',e.name);res.status(500).json({error:'Nepavyko išsaugoti. Patikrink ryšį ir bandyk dar kartą.'})}
  })
  function simulate() {
    const g=s.game
    if(!g.rehearsal||g.paused||!g.deadline||g.deadline<Date.now()+50)return
    for(const p of g.people.filter(p=>p.bot)) {
      const actor:Actor={role:'player',id:p.id}
      const i=g.people.indexOf(p)
      if(g.phase==='drawing'&&!g.drawings[p.id]) {
        const stars=[500,60,620,340,930,350,695,560,780,890,500,700,220,890,305,560,70,350,380,340,500,60]
        const shape=i%3===0?stars:i%3===1?[120,240,290,380,500,120,710,380,880,240,780,800,220,800,120,240]:[140,690,500,110,860,690,640,690,640,860,360,860,360,690,140,690]
        run(command(g,'draw',{cycle:g.cycle,drawing:{done:true,rev:1,strokes:[{color:i%8,size:72,points:shape}]}}),actor)
      } else if(g.phase==='question'&&g.attempt&&!g.attempt.votes[p.id]&&g.attempt.roster.some(t=>t.members.includes(p.id))) {
        const choice=randomInt(3)===0?g.attempt.q.correctOptionId:letters[randomInt(4)]
        run(command(g,'vote',{attemptId:g.attempt.id,choice}),actor)
      }
    }
  }
  function tick() {
    const g=s.game,now=Date.now()
    if(inLobby(g.phase)||g.phase==='final'||g.paused){missing=0;return}
    if(!presence().volumeReady) {
      missing ||= now
      if(now-missing>=6000) run(command(g,'lostTV'),server)
      return
    }
    missing=0
    if(g.deadline&&g.deadline<=now) run(command(g,'tick'),server)
    else simulate()
  }
  function backup() {
    const point=s.game.id+':'+s.seq
    if(point===lastBackup&&!backupFailure)return
    const failed=backupFailure
    try {s.backup(config.backups);lastBackup=point;backupFailure=false}
    catch {backupFailure=true;console.error('Nepavyko įrašyti atsarginės kopijos.')}
    if(failed!==backupFailure)broadcast()
  }
  const timers=[
    setInterval(tick,100),setInterval(()=>s.checkpoint(),1000),setInterval(backup,120000),
    setInterval(()=>{
      for(const c of connections) {
        if(!auth.actor(c.req,c.user.role)) write(c)
        else c.res.write('event: pulse\ndata: '+Date.now()+'\n\n')
      }
      for(const [k,v] of limits) if(v.end<Date.now()) limits.delete(k)
    },5000)
  ]
  function close() {
    closing=true
    for(const t of timers) clearInterval(t)
    for(const c of connections) c.res.end()
    for(const t of offlineTimers.values()) clearTimeout(t)
    if(changed) clearTimeout(changed)
  }
  return {app,close,backup}
}
