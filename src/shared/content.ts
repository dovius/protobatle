import { z } from 'zod'
import { letters } from './model.ts'

const key = z.string().regex(/^[a-z][a-z0-9-]{0,40}$/)
const filename = z.string().regex(/^[a-z0-9][a-z0-9-]{0,55}\.(webp|png|jpg|wav)$/)
export const clean = (max:number, min=1) => z.string().trim().min(min).max(max)
  .refine(v => !/[<>\p{Cc}\p{Cf}]/u.test(v), 'Neleistini ženklai')
export const nickname = clean(18,2).regex(/^[\p{L}\p{M}\d ._!?+='()#-]+$/u, 'Naudok raides, skaičius arba paprastus ženklus.')
export const teamName = clean(22,2)
const link = z.url({protocol:/^https?$/}).max(500)
export const mediaInfo = z.strictObject({
  alt:clean(100), origin:clean(300), license:clean(200), url:link.optional()
})
export const questionSchema = z.strictObject({
  id:key, kind:z.enum(['choice','gifts']), topic:clean(60),
  difficulty:z.enum(['easy','medium','hard']), seconds:z.int().min(10).max(60),
  question:clean(196,5), clue:clean(36).optional(),
  options:z.array(z.strictObject({id:z.enum(letters),text:clean(54)})).length(4),
  correctOptionId:z.enum(letters), explanation:clean(208,5),
  media:filename.nullable(), reveal:filename.optional(),
  verification:z.strictObject({
    type:z.enum(['source','derivation']), detail:clean(950,5), urls:z.array(link).max(8).optional()
  })
}).superRefine((q, ctx)=>{
  if (q.options.some((o,i)=>o.id!==letters[i]) || new Set(q.options.map(o=>o.text.toLocaleLowerCase('lt'))).size!==4)
    ctx.addIssue({code:'custom',message:'Reikia skirtingų variantų A, B, C ir D šia tvarka.', path:['options']})
  if (q.verification.type==='source' && !q.verification.urls?.length)
    ctx.addIssue({code:'custom',message:'Trūksta šaltinio nuorodos.',path:['verification']})
  if (q.reveal?.endsWith('.wav')) ctx.addIssue({code:'custom',message:'Atskleidimui reikia paveikslo.'})
  if (q.kind==='gifts' && !q.question.includes('15')) ctx.addIssue({code:'custom', message:'Dovanų pavyzdyje įrašyk 15.'})
})
export const roundSchema = z.strictObject({
  id:key,title:clean(50),intro:clean(120).optional(),conversation:clean(120).optional(),
  questions:z.array(questionSchema).min(1).max(50)
})
export const packSchema = z.strictObject({
  schema:z.literal(1),id:key.optional(),title:clean(64), rounds:z.array(roundSchema).min(1).max(12),
  reserve:z.array(questionSchema).max(30), media:z.record(filename,mediaInfo)
}).superRefine((p, ctx)=>{
  const ids = new Set()
  for (const r of p.rounds) {
    if(ids.has(r.id)) ctx.addIssue({code:'custom',message:'Kartojasi turo ID.'})
    ids.add(r.id)
  }
  for(const q of allQuestions(p)) {
    if(ids.has(q.id)) ctx.addIssue({code:'custom',message:'Kartojasi ID '+q.id})
    ids.add(q.id)
    for(const f of [q.media,q.reveal]) if(f && !p.media[f]) ctx.addIssue({code:'custom',message:q.id+' nerastas failas '+f})
  }
})
export type Question = z.infer<typeof questionSchema>
export type Pack = z.infer<typeof packSchema>
export type Round = z.infer<typeof roundSchema>
export function allQuestions(p:{rounds:Round[],reserve:Question[]}) {
  return [...p.rounds.flatMap(r=>r.questions), ...p.reserve]
}
const labels:Record<string,string>={
  rounds:'Turas',questions:'Klausimas',reserve:'Atsarginis klausimas',title:'Pavadinimas',id:'ID',kind:'Tipas',topic:'Tema',
  difficulty:'Sunkumas',seconds:'Sekundės',question:'Formuluotė',clue:'Užuomina',options:'Variantas',text:'Tekstas',
  correctOptionId:'Teisingas variantas',explanation:'Paaiškinimas',media:'Klausimo medija',reveal:'Atsakymo vaizdas',
  verification:'Patikra',type:'Būdas',detail:'Pagrindimas',urls:'Šaltinis',alt:'Aprašas',origin:'Kilmė',license:'Leidimas',
  url:'Nuoroda',schema:'Formato versija',intro:'Įžanga',conversation:'Pokalbis'
}
export function validationError(error:z.ZodError) {
  return error.issues.slice(0,6).map(i=>{
    const path=i.path.map((k,n)=>typeof k==='number'?(i.path[n-1]==='options'?letters[k]?.toUpperCase():k+1):labels[String(k)]??k).join(' ')
    const msg=i.code==='custom'?i.message:i.code==='too_big'?'Viršyta riba ('+i.maximum+').':
      i.code==='too_small'?'Trūksta duomenų (bent '+i.minimum+').':i.code==='unrecognized_keys'?'Neleistinas laukas.':'Netinkama reikšmė.'
    return path?path+' – '+msg:msg
  }).join(' ')
}
