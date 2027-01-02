// PR!NS Cards: photocards (galeria) e binder pessoal
(()=>{
const db=()=>window.PRINS_CLIENT,me=()=>window.PRINS_USER?.(),can=()=>!!window.PRINS_CAN_EDIT?.();
let cards=[],mine=[],stock={},trades=[],tab='galeria',modal=null,urls={},binderPage=0;
const POCKETS=4;
const COVERS={Vinho:'#5c0f2c',Lilás:'#4a2f7a',Azul:'#1f3f6b',Verde:'#1f4d40',Rosa:'#a8456b',Preto:'#1a1618'};
const coverKey=()=>'prinsBinder:'+me().id;
const getCover=()=>{try{const c=localStorage.getItem(coverKey());return /^#[0-9a-f]{6}$/i.test(c)?c:COVERS.Vinho}catch{return COVERS.Vinho}};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const btn=(t,fn,c='btn ghost small')=>{const b=el('button',c,t);b.type='button';b.onclick=fn;return b};
const run=async q=>{const {data:d,error}=await q;if(error)throw error;return d};
const attempt=async fn=>{try{await fn()}catch(e){alert('Não foi possível concluir: '+e.message)}};
const safeUrl=u=>{try{const x=new URL(String(u||'').trim());return /^https?:$/.test(x.protocol)?x.href:''}catch{return ''}};
async function sign(path){const c=urls[path];if(c&&c.until>Date.now())return c.url;
  const d=await run(db().storage.from('prins-images').createSignedUrl(path,3600));urls[path]={url:d.signedUrl,until:Date.now()+3000000};return d.signedUrl}
function pic(c){const i=el('img');i.alt=`Photocard de ${c.member||c.title}`;i.loading='lazy';
  if(c.image_path)sign(c.image_path).then(u=>i.src=u).catch(()=>i.alt='Imagem indisponível');
  else{const u=safeUrl(c.image_url);if(u){i.referrerPolicy='no-referrer';i.src=u}}
  // a moldura segue o formato da própria imagem, sem aproximar
  i.onload=()=>{if(i.naturalWidth&&i.parentElement)i.parentElement.style.aspectRatio=`${i.naturalWidth}/${i.naturalHeight}`};
  i.onerror=()=>{i.removeAttribute('src');i.alt='Imagem indisponível'};return i}
async function upload(file){
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>5e6)throw new Error('Use JPG, PNG, WEBP ou GIF de até 5 MB.');
  const path=`cards/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
  await run(db().storage.from('prins-images').upload(path,file,{contentType:file.type}));return path}
async function load(){
  const [c,m]=await Promise.all([run(db().from('photocards').select('*').order('created_at')),run(db().from('binder_cards').select('*').eq('user_id',me().id))]);
  cards=c.reverse();mine=m;
  const [st,tr]=await Promise.all([run(db().from('photocard_stock').select('*')),run(db().from('card_trades').select('*').order('created_at'))]);
  stock=Object.fromEntries(st.map(x=>[x.card_id,x.taken]));trades=tr.reverse()}
const left=c=>Math.max(0,(c.copies||3)-(stock[c.id]||0));
const inBinder=id=>mine.find(x=>x.card_id===id);
function closeModal(){modal?.remove();modal=null}
function sheet(title){closeModal();const box=el('div','so-overlay'),body=el('div','so-sheet card');
  const head=el('div','so-row');head.append(el('strong','',title),btn('Fechar',closeModal));body.append(head);box.append(body);document.body.append(box);modal=box;return body}
function cardView(c,extra){
  const d=el('article',`pcard rar-${c.rarity||'comum'}`),f=el('button','pcard-face');f.type='button';f.onclick=()=>openCard(c.id);f.append(pic(c));
  const t=el('div','pcard-info');t.append(el('b','',c.member||c.title),el('small','',[c.title&&c.member?c.title:'',c.era].filter(Boolean).join(' · ')),el('small',left(c)?'stock':'stock sold',left(c)?`${left(c)} de ${c.copies||3} disponíveis`:'Esgotado'));
  d.append(f,t);if(extra)d.append(extra);return d}
function openCard(id){
  const c=cards.find(x=>x.id===id);if(!c)return;const body=sheet(c.member||c.title);
  const big=cardView(c);big.classList.add('pcard-big');body.append(big);
  if(c.note)body.append(el('p','so-note',c.note));
  const have=inBinder(id);
  if(!have&&!left(c))body.append(el('p','so-note','Esgotado. Todas as cópias já estão em binders. Você ainda pode propor uma troca abaixo.'));
  else body.append(btn(have?'Tirar do meu binder':'Guardar no meu binder',()=>attempt(async()=>{
    if(have)await run(db().from('binder_cards').delete().eq('id',have.id));
    else{const used=new Set(mine.map(x=>x.slot));let s=0;while(used.has(s))s++;await run(db().from('binder_cards').insert({card_id:id,slot:s}))}
    closeModal();await refresh()}),'btn'));
  ownersList(body,c);
  if(can())body.append(btn('Editar photocard',()=>cardForm(c)))}
// quem pegou esta carta, com perfil e pedido de troca
const personName=(name,id)=>{const b=btn('',()=>personView(id,name),'pc-person'),n=el('span','',name);b.append(el('i','',(name||'?')[0].toUpperCase()),n);return b};
async function ownersList(body,c){
  const box=el('div','pc-owners');box.append(el('b','','Quem pegou'));body.append(box);
  if(inBinder(c.id))box.append(el('small','','Você tem esta carta.'));
  try{const owners=await run(db().rpc('card_owners',{p_card:c.id}));
    if(!owners.length&&!inBinder(c.id))box.append(el('small','','Ninguém pegou ainda.'));
    owners.forEach(o=>{const row=el('div','so-row');row.append(personName(o.display_name,o.user_id));
      if(!inBinder(c.id))row.append(btn('Pedir troca',()=>tradeForm(c,o.user_id),'btn small'));box.append(row)})}
  catch(e){box.append(el('small','','Não foi possível ver quem pegou: '+e.message))}}
async function personView(id,name){
  const body=sheet('Perfil de '+name),head=el('div','pc-person');head.append(el('i','',(name||'?')[0].toUpperCase()),el('span','',name));body.append(head);
  try{const got=await run(db().rpc('person_cards',{p_user:id}));
    const list=got.map(x=>cards.find(c=>c.id===x.card_id)).filter(Boolean);
    body.append(el('small','',`${list.length} photocard(s)`));const g=el('div','pgrid');
    list.forEach(c=>g.append(cardView(c,inBinder(c.id)?el('small','','Você já tem'):btn('Pedir troca',()=>tradeForm(c,id),'btn small'))));body.append(g)}
  catch(e){body.append(el('p','so-note','Não foi possível abrir o perfil: '+e.message))}}
async function tradeForm(want,to){
  const body=sheet('Propor troca');body.append(el('p','','Você quer: '+(want.member||want.title)));
  let owners=[];try{owners=await run(db().rpc('card_owners',{p_card:want.id}))}catch(e){body.append(el('p','',e.message));return}
  if(!owners.length)return body.append(el('p','so-note','Ninguém tem essa carta no binder agora.'));
  if(!mine.length)return body.append(el('p','so-note','Para pedir uma troca, guarde primeiro alguma carta no seu binder.'));
  const who=el('select');owners.forEach(o=>who.append(new Option(o.display_name,o.user_id)));if(to)who.value=to;
  // escolher tocando na foto da carta que vai oferecer
  const give={value:''},picks=el('div','pc-picks');
  mine.map(m=>cards.find(c=>c.id===m.card_id)).filter(Boolean).forEach(c=>{const b=btn('',()=>{give.value=c.id;[...picks.children].forEach(x=>x.setAttribute('aria-pressed',x===b))},'pc-pick-card');
    b.setAttribute('aria-pressed','false');b.append(pic(c),el('small','',c.member||c.title));picks.append(b)});
  const l1=el('label','','Trocar com'),l2=el('div','so-form');l1.append(who);l2.append(el('span','','Qual carta sua você oferece?'),picks);
  const go=btn('Enviar proposta',()=>attempt(async()=>{if(!give.value)throw new Error('Toque na carta que você quer oferecer.');go.disabled=true;try{await run(db().rpc('trade_create',{p_to:who.value,p_offer:give.value,p_want:want.id}));closeModal();tab='trocas';await refresh()}finally{go.disabled=false}}),'btn');
  const f=el('div','so-form');f.append(l1,l2,go);body.append(f)}
function tradesView(v){
  const open=trades.filter(t=>t.status==='pendente'),done=trades.filter(t=>t.status!=='pendente');
  const nm=id=>{const c=cards.find(x=>x.id===id);return c?(c.member||c.title):'carta removida'};
  const item=t=>{const mineSent=t.from_user===me().id,d=el('div','card so-trade');
    d.append(el('p','',mineSent?`Você oferece ${nm(t.offer_card)} para ${t.to_name} em troca de ${nm(t.want_card)}.`:`${t.from_name} oferece ${nm(t.offer_card)} em troca de ${nm(t.want_card)}.`));
    if(t.status==='pendente'){const r=el('div','so-row'),act=(a,txt)=>r.append(btn(txt,()=>attempt(async()=>{await run(db().rpc('trade_answer',{p_trade:t.id,p_action:a}));await refresh()}),a==='aceitar'?'btn small':'btn ghost small'));
      if(mineSent)act('cancelar','Cancelar proposta');else{act('aceitar','Aceitar');act('recusar','Recusar')}d.append(r)}
    else d.append(el('small','',t.status));return d};
  v.append(el('h2','','Pendentes'));open.length?open.forEach(t=>v.append(item(t))):v.append(el('p','','Nenhuma proposta pendente.'));
  if(done.length){v.append(el('h2','','Histórico'));done.slice(0,15).forEach(t=>v.append(item(t)))}}
function cardForm(c={}){
  const body=sheet(c.id?'Editar photocard':'Novo photocard'),f=el('form','so-form');
  const field=(name,label,value,type)=>{const l=el('label','',label),i=el(type==='select'?'select':'input');i.name=name;
    if(type==='select')[['comum','Comum'],['especial','Especial'],['raro','Raro']].forEach(([v,t])=>i.append(new Option(t,v)));
    else if(type==='file'){i.type='file';i.accept='image/*'}else i.maxLength=200;
    if(type!=='file')i.value=value??'';l.append(i);f.append(l)};
  field('member','Integrante',c.member);field('title','Nome da carta',c.title);field('era','Álbum ou era',c.era);field('rarity','Raridade',c.rarity||'comum','select');field('copies','Quantas cópias existem',c.copies||3);
  field('file',c.id?'Trocar foto (ou use o link)':'Foto do computador ou celular','','file');field('image_url','Ou link da imagem (https://…)',c.image_url);field('note','Observação',c.note);
  // cortar de novo a foto que a carta já tem
  if(c.image_path){const again=btn('Cortar a foto atual',()=>attempt(async()=>{again.disabled=true;try{
      const blob=await run(db().storage.from('prins-images').download(c.image_path)),input=f.querySelector('input[name="file"]'),data=new DataTransfer();
      data.items.add(new File([blob],'foto.jpg',{type:blob.type||'image/jpeg'}));input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))}finally{again.disabled=false}}));
    f.querySelector('input[name="file"]').closest('label').before(again)}
  const ok=el('button','btn','Salvar');f.append(ok);
  if(c.id)f.append(btn('Excluir',()=>confirm('Excluir este photocard para todas as pessoas?')&&attempt(async()=>{await run(db().from('photocards').delete().eq('id',c.id));closeModal();await refresh()}),'pc-del'));
  f.onsubmit=e=>{e.preventDefault();attempt(async()=>{ok.disabled=true;try{
    const v=Object.fromEntries(new FormData(f)),{file,...r}=v;r.image_url=r.image_url.trim();r.copies=Math.floor(Number(r.copies));
    if(!(r.copies>=1&&r.copies<=999))throw new Error('Informe de 1 a 999 cópias.');
    if(c.id&&r.copies<(stock[c.id]||0))throw new Error(`Já há ${stock[c.id]} cópias em binders. Use ${stock[c.id]} ou mais.`);
    if(r.image_url&&!safeUrl(r.image_url))throw new Error('O link precisa começar com http:// ou https://');
    if(file?.size){r.image_path=await upload(file);r.image_url=''}
    if(!r.image_path&&!c.image_path&&!r.image_url)throw new Error('Envie uma foto ou cole um link.');
    if(!r.member.trim()&&!r.title.trim())throw new Error('Preencha o integrante ou o nome da carta.');
    await run(c.id?db().from('photocards').update(r).eq('id',c.id):db().from('photocards').insert(r));closeModal();await refresh()}finally{ok.disabled=false}})};
  body.append(f)}
function binderView(v){
  const total=Math.max(1,Math.ceil((Math.max(-1,...mine.map(x=>x.slot))+1)/POCKETS));if(binderPage>=total)binderPage=total-1;if(binderPage<0)binderPage=0;
  const by=new Map(mine.map(x=>[x.slot,x]));
  const bar=el('div','so-row');bar.append(btn('‹',()=>{binderPage=Math.max(0,binderPage-1);draw()}),el('span','',`Página ${binderPage+1} de ${total+1}`),btn('›',()=>{binderPage=Math.min(total,binderPage+1);draw()}));
  const grid=el('div','binder');
  for(let k=0;k<POCKETS;k++){const slot=binderPage*POCKETS+k,m=by.get(slot),c=m&&cards.find(x=>x.id===m.card_id),p=el('div','pocket');
    if(c){p.append(cardView(c));const row=el('div','so-row');
      row.append(btn('◂',()=>move(m,slot-1),'btn ghost small'),btn('▸',()=>move(m,slot+1),'btn ghost small'));p.append(row)}
    else p.append(el('span','pocket-empty','vazio'));grid.append(p)}
  // fichário: capa na cor escolhida (salva só neste navegador) e argolas
  const book=el('div','folder'),rings=el('div','rings');for(let n=0;n<6;n++)rings.append(el('i'));
  const paint=c=>{book.style.background=c};paint(getCover());
  const setCover=c=>{paint(c);try{localStorage.setItem(coverKey(),c)}catch{}};
  const picker=el('div','so-row');picker.append(el('span','','Cor do binder:'));
  const custom=el('input','pc-color');custom.type='color';custom.value=getCover();custom.setAttribute('aria-label','Escolher outra cor');custom.oninput=()=>setCover(custom.value);
  Object.entries(COVERS).forEach(([name,c])=>{const d=btn('',()=>{setCover(c);custom.value=c},'pc-dot');d.style.background=c;d.setAttribute('aria-label','Binder '+name.toLowerCase());picker.append(d)});
  picker.append(custom);book.append(rings,grid);v.append(picker,bar,book)}
function move(m,to){if(to<0)return;attempt(async()=>{const other=mine.find(x=>x.slot===to),from=m.slot;
  const put=(id,slot)=>run(db().from('binder_cards').update({slot}).eq('id',id));
  // o banco não aceita duas cartas no mesmo bolsinho: passa por um lugar temporário
  if(other){await put(m.id,100000+from);await put(other.id,from)}
  await put(m.id,to);binderPage=Math.floor(to/POCKETS);await refresh()})}
async function refresh(openId){await load();draw();if(openId&&cards.some(c=>c.id===openId))openCard(openId);else closeModal()}
function draw(){
  if(page_()!=='cards')return;const v=document.getElementById('view');v.replaceChildren(el('h1','page-title','Photocards'));
  const t=(k,l)=>btn(l,()=>{tab=k;draw()},tab===k?'btn small':'btn ghost small');
  const bar=el('div','so-row');bar.append(t('galeria','Galeria'),t('binder','Meu binder'),t('trocas',`Trocas${trades.filter(x=>x.status==='pendente'&&x.to_user===me().id).length?' •':''}`));if(can())bar.append(btn('+ Photocard',()=>cardForm()));v.append(bar);
  if(tab==='binder')return binderView(v);
  if(tab==='trocas')return tradesView(v);
  if(!cards.length)return v.append(el('p','','Nenhum photocard ainda.'));
  const g=el('div','pgrid');cards.forEach(c=>g.append(cardView(c)));v.append(g,el('small','pc-ver','photocards versão 3'))}
const page_=()=>page;
async function show(){const v=document.getElementById('view');v.replaceChildren(el('h1','page-title','Photocards'),el('p','','Carregando…'));
  try{if(!db()||!me())throw new Error('entre na sua conta');await load();draw()}
  catch(e){if(page_()==='cards')v.replaceChildren(el('h1','page-title','Photocards'),el('p','','Não foi possível carregar: '+e.message+'. Confira se o SQL de photocards foi executado.'))}}
let wanted=null;
window.prinsOpenCards=(kind,id)=>{tab=kind==='troca'?'trocas':'galeria';wanted=kind==='carta'?id:null;go('cards')};
const base=window.render;window.render=(...a)=>{base(...a);closeModal();if(page_()==='cards')show().then(()=>{if(wanted){openCard(wanted);wanted=null}})};
})();

// Recorte da foto do photocard antes de salvar
(()=>{
const FORMATS=[['Original',0],['Photocard',55/85],['Quadrado',1],['Deitado',85/55]];
function cropper(input){
  const file=input.files[0],host=input.closest('label');host.parentElement.querySelector(':scope>.crop-box')?.remove();if(!file)return;
  const box=document.createElement('div');box.className='crop-box';host.after(box);
  const image=new Image(),canvas=document.createElement('canvas'),zoom=document.createElement('input'),bar=document.createElement('div');
  let ratio=0,cx,cy;
  const area=()=>{const r=ratio||image.width/image.height,w=Math.min(image.width,image.height*r)/zoom.value,h=w/r;
    cx=Math.min(image.width-w/2,Math.max(w/2,cx));cy=Math.min(image.height-h/2,Math.max(h/2,cy));return {x:cx-w/2,y:cy-h/2,w,h}};
  const draw=(target,max)=>{const a=area(),k=Math.min(1,max/Math.max(a.w,a.h));target.width=Math.round(a.w*k);target.height=Math.round(a.h*k);target.getContext('2d').drawImage(image,a.x,a.y,a.w,a.h,0,0,target.width,target.height)};
  const apply=()=>{draw(canvas,600);const data=new DataTransfer();
    if(!ratio&&zoom.value==1)data.items.add(file);else{const out=document.createElement('canvas');draw(out,1600);
      const bytes=atob(out.toDataURL('image/jpeg',.9).split(',')[1]),buf=Uint8Array.from(bytes,c=>c.charCodeAt(0));data.items.add(new File([buf],'photocard.jpg',{type:'image/jpeg'}))}
    input.files=data.files};
  image.onload=()=>{cx=image.width/2;cy=image.height/2;zoom.type='range';zoom.min=1;zoom.max=4;zoom.step=.05;zoom.value=1;zoom.setAttribute('aria-label','Aproximar');
    FORMATS.forEach(([name,value],n)=>{const b=document.createElement('button');b.type='button';b.textContent=name;if(!n)b.className='on';
      b.onclick=()=>{ratio=value;zoom.value=1;cx=image.width/2;cy=image.height/2;[...bar.children].forEach(c=>c.className=c===b?'on':'');apply()};bar.append(b)});
    let last=null;canvas.onpointerdown=e=>{last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{if(!last)return;const k=area().w/canvas.getBoundingClientRect().width;cx-=(e.clientX-last[0])*k;cy-=(e.clientY-last[1])*k;last=[e.clientX,e.clientY];draw(canvas,600)};
    canvas.onpointerup=canvas.onpointercancel=()=>{if(last){last=null;apply()}};
    zoom.oninput=apply;
    const hint=document.createElement('small');hint.textContent='Arraste a foto para escolher o pedaço e use a barra para aproximar.';
    box.append(bar,canvas,zoom,hint);apply()};
  image.src=URL.createObjectURL(file);
}
document.addEventListener('change',e=>{const i=e.target;if(i.matches?.('.so-form input[type="file"][name="file"]')&&i.form.querySelector('[name="rarity"]'))cropper(i)});
})();
