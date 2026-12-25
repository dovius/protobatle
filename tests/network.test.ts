import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { request, type APIRequestContext } from 'playwright'
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { connectStream, fresh } from './helpers.ts'
import { application } from '../src/server/app.ts'
import { command } from '../src/server/store.ts'
import sharp from 'sharp'
import jsQR from 'jsqr'

test('Viešasis adresas QR kode, saugūs sesijų slapukai ir užklausų kilmė',async t=>{
  const {s,secret,dir,cleanup}=await fresh()
  const url='https://protobetlas.vild.lt'
  const runtime=application(s,{url,secret,backups:dir+'/backups'})
  const http=runtime.app.listen(0,'127.0.0.1')
  t.after(()=>{runtime.close();http.closeAllConnections();http.close();cleanup()})
  await once(http,'listening')
  const addr=http.address()
  assert.ok(addr&&typeof addr!=='string')
  const local='http://127.0.0.1:'+addr.port+'/api/'
  const signIn=(origin:string)=>fetch(local+'login',{method:'POST',
    headers:{origin,'Content-Type':'application/json','X-Protobetlas':'1'},body:JSON.stringify({password:secret})})
  assert.equal((await signIn('https://example.org')).status,400)
  const login=await signIn(url)
  assert.equal(login.status,200)
  const header=login.headers.get('set-cookie')!
  for(const security of ['HttpOnly','Secure','SameSite=Lax'])assert.ok(header.includes(security))
  const cookie=header.split(';')[0]
  const qr=await fetch(local+'qr?role=admin',{headers:{cookie}})
  assert.ok(qr.ok)
  const raw=await sharp(await qr.arrayBuffer()).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const image=jsQR.default(new Uint8ClampedArray(raw.data),raw.info.width,raw.info.height)
  assert.equal(image?.data,url+'/?k='+s.game.code)
  const logout=await fetch(local+'admin/logout',{method:'POST',headers:{cookie,origin:url,'X-Protobetlas':'1'}})
  assert.ok(logout.ok)
  assert.equal((await fetch(local+'admin/log',{headers:{cookie}})).ok,false)
})

test('Tikros SSE sesijos, dviejų įrenginių teisės, TV dingimas, versijų keitimas ir eksportas',{timeout:45000},async t=>{
  const {s,cat,secret,dir,cleanup}=await fresh()
  const runtime=application(s,{url:'http://192.168.10.11:3100',secret,backups:dir+'/backups'})
  const http=runtime.app.listen(0,'127.0.0.1')
  await once(http,'listening')
  const addr=http.address()
  assert.ok(addr&&typeof addr!=='string')
  const baseURL='http://127.0.0.1:'+addr.port
  const headers={'X-Protobetlas':'1'}
  const devices:APIRequestContext[]=[]
  async function device(){
    const d=await request.newContext({baseURL,extraHTTPHeaders:headers})
    devices.push(d)
    return d
  }
  const connect=(device:APIRequestContext,role:string)=>connectStream(baseURL,s.game.id,device,role)
  const main=await device(),other=await device(),tv=await device(),unknown=await device()
  t.after(async()=>{
    runtime.close();http.closeAllConnections();http.close()
    await Promise.all(devices.map(d=>d.dispose()))
    cleanup()
  })
  async function post(d:APIRequestContext,path:string,data:object){
    const r=await d.post('/api/'+path,{data})
    const payload=await r.json()
    assert.equal(r.status(),200,path+' '+(payload.error??''))
    return payload
  }
  const action=(a:string,params:Record<string,unknown>={})=>command(s.game,a,{control:s.game.control,cycle:s.game.cycle,attemptId:s.game.attempt?.id,...params})
  const admin=(a:string,params?:Record<string,unknown>)=>post(main,'cmd?role=admin',action(a,params))
  const getState=async(d:APIRequestContext,role='player')=>(await d.get('/api/state?role='+role)).json()
  async function join(d:APIRequestContext,name:string){
    await post(d,'join',{action:'join',code:s.game.code,name})
    return connect(d,'player')
  }
  for(const path of ['/api/admin/log','/api/admin/log?format=archive','/api/admin/pack','/api/qr?role=tv','/content/kaledos-2026/round-01.json','/content/demo/round-01.json','/content/seimos-kaledos-2026/round-03.json','/content/seimos-kaledos-2026/media/sk30.webp','/data/game.sqlite','/.env','/src/server/game.ts','/main.js.map'])
    assert.equal((await unknown.get(path)).ok(),false,path)
  assert.equal((await unknown.post('/api/admin/game',{data:action('demo')})).ok(),false)
  for(const d of [main,other])await post(d,'login',{password:secret})
  await connect(main,'admin')
  writeFileSync(dir+'/backups','')
  const warning=t.mock.method(console,'error',()=>{})
  runtime.backup()
  warning.mock.restore()
  assert.equal(warning.mock.callCount(),1)
  assert.equal((await main.get('/health')).status(),503)
  assert.match((await getState(main,'admin')).admin.storageWarning,/kopijos/)
  unlinkSync(dir+'/backups')
  runtime.backup()
  assert.equal((await main.get('/health')).status(),200)
  assert.equal((await getState(main,'admin')).admin.storageWarning,undefined)
  const pin=await post(main,'admin/pair',{})
  await post(tv,'pair',{pin:pin.pin})
  assert.equal((await unknown.post('/api/pair',{data:{pin:pin.pin}})).ok(),false)
  assert.equal((await unknown.post('/api/tv',{data:{sound:false}})).ok(),false)
  let disconnectTV=await connect(tv,'tv')
  await post(tv,'tv',{sound:true})
  const pulse=setInterval(()=>post(tv,'tv',{sound:true}).catch(()=>{}),1800)
  t.after(()=>clearInterval(pulse))
  const players=[main,...await Promise.all(Array.from({length:29},device))]
  const streams:(()=>void)[]=[]
  for(const [count,teams] of [[14,[5,5,4]],[15,[5,5,5]],[16,[6,5,5]],[23,[5,5,5,4,4]]] as const) {
    for(let i=streams.length;i<count;i++)streams.push(await join(players[i],'Narys '+(i+1)))
    await admin('shuffle',{count:0})
    const current=await getState(main,'admin')
    assert.deepEqual(s.game.teams.map(t=>t.members.length),teams)
    assert.equal(current.people.filter((p:{online:boolean})=>p.online).length,count)
    assert.equal((await getState(main)).me.name,'Narys 1')
    assert.ok(current.admin&&!current.question)
  }
  const voter=players[2],original=(await getState(voter)).me
  const failed=await unknown.post('/api/join',{data:{code:s.game.code,name:'narys 3',action:'join'}})
  assert.equal(failed.ok(),false)
  assert.equal((await voter.post('/api/cmd?role=admin',{data:action('pause')})).ok(),false)
  assert.equal((await voter.post('/api/cmd?role=player',{data:action('pause')})).ok(),false)
  assert.equal((await tv.post('/api/cmd?role=tv',{data:action('begin')})).ok(),false)
  await admin('open')
  assert.equal((await unknown.post('/api/join',{data:{code:s.game.code,name:'Dar vienas',action:'join'}})).ok(),false)
  const back=await getState(voter)
  assert.equal(back.me.id,original.id)
  await admin('begin')
  for(let i=0;i<8;i++)await admin('next')
  await post(tv,'cmd?role=tv',action('ready'))
  await post(voter,'cmd?role=player',action('vote',{choice:'a',person:'ne mano',playerId:'ne mano'}))
  assert.deepEqual(s.game.attempt?.votes,{[original.id]:'a'})
  await post(unknown,'join',{action:'claim',name:'Narys 3',code:s.game.code})
  const claim=await getState(unknown)
  assert.equal(claim.status,'claim')
  const pending=(await getState(main,'admin')).admin.pending[0]
  assert.equal(claim.pin,pending.pin)
  await admin('approve',{request:pending.id})
  // Patvirtinimas spėjo aplenkti naujojo telefono prašymo atšaukimą.
  await post(unknown,'join',{action:'withdraw'})
  assert.equal((await getState(unknown)).vote,'a')
  assert.equal((await getState(voter)).status,'join')
  assert.equal((await voter.post('/api/cmd?role=player',{data:action('vote',{choice:'d'})})).ok(),false)
  await post(unknown,'cmd?role=player',action('vote',{choice:'b'}))
  assert.equal(s.game.attempt!.votes[original.id],'b')
  streams[3]()
  await delay(1650)
  assert.ok(!s.game.paused)
  disconnectTV()
  await delay(6400)
  assert.match(s.game.paused,/TV/)
  assert.equal(s.game.phase,'question')
  assert.equal(s.game.attempt!.votes[original.id],'b')
  disconnectTV=await connect(tv,'tv')
  await post(tv,'tv',{sound:true})
  await admin('resume')
  const locks=await Promise.all([main,other].map(d=>d.post('/api/cmd?role=admin',{data:action('lock')})))
  assert.deepEqual(locks.map(r=>r.status()).sort(),[200,400])
  for(const [d,role] of [[tv,'tv'],[main,'player'],[main,'admin']] as const){
    const data=await getState(d,role)
    assert.ok(!data.question?.correct && !data.teams.some((t:{choice?:string})=>t.choice))
    const json=JSON.stringify(data)
    for(const word of ['verification','correctOptionId','explanation','votes','https://','psichologinį stresą',s.cat.question(s.game.version,'r1-q02').question])assert.ok(!json.includes(word))
  }
  await admin('reveal')
  assert.equal((await getState(unknown)).question.correct,'b')
  assert.equal((await getState(main,'admin')).question,undefined)
  const team=(await getState(unknown)).me.team
  const decisionLog=await (await main.get('/api/admin/log?teamId='+team+'&type=reveal')).json()
  assert.equal(decisionLog.total,1)
  assert.equal(decisionLog.items[0].decisions[team].points,1)
  const pack=await (await main.get('/api/admin/pack')).json()
  const info={base:pack.version,published:pack.version}
  const sendFile=(data:Buffer)=>main.post('/api/admin/upload',{data,headers:{'Content-Type':'application/octet-stream'}})
  const invalid=await sendFile(Buffer.from('<html>'))
  assert.ok(!invalid.ok())
  const image=await sendFile(readFileSync('content/kaledos-2026/media/m22.png'))
  assert.ok(image.ok())
  const {name}=await image.json()
  const changed=structuredClone(pack.pack)
  changed.media[name]={alt:'Naujas vaizdas',origin:'Patikra',license:'Sukurta vietoje'}
  changed.rounds[1].questions[1].media=name
  changed.rounds[1].questions[1].question+=' Tikrai?'
  const {version}=await post(main,'admin/publish',{...info,pack:changed})
  assert.notEqual(cat.current(),pack.version)
  assert.equal(s.game.slots[11].version,pack.version)
  await admin('updateSlot',{qid:'r2-q02'})
  assert.equal(s.game.slots[11].version,version)
  assert.equal(s.game.slots[12].version,pack.version)
  const again=await main.post('/api/admin/publish',{data:{...info,pack:changed}})
  assert.equal(again.ok(),false)
  await post(main,'admin/publish',{...info,published:version,pack:pack.pack})
  assert.equal(cat.current(),pack.version)
  const jsonl=await (await main.get('/api/admin/log?format=jsonl')).text()
  assert.equal(jsonl.trim().split('\n').length,s.seq)
  for(const secretWord of [secret,'pb_admin','pb_player','HttpOnly','Bearer'])assert.ok(!jsonl.includes(secretWord))
  const archive=await (await main.get('/api/admin/log?format=archive')).body()
  const copy=await main.post('/api/admin/restore',{data:archive,headers:{'Content-Type':'application/octet-stream'}})
  const newId=(await copy.json()).gameId
  assert.ok(newId&&newId!==s.game.id)
  assert.deepEqual(s.verify(newId).scores,s.verify().scores)
  assert.ok((await (await main.get('/api/admin/log?format=csv')).text()).includes('Narys 3'))
  assert.equal((await (await main.get('/api/admin/log?type=changeVote&playerId='+original.id)).json()).total,1)
  disconnectTV()
  streams.forEach(close=>close())
})
