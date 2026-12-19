import assert from 'node:assert/strict'
import { request, type Page } from 'playwright'
import { command, server, type Store } from '../src/server/store.ts'
import { inspectLayout } from './layout.ts'
import { connectStream } from './helpers.ts'

export function shortGame(s:Store){
  const edition=structuredClone(s.cat.edition(s.cat.current()))
  edition.pack.rounds=edition.pack.rounds.slice(2).filter((_,i)=>i!==1)
  for(const [i,r] of edition.pack.rounds.entries())r.questions=[r.questions[i?9:7]]
  s.cat.put(edition)
  s.create(server)
}

export async function inspectCrowd(s:Store,base:string,tv:Page,phone:Page,admin:Page,snap:(p:Page,name:string,full?:boolean)=>Promise<void>,waitFor:(fn:()=>boolean)=>Promise<void>){
  const headers={'X-Protobetlas':'1'}
  const devices=[phone.request]
  const streams:(()=>void)[]=[]
  const nicknames=['Kankorėžiukas','ŽiemosPusnynas','ČempionųPusnis','Šaltibarščiai','MėnulioŽiburys','ŽvaigždžiųPūga']
  async function add(count:number){
    for(let i=devices.length;i<count;i++){
      const d=await request.newContext({baseURL:base,extraHTTPHeaders:headers})
      const name=nicknames[i%nicknames.length]+' '+i
      const result=await d.post('/api/join',{data:{name,code:s.game.code,action:'join'}})
      assert.ok(result.ok(),name)
      devices.push(d)
      streams.push(await connectStream(base,s.game.id,d))
    }
    await tv.getByText('Prisijungė '+count,{exact:true}).waitFor()
  }
  async function control(action:string,params:Record<string,unknown>={}){
    const c=command(s.game,action,{...params,control:s.game.control})
    const r=await admin.request.post(base+'/api/cmd?role=admin',{data:c,headers})
    assert.ok(r.ok(),action+' '+await r.text())
  }
  const issues:string[]=[]
  async function record(name:string,both=false){
    for(const [width,height,pw,ph] of [[1280,720,360,800],[1920,1080,390,844]]){
      await Promise.all([tv.setViewportSize({width,height}),phone.setViewportSize({width:pw,height:ph})])
      issues.push(...await inspectLayout(tv,name))
      if(both)issues.push(...await inspectLayout(phone,name))
      if(width===1280){
        await snap(tv,name)
        if(both)await snap(phone,name+'-tel',true)
      }
    }
  }
  await tv.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen()})
  await add(23)
  await control('shuffle',{count:0})
  await tv.locator('.guest .tag').first().waitFor()
  await record('33-sveciai-23')
  await add(30)
  await control('shuffle',{count:6})
  await tv.locator('.guest .tag').nth(29).waitFor()
  await record('33-sveciai-30')
  await control('move',{person:s.game.teams[5].members.at(-1),team:'t1'})
  const names=['Paskutiniai kūčiukai','Belaidžiai mandarinai','Senelio pavaduotojai','Švieži šaltibarščiai','Kaimyno slaptažodis','Karštas kompaktas']
  for(const [i,t] of s.game.teams.entries())await control('rename',{team:t.id,name:names[i]})
  await control('mode')
  await control('begin')
  await tv.locator('.team-roster').first().waitFor()
  await record('34-vardai')
  await control('next')
  await tv.locator('.progress').first().waitFor()
  await record('35-piesimas',true)
  await control('next')
  for(let i=0;i<6;i++){
    await tv.locator('.showcase h1').getByText(names[i],{exact:true}).or(tv.getByRole('heading',{name:names[i],exact:true})).first().waitFor()
    if([0,1,5].includes(i))await record('36-herbas-'+s.game.teams[i].slots.length)
    await control('next')
  }
  await tv.locator('.round-card').waitFor()
  await tv.route('**/api/file/**',route=>route.abort())
  await control('next')
  await tv.getByText('Pauzė',{exact:true}).waitFor()
  const mediaProblem=admin.locator('.warn').filter({hasText:'TV nepavyko'})
  await mediaProblem.waitFor()
  assert.equal(s.game.deadline,0)
  assert.ok(s.game.mediaError)
  assert.ok(await admin.getByRole('button',{name:'Tęsti',exact:true}).isDisabled())
  await snap(tv,'37-medijos-pauze')
  await snap(admin,'37-medijos-valdymas',true)
  await tv.unroute('**/api/file/**')
  let loads=0
  tv.on('request',req=>{if(req.url().includes('/clue?role=tv'))loads++})
  await admin.getByText('Kartoti mediją').click()
  await waitFor(()=>s.game.phase==='question')
  await phone.locator('.option').first().waitFor()
  assert.ok(s.game.attempt?.q.reveal)
  const reveal=base+'/api/file/'+s.game.attempt.id+'/reveal?role='
  for(const [role,p] of [['tv',tv],['player',phone]] as const)assert.ok(!(await p.request.get(reveal+role)).ok())
  await record('38-klausimas',true)
  assert.equal(loads,1)
  await tv.route('**/api/file/**',route=>route.abort())
  await admin.getByText('Kartoti mediją').click()
  await waitFor(()=>s.game.mediaError)
  await mediaProblem.waitFor()
  const left=s.game.remaining
  assert.ok(left>0&&s.game.deadline===0)
  await tv.unroute('**/api/file/**')
  await admin.getByText('Kartoti mediją').click()
  await waitFor(()=>s.game.phase==='question'&&!s.game.paused&&s.game.deadline>0)
  assert.equal(s.game.deadline-s.game.attempt!.started,left)
  await phone.getByLabel('Išdidinti paveikslą').click()
  await phone.getByRole('dialog').waitFor()
  await snap(phone,'38-isdidinta')
  await phone.getByText('Užverti').click()
  await control('lock');await control('reveal')
  await tv.locator('.tv-answer').waitFor()
  assert.ok((await phone.request.get(reveal+'player')).ok())
  const render=tv.waitForResponse(r=>r.url().includes('/reveal?role=tv'))
  await admin.getByText('Kartoti mediją').click()
  assert.ok((await render).ok())
  await record('39-atsakymas',true)
  await control('next');await control('next')
  await tv.locator('.tv-break').waitFor()
  await record('40-pertrauka',true)
  await control('next');await control('next')
  await waitFor(()=>s.game.phase==='question')
  assert.equal(s.game.attempt?.n,30)
  assert.ok(!(await tv.request.get(reveal+'tv')).ok())
  await phone.locator('.option').first().waitFor()
  await record('41-dovanos',true)
  await control('lock');await control('reveal')
  await tv.locator('.pairs').waitFor()
  await record('41-poros',true)
  await control('next');await control('next')
  await tv.locator('.finale').waitFor()
  await record('42-lygiosios',true)
  assert.ok(s.game.teams.every(t=>t.score===0))
  await control('score',{team:'t1',delta:2,reason:'Eksperimentas'})
  await control('score',{team:'t2',delta:2,reason:'Eksperimentas'})
  await control('tie',{reason:'Dviejų lyderių lygiosios'})
  await waitFor(()=>s.game.phase==='question')
  assert.deepEqual(s.game.attempt!.roster.map(r=>r.id),['t1','t2'])
  const other=s.game.teams[2].captain
  const vote=async(pid:string)=>{
    const device=devices[s.game.people.findIndex(p=>p.id===pid)]
    return device.post(base+'/api/cmd?role=player',{headers,data:command(s.game,'vote',{choice:s.game.attempt!.q.correctOptionId,attemptId:s.game.attempt!.id})})
  }
  assert.ok(!(await vote(other)).ok())
  assert.ok((await vote(s.game.teams[0].captain)).ok())
  await tv.getByText('Stebi').first().waitFor()
  await record('43-papildomas',true)
  await control('lock');await control('reveal');await control('next');await control('next')
  await tv.locator('.finale').waitFor()
  assert.deepEqual(s.game.teams.map(t=>t.score),[3,2,0,0,0,0])
  await record('44-podiumas',true)
  s.verify()
  for(const close of streams)close()
  for(const d of devices.slice(1))await d.dispose()
  const many=command(s.game,'rehearsal',{count:30,control:s.game.control})
  assert.ok((await admin.request.post(base+'/api/admin/game',{data:many,headers})).ok())
  await control('mode')
  await control('shuffle',{count:3})
  for(const t of s.game.teams.slice(1))for(const person of t.members.slice(1))await control('move',{person,team:'t1'})
  await control('begin')
  await tv.locator('.team-roster').first().locator('span').nth(27).waitFor()
  await record('34-didele-komanda')
  await control('next');await control('next')
  await tv.locator('.showcase').waitFor()
  await record('36-herbas-28')
  s.verify()
  console.log('30 dalyvių, 4–6 dalių herbai, medijos klaida, lygiosios, trumpas paketas, atkūrimas',issues)
  assert.deepEqual(issues,[])
}
