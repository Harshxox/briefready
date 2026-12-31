import {mkdirSync,writeFileSync} from 'node:fs'
import {evaluate,metrics,ratio} from './score.mjs'
import {exercise} from './challenges.mjs'
import {cases} from './cases.mjs'

const result=evaluate()
const controls=exercise()
const failed=controls.filter(c=>!c.pass)
const count=([n,d])=>d?n+'/'+d+' ('+(100*ratio([n,d])).toFixed(1)+'%)':'unscored'
const lines=[
  '# BriefReady local evaluation','',
  cases.length+' fictional requests across '+new Set(cases.map(c=>c.category)).size+
    ' categories. These are development fixtures. No live model, reviewer or user study was run.','',
  '| Measure | Matches |','| --- | --- |',
  ...Object.entries(metrics).map(([key,name])=>'| '+name+' | '+count(result.counts[key])+' |'),
  '| Separate challenges | '+(controls.length-failed.length)+'/'+controls.length+' |',
  '| Median local extraction and row creation | '+result.medianMs.toFixed(2)+' ms |','',
  'Evidence means exact text offsets for sourced decisions and no invented quote for missing items.',
  'Missing recall counts the full draft. Only the top three open questions reach the preview.',
  'Local duration excludes browser rendering, network calls and human review.','',
  '| ID | Category | Confirmed | Facts recovered | Gaps recovered | Other open fields |',
  '| --- | --- | --- | --- | --- | --- |',
  ...result.details.map(d=>'| '+[d.id,d.category,count(d.precision),count(d.recall),count(d.missing),
    d.additionalOpenFields.join(', ')||'None'].join(' | ')+' |'),'',
  '## Details','',
  ...result.details.flatMap(d=>[
    '### '+d.id,'',...d.shortlist.map((q,i)=>(i+1)+'. '+q),'',
    ...Object.entries(d.errors).filter(([,list])=>list.length).map(([k,list])=>k+' — '+JSON.stringify(list)),''
  ]),
  '## Controlled scenarios','',
  ...controls.map(c=>'- '+c.id+' '+c.category+' — '+(c.pass?'pass':'failed, '+c.reason)),''
]
const dir=new URL('../.private/evaluation/',import.meta.url)
mkdirSync(dir,{recursive:true})
writeFileSync(new URL('report.md',dir),lines.join('\n'))
writeFileSync(new URL('results.json',dir),JSON.stringify({system:'local',...result,controls},null,2)+'\n')
console.log(lines.slice(0,lines.indexOf('',6)).join('\n'))
console.log('Detailed local report in .private/evaluation/report.md')
if(failed.length||Object.values(result.goals).includes(false)){
  console.error('Check failures in results.json',result.goals,failed.map(c=>c.id))
  process.exitCode=1
}
