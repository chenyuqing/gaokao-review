import * as T from 'three';

export function createCrossSubjectStage(canvas, labelsContainer, onSelectSection) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 180);
  const sun = new T.DirectionalLight(0xfff1dc, 2.0);
  sun.position.set(-8, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -12;
  const hemi = new T.HemisphereLight(0xffffff, 0xdbe7e3, 1.55);
  const fill = new T.DirectionalLight(0xcbe8ff, 0.9);
  fill.position.set(8, 8, -10);
  scene.add(sun, hemi, fill);

  const worldRoot = new T.Group();
  scene.add(worldRoot);

  let yaw = 0.08;
  let pitch = 0.42;
  let dist = 16.5;
  let dragging = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;
  let activeSection = 0;
  let playing = false;
  let elapsed = 0;
  let lastTick = performance.now();
  let paramMap = {};
  let propRecords = [];
  let rafId = 0;

  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  const texLoader = new T.TextureLoader();

  function parseColor(hex, fallback = 0x148b67) {
    if (!hex || typeof hex !== 'string') return fallback;
    try { return new T.Color(hex).getHex(); } catch { return fallback; }
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      child.traverse?.((node) => {
        if (node.geometry) node.geometry.dispose?.();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose?.());
          else node.material.dispose?.();
        }
      });
    }
  }

  function mat(color, opts = {}) {
    return new T.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.65,
      metalness: opts.metalness ?? 0.08,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1.0,
      side: opts.doubleSide ? T.DoubleSide : T.FrontSide
    });
  }

  function buildPropMesh(obj, themeHex) {
    const g = new T.Group();
    const col = parseColor(obj.color, parseColor(themeHex));
    const kind = (obj.kind || 'prism').toLowerCase();
    const alpha = typeof obj.opacity === 'number' ? Math.max(0.2, Math.min(1, obj.opacity)) : 1;
    const mMain = mat(col, { transparent: alpha < 0.99, opacity: alpha });
    const mWhite = mat(0xfffdf8, { roughness: 0.78 });
    const mGold = mat(0xf5b942, { roughness: 0.4, metalness: 0.35 });
    const mGlass = mat(0xbfe9ff, { roughness: 0.2, transparent: true, opacity: 0.55 });

    const addMesh = (geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const mesh = new T.Mesh(geo, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };

    if (kind === 'mountain' || kind === 'terrain' || kind === 'ridge') {
      addMesh(new T.ConeGeometry(1.15, 1.85, 6), mMain, 0, 0.92, 0);
      addMesh(new T.ConeGeometry(0.75, 1.25, 6), mat(0x6da876), -0.65, 0.62, 0.3);
      addMesh(new T.ConeGeometry(0.36, 0.56, 6), mWhite, 0, 1.56, 0);
    } else if (kind === 'pavilion') {
      for (const [px, pz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
        addMesh(new T.CylinderGeometry(0.08, 0.09, 1.0, 10), mat(0xa8382b), px, 0.5, pz);
      }
      addMesh(new T.BoxGeometry(1.5, 0.16, 1.5), mat(0xe4d7c3), 0, 0.08, 0);
      addMesh(new T.ConeGeometry(1.18, 0.65, 4), mMain, 0, 1.28, 0, 0, Math.PI / 4);
      addMesh(new T.ConeGeometry(0.78, 0.48, 4), mGold, 0, 1.65, 0, 0, Math.PI / 4);
    } else if (kind === 'river' || kind === 'wave') {
      const geo = new T.BoxGeometry(2.6, 0.14, 0.85, 12, 1, 2);
      addMesh(geo, mat(0x3b9be8, { roughness: 0.25, transparent: true, opacity: 0.85 }), 0, 0.1, 0);
      addMesh(new T.TorusGeometry(0.28, 0.06, 8, 18, Math.PI), mWhite, -0.5, 0.2, 0);
      addMesh(new T.TorusGeometry(0.28, 0.06, 8, 18, Math.PI), mWhite, 0.45, 0.2, 0);
    } else if (kind === 'scroll') {
      addMesh(new T.BoxGeometry(1.5, 0.1, 0.95), mat(0xf6ebd2), 0, 0.14, 0);
      addMesh(new T.CylinderGeometry(0.14, 0.14, 1.15, 14), mGold, -0.78, 0.16, 0, Math.PI / 2, 0, 0);
      addMesh(new T.CylinderGeometry(0.14, 0.14, 1.15, 14), mGold, 0.78, 0.16, 0, Math.PI / 2, 0, 0);
    } else if (kind === 'axes') {
      addMesh(new T.CylinderGeometry(0.04, 0.04, 2.2, 10), mat(0xe11d48), 1.0, 0.2, 0, 0, 0, -Math.PI / 2);
      addMesh(new T.ConeGeometry(0.12, 0.3, 10), mat(0xe11d48), 2.1, 0.2, 0, 0, 0, -Math.PI / 2);
      addMesh(new T.CylinderGeometry(0.04, 0.04, 2.2, 10), mat(0x16a34a), 0, 1.2, 0);
      addMesh(new T.ConeGeometry(0.12, 0.3, 10), mat(0x16a34a), 0, 2.3, 0);
      addMesh(new T.CylinderGeometry(0.04, 0.04, 2.2, 10), mat(0x2563eb), 0, 0.2, 1.0, Math.PI / 2, 0, 0);
      addMesh(new T.ConeGeometry(0.12, 0.3, 10), mat(0x2563eb), 0, 0.2, 2.1, Math.PI / 2, 0, 0);
    } else if (kind === 'cone') {
      addMesh(new T.ConeGeometry(0.75, 1.7, 24), mMain, 0, 0.85, 0);
    } else if (kind === 'cylinder' || kind === 'pillar' || kind === 'timeline_pillar') {
      addMesh(new T.BoxGeometry(1.1, 0.22, 1.1), mat(0xdcd4c4), 0, 0.11, 0);
      addMesh(new T.CylinderGeometry(0.42, 0.48, 1.7, 18), mMain, 0, 1.05, 0);
      addMesh(new T.BoxGeometry(1.05, 0.18, 1.05), mGold, 0, 1.98, 0);
    } else if (kind === 'sphere') {
      addMesh(new T.SphereGeometry(0.72, 24, 18), mMain, 0, 0.82, 0);
    } else if (kind === 'plane') {
      addMesh(new T.BoxGeometry(2.0, 0.08, 1.5), mat(col, { transparent: true, opacity: 0.65 }), 0, 0.75, 0, 0.25, 0.2, 0);
    } else if (kind === 'vector' || kind === 'arrow_flow') {
      addMesh(new T.CylinderGeometry(0.09, 0.09, 1.5, 12), mMain, 0, 0.8, 0, 0, 0, -Math.PI / 4);
      addMesh(new T.ConeGeometry(0.24, 0.45, 14), mGold, 0.56, 1.36, 0, 0, 0, -Math.PI / 4);
    } else if (kind === 'ramp') {
      const shape = new T.Shape();
      shape.moveTo(-1.1, 0);
      shape.lineTo(1.1, 0);
      shape.lineTo(-1.1, 1.2);
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
      geo.translate(0, 0, -0.5);
      addMesh(geo, mMain, 0, 0, 0);
      addMesh(new T.BoxGeometry(0.45, 0.36, 0.45), mGold, -0.3, 0.95, 0, 0, 0, -0.5);
    } else if (kind === 'atom' || kind === 'bond') {
      addMesh(new T.SphereGeometry(0.38, 18, 14), mMain, 0, 0.95, 0);
      addMesh(new T.TorusGeometry(0.85, 0.035, 10, 32), mGold, 0, 0.95, 0, Math.PI / 3, 0, 0);
      addMesh(new T.TorusGeometry(0.85, 0.035, 10, 32), mat(0x38bdf8), 0, 0.95, 0, -Math.PI / 3, Math.PI / 4, 0);
      addMesh(new T.SphereGeometry(0.12, 12, 10), mat(0x38bdf8), 0.72, 1.25, 0.2);
    } else if (kind === 'beaker' || kind === 'flask') {
      addMesh(new T.CylinderGeometry(0.62, 0.68, 1.45, 22, 1, true), mGlass, 0, 0.75, 0);
      addMesh(new T.CylinderGeometry(0.56, 0.62, 0.8, 22), mMain, 0, 0.42, 0);
      addMesh(new T.TorusGeometry(0.62, 0.05, 8, 24), mWhite, 0, 1.48, 0, Math.PI / 2, 0, 0);
    } else if (kind === 'crystal') {
      addMesh(new T.OctahedronGeometry(0.75, 0), mat(col, { roughness: 0.2, transparent: true, opacity: 0.85 }), 0, 0.9, 0);
    } else if (kind === 'cell' || kind === 'cell_membrane' || kind === 'nucleus' || kind === 'organelle') {
      const shell = addMesh(new T.SphereGeometry(0.95, 24, 16, 0, Math.PI * 1.45), mat(col, { transparent: true, opacity: 0.55, doubleSide: true }), 0, 0.95, 0);
      shell.rotation.y = 0.5;
      addMesh(new T.SphereGeometry(0.36, 18, 14), mat(0x7c3aed), -0.08, 0.95, 0);
      addMesh(new T.CapsuleGeometry(0.12, 0.28, 6, 10), mGold, 0.45, 0.8, 0.25, 0.4, 0.2, 0.8);
    } else if (kind === 'helix' || kind === 'dna_helix') {
      for (let i = 0; i < 10; i++) {
        const t = i * 0.55;
        const y = 0.2 + i * 0.18;
        const x1 = Math.cos(t) * 0.45;
        const z1 = Math.sin(t) * 0.45;
        addMesh(new T.SphereGeometry(0.11, 10, 8), mMain, x1, y, z1);
        addMesh(new T.SphereGeometry(0.11, 10, 8), mat(0x3b82f6), -x1, y, -z1);
        addMesh(new T.CylinderGeometry(0.035, 0.035, 0.9, 8), mGold, 0, y, 0, 0, -t, Math.PI / 2);
      }
    } else if (kind === 'arch') {
      addMesh(new T.BoxGeometry(0.35, 1.4, 0.45), mMain, -0.58, 0.7, 0);
      addMesh(new T.BoxGeometry(0.35, 1.4, 0.45), mMain, 0.58, 0.7, 0);
      addMesh(new T.TorusGeometry(0.58, 0.18, 10, 20, Math.PI), mGold, 0, 1.38, 0);
    } else if (kind === 'bridge') {
      addMesh(new T.BoxGeometry(2.2, 0.14, 0.72), mGold, 0, 0.65, 0);
      addMesh(new T.TorusGeometry(0.85, 0.1, 8, 22, Math.PI), mMain, 0, 0.15, 0);
    } else if (kind === 'globe') {
      const globe = new T.Group();
      const ball = new T.Mesh(new T.SphereGeometry(0.75, 24, 18), mat(0x2589bd));
      ball.castShadow = true;
      globe.add(ball);
      const eq = new T.Mesh(new T.TorusGeometry(0.78, 0.03, 8, 32), mGold);
      eq.rotation.x = Math.PI / 2;
      globe.add(eq);
      const axis = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.9, 8), mat(0x334155));
      globe.add(axis);
      globe.position.set(0, 1.0, 0);
      globe.rotation.z = 0.41;
      g.add(globe);
    } else if (kind === 'cloud') {
      addMesh(new T.SphereGeometry(0.45, 14, 12), mWhite, -0.35, 0.9, 0);
      addMesh(new T.SphereGeometry(0.56, 14, 12), mWhite, 0.05, 1.05, 0);
      addMesh(new T.SphereGeometry(0.42, 14, 12), mWhite, 0.42, 0.9, 0);
    } else if (kind === 'tree' || kind === 'leaf') {
      addMesh(new T.CylinderGeometry(0.12, 0.16, 0.9, 10), mat(0x8b5a2b), 0, 0.45, 0);
      addMesh(new T.IcosahedronGeometry(0.65, 1), mMain, 0, 1.25, 0);
    } else if (kind === 'building' || kind === 'desk') {
      addMesh(new T.BoxGeometry(1.3, 1.35, 1.0), mMain, 0, 0.68, 0);
      addMesh(new T.BoxGeometry(1.42, 0.16, 1.12), mGold, 0, 1.4, 0);
      addMesh(new T.BoxGeometry(0.28, 0.34, 0.06), mGlass, -0.3, 0.85, 0.51);
      addMesh(new T.BoxGeometry(0.28, 0.34, 0.06), mGlass, 0.3, 0.85, 0.51);
    } else if (kind === 'book_card' || kind === 'sign') {
      addMesh(new T.BoxGeometry(1.15, 1.35, 0.14), mWhite, 0, 0.78, 0);
      addMesh(new T.BoxGeometry(0.95, 0.28, 0.16), mMain, 0, 1.12, 0);
    } else {
      // prism / block default
      addMesh(new T.BoxGeometry(1.1, 1.3, 1.1), mMain, 0, 0.65, 0);
      const edges = new T.EdgesGeometry(new T.BoxGeometry(1.12, 1.32, 1.12));
      const wire = new T.LineSegments(edges, new T.LineBasicMaterial({ color: 0xffffff }));
      wire.position.set(0, 0.65, 0);
      g.add(wire);
    }

    return g;
  }

  function loadUnit(bookId, unit) {
    clearGroup(worldRoot);
    labelsContainer.innerHTML = '';
    propRecords = [];

    const spec = unit.stageSpec || {};
    scene.background = new T.Color(parseColor(spec.skyColor, 0xe8f3f8));
    paramMap = {};
    (spec.controls || []).forEach((c) => { paramMap[c.key] = c.value; });

    // Desk plinth + open book base
    const desk = new T.Mesh(
      new T.BoxGeometry(16.5, 0.45, 11.2),
      mat(parseColor(spec.groundColor, 0xdbe7e3), { roughness: 0.9 })
    );
    desk.position.set(0, -0.26, 0);
    desk.receiveShadow = true;
    worldRoot.add(desk);

    const cover = new T.Mesh(new T.BoxGeometry(13.6, 0.18, 9.2), mat(parseColor(spec.themeColor, 0x0e8560)));
    cover.position.set(0, 0.04, 0);
    cover.receiveShadow = true;
    worldRoot.add(cover);

    const makePageMesh = (xPos, pageNumber) => {
      const pageMat = new T.MeshStandardMaterial({ color: 0xfffcf6, roughness: 0.85 });
      if (bookId && pageNumber > 0) {
        const url = `livebook://book/${encodeURIComponent(bookId)}/pages/p-${String(pageNumber).padStart(3, '0')}.jpg`;
        texLoader.load(url, (tex) => {
          tex.colorSpace = T.SRGBColorSpace;
          pageMat.map = tex;
          pageMat.needsUpdate = true;
        });
      }
      const m = new T.Mesh(new T.BoxGeometry(6.3, 0.08, 8.6), pageMat);
      m.position.set(xPos, 0.16, 0);
      m.receiveShadow = true;
      worldRoot.add(m);
    };
    makePageMesh(-3.22, unit.startPage);
    makePageMesh(3.22, Math.min(unit.endPage, unit.startPage + 1));

    const spine = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 8.7, 12), mat(0xf5b942, { metalness: 0.3 }));
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, 0.19, 0);
    worldRoot.add(spine);

    const objs = spec.sceneObjects || [];
    objs.forEach((obj, idx) => {
      const meshGroup = buildPropMesh(obj, spec.themeColor);
      const pos = Array.isArray(obj.position) && obj.position.length >= 3 ? obj.position : [0, 0.25, 0];
      const scl = Array.isArray(obj.scale) && obj.scale.length >= 3 ? obj.scale : [1.2, 1.2, 1.2];
      const rot = Array.isArray(obj.rotation) && obj.rotation.length >= 3 ? obj.rotation : [0, 0, 0];
      meshGroup.position.set(pos[0], Math.max(0.22, pos[1] * 0.45), pos[2]);
      meshGroup.scale.set(scl[0], scl[1], scl[2]);
      meshGroup.rotation.set(rot[0], rot[1], rot[2]);
      meshGroup.userData.sectionIndex = obj.sectionIndex ?? (idx % Math.max(1, (unit.sections || []).length));
      worldRoot.add(meshGroup);

      let labelEl = null;
      if (obj.label) {
        labelEl = document.createElement('div');
        labelEl.className = 'obj-tag';
        labelEl.textContent = obj.label;
        labelsContainer.appendChild(labelEl);
      }
      propRecords.push({
        obj,
        group: meshGroup,
        basePos: meshGroup.position.clone(),
        baseScale: meshGroup.scale.clone(),
        baseRot: meshGroup.rotation.clone(),
        labelEl
      });
    });

    updateLabelsAndHighlight();
  }

  function updateLabelsAndHighlight() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    for (const rec of propRecords) {
      const secIdx = rec.obj.sectionIndex ?? 0;
      const isActive = secIdx === activeSection;
      if (rec.labelEl) {
        rec.labelEl.classList.toggle('active', isActive);
        const worldPt = rec.group.position.clone();
        worldPt.y += 1.65 * rec.group.scale.y;
        const projected = worldPt.project(camera);
        if (projected.z > 1) {
          rec.labelEl.style.display = 'none';
        } else {
          rec.labelEl.style.display = 'block';
          rec.labelEl.style.left = `${(projected.x * 0.5 + 0.5) * w}px`;
          rec.labelEl.style.top = `${(-projected.y * 0.5 + 0.5) * h}px`;
        }
      }
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;
    if (playing) elapsed += dt;
    const t = playing ? elapsed : now * 0.0007;

    // Parameter bindings & gentle motions
    const spreadRatio = typeof paramMap.spread === 'number' ? Math.max(0.15, paramMap.spread / 100) : 1;
    const angleVal = typeof paramMap.angle === 'number' ? (paramMap.angle - 30) * 0.015 : (typeof paramMap.tilt === 'number' ? (paramMap.tilt - 23.5) * 0.02 : 0);
    const heightMul = typeof paramMap.height === 'number' ? paramMap.height / 2.8 : 1;

    for (let i = 0; i < propRecords.length; i++) {
      const rec = propRecords[i];
      const motion = (rec.obj.motion || 'bob').toLowerCase();
      const secMatch = (rec.obj.sectionIndex ?? 0) === activeSection;
      const boost = secMatch ? 1.12 : 0.94;
      let dy = 0;
      let rotY = rec.baseRot.y;
      let rotZ = rec.baseRot.z;
      let sclY = rec.baseScale.y * boost * spreadRatio;

      if (motion === 'bob') dy = Math.sin(t * 2.2 + i) * 0.14;
      else if (motion === 'pulse') sclY *= 1 + Math.sin(t * 3 + i) * 0.08;
      else if (motion === 'orbit' || motion === 'rotate') rotY += t * 0.8;
      else if (motion === 'slide') dy = Math.abs(Math.sin(t * 1.5)) * 0.22;

      if (rec.obj.paramBind === 'height' || rec.obj.kind === 'prism' || rec.obj.kind === 'cone') {
        sclY *= heightMul;
      }
      if (rec.obj.paramBind === 'angle' || rec.obj.kind === 'ramp' || rec.obj.kind === 'globe' || rec.obj.kind === 'vector') {
        rotZ += angleVal;
      }

      rec.group.position.set(rec.basePos.x, rec.basePos.y + dy, rec.basePos.z);
      rec.group.scale.set(rec.baseScale.x * boost, Math.max(0.15, sclY), rec.baseScale.z * boost);
      rec.group.rotation.set(rec.baseRot.x, rotY, rotZ);
    }

    const cx = Math.sin(yaw) * Math.cos(pitch) * dist;
    const cy = Math.sin(pitch) * dist + 1.2;
    const cz = Math.cos(yaw) * Math.cos(pitch) * dist;
    camera.position.set(cx, cy, cz);
    camera.lookAt(0, 1.0, 0);

    renderer.render(scene, camera);
    updateLabelsAndHighlight();
  }
  rafId = requestAnimationFrame(frame);

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    lastX = e.clientX;
    lastY = e.clientY;
    yaw -= dx * 0.008;
    pitch = Math.max(0.14, Math.min(1.25, pitch + dy * 0.007));
  });
  canvas.addEventListener('pointerup', (e) => {
    dragging = false;
    if (!moved) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(propRecords.map((r) => r.group), true);
      if (hits.length > 0) {
        let curr = hits[0].object;
        while (curr && curr.userData.sectionIndex === undefined && curr.parent) curr = curr.parent;
        if (typeof curr?.userData.sectionIndex === 'number') {
          onSelectSection?.(curr.userData.sectionIndex);
        }
      }
    }
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    dist = Math.max(7.5, Math.min(28, dist + e.deltaY * 0.015));
  }, { passive: false });

  return {
    loadUnit,
    setActiveSection(idx) { activeSection = idx; },
    setPlaying(on) { playing = Boolean(on); },
    setTime(sec) { elapsed = sec; },
    setParam(key, value) { paramMap[key] = value; },
    zoom(delta) { dist = Math.max(7.5, Math.min(28, dist + delta)); },
    resetCamera() { yaw = 0.08; pitch = 0.42; dist = 16.5; },
    dispose() { cancelAnimationFrame(rafId); ro.disconnect(); renderer.dispose(); }
  };
}
