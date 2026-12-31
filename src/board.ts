import * as T from 'three'
import {board,papers,type Note} from './notes'
import type {VillageLink} from './link'
const wood=0x713847,oak=0xa4553d,snow=0xe3ecff,bulb=0xffe4a2
const graphemes=new Intl.Segmenter('ko',{granularity:'grapheme'})
// The wooden notice board. It shows the newest notes that visitors left.
export function createBoard(scene:T.Scene,net:VillageLink){
 const group=new T.Group();group.position.set(board.x,0,board.z);group.rotation.y=board.a;scene.add(group)
 const box=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(.5,10,6)
 const mats=new Map<number,T.Material>()
 const mat=(c:number)=>{let m=mats.get(c);if(!m)mats.set(c,m=c===bulb?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c}));return m}
 const put=(geo:T.BufferGeometry,c:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0)=>{
   const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=rz;group.add(m)
 }
 const w=board.width,half=w/2
 for(const s of [-1,1]){
   put(box,wood,s*half,1.45,0,.2,2.9,.2)
   put(ball,snow,s*half,.06,.02,.75,.3,.6)
   put(box,oak,s*w*.26,3.16,0,w*.6,.13,.72,-s*.2)
   put(box,snow,s*w*.26,3.27,0,w*.61,.12,.76,-s*.2)
 }
 put(box,oak,0,1.72,-.03,w,2.02,.1)
 for(const y of [.72,2.72])put(box,wood,0,y,.02,w+.12,.11,.17)
 for(let i=0;i<9;i++){const u=i/4-1;put(ball,bulb,u*(half-.1),2.83-.13*(1-u*u),.3,.085,.085,.085)}
 const canvas=document.createElement('canvas');canvas.width=1184;canvas.height=608
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const faceGeo=new T.PlaneGeometry(w-.1,1.9),faceMat=new T.MeshBasicMaterial({map})
 const face=new T.Mesh(faceGeo,faceMat);face.position.set(0,1.72,.03);group.add(face)
 let alive=true,drawn:Note[]|null|undefined
 function draw(){
   const c=canvas.getContext('2d')!,W=canvas.width,H=canvas.height
   c.fillStyle='#b9805a';c.fillRect(0,0,W,H)
   c.fillStyle='#8f5a3f33';for(let i=0;i<420;i++)c.fillRect(i*173%W,i*97%H,5,3)
   c.textAlign='center';c.textBaseline='middle'
   c.fillStyle='#d73140';c.beginPath();c.roundRect(W/2-210,16,420,86,43);c.fill()
   c.fillStyle='#fffaef';c.font='54px Jua, sans-serif';c.fillText('새해 방명록',W/2,62)
   const list=(drawn??[]).slice(0,10)
   if(!list.length){c.font='46px Jua, sans-serif';c.fillText('첫 메모를 붙여 주세요!',W/2,H/2+40)}
   list.forEach((n,i)=>{
     c.save();c.translate(130+i%5*231,232+Math.floor(i/5)*244);c.rotate(((i*7)%5-2)*.022)
     c.fillStyle='#3a1d2a44';c.fillRect(-100,-98,208,214)
     c.fillStyle=papers[n.color];c.fillRect(-104,-104,208,212)
     c.fillStyle='#d73140';c.beginPath();c.arc(0,-96,11,0,7);c.fill()
     c.fillStyle='#212d48';c.font='27px Jua, sans-serif'
     const letters=Array.from(graphemes.segment(n.text),s=>s.segment),lines=['']
     for(const l of letters){if(c.measureText(lines.at(-1)+l).width>184)lines.push('');lines[lines.length-1]+=l}
     if(lines.length>4){lines.length=4;lines[3]=Array.from(lines[3]).slice(0,-1).join('')+'…'}
     lines.forEach((s,k)=>c.fillText(s.trim(),0,-20+(k-(lines.length-1)/2)*33))
     c.fillStyle='#52617c';c.font='22px Jua, sans-serif';c.fillText(n.name,0,84,190)
     c.restore()
   })
   map.needsUpdate=true
 }
 void document.fonts.load('54px Jua','새해').then(()=>{if(alive)draw()}).catch(()=>{})
 draw()
 const side=new T.Vector3(Math.cos(board.a),0,-Math.sin(board.a)),front=new T.Vector3(Math.sin(board.a),0,Math.cos(board.a))
 return {
   update(camera:T.Camera){
     if(drawn!==net.notes){drawn=net.notes;draw()}
     // Never stand between the camera and its walker, above all during the fireworks.
     const me=net.position,cx=camera.position.x-board.x,cz=camera.position.z-board.z,mx=me.x-board.x,mz=me.z-board.z
     const a=cx*front.x+cz*front.z,b=mx*front.x+mz*front.z
     let hidden=Math.abs(a)<.5&&Math.abs(cx*side.x+cz*side.z)<half+.4
     if(a*b<0){const u=a/(a-b);hidden||=Math.abs((cx+(mx-cx)*u)*side.x+(cz+(mz-cz)*u)*side.z)<half+1.6}
     group.visible=!hidden
   },
   dispose(){
     alive=false;scene.remove(group);box.dispose();ball.dispose();faceGeo.dispose();faceMat.dispose();map.dispose();mats.forEach(m=>m.dispose())
   }
 }
}
