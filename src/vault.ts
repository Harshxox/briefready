import {requireThat,textAllowed,kinds} from './model.js'
import type {Evidence,Suggestion} from './model.js'
import {policy,sensitive} from './privacy.js'
import type {Privacy} from './privacy.js'
import {BriefProject} from './review.js'

// One explicitly saved, request-only draft in this browser profile. No auto-save.
// Parent slots are local to the snapshot. Never restore runtime IDs or approvals.
const lifetime=7*86400000
type StoredField=Omit<Required<Suggestion>,'parent'> & {parent:number|null,origin?:'gemini'}
type Snapshot={version:1,saved:number,mode:Privacy['mode'],request:string,fields:StoredField[]}

function exact(value:unknown,keys:string[]){
  return !!value&&typeof value==='object'&&!Array.isArray(value)
    &&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k))
}

export function snapshot(project:BriefProject,now=Date.now()):Snapshot{
  const privacy=project.privacy
  requireThat(privacy.canOfferSave,'INVALID_POLICY')
  const rows=project.rows
  const fields:StoredField[]=rows.map(({id,label,kind,value,question,flagged,priority,parent,evidence})=>({
    ...(project.fromAI(id)?{origin:'gemini' as const}:{}),
    label,kind,value,question,flagged,priority,parent:parent===null?null:rows.findIndex(r=>r.id===parent),
    links:evidence.map(({id,start,quote})=>({id,start,quote}))
  }))
  const data:Snapshot={version:1,saved:now,mode:privacy.mode,request:project.sources[0]!.text,fields}
  // Reject ineligible or non-round-trippable drafts before touching the store.
  restore(data,privacy,now).close()
  return data
}

export function restore(data:unknown,settings:Privacy,now=Date.now()){
  requireThat(policy(settings).canReopen,'INVALID_POLICY')
  requireThat(exact(data,['version','saved','mode','request','fields']),'INVALID_FIELD')
  const raw=data as Snapshot
  requireThat(raw.version===1&&['Public','Internal'].includes(raw.mode)&&Number.isSafeInteger(raw.saved)
    &&raw.saved<=now&&now-raw.saved<lifetime&&textAllowed(raw.request)&&!sensitive(raw.request)
    &&Array.isArray(raw.fields)&&raw.fields.length<=200,'INVALID_FIELD')
  // Opening never upgrades an Internal draft to Public.
  const project=new BriefProject(raw.request,{device:'trusted',mode:raw.mode==='Internal'?'Internal':settings.mode})
  const ids=new Map<number,string>()
  for(const f of raw.fields){
    const keys=['label','kind','value','question','flagged','priority','parent','links']
    if(f?.origin==='gemini')keys.push('origin')
    requireThat(exact(f,keys)
      &&kinds.includes(f.kind)&&textAllowed(f.label,120)&&typeof f.value==='string'&&f.value.length<=6000
      &&typeof f.question==='string'&&f.question.length<=1000&&typeof f.flagged==='boolean'
      &&Number.isInteger(f.priority)&&Array.isArray(f.links)&&f.links.length<=100
      &&(f.links.length>0||!f.value.trim())&&![f.label,f.value,f.question,f.label+': '+f.value].some(sensitive)
      &&(f.parent===null||(Number.isInteger(f.parent)&&raw.fields[f.parent]?.kind==='deliverable'&&f.kind!=='deliverable'))
      &&f.links.every((e:Evidence)=>exact(e,['id','quote','start'])&&e.id==='request'),'INVALID_FIELD')
  }
  // add() validates exact UTF-16 offsets, reference context, field limits and parent types.
  for(const children of [false,true]){
    raw.fields.forEach((f,i)=>{
      if((f.parent!==null)!==children)return
      const parent=f.parent===null?null:ids.get(f.parent)
      requireThat(parent!==undefined,'INVALID_PARENT')
      const {origin,...field}=f
      ids.set(i,project.add({...field,parent},origin))
    })
  }
  return project
}

type Action='save'|'open'|'delete'
const key='draft'
export async function localDraft(action:Action,settings:Privacy,project?:BriefProject){
  requireThat(policy(settings).canReopen&&['save','open','delete'].includes(action),'INVALID_POLICY')
  if(action==='save')requireThat(project&&project.privacy.mode===settings.mode,'INVALID_POLICY')
  const value=action==='save'?snapshot(project!):null
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('briefready-draft',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('drafts')
    request.onsuccess=()=>resolve(request.result)
    request.onblocked=request.onerror=()=>reject(new Error('STORAGE_UNAVAILABLE'))
  })
  try {
    return await new Promise<BriefProject|null>((resolve,reject)=>{
      const tx=db.transaction('drafts','readwrite')
      const store=tx.objectStore('drafts')
      let reopened:BriefProject|null=null
      tx.oncomplete=()=>resolve(reopened)
      tx.onabort=tx.onerror=()=>reject(new Error('STORAGE_UNAVAILABLE'))
      if(action==='delete')store.delete(key)
      else if(action==='save')store.put(value,key)
      else {
        const read=store.get(key)
        read.onsuccess=()=>{
          if(read.result===undefined)return
          try{reopened=restore(read.result,settings)}
          catch{store.delete(key)}
        }
      }
    })
  } finally {db.close()}
}
