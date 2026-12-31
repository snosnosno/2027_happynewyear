import {useEffect,useRef} from 'react'
import {ChevronRight,X} from 'lucide-react'
import Credit from './Credit'

const storageKey='village27.welcomed.2'
let seen=false
export function firstVisit(){
 if(seen)return false
 try{return localStorage.getItem(storageKey)!=='1'}catch{return true}
}

export default function Welcome({after,name,close}:{after:boolean,name:string,close:()=>void}){
 const card=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const el=card.current!
   el.showModal()
   return ()=>el.close()
 },[])
 const dismiss=()=>{
   seen=true
   try{localStorage.setItem(storageKey,'1')}catch{}
   close()
 }
 return <dialog className="welcome" ref={card} aria-labelledby="welcome-title" aria-describedby="welcome-description" onCancel={dismiss}>
   <div className="welcome-art" aria-hidden="true"/>
   <div className="welcome-body">
     <h2 id="welcome-title"><bdi>{name}</bdi>님, {after?<><br/>새해 복 많이 받으세요!</>:'어서 와요!'}</h2>
     <p id="welcome-description">{after?'열두시 마을에 2027년 새해가 밝았어요.':'한 해의 마지막 밤, 열두시 마을에 불이 켜졌어요. 새해 복 많이 받으세요!'}</p>
     <ul>
       <li><i aria-hidden="true">🎯</i><div><b>장소마다 미니게임 하나</b>다섯 곳을 돌며 최고 기록에 도전해요</div></li>
       <li><i aria-hidden="true">❄️</i><div><b>이웃에게 눈 던지기</b>가까이 다가가 눈덩이로 인사해요</div></li>
       {after?<li><i aria-hidden="true">🐑</i><div><b>붉은 양 만나기</b>자정에 깨어난 양들이 마을을 뛰어다녀요</div></li>
        :<li><i aria-hidden="true">🎆</i><div><b>밤 12시, 새해 불꽃</b>시계탑 광장에서 다 함께 카운트다운해요</div></li>}
     </ul>
     <button className="cta" onClick={dismiss}>마을 둘러보기 <ChevronRight/></button>
     <Credit/>
   </div>
   <button className="cross" aria-label="안내 닫기" onClick={dismiss}><X size={19}/></button>
 </dialog>
}
