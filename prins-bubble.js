// PR!NS Bubble: mensagens dos integrantes e respostas particulares
(()=>{
const db=()=>window.PRINS_CLIENT,me=()=>window.PRINS_USER?.(),can=()=>!!window.PRINS_CAN_EDIT?.(),admin=()=>me()?.role==='admin';
let people=[],msgs=[],openId=null,view='list',urls={},last='',busy=false;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const btn=(t,fn,c='bb-btn')=>{const b=el('button',c,t);b.type='button';b.onclick=fn;return b};
const run=async q=>{const {data,error}=await q;if(error)throw error;return data};
const attempt=async fn=>{try{await fn()}catch(e){alert('Não foi possível concluir: '+e.message)}};
const owns=p=>!!p&&(p.owner_id===me()?.id||admin());
const sign=async path=>{const c=urls[path];if(c&&c.until>Date.now())return c.url;const d=await run(db().storage.from('prins-images').createSignedUrl(path,3600));urls[path]={url:d.signedUrl,until:Date.now()+3e6};return d.signedUrl};
const img=(path,c,alt)=>{const i=el('img',c);i.alt=alt;sign(path).then(u=>i.src=u).catch(()=>i.alt='Imagem indisponível');return i};
const avatar=(p,c='bb-av')=>p.avatar_path?img(p.avatar_path,c,'Foto de '+p.name):el('span',c,(p.name||'?')[0]);
async function upload(file){
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>5e6)throw new Error('Use JPG, PNG, WEBP ou GIF de até 5 MB.');
  const path=`bubble/${crypto.randomUUID()}.${file.type.split('/')[1]}`;await run(db().storage.from('prins-images').upload(path,file,{contentType:file.type}));return path}
async function load(){[people,msgs]=await Promise.all([run(db().from('bubble_profiles').select('*').order('name')),run(db().from('bubble_messages').select('*').order('created_at'))])}
// quem é dono vê tudo do seu perfil; as outras pessoas veem as mensagens do integrante e as próprias respostas
const thread=p=>msgs.filter(m=>m.profile_id===p.id&&(!m.fan_id||m.fan_id===me().id||p.owner_id===me().id));
const time=d=>new Date(d).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const go_=(v,id=openId)=>{view=v;openId=id;draw()};
function top(title,back,...extra){const h=el('header','bb-top');if(back){const b=btn('‹',back,'bb-btn bb-round');b.setAttribute('aria-label','Voltar');h.append(b)}
  h.append(el('h1','',title),...extra.filter(Boolean));if(window.prinsThemeButton)h.append(window.prinsThemeButton('bb-btn'));return h}
function profileForm(p){
  view='form';const app=document.querySelector('.bb');const f=el('form','bb-form');
  const field=(name,label,value,type='text')=>{const l=el('label','',label),i=el('input');i.name=name;i.type=type;if(type==='file')i.accept='image/*';else{i.value=value||'';i.maxLength=80}l.append(i);f.append(l)};
  field('name','Nome do integrante',p?.name||me().display_name);field('status','Frase de status',p?.status);field('avatar','Foto de perfil','','file');field('cover','Foto de capa','','file');
  const ok=el('button','bb-btn bb-main','Salvar');f.append(ok);
  f.onsubmit=e=>{e.preventDefault();attempt(async()=>{ok.disabled=true;try{
    const d=new FormData(f),row={name:d.get('name').trim(),status:d.get('status').trim()};if(!row.name)throw new Error('Preencha o nome.');
    for(const k of ['avatar','cover']){const file=d.get(k);if(file?.size)row[k+'_path']=await upload(file)}
    await run(p?db().from('bubble_profiles').update(row).eq('id',p.id):db().from('bubble_profiles').insert(row));await load();go_(p?'profile':'list')}finally{ok.disabled=false}})};
  app.replaceChildren(top(p?'Editar perfil':'Criar meu Bubble',()=>go_(p?'profile':'list')),f)}
function list(app){
  app.append(top('Bubble'));
  if(can()&&!people.some(p=>p.owner_id===me().id))app.append(btn('Criar meu perfil de integrante',()=>profileForm(),'bb-btn bb-main'));
  people.forEach(p=>{const t=thread(p),m=t[t.length-1],r=btn('',()=>go_('chat',p.id),'bb-btn bb-row'),mid=el('span','bb-mid');
    mid.append(el('b','',p.name),el('small','',m?(m.body||'foto'):p.status||'Nenhuma mensagem ainda'));r.append(avatar(p),mid,el('small','',m?time(m.created_at):''));app.append(r)});
  if(!people.length)app.append(el('p','bb-empty','Nenhum integrante no Bubble ainda.'))}
function profile(app,p){
  app.append(top(p.name,()=>go_('chat')));
  const cover=el('div','bb-cover');if(p.cover_path)cover.append(img(p.cover_path,'','Capa de '+p.name));
  const first=msgs.find(m=>m.profile_id===p.id&&m.fan_id===me().id);
  app.append(cover,avatar(p,'bb-av bb-big'),el('h2','',p.name),el('p','bb-empty',p.status||''));
  if(first&&!owns(p))app.append(el('p','bb-pill',`Vocês conversam há ${Math.floor((Date.now()-new Date(first.created_at))/864e5)+1} dia(s)`));
  app.append(btn('Abrir conversa',()=>go_('chat'),'bb-btn bb-main'));
  if(owns(p))app.append(btn('Editar perfil',()=>profileForm(p)))}
function bubbles(box,p){
  const order=[...new Set(thread(p).filter(m=>m.fan_id).map(m=>m.fan_id))],anon=m=>'Fã '+(order.indexOf(m.fan_id)+1);
  const mineSide=m=>p.owner_id===me().id?!m.fan_id:m.fan_id===me().id;
  box.replaceChildren(...thread(p).map(m=>{const row=el('div',mineSide(m)?'bb-msg me':'bb-msg'),b=el('div','bb-bubble');
    if(p.owner_id===me().id&&m.fan_id)b.append(el('b','',anon(m)));
    if(m.image_path)b.append(img(m.image_path,'','Foto enviada'));if(m.body)b.append(el('span','',m.body));
    const meta=el('small','',time(m.created_at));
    if(m.fan_id===me().id||(!m.fan_id&&owns(p)))meta.append(btn('apagar',()=>confirm('Apagar esta mensagem?')&&attempt(async()=>{await run(db().from('bubble_messages').delete().eq('id',m.id));await load();draw()}),'bb-del'));
    if(!mineSide(m))row.append(m.fan_id?el('span','bb-av bb-small','?'):avatar(p,'bb-av bb-small'));
    row.append(b,meta);return row}));
  box.scrollTop=box.scrollHeight}
function chat(app,p){
  const idol=p.owner_id===me().id,who=btn('Perfil',()=>go_('profile'));
  app.append(top(p.name,()=>go_('list'),who),el('p','bb-note',idol?'Sua mensagem vai para todas as pessoas. As respostas só você vê.':'Só você e o integrante veem as suas respostas.'));
  const box=el('div','bb-chat');app.append(box);bubbles(box,p);
  const bar=el('form','bb-bar'),input=el('input'),send=el('button','bb-btn bb-main','Enviar');input.placeholder=idol?'Mensagem para todo mundo':`Responder para ${p.name}`;input.setAttribute('aria-label',input.placeholder);input.maxLength=1000;
  let file=null;if(idol){const l=el('label','bb-btn bb-round','+'),f=el('input');f.type='file';f.accept='image/*';f.hidden=true;f.onchange=()=>{file=f.files[0];l.textContent=file?'✓':'+'};l.title='Anexar foto';l.append(f);bar.append(l);
    const obs=()=>{if(!l.contains(f))l.append(f)};f.addEventListener('change',obs)}
  bar.append(input,send);app.append(bar);
  bar.onsubmit=e=>{e.preventDefault();attempt(async()=>{const body=input.value.trim();if(!body&&!file)return;send.disabled=true;try{
    const row={profile_id:p.id,body,fan_id:idol?null:me().id};if(file)row.image_path=await upload(file);
    await run(db().from('bubble_messages').insert(row));await load();draw()}finally{send.disabled=false}})}}
function draw(){
  if(page!=='bubble')return;const v=document.getElementById('view'),app=el('div','bb');v.replaceChildren(app);
  const p=people.find(x=>x.id===openId);if(!p)view='list';last=JSON.stringify([people,msgs]);
  view==='list'?list(app):view==='profile'?profile(app,p):chat(app,p)}
async function show(){const v=document.getElementById('view');v.replaceChildren(el('p','','Carregando…'));
  try{if(!db()||!me())throw new Error('entre na sua conta');await load();draw()}
  catch(e){if(page==='bubble')v.replaceChildren(el('p','','Não foi possível abrir o Bubble: '+e.message+'. Confira se o BUBBLE-SUPABASE.sql foi executado.'))}}
// mensagens novas aparecem sozinhas, sem apagar o que está sendo digitado
setInterval(async()=>{if(busy||page!=='bubble'||view==='form'||document.hidden||!me())return;busy=true;
  try{await load();if(view!=='form'&&JSON.stringify([people,msgs])!==last){const typed=document.querySelector('.bb-bar input:not([type=file])')?.value;draw();const i=document.querySelector('.bb-bar input:not([type=file])');if(i&&typed)i.value=typed}}catch(e){console.warn(e)}finally{busy=false}},8000);
document.querySelector('.nav button[data-page="bubble"]')?.addEventListener('click',()=>{view='list'});
window.prinsOpenBubble=id=>{view='chat';openId=id;go('bubble')};
const base=window.render;window.render=(...a)=>{base(...a);if(page==='bubble')show()};
})();
