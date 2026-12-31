"use client"

// Adapted from the supplied Orbit Cards Hero by floo.design. The scene is
// decorative. Only the navigation and editor actions receive user events.
import React, {memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from "react"

type Panel = [number,number,number,number,"card",[string,string,string,"h"?]]
  | [number,number,number,number,"tile","h"|"m"|"n"]
  | [number,number,number,number,"glass"|"drk"]

// Azimuth, arc, vertical offset and height on the original 1440px canvas.
const panels:Panel[]=[[-18.1,33.5,-34.3,84.2,'card',['ic-g','Scope','What’s agreed.','h']],
  [-4.9,29.2,102,74.5,'card',['ic-p','Brief','Ready to review.']],
  [47.3,38.9,43.6,74.1,'card',['ic-o','Questions','Ask your client.']],
  [-41.5,29.6,86.4,89.7,'tile','m'],[44.3,29,157.6,75.6,'tile','n'],
  [-103.8,24,-30,92,'card',['ic-b','Source','Exact quote.']],[112.6,20.8,-22,90,'drk'],[-105.2,21,90.9,73,'tile','h'],
  [-127.3,16,72.5,78,'glass'],[115.5,25,120,70,'card',['ic-k','Tasks','Check scope.']],[150,22,-30,92,'card',['ic-t','Dates','Plan delivery.']],
  [178,26,70,84,'tile','m'],[-150,22,-25,100,'glass'],[-175,18,150,50,'glass']]

function Face({panel,width}:{panel:Panel,width:number}){
  const height=panel[3]
  if(panel[4]==='tile')return <div className={'pn tile photo-'+panel[5]} style={{width,height}}/>
  if(panel[4]!=='card')return <div className={'pn '+panel[4]} style={{width,height}}/>
  const [icon,title,subtitle,texture]=panel[5]
  return <div className={'pn glass'+(texture?' mist':'')} style={{width,height}}>
    <div className="ct"><i className={icon}>
      <svg viewBox="0 0 12 12"><path d="M6 1.3C3.2 1.3 1.2 3.1 1.2 5.4c0 1.2.6 2.3 1.6 3l-.4 2 2.1-1.1c.5.1 1 .2 1.5.2 2.8 0 4.8-1.8 4.8-4.1S8.8 1.3 6 1.3z" fill="#fff"/></svg>
    </i><b style={{top:height/2-21}}>{title}</b><small style={{top:height/2+4}}>{subtitle}</small></div>
  </div>
}

const radius=339, radians=Math.PI/180
// Each sliver shows the corresponding part of one face. A tiny overlap
// prevents subpixel gaps when the browser projects it onto the cylinder.
const CurvedPanels=memo(function CurvedPanels(){
  return <>{panels.map((panel,index)=>{
    const [angle,arc,y,height]=panel
    const count=Math.ceil(arc/3.4),step=arc/count,width=radius*arc*radians
    const chord=2*radius*Math.sin(step*radians/2)+1.2, depth=radius*Math.cos(step*radians/2)
    return <div key={index} className="pnl">{Array.from({length:count},(_,i)=>{
      const a=angle-arc/2+step*(i+.5)
      return <div className="st" key={i} style={{width:chord,height,left:-chord/2,top:y-height/2,
        transform:'rotateY('+a+'deg) translateZ('+depth+'px)'}}>
        <div className="cut" style={{left:-(i*width/count)-(chord-width/count)/2}}>
          <Face panel={panel} width={width}/>
        </div>
      </div>
    })}</div>
  })}</>
})

function Ring({paused,seconds}:{paused:boolean,seconds:number}){
  const spin=useRef<HTMLDivElement>(null)
  const angle=useRef(0)
  useLayoutEffect(()=>{
    const ring=spin.current!
    const faces=Array.from(ring.children)
    let frame=0,last=0,onscreen=true
    function position(){
      ring.style.transform='rotateY('+angle.current.toFixed(3)+'deg)'
      faces.forEach((face,i)=>{
        const theta=panels[i]![0]+angle.current
        face.classList.toggle('bk',Math.cos(theta*radians)<.02)
      })
    }
    function tick(now:number){
      if(last)angle.current=(angle.current+Math.min(now-last,80)*.36/seconds)%360
      last=now
      position()
      frame=requestAnimationFrame(tick)
    }
    function update(){
      cancelAnimationFrame(frame)
      last=0
      if(onscreen&&!document.hidden&&!paused)frame=requestAnimationFrame(tick)
    }
    position()
    if(paused)return
    const observer=new IntersectionObserver(([entry])=>{onscreen=!!entry?.isIntersecting;update()})
    observer.observe(ring.closest('.scene')!)
    document.addEventListener('visibilitychange',update)
    return ()=>{
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange',update)
    }
  },[paused,seconds])
  return <div className="ringwrap"><div className="orb">
    <div className="path"/><div className="spin" ref={spin}><CurvedPanels/></div>
  </div></div>
}

function Avatars({first,last}:{first:number,last:number}){
  return <>{Array.from({length:last-first+1},(_,i)=>
    <i key={i} style={{backgroundImage:'url("./avatar-'+(first+i)+'.jpg")'}}/>)}<i className="plus">+</i></>
}

function Arrow({up=false}:{up?:boolean}){
  return <svg aria-hidden="true" viewBox="0 0 12 12" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={up?'M3 9L9 3M4 3h5v5':'M1.5 6h9M7 2.5L10.5 6 7 9.5'}/>
  </svg>
}

export interface OrbitHeroProps {
  brand?:string
  titleLine1?:string
  titleLine2?:string
  primaryCta?:string
  secondaryCta?:string
  subtitle?:string
  ringSeconds?:number
  onStart:()=>void
  onExample:()=>void
  onHelp:()=>void
  onPrivacy:()=>void
  onExamples:()=>void
}

export function OrbitHero({
  brand='BriefReady', titleLine1='Turn client requests',titleLine2='into clear briefs.',
  subtitle='See what’s confirmed, what’s unclear and what to ask next.\nEdit the brief and copy it when you’re ready.',
  primaryCta='Start a brief',secondaryCta='Try an example',ringSeconds=46,
  onStart,onExample,onHelp,onPrivacy,onExamples,
}:OrbitHeroProps){
  const art=useRef<HTMLDivElement>(null)
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [paused,setPaused]=useState(false)
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setReduced(media.matches)
    media.addEventListener('change',change)
    return ()=>media.removeEventListener('change',change)
  },[])
  useLayoutEffect(()=>{
    const el=art.current!
    function resize(){
      const width=el.clientWidth
      // Scale the artwork alone. Type, actions and touch targets stay readable.
      const stage=width<760?Math.min(width*1.72,930):width
      el.style.setProperty('--oh-s',String(stage/1440))
    }
    resize()
    const ro=new ResizeObserver(resize)
    ro.observe(el)
    return ()=>ro.disconnect()
  },[])
  return <section className={'oh'+(reduced?' still':'')+(paused?' paused':'')} aria-label="BriefReady introduction">
    <div className="orbitTop in-nav">
      <span className="logo">{brand}<sup>°</sup></span>
      <nav className="menu" aria-label="Main navigation">
        <a className="on" href="#home" aria-current="page">Home</a>
        <button type="button" onClick={onHelp}>How it works</button>
        <button type="button" onClick={onExamples}>Examples</button>
        <button type="button" onClick={onPrivacy}>Privacy</button>
      </nav>
      <button type="button" className="app" onClick={onStart}>Open editor <Arrow up/></button>
    </div>
    <div className="orbitIntro">
      <h1 className="h1"><span className="l1">{titleLine1}</span>{' '}<em className="l2">{titleLine2}</em></h1>
      <p className="sub">{subtitle}</p>
      <div className="orbitButtons">
        <button className="btn go" type="button" onClick={onStart}>{primaryCta}<Arrow/></button>
        <button className="btn watch" type="button" onClick={onExample}>
          <i aria-hidden="true"><svg viewBox="0 0 8 8"><path d="M1 .6v6.8L7 4z" fill="#fff"/></svg></i>{secondaryCta}
        </button>
      </div>
    </div>
    <div ref={art} className="composition" aria-hidden="true">
      <div className="oh-stage">
        <svg className="abs lines" viewBox="0 0 1440 981">
          <path className="base" style={{ "--len": "240" } as CSSProperties} d="M219 446C219 520 262 598 420 612" />
          <path className="base" style={{ "--len": "230" } as CSSProperties} d="M1216 548C1214 604 1176 646 1016 662" />
          <path className="pulse" d="M219 446C219 520 262 598 420 612" />
          <path className="pulse r" d="M1216 548C1214 604 1176 646 1016 662" />
        </svg>
        <div className="abs scene"><div className="world">
          <img className="man" src="./portrait.webp" width="720" height="537" fetchpriority="high" alt=""/>
          <Ring seconds={Math.max(ringSeconds,12)} paused={reduced||paused}/>
        </div></div>
        <div className="card cardL"><div className="float">
          <span className="wave"><b/><b/><b/><b/><b/></span>
          <h4>Keep the client’s<br/>own words.</h4><p>Check each detail<br/>against its source.</p>
        </div></div>
        <div className="card cardR"><div className="float">
          <span className="stack"><Avatars first={1} last={3}/></span>
          <h4>Ask the right<br/>questions.</h4><p>Resolve what’s<br/>still unclear.</p>
        </div></div>
        <div className="abs badge">
          <svg className="orb" viewBox="0 0 90 90"><defs><path id="oh-circ" d="M45 45m-36 0a36 36 0 1 1 72 0a36 36 0 1 1 -72 0"/></defs>
            <text><textPath href="#oh-circ" startOffset="0" textLength="222">CLEAR BRIEFS • BETTER PROJECTS • </textPath></text>
          </svg>
          <svg className="star" viewBox="-15 -15 30 30"><path d="M0-15C1-4 3-1.6 13 0C3 1.6 1 4 0 15C-1 4-3 1.6-13 0C-3-1.6-1-4 0-15Z" fill="#141414"/></svg>
        </div>
        <span className="abs tl-line corner"/>
        <p className="abs trusted corner">For freelancers<br/>and small teams.</p>
        <div className="abs avs"><Avatars first={4} last={7}/></div>
        <svg className="abs br-star" viewBox="-11 -12 22 24"><path d="M0-12C.8-3.2 2.4-1.2 10 0C2.4 1.2.8 3.2 0 12C-.8 3.2-2.4 1.2-10 0C-2.4-1.2-.8-3.2 0-12Z" fill="#141414"/></svg>
        <span className="abs br-line corner"/>
        <p className="abs calm corner">Less guesswork.<br/>More clarity.</p>
      </div>
    </div>
    {!reduced&&<button className="motion" type="button" aria-label={paused?'Play animation':'Pause animation'}
      title={paused?'Play animation':'Pause animation'} onClick={()=>setPaused(value=>!value)}>
      <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d={paused?'M4 2L14 8L4 14Z':'M3 2H6V14H3ZM10 2H13V14H10Z'}/></svg>
    </button>}
  </section>
}

export default OrbitHero
