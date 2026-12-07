const rows=document.getElementById('marketRows');
const mobileList=document.getElementById('marketMobileList');
const statusEl=document.getElementById('marketStatus');
const errorEl=document.getElementById('marketError');
const refreshButton=document.getElementById('marketRefresh');
let loading=false;
const money=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';if(n===0)return '$0.00';if(n<0.000001)return '$'+n.toFixed(10);if(n<0.01)return '$'+n.toFixed(6);if(n<1)return '$'+n.toFixed(4);return '$'+n.toLocaleString('en-US',{maximumFractionDigits:2});};
const compact=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(n);};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function tokenCell(token,index){const logo=token.icon?'<img src="'+esc(token.icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'">':'';const fallback='<span class="market-token-fallback" '+(token.icon?'style="display:none"':'')+'>'+esc((token.symbol||'?').slice(0,2).toUpperCase())+'</span>';return '<div class="market-token"><span class="market-rank">'+String(index+1).padStart(2,'0')+'</span><span class="market-token-icon">'+logo+fallback+'</span><span class="market-token-name"><strong>'+esc(token.name||token.symbol)+'</strong><small>'+esc(token.symbol)+' · Elysium</small></span></div>';}
function render(data){
 if(!Array.isArray(data)||!data.length)throw new Error('No Elysium token pairs were returned by DexScreener.');
 rows.innerHTML=data.map((t,i)=>{const change=Number(t.change24h)||0,cls=change>0?'up':change<0?'down':'flat';return '<tr><td>'+tokenCell(t,i)+'</td><td class="market-number">'+money(t.priceUsd)+'</td><td><span class="market-change '+cls+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></td><td class="market-number market-volume">'+compact(t.volume24h)+'</td><td class="market-number">'+compact(t.liquidity)+'</td><td class="market-number">'+compact(t.marketCap||t.fdv)+'</td></tr>';}).join('');
 mobileList.innerHTML=data.map((t,i)=>{const change=Number(t.change24h)||0,cls=change>0?'up':change<0?'down':'flat';return '<a class="market-mobile-card" href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer"><div class="market-mobile-top">'+tokenCell(t,i)+'<span class="market-change '+cls+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></div><div class="market-mobile-stats"><span><small>PRICE</small><strong>'+money(t.priceUsd)+'</strong></span><span><small>24H VOLUME</small><strong>'+compact(t.volume24h)+'</strong></span><span><small>LIQUIDITY</small><strong>'+compact(t.liquidity)+'</strong></span><span><small>MARKET CAP</small><strong>'+compact(t.marketCap||t.fdv)+'</strong></span></div></a>';}).join('');
 statusEl.textContent='Live · Updated '+new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
 errorEl.hidden=true;
}
const officialPair='0x2828ee6db3808098476f516c65fcadaa3f8bb2c93cc9566c0e72e60c219e650a';
const officialEl=id=>document.getElementById(id);
function shortAddress(value){const s=String(value||'');return s.length>18?s.slice(0,10)+'…'+s.slice(-8):s||'—';}
async function loadOfficialToken(){
 try{
  const response=await fetch('/api/official-token?pair='+encodeURIComponent(officialPair),{headers:{Accept:'application/json'},cache:'no-store'});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.error||'Official token data is temporarily unavailable.');
  const token=payload.token||{};
  const name=token.name||'Liminal';
  const symbol=token.symbol?'(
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
const menuToggle=document.getElementById('menuToggle');
const siteNav=document.getElementById('siteNav');
if(menuToggle&&siteNav){
 menuToggle.addEventListener('click',()=>{const open=siteNav.classList.toggle('open');menuToggle.setAttribute('aria-expanded',String(open));});
 siteNav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{siteNav.classList.remove('open');menuToggle.setAttribute('aria-expanded','false');}));
}
refreshButton.addEventListener('click',loadMarket);
loadMarket();
setInterval(loadMarket,60000);
+token.symbol.replace(/^\$/,'')+')':'';
  officialEl('officialTokenName').textContent=name;
  officialEl('officialTokenSymbol').textContent=symbol;
  officialEl('officialTokenPair').textContent=(token.dexId?token.dexId+' · ':'')+'Elysium · DexScreener';
  officialEl('officialTokenAddress').textContent='Token: '+shortAddress(token.address||token.pairAddress||officialPair);
  officialEl('officialTokenPrice').textContent=money(token.priceUsd);
  const change=Number(token.change24h)||0;
  const changeEl=officialEl('officialTokenChange');
  changeEl.textContent=(change>0?'+':'')+change.toFixed(2)+'%';
  changeEl.className=change>0?'positive':change<0?'negative':'';
  officialEl('officialTokenVolume').textContent=compact(token.volume24h);
  officialEl('officialTokenLiquidity').textContent=compact(token.liquidityUsd);
  officialEl('officialTokenMarketCap').textContent=compact(token.marketCap||token.fdv);
  officialEl('officialTokenStatus').textContent='LIVE PAIR';
  const link=officialEl('officialTokenLink');
  link.href=token.pairUrl||'https://dexscreener.com/elysium/'+officialPair;
  const mark=officialEl('officialTokenMark');
  if(token.imageUrl){
   mark.innerHTML='<img src="'+esc(token.imageUrl)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove();this.textContent=\'L\'">';
  }
 }catch(error){
  officialEl('officialTokenStatus').textContent='DATA UNAVAILABLE';
  officialEl('officialTokenPrice').textContent='—';
  officialEl('officialTokenPair').textContent=error.message||'Unable to load official token data.';
 }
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
const menuToggle=document.getElementById('menuToggle');
const siteNav=document.getElementById('siteNav');
if(menuToggle&&siteNav){
 menuToggle.addEventListener('click',()=>{const open=siteNav.classList.toggle('open');menuToggle.setAttribute('aria-expanded',String(open));});
 siteNav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{siteNav.classList.remove('open');menuToggle.setAttribute('aria-expanded','false');}));
}
refreshButton.addEventListener('click',loadMarket);
loadMarket();
setInterval(loadMarket,60000);
