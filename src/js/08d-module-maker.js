  // ---------- Raatmaker (vroeger module maker / schets): teken gebouwen en pleinen per verdieping, met gereedschap zoals in SketchUp ----------
  // Bovenaanzicht op het fijne driehoekraster. Vloer schilder je per driehoek, muren trek je langs de ribben van het
  // raster, een deur, raam of poort zet je in een muur, een trap of helling trek je van een rasterpunt in een van zes
  // richtingen. Voorwerpen zet je als laatste neer. Elke verdieping is 3 m; je wisselt met ▲ ▼. De 3D-weergave gebruikt
  // dezelfde bouwer als de stad, dus wat je ziet is wat je krijgt.
  (() => {
    const app = document.getElementById('mmApp'); if (!app) return;
    const $ = id => document.getElementById('mm_' + id);
    { const sb = document.getElementById('mm_sheet'), sd = document.getElementById('mm_side');   // op de telefoon: de zijbalk is een uitklapbaar paneel onderin
      if (sb && sd) sb.addEventListener('click', () => { const o = !sd.classList.contains('mm-open'); sd.classList.toggle('mm-open', o); sb.setAttribute('aria-expanded', String(o)); window.dispatchEvent(new Event('resize')); }); }
    const cv = $('cv'), ctx = cv.getContext('2d'), cv3 = $('cv3'), stage = $('stage');
    const E = window.__MME = { m: null, lv: 0, tool: 'wall', wmat: 'brick', fmat: 'paver', vmat: 'concrete', vmode: 'ruimte', open: 'door', obj: 'tree', skind: 'stair', brush: 'hex', view: { x: 0, z: 0, s: 14 }, vm: '3d', th: 0.6, ph: 0.85, lagen: 'boven', undo: [], redo: [], hover: null, drag: null, editing: -1, dirty: false, pan: null };
    let W = 0, H = 0, dpr = 1, drawReq = false, msgT = 0;
    // Bevestigen met een tweede klik (een venster als confirm() werkt niet overal, bijvoorbeeld in een ingesloten pagina)
    let sureKey = null, sureT = 0;
    const sure = (key, msg) => { const now = performance.now(); if (sureKey === key && now - sureT < 4000) { sureKey = null; return true; } sureKey = key; sureT = now; say(msg + ' · klik nog eens om te bevestigen', 4000); return false; };
    const say = (t, ms = 1800) => { $('msg').textContent = t; clearTimeout(msgT); if (ms) msgT = setTimeout(() => { $('msg').textContent = ''; }, ms); };
    // ---------- gereedschap met iconen ----------
    const I = {
      select: '<path d="M5 3l14 9-6 1.5L16 20l-3 1-3-6.5L5 18z"/>',
      hand: '<path d="M8 11V5a1.5 1.5 0 013 0v6M11 10V4a1.5 1.5 0 013 0v7M14 10.5V6a1.5 1.5 0 013 0v8c0 4-2.5 7-6 7s-5-2-7-6l-1.5-3a1.5 1.5 0 012.5-1.5L8 13"/>',
      floor: '<path d="M4 18L12 5l8 13z" fill="currentColor" stroke="none" opacity=".35"/><path d="M4 18L12 5l8 13z"/>',
      wall: '<path d="M3 8h18M3 12h18M3 16h18M8 8v4M14 8v4M11 12v4M17 12v4M5 12v4M3 6v12M21 6v12"/>',
      door: '<path d="M6 21V4h12v17M6 21h12M18 4a14 14 0 00-12 12"/>',
      window: '<path d="M5 5h14v14H5zM12 5v14M5 12h14"/>',
      luik: '<path d="M9 5h6v14H9zM9 12h6M3 5h5v14H3zM16 5h5v14h-5z"/>',
      gate: '<path d="M4 21V11a8 8 0 0116 0v10M4 21h16M8 21v-9M16 21v-9"/>',
      open: '<path d="M3 12h3M9 12h2M14 12h2M19 12h2M3 6v12M21 6v12" stroke-dasharray="none"/>',
      close: '<path d="M3 12h18M3 7v10M21 7v10"/>',
      stair: '<path d="M3 20h4v-4h4v-4h4V8h4V4"/>',
      spiral: '<path d="M12 12m-1.5 0a1.5 1.5 0 1 1 3 0a3.5 3.5 0 1 1-7 0a5.5 5.5 0 1 1 11 0a7.5 7.5 0 0 1-7.5 7.5"/>',
      ustair: '<path d="M4 21V5h7v16M13 21V5h7v16M4 5h16"/><path d="M4 9h7M4 13h7M4 17h7M13 9h7M13 13h7M13 17h7" opacity=".55"/>',
      ramp: '<path d="M3 20h18L21 6zM3 20V14"/>',
      roof: '<path d="M3 12l9-8 9 8M6 10v10h12V10"/>',
      object: '<path d="M12 21v-5M12 16c-4 0-6-2.5-6-5.5S9 5 12 3c3 2 6 4.5 6 7.5S16 16 12 16z"/>',
      erase: '<path d="M4 15l9-9 6 6-6 6H8zM13 21h8M6 13l5 5"/>',
      solid: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" fill="currentColor" opacity=".3"/><path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9zM12 12l7.8-4.5M12 12v9M12 12L4.2 7.5"/>',
      fill: '<path d="M5 11l7-7 7 7-7 7zM12 4V2M19 11c0 2 2 3 2 5a2 2 0 01-4 0c0-2 2-3 2-5z"/><path d="M5 11h14" opacity=".5"/>',
      room: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M12 7l4.3 2.5v5L12 17l-4.3-2.5v-5z" opacity=".5"/>',
      undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/>',
      redo: '<path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3"/>',
      v2d: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
      v3d: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
      upto: '<path d="M4 18h16M4 13h10M4 8h6M18 8l-3 3M18 8l3 3M18 8v6"/>',
      copyUp: '<path d="M5 20h14M5 15h14M12 11V3M8 7l4-4 4 4"/>',
      check: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M8.4 12.2l2.6 2.6 4.8-5.2"/>',
      zoomIn: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5M11 8v6M8 11h6"/>',
      zoomOut: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5M8 11h6"/>',
      walk: '<circle cx="13.5" cy="4.5" r="1.9"/><path d="M12.5 8.5l-3.2 3.6 2.4 1.4M12.5 8.5l1.3 5.2-2.6 4.3-1.2 3M13.8 13.7l2.7 3.2.6 3.6M12.5 8.5l3.3 2.6 2.4-.8"/>',
      fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
      brush: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M12 12l7.8-4.5M12 12v9M12 12L4.2 7.5" opacity=".5"/>',
      hexramp: '<path d="M3 17L21 7v10z"/><path d="M3 17h18M7 15l10-5" opacity=".5"/><path d="M5 12l4-2M9 10l-1 3" opacity=".8"/>',
      grid: '<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/>',
      pad: '<path d="M5 21L10 3M19 21L14 3"/><path d="M12 5v2.5M12 10.5V13M12 16v2.5" opacity=".7"/>',
    };
    const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
    const TOOLS = [
      ['select', 'Kiezen (V): klik of sleep een rechthoek; sleep om te verplaatsen, Q/E draait, Ctrl+C/V kopieert', 'V'], ['hand', 'Schuiven (H)', 'H'],
      ['floor', 'Vloer (F): schilder driehoeken; rechtermuisknop wist', 'F'], ['fill', 'Vullen (G): vult een ruimte tot aan de muren met vloer; rechtermuisknop maakt leeg', 'G'], ['solid', 'Massief (Y): maakt een ruimte dicht van de vloer tot de verdieping erboven (opgevuld plateau), of schilder pijlers met het penseel; rechtermuisknop haalt weg', 'Y'], ['pad', 'Pad (A): sleep een hartlijn tussen vaste punten (midden van een zijde, midden van een vak, of een rasterpunt); er komt een strook met strakke randen', 'A'], ['wall', 'Muur (W): sleep van punt naar punt langs het raster', 'W'], ['room', 'Kamer (M): muren rondom een heel vak', 'M'],
      ['door', 'Deur (D): klik op een muur', 'D'], ['window', 'Raam (R): klik op een muur', 'R'], ['luik', 'Raam met luiken (I): klik op een muur', 'I'], ['gate', 'Poort (P): klik op een muur', 'P'], ['open', 'Open doorgang (O): klik op een muur', 'O'], ['close', 'Dicht (C): klik op een muur om de opening weg te halen', 'C'],
      ['stair', 'Trap (T): sleep van onderaan omhoog, in een van zes richtingen', 'T'], ['ustair', 'Bordestrap (U): sleep de eerste steek; op het bordes keer je en loopt de tweede steek ernaast terug omhoog', 'U'], ['spiral', 'Wenteltrap (J): klik op een rasterpunt (het midden van de trap); sleep naar de kant waar je onderaan instapt', 'J'], ['ramp', 'Helling (L): trek beneden de onderrand, dan boven de bovenrand', 'L'], ['hexramp', 'Schans (S): het hele vak wordt een helling naar de verdieping erboven; klik bij de zijde waar je onderaan instapt', 'S'],
      ['roof', 'Dak (K): klik op een vak; nog eens voor een plat dak, nog eens om weg te halen', 'K'], ['object', 'Voorwerp (B): klik om neer te zetten; klik erop om te draaien', 'B'],
      ['erase', 'Gum (X): haalt weg wat eronder ligt; Shift+klik op een muur: de hele reeks verbonden muren', 'X'],
    ];
    { const vw = $('view'), st = $('stage'); if (vw && st) { vw.classList.add('mm-viewtools'); st.appendChild(vw); } }
    const toolBtns = {};
    // korte naam onder elk icoon, en groepen (kiezen · vloer · muren en openingen · trappen · dak en voorwerpen · gum)
    const SHORT = { select: 'Kies', hand: 'Schuif', floor: 'Vloer', fill: 'Vul', solid: 'Massief', pad: 'Pad', wall: 'Muur', room: 'Kamer', door: 'Deur', window: 'Raam', luik: 'Luiken', gate: 'Poort', open: 'Open', close: 'Dicht', stair: 'Trap', ustair: 'Bordes', spiral: 'Wentel', ramp: 'Helling', hexramp: 'Schans', roof: 'Dak', object: 'Ding', erase: 'Gum' };
    const GROUP_START = new Set(['floor', 'wall', 'stair', 'roof', 'erase']);
    for (const [k, title, key] of TOOLS) {
      if (GROUP_START.has(k)) { const s = document.createElement('span'); s.className = 'mm-sep'; s.setAttribute('aria-hidden', 'true'); $('tools').appendChild(s); }
      const b = document.createElement('button'); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title.split(':')[0]); b.innerHTML = svg(k) + `<kbd>${key}</kbd><span class="lab">${SHORT[k] || ''}</span>`; b.addEventListener('click', () => setTool(k)); $('tools').appendChild(b); toolBtns[k] = b; }
    const mkBtn = (host, k, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.title = title; b.innerHTML = svg(k); b.addEventListener('click', fn); $(host).appendChild(b); return b; };
    const bUndo = mkBtn('edit', 'undo', 'Ongedaan maken (Ctrl+Z)', () => undo()), bRedo = mkBtn('edit', 'redo', 'Opnieuw (Ctrl+Y)', () => redo());
    const BRUSHES = [['hex', 'zeshoek van 6 driehoeken'], ['tri', 'één driehoek'], ['cell', 'heel vak'], ['core', 'kern van het vak (¾)'], ['ring', 'rand van het vak (galerij, 1,95 m)']];
    const BRUSH_LAB = { hex: 'Zeshoek', tri: 'Driehoek', cell: 'Heel vak', core: 'Kern ¾', ring: 'Rand' };
    /* penseel: keuze staat bij Vloer (en N wisselt); geen aparte knop meer in de balk (leek op de 3D-knop) */
    const nextBrush = () => { const i = BRUSHES.findIndex(b => b[0] === E.brush); E.brush = BRUSHES[(i + 1) % BRUSHES.length][0]; say('Penseel: ' + BRUSHES.find(b => b[0] === E.brush)[1], 1200); if (E.tool === 'floor' || E.tool === 'erase') renderCtx(); draw(); };
    // driehoeken van het penseel rond (x, z): zeshoek rond het rasterpunt, één driehoek, of (delen van) het vak
    function brushTris(x, z) {
      const k = tk(); if (k > 1 && (E.brush === 'hex' || E.brush === 'tri')) {   // tekenraster: de driehoeken van het grove raster, als fijne driehoeken
        if (E.brush === 'tri') { const t = ts() * k, fi = x / (t * SQ3 / 2), fj = z / t - fi / 2, I = Math.floor(fi), J = Math.floor(fj); return fijnIn(I, J, (fi - I) + (fj - J) < 1 ? 0 : 1, k); }
        const [vi, vj] = vertexAt(x, z); return around(vi / k, vj / k).flatMap(([I, J, T]) => fijnIn(I, J, T, k)); }
      if (E.brush === 'hex') return around(...vertexAt(x, z)); if (E.brush === 'tri') return [triAt(x, z)];
      const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r), t = ts(), out = [], iM = Math.ceil(R / (t * SQ3 / 2)) + 2, jM = Math.ceil(R / t) + iM;
      const ci = Math.round(c[0] / (t * SQ3 / 2)), cj = Math.round(c[1] / t - ci / 2);
      const inHex = (px, pz, rad) => { for (const f of FRAMES) if ((px - c[0]) * f.nx + (pz - c[1]) * f.nz > rad + 1e-6) return false; return true; };
      for (let i = ci - iM; i <= ci + iM; i++) for (let j = cj - jM; j <= cj + jM; j++) for (const tt of [0, 1]) { const v = mv2TriVerts(i, j, tt, t), px = (v[0][0] + v[1][0] + v[2][0]) / 3, pz = (v[0][1] + v[1][1] + v[2][1]) / 3; if (!inHex(px, pz, INNER)) continue; const core = inHex(px, pz, INNER * 0.75); if (E.brush === 'cell' || (E.brush === 'core' ? core : !core)) out.push([i, j, tt]); }
      return out;
    }
    { const lv = $('levels'), b = document.createElement('button'); b.type = 'button'; b.id = 'mm_lvCopy'; b.className = 'mm-lvcopy'; b.title = 'Deze verdieping kopiëren naar de verdieping erboven'; b.textContent = 'Kopie ↑'; b.addEventListener('click', () => { if (E.m) copyUp(); }); lv.appendChild(b); }
    const bCheck = mkBtn('edit', 'check', 'Controleren: kun je overal komen, komen trappen uit, staan voorwerpen goed? (Shift+C)', () => runCheck()); bCheck.classList.add('mm-check');
    const b2d = mkBtn('view', 'v2d', 'Bovenaanzicht (2)', () => setView('2d')), b3d = mkBtn('view', 'v3d', '3D (3): teken op de verdieping waar je bent; draaien met de middelste muisknop, Alt of het handje, schuiven met Shift', () => setView('3d'));
    // Verdiepingen in 3D: de knop wisselt tussen vier standen (E.lagen): erboven doorzichtig, alle andere doorzichtig,
    // erboven verborgen, alles gewoon. Zo zie je de verdieping waarop je tekent en toch wat erboven en eronder ligt.
    const LAGEN = { boven: 'Verdiepingen erboven doorzichtig', anders: 'Andere verdiepingen doorzichtig', verberg: 'Verdiepingen erboven verborgen', alles: 'Alle verdiepingen gewoon' }, LAGEN_V = Object.keys(LAGEN);
    const bUpto = mkBtn('view', 'upto', 'Verdiepingen in 3D: erboven doorzichtig → andere doorzichtig → erboven verborgen → alles gewoon', () => { E.lagen = LAGEN_V[(LAGEN_V.indexOf(E.lagen || 'boven') + 1) % LAGEN_V.length]; lagenKnop(); rebuild3(); say(LAGEN[E.lagen], 1600); });
    const lagenKnop = () => { bUpto.setAttribute('aria-pressed', String((E.lagen || 'boven') !== 'alles')); bUpto.title = 'Verdiepingen in 3D: ' + LAGEN[E.lagen || 'boven'].toLowerCase() + ' (klik voor de volgende stand)'; };
    const bWalk = mkBtn('view', 'walk', 'Rondlopen (4): loop zelf door de module, met WASD of de pijltjes; Esc gaat terug', () => (E.walk ? walkStop() : walkStart()));
    mkBtn('view', 'zoomIn', 'Inzoomen', () => zoom(1.25)); mkBtn('view', 'zoomOut', 'Uitzoomen', () => zoom(0.8)); mkBtn('view', 'fit', 'Passend maken', () => fit());
    function setTool(k) { if (E.walk) walkStop(); if (E.rLaag && k !== 'ramp') hellingAf(true); if (k !== 'select') { E.sel = null; E.paste = false; } E.tool = k; for (const t in toolBtns) toolBtns[t].setAttribute('aria-pressed', String(t === k)); E.drag = null; renderCtx(); cv.style.cursor = k === 'hand' ? 'grab' : k === 'select' ? 'default' : 'crosshair'; draw(); }
    function setView(v) { if (E.walk) walkStop(); E.vm = v; b2d.setAttribute('aria-pressed', String(v === '2d')); b3d.setAttribute('aria-pressed', String(v === '3d')); cv3.style.display = v === '3d' ? 'block' : 'none'; if (v === '3d') { ensure3(); camSync(); rebuild3(); } draw(); }
    // ---------- raster ----------
    const ts = () => mv2Ts(E.m);
    const P = (i, j) => mv2P(i, j, ts());
    const triAt = (x, z) => { const t = ts(), fi = x / (t * SQ3 / 2), fj = z / t - fi / 2, i = Math.floor(fi), j = Math.floor(fj); return [i, j, (fi - i) + (fj - j) < 1 ? 0 : 1]; };
    // Tekenraster (E.teken 1, 2 of 4): je tekent op een grover raster dan waarop de module bewaard is. Rasterpunten en
    // driehoeken van het tekenraster zijn die van het fijne raster × k; de module zelf blijft fijn (er gaat niets verloren).
    const tk = () => E.teken || 1;
    const fijnIn = (I, J, T, k) => { const out = []; for (let i = k * I; i < k * I + k; i++) for (let j = k * J; j < k * J + k; j++) for (const t of [0, 1]) { const ci = (i + (t ? 2 / 3 : 1 / 3)) / k, cj = (j + (t ? 2 / 3 : 1 / 3)) / k; if (Math.floor(ci) === I && Math.floor(cj) === J && ((ci - I) + (cj - J) < 1 ? 0 : 1) === T) out.push([i, j, t]); } return out; };
    function vertexAt(x, z) {
      const k = tk(), t = ts() * k, fi = x / (t * SQ3 / 2), fj = z / t - fi / 2; let b = null;
      for (let a = 0; a <= 1; a++) for (let c = 0; c <= 1; c++) { const i = Math.floor(fi) + a, j = Math.floor(fj) + c, p = P(k * i, k * j), d = Math.hypot(p[0] - x, p[1] - z); if (!b || d < b.d) b = { i: k * i, j: k * j, d }; }
      return [b.i, b.j];
    }
    const around = (i, j) => [[i, j, 0], [i - 1, j, 0], [i, j - 1, 0], [i - 1, j, 1], [i, j - 1, 1], [i - 1, j - 1, 1]];
    const centroid = ([i, j, t]) => { const v = mv2TriVerts(i, j, t, ts()); return [(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3]; };
    const inArea = (x, z) => mv2InArea(E.m, x, z);
    const okTri = id => { const c = centroid(id); return inArea(c[0], c[1]); };
    const wallKey = (i, j, d) => i + ',' + j + ',' + d;
    const segOf = (i, j, d) => { const D = MV2.DIRW[d]; return [P(i, j), P(i + D[0], j + D[1])]; };
    // ribben tussen twee rasterpunten op één lijn (richting d12, n stappen): 0–5 langs het raster, 6–11 haaks erop
    function segsBetween(a, d12, n) {
      const out = [], D = MV2.DIR12[d12]; let [i, j] = a;
      const k = d12 < 6 ? d12 % 3 : 3 + (d12 - 6) % 3, fw = d12 < 6 ? d12 < 3 : d12 < 9;
      for (let s = 0; s < n; s++) { const ni = i + D[0], nj = j + D[1]; out.push(fw ? [i, j, k] : [ni, nj, k]); i = ni; j = nj; }
      return out;
    }
    // vanuit rasterpunt a naar punt (x, z): beste richting en het aantal stappen. Muren: twaalf richtingen (elke 30°,
    // dus ook haaks op elkaar); trappen: de zes langs het raster
    function dirSteps(a, x, z, twelve) {
      const p = P(a[0], a[1]); let best = null;
      for (let d = 0; d < (twelve ? 12 : 6); d++) { const D = MV2.DIR12[d], q = P(a[0] + D[0], a[1] + D[1]), ux = q[0] - p[0], uz = q[1] - p[1], l = Math.hypot(ux, uz), al = ((x - p[0]) * ux + (z - p[1]) * uz) / l, lat = Math.abs(((x - p[0]) * -uz + (z - p[1]) * ux) / l); if (al < 0) continue; const sc = lat - al * 0.05; if (!best || sc < best.sc) best = { d, n: Math.max(1, Math.round(al / l)), sc }; }
      const k = tk(); if (best && k > 1) best.n = Math.max(k, Math.round(best.n / k) * k);   // tekenraster: hele stappen van het grove raster
      return best || { d: 0, n: k };
    }
    function nearestWall(x, z, maxD = 0.7) {   // dichtstbijzijnde muurrib op deze verdieping
      const L = lvl(); let best = null;
      for (const id in L.w) { const [i, j, d] = id.split(',').map(Number), [a, b] = segOf(i, j, d), dd = distSeg(x, z, a, b); if (dd < maxD && (!best || dd < best.d)) best = { id, d: dd }; }
      return best;
    }
    const distSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z); };
    function stairAt(x, z) {
      const L = lvl();
      // eerst staande wanden (smalle strook): die liggen vaak langs de rand van een helling, en dan pakte de gum de helling
      for (let s = L.s.length - 1; s >= 0; s--) { const S = L.s[s]; if (S.k === 'plaat' && S.muur && inPoly(x, z, stairGeom(S).poly)) return s; }
      for (let s = L.s.length - 1; s >= 0; s--) { const S = L.s[s], g = stairGeom(S); if (inPoly(x, z, g.poly)) return s; }
      return -1;
    }
    // trapbreedte in rijen van het fijne driehoekraster (2,25 m zijde): 1 rij = 1,95 m, 2 rijen = 3,9 m
    const STAIR_W = { 1.95: '1 rij · 1,95 m', 3.9: '2 rijen · 3,9 m' };
    const stairW = () => (E.sw === 1.95 || E.sw === 3.9) ? E.sw : 1.95;
    const newStair = D => { if (D.rij && E.tool === 'stair') return trapUit(D.rij, D.sg, D.n || trapN()); const k = E.tool === 'ramp' ? 'ramp' : E.tool === 'ustair' ? 'u' : 'stair', w = k === 'ramp' ? (E.sw || 1.2) : stairW(), S = { a: D.a, d: D.d, n: D.n, w, k };
      if (k === 'u') { S.side = E.usd || 1; S.off = S.side * w / 2; } else if (k === 'stair') { const sd = E.ssd ?? 1; if (sd) S.off = sd * w / 2; }
      return S; };
    const newSpiral = D => ({ a: D.a, d: D.d, n: 1, w: 1.5, k: 'spiral', side: E.wsd || 1 });
    function stairGeom(S) {
      const D = MV2.DIR12[S.d] || MV2.DIR6[0], a = P(S.a[0], S.a[1]), t = ts(), dx = D[0] * t * SQ3 / 2, dz = D[0] * t / 2 + D[1] * t, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl, nx = -uz, nz = ux, len = (S.n || 1) * t, w = S.w || 1.2;
      const off = S.off || 0, kp = S.kop ? S.kop * (Math.sign(off) || 1) / SQ3 : 0, at = (al, lat) => { const ag = al + kp * (lat + off); return [a[0] + ux * ag + nx * (lat + off), a[1] + uz * ag + nz * (lat + off)]; };   // kop: schuine koppen langs de driehoeklijnen
      if (S.k === 'plaat') { const G0 = mv2Plaat(S), pts = G0.polys.flatMap(Q => Q.pl.map(p => [p[0], p[1]])).sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), lw = [], up = [];
        for (const p of pts) { while (lw.length > 1 && cr(lw[lw.length - 2], lw[lw.length - 1], p) <= 0) lw.pop(); lw.push(p); }
        for (const p of pts.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
        const lo = [G0.lo[0], G0.lo[1]], hi = [G0.hi[0], G0.hi[1]], ex = hi[0] - lo[0], ez = hi[1] - lo[1], el = Math.hypot(ex, ez) || 1;
        let poly = [...lw.slice(0, -1), ...up.slice(0, -1)];
        // een staande wand (muur, schuine wand) is van boven gezien een lijn zonder oppervlak: dan kon je er nooit op klikken
        // (gum, kiezen). Geef hem een smalle strook van 0,35 m aan weerszijden van de lijn tussen de verste punten.
        let opp = 0; for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length]; opp += A[0] * B[1] - B[0] * A[1]; }
        if (Math.abs(opp / 2) < 0.4 && pts.length > 1) {
          let A = pts[0], B = pts[pts.length - 1], dm = -1; for (const p of pts) for (const q of pts) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d > dm) { dm = d; A = p; B = q; } }
          const l = Math.sqrt(dm) || 1, h = Math.max(0.35, (S.w || 0) / 2), nx = -(B[1] - A[1]) / l * h, nz = (B[0] - A[0]) / l * h, ux = (B[0] - A[0]) / l * 0.15, uz = (B[1] - A[1]) / l * 0.15;
          poly = [[A[0] - ux + nx, A[1] - uz + nz], [B[0] + ux + nx, B[1] + uz + nz], [B[0] + ux - nx, B[1] + uz - nz], [A[0] - ux - nx, A[1] - uz - nz]];
        }
        return { a: lo, ux: ex / el, uz: ez / el, nx: -ez / el, nz: ex / el, len: el, w: 2, at: (al, lat) => [lo[0] + ex / el * al - ez / el * lat, lo[1] + ez / el * al + ex / el * lat], poly, plaat: G0 }; }   // omhulsel; in en uit via de laagste en hoogste rand
      if (S.k === 'hexramp') { const c = mv2CellXZ(S.q || 0, S.r || 0), f = FRAMES[(S.side || 0) % 6], ex = -f.nx, ez = -f.nz, lx = -ez, lz = ex, pt = (u, lat) => [c[0] + ex * u + lx * lat, c[1] + ez * u + lz * lat]; return { a: pt(-INNER, 0), ux: ex, uz: ez, nx: lx, nz: lz, len: 2 * INNER, w: 9, at: (al, lat) => pt(al - INNER, lat), poly: [pt(-INNER, -4.5), pt(0, -9), pt(INNER, -4.5), pt(INNER, 4.5), pt(0, 9), pt(-INNER, 4.5)] }; }
      if (S.k === 'spiral') { const rr = 1.9 / Math.cos(Math.PI / 6), poly = []; for (let i = 0; i < 6; i++) { const an = Math.atan2(uz, ux) + i * Math.PI / 3; poly.push([a[0] + Math.cos(an) * rr, a[1] + Math.sin(an) * rr]); } return { a, ux, uz, nx, nz, len: 1.75, w: 1.5, at, poly, spiral: true, sd: S.side || 1 }; }   // zeshoek om het midden
      if (S.k === 'u') { const sd = S.side || 1, oA = -sd * w / 2, oB = sd * w + sd * w / 2; return { a, ux, uz, nx, nz, len, w, at, sd, poly: [at(0, oA), at(0, oB), at(len + w, oB), at(len + w, oA)] }; }   /* recht bordes, zo diep als een steek breed is (08c) */   // twee steken + schuin bordes
      if (S.k === 'stair' && !S.kop && !S.rij) return { a, ux, uz, nx, nz, len, w, at, poly: [at(0, -w / 2), at(0, w / 2), at(len, w / 2), at(len + w * SQ3 / 2, 0), at(len, -w / 2)] };   // met driehoekig bordes
      return { a, ux, uz, nx, nz, len, w, at, poly: [at(0, -w / 2), at(0, w / 2), at(len, w / 2), at(len, -w / 2)] };
    }
    // Richting uit het driehoekje onder de muis: om rasterpunt a liggen zes driehoeken (sector d .. d+1, elk 60°). Een trap links van
    // zijn lijn (sd 1) loopt langs de eerste rib van die sector, rechts (sd −1) langs de tweede, zodat de trap altijd over dát driehoekje begint.
    function sectorDir(a, x, z, sd) {
      const p = P(a[0], a[1]), S60 = Math.PI / 3; let ph = Math.atan2(z - p[1], x - p[0]) - Math.PI / 6; ph = ((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const d0 = Math.floor(ph / S60) % 6, fr = ph / S60 - Math.floor(ph / S60);
      return sd > 0 ? d0 : sd < 0 ? (d0 + 1) % 6 : (fr < 0.5 ? d0 : (d0 + 1) % 6);
    }
    // ---------- Helling met twee lijnen (schans) ----------
    // Eerst de onderrand op deze verdieping, dan (een verdieping hoger) de bovenrand. Daartussen komt een vrije helling (k 'plaat')
    // van de vloer tot 3 m hoger; de vloer erboven krijgt vanzelf een gat waar je anders je hoofd zou stoten. Liggen de twee lijnen
    // niet evenwijdig, dan is het vlak scheef: dan wordt het twee driehoeken, elk plat.
    function hellingAf(stil) { if (!E.rLaag) return; const L0 = E.rLaag.lv; E.rLaag = null; if (E.lv === L0 + 1) { E.lv = L0; const top = E.m.lv.length - 1; if (top === L0 + 1 && top > 0 && isEmptyLevel(E.m.lv[top])) E.m.lv.pop(); changed(); } renderCtx(); draw(); if (!stil) say('Helling afgebroken', 900); }
    function hellingLijn(D) {
      const A = P(...D.a), B = P(...D.b), l = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (l < 0.5) { say('Trek een lijn van rasterpunt naar rasterpunt (minstens één zijde lang)', 1600); draw(); return; }
      if (!E.rLaag || E.lv !== E.rLaag.lv + 1) {   // onderrand: onthouden en naar boven
        if (E.lv >= MV2.MAX_LV - 1) { say('Op de bovenste verdieping kan geen helling omhoog', 1600); return; }
        E.rLaag = { a: D.a, b: D.b, lv: E.lv }; E.lv++; while (E.m.lv.length <= E.lv) E.m.lv.push(mv2Level()); changed(); renderCtx();
        say('Onderrand ' + l.toFixed(2).replace('.', ',') + ' m · trek nu op de ' + E.lv + 'e verdieping de bovenrand', 2500); return;
      }
      const R0 = E.rLaag; snap(); const r = mv2HellingLijnen(E.m, R0.lv, [R0.a, R0.b], [D.a, D.b]);   // dezelfde functie als de recepten (08c)
      if (r.fout) { E.undo.pop(); say(r.fout, 1800); draw(); return; }
      E.lv = R0.lv; E.rLaag = null; changed(); renderCtx();
      const pr = Math.round(MV2.LV_H / Math.max(r.len, 0.01) * 100); say('Schans geplaatst · ' + r.len.toFixed(1).replace('.', ',') + ' m lang · ' + pr + '% steil' + (pr > 12 ? ' (steil om te lopen)' : ''), 2500);
    }
    function padVoorbeeld(D) {   // gele ringen op de vaste punten, de strook die er komt (gestippeld), de hartlijn
      const in3 = E.vm === '3d', y = in3 ? lvY() : undefined, S = (x, z) => toS(x, z, y); ctx.save();
      const hv = E.hover && !E.pan ? padVang(...E.hover) : null;
      for (const p of padPunten()) { const s2 = S(p[0], p[1]), aan = (hv && Math.hypot(hv[0] - p[0], hv[1] - p[1]) < 0.01) || (D && (Math.hypot(D.a[0] - p[0], D.a[1] - p[1]) < 0.01 || Math.hypot(D.b[0] - p[0], D.b[1] - p[1]) < 0.01)); ctx.beginPath(); ctx.arc(s2[0], s2[1], aan ? 8 : 5.5, 0, Math.PI * 2); ctx.lineWidth = aan ? 3 : 2; ctx.strokeStyle = '#f2b233'; ctx.stroke(); }
      if (hv && !D) { const s2 = S(hv[0], hv[1]); ctx.beginPath(); ctx.arc(s2[0], s2[1], 3.5, 0, Math.PI * 2); ctx.fillStyle = '#f2b233'; ctx.fill(); }
      if (D && Math.hypot(D.b[0] - D.a[0], D.b[1] - D.a[1]) > 0.3) {
        for (const H of mv2PadStukken([D.a, D.b], E.pw || 4.5)) { let pl = [[D.a[0] - 30, D.a[1] - 30], [D.a[0] + 30, D.a[1] - 30], [D.a[0] + 30, D.a[1] + 30], [D.a[0] - 30, D.a[1] + 30]]; for (const h of H) { pl = mv2ClipKeep(pl, h); if (pl.length < 3) break; } if (pl.length < 3) continue;
          ctx.beginPath(); pl.forEach((q, n) => { const s2 = S(q[0], q[1]); n ? ctx.lineTo(s2[0], s2[1]) : ctx.moveTo(s2[0], s2[1]); }); ctx.closePath(); ctx.fillStyle = 'rgba(242,178,51,0.22)'; ctx.fill(); }
        const a2 = S(D.a[0], D.a[1]), b2 = S(D.b[0], D.b[1]); ctx.setLineDash([8, 6]); ctx.strokeStyle = '#f2b233'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    }
    function hellingVoorbeeld(D) {
      const in3 = E.vm === '3d', H = MV2.LV_H, lijn = (a, b, y, kleur, stip) => { const p = toS(...P(...a), in3 ? y : undefined), q = toS(...P(...b), in3 ? y : undefined); ctx.save(); ctx.strokeStyle = kleur; ctx.lineWidth = 4; if (stip) ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = kleur; for (const s2 of [p, q]) { ctx.beginPath(); ctx.arc(s2[0], s2[1], 5, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); };
      if (E.rLaag) lijn(E.rLaag.a, E.rLaag.b, E.rLaag.lv * H + 0.03, '#f2b233', true);
      if (D) lijn(D.a, D.b, lvY(), E.rLaag ? '#7fd6ff' : '#f2b233', false);
      else if (E.hover && !E.pan) { const v = vertexAt(...E.hover), p = toS(...P(...v), in3 ? lvY() : undefined); ctx.save(); ctx.strokeStyle = '#f2b233'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    }
    const stairSide = () => E.tool === 'ramp' ? 0 : E.tool === 'ustair' ? (E.usd || 1) : E.tool === 'spiral' ? (E.wsd || 1) : (E.ssd ?? 1);
    function hoverStair(x, z) {   // de trap die er komt als je hier klikt (3 zijden lang = één verdieping)
      const a = vertexAt(x, z), d = sectorDir(a, x, z, stairSide());
      return E.tool === 'spiral' ? newSpiral({ a, d }) : newStair({ a, d, n: 3 });
    }
    // ---- Trap tussen de driehoeklijnen (Trap-gereedschap) ----
    // Een trap ligt in een rij driehoeken: een rechthoek tussen twee evenwijdige rasterlijnen, van rasterpunt tot rasterpunt, met
    // haakse uiteinden en treden (S.rij); het gat erboven is precies de trap. (S.kop ±1: de oudere vorm met schuine koppen.) Welke rij: die van het driehoekje onder de muis, tegen een muur of de rand van het vak als die
    // langs die rij loopt, anders tegen de driehoekzijde die het dichtst bij de muis ligt. Rijen van 1 of 2 driehoeken breed.
    function wandOp(p, q) {   // rib p–q (rasterpunten): staat daar een muur, of is het de rand van het gebied?
      const k = keyFromSeg(p, q); if (k && lvl().w[k]) return true;
      const A = P(p[0], p[1]), B = P(q[0], q[1]), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l * 0.3, nz = (B[0] - A[0]) / l * 0.3;
      return inArea(mx + nx, mz + nz) !== inArea(mx - nx, mz - nz);
    }
    function trapRij(x, z) {
      const T = triAt(x, z), V = triVertsIdx(...T), W3 = V.map(v => P(v[0], v[1])), c = [(W3[0][0] + W3[1][0] + W3[2][0]) / 3, (W3[0][1] + W3[1][1] + W3[2][1]) / 3], cands = [];
      const afstand = (B, e) => { const A = P(B[0], B[1]), E2 = P(B[0] + e[0], B[1] + e[1]), dx = E2[0] - A[0], dz = E2[1] - A[1], l = Math.hypot(dx, dz) || 1; return Math.abs((x - A[0]) * dz - (z - A[1]) * dx) / l; };
      for (let k = 0; k < 3; k++) { const p = V[k], q = V[(k + 1) % 3], o = V[(k + 2) % 3], e = [q[0] - p[0], q[1] - p[1]];
        cands.push({ B: p, e, wand: wandOp(p, q), d: afstand(p, e), zijde: true });   // de lijn door een zijde van het driehoekje
        cands.push({ B: o, e, wand: wandOp(o, [o[0] + e[0], o[1] + e[1]]) || wandOp([o[0] - e[0], o[1] - e[1]], o), d: afstand(o, e) });   // de evenwijdige lijn door de punt ertegenover
      }
      const muur = cands.filter(C => C.wand).sort((A, B) => A.d - B.d)[0], C = muur || cands.filter(C2 => C2.zijde).sort((A, B) => A.d - B.d)[0];
      return { T, c, B: C.B, e: C.e, wand: !!muur };
    }
    function trapUit(R, sg, n) {   // de trap in rij R, de richting langs de lijn (sg ±1), n zijden lang
      const t = ts(), e = [R.e[0] * sg, R.e[1] * sg], d = Math.max(0, MV2.DIR6.findIndex(D => D[0] === e[0] && D[1] === e[1]));
      const B = P(R.B[0], R.B[1]), E2 = P(R.B[0] + e[0], R.B[1] + e[1]), ux = (E2[0] - B[0]) / t, uz = (E2[1] - B[1]) / t, nx = -uz, nz = ux;
      const sd = (R.c[0] - B[0]) * nx + (R.c[1] - B[1]) * nz > 0 ? 1 : -1, V = triVertsIdx(...R.T);
      // de trap begint op het rasterpunt op de lijn net achter het driehoekje, zodat hij het helemaal bedekt
      const alT = V.map(v => { const p = P(v[0], v[1]); return ((p[0] - B[0]) * ux + (p[1] - B[1]) * uz) / t; }), k0 = Math.floor(Math.min(...alT) + 1e-6), a = [R.B[0] + e[0] * k0, R.B[1] + e[1] * k0];
      const rows = Math.max(1, Math.round(stairW() / (t * SQ3 / 2))), w = rows * t * SQ3 / 2;
      return { a, d, n: Math.max(1, n), w, k: 'stair', off: sd * w / 2, rij: 1 };
    }
    const trapN = () => Math.max(1, Math.round(4.5 / ts()));   // standaardlengte 4,5 m: 16 treden van 28 cm, 3 m omhoog
    function trapHover(x, z) {   // zonder slepen: 4,5 m lang, de richting waarin de trap het best in het gebied past
      const R = trapRij(x, z), u = (() => { const A = P(R.B[0], R.B[1]), E2 = P(R.B[0] + R.e[0], R.B[1] + R.e[1]); return [E2[0] - A[0], E2[1] - A[1]]; })();
      // hoe goed past de trap: eerst helemaal binnen het gebied (de vier hoeken), dan een uitgang bovenaan, dan zo lang mogelijk langs de muur of de rand
      const past = sg => { const S = trapUit(R, sg, trapN()), D = MV2.DIR6[S.d]; let langs = 0; for (let k = 0; k < S.n; k++) if (wandOp([S.a[0] + D[0] * k, S.a[1] + D[1] * k], [S.a[0] + D[0] * (k + 1), S.a[1] + D[1] * (k + 1)])) langs++;
        const g = stairGeom(S), uit = g.at(g.len + 0.6, 0);   // bovenaan moet je ergens heen kunnen: niet tegen de rand of in een hoek eindigen
        const hoeken = g.poly.map(q => [g.a[0] + (q[0] - g.a[0]) * 0.98, g.a[1] + (q[1] - g.a[1]) * 0.98]);   // net binnen de hoeken
        return 1000 * hoeken.filter(q => inArea(q[0], q[1])).length + (inArea(uit[0], uit[1]) ? 50 : 0) + langs; };
      const p1 = past(1), p2 = past(-1), voor = (x - R.c[0]) * u[0] + (z - R.c[1]) * u[1] <= 0 ? 1 : -1;   // gelijk: weg van de muis
      const sg = p1 === p2 ? voor : p1 > p2 ? 1 : -1; return { R, sg, S: trapUit(R, sg, trapN()) };
    }
    function trapSleep(D, x, z) {   // slepen langs de rij: richting en lengte
      const A = P(D.rij.B[0], D.rij.B[1]), E2 = P(D.rij.B[0] + D.rij.e[0], D.rij.B[1] + D.rij.e[1]), t = ts(), ux = (E2[0] - A[0]) / t, uz = (E2[1] - A[1]) / t, s2 = (x - D.rij.c[0]) * ux + (z - D.rij.c[1]) * uz;
      if (Math.abs(s2) < t * 0.5) { D.n = 0; return; }
      D.sg = s2 > 0 ? 1 : -1; D.n = Math.max(1, Math.round(Math.abs(s2) / t + 0.5)); const S = trapUit(D.rij, D.sg, D.n); D.a = S.a; D.d = S.d;
    }
    // welke driehoeken van het raster een (bolle) veelhoek bedekt, met het bedekte deel (0–1) per driehoek
    function clipConvex(subj, clip) {
      let a2 = 0; for (let i = 0; i < clip.length; i++) { const A = clip[i], B = clip[(i + 1) % clip.length]; a2 += A[0] * B[1] - B[0] * A[1]; }
      const sg = a2 >= 0 ? 1 : -1; let out = subj;
      for (let i = 0; i < clip.length && out.length; i++) {
        const A = clip[i], B = clip[(i + 1) % clip.length], f = q => sg * ((B[0] - A[0]) * (q[1] - A[1]) - (B[1] - A[1]) * (q[0] - A[0])), inp = out; out = [];
        for (let k = 0; k < inp.length; k++) { const C = inp[k], Dd = inp[(k + 1) % inp.length], fc = f(C), fd = f(Dd); if (fc >= 0) out.push(C); if ((fc >= 0) !== (fd >= 0)) { const u = fc / (fc - fd); out.push([C[0] + (Dd[0] - C[0]) * u, C[1] + (Dd[1] - C[1]) * u]); } }
      }
      return out;
    }
    const polyArea = v => { let a2 = 0; for (let i = 0; i < v.length; i++) { const A = v[i], B = v[(i + 1) % v.length]; a2 += A[0] * B[1] - B[0] * A[1]; } return Math.abs(a2) / 2; };
    function coverTris(poly) {
      const t = ts(), triA = t * t * SQ3 / 4, out = []; let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9;
      for (const q of poly) { const fi = q[0] / (t * SQ3 / 2), fj = q[1] / t - fi / 2; i0 = Math.min(i0, fi); i1 = Math.max(i1, fi); j0 = Math.min(j0, fj); j1 = Math.max(j1, fj); }
      for (let i = Math.floor(i0) - 1; i <= Math.ceil(i1) + 1; i++) for (let j = Math.floor(j0) - 1; j <= Math.ceil(j1) + 1; j++) for (let tt = 0; tt < 2; tt++) {
        const v = mv2TriVerts(i, j, tt, t), c = clipConvex(v, poly); if (c.length < 3) continue; const fr = polyArea(c) / triA; if (fr > 0.04) out.push({ id: [i, j, tt], v, fr: Math.min(1, fr) });
      }
      return out;
    }
    // voorwerpen draaien: in stappen van 30° (twaalf richtingen, zoals de muren), of vrij met Ctrl tijdens het slepen
    const ROT_STEP = Math.PI / 6, normRot = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const snapRot = (a, free) => normRot(free ? a : Math.round(a / ROT_STEP) * ROT_STEP), degOf = a => Math.round(normRot(a) * 180 / Math.PI) % 360;
    const aimRot = (ox, oz, x, z, free) => snapRot(Math.atan2(-(x - ox), z - oz), free);   // de voorkant (lokaal +z, in de wereld (−sin, cos)) wijst naar (x, z)
    const snapObj = v => Math.round(v * 4) / 4;
    // tegen de muur: kasten, banken, bedden, bureaus en keukens draaien met hun rug naar de dichtstbijzijnde muur en schuiven ertegenaan.
    // Rug = lokale −z (in de wereld (sin rot, −cos rot)); bij het bed is het hoofdeinde de rug (lokale −x, (−cos rot, −sin rot)).
    // Afstand rug–midden is net groter dan wat Controleren als "in een muur" ziet. Ctrl houdt het voorwerp los.
    const OBJ_BACK = { sofa: [0.45, 'z'], kitchen: [0.32, 'z'], desk: [0.4, 'z'], shelf: [0.27, 'z'], counter: [0.4, 'z'], bench: [0.28, 'z'], bed: [1.05, 'x'], screen: [0.08, 'z'] };
    function wallSnap(t, x, z) {
      const B = OBJ_BACK[t]; if (!B || E.ctrl) return null; const L = lvl(); let best = null;
      for (const id in L.w) { const Wd = L.w[id]; if (Wd.o === 'open' || Wd.o === 'gate' || Wd.o === 'door') continue;
        const [a, b] = segOf(...id.split(',').map(Number)), dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), fx = a[0] + u * dx, fz = a[1] + u * dz, d = Math.hypot(x - fx, z - fz);
        if (d > B[0] + 1.0 || (best && d >= best.d)) continue;
        const ln = Math.sqrt(l2); let nx = -dz / ln, nz = dx / ln; if ((x - a[0]) * nx + (z - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
        best = { d, fx, fz, nx, nz }; }
      if (!best) return null; const off = MV2.WALL_T / 2 + B[0] + 0.02;
      return { x: best.fx + best.nx * off, z: best.fz + best.nz * off, rot: normRot(B[1] === 'z' ? Math.atan2(-best.nx, best.nz) : Math.atan2(best.nz, best.nx)), wall: true };
    }
    const objPose = (t, x, z) => wallSnap(t, x, z) || { x: snapObj(x), z: snapObj(z), rot: E.orot || 0, wall: false };
    const OBJ_FOOT = { bench: [1.8, 0.5], shelf: [2.4, 0.5], counter: [2.3, 0.8], bike: [2.4, 0.64], sign: [1.6, 0.12], solar: [3.4, 1.6], container: [2.4, 1.4], goal: [3.7, 1.0], boat: [4.2, 1.7], shelter: [3.0, 1.4], car: [4.3, 1.9], bed: [2.0, 1.6], sofa: [2.1, 0.9], desk: [1.6, 0.8], kitchen: [2.4, 0.65], screen: [6.0, 0.2], swing: [2.7, 1.2] }, OBJ_R = { tree: 1.7, bush: 0.9, lamp: 0.2, pillar: 0.45, table: 1.1, planter: 0.75, fountain: 1.9, bin: 0.25, pump: 0.6, charger: 0.3, turbine: 1.0, chimney: 1.3, grave: 0.5, slide: 1.0, sheep: 0.6 };
    // voorwerp onder (x,z): een langwerpig voorwerp (bank, stelling, bed...) telt over zijn hele lengte mee, niet alleen vlak bij het midden
    function objectAt(x, z, r = 0.9) {
      const L = lvl(); let best = -1, bd = Infinity;
      L.o.forEach((o, i) => {
        const ln = CK_LEN[o.t], hw = Math.max(CK_RAD[o.t] || 0.3, r) + 0.15;
        let d;
        if (ln) { const ang = o.rot || 0, ux = Math.cos(ang), uz = Math.sin(ang), dx = x - o.x, dz = z - o.z, u = dx * ux + dz * uz, v = -dx * uz + dz * ux;
          if (Math.abs(u) > ln / 2 + 0.15 || Math.abs(v) > hw) return; d = Math.hypot(Math.max(0, Math.abs(u) - ln / 2), v); }
        else { d = Math.hypot(o.x - x, o.z - z); if (d > Math.max(r, hw)) return; }
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    }
    const cellAt = (x, z) => mv2CellOf(x, z);
    const lvl = () => E.m.lv[E.lv];
    // ---------- geschiedenis ----------
    // Pad: de vaste punten zijn het midden van elk vak en het midden van elke zijde; elders het dichtstbijzijnde rasterpunt
    const padPunten = () => { const k = E.m.k || 0, uit = [], A = R * SQ3 / 2; for (let q = -k; q <= k; q++) for (let r = -k; r <= k; r++) { if (mv2HexDist(q, r) > k) continue; const c = mv2CellXZ(q, r); uit.push(c); for (const f of FRAMES) { const p = [c[0] + f.nx * A, c[1] + f.nz * A]; if (!uit.some(u => Math.hypot(u[0] - p[0], u[1] - p[1]) < 0.01)) uit.push(p); } } return uit; };
    const padVang = (x, z) => { let best = null, bd = 1.3; for (const p of padPunten()) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = p; } } if (best) return [+best[0].toFixed(4), +best[1].toFixed(4)]; const v = vertexAt(x, z), q = P(v[0], v[1]); return [+q[0].toFixed(4), +q[1].toFixed(4)]; };
    const randenNu = () => { const sl = E.undo.length + '|' + E.redo.length + '|' + (E.m && E.m.id); if (!E._randen || E._randen.sl !== sl) E._randen = { sl, R: E.m ? mv2Randen(E.m) : [] }; return E._randen.R; };   // aansluiten aan de rand (08c)
    const snap = () => { E.check = null; E.undo.push(JSON.stringify(E.m)); if (E.undo.length > 80) E.undo.shift(); E.redo = []; E.dirty = true; };
    const undo = () => { if (E.rLaag) { hellingAf(); return; } if (!E.undo.length) return; E.sel = null; E.redo.push(JSON.stringify(E.m)); E.m = mv2Fix(JSON.parse(E.undo.pop())); E.lv = Math.min(E.lv, E.m.lv.length - 1); changed(); say('Ongedaan gemaakt', 900); };
    const redo = () => { if (!E.redo.length) return; E.sel = null; E.undo.push(JSON.stringify(E.m)); E.m = mv2Fix(JSON.parse(E.redo.pop())); E.lv = Math.min(E.lv, E.m.lv.length - 1); changed(); };
    function changed() { pastLater(); bUndo.disabled = !E.undo.length; bRedo.disabled = !E.redo.length; if (E.m) { $('area').value = String(E.m.k || 0); $('grid').value = String(E.m.n || 4); maatSync(); }   // ook na ongedaan maken
      renderLevels(); rebuild3(); draw(); liveCheck(); }
    // na elke wijziging (iets later) stil controleren: een groen of rood bolletje op de knop, de uitleg pas bij klikken
    let lcT = 0;
    function liveCheck() { clearTimeout(lcT); lcT = setTimeout(() => { if (!E.m || app.hidden) return; let r; try { r = checkModule(); } catch (err) { return; }
      const nBad = [...r.bad.values()].reduce((s2, S2) => s2 + S2.size, 0), ok = !nBad && !r.marks.length; E.checkState = { ok, nBad, marks: r.marks.length };
      bCheck.dataset.st = ok ? 'ok' : 'bad'; bCheck.title = (ok ? 'Controle: alles in orde' : 'Controle: ' + [nBad ? nBad + ' vloerdriehoek' + (nBad === 1 ? '' : 'en') + ' niet te bereiken' : '', r.marks.length ? r.marks.length + ' opmerking' + (r.marks.length === 1 ? '' : 'en') : ''].filter(Boolean).join(' · ') + ' · klik om te zien waar') + ' (Shift+C)';
      if (E.check) { E.check = r; draw(); if (E.vm === '3d') dirty3(); } }, 350); }
    // ---------- verdiepingen ----------
    function renderLevels() { $('lvName').textContent = E.lv === 0 ? 'Begane grond' : E.lv + 'e verdieping'; $('lvUp').disabled = E.lv >= MV2.MAX_LV - 1; $('lvDn').disabled = E.lv === 0; const c = $('lvCopy'); if (c) c.disabled = E.lv >= MV2.MAX_LV - 1; }
    $('lvUp').onclick = () => { if (!E.m || E.lv >= MV2.MAX_LV - 1) return; E.lv++; while (E.m.lv.length <= E.lv) E.m.lv.push(mv2Level()); changed(); };
    $('lvDn').onclick = () => { if (!E.m || E.lv === 0) return; const top = E.m.lv.length - 1; E.lv--; if (top > E.lv && isEmptyLevel(E.m.lv[top]) && top === E.m.lv.length - 1 && top > 0) E.m.lv.pop(); changed(); };
    const isEmptyLevel = L => !Object.keys(L.f).length && !Object.keys(L.v || {}).length && !Object.keys(L.w).length && !L.s.length && !Object.keys(L.r).length && !L.o.length;
    function copyUp() { snap(); const L = lvl(); while (E.m.lv.length <= E.lv + 1) E.m.lv.push(mv2Level()); const U = E.m.lv[E.lv + 1]; U.f = Object.assign({}, L.f, U.f); U.w = Object.assign({}, JSON.parse(JSON.stringify(L.w)), U.w); E.lv++; changed(); say('Verdieping gekopieerd naar boven'); }
    // ---------- zijpaneel: materiaal of keuze bij het gereedschap ----------
    const COL = { padoker: '#a77a4f', padrand: '#7a4a32', pannen: '#b5562f', paver: '#8a5141', tile: '#cbc8bd', wood: '#a97c52', carpet: '#8b9397', concrete: '#c4c6c2', grass: '#6fa356', water: '#2d5a66', asphalt: '#3c4045', roof: '#5a5d59',
      brick: '#9a5b45', plaster: '#ece8e0', stone: '#bdb5a5', breuksteen: '#a08e74', oker: '#d99a3a', zalm: '#fbcdb4', terra: '#eba07c', geel: '#fcebb6', hedge: '#5a9440', fence: '#3b4248',
      glass: '#bfe0f0', zand: '#d9c38e', darkbrick: '#3d3a36', panel: '#4b5157', slats: '#a8743f', corten: '#97512e', curtain: '#6d8ea6', parquet: '#9a6a3e', polished: '#c9c8c3', stonetile: '#d9d0bf', hexbeton: '#b6b4ae', hexgroot: '#c3c0b8', hexdonker: '#3f4245', hexsteen: '#c8b89c', hexraat: '#a9a69e', hexgras: '#8fae6a', hexkei: '#6b6250', pannen: '#a5502e' };
    const OBJ_GLYPH = { tree: '🌳', bush: '🌿', bench: '🪑', lamp: '💡', pillar: '🏛', table: '☕', planter: '🌷', fountain: '⛲', bin: '🗑', bike: '🚲', shelf: '🗄', counter: '🛒', sign: '🪧', bed: '🛏', sofa: '🛋', desk: '🖥', kitchen: '🍳', screen: '🎬', car: '🚗', pump: '⛽', charger: '🔌', solar: '🔆', turbine: '🌬', chimney: '🏭', container: '♻', goal: '🥅', grave: '🪦', boat: '🛥', shelter: '🚏', slide: '🛝', swing: '🎡', sheep: '🐑' };
    function renderCtx() {
      const sw = $('sw'), title = $('ctxTitle'), hint = $('ctxHint'); sw.innerHTML = '';
      const mk = (items, cur, set, glyph) => { const opt = !glyph && !Object.keys(items).some(k => COL[k]); let host = sw; if (opt) { host = document.createElement('div'); host.className = 'mm-opts'; host.setAttribute('role', 'group'); sw.appendChild(host); }   // keuzes zonder kleur: een rij keuzeknoppen
        for (const k in items) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(cur === k)); b.innerHTML = opt ? items[k] : (glyph ? `<span class="sw" style="border:0;font-size:16px;line-height:18px;text-align:center">${glyph[k] || ''}</span>` : `<span class="sw" style="background:${COL[k] || '#888'}"></span>`) + items[k]; b.addEventListener('click', () => { set(k); renderCtx(); }); host.appendChild(b); } };
      if (E.tool === 'floor') { title.textContent = 'Vloer'; mk(MV2.floors, E.fmat, k => { E.fmat = k; }); mk(BRUSH_LAB, E.brush, k => { E.brush = k; }); mk({ weg: 'Hele vloer van deze verdieping weg' }, '', () => wegAlleVloer()); hint.textContent = 'Penseel wisselen kan ook met N. Schilder driehoeken. Op een verdieping wordt de vloer ook het plafond eronder. Rechtermuisknop wist.'; }
      else if (E.tool === 'solid') { title.textContent = 'Massief'; mk({ ruimte: 'Ruimte vullen', penseel: 'Penseel (pijler)' }, E.vmode, k => { E.vmode = k; }); mk(Object.fromEntries(Object.entries(MV2.walls).filter(([k]) => !['glass', 'curtain', 'hedge', 'fence'].includes(k))), E.vmat, k => { E.vmat = k; }); if (E.vmode === 'penseel') mk(BRUSH_LAB, E.brush, k => { E.brush = k; });
        hint.textContent = E.vmode === 'ruimte' ? 'Klik in een holle ruimte: alles tot aan de muren (ook schuine wanden) wordt dicht, van deze vloer tot de verdieping erboven. Ligt erboven een vloer, dan alleen onder die vloer (een opening blijft open). Rechtermuisknop maakt de ruimte weer hol.' : 'Schilder driehoeken massief, één verdieping hoog: een vak in beton is een pijler (op elke verdieping herhalen voor een hogere). Penseel wisselen met N; rechtermuisknop haalt weg.'; }
      else if (E.tool === 'pad') { title.textContent = 'Pad'; mk({ 4.5: 'Pad · 4,5 m', 2.25: 'Smal · 2,25 m' }, String(E.pw || 4.5), k => { E.pw = +k; }); mk(MV2.floors, E.pmat || 'hexsteen', k => { E.pmat = k; });
        hint.textContent = 'Sleep een hartlijn: van het midden van een zijde naar het midden van het vak, of naar een andere zijde (gele ringen; elders springt de muis naar het dichtstbijzijnde rasterpunt). Er komt een strook met strakke randen; driehoeken langs de rand worden doorgeknipt, met de vloer die er lag aan de overkant. Een bocht teken je in twee stukken: zijde → midden → zijde. Volgens de afspraak sluit een pad van 4,5 m dat in het midden van een zijde uitkomt op elke buurmodule aan. Weghalen: Vloer of Gum.'; }
      else if (E.tool === 'fill') { title.textContent = 'Vullen'; mk({ vloer: 'Vloer', dak: 'Dak' }, E.fwat || 'vloer', k => { E.fwat = k; });
        if (E.fwat === 'dak') { mk(DAK_MAT, E.dmat || 'pannen', k => { E.dmat = k; }); hint.textContent = 'Klik in een ruimte: tussen de muren van deze verdieping komt bovenop een dak (op de verdieping erboven, tot aan de muren). Rechtermuisknop haalt het dak weer weg.'; }
        else { mk(MV2.floors, E.fmat, k => { E.fmat = k; }); hint.textContent = 'Klik in een ruimte: alle driehoeken tot aan de muren (en de rand van het gebied) krijgen deze vloer.'; } }
      else if (E.tool === 'room') { title.textContent = 'Kamer'; mk(MV2.walls, E.wmat, k => { E.wmat = k; }); hint.textContent = 'Klik op een vak: er komen muren op alle zes zijden. Bestaande muren blijven staan.'; }
      else if (E.tool === 'wall') { title.textContent = 'Muur'; mk({ vol: 'Hele hoogte · 3 m', half: 'Halve hoogte · 1,5 m', laag: 'Laag muurtje · 1 m' }, E.wh || 'vol', k => { E.wh = k; }); mk(MV2.walls, E.wmat, k => { E.wmat = k; }); hint.textContent = 'Sleep van rasterpunt naar rasterpunt. Kies de hoogte: een halve wand (1,5 m) of een laag muurtje (1 m) is een borstwering of afscheiding zonder ramen of deuren. Haag en hek zijn laag; glas is een glaswand. Een muur op een bestaande muur wisselt het materiaal en de hoogte.'; }
      else if (['door', 'window', 'luik', 'gate', 'open', 'close'].includes(E.tool)) { title.textContent = MV2.openings[E.tool === 'close' ? '' : E.tool]; hint.textContent = E.tool === 'close' ? 'Klik op een muur om de opening dicht te maken.' : 'Klik op een muur. Deur 1,2 m breed en 2,2 m hoog; raam vanaf 0,9 m; poort tot 2,8 m; open laat alleen een latei staan.'; }
      else if (E.tool === 'ustair') { title.textContent = 'Bordestrap'; mk(STAIR_W, String(stairW()), k => { E.sw = +k; }); mk({ 1: 'Keert naar links', '-1': 'Keert naar rechts' }, String(E.usd || 1), k => { E.usd = +k; }); hint.textContent = 'Wijs een driehoekje aan en klik, of sleep langs een rasterlijn de eerste steek, van onderaan in de looprichting (3 driehoekzijden is het mooist). Beide steken liggen naast de lijn, elk één rij breed; aan het eind een bordes op 1,5 m met een schuine kant, de tweede steek loopt ernaast terug omhoog. Het gat in de vloer erboven komt vanzelf.'; }
      else if (E.tool === 'stair' && E.tmode === 'pad') { title.textContent = 'Trap'; mk({ rij: 'Tussen de driehoeklijnen', pad: 'Langs een pad' }, 'pad', k => { E.tmode = k; renderCtx(); }); mk({ 4.5: 'Pad · 4,5 m', 2.25: 'Smal · 2,25 m' }, String(E.pw || 4.5), k => { E.pw = +k; });
        hint.textContent = 'Sleep in de looprichting van een pad: van het midden van een zijde naar het midden van het vak (gele ringen), of andersom; elders springt de muis naar een rasterpunt. Je sleept van onderaan naar boven: de trap is even breed als het pad en gaat 3 m omhoog naar de verdieping erboven (daar komt vanzelf een gat in de vloer). 4,5 m lang is een goede trap (16 treden van 28 cm).'; }
      else if (E.tool === 'stair') { title.textContent = 'Trap'; mk({ rij: 'Tussen de driehoeklijnen', pad: 'Langs een pad' }, 'rij', k => { E.tmode = k; renderCtx(); }); mk(STAIR_W, String(stairW()), k => { E.sw = +k; }); hint.textContent = 'Wijs een driehoekje aan: de trap komt recht in de rij driehoeken waarin het ligt, tussen twee driehoeklijnen, van rasterpunt tot rasterpunt. Staat er een muur langs die rij, of is het de rand van het vak, dan komt de trap daartegenaan; anders tegen de driehoekzijde die het dichtst bij de muis ligt. Klik: een trap van 4,5 m (16 treden van 28 cm). Of sleep langs de rij: zo kies je de richting en de lengte. 16 treden naar de verdieping erboven (3 m); oranje: de driehoeken die hij bezet, rood gestippeld: het gat erboven, dat komt vanzelf.'; }
      else if (E.tool === 'spiral') { title.textContent = 'Wenteltrap'; mk({ 1: 'Linksom omhoog', '-1': 'Rechtsom omhoog' }, String(E.wsd || 1), k => { E.wsd = +k; }); hint.textContent = 'Wijs een driehoekje aan: het rasterpunt ernaast wordt het midden, in dat driehoekje stap je onderaan in (slepen draait hem per 60°). De zeshoek valt precies over de zes driehoeken om het punt. Zeshoekige wenteltrap, 12 treden van 25 cm per verdieping, één rondje (3 m); het gat in de vloer erboven komt vanzelf, op het stuk waar je uitstapt na.'; }
      else if (E.tool === 'ramp') { title.textContent = 'Helling'; mk({ lijnen: 'Twee lijnen (schans)', recht: 'Recht slepen' }, E.rmode || 'lijnen', k => { E.rmode = k; E.rLaag = null; renderCtx(); });
        if ((E.rmode || 'lijnen') === 'lijnen') hint.textContent = E.rLaag ? 'Trek nu op deze verdieping de bovenrand van de helling, van rasterpunt naar rasterpunt. Tussen de twee lijnen komt de schans, met een gat in de vloer erboven. Rechtermuisknop of Esc: opnieuw beginnen.' : 'Trek beneden een lijn van rasterpunt naar rasterpunt: de onderrand van de helling. Daarna ga je vanzelf naar de verdieping erboven en trek je de bovenrand. Rechtermuisknop haalt een helling weg.';
        else { mk({ 1.2: 'Smal 1,2 m', 2: 'Breed 2 m', 3: 'Extra breed 3 m' }, String(E.sw || 1.2), k => { E.sw = +k; }); hint.textContent = 'Sleep van het laagste punt omhoog. De helling stijgt 3 m naar de volgende verdieping. Hoe langer, hoe flauwer.'; } }
      else if (E.tool === 'hexramp') { title.textContent = 'Schans'; hint.textContent = 'Klik in een vak, vlak bij de zijde waar de helling onderaan begint. Het hele vak wordt een oprit die aan de overkant 3 m hoger uitkomt (de verdieping erboven). Rechtermuisknop haalt hem weg.'; }
      else if (E.tool === 'roof') { title.textContent = 'Dak'; mk(ROOF_NAME, E.rkind || 'hip', k => { E.rkind = k; }); hint.textContent = 'Klik op een vak: het dak ligt bovenop deze verdieping en volgt de muren van dat vak (een gebouw van ¾ krijgt een dak van ¾, met overstek). Zadeldak: de nok wijst naar de hoek bij de muis. Lessenaarsdak: de hoge kant ligt aan de kant van de muis. Koepel, spits en lantaarndak passen goed op een toren of een bijzonder gebouw. Nog eens klikken met hetzelfde dak, of rechtermuisknop: weg.'; }
      else if (E.tool === 'object') { title.textContent = 'Voorwerp'; mk(MV2.objects, E.obj, k => { E.obj = k; }, OBJ_GLYPH); mk({ l: '↺ 30°', n: degOf(E.orot || 0) + '° · terug naar 0°', r: '↻ 30°' }, '', k => { if (k === 'n') { E.orot = 0; draw(); } else rotStep(k === 'l' ? -1 : 1); });
        hint.textContent = 'Kasten, banken, bedden, bureaus en keukens gaan vanzelf met hun rug tegen de dichtstbijzijnde muur staan (Ctrl: los). Je ziet het voorwerp al staan voor je klikt. Klik om neer te zetten, of houd ingedrukt en sleep om het te richten (per 30°, met Ctrl vrij). Draaien: Q en E, Shift+scroll of de knoppen; op een voorwerp: klik draait 30° (Shift-klik terug), slepen richt het, rechtermuisknop haalt het weg. Het pijltje is de voorkant.'; }
      else if (E.tool === 'erase') { title.textContent = 'Gum'; mk({ een: 'Eén muur', reeks: 'Hele reeks' }, E.greeks ? 'reeks' : 'een', k => { E.greeks = k === 'reeks'; }); mk({ lv: 'Alle muren van deze verdieping weg', alles: 'Alle muren van de module weg', vloer: 'Hele vloer van deze verdieping weg' }, '', k => k === 'vloer' ? wegAlleVloer() : wegAlleMuren(k === 'alles')); mk(BRUSH_LAB, E.brush, k => { E.brush = k; }); hint.textContent = 'Klik of sleep: voorwerp, muur, trap, dak of vloer onder de muis wordt weggehaald. Bij vloer bepaalt het penseel hoeveel (wisselen met N). Hele reeks (of Shift+klik): de muur en alles wat eraan vastzit (ook om de hoek en schuine wanden) gaat in één keer weg; de reeks kleurt rood voor je klikt. De knoppen halen alle muren of de hele vloer in één keer weg. Ctrl+Z zet alles terug. Verschuiven in 3D gaat met de gum met de spatiebalk of de middelste muisknop.'; }
      else if (E.tool === 'select') { title.textContent = 'Kiezen'; const S = sel(), n = selCount(S);
        mk({ l: '↺ 60°', r: '↻ 60°', h: 'Spiegel ↔', g: 'Spiegel ↕', c: 'Kopiëren', v: 'Plakken', x: 'Weghalen', u: 'Keuze ↑ verdieping', d: 'Keuze ↓ verdieping', a: 'Alles' }, '', k => ({ l: () => selRotate(-1), r: () => selRotate(1), h: () => selMirror('x'), g: () => selMirror('z'), c: () => selCopy(false), v: () => selPaste(false), x: () => selDelete(), u: () => selToLevel(1), d: () => selToLevel(-1), a: () => selAll() })[k]());
        { const L = lvl(), same = (ids, get) => { const v = new Set(ids.map(get).filter(Boolean)); return v.size === 1 ? [...v][0] : ''; }, sub = txt => { const d = document.createElement('div'); d.className = 'mm-sub'; d.textContent = txt; sw.appendChild(d); };
          const wIds = [...S.w].filter(id => L.w[id]), fIds = [...S.f].filter(id => L.f[id]);
          if (wIds.length) { sub('Muren in de keuze: materiaal'); mk(MV2.walls, same(wIds, id => L.w[id].m), k => selMat('w', k)); }
          if (fIds.length) { sub('Vloer in de keuze: materiaal'); mk(MV2.floors, same(fIds, id => L.f[id]), k => selMat('f', k)); } }
        hint.textContent = (n ? selSay('Gekozen') + '. ' : '') + 'Klik op iets om het te kiezen (een vloer: de hele ruimte tot aan de muren), sleep een rechthoek voor meer; Ctrl+klik voegt toe of haalt eraf. Sleep wat gekozen is om het te verplaatsen (langs het raster). Q/E draait 60°, M spiegelt links ↔ rechts (Shift+M boven ↕ onder), een materiaal hieronder geeft alle gekozen muren of vloeren dat materiaal, Delete haalt weg, Ctrl+C / X / V kopieert, knipt en plakt (Ctrl+Shift+V: op dezelfde plek, ook op een andere verdieping), Ctrl+D dupliceert, Ctrl+A kiest alles, Esc kiest niets. Schuiven met het beeld: Shift+slepen of de middelste knop.'; }
      else { title.textContent = E.tool === 'hand' ? 'Schuiven' : 'Kiezen'; hint.textContent = 'Sleep om te schuiven, scroll om te zoomen. Middelste muisknop of spatie schuift altijd.'; }
    }
    // ---------- bewerkingen ----------
    function paintFloor(x, z, erase) {
      const L = lvl(), list = brushTris(x, z).filter(okTri); let n = 0;
      for (const id of list) { const k = id.join(','); if (L.fk && L.fk[k]) { delete L.fk[k]; if (L.f2) delete L.f2[k]; if (L.fx) delete L.fx[k]; n++; } if (erase) { if (L.f[k]) { delete L.f[k]; n++; } } else if (L.f[k] !== E.fmat) { L.f[k] = E.fmat; n++; } }   // een afgeknipte driehoek (fk) wordt weer heel
      return n;
    }
    // ---------- massief (L.v): dichte zuilen van deze vloer tot de verdieping erboven ----------
    function paintSolid(x, z, erase) {
      const L = lvl(), list = brushTris(x, z).filter(okTri); let n = 0; if (!L.v) L.v = {};
      for (const id of list) { const k = id.join(','); if (L.vk) delete L.vk[k]; if (erase) { if (L.v[k]) { delete L.v[k]; n++; } } else if (L.v[k] !== E.vmat) { L.v[k] = E.vmat; n++; } }
      return n;
    }
    // de schuine wanden (vrije platen met muur) van deze verdieping als lijnstukken: die begrenzen een ruimte ook
    // wanden die dwars door driehoeken lopen: schuine wanden (vrije platen met muur) en rastermuren haaks op de ribben (richting 3–5)
    const plaatMuren = L => { const pm = (L.s || []).filter(S => S.k === 'plaat' && S.muur && S.p && S.p[0]).map(S => [S.p[0][0], S.p[0][1]]);
      for (const wk in L.w) { const [i, j, d] = wk.split(',').map(Number); if (d >= 3) pm.push(segOf(i, j, d)); } return pm; };
    // scheidt wand a–b de punten p en q? Ook als q precies op de wandlijn ligt (een haakse rastermuur gaat door de middens van een rij driehoeken)
    const scheidt = (p, q, a, b) => { const kr = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]), d1 = kr(a, b, p), d2 = kr(a, b, q), e = 1e-6; if (Math.abs(d1) < e && Math.abs(d2) < e) return false; if (d1 * d2 > e * e) return false; return kr(p, q, a) * kr(p, q, b) <= e * e; };
    const snijdt = (p, q, a, b) => { const d = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1); const d1 = d(a[0], a[1], b[0], b[1], p[0], p[1]), d2 = d(a[0], a[1], b[0], b[1], q[0], q[1]), d3 = d(p[0], p[1], q[0], q[1], a[0], a[1]), d4 = d(p[0], p[1], q[0], q[1], b[0], b[1]); return d1 * d2 < 0 && d3 * d4 < 0; };
    // De ruimte rond (x, z) zoeken, voor Vullen (vloer) en Massief (ruimte vullen): driehoeken bereikbaar zonder een muur te
    // kruisen (ook muren die dwars door driehoeken lopen: schuine wanden en haakse rastermuren). Massief blijft onder de vloer
    // erboven (als die er bij de klik is). Per rand waarom de ruimte daar stopt: muur, de rand van het gebied, of open (bij
    // Massief: daar houdt de vloer erboven op). kant: per driehoek een punt aan de goede kant van een wand die erdoor loopt.
    function ruimteZoeken(x, z, massief) {
      // Per stukje driehoek zoeken (de kant van de wanden erdoorheen waar je bent), niet per hele driehoek: ligt het midden van
      // een driehoek achter een wand, dan hoort het stukje aan deze kant er nog bij en loop je daardoor verder (eerst stopte het
      // daar, en bleef bij twee wanden die elkaar kruisen een gat over). kant: per driehoek een punt in dat stukje.
      const L = lvl(), start = triAt(x, z), sk = start.join(','); if (!okTri(start)) return null;
      const boven = E.m.lv[E.lv + 1], onder = massief && boven && boven.f && boven.f[sk] ? boven.f : null;
      const pm = plaatMuren(L), t = ts(), mid = ([i, j, tt]) => { const v = mv2TriVerts(i, j, tt, t); return [(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3]; };
      const seen = new Set(), bezocht = new Set(), queue = [[start, [x, z]]], kant = new Map(), randen = [], wandRand = new Set();
      const stuk = (id, P) => { const K = knipVoor(id.join(','), P, pm), sig = id.join(',') + '|' + JSON.stringify(K.knip); return Object.assign(K, { sig }); };
      { const S0 = stuk(start, [x, z]); bezocht.add(S0.sig); }
      while (queue.length) {
        const [id, P] = queue.pop(), k = id.join(','), S = stuk(id, P); if (S.leeg) continue;
        kant.set(k, P); if (!S.knip.length) seen.add(k); for (const w of S.wanden) wandRand.add(w);
        const v = mv2TriVerts(id[0], id[1], id[2], t);
        for (const [wk, nb] of triEdges(id)) {
          if (L.w[wk]) { randen.push([wk, 'muur']); continue; }
          if (!okTri(nb)) { randen.push([wk, 'rand']); continue; }
          const nk = nb.join(','); if (onder && !onder[nk]) { randen.push([wk, 'open']); continue; }
          // de gedeelde rand van de twee driehoeken, voor zover die bij dit stukje hoort
          const shared = v.filter(p => mv2TriVerts(nb[0], nb[1], nb[2], t).some(q => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6)); if (shared.length !== 2) continue;
          let [e0, e1] = shared, ok = true;
          for (const h of S.knip) { const f0 = e0[0] * h[0] + e0[1] * h[1] - h[2], f1 = e1[0] * h[0] + e1[1] * h[1] - h[2];
            if (f0 < 1e-6 && f1 < 1e-6) { ok = false; break; } if (f0 < 0) { const u = f0 / (f0 - f1); e0 = [e0[0] + (e1[0] - e0[0]) * u, e0[1] + (e1[1] - e0[1]) * u]; } else if (f1 < 0) { const u = f1 / (f1 - f0); e1 = [e1[0] + (e0[0] - e1[0]) * u, e1[1] + (e0[1] - e1[1]) * u]; } }
          if (!ok || Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) < 1e-3) continue;
          const m = [(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2], c1 = mid(nb), dl = Math.hypot(c1[0] - m[0], c1[1] - m[1]) || 1, Pn = [m[0] + (c1[0] - m[0]) / dl * 0.02, m[1] + (c1[1] - m[1]) / dl * 0.02];
          const Sn = stuk(nb, Pn); if (Sn.leeg || bezocht.has(Sn.sig)) continue; bezocht.add(Sn.sig); queue.push([nb, Pn]); if (bezocht.size > 20000) break;
        }
      }
      return { kant, seen, randen, pm, wanden: [...wandRand].map(w => pm[w]), onder: !!onder, open: randen.some(r => r[1] === 'open') };
    }
    // de afknip van driehoek k langs de wanden die erdoor lopen, aan de kant van punt P (zoals L.vk en L.fk)
    function knipVoor(k, P, pm) {
      const [i, j, tt] = k.split(',').map(Number), v = mv2TriVerts(i, j, tt, ts()), knip = [];
      const inT = (p, w) => { const d = (a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), d1 = d(w[0], w[1]), d2 = d(w[1], w[2]), d3 = d(w[2], w[0]); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
      const raakt = (a, b) => inT(a, v) || inT(b, v) || [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]].some(([p, q]) => snijdt(a, b, p, q));
      const wanden = []; for (const [wi, [a, b]] of pm.entries()) { if (!raakt(a, b)) continue; wanden.push(wi); const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, c = nx * a[0] + nz * a[1]; if (nx * P[0] + nz * P[1] < c) { nx = -nx; nz = -nz; c = -c; } const h0 = [+nx.toFixed(4), +nz.toFixed(4), +c.toFixed(4)]; if (!knip.some(h => h[0] === h0[0] && h[1] === h0[1] && h[2] === h0[2])) knip.push(h0); }
      let pl = v; for (const h of knip) pl = pl.length >= 3 ? mv2ClipKeep(pl, h) : pl;
      return { knip, wanden, leeg: pl.length < 3 };
    }
    function solidFill(x, z, erase) {
      const L = lvl(), start = triAt(x, z), sk = start.join(','); if (!okTri(start)) return 0; if (!L.v) L.v = {};
      if (erase) {   // hol maken: het aaneengesloten massief rond de klik
        if (!L.v[sk]) return 0; const seen = new Set([sk]), q = [start]; let n = 0;
        while (q.length) { const id = q.pop(), k = id.join(','); delete L.v[k]; if (L.vk) delete L.vk[k]; n++; for (const [, nb] of triEdges(id)) { const nk = nb.join(','); if (!seen.has(nk) && L.v[nk]) { seen.add(nk); q.push(nb); } } }
        return n;
      }
      const Rz = ruimteZoeken(x, z, true); if (!Rz) return 0;
      let n = 0; if (!L.vk) L.vk = {};
      for (const [k, P] of Rz.kant) {
        const { knip, leeg } = knipVoor(k, P, Rz.pm); if (leeg) continue;   // niets over aan deze kant
        if (L.v[k] !== E.vmat || JSON.stringify(L.vk[k] || null) !== JSON.stringify(knip.length ? (knip.length === 1 ? knip[0] : knip) : null)) n++;
        L.v[k] = E.vmat; if (knip.length) L.vk[k] = knip.length === 1 ? knip[0] : knip; else delete L.vk[k];
      }
      return n;
    }
    E.solidFill = solidFill; E.paintSolid = paintSolid;   // voor tests
    // vullen: driehoeken bereikbaar vanaf (x, z) zonder een muur te kruisen
    const triEdges = ([i, j, t]) => t ? [[wallKey(i + 1, j, 1), [i + 1, j, 0]], [wallKey(i, j + 1, 0), [i, j + 1, 0]], [wallKey(i + 1, j, 2), [i, j, 0]]] : [[wallKey(i, j, 0), [i, j - 1, 1]], [wallKey(i, j, 1), [i - 1, j, 1]], [wallKey(i + 1, j, 2), [i, j, 1]]];
    // Dak als vuller (Joep: "ik wil in de Raatmaker een dak als vuller hebben, zodat de ruimte tussen de wanden met een emmertje
    // gevuld kan worden en dan een dak ontstaat"): Vullen → Dak. De ruimte tussen de muren van deze verdieping wordt op de
    // verdieping erboven dicht, met dakpannen, dakbedekking, glas of een groen dak; de vloer daar is ook het plafond eronder.
    const DAK_MAT = { pannen: 'Dakpannen', roof: 'Dak\u00ADbedekking', glass: 'Glazen dak', grass: 'Groen dak' };
    function dakFrom(x, z, erase) {
      if (E.lv >= MV2.MAX_LV - 1) { say('Op de bovenste verdieping kan geen dak erboven', 1600); return 0; }
      while (E.m.lv.length <= E.lv + 1) E.m.lv.push(mv2Level());
      return fillFrom(x, z, erase, E.m.lv[E.lv + 1], E.dmat || 'pannen');
    }
    function fillFrom(x, z, erase, doel, mat) {   // vloer: dezelfde ruimte als Massief (ook tot aan wanden die dwars door driehoeken lopen)
      // Een driehoek waar wanden doorheen lopen heeft per stuk een eigen vloer: L.f met de knip L.fk voor het eerste stuk, de
      // andere stukken in L.fx[id] = [[knip, materiaal], …] (Joep: "randjes vullen vaker niet goed": eerst bleef de tweede kant
      // leeg, een trapje langs de wand, en waar wanden elkaar kruisen liep de 'rest' (L.f2) over de wand heen)
      const L = doel || lvl(), Rz = ruimteZoeken(x, z, false); if (!Rz) return 0; let n = 0; const fmat = mat || E.fmat;
      const lijst = k => k ? (Array.isArray(k[0]) ? k : [k]) : [], sig = K => JSON.stringify(lijst(K).map(h => h.map(v => +(+v).toFixed(3))).sort()), tegen = h => [-h[0], -h[1], -h[2]];
      const vorm = K => K.length === 1 ? K[0] : K;
      for (const [k, P] of Rz.kant) {
        const { knip, leeg } = knipVoor(k, P, Rz.pm); if (leeg) continue;
        if (!knip.length) {   // heel: één vloer
          if (erase) { if (L.f[k]) { delete L.f[k]; if (L.fk) delete L.fk[k]; if (L.f2) delete L.f2[k]; if (L.fx) delete L.fx[k]; n++; } continue; }
          if (L.f[k] !== fmat || (L.fk && L.fk[k])) n++; L.f[k] = fmat; if (L.fk) delete L.fk[k]; if (L.f2) delete L.f2[k]; if (L.fx) delete L.fx[k]; continue; }
        // alle stukken van deze driehoek als [knip, materiaal]; een hele vloer (zonder knip) of een 'rest' (f2) eerst omzetten
        let stukken = [];
        if (L.f[k]) { if (L.fk && L.fk[k]) { stukken.push([lijst(L.fk[k]), L.f[k]]); if (L.f2 && L.f2[k]) { const K0 = lijst(L.fk[k]); if (K0.length === 1) stukken.push([[tegen(K0[0])], L.f2[k]]); } }
          else if (knip.length === 1) stukken.push([[tegen(knip[0])], L.f[k]]);   // hele vloer, nu een wand erdoor: de andere kant houdt hem
          else stukken.push([null, L.f[k]]); }
        for (const [K, m2] of (L.fx && L.fx[k]) || []) stukken.push([lijst(K), m2]);
        const mijn = sig(knip), i0 = stukken.findIndex(([K]) => K && sig(K) === mijn);
        if (erase) { if (i0 < 0) continue; stukken.splice(i0, 1); n++; }
        else if (i0 >= 0) { if (stukken[i0][1] === fmat) continue; stukken[i0][1] = fmat; n++; }
        else { stukken = stukken.filter(([K]) => K); stukken.push([knip, fmat]); n++; }   // een hele vloer zonder knip valt weg: die wordt nu in stukken gedeeld
        // terugschrijven: het eerste stuk in f/fk, de rest in fx
        if (L.f2) delete L.f2[k]; if (L.fx) delete L.fx[k];
        if (!stukken.length) { delete L.f[k]; if (L.fk) delete L.fk[k]; continue; }
        const [K1, m1] = stukken[0]; L.f[k] = m1; if (K1) (L.fk || (L.fk = {}))[k] = vorm(K1); else if (L.fk) delete L.fk[k];
        if (stukken.length > 1) (L.fx || (L.fx = {}))[k] = stukken.slice(1).map(([K, m2]) => [vorm(K), m2]);
      }
      return n;
    }
    function roomAt(x, z) {   // muren rondom het vak: per zijde n ribben
      if (!inArea(x, z)) return 0; const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r), L = lvl(), n = E.m.n || 4; let cnt = 0;
      for (let k = 0; k < 6; k++) {
        const a0 = (30 + 60 * k) * Math.PI / 180, a1 = (90 + 60 * k) * Math.PI / 180, p0 = [c[0] + R * Math.cos(a0), c[1] + R * Math.sin(a0)], p1 = [c[0] + R * Math.cos(a1), c[1] + R * Math.sin(a1)];
        const v0 = vertexAt(p0[0], p0[1]), ds = dirSteps(v0, p1[0], p1[1]);
        for (const [i, j, d] of segsBetween(v0, ds.d, n)) { const key = wallKey(i, j, d); if (!L.w[key]) { L.w[key] = { m: E.wmat, o: '' }; cnt++; } }
      }
      return cnt;
    }
    const MUURH = { vol: 0, half: 1.5, laag: 1.0 };   // muurhoogte bij Muur: 0 = de hele verdieping (3 m)
    function addWalls(a, d6, n) { const L = lvl(); let c = 0; for (const [i, j, d] of segsBetween(a, d6, n)) { const [p, q] = segOf(i, j, d); if (!mv2NearArea(E.m, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue; const k = wallKey(i, j, d); const had = L.w[k]; const hoog = MUURH[E.wh || 'vol']; L.w[k] = { m: E.wmat, o: had && !hoog ? had.o : '' }; if (hoog) L.w[k].h = hoog; c++; } return c; }   // halve hoogte of laag muurtje: W.h (m), zonder opening
    function setOpening(x, z, o) { const w = nearestWall(x, z); if (!w) { say('Klik op een muur'); return false; } lvl().w[w.id].o = o; return true; }
    // In 3D: raakt de straal vanuit de camera een wand vóór hij de vloer raakt? Dan is dat de muur onder de muis.
    // Ook muren en wanden van de verdiepingen eronder (die zie je in 3D gewoon): staan de muren op de
    // begane grond en de vloer op de 1e verdieping, en dan kon de gum er vanaf de 1e verdieping niet bij. De vloer van de
    // huidige verdieping ligt ervóór, behalve waar die vloer een gat heeft. Geeft { id | si, li } (li = verdieping).
    function wallRay(sx, sy) {
      if (E.vm !== '3d' || !cam) return null;
      nd3.set(sx / W * 2 - 1, -(sy / H) * 2 + 1); rc3.setFromCamera(nd3, cam);
      const o = rc3.ray.origin, d = rc3.ray.direction, yc = E.lv * MV2.LV_H, tFloor = Math.abs(d.y) > 1e-6 ? (yc + 0.03 - o.y) / d.y : 1e9;
      const vloerDicht = tFloor > 0 && !!lvl().f[triAt(o.x + d.x * tFloor, o.z + d.z * tFloor).join(',')];
      let best = null, bt = 1e9;
      for (let li = E.lv; li >= 0; li--) {
        const y0 = li * MV2.LV_H, L = E.m.lv[li]; if (!L) continue;
        const lim = li === E.lv ? (tFloor > 0 ? tFloor : 1e9) : (vloerDicht ? tFloor : 1e9);
        for (const id in L.w) {
          const [i, j, dd] = id.split(',').map(Number), [a, b] = segOf(i, j, dd), ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1, nx = -ez / l, nz = ex / l;
          const den = d.x * nx + d.z * nz; if (Math.abs(den) < 1e-6) continue;
          const t = ((a[0] - o.x) * nx + (a[1] - o.z) * nz) / den; if (t <= 0 || t >= Math.min(bt, lim)) continue;
          const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t, u = ((px - a[0]) * ex + (pz - a[1]) * ez) / (l * l);
          const h = L.w[id].m === 'hedge' ? 1.4 : L.w[id].m === 'fence' ? 1.1 : MV2.LV_H;
          if (u < -0.02 || u > 1.02 || py < y0 - 0.05 || py > y0 + h + 0.05) continue;
          bt = t; best = { id, li };
        }
        // vrije platen (schuine wanden, zuilen, hellingen uit SketchUp): elk vlak als veelhoek in 3D
        for (let si = 0; si < L.s.length; si++) {
          const S = L.s[si]; if (S.k !== 'plaat') continue;
          for (const pl of S.p || []) {
            if (pl.length < 3) continue;
            const Q = pl.map(p => [p[0], y0 + p[2], p[1]]);
            let nx = 0, ny = 0, nz = 0; for (let i = 0; i < Q.length; i++) { const A = Q[i], B = Q[(i + 1) % Q.length]; nx += (A[1] - B[1]) * (A[2] + B[2]); ny += (A[2] - B[2]) * (A[0] + B[0]); nz += (A[0] - B[0]) * (A[1] + B[1]); }
            const den = d.x * nx + d.y * ny + d.z * nz; if (Math.abs(den) < 1e-9) continue;
            const t = ((Q[0][0] - o.x) * nx + (Q[0][1] - o.y) * ny + (Q[0][2] - o.z) * nz) / den; if (t <= 0 || t >= Math.min(bt, lim)) continue;
            const H = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t], ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
            const [u, v] = ax >= ay && ax >= az ? [1, 2] : ay >= az ? [0, 2] : [0, 1];   // in het vlak met de grootste doorsnede testen
            let inn = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j]; if ((A[v] > H[v]) !== (B[v] > H[v]) && H[u] < (B[u] - A[u]) * (H[v] - A[v]) / (B[v] - A[v]) + A[u]) inn = !inn; }
            if (inn) { bt = t; best = { si, li }; }
          }
        }
      }
      return best;
    }
    E.wallRay = wallRay;   // voor tests
    // Een hele reeks verbonden muren (Shift + gum): de muur onder de muis en alles wat er via de uiteinden aan vastzit, ook om de
    // hoek; rastermuren en schuine wanden (vrije platen met muur) samen. Uiteinden binnen 0,4 m tellen als verbonden.
    function wallChain(L, start) {
      const el = [];
      for (const id in L.w) { const [i, j, d] = id.split(',').map(Number), [a, b] = segOf(i, j, d); el.push({ id, a, b }); }
      (L.s || []).forEach((S, si) => { if (S.k === 'plaat' && S.muur && S.p && S.p[0]) el.push({ si, a: S.p[0][0], b: S.p[0][1] }); });
      const i0 = el.findIndex(e => (start.id !== undefined && e.id === start.id) || (start.si !== undefined && e.si === start.si)); if (i0 < 0) return null;
      const dicht = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4, raak = (e, f) => dicht(e.a, f.a) || dicht(e.a, f.b) || dicht(e.b, f.a) || dicht(e.b, f.b);
      const in_ = new Set([i0]), q = [i0];
      while (q.length) { const e = el[q.pop()]; el.forEach((f, k) => { if (!in_.has(k) && raak(e, f)) { in_.add(k); q.push(k); } }); }
      const lijst = [...in_].map(k => el[k]); return { ids: lijst.filter(e => e.id !== undefined).map(e => e.id), sis: lijst.filter(e => e.si !== undefined).map(e => e.si) };
    }
    // Wat de gum hier zou weghalen (zelfde volgorde als eraseAt): voor het oplichten vóór je klikt
    function eraseTarget(x, z, firstOnly) {
      const L = lvl(); const oi = objectAt(x, z, 0.8); if (oi >= 0) return { kind: 'voorwerp', oi };
      const w = (E.hoverS && wallRay(E.hoverS[0], E.hoverS[1])) || nearestWall(x, z, 0.45);
      const ander = w && w.li !== undefined && w.li !== E.lv ? { li: w.li } : {};   // een muur van een verdieping eronder (3D)
      const reeks = (T) => { if (!(E.shift || E.greeks)) return T; const LL = E.m.lv[T.li !== undefined ? T.li : E.lv], c = wallChain(LL, T); return c && c.ids.length + c.sis.length > 1 ? Object.assign(T, { kind: 'reeks van ' + (c.ids.length + c.sis.length) + ' muren', chain: c }) : T; };   // Shift: de hele reeks verbonden muren
      if (w && w.si !== undefined) { const LW = E.m.lv[w.li !== undefined ? w.li : E.lv]; return reeks(Object.assign({ kind: LW.s[w.si].muur ? 'wand' : 'helling', si: w.si }, ander), LW.s[w.si].muur); }   // een vrije plaat in 3D aangewezen
      if (w) return reeks(Object.assign({ kind: 'muur', id: w.id }, ander));
      const si = stairAt(x, z); if (si >= 0) { const T = { kind: L.s[si].k === 'plaat' && L.s[si].muur ? 'wand' : L.s[si].k === 'ramp' || L.s[si].k === 'hexramp' || L.s[si].k === 'plaat' ? 'helling' : 'trap', si }; if ((E.shift || E.greeks) && T.kind === 'wand') { const c = wallChain(L, T); if (c && c.ids.length + c.sis.length > 1) Object.assign(T, { kind: 'reeks van ' + (c.ids.length + c.sis.length) + ' muren', chain: c }); } return T; }
      const [q, r] = cellAt(x, z); if (L.r[q + ',' + r] && !firstOnly) return { kind: 'dak', rk: q + ',' + r, q, r };
      if (L.v) { const vt = brushTris(x, z).filter(okTri).filter(id => L.v[id.join(',')]); if (vt.length) return { kind: 'massief', tris: vt, massief: true }; }   // massief gaat voor de vloer eronder
      const tris = brushTris(x, z).filter(okTri).filter(id => L.f[id.join(',')]); if (tris.length) return { kind: 'vloer', tris };
      return null;
    }
    function eraseAt(x, z, firstOnly) {
      const T = eraseTarget(x, z, firstOnly); if (!T) return null; const L = T.li !== undefined ? E.m.lv[T.li] : lvl();
      if (T.chain) { for (const id of T.chain.ids) delete L.w[id]; L.s = L.s.filter((_, i) => !T.chain.sis.includes(i)); } else if (T.oi !== undefined) L.o.splice(T.oi, 1); else if (T.id) delete L.w[T.id]; else if (T.si !== undefined) L.s.splice(T.si, 1); else if (T.rk) delete L.r[T.rk]; else if (T.massief) { for (const id of T.tris) { delete L.v[id.join(',')]; if (L.vk) delete L.vk[id.join(',')]; } } else paintFloor(x, z, true);
      return T.li !== undefined ? T.kind + ' (' + (T.li === 0 ? 'begane grond' : T.li + 'e verdieping') + ')' : T.kind;
    }
    // Alle muren in één keer weg (knoppen bij de gum): rastermuren en schuine wanden, van deze verdieping of van de hele module
    function wegAlleMuren(alles) {
      if (!E.m) return; const lvs = alles ? E.m.lv : [lvl()]; let n = 0;
      for (const L of lvs) n += Object.keys(L.w).length + (L.s || []).filter(S => S.k === 'plaat' && S.muur).length;
      if (!n) { say(alles ? 'Deze module heeft geen muren' : 'Op deze verdieping staan geen muren', 1400); return; }
      snap(); for (const L of lvs) { L.w = {}; L.s = (L.s || []).filter(S => !(S.k === 'plaat' && S.muur)); }
      changed(); say(n + (n === 1 ? ' muur' : ' muren') + ' weggehaald' + (alles ? ' uit de hele module' : '') + ' · Ctrl+Z zet ze terug', 2200);
    }
    E.wegAlleMuren = wegAlleMuren;
    // De hele vloer van deze verdieping in één keer weg (knoppen bij de gum en bij Vloer): vloerdriehoeken met hun afknip (L.fk);
    // massief en muren blijven staan. Ctrl+Z zet hem terug.
    function wegAlleVloer() {
      if (!E.m) return; const L = lvl(), n = Object.keys(L.f).length;
      if (!n) { say('Op deze verdieping ligt geen vloer', 1400); return; }
      snap(); L.f = {}; delete L.fk; delete L.f2; delete L.fx; changed(); say(n + ' vloerdriehoeken weggehaald · Ctrl+Z zet ze terug', 2200);
    }
    E.wegAlleVloer = wegAlleVloer;
    E.trapHover = trapHover; E.trapUit = trapUit; E.trapDekking = S => { const g = stairGeom(S); return coverTris(g.poly).map(C => { const cx = (C.v[0][0] + C.v[1][0] + C.v[2][0]) / 3 - g.a[0], cz = (C.v[0][1] + C.v[1][1] + C.v[2][1]) / 3 - g.a[1]; return { fr: +C.fr.toFixed(3), lat: +(cx * g.nx + cz * g.nz - (S.off || 0)).toFixed(3) }; }); }; E.eraseAt = eraseAt; E.eraseTarget = eraseTarget; E.load = (m, i) => loadModule(m, i);   // voor tests
    // ---------- Kiezen (V): aanklikken of een rechthoek slepen, dan verplaatsen, draaien per 60°, kopiëren, plakken, weghalen ----------
    // Een selectie hoort bij één verdieping: vloerdriehoeken, muren, trappen, voorwerpen en daken. Verplaatsen en draaien gaan langs het
    // raster (stappen van een driehoekzijde, draaien om een rasterpunt), zodat alles op de driehoeken blijft liggen. Daken en schansen
    // horen bij een heel vak: die gaan alleen mee als de verplaatsing (of het draaipunt) precies op een vak valt.
    const selEmpty = (lv = E.lv) => ({ lv, f: new Set(), v: new Set(), w: new Set(), s: new Set(), o: new Set(), r: new Set() });
    const sel = () => (E.sel && E.sel.lv === E.lv ? E.sel : (E.sel = selEmpty()));
    const selCount = S => S.f.size + (S.v ? S.v.size : 0) + S.w.size + S.s.size + S.o.size + S.r.size;
    const triVertsIdx = (i, j, t) => t ? [[i + 1, j], [i + 1, j + 1], [i, j + 1]] : [[i, j], [i + 1, j], [i, j + 1]];
    function keyFromSeg(a, b) { const dx = b[0] - a[0], dz = b[1] - a[1]; for (let d = 0; d < 6; d++) { const D = MV2.DIRW[d]; if (D[0] === dx && D[1] === dz) return wallKey(a[0], a[1], d); if (D[0] === -dx && D[1] === -dz) return wallKey(b[0], b[1], d); } return null; }
    const cellStep = (di, dj) => { const n = Math.round(R / ts()); return (di - dj) % (3 * n) === 0 && (di + 2 * dj) % (3 * n) === 0 ? [(di - dj) / (3 * n), (di + 2 * dj) / (3 * n)] : null; };   // verplaatsing in hele vakken, of null
    function selClip(S = sel()) {
      const L = E.m.lv[S.lv];
      return { f: [...S.f].filter(id => L.f[id]).map(id => [...id.split(',').map(Number), L.f[id], ...(L.fk && L.fk[id] ? [JSON.parse(JSON.stringify(L.fk[id])), (L.f2 && L.f2[id]) || null, L.fx && L.fx[id] ? JSON.parse(JSON.stringify(L.fx[id])) : null] : [])]), v: [...(S.v || [])].filter(id => L.v && L.v[id]).map(id => [...id.split(',').map(Number), L.v[id]]), w: [...S.w].filter(id => L.w[id]).map(id => [...id.split(',').map(Number), JSON.parse(JSON.stringify(L.w[id]))]),
        s: [...S.s].filter(i => L.s[i]).map(i => JSON.parse(JSON.stringify(L.s[i]))), o: [...S.o].filter(i => L.o[i]).map(i => Object.assign({}, L.o[i])), r: [...S.r].filter(k => L.r[k]).map(k => [...k.split(',').map(Number), L.r[k]]) };
    }
    function selRemove(S = sel()) { const L = E.m.lv[S.lv]; for (const id of S.f) { delete L.f[id]; if (L.fk) delete L.fk[id]; if (L.f2) delete L.f2[id]; if (L.fx) delete L.fx[id]; } for (const id of S.v || []) { if (L.v) delete L.v[id]; if (L.vk) delete L.vk[id]; } for (const id of S.w) delete L.w[id]; for (const k of S.r) delete L.r[k]; L.s = L.s.filter((_, i) => !S.s.has(i)); L.o = L.o.filter((_, i) => !S.o.has(i)); }
    function clipInsert(c, li = E.lv) {
      while (E.m.lv.length <= li) E.m.lv.push(mv2Level()); const L = E.m.lv[li], S = selEmpty(li);
      for (const [i, j, t, mat, kn, m2, fx] of c.f) { const id = i + ',' + j + ',' + t; if (!okTri([i, j, t])) continue; L.f[id] = mat; S.f.add(id);
        if (kn) { (L.fk || (L.fk = {}))[id] = kn; if (m2) (L.f2 || (L.f2 = {}))[id] = m2; else if (L.f2) delete L.f2[id]; if (fx) (L.fx || (L.fx = {}))[id] = fx; else if (L.fx) delete L.fx[id]; } else { if (L.fk) delete L.fk[id]; if (L.f2) delete L.f2[id]; if (L.fx) delete L.fx[id]; } }
      for (const [i, j, t, mat] of c.v || []) { const id = i + ',' + j + ',' + t; if (!okTri([i, j, t])) continue; if (!L.v) L.v = {}; L.v[id] = mat; S.v.add(id); }
      for (const [i, j, d, Wd] of c.w) { const id = wallKey(i, j, d), [a, b] = segOf(i, j, d); if (!mv2NearArea(E.m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue; L.w[id] = Wd; S.w.add(id); }
      for (const [q, r, kind] of c.r) { if (mv2HexDist(q, r) > (E.m.k || 0)) continue; const k = q + ',' + r; L.r[k] = kind; S.r.add(k); }
      for (const St of c.s) { L.s.push(St); S.s.add(L.s.length - 1); }
      for (const o of c.o) { if (!inArea(o.x, o.z)) continue; L.o.push(o); S.o.add(L.o.length - 1); }
      return S;
    }
    // verschuiven over (di, dj) rasterstappen: wat bij een heel vak hoort (dak, schans) blijft staan als het geen hele vakken zijn
    function clipShift(c, di, dj) {
      const cs = cellStep(di, dj), off = P(di, dj), off0 = P(0, 0), ox = off[0] - off0[0], oz = off[1] - off0[1], stay = { f: [], v: [], w: [], s: [], o: [], r: [] };
      const out = { f: c.f.map(([i, j, t, m, kn, m2, fx]) => [i + di, j + dj, t, m, ...(kn ? [mv2KnipTf(kn, (x, z) => [x + ox, z + oz]), m2, fx ? fx.map(([K, mm]) => [mv2KnipTf(K, (x, z) => [x + ox, z + oz]), mm]) : null] : [])]), v: (c.v || []).map(([i, j, t, m]) => [i + di, j + dj, t, m]), w: c.w.map(([i, j, d, W2]) => [i + di, j + dj, d, W2]), o: c.o.map(o => Object.assign({}, o, { x: Math.round((o.x + ox) * 1000) / 1000, z: Math.round((o.z + oz) * 1000) / 1000 })), s: [], r: [] };
      for (const St of c.s) { if (St.k === 'plaat') { out.s.push(Object.assign({}, St, { a: [St.a[0] + di, St.a[1] + dj], p: St.p.map(pl => pl.map(p => [p[0] + ox, p[1] + oz, p[2]])) })); continue; } if (St.k === 'hexramp') { if (cs) out.s.push(Object.assign({}, St, { q: (St.q || 0) + cs[0], r: (St.r || 0) + cs[1] })); else stay.s.push(St); } else out.s.push(Object.assign({}, St, { a: [St.a[0] + di, St.a[1] + dj] })); }
      for (const R0 of c.r) { if (cs) out.r.push([R0[0] + cs[0], R0[1] + cs[1], R0[2]]); else stay.r.push(R0); }
      return { out, stay };
    }
    // draaien om rasterpunt pv, k keer 60° (met de klok mee in het bovenaanzicht als k > 0)
    function clipRot(c, k, pv) {
      k = ((k % 6) + 6) % 6; const rotI = ([i, j]) => { let a = i - pv[0], b = j - pv[1]; for (let n = 0; n < k; n++) [a, b] = [-b, a + b]; return [a + pv[0], b + pv[1]]; };
      const pw = P(pv[0], pv[1]), ang = k * Math.PI / 3, cs = Math.cos(ang), sn = Math.sin(ang), rotW = (x, z) => [pw[0] + (x - pw[0]) * cs - (z - pw[1]) * sn, pw[1] + (x - pw[0]) * sn + (z - pw[1]) * cs];
      const n0 = Math.round(R / ts()), pc = cellStep(pv[0], pv[1]), stay = { f: [], v: [], w: [], s: [], o: [], r: [] }, out = { f: [], v: [], w: [], s: [], o: [], r: [] };
      for (const [i, j, t, m, kn, m2, fx] of c.f) { const V = triVertsIdx(i, j, t).map(rotI).map(([a, b]) => P(a, b)), cx = (V[0][0] + V[1][0] + V[2][0]) / 3, cz = (V[0][1] + V[1][1] + V[2][1]) / 3; out.f.push([...triAt(cx, cz), m, ...(kn ? [mv2KnipTf(kn, rotW), m2, fx ? fx.map(([K, mm]) => [mv2KnipTf(K, rotW), mm]) : null] : [])]); }
      for (const [i, j, t, m] of c.v || []) { const V = triVertsIdx(i, j, t).map(rotI).map(([a, b]) => P(a, b)); out.v.push([...triAt((V[0][0] + V[1][0] + V[2][0]) / 3, (V[0][1] + V[1][1] + V[2][1]) / 3), m]); }
      for (const [i, j, d, W2] of c.w) { const D = MV2.DIRW[d], key = keyFromSeg(rotI([i, j]), rotI([i + D[0], j + D[1]])); if (key) out.w.push([...key.split(',').map(Number), W2]); }
      for (const o of c.o) { const [x, z] = rotW(o.x, o.z); out.o.push(Object.assign({}, o, { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000, rot: ((o.rot || 0) + ang) % (Math.PI * 2) })); }
      for (const St of c.s) { if (St.k === 'plaat') { out.s.push(Object.assign({}, St, { a: rotI(St.a), p: St.p.map(pl => pl.map(p => { const [x, z] = rotW(p[0], p[1]); return [Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000, p[2]]; })) })); continue; } if (St.k === 'hexramp') { stay.s.push(St); continue; } out.s.push(Object.assign({}, St, { a: rotI(St.a), d: (St.d || 0) < 6 ? ((St.d || 0) + k) % 6 : 6 + (St.d - 6 + k) % 6 })); }
      for (const R0 of c.r) { if (!pc) { stay.r.push(R0); continue; } let a = R0[0] - pc[0], b = R0[1] - pc[1]; for (let n = 0; n < k; n++) [a, b] = [-b, a + b]; const g = /^gable(\d)$/.exec(R0[2] || ''), sh = /^shed(\d)$/.exec(R0[2] || ''); out.r.push([a + pc[0], b + pc[1], g ? 'gable' + ((+g[1] + k) % 3) : sh ? 'shed' + ((+sh[1] + k) % 6) : R0[2]]); }
      void n0; return { out, stay };
    }
    // spiegelen om rasterpunt pv: 'z' keert boven en onder om (in het bovenaanzicht), 'x' links en rechts (= 'z' plus 180° draaien).
    // Zelfde afbeelding als mv2Mirror (een gespiegeld geplaatste module), maar dan om een punt binnen de module.
    function clipMirror(c, axis, pv) {
      const mI = ([i, j]) => { const a = i - pv[0], b = j - pv[1]; return [a + pv[0], -a - b + pv[1]]; };
      const pw = P(pv[0], pv[1]), pc = cellStep(pv[0], pv[1]), D6 = [5, 4, 3, 2, 1, 0], stay = { f: [], v: [], w: [], s: [], o: [], r: [] }, out = { f: [], v: [], w: [], s: [], o: [], r: [] };
      for (const [i, j, t, m, kn, m2, fx] of c.f) { const V = triVertsIdx(i, j, t).map(mI).map(([a, b]) => P(a, b)), sp = (x, z) => [x, 2 * pw[1] - z]; out.f.push([...triAt((V[0][0] + V[1][0] + V[2][0]) / 3, (V[0][1] + V[1][1] + V[2][1]) / 3), m, ...(kn ? [mv2KnipTf(kn, sp), m2, fx ? fx.map(([K, mm]) => [mv2KnipTf(K, sp), mm]) : null] : [])]); }
      for (const [i, j, t, m] of c.v || []) { const V = triVertsIdx(i, j, t).map(mI).map(([a, b]) => P(a, b)); out.v.push([...triAt((V[0][0] + V[1][0] + V[2][0]) / 3, (V[0][1] + V[1][1] + V[2][1]) / 3), m]); }
      for (const [i, j, d, W2] of c.w) { const D = MV2.DIRW[d], key = keyFromSeg(mI([i, j]), mI([i + D[0], j + D[1]])); if (key) out.w.push([...key.split(',').map(Number), W2]); }
      for (const o of c.o) out.o.push(Object.assign({}, o, { z: Math.round((2 * pw[1] - o.z) * 1000) / 1000, rot: -(o.rot || 0) }));
      for (const St of c.s) { if (St.k === 'plaat') { out.s.push(Object.assign({}, St, { a: mI(St.a), p: St.p.map(pl => pl.map(p => [p[0], Math.round((2 * pw[1] - p[1]) * 1000) / 1000, p[2]])) })); continue; } if (St.k === 'hexramp') { stay.s.push(St); continue; } const S2 = Object.assign({}, St, { a: mI(St.a), d: (St.d || 0) < 6 ? D6[St.d || 0] : 6 + (12 - St.d) % 6 });   /* 6–11: haaks op de zijden (0°, 60°, …), zoals mv2Mirror */ if (S2.off) S2.off = -S2.off; if (S2.k === 'spiral' || S2.k === 'u') S2.side = -(S2.side || 1); else if (S2.side) S2.side = -S2.side; out.s.push(S2); }
      for (const R0 of c.r) { if (!pc) { stay.r.push(R0); continue; } const dq = R0[0] - pc[0], dr = R0[1] - pc[1], g = /^gable(\d)$/.exec(R0[2] || ''), sh = /^shed(\d)$/.exec(R0[2] || ''); out.r.push([dq + dr + pc[0], -dr + pc[1], g ? 'gable' + [2, 1, 0][+g[1] % 3] : sh ? 'shed' + ((6 - +sh[1]) % 6) : R0[2]]); }
      if (axis !== 'x') return { out, stay };
      const r2 = clipRot(out, 3, pv); return { out: r2.out, stay: clipJoin(stay, r2.stay) };
    }
    const clipJoin = (A, B) => ({ f: [...A.f, ...B.f], v: [...(A.v || []), ...(B.v || [])], w: [...A.w, ...B.w], s: [...A.s, ...B.s], o: [...A.o, ...B.o], r: [...A.r, ...B.r] });
    const clipSize = c => c.f.length + (c.v || []).length + c.w.length + c.s.length + c.o.length + c.r.length;
    // middelpunt (rasterpunt) van een stuk: het draaipunt en het aangrijppunt bij plakken
    function clipPivot(c) {
      const pts = []; for (const [i, j, t] of [...c.f, ...(c.v || [])]) for (const v of triVertsIdx(i, j, t)) pts.push(P(...v)); for (const [i, j, d] of c.w) { const [a, b] = segOf(i, j, d); pts.push(a, b); }
      for (const St of c.s) pts.push(St.k === 'hexramp' ? mv2CellXZ(St.q || 0, St.r || 0) : P(St.a[0], St.a[1])); for (const o of c.o) pts.push([o.x, o.z]); for (const [q, r] of c.r) pts.push(mv2CellXZ(q, r));
      if (!pts.length) return [0, 0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      return vertexAt((x0 + x1) / 2, (z0 + z1) / 2);
    }
    // een ruimte op de vloer: aaneengesloten driehoeken met dezelfde vloer, niet over een muur heen
    function floorRegion(id0) {
      const L = lvl(), mat = L.f[id0]; if (!mat) return [];
      const seen = new Set([id0]), q = [id0];
      while (q.length && seen.size < 6000) { const [i, j, t] = q.shift().split(',').map(Number);
        const nb = t ? [[[i + 1, j], [i + 1, j + 1], [i + 1, j, 0]], [[i, j + 1], [i + 1, j + 1], [i, j + 1, 0]], [[i + 1, j], [i, j + 1], [i, j, 0]]] : [[[i, j], [i + 1, j], [i, j - 1, 1]], [[i, j], [i, j + 1], [i - 1, j, 1]], [[i + 1, j], [i, j + 1], [i, j, 1]]];
        for (const [a, b, n] of nb) { const id = n.join(','); if (seen.has(id) || L.f[id] !== mat) continue; const wk = keyFromSeg(a, b); if (wk && L.w[wk] && !(L.w[wk].o && L.w[wk].o !== 'window')) continue; seen.add(id); q.push(id); } }
      return [...seen];
    }
    // wat ligt er onder de muis (zelfde volgorde als de gum), als losse selectie
    function selHit(x, z) {
      const T = eraseTarget(x, z, false), S = selEmpty(); if (!T || T.li !== undefined) return null;   // kiezen: alleen deze verdieping
      if (T.oi !== undefined) S.o.add(T.oi); else if (T.id) S.w.add(T.id); else if (T.si !== undefined) S.s.add(T.si); else if (T.rk) S.r.add(T.rk); else if (T.massief) for (const id of T.tris) S.v.add(id.join(','));
      else { const id = triAt(x, z).join(','); for (const f of (lvl().f[id] ? floorRegion(id) : (T.tris || []).map(t => t.join(',')))) S.f.add(f); }
      return S;
    }
    const selHas = (S, H) => [...H.f].some(k => S.f.has(k)) || [...(H.v || [])].some(k => S.v && S.v.has(k)) || [...H.w].some(k => S.w.has(k)) || [...H.s].some(k => S.s.has(k)) || [...H.o].some(k => S.o.has(k)) || [...H.r].some(k => S.r.has(k));
    const selToggle = (S, H) => { if (!S.v) S.v = new Set(); for (const kk of ['f', 'v', 'w', 's', 'o', 'r']) for (const v of H[kk] || []) S[kk].has(v) ? S[kk].delete(v) : S[kk].add(v); };
    // alles binnen een rechthoek op het scherm
    function selRect(s0, s1) {
      const L = lvl(), S = selEmpty(), x0 = Math.min(s0[0], s1[0]), x1 = Math.max(s0[0], s1[0]), y0 = Math.min(s0[1], s1[1]), y1 = Math.max(s0[1], s1[1]), inR = (x, z) => { const p = toS(x, z); return p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1; };
      for (const id in L.f) { const v = mv2TriVerts(...id.split(',').map(Number), ts()); if (inR((v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3)) S.f.add(id); }
      for (const id in L.v || {}) { const v = mv2TriVerts(...id.split(',').map(Number), ts()); if (inR((v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3)) S.v.add(id); }
      for (const id in L.w) { const [a, b] = segOf(...id.split(',').map(Number)); if (inR((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) S.w.add(id); }
      L.s.forEach((St, i) => { const p = St.k === 'hexramp' ? mv2CellXZ(St.q || 0, St.r || 0) : P(St.a[0], St.a[1]); if (inR(p[0], p[1])) S.s.add(i); });
      L.o.forEach((o, i) => { if (inR(o.x, o.z)) S.o.add(i); });
      for (const k in L.r) { const [q, r] = k.split(',').map(Number), c = mv2CellXZ(q, r); if (inR(c[0], c[1])) S.r.add(k); }
      return S;
    }
    function selSay(pre) { const S = sel(), parts = []; if (S.f.size) parts.push(S.f.size + ' vloerdriehoek' + (S.f.size === 1 ? '' : 'en')); if (S.v && S.v.size) parts.push(S.v.size + ' massief'); if (S.w.size) parts.push(S.w.size + (S.w.size === 1 ? ' muur' : ' muren')); if (S.s.size) parts.push(S.s.size + (S.s.size === 1 ? ' trap' : ' trappen')); if (S.o.size) parts.push(S.o.size + (S.o.size === 1 ? ' voorwerp' : ' voorwerpen')); if (S.r.size) parts.push(S.r.size + (S.r.size === 1 ? ' dak' : ' daken')); return (pre ? pre + ': ' : '') + (parts.join(', ') || 'niets gekozen'); }
    // bewerkingen
    // Valt er na de bewerking iets buiten het gebied van de module (en zou het dus verdwijnen), dan gebeurt er niets en zegt hij waarom.
    function selApply(fn, msg) {
      const S = sel(); if (!selCount(S)) { say('Niets gekozen', 900); return false; }
      const oud = JSON.stringify(E.m.lv[S.lv]), redo0 = E.redo, dirty0 = E.dirty;
      snap(); const c = selClip(S); selRemove(S); const { out, stay } = fn(c); const S1 = clipInsert(stay, S.lv); E.sel = clipInsert(out, S.lv);
      const weg = clipSize(c) - selCount(E.sel) - selCount(S1);
      if (weg > 0) {   // terugzetten: niets kwijtraken
        E.m.lv[S.lv] = JSON.parse(oud); E.undo.pop(); E.redo = redo0; E.dirty = dirty0; E.sel = S; changed(); renderCtx();
        say('Kan niet: ' + weg + ' onderde' + (weg === 1 ? 'el' : 'len') + ' zou' + (weg === 1 ? '' : 'den') + ' buiten het gebied van de module vallen', 2200); return false;
      }
      changed(); renderCtx(); const left = clipSize(stay); say(msg + (left ? ' · ' + left + ' dak/schans bleef staan (die horen bij een heel vak)' : ''), 1400); return true;
    }
    // Draaipunt voor draaien en spiegelen: de hele laag om het midden van de module; anders het midden van de keuze, en bij
    // nog eens draaien of spiegelen van dezelfde keuze hetzelfde punt (anders schuift hij op en komt 6× 60° niet terug).
    function selPivot(c) {
      const S = sel(), L = E.m.lv[S.lv], tot = Object.keys(L.f).length + Object.keys(L.v || {}).length + Object.keys(L.w).length + L.s.length + L.o.length + Object.keys(L.r).length;
      if (selCount(S) === tot) return [0, 0];
      if (E.selPv && E.selPv.sel === S) return E.selPv.pv;
      return clipPivot(c);
    }
    function selTurn(fn, msg) { const S = sel(); if (!selCount(S)) { say('Niets gekozen', 900); return; } const pv = selPivot(selClip(S)); if (selApply(c => fn(c, pv), msg)) E.selPv = { sel: E.sel, pv }; }   // draaipunt vóór het weghalen bepalen
    const selMove = (di, dj) => selApply(c => clipShift(c, di, dj), 'Verplaatst');
    // een los gekozen voorwerp (geen vloer/muur/trap/dak erbij) vrij verplaatsen, zonder aan het raster vast te zitten
    const clipShiftObjFree = (c, ox, oz) => ({ f: c.f, v: c.v || [], w: c.w, s: c.s, r: c.r, o: c.o.map(o => Object.assign({}, o, { x: Math.round((o.x + ox) * 1000) / 1000, z: Math.round((o.z + oz) * 1000) / 1000 })) });
    const selMoveFree = (dx, dz) => selApply(c => ({ out: clipShiftObjFree(c, dx, dz), stay: { f: [], v: [], w: [], s: [], o: [], r: [] } }), 'Verplaatst');
    const selRotate = k => selTurn((c, pv) => clipRot(c, k, pv), k > 0 ? 'Gedraaid 60° rechtsom' : 'Gedraaid 60° linksom');
    const selMirror = axis => selTurn((c, pv) => clipMirror(c, axis, pv), axis === 'x' ? 'Gespiegeld (links ↔ rechts)' : 'Gespiegeld (boven ↕ onder)');
    // materiaal van de gekozen muren of vloeren in één keer wisselen
    function selMat(kind, mat) { const S = sel(), L = E.m.lv[S.lv], ids = [...S[kind]].filter(id => kind === 'w' ? L.w[id] : L.f[id]); if (!ids.length) return; snap(); for (const id of ids) { if (kind === 'w') L.w[id] = Object.assign({}, L.w[id], { m: mat }); else L.f[id] = mat; } changed(); say(ids.length + (kind === 'w' ? (ids.length === 1 ? ' muur' : ' muren') + ': ' + MV2.walls[mat] : ' vloerdriehoek' + (ids.length === 1 ? '' : 'en') + ': ' + MV2.floors[mat]), 1400); }
    function selDelete() { const S = sel(); if (!selCount(S)) return; snap(); selRemove(S); E.sel = selEmpty(); changed(); renderCtx(); say('Weggehaald', 900); }
    function selCopy(cut) { const S = sel(); if (!selCount(S)) { say('Niets gekozen om te kopiëren', 1000); return; } const c = selClip(S); E.clip = { c, pv: clipPivot(c) }; if (cut) selDelete(); say(selSay(cut ? 'Geknipt' : 'Gekopieerd') + ' · Ctrl+V: plakken waar je klikt, Ctrl+Shift+V: op dezelfde plek', 2600); }
    function selPaste(inPlace) { if (!E.clip) { say('Eerst iets kopiëren (Ctrl+C)', 1200); return; } if (inPlace) { snap(); E.sel = clipInsert(clipShift(E.clip.c, 0, 0).out); changed(); renderCtx(); say('Geplakt op dezelfde plek', 1000); return; } setTool('select'); E.paste = true; say('Klik waar het moet komen (Esc stopt)', 2000); draw(); }
    function selToLevel(dl) { const S = sel(), to = S.lv + dl; if (!selCount(S)) { say('Niets gekozen', 900); return; } if (to < 0 || to >= MV2.MAX_LV) return; snap(); const c = selClip(S); selRemove(S); E.sel = clipInsert(c, to); E.lv = to; changed(); renderCtx(); say(selSay(to > S.lv ? 'Naar boven' : 'Naar beneden'), 1400); }
    function selAll() { const L = lvl(), S = selEmpty(); for (const id in L.f) S.f.add(id); for (const id in L.v || {}) S.v.add(id); for (const id in L.w) S.w.add(id); L.s.forEach((_, i) => S.s.add(i)); L.o.forEach((_, i) => S.o.add(i)); for (const k in L.r) S.r.add(k); E.sel = S; renderCtx(); draw(); say(selSay('Alles'), 1200); }
    // ---------- Controleren: kun je overal komen, komen trappen ergens uit, staan voorwerpen goed? ----------
    // Alleen op de gegevens (geen stad nodig): een graaf van vloerdriehoeken per verdieping (buren over een gedeelde rib, niet door een muur
    // zonder opening), trappen als verbinding naar de verdieping erboven, en 'buiten' (het maaiveld rond de begane grond). Wat je vanaf buiten
    // niet kunt bereiken wordt rood; voorwerpen die zweven, in een muur of buiten het gebied staan, en zwevende muren krijgen een rode stip.
    const CK_RAD = { tree: 0.35, bush: 0.7, bench: 0.3, lamp: 0.15, pillar: 0.35, table: 0.9, planter: 0.75, fountain: 1.9, bin: 0.25, bike: 0.35, shelf: 0.3, counter: 0.4, sign: 0.1, bed: 0.1, sofa: 0.45, desk: 0.4, kitchen: 0.3, screen: 0.1, car: 0.9, pump: 0.5, charger: 0.2, solar: 0.7, turbine: 0.7, chimney: 1.25, container: 0.7, goal: 0.1, grave: 0.35, boat: 0.8, shelter: 0.1, slide: 0.8, swing: 0.6, sheep: 0.45 };
    const CK_LEN = { bench: 1.8, shelf: 2.4, counter: 2.2, bike: 2.4, sign: 1.6, bed: 1.8, sofa: 2.0, desk: 1.6, kitchen: 2.4, screen: 6.0, car: 4.3, solar: 3.4, container: 2.4, goal: 3.7, boat: 4.2, shelter: 3.0, swing: 2.7 };
    const ROOF_NAME = { hip: 'Schilddak', gable: 'Zadeldak', flat: 'Plat dak', shed: 'Lessenaarsdak', mansard: 'Mansardedak', koepel: 'Koepel', spits: 'Spits', lantaarn: 'Lantaarndak' };
    function roofKindAt(x, z) { const k = E.rkind || 'hip'; if (k === 'shed') { const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r), deg = Math.atan2(z - c[1], x - c[0]) * 180 / Math.PI; return 'shed' + (((Math.round(deg / 60) + 3) % 6) + 6) % 6; }   // lessenaarsdak: de hoge kant bij de muis
      if (k !== 'gable') return k; const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r), deg = Math.atan2(z - c[1], x - c[0]) * 180 / Math.PI; return 'gable' + ((((Math.round((deg - 30) / 60) % 6) + 6) % 6) % 3); }
    function checkModule() {
      const m = E.m, t = ts(), res = { bad: new Map(), marks: [] }, D2 = Math.PI / 180, flo = [];
      for (let li = 0; li < m.lv.length; li++) {
        const L = m.lv[li], holes = li > 0 ? (m.lv[li - 1].s || []).map(S => mv2StairHole(S, t)) : [], set = new Set();
        for (const id in L.f) { if (L.f[id] === 'water') continue; const ijt = id.split(',').map(Number); if (!okTri(ijt)) continue; const v = mv2TriVerts(...ijt, t); if (holes.some(h => { const r = h(v); return r && !r.keep && !r.fill && !r.rect; })) continue;   /* een driehoek met bordes (fill) blijft beloopbaar */ set.add(id); }
        flo.push(set);
      }
      const fl = modMeta(m).fl, adj = new Map(), link = (a, b) => { if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []); adj.get(a).push(b); adj.get(b).push(a); };
      const blocks = (L, a, b) => { const wk = keyFromSeg(a, b), W2 = wk && L.w[wk]; return !!W2 && !(W2.o && W2.o !== 'window' && W2.o !== 'luik'); };
      for (let li = 0; li < m.lv.length; li++) { const L = m.lv[li];
        for (const id of flo[li]) { const [i, j, tt] = id.split(',').map(Number);
          const nb = tt ? [[[i + 1, j], [i + 1, j + 1], [i + 1, j, 0]], [[i, j + 1], [i + 1, j + 1], [i, j + 1, 0]], [[i + 1, j], [i, j + 1], [i, j, 0]]] : [[[i, j], [i + 1, j], [i, j - 1, 1]], [[i, j], [i, j + 1], [i - 1, j, 1]], [[i + 1, j], [i, j + 1], [i, j, 1]]];
          for (const [a, b, n] of nb) { if (blocks(L, a, b)) continue; const nid = n.join(','); if (flo[li].has(nid)) link(li + '|' + id, li + '|' + nid); else if (li === 0 || !okTri(n)) link(li + '|' + id, 'OUT'); } } }   // open buitenrand: daar kom je binnen (op de grond, en op een verdieping vanaf de buurmodule op dezelfde hoogte)
      const node = (li, x, z) => { const id = triAt(x, z).join(','); if (flo[li] && flo[li].has(id)) return li + '|' + id; return li === 0 ? 'OUT' : null; };
      for (let li = 0; li < m.lv.length; li++) for (const St of m.lv[li].s) {
        if (St.k === 'hexramp') continue; const g = stairGeom(St); let lo, hi;
        if (St.k === 'spiral') { const a0 = Math.atan2(g.uz, g.ux), sd = St.side || 1, pt = (deg, r) => [g.a[0] + Math.cos(a0 + sd * deg * D2) * r, g.a[1] + Math.sin(a0 + sd * deg * D2) * r]; lo = pt(10, 1.7); hi = pt(350, 1.7); }
        else if (St.k === 'plaat') { if (St.muur || g.plaat.hi[2] - g.plaat.lo[2] < MV2.LV_H - 0.4) continue; lo = g.plaat.lo; hi = g.plaat.hi; }
        else if (St.k === 'u') { lo = g.at(-0.6, 0); hi = g.at(-0.6, (St.side || 1) * g.w); }
        else { lo = g.at(-0.6, 0); hi = g.at(g.len + 0.6, 0); }
        let A = node(li, lo[0], lo[1]); const B = (li + 1 < m.lv.length ? node(li + 1, hi[0], hi[1]) : null) || (St.k === 'plaat' && !inArea(hi[0], hi[1]) ? 'OUT' : null);   // een vrije helling die over de rand van het vak loopt: daar begint de buurmodule
        if (!A && St.k === 'spiral' && li > 0 && (m.lv[li - 1].s || []).some(S0 => S0.k === 'spiral' && S0.a[0] === St.a[0] && S0.a[1] === St.a[1])) { const a0 = Math.atan2(g.uz, g.ux), sd = St.side || 1; A = node(li, g.a[0] + Math.cos(a0 - sd * 10 * D2) * 1.7, g.a[1] + Math.sin(a0 - sd * 10 * D2) * 1.7); }   // wenteltrappen boven elkaar: je loopt van de ene zo de volgende op
        if (!A) res.marks.push({ li, x: lo[0], z: lo[1], msg: 'trap begint niet op een vloer' });
        if (!B && St.k !== 'trib') res.marks.push({ li: li + 1, x: hi[0], z: hi[1], msg: 'trap komt hier niet op een vloer uit' });
        if (A && B) link(A, B);
      }
      const seen = new Set(['OUT']), q = ['OUT']; while (q.length) { const a = q.shift(); for (const b of adj.get(a) || []) if (!seen.has(b)) { seen.add(b); q.push(b); } }
      for (let li = 0; li < Math.min(fl, m.lv.length); li++) { const bad = new Set(); for (const id of flo[li]) if (!seen.has(li + '|' + id)) bad.add(id); if (bad.size) res.bad.set(li, bad); }
      // voorwerpen en muren
      const segsOf = L => { const o2 = []; for (const id in L.w) { if (!L.w[id]) continue; o2.push([...segOf(...id.split(',').map(Number)), L.w[id]]); } return o2; };
      const dSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(a[0] + u * dx - x, a[1] + u * dz - z); };
      const hasF = (li, x, z) => !!(m.lv[li] && m.lv[li].f[triAt(x, z).join(',')]);
      m.lv.forEach((L, li) => { const W = segsOf(L);
        L.o.forEach((o, oi) => {
          const nm = MV2.objects[o.t] || o.t;
          if (!inArea(o.x, o.z)) { res.marks.push({ li, x: o.x, z: o.z, msg: nm + ' buiten het gebied' }); return; }
          if (li > 0 && !hasF(li, o.x, o.z)) res.marks.push({ li, x: o.x, z: o.z, msg: nm + ' zweeft' });
          const ln = CK_LEN[o.t] || 0, ux = Math.cos(o.rot || 0), uz = Math.sin(o.rot || 0), pr = ln ? [-0.5, -0.25, 0, 0.25, 0.5].map(f => [o.x + ux * ln * f, o.z + uz * ln * f]) : [[o.x, o.z]];
          if (W.some(([a, b, Wd]) => Wd.o !== 'open' && Wd.o !== 'gate' && pr.some(([x, z]) => dSeg(x, z, a, b) < (CK_RAD[o.t] || 0.3) + 0.1))) res.marks.push({ li, x: o.x, z: o.z, msg: nm + ' staat in een muur' });
          L.o.forEach((o2, oj) => { if (oj <= oi || CK_LEN[o.t] || CK_LEN[o2.t]) return; if (Math.hypot(o.x - o2.x, o.z - o2.z) < Math.max(0.5, ((CK_RAD[o.t] || 0.3) + (CK_RAD[o2.t] || 0.3)) * 0.7)) res.marks.push({ li, x: o.x, z: o.z, msg: nm + ' en ' + (MV2.objects[o2.t] || o2.t) + ' op elkaar' }); });
        });
        if (li > 0) for (const [a, b] of W) { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = -(b[1] - a[1]), nz = b[0] - a[0], l = Math.hypot(nx, nz) || 1; if (!hasF(li, mx + nx / l * 0.5, mz + nz / l * 0.5) && !hasF(li, mx - nx / l * 0.5, mz - nz / l * 0.5) && !hasF(li - 1, mx, mz) && !segsOf(m.lv[li - 1]).some(([A, B2]) => dSeg(mx, mz, A, B2) < 0.2)) res.marks.push({ li, x: mx, z: mz, msg: 'muur zweeft' }); }
      });
      return res;
    }
    E.checkModule = () => checkModule();
    E.walkTest = { floor: (x, z, f) => wFloor(x, z, f), blocked: (x, z, f) => wBlocked(x, z, f) };   // voor de tests: botsing tijdens rondlopen   // voor de tests
    function runCheck() {
      const r = checkModule(), lvName = li => li === 0 ? 'begane grond' : li + 'e verdieping'; E.check = r;
      const nBad = [...r.bad.values()].reduce((s2, S2) => s2 + S2.size, 0), where = [...new Set([...r.bad.keys(), ...r.marks.map(k => k.li)])].sort((a, b) => a - b);
      const rd = randenNu(), tel = s0 => rd.filter(x => x.soort === s0).length, randTekst = ' · randen: ' + [['pad', 'pad (groen)'], ['heel', 'hele zijde (blauw)'], ['deur', 'deur (oranje)'], ['anders', 'afwijkend (rood)']].filter(([k2]) => tel(k2)).map(([k2, t2]) => tel(k2) + ' ' + t2).join(', ');
      if (!nBad && !r.marks.length) say('Controle: alles in orde · overal te bereiken, trappen komen uit, voorwerpen staan goed' + (rd.length ? randTekst : ''), 5000);
      else say('Controle: ' + [nBad ? nBad + ' vloerdriehoek' + (nBad === 1 ? '' : 'en') + ' niet te bereiken' : '', r.marks.length ? r.marks.length + ' opmerking' + (r.marks.length === 1 ? '' : 'en') + ' (' + [...new Set(r.marks.map(k => k.msg))].slice(0, 3).join('; ') + ')' : '', rd.length ? randTekst.slice(3) : ''].filter(Boolean).join(' · ') + ' · op ' + where.map(lvName).join(', ') + ' · rood in de tekening', 6500);
      draw(); if (E.vm === '3d') dirty3();
    }
    // ---------- muisinvoer ----------
    // Bovenaanzicht: schaal en verschuiving. In 3D: een straal vanuit de camera, gesneden met het vlak van de verdieping
    // waar je bent; zo werkt al het gereedschap in beide weergaven hetzelfde.
    const lvY = () => E.lv * MV2.LV_H + 0.03;
    const v3a = new THREE.Vector3(), rc3 = new THREE.Raycaster(), pl3 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), nd3 = new THREE.Vector2();
    const toW = (sx, sz) => {
      if (E.vm !== '3d' || !cam) return [(sx - W / 2) / E.view.s + E.view.x, (sz - H / 2) / E.view.s + E.view.z];
      nd3.set(sx / W * 2 - 1, -(sz / H) * 2 + 1); rc3.setFromCamera(nd3, cam); pl3.constant = -lvY();
      const hit = rc3.ray.intersectPlane(pl3, v3a); return hit ? [hit.x, hit.z] : [1e5, 1e5];
    };
    const toS = (x, z, y) => {
      if (E.vm !== '3d' || !cam) return [W / 2 + (x - E.view.x) * E.view.s, H / 2 + (z - E.view.z) * E.view.s];
      v3a.set(x, y === undefined ? lvY() : y, z).project(cam); return [(v3a.x + 1) / 2 * W, (1 - v3a.y) / 2 * H];
    };
    E.toS = (x, z, y) => { const r = cv.getBoundingClientRect(), q = toS(x, z, y); return [r.left + q[0], r.top + q[1]]; };   // voor de tests: wereld → scherm
    const ptr = new Map();
    let spaceDown = false;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { E.shift = e.shiftKey;
      cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top, [x, z] = toW(sx, sy); E.hoverS = [sx, sy];
      if (E.vm === '3d' && (e.button === 1 || e.altKey || spaceDown || E.tool === 'hand' || (ptr.size > 1))) { E.pan = { kind: 'orbit', sx: e.clientX, sy: e.clientY, th: E.th, ph: E.ph }; return; }   // draaien
      if (E.vm === '3d' && e.shiftKey && E.tool !== 'erase') { E.pan = { kind: 'pan3', w: [x, z] }; cv.style.cursor = 'grabbing'; return; }   // schuiven over de verdieping (niet met de gum: Shift+klik is daar een hele reeks muren; schuiven kan met spatie of de middelste knop)
      if (e.button === 1 || spaceDown || E.tool === 'hand' || (E.tool === 'select' && e.shiftKey) || ptr.size > 1) { E.pan = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: E.view.x, vz: E.view.z }; cv.style.cursor = 'grabbing'; return; }
      const right = e.button === 2;
      if (E.tool === 'select') {
        if (right) { E.sel = selEmpty(); E.paste = false; renderCtx(); draw(); return; }
        if (E.paste && E.clip) { const v = vertexAt(x, z), pv = E.clip.pv; snap(); E.sel = clipInsert(clipShift(E.clip.c, v[0] - pv[0], v[1] - pv[1]).out); E.paste = false; changed(); renderCtx(); say(selSay('Geplakt'), 1200); return; }
        const add = e.ctrlKey || e.metaKey, Hh = selHit(x, z), S = sel();
        if (Hh && selCount(Hh)) { if (add) { selToggle(S, Hh); renderCtx(); draw(); say(selSay(), 900); return; } if (!selHas(S, Hh)) { E.sel = Hh; renderCtx(); say(selSay(), 900); }
          const S2 = sel(), free = S2.o.size === 1 && !S2.f.size && !S2.w.size && !S2.s.size && !S2.r.size;
          E.drag = { kind: 'selmove', a: vertexAt(x, z), aw: [x, z], di: 0, dj: 0, free, fx: 0, fz: 0 }; draw(); return; }
        E.drag = { kind: 'marq', s0: [sx, sy], s1: [sx, sy], add }; draw(); return;
      }
      if (E.tool === 'floor') { snap(); paintFloor(x, z, right); E.drag = { kind: 'floor', erase: right }; changed(); return; }
      if (E.tool === 'pad') { if (right) return; const a = padVang(x, z); E.drag = { kind: 'pad', a, b: a }; draw(); return; }
      if (E.tool === 'fill') { snap(); const dak = E.fwat === 'dak', n = dak ? dakFrom(x, z, right) : fillFrom(x, z, right); changed(); say(n ? (dak ? (right ? 'Dak weggehaald: ' : 'Dak op de ' + (E.lv + 1) + 'e verdieping (▲ om het van boven te zien): ') : '') + n + ' driehoeken' : 'Niets gevuld', dak ? 2200 : 900); return; }
      if (E.tool === 'solid') {
        snap();
        if (E.vmode === 'ruimte') { const n = solidFill(x, z, right); if (!n) E.undo.pop(); changed(); say(n ? (right ? 'Hol gemaakt: ' : 'Massief: ') + n + ' driehoeken' : (right ? 'Hier is niets massief' : 'Niets te vullen'), 1200); return; }
        paintSolid(x, z, right); E.drag = { kind: 'solid', erase: right }; changed(); return;
      }
      if (E.tool === 'room') { snap(); const n = roomAt(x, z); changed(); say(n ? n + ' muurdelen' : 'Klik binnen het gebied', 900); return; }
      if (E.tool === 'wall') { if (right) { const w = nearestWall(x, z); if (w) { snap(); delete lvl().w[w.id]; changed(); } return; } E.drag = { kind: 'wall', a: vertexAt(x, z), d: 0, n: 0 }; draw(); return; }
      if (['door', 'window', 'luik', 'gate', 'open', 'close'].includes(E.tool)) { const before = JSON.stringify(E.m); if (setOpening(x, z, E.tool === 'close' ? '' : E.tool)) { E.undo.push(before); E.redo = []; E.dirty = true; changed(); } return; }
      if (E.tool === 'ramp' && (E.rmode || 'lijnen') === 'lijnen') { if (right) { if (E.rLaag) { hellingAf(); return; } const si = stairAt(x, z); if (si >= 0) { snap(); lvl().s.splice(si, 1); changed(); } return; } const v = vertexAt(x, z); E.drag = { kind: 'rlijn', a: v, b: v }; draw(); return; }
      if (E.tool === 'stair' && E.tmode === 'pad') { if (right) { const si = stairAt(x, z); if (si >= 0) { snap(); lvl().s.splice(si, 1); changed(); } return; } const a = padVang(x, z); E.drag = { kind: 'trappad', a, b: a }; draw(); return; }
      if (E.tool === 'stair' || E.tool === 'ramp' || E.tool === 'ustair') { if (right) { const si = stairAt(x, z); if (si >= 0) { snap(); lvl().s.splice(si, 1); changed(); } return; } if (E.tool === 'stair') { const H0 = trapHover(x, z); E.drag = { kind: 'stair', a: H0.S.a, d: H0.S.d, n: 0, rij: H0.R, sg: H0.sg }; } else { const H0 = hoverStair(x, z); E.drag = { kind: 'stair', a: H0.a, d: H0.d, n: 0 }; } draw(); return; }
      if (E.tool === 'spiral') { if (right) { const si = stairAt(x, z); if (si >= 0) { snap(); lvl().s.splice(si, 1); changed(); } return; } { const H0 = hoverStair(x, z); E.drag = { kind: 'spiral', a: H0.a, d: H0.d, n: 1 }; } draw(); return; }
      if (E.tool === 'hexramp') { const L = lvl(); if (right) { const si = stairAt(x, z); if (si >= 0) { snap(); L.s.splice(si, 1); changed(); } return; } if (!inArea(x, z)) return; const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r); let side = 0, bd = -1e9; FRAMES.forEach((f, k) => { const d = (x - c[0]) * f.nx + (z - c[1]) * f.nz; if (d > bd) { bd = d; side = k; } }); snap(); const old = L.s.findIndex(S => S.k === 'hexramp' && S.q === q && S.r === r); if (old >= 0) L.s.splice(old, 1); L.s.push({ a: [0, 0], d: 0, n: 1, w: 9, k: 'hexramp', q, r, side }); changed(); say('Schans: instap aan zijde ' + (side + 1), 1000); return; }
      if (E.tool === 'roof') { if (!inArea(x, z)) return; const [q, r] = cellAt(x, z), k = q + ',' + r, L = lvl(), kind = roofKindAt(x, z); snap(); if (right || L.r[k] === kind) delete L.r[k]; else L.r[k] = kind; changed(); say(L.r[k] ? ROOF_NAME[E.rkind || 'hip'] + (mv2RoofFit(E.m, E.lv, q, r) < R ? ' · volgt de muren' : '') : 'Dak weg', 900); return; }
      if (E.tool === 'object') { const L = lvl(), oi = objectAt(x, z, 0.8);
        if (right) { if (oi >= 0) { snap(); L.o.splice(oi, 1); changed(); } return; }
        if (oi >= 0) { snap(); E.drag = { kind: 'obj', oi, x: L.o[oi].x, z: L.o[oi].z, rot: L.o[oi].rot || 0, moved: false, back: e.shiftKey }; return; }   // bestaand voorwerp: klik draait 30°, slepen richt het
        if (!inArea(x, z)) return;
        E.ctrl = e.ctrlKey || e.metaKey; { const Q = objPose(E.obj, x, z); E.drag = { kind: 'obj', oi: -1, x: Q.x, z: Q.z, rot: Q.rot, wall: Q.wall, moved: false }; } draw(); return; }
      if (E.tool === 'erase') { snap(); const what = eraseAt(x, z); E.drag = { kind: 'erase' }; changed(); if (what) say(what + ' weggehaald', 700); return; }
    });
    const shiftZet = v => { if (E.shift === v) return; E.shift = v; if (E.tool === 'erase') draw(); };
    document.addEventListener('keydown', e => { if (e.key === 'Shift') shiftZet(true); }); document.addEventListener('keyup', e => { if (e.key === 'Shift') shiftZet(false); }); window.addEventListener('blur', () => shiftZet(false));
    cv.addEventListener('pointermove', e => { E.shift = e.shiftKey;
      E.ctrl = e.ctrlKey || e.metaKey;
      const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top, [x, z] = toW(sx, sy);
      if (ptr.has(e.pointerId)) ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (E.pan) {
        if (E.pan.kind === 'orbit') { E.th = E.pan.th - (e.clientX - E.pan.sx) * 0.008; E.ph = Math.max(0.15, Math.min(1.45, E.pan.ph + (e.clientY - E.pan.sy) * 0.006)); dirty3(); return; }
        if (E.pan.kind === 'pan3') { E.view.x += E.pan.w[0] - x; E.view.z += E.pan.w[1] - z; dirty3(); return; }
        if (ptr.size > 1) {   // knijpen: zoomen
          const pts = [...ptr.values()]; if (!E.pan.pd) E.pan.pd = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y); const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y); if (E.pan.pd) { E.view.s = Math.max(3, Math.min(80, E.view.s * d / E.pan.pd)); E.pan.pd = d; } draw(); return;
        }
        E.view.x = E.pan.vx - (e.clientX - E.pan.sx) / E.view.s; E.view.z = E.pan.vz - (e.clientY - E.pan.sy) / E.view.s; draw(); return;
      }
      E.hover = [x, z]; E.hoverS = [sx, sy]; $('readout').textContent = `x ${x.toFixed(1)}  z ${z.toFixed(1)} m · ${E.lv === 0 ? 'begane grond' : E.lv + 'e verdieping'}`;
      if (E.drag) {
        if (E.drag.kind === 'floor') { if (paintFloor(x, z, E.drag.erase)) dirty3(); }
        if (E.drag.kind === 'solid') { if (paintSolid(x, z, E.drag.erase)) dirty3(); }
        else if (E.drag.kind === 'spiral') { const pa = P(...E.drag.a); if (Math.hypot(x - pa[0], z - pa[1]) > ts() * 0.35) E.drag.d = sectorDir(E.drag.a, x, z, E.wsd || 1); say('Wenteltrap · 12 treden van 25 cm · ' + ((E.wsd || 1) > 0 ? 'linksom' : 'rechtsom') + ' omhoog · instap aan de kant van de muis', 1500); }
        else if (E.drag.kind === 'wall' || E.drag.kind === 'stair') { if (E.drag.rij) trapSleep(E.drag, x, z); else { const ds = dirSteps(E.drag.a, x, z, E.drag.kind === 'wall'), near = Math.hypot(x - P(...E.drag.a)[0], z - P(...E.drag.a)[1]) < ts() * 0.5; if (!near || E.drag.kind === 'wall') E.drag.d = ds.d; E.drag.n = near ? 0 : Math.max(E.drag.kind === 'stair' ? 1 : 0, ds.n); }
          if (E.drag.kind === 'stair' && E.drag.n > 0 && E.tool !== 'ramp') {   // meting tijdens het slepen: lengte, treden en of de helling goed is
            const n = E.drag.n, len = n * ts(), u = E.tool === 'ustair', N = u ? 8 : 16, run = len / N, f = s => s.toFixed(2).replace('.', ',');
            const up = E.m.lv[E.lv + 1] && Object.keys(E.m.lv[E.lv + 1].f).length;
            say(`${n} ${n === 1 ? 'zijde' : 'zijden'} · ${f(len)} m · ${u ? '2 × 8' : '16'} treden van ${Math.round(run * 100)} cm · ${run < 0.25 ? 'te steil' : run > 0.5 ? 'erg flauw' : 'goede trap'}${up ? ' · rood: gat in de vloer erboven' : ' · nog geen vloer erboven'}`, 1500);
          } }
        else if (E.drag.kind === 'erase') { if (eraseAt(x, z, true)) dirty3(); }
        else if (E.drag.kind === 'trappad') { E.drag.b = padVang(x, z); const l = Math.hypot(E.drag.b[0] - E.drag.a[0], E.drag.b[1] - E.drag.a[1]), N = 16, run = l / N; say('Trap · ' + l.toFixed(2).replace('.', ',') + ' m · 16 treden van ' + Math.round(run * 100) + ' cm · ' + (run < 0.25 ? 'te steil' : run > 0.5 ? 'erg flauw' : 'goede trap'), 1200); }
        else if (E.drag.kind === 'pad') { E.drag.b = padVang(x, z); const l = Math.hypot(E.drag.b[0] - E.drag.a[0], E.drag.b[1] - E.drag.a[1]); say('Pad · ' + l.toFixed(2).replace('.', ',') + ' m lang · ' + String(E.pw || 4.5).replace('.', ',') + ' m breed', 1200); }
        else if (E.drag.kind === 'rlijn') { E.drag.b = vertexAt(x, z); const l = Math.hypot(P(...E.drag.b)[0] - P(...E.drag.a)[0], P(...E.drag.b)[1] - P(...E.drag.a)[1]); say((E.rLaag ? 'Bovenrand' : 'Onderrand') + ' · ' + l.toFixed(2).replace('.', ',') + ' m breed', 1200); }
        else if (E.drag.kind === 'selmove') { if (E.drag.free) { E.drag.fx = x - E.drag.aw[0]; E.drag.fz = z - E.drag.aw[1]; } else { const v = vertexAt(x, z); E.drag.di = v[0] - E.drag.a[0]; E.drag.dj = v[1] - E.drag.a[1]; } }
        else if (E.drag.kind === 'marq') E.drag.s1 = [sx, sy];
        else if (E.drag.kind === 'obj') { const D = E.drag; if (Math.hypot(x - D.x, z - D.z) > 0.6) { const free = e.ctrlKey || e.metaKey, r2 = aimRot(D.x, D.z, x, z, free); D.moved = true; if (r2 !== D.rot) { D.rot = r2; if (D.oi >= 0) { lvl().o[D.oi].rot = r2; rebuild3(); } } say('Draaiing ' + degOf(D.rot) + '°' + (free ? ' · vrij' : ' · per 30°, Ctrl: vrij'), 1200); } }
      }
      draw();
    });
    const end = e => {
      ptr.delete(e.pointerId);
      if (E.pan) { if (!ptr.size) { E.pan = null; cv.style.cursor = E.tool === 'hand' || E.tool === 'select' ? 'grab' : 'crosshair'; } return; }
      const D = E.drag; E.drag = null; if (!D) return;
      if (D.kind === 'wall' && D.n > 0) { snap(); const n = addWalls(D.a, D.d, D.n); if (n) say(n + (n === 1 ? ' muurdeel' : ' muurdelen'), 800); changed(); }
      else if (D.kind === 'stair' && D.n > 0) { snap(); lvl().s.push(newStair(D)); changed(); }
      else if (D.kind === 'stair') { snap(); lvl().s.push(newStair(Object.assign({}, D, { n: D.rij ? trapN() : 3 }))); changed(); say(E.tool === 'ramp' ? 'Helling geplaatst' : 'Trap geplaatst · sleep voor een andere lengte of richting', 1200); }
      else if (D.kind === 'spiral') { snap(); lvl().s.push(newSpiral(D)); changed(); say('Wenteltrap geplaatst', 900); }
      else if (D.kind === 'rlijn') hellingLijn(D);
      else if (D.kind === 'trappad') { if (E.lv >= MV2.MAX_LV - 1) { say('Op de bovenste verdieping kan geen trap omhoog', 1600); draw(); } else { snap(); const S = mv2TrapLangs(E.m, E.lv, D.a, D.b, E.pw || 4.5); if (!S) { E.undo.pop(); say('Sleep minstens één rasterstap', 1000); draw(); } else { changed(); say('Trap geplaatst · ' + (S.n * ts()).toFixed(2).replace('.', ',') + ' m', 1200); } } }
      else if (D.kind === 'pad') { if (Math.hypot(D.b[0] - D.a[0], D.b[1] - D.a[1]) < 0.5) { say('Sleep van punt naar punt', 1000); draw(); } else { snap(); const n = mv2PadLeggen(E.m, E.lv, [D.a, D.b], E.pw || 4.5, E.pmat || 'hexsteen'); if (!n) E.undo.pop(); changed(); say(n ? 'Pad gelegd · ' + n + ' driehoeken' : 'Hier lag het pad al', 1200); } }
      else if (D.kind === 'selmove') { if (D.free) { if (D.fx || D.fz) selMoveFree(D.fx, D.fz); else draw(); } else if (D.di || D.dj) selMove(D.di, D.dj); else draw(); }
      else if (D.kind === 'marq') { if (Math.hypot(D.s1[0] - D.s0[0], D.s1[1] - D.s0[1]) < 5) { if (!D.add) E.sel = selEmpty(); } else { const R2 = selRect(D.s0, D.s1); if (D.add) { const S = sel(); for (const kk of ['f', 'w', 's', 'o', 'r']) for (const v of R2[kk]) S[kk].add(v); } else E.sel = R2; } renderCtx(); draw(); if (selCount(sel())) say(selSay(), 1200); }
      else if (D.kind === 'obj') { const L = lvl();
        if (D.oi >= 0) { const o = L.o[D.oi]; if (!D.moved) o.rot = normRot((o.rot || 0) + (D.back ? -ROT_STEP : ROT_STEP)); E.orot = o.rot; }
        else { snap(); if (D.moved) E.orot = D.rot; L.o.push({ t: E.obj, x: D.x, z: D.z, rot: D.moved || D.wall ? D.rot : (E.orot || 0) }); }
        say('Draaiing ' + degOf(E.orot || 0) + '°', 900); changed(); renderCtx(); }
      else draw();
    };
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !E.drag) { E.hover = null; draw(); } });   // muis van het tekenvlak af: geen voorbeeld meer
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => { e.preventDefault(); if (E.tool === 'object' && (e.shiftKey || e.altKey)) { const dv = e.deltaY || e.deltaX; if (dv) rotStep(dv > 0 ? 1 : -1); return; } const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top; if (E.vm === '3d') { E.view.s = Math.max(3, Math.min(80, E.view.s * (e.deltaY < 0 ? 1.12 : 0.9))); dirty3(); return; } const [wx, wz] = toW(sx, sy); E.view.s = Math.max(3, Math.min(80, E.view.s * (e.deltaY < 0 ? 1.12 : 0.9))); const [nx, nz] = toW(sx, sy); E.view.x += wx - nx; E.view.z += wz - nz; draw(); }, { passive: false });
    function rotStep(sg) {   // Q/E, Shift+scroll of de knoppen: het voorwerp onder de muis, anders het volgende dat je neerzet
      const hv = E.hover, oi = hv && E.tool === 'object' ? objectAt(hv[0], hv[1], 0.8) : -1;
      if (oi >= 0) { snap(); const o = lvl().o[oi]; o.rot = normRot((o.rot || 0) + sg * ROT_STEP); E.orot = o.rot; changed(); } else { E.orot = normRot((E.orot || 0) + sg * ROT_STEP); draw(); }
      renderCtx(); say('Draaiing ' + degOf(E.orot) + '°', 800);
    }
    function zoom(f) { E.view.s = Math.max(3, Math.min(80, E.view.s * f)); if (E.vm === '3d') dirty3(); draw(); }
    function fit() { if (!E.m) return; const ext = R * (1 + 2 * (E.m.k || 0)) * 1.1; E.view.x = 0; E.view.z = 0; E.view.s = Math.min(W, H) / (2 * ext); if (E.vm === '3d') dirty3(); draw(); }
    document.addEventListener('keydown', e => {
      if (app.hidden) return; if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') { spaceDown = true; e.preventDefault(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
      if (e.key === 'PageUp') { e.preventDefault(); $('lvUp').click(); return; } if (e.key === 'PageDown') { e.preventDefault(); $('lvDn').click(); return; }
      { const ctl = e.ctrlKey || e.metaKey, kl = e.key.toLowerCase();
        if (ctl && kl === 'c') { e.preventDefault(); selCopy(false); return; }
        if (!ctl && e.shiftKey && kl === 'c') { e.preventDefault(); runCheck(); return; }
        if (ctl && kl === 'x') { e.preventDefault(); selCopy(true); return; }
        if (ctl && kl === 'v') { e.preventDefault(); selPaste(e.shiftKey); return; }
        if (ctl && kl === 'a') { e.preventDefault(); setTool('select'); selAll(); return; }
        if (ctl && kl === 'd') { e.preventDefault(); selCopy(false); selPaste(false); return; }
        if (E.tool === 'select' && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); selDelete(); return; }
        if (E.tool === 'select' && !ctl && (kl === 'q' || kl === 'e')) { selRotate(kl === 'q' ? -1 : 1); return; }
        if (E.tool === 'select' && !ctl && kl === 'm') { selMirror(e.shiftKey ? 'z' : 'x'); return; } }
      if (e.key === 'Escape') { if (E.rLaag) hellingAf(); if (E.paste) E.paste = false; else if (E.tool === 'select') { E.sel = selEmpty(); renderCtx(); } E.drag = null; draw(); return; }
      if (e.key === '2') setView('2d'); if (e.key === '3') setView('3d'); if (e.key === '4') { E.walk ? walkStop() : walkStart(); return; } if (e.key === 'n' || e.key === 'N') { nextBrush(); return; }
      if (E.tool === 'object' && (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E')) { rotStep(e.key.toLowerCase() === 'q' ? -1 : 1); return; }
      const t = TOOLS.find(x => x[2].toLowerCase() === e.key.toLowerCase()); if (t) setTool(t[0]);
    });
    document.addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
    // ---------- tekenen (bovenaanzicht) ----------
    function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);   // de echte maat: getBoundingClientRect telt de inzoom-animatie bij het openen mee, dan bleef het canvas te groot en wees de muis ernaast
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (rnd) { rnd.setSize(W, H, false); cv3.width = W * dpr; cv3.height = H * dpr; rnd.setPixelRatio(dpr); dirty3(); } draw(); }
    window.addEventListener('resize', () => { if (!app.hidden) resize(); });
    // ook als alleen het tekenvlak van maat verandert (zijpaneel breder of smaller, lettertype geladen): anders blijft het canvas
    // op de oude maat, wordt de tekening in elkaar gedrukt en wijst de muis een andere plek aan dan je ziet
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (app.hidden) return; if (stage.clientWidth !== W || stage.clientHeight !== H) resize(); }).observe(stage);
    const css = n => getComputedStyle(app).getPropertyValue(n).trim();
    function draw() { if (drawReq) return; drawReq = true; requestAnimationFrame(() => { drawReq = false; if (!app.hidden) paint(); }); }
    function hexPath(cx, cz, rad) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (30 + 60 * i) * Math.PI / 180, [sx, sz] = toS(cx + rad * Math.cos(a), cz + rad * Math.sin(a)); i ? ctx.lineTo(sx, sz) : ctx.moveTo(sx, sz); } ctx.closePath(); }
    function paint() {
      if (E.walk) { ctx.clearRect(0, 0, W, H); return; }
      const m = E.m; if (!m) return; const L = lvl(), k = m.k || 0, t = ts(), s = E.view.s;
      const in3 = E.vm === '3d';
      if (in3) { camSync(); ctx.clearRect(0, 0, W, H); } else { ctx.fillStyle = css('--paper'); ctx.fillRect(0, 0, W, H); }
      // gebied (in 3D alleen de rand, op de hoogte van de verdieping)
      ctx.fillStyle = css('--area'); ctx.strokeStyle = in3 ? 'rgba(242,178,51,0.65)' : css('--grid2'); ctx.lineWidth = 1.5;
      for (let q = -k; q <= k; q++) for (let r = -k; r <= k; r++) if (mv2HexDist(q, r) <= k) { const c = mv2CellXZ(q, r); hexPath(c[0], c[1], R); if (!in3) ctx.fill(); ctx.stroke(); }
      // raster: elke rib binnen of op de rand van het gebied (ook als het beginpunt erbuiten valt)
      if (s * t > 6) {
        ctx.strokeStyle = in3 ? 'rgba(20,24,16,0.45)' : css('--grid'); ctx.lineWidth = in3 ? 1.1 : 0.7; ctx.beginPath();   // in 3D donker: zichtbaar op lichte en donkere vloeren
        const ext = R * (1 + 2 * k) + t, iM = Math.ceil(ext / (t * SQ3 / 2)) + 1, jM = Math.ceil(ext / t) + iM;
        const kk = tk(), grof = (i, j, D) => kk === 1 || (D[1] === 0 ? j % kk === 0 : D[0] === 0 ? i % kk === 0 : (i + j) % kk === 0), fijn = [];   // tekenraster: de grove lijnen gewoon, de fijne vaag
        for (let i = -iM; i <= iM; i++) for (let j = -jM; j <= jM; j++) { const a = P(i, j); for (const D of MV2.DIR3) { const b = P(i + D[0], j + D[1]); if (!mv2NearArea(E.m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue; const A = toS(a[0], a[1]), B = toS(b[0], b[1]); if (!grof(i, j, D)) { fijn.push(A, B); continue; } ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); } }
        ctx.stroke();
        if (fijn.length) { ctx.save(); ctx.globalAlpha = 0.25; ctx.lineWidth = 0.5; ctx.beginPath(); for (let n = 0; n < fijn.length; n += 2) { ctx.moveTo(fijn[n][0], fijn[n][1]); ctx.lineTo(fijn[n + 1][0], fijn[n + 1][1]); } ctx.stroke(); ctx.restore(); }
      }
      const tri = (id, fill, knip) => { const [i, j, tt] = id.split(',').map(Number); let v = mv2TriVerts(i, j, tt, t); if (knip) { for (const h of (Array.isArray(knip[0]) ? knip : [knip])) v = v.length >= 3 ? mv2ClipKeep(v, h) : v; if (v.length < 3) return; } ctx.beginPath(); v.forEach((p, n) => { const S = toS(p[0], p[1]); n ? ctx.lineTo(S[0], S[1]) : ctx.moveTo(S[0], S[1]); }); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
      const wallLine = (id, Wd, ghost) => {
        const [i, j, d] = id.split(',').map(Number), [a, b] = segOf(i, j, d), A = toS(a[0], a[1]), B = toS(b[0], b[1]), o = Wd.o || '';
        ctx.lineCap = 'butt'; ctx.strokeStyle = ghost ? 'rgba(233,236,223,0.25)' : (COL[Wd.m] || '#888'); ctx.lineWidth = ghost ? 2 : Math.max(3, (Wd.m === 'hedge' ? 0.6 : Wd.m === 'fence' ? 0.12 : 0.25) * s);
        if (Wd.h && !ghost) { ctx.lineWidth = Math.max(2, 0.18 * s); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.strokeStyle = 'rgba(20,24,16,0.7)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.setLineDash([]); return; }   // lage muur: smaller, met een stippellijn
        if (!o || ghost) { ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); if (!ghost && Wd.m === 'glass') { ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); } return; }
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ow = o === 'door' ? Math.min(1.2, len - 0.6) : o === 'window' ? Math.max(0.6, len - 0.8) : o === 'luik' ? Math.min(0.75, len - 0.4) : o === 'gate' ? Math.max(1.5, len - 0.5) : len - 0.3, f0 = (len - ow) / 2 / len, f1 = 1 - f0;
        const lp = (f) => toS(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), P0 = lp(f0), P1 = lp(f1);
        if (o === 'window' || o === 'luik') { ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.lineWidth = Math.max(2, 0.12 * s); ctx.strokeStyle = o === 'luik' ? '#7fc28f' : '#bfe3f7'; ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P1[0], P1[1]); ctx.stroke(); return; }   // raam: muur loopt door, met een lichte band
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(P0[0], P0[1]); ctx.moveTo(P1[0], P1[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
        if (o === 'door') { ctx.lineWidth = 1.5; ctx.strokeStyle = '#f2b233'; const ang = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]), rr = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]); ctx.beginPath(); ctx.arc(P0[0], P0[1], rr, ang, ang + Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P0[0] + Math.cos(ang + Math.PI / 2) * rr, P0[1] + Math.sin(ang + Math.PI / 2) * rr); ctx.stroke(); }
        else if (o === 'gate') { ctx.lineWidth = 2; ctx.strokeStyle = '#f2b233'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P1[0], P1[1]); ctx.stroke(); ctx.setLineDash([]); }
        else { ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(233,236,223,0.5)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P1[0], P1[1]); ctx.stroke(); ctx.setLineDash([]); }
      };
      // voorwerp: omtrek (langwerpig: rechthoek langs de lengte; rond: cirkel) en een pijltje naar de voorkant
      const objShape = (o, fill, stroke, y) => {
        const Lf = OBJ_FOOT[o.t], rot = o.rot || 0, ux = Math.cos(rot), uz = Math.sin(rot), fx = -uz, fz = ux; ctx.beginPath();
        if (Lf) [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], n) => { const S5 = toS(o.x + ux * a * Lf[0] / 2 + fx * b * Lf[1] / 2, o.z + uz * a * Lf[0] / 2 + fz * b * Lf[1] / 2, y); n ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); });
        else { const r = OBJ_R[o.t] || 0.5; for (let k2 = 0; k2 <= 24; k2++) { const a = k2 / 24 * Math.PI * 2, S5 = toS(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r, y); k2 ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); } }
        ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
        const reach = Math.max(1.1, (Lf ? Lf[1] / 2 : OBJ_R[o.t] || 0.5) + 0.6), A = toS(o.x, o.z, y), B = toS(o.x + fx * reach, o.z + fz * reach, y), an = Math.atan2(B[1] - A[1], B[0] - A[0]);
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - 8 * Math.cos(an - 0.5), B[1] - 8 * Math.sin(an - 0.5)); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - 8 * Math.cos(an + 0.5), B[1] - 8 * Math.sin(an + 0.5)); ctx.stroke();
      };
      const stairDraw = (S, ghost) => {
        const g = stairGeom(S), pts = g.poly.map(p => toS(p[0], p[1]));
        ctx.beginPath(); pts.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
        ctx.fillStyle = ghost ? 'rgba(242,178,51,0.25)' : (S.k === 'ramp' || S.k === 'hexramp' || S.k === 'plaat' ? 'rgba(170,140,100,0.55)' : 'rgba(190,180,165,0.6)'); ctx.fill(); ctx.strokeStyle = ghost ? '#f2b233' : '#e9ecdf'; ctx.lineWidth = 1.2; ctx.stroke();
        if (S.k === 'spiral') {
          const c = g.a, a0 = Math.atan2(g.uz, g.ux), sd = g.sd; ctx.strokeStyle = ghost ? '#f2b233' : 'rgba(40,40,30,0.45)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let k2 = 0; k2 <= 12; k2++) { const an = a0 + sd * k2 * Math.PI / 6, p0 = toS(c[0] + Math.cos(an) * 0.37, c[1] + Math.sin(an) * 0.37), p1 = toS(c[0] + Math.cos(an) * 1.9, c[1] + Math.sin(an) * 1.9); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
          ctx.stroke(); ctx.strokeStyle = '#f2b233'; ctx.lineWidth = 2; ctx.beginPath();
          for (let k2 = 0; k2 <= 22; k2++) { const an = a0 + sd * (0.2 + k2 / 22 * 5.4), p = toS(c[0] + Math.cos(an) * 1.25, c[1] + Math.sin(an) * 1.25); k2 ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke();
          { const an = a0 + sd * 5.6, tip = toS(c[0] + Math.cos(an) * 1.25, c[1] + Math.sin(an) * 1.25), bk = toS(c[0] + Math.cos(an - sd * 0.35) * 1.25, c[1] + Math.sin(an - sd * 0.35) * 1.25), ang = Math.atan2(tip[1] - bk[1], tip[0] - bk[0]); ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0] - 8 * Math.cos(ang - 0.5), tip[1] - 8 * Math.sin(ang - 0.5)); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0] - 8 * Math.cos(ang + 0.5), tip[1] - 8 * Math.sin(ang + 0.5)); ctx.stroke(); }
          return;
        }
        if (S.k === 'u') {   // twee steken met treden en pijlen: heen en, ernaast, terug
          const N = Math.max(2, Math.round(g.len / 0.28)); ctx.beginPath(); for (const c of [0, g.sd * g.w]) for (let n = 1; n <= N; n++) { const a = toS(...g.at(n * g.len / N, c - g.w / 2)), b = toS(...g.at(n * g.len / N, c + g.w / 2)); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.strokeStyle = 'rgba(40,40,30,0.5)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.strokeStyle = '#f2b233'; ctx.lineWidth = 2; ctx.beginPath(); const p0 = toS(...g.at(g.len * 0.1, 0)), p1 = toS(...g.at(g.len + g.w / 2, 0)), p2 = toS(...g.at(g.len + g.w / 2, g.sd * g.w)), p3 = toS(...g.at(g.len * 0.1, g.sd * g.w)); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.stroke(); return;
        }
        if (S.k === 'hexramp') { ctx.strokeStyle = 'rgba(40,40,30,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let n = 1; n < 7; n++) { const a = toS(...g.at(n * g.len / 7, -4.5)), b = toS(...g.at(n * g.len / 7, 4.5)); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke(); }
        if (S.k !== 'ramp' && S.k !== 'hexramp' && S.k !== 'plaat') { const N = Math.max(2, Math.round(g.len / 0.28)); ctx.beginPath(); for (let n = 1; n < N; n++) { const a = toS(...g.at(n * g.len / N, -g.w / 2)), b = toS(...g.at(n * g.len / N, g.w / 2)); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.strokeStyle = 'rgba(40,40,30,0.5)'; ctx.lineWidth = 1; ctx.stroke(); }
        const a0 = toS(...g.at(g.len * 0.15, 0)), a1 = toS(...g.at(g.len * 0.9, 0)); ctx.strokeStyle = '#f2b233'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
        const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]); ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a1[0] - 8 * Math.cos(ang - 0.5), a1[1] - 8 * Math.sin(ang - 0.5)); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a1[0] - 8 * Math.cos(ang + 0.5), a1[1] - 8 * Math.sin(ang + 0.5)); ctx.stroke();
      };
      if (in3) { ghostWant = null; paintHover(); objGhost(ghostWant); heightMeter(); return; }   // in 3D toont het model zelf vloeren, muren en trappen
      // verdieping eronder: vaag
      if (E.lv > 0) { const U = m.lv[E.lv - 1]; ctx.globalAlpha = 0.35; for (const id in U.f) tri(id, COL[U.f[id]] || '#888'); ctx.globalAlpha = 1; for (const id in U.w) wallLine(id, U.w[id], true); }
      // huidige verdieping
      for (const id in L.f) { const kn = L.fk && L.fk[id]; tri(id, COL[L.f[id]] || '#888', kn); if (kn && ((L.f2 && L.f2[id]) || (L.fx && L.fx[id]))) for (const pl of mv2KnipRest(L, id, mv2TriVerts(...id.split(',').map(Number), t))) { ctx.beginPath(); pl.forEach((p, n) => { const S5 = toS(p[0], p[1]); n ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); }); ctx.closePath(); ctx.fillStyle = COL[pl.mat] || '#888'; ctx.fill(); } }   // afgeknipt: het deel binnen de knip, en de overkant in het tweede materiaal
      for (const id in L.v || {}) { const kn = L.vk && L.vk[id]; tri(id, COL[L.v[id]] || '#999', kn); tri(id, 'rgba(0,0,0,0.3)', kn); }   // afgeknipt: alleen het deel tot aan de wand   // massief: muurkleur, donkerder
      for (const id in L.r) { const [q, r] = id.split(',').map(Number); roofDraw(q, r, L.r[id], false); }
      for (const S of L.s) stairDraw(S, false);
      for (const id in L.w) wallLine(id, L.w[id], false);
      for (const o of L.o) { ctx.lineWidth = 1.2; objShape(o, 'rgba(23,27,20,0.25)', '#9aa38c'); const S2 = toS(o.x, o.z); ctx.fillStyle = 'rgba(23,27,20,0.7)'; ctx.beginPath(); ctx.arc(S2[0], S2[1], Math.max(8, 0.5 * s), 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#9aa38c'; ctx.lineWidth = 1; ctx.stroke(); ctx.font = `${Math.max(11, Math.min(26, 0.8 * s))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(OBJ_GLYPH[o.t] || '•', S2[0], S2[1] + 1); }
      // randcodes op de begane grond
      if (E.lv === 0) { const codes = modV2Codes(m); for (const kk in codes) { const [q, r, sd] = kk.split(',').map(Number), c = mv2CellXZ(q, r), f = FRAMES[sd], mx = c[0] + f.nx * (INNER - 0.4), mz = c[1] + f.nz * (INNER - 0.4), A = toS(mx - f.tx * 2.2, mz - f.tz * 2.2), B = toS(mx + f.tx * 2.2, mz + f.tz * 2.2); ctx.strokeStyle = CODE_COL[codes[kk]] || 'rgba(0,0,0,0)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); } }
      ghostWant = null; paintHover(); objGhost(null); heightMeter();
      // schaalbalk
      ctx.fillStyle = css('--muted'); ctx.font = '11px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillRect(W - 12 - 10 * s, H - 16, 10 * s, 2); ctx.fillText('10 m', W - 12 - 10 * s, H - 20);
      // tijdens het slepen van een trap: welke vloervlakken de trap bedekt (oranje) en welk gat er in de vloer erboven komt (rood gestippeld)
      function stairPreviewCover(S1) {
        const g = stairGeom(S1), L = lvl(), U = E.m.lv[E.lv + 1], yUp = (E.lv + 1) * MV2.LV_H + 0.03;
        const triPath = (v, y) => { ctx.beginPath(); v.forEach((p, n) => { const S5 = toS(p[0], p[1], y); n ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); }); ctx.closePath(); };
        ctx.save(); let nCov = 0, nHole = 0;
        // de driehoeken die de trap bezet: vol = helemaal, lichter = deels (oranje omlijnd)
        for (const c of coverTris(g.poly)) { triPath(c.v); ctx.fillStyle = `rgba(242,178,51,${(0.1 + 0.4 * c.fr).toFixed(2)})`; ctx.fill(); ctx.strokeStyle = 'rgba(242,178,51,0.95)'; ctx.lineWidth = 1.4; ctx.stroke(); if (c.fr > 0.5) nCov++; }
        stairDraw(S1, true);
        if (U) { const h = mv2StairHole(S1, t); ctx.strokeStyle = '#ff5a4d'; ctx.fillStyle = 'rgba(255,90,77,0.22)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
          for (const id in U.f) { const [i, j, tt] = id.split(',').map(Number), v = mv2TriVerts(i, j, tt, t), hk = h(v); if (!hk) continue; nHole++; triPath(v, in3 ? yUp : undefined); ctx.stroke(); if (hk.rect) { let pl = v; for (const hh of hk.rect) pl = mv2ClipKeep(pl, hh); if (pl.length >= 3) { triPath(pl, in3 ? yUp : undefined); ctx.fill(); } continue; } const kp = hk.keep || hk.fill; if (kp) { const pl = mv2ClipKeep(v, [-kp[0], -kp[1], -kp[2]]); if (pl.length >= 3) { triPath(pl, in3 ? yUp : undefined); ctx.fill(); } } else ctx.fill(); }   // fill: het stuk voorbij de bovenste tree is bordes, geen gat
          ctx.setLineDash([]); }
        ctx.restore();
        E.coverInfo = { bedekt: nCov, gat: nHole, boven: !!U };
      }
      // plaatsingsvoorbeeld: in 3D het echte voorwerp half doorzichtig, in beide weergaven de omtrek en de voorkant
      function objPreview(o) {
        ghostWant = o; ctx.lineWidth = 2; objShape(o, 'rgba(242,178,51,0.22)', '#f2b233', in3 ? lvY() + 0.05 : undefined);
        if (!in3) { const S2 = toS(o.x, o.z); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.85; ctx.font = `${Math.max(12, Math.min(28, 0.9 * s))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(OBJ_GLYPH[o.t] || '•', S2[0], S2[1] + 1); ctx.globalAlpha = 1; }
      }
      // selectie: blauw; tijdens verplaatsen of plakken het nieuwe stuk oranje; de rechthoek gestippeld
      function clipPaint(c, col, fill, lw) {
        ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = fill; ctx.lineWidth = lw || 2; const yb = lvY();
        for (const [i, j, t] of [...c.f, ...(c.v || [])]) { const v = mv2TriVerts(i, j, t, ts()); ctx.beginPath(); v.forEach((p, n) => { const S5 = toS(p[0], p[1]); n ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); }); ctx.closePath(); ctx.fill(); }
        for (const [i, j, d] of c.w) { const [a, b] = segOf(i, j, d); if (in3) { const P4 = [[a, yb], [b, yb], [b, yb + MV2.LV_H], [a, yb + MV2.LV_H]].map(([p, y]) => toS(p[0], p[1], y)); ctx.beginPath(); P4.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); } else { const A = toS(a[0], a[1]), B = toS(b[0], b[1]); ctx.save(); ctx.lineWidth = Math.max(5, 0.32 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.restore(); } }
        for (const St of c.s) { const g = stairGeom(St), pts = g.poly.map(p => toS(p[0], p[1])); ctx.beginPath(); pts.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        for (const o of c.o) objShape(o, fill, col, in3 ? yb + 0.05 : undefined);
        for (const [q, r] of c.r) { const cc = mv2CellXZ(q, r); hexPath(cc[0], cc[1], R - 0.3); ctx.stroke(); }
        ctx.restore();
      }
      function selPaint() {
        const S = sel(), D = E.drag;
        if (selCount(S)) { const c = selClip(S);
          if (D && D.kind === 'selmove' && D.free) { clipPaint(c, 'rgba(79,176,255,0.55)', 'rgba(79,176,255,0.10)', 1.5); clipPaint(clipShiftObjFree(c, D.fx, D.fz), '#f2b233', 'rgba(242,178,51,0.32)', 2.5); }
          else if (D && D.kind === 'selmove' && (D.di || D.dj)) { clipPaint(c, 'rgba(79,176,255,0.55)', 'rgba(79,176,255,0.10)', 1.5); clipPaint(clipShift(c, D.di, D.dj).out, '#f2b233', 'rgba(242,178,51,0.32)', 2.5); }
          else clipPaint(c, '#4fb0ff', 'rgba(79,176,255,0.28)', 2.5); }
        if (E.paste && E.clip && E.hover) { const v = vertexAt(E.hover[0], E.hover[1]); clipPaint(clipShift(E.clip.c, v[0] - E.clip.pv[0], v[1] - E.clip.pv[1]).out, '#f2b233', 'rgba(242,178,51,0.32)', 2.5); }
        if (D && D.kind === 'marq') { ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#4fb0ff'; ctx.fillStyle = 'rgba(79,176,255,0.10)'; ctx.lineWidth = 1.5; const a = D.s0, b = D.s1, rx = Math.min(a[0], b[0]), ry = Math.min(a[1], b[1]), rw = Math.abs(b[0] - a[0]), rh = Math.abs(b[1] - a[1]); ctx.fillRect(rx, ry, rw, rh); ctx.strokeRect(rx, ry, rw, rh); ctx.restore(); }
      }
      // dak in het bovenaanzicht: zeshoek op de straal van het dak (volgt de muren), schilddak met graten, zadeldak met de nok
      function roofDraw(q, r, kind, ghost) {
        const c = mv2CellXZ(q, r), rr = mv2RoofFit(E.m, E.lv, q, r) + (mv2RoofFit(E.m, E.lv, q, r) < R ? 0.35 : -0.3), red = kind !== 'flat', V = k => toS(c[0] + rr * Math.cos((30 + 60 * k) * Math.PI / 180), c[1] + rr * Math.sin((30 + 60 * k) * Math.PI / 180));
        hexPath(c[0], c[1], rr); ctx.fillStyle = ghost ? 'rgba(242,178,51,0.18)' : red ? 'rgba(168,71,58,0.35)' : 'rgba(141,143,138,0.35)'; ctx.fill(); ctx.strokeStyle = ghost ? '#f2b233' : red ? '#a8473a' : '#8d8f8a'; ctx.lineWidth = 2; ctx.stroke();
        const g = /^gable(\d)$/.exec(kind || ''); ctx.beginPath(); ctx.lineWidth = g ? 2.5 : 1;
        if (g) { const a = +g[1] % 3, A = V(a), B = V(a + 3); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
        else if (kind === 'hip') { const C = toS(c[0], c[1]); for (let k = 0; k < 6; k++) { const S2 = V(k); ctx.moveTo(C[0], C[1]); ctx.lineTo(S2[0], S2[1]); } }
        else if (kind === 'spits' || kind === 'mansard' || kind === 'lantaarn') { const C = toS(c[0], c[1]), f = kind === 'mansard' ? 0.62 : kind === 'lantaarn' ? 0.26 : 0, Vi = k => toS(c[0] + rr * f * Math.cos((30 + 60 * k) * Math.PI / 180), c[1] + rr * f * Math.sin((30 + 60 * k) * Math.PI / 180));
          for (let k = 0; k < 6; k++) { const S2 = V(k), I2 = f ? Vi(k) : C; ctx.moveTo(I2[0], I2[1]); ctx.lineTo(S2[0], S2[1]); } if (f) { for (let k = 0; k <= 6; k++) { const I2 = Vi(k); k ? ctx.lineTo(I2[0], I2[1]) : ctx.moveTo(I2[0], I2[1]); } } if (kind === 'spits') ctx.lineWidth = 2; }
        else if (kind === 'koepel') { for (const f of [0.75, 0.45, 0.15]) { const R2 = Math.abs(toS(c[0] + rr * f, c[1])[0] - toS(c[0], c[1])[0]), C = toS(c[0], c[1]); ctx.moveTo(C[0] + R2, C[1]); ctx.arc(C[0], C[1], R2, 0, Math.PI * 2); } }
        else if (/^shed\d$/.test(kind || '')) { const sd = +kind.slice(4) % 6, A = toS(c[0] + rr * 0.6 * Math.cos(sd * Math.PI / 3), c[1] + rr * 0.6 * Math.sin(sd * Math.PI / 3)), B = toS(c[0] - rr * 0.6 * Math.cos(sd * Math.PI / 3), c[1] - rr * 0.6 * Math.sin(sd * Math.PI / 3)), an = Math.atan2(B[1] - A[1], B[0] - A[0]);   // pijl van laag naar hoog
          ctx.lineWidth = 2.5; ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - 10 * Math.cos(an - 0.5), B[1] - 10 * Math.sin(an - 0.5)); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - 10 * Math.cos(an + 0.5), B[1] - 10 * Math.sin(an + 0.5)); }
        ctx.stroke();
      }
      function checkPaint() {
        const r = E.check; if (!r) return; randenPaint(); const bad = r.bad.get(E.lv); ctx.save();
        if (bad) { ctx.fillStyle = 'rgba(255,72,56,0.42)'; ctx.strokeStyle = 'rgba(255,72,56,0.9)'; ctx.lineWidth = 1; for (const id of bad) { const v = mv2TriVerts(...id.split(',').map(Number), ts()); ctx.beginPath(); v.forEach((p, n) => { const S5 = toS(p[0], p[1]); n ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
        ctx.font = '600 12px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        for (const k of r.marks) { if (k.li !== E.lv) continue; const S5 = toS(k.x, k.z); ctx.fillStyle = '#ff4838'; ctx.beginPath(); ctx.arc(S5[0], S5[1], 7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); const tw = ctx.measureText(k.msg).width; ctx.fillStyle = 'rgba(23,27,20,0.88)'; ctx.fillRect(S5[0] + 11, S5[1] - 10, tw + 12, 20); ctx.fillStyle = '#ff8a7d'; ctx.fillText(k.msg, S5[0] + 17, S5[1]); }
        const other = [...new Set([...r.bad.keys(), ...r.marks.map(k => k.li)])].filter(li => li !== E.lv); if (other.length) { const txt = 'Ook rood op: ' + other.map(li => li === 0 ? 'BG' : li + 'e').join(', ') + ' (Page Up/Down)'; ctx.font = '600 12px system-ui, sans-serif'; const tw = ctx.measureText(txt).width; ctx.fillStyle = 'rgba(23,27,20,0.88)'; ctx.fillRect(W / 2 - tw / 2 - 8, 12, tw + 16, 24); ctx.fillStyle = '#ff8a7d'; ctx.textAlign = 'center'; ctx.fillText(txt, W / 2, 24); }
        ctx.restore();
      }
      // Randen (aansluiten, mv2Randen in 08c): langs elke buitenzijde van deze verdieping een strook net buiten het vak waar
      // je de module in of uit loopt. Groen = pad (4,5 m in het midden), blauw = hele zijde, oranje = deur, rood = afwijkend.
      function randenPaint() {
        const KL = { pad: '#3fcf6a', heel: '#4aa3ff', deur: '#ff9d2e', anders: '#ff4838' }, y = E.vm === '3d' ? E.lv * MV2.LV_H + 0.05 : undefined;
        ctx.save(); ctx.lineCap = 'butt';
        for (const x of randenNu()) { if (x.li !== E.lv) continue; const N = x.seg.length, ex = x.p1[0] - x.p0[0], ez = x.p1[1] - x.p0[1], l = Math.hypot(ex, ez), ox = ez / l, oz = -ex / l, cx = (x.p0[0] + x.p1[0]) / 2, cz = (x.p0[1] + x.p1[1]) / 2, mc = mv2CellXZ(x.q, x.r), sg = ((cx - mc[0]) * ox + (cz - mc[1]) * oz) > 0 ? 1 : -1;
          ctx.strokeStyle = KL[x.soort] || '#ff4838'; ctx.lineWidth = Math.max(4, 0.45 * E.view.s);
          for (let s2 = 0; s2 < N; s2++) { if (x.seg[s2] !== '1') continue; const t0 = (s2 + 0.08) / N, t1 = (s2 + 0.92) / N, o = 0.4 * sg, A = toS(x.p0[0] + ex * t0 + ox * o, x.p0[1] + ez * t0 + oz * o, y), B = toS(x.p0[0] + ex * t1 + ox * o, x.p0[1] + ez * t1 + oz * o, y); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); } }
        ctx.restore();
      }
      // Voorbeeld bij Vullen en Massief (ruimte): welke ruimte er gevuld wordt (licht ingekleurd) en waar die ophoudt: muren
      // groen, de rand van het gebied grijs, open (de vloer erboven houdt op: daar loopt de ruimte door) rood, met bij de muis
      // het aantal driehoeken en of de ruimte dicht is.
      function ruimteVoorbeeld(x, z) {
        const massief = E.tool === 'solid', id = triAt(x, z), sleutel = [id.join(','), E.lv, massief, E.undo.length, E.redo.length, JSON.stringify(E.m.lv[E.lv].w).length].join('|');
        if (!E._rz || E._rz.sleutel !== sleutel) E._rz = { sleutel, R: ruimteZoeken(x, z, massief) };
        const Rz = E._rz.R; if (!Rz) return;
        const lijn = (a, b) => { const A = toS(a[0], a[1]), B = toS(b[0], b[1]); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); };
        ctx.save(); ctx.fillStyle = massief ? 'rgba(242,178,51,0.28)' : 'rgba(120,200,255,0.25)';
        for (const [k, Pk] of Rz.kant) { const [i, j, tt] = k.split(',').map(Number); let v = mv2TriVerts(i, j, tt, ts()); if (!Rz.seen.has(k)) { const { knip } = knipVoor(k, Pk, Rz.pm); for (const h of knip) v = v.length >= 3 ? mv2ClipKeep(v, h) : v; if (v.length < 3) continue; }
          ctx.beginPath(); v.forEach((p, n) => { const S3 = toS(p[0], p[1]); n ? ctx.lineTo(S3[0], S3[1]) : ctx.moveTo(S3[0], S3[1]); }); ctx.closePath(); ctx.fill(); }
        const kleur = { muur: '#3fbf6a', rand: '#ff4d3d', open: '#ff9a2e' };   // groen dicht; rood: de rand van het vak zonder muur (open naar buiten); oranje: de vloer erboven houdt op
        for (const soort of ['muur', 'rand', 'open']) { ctx.strokeStyle = kleur[soort]; ctx.lineWidth = soort === 'muur' ? 3 : 4; ctx.setLineDash(soort === 'rand' ? [7, 5] : []); ctx.beginPath();
          for (const [wk, s2] of Rz.randen) if (s2 === soort) { const [i, j, d] = wk.split(',').map(Number); lijn(...segOf(i, j, d)); }
          if (soort === 'muur') for (const [a, b] of Rz.wanden) lijn(a, b);   // wanden die dwars door driehoeken lopen
          ctx.stroke(); }
        ctx.setLineDash([]);
        const n = Rz.seen.size, S0 = toS(x, z), naarBuiten = Rz.randen.some(r => r[1] === 'rand'), tekst = (massief ? 'Massief: ' : 'Vullen: ') + n + ' driehoeken · ' + (naarBuiten && Rz.open ? 'open aan de rand (rood) en waar de vloer erboven ophoudt (oranje)' : naarBuiten ? 'open aan de rand van het vak (rood)' : Rz.open ? 'open waar de vloer erboven ophoudt (oranje)' : 'dicht: helemaal tussen muren (groen)');
        ctx.font = '12px system-ui'; const wB = ctx.measureText(tekst).width + 12; ctx.fillStyle = 'rgba(20,24,16,0.85)'; ctx.fillRect(S0[0] + 14, S0[1] + 12, wB, 22); ctx.fillStyle = Rz.open || naarBuiten ? '#ffb4ab' : '#bdf0c9'; ctx.textBaseline = 'middle'; ctx.fillText(tekst, S0[0] + 20, S0[1] + 23);
        ctx.restore(); E.ruimteInfo = { n, open: Rz.open, onder: Rz.onder, muur: Rz.randen.filter(r => r[1] === 'muur').length + Rz.wanden.length, rand: Rz.randen.filter(r => r[1] === 'rand').length, openRanden: Rz.randen.filter(r => r[1] === 'open').length };
      }
      function paintHover() {
      checkPaint();
      if (E.tool === 'select') selPaint();
      // voorbeeld van wat je doet
      const hv = E.hover, D = E.drag;
      if (E.tool === 'ramp' && (E.rmode || 'lijnen') === 'lijnen') { hellingVoorbeeld(D && D.kind === 'rlijn' ? D : null); return; }
      if (E.tool === 'pad') { padVoorbeeld(D && D.kind === 'pad' ? D : null); return; }
      if (E.tool === 'stair' && E.tmode === 'pad') { padVoorbeeld(null); if (D && D.kind === 'trappad' && Math.hypot(D.b[0] - D.a[0], D.b[1] - D.a[1]) >= ts()) { const kopie = JSON.parse(JSON.stringify(E.m)), S = mv2TrapLangs(kopie, E.lv, D.a, D.b, E.pw || 4.5); if (S) stairPreviewCover(S); } return; }   // helling met twee lijnen: alleen de lijnen
      if (D && D.kind === 'wall' && D.n > 0) { for (const [i, j, d] of segsBetween(D.a, D.d, D.n)) wallLine(wallKey(i, j, d), { m: E.wmat, o: '' }, false); }
      else if (D && D.kind === 'stair') { stairPreviewCover(D.n > 0 ? newStair(D) : newStair(Object.assign({}, D, { n: D.rij ? trapN() : 3 }))); }
      else if (D && D.kind === 'spiral') stairPreviewCover(newSpiral(D));
      else if (D && D.kind === 'obj' && D.oi < 0) objPreview({ t: E.obj, x: D.x, z: D.z, rot: D.rot });
      else if (D && D.kind === 'obj') { const o = lvl().o[D.oi]; if (o) { ctx.lineWidth = 2.5; objShape(o, 'rgba(242,178,51,0.18)', '#f2b233', in3 ? lvY() + 0.05 : undefined); } }
      else if (hv && !E.pan) {
        const [x, z] = hv; ctx.strokeStyle = '#f2b233'; ctx.lineWidth = 2;
        if (E.tool === 'fill' || (E.tool === 'solid' && E.vmode === 'ruimte')) ruimteVoorbeeld(x, z);
        else if (E.tool === 'floor' || (E.tool === 'solid' && E.vmode === 'penseel')) { for (const id of brushTris(x, z).filter(okTri)) { const v = mv2TriVerts(id[0], id[1], id[2], t); ctx.beginPath(); v.forEach((p, n) => { const S3 = toS(p[0], p[1]); n ? ctx.lineTo(S3[0], S3[1]) : ctx.moveTo(S3[0], S3[1]); }); ctx.closePath(); ctx.stroke(); } }
        else if (E.tool === 'stair') stairPreviewCover(trapHover(x, z).S); else if (E.tool === 'ramp' || E.tool === 'ustair' || E.tool === 'spiral') stairPreviewCover(hoverStair(x, z));   // al vóór het klikken: de trap en de driehoeken die hij bezet
        else if (E.tool === 'wall') { const v = vertexAt(x, z), p = toS(...P(v[0], v[1])); ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.stroke(); }
        else if (E.tool === 'erase') {   // gum: wat er onder de muis weggaat, rood oplichten (zelfde keus als bij het klikken)
          const T = eraseTarget(x, z, !!(D && D.kind === 'erase')), RED = '#ff5a4d', fillR = 'rgba(255,90,77,0.35)'; E.lastT = T;
          if (T) {
            ctx.save(); ctx.strokeStyle = RED; ctx.fillStyle = fillR; ctx.lineWidth = 3;
            const y0 = T.li !== undefined ? T.li * MV2.LV_H : lvY(), LT = T.li !== undefined ? E.m.lv[T.li] : lvl(), poly3 = P3 => { ctx.beginPath(); P3.forEach((q, n) => { const S5 = toS(q[0], q[1], q[2]); n ? ctx.lineTo(S5[0], S5[1]) : ctx.moveTo(S5[0], S5[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke(); };
            if (T.chain) { for (const id of T.chain.ids) { const [i, j, d] = id.split(',').map(Number), [a, b] = segOf(i, j, d); if (in3) poly3([[a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], y0 + MV2.LV_H], [a[0], a[1], y0 + MV2.LV_H]]); else { const A = toS(a[0], a[1]), B = toS(b[0], b[1]); ctx.save(); ctx.lineWidth = Math.max(6, 0.35 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.restore(); } }
              for (const si of T.chain.sis) { const S0 = LT.s[si]; if (in3) for (const pl of S0.p || []) poly3(pl.map(p => [p[0], p[1], y0 + p[2]])); else { const A = toS(S0.p[0][0][0], S0.p[0][0][1]), B = toS(S0.p[0][1][0], S0.p[0][1][1]); ctx.save(); ctx.lineWidth = Math.max(6, 0.35 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.restore(); } } }
            else if (T.kind === 'voorwerp') { const o = lvl().o[T.oi], S2 = toS(o.x, o.z, in3 ? y0 + 0.6 : undefined); ctx.beginPath(); ctx.arc(S2[0], S2[1], Math.max(11, 0.65 * s), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
            else if (T.kind === 'muur') {   // in 3D de hele wand, van onder tot boven
              const [i, j, d] = T.id.split(',').map(Number), [a, b] = segOf(i, j, d);
              if (in3) poly3([[a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], y0 + MV2.LV_H], [a[0], a[1], y0 + MV2.LV_H]]);
              else { const A = toS(a[0], a[1]), B = toS(b[0], b[1]); ctx.lineWidth = Math.max(6, 0.35 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
            }
            else if (T.si !== undefined) {   // in 3D het schuine trapvlak (en het bordes), anders de omtrek
              const S0 = LT.s[T.si], g = stairGeom(S0), w = g.w, rise = MV2.LV_H;
              if (in3 && S0.k === 'plaat') { for (const pl of S0.p || []) poly3(pl.map(p => [p[0], p[1], y0 + p[2]])); }   // de echte vlakken (schuine wand, zuil, helling)
              else if (in3 && S0.k === 'u') { const c2 = g.sd * w; poly3([[...g.at(0, -w / 2), y0], [...g.at(0, w / 2), y0], [...g.at(g.len, w / 2), y0 + rise / 2], [...g.at(g.len, -w / 2), y0 + rise / 2]]); poly3([[...g.at(g.len, c2 - w / 2), y0 + rise / 2], [...g.at(g.len, c2 + w / 2), y0 + rise / 2], [...g.at(0, c2 + w / 2), y0 + rise], [...g.at(0, c2 - w / 2), y0 + rise]]); }
              else if (in3 && S0.k !== 'hexramp' && S0.k !== 'spiral') { poly3([[...g.at(0, -w / 2), y0], [...g.at(0, w / 2), y0], [...g.at(g.len, w / 2), y0 + rise], [...g.at(g.len, -w / 2), y0 + rise]]); if (S0.k === 'stair' && !S0.kop && !S0.rij) poly3([[...g.at(g.len, -w / 2), y0 + rise], [...g.at(g.len, w / 2), y0 + rise], [...g.at(g.len + w * SQ3 / 2, 0), y0 + rise]]); }
              else { const pts = g.poly.map(p => toS(p[0], p[1])); ctx.beginPath(); pts.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            }
            else if (T.kind === 'dak') { const c = mv2CellXZ(T.q, T.r); hexPath(c[0], c[1], R - 0.3); ctx.fill(); ctx.stroke(); }
            else if (T.tris) { for (const id of T.tris) { const v = mv2TriVerts(id[0], id[1], id[2], t); ctx.beginPath(); v.forEach((p, n) => { const S3 = toS(p[0], p[1]); n ? ctx.lineTo(S3[0], S3[1]) : ctx.moveTo(S3[0], S3[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
            const M = toS(x, z), lab = 'Weghalen: ' + T.kind; ctx.font = '600 12px system-ui, sans-serif'; const tw = ctx.measureText(lab).width;
            ctx.fillStyle = 'rgba(23,27,20,0.88)'; ctx.fillRect(M[0] + 14, M[1] - 30, tw + 14, 22); ctx.fillStyle = RED; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(lab, M[0] + 21, M[1] - 19);
            ctx.restore();
          }
        }
        else if (['door', 'window', 'luik', 'gate', 'open', 'close'].includes(E.tool)) { const w = nearestWall(x, z); if (w) { const [i, j, d] = w.id.split(',').map(Number), [a, b] = segOf(i, j, d), A = toS(a[0], a[1]), B = toS(b[0], b[1]); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); } }
        else if (E.tool === 'hexramp') { if (inArea(x, z)) { const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r); let side = 0, bd = -1e9; FRAMES.forEach((f, k) => { const d = (x - c[0]) * f.nx + (z - c[1]) * f.nz; if (d > bd) { bd = d; side = k; } }); stairDraw({ k: 'hexramp', q, r, side, a: [0, 0], d: 0, n: 1 }, true); } }
        else if (E.tool === 'roof') { if (inArea(x, z)) { const [q, r] = cellAt(x, z); roofDraw(q, r, roofKindAt(x, z), true); } }
        else if (E.tool === 'room') { if (inArea(x, z)) { const [q, r] = cellAt(x, z), c = mv2CellXZ(q, r); hexPath(c[0], c[1], R - 0.3); ctx.stroke(); } }
        else if (E.tool === 'object') {
          const oi = objectAt(x, z, 0.8);
          if (oi >= 0) { const o = lvl().o[oi]; ctx.lineWidth = 2.5; objShape(o, 'rgba(242,178,51,0.18)', '#f2b233', in3 ? lvY() + 0.05 : undefined); const M = toS(x, z), lab = 'Klik: 30° draaien · slepen: richten · ' + degOf(o.rot || 0) + '°'; ctx.font = '600 12px system-ui, sans-serif'; const tw = ctx.measureText(lab).width; ctx.fillStyle = 'rgba(23,27,20,0.88)'; ctx.fillRect(M[0] + 14, M[1] - 30, tw + 14, 22); ctx.fillStyle = '#f2b233'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(lab, M[0] + 21, M[1] - 19); }
          else if (inArea(x, z)) { const Q = objPose(E.obj, x, z); objPreview({ t: E.obj, x: Q.x, z: Q.z, rot: Q.rot }); if (Q.wall) { const M = toS(x, z); ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#f2b233'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('tegen de muur · Ctrl: los', M[0] + 16, M[1] + 18); } }
        }
      }
      }
      // Hoogtemeter op het noorden: een paal met een streep per verdieping (3 m); waar je tekent is oranje
      function heightMeter() {
        const ext = R * (1 + 2 * k) + 3, top = Math.max(E.m.lv.length, E.lv + 1) + 1, px = 0, pz = -ext;
        ctx.save(); ctx.font = '600 12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
        if (in3) {
          const B = toS(px, pz, 0), T = toS(px, pz, top * MV2.LV_H);
          ctx.strokeStyle = 'rgba(233,236,223,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(T[0], T[1]); ctx.stroke();
          for (let l = 0; l <= top; l++) {
            const y = l * MV2.LV_H, A = toS(px, pz, y), C = toS(px + 1.6, pz, y), cur = l === E.lv;
            ctx.strokeStyle = cur ? '#f2b233' : 'rgba(233,236,223,0.8)'; ctx.lineWidth = cur ? 4 : 2; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(C[0], C[1]); ctx.stroke();
            if (l < top) { ctx.fillStyle = cur ? '#f2b233' : 'rgba(233,236,223,0.85)'; ctx.textAlign = 'left'; ctx.fillText((l === 0 ? 'BG' : l + 'e') + ' · ' + y + ' m', C[0] + 6, C[1]); }
          }
          // lijn van de paal naar de rand van het gebied op de huidige hoogte, en een N
          const A = toS(px, pz, lvY()), Z = toS(0, -(R * (1 + 2 * k) - 1), lvY()); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(242,178,51,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(Z[0], Z[1]); ctx.stroke(); ctx.setLineDash([]);
          const N = toS(px, pz - 3, 0); ctx.fillStyle = '#e9ecdf'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('N', N[0], N[1]);
        } else {
          // bovenaanzicht: een ladder boven het gebied (noorden is boven)
          const S0 = toS(px, pz), x0 = S0[0], y0 = Math.max(70, S0[1]) - 6, step = 13;
          ctx.textAlign = 'center'; ctx.fillStyle = '#e9ecdf'; ctx.font = '800 14px system-ui, sans-serif'; ctx.fillText('N', x0, y0 - top * step - 12); ctx.font = '600 11px system-ui, sans-serif';
          for (let l = 0; l < top; l++) { const cur = l === E.lv, yy = y0 - l * step; ctx.fillStyle = cur ? '#f2b233' : 'rgba(233,236,223,0.25)'; ctx.fillRect(x0 - 14, yy - 5, 28, 10); ctx.fillStyle = cur ? '#1d1a10' : '#e9ecdf'; ctx.fillText(l === 0 ? 'BG' : String(l), x0, yy); }
          ctx.textAlign = 'left'; ctx.fillStyle = '#f2b233'; ctx.fillText((E.lv === 0 ? 'begane grond' : E.lv + 'e verdieping') + ' · ' + E.lv * MV2.LV_H + ' m', x0 + 20, y0 - E.lv * step);
        }
        ctx.restore();
      }
    }
    // ---------- 3D-weergave ----------
    let rnd = null, scn = null, grp = null, t3 = 0, cam = null, sun = null, base = null;
    E.proj3 = (x, y, z) => { if (!cam) return null; camSync(); const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };   // voor tests: wereld → canvas
    let ghost = null, ghostKey = '', ghostWant = null;
    function objGhost(o) {   // het voorwerp dat je gaat neerzetten, half doorzichtig in de 3D-weergave
      if (!scn) return; const key = o && E.vm === '3d' ? o.t + '|' + o.rot.toFixed(3) : ''; let ch = false;
      if (key !== ghostKey) {
        ch = true; ghostKey = key;
        if (ghost) { scn.remove(ghost); ghost.traverse(c => { if (c.isMesh) { c.geometry.dispose(); (Array.isArray(c.material) ? c.material : [c.material]).forEach(mt => mt.dispose()); } }); ghost = null; }
        if (key) { const gm = mv2Fix({ v: 2, name: 'voorbeeld', cat: 'Overig', k: 0, n: E.m.n || 4, lv: [{ f: {}, w: {}, s: [], r: {}, o: [{ t: o.t, x: 0, z: 0, rot: o.rot }] }] });
          try { ghost = mv2Build(gm, (x2, z2) => [x2, z2]).group; } catch (err) { ghost = null; }
          if (ghost) { ghost.traverse(c => { if (c.isMesh) { c.material = (Array.isArray(c.material) ? c.material : [c.material]).map(mt => { const q = mt.clone(); q.transparent = true; q.opacity = 0.6; q.depthWrite = false; return q; }); if (c.material.length === 1) c.material = c.material[0]; c.castShadow = false; } }); scn.add(ghost); } }
      }
      if (ghost && o) { const y = lvY(); if (ghost.position.x !== o.x || ghost.position.z !== o.z || ghost.position.y !== y) { ghost.position.set(o.x, y, o.z); ch = true; } }
      if (ch && E.vm === '3d' && rnd) { camSync(); rnd.render(scn, cam); }
    }
    function ensure3() {
      if (rnd) return;
      rnd = new THREE.WebGLRenderer({ canvas: cv3, antialias: true, alpha: true }); rnd.outputEncoding = renderer.outputEncoding; rnd.shadowMap.enabled = true; rnd.setPixelRatio(dpr); rnd.setSize(W, H, false);
      scn = new THREE.Scene(); scn.add(new THREE.HemisphereLight('#dfe8ff', '#5f6650', 0.85)); sun = new THREE.DirectionalLight('#fff4dc', 0.95); sun.position.set(40, 70, 30); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 }); scn.add(sun);
      cam = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
      base = new THREE.Mesh(new THREE.CircleGeometry(200, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2b3324' })); base.position.y = -0.02; base.receiveShadow = true; scn.add(base);
    }
    // camera volgt E.view (midden en zoom) en E.th / E.ph (draaien); het doel ligt op de verdieping waar je tekent
    function camSync() {
      if (!cam) return; const d = Math.max(12, (H / 2) / (E.view.s * Math.tan(cam.fov * Math.PI / 360))), cy = E.lv * MV2.LV_H;
      cam.aspect = W / H; cam.position.set(E.view.x + d * Math.sin(E.ph) * Math.sin(E.th), cy + d * Math.cos(E.ph), E.view.z + d * Math.sin(E.ph) * Math.cos(E.th)); cam.lookAt(E.view.x, cy, E.view.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }
    // dirty3: het model is veranderd (opnieuw bouwen, iets later); camera bewogen: alleen opnieuw tekenen (volgende frame)
    let rq3 = false;
    function dirty3() { if (E.vm !== '3d') return; if (!rq3) { rq3 = true; requestAnimationFrame(() => { rq3 = false; render3(); draw(); }); } }
    E.grp3 = () => grp;   // voor tests
    function rebuild3() { if (E.vm !== '3d') return; clearTimeout(t3); t3 = setTimeout(() => { buildGrp(); render3(); }, 40); }
    function render3() { if (app.hidden || E.vm !== '3d') return; ensure3(); if (!grp) buildGrp(); camSync(); rnd.render(scn, cam); }
    function buildGrp() {
      if (app.hidden || E.vm !== '3d') return; ensure3();
      if (grp) { grp.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); scn.remove(grp); grp = null; }
      // per verdieping gewoon, doorzichtig of verborgen: de losse stukken (pieces) per verdieping indelen (hoogte van het midden)
      const stand = E.lagen || 'boven', mm = stand === 'verberg' ? Object.assign({}, E.m, { lv: E.m.lv.slice(0, E.lv + 1) }) : E.m;
      const zicht = li => li === E.lv || stand === 'alles' || stand === 'verberg' ? 1 : li > E.lv ? 0.16 : stand === 'anders' ? 0.3 : 1;
      try {
        const b = mv2Build(mm, (x, z) => [x, z], [0, 0], { pieces: true }); grp = b.group; const zak = new Map(), bb = new THREE.Box3();
        // een dunne plaat (vloer) hoort bij de verdieping waar zijn bovenkant ligt: de vloer van de 1e verdieping zit net onder 3 m en
        // telde eerst als begane grond, zodat hij het zicht op de muren eronder blokkeerde (Joep: "muren slepen op de begane grond")
        for (const { mat, g } of b.pieces || []) { g.computeBoundingBox(); bb.copy(g.boundingBox); const plaat = bb.max.y - bb.min.y < 0.6, yy = plaat ? bb.max.y + 0.25 : (bb.min.y + bb.max.y) / 2 + 0.05;   /* ook het plafond eronder (2,80 m) */
          const li = Math.max(0, Math.min(mm.lv.length - 1, Math.floor(yy / MV2.LV_H))), a = zicht(li), kk = a < 1 ? a : 1;
          let Z = zak.get(mat); if (!Z) zak.set(mat, Z = new Map()); let L2 = Z.get(kk); if (!L2) Z.set(kk, L2 = []); L2.push(g); }
        for (const [mat, Z] of zak) for (const [a, list] of Z) {
          let M = mat; if (a < 1) { E._doorzicht = E._doorzicht || new Map(); const sl = mat.uuid + a; M = E._doorzicht.get(sl); if (!M) { M = mat.clone(); M.transparent = true; M.opacity = a; M.depthWrite = false; E._doorzicht.set(sl, M); } }
          const mesh = new THREE.Mesh(mergeGeos(list), M); mesh.userData.own = true; if (a < 1) mesh.renderOrder = 2; grp.add(mesh); for (const g of list) g.dispose(); }
        scn.add(grp);
      } catch (e) { say('3D kan niet: ' + e.message, 3000); }
      // gebied als zeshoeken op de grond
      const k = E.m.k || 0; const area = new THREE.Group(); for (let q = -k; q <= k; q++) for (let r = -k; r <= k; r++) if (mv2HexDist(q, r) <= k) { const c = mv2CellXZ(q, r), h = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.15, R - 0.15, 0.06, 6), new THREE.MeshStandardMaterial({ color: '#4d5a3e' })); h.position.set(c[0], 0.0, c[1]); h.receiveShadow = true; h.userData.own = true; area.add(h); } if (grp) grp.add(area); else scn.add(area);
    }
    // ---------- Rondlopen (4): zelf door de module lopen ----------
    // Zelfde botsing als in de stad (09: surfTop, trisBlock, segDist), maar alleen met de loopvlakken en muren van deze module.
    // Je begint aan de rand van het gebied (of op de verdieping waar je tekent, als daar vloer is) en kijkt naar het midden.
    const WK = { walk: 3.0, run: 6.0, eye: 1.62, g: 22 };
    let wGrp = null, wCol = null, wCam = null, wKeys = new Set(), wHud = null, wLast = 0, wRaf = 0, wDrag = null;
    function wFloor(x, z, feet) {
      let best = 0;
      for (const [ox, oz] of SAMPLES) for (const sf of wCol.surfaces) { const t = surfTop(sf, x + ox, z + oz); if (t !== null && t <= feet + STEP && t > best) best = t; }
      return best;
    }
    function wBlocked(x, z, feet) {
      if (!mv2NearArea(E.m, x, z) && Math.hypot(x, z) > 6) return true;   // niet het niets in lopen
      for (const sf of wCol.surfaces) { if (surfBottom(sf) >= feet + TORSO) continue; for (const [ox, oz] of SAMPLES) if (trisBlock(sf, x + ox, z + oz, feet + STEP, feet + TORSO)) return true; }
      for (const w of wCol.walls) { if (w.y0 >= feet + TORSO || w.y1 <= feet + STEP) continue; if (segDist(x, z, w) < PR + w.half) return true; }
      return false;
    }
    function walkSpawn() {
      const LH = MV2.LV_H, want = E.lv * LH;
      if (E.lv > 0) {   // eerst: een plek op de verdieping waar je tekent, zo dicht mogelijk bij het midden
        for (let rr = 0; rr < 30; rr += 0.75) for (let a = 0; a < 12; a++) { const x = rr * Math.cos(a * Math.PI / 6), z = rr * Math.sin(a * Math.PI / 6), f = wFloor(x, z, want + 0.2); if (Math.abs(f - want) < 0.35 && !wBlocked(x, z, f)) return { x, z, y: f, yaw: Math.atan2(x, z) }; }
      }
      for (const a of [90, 30, 150, 210, 270, 330]) {   // anders: op de grond aan de rand, kijkend naar het midden
        const ux = Math.cos(a * Math.PI / 180), uz = Math.sin(a * Math.PI / 180); let d = 60; while (d > 1 && !inArea(ux * d, uz * d)) d -= 0.25;
        for (let dd = d - 0.6; dd > 1; dd -= 0.5) { const x = ux * dd, z = uz * dd, f = wFloor(x, z, 0.3); if (f < 0.5 && !wBlocked(x, z, f)) return { x, z, y: f, yaw: Math.atan2(x, z) }; }
      }
      return { x: 0, z: 0, y: wFloor(0, 0, 0.3), yaw: 0 };
    }
    function walkStart() {
      if (!E.m || E.walk) return; if (E.vm !== '3d') setView('3d'); ensure3();
      let b; try { b = mv2Build(E.m, (x, z) => [x, z]); } catch (err) { say('Rondlopen kan niet: ' + err.message, 3000); return; }
      wGrp = b.group; wCol = { surfaces: b.surfaces, walls: b.walls }; if (grp) grp.visible = false; scn.add(wGrp); scn.background = new THREE.Color('#b8cfe0'); scn.fog = new THREE.Fog('#b8cfe0', 60, 220);
      if (!wCam) wCam = new THREE.PerspectiveCamera(70, 1, 0.05, 600); wCam.rotation.order = 'YXZ';
      const sp = walkSpawn(); E.walk = { x: sp.x, z: sp.z, y: sp.y, vy: 0, yaw: sp.yaw, pitch: -0.05 };
      if (!wHud) { wHud = document.createElement('div'); wHud.id = 'mm_walkHud'; stage.appendChild(wHud); }
      wHud.hidden = false; bWalk.setAttribute('aria-pressed', 'true'); app.classList.add('mm-walking'); wKeys.clear(); draw();
      wLast = performance.now(); cancelAnimationFrame(wRaf); wRaf = requestAnimationFrame(walkTick);
    }
    function walkStop() {
      if (!E.walk) return; E.walk = null; cancelAnimationFrame(wRaf); wKeys.clear(); wDrag = null;
      if (document.pointerLockElement) document.exitPointerLock();
      if (wGrp) { scn.remove(wGrp); wGrp.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); wGrp = null; } wCol = null; if (grp) grp.visible = true; scn.background = null; scn.fog = null;
      if (wHud) wHud.hidden = true; bWalk.setAttribute('aria-pressed', 'false'); app.classList.remove('mm-walking'); render3(); draw();
    }
    function walkTick(now) {
      const P0 = E.walk; if (!P0 || app.hidden) { if (P0) walkStop(); return; }
      const dt = Math.min(0.12, (now - wLast) / 1000); wLast = now;
      const k = c => wKeys.has(c), fw = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0), sd = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), turn = (k('ArrowRight') ? 1 : 0) - (k('ArrowLeft') ? 1 : 0);
      P0.yaw -= turn * 1.9 * dt;
      if (fw || sd) {
        const sp = (k('ShiftLeft') || k('ShiftRight') ? WK.run : WK.walk) * dt / Math.hypot(fw, sd), fx = -Math.sin(P0.yaw), fz = -Math.cos(P0.yaw), rx = Math.cos(P0.yaw), rz = -Math.sin(P0.yaw);
        const n = Math.max(1, Math.ceil(sp / 0.12)), dx = (fx * fw + rx * sd) * sp / n, dz = (fz * fw + rz * sd) * sp / n;   // in stapjes: niet door een dunne muur heen
        for (let i = 0; i < n; i++) {
          if (!wBlocked(P0.x + dx, P0.z + dz, P0.y)) { P0.x += dx; P0.z += dz; }   // anders langs de muur glijden
          else if (!wBlocked(P0.x + dx, P0.z, P0.y)) P0.x += dx; else if (!wBlocked(P0.x, P0.z + dz, P0.y)) P0.z += dz; else break;
          const f2 = wFloor(P0.x, P0.z, P0.y); if (f2 > P0.y) P0.y = f2;   // trap op: per stapje
        }
      }
      const fl = wFloor(P0.x, P0.z, P0.y);
      if (fl >= P0.y - 0.02) { P0.y = fl; P0.vy = 0; } else { P0.vy -= WK.g * dt; P0.y = Math.max(fl, P0.y + P0.vy * dt); if (P0.y === fl) P0.vy = 0; }
      wCam.aspect = W / H; wCam.position.set(P0.x, P0.y + WK.eye, P0.z); wCam.rotation.set(P0.pitch, P0.yaw, 0); wCam.updateProjectionMatrix();
      rnd.render(scn, wCam);
      const lv = Math.max(0, Math.round(P0.y / MV2.LV_H)), lvT = lv === 0 ? 'begane grond' : lv + 'e verdieping';
      const txt = 'Rondlopen · ' + lvT + ' · WASD of pijltjes lopen, Shift rennen · slepen of klikken (muis vangen) om te kijken · Esc of 4: terug';
      if (wHud.textContent !== txt) wHud.textContent = txt;
      wRaf = requestAnimationFrame(walkTick);
    }
    // invoer tijdens het lopen gaat vóór de gereedschappen (capture), zodat W niet de muur kiest
    window.addEventListener('keydown', e => {
      if (!E.walk || app.hidden) return; if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape' || e.key === '4') { e.preventDefault(); e.stopPropagation(); walkStop(); return; }
      if (e.ctrlKey || e.metaKey) return;
      wKeys.add(e.code); e.preventDefault(); e.stopPropagation();
    }, true);
    window.addEventListener('keyup', e => { if (E.walk) { wKeys.delete(e.code); e.stopPropagation(); } }, true);
    window.addEventListener('blur', () => wKeys.clear());
    const wLook = (mx, my) => { const P0 = E.walk; P0.yaw -= mx * 0.0028; P0.pitch = Math.max(-1.35, Math.min(1.35, P0.pitch - my * 0.0028)); };
    stage.addEventListener('pointerdown', e => { if (!E.walk) return; e.stopPropagation(); e.preventDefault(); wDrag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; try { stage.setPointerCapture(e.pointerId); } catch (err) { /* */ } }, true);
    stage.addEventListener('pointermove', e => { if (!E.walk) return; e.stopPropagation(); if (document.pointerLockElement === stage) { wLook(e.movementX, e.movementY); return; } if (!wDrag) return; const mx = e.clientX - wDrag.x, my = e.clientY - wDrag.y; wDrag.x = e.clientX; wDrag.y = e.clientY; wDrag.moved += Math.abs(mx) + Math.abs(my); wLook(mx, my); }, true);
    stage.addEventListener('pointerup', e => { if (!E.walk) return; e.stopPropagation(); const click = wDrag && wDrag.moved < 4; wDrag = null; if (click && e.pointerType === 'mouse' && stage.requestPointerLock) { try { stage.requestPointerLock(); } catch (err) { /* */ } } }, true);
    stage.addEventListener('wheel', e => { if (E.walk) { e.stopPropagation(); e.preventDefault(); } }, { capture: true, passive: false });
    // ---------- module: laden, bewaren, bibliotheek ----------
    const catSel = $('cat'); for (const c of MV2.cats) { const o = document.createElement('option'); o.value = c; o.textContent = c; catSel.appendChild(o); }
    function loadModule(m, idx) { E.teken = 1; E.rLaag = null; E.m = mv2Fix(JSON.parse(JSON.stringify(m))); E.editing = idx; E.lv = 0; E.undo = []; E.redo = []; E.dirty = false; $('name').value = E.m.name; catSel.value = E.m.cat || 'Overig'; $('area').value = String(E.m.k || 0); $('grid').value = String(E.m.n || 4); maatSync(); fit(); changed(); renderLib(); }
    function newModule() { loadModule(mv2New('Nieuwe module'), -1); $('name').value = ''; say('Nieuwe module: begin met vloer of muren', 2500); }
    // duidelijke melding bovenin (niet alleen het kleine regeltje rechtsonder) en de knop kleurt even groen
    let toastT = 0;
    function toastMM(t, ms = 3200) { const el = $('toast'); if (!el) return say(t, ms); el.textContent = t; el.hidden = false; el.classList.remove('uit'); clearTimeout(toastT); toastT = setTimeout(() => { el.classList.add('uit'); toastT = setTimeout(() => { el.hidden = true; }, 300); }, ms); }
    function save(asCopy) {
      const m = E.m; m.name = ($('name').value || '').trim() || 'Module ' + (modules.length + 1); m.cat = catSel.value; m.codes = modV2Codes(m); m._sig = Date.now(); m.name = m.name.replace(/( · \d+[Lv])+$/, '') + modSuffix(modMeta(m)); $('name').value = m.name;   // lagen en maat altijd achteraan, kloppend
      let n = 0, isNew = false;
      if (asCopy || E.editing < 0 || !modules[E.editing]) { m.id = uid(); modules.push(JSON.parse(JSON.stringify(m))); E.editing = modules.length - 1; isNew = true; }
      else { modules[E.editing] = JSON.parse(JSON.stringify(m)); n = syncModule(modules[E.editing]) || 0; }
      E.dirty = false; saveMods(); renderStrip(); renderLib();
      const msg = asCopy ? 'Kopie bewaard als "' + m.name + '"' : (isNew ? 'Nieuwe module bewaard: "' + m.name + '"' : '"' + m.name + '" bewaard') + (n ? ' · ' + n + (n === 1 ? ' exemplaar' : ' exemplaren') + ' in de stad bijgewerkt' : '');
      toastMM(msg); say(msg, 2500);
      const btn = $(asCopy ? 'bDup' : 'bSave'); if (btn) { const t0 = btn.dataset.t || btn.textContent; btn.dataset.t = t0; btn.textContent = 'Bewaard ✓'; btn.classList.add('mm-saved'); clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = t0; btn.classList.remove('mm-saved'); }, 1600); }
    }
    $('bSave').onclick = () => save(false); $('bDup').onclick = () => { $('name').value = ($('name').value || E.m.name).replace(/( · \d+[Lv])+$/, '') + ' · kopie'; save(true); };
    $('bNew').onclick = () => { if (E.dirty && !sure('new', 'Niet-bewaarde wijzigingen weggooien?')) return; newModule(); };
    $('name').addEventListener('input', () => { E.dirty = true; });
    catSel.addEventListener('change', () => { E.m.cat = catSel.value; E.dirty = true; });
    $('area').addEventListener('change', () => { snap(); E.m.k = +$('area').value; fit(); changed(); });
    $('grid').addEventListener('change', () => {
      const n = +$('grid').value, old = E.m.n || 4; if (n === old && tk() === 1) return;
      if (n < old) {   // grover: bij een lege module het raster zelf, anders alleen het tekenraster (de module blijft fijn, er gaat niets verloren)
        if (E.m.lv.every(isEmptyLevel)) { snap(); E.m.n = n; E.teken = 1; changed(); return; }
        E.teken = old / n; $('grid').value = String(old); maatSync(); draw(); if (E.vm === '3d') dirty3(); say('Tekenraster ' + (R / n).toLocaleString('nl', { maximumFractionDigits: 3 }) + ' m · de module blijft ' + (R / old).toLocaleString('nl', { maximumFractionDigits: 3 }) + ' m, er gaat niets verloren', 2600); return;
      }
      E.teken = 1;
      if (n === old) { maatSync(); draw(); say('Tekenraster ' + (R / n).toLocaleString('nl', { maximumFractionDigits: 3 }) + ' m', 1400); return; }
      snap(); for (let f = n / old; f > 1; f /= 2) refineModule(E.m, 2); changed(); say('Raster verfijnd naar ' + (R / n).toLocaleString('nl', { maximumFractionDigits: 2 }) + ' m');
    });
    // Vakken en raster als knoppen linksonder in het tekenvlak; ze zetten de (verborgen) keuzelijsten en volgen ze
    function maatKnoppen() {
      for (const [sel, box, kort] of [['area', 'segArea', o => ['1', '7', '19', '37'][+o.value]], ['grid', 'segGrid', o => (R / +o.value).toLocaleString('nl', { maximumFractionDigits: 3 }) + ' m']]) {
        const S = $(sel), B = $(box); if (!S || !B) continue; B.innerHTML = '';
        for (const o of S.options) { const b = document.createElement('button'); b.type = 'button'; b.textContent = kort(o); b.dataset.v = o.value; b.title = o.textContent; b.addEventListener('click', () => { if (S.value === o.value && !(sel === 'grid' && tk() > 1)) return; S.value = o.value; S.dispatchEvent(new Event('change')); maatSync(); }); B.appendChild(b); }
      }
      maatSync();
    }
    function maatSync() { if (E.m && tk() > 1 && ((E.m.n || 4) % tk() || (E.m.n || 4) / tk() < 2)) E.teken = 1;   // past het tekenraster niet meer (ongedaan maken, ander raster): weer het eigen raster
      for (const [sel, box] of [['area', 'segArea'], ['grid', 'segGrid']]) { const S = $(sel), B = $(box), v = sel === 'grid' && E.m ? String((E.m.n || 4) / tk()) : S && S.value; if (S && B) for (const b of B.children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); } }   // raster: het tekenraster
    E.maatSync = maatSync;
    function refineModule(m, f) {   // f = 2: elk rasterpunt (i,j) wordt (2i,2j); driehoeken en ribben splitsen
      for (const L of m.lv) {
        const nf = {}; for (const id in L.f) { const [i, j, t] = id.split(',').map(Number), mat = L.f[id]; const I2 = i * f, J = j * f; if (f === 2) { if (!t) [[I2, J, 0], [I2 + 1, J, 0], [I2, J + 1, 0], [I2, J, 1]].forEach(k => { nf[k.join(',')] = mat; }); else [[I2 + 1, J, 1], [I2, J + 1, 1], [I2 + 1, J + 1, 1], [I2 + 1, J + 1, 0]].forEach(k => { nf[k.join(',')] = mat; }); } else nf[id] = mat; } L.f = nf;
        if (L.v && f === 2) { const nv = {}; for (const id in L.v) { const [i, j, t] = id.split(',').map(Number), v = L.v[id], I2 = i * 2, J = j * 2; (t ? [[I2 + 1, J, 1], [I2, J + 1, 1], [I2 + 1, J + 1, 1], [I2 + 1, J + 1, 0]] : [[I2, J, 0], [I2 + 1, J, 0], [I2, J + 1, 0], [I2, J, 1]]).forEach(k => { nv[k.join(',')] = v; }); } L.v = nv; if (L.vk) { const nk = {}; for (const id in L.vk) { const [i, j, t] = id.split(',').map(Number), h = L.vk[id], I2 = i * 2, J = j * 2; (t ? [[I2 + 1, J, 1], [I2, J + 1, 1], [I2 + 1, J + 1, 1], [I2 + 1, J + 1, 0]] : [[I2, J, 0], [I2 + 1, J, 0], [I2, J + 1, 0], [I2, J, 1]]).forEach(k => { nk[k.join(',')] = h; }); } L.vk = nk; } }   // massief mee splitsen (afknip in meters blijft gelden)
        if (L.fk && f === 2) { const nk = {}; for (const id in L.fk) { const [i, j, t] = id.split(',').map(Number), v = L.fk[id], I2 = i * 2, J = j * 2; (t ? [[I2 + 1, J, 1], [I2, J + 1, 1], [I2 + 1, J + 1, 1], [I2 + 1, J + 1, 0]] : [[I2, J, 0], [I2 + 1, J, 0], [I2, J + 1, 0], [I2, J, 1]]).forEach(k => { nk[k.join(',')] = v; }); } L.fk = nk; }   // vloersoort per driehoek mee splitsen
        if (L.fx && f === 2) { const nx = {}; for (const id in L.fx) { const [i, j, t] = id.split(',').map(Number), v = L.fx[id], I2 = i * 2, J = j * 2; (t ? [[I2 + 1, J, 1], [I2, J + 1, 1], [I2 + 1, J + 1, 1], [I2 + 1, J + 1, 0]] : [[I2, J, 0], [I2 + 1, J, 0], [I2, J + 1, 0], [I2, J, 1]]).forEach(k => { nx[k.join(',')] = v; }); } L.fx = nx; }
        if (L.f2 && f === 2) { const n2 = {}; for (const id in L.f2) { const [i, j, t] = id.split(',').map(Number), v = L.f2[id], I2 = i * 2, J = j * 2; (t ? [[I2 + 1, J, 1], [I2, J + 1, 1], [I2 + 1, J + 1, 1], [I2 + 1, J + 1, 0]] : [[I2, J, 0], [I2 + 1, J, 0], [I2, J + 1, 0], [I2, J, 1]]).forEach(k => { n2[k.join(',')] = v; }); } L.f2 = n2; }
        const nw = {}; for (const id in L.w) { const [i, j, d] = id.split(',').map(Number), D = MV2.DIRW[d]; for (let s = 0; s < f; s++) nw[wallKey(i * f + D[0] * s, j * f + D[1] * s, d)] = Object.assign({}, L.w[id]); } L.w = nw;
        for (const S of L.s) { S.a = [S.a[0] * f, S.a[1] * f]; S.n = S.n * f; }
      }
      m.n = (m.n || 4) * f;
    }
    maatKnoppen();
    // bibliotheek groter: breder paneel en grotere plaatjes (onthouden)
    { const knop = $('libBig'), zet = aan => { app.classList.toggle('mm-libgroot', aan); if (knop) { knop.setAttribute('aria-pressed', String(aan)); knop.textContent = aan ? '⤡ Kleiner' : '⤢ Groter'; } try { localStorage.setItem('raatmaker-bib-groot', aan ? '1' : ''); } catch (e) { } if (E.m) renderLib(); };
      let groot = false; try { groot = localStorage.getItem('raatmaker-bib-groot') === '1'; } catch (e) { }
      zet(groot); if (knop) knop.addEventListener('click', e => { e.stopPropagation(); zet(!app.classList.contains('mm-libgroot')); }); }
    // ---------- Past op: de aansluittabel (mv2Past, 08c) ----------
    // Per zijde van de module met een pad of opening (mv2Randen): de modules uit de bibliotheek (één vak) die er in een of
    // meer draaiingen naast passen. Een klein zeshoekje wijst de zijde aan, zoals in het bovenaanzicht.
    const ZIJ_NAAM = ['rechts', 'rechtsboven', 'linksboven', 'links', 'linksonder', 'rechtsonder'];
    const SOORT_NAAM = { pad: 'pad 4,5 m', heel: 'hele zijde', deur: 'deur', anders: 'afwijkend' };
    let pastT = 0; const pastLater = () => { clearTimeout(pastT); pastT = setTimeout(() => { if (!app.hidden && E.m) renderPast(); }, 500); };
    const pastOpen = new Set();
    function zijIcoon(z, kleur) {   // zeshoekje met zijde z gekleurd (zijde z: tussen de hoeken op −60°·z ± 30°; y naar beneden zoals het bovenaanzicht)
      const pt = a => [(9 * Math.cos(a)).toFixed(2), (9 * Math.sin(a)).toFixed(2)], hoek = k => pt(-k * Math.PI / 3 - Math.PI / 6), p0 = pt(-z * Math.PI / 3 - Math.PI / 6), p1 = pt(-z * Math.PI / 3 + Math.PI / 6);
      return `<svg viewBox="-11 -11 22 22" width="22" height="22" aria-hidden="true"><polygon points="${[0, 1, 2, 3, 4, 5].map(k => hoek(k).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".55"/><line x1="${p0[0]}" y1="${p0[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="${kleur}" stroke-width="3.4" stroke-linecap="round"/></svg>`; }
    function renderPast() {
      const el = $('past'), nEl = $('pastN'); if (!el) return; el.innerHTML = '';
      if (!E.m) return; if (E.m.k) { nEl.textContent = ''; el.innerHTML = '<p class="hint">Alleen voor modules van één vak.</p>'; return; }
      let ra; try { ra = mv2Randen(E.m); } catch (e) { return; }
      const kand = modules.map((m, i) => ({ m, i })).filter(({ m }) => m.v === 2 && !(m.k || 0) && m.id !== E.m.id);
      const per = new Map();   // zijde → [{ m, rots }]
      let zijden = null;
      for (const { m } of kand) { let rb; try { rb = mv2Randen(m); } catch (e) { continue; } if (!rb.length) continue; const P = mv2Past(ra, rb); if (!zijden) zijden = P;
        for (const x of P) { if (!per.has(x.z)) per.set(x.z, []); if (x.rots.length) per.get(x.z).push({ m, rots: x.rots }); } }
      if (!zijden) zijden = mv2Past(ra, []);
      if (!zijden.length) { nEl.textContent = ''; el.innerHTML = '<p class="hint">Deze module heeft geen pad of opening aan de rand.</p>'; return; }
      let dood = 0;
      for (const x of zijden) {
        const lijst = (per.get(x.z) || []).sort((a, b) => (a.m.cat === 'Paden' ? 0 : 1) - (b.m.cat === 'Paden' ? 0 : 1) || a.m.name.localeCompare(b.m.name)), soort = x.mijn.map(e => (SOORT_NAAM[e.soort] || e.soort) + ' op ' + e.li * MV2.LV_H + ' m').join(' + ');
        const rij = document.createElement('div'); rij.className = 'mm-pastrij'; rij.dataset.z = x.z; if (!lijst.length) { rij.classList.add('mm-dood'); dood++; }
        const kop = document.createElement('div'); kop.className = 'mm-pastkop'; kop.innerHTML = zijIcoon(x.z, lijst.length ? '#3fcf6a' : '#ff4838') + '<b></b><small></small>';
        kop.querySelector('b').textContent = 'Zijde ' + ZIJ_NAAM[x.z] + ': ' + soort; kop.querySelector('small').textContent = lijst.length ? lijst.length + ' module' + (lijst.length === 1 ? '' : 's') : 'nog niets dat hierop past';
        rij.appendChild(kop);
        if (lijst.length) { const chips = document.createElement('div'); chips.className = 'mm-chips'; const MAX = 12, alles = pastOpen.has(x.z);
          for (const { m, rots } of alles ? lijst : lijst.slice(0, MAX)) { const c = document.createElement('button'); c.type = 'button'; c.className = 'mm-chip'; c.textContent = m.name; c.title = m.name + ' (' + (m.cat || 'Overig') + ') past in ' + rots.length + ' van de 6 draaiingen'; c.addEventListener('click', () => { $('filter').value = m.name; renderLib(); const s = $('libSec'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); chips.appendChild(c); }
          if (lijst.length > MAX) { const c = document.createElement('button'); c.type = 'button'; c.className = 'mm-chip mm-meer'; c.textContent = alles ? 'minder' : '+' + (lijst.length - MAX) + ' meer'; c.addEventListener('click', () => { if (alles) pastOpen.delete(x.z); else pastOpen.add(x.z); renderPast(); }); chips.appendChild(c); }
          rij.appendChild(chips); }
        el.appendChild(rij); }
      nEl.textContent = zijden.length + ' zijde' + (zijden.length === 1 ? '' : 'n') + (dood ? ' · ' + dood + ' zonder buur' : '');
    }
    E.renderPast = renderPast;   // voor de tests
    function renderLib() {
      const el = $('lib'), q = ($('filter').value || '').trim().toLowerCase(); el.innerHTML = '';
      const ord = c => { const k = MV2.cats.indexOf(c || 'Overig'); return k < 0 ? 99 : k; }, coll = new Intl.Collator('nl', { numeric: true, sensitivity: 'base' });
      const list = modules.map((m, i) => [m, i]).filter(([m]) => !q || q.split(/\s+/).every(w => ((m.name || '') + ' ' + (m.cat || '')).toLowerCase().includes(w))).sort(([a], [b]) => ord(a.cat) - ord(b.cat) || coll.compare(a.name || '', b.name || ''));
      $('libN').textContent = list.length + (list.length === modules.length ? '' : ' van ' + modules.length);
      for (const [m, i] of list) {
        const d = document.createElement('div'); d.className = 'mod'; d.setAttribute('aria-current', String(i === E.editing));
        const px = app.classList.contains('mm-libgroot') ? 96 : 18;   // grote bibliotheek: scherpe plaatjes
        const c = m.v === 2 ? mv2Thumb(m, 0, px) : modThumb(m, 0, px); d.appendChild(c);
        const sp = document.createElement('span'); const M = modMeta(m); sp.innerHTML = `${m.name}<small>${m.v === 2 ? (m.cat || 'Overig') + ' · ' + (M.n === 7 ? '7 vakken' : '1 vak') + (M.bouw ? ' · ' + M.fl + (M.fl === 1 ? ' laag' : ' lagen') : '') + (M.stack ? ' · plat dak' : '') + '' : 'oude schets'}</small>`; d.appendChild(sp);
        const del = document.createElement('button'); del.type = 'button'; del.textContent = '×'; del.title = 'Verwijderen'; del.addEventListener('click', ev => { ev.stopPropagation(); if (!sure('del' + m.id, '"' + m.name + '" verwijderen? Geplaatste exemplaren gaan ook weg')) { del.textContent = 'Zeker?'; del.classList.add('warn'); return; } say('"' + m.name + '" verwijderd'); dropModule(m); modules.splice(i, 1); if (E.editing === i) { E.editing = -1; } else if (E.editing > i) E.editing--; saveMods(); renderStrip(); renderLib(); });
        d.appendChild(del);
        d.addEventListener('click', () => { if (m.v !== 2) { say('Een oude schets-module kun je hier niet bewerken; wel plaatsen of verwijderen', 3000); return; } if (E.dirty && !sure('load' + m.id, 'Niet-bewaarde wijzigingen weggooien?')) return; loadModule(m, i); });
        el.appendChild(d);
      }
    }
    $('filter').addEventListener('input', () => renderLib());
    // delen
    async function download(name, text) {
      try { const dl = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('downloads') : null; if (dl) { try { await dl.save({ filename: name, data: text }); say('Bestand bewaard'); } catch (e) { say(e && e.code === 'declined' ? 'Niet bewaard' : 'Bewaren lukt hier niet'); } return; } } catch (e) { /* geen artifact-omgeving */ }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    $('bExport').onclick = () => { const m = E.m; download((m.name || 'module').replace(/[^\w\-]+/g, '_') + '.json', JSON.stringify(m)); };
    $('bExportAll').onclick = () => download('raatstad-modules.json', JSON.stringify(modules));
    $('bFile').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; f.text().then(t => { try { const o = JSON.parse(t), list = Array.isArray(o) ? o : [o]; let n = 0; for (const m of list) { if (!m || typeof m !== 'object') continue; if (m.v === 2) mv2Fix(m); else if (!Array.isArray(m.edges)) continue; m.id = uid(); modules.push(m); n++; } saveMods(); renderStrip(); renderLib(); say(n + ' module(s) geladen'); } catch (err) { say('Geen geldig bestand'); } e.target.value = ''; }); };
        $('bStd').onclick = () => { if (!sure('std', 'Standaardmodules terugzetten? Aangepaste standaardmodules worden overschreven; je eigen modules blijven staan')) return; const n = libInstall(true); for (const m of modules) if (m.v === 2) syncModule(m); renderStrip(); renderLib(); say(n + ' standaardmodules teruggezet'); };
    // Vloeiend wisselen tussen stad en ontwerper: de camera vliegt eerst naar de plek (de stad blijft draaien), de ontwerper
    // schuift er dan zacht overheen; terug gaat andersom. Zolang de ontwerper open is staat de stad stil en kost hij niets.
    const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let flyId = 0;
    function flyDist(to, ms, done) {
      const id = ++flyId, d0 = orbit.dist, t0 = performance.now();
      const step = now => { if (id !== flyId) return; const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); orbit.dist = d0 + (to - d0) * e; applyOrbit(); if (k < 1) requestAnimationFrame(step); else if (done) done(); };
      requestAnimationFrame(step);
    }
    function leave() {
      wxBack();
      if (reduced()) { app.hidden = true; renderStrip(); return; }
      app.classList.remove('mm-enter'); app.classList.add('mm-leave');
      setTimeout(() => {
        app.hidden = true; app.classList.remove('mm-leave'); renderStrip();
        if (E.fromDist && typeof mode !== 'undefined' && mode === 'build') { const back = E.fromDist; E.fromDist = 0; requestAnimationFrame(() => flyDist(back, 450)); }
      }, 220);
    }
    $('bClose').onclick = () => { if (E.dirty && !sure('close', 'Niet-bewaarde wijzigingen weggooien?')) return; leave(); };
    $('bOverz').onclick = () => { if (E.dirty && !sure('overz', 'Niet-bewaarde wijzigingen weggooien?')) return; const id = E.editing >= 0 && modules[E.editing] ? modules[E.editing].id : null; E.dirty = false; leave(); modKaart.toggle(true, 'raat'); if (id) modKaart.kies(id); };
    // ---------- openen ----------
    // zolang je ontwerpt: helder weer en middag (sneeuw of regen bedekt anders je vloer); bij het sluiten komt het weer terug
    let wxKeep = null;
    const wxClear = () => { try { if (wxKeep) return; wxKeep = { mode: weather.mode, tod: DN.st.tod, auto: DN.st.auto }; weather.snap('zon', 0, 0); DN.set(13, false); DN.apply(); } catch (e) { wxKeep = null; } };
    const wxBack = () => { try { if (!wxKeep) return; const k = wxKeep; wxKeep = null; DN.st.auto = k.auto; DN.set(k.tod); DN.apply(); weather.set(k.mode); } catch (e) { } };
    const openNow = (m) => {
      wxClear();
      app.classList.remove('mm-leave'); if (!reduced()) { app.classList.remove('mm-enter'); void app.offsetWidth; app.classList.add('mm-enter'); }
      app.hidden = false; resize();
      if (m === 'nieuw') newModule(); else if (m && m.v === 2) loadModule(m, modules.indexOf(m)); else if (!E.m) newModule(); else { renderLib(); changed(); }
      setTool(E.tool); setView(E.vm); renderCtx(); fit();
    };
    openMakerFn = (m) => {
      if (!app.hidden) return openNow(m);
      if (reduced() || typeof mode === 'undefined' || mode !== 'build') { E.fromDist = 0; return openNow(m); }
      E.fromDist = orbit.dist; flyDist(Math.max(16, orbit.dist * 0.5), 380, () => openNow(m));
    };
    lagenKnop();
  })();
