import { useEffect, useRef } from "react";
import * as THREE from "three";

const TAU = Math.PI * 2;
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => { const x = clamp(n); return x * x * (3 - 2 * x); };
const mix = (a, b, x) => a + (b - a) * x;
const CYAN = 0x36c8fa;
const CRIMSON = 0xff233d;

// An extruded, chamfered annular panel. Its local origin is its centre of mass,
// allowing each physical panel to turn and travel independently.
function panelGeometry(inner, outer, span, depth, facets = 6, bevel = .027) {
  const shape = new THREE.Shape();
  const centre = (inner + outer) / 2;
  for (let i = 0; i <= facets; i++) {
    const angle = mix(-span / 2, span / 2, i / facets);
    const x = outer * Math.cos(angle) - centre;
    const y = outer * Math.sin(angle);
    i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
  }
  for (let i = facets; i >= 0; i--) {
    const angle = mix(-span / 2, span / 2, i / facets);
    shape.lineTo(inner * Math.cos(angle) - centre, inner * Math.sin(angle));
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 1, steps: 1, curveSegments: 3,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function polygonPlate(sides, radius, depth, offset = Math.PI / 2, bevel = .045) {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const angle = offset + i * TAU / sides;
    const x = radius * Math.cos(angle), y = radius * Math.sin(angle);
    i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const instance = new THREE.Mesh(geometry, material);
  instance.position.set(x, y, z);
  parent.add(instance);
  return instance;
}

function materials(red) {
  const color = red ? CRIMSON : CYAN;
  return {
    casing: new THREE.MeshStandardMaterial({ color: 0x0b121a, metalness: .92, roughness: .34 }),
    panel: new THREE.MeshStandardMaterial({ color: red ? 0x191c25 : 0x17303b, metalness: .87, roughness: .30 }),
    nickel: new THREE.MeshStandardMaterial({ color: 0xa4afb9, metalness: .95, roughness: .28 }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x070c12, metalness: .65, roughness: .50 }),
    lens: new THREE.MeshStandardMaterial({
      color: red ? 0x2d020a : 0x083244, metalness: .45, roughness: .25,
      emissive: color, emissiveIntensity: .14,
    }),
    glow: new THREE.MeshStandardMaterial({
      color: red ? 0x53060c : 0x083d4b, emissive: color, emissiveIntensity: .90, roughness: .35, metalness: .20, toneMapped: false,
    }),
    trace: new THREE.MeshBasicMaterial({ color: red ? 0xff3a54 : 0x59e8ff, toneMapped: false }),
    dim: new THREE.MeshStandardMaterial({
      color: 0x111e29, emissive: color, emissiveIntensity: .38, roughness: .25, metalness: .7,
    }),
  };
}

function makeRing(parent, list, batches, mats, spec, red) {
  const { count, inner, outer, depth, z, variant, offset = 0 } = spec;
  const spacing = TAU / count;
  const span = spacing * (red ? .87 : .88);
  const radius = (inner + outer) / 2;
  const mid = outer - inner;
  const sides = red && count <= 6 ? 1 : red ? 2 : 6;
  const shell = panelGeometry(inner, outer, span, depth, sides);
  const insetInner = inner + mid * .20;
  const insetOuter = outer - mid * .20;
  const insert = panelGeometry(insetInner, insetOuter, span * .72, .052, sides, .014);
  insert.translate(0, 0, depth / 2 + .029);
  const traceInner = variant === "outer" ? outer - mid * .22 : inner + mid * .12;
  const traceOuter = traceInner + mid * .13;
  const tracer = panelGeometry(traceInner, traceOuter, span * .74, .027, sides, .008);
  tracer.translate((traceInner + traceOuter) / 2 - radius, 0, depth / 2 + .064);
  const railInner = variant === "outer" ? inner + mid * .08 : outer - mid * .12;
  const railOuter = railInner + mid * .06;
  const rail = panelGeometry(railInner, railOuter, span * .90, .025, sides, .006);
  rail.translate((railInner + railOuter) / 2 - radius, 0, depth / 2 + .036);

  // All matching pieces are instances of the same mesh geometry. This keeps
  // the full 3D scene at a handful of draw calls per ring (including mobile).
  const instances = (geometry, material) => {
    const instanced = new THREE.InstancedMesh(geometry, material, count);
    instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instanced.frustumCulled = false;
    parent.add(instanced);
    return instanced;
  };
  const meshes = [
    instances(shell, mats.casing),
    instances(insert, variant === "outer" ? mats.panel : mats.graphite),
    instances(tracer, variant === "middle" ? mats.trace : mats.glow),
    instances(rail, mats.dim),
  ];
  if (variant === "outer") {
    const y = radius * Math.sin(span * .28);
    const boltTop = new THREE.CylinderGeometry(.046, .055, .055, 6);
    boltTop.rotateX(Math.PI / 2);
    boltTop.translate(-.045, y, depth / 2 + .067);
    const boltBottom = boltTop.clone();
    boltBottom.translate(0, -2 * y, 0);
    meshes.push(instances(boltTop, mats.nickel), instances(boltBottom, mats.nickel));
  }

  const objects = [];
  for (let i = 0; i < count; i++) {
    const angle = offset + i * spacing;
    const piece = new THREE.Object3D();
    piece.position.set(radius * Math.cos(angle), radius * Math.sin(angle), z);
    piece.rotation.z = angle;
    objects.push(piece);
    list.push({ object: piece, angle, radius, z, order: i / count,
      spin: (i % 2 === 0 ? 1 : -1), row: variant });
  }
  batches.push({ objects, meshes });
}

function flushCore(core) {
  if (!core.group.visible) return;
  for (const { objects, meshes } of core.batches) {
    objects.forEach((object, index) => {
      object.updateMatrix();
      for (const instanced of meshes) instanced.setMatrixAt(index, object.matrix);
    });
    for (const instanced of meshes) instanced.instanceMatrix.needsUpdate = true;
  }
}

function makeCore(scene, red) {
  const group = new THREE.Group();
  scene.add(group);
  const mats = materials(red);
  const pieces = [], batches = [];
  // Six angular outer plates for the takeover; twelve machined arcs for recovery.
  makeRing(group, pieces, batches, mats,
    { count: red ? 6 : 12, inner: 2.38, outer: 2.91, depth: .30, z: 0, variant: "outer" }, red);
  makeRing(group, pieces, batches, mats,
    { count: red ? 12 : 18, inner: 2.04, outer: 2.33, depth: .20, z: .11, variant: "middle", offset: red ? Math.PI / 12 : 0 }, red);
  makeRing(group, pieces, batches, mats,
    { count: red ? 6 : 12, inner: 1.59, outer: 1.99, depth: .25, z: .19, variant: "inner", offset: red ? 0 : Math.PI / 12 }, red);
  makeRing(group, pieces, batches, mats,
    { count: red ? 6 : 12, inner: 1.37, outer: 1.52, depth: .22, z: .28, variant: "inner" }, red);

  // Real, raised geometry with a recessed luminous lens, not a flat icon.
  const centre = new THREE.Group();
  const casing = polygonPlate(6, 1.30, .32, 0);
  mesh(casing, mats.casing, centre, 0, 0, .04);
  mesh(polygonPlate(6, 1.19, .08, 0, .018), mats.glow, centre, 0, 0, .23);
  mesh(polygonPlate(6, 1.11, .065, 0, .018), mats.graphite, centre, 0, 0, .29);
  const emblemRotation = red ? Math.PI / 2 : -Math.PI / 2;
  mesh(polygonPlate(3, .90, .09, emblemRotation, .025), mats.glow, centre, 0, 0, .36);
  mesh(polygonPlate(3, .69, .10, emblemRotation, .02), mats.lens, centre, 0, 0, .43);
  // Crowned optical edge with an illuminated central inset.
  mesh(polygonPlate(3, .43, .04, emblemRotation, .015), mats.dim, centre, 0, 0, .50);
  group.add(centre);
  return { group, pieces, batches, centre, mats };
}

function departing(core, progress, direction) {
  const phase = smooth((progress - .035) / .48);
  core.group.visible = progress < .61;
  for (const part of core.pieces) {
    const { object, angle, radius, z, order, spin, row } = part;
    const travel = smooth((progress - order * .085 - .045) / .48);
    const gone = smooth((progress - .39 - order * .08) / .18);
    const theta = angle + direction * travel * (1.28 + (row === "middle" ? .32 : 0));
    const radial = radius + travel * (.9 + (row === "outer" ? .39 : 0));
    object.position.set(radial * Math.cos(theta), radial * Math.sin(theta),
      z + travel * (1.46 * Math.sin(angle * 2 + .7) - .75));
    object.rotation.set(
      spin * travel * (1.10 + .24 * Math.sin(angle)),
      direction * travel * 2.35,
      theta + spin * travel * 1.45
    );
    object.scale.setScalar(Math.max(.001, 1 - gone));
  }
  const hubExit = smooth((progress - .15) / .32);
  core.centre.visible = hubExit < 1;
  core.mats.lens.emissiveIntensity = .14;
  core.centre.scale.setScalar(Math.max(.001, 1 - hubExit));
  core.centre.rotation.set(direction * hubExit * 1.2, direction * hubExit * 1.9, hubExit * 1.6);
  core.centre.position.z = 1.65 * hubExit;
  core.mats.glow.emissiveIntensity = .90 + .42 * phase;
}

function arriving(core, progress, direction) {
  core.group.visible = progress > .28;
  for (const part of core.pieces) {
    const { object, angle, radius, z, order, spin, row } = part;
    // Outer plates lock after the inner power conduits.
    const rowDelay = row === "outer" ? .055 : row === "middle" ? .025 : 0;
    const reveal = smooth((progress - .28 - order * .07 - rowDelay) / .13);
    const settle = smooth((progress - .32 - order * .08 - rowDelay) / .43);
    const debt = 1 - settle;
    const theta = angle - direction * debt * (1.57 + .27 * Math.sin(angle));
    const radial = radius + debt * (1.06 + (row === "outer" ? .28 : .05));
    object.position.set(radial * Math.cos(theta), radial * Math.sin(theta),
      z + debt * (1.25 * Math.cos(angle * 2 + .8) + .4));
    object.rotation.set(
      spin * debt * -1.46,
      direction * debt * -2.48,
      theta - spin * debt * 1.12
    );
    object.scale.setScalar(Math.max(.001, reveal));
    object.visible = reveal > .002;
  }
  const hub = smooth((progress - .44) / .29);
  core.centre.visible = hub > .001;
  core.centre.scale.setScalar(Math.max(.001, hub));
  core.centre.position.z = -1.2 * (1 - hub);
  core.centre.rotation.set((1 - hub) * -.96, direction * (1 - hub) * 1.92, direction * (1 - hub) * Math.PI);
  const pulse = Math.exp(-Math.pow((progress - .80) * 13, 2));
  core.mats.glow.emissiveIntensity = .90 + .55 * pulse;
  core.mats.lens.emissiveIntensity = .11 + .44 * pulse;
}

function makeDust(parent, count, sourceColor, targetColor) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const metal = new THREE.MeshStandardMaterial({ color: 0xd6e6f4, metalness: .82, roughness: .28,
    emissive: 0x0a1018, emissiveIntensity: .25 });
  const sparks = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const plates = new THREE.InstancedMesh(geometry, metal, count);
  const lights = new THREE.InstancedMesh(geometry, sparks, Math.floor(count * .6));
  plates.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lights.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  plates.frustumCulled = false; lights.frustumCulled = false;
  parent.add(plates, lights);
  const temp = new THREE.Object3D();
  const from = new THREE.Color(sourceColor), to = new THREE.Color(targetColor), shade = new THREE.Color();
  // Fixed low-discrepancy seeds: deterministic shape, with no per-frame random churn.
  const seed = (i, shift) => {
    const v = Math.sin((i + 1) * 12.9898 + shift * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const data = Array.from({length: count}, (_, i) => ({
    angle: seed(i, 1) * TAU, radius: 1.38 + seed(i, 2) * 1.49,
    twist: .85 + seed(i, 3) * 2.10, offset: seed(i, 4) * .19,
    scale: .035 + seed(i, 5) * .095, lift: seed(i, 6) * 2 - 1,
    metallic: .65 + seed(i, 7) * .35,
  }));
  for (let i = 0; i < count; i++) {
    plates.setColorAt(i, from);
    if (i < lights.count) lights.setColorAt(i, from);
  }
  return {
    setColors(sourceColor, targetColor) { from.set(sourceColor); to.set(targetColor); },
    update(progress, direction) {
      plates.visible = lights.visible = progress > .055 && progress < .89;
      if (!plates.visible) return;
      for (let i = 0; i < count; i++) {
        const d = data[i];
        const travel = smooth((progress - .04 - d.offset * .28) / .36);
        const lock = smooth((progress - .42 - d.offset * .22) / .40);
        const envelope = Math.sin(Math.PI * clamp((progress - .035) / .86));
        const radians = d.angle + direction * d.twist * travel - direction * 1.4 * lock;
        const radial = d.radius + envelope * (1.15 + .38 * d.lift) + .10 * Math.sin(d.angle * 3 + progress * 13);
        const z = envelope * (1.85 * d.lift + .46 * Math.sin(radians * 2));
        const colourMix = smooth((progress - .20 - d.offset) / .34);
        shade.copy(from).lerp(to, colourMix).multiplyScalar(d.metallic);
        const visible = smooth((progress - .06 - d.offset * .28) / .14) *
          (1 - smooth((progress - .72 - d.offset * .25) / .15));
        const scale = Math.max(.0001, d.scale * visible);
        temp.position.set(radial * Math.cos(radians), radial * Math.sin(radians), z);
        temp.rotation.set(radians * .7 + progress * 7 * d.lift, progress * 7 * direction, radians + progress * 11);
        temp.scale.set(scale * 1.65, scale * .72, scale * .45);
        temp.updateMatrix();
        plates.setMatrixAt(i, temp.matrix); plates.setColorAt(i, shade);
        if (i < lights.count) {
          temp.position.z += .05;
          temp.scale.set(scale * .23, scale * .35, scale * .22);
          temp.updateMatrix();
          lights.setMatrixAt(i, temp.matrix); lights.setColorAt(i, shade);
        }
      }
      plates.instanceMatrix.needsUpdate = true; lights.instanceMatrix.needsUpdate = true;
      plates.instanceColor.needsUpdate = true; lights.instanceColor.needsUpdate = true;
    },
  };
}

function disposeScene(scene) {
  const geometries = new Set(), materials = new Set();
  scene.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
    else if (object.material) materials.add(object.material);
    if (object.isInstancedMesh) object.dispose();
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

function studioTexture() {
  // Procedural equirectangular studio reflection: soft rectangular light banks
  // and a dark room. Precomputing texels saves several scene render passes.
  const width = 128, height = 64;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = (y + .5) / height;
    for (let x = 0; x < width; x++) {
      const u = (x + .5) / width;
      const wrap = (a, b) => Math.min(Math.abs(a-b), 1-Math.abs(a-b));
      const bank = (cx, cy, sx, sy) => Math.exp(-Math.pow(wrap(u,cx)/sx,4)-Math.pow((v-cy)/sy,4));
      const brightness = Math.min(255, 22 + 180 * bank(.19,.27,.10,.16) +
        135 * bank(.64,.40,.12,.11) + 80 * bank(.88,.59,.08,.18) + 25 * Math.sin(v*Math.PI));
      const k = (y * width + x) * 4;
      data[k] = Math.round(brightness*.93); data[k+1] = Math.round(brightness*.97);
      data[k+2] = Math.round(brightness); data[k+3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}

function makeHalo(scene, color) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: .9 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec2 vUv; uniform vec3 tint; uniform float strength;
      void main(){
        float r=length(vUv-.5)*2.0;
        float outer=exp(-pow((r-.69)*8.0,2.0))*.20;
        float inner=exp(-pow(r*2.8,2.0))*.12;
        float border=exp(-pow((r-.81)*35.0,2.0))*.08;
        float a=(outer+inner+border)*(1.0-smoothstep(.79,1.0,r))*strength;
        gl_FragColor=vec4(tint,a);
      }`
  });
  const halo = mesh(new THREE.PlaneGeometry(8.9, 8.9), material, scene, 0, 0, -2.0);
  halo.renderOrder = -10;
  return { halo, material };
}

/**
 * True perspective scene: extruded beveled metal, emissive elements, and
 * depth-sorted 3D fragments travelling along independently rotating paths.
 * No fetches, textures or audio: all geometry and light are local/procedural.
 */
export default function CinematicReactor3D({
  target, duration = 2600, active = false, transitionId = 0, onUnavailable, onReady, onLocked,
}) {
  const canvasRef = useRef(null);
  const controllerRef = useRef(null);
  // Read the latest props without rebuilding the renderer or capturing stale callbacks.
  const propsRef = useRef(null);
  propsRef.current = { target, duration, active, transitionId, onUnavailable, onReady, onLocked };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer, scene, observer, frame, environment, pmrem, camera, group;
    let blueCore, redCore, fragments, halo, rim, accent, fitDistance = 12, software = false;
    let disposed = false, unavailable = false, initialized = false, warmPromise;
    let run = null, idle, idleKind;
    const from = new THREE.Color(), to = new THREE.Color(), tint = new THREE.Color();

    function current(candidate) {
      const props = propsRef.current;
      return !disposed && run === candidate && !!props.active && props.transitionId === candidate.id;
    }
    function cancelFrame() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
    }
    function cancelIdle() {
      if (idle === undefined) return;
      if (idleKind === "idle") window.cancelIdleCallback?.(idle);
      else window.clearTimeout(idle);
      idle = undefined;
    }
    function notifyUnavailable(candidate) {
      if (!candidate || !current(candidate) || candidate.failed) return;
      candidate.failed = true;
      propsRef.current.onUnavailable?.();
    }
    function fail() {
      unavailable = true;
      cancelFrame();
      canvas.dataset.renderer = "unavailable";
      canvas.dataset.stage = "unavailable";
      notifyUnavailable(run);
    }
    const lost = event => {
      event.preventDefault();
      fail();
    };
    function resize() {
      if (disposed || unavailable || !renderer || !camera) return;
      const box = canvas.getBoundingClientRect();
      // Mounting while display:none is allowed; don't allocate a large buffer
      // before activation. The real measured viewport is used at the first switch.
      const width = Math.round(box.width);
      const height = Math.round(box.height);
      if (width < 2 || height < 2) return;
      const budget = software ? (width < 700 ? 175_000 : 450_000) : 1_450_000;
      const cap = Math.sqrt(budget / (width * height));
      const pixelRatio = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.4 : 1.65, Math.max(.35, cap));
      if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
      const size = renderer.getSize(new THREE.Vector2());
      if (size.x !== width || size.y !== height) renderer.setSize(width, height, false);
      camera.aspect = width / height;
      fitDistance = 3.62 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(camera.aspect, 1) * .90);
      camera.position.set(0, 0, fitDistance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    }
    function releaseRenderer() {
      observer?.disconnect();
      observer = undefined;
      canvas.removeEventListener("webglcontextlost", lost);
      if (scene) { scene.environment = null; disposeScene(scene); scene = null; }
      environment?.dispose(); environment = undefined;
      pmrem?.dispose(); pmrem = undefined;
      renderer?.dispose(); renderer = undefined;
    }

    function initialize() {
      if (disposed || unavailable || initialized) return;
      cancelIdle();
      try {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          fail();
          return;
        }
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true,
          powerPreference: "high-performance", failIfMajorPerformanceCaveat: true, preserveDrawingBuffer: false });
        // Reject explicit software rendering before generating reflection maps,
        // compiling scene shaders, allocating geometry or starting any animation.
        // This local hardware check is never transmitted or stored.
        const gl = renderer.getContext();
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        software = /swiftshader|software|llvmpipe|microsoft basic render|lavapipe/i.test(String(gpu));
        if (software) throw new Error("Software-only WebGL is unavailable for the cinematic scene");
        canvas.addEventListener("webglcontextlost", lost);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.03;
        // Tiny initial framebuffer; geometry/program prewarming does not need
        // a full-screen surface. It is expanded only when a transition begins.
        renderer.setPixelRatio(1);
        renderer.setSize(16, 16, false);

        scene = new THREE.Scene();
        pmrem = new THREE.PMREMGenerator(renderer);
        const studio = studioTexture();
        try { environment = pmrem.fromEquirectangular(studio); }
        finally { studio.dispose(); }
        scene.environment = environment.texture;
        scene.environmentIntensity = .60;

        camera = new THREE.PerspectiveCamera(37, 1, .1, 100);
        camera.position.set(0, 0, fitDistance);
        camera.lookAt(0, 0, 0);
        group = new THREE.Group();
        scene.add(group);
        // Both complete structural assemblies and all fragment geometries are
        // created only once. Direction is selected per activation.
        blueCore = makeCore(group, false);
        redCore = makeCore(group, true);
        ({ material: halo } = makeHalo(scene, CYAN));
        const initialWidth = canvas.getBoundingClientRect().width || window.innerWidth || 390;
        fragments = makeDust(group, initialWidth < 700 ? 110 : 175, CYAN, CRIMSON);

        scene.add(new THREE.HemisphereLight(0xc4ebff, 0x202434, 1.15));
        const key = new THREE.DirectionalLight(0xeaf9ff, 2.1);
        key.position.set(3.4, 4.2, 6.5); scene.add(key);
        const fill = new THREE.DirectionalLight(0x8aa7d8, .80);
        fill.position.set(-4, -2, 3); scene.add(fill);
        rim = new THREE.PointLight(CYAN, 29, 11, 2);
        rim.position.set(-2.5, 1.1, -2.7); scene.add(rim);
        accent = new THREE.PointLight(CRIMSON, 16, 10, 2);
        accent.position.set(1.9, -2.1, 2.9); scene.add(accent);

        // Compile all materials while the component is idle. This is a one-time
        // job; there is no persistent requestAnimationFrame loop while hidden.
        // Both models and dust initially visible to compile every material variant.
        const warm = renderer.compileAsync(scene, camera);
        warmPromise = Promise.resolve(warm).then(() => {
          if (!disposed && !unavailable && !run) canvas.dataset.renderer = "standby";
        }).catch(() => {
          if (!disposed) { fail(); releaseRenderer(); }
        });
        observer = new ResizeObserver(() => {
          if (run && current(run)) resize();
        });
        observer.observe(canvas);
        initialized = true;
        canvas.dataset.initializations = "1";
        if (!run) canvas.dataset.renderer = "preparing";
      } catch {
        fail();
        releaseRenderer();
      }
    }

    function animate(candidate) {
      if (!current(candidate) || unavailable) return;
      try {
        const elapsed = candidate.started === undefined ? 0 : performance.now() - candidate.started;
        const raw = clamp(elapsed / candidate.flight);
        const turn = smooth(raw);
        const sweep = Math.sin(Math.PI * turn);
        const yaw = candidate.direction * Math.sin(Math.PI * turn) * 1.08;
        const pitch = -.11 + Math.sin(turn * TAU) * .50 * sweep;
        group.rotation.set(pitch, yaw, candidate.direction * TAU * turn);
        group.scale.setScalar(1 + .055 * sweep);
        camera.position.z = fitDistance * (1 - .055 * sweep);
        departing(candidate.source, raw, candidate.direction);
        arriving(candidate.destination, raw, candidate.direction);
        flushCore(candidate.source); flushCore(candidate.destination);
        fragments.update(raw, candidate.direction);
        const exchange = smooth((raw - .25) / .40);
        tint.copy(from).lerp(to, exchange);
        rim.color.copy(tint);
        rim.intensity = 24 + 22 * sweep;
        accent.intensity = 14 + 14 * sweep;
        halo.uniforms.tint.value.copy(tint);
        halo.uniforms.strength.value = .85 + .75 * sweep;
        renderer.render(scene, camera);
        if (!current(candidate)) return;
        // Clock starts only after a successful first frame. Rapid reversal
        // invalidates the prior run before it can issue ready/locked callbacks.
        if (candidate.started === undefined) {
          candidate.started = performance.now();
          canvas.dataset.renderer = "webgl";
          canvas.dataset.stage = "departure";
          propsRef.current.onReady?.();
        }
        candidate.frames++;
        if (candidate.frames < 3 || candidate.frames % 8 === 0 || raw === 1) {
          canvas.dataset.frames = String(candidate.frames);
          canvas.dataset.stage = raw < .30 ? "departure" : raw < .66 ? "flight" : raw < 1 ? "rebuild" : "locked";
        }
        if (raw === 1 && !candidate.locked) {
          candidate.locked = true;
          propsRef.current.onLocked?.();
        }
        if (elapsed < candidate.total && current(candidate)) {
          frame = requestAnimationFrame(() => animate(candidate));
        } else {
          frame = undefined;
        }
      } catch {
        fail();
      }
    }

    function stop() {
      cancelFrame();
      run = null;
      canvas.dataset.active = "false";
      if (!unavailable) canvas.dataset.stage = "idle";
    }

    function start(props) {
      stop();
      const total = Math.max(800, Number(props.duration) || 2600);
      const candidate = {
        id: props.transitionId, target: !!props.target, total,
        flight: Math.max(400, total - Math.min(450, total * .18)),
        direction: props.target ? -1 : 1,
        started: undefined, locked: false, failed: false, frames: 0,
      };
      run = candidate;
      canvas.dataset.active = "true";
      canvas.dataset.transitionId = String(candidate.id);
      canvas.dataset.frames = "0";
      canvas.dataset.renderer = "preparing";
      canvas.dataset.stage = "preparing";
      if (unavailable || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        canvas.dataset.renderer = "unavailable";
        canvas.dataset.stage = "unavailable";
        notifyUnavailable(candidate);
        return;
      }
      initialize();
      if (unavailable || !renderer || !current(candidate)) return;
      // New source/target pointers reset their poses analytically at t=0;
      // a half-finished previous direction cannot leak geometry into this one.
      candidate.source = candidate.target ? blueCore : redCore;
      candidate.destination = candidate.target ? redCore : blueCore;
      const sourceColor = candidate.target ? CYAN : CRIMSON;
      const destColor = candidate.target ? CRIMSON : CYAN;
      from.set(sourceColor); to.set(destColor);
      accent.color.set(destColor);
      fragments.setColors(sourceColor, destColor);
      const begin = () => {
        if (!current(candidate) || unavailable) return;
        resize();
        canvas.dataset.stage = "preparing";
        frame = requestAnimationFrame(() => animate(candidate));
      };
      // Wait for the shared shader compile to complete on a first switch;
      // all later switches reuse the resolved promise, renderer and GPU buffers.
      Promise.resolve(warmPromise).then(begin);
    }

    const controller = { start, stop };
    controllerRef.current = controller;
    // Prewarm only when the dashboard has idle time; a user-requested first
    // switch immediately starts the very same initialization if necessary.
    if (typeof window.requestIdleCallback === "function") {
      idleKind = "idle";
      idle = window.requestIdleCallback(() => { idle = undefined; initialize(); }, { timeout: 1600 });
    } else {
      idleKind = "timeout";
      idle = window.setTimeout(() => { idle = undefined; initialize(); }, 240);
    }

    return () => {
      disposed = true;
      cancelIdle();
      stop();
      if (controllerRef.current === controller) controllerRef.current = null;
      releaseRenderer();
    };
  }, []);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (active) controller.start(propsRef.current);
    else controller.stop();
    return () => controller.stop();
  }, [active, transitionId]);

  return <canvas ref={canvasRef} className="cinematic-reactor-3d" aria-hidden="true"
    data-renderer="initializing" data-active="false" style={{ display: "block", width: "100%", height: "100%", pointerEvents: "none" }} />;
}
