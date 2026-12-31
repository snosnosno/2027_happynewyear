import type {GameId} from './spots.js'
// The village ranking. The server and the boards share these rules.
export const gameIds:GameId[]=['clock','curling','buns','sled','hop']
export const ranksShown=10,ranksKept=100
// Scores come from the visitor's browser. These are the highest that the rules
// allow, or well past any real run for the games without a fixed maximum.
export const ceilings:Record<GameId,number>={clock:1200,curling:84,buns:3000,sled:30000,hop:6000}
export const units:Record<GameId,string>={clock:'점',curling:'점',buns:'점',sled:'m',hop:'점'}
export const validGame=(v:unknown):v is GameId=>gameIds.includes(v as GameId)
export const validScore=(id:GameId,n:unknown):n is number=>Number.isSafeInteger(n)&&(n as number)>0&&(n as number)<=ceilings[id]
// A random secret that stays in this browser. The server stores only its hash.
export const validKey=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{32}$/.test(v)
/** The best visitors as [name, score], and the reader's own [rank, score] when they are listed. */
export type Ranking={top:[string,number][];me:[number,number]|null}
export type Rankings=Record<GameId,Ranking>
// Beside each game, turned towards its players and clear of the streets.
export const rankBoards:{id:GameId;x:number;z:number;a:number;width:number}[]=[
 {id:'clock',x:8.5,z:3.5,a:-1.05,width:2.7},
 {id:'curling',x:-23,z:-22.9,a:.62,width:2.7},
 {id:'buns',x:-23.4,z:10.1,a:.62,width:2.7},
 {id:'sled',x:16.6,z:-21.8,a:.7,width:2.7},
 {id:'hop',x:22.5,z:9.8,a:-.42,width:2.7}
]
