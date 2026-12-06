(()=>{
const form=document.getElementById('montraLookupForm'),field=document.getElementById('montraAddress'),submit=form.querySelector('button[type="submit"]'),status=document.getElementById('montraLookupStatus'),results=document.getElementById('montraLookupResults');
let latest=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=v=>{const n=Number(v);if(!Number.isFinite(n)||n<=0)return '—';return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:n>=1e6?'compact':'standard',maximumFractionDigits:n<.01?8:2}).format(n)};
const count=v=>v==null?'—':Number(v).toLocaleString('en-US');
const rows=(v,key)=>Array.isArray(v?.[key])?v[key]:Array.isArray(v)?v:[];
function render(payload,address){
 const t=payload.token?.token||payload.token||{},holders=payload.holders||{},trades=payload.trades||{},candles=payload.candles||{},holderRows=rows(holders,'holders'),tradeRows=rows(trades,'trades'),candleRows=rows(candles,'candles');
 const holderCount=t.holders??holders.count??null,top10=holders.top10Pct??holders.top10_pct??null;
 latest={payload,t,holders,trades,candles,address};
 const metrics=[['PRICE USD',usd(t.priceUsd)],['MARKET CAP',usd(t.marketCapUsd)],['24H VOLUME',usd(t.volume24hUsd)],['HOLDERS',count(holderCount)],['SWAPS',count(t.swaps)],['TOP 10 SHARE',top10==null?'—':Number(top10).toFixed(2)+'%']];
 const metricHtml=metrics.map(([label,value])=>'<div><small>'+label+'</small><strong>'+esc(value)+'</strong></div>').join('');
 const meta=[['Holder records',holderRows.length],['Recent trades',tradeRows.length],['Hourly candles',candleRows.length]];
 const metaHtml=meta.map(([label,value])=>'<div class="montra-data-count"><strong>'+count(value)+'</strong><small>'+label+'</small></div>').join('');
 const name=esc(t.name||t.symbol||'Indexed token'),symbol=esc(t.symbol||''),addr=esc(t.address||address);
 results.innerHTML='<section class="montra-intelligence-panel"><div class="token-result-heading"><div><span class="console-index">MONTRA INDEXER · TOKEN SNAPSHOT</span><h3>'+name+' <small>'+symbol+'</small></h3><p class="token-result-address">'+addr+'</p></div><span class="token-result-source">MONTRA API</span></div><div class="token-metrics-grid">'+metricHtml+'</div><div class="montra-data-counts">'+metaHtml+'</div><div class="token-result-footer"><small>Source: Montra public indexer · '+esc(new Date(payload.fetchedAt||Date.now()).toLocaleString())+'<br>Values are displayed only when returned by the source. Indexer data is not an audit.</small><button type="button" id="analyzeMontraWorkspace" class="research-primary">Analyze with Liminal ↗</button></div></section><section class="montra-raw-sections"><details><summary>Holder records · '+holderRows.length+'</summary><pre>'+esc(JSON.stringify(holders,null,2))+'</pre></details><details><summary>Recent trades · '+tradeRows.length+'</summary><pre>'+esc(JSON.stringify(trades,null,2))+'</pre></details><details><summary>Hourly candles · '+candleRows.length+'</summary><pre>'+esc(JSON.stringify(candles,null,2))+'</pre></details><details><summary>Indexer health</summary><pre>'+esc(JSON.stringify(payload.indexer??null,null,2))+'</pre></details></section>';
 results.hidden=false;
 document.getElementById('analyzeMontraWorkspace').addEventListener('click',()=>{const d=latest;const prompt='Analyze this Elysium token using a timestamped Montra public indexer snapshot. This is indexed data, not an audit or a guarantee of current on-chain state. Fetched: '+d.payload.fetchedAt+'\nToken: '+JSON.stringify(d.t)+'\nHolder response: '+JSON.stringify(d.holders)+'\nRecent trades: '+JSON.stringify(d.trades)+'\nHourly candles: '+JSON.stringify(d.candles)+'\nIndexer health: '+JSON.stringify(d.payload.indexer)+'. Separate confirmed fields from interpretation and unknowns. Flag missing values. Do not infer contract safety, ownership renunciation, taxes, honeypot status, or audit status.';location.href='/?prompt='+encodeURIComponent(prompt)+'#prompt';});
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const address=field.value.trim();
 if(!/^0x[a-fA-F0-9]{40}$/.test(address)){field.setCustomValidity('Enter a valid EVM contract address.');field.reportValidity();return;}field.setCustomValidity('');
 submit.disabled=true;submit.textContent='Loading…';status.textContent='Fetching token data from the Montra public indexer…';results.hidden=true;results.innerHTML='';
 try{const response=await fetch('/api/montra-intelligence?address='+encodeURIComponent(address),{headers:{Accept:'application/json'},cache:'no-store'});const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Montra data is unavailable.');render(payload,address);status.textContent='Montra data loaded. Review the source records and timestamp below.';}
 catch(error){status.textContent=error.message||'Unable to load Montra data. Check the address and try again.';}
 finally{submit.disabled=false;submit.textContent='Load Montra data ↗';}
});
field.addEventListener('input',()=>field.setCustomValidity(''));
})();
