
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

