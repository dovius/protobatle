import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { command, csv, replay, Store } from '../src/server/store.ts'
import { database, Catalog, savePack, readPack } from '../src/server/catalog.ts'
import { fresh } from './helpers.ts'
import { id, gifts, teamOf } from '../src/server/rules.ts'
import { view } from '../src/server/view.ts'
import { allQuestions } from '../src/shared/content.ts'
import { layout } from '../src/shared/crest.ts'
import { letters, type Actor } from '../src/shared/model.ts'

const admin:Actor={role:'admin',id:id()},tv:Actor={role:'tv',id:id()}
const player=(pid=id()):Actor=>({role:'player',id:pid})
const present={online:new Set<string>(),tvOnline:true,volumeReady:true}
async function fixture(t:TestContext,count=15) {
  const f=await fresh()
  t.after(f.cleanup)
  const {s}=f
  const run=(action:string,data:Record<string,unknown>={},who=admin)=>s.run(command(s.game,action,{
    control:s.game.control,cycle:s.game.cycle,attemptId:s.game.attempt?.id,...data}),who,true)
  const join=(name:string)=>{const a=player();run('join',{code:s.game.code,name},a);return a}
  const players=Array.from({length:count},(_,i)=>join('Svečias '+(i+1)))
  const next=()=>run('next')
  function start() {
    run('begin')
    next()
    next()
    for(const _ of s.game.teams)next()
    next()
    run('ready',{},tv)
  }
  return {...f,run,join,players,next,start}
}
test('Komandos ir herbo kompozicijos visiems dydžiams',async t=>{
  const {s,run}=await fixture(t,0)
  for(const [n,k,sizes] of [[4,0,[2,2]],[14,0,[5,5,4]],[15,0,[5,5,5]],[16,0,[6,5,5]],[16,4,[4,4,4,4]],[23,0,[5,5,5,4,4]],[30,6,[5,5,5,5,5,5]]] as const){
    s.create(admin,n)
    run('shuffle',{count:k})
    assert.deepEqual(s.game.teams.map(team=>team.members.length),sizes)
    assert.equal(new Set(s.game.teams.flatMap(t=>t.members)).size,n)
    for(const t of s.game.teams)assert.equal(t.captain,t.members[0])
    run('begin');run('next')
    const actor=player(s.game.people[0].id)
    const drawing={strokes:[{color:1,size:16,points:[0,0,500,500,1000,1000]}],rev:1,done:false}
    run('draw',{drawing},actor)
    assert.throws(()=>run('draw',{drawing:{...drawing,rev:2,strokes:[{color:1,size:16,points:[0,-1]}]}},actor))
    run('next')
    assert.ok(s.game.drawings[actor.id].done)
    assert.equal(Object.keys(s.game.crests).length,sizes.length)
    assert.match(s.game.crests[teamOf(s.game.teams,actor.id)!.id],/M0 0 500 500 1000 1000/)
    assert.deepEqual(replay(s.events()).crests,s.game.crests)
    s.verify()
  }
  for(let n=1;n<=30;n++){
    const tiles=layout(n)
    assert.equal(tiles.length,n)
    for(const [i,[x,y,d]] of tiles.entries()){
      assert.ok(x-d/2>35&&x+d/2<365&&y-d/2>45&&y+d/2<321)
      for(const [cx,cy,r] of tiles.slice(i+1))assert.ok(Math.max(Math.abs(x-cx),Math.abs(y-cy))>=(r+d)/2)
    }
  }
})
test('Atveriant partiją jos žurnalas ir aktyvios partijos ID pasikeičia kartu',async t=>{
  const {s,start}=await fixture(t,4)
  start()
  const original=s.game.id
  s.create(admin)
  const lobby=s.game.id
  const paused=s.row(original).state
  assert.ok(paused.paused)
  assert.throws(()=>s.select(original,admin,s.events(original)[0].commandId))
  assert.equal(s.game.id,lobby)
  assert.equal(s.cat.get('active'),lobby)
  s.select(original,admin)
  assert.equal(s.cat.get('active'),original)
  assert.deepEqual(s.game,paused)
  s.verify()
})
test('Paskutinis balsas, unikalios komandos, terminas, persikėlimas ir vėluojantis žaidėjas',async t=>{
  const {s,run,join,start,players}=await fixture(t)
  assert.throws(()=>join('sVečiAs 1'),/užimtas/)
  start()
  const a=s.game.attempt!, first=a.roster[0], voters=first.members.map(player)
  const v=command(s.game,'vote',{attemptId:a.id,choice:'a'})
  s.run(v,voters[1])
  const seq=s.seq
  s.run(v,voters[1])
  assert.equal(s.seq,seq)
  run('vote',{choice:'b'},voters[1])
  s.run(v,voters[1])
  assert.equal(s.game.attempt!.votes[voters[1].id],'b')
  run('vote',{choice:'c'},voters[0])
  run('captain',{team:first.id,person:voters[1].id})
  run('move',{team:'t2',person:voters[1].id})
  const late=join('Vėluojantis')
  assert.throws(()=>run('vote',{choice:'c'},late),/kito klausimo/)
  assert.throws(()=>s.run(command(s.game,'vote',{attemptId:a.id,choice:'b'}),players[0],true,s.game.deadline),/baigėsi/)
  assert.equal(s.game.attempt!.roster[0].captain,voters[0].id)
  const voteScreen=view(s,voters[1],present,'')
  assert.equal(voteScreen.me!.team,'t1')
  assert.equal(voteScreen.vote,'b')
  assert.equal(voteScreen.teams[0].voted,2)
  assert.equal(view(s,player(a.roster[1].members[0]),present,'').teams[0].voted,0)
  const control=s.game.control
  run('lock')
  assert.throws(()=>run('lock',{control},{...admin,id:id()}),/kitame lange/)
  assert.throws(()=>run('vote',{choice:'a'},voters[1]),/baigėsi/)
  const d=s.game.attempt!.decisions
  assert.deepEqual([d.t1.choice,d.t1.reason,d.t1.decider,d.t2.choice],['c','captain',first.captain,null])
  run('reveal');run('next');run('next');run('ready',{},tv)
  assert.equal(s.game.attempt!.roster.flatMap(t=>t.members).length,16)
  assert.ok(s.game.attempt!.roster[1].members.includes(voters[1].id))
  assert.throws(()=>run('vote',{choice:'a',attemptId:a.id},voters[2]),/ankstesnio/)
  assert.equal(s.events().filter(e=>e.type==='rejectedVote').length,4)
  assert.match(csv(s.events()),/Pakeitė balsą/)
  assert.match(csv(s.events()),/Taip/)
  assert.match(csv(s.events()),/Lėmė kapitonas/)
  s.verify()
})
test('Taškų vienkartiškumas, anuliavimas, korekcijos, pakaitalas ir pauzė',async t=>{
  const {s,run,start}=await fixture(t,5)
  start()
  const a=s.game.attempt!,voter=player(a.roster[0].members[0])
  run('vote',{choice:a.q.correctOptionId},voter)
  run('pause')
  const left=s.game.remaining
  run('extend')
  assert.equal(s.game.remaining,left+15000)
  assert.throws(()=>run('vote',{choice:'b'},voter))
  run('resume')
  run('lock');run('reveal')
  assert.equal(s.game.teams[0].score,1)
  assert.throws(()=>run('reveal'))
  run('next');run('review')
  assert.equal(s.game.teams[0].score,1)
  run('score',{team:'t1',delta:3,reason:'patikra'})
  assert.equal(s.game.teams[0].score,4)
  run('undo',{reason:'grąžinu'})
  assert.equal(s.game.teams[0].score,1)
  assert.throws(()=>run('cancel',{reason:''}))
  run('cancel',{reason:'netikslumas'})
  assert.equal(s.game.teams[0].score,0)
  run('undo',{reason:'aišku'})
  assert.equal(s.game.teams[0].score,1)
  run('newAttempt',{reason:'pradedame iš naujo'})
  assert.notEqual(s.game.attempt!.id,a.id)
  assert.equal(s.game.teams[0].score,0)
  assert.equal(s.game.attempt!.q.id,a.q.id)
  run('reserve',{reason:'netinkama užuomina'})
  assert.equal(s.game.attempt!.q.id,'ats-1')
  assert.equal(s.game.cursor,0)
  assert.throws(()=>run('vote',{choice:'a'},voter))
  run('mediaError',{},tv)
  assert.ok(s.game.paused)
  run('media');run('ready',{},tv)
  assert.equal(s.game.phase,'question')
  s.verify()
})
test('Privatus turinys lieka serveryje. Anksčiau laiko neišsiunčiami atsakymai',async t=>{
  const {s,run,start,players}=await fixture(t)
  start()
  const q=s.game.attempt!.q
  run('vote',{choice:'d'},players[0])
  for(const who of [tv,admin,players[1]]){
    const data=view(s,who,present,'')
    assert.ok(!data.vote)
    const payload=JSON.stringify(data)
    for(const term of ['verification','correct','explanation','decisions','votes','https://',q.explanation,s.cat.question(s.game.version,'r1-q02').question])assert.ok(!payload.includes(term),term)
    if(who.role==='admin')assert.equal(data.question,undefined)
    assert.throws(()=>run('score',{delta:3,team:'t1'},who))
  }
  run('lock')
  assert.equal(view(s,tv,present,'').question?.correct,undefined)
  run('reveal')
  assert.equal(view(s,players[0],present,'').question?.correct,q.correctOptionId)
})
test('Archyvas atkuria žaidimą tuščioje bazėje ir atskiroje to paties disko kopijoje',async t=>{
  const {s,dir,secret,start,players,run}=await fixture(t)
  start()
  run('vote',{choice:'a'},players[0])
  run('vote',{choice:'b'},players[0])
  const previous=structuredClone(s.game)
  const archive=s.archive()
  const db=database(join(dir,'empty'))
  t.after(()=>db.close())
  const target=new Store(new Catalog(db,join(dir,'new-media')),secret)
  const damaged=Buffer.from(archive)
  damaged[40]^=255
  await assert.rejects(target.restore(damaged,admin),/kopija/)
  await target.restore(archive,admin,true)
  assert.ok(target.game.paused)
  assert.notEqual(target.game.id,previous.id)
  for(const key of ['teams','people','crests','drawings','attempt','slots','phase','version'] as const)assert.deepEqual(target.game[key],previous[key])
  await target.cat.verify(target.game.version)
  assert.deepEqual(s.game,previous)
  const copy=await s.restore(archive,admin)
  assert.deepEqual(s.game,previous)
  assert.deepEqual(s.row(copy).state.attempt,previous.attempt)
  s.verify(copy)
  s.backup(join(dir,'backups'))
  assert.ok(readdirSync(join(dir,'backups'))[0].endsWith('.pbt'))
  assert.throws(()=>s.db.exec('DELETE FROM game_events'))
  assert.throws(()=>s.db.exec('UPDATE game_events SET seq=4'))
})
test('Kopijuojant per CLI žaidimas tęsiasi, o patikra ir failas apima tuos pačius balsus',async t=>{
  const {s,dir,secret,start,players,run}=await fixture(t,4)
  start()
  const backups=join(dir,'backups')
  const env={...process.env,DATA_DIR:dir,MEDIA_DIR:s.cat.dir,BACKUP_DIR:backups,BACKUP_KEY:secret}
  let i=0
  const votes=setInterval(()=>run('vote',{choice:letters[i++%4]},players[0]),10)
  const {stdout}=await promisify(execFile)(process.execPath,['scripts/content.ts','backup'],{env})
    .finally(()=>clearInterval(votes))
  const [file]=readdirSync(backups)
  const seq=Number(file.slice(-14,-4))
  assert.ok(seq<s.seq)
  assert.ok(stdout.includes('seq: '+seq+','))
  const copy=await s.restore(readFileSync(join(backups,file)),admin)
  assert.equal(s.row(copy).seq,seq+1)
  assert.deepEqual(s.row(copy).state.attempt,replay(s.events().slice(0,seq)).attempt)
})
test('Prarastą mediją galima atkurti tik iš identiško failo',async t=>{
  const {cat,s}=await fixture(t,0)
  const pack=cat.edition(cat.current())
  const hash=pack.hashes['m21.wav'],file=join(cat.dir,hash)
  const saved=cat.blob(hash)
  unlinkSync(file)
  await cat.verify(cat.current())
  assert.deepEqual(readFileSync(file),saved)
  writeFileSync(file,'klaida')
  assert.deepEqual(cat.blob(hash),saved)
  const other=cat.storeBlob(Buffer.from('Kitas failas'))
  unlinkSync(join(cat.dir,other))
  assert.throws(()=>cat.blob(other),/Trūksta/)
  assert.ok(cat.missing.has(other))
  cat.storeBlob(Buffer.from('Kitas failas'))
  assert.equal(cat.missing.size,0)
  s.verify()
})
test('Turinio leidimas įšaldytas, grąžinimas ir dar nerodyto klausimo pakeitimas',async t=>{
  const {cat,s,dir,run,start}=await fixture(t)
  const old=cat.current()
  const edition=cat.edition(old)
  const altered=structuredClone(edition.pack)
  for(const i of [1,8])altered.rounds[1].questions[i].question+=' Tikrai?'
  altered.rounds[4].questions[2].question+=' Rinkis.'
  const output=join(dir,'paketas')
  savePack(altered,output,f=>cat.blob(edition.hashes[f]))
  assert.deepEqual(readPack(output),altered)
  const updated=await cat.install(output)
  assert.notEqual(old,updated)
  assert.ok(s.game.slots.every(slot=>slot.version===old))
  start()
  assert.throws(()=>run('updateSlot',{qid:'r1-q01'}))
  run('updateSlot',{qid:'r2-q02'})
  assert.equal(s.game.slots[11].version,updated)
  assert.equal(s.game.slots[18].version,old)
  cat.set('published',old)
  s.verify()
  assert.equal(cat.current(),old)
  for(const patch of [{media:'../etc/shadow'},{question:'<script>'},{kind:'custom'},{css:'display:none'},{correctOptionId:'e'}]){
    const broken=structuredClone(altered)
    Object.assign(broken.rounds[0].questions[0],patch)
    await assert.rejects(cat.prepare(broken,()=>Buffer.alloc(0)))
  }
  const changed=structuredClone(altered)
  changed.rounds[1].questions[0].id=changed.rounds[0].questions[0].id
  await assert.rejects(cat.prepare(changed,()=>Buffer.alloc(0)),/Kartojasi/)
  writeFileSync(join(output,'round-03.json'),'{\n "klausimas": }')
  await assert.rejects(cat.install(output),/round-03\.json.*netaisyklingas JSON/)
  assert.equal(cat.current(),old)
  const copy=await s.restore(s.archive(),admin)
  assert.deepEqual(s.row(copy).state.slots,s.game.slots)
})
test('50+5, vietinė medija, variantų balansas ir visų dalyvių skaičių dovanų sprendimas',async()=>{
  const p=readPack(),q=allQuestions(p)
  assert.deepEqual(p.rounds.map(r=>r.questions.length),[10,10,10,10,10])
  assert.equal(q.length,55)
  assert.deepEqual(letters.map(l=>q.slice(0,50).filter(k=>k.correctOptionId===l).length),[12,12,13,13])
  assert.deepEqual(['easy','medium','hard'].map(level=>q.slice(0,50).filter(k=>k.difficulty===level).length),[15,25,10])
  assert.ok(p.rounds[2].questions.every(k=>k.media))
  for(const entry of q) {
    assert.equal(entry.options.filter(o=>o.id===entry.correctOptionId).length,1)
    assert.ok(!/TODO|lorem|\{\{|pavyzdinis klausimas/i.test(JSON.stringify(entry)))
  }
  for(const f of Object.keys(p.media))assert.ok(readFileSync('content/kaledos-2026/media/'+f).length>100)
  for(let i=4;i<=30;i++) {
    const {q:question,n}=gifts(q[49],i)
    assert.equal(n,i<6?15:i)
    assert.equal(new Set(question.options.map(o=>o.text)).size,4)
    assert.equal(Number(question.options.find(o=>o.id===question.correctOptionId)!.text),n%2?(n-3)/2:n/2)
  }
})

test('Pašalintas piešinys negrįžta automatiškai, korekcijos nepanaikina kitų darbų',async t=>{
  const {s,run,join,players}=await fixture(t,6)
  assert.throws(()=>run('join',{name:'Kitas',code:s.game.code},players[0]),/prisijungta/)
  run('begin');run('next')
  const drawing={strokes:[{color:1,size:16,points:[21,33]}],rev:1,done:false}
  run('draw',{drawing},players[0])
  run('removeDrawing',{person:players[0].id,reason:'Netikslus piešinys'})
  assert.throws(()=>run('draw',{drawing:{...drawing,rev:20}},players[0]))
  run('draw',{drawing},players[1])
  run('undo',{reason:'Leistinas piešinys'})
  assert.equal(s.game.drawings[players[0].id].strokes.length,1)
  assert.deepEqual(s.game.drawings[players[1].id],drawing)
  run('score',{team:'t2',delta:2,reason:'Bandymas'})
  const late=join('Papildomas')
  assert.throws(()=>run('undo',{reason:'Jau pakeista'}))
  assert.ok(teamOf(s.game.teams,late.id))
  s.verify()
})

test('Kartojant sugedusią mediją laikas palaukia TV. Pakaitalas ir anuliavimas išlieka atskiri',async t=>{
  const {s,run,start}=await fixture(t,4)
  const edition=structuredClone(s.cat.edition(s.cat.current()))
  edition.pack.rounds[0].questions[0].media='m21.wav'
  s.cat.put(edition)
  run('updateSlot',{qid:'r1-q01'})
  start()
  const a=s.game.attempt!
  run('vote',{choice:'a'},player(a.roster[0].captain))
  run('mediaError',{},tv)
  const left=s.game.remaining
  run('media')
  assert.equal(s.game.deadline,0)
  assert.equal(s.game.phase,'loading')
  const ready=run('ready',{},tv)
  assert.equal(s.game.deadline-Date.parse(ready.at),left)
  assert.equal(s.game.attempt!.votes[a.roster[0].captain],'a')
  const swap=run('reserve',{reason:'Netiksli formuluotė'})
  const events=s.events().slice(-2)
  assert.deepEqual(events.map(e=>e.type),['cancel','reserve'])
  assert.equal(events[0].attemptId,a.id)
  assert.ok(events[0].data.changes.attempt?.cancelled)
  assert.equal(events[1].attemptId,s.game.attempt!.id)
  const seq=s.seq
  s.run(command(s.game,'reserve',{commandId:swap.commandId}),admin)
  assert.equal(s.seq,seq)
  s.verify()
})
