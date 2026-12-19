// Specialiai protmūšiui susintetintos mono užuominos. Atkūrimui nereikia garso bibliotekų.
import { writeFileSync } from 'node:fs'
const rate=22050
const sin=Math.sin
const wave=(f,t)=>sin(2*Math.PI*f*t)
function write(n,length,sample) {
  const samples=Float64Array.from({length:Math.floor(rate*length)},(_,i)=>sample(i/rate))
  let peak=0,power=0
  for(const s of samples) { peak=Math.max(peak,Math.abs(s));power+=s*s }
  const gain=Math.min(0.82/peak,0.154/Math.sqrt(power/samples.length))
  const wav=Buffer.alloc(44+samples.length*2)
  wav.write('RIFF',0)
  wav.writeUInt32LE(wav.length-8,4)
  wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20)
  wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24)
  wav.writeUInt32LE(rate*2,28)
  wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34)
  wav.write('data',36)
  wav.writeUInt32LE(wav.length-44,40)
  samples.forEach((v,i)=>wav.writeInt16LE(Math.round(v*gain*32767),44+2*i))
  writeFileSync('content/kaledos-2026/media/m'+n+'.wav',wav)
}
function note(freq,t,duration) {
  if(t<0||t>=duration)return 0
  const body=.65*wave(freq,t)+.25*wave(freq*2,t)+.1*wave(freq*3.01,t)
  return body*Math.min(1,t/.008,(duration-t)/.03)*Math.exp(-t*3)
}
const bell=[0,1,2,4,5,6,8,9,10,11,12]
const tones=[659,659,659,659,659,659,659,784,523,587,659]
write(21,3,t=>tones.reduce((v,f,i)=>v+note(f,t-bell[i]*.182,.51),0))
const tune=[293.66,349.23,440,523.25,392,440,349.23,293.66]
function vinyl(t) {
  return tune.reduce((v,f,i)=>{
    const start=t-.32*i
    return v+note(f,start,.29)+.5*note(f*.5,start,.32)+.28*note(f*1.5,start-.08,.215)
  },0)
}
write(27,5.25,t=>vinyl(t)+vinyl((t-3.1)*1.35))
let seed=38,low=0
function noise() {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/2147483648-1
}
function sheep(t) {
  if(t<0||t>1.17)return 0
  const phase=2*Math.PI*(225*t+11*sin(3.1*t)+.69*sin(t*69)-17*t*t)
  const tone=sin(phase)+sin(phase*2)*.78+sin(phase*3)*.65+sin(phase*4)*.68+sin(phase*6)*.29
  return .35*tone*Math.min(1,t/.09,(1.17-t)/.17)*(.84+.16*wave(11,t))
}
write(30,4.35,t=>{
  const u=t-2.61
  low=low*.86+.14*noise()
  const boom=u<0?0:(3.7*low+noise()*.3+wave(82-12*u,u)*.66)*Math.exp(-u*3)
  return Math.tanh(1.6*(sheep(t)+sheep((t-1.23)*1.37)))+note(1050,t-2.18,.1)+note(1320,t-2.37,.1)+Math.tanh(boom*1.35)
})
