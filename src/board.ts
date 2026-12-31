import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {board,papers,type Note} from './notes'
import type {VillageLink} from './link'
const wood=0x713847,oak=0xa4553d,snow=0xe3ecff,bulb=0xffe4a2
const graphemes=new Intl.Segmenter('ko',{granularity:'grapheme'})
type Place={x:number;z:number;a:number;width:number}
/** A snowy wooden board whose face is redrawn only when its data changes. */
export function woodenBoard<D>(scene:T.Scene,at:Place,paint:(c:CanvasRenderingContext2D,w:number,h:number,data:D|null)=>void){
 const group=new T.Group();group.position.set(at.x,0,at.z);group.rotation.y=at.a;scene.add(group)
 const box=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(.5,10,6)
 // Parts of one colour become one mesh, so six boards stay cheap on a phone.
 const parts=new Map<number,T.BufferGeometry[]>(),pose=new T.Object3D()
 const put=(geo:T.BufferGeometry,c:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0)=>{
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.z=rz;pose.updateMatrix()
   const part=geo.clone().applyMatrix4(pose.matrix),same=parts.get(c)
   if(same)same.push(part);else parts.set(c,[part])
 }
 const w=at.width,half=w/2
 for(const s of [-1,1]){
   put(box,wood,s*half,1.45,0,.2,2.9,.2)
   put(ball,snow,s*half,.06,.02,.75,.3,.6)
   put(box,oak,s*w*.26,3.16,0,w*.6,.13,.72,-s*.2)
   put(box,snow,s*w*.26,3.27,0,w*.61,.12,.76,-s*.2)
 }
 put(box,oak,0,1.72,-.03,w,2.02,.1)
 for(const y of [.72,2.72])put(box,wood,0,y,.02,w+.12,.11,.17)
 for(let i=0;i<9;i++){const u=i/4-1;put(ball,bulb,u*(half-.1),2.83-.13*(1-u*u),.3,.085,.085,.085)}
 const used:{dispose():void}[]=[]
 for(const [color,list] of parts){
   const geo=mergeGeometries(list),mat=color===bulb?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color})
   list.forEach(g=>g.dispose());group.add(new T.Mesh(geo,mat));used.push(geo,mat)
 }
 box.dispose();ball.dispose()
 const canvas=document.createElement('canvas');canvas.width=Math.round((w-.1)*320);canvas.height=608
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const faceGeo=new T.PlaneGeometry(w-.1,1.9),faceMat=new T.MeshBasicMaterial({map})
 const face=new T.Mesh(faceGeo,faceMat);face.position.set(0,1.72,.03);group.add(face)
 used.push(faceGeo,faceMat,map)
 let alive=true,drawn:D|null=null
 function draw(){
   const c=canvas.getContext('2d')!,W=canvas.width,H=canvas.height
   c.fillStyle='#b9805a';c.fillRect(0,0,W,H)
   c.fillStyle='#8f5a3f33';for(let i=0;i<420;i++)c.fillRect(i*173%W,i*97%H,5,3)
   c.textAlign='center';c.textBaseline='middle'
   paint(c,W,H,drawn);map.needsUpdate=true
 }
 void document.fonts.load('54px Jua','새해').then(()=>{if(alive)draw()}).catch(()=>{})
 draw()
 const side=new T.Vector3(Math.cos(at.a),0,-Math.sin(at.a)),front=new T.Vector3(Math.sin(at.a),0,Math.cos(at.a))
 return {
   update(camera:T.Camera,me:{x:number;z:number},data:D|null){
     if(drawn!==data){drawn=data;draw()}
     // Never stand between the camera and its walker, above all during the fireworks.
     const cx=camera.position.x-at.x,cz=camera.position.z-at.z,mx=me.x-at.x,mz=me.z-at.z
     const a=cx*front.x+cz*front.z,b=mx*front.x+mz*front.z
     let hidden=Math.abs(a)<.5&&Math.abs(cx*side.x+cz*side.z)<half+.4
     if(a*b<0){const u=a/(a-b);hidden||=Math.abs((cx+(mx-cx)*u)*side.x+(cz+(mz-cz)*u)*side.z)<half+1.6}
     group.visible=!hidden
   },
   dispose(){alive=false;scene.remove(group);used.forEach(u=>u.dispose())}
 }
}
// The guest book. It shows the newest notes that visitors left.
export function createBoard(scene:T.Scene,net:VillageLink){
 const wood=woodenBoard(scene,board,(c,W,H,notes:Note[]|null)=>{
   c.fillStyle='#d73140';c.beginPath();c.roundRect(W/2-210,16,420,86,43);c.fill()
   c.fillStyle='#fffaef';c.font='54px Jua, sans-serif';c.fillText('새해 방명록',W/2,62)
   const list=(notes??[]).slice(0,10)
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
 })
 return {
   update(camera:T.Camera){wood.update(camera,net.position,net.notes)},
   dispose:wood.dispose
 }
}
