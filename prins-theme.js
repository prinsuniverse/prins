// Modo claro/escuro: a escolha fica salva neste navegador
(()=>{
const root=document.documentElement;
let theme='dark';try{if(localStorage.getItem('prinsTheme')==='light')theme='light'}catch{}
const label=()=>theme==='light'?'☾ Escuro':'☀ Claro';
function apply(){
  root.dataset.theme=theme;
  document.querySelectorAll('.pc-theme').forEach(b=>b.textContent=label());
}
window.prinsThemeButton=(cls='btn ghost small')=>{
  const b=document.createElement('button');b.type='button';b.className=cls+' pc-theme';b.textContent=label();
  b.setAttribute('aria-label','Alternar modo claro ou escuro');
  b.onclick=()=>{theme=theme==='light'?'dark':'light';try{localStorage.setItem('prinsTheme',theme)}catch{}apply()};
  return b;
};
apply();
document.addEventListener('DOMContentLoaded',()=>document.querySelector('.topright')?.prepend(window.prinsThemeButton()));
})();
