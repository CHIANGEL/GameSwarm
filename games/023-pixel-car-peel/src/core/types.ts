import type {Hue} from './art.ts'

export interface InteractiveTarget {id:string; label:string; x:number; y:number; radius:number}
export interface Car {id:number; hue:Hue; ammo:number}
export interface Runner extends Car {
  lane:number; slot:number; start:number; next:number; phase:number; last:number
}
export interface CoreState {
  level:number; maxLevels:number; status:'playing'|'won'|'lost'; score:number
  moves:number; combo:number; peak:number; elapsedSec:number; total:number
}
export type Effect =
  | {type:'shoot'|'finish'|'park'|'resume'|'launch'; car:Runner; at:number; cell:number}
  | {type:'hit'; at:number; cell:number; combo:number}
  | {type:'win'|'lost'|'breach'; at:number}
