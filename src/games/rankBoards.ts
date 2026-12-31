import type * as T from 'three'
import type {VillageLink} from '../link'
import {woodenBoard} from '../board'
import {rankBoards,units,type Rankings} from './ranking'
import {spots} from './spots'
const badges=['#ffc83d','#cfd6e4','#dc9a63']
// One notice board beside each game with its five best visitors.
export function createRankBoards(scene:T.Scene,net:VillageLink){
 const boards=rankBoards.map(spot=>{
   const name=spots.find(s=>s.id===spot.id)!.name
   const wood=woodenBoard(scene,spot,(c,W,H,ranks:Rankings|null)=>{
     c.fillStyle='#d73140';c.beginPath();c.roundRect(24,14,W-48,92,46);c.fill()
     c.fillStyle='#fffaef';c.font='56px Jua, sans-serif';c.fillText('🏆 '+name,W/2,63,W-110)
     const top=ranks?.[spot.id].top.slice(0,5)??[]
     if(!top.length){
       c.font='50px Jua, sans-serif';c.fillText(ranks?'첫 기록의 주인공이':'순위를 불러오고',W/2,H/2+20);c.fillText(ranks?'되어 보세요!':'있어요',W/2,H/2+88)
     }
     top.forEach(([who,score],i)=>{
       const y=164+i*92
       c.fillStyle='#fffaef';c.beginPath();c.roundRect(24,y-39,W-48,78,20);c.fill()
       c.fillStyle=badges[i]??'#efe3cd';c.beginPath();c.arc(72,y,30,0,7);c.fill()
       c.fillStyle='#212d48';c.font='42px Jua, sans-serif';c.fillText(String(i+1),72,y+2)
       const points=score+units[spot.id]
       c.textAlign='right';c.fillStyle='#b3202f';c.fillText(points,W-46,y+2)
       const room=W-46-c.measureText(points).width-24-118
       c.textAlign='left';c.fillStyle='#212d48';c.fillText(who,118,y+2,room);c.textAlign='center'
     })
   })
   return wood
 })
 return {
   update(camera:T.Camera){boards.forEach(b=>b.update(camera,net.position,net.ranks))},
   dispose(){boards.forEach(b=>b.dispose())}
 }
}
