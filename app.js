const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const prompt=$('#prompt'),send=$('#send'),output=$('#chatOutput'),toast=$('#toast'),composerShell=$('.composer-shell');
let conversationLayout=false;
function placeComposerAfterChat(){if(!conversationLayout){composerShell.parentNode.insertBefore(output,composerShell);composerShell.closest('.hero').classList.add('conversation-active');conversationLayout=true;}}
let model='Liminal Core',toastTimer,isBusy=false;
const history=[];
function notify(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3200)}
function resize(){prompt.style.height='auto';prompt.style.height=Math.min(prompt.scrollHeight,190)+'px';send.disabled=isBusy||!prompt.value.trim()}
prompt.addEventListener('input',resize);
function addMessage(text,who){const row=document.createElement('div');row.className='message '+who;const mark=document.createElement('div');mark.className='message-mark';mark.textContent=who==='user'?'L':'✳';const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.append(mark,bubble);output.append(row);return row}
async function submit(text=prompt.value){
  text=text.trim();if(!text||isBusy)return;
  placeComposerAfterChat();
  output.classList.add('visible');
  addMessage(text,'user');
  history.push({role:'user',content:text});
  prompt.value='';resize();isBusy=true;resize();
  const assistantRow=addMessage('','assistant');
  const bubble=assistantRow.querySelector('.bubble');
  let answer='';
  try{
    const response=await fetch('/api/chat',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model,messages:history.slice(-20)})
    });
    if(!response.ok){
      let info={};try{info=await response.json()}catch{}
      throw new Error(info.error||'Permintaan AI gagal. Coba lagi.');
    }
    if(!response.body)throw new Error('Stream jawaban tidak tersedia.');
    const reader=response.body.getReader();
    const decoder=new TextDecoder();
    let buffer='';
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      const lines=buffer.split('\n');buffer=lines.pop()||'';
      for(const line of lines){
        const trimmed=line.trim();
        if(!trimmed.startsWith('data:'))continue;
        const payload=trimmed.slice(5).trim();
        if(!payload||payload==='[DONE]')continue;
        try{
          const chunk=JSON.parse(payload);
          const delta=chunk.choices?.[0]?.delta?.content ?? chunk.response;
          if(typeof delta==='string'){answer+=delta;bubble.textContent=answer;output.scrollIntoView({block:'end',behavior:'smooth'});}
        }catch{}
      }
    }
    if(!answer)throw new Error('Liminal belum mengirim jawaban. Silakan coba lagi.');
    history.push({role:'assistant',content:answer});
  }catch(error){
    assistantRow.remove();
    history.pop();
    addMessage(error.message||'Terjadi kesalahan saat menghubungi AI.','assistant');
    notify(error.message||'Koneksi AI bermasalah.');
  }finally{
    isBusy=false;resize();composerShell.scrollIntoView({block:'end',behavior:'smooth'});prompt.focus();
  }
}
send.addEventListener('click',()=>submit());
prompt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}});
$('#menuToggle').addEventListener('click',()=>{const nav=$('#siteNav');const open=nav.classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open));});
$('#siteNav a').forEach(link=>link.addEventListener('click',()=>{$('#siteNav').classList.remove('open');$('#menuToggle').setAttribute('aria-expanded','false')}));
const modelButton=$('#modelButton'),modelPop=$('#modelPop'),modelWrap=$('.model-wrap');
function closeModelMenu(){modelPop.classList.remove('open');modelButton.setAttribute('aria-expanded','false')}
modelButton.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const open=!modelPop.classList.contains('open');modelPop.classList.toggle('open',open);modelButton.setAttribute('aria-expanded',String(open))});
$('.model-choice').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();model=b.dataset.model;modelButton.textContent=model+' ▾';$('.model-choice').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-checked',String(x===b))});closeModelMenu();notify(model+' dipilih')}));
document.addEventListener('click',e=>{if(!e.target.closest('.model-wrap'))closeModelMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModelMenu()});
$('#attach').addEventListener('click',()=>notify('File uploads will be enabled in a later step.'));
resize();
