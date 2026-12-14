let syncing=false;
async function syncSpotify(manual=false){
 if(!get('tok')){if(manual)say('Conecte ao Spotify primeiro. A prévia continua.');return;}
 if(busy||playingDiscovery||previewStarting||syncing||document.hidden||(!manual&&previewMode))return;
 if(Date.now()<spotifyUntil){if(manual)say(rateError().message);return;}
 syncing=true;
 try{
 const j=await api('/me/player/currently-playing');
 if(playingDiscovery||previewStarting||(!manual&&previewMode))return;
 if(manual){stopPreview();previewMode=false;activeIndex=-1;}
 if(!j?.item){agora({name:'Nada tocando no Spotify',artists:[],album:null},false);if(manual)say('Abra o Spotify e inicie uma música.');return;}
 const t=j.item;agora({...t,artists:t.artists||[]},j.is_playing);
 if(j.is_playing&&t.artists?.[0]){const k=chave(t.artists[0].name,t.name);if(!ouvidas.has(k))marcar(k);}
 for(const li of $('list').children)li.classList.toggle('on',!!t.id&&li.dataset.id===t.id);
 if(manual)say('Spotify sincronizado.');
 }catch(e){say('Sincronização Spotify: '+e.message);}finally{syncing=false;}
}
setInterval(()=>syncSpotify(),15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSpotify();});
(async()=>{
  try{
    const code=new URLSearchParams(location.search).get('code');
    if(code){await token({grant_type:'authorization_code',code,redirect_uri:URI,code_verifier:get('verifier')});history.replaceState(0,'',URI)}
    if(!get('tok')){$('cfg').open=true;return}
    let off=0,j,me=await api('/me');accountKey=me.id;put('accountKey',accountKey);
    do{j=await api('/me/playlists?limit=50&offset='+off);lists.push(...j.items.filter(p=>p&&(p.owner.id===me.id||p.collaborative)));off+=50}while(j.next);
    $('pl').replaceChildren(...lists.map(p=>new Option(p.name,p.id)));put('playlistOptions',lists);restorePlaylist();say('Conectado. Escolha uma playlist.');await syncSpotify();
  }catch(e){lists=get('playlistOptions',[]);$('pl').replaceChildren(...lists.map(p=>new Option(p.name,p.id)));restorePlaylist();say(e.message+' A descoberta por gênero continua disponível.');$('cfg').open=true}
})();

sessionUI();

$('pl').addEventListener('change',()=>{put('playlist:'+accountKey,$('pl').value);updatePlaylistLabel();});updatePlaylistLabel();
