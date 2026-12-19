import { createHmac, timingSafeEqual, createHash } from 'node:crypto'
import type { Request, Response } from 'express'
import type { Actor } from '../shared/model.ts'
import { ensure, id } from './rules.ts'
import type { Store } from './store.ts'

export function sameSecret(first:string,second:string) {
  const hash=(s:string)=>createHash('sha256').update(s).digest()
  return timingSafeEqual(hash(first),hash(second))
}
type CookieRole='player'|'admin'|'tv'|'claim'
type Session={role:CookieRole,id:string,gameId?:string,seat?:number,expires:number}
export class Sessions {
  key:string
  secure:boolean
  s:Store
  constructor(secret:string,secure:boolean,store:Store) {this.key=secret;this.secure=secure;this.s=store}
  sign(value:string) {return createHmac('sha256',this.key).update('sesija:'+value).digest('base64url')}
  give(res:Response,role:CookieRole,uid=id(),seat?:number) {
    const seconds=role==='admin'?43200:role==='claim'?180:14*86400
    const data:Session={id:uid,role,seat,gameId:role==='player'||role==='claim'?this.s.game.id:undefined,expires:Date.now()+seconds*1000}
    const body=Buffer.from(JSON.stringify(data)).toString('base64url')
    res.cookie('pb_'+role,body+'.'+this.sign(body),{httpOnly:true,sameSite:'lax',path:'/',secure:this.secure,maxAge:seconds*1000})
  }
  read(req:Request,role:CookieRole) {
    const token=req.headers.cookie?.split(/;\s*/).find(pair=>pair.startsWith('pb_'+role+'='))?.split('=')[1]
    if(!token) return
    const [body,signature]=token.split('.')
    if(!signature||!sameSecret(this.sign(body),signature)) return
    const data=JSON.parse(Buffer.from(body,'base64url').toString()) as Session
    if(data.role!==role||data.expires<=Date.now()||data.gameId&&data.gameId!==this.s.game.id)return
    if(role==='tv'&&data.id!==this.s.cat.get('primary'))return
    if(role==='player'&&!this.s.game.people.some(p=>p.id===data.id&&p.seat===data.seat))return
    if(role==='admin'&&this.s.cat.get('logout-'+data.id))return
    return data
  }
  actor(req:Request,role:unknown):Actor|undefined {
    if(role!=='player'&&role!=='admin'&&role!=='tv')return
    const session=this.read(req,role)
    if(session) return {role,id:session.id}
  }
  require(req:Request,role:unknown) {
    const user=this.actor(req,role)
    ensure(user,'Prisijunk iš naujo.')
    return user
  }
}
