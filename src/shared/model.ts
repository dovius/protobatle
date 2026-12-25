export const letters = ['a','b','c','d'] as const
export const familyId = 'seimos-kaledos-2026'
export const familyNames = ['Dar po šaukštą','Silkės pataluose','Mandarinų mafija','Tuoj važiuosim','Kas paėmė pultelį?','Įdėsiu kelionei']
export type Letter = typeof letters[number]
export const phaseNames = {
  lobby: 'Laukiamasis', teams: 'Komandos', naming: 'Komandų vardai', drawing: 'Piešiame herbus',
  showcase: 'Herbų paradas', round: 'Turo pradžia', loading: 'Ruošiame klausimą',
  question: 'Balsavimas', locked: 'Balsai užrakinti', answer: 'Atsakymas',
  results: 'Rezultatai', break: 'Pertrauka', final: 'Finalas'
}
export type Phase = keyof typeof phaseNames
export type Role = 'player' | 'admin' | 'tv' | 'server'
export type Actor = { role: Role, id: string }
export const defaults = {
  naming: 45, drawing: 60, showcase: 6, round: 7, question: 35, logic: 60, locked: 2,
  answer: 16, results: 5, break: 75
}
export type Timings = typeof defaults
export const timeNames: Record<keyof Timings,string> = {
  naming:'Pavadinimas', drawing:'Piešimas', showcase:'Vienas herbas', round:'Turo pradžia',
  question:'Įprastas klausimas', logic:'Ilgas klausimas iki', locked:'Intriga',
  answer:'Paaiškinimas', results:'Rezultatai', break:'Pertrauka'
}
export type Stroke = { color:number, size:number, points:number[] }
export type Drawing = { strokes: Stroke[], rev:number, done:boolean }
export const brush = ['#162058','#205de5','#00a6b0','#42a72a','#ffc02e','#ff6b20','#f62b73','#8d41d1','#fffdf3']
export const colors = ['#46e1ff','#bbf858','#ffad45','#ff79b7','#b8a2ff','#ffea62']
export const symbols = ['★','◆','▲','♥','✚','●']
export const tasks = ['komandos talismaną', 'slaptą ginklą', 'ko bijo varžovai', 'šventinį patiekalą', 'karūną', 'laimės kojinę', 'pergalės šokį', 'greičiausią rogutę', 'stebuklingą žaislą', 'slaptą bazę']
export const inLobby = (phase: Phase) => phase === 'lobby' || phase === 'teams'
export const suggested = (count:number,packId?:string) => Math.min(6, Math.max(2, packId===familyId?Math.ceil(count/5):Math.round(count/5)))
export const minimumPlayers = (demo?:boolean,teams=0,packId?:string) => Math.max(demo||packId===familyId?2:4,teams)
const lt = new Intl.PluralRules('lt')
export function quantity(n:number,unit:'turas'|'klausimas') {
  const form=lt.select(n)
  const words=unit==='turas'?['turas','turai','turų']:['klausimas','klausimai','klausimų']
  return n+' '+words[form==='one'?0:form==='few'?1:2]
}
export const revealed = (phase: Phase) => ['answer','results','break','final'].includes(phase)
export const duringQuestion = (phase: Phase) => ['loading','question','locked','answer','results'].includes(phase)
export type Person = { id:string, name:string, team:string, online:boolean, bot?:boolean }
export type TeamView = {
  id:string, name:string, index:number, captain:string, members:string[], score:number, rank:number,
  roundScore:number, move:number, voted:number, eligible:number, parts:number, finished:number,
  crest?:string, choice?:Letter|null, gained?:number, tied?:boolean, inactive?:boolean
}
export type PublicMedia = { url:string, alt:string, kind:'image'|'audio' }
export type PublicQuestion = {
  id:string, text:string, clue?:string, options:{id:Letter,text:string}[],
  media?:PublicMedia, correct?:Letter, explanation?:string, reveal?:PublicMedia,
  pairs?:number, odd?:boolean, credit?:string
}
export type View = {
  gameId:string, seq:number, role:Role, now:number, phase:Phase, cycle:number,
  packId?:string, intro?:string, conversation?:string,
  code:string, url:string, open:boolean, rehearsal:boolean, demo:boolean, paused:string, remaining:number,
  deadline:number, automatic:boolean, waiting:boolean, settings:Timings, teams:TeamView[],
  people:Person[], round:number, roundTitle:string, nextTitle?:string, roundCount:number, totalQuestions:number,
  number:number, count:number, attemptId:string, question?:PublicQuestion, volumeReady:boolean,
  tvOnline:boolean, leadersChanged:boolean, showcase:number, tie:boolean, mediaReplay:number,
  canReplay:boolean, cancelled:boolean, me?:Person, vote?:Letter, eligible?:boolean,
  proposals?:Record<string,string>, drawing?:Drawing, slots?:string[],
  admin?:{
    packs:{id:string,title:string,version:string}[],
    control:number, teamCount:number, mediaError:boolean, storageWarning?:string, pending:{id:string, person:string, pin:string}[],
    versions:string[], undo?:string, reserves:number, version:string, canRetry:boolean, nextIds:string[]
  }
}
export type Command = {action:string, commandId:string, gameId:string, [key:string]:unknown}
export type Send = (action:string, data?:Record<string,unknown>)=>Promise<boolean>
export const prettyTime = (seconds:number) => seconds >= 60
  ? Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0') : String(seconds)

export const actionNames:Record<string,string>={
  demo:'Demo',shown:'TV parodė vaizdą',
  create:'Nauja partija',rehearsal:'Repeticija',join:'Prisijungė',online:'Prisijungta',offline:'Atsijungė',return:'Grįžo',claim:'Prašo vietos',withdraw:'Prašymas atšauktas',approve:'Vieta perduota',deny:'Atmesta',begin:'Pradžia',
  name:'Pavadino',suggest:'Siūlė vardą',draw:'Piešinys',vote:'Balsavo',changeVote:'Pakeitė balsą',rejectedVote:'Atmestas balsas',choose:'Pasirinko komandą',ready:'TV paruoštas',phase:'Etapas',lock:'Užrakinta',
  pause:'Pauzė',resume:'Tęsti',extend:'Pridėta 15 s',shuffle:'Burtai',score:'Taškų pataisa',undo:'Atšaukta',restore:'Atkurta',next:'Toliau',captain:'Kapitonas',move:'Perkėlimas',open:'Registracija',count:'Komandų skaičius',played:'Grojo',mediaError:'Medijos klaida',cancel:'Anuliuota',reserve:'Pakeista atsarginiu',review:'Peržiūra',tie:'Papildomas klausimas',newAttempt:'Naujas bandymas',reveal:'Atsakymas',lostTV:'TV atsijungė',restart:'Perkrauta',switch:'Partija sustabdyta',select:'Atidaryta',media:'Pakartota medija',timings:'Trukmės',mode:'Režimas',removeDrawing:'Piešinys pašalintas',rename:'Pervadinta',updateSlot:'Atnaujintas klausimas',waiting:'Laukiama'
}
export const decisionNames:Record<string,string>={nobody:'Nebalsavo',majority:'Daugiausia balsų',captain:'Lėmė kapitonas',order:'Lėmė narių eilė'}
