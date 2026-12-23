// AGPL-3.0-only
// Provisional simulation terms: 30 school days/month, daily in arrears.
export function holdings(day,months=12,daily=2){
  if(![6,12].includes(months)||!Number.isSafeInteger(daily)||daily<=0)throw Error('Invalid lease');
  return {ounces:5000,purchased:0,cost:0,income:0,months,daily,start:day,paidThrough:day,end:day+30*months};
}
export function settleLease(s,day){
  const through=Math.min(day,s.end);
  if(through<=s.paidThrough)return 0;
  const due=(through-s.paidThrough)*s.daily*s.ounces;
  s.income+=due;s.paidThrough=through;return due;
}
// No player command can debit trust funds. Called only on a sandbox copy.
export function addSilver(fund,n,price,day){
  const s=fund.silver,total=n*price;
  if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(price)||price<1||!Number.isSafeInteger(total)||
     day!==s.paidThrough||day>=s.end||total>fund.cash)throw Error('Invalid purchase');
  fund.cash-=total;s.ounces+=n;s.purchased+=n;s.cost+=total;
}
export function valuation(s,price){
  return {value:price==null?null:s.ounces*price,average:s.purchased?s.cost/s.purchased:null,
    gain:s.purchased&&price!=null?s.purchased*price-s.cost:null};
}
