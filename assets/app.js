
const $=id=>document.getElementById(id),URI=location.origin+location.pathname.replace(/index\.html$/,'');
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('magic.preview.'+k))??d}catch{return d}};
const put=(k,v)=>{try{localStorage.setItem('magic.preview.'+k,JSON.stringify(v))}catch{say('Sem espaço para salvar no navegador.')}};
const say=t=>$('msg').textContent=t;
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s*(\(|\[| - ).*$/,'').trim();
const chave=(a,m)=>norm(a)+'|'+norm(m);
const ouvidas=new Set(get('ouvidas',[]));
const rejeitadas=new Set(get('magic.rejected.v1',[]));
const marcar=k=>{ouvidas.add(k);put('ouvidas',[...ouvidas])};
let lists=[],fila=[];
for(const id of ['cid']){$(id).value=get(id,'');$(id).onchange=e=>put(id,e.target.value.trim())}
$('cmd').onkeydown=e=>{if(e.key==='Enter')run()};

async function login(){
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
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function rateError(){return Error('Spotify limitou as consultas. Aguarde '+Math.max(1,Math.ceil((spotifyUntil-Date.now())/1000))+' s antes de tentar novamente.');}
async function api(path,method='GET',body){
  if(Date.now()<spotifyUntil)throw rateError();
  const cached=method==='GET'&&path.startsWith('/search?')&&searchCache.get(path);
  if(cached)return cached;
  if(method==='GET'&&path.startsWith('/search?'))await sleep(350);
  if(Date.now()<spotifyUntil)throw rateError();
  let t=get('tok');if(!t)throw Error('Conecte ao Spotify em Configuração.');
  if(Date.now()>t.exp){await token({grant_type:'refresh_token',refresh_token:t.r});t=get('tok')}
  const r=await fetch('https://api.spotify.com/v1'+path,{method,headers:{Authorization:'Bearer '+t.a,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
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
 $('nextRound').disabled=busy||!session||!session.round;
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
 if(busy)return;
 if(!continuing){if(!$('pl').value)return say('Escolha uma playlist.');session={query:estilo,options:{...options},playlist:$('pl').value,label:options.artist?'Parecidas com '+options.artist:estilo||'Parecidas com a playlist',seen:new Set(),round:0};}
 const current=session;busy=true;cancelled=false;started=Date.now();sessionUI();
 $('elapsed').textContent='0 s';timer=setInterval(()=>$('elapsed').textContent=Math.floor((Date.now()-started)/1000)+' s',1000);
 try{
 progress(5,'Interpretando pesquisa');say('Procurando músicas...');
 progress(12,'Analisando histórico');
 const request=async(...args)=>{
 check();
 for(let attempt=0;;attempt++){
  try{const result=await api(...args);check();return result;}
  catch(e){if(Date.now()>=spotifyUntil||attempt>=2||spotifyUntil-Date.now()>120000)throw e;
   while(Date.now()<spotifyUntil){check();$('progressText').textContent='Limite do Spotify · retomando em '+Math.ceil((spotifyUntil-Date.now())/1000)+' s';await sleep(Math.min(1000,Math.max(1,spotifyUntil-Date.now())));}
   check();
  }
 }
 };
 const deezer=async(...args)=>{check();const result=await dz(...args);check();return result;};
 const minhas=await faixas(current.playlist,request);
 const rec=await request('/me/player/recently-played?limit=50'),top=await request('/me/top/tracks?limit=50');
 const bloq=new Set([...minhas,...rec.items.map(x=>x.track),...top.items].filter(x=>x?.artists?.[0]).map(x=>chave(x.artists[0].name,x.name)));
 progress(30,'Buscando novas músicas');
 const cand=options.artist?await MagicDeezer.related([options.artist],deezer,mix):estilo?await MagicDeezer.genre(estilo,deezer,mix):await MagicDeezer.related(mix([...new Set(minhas.map(x=>x.artists[0].name))]).slice(0,6),deezer,mix);
 progress(55,'Filtrando músicas conhecidas');
 const pool=MagicEngine.rank(cand,options.depth).filter(([a,m])=>{const k=chave(a,m);return !bloq.has(k)&&!ouvidas.has(k)&&!rejeitadas.has(k)&&!current.seen.has(k);});
 const found=[],vistos=Object.create(null),selecionadas=new Set();let processed=0;
 for(const [a,m] of pool){
 check();if(found.length>=15)break;
 processed++;progress(60+Math.floor(35*processed/Math.max(1,pool.length)),'Localizando no Spotify',found.length);
 const k=chave(a,m);if(selecionadas.has(k)||(vistos[norm(a)]|0)>=2)continue;
 const j=await request('/search?'+new URLSearchParams({type:'track',limit:5,q:m+' '+a}));
 const t=j.tracks.items.find(t=>chave(t.artists[0].name,t.name)===k);
 if(t){found.push(t);selecionadas.add(k);vistos[norm(a)]=(vistos[norm(a)]|0)+1;}
 }
 check();
 if(!found.length){progress(100,'Nenhuma novidade nesta rodada');say('Nenhuma música inédita encontrada nos candidatos desta rodada. Tente novamente ou reinicie a exploração.');return;}
 progress(97,'Preparando fila',found.length);$('cancelSearch').disabled=true;
 await api('/me/player/play','PUT',{uris:found.map(t=>t.uri)});
 fila=found;for(const k of selecionadas)current.seen.add(k);current.round++;
 $('list').replaceChildren(...fila.map(t=>{const li=document.createElement('li');li.dataset.id=t.id;const im=document.createElement('img');im.alt='';im.src=t.album?.images?.at(-1)?.url||'';const n=document.createElement('b');n.textContent=t.name;const r=document.createElement('small');r.textContent=t.artists[0].name;const d=document.createElement('div');d.append(n,r);li.append(im,d);return li;}));
 progress(100,'Descoberta concluída',found.length);say(found.length+' músicas novas tocando. '+(options.unsupported?.length?'Filtros ainda não disponíveis: '+options.unsupported.join(', ')+'.':''));
 }catch(e){$('progressText').textContent=cancelled?'Pesquisa cancelada.':'Pesquisa interrompida: '+e.message;say(cancelled?'Pesquisa cancelada.':e.message);}
 finally{clearInterval(timer);busy=false;sessionUI();}
}
async function atual(){
  const j=await api('/me/player/currently-playing');
  if(!j?.item)throw Error('Nada tocando agora.');return j.item;
}
async function run(c){
  if(busy)return;
  c=(c||$('cmd').value).trim();const l=c.toLowerCase();
  try{
    if(l==='parecido')await descobrir(null,{depth:$('depth').value});
    else if(l.startsWith('adicionar')){
      const nome=norm(c.replace(/^adicionar( em| na)?/i,''));
      const p=nome?lists.find(p=>norm(p.name)===nome):lists.find(p=>p.id===$('pl').value);
      if(!p)return say('Não achei essa playlist. Use o nome exato.');
      const t=await atual();
      if((await faixas(p.id)).some(x=>x.uri===t.uri))return say('Já está em '+p.name+'.');
      await api(`/playlists/${p.id}/items`,'POST',{uris:[t.uri]});say(`${t.name} adicionada em ${p.name}.`);
    }
    else if(l==='próxima'||l==='proxima')await api('/me/player/next','POST');
    else if(l==='não gostei'||l==='nao gostei'){const t=await atual();rejeitadas.add(chave(t.artists[0].name,t.name));put('magic.rejected.v1',[...rejeitadas]);await api('/me/player/next','POST')}
    else if(l==='pausar')await api('/me/player/pause','PUT');
    else if(l==='continuar')await api('/me/player/play','PUT');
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
  $('capa').src=im;$('capa').hidden=!im;$('nome').textContent=t.name;
  $('art').textContent=t.artists.map(x=>x.name).join(', ');$('alb').textContent=t.album?.name||'';
  $('rotulo').style.backgroundImage=im?`url(${im})`:'none';
  $('disc').classList.toggle('spin',!!play);$('arm').classList.toggle('on',!!play);document.body.classList.toggle('play',!!play);
}
for(let i=0;i<48;i++){const e=document.createElement('span');e.style.setProperty('--h',(20+Math.random()*80)+'%');e.style.animationDelay=(-Math.random()*1.1)+'s';$('eq').append(e)}
setInterval(async()=>{if(!get('tok')||busy||Date.now()<spotifyUntil)return;try{
  const j=await api('/me/player/currently-playing');
  if(!j?.item){agora({name:'Nada tocando',artists:[],album:null},false);return}
  const t=j.item,k=chave(t.artists[0].name,t.name);agora(t,j.is_playing);
  if(j.is_playing&&!ouvidas.has(k))marcar(k);
  for(const li of $('list').children)li.className=li.dataset.id===t.id?'on':''}catch{}},5000);
(async()=>{
  try{
    const code=new URLSearchParams(location.search).get('code');
    if(code){await token({grant_type:'authorization_code',code,redirect_uri:URI,code_verifier:get('verifier')});history.replaceState(0,'',URI)}
    if(!get('tok')){$('cfg').open=true;return}
    let off=0,j,me=await api('/me');
    do{j=await api('/me/playlists?limit=50&offset='+off);lists.push(...j.items.filter(p=>p&&(p.owner.id===me.id||p.collaborative)));off+=50}while(j.next);
    $('pl').replaceChildren(...lists.map(p=>new Option(p.name,p.id)));say('Conectado. Escolha uma playlist.');
  }catch(e){say(e.message);$('cfg').open=true}
})();

sessionUI();
