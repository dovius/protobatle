import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

// Atskira internetinė originalų patikra. Įprasti testai tinklo nenaudoja.
const originals={
  'Long_exposure_of_urban_cityscape_at_night.jpg':'38dbe09d4a50885a7a824d6a07fc0a455d67a311128f410a05cf8b5702e65eda',
  'AerialPhotoOfTrakaiCastle.jpg':'fd9bf261e8d422e97fa1cfa6b9d6706608af3979f1903dfcb278bfcb404e5709',
  'ISS-47_Palm_Jumeirah,_Dubai.jpg':'bbb5368a4ef16bd5b5d0ebb0ba802b816dcb78410adf086ffd0b965ec9b16327',
  'Golden_Retriever_(Pet_Dog).jpg':'5b5a4aaf5cc7c66bab77387172cdc474772f63f1189d1ab55a22d453e72e255d',
  'Vilniaus_gatvė,_Vilnius.jpg':'f640db3e3b7ff3ec08ffea1bdcb07f9e8c429329b5c17aae26d496374897f04a',
  'Leaning_Tower_of_Pisa,_2023.jpg':'1aea619b55767ef114c7f60625c94048c3c3b1ecbadccc76dda118cfac1a7f04',
}
mkdirSync('.tmp/sources',{recursive:true})
for (const [name,sha] of Object.entries(originals)) test(name,async()=>{
  const key=createHash('md5').update(name).digest('hex')
  const url='https://upload.wikimedia.org/wikipedia/commons/'+key[0]+'/'+key.slice(0,2)+'/'+encodeURIComponent(name)
  async function download(){
  const res=await fetch(url,{headers:{'User-Agent':'Protobetlas/1.0 (https://protobetlas.vild.lt; image source verification)'},signal:AbortSignal.timeout(18000)})
  assert.equal(res.status,200)
  assert.equal(res.headers.get('content-type'),'image/jpeg')
  return Buffer.from(await res.arrayBuffer())
  }
  const file='.tmp/sources/'+name
  const data=existsSync(file)?readFileSync(file):await download()
  const info=await sharp(data).metadata()
  assert.ok(info.width>=400 && info.height>=300)
  assert.equal(createHash('sha256').update(data).digest('hex'),sha)
  if(!existsSync(file))writeFileSync(file,data)
})
