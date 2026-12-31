// Draws the picture used for the village map from the real village.
// Run `npm run dev`, open /scripts/map.html or /scripts/map.html?view=tall,
// then save the canvas as public/map.webp or public/map-tall.webp.
import * as T from 'three'
import {createVillage} from '../src/village'
import {createAvatar} from '../src/avatar'
import {wide,tall} from '../src/mapView'
const view=location.search.includes('tall')?tall:wide
const w=view===wide?1672:1404,h=Math.round(w*view.height/view.width)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(1);renderer.setSize(w,h)
const scene=new T.Scene()
const village=createVillage(scene)
scene.fog=null
// The scarlet thread is a hair's width at this scale, so draw it thicker.
scene.traverse(o=>{
 if(o instanceof T.Mesh&&o.geometry instanceof T.TubeGeometry){
  const {path,tubularSegments}=o.geometry.parameters
  o.geometry=new T.TubeGeometry(path,tubularSegments,.15,6,false)
 }
})
const far=100,camera=new T.OrthographicCamera(-view.width/2,view.width/2,view.height/2+view.lift,view.lift-view.height/2,1,260)
camera.position.set(0,far*Math.sin(view.tilt),far*Math.cos(view.tilt))
camera.lookAt(0,0,0)
// Lamp halos shrink and fade with distance in the game. A map has no distance.
scene.traverse(o=>{
 if(!(o instanceof T.Points)||!(o.material instanceof T.ShaderMaterial))return
 if(!o.material.vertexShader.includes('heightPx')){o.visible=false;return}
 o.material.vertexShader=o.material.vertexShader.replace('max(.1,-p.z)','1.').replace(/\*\(1\.-smoothstep\(30[^;]*;/,';')
})
// A few neighbours, drawn large enough to read at map size.
for(const [body,hat,coat,face,x,z,a,act] of [
 [7,0,0,1,-22,-18,.6,0],[2,2,2,1,-18,-21.5,-.4,4],[12,3,3,0,-20.6,-15.4,.2,0],
 [0,0,5,1,-9.6,8.6,.5,1],[9,5,4,3,-7.4,9.3,-.4,0],[14,4,2,3,18.4,-15.2,.2,1],
 [8,1,1,1,-18.7,12.6,-.3,0],[3,2,0,1,3,14.6,.3,0],[10,3,5,0,5,15,-.4,6],
 [16,0,3,1,17.6,16.4,.4,4],[5,5,4,1,23.4,12.6,-.3,0]
]){
 const p=createAvatar({name:'',body,hat,coat,face},false)
 p.root.position.set(x,0,z);p.root.rotation.y=a;p.root.scale.setScalar(1.45)
 scene.add(p.root)
 for(let i=0;i<40;i++)p.update(i*.05,false,act)
}
village.update(3,Date.UTC(2026,11,31,14,55),0)
renderer.render(scene,camera)
// Turn the daylight snow to dusk, but leave windows, lamps and red coats glowing.
const paper=document.createElement('canvas');paper.width=w;paper.height=h
const ink=paper.getContext('2d')!
ink.drawImage(renderer.domElement,0,0)
const picture=ink.getImageData(0,0,w,h),d=picture.data
for(let i=0;i<d.length;i+=4){
 const px=i/4%w/w-.5,py=Math.floor(i/4/w)/h-.5
 const warm=d[i]>250&&d[i+1]>248&&d[i+2]<254?1:Math.min(1,Math.max(0,(d[i]-d[i+2])/105)),edge=1-.75*Math.min(.6,px*px+py*py)
 d[i]*=(.60+.42*warm)*edge;d[i+1]*=(.61+.36*warm)*edge;d[i+2]*=(.86+.08*warm)*edge
}
ink.putImageData(picture,0,0)
document.body.append(paper)
document.title='ready'
