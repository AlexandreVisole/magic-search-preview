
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
async function api(path,method='GET',body){
  let t=get('tok');if(!t)throw Error('Conecte ao Spotify em Configuração.');
  if(Date.now()>t.exp){await token({grant_type:'refresh_token',refresh_token:t.r});t=get('tok')}
  const r=await fetch('https://api.spotify.com/v1'+path,{method,headers:{Authorization:'Bearer '+t.a,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  const txt=await r.text();
  if(!r.ok)throw Error(r.status===404&&path.includes('player')?'Abra o Spotify e toque algo por um instante.':'Spotify respondeu '+r.status+' em '+path);
  try{return JSON.parse(txt)}catch{return null}
}
function dz(path,p={}){return new Promise((ok,no)=>{
  const cb='dz'+Math.random().toString(36).slice(2),s=document.createElement('script');
  const fim=()=>{clearTimeout(t);delete window[cb];s.remove()};
  const t=setTimeout(()=>{fim();no(Error('Deezer não respondeu.'))},10000);
  window[cb]=j=>{fim();j.error?no(Error('Deezer: '+(j.error.message||'erro'))):ok(j)};
  s.onerror=()=>{fim();no(Error('Deezer indisponível.'))};
  s.src='https://api.deezer.com'+path+'?'+new URLSearchParams({...p,output:'jsonp',callback:cb});document.head.append(s);
})}
async function faixas(id){
  let out=[],off=0,j;
  do{j=await api(`/playlists/${id}/items?limit=50&offset=${off}`);
    out.push(...j.items.map(x=>x.item||x.track).filter(x=>x&&x.artists));off+=50}while(j.next);
  return out;
}
const mix=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);

async function descobrir(estilo){
  say('Procurando músicas...');
  const minhas=await faixas($('pl').value);
  const rec=await api('/me/player/recently-played?limit=50'),top=await api('/me/top/tracks?limit=50');
  const bloq=new Set([...minhas,...rec.items.map(x=>x.track),...top.items].map(x=>chave(x.artists[0].name,x.name)));
  let cand=[];
  if(estilo){
    const pls=await dz('/search/playlist',{q:estilo,limit:10});
    for(const p of mix(pls.data).slice(0,3)){
      const j=await dz(`/playlist/${p.id}/tracks`,{limit:100});
      cand.push(...j.data.map(x=>[x.artist.name,x.title]));
    }
  }else{
    for(const a of mix([...new Set(minhas.map(x=>x.artists[0].name))]).slice(0,6)){
      const s=await dz('/search/artist',{q:a,limit:1});if(!s.data[0])continue;
      const r=await dz(`/artist/${s.data[0].id}/related`,{limit:10});
      const b=mix(r.data)[0];if(!b)continue;
      const j=await dz(`/artist/${b.id}/top`,{limit:8});
      cand.push(...j.data.map(x=>[b.name,x.title]));
    }
  }
  fila=[];const vistos=Object.create(null), selecionadas=new Set();
  for(const [a,m] of mix(cand)){
    if(fila.length>=15)break;
    const k=chave(a,m);if(bloq.has(k)||ouvidas.has(k)||rejeitadas.has(k)||selecionadas.has(k)||(vistos[norm(a)]|0)>=2)continue;
    const j=await api('/search?'+new URLSearchParams({type:'track',limit:5,q:`${m} ${a}`}));
    const t=j.tracks.items.find(t=>chave(t.artists[0].name,t.name)===k);
    if(t){fila.push(t);selecionadas.add(k);vistos[norm(a)]=(vistos[norm(a)]|0)+1}
  }
  if(!fila.length)return say('Nada novo encontrado. Tente outro estilo, em inglês (ex.: reggaeton).');
  $('list').replaceChildren(...fila.map(t=>{const li=document.createElement('li');li.dataset.id=t.id;
    const im=document.createElement('img');im.alt='';im.src=t.album?.images?.at(-1)?.url||'';
    const n=document.createElement('b');n.textContent=t.name;const r=document.createElement('small');r.textContent=t.artists[0].name;
    const d=document.createElement('div');d.append(n,r);li.append(im,d);return li}));
  await api('/me/player/play','PUT',{uris:fila.map(t=>t.uri)});
  say(fila.length+' músicas novas tocando.');
}
async function atual(){
  const j=await api('/me/player/currently-playing');
  if(!j?.item)throw Error('Nada tocando agora.');return j.item;
}
async function run(c){
  c=(c||$('cmd').value).trim();const l=c.toLowerCase();
  try{
    if(l.startsWith('descobrir '))await descobrir(c.slice(10));
    else if(l==='parecido')await descobrir();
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
    else say('Comando não reconhecido.');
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
setInterval(async()=>{if(!get('tok'))return;try{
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
