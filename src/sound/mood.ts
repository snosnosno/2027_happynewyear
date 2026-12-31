import {places} from '../model'
/** Which song is playing. `hush` is the silence that leaves the countdown to the clock tower. */
export type Mood='title'|'plaza'|'rink'|'market'|'hill'|'meadow'|'game'|'eve'|'hush'|'feast'
// In the order of `places`.
export const placeMoods:Mood[]=['plaza','rink','market','hill','meadow']
/** `ms` counts from midnight. Between places the last song goes on, so a short walk does not cut it. */
export function moodAt(ms:number,place:number,playing:boolean,before:Mood,drums=false):Mood{
 // The drums of the last 30 seconds need the silence. With effects off the song stays longer.
 if(ms>=(drums?-30500:-11500)&&ms<7000)return 'hush'
 if(ms>=7000&&ms<62000)return 'feast'
 if(playing)return 'game'
 if(ms>=-60000&&ms<0)return 'eve'
 if(place>=0&&place<places.length)return placeMoods[place]
 return placeMoods.includes(before)?before:'plaza'
}
