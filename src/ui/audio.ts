import { useEffect, useRef, useState } from 'react'
import { api, type Props } from './common.tsx'
import { familyId, type PublicMedia } from '../shared/model.ts'

const tunes={
  ready:[523,659,784,1047],join:[659,988],locked:[440,330],answer:[784,988,1175],
  lead:[587,740,880,1175],showcase:[523,784,1047,1319],round:[440,659,880],final:[523,659,784,1047,784,1047,1319,1568]
}
export class Sound {
  ctx:AudioContext
  master:GainNode
  file?:{url:string,buffer:AudioBuffer}
  current?:AudioBufferSourceNode
  constructor(volume:number) {
    this.ctx=new AudioContext()
    this.master=this.ctx.createGain()
    this.master.connect(this.ctx.destination)
    this.master.gain.value=volume
  }
  play(name:keyof typeof tunes){
    const t=this.ctx.currentTime
    tunes[name].forEach((hz,i)=>{
      const osc=this.ctx.createOscillator(),gain=this.ctx.createGain()
      osc.type='triangle';osc.frequency.value=hz
      const start=t+i*(name==='final'?.16:.105)
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(.32,start+.012)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.36)
      osc.connect(gain);gain.connect(this.master);osc.start(start);osc.stop(start+.4)
    })
  }
  async preload(m:PublicMedia) {
    if(this.file?.url===m.url)return
    const res=await fetch(m.url,{signal:AbortSignal.timeout(9000)})
    if(!res.ok)throw Error()
    const buffer=await this.ctx.decodeAudioData(await res.arrayBuffer())
    this.file={url:m.url,buffer}
  }
  async listen(m:PublicMedia){
    await this.preload(m)
    if(this.file?.url!==m.url||this.ctx.state!=='running')throw Error()
    this.current?.stop()
    const source=this.ctx.createBufferSource()
    source.buffer=this.file.buffer
    source.connect(this.master)
    this.current=source
    source.start()
  }
}
export function useTV({v,send,connected}:Props){
  const [volume,setVolume]=useState(()=>{
    try {
      const saved=Number(localStorage.getItem('pb-volume'))
      if(saved>=.05&&saved<=1)return saved
    }catch{}
    return .62
  })
  const [sound,setSound]=useState<Sound>()
  const [error,setError]=useState('')
  const previous=useRef({cycle:-1,people:v.people.length})
  const [running,setRunning]=useState(false)
  const ready=!!sound&&running
  async function enable(){
    try{
      const context=sound??new Sound(volume)
      const pending=context.ctx.resume()
      if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{})
      await pending
      context.ctx.onstatechange=()=>setRunning(context.ctx.state==='running')
      context.play('ready')
      setSound(context);setRunning(true);setError('')
    }catch{setError('Nepavyko įjungti garso. Patikrink naršyklės leidimus.')}
  }
  useEffect(()=>{
    try {localStorage.setItem('pb-volume',String(volume))}catch{}
    if(sound)sound.master.gain.value=volume
  },[sound,volume])
  useEffect(()=>{
    if(!connected)return
    function pulse(){api('tv',{sound:ready}).catch(()=>{})}
    pulse()
    const timer=setInterval(pulse,2000)
    return ()=>clearInterval(timer)
  },[ready,connected])
  useEffect(()=>{
    if(!sound||!ready||v.paused){sound?.current?.stop();return}
    const prev=previous.current
    if(v.phase==='lobby'||v.phase==='teams'){
      if(v.people.length>prev.people) sound.play('join')
    }else if(v.cycle!==prev.cycle) {
      if(['final','locked','showcase','round'].includes(v.phase))sound.play(v.phase as keyof typeof tunes)
      if(v.phase==='answer')sound.play(v.leadersChanged?'lead':'answer')
    }
    previous.current={cycle:v.cycle,people:v.people.length}
  },[sound,ready,v.cycle,v.people.length,v.paused,v.phase,v.leadersChanged])
  const m=v.question?.media
  useEffect(()=>{
    if(!sound||!ready||!connected||!v.volumeReady||v.paused||v.phase!=='loading')return
    let cancelled=false
    const fail=()=>{if(!cancelled)send('mediaError',{cycle:v.cycle})}
    const timer=setTimeout(fail,12000)
    async function prepare(){
      try {
        await document.fonts.ready
        if(m?.kind==='audio')await sound!.preload(m)
        await Promise.all([...document.querySelectorAll<HTMLImageElement>('.tv-question img')].map(img=>img.decode()))
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        if(!cancelled&&!await send('ready',{cycle:v.cycle,attemptId:v.attemptId}))fail()
      }catch{fail()}
      finally{clearTimeout(timer)}
    }
    prepare()
    return ()=>{cancelled=true;clearTimeout(timer)}
  },[sound,ready,connected,v.volumeReady,v.cycle,v.paused,v.phase,v.mediaReplay])
  const lastReplay=useRef(v.mediaReplay)
  useEffect(()=>{
    if(v.packId!==familyId||!ready||!connected||v.paused||v.phase!=='question'||m?.kind!=='image')return
    const image=document.querySelector<HTMLImageElement>('.tv-stage .tv-media img')
    if(!image)return
    let cancelled=false
    image.decode().then(()=>requestAnimationFrame(()=>{
      if(!cancelled&&!document.hidden&&image.getBoundingClientRect().width>0)
        send('shown',{attemptId:v.attemptId,cycle:v.cycle})
    })).catch(()=>{if(!cancelled)send('mediaError',{cycle:v.cycle})})
    return ()=>{cancelled=true}
  },[v.packId,ready,connected,v.paused,v.phase,m?.url,v.attemptId,v.cycle])
  useEffect(()=>{
    const repeat=lastReplay.current!==v.mediaReplay
    lastReplay.current=v.mediaReplay
    if(!sound||!ready||v.paused||!m||m.kind!=='audio'||(v.phase!=='question'&&!(repeat&&['answer','results'].includes(v.phase))))return
    let cancelled=false
    sound.listen(m).then(()=>{
      if(cancelled)sound.current?.stop()
      else send('played',{attemptId:v.attemptId,cycle:v.cycle})
    }).catch(()=>{if(!cancelled&&v.phase==='question')send('mediaError',{cycle:v.cycle})})
    return ()=>{cancelled=true;sound.current?.stop()}
  },[sound,ready,v.paused,v.phase,v.cycle,v.mediaReplay])
  return {ready,sound,error,enable,volume,setVolume}
}
