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
let selected=cases[0],token=0;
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
  $('#scene-name').textContent=(c.dataset==='Main paper'?'':c.dataset+' · ')+c.file;
 }catch(error){
  if(request!==token)return;
  l.replaceChildren();r.replaceChildren();$('#scene-name').textContent='Could not load this example. Try selecting it again.';console.error(error);
 }finally{if(request===token)stage.setAttribute('aria-busy','false')}
}
for(const b of $$('[data-task]')) b.onclick=()=>{const task=b.dataset.task;if(selected.task===task)return;selected=cases.find(c=>c.task===task);makeCaseList(task);comparison.value='';selectCase(selected)};
comparison.onchange=paint;makeCaseList('sr');selectCase(selected);
for(const b of $$('[data-pending]'))b.onclick=()=>{$('#pending-title').textContent=b.dataset.pending+' coming soon';$('#pending-dialog').showModal()};
$('#pending-dialog').addEventListener('click',e=>{if(e.target===$('#pending-dialog'))$('#pending-dialog').close()});
$('#copy-cite').onclick=async()=>{
 const bib=$('#bib');
 try{await navigator.clipboard.writeText(bib.textContent);$('#copy-status').textContent='Copied.'}
 catch{const sel=getSelection(),range=document.createRange();range.selectNodeContents(bib);sel.removeAllRanges();sel.addRange(range);$('#copy-status').textContent='BibTeX selected. Use your copy shortcut.'}
};

const method=$('#method-live'), methodPlay=$('#method-play');
const methodSteps=[
 ['RRS','Subtract the shared input.','Subtract the low-quality latent from both the high-quality reference and the student prediction. The two residual maps describe what each adds beyond the degraded input.'],
 ['ISS','Find repeats inside the reference.','Find similar local structures in the high-quality residual map. Use those reference patches for attraction and the student residuals at the same positions for repulsion.'],
 ['HSW','Estimate the drift.','Weight the sample sets to estimate how the query residual should move. The attraction weights depend on the high-quality residuals, rather than on the student’s current errors.'],
 ['HPR','Train on fine detail.','Decode the drifted target and apply the regression loss to high-pass image components. The paired reconstruction losses keep the result faithful to the reference.']
];
let clock=null, step=0;
function showStep(n){
 step=n;method.dataset.stage=String(n);
 pressed('[data-step]','step',String(n));
 const [short,heading,description]=methodSteps[n];
 $('#method-kicker').textContent='STEP 0'+(n+1)+' / '+short;
 $('#method-heading').textContent=heading;$('#method-body').textContent=description;
}
function pauseMethod(){
 if(clock!==null)clearInterval(clock);clock=null;
 methodPlay.setAttribute('aria-pressed','false');methodPlay.textContent='Play animation';
}
function runMethod(){
 if(clock!==null)return;
 methodPlay.setAttribute('aria-pressed','true');methodPlay.textContent='Pause animation';
 clock=setInterval(()=>showStep((step+1)%methodSteps.length),4800);
}
methodPlay.onclick=()=>clock===null?runMethod():pauseMethod();
for(const b of $$('[data-step]'))b.onclick=()=>{pauseMethod();showStep(+b.dataset.step)};
if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){
 const once=new IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting))return;once.disconnect(); if(step===0 && clock===null)runMethod()},{threshold:.55});
 once.observe(method);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseMethod()});
$('.pageviews').addEventListener('error',e=>{e.currentTarget.hidden=true});
