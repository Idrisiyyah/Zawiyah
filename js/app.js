const CFG=window.IDC_CONFIG||{};
const LOGO='logo.webp';
/* ============ util ============ */
const Q=(s,r=document)=>r.querySelector(s), QA=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=n=>Number(n||0).toLocaleString('id-ID');
const ROLE={SUPER_ADMIN:'Super Admin',ADMIN_PUSAT:'Admin Pusat',ADMIN_ZAWIYAH:'Admin Zawiyah',VIEWER:'Pelihat'};
let boot=null, busyN=0, timers={};
const can=p=>!!(boot&&boot.perms[p]);
const deb=(k,fn,ms=350)=>{clearTimeout(timers[k]);timers[k]=setTimeout(fn,ms)};
function busy(d){busyN=Math.max(0,busyN+d);const b=Q('#bar');if(busyN){b.style.opacity=1;b.style.width='70%'}else{b.style.width='100%';setTimeout(()=>{b.style.opacity=0;b.style.width='0'},250)}}
function cleanErr(e){let m=(e&&e.message)||String(e);return m.replace(/^(Error: )+/,'').replace(/^Exception: /,'')}
let SESSION='';try{SESSION=sessionStorage.getItem('idc_s')||''}catch(e){}
function setSession(s){SESSION=s||'';try{s?sessionStorage.setItem('idc_s',s):sessionStorage.removeItem('idc_s')}catch(e){}}
async function rpc(body){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),45000);
  let r;
  try{r=await fetch(CFG.API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),signal:ctl.signal,redirect:'follow',credentials:'omit'})}
  catch(e){throw new Error(e.name==='AbortError'?'Server tidak merespons. Periksa koneksi lalu coba lagi.':'Tidak dapat terhubung ke server. Periksa koneksi internet.')}
  finally{clearTimeout(t)}
  let j;try{j=await r.json()}catch(e){throw new Error('Jawaban server tidak dapat dibaca. Coba lagi.')}
  if(!j.ok){const e=new Error(j.error||'Terjadi kesalahan.');e.code=j.code;throw e}
  return j.data;
}
async function api(fn,...a){
  busy(1);
  try{return await rpc({action:'call',fn:fn,args:a,session:SESSION})}
  catch(e){if(e.code==='SESSION'){setSession('');boot=null;showLogin(e.message)}throw e}
  finally{busy(-1)}
}
function toast(m,err){const d=document.createElement('div');d.textContent=m;if(err)d.className='e';Q('#toast').appendChild(d);setTimeout(()=>d.remove(),err?7000:3800)}
const skel=(n=5)=>'<div class="skel">'+'<i style="width:90%"></i>'.repeat(n)+'</div>';
const pill=(t,c)=>`<span class="pill ${c||''}">${esc(t)}</span>`;
const stPill=s=>pill(s,{AKTIF:'ok',NONAKTIF:'no',TERVERIFIKASI:'ok',DITOLAK:'no',DALAM_PEMERIKSAAN:'wa',BELUM_DIVERIFIKASI:'',DIAJUKAN:'wa',DISETUJUI:'in',SELESAI:'ok',DIBATALKAN:'',GAGAL:'no',MENUNGGU:'wa'}[s]);
const vLabel=s=>({BELUM_DIVERIFIKASI:'Belum diverifikasi',DALAM_PEMERIKSAAN:'Dalam pemeriksaan',TERVERIFIKASI:'Terverifikasi',DITOLAK:'Ditolak'}[s]||s||'-');
const vPill=s=>pill(vLabel(s),{TERVERIFIKASI:'ok',DITOLAK:'no',DALAM_PEMERIKSAAN:'wa'}[s]);
const bar=p=>`<span class="prog"><i style="width:${p}%;background:${p<60?'var(--red)':p<100?'var(--gold)':'var(--green)'}"></i></span>${p}%`;
const zName=id=>(boot.zawiyah.find(z=>z.id===id)||{}).nama||id||'-';
const myZaw=()=>boot.zawiyah.filter(z=>z.status==='AKTIF'&&(boot.scope.all||boot.scope.ids.includes(z.id)));
const opts=(arr,sel,ph)=>(ph!=null?`<option value="">${esc(ph)}</option>`:'')+arr.map(o=>{const v=Array.isArray(o)?o[0]:o.kode??o.id??o,l=Array.isArray(o)?o[1]:o.label??o.nama??o;return `<option value="${esc(v)}"${String(v)===String(sel)?' selected':''}>${esc(l)}</option>`}).join('');
function refSel(cat,val){const l=(boot.referensi[cat]||[]).slice();if(val&&!l.some(x=>x.kode.toLowerCase()===String(val).toLowerCase()))l.unshift({kode:val,label:val+' (data lama)'});else if(val){const m=l.find(x=>x.kode.toLowerCase()===String(val).toLowerCase());if(m)val=m.kode}return opts(l,val,'— pilih —')}
const fld=(l,id,h,f)=>`<div class="fl${f?' f':''}"><label for="${id}">${l}</label>${h}</div>`;
const val=id=>{const e=Q('#'+id);return e?e.value.trim():''};
const today=()=>boot.today;

/* ============ modal ============ */
/* ============ riwayat & lapisan (menu samping / dialog) ============
   Setiap lapisan yang terbuka mendapat satu entri riwayat, sehingga tombol Kembali menutup lapisan itu
   (bukan keluar dari aplikasi). Pindah halaman memakai pushState agar Kembali mengembalikan ke menu sebelumnya. */
const OV=[];let _ovCount=0,_skip=0,_pop=null,_popRes=null;
function ovOpen(o){OV.push(o);history.pushState({ov:1},'');_ovCount++}
function ovClosed(o){const i=OV.indexOf(o);if(i>=0)OV.splice(i,1);ovSync()}
function ovSync(){
  if(_pop)return;
  const diff=_ovCount-OV.length;
  if(diff>0){_ovCount-=diff;_skip++;_pop=new Promise(r=>{_popRes=r});history.go(-diff);
    setTimeout(()=>{if(_pop&&_skip>0){_skip--;const r=_popRes;_pop=null;r&&r();ovSync()}},800)}
}
window.addEventListener('popstate',()=>{
  if(_skip>0){_skip--;const r=_popRes;_pop=null;r&&r();ovSync();return}
  if(OV.length){const o=OV.pop();_ovCount=Math.max(0,_ovCount-1);o.back();return}
  const p=location.hash.slice(1);if(p&&p!==cur&&boot)(MODE==='S'?goS:go)(p,'pop');
});
const sideOv={back(){const s=Q('#side');if(s)s.classList.remove('open');document.body.classList.remove('sideopen')}};
const isSide=()=>{const s=Q('#side');return !!s&&s.classList.contains('open')};
function openSide(){if(isSide())return;Q('#side').classList.add('open');document.body.classList.add('sideopen');ovOpen(sideOv)}
function closeSide(){if(!isSide())return;sideOv.back();ovClosed(sideOv)}
/* ============ FOTO PROFIL ============ */
const FOTO={};   // idJamaah -> {idMedia,url}
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const avatar=(id,nama,size,mid)=>`<span class="av2" style="--s:${size}px" data-act="fotobesar" data-id="${esc(id)}" data-n="${esc(nama)}" data-foto="${esc(id)}" data-mid="${esc(mid||'')}">${esc(initials(nama))}</span>`;
const paint=(el,url)=>{el.style.backgroundImage=`url("${url}")`;el.classList.add('has')};
async function hydrateAvatars(root){
  const els=QA('.av2[data-foto]',root).filter(el=>el.dataset.mid);const need=[];
  els.forEach(el=>{const c=FOTO[el.dataset.foto];if(c&&c.idMedia===el.dataset.mid)paint(el,c.url);else need.push(el.dataset.foto)});
  const ids=[...new Set(need)];
  for(let i=0;i<ids.length;i+=25){
    try{const r=await api('getFotoBanyak',ids.slice(i,i+25));
      Object.keys(r.data).forEach(id=>{FOTO[id]={idMedia:r.data[id].idMedia,url:r.data[id].dataUrl};QA('.av2[data-foto="'+id+'"]',root).forEach(el=>paint(el,FOTO[id].url))})}catch(e){}
  }
}
/** Mengecilkan foto di perangkat sebelum dikirim: sisi terpanjang ≤ 640 px, JPEG, target ≤ 70 KB. */
async function kecilkanFoto(file){
  if(!file||!/^image\//.test(file.type))throw new Error('Pilih file gambar (foto).');
  if(file.size>15*1024*1024)throw new Error('Gambar terlalu besar (maksimal 15 MB).');
  let bmp;
  try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch(e){bmp=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Gambar tidak dapat dibaca.'));i.src=URL.createObjectURL(file)})}
  const w0=bmp.width||bmp.naturalWidth,h0=bmp.height||bmp.naturalHeight;
  if(!w0||!h0)throw new Error('Gambar tidak dapat dibaca.');
  let max=640,q=0.8,url='',bytes=0;
  for(let i=0;i<10;i++){
    const sc=Math.min(1,max/Math.max(w0,h0)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w0*sc));cv.height=Math.max(1,Math.round(h0*sc));
    const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.drawImage(bmp,0,0,cv.width,cv.height);
    url=cv.toDataURL('image/jpeg',q);bytes=Math.floor((url.length-23)*3/4);
    if(bytes<=70*1024)break;
    if(q>0.55)q-=0.1;else max=Math.round(max*0.85);
  }
  if(bytes>140*1024)throw new Error('Foto tidak dapat dikecilkan cukup. Coba foto lain.');
  return {url,bytes};
}
function fotoDialog(id,nama,ada){
  let baru=null;
  modal({title:'Foto · '+nama,sticky:true,body:`<div class="fdlg"><div class="pv" id="fpv">${esc(initials(nama))}</div><div class="hint" id="fst" style="text-align:center;margin-bottom:12px">${ada?'Foto saat ini. Pilih foto baru untuk menggantinya.':'Belum ada foto. Foto wajah harus jelas dan menghadap ke depan agar mudah dicocokkan saat absensi.'}</div>
  <div class="tb" style="justify-content:center"><button class="btn p" type="button" id="bcam">📷 Ambil foto</button><button class="btn" type="button" id="bgal">🖼 Pilih dari galeri</button></div>
  <input type="file" id="ff2" accept="image/*" capture="user" hidden><input type="file" id="ff1" accept="image/*" hidden></div>`,
    init:m=>{
      const pv=Q('#fpv',m.el),st=Q('#fst',m.el);
      if(ada&&FOTO[id])paint(pv,FOTO[id].url);
      const pilih=async f=>{try{st.textContent='Memproses foto…';const r=await kecilkanFoto(f);baru=r;pv.style.backgroundImage=`url("${r.url}")`;pv.classList.add('has');st.innerHTML=`Siap disimpan · <span id="fkb">${Math.round(r.bytes/1024)}</span> KB`;m.clearErr()}catch(e){baru=null;m.err(cleanErr(e));st.textContent=''}};
      Q('#bcam',m.el).onclick=()=>Q('#ff2',m.el).click();Q('#bgal',m.el).onclick=()=>Q('#ff1',m.el).click();
      ['#ff1','#ff2'].forEach(sel=>{Q(sel,m.el).onchange=e=>{const f=e.target.files[0];e.target.value='';f&&pilih(f)}});
    },
    actions:[{label:'Batal',fn:m=>m.close()},
      ...(ada?[{label:'Hapus foto',cls:'d',fn:async m=>{const a=await ask('Hapus foto','Foto akan dihapus (dapat dipulihkan dari tempat sampah Drive sekitar 30 hari).','Hapus',1,'d');if(!a)return;const x=await api('hapusFotoProfil',id,a);delete FOTO[id];toast(x.pesan);stack.slice().forEach(s=>s.close());showProfil(id)}}]:[]),
      {label:'Simpan foto',cls:'p',fn:async m=>{if(!baru)throw new Error('Pilih atau ambil foto terlebih dahulu.');const x=await api('unggahFotoProfil',id,baru.url);delete FOTO[id];toast(x.pesan);stack.slice().forEach(s=>s.close());showProfil(id)}}]});
}

const stack=[];
function modal(o){
  const bd=document.createElement('div');bd.className='mb';
  bd.innerHTML=`<div class="md${o.wide?' w':''}" role="dialog" aria-modal="true"><div class="mh"><h2>${esc(o.title)}</h2><button class="x" aria-label="Tutup">×</button></div><div class="mbd">${o.body}</div><div class="mf"></div></div>`;
  document.body.appendChild(bd);
  const ovo={back(){if(!bd.isConnected)return;bd.remove();const i=stack.indexOf(m);if(i>=0)stack.splice(i,1);o.onClose&&o.onClose()}};
  const m={el:bd,close(){if(!bd.isConnected)return;bd.remove();const i=stack.indexOf(m);if(i>=0)stack.splice(i,1);ovClosed(ovo);o.onClose&&o.onClose()},err(t){let e=Q('.err',bd);if(!e){e=document.createElement('div');e.className='err';Q('.mbd',bd).prepend(e)}e.textContent=t;bd.scrollTop=0},clearErr(){const e=Q('.err',bd);e&&e.remove()},q:s=>Q(s,bd),setBody(h){Q('.mbd',bd).innerHTML=h}};
  const mf=Q('.mf',bd);
  (o.actions||[]).forEach(a=>{const b=document.createElement('button');b.className='btn '+(a.cls||'');b.textContent=a.label;b.onclick=async()=>{m.clearErr();b.disabled=true;try{await a.fn(m,b)}catch(e){m.err(cleanErr(e))}finally{b.disabled=false}};mf.appendChild(b)});
  if(!(o.actions||[]).length)mf.remove();
  Q('.x',bd).onclick=()=>m.close();bd.addEventListener('mousedown',e=>{if(e.target===bd&&!o.sticky)m.close()});
  stack.push(m);ovOpen(ovo);o.init&&o.init(m);hydrateAvatars(bd);return m;
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(stack.length)stack[stack.length-1].close();else closeSide()}});
function ask(title,msg,label,needReason,cls){return new Promise(ok=>{modal({title,body:`<p>${msg}</p>${needReason?'<textarea id="rs" placeholder="Tulis alasan…"></textarea>':''}`,actions:[{label:'Batal',fn:m=>{m.close()}},{label,cls:cls||'p',fn:async m=>{const r=needReason?val('rs'):'ok';if(needReason&&!r)throw new Error('Alasan wajib diisi.');ok(r);m.close()}}],onClose:()=>ok(null)})})}

/* ============ pemilih jamaah ============ */
function picker(id,{zawiyah,onPick,ph}={}){
  return `<div class="pick" data-pk="${id}"><input id="${id}_q" type="search" autocomplete="off" placeholder="${esc(ph||'Ketik nama / NIJ (min. 2 huruf)…')}"><div class="pr" id="${id}_r" hidden></div><div id="${id}_c"></div></div>`;
}
function bindPicker(id,{zawiyah,onPick}){
  const q=Q('#'+id+'_q'),r=Q('#'+id+'_r');
  q.addEventListener('input',()=>deb('pk'+id,async()=>{
    if(q.value.trim().length<2){r.hidden=true;return}
    try{const z=typeof zawiyah==='function'?zawiyah():zawiyah;const res=await api('cariJamaahRingkas',q.value.trim(),z||'',true);
      r.innerHTML=res.data.length?res.data.map((x,i)=>`<div data-i="${i}"><b>${esc(x.nama)}</b> <span class="sub">${esc(x.nij)} · ${esc(x.namaZawiyah)}${x.idKeluarga?' · sudah punya keluarga':''}</span></div>`).join(''):'<div class="sub">Tidak ditemukan</div>';r.hidden=false;
      QA('div[data-i]',r).forEach(d=>d.onclick=()=>{const it=res.data[d.dataset.i];r.hidden=true;q.value='';Q('#'+id+'_c').innerHTML=`<span class="chip">${esc(it.nama)} <span class="sub">${esc(it.nij)}</span><button type="button" title="Hapus">×</button></span>`;Q('#'+id+'_c button').onclick=()=>{Q('#'+id+'_c').innerHTML='';onPick(null)};onPick(it)});
    }catch(e){r.innerHTML='<div class="sub">'+esc(e.message)+'</div>';r.hidden=false}
  }));
}

/* ============ paging ============ */
function pager(st,total,pages,key){return `<div class="pg"><span>${N(total)} data · halaman ${st.page} dari ${pages}</span><span><button class="btn s" data-act="pg" data-k="${key}" data-d="-1" ${st.page<=1?'disabled':''}>‹ Sebelumnya</button> <button class="btn s" data-act="pg" data-k="${key}" data-d="1" ${st.page>=pages?'disabled':''}>Berikutnya ›</button></span></div>`}

/* ============ router ============ */
const IC={
dash:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
zaw:'<path d="M3 21h18M5 21V11l7-6 7 6v10M9 21v-6h6v6"/><path d="M12 2v3"/>',
fam:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 7 1 7 5.5"/>',
swap:'<path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/>',
shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
check:'<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
chart:'<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
list:'<path d="M9 5h11M9 12h11M9 19h11"/><circle cx="4.5" cy="5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="19" r="1"/>',
pulse:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
alert:'<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
clip:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 14l2 2 4-4"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
org:'<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'
};
const ico=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]||''}</svg>`;
const NAV=[
 ['dashboard','dash','Dashboard',()=>can('DASHBOARD.LIHAT')],['jamaah','users','Data Jamaah',()=>can('JAMAAH.LIHAT')],['zawiyah','zaw','Zawiyah',()=>can('ZAWIYAH.LIHAT')],['struktur','org','Struktur Zawiyah',()=>can('STRUKTUR.LIHAT')],['keluarga','fam','Keluarga',()=>can('KELUARGA.LIHAT')],
 ['mutasi','swap','Mutasi',()=>can('MUTASI.LIHAT')],['_','ADMINISTRASI'],['verifikasi','shield','Verifikasi Data',()=>can('JAMAAH.VERIFIKASI')],['pengajuan','check','Persetujuan',()=>can('PENGAJUAN_PERUBAHAN.LIHAT')],
 ['laporan','chart','Laporan',()=>can('LAPORAN.LIHAT')],['pengguna','user','Pengguna & Akses',()=>can('USERS.LIHAT')],['akun','key','Akun Pengurus',()=>can('USERS.KELOLA_AKSES')],['audit','list','Jejak Audit',()=>can('AUDIT_LOG.LIHAT')],['sistem','pulse','Kesehatan Sistem',()=>can('USERS.KELOLA_AKSES')]];
const PAGES={};let cur='';
function shell(){
  Q('#app').innerHTML=`<aside class="side" id="side"><button class="sx" data-act="menuclose" aria-label="Tutup menu">×</button><div class="brand"><img class="logo" src="${LOGO}" alt="Logo Pengembangan Zawiyah Tarekat Idrisiyyah"><div><b>Idrisiyyah<br>Data Center</b><small>Pengembangan Zawiyah</small></div></div>
  ${NAV.map(n=>n[0]==='_'?`<div class="nl">${n[1]}</div>`:n[3]()?`<button class="nav" data-act="go" data-p="${n[0]}" id="nav_${n[0]}">${ico(n[1])}<span>${n[2]}</span></button>`:'').join('')}
  <div class="sq"><b>Amanah dalam setiap data</b><span>Data jamaah yang tertata, aman, dan dapat dipertanggungjawabkan.</span><i>Islam for all mankind</i></div>
  <div class="sfoot">Versi ${esc(boot.app.versi)} · Google Sheets</div></aside>
  <div class="scrim" data-act="menuclose"></div>
  <div class="main"><header class="top"><div class="l"><button class="menu" data-act="menu" aria-label="Menu">☰</button>
  ${can('JAMAAH.LIHAT')?`<div class="gs"><svg viewBox="0 0 24 24">${IC.search}</svg><input id="gsq" type="search" placeholder="Cari jamaah (nama / NIJ) lalu Enter…" aria-label="Pencarian jamaah"></div>`:`<b id="crumb"></b>`}</div>
  <div class="me"><div><b>${esc(boot.user.namaUser)}</b><small>${ROLE[boot.user.role]||boot.user.role}${boot.scope.all?'':' · '+esc(boot.scope.ids.map(zName).join(', '))}</small></div><div class="av">${esc(boot.user.namaUser.slice(0,2).toUpperCase())}</div><button class="btn s" data-act="logout" title="Keluar dari aplikasi">Keluar</button></div></header>
  <main class="page" id="page"></main></div>`;
  const g=Q('#gsq');if(g)g.addEventListener('keydown',e=>{if(e.key==='Enter'&&g.value.trim()){Object.assign(S.jamaah,{search:g.value.trim(),status:'',verifikasi:'',zawiyah:'',talqin:'',jk:'',page:1});go('jamaah');g.blur()}});
}
function go(p,mode){
  if(isSide())closeSide();
  if(_pop){_pop.then(()=>go(p,mode));return}
  if(!PAGES[p]){p='dashboard'}
  const n=NAV.find(x=>x[0]===p);if(n&&n[3]&&!n[3]()){p=(NAV.find(x=>x[3]&&x[3]())||[])[0]||'dashboard'}
  cur=p;const h='#'+p;
  if(mode==='replace')history.replaceState({p},'',h);else if(mode!=='pop'&&location.hash!==h)history.pushState({p},'',h);
  QA('.nav').forEach(b=>b.classList.toggle('on',b.id==='nav_'+p));
  const nn=NAV.find(x=>x[0]===p);const cr=Q('#crumb');if(cr)cr.textContent=nn?nn[2]:'';document.title=(nn?nn[2]+' · ':'')+'Idrisiyyah Data Center';
  Q('#page').innerHTML=skel();PAGES[p]().catch(e=>{Q('#page').innerHTML=`<div class="card err">${esc(e.message)}</div>`});scrollTo(0,0);
}

/* ============ ekspor ============ */
function loadJs(u){return new Promise((ok,no)=>{if(document.querySelector(`script[src="${u}"]`))return ok();const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('Gagal memuat pustaka ekspor. Periksa koneksi internet.'));document.head.appendChild(s)})}
const fname=(d,ext)=>`${d.judul.replace(/[^\w]+/g,'_')}_${today()}.${ext}`;
async function exportXlsx(d){await loadJs('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');const ws=XLSX.utils.aoa_to_sheet([[d.judul],[ 'Dibuat '+d.dibuat+' oleh '+d.oleh+(d.filter.length?' · '+d.filter.join(' · '):'')],[],d.kolom,...d.baris]);ws['!cols']=d.kolom.map((c,i)=>({wch:Math.min(40,Math.max(String(c).length,...d.baris.slice(0,200).map(r=>String(r[i]??'').length))+2)}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Laporan');XLSX.writeFile(wb,fname(d,'xlsx'))}
async function exportPdf(d){await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  const {jsPDF}=window.jspdf;const doc=new jsPDF({orientation:d.kolom.length>6?'landscape':'portrait',unit:'pt',format:'a4'});
  doc.setFontSize(15);doc.text('IDRISIYYAH DATA CENTER — '+d.judul,40,42);doc.setFontSize(9);doc.setTextColor(110);doc.text('Dibuat '+d.dibuat+' oleh '+d.oleh+(d.filter.length?' · '+d.filter.join(' · '):''),40,58);
  doc.autoTable({head:[d.kolom],body:d.baris.map(r=>r.map(x=>String(x??''))),startY:70,styles:{fontSize:8,cellPadding:3},headStyles:{fillColor:[23,45,70]},alternateRowStyles:{fillColor:[247,248,250]},margin:{left:40,right:40}});
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFontSize(8);doc.text('Rahasia — hanya untuk pengurus. Halaman '+i+'/'+n,40,doc.internal.pageSize.getHeight()-20)}doc.save(fname(d,'pdf'))}
function exportCsv(d){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const t='\uFEFF'+[d.kolom,...d.baris].map(r=>r.map(q).join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv;charset=utf-8'}));a.download=fname(d,'csv');document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}

/* ============ grafik ringan (tanpa library) ============ */
const COL=['#2E7D32','#2B3A8F','#F2A516','#13877B','#8CC63F','#C8504F','#9AA5B1'];
function donut(items){const tot=items.reduce((s,x)=>s+x.v,0);if(!tot)return '<div class="empty">Belum ada data</div>';let off=0;const R=38,C=2*Math.PI*R;
  const arcs=items.filter(x=>x.v).map((x,i)=>{const l=x.v/tot*C;const a=`<circle r="${R}" cx="50" cy="50" fill="none" stroke="${x.c||COL[i]}" stroke-width="14" stroke-dasharray="${Math.max(0,l-1.2)} ${C-Math.max(0,l-1.2)}" stroke-dashoffset="${-off}" transform="rotate(-90 50 50)"/>`;off+=l;return a}).join('');
  return `<div class="donut"><svg viewBox="0 0 100 100" width="128" height="128"><circle r="38" cx="50" cy="50" fill="none" stroke="#EEF2F6" stroke-width="14"/>${arcs}<text x="50" y="49" text-anchor="middle" font-size="15" font-weight="800" fill="#1B2560">${N(tot)}</text><text x="50" y="61" text-anchor="middle" font-size="6.5" fill="#74839A">Jamaah aktif</text></svg><div class="lg">${items.map((x,i)=>`<div><i style="background:${x.c||COL[i]}"></i>${esc(x.l)}<b>${N(x.v)}</b><em>${Math.round(x.v/tot*100)}%</em></div>`).join('')}</div></div>`}
function hbars(items,color){const mx=Math.max(1,...items.map(x=>x.v));return items.map(x=>`<div class="hb"><span title="${esc(x.l)}">${esc(x.l)}</span><div class="t"><i style="width:${x.v/mx*100}%;${color?'background:'+color:''}"></i></div><b>${N(x.v)}</b></div>`).join('')||'<div class="empty">Belum ada data</div>'}
function gauge(p){const L=Math.PI*80,f=Math.max(0,Math.min(100,p))/100*L;return `<div class="gauge"><svg viewBox="0 0 200 118"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#8CC63F"/><stop offset="1" stop-color="#2E7D32"/></linearGradient></defs><path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="#E8EDF3" stroke-width="18" stroke-linecap="round"/><path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" stroke-width="18" stroke-linecap="round" stroke-dasharray="${f} ${L}"/><text x="100" y="92" text-anchor="middle" font-size="34" font-weight="800" fill="#1B2560">${p}%</text><text x="100" y="111" text-anchor="middle" font-size="11" fill="#74839A">rata-rata kelengkapan</text></svg></div>`}
function ring(p){const R=24,C=2*Math.PI*R;return `<svg viewBox="0 0 60 60" width="46" height="46" style="margin-left:auto;flex:none"><circle r="${R}" cx="30" cy="30" fill="none" stroke="#E3EEF0" stroke-width="7"/><circle r="${R}" cx="30" cy="30" fill="none" stroke="#13877B" stroke-width="7" stroke-linecap="round" stroke-dasharray="${p/100*C} ${C}" transform="rotate(-90 30 30)"/></svg>`}

/* ============ DASHBOARD ============ */
PAGES.dashboard=async()=>{
  const d=await api('getDashboard');
  const A=d.perhatian,v=d.verifikasi,tv=Math.max(1,d.aktif),bulanIni=(d.pertumbuhan[d.pertumbuhan.length-1]||{}).baru||0;
  const tgl=new Date(today()+'T12:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const att=[['Data belum lengkap',A.belumLengkap,'laporan','alert','o'],['Menunggu verifikasi',A.menungguVerifikasi,can('JAMAAH.VERIFIKASI')?'verifikasi':'jamaah','shield','y']];
  if(can('MUTASI.LIHAT'))att.push(['Mutasi menunggu keputusan',A.mutasiDiajukan,'mutasi','swap','b']);
  if(can('PENGAJUAN_PERUBAHAN.SETUJUI'))att.push(['Pengajuan perubahan',A.pengajuanMenunggu,'pengajuan','check','g']);
  const pipe=[['Belum diverifikasi',v.BELUM_DIVERIFIKASI,'#6F7FA3'],['Dalam pemeriksaan',v.DALAM_PEMERIKSAAN,'#E39B0C'],['Terverifikasi',v.TERVERIFIKASI,'#2E7D32'],['Ditolak',v.DITOLAK,'#C8504F']];
  const topZ=d.perZawiyah.slice(0,5),mxZ=Math.max(1,...topZ.map(z=>z.aktif)),rc=['#2E7D32','#2B3A8F','#F2A516','#13877B','#8CC63F'];
  const qa=[];if(can('JAMAAH.TAMBAH'))qa.push(['jnew','Tambah jamaah','plus']);if(can('KELUARGA.TAMBAH'))qa.push(['knew','Buat keluarga','fam']);if(can('MUTASI.TAMBAH'))qa.push(['mnew','Ajukan mutasi','swap']);if(can('LAPORAN.LIHAT'))qa.push(['go-laporan','Buka laporan','chart']);
  Q('#page').innerHTML=`<div class="ph"><div><h1>Assalamu'alaikum, ${esc(boot.user.namaUser.split(' ')[0])}</h1><p>${esc(tgl)} · ringkasan data jamaah${boot.scope.all?' seluruh Zawiyah':' di cakupan Anda'}</p></div><button class="btn" data-act="go" data-p="dashboard">↻ Muat ulang</button></div>
  <div class="grid g4"><div class="card sc"><div class="ic g">${ico('users')}</div><div><small>Jamaah aktif</small><b>${N(d.aktif)}</b><span class="${bulanIni?'up':''}">${bulanIni?'↑ +'+N(bulanIni)+' bulan ini':N(d.nonaktif)+' nonaktif'}</span></div></div>
  <div class="card sc"><div class="ic b">${ico('zaw')}</div><div><small>Zawiyah aktif</small><b>${N(d.jumlahZawiyah)}</b><span>dalam cakupan</span></div></div>
  <div class="card sc"><div class="ic o">${ico('fam')}</div><div><small>Keluarga aktif</small><b>${N(d.jumlahKeluarga)}</b><span>terdokumentasi</span></div></div>
  <div class="card sc"><div class="ic t">${ico('clip')}</div><div><small>Kelengkapan data</small><b>${d.kelengkapanRata}%</b><span>rata-rata</span></div>${ring(d.kelengkapanRata)}</div></div>
  <div class="grid g21" style="margin-top:16px"><div class="card"><h3>Alur Verifikasi Data ${can('JAMAAH.VERIFIKASI')?'<a data-act="go" data-p="verifikasi">Buka verifikasi →</a>':''}</h3>
   <div class="pipe">${pipe.map(p=>`<div class="pc" style="background:${p[2]}"><b>${p[0]}</b><span>${Math.round(p[1]/tv*100)}% dari aktif</span></div>`).join('')}</div>
   <div class="pn">${pipe.map(p=>`<div>${N(p[1])}<small>jamaah</small></div>`).join('')}</div>
   <div class="sec" style="margin-top:18px">Kelompok usia</div>${hbars(d.usia.map(x=>({l:x.label,v:x.jumlah})),'#2B3A8F')}</div>
  <div class="card"><h3>Kelengkapan Data</h3>${gauge(d.kelengkapanRata)}<div class="lr" style="margin-top:6px"><div class="fb o">${ico('alert')}</div><div class="bd"><b>${N(A.belumLengkap)} jamaah belum lengkap</b><small>Lengkapi agar dapat diverifikasi</small></div><button class="btn s" data-act="go" data-p="laporan">Lihat</button></div></div></div>
  <div class="grid g3" style="margin-top:16px"><div class="card"><h3>Jenis Kelamin</h3>${donut([{l:'Laki-laki',v:d.gender.L,c:'#2B3A8F'},{l:'Perempuan',v:d.gender.P,c:'#F2A516'},{l:'Belum diisi',v:d.gender.lain,c:'#C9D1DA'}])}</div>
  <div class="card"><h3>Status Talqin</h3>${donut([{l:'Sudah talqin',v:d.talqin.SUDAH,c:'#2E7D32'},{l:'Belum talqin',v:d.talqin.BELUM,c:'#F2A516'},{l:'Belum diisi',v:d.talqin.lain,c:'#C9D1DA'}])}</div>
  <div class="card"><h3>Perlu Perhatian</h3>${att.map(a=>`<div class="lr fu" data-act="go" data-p="${a[2]}"><div class="fb ${a[4]}">${ico(a[3])}</div><div class="bd"><b>${a[0]}</b></div><span class="cnt">${N(a[1])}</span></div>`).join('')}</div></div>
  <div class="grid g12" style="margin-top:16px"><div class="card"><h3>Jamaah Terbanyak per Zawiyah ${can('ZAWIYAH.LIHAT')?'<a data-act="go" data-p="zawiyah">Semua →</a>':''}</h3>${topZ.map((z,i)=>`<div class="lr"><div class="rk" style="background:${rc[i]}">${i+1}</div><div class="bd"><b>${esc(z.nama)}</b><div class="mt"><i style="width:${z.aktif/mxZ*100}%"></i></div></div><b style="color:var(--ind)">${N(z.aktif)}</b></div>`).join('')||'<div class="empty">Belum ada data penempatan</div>'}</div>
  <div class="card"><h3>Pertumbuhan Jamaah <span class="hint" style="font-weight:400">pendaftaran baru per bulan</span></h3>${(()=>{const mx=Math.max(1,...d.pertumbuhan.map(x=>x.baru));return `<div class="cols">${d.pertumbuhan.map((x,i)=>`<div class="${i===d.pertumbuhan.length-1?'cur':''}" title="${x.bulan}: +${x.baru} (total ${x.kumulatif})">${x.baru?`<b style="color:var(--ind);font-size:11px">${x.baru}</b>`:''}<i style="height:${x.baru/mx*100}%"></i><span>${x.bulan.slice(5)}</span></div>`).join('')}</div>`})()}<div class="hint" style="margin-top:6px">Total tercatat: ${N(d.total)} jamaah (termasuk nonaktif)</div></div></div>
  ${qa.length?`<div class="card" style="margin-top:16px"><h3>Aksi Cepat</h3><div class="tb" style="margin:0">${qa.map(q=>`<button class="btn ${q[0]==='jnew'?'p':''}" data-act="${q[0].startsWith('go-')?'go':q[0]}" ${q[0].startsWith('go-')?'data-p="'+q[0].slice(3)+'"':''}>${q[1]}</button>`).join('')}</div></div>`:''}`;
};

/* ============ JAMAAH ============ */
const S={jamaah:{page:1,search:'',status:'AKTIF',verifikasi:'',zawiyah:'',talqin:'',jk:''},keluarga:{page:1,search:'',status:'AKTIF',zawiyah:''},verif:{page:1,search:'',status:'AKTIF',verifikasi:'DALAM_PEMERIKSAAN',zawiyah:''},mutasi:{status:''},pengajuan:{status:'MENUNGGU'},lap:{jenis:'JAMAAH',zawiyah:'',status:'AKTIF'}};
S.struktur={search:'',zawiyah:''};
const zFilter=(sel)=>`<select data-f="zawiyah">${opts(boot.zawiyah.filter(z=>boot.scope.all||boot.scope.ids.includes(z.id)),sel,'Semua Zawiyah')}</select>`;
const jamaahRows=(d,verif)=>d.data.map(x=>`<tr class="cl" data-act="profil" data-id="${esc(x.idJamaah)}"><td><div class="nm">${esc(x.nama)}</div><div class="sub">${esc(x.nij)}</div></td><td>${x.jk==='L'?'L':x.jk==='P'?'P':'-'}${x.usia!=null?' · '+x.usia+' th':''}</td><td>${esc(x.namaZawiyah||'-')}</td><td>${esc(x.hp||'-')}</td><td>${stPill(x.status)}</td><td>${vPill(x.verifikasi)}</td><td>${bar(x.kelengkapan)}</td>${verif?`<td><button class="btn s p" data-act="verif" data-id="${esc(x.idJamaah)}">Periksa</button></td>`:''}</tr>`).join('');
async function listPage(key,verif){
  const st=verif?S.verif:S.jamaah;
  Q('#page').innerHTML=`<div class="ph"><div><h1>${verif?'Verifikasi Data':'Data Jamaah'}</h1><p>${verif?'Periksa kelengkapan dan tetapkan status verifikasi.':'Cari, lihat, dan kelola data jamaah.'}</p></div>${!verif&&can('JAMAAH.TAMBAH')?'<button class="btn p" data-act="jnew">＋ Tambah jamaah</button>':''}</div>
  <div class="tb" data-st="${verif?'verif':'jamaah'}"><input type="search" data-f="search" placeholder="Cari nama, NIJ, atau no. HP…" value="${esc(st.search)}">
  <select data-f="status">${opts([['','Semua status'],['AKTIF','Aktif'],['NONAKTIF','Nonaktif']],st.status)}</select>
  <select data-f="verifikasi">${opts([['','Semua verifikasi'],['BELUM_DIVERIFIKASI','Belum diverifikasi'],['DALAM_PEMERIKSAAN','Dalam pemeriksaan'],['TERVERIFIKASI','Terverifikasi'],['DITOLAK','Ditolak']],st.verifikasi)}</select>
  ${(boot.scope.all||boot.scope.ids.length>1)?zFilter(st.zawiyah):''}
  ${verif?'':`<select data-f="talqin">${opts([['','Semua talqin'],['SUDAH','Sudah talqin'],['BELUM','Belum talqin']],st.talqin)}</select><select data-f="jk">${opts([['','L & P'],['L','Laki-laki'],['P','Perempuan']],st.jk)}</select>`}</div>
  <div class="tw"><table><thead><tr><th>Nama / NIJ</th><th>JK · Usia</th><th>Zawiyah</th><th>No. HP</th><th>Status</th><th>Verifikasi</th><th>Kelengkapan</th>${verif?'<th></th>':''}</tr></thead><tbody id="lb">${'<tr><td colspan="8">'+skel(4)+'</td></tr>'}</tbody></table></div><div id="lp"></div>`;
  await refreshJamaah(verif);
}
async function refreshJamaah(verif){
  const st=verif?S.verif:S.jamaah;
  try{const d=await api('listJamaah',Object.assign({pageSize:25},st));if(!Q('#lb'))return;st.page=d.page;
    Q('#lb').innerHTML=d.data.length?jamaahRows(d,verif):`<tr><td colspan="8" class="empty">Tidak ada data yang cocok.</td></tr>`;Q('#lp').innerHTML=pager(st,d.total,d.pages,verif?'verif':'jamaah')}
  catch(e){if(Q('#lb'))Q('#lb').innerHTML=`<tr><td colspan="8" class="err">${esc(e.message)}</td></tr>`}
}
PAGES.jamaah=()=>listPage('jamaah',false);PAGES.verifikasi=()=>listPage('verif',true);

function jamaahForm(d,idZ){
  d=d||{};const isNew=!d.idJamaah;
  return `<div class="fg">${fld('Nomor Induk Jamaah (NIJ) *','fNij',`<input id="fNij" maxlength="100" value="${esc(d.nomorIndukJamaah)}">`)}${fld('Nama lengkap *','fNama',`<input id="fNama" maxlength="200" value="${esc(d.namaLengkap)}">`)}
  ${fld('Jenis kelamin','fJk',`<select id="fJk">${refSel('JENIS_KELAMIN',d.jenisKelamin)}</select>`)}${fld('Tanggal lahir','fTgl',`<input id="fTgl" type="date" max="${today()}" value="${esc(d.tanggalLahir)}">`)}
  ${fld('Tempat lahir','fTmp',`<input id="fTmp" value="${esc(d.tempatLahir)}">`)}${fld('Nomor HP','fHp',`<input id="fHp" type="tel" inputmode="tel" value="${esc(d.nomorHandphone)}">`)}
  ${fld('Alamat lengkap','fAlm',`<textarea id="fAlm">${esc(d.alamatLengkap)}</textarea>`,1)}
  ${fld('Pendidikan terakhir','fPdd',`<select id="fPdd">${refSel('PENDIDIKAN',d.pendidikanTerakhir)}</select>`)}${fld('Pekerjaan','fPkj',`<input id="fPkj" value="${esc(d.jenisPekerjaan)}">`)}
  ${fld('Status talqin','fTlq',`<select id="fTlq">${refSel('STATUS_TALQIN',d.statusTalqin)}</select>`)}${fld('Kartu keluarga','fKk',`<select id="fKk">${refSel('KARTU_KELUARGA',d.kartuKeluargaTerlampir)}</select>`)}
  ${isNew?fld('Zawiyah penempatan awal *','fZaw',`<select id="fZaw">${opts(myZaw().map(z=>[z.id,z.nama]),myZaw().length===1?myZaw()[0].id:'','— pilih Zawiyah —')}</select>`,1):''}</div>
  <p class="hint">${isNew?'Setelah tersimpan, jamaah otomatis menerima ID unik (JMH-tahun-nomor). Perpindahan Zawiyah dilakukan melalui menu Mutasi.':'Perpindahan Zawiyah tidak dapat diubah di sini; gunakan menu Mutasi.'}</p>`;
}
const collectJ=()=>({nomorIndukJamaah:val('fNij'),namaLengkap:val('fNama'),jenisKelamin:val('fJk'),tanggalLahir:val('fTgl'),tempatLahir:val('fTmp'),nomorHandphone:val('fHp'),alamatLengkap:val('fAlm'),pendidikanTerakhir:val('fPdd'),jenisPekerjaan:val('fPkj'),statusTalqin:val('fTlq'),kartuKeluargaTerlampir:val('fKk'),idZawiyah:val('fZaw')});
function newJamaah(){modal({title:'Tambah jamaah',body:jamaahForm(),sticky:true,actions:[{label:'Batal',fn:m=>m.close()},{label:'Simpan',cls:'p',fn:async m=>{const d=collectJ();if(!d.idZawiyah)throw new Error('Pilih Zawiyah penempatan.');const r=await api('createJamaah',d);m.close();toast(r.pesan+' ID: '+r.idJamaah);refreshCur()}}]})}
async function editJamaah(id){const r=await api('getJamaahProfil',id);modal({title:'Edit jamaah',body:jamaahForm(r.data),sticky:true,actions:[{label:'Batal',fn:m=>m.close()},{label:'Simpan perubahan',cls:'p',fn:async m=>{const d=collectJ();const x=await api('updateJamaah',id,d);m.close();toast(x.pesan);stack.slice().forEach(s=>s.close());refreshCur();showProfil(id)}}]})}
const refreshCur=()=>{if(cur==='jamaah'||cur==='verifikasi')refreshJamaah(cur==='verifikasi');else go(cur)};

async function showProfil(id){
  const r=await api('getJamaahProfil',id),d=r.data,nonaktif=d.statusJamaah==='NONAKTIF',pz=d.zawiyahAktif.map(z=>z.nama).join(', ')||'-';
  const act=[];
  if(!nonaktif&&r.foto&&r.foto.bisaUbah)act.push({label:'📷 Foto',fn:async m=>{fotoDialog(id,d.namaLengkap,r.foto.ada)}});
  if(can('JAMAAH.UBAH'))act.push({label:'✎ Edit',fn:async m=>{editJamaah(id)}});
  if(!nonaktif&&can('STRUKTUR.TAMBAH')&&d.idZawiyahAktif.length===1)act.push({label:'★ Jadikan pengurus',fn:async m=>{strukturForm(d.idZawiyahAktif[0],{idJamaah:id,nama:d.namaLengkap,nij:d.nomorIndukJamaah},()=>{m.close();showProfil(id)})}});
  if(!nonaktif&&can('MUTASI.TAMBAH'))act.push({label:'⇄ Ajukan mutasi',fn:async m=>{m.close();newMutasi(id)}});
  if(!nonaktif&&can('JAMAAH.VERIFIKASI'))act.push({label:'✓ Verifikasi',fn:async m=>{verifModal(id)}});
  if(!nonaktif&&can('JAMAAH.NONAKTIFKAN'))act.push({label:'Nonaktifkan',cls:'d',fn:async m=>{const a=await ask('Nonaktifkan jamaah',`<b>${esc(d.namaLengkap)}</b> akan dinonaktifkan. Riwayat tetap tersimpan dan dapat diaktifkan kembali.`,'Nonaktifkan',1,'d');if(!a)return;const x=await api('deactivateJamaah',id,a);toast(x.pesan);m.close();refreshCur()}});
  if(!nonaktif&&!can('JAMAAH.NONAKTIFKAN')&&can('PENGAJUAN_PERUBAHAN.TAMBAH'))act.push({label:'Ajukan penonaktifan',cls:'d',fn:async m=>{const a=await ask('Ajukan penonaktifan','Pengajuan akan diperiksa oleh pengurus pusat.','Kirim pengajuan',1);if(!a)return;const x=await api('createPengajuan','NONAKTIFKAN_JAMAAH',id,{},a);toast(x.pesan)}});
  if(nonaktif&&can('JAMAAH.NONAKTIFKAN'))act.push({label:'Aktifkan kembali',cls:'g',fn:async m=>{reactivate(id,d.namaLengkap,m)}});
  if(nonaktif&&!can('JAMAAH.NONAKTIFKAN')&&can('PENGAJUAN_PERUBAHAN.TAMBAH'))act.push({label:'Ajukan aktifkan kembali',fn:async m=>{reactivate(id,d.namaLengkap,m,true)}});
  act.push({label:'Tutup',fn:m=>m.close()});
  modal({title:d.namaLengkap,wide:true,actions:act,body:`<div class="pfh">${avatar(d.idJamaah,d.namaLengkap,88,r.foto&&r.foto.idMedia)}<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${stPill(d.statusJamaah)} ${vPill(d.statusVerifikasi)} <span class="pill">${esc(d.idJamaah)}</span></div></div>
  <div class="sec">Data pribadi</div><dl class="kv"><dt>NIJ</dt><dd>${esc(d.nomorIndukJamaah)}</dd><dt>Jenis kelamin</dt><dd>${esc(d.jenisKelamin||'-')}</dd><dt>Tempat, tgl lahir</dt><dd>${esc(d.tempatLahir||'-')}, ${esc(d.tanggalLahir||'-')}${d.usia!=null?' ('+d.usia+' tahun)':''}</dd><dt>Alamat</dt><dd>${esc(d.alamatLengkap||'-')}</dd><dt>No. HP</dt><dd>${esc(d.nomorHandphone||'-')}</dd><dt>Pendidikan</dt><dd>${esc(d.pendidikanTerakhir||'-')}</dd><dt>Pekerjaan</dt><dd>${esc(d.jenisPekerjaan||'-')}</dd><dt>Status talqin</dt><dd>${esc(d.statusTalqin||'-')}</dd><dt>Kartu keluarga</dt><dd>${esc(d.kartuKeluargaTerlampir||'-')}</dd></dl>
  <div class="sec">Penempatan & keluarga</div><dl class="kv"><dt>Zawiyah saat ini</dt><dd>${esc(pz)}</dd><dt>Keluarga</dt><dd>${r.keluarga?`${esc(r.keluarga.kode)} — kepala: ${esc(r.keluarga.kepala)} (sebagai ${esc(r.keluarga.hubungan)})`:'Belum tergabung dalam keluarga'}</dd>${can('STRUKTUR.LIHAT')?`<dt>Jabatan struktur</dt><dd>${(r.struktur||[]).length?r.struktur.map(x=>pill(x.jabatanLabel+' · '+x.namaZawiyah,'ok')).join(' '):'-'}</dd>`:''}</dl>
  <div class="sec">Kelengkapan data ${bar(r.kelengkapan.persen)}</div>${r.kelengkapan.kurang.length?`<div class="warn">Belum terisi: ${esc(r.kelengkapan.kurang.join(', '))}</div>`:'<div class="hint">Semua kolom terisi.</div>'}${d.catatanVerifikasi?`<div class="sec">Catatan verifikasi</div><p>${esc(d.catatanVerifikasi)}</p>`:''}
  <div class="sec">Riwayat penempatan</div><div class="tw"><table><thead><tr><th>Zawiyah</th><th>Mulai</th><th>Selesai</th><th>Status</th><th>Catatan</th></tr></thead><tbody>${r.riwayatPenempatan.map(p=>`<tr><td>${esc(p.zawiyah)}</td><td>${esc(p.mulai)}</td><td>${esc(p.selesai||'-')}</td><td>${stPill(p.status)}</td><td>${esc(p.catatan)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Belum ada riwayat</td></tr>'}</tbody></table></div>
  ${r.riwayatAudit.length?`<div class="sec">Riwayat perubahan data</div><div class="tw"><table><thead><tr><th>Waktu</th><th>Oleh</th><th>Aksi</th><th>Alasan</th></tr></thead><tbody>${r.riwayatAudit.map(a=>`<tr><td>${esc(a.waktu)}</td><td>${esc(a.oleh)}</td><td>${esc(a.aksi)}</td><td>${esc(a.alasan)}</td></tr>`).join('')}</tbody></table></div>`:''}`});
}
function reactivate(id,nama,parent,asRequest){
  modal({title:asRequest?'Ajukan aktifkan kembali':'Aktifkan kembali',body:`<p><b>${esc(nama)}</b> akan ditempatkan di Zawiyah:</p><div class="fl"><select id="rz">${opts(myZaw().map(z=>[z.id,z.nama]),'','— pilih Zawiyah —')}</select></div><div class="fl" style="margin-top:10px"><label for="rs">Alasan *</label><textarea id="rs"></textarea></div>`,actions:[{label:'Batal',fn:m=>m.close()},{label:asRequest?'Kirim pengajuan':'Aktifkan',cls:'p',fn:async m=>{const z=val('rz'),a=val('rs');if(!z)throw new Error('Pilih Zawiyah.');if(!a)throw new Error('Alasan wajib diisi.');const x=asRequest?await api('createPengajuan','AKTIFKAN_JAMAAH',id,{idZawiyah:z},a):await api('reactivateJamaah',id,z,a);m.close();toast(x.pesan);if(!asRequest){parent.close();refreshCur()}}}]});
}
async function verifModal(id){
  const r=await api('getJamaahProfil',id),d=r.data;
  modal({title:'Verifikasi: '+d.namaLengkap,sticky:true,body:`<p>Kelengkapan data: ${bar(r.kelengkapan.persen)}</p>${r.kelengkapan.kurang.length?`<div class="warn">Belum terisi: ${esc(r.kelengkapan.kurang.join(', '))}</div>`:''}<div class="fl"><label for="vs">Status verifikasi</label><select id="vs">${opts([['DALAM_PEMERIKSAAN','Dalam pemeriksaan'],['TERVERIFIKASI','Terverifikasi'],['DITOLAK','Ditolak'],['BELUM_DIVERIFIKASI','Kembalikan ke belum diverifikasi']],d.statusVerifikasi)}</select></div><div class="fl" style="margin-top:10px"><label for="vc">Catatan pemeriksaan <span class="hint">(wajib untuk "Dalam pemeriksaan" dan "Ditolak")</span></label><textarea id="vc">${esc(d.catatanVerifikasi)}</textarea></div><p class="hint">Syarat Terverifikasi: nama, NIJ, jenis kelamin, tanggal lahir, dan alamat terisi.</p>`,
  actions:[{label:'Batal',fn:m=>m.close()},{label:'Simpan',cls:'p',fn:async m=>{const x=await api('setVerifikasiJamaah',id,val('vs'),val('vc'));m.close();toast(x.pesan);if(cur==='verifikasi'||cur==='jamaah'){stack.slice().forEach(s=>s.close());refreshCur()}}}]});
}

/* ============ ZAWIYAH ============ */
PAGES.zawiyah=async()=>{
  const d=await api('listZawiyah');
  Q('#page').innerHTML=`<div class="ph"><div><h1>Zawiyah</h1><p>${N(d.data.length)} Zawiyah dalam cakupan Anda.</p></div><div class="tb">${can('ZAWIYAH.TAMBAH')?'<button class="btn" data-act="zimp">Impor banyak</button><button class="btn p" data-act="znew">＋ Tambah Zawiyah</button>':''}</div></div>
  <div class="tb"><input type="search" id="zq" placeholder="Cari nama / kode Zawiyah…"></div>
  <div class="tw"><table><thead><tr><th>Kode</th><th>Zawiyah</th><th>Wilayah</th><th>Jamaah aktif</th><th>L / P</th><th>Keluarga</th><th>Status</th>${can('STRUKTUR.LIHAT')?'<th></th>':''}</tr></thead><tbody id="zb"></tbody></table></div>`;
  const draw=()=>{const q=val('zq').toLowerCase();Q('#zb').innerHTML=d.data.filter(z=>!q||(z.nama+z.kode+z.kabupaten).toLowerCase().includes(q)).map(z=>`<tr class="cl" data-act="zdet" data-id="${esc(z.id)}"><td>${esc(z.kode)}</td><td><div class="nm">${esc(z.nama)}</div><div class="sub">${esc(z.alamat)}</div></td><td>${esc([z.kecamatan,z.kabupaten,z.provinsi].filter(Boolean).join(', ')||'-')}</td><td><b>${N(z.jamaahAktif)}</b></td><td>${N(z.laki)} / ${N(z.perempuan)}</td><td>${N(z.keluarga)}</td><td>${stPill(z.status)}</td>${can('STRUKTUR.LIHAT')?`<td><button class="btn s" data-act="zstr" data-id="${esc(z.id)}" title="Lihat struktur pengurus">Struktur</button></td>`:''}</tr>`).join('')||'<tr><td colspan="8" class="empty">Tidak ada Zawiyah.</td></tr>'};
  draw();Q('#zq').oninput=draw;
};
async function zawDetail(id){
  const r=await api('getZawiyahDetail',id),z=r.data,s=r.statistik,act=[];
  if(can('ZAWIYAH.UBAH'))act.push({label:'✎ Edit',fn:async m=>{zawForm(z)}});
  if(can('ZAWIYAH.NONAKTIFKAN'))act.push({label:z.status==='AKTIF'?'Nonaktifkan':'Aktifkan',cls:z.status==='AKTIF'?'d':'g',fn:async m=>{const a=await ask(z.status==='AKTIF'?'Nonaktifkan Zawiyah':'Aktifkan Zawiyah',esc(z.nama),'Lanjut',1,'p');if(!a)return;const x=await api('setStatusZawiyah',id,z.status==='AKTIF'?'NONAKTIF':'AKTIF',a);toast(x.pesan);m.close();go('zawiyah')}});
  act.push({label:'Tutup',fn:m=>m.close()});
  modal({title:z.nama,wide:true,actions:act,body:`<div style="margin-bottom:10px">${stPill(z.status)} <span class="pill">${esc(z.kode)}</span></div><p>${esc([z.alamat,z.desa,z.kecamatan,z.kabupaten,z.provinsi].filter(Boolean).join(', ')||'Alamat belum diisi')}</p>
  <div class="grid g4" style="margin:12px 0"><div class="card stat"><small>Jamaah aktif</small><b>${N(s.aktif)}</b></div><div class="card stat"><small>Laki-laki / Perempuan</small><b style="font-size:20px">${N(s.laki)} / ${N(s.perempuan)}</b></div><div class="card stat"><small>Sudah talqin</small><b>${N(s.sudahTalqin)}</b></div><div class="card stat"><small>Terverifikasi</small><b>${N(s.terverifikasi)}</b></div></div>
  <div class="hint">Mutasi berjalan: masuk ${s.mutasiMasuk}, keluar ${s.mutasiKeluar}</div>
  ${r.jamaah.length?`<div class="sec">Jamaah aktif${s.aktif>r.jamaah.length?' (300 pertama)':''}</div><div class="tw"><table><thead><tr><th>Nama</th><th>JK · Usia</th><th>No. HP</th><th>Verifikasi</th></tr></thead><tbody>${r.jamaah.map(x=>`<tr class="cl" data-act="profil" data-id="${esc(x.idJamaah)}"><td><div class="nm">${esc(x.nama)}</div><div class="sub">${esc(x.nij)}</div></td><td>${x.jk||'-'}${x.usia!=null?' · '+x.usia:''}</td><td>${esc(x.hp||'-')}</td><td>${vPill(x.verifikasi)}</td></tr>`).join('')}</tbody></table></div>`:''}`});
}
function zawForm(z){z=z||{};modal({title:z.id?'Edit Zawiyah':'Tambah Zawiyah',sticky:true,body:`<div class="fg">${fld('Nama Zawiyah *','zN',`<input id="zN" value="${esc(z.nama)}">`,1)}${fld('Alamat','zA',`<input id="zA" value="${esc(z.alamat)}">`,1)}${fld('Desa/Kelurahan','zD',`<input id="zD" value="${esc(z.desa)}">`)}${fld('Kecamatan','zK',`<input id="zK" value="${esc(z.kecamatan)}">`)}${fld('Kabupaten/Kota','zB',`<input id="zB" value="${esc(z.kabupaten)}">`)}${fld('Provinsi','zP',`<input id="zP" value="${esc(z.provinsi)}">`)}</div>${z.id?'':'<p class="hint">Kode dan ID dibuat otomatis.</p>'}`,
  actions:[{label:'Batal',fn:m=>m.close()},{label:'Simpan',cls:'p',fn:async m=>{const x=await api('saveZawiyah',{idZawiyah:z.id||'',namaZawiyah:val('zN'),alamat:val('zA'),desaKelurahan:val('zD'),kecamatan:val('zK'),kabupatenKota:val('zB'),provinsi:val('zP')});m.close();toast(x.pesan);stack.slice().forEach(s=>s.close());go('zawiyah')}}]})}
function zawImport(){modal({title:'Impor banyak Zawiyah',wide:true,sticky:true,body:`<p>Tempel dari spreadsheet, satu Zawiyah per baris, kolom dipisah <b>Tab</b>:<br><code>Nama · Alamat · Desa · Kecamatan · Kabupaten · Provinsi</code></p><textarea id="zi" style="min-height:200px" placeholder="Zawiyah Garut&#9;Jl. Merdeka 1&#9;Desa A&#9;Kec. B&#9;Garut&#9;Jawa Barat"></textarea><p class="hint">Nama yang sudah terdaftar dilewati. Maksimal 200 baris sekali impor.</p>`,
  actions:[{label:'Batal',fn:m=>m.close()},{label:'Impor',cls:'p',fn:async m=>{const rows=val('zi').split(/\r?\n/).map(l=>l.split('\t')).filter(c=>(c[0]||'').trim()).map(c=>({nama:c[0],alamat:c[1],desa:c[2],kecamatan:c[3],kabupaten:c[4],provinsi:c[5]}));if(!rows.length)throw new Error('Tidak ada baris untuk diimpor.');const x=await api('importZawiyah',rows);m.close();toast(x.pesan);go('zawiyah')}}]})}

/* ============ STRUKTUR ZAWIYAH ============ */
PAGES.struktur=async()=>{
  const st=S.struktur;
  Q('#page').innerHTML=`<div class="ph"><div><h1>Struktur Zawiyah</h1><p>Pengurus dan jabatan di setiap Zawiyah. Jabatan yang berakhir tersimpan sebagai riwayat.</p></div></div>
  <div class="tb" data-st="struktur"><input type="search" data-f="search" placeholder="Cari Zawiyah atau nama pengurus…" value="${esc(st.search)}">${(boot.scope.all||boot.scope.ids.length>1)?zFilter(st.zawiyah):''}</div><div id="sg">${skel(4)}</div>`;
  await refreshStruktur();
};
async function refreshStruktur(){
  try{
    const d=await api('listStruktur',S.struktur);if(!Q('#sg'))return;
    const nm=a=>a.length?a.map(esc).join(', '):'<span class="hint">belum diisi</span>';
    Q('#sg').innerHTML=d.data.length?`<div class="grid g3">${d.data.map(z=>`<div class="card zc" data-act="sdet" data-id="${esc(z.idZawiyah)}"><h3>${esc(z.namaZawiyah)} <span class="pill ${z.total?'ok':''}">${z.total} pengurus</span></h3>
      <div class="zr"><b>Ketua</b><span>${nm(z.ketua)}</span></div><div class="zr"><b>Wakil Ketua</b><span>${nm(z.wakil)}</span></div><div class="zr"><b>Sekretaris</b><span>${nm(z.sekretaris)}</span></div><div class="zr"><b>Bendahara</b><span>${nm(z.bendahara)}</span></div>
      ${z.lainnya?`<div class="zr"><b>Lainnya</b><span>${z.lainnya} orang (ustadz, khadijiyyah, dll.)</span></div>`:''}</div>`).join('')}</div>`:'<div class="card empty">Tidak ada Zawiyah yang cocok.</div>';
  }catch(e){if(Q('#sg'))Q('#sg').innerHTML=`<div class="err">${esc(e.message)}</div>`}
}
async function strukturDetail(id){
  const r=await api('getStrukturZawiyah',id),act=[];
  const refresh=()=>{if(cur==='struktur')refreshStruktur()};
  if(r.bisaTambah)act.push({label:'＋ Tambah pengurus',cls:'g',fn:async m=>{strukturForm(id,null,()=>{m.close();strukturDetail(id);refresh()})}});
  act.push({label:'Tutup',fn:m=>m.close()});
  const order=(boot.jabatan||[]).map(j=>j.kode);
  const groups=order.map(k=>({k,label:(boot.jabatan.find(j=>j.kode===k)||{}).label,items:r.aktif.filter(x=>x.jabatan===k)})).filter(g=>g.items.length);
  modal({title:'Struktur · '+r.zawiyah.nama,wide:true,actions:act,body:`<div style="margin-bottom:10px"><span class="pill">${esc(r.zawiyah.kode)}</span> <span class="pill ok">${r.aktif.length} pengurus aktif</span></div>
  ${groups.length?groups.map(g=>`<div class="sec">${esc(g.label)}</div><div class="tw"><table><tbody>${g.items.map(x=>`<tr><td style="width:56px;padding-right:0">${avatar(x.idJamaah,x.nama,44,x.fotoId)}</td><td><div class="nm" style="cursor:pointer" data-act="profil" data-id="${esc(x.idJamaah)}">${esc(x.nama)}</div><div class="sub">${esc(x.nij)}${x.jabatan==='LAINNYA'?' · '+esc(x.keterangan):''}</div>${x.jamaahNonaktif?'<div>'+pill('jamaah nonaktif — akhiri jabatan','no')+'</div>':''}</td><td>${esc(x.hp||'-')}</td><td>sejak ${esc(x.mulai)}</td><td style="text-align:right">${r.bisaUbah?`<button class="btn s d" data-act="sakh" data-id="${esc(x.idStruktur)}" data-z="${esc(id)}" data-n="${esc(x.nama+' — '+x.jabatanLabel)}">Akhiri</button>`:''}</td></tr>`).join('')}</tbody></table></div>`).join(''):'<div class="empty">Belum ada pengurus tercatat untuk Zawiyah ini.</div>'}
  ${r.riwayat.length?`<div class="sec">Riwayat jabatan (${r.riwayat.length})</div><div class="tw"><table><thead><tr><th>Nama</th><th>Jabatan</th><th>Masa jabatan</th><th>Catatan</th></tr></thead><tbody>${r.riwayat.map(x=>`<tr><td>${esc(x.nama)}</td><td>${esc(x.jabatanLabel)}</td><td>${esc(x.mulai)} → ${esc(x.selesai)}</td><td class="sub">${esc(x.catatan)}</td></tr>`).join('')}</tbody></table></div>`:''}`});
}
function strukturForm(idZawiyah,pre,onDone){
  let pick=pre||null;const zn=zName(idZawiyah);
  modal({title:'Tambah pengurus · '+zn,sticky:true,body:`<div class="fg">
    ${pre?fld('Jamaah','',`<div class="nm">${esc(pre.nama)} <span class="sub">${esc(pre.nij)}</span></div>`,1):fld('Pilih jamaah (dari Zawiyah ini)','',picker('sj'),1)}
    ${fld('Jabatan *','sjab',`<select id="sjab">${opts((boot.jabatan||[]).map(j=>[j.kode,j.label]),'','— pilih jabatan —')}</select>`)}
    ${fld('Tanggal mulai','stg',`<input id="stg" type="date" max="${today()}" value="${today()}">`)}
    <div class="fl f" id="sket" style="display:none"><label for="sk">Nama jabatan *</label><input id="sk" maxlength="100" placeholder="Contoh: Koordinator Dakwah"></div>
    ${fld('Catatan (opsional)','scat','<input id="scat" maxlength="200">',1)}</div>
    <p class="hint">Hanya jamaah aktif yang berpenempatan di Zawiyah ini yang dapat menjadi pengurus. Satu jabatan boleh dipegang beberapa orang, dan satu orang boleh memegang beberapa jabatan.</p>`,
    init:m=>{if(!pre)bindPicker('sj',{zawiyah:idZawiyah,onPick:x=>pick=x});Q('#sjab').addEventListener('change',()=>{Q('#sket').style.display=val('sjab')==='LAINNYA'?'':'none'})},
    actions:[{label:'Batal',fn:m=>m.close()},{label:'Simpan',cls:'p',fn:async m=>{
      if(!pick)throw new Error('Pilih jamaah terlebih dahulu.');if(!val('sjab'))throw new Error('Pilih jabatan.');
      const x=await api('tambahStruktur',{idZawiyah,idJamaah:pick.idJamaah,jabatan:val('sjab'),keterangan:val('sk'),tanggalMulai:val('stg'),catatan:val('scat')});
      m.close();toast(x.pesan);onDone&&onDone()}}]});
}

/* ============ KELUARGA ============ */
PAGES.keluarga=async()=>{
  const st=S.keluarga;
  Q('#page').innerHTML=`<div class="ph"><div><h1>Keluarga</h1><p>Struktur keluarga jamaah per Zawiyah.</p></div>${can('KELUARGA.TAMBAH')?'<button class="btn p" data-act="knew">＋ Buat keluarga</button>':''}</div>
  <div class="tb" data-st="keluarga"><input type="search" data-f="search" placeholder="Cari kode, kepala keluarga, alamat…" value="${esc(st.search)}"><select data-f="status">${opts([['','Semua status'],['AKTIF','Aktif'],['NONAKTIF','Nonaktif']],st.status)}</select>${(boot.scope.all||boot.scope.ids.length>1)?zFilter(st.zawiyah):''}</div>
  <div class="tw"><table><thead><tr><th>Kode</th><th>Kepala keluarga</th><th>Zawiyah</th><th>Anggota</th><th>Status</th></tr></thead><tbody id="kb">${'<tr><td colspan="5">'+skel(3)+'</td></tr>'}</tbody></table></div><div id="kp"></div>`;
  await refreshKeluarga();
};
async function refreshKeluarga(){const st=S.keluarga;try{const d=await api('listKeluarga',Object.assign({pageSize:25},st));if(!Q('#kb'))return;st.page=d.page;Q('#kb').innerHTML=d.data.map(f=>`<tr class="cl" data-act="kdet" data-id="${esc(f.idKeluarga)}"><td>${esc(f.kode)}</td><td><div class="nm">${esc(f.kepala)}</div><div class="sub">${esc(f.alamat)}</div></td><td>${esc(f.namaZawiyah)}</td><td>${f.anggota}</td><td>${stPill(f.status)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Belum ada keluarga.</td></tr>';Q('#kp').innerHTML=pager(st,d.total,d.pages,'keluarga')}catch(e){if(Q('#kb'))Q('#kb').innerHTML=`<tr><td colspan="5" class="err">${esc(e.message)}</td></tr>`}}
function famForm(){let pick=null;modal({title:'Buat keluarga',sticky:true,body:`<div class="fg">${fld('Zawiyah *','kz',`<select id="kz">${opts(myZaw().map(z=>[z.id,z.nama]),myZaw().length===1?myZaw()[0].id:'','— pilih Zawiyah —')}</select>`,1)}${fld('Kepala keluarga (pilih dari data jamaah)','',picker('kj'),1)}${fld('Atau tulis nama kepala keluarga','kn','<input id="kn" placeholder="Jika belum terdaftar sebagai jamaah">',1)}${fld('Alamat keluarga','ka','<input id="ka">',1)}</div><p class="hint">Jamaah yang dipilih harus berpenempatan aktif di Zawiyah yang sama dan belum menjadi anggota keluarga lain.</p>`,
  init:m=>bindPicker('kj',{zawiyah:()=>val('kz'),onPick:x=>pick=x}),actions:[{label:'Batal',fn:m=>m.close()},{label:'Buat keluarga',cls:'p',fn:async m=>{if(!val('kz'))throw new Error('Pilih Zawiyah.');const x=await api('createKeluarga',{idZawiyah:val('kz'),idJamaahKepala:pick?pick.idJamaah:'',namaKepala:val('kn'),alamat:val('ka')});m.close();toast(x.pesan);refreshKeluarga();famDetail(x.idKeluarga)}}]})}
async function famDetail(id){
  const r=await api('getKeluargaDetail',id),f=r.data,aktif=f.status==='AKTIF',act=[];
  const rel=(sel)=>opts((boot.referensi.HUBUNGAN_KELUARGA||[]).filter(x=>x.kode!=='KEPALA'||sel==='KEPALA'),sel);
  const reload=m=>{m.close();famDetail(id);refreshKeluarga()};
  if(aktif&&can('KELUARGA.UBAH'))act.push({label:'＋ Tambah anggota',cls:'g',fn:async m=>{let pick=null;modal({title:'Tambah anggota',sticky:true,body:`${fld('Cari jamaah (Zawiyah yang sama)','',picker('aj'),1)}<div class="fl" style="margin-top:10px"><label for="ah">Hubungan</label><select id="ah">${opts((boot.referensi.HUBUNGAN_KELUARGA||[]).filter(x=>x.kode!=='KEPALA'||r.tanpaKepala),'ANAK')}</select></div>`,init:mm=>bindPicker('aj',{zawiyah:f.idZawiyah,onPick:x=>pick=x}),actions:[{label:'Batal',fn:mm=>mm.close()},{label:'Tambahkan',cls:'p',fn:async mm=>{if(!pick)throw new Error('Pilih jamaah terlebih dahulu.');const x=await api('addAnggotaKeluarga',id,pick.idJamaah,val('ah'),'');mm.close();toast(x.pesan);reload(m)}}]})}});
  if(aktif&&can('KELUARGA.UBAH'))act.push({label:'✎ Edit',fn:async m=>{modal({title:'Edit keluarga',body:fld('Alamat keluarga','ea',`<input id="ea" value="${esc(f.alamat)}">`),actions:[{label:'Batal',fn:mm=>mm.close()},{label:'Simpan',cls:'p',fn:async mm=>{const x=await api('updateKeluarga',id,{alamat:val('ea')});mm.close();toast(x.pesan);reload(m)}}]})}});
  if(aktif&&can('KELUARGA.NONAKTIFKAN'))act.push({label:'Nonaktifkan',cls:'d',fn:async m=>{const a=await ask('Nonaktifkan keluarga','Semua keanggotaan aktif akan diakhiri (riwayat tetap tersimpan).','Nonaktifkan',1,'d');if(!a)return;const x=await api('nonaktifkanKeluarga',id,a);toast(x.pesan);reload(m)}});
  act.push({label:'Tutup',fn:m=>m.close()});
  modal({title:f.kode+' — '+f.kepala,wide:true,actions:act,body:`<div style="margin-bottom:10px">${stPill(f.status)} <span class="pill">${esc(f.namaZawiyah)}</span></div>${f.alamat?`<p>${esc(f.alamat)}</p>`:''}${r.tanpaKepala?'<div class="warn">Keluarga ini belum memiliki kepala aktif. Tambahkan anggota dengan hubungan "Kepala keluarga" atau gunakan "Jadikan kepala".</div>':''}
  <div class="sec">Anggota aktif (${r.anggota.length})</div><div class="tw"><table><thead><tr><th>Nama</th><th>Hubungan</th><th>JK · Usia</th><th>Sejak</th><th></th></tr></thead><tbody>${r.anggota.map(a=>`<tr><td><div class="nm">${esc(a.nama)}</div><div class="sub">${esc(a.nij)}</div></td><td>${a.hubungan==='KEPALA'?pill('Kepala','ok'):esc(a.hubungan)}</td><td>${a.jk||'-'}${a.usia!=null?' · '+a.usia:''}</td><td>${esc(a.mulai)}</td><td style="white-space:nowrap">${aktif&&can('KELUARGA.UBAH')?`${a.hubungan!=='KEPALA'?`<button class="btn s" data-act="kkep" data-fam="${esc(id)}" data-id="${esc(a.idJamaah)}" data-n="${esc(a.nama)}">Jadikan kepala</button> `:''}<button class="btn s d" data-act="krem" data-fam="${esc(id)}" data-id="${esc(a.idAnggota)}" data-n="${esc(a.nama)}">Keluarkan</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Belum ada anggota.</td></tr>'}</tbody></table></div>
  ${r.riwayat.length?`<div class="sec">Riwayat keanggotaan</div><div class="tw"><table><thead><tr><th>Nama</th><th>Hubungan</th><th>Mulai</th><th>Selesai</th><th>Catatan</th></tr></thead><tbody>${r.riwayat.map(a=>`<tr><td>${esc(a.nama)}</td><td>${esc(a.hubungan)}</td><td>${esc(a.mulai)}</td><td>${esc(a.selesai)}</td><td>${esc(a.catatan)}</td></tr>`).join('')}</tbody></table></div>`:''}`});
}

/* ============ MUTASI ============ */
PAGES.mutasi=async()=>{
  const st=S.mutasi;
  Q('#page').innerHTML=`<div class="ph"><div><h1>Mutasi Jamaah</h1><p>Perpindahan jamaah antar-Zawiyah. Keputusan dicatat per anggota.</p></div>${can('MUTASI.TAMBAH')?'<button class="btn p" data-act="mnew">＋ Ajukan mutasi</button>':''}</div>
  <div class="tb" data-st="mutasi"><select data-f="status">${opts([['','Semua status'],['DIAJUKAN','Diajukan'],['DISETUJUI','Disetujui (menunggu tanggal efektif)'],['SELESAI','Selesai'],['DITOLAK','Ditolak'],['DIBATALKAN','Dibatalkan']],st.status)}</select></div>
  <div class="tw"><table><thead><tr><th>Nomor</th><th>Asal → Tujuan</th><th>Jamaah</th><th>Diajukan</th><th>Efektif</th><th>Status</th></tr></thead><tbody id="mb">${'<tr><td colspan="6">'+skel(3)+'</td></tr>'}</tbody></table></div>`;
  await refreshMutasi();
};
async function refreshMutasi(){try{const d=await api('listMutasi',S.mutasi);if(!Q('#mb'))return;Q('#mb').innerHTML=d.data.map(m=>`<tr class="cl" data-act="mdet" data-id="${esc(m.idMutasi)}"><td><b>${esc(m.nomor)}</b></td><td>${esc(m.asal)} → ${esc(m.tujuan)}</td><td>${m.jumlah} orang</td><td>${esc(m.diajukan)}</td><td>${esc(m.efektif)}</td><td>${stPill(m.status)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Belum ada mutasi.</td></tr>'}catch(e){if(Q('#mb'))Q('#mb').innerHTML=`<tr><td colspan="6" class="err">${esc(e.message)}</td></tr>`}}
async function newMutasi(preId){
  let sel=null,fam=null;
  const m=modal({title:'Ajukan mutasi',wide:true,sticky:true,body:`${fld('1. Pilih jamaah yang pindah','',picker('mj'),1)}<div id="mm"></div>
  <div class="fg" style="margin-top:12px">${fld('2. Zawiyah tujuan *','mt',`<select id="mt">${opts(boot.zawiyah.filter(z=>z.status==='AKTIF').map(z=>[z.id,z.nama]),'','— pilih —')}</select>`)}${fld('3. Tanggal efektif *','me',`<input id="me" type="date" value="${today()}">`)}${fld('Alasan mutasi *','ma','<textarea id="ma"></textarea>',1)}</div><p class="hint">Mutasi akan diperiksa dan disetujui pengurus pusat. Anggota keluarga yang tidak ikut pindah tetap di Zawiyah asal.</p>`,
  init:mm=>{bindPicker('mj',{onPick:async x=>{sel=x;Q('#mm').innerHTML='';if(x)await loadFam(x.idJamaah)}});Q('#mt').addEventListener('change',tujuanChange);if(preId)loadFam(preId)},
  actions:[{label:'Batal',fn:mm=>mm.close()},{label:'Ajukan',cls:'p',fn:async mm=>{if(!fam)throw new Error('Pilih jamaah terlebih dahulu.');const anggota=QA('[data-mj]',mm.el).map(r=>({idJamaah:r.dataset.mj,keputusan:Q('select.kp',r).value,idKeluargaTujuan:Q('select.kt',r)?Q('select.kt',r).value:''}));const x=await api('submitMutasi',{idZawiyahTujuan:val('mt'),tanggalEfektif:val('me'),alasan:val('ma'),anggota});mm.close();toast(x.pesan);if(cur==='mutasi')refreshMutasi()}}]});
  let famOpts=[];
  async function loadFam(id){try{fam=await api('getKeluargaUntukMutasi',id);renderFam()}catch(e){m.err(e.message)}}
  function renderFam(){
    Q('#mm').innerHTML=`<div class="sec">Keputusan per anggota${fam.keluarga?' — keluarga '+esc(fam.keluarga.kode):''}</div><div class="tw"><table><thead><tr><th>Nama</th><th>Hubungan</th><th>Keputusan</th><th>Masuk keluarga di tujuan</th></tr></thead><tbody>${fam.anggota.map(a=>`<tr data-mj="${esc(a.idJamaah)}"><td><div class="nm">${esc(a.nama)}</div><div class="sub">${esc(a.nij)}</div></td><td>${esc(a.hubungan||'-')}</td><td><select class="kp"><option value="PINDAH"${a.idJamaah===(sel&&sel.idJamaah||preId)?' selected':''}>Pindah</option><option value="TETAP"${a.idJamaah===(sel&&sel.idJamaah||preId)?'':' selected'}>Tetap di Zawiyah asal</option></select></td><td><select class="kt"></select></td></tr>`).join('')}</tbody></table></div>`;
    if(fam.anggota.some(a=>a.sama===false))Q('#mm').insertAdjacentHTML('beforeend','<div class="warn">Sebagian anggota keluarga berada di Zawiyah lain; mereka tidak dapat diikutkan dalam pengajuan ini.</div>');
    QA('[data-mj]').forEach(r=>{const a=fam.anggota.find(x=>x.idJamaah===r.dataset.mj);if(a.sama===false){Q('select.kp',r).value='TETAP';Q('select.kp',r).disabled=true}});
    tujuanChange();
  }
  async function tujuanChange(){const z=val('mt');famOpts=[];if(z){try{famOpts=(await api('getKeluargaDiZawiyah',z)).data}catch(e){}}
    QA('select.kt').forEach(s=>{s.innerHTML='<option value="">(tidak masuk keluarga)</option><option value="BARU">Buat keluarga baru</option>'+famOpts.map(f=>`<option value="${esc(f.idKeluarga)}">${esc(f.kode)} — ${esc(f.kepala)}</option>`).join('')})}
}
async function mutasiDetail(id){
  const r=await api('getMutasiDetail',id),d=r.data,act=[];
  const done=m=>{m.close();go(cur)};
  if(d.status==='DIAJUKAN'&&can('MUTASI.SETUJUI')){act.push({label:'Setujui',cls:'g',fn:async m=>{const a=await ask('Setujui mutasi',`Mutasi ${esc(d.nomor)} akan disetujui${d.efektif<=today()?' dan langsung diterapkan':' dan diterapkan otomatis pada '+esc(d.efektif)}.`,'Setujui',0);if(!a)return;const x=await api('decideMutasi',id,'SETUJU','');toast(x.pesan);done(m)}});act.push({label:'Tolak',cls:'d',fn:async m=>{const a=await ask('Tolak mutasi','Berikan alasan penolakan.','Tolak',1,'d');if(!a)return;const x=await api('decideMutasi',id,'TOLAK',a);toast(x.pesan);done(m)}})}
  if(d.status==='DISETUJUI'&&can('MUTASI.SETUJUI')&&d.efektif<=today())act.push({label:'Terapkan sekarang',cls:'g',fn:async m=>{const x=await api('terapkanMutasiSekarang',id);toast(x.pesan);done(m)}});
  if((d.status==='DIAJUKAN'||d.status==='DISETUJUI')&&can('MUTASI.UBAH'))act.push({label:'Batalkan',cls:'d',fn:async m=>{const a=await ask('Batalkan mutasi','Mutasi tidak akan diterapkan.','Batalkan mutasi',1,'d');if(!a)return;const x=await api('batalkanMutasi',id,a);toast(x.pesan);done(m)}});
  act.push({label:'Tutup',fn:m=>m.close()});
  modal({title:'Mutasi '+d.nomor,wide:true,actions:act,body:`<div style="margin-bottom:10px">${stPill(d.status)}</div><dl class="kv"><dt>Asal → Tujuan</dt><dd>${esc(d.asal)} → <b>${esc(d.tujuan)}</b></dd><dt>Diajukan</dt><dd>${esc(d.diajukan)} oleh ${esc(d.pengaju)}</dd><dt>Tanggal efektif</dt><dd>${esc(d.efektif)}</dd><dt>Alasan</dt><dd>${esc(d.alasan)}</dd>${d.keputusan?`<dt>Keputusan</dt><dd>${esc(d.keputusan)} oleh ${esc(d.penyetuju||'-')}</dd>`:''}${d.catatan?`<dt>Catatan</dt><dd>${esc(d.catatan)}</dd>`:''}</dl>
  <div class="sec">Keputusan per anggota</div><div class="tw"><table><thead><tr><th>Nama</th><th>Keputusan</th><th>Keluarga asal</th><th>Keluarga tujuan</th><th>Proses</th></tr></thead><tbody>${r.anggota.map(a=>`<tr><td><div class="nm">${esc(a.nama)}</div><div class="sub">${esc(a.nij)}</div></td><td>${a.keputusan==='PINDAH'?pill('Pindah','in'):pill('Tetap')}</td><td>${esc(a.keluargaAsal||'-')}</td><td>${esc(a.keluargaTujuan||'-')}</td><td>${esc(a.status)}${a.catatan?`<div class="sub">${esc(a.catatan)}</div>`:''}</td></tr>`).join('')}</tbody></table></div>`});
}

/* ============ PERSETUJUAN ============ */
PAGES.pengajuan=async()=>{
  const st=S.pengajuan;const d=await api('listPengajuan',st);
  const J={UBAH_JAMAAH:'Ubah data',NONAKTIFKAN_JAMAAH:'Nonaktifkan',AKTIFKAN_JAMAAH:'Aktifkan kembali'};
  Q('#page').innerHTML=`<div class="ph"><div><h1>Persetujuan Perubahan</h1><p>${d.bisaMemutuskan?'Periksa dan putuskan pengajuan dari Admin Zawiyah.':'Pengajuan yang Anda kirim.'}</p></div></div><div class="tb" data-st="pengajuan"><select data-f="status">${opts([['','Semua'],['MENUNGGU','Menunggu'],['DISETUJUI','Disetujui'],['DITOLAK','Ditolak']],st.status)}</select></div>
  <div class="tw"><table><thead><tr><th>Jenis</th><th>Jamaah</th><th>Alasan</th><th>Pengaju</th><th>Tanggal</th><th>Status</th><th></th></tr></thead><tbody>${d.data.map(p=>`<tr><td>${J[p.jenis]||p.jenis}${p.jenis==='UBAH_JAMAAH'?`<div class="sub">${esc(Object.keys(p.data).join(', '))}</div>`:''}</td><td><div class="nm">${esc(p.namaJamaah)}</div><div class="sub">${esc(p.nij)}</div></td><td>${esc(p.alasan)}${p.catatan?`<div class="sub">Keputusan: ${esc(p.catatan)}</div>`:''}</td><td>${esc(p.pengaju)}</td><td>${esc(p.tanggal)}</td><td>${stPill(p.status)}</td><td style="white-space:nowrap">${p.status==='MENUNGGU'&&d.bisaMemutuskan?`<button class="btn s g" data-act="pset" data-id="${esc(p.idPengajuan)}">Setujui</button> <button class="btn s d" data-act="ptol" data-id="${esc(p.idPengajuan)}">Tolak</button>`:''}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">Tidak ada pengajuan.</td></tr>'}</tbody></table></div>`;
};

/* ============ LAPORAN ============ */
let lastLap=null;
PAGES.laporan=async()=>{
  const st=S.lap;const exp=can('LAPORAN.EKSPOR');
  Q('#page').innerHTML=`<div class="ph"><div><h1>Laporan</h1><p>Tampilkan laporan${exp?' lalu ekspor ke Excel, PDF, atau CSV':''}.</p></div></div>
  <div class="tb" data-st="lap"><select data-f="jenis">${opts([['JAMAAH','Daftar jamaah'],['REKAP_ZAWIYAH','Rekap per Zawiyah'],['USIA','Distribusi usia & jenis kelamin'],['KELENGKAPAN','Data belum lengkap'],['STRUKTUR','Daftar pengurus Zawiyah'],['MUTASI','Riwayat mutasi']],st.jenis)}</select>
  ${(boot.scope.all||boot.scope.ids.length>1)?zFilter(st.zawiyah):''}<select data-f="status">${opts([['','Semua status'],['AKTIF','Aktif'],['NONAKTIF','Nonaktif']],st.status)}</select>
  <button class="btn p" data-act="lshow">Tampilkan</button>${exp?'<button class="btn" data-act="lx" data-t="xlsx">⬇ Excel</button><button class="btn" data-act="lx" data-t="pdf">⬇ PDF</button><button class="btn" data-act="lx" data-t="csv">⬇ CSV</button>':''}</div><div id="lr"><div class="empty">Pilih jenis laporan lalu tekan <b>Tampilkan</b>.</div></div>`;
  lastLap=null;
};
const lapFilter=()=>({zawiyah:S.lap.zawiyah,status:S.lap.jenis==='MUTASI'?'':S.lap.status});
async function showLap(){Q('#lr').innerHTML=skel(5);const d=await api('getLaporan',S.lap.jenis,lapFilter(),false);if(!Q('#lr'))return;lastLap=d;const MAX=300;
  Q('#lr').innerHTML=`<div class="card" style="margin-bottom:10px"><b>${esc(d.judul)}</b> · ${N(d.jumlah)} baris <span class="sub">${esc(d.filter.join(' · '))}</span></div><div class="tw"><table><thead><tr>${d.kolom.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.baris.slice(0,MAX).map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${d.kolom.length}" class="empty">Tidak ada data.</td></tr>`}</tbody></table></div>${d.baris.length>MAX?`<div class="hint" style="padding:8px">Pratinjau ${MAX} baris pertama. File ekspor memuat seluruh ${N(d.jumlah)} baris.</div>`:''}`}
async function doExport(t,btn){btn.disabled=true;try{const d=await api('getLaporan',S.lap.jenis,lapFilter(),true);if(t==='xlsx')await exportXlsx(d);else if(t==='pdf')await exportPdf(d);else exportCsv(d);toast('Ekspor '+t.toUpperCase()+' selesai ('+N(d.jumlah)+' baris). Aktivitas ekspor dicatat.')}catch(e){toast(e.message,1)}finally{btn.disabled=false}}

/* ============ PENGGUNA & AKSES ============ */
PAGES.pengguna=async()=>{
  const d=await api('listUsers');
  Q('#page').innerHTML=`<div class="ph"><div><h1>Pengguna & Hak Akses</h1><p>Akun Google yang terdaftar dapat masuk sesuai role dan cakupan Zawiyah.</p></div>${d.bisaKelola?'<button class="btn p" data-act="unew">＋ Tambah pengguna</button>':''}</div>
  <div class="tabs"><button class="tab on" data-act="utab" data-t="u">Pengguna</button>${can('ROLE_PERMISSION.LIHAT')?'<button class="tab" data-act="utab" data-t="p">Matriks izin role</button>':''}</div><div id="ut"></div>`;
  window._users=d;drawUsers();
};
function drawUsers(){const d=window._users;Q('#ut').innerHTML=`<div class="tw"><table><thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Cakupan</th><th>Status</th><th></th></tr></thead><tbody>${d.data.map(u=>`<tr><td><div class="nm">${esc(u.nama)}</div><div class="sub">${esc(u.idUser)}</div></td><td>${esc(u.email)}</td><td>${esc(ROLE[u.role]||u.role)}</td><td>${esc(u.namaZawiyah||'Semua Zawiyah')}</td><td>${stPill(u.status)}</td><td>${d.bisaKelola?`<button class="btn s" data-act="uedit" data-id="${esc(u.idUser)}">Edit</button>`:''}</td></tr>`).join('')}</tbody></table></div>`}
function userForm(u){u=u||{role:'VIEWER',status:'AKTIF'};const zs=boot.zawiyah.filter(z=>z.status==='AKTIF');
  modal({title:u.idUser?'Edit pengguna':'Tambah pengguna',sticky:true,body:`<div class="fg">${fld('Nama *','un',`<input id="un" value="${esc(u.nama)}">`)}${fld('Email Google *','ue',`<input id="ue" type="email" value="${esc(u.email)}">`)}${fld('Role *','ur',`<select id="ur">${opts(Object.entries(ROLE),u.role)}</select>`)}${fld('Status','us',`<select id="us">${opts([['AKTIF','Aktif'],['NONAKTIF','Nonaktif']],u.status)}</select>`)}<div class="fl f" id="uzw">${fld('Cakupan Zawiyah *','uz',`<select id="uz">${opts(zs.map(z=>[z.id,z.nama]),u.idZawiyah,'— pilih Zawiyah —')}</select>`)}</div>${fld('Catatan','uc',`<input id="uc" value="${esc(u.catatan)}">`,1)}</div><p class="hint">Admin Zawiyah & Pelihat hanya melihat data Zawiyah cakupannya. Super Admin & Admin Pusat melihat seluruh Zawiyah.</p>`,
  init:m=>{const t=()=>{Q('#uzw').style.display=['ADMIN_ZAWIYAH','VIEWER'].includes(val('ur'))?'':'none'};Q('#ur').onchange=t;t()},
  actions:[{label:'Batal',fn:m=>m.close()},{label:'Simpan',cls:'p',fn:async m=>{const x=await api('saveUser',{idUser:u.idUser||'',nama:val('un'),email:val('ue'),role:val('ur'),status:val('us'),idZawiyah:val('uz'),catatan:val('uc')});m.close();toast(x.pesan);go('pengguna')}}]})}
async function drawPerm(){const d=await api('getPermissionMatrix');const roles=['ADMIN_PUSAT','ADMIN_ZAWIYAH','VIEWER'];const mods=Object.keys(d.matrix.VIEWER||d.matrix.ADMIN_PUSAT||{});
  Q('#ut').innerHTML=`<p class="hint">${d.bisaUbah?'Centang untuk memberi izin. Perubahan berlaku langsung dan tercatat di audit. Izin Super Admin tidak dapat diubah.':'Hanya Super Admin yang dapat mengubah izin.'}</p>${roles.map(r=>`<div class="sec">${ROLE[r]}</div><div class="tw"><table class="perm"><thead><tr><th>Modul</th>${d.aksi.map(a=>`<th>${a.replace('_',' ')}</th>`).join('')}</tr></thead><tbody>${mods.map(m=>`<tr><td>${esc(m)}</td>${d.aksi.map(a=>`<td><input type="checkbox" data-act="pchk" data-r="${r}" data-m="${m}" data-a="${a}" ${(d.matrix[r]&&d.matrix[r][m]&&d.matrix[r][m][a])?'checked':''} ${d.bisaUbah?'':'disabled'}></td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')}`}

/* ============ AUDIT ============ */
PAGES.audit=async()=>{
  Q('#page').innerHTML=`<div class="ph"><div><h1>Jejak Audit</h1><p>Setiap perubahan data tercatat: siapa, kapan, apa.</p></div></div><div class="tb" data-st="audit"><input type="search" data-f="search" placeholder="Cari pengguna, aksi, ID, alasan…"><select data-f="tabel">${opts([['','Semua tabel'],['MASTER_JAMAAH','Jamaah'],['MASTER_ZAWIYAH','Zawiyah'],['MASTER_KELUARGA','Keluarga'],['ANGGOTA_KELUARGA','Anggota keluarga'],['MUTASI','Mutasi'],['PENGAJUAN_PERUBAHAN','Pengajuan'],['USERS','Pengguna'],['ROLE_PERMISSION','Izin']],'')}</select></div><div id="ab">${skel(4)}</div>`;S.audit=S.audit||{};await refreshAudit();
};
async function refreshAudit(){try{const d=await api('listAudit',S.audit||{});if(!Q('#ab'))return;Q('#ab').innerHTML=`<div class="tw"><table><thead><tr><th>Waktu</th><th>Oleh</th><th>Aksi</th><th>Tabel / ID</th><th>Alasan</th></tr></thead><tbody>${d.data.map((a,i)=>`<tr class="cl" data-act="adet" data-i="${i}"><td>${esc(a.waktu)}</td><td>${esc(a.oleh)}</td><td>${pill(a.aksi,'in')}</td><td>${esc(a.tabel)}<div class="sub">${esc(a.idRecord)}</div></td><td>${esc(a.alasan)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Tidak ada catatan.</td></tr>'}</tbody></table></div><div class="hint" style="padding:8px">Menampilkan maksimal 200 catatan terbaru. ${esc(d.catatan||'')}</div>`;window._audit=d.data}catch(e){if(Q('#ab'))Q('#ab').innerHTML=`<div class="err">${esc(e.message)}</div>`}}

/* ============ KESEHATAN SISTEM ============ */
PAGES.sistem=async()=>{
  const d=await api('getKesehatanData');
  const TL={KRITIS:'no',PERINGATAN:'wa',INFO:'in'};
  Q('#page').innerHTML=`<div class="ph"><div><h1>Kesehatan Sistem</h1><p>Pemeriksaan integritas data, backup, dan pengujian keamanan.</p></div><div class="tb"><button class="btn" data-act="uji">Jalankan uji keamanan</button><button class="btn p" data-act="backup">Backup sekarang</button></div></div>
  <div class="grid g3"><div class="card stat"><small>Masalah kritis</small><b style="color:${d.kritis?'var(--red)':'var(--green)'}">${d.kritis}</b><span>${d.kritis?'perlu segera diperbaiki':'data konsisten'}</span></div><div class="card stat"><small>Backup terakhir</small><b style="font-size:17px;margin-top:8px">${esc(d.backupTerakhir||'Belum ada')}</b><span>otomatis harian pukul 02.00</span></div><div class="card stat"><small>Baris data (jamaah)</small><b>${N(d.baris.MASTER_JAMAAH)}</b><span>batas Google Sheets ±${N(d.batasSel)} sel per berkas</span></div></div>
  ${d.media&&d.media.siap?`<div class="card" style="margin-top:14px"><h3>Penyimpanan foto & berkas</h3><div class="kv"><dt>Foto tersimpan</dt><dd id="mjml">${N(d.media.jumlah)} berkas (${d.media.mb} MB)</dd>${d.media.drivePakaiMB!=null?`<dt>Google Drive</dt><dd>${N(d.media.drivePakaiMB)} MB terpakai dari ${N(d.media.driveBatasGB)} GB <span class="hint">(dibagi dengan Gmail & Foto Google)</span></dd>`:''}</div></div>`:''}
  <div class="sec" style="margin-top:20px">Hasil pemeriksaan integritas</div>${d.masalah.length?d.masalah.map(m=>`<div class="card" style="margin-bottom:10px"><div>${pill(m.tingkat,TL[m.tingkat])} <b>${esc(m.judul)}</b> — ${m.jumlah} kasus</div><div class="sub" style="margin-top:6px">${m.contoh.map(esc).join('<br>')}</div></div>`).join(''):'<div class="card"><span class="pill ok">✓ Tidak ada masalah ditemukan</span></div>'}
  <div class="sec" style="margin-top:20px">Jumlah baris per tabel</div><div class="card">${hbars(Object.keys(d.baris).map(k=>({l:k,v:d.baris[k]})))}</div>`;
};

/* ============ delegasi klik & input ============ */
const ACT={
 fotobesar:(d)=>{const c=FOTO[d.id];if(!c)return;modal({title:d.n,body:`<img src="${c.url}" alt="Foto ${esc(d.n)}" style="width:100%;border-radius:12px;display:block">`,actions:[{label:'Tutup',fn:m=>m.close()}]})},
 zstr:(d)=>strukturDetail(d.id),sdet:(d)=>strukturDetail(d.id),
 sakh:async(d)=>{const a=await ask('Akhiri jabatan',`<b>${esc(d.n)}</b> akan diakhiri. Riwayat tetap tersimpan.`,'Akhiri jabatan',1,'d');if(!a)return;const x=await api('akhiriStruktur',d.id,a);toast(x.pesan);stack.slice().forEach(s=>s.close());strukturDetail(d.z);if(cur==='struktur')refreshStruktur()},
 go:(d)=>go(d.p),menu:()=>{isSide()?closeSide():openSide()},menuclose:()=>closeSide(),
 pg:(d)=>{const k=d.k,st=k==='verif'?S.verif:S[k];st.page=Math.max(1,st.page+Number(d.d));k==='keluarga'?refreshKeluarga():refreshJamaah(k==='verif')},
 profil:(d)=>showProfil(d.id),jnew:newJamaah,verif:(d)=>verifModal(d.id),
 znew:()=>zawForm(),zimp:zawImport,zdet:(d)=>zawDetail(d.id),knew:famForm,kdet:(d)=>famDetail(d.id),
 kkep:async(d)=>{const a=await ask('Jadikan kepala keluarga',`<b>${esc(d.n)}</b> akan menjadi kepala keluarga. Kepala sebelumnya menjadi anggota dengan hubungan:<br><select id="hl" style="margin-top:8px">${opts((boot.referensi.HUBUNGAN_KELUARGA||[]).filter(x=>x.kode!=='KEPALA'),'LAINNYA')}</select>`,'Ganti kepala',0);if(!a)return;const x=await api('setKepalaKeluarga',d.fam,d.id,val('hl')||'LAINNYA');toast(x.pesan);stack.slice().forEach(s=>s.close());famDetail(d.fam);refreshKeluarga()},
 krem:async(d)=>{const a=await ask('Keluarkan anggota',`<b>${esc(d.n)}</b> akan dikeluarkan dari keluarga. Riwayat tetap tersimpan.`,'Keluarkan',1,'d');if(!a)return;const x=await api('removeAnggotaKeluarga',d.id,a);toast(x.pesan);stack.slice().forEach(s=>s.close());famDetail(d.fam);refreshKeluarga()},
 mnew:()=>newMutasi(),mdet:(d)=>mutasiDetail(d.id),
 pset:async(d)=>{const a=await ask('Setujui pengajuan','Perubahan akan langsung diterapkan.','Setujui',0);if(!a)return;const x=await api('putusPengajuan',d.id,'SETUJU','');toast(x.pesan);go('pengajuan')},
 ptol:async(d)=>{const a=await ask('Tolak pengajuan','Berikan alasan penolakan.','Tolak',1,'d');if(!a)return;const x=await api('putusPengajuan',d.id,'TOLAK',a);toast(x.pesan);go('pengajuan')},
 lshow:()=>showLap().catch(e=>{Q('#lr').innerHTML=`<div class="err">${esc(e.message)}</div>`}),lx:(d,el)=>doExport(d.t,el),
 unew:()=>userForm(),uedit:(d)=>userForm(window._users.data.find(u=>u.idUser===d.id)),
 utab:(d,el)=>{QA('.tab').forEach(t=>t.classList.toggle('on',t===el));d.t==='u'?drawUsers():drawPerm().catch(e=>toast(e.message,1))},
 pchk:async(d,el)=>{try{await api('setRolePermission',d.r,d.m,d.a,el.checked);toast('Izin diperbarui.')}catch(e){el.checked=!el.checked;toast(e.message,1)}},
 adet:(d)=>{const a=window._audit[d.i];modal({title:'Detail audit',wide:true,body:`<dl class="kv"><dt>Waktu</dt><dd>${esc(a.waktu)}</dd><dt>Oleh</dt><dd>${esc(a.oleh)} (${esc(a.idUser)})</dd><dt>Aksi</dt><dd>${esc(a.aksi)} pada ${esc(a.tabel)} / ${esc(a.idRecord)}</dd><dt>Alasan</dt><dd>${esc(a.alasan||'-')}</dd></dl><div class="sec">Sebelum</div><pre class="js">${esc(a.sebelum||'-')}</pre><div class="sec">Sesudah</div><pre class="js">${esc(a.sesudah||'-')}</pre>`,actions:[{label:'Tutup',fn:m=>m.close()}]})},
 backup:async(d,el)=>{el.disabled=true;try{const x=await api('jalankanBackupDariAplikasi');toast(x.pesan);go('sistem')}catch(e){toast(e.message,1)}finally{el.disabled=false}},
 uji:async(d,el)=>{el.disabled=true;try{const x=await api('getHasilUji');modal({title:'Hasil uji keamanan',wide:true,body:`<p>${x.hasil.length-x.gagal} lulus, <b style="color:${x.gagal?'var(--red)':'var(--green)'}">${x.gagal} gagal</b></p><div class="tw"><table><tbody>${x.hasil.map(h=>`<tr><td>${h.ok?pill('LULUS','ok'):pill('GAGAL','no')}</td><td>${esc(h.nama)}<div class="sub">${esc(h.detail)}</div></td></tr>`).join('')}</tbody></table></div>`,actions:[{label:'Tutup',fn:m=>m.close()}]})}catch(e){toast(e.message,1)}finally{el.disabled=false}}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||el.tagName==='INPUT')return;if(el.tagName==='A')e.preventDefault();if(e.target.closest('button')&&el.tagName!=='BUTTON'&&e.target.closest('button')!==el)return;const f=ACT[el.dataset.act];if(f){Promise.resolve(f(el.dataset,el)).catch(er=>toast(cleanErr(er),1))}});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.act==='pchk'){ACT.pchk(el.dataset,el);return}
  const f=el.dataset&&el.dataset.f;if(!f)return;const g=el.closest('[data-st]');if(!g)return;const st=({jamaah:S.jamaah,verif:S.verif,keluarga:S.keluarga,mutasi:S.mutasi,lap:S.lap,pengajuan:S.pengajuan,struktur:S.struktur,akun:S.akun,audit:S.audit||(S.audit={})})[g.dataset.st];if(!st)return;st[f]=el.value;st.page=1;
  const k=g.dataset.st;if(k==='jamaah'||k==='verif')refreshJamaah(k==='verif');else if(k==='keluarga')refreshKeluarga();else if(k==='mutasi')refreshMutasi();else if(k==='audit')refreshAudit();else if(k==='pengajuan')go('pengajuan');else if(k==='struktur')refreshStruktur();else if(k==='akun')refreshAkun()});
document.addEventListener('input',e=>{const el=e.target;if(el.dataset.f!=='search')return;const g=el.closest('[data-st]');const k=g.dataset.st;const st=({jamaah:S.jamaah,verif:S.verif,keluarga:S.keluarga,struktur:S.struktur,akun:S.akun,audit:S.audit||(S.audit={})})[k];st.search=el.value;st.page=1;deb('s'+k,()=>{k==='jamaah'||k==='verif'?refreshJamaah(k==='verif'):k==='keluarga'?refreshKeluarga():k==='struktur'?refreshStruktur():k==='akun'?refreshAkun():refreshAudit()})});
document.addEventListener('click',e=>{if(e.target.closest('.pick'))return;QA('.pr').forEach(p=>p.hidden=true)});

/* ============ mulai ============ */
function showDeny(msg,extra){
  Q('#app').innerHTML=`<div class="card deny"><img src="${LOGO}" alt="Logo"><h2>Tidak dapat melanjutkan</h2><p style="color:var(--muted)">${esc(msg)}</p>${extra?`<p class="hint">${esc(extra)}</p>`:''}<button class="btn p" data-act="reload">Coba lagi</button></div>`;
}
/* ============ SESI & MODE ============ */
let TIPE='';try{TIPE=sessionStorage.getItem('idc_t')||''}catch(e){}
function setTipe(t){TIPE=t||'';try{t?sessionStorage.setItem('idc_t',t):sessionStorage.removeItem('idc_t')}catch(e){}}
let MODE='';     // ''=belum masuk, 'A'=admin (Google), 'S'=pengurus (username/password)
let SB=null;     // data pengurus yang sedang masuk
const lihatPw=(id,btn)=>{const i=Q('#'+id);if(!i)return;const h=i.type==='password';i.type=h?'text':'password';btn.textContent=h?'Sembunyi':'Lihat'};
const pwField=(id,label,ac)=>`<label for="${id}">${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="${ac||'off'}" autocapitalize="none" spellcheck="false"><button type="button" class="pwb" data-act="lihatpw" data-t="${id}">Lihat</button></div>`;
const todayLocal=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};

/* ============ LOGIN ============ */
function showLogin(msg,tab,user){
  stack.slice().forEach(m=>m.close());closeSide();MODE='';document.body.classList.remove('sb');
  let t=tab||'';if(!t){try{t=localStorage.getItem('idc_tab')||''}catch(e){}}if(t!=='P'&&t!=='G')t='P';
  const head=`<img src="${LOGO}" alt="Logo Pengembangan Zawiyah Tarekat Idrisiyyah"><h2>Idrisiyyah Data Center</h2><p style="color:var(--muted);margin:2px 0 12px">Pengembangan Zawiyah · Tarekat Idrisiyyah</p>
    <div class="lt"><button class="${t==='P'?'on':''}" data-act="ltab" data-t="P">Pengurus Zawiyah</button><button class="${t==='G'?'on':''}" data-act="ltab" data-t="G">Admin (Google)</button></div>${msg?`<div class="err" style="text-align:left">${esc(msg)}</div>`:''}`;
  if(t==='P'){
    Q('#app').innerHTML=`<div class="card deny wide">${head}<div class="lf"><label for="lu">Username</label><input id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(user||'')}">${pwField('lp','Password','current-password')}
      <button class="btn p xl" id="lbtn" data-act="lmasuk">Masuk</button><div style="text-align:center;margin-top:14px"><button type="button" class="lnk" data-act="lupa" style="font-size:16px;padding:6px 10px">Lupa password?</button></div>
      <p class="hint" style="margin-top:14px">Username awal Anda adalah NIJ. Belum punya akun? Hubungi Super Admin.</p></div></div>`;
    ['#lu','#lp'].forEach(s=>Q(s).addEventListener('keydown',e=>{if(e.key==='Enter')ACT.lmasuk()}));
    (user?Q('#lp'):Q('#lu')).focus();
  }else{
    Q('#app').innerHTML=`<div class="card deny wide">${head}<div id="gbtn" style="display:flex;justify-content:center;margin:18px 0 6px;min-height:44px"></div><p class="hint">Khusus Super Admin, Admin Pusat, dan Admin Zawiyah. Masuk dengan akun Google yang didaftarkan.</p></div>`;
    loadJs('https://accounts.google.com/gsi/client').then(()=>{
      google.accounts.id.initialize({client_id:CFG.CLIENT_ID,callback:onCred,ux_mode:'popup',auto_select:false});
      google.accounts.id.renderButton(Q('#gbtn'),{theme:'outline',size:'large',shape:'pill',text:'signin_with',width:280,locale:'id'});
    }).catch(e=>{const g=Q('#gbtn');if(g)g.innerHTML=`<div class="err">${esc(e.message)}</div>`});
  }
}
async function onCred(resp){
  const g=Q('#gbtn');if(g)g.innerHTML='<div class="hint">Memeriksa akun…</div>';
  try{const res=await rpc({action:'login',idToken:resp.credential});setSession(res.session);setTipe('ADMIN');await enter()}
  catch(e){setSession('');setTipe('');showLogin(e.message,'G')}
}
async function loginPengurus(){
  const u=val('lu'),p=Q('#lp').value;
  if(!u||!p){toast('Isi username dan password.',1);return}
  const b=Q('#lbtn');b.disabled=true;b.textContent='Memeriksa…';
  try{const res=await rpc({action:'loginPassword',username:u,password:p});setSession(res.session);setTipe('STRUKTUR');await enterStruktur(res.wajibGanti)}
  catch(e){setSession('');setTipe('');showLogin(e.message,'P',u)}
}
function lupaPassword(){
  modal({title:'Lupa password',sticky:true,body:`<p>Masukkan data berikut. <b>Kode pemulihan</b> ada di lembar akun yang diberikan Super Admin.</p><div class="lf" style="margin-top:6px">
    <label for="fu">Username</label><input id="fu" autocapitalize="none" spellcheck="false" value="${esc(val('lu'))}">
    <label for="fk">Kode pemulihan (contoh: ABCD-EFGH-JKLM)</label><input id="fk" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX">
    <label for="ft">Tanggal lahir Anda</label><input id="ft" type="date" max="${todayLocal()}">
    ${pwField('fp','Password baru','new-password')}${pwField('fp2','Ulangi password baru','new-password')}</div>
    <p class="hint">Password boleh berupa kalimat sederhana yang mudah diingat, misalnya "kopi manis pagi hari" (minimal 8 karakter, bukan NIJ atau tanggal lahir).</p>`,
    actions:[{label:'Batal',fn:m=>m.close()},{label:'Ganti password',cls:'p',fn:async m=>{
      if(!val('fu')||!val('fk')||!Q('#ft').value)throw new Error('Lengkapi username, kode pemulihan, dan tanggal lahir.');
      if(Q('#fp').value!==Q('#fp2').value)throw new Error('Password baru dan pengulangannya tidak sama.');
      let r;try{r=await rpc({action:'lupaPassword',username:val('fu'),kode:val('fk'),tanggalLahir:Q('#ft').value,passwordBaru:Q('#fp').value})}catch(e){throw e}
      const u=val('fu');m.close();
      modal({title:'Password berhasil diganti',sticky:true,body:`<p>${esc(r.pesan)}</p><div class="kodebox">${esc(r.kodePemulihanBaru)}</div><p class="hint">Catat atau foto kode ini dan simpan di tempat aman. Kode ini muncul <b>sekali saja</b>.</p>`,
        actions:[{label:'Saya sudah mencatat, lanjut masuk',cls:'p',fn:async mm=>{mm.close();showLogin('Silakan masuk dengan password baru Anda.','P',u)}}]});
    }}]});
}

/* ============ ALUR MASUK ============ */
async function enter(){
  if(TIPE==='STRUKTUR')return enterStruktur();
  boot=await api('getBootstrap');MODE='A';document.body.classList.remove('sb');shell();
  go(location.hash.slice(1)||'dashboard','replace');
}
async function enterStruktur(wajib){
  SB=await api('sayaBootstrap');
  if(SB.wajibGanti||wajib){showGantiPassword();return}
  MODE='S';boot={mode:'S',perms:{},scope:{all:false,ids:[]},zawiyah:[],referensi:{},jabatan:[],today:todayLocal()};
  shellStruktur();goS(SNAV.some(x=>x[0]===location.hash.slice(1))?location.hash.slice(1):'qr','replace');
}
function showGantiPassword(){
  MODE='';document.body.classList.remove('sb');
  Q('#app').innerHTML=`<div class="card deny wide"><img src="${LOGO}" alt="Logo"><h2>Buat password baru</h2><p style="color:var(--muted)">${SB&&SB.nama?'Assalamu\'alaikum, '+esc(SB.nama)+'. ':''}Demi keamanan akun Anda, buat password sendiri sebelum melanjutkan.</p>
    <div class="lf">${pwField('g0','Password sementara (dari lembar akun)','current-password')}${pwField('g1','Password baru','new-password')}${pwField('g2','Ulangi password baru','new-password')}
    <p class="hint" style="margin-top:10px">Boleh berupa kalimat sederhana yang mudah diingat, misalnya <b>"kopi manis pagi hari"</b>. Minimal 8 karakter; jangan memakai NIJ, username, atau tanggal lahir.</p>
    <div class="err" id="gerr" style="display:none"></div><button class="btn p xl" id="gbtn2" data-act="gsimpan">Simpan password</button><button class="btn xl" data-act="logout" style="margin-top:8px">Keluar</button></div></div>`;
  Q('#g0').focus();
}
async function simpanGanti(){
  const e=Q('#gerr');e.style.display='none';
  try{
    if(!Q('#g0').value||!Q('#g1').value)throw new Error('Isi semua kolom password.');
    if(Q('#g1').value!==Q('#g2').value)throw new Error('Password baru dan pengulangannya tidak sama.');
    const b=Q('#gbtn2');b.disabled=true;
    try{await api('ubahPasswordSaya',Q('#g0').value,Q('#g1').value)}finally{b.disabled=false}
    toast('Password berhasil dibuat.');await enterStruktur();
  }catch(x){e.textContent=cleanErr(x);e.style.display='block'}
}

/* ============ HALAMAN PENGURUS ============ */
const SNAV=[['qr','Beranda','home'],['riwayat','Riwayat','clock'],['laporan','Laporan','doc'],['akun','Akun','user']];
const SPAGES={};
function shellStruktur(){
  document.body.classList.add('sb');
  Q('#app').innerHTML=`<div class="sx-wrap"><header class="sh"><img src="${LOGO}" alt="Logo"><div><b>Idrisiyyah Data Center</b><small>Halaman Pengurus Zawiyah</small></div></header><main id="spage" class="sp"></main>
    <nav class="bn" aria-label="Menu pengurus">${SNAV.map(n=>`<button id="sn_${n[0]}" data-act="gos" data-p="${n[0]}">${ico(n[2])}<span>${n[1]}</span></button>`).join('')}</nav></div>`;
}
function goS(p,mode){
  if(_pop){_pop.then(()=>goS(p,mode));return}
  if(!SPAGES[p])p='qr';
  cur=p;const h='#'+p;
  if(mode==='replace')history.replaceState({p},'',h);else if(mode!=='pop'&&location.hash!==h)history.pushState({p},'',h);
  QA('.bn button').forEach(b=>b.classList.toggle('on',b.id==='sn_'+p));
  document.title=(SNAV.find(x=>x[0]===p)||[])[1]+' · Idrisiyyah Data Center';
  Q('#spage').innerHTML=skel(3);SPAGES[p]().catch(e=>{if(Q('#spage'))Q('#spage').innerHTML=`<div class="card err">${esc(cleanErr(e))}</div>`});scrollTo(0,0);
}
SPAGES.qr=async()=>{
  const d=SB;
  Q('#spage').innerHTML=`<h2 style="margin:4px 0 14px">Assalamu'alaikum</h2>
  <div class="card big-card"><span class="av2" id="sfoto" style="--s:128px;margin:0 auto 12px">${esc(initials(d.nama))}</span><div style="font-size:22px;font-weight:700;color:var(--ind)">${esc(d.nama)}</div><div class="sub" style="font-size:15px">NIJ ${esc(d.nij)}</div>
    <div style="margin-top:10px;display:grid;gap:6px">${d.jabatan.map(j=>`<div><span class="pill ok" style="font-size:15px;padding:4px 14px">${esc(j.jabatanLabel)}</span><div class="sub" style="font-size:15px">${esc(j.namaZawiyah)}</div></div>`).join('')}</div></div>
  <div id="sfwarn"></div>
  <div class="card"><h3 style="font-size:19px">QR Absensi</h3>${d.kegiatanHariIni.length?'':'<div class="qrbox"><div style="font-size:44px">▦</div><div style="font-size:18px;font-weight:600;color:var(--ind);margin:6px 0">Belum ada kegiatan hari ini</div><div>Saat ada kegiatan untuk Anda, QR absensi akan muncul di sini. Siapkan HP dengan layar terang dan koneksi internet.</div></div>'}</div>`;
  try{const f=await api('sayaFoto');if(Q('#sfoto')&&f.ada)paint(Q('#sfoto'),f.dataUrl);else if(Q('#sfwarn'))Q('#sfwarn').innerHTML='<div class="warn" style="font-size:15px">Foto Anda belum ada. Hubungi admin Zawiyah agar petugas dapat mencocokkan Anda saat absensi.</div>'}catch(e){}
};
SPAGES.riwayat=async()=>{
  const r=await api('sayaRiwayat');
  Q('#spage').innerHTML=`<h2 style="margin:4px 0 14px">Riwayat Kehadiran</h2><div class="card">${r.data.length?'':'<div class="qrbox"><div style="font-size:44px">🕘</div><div style="font-size:18px;font-weight:600;color:var(--ind);margin:6px 0">Belum ada riwayat</div><div>Riwayat kehadiran Anda akan tampil di sini setelah Anda mengikuti kegiatan.</div></div>'}</div>`;
};
SPAGES.laporan=async()=>{
  Q('#spage').innerHTML=`<h2 style="margin:4px 0 14px">Laporan Kegiatan Zawiyah</h2><div class="card"><div class="qrbox"><div style="font-size:44px">📝</div><div style="font-size:18px;font-weight:600;color:var(--ind);margin:6px 0">Segera hadir</div><div>Di sini Anda akan mengisi laporan kegiatan Zawiyah (harian, mingguan, bulanan, PHBI, dan lainnya) beserta foto dokumentasi.</div></div></div>`;
};
SPAGES.akun=async()=>{
  Q('#spage').innerHTML=`<h2 style="margin:4px 0 14px">Akun Saya</h2>
  <div class="card"><div class="sub">Username</div><div style="font-size:20px;font-weight:700;color:var(--ind)" id="sun">${esc(SB.username)}</div><div class="sub" style="margin-top:6px">Terakhir masuk: ${esc(SB.loginTerakhir||'-')}</div></div>
  <div class="card"><h3 style="font-size:18px">Ganti username</h3><div class="lf">${pwField('a_pw1','Password Anda','current-password')}<label for="a_un">Username baru</label><input id="a_un" autocapitalize="none" spellcheck="false" placeholder="huruf kecil, angka, titik, strip">
    <button class="btn p xl" data-act="aun">Simpan username</button></div></div>
  <div class="card"><h3 style="font-size:18px">Ganti password</h3><div class="lf">${pwField('a_p0','Password sekarang','current-password')}${pwField('a_p1','Password baru','new-password')}${pwField('a_p2','Ulangi password baru','new-password')}
    <p class="hint" style="margin-top:8px">Boleh berupa kalimat sederhana, misalnya "kopi manis pagi hari".</p><button class="btn p xl" data-act="apw">Simpan password</button></div></div>
  <div class="card"><h3 style="font-size:18px">Lupa password?</h3><p>Di halaman masuk, pilih <b>Lupa password?</b> lalu isi <b>kode pemulihan</b> dari lembar akun Anda. Simpan lembar itu di tempat aman. Jika kode hilang, hubungi Super Admin.</p></div>
  <button class="btn xl d" data-act="logout">Keluar</button>`;
};

/* ============ ADMIN: AKUN PENGURUS (Super Admin) ============ */
Object.assign(IC,{home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'});
S.akun={search:'',status:'',zawiyah:''};
PAGES.akun=async()=>{
  const st=S.akun;
  Q('#page').innerHTML=`<div class="ph"><div><h1>Akun Pengurus</h1><p>Akun login (username & password) untuk anggota Struktur Zawiyah. Hanya Super Admin.</p></div><div class="tb"><button class="btn" data-act="akmassal">Buat akun massal</button><button class="btn p" data-act="akbuat">＋ Buat akun</button></div></div>
  <div class="tb" data-st="akun"><input type="search" data-f="search" placeholder="Cari nama, NIJ, atau username…" value="${esc(st.search)}"><select data-f="status">${opts([['','Semua status'],['AKTIF','Aktif'],['NONAKTIF','Nonaktif']],st.status)}</select>${zFilter(st.zawiyah)}</div><div id="akt">${skel(4)}</div>`;
  await refreshAkun();
};
async function refreshAkun(){
  try{
    const d=await api('listAkunStruktur',S.akun);if(!Q('#akt'))return;
    Q('#akt').innerHTML=`${d.tanpaAkun?`<div class="warn">${d.tanpaAkun} pengurus aktif belum memiliki akun. Gunakan <b>Buat akun massal</b>.</div>`:''}<div class="tw"><table><thead><tr><th>Pengurus</th><th>Jabatan</th><th>Username</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>${d.data.map(a=>`<tr><td><div class="nm">${esc(a.nama)}</div><div class="sub">${esc(a.nij)}</div></td><td class="sub">${a.jabatan.length?a.jabatan.map(esc).join('<br>'):'<span class="pill no">bukan pengurus aktif</span>'}</td><td><b>${esc(a.username)}</b>${a.wajibGanti?'<div class="sub">belum ganti password awal</div>':''}</td><td>${stPill(a.status)}</td><td class="sub">${esc(a.loginTerakhir||'-')}</td><td style="white-space:nowrap"><button class="btn s" data-act="akreset" data-id="${esc(a.idAkun)}" data-n="${esc(a.nama)}">Reset password</button> <button class="btn s ${a.status==='AKTIF'?'d':''}" data-act="akstatus" data-id="${esc(a.idAkun)}" data-n="${esc(a.nama)}" data-s="${a.status==='AKTIF'?'NONAKTIF':'AKTIF'}">${a.status==='AKTIF'?'Nonaktifkan':'Aktifkan'}</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">Belum ada akun.</td></tr>'}</tbody></table></div>`;
  }catch(e){if(Q('#akt'))Q('#akt').innerHTML=`<div class="err">${esc(e.message)}</div>`}
}
function lembarAkun(list,judul,gagal){
  const url=location.origin+location.pathname;
  modal({title:judul,wide:true,sticky:true,body:`<div class="warn no-print">Password sementara dan kode pemulihan ini <b>hanya tampil sekali</b> dan tidak disimpan. Cetak atau catat sekarang, lalu serahkan kepada pemilik akun.</div>
    ${gagal&&gagal.length?`<div class="err no-print"><b>Dilewati:</b><br>${gagal.map(g=>esc((g.nama||g.idJamaah)+': '+g.alasan)).join('<br>')}</div>`:''}
    <div class="psheet">${list.map(a=>`<div class="pcard"><div class="pct">Akun Pengurus · Idrisiyyah Data Center</div><div class="pcn">${esc(a.nama)}</div><div class="sub">NIJ ${esc(a.nij)} · ${a.jabatan.map(esc).join(', ')}</div>
      <table class="pct2"><tr><td>Alamat</td><td>${esc(url)}</td></tr><tr><td>Username</td><td><b>${esc(a.username)}</b></td></tr><tr><td>Password sementara</td><td><b class="mono">${esc(a.passwordSementara)}</b></td></tr><tr><td>Kode pemulihan</td><td><b class="mono">${esc(a.kodePemulihan)}</b></td></tr></table>
      <ol class="pcs"><li>Buka alamat di atas, pilih <b>Pengurus Zawiyah</b>, lalu masuk dengan username dan password sementara.</li><li>Anda akan diminta membuat password baru sendiri.</li><li>Simpan lembar ini. <b>Kode pemulihan</b> dipakai bila Anda lupa password.</li></ol></div>`).join('')}</div>`,
    actions:[{label:'Tutup',fn:m=>m.close()},{label:'🖨 Cetak',cls:'p',fn:async m=>{window.print()}}]});
}
async function akBuat(){
  const k=await api('kandidatAkunStruktur','');
  if(!k.data.length){toast('Tidak ada pengurus aktif yang belum memiliki akun.',1);return}
  modal({title:'Buat akun pengurus',sticky:true,body:`${fld('Pengurus *','kp',`<select id="kp">${opts(k.data.map(x=>[x.idJamaah,x.nama+' — '+x.jabatan.join(', ')]),'','— pilih pengurus —')}</select>`,1)}
    <div class="fl f" style="margin-top:10px"><label for="ku">Username</label><input id="ku" autocapitalize="none" spellcheck="false" placeholder="otomatis dari NIJ"></div><p class="hint">Username awal = NIJ (huruf kecil). Pemilik akun dapat menggantinya sendiri.</p>`,
    init:m=>{Q('#kp',m.el).addEventListener('change',()=>{const x=k.data.find(y=>y.idJamaah===val('kp'));Q('#ku',m.el).value=x?x.usernameUsulan:''})},
    actions:[{label:'Batal',fn:m=>m.close()},{label:'Buat akun',cls:'p',fn:async m=>{if(!val('kp'))throw new Error('Pilih pengurus.');const r=await api('buatAkunStruktur',{idJamaah:val('kp'),username:val('ku')});m.close();toast(r.pesan);lembarAkun([r.akun],'Lembar akun');if(cur==='akun')refreshAkun()}}]});
}
async function akMassal(){
  let list=[];
  const draw=m=>{Q('#kl',m.el).innerHTML=list.length?`<label class="chk"><input type="checkbox" id="kall" checked> <b>Pilih semua (${list.length})</b></label>`+list.map(x=>`<label class="chk"><input type="checkbox" class="kc" value="${esc(x.idJamaah)}" checked> ${esc(x.nama)} <span class="sub">— ${esc(x.jabatan.join(', '))} · username: ${esc(x.usernameUsulan||'(isi manual)')}</span></label>`).join(''):'<div class="empty">Tidak ada pengurus tanpa akun pada pilihan ini.</div>';
    const a=Q('#kall',m.el);if(a)a.onchange=()=>QA('.kc',m.el).forEach(c=>c.checked=a.checked)};
  modal({title:'Buat akun massal',wide:true,sticky:true,body:`${fld('Zawiyah','kz',`<select id="kz">${opts(boot.zawiyah.filter(z=>z.status==='AKTIF').map(z=>[z.id,z.nama]),'','Semua Zawiyah')}</select>`,1)}<div id="kl" style="margin-top:12px;max-height:46vh;overflow:auto">${skel(3)}</div><p class="hint">Hanya pengurus aktif yang belum memiliki akun. Username dibuat dari NIJ; yang NIJ-nya tidak memenuhi syarat username akan dilewati dan dilaporkan.</p>`,
    init:async m=>{const load=async()=>{const k=await api('kandidatAkunStruktur',val('kz'));list=k.data;draw(m)};Q('#kz',m.el).addEventListener('change',()=>load().catch(e=>m.err(cleanErr(e))));try{await load()}catch(e){m.err(cleanErr(e))}},
    actions:[{label:'Batal',fn:m=>m.close()},{label:'Buat akun terpilih',cls:'p',fn:async m=>{const ids=QA('.kc:checked',m.el).map(c=>c.value);if(!ids.length)throw new Error('Pilih minimal satu pengurus.');const r=await api('buatAkunMassal',ids);m.close();toast(r.pesan);if(r.akun.length)lembarAkun(r.akun,'Lembar akun ('+r.akun.length+')',r.gagal);else toast('Tidak ada akun yang dibuat: '+(r.gagal[0]||{}).alasan,1);if(cur==='akun')refreshAkun()}}]});
}

/* ============ AKSI ============ */
Object.assign(ACT,{
  ltab:(d)=>{try{localStorage.setItem('idc_tab',d.t)}catch(e){}showLogin('',d.t)},
  lmasuk:()=>loginPengurus(),lupa:()=>lupaPassword(),lihatpw:(d,el)=>lihatPw(d.t,el),gsimpan:()=>simpanGanti(),
  gos:(d)=>goS(d.p),
  aun:async()=>{const r=await api('ubahUsernameSaya',Q('#a_pw1').value,val('a_un'));SB.username=r.username;toast(r.pesan);goS('akun','replace')},
  apw:async()=>{if(Q('#a_p1').value!==Q('#a_p2').value)throw new Error('Password baru dan pengulangannya tidak sama.');const r=await api('ubahPasswordSaya',Q('#a_p0').value,Q('#a_p1').value);toast(r.pesan);['a_p0','a_p1','a_p2'].forEach(i=>Q('#'+i).value='')},
  akbuat:akBuat,akmassal:akMassal,
  akreset:async(d)=>{const a=await ask('Reset password',`Password <b>${esc(d.n)}</b> akan direset. Semua sesi lamanya dicabut dan dibuat password sementara serta kode pemulihan baru.`,'Reset',1,'d');if(!a)return;const r=await api('resetAkunStruktur',d.id,a);toast(r.pesan);lembarAkun([r.akun],'Lembar akun (reset)');refreshAkun()},
  akstatus:async(d)=>{const a=await ask(d.s==='AKTIF'?'Aktifkan akun':'Nonaktifkan akun',esc(d.n),d.s==='AKTIF'?'Aktifkan':'Nonaktifkan',1,d.s==='AKTIF'?'p':'d');if(!a)return;const r=await api('setStatusAkunStruktur',d.id,d.s,a);toast(r.pesan);refreshAkun()}
});
ACT.logout=async()=>{try{await rpc({action:'logout',session:SESSION})}catch(e){}setSession('');setTipe('');boot=null;SB=null;try{google.accounts.id.disableAutoSelect()}catch(e){}showLogin('Anda sudah keluar.')};
ACT.reload=()=>location.reload();
window.addEventListener('error',e=>{try{toast('Kesalahan: '+e.message,1)}catch(x){}});
(async function start(){
  if(!CFG.API_URL||!CFG.CLIENT_ID){showDeny('Konfigurasi belum lengkap.','Isi API_URL dan CLIENT_ID pada berkas js/config.js.');return}
  if(SESSION){try{await enter();return}catch(e){if(e.code!=='SESSION')setSession('')}}
  showLogin();
})();
