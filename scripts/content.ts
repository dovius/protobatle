import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Catalog, database, savePack, sourceRoot } from '../src/server/catalog.ts'
import { ensure, RuleError } from '../src/server/rules.ts'
import { Store, server } from '../src/server/store.ts'

const [action='check',arg,one]=process.argv.slice(2)
const temp=action==='check'?mkdtempSync(join(tmpdir(),'protobetlas-')):''
const root=temp||process.env.DATA_DIR||'data'
const db=database(root)
const cat=new Catalog(db,(!temp&&process.env.MEDIA_DIR)||join(root,'media'))
try {
  if(action==='import'||action==='check') {
    const version=await cat.install(arg||sourceRoot)
    const p=cat.edition(version).pack
    if(one) {
      const q=cat.question(version,one)
      console.log(q.id,q.question)
    }
    console.log(p.title,p.rounds.map(r=>r.questions.length).join(' + '),'+',p.reserve.length,'atsarginiai.',Object.keys(p.media).length,'medijos failų.')
    console.log(action==='check'?'Patikrinta':'Paskelbta',version)
  } else if(action==='export') {
    ensure(arg,'Nurodyk aplanką.')
    const {pack,hashes}=cat.edition(one||cat.current())
    savePack(pack,arg,f=>cat.blob(hashes[f]))
    console.log('Eksportuota į',arg)
  } else if(action==='versions') console.log(cat.versions().map(v=>{
    const {id,title}=cat.edition(v).pack
    return (v===cat.published(id)?'* ':'  ')+v+' '+title
  }).join('\n'))
  else if(action==='rollback') {
    await cat.verify(arg)
    cat.publish(arg)
    console.log('Paskelbta',arg)
  } else if(action==='restore'||action==='backup'||action==='verify') {
    const key=process.env.BACKUP_KEY||process.env.ADMIN_SECRET
    ensure(key,'Trūksta atkūrimo rakto.')
    const store=new Store(cat,key)
    if(action==='restore') {
      ensure(arg,'Nurodyk .pbt failą.')
      const active=!cat.get('active')
      const copy=await store.restore(readFileSync(arg),server,active)
      console.log(active?'Atkurta į naują bazę':'Atkurta atskira kopija',copy)
    } else {
      // Žaidžiant kopija ir jos patikra turi matyti tą patį žurnalo tašką.
      db.exec('BEGIN')
      const active=cat.get('active')
      ensure(active,'Nėra partijos.')
      const row=store.row(active)
      store.game=row.state
      store.seq=row.seq
      const result=store.verify()
      if(action==='backup') store.backup(arg||process.env.BACKUP_DIR||'backups')
      db.exec('COMMIT')
      console.log(result)
    }
  } else throw new RuleError('Rinkis check, import, export, versions, rollback, restore, backup arba verify.')
} catch(e) {
  const error=e as NodeJS.ErrnoException
  if(e instanceof RuleError)console.error(e.message)
  else if(error.code==='ENOENT')console.error('Nėra failo arba aplanko – '+error.path)
  else throw e
  process.exitCode=1
} finally {
  db.close()
  if(temp)rmSync(temp,{recursive:true})
}
