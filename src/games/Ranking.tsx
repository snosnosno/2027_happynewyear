import type {GameId} from './spots'
import {ranksShown,units,type Rankings} from './ranking'
export default function Ranking({id,ranks,failed}:{id:GameId;ranks:Rankings|null;failed:boolean}){
 const list=ranks?.[id]
 if(!list?.top.length)return <p className="ranking-empty" role="status">{list?'아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요!':failed?'순위를 불러오지 못했어요. 잠시 뒤 다시 보여 드릴게요.':'순위를 불러오고 있어요.'}</p>
 const {top,me}=list
 return <>
  <ol className="ranking">{top.map(([name,score],i)=><li key={i} className={me?.[0]===i+1?'mine':''}><b>{i+1}</b><bdi>{name}</bdi><span>{score}{units[id]}</span></li>)}
   {me&&me[0]>ranksShown&&<li className="mine"><b>{me[0]}</b><bdi>나</bdi><span>{me[1]}{units[id]}</span></li>}</ol>
 </>
}
