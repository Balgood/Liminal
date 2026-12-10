function openInLiminal(prompt){location.href='/?prompt='+encodeURIComponent(prompt)+'#prompt';}
document.getElementById('reportForm')?.addEventListener('submit',event=>{
 event.preventDefault();
 const subject=document.getElementById('reportSubject').value.trim();
 const type=document.getElementById('reportType').value;
 const audience=document.getElementById('reportAudience').value;
 const sources=document.getElementById('reportSources').value.trim();
 if(!subject){document.getElementById('reportSubject').reportValidity();return;}
 const prompt='Create a structured '+type.toLowerCase()+' about: '+subject+'.\nIntended audience: '+audience+'.\n\nSource material and scope supplied by the user:\n'+(sources||'No source material supplied yet. Start by asking focused questions for the evidence needed.')+'\n\nProduce a professional report with an executive summary, scope and methodology, verified facts with source references where supplied, analysis clearly separated from facts, risks and limitations, unknowns, evidence gaps, and prioritized next steps. Never invent metrics, events, citations, or live data.';
 openInLiminal(prompt);
});
document.querySelectorAll('.workflow-action[data-workflow]').forEach(button=>button.addEventListener('click',()=>{
 const workflow=button.dataset.workflow;
 const prompts={
  'due-diligence':'Build an evidence-first due-diligence checklist for the subject I provide. Identify identity, provenance, ownership, permissions, concentration, and other relevant risk factors. Ask for primary sources and clearly label unknowns.',
  'market-structure':'Analyze market structure using only the dated data and sources I provide. Explain liquidity, volume, concentration, and price context without inventing live metrics.',
  'research-brief':'Create a concise research brief from the subject and evidence I provide. Separate verified facts, interpretation, risks, limitations, and open questions.'
 };
 openInLiminal(prompts[workflow]||prompts['research-brief']);
}));
