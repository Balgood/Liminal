const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const prompt=$('#prompt'),send=$('#send'),output=$('#chatOutput'),toast=$('#toast'),composerShell=$('.composer-shell');
let conversationLayout=false;
function placeComposerAfterChat(){if(!conversationLayout){composerShell.parentNode.insertBefore(output,composerShell);composerShell.closest('.hero').classList.add('conversation-active');conversationLayout=true;}}
let model='Liminal Core',toastTimer,isBusy=false,activeController=null;
const history=[];
let activeConversationId=null,temporaryMode=false,pendingEdit=null;
const LOCAL_HISTORY_KEY='liminal_last_conversation_v1';
function persistLocalHistory(){
 if(temporaryMode||!history.length)return;
 try{localStorage.setItem(LOCAL_HISTORY_KEY,JSON.stringify({savedAt:new Date().toISOString(),messages:history.slice(-40)}));}catch{}
}
function restoreLocalHistory(){
 if(temporaryMode||history.length)return false;
 try{
  const saved=JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY)||'null');
  if(!Array.isArray(saved?.messages)||!saved.messages.length)return false;
  const valid=saved.messages.filter(item=>item&&['user','assistant'].includes(item.role)&&typeof item.content==='string');
  if(!valid.length)return false;
  history.splice(0,history.length,...valid);
  output.innerHTML='';
  valid.forEach((item,index)=>{
   const row=addMessage(item.content,item.role==='user'?'user':'assistant');
   if(item.role==='user')addUserActions(row,item.content,item.created_at||null);
   else addAssistantActions(row,item.content,index===valid.length-1);
  });
  output.classList.add('visible');$('#chatWorkspaceTools').hidden=false;
  if(!conversationLayout)placeComposerAfterChat();
  return true;
 }catch{return false;}
}
const temporaryToggle=$('#temporaryMode');
const fileInput=$('#fileInput'),attachmentList=$('#attachmentList');
let attachments=[];
const allowedExtensions=new Set(['txt','md','csv','json','html','css','js','ts','jsx','tsx','py','yaml','yml','xml','log','sql','sh']);
function notify(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3200)}
function resize(){prompt.style.height='auto';prompt.style.height=Math.min(prompt.scrollHeight,190)+'px';send.disabled=isBusy||(!prompt.value.trim()&&!attachments.length)}
prompt.addEventListener('input',resize);
function addMessage(text,who){const row=document.createElement('div');row.className='message '+who;const mark=document.createElement('div');mark.className='message-mark';if(who==='user'){mark.textContent='L';}else{const logo=document.createElement('img');logo.src='https://iili.io/oo2jPsI.png';logo.alt='Liminal';logo.className='message-logo';mark.append(logo);}const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.append(mark,bubble);output.append(row);return row}
function addAssistantActions(row,text,allowRegenerate=true){
 const actions=document.createElement('div');actions.className='message-actions';
 const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text);notify('Response copied.')}catch{notify('Could not copy this response.')}});
 const regenerate=document.createElement('button');regenerate.type='button';regenerate.textContent='Regenerate';
 regenerate.hidden=!allowRegenerate;
 regenerate.addEventListener('click',async()=>{
  if(isBusy||!history.length||history[history.length-1].role!=='assistant')return;
  try{if(!temporaryMode)await window.LiminalAuth?.deleteLastAssistant?.();}
  catch(error){notify(error.message||'Could not replace the saved response.');return;}
  history.pop();row.remove();
  submit('',{skipUser:true});
 });
 actions.append(copy,regenerate);row.append(actions);
}
function addUserActions(row,text,createdAt){
 const actions=document.createElement('div');actions.className='message-actions';
 const edit=document.createElement('button');edit.type='button';edit.textContent='Edit';
 edit.addEventListener('click',()=>{
  if(isBusy)return;
  const index=Array.from(output.querySelectorAll('.message.user')).indexOf(row);
  if(index<0)return;
  const userMessages=history.map((item,i)=>({item,i})).filter(x=>x.item.role==='user');
  const target=userMessages[index];
  if(!target)return;
  pendingEdit={index:target.i,createdAt:createdAt||null,row};
  prompt.value=text;resize();prompt.focus();prompt.setSelectionRange(prompt.value.length,prompt.value.length);
  notify('Edit your message, then send it again.');
 });
 actions.append(edit);row.append(actions);
}
async function submit(text=prompt.value,options={}){
  const skipUser=options.skipUser===true;
  const selectedFiles=attachments.slice();
  text=text.trim();
  if((!text&&!selectedFiles.length&&!skipUser)||isBusy)return;
  if(pendingEdit&&!skipUser){
    const edit=pendingEdit;pendingEdit=null;
    history.splice(edit.index);
    if(edit.createdAt&&!temporaryMode){try{await window.LiminalAuth?.deleteMessagesFrom?.(edit.createdAt);}catch(error){notify(error.message||'Could not update the saved conversation.');pendingEdit=edit;return;}}
    let node=edit.row;
    while(node){const next=node.nextElementSibling;node.remove();node=next;}
  }
  const visibleText=text||'Please review the attached file(s).';
  const fileContext=selectedFiles.map(file=>'\n\n--- Attached file: '+file.name+' ---\n'+file.content).join('');
  const messageContent=visibleText+fileContext;
  const displayText=visibleText+(selectedFiles.length?'\n\nAttached: '+selectedFiles.map(file=>file.name).join(', '):'');
  placeComposerAfterChat();
  output.classList.add('visible');$('#chatWorkspaceTools').hidden=false;
  if(!skipUser){
    const userRow=addMessage(displayText,'user');
    history.push({role:'user',content:messageContent});
    persistLocalHistory();
    if(!temporaryMode){
      const savedAt=await window.LiminalAuth?.saveMessage('user',messageContent,model);
      addUserActions(userRow,messageContent,savedAt);
    }else addUserActions(userRow,messageContent,null);
    attachments=[];renderAttachments();
    prompt.value='';pendingEdit=null;resize();
  }
  isBusy=true;activeController=new AbortController();$('#stopGeneration').hidden=false;resize();
  const assistantRow=addMessage('','assistant');
  const bubble=assistantRow.querySelector('.bubble');
  let answer='';
  try{
    const response=await fetch('/api/chat',{
      method:'POST',
      headers:{'Content-Type':'application/json',...(window.LiminalAuth?.accessToken?{Authorization:'Bearer '+window.LiminalAuth.accessToken}:{})},
      body:JSON.stringify({model,messages:history.slice(-20)}),signal:activeController.signal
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
    persistLocalHistory();
    addAssistantActions(assistantRow,answer);
    if(!temporaryMode)await window.LiminalAuth?.saveMessage('assistant',answer,model);
  }catch(error){
    if(error.name==='AbortError'){
      if(answer){history.push({role:'assistant',content:answer});persistLocalHistory();addAssistantActions(assistantRow,answer);if(!temporaryMode)await window.LiminalAuth?.saveMessage('assistant',answer,model);}
      else{assistantRow.remove();if(!skipUser)history.pop();}
    }else{
      assistantRow.remove();if(!skipUser)history.pop();
      addMessage(error.message||'An error occurred while contacting the AI service.','assistant');
      notify(error.message||'The AI connection encountered a problem.');
    }
  }finally{
    isBusy=false;activeController=null;$('#stopGeneration').hidden=true;resize();composerShell.scrollIntoView({block:'end',behavior:'smooth'});prompt.focus();
  }
}
const contractButton=$('#contractButton'),contractEntry=$('#contractEntry'),contractAddressInput=$('#contractAddressInput');
function closeContractEntry(){
  contractEntry.hidden=true;
  contractButton.setAttribute('aria-expanded','false');
}
contractButton.addEventListener('click',()=>{
  const opening=contractEntry.hidden;
  contractEntry.hidden=!opening;
  contractButton.setAttribute('aria-expanded',String(opening));
  if(opening)contractAddressInput.focus();
  else contractAddressInput.value='';
});
function addContractAddress(){
  const address=contractAddressInput.value.trim();
  if(!/^0x[a-fA-F0-9]{40}$/.test(address)){
    notify('Enter a valid EVM contract address.');
    contractAddressInput.focus();
    return;
  }
  const instruction='Please research this contract address: '+address+'. Identify the network and token if verifiable, assess available contract and market evidence, and clearly distinguish verified facts from unknowns. Do not invent live price, liquidity, volume, holder, or trading data.';
  prompt.value=prompt.value.trim()?prompt.value.trim()+'\n\n'+instruction:instruction;
  resize();
  closeContractEntry();
  contractAddressInput.value='';
  prompt.focus();
}
$('#addContractAddress').addEventListener('click',addContractAddress);
contractAddressInput.addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();addContractAddress();}
  if(event.key==='Escape'){closeContractEntry();}
});
send.addEventListener('click',()=>submit());
$('#stopGeneration').addEventListener('click',()=>{if(activeController){activeController.abort();notify('Response generation stopped.');}});
$('#exportConversation').addEventListener('click',()=>{if(!history.length){notify('There is no conversation to export.');return;}const content=history.map(item=>(item.role==='user'?'You':'Liminal')+'\n'+item.content).join('\n\n');const blob=new Blob([content],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='liminal-conversation.txt';link.click();URL.revokeObjectURL(url);});
prompt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();submit()}});
$('#menuToggle').addEventListener('click',()=>{const nav=$('#siteNav');const open=nav.classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open));});
$$('#siteNav a').forEach(link=>link.addEventListener('click',()=>{$('#siteNav').classList.remove('open');$('#menuToggle').setAttribute('aria-expanded','false')}));
const modelSelect=$('#modelSelect');
modelSelect.addEventListener('change',()=>{
  model=modelSelect.value;
  notify(model+' selected.');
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

function resetChatView(){
  history.length=0;pendingEdit=null;try{localStorage.removeItem(LOCAL_HISTORY_KEY);}catch{}output.innerHTML='';output.classList.remove('visible');$('#chatWorkspaceTools').hidden=true;
  attachments=[];renderAttachments();activeConversationId=null;
  if(conversationLayout){
    composerShell.parentNode.insertBefore(composerShell,output);
    composerShell.closest('.hero').classList.remove('conversation-active');
    conversationLayout=false;
  }
  prompt.value='';resize();
}
temporaryToggle.addEventListener('change',()=>{
  if(isBusy){temporaryToggle.checked=temporaryMode;notify('Wait for the current response to finish before changing modes.');return;}
  temporaryMode=temporaryToggle.checked;
  resetChatView();
  notify(temporaryMode?'Temporary mode is on. This chat will not be saved.':'Temporary mode is off. New chats will be saved to your history.');
});
$('#attach').addEventListener('click',()=>fileInput.click());
function renderAttachments(){
  attachmentList.innerHTML='';
  attachments.forEach((file,index)=>{
    const chip=document.createElement('div');chip.className='attachment-chip';
    const info=document.createElement('span');info.className='attachment-info';
    const name=document.createElement('strong');name.textContent=file.name;
    const size=document.createElement('small');size.textContent=(file.size/1024).toFixed(1)+' KB';
    info.append(name,size);
    const remove=document.createElement('button');remove.type='button';remove.className='attachment-remove';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);
    remove.addEventListener('click',()=>{attachments.splice(index,1);renderAttachments();resize();});
    chip.append(info,remove);attachmentList.append(chip);
  });
  attachmentList.hidden=attachments.length===0;
}
fileInput.addEventListener('change',async()=>{
  const incoming=Array.from(fileInput.files||[]);fileInput.value='';
  for(const file of incoming){
    const extension=file.name.includes('.')?file.name.split('.').pop().toLowerCase():'';
    if(!allowedExtensions.has(extension)){notify('Unsupported file type: '+file.name);continue;}
    if(attachments.length>=5){notify('You can attach up to 5 files.');break;}
    if(file.size>100*1024){notify(file.name+' is larger than the 100 KB limit.');continue;}
    if(attachments.some(item=>item.name===file.name)){notify(file.name+' is already attached.');continue;}
    try{
      const content=await file.text();
      const currentLength=attachments.reduce((total,item)=>total+item.content.length,0);
      const remaining=8000-currentLength;
      if(remaining<=0){notify('The attachment text limit has been reached.');break;}
      attachments.push({name:file.name,size:file.size,content:content.slice(0,remaining)});
      if(content.length>remaining)notify(file.name+' was shortened to fit the attachment limit.');
    }catch{notify('Could not read '+file.name+'.');}
  }
  renderAttachments();resize();
});
resize();
const initialPrompt=new URLSearchParams(location.search).get('prompt');
if(initialPrompt){prompt.value=initialPrompt;resize();history.length=0;}

window.addEventListener('liminal:open-conversation',async event=>{
 const id=event.detail?.id;if(!id)return;
 temporaryMode=false;temporaryToggle.checked=false;
 try{
  const messages=await window.LiminalAuth.getMessages(id);
  // A newly-created/partially-saved database conversation can be empty.
  // Never let that empty response erase a locally recovered conversation.
  if(!Array.isArray(messages)||messages.length===0){
   if(history.length)return;
   if(restoreLocalHistory())return;
  }
  history.splice(0,history.length,...messages.map(x=>({role:x.role,content:x.content,created_at:x.created_at})));
  output.innerHTML='';
  messages.forEach(x=>{
   const row=addMessage(x.content,x.role==='user'?'user':'assistant');
   if(x.role==='user')addUserActions(row,x.content,x.created_at);
   else addAssistantActions(row,x.content,messages.indexOf(x)===messages.length-1);
  });
  output.classList.add('visible');$('#chatWorkspaceTools').hidden=false;
  if(!conversationLayout)placeComposerAfterChat();
  composerShell.scrollIntoView({block:'end',behavior:'smooth'});
 }
 catch(error){notify(error.message||'Could not open conversation.');}
});
window.addEventListener('liminal:new-conversation',()=>{resetChatView();prompt.focus();});
window.addEventListener('liminal:auth-ready',()=>{if(!history.length)restoreLocalHistory();});
if(window.LiminalAuth?.ready&&typeof window.LiminalAuth.ready.then==='function'){
 window.LiminalAuth.ready.then(()=>{if(!history.length)restoreLocalHistory();}).catch(()=>restoreLocalHistory());
}
window.addEventListener('pagehide',persistLocalHistory);
window.addEventListener('beforeunload',persistLocalHistory);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistLocalHistory();});



// Montra × FOMO ecosystem research entry points
function prepareResearchPrompt(message){
  prompt.value=message;
  resize();
  prompt.focus();
  composerShell.scrollIntoView({block:'center',behavior:'smooth'});
}
document.querySelectorAll('.research-prompt').forEach(button=>{
  button.addEventListener('click',()=>{
    prepareResearchPrompt(button.dataset.research||'Help me organize my Elysium ecosystem research.');
  });
});
const tokenResearchInput=$('#tokenResearch');
const researchTokenButton=$('#researchToken');
if(tokenResearchInput&&researchTokenButton){
  researchTokenButton.addEventListener('click',()=>{
    const address=tokenResearchInput.value.trim();
    if(!/^0x[a-fA-F0-9]{40}$/.test(address)){
      notify('Enter a valid 0x Elysium contract address.');
      tokenResearchInput.focus();
      return;
    }
    prepareResearchPrompt('I want to research this Elysium token contract: '+address+'. Help me prepare a Montra due-diligence report. Do not claim live price, liquidity, volume, holder, launch, or trader data unless I provide verifiable current source data. First identify the evidence needed: token metadata, verified Montra pool and hook, current liquidity, trading volume, holder concentration, contract permissions, and relevant FOMO social observations. Clearly separate facts, risks, and unknowns, and ask me for source data you cannot access.');
  });
  tokenResearchInput.addEventListener('keydown',event=>{
    if(event.key==='Enter'){event.preventDefault();researchTokenButton.click();}
  });
}
