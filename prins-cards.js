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
  if(!have&&mine.length)body.append(btn('Propor troca por esta carta',()=>tradeForm(c),'btn ghost'));
  if(can())body.append(btn('Editar photocard',()=>cardForm(c)))}
async function tradeForm(want){
  const body=sheet('Propor troca');body.append(el('p','','Você quer: '+(want.member||want.title)));
  let owners=[];try{owners=await run(db().rpc('card_owners',{p_card:want.id}))}catch(e){body.append(el('p','',e.message));return}
  if(!owners.length)return body.append(el('p','so-note','Ninguém tem essa carta no binder agora.'));
  const who=el('select');owners.forEach(o=>who.append(new Option(o.display_name,o.user_id)));
  const give=el('select');mine.map(m=>cards.find(c=>c.id===m.card_id)).filter(Boolean).forEach(c=>give.append(new Option(c.member||c.title,c.id)));
  const l1=el('label','','Trocar com'),l2=el('label','','Você oferece');l1.append(who);l2.append(give);
  const go=btn('Enviar proposta',()=>attempt(async()=>{go.disabled=true;try{await run(db().rpc('trade_create',{p_to:who.value,p_offer:give.value,p_want:want.id}));closeModal();tab='trocas';await refresh()}finally{go.disabled=false}}),'btn');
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
  const g=el('div','pgrid');cards.forEach(c=>g.append(cardView(c)));v.append(g)}
const page_=()=>page;
async function show(){const v=document.getElementById('view');v.replaceChildren(el('h1','page-title','Photocards'),el('p','','Carregando…'));
  try{if(!db()||!me())throw new Error('entre na sua conta');await load();draw()}
  catch(e){if(page_()==='cards')v.replaceChildren(el('h1','page-title','Photocards'),el('p','','Não foi possível carregar: '+e.message+'. Confira se o SQL de photocards foi executado.'))}}
const base=window.render;window.render=(...a)=>{base(...a);closeModal();if(page_()==='cards')show()};
})();
