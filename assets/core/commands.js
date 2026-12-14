async function atual(){
  const j=await api('/me/player/currently-playing');
  if(!j?.item)throw Error('Nada tocando agora.');return j.item;
}
async function run(c){
  if(busy||playingDiscovery||previewStarting)return;
  c=(c||$('cmd').value).trim();const l=c.toLowerCase();
  try{
    if(l==='parecido')await descobrir(null,{depth:$('depth').value});
    else if(l.startsWith('adicionar')){
      if(addingTrack)return;if(!get('tok'))return say('Conecte ao Spotify primeiro.');
      const nome=c.replace(/^adicionar(?: em| na)?/i,'').trim();
      const p=nome?playlistMatch(nome,lists):lists.find(p=>p.id===$('pl').value);
      if(!p)return say('Playlist não encontrada ou nome ambíguo. Escolha pelo seletor.');
      addingTrack=true;const button=$('addCurrent');button.disabled=true;button.textContent='Adicionando…';say('Adicionando a '+p.name+'…');
      try{const item=previewMode?fila[activeIndex]:await atual();if(!item)return say('Selecione uma faixa.');const match=previewMode?await matchSpotify(item):item;if(!match?.uri)return say('Faixa não localizada no Spotify.');if((await playlistTracksCached(p.id)).some(x=>x.uri===match.uri))return say('Já está em '+p.name+'.');await api('/playlists/'+p.id+'/items','POST',{uris:[match.uri]});await invalidatePlaylist(p.id);say(item.name+' adicionada em '+p.name+'.');}finally{addingTrack=false;updatePlaylistLabel();}

    }
    else if(l==='próxima'||l==='proxima'){if(previewMode){if(activeIndex+1<fila.length)await previewCandidate(activeIndex+1);else say('Fim da fila. Inicie nova rodada.');}else if(activeIndex>=0&&activeIndex+1<fila.length)await playCandidate(activeIndex+1);else await api('/me/player/next','POST');}
    else if(l==='não gostei'||l==='nao gostei'){const t=previewMode?fila[activeIndex]:await atual();if(!t)return;rejeitadas.add(chave(t.artists[0].name,t.name));put('magic.rejected.v1',[...rejeitadas]);if(previewMode){if(activeIndex+1<fila.length)await previewCandidate(activeIndex+1);else{stopPreview();say('Fim da fila. Inicie nova rodada.');}}else if(activeIndex>=0&&activeIndex+1<fila.length)await playCandidate(activeIndex+1);else await api('/me/player/next','POST')}
    else if(l==='pausar'){if(previewMode)previewAudio.pause();else await api('/me/player/pause','PUT');}
    else if(l==='continuar'){if(previewMode)await previewAudio.play();else await api('/me/player/play','PUT');}
    else if(c){const p=MagicEngine.parse(c);if(p.depth==='explorer')p.depth=$('depth').value;await descobrir(p.query,p);}
    else say('Digite o que deseja descobrir.');
  }catch(e){say(e.message)}
}
function importar(files){
  (async()=>{for(const f of files)for(const x of JSON.parse(await f.text()))
    if(x.master_metadata_track_name)ouvidas.add(chave(x.master_metadata_album_artist_name,x.master_metadata_track_name));
  put('ouvidas',[...ouvidas]);say(ouvidas.size+' músicas marcadas como já ouvidas.')})().catch(()=>say('Arquivo inválido.'));
}
