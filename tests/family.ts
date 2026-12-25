import assert from 'node:assert/strict'
import type {Page} from 'playwright'
import {familyId,letters,type View} from '../src/shared/model.ts'
import type {Store} from '../src/server/store.ts'
import {inspectLayout} from './layout.ts'

type Snap=(page:Page,name:string)=>Promise<void>
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
const state=async(p:Page,role='player'):Promise<View>=>p.evaluate(async r=>(await fetch('/api/state?role='+r)).json(),role)

export async function openFamily(s:Store,admin:Page,tv:Page,snap:Snap,evening:boolean){
  const old=s.game.id,original=s.cat.current()
  await admin.getByText('Partijos ir repeticija',{exact:true}).click()
  const select=admin.getByRole('combobox',{name:'Rinkinys',exact:true})
  await select.selectOption({label:'Šeimos Kalėdos 2026'})
  assert.equal(await select.inputValue(),familyId)
  admin.once('dialog',d=>d.accept())
  await button(admin,'Nauja partija').click()
  await tv.locator('.family-title').waitFor()
  await tv.locator('.qr-card img[src$="'+s.game.id+'"]').waitFor()
  assert.equal(await tv.locator('.family-title h1').innerText(),'Šeimos Kalėdos')
  assert.equal(await tv.locator('.family-title p').innerText(),'Ukmergė • Kupiškis • Vilnius')
  assert.deepEqual(await inspectLayout(tv,'laukiamasis'),[])
  assert.equal(s.row(old).state.version,original)
  assert.equal(s.cat.current(),original)
  assert.equal(s.game.version,s.cat.current(familyId))
  assert.equal(s.game.slots.length,30)
  assert.equal(s.game.reserve.length,3)
  await snap(tv,'laukiamasis')
  await snap(admin,'valdymas')
  if(evening)return
  await admin.getByText('Eiga ir trukmės',{exact:true}).click()
  const times={naming:5,drawing:8,showcase:1,round:2,question:3,logic:4,locked:1,answer:2,results:1,break:3}
  for(const [key,value] of Object.entries(times))await admin.locator('input[name="'+key+'"]').fill(String(value))
  await button(admin,'Išsaugoti trukmes').click()
  await admin.getByText('Eiga ir trukmės',{exact:true}).click()
  assert.deepEqual(s.game.settings,times)
}
export async function playFamily(s:Store,admin:Page,tv:Page,phone:Page,guest:()=>Promise<Page>,snap:Snap,evening:boolean){
  const [host]=await Promise.all([admin.waitForEvent('popup'),admin.getByRole('link',{name:'Prisijungti kaip žaidėjui'}).click()])
  const phones=[phone,host,...await Promise.all(Array.from({length:4},guest))]
  const names=['Žaibas','Pušis','Žvaigždė','Snaigė','Mėta','Eglutė']
  for(const [i,p] of phones.entries()){
    if(i){
      await p.locator('[name=name]').fill(names[i])
      await button(p,'Prisijungti').click()
    }
    await p.locator('.team-list button').nth(i<3?0:1).click()
    await p.locator('.team-list [aria-pressed=true]').waitFor()
  }
  const issues:string[]=[]
  const capture=async (p:Page,tag:string)=>{
    issues.push(...await inspectLayout(p,tag))
    await snap(p,tag+'-'+p.viewportSize()!.width)
  }
  const screens=async(tag:string)=>Promise.all([capture(tv,tag),capture(phone,tag)])
  await admin.getByText('Prisijungę 6 / 6').waitFor()
  await tv.locator('.guest .tag').nth(5).waitFor()
  await screens('komandos')
  await button(admin,'Pradėti').click()
  const start=Date.now(),timeout=evening?150000:32000
  await phone.getByLabel('Komandos vardas').fill('Dar po šaukštą')
  await button(phone,'Patvirtinti vardą').click()
  await phone.locator('.accepted').waitFor()
  const canvas=phone.locator('.canvas svg')
  await canvas.waitFor({timeout})
  await screens('piesimas')
  const box=await canvas.boundingBox()
  assert.ok(box)
  await phone.mouse.move(box.x+40,box.y+55)
  await phone.mouse.down()
  await phone.mouse.move(box.x+200,box.y+205)
  await phone.mouse.up()
  await button(phone,'Baigta').click()
  await phone.locator('.draw-done').waitFor()
  async function intro(round:number){
    await tv.locator('.round-card').waitFor({timeout})
    await phone.locator('.phone-stage .kicker').waitFor({timeout})
    assert.equal(await tv.locator('.round-card h1').innerText(),s.game.rounds[round-1].title)
    assert.equal(await tv.locator('.round-card p').innerText(),s.game.rounds[round-1].intro)
    assert.equal(await tv.locator('.round-card strong').count(),round===1?1:0)
    await screens('turas-'+round)
  }
  await intro(1)
  assert.ok(s.game.teams.every(t=>t.name&&s.game.crests[t.id]))
  for(let n=1;n<=30;n++){
    await phone.locator('.option:enabled').first().waitFor({timeout})
    const a=s.game.attempt!,q=a.q
    assert.equal(q.id,'sk26-'+String(n).padStart(2,'0'))
    assert.equal(s.game.cursor,n-1)
    const key='q'+String(n).padStart(2,'0')
    const correct=q.correctOptionId,wrong=letters.find(id=>id!==correct)!
    const pre=await Promise.all([state(tv,'tv'),state(phone),state(admin,'admin')])
    for(const v of pre){
      assert.ok(!v.question?.correct&&!v.question?.explanation&&!v.question?.reveal)
      assert.ok(!v.teams.some(t=>t.choice||t.gained))
      const data=JSON.stringify(v)
      assert.doesNotMatch(data,/correctOptionId|verification|\.webp/)
      for(const slot of [...s.game.slots.slice(n),...s.game.reserve])assert.ok(!data.includes(s.cat.question(slot.version,slot.qid).question))
      assert.equal(v.totalQuestions,30)
      assert.equal(v.roundCount,3)
      if(v.role==='admin')assert.equal(v.question,undefined)
      else assert.deepEqual(v.question?.options,q.options)
    }
    assert.equal(await tv.locator('.tv-question .option').count(),4)
    const cells=await tv.locator('.tv-question .option').evaluateAll(nodes=>nodes.map(el=>[el.getBoundingClientRect().x,el.getBoundingClientRect().y]))
    assert.ok(cells[0][0]===cells[2][0]&&cells[0][1]===cells[1][1]&&cells[3][0]>cells[0][0]&&cells[3][1]>cells[0][1])
    if(n===30)for(const p of [tv,phone]){
      assert.equal(await p.locator('.tv-media,.zoom,.answer-media').count(),0)
      for(const path of ['/api/file/'+a.id+'/reveal','/api/file/'+s.events().find(e=>e.questionId==='sk26-05')!.attemptId+'/clue']){
        assert.equal((await p.request.get(new URL(path+'?role='+(p===tv?'tv':'player'),p.url()).href)).ok(),false)
      }
    }
    await Promise.all(phones.map(async(p,i)=>{
      await p.locator('.phone-question h2').filter({hasText:q.question}).waitFor()
      await p.locator('.option.opt-'+(i>=3||i===0&&n===1?wrong:correct)).click()
      await p.getByText('Balsas priimtas',{exact:true}).waitFor()
    }))
    assert.equal(Object.keys(s.game.attempt!.votes).length,6)
    assert.equal(s.game.phase,'question')
    if(n===1){
      await phone.locator('.option.opt-'+correct).click()
      await phone.getByText('Pakeista',{exact:true}).waitFor()
      await button(admin,'Pauzė').click()
      await phone.locator('.notice').waitFor()
      const left=s.game.remaining
      await button(admin,'15 s').click()
      await admin.locator('.clock').filter({hasText:String(Math.ceil(left/1000)+15)}).waitFor()
      assert.equal(s.game.remaining,left+15000)
      await phone.reload()
      await phone.locator('.option.chosen').waitFor()
      assert.equal((await state(phone)).vote,correct)
      assert.equal(s.game.people.length,6)
      const copy=await s.restore(s.archive(),{role:'admin',id:'patikra'})
      assert.deepEqual(s.row(copy).state.attempt,s.game.attempt)
      assert.equal(s.row(copy).state.remaining,left+15000)
      await button(admin,'Tęsti').click()
      await phone.locator('.notice').waitFor({state:'hidden'})
    }
    await screens(key)
    if(n===5){
      for(const p of [tv,phone]){
        const size=await p.locator('.tv-media img,.zoom img').first().boundingBox()
        assert.ok(size&&size.width>=(p===tv?400:300)&&size.height>=165)
      }
      assert.equal(s.game.attempt!.imageShown,true)
    }
    await tv.locator('.tv-question.locked').waitFor({timeout})
    if(n===30){
      for(const [p,role] of [[tv,'tv'],[phone,'player']] as const){
        const {question}=await state(p,role)
        assert.ok(question&&!question.correct&&!question.media&&!question.reveal)
        assert.equal(await p.locator('.answer-media,.zoom,.tv-media').count(),0)
      }
      await screens(key+'-locked')
    }
    await tv.locator('.tv-answer').waitFor({timeout})
    await phone.locator('.correct').waitFor()
    assert.equal(s.game.teams[0].score,n)
    assert.equal(s.game.teams[1].score,0)
    assert.equal(await tv.locator('.explain p').innerText(),q.explanation)
    if(n===30)for(const p of [tv,phone])await p.locator('.answer-media img,.zoom img').waitFor()
    await screens(key+'-r')
    if(n===10||n===20){
      await tv.locator('.tv-break p').waitFor({timeout})
      await phone.locator('.stage-scores').waitFor()
      assert.equal(await tv.locator('.tv-break p').innerText(),s.game.rounds[n/10-1].conversation)
      await screens('pertrauka-'+n)
      await intro(n/10+1)
    }
    if(n%5===0)console.log('Šeimos partija',n,'/ 30, išdėstymo klaidų',issues.length)
  }
  await tv.locator('.finale').waitFor({timeout})
  await phone.locator('.phone-winners').waitFor()
  await screens('finalas')
  assert.equal(await tv.locator('.finale .crest').count(),2)
  assert.ok((await tv.locator('.finale').innerText()).includes('30 / 30'))
  const events=s.events()
  assert.equal(events.filter(e=>e.type==='vote').length,180)
  assert.equal(events.filter(e=>e.type==='changeVote').length,1)
  assert.equal(events.filter(e=>e.data.changes.phase==='break').length,2)
  assert.equal(events.filter(e=>e.data.changes.phase==='answer').length,30)
  assert.equal(s.verify().phase,'final')
  const copy=await s.restore(s.archive(),{role:'admin',id:'patikra'})
  assert.deepEqual(s.verify(copy).scores,[30,0])
  assert.equal(s.row(copy).state.packId,familyId)
  assert.equal(s.game.reserve.length,3)
  await admin.getByText('Partijos ir repeticija',{exact:true}).click()
  await admin.getByRole('combobox',{name:'Rinkinys',exact:true}).selectOption('')
  admin.once('dialog',d=>d.accept())
  await button(admin,'Nauja partija').click()
  await tv.locator('.tv-edition').waitFor()
  assert.equal(s.game.slots.length,50)
  assert.equal(s.game.version,s.cat.current())
  console.log('Šeimos partija 30/30, grįžimas prie draugų, trukmė',Math.round((Date.now()-start)/1000),'s')
  assert.deepEqual(issues,[])
}
