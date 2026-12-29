import {pdfInfo} from './pdf'
import {txt} from './txt'
import {openDB} from 'idb'
import {EPUB} from 'foliate-js/epub.js'
import {unzipSync,strFromU8} from 'fflate'

export type Chapter={title:string,pos:number}
export type Book={added?:number,notes?:import("./Notes").Note[],id:string,title:string,author:string,file:Blob,cover?:Blob,text:string,toc:Chapter[],format:string,pos:number,progress:number,last:number,groups:string[]}
export const db=openDB('tintamate',1,{upgrade(d){d.createObjectStore('books',{keyPath:'id'});d.createObjectStore('meta')}})
export async function all():Promise<Book[]>{return (await (await db).getAll('books') as Book[]).sort((a,b)=>(b.added||0)-(a.added||0))}
export async function save(b:Book){await (await db).put('books',b)}
const label=(v:unknown):string=>typeof v==='string'?v:v&&typeof v==='object'?label('name' in v?v.name:Object.values(v)[0]):''
async function epub(file:Blob){
 const data=unzipSync(new Uint8Array(await file.arrayBuffer()))
 const entry=(url:string)=>data[url]??data[decodeURI(url)]
 const e=new EPUB({loadText:(u:string)=>entry(u)?strFromU8(entry(u)):null,loadBlob:(u:string)=>entry(u)&&new Blob([entry(u).slice()]),getSize:(u:string)=>entry(u)?.length||0})
 try{
 await e.init()
 const toc:Chapter[]=[]
 let text=''
 for(const section of e.sections){
 if(section.linear==='no') continue
 const doc=await section.createDocument()
 doc.querySelectorAll('script,style,nav,head').forEach(el=>el.remove())
 doc.querySelectorAll('br').forEach(el=>el.replaceWith('\n'))
 const start=text.length, before=toc.length
 const blocks=doc.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,div,section,body')
 for(const el of blocks){
 if(el.querySelector('h1,h2,h3,h4,p,li,blockquote,pre,div,section'))continue
 const line=el.textContent?.trim().replace(/[ \t]+/g,' ')
 if(!line)continue
 if(/^h/i.test(el.localName))toc.push({title:line.slice(0,125),pos:text.length})
 text+=line+'\n\n'
 }
 if(text.length>start&&toc.length===before)toc.push({title:text.slice(start,start+60).split('\n')[0],pos:start})
 }
 if(!text.trim())throw Error('El EPUB no contiene texto legible.')
 return {title:label(e.metadata.title),author:label(e.metadata.author),cover:await e.getCover()||undefined,text,toc}
 }finally{e.destroy()}
}
export async function parse(file:Blob,name:string,id:string=crypto.randomUUID()):Promise<Book>{
 const format=name.split('.').pop()!.toUpperCase()
 if(!['EPUB','TXT','PDF'].includes(format))throw Error('Formato no compatible')
 const b=format==='TXT'?await txt(file):format==='PDF'?await pdfInfo(file):await epub(file)
 return {...b,title:b.title||name.replace(/\.\w+$/,''),author:b.author||'Autor desconocido',file,id,format,added:id.startsWith("demo")?0:Date.now(),pos:0,progress:0,last:0,groups:[]}
}
export async function init(){
 const d=await db
 if(!await d.get('meta','ready')){
 const books=await Promise.all([0,1,2,3,4].map(async i=>parse(await (await fetch('/'+i+'.epub')).blob(),i+'.epub','demo'+i)))
 const tx=d.transaction(['books','meta'],'readwrite')
 books.forEach(b=>tx.objectStore('books').put(b))
 await tx.objectStore('meta').put(true,'ready')
 await tx.done
 }
 return all()
}
