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
