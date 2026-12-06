(()=>{
  const button=document.getElementById('accountButton');
  const dialog=document.getElementById('authDialog');
  const close=document.getElementById('authClose');
  const form=document.getElementById('authForm');
  const feedback=document.getElementById('authFeedback');
  if(!button||!dialog)return;
  // Prevent a native form navigation even if the main auth script fails to initialize.
  form?.addEventListener('submit',event=>{
    event.preventDefault();
    if(!window.LiminalAuth?.authenticate&&feedback){
      feedback.textContent='The sign-in handler did not load. Please refresh the page and try again.';
    }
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