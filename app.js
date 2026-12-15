/* Banco, imagens e calendário. */
const FMT=[['estatico','Estático'],['carrossel','Carrossel'],['reels','Reels'],['story','Story'],['marco','Data importante']];
const DEST=[['instagram','Instagram'],['tiktok','TikTok'],['whatsapp','WhatsApp'],['email','E-mail'],['site','Site']];
const STATUS=['Rascunho','Em análise','Aprovado','Agendado','Publicado'];
const MES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const DOW=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
/* Configuração do Firebase da festa (Configurações do projeto > Seus apps > Web) */
const FB_CONFIG={apiKey:"AIzaSyDGo41KFhQYS1UTYQfdjLLMES311TeELT0",authDomain:"calendario-festa-mbgrv.firebaseapp.com",projectId:"calendario-festa-mbgrv",storageBucket:"calendario-festa-mbgrv.firebasestorage.app",messagingSenderId:"656825668755",appId:"1:656825668755:web:371f191389e1a606602966"};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=iso(new Date());
const fmtName=k=>(FMT.find(f=>f[0]===k)||['',''])[1];
const destName=k=>(DEST.find(f=>f[0]===k)||['',k])[1];

let itens=[],guia=[],mood=[];
let posts=[],party={nome:'',data:'',desc:''};
let view=new Date();view.setDate(1);
let fFmt='all',fDest='all',q='';
let fdb=null,partyReady=false,lastErr=false,pending=0;
const meta={pend:false,cache:true};
const imgCache={},imgLoading={};

/* ---------- armazenamento ---------- */
function setSync(t,err){$('sync').className='sync'+(err?' err':'');$('sync').querySelector('span').textContent=t}
function refreshSync(){
  if(lastErr)return setSync('Não consegui salvar',true);
  const busy=pending>0||meta.pend;
  if(!navigator.onLine)return setSync(busy?'Sem internet. Envia quando voltar':'Sem internet',true);
  if(busy)return setSync('Salvando…');
  setSync(meta.cache?'Conectando…':'Salvo na nuvem');
}
/* Toda gravação passa por aqui. O Firestore guarda no aparelho na hora e envia assim que houver internet. */
function track(promise){
  pending++;refreshSync();
  return promise.then(()=>{lastErr=false},e=>{console.error(e);lastErr=true;toast('Não consegui salvar. Tente de novo.')}).finally(()=>{pending--;refreshSync()});
}
const newId=k=>k+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function savePost(p){const c={...p};delete c._dead;return track(fdb.collection('festa_posts').doc(p.id).set(c))}
function removeImg(key){if(key&&![...posts,...guia,...mood].some(x=>x.imgKey===key))track(fdb.collection('festa_imagens').doc(key).delete())}
const putDoc=(c,o)=>track(fdb.collection(c).doc(o.id).set({...o})),delDoc=(c,id)=>track(fdb.collection(c).doc(id).delete());
function removePost(id,key){track(fdb.collection('festa_posts').doc(id).delete());removeImg(key)}
function saveParty(){return track(fdb.collection('festa_config').doc('festa').set(party))}
const loadImgDoc=k=>{const r=fdb.collection('festa_imagens').doc(k);return r.get({source:'cache'}).then(s=>s.exists?s:r.get()).catch(()=>r.get())};
let imgT;
function imgSrc(p){
  const k=p.imgKey;if(!k)return '';
  if(imgCache[k])return imgCache[k];
  if(fdb&&!imgLoading[k]){imgLoading[k]=1;loadImgDoc(k).then(s=>{const d=s.exists&&s.data().data;if(d&&d.startsWith('data:')){imgCache[k]=d;clearTimeout(imgT);imgT=setTimeout(()=>{render();drawGuia();drawMood();if($('dlg').open)drawImg()},30)}}).catch(()=>{imgLoading[k]=0})}
  return '';
}
/* Guarda o original quando cabe no banco (mantém fundo transparente); senão, reduz. */
const imgSize=f=>new Promise(res=>{const im=new Image();im.onload=()=>{res({w:im.naturalWidth||600,h:im.naturalHeight||600});URL.revokeObjectURL(im.src)};im.onerror=()=>res(null);im.src=URL.createObjectURL(f)});
async function addImage(f){
  if(!f||!f.type.startsWith('image/')){toast('Escolha um arquivo de imagem');return null}
  const size=await imgSize(f);
  if(!size){toast('Este tipo de imagem não abre aqui. Use PNG, JPG ou WEBP.');return null}
  let data='';
  if(f.size<650000)data=await toDataURL(f);
  else for(const [m,q] of [[1600,.85],[1200,.8],[800,.7],[600,.6],[400,.5]]){const b=await shrink(f,m,q);if(!b)break;data=await toDataURL(b);if(data.length<900000)break}
  if(!data){toast('Não consegui ler esta imagem');return null}
  const key=newId('i');imgCache[key]=data;track(fdb.collection('festa_imagens').doc(key).set({data}));
  return {key,...size};
}

/* ---------- desenho ---------- */
function filtered(){return posts.filter(p=>(fFmt==='all'||p.formato===fFmt)&&(fDest==='all'||(p.destinos||[]).includes(fDest))&&(!q||(p.titulo+' '+(p.legenda||'')).toLowerCase().includes(q)))}
function monthKey(){return view.getFullYear()+'-'+pad(view.getMonth()+1)}
function render(){
  const mk=monthKey(),inMonth=posts.filter(p=>p.data.startsWith(mk));
  $('heroMonth').textContent=(MES[view.getMonth()]+' '+view.getFullYear()).toUpperCase();
  $('monthTitle').textContent=MES[view.getMonth()]+' '+view.getFullYear();
  $('heroTitle').textContent=party.nome||'Sua festa';
  $('logoName').textContent=party.nome?'| '+party.nome:'da festa';
  $('heroDesc').textContent=party.desc||(party.nome?'':'Clique em "Editar festa" para colocar o nome, a data e a ideia da comunicação.');
  $('total').textContent=inMonth.filter(p=>p.formato!=='marco').length;
  if(party.data){const diff=Math.round((new Date(party.data+'T12:00')-new Date(today+'T12:00'))/864e5);$('countWrap').hidden=false;$('count').textContent=diff>0?diff:diff===0?'Hoje':'Já foi';$('countLbl').textContent=diff>0?(diff===1?'dia para a festa':'dias para a festa'):diff===0?'é o dia da festa':'a festa foi em '+party.data.split('-').reverse().join('/')}else $('countWrap').hidden=true;
  // chips
  $('fmtChips').innerHTML=[['all','Todos'],...FMT.filter(f=>f[0]!=='marco')].map(([k,n])=>`<button type="button" data-f="${k}" class="${fFmt===k?'on':''}">${n} <b>${k==='all'?inMonth.filter(p=>p.formato!=='marco').length:inMonth.filter(p=>p.formato===k).length}</b></button>`).join('');
  // grade
  const list=filtered().filter(p=>p.data.startsWith(mk));
  const first=new Date(view.getFullYear(),view.getMonth(),1).getDay(),days=new Date(view.getFullYear(),view.getMonth()+1,0).getDate();
  let h=DOW.map(d=>`<div class="dow">${d.toUpperCase()}</div>`).join('');
  for(let i=0;i<first;i++)h+='<div class="day out"></div>';
  for(let d=1;d<=days;d++){
    const ds=mk+'-'+pad(d),items=list.filter(p=>p.data===ds).sort((a,b)=>(a.formato==='marco'?-1:0)-(b.formato==='marco'?-1:0));
    const isParty=party.data===ds;
    h+=`<div class="day${ds===today?' today':''}${isParty?' party':''}" data-day="${ds}" title="Adicionar publicação em ${d}/${view.getMonth()+1}"><span class="n">${d}</span>${isParty?'<span class="tag">DIA DA FESTA</span>':''}`;
    items.slice(0,2).forEach(p=>{const src=imgSrc(p),m=p.formato==='marco';
      h+=`<button type="button" class="post${m?' mark':''}" data-id="${esc(p.id)}">${src&&!m?`<img src="${esc(src)}" alt="">`:''}${!src&&!m?'<span class="ph"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/></svg></span>':''}<span class="dot s${p.status||0}" data-adv="${esc(p.id)}" title="${STATUS[p.status||0]}. Clique para avançar"><i></i></span><span class="t">${esc(p.titulo)}</span><span class="f">${m?'DATA IMPORTANTE':esc(fmtName(p.formato))}</span></button>`});
    if(items.length>2)h+=`<span class="more">+${items.length-2} mais</span>`;
    h+='</div>';
  }
  $('grid').innerHTML=h;
  $('legend').innerHTML='Status:'+STATUS.map((s,i)=>`<span class="st s${i}">${s}</span>`).join('')+'<span>Clique na bolinha do card para avançar.</span>';
  // lista
  const rows=list.slice().sort((a,b)=>a.data.localeCompare(b.data));
  $('rows').innerHTML=rows.length?rows.map(p=>{const d=new Date(p.data+'T12:00'),src=imgSrc(p);return `<button type="button" class="row" data-id="${esc(p.id)}"><div class="d">${pad(d.getDate())}<small>${DOW[d.getDay()].toUpperCase()}</small></div><div class="thumb">${src?`<img src="${esc(src)}" alt="">`:''}</div><div><div class="ti">${esc(p.titulo)}</div><div class="le">${esc(p.legenda||'Sem legenda')}</div><div class="ds">${esc(fmtName(p.formato))}${(p.destinos||[]).length?' · '+p.destinos.map(k=>esc(destName(k))+(k===p.principal?' ★':'')).join(', '):''}</div></div><span class="st s${p.status||0}">${STATUS[p.status||0]}</span></button>`}).join(''):`<div class="empty">${posts.length?'Nada neste mês com esses filtros.':'Nenhuma publicação ainda. Clique em um dia do calendário ou em "+ Nova publicação".'}</div>`;
}

/* ---------- modal ---------- */
let editing=null,draft={},lastSaved='',saveT,partyT,clickT,destPend=null;
function chips(el,items,sel,multi){el.innerHTML=items.map(([k,n])=>`<button type="button" class="opt${(multi?sel.includes(k):sel===k)?' on':''}${multi&&draft.principal===k?' main':''}" data-k="${k}">${n}</button>`).join('')}
function drawOpts(){chips($('fDest'),DEST,draft.destinos,true);chips($('fStatus'),STATUS.map((s,i)=>[String(i),s]),String(draft.status),false);drawImg()}
function drawImg(){const src=imgSrc(draft);$('dropIn').innerHTML=src?`<img src="${esc(src)}" alt=""><span class="hint">Clique para trocar</span>`:'<b>Arraste a imagem para cá</b>ou clique para escolher no computador<br><span class="hint">PNG, JPG, WEBP ou GIF</span>';$('rmImg').hidden=!src;$('imgBox').hidden=draft.formato==='marco'}
function open(p,date){
  if(!fdb)return toast('Ainda conectando ao banco. Tente em um instante.');
  editing=p||null;
  draft=p?{...p,destinos:[...(p.destinos||[])]}:{id:'',data:date||today,titulo:'',formato:'estatico',imgKey:'',link:'',legenda:'',destinos:[],principal:'',status:0,briefing:''};
  $('dlgTitle').textContent=p?'Editar publicação':'Nova publicação';
  $('fData').value=draft.data;$('fTitulo').value=draft.titulo;$('fLink').value=draft.link||'';$('fLegenda').value=draft.legenda||'';$('fBrief').value=draft.briefing||'';
  $('fFormato').innerHTML=FMT.map(([k,n])=>`<option value="${k}"${draft.formato===k?' selected':''}>${n}</option>`).join('');
  $('delBtn').hidden=!p;drawOpts();lastSaved=p?JSON.stringify(collect()):'';$('dlg').showModal();
}
async function takeFile(f){
  const d=draft,r=await addImage(f);
  if(!r||d._dead)return;
  const old=d.imgKey;d.imgKey=r.key;
  if(draft===d&&$('dlg').open){drawImg();commit()}else store(d);
  removeImg(old);
}
function shrink(f,max,qual){return new Promise(res=>{const im=new Image();im.onload=()=>{const s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas'),x=c.getContext('2d');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(im.src);c.toBlob(b=>{if(b&&b.type==='image/webp')return res(b);x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);c.toBlob(res,'image/jpeg',qual)},'image/webp',qual)};im.onerror=()=>res(null);im.src=URL.createObjectURL(f)})}
const toDataURL=b=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(b)});

/* Salva sozinho: cada mudança no formulário vai para o banco */
function collect(){
  const p={...draft,data:$('fData').value||draft.data,titulo:$('fTitulo').value.trim(),formato:$('fFormato').value,link:$('fLink').value.trim(),legenda:$('fLegenda').value,briefing:$('fBrief').value};
  if(p.principal&&!p.destinos.includes(p.principal))p.principal='';
  return p;
}
function store(d){
  if(!d.id)d.id=newId('p');
  const p={...d,destinos:[...d.destinos],titulo:d.titulo||'Sem título'};
  const i=posts.findIndex(x=>x.id===p.id);if(i>=0)posts[i]=p;else posts.push(p);
  render();savePost(p);syncItem(p);
}
function commit(){
  clearTimeout(saveT);
  if(draft._dead)return;
  if(destPend)destPend();
  const p=collect();
  if(!p.id&&!(p.titulo||p.link||p.legenda.trim()||p.briefing.trim()||p.imgKey||p.destinos.length))return;
  if(JSON.stringify(p)===lastSaved)return;
  Object.assign(draft,p);store(draft);lastSaved=JSON.stringify(collect());
  $('delBtn').hidden=false;
}
function later(){clearTimeout(saveT);saveT=setTimeout(commit,500)}
function commitParty(){
  clearTimeout(partyT);
  const n={nome:$('pNome').value.trim(),data:$('pData').value,desc:$('pDesc').value.trim()};
  if(n.nome===party.nome&&n.data===party.data&&n.desc===party.desc)return;
  if(n.data&&n.data!==party.data){view=new Date(n.data+'T12:00');view.setDate(1)}
  party=n;render();saveParty();
}
function flush(){if($('dlg').open)commit();if($('pdlg').open)commitParty();if($('gdlg').open)gCommit();saveNote()}

/* ---------- eventos ---------- */
$('grid').addEventListener('click',e=>{
  const adv=e.target.closest('[data-adv]');
  if(adv){e.stopPropagation();const p=posts.find(x=>x.id===adv.dataset.adv);if(p){p.status=((p.status||0)+1)%STATUS.length;render();savePost(p);toast(p.titulo+': '+STATUS[p.status])}return}
  const card=e.target.closest('.post');if(card)return open(posts.find(x=>x.id===card.dataset.id));
  const day=e.target.closest('[data-day]');if(day)open(null,day.dataset.day);
});
$('rows').addEventListener('click',e=>{const r=e.target.closest('.row');if(r)open(posts.find(x=>x.id===r.dataset.id))});
$('fmtChips').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){fFmt=b.dataset.f;render()}});
$('destSel').innerHTML='<option value="all">Todos os destinos</option>'+DEST.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
$('destSel').addEventListener('change',e=>{fDest=e.target.value;render()});
$('q').addEventListener('input',e=>{q=e.target.value.trim().toLowerCase();render()});
$('prev').addEventListener('click',()=>{view.setMonth(view.getMonth()-1);render()});
$('next').addEventListener('click',()=>{view.setMonth(view.getMonth()+1);render()});
document.addEventListener('keydown',e=>{if(tab!=='calendario'||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowLeft')$('prev').click();if(e.key==='ArrowRight')$('next').click()});
$('newBtn').addEventListener('click',()=>open(null,monthKey()===today.slice(0,7)?today:monthKey()+'-01'));
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
$('form').addEventListener('submit',e=>{e.preventDefault();$('dlg').close()});
$('form').addEventListener('input',later);
$('dlg').addEventListener('close',()=>{commit();if(draft.id&&!draft._dead){view=new Date(draft.data+'T12:00');view.setDate(1);render()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
window.addEventListener('pagehide',flush);
window.addEventListener('beforeunload',e=>{flush();if(pending>0){e.preventDefault();e.returnValue=''}});
window.addEventListener('online',refreshSync);window.addEventListener('offline',refreshSync);
$('fFormato').addEventListener('change',e=>{draft.formato=e.target.value;drawImg()});
$('fDest').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;if(destPend&&destPend.k!==k)destPend();clearTimeout(clickT);destPend=()=>{clearTimeout(clickT);destPend=null;draft.destinos=draft.destinos.includes(k)?draft.destinos.filter(x=>x!==k):[...draft.destinos,k];drawOpts()};destPend.k=k;clickT=setTimeout(()=>{destPend&&destPend();later()},220)});
$('fDest').addEventListener('dblclick',e=>{const b=e.target.closest('[data-k]');if(!b)return;clearTimeout(clickT);destPend=null;const k=b.dataset.k;if(!draft.destinos.includes(k))draft.destinos.push(k);draft.principal=draft.principal===k?'':k;drawOpts();later()});
$('fStatus').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){draft.status=+b.dataset.k;drawOpts();later()}});
const drop=$('drop');
drop.addEventListener('click',()=>$('file').click());
drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}});
drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over')});
drop.addEventListener('dragleave',()=>drop.classList.remove('over'));
drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('over');takeFile(e.dataTransfer.files[0])});
$('file').addEventListener('change',e=>{takeFile(e.target.files[0]);e.target.value=''});
$('rmImg').addEventListener('click',()=>{const k=draft.imgKey;draft.imgKey='';drawImg();commit();removeImg(k)});
let cYes=null;
function ask(t,fn){$('cTitle').textContent=t;cYes=fn;$('cdlg').returnValue='';$('cdlg').showModal()}
$('cdlg').addEventListener('close',()=>{const fn=cYes;cYes=null;if($('cdlg').returnValue==='yes'&&fn)fn()});
$('delBtn').addEventListener('click',()=>ask('Excluir esta publicação?',()=>{if(!draft.id)return;const id=draft.id,key=draft.imgKey;draft._dead=true;clearTimeout(saveT);posts=posts.filter(x=>x.id!==id);$('dlg').close();render();drawCheck();removePost(id,key)}));
function openParty(){if(!partyReady)return toast('Ainda conectando ao banco. Tente em um instante.');$('pNome').value=party.nome;$('pData').value=party.data;$('pDesc').value=party.desc;$('pdlg').showModal()}
$('editParty').addEventListener('click',openParty);$('logo').addEventListener('click',openParty);
$('pform').addEventListener('submit',e=>{e.preventDefault();$('pdlg').close()});
$('pform').addEventListener('input',()=>{clearTimeout(partyT);partyT=setTimeout(commitParty,500)});
$('pdlg').addEventListener('close',commitParty);
let tt;function toast(t){const el=$('toast');el.textContent=t;el.style.display='block';clearTimeout(tt);tt=setTimeout(()=>el.style.display='none',2200)}

