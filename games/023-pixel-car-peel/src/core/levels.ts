import type {Hue} from './art.ts'
import type {Car} from './types.ts'

type Level={waveTier:'intro'|'peaked'|'threshold'|'breather'; rim:number; rows:string[]}
// Each string is one lane, front first. The number after the paint
// letter is the exact load. Rim width is measured in adjacent pixels.
export const levels:Level[]=[
  {waveTier:'intro',rim:0,rows:[]}, // 1
  {waveTier:'threshold',rim:4,rows:['v20 r27 r25 p23 w24 y16', 'k20 v23 w8 r22 w22 w28', 'v25 v21 v20 p22 p18', 'y27 p21 v25 r20 w27']}, // 2
  {waveTier:'peaked',rim:2,rows:['w17 w20 y23 y17 w24 w24', 'r24 g24 p6 y31 w21 k13', 'y21 r28 w20 r26 w24', 'w19 r30 y22 w22 y16']}, // 3
  {waveTier:'threshold',rim:3,rows:['w25 y31 r17 w23 w24 k12 w26', 'k9 w18 w21 w21 w29 w18 w20', 'y20 y18 w24 w28 w19 p21', 'y29 w24 y15 w22 y19 r11']}, // 4
  {waveTier:'peaked',rim:1,rows:['r16 y22 k13 c27 y22 g23 y23', 'y30 c26 g8 y24 y18 y23 w12', 'y29 c8 y19 y20 g22 y18', 'c24 c22 y24 y23 y23 y21']}, // 5
  {waveTier:'breather',rim:2,rows:['c21 c21 w23 p6 c9 w27', 'w16 v19 w25 v23 w27 k23', 'v18 k19 v17 w27 v28', 'v16 c15 v28 k11 w23']}, // 6
  {waveTier:'peaked',rim:4,rows:['w21 y16 k21 y28 y29 w16', 'w25 w22 y25 w22 w19', 'y24 y19 w32 y30 w18', 'r20 y28 p12 w22 y17']}, // 7
  {waveTier:'threshold',rim:2,rows:['g24 g23 g32 r22 r21 w27', 'r36 r21 r24 g21 r21 r22', 'g25 r20 r18 r24 r18 k17', 'w32 r22 g17 r19 p6']}, // 8
  {waveTier:'breather',rim:1,rows:['k24 p16 y30 p20 p27 k13', 'p21 y24 p25 p27 b8', 'p23 p24 p22 p24 r14', 'y31 p22 p24 w9 p21']}, // 9
  {waveTier:'peaked',rim:4,rows:['y22 g17 r18 w3 g21 y26 y21 g17', 'g22 y15 g21 g19 r27 g20 g22 p4', 'g17 g19 g19 g22 g21 g22 g18', 'k10 g19 g20 g21 g23 g17 k11']}, // 10
  {waveTier:'threshold',rim:4,rows:['r18 r23 w18 w23 w20 b20', 'r20 r20 r21 r20 r22 k9', 'y26 w20 r18 b21 r18', 'w19 k25 w31 w21 b17']}, // 11
  {waveTier:'peaked',rim:2,rows:['k27 w22 k29 w23 w21 w22 k16', 'w17 w19 k22 g21 r4 k20 p15', 'w20 g17 w18 w29 w25 k20 k21', 'g19 k20 w19 k26 w21 k16']}, // 12
  {waveTier:'breather',rim:2,rows:['y21 c26 y23 y20 y26 r20 r17', 'y20 c15 y16 y25 c20 g20', 'g10 y19 r23 y18 k13 w2', 'r21 y20 y20 y23 y19 r21']}, // 13
  {waveTier:'peaked',rim:1,rows:['v28 b27 v20 v26 v21 v21 b10', 'y9 v26 w5 v24 v21 v19 v27', 'v24 v23 v23 v27 k13 v26', 'p18 v20 p29 v23 v20 v21']}, // 14
  {waveTier:'threshold',rim:2,rows:['b17 b19 b20 b22 b21 k16 v22', 'b22 b25 b24 b21 b20 b26', 'y12 b16 b24 b20 w17 b22', 'p16 b18 b23 w17 w31 w21']}, // 15
  {waveTier:'breather',rim:1,rows:['r24 r20 r23 p31 r22 w22 w19', 'r25 r23 r23 r23 r25 r23', 'p21 w18 p18 r23 r19 p20', 'r18 r18 r19 r22 k14 r23']}, // 16
  {waveTier:'peaked',rim:1,rows:['b20 b23 y20 b23 b19 y21', 'b24 b19 r3 b19 y18 b22', 'y19 y24 b17 y26 b22', 'w18 b24 b24 k20 b24']}, // 17
  {waveTier:'threshold',rim:3,rows:['p17 w27 w23 w25 w25 w21 p22', 'g19 p13 y30 w21 w21 w25', 'w21 y13 w24 r3 w22 w23', 'w28 w26 w22 w27 w26 k12']}, // 18
  {waveTier:'peaked',rim:1,rows:['v21 v14 v19 v20 k21 v19 v17 v17', 'v16 v20 v15 r20 v19 v17 v21 v16', 'b12 v18 v14 k24 v24 y20 v21', 'v17 v18 v18 v18 v23 v18 w2']}, // 19
  {waveTier:'threshold',rim:3,rows:['p19 g17 p22 p22 p23 p19 g14', 'g18 g19 p23 p21 g25 p21 p26', 'g18 w7 p24 p25 k8 p23 p22', 'y12 p21 p19 p15 p20 p26 r5']}, // 20
  {waveTier:'breather',rim:3,rows:['v14 y22 w8 p19 p20 p19 p14', 'k21 y23 p22 v27 p32 p20 p19', 'p21 v21 v17 p22 b8 p20 y3', 'y30 p21 y20 p19 v16 p17']}, // 21
  {waveTier:'peaked',rim:2,rows:['r25 w24 k32 v25 v25 v24', 'b21 r29 v28 v18 v27 v26', 'w29 w32 r23 v24 k26 w6', 'y12 w23 v23 v24 y12']}, // 22
  {waveTier:'threshold',rim:1,rows:['y28 y24 w25 y19 k20 w22 r3', 'k21 y23 k24 k8 y19 p16 p14', 'w23 y22 w27 y21 y23 p20 k27', 'y22 y24 y21 y18 w23 y18']}, // 23
  {waveTier:'peaked',rim:3,rows:['v14 v18 w17 b18 p20 b22 w18', 'p30 b13 b19 b17 v19 w22 v22', 'b13 y16 p21 y19 b24 k13 w21', 'b20 v15 v21 w31 p22 v19']}, // 24
  {waveTier:'breather',rim:2,rows:['w14 v29 v29 w21 v20 w17 r24', 'y24 r21 r23 w21 w15 r22 w20', 'r16 w14 w16 r26 r21 r26', 'r22 w20 w22 w17 w32 w21']}, // 25
  {waveTier:'peaked',rim:2,rows:['r15 b28 w22 w20 w23 w21 y16', 'y22 k32 p10 r22 r17 k15 w18', 'k20 y21 k18 w22 r21 w24 w21', 'k20 w19 k16 w22 r14 k11 y18']}, // 26
  {waveTier:'threshold',rim:3,rows:['y23 y25 y25 y24 y29 y19 y22', 'y25 y21 y26 y19 y19 y21', 'y20 y22 y22 b21 y21 y25', 'b20 b13 w4 r18 y24 r22']}, // 27
  {waveTier:'peaked',rim:1,rows:['g27 g25 g26 g25 g20 r18 k18', 'w13 g24 g22 g24 k14 k16 w8', 'g30 g23 g21 g24 p20 k16', 'y9 g23 g27 g27 k20 w28']}, // 28
  {waveTier:'threshold',rim:4,rows:['v22 v19 v22 v22 k24 w20 y9', 'y24 w22 y22 w17 v16 k21 k20', 'w18 v19 w17 w17 k24 w23 v20', 'v20 v25 k25 p8 w15 v21 p12']}, // 29
  {waveTier:'peaked',rim:3,rows:['p24 w18 v17 p22 p31 w20 w19', 'w25 p21 y35 v13 w18 w21 k7', 'b13 k9 w22 w20 w15 w15 b12', 'p21 p32 w32 w23 p18 y19']}, // 30
]
export function convoy(level:number):Car[][]{
  return levels[level-1].rows.map((row,lane)=>row.split(' ').map((s,i)=>({
    id:4*i+lane,hue:s[0] as Hue,ammo:Number(s.slice(1))
  })))
}
