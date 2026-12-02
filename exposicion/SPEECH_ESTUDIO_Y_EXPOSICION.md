# Speech de Exposición y Guía de Estudio — TPI SIG 2026 (Grupo 6)

**Materia:** Sistemas de Información Geográfica · UTN FRRe · Ciclo 2026  
**Docentes:** Ing. Ilse Hodapp – Ing. Rodrigo Valdés  
**Grupo 6:** Figueroa, Cristian Gabriel · Scacciaferro Wyss, Santiago Vicente · Suarez Zeniquel, Tomas Alfonso  
**Landing Page sincronizada:** `exposicion/presentacion.html`  
**Aplicación Web en vivo:** `http://127.0.0.1:8081`

---

## 1. Mapa Mental en 1 Minuto (para entender todo antes de memorizar)

Si tenés clara esta idea general, nunca te vas a quedar en blanco aunque te olvides una palabra exacta:

1. **Los datos:** Tomamos los **47 shapefiles oficiales del SIG IGN 250** (coordenadas geográficas `EPSG:4326`) y los cargamos en una base de datos espacial **PostgreSQL + PostGIS**.
2. **Cómo se sirve en la web (Parte a):** Montamos **GeoServer**, que lee PostGIS y expone todo con estándares abiertos **OGC** (**WMS** para ver imágenes/leyendas/punto, **WFS** para traer vectores y correr análisis en vistas SQL, y **WFS-T** para guardar, editar y borrar observaciones). Arriba pusimos nuestro visor en **OpenLayers**, al que además le arreglamos un bug de proyección (**Paso 0**) y le agregamos **6 mejoras**.
3. **El caso de estudio vial (Parte b):** Sobre esa misma base PostGIS respondimos en SQL (usando `geography`, o sea **metros reales**) el estudio de obras en la **Ruta Nacional 11 en Chaco**: mide **172,4 km**, afecta a **360.983 hab.** hasta 10 km y **26.080 hab.** entre 10 y 20 km (criterio *Solo Chaco*), y cruza **21 puentes**.
4. **El mapa impreso (Parte c):** Con un script en **PyQGIS** conectado directo a PostGIS generamos el **mapa A4 a 300 DPI** en la proyección plana oficial de nuestra zona (**POSGAR 2007 faja 5 · `EPSG:5347`**). Todo corre dentro de **4 contenedores Docker** para que funcione igual en cualquier PC.

---

## 2. Machete Rápido de Números, Puertos y Proyecciones

| Concepto | Dato exacto para recordar | Por qué es así |
|---|---|---|
| **Puertos locales** | PostGIS `5440` · GeoServer `8080` · Visor `8081` | Definidos en `docker/compose.yml` para no chocar con otros programas |
| **Capas cargadas** | **47** shapefiles IGN + **1** editable (`observaciones`) + **5** tablas de análisis | En el visor se muestran **50 capas** en 7 temas; en GeoServer hay **56 capas/vistas** y **15 estilos SLD** |
| **Longitud RN 11 (Chaco)** | **172,4 km** (68 tramos nacionales de asfalto) | Se excluyeron **31,4 km** de un camino provincial de tierra rotulado “11” |
| **Población afectada** | **0–10 km:** `360.983 hab.` (21 loc.) · **10–20 km:** `26.080 hab.` (15 loc.) | Total acumulado Chaco: **387.063 hab.** (36 loc.). Excluye Corrientes (`316.782 hab.`) por ser otra provincia |
| **Puentes sobre RN 11** | **21 puentes** (19 de piedra, 2 de concreto) | Filtro ≤ 500 m + vía más cercana = RN 11 (descarta 3 vecinales). Puente #21 (*Arroyo Palmira*) a 286 m |
| **Las 3 proyecciones (CRS)** | Datos: `EPSG:4326` · Visor web: `EPSG:3857` · Mapa A4: `EPSG:5347` | `4326` = grados WGS84 (IGN); `3857` = Web Mercator (OSM/OpenLayers); `5347` = POSGAR 2007 faja 5 (Chaco plano) |
| **Cálculos en metros** | `::geography` en PostGIS | Evita medir en grados y calcula distancias y buffers reales sobre el elipsoide WGS84 |

---

## 3. Speech Sección por Sección (sincronizado con `presentacion.html`)

> **Tip al exponer:** En `presentacion.html` podés avanzar de sección apretando **`Espacio`** o **`PageDown`**, pantalla completa con **`F`**, y abrir/cerrar el recordatorio de voz abajo con **`N`**.

---

### Sección 1 — Inicio y Portada *(~45 seg)*
- **Idea clave:** Presentar al Grupo 6 y contar en una frase que unificamos todo el TPI en una plataforma SIG reproducible.
- **Qué decir:**
  > «Buenas tardes profesores, buenas tardes compañeros. Somos el **Grupo 6** —integrado por **Cristian Figueroa, Santiago Scacciaferro Wyss y Tomás Suarez Zeniquel**— y vamos a presentar nuestro **Trabajo Práctico Integrador de Sistemas de Información Geográfica**.
  >
  > Para este trabajo construimos una plataforma geoespacial completa con estándares OGC —usando **PostGIS, GeoServer y OpenLayers** sobre las **47 capas del SIG IGN 250**—, y sobre esa misma base resolvimos el análisis espacial de mantenimiento de la **Ruta Nacional 11 en Chaco** y la cartografía A4 en **PyQGIS**.»

---

### Sección 2 — Alcance y Consignas *(~45 seg)*
- **Idea clave:** Mostrar cómo se conectan las partes a), b) y c) en vez de ser tres trabajos sueltos.
- **Qué decir:**
  > «En vez de resolver las tres partes por separado, centralizamos los 47 shapefiles del IGN —más de 1,1 GB de datos— en PostGIS para que todo el práctico trabaje sobre una única fuente de verdad:
  > - En la **Parte a)**, que vamos a demostrar hoy en vivo, montamos la base espacial, el servidor de mapas OGC y la aplicación web, sumándole una corrección de proyección y **6 mejoras funcionales**.
  > - En la **Parte b)** ejecutamos en SQL todo el estudio de la **RN 11 en Chaco**: los 172,4 km de traza, la población afectada por franjas y los 21 puentes, documentado en el informe PDF y el CSV.
  > - Y en la **Parte c)** programamos en PyQGIS la generación del **mapa A4 a 300 DPI** conectado directo a la base.»

---

### Sección 3 — Cómo Funciona: Arquitectura Docker *(~1 min 15 seg)*
- **Idea clave:** 4 contenedores en `docker/compose.yml` que se levantan solos con `sh levantar_todo.sh`.
- **Qué hacer en pantalla:** Hacer clic en las 4 pastillas (`PostGIS`, `GeoServer`, `nginx + Visor`, `QGIS / GDAL`) o en los bloques del diagrama animado mientras los nombrás.
- **Qué decir:**
  > «¿Cómo funciona el sistema por dentro? Contenerizamos los cuatro componentes con **Docker Compose** bajo el proyecto `tpi-gis`. Gracias a eso es 100% reproducible: con un solo script (`levantar_todo.sh`) se despliega todo sin instalar nada en Windows o Linux:
  > 1. **PostGIS 16 / 3.5** (puerto `5440`, base `ign`): guarda en el esquema `ign` las 47 capas con índices espaciales **GiST** más la tabla editable `observaciones`, y en el esquema `analisis` las tablas derivadas de la RN 11.
  > 2. **QGIS 4.2 / GDAL 3.10** corriendo sin interfaz gráfica (`offscreen`): primero usa `ogr2ogr` para importar los 47 shapefiles convirtiendo codificación `LATIN1` a `UTF-8` y promoviendo geometrías a `MULTI`, y además genera el mapa A4 y las figuras con PyQGIS.
  > 3. **GeoServer 2.27.1** (puerto `8080`): no lo configuramos a mano con clics, sino automáticamente por su **API REST** con `publicar.sh`, que crea el workspace `tpi`, los dos almacenes PostGIS, **15 estilos SLD propios**, **56 capas y vistas** y los permisos de seguridad.
  > 4. **nginx 1.27** (puerto `8081`): sirve el visor web hecho en **OpenLayers 10.3.1** con HTML, CSS y JS puros, sin compilación y con OpenLayers alojado localmente.»

---

### Sección 4 — Cómo se Comunican: Protocolos OGC, Seguridad e Internet *(~1 min 15 seg)*
- **Idea clave:** Diferenciar bien **WMS** (imágenes/leyenda/punto), **WFS** (vectores/rectángulo/vistas SQL) y **WFS-T** (alta/edición/borrado con ACL), y aclarar lo de **OpenStreetMap e internet**.
- **Qué decir:**
  > «La comunicación entre el navegador, GeoServer y PostGIS usa tres estándares **OGC**:
  > - **WMS** para visualización: `GetMap` devuelve las capas dibujadas como PNG transparentes aplicando los estilos SLD; `GetLegendGraphic` genera las leyendas dinámicas según la escala actual; y `GetFeatureInfo` resuelve la consulta por punto devolviendo GeoJSON.
  > - **WFS 2.0** para vectores y análisis espacial: la consulta por rectángulo envía un `CQL_FILTER` con `BBOX`, y además publicamos **5 vistas SQL parametrizadas** (`viewparams`) para búsqueda, cercanía, simulador y recorrido. Cada parámetro se valida con **expresiones regulares** en GeoServer para impedir inyección SQL, y el cálculo corre en PostGIS sobre `geography`.
  > - **WFS-T 1.1** para persistencia transaccional: envía XML + GML por `POST` para hacer `Insert`, `Update` y `Delete` sobre la tabla `observaciones`. Además configuramos reglas **ACL** para que un usuario anónimo solo pueda escribir en `observaciones`; si alguien intenta modificar otra capa como `provincias`, GeoServer lo rechaza con `is read-only`.
  >
  > **Aclaración importante sobre internet:** únicamente el **mapa base de OpenStreetMap** requiere internet para bajar sus teselas. **Todas las 47 capas del IGN, las de análisis, las consultas, el simulador, el recorrido y WFS-T funcionan 100% de manera local**. Si no hay internet en el aula, destildamos OSM y el sistema sigue operando completo.»

---

### Sección 5 — Visor Web: Funciones Base, Paso 0 y las 6 Mejoras *(~2 min)*
- **Idea clave:** Contar qué hace el visor, el arreglo del resaltado (`EPSG:3857`) y las 6 mejoras agregadas.
- **Qué hacer en pantalla:** Ir haciendo clic en las 6 pestañas del showcase para que cambie la captura a la derecha, y al final señalar la barra animada del recorrido abajo.
- **Qué decir:**
  > «En nuestra aplicación web cumplimos todas las funciones base de la consigna: paneo, zoom, pantalla completa, barra métrica, escala numérica en vivo, coordenadas `Lat/Lon`, leyendas dinámicas, consultas por punto y rectángulo, medición geodésica y alta de geometrías. Además soporta tema claro y oscuro automático y se adapta tanto a escritorio (`1366×768`) como a celular (`375 px`).
  >
  > Primero resolvimos el **Paso 0**: originalmente el resaltado de consulta por punto quedaba corrido porque `app.js` interpretaba la respuesta como `EPSG:4326`, cuando GeoServer la devolvía en `EPSG:3857` (la proyección del mapa). Al leer dinámicamente el CRS del GeoJSON, el resaltado ahora cae exacto sobre el elemento.
  >
  > Y encima de eso sumamos **6 mejoras**:
  > 1. **Las 47 capas completas del IGN** (+3 de análisis/edición = 50 capas), ordenadas en **7 temas desplegables** con contadores y un **buscador instantáneo sin tildes**.
  > 2. **Selector de capa a consultar**: permite consultar *Todas las visibles* o apuntar a **una sola capa, incluso si está apagada** en el mapa.
  > 3. **Edición y borrado por WFS-T**: permite modificar atributos y **arrastrar el punto o los vértices en vivo** con `ol.interaction.Modify` (`Update`), y borrar con confirmación filtrando por `FeatureId` exacto (`Delete`).
  > 4. **Buscador de localidades sin acentos y cercanía real**: escribir `"saenz pena"` sin tilde ni eñe encuentra *Sáenz Peña* priorizando Chaco, y cercanía usa `ST_DWithin` sobre `geography` para medir **metros reales** (no grados) de 1 a 100 km.
  > 5. **Simulador de obra en la RN 11**: permite elegir cualquier subtramo entre km `0` y `172,4` y un radio de **1 a 50 km**, calculando en PostGIS el área en km², las localidades, los habitantes y los puentes afectados.
  > 6. **Recorrido animado de la RN 11**: un marcador avanza de sur a norte los `172,4 km` a velocidad `1x`, `2x` o `5x`, proyectando hitos con `ST_LineLocatePoint` y avisando en vivo los **21 puentes** y las **21 localidades**.»

---

### Sección 6 — Parte b) Análisis Espacial de la RN 11 en Chaco *(~1 min 15 seg)*
- **Idea clave:** Dar los 3 resultados exactos y explicar los 3 criterios técnicos que demuestran rigor (camino provincial de 31,4 km excluido, criterio *Solo Chaco* por Corrientes, y filtro de 500 m + KNN para los 21 puentes).
- **Qué hacer en pantalla:** Alternar las 3 figuras con los botones rojos a la derecha.
- **Qué decir:**
  > «En la **Parte b)** respondimos en SQL sobre `geography` las tres preguntas para los pliegos de mantenimiento de la RN 11 en Chaco:
  > 1. **Longitud de la traza:** **172,4 km** (68 tramos nacionales de asfalto). Filtramos `administra = 'Nacional'` porque detectamos **31,4 km** de un camino provincial de tierra rotulado también como “11” que no correspondía incluir.
  > 2. **Población afectada en franjas excluyentes** (`ST_Buffer` y `ST_Difference`): hasta **10 km** viven **360.983 habitantes** en 21 localidades chaqueñas (Resistencia, Barranqueras, Fontana, etc.), y de **10 a 20 km** viven **26.080 habitantes** en 15 localidades (La Leonesa, Puerto Tirol, Las Palmas, etc.), totalizando **387.063 habitantes en 36 localidades**. Adoptamos el criterio **Solo Chaco** tratándose de una obra provincial, pero dejamos explícito en la tabla que del otro lado del Paraná cae geométricamente la ciudad de **Corrientes** con 316.782 habitantes.
  > 3. **Puentes que cruzan la traza:** identificamos **21 puentes** (19 de piedra y 2 de concreto). Como la capa del IGN no trae nombres de puentes, filtramos los que están a **500 m o menos** verificando con el operador de vecino más cercano (`<->`) que su ruta más próxima sea la RN 11 —descartando así 3 puentes vecinales— y los identificamos por el curso de agua y la localidad más cercanos. Dejamos marcado con asterisco el puente #21 (*Arroyo Palmira*, a 286 m por escala 1:250.000) para verificar en campo.»

---

### Sección 7 — Parte c) Mapa Cartográfico A4 *(~45 seg)*
- **Idea clave:** Generado por script PyQGIS a 300 DPI en `EPSG:5347` con todos los elementos de la Unidad 2.
- **Qué decir:**
  > «En la **Parte c)** generamos el mapa A4 vertical a **300 DPI** mediante el script `generar_mapa.py` en **PyQGIS**. Usamos la proyección plana oficial **POSGAR 2007 / Argentina faja 5 (`EPSG:5347`)**, que corresponde al meridiano central 60°O del Chaco para no deformar distancias ni áreas, acompañada de grilla exterior en grados `WGS84`.
  >
  > Cumple todos los elementos de Diseño Cartográfico: jerarquía visual destacando Chaco y la RN 11 con halo blanco, red vial, buffers de 10 y 20 km, los 21 puentes, ríos y bañados, localidades rotuladas más el **listado completo de las 36 localidades por franja** en el cuadro de datos, flecha norte, barra y escala numérica (`1:2.814.085`), referencias y mapa de ubicación en Argentina.»

---

### Sección 8 — Verificación Automática y Pase a la Demo *(~30 seg)*
- **Idea clave:** Mostrar que `verificar.sh` prueba todo automáticamente (`RESULTADO: TODO OK`) y abrir la app en vivo.
- **Qué decir:**
  > «Finalmente, para garantizar calidad armamos el script `verificar.sh`, que comprueba automáticamente las 47 tablas cargadas, los números de la RN 11, los servicios WMS/WFS, las 5 vistas SQL, un ciclo completo de alta, edición y borrado por WFS-T sin dejar datos de prueba, y el rechazo de escritura sobre `provincias`, dando `RESULTADO: TODO OK`.
  >
  > Ahora pasamos a la pestaña del visor en `http://127.0.0.1:8081` para mostrárselos funcionando en vivo.»

---

## 4. Guión Rápido para la Demo en Vivo (`http://127.0.0.1:8081` · ~5 min)

1. **Capas y Leyenda:** Mover/zoom mostrando cómo cambia la escala abajo. Escribir `educacion` en *Filtrar capas*, tildar **Edificios de educación** y abrir su **Leyenda** + la leyenda de **Red vial**. Limpiar el filtro.
2. **Consulta Punto + Selector + Rectángulo:** Buscar `resistencia`, acercarse al puente violeta del **Río Negro** al norte, tocar **Consulta punto** y hacer clic sobre el puente (mostrar el resaltado amarillo exacto). Cambiar **Capa a consultar** a *Áreas de influencia RN11* (estando destildada) y volver a hacer clic en Resistencia → devuelve `0-10 km`. Volver a *Todas las visibles* y arrastrar una caja con **Consulta rectángulo**.
3. **Medición, Buscador sin tildes y Cercanía Real:** Tocar **Limpiar**, luego **Medir** y trazar 2–3 puntos (doble clic para terminar). Escribir `saenz pena` (sin tildes ni ñ) en *Buscar localidad* → centra en Sáenz Peña. Buscar `resistencia` y tocar **Cercanos** (radio `15` km) → mostrar círculo geodésico y distancias reales.
4. **Simulador de Obra RN 11:** Tocar **Simulador obra** → preset **Completa** con `10 km` (`360.983 hab.`, `21 puentes`), subir a `20 km` (`387.063 hab.`), y probar preset **Resistencia (50–100)** con `10 km`.
5. **Recorrido Animado RN 11:** Tocar **Recorrido RN 11**, poner velocidad **`5x`**, tocar **Iniciar** → ver avanzar el marcador sur→norte avisando puentes y localidades → **Pausar** y **Salir**.
6. **CRUD WFS-T (Alta, Edición y Borrado):** Tocar **Agregar elemento** (Punto), hacer clic en el mapa, guardar `"Demo TPI"` (*Elemento guardado en PostGIS*). Elegir **Consulta punto** (capa *Observaciones*), tocar el punto → **Editar** → **Editar geometría** → arrastrarlo un poco → **Listo** → guardar cambios. Volver a consultarlo → **Borrar** → confirmar (queda limpia la base).

---

## 5. Preguntas Típicas de Defensa Oral (para lucirse si preguntan)

1. **¿Qué diferencia hay entre WMS, WFS y WFS-T en el proyecto?**
   - **WMS** trae *fotos* (PNG ya dibujados por GeoServer con SLD), leyendas (`GetLegendGraphic`) y consulta puntual (`GetFeatureInfo`).
   - **WFS** trae *geometrías y datos vectoriales* en GeoJSON (lo usamos para consulta por rectángulo y las 5 vistas SQL).
   - **WFS-T** permite *transacciones de escritura* (`Insert`, `Update`, `Delete` en XML/GML) directo contra PostGIS.
2. **¿Por qué convirtieron las geometrías a `::geography` en PostGIS?**
   - Porque las capas del IGN están en `EPSG:4326` (grados de latitud/longitud). Si medís `ST_Length` o `ST_Buffer` en `geometry`, calcula en grados planos que se deforman con la latitud. Con `::geography`, PostGIS calcula en **metros reales sobre el elipsoide WGS84**.
3. **¿Por qué el visor usa `EPSG:3857` y el mapa impreso usa `EPSG:5347`?**
   - En la web, OpenStreetMap usa el estándar mundial Web Mercator (`EPSG:3857`), pero esa proyección estira áreas al alejarse del ecuador. Para un mapa impreso técnico de Chaco en A4, usamos **POSGAR 2007 / Argentina faja 5 (`EPSG:5347`)**, que es la proyección Gauss-Krüger plana oficial centrada en el meridiano 60°O y conserva medidas reales en nuestra provincia.
4. **¿Qué era el error del Paso 0 y cómo lo arreglaron?**
   - Al consultar por punto con el mapa en `EPSG:3857`, GeoServer devuelve el GeoJSON en `EPSG:3857`, pero `app.js` tenía fijo `dataProjection: 'EPSG:4326'`, entonces reproyectaba dos veces y el dibujo amarillo caía en cualquier lado. Creamos `projDeGeoJSON()` que lee el campo `crs.properties.name` del GeoJSON y usa el CRS real.
5. **¿Cualquiera desde el navegador puede borrar una provincia por WFS-T?**
   - **No.** En `publicar.sh` configuramos una regla ACL en GeoServer donde solo `tpi.observaciones.w = *` acepta escritura anónima; el resto exige rol `ADMIN`. En `verificar.sh` hacemos una prueba real intentando borrar en `tpi:provincias` y GeoServer lo bloquea con `is read-only`.
6. **¿Cómo evitan inyección SQL en las 5 vistas parametrizadas de GeoServer?**
   - Cada parámetro de `viewparams` (`q`, `lon`, `lat`, `radio_m`, `desde_km`, `hasta_km`, `radio_km`) tiene definido un `<regexpValidator>` estricto en GeoServer: si llega una comilla, punto y coma o carácter fuera de rango, GeoServer rechaza la petición antes de tocar PostgreSQL.
