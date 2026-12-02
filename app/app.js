(() => {
  'use strict';
  const GS = 'http://127.0.0.1:8080/geoserver';
  const WMS = GS + '/tpi/wms';
  const OWS = GS + '/ows';
  const WS = 'tpi';

  const TEMAS = [
    { id: 'analisis', titulo: 'Análisis RN 11 y edición', open: true },
    { id: 'transporte', titulo: 'Transporte y vialidad', open: true },
    { id: 'hidrografia', titulo: 'Hidrografía', open: true },
    { id: 'limites', titulo: 'Límites y localidades', open: true },
    { id: 'infra', titulo: 'Edificaciones e infraestructura', open: false },
    { id: 'relieve', titulo: 'Relieve y suelos', open: false },
    { id: 'vegetacion', titulo: 'Vegetación y cobertura', open: false },
  ];

  // orden de dibujo: de abajo hacia arriba (polígonos -> líneas -> puntos)
  const CAPAS = [
    { id: 'pais_lim', titulo: 'País (límite nacional)', tema: 'limites', on: false },
    { id: 'provincias', titulo: 'Provincias', tema: 'limites', on: true },
    { id: 'sue_congelado', titulo: 'Suelo congelado', tema: 'relieve', on: false },
    { id: 'sue_consolidado', titulo: 'Suelo consolidado', tema: 'relieve', on: false },
    { id: 'sue_costero', titulo: 'Suelo costero', tema: 'relieve', on: false },
    { id: 'sue_hidromorfologico', titulo: 'Suelo hidromorfológico', tema: 'relieve', on: false },
    { id: 'sue_no_consolidado', titulo: 'Suelo no consolidado', tema: 'relieve', on: false },
    { id: 'veg_arborea', titulo: 'Vegetación arbórea', tema: 'vegetacion', on: false },
    { id: 'veg_arbustiva', titulo: 'Vegetación arbustiva', tema: 'vegetacion', on: false },
    { id: 'veg_cultivos', titulo: 'Cultivos', tema: 'vegetacion', on: false },
    { id: 'veg_hidrofila', titulo: 'Vegetación hidrófila', tema: 'vegetacion', on: false },
    { id: 'veg_suelo_desnudo', titulo: 'Suelo desnudo', tema: 'vegetacion', on: false },
    { id: 'isla', titulo: 'Islas', tema: 'hidrografia', on: false },
    { id: 'ejido', titulo: 'Ejidos urbanos', tema: 'limites', on: false },
    { id: 'espejo_de_agua_hid', titulo: 'Espejos de agua', tema: 'hidrografia', on: true },
    { id: 'r11_buffers', titulo: 'Áreas de influencia RN11 (10 y 20 km)', tema: 'analisis', on: false },
    { id: 'curvas_de_nivel', titulo: 'Curvas de nivel', tema: 'relieve', on: false },
    { id: 'curso_de_agua_hid', titulo: 'Cursos de agua', tema: 'hidrografia', on: true },
    { id: 'muro_embalse', titulo: 'Muros de embalse', tema: 'hidrografia', on: false },
    { id: 'limite_politico_administrativo_lim', titulo: 'Límites político-administrativos', tema: 'limites', on: false },
    { id: 'lneas_de_conduccin_ene', titulo: 'Líneas de conducción eléctrica', tema: 'infra', on: false },
    { id: 'vias_secundarias', titulo: 'Vías secundarias', tema: 'transporte', on: false },
    { id: 'red_ferroviaria', titulo: 'Red ferroviaria', tema: 'transporte', on: false },
    { id: 'red_vial', titulo: 'Red vial', tema: 'transporte', on: true },
    { id: 'r11_chaco', titulo: 'Ruta Nacional 11 (Chaco)', tema: 'analisis', on: true },
    { id: 'puntos_del_terreno', titulo: 'Puntos del terreno', tema: 'relieve', on: false },
    { id: 'puntos_de_alturas_topograficas', titulo: 'Alturas topográficas', tema: 'relieve', on: false },
    { id: 'actividades_agropecuarias', titulo: 'Actividades agropecuarias', tema: 'infra', on: false },
    { id: 'actividades_economicas', titulo: 'Actividades económicas', tema: 'infra', on: false },
    { id: 'complejo_de_energia_ene', titulo: 'Complejos de energía', tema: 'infra', on: false },
    { id: 'obra_de_comunicacin', titulo: 'Obras de comunicación', tema: 'infra', on: false },
    { id: 'otras_edificaciones', titulo: 'Otras edificaciones', tema: 'infra', on: false },
    { id: 'edif_construcciones_turisticas', titulo: 'Construcciones turísticas', tema: 'infra', on: false },
    { id: 'edif_depor_y_esparcimiento', titulo: 'Deporte y esparcimiento', tema: 'infra', on: false },
    { id: 'edif_religiosos', titulo: 'Edificios religiosos', tema: 'infra', on: false },
    { id: 'edificio_publico_ips', titulo: 'Edificios públicos', tema: 'infra', on: false },
    { id: 'edificio_de_seguridad_ips', titulo: 'Edificios de seguridad', tema: 'infra', on: false },
    { id: 'edif_educacion', titulo: 'Edificios de educación', tema: 'infra', on: false },
    { id: 'edificio_de_salud_ips', titulo: 'Edificios de salud', tema: 'infra', on: false },
    { id: 'infraestructura_hidro', titulo: 'Infraestructura hidrográfica', tema: 'hidrografia', on: false },
    { id: 'marcas_y_seales', titulo: 'Marcas y señales', tema: 'transporte', on: false },
    { id: 'sealizaciones', titulo: 'Señalizaciones', tema: 'transporte', on: false },
    { id: 'salvado_de_obstaculo', titulo: 'Salvado de obstáculo', tema: 'transporte', on: false },
    { id: 'obra_portuaria', titulo: 'Obras portuarias', tema: 'transporte', on: false },
    { id: 'estructuras_portuarias', titulo: 'Estructuras portuarias', tema: 'transporte', on: false },
    { id: 'infraestructura_aeroportuaria_punto', titulo: 'Infraestructura aeroportuaria', tema: 'transporte', on: false },
    { id: 'edificios_ferroviarios', titulo: 'Edificios ferroviarios', tema: 'transporte', on: false },
    { id: 'localidades', titulo: 'Localidades', tema: 'limites', on: true },
    { id: 'puente_red_vial_puntos', titulo: 'Puentes', tema: 'transporte', on: true },
    { id: 'observaciones', titulo: 'Observaciones (editable)', tema: 'analisis', on: true },
  ];
  const OCULTAR = /^(_|igds_|cell_name|rotation|group$|geom$|gid$|fuente|operador|dataset|fclass|responsabl|cargo|progreso|t_act|coord$|sp$|datum|ac$|signo|escala$|precisi)/i;

  const $ = (s) => document.querySelector(s);
  const msg = (t) => { $('#msg').textContent = t || ''; };
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const escXml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const norm = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // ---- mapas base ----
  const BASEMAPS = {
    osm: {
      nombre: 'OSM',
      crear: () => new ol.source.OSM({ crossOrigin: 'anonymous' }),
    },
    sat: {
      nombre: 'Satélite',
      crear: () => new ol.source.XYZ({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attributions: 'Tiles © Esri',
        crossOrigin: 'anonymous',
        maxZoom: 19,
      }),
    },
    topo: {
      nombre: 'Topográfico',
      crear: () => new ol.source.XYZ({
        url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
        attributions: '© OpenTopoMap (CC-BY-SA)',
        crossOrigin: 'anonymous',
        maxZoom: 17,
      }),
    },
    dark: {
      nombre: 'Oscuro',
      crear: () => new ol.source.XYZ({
        url: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
        attributions: '© OpenStreetMap · © CARTO',
        crossOrigin: 'anonymous',
        maxZoom: 19,
      }),
    },
  };
  let baseActual = 'osm';
  const base = new ol.layer.Tile({ source: BASEMAPS.osm.crear(), opacity: 0.6, zIndex: 0 });
  const capas = {};
  let ordenCapas = CAPAS.map((c) => c.id); // índice 0 = abajo (fondo), último = arriba (encima)
  CAPAS.forEach((c, idx) => {
    capas[c.id] = new ol.layer.Image({
      visible: c.on,
      zIndex: idx + 1,
      source: new ol.source.ImageWMS({ url: WMS, params: { LAYERS: `${WS}:${c.id}`, TILED: false, FORMAT: 'image/png', TRANSPARENT: true }, ratio: 1, serverType: 'geoserver', crossOrigin: 'anonymous' }),
    });
  });
  function aplicarOrdenCapas() {
    ordenCapas.forEach((id, idx) => {
      if (capas[id]) capas[id].setZIndex(idx + 1);
    });
    if (typeof renderCapasActivas === 'function') renderCapasActivas();
    if (window.__tpi && window.__tpi.onCapasChange) window.__tpi.onCapasChange();
  }
  const sel = new ol.source.Vector();
  const selLayer = new ol.layer.Vector({
    source: sel,
    zIndex: 1000,
    style: new ol.style.Style({
      stroke: new ol.style.Stroke({ color: '#ffd400', width: 4 }),
      fill: new ol.style.Fill({ color: 'rgba(255,212,0,.25)' }),
      image: new ol.style.Circle({ radius: 8, fill: new ol.style.Fill({ color: 'rgba(255,212,0,.5)' }), stroke: new ol.style.Stroke({ color: '#b38f00', width: 3 }) }),
    }),
  });
  const med = new ol.source.Vector();
  const medLayer = new ol.layer.Vector({
    source: med,
    zIndex: 1001,
    style: new ol.style.Style({
      stroke: new ol.style.Stroke({ color: '#c2185b', width: 3, lineDash: [8, 6] }),
      fill: new ol.style.Fill({ color: 'rgba(194,24,91,.18)' }),
      image: new ol.style.Circle({ radius: 4, fill: new ol.style.Fill({ color: '#c2185b' }) }),
    }),
  });
  const editSrc = new ol.source.Vector();
  const editLayer = new ol.layer.Vector({
    source: editSrc,
    zIndex: 1002,
    style: new ol.style.Style({
      stroke: new ol.style.Stroke({ color: '#0ea5e9', width: 3, lineDash: [6, 4] }),
      fill: new ol.style.Fill({ color: 'rgba(14,165,233,.2)' }),
      image: new ol.style.Circle({ radius: 8, fill: new ol.style.Fill({ color: '#0ea5e9' }), stroke: new ol.style.Stroke({ color: '#fff', width: 2 }) }),
    }),
  });
  const recSrc = new ol.source.Vector();
  const recLayer = new ol.layer.Vector({
    source: recSrc,
    zIndex: 1003,
    style: new ol.style.Style({
      image: new ol.style.Circle({ radius: 9, fill: new ol.style.Fill({ color: '#dc2626' }), stroke: new ol.style.Stroke({ color: '#ffffff', width: 3 }) }),
    }),
  });
  const view = new ol.View({ center: ol.proj.fromLonLat([-59.9, -26.6]), zoom: 7, minZoom: 3, maxZoom: 19 });
  const map = new ol.Map({
    target: 'mapa',
    layers: [base, ...CAPAS.map((c) => capas[c.id]), selLayer, medLayer, editLayer, recLayer],
    view,
    loadTilesWhileAnimating: false,
    loadTilesWhileInteracting: false,
    controls: ol.control.defaults.defaults({ zoom: false }).extend([new ol.control.ScaleLine({ units: 'metric', bar: true, steps: 4, text: false, minWidth: 100 })]),
  });

  const EXTENT_CHACO = ol.proj.transformExtent([-62.8, -29.2, -57.8, -24.2], 'EPSG:4326', view.getProjection());
  function irVistaInicial(animar) {
    view.fit(EXTENT_CHACO, { size: map.getSize(), padding: [60, 40, 50, 40], duration: animar ? 350 : 0 });
  }
  irVistaInicial(false);

  // ---- tema claro / oscuro manual ----
  function temaOscuroActivo() {
    const t = document.documentElement.dataset.theme;
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function setTheme(modo) {
    if (modo === 'dark' || modo === 'light') {
      document.documentElement.dataset.theme = modo;
      try { localStorage.setItem('tpi-theme', modo); } catch (e) { /* ignorar */ }
    } else {
      delete document.documentElement.dataset.theme;
      try { localStorage.removeItem('tpi-theme'); } catch (e) { /* ignorar */ }
    }
  }
  try {
    const savedTheme = localStorage.getItem('tpi-theme');
    if (savedTheme === 'dark' || savedTheme === 'light') document.documentElement.dataset.theme = savedTheme;
  } catch (e) { /* ignorar */ }
  const btnTema = $('#btn-tema');
  if (btnTema) {
    btnTema.addEventListener('click', () => {
      const next = temaOscuroActivo() ? 'light' : 'dark';
      setTheme(next);
      msg(next === 'dark' ? 'Tema oscuro activado' : 'Tema claro activado');
    });
  }

  // ---- panel lateral colapsable y pestañas ----
  const panelEl = $('#panel');
  const btnPanel = $('#btn-panel');
  function togglePanel(abrir) {
    if (!panelEl) return;
    const colapsado = typeof abrir === 'boolean' ? !abrir : !panelEl.classList.contains('colapsado');
    panelEl.classList.toggle('colapsado', colapsado);
    document.body.classList.toggle('panel-cerrado', colapsado);
    if (btnPanel) btnPanel.setAttribute('aria-expanded', String(!colapsado));
  }
  if (btnPanel) btnPanel.addEventListener('click', () => togglePanel());

  function setTab(id, abrirPanel = true) {
    document.querySelectorAll('.panel-tabs .tab').forEach((b) => {
      const on = b.dataset.tab === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === id));
    if (abrirPanel) togglePanel(true);
  }
  document.querySelectorAll('.panel-tabs .tab').forEach((b) => {
    b.addEventListener('click', () => setTab(b.dataset.tab, true));
  });

  function setSubAnalisis(sub) {
    document.querySelectorAll('[data-sub]').forEach((b) => b.classList.toggle('on', b.dataset.sub === sub));
    const secs = { sim: '#sim-sec', rec: '#rec-sec', infra: '#infra-sec', cruce: '#cruce-sec', heat: '#heat-sec', mcda: '#mcda-sec', hidro: '#hidro-sec' };
    Object.entries(secs).forEach(([k, s]) => {
      const el = $(s);
      if (el) el.classList.toggle('oculto', k !== sub);
    });
  }
  document.querySelectorAll('[data-sub]').forEach((b) => {
    b.addEventListener('click', () => {
      const sub = b.dataset.sub;
      setSubAnalisis(sub);
      if (sub === 'sim') activar('simulador');
      else if (sub === 'rec') activar('recorrido');
      else activar('nav');
    });
  });

  function actualizarBadgeResultados(n) {
    const b = $('#badge-res');
    if (!b) return;
    b.textContent = String(n);
    b.classList.toggle('oculto', !n);
  }

  // ---- controles rápidos (zoom, home, fullscreen, mapa base) ----
  const btnZoomIn = $('#btn-zoom-in');
  const btnZoomOut = $('#btn-zoom-out');
  const btnHome = $('#btn-home');
  const btnFs = $('#btn-fullscreen');
  if (btnZoomIn) btnZoomIn.addEventListener('click', () => view.animate({ zoom: Math.min(view.getMaxZoom() || 19, (view.getZoom() || 7) + 1), duration: 200 }));
  if (btnZoomOut) btnZoomOut.addEventListener('click', () => view.animate({ zoom: Math.max(view.getMinZoom() || 3, (view.getZoom() || 7) - 1), duration: 200 }));
  if (btnHome) btnHome.addEventListener('click', () => { irVistaInicial(true); msg('Vista inicial (Chaco)'); });
  if (btnFs) {
    btnFs.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => {
      const fs = !!document.fullscreenElement;
      btnFs.classList.toggle('on', fs);
      const ent = btnFs.querySelector('.ic-fs-enter');
      const ex = btnFs.querySelector('.ic-fs-exit');
      if (ent) ent.classList.toggle('oculto', fs);
      if (ex) ex.classList.toggle('oculto', !fs);
    });
  }

  const btnBasemap = $('#btn-basemap');
  const basemapMenu = $('#basemap-menu');
  const baseOpacityInp = $('#base-opacity');
  const baseOpVal = $('#base-op-val');
  const baseNombreEl = $('#base-nombre');
  function setBaseMap(id) {
    if (id === 'none') {
      base.setVisible(false);
      if ($('#chk-base')) $('#chk-base').checked = false;
      if (baseNombreEl) baseNombreEl.textContent = 'Apagado';
    } else if (BASEMAPS[id]) {
      baseActual = id;
      base.setSource(BASEMAPS[id].crear());
      base.setVisible(true);
      if ($('#chk-base')) $('#chk-base').checked = true;
      if (baseNombreEl) baseNombreEl.textContent = BASEMAPS[id].nombre;
    }
    document.querySelectorAll('#basemap-opts .bm-opt').forEach((b) => {
      b.classList.toggle('on', b.dataset.base === (base.getVisible() ? baseActual : 'none'));
    });
  }
  if (btnBasemap && basemapMenu) {
    btnBasemap.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = basemapMenu.classList.toggle('oculto') === false;
      btnBasemap.classList.toggle('on', open);
      btnBasemap.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!basemapMenu.classList.contains('oculto') && !basemapMenu.contains(e.target) && e.target !== btnBasemap && !btnBasemap.contains(e.target)) {
        basemapMenu.classList.add('oculto');
        btnBasemap.classList.remove('on');
        btnBasemap.setAttribute('aria-expanded', 'false');
      }
    });
  }
  document.querySelectorAll('#basemap-opts .bm-opt').forEach((b) => {
    b.addEventListener('click', () => {
      setBaseMap(b.dataset.base);
      msg(b.dataset.base === 'none' ? 'Mapa base oculto' : `Mapa base: ${BASEMAPS[b.dataset.base].nombre}`);
    });
  });
  if (baseOpacityInp) {
    baseOpacityInp.addEventListener('input', () => {
      const v = Number(baseOpacityInp.value);
      base.setOpacity(v / 100);
      if (baseOpVal) baseOpVal.textContent = `${v}%`;
    });
  }

  // ---- panel de capas agrupadas por tema + filtro + opacidad + leyenda ----
  const CAPA_POR_ID = Object.fromEntries(CAPAS.map((c) => [c.id, c]));
  const contCapas = $('#capas');
  const activasBarEl = $('#capas-activas-bar');
  const gruposDom = [];

  async function verElementosVisibles(id) {
    const c = CAPA_POR_ID[id];
    if (!c) return;
    const ext4326 = ol.proj.transformExtent(view.calculateExtent(map.getSize()), view.getProjection(), 'EPSG:4326');
    const [x1, y1, x2, y2] = ext4326;
    sel.clear();
    msg(`Cargando elementos visibles de ${c.titulo}…`);
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:${c.id}&count=100&outputFormat=application/json` +
      `&srsName=EPSG:4326&cql_filter=${encodeURIComponent(`BBOX(geom,${x1},${y1},${x2},${y2},'EPSG:4326')`)}`;
    try {
      const j = await (await fetch(u)).json();
      const feats = (j.features && j.features.length)
        ? new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() })
        : [];
      const grupos = feats.length ? [{ capa: c, features: feats, total: j.numberMatched }] : [];
      mostrar(grupos, `vista actual (${c.titulo})`);
    } catch (err) {
      msg(`Error al consultar elementos de ${c.titulo}`);
      console.error(err);
    }
  }

  function renderCapasActivas() {
    if (!activasBarEl) return;
    const activas = [...ordenCapas].reverse().filter((id) => capas[id] && capas[id].getVisible());
    activasBarEl.innerHTML = '';
    if (!activas.length) {
      activasBarEl.innerHTML = '<span class="hint">Ninguna capa activa.</span>';
      return;
    }
    activas.forEach((id) => {
      const c = CAPA_POR_ID[id];
      const chip = document.createElement('span');
      chip.className = 'chip-capa';
      chip.dataset.id = id;
      chip.innerHTML = `<button type="button" class="chip-ver" title="Ver elementos visibles de ${esc(c.titulo)} en el mapa">${esc(c.titulo)}</button><button type="button" class="chip-off" title="Ocultar ${esc(c.titulo)}" aria-label="Ocultar ${esc(c.titulo)}">×</button>`;
      chip.querySelector('.chip-ver').addEventListener('click', () => verElementosVisibles(id));
      chip.querySelector('.chip-off').addEventListener('click', () => {
        capas[id].setVisible(false);
        const chkTema = document.getElementById(`c-${id}`);
        if (chkTema) chkTema.checked = false;
        actualizarContadores();
        if (typeof renderOrdenCapas === 'function') renderOrdenCapas();
      });
      activasBarEl.appendChild(chip);
    });
  }

  function actualizarContadores() {
    let totalActivas = 0;
    gruposDom.forEach(({ det, items }) => {
      const act = items.filter((it) => capas[it.capa.id].getVisible()).length;
      totalActivas += act;
      det.querySelector('.t-cnt').textContent = `${act}/${items.length}`;
      const btnT = det.querySelector('.t-toggle');
      if (btnT) {
        btnT.textContent = act > 0 ? 'Ocultar' : 'Activar';
        btnT.title = act > 0 ? 'Desactivar todas las capas de esta categoría' : 'Activar todas las capas de esta categoría';
        btnT.classList.toggle('activo', act > 0);
      }
    });
    const resEl = $('#capas-resumen');
    if (resEl) resEl.textContent = `${totalActivas} activas`;
    renderCapasActivas();
    if (window.__tpi && window.__tpi.onCapasChange) window.__tpi.onCapasChange();
  }
  function setVisibilidadCapas(modo) {
    CAPAS.forEach((c) => {
      const vis = modo === 'todas' ? true : (modo === 'ninguna' ? false : !!c.on);
      capas[c.id].setVisible(vis);
      const chk = document.getElementById(`c-${c.id}`);
      if (chk) chk.checked = vis;
    });
    actualizarContadores();
    if (typeof renderOrdenCapas === 'function') renderOrdenCapas();
    msg(modo === 'todas'
      ? `Todas las capas activadas (${CAPAS.length})`
      : (modo === 'ninguna' ? 'Todas las capas desactivadas' : 'Capas restauradas a la selección inicial'));
  }
  $('#btn-capas-todas')?.addEventListener('click', () => setVisibilidadCapas('todas'));
  $('#btn-capas-ninguna')?.addEventListener('click', () => setVisibilidadCapas('ninguna'));
  $('#btn-capas-iniciales')?.addEventListener('click', () => setVisibilidadCapas('iniciales'));

  TEMAS.forEach((t) => {
    const lista = [...CAPAS].reverse().filter((c) => c.tema === t.id);
    if (!lista.length) return;
    const det = document.createElement('details');
    det.className = 'tema';
    det.open = !!t.open;
    det.dataset.defOpen = t.open ? '1' : '';
    det.innerHTML = `<summary><span class="t-nom">${esc(t.titulo)}</span><button type="button" class="t-toggle" title="Desactivar todas las capas de esta categoría">Ocultar</button><span class="t-cnt"></span></summary><ul></ul>`;
    const ul = det.querySelector('ul');
    const items = [];
    det.querySelector('.t-toggle').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const hayActiva = items.some((it) => capas[it.capa.id].getVisible());
      const nuevoEstado = !hayActiva;
      items.forEach(({ capa }) => {
        capas[capa.id].setVisible(nuevoEstado);
        const chk = document.getElementById(`c-${capa.id}`);
        if (chk) chk.checked = nuevoEstado;
      });
      actualizarContadores();
      if (typeof renderOrdenCapas === 'function') renderOrdenCapas();
      msg(nuevoEstado ? `Categoría "${t.titulo}" activada (${items.length})` : `Categoría "${t.titulo}" desactivada`);
    });
    lista.forEach((c) => {
      const li = document.createElement('li');
      li.dataset.id = c.id;
      li.dataset.busq = norm(`${c.titulo} ${c.id} ${t.titulo}`);
      li.innerHTML = `<div class="fila"><input type="checkbox" id="c-${c.id}" ${c.on ? 'checked' : ''}>
        <label for="c-${c.id}">${esc(c.titulo)}</label>
        <div class="fila-ops"><button type="button" class="tabb" title="Ver tabla SQL de entidades y exportar">Tabla</button>
        <button type="button" class="verb" title="Ver elementos visibles en el mapa">Ver</button>
        <button type="button" class="opb" title="Ajustar opacidad de la capa">100%</button>
        <button type="button" class="leyb" title="Mostrar la leyenda">Leyenda</button></div></div>
        <div class="op-box"><input type="range" min="10" max="100" step="5" value="100" aria-label="Opacidad de ${esc(c.titulo)}"><span>100%</span></div>
        <div class="ley"></div>`;
      ul.appendChild(li);
      li.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
        capas[c.id].setVisible(e.target.checked);
        actualizarContadores();
      });
      li.querySelector('.tabb').addEventListener('click', () => {
        if (window.__tpi && window.__tpi.abrirTablaCapa) window.__tpi.abrirTablaCapa(c.id);
      });
      li.querySelector('.verb').addEventListener('click', () => verElementosVisibles(c.id));
      const opBtn = li.querySelector('.opb');
      const opBox = li.querySelector('.op-box');
      const opRange = opBox.querySelector('input');
      const opSpan = opBox.querySelector('span');
      opBtn.addEventListener('click', () => {
        const open = opBox.classList.toggle('open');
        opBtn.classList.toggle('on', open);
      });
      opRange.addEventListener('input', () => {
        const v = Number(opRange.value);
        capas[c.id].setOpacity(v / 100);
        opSpan.textContent = `${v}%`;
        opBtn.textContent = `${v}%`;
      });
      const ley = li.querySelector('.ley');
      const leyBtn = li.querySelector('.leyb');
      leyBtn.addEventListener('click', () => {
        const open = ley.classList.toggle('open');
        leyBtn.classList.toggle('on', open);
        if (open) refrescarLeyenda(c.id, ley);
      });
      items.push({ capa: c, li });
    });
    contCapas.appendChild(det);
    gruposDom.push({ tema: t, det, items });
  });
  actualizarContadores();

  const filtroCapas = $('#filtro-capas');
  if (filtroCapas) {
    let filtroTimer = null;
    filtroCapas.addEventListener('input', () => {
      clearTimeout(filtroTimer);
      filtroTimer = setTimeout(() => {
        const q = norm(filtroCapas.value.trim());
        gruposDom.forEach(({ det, items }) => {
          let visibles = 0;
          items.forEach(({ li }) => {
            const ok = !q || li.dataset.busq.includes(q);
            li.classList.toggle('oculto', !ok);
            if (ok) visibles++;
          });
          det.classList.toggle('oculto', visibles === 0);
          det.open = q ? visibles > 0 : det.dataset.defOpen === '1';
        });
      }, 110);
    });
  }

  function urlLeyenda(id) {
    const res = view.getResolution();
    const escala = Math.round(res * 96 / 0.0254 * Math.cos(ol.proj.toLonLat(view.getCenter())[1] * Math.PI / 180));
    return `${WMS}?service=WMS&version=1.1.0&request=GetLegendGraphic&format=image/png&width=18&height=18&layer=${WS}:${id}` +
      `&legend_options=fontAntiAliasing:true;forceLabels:on&scale=${escala}`;
  }
  function refrescarLeyenda(id, cont) { cont.innerHTML = `<img alt="Leyenda de ${esc(id)}" src="${urlLeyenda(id)}" loading="lazy">`; }
  let leyResTimer = null;
  view.on('change:resolution', () => {
    clearTimeout(leyResTimer);
    leyResTimer = setTimeout(() => {
      document.querySelectorAll('#capas .ley.open').forEach((el) => {
        const li = el.closest('li');
        if (li && li.dataset.id) refrescarLeyenda(li.dataset.id, el);
      });
    }, 260);
  });
  $('#chk-base').addEventListener('change', (e) => {
    if (e.target.checked) setBaseMap(baseActual || 'osm');
    else setBaseMap('none');
  });

  // ---- interfaz de superposición / orden de capas (zIndex + drag & drop) ----
  const listaOrdenEl = $('#lista-orden');
  const chkSoloVis = $('#orden-solo-vis');
  const btnTodasVis = $('#btn-todas-vis');
  const btnResetOrden = $('#btn-reset-orden');

  function setSubCapas(sub) {
    document.querySelectorAll('[data-capas-sub]').forEach((b) => b.classList.toggle('on', b.dataset.capasSub === sub));
    const secTemas = $('#capas-temas-sec');
    const secOrden = $('#capas-orden-sec');
    if (secTemas) secTemas.classList.toggle('oculto', sub !== 'temas');
    if (secOrden) secOrden.classList.toggle('oculto', sub !== 'orden');
    if (sub === 'orden') renderOrdenCapas();
  }
  document.querySelectorAll('[data-capas-sub]').forEach((b) => {
    b.addEventListener('click', () => setSubCapas(b.dataset.capasSub));
  });

  function actualizarBtnTodas() {
    if (!btnTodasVis) return;
    const todasOn = CAPAS.every((c) => capas[c.id].getVisible());
    btnTodasVis.textContent = todasOn ? 'Iniciales' : 'Todas';
    btnTodasVis.title = todasOn ? 'Volver a las capas visibles por defecto' : 'Hacer visibles todas las capas';
  }

  function moverCapa(id, accion) {
    const idx = ordenCapas.indexOf(id);
    if (idx === -1) return;
    const soloVis = chkSoloVis && chkSoloVis.checked;
    if (accion === 'top') {
      ordenCapas.splice(idx, 1);
      ordenCapas.push(id);
    } else if (accion === 'bottom') {
      ordenCapas.splice(idx, 1);
      ordenCapas.unshift(id);
    } else if (accion === 'up') {
      let target = idx + 1;
      if (soloVis) {
        while (target < ordenCapas.length && !capas[ordenCapas[target]].getVisible()) target++;
      }
      if (target >= ordenCapas.length) return;
      ordenCapas.splice(idx, 1);
      ordenCapas.splice(target, 0, id);
    } else if (accion === 'down') {
      let target = idx - 1;
      if (soloVis) {
        while (target >= 0 && !capas[ordenCapas[target]].getVisible()) target--;
      }
      if (target < 0) return;
      ordenCapas.splice(idx, 1);
      ordenCapas.splice(target, 0, id);
    }
    aplicarOrdenCapas();
    renderOrdenCapas();
    const nom = CAPA_POR_ID[id] ? CAPA_POR_ID[id].titulo : id;
    msg(`Orden actualizado: ${nom}`);
  }

  function reordenarCapaSobre(dragId, targetId) {
    if (!dragId || !targetId || dragId === targetId) return;
    const fromIdx = ordenCapas.indexOf(dragId);
    const toIdx = ordenCapas.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ordenCapas.splice(fromIdx, 1);
    const newToIdx = ordenCapas.indexOf(targetId);
    // La lista visual está invertida (arriba = mayor zIndex): soltar sobre target pone drag encima si venía de abajo, o debajo si venía de arriba
    const insertAt = fromIdx < toIdx ? newToIdx + 1 : newToIdx;
    ordenCapas.splice(insertAt, 0, dragId);
    aplicarOrdenCapas();
    renderOrdenCapas();
    const nom = CAPA_POR_ID[dragId] ? CAPA_POR_ID[dragId].titulo : dragId;
    msg(`Superposición actualizada: ${nom}`);
  }

  let dragCapaId = null;
  function renderOrdenCapas() {
    if (!listaOrdenEl) return;
    actualizarBtnTodas();
    const soloVis = chkSoloVis && chkSoloVis.checked;
    // De arriba hacia abajo: mayor zIndex primero
    const visiblesTopDown = [...ordenCapas].reverse().filter((id) => !soloVis || capas[id].getVisible());
    listaOrdenEl.innerHTML = '';
    if (!visiblesTopDown.length) {
      listaOrdenEl.innerHTML = '<li class="hint">No hay capas visibles. Activá alguna capa o destildá "Solo visibles".</li>';
      return;
    }
    visiblesTopDown.forEach((id, pos) => {
      const c = CAPA_POR_ID[id];
      const vis = capas[id].getVisible();
      const li = document.createElement('li');
      li.className = 'ord-item' + (vis ? '' : ' apagada');
      li.draggable = true;
      li.dataset.id = id;
      const esPrimero = pos === 0;
      const esUltimo = pos === visiblesTopDown.length - 1;
      li.innerHTML = `<span class="ord-grip" title="Arrastrar para reordenar">⋮⋮</span>
        <span class="ord-pos">${pos + 1}</span>
        <input type="checkbox" ${vis ? 'checked' : ''} aria-label="Visibilidad de ${esc(c.titulo)}">
        <span class="ord-nom" title="${esc(c.titulo)}">${esc(c.titulo)}</span>
        <div class="ord-btns">
          <button type="button" data-act="top" title="Traer al frente (encima de todo)" ${esPrimero ? 'disabled' : ''}>⤒</button>
          <button type="button" data-act="up" title="Subir un nivel" ${esPrimero ? 'disabled' : ''}>▲</button>
          <button type="button" data-act="down" title="Bajar un nivel" ${esUltimo ? 'disabled' : ''}>▼</button>
          <button type="button" data-act="bottom" title="Enviar al fondo (debajo de todo)" ${esUltimo ? 'disabled' : ''}>⤓</button>
        </div>`;
      li.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
        capas[id].setVisible(e.target.checked);
        const chkTema = document.getElementById(`c-${id}`);
        if (chkTema) chkTema.checked = e.target.checked;
        actualizarContadores();
        renderOrdenCapas();
      });
      li.querySelector('.ord-nom').addEventListener('click', () => verElementosVisibles(id));
      li.querySelectorAll('.ord-btns button').forEach((b) => {
        b.addEventListener('click', () => moverCapa(id, b.dataset.act));
      });
      li.addEventListener('dragstart', (e) => {
        dragCapaId = id;
        li.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        }
      });
      li.addEventListener('dragend', () => {
        dragCapaId = null;
        li.classList.remove('dragging');
        listaOrdenEl.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
      });
      li.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (dragCapaId && dragCapaId !== id) li.classList.add('drag-over');
      });
      li.addEventListener('dragleave', () => li.classList.remove('drag-over'));
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        li.classList.remove('drag-over');
        const from = dragCapaId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        reordenarCapaSobre(from, id);
      });
      listaOrdenEl.appendChild(li);
    });
  }

  if (chkSoloVis) chkSoloVis.addEventListener('change', renderOrdenCapas);
  if (btnTodasVis) {
    btnTodasVis.addEventListener('click', () => {
      const todasOn = CAPAS.every((c) => capas[c.id].getVisible());
      setVisibilidadCapas(todasOn ? 'iniciales' : 'todas');
    });
  }
  $('#btn-ninguna-vis')?.addEventListener('click', () => setVisibilidadCapas('ninguna'));
  if (btnResetOrden) {
    btnResetOrden.addEventListener('click', () => {
      ordenCapas = CAPAS.map((c) => c.id);
      aplicarOrdenCapas();
      renderOrdenCapas();
      msg('Orden de superposición restablecido');
    });
  }
  renderOrdenCapas();

  // ---- escala y coordenadas (con rAF throttle + soporte GMS) ----
  let coordFmt = 'dec';
  function aGms(val, pos, neg) {
    const hem = val >= 0 ? pos : neg;
    const abs = Math.abs(val);
    const d = Math.floor(abs);
    const mFull = (abs - d) * 60;
    const m = Math.floor(mFull);
    const s = ((mFull - m) * 60).toFixed(1).padStart(4, '0');
    return `${d}°${String(m).padStart(2, '0')}'${s}"${hem}`;
  }
  let escalaRaf = 0;
  function actualizarEscala() {
    if (escalaRaf) return;
    escalaRaf = requestAnimationFrame(() => {
      escalaRaf = 0;
      const lat = ol.proj.toLonLat(view.getCenter())[1];
      const e = view.getResolution() * 96 / 0.0254 * Math.cos(lat * Math.PI / 180);
      $('#escala').textContent = 'Escala 1:' + Math.round(e).toLocaleString('es-AR');
    });
  }
  view.on('change:resolution', actualizarEscala); view.on('change:center', actualizarEscala); actualizarEscala();
  let ptrRaf = 0;
  let ultCoord = null;
  map.on('pointermove', (ev) => {
    ultCoord = ev.coordinate;
    if (ptrRaf) return;
    ptrRaf = requestAnimationFrame(() => {
      ptrRaf = 0;
      if (!ultCoord) return;
      const [x, y] = ol.proj.toLonLat(ultCoord);
      $('#coord').textContent = coordFmt === 'gms'
        ? `${aGms(y, 'N', 'S')}  ${aGms(x, 'E', 'O')}`
        : `Lat ${y.toFixed(5)}  Lon ${x.toFixed(5)}`;
    });
  });

  // ---- herramientas ----
  let herramienta = 'nav';
  let interaccion = null;
  const botones = document.querySelectorAll('#tools button[data-tool]');
  function activar(t) {
    herramienta = t;
    botones.forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    if (interaccion) { map.removeInteraction(interaccion); interaccion = null; }
    const tipog = document.getElementById('tipog');
    if (tipog && t !== 'agregar') tipog.style.display = 'none';
    const medSel = document.getElementById('medir-modo');
    if (medSel && t !== 'medir') medSel.style.display = 'none';
    map.getTargetElement().style.cursor = t === 'nav' ? '' : 'crosshair';
    if (t === 'rect') { interaccion = new ol.interaction.DragBox({ condition: ol.events.condition.always }); interaccion.on('boxend', () => consultaRect(interaccion.getGeometry())); }
    if (t === 'medir') { prepararMedicion(); }
    if (t === 'agregar') { prepararAlta(); }
    if (t === 'simulador') { setTab('analisis', true); setSubAnalisis('sim'); }
    if (t === 'recorrido') { setTab('analisis', true); setSubAnalisis('rec'); }
    if (t !== 'recorrido' && typeof detenerRecorrido === 'function') detenerRecorrido(false);
    if (t === 'simulador' || t === 'recorrido') { map.getTargetElement().style.cursor = ''; }
    if (t === 'recorrido' && typeof prepararRecorrido === 'function') prepararRecorrido();
    if (interaccion) map.addInteraction(interaccion);
    msg({ nav: '', punto: 'Hacé clic sobre el mapa', rect: 'Mantené apretado y arrastrá para dibujar el rectángulo', medir: 'Clic para cada vértice, doble clic para terminar', cercania: 'Hacé clic en el mapa para consultar cercanía en metros reales', simulador: 'Elegí el tramo de la RN 11 y el radio (1 a 50 km) y hacé clic en Simular obra', recorrido: 'Usá Iniciar / Pausar / Salir para recorrer la RN 11 de sur a norte', agregar: 'Elegí la geometría y dibujá' }[t]);
  }
  botones.forEach((b) => b.addEventListener('click', () => activar(b.dataset.tool)));
  $('#limpiar').addEventListener('click', () => { sel.clear(); med.clear(); limpiarEdicionGeom(); editando = null; $('#res').innerHTML = '<p class="hint">Sin resultados.</p>'; actualizarBadgeResultados(0); const rl = $('#res-loc'); if (rl) rl.innerHTML = ''; const sr = $('#sim-resumen'); if (sr) sr.innerHTML = ''; document.querySelectorAll('.medida').forEach((e) => e.remove()); msg(''); });

  // ---- selector de capa a consultar ----
  const selConsulta = $('#capa-consulta');
  if (selConsulta) {
    selConsulta.add(new Option('Todas las visibles', '__visibles__'));
    TEMAS.forEach((t) => {
      const lista = [...CAPAS].reverse().filter((c) => c.tema === t.id);
      if (!lista.length) return;
      const og = document.createElement('optgroup');
      og.label = t.titulo;
      lista.forEach((c) => og.appendChild(new Option(c.titulo, c.id)));
      selConsulta.appendChild(og);
    });
  }
  function capasAConsultar() {
    const v = selConsulta ? selConsulta.value : '__visibles__';
    if (!v || v === '__visibles__') return CAPAS.filter((c) => capas[c.id].getVisible());
    const c = CAPAS.find((x) => x.id === v);
    return c ? [c] : [];
  }

  // ---- consulta por punto (WMS GetFeatureInfo) ----
  function projDeGeoJSON(j, def) {
    const n = j && j.crs && j.crs.properties && j.crs.properties.name;
    const m = n && String(n).match(/EPSG::?(\d+)/i);
    return m ? `EPSG:${m[1]}` : def;
  }
  map.on('singleclick', async (ev) => {
    if (herramienta === 'cercania') {
      const [lon, lat] = ol.proj.toLonLat(ev.coordinate);
      consultarCercania(lon, lat);
      return;
    }
    if (herramienta !== 'punto') return;
    const objetivos = capasAConsultar();
    if (!objetivos.length) { msg('No hay capas activas'); return; }
    sel.clear(); msg('Consultando…');
    const res = view.getResolution();
    const grupos = [];
    await Promise.all(objetivos.map(async (c) => {
      const url = capas[c.id].getSource().getFeatureInfoUrl(ev.coordinate, res, view.getProjection(), { INFO_FORMAT: 'application/json', FEATURE_COUNT: 10, BUFFER: 8 });
      try {
        const j = await (await fetch(url)).json();
        if (j.features && j.features.length) grupos.push({ capa: c, features: new ol.format.GeoJSON().readFeatures(j, { dataProjection: projDeGeoJSON(j, view.getProjection()), featureProjection: view.getProjection() }) });
      } catch (e) { /* capa sin respuesta */ }
    }));
    mostrar(grupos, 'punto');
  });

  // ---- consulta por rectángulo (WFS GetFeature + BBOX) ----
  async function consultaRect(geom) {
    const [x1, y1, x2, y2] = ol.proj.transformExtent(geom.getExtent(), view.getProjection(), 'EPSG:4326');
    const objetivos = capasAConsultar();
    if (!objetivos.length) { msg('No hay capas activas'); return; }
    sel.clear(); msg('Consultando…');
    const grupos = [];
    await Promise.all(objetivos.map(async (c) => {
      const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:${c.id}&count=100&outputFormat=application/json` +
        `&srsName=EPSG:4326&cql_filter=${encodeURIComponent(`BBOX(geom,${x1},${y1},${x2},${y2},'EPSG:4326')`)}`;
      try {
        const j = await (await fetch(u)).json();
        if (j.features && j.features.length) grupos.push({ capa: c, features: new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() }), total: j.numberMatched });
      } catch (e) { /* ignorar */ }
    }));
    mostrar(grupos, 'rectángulo');
  }

  function mostrar(grupos, modo) {
    const cont = $('#res'); cont.innerHTML = '';
    const orden = ordenCapas;
    grupos.sort((a, b) => orden.indexOf(b.capa.id) - orden.indexOf(a.capa.id));
    let n = 0;
    grupos.forEach((g) => {
      const d = document.createElement('div'); d.className = 'grp';
      d.innerHTML = `<h4>${esc(g.capa.titulo)} (${g.total && g.total > g.features.length ? g.features.length + ' de ' + g.total : g.features.length})</h4>`;
      g.features.forEach((f, i) => {
        f.set('_capa_id', g.capa.id);
        f.set('_capa_titulo', g.capa.titulo);
        n++; sel.addFeature(f);
        const p = f.getProperties();
        const filas = Object.keys(p).filter((k) => k !== f.getGeometryName() && !OCULTAR.test(k) && p[k] !== null && p[k] !== '').map((k) => `<tr><td>${esc(k)}</td><td>${esc(p[k])}</td></tr>`).join('');
        const nombre = p.nombre || p.nro_ruta || p.provincia || p.franja || p.tipo || `${g.capa.titulo} #${i + 1}`;
        const det = document.createElement('details'); det.className = 'feat';
        det.innerHTML = `<summary>${esc(nombre)}</summary><table>${filas}</table>`;
        if (g.capa.id === 'localidades') {
          const gid = p.gid || (f.getId() && String(f.getId()).split('.').pop());
          if (gid && /^\d+$/.test(String(gid))) {
            const ops = document.createElement('div');
            ops.className = 'feat-ops';
            ops.innerHTML = '<button type="button" class="on btn-dash-loc">Dashboard espacial</button>';
            ops.querySelector('.btn-dash-loc').addEventListener('click', () => {
              if (window.__tpi && window.__tpi.abrirDashboardLocalidad) window.__tpi.abrirDashboardLocalidad(Number(gid));
            });
            det.appendChild(ops);
          }
        }
        if (g.capa.id === 'observaciones') {
          const fid = f.getId() || (p.gid != null ? `observaciones.${p.gid}` : null);
          if (fid) {
            const ops = document.createElement('div');
            ops.className = 'feat-ops';
            ops.innerHTML = '<button type="button" class="btn-editar">Editar</button><button type="button" class="btn-borrar peligro">Borrar</button>';
            ops.querySelector('.btn-editar').addEventListener('click', () => iniciarEdicion(f, fid));
            ops.querySelector('.btn-borrar').addEventListener('click', () => confirmarBorrado(fid, nombre, det));
            det.appendChild(ops);
          }
        }
        det.addEventListener('toggle', () => {
          if (!det.open) return;
          if (window.__tpi && window.__tpi.abrirAttrFeature) {
            window.__tpi.abrirAttrFeature(f, true);
          } else if (f.getGeometry()) {
            const ext = f.getGeometry().getExtent();
            if (!ol.extent.isEmpty(ext)) map.getView().fit(ext, { maxZoom: 13, padding: [40, 40, 40, 40], duration: 300 });
          }
        });
        d.appendChild(det);
      });
      cont.appendChild(d);
    });
    if (!n) cont.innerHTML = `<p class="hint">Sin elementos en la consulta por ${modo}.</p>`;
    actualizarBadgeResultados(n);
    setTab('resultados', true);
    if (modo === 'punto' && n > 0 && window.__tpi && window.__tpi.enfocarElementoSeleccionado) {
      window.__tpi.enfocarElementoSeleccionado(0, false);
    }
    msg(n ? `${n} elemento(s) encontrado(s)` : '');
  }

  // ---- medición de distancias y áreas (línea / polígono) ----
  let modoMedir = 'LineString';
  function formatear(m) { return m >= 1000 ? (m / 1000).toFixed(2).replace('.', ',') + ' km' : Math.round(m) + ' m'; }
  function formatearArea(m2) {
    if (m2 >= 1e6) {
      const km2 = (m2 / 1e6).toFixed(2).replace('.', ',');
      const ha = Math.round(m2 / 1e4).toLocaleString('es-AR');
      return `${km2} km² (${ha} ha)`;
    }
    if (m2 >= 1e4) return `${(m2 / 1e4).toFixed(2).replace('.', ',')} ha`;
    return `${Math.round(m2).toLocaleString('es-AR')} m²`;
  }
  function prepararMedicion() {
    if (!document.getElementById('medir-modo')) {
      const s = document.createElement('select');
      s.id = 'medir-modo';
      s.title = 'Elegí medir distancia (línea) o área (polígono)';
      [['LineString', 'Distancia'], ['Polygon', 'Área']].forEach(([v, t]) => s.add(new Option(t, v)));
      s.addEventListener('change', () => {
        modoMedir = s.value;
        if (herramienta === 'medir') activar('medir');
      });
      document.getElementById('tools').insertBefore(s, document.getElementById('limpiar'));
    }
    const s = document.getElementById('medir-modo');
    s.value = modoMedir;
    s.style.display = '';
    const esArea = modoMedir === 'Polygon';
    interaccion = new ol.interaction.Draw({ source: med, type: modoMedir });
    let tip, el, listener;
    interaccion.on('drawstart', (e) => {
      el = document.createElement('div'); el.className = 'medida';
      tip = new ol.Overlay({ element: el, offset: [0, -12], positioning: 'bottom-center', stopEvent: false }); map.addOverlay(tip);
      listener = e.feature.getGeometry().on('change', (ev) => {
        const g = ev.target;
        if (esArea) {
          const area = ol.sphere.getArea(g, { projection: view.getProjection() });
          el.textContent = formatearArea(area);
          tip.setPosition(g.getInteriorPoint().getCoordinates());
        } else {
          el.textContent = formatear(ol.sphere.getLength(g, { projection: view.getProjection() }));
          tip.setPosition(g.getLastCoordinate());
        }
      });
    });
    interaccion.on('drawend', (e) => {
      const g = e.feature.getGeometry();
      ol.Observable.unByKey(listener);
      if (esArea) {
        const area = ol.sphere.getArea(g, { projection: view.getProjection() });
        const perim = ol.sphere.getLength(g, { projection: view.getProjection() });
        const txt = `Área: ${formatearArea(area)}`;
        el.textContent = txt;
        tip.setPosition(g.getInteriorPoint().getCoordinates());
        msg(`${txt} · Perímetro: ${formatear(perim)}`);
      } else {
        const dTxt = formatear(ol.sphere.getLength(g, { projection: view.getProjection() }));
        el.textContent = 'Total: ' + dTxt;
        msg('Distancia: ' + dTxt);
      }
      el.parentElement && el.classList.add('medida');
    });
  }

  // ---- alta, edición y borrado de observaciones (WFS-T) ----
  let tipoGeom = 'Point'; let nuevo = null; let editando = null; let borrando = null; let modInteraccion = null;
  function limpiarEdicionGeom() {
    if (modInteraccion) { map.removeInteraction(modInteraccion); modInteraccion = null; }
    editSrc.clear();
    const barra = $('#barra-edicion');
    if (barra) barra.classList.add('oculto');
  }
  function prepararAlta() {
    limpiarEdicionGeom(); editando = null;
    interaccion = new ol.interaction.Draw({ source: new ol.source.Vector(), type: tipoGeom });
    interaccion.on('drawend', (e) => { nuevo = e.feature; abrirFormularioAlta(); });
    if (!document.getElementById('tipog')) {
      const s = document.createElement('select'); s.id = 'tipog'; s.title = 'Tipo de geometría';
      [['Point', 'Punto'], ['LineString', 'Línea'], ['Polygon', 'Polígono']].forEach(([v, t]) => s.add(new Option(t, v)));
      s.addEventListener('change', () => { tipoGeom = s.value; if (herramienta === 'agregar') activar('agregar'); });
      document.getElementById('tools').insertBefore(s, document.getElementById('limpiar'));
    }
    document.getElementById('tipog').value = tipoGeom; document.getElementById('tipog').style.display = '';
  }
  const dlg = $('#dlg');
  const dlgBorrar = $('#dlg-borrar');
  const NOM_GEOM = { Point: 'punto', MultiPoint: 'punto', LineString: 'línea', MultiLineString: 'línea', Polygon: 'polígono', MultiPolygon: 'polígono' };
  function abrirFormularioAlta() {
    editando = null;
    $('#dlg-titulo').innerHTML = `Nuevo elemento <span id="geomtipo">(${NOM_GEOM[tipoGeom] || tipoGeom})</span>`;
    $('#guardar').textContent = 'Guardar en la base';
    $('#btn-edit-geom').classList.add('oculto');
    $('#frm').reset();
    dlg.showModal();
  }
  function iniciarEdicion(f, fid) {
    limpiarEdicionGeom();
    nuevo = null;
    const p = f.getProperties();
    const copia = f.clone();
    editando = { fid, feature: copia, geomOriginal: f.getGeometry() ? f.getGeometry().clone() : null, nombre: p.nombre || '', tipo: p.tipo || 'Otro', descripcion: p.descripcion || '' };
    abrirFormularioEdicion();
  }
  function abrirFormularioEdicion() {
    if (!editando) return;
    const gt = editando.feature.getGeometry() ? editando.feature.getGeometry().getType() : '';
    $('#dlg-titulo').innerHTML = `Editar observación <span id="geomtipo">(${NOM_GEOM[gt] || gt})</span>`;
    $('#guardar').textContent = 'Guardar cambios';
    $('#btn-edit-geom').classList.remove('oculto');
    const frm = $('#frm');
    frm.elements.nombre.value = editando.nombre;
    frm.elements.tipo.value = editando.tipo || 'Otro';
    frm.elements.descripcion.value = editando.descripcion;
    dlg.showModal();
  }
  $('#btn-edit-geom').addEventListener('click', () => {
    if (!editando || !editando.feature.getGeometry()) return;
    const frm = $('#frm');
    editando.nombre = frm.elements.nombre.value;
    editando.tipo = frm.elements.tipo.value;
    editando.descripcion = frm.elements.descripcion.value;
    dlg.close();
    sel.clear();
    limpiarEdicionGeom();
    editSrc.addFeature(editando.feature);
    modInteraccion = new ol.interaction.Modify({ source: editSrc });
    map.addInteraction(modInteraccion);
    $('#barra-edicion').classList.remove('oculto');
    const ext = editando.feature.getGeometry().getExtent();
    if (!ol.extent.isEmpty(ext)) map.getView().fit(ext, { maxZoom: 15, padding: [60, 60, 60, 60], duration: 250 });
    msg('Arrastrá el punto o los vértices y hacé clic en "Listo"');
  });
  $('#ed-continuar').addEventListener('click', () => {
    limpiarEdicionGeom();
    abrirFormularioEdicion();
  });
  $('#ed-cancelar').addEventListener('click', () => {
    if (editando && editando.geomOriginal) editando.feature.setGeometry(editando.geomOriginal.clone());
    limpiarEdicionGeom();
    editando = null;
    msg('Edición cancelada');
  });
  $('#cancelar').addEventListener('click', () => {
    dlg.close();
    limpiarEdicionGeom();
    nuevo = null; editando = null;
    msg('Operación cancelada');
  });
  function gml(geom) {
    const g = geom.clone().transform(view.getProjection(), 'EPSG:4326');
    const par = (c) => `${c[0]} ${c[1]}`;
    const srs = 'srsName="EPSG:4326"';
    switch (g.getType()) {
      case 'Point': return `<gml:Point ${srs}><gml:pos>${par(g.getCoordinates())}</gml:pos></gml:Point>`;
      case 'MultiPoint': return `<gml:Point ${srs}><gml:pos>${par(g.getCoordinates()[0])}</gml:pos></gml:Point>`;
      case 'LineString': return `<gml:LineString ${srs}><gml:posList>${g.getCoordinates().map(par).join(' ')}</gml:posList></gml:LineString>`;
      case 'MultiLineString': return `<gml:LineString ${srs}><gml:posList>${g.getCoordinates()[0].map(par).join(' ')}</gml:posList></gml:LineString>`;
      case 'Polygon': return `<gml:Polygon ${srs}><gml:exterior><gml:LinearRing><gml:posList>${g.getCoordinates()[0].map(par).join(' ')}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon>`;
      case 'MultiPolygon': return `<gml:Polygon ${srs}><gml:exterior><gml:LinearRing><gml:posList>${g.getCoordinates()[0][0].map(par).join(' ')}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon>`;
    }
  }
  $('#frm').addEventListener('submit', async (e) => {
    const accion = e.submitter && e.submitter.value;
    if (accion !== 'ok') return;
    const f = new FormData($('#frm'));
    if (editando) {
      const ed = editando;
      const geomXml = ed.feature.getGeometry() ? `<wfs:Property><wfs:Name>geom</wfs:Name><wfs:Value>${gml(ed.feature.getGeometry())}</wfs:Value></wfs:Property>` : '';
      const xml = `<wfs:Transaction service="WFS" version="1.1.0" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:gml="http://www.opengis.net/gml" xmlns:${WS}="http://${WS}">` +
        `<wfs:Update typeName="${WS}:observaciones">` +
        `<wfs:Property><wfs:Name>nombre</wfs:Name><wfs:Value>${escXml(f.get('nombre'))}</wfs:Value></wfs:Property>` +
        `<wfs:Property><wfs:Name>tipo</wfs:Name><wfs:Value>${escXml(f.get('tipo'))}</wfs:Value></wfs:Property>` +
        `<wfs:Property><wfs:Name>descripcion</wfs:Name><wfs:Value>${escXml(f.get('descripcion'))}</wfs:Value></wfs:Property>` +
        `${geomXml}<ogc:Filter><ogc:FeatureId fid="${escXml(ed.fid)}"/></ogc:Filter></wfs:Update></wfs:Transaction>`;
      try {
        const r = await fetch(`${GS}/wfs`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: xml });
        const t = await r.text();
        if (r.ok && /totalUpdated>1</.test(t)) {
          msg('Observación actualizada en PostGIS');
          sel.clear(); limpiarEdicionGeom();
          capas.observaciones.setVisible(true); $('#c-observaciones').checked = true; actualizarContadores();
          capas.observaciones.getSource().refresh();
          $('#res').innerHTML = '<p class="hint">Observación actualizada. Volvé a consultar para ver los cambios.</p>';
        } else { msg('Error al actualizar'); console.error(t); }
      } catch (err) { msg('Error de red al actualizar'); console.error(err); }
      editando = null;
      return;
    }
    if (!nuevo) return;
    const xml = `<wfs:Transaction service="WFS" version="1.1.0" xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml" xmlns:${WS}="http://${WS}">` +
      `<wfs:Insert><${WS}:observaciones><${WS}:nombre>${escXml(f.get('nombre'))}</${WS}:nombre><${WS}:tipo>${escXml(f.get('tipo'))}</${WS}:tipo>` +
      `<${WS}:descripcion>${escXml(f.get('descripcion'))}</${WS}:descripcion><${WS}:fecha>${new Date().toISOString().slice(0, 10)}</${WS}:fecha><${WS}:geom>${gml(nuevo.getGeometry())}</${WS}:geom></${WS}:observaciones></wfs:Insert></wfs:Transaction>`;
    try {
      const r = await fetch(`${GS}/wfs`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: xml });
      const t = await r.text();
      if (r.ok && /totalInserted>1</.test(t)) { msg('Elemento guardado en PostGIS'); capas.observaciones.setVisible(true); $('#c-observaciones').checked = true; actualizarContadores(); capas.observaciones.getSource().refresh(); }
      else { msg('Error al guardar'); console.error(t); }
    } catch (err) { msg('Error de red al guardar'); console.error(err); }
    nuevo = null;
  });

  function confirmarBorrado(fid, nombre, det) {
    borrando = { fid, nombre, det };
    $('#borrar-texto').textContent = `¿Seguro que querés borrar "${nombre}" (${fid})? Esta acción no se puede deshacer.`;
    dlgBorrar.showModal();
  }
  $('#cancelar-borrar').addEventListener('click', () => { dlgBorrar.close(); borrando = null; msg('Borrado cancelado'); });
  $('#frm-borrar').addEventListener('submit', async (e) => {
    const accion = e.submitter && e.submitter.value;
    if (accion !== 'ok' || !borrando) return;
    const b = borrando;
    const xml = `<wfs:Transaction service="WFS" version="1.1.0" xmlns:wfs="http://www.opengis.net/wfs" xmlns:ogc="http://www.opengis.net/ogc" xmlns:${WS}="http://${WS}">` +
      `<wfs:Delete typeName="${WS}:observaciones"><ogc:Filter><ogc:FeatureId fid="${escXml(b.fid)}"/></ogc:Filter></wfs:Delete></wfs:Transaction>`;
    try {
      const r = await fetch(`${GS}/wfs`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: xml });
      const t = await r.text();
      if (r.ok && /totalDeleted>1</.test(t)) {
        msg('Observación borrada de PostGIS');
        sel.clear();
        if (b.det) b.det.remove();
        capas.observaciones.getSource().refresh();
      } else { msg('Error al borrar'); console.error(t); }
    } catch (err) { msg('Error de red al borrar'); console.error(err); }
    borrando = null;
  });

  // ---- buscar localidad y consultar cercanía (WFS + PostGIS geography) ----
  function limpiarTextoBusq(v) {
    return norm(v).replace(/[^a-z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function radioCercaniaKm() {
    const inp = $('#radio-cerc');
    const km = Math.max(1, Math.min(100, Number(inp ? inp.value : 15) || 15));
    if (inp) inp.value = km;
    return km;
  }
  async function buscarLocalidad(texto) {
    const q = limpiarTextoBusq(texto);
    const ul = $('#res-loc');
    if (!q) { if (ul) ul.innerHTML = ''; return; }
    msg('Buscando localidades…');
    const vp = `q:${q}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:buscar_localidades&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    try {
      const j = await (await fetch(u)).json();
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      ul.innerHTML = '';
      if (!feats.length) {
        ul.innerHTML = '<li class="hint">Sin localidades encontradas.</li>';
        msg('Sin resultados');
        return;
      }
      feats.forEach((f) => {
        const p = f.getProperties();
        const li = document.createElement('li');
        const hab = p.canthab > 0 ? ` · ${Number(p.canthab).toLocaleString('es-AR')} hab.` : '';
        const gid = p.gid || (f.getId() && String(f.getId()).split('.').pop());
        li.innerHTML = `<button type="button" class="loc-ir"><strong>${esc(p.nombre)}</strong><span class="loc-sub">${esc(p.provincia || '')}${hab}</span></button><button type="button" class="loc-cerc loc-dash" title="Abrir estadísticas instantáneas de la localidad">Stats</button><button type="button" class="loc-cerc" title="Consultar elementos cercanos en metros reales">Cercanos</button>`;
        const ir = () => {
          sel.clear();
          sel.addFeature(f);
          const ext = f.getGeometry().getExtent();
          if (!ol.extent.isEmpty(ext)) map.getView().fit(ext, { maxZoom: 12, padding: [50, 50, 50, 50], duration: 300 });
          msg(`${p.nombre}${p.provincia ? ' (' + p.provincia + ')' : ''}`);
        };
        li.querySelector('.loc-ir').addEventListener('click', ir);
        li.querySelector('.loc-dash').addEventListener('click', () => {
          if (gid && window.__tpi && window.__tpi.abrirDashboardLocalidad) window.__tpi.abrirDashboardLocalidad(Number(gid));
        });
        li.querySelector('.loc-cerc:not(.loc-dash)').addEventListener('click', () => {
          const c = ol.extent.getCenter(f.getGeometry().getExtent());
          const [lon, lat] = ol.proj.toLonLat(c);
          consultarCercania(lon, lat, p.nombre);
        });
        ul.appendChild(li);
      });
      // Centrar automáticamente en la primera coincidencia
      const first = feats[0];
      sel.clear();
      sel.addFeature(first);
      const ext0 = first.getGeometry().getExtent();
      if (!ol.extent.isEmpty(ext0)) map.getView().fit(ext0, { maxZoom: 12, padding: [50, 50, 50, 50], duration: 300 });
      msg(`${feats.length} localidad(es) encontrada(s)`);
    } catch (err) {
      msg('Error al buscar localidades');
      console.error(err);
    }
  }
  async function consultarCercania(lon, lat, etiqueta) {
    const km = radioCercaniaKm();
    const radioM = Math.round(km * 1000);
    sel.clear();
    msg(`Consultando cercanía (${km} km)…`);
    const circ = ol.geom.Polygon.circular([lon, lat], radioM, 64).transform('EPSG:4326', view.getProjection());
    sel.addFeature(new ol.Feature(circ));
    map.getView().fit(circ.getExtent(), { maxZoom: 14, padding: [40, 40, 40, 40], duration: 300 });
    const vp = `lon:${lon.toFixed(6)};lat:${lat.toFixed(6)};radio_m:${radioM}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:cercania&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    try {
      const j = await (await fetch(u)).json();
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      const cont = $('#res');
      cont.innerHTML = '';
      if (!feats.length) {
        cont.innerHTML = `<p class="hint">Sin elementos a menos de ${km} km.</p>`;
        actualizarBadgeResultados(0);
        setTab('resultados', true);
        msg(`0 elementos en ${km} km`);
        return;
      }
      const porCat = {};
      feats.forEach((f) => {
        sel.addFeature(f);
        const cat = f.get('categoria') || 'Elemento';
        (porCat[cat] = porCat[cat] || []).push(f);
      });
      const titulo = etiqueta ? `Cercanía a ${etiqueta} (${km} km)` : `Cercanía (${km} km)`;
      const h = document.createElement('p');
      h.className = 'hint';
      h.textContent = `${titulo} — distancias geodésicas (metros reales)`;
      cont.appendChild(h);
      Object.keys(porCat).forEach((cat) => {
        const d = document.createElement('div');
        d.className = 'grp';
        d.innerHTML = `<h4>${esc(cat)} (${porCat[cat].length})</h4>`;
        porCat[cat].forEach((f) => {
          const p = f.getProperties();
          const det = document.createElement('details');
          det.className = 'feat';
          const distTxt = formatear(Number(p.dist_m || 0));
          det.innerHTML = `<summary>${esc(p.nombre)} · ${esc(distTxt)}</summary><table><tr><td>distancia</td><td>${esc(distTxt)} (${esc(p.dist_m)} m)</td></tr>${p.detalle ? `<tr><td>detalle</td><td>${esc(p.detalle)}</td></tr>` : ''}</table>`;
          det.addEventListener('toggle', () => {
            if (!det.open || !f.getGeometry()) return;
            const ext = f.getGeometry().getExtent();
            if (!ol.extent.isEmpty(ext)) map.getView().fit(ext, { maxZoom: 13, padding: [40, 40, 40, 40], duration: 300 });
          });
          d.appendChild(det);
        });
        cont.appendChild(d);
      });
      actualizarBadgeResultados(feats.length);
      setTab('resultados', true);
      msg(`${feats.length} elemento(s) a ≤ ${km} km`);
    } catch (err) {
      msg('Error al consultar cercanía');
      console.error(err);
    }
  }
  const frmBuscar = $('#frm-buscar');
  if (frmBuscar) {
    frmBuscar.addEventListener('submit', (e) => {
      e.preventDefault();
      buscarLocalidad($('#buscar-loc').value);
    });
  }

  // ---- simulador de obra sobre la RN 11 (WFS + PostGIS) ----
  const simRadio = $('#sim-radio');
  if (simRadio) {
    simRadio.addEventListener('input', () => { $('#sim-radio-val').textContent = `${simRadio.value} km`; });
  }
  document.querySelectorAll('.sim-presets button[data-sim]').forEach((b) => {
    b.addEventListener('click', () => {
      const [d, h] = b.dataset.sim.split(',');
      $('#sim-desde').value = d;
      $('#sim-hasta').value = h;
      simularObra();
    });
  });
  async function simularObra() {
    let d = Math.max(0, Math.min(172.4, Number($('#sim-desde').value) || 0));
    let h = Math.max(0, Math.min(172.4, Number($('#sim-hasta').value) || 172.4));
    if (d > h) { const tmp = d; d = h; h = tmp; }
    if (h - d < 0.5) h = Math.min(172.4, d + 0.5);
    const r = Math.max(1, Math.min(50, Math.round(Number($('#sim-radio').value) || 10)));
    $('#sim-desde').value = d; $('#sim-hasta').value = h; $('#sim-radio').value = r; $('#sim-radio-val').textContent = `${r} km`;
    const vp = `desde_km:${d};hasta_km:${h};radio_km:${r}`;
    const uRes = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:simulador_obra&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    const uEl = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:simulador_elementos&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    sel.clear();
    msg(`Simulando tramo km ${d}–${h} (${r} km)…`);
    try {
      const [jRes, jEl] = await Promise.all([fetch(uRes).then((x) => x.json()), fetch(uEl).then((x) => x.json())]);
      const fmt = new ol.format.GeoJSON();
      const fRes = fmt.readFeatures(jRes, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      const fEl = fmt.readFeatures(jEl, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      if (!fRes.length) { msg('Sin resultados en la simulación'); return; }
      const s = fRes[0].getProperties();
      sel.addFeature(fRes[0]);
      fEl.forEach((f) => sel.addFeature(f));
      const ext = fRes[0].getGeometry().getExtent();
      if (!ol.extent.isEmpty(ext)) map.getView().fit(ext, { maxZoom: 12, padding: [40, 40, 40, 40], duration: 300 });
      const nfmt = (v) => Number(v || 0).toLocaleString('es-AR');
      $('#sim-resumen').innerHTML = `<div class="sim-stats">
        <div class="sim-stat"><span>Tramo RN 11</span><strong>${String(s.km_tramo).replace('.', ',')} km</strong></div>
        <div class="sim-stat"><span>Área de influencia</span><strong>${nfmt(s.area_km2)} km²</strong></div>
        <div class="sim-stat"><span>Población (Chaco)</span><strong>${nfmt(s.pob_chaco)} hab.</strong><span>${s.loc_chaco} localidades</span></div>
        <div class="sim-stat"><span>Puentes en el tramo</span><strong>${s.puentes}</strong><span>Total c/otras prov.: ${nfmt(s.pob_total)}</span></div>
      </div>`;
      const cont = $('#res');
      cont.innerHTML = `<p class="hint">Simulación km ${d}–${h} · radio ${r} km (buffer geodésico en PostGIS)</p>`;
      ['Localidad', 'Puente'].forEach((cat) => {
        const lista = fEl.filter((f) => f.get('categoria') === cat);
        const grp = document.createElement('div');
        grp.className = 'grp';
        grp.innerHTML = `<h4>${cat === 'Localidad' ? 'Localidades abarcadas' : 'Puentes en el tramo'} (${lista.length})</h4>`;
        lista.forEach((f) => {
          const p = f.getProperties();
          const det = document.createElement('details');
          det.className = 'feat';
          det.innerHTML = `<summary>${esc(p.nombre)}</summary><table><tr><td>detalle</td><td>${esc(p.detalle || '')}</td></tr></table>`;
          det.addEventListener('toggle', () => {
            if (!det.open || !f.getGeometry()) return;
            const e2 = f.getGeometry().getExtent();
            if (!ol.extent.isEmpty(e2)) map.getView().fit(e2, { maxZoom: 13, padding: [40, 40, 40, 40], duration: 300 });
          });
          grp.appendChild(det);
        });
        cont.appendChild(grp);
      });
      actualizarBadgeResultados(fEl.length);
      msg(`Simulación: ${nfmt(s.pob_chaco)} hab. (Chaco), ${s.puentes} puentes`);
    } catch (err) {
      msg('Error al simular la obra');
      console.error(err);
    }
  }
  const btnSim = $('#btn-simular');
  if (btnSim) btnSim.addEventListener('click', simularObra);

  // ---- recorrido animado de la RN 11 (sur -> norte) ----
  let recDatos = null;
  let recRaf = null;
  let recCorriendo = false;
  let recUltimoT = 0;
  let recKm = 0;
  let recMarcador = null;
  let recAnunciados = new Set();
  let recPue = 0;
  let recLoc = 0;

  async function prepararRecorrido() {
    if (!recDatos) {
      msg('Cargando traza y hitos de la RN 11…');
      const uLin = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:r11_linea&outputFormat=application/json&srsName=EPSG:4326`;
      const uHit = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:recorrido_hitos&outputFormat=application/json&srsName=EPSG:4326`;
      try {
        const [jLin, jHit] = await Promise.all([fetch(uLin).then((x) => x.json()), fetch(uHit).then((x) => x.json())]);
        const fmt = new ol.format.GeoJSON();
        const fLin = fmt.readFeatures(jLin, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
        const fHit = fmt.readFeatures(jHit, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
        if (!fLin.length) { msg('No se pudo cargar la traza RN 11'); return; }
        const totalKm = Number(fLin[0].get('total_km')) || 172.4;
        const hitos = fHit.map((f) => ({
          id: f.get('id') || f.getId(),
          tipo: f.get('tipo'),
          nombre: f.get('nombre'),
          detalle: f.get('detalle') || '',
          km: Number(f.get('km') || 0),
        })).sort((a, b) => a.km - b.km);
        const totalPuentes = hitos.filter((h) => h.tipo === 'Puente').length;
        recDatos = { linea: fLin[0].getGeometry(), totalKm, hitos, totalPuentes };
        $('#rec-prog').max = totalKm.toFixed(1);
      } catch (err) {
        msg('Error al cargar el recorrido');
        console.error(err);
        return;
      }
    }
    if (!recMarcador) reiniciarRecorrido();
  }

  function actualizarUiRecorrido() {
    if (!recDatos) return;
    const tot = recDatos.totalKm;
    const frac = Math.max(0, Math.min(1, recKm / tot));
    const coord = recDatos.linea.getCoordinateAt(frac);
    if (!recMarcador) {
      recMarcador = new ol.Feature(new ol.geom.Point(coord));
      recSrc.clear();
      recSrc.addFeature(recMarcador);
    } else {
      recMarcador.getGeometry().setCoordinates(coord);
    }
    if ($('#rec-seguir').checked && recCorriendo) view.setCenter(coord);
    $('#rec-km').textContent = `${recKm.toFixed(1).replace('.', ',')} / ${tot.toFixed(1).replace('.', ',')} km`;
    $('#rec-prog').value = recKm.toFixed(1);
    const log = $('#rec-log');
    recDatos.hitos.forEach((h) => {
      if (recAnunciados.has(h.id)) return;
      if (h.km <= recKm || frac >= 1) {
        recAnunciados.add(h.id);
        if (h.tipo === 'Puente') recPue++;
        else recLoc++;
        const esPue = h.tipo === 'Puente';
        const txt = `km ${h.km.toFixed(1).replace('.', ',')} · ${h.tipo}: ${h.nombre}${h.detalle ? ' (' + h.detalle + ')' : ''}`;
        $('#rec-aviso').textContent = txt;
        const li = document.createElement('li');
        li.innerHTML = `<span class="rec-tag ${esPue ? 'pue' : 'loc'}">${esPue ? 'Puente' : 'Loc.'}</span><span><strong>km ${h.km.toFixed(1).replace('.', ',')}</strong> ${esc(h.nombre)}${h.detalle ? ' · ' + esc(h.detalle) : ''}</span>`;
        log.insertBefore(li, log.firstChild);
      }
    });
    $('#rec-pue').textContent = `${recPue} / ${recDatos.totalPuentes}`;
    $('#rec-loc').textContent = String(recLoc);
  }

  function reiniciarRecorrido() {
    detenerRecorrido(false);
    recKm = 0;
    recAnunciados = new Set();
    recPue = 0;
    recLoc = 0;
    $('#rec-log').innerHTML = '';
    $('#rec-aviso').textContent = 'Listo para iniciar el recorrido desde el límite sur (km 0,0).';
    $('#rec-play').textContent = 'Iniciar';
    if (recDatos) {
      actualizarUiRecorrido();
      const c0 = recDatos.linea.getCoordinateAt(0);
      view.cancelAnimations();
      view.setCenter(c0);
      if (view.getZoom() < 10) view.setZoom(10);
    }
  }

  function detenerRecorrido(limpiarMarcador) {
    recCorriendo = false;
    if (recRaf) { cancelAnimationFrame(recRaf); recRaf = null; }
    if (limpiarMarcador) {
      recSrc.clear();
      recMarcador = null;
      recKm = 0;
      recAnunciados = new Set();
      recPue = 0; recLoc = 0;
      const log = $('#rec-log'); if (log) log.innerHTML = '';
    }
    const btn = $('#rec-play');
    if (btn && recDatos && recKm > 0 && recKm < recDatos.totalKm) btn.textContent = 'Reanudar';
  }

  function pasoRecorrido(ts) {
    if (!recCorriendo || !recDatos) return;
    const dt = recUltimoT ? Math.min(0.1, (ts - recUltimoT) / 1000) : 0;
    recUltimoT = ts;
    const vel = Number($('#rec-vel').value) || 25;
    recKm = Math.min(recDatos.totalKm, recKm + vel * dt);
    actualizarUiRecorrido();
    if (recKm >= recDatos.totalKm) {
      recCorriendo = false;
      recRaf = null;
      $('#rec-play').textContent = 'Volver a empezar';
      msg(`Recorrido finalizado: ${recDatos.totalKm.toFixed(1).replace('.', ',')} km, ${recPue} puentes avisados`);
      return;
    }
    recRaf = requestAnimationFrame(pasoRecorrido);
  }

  const btnRecPlay = $('#rec-play');
  if (btnRecPlay) {
    btnRecPlay.addEventListener('click', async () => {
      if (!recDatos) await prepararRecorrido();
      if (!recDatos) return;
      if (recCorriendo) {
        detenerRecorrido(false);
        msg(`Recorrido en pausa (km ${recKm.toFixed(1).replace('.', ',')})`);
      } else {
        if (recKm >= recDatos.totalKm) reiniciarRecorrido();
        recCorriendo = true;
        recUltimoT = 0;
        btnRecPlay.textContent = 'Pausar';
        if (view.getZoom() < 10) view.setZoom(10);
        msg('Recorriendo la RN 11 de sur a norte…');
        recRaf = requestAnimationFrame(pasoRecorrido);
      }
    });
  }
  const btnRecReset = $('#rec-reset');
  if (btnRecReset) btnRecReset.addEventListener('click', () => { reiniciarRecorrido(); msg('Recorrido reiniciado'); });
  const btnRecSalir = $('#rec-salir');
  if (btnRecSalir) btnRecSalir.addEventListener('click', () => { detenerRecorrido(true); activar('nav'); msg('Saliste del recorrido'); });
  const recProg = $('#rec-prog');
  if (recProg) {
    recProg.addEventListener('input', () => {
      if (!recDatos) return;
      const nuevoKm = Number(recProg.value) || 0;
      if (nuevoKm < recKm) {
        recAnunciados = new Set(); recPue = 0; recLoc = 0; $('#rec-log').innerHTML = '';
      }
      recKm = nuevoKm;
      actualizarUiRecorrido();
    });
  }

  activar('nav');
  window.__tpi = {
    map, view, capas, base, sel, CAPAS, TEMAS, CAPA_POR_ID, OCULTAR,
    GS, WMS, OWS, WS,
    msg, esc, norm, formatear, urlLeyenda,
    setBaseMap, setTheme, setTab, setSubAnalisis, togglePanel,
    setCoordFmt: (f) => { coordFmt = f === 'gms' ? 'gms' : 'dec'; },
    moverCapa, aplicarOrdenCapas, getOrdenCapas: () => [...ordenCapas],
    verElementosVisibles, mostrar, activar, buscarLocalidad, consultarCercania, simularObra,
    iniciarEdicion, confirmarBorrado,
    actualizarContadores, renderOrdenCapas, actualizarBadgeResultados,
  };
})();
