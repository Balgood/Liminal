function openInLiminal(prompt){location.href='/?prompt='+encodeURIComponent(prompt)+'#prompt';}
document.querySelectorAll('.workflow-action').forEach(button=>button.addEventListener('click',()=>openInLiminal(button.dataset.prompt)));
document.querySelector('#socialBriefingForm').addEventListener('submit',event=>{
 event.preventDefault();
 const project=document.querySelector('#socialProject').value;
 const windowLabel=document.querySelector('#socialWindow').value;
 const focus=document.querySelector('#socialFocus').value;
 const material=document.querySelector('#socialSources').value.trim();
 const urls=document.querySelector('#socialSourceUrls').value.trim();
 if(!material&&!urls){document.querySelector('#socialSources').focus();document.querySelector('#socialSources').setCustomValidity('Add source material or at least one source URL.');document.querySelector('#socialSources').reportValidity();document.querySelector('#socialSources').setCustomValidity('');return;}
 const prompt='Create a source-aware Social Intelligence Brief for: '+project+'. Review window: '+windowLabel+'. Analysis focus: '+focus+'.\n\nSOURCE MATERIAL / OBSERVATIONS:\n'+(material||'No pasted post text supplied.')+'\n\nSOURCE URLS:\n'+(urls||'No source URLs supplied.')+'\n\nDeliver: (1) executive signal summary, (2) recurring narratives and themes, (3) notable announcements or milestones, (4) community questions and concerns, (5) sentiment with evidence and caveats, (6) unverified claims and risks, (7) chronology where dates exist, and (8) open questions / next evidence to collect. For every material claim, cite the supplied URL or identify the exact supplied text and date. Do not claim to have accessed or monitored live X feeds, do not invent posts, engagement metrics, sentiment scores, dates, or facts. Separate direct evidence, interpretation, and unknowns. If source URLs cannot be opened, say so and analyze only the supplied text.';
 openInLiminal(prompt);
});
