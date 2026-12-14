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

