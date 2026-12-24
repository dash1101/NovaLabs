/* The Phylax D2 tour in 3D: the prototype's model (img/d2/model/phylax-d2.glb, built by
   site/d2_model.py), turned, opened and lit as the chapters scroll past.

   js/d2.js imports this module only when the tour nears the screen, and only where WebGL works and
   motion is welcome; everywhere else the tour shows still renders. Each chapter names a view
   (data-view): where the camera goes and how far the case opens. The parts a chapter is about
   (data-parts) get a red rim, and the screen shows the chapter's app (data-s: a still from
   img/d2/screens/, then the interface itself, running, see js/d2-live.js).
   Everything moves on critically damped springs, so nothing starts or stops with a jerk. A visitor
   can drag (or use the arrow keys) to turn the model, take it apart and put it back together, reset
   the view, and enlarge it (js/d2.js moves the stage into a dialog); enlarged, the wheel, a pinch, a double
   tap or + and - zoom toward the pointer, and two fingers or a drag with Shift move the picture. Rendering stops while the stage is off screen or the tab is hidden.

   The model's contract: one node per part with userData {part, explode: [dx, dy, dz] in design mm},
   meshes carrying userData.hl (a chapter key), and a mesh named screen_display. Design axes are
   x right, y up the face, z out of the face; the model is y-up, so design (x, y, z) is (x, z, -y). */
import * as THREE from './vendor/three-0.188.0/build/three.module.js';
import { GLTFLoader } from './vendor/three-0.188.0/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/three-0.188.0/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from './vendor/three-0.188.0/examples/jsm/environments/RoomEnvironment.js';

const VENDOR = new URL('./vendor/three-0.188.0/', import.meta.url).href;
const MM = 0.001;
const DEG = Math.PI / 180;
const RED = new THREE.Color('#ef4444');
const AMBER = new THREE.Color('#fbbf24');

// the parts, in layers from the face down
const FRONT = ['front_shell', 'end_cap', 'dpad', 'ok', 'cap_power', 'cap_home', 'cap_back', 'light_pipe', 'kill_slider', 'insert_H3', 'insert_H4'];
const PANEL = ['panel', 'retainer'];
const CELL = ['cell', 'cell_foam'];
const BACKIN = ['nfc', 'coil', 'motor', 'wifi'];
const BACK = ['back', 'screw_H1', 'screw_H2', 'screw_H3', 'screw_H4', 'screw_S1', 'screw_S2', 'screw_S3'];
// the antennas come off whenever a chapter looks closer or the case opens
const WHIPS_OFF = [0, 0, -0.07], SHELLS = { front_shell: 1, back: 1 };
// The case is see-through in both themes: smoked in the dark one, frosted in the light one. apart: how much of a shell
// is left when the device is taken apart. edge: the color and the weight of the plastic where it turns away from the
// eye; smoke catches the light there, frost gets darker. shine: how far a reflection covers what lies behind it.
const CASE = {
  dark: { color: 0x101216, rough: 0.16, op: 0.5, apart: { front_shell: 0.5, back: 0.75 }, edge: [0x7a828f, 0.9, 1.1], shine: 1 },
  light: { color: 0xe9ebef, rough: 0.4, op: 0.66, apart: { front_shell: 0.62, back: 0.75 }, edge: [0xabadb0, 1, 0.45], shine: 0 }
};
// The light theme also has white antennas and near-black letters, by the names of the model's materials. The keys,
// the red rings and everything inside stay as they are.
const LIGHT = {
  ant_rubber: { color: 0xf1f2f4, rough: 0.5 }, ant_nut: { color: 0xc3c7ce, rough: 0.35 },
  case: { color: 0xe4e6ea, rough: 0.5 },
  white: { color: 0x0b0c0f, rough: 0.5, part: 'front_shell' }
};
// each theme's light: how bright the room is, then the key, the rim, the sky and ground, and the shadow
const LOOK = {
  dark: { tone: THREE.ACESFilmicToneMapping, env: 0.62, key: [0xfff1e6, 2.4], rim: [0xff4d45, 1.3], sky: [0xb8c4dc, 0x0a0a0c, 0.35], shadow: 0.85 },
  light: { tone: THREE.NeutralToneMapping, env: 0.62, key: [0xffffff, 1.7], rim: [0xffe9e6, 0.6], sky: [0xffffff, 0xd8dbe2, 0.55], shadow: 0.36 }
};

// how far the case opens: per part, a drift along the depth (design mm) and an opacity
function layers(list, dz, op) { const o = {}; list.forEach(function (k) { o[k] = [dz, op]; }); return o; }
const MODES = {
  closed: {},
  lid: layers(FRONT, 46, 0),
  tray: Object.assign(layers(FRONT, 70, 0), layers(PANEL, 62, 0), layers(['board'], 54, 0), layers(CELL, 44, 0)),
  cell: Object.assign(layers(FRONT, 70, 0), layers(PANEL, 62, 0), { board: [34, 1] }),
  under: Object.assign(layers(BACK, -46, 0), layers(BACKIN, -36, 0), layers(CELL, -26, 0)),
  apart: 'explode'
};
// the views: camera azimuth and elevation (degrees; 0 looks at the face from its bottom edge),
// how the case opens, whether the device turns over, how close the camera comes and how much it
// leans toward the chapter's parts (focus 1) rather than the whole device (0)
const VIEWS = {
  home: { az: 24, el: 30, mode: 'closed', fit: 0.98, whips: 1 },
  spin: { az: 24, el: 28, mode: 'closed', fit: 0.98, spin: 7, whips: 1 },
  screen: { az: 4, el: 64, mode: 'closed', fit: 1.0, focus: 0.8, look: 'screen', near: [1.3, 0.5] },
  keys: { az: 16, el: 54, mode: 'closed', fit: 1.0, focus: 1 },
  audio: { az: 6, el: 62, mode: 'closed', fit: 0.95, focus: 0.6, near: [1.1, 0.62] },
  edge: { az: 150, el: 26, mode: 'closed', fit: 1.0, focus: 1 },
  lid: { az: 18, el: 50, mode: 'lid', fit: 1.0, focus: 1 },
  tray: { az: 12, el: 58, mode: 'tray', fit: 1.0, focus: 1 },
  cell: { az: 30, el: 24, mode: 'cell', fit: 0.78, focus: 0.8 },
  under: { az: 20, el: 52, mode: 'under', flip: 1, fit: 1.0, focus: 1 },
  apart: { az: 34, el: 20, mode: 'apart', fit: 1.05 }
};

/* a critically damped spring toward a target: it eases out with no overshoot, however the target jumps */
function Spring(v, smooth) { this.v = v; this.t = v; this.vel = 0; this.s = smooth; }
Spring.prototype.step = function (dt) {
  if (this.v === this.t && !this.vel) return false;
  const w = 2 / this.s, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const c = this.v - this.t, tmp = (this.vel + w * c) * dt;
  this.vel = (this.vel - w * tmp) * e;
  this.v = this.t + (c + tmp) * e;
  if (Math.abs(this.v - this.t) < 1e-6 && Math.abs(this.vel) < 1e-5) { this.v = this.t; this.vel = 0; }
  return true;
};

export function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) { return false; }
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,.75)');
  r.addColorStop(.55, 'rgba(0,0,0,.35)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a rim of red light on the parts a chapter is about: emissive, strongest where the surface turns away
function addRim(mat, u) {
  mat.onBeforeCompile = function (sh) {
    sh.uniforms.uRim = u.uRim;
    sh.uniforms.uRimColor = u.uRimColor;
    sh.fragmentShader = 'uniform float uRim;\nuniform vec3 uRimColor;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' +
      'diffuseColor.rgb = mix(diffuseColor.rgb, uRimColor * (0.3 + 0.7 * dot(diffuseColor.rgb, vec3(0.333))), uRim * 0.45);').replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n' +
      'float rimF = 1.0 - abs(dot(normal, normalize(vViewPosition)));\n' +
      'totalEmissiveRadiance += uRimColor * uRim * (0.22 + 2.0 * pow(rimF, 2.0));');
  };
  mat.customProgramCacheKey = function () { return 'd2rim'; };
}

// see-through plastic looks thicker where it turns away from the eye, and what it reflects is as bright as on a solid case
function addEdge(mat, u) {
  mat.onBeforeCompile = function (sh) {
    sh.uniforms.uEdge = u.edge; sh.uniforms.uEdgeColor = u.color; sh.uniforms.uShine = u.shine;
    sh.fragmentShader = 'uniform vec2 uEdge;\nuniform vec3 uEdgeColor;\nuniform float uShine;\n' + sh.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n' +
      'float edgeF = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.8);\n' +
      'diffuseColor.rgb = mix(diffuseColor.rgb, uEdgeColor, uEdge.x * edgeF);\n' +
      'diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a * (1.0 + uEdge.y)), edgeF);').replace(
      '#include <opaque_fragment>',
      'vec3 shineC = reflectedLight.directSpecular + reflectedLight.indirectSpecular;\n' +
      'float shineA = uShine * clamp(max(shineC.r, max(shineC.g, shineC.b)) * 1.6, 0.0, 1.0) * opacity;\n' +
      'diffuseColor.a = diffuseColor.a + (1.0 - diffuseColor.a) * shineA;\n' +
      '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = function () { return 'd2edge'; };
}

// The screen's picture is the panel's own 320 by 240 pixels. Closer than that they stay square and even, with an edge
// one screen pixel soft; farther away they blend as any picture does.
function panelPixels(mat) {
  mat.onBeforeCompile = function (sh) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#ifdef USE_EMISSIVEMAP\n' +
      'vec2 pxN = vec2(textureSize(emissiveMap, 0)), pxP = vEmissiveMapUv * pxN, pxS = floor(pxP + 0.5);\n' +
      'pxP = pxS + clamp((pxP - pxS) / clamp(fwidth(pxP), 0.001, 1.0), -0.5, 0.5);\n' +
      'totalEmissiveRadiance *= textureGrad(emissiveMap, pxP / pxN, dFdx(vEmissiveMapUv), dFdy(vEmissiveMapUv)).rgb;\n' +
      '#endif');
  };
  mat.customProgramCacheKey = function () { return 'd2panel'; };
}

export function mount(box, opt) {
  opt = opt || {};
  const narrow = opt.narrow || window.matchMedia('(max-width: 900px)');
  const canvas = document.createElement('canvas');
  canvas.className = 'd3-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A 3D model of the Phylax D2 prototype. Drag or use the arrow keys to turn it.');
  canvas.setAttribute('aria-describedby', 'd3-hint');
  box.insertBefore(canvas, box.firstChild);

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  const key = new THREE.DirectionalLight(0xfff1e6, 2.4);
  key.position.set(0.35, 0.7, 0.45);
  const rim = new THREE.DirectionalLight(0xff4d45, 1.3);
  rim.position.set(-0.55, 0.28, -0.6);
  const fill = new THREE.HemisphereLight(0xb8c4dc, 0x0a0a0c, 0.35);
  scene.add(key, rim, fill);

  const camera = new THREE.PerspectiveCamera(30, 1.5, 0.04, 3);
  const pivot = new THREE.Group();
  scene.add(pivot);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  scene.add(shadow);

  let theme = 'dark';
  function lights() {
    const L = LOOK[theme];
    renderer.toneMapping = L.tone;
    scene.environmentIntensity = L.env;
    key.color.set(L.key[0]); key.intensity = L.key[1];
    rim.color.set(L.rim[0]); rim.intensity = L.rim[1];
    fill.color.set(L.sky[0]); fill.groundColor.set(L.sky[1]); fill.intensity = L.sky[2];
  }

  const S = {
    az: new Spring(24, 0.55), el: new Spring(30, 0.55), dist: new Spring(0.5, 0.6),
    tx: new Spring(0, 0.5), ty: new Spring(0, 0.5), tz: new Spring(0, 0.5),
    flip: new Spring(0, 0.7), uaz: new Spring(0, 0.6), uel: new Spring(0, 0.6), scr: new Spring(1, 0.1),
    side: new Spring(0, 0.5),                       // how far the picture has moved over for the flat screen in the corner
    zoom: new Spring(1, 0.18), px: new Spring(0, 0.18), py: new Spring(0, 0.18)       // enlarged: how close, and how far aside (metres)
  };
  const ZMAX = 6, NEAREST = 0.085;
  let big = false, boxW = 1, boxH = 1;
  const parts = {}, groups = {}, rims = {};
  let model = null, screen = null, led = null;
  const centre = new THREE.Vector3(), restBox = new THREE.Box3();
  let view = VIEWS.home, chapter = null, apart = false, killed = false, spinAz = 0;
  let screenWant = 'home', screenHave = 'home';
  const veils = [], edge = { edge: { value: new THREE.Vector2() }, color: { value: new THREE.Color() }, shine: { value: 0 } };
  const texCache = {};
  let running = false, visible = true, raf = 0, last = 0, lastInput = 0, frameSkip = false;
  let drag = null, inertia = 0, manual = false, vnow = 0;
  const tmpBox = new THREE.Box3(), tmpV = new THREE.Vector3();

  function size() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    boxW = w; boxH = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, big ? 2 : narrow.matches ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    aim(false);
  }

  /* ---- the model ---- */
  function prepare(gltf) {
    model = gltf.scene;
    model.traverse(function (o) {
      if (o.userData && o.userData.part) {
        const e = o.userData.explode || [0, 0, 0];
        parts[o.userData.part] = {
          node: o, base: o.position.clone(), explode: new THREE.Vector3(e[0] * MM, e[2] * MM, -e[1] * MM),
          off: [new Spring(0, 0.5), new Spring(0, 0.5), new Spring(0, 0.5)], op: new Spring(1, 0.35),
          mats: [], delay: 0, pending: null, layer: 4
        };
      }
    });
    model.traverse(function (o) {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      o.material.userData.op = o.material.opacity;
      o.material.userData.blend = o.material.transparent;                   // a decal stays see-through
      o.material.userData.dark = { color: o.material.color.clone(), rough: o.material.roughness, op: o.material.opacity, blend: o.material.transparent };
      let p = o.parent;
      while (p && !(p.userData && p.userData.part)) p = p.parent;
      if (p) { parts[p.userData.part].mats.push(o.material); o.userData.inPart = p.userData.part; }
      if (o.material.name === 'case' && SHELLS[o.userData.inPart]) { veils.push(o); addEdge(o.material, edge); }
      let h = o;
      while (h && !(h.userData && h.userData.hl)) h = h.parent;
      if (h && h !== model) {
        const k = h.userData.hl;
        (groups[k] = groups[k] || []).push(o);
        if (!rims[k]) rims[k] = { uRim: { value: 0 }, uRimColor: { value: RED.clone() }, s: new Spring(0, 0.3) };
        if (o.name !== 'screen_display') addRim(o.material, rims[k]);      // the picture keeps its colours
      }
      if (o.name === 'screen_display' || (o.parent && o.parent.name === 'screen_display')) screen = o;
    });
    if (parts.light_pipe && parts.light_pipe.mats[0]) {
      led = parts.light_pipe.mats[0];
      led.emissive = RED.clone();
      led.emissiveIntensity = 0.9;
    }
    // A see-through shell is drawn in two goes, after everything inside it: first its depth alone, then its colour.
    // So only the surface nearest the eye shows, once, and no wall shows through another in the wrong order.
    veils.forEach(function (o) {
      const d = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true }));
      d.renderOrder = 1;
      d.visible = false;
      o.add(d);
      o.userData.depth = d;
    });
    if (screen) {
      texCache.home = screen.material.emissiveMap;
      screen.material.emissive = new THREE.Color(1, 1, 1);
      panelPixels(screen.material);
    }
    model.updateMatrixWorld(true);
    restBox.makeEmpty();
    Object.keys(parts).forEach(function (k) { if (k !== 'antennas') restBox.expandByObject(parts[k].node); });
    restBox.getCenter(centre);
    model.position.sub(centre);
    pivot.position.copy(centre);
    pivot.add(model);
    const sz = restBox.getSize(tmpV);
    shadow.scale.set(sz.x * 1.5, sz.z * 2.1, 1);
    shadow.position.set(centre.x, restBox.min.y - 0.0004, centre.z);
    // the order the parts move in when the case opens: outer layers first
    Object.keys(parts).forEach(function (k) {
      parts[k].layer = FRONT.indexOf(k) >= 0 ? 0 : PANEL.indexOf(k) >= 0 ? 1 : k === 'board' ? 2 : CELL.indexOf(k) >= 0 ? 3 : 4;
    });
  }

  // dress the model for the page's theme: any time, also in the middle of a move
  function dress() {
    const light = theme === 'light', shell = CASE[theme];
    lights();
    edge.color.value.set(shell.edge[0]); edge.edge.value.set(shell.edge[1], shell.edge[2]); edge.shine.value = shell.shine;
    Object.keys(parts).forEach(function (k) {
      parts[k].mats.forEach(function (mat) {
        const was = mat.userData.dark;
        let to = light && LIGHT[mat.name];
        if (to && to.part && to.part !== k) to = null;
        if (mat.name === 'case' && SHELLS[k]) to = shell;
        if (to) mat.color.set(to.color); else mat.color.copy(was.color);
        mat.roughness = to ? to.rough : was.rough;
        mat.userData.op = to && to.op ? to.op : was.op;
        mat.userData.blend = to && to.op ? true : was.blend;
        mat.needsUpdate = true;
      });
    });
    veils.forEach(function (o) { o.renderOrder = 2; });
    Object.keys(SHELLS).forEach(function (k) { if (apart && parts[k]) { const p = parts[k]; (p.pending || {}).op = p.op.t = shell.apart[k]; } });
  }

  // where every part goes for a view
  function targets(v) {
    const m = MODES[apart ? 'apart' : v.mode];
    const out = {};
    Object.keys(parts).forEach(function (k) {
      const p = parts[k];
      if (k === 'antennas' && !(v.whips && !apart)) out[k] = { off: new THREE.Vector3().fromArray(WHIPS_OFF), op: 0 };
      else if (m === 'explode') out[k] = { off: p.explode.clone(), op: CASE[theme].apart[k] || 1 };
      else if (m[k]) out[k] = { off: new THREE.Vector3(0, m[k][0] * MM, 0), op: m[k][1] };
      else out[k] = { off: new THREE.Vector3(), op: 1 };
    });
    return out;
  }
  // put the parts (and the turn) where the view wants them, measure, and put them back
  function measure(T, flip, keys) {
    const saved = [];
    Object.keys(parts).forEach(function (k) {
      saved.push([k, parts[k].node.position.clone()]);
      parts[k].node.position.copy(parts[k].base).add(T[k].off);
    });
    const rz = pivot.rotation.z, ry = pivot.rotation.y, py = pivot.position.y;
    pivot.rotation.set(0, 0, flip * Math.PI);
    pivot.position.y = centre.y;
    pivot.updateMatrixWorld(true);
    const all = new THREE.Box3(), f = new THREE.Box3();
    Object.keys(parts).forEach(function (k) { if (T[k].op > 0.4) all.expandByObject(parts[k].node); });
    // the chapter's parts that stay in view (a part on a layer that has lifted away does not count)
    (keys || []).forEach(function (k) {
      (groups[k] || []).forEach(function (o) { if (!o.userData.inPart || T[o.userData.inPart].op > 0.5) f.expandByObject(o); });
    });
    saved.forEach(function (s) { parts[s[0]].node.position.copy(s[1]); });
    pivot.rotation.set(0, ry, rz);
    pivot.position.y = py;
    pivot.updateMatrixWorld(true);
    return { all: all, focus: f };
  }

  function fitDist(r) {
    const v = camera.fov * DEG, h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    return r / Math.sin(Math.min(v, h) / 2);
  }

  // the camera's goal for the current view and chapter; stagger: the parts leave layer by layer
  function aim(stagger) {
    if (!model) return;
    const v = apart ? VIEWS.apart : view;
    const T = targets(v);
    let keys = chapter && !apart ? chapter.parts : [];
    if (!keys.length && v.look && !apart) keys = [v.look];      // frame it, without the rim
    const flip = apart ? 0 : (v.flip || 0);
    const M = measure(T, flip, keys);
    const c = M.all.getCenter(new THREE.Vector3());
    let r = M.all.getSize(new THREE.Vector3()).length() / 2;
    let target = c;
    if (v.focus && !M.focus.isEmpty()) {
      const fc = M.focus.getCenter(new THREE.Vector3()), fr = M.focus.getSize(new THREE.Vector3()).length() / 2;
      target = fc.lerp(c, 1 - v.focus * 0.72 * (narrow.matches ? 0.4 : 1));
      const n = v.near || [2.0, 0.7];
      // a phone's stage is narrow: keep more of the device in frame
      r = Math.max(fr * n[0], r * (narrow.matches ? Math.max(n[1] * 1.3, 0.8) : n[1]));
    }
    S.tx.t = target.x; S.ty.t = target.y; S.tz.t = target.z;
    S.dist.t = Math.min(0.9, fitDist(r) * v.fit * (narrow.matches ? 1.08 : 0.92));
    S.az.t = v.az; S.el.t = v.el;
    S.flip.t = flip;
    const now = manual ? vnow : performance.now();
    Object.keys(parts).forEach(function (k) {
      const p = parts[k], t = T[k];
      const order = t.off.y < 0 ? 4 - p.layer : p.layer;
      p.pending = t;
      p.delay = stagger ? now + order * 70 : 0;
    });
    request();
  }

  /* ---- the screen: it dims, takes the new picture, comes back up ---- */
  function wantScreen(name) {
    name = name || 'home';
    if (name !== 'killed') screenWant = name;
    if (texCache[name] === undefined && opt.screens) {
      texCache[name] = 'loading';
      new THREE.TextureLoader().load(opt.screens + name + '.webp' + (opt.screensV ? '?v=' + opt.screensV : ''), function (t) {
        t.colorSpace = THREE.SRGBColorSpace;
        t.flipY = false;
        t.anisotropy = 4;
        texCache[name] = t;
        request();
      }, undefined, function () { texCache[name] = null; });
    }
    request();
  }
  // Where a chapter looks at the board, or at its edge, the device's own screen is lifted away, out of the picture or upside down: then
  // it stands in the corner, flat, and the model moves over for it.
  const flat = document.createElement('canvas'), flat2d = flat.getContext('2d', { alpha: false });
  flat.width = 320; flat.height = 240;
  flat.className = 'd3-flat';
  flat.setAttribute('aria-hidden', 'true');
  box.appendChild(flat);
  let flatShows = null, flatHas = '';
  function flatOn() { return !apart && (view.mode !== 'closed' || view === VIEWS.edge); }
  function stepFlat() {
    const on = flatOn();
    if (on !== flatShows) { flatShows = on; flat.classList.toggle('show', on); S.side.t = on ? 1 : 0; }
    if (!on || live.on) return;
    const t = texCache[killed ? 'killed' : screenWant], name = killed ? 'killed' : screenWant;
    if (flatHas !== name && t && t !== 'loading') { flat2d.drawImage(t.image, 0, 0, 320, 240); flatHas = name; }
  }
  function stepScreen() {
    if (!screen) return;
    stepFlat();
    if (live.step()) return;
    const want = killed ? 'killed' : screenWant;
    if (want !== screenHave) {
      const ready = texCache[want] && texCache[want] !== 'loading';
      S.scr.t = 0.03;
      if (S.scr.v < 0.12 && ready) {
        screen.material.emissiveMap = texCache[want];
        screenHave = want;
        S.scr.t = 1;
      }
    } else S.scr.t = 1;
    screen.material.emissiveIntensity = S.scr.v;
  }

  /* ---- the screen, alive: the simulator's own module in a worker (js/d2-live.js) sends pictures of the chapter's app.
     It starts once the model is up, on a machine that has the room, and only after its first picture does it take the
     still's place. Any trouble, and the still is there. ---- */
  const live = {
    worker: null, tex: null, scene: '', on: false, next: null,
    may: function () {
      const n = navigator, c = n.connection;
      return !!(opt.live && opt.sim && window.Worker && !(c && c.saveData) && !(n.deviceMemory < 4) && !(n.hardwareConcurrency < 4));
    },
    start: function () {
      if (live.worker || !screen || !live.may()) return;
      try { live.worker = new Worker(opt.live, { type: 'module' }); } catch (e) { return; }
      live.worker.onerror = live.stop;
      live.worker.onmessage = function (e) {
        const m = e.data;
        if (m.failed) { if (m.scene === live.scene) live.on = false; return; }
        if (m.scene !== live.scene) { live.worker.postMessage({ back: m.picture }, [m.picture]); return; }
        if (live.next) live.worker.postMessage({ back: live.next.picture }, [live.next.picture]);
        live.next = m;
        request();
      };
      live.worker.postMessage({ base: opt.sim, run: running });
      live.show(screenWant);
    },
    stop: function () {
      if (live.worker) live.worker.terminate();
      live.worker = null; live.on = false; live.next = null;
      screenHave = '';                                  // whatever the still is, it is put back
    },
    show: function (name) {
      if (!live.worker || name === live.scene) return;
      live.scene = name; live.on = false;
      live.worker.postMessage({ scene: name });
    },
    run: function (on) { if (live.worker) live.worker.postMessage({ run: on }); },
    radios: function (on) { if (live.worker) live.worker.postMessage({ radios: on }); },
    // true while the moving picture has the screen
    step: function () {
      const m = live.next;
      if (!live.worker || !m && !live.on) return false;
      if (!live.on) {
        // the still of this scene comes up first; then nothing is seen of the change
        if (m.scene !== screenHave || S.scr.t < 1 || S.scr.v < 0.98) return false;
        live.on = true;
      }
      if (m) {
        live.next = null;
        if (!live.tex) {
          live.tex = new THREE.DataTexture(new Uint8Array(320 * 240 * 4), 320, 240);
          live.tex.colorSpace = THREE.SRGBColorSpace;
          live.tex.magFilter = THREE.LinearFilter;
          live.tex.minFilter = THREE.LinearMipmapLinearFilter;
          live.tex.generateMipmaps = true;
          live.tex.anisotropy = 4;
        }
        if (flatOn()) { flat2d.putImageData(new ImageData(new Uint8ClampedArray(m.picture), 320, 240), 0, 0); flatHas = ''; }
        if (apart || view.mode === 'closed' || view.mode === 'lid') { live.tex.image.data.set(new Uint8Array(m.picture)); live.tex.needsUpdate = true; }
        live.worker.postMessage({ back: m.picture }, [m.picture]);
        screen.material.emissiveMap = live.tex;
        screenHave = m.scene;
        if (m.cut) { S.scr.v = 0.15; S.scr.t = 1; }     // the scene begins again
      }
      screen.material.emissiveIntensity = S.scr.v;
      return true;
    }
  };

  /* ---- each frame ---- */
  function step(dt, now) {
    let moving = false;
    for (const k in S) if (S[k].step(dt)) moving = true;
    stepScreen();
    Object.keys(parts).forEach(function (k) {
      const p = parts[k];
      if (p.pending && now >= p.delay) {
        p.off[0].t = p.pending.off.x; p.off[1].t = p.pending.off.y; p.off[2].t = p.pending.off.z;
        p.op.t = p.pending.op;
        p.pending = null;
      }
      let m = false;
      p.off.forEach(function (s) { if (s.step(dt)) m = true; });
      if (p.op.step(dt)) m = true;
      if (m || p.pending) moving = true;
      let press = 0;
      if (view === VIEWS.keys && !apart && (k === 'dpad' || k === 'ok')) {
        const ph = (now / 1700) % 1;
        press = ph < 0.12 ? -Math.sin(ph / 0.12 * Math.PI) * 0.45 * MM : 0;
      }
      p.node.position.set(p.base.x + p.off[0].v, p.base.y + p.off[1].v + press, p.base.z + p.off[2].v);
      const op = p.op.v, show = op > 0.01;
      if (p.node.visible !== show) p.node.visible = show;
      if (SHELLS[k]) veils.forEach(function (o) { if (o.userData.inPart === k) o.userData.depth.visible = op > 0.3; });
      p.mats.forEach(function (mat) {
        const tr = op < 0.995 || mat.userData.blend;
        if (mat.transparent !== tr) { mat.transparent = tr; mat.depthWrite = !tr; mat.needsUpdate = true; }
        mat.opacity = (mat.userData.op == null ? 1 : mat.userData.op) * op;
      });
    });
    const want = chapter && !apart ? chapter.parts : [];
    const tint = chapter && chapter.kill ? AMBER : RED;
    Object.keys(rims).forEach(function (k) {
      const r = rims[k];
      r.s.t = want.indexOf(k) >= 0 ? 1 : 0;
      if (r.s.step(dt)) moving = true;
      r.uRim.value = r.s.v * (0.82 + 0.18 * Math.sin(now / 420));
      r.uRimColor.value.copy(tint);
    });
    if (led) led.emissive.copy(killed ? AMBER : RED);

    // the drag's coast after release
    if (!drag && Math.abs(inertia) > 0.5) { S.uaz.t += inertia * dt; S.uaz.v = S.uaz.t; inertia *= Math.pow(0.03, dt); moving = true; }
    if (view.spin && !apart && !drag) spinAz += view.spin * dt;

    // alive: a slow sway and float
    const t = now / 1000;
    pivot.rotation.z = S.flip.v * Math.PI;
    pivot.rotation.y = Math.sin(t * 0.37) * 0.022;
    pivot.position.y = centre.y + Math.sin(t * 0.8) * 0.0007 + Math.sin(S.flip.v * Math.PI) * 0.06;

    const sd = S.side.v;
    if (sd > 0.001) camera.setViewOffset(boxW, boxH, boxW * 0.13 * sd, boxH * 0.07 * sd, boxW, boxH);
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    const az = (S.az.v + S.uaz.v + spinAz) * DEG, el = Math.max(-80, Math.min(86, S.el.v + S.uel.v)) * DEG;
    const d = Math.max(NEAREST, S.dist.v / S.zoom.v);
    camera.position.set(S.tx.v + d * Math.cos(el) * Math.sin(az), S.ty.v + d * Math.sin(el), S.tz.v + d * Math.cos(el) * Math.cos(az));
    camera.lookAt(S.tx.v, S.ty.v, S.tz.v);
    if (S.px.v || S.py.v) { camera.translateX(S.px.v); camera.translateY(S.py.v); }
    const turning = S.flip.v * (1 - S.flip.v) * 4;
    shadow.material.opacity = LOOK[theme].shadow * (1 - Math.min(1, turning * 1.3));
    callout();
    return moving;
  }

  const callEl = box.querySelector('.d3-call'), tipEl = box.querySelector('.d3-tip-t');
  function callout() {
    if (!callEl) return;
    const k = chapter && !apart && chapter.call && chapter.parts[0];
    const g = k && groups[k];
    if (!g || drag) { callEl.classList.remove('show'); return; }
    tmpBox.makeEmpty();
    g.forEach(function (o) { if (o.visible && o.parent.visible) tmpBox.expandByObject(o); });
    if (tmpBox.isEmpty()) { callEl.classList.remove('show'); return; }
    tmpBox.getCenter(tmpV).project(camera);
    if (tmpV.z > 1) { callEl.classList.remove('show'); return; }
    const x = (tmpV.x * 0.5 + 0.5) * 100, y = (-tmpV.y * 0.5 + 0.5) * 100;
    callEl.style.setProperty('--x', Math.max(4, Math.min(96, x)).toFixed(2) + '%');
    callEl.style.setProperty('--y', Math.max(10, Math.min(94, y)).toFixed(2) + '%');
    callEl.classList.toggle('left', x > 62);
    callEl.classList.toggle('right', x < 38);
    if (tipEl.textContent !== chapter.call) tipEl.textContent = chapter.call;
    callEl.classList.add('show');
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now;
    const moving = step(dt, now);
    // when only the idle sway moves, draw every other frame
    frameSkip = !moving && !drag && now - lastInput > 1500 ? !frameSkip : false;
    if (!frameSkip) renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function request() {
    if (!model) return;
    const want = visible && !document.hidden && !manual;
    if (want !== running) live.run(want);
    if (want && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
    else if (!want && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  }

  /* ---- enlarged: zoom toward a point of the picture, and move it aside ---- */
  function goalDist(z) { return Math.max(NEAREST, S.dist.t / z); }
  function halfH(d) { return Math.tan(camera.fov * DEG / 2) * d; }
  function clampPan() {
    const m = 0.09 * (1 - 1 / S.zoom.t);              // no farther than the device's own edge, and none at rest
    S.px.t = Math.max(-m, Math.min(m, S.px.t)); S.py.t = Math.max(-m, Math.min(m, S.py.t));
  }
  // nx, ny: the point that stays put, -1..1 from the middle of the box
  function zoomTo(z, nx, ny, now) {
    z = Math.max(1, Math.min(ZMAX, Math.min(z, S.dist.t / NEAREST)));
    const k = halfH(goalDist(S.zoom.t)) - halfH(goalDist(z));
    S.px.t += (nx || 0) * k * camera.aspect; S.py.t += (ny || 0) * k;
    S.zoom.t = z;
    clampPan();
    if (now) { S.zoom.v = S.zoom.t; S.px.v = S.px.t; S.py.v = S.py.t; }
    lastInput = performance.now();
    box.classList.add('turned');
    request();
  }
  function pan(dx, dy) {                               // screen pixels
    const k = 2 * halfH(goalDist(S.zoom.t)) / Math.max(1, box.clientHeight);
    S.px.t -= dx * k; S.py.t += dy * k;
    clampPan();
    S.px.v = S.px.t; S.py.v = S.py.t;
  }
  function at(x, y) {
    const r = canvas.getBoundingClientRect();
    return [(x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2];
  }
  canvas.addEventListener('wheel', function (e) {
    if (!big) return;                                  // on the page the wheel scrolls the page
    e.preventDefault();
    const p = at(e.clientX, e.clientY), dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomTo(S.zoom.t * Math.exp(-Math.max(-120, Math.min(120, dy)) * (e.ctrlKey ? 0.01 : 0.0022)), p[0], p[1]);
  }, { passive: false });
  canvas.addEventListener('dblclick', function (e) {
    if (!big) return;
    const p = at(e.clientX, e.clientY);
    if (S.zoom.t > 1.05) { S.px.t = S.py.t = 0; zoomTo(1); } else zoomTo(2.6, p[0], p[1]);
  });
  const fingers = new Map();
  let pinch = null;
  function spread() {
    const f = Array.from(fingers.values());
    return { d: Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y) || 1, x: (f[0].x + f[1].x) / 2, y: (f[0].y + f[1].y) / 2 };
  }

  /* ---- the visitor's hands: drag to turn (on touch, sideways only, so the page still scrolls) ---- */
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (big && e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { drag = null; pinch = spread(); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* gone */ } return; }
      if (fingers.size > 2) return;
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), vx: 0 };
    inertia = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* already gone */ }
    box.classList.add('dragging');
    lastInput = performance.now();
    request();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) {
        const n = spread(), p = at(n.x, n.y);
        pan(n.x - pinch.x, n.y - pinch.y);
        zoomTo(S.zoom.t * n.d / pinch.d, p[0], p[1], true);
        pinch = n;
        return;
      }
    }
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (big && e.shiftKey) { pan(dx, dy); drag.vx = 0; drag.x = e.clientX; drag.y = e.clientY; lastInput = now; request(); return; }
    const turn = 0.4 / Math.sqrt(S.zoom.v);            // closer in, a drag turns it less
    S.uaz.t -= dx * turn; S.uaz.v = S.uaz.t;
    if (big || e.pointerType !== 'touch') { S.uel.t = Math.max(-70, Math.min(55, S.uel.t + dy * 0.3)); S.uel.v = S.uel.t; }
    drag.vx = -dx * turn / (Math.max(1, now - drag.t) / 1000);
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    lastInput = now;
    box.classList.add('turned');
  });
  function up(e) {
    if (fingers.delete(e.pointerId) && pinch) { pinch = null; fingers.clear(); box.classList.remove('dragging'); return; }
    if (!drag || e.pointerId !== drag.id) return;
    inertia = performance.now() - drag.t < 80 ? Math.max(-400, Math.min(400, drag.vx)) : 0;
    drag = null;
    box.classList.remove('dragging');
  }
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', function (e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') S.uaz.t += k === 'ArrowLeft' ? 15 : -15;
    else if (k === 'ArrowUp' || k === 'ArrowDown') S.uel.t = Math.max(-70, Math.min(55, S.uel.t + (k === 'ArrowUp' ? 10 : -10)));
    else if (big && (k === '+' || k === '=')) zoomTo(S.zoom.t * 1.35);
    else if (big && (k === '-' || k === '_')) zoomTo(S.zoom.t / 1.35);
    else if (k === 'Home' || k === '0') { S.uaz.t = 0; S.uel.t = 0; S.zoom.t = 1; S.px.t = 0; S.py.t = 0; }
    else return;
    e.preventDefault();
    lastInput = performance.now();
    box.classList.add('turned');
    request();
  });

  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    visible = es[es.length - 1].isIntersecting;        // a busy page gets several at once, the newest last
    request();
  }).observe(box);
  document.addEventListener('visibilitychange', request);
  if (window.ResizeObserver) new ResizeObserver(size).observe(box);
  else window.addEventListener('resize', size);

  function settleSpin() {
    if (!spinAz) return;
    let s = spinAz % 360;
    if (s > 180) s -= 360;
    S.uaz.v += s;
    spinAz = 0;
  }

  // a chapter can have several screens, one after another as it scrolls by; a tile below the tour can ask for one of them
  let pick = '';
  function screenAt(q) {
    const s = (chapter && chapter.s || 'home').split(' ');
    return pick && s.indexOf(pick) >= 0 ? pick : s[Math.min(s.length - 1, Math.floor(q * s.length))];
  }

  theme = opt.theme === 'light' ? 'light' : 'dark';
  const api = {
    canvas: canvas,
    // a chapter: {view, parts: [], call, s, kill}
    show: function (ch) {
      pick = ch.pick || '';
      chapter = ch;
      view = VIEWS[ch.view] || VIEWS.home;
      if (apart) { apart = false; if (opt.onApart) opt.onApart(false); }
      killed = false;
      S.uaz.t = 0; S.uel.t = 0; inertia = 0;
      if (!view.spin) settleSpin();
      wantScreen(screenAt(0));
      live.show(screenWant);
      live.radios(true);
      aim(true);
    },
    // how far the current chapter has scrolled (0..1): the kill switch flips past the middle
    progress: function (q) {
      const k = !!(chapter && chapter.kill && q > 0.42);
      if (k !== killed) {
        killed = k;
        if (k) wantScreen('killed');
        live.radios(!k);
        wantScreen(screenAt(q));
        request();
      }
      if (chapter && !pick && screenAt(q) !== screenWant) { wantScreen(screenAt(q)); live.show(screenWant); }
    },
    apart: function (on) {
      apart = !!on;
      settleSpin();
      aim(true);
      if (opt.onApart) opt.onApart(apart);
    },
    isApart: function () { return apart; },
    // enlarged or back on the page
    big: function (on) {
      big = !!on;
      drag = null; pinch = null; fingers.clear(); inertia = 0;
      box.classList.remove('dragging', 'turned');
      S.zoom.t = 1; S.px.t = 0; S.py.t = 0;
      size();
      request();
    },
    // the page's theme changed
    theme: function (t) {
      t = t === 'light' ? 'light' : 'dark';
      if (t === theme) return;
      theme = t;
      dress();
      request();
    },
    zoom: function (f) { zoomTo(S.zoom.t * f); },
    zoomed: function () { return S.zoom.t; },
    screen: function () { return { want: killed ? 'killed' : screenWant, have: screenHave, live: live.on, worker: !!live.worker }; },
    state: function () { return { view: Object.keys(VIEWS).find(function (k) { return VIEWS[k] === view; }), flip: S.flip.v, flipT: S.flip.t, apart: apart, parts: chapter && chapter.parts }; },
    // for screen recordings: stop the page's own clock and step it by hand
    manual: function (on) { manual = !!on; vnow = performance.now(); if (manual) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; } else request(); },
    tick: function (dt) { vnow += dt * 1000; step(dt, vnow); renderer.render(scene, camera); },
    // jump to where everything is going (for screenshots and tests)
    settle: function () {
      const now = performance.now() + 1e5;
      for (let i = 0; i < 400; i++) step(0.05, now + i * 50);
      renderer.render(scene, camera);
    },
    reset: function () {
      S.uaz.t = 0; S.uel.t = 0; inertia = 0;
      S.zoom.t = 1; S.px.t = 0; S.py.t = 0;
      settleSpin();
      apart = false;
      if (opt.onApart) opt.onApart(false);
      box.classList.remove('turned');
      aim(true);
    }
  };

  const draco = new DRACOLoader();
  draco.setDecoderPath(VENDOR + 'examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  api.ready = new Promise(function (resolve, reject) {
    loader.load(opt.url, function (gltf) {
      prepare(gltf);
      dress();
      draco.dispose();
      size();
      if (chapter) api.show(chapter); else aim(false);
      // start where the chapter is: no fly-in from nowhere
      for (const k in S) { S[k].v = S[k].t; S[k].vel = 0; }
      Object.keys(parts).forEach(function (k) {
        const p = parts[k];
        if (p.pending) { p.off[0].v = p.off[0].t = p.pending.off.x; p.off[1].v = p.off[1].t = p.pending.off.y;
          p.off[2].v = p.off[2].t = p.pending.off.z; p.op.v = p.op.t = p.pending.op; p.pending = null; }
      });
      S.scr.v = 1;
      renderer.compile(scene, camera);
      request();
      setTimeout(live.start, 400);
      resolve(api);
    }, function (e) {
      if (opt.onProgress && e.lengthComputable) opt.onProgress(e.loaded / e.total);
    }, reject);
  });
  return api;
}
