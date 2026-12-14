
const $=id=>document.getElementById(id),URI=location.origin+location.pathname.replace(/index\.html$/,'');
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('magic.preview.'+k))??d}catch{return d}};
const put=(k,v)=>{try{localStorage.setItem('magic.preview.'+k,JSON.stringify(v))}catch{say('Sem espaço para salvar no navegador.')}};
const say=t=>$('msg').textContent=t;
const fullNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const norm=s=>fullNorm(s).replace(/(?<=\S)\s+(?:\(|\[|-\s).*$/,'').trim();
function playlistMatch(name,items){const matches=items.filter(p=>fullNorm(p.name)===fullNorm(name));return matches.length===1?matches[0]:null;}
function updatePlaylistLabel(){const p=lists.find(p=>p.id===$('pl').value);$('addCurrent').textContent=p?'Adicionar a '+p.name:'Escolher playlist';$('addCurrent').disabled=addingTrack;}
function restorePlaylist(){const id=get('playlist:'+accountKey,'');if(lists.some(p=>p.id===id))$('pl').value=id;updatePlaylistLabel();}

const chave=(a,m)=>norm(a)+'|'+norm(m);
const ouvidas=new Set(get('ouvidas',[]));
const rejeitadas=new Set(get('magic.rejected.v1',[]));
const marcar=k=>{ouvidas.add(k);put('ouvidas',[...ouvidas])};
let lists=[],fila=[];
for(const id of ['cid']){$(id).value=get(id,'');$(id).onchange=e=>put(id,e.target.value.trim())}
$('cmd').onkeydown=e=>{if(e.key==='Enter')run()};

async function login(){
 const cid=$('cid').value.trim();if(!cid)return say('Informe o Client ID do Spotify.');put('cid',cid);
  const v=[...crypto.getRandomValues(new Uint8Array(48))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));
  const c=btoa(String.fromCharCode(...new Uint8Array(h))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
  put('verifier',v);
  location='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:get('cid',''),response_type:'code',redirect_uri:URI,code_challenge_method:'S256',code_challenge:c,
  scope:'playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private user-modify-playback-state user-read-playback-state user-read-recently-played user-top-read'});
}
async function token(p){
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:get('cid',''),...p})});
  const j=await r.json();
  if(!r.ok)throw Error('Falha no login. Conecte de novo.');
  put('tok',{a:j.access_token,r:j.refresh_token||p.refresh_token,exp:Date.now()+(j.expires_in-60)*1000});
}
let spotifyUntil=Number(get('spotifyUntil',0))||0;
const searchCache=new Map();
const dbReady=new Promise(resolve=>{try{const r=indexedDB.open('magic-preview-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('entries');r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);r.onblocked=()=>resolve(null);}catch{resolve(null);}});
async function cacheRead(key,ttl){try{const db=await dbReady;if(!db)return null;return await new Promise(resolve=>{const r=db.transaction('entries').objectStore('entries').get(key);r.onsuccess=()=>resolve(r.result&&Date.now()-r.result.time<ttl?r.result.value:null);r.onerror=()=>resolve(null);});}catch{return null;}}
async function cacheWrite(key,value){try{const db=await dbReady;if(db)db.transaction('entries','readwrite').objectStore('entries').put({time:Date.now(),value},key);}catch{}}
let accountKey=get('accountKey','');
async function cachedRead(key,load,ttl=300000){const k=accountKey+'|'+key;const cached=accountKey?await cacheRead(k,ttl):null;if(cached!==null)return cached;const value=await load();if(accountKey)await cacheWrite(k,value);return value;}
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
 $('list').replaceChildren(...fila.map((t,i)=>{const li=document.createElement('li');li.dataset.id=t.id||'';const d=document.createElement('div');const n=document.createElement('b');n.textContent=t.name;const a=document.createElement('small');a.textContent=t.artists[0].name;d.append(n,a);const b=document.createElement('button');b.textContent='▶';b.setAttribute('aria-label','Ouvir '+t.name);b.onclick=()=>playCandidate(i);if(MagicArtwork.urls(t).length){const im=document.createElement('img');MagicArtwork.image(im,t,250,true);im.alt='';li.append(im);}li.classList.toggle('on',i===activeIndex);li.append(d,b);const link=document.createElement('button');link.textContent='Abrir Spotify';link.onclick=()=>openSpotify(t);li.append(link);if(t.meta?.preview){const q=document.createElement('button');q.textContent='Prévia';q.onclick=()=>previewCandidate(i);li.append(q);}return li;}));
}

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function rateError(){return Error('Spotify limitou as consultas. Aguarde '+Math.max(1,Math.ceil((spotifyUntil-Date.now())/1000))+' s antes de tentar novamente.');}
const apiEvents=[];let apiTail=Promise.resolve(),lastRequest=0;
function recordApi(path,status,detail=''){apiEvents.push({time:Date.now(),path:path.split('?')[0].replace(/\/playlists\/[^/]+/,'/playlists/:id'),status,detail});if(apiEvents.length>200)apiEvents.shift();showMonitor();}
function showMonitor(){const el=$('apiMonitor');if(!el)return;const recent=apiEvents.filter(x=>Date.now()-x.time<60000);el.textContent='Spotify: '+recent.filter(x=>typeof x.status==='number').length+' respostas/min · '+recent.filter(x=>x.status==='cache').length+' cache · '+(Date.now()<spotifyUntil?'limitado por '+Math.ceil((spotifyUntil-Date.now())/1000)+' s':'sem bloqueio local')+'\n'+apiEvents.slice(-8).reverse().map(x=>new Date(x.time).toLocaleTimeString()+' '+x.path+' '+x.status+' '+x.detail).join('\n');}
function api(...args){const job=apiTail.then(()=>apiRaw(...args));apiTail=job.catch(()=>{});return job;}
setInterval(showMonitor,1000);
async function apiRaw(path,method='GET',body){
  if(Date.now()<spotifyUntil)throw rateError();
  const cached=method==='GET'&&path.startsWith('/search?')&&searchCache.get(path);
  if(cached){recordApi(path,'cache');return cached;}
  await sleep(Math.max(0,1000-(Date.now()-lastRequest)));
  if(Date.now()<spotifyUntil)throw rateError();
  let t=get('tok');if(!t)throw Error('Conecte ao Spotify em Configuração.');
  if(Date.now()>t.exp){await token({grant_type:'refresh_token',refresh_token:t.r});t=get('tok')}
  lastRequest=Date.now();
  const r=await fetch('https://api.spotify.com/v1'+path,{method,headers:{Authorization:'Bearer '+t.a,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  recordApi(path,r.status,r.status===429?'Retry-After: '+(r.headers.get('Retry-After')||'não exposto'):'');
  if(r.status===429){
    const raw=r.headers.get('Retry-After'), seconds=raw===null?NaN:Number(raw);
    spotifyUntil=Date.now()+1000*(Number.isFinite(seconds)&&seconds>=0?Math.max(1,seconds):60);
    put('spotifyUntil',spotifyUntil);throw rateError();
  }
  const txt=await r.text();
  if(!r.ok)throw Error(r.status===404&&path.includes('player')?'Abra o Spotify e toque algo por um instante.':'Spotify respondeu '+r.status+' em '+path);
  try{const result=JSON.parse(txt);if(method==='GET'&&path.startsWith('/search?')){if(searchCache.size>=1000)searchCache.delete(searchCache.keys().next().value);searchCache.set(path,result);}return result}catch{return null}
}
function dz(path,p={}){return new Promise((ok,no)=>{
  const cb='dz'+Math.random().toString(36).slice(2),s=document.createElement('script');
  const fim=()=>{clearTimeout(t);delete window[cb];s.remove()};
  const t=setTimeout(()=>{fim();no(Error('Deezer não respondeu.'))},10000);
  window[cb]=j=>{fim();j.error?no(Error('Deezer: '+(j.error.message||'erro'))):ok(j)};
  s.onerror=()=>{fim();no(Error('Deezer indisponível.'))};
  s.src='https://api.deezer.com'+path+'?'+new URLSearchParams({...p,output:'jsonp',callback:cb});document.head.append(s);
})}
async function faixas(id,request=api){
  let out=[],off=0,j;
  do{j=await request(`/playlists/${id}/items?limit=50&offset=${off}`);
    out.push(...j.items.map(x=>x.item||x.track).filter(x=>x&&x.artists));off+=50}while(j.next);
  return out;
}
const mix=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);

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
 if(busy||playingDiscovery||previewStarting)return;
 if(!continuing){if(!estilo&&!options.artist&&!$('pl').value)return say('Escolha uma playlist para buscar semelhantes.');session={query:estilo,options:{...options},playlist:$('pl').value,label:options.artist?'Parecidas com '+options.artist:estilo||'Parecidas com a playlist',seen:new Set(),round:0};}
 const current=session;busy=true;cancelled=false;started=Date.now();sessionUI();
 $('elapsed').textContent='0 s';timer=setInterval(()=>$('elapsed').textContent=Math.floor((Date.now()-started)/1000)+' s',1000);
 try{
 progress(5,'Interpretando pesquisa');say('Procurando músicas...');
 progress(12,'Analisando histórico');
 const deezer=async(...args)=>{check();const result=await dz(...args);check();return result;};
 let minhas=[],rec=[],top=[],partial=false;
 if(!current.blocked){
  for(const [key,load,assign] of [
   ['playlist:'+current.playlist,()=>current.playlist?faixas(current.playlist):Promise.resolve([]),v=>minhas=v],
   ['recent',()=>api('/me/player/recently-played?limit=50'),v=>rec=v.items.map(x=>x.track)],
   ['top',()=>api('/me/top/tracks?limit=50'),v=>top=v.items]]){
   check();try{await assign(await cachedRead(key,load));}catch(e){partial=true;const old=accountKey?await cacheRead(accountKey+'|'+key,86400000):null;if(old)assign(old);}
  }
  current.blocked=new Set([...minhas,...rec,...top].filter(x=>x?.artists?.[0]).map(x=>chave(x.artists[0].name,x.name)));current.minhas=minhas;current.partial=partial;
 }
 progress(30,'Buscando novas músicas');
 if(!current.pool||!current.pool.some(([a,m])=>!current.seen.has(chave(a,m))&&!current.blocked.has(chave(a,m))&&!ouvidas.has(chave(a,m))&&!rejeitadas.has(chave(a,m)))){
  if(!estilo&&!options.artist&&!current.minhas.length)throw Error('Playlist indisponível para busca semelhante. Tente um gênero ou artista.');
  const cand=options.artist?await MagicDeezer.related([options.artist],deezer,mix):estilo?await MagicDeezer.genre(estilo,deezer,mix):await MagicDeezer.related(mix([...new Set(current.minhas.map(x=>x.artists[0].name))]).slice(0,6),deezer,mix);
  current.pool=MagicEngine.rank(cand,options.depth);
 }
 progress(55,'Filtrando músicas conhecidas');
 const found=[],vistos=Object.create(null),selecionadas=new Set();
 for(const [a,m,rank,meta] of current.pool){
 check();if(found.length>=15)break;
 const k=chave(a,m);if(current.blocked.has(k)||ouvidas.has(k)||rejeitadas.has(k)||current.seen.has(k)||selecionadas.has(k)||(vistos[norm(a)]|0)>=2)continue;
 found.push({name:m,artists:[{name:a}],meta});selecionadas.add(k);vistos[norm(a)]=(vistos[norm(a)]|0)+1;
 }
 if(!found.length){current.pool=null;progress(100,'Nenhuma novidade nesta rodada');say('Nenhuma novidade no conjunto atual. Tente nova rodada.');return;}
 progress(97,'Preparando fila',found.length);
 stopPreview();previewMode=false;fila=found;activeIndex=-1;for(const k of selecionadas)current.seen.add(k);current.round++;renderDiscovery();
 progress(100,'Descoberta concluída',found.length);say(found.length+' descobertas. Use Prévia para ouvir sem Spotify, ou Abrir Spotify para reprodução manual.'+(current.partial?' Histórico ou playlist indisponível: exclusões podem estar incompletas.':'')+(options.unsupported?.length?' Filtros ainda não disponíveis: '+options.unsupported.join(', ')+'.':''));
 }catch(e){$('progressText').textContent=cancelled?'Pesquisa cancelada.':'Pesquisa interrompida: '+e.message;say(cancelled?'Pesquisa cancelada.':e.message);}
 finally{clearInterval(timer);busy=false;sessionUI();}
}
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
      try{const item=previewMode?fila[activeIndex]:await atual();if(!item)return say('Selecione uma faixa.');const match=previewMode?await matchSpotify(item):item;if(!match?.uri)return say('Faixa não localizada no Spotify.');if((await faixas(p.id)).some(x=>x.uri===match.uri))return say('Já está em '+p.name+'.');await api('/playlists/'+p.id+'/items','POST',{uris:[match.uri]});say(item.name+' adicionada em '+p.name+'.');}finally{addingTrack=false;updatePlaylistLabel();}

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
function agora(t,play){
  const im=t.album?.images?.[0]?.url||'';
  MagicArtwork.image($('capa'),t,1000);$('capa').hidden=!MagicArtwork.urls(t).length;$('nome').textContent=t.name;
  $('art').textContent=t.artists.map(x=>x.name).join(', ');$('alb').textContent=t.album?.name||'';
  const label=$('rotulo');const urls=MagicArtwork.urls(t,500);const key=urls.join('|');if(label.dataset.artwork!==key){label.dataset.artwork=key;label.style.backgroundImage='none';let i=0;const probe=new Image();probe.onload=()=>{if(label.dataset.artwork===key)label.style.backgroundImage='url('+JSON.stringify(probe.src)+')';};probe.onerror=()=>{if(++i<urls.length)probe.src=urls[i];};if(urls.length)probe.src=urls[0];}
  $('disc').classList.toggle('spin',!!play);$('arm').classList.toggle('on',!!play);document.body.classList.toggle('play',!!play);
}
for(let i=0;i<48;i++){const e=document.createElement('span');e.style.setProperty('--h',(20+Math.random()*80)+'%');e.style.animationDelay=(-Math.random()*1.1)+'s';$('eq').append(e)}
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
