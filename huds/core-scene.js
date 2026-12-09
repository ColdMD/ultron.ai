// Extracted and modularized from Ultron_Orb.html (Ultron Core Worley Shader HUD)
export function createCoreScene(container, deps) {
  const { THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass } = deps;

  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  const HOME_POSITION = new THREE.Vector3(0, 0.08, 4.55);
  const MIN_DISTANCE = 1.4;
  const MAX_DISTANCE = 16;
  const TAU = Math.PI * 2;

  function createRng(seed = 381506) {
    let s = seed >>> 0;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hash3(ix, iy, iz) {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function noise3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), ux), l(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), ux), uy),
      l(l(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), ux), l(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), ux), uy),
      uz
    ) * 2 - 1;
  }
  function fbm3(x, y, z) {
    return 0.55 * noise3(x, y, z) + 0.28 * noise3(x * 2.1 + 3.1, y * 2.1 - 1.7, z * 2.1 + 4.3) + 0.17 * noise3(x * 4.3 - 2.2, y * 4.3 + 5.1, z * 4.3 - 3.4);
  }

  const GLSL_NOISE = `
    float hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
    vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float worleyEdge(vec3 p){
      vec3 ip=floor(p),fp=fract(p);float d1=8.,d2=8.;
      for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec3 g=vec3(float(i),float(j),float(k));float d=length(g+hash33(ip+g)-fp);
        if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}
      }
      return d2-d1;
    }
    float hairline(float e){float w=fwidth(e)*1.30;return 1.-smoothstep(0.,w+1e-4,e);}
  `;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 500);
  camera.position.copy(HOME_POSITION);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const getPR = () => Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setSize(width, height);
  renderer.setPixelRatio(getPR());
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.24, 0.30, 0.62);
  composer.addPass(bloom);
  const finishPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2(1 / (width * getPR()), 1 / (height * getPR())) } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uTexel; varying vec2 vUv;
      vec3 filmic(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
      void main(){
        vec3 col=texture2D(tDiffuse,vUv).rgb;
        vec3 avg=(texture2D(tDiffuse,vUv+vec2(uTexel.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(uTexel.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,uTexel.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,uTexel.y)).rgb)*.25;
        col=max(vec3(0.),col+clamp((col-avg)*.30,vec3(-.06),vec3(.12)));
        col=mix(col,col*vec3(0.92,1.0,1.08),0.22);
        gl_FragColor=vec4(filmic(col*1.14),1.0);
      }`
  });
  composer.addPass(finishPass);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.045;
  controls.minDistance = MIN_DISTANCE;
  controls.maxDistance = MAX_DISTANCE;
  controls.enablePan = false;
  controls.enableZoom = false;

  const pr0 = getPR();
  const U = {
    uGold: { value: 0 }, uRed: { value: 0 }, uSuppressWarm: { value: 0 },
    uCharge: { value: 0 }, uRage: { value: 0 }, uTime: { value: 0 },
    uGrow: { value: 0 }, uCamDist: { value: HOME_POSITION.length() },
    uPR: { value: pr0 }, uH: { value: height }, uHub: { value: new THREE.Vector3(0.03, -0.12, 0.2) }
  };
  const hub = U.uHub.value;

  const modePalette = `
    uniform float uGold,uRed,uSuppressWarm,uCharge,uRage;
    vec3 modeColor(vec3 c,float lag){
      float g=clamp(uGold,0.,1.);
      float r=clamp(uRed,0.,1.-g);
      float energy=max(c.r,max(c.g,c.b));
      float white=clamp(min(c.r,min(c.g,c.b))/max(energy,.00001),0.,1.);
      vec3 gold=energy*mix(vec3(1.,.59,.035),vec3(1.,.94,.68),white*.85);
      vec3 red=energy*mix(vec3(1.,.018,.032),vec3(1.,.43,.31),white*.72);
      return c*(1.-g-r)+gold*g+red*r;
    }`;

  const rng = createRng();
  const rand = (a, b) => a + (b - a) * rng();
  const V3 = THREE.Vector3;
  const randUnit = () => { const th = rng() * TAU, z = rng() * 2 - 1, r = Math.sqrt(1 - z * z); return new V3(r * Math.cos(th), z, r * Math.sin(th)); };
  const SQUASH = new V3(1.12, 1.04, 1.0);

  const innerRadius = d => {
    const x = d.x, y = d.y, z = d.z;
    const f = fbm3(x * 1.8 + 1.7, y * 1.8, z * 1.8);
    const fold = Math.sin(5.1 * x + 3.2 * y - 2.8 * z + 2.4 * f);
    const ridge = Math.sin(3.6 * x - 4.1 * y + 2.5 * z + 1.3 * Math.sin(3 * z + 2 * x));
    const hollow = Math.exp(-((x + .24) ** 2 * 8 + (y - .38) ** 2 * 10 + (z - .78) ** 2 * 5));
    const shoulder = Math.exp(-((x - .54) ** 2 * 9 + (y - .46) ** 2 * 8 + (z - .55) ** 2 * 5));
    return 1.0 + .28 * f + .072 * Math.sin(x * 3.1 + y * 2.3) + .085 * fold + .065 * ridge - .18 * hollow + .12 * shoulder;
  };
  const innerPoint = d => d.clone().multiplyScalar(innerRadius(d)).multiply(SQUASH);
  const innerDir = p => p.clone().divide(SQUASH).normalize();

  const partDefs = [
    { c: [-0.96, 0.63, -0.24], R: 1.63, ext: 0.68, seed: 1.7 },
    { c: [1.02, 0.02, -0.12], R: 1.66, ext: 0.74, seed: 4.1 },
    { c: [-0.80, -0.90, 0.06], R: 1.69, ext: 0.79, seed: 7.9 },
    { c: [0.24, 1.02, -0.53], R: 1.73, ext: 0.67, seed: 2.6 }
  ].map(d => {
    const w = new V3(...d.c).normalize();
    const u = new V3().crossVectors(w, Math.abs(w.y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0)).normalize();
    const v = new V3().crossVectors(w, u).normalize();
    const extent = phi => d.ext * (1 + 0.34 * fbm3(Math.cos(phi) * 1.6 + d.seed, Math.sin(phi) * 1.6, d.seed * 0.7) + 0.15 * Math.sin(2 * phi + d.seed) + 0.08 * Math.sin(3 * phi + d.seed));
    const radius = dir => d.R * (1 + 0.16 * fbm3(dir.x * 2.1 + d.seed, dir.y * 2.1, dir.z * 2.1) + 0.055 * Math.sin(dir.x * 5 + dir.y * 3 + d.seed) + .035 * Math.sin(dir.z * 8 - dir.y * 5 + d.seed));
    const dirAt = (theta, phi) => w.clone().multiplyScalar(Math.cos(theta)).addScaledVector(u, Math.cos(phi) * Math.sin(theta)).addScaledVector(v, Math.sin(phi) * Math.sin(theta));
    const polar = dir => { const th = Math.acos(THREE.MathUtils.clamp(dir.dot(w), -1, 1)); const phi = Math.atan2(dir.dot(v), dir.dot(u)); return [th, phi]; };
    const inside = (dir, k = 0.94) => { const [th, phi] = polar(dir); return th < extent(phi) * k; };
    return { ...d, w, u, v, extent, radius, dirAt, polar, inside, point: dir => dir.clone().multiplyScalar(radius(dir)) };
  });

  const tissueMotion = `
    vec3 tissue(vec3 p,float t){
      float r=length(p), outer=smoothstep(.85,1.5,r);
      float deep=pow(max(1e-4,.5+.5*cos(6.2831853*t/11.0-1.5)),7.);
      float wave=sin(2.7*p.y+1.8*p.z-1.5*p.x-t*.93);
      float fold=sin(4.1*p.x-2.3*p.y+2.9*p.z-t*.66);
      float amp=mix(.045,.072,outer);
      vec3 q=p*(1.+.035*sin(t*.46)+.055*deep+amp*wave);
      q.x+=amp*sin(p.y*3.6+p.z*2.2+t*.72)*smoothstep(0.,.6,r);
      q.y+=amp*.8*fold*smoothstep(0.,.6,r);
      q.z+=amp*sin(p.x*2.8-p.y*3.1+t*.81)*smoothstep(0.,.6,r);
      return q;
    }`;

  const surfaceVS = `
    attribute float aEdge;
    uniform float uGrow, uCamDist, uTime;
    ${tissueMotion}
    varying vec3 vPos, vN, vV; varying float vEdge, vDepth, vReveal;
    void main(){
      vPos = position; vEdge = aEdge;
      vec3 pos = tissue(position, uTime);
      vec4 mv = modelViewMatrix * vec4(pos, 1.);
      vec3 nrm = length(normal) > 1e-5 ? normalize(normal) : vec3(0., 0., 1.);
      vec3 tn = normalMatrix * nrm;
      vN = length(tn) > 1e-5 ? normalize(tn) : vec3(0., 0., 1.);
      vV = -mv.xyz;
      vec3 w = (modelMatrix * vec4(pos, 1.)).xyz;
      vReveal = smoothstep(0., .45, uGrow * 3.4 - length(w));
      vDepth = clamp(1. - (-mv.z - (uCamDist - 1.5)) / 3.8, .28, 1.);
      gl_Position = projectionMatrix * mv;
    }`;
  const surfaceFS = `
    precision highp float;
    uniform float uTime, uSeed, uScale, uAlpha, uIsPart; uniform vec3 uHub;
    varying vec3 vPos, vN, vV; varying float vEdge, vDepth, vReveal;
    ${GLSL_NOISE}
    ${modePalette}
    void main(){
      vec3 N = length(vN) > 1e-5 ? normalize(vN) : vec3(0., 0., 1.);
      vec3 V = length(vV) > 1e-5 ? normalize(vV) : vec3(0., 0., 1.);
      float fres = pow(max(1e-4, 1. - min(1., abs(dot(N, V)))), 1.85);
      vec3 p = vPos + uSeed;
      float warp = vnoise(p * 1.9 + vec3(0., uTime * .045, uTime * .02))
                 + 0.45 * vnoise(p * 3.9 - vec3(uTime * .03, 0., 0.));
      float silk = 0.5 + 0.5 * sin(p.x * 3.2 - p.y * 2.6 + p.z * 2.9 + warp * 4.2 + uTime * 0.28);
      float foldCrest = pow(max(1e-4, 1. - abs(sin((p.y * 3.0 + p.x * 2.1 + p.z * 1.8) + warp * 3.6))), 5.0);
      vec3 q = p * uScale + warp * 0.85;
      float e1 = worleyEdge(q);
      float l1 = hairline(e1);
      float l2 = pow(max(1e-4, 1. - abs(sin(q.x * 4.2 + q.y * 3.7 + warp * 3.2))), 10.0);
      float flow = .58 + .42 * sin(uTime * 1.05 + warp * 6.5 + p.y * 2.2);

      vec3 col = vec3(.010, .078, .32) * (.22 + 0.30 * silk + fres * 1.35);
      col += vec3(.06, .42, 1.0) * (fres * .50 + foldCrest * .24);
      col += vec3(.24, .74, 1.0) * l1 * (.50 + .55 * flow) * (.42 + .65 * fres);
      col += vec3(.14, .48, .96) * l2 * .24 * (.35 + fres);
      col += vec3(.52, .88, 1.0) * foldCrest * fres * .30;

      float edgeFade = 1.;
      if (uIsPart > .5) {
        edgeFade = 1. - smoothstep(.66, 1., vEdge + .12 * (warp - .5));
        float rim = 1. - smoothstep(0., .020, abs(vEdge - .92 + .04 * (warp - .5)));
        col += vec3(.40, .84, 1.) * rim * .78 * (.35 + .65 * smoothstep(.20, .68, vnoise(p * 6.5)));
        edgeFade *= .35 + .65 * smoothstep(.20, .72, vnoise(p * 4.4) + .5);
      } else {
        float hubGlow = exp(-length(vPos - uHub) * 2.5);
        col += vec3(.32, .80, 1.) * hubGlow * .24;
      }
      float a = uAlpha * vReveal * vDepth * edgeFade;
      gl_FragColor = vec4(max(vec3(0.), modeColor(col, .36 + .13 * sin(vPos.y * 4. + vPos.z * 3.)) * a), 1.);
    }`;
  function makeSurfaceMat(seed, scale, alpha, isPart) {
    return new THREE.ShaderMaterial({
      uniforms: { ...U, uSeed: { value: seed }, uScale: { value: scale }, uAlpha: { value: alpha }, uIsPart: { value: isPart ? 1 : 0 } },
      vertexShader: surfaceVS, fragmentShader: surfaceFS,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide
    });
  }

  function createNerveSet() { return { pos: [], d: [], b: [], seed: [], kind: [], dataPaths: [] }; }
  function addPath(set, pts, { b = 0.25, kind = 0, taper = 0.5, seed = rng() } = {}) {
    if (kind === 0 && pts.length > 6 && seed < 0.56) set.dataPaths.push({ pts, seed, b });
    let dist = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], c = pts[i], len = a.distanceTo(c);
      const u0 = (i - 1) / (pts.length - 1), u1 = i / (pts.length - 1);
      set.pos.push(a.x, a.y, a.z, c.x, c.y, c.z);
      set.d.push(dist, dist + len);
      set.b.push(b * (1 - taper * u0), b * (1 - taper * u1));
      set.seed.push(seed, seed); set.kind.push(kind, kind);
      dist += len;
    }
  }

  const nerveVS = `
    attribute float aD, aB, aSeed, aKind;
    uniform float uGrow, uCamDist, uTime;
    ${tissueMotion}
    varying float vD, vB, vSeed, vKind, vDepth, vReveal;
    void main(){
      vD = aD; vB = aB; vSeed = aSeed; vKind = aKind;
      vec3 pos = tissue(position, uTime);
      vec4 mv = modelViewMatrix * vec4(pos, 1.);
      vec3 w = (modelMatrix * vec4(pos, 1.)).xyz;
      vReveal = smoothstep(0., .40, uGrow * 3.4 - length(w) * .92);
      vDepth = clamp(1. - (-mv.z - (uCamDist - 1.5)) / 3.8, .28, 1.);
      gl_Position = projectionMatrix * mv;
    }`;
  const nerveFS = `
    precision highp float;
    uniform float uTime;
    varying float vD, vB, vSeed, vKind, vDepth, vReveal;
    ${modePalette}
    void main(){
      float speed = .18 + .24 * fract(vSeed * 7.31);
      float q = fract(uTime * speed - vD * .42 + vSeed * 13.7);
      float pulse = exp(-q * 14.) * (1. - smoothstep(.985, 1., q));
      vec3 base = vec3(.12, .50, 1.) * vB;
      vec3 head = mix(vec3(.34, .82, 1.), vec3(.90, .98, 1.), pulse) * pulse * 1.55;
      vec3 col = base + head;
      if (vKind > .5 && vKind < 1.5) {
        float zap = exp(-fract(uTime * .38 - vD * .83 + vSeed * 13.7) * 16.);
        vec3 hot = mix(vec3(.76, 1., .24), vec3(1., .86, .38), fract(vSeed * 9.7));
        col = vec3(.12, .44, .92) * vB * .55 + mix(hot, vec3(.30, .78, 1.), uSuppressWarm) * (0.28 + 1.55 * zap);
      }
      if (vKind > 1.5) col = vec3(.40, .84, 1.) * vB;
      vec3 mapped = modeColor(col, .16 * sin(vD * 3. + vSeed * 6.) + .12);
      float run = fract(vD * .72 - uTime * .85 + vSeed * .34);
      float front = exp(-run * 22.);
      float trail = exp(-run * 5.5) * .55;
      float reach = smoothstep(vD * .19 - .12, vD * .19 + .12, uCharge);
      float goldWave = reach * min(1., uCharge * 4.) * (front + trail);
      if (vKind < 1.5) mapped = mix(mapped, vec3(1., .76, .15) * (vB + .65 * goldWave), clamp(goldWave * 1.7, 0., 1.)) + vec3(1., .87, .40) * front * reach * min(1., uCharge * 4.) * .65;
      float rrun = fract(vD * .96 - uTime * 2.8 + vSeed * .67);
      float rfront = exp(-rrun * 18.);
      float rtrail = exp(-rrun * 4.2) * .72;
      float rreach = smoothstep(vD * .16 - .14, vD * .16 + .14, uRage);
      float redWave = rreach * min(1., uRage * 3.) * (rfront + rtrail);
      if (vKind < 1.5) mapped = mix(mapped, vec3(1., .10, .06) * (vB + .78 * redWave), clamp(redWave * 1.55, 0., 1.)) + vec3(1., .34, .22) * rfront * rreach * min(1., uRage * 3.) * .52;
      gl_FragColor = vec4(max(vec3(0.), mapped * vReveal * vDepth), 1.);
    }`;

  const dataAlphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.-:/+[]";
  const atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = 2048; atlasCanvas.height = 768;
  const atlasCtx = atlasCanvas.getContext("2d");
  atlasCtx.font = "bold 100px monospace"; atlasCtx.textAlign = "center"; atlasCtx.textBaseline = "middle";
  atlasCtx.fillStyle = "#ffffff";
  for (let i = 0; i < dataAlphabet.length; i++) atlasCtx.fillText(dataAlphabet[i], (i % 16) * 128 + 64, Math.floor(i / 16) * 256 + 128);
  const dataAtlas = new THREE.CanvasTexture(atlasCanvas);
  dataAtlas.minFilter = THREE.LinearMipmapLinearFilter; dataAtlas.magFilter = THREE.LinearFilter;
  dataAtlas.generateMipmaps = true; dataAtlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const dataVS = `
    attribute vec3 aNext; attribute vec2 aCorner; attribute vec4 aMeta;
    uniform float uTime, uGrow, uCamDist;
    ${tissueMotion}
    varying vec2 vUV; varying float vLight, vWarm, vChar;
    void main(){
      float ph = fract(uTime * (.40 + .28 * aMeta.y) + aMeta.y * 5.);
      vec3 p = mix(position, aNext, ph);
      vec3 a = tissue(p, uTime);
      vec4 mv = modelViewMatrix * vec4(a, 1.);
      vec4 bv = modelViewMatrix * vec4(a + (aNext - position) * .5, 1.);
      vec2 dv = bv.xy - mv.xy; vec2 dir = dv / max(length(dv), .00001);
      vec2 perp = vec2(-dir.y, dir.x);
      float size = aMeta.w;
      mv.xy += dir * aCorner.x * size * .72 + perp * (aCorner.y * size + size * .65);
      gl_Position = projectionMatrix * mv;
      vUV = aCorner + .5;
      vChar = aMeta.x; vWarm = step(.90, aMeta.y);
      float reveal = smoothstep(0., .40, uGrow * 3.4 - length(p) * .92);
      float pulse = exp(-fract(uTime * .24 - aMeta.z * .42 + aMeta.y * 13.7) * 8.);
      float endFade = smoothstep(0., .12, ph) * (1. - smoothstep(.88, 1., ph));
      vLight = reveal * (.18 + .52 * pulse) * (.84 + .16 * endFade) * clamp(1. - (-mv.z - (uCamDist - 1.5)) / 3.8, .28, 1.);
    }`;
  const dataFS = `precision highp float; uniform sampler2D uAtlas; ${modePalette}
    varying vec2 vUV; varying float vLight, vWarm, vChar;
    void main(){
      float k = floor(vChar + .5); vec2 cell = vec2(mod(k, 16.), 2. - floor(k / 16.));
      vec2 uv = (cell + vec2(vUV.x * .82 + .09, vUV.y * .53 + .235)) / vec2(16., 3.);
      float ink = texture2D(uAtlas, uv).a;
      ink = smoothstep(.14, .82, ink); if (ink < .015) discard;
      vec3 col = mix(vec3(.22, .70, 1.), vec3(1., .80, .34), vWarm * (1. - uSuppressWarm));
      gl_FragColor = vec4(max(vec3(0.), modeColor(col, .18) * ink * vLight), 1.);
    }`;

  const disposables = [];
  function makeDataMesh(paths) {
    const pos = [], next = [], corners = [], meta = [];
    const tokens = [
      "01.842", "NX-09", "AX:402", "SIG.17", "7.419", "K-204",
      "SYNC.08", "V:0.94", "M-712", "NODE.6", "0X4F9", "F:42.8",
      "C-03.7", "R:1.06", "T-88", "Z.019", "B-305", "Q:0.62",
      "FLUX.4", "L-510", "H:2.14", "E-092", "D:0.48", "S-114"
    ];
    const quad = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, -.5], [.5, .5], [-.5, .5]];
    for (const { pts, seed } of paths) {
      const lengths = [0];
      for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const total = lengths[lengths.length - 1];
      if (total < 0.18) continue;
      const step = 0.036 + seed * 0.008, start = total * 0.16;
      const token = tokens[Math.floor(seed * 997) % tokens.length];
      let cursor = 1;
      function at(d) {
        while (cursor < lengths.length - 1 && lengths[cursor] < d) cursor++;
        while (cursor > 1 && lengths[cursor - 1] > d) cursor--;
        return pts[cursor - 1].clone().lerp(pts[cursor], (d - lengths[cursor - 1]) / Math.max(1e-5, lengths[cursor] - lengths[cursor - 1]));
      }
      for (let j = 0, d = start; d + step < total; j++, d += step) {
        const slot = j % (token.length + 5);
        if (slot >= token.length) continue;
        const a = at(d), z = at(d + step), ch = dataAlphabet.indexOf(token[slot]);
        if (ch < 0) continue;
        for (const c of quad) { pos.push(a.x, a.y, a.z); next.push(z.x, z.y, z.z); corners.push(...c); meta.push(ch, seed, d, .036 + seed * .005); }
      }
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, arr, n] of [["position", pos, 3], ["aNext", next, 3], ["aCorner", corners, 2], ["aMeta", meta, 4]]) {
      geo.setAttribute(name, new THREE.Float32BufferAttribute(arr, n));
    }
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uAtlas: { value: dataAtlas } },
      vertexShader: dataVS, fragmentShader: dataFS,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    disposables.push(geo, mat);
    return mesh;
  }

  function makeNerveMesh(set) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(set.pos, 3));
    g.setAttribute("aD", new THREE.Float32BufferAttribute(set.d, 1));
    g.setAttribute("aB", new THREE.Float32BufferAttribute(set.b, 1));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(set.seed, 1));
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(set.kind, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, vertexShader: nerveVS, fragmentShader: nerveFS,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
    });
    const mesh = new THREE.LineSegments(g, m);
    if (set.dataPaths.length > 0) mesh.add(makeDataMesh(set.dataPaths));
    return { mesh, geo: g, mat: m };
  }

  function createSparkSet() { return { pos: [], size: [], seed: [], hue: [] }; }
  function addSpark(set, p, big = false) {
    set.pos.push(p.x, p.y, p.z);
    set.size.push(big ? rand(3.6, 5.5) : rand(1.3, 3.0));
    set.seed.push(rng()); set.hue.push(rng() < 0.035 ? 2 : rng());
  }
  const sparkVS = `
    attribute float aSize, aSeed, aHue;
    uniform float uPR, uH, uGrow, uCamDist, uTime;
    ${tissueMotion}
    varying float vSeed, vHue, vDepth, vReveal;
    void main(){
      vSeed = aSeed; vHue = aHue;
      vec3 pos = tissue(position, uTime);
      vec4 mv = modelViewMatrix * vec4(pos, 1.);
      vec3 w = (modelMatrix * vec4(pos, 1.)).xyz;
      vReveal = smoothstep(0., .40, uGrow * 3.4 - length(w) * .92);
      vDepth = clamp(1. - (-mv.z - (uCamDist - 1.5)) / 3.8, .28, 1.);
      gl_PointSize = clamp(aSize * uPR * (uH / 560.) * (uCamDist / max(.5, -mv.z)), 1., 14. * uPR);
      gl_Position = projectionMatrix * mv;
    }`;
  const sparkFS = `
    precision highp float;
    uniform float uTime;
    varying float vSeed, vHue, vDepth, vReveal;
    ${modePalette}
    void main(){
      float r = length(gl_PointCoord - .5) * 2.;
      if (r > 1.) discard;
      float core = pow(max(1e-4, 1. - r), 2.2);
      float tw = .32 + .68 * pow(max(1e-4, .5 + .5 * sin(uTime * (.9 + vSeed * 2.6) + vSeed * 60.)), 3.);
      vec3 col = mix(vec3(.30, .74, 1.), vec3(.88, .98, 1.), vSeed);
      if (vHue > 1.5) col = mix(vec3(1., .80, .30), vec3(.60, .88, 1.), uSuppressWarm);
      gl_FragColor = vec4(max(vec3(0.), modeColor(col, .12) * core * tw * 1.25 * vReveal * vDepth), 1.);
    }`;
  function makeSparkPoints(set) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(set.pos, 3));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(set.size, 1));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(set.seed, 1));
    g.setAttribute("aHue", new THREE.Float32BufferAttribute(set.hue, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, vertexShader: sparkVS, fragmentShader: sparkFS,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
    });
    return { points: new THREE.Points(g, m), geo: g, mat: m };
  }

  function sanitizeNormals(geo) {
    const N = geo.attributes.normal, P = geo.attributes.position;
    for (let i = 0; i < N.count; i++) {
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const l = Math.hypot(nx, ny, nz);
      if (!Number.isFinite(l) || l < 1e-5) {
        const px = P.getX(i), py = P.getY(i), pz = P.getZ(i);
        const pl = Math.hypot(px, py, pz) || 1;
        N.setXYZ(i, px / pl, py / pl, pz / pl);
      }
    }
    N.needsUpdate = true;
  }
  function surfaceWalk(start, steps, stepLen, curl, toPoint, toDir, ok) {
    const pts = [start.clone()]; let p = start.clone(); let heading = randUnit(); const ph = rng() * TAU;
    for (let i = 0; i < steps; i++) {
      const d = toDir(p); heading.addScaledVector(d, -heading.dot(d)).normalize();
      heading.applyAxisAngle(d, Math.sin(i * 0.55 + ph) * curl + (rng() - 0.5) * curl * 0.7);
      const np = p.clone().addScaledVector(heading, stepLen);
      const nd = toDir(np); if (ok && !ok(nd)) break;
      p = toPoint(nd); pts.push(p.clone());
    }
    return pts;
  }
  function smooth(pts, n) { return pts.length < 3 ? pts : new THREE.CatmullRomCurve3(pts, false, "centripetal").getPoints(n); }
  function forkOff(set, sparks, path, toPoint, toDir, ok, count, { b = 0.13, big = 0.28 } = {}) {
    for (let f = 0; f < count; f++) {
      const idx = Math.floor(rand(0.15, 0.85) * (path.length - 1));
      const br = surfaceWalk(path[idx], Math.floor(rand(5, 11)), rand(0.035, 0.06), 0.55, toPoint, toDir, ok);
      if (br.length > 2) { addPath(set, smooth(br, br.length * 2), { b, taper: 0.8 }); addSpark(sparks, br[br.length - 1], rng() < big); }
    }
  }

  const orbGroup = new THREE.Group();
  scene.add(orbGroup);

  // INNER BODY
  const innerGroup = new THREE.Group();
  orbGroup.add(innerGroup);
  {
    const geo = new THREE.SphereGeometry(1, 108, 72);
    const P = geo.attributes.position, edge = new Float32Array(P.count);
    const t = new V3();
    for (let i = 0; i < P.count; i++) { t.fromBufferAttribute(P, i).normalize(); const q = innerPoint(t); P.setXYZ(i, q.x, q.y, q.z); }
    geo.setAttribute("aEdge", new THREE.BufferAttribute(edge, 1));
    geo.computeVertexNormals(); sanitizeNormals(geo);
    const mat = makeSurfaceMat(3.3, 3.0, 0.60, false);
    innerGroup.add(new THREE.Mesh(geo, mat)); disposables.push(geo, mat);
  }
  const innerNerves = createNerveSet(), innerSparks = createSparkSet();
  for (let k = 0; k < 64; k++) {
    const d = randUnit(), end = innerPoint(d), ctrl = [hub.clone()];
    for (const s of [0.22, 0.5, 0.78]) ctrl.push(hub.clone().lerp(end, s).add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.11 * Math.sin(Math.PI * s))));
    ctrl.push(end);
    const core = smooth(ctrl, 22);
    const walk = surfaceWalk(end, Math.floor(rand(10, 26)), 0.05, 0.50, innerPoint, innerDir, null);
    addPath(innerNerves, core.concat(smooth(walk, walk.length * 2).slice(1)), { b: rand(0.22, 0.40), taper: 0.55 });
    forkOff(innerNerves, innerSparks, walk, innerPoint, innerDir, null, 2);
    addSpark(innerSparks, walk[walk.length - 1], rng() < 0.3);
  }
  for (let k = 0; k < 66; k++) {
    const d = randUnit(), len = k < 28 ? rand(0.45, 0.88) : rand(0.14, 0.42), pts = [];
    for (let s = 0; s <= 10; s++) { const f = s / 10; pts.push(hub.clone().addScaledVector(d, len * f).add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.012 * f))); }
    addPath(innerNerves, pts, { b: rand(0.32, 0.65), kind: 2, taper: 0.97 });
  }
  for (let k = 0; k < 3; k++) {
    const zap = surfaceWalk(innerPoint(randUnit()), 10, 0.055, 1.3, innerPoint, innerDir, null);
    if (zap.length > 4) addPath(innerNerves, zap, { b: 0.55, kind: 1, taper: 0.25 });
  }
  for (let i = 0; i < 950; i++) addSpark(innerSparks, innerPoint(randUnit()).multiplyScalar(rand(0.96, 1.0)), rng() < 0.06);
  for (let i = 0; i < 110; i++) addSpark(innerSparks, hub.clone().addScaledVector(randUnit(), Math.pow(rng(), 1.6) * 0.34), rng() < 0.14);
  {
    const nm = makeNerveMesh(innerNerves), sp = makeSparkPoints(innerSparks);
    innerGroup.add(nm.mesh, sp.points); disposables.push(nm.geo, nm.mat, sp.geo, sp.mat);
  }

  // FOUR OUTER TORN PATCHES
  partDefs.forEach(part => {
    const group = new THREE.Group(); orbGroup.add(group);
    const NU = 84, NV = 30, pos = [], edge = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const phi = (i / NU) * TAU, th = (0.004 + (j / NV) * 0.996) * part.extent(phi);
      const p = part.point(part.dirAt(th, phi)); pos.push(p.x, p.y, p.z); edge.push(j / NV);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
    geo.setIndex(idx); geo.computeVertexNormals(); sanitizeNormals(geo);
    const mat = makeSurfaceMat(part.seed * 2.3, 3.6, 0.72, true);
    group.add(new THREE.Mesh(geo, mat)); disposables.push(geo, mat);

    const nerves = createNerveSet(), sparks = createSparkSet();
    const toDir = p => p.clone().normalize(), toPt = d => part.point(d), ok = d => part.inside(d, 0.93);
    const randIn = () => part.dirAt(Math.sqrt(rng()) * part.extent(0) * 0.78, rng() * TAU);
    for (let k = 0; k < 30; k++) {
      let d = randIn(), tries = 0; while (!part.inside(d, 0.8) && tries++ < 12) d = randIn();
      const inner = innerPoint(d), shell = part.point(d), ctrl = [hub.clone()];
      for (const s of [0.3, 0.62]) ctrl.push(hub.clone().lerp(inner, s).add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.09 * Math.sin(Math.PI * s))));
      ctrl.push(inner);
      for (const s of [0.3, 0.65]) ctrl.push(inner.clone().lerp(shell, s).add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.05)));
      ctrl.push(shell);
      const conduit = smooth(ctrl, 34);
      const walk = surfaceWalk(shell, Math.floor(rand(12, 26)), 0.055, 0.55, toPt, toDir, ok);
      addPath(nerves, conduit.concat(smooth(walk, walk.length * 2).slice(1)), { b: rand(0.22, 0.40), taper: 0.5 });
      forkOff(nerves, sparks, walk, toPt, toDir, ok, 3);
      addSpark(sparks, walk[walk.length - 1], rng() < 0.3);
    }
    for (let k = 0; k < 38; k++) {
      const d = randIn(); if (!ok(d)) continue;
      const path = surfaceWalk(toPt(d), Math.floor(rand(13, 25)), .036, .34, toPt, toDir, ok);
      if (path.length < 4) continue;
      addPath(nerves, smooth(path, path.length * 2), { b: rand(.12, .24), taper: .7 });
      forkOff(nerves, sparks, path, toPt, toDir, ok, 2, { b: .085, big: .1 });
    }
    for (let i = 0; i < 520; i++) {
      const d = part.dirAt(Math.sqrt(rng()) * part.extent(0) * 0.8, rng() * TAU);
      if (part.inside(d, 0.9)) addSpark(sparks, part.point(d), rng() < 0.05);
    }
    for (let k = 0; k < 5; k++) {
      const zap = surfaceWalk(part.point(randIn()), 12, 0.05, 1.5, toPt, toDir, ok);
      if (zap.length > 4) addPath(nerves, zap, { b: 0.55, kind: 1, taper: 0.2 });
    }
    const nm = makeNerveMesh(nerves), sp = makeSparkPoints(sparks);
    group.add(nm.mesh, sp.points); disposables.push(nm.geo, nm.mat, sp.geo, sp.mat);
  });

  // HUB
  const hubGeo = new THREE.BufferGeometry();
  hubGeo.setAttribute("position", new THREE.Float32BufferAttribute([hub.x, hub.y, hub.z], 3));
  const hubMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uSurge: { value: 0 } },
    vertexShader: `uniform float uPR,uH,uCamDist,uSurge,uGrow,uTime;${tissueMotion} varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(tissue(position,uTime),1.);vA=smoothstep(.05,.9,uGrow);gl_PointSize=(56.+28.*uSurge)*uPR*(uH/560.)*(uCamDist/max(.5,-mv.z));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `precision highp float;${modePalette} varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float g=pow(max(1e-4,1.-r),3.0)*.60+pow(max(1e-4,1.-r),11.)*.95;gl_FragColor=vec4(max(vec3(0.),modeColor(mix(vec3(.28,.68,1.),vec3(.94,.99,1.),pow(max(1e-4,1.-r),3.8)),0.)*g*vA),1.);}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
  });
  innerGroup.add(new THREE.Points(hubGeo, hubMat));
  disposables.push(hubGeo, hubMat);

  let lastNow = performance.now(), rafId = 0, disposed = false, active = true, animationTime = 0;
  let cycleState = "forming", cycleClock = 0;
  const FORM_DURATION = 2.6;
  let modeTarget = 0, modeElapsed = 0, manualSurge = 0;
  let modeStart = { gold: 0, red: 0, charge: 0, rage: 0, suppress: 0 };
  const easeMode = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const mixMode = (a, b, t) => a + (b - a) * t;

  function setMode(next) {
    if (next === modeTarget) return;
    modeStart = { gold: U.uGold.value, red: U.uRed.value, charge: U.uCharge.value, rage: U.uRage.value, suppress: U.uSuppressWarm.value };
    modeTarget = next; modeElapsed = 0;
    if (next === 2) { U.uCharge.value = 0; U.uSuppressWarm.value = 1; }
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
    manualSurge *= Math.exp(-dt * 2.1);
    if (manualSurge < 0.005) manualSurge = 0;
    const t = modeElapsed, e = easeMode, a = modeStart;
    if (modeTarget === 2) {
      const lead = .95 * (1 - Math.max(a.gold, a.red));
      const f = e((t - lead) / 1.35);
      U.uGold.value = a.gold * (1 - f);
      U.uRed.value = mixMode(a.red, 1, f);
      U.uCharge.value = 0;
      U.uRage.value = Math.max(mixMode(a.rage, 1, e(t / .55)), manualSurge);
      U.uSuppressWarm.value = 1;
    } else if (modeTarget === 1) {
      const f = e((t - .2) / 1.35);
      U.uGold.value = mixMode(a.gold, 1, f);
      U.uRed.value = a.red * (1 - f);
      U.uCharge.value = Math.max(mixMode(a.charge, .9, e(t / .85)), manualSurge);
      U.uRage.value = a.rage * (1 - e(t / .55));
      U.uSuppressWarm.value = a.suppress * (1 - e(t / 1.35));
    } else {
      const f = e(t / 1.0);
      U.uGold.value = a.gold * (1 - f);
      U.uRed.value = a.red * (1 - f);
      U.uCharge.value = Math.max(a.charge * (1 - e(t / .7)), manualSurge * 0.75);
      U.uRage.value = a.rage * (1 - e(t / .55));
      U.uSuppressWarm.value = a.suppress * (1 - f);
    }
  }

  function animate(now = performance.now()) {
    if (disposed || !active) return;
    rafId = requestAnimationFrame(animate);
    const delta = Math.min(Math.max(0, (now - lastNow) * 0.001), 0.1);
    lastNow = now;
    updateMode(delta);
    animationTime += delta;
    const t = animationTime;
    U.uTime.value = t;
    if (cycleState === "forming") {
      cycleClock += delta;
      U.uGrow.value = THREE.MathUtils.smoothstep(cycleClock, 0, FORM_DURATION);
      if (cycleClock >= FORM_DURATION) { cycleState = "stable"; U.uGrow.value = 1; }
    } else {
      U.uGrow.value = 1;
    }
    U.uCamDist.value = camera.position.distanceTo(controls.target);
    hubMat.uniforms.uSurge.value = Math.max(Math.pow(Math.max(0, Math.sin(t * 0.65)), 5), manualSurge * 1.4);

    orbGroup.rotation.y = Math.sin(t * 0.22) * 0.14 + t * 0.042;
    orbGroup.rotation.x = Math.sin(t * 0.17) * 0.055;
    orbGroup.scale.setScalar(1 + 0.012 * Math.sin(t * 0.6) + manualSurge * 0.045);
    bloom.strength = 0.24 + Math.sin(t * 0.8) * 0.025 + manualSurge * 0.28;
    controls.update();
    composer.render();
  }

  function onResize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    const pr = getPR();
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); composer.setSize(w, h);
    finishPass.uniforms.uTexel.value.set(1 / (w * pr), 1 / (h * pr));
    U.uPR.value = pr; U.uH.value = h;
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
        lastNow = performance.now();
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
      dataAtlas.dispose();
      disposables.forEach(d => d.dispose());
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
