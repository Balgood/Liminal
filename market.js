const rows=document.getElementById('marketRows');
const mobileList=document.getElementById('marketMobileList');
const statusEl=document.getElementById('marketStatus');
const errorEl=document.getElementById('marketError');
const refreshButton=document.getElementById('marketRefresh');
const memoryHistory=new Map();
let loading=false;
const money=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';if(n===0)return '$0.00';if(n<0.000001)return '$'+n.toFixed(10);if(n<0.01)return '$'+n.toFixed(6);if(n<1)return '$'+n.toFixed(4);return '$'+n.toLocaleString('en-US',{maximumFractionDigits:2});};
const compact=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(n);};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function chartFrame(token,compact=false){if(!token.address)return '<div class="market-chart-empty">Price feed unavailable</div>';return '<div class="market-chart-plot'+(compact?' market-chart-plot-mobile':'')+'" data-token="'+esc(token.address.toLowerCase())+'"><span class="market-chart-loading">Preparing price chart…</span></div>';}
function tokenCell(token,index){const logo=token.icon?'<img src="'+esc(token.icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'">':'';const fallback='<span class="market-token-fallback" '+(token.icon?'style="display:none"':'')+'>'+esc((token.symbol||'?').slice(0,2).toUpperCase())+'</span>';return '<div class="market-token"><span class="market-rank">'+String(index+1).padStart(2,'0')+'</span><span class="market-token-icon">'+logo+fallback+'</span><span class="market-token-name"><strong>'+esc(token.name||token.symbol)+'</strong><small>'+esc(token.symbol)+' · Elysium</small></span></div>';}
function readHistory(key){
 const cached=memoryHistory.get(key);
 if(cached?.length)return cached.slice();
 try{
  const stored=JSON.parse(window.localStorage.getItem(key)||'[]');
  if(Array.isArray(stored)){const clean=stored.filter(p=>Number(p.time)>0&&Number(p.price)>0&&Number.isFinite(Number(p.price)));memoryHistory.set(key,clean);return clean.slice();}
 }catch{}
 return [];
}
function savePriceSnapshot(token){
 const address=String(token.address||'').toLowerCase(),price=Number(token.priceUsd);
 if(!address||!Number.isFinite(price)||price<=0)return;
 const key='liminal-market-history-'+address,now=Date.now(),history=readHistory(key),last=history[history.length-1];
 if(!last||now-Number(last.time)>=45000){
  history.push({time:now,price});
  const cutoff=now-48*60*60*1000,trimmed=history.filter(p=>Number(p.time)>=cutoff).slice(-120);
  memoryHistory.set(key,trimmed);
  try{window.localStorage.setItem(key,JSON.stringify(trimmed));}catch{}
 }
}
function drawCandlestickChart(container,history){
 let prices=history.map(p=>({time:Number(p.time)||0,price:Number(p.price)})).filter(p=>p.time>0&&Number.isFinite(p.price)&&p.price>0).slice(-48);
 if(!prices.length){container.innerHTML='<span class="market-chart-empty">Waiting for price feed…</span>';return;}
 if(prices.length===1)prices=[{time:prices[0].time-60000,price:prices[0].price},prices[0]];
 const candles=prices.map((point,i)=>{const previous=i?prices[i-1].price:point.price;return {open:previous,close:point.price,high:Math.max(previous,point.price),low:Math.min(previous,point.price)};});
 const width=320,height=150,pad=14,values=candles.flatMap(c=>[c.high,c.low,c.open,c.close]),min=Math.min(...values),max=Math.max(...values),spread=max-min,range=spread||Math.max(Math.abs(max)*.002,1e-10),floor=min-range*.08,ceiling=max+range*.08;
 const y=value=>height-pad-(value-floor)/(ceiling-floor)*(height-pad*2);
 const slot=(width-pad*2)/candles.length,bodyWidth=Math.max(3,Math.min(9,slot*.58));
 const points=candles.map((c,i)=>(pad+i*slot+slot/2).toFixed(1)+','+y(c.close).toFixed(1)).join(' ');
 const grid=[.25,.5,.75].map(v=>'<line x1="'+pad+'" y1="'+(pad+v*(height-pad*2)).toFixed(1)+'" x2="'+(width-pad)+'" y2="'+(pad+v*(height-pad*2)).toFixed(1)+'" stroke="rgba(190,160,220,.13)" stroke-dasharray="3 5"/>').join('');
 const shapes=candles.map((c,i)=>{const x=pad+i*slot+slot/2,up=c.close>=c.open,color=up?'#62e7cd':'#ff79c7',top=y(Math.max(c.open,c.close)),bottom=y(Math.min(c.open,c.close)),bodyHeight=Math.max(2,bottom-top);return '<line x1="'+x.toFixed(1)+'" y1="'+y(c.high).toFixed(1)+'" x2="'+x.toFixed(1)+'" y2="'+y(c.low).toFixed(1)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-bodyWidth/2).toFixed(1)+'" y="'+top.toFixed(1)+'" width="'+bodyWidth.toFixed(1)+'" height="'+bodyHeight.toFixed(1)+'" rx="1" fill="'+color+'"/>';}).join('');
 container.innerHTML='<svg class="market-price-svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Candlestick chart from sampled live token prices">'+grid+'<polyline points="'+points+'" fill="none" stroke="#d9c4ff" stroke-width="1.4" opacity=".7" stroke-linejoin="round" stroke-linecap="round"/>'+shapes+'</svg><span class="market-chart-range">LIVE PRICE SAMPLES</span>';
}
function renderTokenCharts(data){
 data.forEach(savePriceSnapshot);
 const latest=new Map(data.map(token=>[String(token.address||'').toLowerCase(),Number(token.priceUsd)]));
 document.querySelectorAll('.market-chart-plot[data-token]').forEach(node=>{
  const key='liminal-market-history-'+node.dataset.token,current=latest.get(node.dataset.token);
  let history=readHistory(key);
  if(history.length<2&&Number.isFinite(current)&&current>0){
   const first=history[0],seed=first?Number(first.price):current;
   history=[{time:Date.now()-60000,price:seed},{time:Date.now(),price:current}];
  }
  drawCandlestickChart(node,history);
 });
}
function render(data){
 if(!Array.isArray(data)||!data.length)throw new Error('No Elysium token pairs were returned by DexScreener.');
 rows.innerHTML=data.map((t,i)=>{const change=Number(t.change24h)||0,cls=change>0?'up':change<0?'down':'flat';return '<tr><td>'+tokenCell(t,i)+'</td><td class="market-number">'+money(t.priceUsd)+'</td><td><span class="market-change '+cls+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></td><td class="market-number market-volume">'+compact(t.volume24h)+'</td><td class="market-number">'+compact(t.liquidity)+'</td><td class="market-number">'+compact(t.marketCap||t.fdv)+'</td><td class="market-chart-cell">'+chartFrame(t)+'</td></tr>';}).join('');
 mobileList.innerHTML=data.map((t,i)=>{const change=Number(t.change24h)||0,cls=change>0?'up':change<0?'down':'flat';return '<a class="market-mobile-card" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer"><div class="market-mobile-top">'+tokenCell(t,i)+'<span class="market-change '+cls+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></div><div class="market-mobile-stats"><span><small>PRICE</small><strong>'+money(t.priceUsd)+'</strong></span><span><small>24H VOLUME</small><strong>'+compact(t.volume24h)+'</strong></span><span><small>LIQUIDITY</small><strong>'+compact(t.liquidity)+'</strong></span><span><small>MARKET CAP</small><strong>'+compact(t.marketCap||t.fdv)+'</strong></span></div><div class="market-mobile-chart-wrap">'+chartFrame(t,true)+'</div><span class="market-mobile-chart">Live sampled price · Tap to open DexScreener ↗</span></a>';}).join('');
 renderTokenCharts(data);
 statusEl.textContent='Live · Updated '+new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
 errorEl.hidden=true;
}
async function loadMarket(){
 if(loading)return;
 loading=true;refreshButton.disabled=true;refreshButton.classList.add('is-loading');statusEl.textContent='Updating market data';
 try{
  const response=await fetch('/api/elysium-market',{headers:{Accept:'application/json'},cache:'no-store'});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.error||'Market data is temporarily unavailable.');
  render(payload.tokens);
 }catch(error){
  statusEl.textContent='Market feed unavailable';errorEl.hidden=false;errorEl.textContent=error.message||'Unable to load market data.';
  if(!rows.querySelector('tr'))rows.innerHTML='<tr><td colspan="7" class="market-empty">Market data is temporarily unavailable.</td></tr>';
 }finally{loading=false;refreshButton.disabled=false;refreshButton.classList.remove('is-loading');}
}
refreshButton.addEventListener('click',loadMarket);
loadMarket();
setInterval(loadMarket,60000);
