// AGPL-3.0-only. Game units only; never format Billing with this helper.
const whole=new Intl.NumberFormat('en-US');
const fraction=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function fed(amount){
  const cents=Math.round(amount*100);
  return (cents%100 ? fraction : whole).format(cents/100)+' FED';
}
export const oldMoney=text=>text.replace(/\$([\d,]+(?:\.\d{1,2})?)/g,(_,n)=>fed(Number(n.replaceAll(',',''))));
