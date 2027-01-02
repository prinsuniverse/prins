// PR!NS Social: feed de textos, perfis de fotos, contas de fã e métricas editáveis
(()=>{
const db=()=>window.PRINS_CLIENT,me=()=>window.PRINS_USER?.(),can=()=>!!window.PRINS_CAN_EDIT?.();
let S={acc:[],posts:[],com:[],likes:[],follows:[]},tab='texto',profile=null,urls={},modal=null;
const admin=()=>me()?.role==='admin';
// cada pessoa mexe só nas contas que são dela; a administradora mexe em todas
// sem o SQL novo (sem a coluna owner_id), a equipe continua podendo usar todas as contas, como antes
const legacy=()=>S.acc.length>0&&!('owner_id' in S.acc[0]);
const owns=a=>!!a&&can()&&(admin()||legacy()||a.owner_id===me()?.id);
const myAccounts=()=>S.acc.filter(owns);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const button=(text,fn,cls='btn ghost small')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const row=(...kids)=>{const d=el('div','so-row');d.append(...kids.filter(Boolean));return d};
const byId=id=>S.acc.find(a=>a.id===id);
const run=async q=>{let t;const limit=new Promise((_,no)=>t=setTimeout(()=>no(new Error('o servidor não respondeu. Recarregue a página e tente de novo')),45000));
  try{const {data:d,error}=await Promise.race([q,limit]);if(error)throw error;return d}finally{clearTimeout(t)}};
const attempt=async fn=>{try{await fn()}catch(e){alert('Não foi possível concluir: '+e.message)}};
async function sign(path){if(!path)return '';const c=urls[path];if(c&&c.until>Date.now())return c.url;
  const d=await run(db().storage.from('prins-images').createSignedUrl(path,3600));urls[path]={url:d.signedUrl,until:Date.now()+3000000};return d.signedUrl}
function img(path,cls,alt){const i=el('img',cls);i.alt=alt;sign(path).then(u=>i.src=u).catch(()=>i.alt='Imagem indisponível');return i}
async function upload(file){
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>5e6)throw new Error('Use JPG, PNG, WEBP ou GIF de até 5 MB.');
  const path=`social/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
  await run(db().storage.from('prins-images').upload(path,file,{contentType:file.type}));return path}
async function load(){
  const get=(t,o='created_at')=>run(db().from(t).select('*').order(o));
  const [acc,posts,com,likes]=await Promise.all([get('social_accounts'),get('social_posts'),get('social_comments'),get('social_likes','post_id')]);
  const follows=await get('social_follows','account_id').catch(()=>null);
  S={acc,posts:posts.reverse(),com,likes,follows:follows||[],canFollow:!!follows};
}
async function refresh(){await load();draw();if(modal?.post)S.posts.some(p=>p.id===modal.post)?openPost(modal.post):closeModal()}
function closeModal(){modal?.box.remove();modal=null}
function sheet(title,post){
  const draft=modal&&modal.post===post?modal.box.querySelector('.so-draft')?.value:'';
  closeModal();const box=el('div','so-overlay'),body=el('div','so-sheet card');
  body.append(row(el('strong','',title),button('Fechar',closeModal)));box.append(body);document.body.append(box);
  modal={box,body,post,draft};return body}
const avatar=a=>a?.avatar_path?img(a.avatar_path,'so-av','Foto de '+a.name):el('span','so-av',(a?.name||'?')[0]);
const badge=a=>{if(!a?.verified)return null;const b=el('span','so-verified','✓');b.title='Conta verificada';b.setAttribute('aria-label','Conta verificada');return b};
function header(a){
  const who=button('',()=>{profile=a.id;closeModal();go('social')},'so-who');const t=el('span');
  const nm=el('b','',a.handle);if(a.verified)nm.append(badge(a));t.append(nm,el('small','',a.kind==='fa'?`${a.name} · conta de fã`:a.name));who.append(avatar(a),t);return who}
const ICONS={like:'M12 20S3 14.5 3 8.6C3 6 5 4 7.5 4c2 0 3.500 1.200 4.500 3 1-1.800 2.500-3 4.500-3C19 4 21 6 21 8.600 21 14.500 12 20 12 20z',com:'M20.5 12a8.500 8.500 0 1 0-4 7.200L21 20.500l-1.300-4.300c.5-1.300.8-2.700.8-4.200z',rep:'M4 11V9a3 3 0 0 1 3-3h12m0 0-3-3m3 3-3 3M20 13v2a3 3 0 0 1-3 3H5m0 0 3 3m-3-3 3-3'};
function icon(name,value,fn,label,on){
  const b=fn?button('',fn,'so-act'):el('span','so-act');if(on)b.classList.add('on');b.setAttribute('aria-label',label);
  b.innerHTML=`<svg viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`;b.append(el('span','',String(value)));return b}
function actions(p){
  const liked=S.likes.some(l=>l.post_id===p.id&&l.user_id===me()?.id),count=(v,n)=>v||String(n);
  const like=icon('like',count(p.likes,S.likes.filter(l=>l.post_id===p.id).length),()=>attempt(async()=>{like.disabled=true;
    await run(liked?db().from('social_likes').delete().eq('post_id',p.id).eq('user_id',me().id):db().from('social_likes').insert({post_id:p.id,user_id:me().id}));await refresh()}),liked?'Descurtir':'Curtir',liked);
  const d=el('div','so-actions');d.append(like,icon('com',count(p.comments_count,S.com.filter(c=>c.post_id===p.id).length),()=>openPost(p.id),'Comentários'));
  if(p.net==='texto')d.append(icon('rep',p.reposts||0,null,'Reposts'));
  if(owns(byId(p.account_id)))d.append(button('Editar',()=>postForm(p),'so-edit'));
  return d}
// várias fotos na mesma publicação: desliza para o lado
function carousel(p,a,open){
  const paths=[p.image_path,...(p.extra_paths||[])].filter(Boolean),wrap=el('div','so-car'),track=el('div','so-track'),count=el('span','so-count',`1/${paths.length}`),dots=el('div','so-dots');
  paths.forEach((path,i)=>{const b=button('',open,'so-photo');b.append(img(path,'',`${p.body||'Foto de '+a.name} (${i+1})`));track.append(b);dots.append(el('i',i?'':'on'))});
  const step=d=>track.scrollBy({left:d*track.clientWidth,behavior:'smooth'});
  const prev=button('‹',()=>step(-1),'so-arrow so-prev'),next=button('›',()=>step(1),'so-arrow so-next');prev.setAttribute('aria-label','Foto anterior');next.setAttribute('aria-label','Próxima foto');
  track.onscroll=()=>{const n=Math.round(track.scrollLeft/(track.clientWidth||1));count.textContent=`${n+1}/${paths.length}`;[...dots.children].forEach((d,i)=>d.className=i===n?'on':'')};
  // deslizar as fotos não troca de publicação
  wrap.ontouchstart=wrap.ontouchend=e=>e.stopPropagation();
  wrap.append(track,count,prev,next,dots);return wrap}
function card(p){
  const a=byId(p.account_id),c=el('article','so-post');if(!a)return c;c.append(header(a));
  if(p.image_path){let b;if(p.extra_paths?.length)b=carousel(p,a,()=>openPost(p.id));else{b=button('',()=>openPost(p.id),'so-photo');b.append(img(p.image_path,'',p.body||'Foto de '+a.name))}c.append(b,actions(p));
    if(p.body){const t=el('p','so-text');t.append(el('b','',a.handle+' '),p.body);c.append(t)}}
  else c.append(el('p','so-text so-big',p.body),actions(p));
  return c}
function openPost(id){
  const p=S.posts.find(x=>x.id===id),a=p&&byId(p.account_id);if(!a)return;
  const body=sheet('Publicação',id);
  const list=S.posts.filter(x=>(profile||tab==='texto'||x.net==='foto')&&(!profile||x.account_id===profile)),i=list.findIndex(x=>x.id===id);
  const move=d=>list[i+d]&&openPost(list[i+d].id);
  const c=card(p);body.append(c);
  if(list.length>1)body.append(row(i>0&&button('‹ Anterior',()=>move(-1)),i<list.length-1&&button('Próxima ›',()=>move(1))));
  let x=null;c.ontouchstart=e=>x=e.touches[0].clientX;c.ontouchend=e=>{const d=e.changedTouches[0].clientX-x;if(x!==null&&Math.abs(d)>70)move(d<0?1:-1)};
  S.com.filter(m=>m.post_id===id).forEach(m=>{const item=el('div','so-com');const who=el('b','',m.author_name);if(byId(m.account_id)?.verified)who.append(badge(byId(m.account_id)));item.append(who,el('small','',m.author_handle?' @'+m.author_handle:''),el('p','',m.body));
    if(m.user_id===me()?.id||admin())item.append(button('Excluir',()=>attempt(async()=>{await run(db().from('social_comments').delete().eq('id',m.id));await refresh()}),'pc-del'));body.append(item)});
  const as=el('select');as.setAttribute('aria-label','Comentar como');as.append(new Option('Comentar com minha conta',''));
  myAccounts().forEach(f=>as.append(new Option(`Como @${f.handle}${f.kind==='fa'?' (fã)':''}`,f.id)));
  const text=el('textarea','so-draft');text.placeholder='Escreva um comentário';text.maxLength=2000;text.value=modal.draft||'';
  const send=button('Comentar',()=>attempt(async()=>{const v=text.value.trim();if(!v)return;send.disabled=true;
    try{await run(db().from('social_comments').insert({post_id:id,account_id:as.value||null,body:v}));text.value='';await refresh()}finally{send.disabled=false}}),'btn');
  body.append(as,text,send)}
function form(title,fields,onSave,onDelete){
  const body=sheet(title),f=el('form','so-form');
  fields.forEach(([name,label,value,type,options])=>{const l=el('label','',label),i=el(type==='select'?'select':type==='area'?'textarea':'input');i.name=name;
    if(type==='select')options.forEach(([v,t])=>i.append(new Option(t,v)));else if(type==='file'||type==='files'){i.type='file';i.accept='image/*';i.multiple=type==='files'}else i.maxLength=type==='area'?2000:60;
    if(type!=='file'&&type!=='files')i.value=value??'';l.append(i);f.append(l)});
  const ok=el('button','btn','Salvar');f.append(ok);
  if(onDelete)f.append(button('Excluir',()=>confirm('Excluir definitivamente?')&&attempt(async()=>{await onDelete();closeModal();await refresh()}),'pc-del'));
  f.onsubmit=e=>{e.preventDefault();attempt(async()=>{ok.disabled=true;ok.textContent='Salvando…';try{await onSave(Object.fromEntries(new FormData(f)),f);closeModal();await refresh()}finally{ok.disabled=false;ok.textContent='Salvar'}})};
  body.append(f)}
const save=async(table,row,id)=>{const d=await run((id?db().from(table).update(row).eq('id',id):db().from(table).insert(row)).select());
  if(Array.isArray(d)&&!d.length)throw new Error('o banco não salvou. Sua conta não tem permissão para isso')};
const remove=(table,id)=>run(db().from(table).delete().eq('id',id));
const handleOf=s=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9_.]/g,'').slice(0,30);
function accountForm(a={}){
  form(a.id?'Editar perfil':'Novo perfil',[['kind','Tipo',a.kind||'fa','select',[['integrante','Integrante'],['fa','Conta de fã']]],['name','Nome',a.name],['handle','Arroba',a.handle],['bio','Bio',a.bio,'area'],['followers','Seguidores',a.followers],['following','Seguindo',a.following],['verified','Conta verificada (selo azul)',a.verified?'sim':'nao','select',[['nao','Não'],['sim','Sim, mostrar o selo']]],['file','Foto de perfil','','file']],
    async v=>{const {file,...r}=v;r.verified=r.verified==='sim';if(S.acc.length&&!('verified' in S.acc[0]))delete r.verified;r.name=r.name.trim();r.handle=handleOf(r.handle);if(!r.name||!r.handle)throw new Error('Preencha o nome e o arroba.');
      if(S.acc.some(x=>x.id!==a.id&&x.handle===r.handle))throw new Error('Esse arroba já existe.');
      if(file.size)r.avatar_path=await upload(file);if(!a.id&&r.kind==='fa'&&!legacy())r.owner_id=me().id;await save('social_accounts',r,a.id)},
    a.id&&(admin()||a.kind==='fa')&&(async()=>{await remove('social_accounts',a.id);profile=null}))}
function postForm(p={},kind){
  const own=myAccounts();
  if(!own.length)return alert('Primeiro toque no seu perfil e depois em "Este é o meu perfil".');
  const net=p.net||kind||'texto',start=p.account_id||(owns(byId(profile))?profile:own[0].id);
  form(p.id?'Editar publicação':net==='foto'?'Nova foto':'Novo texto',[['account_id','Publicar como',start,'select',own.map(a=>[a.id,`@${a.handle}${a.kind==='fa'?' (fã)':''}`])],['body',net==='foto'?'Legenda':'Texto',p.body,'area'],
    ...(net==='foto'?[['file',p.id?'Trocar fotos (até 10)':'Fotos (até 10)','','files']]:[['reposts','Reposts exibidos',p.reposts]]),['likes','Curtidas exibidas (vazio = reais)',p.likes],['comments_count','Comentários exibidos (vazio = reais)',p.comments_count]],
    async(v,formEl)=>{const {file,...r}=v;r.net=net;const files=[...(formEl.querySelector('input[name=file]')?.files||[])];
      if(files.length>10)throw new Error('Escolha no máximo 10 fotos.');
      if(files.length){const paths=[];for(const item of files)paths.push(await upload(item));r.image_path=paths[0];
        if(paths.length>1||p.extra_paths?.length)r.extra_paths=paths.slice(1)}
      if(net==='foto'&&!r.image_path&&!p.image_path)throw new Error('Escolha uma foto.');
      if(net==='texto'&&!r.body.trim())throw new Error('Escreva o texto.');await save('social_posts',r,p.id);tab='texto';profile=null},
    p.id&&(()=>remove('social_posts',p.id)))}
const missing=()=>data.members.filter(m=>handleOf(m.name)&&!S.acc.some(a=>a.handle===handleOf(m.name)));
const members=()=>attempt(async()=>{const used=new Set(),rows=[];
  missing().forEach(m=>{const handle=handleOf(m.name);if(!used.has(handle)){used.add(handle);rows.push({kind:'integrante',name:m.name,handle})}});
  await run(db().from('social_accounts').insert(rows));await refresh();
  alert(legacy()?'Perfis criados!':'Perfis criados! Toque no seu perfil e depois em "Este é o meu perfil".')});
function createMenu(){
  const body=sheet('Criar'),add=(t,fn)=>body.append(button(t,fn,'so-wide'));
  add('Nova foto',()=>postForm({},'foto'));add('Novo perfil',()=>accountForm());}
function thumb(p){const a=byId(p.account_id),b=button('',()=>openPost(p.id),'so-photo');b.append(img(p.image_path,'',p.body||'Foto de '+(a?.name||'')));if(p.extra_paths?.length)b.append(el('span','so-multi','❐'));return b}
function profileView(a){
  const box=el('section','so-profile'),top=el('div','so-top'),stats=el('div','so-stats');
  const stat=(v,l)=>{const d=el('div');d.append(el('b','',String(v)),el('small','',l));stats.append(d)};
  stat(S.posts.filter(p=>p.account_id===a.id).length,'publicações');
  stat(a.followers||S.follows.filter(f=>f.account_id===a.id).length,'seguidores');
  stat(a.following||S.follows.filter(f=>a.owner_id&&f.user_id===a.owner_id).length,'seguindo');
  top.append(avatar(a),stats);const title=el('b','',a.name);if(a.verified)title.append(badge(a));box.append(top,title,el('p','so-text',a.bio||''));
  const r=el('div','so-buttons'),add=(t,fn,c='so-wide')=>{const b=button(t,fn,c);r.append(b);return b};
  if(S.canFollow&&a.owner_id!==me()?.id){const on=S.follows.some(f=>f.account_id===a.id&&f.user_id===me()?.id);
    const b=add(on?'Seguindo':'Seguir',()=>attempt(async()=>{b.disabled=true;try{
      await run(on?db().from('social_follows').delete().eq('account_id',a.id).eq('user_id',me().id):db().from('social_follows').insert({account_id:a.id}));await refresh()}finally{b.disabled=false}}),on?'so-wide':'so-wide so-main')}
  if(owns(a))add('Editar perfil',()=>accountForm(a));
  if(can()&&!legacy()&&!a.owner_id&&(a.kind==='fa'||!S.acc.some(x=>x.kind==='integrante'&&x.owner_id===me()?.id)))add('Este é o meu perfil',()=>attempt(async()=>{await run(db().rpc('social_claim',{p_id:a.id}));await refresh()}),'so-wide so-main');
  if(admin()&&a.owner_id)add('Liberar perfil',()=>attempt(async()=>{await save('social_accounts',{owner_id:null},a.id);await refresh()}));
  box.append(r);return box}
function draw(){
  if(page!=='social')return;const v=document.getElementById('view'),app=el('div','so-app');v.replaceChildren(app);
  const a=byId(profile);if(!a)profile=null;
  const bar=el('header','so-bar');
  if(a){const back=button('‹',()=>{profile=null;draw()},'so-round');back.setAttribute('aria-label','Voltar ao feed');bar.append(back,el('h1','',a.handle))}
  else bar.append(el('h1','','PR!NS Social'));
  if(can()){const plus=button('+',createMenu,'so-round');plus.setAttribute('aria-label','Criar');bar.append(plus)}
  app.append(bar);
  if(a)app.append(profileView(a));
  else{const strip=el('div','so-strip');S.acc.forEach(x=>{const b=button('',()=>{profile=x.id;draw()},'so-story');b.append(avatar(x),el('small','',x.handle));strip.append(b)});app.append(strip);
    const tabs=el('nav','so-tabs');[['texto','Feed'],['foto','Fotos']].forEach(([k,l])=>tabs.append(button(l,()=>{tab=k;draw()},tab===k?'on':'')));app.append(tabs)}
  const posts=S.posts.filter(p=>byId(p.account_id)&&(a?p.account_id===a.id:tab==='texto'||p.net==='foto'));
  if(a||tab==='foto'){const grid=el('div','so-grid');posts.filter(p=>p.net==='foto').forEach(p=>grid.append(thumb(p)));app.append(grid);
    if(a)posts.filter(p=>p.net==='texto').forEach(p=>app.append(card(p)))}
  else posts.forEach(p=>app.append(card(p)));
  if(!posts.length)app.append(el('p','so-empty','Nenhuma publicação ainda.'));
  app.append(el('small','so-ver','versão 22'))}
async function show(){
  const v=document.getElementById('view');v.replaceChildren(el('h1','page-title','PR!NS Social'),el('p','','Carregando…'));
  try{if(!db())throw new Error('entre na sua conta');await load();draw()}
  catch(e){if(page==='social')v.replaceChildren(el('h1','page-title','PR!NS Social'),el('p','','Não foi possível carregar: '+e.message+'. Confira se o sql/05_social.sql foi executado.'))}}
// tocar em Social no menu sempre abre o feed geral
document.querySelector('.nav button[data-page="social"]')?.addEventListener('click',()=>{profile=null;tab='texto'});
let busy=false;
async function poll(){if(busy||page!=='social'||modal||document.hidden||!db()||!me())return;busy=true;
  try{const before=JSON.stringify(S);await load();if(!modal&&JSON.stringify(S)!==before)draw()}catch(e){console.warn(e)}finally{busy=false}}
setInterval(poll,15000);document.addEventListener('visibilitychange',poll);
let wanted=null;
window.prinsOpenSocial=id=>{profile=null;tab='texto';wanted=id;go('social')};
const base=window.render;window.render=(...a)=>{base(...a);closeModal();if(page==='social')show().then(()=>{if(wanted){openPost(wanted);wanted=null}})};
})();

// Prévia das fotos escolhidas (Social e Twitter): dá para somar várias escolhas e tirar uma
(()=>{
if(window.PRINS_PICKER)return;window.PRINS_PICKER=true;
const chosen=new WeakMap();
function show(input){
  const host=input.closest('label')||input;let box=host.parentElement.querySelector(':scope>.pick-box');
  if(!box){box=document.createElement('div');box.className='pick-box';host.parentElement.insertBefore(box,host.nextSibling)}
  box.replaceChildren(...(chosen.get(input)||[]).map((file,i)=>{const b=document.createElement('button'),m=document.createElement(file.type.startsWith('video/')?'video':'img');
    b.type='button';b.setAttribute('aria-label','Tirar '+file.name);m.src=URL.createObjectURL(file);b.append(m,'×');
    b.onclick=()=>{const list=chosen.get(input);list.splice(i,1);set(input,list)};return b}));
}
function set(input,list){const data=new DataTransfer();list.forEach(f=>data.items.add(f));input.files=data.files;chosen.set(input,list);show(input)}
document.addEventListener('change',e=>{const i=e.target;if(!i.matches?.('#sx-compose input[name="media"], .so-form input[type="file"][multiple]'))return;
  const list=[...(chosen.get(i)||[])];for(const f of i.files)if(!list.some(x=>x.name===f.name&&x.size===f.size))list.push(f);set(i,list)},true);
document.addEventListener('reset',e=>e.target.querySelectorAll('input[type="file"]').forEach(i=>{if(chosen.has(i))set(i,[])}),true);
})();
