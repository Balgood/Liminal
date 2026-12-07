(()=>{'use strict';
const selector='select:not(.model-select-native):not([data-native-dropdown="true"])';
let seq=0;
function enhance(s){
 if(s.dataset.enhanced==='true'||s.multiple||!s.options.length)return;
 s.dataset.enhanced='true';s.classList.add('inline-select-native');
 const p=document.createElement('div');p.className='inline-select-picker';p.dataset.selectPicker='true';
 const t=document.createElement('button');t.type='button';t.className='inline-select-trigger';t.setAttribute('aria-haspopup','listbox');t.setAttribute('aria-expanded','false');t.id='liminal-select-'+(++seq);
 const v=document.createElement('span');v.className='inline-select-value';
 const meta=document.createElement('span');meta.className='inline-select-meta';meta.textContent='SELECTED';
 const arrow=document.createElement('span');arrow.className='inline-select-chevron';arrow.setAttribute('aria-hidden','true');
 t.append(v,meta,arrow);
 const m=document.createElement('div');m.className='inline-select-options';m.id=t.id+'-options';m.setAttribute('role','listbox');m.hidden=true;t.setAttribute('aria-controls',m.id);
 const buttons=[];
 function sync(){const o=s.options[s.selectedIndex];v.textContent=o?o.textContent.trim():'Choose an option';t.setAttribute('aria-label',(s.getAttribute('aria-label')||s.id||'Choose an option')+': '+v.textContent);buttons.forEach((b,i)=>{const on=i===s.selectedIndex;b.classList.toggle('is-selected',on);b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});}
 function close(){m.hidden=true;t.setAttribute('aria-expanded','false');p.classList.remove('is-open');}
 function open(focus){document.querySelectorAll('[data-select-picker].is-open').forEach(x=>{if(x!==p){x.classList.remove('is-open');x.querySelector('.inline-select-options').hidden=true;x.querySelector('.inline-select-trigger').setAttribute('aria-expanded','false');}});m.hidden=false;t.setAttribute('aria-expanded','true');p.classList.add('is-open');if(focus)(buttons[s.selectedIndex]||buttons.find(b=>!b.disabled))?.focus();}
 Array.from(s.options).forEach((o,i)=>{const b=document.createElement('button');b.type='button';b.className='inline-select-option';b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.disabled=o.disabled;const n=document.createElement('span');n.className='inline-select-number';n.textContent=String(i+1).padStart(2,'0');const label=document.createElement('span');label.className='inline-select-option-label';label.textContent=o.textContent.trim();const check=document.createElement('span');check.className='inline-select-option-check';check.textContent='✓';check.setAttribute('aria-hidden','true');b.append(n,label,check);b.addEventListener('click',()=>{if(o.disabled)return;s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));sync();close();t.focus();});m.append(b);buttons.push(b);});
 p.append(t,m);s.insertAdjacentElement('afterend',p);sync();
 t.addEventListener('click',()=>m.hidden?open(false):close());
 t.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();open(true);}});
 m.addEventListener('keydown',e=>{const a=buttons.filter(b=>!b.disabled),i=a.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close();t.focus();}else if(e.key==='ArrowDown'){e.preventDefault();a[(i+1+a.length)%a.length]?.focus();}else if(e.key==='ArrowUp'){e.preventDefault();a[(i-1+a.length)%a.length]?.focus();}else if(e.key==='Home'){e.preventDefault();a[0]?.focus();}else if(e.key==='End'){e.preventDefault();a[a.length-1]?.focus();}});
 s.addEventListener('change',sync);
}
function scan(root=document){if(root.matches?.(selector))enhance(root);root.querySelectorAll?.(selector).forEach(enhance);}
document.addEventListener('click',e=>document.querySelectorAll('[data-select-picker].is-open').forEach(p=>{if(!p.contains(e.target)){p.classList.remove('is-open');p.querySelector('.inline-select-options').hidden=true;p.querySelector('.inline-select-trigger').setAttribute('aria-expanded','false');}}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('[data-select-picker].is-open').forEach(p=>{p.classList.remove('is-open');p.querySelector('.inline-select-options').hidden=true;p.querySelector('.inline-select-trigger').setAttribute('aria-expanded','false');p.querySelector('.inline-select-trigger').focus();});});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>scan());else scan();
new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)scan(n);}))).observe(document.documentElement,{childList:true,subtree:true});
})();