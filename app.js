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
let inverso=false;try{inverso=localStorage.getItem('festa_ordem')==='inversa'}catch{}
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
function removeImg(key){if(key&&![...posts,...guia,...mood].some(x=>x.imgKey===key||(x.slides||[]).some(s=>s.imgKey===key)))track(fdb.collection('festa_imagens').doc(key).delete())}
const putDoc=(c,o)=>track(fdb.collection(c).doc(o.id).set({...o})),delDoc=(c,id)=>track(fdb.collection(c).doc(id).delete());
function removePost(id,keys){track(fdb.collection('festa_posts').doc(id).delete());for(const k of new Set(keys))removeImg(k)}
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
function filtered(){return posts.filter(p=>(fFmt==='all'||p.formato===fFmt)&&(fDest==='all'||(p.destinos||[]).includes(fDest))&&(!q||(p.titulo+' '+(p.legenda||'')+' '+laminas(p).map(s=>s.texto).join(' ')).toLowerCase().includes(q)))}
/* Em dezembro de 2026 o calendário começa no dia 25. Um dia anterior só aparece se tiver algo salvo, para nada ficar escondido. */
const COMECO={'2026-12':25};
function monthKey(){return view.getFullYear()+'-'+pad(view.getMonth()+1)}
/* Espaços do dia: cada imagem fica onde foi colocada (pos); sem pos, vai para o primeiro livre. Passou de 3, abre outra fileira no mesmo dia. */
function vagas(ds){
  const l=posts.filter(p=>p.data===ds&&p.formato!=='marco').sort((a,b)=>a.id<b.id?-1:1),v=[],resto=[];
  for(const p of l)if(p.pos>=0&&!v[p.pos])v[p.pos]=p;else resto.push(p);
  for(const p of resto){let i=0;while(v[i])i++;v[i]=p}
  return Array.from({length:Math.max(3,Math.ceil(v.length/3)*3)},(_,i)=>v[i]||null);
}
/* Carrossel: slides guarda imagem e texto de cada uma; qtd diz quantas valem. Diminuir a quantidade só esconde, não apaga. A capa (imgKey) é sempre a primeira. */
const laminas=p=>p.formato==='carrossel'?(p.slides||[]).slice(0,p.qtd||0):[];
const slideEm={};
/* Espaço do link no card: campo para colar; com link salvo, mostra o site e abre em outra aba */
let lkEd='',gridH=null,apertado=false,adiado=false;
function linkHTML(p){
  const u=url(p.link);
  return u&&lkEd!==p.id?`<div class="lk"><a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer" title="${esc(u.href)}">${esc(site(u))} ↗</a><button type="button" data-lk="${esc(p.id)}" aria-label="Trocar o link" title="Trocar o link">✎</button></div>`
    :`<div class="lk"><input type="url" data-lki="${esc(p.id)}" value="${esc(p.link||'')}" placeholder="Cole o link" aria-label="Link da imagem" autocomplete="off"></div>`;
}
function saveLink(el){
  const p=posts.find(x=>x.id===el.dataset.lki);if(!p)return;
  const v=el.value.trim();if(v===(p.link||''))return;
  p.link=v;gridH=null;savePost(p);
  toast(!v?'Link tirado':url(v)?'Link salvo':'Este link parece incompleto. Confira.');
}
/* Só redesenha se algo mudou, nunca no meio de um clique, e sem tirar a pessoa do campo do link */
function pintaGrid(h){
  if(h===gridH)return;
  if(apertado){adiado=true;return}
  const g=$('grid'),a=document.activeElement,k=a&&g.contains(a)&&a.dataset.lki,v=k&&a.value;
  gridH=null;if(k)a.dataset.lki='';
  g.innerHTML=h;gridH=h;
  const n=k&&g.querySelector(`[data-lki="${CSS.escape(k)}"]`);if(n){n.value=v;n.focus({preventScroll:true})}
}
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
  // feed: uma linha por dia, três espaços por linha
  const list=filtered().filter(p=>p.data.startsWith(mk)),ok=new Set(list.map(p=>p.id)),filtro=fFmt!=='all'||fDest!=='all'||!!q;
  const days=new Date(view.getFullYear(),view.getMonth()+1,0).getDate();
  const ini=COMECO[mk]||1;
  $('ordem').textContent=inverso?`Dias: ${days} → ${ini}`:`Dias: ${ini} → ${days}`;
  let h='';
  for(let n=1;n<=days;n++){
    const d=inverso?days+1-n:n;
    const ds=mk+'-'+pad(d),isParty=party.data===ds,marcos=list.filter(p=>p.data===ds&&p.formato==='marco'),vs=vagas(ds).map(p=>p&&ok.has(p.id)?p:null),tem=vs.some(Boolean);
    if((filtro||d<ini)&&!tem&&!marcos.length)continue;
    const quando=d+' de '+MES[view.getMonth()].toLowerCase();
    h+=`<div class="dia${tem?'':' vazio'}${ds===today?' today':''}${isParty?' party':''}" data-day="${ds}"><div class="dl"><b>${d}</b><small>${DOW[new Date(ds+'T12:00').getDay()].toUpperCase()}</small>${ds===today?'<span class="tag">HOJE</span>':''}${isParty?'<span class="tag">DIA DA FESTA</span>':''}${marcos.map(p=>`<button type="button" class="marco" data-id="${esc(p.id)}">${esc(p.titulo)}</button>`).join('')}</div><div class="tres">${vs.map((p,i)=>{
      if(!p)return filtro?'<span></span>':`<button type="button" class="vaga" data-vaga="${i}" aria-label="Adicionar imagem em ${quando}, espaço ${i+1}">+</button>`;
      const ls=laminas(p),n=ls.length,at=n?(slideEm[p.id]||0)%n:0,src=imgSrc(n?ls[at]:p),txt=at?ls[at].texto:p.titulo==='Sem título'?'':p.titulo;
      return `<div class="cel"><div class="quad"><button type="button" class="post" data-id="${esc(p.id)}">${src?`<img src="${esc(src)}" alt="">`:'<span class="ph"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/></svg></span>'}<span class="dot s${p.status||0}" data-adv="${esc(p.id)}" title="${STATUS[p.status||0]}. Clique para avançar"><i></i></span>${txt?`<span class="t">${esc(txt)}</span>`:''}<span class="f">${esc(fmtName(p.formato))}${n?` ${at+1}/${n}`:''}</span></button>${n>1?`<button type="button" class="gira a" data-gira="-1" data-de="${esc(p.id)}" aria-label="Imagem anterior">‹</button><button type="button" class="gira p" data-gira="1" data-de="${esc(p.id)}" aria-label="Próxima imagem">›</button>`:''}</div>${linkHTML(p)}</div>`}).join('')}</div></div>`;
  }
  pintaGrid(h||'<div class="empty">Nada neste mês com esses filtros.</div>');
  $('legend').innerHTML='Status:'+STATUS.map((s,i)=>`<span class="st s${i}">${s}</span>`).join('')+'<span>Clique na bolinha do card para avançar.</span>';
  // lista
  const rows=list.slice().sort((a,b)=>a.data.localeCompare(b.data)*(inverso?-1:1));
  $('rows').innerHTML=rows.length?rows.map(p=>{const d=new Date(p.data+'T12:00'),src=imgSrc(p);return `<button type="button" class="row" data-id="${esc(p.id)}"><div class="d">${pad(d.getDate())}<small>${DOW[d.getDay()].toUpperCase()}</small></div><div class="thumb">${src?`<img src="${esc(src)}" alt="">`:''}</div><div><div class="ti">${esc(p.titulo)}</div><div class="le">${esc(p.legenda||'Sem legenda')}</div><div class="ds">${esc(fmtName(p.formato))}${(p.destinos||[]).length?' · '+p.destinos.map(k=>esc(destName(k))+(k===p.principal?' ★':'')).join(', '):''}</div></div><span class="st s${p.status||0}">${STATUS[p.status||0]}</span></button>`}).join(''):`<div class="empty">${posts.length?'Nada neste mês com esses filtros.':'Nenhuma publicação ainda. Clique em um + do calendário ou em "+ Nova publicação".'}</div>`;
}

/* ---------- modal ---------- */
let editing=null,draft={},lastSaved='',saveT,partyT,clickT,destPend=null;
function chips(el,items,sel,multi){el.innerHTML=items.map(([k,n])=>`<button type="button" class="opt${(multi?sel.includes(k):sel===k)?' on':''}${multi&&draft.principal===k?' main':''}" data-k="${k}">${n}</button>`).join('')}
function drawOpts(){chips($('fDest'),DEST,draft.destinos,true);chips($('fStatus'),STATUS.map((s,i)=>[String(i),s]),String(draft.status),false);drawImg()}
function drawImg(){const src=imgSrc(draft);$('dropIn').innerHTML=src?`<img src="${esc(src)}" alt=""><span class="hint">Clique para trocar</span>`:'<b>Arraste a imagem para cá</b>ou clique para escolher no computador<br><span class="hint">PNG, JPG, WEBP ou GIF</span>';$('rmImg').hidden=!src;const car=draft.formato==='carrossel';$('imgBox').hidden=draft.formato==='marco'||car;$('carBox').hidden=!car;if(car)drawCar()}
/* carrossel do formulário: um bloco de texto por imagem */
const MAXCAR=20;let carDe=null,carQ=0,carI=0;
function ajustaSlides(d){
  if(!d.qtd)d.qtd=3;
  const l=d.slides||(d.slides=[]);while(l.length<d.qtd)l.push({imgKey:'',texto:''});
  l[0].imgKey=d.imgKey||'';
}
function drawCar(){
  ajustaSlides(draft);const t=$('carT'),l=laminas(draft);
  if(carDe!==draft||carQ!==draft.qtd){
    const at=carDe===draft?Math.min(carAt(),draft.qtd-1):0;carDe=draft;carQ=draft.qtd;$('carN').value=draft.qtd;
    t.innerHTML=l.map((s,i)=>`<div class="lam" data-i="${i}"><button type="button" class="limg" aria-label="Escolher a imagem ${i+1}"></button><div class="ltx"><label>TEXTO DA IMAGEM ${i+1}<textarea class="in" data-tx="${i}" placeholder="O que vai escrito nesta imagem">${esc(s.texto)}</textarea></label><button type="button" class="sec" data-tira="${i}">Tirar imagem</button></div></div>`).join('');
    $('carD').innerHTML=l.map((s,i)=>`<button type="button" data-vai="${i}" aria-label="Ir para a imagem ${i+1}"></button>`).join('');
    requestAnimationFrame(()=>{t.scrollLeft=at*t.clientWidth;carPos()});
  }
  l.forEach((s,i)=>{const src=imgSrc(s),b=t.children[i].querySelector('.limg'),k=s.imgKey?(src?s.imgKey:'espera'):'vazio';
    if(b.dataset.k!==k){b.dataset.k=k;b.innerHTML=src?`<img src="${esc(src)}" alt="">`:k==='espera'?'<span>Carregando…</span>':`<span><b>+ Imagem ${i+1}</b>Clique ou solte aqui</span>`}
    t.children[i].querySelector('[data-tira]').hidden=!s.imgKey});
  carPos();
}
const carAt=()=>{const t=$('carT');return t.clientWidth?Math.round(t.scrollLeft/t.clientWidth):0};
function carPos(){const a=carAt();$('carP').textContent=`Imagem ${a+1} de ${draft.qtd}`;[...$('carD').children].forEach((b,i)=>b.classList.toggle('on',i===a))}
function carVai(i){const n=draft.qtd,t=$('carT');t.scrollTo({left:((i+n)%n)*t.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
async function carSolta(i,files){
  const d=draft;let alvo=i;
  for(const f of files){
    if(alvo>=MAXCAR){toast('O carrossel vai até '+MAXCAR+' imagens');break}
    const r=await addImage(f);if(d._dead)return;if(!r)continue;
    if(alvo>=d.qtd)d.qtd=alvo+1;ajustaSlides(d);
    const old=d.slides[alvo].imgKey;d.slides[alvo].imgKey=r.key;if(!alvo)d.imgKey=r.key;
    if(draft===d&&$('dlg').open){drawCar();commit()}else store(d);
    removeImg(old);
    alvo++;while(alvo<d.qtd&&d.slides[alvo].imgKey)alvo++;
  }
}
const novo=(date,pos)=>({id:'',data:date||today,titulo:'',formato:'estatico',imgKey:'',link:'',legenda:'',destinos:[],principal:'',status:0,briefing:'',...(pos>=0?{pos}:{})});
function open(p,date,pos){
  if(!fdb)return toast('Ainda conectando ao banco. Tente em um instante.');
  editing=p||null;
  draft=p?{...p,destinos:[...(p.destinos||[])],...(p.slides?{slides:p.slides.map(s=>({...s}))}:{})}:novo(date,pos);
  $('dlgTitle').textContent=p?'Editar publicação':'Nova publicação';
  $('fData').value=draft.data;$('fTitulo').value=draft.titulo;$('fLink').value=draft.link||'';$('fLegenda').value=draft.legenda||'';$('fBrief').value=draft.briefing||'';
  $('fFormato').innerHTML=FMT.map(([k,n])=>`<option value="${k}"${draft.formato===k?' selected':''}>${n}</option>`).join('');
  $('delBtn').hidden=!p;drawOpts();lastSaved=p?JSON.stringify(collect()):'';$('dlg').showModal();
}
async function takeFile(f){
  const d=draft,r=await addImage(f);
  if(!r||d._dead)return;
  const old=d.imgKey;d.imgKey=r.key;if(d.slides)d.slides[0].imgKey=r.key;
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
  const p={...d,destinos:[...d.destinos],...(d.slides?{slides:d.slides.map(s=>({...s}))}:{}),titulo:d.titulo||'Sem título'};
  const i=posts.findIndex(x=>x.id===p.id);if(i>=0)posts[i]=p;else posts.push(p);
  render();savePost(p);syncItem(p);
}
function commit(){
  clearTimeout(saveT);
  if(draft._dead)return;
  if(destPend)destPend();
  const p=collect();
  if(!p.id&&!(p.titulo||p.link||p.legenda.trim()||p.briefing.trim()||p.imgKey||p.destinos.length||(p.slides||[]).some(s=>s.imgKey||s.texto.trim())))return;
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
function flush(){const a=document.activeElement;if(a&&a.dataset.lki)saveLink(a);if($('dlg').open)commit();if($('pdlg').open)commitParty();if($('gdlg').open)gCommit();saveNote()}

/* ---------- eventos ---------- */
$('grid').addEventListener('click',e=>{
  const adv=e.target.closest('[data-adv]');
  if(adv){e.stopPropagation();const p=posts.find(x=>x.id===adv.dataset.adv);if(p){p.status=((p.status||0)+1)%STATUS.length;render();savePost(p);toast(p.titulo+': '+STATUS[p.status])}return}
  const gi=e.target.closest('[data-gira]');
  if(gi){const id=gi.dataset.de,d=gi.dataset.gira,n=laminas(posts.find(x=>x.id===id)||{}).length;if(!n)return;slideEm[id]=((slideEm[id]||0)+ +d+n)%n;apertado=false;render();$('grid').querySelector(`[data-de="${CSS.escape(id)}"][data-gira="${d}"]`)?.focus({preventScroll:true});return}
  const lk=e.target.closest('[data-lk]');if(lk){const p=posts.find(x=>x.id===lk.dataset.lk);if(!p)return;lkEd=p.id;gridH=null;const c=lk.closest('.lk'),b=c.parentNode;c.outerHTML=linkHTML(p);const i=b.querySelector('[data-lki]');i.focus();return i.select()}
  const card=e.target.closest('[data-id]');if(card)return open(posts.find(x=>x.id===card.dataset.id));
  const v=e.target.closest('[data-vaga]');if(v)open(null,v.closest('[data-day]').dataset.day,+v.dataset.vaga);
});
$('grid').addEventListener('focusout',e=>{
  const el=e.target,id=el.dataset.lki;if(!id||!document.hasFocus())return;
  saveLink(el);if(lkEd===id)lkEd='';
  const p=posts.find(x=>x.id===id);gridH=null;
  if(p&&url(p.link))setTimeout(()=>{const c=el.isConnected&&el.closest('.lk');if(c)c.outerHTML=linkHTML(p)});
});
$('grid').addEventListener('keydown',e=>{if(e.target.dataset.lki&&e.key==='Enter'){e.preventDefault();e.target.blur()}});
$('grid').addEventListener('paste',e=>{const el=e.target;if(el.dataset.lki)setTimeout(()=>{if(url(el.value))el.blur()})});
document.addEventListener('pointerdown',()=>{apertado=true},true);
for(const t of ['pointerup','pointercancel','dragend'])document.addEventListener(t,()=>setTimeout(()=>{apertado=false;if(adiado){adiado=false;render()}},30),true);
/* Soltar imagens direto no dia: a primeira fica no espaço escolhido, as outras nos próximos livres */
async function soltar(ds,pos,files){
  if(!fdb)return toast('Ainda conectando ao banco. Tente em um instante.');
  for(const f of files){
    const r=await addImage(f);if(!r)continue;
    const v=vagas(ds);let i=Math.max(0,pos);while(v[i])i++;
    store({...novo(ds,i),imgKey:r.key});
  }
}
const alvoFeed=e=>{const el=e&&e.target.closest('.vaga,.dia');for(const x of $('grid').querySelectorAll('.over'))if(x!==el)x.classList.remove('over');if(el)el.classList.add('over')};
$('grid').addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();alvoFeed(e)}});
$('grid').addEventListener('dragleave',e=>{if(!$('grid').contains(e.relatedTarget))alvoFeed()});
$('grid').addEventListener('drop',e=>{
  const d=e.target.closest('[data-day]'),v=e.target.closest('[data-vaga]'),fs=[...e.dataTransfer.files];alvoFeed();
  if(d&&fs.length){e.preventDefault();soltar(d.dataset.day,v?+v.dataset.vaga:0,fs)}
});
$('rows').addEventListener('click',e=>{const r=e.target.closest('.row');if(r)open(posts.find(x=>x.id===r.dataset.id))});
$('fmtChips').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){fFmt=b.dataset.f;render()}});
$('destSel').innerHTML='<option value="all">Todos os destinos</option>'+DEST.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
$('destSel').addEventListener('change',e=>{fDest=e.target.value;render()});
$('q').addEventListener('input',e=>{q=e.target.value.trim().toLowerCase();render()});
$('ordem').addEventListener('click',()=>{inverso=!inverso;try{localStorage.setItem('festa_ordem',inverso?'inversa':'normal')}catch{}render()});
$('prev').addEventListener('click',()=>{view.setMonth(view.getMonth()-1);render()});
$('next').addEventListener('click',()=>{view.setMonth(view.getMonth()+1);render()});
document.addEventListener('keydown',e=>{if(tab!=='calendario'||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowLeft')$('prev').click();if(e.key==='ArrowRight')$('next').click()});
$('newBtn').addEventListener('click',()=>{const mk=monthKey(),d=mk+'-'+pad(COMECO[mk]||1);open(null,mk===today.slice(0,7)&&today>d?today:d)});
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
$('rmImg').addEventListener('click',()=>{const k=draft.imgKey;draft.imgKey='';if(draft.slides)draft.slides[0].imgKey='';drawImg();commit();removeImg(k)});
$('carN').innerHTML=Array.from({length:MAXCAR-1},(_,i)=>`<option value="${i+2}">${i+2} imagens</option>`).join('');
$('carN').addEventListener('change',e=>{draft.qtd=+e.target.value;drawCar();later()});
$('carT').addEventListener('input',e=>{const i=e.target.dataset.tx;if(i)draft.slides[i].texto=e.target.value});
$('carT').addEventListener('scroll',carPos);
$('carT').addEventListener('click',e=>{
  if(e.target.closest('.limg')){carI=+e.target.closest('.lam').dataset.i;return $('carFile').click()}
  const b=e.target.closest('[data-tira]');if(!b)return;
  const i=+b.dataset.tira,k=draft.slides[i].imgKey;draft.slides[i].imgKey='';if(!i)draft.imgKey='';drawCar();commit();removeImg(k);
});
$('carT').addEventListener('dragover',e=>e.preventDefault());
$('carT').addEventListener('drop',e=>{const l=e.target.closest('.lam'),f=[...e.dataTransfer.files];if(l&&f.length){e.preventDefault();carSolta(+l.dataset.i,f)}});
$('carFile').addEventListener('change',e=>{const f=[...e.target.files];e.target.value='';if(f.length)carSolta(carI,f)});
$('carA').addEventListener('click',()=>carVai(carAt()-1));$('carS').addEventListener('click',()=>carVai(carAt()+1));
$('carD').addEventListener('click',e=>{const b=e.target.closest('[data-vai]');if(b)carVai(+b.dataset.vai)});
let cYes=null;
function ask(t,fn){$('cTitle').textContent=t;cYes=fn;$('cdlg').returnValue='';$('cdlg').showModal()}
$('cdlg').addEventListener('close',()=>{const fn=cYes;cYes=null;if($('cdlg').returnValue==='yes'&&fn)fn()});
$('delBtn').addEventListener('click',()=>ask('Excluir esta publicação?',()=>{if(!draft.id)return;const id=draft.id,keys=[draft.imgKey,...(draft.slides||[]).map(s=>s.imgKey)];draft._dead=true;clearTimeout(saveT);posts=posts.filter(x=>x.id!==id);$('dlg').close();render();drawCheck();removePost(id,keys)}));
function openParty(){if(!partyReady)return toast('Ainda conectando ao banco. Tente em um instante.');$('pNome').value=party.nome;$('pData').value=party.data;$('pDesc').value=party.desc;$('pdlg').showModal()}
$('editParty').addEventListener('click',openParty);$('logo').addEventListener('click',openParty);
$('pform').addEventListener('submit',e=>{e.preventDefault();$('pdlg').close()});
$('pform').addEventListener('input',()=>{clearTimeout(partyT);partyT=setTimeout(commitParty,500)});
$('pdlg').addEventListener('close',commitParty);
let tt;function toast(t){const el=$('toast');el.textContent=t;el.style.display='block';clearTimeout(tt);tt=setTimeout(()=>el.style.display='none',2200)}

