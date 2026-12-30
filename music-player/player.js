'use strict';
(async()=>{
 const $=id=>document.getElementById(id), audio=$('audio'), list=$('tracks'), tabs=$('groups'), q=$('query');
 const key='gameMusicPlayer.filter'; let all=[], filter='', active=null, queue=[], shuffle=false, repeat=true;
 const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 const normalize=s=>String(s).normalize('NFKC').toLowerCase().trim();
 const visible=()=>all.filter(t=>(!filter||t.game===filter)&&normalize(t.title).includes(normalize(q.value)));
 function renderGroups(){tabs.replaceChildren();for(const g of ['',...new Set(all.map(t=>t.game))]){
  const b=document.createElement('button');b.type='button';b.dataset.game=g;b.setAttribute('aria-pressed',String(g===filter));
  b.textContent=(g||'すべて')+' ('+all.filter(t=>!g||t.game===g).length+')';
  b.addEventListener('click',()=>{filter=g;try{localStorage.setItem(key,g)}catch{}renderGroups();render()});tabs.append(b);
 }}
 function render(){
  list.replaceChildren();const v=visible();$('count').textContent=v.length+'曲';
  v.forEach((t,i)=>{const li=document.createElement('li'), b=document.createElement('button'), n=document.createElement('span'), body=document.createElement('span'), name=document.createElement('b'), group=document.createElement('small'), duration=document.createElement('span');
   b.type='button';b.className='track';b.dataset.id=t.id;b.setAttribute('aria-current',String(active?.id===t.id));
   n.className='number';n.textContent=active?.id===t.id?'▶':String(i+1).padStart(2,'0');name.textContent=t.title;group.textContent=t.game;body.append(name,group);duration.className='time';duration.textContent=fmt(t.duration);
   b.append(n,body,duration);b.addEventListener('click',()=>{queue=v.slice();if(active?.id===t.id&&!audio.paused)audio.pause();else if(active?.id===t.id)startPlay();else load(t,true)});li.appendChild(b);list.appendChild(li);
  });
 }
 function mediaSession(){if(!('mediaSession'in navigator))return;try{
   const s=navigator.mediaSession;s.metadata=active&&('MediaMetadata'in window)?new MediaMetadata({title:active.title,artist:active.game,album:'ゲーム音楽室'}):null;
   s.playbackState=audio.paused?'paused':'playing';
   if(Number.isFinite(audio.duration)&&audio.duration>0&&s.setPositionState)s.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate,position:Math.min(audio.currentTime,audio.duration)})
 }catch{}}
 function state(){ $('play').textContent=audio.paused?'▶ 再生':'Ⅱ 一時停止';mediaSession(); }
 async function startPlay(){try{await audio.play();$('err').textContent=''}catch(e){if(e.name!=='AbortError')$('err').textContent='再生できませんでした。もう一度再生を押してください。'}state()}
 function load(t,play){if(!t)return; active=t; audio.src=t.src;audio.preload='metadata';$('nowTitle').textContent=t.title;$('nowGame').textContent=t.game+' · '+fmt(t.duration);$('err').textContent='';render();mediaSession();if(play)startPlay();}
 function step(dir,automatic=false){
  if(!queue.length)queue=visible().length?visible():all;
  if(!queue.length)return;
  const i=active?queue.findIndex(t=>t.id===active.id):-1;
  let j;
  if(shuffle&&queue.length>1&&dir===1){const other=queue.filter(t=>t.id!==active?.id);load(other[Math.floor(Math.random()*other.length)],true);return}
  if(dir<0&&audio.currentTime>3&&active){audio.currentTime=0;return}
  if(i<0)j=dir<0?queue.length-1:0;else j=i+dir;
  if(j<0||j>=queue.length){if(automatic&&!repeat){state();return}j=(j+queue.length)%queue.length}
  load(queue[j],true);
 }
 $('play').addEventListener('click',()=>{if(!active){queue=visible();load(queue[0],true)}else if(audio.paused)startPlay();else audio.pause()});
 $('prev').addEventListener('click',()=>step(-1));$('next').addEventListener('click',()=>step(1));
 $('repeat').addEventListener('click',()=>{repeat=!repeat;$('repeat').setAttribute('aria-pressed',String(repeat));$('repeat').textContent=repeat?'連続':'最後で停止'});
 $('shuffle').addEventListener('click',()=>{shuffle=!shuffle;$('shuffle').setAttribute('aria-pressed',String(shuffle))});
 q.addEventListener('input',render);
 audio.addEventListener('ended',()=>step(1,true)); audio.addEventListener('play',state);audio.addEventListener('pause',state);
 for(const e of ['loadedmetadata','durationchange','seeked','ratechange'])audio.addEventListener(e,mediaSession);
 audio.addEventListener('error',()=>{if(active)$('err').textContent='音源を読み込めませんでした。通信状況を確認して、次の曲または再生を押してください。';state()});
 if('mediaSession'in navigator){const handlers={play:startPlay,pause:()=>audio.pause(),previoustrack:()=>step(-1),nexttrack:()=>step(1),seekbackward:d=>{audio.currentTime=Math.max(0,audio.currentTime-(d.seekOffset||10))},seekforward:d=>{if(Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,audio.currentTime+(d.seekOffset||10))},seekto:d=>{if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,d.seekTime))}};
 for(const [k,h] of Object.entries(handlers))try{navigator.mediaSession.setActionHandler(k,h)}catch{}
 }
 try{const r=await fetch('tracks.json');if(!r.ok)throw Error('HTTP '+r.status);const manifest=await r.json();
 all=manifest.tracks.filter(t=>t.id&&t.game&&t.title&&t.src&&Number.isFinite(t.duration));
 try{const saved=localStorage.getItem(key);if(all.some(t=>t.game===saved))filter=saved}catch{}
 renderGroups();render();for(const id of ['play','prev','next'])$(id).disabled=!all.length;
 }catch(e){$('count').textContent='読み込み失敗';$('loadError').textContent='楽曲リストを読み込めません。再読み込みしてください。'}
})();
