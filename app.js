const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const prompt=$('#prompt'),send=$('#send'),output=$('#chatOutput'),toast=$('#toast'),composerShell=$('.composer-shell');
let conversationLayout=false;
function placeComposerAfterChat(){if(!conversationLayout){composerShell.parentNode.insertBefore(output,composerShell);composerShell.closest('.hero').classList.add('conversation-active');conversationLayout=true;}}
let model='Liminal Core',toastTimer,isBusy=false;
const history=[];
let activeConversationId=null;
function notify(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3200)}
function resize(){prompt.style.height='auto';prompt.style.height=Math.min(prompt.scrollHeight,190)+'px';send.disabled=isBusy||!prompt.value.trim()}
prompt.addEventListener('input',resize);
function addMessage(text,who){const row=document.createElement('div');row.className='message '+who;const mark=document.createElement('div');mark.className='message-mark';if(who==='user'){mark.textContent='L';}else{const logo=document.createElement('img');logo.src='https://iili.io/oo2jPsI.png';logo.alt='Liminal';logo.className='message-logo';mark.append(logo);}const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.append(mark,bubble);output.append(row);return row}
async function submit(text=prompt.value){
  text=text.trim();if(!text||isBusy)return;
  placeComposerAfterChat();
  output.classList.add('visible');
  addMessage(text,'user');
  history.push({role:'user',content:text});
  await window.LiminalAuth?.saveMessage('user',text,model);
  prompt.value='';resize();isBusy=true;resize();
  const assistantRow=addMessage('','assistant');
  const bubble=assistantRow.querySelector('.bubble');
  let answer='';
  try{
    const response=await fetch('/api/chat',{
      method:'POST',
      headers:{'Content-Type':'application/json',...(window.LiminalAuth?.accessToken?{Authorization:'Bearer '+window.LiminalAuth.accessToken}:{})},
      body:JSON.stringify({model,messages:history.slice(-20)})
    });
    if(!response.ok){
      let info={};try{info=await response.json()}catch{}
      throw new Error(info.error||'The AI request failed. Please try again.');
    }
    if(!response.body)throw new Error('The response stream is unavailable.');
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
    if(!answer)throw new Error('Liminal did not return a response. Please try again.');
    history.push({role:'assistant',content:answer});
    await window.LiminalAuth?.saveMessage('assistant',answer,model);
  }catch(error){
    assistantRow.remove();
    history.pop();
    addMessage(error.message||'An error occurred while contacting the AI service.','assistant');
    notify(error.message||'The AI connection encountered a problem.');
  }finally{
    isBusy=false;resize();composerShell.scrollIntoView({block:'end',behavior:'smooth'});prompt.focus();
  }
}
send.addEventListener('click',()=>submit());
prompt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();submit()}});
$('#menuToggle').addEventListener('click',()=>{const nav=$('#siteNav');const open=nav.classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open));});
$$('#siteNav a').forEach(link=>link.addEventListener('click',()=>{$('#siteNav').classList.remove('open');$('#menuToggle').setAttribute('aria-expanded','false')}));
const modelSelect=$('#modelSelect');
modelSelect.addEventListener('change',()=>{
  model=modelSelect.value;
  notify(model+' selected');
});
const modelPicker=$('#modelPicker'),modelPickerTrigger=$('#modelPickerTrigger'),modelPickerOptions=$('#modelPickerOptions');
const modelDescriptions={'Liminal Core':'General','Liminal Reason':'Reasoning','Liminal Swift':'Fast','Liminal Pro':'Analysis & code'};
function closeModelPicker(){modelPicker.classList.remove('is-open');modelPickerTrigger.setAttribute('aria-expanded','false');modelPickerOptions.hidden=true;}
modelPickerTrigger.addEventListener('click',()=>{
  const open=modelPickerOptions.hidden;
  modelPickerOptions.hidden=!open;
  modelPicker.classList.toggle('is-open',open);
  modelPickerTrigger.setAttribute('aria-expanded',String(open));
});
modelPickerOptions.querySelectorAll('[data-model]').forEach(option=>{
  option.addEventListener('click',()=>{
    const selected=option.dataset.model;
    modelSelect.value=selected;
    modelSelect.dispatchEvent(new Event('change',{bubbles:true}));
    $('#modelPickerName').textContent=selected;
    $('#modelPickerDescription').textContent=modelDescriptions[selected];
    modelPickerOptions.querySelectorAll('[data-model]').forEach(item=>{
      const active=item.dataset.model===selected;
      item.classList.toggle('is-selected',active);
      item.setAttribute('aria-pressed',String(active));
    });
    closeModelPicker();
  });
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modelPickerOptions.hidden)closeModelPicker();});

$('#attach').addEventListener('click',()=>notify('File uploads will be enabled in a later step.'));
resize();

window.addEventListener('liminal:open-conversation',async event=>{
 const id=event.detail?.id;if(!id)return;
 try{const messages=await window.LiminalAuth.getMessages(id);history.splice(0,history.length,...messages.map(x=>({role:x.role,content:x.content})));output.innerHTML='';messages.forEach(x=>addMessage(x.content,x.role==='user'?'user':'assistant'));output.classList.add('visible');if(!conversationLayout)placeComposerAfterChat();composerShell.scrollIntoView({block:'end',behavior:'smooth'});}
 catch(error){notify(error.message||'Could not open conversation.');}
});
window.addEventListener('liminal:new-conversation',()=>{history.length=0;output.innerHTML='';output.classList.remove('visible');activeConversationId=null;if(conversationLayout){composerShell.parentNode.insertBefore(composerShell,output);composerShell.closest('.hero').classList.remove('conversation-active');conversationLayout=false;}prompt.focus();});
