import {useEffect,useRef} from 'react'
/** Runs draw on every frame of a fixed-size drawing, whatever its size on screen. */
export function useStage(w:number,h:number,draw:(c:CanvasRenderingContext2D,dt:number)=>void){
 const canvas=useRef<HTMLCanvasElement>(null),latest=useRef(draw)
 latest.current=draw
 useEffect(()=>{
   const el=canvas.current!,scale=Math.min(2,devicePixelRatio||1)*1.25
   el.width=w*scale;el.height=h*scale
   const c=el.getContext('2d')!
   let frame=0,last=performance.now()
   const tick=(now:number)=>{
     frame=requestAnimationFrame(tick)
     const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now
     c.setTransform(scale,0,0,scale,0,0)
     latest.current(c,dt)
   }
   frame=requestAnimationFrame(tick)
   return ()=>cancelAnimationFrame(frame)
 },[])
 return canvas
}
export function useKeys(down:(code:string,repeat:boolean)=>boolean|void,up?:(code:string)=>void){
 const latest=useRef({down,up});latest.current={down,up}
 useEffect(()=>{
   const press=(e:KeyboardEvent)=>{
     if(e.ctrlKey||e.metaKey||e.altKey||(e.target as HTMLElement)?.closest?.('button'))return
     if(latest.current.down(e.code,e.repeat))e.preventDefault()
   }
   const lift=(e:KeyboardEvent)=>latest.current.up?.(e.code)
   window.addEventListener('keydown',press);window.addEventListener('keyup',lift)
   return ()=>{window.removeEventListener('keydown',press);window.removeEventListener('keyup',lift)}
 },[])
}
export function dot(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,ry=r){
 c.fillStyle=fill;c.beginPath();c.ellipse(x,y,r,ry,0,0,Math.PI*2);c.fill()
}
export function local(e:React.PointerEvent<HTMLElement>,w:number,h:number){
 const b=e.currentTarget.getBoundingClientRect()
 return {x:(e.clientX-b.left)*w/b.width,y:(e.clientY-b.top)*h/b.height}
}
