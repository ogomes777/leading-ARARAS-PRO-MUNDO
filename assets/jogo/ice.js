// Araras World · Reino do Gelo (norte do mapa): lâminas de gelo, arcos espinhosos para atravessar voando,
// esculturas de cristal, neve caindo e brilho frio. Tudo procedural, instanciado e com poucas chamadas de GPU.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function createIce({scene, WORLD, height, shared, MOB}) {
  let seed = 9177; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const I = WORLD.ice, up = new THREE.Vector3(0, 1, 0);

  // ---------- material: gelo facetado, borda clara (fresnel) e miolo azul que brilha um pouco à noite ----------
  const mat = new THREE.MeshStandardMaterial({color: 0x8fc9ee, roughness: .12, metalness: .05, flatShading: true, envMapIntensity: 1.6});
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNight = shared.uNight; sh.uniforms.uFlash = shared.uFlash;
    sh.vertexShader = 'varying vec3 vIW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvIW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvIW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
    sh.fragmentShader = 'uniform float uNight,uFlash;varying vec3 vIW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
       float band=.5+.5*sin(vIW.y*.35+vIW.x*.05);
       totalEmissiveRadiance+=vec3(.55,.82,1.)*fr*(.35+.4*uNight)+vec3(.15,.45,.8)*band*(.05+.22*uNight)+vec3(.7,.85,1.)*uFlash*.6;}`);
  };
  const tryEnv = () => { if (!mat.envMap && window.__PH && window.__PH.useEnv) { window.__PH.useEnv(mat, 1.6); return true; } return !!mat.envMap; };

  // ---------- peças ----------
  function shard(len, rad, sides = 5) {   // lâmina: pirâmide alongada com faces tortas
    const g = new THREE.ConeGeometry(rad, len, sides, 2); g.translate(0, len / 2, 0);
    const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < len * .98) { P.setX(i, P.getX(i) * (.7 + r() * .6)); P.setZ(i, P.getZ(i) * (.7 + r() * .6)); } }
    g.deleteAttribute('uv'); return g.toNonIndexed();
  }
  const orient = (g, dir, at) => { const q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()); g.applyQuaternion(q); g.translate(at.x, at.y, at.z); return g; };
  function cluster(n, L0, L1, spread) {
    const gs = [];
    for (let i = 0; i < n; i++) { const a = r() * 6.28, t = r() * spread, L = L0 + r() * (L1 - L0);
      const d = new THREE.Vector3(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t));
      gs.push(orient(shard(L, L * (.1 + r() * .06)), d, new THREE.Vector3(Math.cos(a) * r() * L * .12, -L * .06, Math.sin(a) * r() * L * .12))); }
    return mergeGeometries(gs);
  }
  // arco de gelo espinhoso: corpo de blocos ao longo de um meio círculo + espinhos para fora, para dentro e nos pés
  function arch(R) {
    const gs = [], NB = MOB ? 16 : 24;
    for (let i = 0; i <= NB; i++) { const th = i / NB * Math.PI, c = new THREE.Vector3(Math.cos(th) * R, Math.sin(th) * R, 0);
      const b = new THREE.IcosahedronGeometry(3 + r() * 1.6, 0); b.deleteAttribute('uv'); b.scale(1, 1, 1.3 + r() * .5); b.rotateZ(th); b.translate(c.x, c.y, c.z); gs.push(b);
      const out = new THREE.Vector3(Math.cos(th), Math.sin(th), 0);
      for (let k = 0; k < (MOB ? 1 : 2); k++) { const d = out.clone().add(new THREE.Vector3((r() - .5) * .9, (r() - .5) * .4, (r() - .5) * 1.4)); gs.push(orient(shard(5 + r() * 11, .9 + r() * .7), d, c)); }
      if (i % 3 === 1) gs.push(orient(shard(2.2 + r() * 2.4, .5), out.clone().negate().add(new THREE.Vector3(0, 0, (r() - .5) * .6)), c.clone().multiplyScalar(.86)));
      if (i % 4 === 0) gs.push(orient(shard(4 + r() * 6, .7), new THREE.Vector3((r() - .5) * .3, (r() - .5) * .3, r() < .5 ? 1 : -1), c));
    }
    for (const sx of [-1, 1]) { const f = cluster(MOB ? 4 : 7, 6, 18, .6); f.translate(sx * R, 0, 0); gs.push(f); }
    return mergeGeometries(gs);
  }
  // escultura: espiral de cristal subindo, como uma chama congelada
  function spire() {
    const gs = [], n = MOB ? 14 : 22, H = 34 + r() * 26;
    for (let i = 0; i < n; i++) { const f = i / n, a = f * 9 + r() * .4, rr = 7 * (1 - f) + 1, c = new THREE.Vector3(Math.cos(a) * rr, f * H, Math.sin(a) * rr);
      const d = new THREE.Vector3(Math.cos(a + 1.3) * .5, 1, Math.sin(a + 1.3) * .5); gs.push(orient(shard((1 - f * .6) * (12 + r() * 6), 1.4 + (1 - f) * 1.4), d, c)); }
    gs.push(cluster(6, 6, 14, .7));
    return mergeGeometries(gs);
  }
  // onda congelada: crista curva cheia de pontas
  function wave() {
    const gs = [], n = MOB ? 12 : 20;
    for (let i = 0; i < n; i++) { const f = i / (n - 1), x = (f - .5) * 70, hgt = 12 + Math.sin(f * Math.PI) * 26, c = new THREE.Vector3(x, 0, 0);
      gs.push(orient(shard(hgt, 3.2 + r() * 1.5), new THREE.Vector3((r() - .5) * .2, 1, .55 + r() * .25), c));
      gs.push(orient(shard(hgt * .5, 1.8), new THREE.Vector3((r() - .5) * .4, 1, -.2), c.clone().add(new THREE.Vector3(0, 0, -4)))); }
    return mergeGeometries(gs);
  }

  // ---------- onde ----------
  const inIce = (x, z) => z > I.z0 + 60 && WORLD.edgeD(x, z) < WORLD.play - 140;
  const onLake = (x, z, f = 1) => Math.hypot(x - I.lake.x, z - I.lake.z) < I.lake.r * f;
  const C = WORLD.corridors.find(c => c.ice);
  const freeAt = (x, z, clr) => inIce(x, z) && Math.abs(x - C.x(z)) > clr;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const meshes = [];
  function instance(geos, n, pick) {
    const per = Math.ceil(n / geos.length);
    geos.forEach(g => { const im = new THREE.InstancedMesh(g, mat, per); let k = 0;
      for (let t = 0; t < per * 30 && k < per; t++) { const o = pick(); if (!o) continue; e.set((r() - .5) * .12, o.yaw ?? r() * 6.28, (r() - .5) * .12); q.setFromEuler(e);
        ps.set(o.x, height(o.x, o.z) - o.s * 1.2, o.z); sc.setScalar(o.s); m4.compose(ps, q, sc); im.setMatrixAt(k++, m4); }
      im.count = k; im.instanceMatrix.needsUpdate = true; im.castShadow = false; im.computeBoundingSphere(); scene.add(im); meshes.push(im); });
  }
  const span = () => ({x: (r() - .5) * WORLD.play * 1.8, z: I.z0 + 80 + r() * (WORLD.cz + WORLD.play - I.z0 - 220)});
  // campos de lâminas pequenas e médias (mais densos perto do lago e do caminho)
  instance([cluster(7, 5, 16, .5), cluster(9, 8, 26, .45), cluster(5, 10, 34, .35)], MOB ? 120 : 300, () => {
    const p = r() < .4 ? {x: C.x(C.z0 + r() * (C.z1 - C.z0)) + (r() < .5 ? -1 : 1) * (30 + r() * 120), z: C.z0 + r() * (C.z1 - C.z0)} : span();
    return freeAt(p.x, p.z, 26) && !onLake(p.x, p.z, .9) ? {...p, s: .7 + r() * .9} : null; });
  // gigantes em volta do lago
  instance([cluster(8, 30, 70, .35), cluster(6, 40, 90, .25)], MOB ? 16 : 34, () => {
    const a = r() * 6.28, d = I.lake.r * (1.05 + r() * .5), x = I.lake.x + Math.cos(a) * d, z = I.lake.z + Math.sin(a) * d;
    return freeAt(x, z, 60) ? {x, z, s: .8 + r() * .5} : null; });
  // esculturas: espirais e ondas congeladas
  instance([spire(), wave()], MOB ? 10 : 20, () => { const p = span(); return freeAt(p.x, p.z, 70) && !onLake(p.x, p.z, 1.1) ? {...p, s: .9 + r() * .5} : null; });

  // arcos sobre o Caminho dos Arcos de Gelo: atravessar dá impulso (portais registrados no jogo)
  const arches = [], AR = 17;
  {const geos = [arch(AR), arch(AR)], list = [];
   for (let z = C.z0 + 90; z < C.z1 - 60; z += 150) list.push(z);
   geos.forEach((g, gi) => { const mine = list.filter((_, i) => i % 2 === gi), im = new THREE.InstancedMesh(g, mat, mine.length);
     mine.forEach((z, k) => { const x = C.x(z), dx = (C.x(z + 1) - C.x(z - 1)) / 2, n = new THREE.Vector3(dx, 0, 1).normalize(), gy = Math.max(height(x, z), 2.6);
       q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); ps.set(x, gy - 1.5, z); sc.setScalar(1); m4.compose(ps, q, sc); im.setMatrixAt(k, m4);
       arches.push({p: new THREE.Vector3(x, gy + AR * .5, z), n, r: AR * .8}); });
     im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); meshes.push(im); }); }

  // ---------- neve caindo em volta da câmera (ciclo no shader) ----------
  const NS = MOB ? 900 : 2600, sg = new THREE.BufferGeometry(), sa = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) sa.set([r(), r(), r(), r()], i * 4);
  sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NS * 3), 3)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(sa, 4));
  const snowMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, uniforms: {uTime: shared.uTime, uNight: shared.uNight, uAmt: {value: 0}, uC: {value: new THREE.Vector3()}, uWind: {value: new THREE.Vector2(6, 2)}},
    vertexShader: `attribute vec4 aS;uniform float uTime,uAmt;uniform vec3 uC;uniform vec2 uWind;varying float vA;
      void main(){vec3 B=vec3(180.,110.,180.);vec3 p=aS.xyz*B+vec3(uWind.x*uTime+sin(uTime*.7+aS.w*20.)*2.,-(4.+aS.w*3.)*uTime,uWind.y*uTime+cos(uTime*.6+aS.w*13.)*2.);
        p=mod(p-uC+B*.5,B)-B*.5+uC;vec4 mv=viewMatrix*vec4(p,1.);vA=uAmt*smoothstep(-2.,-12.,mv.z)*smoothstep(-160.,-60.,mv.z);
        gl_PointSize=(1.5+aS.w*2.5)*240./-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uNight;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d))*vA;if(a<.01)discard;gl_FragColor=vec4(vec3(.96,.98,1.)*mix(1.,.55,uNight),a*.85);}`});
  const snow = new THREE.Points(sg, snowMat); snow.frustumCulled = false; snow.renderOrder = 9; scene.add(snow);

  let envOk = false, k = 0;
  return {
    arches, meshes,
    // quanto a câmera está dentro do gelo (0..1)
    get k() { return k; },
    update(dt, cam) {
      if (!envOk) envOk = tryEnv();
      const z = cam.position.z; k = Math.max(0, Math.min(1, (z - (I.z0 - 420)) / 600));
      snowMat.uniforms.uAmt.value = k; snowMat.uniforms.uC.value.copy(cam.position); snow.visible = k > .01;
      const near = z > I.z0 - (MOB ? 1300 : 2000); for (const m of meshes) m.visible = near;   // longe do gelo: nada de draw call
    },
  };
}
