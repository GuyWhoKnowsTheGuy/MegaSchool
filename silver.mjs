// AGPL-3.0-only. Fictional money is stored in hundredths of FED.
const hour=3600000;
async function fetchSpot(){
  const res=await fetch('https://api.gold-api.com/price/XAG',{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!res.ok)throw Error('Unavailable');
  return res.json();
}
// One server-wide time series, never per school or per visitor. Keep source time.
export function market(db,source=fetchSpot,clock=Date.now){
  db.exec('CREATE TABLE IF NOT EXISTS silver_quotes(slot INTEGER PRIMARY KEY, stamp INTEGER UNIQUE, price INTEGER)');
  const last=db.prepare('SELECT * FROM silver_quotes ORDER BY slot DESC LIMIT 1');
  const history=db.prepare('SELECT stamp,price FROM silver_quotes ORDER BY slot DESC LIMIT 720');
  const insert=db.prepare('INSERT OR IGNORE INTO silver_quotes VALUES(?,?,?)');
  let retry=0,busy=false;
  return {
    async refresh(){
      const now=clock(),slot=Math.floor(now/hour);
      if(busy||now<retry||last.get()?.slot===slot)return;
      busy=true;retry=now+300000;
      try{
        const q=await source(),stamp=Date.parse(q.updatedAt),price=Math.round(q.price*100);
        if(q.symbol!=='XAG'||q.currency!=='USD'||!Number.isFinite(q.price)||price<1||price>100000000||
          typeof q.updatedAt!=='string'||!Number.isFinite(stamp)||stamp>clock()+60000||stamp<now-hour||stamp<=(last.get()?.stamp??-1))return;
        insert.run(slot,stamp,price);retry=0;
      }catch{/* Keep the last verified quote through feed outages. */}
      finally{busy=false}
    },
    read(){
      const points=history.all().reverse().map(row=>[row.stamp,row.price]);
      return {points,stale:!points.length||clock()-points.at(-1)[0]>hour};
    }
  };
}
export * from './public/lease.js';
