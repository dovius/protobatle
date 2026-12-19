import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import type { Store } from '../src/server/store.ts'
import { inspectLayout } from './layout.ts'

type Snap=(page:Page,name:string,full?:boolean)=>Promise<void>
const demoButton=(p:Page)=>p.getByRole('button',{name:'Demo',exact:true})
const start=(p:Page)=>p.getByRole('button',{name:'Pradėti',exact:true})

export async function openDemo(s:Store,admin:Page,tv:Page,snap:Snap){
  await snap(admin,'55-demo-mygtukas')
  const old=s.game.id
  admin.once('dialog',d=>d.dismiss())
  await demoButton(admin).click()
  assert.equal(s.game.id,old)
  admin.once('dialog',d=>d.accept())
  await demoButton(admin).click()
  await tv.locator('.signal').filter({hasText:'Demo'}).waitFor()
  await tv.locator('.qr-card img[src$="'+s.game.id+'"]').waitFor()
  await admin.getByText('Startui reikia bent 2 žaidėjų ir TV su garsu.').waitFor()
  assert.ok(s.game.demo&&!s.game.rehearsal)
  assert.equal(s.game.slots.length,6)
  assert.equal(s.game.people.length,0)
  assert.notEqual(s.game.id,old)
  assert.ok(await start(admin).isDisabled())
  await snap(admin,'55-demo-valdymas')
  await snap(tv,'55-demo-tv')
}

export async function playDemo(s:Store,admin:Page,tv:Page,phone:Page,snap:Snap){
  const version=s.cat.current()
  await tv.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen()})
  await phone.getByText('Laukiame antro žaidėjo').waitFor()
  await admin.getByText('Prisijungę 1 / 2').waitFor()
  assert.ok(await start(admin).isDisabled())
  await snap(phone,'55-demo-laukiamasis')
  const [other]=await Promise.all([admin.waitForEvent('popup'),admin.getByRole('link',{name:'Prisijungti kaip žaidėjui'}).click()])
  other.setDefaultTimeout(7000)
  assert.notEqual(phone.context(),other.context())
  assert.equal(await other.locator('[name=code]').inputValue(),s.game.code)
  await other.locator('[name=name]').fill('Snaigė')
  await other.getByRole('button',{name:'Prisijungti'}).click()
  const phones=[phone,other]
  for(const p of phones) {
    await p.getByText('Abu prisijungėte!').waitFor()
    await p.getByText('2 turai · 6 klausimai').waitFor()
    assert.equal(await p.locator('.team-list button:enabled').count(),0)
  }
  await admin.getByText('Prisijungę 2 / 2').waitFor()
  await tv.getByText('Prisijungė 2',{exact:true}).waitFor()
  assert.deepEqual(s.game.people.map(p=>p.name),['Žaibas','Snaigė'])
  assert.deepEqual(s.game.teams.map(t=>t.members),s.game.people.map(p=>[p.id]))
  assert.ok(!s.game.people.some(p=>p.bot))
  await snap(admin,'55-demo-startas')
  await snap(phone,'55-demo-dviese')
  await snap(tv,'55-demo-dviese-tv')
  await start(admin).click()
  await phone.getByLabel('Komandos vardas').waitFor()
  await tv.locator('.team-build').waitFor()
  await snap(phone,'55-demo-vardas')
  await snap(tv,'55-demo-vardai-tv')
  await Promise.all(phones.map(async(p,i)=>{
    await p.getByLabel('Komandos vardas').fill(i?'Šerkšnas':'Pūga')
    await p.getByRole('button',{name:'Patvirtinti vardą'}).click()
    const canvas=p.locator('.canvas svg')
    await canvas.waitFor({timeout:15000})
    if(!i)await snap(p,'55-demo-piesimas')
    const box=await canvas.boundingBox()
    assert.ok(box)
    const points=i?[[.25,.25],[.75,.75],[.75,.25],[.25,.75],[.25,.25]]:[[.2,.7],[.5,.2],[.8,.7],[.2,.7]]
    for(const [j,[x,y]] of points.entries()){
      await p.mouse.move(box.x+x*box.width,box.y+y*box.height)
      if(!j)await p.mouse.down()
    }
    await p.mouse.up()
    await p.getByText('Baigta').click()
  }))
  await tv.locator('.showcase').waitFor({timeout:17000})
  await snap(tv,'55-demo-herbas-tv')
  await tv.locator('.round-card').waitFor()
  await snap(tv,'55-demo-turas-tv')
  async function capture(p:Page,tag:string){
    assert.deepEqual(await inspectLayout(p,tag),[])
    await snap(p,'56-'+tag+'-'+p.viewportSize()!.width)
  }
  async function layouts(tag:string){
    await Promise.all(phones.map(p=>capture(p,tag)))
    for(const [width,height] of [[1920,1080],[1280,720]]){
      await tv.setViewportSize({width,height})
      await capture(tv,tag)
    }
  }
  for(let i=0;i<6;i++){
    await phone.locator('button.option:enabled').first().waitFor({timeout:35000})
    const a=s.game.attempt!
    assert.equal(a.q.id,'demo-0'+(i+1))
    assert.equal(a.slot.round,Math.floor(i/3))
    assert.deepEqual(a.votes,{})
    await Promise.all(phones.map(async(p,j)=>{
      const choice=j?[1,0,1,1,1,3][i]:[1,3,0,2,1,2][i]
      await p.locator('button.option').nth(choice).click()
      await p.getByText('Balsas priimtas',{exact:true}).waitFor()
    }))
    assert.equal(Object.keys(s.game.attempt!.votes).length,2)
    if(i===0){
      await other.reload()
      await other.getByText('Balsas priimtas',{exact:true}).waitFor()
      assert.equal(s.game.people.length,2)
    }
    await layouts(a.q.id)
    await phone.getByText('Teisingas atsakymas').waitFor({timeout:20000})
    await layouts(a.q.id+'-r')
    if(i===2){
      await phone.getByText('Pertrauka',{exact:true}).waitFor({timeout:10000})
      await snap(tv,'57-demo-pertrauka')
    }
    console.log('Demo dviese',i+1,'iš 6')
  }
  await tv.locator('.finale').waitFor({timeout:12000})
  for(const p of phones)await p.getByText('Galutinė lentelė').waitFor()
  await snap(tv,'57-demo-finalas-tv')
  await snap(phone,'57-demo-finalas-tel')
  await snap(admin,'57-demo-finalas-valdymas')
  const events=s.events()
  assert.equal(events.filter(e=>e.type==='vote').length,12)
  assert.equal(events.slice(events.findIndex(e=>e.type==='begin')+1).filter(e=>e.role==='admin').length,0)
  assert.equal(s.cat.current(),version)
  assert.equal(s.verify().phase,'final')
  assert.deepEqual(s.verify().scores,[6,2])
  assert.deepEqual(s.game.teams.map(t=>t.name),['Pūga','Šerkšnas'])
  const copy=await s.restore(s.archive(),{role:'admin',id:'patikra'})
  assert.ok(s.row(copy).state.demo)
  assert.deepEqual(s.verify(copy).scores,s.verify().scores)
  await admin.getByText('Partijos ir repeticija',{exact:true}).click()
  admin.once('dialog',d=>d.accept())
  await admin.getByRole('button',{name:'Nauja partija'}).click()
  await admin.getByText('Prisijungę 0 / 0').waitFor()
  assert.equal(s.game.slots.length,50)
  assert.equal(s.game.version,version)
  assert.equal(s.game.demo,false)
}
