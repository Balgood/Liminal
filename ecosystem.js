function openResearch(message){location.href='/?prompt='+encodeURIComponent(message)+'#prompt';}
document.querySelectorAll('.research-prompt').forEach(button=>button.addEventListener('click',()=>openResearch(button.dataset.prompt)));
document.getElementById('ecosystemIntelForm').addEventListener('submit',event=>{
 event.preventDefault();
 const scope=document.getElementById('ecosystemScope').value;
 const horizon=document.getElementById('ecosystemHorizon').value;
 const objective=document.getElementById('ecosystemObjective').value;
 const layers=Array.from(document.querySelectorAll('input[name="ecosystemLayer"]:checked')).map(input=>input.value);
 const evidence=document.getElementById('ecosystemEvidence').value.trim();
 const sources=document.getElementById('ecosystemSources').value.trim();
 if(!layers.length){alert('Select at least one evidence layer.');return;}
 if(!evidence&&!sources){document.getElementById('ecosystemEvidence').focus();document.getElementById('ecosystemEvidence').setCustomValidity('Add evidence or at least one source URL.');document.getElementById('ecosystemEvidence').reportValidity();document.getElementById('ecosystemEvidence').setCustomValidity('');return;}
 const prompt='Create an evidence-first Ecosystem Intelligence Brief. Scope: '+scope+'. Time horizon: '+horizon+'. Objective: '+objective+'. Evidence layers: '+layers.join('; ')+'.\n\nEVIDENCE AND OBSERVATIONS:\n'+(evidence||'No pasted evidence supplied.')+'\n\nSOURCE URLS:\n'+(sources||'No source URLs supplied.')+'\n\nStructure the report as: (1) executive overview, (2) ecosystem map and roles of each selected layer, (3) verified integrations and dependencies, (4) market/social/on-chain signal alignment, (5) opportunities and gaps, (6) risks and concentration points, (7) evidence quality and unknowns, (8) prioritized next research steps. For every factual claim, identify the supplied source or evidence. Never invent partnerships, integrations, live metrics, token details, network activity, or project relationships. Distinguish confirmed facts, plausible interpretations, and unknowns. If a URL cannot be accessed, disclose that and use only the supplied text.';
 openResearch(prompt);
});
const tokenInput=document.getElementById('tokenResearch');
document.getElementById('researchToken').addEventListener('click',()=>{
 const address=tokenInput.value.trim();
 if(!/^0x[a-fA-F0-9]{40}$/.test(address)){tokenInput.setCustomValidity('Enter a valid 0x contract address.');tokenInput.reportValidity();return;}
 tokenInput.setCustomValidity('');
 openResearch('I want to research this Elysium token contract: '+address+'. Help me prepare a Montra due-diligence report. Do not claim live price, liquidity, volume, holder, launch, or trader data unless I provide verifiable current source data. Identify the evidence needed: token metadata, verified Montra pool and hook, current liquidity, trading volume, holder concentration, contract permissions, and relevant FOMO social observations. Clearly separate facts, risks, and unknowns, and ask me for source data you cannot access.');
});
tokenInput.addEventListener('input',()=>tokenInput.setCustomValidity(''));
tokenInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();document.getElementById('researchToken').click();}});
