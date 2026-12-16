/* Moodboard, tela livre: arrastar, aumentar, zoom no scroll e minimapa. As imagens são as mesmas da galeria (abas.js). */
const mb=$('mb'),mw=$('mw'),cEls=new Map(),ptr=new Map();
let modo='tela',mapaT=0;
let mv={x:40,y:40,z:1},sel='',act=null,pinch=null,cF='all',fitted=false,noteId='',noteT,lastTap={id:'',t:0,x:0,y:0};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const topZ=()=>Math.max(0,...mood.map(m=>m.ord||0)),lowZ=()=>Math.min(0,...mood.map(m=>m.ord||0));
const okM=(m,f=cF)=>f==='all'||(f==='?'?!m.voto&&m.tipo!=='forma':m.voto===f);
/* Seleção: sel é o item principal; grupo só vale enquanto o principal fizer parte dele */
let grupo=new Set(),selMode=false;
const selIds=()=>grupo.has(sel)?[...grupo]:sel?[sel]:[];
const seleciona=ids=>{grupo=new Set(ids);sel=[...grupo].pop()||''};
const alterna=(id,on)=>{const s=new Set(selIds());if(on)s.add(id);else s.delete(id);seleciona(s)};
function setSelMode(v){selMode=v;$('mSelM').classList.toggle('on',v);$('mSelM').setAttribute('aria-pressed',v);mb.classList.toggle('laca',v)}
/* Formas */
const FORMAS=[['ret','Quadrado',240,240],['circ','Círculo',240,240],['tri','Triângulo',240,210],['est','Estrela',240,240],['lin','Linha',320,40],['seta','Seta',320,60]];
function formaSVG(m){
  const w=+m.w,h=+m.h,c=/^#[0-9a-f]{6}$/i.test(m.cor||'')?m.cor:'#000000',s=m.vazia?8:0,i=s/2,y=h/2,t=Math.max(4,h/6);
  const pol=l=>`<polygon points="${l.map(p=>p.map(n=>n.toFixed(1)).join()).join(' ')}"/>`;
  const d={ret:()=>`<rect x="${i}" y="${i}" width="${w-s}" height="${h-s}"/>`,circ:()=>`<ellipse cx="${w/2}" cy="${y}" rx="${w/2-i}" ry="${y-i}"/>`,
    tri:()=>pol([[w/2,s],[w-s,h-i],[s,h-i]]),est:()=>pol(Array.from({length:10},(_,k)=>{const a=k*Math.PI/5-Math.PI/2,r=k%2?.4:1;return[w/2+Math.cos(a)*r*(w/2-s),y+Math.sin(a)*r*(y-s)]})),
    lin:()=>`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke-width="${t}"/>`,seta:()=>{const k=Math.min(h*.8,w/2);return`<line x1="0" y1="${y}" x2="${w-k*.8}" y2="${y}" stroke-width="${t}"/>`+`<polygon stroke="none" fill="${c}" points="${w},${y} ${w-k},0 ${w-k},${h}"/>`}}[m.forma];
  const reta=m.forma==='lin'||m.forma==='seta';
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="${m.vazia||reta?'none':c}" stroke="${c}" stroke-width="${s}" stroke-linejoin="round">${d?d():''}</svg>`;
}
function addForma(k){
  if(!ready())return;const f=FORMAS.find(x=>x[0]===k),p=center(),n=mood.filter(m=>m.tipo==='forma').length%6*24;cF='all';fitted=true;
  const z=1/clamp(mv.z,.25,1),w=Math.round(f[2]*z),h=Math.round(f[3]*z); /* com a tela afastada, nasce maior para dar para ver */
  const o={id:newId('m'),tipo:'forma',forma:k,cor:'#000000',vazia:false,ang:0,x:Math.round(p.x-w/2)+n,y:Math.round(p.y-h/2)+n,w,h,ord:topZ()+1,voto:''};
  remember(o.id,null);mSave(o);seleciona([o.id]);drawTela();
}
const mBtn=(k,n,on)=>`<button type="button" class="sec${on?' on':''}" data-m="${k}">${n}</button>`;
/* minimapa e zoom saem da frente quando a alça do item selecionado fica embaixo deles */
function libera(){
  const a=selIds().length===1&&cEls.get(sel)?.querySelector('.rz').getBoundingClientRect();
  for(const el of [$('mapa'),document.querySelector('.mzoom')]){const r=el.getBoundingClientRect();el.classList.toggle('sai',!!a&&a.width>0&&a.right>r.left-4&&a.left<r.right+4&&a.bottom>r.top-4&&a.top<r.bottom+4)}
}
function drawView(){mw.style.transform=`translate(${mv.x}px,${mv.y}px) scale(${mv.z})`;mw.style.setProperty('--z',mv.z);$('mZ').textContent=Math.round(mv.z*100)+'%';cancelAnimationFrame(mapaT);mapaT=requestAnimationFrame(()=>{drawMapa();libera()})}
function drawTela(){
  if(tab!=='moodboard'||modo!=='tela')return;
  semLugar();
  const ids=new Set(mood.map(m=>m.id)),low=lowZ();
  for(const [id,el] of cEls)if(!ids.has(id)){cEls.delete(id);el.remove()}
  if(selIds().some(i=>!ids.has(i)))seleciona(selIds().filter(i=>ids.has(i)));
  const ss=new Set(selIds()),muitos=ss.size>1;
  for(const m of mood){
    const txt=m.tipo==='texto',fm=m.tipo==='forma';let el=cEls.get(m.id);
    if(!el){el=document.createElement('div');el.dataset.id=m.id;el.innerHTML=(txt?'<div class="nt"></div>':fm?'<div class="fm"></div>':'<div class="wait"></div>')+'<span class="vt" hidden></span><span class="rz"></span>';cEls.set(m.id,el);mw.appendChild(el)}
    el.className='mi'+(ss.has(m.id)?' sel'+(muitos?' varios':''):'')+(m.voto==='nao'?' nao':'');el.hidden=!okM(m);
    el.style.cssText=`left:${+m.x||0}px;top:${+m.y||0}px;width:${+m.w||200}px;${txt?'':`height:${+m.h||200}px;`}z-index:${Math.round((m.ord||0)-low)}${fm&&m.ang?`;transform:rotate(${+m.ang}deg)`:''}`;
    if(txt){const n=el.firstChild;n.style.fontSize=(+m.fs||24)+'px';if(noteId!==m.id&&n.textContent!==(m.texto||''))n.textContent=m.texto||''}
    else if(fm)setHTML(el.firstChild,formaSVG(m));
    else if(el.firstChild.tagName!=='IMG'){const s=imgSrc(m);if(s){const im=new Image();im.draggable=false;im.alt='';im.onload=()=>drawView();im.src=s;el.firstChild.replaceWith(im)}}
    const v=el.querySelector('.vt');v.hidden=!m.voto;v.textContent=m.voto==='sim'?'♥ Legal':'✕ Não';
  }
  $('mHint').hidden=mood.length>0;
  setHTML($('mFil'),[['all','Tudo'],['sim','♥ Legal'],['nao','✕ Não'],['?','Decidir']].map(([k,n])=>`<button type="button" data-mf="${k}" class="${cF===k?'on':''}">${n} <b>${mood.filter(m=>okM(m,k)).length}</b></button>`).join(''));
  const s=mGet(sel);$('mSel').hidden=!s||!!noteId;$('mTip').hidden=!$('mSel').hidden;
  if(s&&(muitos||s.tipo==='forma')){
    const l=[...ss].map(mGet),fs=l.every(m=>m.tipo==='forma'),reta=m=>m.forma==='lin'||m.forma==='seta';
    setHTML($('mSel'),(muitos?`<span class="nsel">${l.length} itens</span>`:'')+(fs?'<label class="cor" title="Cor">Cor<input type="color" data-cor aria-label="Cor da forma"></label>'+(l.some(m=>!reta(m))?mBtn('vazia','Só contorno',l.filter(m=>!reta(m)).every(m=>m.vazia)):'')+mBtn('gira','Girar'):'')+(l.some(m=>m.tipo!=='forma')?mBtn('sim','♥ Legal',l.every(m=>m.tipo==='forma'||m.voto==='sim'))+mBtn('nao','✕ Não',l.every(m=>m.tipo==='forma'||m.voto==='nao')):'')+mBtn('frente','Frente')+mBtn('tras','Atrás')+mBtn('dup','Duplicar')+mBtn('del','Excluir'));
    const c=$('mSel').querySelector('[data-cor]');if(c&&c!==document.activeElement)c.value=s.cor||'#000000';
  }else if(s)setHTML($('mSel'),mBtn('sim','♥ Legal',s.voto==='sim')+mBtn('nao','✕ Não',s.voto==='nao')+(s.tipo==='texto'?mBtn('edit','Escrever')+mBtn('menor','A−')+mBtn('maior','A+'):'')+mBtn('frente','Frente')+mBtn('tras','Atrás')+mBtn('dup','Duplicar')+mBtn('del','Excluir'));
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
    if(act&&act.on&&act.origs)for(const o of act.origs)upsert(mood,o);act=null;fimLaco();
    const [a,b]=[...ptr.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:mv.z,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};return;
  }
  /* a alça do item selecionado vale mesmo com outro item por cima */
  const al=e.button===0&&selIds().length===1&&cEls.get(sel)?.querySelector('.rz').getBoundingClientRect(),pega=!!al&&al.width>0&&Math.hypot(al.x+al.width/2-e.clientX,al.y+al.height/2-e.clientY)<14;
  const el=e.button===1?null:pega?cEls.get(sel):e.target.closest('.mi'),id=el&&mGet(el.dataset.id)?el.dataset.id:'',now=Date.now();
  const dbl=e.button===0&&lastTap.id===id&&now-lastTap.t<380&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<12;
  lastTap={id,t:dbl?0:now,x:e.clientX,y:e.clientY};
  const soma=e.button===0&&(e.shiftKey||e.ctrlKey||e.metaKey||selMode),rz=!!id&&(pega||!!e.target.closest('.rz')),tinha=selIds().includes(id);let solto='';
  if(id&&!rz){if(soma){if(tinha)solto='tira';else alterna(id,true)}else if(tinha&&selIds().length>1)solto='so';else seleciona([id])}
  else if(!id&&!soma&&e.button===0)seleciona([]);
  if(dbl&&!soma&&(!id||mGet(id).tipo==='texto'))act={t:'dbl',id,x:e.clientX,y:e.clientY};
  else act=id?{t:rz?'size':'move',id,solto,origs:(rz?[id]:selIds()).map(i=>({...mGet(i)})),sx:e.clientX,sy:e.clientY}:soma?{t:'laco',sx:e.clientX,sy:e.clientY,base:selIds()}:{t:'pan',sx:e.clientX,sy:e.clientY,ox:mv.x,oy:mv.y};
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
  if(act.t==='laco')return laco(act,e);
  if(act.t==='move'){act.curs=act.origs.map(o=>({...o,x:Math.round(o.x+dx/mv.z),y:Math.round(o.y+dy/mv.z)}));for(const m of act.curs)upsert(mood,m);return drawTela()}
  const o=act.origs[0],m={...o};
  if(o.tipo==='forma'){
    const a=-(o.ang||0)*Math.PI/180,k=o.ang?2:1,lx=(dx*Math.cos(a)-dy*Math.sin(a))/mv.z*k,ly=(dx*Math.sin(a)+dy*Math.cos(a))/mv.z*k;
    m.w=Math.max(24,Math.round(o.w+lx));m.h=Math.max(24,Math.round(o.h+ly));
    if(o.ang){m.x=Math.round(o.x-(m.w-o.w)/2);m.y=Math.round(o.y-(m.h-o.h)/2)} /* girada: cresce a partir do centro */
  }else if(o.tipo==='texto')m.w=Math.max(80,Math.round(o.w+dx/mv.z));
  else{const k=Math.max(40/Math.min(o.w,o.h),1+Math.max(dx/mv.z/o.w,dy/mv.z/o.h));m.w=Math.round(o.w*k);m.h=Math.round(o.h*k)}
  act.curs=[m];upsert(mood,m);drawTela();
});
/* laço: arrastar no fundo seleciona tudo o que o retângulo tocar */
function laco(a,e){
  const r=mb.getBoundingClientRect(),x0=Math.min(a.sx,e.clientX),y0=Math.min(a.sy,e.clientY),x1=Math.max(a.sx,e.clientX),y1=Math.max(a.sy,e.clientY),b=$('mLaco');
  b.hidden=false;b.style.cssText=`left:${x0-r.left-mb.clientLeft}px;top:${y0-r.top-mb.clientTop}px;width:${x1-x0}px;height:${y1-y0}px`;
  const p=toWorld(x0,y0),q=toWorld(x1,y1);
  seleciona([...a.base,...mood.filter(m=>okM(m)&&m.x<q.x&&m.x+m.w>p.x&&m.y<q.y&&m.y+alt(m)>p.y).map(m=>m.id)]);drawTela();
}
const fimLaco=()=>{$('mLaco').hidden=true};
const ptrEnd=e=>{
  if(!ptr.delete(e.pointerId))return;
  if(pinch){if(ptr.size<2)pinch=null;act=null;return drawTela()}
  const a=act;act=null;fimLaco();
  if(a&&a.on&&a.origs){if(e.type==='pointercancel')for(const o of a.origs)upsert(mood,o);else{rememberLote(a.origs.map(o=>({id:o.id,before:o})));for(const m of a.curs)mSave(m)}}
  else if(a&&!a.on&&e.type==='pointerup'){if(a.solto==='tira')alterna(a.id,false);if(a.solto==='so')seleciona([a.id]);if(a.t==='laco'&&selMode)seleciona([])}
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
  const l=selIds().map(mGet).sort((a,b)=>(a.ord||0)-(b.ord||0));
  if(k==='del')return delVarios(l.map(x=>x.id));
  if(l.length>1||m.tipo==='forma'){
    if(k==='dup'){const n=l.map((x,i)=>({...x,id:newId('m'),x:x.x+30,y:x.y+30,ord:topZ()+1+i}));rememberLote(n.map(o=>({id:o.id,before:null})));n.forEach(mSave);seleciona(n.map(o=>o.id));return drawTela()}
    const v=l.filter(x=>x.tipo!=='forma'),tudo=v.every(x=>x.voto===k),cheias=l.some(x=>!x.vazia),t=topZ(),z=lowZ();
    rememberLote(l.map(x=>({id:x.id,before:{...x}})));
    l.forEach((x,i)=>{const n={...x};
      if((k==='sim'||k==='nao')&&x.tipo!=='forma')n.voto=tudo?'':k;
      if(k==='frente')n.ord=t+1+i;if(k==='tras')n.ord=z-l.length+i;
      if(k==='vazia')n.vazia=cheias;if(k==='gira')n.ang=((x.ang||0)+45)%360;
      mSave(n)});
    return drawTela();
  }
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
/* cor: mostra na hora, grava quando a pessoa termina de escolher */
let corAntes=null;
$('mSel').addEventListener('input',e=>{if(e.target.dataset.cor===undefined)return;const l=selIds().map(mGet);corAntes=corAntes||l.map(m=>({id:m.id,before:{...m}}));for(const m of l)upsert(mood,{...m,cor:e.target.value});drawTela()});
$('mSel').addEventListener('change',e=>{if(e.target.dataset.cor===undefined||!corAntes)return;const l=corAntes;corAntes=null;rememberLote(l);for(const x of l){const m=mGet(x.id);if(m)mSave({...m,cor:e.target.value})}drawTela()});
$('mSelM').addEventListener('click',()=>{setSelMode(!selMode);if(selMode)toast('Arraste no fundo ou clique nos itens para selecionar vários')});
$('fMenu').innerHTML=FORMAS.map(([k,n,w,h])=>`<button type="button" data-forma="${k}">${formaSVG({forma:k,cor:'#000000',w:28,h:k==='seta'?16:k==='lin'?20:28})}<span>${n}</span></button>`).join('');
const fMenu=v=>{$('fMenu').hidden=!v;$('mForma').setAttribute('aria-expanded',v)};
$('mForma').addEventListener('click',()=>fMenu($('fMenu').hidden));
$('fMenu').addEventListener('click',e=>{const b=e.target.closest('[data-forma]');if(b){fMenu(false);addForma(b.dataset.forma)}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.fwrap'))fMenu(false)},true);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')fMenu(false);
  if(tab!=='moodboard'||modo!=='tela'||document.querySelector('dialog[open]'))return;
  if(noteId){if(e.key==='Escape')endNote();return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();seleciona(mood.filter(m=>okM(m)).map(m=>m.id));return drawTela()}
  if(e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'&&selMode)setSelMode(false);
  if(e.key==='+'||e.key==='=')return zoomAt(mv.z*1.25);
  if(e.key==='-')return zoomAt(mv.z/1.25);
  if(e.key==='0')return fit();
  const m=mGet(sel);if(!m)return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return delVarios(selIds())}
  if(e.key==='Escape'){seleciona([]);return drawTela()}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){e.preventDefault();const s=e.shiftKey?20:4;const l=selIds().map(mGet);rememberLote(l.map(m=>({id:m.id,before:{...m}})));for(const m of l)mSave({...m,x:m.x+d[0]*s,y:m.y+d[1]*s});drawTela()}
});


/* ---------- lugar de cada imagem ---------- */
const alt=m=>m.tipo==='texto'?(cEls.get(m.id)?.offsetHeight||Math.round((m.fs||24)*1.3)+28):+m.h||200;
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
/* O lugar fica guardado: senão as imagens pulariam a cada atualização. No banco só grava com dados vindos do servidor. */
const lugar={};
function semLugar(){
  for(const m of mood)if(m.x===undefined&&lugar[m.id])Object.assign(m,lugar[m.id]);
  const l=mood.filter(m=>m.x===undefined).sort((a,b)=>(a.ord||0)-(b.ord||0));if(!l.length)return;
  const c=mood.filter(m=>m.x!==undefined);let x=c.length?Math.min(...c.map(m=>m.x)):0,y=c.length?Math.max(...c.map(m=>m.y+alt(m)))+40:0;const x0=x;let h=0;
  for(const m of l){if(m.tipo==='img'&&Math.max(m.w,m.h)>700)Object.assign(m,caber(m.w,m.h));if(x>x0&&x-x0+m.w>1800){x=x0;y+=h+24;h=0}m.x=x;m.y=y;lugar[m.id]={x:m.x,y:m.y,w:m.w,h:m.h};if(moodSrv)putDoc('festa_mood',m);x+=m.w+24;h=Math.max(h,alt(m))}
}
function organizar(){
  if(!ready())return;endNote();
  const l=mood.filter(m=>okM(m)).sort((a,b)=>(a.ord||0)-(b.ord||0));if(!l.length)return;
  const r=mb.getBoundingClientRect(),H=280,larg=m=>m.tipo==='texto'?m.w:Math.round(m.w*(m.tipo==='forma'?Math.min(1,H/m.h):H/m.h));
  const area=l.reduce((s,m)=>s+(larg(m)+24)*(H+24),0),W=Math.max(700,Math.sqrt(area*r.width/r.height)),antes=l.map(m=>({...m}));
  let x=0,y=0;
  for(const m of l){const w=larg(m);if(x&&x+w>W){x=0;y+=H+24}mSave({...m,x,y,w,h:m.tipo==='texto'?m.h:m.tipo==='forma'?Math.min(H,m.h):H});x+=w+24}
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
    c.fillStyle=m.tipo==='forma'&&/^#[0-9a-f]{6}$/i.test(m.cor)?m.cor:'#8a8a8a';c.globalAlpha=m.voto==='nao'?.35:1;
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
  $('vGaleria').hidden=modo!=='galeria';$('vTela').hidden=modo!=='tela';$('mTxt').hidden=modo!=='tela';document.querySelector('.fwrap').hidden=modo!=='tela';
  drawMood();if(modo==='tela'&&tab==='moodboard'&&!fitted&&mood.length)fit();
}
$('mModo').addEventListener('click',e=>{const b=e.target.closest('[data-modo]');if(b)setModo(b.dataset.modo)});
