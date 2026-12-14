const discoveryMemory=new Set(get('discoveryMemory.v1',[]));
function rememberDiscoveries(keys){for(const k of keys){discoveryMemory.delete(k);discoveryMemory.add(k);}while(discoveryMemory.size>10000)discoveryMemory.delete(discoveryMemory.values().next().value);put('discoveryMemory.v1',[...discoveryMemory]);}
let session=null,busy=false,cancelled=false,started=0,timer=null;
function sessionUI(){
 $('roundInfo').textContent=session?session.label+' · '+session.options.depth+' · Rodada '+session.round+' · '+session.seen.size+' descobertas únicas':'Nenhuma exploração iniciada.';
 $('nextRound').disabled=busy||!session;
 $('resetRound').disabled=busy||!session;
 $('cancelSearch').disabled=!busy;
 $('searchSend').disabled=busy;
 $('pl').disabled=busy; $('depth').disabled=busy;
}
function progress(value,label,count=0){
 $('loading').hidden=false;$('progressBar').value=value;$('progressText').textContent=label+' · '+value+'%';$('foundCount').textContent=count+' encontradas';
}
function check(){if(cancelled)throw Error('Pesquisa cancelada.');}
function cancelSearch(){cancelled=true;$('cancelSearch').disabled=true;$('progressText').textContent='Cancelando após a consulta atual...';}
function resetRound(){if(busy)return;session=null;$('loading').hidden=true;sessionUI();say('Exploração reiniciada. Faça uma nova pesquisa.');}
async function nextRound(){if(!busy&&session)await descobrir(session.query,session.options,true);}
async function descobrir(estilo, options={depth:'explorer'},continuing=false){
 if(busy||playingDiscovery||previewStarting||queueSending)return;
 if(!continuing){if(!estilo&&!options.artist&&!$('pl').value)return say('Escolha uma playlist para buscar semelhantes.');session={query:estilo,options:{...options},playlist:$('pl').value,label:options.artist?'Parecidas com '+options.artist:(estilo||'Parecidas com a playlist')+(options.purpose==='sleep'?' · Sono':options.purpose==='relax'?' · Relaxamento':''),seen:new Set(),round:0};}
 const current=session;busy=true;cancelled=false;started=Date.now();sessionUI();
 $('elapsed').textContent='0 s';timer=setInterval(()=>$('elapsed').textContent=Math.floor((Date.now()-started)/1000)+' s',1000);
 try{
 progress(5,'Interpretando pesquisa');say('Procurando músicas...');
 progress(12,'Analisando histórico');
 const deezer=async(...args)=>{check();const result=await dz(...args);check();return result;};
 let minhas=[],rec=[],top=[],partial=false;
 if(!current.blocked){
  for(const [key,load,assign] of (get('tok')?[
   ['playlist:'+current.playlist,()=>current.playlist?faixas(current.playlist):Promise.resolve([]),v=>minhas=v],
   ['recent',()=>api('/me/player/recently-played?limit=50'),v=>rec=v.items.map(x=>x.track)],
   ['top',()=>api('/me/top/tracks?limit=50'),v=>top=v.items]]:[])){
   check();try{await assign(await cachedRead(key,load));}catch(e){partial=true;const old=accountKey?await cacheRead(accountKey+'|'+key,86400000):null;if(old)assign(old);}
  }
  current.blocked=new Set([...minhas,...rec,...top].filter(x=>x?.artists?.[0]).map(x=>chave(x.artists[0].name,x.name)));current.minhas=minhas;current.partial=partial;
 }
 const blocked=k=>current.seen.has(k)||current.blocked.has(k)||ouvidas.has(k)||rejeitadas.has(k)||discoveryMemory.has(k);
 progress(30,'Buscando novas músicas');
 if(!current.pool||!current.pool.some(([a,m])=>!blocked(chave(a,m)))){
  if(!estilo&&!options.artist&&!current.minhas.length)throw Error('Playlist indisponível para busca semelhante. Tente um gênero ou artista.');
  const cand=options.artist?await MagicDeezer.related([options.artist],deezer,mix):estilo?await MagicDeezer.genre(estilo,deezer,mix,options):await MagicDeezer.related(mix([...new Set(current.minhas.map(x=>x.artists[0].name))]).slice(0,6),deezer,mix);
  current.pool=MagicEngine.rank(cand,options.depth);
 }
 progress(55,'Filtrando músicas conhecidas');
 check();const selected=MagicEngine.select(current.pool,blocked,chave,norm);const found=selected.map(([a,m,rank,meta])=>({name:m,artists:[{name:a}],meta}));const selecionadas=new Set(selected.map(([a,m])=>chave(a,m)));
 if(!found.length){current.pool=null;progress(100,'Nenhuma novidade nesta rodada');say('Nenhuma novidade com evidência suficiente no conjunto atual. Tente nova rodada ou outro gênero. A fila anterior foi mantida.');return;}
 progress(97,'Preparando fila',found.length);
 stopPreview();previewMode=false;fila=found;activeIndex=-1;for(const k of selecionadas)current.seen.add(k);current.round++;rememberDiscoveries(selecionadas);renderDiscovery();
 progress(100,'Descoberta concluída',found.length);say(found.length+' descobertas'+(found.length<15?' (sem completar com resultados de baixa confiança)':'')+'. Use Prévia para ouvir sem Spotify, ou Adicionar à fila para enviar uma faixa ao Spotify.'+(current.partial?' Histórico ou playlist indisponível: exclusões podem estar incompletas.':'')+(options.context||options.mood?' Contexto interpretado por metadados; intensidade, vocais e frequência sonora não verificados.':'')+(options.unsupported?.length?' Filtros ainda não disponíveis: '+options.unsupported.join(', ')+'.':''));
 }catch(e){$('progressText').textContent=cancelled?'Pesquisa cancelada.':'Pesquisa interrompida: '+e.message;say(cancelled?'Pesquisa cancelada.':e.message);}
 finally{clearInterval(timer);busy=false;sessionUI();}
}
