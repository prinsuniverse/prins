// PR!NS Social: feed de textos, perfis de fotos, contas de fã e métricas editáveis
(()=>{
const db=()=>window.PRINS_CLIENT,me=()=>window.PRINS_USER?.(),can=()=>!!window.PRINS_CAN_EDIT?.();
let S={acc:[],posts:[],com:[],likes:[]},tab='texto',profile=null,urls={},modal=null;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const button=(text,fn,cls='btn ghost small')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const row=(...kids)=>{const d=el('div','so-row');d.append(...kids.filter(Boolean));return d};
const byId=id=>S.acc.find(a=>a.id===id);
const run=async q=>{const {data:d,error}=await q;if(error)throw error;return d};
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
  S={acc,posts:posts.reverse(),com,likes};
}
async function refresh(){await load();draw();if(modal?.post)S.posts.some(p=>p.id===modal.post)?openPost(modal.post):closeModal()}
function closeModal(){modal?.box.remove();modal=null}
function sheet(title,post){
  const draft=modal&&modal.post===post?modal.box.querySelector('.so-draft')?.value:'';
  closeModal();const box=el('div','so-overlay'),body=el('div','so-sheet card');
  body.append(row(el('strong','',title),button('Fechar',closeModal)));box.append(body);document.body.append(box);
  modal={box,body,post,draft};return body}
const avatar=a=>a?.avatar_path?img(a.avatar_path,'so-av','Foto de '+a.name):el('span','so-av',(a?.name||'?')[0]);
function header(a){
  const who=button('',()=>{profile=a.id;closeModal();go('social')},'so-who');const t=el('span');
  t.append(el('b','',a.name),el('small','',`@${a.handle}${a.kind==='fa'?' · FÃ':''}`));who.append(avatar(a),t);return who}
function actions(p){
  const liked=S.likes.some(l=>l.post_id===p.id&&l.user_id===me()?.id);
  const count=(v,n)=>v||String(n);
  const like=button(`${liked?'♥':'♡'} ${count(p.likes,S.likes.filter(l=>l.post_id===p.id).length)}`,()=>attempt(async()=>{like.disabled=true;
    await run(liked?db().from('social_likes').delete().eq('post_id',p.id).eq('user_id',me().id):db().from('social_likes').insert({post_id:p.id,user_id:me().id}));await refresh()}));
  like.setAttribute('aria-label',liked?'Descurtir':'Curtir');
  return row(like,button(`💬 ${count(p.comments_count,S.com.filter(c=>c.post_id===p.id).length)}`,()=>openPost(p.id)),
    p.net==='texto'&&el('span','',`⇄ ${p.reposts||0}`),can()&&button('Editar',()=>postForm(p)))}
function card(p){
  const a=byId(p.account_id),c=el('article','card so-post');if(!a)return c;c.append(header(a));
  if(p.image_path){const b=button('',()=>openPost(p.id),'so-photo');b.append(img(p.image_path,'',p.body||'Foto de '+a.name));c.append(b)}
  c.append(el('p','',p.body),actions(p));return c}
function openPost(id){
  const p=S.posts.find(x=>x.id===id),a=p&&byId(p.account_id);if(!a)return;
  const body=sheet('Publicação',id);
  const list=S.posts.filter(x=>x.net===p.net&&(!profile||x.account_id===profile)),i=list.findIndex(x=>x.id===id);
  const move=d=>list[i+d]&&openPost(list[i+d].id);
  const c=card(p);body.append(c);
  if(list.length>1)body.append(row(i>0&&button('‹ Anterior',()=>move(-1)),i<list.length-1&&button('Próxima ›',()=>move(1))));
  let x=null;c.ontouchstart=e=>x=e.touches[0].clientX;c.ontouchend=e=>{const d=e.changedTouches[0].clientX-x;if(x!==null&&Math.abs(d)>70)move(d<0?1:-1)};
  S.com.filter(m=>m.post_id===id).forEach(m=>{const item=el('div','so-com');item.append(el('b','',m.author_name),el('small','',m.author_handle?' @'+m.author_handle:''),el('p','',m.body));
    if(m.user_id===me()?.id||can())item.append(button('Excluir',()=>attempt(async()=>{await run(db().from('social_comments').delete().eq('id',m.id));await refresh()}),'pc-del'));body.append(item)});
  const as=el('select');as.setAttribute('aria-label','Comentar como');as.append(new Option('Comentar com minha conta',''));
  if(can())S.acc.forEach(f=>as.append(new Option(`Como @${f.handle}${f.kind==='fa'?' (fã)':''}`,f.id)));
  const text=el('textarea','so-draft');text.placeholder='Escreva um comentário';text.maxLength=2000;text.value=modal.draft||'';
  const send=button('Comentar',()=>attempt(async()=>{const v=text.value.trim();if(!v)return;send.disabled=true;
    try{await run(db().from('social_comments').insert({post_id:id,account_id:as.value||null,body:v}));text.value='';await refresh()}finally{send.disabled=false}}),'btn');
  body.append(as,text,send)}
function form(title,fields,onSave,onDelete){
  const body=sheet(title),f=el('form','so-form');
  fields.forEach(([name,label,value,type,options])=>{const l=el('label','',label),i=el(type==='select'?'select':type==='area'?'textarea':'input');i.name=name;
    if(type==='select')options.forEach(([v,t])=>i.append(new Option(t,v)));else if(type==='file'){i.type='file';i.accept='image/*'}else i.maxLength=type==='area'?2000:60;
    if(type!=='file')i.value=value??'';l.append(i);f.append(l)});
  const ok=el('button','btn','Salvar');f.append(ok);
  if(onDelete)f.append(button('Excluir',()=>confirm('Excluir definitivamente?')&&attempt(async()=>{await onDelete();closeModal();await refresh()}),'pc-del'));
  f.onsubmit=e=>{e.preventDefault();attempt(async()=>{ok.disabled=true;try{await onSave(Object.fromEntries(new FormData(f)));closeModal();await refresh()}finally{ok.disabled=false}})};
  body.append(f)}
const save=(table,row,id)=>run(id?db().from(table).update(row).eq('id',id):db().from(table).insert(row));
const remove=(table,id)=>run(db().from(table).delete().eq('id',id));
const handleOf=s=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9_.]/g,'').slice(0,30);
function accountForm(a={}){
  form(a.id?'Editar perfil':'Novo perfil',[['kind','Tipo',a.kind||'fa','select',[['integrante','Integrante'],['fa','Conta de fã']]],['name','Nome',a.name],['handle','Arroba',a.handle],['bio','Bio',a.bio,'area'],['followers','Seguidores',a.followers],['following','Seguindo',a.following],['file','Foto de perfil','','file']],
    async v=>{const {file,...r}=v;r.name=r.name.trim();r.handle=handleOf(r.handle);if(!r.name||!r.handle)throw new Error('Preencha o nome e o arroba.');
      if(S.acc.some(x=>x.id!==a.id&&x.handle===r.handle))throw new Error('Esse arroba já existe.');
      if(file.size)r.avatar_path=await upload(file);await save('social_accounts',r,a.id)},
    a.id&&(async()=>{await remove('social_accounts',a.id);profile=null}))}
function postForm(p={}){
  if(!S.acc.length)return alert('Crie um perfil primeiro.');
  const net=p.net||tab;
  form(p.id?'Editar publicação':net==='foto'?'Nova foto':'Novo texto',[['account_id','Publicar como',p.account_id||profile||S.acc[0].id,'select',S.acc.map(a=>[a.id,`@${a.handle}${a.kind==='fa'?' (fã)':''}`])],['body',net==='foto'?'Legenda':'Texto',p.body,'area'],
    ...(net==='foto'?[['file',p.id?'Trocar foto':'Foto','','file']]:[['reposts','Reposts exibidos',p.reposts]]),['likes','Curtidas exibidas (vazio = reais)',p.likes],['comments_count','Comentários exibidos (vazio = reais)',p.comments_count]],
    async v=>{const {file,...r}=v;r.net=net;if(file?.size)r.image_path=await upload(file);
      if(net==='foto'&&!r.image_path&&!p.image_path)throw new Error('Escolha uma foto.');
      if(net==='texto'&&!r.body.trim())throw new Error('Escreva o texto.');await save('social_posts',r,p.id)},
    p.id&&(()=>remove('social_posts',p.id)))}
const members=()=>attempt(async()=>{const used=new Set(S.acc.map(a=>a.handle)),rows=[];
  data.members.forEach(m=>{const handle=handleOf(m.name);if(handle&&!used.has(handle)){used.add(handle);rows.push({kind:'integrante',name:m.name,handle})}});
  if(rows.length)await run(db().from('social_accounts').insert(rows));await refresh()});
function draw(){
  if(page!=='social')return;const v=document.getElementById('view');v.replaceChildren();
  v.append(el('h1','page-title','PR!NS Social'));
  const pick=t=>button(t==='texto'?'Feed':'Fotos',()=>{tab=t;draw()},tab===t?'btn small':'btn ghost small');
  const a=byId(profile);if(!a)profile=null;
  v.append(row(pick('texto'),pick('foto'),a&&button('‹ Todos os perfis',()=>{profile=null;draw()})));
  if(can())v.append(row(button('+ Publicação',()=>postForm()),button('+ Perfil',()=>accountForm()),button('Criar perfis dos integrantes',members)));
  if(a){const box=el('section','card');box.append(header(a),row(el('span','',`${S.posts.filter(p=>p.account_id===a.id).length} publicações`),el('span','',`${a.followers||0} seguidores`),el('span','',`${a.following||0} seguindo`)),el('p','',a.bio||''));
    if(can())box.append(button('Editar perfil',()=>accountForm(a)));v.append(box)}
  else{const strip=el('div','so-strip');S.acc.forEach(x=>strip.append(header(x)));v.append(strip)}
  const posts=S.posts.filter(p=>p.net===tab&&(!a||p.account_id===a.id)),list=el('div',a&&tab==='foto'?'so-grid':'so-list');
  posts.forEach(p=>{if(a&&tab==='foto'){const b=button('',()=>openPost(p.id),'so-photo');b.append(img(p.image_path,'',p.body||'Foto de '+a.name));list.append(b)}else list.append(card(p))});
  v.append(posts.length?list:el('p','','Nenhuma publicação ainda.'))}
async function show(){
  const v=document.getElementById('view');v.replaceChildren(el('h1','page-title','PR!NS Social'),el('p','','Carregando…'));
  try{if(!db())throw new Error('entre na sua conta');await load();draw()}
  catch(e){if(page==='social')v.replaceChildren(el('h1','page-title','PR!NS Social'),el('p','','Não foi possível carregar: '+e.message+'. Confira se o sql/05_social.sql foi executado.'))}}
const base=window.render;window.render=(...a)=>{base(...a);closeModal();if(page==='social')show()};
})();
