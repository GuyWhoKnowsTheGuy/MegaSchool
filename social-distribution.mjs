// AGPL-3.0-only • node social-distribution.mjs • Synthetic aggregates only.
import {initializeSocial} from './social.mjs';

const round=x=>Number(x.toFixed(4));
function moments(){
  let n=0,sum=0,squares=0;
  return {
    add(x){n++;sum+=x;squares+=x*x},
    summary(){
      if(!n)return {n,mean:null,sd:null};
      const mean=sum/n;
      return {n,mean:round(mean),sd:round(Math.sqrt(Math.max(0,squares/n-mean*mean)))};
    }
  };
}

function distribution(){
  const values=moments(),counts=Array(10).fill(0);
  const residual=moments(),low=moments(),high=moments(),interior=moments();
  let at1=0,at10=0;
  return {
    add(value,center){
      values.add(value);
      counts[Math.round(value)-1]++;
      if(value===1)at1++;
      if(value===10)at10++;
      if(center===undefined)return;
      const error=value-center;
      residual.add(error);
      if(center<=2)low.add(error);
      if(center>=9)high.add(error);
      if(center>=5 && center<=6)interior.add(error);
    },
    summary(){
      const stats=values.summary();
      const percentages=counts.map(n=>round(100*n/stats.n));
      const radioFace=counts.slice(0,4).reduce((a,b)=>a+b,0);
      const row={...stats,at1,at10,counts,percentages,radioFace,five:counts[4]};
      if(residual.summary().n)Object.assign(row,{
        residual:residual.summary(),lowResidual:low.summary(),
        interiorResidual:interior.summary(),highResidual:high.summary()
      });
      return row;
    }
  };
}

export function experiment(cohorts=4096){
  const boys=distribution(),girls=distribution(),boyToGirl=distribution(),girlToBoy=distribution();
  for(let seed=0;seed<cohorts;seed++){
    const people=Array.from({length:32},(_,i)=>({npc:true,name:`Synthetic ${i}`}));
    initializeSocial(people,seed);
    for(const {social:a} of people){
      const boy=a.role==='boy';
      (boy?boys:girls).add(a.general);
      const direction=boy?boyToGirl:girlToBoy;
      for(const {social:b} of people){
        if(a.role!==b.role)direction.add(a.perceptions[b.key],b.general);
      }
    }
  }
  return {boys:boys.summary(),girls:girls.summary(),boyToGirl:boyToGirl.summary(),girlToBoy:girlToBoy.summary()};
}

if(import.meta.main){
  console.log('4096 synthetic cohorts × 32, seeds 0–4095. General N(5, SD 1.5); observer → subject N(subject general, SD 1.5).');
  console.log('Stored tenths: population SD; at1/at10 include clipping and rounding. Counts and percentages: nearest 1–10, ties up.');
  console.log('Radio Face (1–4) and 5 are separate reporting counts only, not votes or community scores.');
  console.log('Residual = observation − subject general; low/interior/high subject centers: ≤2 / 5–6 / ≥9.');
  for(const [group,row] of Object.entries(experiment()))console.log(group,JSON.stringify(row));
}
