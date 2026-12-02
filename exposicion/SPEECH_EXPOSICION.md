# Speech y Guión de Exposición — TPI SIG 2026 (Grupo 6)

**Materia:** Sistemas de Información Geográfica (UTN FRRe · Ciclo 2026)  
**Docentes:** Ing. Ilse Hodapp – Ing. Rodrigo Valdés  
**Grupo 6:** Figueroa, Cristian Gabriel · Scacciaferro Wyss, Santiago Vicente · Suarez Zeniquel, Tomas Alfonso  
**Presentación sincronizada:** `exposicion/presentacion.html`  
**Duración total estimada:** 12 a 15 minutos (8–9 min de diapositivas + 4–5 min de demo en vivo)

---

## Sugerencia de reparto entre los 3 integrantes

> Si expone una sola persona, puede leerse de corrido sin cambios. Si se dividen los tres integrantes, esta división balancea los tiempos y mantiene el hilo lógico:

- **Integrante 1 — Diapositivas 1 a 4 (~3 min):** Presentación, alcance del TPI, arquitectura Docker y comunicación por protocolos OGC (incluyendo aclaración de internet/OSM).
- **Integrante 2 — Diapositivas 5 a 7 (~3 min):** Funcionalidades base del visor, fix del Paso 0 y las 6 mejoras implementadas.
- **Integrante 3 — Diapositivas 8 a 12 (~3 min):** Resultados del análisis espacial de la RN 11 (parte b), mapa cartográfico A4 (parte c), verificación automática y cierre.
- **Demo en vivo (~4–5 min):** Puede liderarla uno operando la pantalla mientras otro narra los pasos, o repartirse 2 funciones cada uno.

---

## Discurso Diapositiva por Diapositiva

### Diapositiva 1 — Portada *(~30 seg)*
> «Buenas tardes profesores, buenas tardes compañeros. Somos el **Grupo 6**, integrado por **Cristian Figueroa, Santiago Scacciaferro Wyss y Tomás Suarez Zeniquel**, y hoy vamos a presentar nuestro **Trabajo Práctico Integrador de Sistemas de Información Geográfica**.
>
> El objetivo de esta exposición es mostrarles cómo diseñamos y construimos una plataforma SIG completa basada en estándares abiertos de la OGC, cómo se comunican sus componentes, qué herramientas y mejoras sumamos al visor web, y hacer una recorrida por los resultados del análisis espacial y la cartografía de la Ruta Nacional 11 en nuestra provincia del Chaco, para cerrar con una **demostración en vivo**.»

---

### Diapositiva 2 — Alcance del Proyecto y Entregables *(~45 seg)*
> «Partimos de los **47 shapefiles del SIG IGN 250** provistos por la cátedra, que descomprimidos superan el gigabyte de información geográfica en EPSG:4326.
>
> En lugar de resolver las tres consignas como piezas sueltas, armamos una **única plataforma espacial integrada**:
> - En la **Parte a)**, que es el foco de la exposición de hoy, montamos el servidor de base de datos espacial PostGIS, el servidor de mapas GeoServer y una aplicación web en OpenLayers, a la cual además le incorporamos **6 mejoras funcionales** y una corrección clave.
> - En la **Parte b)**, sobre esa misma base PostGIS resolvimos en SQL el escenario de mantenimiento de la **Ruta Nacional 11 en Chaco** —longitud, población afectada por franjas y los 21 puentes—, documentado en el informe PDF y el archivo CSV de puentes.
> - Y en la **Parte c)**, conectando PyQGIS directamente a PostGIS, generamos de forma reproducible el **mapa A4 a 300 DPI** listo para impresión.
>
> En total publicamos **56 capas y vistas OGC** con **15 estilos SLD propios**, todo corriendo en **4 contenedores Docker**.»

---

### Diapositiva 3 — Cómo Funciona: Arquitectura en Contenedores Docker *(~1 min)*
> «¿Cómo funciona internamente el sistema? *[Señalar el diagrama de arquitectura]*.
>
> Decidimos contenerizar los cuatro componentes con **Docker Compose** bajo el proyecto `tpi-gis`. La ventaja principal es que el proyecto es **100% reproducible**: en cualquier equipo con Docker levantamos todo desde cero ejecutando un único script, `levantar_todo.sh`, sin ensuciar el sistema operativo ni configurar servicios a mano.
>
> De derecha a izquierda tenemos:
> 1. **PostgreSQL 16 con PostGIS 3.5** en el puerto local `5440`, base `ign`. Tiene dos esquemas: `ign`, con las 47 capas del IGN indexadas con GiST más la tabla editable `observaciones`, y `analisis`, con las tablas derivadas de la RN 11.
> 2. Un contenedor **QGIS 4.2 / GDAL 3.10** sin interfaz gráfica (`offscreen`), que cumple dos roles: primero carga masivamente los 47 shapefiles con `ogr2ogr` convirtiendo la codificación `LATIN1` a `UTF-8` y promoviendo geometrías a `MULTI`; y segundo, genera el mapa A4 y las figuras del informe con PyQGIS.
> 3. **GeoServer 2.27.1** en el puerto `8080`, configurado de forma declarativa a través de su **API REST** mediante el script `publicar.sh`, que crea el workspace `tpi`, los dos almacenes PostGIS, los 15 estilos SLD, las 56 capas/vistas y las reglas de seguridad.
> 4. Y **nginx 1.27** en el puerto `8081`, que sirve nuestra aplicación web en **OpenLayers 10.3.1** usando HTML, CSS y JavaScript puros, sin frameworks pesados ni paso de compilación, con OpenLayers alojado localmente.»

---

### Diapositiva 4 — Cómo se Comunican: Estándares OGC y Seguridad *(~1 min)*
> «Para que el navegador hable con el servidor de mapas y la base de datos usamos estrictamente los estándares **OGC**:
> - Usamos **WMS** para la visualización: `GetMap` trae las capas renderizadas como PNG transparentes con nuestros estilos SLD; `GetLegendGraphic` pide las leyendas dinámicas adaptadas a la escala actual; y `GetFeatureInfo` resuelve la consulta gráfica por punto en GeoJSON.
> - Usamos **WFS 2.0** para trabajar con datos vectoriales y análisis: la consulta por rectángulo envía un `CQL_FILTER` con `BBOX`, y además creamos **5 vistas SQL parametrizadas** en GeoServer que reciben parámetros por `viewparams`, cada uno validado con **expresiones regulares** para evitar inyección SQL. Así delegamos los cálculos espaciales pesados directamente al motor de PostGIS usando `geography`.
> - Y usamos **WFS-T 1.1 (transaccional)** para editar la capa `tpi:observaciones` enviando transacciones XML con geometrías GML (`Insert`, `Update` y `Delete`). En cuanto a seguridad, configuramos reglas **ACL** para que la escritura anónima esté permitida **únicamente** sobre `observaciones`; comprobamos que intentar escribir sobre otra capa como `provincias` es rechazado por GeoServer con `is read-only`.
>
> *[Señalar el recuadro amarillo]* Un punto importante que queremos aclarar explícitamente: el **mapa base de OpenStreetMap necesita conexión a internet** para descargar sus teselas. Sin embargo, **todas nuestras capas del IGN, las de análisis, las consultas, el simulador, el recorrido y el WFS-T corren 100% de manera local**. Si nos quedáramos sin red, simplemente destildamos el mapa base OSM y todo el visor sigue funcionando sin problemas.»

---

### Diapositiva 5 — Visor Web: Funcionalidades Base *(~50 seg)*
> «Pasando ya a lo que permite el visor en `http://127.0.0.1:8081`, primero cubrimos todas las funcionalidades mínimas pedidas en la consigna:
> - Navegación completa con paneo, zoom, pantalla completa, barra de escala métrica, escala numérica en vivo y coordenadas `Lat/Lon` del cursor.
> - Encendido y apagado de capas con sus leyendas WMS dinámicas.
> - Consulta gráfica por **punto** y por **rectángulo**, con ficha desplegable de atributos que hace zoom al elemento seleccionado.
> - **Medición de distancias** geodésicas con etiquetas en vivo en metros o kilómetros.
> - Y **alta de nuevos elementos** vectoriales —puntos, líneas o polígonos— persistidos en PostGIS.
>
> Además, antes de programar mejoras corregimos un detalle técnico importante (el **Paso 0**): inicialmente el resaltado de la consulta por punto caía desplazado porque el cliente asumía coordenadas en `EPSG:4326`, mientras GeoServer las devolvía en la proyección del mapa (`EPSG:3857`). Al leer dinámicamente el CRS del GeoJSON devuelto, el resaltado ahora cae con precisión exacta sobre el elemento. Y la interfaz cuenta con tema claro y oscuro automático y es adaptable a pantallas de `1366×768` y móviles de `375 px`.»

---

### Diapositiva 6 — Mejoras Implementadas (1 a 3): Capas, Consultas y CRUD *(~1 min)*
> «Sobre esa base implementamos **seis mejoras funcionales**. Las primeras tres apuntan a la gestión de capas, consultas y edición:
> 1. **Publicación de las 47 capas completas del IGN** (más las 3 de análisis y edición, totalizando 50 capas en el visor). Para que el panel sea cómodo y no una lista interminable, las agrupamos en **7 temas desplegables** con contadores de capas activas, un **buscador instantáneo sin tildes**, y dejamos apagadas por defecto las capas pesadas.
> 2. **Selector de capa a consultar**: en el panel de resultados el usuario puede elegir consultar *"Todas las visibles"* o elegir **una capa puntual**, que funciona **incluso si esa capa está apagada** en el mapa. Esto evita tener que llenar la pantalla de geometrías solo para consultar un dato.
> 3. **CRUD completo por WFS-T (`Update` y `Delete`)**: cualquier observación cargada ahora se puede editar —tanto sus atributos como su **geometría**, arrastrando el punto o los vértices directamente sobre el mapa con `ol.interaction.Modify`— y también borrar con diálogo de confirmación filtrando estrictamente por `FeatureId` para no tocar otros registros.»

---

### Diapositiva 7 — Mejoras Implementadas (4 a 6): Geoprocesamiento Interactivo *(~1 min)*
> «Las otras tres mejoras aprovechan las **vistas SQL parametrizadas** para llevar el análisis espacial de PostGIS directamente al navegador:
> 4. **Buscador de localidades sin acentos y consulta de cercanía**: usando `translate()` en PostgreSQL, buscar `"saenz pena"` encuentra *"Sáenz Peña"* priorizando Chaco y centra el mapa. Desde ahí —o haciendo clic en cualquier punto del mapa— se consulta cercanía en un radio de 1 a 100 km usando `ST_DWithin` sobre **`geography`**, garantizando **metros reales sobre el elipsoide** y evitando la distorsión de medir en grados.
> 5. **Simulador de obra sobre la RN 11**: permite elegir cualquier subtramo de la ruta entre el km `0` y el `172,4` (con botones rápidos como *Completa*, *Sur*, *Resistencia* o *Norte*) y un radio de influencia de **1 a 50 km**. PostGIS recorta la línea con `ST_LineSubstring`, calcula el buffer geodésico y devuelve en vivo el área en km², las localidades, la población afectada y los puentes en el tramo. Comprobamos que simulando la ruta completa a 10 y 20 km reproduce al habitante los resultados del punto b).
> 6. **Recorrido animado de la RN 11 (sur a norte)**: proyectamos los 21 puentes y las 21 localidades chaqueñas sobre la línea ordenada de la ruta usando `ST_LineLocatePoint`, y un marcador animado recorre los `172,4 km` con velocidades `1x`, `2x` y `5x`, pausa, barra deslizable y avisos en tiempo real de cada puente y localidad.»

---

### Diapositiva 8 — Parte b) Análisis RN 11: Traza y Población Afectada *(~1 min)*
> «Pasando brevemente a los resultados del análisis espacial de la **Parte b)**, todos ejecutados en PostGIS (`analisis_b.sql`) sobre el tipo `geography`:
> - **Longitud de la traza:** filtrando en `red_vial` las rutas con `nro_ruta = '11'` y `administra = 'Nacional'`, uniendo y recortando con el polígono de Chaco, obtuvimos exactamente **172,4 km** (68 tramos de asfalto de calzada simple). Un hallazgo clave fue que sin el filtro nacional se sumaban **31,4 km** de un camino provincial de tierra rotulado también como "11", que excluimos justificadamente.
> - **Población afectada:** generamos dos franjas **excluyentes** con `ST_Buffer(geography)` y `ST_Difference`:
>   - De **0 a 10 km**: **360.983 habitantes** en **21 localidades** de Chaco (encabezadas por Resistencia, Barranqueras y Fontana).
>   - De **10 a 20 km**: **26.080 habitantes** en **15 localidades** de Chaco (La Leonesa, Puerto Tirol, Las Palmas, entre otras).
>   - Total acumulado hasta 20 km en Chaco: **387.063 habitantes** en **36 localidades**.
>
> Como criterio metodológico, para una obra provincial adoptamos **Solo Chaco**, pero transparentamos en la tabla la columna con otras provincias: la ciudad de **Corrientes** (316.782 habitantes) cae geométricamente dentro del buffer de 10 a 20 km del otro lado del Paraná, y General Lucio V. Mansilla pertenece a Formosa, por eso los separamos explícitamente.»

---

### Diapositiva 9 — Parte b) Relevamiento de los 21 Puentes sobre la RN 11 *(~45 seg)*
> «Para el tercer punto de la parte b), nos encontramos con que la capa `puente_red_vial_puntos` del IGN no trae el nombre de los puentes.
>
> Entonces diseñamos una consulta espacial que selecciona los puentes ubicados a **500 metros o menos** de la RN 11, pero aplicando un filtro adicional con el operador de vecino más cercano (`<->`): verificamos que la ruta más cercana a cada puente sea efectivamente la **RN 11**, lo cual nos permitió descartar **3 puentes pertenecientes a caminos vecinales** cercanos.
>
> Así identificamos **21 puentes** (19 de piedra y 2 de concreto), ordenados de norte a sur —desde el Río Bermejo en Puerto Eva Perón, pasando por el Río Tragadero, el Río Negro en Resistencia y el Río Salado, hasta Basail—, y los referenciamos por el curso de agua y la localidad más cercanos en `puentes_r11.csv`.
>
> Dejamos además una nota técnica de rigor sobre el puente **#21 (Arroyo Palmira, `gid 742`)**, que aparece a 286 m de la traza por la generalización propia de la escala 1:250.000: cumple el criterio topológico, pero recomendamos verificarlo en el relevamiento en campo.»

---

### Diapositiva 10 — Parte c) Mapa Cartográfico A4 para Impresión *(~45 seg)*
> «*[Opcional: hacer clic sobre el mapa para ampliarlo en pantalla completa]*
>
> En la **Parte c)** generamos el mapa apto para impresión en formato A4 vertical a **300 DPI** (`salida/mapa_r11_chaco_A4.pdf`). En lugar de armarlo manualmente con clics que después cuesta replicar, lo programamos completo en **PyQGIS** (`mapa/generar_mapa.py`) conectado directamente a PostGIS.
>
> Siguiendo los conceptos de **Diseño Cartográfico de la Unidad 2**, proyectamos el mapa en **POSGAR 2007 / Argentina faja 5 (`EPSG:5347`)** —que es el sistema plano adecuado para minimizar deformaciones en Chaco—, manteniendo la grilla externa de referencia en grados `WGS84`.
>
> Incluye jerarquía visual clara entre Chaco y las provincias limítrofes, la RN 11 destacada con halo blanco, red vial, franjas de 10 y 20 km, los 21 puentes, hidrografía principal, las localidades rotuladas y un **cuadro de datos clave** que además lista las 36 localidades abarcadas por franja, junto con flecha norte, barra y escala numérica (`1:2.814.085`), referencias a dos columnas, mapa de ubicación en Argentina y pie institucional.»

---

### Diapositiva 11 — Verificación Automática y Plan de Demo *(~35 seg)*
> «Antes de pasar al navegador, queremos destacar cómo aseguramos que todo funcione de punta a punta: escribimos un script de **verificación automática (`verificar.sh`)** que valida las 47 tablas cargadas sin vacías, los números exactos de la RN 11, los servicios WMS y WFS, las 5 vistas SQL, un ciclo completo de alta, edición y borrado por WFS-T —sin dejar registros de prueba en la base— y el bloqueo de seguridad `is read-only` sobre `provincias`, terminando en `RESULTADO: TODO OK`.
>
> A la izquierda tenemos el guión de los **6 pasos** que vamos a mostrar ahora mismo en la demo en vivo en `http://127.0.0.1:8081`.»

---

### Diapositiva 12 — Conclusiones y Cierre *(~25 seg)*
> «En síntesis, logramos una arquitectura SIG abierta, contenerizada y reproducible, que cumple todas las consignas base y suma 6 mejoras orientadas al uso real, manteniendo rigor geodésico en PostGIS y calidad cartográfica en el mapa A4.
>
> Muchas gracias por su atención. Si les parece, pasamos ahora mismo a la **demostración en vivo del visor** y quedamos abiertos a todas sus preguntas.»

---

## Guión Hablado para la Demo en Vivo (`http://127.0.0.1:8081`)

> **Preparación 2 minutos antes de exponer:**
> 1. Abrir `http://127.0.0.1:8081` y confirmar que cargan las capas.
> 2. Si NO hay internet en el aula, destildar **Mapa base (OpenStreetMap)** antes de empezar y mencionarlo con naturalidad (*"como estamos sin red, apagamos OSM y ven que todo el stack local responde perfecto"*).
> 3. Tener abierta una segunda pestaña con GeoServer (`http://127.0.0.1:8080/geoserver`) solo por si los profes quieren ver el workspace `tpi`, los estilos o una vista SQL.

### Paso 1 — Navegación, Capas (47 IGN) y Leyenda WMS *(~40 seg)*
- **Acción:** Mover el mapa y hacer zoom señalando cómo cambia la escala numérica (`Escala 1:X`) y las coordenadas abajo. En el panel *Capas*, escribir `"educacion"` en *Filtrar capas por nombre…*, tildar **Edificios de educación**, y hacer clic en su botón **Leyenda** (y también abrir la leyenda de **Red vial**). Luego limpiar el filtro.
- **Qué decir:** *«Acá vemos las 50 capas organizadas en 7 temas con sus contadores. Si filtro por ejemplo "educacion" sin tilde, aparece al instante la capa del IGN, la prendo y su leyenda se consulta en vivo por WMS `GetLegendGraphic` ajustada a la escala actual.»*

### Paso 2 — Consulta por Punto (Fix Paso 0) + Selector de Capa + Rectángulo *(~50 seg)*
- **Acción:** Acercar al puente del Río Negro en Resistencia *(atajo opcional en consola F12: `__tpi.view.setCenter(ol.proj.fromLonLat([-59.00949,-27.42203])); __tpi.view.setZoom(13)`)*. Clic en **Consulta punto** y clic sobre el puente del Río Negro. Desplegar un resultado en el panel izquierdo. Luego cambiar el desplegable **Capa a consultar** a una capa específica (incluso una apagada como *Áreas de influencia RN11*), hacer clic y mostrar que consulta solo esa capa. Volver a *Todas las visibles*, activar **Consulta rectángulo** y arrastrar una caja pequeña alrededor de Resistencia.
- **Qué decir:** *«Al hacer consulta por punto con WMS `GetFeatureInfo`, ven que el resaltado amarillo cae exactamente sobre el puente y la ruta, gracias a respetar el CRS devuelto por GeoServer. Además, con el selector de capa podemos consultar solo una capa específica —incluso apagada— y con consulta por rectángulo pedimos los vectores por WFS `GetFeature` + `BBOX`.»*

### Paso 3 — Medición, Buscador sin Acentos y Cercanía en Metros Reales *(~45 seg)*
- **Acción:** Clic en **Limpiar**. Clic en **Medir**, marcar 2 o 3 vértices (doble clic para cerrar) y mostrar el globo con la distancia en `km`. Luego en **Buscar localidad y cercanía**, escribir `saenz pena` (sin tildes ni ñ) y pulsar *Buscar* (muestra *Presidencia Roque Sáenz Peña* y centra). Después escribir `resistencia`, pulsar *Buscar* y hacer clic en el botón **Cercanos** (con radio `15` km).
- **Qué decir:** *«La medición calcula distancia geodésica en vivo. Y en el buscador, escribiendo "saenz pena" sin tildes ni eñe, nuestra vista SQL `buscar_localidades` la encuentra al instante. Ahora busco Resistencia y pido Cercanos a 15 km: PostGIS evalúa `ST_DWithin` sobre `geography` en metros reales, dibuja el círculo geodésico y lista todas las localidades y puentes ordenados por distancia exacta.»*

### Paso 4 — Simulador de Obra RN 11 *(~45 seg)*
- **Acción:** Clic en **Simulador obra**. Dejar `10 km` y hacer clic en el preset **Completa** → mostrar los KPIs: `172,4 km`, `360.983 hab.`, `21 localidades`, `21 puentes`. Subir el radio a `20 km` y pulsar **Simular obra** → mostrar `387.063 hab.`. Luego hacer clic en el preset **Resistencia (50–100)** con radio `10 km`.
- **Qué decir:** *«En el simulador de obra elegimos la traza completa con 10 km y vemos que coincide exactamente con el informe: 360.983 habitantes de Chaco y 21 puentes; a 20 km nos da los 387.063 acumulados. Y si queremos evaluar una obra parcial —por ejemplo el tramo km 50 a 100 alrededor de Resistencia—, PostGIS recorta la ruta con `ST_LineSubstring` y recalcula el área, la población y los puentes afectados en el momento.»*

### Paso 5 — Recorrido Animado RN 11 *(~40 seg)*
- **Acción:** Clic en **Recorrido RN 11**. Elegir velocidad **5x** y clic en **Iniciar**. Dejar avanzar unos segundos viendo el marcador rojo moverse de sur a norte, cómo suben los contadores de puentes/localidades y el aviso en tiempo real. Hacer clic en **Pausar** y luego en **Salir**.
- **Qué decir:** *«Por último, el recorrido animado consume la traza ordenada sur-norte y los hitos proyectados con `ST_LineLocatePoint`. A velocidad 5x vemos cómo avanza desde el límite con Santa Fe hacia el Bermejo, avisando cada puente y cada localidad chaqueña hasta completar los 172,4 km, con control de pausa, deslizador y salida limpia.»*

### Paso 6 — CRUD Completo WFS-T (Alta, Edición y Borrado) *(~1 min)*
- **Acción:** Clic en **Limpiar**, clic en **Agregar elemento** (Punto), hacer clic cerca de Resistencia, completar Nombre `"Demo TPI"`, Tipo `"Obra"`, Descripción `"Bacheo prueba"` y clic en **Guardar en la base**. Mostrar el mensaje *"Elemento guardado en PostGIS"* y la estrella verde en el mapa. Seleccionar **Consulta punto**, elegir capa `Observaciones (editable)` y hacer clic en la estrella creada. Clic en **Editar** → **Editar geometría** → arrastrar el punto unos milímetros → **Listo** → cambiar el nombre a `"Demo TPI Editado"` → **Guardar cambios**. Volver a consultar el punto y hacer clic en **Borrar** → confirmar en el modal.
- **Qué decir:** *«Para cerrar, probamos la persistencia real por WFS-T: creamos un punto de obra, se guarda en PostGIS y aparece renderizado por GeoServer. Luego lo consultamos, entramos a Editar, movemos su geometría arrastrándolo en el mapa, actualizamos sus atributos con WFS-T `Update`, y finalmente lo eliminamos con confirmación mediante WFS-T `Delete`, dejando la base limpia.»*

---

## Posibles Preguntas de la Cátedra y Respuestas Clave

1. **¿Por qué usaron el tipo `geography` en PostGIS en vez de `geometry`?**
   > Porque los datos del IGN vienen en coordenadas geográficas `EPSG:4326` (grados). Medir longitudes (`ST_Length`), distancias (`ST_DWithin`) o buffers (`ST_Buffer`) en `geometry` sobre grados produce distorsiones dependientes de la latitud. Convertir a `::geography` hace que PostGIS calcule sobre el elipsoide WGS84 en **metros reales**, dándonos precisión geodésica en todo el análisis y en el visor.

2. **¿Por qué el mapa A4 usa `EPSG:5347` (POSGAR 2007 faja 5) y no `EPSG:4326` o Web Mercator (`EPSG:3857`)?**
   > Para cartografía impresa en escala provincial, `EPSG:4326` deforma proporciones visuales y `EPSG:3857` (Web Mercator) distorsiona áreas y distancias al alejarse del ecuador. **POSGAR 2007 / Argentina faja 5 (`EPSG:5347`)** es la proyección plana Gauss-Krüger oficial correspondiente a la longitud de la provincia del Chaco (meridiano central 60°O), minimizando deformaciones para la escala gráfica y la representación territorial.

3. **¿Cuál es la diferencia entre WMS, WFS y WFS-T en su aplicación?**
   > **WMS** entrega **imágenes renderizadas** (PNG) listas para mostrar en el mapa (`GetMap`), sus leyendas (`GetLegendGraphic`) y consultas puntuales (`GetFeatureInfo`). **WFS** entrega los **datos vectoriales crudos** (geometrías y atributos en GeoJSON), que usamos para consultas por rectángulo, búsqueda, cercanía, simulador y recorrido. **WFS-T** extiende WFS con operaciones **transaccionales** (`Insert`, `Update`, `Delete`) que modifican directamente la tabla en PostGIS.

4. **¿Por qué excluyeron la ciudad de Corrientes del total poblacional?**
   > Porque la consigna plantea obras de mantenimiento sobre la traza de la RN 11 **correspondiente a la Provincia del Chaco**. Geométricamente, el buffer de 10–20 km cruza el río Paraná y abarca a Corrientes capital (316.782 hab.), lo que multiplicaría por más de diez el impacto de esa franja con población de otra jurisdicción. Por transparencia técnica, en el informe y el mapa reportamos el criterio **Solo Chaco** (`360.983` y `26.080`) y aclaramos explícitamente el número con otras provincias.

5. **¿Cómo protegieron el servidor si habilitaron WFS-T sin login desde el navegador?**
   > Configuramos las reglas ACL de capas de GeoServer de forma que la escritura anónima (`tpi.observaciones.w = *`) aplique **exclusivamente** sobre la tabla `observaciones`. El resto de las capas mantienen escritura restringida a `ADMIN`, y `verificar.sh` prueba automáticamente que un WFS-T anónimo sobre `tpi:provincias` es rechazado con `is read-only`. Además, las 5 vistas SQL validan todos sus `viewparams` con expresiones regulares en GeoServer.

6. **¿Qué pasa con el puente #21 (Arroyo Palmira) a 286 m de la ruta?**
   > Los datos del IGN son de escala 1:250.000, donde la generalización cartográfica produce pequeños desplazamientos entre la capa de puentes y la traza vial. Al aplicar nuestro doble criterio (≤ 500 m de la RN 11 **y** que la RN 11 sea la ruta más cercana mediante KNN `<->`), el puente `gid 742` clasifica correctamente como parte de la RN 11, pero al estar a 286 m lo marcamos con asterisco en el informe para verificación en relevamiento de obra.
