/* Checklist, Identidade visual e Moodboard. Usa as funções de app.js (banco, imagens, calendário). */

/* ---------- abas ---------- */
const TABS=['calendario','checklist','identidade','moodboard','presskit','processo'];
let tab='calendario';
function setHTML(el,h){if(el._h!==h){el._h=h;el.innerHTML=h}}
function showTab(t){
  endNote();tab=TABS.includes(t)?t:'calendario';
  document.querySelectorAll('[data-page]').forEach(e=>e.hidden=e.dataset.page!==tab);
  document.querySelectorAll('#nav [data-tab]').forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false');if(on)$('nav').scrollLeft+=b.getBoundingClientRect().left-$('nav').getBoundingClientRect().left-40});
  drawMood();if(tab==='moodboard'&&modo==='tela'&&!fitted&&mood.length)fit();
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
    const n=Math.abs(k),left=k===null?'<span>sem data</span>':`<b>${brDate(i.data).slice(0,5)}</b><span>${i.feito?'feito':k===0?'é hoje':k===1?'é amanhã':k<0?`atrasado ${n} ${n===1?'dia':'dias'}`:`faltam ${n} dias`}</span>`,ano=i.data&&i.data.slice(0,4)!==today.slice(0,4)?i.data.slice(0,4):'';
    return `<div class="it${i.feito?' ok':''}${!i.feito&&k!==null&&k<0?' late':''}"><button class="ck" type="button" data-ck="${esc(i.id)}" aria-label="${i.feito?'Desmarcar':'Marcar como feito'}"><i>✓</i></button><div class="left">${left}</div><button class="body" type="button" data-ed="${esc(i.id)}"><div class="ti">${esc(i.titulo)}</div><div class="le">${[ano,i.nota].filter(Boolean).map(esc).join(' | ')}</div></button><button class="sec" type="button" data-cal="${esc(i.id)}">${inCal?'Ver no calendário':'Jogar no calendário'}</button></div>`};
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
  referencia:{n:'Referência',f:[['titulo','APLICAÇÃO','','Ex: Flyer, ingresso, palco, camiseta'],['link','LINK','','https://'],['nota','O QUE TEM DE BOM AQUI','area']]},
  proc:{n:'Tarefa',f:[['titulo','O QUE PRECISA SER FEITO'],['etapa','ETAPA','sel',['Iniciar','Em andamento','Finalizado']],['prazo','PRAZO','date'],['prioridade','PRIORIDADE','sel',['Normal','Urgente','Baixa']],['quem','QUEM FAZ'],['nota','OBSERVAÇÃO','area']]},
  press:{n:'Link',f:[['titulo','NOME'],['link','LINK','','https://'],['nota','OBSERVAÇÃO','area']]}
};
let gk='',gi=null,gNew=false,gT;
const gCol=()=>gk==='item'?'festa_itens':'festa_guia';
function gOpen(k,o,ini){
  if(!ready())return;
  gk=k;gNew=!o;
  gi=o?{...o}:{id:newId('g'),secao:k,ordem:Date.now(),...(k==='proc'?{titulo:'',etapa:'Iniciar',prazo:'',prioridade:'Normal',quem:'',nota:'',...ini}:k==='cor'?{hex:'#000000',nome:'',uso:''}:{fonte:'',uso:'Título',peso:'Normal',amostra:''})};
  $('gTitle').textContent=KIND[k].n;
  const field=([f,l,t,x])=>{
    const v=esc(gi[f]||'');
    if(t==='font')return `<div class="lab">${l}<div class="opts"><button class="opt" type="button" id="gFont">${gi.imgKey?'Trocar arquivo':'Enviar .ttf, .otf ou .woff'}</button><span class="hint" id="gFontN" style="align-self:center">${v}</span></div></div>`;
    if(t==='cor')return `<label>${l}<div style="display:flex;gap:10px"><input type="color" class="pickc" id="gf-pick" value="${v}" aria-label="Escolher cor"><input class="in" id="gf-hex" value="${v}" maxlength="7" spellcheck="false" aria-label="Código da cor"></div></label>`;
    if(t==='area')return `<label>${l}<textarea class="in" id="gf-${f}">${v}</textarea></label>`;
    if(t==='sel')return `<label>${l}<select class="in" id="gf-${f}">${x.map(n=>`<option${gi[f]===n?' selected':''}>${n}</option>`).join('')}</select></label>`;
    return `<label>${l}<input class="in" id="gf-${f}" type="${t||'text'}" value="${v}" placeholder="${esc(x||'')}"></label>`};
  $('gFields').innerHTML=KIND[k].f.map(field).join('')+(/^https?:\/\//i.test(gi.link||'')?`<a href="${esc(gi.link)}" target="_blank" rel="noopener" style="color:inherit;font-weight:600">Abrir link</a>`:'');
  $('gDel').hidden=gNew;document.querySelectorAll('[data-mv]').forEach(b=>b.hidden=gNew||k==='item'||k==='proc');
  $('gdlg').showModal();if(k==='proc'&&gNew)$('gf-titulo').focus();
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
    if((gk==='item'||gk==='proc')&&f==='titulo'&&!v)v=gi.titulo;
    n[f]=v;
  }
  if(gk==='proc'&&!n.titulo){if(!(n.prazo||n.quem||n.nota))return;n.titulo='Sem nome'}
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
  drawPress();drawProc();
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

/* ---------- processo: kanban (guardado em festa_guia, seção proc) ---------- */
const ETAPAS=['Iniciar','Em andamento','Finalizado'],PRIO={Urgente:0,Normal:1,Baixa:2};
function drawProc(){
  const l=guia.filter(x=>x.secao==='proc'),abertas=l.filter(o=>o.etapa!=='Finalizado'),urg=abertas.filter(o=>o.prioridade==='Urgente').length,atr=abertas.filter(o=>o.prazo&&diffDays(o.prazo)<0).length;
  $('prLead').textContent=l.length?[`${abertas.length} em aberto`,urg?`${urg} ${urg===1?'urgente':'urgentes'}`:'',atr?`${atr} ${atr===1?'atrasada':'atrasadas'}`:''].filter(Boolean).join(' | '):'Coloque as tarefas, o prazo e o que é urgente. Arraste o card para mudar de etapa.';
  const card=o=>{
    const fim=o.etapa==='Finalizado',k=o.prazo?diffDays(o.prazo):null,n=Math.abs(k),i=ETAPAS.indexOf(o.etapa);
    const prazo=k===null?'':fim?`<span class="tg">${brDate(o.prazo)}</span>`:`<span class="tg${k<0?' forte':k<=1?' perto':''}">${k<0?`Atrasada há ${n} ${n===1?'dia':'dias'}`:k===0?'Vence hoje':k===1?'Vence amanhã':`Faltam ${n} dias`}</span><span class="tg">${brDate(o.prazo).slice(0,5)}</span>`;
    const ir=(d,t)=>`<button type="button" class="sec" data-pr="${esc(o.id)}" data-para="${i+d}">${t}</button>`;
    return `<div class="kc${fim?' fim':''}${!fim&&o.prioridade==='Urgente'?' urg':''}" draggable="true" data-kc="${esc(o.id)}"><button type="button" class="body" data-ked="${esc(o.id)}" title="Editar"><div class="ti">${esc(o.titulo)}</div>${o.nota?`<div class="le">${esc(o.nota)}</div>`:''}<div class="tgs">${fim?'':o.prioridade==='Urgente'?'<span class="tg forte">URGENTE</span>':o.prioridade==='Baixa'?'<span class="tg">Prioridade baixa</span>':''}${prazo}${o.quem?`<span class="tg">${esc(o.quem)}</span>`:''}</div></button><div class="kb">${i===0?ir(1,'Começar →'):i===1?ir(-1,'← Voltar')+ir(1,'Finalizar ✓'):ir(-1,'← Reabrir')}</div></div>`};
  setHTML($('prCols'),ETAPAS.map((e,i)=>{
    const c=l.filter(o=>o.etapa===e).sort(i===2?(a,b)=>(b.ordem||0)-(a.ordem||0):(a,b)=>(PRIO[a.prioridade]??1)-(PRIO[b.prioridade]??1)||(a.prazo||'9999').localeCompare(b.prazo||'9999')||byOrder(a,b));
    return `<section class="col" data-col="${i}"><div class="kh"><h2>${e}</h2><b>${c.length}</b></div>${c.map(card).join('')||'<div class="kz">Nada aqui ainda</div>'}<button type="button" class="kmais" data-kadd="${i}">+ Adicionar tarefa</button></section>`}).join(''));
}
function moveProc(id,i){
  const o=guia.find(x=>x.id===id);if(!o||!ready()||!ETAPAS[i]||o.etapa===ETAPAS[i])return;
  const n={...o,etapa:ETAPAS[i],ordem:Date.now()};upsert(guia,n);putDoc('festa_guia',n);drawProc();toast(`${o.titulo}: ${ETAPAS[i]}`);
}
$('prCols').addEventListener('click',e=>{
  const a=e.target.closest('[data-kadd]'),m=e.target.closest('[data-pr]'),c=e.target.closest('[data-kc]');
  if(a)return gOpen('proc',null,{etapa:ETAPAS[a.dataset.kadd]});
  if(m)return moveProc(m.dataset.pr,+m.dataset.para);
  const o=c&&guia.find(x=>x.id===c.dataset.kc);if(o)gOpen('proc',o);
});
$('prNovo').addEventListener('click',()=>gOpen('proc'));
let pDrag='';
const alvoCol=c=>document.querySelectorAll('#prCols .col').forEach(x=>x.classList.toggle('over',x===c));
$('prCols').addEventListener('dragstart',e=>{const c=e.target.closest('[data-kc]');if(!c)return;pDrag=c.dataset.kc;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','tarefa');c.classList.add('indo')});
$('prCols').addEventListener('dragover',e=>{const c=e.target.closest('.col');if(pDrag&&c){e.preventDefault();alvoCol(c)}});
$('prCols').addEventListener('drop',e=>{const c=e.target.closest('.col');if(pDrag&&c){e.preventDefault();moveProc(pDrag,+c.dataset.col)}pDrag='';alvoCol()});
document.addEventListener('dragend',()=>{pDrag='';alvoCol();document.querySelector('.kc.indo')?.classList.remove('indo')});

/* ---------- press kit (guardado em festa_guia, seção press) ---------- */
function url(v){
  v=(v||'').trim();if(!v||/\s/.test(v))return null;
  try{const u=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&u.hostname.includes('.')?u:null}catch(e){return null}
}
const site=u=>u.hostname.replace(/^www\./,'');
function drawPress(){
  const l=guia.filter(x=>x.secao==='press').sort(byOrder);
  setHTML($('pkList'),l.length?l.map(o=>{const u=url(o.link);return `<div class="it pk"><button class="body" type="button" data-ped="${esc(o.id)}" title="Editar"><div class="ti">${esc(o.titulo||(u?site(u):'Sem nome'))}</div><div class="le">${[u?site(u):'Link incompleto. Clique para corrigir',o.nota].filter(Boolean).map(esc).join(' | ')}</div></button>${u?`<div class="pkb"><button class="sec" type="button" data-pcp="${esc(o.id)}">Copiar link</button><a class="primary" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">Abrir</a></div>`:''}</div>`}).join(''):'<div class="empty" style="margin-top:16px">Nenhum link ainda. Cole o primeiro link acima.</div>');
}
$('pkAdd').addEventListener('submit',e=>{
  e.preventDefault();if(!ready())return;
  const u=url($('pkL').value);if(!u){toast('Cole um link válido');return $('pkL').focus()}
  const o={id:newId('g'),secao:'press',ordem:Date.now(),titulo:$('pkT').value.trim()||site(u),link:u.href,nota:''};
  upsert(guia,o);putDoc('festa_guia',o);$('pkT').value='';$('pkL').value='';$('pkT').focus();drawPress();
});
$('pkList').addEventListener('click',async e=>{
  const b=e.target.closest('[data-ped],[data-pcp]');if(!b)return;
  const o=guia.find(x=>x.id===(b.dataset.ped||b.dataset.pcp));if(!o)return;
  if(b.dataset.ped)return gOpen('press',o);
  try{await navigator.clipboard.writeText(url(o.link).href);toast('Link copiado')}catch(x){toast('Não consegui copiar. Abra e copie do navegador.')}
});
let pickFn=null;
function pick(fn){pickFn=fn;$('files').click()}
$('files').addEventListener('change',e=>{const l=[...e.target.files];e.target.value='';if(l.length&&pickFn)pickFn(l)});
/* soltar um arquivo fora do lugar não tira a pessoa da página */
for(const t of ['dragover','drop'])document.addEventListener(t,e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()});

/* ---------- moodboard: galeria com pastas ---------- */
const PASTAS=[['?','Para decidir'],['sim','♥ Legal'],['nao','✕ Não']];
const mEls=new Map(),hist=[];
let moodSrv=false;
let mF='?',mCur='',mList=[];
const mGet=id=>mood.find(x=>x.id===id),pasta=m=>m.voto==='sim'||m.voto==='nao'?m.voto:'?';
const nomePasta=k=>PASTAS.find(p=>p[0]===k)[1].replace(/^[♥✕] /,'');
const naPasta=k=>mood.filter(m=>m.tipo!=='forma'&&pasta(m)===k).sort((a,b)=>(b.ord||0)-(a.ord||0));
/* Nunca grava item sem identificação, posição ou tamanho: um só estraga a conta da tela inteira */
const num=Number.isFinite;
const mSave=o=>{if(!o.id||[o.x,o.y,o.w,o.h].some(v=>v!==undefined&&!num(v)))return console.warn('Item inválido, não gravei',o);upsert(mood,o);putDoc('festa_mood',o)};
/* O que vier estragado do banco: sem identificação fica de fora; sem posição ganha um lugar novo */
function limpaMood(l){
  return l.filter(m=>m.id).map(m=>{
    const n={...m};if(!num(n.x)||!num(n.y)){delete n.x;delete n.y}
    if(!num(n.w)||n.w<=0)n.w=240;if(!num(n.h)||(n.h<=0&&n.tipo!=='texto'))n.h=n.tipo==='texto'?0:240;return n});
}
const remember=(id,before)=>{hist.push({id,before:before?{...before}:null});if(hist.length>60)hist.shift();$('mUndo').disabled=false};
const rememberAll=l=>{hist.push({todos:l});$('mUndo').disabled=false};
const rememberLote=l=>{hist.push({lote:l});if(hist.length>60)hist.shift();$('mUndo').disabled=false};
const votos=m=>`<button type="button" data-v="sim" class="${m.voto==='sim'?'on':''}" aria-pressed="${m.voto==='sim'}">♥ Legal</button><button type="button" data-v="nao" class="${m.voto==='nao'?'on':''}" aria-pressed="${m.voto==='nao'}">✕ Não</button>`;
function drawMood(){
  if(tab!=='moodboard')return;
  if(modo==='tela')return drawTela();
  setHTML($('mPastas'),PASTAS.map(([k,n])=>{const l=naPasta(k);return `<button type="button" class="pasta${mF===k?' on':''}" data-p="${k}" aria-pressed="${mF===k}"><span class="capas">${l.filter(m=>m.imgKey).slice(0,3).map(m=>{const s=imgSrc(m);return s?`<img src="${esc(s)}" alt="" draggable="false">`:'<i></i>'}).join('')||'<i></i>'}</span><b>${n}</b><small>${l.length} ${l.length===1?'imagem':'imagens'}</small></button>`}).join(''));
  const l=naPasta(mF),g=$('mGal'),ids=new Set(l.map(m=>m.id));
  for(const [id,el] of mEls)if(!ids.has(id)){mEls.delete(id);el.remove()}
  l.forEach((m,i)=>{
    let el=mEls.get(m.id);
    if(!el){
      el=document.createElement('div');el.className='foto';el.dataset.id=m.id;el.draggable=true;
      const r=m.tipo==='texto'?1.2:Math.min(3,Math.max(.4,(+m.w||1)/(+m.h||1)));
      el.style.cssText=`flex:${r} 1 calc(var(--alt)*${r})`;
      el.innerHTML=`<button type="button" class="ver" aria-label="Ver grande" style="aspect-ratio:${r}">${m.tipo==='texto'?'<span class="txt"></span>':'<span class="wait"></span>'}</button><div class="votos"></div><button type="button" class="lixo" aria-label="Excluir imagem" title="Excluir">✕</button>`;
      mEls.set(m.id,el);
    }
    if(g.children[i]!==el)g.insertBefore(el,g.children[i]||null);
    const c=el.firstChild.firstChild;
    if(m.tipo==='texto')c.textContent=m.texto||'';
    else if(c.tagName!=='IMG'){const s=imgSrc(m);if(s){const im=new Image();im.draggable=false;im.alt='';im.src=s;c.replaceWith(im)}}
    setHTML(el.querySelector('.votos'),votos(m));
  });
  $('mVazio').hidden=l.length>0;
  $('mVazio').innerHTML=mF==='?'?(mood.length?'<b>Tudo decidido</b>Cole mais imagens com Ctrl + V quando quiser.':'<b>Cole a primeira imagem</b>Use Ctrl + V, solte os arquivos aqui ou clique em "+ Imagens".'):`<b>Pasta vazia</b>Arraste uma imagem até esta pasta ou clique em ${mF==='sim'?'♥ Legal':'✕ Não'} na foto.`;
}
function mover(id,k,fixo){
  const m=mGet(id);if(!m||!ready())return;
  const v=k==='?'||(m.voto===k&&!fixo)?'':k;if((m.voto||'')===v)return;
  remember(id,m);mSave({...m,voto:v});drawMood();toast('Foi para '+nomePasta(v||'?'));
}
function delMood(id){
  delVarios([id]);
}
/* Só apaga a imagem do banco se ela já abriu aqui; assim o Desfazer sempre consegue trazer de volta */
function delVarios(ids){
  const l=ids.map(mGet).filter(Boolean);if(!l.length||!ready())return;
  rememberLote(l.map(m=>({id:m.id,before:{...m}})));mood=mood.filter(x=>!l.includes(x));
  for(const m of l)delDoc('festa_mood',m.id);
  for(const k of new Set(l.map(m=>m.imgKey)))if(imgCache[k])removeImg(k);
  drawMood();toast((l.length===1?'Excluído.':l.length+' itens excluídos.')+' Clique em Desfazer para voltar');
}
function undo(){
  endNote();const h=hist.pop();$('mUndo').disabled=!hist.length;if(!h)return;
  if(h.todos){for(const b of h.todos)if(mGet(b.id))mSave({...b});return drawMood()}
  if(h.lote){for(const x of h.lote)volta(x);seleciona(h.lote.map(x=>x.id).filter(mGet))}else volta(h);
  drawMood();
}
function volta(h){
  const cur=mGet(h.id),b=h.before;
  if(b){
    if(!cur&&b.imgKey&&imgCache[b.imgKey])track(fdb.collection('festa_imagens').doc(b.imgKey).set({data:imgCache[b.imgKey]}));
    mSave({...b});mF=pasta(b);sel=h.id;
  }else if(cur){mood=mood.filter(x=>x.id!==h.id);delDoc('festa_mood',h.id);removeImg(cur.imgKey)}
}
async function addMood(fs,k=modo==='tela'?'?':mF,at){
  if(!ready())return;
  fs=fs.filter(f=>f.type.startsWith('image/'));
  if(!fs.length)return toast('Isso não é um arquivo de imagem. De um site, copie a imagem e cole aqui.');
  const naTela=modo==='tela',p=at||(naTela?center():null);let n=0;if(naTela){cF='all';semLugar()}
  for(const f of fs){
    const r=await addImage(f);if(!r)continue;
    const s=caber(r.w,r.h);
    const o={id:newId('m'),tipo:'img',imgKey:r.key,...s,...(p?vaga(s.w,s.h,p):{}),ord:Math.max(0,...mood.map(m=>m.ord||0))+1,voto:k==='?'?'':k};
    n++;remember(o.id,null);mSave(o);if(naTela){sel=o.id;fitted=true}drawMood();
  }
  if(naTela&&n){const m=mGet(sel),r=mb.getBoundingClientRect();if(m&&(m.x*mv.z+mv.x<0||m.y*mv.z+mv.y<0||(m.x+m.w)*mv.z+mv.x>r.width||(m.y+m.h)*mv.z+mv.y>r.height))fit();return}
  if(n)toast((n===1?'1 imagem em ':n+' imagens em ')+nomePasta(k));
}
/* ver grande e decidir em sequência */
function verFoto(id){
  mCur=id;const m=mGet(id);if(!m)return $('mdlg').close();
  const i=mList.indexOf(id),s=imgSrc(m);
  $('mGrande').innerHTML=m.tipo==='texto'?`<p class="txt">${esc(m.texto)}</p>`:`<img src="${esc(s)}" alt="">`;
  $('mVotos').innerHTML=votos(m);$('mPos').textContent=`${i+1} de ${mList.length}`;
  $('mAnt').disabled=i<=0;$('mProx').disabled=i>=mList.length-1;
  if(!$('mdlg').open)$('mdlg').showModal();
}
const passo=d=>{const n=mList[mList.indexOf(mCur)+d];if(n)verFoto(n)};
$('mAnt').addEventListener('click',()=>passo(-1));
$('mProx').addEventListener('click',()=>passo(1));
$('mVotos').addEventListener('click',e=>{
  const b=e.target.closest('[data-v]');if(!b)return;
  mover(mCur,b.dataset.v);const n=mList[mList.indexOf(mCur)+1];
  if(mGet(mCur)?.voto!==b.dataset.v)verFoto(mCur);else if(n)verFoto(n);else $('mdlg').close();
});
$('mdlg').addEventListener('keydown',e=>{if(e.key==='ArrowLeft')passo(-1);if(e.key==='ArrowRight')passo(1)});
$('mdlg').addEventListener('click',e=>{if(e.target===$('mdlg'))$('mdlg').close()});

$('mGal').addEventListener('click',e=>{
  const el=e.target.closest('.foto');if(!el)return;const id=el.dataset.id,v=e.target.closest('[data-v]');
  if(v)return mover(id,v.dataset.v);
  if(e.target.closest('.lixo'))return delMood(id);
  if(e.target.closest('.ver')){mList=naPasta(mF).map(m=>m.id);verFoto(id)}
});
$('mPastas').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b){mF=b.dataset.p;drawMood()}});
$('mImg').addEventListener('click',()=>{if(ready())pick(l=>addMood(l))});
$('mUndo').addEventListener('click',undo);
/* arrastar a foto até a pasta, ou soltar arquivos em qualquer lugar da aba */
const mPag=document.querySelector('[data-page=moodboard]');let mDrag='';
const alvo=k=>document.querySelectorAll('.pasta').forEach(p=>p.classList.toggle('over',p.dataset.p===k));
$('mGal').addEventListener('dragstart',e=>{const el=e.target.closest('.foto');if(!el)return;mDrag=el.dataset.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','foto');el.classList.add('indo')});
$('mGal').addEventListener('dragend',e=>{e.target.closest('.foto')?.classList.remove('indo');mDrag='';alvo('')});
mPag.addEventListener('dragover',e=>{e.preventDefault();const p=e.target.closest('.pasta');alvo(p?p.dataset.p:mDrag?'':mF)});
mPag.addEventListener('dragleave',e=>{if(!mPag.contains(e.relatedTarget))alvo('')});
mPag.addEventListener('drop',e=>{
  e.preventDefault();const p=e.target.closest('.pasta'),id=mDrag;mDrag='';alvo('');
  if(id){if(p)mover(id,p.dataset.p,true)}else addMood([...e.dataTransfer.files],p?p.dataset.p:mF);
});
document.addEventListener('paste',e=>{
  if(tab!=='moodboard'||noteId||document.querySelector('dialog[open]'))return;
  const l=[...e.clipboardData.files];if(l.length){e.preventDefault();addMood(l)}
  else toast('Não achei imagem no que foi copiado. Clique com o botão direito na foto e escolha "Copiar imagem".');
});
document.addEventListener('keydown',e=>{
  if(tab==='moodboard'&&!noteId&&!document.querySelector('dialog[open]')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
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
    moodSrv=!s.metadata.fromCache;let l=limpaMood(data(s));
    if(act&&act.on&&act.curs)l=l.map(m=>act.curs.find(c=>c.id===m.id)||m); /* não solta a imagem que está na mão */
    if(noteId&&!l.some(m=>m.id===noteId)){const n=mGet(noteId);if(n)l.push(n)}
    mood=l;drawMood();if(tab==='moodboard'&&modo==='tela'&&!fitted&&mood.length)fit();
  },fail);
}
try{setModo(localStorage.getItem('festa-mood-modo'))}catch(e){setModo('tela')}
render();drawCheck();drawGuia();showTab(location.hash.slice(1));connect();
