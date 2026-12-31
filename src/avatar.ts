import { Figure, puppet } from './avatarModel'
import type { Point } from './avatarModel'
import { poser } from './poses'

type Look={body:number,hat:number,coat:number,face:number}
const cream=0xffefd1, snow=0xfffaf3, ink=0x291927, gold=0xffbd37, red=0xd21932, wine=0x921528
const pine=0x265538, mint=0x69b8a8, leather=0x71422d, brown=0x41212a, pink=0xfa7775
const skin=[0x975337,0xffd3a1,0xffc092,0xffc392,0xc37e52,0xffd2b0]
const hair=[0x392025,0xffc15f,0x28202b,0x572d29,0x412433,0xc4542d]
const coats=[0xffb526,0x2b613e,red,pine,0xa99ae9,0x192c50]
const trim=[red,cream,snow,cream,snow,red]
const sides=[-1,1] as const
const pi=Math.PI

type Surface=(x:number,y:number)=>number
const rounded=(cx:number,cy:number,cz:number,rx:number,ry:number,rz:number):Surface=>
  (x,y)=>cz+rz*Math.sqrt(Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2))
const roundFace=rounded(0,1.18,0,.475,.405,.437)

function bow(m:Figure,c:number,scale=1) {
  for(const s of sides)m.ball(.088*s,0,0,.095*scale,.071*scale,.042*scale,c,s*.22,0,0,.62)
  m.ball(0,0,.024,.042*scale,.051*scale,.05*scale,c,0,0,0,.66)
}
function flake(m:Figure,x:number,y:number,z:number,r:number,c:number){
  for(let i=0;i<3;i++)m.ball(x,y,z,r*.17,r,r*.13,c,i*pi/3)
}
function star(m:Figure,x:number,y:number,z:number,r:number,c:number) {
  m.ball(x,y,z,r*.49,r*.49,r*.27,c)
  for(let i=0;i<5;i++){
    const a=i*2*pi/5
    m.ball(x-Math.sin(a)*r*.44,y+Math.cos(a)*r*.44,z,r*.238,r*.56,r*.19,c,a)
  }
}

function face(m:Figure,id:number,surface:Surface,blush=pink,nose?:number,small=false) {
  const w=small?.82:1
  const curve = (x:number,y:number)=>Math.atan((surface(x-.006,y)-surface(x+.006,y))/.012)
  const eyeY=1.16
  const mouthY=1.045
  for(const s of sides){
    const x=.157*s*w
    const z=surface(x,eyeY)
    const yaw=curve(x,eyeY)
    if(!m.simple) {
      const cx=.255*s*w
      m.ball(cx,1.081,surface(cx,1.081)-.002,.074*w,.047,.017,blush,-s*.15,curve(cx,1.081),.24)
    }
    m.bone=3
    if(id===5 && !m.simple){
      for(const a of sides)m.ball(x+a*.023,eyeY,z+.009,.035,.059,.021,red,-a*.65,yaw)
      m.ball(x-.024,eyeY+.022,z+.028,.009,.009,.005,snow)
    } else if((id===3||id===2&&s===1)&&!m.simple) {
      const points:Point[]=[]
      for(let i=-2;i<=2;i++){
        const px=x+i*.022, py=eyeY+.023-i*i*.009
        points.push([px,py,surface(px,py)+.008])
      }
      m.tube(points,.015,ink)
    } else {
      const r=id===4?.046:.038
      m.ball(x,eyeY,z+.004,r,r*1.24,.026,id===5?red:0x20131c,0,yaw)
      if(!m.simple)m.ball(x-.009,eyeY+.017,z+.028,.011,.011,.006,snow,0,yaw)
    }
    m.bone=2
  }
  if(nose!==undefined)m.ball(0,1.102,surface(0,1.102)+.01,.04,.026,.027,nose)
  if(m.simple) {
    m.ball(0,mouthY,surface(0,mouthY),.053,.035,.018,wine,0,0,.26)
  } else if(id===0||id===2){
    const points:Point[]=[]
    for(let i=-2;i<=2;i++){
      const y=mouthY+.007*i*i
      points.push([i*.027,y,surface(i*.027,y)+.01])
    }
    m.tube(points,.01,ink)
  } else if(id===4) {
    const y=mouthY-(nose?.04:0)
    const z=surface(0,y)
    const tilt=Math.atan((surface(0,y+.01)-surface(0,y-.01))/.02)
    m.ball(0,y,z+.001,.041,.054,.02,0x71192c,0,0,tilt)
  } else {
    const r=id===3?.094:.078
    const y=mouthY-(nose?.02:0)
    const lower=(u:number)=>y+.04-.097*Math.sqrt(1-u*u)
    m.patch(r,lower,u=>y+.024+.016*u*u,surface,.009,0x72152b)
    m.patch(r*.72,u=>lower(u*.72)+.007,u=>y+.007-.033*u*u,surface,.013,0xff5a70)
  }
}

function outfit(m:Figure,look:Look,halfWidth:number) {
  const c=coats[look.coat], lining=trim[look.coat]
  const object=look.body>=12
  const wide=halfWidth/.35
  const height=object?.89:1
  m.bone=1
  m.ball(0,.781,0,.217,.152,.201,c)
  m.push(0,.27,0,[wide,height,wide])
  m.lathe([[0,0],[.295,0],[.344,.025],[.368,.089],[.353,.247],[.303,.434],[.257,.522],[.186,.556],[0,.556]],c,.85)
  if(!m.simple) {
    if(look.coat===0||look.coat===1) {
      for(const i of [0,1]){
        const y=.19+i*.147,z=.304-i*.029
        for(const s of sides)m.ball(.068*s,y,z-.006,.031,.036,.018,leather)
        m.ball(0,y,z+.011,.073,.016,.013,0xffdda2,0,0,0,.6)
      }
      if(look.coat===1) {
        m.tube([[-.25,.46,.133],[-.085,.32,.272],[.154,.183,.28],[.31,.101,.163]],.021,leather)
        m.ball(.315,.094,.18,.107,.097,.046,leather,-.12,.66,0,.45)
        m.ball(.333,.12,.211,.089,.048,.022,0xba6b39,-.12,.66,0,.48)
        m.ball(.345,.098,.224,.018,.018,.018,gold)
      }
    } else if(look.coat===2) {
      m.lathe([[.325,.128],[.365,.128],[.362,.208],[.324,.21]],brown,.865)
      m.ball(0,.32,.284,.033,.149,.019,cream,0,0,-.24)
      m.ball(0,.17,.315,.075,.056,.017,gold,0,0,0,.32)
      m.ball(0,.17,.33,.045,.033,.01,brown,0,0,0,.38)
      m.ring(0,.044,0,.333,.277,.042,cream,pi/2)
      for(let i=0;i<2;i++)m.ball(0,.276+i*.082,.313-i*.022,.019,.019,.016,gold)
    } else if(look.coat===3) {
      for(const y of [.167,.346])m.ring(0,y,0,y<.2?.354:.319,y<.2?.30:.271,.015,cream,pi/2)
      for(let i=0;i<8;i++) {
        m.push(0,0,0,[1,1,.85],0,i*pi/4)
        flake(m,0,.254,.35,.066,cream)
        m.pop()
      }
    } else if(look.coat===4){
      for(let i=0;i<3;i++)m.ball(0,.121+i*.129,0,.375-i*.019,.115,.327-i*.015,c,0,0,0,.7)
      m.ball(0,.241,.312,.009,.22,.01,snow,0,0,-.12)
      m.ball(0,.36,.304,.017,.034,.009,gold)
    } else {
      m.ball(0,.327,.277,.123,.163,.032,snow,0,0,-.23)
      for(const s of sides)m.ball(s*.116,.303,.278,.053,.168,.025,0x344c74,-s*.53,s*.22,-.153,.64)
      m.ball(0,.114,.313,.028,.028,.014,gold)
    }
    m.ring(0,.054,0,.35,.294,.015,look.coat===3?cream:c,pi/2)
  }
  if(look.coat<2) {
    m.ball(0,.52,0,.368,.106,.341,lining,0,0,0,.67)
    if(!m.simple) {
      m.ring(0,.523,0,.343,.321,.035,lining,pi/2)
      m.push(.182,.368,.289,[1,1,1],.14,.25,-.18)
      m.ball(0,0,0,.066,.188,.036,lining,0,0,0,.48)
      for(const i of [0,1])m.ball(0,-.132+i*.04,.032,.064,.011,.01,look.coat===0?cream:gold)
      m.pop()
      m.push(.113,.363,-.307,[1,1,1],.29,-.25,.11)
      m.ball(0,0,0,.066,.192,.035,lining,0,0,0,.45)
      for(const i of [0,1])m.ball(0,-.136+i*.04,-.031,.062,.011,.009,look.coat===0?cream:gold)
      m.pop()
    }
  } else if(look.coat===5){
    m.push(0,.442,.302,[.78,.78,.78])
    bow(m,red)
    m.pop()
  } else {
    for(const s of sides)m.ball(s*.138,.505,.128,.196,.078,.182,lining,s*.258)
  }
  m.pop()
  for(const s of sides) {
    m.bone=s===-1?4:5
    const ax=s*halfWidth*.858
    m.push(ax,.696,0,[1,1,1],s*.47)
    m.ball(0,-.086,0,.116,.191,.121,c,0,0,0,.83)
    if(!m.simple)m.ball(0,-.225,.005,.112,.046,.112,look.coat===2||look.coat===4?snow:lining,0,0,0,.75)
    m.ball(0,-.289,.016,.092,.106,.103,look.coat===0||object?red:cream)
    if(!m.simple)m.ball(-.071*s,-.271,.062,.04,.06,.046,look.coat===0||object?red:cream)
    m.pop()
    m.bone=s===-1?6:7
    const x=.157*s
    m.ball(x,.23,0,.104,.159,.104,cream,0,0,0,.74)
    m.ball(x,.112,.03,.137,.112,.172,leather,0,s*.105,0,.68)
    if(!m.simple){
      m.ball(x,.043,.035,.127,.042,.167,brown,0,s*.105,0,.62)
      m.ball(x,.191,0,.121,.043,.117,cream,0,0,0,.72)
    }
  }
  m.bone=2
}


function hat(m:Figure,id:number) {
  if(id===0) {
    m.lathe([[0,.031],[.47,.031],[.463,.113],[.431,.182],[.376,.25],[.303,.3],[.202,.35],[.078,.375],[0,.375]],red,.933)
    if(m.simple)m.ball(0,.014,0,.507,.107,.464,wine,0,0,0,.69)
    else {
      m.lathe([[.36,-.04],[.483,-.04],[.491,0],[.488,.096],[.46,.123],[.42,.123]],red,.936,27)
      m.ring(0,-.031,0,.474,.439,.018,wine,pi/2)
      m.ring(0,.107,0,.453,.426,.015,red,pi/2)
    }
    m.ball(0,.388,.066,.094,.093,.098,snow)
  } else if(id===1) {
    m.ball(0,.075,0,.47,.21,.439,red,0,0,0,.77)
    m.ball(.116,.227,-.015,.333,.157,.248,red,-.09)
    m.ball(.355,.204,.018,.157,.226,.173,red,.889)
    m.ball(.53,.081,.09,.115,.12,.115,snow)
    m.ball(0,.026,0,.525,.103,.477,cream,0,0,0,.74)
    if(!m.simple)m.ring(0,.031,0,.448,.407,.071,snow,pi/2)
  } else if(id===2) {
    m.ball(0,.007,0,.487,.078,.451,pine,0,0,0,.68)
    m.ball(-.056,.119,0,.54,.205,.468,0x367442,.167,0,0,.858)
    m.ball(0,.316,0,.039,.053,.036,pine,-.164)
    m.push(.232,.154,.422,[1,1,1],.18,.32)
    for(const s of sides)m.ball(.046*s,.033,0,.031,.081,.023,mint,-s*.8)
    m.ball(0,0,.018,.038,.036,.038,red)
    if(!m.simple)m.ball(-.059,.007,.01,.032,.034,.029,red)
    m.pop()
  } else if(id===3) {
    m.ball(0,.063,-.02,.495,.261,.446,0xad653a,0,0,0,.708)
    m.ball(0,.031,.366,.377,.108,.105,cream,0,0,0,.6)
    for(const s of sides) {
      m.ball(.44*s,-.129,.051,.083,.235,.205,0xb1693a,-s*.094,0,0,.634)
      m.ball(.432*s,-.173,.077,.077,.197,.196,cream,-s*.132)
      if(!m.simple)m.ball(.526*s,-.092,.027,.025,.05,.05,gold)
    }
  } else if(id===4) {
    m.ball(0,-.011,0,.548,.04,.49,0x231d30,0,0,0,.757)
    m.lathe([[0,-.021],[.414,-.021],[.406,.285],[.4,.332],[0,.332]],0x211e2f,.983)
    m.lathe([[.357,.035],[.417,.035],[.417,.124],[.36,.124]],gold,.987)
    if(!m.simple){
      m.push(.115,.089,.41,[.69,.69,.69],-.11,.36)
      bow(m,gold)
      star(m,0,0,.072,.061,cream)
      m.pop()
    }
  } else {
    m.ball(0,.084,0,.471,.223,.454,snow,0,0,0,.656)
    m.lathe([[.393,-.081],[.528,-.078],[.534,-.056],[.463,.081],[.39,.071]],cream,.912)
    if(!m.simple) {
      flake(m,0,.14,.447,.105,0x77b9ef)
      m.ring(0,-.065,0,.526,.478,.014,snow,pi/2)
    } else m.ball(0,.146,.443,.059,.059,.013,0x77b9ef)
  }
}

function human(m:Figure,id:number,expression:number) {
  const h=hair[id], c=skin[id]
  m.ball(0,1.18,0,.475,.405,.437,c)
  m.ball(0,1.211,-.085,.489,.378,.419,h)
  m.ball(0,1.364,.198,.409,.082,.224,h)
  for(const s of sides){
    m.ball(.457*s,1.108,.018,.077,.099,.071,c)
    if(id!==3&&id!==4)m.ball(.403*s,1.3,.031,.085,.141,.2,h)
  }
  if(id===0) {
    for(let i=0;i<12;i++){
      const a=2*pi*i/12
      m.ball(Math.sin(a)*.404,1.341+.022*Math.sin(3*a),Math.cos(a)*.343,.108,.116,.11,h)
    }
  } else if(id===1) {
    m.ball(-.145,1.358,.349,.287,.128,.089,h,.24)
    m.ball(.215,1.343,.296,.197,.114,.125,h,-.36)
    if(!m.simple) {
      m.ball(-.143,1.378,.341,.243,.094,.114,0xffd179,.28)
      for(const s of sides) {
        m.ring(.164*s,1.158,.431,.116,.109,.013,brown,0,.285*s)
        m.tube([[s*.273,1.171,.401],[s*.408,1.174,.26],[s*.461,1.174,.042]],.012,brown)
      }
      m.ball(0,1.18,.473,.069,.017,.016,brown)
    }
  } else if(id===2) {
    for(let i=-3;i<=3;i++){
      const x=i*.104
      m.ball(x,1.363+.021*Math.sin(i*1.9),.372-x*x*.99,.105,.126,.097,h,-.498,.02*i)
    }
  } else if(id===3) {
    m.ball(0,1.103,-.198,.527,.313,.339,h,0,0,0,.71)
    for(const s of sides){
      m.ball(.419*s,1.14,.016,.114,.247,.246,h,.041*s)
      m.ball(.516*s,1.129,.065,.096,.177,.177,cream)
    }
    for(let i=-2;i<=2;i++) {
      const x=i*.126
      m.ball(x,1.367+.017*Math.sin(2*i),.371-x*x*.92,.095,.119,.073,h,.13,.25*i,0,.733)
    }
  } else {
    for(const s of sides){
      m.ball(.198*s,1.371,.29,.263,.139,.121,h,-.472*s,.36*s)
      m.ball(.405*s,1.224,.071,.094,.163,.138,h)
      if(id===4) {
        for(let i=0;i<5;i++){
          m.ball((.429+i*.012)*s,1.143-i*.094,.115,.088-i*.004,.103,.094,h,Math.sin(i*2.9+2)*.61*s)
        }
        m.push(.477*s,.843,.21,[.49,.49,.49])
        bow(m,cream)
        m.pop()
      } else {
        m.ball(0,1.174,-.464,.194,.181,.182,h)
        if(!m.simple) {
          m.tube([[.417*s,1.312,.138],[.46*s,1.155,.15],[.431*s,1.016,.164],[.47*s,.934,.159]],.036,h)
          for(const i of [0,1,2]){
            const x=(.228+i*.03)*s, y=1.12-.022*(i%2)
            m.ball(x,y,roundFace(x,y)+.017,.009,.01,.008,leather)
          }
        }
      }
    }
  }
  face(m,expression,roundFace,id===0?0xe15850:pink)
}

function animal(m:Figure,id:number,expression:number) {
  const fur=[cream,0xf0903d,0xd8652d,snow,0x202030,0xb76831][id-6]
  m.ball(0,1.18,0,.475,.405,.437,fur)
  let surface=roundFace
  if(id===6) {
    for(const s of sides) {
      m.ball(.195*s,1.707,.015,.12,.319,.107,snow,-s*.179)
      m.ball(.204*s,1.764,.061,.074,.217,.065,0xf5bbae,-s*.179)
    }
  } else if(id===7||id===8) {
    for(const s of sides){
      m.push(.405*s,1.511,0,[1,1,1],-s*.464)
      m.lathe([[0,-.135],[.183,-.113],[.142,.101],[.049,.233],[0,.249]],id===8?brown:fur,.784)
      m.ball(0,.022,.064,.098,.161,.068,id===8?cream:0xf4978c)
      m.pop()
      if(id===7&&!m.simple) {
        for(const a of [-1,1]){
          m.ball(.384*s,1.187+.063*a,.233,.041,.02,.124,0xb75320,.15*s,s*.682)
          m.tube([[.242*s,1.061+.019*a,.369],[.328*s,1.065+.026*a,.337],[.428*s,1.071+.057*a,.314]],.009,brown)
        }
      }
    }
    m.ball(0,1.046,.08,.421,.263,.365,cream)
    const muzzle=rounded(0,1.046,.08,.421,.263,.365)
    surface=(x,y)=>Math.max(muzzle(x,y),roundFace(x,y))
  } else if(id===9) {
    for(const s of sides) {
      m.ball(.437*s,1.529,.007,.146,.159,.101,snow)
      m.ball(.454*s,1.534,.055,.091,.09,.064,0xf7b59b)
    }
  } else if(id===10) {
    for(const s of sides)m.ball(.126*s,1.127,.213,.271,.274,.254,snow)
    const one=rounded(.126,1.127,.213,.271,.274,.254), two=rounded(-.126,1.127,.213,.271,.274,.254)
    surface=(x,y)=>Math.max(one(x,y),two(x,y),roundFace(x,y))
  } else {
    for(const s of sides) {
      m.ball(.479*s,1.336,-.005,.098,.177,.074,fur,-s*.965)
      m.ball(.487*s,1.341,.013,.072,.129,.067,cream,-s*.965)
      m.tube([[.299*s,1.403,0],[.369*s,1.609,0],[.51*s,1.787,0],[.543*s,1.901,0]],.054,leather)
      m.ball(.543*s,1.901,0,.054,.054,.054,leather)
      m.ball(.4*s,1.795,0,.046,.146,.049,leather,s*.39)
      if(!m.simple){
        m.ball(.355*s,1.226,.289,.027,.038,.016,cream,0,s*.728)
        m.ball(.306*s,1.287,.316,.022,.028,.014,cream,0,s*.778)
      }
    }
    m.ball(0,1.048,.088,.327,.227,.362,cream)
    const muzzle=rounded(0,1.048,.088,.327,.227,.362)
    surface=(x,y)=>Math.max(muzzle(x,y),roundFace(x,y))
  }
  face(m,expression,surface,pink,id===6?undefined:id===10?gold:id===7?0xe66665:ink)
  m.bone=8
  if(id===7||id===8) {
    m.ball(.087,.487,-.393,.102,.237,.131,fur,-.482,0,-.572)
    m.ball(.177,.642,-.49,.101,.137,.122,cream,-.48,0,-.568)
  } else m.ball(0,.423,-.297,.102,.113,.108,id===10?fur:cream)
  m.bone=2
}


function objectAvatar(m:Figure,id:number,expression:number) {
  let surface:Surface=roundFace
  if(id===12) {
    // Keep the top clear for the cocoa and wear a small tilted hat on the rim.
    m.lathe([[0,.723],[.32,.723],[.43,.806],[.472,1.39],[.468,1.425],[.412,1.432],[.398,1.378],[0,1.37]],0x58a69e)
    m.ring(0,1.424,0,.455,.455,.025,0x284b50,pi/2)
    m.ring(-.46,1.138,0,.207,.22,.061,0x4c9996)
    m.ball(0,1.392,0,.437,.019,.437,leather)
    for(const [x,z] of [[-.059,.214],[.091,-.055],[.231,.13],[-.103,-.244]]) {
      m.ball(x,1.448,z,.104,.075,.092,snow,3*x,2*z,.34,.48)
      if(!m.simple)m.ball(x+.03,1.516,z,.013,.009,.012,leather)
    }
    surface=(x,y)=>Math.sqrt((.429+(y-.8)*.073)**2-x*x)
  } else if(id===13) {
    m.ball(0,1.088,0,.462,.35,.376,red,0,0,0,.245)
    m.ball(0,1.365,0,.505,.091,.41,wine,0,0,0,.371)
    m.ball(0,1.389,0,.502,.089,.412,red,0,0,0,.36)
    for(const s of sides){
      m.ball(.375*s,1.086,0,.046,.34,.376,gold,0,0,0,.28)
      m.ball(.375*s,1.389,0,.047,.092,.418,gold,0,0,0,.36)
    }
    for(const s of sides)m.ring(.117*s-.142,1.549,.101,.141,.069,.041,gold,0,.12*s,s*.48)
    m.ball(-.142,1.478,.144,.084,.07,.063,gold)
    surface=()=>.373
  } else if(id===14) {
    const branch=0x146044
    m.lathe([[0,.753],[.511,.753],[.556,.802],[.54,.854],[.432,1.311],[.466,1.33],[.43,1.414],[.084,1.665],[0,1.676]],branch)
    m.ring(0,.82,0,.528,.528,.023,0x419564,pi/2)
    const count=m.simple?6:13
    for(let i=0;i<count;i++) {
      const a=i*2*pi/count
      const high=Math.cos(a)<.7
      const y=high?1.13+Math.sin(2*a)*.144:.863
      const radius=.542-(y-.849)*.241
      m.ball(Math.sin(a)*radius,y,Math.cos(a)*radius,.061,.063,.062,[gold,red,cream][i%3])
    }
    star(m,0,1.767,.082,.147,gold)
    surface=(x,y)=>Math.sqrt((.54-(y-.854)*.24)**2-x*x)
  } else if(id===15) {
    m.ball(0,1.148,0,.487,.379,.432,gold)
    m.ring(0,.917,0,.48,.432,.046,0xee861d,pi/2)
    m.ring(0,1.514,0,.112,.123,.029,0xf59a29)
    m.push(0,1.411,.268,[1.12,1.12,1.12])
    bow(m,red)
    m.pop()
    if(!m.simple)star(m,.336,1.167,.316,.069,cream)
    surface=rounded(0,1.148,0,.487,.379,.432)
  } else if(id===16){
    const cookie=0xc26a30
    m.ball(0,1.171,0,.475,.408,.187,cookie,0,0,0,.821)
    m.ring(0,1.171,.126,.403,.333,.022,snow)
    m.push(0,.831,.256,[1,1,1])
    bow(m,0x55a6cf)
    m.pop()
    for(const s of sides)m.ball(.067*s,1.29,.176,.036,.011,.013,snow,-s*.309)
    surface=(x,y)=>.187*Math.pow(1-Math.pow(Math.abs(x/.475),2/.821)-Math.pow(Math.abs((y-1.171)/.408),2/.821),.821/2)
  } else {
    m.ball(.034,1.179,0,.363,.384,.283,red,.042,0,0,.64)
    m.ball(-.285,.861,0,.331,.175,.292,red,.041,0,0,.71)
    m.ball(-.484,.853,0,.165,.155,.26,cream)
    m.ball(.026,1.418,0,.424,.102,.314,snow,.041,0,0,.569)
    m.ball(.266,1.434,.27,.043,.092,.043,pine,.71)
    m.ball(.209,1.398,.289,.046,.048,.049,red)
    surface=(x,y)=>.283*Math.pow(1-Math.pow(Math.abs((x-.034)/.363),2/.64)-Math.pow(Math.abs((y-1.179)/.384),2/.64),.64/2)
  }
  face(m,expression,surface,id===13||id===17?0xff9487:pink,undefined,id===17)
}

function wearHat(m:Figure,body:number,id:number){
  if(body<6)m.push(0,1.416,-.018,[1.077,1,1.078],id===4?-.057:0)
  else if(body<12||body===16)m.push(0,1.379,0,[1,1,1],id===4?-.057:0)
  else {
    const placement:Record<number,[number,number,number,number]>={
      12:[-.261,1.496,.561,.341],
      13:[.27,1.512,.528,-.263],
      14:[.186,1.454,.428,-.345],
      15:[-.212,1.476,.523,.362],
      17:[.043,1.493,.696,-.091],
    }
    const [x,y,size,tilt]=placement[body]
    m.push(x,y,-.034,[size,size,size],tilt)
  }
  hat(m,id)
  m.pop()
}

function valid(n:number,count:number){
  return Number.isInteger(n)&&n>=0&&n<count?n:0
}

export function createAvatar(input:Look,simple=false){
  const look={body:valid(input.body,18),hat:valid(input.hat,6),coat:valid(input.coat,6),face:valid(input.face,6)}
  const m=new Figure(simple)
  const width=look.body>=12?.405:.35
  outfit(m,look,width)
  if(look.body<6)human(m,look.body,look.face)
  else if(look.body<12)animal(m,look.body,look.face)
  else objectAvatar(m,look.body,look.face)
  wearHat(m,look.body,look.hat)
  const ax=width*.858
  const { root,body,bones,dispose }=puppet(m,[
    [-1,0,.28,0], [0,0,.498,0], [1,0,.845,0], [2,0,1.16,0],
    [1,-ax,.696,0], [1,ax,.696,0], [0,-.157,.315,0], [0,.157,.315,0], [1,0,.407,-.278]
  ])
  const phase=(look.body*47+look.coat*23+look.hat*17+look.face*7)%.89*8
  const poses=poser(body,bones,simple)
  const update=(time:number,walking:boolean,act:number)=>{
    const waving=act===1
    poses.rest()
    const step=walking?Math.sin(time*11+phase):0
    const idle=Math.sin(time*2.56+phase)
    if(simple){
      body.position.y=.059*Math.abs(step)+.007*(idle+1)
      body.rotation.z=step*.071+(waving?.11*Math.sin(time*14):0)
      poses.apply(act,time)
      return
    }
    body.position.y=Math.abs(step)*.041
    bones[1].position.y=.218+.009*idle
    bones[1].rotation.z=step*.052+(waving?.092:0)
    bones[1].rotation.x=walking?.096:0
    bones[2].rotation.x=-.04+idle*.019-(walking?.064:0)
    bones[2].rotation.y=Math.sin(time*1.37+phase)*.063
    bones[2].rotation.z=-step*.028-.027*idle
    const blink=(time+phase)%4.12
    bones[3].scale.y=blink<.148?Math.max(.09,Math.abs(blink/.074-1)):1
    bones[4].rotation.x=step*.545
    bones[5].rotation.x=waving?-.28:-step*.545
    bones[4].rotation.z=-idle*.038
    bones[5].rotation.z=waving?1.54+.277*Math.sin(time*11):idle*.038
    bones[6].rotation.x=-step*.732
    bones[7].rotation.x=step*.732
    bones[8].rotation.y=.36*Math.sin(time*5.8+phase)
    poses.apply(act,time)
  }
  return {root,update,dispose}
}

export function createSheep(){
  const m=new Figure()
  m.bone=1
  m.ball(0,.684,-.01,.488,.441,.532,red)
  for(let j=-1;j<=1;j++){
    for(let i=0;i<12;i++){
      const a=(i+.31*j)*pi/6
      const radius=j===0?.416:.359
      m.ball(radius*Math.sin(a),.721+j*.223,radius*Math.cos(a)-.012,.16,.17,.182,[red,0xeb2635,0xbf132d][(i+3+j)%3])
    }
  }
  m.bone=2
  m.push(0,-.116,.498,[.803,.834,.724])
  m.ball(0,1.18,0,.475,.405,.437,0xffdfa9)
  face(m,1,roundFace)
  for(const s of sides) {
    m.ball(.459*s,1.105,0,.203,.102,.079,cream,-s*.396)
    m.ball(.445*s,1.355,.03,.18,.172,.15,red)
    const helix:Point[]=[]
    for(let i=0;i<=12;i++){
      const a=pi*.153*i
      const r=.169-.0082*i
      helix.push([(Math.cos(a)*r+.47)*s,1.256+Math.sin(a)*r,.199+.012*i])
    }
    m.tube(helix,.064,0xe29a48)
    m.ball(...helix[12],.061,.06,.061,0xffbd6f)
  }
  for(let i=-2;i<=2;i++)m.ball(.149*i,1.49-i*i*.021,.218,.136,.127,.134,i%2?red:0xf02c42)
  m.pop()
  m.bone=1
  m.ball(0,.45,.486,.144,.121,.139,gold)
  m.ring(0,.417,.494,.121,.119,.026,0xf49622,pi/2)
  m.ball(0,.391,.616,.018,.05,.011,leather)
  m.ball(0,.699,-.585,.136,.135,.118,cream)
  for(const s of sides)for(const f of sides){
    m.bone=(s>0?5:4)+(f>0?0:2)
    m.ball(.214*s,.22,.251*f,.096,.173,.094,cream)
    m.ball(.214*s,.091,.251*f,.097,.079,.107,brown,0,0,0,.698)
  }
  const {root,body,bones,dispose}=puppet(m,[
    [-1,0,.3,0], [0,0,.495,0], [1,0,.729,.327], [2,0,.852,.528],
    [0,-.214,.337,.251], [0,.214,.337,.251], [0,-.214,.337,-.251], [0,.214,.337,-.251]
  ])
  const update=(time:number,walking=true,waving=false)=>{
    const t=time*9.1
    const stride=walking?Math.sin(t):0
    body.position.y=.082*Math.abs(stride)
    bones[1].rotation.x=stride*.076
    bones[2].rotation.y=.17*Math.sin(time*2)
    bones[2].rotation.z=waving?.213*Math.sin(time*6):.057*Math.sin(time*2.22)
    bones[3].scale.y=time%3.71<.125?.098:1
    bones[4].rotation.x=bones[7].rotation.x=stride*.614
    bones[5].rotation.x=bones[6].rotation.x=-stride*.614
  }
  return {root,update,dispose}
}

