import { createOrbScene } from "./huds/orb-scene.js";
import { createCoreScene } from "./huds/core-scene.js";

(function () {
  "use strict";

  const C = window.ULTRON_CONFIG || {};
  const $ = id => document.getElementById(id);

  // 1. Hydrate configuration
  const product = C.productName || "ULTRON AI – Desktop Edition";
  const dev = C.developer || "KS Muhammad Abdullah";
  document.title = product + " by " + dev;

  if ($("pname")) $("pname").textContent = product;
  if ($("price") && C.price) $("price").textContent = C.price;
  if ($("pnote") && C.priceNote) $("pnote").textContent = C.priceNote;
  if ($("editionLabel") && C.editionLabel) $("editionLabel").textContent = C.editionLabel;
  if ($("devName")) $("devName").textContent = dev;
  if ($("footDev")) $("footDev").textContent = dev;
  if (C.supportContact && $("support")) {
    const link = $("support").querySelector("a");
    if (link) { link.href = "mailto:" + C.supportContact; link.textContent = C.supportContact; }
  }

  // Checkout link (Whop)
  const hasValidCheckout = /^https:\/\//i.test((C.checkoutUrl || "").trim());
  const checkoutBtn = $("checkout");
  const coNote = $("coNote");
  if (checkoutBtn) {
    if (hasValidCheckout) {
      checkoutBtn.href = C.checkoutUrl.trim();
      checkoutBtn.target = "_blank";
      checkoutBtn.rel = "noopener noreferrer";
    } else {
      checkoutBtn.textContent = "Checkout link not configured";
      if (coNote) {
        coNote.hidden = false;
        coNote.textContent = "Developer note: set checkoutUrl in config.js to your Whop product URL (https://...).";
      }
      checkoutBtn.addEventListener("click", e => e.preventDefault());
    }
  }

  // Optional hero image and demo video from assets/
  if (C.heroImage && $("holo")) {
    const im = $("holo");
    im.onload = () => { im.hidden = false; $("vis").classList.add("has-img"); };
    im.onerror = () => im.remove();
    im.src = C.heroImage;
  }

  // Only play one demo at a time; do not autoplay or fetch video on initial load.
  const demos = Array.from(document.querySelectorAll("#demo video"));
  demos.forEach(video => video.addEventListener("play", () => {
    demos.forEach(other => { if (other !== video) other.pause(); });
  }));

  // 2. Mobile navigation
  const menuBtn = $("menuBtn");
  const mobileNav = $("mobileNav");
  if (menuBtn && mobileNav) {
    const closeNav = () => {
      menuBtn.setAttribute("aria-expanded", "false");
      mobileNav.hidden = true;
    };
    menuBtn.addEventListener("click", () => {
      const open = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", String(!open));
      mobileNav.hidden = open;
    });
    mobileNav.querySelectorAll("a").forEach(a => a.addEventListener("click", closeNav));
    addEventListener("keydown", e => { if (e.key === "Escape") closeNav(); });
  }

  // 3. Subtle scroll reveal
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveals = document.querySelectorAll(".reveal");
  if (!reduce && "IntersectionObserver" in window && reveals.length) {
    document.documentElement.classList.add("js-anim");
    const revObs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    reveals.forEach(el => revObs.observe(el));
  } else {
    reveals.forEach(el => el.classList.add("in"));
  }

  // 4. Unified HUD & Mode State
  const MODES = {
    blue: { idx: 0, rgb: [78, 164, 255], label: "STANDBY · BLUE" },
    gold: { idx: 1, rgb: [242, 189, 70], label: "THINKING · GOLD" },
    red:  { idx: 2, rgb: [255, 90, 73],  label: "INTENSE · RED" }
  };

  let activeMode = "blue";
  let activeHud = "orb"; // "orb" | "core"
  let col = MODES.blue.rgb.slice();
  let orbScene = null;
  let coreScene = null;
  let threeDeps = null;
  let stageVisible = true;
  let fallbackPulse = 0;

  const stage = $("holoStage");
  const glOrb = $("glOrb");
  const glCore = $("glCore");

  function getActiveWebGL() {
    return activeHud === "core" ? coreScene : orbScene;
  }

  function syncWebGLActive() {
    if (orbScene) orbScene.setActive(stageVisible && activeHud === "orb");
    if (coreScene) coreScene.setActive(stageVisible && activeHud === "core");
  }

  function ensureCoreScene() {
    if (coreScene || !threeDeps || !glCore) return coreScene;
    const wasHidden = glCore.hidden;
    if (wasHidden) {
      glCore.style.visibility = "hidden";
      glCore.hidden = false;
    }
    try {
      coreScene = createCoreScene(glCore, threeDeps);
      coreScene.setMode(MODES[activeMode].idx);
      coreScene.setActive(stageVisible && activeHud === "core");
    } finally {
      if (wasHidden) {
        glCore.hidden = activeHud !== "core";
        glCore.style.visibility = "";
      }
    }
    return coreScene;
  }

  function setMode(nextMode) {
    if (!MODES[nextMode]) return;
    activeMode = nextMode;
    const { idx, rgb, label } = MODES[nextMode];
    const root = document.documentElement.style;
    root.setProperty("--acc-r", String(rgb[0]));
    root.setProperty("--acc-g", String(rgb[1]));
    root.setProperty("--acc-b", String(rgb[2]));

    if ($("stateReadout")) $("stateReadout").textContent = label;
    document.querySelectorAll(".modes button").forEach(b => b.classList.toggle("on", b.dataset.m === nextMode));
    document.querySelectorAll("[data-state-card]").forEach(c => c.classList.toggle("on", c.dataset.stateCard === nextMode));

    if (orbScene) orbScene.setMode(idx);
    if (coreScene) coreScene.setMode(idx);
    fallbackPulse = Math.max(fallbackPulse, 0.55);
  }

  function setHud(nextHud) {
    activeHud = nextHud === "core" ? "core" : "orb";
    if ($("hudReadout")) {
      $("hudReadout").textContent = activeHud === "core"
        ? "HUD 02 // NEURAL CORE"
        : "HUD 01 // ULTRON ORB";
    }
    document.querySelectorAll(".hud-switch button").forEach(b => b.classList.toggle("on", b.dataset.hud === activeHud));

    if (threeDeps && glOrb && glCore) {
      if (activeHud === "core") ensureCoreScene();
      glOrb.hidden = activeHud !== "orb";
      glCore.hidden = activeHud !== "core";
      syncWebGLActive();
      const active = getActiveWebGL();
      if (active) active.setMode(MODES[activeMode].idx);
    }
    fallbackPulse = Math.max(fallbackPulse, 0.45);
  }

  function triggerPulse() {
    const active = getActiveWebGL();
    if (active) active.triggerPulse();
    fallbackPulse = 1.0;
  }

  document.querySelectorAll(".modes button").forEach(b => {
    b.addEventListener("click", () => {
      setMode(b.dataset.m);
      triggerPulse();
    });
  });

  document.querySelectorAll("[data-state-card]").forEach(card => {
    card.addEventListener("click", () => {
      setMode(card.dataset.stateCard);
      triggerPulse();
    });
  });

  document.querySelectorAll(".hud-switch button").forEach(b => {
    b.addEventListener("click", () => setHud(b.dataset.hud));
  });

  if ($("pulseBtn")) {
    $("pulseBtn").addEventListener("click", triggerPulse);
  }

  if (stage) {
    let downX = 0, downY = 0;
    stage.addEventListener("pointerdown", e => { downX = e.clientX; downY = e.clientY; }, { passive: true });
    stage.addEventListener("pointerup", e => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 5) triggerPulse();
    }, { passive: true });
    stage.addEventListener("dblclick", () => {
      const active = getActiveWebGL();
      if (active) active.resetView();
    });
  }

  if (stage && "IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      stageVisible = entries[0].isIntersecting;
      syncWebGLActive();
    }, { threshold: 0.02 }).observe(stage);
  }

  // 5. Initialize Authentic Three.js WebGL Scenes (with 2D Fallback)
  async function initThreeHUDs() {
    if (!glOrb || !glCore || !stage) return false;
    try {
      const [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }] = await Promise.all([
        import("three"),
        import("three/addons/controls/OrbitControls.js"),
        import("three/addons/postprocessing/EffectComposer.js"),
        import("three/addons/postprocessing/RenderPass.js"),
        import("three/addons/postprocessing/UnrealBloomPass.js"),
        import("three/addons/postprocessing/ShaderPass.js")
      ]);
      threeDeps = { THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass };
      orbScene = createOrbScene(glOrb, threeDeps);
      orbScene.setMode(MODES[activeMode].idx);
      stage.classList.add("has-webgl");
      syncWebGLActive();

      // Warm up Core HUD silently on idle so switching is instant
      const warmCore = () => {
        if (!coreScene && threeDeps) ensureCoreScene();
      };
      if ("requestIdleCallback" in window) {
        requestIdleCallback(warmCore, { timeout: 2600 });
      } else {
        setTimeout(warmCore, 1400);
      }
      return true;
    } catch (err) {
      console.warn("WebGL Three.js HUD unavailable, using 2D canvas fallback:", err);
      return false;
    }
  }

  // 6. 2D Canvas Fallback + Ambient Drifting Dust Field
  const orbFallback = $("orb");
  const ox = orbFallback ? orbFallback.getContext("2d") : null;
  let webglReady = false;
  let t = 0;

  const compact = innerWidth < 720;
  const N = compact ? 700 : 1200;
  const P = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996323;
    P.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }

  function renderFallback() {
    if (!ox || !orbFallback || webglReady) return;
    const OW = orbFallback.width, cx = OW * 0.5, cy = OW * 0.5, R = OW * 0.295;
    fallbackPulse *= 0.945;
    const c = col.map(Math.round);
    ox.clearRect(0, 0, OW, OW);
    const g = ox.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.9);
    g.addColorStop(0, "rgba(" + c + "," + (0.22 + fallbackPulse * 0.14).toFixed(3) + ")");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ox.fillStyle = g;
    ox.fillRect(0, 0, OW, OW);

    const cyaw = Math.cos(t), syaw = Math.sin(t), cp = Math.cos(0.32), sp = Math.sin(0.32);
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const w = 1 + fallbackPulse * 0.08 * Math.sin(t * 8 + p[1] * 4);
      const x = p[0] * w * cyaw + p[2] * w * syaw;
      let z = -p[0] * w * syaw + p[2] * w * cyaw;
      const y = p[1] * w * cp - z * sp;
      z = p[1] * w * sp + z * cp;
      const f = 1 / (1 - z * 0.26);
      const d = Math.max(0, Math.min(1, (z + 1.6) / 3.2));
      ox.fillStyle = "rgba(" + c + "," + (0.2 + d * 0.78).toFixed(3) + ")";
      const sz = 2.6 * f;
      ox.fillRect(cx + x * R * f - sz * 0.5, cy + y * R * f - sz * 0.5, sz, sz);
    }
  }

  // Ambient dust field behind page
  const fieldCanvas = $("field");
  const fx = fieldCanvas ? fieldCanvas.getContext("2d") : null;
  const stars = [];
  let FW = 0, FH = 0;

  function resizeField() {
    if (!fieldCanvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    FW = fieldCanvas.width = Math.floor(innerWidth * dpr);
    FH = fieldCanvas.height = Math.floor(innerHeight * dpr);
  }
  if (fieldCanvas && fx) {
    resizeField();
    addEventListener("resize", resizeField, { passive: true });
    for (let s = 0; s < 64; s++) {
      stars.push([Math.random(), Math.random(), Math.random() * 0.5 + 0.18, Math.random() * 0.000045 + 0.000015]);
    }
  }

  function loop() {
    const targetRgb = MODES[activeMode].rgb;
    for (let k = 0; k < 3; k++) col[k] += (targetRgb[k] - col[k]) * 0.065;
    if (!webglReady && stageVisible) {
      renderFallback();
      if (!reduce) t += 0.004;
    }
    if (fx) {
      fx.clearRect(0, 0, FW, FH);
      const c = col.map(Math.round);
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        if (!reduce) { st[1] -= st[3]; if (st[1] < 0) st[1] = 1; }
        fx.fillStyle = "rgba(" + c + "," + (st[2] * 0.55).toFixed(3) + ")";
        fx.fillRect(st[0] * FW, st[1] * FH, 1.5, 1.5);
      }
    }
    requestAnimationFrame(loop);
  }
  loop();

  initThreeHUDs().then(ok => {
    webglReady = ok;
  });

  window.addEventListener("pagehide", () => {
    if (orbScene) orbScene.dispose();
    if (coreScene) coreScene.dispose();
  });
})();
