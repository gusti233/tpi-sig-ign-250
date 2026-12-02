(() => {
  'use strict';
  const T = window.__tpi;
  if (!T) return;
  const {
    map, view, capas, base, sel, CAPAS, CAPA_POR_ID,
    WMS, OWS, WS, msg, esc, norm, formatear, urlLeyenda,
    setTab, setSubAnalisis, togglePanel, activar, simularObra,
    actualizarContadores, renderOrdenCapas, actualizarBadgeResultados,
  } = T;
  const $ = (s) => document.querySelector(s);

  // =========================================================================
  // 0. MOTOR DE RENDIMIENTO: CACHÉ LRU WFS + ABORT CONTROLLERS
  // =========================================================================
  const wfsCache = new Map();
  const WFS_CACHE_MAX = 40;
  function actualizarInfoCache() {
    const el = $('#cfg-cache-info');
    if (el) el.textContent = `Caché WFS en memoria: ${wfsCache.size} consulta${wfsCache.size === 1 ? '' : 's'}`;
  }
  async function fetchJsonCached(url, signal) {
    if (wfsCache.has(url)) {
      const val = wfsCache.get(url);
      wfsCache.delete(url);
      wfsCache.set(url, val);
      return val;
    }
    const r = await fetch(url, signal ? { signal } : undefined);
    const j = await r.json();
    if (r.ok) {
      if (wfsCache.size >= WFS_CACHE_MAX) {
        const firstKey = wfsCache.keys().next().value;
        wfsCache.delete(firstKey);
      }
      wfsCache.set(url, j);
      actualizarInfoCache();
    }
    return j;
  }

  // =========================================================================
  // 1. MENÚS COLAPSABLES Y MODO MAPA LIMPIO
  // =========================================================================
  const topbar = $('#topbar');
  const btnToolsCol = $('#btn-tools-col');
  if (btnToolsCol && topbar) {
    btnToolsCol.addEventListener('click', () => {
      const col = topbar.classList.toggle('tools-colapsado');
      btnToolsCol.setAttribute('aria-expanded', String(!col));
      msg(col ? 'Barra de herramientas contraída' : 'Barra de herramientas expandida');
    });
  }

  const btnCleanUi = $('#btn-clean-ui');
  const btnRestoreUi = $('#btn-restore-ui');
  function setMapaLimpio(activo) {
    document.body.classList.toggle('mapa-limpio', activo);
    if (btnRestoreUi) btnRestoreUi.classList.toggle('oculto', !activo);
    if (activo) msg('');
    else msg('Menús restaurados');
  }
  if (btnCleanUi) btnCleanUi.addEventListener('click', () => setMapaLimpio(true));
  if (btnRestoreUi) btnRestoreUi.addEventListener('click', () => setMapaLimpio(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('mapa-limpio')) setMapaLimpio(false);
    else if (typeof cerrarPopupSeleccion === 'function' && document.body.classList.contains('drawer-abierto')) cerrarPopupSeleccion();
  });

  // =========================================================================
  // 2. EXPORTACIÓN DE REPORTES Y MAPAS LISTOS PARA IMPRIMIR (PDF)
  // =========================================================================
  const dlgReporte = $('#dlg-reporte');
  const btnExportPdf = $('#btn-export-pdf');
  const printSheet = $('#print-sheet');
  const repPreview = $('#rep-preview');
  const repEstado = $('#rep-estado');

  function capturarCanvasMapa() {
    const size = map.getSize();
    if (!size) return null;
    const out = document.createElement('canvas');
    out.width = size[0];
    out.height = size[1];
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    let ok = true;
    map.getViewport().querySelectorAll('.ol-layer canvas, canvas.ol-layer').forEach((canvas) => {
      if (canvas.width <= 0 || canvas.height <= 0) return;
      const op = canvas.parentNode && canvas.parentNode.style.opacity;
      ctx.globalAlpha = op === '' || op == null ? 1 : Number(op);
      const tr = canvas.style.transform;
      const m = tr && tr.match(/^matrix\(([^)]*)\)$/);
      if (m) {
        const vals = m[1].split(',').map(Number);
        ctx.setTransform(vals[0], vals[1], vals[2], vals[3], vals[4], vals[5]);
      } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      try {
        ctx.drawImage(canvas, 0, 0);
      } catch (err) {
        ok = false;
      }
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (!ok) return null;
    try {
      return out.toDataURL('image/png');
    } catch (err) {
      return null; // fallback a WMS GetMap
    }
  }

  function urlMapaFallbackWms(activasIds) {
    const ext = ol.proj.transformExtent(view.calculateExtent(map.getSize()), view.getProjection(), 'EPSG:4326');
    const layers = activasIds.length ? activasIds.map((id) => `${WS}:${id}`).join(',') : `${WS}:provincias`;
    return `${WMS}?service=WMS&version=1.1.1&request=GetMap&layers=${encodeURIComponent(layers)}&srs=EPSG:4326` +
      `&bbox=${ext.map((n) => n.toFixed(5)).join(',')}&width=1000&height=640&format=image/png&transparent=false&bgcolor=0xFFFFFF`;
  }

  async function contarElementosEnVista(ids) {
    const [x1, y1, x2, y2] = ol.proj.transformExtent(view.calculateExtent(map.getSize()), view.getProjection(), 'EPSG:4326');
    const cql = `BBOX(geom,${x1.toFixed(5)},${y1.toFixed(5)},${x2.toFixed(5)},${y2.toFixed(5)},'EPSG:4326')`;
    const filas = await Promise.all(ids.map(async (id) => {
      const c = CAPA_POR_ID[id];
      const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:${id}&resultType=hits&cql_filter=${encodeURIComponent(cql)}`;
      try {
        const txt = await (await fetch(u)).text();
        const m = txt.match(/numberMatched="(\d+)"/);
        return { id, titulo: c ? c.titulo : id, count: m ? Number(m[1]) : '—' };
      } catch (e) {
        return { id, titulo: c ? c.titulo : id, count: '—' };
      }
    }));
    return filas;
  }

  function calcularBarraEscalaPrint() {
    const res = view.getResolution();
    const lat = ol.proj.toLonLat(view.getCenter())[1];
    const mPorPx = res * Math.cos(lat * Math.PI / 180);
    const escala = Math.round(mPorPx * 96 / 0.0254);
    const dist110 = mPorPx * 110;
    const pasos = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000];
    let dist = pasos[0];
    for (const p of pasos) { if (p <= dist110 * 1.4) dist = p; }
    const distTxt = dist >= 1000 ? `${dist / 1000} km` : `${dist} m`;
    return { escalaTxt: `1:${escala.toLocaleString('es-AR')}`, distTxt };
  }

  async function construirLaminaReporte() {
    if (repEstado) repEstado.textContent = 'Generando composición cartográfica y contando elementos visibles…';
    const titulo = ($('#rep-titulo') && $('#rep-titulo').value.trim()) || 'Mapa SIG IGN 250';
    const subtitulo = ($('#rep-subtitulo') && $('#rep-subtitulo').value.trim()) || '';
    const incLey = !$('#rep-leyenda') || $('#rep-leyenda').checked;
    const incTab = !$('#rep-tabla') || $('#rep-tabla').checked;

    const ordenBottomUp = T.getOrdenCapas ? T.getOrdenCapas() : CAPAS.map((c) => c.id);
    const activasBottomUp = ordenBottomUp.filter((id) => capas[id] && capas[id].getVisible());
    const activasTopDown = [...activasBottomUp].reverse();

    const imgData = capturarCanvasMapa() || urlMapaFallbackWms(activasBottomUp);
    const [x1, y1, x2, y2] = ol.proj.transformExtent(view.calculateExtent(map.getSize()), view.getProjection(), 'EPSG:4326');
    const { escalaTxt, distTxt } = calcularBarraEscalaPrint();
    const fecha = new Date().toLocaleString('es-AR');

    let tablaHtml = '';
    if (incTab) {
      const counts = await contarElementosEnVista(activasTopDown.slice(0, 18));
      const rows = counts.length
        ? counts.map((r) => `<tr><td>${esc(r.titulo)}</td><td>${typeof r.count === 'number' ? r.count.toLocaleString('es-AR') : r.count}</td></tr>`).join('')
        : '<tr><td colspan="2">Sin capas activas</td></tr>';
      tablaHtml = `<div class="ps-card"><h3>Elementos visibles en el encuadre</h3>
        <table class="ps-table"><thead><tr><th>Capa activa</th><th>Elementos</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }

    let leyendaHtml = '';
    if (incLey) {
      const items = activasTopDown.slice(0, 12).map((id) => {
        const c = CAPA_POR_ID[id];
        return `<div class="ps-leg-item"><img src="${urlLeyenda(id)}" alt="${esc(id)}"><span>${esc(c ? c.titulo : id)}</span></div>`;
      }).join('') || '<span>Sin capas activas</span>';
      leyendaHtml = `<div class="ps-card"><h3>Leyenda dinámica</h3><div class="ps-leg-list">${items}</div></div>`;
    }

    const html = `<div class="ps-wrap">
      <div class="ps-header">
        <div><h1>${esc(titulo)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}</div>
        <div class="ps-meta"><div><strong>Escala ${esc(escalaTxt)}</strong></div><div>${esc(fecha)}</div></div>
      </div>
      <div class="ps-body">
        <div class="ps-map-box">
          <img class="ps-map-img" src="${imgData}" alt="Vista actual del mapa">
          <div class="ps-north" title="Norte geográfico">
            <svg width="28" height="28" viewBox="0 0 32 32" aria-label="Norte">
              <polygon points="16,3 21,25 16,20 11,25" fill="#1f4e9c"/>
              <polygon points="16,3 16,20 11,25" fill="#0f172a"/>
              <text x="16" y="31" text-anchor="middle" font-size="8" font-weight="700" fill="#0f172a">N</text>
            </svg>
          </div>
          <div class="ps-scale-bar">
            <div>Escala ${esc(escalaTxt)} · 0 — ${esc(distTxt)}</div>
            <div class="ps-scale-rule"><span></span><span></span><span></span><span></span></div>
          </div>
        </div>
        <div class="ps-side">${leyendaHtml}${tablaHtml}</div>
      </div>
      <div class="ps-footer">
        <span>Encuadre: Lat ${y1.toFixed(4)}° a ${y2.toFixed(4)}° · Lon ${x1.toFixed(4)}° a ${x2.toFixed(4)}°</span>
        <span>CRS: EPSG:4326 / EPSG:3857 · SIG IGN 250 · TPI SIG 2026</span>
      </div>
    </div>`;

    if (printSheet) printSheet.innerHTML = html;
    if (repEstado) repEstado.textContent = `Reporte listo (${activasTopDown.length} capas activas · Escala ${escalaTxt}).`;
    return html;
  }

  if (btnExportPdf && dlgReporte) {
    btnExportPdf.addEventListener('click', () => {
      if (repPreview) { repPreview.classList.add('oculto'); repPreview.innerHTML = ''; }
      if (repEstado) repEstado.textContent = 'Se genera una lámina A4 apaisada con mapa, norte, escala gráfica, leyenda y tabla lista para guardar como PDF.';
      dlgReporte.showModal();
    });
  }
  const repCerrar = $('#rep-cerrar');
  if (repCerrar && dlgReporte) repCerrar.addEventListener('click', () => dlgReporte.close());
  const repPreparar = $('#rep-preparar');
  if (repPreparar) {
    repPreparar.addEventListener('click', async () => {
      const html = await construirLaminaReporte();
      if (repPreview) {
        repPreview.innerHTML = html;
        repPreview.classList.remove('oculto');
      }
    });
  }
  const repImprimir = $('#rep-imprimir');
  if (repImprimir) {
    repImprimir.addEventListener('click', async () => {
      await construirLaminaReporte();
      if (dlgReporte) dlgReporte.close();
      setTimeout(() => window.print(), 250);
    });
  }

  // =========================================================================
  // 3. ESTADÍSTICAS INSTANTÁNEAS POR LOCALIDAD (MINI-DASHBOARD)
  // =========================================================================
  const dashEl = $('#loc-dashboard');
  async function abrirDashboardLocalidad(gid, radioKmCustom) {
    if (!gid) return;
    const inpRad = $('#radio-cerc');
    const rKm = Math.max(1, Math.min(50, Math.round(Number(radioKmCustom || (inpRad && inpRad.value) || 10) || 10)));
    setTab('buscar', true);
    if (dashEl) {
      dashEl.classList.remove('oculto');
      dashEl.innerHTML = '<p class="hint">Calculando estadísticas espaciales en PostGIS…</p>';
    }
    msg(`Calculando dashboard de localidad (radio ${rKm} km)…`);
    const vp = `gid:${gid};radio_km:${rKm}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:estadisticas_localidad&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    try {
      const j = await fetchJsonCached(u);
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      if (!feats.length) {
        if (dashEl) dashEl.innerHTML = '<p class="hint">No se encontraron estadísticas para esta localidad.</p>';
        msg('Sin datos de localidad');
        return;
      }
      const f = feats[0];
      const p = f.getProperties();
      sel.clear();
      sel.addFeature(f);
      const ext = f.getGeometry().getExtent();
      if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 12, padding: [50, 50, 50, 50], duration: 300 });

      const nfmt = (v) => Number(v || 0).toLocaleString('es-AR');
      const pois = Number(p.escuelas || 0) + Number(p.salud || 0) + Number(p.seguridad || 0) + Number(p.publicos || 0) + Number(p.puentes || 0);
      if (dashEl) {
        dashEl.innerHTML = `<div class="dash-head">
          <div><h3>${esc(p.nombre)}</h3><small>${esc(p.provincia || '')}${p.departamen ? ' · ' + esc(p.departamen) : ''} · Radio ${rKm} km (${nfmt(p.area_km2)} km²)</small></div>
          <button type="button" class="dash-close" title="Cerrar dashboard" aria-label="Cerrar dashboard">×</button>
        </div>
        <div class="sim-presets" style="margin-top:0">
          <button type="button" data-dr="5" class="${rKm === 5 ? 'on' : ''}">5 km</button>
          <button type="button" data-dr="10" class="${rKm === 10 ? 'on' : ''}">10 km</button>
          <button type="button" data-dr="20" class="${rKm === 20 ? 'on' : ''}">20 km</button>
        </div>
        <div class="dash-kpis">
          <div class="dash-kpi"><span>Población</span><strong>${nfmt(p.canthab)} hab.</strong></div>
          <div class="dash-kpi"><span>Red vial</span><strong>${String(p.km_rutas).replace('.', ',')} km</strong></div>
          <div class="dash-kpi"><span>Cursos de agua</span><strong>${String(p.km_agua).replace('.', ',')} km</strong></div>
          <div class="dash-kpi"><span>Puntos de interés</span><strong>${pois}</strong><span>${p.escuelas} esc. · ${p.puentes} pue. · ${p.salud} sal. · ${p.seguridad} seg.</span></div>
        </div>
        <div class="dash-bars">
          <div class="dash-bar-row"><div class="dash-bar-top"><span>Espejos de agua</span><strong>${p.pct_agua}%</strong></div><div class="dash-bar-track"><div class="dash-bar-fill agua" style="width:${Math.min(100, Number(p.pct_agua || 0))}%"></div></div></div>
          <div class="dash-bar-row"><div class="dash-bar-top"><span>Cultivos</span><strong>${p.pct_cultivos}%</strong></div><div class="dash-bar-track"><div class="dash-bar-fill cult" style="width:${Math.min(100, Number(p.pct_cultivos || 0))}%"></div></div></div>
          <div class="dash-bar-row"><div class="dash-bar-top"><span>Vegetación arbórea</span><strong>${p.pct_bosque}%</strong></div><div class="dash-bar-track"><div class="dash-bar-fill bosq" style="width:${Math.min(100, Number(p.pct_bosque || 0))}%"></div></div></div>
        </div>`;
        dashEl.querySelector('.dash-close').addEventListener('click', () => dashEl.classList.add('oculto'));
        dashEl.querySelectorAll('button[data-dr]').forEach((b) => {
          b.addEventListener('click', () => abrirDashboardLocalidad(gid, Number(b.dataset.dr)));
        });
      }
      msg(`Dashboard de ${p.nombre}: ${p.km_rutas} km de rutas · ${pois} puntos de interés`);
      return p;
    } catch (err) {
      if (dashEl) dashEl.innerHTML = '<p class="hint">Error al calcular estadísticas.</p>';
      msg('Error al calcular dashboard');
      console.error(err);
      return null;
    }
  }

  // =========================================================================
  // 4. SIMULADOR DE IMPACTO DE NUEVA INFRAESTRUCTURA
  // =========================================================================
  const infraSrc = new ol.source.Vector();
  const INFRA_STYLES = {
    1: new ol.style.Style({ fill: new ol.style.Fill({ color: 'rgba(22,163,74,.26)' }), stroke: new ol.style.Stroke({ color: '#16a34a', width: 2 }) }),
    2: new ol.style.Style({ fill: new ol.style.Fill({ color: 'rgba(37,99,235,.18)' }), stroke: new ol.style.Stroke({ color: '#2563eb', width: 2 }) }),
    3: new ol.style.Style({ fill: new ol.style.Fill({ color: 'rgba(217,119,6,.13)' }), stroke: new ol.style.Stroke({ color: '#d97706', width: 2, lineDash: [6, 4] }) }),
    pin: new ol.style.Style({ image: new ol.style.Circle({ radius: 9, fill: new ol.style.Fill({ color: '#dc2626' }), stroke: new ol.style.Stroke({ color: '#fff', width: 3 }) }) }),
  };
  const infraLayer = new ol.layer.Vector({
    source: infraSrc,
    zIndex: 995,
    style: (f) => INFRA_STYLES[f.get('anillo') || 'pin'] || INFRA_STYLES.pin,
  });
  map.addLayer(infraLayer);

  const MODOS_INFRA = {
    auto: { r: [4000, 12000, 25000], eti: ['5 min en auto (4 km)', '15 min en auto (12 km)', '30 min en auto (25 km)'] },
    pie: { r: [400, 1200, 2400], eti: ['5 min a pie (400 m)', '15 min a pie (1,2 km)', '30 min a pie (2,4 km)'] },
    radio: { r: [5000, 15000, 35000], eti: ['Cobertura óptima (5 km)', 'Cobertura media (15 km)', 'Cobertura extendida (35 km)'] },
  };
  const NOM_INFRA = { hospital: 'Hospital / Centro de salud', escuela: 'Escuela', antena: 'Antena telecom.', parada: 'Parada / Nodo vial' };
  let esperandoPinInfra = false;
  let ultimoPinInfra = null;

  async function calcularImpactoInfra(lon, lat) {
    ultimoPinInfra = [lon, lat];
    const tipo = ($('#infra-tipo') && $('#infra-tipo').value) || 'hospital';
    const modoKey = ($('#infra-modo') && $('#infra-modo').value) || 'auto';
    const modo = MODOS_INFRA[modoKey] || MODOS_INFRA.auto;
    const [r1, r2, r3] = modo.r;
    msg(`Calculando cobertura de ${NOM_INFRA[tipo]}…`);
    const vp = `lon:${lon.toFixed(6)};lat:${lat.toFixed(6)};r1:${r1};r2:${r2};r3:${r3}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:impacto_infraestructura&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    try {
      const j = await fetchJsonCached(u);
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      infraSrc.clear();
      feats.forEach((f) => infraSrc.addFeature(f));
      const pin = new ol.Feature(new ol.geom.Point(ol.proj.fromLonLat([lon, lat])));
      pin.set('anillo', 'pin');
      infraSrc.addFeature(pin);
      const ext = infraSrc.getExtent();
      if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 13, padding: [50, 50, 50, 50], duration: 300 });

      const nfmt = (v) => Number(v || 0).toLocaleString('es-AR');
      const rows = feats.sort((a, b) => Number(a.get('anillo')) - Number(b.get('anillo'))).map((f, i) => {
        const p = f.getProperties();
        return `<div class="infra-ring r${i + 1}">
          <div class="infra-ring-top"><span>${esc(modo.eti[i] || `Anillo ${i + 1}`)}</span><span>${nfmt(p.poblacion)} hab.</span></div>
          <div>${p.localidades} localidades · ${p.escuelas} escuelas · ${p.puentes} puentes · ${nfmt(p.area_km2)} km²</div>
        </div>`;
      }).join('');
      const p0 = feats[0] ? feats[0].getProperties() : {};
      const gap = `<div class="infra-gap"><strong>Brecha de cobertura actual:</strong> centro de salud IGN más cercano a <strong>${String(p0.salud_dist_km || 0).replace('.', ',')} km</strong> · escuela más cercana a <strong>${String(p0.escuela_dist_km || 0).replace('.', ',')} km</strong>.</div>`;
      const resEl = $('#infra-resumen');
      if (resEl) resEl.innerHTML = `<div class="infra-cards">${rows}</div>${gap}`;
      const pMax = feats[feats.length - 1] ? feats[feats.length - 1].getProperties() : {};
      msg(`${NOM_INFRA[tipo]}: alcanza ${nfmt(pMax.poblacion)} hab. en ${pMax.localidades || 0} localidades`);
    } catch (err) {
      msg('Error al simular impacto de infraestructura');
      console.error(err);
    }
  }

  const btnPlantar = $('#btn-plantar-infra');
  if (btnPlantar) {
    btnPlantar.addEventListener('click', () => {
      activar('nav');
      esperandoPinInfra = true;
      map.getTargetElement().style.cursor = 'crosshair';
      msg('Hacé clic en el mapa para plantar la nueva infraestructura');
    });
  }
  ['#infra-tipo', '#infra-modo'].forEach((s) => {
    const el = $(s);
    if (el) el.addEventListener('change', () => { if (ultimoPinInfra) calcularImpactoInfra(ultimoPinInfra[0], ultimoPinInfra[1]); });
  });
  map.on('singleclick', (ev) => {
    if (!esperandoPinInfra) return;
    esperandoPinInfra = false;
    map.getTargetElement().style.cursor = '';
    const [lon, lat] = ol.proj.toLonLat(ev.coordinate);
    calcularImpactoInfra(lon, lat);
  });

  // =========================================================================
  // 5. SELECCIÓN POR INFLUENCIA (BUFFER DINÁMICO CRUZADO EN POSTGIS)
  // =========================================================================
  let bufDraw = null;
  let bufWkt = null;
  let bufTimer = null;
  const bufRadioInp = $('#buf-radio');
  const bufRadioVal = $('#buf-radio-val');
  const bufResumen = $('#buf-resumen');

  function geomToWkt4326(geom) {
    const g = geom.clone().transform(view.getProjection(), 'EPSG:4326');
    if (g.getType() === 'Point') {
      const [x, y] = g.getCoordinates();
      return `POINT(${x.toFixed(6)} ${y.toFixed(6)})`;
    }
    if (g.getType() === 'LineString') {
      const pts = g.getCoordinates().slice(0, 40).map(([x, y]) => `${x.toFixed(5)} ${y.toFixed(5)}`).join(',');
      return `LINESTRING(${pts})`;
    }
    return null;
  }

  let bufAbort = null;
  async function ejecutarBufferCruzado() {
    if (!bufWkt) return;
    if (bufAbort) bufAbort.abort();
    bufAbort = new AbortController();
    const radioM = Number(bufRadioInp ? bufRadioInp.value : 3000) || 3000;
    const wktEsc = bufWkt.replace(/,/g, '\\,');
    const vp = `wkt:${wktEsc};radio_m:${radioM}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:influencia_cruzada&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    msg(`Cruzando capas dentro de ${formatear(radioM)}…`);
    try {
      const j = await fetchJsonCached(u, bufAbort.signal);
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      sel.clear();
      const porCat = {};
      let areaTxt = '';
      let totalEl = 0;
      feats.forEach((f) => {
        sel.addFeature(f);
        const cat = f.get('categoria') || 'Elemento';
        if (cat === 'Buffer') { areaTxt = f.get('detalle') || ''; return; }
        totalEl++;
        (porCat[cat] = porCat[cat] || []).push(f);
      });
      const chips = Object.entries(porCat).map(([k, arr]) => `<span class="buf-chip">${esc(k)}: <strong>${arr.length}</strong></span>`).join('');
      if (bufResumen) {
        bufResumen.innerHTML = `<p class="hint">Área de influencia: <strong>${esc(areaTxt || formatear(radioM))}</strong> · <strong>${totalEl}</strong> elemento(s)</p><div class="buf-chips">${chips || '<span class="hint">Sin elementos en este radio.</span>'}</div>`;
      }
      // Cargar también en Resultados
      const cont = $('#res');
      if (cont) {
        cont.innerHTML = `<p class="hint">Cruce por buffer dinámico (${formatear(radioM)} · ${esc(areaTxt)})</p>`;
        Object.entries(porCat).forEach(([cat, lista]) => {
          const d = document.createElement('div'); d.className = 'grp';
          d.innerHTML = `<h4>${esc(cat)} (${lista.length})</h4>`;
          lista.forEach((f) => {
            const p = f.getProperties();
            const det = document.createElement('details'); det.className = 'feat';
            const distTxt = formatear(Number(p.dist_m || 0));
            det.innerHTML = `<summary>${esc(p.nombre)} · ${esc(distTxt)}</summary><table><tr><td>distancia</td><td>${esc(distTxt)}</td></tr>${p.detalle ? `<tr><td>detalle</td><td>${esc(p.detalle)}</td></tr>` : ''}</table>`;
            det.addEventListener('toggle', () => {
              if (!det.open || !f.getGeometry()) return;
              const e2 = f.getGeometry().getExtent();
              if (!ol.extent.isEmpty(e2)) view.fit(e2, { maxZoom: 14, padding: [40, 40, 40, 40], duration: 250 });
            });
            d.appendChild(det);
          });
          cont.appendChild(d);
        });
      }
      actualizarBadgeResultados(totalEl);
      msg(`Buffer ${formatear(radioM)}: ${totalEl} elemento(s) cruzados`);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      msg('Error en el cruce por buffer');
      console.error(err);
    }
  }

  function iniciarDibujoBuffer(tipo) {
    activar('nav');
    if (bufDraw) { map.removeInteraction(bufDraw); bufDraw = null; }
    const bP = $('#btn-buf-punto');
    const bL = $('#btn-buf-linea');
    if (bP) bP.classList.toggle('on', tipo === 'Point');
    if (bL) bL.classList.toggle('on', tipo === 'LineString');
    bufDraw = new ol.interaction.Draw({ source: new ol.source.Vector(), type: tipo });
    bufDraw.on('drawend', (e) => {
      bufWkt = geomToWkt4326(e.feature.getGeometry());
      map.removeInteraction(bufDraw);
      bufDraw = null;
      map.getTargetElement().style.cursor = '';
      ejecutarBufferCruzado();
    });
    map.addInteraction(bufDraw);
    map.getTargetElement().style.cursor = 'crosshair';
    msg(tipo === 'Point' ? 'Hacé clic en el mapa para fijar el punto del buffer' : 'Dibujá la línea (doble clic para terminar)');
  }

  const btnBufP = $('#btn-buf-punto');
  const btnBufL = $('#btn-buf-linea');
  if (btnBufP) btnBufP.addEventListener('click', () => iniciarDibujoBuffer('Point'));
  if (btnBufL) btnBufL.addEventListener('click', () => iniciarDibujoBuffer('LineString'));
  if (bufRadioInp) {
    bufRadioInp.addEventListener('input', () => {
      const m = Number(bufRadioInp.value) || 3000;
      if (bufRadioVal) bufRadioVal.textContent = formatear(m);
      if (!bufWkt) return;
      clearTimeout(bufTimer);
      bufTimer = setTimeout(ejecutarBufferCruzado, 220);
    });
  }

  // Limpiar también infraLayer y dashboard al pulsar Limpiar
  const btnLimpiar = $('#limpiar');
  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      infraSrc.clear();
      ultimoPinInfra = null;
      esperandoPinInfra = false;
      bufWkt = null;
      if (bufDraw) { map.removeInteraction(bufDraw); bufDraw = null; }
      if ($('#infra-resumen')) $('#infra-resumen').innerHTML = '';
      if (bufResumen) bufResumen.innerHTML = '';
      if (dashEl) dashEl.classList.add('oculto');
    });
  }

  // =========================================================================
  // 6. CHAT CON EL MAPA (TEXT-TO-SPATIAL) + BUSCADOR EN LENGUAJE NATURAL (IA)
  // =========================================================================
  const CFG_KEY = 'tpi-ia-cfg-v3';
  const selProv = $('#ia-proveedor');
  const inpMod = $('#ia-modelo');
  const inpEnd = $('#ia-endpoint');
  const inpKey = $('#ia-apikey');
  const chatEl = $('#ia-chat');

  function leerCfgIa() {
    try {
      return Object.assign({ proveedor: 'local', modelo: 'gemini-2.5-flash', endpoint: 'https://openrouter.ai/api/v1/chat/completions', apikey: '' }, JSON.parse(localStorage.getItem(CFG_KEY) || '{}'));
    } catch (e) {
      return { proveedor: 'local', modelo: 'gemini-2.5-flash', endpoint: '', apikey: '' };
    }
  }
  function guardarCfgIa(cfg) {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* ignorar */ }
  }
  function refrescarUiCfgIa() {
    const prov = selProv ? selProv.value : 'local';
    const esExterno = prov !== 'local';
    $('#ia-modelo-wrap')?.classList.toggle('oculto', !esExterno);
    $('#ia-key-wrap')?.classList.toggle('oculto', !esExterno);
    $('#ia-endpoint-wrap')?.classList.toggle('oculto', prov !== 'custom');
    const mod = (inpMod && inpMod.value.trim()) || '';
    const etiq = prov === 'local' ? 'Local' : `${prov}${mod ? ' · ' + mod.slice(0, 18) : ''}`;
    if ($('#ia-estado-badge')) $('#ia-estado-badge').textContent = etiq;
    if ($('#ia-prov-tag')) $('#ia-prov-tag').textContent = prov === 'local' ? 'Local' : prov.toUpperCase();
  }
  const cfgInit = leerCfgIa();
  if (selProv) selProv.value = cfgInit.proveedor;
  if (inpMod) inpMod.value = cfgInit.modelo || 'gemini-2.5-flash';
  if (inpEnd) inpEnd.value = cfgInit.endpoint || 'https://openrouter.ai/api/v1/chat/completions';
  if (inpKey) inpKey.value = cfgInit.apikey || '';
  refrescarUiCfgIa();

  if (selProv) {
    selProv.addEventListener('change', () => {
      if (selProv.value === 'gemini' && inpMod && !inpMod.value) inpMod.value = 'gemini-2.5-flash';
      if (selProv.value === 'openai' && inpMod && (!inpMod.value || inpMod.value.startsWith('gemini'))) inpMod.value = 'gpt-4o-mini';
      refrescarUiCfgIa();
    });
  }
  $('#btn-ia-guardar')?.addEventListener('click', () => {
    const cfg = {
      proveedor: selProv.value,
      modelo: inpMod.value.trim(),
      endpoint: inpEnd.value.trim(),
      apikey: inpKey.value.trim(),
    };
    guardarCfgIa(cfg);
    refrescarUiCfgIa();
    if ($('#ia-config-det')) $('#ia-config-det').open = false;
    msg(`Configuración IA guardada (${cfg.proveedor}${cfg.modelo && cfg.proveedor !== 'local' ? ': ' + cfg.modelo : ''})`);
  });
  $('#btn-ia-borrar-key')?.addEventListener('click', () => {
    if (inpKey) inpKey.value = '';
    const cfg = leerCfgIa();
    cfg.apikey = '';
    cfg.proveedor = 'local';
    if (selProv) selProv.value = 'local';
    guardarCfgIa(cfg);
    refrescarUiCfgIa();
    msg('API key borrada; vuelto a modo local');
  });

  function agregarBurbuja(rol, texto, sqlDebug) {
    if (!chatEl) return;
    const div = document.createElement('div');
    div.className = `chat-msg ${rol}`;
    div.innerHTML = `<p>${esc(texto)}</p>` + (sqlDebug
      ? `<details class="chat-sql"><summary>Ver consulta espacial</summary><pre>${esc(sqlDebug)}</pre></details>`
      : '');
    chatEl.appendChild(div);
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  function activarCapasLista(ids) {
    if (!Array.isArray(ids) || !ids.length) return;
    ids.forEach((id) => {
      if (!capas[id]) return;
      capas[id].setVisible(true);
      const chk = document.getElementById(`c-${id}`);
      if (chk) chk.checked = true;
    });
    actualizarContadores();
    renderOrdenCapas();
  }

  // Parser local inteligente (funciona sin API key)
  function parsearConsultaLocal(texto) {
    const q = norm(texto);
    // 1) Dashboard / estadísticas de localidad
    if (/\b(estadistica|estadisticas|dashboard|resumen|datos de)\b/.test(q)) {
      const mLoc = q.match(/(?:de|en|sobre)\s+([a-z ]{3,30})/);
      const loc = mLoc ? mLoc[1].replace(/\b(chaco|corrientes|formosa|santa fe|radio|km)\b/g, '').trim() : 'resistencia';
      const mRad = q.match(/(\d+)\s*km/);
      return {
        accion: 'dashboard',
        localidad: loc || 'resistencia',
        radio_km: mRad ? Math.min(50, Math.max(1, Number(mRad[1]))) : 10,
        explicacion: `Abriendo el dashboard de estadísticas espaciales para "${loc || 'Resistencia'}".`,
      };
    }
    // 2) Simulador de obra RN 11
    if (/\b(simular|simulacion|obra)\b/.test(q)) {
      const mTramo = q.match(/(\d+(?:\.\d+)?)\s*(?:a|-|hasta)\s*(\d+(?:\.\d+)?)/);
      const mRad = q.match(/radio\s*(?:de\s*)?(\d+)/) || q.match(/(\d+)\s*km/);
      return {
        accion: 'simulador',
        desde_km: mTramo ? Number(mTramo[1]) : 0,
        hasta_km: mTramo ? Number(mTramo[2]) : 172.4,
        radio_km: mRad ? Math.min(50, Math.max(1, Number(mRad[1]))) : 10,
        explicacion: 'Ejecutando el simulador de obra sobre la Ruta Nacional 11 en PostGIS.',
      };
    }

    // 3) Detectar capa origen y capa de referencia
    const ORIGENES = [
      ['edif_educacion', /\b(escuela|escuelas|colegio|colegios|educacion|educativo)\b/],
      ['edificio_de_salud_ips', /\b(hospital|hospitales|salud|clinica|clinicas|salita)\b/],
      ['edificio_de_seguridad_ips', /\b(seguridad|policia|comisaria|comisarias)\b/],
      ['edificio_publico_ips', /\b(edificio publico|edificios publicos|municipalidad|gobierno)\b/],
      ['puente_red_vial_puntos', /\b(puente|puentes)\b/],
      ['edif_religiosos', /\b(iglesia|iglesias|religioso|religiosos)\b/],
      ['edif_depor_y_esparcimiento', /\b(deporte|estadio|club|esparcimiento)\b/],
      ['edif_construcciones_turisticas', /\b(turismo|turistico|turisticas)\b/],
      ['infraestructura_aeroportuaria_punto', /\b(aeropuerto|aerodromo|pista)\b/],
      ['observaciones', /\b(observacion|observaciones)\b/],
      ['localidades', /\b(localidad|localidades|ciudad|ciudades|pueblo|pueblos)\b/],
    ];
    const REFS = [
      ['curso_de_agua_hid', /\b(rio|rios|arroyo|arroyos|curso de agua|cursos de agua|inundable|cauce)\b/],
      ['espejo_de_agua_hid', /\b(laguna|lagunas|espejo de agua|espejos de agua|lago|embalse)\b/],
      ['r11_chaco', /\b(ruta 11|rn ?11|ruta nacional 11)\b/],
      ['red_ferroviaria', /\b(ferrocarril|tren|ferroviaria|vias del tren)\b/],
      ['red_vial', /\b(ruta|rutas|red vial|camino|caminos)\b/],
      ['veg_cultivos', /\b(cultivo|cultivos|agricola)\b/],
      ['veg_arborea', /\b(bosque|bosques|monte|arborea)\b/],
      ['puente_red_vial_puntos', /\b(puente|puentes)\b/],
      ['edificio_de_salud_ips', /\b(hospital|hospitales|salud)\b/],
    ];

    let origen = '';
    for (const [id, re] of ORIGENES) { if (re.test(q)) { origen = id; break; } }
    let ref = 'none';
    for (const [id, re] of REFS) {
      if (id !== origen && re.test(q)) { ref = id; break; }
    }

    // Distancia en m o km
    let distM = 5000;
    const mKm = q.match(/(\d+(?:[.,]\d+)?)\s*(?:km|kilometro|kilometros)/);
    const mMet = q.match(/(\d+(?:[.,]\d+)?)\s*(?:m|metro|metros)\b/);
    if (mKm) distM = Math.round(Number(mKm[1].replace(',', '.')) * 1000);
    else if (mMet) distM = Math.round(Number(mMet[1].replace(',', '.')));
    else if (ref === 'curso_de_agua_hid' || ref === 'espejo_de_agua_hid') distM = 1000;
    else if (ref === 'r11_chaco') distM = 15000;

    // Población mínima
    let minHab = 0;
    const mHab = q.match(/(?:mas de|mayor a|superiores a|>|>=)\s*(\d[\d.\s]*)\s*(?:hab|habitantes|personas)?/);
    if (mHab) minHab = Number(mHab[1].replace(/[^\d]/g, '')) || 0;

    // Provincia
    const PROVS = ['chaco', 'corrientes', 'formosa', 'santa fe', 'santiago del estero', 'salta', 'misiones', 'tucuman', 'cordoba', 'buenos aires'];
    let prov = '';
    for (const pr of PROVS) { if (q.includes(pr)) { prov = pr.replace(/\b\w/g, (c) => c.toUpperCase()); break; } }

    // Localidad conocida en texto
    let loc = '';
    const mLoc = q.match(/(?:cerca de|en|de)\s+(resistencia|fontana|barranqueras|vilelas|saenz pena|villa angela|charata|castelli|san martin|las brenas|quitilipi|machagai|margarita belen|colonia benitez|basail|las palmas|la leonesa|makalle|tirol)/);
    if (mLoc) loc = mLoc[1];

    if (!prov && !loc) prov = 'Chaco';

    if (origen) {
      const activarCapas = [origen];
      if (ref !== 'none') activarCapas.push(ref);
      return {
        accion: 'cruce',
        origen,
        ref,
        dist_m: distM,
        prov: loc ? '' : prov,
        min_hab: minHab,
        loc,
        activar_capas: activarCapas,
        explicacion: `Consultando ${CAPA_POR_ID[origen]?.titulo || origen}` +
          (ref !== 'none' ? ` a ≤ ${formatear(distM)} de ${CAPA_POR_ID[ref]?.titulo || ref}` : '') +
          (loc ? ` en el entorno de ${loc}` : (prov ? ` en ${prov}` : '')) +
          (minHab > 0 ? ` con ≥ ${minHab.toLocaleString('es-AR')} hab.` : '') + '.',
      };
    }

    // 4) Si solo menciona prender capas
    const capasMatch = CAPAS.filter((c) => q.includes(norm(c.titulo)) || q.includes(c.id)).map((c) => c.id);
    if (capasMatch.length) {
      return {
        accion: 'capas',
        activar_capas: capasMatch,
        localidad: loc,
        explicacion: `Activando ${capasMatch.length} capa(s) solicitada(s) en el mapa.`,
      };
    }

    // Fallback: buscar localidad
    return {
      accion: 'buscar',
      localidad: texto.replace(/^(mostrar|mostrame|buscar|ir a|centrar en|donde esta)\s+/i, '').trim() || 'Resistencia',
      explicacion: `Buscando "${texto}" en localidades del IGN.`,
    };
  }

  const SYSTEM_PROMPT_IA = `Sos un asistente GIS experto para el visor web SIG IGN 250 (PostGIS + GeoServer) enfocado en la provincia del Chaco y Argentina.
Devolvé EXCLUSIVAMENTE un objeto JSON válido (sin texto fuera del JSON) con alguna de estas acciones:
1) Cruce espacial / filtro (preferido para preguntas de ubicación, cercanía, atributos o condiciones):
{"accion":"cruce","origen":"<capa_origen>","ref":"<capa_ref_o_none>","dist_m":<metros_50_a_100000>,"prov":"<Provincia_o_vacio>","min_hab":<entero_0_o_mas>,"loc":"<localidad_o_vacio>","activar_capas":["<id1>","<id2>"],"explicacion":"<breve explicación en español>"}
Capas origen válidas: edif_educacion, edificio_de_salud_ips, edificio_de_seguridad_ips, edificio_publico_ips, puente_red_vial_puntos, localidades, edif_religiosos, edif_depor_y_esparcimiento, edif_construcciones_turisticas, infraestructura_aeroportuaria_punto, observaciones.
Capas ref válidas: curso_de_agua_hid, espejo_de_agua_hid, red_vial, red_ferroviaria, r11_chaco, localidades, puente_red_vial_puntos, edificio_de_salud_ips, edif_educacion, veg_cultivos, veg_arborea, none.
2) Estadísticas/dashboard de una localidad:
{"accion":"dashboard","localidad":"<nombre>","radio_km":10,"explicacion":"..."}
3) Simulador de obra en RN 11 (0 a 172.4 km, radio 1 a 50 km):
{"accion":"simulador","desde_km":0,"hasta_km":172.4,"radio_km":10,"explicacion":"..."}
4) Solo activar capas y/o centrar localidad:
{"accion":"capas","activar_capas":["<id>"],"localidad":"<nombre_o_vacio>","explicacion":"..."}
Si no se especifica provincia ni localidad, usá prov:"Chaco". Si mencionan "zona inundable" o "río", usá ref:"curso_de_agua_hid" o "espejo_de_agua_hid".`;

  function extraerJson(texto) {
    const limpio = String(texto || '').replace(/```json/gi, '').replace(/```/g, '').trim();
    const i = limpio.indexOf('{');
    const f = limpio.lastIndexOf('}');
    if (i === -1 || f === -1) throw new Error('Respuesta sin JSON');
    return JSON.parse(limpio.slice(i, f + 1));
  }

  async function consultarLlmExterno(prompt, cfg) {
    if (!cfg.apikey) throw new Error('Falta configurar la API Key');
    const modelo = cfg.modelo || (cfg.proveedor === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini');
    if (cfg.proveedor === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(cfg.apikey)}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT_IA }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
      const txt = j.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return extraerJson(txt);
    }
    // OpenAI o endpoint compatible OpenAI (OpenRouter, Groq, Ollama, etc.)
    const endpoint = cfg.proveedor === 'custom' && cfg.endpoint
      ? cfg.endpoint
      : 'https://api.openai.com/v1/chat/completions';
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apikey}` },
      body: JSON.stringify({
        model: modelo,
        temperature: 0.1,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT_IA },
          { role: 'user', content: prompt },
        ],
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
    const txt = j.choices?.[0]?.message?.content || '';
    return extraerJson(txt);
  }

  async function ejecutarPlanEspacial(plan) {
    if (Array.isArray(plan.activar_capas)) activarCapasLista(plan.activar_capas);

    if (plan.accion === 'dashboard') {
      const q = norm(plan.localidad || 'resistencia').replace(/[^a-z0-9 .\-]/g, ' ').trim();
      const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:buscar_localidades&outputFormat=application/json&viewparams=${encodeURIComponent('q:' + q)}`;
      const j = await (await fetch(u)).json();
      const f0 = j.features && j.features[0];
      if (!f0) {
        agregarBurbuja('bot', `No encontré la localidad "${plan.localidad}".`, JSON.stringify(plan, null, 2));
        return;
      }
      const gid = f0.properties.gid || Number(String(f0.id).split('.').pop());
      const stats = await abrirDashboardLocalidad(gid, plan.radio_km || 10);
      const sqlTxt = `SELECT * FROM estadisticas_localidad(gid=${gid}, radio_km=${plan.radio_km || 10});`;
      agregarBurbuja('bot', stats
        ? `Dashboard de ${stats.nombre}: ${Number(stats.canthab).toLocaleString('es-AR')} hab., ${stats.km_rutas} km de rutas, ${stats.km_agua} km de cursos de agua y ${stats.escuelas} escuelas en ${plan.radio_km || 10} km.`
        : plan.explicacion, sqlTxt);
      return;
    }

    if (plan.accion === 'simulador') {
      setTab('analisis', true);
      setSubAnalisis('sim');
      if ($('#sim-desde')) $('#sim-desde').value = plan.desde_km ?? 0;
      if ($('#sim-hasta')) $('#sim-hasta').value = plan.hasta_km ?? 172.4;
      if ($('#sim-radio')) $('#sim-radio').value = plan.radio_km ?? 10;
      if ($('#sim-radio-val')) $('#sim-radio-val').textContent = `${plan.radio_km ?? 10} km`;
      await simularObra();
      agregarBurbuja('bot', plan.explicacion || 'Simulación de obra ejecutada.', `simulador_obra(desde_km=${plan.desde_km ?? 0}, hasta_km=${plan.hasta_km ?? 172.4}, radio_km=${plan.radio_km ?? 10})`);
      return;
    }

    if (plan.accion === 'capas') {
      if (plan.localidad) await T.buscarLocalidad(plan.localidad);
      agregarBurbuja('bot', plan.explicacion || 'Capas activadas en el mapa.', JSON.stringify(plan, null, 2));
      return;
    }

    if (plan.accion === 'buscar') {
      setTab('buscar', true);
      if ($('#buscar-loc')) $('#buscar-loc').value = plan.localidad || '';
      await T.buscarLocalidad(plan.localidad || '');
      agregarBurbuja('bot', plan.explicacion || `Búsqueda realizada para "${plan.localidad}".`, `buscar_localidades(q='${plan.localidad || ''}')`);
      return;
    }

    // Acción por defecto: cruce espacial en PostGIS (tpi:cruce_espacial)
    const origen = plan.origen || 'localidades';
    const ref = plan.ref || 'none';
    const distM = Math.max(50, Math.min(100000, Math.round(Number(plan.dist_m) || 1000)));
    const prov = String(plan.prov || '').replace(/[^a-zA-Z0-9 áéíóúüñÁÉÍÓÚÜÑ]/g, '').trim();
    const minHab = Math.max(0, Math.round(Number(plan.min_hab) || 0));
    const loc = String(plan.loc || '').replace(/[^a-zA-Z0-9 áéíóúüñÁÉÍÓÚÜÑ.\-]/g, '').trim();

    const vp = `origen:${origen};ref:${ref};dist_m:${distM};prov:${prov};min_hab:${minHab};loc:${loc}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:cruce_espacial&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    msg('Ejecutando consulta espacial en PostGIS…');
    const j = await (await fetch(u)).json();
    const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
    sel.clear();
    feats.forEach((f) => sel.addFeature(f));
    if (feats.length) {
      const ext = sel.getExtent();
      if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 13, padding: [55, 55, 55, 55], duration: 350 });
    }

    // Cargar en Resultados (sin sacar al usuario del Chat, pero actualizando badge y lista)
    const cont = $('#res');
    if (cont) {
      cont.innerHTML = `<p class="hint">Consulta IA: ${esc(plan.explicacion || '')}</p>`;
      if (feats.length) {
        const d = document.createElement('div'); d.className = 'grp';
        d.innerHTML = `<h4>${esc(feats[0].get('capa') || origen)} (${feats.length})</h4>`;
        feats.forEach((f) => {
          const p = f.getProperties();
          const det = document.createElement('details'); det.className = 'feat';
          const distSub = Number(p.dist_m) > 0 ? ` · ${formatear(Number(p.dist_m))}` : '';
          det.innerHTML = `<summary>${esc(p.nombre)}${esc(distSub)}</summary><table>${p.detalle ? `<tr><td>detalle</td><td>${esc(p.detalle)}</td></tr>` : ''}${Number(p.dist_m) > 0 ? `<tr><td>distancia</td><td>${esc(formatear(Number(p.dist_m)))}</td></tr>` : ''}</table>`;
          det.addEventListener('toggle', () => {
            if (!det.open || !f.getGeometry()) return;
            const e2 = f.getGeometry().getExtent();
            if (!ol.extent.isEmpty(e2)) view.fit(e2, { maxZoom: 14, padding: [40, 40, 40, 40], duration: 250 });
          });
          d.appendChild(det);
        });
        cont.appendChild(d);
      } else {
        cont.innerHTML += '<p class="hint">Sin elementos que cumplan todos los criterios.</p>';
      }
    }
    actualizarBadgeResultados(feats.length);

    const sqlResumen = `SELECT * FROM analisis.fn_cruce_espacial(\n  origen='${origen}', ref='${ref}', dist_m=${distM},\n  prov='${prov}', min_hab=${minHab}, loc='${loc}'\n); -- ${feats.length} resultado(s)`;
    agregarBurbuja('bot', `${plan.explicacion || 'Consulta ejecutada.'} Encontré ${feats.length} elemento(s) y los resalté en el mapa (ver detalle en la pestaña Resultados).`, sqlResumen);
    msg(`IA: ${feats.length} elemento(s) resaltado(s)`);
  }

  async function enviarPreguntaMapa(texto) {
    const prompt = String(texto || '').trim();
    if (!prompt) return;
    setTab('ia', true);
    agregarBurbuja('user', prompt);
    const cfg = leerCfgIa();
    let plan = null;
    if (cfg.proveedor !== 'local' && cfg.apikey) {
      msg(`Consultando modelo ${cfg.modelo || cfg.proveedor}…`);
      try {
        plan = await consultarLlmExterno(prompt, cfg);
      } catch (err) {
        agregarBurbuja('bot', `No se pudo contactar la API (${err.message}). Ejecuto el motor espacial local como respaldo.`);
        plan = parsearConsultaLocal(prompt);
      }
    } else {
      plan = parsearConsultaLocal(prompt);
    }
    try {
      await ejecutarPlanEspacial(plan);
    } catch (err) {
      agregarBurbuja('bot', `Error al ejecutar la consulta espacial: ${err.message}`);
      console.error(err);
    }
  }

  $('#frm-ia-chat')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#ia-chat-input');
    const q = inp ? inp.value : '';
    if (inp) inp.value = '';
    enviarPreguntaMapa(q);
  });
  $('#ia-quick-bar')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#ia-quick-input');
    const q = inp ? inp.value : '';
    if (inp) inp.value = '';
    enviarPreguntaMapa(q);
  });
  document.querySelectorAll('.ia-ejemplos button[data-prompt]').forEach((b) => {
    b.addEventListener('click', () => enviarPreguntaMapa(b.dataset.prompt));
  });

  // =========================================================================
  // 7. EXPORTACIÓN DE DATOS (CSV CON BOM UTF-8 Y GEOJSON)
  // =========================================================================
  function descargarArchivo(nombre, contenido, mime) {
    const blob = new Blob([contenido], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function featuresACsv(feats, todasCols = false) {
    if (!feats.length) return '';
    const colsSet = new Set();
    const ocultar = T.OCULTAR || /^$/;
    feats.forEach((f) => {
      const p = f.getProperties();
      Object.keys(p).forEach((k) => {
        if (k === f.getGeometryName()) return;
        if (!todasCols && ocultar.test(k)) return;
        colsSet.add(k);
      });
    });
    const cols = [...colsSet];
    const escCsv = (v) => {
      const s = v == null ? '' : String(v);
      return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lineas = [cols.concat(['lon', 'lat']).map(escCsv).join(',')];
    feats.forEach((f) => {
      const p = f.getProperties();
      let lon = '', lat = '';
      if (f.getGeometry()) {
        const ext = f.getGeometry().getExtent();
        if (!ol.extent.isEmpty(ext)) {
          const c = ol.proj.toLonLat(ol.extent.getCenter(ext));
          lon = c[0].toFixed(6);
          lat = c[1].toFixed(6);
        }
      }
      lineas.push(cols.map((k) => escCsv(p[k])).concat([lon, lat]).join(','));
    });
    return '\uFEFF' + lineas.join('\r\n');
  }

  function featuresAGeoJson(feats) {
    const fmt = new ol.format.GeoJSON();
    return fmt.writeFeatures(feats, {
      dataProjection: 'EPSG:4326',
      featureProjection: view.getProjection(),
      decimals: 6,
    });
  }

  function exportarSeleccion(formato) {
    const feats = sel.getFeatures();
    if (!feats.length) {
      msg('No hay elementos seleccionados para exportar');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    if (formato === 'csv') {
      descargarArchivo(`seleccion_sig_${stamp}.csv`, featuresACsv(feats, false), 'text/csv;charset=utf-8');
      msg(`Exportados ${feats.length} elemento(s) a CSV`);
    } else {
      descargarArchivo(`seleccion_sig_${stamp}.geojson`, featuresAGeoJson(feats), 'application/geo+json;charset=utf-8');
      msg(`Exportados ${feats.length} elemento(s) a GeoJSON`);
    }
  }

  // =========================================================================
  // 8. VISOR DE TABLA SQL DE ENTIDADES POR CAPA + EXPORTACIÓN
  // =========================================================================
  const dlgTabla = $('#dlg-tabla');
  const tblWrap = $('#tbl-wrap');
  const tblFiltro = $('#tbl-filtro');
  const tblSoloBbox = $('#tbl-solo-bbox');
  const tblTodasCols = $('#tbl-todas-cols');
  const TABLA_PAGE = 50;
  let tblEstado = { id: null, start: 0, total: 0, feats: [] };

  function esquemaDeCapa(id) {
    return (id === 'r11_chaco' || id === 'r11_buffers' || id === 'r11_linea') ? 'analisis' : 'ign';
  }

  function urlWfsTabla(id, start, count, soloBbox) {
    let u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:${id}&count=${count}&startIndex=${start}&outputFormat=application/json&srsName=EPSG:4326`;
    if (soloBbox) {
      const [x1, y1, x2, y2] = ol.proj.transformExtent(view.calculateExtent(map.getSize()), view.getProjection(), 'EPSG:4326');
      u += `&cql_filter=${encodeURIComponent(`BBOX(geom,${x1.toFixed(5)},${y1.toFixed(5)},${x2.toFixed(5)},${y2.toFixed(5)},'EPSG:4326')`)}`;
    }
    return u;
  }

  function renderTablaSql() {
    if (!tblWrap) return;
    const q = norm(tblFiltro ? tblFiltro.value.trim() : '');
    const todas = !!(tblTodasCols && tblTodasCols.checked);
    const ocultar = T.OCULTAR || /^$/;
    const feats = tblEstado.feats.filter((f) => {
      if (!q) return true;
      const p = f.getProperties();
      return Object.keys(p).some((k) => k !== f.getGeometryName() && norm(p[k]).includes(q));
    });
    if (!feats.length) {
      tblWrap.innerHTML = '<p class="hint" style="padding:14px">Sin entidades para mostrar con el filtro actual.</p>';
      return;
    }
    const colsSet = new Set();
    feats.forEach((f) => {
      const p = f.getProperties();
      Object.keys(p).forEach((k) => {
        if (k === f.getGeometryName()) return;
        if (!todas && ocultar.test(k)) return;
        if (p[k] !== null && p[k] !== '') colsSet.add(k);
      });
    });
    let cols = [...colsSet];
    if (!cols.length) {
      Object.keys(feats[0].getProperties()).forEach((k) => { if (k !== feats[0].getGeometryName()) cols.push(k); });
    }
    if (!todas && cols.length > 10) cols = cols.slice(0, 10);

    const thead = `<tr><th>Mapa</th>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
    const tbody = feats.map((f, i) => {
      const p = f.getProperties();
      return `<tr data-ridx="${i}"><td><button type="button" class="btn-ir-row">Ver</button></td>${cols.map((c) => `<td title="${esc(p[c] ?? '')}">${esc(p[c] ?? '')}</td>`).join('')}</tr>`;
    }).join('');
    tblWrap.innerHTML = `<table class="sql-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table>`;
    tblWrap.querySelectorAll('tbody tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        const f = feats[Number(tr.dataset.ridx)];
        if (!f) return;
        sel.clear();
        sel.addFeature(f);
        if (dlgTabla) dlgTabla.close();
        enfocarElementoSeleccionado(0);
      });
    });
  }

  let tblAbort = null;
  async function cargarPaginaTabla(id, start) {
    const c = CAPA_POR_ID[id];
    if (!c) return;
    if (tblAbort) tblAbort.abort();
    tblAbort = new AbortController();
    tblEstado.id = id;
    tblEstado.start = Math.max(0, start);
    const soloBbox = !!(tblSoloBbox && tblSoloBbox.checked);
    if ($('#tbl-titulo')) $('#tbl-titulo').textContent = `Tabla SQL: ${c.titulo}`;
    if ($('#tbl-meta')) $('#tbl-meta').textContent = `PostGIS ${esquemaDeCapa(id)}.${id} · cargando…`;
    if (tblWrap) tblWrap.innerHTML = '<p class="hint" style="padding:14px">Consultando tabla SQL vía WFS…</p>';
    try {
      const j = await fetchJsonCached(urlWfsTabla(id, tblEstado.start, TABLA_PAGE, soloBbox), tblAbort.signal);
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      tblEstado.feats = feats;
      tblEstado.total = Number(j.numberMatched ?? feats.length);
      const desde = feats.length ? tblEstado.start + 1 : 0;
      const hasta = tblEstado.start + feats.length;
      if ($('#tbl-meta')) {
        $('#tbl-meta').textContent = `Tabla PostGIS: ${esquemaDeCapa(id)}.${id} · ${tblEstado.total.toLocaleString('es-AR')} entidad(es)${soloBbox ? ' en vista actual' : ''}`;
      }
      if ($('#tbl-rango')) $('#tbl-rango').textContent = feats.length ? `Mostrando ${desde}–${hasta} de ${tblEstado.total.toLocaleString('es-AR')}` : '0 registros';
      if ($('#tbl-prev')) $('#tbl-prev').disabled = tblEstado.start <= 0;
      if ($('#tbl-next')) $('#tbl-next').disabled = hasta >= tblEstado.total;
      renderTablaSql();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (tblWrap) tblWrap.innerHTML = '<p class="hint" style="padding:14px">Error al cargar la tabla SQL.</p>';
      console.error(err);
    }
  }

  async function abrirTablaCapa(id) {
    if (!dlgTabla || !CAPA_POR_ID[id]) return;
    if (tblFiltro) tblFiltro.value = '';
    if (!dlgTabla.open) dlgTabla.showModal();
    await cargarPaginaTabla(id, 0);
  }

  async function exportarTablaCapa(formato) {
    if (!tblEstado.id) return;
    const id = tblEstado.id;
    const soloBbox = !!(tblSoloBbox && tblSoloBbox.checked);
    const todas = !!(tblTodasCols && tblTodasCols.checked);
    msg(`Exportando ${id} (${formato.toUpperCase()})…`);
    try {
      const j = await (await fetch(urlWfsTabla(id, 0, 2000, soloBbox))).json();
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      if (!feats.length) { msg('Sin datos para exportar'); return; }
      const suf = soloBbox ? '_vista' : '';
      if (formato === 'csv') {
        descargarArchivo(`${id}${suf}.csv`, featuresACsv(feats, todas), 'text/csv;charset=utf-8');
      } else {
        descargarArchivo(`${id}${suf}.geojson`, featuresAGeoJson(feats), 'application/geo+json;charset=utf-8');
      }
      msg(`Exportadas ${feats.length} entidad(es) de ${id} a ${formato.toUpperCase()}`);
    } catch (err) {
      msg('Error al exportar datos');
      console.error(err);
    }
  }

  $('#tbl-cerrar')?.addEventListener('click', () => dlgTabla && dlgTabla.close());
  $('#tbl-filtro')?.addEventListener('input', renderTablaSql);
  $('#tbl-todas-cols')?.addEventListener('change', renderTablaSql);
  $('#tbl-solo-bbox')?.addEventListener('change', () => { if (tblEstado.id) cargarPaginaTabla(tblEstado.id, 0); });
  $('#tbl-prev')?.addEventListener('click', () => { if (tblEstado.id) cargarPaginaTabla(tblEstado.id, Math.max(0, tblEstado.start - TABLA_PAGE)); });
  $('#tbl-next')?.addEventListener('click', () => { if (tblEstado.id) cargarPaginaTabla(tblEstado.id, tblEstado.start + TABLA_PAGE); });
  $('#tbl-exp-csv')?.addEventListener('click', () => exportarTablaCapa('csv'));
  $('#tbl-exp-geojson')?.addEventListener('click', () => exportarTablaCapa('geojson'));

  // =========================================================================
  // 9. PANEL FLOTANTE DE LEYENDAS ACTIVAS (MINIMIZABLE Y ACOPLABLE)
  // =========================================================================
  const legendDock = $('#legend-dock');
  const legBody = $('#leg-body');
  const legTitulo = $('#leg-titulo');
  const btnLegMin = $('#btn-leg-min');
  const btnLegDock = $('#btn-leg-dock');
  const btnToggleLegend = $('#btn-toggle-legend');
  const legSlot = $('#legend-panel-slot');
  const appRoot = $('#app');

  let legFirma = '';
  let legResTimer = null;
  function renderLeyendasActivas(forzar = false) {
    if (!legBody) return;
    const orden = T.getOrdenCapas ? T.getOrdenCapas() : CAPAS.map((c) => c.id);
    const activas = [...orden].reverse().filter((id) => capas[id] && capas[id].getVisible());
    if (legTitulo) legTitulo.textContent = `Leyendas (${activas.length})`;
    if (!forzar && legendDock && (legendDock.classList.contains('oculto') || legendDock.classList.contains('minimizado'))) return;
    const zoomBucket = Math.round((view.getZoom() || 7) * 2);
    const firma = `${zoomBucket}|${activas.join(',')}`;
    if (!forzar && firma === legFirma) return;
    legFirma = firma;
    if (!activas.length) {
      legBody.innerHTML = '<p class="hint" style="margin:0">No hay capas activas.</p>';
      return;
    }
    legBody.innerHTML = activas.map((id) => {
      const c = CAPA_POR_ID[id];
      return `<div class="leg-item"><span>${esc(c ? c.titulo : id)}</span><img src="${urlLeyenda(id)}" alt="Leyenda de ${esc(id)}" loading="lazy"></div>`;
    }).join('');
  }

  if (btnLegMin && legendDock) {
    btnLegMin.addEventListener('click', () => {
      const min = legendDock.classList.toggle('minimizado');
      btnLegMin.textContent = min ? '+' : '−';
      btnLegMin.setAttribute('aria-expanded', String(!min));
      if (!min) renderLeyendasActivas(false);
    });
  }
  if (btnLegDock && legendDock && legSlot && appRoot) {
    btnLegDock.addEventListener('click', () => {
      const acoplado = legendDock.classList.toggle('acoplado');
      if (acoplado) {
        legSlot.appendChild(legendDock);
        btnLegDock.textContent = 'Flotar';
        btnLegDock.title = 'Desacoplar y mostrar flotando sobre el mapa';
        setTab('capas', true);
        msg('Leyendas adjuntadas al panel de Capas');
      } else {
        appRoot.appendChild(legendDock);
        btnLegDock.textContent = 'Adjuntar';
        btnLegDock.title = 'Adjuntar al panel lateral';
        msg('Leyendas desacopladas sobre el mapa');
      }
    });
  }
  if (btnToggleLegend && legendDock) {
    btnToggleLegend.addEventListener('click', () => {
      const oculto = legendDock.classList.toggle('oculto');
      btnToggleLegend.classList.toggle('on', !oculto);
      if (!oculto) renderLeyendasActivas(false);
    });
  }
  view.on('change:resolution', () => {
    clearTimeout(legResTimer);
    legResTimer = setTimeout(() => renderLeyendasActivas(false), 280);
  });
  renderLeyendasActivas(true);

  // =========================================================================
  // 10. DRAWER LATERAL DE ATRIBUTOS + RESALTADO EN EL MAPA (SIN POPUPS GIGANTES)
  // =========================================================================
  const focusSrc = new ol.source.Vector();
  const focusLayer = new ol.layer.Vector({
    source: focusSrc,
    zIndex: 1005,
    style: new ol.style.Style({
      stroke: new ol.style.Stroke({ color: '#ef4444', width: 5 }),
      fill: new ol.style.Fill({ color: 'rgba(239,68,68,.22)' }),
      image: new ol.style.Circle({
        radius: 11,
        fill: new ol.style.Fill({ color: 'rgba(239,68,68,.38)' }),
        stroke: new ol.style.Stroke({ color: '#ef4444', width: 3.5 }),
      }),
    }),
  });
  map.addLayer(focusLayer);

  const selBar = $('#sel-visual-bar');
  const attrDrawer = $('#attr-drawer');
  const adExtra = $('#ad-extra-ops');

  let selIdxActual = -1;
  let selSyncTimer = null;

  function paddingLibreMapa() {
    if (window.innerWidth <= 700) return [84, 24, Math.round(window.innerHeight * 0.48), 24];
    const panelAbierto = !document.body.classList.contains('panel-cerrado');
    const drawerAbierto = document.body.classList.contains('drawer-abierto');
    return [84, drawerAbierto ? 396 : 80, 92, panelAbierto ? 404 : 84];
  }

  function abrirAttrDrawer() {
    if (!attrDrawer) return;
    attrDrawer.classList.remove('cerrado');
    attrDrawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('drawer-abierto');
  }

  function cerrarPopupSeleccion() {
    focusSrc.clear();
    if (attrDrawer) {
      attrDrawer.classList.add('cerrado');
      attrDrawer.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('drawer-abierto');
  }

  function actualizarBarraSeleccion() {
    const feats = sel.getFeatures();
    const n = feats.length;
    if (selBar) selBar.classList.toggle('oculto', n === 0);
    if ($('#sel-vis-cnt')) $('#sel-vis-cnt').textContent = `${n} seleccionado${n === 1 ? '' : 's'}`;
    if (n === 0) {
      selIdxActual = -1;
      if ($('#sel-idx')) $('#sel-idx').textContent = '—';
      if ($('#ad-counter')) $('#ad-counter').textContent = '0 / 0';
      cerrarPopupSeleccion();
      return;
    }
    if (selIdxActual >= n) selIdxActual = 0;
    const lbl = selIdxActual >= 0 ? `${selIdxActual + 1} / ${n}` : `— / ${n}`;
    if ($('#sel-idx')) $('#sel-idx').textContent = lbl;
    if ($('#ad-counter')) $('#ad-counter').textContent = lbl;
  }

  function mostrarPopupDeFeature(f, hacerZoom = true) {
    if (!f || !attrDrawer) return;
    focusSrc.clear();
    focusSrc.addFeature(f.clone());
    const feats = sel.getFeatures();
    const p = f.getProperties();
    const ocultar = T.OCULTAR || /^$/;
    const cat = p._capa_titulo || p.capa || p.categoria || p.tipo || 'Elemento seleccionado';
    const titulo = p.nombre || p.nro_ruta || p.provincia || p.franja || p.tipo || p.clase || p.objeto || p._capa_titulo || p.capa || 'Elemento seleccionado';
    if ($('#ad-cat')) $('#ad-cat').textContent = String(cat);
    if ($('#sp-titulo')) $('#sp-titulo').textContent = String(titulo);
    const total = Math.max(feats.length, 1);
    const pos = selIdxActual >= 0 ? selIdxActual + 1 : 1;
    if ($('#ad-counter')) $('#ad-counter').textContent = `${pos} / ${total}`;
    if ($('#sel-idx')) $('#sel-idx').textContent = `${pos} / ${total}`;

    const claves = Object.keys(p).filter((k) => k !== f.getGeometryName() && !ocultar.test(k) && p[k] !== null && p[k] !== '');
    const filas = claves.map((k) => {
      const val = typeof p[k] === 'number' && Math.abs(p[k]) >= 1000 ? p[k].toLocaleString('es-AR') : p[k];
      return `<tr><td>${esc(k.replace(/_/g, ' '))}</td><td>${esc(val)}</td></tr>`;
    }).join('');
    const geom = f.getGeometry();
    let geomFila = '';
    if (geom) {
      const gType = geom.getType();
      const ext = geom.getExtent();
      if (!ol.extent.isEmpty(ext)) {
        const [lon, lat] = ol.proj.toLonLat(ol.extent.getCenter(ext));
        geomFila += `<tr><td>ubicación</td><td class="mono">${lat.toFixed(5)}, ${lon.toFixed(5)}</td></tr>`;
      }
      if (/LineString/i.test(gType)) {
        const len = ol.sphere.getLength(geom, { projection: view.getProjection() });
        if (len > 0) geomFila += `<tr><td>longitud</td><td class="mono">${esc(formatear(len))}</td></tr>`;
      } else if (/Polygon/i.test(gType)) {
        const area = ol.sphere.getArea(geom, { projection: view.getProjection() });
        if (area > 0) {
          const aTxt = area >= 1e6 ? `${(area / 1e6).toFixed(2).replace('.', ',')} km²` : (area >= 1e4 ? `${(area / 1e4).toFixed(2).replace('.', ',')} ha` : `${Math.round(area)} m²`);
          geomFila += `<tr><td>superficie</td><td class="mono">${esc(aTxt)}</td></tr>`;
        }
      }
    }
    if ($('#sp-body')) {
      $('#sp-body').innerHTML = (filas || geomFila)
        ? `<table>${filas}${geomFila}</table>`
        : '<p class="hint">Sin atributos adicionales.</p>';
    }

    // Acciones contextuales en el Drawer según la capa (Localidades / Observaciones)
    if (adExtra) {
      adExtra.innerHTML = '';
      const esLoc = p._capa_id === 'localidades' || (p.canthab != null && (p.gid || String(f.getId() || '').startsWith('localidades.')));
      const esObs = p._capa_id === 'observaciones' || String(f.getId() || '').startsWith('observaciones.');
      if (esLoc) {
        const gid = p.gid || (f.getId() && String(f.getId()).split('.').pop());
        if (gid && /^\d+$/.test(String(gid))) {
          const bDash = document.createElement('button');
          bDash.type = 'button'; bDash.className = 'on'; bDash.textContent = 'Dashboard espacial';
          bDash.addEventListener('click', () => abrirDashboardLocalidad(Number(gid)));
          adExtra.appendChild(bDash);
        }
        if (geom) {
          const bCerc = document.createElement('button');
          bCerc.type = 'button'; bCerc.textContent = 'Cercanos';
          bCerc.addEventListener('click', () => {
            const [lon, lat] = ol.proj.toLonLat(ol.extent.getCenter(geom.getExtent()));
            if (T.consultarCercania) T.consultarCercania(lon, lat, String(titulo));
          });
          adExtra.appendChild(bCerc);
        }
      } else if (esObs) {
        const fid = f.getId() || (p.gid != null ? `observaciones.${p.gid}` : null);
        if (fid && T.iniciarEdicion && T.confirmarBorrado) {
          const bEd = document.createElement('button');
          bEd.type = 'button'; bEd.textContent = 'Editar';
          bEd.addEventListener('click', () => T.iniciarEdicion(f, fid));
          const bDel = document.createElement('button');
          bDel.type = 'button'; bDel.className = 'peligro'; bDel.textContent = 'Borrar';
          bDel.addEventListener('click', () => T.confirmarBorrado(fid, String(titulo), null));
          adExtra.appendChild(bEd);
          adExtra.appendChild(bDel);
        }
      }
      adExtra.classList.toggle('oculto', adExtra.children.length === 0);
    }

    abrirAttrDrawer();
    if (hacerZoom && geom) {
      const ext = geom.getExtent();
      if (!ol.extent.isEmpty(ext)) {
        view.fit(ext, { maxZoom: 14, padding: paddingLibreMapa(), duration: 300 });
      }
    }
  }

  function enfocarElementoSeleccionado(idx, hacerZoom = true) {
    const feats = sel.getFeatures();
    if (!feats.length) return;
    selIdxActual = ((idx % feats.length) + feats.length) % feats.length;
    mostrarPopupDeFeature(feats[selIdxActual], hacerZoom);
  }

  function abrirAttrFeature(f, hacerZoom = true) {
    if (!f) return;
    const feats = sel.getFeatures();
    const idx = feats.indexOf(f);
    selIdxActual = idx >= 0 ? idx : 0;
    mostrarPopupDeFeature(f, hacerZoom);
  }

  function enfocarTodosSeleccionados() {
    const feats = sel.getFeatures();
    if (!feats.length) { msg('No hay elementos seleccionados'); return; }
    const ext = sel.getExtent();
    if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 13, padding: paddingLibreMapa(), duration: 320 });
    msg(`Enfocando ${feats.length} elemento(s) seleccionado(s)`);
  }

  function programarSyncSeleccion() {
    clearTimeout(selSyncTimer);
    selSyncTimer = setTimeout(actualizarBarraSeleccion, 30);
  }
  sel.on('addfeature', programarSyncSeleccion);
  sel.on('removefeature', programarSyncSeleccion);
  sel.on('clear', () => { selIdxActual = -1; actualizarBarraSeleccion(); });

  const irAnterior = () => enfocarElementoSeleccionado(selIdxActual <= 0 ? sel.getFeatures().length - 1 : selIdxActual - 1, true);
  const irSiguiente = () => enfocarElementoSeleccionado(selIdxActual < 0 ? 0 : selIdxActual + 1, true);
  const limpiarSelTotal = () => { sel.clear(); cerrarPopupSeleccion(); msg('Selección limpiada'); };

  $('#sel-prev')?.addEventListener('click', irAnterior);
  $('#sel-next')?.addEventListener('click', irSiguiente);
  $('#sel-open-drawer')?.addEventListener('click', () => enfocarElementoSeleccionado(selIdxActual >= 0 ? selIdxActual : 0, true));
  $('#sel-fit')?.addEventListener('click', enfocarTodosSeleccionados);
  $('#sel-exp-csv')?.addEventListener('click', () => exportarSeleccion('csv'));
  $('#sel-exp-json')?.addEventListener('click', () => exportarSeleccion('geojson'));
  $('#sel-clear-btn')?.addEventListener('click', limpiarSelTotal);

  $('#ad-prev')?.addEventListener('click', irAnterior);
  $('#ad-next')?.addEventListener('click', irSiguiente);
  $('#ad-zoom')?.addEventListener('click', () => {
    const feats = sel.getFeatures();
    const f = feats[selIdxActual >= 0 ? selIdxActual : 0];
    if (f && f.getGeometry()) {
      const ext = f.getGeometry().getExtent();
      if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 14, padding: paddingLibreMapa(), duration: 300 });
    }
  });
  $('#ad-csv')?.addEventListener('click', () => exportarSeleccion('csv'));
  $('#ad-geojson')?.addEventListener('click', () => exportarSeleccion('geojson'));
  $('#ad-clear')?.addEventListener('click', limpiarSelTotal);
  $('#sp-cerrar')?.addEventListener('click', cerrarPopupSeleccion);

  $('#btn-res-fit')?.addEventListener('click', enfocarTodosSeleccionados);
  $('#btn-res-csv')?.addEventListener('click', () => exportarSeleccion('csv'));
  $('#btn-res-geojson')?.addEventListener('click', () => exportarSeleccion('geojson'));

  // Clic directo sobre un elemento resaltado en el mapa (en modo navegar) abre el Drawer de atributos
  map.on('singleclick', (ev) => {
    if (esperandoPinInfra) return;
    const navOn = document.querySelector('#tools button[data-tool="nav"]')?.classList.contains('on');
    if (!navOn) return;
    const hit = map.forEachFeatureAtPixel(ev.pixel, (f, l) => (l && l.getSource && l.getSource() === sel ? f : null), { hitTolerance: 6 });
    if (hit) {
      const idx = sel.getFeatures().indexOf(hit);
      if (idx >= 0) selIdxActual = idx;
      actualizarBarraSeleccion();
      mostrarPopupDeFeature(hit, true);
    }
  });

  // =========================================================================
  // 11. COMPARADOR VISUAL DE CAPAS (SWIPE SLIDER / CORTINA DESLIZABLE)
  // =========================================================================
  const btnSwipe = $('#btn-swipe-tool');
  const swipeBar = $('#swipe-bar');
  const swipeDivider = $('#swipe-divider');
  const swipeHandle = $('#swipe-handle');
  const selSwIzq = $('#swipe-izq');
  const selSwDer = $('#swipe-der');
  const chkSwAislar = $('#swipe-aislar');
  const inpSwRange = $('#swipe-range');
  const tagSwIzq = $('#swipe-tag-izq');
  const tagSwDer = $('#swipe-tag-der');

  const SWIPE_BASES = {
    'base:osm': { titulo: 'Mapa base: OSM', crear: () => new ol.source.OSM({ crossOrigin: 'anonymous' }) },
    'base:sat': { titulo: 'Mapa base: Satélite', crear: () => new ol.source.XYZ({ url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', crossOrigin: 'anonymous', maxZoom: 19 }) },
    'base:topo': { titulo: 'Mapa base: Topográfico', crear: () => new ol.source.XYZ({ url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png', crossOrigin: 'anonymous', maxZoom: 17 }) },
    'base:dark': { titulo: 'Mapa base: Oscuro', crear: () => new ol.source.XYZ({ url: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', crossOrigin: 'anonymous', maxZoom: 19 }) },
  };

  function poblarSelectSwipe(selEl, defVal) {
    if (!selEl) return;
    selEl.innerHTML = '';
    const ogBase = document.createElement('optgroup');
    ogBase.label = 'Mapas base';
    Object.entries(SWIPE_BASES).forEach(([k, v]) => ogBase.appendChild(new Option(v.titulo, k)));
    selEl.appendChild(ogBase);
    (T.TEMAS || []).forEach((t) => {
      const lista = [...CAPAS].reverse().filter((c) => c.tema === t.id);
      if (!lista.length) return;
      const og = document.createElement('optgroup');
      og.label = t.titulo;
      lista.forEach((c) => og.appendChild(new Option(c.titulo, `wms:${c.id}`)));
      selEl.appendChild(og);
    });
    selEl.value = defVal;
  }
  poblarSelectSwipe(selSwIzq, 'wms:red_vial');
  poblarSelectSwipe(selSwDer, 'wms:curso_de_agua_hid');

  let swipeActivo = false;
  let swipePct = 0.5;
  let swipeLeftLayer = null;
  let swipeRightLayer = null;
  let swipeSavedVis = null;

  function crearCapaSwipe(val, lado) {
    let layer;
    if (val.startsWith('base:') && SWIPE_BASES[val]) {
      layer = new ol.layer.Tile({ source: SWIPE_BASES[val].crear(), zIndex: lado === 'izq' ? 980 : 981 });
    } else {
      const id = val.replace(/^wms:/, '');
      layer = new ol.layer.Image({
        zIndex: lado === 'izq' ? 982 : 983,
        source: new ol.source.ImageWMS({
          url: WMS,
          params: { LAYERS: `${WS}:${id}`, TILED: false, FORMAT: 'image/png', TRANSPARENT: true },
          ratio: 1.2,
          serverType: 'geoserver',
          crossOrigin: 'anonymous',
        }),
      });
    }
    layer.on('prerender', (ev) => {
      const ctx = ev.context;
      if (!ctx) return;
      const w = ctx.canvas.width;
      const h = ctx.canvas.height;
      const xSplit = Math.round(w * swipePct);
      ctx.save();
      ctx.beginPath();
      if (lado === 'izq') ctx.rect(0, 0, xSplit, h);
      else ctx.rect(xSplit, 0, w - xSplit, h);
      ctx.clip();
    });
    layer.on('postrender', (ev) => {
      if (ev.context) ev.context.restore();
    });
    return layer;
  }

  function tituloSwipe(val) {
    if (SWIPE_BASES[val]) return SWIPE_BASES[val].titulo;
    const id = val.replace(/^wms:/, '');
    return (CAPA_POR_ID[id] && CAPA_POR_ID[id].titulo) || id;
  }

  function aplicarAislamientoSwipe(aislar) {
    if (aislar) {
      if (!swipeSavedVis) {
        swipeSavedVis = {};
        CAPAS.forEach((c) => { swipeSavedVis[c.id] = capas[c.id].getVisible(); });
      }
      CAPAS.forEach((c) => capas[c.id].setVisible(false));
    } else if (swipeSavedVis) {
      CAPAS.forEach((c) => {
        if (typeof swipeSavedVis[c.id] === 'boolean') capas[c.id].setVisible(swipeSavedVis[c.id]);
      });
      swipeSavedVis = null;
    }
  }

  function reconstruirCapasSwipe() {
    if (swipeLeftLayer) { map.removeLayer(swipeLeftLayer); swipeLeftLayer = null; }
    if (swipeRightLayer) { map.removeLayer(swipeRightLayer); swipeRightLayer = null; }
    if (!swipeActivo) return;
    const vIzq = (selSwIzq && selSwIzq.value) || 'wms:red_vial';
    const vDer = (selSwDer && selSwDer.value) || 'wms:curso_de_agua_hid';
    swipeLeftLayer = crearCapaSwipe(vIzq, 'izq');
    swipeRightLayer = crearCapaSwipe(vDer, 'der');
    map.addLayer(swipeLeftLayer);
    map.addLayer(swipeRightLayer);
    if (tagSwIzq) tagSwIzq.textContent = `◀ ${tituloSwipe(vIzq)}`;
    if (tagSwDer) tagSwDer.textContent = `${tituloSwipe(vDer)} ▶`;
    aplicarAislamientoSwipe(!!(chkSwAislar && chkSwAislar.checked));
    map.render();
  }

  function setPosicionSwipe(pct) {
    swipePct = Math.max(0.02, Math.min(0.98, pct));
    const p100 = Math.round(swipePct * 100);
    if (swipeDivider) swipeDivider.style.left = `${swipePct * 100}%`;
    if (inpSwRange) inpSwRange.value = String(p100);
    map.render();
  }

  function toggleSwipe(activarOn) {
    const next = typeof activarOn === 'boolean' ? activarOn : !swipeActivo;
    swipeActivo = next;
    document.body.classList.toggle('swipe-activo', next);
    if (btnSwipe) btnSwipe.classList.toggle('on', next);
    if (swipeBar) swipeBar.classList.toggle('oculto', !next);
    if (swipeDivider) swipeDivider.classList.toggle('oculto', !next);
    if (next) {
      setPosicionSwipe(0.5);
      reconstruirCapasSwipe();
      msg('Comparador visual activo: arrastrá la manija central o elegí las 2 capas');
    } else {
      if (swipeLeftLayer) { map.removeLayer(swipeLeftLayer); swipeLeftLayer = null; }
      if (swipeRightLayer) { map.removeLayer(swipeRightLayer); swipeRightLayer = null; }
      aplicarAislamientoSwipe(false);
      map.render();
      msg('Saliste del comparador de capas');
    }
  }

  btnSwipe?.addEventListener('click', () => toggleSwipe());
  $('#swipe-cerrar')?.addEventListener('click', () => toggleSwipe(false));
  selSwIzq?.addEventListener('change', reconstruirCapasSwipe);
  selSwDer?.addEventListener('change', reconstruirCapasSwipe);
  chkSwAislar?.addEventListener('change', () => { if (swipeActivo) aplicarAislamientoSwipe(chkSwAislar.checked); });
  $('#swipe-swap')?.addEventListener('click', () => {
    if (!selSwIzq || !selSwDer) return;
    const tmp = selSwIzq.value;
    selSwIzq.value = selSwDer.value;
    selSwDer.value = tmp;
    reconstruirCapasSwipe();
  });
  inpSwRange?.addEventListener('input', () => setPosicionSwipe(Number(inpSwRange.value) / 100));

  if (swipeHandle) {
    let arrastrando = false;
    swipeHandle.addEventListener('pointerdown', (e) => {
      arrastrando = true;
      swipeHandle.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (!arrastrando || !swipeActivo) return;
      const rect = map.getTargetElement().getBoundingClientRect();
      if (rect.width > 0) setPosicionSwipe((e.clientX - rect.left) / rect.width);
    });
    window.addEventListener('pointerup', () => { arrastrando = false; });
  }

  // =========================================================================
  // 12. PANEL MODERNO DE CONFIGURACIÓN (APARIENCIA, HERRAMIENTAS, RENDIMIENTO)
  // =========================================================================
  const PREFS_KEY = 'tpi-prefs-v3';
  const PREFS_DEF = {
    tema: 'auto',
    anim: 'fluidas',
    barraIa: true,
    leyendas: true,
    minimap: true,
    coordFmt: 'dec',
    baseOp: 60,
    radioDef: 10,
    infraDef: 'auto',
    recVel: '25',
  };
  const dlgConfig = $('#dlg-config');

  function leerPrefs() {
    try {
      return Object.assign({}, PREFS_DEF, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
    } catch (e) {
      return Object.assign({}, PREFS_DEF);
    }
  }
  function guardarPrefs(p) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) { /* ignorar */ }
  }
  function aplicarPrefs(p, guardar = false) {
    if (p.tema === 'light' || p.tema === 'dark') T.setTheme(p.tema);
    else if (guardar) T.setTheme(null);
    document.body.classList.toggle('reducir-anim', p.anim === 'reducidas');
    const iaBar = $('#ia-quick-bar');
    if (iaBar) iaBar.classList.toggle('oculto', !p.barraIa);
    if (legendDock) legendDock.classList.toggle('oculto', !p.leyendas);
    if (btnToggleLegend) btnToggleLegend.classList.toggle('on', !!p.leyendas);
    if (p.leyendas) renderLeyendasActivas(false);
    document.body.classList.toggle('ocultar-minimap', p.minimap === false);
    if (T.setCoordFmt) T.setCoordFmt(p.coordFmt);
    const op = Math.max(0, Math.min(100, Number(p.baseOp ?? 60)));
    base.setOpacity(op / 100);
    if ($('#base-opacity')) $('#base-opacity').value = String(op);
    if ($('#base-op-val')) $('#base-op-val').textContent = `${op}%`;
    if ($('#radio-cerc')) $('#radio-cerc').value = String(p.radioDef || 10);
    if ($('#infra-modo')) $('#infra-modo').value = p.infraDef || 'auto';
    if ($('#rec-vel')) $('#rec-vel').value = String(p.recVel || '25');
    if (guardar) guardarPrefs(p);
  }
  function poblarModalPrefs(p) {
    if ($('#cfg-tema')) $('#cfg-tema').value = p.tema;
    if ($('#cfg-anim')) $('#cfg-anim').value = p.anim;
    if ($('#cfg-barra-ia')) $('#cfg-barra-ia').checked = !!p.barraIa;
    if ($('#cfg-leyendas')) $('#cfg-leyendas').checked = !!p.leyendas;
    if ($('#cfg-minimap')) $('#cfg-minimap').checked = p.minimap !== false;
    if ($('#cfg-coord-fmt')) $('#cfg-coord-fmt').value = p.coordFmt;
    if ($('#cfg-base-op')) $('#cfg-base-op').value = String(p.baseOp);
    if ($('#cfg-base-op-val')) $('#cfg-base-op-val').textContent = `${p.baseOp}%`;
    if ($('#cfg-radio-def')) $('#cfg-radio-def').value = String(p.radioDef);
    if ($('#cfg-infra-def')) $('#cfg-infra-def').value = p.infraDef;
    if ($('#cfg-rec-vel')) $('#cfg-rec-vel').value = String(p.recVel);
    actualizarInfoCache();
  }
  function leerPrefsDeModal() {
    return {
      tema: $('#cfg-tema')?.value || 'auto',
      anim: $('#cfg-anim')?.value || 'fluidas',
      barraIa: !!$('#cfg-barra-ia')?.checked,
      leyendas: !!$('#cfg-leyendas')?.checked,
      minimap: !!$('#cfg-minimap')?.checked,
      coordFmt: $('#cfg-coord-fmt')?.value || 'dec',
      baseOp: Number($('#cfg-base-op')?.value ?? 60),
      radioDef: Math.max(1, Math.min(50, Number($('#cfg-radio-def')?.value || 10))),
      infraDef: $('#cfg-infra-def')?.value || 'auto',
      recVel: $('#cfg-rec-vel')?.value || '25',
    };
  }

  aplicarPrefs(leerPrefs(), false);

  $('#btn-config')?.addEventListener('click', () => {
    const p = leerPrefs();
    p.leyendas = legendDock ? !legendDock.classList.contains('oculto') : p.leyendas;
    poblarModalPrefs(p);
    dlgConfig?.showModal();
  });
  $('#cfg-cerrar')?.addEventListener('click', () => dlgConfig?.close());
  $('#cfg-base-op')?.addEventListener('input', () => {
    if ($('#cfg-base-op-val')) $('#cfg-base-op-val').textContent = `${$('#cfg-base-op').value}%`;
  });
  $('#cfg-limpiar-cache')?.addEventListener('click', () => {
    const cant = wfsCache.size;
    wfsCache.clear();
    actualizarInfoCache();
    msg(`Caché WFS limpiada (${cant} entrada(s) liberada(s))`);
  });
  $('#cfg-reset')?.addEventListener('click', () => {
    poblarModalPrefs(PREFS_DEF);
    aplicarPrefs(PREFS_DEF, true);
    msg('Configuración restablecida');
  });
  $('#cfg-ok')?.addEventListener('click', () => {
    aplicarPrefs(leerPrefsDeModal(), true);
    dlgConfig?.close();
    msg('Configuración aplicada');
  });

  // =========================================================================
  // 13. MAPAS DE CALOR DINÁMICOS (ol.layer.Heatmap)
  // =========================================================================
  const heatSrc = new ol.source.Vector();
  const heatLayer = new ol.layer.Heatmap({
    source: heatSrc,
    zIndex: 990,
    radius: 20,
    blur: 22,
    opacity: 0.8,
    weight: (f) => Number(f.get('weight') || 0.6),
    gradient: ['#2563eb', '#06b6d4', '#22c55e', '#eab308', '#ef4444'],
    visible: false,
  });
  map.addLayer(heatLayer);

  const HEAT_CONFIGS = {
    poblacion: {
      titulo: 'Población (Chaco)',
      url: `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:localidades&count=1000&outputFormat=application/json&srsName=EPSG:4326&cql_filter=${encodeURIComponent("provincia='Chaco'")}`,
      peso: (p) => Math.max(0.18, Math.min(1, Math.log10(Number(p.canthab || 0) + 10) / 5.5)),
    },
    escuelas: {
      titulo: 'Escuelas (Chaco)',
      url: `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:edif_educacion&count=1500&outputFormat=application/json&srsName=EPSG:4326&cql_filter=${encodeURIComponent("BBOX(geom,-63.5,-28.3,-58.0,-24.0,'EPSG:4326')")}`,
      peso: () => 0.65,
    },
    puentes: {
      titulo: 'Puentes (región Chaco)',
      url: `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:puente_red_vial_puntos&count=1500&outputFormat=application/json&srsName=EPSG:4326&cql_filter=${encodeURIComponent("BBOX(geom,-63.5,-28.3,-58.0,-24.0,'EPSG:4326')")}`,
      peso: () => 0.65,
    },
  };
  let heatActivo = null;

  async function activarMapaCalor(clave) {
    const cfg = HEAT_CONFIGS[clave];
    if (!cfg) return;
    heatActivo = clave;
    document.querySelectorAll('#heat-presets button').forEach((b) => b.classList.toggle('on', b.dataset.heat === clave));
    if ($('#heat-estado')) $('#heat-estado').textContent = `Cargando mapa de calor: ${cfg.titulo}…`;
    msg(`Generando mapa de calor: ${cfg.titulo}…`);
    try {
      const j = await fetchJsonCached(cfg.url);
      const raw = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      // Convertir MultiPoint -> Point para compatibilidad total con ol.layer.Heatmap
      const puntos = [];
      raw.forEach((f) => {
        const g = f.getGeometry();
        if (!g) return;
        const ext = g.getExtent();
        if (ol.extent.isEmpty(ext)) return;
        const pt = new ol.Feature(new ol.geom.Point(ol.extent.getCenter(ext)));
        pt.set('weight', cfg.peso(f.getProperties()));
        puntos.push(pt);
      });
      heatSrc.clear();
      heatSrc.addFeatures(puntos);
      heatLayer.setVisible(true);
      if (puntos.length) {
        const ext = heatSrc.getExtent();
        if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 10, padding: [55, 55, 55, 55], duration: 350 });
      }
      if ($('#heat-estado')) $('#heat-estado').textContent = `Activo: ${cfg.titulo} (${puntos.length.toLocaleString('es-AR')} puntos).`;
      msg(`Mapa de calor activo: ${cfg.titulo} (${puntos.length} puntos)`);
    } catch (err) {
      if ($('#heat-estado')) $('#heat-estado').textContent = 'Error al cargar el mapa de calor.';
      msg('Error al generar mapa de calor');
      console.error(err);
    }
  }

  function limpiarMapaCalor(silencioso = false) {
    heatActivo = null;
    heatSrc.clear();
    heatLayer.setVisible(false);
    document.querySelectorAll('#heat-presets button').forEach((b) => b.classList.remove('on'));
    if ($('#heat-estado')) $('#heat-estado').textContent = 'Elegí un tema arriba para activar el mapa de calor.';
    if (!silencioso) msg('Mapa de calor desactivado');
  }

  document.querySelectorAll('#heat-presets button[data-heat]').forEach((b) => {
    b.addEventListener('click', () => activarMapaCalor(b.dataset.heat));
  });
  $('#heat-rad')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    heatLayer.setRadius(v);
    if ($('#heat-rad-val')) $('#heat-rad-val').textContent = `${v} px`;
  });
  $('#heat-blur')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    heatLayer.setBlur(v);
    if ($('#heat-blur-val')) $('#heat-blur-val').textContent = `${v} px`;
  });
  $('#heat-op')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    heatLayer.setOpacity(v / 100);
    if ($('#heat-op-val')) $('#heat-op-val').textContent = `${v}%`;
  });
  $('#btn-heat-clear')?.addEventListener('click', () => limpiarMapaCalor(false));
  $('#limpiar')?.addEventListener('click', () => limpiarMapaCalor(true));

  // =========================================================================
  // 14. MINI-MAPA DE REFERENCIA (ol.control.OverviewMap)
  // =========================================================================
  try {
    const overview = new ol.control.OverviewMap({
      className: 'ol-overviewmap tpi-ovm',
      collapsed: false,
      collapsible: true,
      tipLabel: 'Mostrar u ocultar mini-mapa de referencia',
      layers: [new ol.layer.Tile({ source: new ol.source.OSM({ crossOrigin: 'anonymous' }) })],
      view: new ol.View({ projection: view.getProjection() }),
    });
    map.addControl(overview);
  } catch (err) {
    console.warn('OverviewMap no disponible:', err);
  }

  // =========================================================================
  // 15. IR A COORDENADAS / COPIAR LAT-LON + MENÚ CONTEXTUAL CLIC DERECHO
  // =========================================================================
  const btnGotoCoord = $('#btn-goto-coord');
  const coordPop = $('#coord-popover');
  const inpLat = $('#goto-lat');
  const inpLon = $('#goto-lon');
  const selGotoZoom = $('#goto-zoom');

  async function copiarTextoPortapapeles(texto) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texto);
        return true;
      }
    } catch (e) { /* fallback */ }
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function irACoordenada(lat, lon, zoom) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      msg('Coordenadas inválidas (ej. Lat -27.42203, Lon -59.00949)');
      return;
    }
    const coord3857 = ol.proj.fromLonLat([lon, lat]);
    const pt = new ol.Feature({
      geometry: new ol.geom.Point(coord3857),
      nombre: `Punto (${lat.toFixed(5)}, ${lon.toFixed(5)})`,
      latitud: lat.toFixed(5),
      longitud: lon.toFixed(5),
    });
    sel.clear();
    sel.addFeature(pt);
    view.animate({ center: coord3857, zoom: zoom || 13, duration: 380 });
    msg(`Centrado en Lat ${lat.toFixed(5)}, Lon ${lon.toFixed(5)}`);
  }

  if (btnGotoCoord && coordPop) {
    btnGotoCoord.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = coordPop.classList.toggle('oculto') === false;
      btnGotoCoord.classList.toggle('on', open);
      btnGotoCoord.setAttribute('aria-expanded', String(open));
      if (open) {
        const [lon, lat] = ol.proj.toLonLat(view.getCenter());
        if (inpLat && !inpLat.value) inpLat.placeholder = lat.toFixed(5);
        if (inpLon && !inpLon.value) inpLon.placeholder = lon.toFixed(5);
      }
    });
    $('#coord-pop-cerrar')?.addEventListener('click', () => {
      coordPop.classList.add('oculto');
      btnGotoCoord.classList.remove('on');
      btnGotoCoord.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('click', (e) => {
      if (!coordPop.classList.contains('oculto') && !coordPop.contains(e.target) && e.target !== btnGotoCoord) {
        coordPop.classList.add('oculto');
        btnGotoCoord.classList.remove('on');
        btnGotoCoord.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Pegar "lat, lon" en el campo Latitud los reparte automáticamente
  inpLat?.addEventListener('input', () => {
    const m = inpLat.value.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]+\s*(-?\d+(?:[.,]\d+)?)/);
    if (m && inpLon) {
      inpLat.value = m[1].replace(',', '.');
      inpLon.value = m[2].replace(',', '.');
    }
  });

  $('#frm-goto-coord')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const lat = Number(String(inpLat?.value || '').replace(',', '.').trim());
    const lon = Number(String(inpLon?.value || '').replace(',', '.').trim());
    const z = Number(selGotoZoom?.value || 13);
    irACoordenada(lat, lon, z);
    if (coordPop) coordPop.classList.add('oculto');
    if (btnGotoCoord) { btnGotoCoord.classList.remove('on'); btnGotoCoord.setAttribute('aria-expanded', 'false'); }
  });

  document.querySelectorAll('.coord-quick button[data-goto]').forEach((b) => {
    b.addEventListener('click', () => {
      const [lat, lon, z] = b.dataset.goto.split(',').map(Number);
      if (inpLat) inpLat.value = String(lat);
      if (inpLon) inpLon.value = String(lon);
      irACoordenada(lat, lon, z);
      if (coordPop) coordPop.classList.add('oculto');
      if (btnGotoCoord) { btnGotoCoord.classList.remove('on'); btnGotoCoord.setAttribute('aria-expanded', 'false'); }
    });
  });

  $('#btn-copiar-centro')?.addEventListener('click', async () => {
    const [lon, lat] = ol.proj.toLonLat(view.getCenter());
    const txt = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    const ok = await copiarTextoPortapapeles(txt);
    msg(ok ? `Coordenadas copiadas: ${txt}` : `Centro actual: ${txt}`);
  });

  // Menú contextual (clic derecho en el mapa)
  const ctxMenu = $('#map-ctx-menu');
  let ctxLonLat = null;
  function cerrarCtxMenu() { if (ctxMenu) ctxMenu.classList.add('oculto'); }

  map.getViewport().addEventListener('contextmenu', (ev) => {
    if (!ctxMenu) return;
    ev.preventDefault();
    const px = map.getEventPixel(ev);
    const coord = map.getCoordinateFromPixel(px);
    if (!coord) return;
    const [lon, lat] = ol.proj.toLonLat(coord);
    ctxLonLat = { lat, lon };
    if ($('#ctx-coord-lbl')) $('#ctx-coord-lbl').textContent = `Lat ${lat.toFixed(5)}, Lon ${lon.toFixed(5)}`;
    ctxMenu.classList.remove('oculto');
    const mw = ctxMenu.offsetWidth || 200;
    const mh = ctxMenu.offsetHeight || 130;
    const left = Math.min(window.innerWidth - mw - 8, Math.max(8, ev.clientX));
    const top = Math.min(window.innerHeight - mh - 8, Math.max(8, ev.clientY));
    ctxMenu.style.left = `${left}px`;
    ctxMenu.style.top = `${top}px`;
  });
  document.addEventListener('click', (e) => {
    if (ctxMenu && !ctxMenu.classList.contains('oculto') && !ctxMenu.contains(e.target)) cerrarCtxMenu();
  });
  $('#ctx-copiar')?.addEventListener('click', async () => {
    if (!ctxLonLat) return;
    const txt = `${ctxLonLat.lat.toFixed(5)}, ${ctxLonLat.lon.toFixed(5)}`;
    const ok = await copiarTextoPortapapeles(txt);
    cerrarCtxMenu();
    msg(ok ? `Coordenadas copiadas: ${txt}` : txt);
  });
  $('#ctx-centrar')?.addEventListener('click', () => {
    if (!ctxLonLat) return;
    view.animate({ center: ol.proj.fromLonLat([ctxLonLat.lon, ctxLonLat.lat]), duration: 300 });
    cerrarCtxMenu();
    msg(`Mapa centrado en ${ctxLonLat.lat.toFixed(5)}, ${ctxLonLat.lon.toFixed(5)}`);
  });
  $('#ctx-cercania')?.addEventListener('click', () => {
    if (!ctxLonLat) return;
    cerrarCtxMenu();
    if (T.consultarCercania) T.consultarCercania(ctxLonLat.lon, ctxLonLat.lat);
  });

  // =========================================================================
  // 16. BUSCADOR DE SITIO ÓPTIMO — ANÁLISIS MULTICRITERIO (MCDA)
  // =========================================================================
  const mcdaSrc = new ol.source.Vector();
  const mcdaLayer = new ol.layer.Vector({
    source: mcdaSrc,
    zIndex: 993,
    style: (f) => {
      if (f.get('tipo') === 'Zona') {
        return new ol.style.Style({
          fill: new ol.style.Fill({ color: 'rgba(16,185,129,.28)' }),
          stroke: new ol.style.Stroke({ color: '#059669', width: 2.5 }),
        });
      }
      return new ol.style.Style({
        image: new ol.style.Circle({
          radius: 7,
          fill: new ol.style.Fill({ color: '#10b981' }),
          stroke: new ol.style.Stroke({ color: '#ffffff', width: 2.5 }),
        }),
      });
    },
  });
  map.addLayer(mcdaLayer);

  const mcdaResEl = $('#mcda-resumen');
  $('#mcda-ruta')?.addEventListener('input', (e) => { if ($('#mcda-ruta-val')) $('#mcda-ruta-val').textContent = `${e.target.value} km`; });
  $('#mcda-agua')?.addEventListener('input', (e) => { if ($('#mcda-agua-val')) $('#mcda-agua-val').textContent = `${Number(e.target.value).toLocaleString('es-AR')} m`; });
  $('#mcda-pob')?.addEventListener('input', (e) => { if ($('#mcda-pob-val')) $('#mcda-pob-val').textContent = `${e.target.value} km`; });

  async function ejecutarSitioOptimo() {
    const rutaKm = Number($('#mcda-ruta')?.value || 5);
    const aguaM = Number($('#mcda-agua')?.value || 500);
    const pobKm = Number($('#mcda-pob')?.value || 15);
    const minHab = Number($('#mcda-minhab')?.value || 5000);
    const soloR11 = Number($('#mcda-red')?.value ?? 1);
    const vp = `ruta_km:${rutaKm};agua_m:${aguaM};pob_km:${pobKm};min_hab:${minHab};solo_r11:${soloR11}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:sitio_optimo&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    if (mcdaResEl) mcdaResEl.innerHTML = '<p class="hint">Calculando intersección multicriterio en PostGIS…</p>';
    msg('Calculando sitio óptimo MCDA en PostGIS…');
    try {
      const j = await fetchJsonCached(u);
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      mcdaSrc.clear();
      if (!feats.length) {
        if (mcdaResEl) mcdaResEl.innerHTML = '<p class="hint">Ninguna zona cumple todos los criterios a la vez. Probá ampliar las distancias o bajar el resguardo hídrico.</p>';
        msg('MCDA: sin zonas que cumplan todos los criterios');
        return;
      }
      feats.forEach((f) => mcdaSrc.addFeature(f));
      const zona = feats.find((f) => f.get('tipo') === 'Zona') || feats[0];
      const cands = feats.filter((f) => f.get('tipo') === 'Candidata');
      const p = zona.getProperties();
      const ext = mcdaSrc.getExtent();
      if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 11, padding: [55, 55, 55, 55], duration: 350 });

      // Cargar en sel para permitir inspección y exportación CSV/GeoJSON
      sel.clear();
      feats.forEach((f) => sel.addFeature(f.clone()));

      const nfmt = (v) => Number(v || 0).toLocaleString('es-AR');
      const listaHtml = cands.length
        ? `<ul class="mcda-list">${cands.map((f, idx) => `<li data-mc="${idx}"><strong>${esc(f.get('nombre'))}</strong><span>${esc(f.get('detalle') || '')}</span></li>`).join('')}</ul>`
        : '<p class="hint">La zona apta es rural (sin centros urbanos dentro del polígono).</p>';
      if (mcdaResEl) {
        mcdaResEl.innerHTML = `<div class="sim-stats">
          <div class="sim-stat"><span>Superficie apta</span><strong>${nfmt(p.area_km2)} km²</strong><span>${p.pct_chaco}% del Chaco</span></div>
          <div class="sim-stat"><span>Candidatas</span><strong>${p.candidatas}</strong><span>localidades en zona</span></div>
        </div>${listaHtml}`;
        mcdaResEl.querySelectorAll('li[data-mc]').forEach((li) => {
          li.addEventListener('click', () => {
            const f = cands[Number(li.dataset.mc)];
            if (f && f.getGeometry()) view.fit(f.getGeometry().getExtent(), { maxZoom: 13, padding: [50, 50, 50, 50], duration: 300 });
          });
        });
      }
      msg(`Sitio óptimo MCDA: ${nfmt(p.area_km2)} km² aptos · ${p.candidatas} localidad(es)`);
    } catch (err) {
      if (mcdaResEl) mcdaResEl.innerHTML = '<p class="hint">Error al calcular sitio óptimo.</p>';
      msg('Error en análisis multicriterio');
      console.error(err);
    }
  }

  function limpiarMcda(silencioso = false) {
    mcdaSrc.clear();
    if (mcdaResEl) mcdaResEl.innerHTML = '';
    if (!silencioso) { sel.clear(); msg('Análisis de sitio óptimo limpiado'); }
  }
  $('#btn-mcda-go')?.addEventListener('click', ejecutarSitioOptimo);
  $('#btn-mcda-clear')?.addEventListener('click', () => limpiarMcda(false));
  $('#limpiar')?.addEventListener('click', () => limpiarMcda(true));

  // =========================================================================
  // 17. SEMÁFORO DE EXPOSICIÓN HÍDRICA (RIESGO POR PROXIMIDAD AL AGUA)
  // =========================================================================
  const hidroSrc = new ol.source.Vector();
  const HIDRO_STYLES = {
    ALTO: new ol.style.Style({ image: new ol.style.Circle({ radius: 7.5, fill: new ol.style.Fill({ color: '#dc2626' }), stroke: new ol.style.Stroke({ color: '#ffffff', width: 2 }) }) }),
    MEDIO: new ol.style.Style({ image: new ol.style.Circle({ radius: 6.2, fill: new ol.style.Fill({ color: '#d97706' }), stroke: new ol.style.Stroke({ color: '#ffffff', width: 1.8 }) }) }),
    BAJO: new ol.style.Style({ image: new ol.style.Circle({ radius: 4.8, fill: new ol.style.Fill({ color: '#16a34a' }), stroke: new ol.style.Stroke({ color: '#ffffff', width: 1.5 }) }) }),
  };
  let hidroFiltros = { ALTO: true, MEDIO: true, BAJO: true };
  let hidroTodasFeats = [];

  const hidroLayer = new ol.layer.Vector({
    source: hidroSrc,
    zIndex: 996,
    style: (f) => {
      const r = f.get('riesgo') || 'BAJO';
      return hidroFiltros[r] ? (HIDRO_STYLES[r] || HIDRO_STYLES.BAJO) : null;
    },
  });
  map.addLayer(hidroLayer);

  const hidroResEl = $('#hidro-resumen');
  $('#hidro-alto')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    if ($('#hidro-alto-val')) $('#hidro-alto-val').textContent = `${v.toLocaleString('es-AR')} m`;
    const mInp = $('#hidro-medio');
    if (mInp && Number(mInp.value) <= v) {
      mInp.value = String(v + 200);
      if ($('#hidro-medio-val')) $('#hidro-medio-val').textContent = `${Number(mInp.value).toLocaleString('es-AR')} m`;
    }
  });
  $('#hidro-medio')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    if ($('#hidro-medio-val')) $('#hidro-medio-val').textContent = `${v.toLocaleString('es-AR')} m`;
  });

  function poblarResultadosHidro() {
    const visibles = hidroTodasFeats.filter((f) => hidroFiltros[f.get('riesgo') || 'BAJO']);
    sel.clear();
    visibles.forEach((f) => sel.addFeature(f.clone()));
    const cont = $('#res');
    if (cont) {
      const capaNom = (hidroTodasFeats[0] && hidroTodasFeats[0].get('capa')) || 'Elementos';
      cont.innerHTML = `<p class="hint">Exposición hídrica: ${esc(capaNom)} (${visibles.length} mostrados · ordenados por cercanía al agua)</p>`;
      ['ALTO', 'MEDIO', 'BAJO'].forEach((niv) => {
        if (!hidroFiltros[niv]) return;
        const grupo = visibles.filter((f) => f.get('riesgo') === niv);
        if (!grupo.length) return;
        const d = document.createElement('div'); d.className = 'grp';
        d.innerHTML = `<h4>Riesgo ${niv} (${grupo.length})</h4>`;
        grupo.slice(0, 60).forEach((f) => {
          const p = f.getProperties();
          const det = document.createElement('details'); det.className = 'feat';
          const distTxt = formatear(Number(p.dist_agua_m || 0));
          det.innerHTML = `<summary>${esc(p.nombre)} · ${esc(distTxt)}</summary><table><tr><td>riesgo</td><td>${esc(p.riesgo)}</td></tr><tr><td>distancia al agua</td><td>${esc(distTxt)} (${esc(p.dist_agua_m)} m)</td></tr><tr><td>cuerpo cercano</td><td>${esc(p.cuerpo_agua || '')}</td></tr>${p.detalle ? `<tr><td>detalle</td><td>${esc(p.detalle)}</td></tr>` : ''}</table>`;
          det.addEventListener('toggle', () => {
            if (!det.open || !f.getGeometry()) return;
            view.fit(f.getGeometry().getExtent(), { maxZoom: 14, padding: [50, 50, 50, 50], duration: 250 });
          });
          d.appendChild(det);
        });
        cont.appendChild(d);
      });
    }
    actualizarBadgeResultados(visibles.length);
  }

  async function ejecutarExposicionHidrica() {
    const capa = $('#hidro-capa')?.value || 'edif_educacion';
    const altoM = Number($('#hidro-alto')?.value || 300);
    const medioM = Math.max(altoM + 50, Number($('#hidro-medio')?.value || 1000));
    const vp = `capa:${capa};alto_m:${altoM};medio_m:${medioM}`;
    const u = `${OWS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=${WS}:exposicion_hidrica&outputFormat=application/json&srsName=EPSG:4326&viewparams=${encodeURIComponent(vp)}`;
    if (hidroResEl) hidroResEl.innerHTML = '<p class="hint">Evaluando distancias reales a cursos y espejos de agua en PostGIS…</p>';
    msg('Calculando exposición hídrica en PostGIS…');
    try {
      const j = await fetchJsonCached(u);
      const feats = new ol.format.GeoJSON().readFeatures(j, { dataProjection: 'EPSG:4326', featureProjection: view.getProjection() });
      hidroTodasFeats = feats;
      hidroFiltros = { ALTO: true, MEDIO: true, BAJO: true };
      hidroSrc.clear();
      hidroSrc.addFeatures(feats);
      if (!feats.length) {
        if (hidroResEl) hidroResEl.innerHTML = '<p class="hint">Sin elementos para evaluar en Chaco.</p>';
        msg('Sin elementos en exposición hídrica');
        return;
      }
      const ext = hidroSrc.getExtent();
      if (!ol.extent.isEmpty(ext)) view.fit(ext, { maxZoom: 10, padding: [50, 50, 50, 50], duration: 350 });

      const cAlto = feats.filter((f) => f.get('riesgo') === 'ALTO').length;
      const cMedio = feats.filter((f) => f.get('riesgo') === 'MEDIO').length;
      const cBajo = feats.filter((f) => f.get('riesgo') === 'BAJO').length;
      const tot = feats.length;
      const pct = (n) => Math.round((n * 100) / tot);

      if (hidroResEl) {
        hidroResEl.innerHTML = `<div class="sem-grid">
          <button type="button" class="sem-card alto" data-sem="ALTO" title="Clic para filtrar riesgo ALTO"><span>ALTO</span><strong>${cAlto}</strong><small>${pct(cAlto)}% (≤${altoM} m)</small></button>
          <button type="button" class="sem-card medio" data-sem="MEDIO" title="Clic para filtrar riesgo MEDIO"><span>MEDIO</span><strong>${cMedio}</strong><small>${pct(cMedio)}% (≤${medioM} m)</small></button>
          <button type="button" class="sem-card bajo" data-sem="BAJO" title="Clic para filtrar riesgo BAJO"><span>BAJO</span><strong>${cBajo}</strong><small>${pct(cBajo)}% (&gt;${medioM} m)</small></button>
        </div>
        <p class="hint" style="margin-top:6px">Tocá cada tarjeta para prender/apagar ese nivel. Detalle completo en <strong>Resultados</strong>.</p>
        <button type="button" id="btn-hidro-csv" class="coord-copy-full" style="margin-top:4px">Exportar diagnóstico a CSV</button>`;
        hidroResEl.querySelectorAll('.sem-card[data-sem]').forEach((b) => {
          b.addEventListener('click', () => {
            const k = b.dataset.sem;
            hidroFiltros[k] = !hidroFiltros[k];
            b.classList.toggle('inactivo', !hidroFiltros[k]);
            hidroLayer.changed();
            poblarResultadosHidro();
          });
        });
        hidroResEl.querySelector('#btn-hidro-csv')?.addEventListener('click', () => exportarSeleccion('csv'));
      }
      poblarResultadosHidro();
      msg(`Exposición hídrica (${tot}): ${cAlto} ALTO · ${cMedio} MEDIO · ${cBajo} BAJO`);
    } catch (err) {
      if (hidroResEl) hidroResEl.innerHTML = '<p class="hint">Error al evaluar exposición hídrica.</p>';
      msg('Error en exposición hídrica');
      console.error(err);
    }
  }

  function limpiarHidro(silencioso = false) {
    hidroTodasFeats = [];
    hidroSrc.clear();
    if (hidroResEl) hidroResEl.innerHTML = '';
    if (!silencioso) { sel.clear(); actualizarBadgeResultados(0); msg('Semáforo de exposición hídrica limpiado'); }
  }
  $('#btn-hidro-go')?.addEventListener('click', ejecutarExposicionHidrica);
  $('#btn-hidro-clear')?.addEventListener('click', () => limpiarHidro(false));
  $('#limpiar')?.addEventListener('click', () => limpiarHidro(true));

  // Exponer funciones v3 en window.__tpi
  Object.assign(T, {
    setMapaLimpio,
    abrirDashboardLocalidad,
    calcularImpactoInfra,
    enviarPreguntaMapa,
    construirLaminaReporte,
    abrirTablaCapa,
    exportarSeleccion,
    exportarTablaCapa,
    enfocarElementoSeleccionado,
    enfocarTodosSeleccionados,
    abrirAttrDrawer,
    cerrarAttrDrawer: cerrarPopupSeleccion,
    abrirAttrFeature,
    toggleSwipe,
    setPosicionSwipe,
    activarMapaCalor,
    limpiarMapaCalor,
    irACoordenada,
    ejecutarSitioOptimo,
    ejecutarExposicionHidrica,
    limpiarCacheWfs: () => { wfsCache.clear(); actualizarInfoCache(); },
    onCapasChange: () => renderLeyendasActivas(false),
  });
})();
