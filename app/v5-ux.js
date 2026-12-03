/* =========================================================================
   SIG IGN 250 — v5 Spatial Studio UX Engine (Zero External Dependencies)
   - VisionOS Left Ornament Rail + Mobile Sync
   - Floating Luxury Glass Toast Notifications (MutationObserver on #msg)
   - Interactive Map Sonar Click Ripple
   - Pointer-Tracking Specular Glass Sheen (--mx / --my)
   - Live Zoom Telemetry Pill
   - Spotlight Command Palette (Ctrl+K / ⌘K) across 50 layers & 29 features
   ========================================================================= */
(() => {
  'use strict';
  const T = window.__tpi;
  if (!T) return;
  const {
    map, view, capas, CAPAS, TEMAS,
    esc, norm, msg, setTab, setSubAnalisis, togglePanel, activar,
    setBaseMap, setTheme, actualizarContadores, renderOrdenCapas,
    irACoordenada, enviarPreguntaMapa, activarMapaCalor, toggleSwipe, setMapaLimpio,
  } = T;
  const $ = (s) => document.querySelector(s);

  // =========================================================================
  // 1. ENTRADA COREOGRAFIADA (Staggered Spring Reveal)
  // =========================================================================
  requestAnimationFrame(() => {
    requestAnimationFrame(() => document.body.classList.add('ux-ready'));
  });

  // =========================================================================
  // 2. RAIL VERTICAL ESTILO VISIONOS (#nav-rail) + BOTÓN MÓVIL
  // =========================================================================
  const railBtns = [...document.querySelectorAll('#nav-rail [data-rail]')];
  const railBadge = $('#rail-badge-res');
  const tabBadge = $('#badge-res');
  const panelEl = $('#panel');
  const btnPanelMob = $('#btn-panel-mob');

  function syncRail() {
    const activeTabBtn = document.querySelector('.panel-tabs .tab.on');
    const activeId = activeTabBtn ? activeTabBtn.dataset.tab : 'capas';
    const closed = panelEl && panelEl.classList.contains('colapsado');
    railBtns.forEach((b) => {
      const isCur = b.dataset.rail === activeId;
      b.classList.toggle('on', isCur && !closed);
      b.classList.toggle('selected-closed', isCur && closed);
    });
    if (railBadge && tabBadge) {
      railBadge.textContent = tabBadge.textContent;
      railBadge.classList.toggle('oculto', tabBadge.classList.contains('oculto'));
    }
  }

  railBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const target = b.dataset.rail;
      const activeTabBtn = document.querySelector('.panel-tabs .tab.on');
      const isSame = activeTabBtn && activeTabBtn.dataset.tab === target;
      const isOpen = panelEl && !panelEl.classList.contains('colapsado');
      if (isSame && isOpen) {
        togglePanel(false);
      } else {
        setTab(target, true);
      }
      syncRail();
    });
  });

  if (btnPanelMob) {
    btnPanelMob.addEventListener('click', () => togglePanel());
  }

  // Observar cambios de pestañas, estado colapsado y badge desde app.js / v3.js
  const tabsHost = $('.panel-tabs');
  if (tabsHost) {
    new MutationObserver(syncRail).observe(tabsHost, { attributes: true, subtree: true, attributeFilter: ['class'] });
  }
  if (panelEl) {
    new MutationObserver(syncRail).observe(panelEl, { attributes: true, attributeFilter: ['class'] });
  }
  if (tabBadge) {
    new MutationObserver(syncRail).observe(tabBadge, { childList: true, characterData: true, attributes: true, subtree: true });
  }
  syncRail();

  // =========================================================================
  // 3. TELEMETRÍA EN VIVO: NIVEL DE ZOOM (#zoom-pill)
  // =========================================================================
  const zoomPill = $('#zoom-pill');
  let zRaf = 0;
  function actualizarZoomPill() {
    if (!zoomPill || zRaf) return;
    zRaf = requestAnimationFrame(() => {
      zRaf = 0;
      const z = view.getZoom();
      if (Number.isFinite(z)) zoomPill.textContent = `Z ${z.toFixed(1)}`;
    });
  }
  view.on('change:resolution', actualizarZoomPill);
  actualizarZoomPill();

  // =========================================================================
  // 4. NOTIFICACIONES FLOTANTES DE CRISTAL (TOAST STACK)
  // =========================================================================
  const toastStack = $('#toast-stack');
  const msgEl = $('#msg');
  let ultimoToastTxt = '';
  let ultimoToastTs = 0;

  function iconoToast(texto) {
    const t = norm(texto);
    if (/error|inval|no se pudo|sin resultado|sin elemento|sin zona|sin datos/.test(t)) {
      return { cls: 'warn', svg: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>' };
    }
    if (/guardad|actualizad|copiad|exportad|aplicad|activad|encontrad|simulacion|sitio optimo|exposicion/.test(t)) {
      return { cls: 'ok', svg: '<circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/>' };
    }
    if (/ia:|calor|recorriendo|centrado|enfocando/.test(t)) {
      return { cls: 'spark', svg: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>' };
    }
    return { cls: 'info', svg: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>' };
  }

  function mostrarToast(texto) {
    if (!toastStack) return;
    const clean = String(texto || '').trim();
    if (!clean) return;
    const now = Date.now();
    if (clean === ultimoToastTxt && now - ultimoToastTs < 500) return;
    ultimoToastTxt = clean;
    ultimoToastTs = now;

    // Máximo 2 toasts visibles simultáneamente
    while (toastStack.children.length >= 2) {
      toastStack.firstElementChild.remove();
    }
    const { cls, svg } = iconoToast(clean);
    const el = document.createElement('div');
    el.className = `lux-toast ${cls}`;
    el.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${svg}</svg><span>${esc(clean)}</span><i class="toast-bar"></i>`;
    toastStack.appendChild(el);

    const dur = clean.length > 52 ? 4200 : 3200;
    const timer = setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 280);
    }, dur);
    el.addEventListener('click', () => {
      clearTimeout(timer);
      el.classList.add('out');
      setTimeout(() => el.remove(), 220);
    });
  }

  if (msgEl) {
    new MutationObserver(() => {
      if (document.body.classList.contains('mapa-limpio')) return;
      mostrarToast(msgEl.textContent);
    }).observe(msgEl, { childList: true, characterData: true, subtree: true });
  }

  // =========================================================================
  // 5. ONDA SONAR INTERACTIVA AL HACER CLIC EN EL MAPA
  // =========================================================================
  const rippleLayer = $('#map-ripple-layer');
  if (rippleLayer) {
    map.on('singleclick', (ev) => {
      if (document.body.classList.contains('reducir-anim')) return;
      const [x, y] = ev.pixel;
      const r = document.createElement('span');
      r.className = 'map-ripple';
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      rippleLayer.appendChild(r);
      setTimeout(() => r.remove(), 760);
    });
  }

  // =========================================================================
  // 6. BRILLO ESPECULAR DINÁMICO QUE SIGUE AL CURSOR (3D Glass Sheen)
  // =========================================================================
  if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
    let sheenEl = null;
    let sheenX = 0;
    let sheenY = 0;
    let sheenRaf = 0;
    document.addEventListener('pointermove', (e) => {
      if (document.body.classList.contains('reducir-anim')) return;
      const target = e.target && e.target.closest ? e.target.closest('.lux-glass') : null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      sheenEl = target;
      sheenX = e.clientX - rect.left;
      sheenY = e.clientY - rect.top;
      if (sheenRaf) return;
      sheenRaf = requestAnimationFrame(() => {
        sheenRaf = 0;
        if (sheenEl) {
          sheenEl.style.setProperty('--mx', `${Math.round(sheenX)}px`);
          sheenEl.style.setProperty('--my', `${Math.round(sheenY)}px`);
        }
      });
    }, { passive: true });
  }

  // =========================================================================
  // 7. PALETA DE COMANDOS SPOTLIGHT (Ctrl+K / ⌘K)
  // =========================================================================
  const dlgCmdk = $('#dlg-cmdk');
  const inpCmdk = $('#cmdk-input');
  const listCmdk = $('#cmdk-list');
  const btnCmdk = $('#btn-cmdk');
  let cmdkItems = [];
  let cmdkIdx = 0;

  function construirCatalogoComandos() {
    const items = [];
    const add = (grupo, titulo, sub, tag, run, busqExtra = '') => {
      items.push({ grupo, titulo, sub, tag, run, q: norm(`${grupo} ${titulo} ${sub} ${tag} ${busqExtra}`) });
    };

    // Lugares rápidos
    add('Lugares clave', 'Puente del Río Negro (RN 11)', 'Lat -27.42203, Lon -59.00949 · Zoom 13', 'Ir', () => irACoordenada(-27.42203, -59.00949, 13), 'puente rio negro rn11');
    add('Lugares clave', 'Resistencia (Capital del Chaco)', 'Lat -27.4514, Lon -58.9867 · Zoom 12', 'Ir', () => irACoordenada(-27.4514, -58.9867, 12), 'capital chaco resistencia');
    add('Lugares clave', 'Presidencia Roque Sáenz Peña', 'Lat -26.7852, Lon -60.4388 · Zoom 12', 'Ir', () => irACoordenada(-26.7852, -60.4388, 12), 'saenz pena interior');
    add('Lugares clave', 'Vista inicial — Provincia del Chaco', 'Encuadre provincial completo', 'Home', () => $('#btn-home')?.click(), 'chaco reset inicio');

    // Herramientas y módulos de análisis
    add('Herramientas', 'Consulta gráfica por punto (WMS)', 'Clic en el mapa para abrir el Drawer de atributos', 'WMS', () => activar('punto'), 'info click getfeatureinfo');
    add('Herramientas', 'Consulta por rectángulo (BBOX)', 'Arrastrá un área para listar entidades', 'WFS', () => activar('rect'), 'caja area seleccion');
    add('Herramientas', 'Consultar cercanía geodésica', 'Elementos en metros reales alrededor de un punto', 'PostGIS', () => activar('cercania'), 'radio distancia buffer');
    add('Herramientas', 'Medir distancia o área (polígono)', 'Cálculo geodésico sobre el elipsoide', 'Medir', () => activar('medir'), 'regla km hectareas m2');
    add('Herramientas', 'Comparador visual de capas (Swipe)', 'Cortina deslizable entre dos capas o mapas base', 'Swipe', () => toggleSwipe(), 'cortina comparar antes despues');
    add('Herramientas', 'Agregar observación (WFS-T)', 'Dibujá punto, línea o polígono y guardá en PostGIS', 'WFS-T', () => activar('agregar'), 'editar crear punto poligono');

    add('Análisis espacial', 'Simulador de obra RN 11', 'Tramo km 0–172,4 y radio de influencia (1–50 km)', 'SQL', () => activar('simulador'), 'obra poblacion puentes');
    add('Análisis espacial', 'Recorrido animado RN 11', 'Animación sur → norte con hitos y 21 puentes', 'Anim', () => activar('recorrido'), 'viaje animacion ruta 11');
    add('Análisis espacial', 'Impacto de infraestructura', '3 anillos de cobertura poblacional (hospital/escuela)', 'Anillos', () => { setTab('analisis', true); setSubAnalisis('infra'); }, 'salud educacion cobertura');
    add('Análisis espacial', 'Buffer dinámico multi-capa', 'Cruce simultáneo de 7 capas IGN con slider', 'Cruce', () => { setTab('analisis', true); setSubAnalisis('cruce'); }, 'influencia cruzada');
    add('Análisis espacial', 'Mapa de calor — Población Chaco', 'Heatmap ponderado por habitantes (425 loc.)', 'Calor', () => { setTab('analisis', true); setSubAnalisis('heat'); activarMapaCalor('poblacion'); }, 'heatmap densidad habitantes');
    add('Análisis espacial', 'Mapa de calor — Escuelas Chaco', 'Concentración de edificios educativos', 'Calor', () => { setTab('analisis', true); setSubAnalisis('heat'); activarMapaCalor('escuelas'); }, 'heatmap educacion');
    add('Análisis espacial', 'Mapa de calor — Puentes', 'Densidad de puentes en la red vial', 'Calor', () => { setTab('analisis', true); setSubAnalisis('heat'); activarMapaCalor('puentes'); }, 'heatmap puentes');
    add('Análisis espacial', 'Buscador de sitio óptimo (MCDA)', 'Cruce multicriterio rutas + población + agua', 'MCDA', () => { setTab('analisis', true); setSubAnalisis('mcda'); }, 'aptitud terreno seleccion');
    add('Análisis espacial', 'Semáforo de riesgo hídrico', 'Clasificación ALTO / MEDIO / BAJO por cercanía al agua', 'Riesgo', () => { setTab('analisis', true); setSubAnalisis('hidro'); }, 'inundacion agua semaforo');
    add('Análisis espacial', 'Chat espacial con IA (Text-to-Spatial)', 'Consultas en lenguaje natural a PostGIS', 'IA', () => { setTab('ia', true); $('#ia-chat-input')?.focus(); }, 'inteligencia artificial llm');

    // Acciones rápidas & Apariencia
    add('Interfaz y exportación', 'Cambiar tema claro / oscuro', 'Alternar entre Midnight Obsidian y Alabaster Pearl', 'Tema', () => $('#btn-tema')?.click(), 'dark light modo noche');
    add('Interfaz y exportación', 'Modo inmersivo (ocultar interfaz)', 'Despeja el 100% de la pantalla (Esc para salir)', 'UI', () => setMapaLimpio(true), 'mapa limpio ocultar');
    add('Interfaz y exportación', 'Exportar reporte / mapa a PDF', 'Lámina A4 apaisada con norte, escala y leyenda', 'PDF', () => $('#btn-export-pdf')?.click(), 'imprimir lamina');
    add('Interfaz y exportación', 'Configuración del visor', 'Animaciones, formato GMS, caché WFS y preferencias', 'Config', () => $('#btn-config')?.click(), 'ajustes rendimiento');
    add('Interfaz y exportación', 'Limpiar selecciones y mediciones', 'Deja el mapa limpio', 'Limpiar', () => $('#limpiar')?.click(), 'borrar reset');

    // Mapas base
    [
      ['osm', 'Mapa base: OpenStreetMap', 'Cartografía callejera estándar'],
      ['sat', 'Mapa base: Satélite (Esri)', 'Imágenes satelitales de alta resolución'],
      ['topo', 'Mapa base: Topográfico', 'Relieve, curvas y elevaciones'],
      ['dark', 'Mapa base: Carto Oscuro', 'Fondo nocturno para resaltar datos'],
      ['none', 'Ocultar mapa base', 'Solo capas vectoriales/WMS del IGN'],
    ].forEach(([id, tit, sub]) => {
      add('Mapas base', tit, sub, 'Base', () => { setBaseMap(id); msg(id === 'none' ? 'Mapa base oculto' : tit); }, 'fondo tiles');
    });

    // Las 50 capas IGN (con estado en vivo ON/OFF)
    const temaPorId = Object.fromEntries((TEMAS || []).map((t) => [t.id, t.titulo]));
    [...CAPAS].reverse().forEach((c) => {
      const vis = capas[c.id] && capas[c.id].getVisible();
      add(
        'Capas del IGN (alternar visibilidad)',
        c.titulo,
        `${temaPorId[c.tema] || c.tema} · ${c.id}`,
        vis ? 'Activa' : 'Apagada',
        () => {
          const next = !capas[c.id].getVisible();
          capas[c.id].setVisible(next);
          const chk = document.getElementById(`c-${c.id}`);
          if (chk) chk.checked = next;
          actualizarContadores();
          if (renderOrdenCapas) renderOrdenCapas();
          msg(next ? `Capa activada: ${c.titulo}` : `Capa oculta: ${c.titulo}`);
        },
        c.id
      );
    });

    return items;
  }

  function renderCmdk() {
    if (!listCmdk) return;
    const raw = (inpCmdk ? inpCmdk.value : '').trim();
    const q = norm(raw);
    const all = construirCatalogoComandos();
    let filtrados = q
      ? all.filter((it) => it.q.includes(q))
      : all.filter((it) => it.grupo !== 'Capas del IGN (alternar visibilidad)').slice(0, 14).concat(
          all.filter((it) => it.grupo === 'Capas del IGN (alternar visibilidad)' && it.tag === 'Activa').slice(0, 6)
        );

    // Si el usuario escribió texto libre, ofrecer consulta espacial directa con IA
    if (raw.length >= 4) {
      filtrados = [
        {
          grupo: 'Inteligencia espacial',
          titulo: `Preguntar al mapa: "${raw}"`,
          sub: 'Ejecutar en el motor Text-to-Spatial (PostGIS / LLM)',
          tag: 'IA',
          run: () => enviarPreguntaMapa(raw),
        },
        ...filtrados,
      ];
    }

    cmdkItems = filtrados.slice(0, 32);
    cmdkIdx = Math.max(0, Math.min(cmdkIdx, cmdkItems.length - 1));

    if (!cmdkItems.length) {
      listCmdk.innerHTML = '<p class="hint" style="padding:16px;text-align:center">Sin coincidencias. Probá escribir una consulta espacial completa.</p>';
      return;
    }

    let html = '';
    let ultGrupo = '';
    cmdkItems.forEach((it, idx) => {
      if (it.grupo !== ultGrupo) {
        ultGrupo = it.grupo;
        html += `<div class="cmdk-grp">${esc(ultGrupo)}</div>`;
      }
      const badgeCls = it.tag === 'Activa' ? 'cmdk-tag on' : (it.tag === 'IA' ? 'cmdk-tag spark' : 'cmdk-tag');
      html += `<button type="button" class="cmdk-item${idx === cmdkIdx ? ' sel' : ''}" data-cidx="${idx}" role="option" aria-selected="${idx === cmdkIdx}">
        <div class="cmdk-txt"><strong>${esc(it.titulo)}</strong><span>${esc(it.sub)}</span></div>
        <span class="${badgeCls}">${esc(it.tag)}</span>
      </button>`;
    });
    listCmdk.innerHTML = html;
    listCmdk.querySelectorAll('.cmdk-item').forEach((b) => {
      b.addEventListener('click', () => ejecutarCmdk(Number(b.dataset.cidx)));
      b.addEventListener('mouseenter', () => {
        cmdkIdx = Number(b.dataset.cidx);
        actualizarSelCmdk(false);
      });
    });
  }

  function actualizarSelCmdk(scroll = true) {
    if (!listCmdk) return;
    listCmdk.querySelectorAll('.cmdk-item').forEach((b, i) => {
      const on = i === cmdkIdx;
      b.classList.toggle('sel', on);
      b.setAttribute('aria-selected', String(on));
      if (on && scroll) b.scrollIntoView({ block: 'nearest' });
    });
  }

  function ejecutarCmdk(idx) {
    const it = cmdkItems[idx];
    if (!it) return;
    if (dlgCmdk && dlgCmdk.open) dlgCmdk.close();
    try { it.run(); } catch (err) { console.error(err); }
  }

  function abrirCmdk() {
    if (!dlgCmdk) return;
    if (inpCmdk) inpCmdk.value = '';
    cmdkIdx = 0;
    renderCmdk();
    if (!dlgCmdk.open) dlgCmdk.showModal();
    setTimeout(() => inpCmdk?.focus(), 20);
  }

  btnCmdk?.addEventListener('click', abrirCmdk);
  $('#cmdk-close')?.addEventListener('click', () => dlgCmdk?.close());
  dlgCmdk?.addEventListener('click', (e) => { if (e.target === dlgCmdk) dlgCmdk.close(); });
  inpCmdk?.addEventListener('input', () => { cmdkIdx = 0; renderCmdk(); });
  inpCmdk?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdkItems.length) { cmdkIdx = (cmdkIdx + 1) % cmdkItems.length; actualizarSelCmdk(true); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdkItems.length) { cmdkIdx = (cmdkIdx - 1 + cmdkItems.length) % cmdkItems.length; actualizarSelCmdk(true); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ejecutarCmdk(cmdkIdx);
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dlgCmdk && dlgCmdk.open) dlgCmdk.close();
      else abrirCmdk();
    }
  });

  // Exponer utilidades v5
  Object.assign(T, {
    abrirCmdk,
    mostrarToast,
    syncRail,
  });
})();
