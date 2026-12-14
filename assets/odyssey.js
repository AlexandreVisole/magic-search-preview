let magicView='home',magicCurrent=null;
function viewMagic(v){if(innerWidth<=700&&$('sidebarToggle'))setMagicSidebar(true);magicView=v;document.querySelectorAll('.sidebar nav button').forEach((b,i)=>{if(['home','discover','library','history','favorites'][i]===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('discoveryControls').hidden=v!=='discover';const local=['library','history','favorites'].includes(v);$('list').hidden=local;$('sendSpotifyQueue').hidden=local;$('queueStatus').hidden=local;$('localMagic').hidden=!local;$('queueTitle').textContent=({library:'Biblioteca de descobertas',history:'Histórico de reprodução',favorites:'Favoritos'})[v]||'Fila de descobertas';if(local)renderLocalMagic();}
function randomMagic(){viewMagic('discover');const genres=['ambient','jazz','heavy metal','soul','indie rock','electronic'];run('descobrir '+genres[Math.floor(Math.random()*genres.length)]);}
function magicKey(t){return chave(t.artists[0].name,t.name);}
function compactMagic(t){return {name:t.name,artists:t.artists.map(a=>({name:a.name})),...(t.id?{id:t.id}:{}),...(t.uri?{uri:t.uri}:{}),...(t.meta?{meta:{...t.meta}}:{}),...(t.album?{album:{name:t.album.name,images:(t.album.images||[]).map(i=>({url:i.url,width:i.width,height:i.height}))}}:{})};}
function saveMagicBatch(k,tracks){let a=get(k,[]);for(const t of tracks){if(!t?.artists?.[0])continue;const key=magicKey(t);a=[compactMagic(t),...a.filter(x=>magicKey(x)!==key)].slice(0,500);}put(k,a);}
function saveMagic(k,t){if(t?.artists?.[0])saveMagicBatch(k,[t]);}
function favoriteMagic(){if(!magicCurrent?.artists?.[0])return say('Nenhuma faixa selecionada.');saveMagic('odyssey.favorites',magicCurrent);say('Salva nos favoritos locais.');if(magicView==='favorites')renderLocalMagic();}
function renderLocalMagic(){const k='odyssey.'+magicView;const items=get(k,[]);$('localMagic').replaceChildren();if(!items.length){$('localMagic').textContent='Nenhuma música registrada ainda.';return;}for(const t of items){const row=document.createElement('article'),name=document.createElement('span'),b=document.createElement('button');name.textContent=t.name+' — '+t.artists[0].name;b.textContent='Abrir Spotify';b.onclick=()=>openSpotify(t);const img=document.createElement('img');img.alt='';MagicArtwork.image(img,t,500,true);row.append(img,name,b);if(magicView==='favorites'){const del=document.createElement('button');del.textContent='Remover';del.onclick=()=>{put(k,get(k,[]).filter(x=>magicKey(x)!==magicKey(t)));renderLocalMagic();};row.append(del);} $('localMagic').append(row);}}
const oldAgora=agora;agora=function(t,play){oldAgora(t,play);magicCurrent=t;$('miniName').textContent=t.name;$('miniArtist').textContent=(t.artists||[]).map(x=>x.name).join(', ');const cover=t.album?.images?.[0]?.url;$('miniCover').hidden=!cover;if(MagicArtwork.urls(t).length){$('miniCover').hidden=false;MagicArtwork.image($('miniCover'),t,250);}$('sourceMagic').textContent=previewMode?'Prévia Deezer':'Spotify';if(play&&t.artists?.[0])saveMagic('odyssey.history',t);};
const oldRender=renderDiscovery;renderDiscovery=function(){oldRender();if(fila.length)saveMagicBatch('odyssey.library',fila);if(['library','history','favorites'].includes(magicView))renderLocalMagic();};
$('seekMagic').oninput=e=>{if(previewMode&&Number.isFinite(previewAudio.duration))previewAudio.currentTime=previewAudio.duration*Number(e.target.value)/100;};$('volumeMagic').oninput=e=>{previewAudio.volume=Number(e.target.value);};setInterval(()=>{const valid=previewMode&&Number.isFinite(previewAudio.duration)&&previewAudio.duration>0;$('seekMagic').disabled=!valid;$('volumeMagic').disabled=!previewMode;if(valid)$('seekMagic').value=100*previewAudio.currentTime/previewAudio.duration;},500);
viewMagic('home');
let queueSending=false;const queueSent=new WeakSet();
async function sendSpotifyQueue(){
 if(queueSending||busy||playingDiscovery)return;
 if(!fila.length)return say('Faça uma descoberta primeiro.');
 if(!get('tok'))return say('Conecte ao Spotify primeiro.');
 const batch=fila.slice(),button=$('sendSpotifyQueue'),status=$('queueStatus');let added=0,missing=0,skipped=0;
 queueSending=true;button.disabled=true;
 try{
 for(let i=0;i<batch.length;i++){
 const t=batch[i];if(queueSent.has(t)){skipped++;continue;}
 status.textContent='Enviando '+(i+1)+' de '+batch.length+' · '+added+' adicionadas';
 const m=await matchSpotify(t);
 if(!m?.uri){missing++;continue;}
 await api('/me/player/queue?'+new URLSearchParams({uri:m.uri}),'POST');queueSent.add(t);added++;
 }
 status.textContent=added+' adicionadas · '+missing+' não localizadas · '+skipped+' já enviadas nesta fila.';
 }catch(e){status.textContent=added+' adicionadas antes da interrupção. '+e.message+' Clique novamente para retomar as restantes.';}
 finally{queueSending=false;button.disabled=false;}
}

function setMagicSidebar(collapsed){document.body.classList.toggle('menu-collapsed',collapsed);const b=$('sidebarToggle');b.setAttribute('aria-expanded',String(!collapsed));b.title=collapsed?'Expandir menu':'Recolher menu';b.textContent=collapsed?'☰ Abrir menu':'☰ Recolher';}
function toggleMagicSidebar(){const collapsed=!document.body.classList.contains('menu-collapsed');setMagicSidebar(collapsed);if(innerWidth>700)try{localStorage.setItem('magic.sidebar.collapsed',String(collapsed));}catch{}}
let sidebarPref=null;try{sidebarPref=localStorage.getItem('magic.sidebar.collapsed');}catch{}setMagicSidebar(innerWidth<=700||sidebarPref==='true');
document.addEventListener('click',e=>{if(innerWidth<=700&&!document.body.classList.contains('menu-collapsed')&&!$('magicSidebar').contains(e.target)&&!$('sidebarToggle').contains(e.target))setMagicSidebar(true);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&innerWidth<=700)setMagicSidebar(true);});
matchMedia('(max-width:700px)').addEventListener('change',e=>setMagicSidebar(e.matches||sidebarPref==='true'));
$('cid').addEventListener('input',()=>{$('connectSpotify').disabled=!$('cid').value.trim();});$('connectSpotify').disabled=!$('cid').value.trim();
