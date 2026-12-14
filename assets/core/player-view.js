function agora(t,play){
  const im=t.album?.images?.[0]?.url||'';
  MagicArtwork.image($('capa'),t,1000);$('capa').hidden=!MagicArtwork.urls(t).length;$('nome').textContent=t.name;
  $('art').textContent=t.artists.map(x=>x.name).join(', ');$('alb').textContent=t.album?.name||'';
  const label=$('rotulo');const urls=MagicArtwork.urls(t,500);const key=urls.join('|');if(label.dataset.artwork!==key){label.dataset.artwork=key;label.style.backgroundImage='none';let i=0;const probe=new Image();probe.onload=()=>{if(label.dataset.artwork===key)label.style.backgroundImage='url('+JSON.stringify(probe.src)+')';};probe.onerror=()=>{if(++i<urls.length)probe.src=urls[i];};if(urls.length)probe.src=urls[0];}
  $('disc').classList.toggle('spin',!!play);$('arm').classList.toggle('on',!!play);document.body.classList.toggle('play',!!play);
}
for(let i=0;i<48;i++){const e=document.createElement('span');e.style.setProperty('--h',(20+Math.random()*80)+'%');e.style.animationDelay=(-Math.random()*1.1)+'s';$('eq').append(e)}
