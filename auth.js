(()=>{
const dialog=document.getElementById('authDialog');
const form=document.getElementById('authForm');
const accountButton=document.getElementById('accountButton');
const feedback=document.getElementById('authFeedback');
const title=document.getElementById('authTitle');
const description=document.getElementById('authDescription');
const submit=document.getElementById('authSubmit');
const switchButton=document.getElementById('authSwitch');
let client=null,config={},mode='login',user=null,activeId=null;
const api=window.LiminalAuth={ready:null,accessToken:null};
const say=m=>feedback.textContent=m||'';
const savedSession=()=>{try{return JSON.parse(localStorage.getItem('liminal_auth_session')||'null')}catch{return null}};
const storeSession=s=>{if(s){localStorage.setItem('liminal_auth_session',JSON.stringify(s));api.accessToken=s.access_token||null;user=s.user||null;}else{localStorage.removeItem('liminal_auth_session');api.accessToken=null;user=null;}};
async function authRequest(path,body,token){
 const headers={'Content-Type':'application/json','apikey':config.supabaseAnonKey};
 if(token)headers.Authorization='Bearer '+token;
 const response=await fetch(config.supabaseUrl+'/auth/v1/'+path,{method:'POST',headers,body:JSON.stringify(body||{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.msg||data.message||data.error_description||data.error||'Permintaan autentikasi gagal ('+response.status+').');
 return data;
}
api.ready=(async()=>{
 try{
  const response=await fetch('/api/config',{cache:'no-store'});
  config=await response.json();
 }catch(error){throw new Error('Konfigurasi autentikasi tidak dapat dimuat.');}
 if(!config.supabaseUrl||!config.supabaseAnonKey)throw new Error('Konfigurasi Supabase belum tersedia.');
 if(window.supabase&&typeof window.supabase.createClient==='function'){
  client=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey);
  const {data}=await client.auth.getSession();
  await applySession(data.session);
  client.auth.onAuthStateChange((_event,session)=>setTimeout(()=>applySession(session),0));
 }else{
  const saved=savedSession();
  if(saved?.access_token&&saved?.user){storeSession(saved);accountButton.textContent=saved.user.email?.split('@')[0]||'Account';accountButton.title=saved.user.email||'Signed in';}
 }
 return true;
})().catch(error=>{console.error('Liminal auth initialization:',error);accountButton.title='Login belum siap';return false;});
async function applySession(session){
 user=session?.user||null;api.accessToken=session?.access_token||null;
 if(session)storeSession(session);else storeSession(null);
 accountButton.textContent=user?(user.email?.split('@')[0]||'Account'):'Sign in';
 accountButton.title=user?.email||'Sign in to Liminal';
 if(user&&client)await loadConversations();
 else if(!user){activeId=null;document.getElementById('conversationList').innerHTML='';document.getElementById('historyPanel').hidden=true;}
}
function show(m){
 mode=m;title.textContent=m==='login'?'Welcome back.':'Create your space.';
 description.textContent=m==='login'?'Sign in to continue your conversations.':'Create an account to keep your conversations in sync.';
 submit.innerHTML=(m==='login'?'Sign in':'Create account')+' <span>↗</span>';
 switchButton.textContent=m==='login'?'New to Liminal? Create an account':'Already have an account? Sign in';
 say('');dialog.hidden=false;dialog.classList.add('is-open');
}
accountButton.addEventListener('click',async()=>{
 const ready=await api.ready;
 if(user){
  if(confirm('Sign out of Liminal?')){
   try{if(client)await client.auth.signOut();else if(api.accessToken)await authRequest('logout',{},api.accessToken);}
   catch(error){console.warn('Sign out:',error.message);}
   storeSession(null);accountButton.textContent='Sign in';accountButton.title='Sign in to Liminal';
  }
 }else{show('login');if(!ready)say('Konfigurasi autentikasi belum berhasil dimuat. Muat ulang halaman dan coba lagi.');}
});
document.getElementById('authClose').addEventListener('click',()=>{dialog.hidden=true;dialog.classList.remove('is-open');});
switchButton.addEventListener('click',()=>show(mode==='login'?'signup':'login'));
async function authenticate(e){
 if(e)e.preventDefault();
 const email=document.getElementById('authEmail').value.trim();
 const password=document.getElementById('authPassword').value;
 if(!email||!password){say('Masukkan email dan password terlebih dahulu.');return;}
 if(password.length<8){say('Password harus terdiri dari minimal 8 karakter.');return;}
 submit.disabled=true;say('Menghubungkan ke Liminal…');
 try{
  await api.ready;
  if(!config.supabaseUrl||!config.supabaseAnonKey)throw new Error('Konfigurasi Supabase belum tersedia. Muat ulang halaman.');
  let result;
  if(client){
   const action=mode==='login'?client.auth.signInWithPassword({email,password}):client.auth.signUp({email,password});
   result=await Promise.race([action,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Koneksi ke layanan login terlalu lama. Periksa koneksi internet lalu coba lagi.')),20000))]);
   if(result.error)throw result.error;
   if(mode==='signup'&&!result.data.session){say('Akun berhasil dibuat. Periksa email untuk konfirmasi sebelum masuk.');return;}
   await applySession(result.data.session);
  }else{
   const data=mode==='login'
    ?await authRequest('token?grant_type=password',{email,password})
    :await authRequest('signup',{email,password});
   if(mode==='signup'&&!data.access_token){say('Permintaan pembuatan akun berhasil. Periksa email untuk konfirmasi sebelum masuk.');return;}
   if(data.access_token){
    storeSession(data);
    accountButton.textContent=data.user?.email?.split('@')[0]||'Account';
    accountButton.title=data.user?.email||'Signed in';
   }
  }
  say('Berhasil '+(mode==='login'?'masuk.':'membuat akun dan masuk.'));
  setTimeout(()=>{dialog.hidden=true;dialog.classList.remove('is-open');},650);
 }catch(error){say(error.message||'Autentikasi gagal. Silakan coba lagi.');}
 finally{submit.disabled=false;}
}
api.authenticate=authenticate;form.onsubmit=authenticate;submit.onclick=authenticate;
async function loadConversations(){
 if(!client||!user)return;
 const {data,error}=await client.from('conversations').select('id,title').order('updated_at',{ascending:false}).limit(30);
 if(error){console.warn('Liminal history:',error.message);return;}
 const list=document.getElementById('conversationList');list.innerHTML='';
 (data||[]).forEach(item=>{const b=document.createElement('button');b.type='button';b.className='conversation-item';b.textContent=item.title||'New conversation';b.title=b.textContent;b.addEventListener('click',()=>{activeId=item.id;window.dispatchEvent(new CustomEvent('liminal:open-conversation',{detail:{id:item.id}}));});list.append(b);});
 document.getElementById('historyPanel').hidden=!user;
}
api.saveMessage=async(role,content,model)=>{
 await api.ready;if(!user||!client)return;
 try{
  if(!activeId){const {data,error}=await client.from('conversations').insert({user_id:user.id,title:role==='user'?content.slice(0,72):'New conversation',model}).select('id').single();if(error)throw error;activeId=data.id;}
  const {error}=await client.from('messages').insert({conversation_id:activeId,user_id:user.id,role,content,model});if(error)throw error;
  await client.from('conversations').update({updated_at:new Date().toISOString()}).eq('id',activeId);await loadConversations();
 }catch(error){console.error('Could not save conversation:',error.message);if(error.code==='42P01'||error.code==='PGRST205')alert('Database LIMINAL belum dibuat. Jalankan file supabase/schema.sql di Supabase SQL Editor.');}
};
api.getMessages=async id=>{await api.ready;if(!client||!user)throw new Error('Riwayat percakapan memerlukan koneksi database.');const {data,error}=await client.from('messages').select('role,content,created_at').eq('conversation_id',id).order('created_at',{ascending:true});if(error)throw error;return data||[];};
document.getElementById('newChat').addEventListener('click',()=>{activeId=null;window.dispatchEvent(new Event('liminal:new-conversation'));});
document.getElementById('historyPanel').hidden=true;
})();