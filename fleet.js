// Hero scene: an isometric "technical drawing" of a RHEL fleet across AWS and Azure.
// A GitLab CI node fires a patch cycle every few seconds; the wave rolls through
// both clusters, lifting each host and turning its LED from orange back to green.
import * as THREE from "three";

const host = document.getElementById("fleet");
if (host) {
  try {
    init(host);
  } catch (err) {
    console.warn("Fleet scene disabled:", err);
    host.classList.add("is-off");
  }
}

function init(host) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = getComputedStyle(document.documentElement);
  const cssColor = (name, fallback) => new THREE.Color((css.getPropertyValue(name).trim() || fallback));

  const INK = cssColor("--ink", "#141414");
  const PAPER = cssColor("--paper", "#eeebe3");
  const SIGNAL = cssColor("--signal", "#ff4f1a");
  const OK = cssColor("--ok", "#1f9d55");

  // ---------- Renderer / camera ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, -100, 100);
  camera.position.set(10, 8.2, 10);
  camera.lookAt(0, 0, 0);

  const rig = new THREE.Group();      // rotated by pointer / drag / scroll
  const content = new THREE.Group();  // centred inside the rig
  rig.add(content);
  scene.add(rig);

  // ---------- Shared geometry & materials ----------
  const W = 0.82, H = 0.46, D = 0.82, GAP = 1.14;

  const boxGeo = new THREE.BoxGeometry(W, H, D);
  boxGeo.translate(0, H / 2, 0);

  // Box outline plus one "drive bay" line across the front face
  const edgePos = Array.from(new THREE.EdgesGeometry(boxGeo).attributes.position.array);
  const fz = D / 2 + 0.002;
  edgePos.push(-W / 2 + 0.08, H * 0.32, fz, W / 2 - 0.08, H * 0.32, fz);
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgePos, 3));

  const flat = (c) => new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const top = PAPER.clone().lerp(INK, 0.09);
  const sideX = PAPER.clone().lerp(INK, 0.035);
  const sideZ = PAPER.clone().multiplyScalar(0.6);
  // BoxGeometry groups: +x, -x, +y, -y, +z, -z
  const coolMats = [flat(sideX), flat(sideX), flat(top), flat(top), flat(sideZ), flat(sideZ)];
  const hotMats = [
    flat(sideX.clone().lerp(SIGNAL, 0.25)), flat(sideX.clone().lerp(SIGNAL, 0.25)),
    flat(top.clone().lerp(SIGNAL, 0.3)), flat(top.clone().lerp(SIGNAL, 0.3)),
    flat(sideZ.clone().lerp(SIGNAL, 0.25)), flat(sideZ.clone().lerp(SIGNAL, 0.25)),
  ];

  const ledGeo = new THREE.PlaneGeometry(0.15, 0.06);

  // ---------- Hosts ----------
  const clusters = [
    { key: "aws", cols: 8, rows: 6, cx: -5.6 },
    { key: "azure", cols: 7, rows: 6, cx: 5.4 },
  ];
  const hosts = [];
  const meshes = [];
  const anchors = {};
  const PLATE_M = 0.62;

  const dashed = new THREE.LineDashedMaterial({ color: INK, dashSize: 0.22, gapSize: 0.16 });
  const solidInk = new THREE.LineBasicMaterial({ color: INK });

  clusters.forEach((cl) => {
    const ox = cl.cx - ((cl.cols - 1) * GAP) / 2;
    const oz = -((cl.rows - 1) * GAP) / 2;
    let n = 0;
    for (let r = 0; r < cl.rows; r++) {
      for (let c = 0; c < cl.cols; c++) {
        n++;
        const g = new THREE.Group();
        g.position.set(ox + c * GAP, 0, oz + r * GAP);

        const mesh = new THREE.Mesh(boxGeo, coolMats);
        const edgeMat = new THREE.LineBasicMaterial({ color: INK.clone() });
        const edges = new THREE.LineSegments(edgeGeo, edgeMat);
        const ledMat = new THREE.MeshBasicMaterial({ color: OK.clone() });
        const led = new THREE.Mesh(ledGeo, ledMat);
        led.position.set(W / 2 - 0.16, H * 0.66, fz + 0.001);

        g.add(mesh, edges, led);
        content.add(g);

        mesh.userData.index = hosts.length;
        meshes.push(mesh);
        hosts.push({
          group: g, mesh, edgeMat, ledMat,
          base: g.position.clone(),
          name: `${cl.key}-rhel-${String(n).padStart(3, "0")}`,
          cloud: cl.key === "aws" ? "AWS" : "Azure",
          hover: 0,
          seed: Math.random(),
          blinkAt: Math.random() * 8,
        });
      }
    }

    // Floor plate (dashed outline) with corner ticks
    const x0 = ox - PLATE_M, x1 = ox + (cl.cols - 1) * GAP + PLATE_M;
    const z0 = oz - PLATE_M, z1 = -oz + PLATE_M;
    const plate = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 0, z0),
        new THREE.Vector3(x1, 0, z1), new THREE.Vector3(x0, 0, z1),
      ]),
      dashed
    );
    plate.computeLineDistances();
    content.add(plate);

    const t = 0.45, ticks = [];
    [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]].forEach(([x, z, sx, sz]) => {
      ticks.push(x, 0, z, x + t * sx, 0, z, x, 0, z, x, 0, z + t * sz);
    });
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.Float32BufferAttribute(ticks, 3));
    content.add(new THREE.LineSegments(tg, solidInk));

    anchors[cl.key] = new THREE.Vector3(x0, 0, z0);
    cl.frontMid = new THREE.Vector3(cl.cx, 0, z1);
  });

  // ---------- CI node + pipeline lines ----------
  const ciPos = new THREE.Vector3(0, 0, clusters[0].frontMid.z + 2.4);
  const ciGeo = new THREE.BoxGeometry(1.8, 0.32, 1.0);
  ciGeo.translate(0, 0.16, 0);
  const ciEdgeMat = new THREE.LineBasicMaterial({ color: SIGNAL.clone() });
  const ci = new THREE.Group();
  ci.position.copy(ciPos);
  ci.add(new THREE.Mesh(ciGeo, coolMats), new THREE.LineSegments(new THREE.EdgesGeometry(ciGeo), ciEdgeMat));
  content.add(ci);
  anchors.ci = ciPos.clone().add(new THREE.Vector3(0.9, 0, 0.5));

  const pipeMat = new THREE.LineDashedMaterial({ color: SIGNAL, dashSize: 0.18, gapSize: 0.12 });
  clusters.forEach((cl) => {
    const side = Math.sign(cl.cx);
    const pts = [
      new THREE.Vector3(ciPos.x + side * 0.9, 0, ciPos.z),
      new THREE.Vector3(cl.frontMid.x, 0, ciPos.z),
      cl.frontMid.clone(),
    ];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), pipeMat);
    line.computeLineDistances();
    content.add(line);
  });

  // Pulses that travel from the CI node to each cluster when a cycle starts
  const pulseGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const pulseMat = new THREE.MeshBasicMaterial({ color: SIGNAL });
  const pulses = clusters.map((cl) => {
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    m.visible = false;
    content.add(m);
    const side = Math.sign(cl.cx);
    const a = new THREE.Vector3(ciPos.x + side * 0.9, 0.11, ciPos.z);
    const b = new THREE.Vector3(cl.frontMid.x, 0.11, ciPos.z);
    const c = cl.frontMid.clone().setY(0.11);
    return { m, path: [a, b, c] };
  });

  // Centre the drawing inside the rig
  const bounds = new THREE.Box3().setFromObject(content);
  const centre = bounds.getCenter(new THREE.Vector3());
  content.position.set(-centre.x, 0, -centre.z);
  bounds.translate(new THREE.Vector3(-centre.x, 0, -centre.z));
  bounds.max.y += 1.4; // room for lifted hosts

  // ---------- Patch wave ----------
  const PERIOD = 7.0, DUR = 0.9, DELAY0 = 1.0, PER_UNIT = 0.085;
  const waveOrigin = ciPos.clone();
  hosts.forEach((h) => { h.delay = DELAY0 + h.base.distanceTo(waveOrigin) * PER_UNIT; });
  const lastDelay = Math.max(...hosts.map((h) => h.delay));

  const statusEl = document.getElementById("fleetStatus");
  const statusText = statusEl && statusEl.querySelector(".fs-text");
  let lastStatus = "";
  const setStatus = (text, busy) => {
    if (!statusEl || text === lastStatus) return;
    lastStatus = text;
    statusText.textContent = text;
    statusEl.classList.toggle("busy", busy);
  };

  // ---------- Framing ----------
  const v = new THREE.Vector3();
  function frame() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.updateMatrixWorld();
    const inv = camera.matrixWorldInverse;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z);
      v.applyMatrix4(inv);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    const pad = 1.06;
    let halfW = ((maxX - minX) / 2) * pad;
    let halfH = ((maxY - minY) / 2) * pad;
    const aspect = w / h;
    if (halfW / halfH > aspect) halfH = halfW / aspect; else halfW = halfH * aspect;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    camera.left = cx - halfW; camera.right = cx + halfW;
    camera.top = cy + halfH; camera.bottom = cy - halfH;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(frame).observe(host);
  frame();

  // ---------- Labels ----------
  const labels = [...host.querySelectorAll(".fleet-label")].map((el) => ({ el, anchor: anchors[el.dataset.anchor] }));
  function placeLabels() {
    const w = host.clientWidth, h = host.clientHeight;
    labels.forEach(({ el, anchor }) => {
      if (!anchor) return;
      v.copy(anchor).applyMatrix4(content.matrixWorld).project(camera);
      const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
      const lift = el.classList.contains("small") ? "60%" : "-140%";
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${lift})`;
    });
  }

  // ---------- Interaction ----------
  const tip = document.getElementById("vmTip");
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(9, 9);
  let hovered = -1, pointerIn = false, tipX = 0, tipY = 0;
  let px = 0, py = 0;              // pointer offset for parallax
  let dragRot = 0, dragging = false, lastX = 0;

  const canvas = renderer.domElement;
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    tipX = e.clientX - r.left; tipY = e.clientY - r.top;
    ndc.set((tipX / r.width) * 2 - 1, -(tipY / r.height) * 2 + 1);
    px = ndc.x; py = ndc.y;
    pointerIn = true;
    if (dragging) {
      dragRot = THREE.MathUtils.clamp(dragRot + (e.clientX - lastX) * 0.006, -1.2, 1.2);
      lastX = e.clientX;
    }
  });
  canvas.addEventListener("pointerleave", () => { pointerIn = false; ndc.set(9, 9); px = py = 0; dragging = false; });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || e.isPrimary) { dragging = true; lastX = e.clientX; }
  });
  window.addEventListener("pointerup", () => { dragging = false; });

  function updateHover() {
    let idx = -1;
    if (pointerIn) {
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) idx = hit.object.userData.index;
    }
    if (idx !== hovered) {
      hovered = idx;
      if (idx >= 0) {
        const h = hosts[idx];
        tip.innerHTML =
          `<strong>${h.name}</strong>` +
          `<span>cloud <b>${h.cloud}</b></span>` +
          `<span>os <b>RHEL</b></span>` +
          `<span>baseline <em>CIS ✓</em></span>` +
          `<span>patches <em>current</em></span>`;
        tip.classList.add("show");
      } else {
        tip.classList.remove("show");
      }
    }
    if (hovered >= 0) {
      const flip = tipX > host.clientWidth - 200;
      tip.style.transform = `translate(${tipX + (flip ? -190 : 16)}px, ${tipY + 16}px)`;
    }
  }

  // ---------- Visibility / scroll ----------
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { threshold: 0 })
    .observe(host);

  const hero = host.closest(".hero");
  const scrollProgress = () => {
    const r = hero.getBoundingClientRect();
    return THREE.MathUtils.clamp(-r.top / Math.max(r.height, 1), 0, 1);
  };

  // ---------- Loop ----------
  const clock = new THREE.Clock();
  const tmpColor = new THREE.Color();
  let rot = 0, tiltX = 0, running = false;

  function loop() {
    if (running) return;
    running = true;
    requestAnimationFrame(step);
  }

  function step() {
    if (!visible) { running = false; return; }
    const t = clock.getElapsedTime();
    const sp = scrollProgress();

    // Rig motion: idle sway + pointer parallax + drag + scroll
    const sway = reduce ? 0 : Math.sin(t * 0.25) * 0.08;
    const targetRot = sway + px * 0.12 + dragRot + sp * 0.7;
    rot += (targetRot - rot) * 0.08;
    tiltX += ((reduce ? 0 : py * 0.04) - tiltX) * 0.08;
    rig.rotation.set(tiltX, rot, 0);

    // Wave phase
    const cycleT = reduce ? -1 : t % PERIOD;
    let patched = 0, inFlight = false;

    // CI node + pulses
    const ciHot = cycleT >= 0 && cycleT < DELAY0;
    ciEdgeMat.color.copy(ciHot && Math.floor(cycleT * 8) % 2 === 0 ? INK : SIGNAL);
    pulses.forEach(({ m, path }) => {
      const p = cycleT >= 0.15 && cycleT < DELAY0 ? (cycleT - 0.15) / (DELAY0 - 0.15) : -1;
      m.visible = p >= 0;
      if (p >= 0) {
        const lenA = path[0].distanceTo(path[1]), lenB = path[1].distanceTo(path[2]);
        const d = p * (lenA + lenB);
        if (d < lenA) m.position.lerpVectors(path[0], path[1], d / lenA);
        else m.position.lerpVectors(path[1], path[2], (d - lenA) / lenB);
      }
    });

    hosts.forEach((h, i) => {
      const local = cycleT - h.delay;
      let lift = 0, heat = 0;
      if (local >= 0 && local < DUR) {
        const k = local / DUR;
        lift = Math.sin(k * Math.PI) * 0.55;
        heat = Math.sin(k * Math.PI);
        inFlight = true;
      }
      if (cycleT < 0 || local >= DUR * 0.5) patched++;

      // hover
      h.hover += ((i === hovered ? 1 : 0) - h.hover) * 0.2;
      lift += h.hover * 0.4;

      // scroll "explode"
      lift += sp * (0.4 + h.seed * 2.2);

      h.group.position.y = lift;
      const hot = Math.max(heat, h.hover);
      h.edgeMat.color.copy(tmpColor.copy(INK).lerp(SIGNAL, hot));
      h.mesh.material = hot > 0.5 ? hotMats : coolMats;

      // LED: orange while patching, green when done, occasional idle blink
      if (heat > 0.05) h.ledMat.color.copy(SIGNAL);
      else {
        h.ledMat.color.copy(OK);
        if (!reduce) {
          const b = (t + h.blinkAt) % 8;
          if (b < 0.12) h.ledMat.color.copy(INK);
        }
      }
    });

    if (reduce) setStatus("90 HOSTS · CIS BASELINE", false);
    else if (cycleT < DELAY0) setStatus("PIPELINE ▸ PATCH CYCLE QUEUED", true);
    else if (inFlight || cycleT < lastDelay + DUR) setStatus(`PATCHING ▸ ${String(patched).padStart(2, "0")}/${hosts.length} HOSTS`, true);
    else setStatus(`${hosts.length}/${hosts.length} PATCHED · CIS BASELINE PASS`, false);

    updateHover();
    renderer.render(scene, camera);
    placeLabels();
    requestAnimationFrame(step);
  }

  loop();
}
