// PR!NS: comentários por trecho (estilo Wattpad) e área de atualizações
(()=>{
let blocks=[],list=[],chapterId='',target=null,picked=null;
const db=()=>window.PRINS_CLIENT, me=()=>window.PRINS_USER?.();
const $=s=>readerModal?.querySelector(s);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const clean=s=>String(s).replace(/\s+/g,' ').trim();
// Âncora de cada comentário: (bloco+1)*100000 + posição do trecho no bloco; -1 = geral.
// Se o capítulo foi editado, o trecho é reencontrado pelo texto citado.
const place=c=>{
  if(c.paragraph<0||!c.quote)return null;
  const big=c.paragraph>=100000,i=big?Math.floor(c.paragraph/100000)-1:c.paragraph,at=big?c.paragraph%100000:-1;
  const text=blocks[i]?.textContent||'';
  if(at>=0&&text.substr(at,c.quote.length)===c.quote)return {i,start:at,end:at+c.quote.length};
  for(const k of [i,...blocks.keys()]){const found=blocks[k]?.textContent.indexOf(c.quote)??-1;if(found>=0)return {i:k,start:found,end:found+c.quote.length}}
  return null;
};
const overlaps=(a,b)=>a&&b&&a.i===b.i&&a.start<b.end&&b.start<a.end;
// Marcações pessoais: ficam salvas só neste navegador, separadas por conta.
const marksKey=()=>'prinsMarks:'+(me()?.id||'local')+':'+chapterId;
const getMarks=()=>{try{return JSON.parse(localStorage.getItem(marksKey()))||[]}catch{return []}};
const COLORS={Rosa:'#d9467a',Lilás:'#9b6fd6',Azul:'#4f86d9',Prata:'#c9c9d1'};
const validColor=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:COLORS.Rosa;
let color=COLORS.Rosa;try{color=validColor(localStorage.getItem('prinsColor'))}catch{}
function setColor(c){color=validColor(c);try{localStorage.setItem('prinsColor',color)}catch{}}
function paintColor(spot,chosen){ // grifa (ou troca a cor) do trecho selecionado
  setColor(chosen);
  const marks=getMarks().filter(m=>!overlaps(place(m),spot));
  marks.push({paragraph:(spot.i+1)*100000+spot.start,quote:blocks[spot.i].textContent.slice(spot.start,spot.end),color});
  storeMarks(marks);
}
function storeMarks(marks){
  try{localStorage.setItem(marksKey(),JSON.stringify(marks))}catch{alert('Não foi possível salvar a marcação neste navegador.')}
  paint();
}
function toggleMark(spot){
  const marks=getMarks(),rest=marks.filter(m=>!overlaps(place(m),spot));
  if(rest.length===marks.length)return paintColor(spot,color);
  storeMarks(rest);
}
function highlight(spot,own){ // own = cor da marcação pessoal
  const walker=document.createTreeWalker(blocks[spot.i],NodeFilter.SHOW_TEXT),nodes=[];let pos=0;
  while(walker.nextNode()){const n=walker.currentNode;nodes.push([n,pos]);pos+=n.length}
  for(const [node,from] of nodes){
    const a=Math.max(0,spot.start-from),b=Math.min(node.length,spot.end-from);if(a>=b)continue;
    const part=a?node.splitText(a):node;if(b-a<part.length)part.splitText(b-a);
    const mark=make('mark',own?'pc-own':'pc-hl');if(own)mark.style.background=validColor(own)+'66';part.replaceWith(mark);mark.append(part);
    mark.tabIndex=0;mark.setAttribute('role','button');
    const act=own?()=>{const r=document.createRange();r.selectNodeContents(mark);getSelection().removeAllRanges();getSelection().addRange(r)}:()=>open(spot);
    mark.onclick=e=>{e.stopPropagation();if(getSelection().isCollapsed)act()};
    mark.onkeydown=e=>{if(e.key==='Enter')act()};
  }
}
async function load(){
  const id=chapterId;if(!db()||!id)return;
  const {data:rows,error}=await db().from('chapter_comments').select('*').eq('chapter_id',id).order('created_at');
  if(id!==chapterId||!readerModal)return;
  if(error){console.warn(error.message);$('.pc-all').textContent='Comentários indisponíveis';return}
  list=rows;paint();
}
function paint(){
  blocks.forEach(el=>{el.querySelectorAll('mark').forEach(m=>m.replaceWith(...m.childNodes));el.normalize()});
  getMarks().forEach(m=>{const spot=place(m);if(spot)highlight(spot,validColor(m.color))});
  list.forEach(c=>{const spot=place(c);if(spot)highlight(spot)});
  $('.pc-all').textContent=`Comentários do capítulo (${list.length})`;
  if(target)panel();
}
function open(spot){
  target=spot?{...spot,quote:blocks[spot.i].textContent.slice(spot.start,spot.end)}:{quote:''};
  panel();$('.pc-panel textarea').focus();
}
function panel(){
  const old=$('.pc-panel'),draft=old?.querySelector('textarea').value||'';old?.remove();
  const spot=target.i===undefined?null:target,quote=target.quote,p=make('aside','pc-panel'),head=make('div','pc-head');
  const close=make('button','btn ghost small','Fechar');close.onclick=()=>{target=null;p.remove()};
  head.append(make('strong','',!spot?'Comentários do capítulo':'Comentários do trecho'),close);p.append(head);
  if(quote)p.append(make('blockquote','',quote));
  const items=!spot?list:list.filter(c=>overlaps(place(c),spot)),box=make('div','pc-list');
  if(!items.length)box.append(make('p','pc-empty','Seja a primeira pessoa a comentar.'));
  items.forEach(c=>{const item=make('div','pc-item');
    const member=(data.members||[]).find(m=>[m.name,m.real].some(v=>(v||'').trim().toLowerCase()===(c.author_name||'').trim().toLowerCase()));
    const portrait=make('span','pc-member-avatar');
    if(member?.photo){const photo=make('img');photo.src=member.photo;photo.alt=`Foto de ${c.author_name}`;portrait.append(photo)}else portrait.textContent=(c.author_name||'P').trim().slice(0,1).toUpperCase();
    item.append(portrait,make('b','pc-comment-author',c.author_name),make('small','',new Date(c.created_at).toLocaleString('pt-BR')));
    if(c.quote&&c.quote!==quote)item.append(make('em','',`“${c.quote}”`));
    item.append(make('p','',c.body));
    // A ação de excluir fica oculta e só aparece ao pressionar/segurar o comentário.
    if(c.user_id===me()?.id||me()?.role==='admin'){
      const menu=make('div','pc-comment-menu');
      const del=make('button','pc-del','Excluir comentário');
      del.type='button';
      del.onclick=async e=>{e.stopPropagation();if(!confirm('Excluir este comentário?'))return;const {error}=await db().from('chapter_comments').delete().eq('id',c.id);if(error)alert(error.message);else load()};
      menu.append(del);item.append(menu);
      let pressTimer=null;
      const showMenu=()=>{box.querySelectorAll('.pc-comment-menu.is-open').forEach(x=>{if(x!==menu)x.classList.remove('is-open')});menu.classList.add('is-open')};
      item.addEventListener('pointerdown',e=>{if(e.target.closest('.pc-comment-menu'))return;pressTimer=setTimeout(showMenu,550)});
      ['pointerup','pointerleave','pointercancel'].forEach(ev=>item.addEventListener(ev,()=>{if(pressTimer){clearTimeout(pressTimer);pressTimer=null}}));
      item.addEventListener('contextmenu',e=>{e.preventDefault();showMenu()});
      item.addEventListener('click',e=>{if(!e.target.closest('.pc-comment-menu'))menu.classList.remove('is-open')});
    }
    box.append(item)});
  const input=make('textarea');input.placeholder='Escreva um comentário';input.maxLength=2000;input.value=draft;
  const send=make('button','btn','Comentar');
  send.onclick=async()=>{const body=input.value.trim();if(!body)return;send.disabled=true;
    const {error}=await db().from('chapter_comments').insert({chapter_id:chapterId,paragraph:spot?(spot.i+1)*100000+spot.start:-1,quote,body,author_name:me()?.display_name??'Leitor'});
    if(error){alert('Não foi possível comentar: '+error.message);send.disabled=false;return}
    input.value='';load()};
  p.append(box,input,send);readerModal.append(p);
}
let zoom=0;try{zoom=Number(localStorage.getItem('prinsZoom'))||0}catch{}
function fontControls(body){
  const c=data.chapters[readerGroup[readerPosition]],base=Math.max(12,Math.min(30,Number(c.chapterSize)||17));
  const box=make('span','pc-font'),minus=make('button','btn ghost small','A−'),plus=make('button','btn ghost small','A+');
  minus.setAttribute('aria-label','Diminuir fonte');plus.setAttribute('aria-label','Aumentar fonte');
  const apply=()=>{const size=Math.max(12,Math.min(36,base+zoom));zoom=size-base;body.style.fontSize=size+'px';body.querySelectorAll('p,li,blockquote').forEach(e=>e.style.fontSize='inherit');minus.disabled=size<=12;plus.disabled=size>=36;try{localStorage.setItem('prinsZoom',zoom)}catch{}};
  minus.onclick=()=>{zoom-=2;apply()};plus.onclick=()=>{zoom+=2;apply()};
  box.append(minus,plus);$('.pc-font')?.remove();box.append(window.prinsThemeButton());$('.reader-top-actions').prepend(box);apply();
}
function decorate(){
  const c=data.chapters[readerGroup[readerPosition]],body=$('.reader-body');if(!c||!body)return;
  fontControls(body);chapterId=c.id||'';list=[];target=picked=null;readerModal.querySelectorAll('.pc-panel,.pc-pick,.pc-all').forEach(e=>e.remove());
  blocks=[...body.querySelectorAll('p,li,h1,h2,h3')];
  const all=make('button','btn ghost pc-all','Comentários do capítulo');all.onclick=()=>open(null);body.after(all);
  const pick=make('div','pc-pick');pick.hidden=true;pick.onpointerdown=e=>e.preventDefault();
  const done=fn=>()=>{const spot=picked;if(!spot)return;getSelection().removeAllRanges();pick.hidden=true;fn(spot)};
  const comment=make('button','btn','Comentar'),mark=make('button','btn pc-markbtn','Marcar');
  comment.onclick=done(open);mark.onclick=done(toggleMark);Object.entries(COLORS).forEach(([name,c])=>{const dot=make('button','pc-dot');dot.style.background=c;dot.setAttribute('aria-label','Grifar em '+name.toLowerCase());dot.onclick=done(spot=>paintColor(spot,c));pick.append(dot)});
  pick.append(mark,comment);
  const custom=make('input','pc-color');custom.type='color';custom.value=color;custom.title='Cor do marcador';custom.setAttribute('aria-label','Escolher outra cor para o marcador');custom.onchange=()=>setColor(custom.value);
  $('.pc-color')?.remove();$('.pc-font').prepend(custom);
  readerModal.append(pick);paint();load();
}
document.addEventListener('selectionchange',()=>{
  const pick=$('.pc-pick');if(!pick)return;const s=getSelection();picked=null;
  if(s.rangeCount&&!s.isCollapsed){const r=s.getRangeAt(0),index=blocks.findIndex(b=>b.contains(r.startContainer));
    if(index>=0){const el=blocks[index],part=r.cloneRange();if(!el.contains(r.endContainer))part.setEnd(el,el.childNodes.length);
      const before=document.createRange();before.selectNodeContents(el);before.setEnd(r.startContainer,r.startOffset);
      const raw=part.toString(),text=raw.trim().slice(0,300),start=before.toString().length+raw.length-raw.trimStart().length;
      if(text)picked={i:index,start,end:start+text.length}}}
  pick.hidden=!picked;
  if(picked)pick.querySelector('.pc-markbtn').textContent=getMarks().some(m=>overlaps(place(m),picked))?'Remover marcação':'Marcar';
});
const baseReader=window.renderReader;window.renderReader=()=>{baseReader();decorate()};

})();

// Editor de capítulo em tela cheia, com busca dentro do texto
(()=>{
function enhance(){
  const area=document.querySelector('textarea[name="body"][placeholder^="Cole aqui"]:not([data-cheio])');if(!area)return;
  area.dataset.cheio='1';
  const card=area.closest('.card');if(!card?.parentElement)return;card.parentElement.classList.add('cap-overlay');
  const title=card.querySelector('h2');if(title)title.textContent=title.textContent.replace(/chapters/i,'capítulo');
  card.querySelector('#saveItem')?.parentElement.classList.add('cap-acoes');
  const bar=document.createElement('div'),find=document.createElement('input'),next=document.createElement('button');
  bar.className='cap-busca';find.type='search';find.placeholder='Buscar no texto';find.setAttribute('aria-label',find.placeholder);
  next.type='button';next.className='btn ghost small';next.textContent='Achar';
  const go=()=>{const q=find.value.toLowerCase(),text=area.value.toLowerCase();if(!q)return;
    let i=text.indexOf(q,area.selectionEnd);if(i<0)i=text.indexOf(q);if(i<0){next.textContent='Não achei';setTimeout(()=>next.textContent='Achar',1500);return}
    // cópia invisível com a mesma letra e largura, para medir até onde rolar
    const cs=getComputedStyle(area),copy=document.createElement('div');
    for(const k of ['font','lineHeight','letterSpacing','padding','boxSizing','width'])copy.style[k]=cs[k];
    copy.style.width=area.clientWidth+'px';copy.style.whiteSpace='pre-wrap';copy.style.overflowWrap='break-word';copy.style.position='absolute';copy.style.visibility='hidden';
    copy.textContent=area.value.slice(0,i);document.body.append(copy);const top=copy.offsetHeight;copy.remove();
    area.focus();area.setSelectionRange(i,i+q.length);area.scrollTop=Math.max(0,top-area.clientHeight/3);bar.scrollIntoView({block:"start"})};
  next.onclick=go;find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
  bar.append(find,next);area.before(bar);
  // o texto vem logo depois do título, para não precisar descer a tela
  const field=area.closest('.field'),first=field?.parentElement.querySelector('.field');
  if(first&&first!==field)first.after(field);
  // modo de escrita: título e texto ocupam a tela; o resto fica em "Detalhes"
  if(!field)return;
  card.classList.add('cap-foco');field.classList.add('cap-texto');
  for(let e=field.parentElement;e&&e!==card;e=e.parentElement)e.classList.add('cap-col');
  field.parentElement.querySelectorAll(':scope>.field').forEach(f=>{if(f!==field&&f!==first)f.classList.add('cap-extra')});
  const more=document.createElement('button');more.type='button';more.className='btn ghost small cap-mais';more.textContent='Detalhes do capítulo';
  more.onclick=()=>{const focus=card.classList.toggle('cap-foco');more.textContent=focus?'Detalhes do capítulo':'Voltar ao texto'};
  const head=card.querySelector('.sectionhead');head?head.insertBefore(more,head.lastElementChild):bar.append(more);
  // num capítulo que já existe, o título também fica em "Detalhes"
  if(first!==field&&first.querySelector('input')?.value)first.classList.add('cap-extra');
}
new MutationObserver(enhance).observe(document.body,{childList:true,subtree:true});
})();
