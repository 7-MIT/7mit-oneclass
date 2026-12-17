/* OneClass.7MIT — fitur semester 2: Tagihan Iuran, Pusat Iuran (belum bayar, catat tunai, pembatalan), pengingat & rekap Self Reflections.
   Semua tampilan memakai komponen design.7mit (kelas .m7-*) di dalam pembungkus .k7ds (lihat /assets/design.7mit.scoped.css). */
(function(){
  'use strict';
  var MODE=(window.K7_ONECLASS&&window.K7_ONECLASS.mode)||'student';
  var STAFF=MODE==='guru'||MODE==='pengurus';
  var BASE=function(){return String(window.SUPABASE_URL||(window.ONECLASS_CONFIG&&window.ONECLASS_CONFIG.supabaseUrl)||'https://lajzrempjyoqkubkumhb.supabase.co').replace(/\/$/,'')+'/functions/v1/'};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>'"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]})};
  var money=function(n){return 'Rp'+Math.round(Number(n)||0).toLocaleString('id-ID')};
  var $=function(s,r){return (r||document).querySelector(s)};
  var icons=function(){try{window.lucide&&window.lucide.createIcons&&window.lucide.createIcons({attrs:{'aria-hidden':'true'}})}catch(e){}};
  var wibToday=function(){return new Date(Date.now()+7*36e5).toISOString().slice(0,10)};
  var monthName=function(m){var p=m.split('-');return new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(+p[0],+p[1]-1,1)))};
  var dday=function(v){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));if(!m)return String(v||'—');return new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(+m[1],+m[2]-1,+m[3])))};
  var dt=function(v){if(!v)return '—';try{return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(v))}catch(e){return String(v)}};

  async function token(){
    for(var i=0;i<40;i++){
      try{var t=await (window.K7Session&&window.K7Session.getToken&&window.K7Session.getToken());if(t)return t}catch(e){}
      await new Promise(function(r){setTimeout(r,250)});
    }
    throw new Error('Sesi akun tidak tersedia. Muat ulang halaman.');
  }
  async function call(fn,action,payload){
    var t=await token(),anon=window.SUPABASE_ANON_KEY||(window.ONECLASS_CONFIG&&window.ONECLASS_CONFIG.anonKey)||'';
    var ctrl=new AbortController(),timer=setTimeout(function(){ctrl.abort()},20000);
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
  function badge(kind,text){return '<span class="m7-badge m7-badge-'+kind+'">'+esc(text)+'</span>'}
  function alertBox(kind,icon,title,text,extra){return '<div class="m7-alert m7-alert-'+kind+'" role="'+(kind==='danger'?'alert':'status')+'"><i data-lucide="'+icon+'"></i><div><b>'+esc(title)+'</b>'+(text?esc(text):'')+(extra||'')+'</div></div>'}
  function loading(t){return '<div class="s2-muted"><i data-lucide="loader-circle" class="s2-spin"></i> '+esc(t||'Memuat…')+'</div>'}

  var style=document.createElement('style');
  style.textContent=[
    '.k7ds .s2-grid{display:grid;gap:var(--space-4);grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}',
    '.k7ds .s2-stats{display:grid;gap:var(--space-3);grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}',
    '.k7ds .s2-list{display:grid;gap:var(--space-2);margin:0;padding:0;list-style:none}',
    '.k7ds .s2-actions{display:flex;flex-wrap:wrap;gap:var(--space-2);margin-top:var(--space-4)}',
    '.k7ds .s2-muted{color:var(--ink-muted);font-size:14px;display:flex;align-items:center;gap:8px}',
    '.k7ds .s2-form{display:grid;gap:var(--space-3);grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));align-items:end}',
    '.k7ds .s2-section{display:grid;gap:var(--space-4)}',
    '.k7ds .s2-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:var(--space-3)}',
    '.k7ds .s2-title{margin:0;font-family:var(--font-display);font-size:28px;line-height:1.15;color:var(--ink)}',
    '.k7ds .s2-cancel{display:grid;gap:var(--space-2);margin-top:var(--space-2);width:100%}',
    '.k7ds .s2-li-wrap{flex-wrap:wrap}',
    '.k7ds .m7-alert>i{flex:none;width:20px;height:20px;margin-top:1px}',
    '.k7ds .m7-alert .s2-actions{margin-top:var(--space-2)}',
    '.k7ds .s2-spin{animation:s2spin 1s linear infinite;width:16px;height:16px}',
    '@keyframes s2spin{to{transform:rotate(360deg)}}',
    '@media (prefers-reduced-motion:reduce){.k7ds .s2-spin{animation:none}}',
    '#s2DashSlot{margin:18px 0}',
    '#s2DashSlot:empty{display:none}'
  ].join('\n');
  document.head.appendChild(style);

  /* ---------------- Ringkasan (dashboard) ---------------- */
  async function dashTagihan(){
    var d=await dues('s2_outstanding');
    var items=d.items||[];
    if(!items.length)return '<article class="m7-card"><div class="m7-card-head"><div><h3 class="m7-card-title">Tagihan Iuran</h3><p class="m7-card-sub">Iuran kelas 2 mingguan</p></div>'+badge('success','Lunas')+'</div>'+alertBox('success','circle-check','Semua iuran sudah lunas.',' Terima kasih sudah tertib membayar.')+'</article>';
    var overdue=items.filter(function(x){return !x.running}),proc=items.filter(function(x){return x.processing>0});
    var rows=items.slice(0,6).map(function(x){
      var b=x.processing>0?badge('info','Diproses'):x.running?badge('warning','Periode berjalan'):badge('danger','Lewat');
      return '<li class="m7-li"><div class="m7-li-main"><b>Periode '+esc(x.cycle_no)+'</b><small>'+esc(dday(x.starts_on))+' – '+esc(dday(x.ends_on))+'</small></div><div class="m7-li-side">'+money(x.remaining)+b+'</div></li>';
    }).join('');
    var more=items.length>6?'<p class="m7-help">+'+(items.length-6)+' periode lain.</p>':'';
    var warn=overdue.length?alertBox('danger','alarm-clock','Ada '+overdue.length+' periode yang sudah lewat.',' Bisa dicicil, minimal Rp1.000 per pembayaran.'):'';
    return '<article class="m7-card"><div class="m7-card-head"><div><h3 class="m7-card-title">Tagihan Iuran</h3><p class="m7-card-sub">'+esc(ranges(items.map(function(x){return x.cycle_no})))+(proc.length?' · '+proc.length+' sedang diproses':'')+'</p></div></div>'+
      '<div class="s2-section"><div class="m7-stat m7-stat-brand"><span class="m7-stat-label">Total tagihan</span><span class="m7-stat-figure">'+money(d.total)+'</span><span class="m7-stat-note">'+items.length+' periode belum lunas</span></div>'+warn+'<ul class="s2-list">'+rows+'</ul>'+more+'</div>'+
      '<div class="s2-actions"><button type="button" class="m7-btn m7-btn-primary" data-go="finance"><i data-lucide="wallet-cards"></i>Bayar iuran</button></div></article>';
  }
  async function dashRefleksiSendiri(){
    var d=await journal('reflection_status');
    var m=monthName(d.month);
    if(d.filled)return '<article class="m7-card"><div class="m7-card-head"><div><h3 class="m7-card-title">Self Reflections</h3><p class="m7-card-sub">'+esc(m)+'</p></div>'+badge('success','Sudah diisi')+'</div><p class="m7-help">Refleksi bulan ini sudah tersimpan. Kamu masih bisa memperbaruinya sampai akhir bulan.</p></article>';
    var day=Number(wibToday().slice(8,10));
    var kind=day>=20?'warning':'info';
    return '<article class="m7-card"><div class="m7-card-head"><div><h3 class="m7-card-title">Self Reflections</h3><p class="m7-card-sub">'+esc(m)+'</p></div>'+badge(kind,'Belum diisi')+'</div>'+
      alertBox(kind,'notebook-pen','Refleksi bulan ini belum diisi.',' Tujuh pertanyaan singkat tentang bulan ini.','<div class="s2-actions"><button type="button" class="m7-btn m7-btn-secondary m7-btn-sm" data-go="selfReflections"><i data-lucide="pen-line"></i>Isi sekarang</button></div>')+'</article>';
  }
  async function dashRefleksiGuru(){
    var d=await journal('reflection_status');
    var pct=d.total?Math.round(d.filled/d.total*100):0;
    var missing=(d.students||[]).filter(function(x){return !x.filled});
    var list=missing.slice(0,8).map(function(x,i){return '<li class="m7-li"><span class="m7-li-no">'+(i+1)+'</span><div class="m7-li-main"><b>'+esc(x.display_name)+'</b></div>'+badge('warning','Belum')+'</li>'}).join('');
    return '<article class="m7-card"><div class="m7-card-head"><div><h3 class="m7-card-title">Rekap Self Reflections</h3><p class="m7-card-sub">'+esc(monthName(d.month))+' · hanya status, isi jawaban tetap privat</p></div>'+badge(pct===100?'success':'brand',d.filled+'/'+d.total)+'</div>'+
      '<div class="s2-section"><div class="m7-bar m7-bar-brand" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="Siswa yang sudah mengisi"><i style="width:'+pct+'%"></i></div>'+
      (missing.length?'<p class="m7-help">'+missing.length+' siswa belum mengisi.</p><ul class="s2-list">'+list+'</ul>'+(missing.length>8?'<p class="m7-help">+'+(missing.length-8)+' siswa lain.</p>':''):alertBox('success','circle-check','Semua siswa sudah mengisi refleksi bulan ini.',''))+'</div></article>';
  }
  async function dashTunggakan(){
    var d=await dues('s2_roster');
    var owing=(d.students||[]).filter(function(s){return s.total>0});
    return '<article class="m7-card"><div class="m7-card-head"><div><h3 class="m7-card-title">Iuran Kelas</h3><p class="m7-card-sub">Tunggakan semua siswa</p></div>'+badge(owing.length?'warning':'success',owing.length?owing.length+' siswa':'Lunas')+'</div>'+
      '<div class="s2-stats"><div class="m7-stat"><span class="m7-stat-label">Total tunggakan</span><span class="m7-stat-figure">'+money(d.total)+'</span><span class="m7-stat-note">dari '+(d.students||[]).length+' siswa</span></div></div>'+
      '<div class="s2-actions"><button type="button" class="m7-btn m7-btn-primary" data-go="duesCenter"><i data-lucide="hand-coins"></i>Buka Pusat Iuran</button></div></article>';
  }
  function safe(p,label){return p.catch(function(e){return '<article class="m7-card">'+alertBox('danger','triangle-alert',label+' gagal dimuat.',' '+(e&&e.message||''))+'</article>'})}
  var dashBusy=false;
  async function renderDash(){
    var slot=$('#s2DashSlot');if(!slot||dashBusy)return;dashBusy=true;
    try{
      var parts=[];
      if(MODE==='student')parts=[safe(dashTagihan(),'Tagihan iuran'),safe(dashRefleksiSendiri(),'Status refleksi')];
      else if(MODE==='pengurus')parts=[safe(dashTagihan(),'Tagihan iuran'),safe(dashTunggakan(),'Ringkasan iuran'),safe(dashRefleksiSendiri(),'Status refleksi')];
      else parts=[safe(dashTunggakan(),'Ringkasan iuran'),safe(dashRefleksiGuru(),'Rekap refleksi')];
      if(!slot.innerHTML.trim())slot.innerHTML='<div class="s2-grid"><article class="m7-card">'+loading('Memuat iuran & refleksi…')+'</article></div>';
      var html=await Promise.all(parts);
      slot.innerHTML='<div class="s2-grid">'+html.join('')+'</div>';icons();
    }finally{dashBusy=false}
  }

  /* ---------------- Pusat Iuran (guru & pengurus) ---------------- */
  var C={tab:'unpaid',roster:null,recent:null,q:'',pick:'',plan:null,busy:false,cancelId:null,msg:null};
  function root(){return $('#s2DuesRoot')}
  function waText(){
    var owing=(C.roster.students||[]).filter(function(s){return s.total>0});
    var today=new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'}).format(new Date());
    var lines=owing.map(function(s,i){return (i+1)+'. '+s.name+' — '+ranges(s.items.map(function(x){return x.cycle_no}))+' ('+money(s.total)+')'});
    return '*Pengingat Iuran Kelas 7 MIT*\n'+today+'\n\nIuran kelas Rp10.000 per 2 minggu. Yang masih punya tagihan:\n'+lines.join('\n')+
      '\n\nBayar lewat OneClass (menu Keuangan Kelas, bisa QRIS dan boleh dicicil) atau tunai ke bendahara. Terima kasih!';
  }
  function tabBtn(id,label,count){return '<button type="button" class="m7-tab" role="tab" aria-selected="'+(C.tab===id)+'" data-s2-tab="'+id+'">'+esc(label)+(count!=null?' <b>'+count+'</b>':'')+'</button>'}
  function viewUnpaid(){
    var all=(C.roster.students||[]).filter(function(s){return s.total>0});
    var q=C.q.trim().toLowerCase();
    var rows=all.filter(function(s){return !q||s.name.toLowerCase().indexOf(q)>=0});
    var list=rows.map(function(s,i){
      var proc=s.items.filter(function(x){return x.processing>0}).length;
      var late=s.items.filter(function(x){return !x.running}).length;
      return '<li class="m7-li"><span class="m7-li-no">'+(i+1)+'</span><div class="m7-li-main"><b>'+esc(s.name)+'</b><small>'+esc(ranges(s.items.map(function(x){return x.cycle_no})))+(proc?' · '+proc+' diproses':'')+'</small></div>'+
        '<div class="m7-li-side">'+money(s.total)+(late?badge('danger',late+' lewat'):badge('warning','Berjalan'))+'</div>'+
        '<button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-pay="'+esc(s.account_key)+'" aria-label="Catat tunai untuk '+esc(s.name)+'"><i data-lucide="banknote"></i></button></li>';
    }).join('');
    return '<div class="s2-section"><div class="s2-form"><label class="m7-field"><span class="m7-label">Cari siswa</span><input class="m7-input" type="search" id="s2Search" value="'+esc(C.q)+'" placeholder="Ketik nama…" autocomplete="off"></label>'+
      '<div class="s2-actions" style="margin:0"><button type="button" class="m7-btn m7-btn-secondary" data-s2-wa '+(all.length?'':'disabled')+'><i data-lucide="message-circle"></i>Salin teks WA</button></div></div>'+
      (all.length?(rows.length?'<ul class="s2-list">'+list+'</ul>':'<p class="m7-help">Tidak ada nama yang cocok.</p>'):alertBox('success','party-popper','Semua siswa sudah lunas.',''))+'</div>';
  }
  function viewCash(){
    var studs=(C.roster.students||[]).slice().sort(function(a,b){return a.name.localeCompare(b.name,'id')});
    var opts='<option value="">Pilih siswa…</option>'+studs.map(function(s){return '<option value="'+esc(s.account_key)+'"'+(s.account_key===C.pick?' selected':'')+'>'+esc(s.name)+(s.total>0?' — tagihan '+money(s.total):' — lunas')+'</option>'}).join('');
    var sel=studs.find(function(s){return s.account_key===C.pick});
    var plan='';
    if(C.plan){
      plan='<div class="m7-card" style="box-shadow:none"><div class="m7-card-head"><div><h4 class="m7-card-title" style="font-size:18px">Rincian '+esc(C.plan.label)+'</h4><p class="m7-card-sub">'+esc(C.plan.student.name)+' · '+money(C.plan.total)+'</p></div></div><ul class="s2-list">'+
        C.plan.plan.map(function(p){return '<li class="m7-li"><div class="m7-li-main"><b>Periode '+esc(p.cycle_no)+'</b><small>'+(p.full?'Lunas':'Cicilan sebagian')+'</small></div><div class="m7-li-side">'+money(p.amount)+(p.full?badge('success','Lunas'):badge('warning','Sebagian'))+'</div></li>'}).join('')+
        '</ul><div class="s2-actions"><button type="button" class="m7-btn m7-btn-primary" data-s2-record '+(C.busy?'disabled':'')+'><i data-lucide="check"></i>Simpan pembayaran</button><button type="button" class="m7-btn m7-btn-ghost" data-s2-plan-cancel>Ubah</button></div></div>';
    }
    return '<div class="s2-section"><p class="m7-help">Untuk uang tunai yang sudah diterima langsung. Nominal dibagi otomatis ke periode paling lama dulu, dan langsung masuk Keuangan Kelas.</p>'+
      '<div class="s2-form"><label class="m7-field"><span class="m7-label">Siswa</span><select class="m7-input" id="s2Student">'+opts+'</select>'+(sel?'<span class="m7-help">Tagihan: '+(sel.total>0?money(sel.total)+' ('+esc(ranges(sel.items.map(function(x){return x.cycle_no})))+')':'tidak ada')+'</span>':'')+'</label>'+
      '<label class="m7-field"><span class="m7-label">Nominal diterima</span><input class="m7-input" id="s2Amount" inputmode="numeric" placeholder="contoh 50000" autocomplete="off"></label>'+
      '<label class="m7-field"><span class="m7-label">Catatan (opsional)</span><input class="m7-input" id="s2Note" maxlength="300" placeholder="contoh: diterima di kelas" autocomplete="off"></label></div>'+
      '<div class="s2-actions" style="margin:0"><button type="button" class="m7-btn m7-btn-secondary" data-s2-plan '+(C.busy?'disabled':'')+'><i data-lucide="list-checks"></i>Lihat rincian</button></div>'+plan+'</div>';
  }
  function viewRecent(){
    if(!C.recent)return loading('Memuat riwayat…');
    var rows=C.recent.map(function(p){
      var open=C.cancelId===p.id;
      return '<li class="m7-li s2-li-wrap"><div class="m7-li-main"><b>'+esc(p.payer_name)+'</b><small>'+(p.cycle_no?'P'+esc(p.cycle_no)+' · ':'')+(p.method==='qris'?'QRIS':'Tunai')+' · '+esc(dt(p.reviewed_at||p.created_at))+(p.reviewed_by_name?' · '+esc(p.reviewed_by_name):'')+'</small></div>'+
        '<div class="m7-li-side">'+money(p.amount)+badge('success','Disetujui')+'</div>'+
        (open?'<div class="s2-cancel"><label class="m7-field"><span class="m7-label">Alasan pembatalan</span><input class="m7-input" id="s2Reason" maxlength="300" placeholder="contoh: salah catat, uang belum diterima" autocomplete="off"></label><div class="s2-actions" style="margin:0"><button type="button" class="m7-btn m7-btn-danger m7-btn-sm" data-s2-cancel-go="'+esc(p.id)+'" '+(C.busy?'disabled':'')+'><i data-lucide="ban"></i>Batalkan pembayaran</button><button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-cancel-close>Tutup</button></div></div>'
          :'<button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-cancel="'+esc(p.id)+'" aria-label="Batalkan pembayaran '+esc(p.payer_name)+'"><i data-lucide="undo-2"></i></button>')+'</li>';
    }).join('');
    return '<div class="s2-section"><p class="m7-help">Pembatalan mengembalikan tagihan siswa menjadi belum lunas dan menghapus pemasukannya dari Keuangan Kelas. Alasan tercatat di riwayat audit.</p>'+(rows?'<ul class="s2-list">'+rows+'</ul>':'<p class="m7-help">Belum ada pembayaran.</p>')+'</div>';
  }
  function renderCenter(){
    var el=root();if(!el)return;
    if(!C.roster){el.innerHTML='<div class="m7-page" style="background:transparent;padding:0">'+loading('Memuat Pusat Iuran…')+'</div>';icons();return}
    var studs=C.roster.students||[],owing=studs.filter(function(s){return s.total>0});
    var late=owing.filter(function(s){return s.items.some(function(x){return !x.running})}).length;
    var msg=C.msg?alertBox(C.msg.kind,C.msg.kind==='success'?'circle-check':'triangle-alert',C.msg.title,C.msg.text?' '+C.msg.text:''):'';
    var body=C.tab==='unpaid'?viewUnpaid():C.tab==='cash'?viewCash():viewRecent();
    el.innerHTML='<div class="s2-section">'+
      '<div class="s2-head"><div><h2 class="s2-title">Pusat Iuran</h2><p class="m7-card-sub">Tagihan semua siswa, catat tunai, dan pembatalan</p></div><button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" data-s2-refresh><i data-lucide="refresh-cw"></i>Muat ulang</button></div>'+
      '<div class="s2-stats"><div class="m7-stat m7-stat-brand"><span class="m7-stat-label">Total tunggakan</span><span class="m7-stat-figure">'+money(C.roster.total)+'</span><span class="m7-stat-note">semua periode</span></div>'+
      '<div class="m7-stat"><span class="m7-stat-label">Siswa menunggak</span><span class="m7-stat-figure">'+owing.length+'</span><span class="m7-stat-note">dari '+studs.length+' siswa</span></div>'+
      '<div class="m7-stat"><span class="m7-stat-label">Ada yang lewat</span><span class="m7-stat-figure">'+late+'</span><span class="m7-stat-note">siswa dengan periode lewat</span></div></div>'+
      msg+'<div class="m7-tabs" role="tablist" aria-label="Pusat Iuran">'+tabBtn('unpaid','Belum Bayar',owing.length)+tabBtn('cash','Catat Tunai')+tabBtn('recent','Riwayat & Pembatalan')+'</div>'+
      '<article class="m7-card">'+body+'</article></div>';
    icons();
  }
  async function loadRoster(){C.roster=await dues('s2_roster')}
  async function loadRecent(){var d=await dues('s2_recent');C.recent=d.payments||[]}
  async function openCenter(){
    if(!STAFF||!root())return;
    renderCenter();
    try{await loadRoster();if(C.tab==='recent')await loadRecent()}catch(e){C.msg={kind:'danger',title:'Data iuran gagal dimuat.',text:e.message};if(!C.roster)C.roster={students:[],total:0}}
    renderCenter();
  }
  function note(kind,title,text){C.msg={kind:kind,title:title,text:text||''}}
  async function busy(fn){if(C.busy)return;C.busy=true;renderCenterKeep();try{await fn()}catch(e){note('danger',e.message||'Gagal.','')}finally{C.busy=false;renderCenterKeep()}}
  function renderCenterKeep(){var a=$('#s2Amount'),n=$('#s2Note'),r=$('#s2Reason'),va=a&&a.value,vn=n&&n.value,vr=r&&r.value;renderCenter();if(va!=null&&$('#s2Amount'))$('#s2Amount').value=va;if(vn!=null&&$('#s2Note'))$('#s2Note').value=vn;if(vr!=null&&$('#s2Reason'))$('#s2Reason').value=vr}
  function amountVal(){return parseInt(String(($('#s2Amount')||{}).value||'').replace(/[^0-9]/g,''),10)||0}
  async function copy(text){
    try{await navigator.clipboard.writeText(text);return true}catch(e){
      var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();
      var ok=false;try{ok=document.execCommand('copy')}catch(x){}t.remove();return ok;
    }
  }

  document.addEventListener('click',function(e){
    var el=e.target.closest&&e.target.closest('#s2DuesRoot [data-s2-tab],#s2DuesRoot [data-s2-wa],#s2DuesRoot [data-s2-pay],#s2DuesRoot [data-s2-plan],#s2DuesRoot [data-s2-plan-cancel],#s2DuesRoot [data-s2-record],#s2DuesRoot [data-s2-cancel],#s2DuesRoot [data-s2-cancel-close],#s2DuesRoot [data-s2-cancel-go],#s2DuesRoot [data-s2-refresh]');
    if(!el)return;
    var ds=el.dataset;
    if(ds.s2Tab){C.tab=ds.s2Tab;C.msg=null;C.cancelId=null;renderCenter();if(C.tab==='recent'){C.recent=null;renderCenter();loadRecent().then(renderCenter,function(x){note('danger','Riwayat gagal dimuat.',x.message);C.recent=[];renderCenter()})}return}
    if('s2Refresh' in ds){C.msg=null;C.recent=C.tab==='recent'?null:C.recent;openCenter();return}
    if('s2Wa' in ds){copy(waText()).then(function(ok){note(ok?'success':'danger',ok?'Teks pengingat disalin.':'Gagal menyalin.',ok?'Tempel di grup WhatsApp kelas.':'Salin manual dari daftar.');renderCenterKeep()});return}
    if(ds.s2Pay){C.tab='cash';C.pick=ds.s2Pay;C.plan=null;C.msg=null;renderCenter();var a=$('#s2Amount');a&&a.focus();return}
    if('s2PlanCancel' in ds){C.plan=null;renderCenterKeep();return}
    if('s2Plan' in ds){
      var key=($('#s2Student')||{}).value||'',amt=amountVal();C.pick=key;
      if(!key){note('danger','Pilih siswa dulu.');renderCenterKeep();return}
      if(amt<1000){note('danger','Nominal minimal Rp1.000.');renderCenterKeep();return}
      busy(async function(){C.msg=null;C.plan=await dues('s2_cash_plan',{student_account_key:key,amount:amt})});return;
    }
    if('s2Record' in ds){
      if(!C.plan)return;var p=C.plan;
      busy(async function(){
        var r=await dues('s2_cash_record',{student_account_key:p.student.account_key,amount:p.total,note:($('#s2Note')||{}).value||''});
        C.plan=null;note('success',r.message||'Pembayaran tersimpan.');
        await loadRoster();var a=$('#s2Amount');if(a)a.value='';var n=$('#s2Note');if(n)n.value='';
        renderDash();
      });return;
    }
    if(ds.s2Cancel){C.cancelId=ds.s2Cancel;C.msg=null;renderCenter();var r=$('#s2Reason');r&&r.focus();return}
    if('s2CancelClose' in ds){C.cancelId=null;renderCenter();return}
    if(ds.s2CancelGo){
      var reason=(($('#s2Reason')||{}).value||'').trim(),id=ds.s2CancelGo;
      if(reason.length<5){note('danger','Tulis alasan pembatalan (minimal 5 huruf).');renderCenterKeep();return}
      busy(async function(){
        var r=await dues('s2_cancel',{id:id,reason:reason});
        C.cancelId=null;note('success',r.message||'Pembayaran dibatalkan.');
        await Promise.all([loadRoster(),loadRecent()]);renderDash();
      });
    }
  });
  document.addEventListener('input',function(e){
    if(e.target&&e.target.id==='s2Search'){C.q=e.target.value;var pos=e.target.selectionStart;renderCenter();var s=$('#s2Search');if(s){s.focus();try{s.setSelectionRange(pos,pos)}catch(x){}}}
  });
  document.addEventListener('change',function(e){
    if(e.target&&e.target.id==='s2Student'){C.pick=e.target.value;C.plan=null;renderCenterKeep()}
  });

  window.K7S2={openCenter:openCenter,renderDash:renderDash,_ranges:ranges,_waText:function(){return C.roster?waText():''}};

  function start(){
    renderDash().catch(function(){});
    // Segarkan berkala saat tab terlihat (data iuran berubah dari HP lain / petugas lain).
    setInterval(function(){
      if(document.hidden)return;
      var dash=document.getElementById('dashboard');if(dash&&dash.classList.contains('active'))renderDash().catch(function(){});
      var c=document.getElementById('duesCenter');if(c&&c.classList.contains('active')&&!C.busy&&!C.plan&&!C.cancelId)loadRoster().then(renderCenterKeep,function(){});
    },90000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
