import * as THREE from 'three'

import {board} from './notes'
import {rankBoards} from './games/ranking'
import {guide} from './games/guide'

const PI = Math.PI
const TAU = PI * 2
const MIDNIGHT = Date.UTC(2026, 11, 31, 15)
const snow = 0xe3ecff
const pine = 0x155344
const red = 0xbb1333
const honey = 0xffc272
const light = 0xffe4a2
const timber = 0x713847
const oak = 0xa4553d
const brass = 0xda8d38
const iron = 0x352b44

type Block = { x:number, z:number, cos:number, sin:number, a:number, b:number }
type Batch = { geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], colors: THREE.Color[] }

/**
 * A small, walkable winter town. Y is up, +Z is south, distances are metres.
 * The buildings are sets of instances, not thousands of independent meshes.
 * Static lighting on the snow is painted once while placing each building.
 */
export function createVillage(scene: THREE.Scene) {
  const group = new THREE.Group()
  group.name = '열두시 마을'
  scene.add(group)
  const oldBackground = scene.background, oldFog = scene.fog
  scene.background = new THREE.Color(0x0e1943)
  scene.fog = new THREE.FogExp2(0x556397, 0.015)
  let seed = 20270101
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pick = (options:number[]) => options[Math.floor(rng()*options.length)]
  const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z)
  const sun = new THREE.DirectionalLight(0xffdbab,1.86)
  sun.position.set(-6,9,5)
  const rim = new THREE.DirectionalLight(0x9ebeff,1.56)
  rim.position.set(4,5,-9)
  const ambient = new THREE.HemisphereLight(0xe4edff,0xefbcda,2.04)
  const starLight = new THREE.PointLight(0xffab52,19,9)
  starLight.position.set(-3,2.65,-3.1)
  group.add(sun,rim,ambient,starLight)

  const texture = (w:number,h:number) => {
    const canvas = document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const context=canvas.getContext('2d')!
    const map=new THREE.CanvasTexture(canvas)
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
    return {map,ctx:context}
  }
  const { map:groundMap,ctx:g }=texture(2048,2048)
  g.fillStyle='#b6c4eb';g.fillRect(0,0,2048,2048)
  g.translate(1024,1024);g.scale(20,20)
  function wash(x:number,z:number,w:number,d:number,color:string,angle=0) {
    g.save();g.translate(x,z);g.rotate(-angle);g.scale(w,d)
    const grad=g.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00')
    g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore()
  }
  for(let i=0;i<280;i++)wash(rng()*96-48,rng()*96-48,1+rng()*9,1+rng()*6,i%2?'#fafbff5e':'#6e76c531')
  wash(-1,4,19,20,'#e9daffa0')
  // Wide cobbled streets join the square to all five places. Keep buildings and trees off them.
  function streets() {
    const { canvas:paving,ctx:r }=layer()
    const routes:[number,number[][]][]=[
      [6.4,[[0,6],[0,16],[0,28]]],
      [6,[[1,-6],[.6,-12],[-.3,-17.6]]],
      [5.6,[[-6,-2],[-12.5,-4.7],[-17.6,-6.6],[-17.4,-13.2]]],
      [5.6,[[6,-3],[12.5,-4.9],[18,-5.9],[20,-11],[20,-17]]],
      [6,[[-2,7],[-7,13],[-13,14.1],[-20,14]]],
      [6,[[2,6],[7.4,11.6],[13.4,12.8],[18.5,13.6]]],
      [4.4,[[-25,28.2],[0,28],[25,28.2]]]
    ]
    const squares=[[0,0,10.5],[20,-18.6,5.5],[-20.4,14.2,5]]
    const lay=(extra:number,color:string)=>{
      r.strokeStyle=r.fillStyle=color
      r.lineCap=r.lineJoin='round'
      for(const [width,points] of routes){
        r.lineWidth=width+extra
        r.beginPath()
        for(const p of new THREE.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z))).getPoints(32))r.lineTo(p.x,p.z)
        r.stroke()
      }
      for(const [x,z,radius] of squares){r.beginPath();r.arc(x,z,radius+extra/2,0,TAU);r.fill()}
    }
    lay(0,'#b3a9cc')
    r.globalCompositeOperation='source-atop'
    const tones=['#d8cde2','#cfc5de','#e2d6e4','#d3cbe6','#dccbd8']
    for(let row=0;row<132;row++)for(let i=0;i<86;i++){
      const x=i*.82-35+(row%2)*.41,z=row*.51-30
      r.fillStyle=tones[Math.floor(rng()*tones.length)]
      r.fillRect(x+rng()*.05,z+rng()*.04,.72,.42)
    }
    // Slip the kerb and snow bank in underneath, so the stones keep a clean edge.
    r.globalCompositeOperation='destination-over'
    lay(.4,'#a29dca');lay(1,'#e2e8fc')
    g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=.86;g.drawImage(paving,0,0);g.restore()
    // Loose snow drifts across the stones.
    for(let i=0;i<90;i++)wash(rng()*56-28,rng()*56-26,.6+rng()*2.6,.4+rng()*1.3,'#f8faff66')
  }
  function layer() {
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=2048
    const ctx=canvas.getContext('2d')!
    ctx.translate(1024,1024);ctx.scale(20,20)
    return {canvas,ctx}
  }
  streets()
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(102.4,102.4),new THREE.MeshBasicMaterial({map:groundMap}))
  ground.rotation.x=-PI/2
  group.add(ground)

  const solid = new THREE.MeshLambertMaterial()
  const lit = new THREE.MeshBasicMaterial({toneMapped:false})
  const bulb = new THREE.MeshBasicMaterial({toneMapped:false})
  const emissiveThread = new THREE.MeshBasicMaterial({color:0xc31a37})
  const boxG=new THREE.BoxGeometry(1,1,1)
  const ballG=new THREE.SphereGeometry(0.5,8,5)
  const pebbleG=new THREE.IcosahedronGeometry(0.5,0)
  const columnG=new THREE.CylinderGeometry(0.5,0.5,1,10)
  const wireG=new THREE.CylinderGeometry(.5,.5,1,5,1,true)
  const coneG=new THREE.ConeGeometry(0.5,1,9,1,false,0.21)
  const diskG=new THREE.CylinderGeometry(0.5,0.5,1,40)
  const tiaraG=new THREE.TorusGeometry(.4,.1,5,18)
  const peakG=new THREE.ConeGeometry(1/Math.sqrt(2),1,4,1,false,PI/4)
  const starPath=new THREE.Shape()
  for(let i=0;i<10;i++){
    const t=i*PI/5,r=i%2===0?.5:.216
    const a=Math.sin(t)*r,b=Math.cos(t)*r
    if(i===0)starPath.moveTo(a,b);else starPath.lineTo(a,b)
  }
  starPath.closePath()
  const starG=new THREE.ExtrudeGeometry(starPath,{depth:.10,bevelSegments:1,bevelThickness:.025,bevelSize:.016})
  const glowPositions:number[]=[],sizes:number[]=[],glowColors:number[]=[]
  const blocks:Block[]=[]
  let frame=new THREE.Matrix4()
  const batches = new Map<string,Batch>()
  const at=(x:number,z:number,angle:number,fn:()=>void) => {
    const save=frame
    frame=frame.clone().multiply(new THREE.Matrix4().makeRotationY(angle).setPosition(x,0,z))
    fn()
    frame=save
  }
  function block(x:number,z:number,width:number,depth=0) {
    const pos=V(x,0,z).applyMatrix4(frame)
    blocks.push({x:pos.x,z:pos.z,cos:frame.elements[0],sin:frame.elements[8],a:width,b:depth})
    wash(pos.x,pos.z,width*.8+.7,(depth||width)*.8+.7,'#343368bd',Math.atan2(frame.elements[8],frame.elements[0]))
  }
  function glow(x:number,y:number,z:number,s:number,col=0xffb33d) {
    const p=V(x,y,z).applyMatrix4(frame)
    glowPositions.push(p.x,p.y,p.z)
    sizes.push(s)
    const color=new THREE.Color(col)
    glowColors.push(color.r,color.g,color.b)
  }
  function pool(x:number,z:number,r:number,strength='99') {
    const p=V(x,0,z).applyMatrix4(frame)
    wash(p.x,p.z,r,r,'#ffc36a'+strength)
  }
  const scale=V(),rot=new THREE.Quaternion(),move=V(),euler=new THREE.Euler()
  function place(geo:THREE.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,col:number,mat:THREE.Material,rx=0,ry=0,rz=0,q?:THREE.Quaternion) {
    const key=geo.id+':'+mat.id
    let batch=batches.get(key)
    if(!batch){
      batch={geo,mat,matrices:[],colors:[]}
      batches.set(key,batch)
    }
    const matrix=new THREE.Matrix4().compose(move.set(x,y,z),q||rot.setFromEuler(euler.set(rx,ry,rz,'YXZ')),scale.set(w,h,d))
    batch.matrices.push(matrix.premultiply(frame))
    batch.colors.push(new THREE.Color(col))
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,col:number,rz=0,mat:THREE.Material=solid) => place(boxG,x,y,z,w,h,d,col,mat,0,0,rz)
  const sphere=(x:number,y:number,z:number,w:number,h:number,d:number,col:number,mat:THREE.Material=solid) => place(ballG,x,y,z,w,h,d,col,mat)
  const pebble=(x:number,y:number,z:number,w:number,col:number,mat:THREE.Material=solid) => place(pebbleG,x,y,z,w,w,w,col,mat)
  const post=(x:number,y:number,z:number,w:number,h:number,col:number) => place(columnG,x,y,z,w,h,w,col,solid)
  function rod(a:THREE.Vector3,b:THREE.Vector3,w:number,col:number,mat:THREE.Material=solid) {
    const centre=a.clone().lerp(b,.5),delta=b.clone().sub(a),len=delta.length()
    if(len<.001)return
    const q = new THREE.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize())
    place(w<.1?wireG:columnG,centre.x,centre.y,centre.z,w,len+.004,w,col,mat,0,0,0,q)
  }
  function garland(a:THREE.Vector3,b:THREE.Vector3,sag:number,count:number,size=.102) {
    let prev=a
    for(let i=1;i<=count;i++){
      const t=i/count
      const p=a.clone().lerp(b,t)
      p.y-=sag*4*t*(1-t)
      rod(prev,p,.028,iron)
      const col=pick([0xffedad,0xffeba9,0xffca78,0xffeac8])
      pebble(p.x,p.y-size*.4,p.z,size,col,bulb)
      glow(p.x,p.y-size*.4,p.z,size*5.6)
      prev=p
    }
  }
  function bow(x:number,y:number,z:number,s:number) {
    for(const side of [-1,1]){
      place(ballG,x+side*s*.28,y,z,.57*s,.39*s,.34*s,red,solid,0,0,side*.19)
      box(x+.14*side*s,y-.35*s,z-.04*s,s*.18,s*.64,s*.058,red,side*.3)
    }
    sphere(x,y,z+s*.12,s*.31,s*.32,s*.3,0xdc2339)
  }
  function wreath(x:number,y:number,z:number,s:number) {
    place(tiaraG,x,y,z,s,s,s,pine,solid)
    for(let j=0;j<12;j++){
      const t=TAU*j/12
      pebble(x+s*.4*Math.cos(t),y+s*.4*Math.sin(t),z+s*.08,s*.108,j%2?red:light,j%2?solid:lit)
    }
    bow(x,y+s*.39,z+s*.11,s*.44)
  }
  function gift(x:number,z:number,size:number,col:number) {
    const ribbon=col===red?0xffcf70:red
    box(x,size*.43,z,size,size*.86,size,col)
    box(x,size*.79,z,size*1.07,size*.19,size*1.07,col)
    box(x,size*.45,z,size*.18,size*.91,size*1.08,ribbon)
    box(x,size*.45,z,size*1.08,size*.91,size*.18,ribbon)
    for(const side of [-1,1])place(ballG,x+side*size*.1,size*.95,z,size*.28,size*.13,size*.11,ribbon,solid,0,0,side*.42)
  }
  function lantern(x:number,z:number,height=3.2) {
    const h=height
    block(x,z,.28)
    post(x,h*.47,z,.112,h*.94,iron)
    post(x,.17,z,.34,.34,iron)
    post(x,h-.36,z,.49,.10,iron)
    post(x,h-.45,z,.21,.17,brass)
    box(x,h-.06,z,.36,.55,.36,light,0,lit)
    for(const side of [-1,1])for(const edge of [-1,1])box(x+side*.183,h-.06,z+edge*.183,.036,.56,.036,iron)
    place(peakG,x,h+.37,z,.71,.32,.71,iron,solid)
    sphere(x,h+.49,z,.57,.19,.57,snow)
    pebble(x,h+.61,z,.144,brass)
    glow(x,h,z,2.75)
    pool(x,z,4.1,'c5')
    bow(x,h-.6,z+.109,.35)
  }

  // Fluted layers with snow clinging to the outer branches of the big tree.
  function tree() {
    const x=-5,z=-6
    block(x,z,3.03)
    wash(x,z,5.8,5.8,'#ffae548f')
    post(x,.82,z,.72,1.64,timber)
    const positions:number[]=[],indices:number[]=[],colors:number[]=[]
    const layer=(r:number,y:number,h:number,n:number) => {
      const ring=48,base=positions.length/3
      const radii=[.025,.32,.55,.83,1.015,.96,.24]
      const levels=[1,.59,.33,.132,.036,-.04,.02]
      const shades=[0x316651,0x287154,0x23694a,0x16513d,snow,0x96adcb,0x0a352e]
      for(let j=0;j<radii.length;j++)for(let i=0;i<=ring;i++){
        const t=i*TAU/ring+n*.57
        const ripple=Math.sin(i*PI*.5)*.038+Math.sin(t*6+.7)*.029
        const radius=r*radii[j]*(1+ripple)
        const dy=ripple*r*.85 + Math.cos(t*7.5+n)*.002
        positions.push(x+Math.sin(t)*radius,y+h*levels[j]+dy,z+Math.cos(t)*radius)
        const shade=new THREE.Color(shades[j])
        colors.push(shade.r,shade.g,shade.b)
        if(j>0&&i>0){
          const a=base+(j-1)*(ring+1)+i-1,b=a+ring+1
          indices.push(a,b,a+1,a+1,b,b+1)
        }
      }
    }
    const tiers=[[3.12,1.02,3.94],[2.65,2.31,3.76],[2.09,3.65,3.18],[1.58,4.94,2.87],[1.1,6.1,2.15]]
    tiers.forEach(([r,y,h],n)=>{
      layer(r,y,h,n)
      let prev
      const count=12+Math.floor(r*14)
      for(let i=0;i<=count;i++) {
        const t=TAU*i/count
        const dy=.167+.091*Math.cos(t*5+n)
        const radius=r*(1.07-dy*1.64)
        const p=V(x+Math.sin(t)*radius,y+h*dy,z+Math.cos(t)*radius)
        if(prev)rod(prev,p,.033,brass)
        if(i!==count){
          pebble(p.x,p.y,p.z,.13,light,bulb)
          glow(p.x,p.y,p.z,.78)
        }
        prev=p
      }
      const ornaments=Math.round(r*6)
      for(let i=0;i<ornaments;i++){
        const t=(i+.49)*TAU/ornaments+n
        const high=i%2===0 && n<4
        const dy=high?1.07:.25
        const radius=high?r*(.968-dy/h*1.41)+.18:r*.96
        const bx=x+Math.sin(t)*radius,bz=z+Math.cos(t)*radius
        const size=.24+rng()*.147
        sphere(bx,y+dy,bz,size,size,size,pick([red,red,0xec3347,0xf2ad40,brass,0x98c8ed,0xf3d66c]))
        post(bx,y+dy+.5*size,bz,.077,.078,brass)
        pebble(bx-size*.22,y+dy+size*.21,bz+.38*size,.048,0xfff3cc,lit)
      }
    })
    const treeGeo=new THREE.BufferGeometry()
    treeGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    treeGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    treeGeo.setIndex(indices)
    treeGeo.computeVertexNormals()
    group.add(new THREE.Mesh(treeGeo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})))
    bow(x,5.79,z+1.1,1.34)
    place(starG,x,8.44,z,1.55,1.55,1.45,0xffc04b,lit,0,.19)
    place(starG,x+.02,8.44,z+.173,1.18,1.18,.46,0xffffd7,lit,0,.19)
    glow(x,8.44,z+.3,5,0xffb034)
    for(let i=0;i<15;i++) {
      const a=TAU*(i+.12)/15,r=2.67+rng()*.41
      gift(x+Math.sin(a)*r,z+Math.cos(a)*r,.44+rng()*.46,pick([red,0xffd794,0xf89939,0x34826c]))
    }
  }
  tree()
  const hands:{group:THREE.Group,seconds:number}[]=[]
  const handMaterial=new THREE.MeshBasicMaterial({color:0x472331})
  function dial(x:number,y:number,z:number,angle:number) {
    at(x,z,angle,()=>{
      place(diskG,0,y,0,3.32,.26,3.32,timber,solid,PI/2)
      place(diskG,0,y,.14,3.11,.075,3.11,brass,solid,PI/2)
      place(diskG,0,y,.19,2.94,.046,2.94,0xffe391,lit,PI/2)
      for(let i=0;i<60;i++){
        const t=-TAU*i/60
        const tick=i%5===0
        box(-Math.sin(t)*1.326,y+Math.cos(t)*1.326,.22,tick?.068:.028,tick?.21:.072,.028,0x8d4928,t,lit)
      }
      for(let i=0;i<2;i++){
        const parent=new THREE.Group()
        parent.applyMatrix4(frame)
        parent.rotation.reorder('YXZ')
        parent.position.y=y
        const length=i?1.17:.84
        const hand=new THREE.Mesh(boxG,handMaterial)
        hand.scale.set(i?.066:.107,length+.16,.058)
        hand.position.set(0,length*.5-.08,.251+i*.04)
        parent.add(hand)
        hands.push({group:parent,seconds:i?3600:43200})
        group.add(parent)
      }
      sphere(0,y,.332,.18,.18,.13,timber)
      glow(0,y,.38,6.5,0xffbd50)
    })
  }
  function tower() {
    const x=7,z=-10
    block(x,z,4.12,4.12)
    box(x,3.94,z,4,7.88,4,0xa54636)
    for(const y of [.22,3.91,7.98]){
      box(x,y,z,4.44,.33,4.44,0xe2ad87)
      box(x,y+.19,z,4.56,.12,4.56,snow)
    }
    for(const s of [-1,1])for(const t of [-1,1]){
      const a=x+1.95*s,b=z+1.95*t
      box(a,3.94,b,.26,7.88,.26,0xdeb386)
      for(let i=0;i<14;i++)box(a,.46+i*.54,b,.316,.24,.31,0xf6d2ae)
      post(a,8.38,b,.65,.9,timber)
      place(coneG,a,9.36,b,.95,1.65,.95,snow,solid)
      pebble(a,10.18,b,.19,brass)
    }
    for(let i=0;i<4;i++){
      const t=i*PI/2
      dial(x+2*Math.sin(t),6.075,z+2*Math.cos(t),t)
      at(x,z,t,()=>{
        for(const w of [-1,1]){
          box(1.4*w,1.46,2.035,.39,1.62,.09,timber)
          box(1.4*w,1.46,2.1,.276,1.48,.063,honey,0,lit)
          box(1.4*w,1.46,2.15,.327,.058,.052,timber)
        }
        box(0,.92,2.03,1.75,1.84,.16,timber)
        place(diskG,0,1.81,2.03,1.75,.16,1.75,timber,solid,PI/2)
        box(0,.92,2.12,1.4,1.84,.12,oak)
        place(diskG,0,1.81,2.125,1.385,.136,1.385,honey,lit,PI/2)
        box(0,.8,2.235,1.4,1.6,.095,oak)
        box(0,1.2,2.301,.075,2.4,.082,timber)
        box(0,1.61,2.31,1.46,.115,.088,timber)
        box(0,2.02,2.26,1.35,.073,.044,timber)
        for(const side of [-1,1])pebble(.16*side,1,2.311,.118,brass)
        wreath(0,3.25,2.17,1.06)
        glow(0,1.96,2.42,2.99)
        pool(0,2.68,3,'b2')
        garland(V(-2,3.8,2.27),V(2,3.8,2.27),.74,13)
      })
    }
    place(peakG,x,9.61,z,4.93,3.09,4.93,0x613652,solid)
    place(peakG,x,9.9,z,5,3.18,5,snow,solid)
    post(x,11.51,z,.085,.83,brass)
    sphere(x,11.9,z,.4,.4,.4,brass)
    glow(x,11.97,z,.98)
  }
  tower()

  function spruce(x:number,z:number,h:number,collide=true) {
    if(collide)block(x,z,h*.23)
    post(x,h*.174,z,h*.066,h*.348,timber)
    const leaf=pick([0x134536,0x1e5a53,0x1b5143,0x17434c])
    const count=collide?3:2
    for(let i=0;i<count;i++){
      const s=i/(count-1),w=h*(.53-.242*s),cy=h*(.39+.39*s)
      place(coneG,x,cy,z,w,h*.47,w,leaf,solid)
      place(coneG,x,cy+h*.057,z,w*.953,h*.442,w*.953,snow,solid)
    }
  }

  function windowBox(x:number,y:number,z:number,w:number,h:number) {
    box(x,y,z,w+.16,h+.13,.13,timber)
    box(x,y,z+.072,w,h,.046,pick([0xffcc79,0xffe7a5,0xffd76c,0xffbb68]),0,bulb)
    box(x,y,z+.113,.063,h,.046,timber)
    box(x,y+.04,z+.114,w,.06,.048,timber)
    box(x,y-h*.5-.08,z+.077,w+.36,.137,.36,timber)
    box(x,y-h*.5+.013,z+.11,w+.385,.078,.33,snow)
    glow(x,y,z+.169,w*2.55)
  }
  function awning(w:number,y:number,z:number,col:number) {
    const stripes=11
    const width=w/stripes
    for(let i=0;i<stripes;i++){
      const x=(i-5)*width
      const color=i%2?0xffe4ba:col
      place(boxG,x,y,z+.53,width+.004,.108,1.27,color,solid,.43)
      box(x,y-.36,z+1.09,width,.218,.077,color)
      place(columnG,x,y-.46,z+1.09,width,.08,width,color,solid,PI/2)
    }
    box(0,y+.31,z+.08,w+.07,.14,.26,snow)
  }
  function cottage(x:number,z:number,t:number,w:number,h:number,col:number,shop=false) {
    at(x,z,t,()=>{
      const zh=2.32,dx=w*.5,rise=w*.42
      block(0,0,w,zh*2)
      box(0,h*.5,0,w,h,zh*2,col)
      box(0,.226,0,w+.115,.45,zh*2+.14,0x8b6062)
      box(0,h-.13,0,w+.19,.24,zh*2+.19,timber)
      const ang=Math.atan2(rise,dx)
      const l=Math.hypot(rise,dx)+.56
      for(const side of [-1,1]){
        box(dx*side*.5,h+rise*.5,0,l,.37,zh*2+1,timber,-ang*side)
        box(dx*side*.5,h+rise*.5+.24,0,l+.14,.26,zh*2+1.13,snow,-ang*side)
        for(const edge of [-1,1])box(side*(dx-.075),h*.5,edge*(zh-.05),.237,h,.266,timber)
        at(dx*side,0,PI*side/2,()=>{
          windowBox(0,1.61,0,1.24,1.31)
          pool(0,.96,2.81)
        })
      }
      // A gable spans the full depth under both pitched roof halves.
      place(newGable,0,h,0,w,rise,zh*2,col,solid)
      box(0,h+rise*.345,zh+.035,.176,rise*.78,.129,timber)
      windowBox(0,h+rise*.334,zh+.145,.705,.77)
      for(const s of [-1,1])windowBox(s*w*.305,1.57,zh+.032,w*.224,1.44)
      box(0,1.23,zh+.027,1.24,2.46,.215,timber)
      box(0,1.158,zh+.16,1.001,2.316,.09,pick([0x0a5153,0xbb2f33,0x834036]))
      box(0,1.78,zh+.221,.661,.535,.112,honey,0,bulb)
      sphere(.318,1,zh+.239,.129,.129,.148,brass)
      if(shop)awning(w+.09,2.92,zh+.16,red)
      else wreath(0,2.53,zh+.241,.708)
      if(h>4.83)for(const side of [-1,1])windowBox(w*.26*side,3.76,zh+.035,1.18,1.31)
      garland(V(-dx,h-.225,zh+.53),V(dx,h-.225,zh+.53),.64,13)
      for(let j=0;j<3;j++){
        const s=j===0?1:-1
        const px=s*(dx+.39),pz=j===2?-1.44:1.71
        sphere(px,.081,pz,.88+rng(),.53+rng()*.48,1.66,snow)
      }
      box(-w*.274,h+rise*.795,-.56,.701,rise*.882,.733,0xb0563e)
      box(-w*.274,h+rise*1.216,-.56,.869,.211,.897,timber)
      box(-w*.274,h+rise*1.216+.159,-.56,.883,.136,.911,snow)
      pool(0,3.18,4.1,'cc')
    })
  }
  const newGable = new THREE.BufferGeometry()
  newGable.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,0,.5, .5,0,.5, 0,1,.5, .5,0,-.5, -.5,0,-.5, 0,1,-.5
  ],3))
  newGable.computeVertexNormals()
  const houseColors=[0xecba80,0xc25846,0x603647,0xd68a5e,0x4c8078,0x894b50]
  // A loose outer ring, with forest and mountains showing between the homes.
  for(const [x,z,t] of [
    [-27,-32,0],[-10.5,-32.4,0],[10.5,-32.4,0],[27,-32,0],
    [-24,32.6,PI],[-8.4,33,PI],[8.4,33,PI],[24,32.6,PI],
    [-32.4,-5,PI/2],[-32.6,8,PI/2],[32.4,-5,-PI/2],[32.6,5.4,-PI/2]
  ])cottage(x,z,t,5.55+rng(),3.75+rng()*1.7,pick(houseColors))
  for(const side of [-1,1]){
    cottage(side*17,2.3,-side*1.15,6.55,4.66,side<0?0xc35b37:0xc99467,true)
    cottage(side*9.9,21.8,-side*2.37,6.2,4.8,side<0?0xb97958:0xb54144)
  }
  cottage(-.48,-21.4,.03,6.03,4.61,0xc06646,true)

  // Try to preserve a long sight line up to the clock when approaching from the south.
  for(const side of [-1,1]) {
    lantern(10.9*side,3.7,3.57)
    lantern(4.5*side,19.4)
    lantern(4.6*side,24.2,3.34)
    lantern(4.4*side,-16.2)
    lantern(14.6*side,-9.6)
    const poles=[[5.1,17.2,5.58],[11.5,.6,5.18],[12.3,-9.2,5]]
    for(const [x,z,h] of poles){
      block(x*side,z,.102)
      post(x*side,h*.5,z,.124,h,timber)
      sphere(x*side,h,z,.27,.23,.27,brass)
    }
    garland(V(5.1*side,5.57,17.2),V(11.5*side,5.17,.6),1.3,20,.154)
    garland(V(11.5*side,5.17,.6),V(12.3*side,4.99,-9.2),.91,14,.14)
    for(const [x,z] of [[23.7,3.4],[25,-7.4],[11.4,-16.4],[18.6,24.6],[29.4,23.6],[6.2,-26],[28.6,-25.4],[33,-17],[32.4,15],[17.6,-32],[16.4,33.6],[33,30]]){
      spruce(side*x,z,rng()*2.1+3.72)
    }
  }
  // The guest book. src/board.ts draws it, because its notes change.
  at(board.x,board.z,board.a,()=>{block(0,0,board.width+.2,.4);pool(0,1.3,2.7,'cc')})
  // The signpost to the games. src/games/signpost.ts draws it.
  at(guide.x,guide.z,0,()=>{block(0,0,.2);pool(0,1,2.6,'aa')})
  // The ranking beside each game. src/games/rankBoards.ts draws them.
  for(const b of rankBoards)at(b.x,b.z,b.a,()=>{block(0,0,b.width+.2,.4);pool(0,1.2,2.3,'aa')})
  // Snow-dusted fence runs leave a gap facing the entrance of each activity.
  function fence(x:number,z:number,yaw:number,length:number) {
    at(x,z,yaw,()=>{
      block(0,0,length,.175)
      const spans=Math.ceil(length/2)
      for(let i=0;i<=spans;i++){
        const a=length*(i/spans-.5)
        box(a,.53,0,.192,1.06,.192,oak)
        sphere(a,1.097,0,.4,.25,.391,snow)
      }
      for(const y of [.33,.84])box(0,y,0,length,.14,.112,timber)
      box(0,.922,0,length,.061,.125,snow)
    })
  }
  at(-20,-19,0,()=>{
    // A painted frost pattern and elliptical scratches on the skating pond.
    block(0,-6.46,.32)
    place(diskG,0,-.02,0,12.9,.057,12.9,0x74bde0,solid)
    for(let i=0;i<10;i++){
      const a=i*TAU/10
      if(i<3||i===9)continue
      fence(6.44*Math.sin(a),6.44*Math.cos(a),a,3.93)
    }
    for(let i=0;i<5;i++){
      const a=1.65+i*.92
      lantern(6.94*Math.sin(a),6.94*Math.cos(a),2.75)
    }
    for(let i=0;i<21;i++){
      const x=(rng()-.5)*8,z=(rng()-.5)*7
      const start=rng()*TAU,r=1+rng()
      for(let j=0;j<9;j++){
        const t=start+j*.124
        rod(V(x+r*Math.cos(t),.011,z+r*Math.sin(t)), V(x+r*Math.cos(t+.124),.011,z+r*Math.sin(t+.124)),.016,0x9bd8f5,lit)
      }
    }
  })
  function marketBooth(x:number,z:number,angle:number,col:number) {
    at(x,z,angle,()=>{
      block(0,0,3.85,2.26)
      box(0,.53,.55,3.88,1.12,1.22,oak)
      box(0,1.12,.602,4.17,.145,1.26,timber)
      box(0,1.31,-1.07,3.95,2.62,.091,col)
      for(const s of [-1,1])box(s*1.88,1.3,.89,.14,2.6,.14,timber)
      box(0,2.76,0,4.38,.18,2.52,oak)
      box(0,2.92,0,4.42,.17,2.54,snow)
      awning(4.37,2.615,.595,col)
      for(let i=0;i<6;i++){
        const x=i*.512-1.27
        if(i%2) {
          post(x,1.33,.69,.243,.28,pick([red,0x56bdb7,0x8e5b42]))
          sphere(x,1.49,.69,.25,.154,.25,0xffe6cb)
        }else sphere(x,1.299,.72,.412,.238,.39,0xed9632)
      }
      garland(V(-1.82,2.48,.84),V(1.82,2.48,.84),.365,9)
      wreath(0,1.92,-.95,.84)
      pool(0,1.29,3.89,'cf')
    })
  }
  marketBooth(-20,8.76,0,red)
  marketBooth(-25.62,14.28,PI/2,0x177264)
  marketBooth(-21.67,19.73,PI,red)
  marketBooth(-15.84,17.51,-PI*.61,pine)
  garland(V(-25,3.03,12.61),V(-16.46,3.08,15.53),.5,14)
  lantern(-16.31,10.2)
  lantern(-24.29,18.1)
  at(20,14,0,()=>{
    fence(0,7,0,12)
    fence(7,.5,PI/2,13)
    fence(3.16,-6,0,7.1)
    fence(-6,4.61,PI/2,4.9)
    at(-6,-1.33,PI/2,()=>{
      for(const s of [-1,1]){
        block(s*2.5,0,.23)
        box(s*2.5,1.63,0,.27,3.26,.27,oak)
        box(s*1.4,3.45,0,3.2,.198,.66,timber,-s*.28)
        box(s*1.4,3.616,0,3.23,.157,.696,snow,-s*.28)
      }
      wreath(0,3.4,.312,1.18)
      garland(V(-2.5,3,.198),V(2.5,3,.198),.45,14)
    })
    for(const s of [-1,1])lantern(s*5.22,5.72,2.67)
    spruce(4.9,-4.8,4)
  })
  at(20,-18,0,()=>{
    fence(0,-6.4,0,12)
    fence(6,-3,PI/2,6.2)
    fence(-6,-3,PI/2,6.2)
    lantern(-5.97,.34);lantern(5.97,.34)
    garland(V(-6,3,.35),V(-6,3.48,-6.48),.76,13)
    garland(V(6,3,.35),V(6,3.48,-6.48),.76,13)
    for(const s of [-1,1]){
      post(s*6,1.745,-6.48,.146,3.49,oak)
      sphere(s*6,3.53,-6.48,.311,.23,.311,snow)
    }
    block(0,-2.6,.62)
    for(let i=0;i<3;i++)rod(V(0,1.25,-2.6),V(.53*Math.cos(i*TAU/3),0,-2.6+.53*Math.sin(i*TAU/3)),.078,oak)
    rod(V(0,1.02,-2),V(0,1.85,-3.4),.335,brass)
    rod(V(0,1.53,-2.85),V(0,1.92,-3.52),.466,iron)
    rod(V(0,1.83,-3.38),V(0,1.94,-3.56),.533,brass)
    rod(V(0,1,-1.98),V(0,1.083,-2.11),.438,iron)
  })
  for(let i=0;i<146;i++){
    const side=i%4
    const x=(rng()-.5)*86,z=(i%2?1:-1)*(38+rng()*5)
    spruce(side<2?x:z,side<2?z:x,4+rng()*6,false)
  }
  for(let i=0;i<32;i++){
    const a=i*TAU/32
    const x=Math.sin(a)*65,z=Math.cos(a)*65,h=10+rng()*12
    place(coneG,x,h*.5-3,z,34,h,34,0x3f568e,solid)
    place(coneG,x,h*.805-2.75,z,14,h*.43,14,snow,solid)
  }
  // The route is a continuous scarlet thread. Draw compressed footprints alongside.
  function thread(points:number[][]) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x,z])=>V(x,.018,z)))
    const length=curve.getLength()
    const tube=new THREE.TubeGeometry(curve,Math.ceil(length*3),.054,6,false)
    group.add(new THREE.Mesh(tube,emissiveThread))
    const steps=Math.floor(length*1.6)
    for(let i=0;i<steps;i++){
      const p=curve.getPointAt(i/steps)
      const dir=curve.getTangentAt(i/steps)
      const offset=(i%2===0?.74:1.055)
      g.save();g.translate(p.x+offset*dir.z,p.z-offset*dir.x)
      g.rotate(Math.atan2(dir.x,-dir.z)+(rng()-.5)*.25)
      g.fillStyle='#6976b158';g.beginPath();g.ellipse(0,0,.084,.157,0,0,TAU);g.fill()
      g.restore()
    }
  }
  thread([[-16.88,-14.13],[-17.48,-12.14],[-18.94,-7.2],[-17.95,-3.88],[-13.06,-5.28],[-9.7,-4.25],[-7.43,-2.48],[-3.2,-2.25],[2.42,-4.44],[1.26,-1.39],[3.79,3.72],[3.31,7.22],[6.42,9.8],[7.96,12.79],[12.73,13.57],[17,12.81],[20,14]])
  thread([[-20,14],[-16,13.43],[-13,13.96],[-7,14.82],[-4,13.32],[.61,12.72],[3.31,7.22]])
  thread([[2.42,-4.44],[7.81,-3.36],[9.48,-3.91],[12.35,-5.16],[17.59,-3.9],[19.4,-10.55],[20,-17.7]])
  for(let i=0;i<32000;i++) {
    g.fillStyle=i%2?'#f6ffff52':'#7577cb32'
    const s=.023+rng()*.064
    g.fillRect(rng()*83-41,rng()*83-41,s,s)
  }

  for(const batch of batches.values()){
    const mesh=new THREE.InstancedMesh(batch.geo,batch.mat,batch.matrices.length)
    batch.matrices.forEach((mat,i)=>{
      mesh.setMatrixAt(i,mat)
      mesh.setColorAt(i,batch.colors[i])
    })
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  batches.clear()

  const timeUniform={value:0}
  const screenHeight={value:900}
  const vitality={value:1}
  const sparkle=new THREE.BufferGeometry()
  sparkle.setAttribute('position',new THREE.Float32BufferAttribute(glowPositions,3))
  sparkle.setAttribute('radius',new THREE.Float32BufferAttribute(sizes,1))
  sparkle.setAttribute('tint',new THREE.Float32BufferAttribute(glowColors,3))
  const haloMat=new THREE.ShaderMaterial({
    uniforms:{time:timeUniform,heightPx:screenHeight,power:vitality},
    vertexShader:`
      uniform float time,heightPx;
      attribute float radius;
      attribute vec3 tint;
      varying vec3 vGlow;
      void main(){
        vec4 p = modelViewMatrix*vec4(position,1.0);
        p.z += .086;
        gl_Position=projectionMatrix*p;
        float s=radius*heightPx*projectionMatrix[1][1]*.5/max(.1,-p.z);
        gl_PointSize=clamp(s,1.,220.);
        float flicker=.86+.14*sin(position.x*7.71+position.y*15.1+time*2.9);
        vGlow=tint*flicker*(1.-smoothstep(30.,62.,-p.z))*smoothstep(.42,1.5,-p.z);
      }
    `,
    fragmentShader:`
      uniform float power;
      varying vec3 vGlow;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        float alpha=pow(max(0.,1.-r),3.)*.61;
        gl_FragColor=vec4(vGlow,alpha*power);
      }
    `,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
  })
  const halos=new THREE.Points(sparkle,haloMat)
  halos.renderOrder=2
  const viewport=new THREE.Vector2()
  halos.onBeforeRender=(renderer)=>{ screenHeight.value=renderer.getDrawingBufferSize(viewport).y }
  group.add(halos)
  const skyMat=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying float elevation;
      void main(){
        elevation=normalize(position).y;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }
    `,
    fragmentShader:`
      varying float elevation;
      void main(){
        float y=clamp(elevation,0.,1.);
        vec3 c=mix(vec3(.318,.349,.63),vec3(.048,.090,.276),smoothstep(-.13,.29,y));
        c=mix(c,vec3(.016,.018,.103),smoothstep(.18,.84,y));
        gl_FragColor=vec4(c,1.);
      }
    `
  })
  const sky=new THREE.Mesh(new THREE.SphereGeometry(90,32,24),skyMat)
  sky.renderOrder=-10
  sky.frustumCulled=false
  group.add(sky)
  function dust(isSnow:boolean,count:number) {
    const geo=new THREE.BufferGeometry()
    const p:number[]=[],extra:number[]=[]
    for(let i=0;i<count;i++){
      const t=TAU*rng(),e=rng()*1.5
      if(isSnow)p.push(rng()*84-42,rng()*19,rng()*84-42)
      else p.push(Math.cos(t)*Math.cos(e),Math.sin(e),Math.sin(t)*Math.cos(e))
      extra.push(rng())
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    geo.setAttribute('aSeed',new THREE.Float32BufferAttribute(extra,1))
    const m=new THREE.ShaderMaterial({
      uniforms:{time:timeUniform,heightPx:screenHeight},
      vertexShader:`
        uniform float time,heightPx;
        varying float intensity;
        attribute float aSeed;
        void main(){
          float t=time;
          ${isSnow?`
          vec3 pos=position;
          pos.x+=sin(t*.68+aSeed*42.)*.66;
          pos.y=mod(pos.y-t*(.52+.61*aSeed),19.);
          pos.z+=cos(t*.88+aSeed*53.)*.74;
          vec4 p=modelViewMatrix*vec4(pos,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp((.021+aSeed*.036)*heightPx/max(-p.z,.1),1.,6.);
          intensity=smoothstep(.48,2.17,-p.z)*(1.-smoothstep(10.,34.,-p.z))*(.47+.38*aSeed);
          `:`
          vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position=vec4(q.xy,q.w*.99997,q.w);
          gl_PointSize=clamp((1.2+pow(aSeed,5.)*3.85)*heightPx/890.,1.,8.);
          intensity=.64+.35*sin(31.*aSeed+2.*t);
          `}
        }
      `,
      fragmentShader:`
        varying float intensity;
        void main(){
          vec2 local=gl_PointCoord*2.-1.;
          float a=1.-smoothstep(.22,1.,length(local));
          gl_FragColor=vec4(.93,.969,1.,intensity*a);
        }
      `,transparent:true,depthWrite:false,toneMapped:false
    })
    const field = new THREE.Points(geo,m)
    field.frustumCulled=false
    field.renderOrder=isSnow?3:1
    group.add(field)
  }
  dust(false,2100);dust(true,2800)
  const update=(time:number, now:number, _dt:number) => {
    timeUniform.value=time
    const t=(now/1000+9*3600)%43200
    for(const hand of hands){
      const angle=-TAU*(t%hand.seconds)/hand.seconds
      hand.group.rotation.z=angle
    }
    const offset=(now-MIDNIGHT)/1000
    const dim=Math.max(0,Math.min(1,offset+11,1-offset*.8))
    const flash=offset>=0&&offset<26 ? Math.pow(.5+.5*Math.sin(offset*4.2),6)*.34
      // Each of the last five numbers lights the square, a little brighter every time.
      :offset>=-5&&offset<0 ? Math.exp(-(offset-Math.floor(offset))*5)*(.2+.05*(5+Math.floor(offset))):0
    const pulse=.5+.5*Math.sin(time*4.6)
    ambient.intensity=2.04-.48*dim+flash
    bulb.color.setScalar(1-.69*dim)
    vitality.value=1-.48*dim
    starLight.intensity=19+1.7*Math.sin(time*1.91)+flash*40
    emissiveThread.color.setRGB(.55+dim*.45,.011+dim*.097*pulse,.038+.12*dim*pulse)
  }
  update(0,Date.now(),0)
  return {
    update,
    blocked(x:number,z:number) {
      if(Math.abs(x)>35.85||Math.abs(z)>35.85)return true
      for(const b of blocks){
        const dx=x-b.x,dz=z-b.z
        if(b.b===0){
          if(dx*dx+dz*dz<(b.a+.34)**2)return true
        }else if(Math.abs(dx*b.cos-dz*b.sin)<b.a*.5+.34 && Math.abs(dx*b.sin+dz*b.cos)<b.b*.5+.34)return true
      }
      return false
    },
    // Only things large enough to hide the walker may pull the camera in, not posts or fences.
    hides(x:number,z:number) {
      if(Math.abs(x)>37.4||Math.abs(z)>37.4)return true
      for(const b of blocks){
        const dx=x-b.x,dz=z-b.z
        if(b.b===0){
          if(b.a>.7&&dx*dx+dz*dz<(b.a+.34)**2)return true
        }else if(b.b>1&&Math.abs(dx*b.cos-dz*b.sin)<b.a*.5+.34 && Math.abs(dx*b.sin+dz*b.cos)<b.b*.5+.34)return true
      }
      return false
    },
    dispose(){
      scene.remove(group)
      scene.background=oldBackground
      scene.fog=oldFog
      const geometries=new Set<THREE.BufferGeometry>()
      const materials=new Set<THREE.Material>()
      group.traverse(node=>{
        if(node instanceof THREE.InstancedMesh)node.dispose()
        if(node instanceof THREE.Mesh || node instanceof THREE.Points){
          geometries.add(node.geometry)
          for(const material of Array.isArray(node.material)? node.material:[node.material])materials.add(material)
        }
      })
      geometries.forEach(item=>item.dispose())
      materials.forEach(item=>item.dispose())
      groundMap.dispose()
      group.clear()
    }
  }
}

