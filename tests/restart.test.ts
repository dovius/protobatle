import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { id } from '../src/server/rules.ts'
import { familyId, type View } from '../src/shared/model.ts'

for(const packId of [undefined,familyId])test((packId?'Šeimos':'Draugų')+' partija po SIGKILL priėmus balsą ir skyrus taškus. Tos pačios sesijos atkuria pauzę', {timeout:30000}, async t=>{
  const dir=mkdtempSync(join(tmpdir(),'protobetlas-restart-')),secret=id()
  const probe=createServer().listen(0,'127.0.0.1')
  await once(probe,'listening')
  const addr=probe.address()
  assert.ok(addr&&typeof addr!=='string')
  const base='http://127.0.0.1:'+addr.port+'/api/'
  probe.close();await once(probe,'close')
  const env={...process.env,PORT:String(addr.port),HOST:'127.0.0.1',PUBLIC_URL:'http://192.168.10.11:3100',
    ADMIN_SECRET:secret,DATA_DIR:dir,MEDIA_DIR:dir+'/media',BACKUP_DIR:dir+'/archive'}
  let child:ChildProcess|undefined
  let stream:Response
  async function boot() {
    child=spawn(process.execPath,['src/server/main.ts'],{env})
    const ready=await Promise.race([once(child.stdout!,'data'),once(child,'exit')])
    assert.match(String(ready[0]),/Protobetlas/)
  }
  async function kill() {
    if(child&&child.exitCode===null&&!child.signalCode) {
      const dead=once(child,'exit');child.kill('SIGKILL');await dead
    }
    child=undefined
  }
  t.after(async()=>{await kill();rmSync(dir,{recursive:true,force:true})})
  function client(role:string) {
    let cookie=''
    const call=async(path:string,body?:unknown)=>{
      const r=await fetch(base+path,{headers:{cookie,'content-type':'application/json','x-protobetlas':'1'},method:body?'POST':'GET',body:JSON.stringify(body)})
      const data=await r.json()
      if(!r.ok)throw Error(data.error||'Nėra prieigos')
      cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
      return data
    }
    const state=():Promise<View>=>call('state?role='+role)
    const action=async(action:string,values:Record<string,unknown>={})=>{
      const v=await state()
      return call('cmd?role='+role,{action,control:v.admin?.control,gameId:v.gameId,cycle:v.cycle,attemptId:v.attemptId,commandId:id(),...values})
    }
    const connect=async()=>{stream=await fetch(base+'events?role='+role,{headers:{cookie}});assert.ok(stream.ok)}
    return {state,action,call,connect}
  }
  await boot()
  if(process.platform!=='win32')for(const file of ['game.sqlite','game.sqlite-wal','game.sqlite-shm'])
    assert.equal(statSync(join(dir,file)).mode&0o077,0)
  const admin=client('admin'),tv=client('tv')
  await admin.call('login',{password:secret})
  if(packId){
    const v=await admin.state()
    await admin.call('admin/game',{action:'create',control:v.admin!.control,gameId:v.gameId,commandId:id(),packId})
  }
  await tv.call('pair',await admin.call('admin/pair',{}))
  await tv.connect();await tv.call('tv',{sound:true})
  const code=(await admin.state()).code
  const players=Array.from({length:4},()=>client('player'))
  for(const [i,p] of players.entries())await p.call('join',{action:'join',code,name:'Bandymas '+i})
  const p=players[0]
  await admin.action('begin')
  for(let i=0;i<5;i++)await admin.action('next')
  if(packId)for(let i=1;i<5;i++){
    await tv.action('ready');await admin.action('lock');await admin.action('reveal')
    await admin.action('next');await admin.action('next')
  }
  await tv.action('ready')
  if(packId)await tv.action('shown')
  const unique=id()
  await p.action('vote',{choice:'b',commandId:unique})
  const before=await p.state()
  assert.equal(before.vote,'b')
  const repeated=spawn(process.execPath,['src/server/main.ts'],{env,timeout:5000})
  const [exit]=await once(repeated,'exit')
  assert.equal(exit,1)
  assert.equal((await admin.call('admin/log?format=check')).seq,before.seq,'Antras procesas pakeitė veikiančios partijos žurnalą')
  await kill()
  await boot()
  const after=await p.state()
  assert.equal(after.packId,packId)
  assert.equal(after.totalQuestions,packId?30:50)
  assert.deepEqual(after.question,before.question)
  assert.equal(after.me?.id,before.me?.id)
  assert.equal(after.vote,'b')
  assert.equal(after.attemptId,before.attemptId)
  assert.equal(after.phase,'question')
  assert.deepEqual(after.teams,before.teams)
  assert.ok(after.paused)
  assert.ok(after.remaining>31000&&after.remaining<=35000)
  await p.action('vote',{choice:'b',commandId:unique})
  await tv.connect();await tv.call('tv',{sound:true})
  await admin.action('resume');await admin.action('lock');await admin.action('reveal')
  const score=await p.state()
  assert.equal(score.teams.reduce((total,t)=>total+t.score,0),1)
  await kill()
  await boot()
  const result=await p.state()
  assert.ok(result.paused)
  assert.equal(result.phase,'answer')
  assert.equal(result.vote,'b')
  assert.deepEqual(result.teams,score.teams)
  const check=await admin.call('admin/log?format=check')
  assert.equal(check.scores.reduce((a:number,b:number)=>a+b),1)
  const votes=await admin.call('admin/log?type=vote')
  assert.equal(votes.total,1)
  if(packId){
    await tv.connect();await tv.call('tv',{sound:true})
    await admin.action('resume');await admin.action('next');await admin.action('next')
    assert.equal((await admin.state()).admin!.nextIds.at(-1),'sk26-30')
  }
  await kill()
})
