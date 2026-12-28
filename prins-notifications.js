/* PR!NS — central notifications for all shared content */
(()=>{
 'use strict';
 const db=()=>window.PRINS_CLIENT, me=()=>window.PRINS_USER?.();
 let items=[], opened=false, busy=false, lastLoad=0;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pageNames={chapter:'universe',tweet:'tweets',social_photo:'social',product:'store',photocard:'cards'};
 const ensurePanel=()=>{
  let p=document.getElementById('prins-notification-panel');
  if(!p){p=document.createElement('section');p.id='prins-notification-panel';p.className='pn-panel';p.hidden=true;document.body.append(p)}
  return p;
 };
 function updateBell(){
  const bell=document.getElementById('sx-bottom-notifications');if(!bell)return;
  const unread=items.filter(n=>!n.read_at).length;
  let badge=bell.querySelector('.pn-count');
  if(!badge){badge=document.createElement('span');badge.className='pn-count';bell.append(badge)}
  badge.textContent=unread>99?'99+':String(unread);badge.hidden=!unread;
  bell.setAttribute('aria-label',unread?`Notificações, ${unread} não lidas`:'Notificações');
 }
 async function load(force=false){
  if(busy||!db()||!me()?.id)return;
  if(!force&&Date.now()-lastLoad<12000)return;
  busy=true;
  try{
   const {data,error}=await db().from('prins_notifications').select('*').eq('recipient_id',me().id).order('created_at',{ascending:false}).limit(60);
   if(error)throw error;items=data||[];lastLoad=Date.now();updateBell();if(opened)render();
  }catch(e){console.warn('PR!NS notificações:',e.message)}finally{busy=false}
 }
 function render(){
  const p=ensurePanel(),unread=items.filter(n=>!n.read_at).length;
  p.innerHTML=`<header class="pn-head"><strong>Notificações</strong><div><button type="button" class="pn-readall" ${unread?'':'disabled'}>Marcar todas como lidas</button><button type="button" class="pn-close" aria-label="Fechar">×</button></div></header>`+
   (items.length?items.map(n=>`<button type="button" class="pn-item ${n.read_at?'':'unread'}" data-pn-id="${esc(n.id)}"><span class="pn-dot"></span><span class="pn-copy"><b>${esc(n.title)}</b><span>${esc(n.body)}</span><small>${new Date(n.created_at).toLocaleString('pt-BR')}</small></span></button>`).join(''):'<p class="pn-empty">Nenhuma notificação por enquanto.</p>');
  p.hidden=!opened;
  p.querySelector('.pn-close').onclick=()=>{opened=false;p.hidden=true};
  p.querySelector('.pn-readall').onclick=async()=>{const {error}=await db().from('prins_notifications').update({read_at:new Date().toISOString()}).eq('recipient_id',me().id).is('read_at',null);if(error)alert('Não foi possível marcar como lidas: '+error.message);else await load(true)};
  p.querySelectorAll('[data-pn-id]').forEach(b=>b.onclick=async()=>{const n=items.find(x=>x.id===b.dataset.pnId);if(!n)return;if(!n.read_at){const {error}=await db().from('prins_notifications').update({read_at:new Date().toISOString()}).eq('id',n.id).eq('recipient_id',me().id);if(error){alert('Não foi possível atualizar a notificação: '+error.message);return}}opened=false;p.hidden=true;const page=pageNames[n.kind]||n.target_page;if(page&&typeof window.go==='function')window.go(page);await load(true)});
 }
 // Capture before the legacy Twitter click handler to avoid opening its old likes/comments panel.
 document.addEventListener('click',e=>{
  const bell=e.target.closest('#sx-bottom-notifications');if(!bell)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();opened=!opened;render();if(opened)load(true);
 },true);
 document.addEventListener('click',e=>{const p=document.getElementById('prins-notification-panel');if(opened&&p&&!p.contains(e.target)&&!e.target.closest('#sx-bottom-notifications')){opened=false;p.hidden=true}},true);
 const start=()=>{ensurePanel();load(true);setInterval(()=>load(false),20000)};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 if(db()?.auth?.onAuthStateChange)db().auth.onAuthStateChange((_event,session)=>{items=[];lastLoad=0;if(session?.user)load(true);else{opened=false;ensurePanel().hidden=true;updateBell()}});
})();
