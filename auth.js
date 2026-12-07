(()=>{
const dialog=document.getElementById('authDialog');
const form=document.getElementById('authForm');
const accountButton=document.getElementById('accountButton');
const feedback=document.getElementById('authFeedback');
const title=document.getElementById('authTitle');
const description=document.getElementById('authDescription');
const submit=document.getElementById('authSubmit');
const switchButton=document.getElementById('authSwitch');
let client=null,config={},mode='login',user=null,activeId=null,conversationCache=[];
const api=window.LiminalAuth={ready:null,accessToken:null};
const say=m=>feedback.textContent=m||'';
// Register the sign-in handler before initializing conversation history or other optional UI.
api.authenticate=authenticate;
form.addEventListener('submit',authenticate);
const savedSession=()=>{try{return JSON.parse(localStorage.getItem('liminal_auth_session')||'null')}catch{return null}};
const accountLabel=u=>{const metadata=u?.user_metadata||{};const name=metadata.full_name||metadata.name||metadata.username||u?.full_name||u?.name||u?.email?.split('@')[0]||'Account';return String(name).trim().slice(0,28)||'Account';};
const updateAccountButton=u=>{accountButton.textContent=u?accountLabel(u):'Sign in';accountButton.title=u?.email||'Sign in to Liminal';accountButton.setAttribute('aria-label',u?'Account: '+accountLabel(u):'Sign in to Liminal');};
const storeSession=s=>{if(s){localStorage.setItem('liminal_auth_session',JSON.stringify(s));api.accessToken=s.access_token||null;user=s.user||null;}else{localStorage.removeItem('liminal_auth_session');api.accessToken=null;user=null;}};
async function authRequest(path,body,token){
 const headers={'Content-Type':'application/json','apikey':config.supabaseAnonKey};
 if(token)headers.Authorization='Bearer '+token;
 const response=await fetch('/api/auth/'+path,{method:'POST',headers,body:JSON.stringify(body||{}),signal:AbortSignal.timeout(20000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.msg||data.message||data.error_description||data.error||'Authentication request failed ('+response.status+').');
 return data;
}
api.ready=(async()=>{
 try{
  const response=await fetch('/api/config',{cache:'no-store',signal:AbortSignal.timeout(12000)});
  config=await response.json();
 }catch(error){throw new Error('Unable to load authentication configuration.');}
 if(!config.supabaseUrl||!config.supabaseAnonKey)throw new Error('Supabase configuration is unavailable.');
 const saved=savedSession();
 if(saved?.access_token&&saved?.user){storeSession(saved);updateAccountButton(saved.user);await loadConversations();if(conversationCache[0]){activeId=conversationCache[0].id;window.dispatchEvent(new CustomEvent('liminal:open-conversation',{detail:{id:activeId}}));}}
 window.dispatchEvent(new Event('liminal:auth-ready'));
 return true;
})().catch(error=>{console.error('Liminal auth initialization:',error);accountButton.title='Sign-in is not ready';window.dispatchEvent(new Event('liminal:auth-ready'));return false;});
async function applySession(session){
 user=session?.user||null;api.accessToken=session?.access_token||null;
 if(session)storeSession(session);else storeSession(null);
 updateAccountButton(user);
 if(user)await loadConversations();
 else if(!user){activeId=null;document.getElementById('conversationList').innerHTML='';document.getElementById('historyPanel').hidden=true;}
}
window.addEventListener('liminal:session-restored',event=>{if(event.detail?.session)applySession(event.detail.session);});
window.addEventListener('liminal:signed-out',()=>applySession(null));
function show(m){
 mode=m;title.textContent=m==='login'?'Welcome back.':'Create your space.';
 description.textContent=m==='login'?'Sign in to continue your conversations.':'Create an account to keep your conversations in sync.';
 submit.innerHTML=(m==='login'?'Sign in':'Create account')+' <span>↗</span>';
 switchButton.textContent=m==='login'?'New to Liminal? Create an account':'Already have an account? Sign in';
 say('');dialog.hidden=false;dialog.classList.remove('is-open');
 requestAnimationFrame(()=>dialog.classList.add('is-open'));
}
function closeDialog(){
 if(dialog.hidden)return;
 dialog.classList.remove('is-open');
 window.setTimeout(()=>{if(!dialog.classList.contains('is-open'))dialog.hidden=true;},240);
}
accountButton.addEventListener('click',async()=>{
 if(user){
  const ready=await api.ready;
  if(confirm('Sign out of Liminal?')){
   try{if(client)await client.auth.signOut();else if(api.accessToken)await authRequest('logout',{},api.accessToken);}
   catch(error){console.warn('Sign out:',error.message);}
   storeSession(null);updateAccountButton(null);
  }
  return;
 }
 // Open the dialog immediately; configuration loading must not block the UI.
 show('login');
 const ready=await api.ready;
 if(!ready)say('Authentication could not be initialized. Reload the page and try again.');
});
document.getElementById('authClose').addEventListener('click',closeDialog);
dialog.addEventListener('click',event=>{if(event.target===dialog)closeDialog();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!dialog.hidden)closeDialog();});
switchButton.addEventListener('click',()=>show(mode==='login'?'signup':'login'));
async function authenticate(e){
 if(e)e.preventDefault();
 const email=document.getElementById('authEmail').value.trim();
 const password=document.getElementById('authPassword').value;
 if(!email||!password){say('Please enter your email address and password.');return;}
 if(password.length<8){say('Your password must be at least 8 characters long.');return;}
 submit.disabled=true;say('Connecting to Liminal…');
 try{
  const ready=await Promise.race([api.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Authentication setup timed out. Please reload and try again.')),12000))]);
  if(!ready||!config.supabaseUrl||!config.supabaseAnonKey)throw new Error('Authentication is not configured. Please reload the page or try again later.');
  let result;
  if(client){
   const action=mode==='login'?client.auth.signInWithPassword({email,password}):client.auth.signUp({email,password});
   result=await Promise.race([action,new Promise((_,reject)=>setTimeout(()=>reject(new Error('The authentication request timed out. Check your connection and try again.')),20000))]);
   if(result.error)throw result.error;
   if(mode==='signup'&&!result.data.session){say('Your account has been created. Check your email to confirm your address before signing in.');return;}
   await applySession(result.data.session);
  }else{
   const data=mode==='login'
    ?await authRequest('token?grant_type=password',{email,password})
    :await authRequest('signup',{email,password});
   if(mode==='signup'&&!data.access_token){say('Your account request was successful. Check your email to confirm your address before signing in.');return;}
   if(!data.access_token||!data.user){
    throw new Error(data.error_description||data.msg||data.message||'The server did not return a valid signed-in session. Check the Supabase authentication response and configuration.');
   }
   storeSession(data);
   updateAccountButton(data.user);
   await loadConversations();
  }
  if(!user||!api.accessToken){
   throw new Error('Sign-in was not completed. No active account session was received.');
  }
  updateAccountButton(user);
  say('Successfully '+(mode==='login'?'signed in.':'created your account and signed in.'));
  setTimeout(closeDialog,650);
 }catch(error){say(error.name==='TimeoutError'?'The request timed out. Check your connection and try again.':(error.message||'Authentication failed. Please try again.'));}
 finally{submit.disabled=false;}
}
async function dbRequest(path,options={}){
 const token=api.accessToken;
 if(!token||!config.supabaseUrl||!config.supabaseAnonKey)throw new Error('Sign in to manage saved conversations.');
 const base=config.supabaseUrl.replace(/\\/$/,'');
 const headers={apikey:config.supabaseAnonKey,Authorization:'Bearer '+token,'Content-Type':'application/json',...(options.headers||{})};
 const response=await fetch(base+'/rest/v1/'+path,{...options,headers});
 const raw=await response.text();
 const data=raw?JSON.parse(raw):null;
 if(!response.ok)throw new Error(data?.message||data?.hint||data?.details||'Conversation storage request failed ('+response.status+').');
 return data;
}
function renderConversations(){
 const list=document.getElementById('conversationList');
 const query=(document.getElementById('conversationSearch')?.value||'').trim().toLowerCase();
 list.innerHTML='';
 const visible=conversationCache.filter(item=>(item.title||'New conversation').toLowerCase().includes(query));
 visible.forEach(item=>{
  const row=document.createElement('div');row.className='conversation-row';
  const open=document.createElement('button');open.type='button';open.className='conversation-item';open.textContent=item.title||'New conversation';open.title=open.textContent;
  open.addEventListener('click',()=>{activeId=item.id;window.dispatchEvent(new CustomEvent('liminal:open-conversation',{detail:{id:item.id}}));});
  const actions=document.createElement('div');actions.className='conversation-actions';
  const rename=document.createElement('button');rename.type='button';rename.className='conversation-action';rename.textContent='Rename';rename.setAttribute('aria-label','Rename '+(item.title||'conversation'));
  rename.addEventListener('click',async()=>{
   const next=window.prompt('Rename conversation',item.title||'New conversation');
   if(next===null)return;
   const title=next.trim();
   if(!title){say('A conversation title cannot be empty.');return;}
   try{await dbRequest('conversations?id=eq.'+encodeURIComponent(item.id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({title:title.slice(0,100)})});await loadConversations();}
   catch(error){say(error.message);alert(error.message);}
  });
  const remove=document.createElement('button');remove.type='button';remove.className='conversation-action conversation-delete';remove.textContent='Delete';remove.setAttribute('aria-label','Delete '+(item.title||'conversation'));
  remove.addEventListener('click',async()=>{
   if(!confirm('Delete this conversation and all its messages? This cannot be undone.'))return;
   try{await dbRequest('conversations?id=eq.'+encodeURIComponent(item.id),{method:'DELETE',headers:{Prefer:'return=minimal'}});if(activeId===item.id){activeId=null;window.dispatchEvent(new Event('liminal:new-conversation'));}await loadConversations();}
   catch(error){say(error.message);alert(error.message);}
  });
  actions.append(rename,remove);row.append(open,actions);list.append(row);
 });
 if(!visible.length){const empty=document.createElement('p');empty.className='conversation-empty';empty.textContent=query?'No conversations match your search.':'No saved conversations yet.';list.append(empty);}
 document.getElementById('historyPanel').hidden=!user;
}
async function loadConversations(){
 if(!user||!api.accessToken)return;
 try{
  conversationCache=await dbRequest('conversations?select=id,title,updated_at&order=updated_at.desc&limit=50')||[];
  renderConversations();
 }catch(error){console.warn('Liminal history:',error.message);document.getElementById('historyPanel').hidden=false;const list=document.getElementById('conversationList');list.textContent='Unable to load saved conversations. '+error.message;}
}
document.getElementById('conversationSearch').addEventListener('input',renderConversations);
api.saveMessage=async(role,content,model)=>{
 await api.ready;if(!user||!api.accessToken)return;
 try{
  if(!activeId){const created=await dbRequest('conversations',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({user_id:user.id,title:role==='user'?content.slice(0,72):'New conversation',model})});activeId=created[0].id;}
  const saved=await dbRequest('messages',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({conversation_id:activeId,user_id:user.id,role,content,model})});
  await dbRequest('conversations?id=eq.'+encodeURIComponent(activeId),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({updated_at:new Date().toISOString()})});
  await loadConversations();return saved?.[0]?.created_at||null;
 }catch(error){console.error('Could not save conversation:',error.message);if(error.message.includes('42P01')||error.message.includes('relation'))alert('The LIMINAL database has not been created. Run supabase/schema.sql in the Supabase SQL Editor.');}
};
api.deleteLastAssistant=async()=>{await api.ready;if(!user||!api.accessToken||!activeId)return;const latest=await dbRequest('messages?select=id&conversation_id=eq.'+encodeURIComponent(activeId)+'&role=eq.assistant&order=created_at.desc&limit=1');if(latest?.[0]?.id)await dbRequest('messages?id=eq.'+encodeURIComponent(latest[0].id),{method:'DELETE',headers:{Prefer:'return=minimal'}});};
api.deleteMessagesFrom=async createdAt=>{await api.ready;if(!user||!api.accessToken||!activeId)return;await dbRequest('messages?conversation_id=eq.'+encodeURIComponent(activeId)+'&created_at=gte.'+encodeURIComponent(createdAt),{method:'DELETE',headers:{Prefer:'return=minimal'}});};
api.getMessages=async id=>{await api.ready;if(!user||!api.accessToken)throw new Error('Sign in to access conversation history.');return await dbRequest('messages?select=role,content,created_at&conversation_id=eq.'+encodeURIComponent(id)+'&order=created_at.asc')||[];};
document.getElementById('newChat').addEventListener('click',()=>{activeId=null;window.dispatchEvent(new Event('liminal:new-conversation'));});
document.getElementById('historyPanel').hidden=true;
})();