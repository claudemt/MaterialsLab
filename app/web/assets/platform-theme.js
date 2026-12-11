
const key='ms_theme';
let theme='dark';
try{theme=localStorage.getItem(key)==='light'?'light':'dark';}catch{}
document.body.classList.toggle('light-theme',theme==='light');
const button=document.getElementById('ms-theme-toggle');
button?.addEventListener('click',()=>{
  theme=theme==='dark'?'light':'dark';
  document.body.classList.toggle('light-theme',theme==='light');
  try{localStorage.setItem(key,theme)}catch{}
  window.dispatchEvent(new CustomEvent('ml:themechange',{detail:{theme}}));
});
