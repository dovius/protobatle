import {chromium, webkit, firefox, request, type Page, type Locator, type Download} from 'playwright'
import {basename,join} from 'node:path'
import sharp from 'sharp'
import jsQR from 'jsqr'
import {command} from '../src/server/store.ts'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import {existsSync,mkdirSync,readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {application} from '../src/server/app.ts'
import {inspectLayout} from './layout.ts'
import {shortGame,inspectCrowd} from './crowd.ts'
import {inspectAdmin} from './admin.ts'
import {openDemo,playDemo} from './demo.ts'
import {openFamily,playFamily} from './family.ts'
import {familyRoot} from '../src/server/catalog.ts'
import {connectStream,fresh} from './helpers.ts'

async function waitFor(condition:()=>boolean) {
  const expiry=Date.now()+10000
  while(!condition()) {assert.ok(Date.now()<expiry,'Baigėsi laikas – '+String(condition));await delay(35)}
}
const engine=process.argv.includes('--webkit')?webkit:process.argv.includes('--firefox')?firefox:chromium
const chrome=process.argv.includes('--chrome')
const macFirefox='/Applications/Firefox.app/Contents/MacOS/firefox'
const nativeFirefox=engine===firefox&&existsSync(macFirefox)
const {s,secret,dir,cleanup}=await fresh()
await s.cat.install(familyRoot)
const browser=await engine.launch(nativeFirefox?{channel:'moz-firefox',executablePath:macFirefox,
  firefoxUserPrefs:{'browser.download.folderList':2,'browser.download.dir':dir,'browser.download.useDownloadDir':true,'ui.prefersReducedMotion':1}
}:{channel:chrome?'chrome':undefined})
async function saved(download:Download) {
  const file=await download.path()
  return nativeFirefox?join(dir,basename(download.suggestedFilename())):file
}
const crowd=process.argv.includes('--stress')
if(crowd)shortGame(s)
const config={secret,url:'http://192.168.10.11:3100',backups:dir+'/backups'}
const runtime=application(s,config)
const server=runtime.app.listen(0,'127.0.0.1')
await once(server,'listening')
const addr=server.address()
if (!addr || typeof addr === 'string') throw Error('Nėra adreso')
const base='http://127.0.0.1:'+addr.port
const evening=process.argv.includes('--evening')
const demo=process.argv.includes('--demo')
const family=process.argv.includes('--family')
const automatic=evening||process.argv.includes('--auto')
const temporary=process.argv.includes('--temporary')
const images=family?'.tmp/seimos-'+engine.name()+'/':evening?'.tmp/vakaras/':chrome?'.tmp/chrome/':process.argv.includes('--gallery')&&!temporary?'docs/screenshots/':'.tmp/'+engine.name()+'/'
mkdirSync('.tmp',{recursive:true})
mkdirSync(images,{recursive:true})
const errors:string[]=[]
// „Firefox“ per BiDi nepalaiko lietimo ir tinklo išjungimo komandų.
const press=(target:Locator)=>nativeFirefox?target.click():target.tap()
const point=(p:Page,x:number,y:number)=>nativeFirefox?p.mouse.click(x,y):p.touchscreen.tap(x,y)
async function offline(p:Page,enabled:boolean){
  if(!nativeFirefox)return p.context().setOffline(enabled)
  if(enabled)await p.route('**/api/**',route=>route.abort())
  else await p.unroute('**/api/**')
  await p.evaluate(lost=>window.dispatchEvent(new Event(lost?'offline':'online')),enabled)
}
async function page(path:string,width:number,height:number,touch=false){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!==firefox,locale:'lt-LT',reducedMotion:'reduce'})
  const p=await context.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(7000)
  await p.goto(base+path)
  await p.locator('.entry-window').waitFor()
  return p
}
async function snap(p:Page,name:string,fullPage=false){
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()))})
  await p.screenshot({path:images+name+'.png',fullPage,animations:'disabled'})
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name)
}
try {
  let phone=await page('/',360,800,true)
  const desktop=await page('/',1440,900)
  const admin=await page('/admin',390,844,true)
  const tv=await page('/tv',1280,720)
  await snap(phone,'01-prisijungimas-360')
  await snap(desktop,'01-prisijungimas')
  await snap(admin,'02-admin')
  await snap(tv,'03-tv-kodas')
  await press(phone.getByRole('button',{name:'Prisijungti'}))
  await phone.getByRole('alert').filter({hasText:'slapyvardį'}).waitFor()
  await phone.locator('[name=name]').fill('Žaibas')
  await phone.locator('[name=code]').fill('42')
  await press(phone.getByRole('button',{name:'Prisijungti'}))
  await phone.getByRole('alert').filter({hasText:'šešių skaitmenų'}).waitFor()
  await snap(phone,'01-netinkamas-kodas')
  await admin.locator('input').fill(secret)
  await admin.getByRole('button',{name:'Prisijungti'}).click()
  await admin.getByRole('button',{name:'Susieti TV'}).click()
  const pin=await admin.locator('.pair-pin b').innerText()
  await tv.locator('input').fill(pin)
  await tv.getByRole('button',{name:'Susieti TV'}).click()
  const enable=tv.getByRole('button',{name:'Įjungti garsą ir pradėti'})
  await enable.waitFor()
  await snap(tv,'04-tv-garsas')
  await enable.click()
  await tv.locator('.qr-card img').waitFor()
  if(nativeFirefox){
    const bounds=await tv.evaluate(()=>{
      const {right,bottom}=document.querySelector('.tv-frame')!.getBoundingClientRect()
      return {right,bottom,width:innerWidth,height:innerHeight,full:!!document.fullscreenElement}
    })
    console.log('Viso ekrano ribos',bounds)
    assert.ok(bounds.right<=bounds.width+1&&bounds.bottom<=bounds.height+1)
    if(bounds.full){
      await tv.screenshot({path:images+'04-visas-ekranas.png',fullPage:true,animations:'disabled'})
      await tv.evaluate(()=>document.exitFullscreen())
      await tv.setViewportSize({width:1280,height:720})
    }
  }
  await snap(tv,'05-tv-tuscias')
  if(family){
    await openFamily(s,admin,tv,snap,evening)
  } else if(demo) {
    await openDemo(s,admin,tv,snap)
  } else if (automatic&&!evening) {
    await admin.getByText('Partijos ir repeticija').click()
    await admin.getByLabel('Imituojamų dalyvių skaičius').fill('14')
    admin.once('dialog',d=>d.accept())
    await admin.getByText('Paleisti repeticiją').click()
    await waitFor(()=>s.game.rehearsal)
    await tv.getByText('Prisijungė 14').waitFor()
    await tv.locator('.qr-card img').evaluate((img:HTMLImageElement)=>img.decode())
  }
  const raw=await sharp(await tv.locator('.qr-card img').screenshot()).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const qr=jsQR.default(new Uint8ClampedArray(raw.data),raw.info.width,raw.info.height)
  assert.equal(qr?.data,config.url+'/?k='+s.game.code)
  assert.ok(!qr.data.includes('admin'))
  const joinPath=new URL(qr.data)
  await phone.goto(base+joinPath.pathname+joinPath.search)
  if(family) {
    await phone.getByText('Šeimos Kalėdos',{exact:true}).waitFor()
    await snap(phone,'prisijungimas')
  }
  if(demo)await phone.getByText('Demo · Prisijungimas').waitFor()
  const nickname='Žaibas'
  assert.equal(await phone.locator('[name=code]').inputValue(),s.game.code)
  await phone.locator('[name=name]').fill(nickname)
  await press(phone.getByRole('button',{name:'Prisijungti'}))
  await phone.locator('.team-list').waitFor()
  const people=['Miško DJ','Kūčiukas','Žirnis','Kepurė','Šiaurė','Aguona','Mėta','Plombyras','Mėnulis','Dinozauras','Žalias obuolys','Bitė','Sniegas','Morka']
  if(family){
    await playFamily(s,admin,tv,phone,()=>page('/?k='+s.game.code,360,800,true),snap,evening)
  }else if(demo){
    await playDemo(s,admin,tv,phone,snap)
  }else if(crowd){
    await inspectCrowd(s,base,tv,phone,admin,snap,waitFor)
  }else if(automatic){
    const guests:Page[]=[]
    if(evening)for(const [i,name] of people.entries()){
      const p=await page(joinPath.pathname+joinPath.search,i%2?360:390,i%2?800:844,true)
      await p.locator('[name=name]').fill(name)
      await press(p.getByRole('button',{name:'Prisijungti'}))
      await p.locator('.team-list').waitFor()
      guests.push(p)
    }
    await admin.getByText('Prisijungę 15 / 15').waitFor()
    await admin.getByRole('button',{name:'Pradėti',exact:true}).click()
    await waitFor(()=>s.game.phase==='naming')
    const start=Date.now()
    const expiry=start+(evening?80:8)*60000
    let voted='',n=0
    const index=s.game.people.find(p=>p.name===nickname)!.id
    const seen=new Set<string>()
    while(s.game.phase!=='final'){
      const g=s.game
      assert.ok(Date.now()<expiry,'Automatinė partija užtruko per ilgai')
      assert.equal(g.paused,'')
      if(evening&&!seen.has(g.phase)&&g.phase==='naming'){
        await Promise.all([phone,...guests].map(async(p,i)=>{
          await p.locator('.stack input').fill(people[i]??'Žaibo broliai')
          await press(p.locator('.stack button.primary'))
          await p.locator('.accepted').waitFor()
        }))
      }
      if(evening&&!seen.has(g.phase)&&g.phase==='drawing'){
        await Promise.all([phone,...guests].map(async(p,i)=>{
          await press(p.locator('.palette button').nth(i%8))
          await press(p.getByLabel('Storis 72'))
          const box=await p.locator('.canvas svg').boundingBox()
          assert.ok(box)
          for(let j=0;j<11;j++){
            const angle=Math.PI*j/5,r=j%2?.18:.38
            await p.mouse.move(box.x+box.width*(.5+Math.sin(angle)*r),box.y+box.height*(.5-Math.cos(angle)*r))
            if(!j)await p.mouse.down()
          }
          await p.mouse.up()
          if(i%3)await press(p.getByText('Baigta'))
        }))
        await waitFor(()=>Object.keys(s.game.drawings).length===15)
        await snap(tv,'piesiniai')
      }
      seen.add(g.phase)
      if(g.phase==='question'&&g.attempt&&g.attempt.id!==voted){
        const q=g.attempt
        await phone.locator('.phone-question h2').filter({hasText:q.q.question}).waitFor()
        await press(phone.locator('.option').nth(n%4))
        await waitFor(()=>!!s.game.attempt?.votes[index])
        if(evening){
          await Promise.all(guests.map(async(p,i)=>{
            await p.locator('.phone-question h2').filter({hasText:q.q.question}).waitFor()
            const correct=q.q.options.findIndex(o=>o.id===q.q.correctOptionId)
            await press(p.locator('.option').nth((i+n)%3===0?correct:(3*i+n)%4))
            await p.getByText('Balsas priimtas').waitFor()
            if(i===n%guests.length){
              const next=p.locator('.option[aria-pressed=false]').first()
              await press(next)
              await p.getByText('Pakeista').waitFor()
            }
          }))
          assert.equal(Object.keys(s.game.attempt!.votes).length,15)
          console.log('Tikras laikas, klausimas',n+1,'trukmė',Math.round((Date.now()-start)/1000),'s')
        }
        n++
        voted=q.id
        if(n===1)await snap(tv,'25-repeticija')
        if(n%10===0)console.log('Be administratoriaus –',n,'klausimų')
      }
      await delay(110)
    }
    await tv.locator('.finale').waitFor()
    await snap(tv,'26-repeticija-finalas')
    await snap(phone,'26-repeticija-tel')
    assert.equal(n,50)
    assert.equal(s.game.attempt?.n,15)
    assert.deepEqual(s.game.attempt?.q.options.map(o=>o.text),['4','5','6','7'])
    for(const phase of ['naming','drawing','showcase','round','question','locked','answer','results','break'])assert.ok(seen.has(phase))
    const events=s.events()
    const begin=events.findIndex(e=>e.type==='begin')
    assert.equal(events.slice(begin+1).filter(e=>e.role==='admin').length,0)
    assert.equal(events.filter(e=>e.type==='vote').length,750)
    assert.equal(events.filter(e=>e.type==='played').length,3)
    if(evening){
      assert.ok(!s.game.rehearsal)
      assert.equal(events.filter(e=>e.type==='changeVote').length,50)
      assert.ok(Object.values(s.game.drawings).every(d=>d.done&&d.strokes.length))
      assert.equal(Object.keys(s.game.drawings).length,15)
      assert.ok(Date.now()-start>=3523000)
      const files=readdirSync(config.backups).filter(f=>f.endsWith('.pbt')).sort()
      assert.equal(files.length,12)
      const recent=await s.restore(readFileSync(config.backups+'/'+files.at(-1)),{role:'admin',id:'patikra'})
      assert.ok(s.row(recent).state.paused||s.row(recent).state.phase==='final')
      console.log('Trukmė',Math.round((Date.now()-start)/1000),'s, veikia ir periodinė kopija')
    }
    const revealed=events.filter(e=>e.data.changes.phase==='answer')
    assert.equal(revealed.length,50)
    // Perskaičiuojame iš priimtų balsų, nesinaudodami žaidimo taškų skyrimo funkcija.
    const tally=s.game.teams.map(t=>revealed.reduce((sum,e)=>{
      const a=e.data.changes.attempt!
      const {members,captain}=a.roster.find(r=>r.id===t.id)!
      const votes=new Map<string,string>()
      for(const row of events)if(row.attemptId===a.id&&row.teamId===t.id&&['vote','changeVote'].includes(row.type))
        votes.set(row.playerId!,(row.data.detail as {choice:string}).choice)
      const ordered=[captain,...members.filter(p=>p!==captain)].map(p=>votes.get(p)).filter(Boolean)
      const count=(choice:string|undefined)=>ordered.filter(c=>c===choice).length
      const winning=ordered.sort((x,y)=>count(y)-count(x))[0]??null
      const points=Number(winning===a.q.correctOptionId)
      assert.equal(a.decisions[t.id].choice,winning)
      assert.equal(a.decisions[t.id].points,points)
      return sum+points
    },0))
    assert.deepEqual(tally,s.game.teams.map(t=>t.score))
    s.verify()
    const copy=await s.restore(s.archive(),{role:'admin',id:'patikra'})
    const {state}=s.row(copy)
    assert.notEqual(copy,s.game.id)
    assert.deepEqual(state,{...s.game,id:copy,code:state.code})
    console.log('Automatinis finalas',tally,'įvykiai',s.seq,'balsai ir visa atkurta būsena sutampa')
  }else{
  const phoneId=s.game.people[0].id
  const headers={'X-Protobetlas':'1'}
  const friends=await Promise.all(people.map(async name=>{
    const f=await request.newContext({baseURL:base,extraHTTPHeaders:headers})
    const result=await f.post('/api/join',{data:{name,code:s.game.code,action:'join'}})
    assert.equal(result.ok(),true)
    return {f,name,disconnect:await connectStream(base,s.game.id,f)}
  }))
  const duplicate=await desktop.request.post(base+'/api/join',{headers,data:{action:'join',name:'žaIBAS',code:s.game.code}})
  assert.equal(duplicate.ok(),false)
  assert.match((await duplicate.json()).error,/užimtas/)
  await tv.getByText('Prisijungė 15').waitFor()
  await admin.getByText('Prisijungę 15 / 15').waitFor()
  await tv.locator('.guest .led:not(.away)').nth(14).waitFor()
  await snap(tv,'06-tv-laukiamasis')
  await admin.getByRole('button',{name:'Burtai'}).click()
  await waitFor(()=>s.game.teams.every(t=>t.members.length===5))
  await phone.locator('button[aria-pressed=true]').waitFor()
  await snap(phone,'07-komanda',true)
  await snap(admin,'08-valdymas',true)
  const sameBrowser=await admin.context().newPage()
  await sameBrowser.goto(base+'/')
  await sameBrowser.locator('.entry-window').waitFor()
  await sameBrowser.close()
  const control=async(action:string,data:Record<string,unknown>={})=>{
    const c=command(s.game,action,{...data,control:s.game.control})
    const res=await admin.request.post(base+'/api/cmd?role=admin',{headers,data:c})
    const body=await res.json()
    assert.ok(res.ok(),action+' '+JSON.stringify(body))
  }
  const team=s.game.teams.find(t=>t.members.includes(phoneId))!
  await control('captain',{team:team.id,person:phoneId})
  await control('mode')
  await admin.getByText('Rankinė eiga',{exact:true}).waitFor()
  await admin.getByRole('button',{name:'Pradėti',exact:true}).click()
  await phone.getByText('Tu renkiesi vardą!').waitFor()
  const ally=s.game.people.find(p=>p.id!==phoneId&&team.members.includes(p.id))!
  const suggestion=command(s.game,'suggest',{cycle:s.game.cycle,name:'Obuolys.zip'})
  const response=await friends.find(d=>d.name===ally.name)!.f.post('/api/cmd?role=player',{data:suggestion})
  assert.ok(response.ok())
  await phone.getByRole('button',{name:'Obuolys.zip'}).waitFor()
  await phone.locator('input').fill('Naujas aplankas (2)')
  await press(phone.getByText('Patvirtinti vardą'))
  await phone.locator('.accepted').waitFor()
  await snap(phone,'09-vardas')
  await tv.locator('.team-build').waitFor()
  await snap(tv,'09-tv-vardai')
  await control('next')
  const drawing=phone.locator('.canvas svg')
  await drawing.waitFor()
  const box=await drawing.boundingBox()
  assert.ok(box)
  if(engine===chromium){
  const cdp=await phone.context().newCDPSession(phone)
  const path=[[.2,.7],[.15,.42],[.25,.25],[.38,.35],[.5,.1],[.62,.35],[.75,.25],[.85,.42],[.8,.7],[.2,.7]]
  for(const [i,[x,y]] of path.entries())await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:box.x+x*box.width,y:box.y+y*box.height}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else await point(phone,box.x+box.width*.3,box.y+box.height*.52)
  await waitFor(()=>s.game.drawings[phoneId]?.strokes.length===1)
  await offline(phone,true)
  await phone.locator('.notice').waitFor()
  await press(phone.getByLabel('Geltona'))
  const offlineBox=await drawing.boundingBox()
  assert.ok(offlineBox)
  await point(phone,offlineBox.x+offlineBox.width*.5,offlineBox.y+offlineBox.height*.52)
  await phone.getByText('Išsaugota telefone').waitFor()
  assert.equal(s.game.drawings[phoneId].strokes.length,1)
  await offline(phone,false)
  await phone.reload()
  await phone.locator('.canvas path').first().waitFor({state:'attached'})
  assert.equal(await phone.locator('.canvas path').count(),2)
  await waitFor(()=>s.game.drawings[phoneId]?.strokes.length===2)
  await snap(phone,'10-piesimas')
  await press(phone.getByRole('button',{name:'Baigta'}))
  await waitFor(()=>!!s.game.drawings[phoneId]?.done)
  await tv.locator('.progress').first().waitFor()
  await snap(tv,'10-tv-piesimas')
  await control('next')
  await tv.locator('.showcase').waitFor()
  for(let i=0;i<3;i++){
    await waitFor(()=>s.game.showcase===i)
    if(i===team.index){
      await phone.locator('.phone-stage button').waitFor()
      await tv.getByRole('heading',{name:'Naujas aplankas (2)'}).waitFor()
      await snap(tv,'11-tv-herbas')
      await snap(phone,'11-herbas')
      const pending=phone.waitForEvent('download')
      await press(phone.getByRole('button',{name:'Išsaugoti herbą PNG'}))
      const png=await pending
      const info=await sharp(await saved(png)).metadata()
      assert.equal(info.width,1260)
      assert.equal(info.height,1320)
    }
    await control('next')
  }
  await tv.locator('.round-card').waitFor()
  await snap(tv,'12-tv-turas')
  await snap(phone,'12-turas')
  await control('next')
  await waitFor(()=>s.game.phase==='question')
  await phone.locator('.option').first().waitFor()
  await snap(tv,'13-tv-klausimas')
  await snap(phone,'13-klausimas')
  await tv.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen()})
  const issues:string[]=[]
  const sizes=[[[1280,720],[360,800]],[[1920,1080],[390,844]]]
  async function layouts(tag:string,shot?:string){
    for(const [[tw,th],[pw,ph]] of sizes) {
      await Promise.all([tv.setViewportSize({width:tw,height:th}),phone.setViewportSize({width:pw,height:ph})])
      const found=(await Promise.all([inspectLayout(tv,tag),inspectLayout(phone,tag)])).flat()
      if(found.length){
        issues.push(...found)
        if(issues.length<50)await Promise.all([tv.screenshot({path:'.tmp/'+tag+'-'+tw+'.png'}),phone.screenshot({path:'.tmp/'+tag+'-'+pw+'.png',fullPage:true})])
      }
      if(temporary&&tag.startsWith('q'))await Promise.all([snap(tv,tag+'-'+tw),snap(phone,tag+'-'+pw,true)])
      if(shot&&tw===1920)await Promise.all([snap(tv,shot+'-tv'),snap(phone,shot+'-tel')])
    }
  }
  await layouts('q1')
  await snap(admin,'13-valdymas',true)
  await press(phone.locator('.opt-a'))
  await phone.getByText('Balsas priimtas').waitFor()
  await press(phone.locator('.opt-b'))
  await phone.getByText('Pakeista').waitFor()
  await snap(phone,'14-balsas')
  assert.equal(s.game.attempt?.votes[phoneId],'b')
  await offline(phone,true)
  await phone.locator('.notice').filter({hasText:/Jungiamasi iš naujo/}).waitFor()
  assert.ok(await phone.locator('.opt-c').isDisabled())
  await snap(phone,'14-atsijunge')
  await offline(phone,false)
  await phone.reload()
  await phone.locator('.opt-b[aria-pressed=true]').waitFor()
  await phone.getByText('Balsas priimtas').waitFor()
  await press(admin.getByRole('button',{name:'Pauzė'}))
  await phone.locator('.notice').filter({hasText:/pristabdytas/}).waitFor()
  const remaining=s.game.remaining
  await press(admin.getByRole('button',{name:'15 s',exact:true}))
  await waitFor(()=>s.game.remaining===remaining+15000)
  await snap(phone,'14-pauze-tel')
  await snap(tv,'14-pauze-tv')
  const nextPhone=await page('/?k='+s.game.code,390,844,true)
  async function claim(){
    await press(nextPhone.getByText('Keiti telefoną? Perimk savo vietą'))
    await nextPhone.locator('[name=name]').fill(nickname)
    await press(nextPhone.getByText('Prašyti perimti vietą'))
    await nextPhone.locator('.form h1').waitFor()
  }
  await claim()
  await press(nextPhone.getByText('Atšaukti prašymą'))
  await waitFor(()=>!s.game.pending.length)
  await claim()
  const pin=await nextPhone.locator('.form h1').innerText()
  await admin.getByText(nickname+' · '+pin,{exact:true}).waitFor()
  await snap(nextPhone,'14-peremimas')
  await snap(admin,'14-patvirtinimas',true)
  admin.once('dialog',d=>d.accept())
  await press(admin.getByRole('button',{name:'Perduoti'}))
  await nextPhone.locator('.opt-b[aria-pressed=true]').waitFor()
  await phone.locator('.entry-window').waitFor()
  assert.equal((await (await phone.request.get(base+'/api/state?role=player')).json()).status,'join')
  assert.equal(s.game.people.length,15)
  assert.equal(s.game.attempt?.votes[phoneId],'b')
  phone=nextPhone
  await press(admin.getByRole('button',{name:'Tęsti',exact:true}))
  await phone.locator('.notice').waitFor({state:'hidden'})
  assert.equal(await phone.locator('.opt-b').isEnabled(),true)
  console.log('Ryšio grąžinimas, pauzė, laiko pridėjimas, vietos perėmimas ir priimtas balsas OK')
  await control('lock')
  await phone.getByText('Laikas baigėsi').waitFor()
  await snap(tv,'15-tv-uzrakinta')
  await control('reveal')
  await tv.locator('.tv-answer').waitFor()
  await phone.locator('.correct').waitFor()
  await snap(tv,'16-tv-atsakymas')
  await snap(phone,'16-atsakymas')
  await control('next')
  await tv.getByText(/Rezultatai 1/).waitFor()
  await snap(tv,'17-tv-rezultatai')
  console.log('QR, 15 dalyvių, piešimas, PNG ir pirmas klausimas OK')
  if(!process.argv.includes('--admin')){
  await control('review')
  await tv.locator('.tv-answer .game-bar').getByText(/Atsakymas/).waitFor()
  await layouts('q1-r')
  await control('next')
  await control('next')
  for(let n=2;n<=50;n++){
    await waitFor(()=>s.game.phase==='question')
    const a=s.game.attempt!
    await tv.locator('.tv-question h1').filter({hasText:a.q.question}).first().waitFor()
    await phone.getByText(a.q.question,{exact:true}).first().waitFor()
    const before=await phone.request.get(base+'/api/state?role=player')
    const pub=await before.json()
    assert.ok(!pub.question.correct&&!pub.question.explanation&&!pub.question.reveal)
    assert.equal(pub.vote,undefined)
    assert.equal(pub.question.options.length,4)
    if(a.q.media?.endsWith('.wav'))await waitFor(()=>s.events(s.game.id,Math.max(0,s.seq-8)).some(e=>e.attemptId===a.id&&e.type==='played'))
    const key='q'+n
    const capture=[16,21,28,35,37,43,50].includes(n)
    await layouts(key,capture?'20-'+key:undefined)
    if([2,10,16,24,32,37,43,46,50].includes(n)) {
      await press(phone.locator('.opt-'+a.q.correctOptionId))
      await waitFor(()=>!!s.game.attempt!.votes[phoneId])
    }
    await control('lock')
    await control('reveal')
    await tv.locator('.result-teams').waitFor()
    await phone.locator('.correct').waitFor()
    await layouts(key+'-r',[2,16,28,36,37,43,50].includes(n)?'21-'+key:undefined)
    await control('next')
    await control('next')
    if(n%10===0){
      console.log('Patikrinta klausimų',n)
      if(n===50)break
      await tv.locator('.tv-break').waitFor()
      await phone.locator('.board').waitFor()
      await layouts('break'+n,n===10?'22-pertrauka':undefined)
      await control('next')
      await control('next')
    }
  }
  await tv.locator('.finale').waitFor()
  await phone.locator('.phone-winners').waitFor()
  await layouts('final','23-finalas')
  console.log('Matavimo klaidos:',issues)
  assert.deepEqual(issues,[])
  assert.equal(s.game.phase,'final')
  }
  s.verify()
  assert.deepEqual(errors,[])
  await inspectAdmin(admin,s,snap,saved)
  for(const {f,disconnect} of friends){disconnect();await f.dispose()}

  }
  assert.deepEqual(errors,[])
  console.log('Naršyklė',browser.version(),await phone.title())
}catch(e){console.error(errors,{phase:s.game.phase,seq:s.seq});for(const [i,p] of browser.contexts().flatMap(c=>c.pages()).entries())await p.screenshot({path:(family?images:'.tmp/')+'fail'+i+'.png'}).catch(()=>{});throw e
}finally{
  await browser.close()
  runtime.close()
  server.close()
  cleanup()
}
