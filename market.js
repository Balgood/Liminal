const rows=document.getElementById('marketRows');
const mobileList=document.getElementById('marketMobileList');
const statusEl=document.getElementById('marketStatus');
const errorEl=document.getElementById('marketError');
const refreshButton=document.getElementById('marketRefresh');
const money=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';if(n===0)return '$0.00';if(n<0.000001)return '$'+n.toFixed(10);if(n<0.01)return '$'+n.toFixed(6);if(n<1)return '$'+n.toFixed(4);return '$'+n.toLocaleString('en-US',{maximumFractionDigits:2});};
const compact=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(n);};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function chartFrame(token,compact=false){if(!token.address)return '<div class="market-chart-empty">Price history unavailable</div>';return '<div class="market-chart-plot'+(compact?' market-chart-plot-mobile':'')+'" data-token="'+esc(token.address.toLowerCase())+'"><span class="market-chart-loading">Collecting live price history…</span></div>';}
function tokenCell(token,index){const change=Number(token.change24h)||0;const logo=token.icon?'<img src="'+esc(token.icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'">':'';const fallback='<span class="market-token-fallback" '+(token.icon?'style="display:none"':'')+'>'+esc((token.symbol||'?').slice(0,2).toUpperCase())+'</span>';return '<div class="market-token"><span class="market-rank">'+String(index+1).padStart(2,'0')+'</span><span class="market-token-icon">'+logo+fallback+'</span><span class="market-token-name"><strong>'+esc(token.name||token.symbol)+'</strong><small>'+esc(token.symbol)+' · Elysium</small></span></div>';}

function savePriceSnapshot(token){
 try{
  const key='liminal-market-history-'+String(token.address||'').toLowerCase();
  const now=Date.now(),price=Number(token.priceUsd);
  if(!key.endsWith('-')&&Number.isFinite(price)&&price>0){
   const history=JSON.parse(localStorage.getItem(key)||'[]');
   if(!history.length||now-history[history.length-1].time>=45000){
    history.push({time:now,price});
    const cutoff=now-48*60*60*1000;
    localStorage.setItem(key,JSON.stringify(history.filter(p=>p.time>=cutoff).slice(-120)));
   }
  }
 }catch{}
}
function drawPriceChart(container,history){
 const points=history.map(p=>Number(p.price)).filter(v=>Number.isFinite(v)&&v>0);
 if(points.length<2){container.innerHTML='<span class="market-chart-empty">Collecting live price history…</span>';return;}
 const width=320,height=150,pad=8,min=Math.min(...points),max=Math.max(...points),range=max-min||Math.max(max*.01,1e-12);
 const coords=points.map((v,i)=>[pad+i/(points.length-1)*(width-pad*2),height-pad-(v-min)/range*(height-pad*2)]);
 const line=coords.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
 const area=line+' L'+coords[coords.length-1][0].toFixed(1)+','+(height-pad)+' L'+coords[0][0].toFixed(1)+','+(height-pad)+' Z';
 const rising=points[points.length-1]>=points[0],color=rising?'#62e7cd':'#ff79c7';
 container.innerHTML='<svg class="market-price-svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Live token price history"><path d="'+area+'" fill="'+color+'" fill-opacity=".12"/><path d="'+line+'" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="market-chart-range">LIVE</span>';
}
function renderTokenCharts(data){
 data.forEach(savePriceSnapshot);
 const latest=new Map(data.map(token=>[String(token.address||'').toLowerCase(),Number(token.priceUsd)]));
 document.querySelectorAll('[data-token]').forEach(node=>{
  const key='liminal-market-history-'+node.dataset.token;
  try{
   const history=JSON.parse(localStorage.getItem(key)||'[]');
   const current=latest.get(node.dataset.token);
   if(history.length<2&&Number.isFinite(current)&&current>0){
    const seed=history.length?Number(history[0].price):current;
    drawPriceChart(node,[{price:seed},{price:current}]);
    const label=node.querySelector('.market-chart-range');
    if(label)label.textContent='LIVE · BUILDING HISTORY';
   }else drawPriceChart(node,history);
  }catch{node.innerHTML='<span class="market-chart-empty">Price data unavailable</span>';}
 });
}
function render(data){if(!Array.isArray(data)||!data.length)throw new Error('No Elysium token pairs were returned by DexScreener.');const desktop=data.map((t,i)=>{const change=Number(t.change24h)||0;const cls=change>0?'up':change<0?'down':'flat';return '<tr><td>'+tokenCell(t,i)+'</td><td class="market-number">'+money(t.priceUsd)+'</td><td><span class="market-change '+cls+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></td><td class="market-number market-volume">'+compact(t.volume24h)+'</td><td class="market-number">'+compact(t.liquidity)+'</td><td class="market-number">'+compact(t.marketCap||t.fdv)+'</td><td class="market-chart-cell">'+chartFrame(t)+'</td></tr>';}).join('');rows.innerHTML=desktop;mobileList.innerHTML=data.map((t,i)=>{const change=Number(t.change24h)||0;const cls=change>0?'up':change<0?'down':'flat';return '<a class="market-mobile-card" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer"><div class="market-mobile-top">'+tokenCell(t,i)+'<span class="market-change '+cls+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></div><div class="market-mobile-stats"><span><small>PRICE</small><strong>'+money(t.priceUsd)+'</strong></span><span><small>24H VOLUME</small><strong>'+compact(t.volume24h)+'</strong></span><span><small>LIQUIDITY</small><strong>'+compact(t.liquidity)+'</strong></span><span><small>MARKET CAP</small><strong>'+compact(t.marketCap||t.fdv)+'</strong></span></div><div class="market-mobile-chart-wrap">'+chartFrame(t,true)+'</div><span class="market-mobile-chart">Live price history · Tap to open market ↗</span></a>';}).join('');statusEl.textContent='Live · Updated '+new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});errorEl.hidden=true;renderTokenCharts(data);}
async function loadMarket(){refreshButton.disabled=true;refreshButton.classList.add('is-loading');statusEl.textContent='Updating market data';try{const response=await fetch('/api/elysium-market',{headers:{Accept:'application/json'}});const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Market data is temporarily unavailable.');render(payload.tokens);}catch(error){statusEl.textContent='Market feed unavailable';errorEl.hidden=false;errorEl.textContent=error.message||'Unable to load market data.';if(!rows.querySelector('tr'))rows.innerHTML='<tr><td colspan="7" class="market-empty">Market data is temporarily unavailable.</td></tr>';}finally{refreshButton.disabled=false;refreshButton.classList.remove('is-loading');}}
refreshButton.addEventListener('click',loadMarket);
loadMarket();
setInterval(loadMarket,60000);