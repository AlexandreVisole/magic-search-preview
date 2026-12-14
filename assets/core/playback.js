let activeIndex=-1,playingDiscovery=false,previewMode=false,previewStarting=false,addingTrack=false;
async function matchSpotify(item){const key='match-v2|'+chave(item.artists[0].name,item.name);let m=await cacheRead(key,86400000);if(!m?.uri){const j=await api('/search?'+new URLSearchParams({type:'track',limit:5,q:item.name+' '+item.artists[0].name}));m=j?.tracks?.items?.find(t=>t.artists?.[0]&&chave(t.artists[0].name,t.name)===chave(item.artists[0].name,item.name));if(m?.uri)await cacheWrite(key,{uri:m.uri,id:m.id});}return m;}
function openSpotify(item){window.open('https://open.spotify.com/search/'+encodeURIComponent(item.name+' '+item.artists[0].name),'_blank','noopener,noreferrer');}
function showCandidate(item,playing){agora({...item,album:{name:'Descoberta · prévia Deezer',images:[{url:item.meta?.cover||''}]}},playing);}
async function playCandidate(index){
 if(busy||playingDiscovery||previewStarting||!fila[index])return;
 playingDiscovery=true;const item=fila[index];
 try{say('Localizando '+item.name+' no Spotify...');
 const t=await matchSpotify(item);if(!t?.uri)throw Error('Faixa não localizada no Spotify. Escolha outra.');
 stopPreview();previewMode=false;await api('/me/player/play','PUT',{uris:[t.uri]});item.id=t.id;activeIndex=index;agora(t.name?t:{...item,album:{images:[{url:item.meta?.cover||''}]}},true);renderDiscovery();say('Reproduzindo '+item.name+'.');
 }catch(e){if(item.meta?.preview){await previewCandidate(index);say(e.message+' · Use a prévia ou Abrir Spotify na fila.');}else{say(e.message+' · Use Abrir Spotify na fila.');}}finally{playingDiscovery=false;}
}
const previewAudio=new Audio();
function stopPreview(){previewAudio.pause();previewAudio.removeAttribute('src');previewAudio.load();}
async function previewCandidate(i){const t=fila[i];if(previewStarting||busy)return;if(!t?.meta?.preview)return say('Esta faixa não possui prévia. Use Abrir Spotify.');previewStarting=true;try{if(get('tok')){const state=await api('/me/player/currently-playing');if(state?.is_playing)await api('/me/player/pause','PUT');}stopPreview();previewMode=true;activeIndex=i;showCandidate(t,false);previewAudio.src=t.meta.preview;await previewAudio.play();showCandidate(t,true);renderDiscovery();say('Prévia Deezer: '+t.name);}catch(e){say('Prévia não iniciada: '+e.message+' · Abra no Spotify ou desconecte para ouvir prévias.');}finally{previewStarting=false;}}

for(const event of ['pause','ended','play'])previewAudio.addEventListener(event,()=>{if(previewMode&&fila[activeIndex])showCandidate(fila[activeIndex],!previewAudio.paused&&!previewAudio.ended);});
function renderDiscovery(){
 $('list').replaceChildren(...fila.map((t,i)=>{const li=document.createElement('li');li.dataset.id=t.id||'';const d=document.createElement('div');const n=document.createElement('b');n.textContent=t.name;const a=document.createElement('small');a.textContent=t.artists[0].name;d.append(n,a);const b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 5 11 7-11 7z"/></svg>';b.setAttribute('aria-label','Ouvir '+t.name);b.onclick=()=>playCandidate(i);if(MagicArtwork.urls(t).length){const im=document.createElement('img');MagicArtwork.image(im,t,250,true);im.alt='';li.append(im);}li.classList.toggle('on',i===activeIndex);li.append(d,b);const fav=document.createElement('button');fav.textContent='♡';fav.setAttribute('aria-label','Favoritar '+t.name);fav.onclick=()=>{saveMagic('odyssey.favorites',t);say('Salva nos favoritos locais.');};li.append(fav);const menu=document.createElement('details');menu.className='trackMenu';const summary=document.createElement('summary');summary.textContent='⋯';summary.setAttribute('aria-label','Mais ações');const actions=document.createElement('div');menu.append(summary,actions);li.append(menu);const link=document.createElement('button');link.textContent='Abrir Spotify';link.onclick=()=>openSpotify(t);actions.append(link);if(t.meta?.preview){const q=document.createElement('button');q.textContent='Prévia';q.onclick=()=>previewCandidate(i);actions.append(q);}return li;}));
}

