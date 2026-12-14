function agora(t,play){
  const im=t.album?.images?.[0]?.url||'';
  MagicArtwork.image($('capa'),t,1000);$('capa').hidden=!MagicArtwork.urls(t).length;$('nome').textContent=t.name;
  $('art').textContent=t.artists.map(x=>x.name).join(', ');$('alb').textContent=t.album?.name||'';
  $('rotulo').style.backgroundImage='none';
  $('disc').classList.toggle('spin',!!play);$('arm').classList.toggle('on',!!play);document.body.classList.toggle('play',!!play);
}
for(let i=0;i<48;i++){const e=document.createElement('span');e.style.setProperty('--h',(20+Math.random()*80)+'%');e.style.animationDelay=(-Math.random()*1.1)+'s';$('eq').append(e)}
