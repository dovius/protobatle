import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, renameSync, chmodSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import sharp from 'sharp'
import { allQuestions, packSchema, type Pack, type Question, validationError } from '../shared/content.ts'
import { familyId } from '../shared/model.ts'
import { ensure, RuleError, id } from './rules.ts'

export const digest=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex')
export const sourceRoot='content/kaledos-2026'
export const familyRoot='content/'+familyId
export const demoRoot='content/demo'
export const mime:Record<string,string>={jpg:'image/jpeg',webp:'image/webp',png:'image/png',wav:'audio/wav'}
export function omitImage(q:Question,media:Pack['media']) {
  if(q.media&&(q.id==='sk26-03'||q.id==='sk26-09'))q.question+=' '+media[q.media].alt
  q.media=null
}
export function parsePack(p:unknown):Pack {
  const result=packSchema.safeParse(p)
  if(!result.success) throw new RuleError(validationError(result.error))
  return result.data
}
export function readPack(dir=sourceRoot) {
  function read(file:string) {
    const raw=readFileSync(join(dir,file),'utf8')
    try {return JSON.parse(raw)}
    catch(e) {
      const location=(e as Error).message.match(/line (\d+) column (\d+)/)
      const where=location?' ('+location[1]+' eil., '+location[2]+' stulp.)':''
      throw new RuleError(file+where+' – netaisyklingas JSON.')
    }
  }
  const rounds=readdirSync(dir).filter(f=>/^round-\d\d\.json$/.test(f)).sort().map(read)
  return parsePack({...read('manifest.json'),rounds,reserve:read('reserve.json'),media:read('media.json')})
}
export function savePack(p:Pack,dir:string,get:(f:string)=>Buffer) {
  ensure(!existsSync(dir) || !readdirSync(dir).length, 'Eksportui parink tuščią aplanką.')
  mkdirSync(join(dir,'media'),{recursive:true})
  const save=(file:string,obj:unknown)=>writeFileSync(join(dir,file+'.json'),JSON.stringify(obj,null,2)+'\n')
  save('manifest',{schema:p.schema,id:p.id,title:p.title})
  p.rounds.forEach((r,i)=>save('round-'+String(i+1).padStart(2,'0'),r))
  save('reserve',p.reserve)
  save('media',p.media)
  for(const key of Object.keys(p.media)) writeFileSync(join(dir,'media',key),get(key))
}
export function wav(data:Buffer) {
  ensure(data.length>1000 && data.toString('ascii',0,4)==='RIFF' && data.toString('ascii',8,16)==='WAVEfmt ' &&
    data.readUInt32LE(4)===data.length-8 && data.readUInt32LE(16)===16 && data.readUInt16LE(20)===1 &&
    data.readUInt16LE(22)===1 && data.readUInt32LE(24)===22050 && data.readUInt32LE(28)===44100 &&
    data.readUInt16LE(32)===2 && data.readUInt16LE(34)===16 && data.toString('ascii',36,40)==='data' &&
    data.readUInt32LE(40)===data.length-44 && data.length%2===0 && data.length<=44100*30+44,
    'Garsui reikia iki 30 s 22 050 Hz mono PCM 16 bitų WAV be metaduomenų.')
  let peak=0
  for(let i=44;i<data.length;i+=2) peak=Math.max(peak,Math.abs(data.readInt16LE(i)))
  ensure(peak>200 && peak<32000,'Negirdimas arba perkrautas garso įrašas.')
}
export async function inspect(name:string, data:Buffer) {
  ensure(data?.length && data.length<=5*1024*1024,'Nerasta medija arba viršyti 5 MB.')
  if(name.endsWith('.wav')) return wav(data)
  try {
    const img=sharp(data,{limitInputPixels:16000000,failOn:'warning'})
    const m=await img.metadata()
    ensure(mime[name.split('.').at(-1)!]==='image/'+m.format && !m.exif && !m.xmp && !m.iptc && !m.comments?.length && (m.pages??1)===1 && m.width>=120 && m.height>=80)
    await img.raw().toBuffer()
  } catch {throw new RuleError('Netinkamas paveikslas arba liko metaduomenų ('+name+').')}
}
export async function uploadMedia(data:Buffer) {
  if(data.subarray(0,4).toString()==='RIFF' && data.toString('ascii',8,12)==='WAVE') {
    wav(data)
    return {ext:'wav',data}
  }
  try {
    const img=sharp(data,{limitInputPixels:16000000,failOn:'warning'})
    const info=await img.metadata()
    ensure(['jpeg','webp','png'].includes(info.format) && (info.pages??1)===1)
    const converted=await img.rotate().resize(1800,1200,{fit:'inside',withoutEnlargement:true}).webp({quality:90}).toBuffer()
    await inspect('image.webp',converted)
    return {ext:'webp',data:converted}
  } catch {throw new RuleError('Pasirink PNG, JPG, WEBP arba WAV failą.')}
}
export function database(dir:string) {
  mkdirSync(dir,{recursive:true,mode:0o700})
  const file=join(dir,'game.sqlite')
  const db=new DatabaseSync(file,{timeout:5000})
  chmodSync(file,0o600)
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;')
  db.exec(readFileSync('migrations/001.sql','utf8'))
  return db
}
export function transaction<T>(db:DatabaseSync, work:()=>T) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result=work()
    db.exec('COMMIT')
    return result
  } catch(e) {db.exec('ROLLBACK');throw e}
}
export type Edition={pack:Pack, hashes:Record<string,string>}
export class Catalog {
  db:DatabaseSync
  dir:string
  cache=new Map<string,Edition>()
  missing=new Set<string>()
  constructor(db:DatabaseSync,dir:string) {
    this.db=db
    this.dir=dir
    mkdirSync(dir,{recursive:true,mode:0o700})
  }
  get(key:string) {
    return this.db.prepare('SELECT value FROM meta WHERE key=?').get(key)?.value as string|undefined
  }
  set(key:string,value:string) {
    this.db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)').run(key,value)
  }
  storeBlob(data:Buffer) {
    const hash=digest(data), path=join(this.dir,hash)
    if(!existsSync(path)||digest(readFileSync(path))!==hash) {
      const temp=path+'.'+id()
      writeFileSync(temp,data,{flush:true,mode:0o600})
      renameSync(temp,path)
    }
    this.missing.delete(hash)
    return hash
  }
  blob(hash:string) {
    ensure(/^[0-9a-f]{64}$/.test(hash),'Neatpažinta medija.')
    const file=join(this.dir,hash)
    const data=existsSync(file)?readFileSync(file):null
    if(data&&hash===digest(data)){
      this.missing.delete(hash)
      return data
    }
    // Atkuriame tik baitas į baitą sutampančią užfiksuotos versijos kopiją.
    this.missing.add(hash)
    for(const edition of this.cache.values()){
      const name=Object.keys(edition.hashes).find(f=>edition.hashes[f]===hash)
      if(!name)continue
      for(const root of [sourceRoot,demoRoot,familyRoot]) {
        const original=join(root,'media',name)
        if(!existsSync(original))continue
        const content=readFileSync(original)
        if(digest(content)!==hash)continue
        this.storeBlob(content)
        return content
      }
    }
    throw new RuleError(data?'Sugadinta medija.':'Trūksta medijos failo.')
  }
  edition(version:string) {
    if(!this.cache.has(version)) {
      const text=this.db.prepare('SELECT payload FROM packages WHERE version=?').get(version)?.payload
      ensure(typeof text==='string' && digest(text)===version,'Nerasta turinio versija.')
      this.cache.set(version,JSON.parse(text))
    }
    return this.cache.get(version)!
  }
  versions() {
    return this.db.prepare("SELECT version FROM packages WHERE version NOT IN (SELECT value FROM meta WHERE key GLOB 'demo-*') ORDER BY rowid DESC").all().map(row=>String(row.version))
  }
  published(packId?:string) {
    return this.get(packId?'published-'+packId:'published')
  }
  current(packId?:string) {
    const v=this.published(packId)
    ensure(v,'Dar nepaskelbtas klausimynas.')
    return v
  }
  publish(version:string) {
    const {id}=this.edition(version).pack
    this.set(id?'published-'+id:'published',version)
  }
  packs() {
    return this.db.prepare("SELECT value FROM meta WHERE key='published' OR key GLOB 'published-*' ORDER BY key").all().map(row=>{
      const version=String(row.value),{id='',title}=this.edition(version).pack
      return {id,title,version}
    })
  }
  question(version:string,qid:string) {
    const q=allQuestions(this.edition(version).pack).find(q=>q.id===qid)
    ensure(q,'Nerastas klausimas.')
    return q
  }
  async prepare(input:unknown, get:(name:string)=>Buffer, missing?:'text') {
    const pack=parsePack(input)
    const hashes:Record<string,string>={}
    let bytes=0
    for(const f of Object.keys(pack.media).sort()) {
      let data:Buffer
      try {
        data=get(f)
        await inspect(f,data)
      } catch(e) {
        if(missing!=='text'||pack.id!==familyId||f.endsWith('.wav'))throw e
        console.warn('Nepavyko įkelti '+f+'. Naudojama tekstinė versija.')
        for(const q of allQuestions(pack)) {
          if(q.media===f)omitImage(q,pack.media)
          if(q.reveal===f)delete q.reveal
        }
        delete pack.media[f]
        continue
      }
      bytes+=data.length
      ensure(bytes<64*1024*1024,'Medijos suma viršija 64 MB.')
      hashes[f]=this.storeBlob(data)
    }
    return {pack,hashes}
  }
  put(edition:Edition, publish:boolean|'demo'=true) {
    const raw=JSON.stringify(edition), version=digest(raw)
    this.db.prepare('INSERT OR IGNORE INTO packages VALUES (?,?,?)').run(version,new Date().toISOString(),raw)
    if(publish==='demo') this.set('demo-'+version,version)
    else if(publish) this.publish(version)
    return version
  }
  async install(dir=sourceRoot, publish:boolean|'demo'=true, missing?:'text') {
    const edition=await this.prepare(readPack(dir),f=>readFileSync(join(dir,'media',f)),missing)
    return transaction(this.db,()=>this.put(edition,publish))
  }
  async verify(version:string) {
    const e=this.edition(version)
    for(const [f,h] of Object.entries(e.hashes)) await inspect(f,this.blob(h))
  }
}
