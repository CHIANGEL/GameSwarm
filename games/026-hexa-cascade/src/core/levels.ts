export type WaveTier = 'intro' | 'peaked' | 'threshold' | 'breather';
export interface Layout {
  waveTier:WaveTier; rows:number[]; seed:number; moveLimit:number;
  holes:number; mixture:number; density:number; thickness:number; weights:number[];
  star1:number;star2:number;star3:number;optScore:number;
}
const shapes=[[3,4,5,4,3],[4,5,4,5,4],[3,4,5,6,5],[5,4,5,4,5],[4,5,6,5,4],[4,5,6,5,6],[4,5,6,5,4,3]];
const tiers={I:'intro',P:'peaked',T:'threshold',B:'breather'} as const;
export function layout(t:keyof typeof tiers,shape:number,seed:number,moveLimit:number,holes:number,mixture:number,density:number,
                star1:number,star2:number,star3:number,optScore:number):Layout{
  const weights=Array.from({length:5},(_,i)=>7+((seed>>>(3*i))&7));
  return {thickness:2+(seed>>>25)%2,waveTier:tiers[t],rows:shapes[shape],seed,moveLimit,holes,mixture,density,weights,star1,star2,star3,optScore};
}

export const levels:Layout[]=[
  layout('I',0,2317947857,12,6,36,86,88,107,118,121),
  layout('T',0,3978807275,18,5,60,93,135,148,167,174),
  layout('P',1,3848682455,16,3,85,76,162,185,200,208),
  layout('T',2,1073229767,17,3,70,71,186,211,228,238),
  layout('P',3,3417564089,19,4,84,85,191,214,231,241),
  layout('B',0,1411020668,17,3,51,90,140,158,174,181),
  layout('P',1,1366330211,18,4,60,70,149,170,184,192),
  layout('T',2,1206681475,19,3,59,81,202,229,250,260),
  layout('B',3,251736941,17,3,61,66,185,212,229,239),
  layout('P',0,2172036833,19,4,92,83,145,161,178,185),
  layout('T',5,3632503609,20,4,59,86,177,196,219,228),
  layout('P',0,3502378789,18,3,84,69,149,164,180,188),
  layout('B',1,2064351993,19,4,82,81,199,224,242,252),
  layout('P',2,3186218702,20,4,51,84,155,179,198,206),
  layout('T',3,410766014,19,4,78,79,160,182,197,205),
  layout('B',4,24338105,20,3,67,71,164,188,204,212),
  layout('P',5,2368672427,21,3,81,85,190,211,228,238),
  layout('T',0,2238547607,19,4,64,68,134,153,169,176),
  layout('P',1,547355107,20,4,86,96,178,204,225,234),
  layout('T',2,4055109210,22,3,82,89,180,209,226,235),
  layout('B',3,2758427224,20,3,64,86,170,192,207,216),
  layout('P',5,2230654505,21,3,69,93,197,223,241,251),
  layout('T',6,3750169113,22,3,58,72,233,261,284,296),
  layout('P',3,636116358,20,3,87,89,168,193,208,217),
  layout('B',4,3917091288,22,3,71,60,176,195,211,220),
  layout('P',5,2081416593,23,4,71,75,195,220,238,248),
  layout('T',6,3173759386,21,4,75,90,171,199,215,224),
  layout('P',3,1679822143,22,3,78,77,177,197,213,222),
  layout('T',4,1093001592,23,4,68,66,179,209,227,236),
  layout('P',5,2214868301,22,3,79,69,162,179,195,203),
];
