(()=>{
  const button=document.getElementById('accountButton');
  const dialog=document.getElementById('authDialog');
  const close=document.getElementById('authClose');
  const form=document.getElementById('authForm');
  const feedback=document.getElementById('authFeedback');
  if(!button||!dialog)return;
  // Keep sign-in functional even if the main workspace script fails to initialize.
  form?.addEventListener('submit',async event=>{
    if(window.LiminalAuth?.authenticate)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const email=document.getElementById('authEmail')?.value.trim();
    const password=document.getElementById('authPassword')?.value;
    const submit=document.getElementById('authSubmit');
    if(!email||!password){if(feedback)feedback.textContent='Please enter your email address and password.';return;}
    if(submit)submit.disabled=true;
    if(feedback)feedback.textContent='Connecting to Liminal…';
    try{
      const configResponse=await fetch('/api/config',{cache:'no-store'});
      const config=await configResponse.json();
      if(!configResponse.ok||!config.supabaseAnonKey)throw new Error('Authentication configuration is unavailable.');
      const response=await fetch('/api/auth/token?grant_type=password',{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':config.supabaseAnonKey},
        body:JSON.stringify({email,password})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.msg||data.message||data.error_description||data.error||'Sign-in failed ('+response.status+').');
      if(!data.access_token||!data.user)throw new Error('The server did not return a valid signed-in session.');
      localStorage.setItem('liminal_auth_session',JSON.stringify(data));
      window.LiminalAuth=window.LiminalAuth||{};
      window.LiminalAuth.accessToken=data.access_token;
      const metadata=data.user.user_metadata||{};
      const label=metadata.full_name||metadata.name||metadata.username||data.user.email?.split('@')[0]||'Account';
      button.textContent=String(label).trim().slice(0,28)||'Account';
      button.title=data.user.email||'Account';
      button.setAttribute('aria-label','Account: '+button.textContent);
      if(feedback)feedback.textContent='Successfully signed in.';
      window.setTimeout(hide,650);
    }catch(error){
      if(feedback)feedback.textContent=error.message||'Authentication failed. Please try again.';
    }finally{if(submit)submit.disabled=false;}
  },true);
  const open=()=>{
    if(button.textContent.trim()!=='Sign in'&&window.LiminalAuth?.accessToken)return;
    dialog.hidden=false;
    dialog.classList.add('is-open');
    dialog.style.visibility='visible';
    dialog.style.opacity='1';
    dialog.style.pointerEvents='auto';
    document.body.classList.add('auth-modal-open');
  };
  const hide=()=>{
    dialog.classList.remove('is-open');
    dialog.style.opacity='0';
    dialog.style.pointerEvents='none';
    document.body.classList.remove('auth-modal-open');
    window.setTimeout(()=>{if(!dialog.classList.contains('is-open'))dialog.hidden=true;},260);
  };
  button.addEventListener('click',open,true);
  close?.addEventListener('click',hide);
  dialog.addEventListener('click',event=>{if(event.target===dialog)hide();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!dialog.hidden)hide();});
})();