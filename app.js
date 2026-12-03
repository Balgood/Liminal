const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const prompt=$('#prompt'),send=$('#send'),output=$('#chatOutput'),toast=$('#toast');
let model='Liminal Core',toastTimer;
function notify(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2300)}
function resize(){prompt.style.height='auto';prompt.style.height=Math.min(prompt.scrollHeight,190)+'px';send.disabled=!prompt.value.trim()}
prompt.addEventListener('input',resize);
function addMessage(text,who){const row=document.createElement('div');row.className='message '+who;const mark=document.createElement('div');mark.className='message-mark';mark.textContent=who==='user'?'L':'✳';const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.append(mark,bubble);output.append(row);return row}
function submit(text=prompt.value){text=text.trim();if(!text)return;output.classList.add('visible');addMessage(text,'user');prompt.value='';resize();const waiting=addMessage('Thinking…','assistant');setTimeout(()=>{waiting.querySelector('.bubble').textContent='The Liminal interface is ready for its intelligence layer. Connect an approved model provider to enable live responses. This preview does not send your message to an AI service.'},650)}
send.addEventListener('click',()=>submit());prompt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}});
$$('.prompt-chip').forEach(b=>b.addEventListener('click',()=>{prompt.value=b.dataset.prompt;resize();prompt.focus()}));
$$('.model-chip').forEach(b=>b.addEventListener('click',()=>{$$('.model-chip').forEach(x=>x.classList.toggle('active',x===b));model=b.dataset.model;$('#modelButton').textContent=model+' ▾'}));
$('#modelButton').addEventListener('click',()=>$('#modelPop').classList.toggle('open'));
$$('.model-choice').forEach(b=>b.addEventListener('click',()=>{model=b.dataset.model;$('#modelButton').textContent=model+' ▾';$$('.model-choice').forEach(x=>x.classList.toggle('selected',x===b));$('#modelPop').classList.remove('open')}));
document.addEventListener('click',e=>{if(!e.target.closest('.model-wrap'))$('#modelPop').classList.remove('open')});
$('#attach').addEventListener('click',()=>notify('File uploads will be enabled with storage integration.'));
$('#signin').addEventListener('click',()=>notify('Account access is being prepared.'));
$('#menuToggle').addEventListener('click',()=>$('#nav').classList.toggle('open'));
$$('[data-toast]').forEach(b=>b.addEventListener('click',()=>notify(b.dataset.toast)));
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>$('#nav').classList.remove('open')));
resize();