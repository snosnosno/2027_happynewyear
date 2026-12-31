import * as T from 'three'
import {spots} from './spots'
// Floating signs over each game spot. A sign steps aside if a building stands there.
export function createSigns(scene:T.Scene,blocked:(x:number,z:number)=>boolean){
 const group=new T.Group();scene.add(group)
 const ringGeo=new T.RingGeometry(.86,1.02,40)
 const ringMat=new T.MeshBasicMaterial({color:0xffd273,transparent:true,opacity:.8,depthWrite:false})
 let alive=true
 const signs=spots.map(s=>{
   let {x,z}=s
   for(let i=0;i<60&&blocked(x,z);i++){x+=Math.cos(i*1.1)*.5;z+=Math.sin(i*1.1)*.5}
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=144
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
   const draw=()=>{
     const c=canvas.getContext('2d')!
     c.clearRect(0,0,512,144)
     c.fillStyle='#fffaef';c.strokeStyle='#d73140';c.lineWidth=10
     c.beginPath();c.roundRect(12,12,488,104,52);c.fill();c.stroke()
     c.fillStyle='#212d48';c.font='58px Jua, sans-serif';c.textAlign='center';c.textBaseline='middle'
     c.fillText(s.name,256,67,430)
     map.needsUpdate=true
   }
   draw()
   void document.fonts.load('58px Jua',s.name).then(()=>{if(alive)draw()}).catch(()=>{})
   const mat=new T.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false})
   const sprite=new T.Sprite(mat);sprite.scale.set(2.05,.577,1);sprite.position.set(x,3,z)
   const ring=new T.Mesh(ringGeo,ringMat);ring.rotation.x=-Math.PI/2;ring.position.set(x,.06,z)
   group.add(sprite,ring)
   return {sprite,ring,mat,map}
 })
 return {
   update(t:number,show:boolean,still:boolean){
     group.visible=show
     signs.forEach(({sprite,ring},i)=>{
       sprite.position.y=3+(still?0:Math.sin(t*1.8+i)*.09)
       ring.scale.setScalar(still?1:1+Math.sin(t*2.4+i)*.07)
     })
   },
   dispose(){
     alive=false;scene.remove(group);ringGeo.dispose();ringMat.dispose()
     signs.forEach(s=>{s.mat.dispose();s.map.dispose()})
   }
 }
}
