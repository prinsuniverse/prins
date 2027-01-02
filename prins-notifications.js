/* PR!NS — sino em todas as telas e aviso no celular enquanto o site está aberto */
(()=>{
const PUSH_KEY='BDPVNoWRR3u7jNS18T5kw8HQmPBbCMBQUwxSfssJm8DpcHzo6_PmDZ8TZpRmejC_YlkAQcOZW1xEYjySBy_yY7w';
let pushed=false;
const db=()=>window.PRINS_CLIENT,me=()=>window.PRINS_USER?.();
let items=[],open=false,seen=null,problem='';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const style=el('style');style.textContent=`
#pa-bell{position:fixed;z-index:60;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);width:44px;height:44px;border-radius:50%;border:1px solid #c2285a;background:#3b0015;color:#fff;font-size:20px;cursor:pointer}
#pa-bell b{position:absolute;top:-4px;right:-4px;min-width:18px;border-radius:9px;background:#f04c3e;font:700 11px/18px Arial}
#pa-panel{position:fixed;z-index:61;right:8px;left:8px;max-width:420px;margin-left:auto;top:calc(env(safe-area-inset-top,0px) + 60px);max-height:70vh;overflow:auto;padding:12px;border-radius:14px;background:#151012;color:#f3edf0;border:1px solid #5a2035;font:14px Montserrat,Arial,sans-serif}
#pa-panel[hidden],#pa-bell[hidden]{display:none}
#pa-panel button{display:block;width:100%;text-align:left;margin-top:8px;padding:10px;border-radius:10px;border:0;background:#24171c;color:inherit;font:inherit;cursor:pointer}
#pa-panel button.new{border-left:4px solid #e0366f}#pa-panel small{display:block;opacity:.6;font-size:11px}`;
document.head.append(style);
const bell=el('button'),panel=el('div');bell.id='pa-bell';bell.type='button';bell.hidden=true;panel.id='pa-panel';panel.hidden=true;document.body.append(bell,panel);
const unread=()=>items.filter(n=>!n.read_at&&!n.is_read);
async function read(list){if(!list.length)return;const {error}=await db().from('prins_notifications').update({read_at:new Date().toISOString()}).in('id',list.map(n=>n.id));if(error)alert(error.message);else await load()}
function draw(){
  bell.hidden=!me()?.id;const n=unread().length;bell.textContent='🔔';bell.setAttribute('aria-label',`Notificações: ${n} não lidas`);if(n)bell.append(el('b','',String(n)));
  const dot=document.getElementById('sx-bottom-notifications');if(dot&&!dot.dataset.pa){dot.dataset.pa='1';dot.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();open=true;draw()},true)}
  panel.hidden=!open||bell.hidden;if(panel.hidden)return;panel.replaceChildren(el('b','','Notificações'),el('small','','versão 6'));
  if('Notification' in window&&Notification.permission!=='granted'){const b=el('button','new','Ativar avisos neste aparelho');b.onclick=async()=>{const r=await Notification.requestPermission();if(r!=='granted')alert('O navegador bloqueou os avisos. Libere nas configurações do site.');else{await subscribe();show('PR!NS',pushed?'Avisos ativados neste aparelho!':'Avisos ativados enquanto o site estiver aberto.')}draw()};panel.append(b)}
  if(problem)panel.append(el('p','','Não foi possível carregar os avisos: '+problem));
  items.forEach(x=>{const b=el('button',x.read_at||x.is_read?'':'new');b.append(el('strong','',x.title||x.message||'Novidade'),el('div','',x.body||''),el('small','',new Date(x.created_at).toLocaleString('pt-BR')));b.onclick=()=>{go_to(x);read([x])};panel.append(b)});
  if(!items.length&&!problem)panel.append(el('p','','Nenhuma notificação por enquanto.'));
  if(unread().length){const all=el('button','','Marcar todas como lidas');all.onclick=()=>read(unread());panel.append(all)}
  const clear=(label,list)=>{if(!list.length)return;const c=el('button','',label);c.onclick=async()=>{
    if(!confirm(label+'? Isso não pode ser desfeito.'))return;
    const {data,error}=await db().from('prins_notifications').delete().in('id',list.map(x=>x.id)).select();
    if(error||!data?.length)alert('Não foi possível limpar: '+(error?.message||'falta rodar o NOTIFICACOES-BUBBLE.sql no Supabase'));await load()};panel.append(c)};
  clear('Limpar as já lidas',items.filter(x=>x.read_at||x.is_read));clear('Limpar todas',items);
  const close=el('button','','Fechar');close.onclick=()=>{open=false;draw()};panel.append(close)}
async function show(title,body){
  if(!('Notification' in window)||Notification.permission!=='granted')return;const o={body,icon:'icone-192.png',badge:'icone-192.png'};
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification(title,o);else new Notification(title,o)}catch(e){console.warn(e)}}
// inscreve este aparelho para receber avisos com o site fechado
async function subscribe(){
  if(pushed||!me()?.id||!('serviceWorker' in navigator)||!('PushManager' in window)||Notification.permission!=='granted')return;
  try{await navigator.serviceWorker.register('sw.js');const reg=await navigator.serviceWorker.ready;
    const key=Uint8Array.from(atob(PUSH_KEY.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const subn=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    const {error}=await db().rpc('salvar_aparelho',{p_dados:subn.toJSON()});if(error)throw error;pushed=true}
  catch(e){console.warn('aviso com site fechado:',e.message)}}
// leva ao lugar exato de cada aviso
function go_to(n){
  const t=(n.title||'').toLowerCase(),id=n.target_id;open=false;draw();
  document.querySelectorAll('.so-overlay,.reader-overlay').forEach(e=>e.remove());
  if(n.kind==='chapter'){go('universe');const i=data.chapters.findIndex(c=>c.id===id);if(i>=0)setTimeout(()=>readChapter(i),200)}
  else if(n.kind==='twitter'){go('tweets');let tries=0;const find=setInterval(()=>{const e=id&&document.querySelector(`#view [data-id="${CSS.escape(id)}"],#view [data-post-id="${CSS.escape(id)}"],#view [data-tweet-id="${CSS.escape(id)}"]`);
      if(e)(e.closest('article')||e).scrollIntoView({block:'center'});if(e||++tries>20)clearInterval(find)},300)}
  else if(t.includes('bubble'))window.prinsOpenBubble?window.prinsOpenBubble(id):go('bubble');
  else if(t.includes('no talk'))window.prinsOpenTalk?window.prinsOpenTalk(id):go('talk');
  else if(t.includes('troca'))window.prinsOpenCards?window.prinsOpenCards('troca'):go('cards');
  else if(t.includes('photocard'))window.prinsOpenCards?window.prinsOpenCards('carta',id):go('cards');
  else window.prinsOpenSocial?window.prinsOpenSocial(id):go('social')}
// aviso tocado no celular
let pending=new URLSearchParams(location.search).get('aviso');
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.aviso){pending=e.data.aviso;load()}});
function openPending(){const n=pending&&items.find(x=>x.id===pending);if(!n||!document.getElementById('prinsAuthGate')?.hidden&&document.getElementById('prinsAuthGate'))return;pending=null;
  history.replaceState(null,'',location.pathname+location.hash);setTimeout(()=>{go_to(n);read([n])},1500)}
async function load(){
  if(!db()||!me()?.id){draw();return}
  const {data,error}=await db().from('prins_notifications').select('*').eq('recipient_id',me().id).order('created_at',{ascending:false}).limit(50);
  problem=error?error.message:'';if(!error){items=data||[];const fresh=seen?unread().filter(n=>!seen.has(n.id)):[];seen=new Set(items.map(n=>n.id));await subscribe();if(!pushed)fresh.slice(0,3).forEach(n=>show(n.title||'PR!NS',n.body||''))}
  draw();openPending()}
bell.onclick=()=>{open=!open;draw();if(open)load()};
let tries=0;const first=setInterval(()=>{if(me()?.id||++tries>60){clearInterval(first);load()}},1000);
setInterval(load,20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
})();
// PR!NS: mantém a pessoa conectada ao recarregar e volta para a mesma página
(()=>{
const gate=document.getElementById('prinsAuthGate');if(!gate)return;
if(window.PRINS_SESSAO)return;window.PRINS_SESSAO=true;
// se o armazenamento do navegador lotar, libera o cache do site para não perder o login
const safe=fn=>()=>{try{fn()}catch(e){console.warn(e);try{localStorage.removeItem('prinsData')}catch{}}};
if(typeof window.save==='function')window.save=safe(window.save);
if(typeof window.savePinterestBoards==='function')window.savePinterestBoards=safe(window.savePinterestBoards);

let logged=false,wanted='';
try{logged=Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k));wanted=sessionStorage.getItem('prinsPage')||''}catch{}
const card=gate.querySelector('.prins-auth-card'),wait=document.createElement('p');
wait.textContent='Entrando…';wait.style.cssText='color:#eee;text-align:center';
let waiting=false;
const showForm=()=>{if(!waiting)return;waiting=false;card.hidden=false;wait.remove()};
if(logged){waiting=true;card.hidden=true;gate.append(wait);
  // erro, sessão vencida ou demora: volta a mostrar o formulário
  const status=document.getElementById('prinsAuthStatus'),error=document.getElementById('prinsAuthError');
  new MutationObserver(()=>{if(error.textContent||/Entre com|Não foi possível|Configuração/.test(status.textContent))showForm()}).observe(card,{subtree:true,childList:true,characterData:true});
  setTimeout(showForm,20000)}

// volta para onde a pessoa estava: aba, capítulo aberto e altura da tela (não depende de render)
let restored=false,at=null;try{at=JSON.parse(sessionStorage.getItem('prinsOnde'))}catch{}
const reading=()=>{try{return document.querySelector('.reader-overlay')?data.chapters[readerGroup[readerPosition]]?.title||null:null}catch{return null}};
function remember(){if(!restored||!gate.hidden)return;
  try{const r=document.querySelector('.reader-overlay .reader');sessionStorage.setItem('prinsOnde',JSON.stringify({page,y:scrollY,cap:reading(),capY:r?.scrollTop||0}))}catch{}}
function restore(){
  if(restored||!gate.hidden)return;restored=true;showForm();clearInterval(timer);
  if(at){let to=at.page==='profile'?'tweets':at.page;if(to&&to!=='admin'&&to!==page)go(to);
    setTimeout(()=>{const n=at.cap?data.chapters.findIndex(c=>c.title===at.cap):-1;
      if(n>=0){readChapter(n);setTimeout(()=>{const r=document.querySelector('.reader-overlay .reader');if(r)r.scrollTop=at.capY},400)}else scrollTo(0,at.y||0)},900)}
  setTimeout(()=>setInterval(remember,700),1800);
  addEventListener('pagehide',remember)}
const timer=setInterval(restore,100);
})();
