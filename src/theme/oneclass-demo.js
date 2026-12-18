/* OneClass.7MIT — Mode Demo (hanya-baca).
   Penegakan sebenarnya ada di server: trigger zz_k7_demo_readonly menolak setiap penulisan yang membawa
   identitas akun demo. Skrip ini hanya membuat pengalamannya rapi: banner "Mode Demo", aksi tulis dicegat
   sebelum dikirim dan diganti pesan yang jelas, log/heartbeat latar dijawab "ok" tanpa dikirim. */
(function(){
  var S=window.OneClassSession,s=null;try{s=S&&S.read()}catch(e){}
  var p=s&&s.profile;if(!p)return;
  var isDemo=String(p.account_key||'').toLowerCase()==='student:akun demo'||/^demo(@7mit)?$/i.test(String(p.username||''));
  if(!isDemo)return;
  window.K7_DEMO=true;document.documentElement.classList.add('k7-demo');

  var MSG='Akun demo hanya bisa melihat. Aksi ini tidak dijalankan.';
  // Aksi baca: dibiarkan lewat.
  var READ=/^(get|list|load|read|view|fetch|search|find|lookup|open)(_|$)|_(list|snapshot|summary|status|statuses|detail|details|profile|info|feed|history)$|^(profile|session|login|logout|summary|overview|detail|students|roster|results|leaderboard|comments|connections|feed|people|directory|messages|statuses|revisions|history|stats|me|mine|my_requests|pricing_settings|trial_list|pos_list|review_queue|period_notice|cycle_summary|conference_info|poll_rooms|s2_outstanding|s2_periods|s2_recent|s2_roster|list_review|list_versions|open_file|open_version|verify_portal_account_password|rows|context|due_context|overview|board|calendar|state)$/i;
  // Kirim log / presence di latar: dijawab sukses tanpa dikirim (bukan aksi pengguna).
  var QUIET=/^(heartbeat|record_cheat|beforeunload|escape_key|quiz_close_button|account_log_event|account_tracker_event|end_chat_moderator_session_v3|signal)$/i;
  // Fungsi yang selalu ditolak untuk demo (biaya AI / unggah berkas).
  var DENY_FN=/^(gemini-ai|gemini-ai-org|intelligence-7mit-ai|quiz7-ai|cm-ai|storage-upload|email-api|mail7mit-api)$/i;
  var QUIET_FN=/^(account-device-log|drive7-presence)$/i;
  var READ_RPC=/^(get_|k7_portal_hours$|start_chat_user_session_v4$|verify_portal_account_password$)|(_snapshot|_statuses|_status|_list)$/i;

  function bodyObj(b){if(b==null)return{};if(typeof b==='string'){try{return JSON.parse(b)||{}}catch(e){return{}}}
    if(typeof FormData!=='undefined'&&b instanceof FormData)return{__form:true};if(typeof Blob!=='undefined'&&b instanceof Blob)return{__form:true};
    if(b instanceof ArrayBuffer||(typeof ArrayBuffer!=='undefined'&&ArrayBuffer.isView&&ArrayBuffer.isView(b)))return{__form:true};return{}}
  // Hasil: 'ok' (kirim), 'quiet' (jawab sukses palsu), 'block' (tolak dengan pesan).
  function judge(url,method,body){
    url=String(url||'');method=String(method||'GET').toUpperCase();
    var m=url.match(/\/functions\/v1\/([a-z0-9_-]+)/i),r=url.match(/\/rest\/v1\/rpc\/([a-z0-9_]+)/i),t=!r&&url.match(/\/rest\/v1\/([a-z0-9_]+)/i),q,a;
    if(m){
      if(QUIET_FN.test(m[1]))return'quiet';
      if(DENY_FN.test(m[1]))return method==='GET'?'ok':'block';
      if(method==='GET'||method==='HEAD'||method==='OPTIONS')return'ok';
      q=bodyObj(body);if(q.__form)return'block';
      a=String(q.action||q.op||q.mode||q.type||'');try{a=a||new URL(url,location.href).searchParams.get('action')||''}catch(e){}
      if(!a)return'ok';if(QUIET.test(a))return'quiet';return READ.test(a)?'ok':'block';
    }
    if(r){
      if(QUIET.test(r[1]))return'quiet';
      if(/_api_authorized$/i.test(r[1])){q=bodyObj(body);a=String(q.p_action||'');if(QUIET.test(a))return'quiet';return READ.test(a)?'ok':'block'}
      return READ_RPC.test(r[1])?'ok':'block';
    }
    if(t)return(method==='GET'||method==='HEAD')?'ok':'block';
    return'ok';
  }

  var lastToast=0;
  function toast(){
    var now=Date.now();if(now-lastToast<1200)return;lastToast=now;
    var w=document.getElementById('k7DemoToast');
    if(!w){w=document.createElement('div');w.id='k7DemoToast';w.className='k7ds k7-demo-toastwrap';w.setAttribute('role','status');w.setAttribute('aria-live','polite');document.body.appendChild(w)}
    w.innerHTML='<div class="m7-toast"><span class="m7-toast-dot" aria-hidden="true"></span><span></span></div>';w.querySelector('span:last-child').textContent=MSG;
    w.classList.remove('k7-on');void w.offsetWidth;w.classList.add('k7-on');clearTimeout(toast.t);toast.t=setTimeout(function(){w.classList.remove('k7-on')},3200);
  }
  function fake(kind){
    var body=kind==='quiet'?{ok:true,demo:true}:{ok:false,demo:true,read_only:true,error:MSG,message:MSG};
    return new Response(JSON.stringify(body),{status:kind==='quiet'?200:403,headers:{'Content-Type':'application/json'}});
  }

  var of=window.fetch;
  if(of)window.fetch=function(input,init){
    try{
      var url=typeof input==='string'?input:(input&&input.url)||'',method=(init&&init.method)||(input&&input.method)||'GET',body=init&&init.body;
      var v=judge(url,method,body);
      if(v==='quiet')return Promise.resolve(fake('quiet'));
      if(v==='block'){toast();return Promise.resolve(fake('block'))}
    }catch(e){}
    return of.apply(this,arguments);
  };
  var X=window.XMLHttpRequest;
  if(X){var oo=X.prototype.open,os=X.prototype.send;
    X.prototype.open=function(m,u){this.__k7m=m;this.__k7u=u;return oo.apply(this,arguments)};
    X.prototype.send=function(b){
      var v='ok';try{v=judge(this.__k7u,this.__k7m,b)}catch(e){}
      if(v==='ok')return os.apply(this,arguments);
      var x=this,ok=v==='quiet',txt=JSON.stringify(ok?{ok:true,demo:true}:{ok:false,demo:true,read_only:true,error:MSG});if(!ok)toast();
      setTimeout(function(){
        try{Object.defineProperty(x,'readyState',{value:4,configurable:true});Object.defineProperty(x,'status',{value:ok?200:403,configurable:true});
          Object.defineProperty(x,'responseText',{value:txt,configurable:true});Object.defineProperty(x,'response',{value:txt,configurable:true})}catch(e){}
        try{x.onreadystatechange&&x.onreadystatechange(new Event('readystatechange'))}catch(e){}
        try{x.dispatchEvent(new Event('readystatechange'))}catch(e){}
        try{x.onload&&x.onload(new ProgressEvent('load'))}catch(e){}
        try{x.dispatchEvent(new ProgressEvent('load'));x.dispatchEvent(new ProgressEvent('loadend'))}catch(e){}
      },0);
    };
  }

  function banner(){
    if(document.getElementById('k7DemoBar'))return;
    var b=document.createElement('div');b.id='k7DemoBar';b.className='k7ds k7-demo-bar';b.setAttribute('role','note');
    b.title='Kamu sedang melihat portal siswa sebagai Akun Demo. Semua bisa dilihat, tapi aksi seperti kirim, simpan, dan bayar tidak dijalankan.';
    b.innerHTML='<span class="k7-demo-tag">Mode Demo</span><span class="k7-demo-txt">Hanya bisa melihat. Aksi tidak dijalankan.</span>';
    document.body.appendChild(b);
  }
  var st=document.createElement('style');
  st.textContent='.k7-demo-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147482000;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 32px);padding:6px 14px 6px 6px;border-radius:999px;background:var(--surface-raised);color:var(--ink);border:1px solid var(--line);box-shadow:0 8px 24px rgba(60,10,20,.14);font:500 13px/1.3 var(--font-sans);pointer-events:none}'+
    '.k7-demo-bar b{font-weight:700}.k7-demo-tag{flex:none;padding:2px 10px;border-radius:999px;background:var(--maroon);color:var(--on-maroon);font-weight:700;font-size:12px;letter-spacing:.02em}'+
    '.k7-demo-toastwrap{position:fixed;left:50%;bottom:64px;z-index:2147482500;transform:translate(-50%,20px);opacity:0;pointer-events:none;transition:opacity .25s ease,transform .3s cubic-bezier(.2,.8,.2,1)}'+
    '.k7-demo-toastwrap.k7-on{opacity:1;transform:translate(-50%,0)}'+
    '@media(max-width:900px){.k7-demo-bar{left:auto;right:12px;bottom:auto;top:calc(22px + env(safe-area-inset-top,0px));transform:none;padding:4px}.k7-demo-txt{display:none}.k7-demo-toastwrap{left:16px;right:16px;bottom:calc(110px + env(safe-area-inset-bottom,0px));transform:translateY(20px)}.k7-demo-toastwrap.k7-on{transform:none}.k7-demo-toastwrap .m7-toast{max-width:none}}';
  document.head.appendChild(st);
  if(document.body)banner();else document.addEventListener('DOMContentLoaded',banner);
})();
