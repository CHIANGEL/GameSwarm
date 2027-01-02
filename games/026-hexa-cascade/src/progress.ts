import { SaveManager } from '../../../shared/save-sdk';
import { stars } from './core/simulation';
import type { CoreState } from './core/types';

const rewards=[0,100,250,500];
const empty=Array(30).fill(0).join(',');
const defaults={currentLevel:1,highestUnlockedLevel:1,completed:0,bestScore:0,bestChain:0,
  soundEnabled:true,hapticsEnabled:true,tutorialCompleted:false,tutorialVersion:0,fast:false,
  bestStars:empty,bestCleared:empty,coins:0};
export type Progress=typeof defaults;
export const bound=(n:number)=>Number.isFinite(n)?Math.max(1,Math.min(30,Math.trunc(n))):1;

// The SDK accepts primitive fields only. Keep the v1 envelope and index by level.
function records(raw:string,max:number){
  const values=raw.split(',',30).map(Number);
  return Array.from({length:30},(_,i)=>Number.isSafeInteger(values[i])?Math.max(0,Math.min(values[i],max)):0);
}
export const save=new SaveManager<Progress>({
  gameId:'026-hexa-cascade',schemaVersion:1,defaults,
  normalize(p){
    p.currentLevel=bound(p.currentLevel);
    p.highestUnlockedLevel=Math.max(p.currentLevel,bound(p.highestUnlockedLevel));
    p.bestScore=Math.max(0,Math.floor(p.bestScore));
    const ranks=records(p.bestStars,3);
    p.bestStars=ranks.join(',');
    p.bestCleared=records(p.bestCleared,Number.MAX_SAFE_INTEGER).join(',');
    // There are no spendable items. Highest ranks uniquely determine the wallet.
    p.coins=ranks.reduce((n,rank)=>n+rewards[rank],0);
    return p;
  }
});

export function ledger(){
  const p=save.get();
  const bestStars=p.bestStars.split(',').map(Number);
  return {coins:p.coins,totalStars:bestStars.reduce((n,x)=>n+x,0),highestUnlockedLevel:p.highestUnlockedLevel,
    bestStars,bestCleared:p.bestCleared.split(',').map(Number)};
}

export function recordResult(s:CoreState){
  const p=save.get(),i=s.level-1;
  const {bestStars,bestCleared}=ledger();
  const won=s.status==='won',previous=bestStars[i];
  bestCleared[i]=Math.max(bestCleared[i],s.score);
  if(won)bestStars[i]=Math.max(previous,stars(s));
  save.patch({bestStars:bestStars.join(','),bestCleared:bestCleared.join(','),
    highestUnlockedLevel:Math.max(p.highestUnlockedLevel,bound(s.level+Number(won))),
    completed:won?Math.max(s.level,p.completed):p.completed,
    bestScore:Math.max(p.bestScore,s.score),bestChain:Math.max(p.bestChain,s.bestChain),
    tutorialCompleted:true,tutorialVersion:4});
  return {earnedCoins:rewards[bestStars[i]]-rewards[previous],upgraded:previous>0 && previous<bestStars[i]};
}
