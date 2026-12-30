(() => {
  const trigger=document.getElementById('portalTrigger');
  const stage=trigger.closest('.portal-stage');
  const ambient=document.getElementById('portalAmbient');
  const dialog=document.getElementById('flightDialog');
  const intro=dialog.querySelector('.portal-intro');
  const video=document.getElementById('portalIntroVideo');
  const canvas=document.getElementById('vineScene');
  const layer=document.getElementById('flightCanvas');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer,frame=0,start=null,last=0,shown=0,session=0,timer=0;
  let skyStart=null;
  let opening=false,transitioning=false,inView=false,prepared=false;
  ambient.muted=true;
  video.muted=false;

  window.limitArarasFlight=value=>{
    if(!dialog.open || reduce.matches || value<60)return value;
    if(skyStart===null)skyStart=performance.now();
    const available=60+Math.min(1,(performance.now()-skyStart)/15000)*24;
    return Math.min(value,available<84?available:100);
  };
  function revealFrame(element,reveal,isCurrent=()=>true){
    if('requestVideoFrameCallback' in element){
      element.requestVideoFrameCallback(()=>{
        if(isCurrent())reveal();
      });
      return;
    }
    // Older browsers reveal only after playback has started with decoded data.
    const ready=()=>{
      if(element.readyState<2||element.paused)return;
      element.removeEventListener('playing',ready);
      element.removeEventListener('loadeddata',ready);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(isCurrent())reveal();}));
    };
    element.addEventListener('playing',ready);
    element.addEventListener('loadeddata',ready);
    ready();
  }
  revealFrame(ambient,()=>stage.setAttribute('data-cover-ready',''));
  function playAmbient(){
    if(inView&&!dialog.open&&!document.hidden&&!reduce.matches)ambient.play().catch(()=>{});
    else ambient.pause();
  }
  function prepare(){
    if(prepared)return;
    prepared=true;
    const poster=dialog.querySelector('.portal-opening-poster');
    poster.decode?.().catch(()=>{});
    video.preload='auto';
    video.load();
    const highResolution=video.dataset.highResolution;
    const saveData=navigator.connection?.saveData;
    if(highResolution&&!saveData&&innerWidth*devicePixelRatio>=1400&&matchMedia('(pointer:fine)').matches&&navigator.mediaCapabilities){
      navigator.mediaCapabilities.decodingInfo({
        type:'file',
        video:{contentType:'video/mp4; codecs="avc1.640034"',width:3840,height:2160,bitrate:62000000,framerate:60}
      }).then(capability=>{
        if(capability.supported&&capability.smooth&&!dialog.open){
          video.dataset.quality='4k';
          const sharpPoster='assets/portal-opening-poster-4k.jpg';
          video.poster=sharpPoster;poster.src=sharpPoster;
          video.src=highResolution;video.load();
        }
      }).catch(()=>{});
    }
    const init=()=>{
      try{renderer=window.createVineFlight?.(canvas);canvas.hidden=!renderer;
        window.prepareArarasFacade?.();}
      catch(error){console.warn('Araras: cena indisponível',error);}
    };
    if('requestIdleCallback' in window)requestIdleCallback(init,{timeout:1000});
    else setTimeout(init,60);
  }
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    stage.toggleAttribute('data-in-view',inView);
    playAmbient();
    if(inView)prepare();
  },{rootMargin:'180px'}).observe(stage);
  trigger.addEventListener('pointerenter',prepare,{once:true});
  trigger.addEventListener('focus',prepare,{once:true});

  function draw(now){
    frame=-1;
    if(!dialog.open||start===null||document.hidden){frame=0;return;}
    const dt=last?Math.min((now-last)/1000,.045):0;
    last=now;
    const elapsed=(now-start)/1000;
    // The open-sky leg has a minimum cinematic duration before approach.
    if(!reduce.matches&&flight<100){
      const speed=elapsed<2.5?5.8:flight>=88?.85:1.0; // percurso: túnel, céu, descida, floresta e chegada (~105 s)
      setFlight(Math.min(100,flight+dt*speed));
    }
    shown=reduce.matches?flight:shown+(flight-shown)*(1-Math.exp(-7*dt));
    renderer?.(shown,elapsed,reduce.matches);
    window.updateArarasApproach?.(shown,elapsed);
    frame=reduce.matches?0:requestAnimationFrame(draw);
  }
  function resumeDraw(){
    if(!frame&&start!==null&&dialog.open&&!document.hidden){last=0;frame=requestAnimationFrame(draw);}
  }
  // ---------- Araras World: o voo vira jogo dentro da experiência ----------
  let game=null;
  const coarse=matchMedia('(pointer: coarse)');
  function fitGame(){if(!game)return;const portrait=coarse.matches&&innerHeight>innerWidth;
    game.style.cssText=portrait?'position:fixed;left:50%;top:50%;width:100vh;height:100vw;width:100dvh;height:100dvw;transform:translate(-50%,-50%) rotate(90deg);border:0;z-index:4;opacity:'+game.style.opacity
      :'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:4;touch-action:none;opacity:'+game.style.opacity;}
  function loadGame(){if(game)return;game=document.createElement('iframe');game.title='Araras World';game.allow='fullscreen; autoplay';game.src='assets/jogo/?embed=1&v=7';
    game.style.opacity='0';game.style.pointerEvents='none';layer.appendChild(game);fitGame();}
  function landscape(){if(!coarse.matches)return;const el=document.documentElement;
    (el.requestFullscreen?el.requestFullscreen({navigationUI:'hide'}):Promise.reject()).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});}
  addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.araras==='exit'&&dialog.open)dialog.close();});
  addEventListener('resize',fitGame);screen.orientation?.addEventListener?.('change',fitGame);
  // no jogo, a página não pode dar zoom com dois toques ou pinça (no celular isso travava tudo)
  const vp=document.querySelector('meta[name=viewport]'),vp0=vp?vp.content:'';let noZoom=false;
  const block=e=>{if(noZoom)e.preventDefault();};let lastTap=0;
  for(const ev of ['gesturestart','gesturechange','dblclick'])document.addEventListener(ev,block,{passive:false});
  document.addEventListener('touchend',e=>{const n=performance.now();if(noZoom&&n-lastTap<320)e.preventDefault();lastTap=n;},{passive:false});
  document.addEventListener('touchmove',e=>{if(noZoom&&e.touches.length>1)e.preventDefault();},{passive:false});
  function lockZoom(on){noZoom=on;if(vp)vp.content=on?'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no':vp0;document.documentElement.style.touchAction=on?'none':'';document.documentElement.style.webkitUserSelect=document.documentElement.style.userSelect=on?'none':'';}
  function showGame(){lockZoom(true);if(!game)loadGame();dialog.classList.add('game-on');game.style.transition='opacity 1.2s';game.style.opacity='1';game.style.pointerEvents='auto';fitGame();const go=()=>{try{game.contentWindow.postMessage({araras:'start'},location.origin);}catch(e){}};go();game.addEventListener('load',go,{once:true});setTimeout(()=>game?.focus(),300);}
  function endGame(){lockZoom(false);if(game){game.remove();game=null;}dialog.classList.remove('game-on');
    if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});screen.orientation?.unlock?.();}
  function handoff(){
    if(transitioning||!dialog.open)return;
    transitioning=true;
    showGame();
    layer.inert=false;intro.classList.add('dissolving');
    timer=setTimeout(()=>{if(!dialog.open)return;video.pause();intro.hidden=true;opening=false;dialog.classList.remove('showing-portal');},reduce.matches?0:1250);
    return;
    dialog.dispatchEvent(new Event('flighttakeoff'));
    if(!renderer){
      intro.style.setProperty('--video-zoom','1.06');
      opening=false;
      dialog.classList.remove('showing-portal');
      return;
    }
    start=performance.now();
    skyStart=null;
    shown=0;
    renderer(0,0,reduce.matches);
    resumeDraw();
    layer.inert=false;
    intro.classList.add('dissolving');
    timer=setTimeout(()=>{
      if(!dialog.open)return;
      video.pause();
      intro.hidden=true;
      opening=false;
      dialog.classList.remove('showing-portal');
    },reduce.matches?0:1250);
  }
  trigger.onclick=()=>{
    if(dialog.open)return;
    prepare();landscape();loadGame();
    const token=++session;
    opening=true;transitioning=false;shown=0;start=null;skyStart=null;
    setFlight(0);
    ambient.pause();
    intro.removeAttribute('data-frame-ready');
    video.currentTime=0;
    revealFrame(video,()=>intro.setAttribute('data-frame-ready',''),()=>token===session&&dialog.open);
    intro.hidden=false;
    intro.classList.remove('dissolving');
    intro.style.removeProperty('--video-zoom');
    layer.inert=true;
    dialog.classList.add('showing-portal');
    dialog.showModal();
    dialog.dispatchEvent(new Event('flightstart'));
    document.getElementById('closeFlight').focus({preventScroll:true});
    video.play().catch(()=>{if(token===session)handoff();});
  };
  video.addEventListener('timeupdate',()=>{
    if(opening&&Number.isFinite(video.duration)&&video.currentTime>=video.duration-.65)handoff();
  });
  video.addEventListener('ended',handoff);
  video.addEventListener('error',()=>{if(opening)handoff();});
  layer.addEventListener('flightchange',()=>{
    if(!renderer&&transitioning)intro.style.setProperty('--video-zoom',String(1.06+flight*.004));
    resumeDraw();
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    renderer=null;
    cancelAnimationFrame(frame);frame=0;
    canvas.hidden=true;
    layer.style.background="center / cover url('assets/portal-opening-last.jpg')";
  });
  dialog.addEventListener('wheel',event=>{
    if(opening&&!transitioning){event.preventDefault();event.stopImmediatePropagation();}
  },{capture:true,passive:false});
  dialog.addEventListener('keydown',event=>{
    if(opening)return;
    if(['ArrowDown','PageDown',' '].includes(event.key)){event.preventDefault();setFlight(flight+5);}
    if(['ArrowUp','PageUp'].includes(event.key)){event.preventDefault();setFlight(flight-5);}
  });
  dialog.addEventListener('close',()=>{
    endGame();
    session++;clearTimeout(timer);cancelAnimationFrame(frame);frame=0;start=null;
    opening=false;transitioning=false;
    video.pause();intro.hidden=true;dialog.classList.remove('showing-portal');
    playAmbient();
  });
  new ResizeObserver(()=>{if(start!==null)renderer?.(shown,(performance.now()-start)/1000,reduce.matches);}).observe(layer);
  document.addEventListener('visibilitychange',()=>{
    playAmbient();
    if(document.hidden){cancelAnimationFrame(frame);frame=0;video.pause();}
    else if(dialog.open){
      if(opening&&!transitioning)video.play().catch(handoff);
      resumeDraw();
    }
  });
  reduce.addEventListener('change',playAmbient);
})();

