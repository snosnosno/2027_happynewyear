import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {arms,guide} from './guide'
const length=2.5,height=.46,step=.56,top=4.02
const W=1000,H=200,half=length/2,tip=.3
/** A wooden signpost. Both sides of every arm can be read. */
export function createSignpost(scene:T.Scene){
 const group=new T.Group();group.position.set(guide.x,0,guide.z);group.rotation.y=guide.a;scene.add(group)
 const used:{dispose():void}[]=[],pose=new T.Object3D()
 const solid=(list:T.BufferGeometry[],color:number)=>{
   const geo=mergeGeometries(list),mat=new T.MeshLambertMaterial({color});list.forEach(g=>g.dispose())
   group.add(new T.Mesh(geo,mat));used.push(geo,mat)
 }
 const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*arms.length
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const wood:T.BufferGeometry[]=[],faces:T.BufferGeometry[]=[]
 const snow:T.BufferGeometry[]=[new T.SphereGeometry(.5,10,6).scale(.42,.26,.42).translate(0,top+.42,0),new T.SphereGeometry(.5,10,6).scale(1.15,.36,1.05).translate(0,.05,0)]
 arms.forEach((arm,i)=>{
   const way=Math.sign(arm.dx)
   // The planks are thicker than the post, so it never crosses the words.
   // Turn the arm towards its street, but never so far that its reader cannot read it.
   pose.position.set(0,top-i*step,0);pose.rotation.y=-way*T.MathUtils.clamp(Math.atan2(arm.dz,Math.abs(arm.dx)),-.42,.42);pose.updateMatrix()
   const outline=(grow:number)=>{
     const a=half+grow,b=height/2+grow,s=new T.Shape()
     s.moveTo(-way*a,-b);s.lineTo(way*(a-tip),-b);s.lineTo(way*a,0);s.lineTo(way*(a-tip),b);s.lineTo(-way*a,b);s.closePath();return s
   }
   wood.push(new T.ExtrudeGeometry(outline(.035),{depth:.26,bevelEnabled:false}).translate(way*.3,0,-.13).applyMatrix4(pose.matrix))
   snow.push(new T.BoxGeometry(length-tip-.05,.04,.32).translate(way*(.3-tip/2),height/2+.045,0).applyMatrix4(pose.matrix).toNonIndexed())
   for(const back of [0,1]){
     const geo=new T.ShapeGeometry(outline(-.02)),p=geo.attributes.position,uv=geo.attributes.uv
     for(let k=0;k<p.count;k++){
       const u=(back?-p.getX(k):p.getX(k))/length+.5,v=p.getY(k)/height+.5
       uv.setXY(k,(back+u)/2,1-(i+1-v)/arms.length)
     }
     if(back)geo.setIndex(Array.from(geo.index!.array).reverse())
     faces.push(geo.translate(way*.3,0,back?-.15:.15).applyMatrix4(pose.matrix))
   }
 })
 wood.push(new T.CylinderGeometry(.1,.12,top+.4,10).translate(0,(top+.4)/2,0).toNonIndexed())
 solid(wood,0x713847);solid(snow.map(g=>g.index?g.toNonIndexed():g),0xe3ecff)
 const faceGeo=mergeGeometries(faces),faceMat=new T.MeshBasicMaterial({map});faces.forEach(g=>g.dispose())
 group.add(new T.Mesh(faceGeo,faceMat));used.push(faceGeo,faceMat,map)
 let alive=true
 function draw(){
   const c=canvas.getContext('2d')!
   c.textBaseline='middle';c.lineCap=c.lineJoin='round'
   arms.forEach((arm,i)=>{for(const back of [0,1]){
     // Seen from behind, left is right and far is near.
     const flip=back?-1:1,way=Math.sign(arm.dx)*flip
     c.save();c.beginPath();c.rect(back*W,i*H,W,H);c.clip();c.translate(back*W+W/2,i*H+H/2)
     c.fillStyle='#fffaef';c.fillRect(-W/2,-H/2,W,H)
     c.fillStyle=arm.color;c.beginPath();c.arc(way*370,0,76,0,7);c.fill()
     c.save();c.translate(way*370,0);c.rotate(Math.atan2(arm.dz*flip,arm.dx*flip))
     c.strokeStyle='#fffaef';c.lineWidth=19;c.beginPath();c.moveTo(-42,0);c.lineTo(42,0);c.moveTo(8,-34);c.lineTo(42,0);c.lineTo(8,34);c.stroke();c.restore()
     c.textAlign='center'
     c.fillStyle='#212d48';c.font='108px Jua, sans-serif';c.fillText(arm.name,-way*105,-36,730)
     c.fillStyle=arm.color;c.font='64px Jua, sans-serif';c.fillText(arm.place,-way*105,54,730)
     c.restore()
   }})
   map.needsUpdate=true
 }
 void document.fonts.load('116px Jua','게임').then(()=>{if(alive)draw()}).catch(()=>{})
 draw()
 return {
   // Step aside when the post would stand between the camera and its walker. The midnight
   // show pulls the camera back beside it, so then it keeps well out of the picture.
   update(camera:T.Camera,me:{x:number;z:number},show:number){
     const cx=camera.position.x-guide.x,cz=camera.position.z-guide.z,dx=me.x-guide.x-cx,dz=me.z-guide.z-cz
     const u=T.MathUtils.clamp(-(cx*dx+cz*dz)/(dx*dx+dz*dz||1),0,1)
     group.visible=Math.hypot(cx+dx*u,cz+dz*u)>(u<1?show>0?4:1.5:.4)
   },
   dispose(){alive=false;scene.remove(group);used.forEach(o=>o.dispose())}
 }
}
