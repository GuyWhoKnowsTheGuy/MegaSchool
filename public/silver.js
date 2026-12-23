// AGPL-3.0-only
import {fed} from './fed.js';
import {valuation,addSilver,holdings} from './lease.js';
const money=n=>fed(n/100), date=t=>new Date(t).toLocaleString(), count=n=>n.toLocaleString('en-US');
const yieldText=(daily,price)=>`${(daily*36000/price).toFixed(2)}% per school year`;
export function showSilver({el,btn,dialog,current}){
  const root=el('div','');root.className='silver';
  const line=(name,value)=>{
    const row=el('div','',root);row.className='bankRow';el('span',name,row);return el('b',value,row);
  };
  const hero=el('section','',root);hero.className='cashCard';
  el('span','Asset Trust · Silver holdings',hero);
  const amount=el('div','',hero),qty=el('span','',amount);
  const unit=btn('troy oz',()=>{tip.hidden=!tip.hidden;unit.setAttribute('aria-expanded',String(!tip.hidden))},amount);
  unit.className='oz';unit.setAttribute('aria-expanded','false');unit.setAttribute('aria-controls','oz-tip');
  const tip=el('p','A troy ounce is approximately 31.1 grams (slightly more than an ordinary ounce) and is the traditional unit of weight for precious metals such as silver, gold and platinum.',hero);
  tip.id='oz-tip';tip.hidden=true;
  const spot=line('Spot per troy oz','—'),value=line('Market value','—');
  const updated=el('small','Checking for a quote…',root);
  const chart=el('canvas','',root);chart.width=600;chart.height=230;chart.hidden=true;
  chart.setAttribute('aria-label','Silver price history in FED per troy ounce');
  const scrub=el('input','',root);scrub.type='range';scrub.min=0;scrub.hidden=true;scrub.setAttribute('aria-label','Explore hourly prices');
  const point=el('small','',root);
  const average=line('Average paid per oz','—'),gain=line('Unrealized gain / loss','—');
  el('small','The original 5,000 troy oz were endowed. Cost, gain and yield on cost cover purchases only. Market value is not spendable cash.',root);
  el('h3','Active lease',root);
  const term=line('Term',''),dates=line('School days',''),rate=line('Per oz per school day',''),income=line('Income received',''),yieldOnCost=line('Yield on cost','');
  el('small','Simulation only · 30 school days per lease month. Pays daily and rolls over on the same terms. The price chart uses real hours.',root);
  const sandbox=el('details','',root);el('summary','Try a purchase',sandbox);
  el('p','Practice only. Nothing is bought or deducted. Compare adding silver now with starting a new term.',sandbox);
  const select=el('select','',sandbox);select.setAttribute('aria-label','Practice lease');
  for(const [label,id] of [['Join current lease',0],['New 6-month lease',6],['New 12-month lease',12]])el('option',label,select).value=id;
  const n=el('input','',el('label','Additional troy oz ',sandbox));n.type='number';n.min=1;n.step=1;n.value=1;
  const estimate=el('p','',sandbox);
  let points=[],price=null,stale=true;
  function preview(){
    const {silver,cash}=current(),q=n.valueAsNumber;
    if(!price||stale){estimate.textContent='A current quote is needed.';return}
    if(!Number.isSafeInteger(q)||q<1){estimate.textContent='Enter a whole number of ounces, starting at 1.';return}
    const lease=+select.value?holdings(silver.paidThrough,+select.value,silver.daily):{...silver};
    const copy={silver:lease,cash};
    try{addSilver(copy,q,price,lease.paidThrough)}catch{estimate.textContent='Not enough available cash for this purchase.';return}
    estimate.textContent=`Cost: ${money(cash-copy.cash)} · Extra daily income: ${money(q*lease.daily)} · Through day ${lease.end}: ${money(q*lease.daily*(lease.end-lease.paidThrough))} · Yield on this purchase: ${yieldText(lease.daily,price)}.`;
  }
  n.oninput=select.onchange=preview;
  function render(){
    const s=current().silver,v=valuation(s,price);
    qty.textContent=count(s.ounces)+' ';
    spot.textContent=price?money(price):'—';value.textContent=price?money(v.value):'—';
    average.textContent=v.average?money(v.average):'Not purchased';gain.textContent=v.gain==null?'—':money(v.gain);
    term.textContent=s.months+' months';dates.textContent=`${s.start+1} – ${s.end}`;
    rate.textContent=money(s.daily);income.textContent=money(s.income);
    yieldOnCost.textContent=v.average?yieldText(s.daily,v.average):'—';preview();
  }
  function draw(){
    const i=+scrub.value,ctx=chart.getContext('2d'),values=points.map(p=>p[1]);
    const low=Math.min(...values),high=Math.max(...values),begin=points[0][0],end=points.at(-1)[0];
    const x=t=>begin===end?300:24+552*(t-begin)/(end-begin);
    const y=v=>high===low?115:189-146*(v-low)/(high-low);
    ctx.fillStyle='#143f3b';ctx.fillRect(0,0,600,230);ctx.fillStyle='#e6ffeb';ctx.font='bold 21px system-ui';
    ctx.fillText('High  '+money(high),20,27);ctx.fillText('Low  '+money(low),20,220);
    ctx.beginPath();ctx.lineWidth=4;ctx.strokeStyle='#74e6bd';
    points.forEach(([t,v],k)=>{if(!k||t-points[k-1][0]>5400000)ctx.moveTo(x(t),y(v));else ctx.lineTo(x(t),y(v))});ctx.stroke();
    for(const [t,v] of points)ctx.fillRect(x(t)-2,y(v)-2,4,4);
    const [t,v]=points[i];ctx.beginPath();ctx.arc(x(t),y(v),9,0,Math.PI*2);ctx.fillStyle='#ffcc61';ctx.fill();
    point.textContent=`${date(t)} · ${money(v)}`+(points.length===1?' · First reading. More points appear hourly.':'');
    scrub.setAttribute('aria-valuetext',point.textContent);
  }
  scrub.oninput=draw;
  chart.onclick=e=>{
    if(!points.length)return;
    const time=points[0][0]+(points.at(-1)[0]-points[0][0])*(e.offsetX/chart.clientWidth*600-24)/552;
    scrub.value=points.reduce((best,p,k)=>Math.abs(p[0]-time)<Math.abs(points[best][0]-time)?k:best,0);draw();
  };
  async function refresh(){
    if(!dialog.open||!root.isConnected)return;
    try{
      const response=await fetch('/silver.json',{signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error();
      const data=await response.json();
      stale=!data.points.length||data.stale;
      if(data.points.length){
        points=data.points;
        price=points.at(-1)[1];chart.hidden=false;scrub.hidden=points.length<2;
        scrub.max=points.length-1;scrub.value=points.length-1;draw();
      }
    }catch{stale=true}
    if(!dialog.open||!root.isConnected)return;
    updated.textContent=points.length?(stale?'Last verified · delayed · ':'Updated · ')+date(points.at(-1)[0]):'Awaiting the first verified price.';
    render();setTimeout(refresh,60000);
  }
  render();refresh();
}
