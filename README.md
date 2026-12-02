# SIG IGN 250 — Visor Web Geográfico y Análisis Espacial (TPI SIG 2026)

Plataforma SIG web completa construida con **PostGIS + GeoServer + OpenLayers + Docker**, utilizando exclusivamente las **47 capas vectoriales oficiales del Instituto Geográfico Nacional (IGN, escala 1:250.000)** junto con el análisis territorial sobre la **Ruta Nacional 11 en la provincia del Chaco**.

> **Grupo 6:** Suarez Zeniquel · Scacciaferro Wyss · Figueroa  
> **Servicios locales:** Visor Web `http://127.0.0.1:8081` · GeoServer `http://127.0.0.1:8080/geoserver` (`admin` / `geoserver`) · PostGIS `127.0.0.1:5440` (`gis` / `gis`, base `ign`)

---

## Arquitectura del sistema

```text
Navegador (OpenLayers · HTML/CSS/JS puro, sin compilación ni librerías extra)
 ├── Archivos estáticos ──────────────▶ Nginx (:8081)
 ├── Mapas base (solo fondo visual) ──▶ Internet (OSM / Esri Satélite / OpenTopoMap / CARTO)
 ├── WMS / WFS / WFS-T (OGC) ─────────▶ GeoServer 2.27 (:8080, CORS habilitado, 62 capas WFS)
 │                                         │ SQL espacial (red interna :5432)
 │                                         ▼
 │                                      PostGIS 16 (:5440)
 │                                       ├── ign.*      (47 capas IGN + observaciones editables)
 │                                       └── analisis.* (RN 11, buffers, puentes, funciones PL/pgSQL)
 └── Chat IA (opcional con clave) ────▶ API LLM externa (Gemini / OpenAI / Compatible) o motor local
```

| Contenedor | Imagen | Puerto | Función |
|---|---|---|---|
| `postgis` | `postgis/postgis:16-3.5` | `127.0.0.1:5440` | Base de datos espacial (`ign` + `analisis`, índices `GiST`, cálculos en `::geography`) |
| `geoserver` | `docker.osgeo.org/geoserver:2.27.1` | `127.0.0.1:8080` | Publicación OGC (WMS, WFS 2.0.0, WFS-T 1.1.0, 15 estilos SLD, 11 vistas SQL parametrizadas) |
| `web` | `nginx:1.27-alpine` | `127.0.0.1:8081` | Servidor web del visor (`app/`) |
| `qgis` | `qgis/qgis:stable` *(perfil `tools`)* | — | Importación de shapefiles (`ogr2ogr`) y generación del mapa A4 (PyQGIS) |

---

## Evolución por ramas Git

| Rama | Descripción |
|---|---|
| `main` | Versión base entregable del TPI (Paso 0 + las 6 mejoras del roadmap + informe y mapa A4). |
| `v2-ui` | Rediseño a pantalla completa, 4 mapas base + opacidad por capa, tema manual, Superposición (`zIndex`) y chips de Capas Activas. |
| `v3-ia-analisis` *(actual)* | Suite completa: 29 funcionalidades, animaciones fluidas, Configuración, Tabla SQL + Exportar CSV/GeoJSON, Swipe, Mapas de calor, Medición de áreas, Mini-mapa + Coordenadas, Chat IA, Reporte PDF, Sitio Óptimo (MCDA) y Semáforo Hídrico. |

---

## Funcionalidades implementadas (29 en total)

### Navegación, interfaz y gestión avanzada de capas
- **Visor a pantalla completa** con menús colapsables, **Modo Mapa Limpio** (`Esc` para restaurar), tema claro/oscuro manual, pantalla completa y animaciones GPU configurables.
- **4 mapas base** (*OSM*, *Satélite Esri*, *Topográfico OpenTopoMap*, *Oscuro CARTO*, o *Sin mapa base*) con control de opacidad. *(Los mapas base externos requieren internet; todas las capas IGN y análisis corren 100% locales).*
- **50 capas organizadas en 7 categorías** (47 IGN + 2 análisis RN 11 + `observaciones`): filtro por nombre sin acentos, opacidad individual (`10–100%`), leyenda dinámica WMS (`GetLegendGraphic`), controles masivos (`Mostrar todas` / `Ocultar todas` / `Iniciales`) y toggle de un clic por categoría.
- **Superposición de capas (`zIndex`)**: reordenamiento por *Drag & Drop* o botones `⤒ ▲ ▼ ⤓` en tiempo real sin recargar GeoServer.
- **Chips de Capas Activas** + consulta instantánea de elementos visibles en el encuadre (`WFS BBOX`).
- **Panel flotante de Leyendas activas** (minimizable y acoplable al panel lateral).
- **Mini-mapa de referencia (`OverviewMap`)**, **Ir a Coordenadas** con accesos rápidos y **menú contextual con clic derecho** para copiar `Lat, Lon`, centrar o consultar cercanía.
- **Panel de Configuración y rendimiento**: formato de coordenadas (Decimales o GMS), caché LRU WFS en memoria (`AbortController`), `ratio: 1` en WMS y `requestAnimationFrame` en puntero/escala.

### Consultas, edición WFS-T, datos tabulares y exportación
- **Consulta por punto (`WMS GetFeatureInfo`)** con lectura de CRS del GeoJSON (`EPSG:3857`) y **consulta por rectángulo (`WFS BBOX`)**, con selector de capa a consultar (todas las visibles o una específica, incluso apagada).
- **Inspector visual de selección**: barra flotante `◀ 1/N ▶`, halo rojo destacado y tarjeta popup anclada sobre cada geometría.
- **Visor de Tabla SQL de entidades** en cada una de las 50 capas (paginación WFS de 50 filas, filtro, vista actual `BBOX`, clic para ir al mapa) + **Exportación a CSV (UTF-8 con BOM para Excel) y GeoJSON** (desde Tabla SQL o desde cualquier selección).
- **Medición geodésica** de **Distancias (líneas)** y **Áreas (polígonos)** en `m²`, hectáreas (`ha`), `km²` y perímetro.
- **Alta, edición (atributos + vértices) y borrado por WFS-T** sobre `ign.observaciones`, con protección `read-only` verificada sobre el resto de capas.
- **Comparador visual de capas (Swipe Slider)**: cortina vertical arrastrable para comparar cualquier par de capas IGN o mapas base.
- **Exportación de reportes y mapas listos para imprimir (PDF)**: lámina A4 apaisada con mapa, Norte SVG, escala numérica/gráfica, leyenda dinámica y tabla resumen de conteos WFS (`resultType=hits`).

### Análisis espacial en PostGIS e Inteligencia Artificial
- **Búsqueda de localidades sin acentos** y **Cercanía en metros reales** (`geography`).
- **Estadísticas instantáneas por localidad (Mini-Dashboard)**: km de rutas, km de cursos de agua, equipamiento y `%` de cobertura del suelo (agua, cultivos, vegetación arbórea) a 5, 10 o 20 km.
- **Buffer dinámico cruzado** (punto o línea dibujada, deslizador `500 m – 20 km`) cruzando 7 capas del IGN en vivo.
- **Simulador de obra RN 11 (1 a 50 km)** y **Recorrido animado sur → norte** (`172,4 km`, `21 puentes`, `360.983` / `387.063 hab.`).
- **Simulador de impacto de nueva infraestructura**: permite "plantar" un hospital, escuela, antena o parada y calcular 3 anillos de cobertura (a pie, en auto o radio amplio) y brecha de cobertura existente.
- **Mapas de calor dinámicos (`ol.layer.Heatmap`)**: Población del Chaco (425 localidades), Escuelas y Puentes con sliders en vivo.
- **Buscador de Sitio Óptimo — Análisis Multicriterio (MCDA)**: combina accesibilidad vial (`RN 11` o `Red vial Chaco`), cercanía a demanda poblacional y exclusión hídrica (`ST_Intersection` + `ST_Difference`) calculando `km²` aptos y localidades candidatas.
- **Semáforo de Exposición Hídrica**: clasifica escuelas, localidades, puentes, salud o seguridad del Chaco en riesgo **ALTO / MEDIO / BAJO** con distancias geodésicas KNN (`<->`) a cursos y espejos de agua, filtros por tarjeta y exportación CSV.
- **Chat con el mapa (Text-to-Spatial) y barra "Pregunta al mapa…"**: funciona sin clave mediante motor local en español y permite conectar **Google Gemini**, **OpenAI** o endpoints compatibles (OpenRouter/Groq/Ollama) configurando tu propia API key (solo en `localStorage`) y cualquier ID/hash de modelo.

---

## Resultados del análisis espacial (Punto b — RN 11 en Chaco)

| Indicador | Resultado verificado en PostGIS |
|---|---|
| Longitud de la Ruta Nacional 11 en Chaco | **172,4 km** |
| Población de Chaco en franja `0–10 km` | **360.983 habitantes** (21 localidades) |
| Población de Chaco en franja `10–20 km` | **26.080 habitantes** *(total `0–20 km`: **387.063 hab.**)* |
| Puentes sobre la traza de la RN 11 | **21 puentes** |

---

## Instalación y uso

### Requisitos
- **Docker** con **Docker Compose**
- `curl` y `sh` (en Windows: **Git Bash** o **WSL 2**)

### 1. Descargar los datos del IGN (no incluidos en Git por tamaño)
Los 47 shapefiles (`sig_ign.zip`, ~248 MB) se descargan aparte y se descomprimen en `datos/` (debe quedar `datos/sig_ign/SIG_IGN2011/*.shp`):

```sh
mkdir -p datos && unzip sig_ign.zip -d datos
```

### 2. Levantar toda la infraestructura desde cero
```sh
sh levantar_todo.sh
```
*(En Linux con permisos Docker: `sudo sh levantar_todo.sh`).* Esto levanta PostGIS, carga los 47 shapefiles, ejecuta `analisis_b.sql` y `vistas_v3.sql`, y publica las 62 capas/vistas y estilos en GeoServer automáticamente.

### 3. Verificar que todo funciona
```sh
sh verificar.sh
```
Debe finalizar con **`RESULTADO: TODO OK`**. Luego abrí **`http://127.0.0.1:8081`** (usá `Ctrl + Shift + R` la primera vez).

### 4. Uso diario (parar y volver a arrancar sin perder datos)
Desde la carpeta `docker/`:
```sh
docker compose --profile tools stop     # detiene conservando la base y observaciones
docker compose --profile tools start    # vuelve a encender (esperar ~15 s a GeoServer)
```
> **Advertencia:** `docker compose down -v` **borra** los volúmenes de PostGIS y GeoServer (incluidas las observaciones cargadas).

---

## Documentación y entregables incluidos

- **Manual de Usuario paso a paso (29 funcionalidades con ejemplos reales):** [`exposicion/MANUAL_USUARIO_VISOR_SIG_IGN_250.pdf`](exposicion/MANUAL_USUARIO_VISOR_SIG_IGN_250.pdf)
- **Guía de Arquitectura, Infraestructura y Speech de defensa:** [`exposicion/GUIA_COMPLETA_TPI_SIG_V1_V2_V3.docx`](exposicion/GUIA_COMPLETA_TPI_SIG_V1_V2_V3.docx)
- **Presentación interactiva:** [`exposicion/presentacion.html`](exposicion/presentacion.html)
- **Entregables del TPI (`salida/`):** `INFORME_TPI_SIG.pdf` (partes a y b), `mapa_r11_chaco_A4.pdf` (parte c), `puentes_r11.csv`
- **Detalle técnico y seguimiento:** [`RESULTADOS_b.md`](RESULTADOS_b.md) · [`ROADMAP.md`](ROADMAP.md)

### Regenerar el mapa A4 y figuras del informe
```sh
docker compose -f docker/compose.yml cp mapa/generar_mapa.py qgis:/tmp/ && docker compose -f docker/compose.yml exec qgis python3 /tmp/generar_mapa.py /salida
docker compose -f docker/compose.yml cp mapa/figuras.py qgis:/tmp/ && docker compose -f docker/compose.yml exec qgis python3 /tmp/figuras.py
```
