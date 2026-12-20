(function(){
'use strict';let calendar={},objectURL=null,manifest={},normalized={},player=null,timer=0,token=0,finishCurrent=null,segment=null,manifestReady=false;
const clean=text=>String(text).normalize('NFC').trim().replace(/\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]|【[^【】]*】|\{[^{}]*\}/g,' ').replace(/\s+/g,' ').replace(/[.!?。？！]+$/,'').trim();
const key=(text,lang)=>lang.slice(0,2)+'|'+clean(text);
const preferred=(row,lang)=>lang==='vi'?row?.voice==='std_banmai':lang==='ko'?row?.voice==='ko-KR-InJoonNeural':false;
const synced=fetch('audio/calendar-v1.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(x=>{calendar=x||{};}).catch(()=>{});
const ready=Promise.all([synced,fetch('audio-manifest.json?v=20261114',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Audio manifest unavailable');return r.json();}).then(x=>{manifest=x||{};for(const [k,v]of Object.entries(manifest)){const lang=k.slice(0,2),lookup=key(k.slice(3),lang);if(!normalized[lookup]||(preferred(v,lang)&&!preferred(normalized[lookup],lang)))normalized[lookup]=v;}document.dispatchEvent(new CustomEvent('nhi-audio-ready',{detail:{count:Object.keys(manifest).length}}));return manifest;}).catch(()=>manifest={})]).then(x=>x[1]).finally(()=>{manifestReady=true;});
// Reuse the same media element to retain per-element playback permission.
function stop(){token++;if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}clearTimeout(timer);if(player){player.onloadedmetadata=player.ontimeupdate=player.onplaying=player.onerror=player.onended=null;player.pause();player.removeAttribute('src');player.load();}finishCurrent=null;segment=null;}
function arm(){clearTimeout(timer);if(!player||!segment||!finishCurrent)return;timer=setTimeout(finishCurrent,Math.max(0,(segment.end+.06-player.currentTime)/player.playbackRate)*1000);}
const utf8=s=>new TextEncoder().encode(s);
const digest=s=>crypto.subtle.digest('SHA-256',utf8(s));
async function fromCalendar(text,lang,rate,done,fail,mine){
 const k=lang.slice(0,2)+'|'+String(text).normalize('NFC').replace(/\s+/g,' ').trim();
 try{
  const hash=Array.from(new Uint8Array(await digest('nhi-index-v1|'+k)),v=>v.toString(16).padStart(2,'0')).join('');
  const row=calendar[hash];
  if(!row||!/^audio\/calendar\/[a-z0-9-]+\/[a-f0-9]{64}\.bin$/.test(row.src))throw Error();
  if(mine!==token)return;
  const res=await fetch(row.src);if(!res.ok)throw Error();
  const bytes=new Uint8Array(await res.arrayBuffer());
  const secret=await crypto.subtle.importKey('raw',await digest('nhi-clip-v1|'+k),'AES-GCM',false,['decrypt']);
  const mp3=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},secret,bytes.slice(12));
  if(mine!==token)return;
  startClip(row,rate,done,fail,new Blob([mp3],{type:'audio/mpeg'}));
 }catch(e){if(mine===token)(fail||done||(()=>{}))();}
}
function play(text,lang,rate,done,onFailure){
 const row=manifest[lang.slice(0,2)+'|'+text]||normalized[key(text,lang)];if(!row){
  if(!calendar||!window.crypto?.subtle||!['vi','ko'].includes(lang.slice(0,2)))return false;
  stop();fromCalendar(text,lang,rate,done,onFailure,token);return true;
 }
 return startClip(row,rate,done,onFailure);
}
function startClip(row,rate,done,onFailure,blob){
 stop();const mine=token,a=player||(player=new Audio());segment=row;let ended=false;
 function settle(failed){if(ended||mine!==token)return;ended=true;clearTimeout(timer);a.pause();segment=null;finishCurrent=null;if(failed&&onFailure)onFailure();else if(done)done();}
 function finish(){settle(false);}function fail(){settle(true);}finishCurrent=finish;
 a.preload='auto';a.src=blob?(objectURL=URL.createObjectURL(blob)):row.src;a.playbackRate=rate||1;
 // Seek before play where supported; metadata handler verifies the offset.
 const offset=Math.max(0,row.start-.03);
 try{a.currentTime=offset;}catch(e){}
 a.onloadedmetadata=()=>{if(mine!==token||ended)return;if(Math.abs(a.currentTime-offset)>.15){try{a.currentTime=offset;}catch(e){fail();}}};
 a.ontimeupdate=()=>{if(a.currentTime>=row.end+.06)finish();};
 a.onplaying=arm;a.onerror=fail;a.onended=finish;
 // Calling play directly, rather than from loadedmetadata, preserves activation.
 try{const p=a.play();if(p&&p.catch)p.catch(fail);}catch(e){fail();}
 return true;
}
function pause(){clearTimeout(timer);if(player&&segment)player.pause();}
function resume(){if(player&&segment){const mine=token;player.play().catch(()=>{if(mine===token&&finishCurrent)finishCurrent();});}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
function voiceCounts(){const result={vi:{},ko:{},en:{}};for(const [k,row] of Object.entries(manifest)){const lang=k.slice(0,2);if(!result[lang])continue;const v=row.voice||({vi:'HoaiMy',ko:'SunHi',en:'Jenny'})[lang];result[lang][v]=(result[lang][v]||0)+1;}return result;}
window.NHI_AUDIO={play,stop,pause,resume,ready,isReady:()=>manifestReady,voiceCounts,urlFor:(text,lang)=>{const row=manifest[lang.slice(0,2)+'|'+text]||normalized[key(text,lang)];return row?.src||'';},count:()=>{const result={ko:0,vi:0,en:0};for(const k of Object.keys(manifest)){if(k.slice(0,2)in result)result[k.slice(0,2)]++;}return result;}};
})();
