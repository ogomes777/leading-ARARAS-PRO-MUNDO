const studio = document.querySelector('#arara-360');
const stage = studio.querySelector('.arara-studio-stage');
const canvas = studio.querySelector('.arara-studio-canvas');
const poster = studio.querySelector('.arara-studio-poster');
const status = studio.querySelector('.arara-studio-status');
const motions = studio.querySelector('.arara-studio-motions');
const tools = studio.querySelector('.arara-studio-tools');
const hud = studio.querySelector('.arara-studio-hud');
const toggle = studio.querySelector('.arara-studio-toggle');
const clips = [
  ['aero', 'AERO'],
  ['flap', 'FLAP'],
  ['glide', 'GLIDE'],
  ['bank', 'BANK'],
  ['landing', 'LANDING']
];
const initial = { yaw: .35, pitch: -.19, roll: .13, zoom: 1.05 };
const openingTime = .20;
const pose = { ...initial };
const points = new Map();
let renderer, scene, camera, target, mixer, rest, action;
let frame = 0;
let last = 0;
let visible = false;
let animateSky;

function requestRender() {
  if (visible && renderer && !document.hidden && !frame) frame = requestAnimationFrame(paint);
}

function fitCamera() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (!camera || !width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  requestRender();
}

function paint(now) {
  frame = 0;
  if (action) mixer.update(last ? Math.min(.05, (now - last) / 1000) : 0);
  last = now;
  const distance = target.radius * .82 / (Math.sin(Math.atan(Math.tan(camera.fov * Math.PI / 360) *
    Math.min(1, camera.aspect))) * pose.zoom);
  const horizontal = distance * Math.cos(pose.pitch);
  camera.position.set(
    target.x + horizontal * Math.sin(pose.yaw),
    target.y + distance * Math.sin(pose.pitch),
    target.z + horizontal * Math.cos(pose.yaw)
  );
  camera.lookAt(target.x, target.y, target.z);
  camera.rotateZ(pose.roll);
  renderer.render(scene, camera);
  if (!poster.hidden) {
    poster.hidden = true;
    hud.hidden = false;
    status.textContent = '';
  }
  if (action) requestRender();
}

function chooseMotion(key, library) {
  mixer.stopAllAction();
  action = null;
  last = 0;
  if (key === 'still') {
    rest.reset().play();
    rest.time = Math.min(openingTime, rest.getClip().duration);
    rest.paused = true;
    mixer.update(0);
  } else {
    action = mixer.clipAction(library.get(key));
    action.reset().play();
    mixer.update(0);
  }
  for (const button of motions.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.motion === key));
  }
  requestRender();
}

function showControls(open, restoreFocus = false) {
  tools.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  if (restoreFocus) toggle.focus({ preventScroll: true });
}

function zoom(factor) {
  pose.zoom = Math.max(.72, Math.min(2.6, pose.zoom * factor));
  requestRender();
}

async function loadViewer() {
  let stagedRenderer;
  status.textContent = 'Carregando a arara em 3D…';
  try {
    const [THREE, { GLTFLoader }] = await Promise.all([
      import('three'),
      import('./assets/vendor/three170/examples/jsm/loaders/GLTFLoader.js')
    ]);
    stagedRenderer = new THREE.WebGLRenderer({
      canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power'
    });
    stagedRenderer.setClearColor(0x000000, 0);
    stagedRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
    stagedRenderer.toneMapping = THREE.AgXToneMapping;
    stagedRenderer.toneMappingExposure = 1.3;
    const model = await new GLTFLoader().loadAsync(new URL('./assets/arara-360/arara.glb', import.meta.url).href);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, .005, 100);
    scene.add(model.scene, new THREE.HemisphereLight(0xf6faff, 0xc8bda5, 2.15));
    for (const [x, y, z, strength, color] of [[3, 5, 4, 2.65,0xfff8ed], [-4, 1, 2, .9,0xc6ecff], [-2, 3, -4, 1.9,0x81eece]]) {
      const light = new THREE.DirectionalLight(color, strength);
      light.position.set(x, y, z);
      scene.add(light);
    }
    model.scene.traverse(object => {
      if (object.isSkinnedMesh) object.frustumCulled = false;
      if (!object.isMesh) return;
      for (const material of [].concat(object.material)) {
        for (const texture of [material.map, material.normalMap]) {
          if (texture) texture.anisotropy = Math.min(8, stagedRenderer.capabilities.getMaxAnisotropy());
        }
      }
    });
    mixer = new THREE.AnimationMixer(model.scene);
    const library = new Map();
    for (const [key, match] of clips) {
      const clip = model.animations.find(animation => animation.name.includes(match));
      motions.querySelector(`[data-motion="${key}"]`).hidden = !clip;
      if (clip) library.set(key, clip);
    }
    const restingClip = library.get('aero') || model.animations[0];
    if (restingClip) rest = mixer.clipAction(restingClip);
    const still = motions.querySelector('[data-motion=still]');
    still.hidden = !rest;
    if (rest) chooseMotion('still', library);
    model.scene.updateMatrixWorld(true);
    const sphere = new THREE.Box3().setFromObject(model.scene, true).getBoundingSphere(new THREE.Sphere());
    const framingOffset = sphere.radius * .06;
    target = {
      x: sphere.center.x + Math.cos(initial.yaw) * framingOffset,
      y: sphere.center.y,
      z: sphere.center.z - Math.sin(initial.yaw) * framingOffset,
      radius: sphere.radius
    };
    camera.near = sphere.radius / 60;
    camera.far = sphere.radius * 30;
    motions.addEventListener('click', event => {
      const button = event.target.closest('button[data-motion]');
      if (button) {
        chooseMotion(button.dataset.motion, library);
        showControls(false, event.detail === 0);
      }
    });
    renderer = stagedRenderer;
    canvas.hidden = false;
    fitCamera();
    new ResizeObserver(fitCamera).observe(stage);
    canvas.addEventListener('webglcontextlost', () => showPoster());
  } catch {
    stagedRenderer?.dispose();
    showPoster();
  }
}

function showPoster() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  renderer = null;
  canvas.hidden = hud.hidden = true;
  showControls(false);
  poster.hidden = false;
  status.textContent = 'A visualização em 3D está indisponível neste navegador.';
}

function separation() {
  const [a, b] = points.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}

stage.addEventListener('pointerdown', event => {
  if (!renderer || event.button !== 0 || points.size >= 2) return;
  if (!tools.hidden) showControls(false);
  points.set(event.pointerId, { x: event.clientX, y: event.clientY });
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', event => {
  const previous = points.get(event.pointerId);
  if (!previous) return;
  const pinching = points.size === 2;
  const previousGap = pinching ? separation() : 0;
  points.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pinching) {
    if (previousGap > 1) zoom(separation() / previousGap);
    return;
  }
  pose.yaw -= (event.clientX - previous.x) * .009;
  pose.pitch = Math.max(-1.2, Math.min(1.2, pose.pitch + (event.clientY - previous.y) * .007));
  requestRender();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stage.addEventListener(event, ({ pointerId }) => points.delete(pointerId));
}
stage.addEventListener('wheel', event => {
  if (!renderer || document.activeElement !== stage || event.ctrlKey) return;
  event.preventDefault();
  zoom(event.deltaY < 0 ? 1.1 : 1 / 1.1);
}, { passive: false });
stage.addEventListener('keydown', event => {
  if (!renderer || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Home') Object.assign(pose, initial);
  if (event.key === '+' || event.key === '=') zoom(1.18);
  if (event.key === '-') zoom(1 / 1.18);
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') pose.yaw += event.key === 'ArrowLeft' ? .18 : -.18;
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    pose.pitch = Math.max(-1.2, Math.min(1.2, pose.pitch + (event.key === 'ArrowUp' ? .14 : -.14)));
  }
  requestRender();
});
toggle.addEventListener('click', () => showControls(tools.hidden));
hud.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !tools.hidden) {
    event.stopPropagation();
    showControls(false, true);
  }
});
document.addEventListener('pointerdown', event => {
  if (!tools.hidden && !studio.contains(event.target)) showControls(false);
});
tools.querySelector('.arara-studio-view').addEventListener('click', event => {
  const command = event.target.closest('[data-view]')?.dataset.view;
  if (command === 'reset') Object.assign(pose, initial);
  if (command === 'in' || command === 'out') zoom(command === 'in' ? 1.18 : 1 / 1.18);
  requestRender();
});
let began = false;
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  studio.toggleAttribute('data-visible', visible);
  if (!visible) {
    animateSky?.(false);
    if (frame) cancelAnimationFrame(frame);
    frame = last = 0;
    if (!tools.hidden) showControls(false);
    return;
  }
  if (!began) {
    began = true;
    import('./arara-aurora.js').then(({mountAurora}) => {
      animateSky = mountAurora(studio.querySelector('.arara-aurora-canvas'));
      animateSky(visible);
    }).catch(() => {});
    loadViewer();
  }
  animateSky?.(true);
  requestRender();
}, { rootMargin: '100px' }).observe(stage);
document.addEventListener('visibilitychange', () => {
  last = 0;
  requestRender();
});
