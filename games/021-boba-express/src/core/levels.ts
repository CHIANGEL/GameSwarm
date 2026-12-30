import type { Tray, Direction } from './types.ts';

export type WaveTier = 'intro' | 'peaked' | 'threshold' | 'breather';
interface Recipe {
  waveTier: WaveTier;
  rows: string[];
  rails: [string, string];
}

// Each cell is a flavor and capacity. Lowercase arrows point to the nearest side.
// Rows enter from below. Rails run left to right in serving order. Each run is
// a color and its exact pearl count, independent of which matching cup gets it.
const flavors = 'PGVYO';
export const levels: Recipe[] = [
  // 1 · mirrored pink opening, with free circulation for the first lesson.
  {waveTier:'intro', rows:['G4P6V4G4','V4G6P4V4','P4V4G4P4','V4V6G4G4'],
    rails:['P3G2V2G2V2G3P2V2P2V2G2P2V5G4','P3V2G2V2G2P2G3P2V2G2V4P2G2V3G2']},
  // 2
  {waveTier:'threshold', rows:['V4Y6V4G4','g4P4Y4p4','Y6P4G4g6','p4P4G4g4'],
    rails:['P4P4V4P4P4P4V4','G4Y6Y6G4G4G6Y4G4G4']},
  // 3
  {waveTier:'peaked', rows:['P4V4G6Y4','V4P4G4p6','V4Y6V4V6','Y6P4P6P4','g4'],
    rails:['G4P4P6P4P6G4P4G6P4','Y6V6V4Y6V4V4Y4V4']},
  // 4
  {waveTier:'threshold', rows:['G4P6V6V6','p4Y4y4V6','v4V4P4P6','G6Y6G4V6','Y4P6'],
    rails:['V6G4G6V4V4V6V6V6G4','P6Y4Y6P6P4Y4Y4P4P6']},
  // 5
  {waveTier:'peaked', rows:['G6Y4G6V4','p6Y4p4G6','P4P6P4y4','G6V4G6Y4','y4Y4P4V6'],
    rails:['V6G6V4G6G6V4G6G6','P4Y4Y4Y4Y4P4P6P4P4Y4P6Y4']},
  // 6
  {waveTier:'breather', rows:['P4Y4G4G6','V4Y6Y4v4','g6Y6P4v6','G4P4P4P6','P4p6'],
    rails:['Y4G4Y6G6Y4G4Y6G6','P4V4P4P4V4P4P6P4P6V6']},
  // 7
  {waveTier:'peaked', rows:['Y4P4Y6V6','p4V4p4v4','v4G4y4V4','G4P4Y6p4','Y4Y4G4'],
    rails:['P4Y4Y6P4Y4P4P4Y6P4Y4Y4','V4G4G4V4G4V4V6V4']},
  // 8
  {waveTier:'threshold', rows:['G6G6P4Y4','G6Y4p4Y6','V4G4v4g4','y4G4Y4g4','p4y6Y4G4'],
    rails:['Y4V4Y4V4Y4Y6Y4Y6Y4','P4G6G6G6G4G4P4P4G4G4G4']},
  // 9
  {waveTier:'breather', rows:['V4Y4G6P6','P4P6V4Y4','G4G4Y4V4','p4P6V4G4','g4g6V4P6','P6'],
    rails:['Y4Y4G6G4Y4G4G6G4G4','P6V4P4P4V4V4P6V4P6P6P6V4']},
  // 10
  {waveTier:'peaked', rows:['V6Y4Y4P4','V4Y4P6V4','y4V4G4V4','v4P6V4Y4','G4g4V6v4','p4G4'],
    rails:['Y4Y4G4G4Y4Y4Y4G4G4','V6P6P6V4V4V4P4V6V4V4P4V4V4']},
  // 11
  {waveTier:'threshold', rows:['Y6Y6P8G6','Y4y8G6g6','v8V6V4v6','p6P8Y6V6','Y4p4G6Y8','G6Y4'],
    rails:['Y4G6Y8G6Y4Y6G6G6Y8Y4G6Y6Y6','P4V6P8P6V6V4V6V8P8']},
  // 12
  {waveTier:'peaked', rows:['Y6V6G4V4','P8Y4V6o8','Y4Y6O6G6','O4V4Y8P8','v8o6O6V4','g6o8y6'],
    rails:['G6V4V8P8V4G6V6P8V4G4V6','Y6O8O6O6Y8O4O6Y6Y4O8Y4Y6']},
  // 13
  {waveTier:'breather', rows:['G4Y8V4Y8','p4P4P6G6','G4P6O6O6','y6G6P6Y6','Y6G4P8Y6','G6G8V6O8'],
    rails:['Y8V4Y8O6O6Y6Y6Y6Y6V6O8','G4P4P4P6G6G4P6G6P6G4P8G6G8']},
  // 14
  {waveTier:'peaked', rows:['Y6P6G8O4','o8g8V4V8','y6P6y6O8','P6Y6O6p6','G6Y8g6G4','p6p6'],
    rails:['Y6G8Y6G8Y6Y6V8G6V4G6G4Y8','O4P6O8P6O8P6P6O6P6P6']},
  // 15
  {waveTier:'threshold', rows:['P8V6P6Y6','G8P6V8Y4','Y8Y6O6V8','y6Y4P6G4','P6g6P6Y4','Y6O8V6Y4','y4v4'],
    rails:['G8P8P6P6O6P6G6P6G4P6O8','V6Y6Y8Y6V8Y4Y6V8Y4Y4Y6V6Y4Y4V4']},
  // 16
  {waveTier:'breather', rows:['V4G6P6P4','o8V4P6P6','G6P8o6P6','p4P6P4P4','V6V4Y6P8','O6v4P6y6'],
    rails:['V4O8V4O6V6V4Y6O6V4Y6','G6P6P4P6P6G6P8P6P4P6P4P4P8P6']},
  // 17
  {waveTier:'peaked', rows:['Y4G8P6O6','o4P8o6Y4','G8G8Y4V8','Y6V8v6V6','g6O8Y6V6','Y4Y6Y6V6','g8'],
    rails:['Y4O6O4O6V8Y6V8Y4V6O8Y4Y6V6V6Y4V6Y6Y6','P6G8P8G8G8G6G8']},
  // 18
  {waveTier:'threshold', rows:['V6V6G6Y6','V4O8G6v6','o8G6g6G4','P4P8o8g6','O8G6P8Y6','G8o4G6G6','V6Y6Y6'],
    rails:['V6Y6V6G6V4G6V6G6G4G6G6Y6G6G8V6G6Y6Y6G6','O8P4O8P8O8O8O4P8']},
  // 19
  {waveTier:'peaked', rows:['O6V8V8G6','P8p6O4Y6','V6O4Y8O6','Y8G6P6g6','G6Y6V4G6','g6Y6o6Y6','G8G8'],
    rails:['V8P8V8V6P6Y6P6Y8Y6Y8V4Y6Y6','G6O4O4O6O6G6G6G6G6G6O6G8G8']},
  // 20
  {waveTier:'threshold', rows:['Y8G6P6O6','p6g6O6P6','V8P6O6G6','o6V8G6Y8','V8o6v8v4','V8P6O4y8','V8P8v8Y8'],
    rails:['G6P6O6P6G6O6P6P6O6G6O6G6O6P6O4P8','Y8V8V8Y8V8V8V4V8Y8V8V8Y8']},
  // 21
  {waveTier:'breather', rows:['V4O6Y8G6V8','V8V8G6g6v8','g6V4p6V8Y8','P8O6V8V8V8','G6V8V4O6P6','Y8V8V8'],
    rails:['O6G6G6G6G6P6P8O6G6O6P6','V4Y8V8V8V8V8V4Y8V8V8V8V8V8V4Y8V8V8']},
  // 22
  {waveTier:'peaked', rows:['Y6V4G8O8Y8','p6P6O8P4G8','V4Y8P4P6o8','G6P8V8v8V4','G6O8Y8V8V4','V6G8P4P4v8'],
    rails:['V4P6P6P4Y6Y8P4V4Y8P6V8V4V8P8V8Y8V4V6P4P4V8','G8O8O8G8O8G6G6G8O8']},
  // 23
  {waveTier:'threshold', rows:['G6Y8P6G8P6','O6O6P6O4p6','P8O8O6Y8G8','y8G8O8Y8O6','o8V6O8o6G8','g8V8v6O8'],
    rails:['P6O6O6P6O4P6P6O8O6P8O8O6O8V6O6O8V8O8V6','G6Y8G8Y8G8G8Y8Y8G8G8']},
  // 24
  {waveTier:'peaked', rows:['O4G8Y8P8V4','G8P8v8g8Y8','O8Y8G6v6O8','o4O8V8V6g8','O8v6v8P8O8','p4P8O8P8O8','y8'],
    rails:['V4O4Y8V8Y8O4O8V8O8V6Y8O8V6V8O8O8O8O8V6Y8','P8G8G8P8G6G8G8P8P8P8P4']},
  // 25
  {waveTier:'breather', rows:['O8P4Y4O8O6','v6y8O8Y8O8','Y8O8V6O8V8','O8o8O8Y8V6','v6O8O8V6G6','G6V6P6G6O8','p8V6'],
    rails:['V6P4V8V6V6V6G6V6P6V6V6G6P8G6','Y4O8O8O8Y8Y8O8O8O8O6O8Y8O8Y8O8O8O8O8']},
  // 26
  {waveTier:'peaked', rows:['G8Y8Y8O8V8','P8p8O4P8P8','P4g4P8P4P4','p8P8P8O8Y6','P8P8y8g6P6','Y8v6V4O4P8','g4'],
    rails:['O8Y8V8O4Y8Y6Y8O8V6O4V4Y8','G8P8P8P4G4P8P8P8P8P8P4P8P8P8P4P6G6P8G4']},
  // 27
  {waveTier:'threshold', rows:['Y8P6Y6O8V8','Y6Y6Y6g6Y6','P6V8V8Y6o8','y6V8Y6O8V8','V8y6O8Y8O8','g4Y6Y8Y6Y6','G8P6Y8'],
    rails:['Y8P6Y6Y6Y6Y6G6Y6P6Y6Y6Y6Y6Y8G4Y6Y8Y6Y6G8P6Y8','O8V8V8V8O8V8O8V8V8O8O8']},
  // 28
  {waveTier:'peaked', rows:['G4P4Y4P8Y6','o6V8P6V8Y6','Y8Y6p8O8P6','Y8P8O4p6Y4','G8Y6v8Y4G8','o8y8y8Y8Y4','p8G4P8g8'],
    rails:['G4O6V8V8O4G8O8V8G8O8G8G4','P4Y6P8P6Y4Y6Y8P8Y6P6P8Y8P6Y4Y6Y4Y8Y8Y8Y4P8P8']},
  // 29
  {waveTier:'threshold', rows:['G6O8V8P6O8','G6P8O8O8y6','O8Y6O8P6O8','G6O8o8o8V8','P6P4O8V8o8','Y6O4V8O8O8','y4G6G6O8G6'],
    rails:['G6P6G6P8Y6Y6P6G6P6P4Y6Y4G6G6G6','O8V8O8O8O8O8O8O8O8O8O8V8O8V8O8O4V8O8O8O8']},
  // 30
  {waveTier:'peaked', rows:['V8O8P8O8V8','p8P8Y6P4P4','p8g8P6Y6G6','G8P8P8G6P8','V4o8g8G4V8','P8Y6g8G4o4','y6O8O8G6P4','v4'],
    rails:['O8P8P8O8V8P8P4V8P4P8P6P8P8V4P8O8V8O8O4P8P4V4O8','Y6G8Y6G8G6G8G6Y6G4G4Y6G8G6']},
];

export function recipe(level: number) {
  const {rows, rails, waveTier} = levels[level-1];
  const cols = rows[0].length / 2;
  const board: Tray[] = [];
  rows.forEach((line,row) => {
    for (let i=0; i<line.length; i+=2) {
      const col=i/2, c=line[i], color=flavors.indexOf(c.toUpperCase());
      const dir: Direction = c===c.toUpperCase() ? 0 : col<cols/2 ? -1 : 1;
      board.push({id:board.length, col, row, dir, color, cap:Number(line[i+1]), moved:-100});
    }
  });
  const lanes = rails.map(line => {
    const lane: number[] = [];
    for (let i=0; i<line.length; i+=2)
      for(let j=0; j<Number(line[i+1]); j++) lane.push(flavors.indexOf(line[i]));
    return lane;
  });
  return {cols, board, lanes, waveTier};
}
