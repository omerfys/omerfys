import fs from 'node:fs'
import sharp from 'sharp'
import subset from 'subset-font'
import * as icons from 'simple-icons'
import { XMLValidator } from 'fast-xml-parser'
import { createHash } from 'node:crypto'
const read = f => JSON.parse(fs.readFileSync('profile/'+f))
fs.mkdirSync('profile/cards',{recursive:true})
const c=read('config.json')
const {days,languages,counts}=read('data/github.json')
const font=fs.readFileSync('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2')
const grid=64, pitchPx=320/grid
const avatar=sharp('profile/avatar.jpg')
const {width,height}=await avatar.metadata()
const side=Math.round(Math.min(width,height)*.82)
const photo=await avatar.extract({left:Math.round((width-side)/2),top:Math.round((height-side)*.22),width:side,height:side})
  .resize(grid,grid).greyscale().raw().toBuffer()
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const sum=a=>a.reduce((a,b)=>a+b,0)
const sorted=Object.entries(languages).sort((a,b)=>b[1]-a[1])
const parts=sorted.slice(0,5)
parts.push(['Other',sum(sorted.slice(5).map(r=>r[1]))])
let used=0
const perc=parts.map(([,v])=>Math.round((used+=v)*100/sum(Object.values(languages))))
let best=0,run=0,end=0,current=0
days.forEach(([,n],i)=>{
  run=n?run+1:0
  if(run>best){best=run;end=i}
  if(n||i<days.length-1)current=run
})
const glyphs={Ö:'01010 00000 01110 10001 10001 10001 10001 10001 01110',M:'10001 11011 10101 10101 10001 10001 10001',E:'11111 10000 10000 11110 10000 10000 11111',R:'11110 10001 10001 11110 10100 10010 10001'}
const rect=(x,y,w,h,f,r=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>'
const anim=(s,i=0)=>'<g class="in" style="animation-delay:'+Math.round(i*1000)+'ms">'+s+'</g>'
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const path=(d,f)=>'<path fill="'+f+'" d="'+d+'"/>'
const tile=(x,y,w)=>'M'+x+' '+y+'h'+w+'v'+w+'h-'+w+'Z'
const root='https://github.com/'+c.user
let md=''
for(const mode of ['dark','light']){
 const dark=mode==='dark'
 const [bg,line,fg,sub,accent,hot,base]=dark?
 ['#140a0b','#422025','#fff1e7','#cc9d96','#ff514d','#ff8371','#2e1519']:
 ['#fbf3ec','#e8c9bf','#281013','#87504d','#cf151e','#9b0b15','#f2dad3']
 const scale=[base,dark?'#632128':'#ffa7a0',dark?'#a32228':'#fa7369',dark?'#ed252b':'#e1141a',hot]
 const t=(x,y,s,size=26,color=fg,align='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+align+'">'+esc(s)+'</text>'
 const heading=(n,title)=>rect(36,35,15,15,accent,2)+t(67,54,title,29)+t(1242,54,'/ '+n,22,sub,'end')
 async function card(id,w,h,body,alt,url,width='100%'){
   const raw=body.replace(/<[^>]+>/g,'').replaceAll('&amp;','&')
   const data=await subset(font,Array.from(new Set(raw)).sort().join(''),{targetFormat:'woff2'})
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'"><title>'+esc(alt)+'</title><style>'+
    '@font-face{font-family:JB;src:url(data:font/woff2;base64,'+data.toString('base64')+') format("woff2")}text{font-family:JB,monospace}'+
    '@keyframes pop{0%,2%,100%{opacity:0;transform:translateY(6px) scale(.8)}8%,90%{opacity:1;transform:none}}'+
    '@media (prefers-reduced-motion:no-preference){.in{transform-box:fill-box;transform-origin:center;animation:pop 12s infinite both}}'+
    '</style><rect x="1" y="1" width="'+(w-2)+'" height="'+(h-2)+'" rx="23" fill="'+bg+'" stroke="'+line+'" stroke-width="2"/>'+body+'</svg>'
   const valid=XMLValidator.validate(svg)
   if(valid!==true)throw Error(JSON.stringify(valid))
   fs.writeFileSync('profile/cards/'+id+'-'+mode+'.svg',svg)
   if(dark){
     const src='profile/cards/'+id
     const tag='<picture><source media="(prefers-color-scheme: dark)" srcset="'+src+'-dark.svg"><img width="'+width+'" src="'+src+'-light.svg" alt="'+esc(alt)+'"></picture>'
     md+=(url?'<a href="'+esc(url)+'">'+tag+'</a>':tag)+'\n'
   }
 }
 const row=()=>{if(dark)md+='\n'}
 const palette=['#36151a','#6a171c','#aa1a23','#e5262c','#ff6354','#ffab90','#ffebd8']
 let hero=rect(30,30,360,360,'#1e0d10',12)
 hero+=repeat(grid,y=>{
   let bands=palette.map(()=>'')
   for(let x=0;x<grid;x++){
     const shade=Math.min(6,Math.floor(photo[y*grid+x]/34))
     bands[shade]+=tile(50+x*pitchPx,50+y*pitchPx,pitchPx*.9)
   }
   return anim(bands.map((d,i)=>d?path(d,palette[i]):'').join(''),y*.88/grid)
 })
 const letters=Array.from(c.name.toUpperCase()).map(l=>glyphs[l].split(' ').reverse())
 hero+=t(446,67,'@'+c.user,27,hot)+t(1227,67,'01 / PROFILE',22,sub,'end')
 hero+=repeat(39,x=>{
   let dots=''
   for(let y=0;y<9;y++){
     const lit=letters[Math.floor(x/6)]?.[8-y]?.[x%6]==='1'
     const px=448+x*20,py=91+y*20
     dots+=rect(px,py,16,16,(x*37+y*17+x*y)%11<2?line:base,3)
     if(lit)dots+=anim(rect(px,py,16,16,y<4?hot:accent,3),.3+x*.049+y*.014)
   }
   return dots
 })
 hero+=t(446,324,c.role,32)+t(446,369,c.focus,26,sub)
 await card('profile',1280,420,hero,c.name+' · '+c.role+' · '+c.focus,root);row()
 let log=heading('02','About  /  git log --graph')
 c.log.forEach(([date,msg],i)=>{
   const y=112+i*53
   const hash=createHash('sha1').update(msg).digest('hex').slice(0,6)
   log+=anim((i<3?rect(42,y-9,4,55,line,0):'')+rect(35,y-18,18,18,i?accent:hot,4)+t(78,y,hash,24,hot)+t(204,y,msg,26)+t(1240,y,date,24,sub,'end'),i*.28)
 })
 await card('log',1280,312,log,c.log.map(r=>r.join(' ')).join(' | '));row()
 let stack=heading('03','Tech stack')
 const columns=Math.ceil(c.stack.length/2)
 const pitch=Math.floor(1224/columns)
 const tileWidth=pitch-10
 c.stack.forEach((s,i)=>{
   const rowIndex=Math.floor(i/columns)
   const count=Math.min(columns,c.stack.length-rowIndex*columns)
   const x=640+(i%columns-(count-1)/2)*pitch,y=82+rowIndex*124
   const icon=s==='Tauri v2'?icons.siTauri:icons['si'+s.replaceAll('.','dot').replaceAll(' ','').toLowerCase().replace(/^./,l=>l.toUpperCase())]
   if(!icon)throw Error(s)
   stack+=anim(rect(x-tileWidth/2,y,tileWidth,112,base,12)+'<g transform="translate('+(x-24)+' '+(y+15)+') scale(2)">'+path(icon.path,i%3?fg:hot)+'</g>'+t(x,y+94,s,Math.min(18,Math.floor((tileWidth-10)/(.6*s.length))),fg,'middle'),i*.077)
 })
 await card('stack',1280,346,stack,c.stack.join(', '));row()

 const labels=['Commits','PRs','Issues','Stars','Repos']
 let stats=t(30,51,'04 / GitHub',29)+t(30,92,'Past year',21,sub)+t(600,92,'Totals',21,sub,'end')+rect(374,76,2,247,line)
 counts.forEach((n,i)=>{
   const x=75+120*i,k=Math.round(Math.log1p(n)/Math.log1p(Math.max(...counts))*9)
   stats+=t(x,324,labels[i],22,sub,'middle')+t(x,262-k*14,n,32,fg,'middle')
   stats+=repeat(k,j=>anim(rect(x-32,277-j*14,64,10,j===k-1?hot:accent,2),.14*i+j*.07))
 })
 await card('stats',630,360,stats,labels.map((l,i)=>l+' '+counts[i]).join(', '),null,'49%')
 const colors=dark?['#ff4444','#ff9875','#fff2d6','#b779b9','#89adc4','#73616d']:['#d41321','#f27345','#ddad53','#964c89','#42748d','#92828a']
 let langs=t(30,51,'05 / Languages',29)+t(600,50,'BY SIZE',19,sub,'end')
 const legend=[]
 parts.forEach(([s],i)=>{
   const pct=perc[i]-(perc[i-1]||0)
   legend.push(s+' '+pct+'%')
   langs+=rect(312,89+i*43,17,17,colors[i],3)+t(345,106+i*43,s,23)+t(600,106+i*43,pct+'%',22,sub,'end')
 })
 langs+=repeat(100,i=>anim(rect(30+i%10*25,82+Math.floor(i/10)*25,21,21,colors[perc.findIndex(n=>n>i)],4),i*.015))
 await card('languages',630,360,langs,legend.join(', '),null,'49%');row()
 const total=sum(days.map(d=>d[1]))
 let calendar=heading('06','Contribution calendar')
 const offset=new Date(days[0][0]).getUTCDay()
 const step=Math.min(23,Math.floor(1210/Math.ceil((days.length+offset)/7)))
 days.forEach(([d,n],i)=>{
   const x=36+Math.floor((i+offset)/7)*step,y=117+(i+offset)%7*23
   if(d.endsWith('-01')&&x<1188)calendar+=t(x,100,new Date(d).toLocaleString('en-US',{month:'short',timeZone:'UTC'}),19,sub)
   const highlight=i<=end&&i>end-best
   calendar+=rect(x,y,step-4,19,base,3)
   if(n)calendar+=anim(rect(x,y,step-4,19,highlight?fg:scale[Math.min(4,1+Math.floor(Math.log2(n)))],3),highlight?1+(i-end+best)/best:i*.002)
 })
 const metrics=[['Contributions',total],['Current streak',current+'d'],['Longest streak',best+'d']]
 metrics.forEach(([s,n],i)=>{calendar+=t(36+i*418,330,s,24,sub)+t(380+i*418,330,n,34,fg,'end')})
 calendar+=t(36,379,days[0][0]+' / '+days.at(-1)[0],21,sub)+t(1240,379,best?'Peak  '+days[end-best+1][0]+' / '+days[end][0]:'',21,sub,'end')
 await card('calendar',1280,412,calendar,metrics.map(r=>r.join(' ')).join(', '));row()
 await card('projects',1280,84,heading('07','Selected projects'),'Selected projects');row()
 for(const [i,[name,a,b,lang,tag]] of c.projects.entries()){
   let project=t(30,60,name,38)+t(594,58,'↗',34,hot,'end')+t(30,120,a,25)+t(30,155,b,25)+rect(32,200,15,15,accent,3)+t(60,215,lang,22,sub)+t(596,215,tag,22,sub,'end')
   project+=repeat(9,j=>anim(rect(411+j%3*20,24+Math.floor(j/3)*20,15,15,scale[(j*3+i*2+Math.floor(j/3))%5],3),j*.09))
   await card(name,630,252,project,name+' · '+a+' '+b,root+'/'+name,'49%')
   if(i%2)row()
 }
 for(const [i,[label,url]] of c.links.entries()){
   await card('link-'+i,300,86,anim(rect(26,35,16,16,accent,3),i*.15)+t(150,53,label,27,fg,'middle')+t(274,52,'↗',25,hot,'end'),label,url,'24%')
 }
 row()
 const foot=t(34,63,'$ git push origin main',26)+repeat(24,i=>anim(rect(431+19*i,44,15,16,accent,3),.065*i))+anim(t(1242,63,'Everything up-to-date',24,sub,'end'),1.6)
 await card('push',1280,108,foot,'git push origin main · Everything up-to-date')
}
fs.writeFileSync('README.md',md)
fs.writeFileSync('preview.html','<!doctype html><meta charset="utf-8"><style>body{max-width:896px;margin:20px auto;font-size:0;background:white}img{margin:0 0 1%}img[width="49%"],img[width="24%"]{margin-right:1%}@media(prefers-color-scheme:dark){body{background:#0d1117}}</style>'+md)
