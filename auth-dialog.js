(()=>{
  const button=document.getElementById('accountButton');
  const dialog=document.getElementById('authDialog');
  const close=document.getElementById('authClose');
  const form=document.getElementById('authForm');
  const feedback=document.getElementById('authFeedback');
  if(!button||!dialog)return;

  const readSession=()=>{try{return JSON.parse(localStorage.getItem('liminal_auth_session')||'null')}catch{return null}};
  const writeSession=session=>{
    if(session)localStorage.setItem('liminal_auth_session',JSON.stringify(session));
    else localStorage.removeItem('liminal_auth_session');
    window.LiminalAuth=window.LiminalAuth||{};
    window.LiminalAuth.accessToken=session?.access_token||null;
  };
  const labelFor=user=>{
    const m=user?.user_metadata||{};
    return String(m.full_name||m.name||m.username||user?.email?.split('@')[0]||'Account').trim().slice(0,28)||'Account';
  };
  const updateButton=session=>{
    const user=session?.user;
    button.textContent=user?labelFor(user):'Sign in';
    button.title=user?.email||'Sign in to Liminal';
    button.setAttribute('aria-label',user?'Account: '+labelFor(user):'Sign in to Liminal');
  };
  const hide=()=>{
    dialog.classList.remove('is-open');
    dialog.style.opacity='0';
    dialog.style.pointerEvents='none';
    document.body.classList.remove('auth-modal-open');
    window.setTimeout(()=>{if(!dialog.classList.contains('is-open'))dialog.hidden=true;},260);
  };
  const open=()=>{
    dialog.hidden=false;
    dialog.classList.add('is-open');
    dialog.style.visibility='visible';
    dialog.style.opacity='1';
    dialog.style.pointerEvents='auto';
    document.body.classList.add('auth-modal-open');
  };

  // Restore the account label immediately, then rotate the refresh token with Supabase.
  let session=readSession();
  if(session?.access_token&&session?.user)updateButton(session);
  if(session?.refresh_token){
    fetch('/api/config',{cache:'no-store'}).then(r=>r.json()).then(config=>{
      if(!config.supabaseAnonKey)throw new Error('Authentication configuration unavailable');
      return fetch('/api/auth/token?grant_type=refresh_token',{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':config.supabaseAnonKey},
        body:JSON.stringify({refresh_token:session.refresh_token})
      });
    }).then(async response=>{
      const data=await response.json().catch(()=>({}));
      if(!response.ok||!data.access_token||!data.user)throw new Error(data.msg||data.message||'Session refresh failed');
      session=data;writeSession(data);updateButton(data);
      window.dispatchEvent(new CustomEvent('liminal:session-restored',{detail:{session:data}}));
    }).catch(error=>{
      console.warn('Liminal session restore:',error.message);
      // Keep a still-present session visible; only clear it when Supabase explicitly rejects refresh.
    });
  }

  // Provide an account dropdown independently of the main workspace script.
  const style=document.createElement('style');
  style.textContent='.liminal-account-wrap{position:relative;display:inline-flex;min-width:0}.liminal-account-menu{position:fixed;z-index:10060;box-sizing:border-box;width:min(200px,calc(100vw - 24px));max-width:calc(100vw - 24px);padding:10px;border:1px solid rgba(193,170,255,.3);border-radius:14px;background:rgba(15,13,24,.98);box-shadow:0 14px 40px rgba(0,0,0,.48);color:#fff}.liminal-account-menu[hidden]{display:none!important}.liminal-account-email{display:block;max-width:100%;min-width:0;overflow-wrap:anywhere;padding:5px 7px 12px;color:rgba(255,255,255,.72);font-size:12px;line-height:1.5}.liminal-account-signout{display:block;box-sizing:border-box;width:100%;max-width:100%;padding:10px 12px;border:1px solid rgba(255,100,150,.38);border-radius:9px;background:rgba(255,70,130,.12);color:#fff;text-align:left;cursor:pointer}.liminal-account-signout:disabled{opacity:.55;cursor:wait}@media(max-width:760px){.liminal-account-menu{width:min(200px,calc(100vw - 24px));padding:9px}.liminal-account-signout{padding:9px 10px}}';
  document.head.append(style);
  const wrap=document.createElement('span');
  wrap.className='liminal-account-wrap';
  button.parentNode.insertBefore(wrap,button);
  wrap.append(button);
  const menu=document.createElement('div');
  menu.className='liminal-account-menu';
  menu.hidden=true;
  menu.innerHTML='<span class="liminal-account-email"></span><button class="liminal-account-signout" type="button">Sign out</button>';
  document.body.append(menu);
  const positionMenu=()=>{
    const rect=button.getBoundingClientRect();
    const width=Math.max(0,Math.min(200,window.innerWidth-24));
    const left=Math.max(12,Math.min(rect.right-width,window.innerWidth-width-12));
    const top=Math.max(12,Math.min(rect.bottom+8,window.innerHeight-menu.offsetHeight-12));
    menu.style.width=width+'px';
    menu.style.left=left+'px';
    menu.style.right='auto';
    menu.style.top=top+'px';
  };
  const emailNode=menu.querySelector('.liminal-account-email');
  const signout=menu.querySelector('.liminal-account-signout');
  const toggleMenu=()=>{
    const current=readSession();
    if(!current?.access_token||!current?.user){menu.hidden=true;open();return;}
    emailNode.textContent=current.user.email||'Signed in';
    menu.hidden=!menu.hidden;
    if(!menu.hidden)positionMenu();
    const nav=document.getElementById('siteNav');
    nav?.classList.remove('open');
    document.getElementById('menuToggle')?.setAttribute('aria-expanded','false');
  };
  button.addEventListener('click',event=>{
    const current=readSession();
    if(current?.access_token&&current?.user){
      event.preventDefault();event.stopImmediatePropagation();toggleMenu();
    }else{
      event.preventDefault();event.stopImmediatePropagation();open();
    }
  },true);
  signout.addEventListener('click',async()=>{
    const current=readSession();
    signout.disabled=true;
    signout.textContent='Signing out…';
    try{
      if(current?.access_token){
        const configResponse=await fetch('/api/config',{cache:'no-store'});
        const config=await configResponse.json();
        if(config.supabaseAnonKey)await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json','apikey':config.supabaseAnonKey,'Authorization':'Bearer '+current.access_token},body:'{}'});
      }
    }catch(error){console.warn('Liminal sign out:',error.message);}
    writeSession(null);session=null;updateButton(null);menu.hidden=true;
    signout.disabled=false;signout.textContent='Sign out';
    window.dispatchEvent(new Event('liminal:signed-out'));
  });
  document.addEventListener('click',event=>{if(!wrap.contains(event.target)&&!menu.contains(event.target))menu.hidden=true;});
  window.addEventListener('resize',()=>{if(!menu.hidden)positionMenu();});
  window.addEventListener('scroll',()=>{if(!menu.hidden)positionMenu();},true);
  close?.addEventListener('click',hide);
  dialog.addEventListener('click',event=>{if(event.target===dialog)hide();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(!dialog.hidden)hide();menu.hidden=true;}});

  // Main auth.js owns submission when available; this fallback covers its load failure.
  form?.addEventListener('submit',async event=>{
    if(window.LiminalAuth?.authenticate)return;
    event.preventDefault();event.stopImmediatePropagation();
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
        method:'POST',headers:{'Content-Type':'application/json','apikey':config.supabaseAnonKey},
        body:JSON.stringify({email,password})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.msg||data.message||data.error_description||data.error||'Sign-in failed ('+response.status+').');
      if(!data.access_token||!data.user)throw new Error('The server did not return a valid signed-in session.');
      writeSession(data);session=data;updateButton(data);
      if(feedback)feedback.textContent='Successfully signed in.';
      window.setTimeout(hide,650);
    }catch(error){if(feedback)feedback.textContent=error.message||'Authentication failed. Please try again.';}
    finally{if(submit)submit.disabled=false;}
  },true);
})();