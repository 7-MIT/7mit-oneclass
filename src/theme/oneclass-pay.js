/* OneClass.7MIT — halaman Bayar Iuran, POS Iuran, dan Transaksi.
   Tampilan sama dengan halaman Bayar Tunggakan Iuran: komponen design.7mit (.m7-*) di dalam .k7ds.
   API yang dipakai: class-dues-api, class-dues-cash-code, class-dues-roster, transaction-center-api. */
(function(){
  'use strict';
  function boot(){
    var U=window.K7UI;
    if(!U){setTimeout(boot,60);return}
    var esc=U.esc,money=U.money,badge=U.badge,alertBox=U.alertBox,card=U.card,table=U.table,who=U.who,loading=U.loading,stat=U.stat,progress=U.progress,steps=U.steps,toast=U.toast,confirmDialog=U.confirm,call=U.call,dues=U.dues,dt=U.dt,dday=U.dday,icons=U.icons,empty=U.empty;
    var $=function(s){return document.querySelector(s)};
    var ACTIVE=['pending','awaiting_redeem','pending_review'];
    var isActive=function(id){var p=document.getElementById(id);return !!(p&&p.classList.contains('active'))};
    var num=function(v){return parseInt(String(v==null?'':v).replace(/[^0-9]/g,''),10)||0};
    var fmtInput=function(n){return n?Number(n).toLocaleString('id-ID'):''};
    function copy(t){return (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){return true},function(){return false})}
    function head(crumb,title,lead,reloadAttr,busy){
      return '<nav aria-label="Breadcrumb"><ol class="m7-crumbs"><li><a data-go="finance" role="link" tabindex="0">Keuangan Kelas</a></li>'+crumb.map(function(c,i){return '<li>'+(i===crumb.length-1?'<span aria-current="page">'+esc(c[0])+'</span>':'<a data-go="'+c[1]+'" role="link" tabindex="0">'+esc(c[0])+'</a>')+'</li>'}).join('')+'</ol></nav>'+
        '<div class="s2-head"><div><h2 class="s2-title">'+esc(title)+'</h2><p class="s2-lead">'+esc(lead)+'</p></div><button type="button" class="m7-btn m7-btn-ghost m7-btn-sm" '+reloadAttr+(busy?' disabled':'')+'>Muat ulang</button></div>';
    }
    function statusBadge(p){
      var s=p.status;
      if(s==='approved'||s==='paid')return badge('success','Diterima');
      if(s==='rejected')return badge('danger','Ditolak');
      if(s==='cancelled'||s==='expired')return badge('neutral','Dibatalkan');
      if(s==='awaiting_redeem')return badge('warning','Menunggu redeem');
      if(s==='pending_review')return badge('warning','Menunggu konfirmasi');
      if(p.method==='qris')return badge('warning','Bukti belum diunggah');
      return badge('warning','Diproses');
    }
    var methodName=function(m){return m==='qris'?'QRIS':m==='cash'?'Cash':String(m||'—').toUpperCase()};

    /* ================= Bayar Iuran (periode berjalan) ================= */
    var P={d:null,err:null,step:1,method:'cash',amount:'',busy:false,msg:null,result:null,file:null,loading:false};
    var proot=function(){return document.getElementById('kpPayRoot')};
    function pCtx(){
      var d=P.d||{},du=d.dues||{},inst=du.installment||{},ob=du.obligation||null,cy=du.cycle||{};
      var pays=d.payments||[],act=ob?pays.find(function(p){return p.due_obligation_id===ob.id&&ACTIVE.indexOf(p.status)>=0}):null;
      var remaining=Math.max(0,Math.round(Number(inst.remaining!=null?inst.remaining:(ob?ob.amount:0))||0));
      return{d:d,du:du,inst:inst,ob:ob,cy:cy,pays:pays,act:act||null,remaining:remaining,target:Number(inst.target||ob&&ob.amount||cy.amount||10000),paid:Number(inst.approved_total||0)};
    }
    function pStatusBadge(x){
      var ob=x.ob;if(!x.d.can_pay)return badge('neutral','Iuran ditutup');
      if(!ob)return badge('neutral','Tidak ada tagihan');
      if(ob.status==='waived')return badge('success','Libur · bayar sukarela boleh');
      if(x.remaining<=0||ob.status==='paid')return badge('success','Lunas');
      if(x.act)return badge('warning','Diproses');
      if(ob.status==='partial'||x.paid>0)return badge('warning','Cicilan · sisa '+money(x.remaining));
      if(ob.status==='overdue')return badge('danger','Terlambat');
      return badge('','Belum bayar');
    }
    function pStep1(){
      var x=pCtx(),d=x.d,cy=x.cy;
      if(!x.du.student)return card({eyebrow:'Iuran kelas',title:'Tidak ada tagihan untuk akun ini',body:alertBox('','Akun ini bukan akun Siswa.','Iuran dibayar dari akun Siswa. Kalau kamu juga siswa, masuk sebagai Siswa untuk membayar.')});
      var pct=x.target?Math.min(100,Math.round(x.paid/x.target*100)):0;
      var actBox='';
      if(x.act){
        var a=x.act;
        if(a.method==='cash')actBox=alertBox('warning','Kode cash '+(a.cash_code||'')+' menunggu diredeem ('+money(a.amount)+').','Serahkan uangnya ke bendahara, guru, atau presiden kelas.','<div class="s2-row" style="margin-top:8px"><button type="button" class="m7-btn m7-btn-sm m7-btn-primary" data-kp-resume>Lihat kode</button></div>');
        else if(a.status==='pending')actBox=alertBox('warning','Pembayaran QRIS '+money(a.amount)+' belum ada buktinya.','Unggah screenshot bukti transfer supaya bisa dikonfirmasi.','<div class="s2-row" style="margin-top:8px"><button type="button" class="m7-btn m7-btn-sm m7-btn-primary" data-kp-resume>Unggah bukti</button></div>');
        else actBox=alertBox('','Bukti QRIS '+money(a.amount)+' sedang diperiksa.','Menunggu konfirmasi petugas POS. Halaman ini berubah otomatis.');
      }
      var canPay=d.can_pay&&x.ob&&x.remaining>0&&!x.act;
      var tag=card({eyebrow:cy.cycle_no?'Periode '+cy.cycle_no:'Periode iuran',title:cy.starts_on?dday(cy.starts_on)+' – '+dday(cy.ends_on):'Periode belum tersedia',badge:pStatusBadge(x),
        sub:'Iuran '+money(x.target)+' per 2 minggu · boleh dicicil, minimal Rp1.000',
        body:'<div class="s2-section">'+progress('Terbayar',money(x.paid)+' dari '+money(x.target),pct)+(x.remaining>0&&x.ob&&x.ob.status!=='waived'?'<p class="m7-card-meta" style="margin:0">Sisa tagihan '+money(x.remaining)+'.</p>':'')+actBox+'</div>',
        foot:'<button type="button" class="m7-btn m7-btn-ghost" data-go="duesArrears">Bayar tunggakan</button><button type="button" class="m7-btn m7-btn-primary" data-kp-start'+(canPay?'':' disabled')+'>'+(x.remaining<=0?'Sudah lunas':'Bayar sekarang')+'</button>'});
      var rows=(x.pays||[]).slice(0,20).map(function(p){
        return '<tr><td>'+esc(dt(p.created_at))+'</td><td class="m7-num">'+esc(money(p.amount))+'</td><td>'+esc(methodName(p.method))+'</td><td>'+statusBadge(p)+'</td><td>'+(p.cash_code&&p.status==='awaiting_redeem'?'<b>'+esc(p.cash_code)+'</b>':'—')+'</td></tr>';
      });
      var hist=card({eyebrow:'Riwayat',title:'Pembayaran iuranmu',sub:'Bukti lengkap & invoice ada di halaman Transaksi.',
        body:rows.length?table('Riwayat pembayaran iuran',[{t:'Tanggal'},{t:'Nominal',num:true},{t:'Metode'},{t:'Status'},{t:'Kode'}],rows):empty('Belum ada pembayaran','Pembayaran iuranmu akan muncul di sini.'),
        foot:'<span class="m7-card-meta">'+rows.length+' transaksi terakhir</span><button type="button" class="m7-btn" data-go="txCenter">Buka Transaksi</button>'});
      return tag+hist;
    }
    function pStep2(){
      var x=pCtx(),amt=P.amount===''?String(x.remaining):P.amount;
      var amtErr=P.msg&&/ominal|inimal|aksimal/.test(P.msg);
      var chips=[1000,2000,5000].filter(function(v){return v<x.remaining}).map(function(v){return '<button type="button" class="m7-btn m7-btn-sm" data-kp-amt="'+v+'">'+money(v)+'</button>'}).join('')+'<button type="button" class="m7-btn m7-btn-sm" data-kp-amt="'+x.remaining+'">Lunasi sisa</button>';
      return card({eyebrow:'Periode '+(x.cy.cycle_no||''),title:'Bayar iuran periode ini',sub:dday(x.cy.starts_on)+' – '+dday(x.cy.ends_on)+' · sisa '+money(x.remaining),
        body:'<div class="s2-section">'+(P.msg&&!amtErr?alertBox('danger',P.msg,''):'')+
          '<label class="m7-field'+(amtErr?' is-error':'')+'"><span class="m7-label">Nominal bayar <small>boleh dicicil</small></span><input class="m7-input" id="kpAmount" inputmode="numeric" autocomplete="off" value="'+esc(fmtInput(num(amt)))+'" aria-describedby="kpAmountHelp"'+(amtErr?' aria-invalid="true"':'')+'><span class="m7-help" id="kpAmountHelp">'+(amtErr?esc(P.msg):'Minimal Rp1.000, maksimal '+money(x.remaining)+'.')+'</span></label>'+
          '<div class="s2-row">'+chips+'</div>'+
          '<fieldset class="s2-section" style="border:0;margin:0;padding:0"><legend class="m7-label" style="margin-bottom:6px">Cara bayar</legend><div class="s2-methods">'+
          '<label class="s2-method"><input type="radio" name="kpMethod" value="cash"'+(P.method==='cash'?' checked':'')+'><span><b>Cash</b><small>Dapat kode & QR redeem, serahkan uang ke bendahara, guru, atau presiden kelas.</small></span></label>'+
          '<label class="s2-method"><input type="radio" name="kpMethod" value="qris"'+(P.method==='qris'?' checked':'')+'><span><b>QRIS kelas</b><small>Scan QRIS kelas, lalu unggah bukti transfer.</small></span></label>'+
          '</div></fieldset></div>',
        foot:'<button type="button" class="m7-btn m7-btn-ghost" data-kp-back>Kembali</button><button type="button" class="m7-btn m7-btn-primary" data-kp-create'+(P.busy?' disabled':'')+'>'+(P.busy?'<span class="m7-spinner" aria-hidden="true"></span>Memproses…':P.method==='cash'?'Buat kode cash':'Lanjut ke QRIS')+'</button>'});
    }
    // Batas 30 menit untuk menyelesaikan pembayaran iuran periode berjalan (server membatalkan otomatis setelah lewat).
    var PLIMIT=30*60e3;
    function pDeadline(){
      var r=P.result||{},p=r.payment||{};
      if(P.step!==3||r.final||r.submitted||p.status==='pending_review'||!p.expires_at)return 0;
      var t=Date.parse(p.expires_at);
      // Pembayaran lama (batas 24 jam, sebelum aturan 30 menit) tidak diberi countdown.
      if(!isFinite(t)||t-Date.now()>PLIMIT+60e3)return 0;
      return t;
    }
    function mmss(ms){var s=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
    function pTimerHtml(){
      var t=pDeadline();if(!t)return '';
      var left=t-Date.now(),pct=Math.max(0,Math.min(100,Math.round(left/PLIMIT*100)));
      return '<div class="s2-timer'+(left<=300e3?' is-low':'')+'" id="kpTimer" role="timer" aria-label="Sisa waktu pembayaran">'+
        '<div class="m7-progress"><div class="m7-progress-top"><span><i data-lucide="timer" aria-hidden="true"></i> Selesaikan pembayaran dalam</span><span class="s2-timer-val" id="kpTimerVal">'+mmss(left)+'</span></div>'+
        '<div class="m7-bar" aria-hidden="true"><i id="kpTimerBar" style="width:'+pct+'%"></i></div></div>'+
        '<small class="s2-timer-note">Lewat 30 menit, pembayaran ini dibatalkan otomatis dan kamu perlu membuat ulang.</small></div>';
    }
    function pTick(){
      if(!isActive('duesPay'))return;
      var t=pDeadline();if(!t)return;
      var left=t-Date.now(),v=document.getElementById('kpTimerVal'),b=document.getElementById('kpTimerBar'),w=document.getElementById('kpTimer');
      if(left<=0){var lab='P'+(pCtx().cy.cycle_no||'');P.result=Object.assign({},P.result,{final:'expired'});renderPay();toast('Waktu pembayaran '+lab+' habis. Pembayaran dibatalkan.',false);setTimeout(function(){loadPay().then(function(){if(P.step===1)renderPay()})},65000);return}
      if(v)v.textContent=mmss(left);
      if(b)b.style.width=Math.max(0,Math.min(100,Math.round(left/PLIMIT*100)))+'%';
      if(w&&left<=300e3)w.classList.add('is-low');
    }
    setInterval(pTick,1000);
    function pStep3(){
      var x=pCtx(),r=P.result||{},p=r.payment||{},lab='P'+(x.cy.cycle_no||'');
      if(r.final==='approved')return card({eyebrow:'Pembayaran selesai',title:'Pembayaran dikonfirmasi',sub:lab+' · '+money(p.amount),
        body:alertBox('success',x.remaining>0?'Cicilan diterima. Sisa '+lab+' '+money(x.remaining)+'.':lab+' sudah lunas.','Sudah masuk Catatan Keuangan Kelas. Terima kasih!'),
        foot:'<button type="button" class="m7-btn" data-kp-showtx="'+esc(p.id||'')+'" data-kp-scope="dues">Lihat bukti transaksi</button><button type="button" class="m7-btn m7-btn-primary" data-kp-done>Selesai</button>'});
      if(r.final==='expired')return card({eyebrow:'Waktu habis',title:'Pembayaran kedaluwarsa',sub:lab+' · '+money(p.amount),
        body:alertBox('warning','Pembayaran tidak diselesaikan dalam 30 menit.',(p.method==='cash'?'Kode '+esc(p.cash_code||'')+' sudah tidak berlaku.':'Jangan transfer ke QRIS untuk pembayaran ini lagi.')+' Buat pembayaran baru untuk melunasi '+lab+'.'),
        foot:'<span class="m7-card-meta">Dibatalkan otomatis oleh sistem</span><button type="button" class="m7-btn m7-btn-primary" data-kp-done>Buat pembayaran baru</button>'});
      if(r.final==='rejected'||r.final==='cancelled')return card({eyebrow:'Pembayaran tidak diterima',title:r.final==='rejected'?'Pembayaran ditolak':'Pembayaran dibatalkan',sub:lab+' · '+money(p.amount),
        body:alertBox('danger',r.final==='rejected'?'Petugas tidak mengonfirmasi pembayaran ini.':'Pembayaran ini sudah tidak berlaku.','Cek nominal atau buktinya, lalu bayar ulang. Tanyakan ke bendahara kalau ragu.'),
        foot:'<span class="m7-card-meta">Tagihan '+lab+' masih terbuka</span><button type="button" class="m7-btn m7-btn-primary" data-kp-done>Bayar ulang</button>'});
      if(p.method==='cash'){
        return card({eyebrow:'Kode pembayaran cash',title:'Tunjukkan kode ini',sub:lab+' · '+money(p.amount)+(p.transaction_ref?' · '+p.transaction_ref:''),
          body:'<div class="s2-section">'+pTimerHtml()+'<div class="kp-codebox">'+(r.redeem_qr_data_url?'<img class="kp-qr" src="'+esc(r.redeem_qr_data_url)+'" alt="QR redeem untuk kode '+esc(p.cash_code||'')+'" width="160" height="160">':'')+
            '<div><div class="s2-code" id="kpCashCode">'+esc(p.cash_code||'—')+'</div><p class="m7-card-meta" style="margin:6px 0 0">Petugas bisa scan QR ini atau mengetik kodenya di POS Iuran.</p></div></div>'+
            alertBox('warning','Menunggu uang tunai diterima.','Serahkan '+money(p.amount)+' ke bendahara, guru, atau presiden kelas.')+
            '<div class="s2-loading" role="status"><span class="m7-spinner" aria-hidden="true"></span>Halaman ini berubah otomatis setelah kode diredeem.</div></div>',
          foot:'<button type="button" class="m7-btn" data-kp-copycode>Salin kode</button><button type="button" class="m7-btn m7-btn-primary" data-kp-done>Selesai</button>'});
      }
      if(r.submitted||p.status==='pending_review'){
        return card({eyebrow:'QRIS kelas',title:'Bukti terkirim',sub:lab+' · '+money(p.amount),
          body:'<div class="s2-section">'+alertBox('success','Bukti transfer sudah dikirim.','Menunggu konfirmasi bendahara, guru, atau presiden kelas di POS Iuran.')+'<div class="s2-loading" role="status"><span class="m7-spinner" aria-hidden="true"></span>Halaman ini berubah otomatis setelah dikonfirmasi.</div></div>',
          foot:'<span class="m7-card-meta">Status berubah otomatis.</span><button type="button" class="m7-btn m7-btn-primary" data-kp-done>Selesai</button>'});
      }
      var f=P.file;
      return card({eyebrow:'QRIS kelas',title:'Scan & unggah bukti',sub:lab+' · bayar tepat '+money(p.amount),
        body:'<div class="s2-section">'+pTimerHtml()+(P.msg?alertBox('danger',P.msg,''):'')+
          '<img class="s2-qris" src="'+esc(r.qris_url||U.QRIS)+'" alt="QRIS kelas 7 MIT" loading="lazy" decoding="async">'+
          alertBox('','Bayar tepat '+money(p.amount)+'.','Setelah berhasil, unggah screenshot bukti transfer di bawah.')+
          '<label class="m7-drop s2-drop">'+U.uploadIco+'<strong>Pilih bukti transfer</strong><span>JPG, PNG, WEBP, atau PDF · maks 8 MB</span><input type="file" id="kpProofFile" accept="image/jpeg,image/png,image/webp,application/pdf"></label>'+
          (f?'<div class="m7-file"><span class="m7-file-thumb">'+esc((f.name.split('.').pop()||'').toUpperCase().slice(0,4))+'</span><div class="m7-file-meta"><b>'+esc(f.name)+'</b><span>'+Math.max(1,Math.round(f.size/1024))+' KB</span></div></div>':'')+'</div>',
        foot:'<button type="button" class="m7-btn m7-btn-ghost" data-kp-done>Nanti saja</button><button type="button" class="m7-btn m7-btn-primary" data-kp-submit'+(f&&!P.busy?'':' disabled')+'>'+(P.busy?'<span class="m7-spinner" aria-hidden="true"></span>Mengirim…':'Kirim bukti')+'</button>'});
    }
    function renderPay(){
      var el=proot();if(!el)return;
      var body;
      if(!P.d)body=P.err?alertBox('danger','Data iuran gagal dimuat.',P.err+' Tekan Muat ulang.'):card({body:loading('Memuat tagihan…')});
      else body=P.step===1?pStep1():P.step===2?pStep2():pStep3();
      el.innerHTML='<div class="s2-section">'+head([['Bayar Iuran']],'Bayar Iuran','Iuran kelas periode berjalan. Bayar dengan Cash atau QRIS kelas.','data-kp-reload',P.loading)+
        (P.d&&P.d.dues&&P.d.dues.student?steps(P.step,['Cek tagihan','Pilih cara bayar','Selesaikan pembayaran']):'')+body+'</div>';
      icons();
    }
    async function loadPay(){
      P.loading=true;
      try{P.d=await dues('profile');P.err=null}catch(e){P.err=e.message}
      P.loading=false;
    }
    async function openPay(){
      if(P.step!==3||!P.result||P.result.final){P.step=1;P.result=null;P.msg=null;P.file=null;P.amount=''}
      renderPay();await loadPay();renderPay();
    }
    // Status pembayaran yang sedang ditunggu (redeem cash / approve QRIS).
    async function watchPay(){
      var r=P.result,p=r&&r.payment;if(P.step!==3||!p||!p.id||r.final||P.busy)return;
      try{
        await loadPay();
        var cur=(P.d.payments||[]).find(function(x){return x.id===p.id});
        if(!cur)return;
        if(cur.status==='approved'){P.result=Object.assign({},r,{final:'approved'});toast('Pembayaran '+money(p.amount)+' dikonfirmasi.',true)}
        else if(cur.status==='rejected'){P.result=Object.assign({},r,{final:'rejected'});toast('Pembayaran tidak diterima.',false)}
        else if(cur.status==='cancelled'||cur.status==='expired'){var dl=p.expires_at?Date.parse(p.expires_at):0;P.result=Object.assign({},r,{final:(cur.status==='expired'||(dl&&dl<=Date.now()+5e3))?'expired':'cancelled'})}
        else if(cur.status==='pending_review'&&!r.submitted){P.result=Object.assign({},r,{submitted:true})}
        else return;
        renderPay();if(window.K7S2&&window.K7S2.renderDash)window.K7S2.renderDash().catch(function(){});
      }catch(e){}
    }
    async function resumePay(){
      var x=pCtx(),a=x.act;if(!a)return;
      if(a.method==='cash'){
        P.busy=true;
        try{var d=await call('class-dues-cash-code','cash_code',{amount:a.amount});P.result=d}catch(e){P.result={payment:a}}
        P.busy=false;
      }else P.result={payment:a,qris_url:(P.d.qris&&P.d.qris.url)||U.QRIS};
      P.step=3;P.file=null;P.msg=null;renderPay();
    }
    async function createPay(){
      var x=pCtx(),amt=num(($('#kpAmount')||{}).value);P.amount=String(amt||'');
      if(!amt){P.msg='Masukkan nominal pembayaran.';renderPay();return}
      if(amt>x.remaining){P.msg='Nominal maksimal '+money(x.remaining)+' (sisa tagihan periode ini).';renderPay();return}
      if(amt<1000&&amt!==x.remaining){P.msg='Nominal minimal Rp1.000, kecuali untuk melunasi sisa.';renderPay();return}
      P.busy=true;P.msg=null;renderPay();
      try{
        var r=P.method==='cash'?await call('class-dues-cash-code','cash_code',{amount:amt}):await dues('create_qris',{amount:amt});
        P.result=r;P.step=3;P.file=null;loadPay().then(renderPay);
        if(window.K7S2&&window.K7S2.renderDash)window.K7S2.renderDash().catch(function(){});
      }catch(e){P.msg=e.message||'Pembayaran gagal dibuat. Coba lagi.'}
      P.busy=false;renderPay();
    }
    async function submitPay(){
      var f=P.file,pay=P.result&&P.result.payment;if(!f||!pay||P.busy)return;
      P.busy=true;P.msg=null;renderPay();
      try{
        var prep=await dues('proof_upload',{id:pay.id,name:f.name,mime:f.type||'application/octet-stream',size:f.size});
        await U.uploadSigned(f,prep);
        var s=await dues('submit_qris',{id:pay.id,path:prep.path,name:f.name,mime:f.type,size:f.size});
        P.result=Object.assign({},P.result,{submitted:true,message:s.message});P.file=null;toast('Bukti terkirim. Menunggu konfirmasi.',true);
        loadPay();
      }catch(e){P.msg=e.message||'Bukti gagal dikirim. Coba lagi.'}
      P.busy=false;renderPay();
    }

    /* ================= POS Iuran ================= */
    var S={q:null,sum:null,ros:null,err:null,rosErr:null,loading:false,filter:'all',rf:'all',rq:'',busy:false,scan:null};
    var sroot=function(){return document.getElementById('kpPosRoot')};
    var parseCode=function(v){var s=String(v||'').trim().toUpperCase(),m=s.match(/IUR-[A-F0-9]{8}/);return m?m[0]:s.replace(/^7MIT-IURAN\|/,'')};
    function qCard(x,me){
      var own=x.account_key&&x.account_key===me,isCash=x.method==='cash';
      var b=[];
      if(x.cycle_no)b.push(x.is_holiday?badge('neutral','P'+x.cycle_no+' · libur (sukarela)'):x.is_arrear?badge('danger','Tunggakan P'+x.cycle_no):badge('','P'+x.cycle_no+' · berjalan'));
      b.push(badge('warning',isCash?'Cash · tunggu uang diterima':'QRIS · cek bukti'));
      var rec=String(x.intellegence_decision||'review');
      if(!isCash)b.push(badge(rec==='approve'?'success':rec==='reject'?'danger':'neutral','intellegence: '+(rec==='approve'?'setujui':rec==='reject'?'tolak':'review manual')));
      var after=x.remaining_after!=null?(x.remaining_after<=0?'P'+(x.cycle_no||'')+' lunas':'sisa '+money(x.remaining_after)):'';
      var reason=x.intellegence_result&&(x.intellegence_result.reason||'');
      var acts=isCash?'<button type="button" class="m7-btn m7-btn-sm" data-kp-usecode="'+esc(x.cash_code||'')+'">Isi kode</button>'
        :(x.proof_url?'<a class="m7-btn m7-btn-sm" href="'+esc(x.proof_url)+'" target="_blank" rel="noopener">Lihat bukti</a>':'')+
         '<button type="button" class="m7-btn m7-btn-sm m7-btn-danger" data-kp-reject="'+esc(x.id)+'"'+(own?' disabled':'')+'>Tolak</button><button type="button" class="m7-btn m7-btn-sm m7-btn-primary" data-kp-approve="'+esc(x.id)+'"'+(own||!x.proof_url&&!x.proof_submitted_at?' disabled':'')+'>Setujui</button>';
      return '<article class="m7-card dq-card'+(x.is_arrear?' dq-arrear':'')+'"><div class="dq-top">'+who(x.payer_name||'Siswa')+'<b class="dq-amt">'+esc(money(x.amount))+'</b></div>'+
        '<div class="dq-badges">'+b.join('')+'</div>'+
        '<div class="m7-card-meta">'+(x.cycle_starts_on?'Periode '+esc(dday(x.cycle_starts_on))+' – '+esc(dday(x.cycle_ends_on))+' · ':'')+'dibuat '+esc(dt(x.created_at))+(after?' · setelah dikonfirmasi: <b>'+esc(after)+'</b>':'')+'</div>'+
        (isCash&&x.cash_code?'<div class="dq-code">Kode <b>'+esc(x.cash_code)+'</b></div>':'')+
        (reason?'<div class="m7-card-meta">'+esc(reason)+'</div>':'')+
        (own?'<div class="m7-card-meta">Pembayaranmu sendiri harus diproses petugas lain.</div>':'')+
        '<div class="dq-actions">'+acts+'</div></article>';
    }
    function rosterCard(){
      if(S.rosErr&&!S.ros)return card({title:'Daftar siswa periode ini',body:alertBox('danger','Daftar siswa gagal dimuat.',S.rosErr)});
      if(!S.ros)return card({title:'Daftar siswa periode ini',body:loading('Memuat daftar siswa…')});
      var t=S.ros.totals||{},st=S.ros.students||[],q=S.rq.trim().toLowerCase();
      var LB={paid:['success','Lunas'],partial:['warning','Cicil'],pending:['','Diproses'],unpaid:['danger','Belum bayar']};
      var rows=st.filter(function(x){return (S.rf==='all'||x.status===S.rf)&&(!q||String(x.name).toLowerCase().indexOf(q)>=0||String(x.username||'').toLowerCase().indexOf(q)>=0)});
      var order={partial:0,pending:1,unpaid:2,paid:3};
      rows.sort(function(a,b){return S.rf==='all'?((order[a.status]-order[b.status])||String(a.name).localeCompare(String(b.name),'id')):String(a.name).localeCompare(String(b.name),'id')});
      var tr=rows.map(function(x,i){var l=LB[x.status]||LB.unpaid;var meth=(x.payments||[]).map(function(p){return methodName(p.method)+' '+money(p.amount)}).join(', ');
        return '<tr><td class="m7-num">'+(i+1)+'</td><td>'+who(x.name)+(x.prepaid?'<div class="m7-card-meta">Dibayar di muka s.d. P'+esc(x.prepaid.until_cycle)+'</div>':'')+'</td><td>'+badge(l[0],l[1])+'</td><td class="m7-num">'+esc(money(x.paid_amount))+'</td><td class="m7-num">'+esc(money(x.remaining))+'</td><td>'+esc(meth||(x.pending_amount?'menunggu '+money(x.pending_amount):'—'))+'</td></tr>'});
      var tb=[['all','Semua',t.students||st.length],['paid','Lunas',t.paid||0],['partial','Cicil',t.partial||0],['pending','Diproses',t.pending||0],['unpaid','Belum bayar',t.unpaid||0]];
      return card({eyebrow:'Periode '+((S.ros.cycle||{}).cycle_no||''),title:'Daftar siswa periode ini',sub:'Lunas, mencicil, diproses, dan belum bayar.',
        body:'<div class="s2-section"><div class="m7-tabs" role="tablist" aria-label="Filter daftar siswa">'+tb.map(function(x){return '<button type="button" class="m7-tab" role="tab" aria-selected="'+(S.rf===x[0])+'" data-kp-rf="'+x[0]+'">'+x[1]+'<span class="m7-count">'+x[2]+'</span></button>'}).join('')+'</div>'+
          '<label class="m7-search">'+U.searchIco+'<input class="m7-input" type="search" id="kpRosterQ" autocomplete="off" placeholder="Cari nama siswa" aria-label="Cari nama siswa" value="'+esc(S.rq)+'"></label>'+
          (tr.length?table('Daftar siswa periode ini',[{t:'No',num:true},{t:'Siswa'},{t:'Status'},{t:'Dibayar',num:true},{t:'Sisa',num:true},{t:'Metode'}],tr):empty('Tidak ada siswa','Tidak ada siswa pada filter ini.'))+'</div>',
        foot:'<span class="m7-card-meta">'+money(t.collected||0)+' terkumpul dari '+money(t.expected||0)+'</span><button type="button" class="m7-btn" data-kp-copyunpaid>Salin belum bayar</button>'});
    }
    function renderPos(){
      var el=sroot();if(!el)return;
      if(!U.STAFF){el.innerHTML='<div class="s2-section">'+head([['POS Iuran']],'POS Iuran','Khusus pengurus dan guru.','data-kp-posreload',false)+alertBox('danger','POS Iuran hanya untuk pengurus dan guru.','')+'</div>';return}
      var body='';
      if(!S.q){body=S.err?alertBox('danger','POS Iuran gagal dimuat.',S.err+' Tekan Muat ulang.'):card({body:loading('Memuat antrean…')})}
      else{
        var sm=S.sum||{},cy=sm.cycle||{},me=S.me,list=S.q;
        var cnt={all:list.length,arrear:list.filter(function(x){return x.is_arrear}).length,current:list.filter(function(x){return !x.is_arrear}).length,cash:list.filter(function(x){return x.method==='cash'}).length,qris:list.filter(function(x){return x.method==='qris'}).length};
        var vis=list.filter(function(x){return S.filter==='all'||(S.filter==='arrear'&&x.is_arrear)||(S.filter==='current'&&!x.is_arrear)||x.method===S.filter});
        body='<div class="s2-stats">'+stat('Periode '+(cy.cycle_no||''),cy.starts_on?dday(cy.starts_on)+' – '+dday(cy.ends_on):'—','',true)+stat('Terkumpul',money(sm.paid_total),'Cash '+money(sm.cash_total)+' · QRIS '+money(sm.qris_total))+stat('Target',money(sm.expected_total),(sm.total_students||0)+' siswa')+stat('Lunas',String(sm.paid||0),(sm.partial||0)+' cicil · '+(sm.pending||0)+' diproses')+stat('Belum bayar',String(sm.unpaid||0),'periode ini')+'</div>'+
          '<div class="kp-pos-grid">'+
          card({eyebrow:'Cash',title:'Redeem kode cash',sub:'Terima uangnya dulu, lalu masukkan atau scan kode siswa.',
            body:'<div class="s2-section"><label class="m7-field"><span class="m7-label">Kode pembayaran</span><input class="m7-input" id="kpCode" autocomplete="off" autocapitalize="characters" placeholder="IUR-XXXXXXXX" value="'+esc(S.code||'')+'"><span class="m7-help">Kode atau QR dari halaman Bayar Iuran / Bayar Tunggakan siswa.</span></label>'+
              (S.scan?'<div class="kp-scan"><video id="kpVideo" playsinline muted></video><div class="s2-loading" role="status" id="kpScanStatus">'+esc(S.scan)+'</div></div>':'')+'</div>',
            foot:(S.scan?'<button type="button" class="m7-btn" data-kp-stopscan>Tutup kamera</button>':'<button type="button" class="m7-btn" data-kp-scan>Scan QR</button>')+'<button type="button" class="m7-btn m7-btn-primary" data-kp-redeem'+(S.busy?' disabled':'')+'>'+(S.busy?'<span class="m7-spinner" aria-hidden="true"></span>Memproses…':'Redeem & catat')+'</button>'})+
          card({eyebrow:'Antrean',title:'Menunggu konfirmasi',sub:'Cash yang menunggu redeem dan QRIS yang menunggu dicek, termasuk Bayar Tunggakan.',
            body:'<div class="s2-section"><div class="m7-tabs" role="tablist" aria-label="Filter antrean">'+[['all','Semua'],['arrear','Tunggakan'],['current','Periode berjalan'],['cash','Cash'],['qris','QRIS']].map(function(t){return '<button type="button" class="m7-tab" role="tab" aria-selected="'+(S.filter===t[0])+'" data-kp-qf="'+t[0]+'">'+t[1]+'<span class="m7-count">'+cnt[t[0]]+'</span></button>'}).join('')+'</div>'+
              (vis.length?'<div class="dq-list">'+vis.map(function(x){return qCard(x,me)}).join('')+'</div>':empty('Antrean kosong','Belum ada pembayaran yang perlu dikonfirmasi.'))+'</div>'})+
          '</div>'+rosterCard();
      }
      el.innerHTML='<div class="s2-section">'+head([['POS Iuran']],'POS Iuran','Redeem kode cash dan konfirmasi bukti QRIS. Halaman ini memperbarui diri otomatis.','data-kp-posreload',S.loading)+body+'</div>';
      icons();
      if(S.scan&&S.stream){var v=document.getElementById('kpVideo');if(v&&v.srcObject!==S.stream){v.srcObject=S.stream;v.play().catch(function(){})}}
    }
    async function loadPos(){
      if(S.loading)return;S.loading=true;
      try{
        var r=await Promise.all([dues('review_queue'),dues('cycle_summary'),dues('profile').catch(function(){return null})]);
        S.q=r[0].payments||[];S.sum=r[1].summary||{};if(r[2]&&r[2].me)S.me=r[2].me.account_key;S.err=null;
      }catch(e){S.err=e.message}
      try{S.ros=await call('class-dues-roster','roster',{});S.rosErr=null}catch(e){S.rosErr=e.message}
      S.loading=false;
    }
    async function openPos(){renderPos();await loadPos();renderPos()}
    function keepCode(){var i=$('#kpCode');if(i)S.code=i.value}
    async function redeemPos(){
      keepCode();var code=parseCode(S.code);if(!code){toast('Masukkan atau scan kode pembayaran.',false);return}
      var hit=(S.q||[]).find(function(x){return x.method==='cash'&&String(x.cash_code||'').toUpperCase()===code});
      var ok=await confirmDialog({title:'Redeem kode '+code+'?',text:hit?'Pastikan uang tunai '+money(hit.amount)+' dari '+hit.payer_name+' sudah kamu terima. Setelah diredeem, pemasukan langsung tercatat di Keuangan Kelas.':'Pastikan uang tunainya sudah kamu terima. Setelah diredeem, pemasukan langsung tercatat di Keuangan Kelas.',ok:'Uang sudah diterima'});
      if(!ok)return;
      S.busy=true;renderPos();
      try{var d=await dues('redeem_cash',{code:code});S.code='';toast(d.message||'Cash diredeem.',true);try{window.renderFinance&&window.renderFinance()}catch(e){}}
      catch(e){toast(e.message||'Redeem gagal.',false)}
      S.busy=false;await loadPos();renderPos();
    }
    async function reviewPos(id,approve){
      var x=(S.q||[]).find(function(y){return y.id===id})||{};
      var lab=(x.payer_name||'siswa')+' '+money(x.amount)+(x.cycle_no?' (P'+x.cycle_no+(x.is_arrear?', tunggakan':'')+')':'');
      var ok=await confirmDialog(approve?{title:'Setujui QRIS '+lab+'?',text:'Pastikan dana sudah masuk ke QRIS kelas dan nominalnya cocok. Pemasukan langsung tercatat di Keuangan Kelas.',ok:'Setujui'}:{title:'Tolak QRIS '+lab+'?',text:'Siswa perlu membayar ulang. Tolak hanya kalau bukti tidak valid atau dana tidak masuk.',ok:'Tolak',danger:true});
      if(!ok)return;
      try{var d=await dues(approve?'approve_qris':'reject_qris',{id:id});toast(approve?(d.message||'QRIS disetujui.'):'QRIS ditolak.',approve);try{window.renderFinance&&window.renderFinance()}catch(e){}}
      catch(e){toast(e.message||'Gagal memproses.',false)}
      await loadPos();renderPos();
    }
    function stopScan(){
      if(S.timer)clearInterval(S.timer);S.timer=null;
      try{S.reader&&S.reader.reset&&S.reader.reset()}catch(e){}S.reader=null;
      if(S.stream){S.stream.getTracks().forEach(function(t){t.stop()});S.stream=null}
      if(S.scan){S.scan=null;renderPos()}
    }
    function scanFound(raw){var code=parseCode(raw);if(!code)return;S.code=code;stopScan();toast('QR terbaca: '+code,true);var i=$('#kpCode');if(i)i.value=code}
    function loadZXing(){
      if(window.ZXing&&window.ZXing.BrowserQRCodeReader)return Promise.resolve();
      return new Promise(function(res,rej){var s=document.createElement('script');s.src='https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js';s.async=true;s.onload=res;s.onerror=function(){rej(new Error('Scanner gagal dimuat.'))};document.head.appendChild(s)});
    }
    async function startScan(){
      keepCode();
      if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('Kamera tidak tersedia di perangkat ini. Ketik kodenya.',false);return}
      S.scan='Meminta izin kamera…';renderPos();
      try{
        S.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        S.scan='Arahkan kamera ke QR redeem.';renderPos();
        var v=document.getElementById('kpVideo');
        if('BarcodeDetector' in window){var det=new window.BarcodeDetector({formats:['qr_code']});S.timer=setInterval(function(){var vv=document.getElementById('kpVideo');if(!vv)return;det.detect(vv).then(function(z){if(z&&z[0]&&z[0].rawValue)scanFound(z[0].rawValue)}).catch(function(){})},350);return}
        await loadZXing();
        if(window.ZXing&&window.ZXing.BrowserQRCodeReader&&v){S.reader=new window.ZXing.BrowserQRCodeReader();S.reader.decodeFromStream(S.stream,v,function(r){if(r&&r.text)scanFound(r.text)});return}
        S.scan='Scanner otomatis tidak didukung. Ketik kodenya.';renderPos();
      }catch(e){stopScan();toast('Kamera tidak dapat dibuka. Izinkan kamera atau ketik kodenya.',false)}
    }

    /* ================= Transaksi ================= */
    var T={mode:'mine',scope:'all',status:'all',q:'',rows:null,sum:{},perm:{},err:null,loading:false,sel:null,selKey:null,selErr:null,selLoading:false,inv:null,pend:null};
    var troot=function(){return document.getElementById('kpTxRoot')};
    var tx=function(a,p){return call('transaction-center-api',a,p)};
    function txCat(s){if(s==='approved'||s==='paid')return 'completed';if(s==='rejected')return 'rejected';if(s==='cancelled'||s==='expired')return 'cancelled';return 'processing'}
    function txBadge(s){var c=txCat(s);if(c==='completed')return badge('success','Selesai');if(c==='rejected')return badge('danger','Ditolak');if(c==='cancelled')return badge('neutral','Dibatalkan');return badge('warning',s==='awaiting_redeem'?'Menunggu redeem':s==='pending_review'?'Menunggu review':'Diproses')}
    function txFiltered(){var q=T.q.trim().toLowerCase();return (T.rows||[]).filter(function(r){return (T.status==='all'||txCat(r.status)===T.status)&&(!q||[r.transaction_ref,r.receipt_no,r.title,r.subtitle,r.payment_code,r.method,r.status].some(function(v){return String(v||'').toLowerCase().indexOf(q)>=0}))})}
    var EV={created:'Transaksi dibuat',snapshot:'Status awal',status_changed:'Status berubah',proof_submitted:'Bukti dikirim',intellegence_updated:'Analisis intellegence.7mit',reviewed:'Ditinjau petugas'};
    function txDetail(){
      if(T.selLoading)return card({body:loading('Memuat detail…')});
      if(T.selErr)return alertBox('danger','Detail gagal dimuat.',T.selErr);
      var t=T.sel;if(!t)return card({eyebrow:'Detail',title:'Pilih transaksi',body:empty('Belum ada yang dipilih','Pilih satu transaksi untuk melihat bukti, receipt, dan riwayatnya.')});
      var done=t.status==='approved'||t.status==='paid',rk=t.risk||{},lv=String(rk.level||'unknown').toLowerCase(),dec=String(rk.decision||'review').toLowerCase();
      var info=[['ID transaksi',t.transaction_ref||'—'],['Receipt',t.receipt_no||'Belum tersedia'],['Dibuat',dt(t.created_at)],['Selesai',t.completed_at?dt(t.completed_at):'—'],['Pembayar',t.display_name||'—'],['Metode',methodName(t.method)],['Kode pembayaran',t.payment_code||'—'],['Diproses oleh',t.reviewed_by_name||'—']];
      if(t.cycle_no)info.splice(2,0,['Periode','P'+t.cycle_no+(t.period_start?' · '+dday(t.period_start)+' – '+dday(t.period_end):'')+(t.is_arrear?' (tunggakan)':'')]);
      if(t.plan)info.push(['Plan',String(t.plan).toUpperCase()+' · '+(t.billing_cycle||'')]);
      if(t.activated_until)info.push(['Plan aktif sampai',dt(t.activated_until)]);
      var aiNote=(t.intellegence_result&&(t.intellegence_result.reason||t.intellegence_result.raw_text))||'';
      var riskKind=lv==='low'?'success':lv==='high'||lv==='critical'?'danger':'';
      var tl=(t.timeline||[]).map(function(e){return '<li><b>'+esc(EV[e.event_type]||e.event_type||'Aktivitas')+'</b><span>'+esc(dt(e.created_at))+(e.actor_name?' · '+esc(e.actor_name):'')+(e.new_status&&e.old_status!==e.new_status?' · '+esc(e.old_status||'—')+' → '+esc(e.new_status):'')+'</span></li>'}).join('');
      return card({eyebrow:t.transaction_ref||'Transaksi',title:t.title||'Transaksi',badge:txBadge(t.status),sub:(t.scope==='dues'?'Iuran kelas':'Pricing')+' · '+methodName(t.method),
        body:'<div class="s2-section"><div class="s2-figure">'+esc(money(t.amount))+'</div>'+
          '<dl class="kp-dl">'+info.map(function(i){return '<div><dt>'+esc(i[0])+'</dt><dd>'+esc(i[1])+'</dd></div>'}).join('')+'</dl>'+
          (t.proof_url||t.risk?alertBox(riskKind,'intellegence.7mit: '+(dec==='approve'?'rekomendasi setujui':dec==='reject'?'rekomendasi tolak':'review manual')+' · skor risiko '+Number(rk.score||0)+'/100',aiNote||'Rekomendasi saja; keputusan akhir oleh petugas POS.'):'')+
          (t.status_reason||t.review_note?alertBox('','Catatan',t.review_note||t.status_reason):'')+
          '<div><div class="m7-label" style="margin-bottom:6px">Riwayat transaksi</div>'+(tl?'<ol class="kp-timeline">'+tl+'</ol>':'<p class="m7-card-meta">Belum ada riwayat.</p>')+'</div></div>',
        foot:'<button type="button" class="m7-btn m7-btn-sm" data-kp-copyid="'+esc(t.transaction_ref||'')+'">Salin ID</button>'+(t.proof_url?'<a class="m7-btn m7-btn-sm" href="'+esc(t.proof_url)+'" target="_blank" rel="noopener">Lihat bukti</a>':'')+(done&&t.receipt_no?'<button type="button" class="m7-btn m7-btn-sm" data-kp-link="'+esc(t.receipt_no)+'">Salin link invoice</button>':'')+(done?'<button type="button" class="m7-btn m7-btn-sm m7-btn-primary" data-kp-invopen>Lihat invoice</button>':'')});
    }
    // Invoice di dalam halaman (design.7mit). Cetak / simpan PDF lewat dialog cetak browser.
    function invoiceView(){
      var t=T.inv,done=t.status==='approved'||t.status==='paid',no=t.receipt_no||t.transaction_ref||'—';
      var desc=t.scope==='dues'?(t.title||'Iuran Kelas')+(t.period_start?' · '+dday(t.period_start)+' – '+dday(t.period_end):''):(t.title||'Pricing')+(t.billing_cycle?' · '+t.billing_cycle:'');
      var note=t.scope==='dues'?(t.is_arrear?'Pembayaran tunggakan iuran kelas 7 MIT.':'Iuran kelas 7 MIT, periode 2 mingguan.'):(t.activated_until?'Plan aktif sampai '+dt(t.activated_until)+'.':'Pembelian plan OneClass.7MIT.');
      var rows=[['No. invoice',no],['ID transaksi',t.transaction_ref||'—'],['Tanggal dibuat',dt(t.created_at)],['Tanggal lunas',t.completed_at?dt(t.completed_at):'—'],['Metode',methodName(t.method)],['Kode pembayaran',t.payment_code||'—'],['Diproses oleh',t.reviewed_by_name||'—']];
      var pub=t.receipt_no?location.origin+'/invoice/'+encodeURIComponent(t.receipt_no):'';
      return '<div class="m7-card kp-invoice" id="kpInvoice"><div class="m7-card-body"><div class="s2-section">'+
        '<div class="kp-inv-top"><div><div class="m7-card-eyebrow">OneClass.7MIT · Kelas 7 MIT</div><h3 class="kp-inv-title">Invoice</h3><div class="m7-card-meta">'+esc(no)+'</div></div>'+
          '<div class="kp-inv-stamp'+(done?' is-paid':'')+'">'+(done?'LUNAS':esc(txCat(t.status)==='cancelled'?'DIBATALKAN':txCat(t.status)==='rejected'?'DITOLAK':'BELUM LUNAS'))+'</div></div>'+
        '<div class="kp-inv-cols"><div><div class="m7-label">Ditagihkan kepada</div><p class="kp-inv-who"><b>'+esc(t.display_name||'—')+'</b>'+(t.payer_username?'<br>'+esc(t.payer_username):'')+(t.payer_role?'<br>'+esc(t.payer_role):'')+'</p></div>'+
          '<dl class="kp-dl">'+rows.map(function(i){return '<div><dt>'+esc(i[0])+'</dt><dd>'+esc(i[1])+'</dd></div>'}).join('')+'</dl></div>'+
        table('Rincian invoice',[{t:'Deskripsi'},{t:'Jumlah',num:true}],['<tr><td><b>'+esc(desc)+'</b><div class="m7-card-meta">'+esc(note)+'</div></td><td class="m7-num">'+esc(money(t.amount))+'</td></tr>','<tr class="kp-inv-total"><td><b>Total dibayar</b></td><td class="m7-num"><b>'+esc(money(done?t.amount:0))+'</b></td></tr>'])+
        (done?alertBox('success','Pembayaran diterima dan tercatat.',t.scope==='dues'?'Sudah masuk Catatan Keuangan Kelas 7 MIT.':'Plan aktif sesuai paket yang dibeli.'):alertBox('warning','Transaksi ini belum lunas.','Invoice resmi tersedia setelah pembayaran dikonfirmasi.'))+
        (pub?'<p class="m7-card-meta kp-inv-foot">Cek keaslian invoice ini di '+esc(pub)+'</p>':'')+
      '</div></div><div class="m7-card-foot kp-noprint"><button type="button" class="m7-btn" data-kp-invclose>Kembali</button>'+
        (pub?'<button type="button" class="m7-btn" data-kp-link="'+esc(t.receipt_no)+'">Salin link</button><a class="m7-btn" href="'+esc(pub)+'" target="_blank" rel="noopener">Buka halaman invoice</a>':'')+
        '<button type="button" class="m7-btn m7-btn-primary" data-kp-invprint>Cetak / simpan PDF</button></div></div>';
    }
    function renderTx(){
      var el=troot();if(!el)return;
      if(T.inv){
        el.innerHTML='<div class="s2-section">'+head([['Transaksi','txCenter'],['Invoice']],'Invoice','Bukti pembayaran resmi. Bisa dicetak atau disimpan sebagai PDF.','data-kp-invclose',false).replace('>Muat ulang<','>Kembali<')+invoiceView()+'</div>';
        icons();return;
      }
      var body;
      if(!T.rows){body=T.err?alertBox('danger','Transaksi gagal dimuat.',T.err+' Tekan Muat ulang.'):card({body:loading('Memuat transaksi…')})}
      else{
        var s=T.sum||{},rows=txFiltered(),pos=!!(T.perm.dues_pos||T.perm.pricing_pos);
        var tr=rows.map(function(r){var key=r.scope+':'+r.id,on=T.selKey===key;
          return '<tr'+(on?' class="kp-sel" aria-selected="true"':'')+'><td><b>'+esc(r.title)+'</b> · '+esc(methodName(r.method))+'<div class="m7-card-meta">'+esc(r.transaction_ref||'ID diproses')+' · '+esc(dt(r.created_at))+(T.mode==='pos'&&r.display_name?' · '+esc(r.display_name):'')+'</div><button type="button" class="m7-btn m7-btn-sm'+(on?' m7-btn-primary':'')+'" style="margin-top:6px" data-kp-detail="'+esc(r.id)+'" data-kp-scope="'+esc(r.scope)+'">Detail</button>'+(txCat(r.status)==='completed'?' <button type="button" class="m7-btn m7-btn-sm" style="margin-top:6px" data-kp-inv="'+esc(r.id)+'" data-kp-scope="'+esc(r.scope)+'">Invoice</button>':'')+'</td><td class="m7-num">'+esc(money(r.amount))+'<div style="margin-top:4px">'+txBadge(r.status)+'</div></td></tr>'});
        body=(pos?'<div class="m7-tabs" role="tablist" aria-label="Tampilan transaksi">'+[['mine','Milik saya'],['pos','Monitor POS']].map(function(m){return '<button type="button" class="m7-tab" role="tab" aria-selected="'+(T.mode===m[0])+'" data-kp-txmode="'+m[0]+'">'+m[1]+'</button>'}).join('')+'</div>':'')+
          '<div class="s2-stats">'+stat('Total transaksi',String(s.total||0),'Iuran + Pricing',true)+stat('Diproses',String(s.pending||0),'Menunggu bayar / review')+stat('Selesai',String(s.completed||0),money(s.total_completed_amount||0)+' tercatat')+stat('Perlu perhatian',String(s.high_risk||0),'Risiko tinggi / sinyal tolak')+'</div>'+
          '<div class="kp-tx-grid">'+card({eyebrow:T.mode==='pos'?'Monitor POS':'Milik saya',title:'Daftar transaksi',
            body:'<div class="s2-section"><div class="m7-tabs" role="tablist" aria-label="Jenis transaksi">'+[['all','Semua'],['dues','Iuran'],['pricing','Pricing']].map(function(x){return '<button type="button" class="m7-tab" role="tab" aria-selected="'+(T.scope===x[0])+'" data-kp-txscope="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>'+
              '<div class="kp-toolbar"><label class="m7-search">'+U.searchIco+'<input class="m7-input" type="search" id="kpTxQ" autocomplete="off" placeholder="Cari ID, kode, receipt" aria-label="Cari transaksi" value="'+esc(T.q)+'"></label>'+
              '<select class="m7-select" id="kpTxStatus" aria-label="Filter status">'+[['all','Semua status'],['processing','Diproses'],['completed','Selesai'],['rejected','Ditolak'],['cancelled','Dibatalkan']].map(function(o){return '<option value="'+o[0]+'"'+(T.status===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div>'+
              (tr.length?table('Daftar transaksi',[{t:'Transaksi'},{t:'Nominal & status',num:true}],tr):empty('Tidak ada transaksi','Tidak ada transaksi yang sesuai filter.'))+'</div>',
            foot:'<span class="m7-card-meta">'+rows.length+' dari '+(T.rows||[]).length+' transaksi</span>'})+
          '<div id="kpTxDetail">'+txDetail()+'</div></div>';
      }
      el.innerHTML='<div class="s2-section">'+head([['Transaksi']],'Transaksi','Bukti dan riwayat transaksimu: iuran, pricing, receipt, dan invoice.','data-kp-txreload',T.loading)+body+'</div>';
      icons();
    }
    async function loadTx(){
      if(T.loading)return;T.loading=true;
      try{
        var r=await Promise.all([tx('summary',{mode:T.mode}),tx('list',{mode:T.mode,scope:T.scope,status:'all',limit:100})]);
        T.sum=r[0].summary||{};T.perm=r[0].permissions||r[1].permissions||{};T.rows=r[1].rows||[];T.err=null;
        if(T.mode==='pos'&&!(T.perm.dues_pos||T.perm.pricing_pos)){T.mode='mine'}
      }catch(e){T.err=e.message}
      T.loading=false;
    }
    async function openTx(){
      if(window.K7Pay.txMode&&window.K7Pay.txMode!==T.mode){T.mode=window.K7Pay.txMode;T.rows=null;T.sel=null;T.selKey=null}
      window.K7Pay.txMode=null;
      var pend=T.pend;T.pend=null;T.inv=null;
      renderTx();await loadTx();renderTx();
      if(pend){await detailTx(pend.scope,pend.id);if(pend.invoice&&T.sel)openInvoice()}
    }
    function openInvoice(){if(!T.sel)return;T.inv=T.sel;renderTx();var r=troot();if(r)r.scrollIntoView({block:'start'})}
    // Buka Transaksi langsung ke satu transaksi (dipakai setelah pembayaran berhasil).
    function showTx(scope,id,invoice){T.pend={scope:scope||'dues',id:id,invoice:!!invoice};T.mode='mine';if(window.k7ShowPage)window.k7ShowPage('txCenter');else openTx()}
    async function detailTx(scope,id){
      T.selKey=scope+':'+id;T.selLoading=true;T.selErr=null;renderTx();
      var dEl=document.getElementById('kpTxDetail');if(dEl&&window.innerWidth<900)dEl.scrollIntoView({behavior:'smooth',block:'start'});
      try{var d=await tx('detail',{scope:scope,id:id});T.sel=d.transaction}catch(e){T.selErr=e.message;T.sel=null}
      T.selLoading=false;renderTx();
    }
    function printInvoice(){
      var done=function(){document.body.classList.remove('kp-printing');window.removeEventListener('afterprint',done)};
      document.body.classList.add('kp-printing');window.addEventListener('afterprint',done);
      try{window.print()}catch(e){done()}
      setTimeout(done,60000);
    }

    /* ================= Navigasi & event ================= */
    var PAGES={duesPay:openPay,duesPos:openPos,txCenter:openTx};
    function show(id){
      if(id!=='duesPos')stopScan();
      var f=PAGES[id];if(f)f();
    }
    window.K7Pay={show:show,showTx:showTx,txMode:window.K7Pay&&window.K7Pay.txMode||null,_watch:watchPay,_state:{P:P,S:S,T:T}};

    document.addEventListener('click',function(e){
      var t=e.target&&e.target.closest?e.target:null;if(!t)return;
      var b=t.closest('[data-kp-reload],[data-kp-start],[data-kp-back],[data-kp-create],[data-kp-done],[data-kp-resume],[data-kp-copycode],[data-kp-submit],[data-kp-amt],[data-kp-posreload],[data-kp-qf],[data-kp-rf],[data-kp-usecode],[data-kp-redeem],[data-kp-approve],[data-kp-reject],[data-kp-scan],[data-kp-stopscan],[data-kp-copyunpaid],[data-kp-txreload],[data-kp-txmode],[data-kp-txscope],[data-kp-detail],[data-kp-copyid],[data-kp-link],[data-kp-invopen],[data-kp-inv],[data-kp-invclose],[data-kp-invprint],[data-kp-showtx]');
      if(!b||b.disabled)return;var d=b.dataset;
      // Bayar Iuran
      if('kpReload' in d){openPay();return}
      if('kpStart' in d){P.step=2;P.msg=null;P.amount='';renderPay();return}
      if('kpBack' in d){keepAmt();P.step=1;P.msg=null;renderPay();return}
      if('kpCreate' in d){createPay();return}
      if('kpDone' in d){P.step=1;P.result=null;P.file=null;P.msg=null;P.amount='';renderPay();loadPay().then(renderPay);return}
      if('kpResume' in d){resumePay();return}
      if('kpCopycode' in d){var c=(P.result&&P.result.payment&&P.result.payment.cash_code)||'';copy(c).then(function(ok){toast(ok?'Kode '+c+' disalin.':'Gagal menyalin. Catat kodenya manual.',ok)});return}
      if('kpSubmit' in d){submitPay();return}
      if('kpAmt' in d){var i=$('#kpAmount');if(i){i.value=fmtInput(num(d.kpAmt));P.amount=String(num(d.kpAmt));clearAmtErr(i)}return}
      // POS
      if('kpPosreload' in d){keepCode();openPos();return}
      if('kpQf' in d){keepCode();S.filter=d.kpQf;renderPos();return}
      if('kpRf' in d){keepCode();S.rf=d.kpRf;renderPos();return}
      if('kpUsecode' in d){S.code=d.kpUsecode;var ci=$('#kpCode');if(ci){ci.value=S.code;ci.focus();ci.scrollIntoView({behavior:'smooth',block:'center'})}return}
      if('kpRedeem' in d){redeemPos();return}
      if('kpApprove' in d){reviewPos(d.kpApprove,true);return}
      if('kpReject' in d){reviewPos(d.kpReject,false);return}
      if('kpScan' in d){startScan();return}
      if('kpStopscan' in d){stopScan();return}
      if('kpCopyunpaid' in d){
        var names=((S.ros&&S.ros.students)||[]).filter(function(x){return x.status==='unpaid'||x.status==='partial'}).map(function(x){return x.name}).sort(function(a,b){return a.localeCompare(b,'id')});
        if(!names.length){toast('Semua siswa sudah membayar.',true);return}
        var text='_*Belum lunas iuran periode '+((S.ros.cycle||{}).cycle_no||'')+' ('+names.length+' siswa):*_\n'+names.map(function(n,i){return (i+1)+'. '+n}).join('\n')+'\n\n*Bayar di siswa.7mit.org (Keuangan Kelas → Bayar Iuran)*';
        copy(text).then(function(ok){toast(ok?names.length+' nama disalin.':'Salin gagal. Pilih dan salin manual.',ok)});return}
      // Transaksi
      if('kpTxreload' in d){loadTx().then(renderTx);renderTx();return}
      if('kpTxmode' in d){T.mode=d.kpTxmode;T.rows=null;T.sel=null;T.selKey=null;renderTx();loadTx().then(renderTx);return}
      if('kpTxscope' in d){T.scope=d.kpTxscope;T.rows=null;T.sel=null;T.selKey=null;renderTx();loadTx().then(renderTx);return}
      if('kpDetail' in d){detailTx(d.kpScope,d.kpDetail);return}
      if('kpCopyid' in d){copy(d.kpCopyid).then(function(ok){toast(ok?'ID transaksi disalin.':'Gagal menyalin.',ok)});return}
      if('kpLink' in d){var u=location.origin+'/invoice/'+encodeURIComponent(d.kpLink);copy(u).then(function(ok){toast(ok?'Link invoice disalin.':u,ok)});return}
      if('kpInvopen' in d){openInvoice();return}
      if('kpInv' in d){detailTx(d.kpScope,d.kpInv).then(openInvoice);return}
      if('kpInvclose' in d){T.inv=null;renderTx();return}
      if('kpInvprint' in d){printInvoice();return}
      if('kpShowtx' in d){showTx(d.kpScope||'dues',d.kpShowtx,false);return}
    });
    function keepAmt(){var i=$('#kpAmount');if(i)P.amount=String(num(i.value)||'')}
    function clearAmtErr(i){if(!P.msg)return;P.msg=null;var fl=i.closest('.m7-field');if(fl)fl.classList.remove('is-error');i.removeAttribute('aria-invalid');var h=$('#kpAmountHelp');if(h)h.textContent='Minimal Rp1.000, maksimal '+money(pCtx().remaining)+'.'}
    document.addEventListener('input',function(e){
      var t=e.target;if(!t)return;
      if(t.id==='kpAmount'){var n=num(t.value);t.value=fmtInput(n);P.amount=String(n||'');clearAmtErr(t)}
      if(t.id==='kpRosterQ'){S.rq=t.value;keepCode();var pos=t.selectionStart;renderPos();var q=$('#kpRosterQ');if(q){q.focus();try{q.setSelectionRange(pos,pos)}catch(x){}}}
      if(t.id==='kpTxQ'){T.q=t.value;var p2=t.selectionStart;renderTx();var q2=$('#kpTxQ');if(q2){q2.focus();try{q2.setSelectionRange(p2,p2)}catch(x){}}}
      if(t.id==='kpCode')S.code=t.value;
    });
    document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='kpCode'){e.preventDefault();redeemPos()}});
    document.addEventListener('change',function(e){
      var t=e.target;if(!t)return;
      if(t.name==='kpMethod'){keepAmt();P.method=t.value;renderPay();return}
      if(t.id==='kpTxStatus'){T.status=t.value;renderTx();return}
      if(t.id==='kpProofFile'){
        var f=t.files&&t.files[0];P.msg=null;
        if(f&&(['image/jpeg','image/png','image/webp','application/pdf'].indexOf(f.type)<0||f.size>8388608)){P.file=null;P.msg='Bukti harus JPG, PNG, WEBP, atau PDF maksimal 8 MB. Pilih file lain.'}
        else P.file=f||null;
        renderPay();
      }
    });

    // Sinkronisasi otomatis: revisi iuran (tabel class_dues_live_revision) dicek tiap 5 detik saat halaman Bayar Iuran / POS terbuka.
    var lastRev=null,revBusy=false;
    async function readRev(){
      var base=String(window.SUPABASE_URL||(window.ONECLASS_CONFIG&&window.ONECLASS_CONFIG.supabaseUrl)||'https://lajzrempjyoqkubkumhb.supabase.co').replace(/\/$/,''),anon=window.SUPABASE_ANON_KEY||(window.ONECLASS_CONFIG&&window.ONECLASS_CONFIG.anonKey)||'';
      var r=await fetch(base+'/rest/v1/class_dues_live_revision?id=eq.1&select=revision',{headers:{apikey:anon,Authorization:anon?'Bearer '+anon:''},cache:'no-store'});
      if(!r.ok)throw new Error('rev '+r.status);var rows=await r.json();var row=Array.isArray(rows)?rows[0]:rows;return Number(row&&row.revision);
    }
    setInterval(async function(){
      if(document.hidden||revBusy)return;
      var pay=isActive('duesPay'),pos=isActive('duesPos');if(!pay&&!pos)return;
      revBusy=true;
      try{
        var rev=await readRev();
        if(Number.isFinite(rev)&&lastRev!==null&&rev!==lastRev){
          if(pos&&!S.busy&&!S.scan){keepCode();await loadPos();var a=document.activeElement;if(!(a&&(a.id==='kpRosterQ'||a.id==='kpCode')))renderPos()}
          if(pay){if(P.step===3)await watchPay();else if(P.step===1){await loadPay();renderPay()}}
        }
        if(Number.isFinite(rev))lastRev=rev;
      }catch(e){}
      revBusy=false;
    },5000);
    // Cadangan kalau revisi tidak terbaca: cek status tiap 15 detik, transaksi tiap 30 detik.
    setInterval(function(){if(!document.hidden&&isActive('duesPay'))watchPay()},15000);
    setInterval(function(){if(!document.hidden&&isActive('txCenter')&&T.rows&&!T.loading){var a=document.activeElement;loadTx().then(function(){if(!(a&&a.id==='kpTxQ'&&document.activeElement===a))renderTx()})}},30000);

    var st=document.createElement('style');
    st.textContent=[
      '#kpPayRoot,#kpPosRoot,#kpTxRoot{min-width:0}',
      '#kpPayRoot{max-width:920px}',
      '#kpTxRoot .kp-tx-grid .m7-table{min-width:0;width:100%}#kpTxRoot .kp-tx-grid .m7-table td:last-child{white-space:nowrap}',
      '#kpPayRoot .oc-rv,#kpPosRoot .oc-rv,#kpTxRoot .oc-rv{opacity:1!important;transform:none!important;animation:none!important}',
      '.k7ds .kp-invoice{max-width:820px}',
      '.k7ds .kp-inv-top{display:flex;justify-content:space-between;align-items:flex-start;gap:var(--space-3);flex-wrap:wrap}',
      '.k7ds .kp-inv-title{font:600 28px/1.1 var(--font-serif,Georgia,serif);margin:4px 0}',
      '.k7ds .kp-inv-stamp{border:2px solid var(--line-strong,var(--line));color:var(--ink-muted);border-radius:var(--radius-md);padding:6px 14px;font:700 14px/1 var(--font-sans);letter-spacing:.12em}',
      '.k7ds .kp-inv-stamp.is-paid{border-color:var(--success,#1f7a4d);color:var(--success,#1f7a4d)}',
      '.k7ds .kp-inv-cols{display:grid;gap:var(--space-4);grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)}',
      '.k7ds .kp-inv-who{margin:6px 0 0;line-height:1.5;color:var(--ink-muted)}.k7ds .kp-inv-who b,.k7ds .kp-inv-title{color:var(--ink)}.k7ds .kp-invoice a.m7-btn{text-decoration:none}',
      '.k7ds .kp-inv-total td{background:var(--surface-raised)}',
      '.k7ds .kp-inv-foot{word-break:break-all}',
      '@media (max-width:640px){.k7ds .kp-inv-cols{grid-template-columns:1fr}}',
      '@media print{body.kp-printing *{visibility:hidden!important}body.kp-printing #kpInvoice,body.kp-printing #kpInvoice *{visibility:visible!important}body.kp-printing #kpInvoice{position:absolute;left:0;top:0;width:100%;max-width:none;border:0;box-shadow:none;background:#fff;color:#000}body.kp-printing .kp-noprint{display:none!important}}',
      '.k7ds .kp-codebox{display:flex;align-items:center;gap:var(--space-4);flex-wrap:wrap}',
      '.k7ds .kp-qr{width:160px;height:160px;border-radius:var(--radius-md);border:1px solid var(--line);background:#fff;padding:6px}',
      '.k7ds .kp-pos-grid{display:grid;gap:var(--space-4);grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);align-items:start}',
      '.k7ds .kp-tx-grid{display:grid;gap:var(--space-4);grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:start}',
      '.k7ds .kp-tx-grid #kpTxDetail{position:sticky;top:16px}',
      '@media(max-width:980px){.k7ds .kp-pos-grid,.k7ds .kp-tx-grid{grid-template-columns:1fr}.k7ds .kp-tx-grid #kpTxDetail{position:static}}',
      '.k7ds .kp-toolbar{display:flex;flex-wrap:wrap;gap:var(--space-2)}',
      '.k7ds .kp-toolbar .m7-search{flex:1 1 220px}',
      '.k7ds .kp-toolbar .m7-select{flex:0 1 180px}',
      '.k7ds .kp-scan video{width:100%;max-height:300px;border-radius:var(--radius-md);background:#000;object-fit:cover}',
      '.k7ds .kp-dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:var(--space-3);margin:0}',
      '.k7ds .kp-dl div{min-width:0}',
      '.k7ds .kp-dl dt{font-size:12px;color:var(--ink-muted)}',
      '.k7ds .kp-dl dd{margin:2px 0 0;font-weight:600;color:var(--ink);overflow-wrap:anywhere}',
      '.k7ds .kp-timeline{list-style:none;margin:0;padding:0 0 0 var(--space-4);border-left:2px solid var(--line);display:grid;gap:var(--space-3)}',
      '.k7ds .kp-timeline li{position:relative;display:grid;gap:2px}',
      '.k7ds .kp-timeline li::before{content:"";position:absolute;left:calc(-1 * var(--space-4) - 6px);top:4px;width:10px;height:10px;border-radius:50%;background:var(--maroon)}',
      '.k7ds .kp-timeline b{color:var(--ink);font-size:14px}',
      '.k7ds .kp-timeline span{color:var(--ink-muted);font-size:12px}',
      '.k7ds tr.kp-sel td{background:var(--maroon-soft)}'
    ].join('\n');
    document.head.appendChild(st);

    var cur=document.querySelector('.page.active');if(cur&&PAGES[cur.id])show(cur.id);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
