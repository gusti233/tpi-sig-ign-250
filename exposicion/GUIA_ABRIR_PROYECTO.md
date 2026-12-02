# Guía Paso a Paso — Cómo Abrir los Documentos y Levantar el Proyecto (TPI SIG 2026)

**Proyecto:** Trabajo Práctico Integrador — Sistemas de Información Geográfica (UTN FRRe · Ciclo 2026 · Grupo 6)  
**Directorio local del proyecto:** `C:\Users\VICTUS\Downloads\TPI GIS`

Esta guía cubre dos escenarios:
1. **Abrir los documentos entregables ya generados** (PDFs, informe, mapa, tabla y presentación) — **no requiere Docker ni internet**.
2. **Levantar y abrir el sistema SIG interactivo completo** (PostGIS + GeoServer + Visor Web OpenLayers) para probar o hacer la **demo en vivo**.

---

## Parte 1: Cómo abrir los documentos ya generados (acceso inmediato)

Todos los entregables finales ya están compilados dentro del repositorio. Podés abrirlos ahora mismo desde el **Explorador de Archivos de Windows** navegando a `C:\Users\VICTUS\Downloads\TPI GIS`:

| Documento | Ubicación en el proyecto | Cómo abrirlo | Qué contiene |
|---|---|---|---|
| **Informe técnico (Partes a y b)** | `salida\INFORME_TPI_SIG.pdf` | Doble clic (Chrome, Edge o Adobe Reader) | Arquitectura, servicios OGC, consultas SQL, resultados de la RN 11, tabla de los 21 puentes y capturas |
| **Informe fuente (HTML)** | `INFORME.html` | Doble clic (se abre en tu navegador) | Versión web editable del informe |
| **Mapa cartográfico A4 (Parte c)** | `salida\mapa_r11_chaco_A4.pdf` | Doble clic (visor PDF, listo para imprimir a 300 DPI) | Mapa A4 vertical de la RN 11 en Chaco en proyección POSGAR 2007 faja 5 (`EPSG:5347`) |
| **Vista previa del mapa (PNG)** | `salida\mapa_r11_chaco_A4_prev.png` | Doble clic (Visor de Fotos de Windows) | Imagen rápida del mapa A4 |
| **Tabla de 21 puentes** | `salida\puentes_r11.csv` | Doble clic (Excel, LibreOffice Calc o VS Code) | Listado de los 21 puentes sobre la RN 11 con curso de agua, localidad, distancia y coordenadas |
| **Consigna original** | `practico.pdf` | Doble clic (visor PDF) | Enunciado oficial de la cátedra |
| **Presentación para exponer** | `exposicion\presentacion.html` | Doble clic (se abre en el navegador; tecla `F` para pantalla completa) | Diapositivas 16:9 interactivas con diagramas, capturas reales y notas del orador (`N`) |
| **Speech / Guión de exposición** | `exposicion\SPEECH_EXPOSICION.md` | Abrir en VS Code, Bloc de notas o cualquier visor Markdown | Discurso completo diapositiva por diapositiva, reparto sugerido y guión de demo |

> **Tip para exportar la presentación a PDF:** Abrí `exposicion\presentacion.html` en Google Chrome o Microsoft Edge, presioná `Ctrl + P`, elegí **Guardar como PDF**, orientación **Horizontal**, márgenes **Ninguno** y activá **Gráficos de fondo**.

---

## Parte 2: Cómo levantar y abrir el Visor Web y el Stack SIG (Windows)

Para ejecutar la aplicación web en vivo (`http://127.0.0.1:8081`), el servidor de mapas GeoServer (`http://127.0.0.1:8080/geoserver`) y la base PostGIS (`127.0.0.1:5440`), seguí estos pasos en orden:

### Paso 1: Verificar requisitos y puertos libres
1. Abrí **Docker Desktop** en Windows y esperá hasta ver el indicador verde (*Engine running*) en la esquina inferior izquierda.
2. Asegurate de tener **Git Bash** (incluido con Git para Windows) o **WSL 2**.
3. Opcionalmente, verificá en PowerShell que los puertos `5440`, `8080` y `8081` no estén ocupados por otro programa:
   ```powershell
   netstat -ano | findstr ":5440 :8080 :8081"
   ```
   Si no devuelve nada, los tres puertos están libres.

### Paso 2: Descargar y descomprimir los datos del IGN (SIG IGN 250)
Los 47 shapefiles del **SIG IGN 250 (2011)** pesan ~248 MB comprimidos (~1,1 GB descomprimidos), por lo que no se guardan en Git.

1. Descargá el archivo oficial provisto por la cátedra desde el enlace de **Google Drive** que figura al pie de la página 2 de `practico.pdf`:  
   `https://drive.google.com/file/d/1DrPP7D37aU5WHVqz_dzlA5NTD23WrKCT/view?usp=sharing`  
   *(Alternativamente, si un compañero del grupo tiene `sig_ign.zip` en su repo/pendrive, podés copiarlo directo).*
2. Creá la estructura `datos\sig_ign\SIG_IGN2011` dentro de `C:\Users\VICTUS\Downloads\TPI GIS` y descomprimí allí el contenido descargado.
3. **¡Verificación crítica de carpeta!** Sin importar cómo se llame el comprimido descargado, comprobá que dentro de `C:\Users\VICTUS\Downloads\TPI GIS` exista exactamente esta ruta con los 47 archivos `.shp` directamente adentro (junto con sus `.dbf`, `.shx`, `.prj`, etc.):
   ```text
   C:\Users\VICTUS\Downloads\TPI GIS\datos\sig_ign\SIG_IGN2011\
       ├── red_vial.shp
       ├── localidades.shp
       ├── provincias.shp
       └── ... (47 shapefiles)
   ```
   > **Cuidado en Windows:** Si al descomprimir queda una subcarpeta de más (por ejemplo `datos\sig_ign\SIG_IGN2011\SIG_IGN2011\*.shp`) o falta el nivel `sig_ign`, mové los archivos para que todos los `.shp` queden directamente en `datos\sig_ign\SIG_IGN2011\`.

### Paso 3: Levantar los contenedores y cargar la base espacial
1. Abrí **Git Bash** dentro de `C:\Users\VICTUS\Downloads\TPI GIS` (clic derecho dentro de la carpeta → *Open Git Bash here*, o desde una terminal integrada en VS Code seleccionando el perfil *Git Bash*).
2. Ejecutá el script maestro de inicio:
   ```sh
   sh levantar_todo.sh
   ```
3. **Qué hace este script automáticamente** (la primera vez tarda algunos minutos porque descarga las imágenes de Docker y carga 1,1 GB de datos):
   - Levanta los 4 contenedores definidos en `docker/compose.yml`: **PostGIS 16/3.5**, **GeoServer 2.27.1**, **nginx 1.27** y **QGIS 4.2 / GDAL 3.10**.
   - Ejecuta `preparar_base.sql` (activa extensión PostGIS, crea esquema `ign` y tabla editable `ign.observaciones` con índice GiST).
   - Ejecuta `cargar_capas.sh` dentro del contenedor QGIS para importar los 47 shapefiles con `ogr2ogr` (`LATIN1` → `UTF-8`, geometrías promovidas a `MULTI`).
   - Ejecuta `analisis_b.sql` para crear el esquema `analisis` (`r11_chaco`, `r11_linea`, `r11_buffers`, `r11_puentes`, `loc_mapa`).
   - Espera a que GeoServer esté listo y ejecuta `geoserver/publicar.sh`, que configura por API REST el workspace `tpi`, los dos datastores (`ign` y `analisis`), 15 estilos SLD, 56 capas/vistas (47 IGN + 4 análisis/edición + 5 vistas SQL parametrizadas), WFS-T y permisos ACL.
4. Cuando termine vas a ver el mensaje:
   ```text
   Listo. Visor: http://127.0.0.1:8081  GeoServer: http://127.0.0.1:8080/geoserver
   ```

### Paso 4: Verificar automáticamente que todo funciona
En la misma terminal de Git Bash, ejecutá:
```sh
sh verificar.sh
```
Este script comprueba las 47 tablas IGN, las métricas exactas de la RN 11 (`172.4 km`, `21` puentes, `360983` y `26080` hab.), WMS, WFS, las 5 vistas SQL parametrizadas, la carga de archivos del visor, un ciclo completo de `Insert` / `Update` / `Delete` por WFS-T (sin dejar basura en la base) y el bloqueo de escritura anónima sobre `tpi:provincias`.  
Al final debe mostrar:
```text
RESULTADO: TODO OK
```

### Paso 5: Abrir la aplicación web y los servicios

1. **Visor Web Interactivo (OpenLayers 10.3.1):**
   - Abrí tu navegador y entrá a: **`http://127.0.0.1:8081`**
   - *Nota importante sobre internet:* El mapa base **OpenStreetMap** se descarga de internet. Si en el aula no hay conexión, simplemente desmarcá la casilla **"Mapa base (OpenStreetMap)"** en el panel izquierdo: **las 50 capas locales (47 IGN + 3 análisis/edición), las consultas, las mediciones, el simulador de obra, el recorrido y el alta/edición WFS-T siguen funcionando al 100% sin internet**.

2. **Servidor de Mapas (GeoServer 2.27.1):**
   - URL: **`http://127.0.0.1:8080/geoserver`**
   - Usuario: `admin` · Contraseña: `geoserver` *(credenciales locales de práctica)*
   - Endpoints OGC directos:
     - WMS GetCapabilities: `http://127.0.0.1:8080/geoserver/tpi/wms?service=WMS&request=GetCapabilities`
     - WFS GetCapabilities: `http://127.0.0.1:8080/geoserver/ows?service=WFS&version=2.0.0&request=GetCapabilities`

3. **Base de Datos Espacial (PostGIS 16 / 3.5) — opcional desde QGIS Desktop o pgAdmin:**
   - **Host:** `127.0.0.1`
   - **Puerto:** `5440`
   - **Base de datos:** `ign`
   - **Usuario / Contraseña:** `gis` / `gis`
   - **Esquemas:** `ign` (47 capas IGN + `observaciones`) y `analisis` (`r11_chaco`, `r11_linea`, `r11_buffers`, `r11_puentes`, `loc_mapa`)

---

## Parte 3: Operaciones útiles después del primer levantado

### Detener los contenedores sin perder los datos (recomendado)
Desde Git Bash o PowerShell en la carpeta `docker/`:
```sh
cd docker
docker compose --profile tools stop
```
La próxima vez (por ejemplo, el día de la exposición), **no hace falta volver a ejecutar `levantar_todo.sh` ni recargar los 47 shapefiles**. Solo iniciá los contenedores ya cargados en segundos:
```sh
cd docker
docker compose --profile tools start
```
Esperá ~20–30 segundos a que GeoServer termine de arrancar y abrí `http://127.0.0.1:8081`.

### Regenerar el mapa A4 o las figuras (opcional)
Desde la carpeta `docker/`:
```sh
docker compose cp ../mapa/generar_mapa.py qgis:/tmp/ && docker compose exec qgis python3 /tmp/generar_mapa.py /salida
docker compose cp ../mapa/figuras.py qgis:/tmp/ && docker compose exec qgis python3 /tmp/figuras.py
```

### Reinicio total desde cero (¡borra la base de datos!)
Solo si necesitás limpiar todo (borra también las observaciones creadas en el visor):
```sh
cd docker
docker compose --profile tools down -v
```
Luego podés volver a correr `sh levantar_todo.sh` desde la raíz.

---

## Solución rápida de problemas comunes en Windows

- **Error `Falta tpi/datos/sig_ign/SIG_IGN2011`:** Revisá el Paso 2.4; asegurate de que no haya una carpeta `sig_ign` duplicada adentro de `datos\sig_ign\`.
- **Error de Docker (`cannot connect to the Docker daemon`):** Abrí Docker Desktop y esperá a que termine de iniciar antes de correr `levantar_todo.sh`.
- **Error de saltos de línea `\r` al ejecutar `.sh`:** El repo incluye `.gitattributes`, pero si algún script fue guardado con CRLF, en Git Bash corré `sed -i 's/\r$//' levantar_todo.sh verificar.sh geoserver/publicar.sh cargar_capas.sh`.
- **Al abrir `http://127.0.0.1:8081` las capas no cargan al instante:** GeoServer tarda ~25 segundos en iniciar Java/Tomcat tras `docker compose start`. Recargá la página con `Ctrl + Shift + R` cuando `http://127.0.0.1:8080/geoserver` responda.
- **No hay internet durante la exposición:** Desactivá el check *"Mapa base (OpenStreetMap)"* en el panel izquierdo; la capa *Provincias* y las 46 capas restantes del IGN dan contexto completo de forma 100% local.
