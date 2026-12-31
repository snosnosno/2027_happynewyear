import {spots,type GameId} from './spots'
// The signpost beside the arrival point, one arm for each game.
export const guide={x:-2.9,z:3.9}
// Where the street to each game leaves the square. An arm points along its
// street, not through the houses. The clock game stands in the square itself.
const streets:Partial<Record<GameId,[number,number]>>={
 curling:[-12.5,-4.7],sled:[12.5,-4.9],buns:[-13,14.1],hop:[13.4,12.8]
}
const order:GameId[]=['clock','curling','sled','buns','hop']
const colors:Record<GameId,string>={clock:'#d73140',curling:'#2f7fc4',sled:'#7a55b8',buns:'#c26a1e',hop:'#2f8a5b'}
/** From top to bottom. dx and dz lead from the post towards the game. */
export const arms=order.map(id=>{
 const spot=spots.find(s=>s.id===id)!,[x,z]=streets[id]??[spot.x,spot.z]
 return {id,name:spot.name,place:streets[id]?spot.place:'바로 옆',color:colors[id],dx:x-guide.x,dz:z-guide.z}
})
