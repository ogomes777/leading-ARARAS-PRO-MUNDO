(() => {
  'use strict';
  const gallery = document.querySelector('.passage-stage');
  if (!gallery) return;

  const manifest = JSON.parse(gallery.querySelector('.passage-photos').textContent);
  if (!Array.isArray(manifest) || manifest.length === 0) return;
  const photos = manifest.map(photo => typeof photo === 'string' ? { src: photo } : photo);
  // iPhones before iOS 16 and some in-app browsers cannot decode AVIF: fall back to WebP copies.
  let avif = true;
  const toWebp = src => src && src.replace(/\.avif$/, '.webp');
  const photoSrc = src => avif ? src : toWebp(src);
  window.ararasPhotoSrc = photoSrc;
  const probe = new Image();
  probe.onload = () => { avif = probe.width > 0; if (!avif) refreshSources(); };
  probe.onerror = () => { avif = false; refreshSources(); };
  probe.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';
  function refreshSources() {
    document.querySelectorAll('img[src$=".avif"]').forEach(img => { img.src = toWebp(img.getAttribute('src')); });
  }

  const scene = gallery.querySelector('.passage-scene');
  const perspective = gallery.querySelector('.passage-perspective');
  const world = gallery.querySelector('.passage-world');
  const header = document.querySelector('#experience > header');
  const exit = gallery.querySelector('.opening-continue');
  const viewer = gallery.querySelector('.passage-viewer');
  const viewerFrame = viewer.querySelector('.passage-viewer-frame');
  const viewerImage = viewerFrame.querySelector('img');
  const purchase = viewer.querySelector('.passage-purchase');
  const viewerDim = viewer.querySelector('.passage-viewer-dim');
  const search = gallery.querySelector('.passage-search');
  const searchToggle = document.getElementById('photoSearchToggle');
  const quote = gallery.querySelector('.passage-quote');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (number, size) => ((number % size) + size) % size;
  const panels = new WeakMap();

  let rings = [];
  let lens = 1;
  let spacing = 1;
  let nearest = 1;
  let travel = 0;
  let target = 0;
  let frame = 0;
  let lastTime = 0;
  let visible = false;
  let resumeAt = 0;
  let resumeTimer = 0;
  let keyboardFocus = false;
  let sceneWidth = 0;
  let sceneHeight = 0;
  let drag = null;
  let skipClick = false;
  let tabPanel = null;
  let opened = null;
  let locating = null;

  function build() {
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height || (width === sceneWidth && height === sceneHeight)) return;
    sceneWidth = width;
    sceneHeight = height;

    const compact = width < 620;
    const previousSpacing = spacing;
    lens = width * (compact ? .82 : .72);
    nearest = width * .15;
    spacing = width * (compact ? .33 : .28);
    travel *= spacing / previousSpacing;
    target *= spacing / previousSpacing;
    perspective.style.perspective = lens + 'px';

    const halfWidth = width * (compact ? .34 : .29);
    const halfHeight = height * .34;
    const poses = [];
    for (const side of [-1, 1]) {
      for (const y of compact ? [0] : [-halfHeight * .49, halfHeight * .49]) {
        poses.push({
          kind: 'wall', x: side * halfWidth, y,
          width: spacing * .92, height: halfHeight * (compact ? 1.19 : .81),
          angleSide: -side, rotation: `rotateY(${-side * 90}deg)`
        });
      }
      for (const x of [-halfWidth * .45, halfWidth * .45]) {
        poses.push({
          kind: side > 0 ? 'floor' : 'ceiling', x, y: side * halfHeight,
          width: halfWidth * .84, height: spacing * .9,
          angleSide: side, rotation: `rotateX(${side * 90}deg)`
        });
      }
    }

    const fragment = document.createDocumentFragment();
    rings = Array.from({ length: compact ? 8 : 10 }, () => {
      const element = document.createElement('div');
      element.className = 'passage-ring';
      const ring = { element, tiles: [], index: null, z: 0 };
      const tiles = poses.map(pose => {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.tabIndex = -1;
        tile.setAttribute('aria-haspopup', 'dialog');
        tile.className = 'passage-panel ' + pose.kind;
        tile.style.width = pose.width + 'px';
        tile.style.height = pose.height + 'px';
        tile.style.transform = `translate3d(calc(-50% + ${pose.x}px),calc(-50% + ${pose.y}px),0) ${pose.rotation}`;

        const image = document.createElement('img');
        image.alt = '';
        image.draggable = false;
        image.decoding = 'async';
        image.addEventListener('error', () => {
          const src = image.getAttribute('src');
          if (src && src.endsWith('.avif')) { avif = false; image.src = toWebp(src); }
        });
        tile.append(image);
        element.append(tile);
        const panel = { tile, image, pose, ring, photo: null };
        panels.set(tile, panel);
        return panel;
      });
      ring.tiles = tiles;
      fragment.append(element);
      return ring;
    });
    world.replaceChildren(fragment);
    draw();
  }

  function draw() {
    const first = Math.floor(travel / spacing);
    const phase = travel - first * spacing;
    for (let slot = 0; slot < rings.length; slot++) {
      const index = first + slot;
      const ring = rings[wrap(index, rings.length)];
      const depth = nearest + (slot + 1) * spacing - phase;
      ring.z = lens - depth;
      ring.element.style.transform = `translateZ(${ring.z.toFixed(2)}px)`;
      // Planes must never reach the camera: WebKit (iPhone) drops or smears them.
      const edge = depth - spacing * .47;
      const fade = Math.max(0, Math.min(1, (edge - 6) / (spacing * .35)));
      for (const panel of ring.tiles) {
        const value = fade.toFixed(3);
        if (panel.tile.style.opacity !== value) panel.tile.style.opacity = value;
        panel.tile.style.visibility = fade > 0 ? '' : 'hidden';
      }
      if (ring.index === index) continue;

      // Reuse the ring that just left the camera instead of adding panels.
      ring.index = index;
      ring.tiles.forEach((panel, tile) => {
        const photoIndex = wrap(-index + tile * 3 + Math.floor(tile / 2), photos.length);
        const photo = photos[photoIndex];
        panel.photo = photo;
        const source = photoSrc(photo.src);
        if (panel.image.getAttribute('src') !== source) panel.image.src = source;
        panel.tile.setAttribute('aria-label', photo.alt || 'Abrir foto ' + (photoIndex + 1) + ' do Araras');
      });
    }
    const focusRing = rings[wrap(first + 2, rings.length)];
    const nextTabPanel = focusRing?.tiles.find(panel => panel.pose.kind === 'wall' && panel.pose.x > 0)?.tile;
    if (nextTabPanel && nextTabPanel !== tabPanel) {
      const moveFocus = tabPanel === document.activeElement;
      if (tabPanel) tabPanel.tabIndex = -1;
      tabPanel = nextTabPanel;
      tabPanel.tabIndex = 0;
      if (moveFocus) tabPanel.focus({ preventScroll: true });
    }
  }

  function canDrive() {
    return !reduceMotion.matches && !drag && !keyboardFocus && !search?.open && !locating;
  }

  function tick(time) {
    frame = 0;
    if (!visible || document.hidden || opened) return;
    const elapsed = lastTime ? Math.min(40, time - lastTime) : 16;
    lastTime = time;
    const driving = canDrive() && time >= resumeAt;
    if (driving) target += spacing * elapsed / 6800;

    const before = travel;
    travel += (target - travel) * (1 - Math.exp(-elapsed / 80));
    if (!driving && Math.abs(target - travel) < .3) travel = target;
    rebase();
    if (travel !== before) draw();
    if(locating && travel===target) finishLocate();

    if (driving || travel !== target) {
      wake();
    } else {
      lastTime = 0;
      if (canDrive() && time < resumeAt) {
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(wake, resumeAt - time);
      }
    }
  }

  function wake() {
    if (visible && !document.hidden && !opened && !frame) frame = requestAnimationFrame(tick);
  }

  function rebase() {
    if (!locating && Math.abs(target) > spacing * photos.length * 1000) {
      // Shifting by a shared period preserves both the photos and the geometry.
      const cycle = spacing * photos.length * rings.length;
      const shift = Math.trunc(target / cycle) * cycle;
      travel -= shift;
      target -= shift;
    }
  }

  function move(distance) {
    locating=null;
    resumeAt = performance.now() + 1000;
    clearTimeout(resumeTimer);
    target += distance;
    rebase();
    if (reduceMotion.matches) {
      travel = target;
      draw();
    } else {
      wake();
    }
  }

  gallery.addEventListener('keydown', event => {
    if (opened || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -spacing : spacing);
  });
  scene.addEventListener('focusin', event => {
    keyboardFocus = event.target.matches('.passage-panel:focus-visible');
  });
  scene.addEventListener('focusout', () => {
    keyboardFocus = false;
    wake();
  });

  scene.addEventListener('wheel', event => {
    if (event.ctrlKey || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? sceneHeight : 1;
    const distance = Math.max(-240, Math.min(240, delta * unit));
    move(reduceMotion.matches ? Math.sign(distance) * spacing : distance * 1.2);
  }, { passive: false });

  scene.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    skipClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: event.clientX, claimed: false, pointer: event.pointerType };
  });
  scene.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || reduceMotion.matches) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!drag.claimed) {
      if (Math.hypot(dx, dy) < 9) return;
      if (drag.pointer === 'touch' && Math.abs(dy) > Math.abs(dx)) return;
      drag.claimed = skipClick = true;
      scene.setPointerCapture(event.pointerId);
    }
    const distance = drag.pointer === 'touch' || Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    move(distance * 1.9);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const distance = drag.start - event.clientX;
    if (reduceMotion.matches && event.type === 'pointerup' && Math.abs(distance) > 35) {
      skipClick = true;
      move(Math.sign(distance) * spacing);
    }
    drag = null;
    wake();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    scene.addEventListener(event, release);
  }
  scene.addEventListener('click', event => {
    const panel = panels.get(event.target.closest('.passage-panel'));
    if (panel && (!skipClick || event.detail === 0)) openPhoto(panel);
    skipClick = false;
  });

  function panelCorners(panel) {
    const bounds = scene.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height * .46;
    const { pose, ring } = panel;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sideX, sideY]) => {
      const x = sideX * pose.width / 2;
      const y = sideY * pose.height / 2;
      const wall = pose.kind === 'wall';
      const depth = ring.z + (wall ? -x : y) * pose.angleSide;
      const scale = lens / Math.max(1, lens - depth);
      return {
        x: centerX + (pose.x + (wall ? 0 : x)) * scale,
        y: centerY + (pose.y + (wall ? y : 0)) * scale
      };
    });
  }

  function flipMatrix(panel, box) {
    const [a, b, c, d] = panelCorners(panel).map(point => ({
      x: point.x - box.left, y: point.y - box.top
    }));
    const dx1 = b.x - c.x, dx2 = d.x - c.x;
    const dy1 = b.y - c.y, dy2 = d.y - c.y;
    const dx3 = a.x - b.x + c.x - d.x;
    const dy3 = a.y - b.y + c.y - d.y;
    const denominator = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(denominator) < 1) return 'scale(.85)';

    // Map the four projected corners of the panel to the flat viewer.
    const g = (dx3 * dy2 - dx2 * dy3) / denominator;
    const h = (dx1 * dy3 - dx3 * dy1) / denominator;
    return 'matrix3d(' + [
      (b.x - a.x + g * b.x) / box.width, (b.y - a.y + g * b.y) / box.width, 0, g / box.width,
      (d.x - a.x + h * d.x) / box.height, (d.y - a.y + h * d.y) / box.height, 0, h / box.height,
      0, 0, 1, 0, a.x, a.y, 0, 1
    ].join(',') + ')';
  }

  function placeViewer() {
    if (!opened) return;
    const { image } = opened.panel;
    const ratio = (image.naturalWidth || 4) / (image.naturalHeight || 3);
    const width = Math.min(1200, viewer.clientWidth * .92, viewer.clientHeight * .84 * ratio);
    const height = width / ratio;
    const left = (viewer.clientWidth - width) / 2;
    const top = (viewer.clientHeight - height) / 2;
    Object.assign(viewerFrame.style, { width: width + 'px', height: height + 'px', left: left + 'px', top: top + 'px' });
    opened.box = { width, height, left, top };
  }

  function openPhoto(panel) {
    if (opened || !panel.photo || !panel.image.naturalWidth || document.querySelector('dialog[open]')) return;
    cancelAnimationFrame(frame);
    clearTimeout(resumeTimer);
    frame = 0;
    lastTime = 0;
    target = travel;
    opened = { panel, box: null, animation: null, closing: false };
    const state = opened;
    viewerImage.src = photoSrc(panel.photo.src);
    viewerImage.alt = panel.photo.alt || 'Foto do Araras';
    const offer = purchase?.querySelector('a');
    if (offer) {
      let url;
      try { url = new URL(panel.photo.purchaseUrl); } catch {}
      offer.hidden = url?.protocol !== 'https:';
      if (offer.hidden) offer.removeAttribute('href');
      else offer.href = url.href;
      purchase.querySelector('span').hidden = !offer.hidden;
      viewer.querySelector('.passage-watermark').textContent = offer.hidden ? 'Araras · Prévia' : 'Masson · Fotografia';
    }
    viewer.showModal();
    placeViewer();
    panel.tile.setAttribute('aria-expanded', 'true');
    scheduleQuote();
    if (!reduceMotion.matches) {
      state.animation = viewerFrame.animate(
        [{ transform: flipMatrix(panel, state.box) }, { transform: 'none' }],
        { duration: 470, easing: 'cubic-bezier(.21,.75,.24,1)', fill: 'both' }
      );
      viewerDim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 330, fill: 'both' });
    }
    if (panel.photo.full) {
      const detailedPhoto = new Image();
      detailedPhoto.src = photoSrc(panel.photo.full);
      detailedPhoto.decode().then(() => {
        if (opened === state && !state.closing) viewerImage.src = detailedPhoto.src;
      }).catch(() => {});
    }
  }

  function finishLocate() {
    if(!locating)return;
    const {index,tile}=locating;
    const panel=rings[wrap(index,rings.length)]?.tiles[tile];
    locating=null;
    if(!panel)return;
    panel.tile.focus({preventScroll:true});
    const photo=panel.photo;
    const open=()=>{if(panel.photo===photo&&panel.tile.isConnected)openPhoto(panel)};
    if(panel.image.naturalWidth)open();
    else panel.image.decode().then(open).catch(()=>{});
  }

  function locatePhoto(photoIndex) {
    gallery.scrollIntoView({block:'start',behavior:'instant'});
    build();
    if(!rings.length)return;
    const tile=rings[0].tiles.findIndex(panel=>panel.pose.kind==='wall'&&panel.pose.x>0);
    const current=Math.round(travel/spacing)+2;
    const sequence=tile*3+Math.floor(tile/2)-photoIndex;
    const index=sequence+Math.round((current-sequence)/photos.length)*photos.length;
    locating={index,tile};
    target=(index-2+.45)*spacing;
    if(reduceMotion.matches||travel===target){travel=target;draw();finishLocate()}
    else wake();
  }

  function closePhoto() {
    if (!opened || opened.closing) return;
    const state = opened;
    const { panel, box } = state;
    state.closing = true;
    const current = getComputedStyle(viewerFrame).transform;
    state.animation?.cancel();
    const finish = () => {
      if (opened !== state) return;
      panel.tile.removeAttribute('aria-expanded');
      viewer.close();
    };
    if (reduceMotion.matches) {
      finish();
      return;
    }
    const connected = panel.tile.isConnected;
    const from = { transform: current, opacity: 1 };
    const to = connected ? { transform: flipMatrix(panel, box), opacity: 1 } : { transform: current, opacity: 0 };
    state.animation = viewerFrame.animate([from, to], { duration: 310, easing: 'cubic-bezier(.34,0,.55,1)', fill: 'both' });
    viewerDim.getAnimations().forEach(animation => animation.cancel());
    viewerDim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 310, fill: 'both' });
    state.animation.onfinish = finish;
    state.animation.oncancel = finish;
  }

  viewer.querySelector('.passage-viewer-close').addEventListener('click', closePhoto);
  viewerDim.addEventListener('click', closePhoto);
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    closePhoto();
  });
  viewer.addEventListener('close', () => {
    if (!opened) return;
    const { panel } = opened;
    opened = null;
    panel.tile.removeAttribute('aria-expanded');
    viewerFrame.getAnimations().forEach(animation => animation.cancel());
    viewerDim.getAnimations().forEach(animation => animation.cancel());
    viewerImage.removeAttribute('src');
    if (panel.tile.isConnected) panel.tile.focus({ preventScroll: true });
    else tabPanel?.focus({ preventScroll: true });
    scheduleQuote();
    wake();
  });

  if(search&&searchToggle){
    const results=search.querySelector('.photo-search-results');
    const query=search.querySelector('input[type="search"]');
    const uploadForm=search.querySelector('form');
    const upload=uploadForm.querySelector('input[type="file"]');
    const submit=uploadForm.querySelector('button');
    const status=search.querySelector('.photo-search-status');
    let request;

    function list(indices,message){
      results.replaceChildren();
      status.textContent=message||(!indices.length?'Nenhuma foto encontrada.':'');
      for(const index of indices){
        const photo=photos[index];
        if(!photo)continue;
        const choice=document.createElement('button');
        choice.type='button';
        const image=document.createElement('img');
        image.src=photoSrc(photo.src);
        image.alt='';
        image.loading='lazy';
        const label=document.createElement('span');
        label.textContent=photo.alt||'Foto '+(index+1);
        choice.append(image,label);
        choice.onclick=()=>{search.close();locatePhoto(index)};
        results.append(choice);
      }
    }

    const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    function listByText(){
      const words=normalize(query.value).trim().split(/\s+/).filter(Boolean);
      const matches=[];
      for(const [index,photo] of photos.entries()){
        const label=normalize([photo.alt,window.ararasTranslate?.(photo.alt),photo.date,photo.code,String(index+1).padStart(2,'0')].join(' '));
        if(words.every(word=>label.includes(word)))matches.push(index);
      }
      list(matches.slice(0,24),matches.length>24?'Digite data ou legenda para refinar a busca.':'');
    }

    search.querySelector('.photo-search-close').onclick=()=>search.close();
    search.addEventListener('close',()=>{request?.abort();uploadForm.reset();wake()});
    searchToggle.onclick=async()=>{
      if(document.querySelector('dialog[open]'))return;
      search.showModal();
      query.value='';
      listByText();
      uploadForm.hidden=true;
      search.querySelector('.photo-search-selfie-info').hidden=true;
      if(document.querySelector('meta[name="araras-mode"]')?.content==='public-preview')return;
      request=new AbortController();
      try{
        const response=await fetch('/__araras_fotos__',{signal:request.signal,cache:'no-store'});
        if(response.ok){
          const {available}=await response.json();
          uploadForm.hidden=!available;
          search.querySelector('.photo-search-selfie-info').hidden=available;
        }
      }catch(error){if(error.name!=='AbortError')search.querySelector('.photo-search-selfie-info').hidden=false}
    };
    query.oninput=listByText;
    uploadForm.onsubmit=async event=>{
      event.preventDefault();
      const file=upload.files[0];
      if(!file)return;
      const signal=request.signal;
      submit.disabled=true;
      status.textContent='Comparando a selfie com o acervo…';
      results.replaceChildren();
      const url=URL.createObjectURL(file);
      try{
        const image=new Image();
        image.src=url;
        await image.decode();
        const scale=Math.min(1,1000/Math.max(image.naturalWidth,image.naturalHeight));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        const payload=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));
        if(!payload)throw new Error('Não foi possível abrir essa imagem.');
        const response=await fetch('/__araras_fotos__',{method:'POST',body:payload,signal});
        const data=await response.json();
        if(!response.ok)throw new Error(data.message);
        list(data.matches,data.matches.length?'Possíveis correspondências. Escolha uma foto para abri-la no túnel.':'A comparação não encontrou correspondências neste acervo.');
      }catch(error){
        if(!signal.aborted)status.textContent=error.message||'Não foi possível comparar a imagem.';
      }finally{
        URL.revokeObjectURL(url);
        submit.disabled=false;
        upload.value='';
      }
    };
  }

  addEventListener('resize', () => {
    if (!opened || opened.closing) return;
    opened.animation?.cancel();
    placeViewer();
  }, { passive: true });

  const messages = {
    pt: [
      'Os melhores momentos são colecionados aqui.',
      'Tem encontro que vira lembrança.',
      'Toda mesa guarda uma boa história.',
      'A saudade sempre acha o caminho de volta.'
    ],
    en: [
      'The best moments are collected here.',
      'Some gatherings become memories.',
      'Every table holds a good story.',
      'The good times always bring us back.'
    ],
    es: [
      'Los mejores momentos se coleccionan aquí.',
      'Hay encuentros que se vuelven recuerdos.',
      'Cada mesa guarda una buena historia.',
      'Los buenos momentos siempre nos traen de vuelta.'
    ]
  };
  let quoteIndex = 0;
  let quoteTimer = 0;
  let quoteAnimation = null;
  function quoteMessages() {
    return messages[document.documentElement.lang.slice(0, 2)] || messages.pt;
  }
  function scheduleQuote() {
    clearTimeout(quoteTimer);
    quoteAnimation?.cancel();
    if (!visible || document.hidden || reduceMotion.matches || opened) return;
    quoteTimer = setTimeout(() => {
      quoteAnimation = quote.animate(
        [{ opacity: 1, transform: 'translate(-50%,-50%)' }, { opacity: 0, transform: 'translate(-50%,-58%)' }],
        { duration: 360, easing: 'ease-in', fill: 'both' }
      );
      quoteAnimation.onfinish = () => {
        quoteAnimation.cancel();
        const lines = quoteMessages();
        quoteIndex = wrap(quoteIndex + 1, lines.length);
        quote.textContent = lines[quoteIndex];
        quoteAnimation = quote.animate(
          [{ opacity: 0, transform: 'translate(-50%,-43%)' }, { opacity: 1, transform: 'translate(-50%,-50%)' }],
          { duration: 430, easing: 'ease-out' }
        );
        quoteAnimation.onfinish = scheduleQuote;
      };
    }, 6000);
  }
  new MutationObserver(() => {
    quote.textContent = quoteMessages()[quoteIndex];
    scheduleQuote();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  reduceMotion.addEventListener('change', () => {
    if (reduceMotion.matches) {
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      frame = 0;
      lastTime = 0;
      travel = target;
      draw();
    } else {
      wake();
    }
    scheduleQuote();
  });

  exit.addEventListener('click', event => {
    const portal = document.getElementById('voo');
    if (!portal) return;
    event.preventDefault();
    portal.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    document.getElementById('portalTrigger')?.focus({ preventScroll: true });
    document.dispatchEvent(new Event('araras:abertura'));
  });

  function sceneVisibility([entry]) {
    visible = entry.isIntersecting && entry.intersectionRatio >= .08;
    scheduleQuote();
    if (!visible) {
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      frame = 0;
      lastTime = 0;
      return;
    }
    if (!reduceMotion.matches) wake();
  }

  let sceneObserver;
  let headerHeight = -1;
  function sizeHeader() {
    if (header.offsetHeight === headerHeight) return;
    headerHeight = header.offsetHeight;
    document.documentElement.style.setProperty('--header-offset', headerHeight + 'px');
    sceneObserver?.disconnect();
    sceneObserver = new IntersectionObserver(sceneVisibility, {
      rootMargin: `-${headerHeight}px 0px 0px`,
      threshold: .08
    });
    sceneObserver.observe(scene);
  }
  sizeHeader();
  build();
  new ResizeObserver(sizeHeader).observe(header);
  new ResizeObserver(build).observe(scene);
  document.addEventListener('visibilitychange', () => {
    lastTime = 0;
    scheduleQuote();
    if (!reduceMotion.matches) wake();
  });
})();
