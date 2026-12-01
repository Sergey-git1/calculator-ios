'use strict';
const APP_VERSION='0.2.11';
const $=id=>document.getElementById(id);
const expr=$('expr'), result=$('result'), keys=$('keys'), menu=$('menu');

// Same deterministic mineral texture as Android 0.1.18, mirrored at tile edges.
function applyStoneBackground(){
 const n=384,canvas=document.createElement('canvas');canvas.width=canvas.height=n*2;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const tile=document.createElement('canvas');tile.width=tile.height=n;
 const t=tile.getContext('2d');if(!t)return;
 const im=t.createImageData(n,n);
 function grain(x,y,seed){let v=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1274126177))|0;v=Math.imul(v^(v>>>13),1274126177);v^=v>>>16;return (v&65535)/32767.5-1}
 function noise(x,y,seed){const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=grain(ix,iy,seed),b=grain(ix+1,iy,seed),c=grain(ix,iy+1,seed),d=grain(ix+1,iy+1,seed);return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const warp=2.1*noise(x/11,y/19,3),m=3*noise((x+warp)/7,y/21,5)+1.8*noise((x+warp)/4.2,y/12,7)+.65*noise(x/17,y/26,11)+.25*grain(x,y,13);const v=Math.max(172,Math.min(222,Math.round(198+1.87*m))),i=(y*n+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}
 t.putImageData(im,0,0);
 for(let y=0;y<2;y++)for(let x=0;x<2;x++){ctx.save();ctx.translate(x?2*n:0,y?2*n:0);ctx.scale(x?-1:1,y?-1:1);ctx.drawImage(tile,0,0);ctx.restore()}
 $('calc').style.backgroundImage='url("'+canvas.toDataURL('image/png')+'")';
 $('calc').style.backgroundSize=(2*n/(window.devicePixelRatio||1))+'px';
}
try{applyStoneBackground()}catch{}

const fresh=()=>({screens:[''],screen:0,memory:Array(10).fill(null),cell:0,history:[]});
let state=fresh(), pos=0, end=0, undo=null, timer;
try{const x=JSON.parse(localStorage.getItem('calc-v1'));if(x&&Array.isArray(x.screens)&&Array.isArray(x.memory)&&Array.isArray(x.history))state=x}catch{}
const undoStack=[];
function undoEdit(){if(!undoStack.length)return;undo=null;const old=undoStack.pop();applyEdit(old)}
let saveTimer=null,dirty=false;
function save(){clearTimeout(saveTimer);saveTimer=null;try{localStorage.setItem('calc-v1',JSON.stringify(state));dirty=false}catch{dirty=true;toast('Не удалось сохранить данные')}}
function scheduleSave(){dirty=true;clearTimeout(saveTimer);saveTimer=setTimeout(save,180)}
function flushSave(){if(dirty)save()}
window.addEventListener('pagehide',flushSave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()});
const ungroup=s=>s.replace(/[ \u00a0\u202f]/g,'');
const grouped=s=>s.replace(/[0-9]+(?:[,.][0-9]*)?(?:[eE][+−-]?[0-9]*)?/g,n=>n.replace(/^\d+/,d=>d.replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')));
function visualOffset(s,p){let i=0,n=0;while(i<s.length&&n<p){if(!/[ \u00a0\u202f]/.test(s[i]))n++;i++}return i}
const current=()=>state.screens[state.screen]||'';
const numberFormat=new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:15});
const fmt=n=>n==null?'':numberFormat.format(n);
const raw=n=>String(n).replace('.',',').replace(/-/g,'−');
function value(){try{return calculate(current())}catch{return null}}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),1700)}
function offsets(){
 const sel=getSelection();if(!sel||!sel.rangeCount)return;
 const r=sel.getRangeAt(0);if(!expr.contains(r.startContainer)||!expr.contains(r.endContainer))return;
 const a=document.createRange();a.selectNodeContents(expr);a.setEnd(r.startContainer,r.startOffset);pos=ungroup(a.toString()).length;
 a.setEnd(r.endContainer,r.endOffset);end=ungroup(a.toString()).length;
}
function restore(){
 if(document.activeElement!==expr)return;
 const walker=document.createTreeWalker(expr,NodeFilter.SHOW_TEXT);let nodes=[],n;while(n=walker.nextNode())nodes.push(n);
 function point(i){for(const node of nodes){if(i<=node.length)return [node,i];i-=node.length}return [expr,expr.childNodes.length]}
 const r=document.createRange();r.setStart(...point(visualOffset(expr.textContent,pos)));r.setEnd(...point(visualOffset(expr.textContent,end)));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
}
let renderedExpression=null;
function display(defer=false){
 const str=grouped(current());const redraw=renderedExpression!==str||expr.textContent!==str;if(redraw){expr.replaceChildren();
 for(const part of str.split(/([+−×/*%^√()\-])/).filter(Boolean)){const span=document.createElement('span');span.textContent=part;if(/^[+−×/*%^√()\-]$/.test(part))span.className='op';expr.append(span)}
 renderedExpression=str;}
 const n=value();result.textContent=n===null?'':'='+fmt(n);
 $('screen').textContent=state.screen+1;
 const m=state.memory[state.cell];$('memory').textContent=m===null?'':'Память '+(state.cell+1)+': '+fmt(m);
 const k=keys.querySelector('[data-key="cell"]');if(k)k.textContent='П'+(state.cell+1);
 if(redraw)restore();if(defer)scheduleSave();else save();
}
function update(s,p=s.length,defer=false){if(s!==current()){if(undoStack.length>=100)undoStack.shift();undoStack.push(current())}applyEdit(s,p,defer)}
function applyEdit(s,p=s.length,defer=false){state.screens[state.screen]=s;pos=end=p;display(defer)}
function insert(s){undo=null;offsets();const t=current();update(t.slice(0,pos)+s+t.slice(end),pos+s.length,true)}
function remove(){undo=null;offsets();let t=current();if(pos!==end)update(t.slice(0,pos)+t.slice(end),pos,true);else if(pos>0)update(t.slice(0,pos-1)+t.slice(pos),pos-1,true)}
function recordHistory(t,n,dedup=false){const last=state.history[0];if(dedup&&last&&last.expression===t&&last.result===n)return;state.history.unshift({expression:t,result:n,time:Date.now()})}
function finish(){
 const t=current(),n=value();if(n===null){if(t)toast('Проверь выражение');return}
 if(undo&&undo.kind==='eq'&&t===undo.after){const old=undo.before;undo=null;update(old);return}
 const after=raw(n);if(t===after){recordHistory(t,n,true);save();return;}
 recordHistory(t,n);undo={kind:'eq',before:t,after};update(after);
}
function clear(){if(current()){undo=null;update('')}}
function selectScreen(n){if(n!==state.screen)undoStack.length=0;state.screen=n;while(state.screens.length<=n)state.screens.push('');pos=end=current().length;undo=null;display()}
function choose(title,items){$('menuTitle').textContent=title;const box=$('choices');box.replaceChildren();for(const [label,action] of items){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{menu.close();action()};box.append(b)}menu.showModal()}
function memoryMenu(){choose('Ячейки памяти',state.memory.map((n,i)=>['Память '+(i+1)+(n===null?' — пусто':': '+fmt(n))+(i===state.cell?' ✓':''),()=>{state.cell=i;display()}]))}
function screensMenu(){choose('Рабочие экраны',state.screens.map((s,i)=>['Экран '+(i+1)+(s?' — '+s:''),()=>selectScreen(i)]).concat(state.screens.length<20?[['＋ Новый экран',()=>selectScreen(state.screens.length)]]:[],[['Дополнительно',()=>defs.extra[3]()]]))}
function mem(delta){const n=value();if(n===null)return;const next=Number(((state.memory[state.cell]||0)+delta*n).toPrecision(15));if(!Number.isFinite(next)){toast('Слишком большое число');return}recordHistory(current(),n);state.memory[state.cell]=next;display()}
async function copy(s){try{await navigator.clipboard.writeText(s);toast('Скопировано')}catch{toast('Копирование недоступно')}}
async function paste(){let s;try{s=await navigator.clipboard.readText()}catch{s=prompt('Вставьте число или выражение:')};if(s){s=s.trim().replace(/[\s\u00a0\u202f]/g,'').replace(/÷/g,'/').replace(/\*/g,'×').replace(/-/g,'−').replace(/\./g,',');if(/^[0-9eE,×/+\-−%^√()]+$/.test(s))insert(s);else toast('Буфер не содержит выражение')}}
function history(){
 $('calc').hidden=true;$('history').hidden=false;const box=$('records');box.replaceChildren();
 for(const [i,h] of state.history.entries()){const a=document.createElement('article'),line=document.createElement('div'),l=document.createElement('button'),r=document.createElement('button'),time=document.createElement('time'),eq=document.createElement('span');line.className='line';l.textContent=grouped(h.expression);r.textContent=fmt(h.result);eq.textContent='=';l.onclick=()=>{back();update(h.expression)};r.onclick=()=>{back();insert(raw(h.result))};time.textContent=new Date(h.time).toLocaleString('ru-RU');line.append(l,eq,r);a.append(line,time);a.oncontextmenu=e=>{e.preventDefault();choose('Запись истории',[['Удалить',()=>{state.history.splice(i,1);save();history()}],['Копировать выражение',()=>copy(h.expression)],['Копировать результат',()=>copy(raw(h.result))]])};box.append(a)}
}
function back(){$('history').hidden=true;$('calc').hidden=false;display()}
const icons={root:'<path d="M9 5l-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2"/>',history:'<path d="M3 12a9 9 0 1 1 2.6 6.4M3 7v5h5m4-6v6l4 2"/>',paste:'<rect x="5" y="5" width="14" height="16" rx="1"/><rect x="9" y="3" width="6" height="4" rx="1"/>',del:'<path d="M8 5h13v14H8L2 12zM11 9l6 6m0-6-6 6"/>',extra:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'};
const defs={cell:['П1','mem','Выбрать ячейку памяти',memoryMenu],ms:['ПС','mem','Очистить память',()=>{state.memory[state.cell]=null;display()}],minus:['П−','mem','Вычесть из памяти',()=>mem(-1)],plus:['П+','mem','Прибавить к памяти',()=>mem(1)],history:['','util','История',history],paste:['','util','Вставить',paste],coupon:['КУП','util','Купонный калькулятор',couponDialog],clear:['C','clear','Очистить',()=>{const n=value();if(n!==null)recordHistory(current(),n,true);clear()}],del:['','clear','Удалить символ',remove],root:['↶','util','Отменить действие',undoEdit],'%':['%','util','Процент',()=>insert('%')],paren:['( )','util','Скобки',()=>{offsets();const s=current().slice(0,pos);let b=0;for(const c of s){if(c==='(')b++;if(c===')')b--}insert(b>0&&/[\d)%]$/.test(s)?')':'(')}],extra:['','extra','Дополнительно',()=>choose('Дополнительно',[['Рабочие экраны',screensMenu],['Копировать выражение',()=>copy(current())],['Вставить из буфера',paste],['Версия '+APP_VERSION+' / обновление',appInfo],['Очистить все экраны',()=>{if(confirm('Очистить все выражения?')){undoStack.length=0;undo=null;state.screens=state.screens.map(()=>'');update('')}}],['Экспорт данных',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));a.download='calculator-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}],['Импорт данных',()=>{const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=async()=>{try{const x=JSON.parse(await f.files[0].text());if(!Array.isArray(x.screens)||!x.screens.length||!x.screens.every(s=>typeof s==='string')||!Array.isArray(x.memory)||x.memory.length!==10||!x.memory.every(n=>n===null||Number.isFinite(n))||!Array.isArray(x.history)||!x.history.every(h=>typeof h.expression==='string'&&Number.isFinite(h.result)&&Number.isFinite(h.time))||!Number.isInteger(x.screen)||x.screen<0||x.screen>=x.screens.length||!Number.isInteger(x.cell)||x.cell<0||x.cell>=10)throw Error();if(confirm('Заменить текущие данные?')){undoStack.length=0;undo=null;state=x;pos=end=current().length;display()}}catch{toast('Ошибка файла')}};f.click()}]])],'=':['=','','Равно',finish]};
const portrait=['cell','minus','plus','ms','history','coupon','clear','del','root','%','paren','7','8','9','/','4','5','6','×','1','2','3','−',',','0','=','+'];
const landscape=['cell','history','7','8','9','clear','del','ms','coupon','4','5','6','paren','minus','%','1','2','3','−','/','plus','root',',','0','=','+','×'];
function couponAmounts(nominal,rate,qty,freq,tax){
 if(![nominal,rate,qty,freq,tax].every(Number.isFinite)||nominal<=0||rate<0||!Number.isSafeInteger(qty)||qty<1||![1,2,4,12].includes(freq)||![0,13,15,18].includes(tax))return null;
 const gross=nominal*rate/100*qty, net=gross*(1-tax/100);
 if(!Number.isFinite(gross)||!Number.isFinite(net))return null;
 return {gross:[gross/freq,gross/12,gross],net:[net/freq,net/12,net],tax:gross-net};
}
function couponDialog(){
 const d=$('couponDialog');const names=['couponNom','couponRate','couponQty','couponFreq','couponTax'];
 const defaults=['1000','18','100','12','13'];
 let saved;try{saved=JSON.parse(localStorage.getItem('calc-coupon-v1'))}catch{}
 names.forEach((id,i)=>{$(id).value=Array.isArray(saved)&&typeof saved[i]==='string'?saved[i]:defaults[i];if(!$(id).value)$(id).value=defaults[i]});
 const parse=s=>{s=s.trim().replace(',','.');return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)?Number(s):NaN};
 const money=n=>new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n)+' ₽';
 function render(){
  const v=names.map(id=>$(id).value);try{localStorage.setItem('calc-coupon-v1',JSON.stringify(v))}catch{}
  const r=couponAmounts(...v.map(parse));
  for(let i=0;i<3;i++){ $('couponGross'+i).textContent=r?money(r.gross[i]):'—';$('couponNet'+i).textContent=r?money(r.net[i]):'—' }
  $('couponTaxTotal').textContent=r?money(r.tax):'—';
  $('couponError').textContent=r?'':'Проверьте значения полей.';
 }
 names.forEach(id=>$(id).oninput=render);
 $('couponClose').onclick=()=>d.close();
 render();d.showModal();
}
let swRegistration=null, updateReady=false,checking=false,lastCheck=-Infinity;
async function storageStatus(request=false){
 try{const storage=navigator.storage;if(!storage||!storage.persisted)return 'Не поддерживается';
 if(await storage.persisted())return 'Постоянное';
 if(request&&storage.persist&&await storage.persist())return 'Постоянное';
 return 'Обычное (система может очистить)'}catch{return 'Не удалось проверить'}
}
async function appInfo(){
 const status=await storageStatus();
 choose('Версия '+APP_VERSION,[['Хранилище: '+status,()=>storageStatus(true).then(s=>toast(s))],['Проверить обновление',()=>checkUpdate(true)],...(updateReady?[['Применить обновление',applyUpdate]]:[])]);
}
function applyUpdate(){flushSave();location.reload()}
async function checkUpdate(manual=false){
 if(!swRegistration||checking||navigator.onLine===false){if(manual)toast('Проверка недоступна');return}
 if(!manual&&performance.now()-lastCheck<30000)return;
 if(updateReady){if(manual)applyUpdate();return}
 checking=true;lastCheck=performance.now();
 try{await swRegistration.update();if(manual&&!updateReady)toast('Проверка завершена')}catch{if(manual)toast('Нет связи с сервером')}finally{checking=false}
}
if(navigator.storage&&navigator.storage.persisted){
 document.addEventListener('click',()=>{storageStatus(true)},{once:true});
}
function bindBackspace(b){
 const HOLD=550;
 let press=null, holdTimer=null, lastPointer=-Infinity;
 function stop(){clearTimeout(holdTimer);holdTimer=null;press=null}
 function wipe(){if(current())clear()}
 b.setAttribute('aria-label','Удалить символ; удержание — очистить выражение');
 b.addEventListener('contextmenu',e=>e.preventDefault());
 b.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||press)return;
   offsets();e.preventDefault();lastPointer=performance.now();
   const p={id:e.pointerId,x:e.clientX,y:e.clientY,start:lastPointer,fired:false};press=p;
   try{b.setPointerCapture(e.pointerId)}catch{}
   holdTimer=setTimeout(()=>{if(press===p&&b.isConnected){p.fired=true;wipe()}},HOLD);
 });
 b.addEventListener('pointermove',e=>{if(press&&e.pointerId===press.id&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>14){lastPointer=performance.now();stop()}});
 b.addEventListener('pointerup',e=>{
   if(!press||e.pointerId!==press.id)return;
   const p=press;lastPointer=performance.now();stop();e.preventDefault();
   if(p.fired)return;
   if(lastPointer-p.start>=HOLD)wipe();else remove();
 });
 for(const type of ['pointercancel','lostpointercapture'])b.addEventListener(type,e=>{if(press&&e.pointerId===press.id){lastPointer=performance.now();stop()}});
 b.addEventListener('click',e=>{e.preventDefault();if(e.detail===0&&performance.now()-lastPointer>750)remove()});
}
function layout(){keys.replaceChildren();for(const id of (matchMedia('(orientation: landscape)').matches?landscape:portrait)){const [label,cls,aria,action]=defs[id]||[id,'+−×/'.includes(id)?'operator':'',id,()=>insert(id)];const b=document.createElement('button');b.className='key '+cls;b.dataset.key=id;b.setAttribute('aria-label',aria);if(icons[id])b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[id]+'</svg>';else b.textContent=label;if(id==='del')bindBackspace(b);else{b.addEventListener('pointerdown',e=>{offsets();e.preventDefault()});b.onclick=action}keys.append(b)}display()}
expr.addEventListener('input',()=>{offsets();const t=ungroup(expr.textContent).replace(/\n/g,'').replace(/\*/g,'×').replace(/-/g,'−').replace(/\./g,',');undo=null;update(t,Math.min(pos,t.length),true)});
expr.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish()}});
document.addEventListener('selectionchange',offsets);
expr.addEventListener('paste',e=>{e.preventDefault();insert(e.clipboardData.getData('text/plain').replace(/[\s\u00a0\u202f]/g,''))});
$('memory').onclick=()=>{const n=state.memory[state.cell];if(n!==null)insert(raw(n))};$('memory').onpointerdown=e=>e.preventDefault();
$('screen').onclick=screensMenu;$('result').onclick=()=>{const n=value();if(n!==null)copy(raw(n))};
$('closeMenu').onclick=()=>menu.close();$('back').onclick=back;$('trash').onclick=()=>{if(confirm('Удалить всю историю?')){state.history=[];save();history()}};
let start=null;$('display').addEventListener('touchstart',e=>{start=[e.changedTouches[0].clientX,e.changedTouches[0].clientY]},{passive:true});$('display').addEventListener('touchend',e=>{if(!start)return;const t=e.changedTouches[0],dx=t.clientX-start[0],dy=t.clientY-start[1];start=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6){selectScreen(Math.max(0,Math.min(19,state.screen+(dx<0?1:-1))))}},{passive:true});
matchMedia('(orientation: landscape)').addEventListener('change',layout);pos=end=current().length;layout();
if('serviceWorker'in navigator){
 const sw=navigator.serviceWorker;
 let hadController=!!sw.controller;
 sw.addEventListener('controllerchange',()=>{
   if(!hadController){hadController=true;return}
   updateReady=true;
   if(!document.hidden)toast('Обновление готово. Применится при следующем запуске');
 });
 sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
   swRegistration=reg;
   checkUpdate();
 }).catch(()=>toast('Офлайн-режим недоступен'));
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden)return;
   if(updateReady){
     if(!menu.open&&!$('couponDialog').open)applyUpdate();
   }else checkUpdate();
 });
 window.addEventListener('online',()=>checkUpdate());
 window.addEventListener('pageshow',e=>{if(e.persisted&&!updateReady)checkUpdate()});
}
