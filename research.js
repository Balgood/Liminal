function openInLiminal(prompt){location.href='/?prompt='+encodeURIComponent(prompt)+'#prompt';}
const tokenResults=document.getElementById('tokenResults');
const tokenSubmit=document.querySelector('#tokenForm button[type="submit"]');
const formatUsd=value=>{const n=Number(value);if(!Number.isFinite(n)||n<=0)return '—';return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:n>=1000000?'compact':'standard',maximumFractionDigits:n<0.01?8:2}).format(n);};
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let currentTokenResearch=null;
let currentMontraResearch=null;
function renderTokenResearch(payload){
 const t=payload.token;currentTokenResearch=payload;
 const change=Number(t.change24h)||0;const changeClass=change>0?'up':change<0?'down':'flat';
 const pools=payload.pools.map(pool=>'<a class="token-pool-row" href="'+escapeHtml(pool.pairUrl)+'" target="_blank" rel="noopener noreferrer"><span><strong>'+escapeHtml(pool.dexId||'DEX')+'</strong><small>'+escapeHtml(pool.quoteSymbol||'Pool')+' · '+escapeHtml(pool.pairAddress.slice(0,8))+'…'+escapeHtml(pool.pairAddress.slice(-6))+'</small></span><span><strong>'+formatUsd(pool.liquidityUsd)+'</strong><small>Liquidity</small></span><span><strong>'+formatUsd(pool.volume24h)+'</strong><small>24h volume</small></span></a>').join('');
 tokenResults.innerHTML='<div class="token-result-heading"><div><span class="console-index">TOKEN SNAPSHOT · ELYSIUM</span><h3>'+escapeHtml(t.name||t.symbol)+' <small>'+escapeHtml(t.symbol)+'</small></h3><p class="token-result-address">'+escapeHtml(t.address)+'</p></div><span class="token-result-source">DEXSCREENER</span></div><div class="token-metrics-grid"><div><small>PRICE USD</small><strong>'+formatUsd(t.priceUsd)+'</strong></div><div><small>24H CHANGE</small><strong class="'+changeClass+'">'+(change>0?'+':'')+change.toFixed(2)+'%</strong></div><div><small>LIQUIDITY</small><strong>'+formatUsd(t.liquidityUsd)+'</strong></div><div><small>24H VOLUME</small><strong>'+formatUsd(t.volume24h)+'</strong></div><div><small>MARKET CAP</small><strong>'+formatUsd(t.marketCap)+'</strong></div><div><small>FDV</small><strong>'+formatUsd(t.fdv)+'</strong></div></div><div class="token-result-pools"><div class="token-pools-heading"><strong>Indexed liquidity pools</strong><span>'+payload.poolCount+' found</span></div>'+pools+'</div><div class="token-result-footer"><small>Source: DexScreener · '+new Date(payload.fetchedAt).toLocaleString()+'<br>Market data only. Holder distribution, contract permissions, ownership, and audit status are not verified here.</small><button type="button" id="analyzeTokenSnapshot" class="research-primary">Analyze with Liminal ↗</button></div>';
 tokenResults.hidden=false;
 document.getElementById('analyzeTokenSnapshot').addEventListener('click',()=>{const data=currentTokenResearch;const token=data.token;openInLiminal('Analyze this Elysium token using the following DexScreener snapshot. Treat it as a timestamped market-data snapshot, not a security audit. Token: '+token.name+' ('+token.symbol+'), contract: '+token.address+'. Price USD: '+token.priceUsd+'. 24h change: '+token.change24h+'%. Liquidity USD: '+token.liquidityUsd+'. 24h volume USD: '+token.volume24h+'. Market cap: '+token.marketCap+'. FDV: '+token.fdv+'. Indexed pools: '+JSON.stringify(data.pools)+'. Data fetched at: '+data.fetchedAt+'. Explain what is and is not supported by these figures, identify missing evidence (holders, ownership, contract permissions, verified source code, taxes, honeypot checks, audit), and ask for additional primary sources. Do not infer safety from market data.');});
}

async function loadMontraIntelligenceData(address){
 const response=await fetch('/api/montra-intelligence?address='+encodeURIComponent(address),{headers:{Accept:'application/json'},cache:'no-store'});
 const payload=await response.json();
 if(!response.ok)throw new Error(payload.error||'Montra data is unavailable.');
 return payload;
}
function renderMontraIntelligence(payload,address){
  currentMontraResearch={payload,address};
 const t=payload.token?.token||payload.token||{};
 const holderData=payload.holders||{};
 const tradeData=payload.trades||{};
 const candleData=payload.candles||{};
 const holderRows=Array.isArray(holderData.holders)?holderData.holders:Array.isArray(holderData)?holderData:[];
 const tradeRows=Array.isArray(tradeData.trades)?tradeData.trades:Array.isArray(tradeData)?tradeData:[];
 const candleRows=Array.isArray(candleData.candles)?candleData.candles:Array.isArray(candleData)?candleData:[];
 const top10=holderData.top10Pct??holderData.top10_pct??null;
 const holderCount=t.holders??holderData.count??null;
 const summary='<section class="montra-intelligence-panel"><div class="token-result-heading"><div><span class="console-index">MONTRA INDEXER · ON-CHAIN MARKET DATA</span><h3>'+escapeHtml(t.name||t.symbol||'Montra token')+' <small>'+escapeHtml(t.symbol||'')+'</small></h3><p class="token-result-address">'+escapeHtml(t.address||address)+'</p></div><span class="token-result-source">MONTRA API</span></div><div class="token-metrics-grid"><div><small>MONTRA PRICE</small><strong>'+formatUsd(t.priceUsd)+'</strong></div><div><small>MARKET CAP</small><strong>'+formatUsd(t.marketCapUsd)+'</strong></div><div><small>24H VOLUME</small><strong>'+formatUsd(t.volume24hUsd)+'</strong></div><div><small>HOLDERS</small><strong>'+(holderCount==null?'—':Number(holderCount).toLocaleString('en-US'))+'</strong></div><div><small>SWAPS</small><strong>'+(t.swaps==null?'—':Number(t.swaps).toLocaleString('en-US'))+'</strong></div><div><small>TOP 10 SHARE</small><strong>'+(top10==null?'—':Number(top10).toFixed(2)+'%')+'</strong></div></div><div class="token-result-footer"><small>Source: Montra public indexer · '+new Date(payload.fetchedAt).toLocaleString()+'<br>Supplementary reads: '+holderRows.length+' holder records · '+tradeRows.length+' recent trades · '+candleRows.length+' hourly candles. Missing sub-endpoints are shown as unavailable. Indexer data is not a contract audit.</small><button type="button" id="analyzeMontraSnapshot" class="research-primary">Analyze Montra data ↗</button></div></section>';
 tokenResults.insertAdjacentHTML('beforeend',summary);
 document.getElementById('analyzeMontraSnapshot').addEventListener('click',()=>{
  const promptText='Analyze this Elysium token using a timestamped Montra public indexer snapshot. This is indexed data, not an audit or a guarantee of current on-chain state.\nFetched: '+payload.fetchedAt+'\nToken record: '+JSON.stringify(t)+'\nHolder response: '+JSON.stringify(holderData)+'\nRecent trades response: '+JSON.stringify(tradeData)+'\nHourly candles response: '+JSON.stringify(candleData)+'\nIndexer health: '+JSON.stringify(payload.indexer)+'.\nSeparate confirmed indexed fields from interpretation and unknowns. Examine holder concentration only if the endpoint provides the relevant percentages, trade flow, volume, liquidity, and price history. Flag missing or null fields. Do not infer contract safety, ownership renunciation, taxes, honeypot status, or audit status from market/indexer data.';
  openInLiminal(promptText);
 });
}
document.getElementById('tokenForm').addEventListener('submit',async event=>{
 event.preventDefault();const field=document.getElementById('tokenAddress');const address=field.value.trim();
 if(!/^0x[a-fA-F0-9]{40}$/.test(address)){field.setCustomValidity('Enter a valid EVM contract address.');field.reportValidity();return;}field.setCustomValidity('');
 tokenSubmit.disabled=true;tokenSubmit.textContent='Loading token data…';tokenResults.hidden=false;tokenResults.innerHTML='<p class="token-result-loading">Fetching DexScreener and Montra indexer data…</p>';
 const [dexResult,montraResult]=await Promise.allSettled([
  fetch('/api/token-intelligence?chain=elysium&address='+encodeURIComponent(address),{headers:{Accept:'application/json'},cache:'no-store'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'DexScreener data is unavailable.');return data;}),
  loadMontraIntelligenceData(address)
 ]);
 tokenResults.innerHTML='';
 if(dexResult.status==='fulfilled')renderTokenResearch(dexResult.value);
 else{const note=document.createElement('p');note.className='token-result-error';note.textContent='DexScreener: '+(dexResult.reason?.message||'data unavailable');tokenResults.append(note);}
 if(montraResult.status==='fulfilled')renderMontraIntelligence(montraResult.value,address);
 else{const note=document.createElement('p');note.className='token-result-error';note.textContent='Montra indexer: '+(montraResult.reason?.message||'additional data unavailable');tokenResults.append(note);}
 tokenResults.hidden=false;
 if(dexResult.status==='rejected'&&montraResult.status==='rejected'){tokenResults.innerHTML='<p class="token-result-error">No token data source is available right now. Please retry shortly.</p>';}
 tokenSubmit.disabled=false;tokenSubmit.textContent='Prepare research ↗';
});
document.getElementById('tokenAddress').addEventListener('input',event=>event.target.setCustomValidity(''));
document.getElementById('reportForm').addEventListener('submit',event=>{event.preventDefault();const subject=document.getElementById('reportSubject').value.trim();const type=document.getElementById('reportType').value;const audience=document.getElementById('reportAudience').value;const sources=document.getElementById('reportSources').value.trim();if(!subject){document.getElementById('reportSubject').reportValidity();return;}const prompt='Create a structured '+type.toLowerCase()+' about: '+subject+'.\nIntended audience: '+audience+'.\n\nSource material and scope supplied by the user:\n'+(sources||'No source material supplied yet. Start by asking focused questions for the evidence needed.')+'\n\nProduce a professional report with: (1) title and preparation date, (2) executive summary, (3) scope and methodology, (4) verified facts with source references where supplied, (5) analysis and interpretation clearly separated from facts, (6) risks and limitations, (7) unknowns and evidence gaps, and (8) prioritized next steps. Never invent metrics, events, citations, or live data.';openInLiminal(prompt);});
function buildWorkflowPrompt(workflow){
 const address=document.getElementById('tokenAddress')?.value.trim()||currentMontraResearch?.address||currentTokenResearch?.token?.address||'';
 const tokenSnapshot=currentTokenResearch?JSON.stringify(currentTokenResearch):'No DexScreener snapshot has been loaded in this session.';
 const montraSnapshot=currentMontraResearch?JSON.stringify(currentMontraResearch.payload):'No Montra indexer snapshot has been loaded in this session.';
 const reportSubject=document.getElementById('reportSubject')?.value.trim()||'Elysium ecosystem';
 const reportSources=document.getElementById('reportSources')?.value.trim()||'No additional source material supplied.';
 const shared='\n\nCurrent contract address: '+(address||'Not supplied yet')+'.\nAvailable DexScreener snapshot: '+tokenSnapshot+'\nAvailable Montra snapshot: '+montraSnapshot+'\n\nEvidence rules: distinguish verified facts, interpretation, and unknowns. State source and timestamp for every metric. Never invent live data, partnerships, contract permissions, audits, citations, or safety conclusions. If evidence is missing, ask for it explicitly.';
 if(workflow==='due-diligence')return 'Start an Elysium token due-diligence workflow. '+(address?'Use this contract address as the subject: '+address+'.':'First ask me for the Elysium token contract address.')+' Build a structured review covering token identity and metadata, verified Montra pool and hook details, liquidity and trading activity, holder distribution and concentration, contract permissions and ownership, source-code verification, risk indicators, evidence gaps, and a prioritized checklist. Do not call a token safe or unsafe without sufficient primary evidence.'+shared;
 if(workflow==='market-structure')return 'Start an Elysium token market-structure analysis. '+(address?'Analyze the supplied token address: '+address+'.':'First ask me for the token and pool addresses.')+' Assess price context, liquidity depth, pool composition, volume, trading activity, market-cap/FDV context, and available price history. Explain what each metric can and cannot establish, flag stale or missing observations, and identify what additional pool-level evidence is needed.'+shared;
 return 'Create a professional, evidence-first research brief for: '+reportSubject+'. Audience: '+(document.getElementById('reportAudience')?.value||'General readers')+'. Research format: '+(document.getElementById('reportType')?.value||'Research brief')+'. Source material: '+reportSources+'. Structure it with an executive summary, scope and methodology, verified findings, market context, social context, on-chain evidence, risks and limitations, unknowns, source references, and prioritized next steps. Clearly label fact versus interpretation and never fabricate citations or metrics.'+shared;
}
document.querySelectorAll('.workflow-action[data-workflow]').forEach(button=>button.addEventListener('click',()=>{
 const workflow=button.dataset.workflow;
 openInLiminal(buildWorkflowPrompt(workflow));
}));
