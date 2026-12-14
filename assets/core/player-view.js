function agora(t,play){
  const im=t.album?.images?.[0]?.url||'';
  MagicArtwork.image($('capa'),t,1000);$('capa').hidden=!MagicArtwork.urls(t).length;$('nome').textContent=t.name;
  $('art').textContent=t.artists.map(x=>x.name).join(', ');$('alb').textContent=t.album?.name||'';
  $('panelName').textContent=t.name;$('panelArtist').textContent=t.artists.map(x=>x.name).join(', ');const panelCover=$('panelCover');const coverKey=MagicArtwork.urls(t,250)[0]||'';if(panelCover.dataset.coverKey!==coverKey){panelCover.dataset.coverKey=coverKey;MagicArtwork.image(panelCover,t,250);}panelCover.hidden=!coverKey;
  document.body.classList.toggle('play',!!play);updateOrbState();
}
for(let i=0;i<48;i++){const e=document.createElement('span');e.style.setProperty('--h',(20+Math.random()*80)+'%');e.style.animationDelay=(-Math.random()*1.1)+'s';$('eq').append(e)}

function updateOrbState(){const state=busy?'discovering':document.body.classList.contains('play')?'playing':'idle';$('magicOrb').dataset.state=state;$('orbState').textContent=({idle:'Em repouso',playing:'Reproduzindo',discovering:'Descobrindo músicas'})[state];$('orbPlay').textContent=document.body.classList.contains('play')?'Pausar':'Reproduzir';document.body.dataset.orb=state;$('panelOrb').dataset.state=state;$('panelOrbState').textContent=$('orbState').textContent;}
function openMagicOrb(){updateOrbState();if(!$('immersive').open)$('immersive').showModal();}
