/* Checklist, Identidade visual e Moodboard. Usa as funções de app.js (banco, imagens, calendário). */

/* ---------- abas ---------- */
const TABS=['calendario','checklist','identidade','moodboard'];
let tab='calendario';
function setHTML(el,h){if(el._h!==h){el._h=h;el.innerHTML=h}}
function showTab(t){
  endNote();tab=TABS.includes(t)?t:'calendario';
  document.querySelectorAll('[data-page]').forEach(e=>e.hidden=e.dataset.page!==tab);
  document.querySelectorAll('#nav [data-tab]').forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false');if(on)$('nav').scrollLeft+=b.getBoundingClientRect().left-$('nav').getBoundingClientRect().left-40});
  if(tab==='moodboard'){drawMood();if(!fitted&&mood.length)fit()}
}
$('nav').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)location.hash=b.dataset.tab});
window.addEventListener('hashchange',()=>{showTab(location.hash.slice(1));scrollTo(0,0)});
const ready=()=>{if(fdb)return true;toast('Ainda conectando ao banco. Tente em um instante.');return false};
const upsert=(arr,o)=>{const i=arr.findIndex(x=>x.id===o.id);if(i>=0)arr[i]=o;else arr.push(o)};
const byOrder=(a,b)=>(a.ordem||0)-(b.ordem||0);

/* ---------- checklist ---------- */
const diffDays=d=>Math.round((new Date(d+'T12:00')-new Date(iso(new Date())+'T12:00'))/864e5);
const brDate=d=>d.split('-').reverse().join('/');
function drawCheck(){
  const done=itens.filter(i=>i.feito).length,n=party.data?diffDays(party.data):-1;
  $('ckLead').textContent=(n<0?'':n===0?'A festa é hoje. ':n===1?'Falta 1 dia para a festa. ':`Faltam ${n} dias para a festa. `)+'Coloque a data de cada coisa para ver quantos dias faltam e jogue no calendário o que vai ser publicado.';
  const sorted=[...itens].sort((a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||byOrder(a,b)),todo=sorted.filter(i=>!i.feito);
  const groups=[
    ['Atrasado',todo.filter(i=>i.data&&diffDays(i.data)<0)],
    ['Próximos 7 dias',todo.filter(i=>i.data&&diffDays(i.data)>=0&&diffDays(i.data)<=7)],
    ['Mais para frente',todo.filter(i=>i.data&&diffDays(i.data)>7)],
    ['Sem data',todo.filter(i=>!i.data)],
    ['Feito',sorted.filter(i=>i.feito)]];
  const row=i=>{
    const k=i.data?diffDays(i.data):null,inCal=i.postId&&posts.some(p=>p.id===i.postId);
    const left=k===null?'<span>sem data</span>':i.feito?`<span>${brDate(i.data).slice(0,5)}</span>`:k===0?'<b>Hoje</b>':`<span>${k<0?'atrasado':k===1?'falta':'faltam'}</span><b>${Math.abs(k)}</b><span>${Math.abs(k)===1?'dia':'dias'}</span>`;
    return `<div class="it${i.feito?' ok':''}${!i.feito&&k!==null&&k<0?' late':''}"><button class="ck" type="button" data-ck="${esc(i.id)}" aria-label="${i.feito?'Desmarcar':'Marcar como feito'}"><i>✓</i></button><div class="left">${left}</div><button class="body" type="button" data-ed="${esc(i.id)}"><div class="ti">${esc(i.titulo)}</div><div class="le">${[i.data?brDate(i.data):'',i.nota].filter(Boolean).map(esc).join(' | ')}</div></button><button class="sec" type="button" data-cal="${esc(i.id)}">${inCal?'Ver no calendário':'Jogar no calendário'}</button></div>`};
  setHTML($('ckList'),itens.length?`<div class="prog"><span>${done} de ${itens.length} ${itens.length===1?'feito':'feitos'}</span><div><i style="width:${done/itens.length*100}%"></i></div></div>`+groups.filter(g=>g[1].length).map(([t,l])=>`<h2 class="grp">${t}</h2>`+l.map(row).join('')).join(''):'<div class="empty" style="margin-top:16px">Nada na lista ainda. Escreva o primeiro item acima.</div>');
}
$('ckAdd').addEventListener('submit',e=>{
  e.preventDefault();if(!ready())return;
  const t=$('ckT').value.trim();if(!t)return $('ckT').focus();
  const o={id:newId('c'),titulo:t,data:$('ckD').value,nota:'',feito:false,postId:'',ordem:Date.now()};
  upsert(itens,o);putDoc('festa_itens',o);$('ckT').value='';$('ckD').value='';$('ckT').focus();drawCheck();
});
$('ckList').addEventListener('click',e=>{
  const b=e.target.closest('[data-ck],[data-ed],[data-cal]');if(!b||!ready())return;
  const i=itens.find(x=>x.id===(b.dataset.ck||b.dataset.ed||b.dataset.cal));if(!i)return;
  if(b.dataset.ck){i.feito=!i.feito;putDoc('festa_itens',i);return drawCheck()}
  if(b.dataset.ed)return gOpen('item',i);
  const p=posts.find(x=>x.id===i.postId);
  if(p){view=new Date(p.data+'T12:00');view.setDate(1);render();location.hash='calendario';return open(p)}
  if(!i.data){toast('Escolha a data para jogar no calendário');gOpen('item',i);return $('gf-data').focus()}
  const n={id:newId('p'),data:i.data,titulo:i.titulo,formato:'estatico',imgKey:'',link:'',legenda:'',destinos:[],principal:'',status:0,briefing:i.nota||''};
  i.postId=n.id;putDoc('festa_itens',i);posts.push(n);render();savePost(n);drawCheck();toast('No calendário em '+brDate(n.data));
});
/* Mudou no calendário: acerta o item do checklist */
function syncItem(p){
  const it=itens.find(x=>x.postId===p.id);
  if(it&&(it.titulo!==p.titulo||it.data!==p.data)){it.titulo=p.titulo;it.data=p.data;putDoc('festa_itens',it)}
  drawCheck();
}

/* ---------- janela de edição do checklist e da identidade ---------- */
const KIND={
  item:{n:'Item do checklist',f:[['titulo','O QUE É'],['data','DATA','date'],['nota','OBSERVAÇÃO','area']]},
  fonte:{n:'Fonte',f:[['fonte','NOME NO GOOGLE FONTS','','Ex: Anton'],['arquivo','OU ARQUIVO DA FONTE','font'],['uso','ONDE USA','sel',['Título','Subtítulo','Texto','Detalhe']],['peso','PESO','sel',['Normal','Negrito']],['amostra','TEXTO DE EXEMPLO','','Se ficar vazio, usa o nome da festa']]},
  cor:{n:'Cor',f:[['hex','COR','cor'],['nome','NOME','','Ex: Preto da festa'],['uso','ONDE USA','','Ex: Fundo dos flyers']]},
  ilustracao:{n:'Ilustração',f:[['titulo','NOME'],['nota','OBSERVAÇÃO','area']]},
  referencia:{n:'Referência',f:[['titulo','APLICAÇÃO','','Ex: Flyer, ingresso, palco, camiseta'],['link','LINK','','https://'],['nota','O QUE TEM DE BOM AQUI','area']]}
};
let gk='',gi=null,gNew=false,gT;
const gCol=()=>gk==='item'?'festa_itens':'festa_guia';
function gOpen(k,o){
  if(!ready())return;
  gk=k;gNew=!o;
  gi=o?{...o}:{id:newId('g'),secao:k,ordem:Date.now(),...(k==='cor'?{hex:'#000000',nome:'',uso:''}:{fonte:'',uso:'Título',peso:'Normal',amostra:''})};
  $('gTitle').textContent=KIND[k].n;
  const field=([f,l,t,x])=>{
    const v=esc(gi[f]||'');
    if(t==='font')return `<div class="lab">${l}<div class="opts"><button class="opt" type="button" id="gFont">${gi.imgKey?'Trocar arquivo':'Enviar .ttf, .otf ou .woff'}</button><span class="hint" id="gFontN" style="align-self:center">${v}</span></div></div>`;
    if(t==='cor')return `<label>${l}<div style="display:flex;gap:10px"><input type="color" class="pickc" id="gf-pick" value="${v}" aria-label="Escolher cor"><input class="in" id="gf-hex" value="${v}" maxlength="7" spellcheck="false" aria-label="Código da cor"></div></label>`;
    if(t==='area')return `<label>${l}<textarea class="in" id="gf-${f}">${v}</textarea></label>`;
    if(t==='sel')return `<label>${l}<select class="in" id="gf-${f}">${x.map(n=>`<option${gi[f]===n?' selected':''}>${n}</option>`).join('')}</select></label>`;
    return `<label>${l}<input class="in" id="gf-${f}" type="${t||'text'}" value="${v}" placeholder="${esc(x||'')}"></label>`};
  $('gFields').innerHTML=KIND[k].f.map(field).join('')+(/^https?:\/\//i.test(gi.link||'')?`<a href="${esc(gi.link)}" target="_blank" rel="noopener" style="color:inherit;font-weight:600">Abrir link</a>`:'');
  $('gDel').hidden=gNew;document.querySelectorAll('[data-mv]').forEach(b=>b.hidden=gNew||k==='item');
  $('gdlg').showModal();
}
function readHex(v,old){
  v=v.replace('#','');if(/^[0-9a-f]{3}$/i.test(v))v=v.replace(/./g,'$&$&');
  return /^[0-9a-f]{6}$/i.test(v)?'#'+v.toUpperCase():old;
}
function gCommit(force){
  clearTimeout(gT);if(!gi)return;
  const n={...gi};
  for(const [f,,t] of KIND[gk].f){
    const el=$('gf-'+f);if(!el)continue;
    let v=el.value.trim();if(t==='cor')v=readHex(v,gi[f]);
    if(gk==='item'&&f==='titulo'&&!v)v=gi.titulo;
    n[f]=v;
  }
  if(gk==='fonte'&&!n.fonte&&!n.imgKey&&!n.amostra)return;
  if(gNew&&gk==='cor'&&!force&&!n.nome&&!n.uso&&n.hex==='#000000')return;
  if(!gNew&&JSON.stringify(n)===JSON.stringify(gi))return;
  gi=n;gNew=false;$('gDel').hidden=false;upsert(gk==='item'?itens:guia,{...n});putDoc(gCol(),n);
  if(gk!=='item')return drawGuia();
  const p=posts.find(x=>x.id===n.postId);
  if(p&&n.data&&(p.titulo!==n.titulo||p.data!==n.data)){p.titulo=n.titulo;p.data=n.data;savePost(p);render()}
  drawCheck();
}
$('gform').addEventListener('input',e=>{
  if(e.target.id==='gf-pick')$('gf-hex').value=e.target.value.toUpperCase();
  if(e.target.id==='gf-hex')$('gf-pick').value=readHex(e.target.value.trim(),$('gf-pick').value);
  clearTimeout(gT);gT=setTimeout(gCommit,500);
});
$('gform').addEventListener('submit',e=>{e.preventDefault();gCommit(true);$('gdlg').close()});
$('gdlg').addEventListener('close',()=>{gCommit();gi=null});
$('gDel').addEventListener('click',()=>ask('Excluir este item?',()=>{
  const o=gi,c=gCol();if(!o)return;clearTimeout(gT);gi=null;
  if(gk==='item')itens=itens.filter(x=>x.id!==o.id);else guia=guia.filter(x=>x.id!==o.id);
  $('gdlg').close();delDoc(c,o.id);removeImg(o.imgKey);drawCheck();drawGuia();
}));
$('gform').addEventListener('click',e=>{
  if(e.target.id==='gFont')return $('fontFile').click();
  const b=e.target.closest('[data-mv]');if(!b)return;gCommit();
  const l=guia.filter(x=>x.secao===gk).sort(byOrder),i=l.findIndex(x=>x.id===gi.id),j=i+Number(b.dataset.mv);
  if(i<0||j<0||j>=l.length)return;
  [l[i],l[j]]=[l[j],l[i]];l.forEach((x,k)=>{if(x.ordem!==k+1){x.ordem=k+1;putDoc('festa_guia',x)}});
  gi.ordem=j+1;drawGuia();
});
$('fontFile').addEventListener('change',async e=>{
  const f=e.target.files[0],cur=gi&&gi.id;e.target.value='';if(!f||!cur)return;
  if(f.size>650000)return toast('Fonte acima de 650 KB. Tente a versão .woff2.');
  const data=(await toDataURL(f)).replace(/^data:[^;]*/,'data:font/ttf');
  try{await new FontFace('teste',`url(${data})`).load()}catch(x){return toast('Não consegui abrir esta fonte')}
  if(!gi||gi.id!==cur)return;
  const old=gi.imgKey,key=newId('i');imgCache[key]=data;track(fdb.collection('festa_imagens').doc(key).set({data}));
  gCommit();gi={...gi,imgKey:key,arquivo:f.name};gNew=true;gCommit(true);
  removeImg(old);$('gFont').textContent='Trocar arquivo';$('gFontN').textContent=f.name;
});

/* ---------- identidade visual ---------- */
const fontsOn={};
function fontFam(o){
  if(o.imgKey){
    const d=imgSrc(o),n='arq-'+o.imgKey;
    if(d&&!fontsOn[n]){fontsOn[n]=1;new FontFace(n,`url(${d})`).load().then(x=>document.fonts.add(x)).catch(()=>{})}
    return n;
  }
  const n=(o.fonte||'').replace(/[^\p{L}\p{N} ]/gu,'').trim();
  if(n&&!fontsOn[n]){fontsOn[n]=1;for(const w of ['',':wght@700']){const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(n)+w+'&display=swap';document.head.appendChild(l)}}
  return n||'Inter';
}
const chan=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const onColor=h=>{const [r,g,b]=chan(h);return r*.299+g*.587+b*.114>150?'#000':'#fff'};
function drawGuia(){
  const box=(s,cls,empty,fn)=>{const l=guia.filter(x=>x.secao===s).sort(byOrder);setHTML($('g-'+s),l.length?`<div class="${cls}">${l.map(fn).join('')}</div>`:`<div class="empty">${empty}</div>`)};
  box('fonte','fonts','Nenhuma fonte ainda.',o=>{const ff=`font-family:'${esc(fontFam(o))}',sans-serif;font-weight:${o.peso==='Negrito'?700:400}`;return `<button type="button" class="gc" data-g="${esc(o.id)}"><div class="smp" style="${ff}">${esc(o.amostra||party.nome||'Texto de exemplo')}</div><div class="abc" style="${ff}">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789</div><div class="cap"><b>${esc(o.fonte||(o.arquivo||'Fonte').replace(/\.\w+$/,''))}</b>${esc(o.uso||'')} | ${esc(o.peso||'Normal')}</div></button>`});
  box('cor','cards colors','Nenhuma cor ainda.',o=>{const h=readHex(o.hex||'','#000000');return `<button type="button" class="gc" data-g="${esc(o.id)}"><div class="sw" style="background:${h};color:${onColor(h)}">${h}</div><div class="cap"><b>${esc(o.nome||'Sem nome')}</b>RGB ${chan(h).join(', ')}${o.uso?'<br>'+esc(o.uso):''}</div></button>`});
  const pic=o=>{const s=imgSrc(o);return `<button type="button" class="gc" data-g="${esc(o.id)}">${s?`<img src="${esc(s)}" alt="">`:'<div class="wait"></div>'}<div class="cap"><b>${esc(o.titulo||'Sem nome')}</b>${esc(o.nota||'')}</div></button>`};
  box('ilustracao','cards','Nenhuma ilustração ainda. Escolha várias de uma vez ou solte aqui.',pic);
  box('referencia','cards','Nenhuma referência ainda. Coloque modelos de flyer, ingresso, palco, camiseta.',pic);
}
document.querySelector('[data-page=identidade]').addEventListener('click',e=>{
  const a=e.target.closest('[data-gadd]'),g=e.target.closest('[data-g]');
  if(a){if(!ready())return;const k=a.dataset.gadd;if(k==='fonte'||k==='cor')gOpen(k);else pick(fs=>addGuia(k,fs))}
  else if(g){const o=guia.find(x=>x.id===g.dataset.g);if(o)gOpen(o.secao,o)}
});
async function addGuia(k,fs){
  if(!ready())return;
  for(const f of fs){
    const r=await addImage(f);if(!r)continue;
    const o={id:newId('g'),secao:k,ordem:Date.now(),titulo:f.name.replace(/\.\w+$/,''),nota:'',link:'',imgKey:r.key};
    upsert(guia,o);putDoc('festa_guia',o);drawGuia();
  }
}
for(const k of ['ilustracao','referencia'])$('g-'+k).closest('.sect').addEventListener('drop',e=>{if(e.dataTransfer.files.length)addGuia(k,[...e.dataTransfer.files])});
let pickFn=null;
function pick(fn){pickFn=fn;$('files').click()}
$('files').addEventListener('change',e=>{const l=[...e.target.files];e.target.value='';if(l.length&&pickFn)pickFn(l)});
/* soltar um arquivo fora do lugar não tira a pessoa da página */
for(const t of ['dragover','drop'])document.addEventListener(t,e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()});

/* ---------- moodboard ---------- */
const mb=$('mb'),mw=$('mw'),mEls=new Map(),ptr=new Map(),hist=[];
let mv={x:40,y:40,z:1},sel='',act=null,pinch=null,mF='all',fitted=false,noteId='',noteT,lastTap={id:'',t:0,x:0,y:0};
const mGet=id=>mood.find(x=>x.id===id),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mSave=o=>{upsert(mood,o);putDoc('festa_mood',o)};
const remember=(id,before)=>{hist.push({id,before:before?{...before}:null});if(hist.length>60)hist.shift();$('mUndo').disabled=false};
const topZ=()=>Math.max(0,...mood.map(m=>m.ord||0)),lowZ=()=>Math.min(0,...mood.map(m=>m.ord||0));
const okM=(m,f=mF)=>f==='all'||(f==='?'?!m.voto:m.voto===f);
const mBtn=(k,n,on)=>`<button type="button" class="sec${on?' on':''}" data-m="${k}">${n}</button>`;
function drawView(){mw.style.transform=`translate(${mv.x}px,${mv.y}px) scale(${mv.z})`;mw.style.setProperty('--z',mv.z);$('mZ').textContent=Math.round(mv.z*100)+'%'}
function drawMood(){
  if(tab!=='moodboard')return;
  const ids=new Set(mood.map(m=>m.id)),low=lowZ();
  for(const [id,el] of mEls)if(!ids.has(id)){mEls.delete(id);el.remove()}
  if(sel&&!ids.has(sel))sel='';
  for(const m of mood){
    const txt=m.tipo==='texto';let el=mEls.get(m.id);
    if(!el){el=document.createElement('div');el.dataset.id=m.id;el.innerHTML=(txt?'<div class="nt"></div>':'<div class="wait"></div>')+'<span class="vt" hidden></span><span class="rz"></span>';mEls.set(m.id,el);mw.appendChild(el)}
    el.className='mi'+(sel===m.id?' sel':'')+(m.voto==='nao'?' nao':'');el.hidden=!okM(m);
    el.style.cssText=`left:${+m.x||0}px;top:${+m.y||0}px;width:${+m.w||200}px;${txt?'':`height:${+m.h||200}px;`}z-index:${Math.round((m.ord||0)-low)}`;
    if(txt){const n=el.firstChild;n.style.fontSize=(+m.fs||24)+'px';if(noteId!==m.id&&n.textContent!==(m.texto||''))n.textContent=m.texto||''}
    else if(el.firstChild.tagName!=='IMG'){const s=imgSrc(m);if(s){const im=new Image();im.draggable=false;im.alt='';im.src=s;el.firstChild.replaceWith(im)}}
    const v=el.querySelector('.vt');v.hidden=!m.voto;v.textContent=m.voto==='sim'?'♥ Legal':'✕ Não';
  }
  $('mHint').hidden=mood.length>0;
  setHTML($('mFil'),[['all','Tudo'],['sim','♥ Legal'],['nao','✕ Não'],['?','Decidir']].map(([k,n])=>`<button type="button" data-mf="${k}" class="${mF===k?'on':''}">${n} <b>${mood.filter(m=>okM(m,k)).length}</b></button>`).join(''));
  const s=mGet(sel);$('mSel').hidden=!s||!!(act&&act.on)||!!noteId;
  if(s)setHTML($('mSel'),mBtn('sim','♥ Legal',s.voto==='sim')+mBtn('nao','✕ Não',s.voto==='nao')+(s.tipo==='texto'?mBtn('edit','Escrever')+mBtn('menor','A−')+mBtn('maior','A+'):'')+mBtn('frente','Frente')+mBtn('tras','Atrás')+mBtn('dup','Duplicar')+mBtn('del','Excluir'));
  drawView();
}
const toWorld=(cx,cy)=>{const r=mb.getBoundingClientRect();return{x:(cx-r.left-mv.x)/mv.z,y:(cy-r.top-mv.y)/mv.z}};
const center=()=>{const r=mb.getBoundingClientRect();return toWorld(r.left+r.width/2,r.top+r.height/2)};
function zoomAt(z,cx,cy){
  const r=mb.getBoundingClientRect();cx=cx??r.left+r.width/2;cy=cy??r.top+r.height/2;
  const w=toWorld(cx,cy);mv.z=clamp(z,.1,4);mv.x=cx-r.left-w.x*mv.z;mv.y=cy-r.top-w.y*mv.z;drawView();
}
function fit(){
  const l=mood.filter(m=>okM(m)),r=mb.getBoundingClientRect();if(!l.length||!r.width)return;fitted=true;
  const H=m=>m.tipo==='texto'?(mEls.get(m.id)?.offsetHeight||100):+m.h;
  const x0=Math.min(...l.map(m=>m.x)),y0=Math.min(...l.map(m=>m.y)),x1=Math.max(...l.map(m=>m.x+m.w)),y1=Math.max(...l.map(m=>m.y+H(m)));
  mv.z=clamp(Math.min((r.width-60)/(x1-x0),(r.height-60)/(y1-y0),1),.1,4);
  mv.x=(r.width-(x1-x0)*mv.z)/2-x0*mv.z;mv.y=(r.height-(y1-y0)*mv.z)/2-y0*mv.z;drawView();
}
async function addMood(fs,at){
  if(!ready())return;
  fs=fs.filter(f=>f.type.startsWith('image/'));
  if(!fs.length)return toast('Isso não é um arquivo de imagem. De um site, copie a imagem e cole aqui.');
  const p=at||center();let n=0;mF='all';
  for(const f of fs){
    const r=await addImage(f);if(!r)continue;
    const k=Math.min(1,320/Math.max(r.w,r.h)),w=Math.max(40,Math.round(r.w*k)),h=Math.max(40,Math.round(r.h*k));
    const o={id:newId('m'),tipo:'img',imgKey:r.key,x:Math.round(p.x-w/2+(n%4)*340),y:Math.round(p.y-h/2+Math.floor(n/4)*340),w,h,ord:topZ()+1,voto:''};
    n++;fitted=true;remember(o.id,null);mSave(o);sel=o.id;drawMood();
  }
  if(n>1)fit();
}
function addNote(p){
  if(!ready())return;
  p=p||center();mF='all';fitted=true;
  const o={id:newId('m'),tipo:'texto',texto:'',fs:24,x:Math.round(p.x-120),y:Math.round(p.y-30),w:240,h:0,ord:topZ()+1,voto:''};
  remember(o.id,null);mood.push(o);sel=o.id;drawMood();editNote(o.id);
}
function editNote(id){
  endNote();const n=mEls.get(id)?.firstChild;if(!n)return;
  noteId=id;n.contentEditable='true';n.classList.add('ed');n.focus();
  const r=document.createRange(),s=getSelection();r.selectNodeContents(n);r.collapse(false);s.removeAllRanges();s.addRange(r);drawMood();
}
function saveNote(){
  clearTimeout(noteT);const m=mGet(noteId),n=mEls.get(noteId)?.firstChild;if(!m||!n)return;
  const t=n.innerText.replace(/\n$/,'');if(t!==m.texto)mSave({...m,texto:t});
}
function endNote(){
  if(!noteId)return;saveNote();
  const id=noteId,n=mEls.get(id)?.firstChild;noteId='';
  if(n){n.contentEditable='false';n.classList.remove('ed')}
  const m=mGet(id);if(m&&!m.texto.trim()){mood=mood.filter(x=>x.id!==id);delDoc('festa_mood',id)}
  drawMood();
}
mw.addEventListener('input',()=>{clearTimeout(noteT);noteT=setTimeout(saveNote,500)});
mw.addEventListener('focusout',e=>{if(noteId&&e.target.classList.contains('nt'))endNote()});
mw.addEventListener('paste',e=>{if(noteId){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}});
function delMood(id){
  const m=mGet(id);if(!m)return;
  remember(id,m);mood=mood.filter(x=>x.id!==id);sel='';delDoc('festa_mood',id);removeImg(m.imgKey);drawMood();
}
function undo(){
  endNote();const h=hist.pop();$('mUndo').disabled=!hist.length;if(!h)return;
  const cur=mGet(h.id),b=h.before;
  if(b){
    if(!cur&&b.imgKey&&imgCache[b.imgKey])track(fdb.collection('festa_imagens').doc(b.imgKey).set({data:imgCache[b.imgKey]}));
    mSave({...b});sel=h.id;
  }else if(cur){mood=mood.filter(x=>x.id!==h.id);delDoc('festa_mood',h.id);removeImg(cur.imgKey)}
  drawMood();
}
/* mover, aumentar, navegar e pinça */
mb.addEventListener('mousedown',e=>{if(!e.target.closest('.msel,.nt.ed'))e.preventDefault()});
mb.addEventListener('pointerdown',e=>{
  if(e.target.closest('.msel,.nt.ed')||e.button>1)return;
  endNote();mb.focus({preventScroll:true});mb.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptr.size===2){
    if(act&&act.on)upsert(mood,act.orig);act=null;
    const [a,b]=[...ptr.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:mv.z,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};return;
  }
  const el=e.button===1?null:e.target.closest('.mi'),id=el?el.dataset.id:'',now=Date.now();
  const dbl=e.button===0&&lastTap.id===id&&now-lastTap.t<380&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<12;
  lastTap={id,t:dbl?0:now,x:e.clientX,y:e.clientY};sel=id;
  if(dbl&&(!id||mGet(id).tipo==='texto'))act={t:'dbl',id,x:e.clientX,y:e.clientY};
  else act=id?{t:e.target.closest('.rz')?'size':'move',id,orig:{...mGet(id)},sx:e.clientX,sy:e.clientY}:{t:'pan',sx:e.clientX,sy:e.clientY,ox:mv.x,oy:mv.y};
  drawMood();
});
mb.addEventListener('pointermove',e=>{
  if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&ptr.size===2){
    const [a,b]=[...ptr.values()],cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    mv.x+=cx-pinch.cx;mv.y+=cy-pinch.cy;pinch.cx=cx;pinch.cy=cy;return zoomAt(pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,cx,cy);
  }
  if(!act||act.t==='dbl')return;
  const dx=e.clientX-act.sx,dy=e.clientY-act.sy;
  if(act.t==='pan'){mv.x=act.ox+dx;mv.y=act.oy+dy;return drawView()}
  if(!act.on&&Math.hypot(dx,dy)<4)return;act.on=true;
  const o=act.orig,m={...o};
  if(act.t==='move'){m.x=Math.round(o.x+dx/mv.z);m.y=Math.round(o.y+dy/mv.z)}
  else if(o.tipo==='texto')m.w=Math.max(80,Math.round(o.w+dx/mv.z));
  else{const k=Math.max(40/Math.min(o.w,o.h),1+Math.max(dx/mv.z/o.w,dy/mv.z/o.h));m.w=Math.round(o.w*k);m.h=Math.round(o.h*k)}
  act.cur=m;upsert(mood,m);drawMood();
});
const ptrEnd=e=>{
  if(!ptr.delete(e.pointerId))return;
  if(pinch){if(ptr.size<2)pinch=null;act=null;return drawMood()}
  const a=act;act=null;
  if(a&&a.on){if(e.type==='pointercancel')upsert(mood,a.orig);else{remember(a.id,a.orig);mSave(a.cur)}}
  drawMood();
  if(a&&a.t==='dbl'&&e.type==='pointerup'){if(a.id)editNote(a.id);else addNote(toWorld(a.x,a.y))}
};
mb.addEventListener('pointerup',ptrEnd);mb.addEventListener('pointercancel',ptrEnd);
mb.addEventListener('wheel',e=>{
  if(e.target.closest('.msel'))return;e.preventDefault();
  if(e.ctrlKey||e.metaKey)zoomAt(mv.z*Math.exp(-e.deltaY*.0025),e.clientX,e.clientY);
  else{mv.x-=e.shiftKey?e.deltaY:e.deltaX;mv.y-=e.shiftKey?0:e.deltaY;drawView()}
},{passive:false});
mb.addEventListener('dragover',e=>{e.preventDefault();mb.classList.add('over')});
mb.addEventListener('dragleave',()=>mb.classList.remove('over'));
mb.addEventListener('drop',e=>{e.preventDefault();mb.classList.remove('over');addMood([...e.dataTransfer.files],toWorld(e.clientX,e.clientY))});
document.addEventListener('paste',e=>{
  if(tab!=='moodboard'||noteId||document.querySelector('dialog[open]'))return;
  const l=[...e.clipboardData.files];if(l.length){e.preventDefault();addMood(l)}
});
$('mImg').addEventListener('click',()=>{if(ready())pick(l=>addMood(l))});
$('mTxt').addEventListener('click',()=>addNote());
$('mUndo').addEventListener('click',undo);
$('mFit').addEventListener('click',fit);
$('mZ').addEventListener('click',()=>zoomAt(1));
$('mIn').addEventListener('click',()=>zoomAt(mv.z*1.25));
$('mOut').addEventListener('click',()=>zoomAt(mv.z/1.25));
$('mFil').addEventListener('click',e=>{const b=e.target.closest('[data-mf]');if(b){mF=b.dataset.mf;sel='';drawMood()}});
$('mSel').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]'),m=mGet(sel);if(!b||!m)return;const k=b.dataset.m;
  if(k==='del')return delMood(sel);
  if(k==='edit')return editNote(sel);
  if(k==='dup'){const o={...m,id:newId('m'),x:m.x+30,y:m.y+30,ord:topZ()+1};remember(o.id,null);mSave(o);sel=o.id;return drawMood()}
  remember(m.id,m);const n={...m};
  if(k==='sim'||k==='nao')n.voto=n.voto===k?'':k;
  if(k==='frente')n.ord=topZ()+1;
  if(k==='tras')n.ord=lowZ()-1;
  if(k==='maior')n.fs=Math.min(200,Math.round((n.fs||24)*1.25));
  if(k==='menor')n.fs=Math.max(10,Math.round((n.fs||24)/1.25));
  mSave(n);drawMood();
});
document.addEventListener('keydown',e=>{
  if(tab!=='moodboard'||document.querySelector('dialog[open]'))return;
  if(noteId){if(e.key==='Escape')endNote();return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();return undo()}
  const m=mGet(sel);if(!m)return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return delMood(sel)}
  if(e.key==='Escape'){sel='';return drawMood()}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){e.preventDefault();const s=e.shiftKey?20:4;remember(m.id,m);mSave({...m,x:m.x+d[0]*s,y:m.y+d[1]*s});drawMood()}
});

/* ---------- início ---------- */
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
async function connect(){
  setSync('Conectando…');
  try{
    if(!window.firebase)await loadScript('vendor/firebase-app-compat.js');
    if(!firebase.firestore)await loadScript('vendor/firebase-firestore-compat.js');
  }catch(e){setSync('Sem conexão com a nuvem',true);setTimeout(connect,5000);return}
  firebase.initializeApp(FB_CONFIG);
  const f=firebase.firestore();
  try{await f.enablePersistence({synchronizeTabs:true})}catch(e){console.warn('Sem cópia no aparelho',e.code)}
  fdb=f;
  const fail=e=>{console.error(e);lastErr=true;setSync('Sem acesso ao banco',true)},data=s=>s.docs.map(x=>({...x.data()}));
  f.collection('festa_posts').onSnapshot({includeMetadataChanges:true},s=>{meta.pend=s.metadata.hasPendingWrites;meta.cache=s.metadata.fromCache;posts=data(s);render();drawCheck();refreshSync()},fail);
  f.collection('festa_config').doc('festa').onSnapshot({includeMetadataChanges:true},s=>{if(s.exists)party={nome:'',data:'',desc:'',...s.data()};if(s.exists||!s.metadata.fromCache)partyReady=true;render();drawCheck();drawGuia()},fail);
  f.collection('festa_itens').onSnapshot(s=>{itens=data(s);drawCheck()},fail);
  f.collection('festa_guia').onSnapshot(s=>{guia=data(s);drawGuia()},fail);
  f.collection('festa_mood').onSnapshot(s=>{
    let l=data(s);
    if(act&&act.on)l=l.map(m=>m.id===act.id?act.cur:m);
    if(noteId&&!l.some(m=>m.id===noteId)){const n=mGet(noteId);if(n)l.push(n)}
    mood=l;drawMood();if(tab==='moodboard'&&!fitted&&mood.length)fit();
  },fail);
}
render();drawCheck();drawGuia();showTab(location.hash.slice(1));connect();
