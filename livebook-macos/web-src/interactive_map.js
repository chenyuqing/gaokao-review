const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function kebabIcon(name) {
  return String(name || 'MapPin')
    .replace(/([a-z])([A-Z0-9])/g, '$1-$2')
    .toLowerCase();
}

function buildBackdropSVG(visualKind, skyColor, groundColor, themeColor) {
  const sky = skyColor || '#d9eefc';
  const gnd = groundColor || '#9ad086';
  const th = themeColor || '#0e8560';

  if (visualKind === 'geometry_lab' || visualKind === 'physics_rig') {
    return `
      <defs>
        <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${sky}"/><stop offset="100%" stop-color="#f7fbfe"/>
        </linearGradient>
        <pattern id="gridP" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${th}" stroke-opacity="0.12" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="1000" height="640" fill="url(#skyG)"/>
      <rect width="1000" height="640" fill="url(#gridP)"/>
      <path d="M0 490 Q 320 450 640 490 T 1000 475 L 1000 640 L 0 640 Z" fill="${gnd}" fill-opacity="0.65"/>
      <line x1="80" y1="530" x2="920" y2="530" stroke="${th}" stroke-opacity="0.28" stroke-width="2" stroke-dasharray="8 6"/>
    `;
  }

  if (visualKind === 'history_timeline' || visualKind === 'concept_pillars') {
    return `
      <defs>
        <linearGradient id="skyH" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${sky}"/><stop offset="100%" stop-color="#fffaf3"/>
        </linearGradient>
      </defs>
      <rect width="1000" height="640" fill="url(#skyH)"/>
      <path d="M60 470 Q 500 420 940 470" fill="none" stroke="${th}" stroke-opacity="0.24" stroke-width="6" stroke-linecap="round"/>
      <rect x="0" y="510" width="1000" height="130" fill="${gnd}" fill-opacity="0.55"/>
    `;
  }

  if (visualKind === 'molecule_lab' || visualKind === 'bio_anatomy') {
    return `
      <defs>
        <radialGradient id="bioG" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="${sky}"/>
        </radialGradient>
      </defs>
      <rect width="1000" height="640" fill="url(#bioG)"/>
      <circle cx="230" cy="360" r="140" fill="${th}" fill-opacity="0.06" stroke="${th}" stroke-opacity="0.14" stroke-dasharray="6 6"/>
      <circle cx="740" cy="340" r="170" fill="${gnd}" fill-opacity="0.24" stroke="${th}" stroke-opacity="0.14"/>
      <path d="M0 520 Q 250 475 520 520 T 1000 500 L 1000 640 L 0 640 Z" fill="${gnd}" fill-opacity="0.55"/>
    `;
  }

  return `
    <defs>
      <linearGradient id="skyL" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${sky}"/><stop offset="100%" stop-color="#eef8ff"/>
      </linearGradient>
    </defs>
    <rect width="1000" height="640" fill="url(#skyL)"/>
    <circle cx="840" cy="120" r="46" fill="#fff6cf" fill-opacity="0.75"/>
    <path d="M0 440 Q 180 340 390 420 T 760 390 T 1000 430 L 1000 640 L 0 640 Z" fill="${gnd}" fill-opacity="0.48"/>
    <path d="M0 500 Q 260 450 530 505 T 1000 490 L 1000 640 L 0 640 Z" fill="${gnd}" fill-opacity="0.88"/>
  `;
}

export function renderInteractiveMap({
  unit,
  subjectProfile,
  activeSection,
  visitedSet,
  gameState,
  paintIcons,
  onSelectPin,
  onOpenReader,
  onToggleGame
}) {
  const spec = unit.stageSpec || {};
  const headline = unit.title || '';
  const hl = spec.headlineHighlight || '';
  const titleEl = document.getElementById('map-title');
  if (hl && headline.includes(hl)) {
    const idx = headline.indexOf(hl);
    titleEl.innerHTML = `${esc(headline.slice(0, idx))}<span class="hl">${esc(hl)}</span>${esc(headline.slice(idx + hl.length))}`;
  } else {
    titleEl.textContent = headline;
  }

  document.getElementById('map-unit-badge').textContent = subjectProfile?.id || unit.subtitle || '互动课堂';
  document.getElementById('map-pages-label').textContent = `P. ${unit.startPage}–${unit.endPage}`;
  document.getElementById('map-summary').textContent = unit.summary || '';
  document.getElementById('map-source-btn').onclick = () => onOpenReader?.(unit.startPage);

  const backdrop = document.getElementById('map-backdrop');
  backdrop.innerHTML = buildBackdropSVG(spec.visualKind, spec.skyColor, spec.groundColor, spec.themeColor);

  const nodes = spec.diagramNodes || [];
  const edges = spec.diagramEdges || [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const edgesSvg = document.getElementById('map-edges');
  edgesSvg.innerHTML = edges.map((edge) => {
    const a = nodeMap.get(edge.from);
    const b = nodeMap.get(edge.to);
    if (!a || !b) return '';
    const x1 = a.xPercent * 10;
    const y1 = a.yPercent * 6.4;
    const x2 = b.xPercent * 10;
    const y2 = b.yPercent * 6.4;
    const mx = (x1 + x2) / 2;
    const my = Math.min(y1, y2) - 42;
    const labelMarkup = edge.label
      ? `<text x="${mx}" y="${my + 16}" text-anchor="middle" fill="#2c4b57" font-size="13" font-weight="700">${esc(edge.label)}</text>`
      : '';
    return `<path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="${esc(spec.themeColor || '#0e8560')}" stroke-opacity="0.38" stroke-width="3" stroke-dasharray="7 5"/>${labelMarkup}`;
  }).join('');

  const nodesEl = document.getElementById('map-nodes');
  nodesEl.innerHTML = nodes.map((n) => `
    <button class="diagram-node ${n.sectionIndex === activeSection ? 'active' : ''}"
      style="left:${n.xPercent}%;top:${Math.min(82, n.yPercent + 9)}%"
      data-node-sec="${n.sectionIndex}">
      <strong>${esc(n.title)}</strong>
      ${n.detail ? `<small>${esc(n.detail)}</small>` : ''}
    </button>
  `).join('');
  nodesEl.querySelectorAll('[data-node-sec]').forEach((btn) => {
    btn.onclick = () => onSelectPin?.(Number(btn.dataset.nodeSec), 0, null);
  });

  const pins = spec.interactivePins || [];
  const pinsEl = document.getElementById('map-pins');
  pinsEl.innerHTML = pins.map((pin, idx) => {
    const toneClass = `p${(idx % 5) + 1}`;
    const isActive = pin.sectionIndex === activeSection;
    const isPicked = gameState?.pickedIdx === idx;
    return `
      <button class="pin ${toneClass} ${isActive ? 'active' : ''} ${isPicked ? 'picked' : ''}"
        style="left:${pin.xPercent}%;top:${pin.yPercent}%"
        data-pin-idx="${idx}">
        <span class="flag"><b><i data-lucide="${kebabIcon(pin.icon)}"></i></b>${esc(pin.title)}</span>
        <span class="stem"></span>
        <span class="dot"></span>
      </button>
    `;
  }).join('');
  pinsEl.querySelectorAll('[data-pin-idx]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.pinIdx);
      const pin = pins[idx];
      if (pin) onSelectPin?.(pin.sectionIndex, pin.clueLineIndex || 0, idx);
    };
  });

  const visitedBar = document.getElementById('visited-bar');
  const totalPins = pins.length;
  const visitedCount = pins.filter((_, i) => visitedSet.has(i)).length;
  visitedBar.innerHTML = `
    <span>已探索 ${visitedCount} / ${totalPins}</span>
    <div class="visit-dots">${pins.map((_, i) => `<i class="${visitedSet.has(i) ? 'on' : ''}"></i>`).join('')}</div>
  `;

  const gameBtn = document.getElementById('game-btn');
  const gameLabel = subjectProfile?.gameLabel || '听音定位';
  document.getElementById('game-btn-label').textContent = gameState?.active ? '退出挑战' : gameLabel;
  gameBtn.onclick = () => onToggleGame?.();

  const banner = document.getElementById('challenge-banner');
  if (gameState?.active) {
    banner.hidden = false;
    banner.innerHTML = `
      <div>
        <strong>${esc(subjectProfile?.gameTitle || '互动定位挑战')}（${gameState.score}/${gameState.total}）</strong>
        <small>${esc(gameState.feedback || subjectProfile?.gamePrompt || '听提示并点击图中对应场景节点')}</small>
      </div>
      <button id="replay-clue-btn" class="mini-pill" type="button">重听提示</button>
    `;
    banner.querySelector('#replay-clue-btn').onclick = () => gameState.replayClue?.();
  } else {
    banner.hidden = true;
  }

  paintIcons?.();
}
