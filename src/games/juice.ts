import {dot} from './stage'
type Bit={x:number;y:number;vx:number;vy:number;life:number;color:string;r:number}
type Word={x:number;y:number;text:string;color:string;size:number;life:number}
/** Sparks, floating words and a short shake: the reactions every canvas game shares. */
export function createJuice(){
 let bits:Bit[]=[],words:Word[]=[],shake=0,hold=0
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 return {
   burst(x:number,y:number,color:string,n=12,power=130){
     for(let i=0;i<(calm?4:n);i++){
       const a=Math.random()*Math.PI*2,v=power*(.35+Math.random()*.65)
       bits.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-power*.3,life:.35+Math.random()*.3,color,r:1.6+Math.random()*2.4})
     }
   },
   say(x:number,y:number,text:string,color='#fff',size=20){words.push({x,y,text,color,size,life:.95});if(words.length>6)words.shift()},
   hit(force:number){
     if(!calm)shake=Math.max(shake,force)
     if(force>=7)hold=.07
     try{navigator.vibrate?.(Math.round(force*5))}catch{}
   },
   /** The time that passes in the game: a hard hit stops it for a blink. */
   time(dt:number){if(hold<=0)return dt;hold-=dt;return 0},
   /** Call first in a frame, inside save and restore, to move everything drawn after it. */
   shift(c:CanvasRenderingContext2D,dt:number){
     shake=Math.max(0,shake-dt*26)
     if(shake)c.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake)
   },
   draw(c:CanvasRenderingContext2D,dt:number,width:number){
     for(const b of bits){
       b.life-=dt;b.vy+=260*dt;b.x+=b.vx*dt;b.y+=b.vy*dt
       if(b.life>0)dot(c,b.x,b.y,b.r*Math.min(1,b.life*4),b.color)
     }
     bits=bits.filter(b=>b.life>0)
     c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
     for(const w of words){
       w.life-=dt;w.y-=30*dt
       if(w.life<=0)continue
       c.globalAlpha=Math.min(1,w.life*3)
       c.font=w.size*(w.life>.85?1.25-(w.life-.85)*2:1)+'px Jua'
       const half=c.measureText(w.text).width/2+4,x=Math.max(half,Math.min(width-half,w.x))
       c.strokeStyle='#17213fd9';c.lineWidth=4;c.strokeText(w.text,x,w.y)
       c.fillStyle=w.color;c.fillText(w.text,x,w.y)
     }
     c.globalAlpha=1;words=words.filter(w=>w.life>0)
   }
 }
}
export function star(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill='#ffb21f'){
 c.save();c.translate(x,y);c.fillStyle=fill;c.strokeStyle='#a45a0b';c.lineWidth=1.4;c.beginPath()
 for(let i=0;i<10;i++){const a=i*Math.PI/5,q=i%2?r*.46:r;c.lineTo(Math.sin(a)*q,-Math.cos(a)*q)}
 c.closePath();c.fill();c.stroke();c.restore()
}
