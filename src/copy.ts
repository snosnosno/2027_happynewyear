// Words that change with the time left until midnight, kept in one place.
const hour=3600000
export function opening(left:number,invited:boolean){
 if(left<=0)return {title:'2027년, 새해 복 많이 받으세요!',text:'붉은 양의 해가 밝았어요. 마을을 뛰어다니는 붉은 양을 만나 보세요.'}
 if(left<=hour/6)return {title:'이제 정말 얼마 안 남았어요!',text:'시계탑 광장에 모여 다 함께 카운트다운해요. 새해 복 많이 받으세요!'}
 if(left<=hour)return {title:'2027년이 문 앞까지 왔어요.',text:'곧 밤 12시, 다 같이 첫 불꽃을 봐요. 새해 복 많이 받으세요!'}
 return {title:invited?'친구가 마을로 초대했어요!':'올해의 마지막 밤, 같이 걸을래요?',text:'붕어빵 굽고 놀다가 밤 12시엔 다 같이 불꽃을 봐요. 새해 복 많이 받으세요!'}
}
// Shown to everyone in the village right after the fireworks, for ten seconds.
export const greeting={from:30000,to:40000,title:'새해 복 많이 받으세요!',text:'2027년에도 좋은 일만 가득하길 바라요.'}
// One line for each place, in the order of `places`.
export const arrivals:((after:boolean)=>string)[]=[
 after=>after?'새해 첫인사를 나누기 좋은 곳이에요':'밤 12시, 모두 여기서 만나요',
 ()=>'얼음 위에선 살금살금, 넘어지지 않게요',
 ()=>'어디선가 고소한 붕어빵 냄새가 나요',
 ()=>'새해 소원 하나, 조용히 빌어 보세요',
 after=>after?'붉은 양들이 새해를 맞아 뛰쳐나왔어요':'쉿, 붉은 양들이 새해를 기다리며 자고 있어요'
]
