// Extracted and modularized from ULTRON_Orb_Blue_AutoHide.html (MIT License - Sagar Tamang / ULTRON Orb UI)
export function createOrbScene(container, deps) {
  const { THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass } = deps;

  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  const HOME_POSITION = new THREE.Vector3(0, 0.42, 5.85);
  const MIN_DISTANCE = 1.6;
  const MAX_DISTANCE = 18;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 500);
  camera.position.copy(HOME_POSITION);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  let nativePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setSize(width, height);
  renderer.setPixelRatio(nativePixelRatio);
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.84;
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 1.45, 0.4, 0.2);
  composer.addPass(bloom);

  const chromaticShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uIntensity: { value: 0.0028 },
      uGold: { value: 0 },
      uRed: { value: 0 },
      uSignal: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime, uIntensity, uGold, uRed, uSignal;
      varying vec2 vUv;
      void main() {
        vec2 dir = vUv - vec2(0.5);
        float d = length(dir);
        float offset = uIntensity * d;
        float flicker = 1.0 + 0.018 * sin(uTime * 30.0) * sin(uTime * 7.3);
        vec4 cr = texture2D(tDiffuse, vUv + dir * offset);
        vec4 cg = texture2D(tDiffuse, vUv);
        vec4 cb = texture2D(tDiffuse, vUv - dir * offset * 0.5);
        gl_FragColor = vec4(cr.r, cg.g, cb.b, 1.0) * flicker;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.94, 1.0, 1.06), 0.3);
        vec3 c = gl_FragColor.rgb;
        float signal = smoothstep(.12, .55, (c.r - c.b) / max(.0001, max(c.r, c.b)));
        vec3 signalRed = vec3(c.r, c.r * .045, c.r * .025);
        float power = max(c.r, max(c.g, c.b));
        float neutral = clamp(min(c.r, min(c.g, c.b)) / max(power, .00001), 0., 1.);
        vec3 gold = power * mix(vec3(1., .66, .035), vec3(1., .94, .65), neutral * .8);
        vec3 red = power * mix(vec3(1., .018, .032), vec3(1., .38, .29), neutral * .7);
        gl_FragColor.rgb = mix(c * max(0., 1. - uGold - uRed) + gold * uGold + red * uRed, signalRed, signal * uSignal);
      }
    `
  };
  const chromaticPass = new ShaderPass(chromaticShader);
  composer.addPass(chromaticPass);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.045;
  controls.minDistance = MIN_DISTANCE;
  controls.maxDistance = MAX_DISTANCE;
  controls.enablePan = false;
  controls.enableZoom = false; // keep page scroll smooth

  const C_BRIGHT = 0x63b3ff;
  const C_MID = 0x348fe8;
  const C_DIM = 0x285b91;
  const C_FAINT = 0x183957;
  const C_HOT = 0xc3e6ff;

  const orbGroup = new THREE.Group();
  scene.add(orbGroup);

  function lineMat(color, opacity = 1) {
    return new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
  }

  function latRing(radius, lat, segs = 120) {
    const r = radius * Math.cos(lat);
    const y = radius * Math.sin(lat);
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }

  function meridian(radius, lon, segs = 120) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const lat = (i / segs) * Math.PI - Math.PI / 2;
      pts.push(new THREE.Vector3(
        radius * Math.cos(lat) * Math.cos(lon),
        radius * Math.sin(lat),
        radius * Math.cos(lat) * Math.sin(lon)
      ));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }

  // LAYER 1: OUTER SHELL
  const outerShell = new THREE.Group();
  const R1 = 2.0;
  for (let i = -15; i <= 15; i++) {
    const lat = (i / 15) * (Math.PI / 2) * 0.95;
    outerShell.add(new THREE.Line(latRing(R1, lat), lineMat(i % 3 === 0 ? C_MID : C_FAINT, i % 3 === 0 ? 0.5 : 0.12)));
  }
  for (let i = 0; i < 24; i++) {
    const lon = (i / 24) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    outerShell.add(new THREE.Line(meridian(R1, lon), lineMat(isMajor ? C_MID : C_FAINT, isMajor ? 0.6 : 0.1)));
  }
  const CROSS_LINES = 18, CROSS_SPREAD = 0.25;
  for (let i = 0; i < 4; i++) {
    const lon = (i / 4) * Math.PI * 2;
    for (let j = 0; j < CROSS_LINES; j++) {
      const t = (j / (CROSS_LINES - 1)) * 2 - 1;
      const offset = (t * CROSS_SPREAD) / 2;
      const falloff = 1 - Math.abs(t) * 0.7;
      outerShell.add(new THREE.Line(meridian(R1, lon + offset, 200), lineMat(Math.abs(t) < 0.3 ? C_BRIGHT : C_MID, 0.85 * falloff)));
    }
  }
  const EQ_LINES = 20, EQ_SPREAD = 0.35;
  for (let j = 0; j < EQ_LINES; j++) {
    const t = (j / (EQ_LINES - 1)) * 2 - 1;
    const offset = (t * EQ_SPREAD) / 2;
    const falloff = 1 - Math.abs(t) * 0.65;
    outerShell.add(new THREE.Line(latRing(R1, offset, 200), lineMat(Math.abs(t) < 0.3 ? C_BRIGHT : C_MID, 0.8 * falloff)));
  }
  orbGroup.add(outerShell);

  const pulseU = { uClock: { value: 0 }, uPower: { value: 0 }, uGold: { value: 0 } };
  const pulsePositions = [], pulseDistance = [], pulseSeed = [];
  outerShell.children.forEach((line, i) => {
    if (i % 3 !== 0) return;
    const a = line.geometry.attributes.position;
    let d = 0;
    const phase = (i * 0.61803398875) % 1;
    for (let j = 1; j < a.count; j++) {
      const x = a.getX(j - 1), y = a.getY(j - 1), z = a.getZ(j - 1);
      const X = a.getX(j), Y = a.getY(j), Z = a.getZ(j);
      const step = Math.hypot(X - x, Y - y, Z - z);
      pulsePositions.push(x, y, z, X, Y, Z);
      pulseDistance.push(d, d + step);
      pulseSeed.push(phase, phase);
      d += step;
    }
  });
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute("position", new THREE.Float32BufferAttribute(pulsePositions, 3));
  pulseGeo.setAttribute("aDistance", new THREE.Float32BufferAttribute(pulseDistance, 1));
  pulseGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(pulseSeed, 1));
  const pulseMat = new THREE.ShaderMaterial({
    uniforms: pulseU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aDistance,aSeed;varying float vD,vS;void main(){vD=aDistance;vS=aSeed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uClock,uPower,uGold;varying float vD,vS;void main(){float q=fract(vD*.42-uClock*2.15+vS);float f=exp(-q*21.)+.34*exp(-q*6.);vec3 c=mix(vec3(1.,.018,.022),vec3(.26,.72,1.),uGold);gl_FragColor=vec4(c,f*uPower);}`
  });
  const pulseMesh = new THREE.LineSegments(pulseGeo, pulseMat);
  pulseMesh.visible = false;
  outerShell.add(pulseMesh);

  // LAYER 2: GRID PANELS
  const panelGroup = new THREE.Group();
  function createSpherePanel(latCenter, lonCenter, latSpan, lonSpan, radius, divisions = 4) {
    const group = new THREE.Group();
    const mat = lineMat(C_DIM, 0.25);
    for (let i = 0; i <= divisions; i++) {
      const lat = latCenter - latSpan / 2 + (i / divisions) * latSpan;
      const pts = [];
      for (let j = 0; j <= divisions * 4; j++) {
        const lon = lonCenter - lonSpan / 2 + (j / (divisions * 4)) * lonSpan;
        pts.push(new THREE.Vector3(radius * Math.cos(lat) * Math.cos(lon), radius * Math.sin(lat), radius * Math.cos(lat) * Math.sin(lon)));
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
    for (let j = 0; j <= divisions; j++) {
      const lon = lonCenter - lonSpan / 2 + (j / divisions) * lonSpan;
      const pts = [];
      for (let i = 0; i <= divisions * 4; i++) {
        const lat = latCenter - latSpan / 2 + (i / (divisions * 4)) * latSpan;
        pts.push(new THREE.Vector3(radius * Math.cos(lat) * Math.cos(lon), radius * Math.sin(lat), radius * Math.cos(lat) * Math.sin(lon)));
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
    return group;
  }
  for (let i = 0; i < 30; i++) {
    const lat = (Math.random() - 0.5) * Math.PI * 0.8;
    const lon = Math.random() * Math.PI * 2;
    const size = 0.15 + Math.random() * 0.25;
    panelGroup.add(createSpherePanel(lat, lon, size, size, R1 + 0.01, 3 + Math.floor(Math.random() * 3)));
  }
  orbGroup.add(panelGroup);

  // LAYER 3: SECONDARY SHELL
  const shell2 = new THREE.Group();
  const R2 = 2.12;
  for (let i = 0; i < 16; i++) {
    const lat = (Math.random() - 0.5) * Math.PI * 0.85;
    const startLon = Math.random() * Math.PI * 2;
    const arcLen = 0.3 + Math.random() * 1.2;
    const pts = [];
    const segs = 60, r = R2 * Math.cos(lat), y = R2 * Math.sin(lat);
    for (let j = 0; j <= segs; j++) {
      const a = startLon + (j / segs) * arcLen;
      pts.push(new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)));
    }
    shell2.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(C_MID, 0.2 + Math.random() * 0.3)));
  }
  for (let i = 0; i < 12; i++) {
    const lon = Math.random() * Math.PI * 2;
    const startLat = (Math.random() - 0.5) * Math.PI * 0.8;
    const arcLen = 0.3 + Math.random() * 0.8;
    const pts = [], segs = 40;
    for (let j = 0; j <= segs; j++) {
      const lat = startLat + (j / segs) * arcLen;
      pts.push(new THREE.Vector3(R2 * Math.cos(lat) * Math.cos(lon), R2 * Math.sin(lat), R2 * Math.cos(lat) * Math.sin(lon)));
    }
    shell2.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(C_DIM, 0.15 + Math.random() * 0.2)));
  }
  orbGroup.add(shell2);

  // LAYER 4: INNER CORE
  const innerCore = new THREE.Group();
  const R3 = 0.9;
  for (let s = 0; s < 8; s++) {
    const pts = [], turns = 3 + Math.random() * 2, segs = 300, phase = (s / 8) * Math.PI * 2;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const lat = t * Math.PI - Math.PI / 2;
      const lon = t * turns * Math.PI * 2 + phase;
      pts.push(new THREE.Vector3(R3 * Math.cos(lat) * Math.cos(lon), R3 * Math.sin(lat), R3 * Math.cos(lat) * Math.sin(lon)));
    }
    innerCore.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(C_BRIGHT, 0.3 + Math.random() * 0.2)));
  }
  for (let i = -6; i <= 6; i++) {
    innerCore.add(new THREE.Line(latRing(R3, (i / 6) * (Math.PI / 2) * 0.9, 80), lineMat(C_DIM, 0.2)));
  }
  for (let i = 0; i < 12; i++) {
    innerCore.add(new THREE.Line(meridian(R3, (i / 12) * Math.PI * 2, 80), lineMat(C_DIM, 0.15)));
  }
  orbGroup.add(innerCore);

  // LAYER 5: INNERMOST CORE
  const icoWireMat = lineMat(C_HOT, 0.9);
  const icoWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.25, 1)), icoWireMat);
  orbGroup.add(icoWire);
  const coreSphereMat = new THREE.MeshBasicMaterial({ color: C_HOT, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending });
  const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), coreSphereMat);
  orbGroup.add(coreSphere);
  const glowSphereMat = new THREE.MeshBasicMaterial({ color: C_MID, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending });
  const glowSphere = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 16), glowSphereMat);
  orbGroup.add(glowSphere);

  // CODE TEXT ATLAS
  const codeSnippets = [
    "ULTRON", "CORE.01", "SYNC.08", "NX-09", "AX:402", "SIG.17", "24KHZ", "PCM.STREAM",
    "NEURAL", "ORBIT.4", "VECTOR", "MATRIX.2", "NODE.6", "FLUX.4", "K-204", "0X4F9",
    "JARVIS", "VISION", "STARK", "FRIDAY", "EDITH", "ARC", "QUANTUM", "TELEMETRY",
    "HOLOGRAM", "GESTURE", "VOICE.ID", "GEMINI", "GROUNDING", "LATENCY", "FPS.60",
    "01101001", "10110100", "0xFF3A", "4096", "F:42.8", "V:0.94", "G:1.73", "W-09.1"
  ];
  const atlas = document.createElement("canvas");
  atlas.width = 2048; atlas.height = 2048;
  const atlasCtx = atlas.getContext("2d");
  atlasCtx.font = "bold 14px Courier New";
  atlasCtx.textAlign = "center";
  atlasCtx.textBaseline = "middle";
  const atlasTex = new THREE.CanvasTexture(atlas);
  atlasTex.minFilter = THREE.LinearFilter;
  atlasTex.generateMipmaps = false;

  let atlasIndex = 0;
  function scatterText(count, sizeFn, rFn, speedScale) {
    const group = new THREE.Group();
    const sizes = new Float32Array(count * 2), tiles = new Float32Array(count * 2), motion = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const label = codeSnippets[i % codeSnippets.length];
      const size = sizeFn();
      const cell = (atlasIndex++) % (8 * 64), x = (cell % 8) * 256, y = Math.floor(cell / 8) * 32;
      if (i < 512) {
        atlasCtx.fillStyle = `rgba(${(70 + Math.random() * 55) | 0},${(150 + Math.random() * 55) | 0},255,${0.35 + Math.random() * 0.55})`;
        atlasCtx.save(); atlasCtx.beginPath(); atlasCtx.rect(x, y, 256, 32); atlasCtx.clip();
        atlasCtx.fillText(label, x + 128, y + 16); atlasCtx.restore();
      }
      const phi = Math.acos(2 * Math.random() - 1), theta = Math.random() * Math.PI * 2, r = rFn();
      const speed = (speedScale[0] + Math.random() * speedScale[1]) * (Math.random() > 0.5 ? 1 : -1);
      motion.set([r * Math.sin(phi), r * Math.cos(phi), theta, speed], i * 4);
      sizes.set([size * 5, size * 0.7], i * 2);
      tiles.set([x / 2048, 1 - (y + 32) / 2048], i * 2);
    }
    const plane = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = plane.index; geo.attributes.position = plane.attributes.position; geo.attributes.uv = plane.attributes.uv;
    geo.setAttribute("aMotion", new THREE.InstancedBufferAttribute(motion, 4));
    geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 2));
    geo.setAttribute("aTile", new THREE.InstancedBufferAttribute(tiles, 2));
    geo.instanceCount = count;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: atlasTex }, uDrift: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aMotion;uniform float uDrift;attribute vec2 aSize,aTile;varying vec2 vUv;void main(){vUv=aTile+vec2(.5/2048.)+uv*vec2(255./2048.,31./2048.);float angle=aMotion.z+aMotion.w*uDrift;vec3 center=vec3(aMotion.x*cos(angle),aMotion.y,aMotion.x*sin(angle));vec4 mv=modelViewMatrix*vec4(center,1.);mv.xy+=position.xy*aSize;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform sampler2D uAtlas;varying vec2 vUv;void main(){gl_FragColor=texture2D(uAtlas,vUv);#include <tonemapping_fragment>\n#include <colorspace_fragment>}`
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    group.add(mesh);
    group.userData = { drift: mat.uniforms.uDrift };
    atlasTex.needsUpdate = true;
    return group;
  }

  const textOuter = scatterText(900, () => 0.04 + Math.random() * 0.04, () => R1 + 0.03 + Math.random() * 0.08, [0.0002, 0.0008]);
  const textInner = scatterText(90, () => 0.03 + Math.random() * 0.03, () => R3 + 0.02, [0.0005, 0.001]);
  const textAmbient = scatterText(280, () => 0.03, () => R3 + 0.2 + Math.random() * (R1 - R3 - 0.3), [0.0003, 0.0006]);
  orbGroup.add(textOuter, textInner, textAmbient);

  // ORBITING DEBRIS
  const debrisGeos = [
    new THREE.IcosahedronGeometry(0.012, 0),
    new THREE.IcosahedronGeometry(0.02, 0),
    new THREE.IcosahedronGeometry(0.03, 1),
    new THREE.IcosahedronGeometry(0.008, 0),
    new THREE.TetrahedronGeometry(0.015, 0),
    new THREE.OctahedronGeometry(0.018, 0)
  ];
  const debris = [], debrisBuckets = debrisGeos.map(() => []);
  for (let i = 0; i < 200; i++) {
    const gi = Math.floor(Math.random() * debrisGeos.length);
    const color = Math.random() > 0.7 ? C_BRIGHT : C_MID;
    const opacity = 0.3 + Math.random() * 0.6;
    const mesh = new THREE.Object3D();
    debrisBuckets[gi].push({ mesh, color, opacity });
    mesh.userData = {
      orbitR: 1.2 + Math.random() * 3.6,
      speed: (0.08 + Math.random() * 0.6) * (Math.random() > 0.5 ? 1 : -1),
      tiltX: (Math.random() - 0.5) * Math.PI * 0.9,
      tiltZ: (Math.random() - 0.5) * Math.PI * 0.5,
      phase: Math.random() * Math.PI * 2
    };
    debris.push(mesh);
  }
  const debrisInstances = [];
  for (let i = 0; i < debrisBuckets.length; i++) {
    const entries = debrisBuckets[i];
    if (!entries.length) continue;
    const geo = debrisGeos[i];
    geo.setAttribute("aDebrisOpacity", new THREE.InstancedBufferAttribute(new Float32Array(entries.map(e => e.opacity)), 1));
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending });
    material.onBeforeCompile = shader => {
      shader.vertexShader = "attribute float aDebrisOpacity; varying float vDebrisOpacity;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\nvDebrisOpacity=aDebrisOpacity;");
      shader.fragmentShader = "varying float vDebrisOpacity;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a*=vDebrisOpacity;");
    };
    const mesh = new THREE.InstancedMesh(geo, material, entries.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let j = 0; j < entries.length; j++) mesh.setColorAt(j, new THREE.Color(entries[j].color));
    mesh.instanceColor.needsUpdate = true;
    orbGroup.add(mesh);
    debrisInstances.push({ mesh, entries });
  }

  // DUST PARTICLES
  const dustCount = 1500;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const rr = 0.5 + Math.pow(Math.random(), 0.6) * 6.5;
    const theta = Math.random() * Math.PI * 2, phi = Math.acos(2 * Math.random() - 1);
    dustPos[i * 3] = rr * Math.sin(phi) * Math.cos(theta);
    dustPos[i * 3 + 1] = rr * Math.cos(phi);
    dustPos[i * 3 + 2] = rr * Math.sin(phi) * Math.sin(theta);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(dustPos, 3));
  const dotC = document.createElement("canvas");
  dotC.width = dotC.height = 64;
  const dCtx = dotC.getContext("2d");
  const grad = dCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(99,179,255,1)");
  grad.addColorStop(0.2, "rgba(69,148,255,0.6)");
  grad.addColorStop(0.5, "rgba(32,102,200,0.15)");
  grad.addColorStop(1, "rgba(12,48,100,0)");
  dCtx.fillStyle = grad; dCtx.fillRect(0, 0, 64, 64);
  const dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(dotC),
    size: 0.04, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, color: C_BRIGHT
  }));
  orbGroup.add(dustPoints);

  // SCANNING RINGS
  function makeScanRing(radius, thickness = 0.015) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius - thickness, radius + thickness, 120),
      new THREE.MeshBasicMaterial({ color: C_BRIGHT, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  const scanRing1 = makeScanRing(R1, 0.01), scanRing2 = makeScanRing(R1 * 0.7, 0.008);
  orbGroup.add(scanRing1, scanRing2);

  // HEXAGONAL NODES
  for (let i = 0; i < 15; i++) {
    const phi = Math.acos(2 * Math.random() - 1), theta = Math.random() * Math.PI * 2, r = R1 + 0.02;
    const hex = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CircleGeometry(0.03 + Math.random() * 0.02, 6)), lineMat(C_MID, 0.5));
    hex.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
    hex.lookAt(0, 0, 0);
    outerShell.add(hex);
  }

  function batchStaticLines(group) {
    const buckets = new Map();
    for (const line of [...group.children]) {
      if (!line.isLine || line === pulseMesh || !line.material?.isLineBasicMaterial || !line.visible || line.children.length || line.geometry.index) continue;
      const mat = line.material, attr = line.geometry.attributes.position;
      if (!attr) continue;
      const key = [mat.color.getHex(), mat.opacity, mat.blending, mat.depthTest, mat.depthWrite, mat.transparent, mat.toneMapped, mat.linewidth, line.renderOrder].join(":");
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(line);
    }
    const v = new THREE.Vector3();
    for (const lines of buckets.values()) {
      if (lines.length < 2) continue;
      const pos = [];
      for (const l of lines) {
        l.updateMatrix();
        const attr = l.geometry.attributes.position;
        const add = idx => { v.fromBufferAttribute(attr, idx).applyMatrix4(l.matrix); pos.push(v.x, v.y, v.z); };
        if (l.isLineSegments) { for (let i = 0; i + 1 < attr.count; i += 2) { add(i); add(i + 1); } }
        else { for (let i = 0; i + 1 < attr.count; i++) { add(i); add(i + 1); } }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const first = lines[0], merged = new THREE.LineSegments(geo, first.material);
      merged.renderOrder = first.renderOrder;
      for (const l of lines) { group.remove(l); l.geometry.dispose(); }
      group.add(merged);
    }
  }
  batchStaticLines(outerShell);
  batchStaticLines(shell2);
  batchStaticLines(innerCore);
  for (const panel of panelGroup.children) batchStaticLines(panel);

  let lastFrameTime = performance.now(), flickerTimer = 0, rafId = 0, disposed = false, active = true, animationTime = 0;
  let selectedMode = 0, modeElapsed = 0, fromGold = 0, fromRed = 0, fromPulse = 0, manualSurge = 0;
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const palette = chromaticPass.uniforms;

  function setMode(next) {
    if (next === selectedMode) return;
    fromGold = palette.uGold.value;
    fromRed = palette.uRed.value;
    fromPulse = pulseU.uPower.value;
    selectedMode = next;
    modeElapsed = 0;
  }

  function triggerPulse() {
    manualSurge = 1.0;
  }

  function resetView() {
    camera.position.copy(HOME_POSITION);
    controls.target.set(0, 0, 0);
    camera.lookAt(controls.target);
    controls.update();
  }

  function updateMode(dt) {
    modeElapsed += dt;
    pulseU.uClock.value += dt;
    manualSurge *= Math.exp(-dt * 2.2);
    if (manualSurge < 0.005) manualSurge = 0;

    const lead = selectedMode === 2 ? 0.9 * Math.max(0, 1 - fromGold - fromRed) : 0;
    const f = smooth((modeElapsed - lead) / (selectedMode === 0 ? 1 : 1.35));
    palette.uGold.value = fromGold * (1 - f) + (selectedMode === 1 ? f : 0);
    palette.uRed.value = fromRed * (1 - f) + (selectedMode === 2 ? f : 0);

    let modePulse = 0;
    if (selectedMode === 2) {
      pulseU.uGold.value = 0;
      modePulse = (fromPulse + (1 - fromPulse) * smooth(modeElapsed / 0.45)) * (1 - 0.78 * f);
      palette.uSignal.value = 1;
    } else if (selectedMode === 1) {
      pulseU.uGold.value = 1;
      modePulse = 0.32 * smooth(modeElapsed / 0.7);
      palette.uSignal.value = 0;
    } else {
      pulseU.uGold.value = 1;
      modePulse = fromPulse * (1 - f);
      palette.uSignal.value = 0;
    }
    pulseU.uPower.value = Math.max(modePulse, manualSurge);
    pulseMesh.visible = pulseU.uPower.value > 0.001;
  }

  function animate() {
    if (disposed || !active) return;
    rafId = requestAnimationFrame(animate);
    const now = performance.now();
    const delta = Math.min(Math.max(0, (now - lastFrameTime) * 0.001), 0.1);
    lastFrameTime = now;
    const frameScale = delta * 60;
    updateMode(delta);
    animationTime += delta;
    const t = animationTime;

    outerShell.rotation.y += 0.0015 * frameScale;
    outerShell.rotation.x = Math.sin(t * 0.08) * 0.05;
    panelGroup.rotation.y += 0.0018 * frameScale;
    panelGroup.rotation.x = Math.sin(t * 0.08 + 0.5) * 0.04;
    shell2.rotation.y -= 0.001 * frameScale;
    shell2.rotation.z = Math.sin(t * 0.12) * 0.03;
    innerCore.rotation.y -= 0.005 * frameScale;
    innerCore.rotation.z += 0.002 * frameScale;
    innerCore.rotation.x = Math.cos(t * 0.1) * 0.08;
    icoWire.rotation.x += 0.008 * frameScale;
    icoWire.rotation.y += 0.012 * frameScale;

    const wave1 = Math.sin(t * 1.2);
    const wave3 = Math.pow(Math.max(0, Math.sin(t * 0.4)), 5);
    const wave4 = Math.pow(Math.max(0, Math.sin(t * 0.7 + 2)), 8);
    const fadeOut = Math.pow(Math.max(0, Math.sin(t * 0.25)), 3);
    const surge = wave3 * 1.5 + wave4 * 2.0 + manualSurge * 2.1;
    coreSphere.scale.setScalar(1 + surge + Math.sin(t * 5) * 0.05);
    coreSphereMat.opacity = Math.min(0.75, Math.max(0, (0.08 + wave1 * 0.05 + surge * 0.22) * (1 - fadeOut * 0.95)));
    glowSphere.scale.setScalar(1 + surge * 0.8);
    glowSphereMat.opacity = Math.max(0, (0.03 + surge * 0.08) * (1 - fadeOut * 0.9));
    icoWire.scale.setScalar(1 + surge * 0.6);
    icoWireMat.opacity = Math.min(1, 0.5 + surge * 0.4);

    debris.forEach(d => {
      const u = d.userData, a = t * u.speed + u.phase;
      d.position.set(
        u.orbitR * Math.cos(a) * Math.cos(u.tiltX),
        u.orbitR * Math.sin(u.tiltX) * Math.sin(a * 0.8) + Math.sin(a * 0.3 + u.tiltZ) * 0.2,
        u.orbitR * Math.sin(a) * Math.cos(u.tiltZ)
      );
      d.rotation.x += 0.015 * frameScale;
      d.rotation.z += 0.01 * frameScale;
    });
    for (const { mesh, entries } of debrisInstances) {
      for (let j = 0; j < entries.length; j++) {
        entries[j].mesh.updateMatrix();
        mesh.setMatrixAt(j, entries[j].mesh.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    textOuter.userData.drift.value = t * 60;
    textInner.userData.drift.value = t * 120;
    textAmbient.userData.drift.value = t * 72;

    const scanY1 = Math.sin(t * 0.4) * R1;
    scanRing1.position.y = scanY1;
    const scanS1 = Math.sqrt(Math.max(0, R1 * R1 - scanY1 * scanY1)) / R1;
    scanRing1.scale.set(scanS1, scanS1, 1);
    scanRing1.material.opacity = 0.2 * scanS1;

    const scanY2 = Math.sin(t * 0.6 + 2) * R3;
    scanRing2.position.y = scanY2;
    const scanS2 = Math.sqrt(Math.max(0, R3 * R3 - scanY2 * scanY2)) / R3;
    scanRing2.scale.set(scanS2, scanS2, 1);
    scanRing2.material.opacity = 0.15 * scanS2;

    dustPoints.rotation.y += 0.0002 * frameScale;
    flickerTimer += delta;
    if (flickerTimer > 0.1) {
      flickerTimer = 0;
      panelGroup.children.forEach(p => { if (Math.random() > 0.95) p.visible = !p.visible; });
    }

    bloom.strength = 1.38 + Math.sin(t * 0.8) * 0.25 + manualSurge * 0.55;
    chromaticPass.uniforms.uTime.value = t;
    controls.update();
    composer.render();
  }

  function onResize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    nativePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(nativePixelRatio);
    composer.setPixelRatio(nativePixelRatio);
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);
  animate();

  return {
    setMode,
    triggerPulse,
    resetView,
    setActive: next => {
      next = !!next;
      if (next === active || disposed) return;
      active = next;
      if (active) {
        lastFrameTime = performance.now();
        onResize();
        animate();
      } else {
        cancelAnimationFrame(rafId);
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      atlasTex.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
