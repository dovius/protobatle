import { randomInt, randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { Question, Round } from '../shared/content.ts'
import { letters, type Drawing, type Letter, type Phase, type Timings } from '../shared/model.ts'

export class RuleError extends Error {}
export function ensure(condition:unknown, error='Šis veiksmas dabar negalimas.'):asserts condition {
  if(!condition) throw new RuleError(error)
}
export function check<T>(schema:z.ZodType<T>,value:unknown,message='Patikrink įvestus duomenis.') {
  const parsed=schema.safeParse(value)
  if(!parsed.success) throw new RuleError(message)
  return parsed.data
}
export const id = ():string => randomUUID()
export function shuffled<T>(values:T[]):T[] {
  const copy = [...values]
  for(let i=copy.length-1;i>0;i--) {
    const j=randomInt(i+1)
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}
export type Player = { id:string, name:string, seat:number, bot?:boolean }
export type Roster = { id:string, captain:string, members:string[] }
export type Team = Roster & {
  index:number, name:string, chosen:boolean, score:number, tiePoints?:number, startScore:number, startRank:number, slots:string[]
}
export type Decision = {choice:Letter|null,reason:'nobody'|'majority'|'captain'|'order',decider?:string,points:number,counts:number[]}
export type Slot = {qid:string, version:string, round:number, number:number}
export type Attempt = {
  id:string, slot:Slot, q:Question, roster:Roster[], votes:Record<string,Letter>, decisions:Record<string,Decision>,
  cancelled:boolean, scored:boolean, started:number, leadersBefore:string[], n?:number, imageShown?:boolean
}
export type Game = {
  id:string, code:string, phase:Phase, cycle:number, control:number, version:string, packId?:string, rehearsal:boolean, demo?:boolean,
  open:boolean, automatic:boolean, waiting:boolean, paused:string, deadline:number, remaining:number,
  settings:Timings, people:Player[], teamCount:number, teams:Team[], proposals:Record<string,string>,
  drawings:Record<string,Drawing>, crests:Record<string,string>, crestVersion:number,
  pending:{id:string,person:string,pin:string,expires:number}[],
  rounds:(Omit<Round,'questions'>&{count:number})[], slots:Slot[], reserve:Slot[], cursor:number,
  attempt:Attempt|null, showcase:number, tie:string[], mediaReplay:number, mediaError:boolean,
  undo:null|{title:string, change:Partial<Game>}, repeat:boolean
}
export const rank = (teams:Team[], team:Team) => 1+teams.filter(t=>t.score>team.score||
  t.score===team.score&&(t.tiePoints??0)>(team.tiePoints??0)).length
export const leaders = (teams:Team[]) => teams.filter(t=>rank(teams,t)===1).map(t=>t.id)
export const teamOf = (teams:Roster[], pid:string) => teams.find(t=>t.members.includes(pid))
export function canReplay(g:Game) {
  const q=g.attempt?.q
  if(!q||g.attempt?.cancelled)return false
  if(g.phase==='loading')return true
  if(g.phase==='question')return !!q.media
  return (g.phase==='answer'||g.phase==='results')&&!!(q.reveal||q.media?.endsWith('.wav'))
}
export const normalize = (s:string) => s.normalize('NFKC').toLocaleLowerCase('lt').replace(/\s+/gu,' ').trim()
export const code = () => String(randomInt(100000,1000000))
export function decide(team:Roster, votes:Record<string,Letter>, correct:Letter):Decision {
  const counts=letters.map(l=>team.members.filter(p=>votes[p]===l).length)
  const max=Math.max(...counts)
  if(!max) return {choice:null, reason:'nobody',points:0,counts}
  const tied=letters.filter((_,i)=>counts[i]===max)
  const decider=[team.captain,...team.members].find(p=>tied.includes(votes[p]))!
  const choice=votes[decider]
  return {choice,reason:tied.length===1?'majority':decider===team.captain?'captain':'order',
    ...(tied.length>1?{decider}:{}), points:Number(choice===correct), counts}
}
export function gifts(q:Question, count:number) {
  const n=count<6?15:count
  const pairs=n%2?(n-3)/2:n/2
  // Patikriname visų įmanomų 2 ir ilgesnių ciklų skaidinius.
  const possible=[0,-Infinity]
  for(let i=2;i<=n;i++) possible[i]=Math.max(...Array.from({length:i-1},(_,j)=>possible[i-j-2]+Number(j===0)))
  ensure(pairs===possible[n],'Nesutampa dovanų uždavinio sprendiniai.')
  const start=Math.max(0,pairs-2)
  const generated:Question={...q,
    question:q.question.replace('15',String(n)).replace('Šįvakar mūsų yra',count<6?'Tarkime, žmonių yra':'Šįvakar mūsų yra'),
    options:letters.map((id,i)=>({id,text:String(start+i)})),
    correctOptionId:letters[pairs-start],
    explanation:n%2 ? 'Jei suporuotume visus, išskyrus vieną, jam tektų dovanoti sau. Trys sudaro ratą, likę '+(n-3)+' pasidalija poromis.'
    :'Visus galima suskirstyti po du. Kiekvienas dovanoja savo porininkui ir iš jo gauna dovaną.'}
  return {q:generated,n}
}
