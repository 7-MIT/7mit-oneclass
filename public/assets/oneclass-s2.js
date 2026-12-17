/* OneClass.7MIT — fitur semester 2: Tagihan Iuran, Bayar Tunggakan Iuran (siswa), Pusat Iuran di halaman Keuangan
   (guru & pengurus, hanya tabel data), pengingat & rekap Self Reflections.
   Semua tampilan memakai komponen design.7mit (kelas .m7-*) di dalam pembungkus .k7ds (lihat /assets/design.7mit.scoped.css). */
(function(){
  'use strict';
  var MODE=(window.K7_ONECLASS&&window.K7_ONECLASS.mode)||'student';
  var STAFF=MODE==='guru'||MODE==='pengurus';
  var QRIS_FALLBACK='https://lajzrempjyoqkubkumhb.supabase.co/storage/v1/object/public/Manajemen/Payment/QRIS_Kelas_SQ.jpeg';
  var BASE=function(){return String(window.SUPABASE_URL||(window.ONECLASS_CONFIG&&window.ONECLASS_CONFIG.supabaseUrl)||'https://lajzrempjyoqkubkumhb.supabase.co').replace(/\/$/,'')+'/functions/v1/'};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>'"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]})};
  var money=function(n){return 'Rp'+Math.round(Number(n)||0).toLocaleString('id-ID')};
  var $=function(s,r){return (r||document).querySelector(s)};
  var icons=function(){try{window.lucide&&window.lucide.createIcons&&window.lucide.createIcons({attrs:{'aria-hidden':'true'}})}catch(e){}};
  var wibToday=function(){return new Date(Date.now()+7*36e5).toISOString().slice(0,10)};
  var monthName=function(m){var p=m.split('-');return new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(+p[0],+p[1]-1,1)))};
  var dday=function(v){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));if(!m)return String(v||'—');return new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(+m[1],+m[2]-1,+m[3])))};
  var dt=function(v){if(!v)return '—';try{return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(v))}catch(e){return String(v)}};
  var initials=function(n){var p=String(n||'?').trim().split(/\s+/);return ((p[0]||'?')[0]+((p[1]||'')[0]||'')).toUpperCase()};

  async function token(){
    for(var i=0;i<40;i++){
      try{var t=await (window.K7Session&&window.K7Session.getToken&&window.K7Session.getToken());if(t)return t}catch(e){}
      await new Promise(function(r){setTimeout(r,250)});
    }
    throw new Error('Sesi akun tidak tersedia. Muat ulang halaman.');
  }
  async function call(fn,action,payload){
    var t=await token(),anon=window.SUPABASE_ANON_KEY||(window.ONECLASS_CONFIG&&window.ONECLASS_CONFIG.anonKey)||'';
    var ctrl=new AbortController(),timer=setTimeout(function(){ctrl.abort()},30000);
    try{
      var body=Object.assign({action:action},payload||{});
      var r=await fetch(BASE()+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:anon,Authorization:anon?'Bearer '+anon:'','x-7mit-session':t},body:JSON.stringify(body),cache:'no-store',signal:ctrl.signal});
      var raw=await r.text(),d={};try{d=raw?JSON.parse(raw):{}}catch(e){}
      if(!r.ok||d.ok===false)throw new Error(d.message||('Server menjawab '+r.status));
      return d;
    }catch(e){if(e&&e.name==='AbortError')throw new Error('Server terlalu lama merespons. Coba lagi.');throw e}
    finally{clearTimeout(timer)}
  }
  var dues=function(a,p){return call('class-dues-api',a,p)};
  var journal=function(a,p){return call('personal-journal-api',a,p)};

  // [3,4,5,7] -> "P3–P5, P7"
  function ranges(nums){
    var n=nums.slice().sort(function(a,b){return a-b}),out=[],i=0;
    while(i<n.length){var s=n[i],e=s;while(i+1<n.length&&n[i+1]===e+1){e=n[++i]}out.push(s===e?'P'+s:'P'+s+'–P'+e);i++}
    return out.join(', ');
  }

  /* ---------- Komponen design.7mit ---------- */
  // Badge: success = Lunas/Disetujui, warning = Menunggu, danger = Lewat/Ditolak, neutral = netral, '' = info/Baru (maroon-soft).
  function badge(kind,text){return '<span class="m7-badge'+(kind?' m7-badge-'+kind:'')+'">'+esc(text)+'</span>'}
  // Alert: '' (info), success, warning, danger.
  function alertBox(kind,title,text,extra){
    var ic=kind==='success'?'✓':kind==='warning'||kind==='danger'?'!':'i';
    return '<div class="m7-alert'+(kind?' m7-alert-'+kind:'')+'" role="'+(kind==='danger'?'alert':'status')+'"><span class="m7-alert-ic" aria-hidden="true">'+ic+'</span><div><b>'+esc(title)+'</b>'+(text?'<i>'+esc(text)+'</i>':'')+(extra||'')+'</div></div>';
  }
  function card(o){
    return '<article class="m7-card'+(o.cls?' '+o.cls:'')+'">'+
      (o.eyebrow?'<div class="m7-card-eyebrow">'+esc(o.eyebrow)+'</div>':'')+
      (o.title?'<h3 class="m7-card-title">'+esc(o.title)+(o.badge?' '+o.badge:'')+'</h3>':'')+
      (o.sub?'<p class="m7-card-title-en">'+esc(o.sub)+'</p>':'')+
      (o.body||'')+
      (o.foot?'<div class="m7-card-foot">'+o.foot+'</div>':'')+'</article>';
  }
  function empty(title,text,btn){return '<div class="m7-empty"><div class="m7-empty-mark" aria-hidden="true"></div><h4>'+esc(title)+'</h4><p>'+esc(text)+'</p>'+(btn||'')+'</div>'}
  function table(label,head,rows){
    return '<div class="m7-table-wrap" tabindex="0" role="region" aria-label="'+esc(label)+'"><table class="m7-table"><thead><tr>'+
      head.map(function(h){return '<th'+(h.num?' class="m7-num"':'')+' scope="col">'+esc(h.t)+'</th>'}).join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
  }
  function who(name){return '<span class="m7-who"><span class="m7-avatar m7-avatar-sm" aria-hidden="true">'+esc(initials(name))+'</span>'+esc(name)+'</span>'}
  function loading(t){return '<div class="s2-loading" role="status"><span class="m7-spinner" aria-hidden="true"></span>'+esc(t||'Memuat…')+'</div>'}
  function stat(label,value,note,brand){return '<div class="m7-card s2-stat'+(brand?' s2-stat-brand':'')+'"><div class="m7-card-eyebrow">'+esc(label)+'</div><div class="s2-figure">'+esc(value)+'</div>'+(note?'<div class="m7-card-meta">'+esc(note)+'</div>':'')+'</div>'}
  function progress(label,value,pct){return '<div class="m7-progress"><div class="m7-progress-top"><span>'+esc(label)+'</span><span>'+esc(value)+'</span></div><div class="m7-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="'+esc(label)+'"><i style="width:'+pct+'%"></i></div></div>'}
  function steps(cur,labels){return '<ol class="m7-steps" aria-label="Langkah pembayaran">'+labels.map(function(l,i){var n=i+1;return '<li class="m7-step'+(n<cur?' is-done':n===cur?' is-current':'')+'"'+(n===cur?' aria-current="step"':'')+'><span class="m7-step-n">'+(n<cur?'✓':n)+'</span>'+esc(l)+'</li>'}).join('')+'</ol>'}
  function tabs(name,cur,list){return '<div class="m7-tabs" role="tablist" aria-label="'+esc(name)+'">'+list.map(function(t){return '<button type="button" class="m7-tab" role="tab" aria-selected="'+(cur===t.id)+'" data-s2-tab="'+t.id+'">'+esc(t.label)+(t.count!=null?'<span class="m7-count">'+t.count+'</span>':'')+'</button>'}).join('')+'</div>'}
  var searchIco='<svg class="m7-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var uploadIco='<svg class="m7-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/></svg>';

  // Toast (komponen Toast design.7mit), muncul sebentar di bawah layar.
  var toastTimer=null;
  function toast(text,ok){
    var host=document.getElementById('s2Toast');
    if(!host){host=document.createElement('div');host.id='s2Toast';host.className='k7ds s2-toast-host';host.setAttribute('aria-live','polite');document.body.appendChild(host)}
    host.innerHTML='<div class="m7-toast'+(ok?' m7-toast-ok':'')+'"><span class="m7-toast-dot" aria-hidden="true"></span><span>'+esc(text)+'</span><button type="button" data-s2-toast-close>Tutup</button></div>';
    clearTimeout(toastTimer);toastTimer=setTimeout(function(){host.innerHTML=''},4200);
  }

  // Dialog konfirmasi (komponen Dialog design.7mit), pengganti window.confirm.
  function confirmDialog(o){
    return new Promise(function(resolve){
      var prev=document.activeElement,host=document.createElement('div');
      host.className='k7ds s2-dialog-host';
      host.innerHTML='<div class="m7-scrim s2-scrim"><div class="m7-dialog" role="dialog" aria-modal="true" aria-labelledby="s2DlgT" aria-describedby="s2DlgD"><div class="m7-dialog-head">'+(o.danger?'<span class="m7-dialog-sign" aria-hidden="true"></span>':'')+
        '<div><h3 id="s2DlgT">'+esc(o.title)+'</h3><p id="s2DlgD">'+esc(o.text||'')+'</p></div></div><div class="m7-dialog-foot"><button type="button" class="m7-btn" data-dlg="0">'+esc(o.cancel||'Batal')+'</button><button type="button" class="m7-btn '+(o.danger?'m7-btn-danger':'m7-btn-primary')+'" data-dlg="1">'+esc(o.ok||'Lanjutkan')+'</button></div></div></div>';
      document.body.appendChild(host);
      var btns=host.querySelectorAll('[data-dlg]');
      function done(v){document.removeEventListener('keydown',key,true);host.remove();try{prev&&prev.focus&&prev.focus()}catch(e){}resolve(v)}
      function key(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(false)}if(e.key==='Tab'){var f=btns[0],l=btns[btns.length-1];if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus()}else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus()}}}
      document.addEventListener('keydown',key,true);
      host.addEventListener('click',function(e){var b=e.target.closest('[data-dlg]');if(b)done(b.dataset.dlg==='1');else if(e.target.classList.contains('s2-scrim'))done(false)});
      btns[btns.length-1].focus();
    });
  }

  var style=document.createElement('style');
  style.textContent=[
    '.k7ds .s2-grid{display:grid;gap:var(--space-4);grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}',
    '.k7ds .s2-stats{display:grid;gap:var(--space-3);grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))}',
    '.k7ds .s2-stat{padding:var(--space-4);gap:var(--space-1)}',
    '.k7ds .s2-stat-brand{background:var(--maroon);border-color:var(--maroon)}',
    '.k7ds .s2-stat-brand .m7-card-eyebrow,.k7ds .s2-stat-brand .s2-figure,.k7ds .s2-stat-brand .m7-card-meta{color:var(--on-maroon)}',
    '.k7ds .s2-stat-brand .m7-card-eyebrow::before{background:var(--on-maroon);opacity:.6}',
    '.k7ds .s2-figure{font-size:28px;line-height:1.15;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ink)}',
    '.k7ds .s2-section{display:grid;gap:var(--space-4);min-width:0}',
    '.k7ds .s2-row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}',
    '.k7ds .s2-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:var(--space-3)}',
    '.k7ds .s2-title{margin:0;font-family:var(--font-display);font-size:28px;line-height:1.15;color:var(--ink)}',
    '.k7ds .s2-lead{margin:4px 0 0;color:var(--ink-muted);font-size:14px}',
    '.k7ds .s2-loading{display:flex;align-items:center;gap:var(--space-2);color:var(--ink-muted);font-size:14px;padding:var(--space-2) 0}',
    '.k7ds .s2-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '.k7ds .m7-card .m7-table-wrap{border-radius:var(--radius-md)}',
    '.k7ds .m7-card-title .m7-badge{vertical-align:middle;margin-left:6px;font-family:var(--font-sans)}',
    '.k7ds .m7-alert i{font-style:normal}',
    '.k7ds .s2-methods{display:grid;gap:var(--space-3);grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))}',
    '.k7ds .s2-method{display:flex;gap:var(--space-3);align-items:flex-start;padding:var(--space-4);border:1.5px solid var(--line);border-radius:var(--radius-md);background:var(--surface-raised);cursor:pointer}',
    '.k7ds .s2-method:has(input:checked){border-color:var(--maroon);background:var(--maroon-soft)}',
    '.k7ds .s2-method input{margin-top:3px;accent-color:var(--maroon);width:18px;height:18px;flex:none}',
    '.k7ds .s2-method b{display:block;color:var(--ink)}',
    '.k7ds .s2-method small{display:block;color:var(--ink-muted);font-size:13px}',
    '.k7ds .s2-hosthead{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);flex-wrap:wrap;margin:0 0 var(--space-3)}',
    '.k7ds .s2-hosthead .m7-btn svg{width:16px;height:16px}',
    '.dues-shell.as-page{position:static!important;inset:auto!important;z-index:auto!important;padding:0!important;display:none!important}',
    '.dues-shell.as-page.open{display:block!important}',
    '.dues-shell.as-page .dues-backdrop,.dues-shell.as-page [data-dues-close],.tx-center.as-page .tx-backdrop,.tx-center.as-page .tx-close{display:none!important}',
    '.dues-shell.as-page .dues-modal{width:100%!important;max-width:none!important;max-height:none!important;overflow:visible!important;box-shadow:none!important;animation:none!important;border-radius:20px!important}',
    '.dues-shell.as-page .dues-modal-body{max-height:none!important;overflow:visible!important}',
    '.tx-center.as-page{position:static!important;inset:auto!important;z-index:auto!important;padding:0!important;display:none!important}',
    '.tx-center.as-page.open{display:block!important}',
    '.tx-center.as-page .tx-shell{width:100%!important;max-width:none!important;height:calc(100dvh - 190px)!important;min-height:560px;box-shadow:none!important;animation:none!important;border-radius:20px!important}',
    '@media(max-width:640px){.tx-center.as-page .tx-shell{height:auto!important;min-height:0;border-radius:16px!important}.tx-center.as-page .tx-body{overflow:visible!important}}',
    '.k7ds .s2-timer{display:grid;gap:var(--space-1);padding:var(--space-3);border:1px solid var(--line);border-radius:var(--radius-md);background:var(--surface-raised)}',
    '.k7ds .s2-timer .m7-progress-top span:first-child{display:inline-flex;align-items:center;gap:6px}',
    '.k7ds .s2-timer .m7-progress-top svg{width:16px;height:16px}',
    '.k7ds .s2-timer-val{font:700 18px/1 var(--font-sans);font-variant-numeric:tabular-nums;color:var(--ink)}',
    '.k7ds .s2-timer-note{color:var(--ink-muted);font-size:12px}',
    '.k7ds .s2-timer.is-low{border-color:var(--maroon)}',
    '.k7ds .s2-timer.is-low .s2-timer-val{color:var(--maroon)}',
    '.k7ds .s2-code{font:700 32px/1.1 var(--font-sans);letter-spacing:.12em;color:var(--link);font-variant-numeric:tabular-nums;word-break:break-all}',
    '.k7ds .s2-qris{display:block;width:100%;max-width:280px;border-radius:var(--radius-md);border:1px solid var(--line);background:#fff;margin:0 auto}',
    '.k7ds .s2-drop{cursor:pointer;position:relative}',
    '.k7ds .s2-drop input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}',
    '.k7ds .s2-drop:focus-within{outline:2px solid var(--focus);outline-offset:2px}',
    '.k7ds .s2-drop span{color:var(--ink-muted);font-size:13px}',
    '.k7ds .m7-steps{display:flex;flex-wrap:wrap;gap:var(--space-2) var(--space-4)}',
    '.k7ds .m7-tabs{overflow-x:auto;scrollbar-width:none}',
    '.k7ds .m7-tab{white-space:nowrap}',
    '.k7ds .m7-crumbs a{cursor:pointer}',
    '.k7ds.dq{display:grid;gap:var(--space-3);min-width:0}',
    '.k7ds.dq .m7-tabs{gap:var(--space-4)}',
    '.k7ds .dq-list{display:grid;gap:var(--space-3)}',
    '.k7ds .dq-card{padding:var(--space-4);gap:var(--space-2)}',
    '.k7ds .dq-arrear{box-shadow:inset 4px 0 0 var(--alert)}',
    '.k7ds .dq-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2);flex-wrap:wrap}',
    '.k7ds .dq-amt{font-size:18px;font-variant-numeric:tabular-nums;color:var(--ink)}',
    '.k7ds .dq-badges,.k7ds .dq-actions{display:flex;flex-wrap:wrap;gap:var(--space-2)}',
    '.k7ds .dq-code{font-size:14px;color:var(--ink-muted)}',
    '.k7ds .dq-code b{font-size:18px;letter-spacing:.08em;color:var(--link)}',
    '.k7ds .dq-proof{align-self:flex-start;text-decoration:none}',
    '.k7ds .dq .m7-card-foot{padding-top:var(--space-2)}',
    '.s2-dialog-host{position:fixed;inset:0;z-index:100700}',
    '.s2-dialog-host .s2-scrim{position:absolute;inset:0;padding:16px}',
    '#s2DashSlot{margin:18px 0}',
    '#s2DashSlot:empty{display:none}',
    '#s2DuesRoot{margin:18px 0}',
    '#s2DuesRoot:empty{display:none}',
    '#s2ArrearsRoot{max-width:920px}',
    '.s2-toast-host{position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100600;width:max-content;max-width:calc(100vw - 32px)}',
    '.s2-toast-host:empty{display:none}'
  ].join('\n');
  document.head.appendChild(style);

  /* ---------------- Ringkasan (dashboard) ---------------- */
  function statusOf(x){
    if(x.active_payment&&x.active_payment.method==='qris'&&!x.active_payment.has_proof)return badge('warning','Bukti belum diunggah');
    if(x.processing>0)return badge('warning','Menunggu konfirmasi');
    if(x.running)return badge('','Periode berjalan');
    return badge('danger','Lewat jatuh tempo');
  }
  async function dashTagihan(){
    var d=await dues('s2_outstanding');
    var items=d.items||[];
    if(!items.length)return card({eyebrow:'Iuran kelas',title:'Tagihan Iuran',badge:badge('success','Lunas'),body:alertBox('success','Semua iuran sudah lunas.','Terima kasih sudah tertib membayar.')});
    var late=items.filter(function(x){return !x.running});
    var rows=items.slice(0,6).map(function(x){return '<tr><td><b>P'+esc(x.cycle_no)+'</b></td><td>'+esc(dday(x.starts_on))+' – '+esc(dday(x.ends_on))+'</td><td class="m7-num">'+money(x.remaining)+'</td><td>'+statusOf(x)+'</td></tr>'});
    var more=items.length>6?'<p class="m7-card-meta">+'+(items.length-6)+' periode lain.</p>':'';
    var foot='<span class="m7-card-meta">Boleh dicicil, minimal Rp1.000</span><span class="s2-row">'+
      (late.length?'<button type="button" class="m7-btn m7-btn-primary m7-btn-sm" data-go="duesArrears">Bayar tunggakan</button>':'<button type="button" class="m7-btn m7-btn-primary m7-btn-sm" data-go="finance">Bayar iuran</button>')+'</span>';
    return card({eyebrow:'Iuran kelas',title:'Tagihan Iuran',sub:ranges(items.map(function(x){return x.cycle_no})),
      body:'<div class="s2-section"><div><div class="s2-figure">'+money(d.total)+'</div><div class="m7-card-meta">'+items.length+' periode belum lunas</div></div>'+
        (late.length?alertBox('danger','Ada '+late.length+' periode yang sudah lewat.','Bayar lewat Keuangan › Bayar Iuran › Bayar Tunggakan Iuran.'):'')+
        table('Tagihan iuran',[{t:'Periode'},{t:'Tanggal'},{t:'Sisa',num:1},{t:'Status'}],rows)+more+'</div>',foot:foot});
  }
  async function dashRefleksiSendiri(){
    var d=await journal('reflection_status');
    var m=monthName(d.month);
    if(d.filled)return card({eyebrow:'Refleksi bulanan',title:'Self Reflections',sub:m,badge:badge('success','Sudah diisi'),body:'<p class="m7-card-body">Refleksi bulan ini sudah tersimpan. Kamu masih bisa memperbaruinya sampai akhir bulan.</p>'});
    var day=Number(wibToday().slice(8,10));
    return card({eyebrow:'Refleksi bulanan',title:'Self Reflections',sub:m,badge:badge(day>=20?'warning':'','Belum diisi'),
      body:alertBox(day>=20?'warning':'','Refleksi bulan ini belum diisi.','Tujuh pertanyaan singkat tentang bulan ini.'),
      foot:'<span class="m7-card-meta">Isi sebelum akhir bulan</span><button type="button" class="m7-btn m7-btn-sm" data-go="selfReflections">Isi sekarang</button>'});
  }
  async function dashRefleksiGuru(){
    var d=await journal('reflection_status');
    var pct=d.total?Math.round(d.filled/d.total*100):0;
    var missing=(d.students||[]).filter(function(x){return !x.filled});
    var rows=missing.slice(0,8).map(function(x,i){return '<tr><td class="m7-num">'+(i+1)+'</td><td>'+who(x.display_name)+'</td><td>'+badge('warning','Belum')+'</td></tr>'});
    return card({eyebrow:'Refleksi bulanan',title:'Rekap Self Reflections',sub:monthName(d.month)+' · hanya status, isi jawaban tetap privat',
      body:'<div class="s2-section">'+progress('Sudah mengisi',d.filled+' dari '+d.total+' siswa',pct)+
        (missing.length?table('Siswa yang belum mengisi refleksi',[{t:'No',num:1},{t:'Siswa'},{t:'Status'}],rows)+(missing.length>8?'<p class="m7-card-meta">+'+(missing.length-8)+' siswa lain.</p>':''):alertBox('success','Semua siswa sudah mengisi refleksi bulan ini.',''))+'</div>'});
  }
  async function dashTunggakan(){
    var d=await dues('s2_roster');
    var studs=d.students||[],owing=studs.filter(function(s){return s.total>0});
    return card({eyebrow:'Iuran kelas',title:'Tunggakan Siswa',badge:badge(owing.length?'warning':'success',owing.length?owing.length+' siswa':'Lunas'),
      body:'<div><div class="s2-figure">'+money(d.total)+'</div><div class="m7-card-meta">'+owing.length+' dari '+studs.length+' siswa masih punya tagihan</div></div>',
      foot:'<span class="m7-card-meta">Rincian ada di Keuangan Kelas</span><button type="button" class="m7-btn m7-btn-primary m7-btn-sm" data-go="finance">Lihat Pusat Iuran</button>'});
  }
  function safe(p,label){return p.catch(function(e){return card({body:alertBox('danger',label+' gagal dimuat.',(e&&e.message||'')+' Coba muat ulang halaman.')})})}
  var dashBusy=false;
  async function renderDash(){
    var slot=$('#s2DashSlot');if(!slot||dashBusy)return;dashBusy=true;
    try{
      var parts=[];
      if(MODE==='student')parts=[safe(dashTagihan(),'Tagihan iuran'),safe(dashRefleksiSendiri(),'Status refleksi')];
      else if(MODE==='pengurus')parts=[safe(dashTagihan(),'Tagihan iuran'),safe(dashTunggakan(),'Ringkasan iuran'),safe(dashRefleksiSendiri(),'Status refleksi')];
      else parts=[safe(dashTunggakan(),'Ringkasan iuran'),safe(dashRefleksiGuru(),'Rekap refleksi')];
      if(!slot.innerHTML.trim())slot.innerHTML='<div class="s2-grid">'+card({body:loading('Memuat iuran & refleksi…')})+'</div>';
      var html=await Promise.all(parts);
      slot.innerHTML='<div class="s2-grid">'+html.join('')+'</div>';icons();
    }finally{dashBusy=false}
  }

  /* ---------------- Pusat Iuran di halaman Keuangan (guru & pengurus): hanya tabel & data ---------------- */
  var C={tab:'students',roster:null,periods:null,recent:null,q:'',err:null,loading:false};
  function root(){return $('#s2DuesRoot')}
  function waText(){
    var owing=(C.roster.students||[]).filter(function(s){return s.total>0});
    var today=new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'}).format(new Date());
    var lines=owing.map(function(s,i){return (i+1)+'. '+s.name+' — '+ranges(s.items.map(function(x){return x.cycle_no}))+' ('+money(s.total)+')'});
    return '*Pengingat Iuran Kelas 7 MIT*\n'+today+'\n\nIuran kelas Rp10.000 per 2 minggu. Yang masih punya tagihan:\n'+lines.join('\n')+
      '\n\nBayar lewat OneClass: Keuangan Kelas › Bayar Iuran › Bayar Tunggakan Iuran (Cash atau QRIS kelas, boleh dicicil). Terima kasih!';
  }
  function viewStudents(){
    var all=(C.roster.students||[]).filter(function(s){return s.total>0});
    var q=C.q.trim().toLowerCase();
    var list=all.filter(function(s){return !q||s.name.toLowerCase().indexOf(q)>=0});
    var rows=list.map(function(s,i){
      var proc=s.items.filter(function(x){return x.processing>0}).length,late=s.items.filter(function(x){return !x.running}).length;
      return '<tr><td class="m7-num">'+(i+1)+'</td><td>'+who(s.name)+'</td><td>'+esc(ranges(s.items.map(function(x){return x.cycle_no})))+'</td><td class="m7-num">'+s.items.length+'</td><td class="m7-num"><b>'+money(s.total)+'</b></td><td>'+
        (proc?badge('warning',proc+' menunggu konfirmasi'):late?badge('danger',late+' lewat'):badge('','Periode berjalan'))+'</td></tr>';
    });
    var search='<label class="m7-search"><span class="s2-sr">Cari siswa</span>'+searchIco+'<input class="m7-input" type="search" id="s2Search" value="'+esc(C.q)+'" placeholder="Cari nama siswa…" autocomplete="off"></label>';
    if(!all.length)return empty('Semua siswa sudah lunas','Tidak ada tunggakan iuran di periode mana pun.');
    return '<div class="s2-section">'+search+(list.length?table('Tunggakan per siswa',[{t:'No',num:1},{t:'Siswa'},{t:'Periode belum lunas'},{t:'Jumlah',num:1},{t:'Total',num:1},{t:'Status'}],rows):empty('Nama tidak ditemukan','Coba ketik nama lain.'))+'</div>';
  }
  function viewPeriods(){
    if(!C.periods)return loading('Memuat rekap periode…');
    var today=wibToday();
    var list=C.periods.filter(function(p){return String(p.starts_on||'')<=today});
    if(!list.length)return empty('Belum ada periode','Rekap muncul setelah periode iuran pertama dimulai.');
    var rows=list.map(function(p){
      var tgt=Number(p.target_total||0),got=Number(p.total_collected||0);
      var st=p.holiday?badge('neutral',p.holiday):String(p.ends_on)>=today?badge('','Berjalan'):tgt>0&&got>=tgt?badge('success','Lunas semua'):badge('danger','Ada tunggakan');
      return '<tr><td><b>P'+esc(p.cycle_no)+'</b></td><td>'+esc(dday(p.starts_on))+' – '+esc(dday(p.ends_on))+'</td><td class="m7-num">'+esc(p.paid_students)+'/'+esc(p.total_students)+'</td><td class="m7-num">'+esc(Number(p.pending_students||0))+'</td><td class="m7-num">'+money(got)+'</td><td class="m7-num">'+money(tgt)+'</td><td class="m7-num">'+money(p.cash_total)+' / '+money(p.qris_total)+'</td><td>'+st+'</td></tr>';
    });
    return '<div class="s2-section">'+table('Rekap iuran per periode',[{t:'Periode'},{t:'Tanggal'},{t:'Lunas',num:1},{t:'Menunggu',num:1},{t:'Terkumpul',num:1},{t:'Target',num:1},{t:'Cash / QRIS',num:1},{t:'Status'}],rows)+
      '<p class="m7-card-meta">Periode libur tidak ditagih; pembayaran sukarela tetap tercatat.</p></div>';
  }
  function viewRecent(){
    if(!C.recent)return loading('Memuat riwayat…');
    if(!C.recent.length)return empty('Belum ada pembayaran','Pembayaran yang sudah dikonfirmasi akan muncul di sini.');
    var rows=C.recent.map(function(p){return '<tr><td>'+esc(dt(p.reviewed_at||p.created_at))+'</td><td>'+who(p.payer_name)+'</td><td>'+(p.cycle_no?'P'+esc(p.cycle_no):'—')+'</td><td>'+(p.method==='qris'?'QRIS':'Cash')+'</td><td class="m7-num"><b>'+money(p.amount)+'</b></td><td>'+esc(p.reviewed_by_name||'—')+'</td><td>'+badge('success','Disetujui')+'</td></tr>'});
    return '<div class="s2-section">'+table('Riwayat pembayaran iuran',[{t:'Waktu'},{t:'Siswa'},{t:'Periode'},{t:'Metode'},{t:'Nominal',num:1},{t:'Dikonfirmasi oleh'},{t:'Status'}],rows)+'<p class="m7-card-meta">60 pembayaran terakhir. Konfirmasi pembayaran tetap lewat POS Bayar Iuran.</p></div>';
  }
  function renderCenter(){
    var el=root();if(!el)return;
    if(!C.roster){el.innerHTML=card({eyebrow:'Pusat Iuran',body:C.err?alertBox('danger','Data iuran gagal dimuat.',C.err+' Tekan Muat ulang.')+'<div class="s2-row"><button type="button" class="m7-btn m7-btn-sm" data-s2-refresh>Muat ulang</button></div>':loading('Memuat Pusat Iuran…')});icons();return}
    var studs=C.roster.students||[],owing=studs.filter(function(s){return s.total>0});
    var late=owing.filter(function(s){return s.items.some(function(x){return !x.running})}).length;
    var body=C.tab==='students'?viewStudents():C.tab==='periods'?viewPeriods():viewRecent();
    el.innerHTML='<section class="s2-section" aria-labelledby="s2CenterTitle">'+
      '<div class="s2-head"><div><div class="m7-card-eyebrow">Keuangan Kelas</div><h3 class="s2-title" id="s2CenterTitle">Pusat Iuran</h3><p class="s2-lead">Data tunggakan, rekap per periode, dan riwayat pembayaran iuran.</p></div>'+
      '<div class="s2-row"><button type="button" class="m7-btn m7-btn-sm" data-s2-wa'+(owing.length?'':' disabled')+'>Salin teks pengingat WA</button><button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-refresh'+(C.loading?' disabled':'')+'>Muat ulang</button></div></div>'+
      (C.err?alertBox('danger','Sebagian data gagal dimuat.',C.err):'')+
      '<div class="s2-stats">'+stat('Total tunggakan',money(C.roster.total),'semua periode',true)+stat('Siswa menunggak',String(owing.length),'dari '+studs.length+' siswa')+stat('Ada periode lewat',String(late),'siswa')+'</div>'+
      tabs('Pusat Iuran',C.tab,[{id:'students',label:'Tunggakan per siswa',count:owing.length},{id:'periods',label:'Rekap per periode'},{id:'recent',label:'Riwayat pembayaran'}])+
      body+'</section>';
    icons();
  }
  async function loadCenter(){
    C.loading=true;C.err=null;
    try{
      var r=await Promise.allSettled([dues('s2_roster'),C.tab==='periods'||C.periods?dues('s2_periods'):null,C.tab==='recent'||C.recent?dues('s2_recent'):null]);
      if(r[0].status==='fulfilled')C.roster=r[0].value;else C.err=r[0].reason&&r[0].reason.message;
      if(r[1].status==='fulfilled'&&r[1].value)C.periods=r[1].value.periods||[];else if(r[1].status==='rejected'){C.err=r[1].reason&&r[1].reason.message;C.periods=C.periods||[]}
      if(r[2].status==='fulfilled'&&r[2].value)C.recent=r[2].value.payments||[];else if(r[2].status==='rejected'){C.err=r[2].reason&&r[2].reason.message;C.recent=C.recent||[]}
    }finally{C.loading=false}
  }
  async function openCenter(){
    if(!STAFF||!root())return;
    renderCenter();await loadCenter();renderCenter();
  }

  /* ---------------- Bayar Tunggakan Iuran (siswa; juga pengurus yang punya akun siswa) ---------------- */
  var A={items:null,err:null,sel:null,step:1,method:'cash',amount:'',busy:false,result:null,file:null,msg:null,qris:QRIS_FALLBACK};
  function aroot(){return $('#s2ArrearsRoot')}
  function arrearsList(){return (A.items||[]).filter(function(x){return !x.running})}
  function actionFor(x){
    var p=x.active_payment;
    if(p&&p.method==='qris'&&!p.has_proof)return '<button type="button" class="m7-btn m7-btn-sm" data-s2-proof="'+esc(x.obligation_id)+'">Unggah bukti</button>';
    if(p&&p.method==='cash'&&p.cash_code)return '<button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-showcode="'+esc(x.obligation_id)+'">Lihat kode</button>';
    if(x.processing>0)return '<span class="m7-card-meta">Tunggu konfirmasi</span>';
    return '<button type="button" class="m7-btn m7-btn-primary m7-btn-sm" data-s2-choose="'+esc(x.obligation_id)+'">Bayar</button>';
  }
  function aStep1(){
    var list=arrearsList(),run=(A.items||[]).filter(function(x){return x.running});
    var total=list.reduce(function(t,x){return t+x.remaining},0);
    var runNote=run.length?alertBox('','Periode berjalan (P'+run[0].cycle_no+') tidak ada di sini.','Bayar lewat Keuangan Kelas › Bayar Iuran › Bayar Iuran.'):'';
    if(!list.length)return '<div class="s2-section">'+empty('Tidak ada tunggakan','Semua periode sebelumnya sudah lunas. Terima kasih!','<button type="button" class="m7-btn" data-go="finance">Kembali ke Keuangan</button>')+runNote+'</div>';
    var rows=list.map(function(x){return '<tr><td><b>P'+esc(x.cycle_no)+'</b></td><td>'+esc(dday(x.starts_on))+' – '+esc(dday(x.ends_on))+'</td><td class="m7-num">'+money(x.amount)+'</td><td class="m7-num"><b>'+money(x.remaining)+'</b></td><td>'+statusOf(x)+'</td><td>'+actionFor(x)+'</td></tr>'});
    return '<div class="s2-section"><div class="s2-stats">'+stat('Total tunggakan',money(total),list.length+' periode',true)+'</div>'+runNote+
      table('Tunggakan iuran yang belum dibayar',[{t:'Periode'},{t:'Tanggal'},{t:'Tagihan',num:1},{t:'Sisa',num:1},{t:'Status'},{t:'Aksi'}],rows)+
      '<p class="m7-card-meta">Bayar satu periode setiap kali. Boleh dicicil, minimal Rp1.000 per pembayaran.</p></div>';
  }
  function aStep2(){
    var x=A.sel;
    var amt=A.amount===''?String(x.remaining):A.amount;
    var amtErr=A.msg&&/ominal|inimal|aksimal/.test(A.msg);
    return card({eyebrow:'Periode '+x.cycle_no,title:'Bayar tunggakan P'+x.cycle_no,sub:dday(x.starts_on)+' – '+dday(x.ends_on)+' · sisa '+money(x.remaining),
      body:'<div class="s2-section">'+(A.msg&&!amtErr?alertBox('danger',A.msg,''):'')+
        '<label class="m7-field'+(amtErr?' is-error':'')+'"><span class="m7-label">Nominal bayar <small>boleh dicicil</small></span><input class="m7-input" id="s2PayAmount" inputmode="numeric" autocomplete="off" value="'+esc(amt)+'" aria-describedby="s2PayHelp"'+(amtErr?' aria-invalid="true"':'')+'><span class="m7-help" id="s2PayHelp">'+(amtErr?esc(A.msg):'Minimal Rp1.000, maksimal '+money(x.remaining)+'.')+'</span></label>'+
        '<fieldset class="s2-section" style="border:0;margin:0;padding:0"><legend class="m7-label" style="margin-bottom:6px">Cara bayar</legend><div class="s2-methods">'+
        '<label class="s2-method"><input type="radio" name="s2Method" value="cash"'+(A.method==='cash'?' checked':'')+'><span><b>Cash</b><small>Dapat kode, serahkan uang ke bendahara, guru, atau presiden kelas.</small></span></label>'+
        '<label class="s2-method"><input type="radio" name="s2Method" value="qris"'+(A.method==='qris'?' checked':'')+'><span><b>QRIS kelas</b><small>Scan QRIS kelas, lalu unggah bukti transfer.</small></span></label>'+
        '</div></fieldset></div>',
      foot:'<button type="button" class="m7-btn m7-btn-ghost" data-s2-back>Kembali</button><button type="button" class="m7-btn m7-btn-primary" data-s2-create'+(A.busy?' disabled':'')+'>'+(A.busy?'<span class="m7-spinner" aria-hidden="true"></span>Memproses…':A.method==='cash'?'Buat kode cash':'Lanjut ke QRIS')+'</button>'});
  }
  // Batas 15 menit untuk menyelesaikan pembayaran tunggakan (server membatalkan otomatis setelah lewat).
  var LIMIT=15*60e3;
  function payDeadline(){
    var r=A.result||{},p=r.payment||{};
    if(A.step!==3||r.final||r.submitted||!p.expires_at)return 0;
    if(p.method==='qris'&&A.sel&&A.sel.active_payment&&A.sel.active_payment.id===p.id&&A.sel.active_payment.has_proof)return 0;
    var t=Date.parse(p.expires_at);return isFinite(t)?t:0;
  }
  function mmss(ms){var s=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
  function timerHtml(){
    var t=payDeadline();if(!t)return '';
    var left=t-Date.now(),pct=Math.max(0,Math.min(100,Math.round(left/LIMIT*100)));
    return '<div class="s2-timer'+(left<=180e3?' is-low':'')+'" id="s2Timer" role="timer" aria-label="Sisa waktu pembayaran">'+
      '<div class="m7-progress"><div class="m7-progress-top"><span><i data-lucide="timer" aria-hidden="true"></i> Selesaikan pembayaran dalam</span><span class="s2-timer-val" id="s2TimerVal">'+mmss(left)+'</span></div>'+
      '<div class="m7-bar" aria-hidden="true"><i id="s2TimerBar" style="width:'+pct+'%"></i></div></div>'+
      '<small class="s2-timer-note">Lewat 15 menit, pembayaran ini dibatalkan otomatis dan kamu perlu membuat ulang.</small></div>';
  }
  function tickTimer(){
    var t=payDeadline();if(!t)return;
    var left=t-Date.now(),v=document.getElementById('s2TimerVal'),b=document.getElementById('s2TimerBar'),w=document.getElementById('s2Timer');
    if(left<=0){A.result=Object.assign({},A.result,{final:'expired'});renderArrears();toast('Waktu pembayaran P'+A.sel.cycle_no+' habis. Pembayaran dibatalkan.',false);setTimeout(function(){loadArrears().then(function(){renderDash()})},65000);return}
    if(v)v.textContent=mmss(left);
    if(b)b.style.width=Math.max(0,Math.min(100,Math.round(left/LIMIT*100)))+'%';
    if(w&&left<=180e3)w.classList.add('is-low');
  }
  function aStep3(){
    var x=A.sel,r=A.result||{},p=r.payment||{};
    if(r.final==='approved')return card({eyebrow:'Pembayaran selesai',title:'Pembayaran dikonfirmasi',sub:'P'+x.cycle_no+' · '+money(p.amount),
      body:alertBox('success',r.left>0?'Cicilan diterima. Sisa P'+x.cycle_no+' '+money(r.left)+'.':'P'+x.cycle_no+' sudah lunas.','Sudah masuk Catatan Keuangan Kelas. Terima kasih!'),
      foot:'<span class="m7-card-meta">Dikonfirmasi petugas POS</span><button type="button" class="m7-btn m7-btn-primary" data-s2-done>Kembali ke daftar</button>'});
    if(r.final==='expired')return card({eyebrow:'Waktu habis',title:'Pembayaran kedaluwarsa',sub:'P'+x.cycle_no+' · '+money(p.amount),
      body:alertBox('warning','Pembayaran tidak diselesaikan dalam 15 menit.',(p.method==='cash'?'Kode '+esc(p.cash_code||'')+' sudah tidak berlaku.':'Jangan transfer ke QRIS untuk pembayaran ini lagi.')+' Buat pembayaran baru untuk melunasi P'+x.cycle_no+'.'),
      foot:'<span class="m7-card-meta">Dibatalkan otomatis oleh sistem</span><button type="button" class="m7-btn m7-btn-primary" data-s2-done>Buat pembayaran baru</button>'});
    if(r.final==='rejected')return card({eyebrow:'Pembayaran tidak diterima',title:'Pembayaran ditolak atau dibatalkan',sub:'P'+x.cycle_no+' · '+money(p.amount),
      body:alertBox('danger','Petugas tidak mengonfirmasi pembayaran ini.','Cek bukti atau nominalnya, lalu bayar ulang. Tanyakan ke bendahara kalau ragu.'),
      foot:'<span class="m7-card-meta">Tunggakan P'+x.cycle_no+' masih terbuka</span><button type="button" class="m7-btn m7-btn-primary" data-s2-done>Bayar ulang</button>'});
    if(p.method==='cash'){
      return card({eyebrow:'Kode pembayaran cash',title:'Tunjukkan kode ini',sub:'P'+x.cycle_no+' · '+money(p.amount),
        body:'<div class="s2-section">'+timerHtml()+'<div class="s2-code" id="s2CashCode">'+esc(p.cash_code||'—')+'</div>'+
          alertBox('warning','Menunggu uang tunai diterima.','Serahkan '+money(p.amount)+' ke bendahara, guru, atau presiden kelas. Mereka memasukkan kode ini di POS Bayar Iuran.')+
          '<div class="s2-loading" role="status"><span class="m7-spinner" aria-hidden="true"></span>Halaman ini berubah otomatis setelah kode diredeem.</div></div>',
        foot:'<button type="button" class="m7-btn" data-s2-copycode>Salin kode</button><button type="button" class="m7-btn m7-btn-primary" data-s2-done>Selesai</button>'});
    }
    if(r.submitted){
      return card({eyebrow:'QRIS kelas',title:'Bukti terkirim',sub:'P'+x.cycle_no+' · '+money(p.amount),
        body:'<div class="s2-section">'+alertBox('success','Bukti transfer sudah dikirim.','Menunggu konfirmasi bendahara, guru, atau presiden kelas di POS Bayar Iuran.')+'<div class="s2-loading" role="status"><span class="m7-spinner" aria-hidden="true"></span>Halaman ini berubah otomatis setelah dikonfirmasi.</div></div>',
        foot:'<span class="m7-card-meta">Status berubah otomatis setelah dikonfirmasi.</span><button type="button" class="m7-btn m7-btn-primary" data-s2-done>Selesai</button>'});
    }
    var f=A.file;
    return card({eyebrow:'QRIS kelas',title:'Scan & unggah bukti',sub:'P'+x.cycle_no+' · bayar tepat '+money(p.amount),
      body:'<div class="s2-section">'+timerHtml()+(A.msg?alertBox('danger',A.msg,''):'')+
        '<img class="s2-qris" src="'+esc(r.qris_url||A.qris)+'" alt="QRIS kelas 7 MIT" loading="lazy" decoding="async">'+
        alertBox('','Bayar tepat '+money(p.amount)+'.','Setelah berhasil, unggah screenshot bukti transfer di bawah.')+
        '<label class="m7-drop s2-drop">'+uploadIco+'<strong>Pilih bukti transfer</strong><span>JPG, PNG, WEBP, atau PDF · maks 8 MB</span><input type="file" id="s2ProofFile" accept="image/jpeg,image/png,image/webp,application/pdf"></label>'+
        (f?'<div class="m7-file"><span class="m7-file-thumb">'+esc((f.name.split('.').pop()||'').toUpperCase().slice(0,4))+'</span><div class="m7-file-meta"><b>'+esc(f.name)+'</b><span>'+(Math.max(1,Math.round(f.size/1024)))+' KB</span></div></div>':'')+'</div>',
      foot:'<button type="button" class="m7-btn m7-btn-ghost" data-s2-done>Nanti saja</button><button type="button" class="m7-btn m7-btn-primary" data-s2-submit'+(f&&!A.busy?'':' disabled')+'>'+(A.busy?'<span class="m7-spinner" aria-hidden="true"></span>Mengirim…':'Kirim bukti')+'</button>'});
  }
  function renderArrears(){
    var el=aroot();if(!el)return;
    var head='<nav aria-label="Breadcrumb"><ol class="m7-crumbs"><li><a data-go="finance" role="link" tabindex="0">Keuangan Kelas</a></li><li><a data-go="duesPay" role="link" tabindex="0">Bayar Iuran</a></li><li><span aria-current="page">Bayar Tunggakan Iuran</span></li></ol></nav>'+
      '<div class="s2-head"><div><h2 class="s2-title">Bayar Tunggakan Iuran</h2><p class="s2-lead">Periode sebelumnya yang belum lunas. Bayar dengan Cash atau QRIS kelas.</p></div><button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-areload'+(A.busy?' disabled':'')+'>Muat ulang</button></div>'+
      steps(A.step,['Pilih periode','Pilih cara bayar','Selesaikan pembayaran']);
    var body;
    if(A.items==null)body=A.err?alertBox('danger','Tunggakan gagal dimuat.',A.err+' Tekan Muat ulang.'):card({body:loading('Memuat tunggakan…')});
    else body=A.step===1?aStep1():A.step===2?aStep2():aStep3();
    el.innerHTML='<div class="s2-section">'+head+body+'</div>';
    icons();
  }
  async function loadArrears(){
    try{var d=await dues('s2_outstanding');A.items=d.items||[];A.err=null}
    catch(e){A.err=e.message}
  }
  async function openArrears(){
    if(!aroot())return;
    A.step=1;A.sel=null;A.result=null;A.file=null;A.msg=null;A.amount='';
    renderArrears();await loadArrears();renderArrears();
  }
  // Pantau status pembayaran yang sedang ditunggu (kode cash diredeem / QRIS disetujui atau ditolak di POS).
  async function watchPayment(){
    var r=A.result,p=r&&r.payment;
    if(A.step!==3||!p||!p.id||r.final||A.busy)return;
    var before=A.sel?Math.round(A.sel.remaining):null;
    try{
      var d=await dues('s2_outstanding');A.items=d.items||[];
      var it=(A.items||[]).find(function(x){return x.obligation_id===A.sel.obligation_id});
      var still=it&&it.active_payment&&it.active_payment.id===p.id;
      if(still)return;
      var left=it?Math.round(it.remaining):0;
      var paidNow=(before!=null&&left<before)||!it,dl=payDeadline();
      A.result=Object.assign({},r,{final:paidNow?'approved':(dl&&Date.now()>=dl-5000)?'expired':'rejected',left:left});
      renderArrears();renderDash();toast(A.result.final==='approved'?'Pembayaran P'+A.sel.cycle_no+' dikonfirmasi.':A.result.final==='expired'?'Waktu pembayaran P'+A.sel.cycle_no+' habis.':'Pembayaran P'+A.sel.cycle_no+' tidak diterima.',A.result.final==='approved');
    }catch(e){}
  }
  function findItem(id){return (A.items||[]).find(function(x){return x.obligation_id===id})}
  async function uploadSigned(file,prep){
    if(typeof window.filesSignedUpload==='function')return window.filesSignedUpload(file,prep.signed_url,function(){},false);
    return new Promise(function(res,rej){
      var xhr=new XMLHttpRequest();xhr.open('PUT',prep.signed_url,true);
      var anon=window.SUPABASE_ANON_KEY||'';if(anon){xhr.setRequestHeader('apikey',anon);xhr.setRequestHeader('Authorization','Bearer '+anon)}
      xhr.setRequestHeader('x-upsert','false');
      xhr.onload=function(){xhr.status>=200&&xhr.status<300?res(true):rej(new Error('Upload gagal ('+xhr.status+'). Coba lagi.'))};
      xhr.onerror=function(){rej(new Error('Upload terputus. Periksa koneksi lalu coba lagi.'))};
      var fd=new FormData();fd.append('cacheControl','3600');fd.append('',file);xhr.send(fd);
    });
  }
  function amountVal(){return parseInt(String(($('#s2PayAmount')||{}).value||'').replace(/[^0-9]/g,''),10)||0}

  async function copy(text){
    try{await navigator.clipboard.writeText(text);return true}catch(e){
      var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();
      var ok=false;try{ok=document.execCommand('copy')}catch(x){}t.remove();return ok;
    }
  }

  document.addEventListener('click',function(e){
    var t=e.target;if(!t||!t.closest)return;
    if(t.closest('[data-s2-toast-close]')){var h=$('#s2Toast');if(h)h.innerHTML='';return}
    if(t.closest('[data-s2-arrears]')){document.querySelectorAll('.dues-launch-wrap.open').forEach(function(x){x.classList.remove('open')});return}
    var c=t.closest('#s2DuesRoot [data-s2-tab],#s2DuesRoot [data-s2-wa],#s2DuesRoot [data-s2-refresh]');
    if(c){
      var ds=c.dataset;
      if(ds.s2Tab){C.tab=ds.s2Tab;renderCenter();if((C.tab==='periods'&&!C.periods)||(C.tab==='recent'&&!C.recent))loadCenter().then(renderCenter);var nt=$('#s2DuesRoot [data-s2-tab="'+C.tab+'"]');nt&&nt.focus();return}
      if('s2Refresh' in ds){var p=loadCenter();renderCenter();p.then(function(){renderCenter();toast(C.err?'Sebagian data gagal dimuat.':'Data iuran diperbarui.',!C.err)});return}
      if('s2Wa' in ds){copy(waText()).then(function(ok){toast(ok?'Teks pengingat disalin. Tempel di grup WhatsApp kelas.':'Gagal menyalin. Salin manual dari tabel.',ok)});return}
    }
    var a=t.closest('#s2ArrearsRoot [data-s2-choose],#s2ArrearsRoot [data-s2-proof],#s2ArrearsRoot [data-s2-showcode],#s2ArrearsRoot [data-s2-back],#s2ArrearsRoot [data-s2-create],#s2ArrearsRoot [data-s2-submit],#s2ArrearsRoot [data-s2-done],#s2ArrearsRoot [data-s2-copycode],#s2ArrearsRoot [data-s2-areload]');
    if(!a)return;
    var d=a.dataset;
    if(d.s2Choose){var it=findItem(d.s2Choose);if(!it)return;A.sel=it;A.step=2;A.amount='';A.msg=null;A.method='cash';renderArrears();var inp=$('#s2PayAmount');inp&&inp.focus();return}
    if(d.s2Proof){var ip=findItem(d.s2Proof);if(!ip||!ip.active_payment)return;A.sel=ip;A.step=3;A.msg=null;A.file=null;A.result={payment:ip.active_payment,qris_url:A.qris};renderArrears();return}
    if(d.s2Showcode){var ic=findItem(d.s2Showcode);if(!ic||!ic.active_payment)return;A.sel=ic;A.step=3;A.result={payment:ic.active_payment};renderArrears();return}
    if('s2Back' in d){A.step=1;A.sel=null;A.msg=null;renderArrears();return}
    if('s2Areload' in d){openArrears();return}
    if('s2Done' in d){openArrears();renderDash();return}
    if('s2Copycode' in d){var code=(A.result&&A.result.payment&&A.result.payment.cash_code)||'';copy(code).then(function(ok){toast(ok?'Kode '+code+' disalin.':'Gagal menyalin. Catat kodenya manual.',ok)});return}
    if('s2Create' in d){
      if(A.busy||!A.sel)return;
      var amt=amountVal();A.amount=String(amt||'');
      var rem=Math.round(A.sel.remaining);
      if(!amt){A.msg='Masukkan nominal pembayaran.';renderArrears();return}
      if(amt>rem){A.msg='Nominal maksimal '+money(rem)+' (sisa tunggakan P'+A.sel.cycle_no+').';renderArrears();return}
      if(amt<1000&&amt!==rem){A.msg='Nominal minimal Rp1.000, kecuali untuk melunasi sisa.';renderArrears();return}
      A.busy=true;A.msg=null;renderArrears();
      dues(A.method==='qris'?'s2_pay_qris':'s2_pay_cash',{obligation_id:A.sel.obligation_id,amount:amt}).then(function(r){
        A.result=r;if(r.qris_url)A.qris=r.qris_url;A.step=3;A.file=null;
        loadArrears();renderDash();
      },function(err){A.msg=err.message||'Pembayaran gagal dibuat. Coba lagi.'}).then(function(){A.busy=false;renderArrears()});
      return;
    }
    if('s2Submit' in d){
      var f=A.file,pay=A.result&&A.result.payment;if(!f||!pay||A.busy)return;
      A.busy=true;A.msg=null;renderArrears();
      (async function(){
        var prep=await dues('proof_upload',{id:pay.id,name:f.name,mime:f.type||'application/octet-stream',size:f.size});
        await uploadSigned(f,prep);
        var s=await dues('submit_qris',{id:pay.id,path:prep.path,name:f.name,mime:f.type,size:f.size});
        A.result=Object.assign({},A.result,{submitted:true,message:s.message});A.file=null;
        loadArrears();renderDash();
      })().catch(function(err){A.msg=err.message||'Bukti gagal dikirim. Coba lagi.'}).then(function(){A.busy=false;renderArrears()});
    }
  });
  document.addEventListener('input',function(e){
    if(e.target&&e.target.id==='s2Search'){C.q=e.target.value;var pos=e.target.selectionStart;renderCenter();var s=$('#s2Search');if(s){s.focus();try{s.setSelectionRange(pos,pos)}catch(x){}}}
    if(e.target&&e.target.id==='s2PayAmount'){
      A.amount=e.target.value;
      if(A.msg){A.msg=null;var fl=e.target.closest('.m7-field');if(fl)fl.classList.remove('is-error');e.target.removeAttribute('aria-invalid');var hp=$('#s2PayHelp');if(hp&&A.sel)hp.textContent='Minimal Rp1.000, maksimal '+money(A.sel.remaining)+'.'}
    }
  });
  document.addEventListener('change',function(e){
    var t=e.target;if(!t)return;
    if(t.name==='s2Method'){A.method=t.value;var ai=$('#s2PayAmount');if(ai)A.amount=ai.value;renderArrears();return}
    if(t.id==='s2ProofFile'){
      var f=t.files&&t.files[0];A.msg=null;
      if(f&&(['image/jpeg','image/png','image/webp','application/pdf'].indexOf(f.type)<0||f.size>8388608)){A.file=null;A.msg='Bukti harus JPG, PNG, WEBP, atau PDF maksimal 8 MB. Pilih file lain.'}
      else A.file=f||null;
      renderArrears();
    }
  });

  // ---- Bayar Iuran, POS Iuran, dan Pusat Transaksi tampil sebagai halaman, bukan pop-up ----
  // Isi & logika lamanya (ID, handler, realtime) dipakai utuh; elemennya dipindah ke dalam halaman.
  var HOSTS={
    duesPay:{root:'classDuesFeature',api:'K7Dues',mode:'pay',crumb:'Bayar Iuran',lead:'Bayar iuran periode berjalan dengan Cash atau QRIS kelas.'},
    duesPos:{root:'classDuesFeature',api:'K7Dues',mode:'pos',crumb:'POS Iuran',lead:'Redeem kode cash dan konfirmasi bukti QRIS, termasuk pembayaran tunggakan.'},
    txCenter:{root:'transactionCenter',api:'K7Tx',mode:'mine',crumb:'Transaksi',lead:'Bukti dan riwayat transaksi milikmu: iuran, pricing, dan receipt.'}
  };
  var hostSeq=0;
  function waitFor(fn,ms){var t0=Date.now();return new Promise(function(res){(function poll(){var v=fn();if(v||Date.now()-t0>ms)return res(v);setTimeout(poll,120)})()})}
  function hostHead(id){
    var h=HOSTS[id],el=document.querySelector('[data-host-head="'+id+'"]');if(!el||el.dataset.ready)return;el.dataset.ready='1';
    el.innerHTML='<div class="s2-hosthead"><nav aria-label="Breadcrumb"><ol class="m7-crumbs"><li><a data-go="finance" role="link" tabindex="0">Keuangan Kelas</a></li><li><span aria-current="page">'+esc(h.crumb)+'</span></li></ol></nav>'+
      '<button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-go="finance"><i data-lucide="arrow-left" aria-hidden="true"></i>Kembali ke Keuangan</button></div>';
    icons();
  }
  function releaseHosts(except){
    ['K7Dues','K7Tx'].forEach(function(k){
      var rootId=k==='K7Dues'?'classDuesFeature':'transactionCenter',r=document.getElementById(rootId);
      if(!r||!r.classList.contains('as-page'))return;
      if(except&&HOSTS[except]&&HOSTS[except].root===rootId)return;
      try{window[k]&&window[k].close()}catch(e){}
      r.classList.remove('open');document.body.classList.remove('dues-modal-open');
    });
  }
  async function hostPage(id){
    var h=HOSTS[id];
    if(!h){releaseHosts(null);return}
    releaseHosts(id);
    var seq=++hostSeq,host=document.getElementById(id+'Host');if(!host)return;
    hostHead(id);
    if(!host.firstElementChild||host.firstElementChild.id!==h.root)host.innerHTML='<div class="k7ds">'+card({body:loading('Memuat '+h.crumb+'…')})+'</div>';
    var api=await waitFor(function(){return window[h.api]},15000);
    var root=document.getElementById(h.root);
    if(seq!==hostSeq)return;
    if(!api||!root){host.innerHTML='<div class="k7ds">'+alertBox('danger',h.crumb+' gagal dimuat.','Muat ulang halaman, lalu coba lagi.')+'</div>';return}
    if(root.parentElement!==host){host.innerHTML='';host.appendChild(root)}
    root.classList.add('as-page');root.removeAttribute('aria-hidden');
    var dlg=root.querySelector('[role="dialog"]');if(dlg){dlg.removeAttribute('role');dlg.removeAttribute('aria-modal')}
    var pr;try{pr=api.open(h.mode)}catch(e){}
    document.body.classList.remove('dues-modal-open');
    try{await pr}catch(e){}
    document.body.classList.remove('dues-modal-open');
    if(seq!==hostSeq)return;
    if(!root.classList.contains('open')){
      // POS hanya untuk pengurus/guru: setMode menolak → kembali ke Keuangan.
      if(window.k7ShowPage)window.k7ShowPage('finance');
    }
  }
  // Tombol menu lama membuka halaman, bukan pop-up.
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target:null;if(!t)return;
    var op=t.closest('[data-dues-open]'),tx=t.closest('[data-tx-open]'),cl=t.closest('[data-dues-close],[data-tx-close]');
    if(cl&&cl.closest('.as-page')){e.preventDefault();e.stopImmediatePropagation();if(window.k7ShowPage)window.k7ShowPage('finance');return}
    if(!window.k7ShowPage)return;
    if(op){e.preventDefault();e.stopImmediatePropagation();document.querySelectorAll('.dues-launch-wrap.open').forEach(function(x){x.classList.remove('open')});window.k7ShowPage(op.dataset.duesOpen==='pos'?'duesPos':'duesPay');return}
    if(tx&&(tx.dataset.txOpen||'mine')==='mine'){e.preventDefault();e.stopImmediatePropagation();document.querySelectorAll('.dues-launch-wrap.open').forEach(function(x){x.classList.remove('open')});window.k7ShowPage('txCenter');return}
  },true);

  window.K7S2={hostPage:hostPage,confirm:confirmDialog,openCenter:openCenter,openArrears:openArrears,renderDash:renderDash,_watch:watchPayment,_ranges:ranges,_waText:function(){return C.roster?waText():''}};

  function start(){
    var cur=document.querySelector('.page.active');if(cur&&HOSTS[cur.id])hostPage(cur.id);
    renderDash().catch(function(){});
    var fin=document.getElementById('finance');if(fin&&fin.classList.contains('active'))openCenter();
    var arr=document.getElementById('duesArrears');if(arr&&arr.classList.contains('active'))openArrears();
    // Segarkan berkala saat tab terlihat (data iuran berubah dari HP lain / petugas lain).
    setInterval(function(){
      if(document.hidden)return;
      var dash=document.getElementById('dashboard');if(dash&&dash.classList.contains('active'))renderDash().catch(function(){});
      var f=document.getElementById('finance');if(STAFF&&f&&f.classList.contains('active')&&!C.loading)loadCenter().then(function(){var s=$('#s2Search');if(!(s&&document.activeElement===s))renderCenter()});
      var ar=document.getElementById('duesArrears');if(ar&&ar.classList.contains('active')&&A.step===1&&!A.busy)loadArrears().then(renderArrears);
    },90000);
    setInterval(function(){var ar=document.getElementById('duesArrears');if(!document.hidden&&ar&&ar.classList.contains('active'))watchPayment()},12000);
    setInterval(function(){var ar=document.getElementById('duesArrears');if(ar&&ar.classList.contains('active'))tickTimer()},1000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
