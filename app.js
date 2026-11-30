'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const modelLabel=k=>k==='GT'?'Reference (GT)':k==='Input'?'Degraded input':k;
function slider(range,stage){
 const r=$(range),p=$(stage);
 function render(){p.style.setProperty('--split',r.value+'%');r.setAttribute('aria-valuetext',r.value+'% left image')}
 function move(e){const b=r.getBoundingClientRect();r.value=Math.max(0,Math.min(100,Math.round((e.clientX-b.left)/b.width*100)));render()}
 r.addEventListener('input',render);
 r.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();r.focus({preventScroll:true});r.setPointerCapture(e.pointerId);move(e)});
 r.addEventListener('pointermove',e=>{if(r.hasPointerCapture(e.pointerId))move(e)});
 render();
}
slider('#hero-range','#peek');slider('#detail-range','#lab-peek');
const cases=window.OTTER_CASES, cache=new Map(), l=$('#view-left'), r=$('#view-right'), comparison=$('#compare');
let selected=cases[0],view='detail',token=0;
function pressed(buttons,attr,value){for(const b of $$(buttons))b.setAttribute('aria-pressed',String(b.dataset[attr]===value))}
function makeCaseList(task){
 pressed('[data-task]','task',task);
 $('#case-list').replaceChildren(...cases.filter(c=>c.task===task).map(c=>{
  const b=document.createElement('button'),name=document.createElement('span'),tag=document.createElement('em');b.type='button';b.dataset.id=c.id;
  b.setAttribute('aria-pressed',String(selected.id===c.id));name.textContent=c.title;tag.textContent=c.dataset;
  b.append(name,tag);b.onclick=()=>selectCase(c);return b;
 }));
}
function selectCase(c){
 selected=c;pressed('[data-id]','id',c.id);
 const old=comparison.value;
 const options=c.models.filter(k=>k!=='OTTER').map(k=>new Option(modelLabel(k),k));
 comparison.replaceChildren(...options);
 comparison.value=c.models.includes(old)&&old!=='OTTER'?old:c.task==='sr'?'PiSA-SR':c.models.includes('Input')?'Input':'MoCE-IR';
 paint();
}
function load(c){
 if(!cache.has(c.id))cache.set(c.id,new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=c.src;
  script.onload=()=>window.OTTER_IMAGES[c.id]?resolve(window.OTTER_IMAGES[c.id]):reject(new Error(c.id));
  script.onerror=()=>{cache.delete(c.id);script.remove();reject(new Error(c.src))};document.head.append(script);
 }));
 return cache.get(c.id);
}
function frame(data,model,c){
 let im=new Image();im.src=data[model];im.alt=modelLabel(model)+' · '+c.file;
 if(view==='detail'){
  const [x,y,x2]=c.box, side=x2-x;
  im.style.setProperty('--zoom',100*c.px/side+'%');im.style.setProperty('--x',-100*x/side+'%');im.style.setProperty('--y',-100*y/side+'%');
 }
 return im;
}
async function paint(){
 const request=++token,c=selected,k=comparison.value, stage=$('#lab-peek');
 stage.setAttribute('aria-busy','true');
 try{
  const data=await load(c);
  const imgs=[frame(data,k,c),frame(data,'OTTER',c)];await Promise.all(imgs.map(i=>i.decode()));
  if(request!==token)return;
  l.replaceChildren(imgs[0]);r.replaceChildren(imgs[1]);$('#label-left').textContent=modelLabel(k);
  $('#scene-name').textContent=c.dataset+' · '+c.file;
 }catch(error){
  if(request!==token)return;
  l.replaceChildren();r.replaceChildren();$('#scene-name').textContent='Could not load this example. Try selecting it again.';console.error(error);
 }finally{if(request===token)stage.setAttribute('aria-busy','false')}
}
for(const b of $$('[data-task]')) b.onclick=()=>{const task=b.dataset.task;if(selected.task===task)return;selected=cases.find(c=>c.task===task);makeCaseList(task);comparison.value='';selectCase(selected)};
for(const b of $$('[data-view]'))b.onclick=()=>{view=b.dataset.view;pressed('[data-view]','view',view);paint()};
comparison.onchange=paint;makeCaseList('sr');selectCase(selected);
for(const b of $$('[data-pending]'))b.onclick=()=>{$('#pending-title').textContent=b.dataset.pending+' coming soon';$('#pending-dialog').showModal()};
$('#pending-dialog').addEventListener('click',e=>{if(e.target===$('#pending-dialog'))$('#pending-dialog').close()});
$('#copy-cite').onclick=async()=>{
 const bib=$('#bib');
 try{await navigator.clipboard.writeText(bib.textContent);$('#copy-status').textContent='Copied.'}
 catch{const sel=getSelection(),range=document.createRange();range.selectNodeContents(bib);sel.removeAllRanges();sel.addRange(range);$('#copy-status').textContent='BibTeX selected. Use your copy shortcut.'}
};
