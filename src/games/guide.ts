import {spots,type GameId} from './spots'
// The signpost left of the guest book, at the edge of the south street, one arm
// for each game. It faces the square like the guest book, so most games lie behind its reader.
export const guide={x:-2,z:17,a:2.9}
// Where the street to each game leaves the square. An arm points along its
// street, not through the houses. The clock game is in the square itself.
const streets:Partial<Record<GameId,[number,number]>>={
 curling:[-12.5,-4.7],sled:[12.5,-4.9],buns:[-13,14.1],hop:[13.4,12.8]
}
const order:GameId[]=['clock','curling','sled','buns','hop']
const colors:Record<GameId,string>={clock:'#d73140',curling:'#2f7fc4',sled:'#7a55b8',buns:'#c26a1e',hop:'#2f8a5b'}
const cos=Math.cos(guide.a),sin=Math.sin(guide.a)
/** From top to bottom. dx and dz lead from the post towards the game, as its reader sees them: dx to the right, dz nearer. */
export const arms=order.map(id=>{
 const spot=spots.find(s=>s.id===id)!,[x,z]=streets[id]??[spot.x,spot.z],east=x-guide.x,south=z-guide.z
 return {id,name:spot.name,place:spot.place,color:colors[id],dx:east*cos-south*sin,dz:east*sin+south*cos}
})
