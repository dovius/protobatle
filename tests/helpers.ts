import assert from 'node:assert/strict'
import type { APIRequestContext } from 'playwright'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { Catalog, database } from '../src/server/catalog.ts'
import { Store } from '../src/server/store.ts'

export async function fresh() {
  const dir=mkdtempSync(join(tmpdir(),'protobetlas-test-'))
  const db=database(dir)
  const cat=new Catalog(db,join(dir,'media'))
  await cat.install()
  const secret=randomBytes(24).toString('hex')
  const s=new Store(cat,secret)
  s.boot()
  return {s,cat,secret,dir,cleanup:()=>{db.close();rmSync(dir,{recursive:true,force:true})}}
}

export async function connectStream(baseURL:string,gameId:string,device:APIRequestContext,role='player'){
  const cookies=(await device.storageState()).cookies
  const cancel=new AbortController()
  const stream=await fetch(baseURL+'/api/events?role='+role,{headers:{cookie:cookies.map(c=>c.name+'='+c.value).join('; ')},signal:cancel.signal})
  assert.equal(stream.status,200)
  const reader=stream.body!.getReader()
  const data=new TextDecoder().decode((await reader.read()).value)
  assert.ok(data.includes(gameId))
  assert.ok(!data.includes('correctOptionId')&&!data.includes('verification'))
  async function consume(){while(!(await reader.read()).done){}}
  consume().catch(()=>{})
  return ()=>cancel.abort()
}
