/* MBS Sports Lab V68.2 — one local appearance preference, independent of sports data. */
(function(){
'use strict';
const KEY='mbs-sports-lab.appearance.v1';
const themes=['system','dark','australianopen','rolandgarros','wimbledon','usopen'];
const media=window.matchMedia('(prefers-color-scheme: dark)');
const root=document.documentElement;
const module=root.dataset.labModule;
let selected='system';
function read(){try{const v=localStorage.getItem(KEY);if(themes.includes(v))return v;}catch{}return null;}
function legacy(){try{const raw=localStorage.getItem('tennis-analysis-v6');if(raw){const old=JSON.parse(raw)?.settings?.appearance;if(['system','dark','usopen'].includes(old))return old;}}catch{}try{const old=localStorage.getItem('athletikdna-theme-v1');if(old==='dark')return 'dark';}catch{}return 'system';}
function resolved(){return selected==='system'?(media.matches?'dark':'light'):selected;}
function paint(){const mode=resolved();root.dataset.labAppearance=selected;root.dataset.labTheme=mode;
 if(module==='athletik')root.dataset.theme=mode==='dark'?'dark':'light';
 if(module==='match'&&document.body){document.body.classList.toggle('dark',mode==='dark');document.body.classList.toggle('us-open',mode==='usopen');document.body.classList.toggle('lab-slam',['australianopen','rolandgarros','wimbledon'].includes(mode));document.body.dataset.appearance=selected;}
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=({light:'#f5f5f3',dark:'#141d19',australianopen:'#00365c',rolandgarros:'#733a23',wimbledon:'#174f38',usopen:'#063866'})[mode];
 for(const b of document.querySelectorAll('[data-lab-choice]'))b.setAttribute('aria-pressed',String(b.dataset.labChoice===selected));
 const status=document.getElementById('lab-theme-current');if(status)status.textContent=({system:'System',dark:'Dark Mode',australianopen:'Australian Open',rolandgarros:'Roland Garros',wimbledon:'Wimbledon',usopen:'US Open'})[selected];
}
function set(mode){if(!themes.includes(mode))return false;selected=mode;let saved=true;try{localStorage.setItem(KEY,mode);}catch{saved=false;}paint();const notice=document.getElementById('lab-theme-notice');if(notice)notice.textContent=saved?'Design für alle drei Module gespeichert.':'Design geändert, konnte aber nicht dauerhaft gespeichert werden.';return saved;}
function refresh(){const stored=read();if(stored)selected=stored;paint();}
selected=read()||legacy();try{if(!read())localStorage.setItem(KEY,selected);}catch{}
window.MBSLabTheme=Object.freeze({get mode(){return selected;},get resolved(){return resolved();},apply:paint,set});
paint();document.addEventListener('DOMContentLoaded',paint);window.addEventListener('pageshow',refresh);window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)refresh();});if(media.addEventListener)media.addEventListener('change',()=>{if(selected==='system')paint();});else if(media.addListener)media.addListener(()=>{if(selected==='system')paint();});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-lab-choice]');if(b)set(b.dataset.labChoice);});
})();
