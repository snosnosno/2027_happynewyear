import {inject} from '@vercel/analytics'

// An invite link holds the code that opens a party or a private room,
// so visit counts keep the page and utm tags and drop everything else.
export function withoutCode(address:string){
 const u=new URL(address)
 for(const k of [...u.searchParams.keys()])if(!k.startsWith('utm_'))u.searchParams.delete(k)
 u.hash=''
 return u.toString()
}
export const countVisits=()=>inject({beforeSend:e=>({...e,url:withoutCode(e.url)})})
