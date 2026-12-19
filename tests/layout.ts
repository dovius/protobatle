import type {Page} from 'playwright'
export async function inspectLayout(page:Page,key:string) {
  const issues=await page.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all([...document.images].map(img=>img.decode()))
    const transitions=document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity)
    await Promise.allSettled(transitions.map(a=>a.finished))
    const errors:string[]=[]
    const rect=(s:string)=>document.querySelector<HTMLElement>(s)?.getBoundingClientRect()
    const tv=!!document.querySelector('.tv')
    const box=tv?rect('.safe')!:{top:0,bottom:innerHeight,left:0,right:innerWidth}
    for(const e of document.querySelectorAll<HTMLElement>('.tv .safe h1,.safe h2,.safe .team-name,.option,.safe .tv-scores>div,.tv-media,.explain p,.options,.safe .team-result,.safe .answer-media,.clue,.phone .phone-question,.phone .window,.safe .row,.safe .pod,.safe .guest,.safe .team-build>div,.safe .team-roster,.safe .showcase p,.safe .lobby-teams,.safe .tv-tips,.phone .phone-question>h2,.phone .voting-line')){
      const b=e.getBoundingClientRect()
      const name=(e.className||e.tagName)+' '+e.innerText.slice(0,17)
      if(!b.width&&!b.height)continue
      if(b.top<box.top-2||b.left<box.left-2||b.right>box.right+2||b.bottom>box.bottom+2)errors.push(name+' už ekrano '+Math.round(b.bottom)+'/'+Math.round(box.bottom))
      if(e.scrollHeight>e.clientHeight+3||e.scrollWidth>e.clientWidth+3)errors.push(name+' netelpa '+e.scrollWidth+'×'+e.scrollHeight+' / '+e.clientWidth+'×'+e.clientHeight)
      if(!tv&&e.tagName==='BUTTON'&&b.height<48)errors.push(name+' per mažas')
      if(e.matches('.option')) {
        const range=document.createRange()
        range.selectNodeContents(e.querySelector('span')!)
        const r=range.getBoundingClientRect()
        if(r.top<b.top+1||r.bottom>b.bottom-1||r.right>b.right||r.left<b.left)errors.push(name+' nukirptas tekstas')
      }
    }
    for(const [a,b] of [['.question-content h1','.options'],['.clue','.options'],['.options','.tv-scores'],['.question-content h1','.game-bar'],['.explain h2','.correct-option'],['.explain p','.answer-media'],['.phone-question h2','.options'],['.options','.voting-line'],['.phase-title','.board'],['.podium','.rest']]){
      const x=rect(a),y=rect(b)
      if(x&&y&&Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)errors.push('Persidengia '+a+' '+b)
    }
    if(document.documentElement.scrollWidth>innerWidth)errors.push('Horizontalus slinkimas')
    return errors.map(e=>innerWidth+' '+e)
  })
  return issues.map(e=>key+' '+e)
}
