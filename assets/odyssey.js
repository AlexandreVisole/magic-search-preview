let magicView='home',magicCurrent=null;
function viewMagic(v){if(v==='home')v='discover';magicView=v;const local=['library','history','favorites'].includes(v),settings=v==='settings';document.querySelectorAll('[data-view]').forEach(b=>{if(b.dataset.view===(local?'library':v))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('pageTitle').textContent=local?'Salvas':settings?'Ajustes':'Descobrir';$('discoveryControls').hidden=v!=='discover';$('playlistBox').hidden=settings;$('settingsPage').hidden=!settings;$('savedTabs').hidden=!local;document.querySelector('.queuePanel').hidden=settings;$('list').hidden=local;$('sendSpotifyQueue').hidden=local;$('clearMagicQueue').hidden=local||settings;$('spotifyQueueLink').hidden=local||settings;$('queueStatus').hidden=local;$('localMagic').hidden=!local;$('queueTitle').textContent=({library:'Biblioteca',history:'Histórico',favorites:'Favoritos'})[v]||'Fila de descobertas';if(local)renderLocalMagic();}
function randomMagic(){viewMagic('discover');const genres=['ambient','jazz','heavy metal','soul','indie rock','electronic'];run('descobrir '+genres[Math.floor(Math.random()*genres.length)]);}
function magicKey(t){return chave(t.artists[0].name,t.name);}
function compactMagic(t){return {name:t.name,artists:t.artists.map(a=>({name:a.name})),...(t.id?{id:t.id}:{}),...(t.uri?{uri:t.uri}:{}),...(t.meta?{meta:{...t.meta}}:{}),...(t.album?{album:{name:t.album.name,images:(t.album.images||[]).map(i=>({url:i.url,width:i.width,height:i.height}))}}:{})};}
function saveMagicBatch(k,tracks){let a=get(k,[]);for(const t of tracks){if(!t?.artists?.[0])continue;const key=magicKey(t);a=[compactMagic(t),...a.filter(x=>magicKey(x)!==key)].slice(0,500);}put(k,a);}
function saveMagic(k,t){if(t?.artists?.[0])saveMagicBatch(k,[t]);}
function favoriteMagic(){if(!magicCurrent?.artists?.[0])return say('Nenhuma faixa selecionada.');saveMagic('odyssey.favorites',magicCurrent);say('Salva nos favoritos locais.');if(magicView==='favorites')renderLocalMagic();}
function renderLocalMagic(){const k='odyssey.'+magicView;const items=get(k,[]);$('localMagic').replaceChildren();if(!items.length){$('localMagic').textContent='Nenhuma música registrada ainda.';return;}for(const t of items){const row=document.createElement('article'),name=document.createElement('span'),b=document.createElement('button');name.textContent=t.name+' — '+t.artists[0].name;b.textContent='Abrir Spotify';b.onclick=()=>openSpotify(t);const img=document.createElement('img');img.alt='';MagicArtwork.image(img,t,500,true);row.append(img,name,b);if(magicView==='favorites'){const del=document.createElement('button');del.textContent='Remover';del.onclick=()=>{put(k,get(k,[]).filter(x=>magicKey(x)!==magicKey(t)));renderLocalMagic();};row.append(del);} $('localMagic').append(row);}}
const oldAgora=agora;agora=function(t,play){oldAgora(t,play);$('togglePlay').innerHTML=play?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5v14M15 5v14"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 5 11 7-11 7z"/></svg>';magicCurrent=t;$('miniName').textContent=t.name;$('miniArtist').textContent=(t.artists||[]).map(x=>x.name).join(', ');const cover=t.album?.images?.[0]?.url;$('miniCover').hidden=!cover;if(MagicArtwork.urls(t).length){$('miniCover').hidden=false;MagicArtwork.image($('miniCover'),t,250);}$('sourceMagic').textContent=previewMode?'Prévia Deezer':'Spotify';if(play&&t.artists?.[0])saveMagic('odyssey.history',t);};
const oldRender=renderDiscovery;renderDiscovery=function(){oldRender();$('clearMagicQueue').disabled=!fila.length;if(fila.length)saveMagicBatch('odyssey.library',fila);if(['library','history','favorites'].includes(magicView))renderLocalMagic();};
$('seekMagic').oninput=e=>{if(previewMode&&Number.isFinite(previewAudio.duration))previewAudio.currentTime=previewAudio.duration*Number(e.target.value)/100;};$('volumeMagic').oninput=e=>{previewAudio.volume=Number(e.target.value);};setInterval(()=>{const valid=previewMode&&Number.isFinite(previewAudio.duration)&&previewAudio.duration>0;$('seekMagic').disabled=!valid;$('volumeMagic').disabled=!previewMode;if(valid)$('seekMagic').value=100*previewAudio.currentTime/previewAudio.duration;},500);
viewMagic('home');
let queueSending=false;const queueSent=new WeakSet();
async function enqueueMagicTrack(t){
 if(queueSent.has(t))return 'skipped';
 const m=await matchSpotify(t);
 if(!m?.uri)return 'missing';
 await api('/me/player/queue?uri='+encodeURIComponent(m.uri),'POST');
 queueSent.add(t);return 'added';
}
async function addSingleSpotifyQueue(t){
 if(queueSending||busy||playingDiscovery||previewStarting)return say('Aguarde a operação atual.');
 if(!get('tok'))return say('Conecte ao Spotify primeiro.');
 const button=$('sendSpotifyQueue'),status=$('queueStatus');
 queueSending=true;button.disabled=true;
 try{status.textContent='Adicionando '+t.name+' à fila do Spotify…';
 const result=await enqueueMagicTrack(t);
 status.textContent=result==='added'?t.name+' adicionada à fila do Spotify.':result==='skipped'?t.name+' já foi enviada nesta rodada.':t.name+' não localizada no Spotify.';
 }catch(e){status.textContent='Não foi possível adicionar '+t.name+': '+e.message;}
 finally{queueSending=false;button.disabled=false;}
}
async function sendSpotifyQueue(){
 if(queueSending||busy||playingDiscovery||previewStarting)return;
 if(!fila.length)return say('Faça uma descoberta primeiro.');
 if(!get('tok'))return say('Conecte ao Spotify primeiro.');
 const batch=fila.slice(),button=$('sendSpotifyQueue'),status=$('queueStatus');let added=0,missing=0,skipped=0;
 queueSending=true;button.disabled=true;
 try{
 for(let i=0;i<batch.length;i++){
 const t=batch[i];if(queueSent.has(t)){skipped++;continue;}
 status.textContent='Enviando '+(i+1)+' de '+batch.length+' · '+added+' adicionadas';
 const result=await enqueueMagicTrack(t);if(result==='missing')missing++;else if(result==='skipped')skipped++;else added++;
 }
 status.textContent=added+' adicionadas · '+missing+' não localizadas · '+skipped+' já enviadas nesta fila.';
 }catch(e){status.textContent=added+' adicionadas antes da interrupção. '+e.message+' Clique novamente para retomar as restantes.';}
 finally{queueSending=false;button.disabled=false;}
}

function toggleMagicSidebar(){document.body.classList.toggle('menu-collapsed');}
$('cid').addEventListener('input',()=>{$('connectSpotify').disabled=!$('cid').value.trim();});$('connectSpotify').disabled=!$('cid').value.trim();
function toggleMagicPlay(){return run(document.body.classList.contains('play')?'pausar':'continuar');}

function updateDepthSwitch(){document.querySelectorAll('[data-depth]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.depth===$('depth').value));b.disabled=$('depth').disabled;});}
document.querySelectorAll('[data-depth]').forEach(b=>b.onclick=()=>{$('depth').value=b.dataset.depth;updateDepthSwitch();});updateDepthSwitch();
const originalSessionUI=sessionUI;sessionUI=function(){originalSessionUI();updateDepthSwitch();updateExpandedPlayer();};
function previousMagic(){if(previewMode){if(activeIndex>0)return previewCandidate(activeIndex-1);return say('Início da fila.');}if(activeIndex>0)return playCandidate(activeIndex-1);if(get('tok'))return api('/me/player/previous','POST').catch(e=>say(e.message));say('Nenhuma faixa anterior.');}
$('connectHint').hidden=!!get('tok');
document.addEventListener('click',e=>{document.querySelectorAll('.trackMenu[open]').forEach(m=>{if(!m.contains(e.target))m.open=false;});});

function openTrackActions(t,i){const dialog=$('trackActions'),box=$('trackActionButtons');$('trackActionTitle').textContent=t.name+' — '+t.artists[0].name;box.replaceChildren();const action=(label,fn)=>{const button=document.createElement('button');button.textContent=label;button.onclick=()=>{dialog.close();fn();};box.append(button);};if(t.meta?.preview)action('Ouvir prévia',()=>previewCandidate(i));action(queueSent.has(t)?'Já adicionada à fila':'Adicionar à fila',()=>addSingleSpotifyQueue(t));if(!dialog.open)dialog.showModal();}
updateExpandedPlayer();


function clearMagicQueue(){if(busy||queueSending||playingDiscovery||previewStarting||addingTrack)return say('Aguarde a operação atual.');if(!fila.length)return;const wasPreview=previewMode;previewMode=false;activeIndex=-1;if(wasPreview){stopPreview();document.body.classList.remove('play');updateExpandedPlayer();$('togglePlay').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 5 11 7-11 7z"/></svg>';}fila=[];renderDiscovery();$('queueStatus').textContent='';say('Fila de descobertas limpa. Músicas já enviadas ao Spotify permanecem lá.');}
