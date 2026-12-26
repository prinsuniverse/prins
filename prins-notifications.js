/* PR!NS — notificações gerais e navegação inferior do Twitter */
(()=>{
 const db=()=>window.PRINS_CLIENT, me=()=>window.PRINS_USER?.();
 let items=[],open=false,loaded=false;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function load(){if(!db()||!me()?.id)return;const {data,error}=await db().from('prins_notifications').select('*').order('created_at',{ascending:false}).limit(50);if(error){console.warn('PR!NS notificações:',error.message);return}items=data||[];loaded=true;render()}
 function render(){const host=document.getElementById('prins-notification-panel');if(!host)return;const unread=items.filter(x=>!x.read_at).length;const count=document.getElementById('prins-notification-count');if(count){count.textContent=unread?String(unread):'';count.hidden=!unread}host.hidden=!open;host.innerHTML=`<div class="pn-head"><b>Notificações</b><button type="button" id="pn-close" aria-label="Fechar">×</button></div>${items.length?items.map(n=>`<button type="button" class="pn-item ${n.read_at?'':'unread'}" data-pn-id="${esc(n.id)}"><b>${esc(n.title)}</b><span>${esc(n.body)}</span><small>${new Date(n.created_at).toLocaleString('pt-BR')}</small></button>`).join(''):'<p class="pn-empty">Nenhuma notificação por enquanto.</p>'}<button type="button" class="pn-readall">Marcar todas como lidas</button>`;
  host.querySelector('#pn-close').onclick=()=>{open=false;render()};host.querySelector('.pn-readall').onclick=async()=>{const {error}=await db().from('prins_notifications').update({read_at:new Date().toISOString()}).eq('recipient_id',me().id).is('read_at',null);if(error)alert(error.message);else await load()};host.querySelectorAll('[data-pn-id]').forEach(b=>b.onclick=async()=>{const n=items.find(x=>x.id===b.dataset.pnId);if(n&&!n.read_at){const {error}=await db().from('prins_notifications').update({read_at:new Date().toISOString()}).eq('id',n.id);if(error)alert(error.message);else await load()}})
 }
 function ensure(){
  // O sino fica exclusivamente na navegação inferior criada pela página Twitter.
  // Não inserir botão de notificações no cabeçalho global.
  const bottom=document.getElementById('sx-bottom-notifications');
  if(!bottom)return;
  const unread=items.filter(x=>!x.read_at).length;
  let dot=bottom.querySelector('.pn-bottom-dot');
  if(unread&&!dot){
    dot=document.createElement('i');
    dot.className='pn-bottom-dot';
    dot.setAttribute('aria-label','Notificações não lidas');
    bottom.append(dot);
  }else if(!unread&&dot){dot.remove()}
 }

 function tick(){ensure();if(!loaded||Date.now()-tick.last>30000){tick.last=Date.now();load()}}
 let timerStarted=false;
 function start(){ensure();load();if(!timerStarted){timerStarted=true;setInterval(tick,30000)}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
