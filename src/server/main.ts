import { networkInterfaces } from 'node:os'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { Catalog, database, familyRoot } from './catalog.ts'
import { familyId } from '../shared/model.ts'
import { Store } from './store.ts'
import { application } from './app.ts'
import { ensure } from './rules.ts'

const port=Number(process.env.PORT??3100)
const local=Object.values(networkInterfaces()).flat().find(i=>i?.family==='IPv4'&&!i.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))
const address=process.env.PUBLIC_URL||(local?'http://'+local.address+':'+port:'https://protobetlas.vild.lt')
const publicURL=new URL(address)
ensure(['https:','http:'].includes(publicURL.protocol)&&!['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(publicURL.hostname)&&publicURL.pathname==='/'&&!publicURL.search&&!publicURL.hash&&!publicURL.username&&!publicURL.password,'PUBLIC_URL turi būti svečiams pasiekiamas svetainės adresas.')
const secret=process.env.ADMIN_SECRET
ensure(secret&&secret.length>=16,'Nustatyk bent 16 ženklų ADMIN_SECRET arba paleisk npm run setup.')
if(process.env.NODE_ENV==='production') ensure(process.env.PUBLIC_URL&&publicURL.protocol==='https:','Diegimui būtinas HTTPS adresas.')
// Kol prievadas neužimtas, negalima pradėti atkurti kito proceso vedamos partijos.
let runtime:ReturnType<typeof application>
const server=createServer((req,res)=>{
  if(runtime)runtime.app(req,res)
  else res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'}).end('Žaidimas ruošiamas.')
})
server.listen(port,process.env.HOST||'0.0.0.0')
try {await once(server,'listening')}
catch(e) {
  if((e as NodeJS.ErrnoException).code!=='EADDRINUSE')throw e
  console.error('Prievadas '+port+' jau užimtas. Patikrink, ar „Protobetlas“ jau veikia.')
  process.exit(1)
}
const dir=process.env.DATA_DIR||'data'
const db=database(dir)
const catalog=new Catalog(db,process.env.MEDIA_DIR||resolve(dir,'media'))
if(!catalog.get('published')) await catalog.install()
if(!catalog.published(familyId)) await catalog.install(familyRoot,true,'text')
const store=new Store(catalog, process.env.BACKUP_KEY||secret)
store.boot()
for(const version of new Set([...store.game.slots,...store.game.reserve,...catalog.packs()].map(slot=>slot.version))) {
  try {await catalog.verify(version)}
  catch(e) {console.error('Medijos patikra nepavyko.',(e as Error).message)}
}
runtime=application(store,{secret,url:publicURL.origin,backups:process.env.BACKUP_DIR||'backups'})
console.log('Protobetlas • http://127.0.0.1:'+port+'  /tv  /admin')
console.log('QR adresas svečiams – '+publicURL.origin)
function stop() {
  runtime.backup()
  runtime.close()
  server.close(()=>{db.close();process.exit(0)})
  server.closeAllConnections()
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
