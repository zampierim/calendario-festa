/* Moodboard, tela livre: arrastar, aumentar, zoom no scroll e minimapa. As imagens são as mesmas da galeria (abas.js). */
const mb=$('mb'),mw=$('mw'),cEls=new Map(),ptr=new Map();
let modo='tela',mapaT=0;
let mv={x:40,y:40,z:1},sel='',act=null,pinch=null,cF='all',fitted=false,noteId='',noteT,lastTap={id:'',t:0,x:0,y:0};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const topZ=()=>Math.max(0,...mood.map(m=>m.ord||0)),lowZ=()=>Math.min(0,...mood.map(m=>m.ord||0));
const okM=(m,f=cF)=>f==='all'||(f==='?'?!m.voto:m.voto===f);
const mBtn=(k,n,on)=>`<button type="button" class="sec${on?' on':''}" data-m="${k}">${n}</button>`;
function drawView(){mw.style.transform=`translate(${mv.x}px,${mv.y}px) scale(${mv.z})`;mw.style.setProperty('--z',mv.z);$('mZ').textContent=Math.round(mv.z*100)+'%';cancelAnimationFrame(mapaT);mapaT=requestAnimationFrame(drawMapa)}
function drawTela(){
  if(tab!=='moodboard'||modo!=='tela')return;
  semLugar();
  const ids=new Set(mood.map(m=>m.id)),low=lowZ();
  for(const [id,el] of cEls)if(!ids.has(id)){cEls.delete(id);el.remove()}
  if(sel&&!ids.has(sel))sel='';
  for(const m of mood){
    const txt=m.tipo==='texto';let el=cEls.get(m.id);
    if(!el){el=document.createElement('div');el.dataset.id=m.id;el.innerHTML=(txt?'<div class="nt"></div>':'<div class="wait"></div>')+'<span class="vt" hidden></span><span class="rz"></span>';cEls.set(m.id,el);mw.appendChild(el)}
    el.className='mi'+(sel===m.id?' sel':'')+(m.voto==='nao'?' nao':'');el.hidden=!okM(m);
    el.style.cssText=`left:${+m.x||0}px;top:${+m.y||0}px;width:${+m.w||200}px;${txt?'':`height:${+m.h||200}px;`}z-index:${Math.round((m.ord||0)-low)}`;
    if(txt){const n=el.firstChild;n.style.fontSize=(+m.fs||24)+'px';if(noteId!==m.id&&n.textContent!==(m.texto||''))n.textContent=m.texto||''}
    else if(el.firstChild.tagName!=='IMG'){const s=imgSrc(m);if(s){const im=new Image();im.draggable=false;im.alt='';im.onload=()=>drawView();im.src=s;el.firstChild.replaceWith(im)}}
    const v=el.querySelector('.vt');v.hidden=!m.voto;v.textContent=m.voto==='sim'?'♥ Legal':'✕ Não';
  }
  $('mHint').hidden=mood.length>0;
  setHTML($('mFil'),[['all','Tudo'],['sim','♥ Legal'],['nao','✕ Não'],['?','Decidir']].map(([k,n])=>`<button type="button" data-mf="${k}" class="${cF===k?'on':''}">${n} <b>${mood.filter(m=>okM(m,k)).length}</b></button>`).join(''));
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
  const H=m=>m.tipo==='texto'?(cEls.get(m.id)?.offsetHeight||100):+m.h;
  const x0=Math.min(...l.map(m=>m.x)),y0=Math.min(...l.map(m=>m.y)),x1=Math.max(...l.map(m=>m.x+m.w)),y1=Math.max(...l.map(m=>m.y+H(m)));
  mv.z=clamp(Math.min((r.width-60)/(x1-x0),(r.height-100)/(y1-y0),1),.1,4);
  mv.x=(r.width-(x1-x0)*mv.z)/2-x0*mv.z;mv.y=76+(r.height-100-(y1-y0)*mv.z)/2-y0*mv.z;drawView();
}
function addNote(p){
  if(!ready())return;
  p=p||center();cF='all';fitted=true;
  const o={id:newId('m'),tipo:'texto',texto:'',fs:24,x:Math.round(p.x-120),y:Math.round(p.y-30),w:240,h:0,ord:topZ()+1,voto:''};
  remember(o.id,null);mood.push(o);sel=o.id;drawTela();editNote(o.id);
}
function editNote(id){
  endNote();const n=cEls.get(id)?.firstChild;if(!n)return;
  noteId=id;n.contentEditable='true';n.classList.add('ed');n.focus();
  const r=document.createRange(),s=getSelection();r.selectNodeContents(n);r.collapse(false);s.removeAllRanges();s.addRange(r);drawTela();
}
function saveNote(){
  clearTimeout(noteT);const m=mGet(noteId),n=cEls.get(noteId)?.firstChild;if(!m||!n)return;
  const t=n.innerText.replace(/\n$/,'');if(t!==m.texto)mSave({...m,texto:t});
}
function endNote(){
  if(!noteId)return;saveNote();
  const id=noteId,n=cEls.get(id)?.firstChild;noteId='';
  if(n){n.contentEditable='false';n.classList.remove('ed')}
  const m=mGet(id);if(m&&!m.texto.trim()){mood=mood.filter(x=>x.id!==id);delDoc('festa_mood',id)}
  drawTela();
}
mw.addEventListener('input',()=>{clearTimeout(noteT);noteT=setTimeout(saveNote,500)});
mw.addEventListener('focusout',e=>{if(noteId&&e.target.classList.contains('nt'))endNote()});
mw.addEventListener('paste',e=>{if(noteId){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}});
/* mover, aumentar, navegar e pinça */
mb.addEventListener('mousedown',e=>{if(!e.target.closest('.msel,.nt.ed,.mapa,.mzoom'))e.preventDefault()});
mb.addEventListener('pointerdown',e=>{
  if(e.target.closest('.msel,.nt.ed,.mapa,.mzoom')||e.button>1)return;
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
  drawTela();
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
  act.cur=m;upsert(mood,m);drawTela();
});
const ptrEnd=e=>{
  if(!ptr.delete(e.pointerId))return;
  if(pinch){if(ptr.size<2)pinch=null;act=null;return drawTela()}
  const a=act;act=null;
  if(a&&a.on){if(e.type==='pointercancel')upsert(mood,a.orig);else{remember(a.id,a.orig);mSave(a.cur)}}
  drawTela();
  if(a&&a.t==='dbl'&&e.type==='pointerup'){if(a.id)editNote(a.id);else addNote(toWorld(a.x,a.y))}
};
mb.addEventListener('pointerup',ptrEnd);mb.addEventListener('pointercancel',ptrEnd);
mb.addEventListener('wheel',e=>{
  if(e.target.closest('.msel'))return;e.preventDefault();
  if(e.shiftKey){mv.x-=e.deltaY||e.deltaX;return drawView()}
  const d=clamp(e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1),-160,160);
  zoomAt(mv.z*Math.exp(-d*(e.ctrlKey?.008:.0016)),e.clientX,e.clientY);
},{passive:false});
mb.addEventListener('dragover',e=>{e.preventDefault();mb.classList.add('over')});
mb.addEventListener('dragleave',()=>mb.classList.remove('over'));
mb.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();mb.classList.remove('over');addMood([...e.dataTransfer.files],'?',toWorld(e.clientX,e.clientY))});
$('mTxt').addEventListener('click',()=>addNote());
$('mFit').addEventListener('click',fit);
$('mZ').addEventListener('click',()=>zoomAt(1));
$('mIn').addEventListener('click',()=>zoomAt(mv.z*1.25));
$('mOut').addEventListener('click',()=>zoomAt(mv.z/1.25));
$('mFil').addEventListener('click',e=>{const b=e.target.closest('[data-mf]');if(b){cF=b.dataset.mf;sel='';drawTela()}});
$('mSel').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]'),m=mGet(sel);if(!b||!m)return;const k=b.dataset.m;
  if(k==='del')return delMood(sel);
  if(k==='edit')return editNote(sel);
  if(k==='dup'){const o={...m,id:newId('m'),x:m.x+30,y:m.y+30,ord:topZ()+1};remember(o.id,null);mSave(o);sel=o.id;return drawTela()}
  remember(m.id,m);const n={...m};
  if(k==='sim'||k==='nao')n.voto=n.voto===k?'':k;
  if(k==='frente')n.ord=topZ()+1;
  if(k==='tras')n.ord=lowZ()-1;
  if(k==='maior')n.fs=Math.min(200,Math.round((n.fs||24)*1.25));
  if(k==='menor')n.fs=Math.max(10,Math.round((n.fs||24)/1.25));
  mSave(n);drawTela();
});
document.addEventListener('keydown',e=>{
  if(tab!=='moodboard'||modo!=='tela'||document.querySelector('dialog[open]'))return;
  if(noteId){if(e.key==='Escape')endNote();return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(e.ctrlKey||e.metaKey)return;
  if(e.key==='+'||e.key==='=')return zoomAt(mv.z*1.25);
  if(e.key==='-')return zoomAt(mv.z/1.25);
  if(e.key==='0')return fit();
  const m=mGet(sel);if(!m)return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return delMood(sel)}
  if(e.key==='Escape'){sel='';return drawTela()}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){e.preventDefault();const s=e.shiftKey?20:4;remember(m.id,m);mSave({...m,x:m.x+d[0]*s,y:m.y+d[1]*s});drawTela()}
});


/* ---------- lugar de cada imagem ---------- */
const alt=m=>m.tipo==='texto'?(cEls.get(m.id)?.offsetHeight||90):+m.h||200;
const caber=(w,h)=>{const k=Math.min(1,320/Math.max(w,h));return{w:Math.max(40,Math.round(w*k)),h:Math.max(40,Math.round(h*k))}};
/* Vaga mais perto do ponto pedido, sem cair em cima de outra imagem */
function vaga(w,h,p){
  const cheio=mood.filter(m=>m.x!==undefined).map(m=>[m.x-20,m.y-20,m.x+m.w+20,m.y+alt(m)+20]);
  for(let r=0;r<200;r++){const n=r?r*8:1;for(let i=0;i<n;i++){
    const a=i/n*2*Math.PI,x=Math.round(p.x-w/2+Math.cos(a)*r*40),y=Math.round(p.y-h/2+Math.sin(a)*r*40);
    if(!cheio.some(c=>x<c[2]&&x+w>c[0]&&y<c[3]&&y+h>c[1]))return{x,y}}}
  return{x:Math.round(p.x),y:Math.round(p.y)};
}
/* Imagens que vieram da galeria ainda não têm lugar na tela: entram embaixo das outras */
function semLugar(){
  const l=mood.filter(m=>m.x===undefined).sort((a,b)=>(a.ord||0)-(b.ord||0));if(!l.length)return;
  const c=mood.filter(m=>m.x!==undefined);let x=c.length?Math.min(...c.map(m=>m.x)):0,y=c.length?Math.max(...c.map(m=>m.y+alt(m)))+40:0;const x0=x;let h=0;
  for(const m of l){Object.assign(m,caber(m.w,m.h));if(x-x0>1400){x=x0;y+=h+24;h=0}m.x=x;m.y=y;x+=m.w+24;h=Math.max(h,m.h)}
}
function organizar(){
  if(!ready())return;endNote();
  const l=mood.filter(m=>okM(m)).sort((a,b)=>(a.ord||0)-(b.ord||0));if(!l.length)return;
  const r=mb.getBoundingClientRect(),H=280,larg=m=>m.tipo==='texto'?m.w:Math.round(m.w*H/m.h);
  const area=l.reduce((s,m)=>s+(larg(m)+24)*(H+24),0),W=Math.max(700,Math.sqrt(area*r.width/r.height)),antes=l.map(m=>({...m}));
  let x=0,y=0;
  for(const m of l){const w=larg(m);if(x&&x+w>W){x=0;y+=H+24}mSave({...m,x,y,w,h:m.tipo==='texto'?m.h:H});x+=w+24}
  rememberAll(antes);sel='';drawTela();fit();
}
$('mOrg').addEventListener('click',organizar);

/* ---------- minimapa ---------- */
const mapa=$('mapa');let mapaK=null,mapaOn=false;
function drawMapa(){
  const l=mood.filter(m=>okM(m)&&m.x!==undefined);mapa.hidden=!l.length;if(!l.length)return;
  const W=mapa.clientWidth,H=mapa.clientHeight,r=mb.getBoundingClientRect(),d=devicePixelRatio||1;if(!W||!r.width)return;
  if(mapa.width!==Math.round(W*d)||mapa.height!==Math.round(H*d)){mapa.width=Math.round(W*d);mapa.height=Math.round(H*d)}
  const v={x:-mv.x/mv.z,y:-mv.y/mv.z,w:r.width/mv.z,h:r.height/mv.z};
  if(!mapaOn||!mapaK){ /* enquanto arrasta no mapa a escala fica parada */
    const x0=Math.min(v.x,...l.map(m=>m.x)),y0=Math.min(v.y,...l.map(m=>m.y)),x1=Math.max(v.x+v.w,...l.map(m=>m.x+m.w)),y1=Math.max(v.y+v.h,...l.map(m=>m.y+alt(m)));
    const k=Math.min((W-12)/(x1-x0),(H-12)/(y1-y0));mapaK={k,x:(W-(x1-x0)*k)/2-x0*k,y:(H-(y1-y0)*k)/2-y0*k};
  }
  const {k,x,y}=mapaK,c=mapa.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,W,H);
  for(const m of [...l].sort((a,b)=>(a.ord||0)-(b.ord||0))){
    const q=[x+m.x*k,y+m.y*k,Math.max(2,m.w*k),Math.max(2,alt(m)*k)],im=cEls.get(m.id)?.querySelector('img');
    c.fillStyle='#8a8a8a';c.globalAlpha=m.voto==='nao'?.35:1;
    if(im&&im.complete&&im.naturalWidth)c.drawImage(im,...q);else c.fillRect(...q);
  }
  c.globalAlpha=1;const q=[x+v.x*k,y+v.y*k,v.w*k,v.h*k];
  c.fillStyle='rgba(0,0,0,.08)';c.fillRect(...q);c.strokeStyle='#000';c.lineWidth=2;c.strokeRect(...q);
}
const irMapa=e=>{const b=mapa.getBoundingClientRect(),r=mb.getBoundingClientRect(),wx=(e.clientX-b.left-mapa.clientLeft-mapaK.x)/mapaK.k,wy=(e.clientY-b.top-mapa.clientTop-mapaK.y)/mapaK.k;mv.x=r.width/2-wx*mv.z;mv.y=r.height/2-wy*mv.z;drawView()};
mapa.addEventListener('pointerdown',e=>{if(!mapaK)return;e.stopPropagation();mapa.setPointerCapture(e.pointerId);mapaOn=true;irMapa(e)});
mapa.addEventListener('pointermove',e=>{if(mapaOn)irMapa(e)});
for(const n of ['pointerup','pointercancel'])mapa.addEventListener(n,()=>{if(mapaOn){mapaOn=false;drawView()}});
new ResizeObserver(()=>{if(modo==='tela')drawView()}).observe(mb);

/* ---------- galeria ou tela ---------- */
function setModo(m){
  endNote();modo=m==='galeria'?'galeria':'tela';try{localStorage.setItem('festa-mood-modo',modo)}catch(e){}
  document.querySelectorAll('[data-modo]').forEach(b=>{b.classList.toggle('on',b.dataset.modo===modo);b.setAttribute('aria-pressed',b.dataset.modo===modo)});
  $('vGaleria').hidden=modo!=='galeria';$('vTela').hidden=modo!=='tela';$('mTxt').hidden=modo!=='tela';
  drawMood();if(modo==='tela'&&tab==='moodboard'&&!fitted&&mood.length)fit();
}
$('mModo').addEventListener('click',e=>{const b=e.target.closest('[data-modo]');if(b)setModo(b.dataset.modo)});
