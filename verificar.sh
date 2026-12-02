#!/bin/sh
# Verifica el TPI ya levantado (base, analisis, servicios OGC, visor y alta por WFS-T).
# Uso: sh verificar.sh   (con sudo si Docker lo pide). Sale con 1 si algo falla.
# No prueba la interfaz del visor: eso se hace en el navegador (ver AGENTS.md).
cd "$(dirname "$0")/docker" || exit 1
GS=http://127.0.0.1:8080/geoserver
MARCA="VERIFICAR-$$"
fallas=0

sql() { docker compose exec -T postgis psql -U gis -d ign -Atc "$1" 2>&1; }
igual() { # descripcion esperado obtenido
  if [ "$2" = "$3" ]; then echo "OK     $1: $3"
  else echo "FALLA  $1: esperaba '$2', obtuve '$3'"; fallas=$((fallas+1)); fi
}
contiene() { # descripcion patron texto
  if printf '%s' "$3" | grep -q "$2"; then echo "OK     $1"
  else echo "FALLA  $1: no aparece '$2'"; fallas=$((fallas+1)); fi
}

echo "== Base y analisis"
igual "tablas del IGN" 47 "$(sql "select count(*) from geometry_columns where f_table_schema='ign' and f_table_name<>'observaciones'")"
vacias=0
for t in $(sql "select f_table_name from geometry_columns where f_table_schema='ign' and f_table_name<>'observaciones'"); do
  [ "$(sql "select exists(select 1 from ign.\"$t\")")" = t ] || vacias=$((vacias+1))
done
igual "tablas del IGN vacias" 0 "$vacias"
igual "km de la RN11 en Chaco" 172.4 "$(sql "select round((st_length(geom::geography)/1000)::numeric,1) from analisis.r11_chaco")"
igual "puentes sobre la traza" 21 "$(sql "select count(*) from analisis.r11_puentes")"
pob() { sql "select sum(l.canthab) from ign.localidades l join analisis.r11_buffers b on st_intersects(b.geom,l.geom) where l.provincia='Chaco' and b.franja='$1'"; }
igual "habitantes de Chaco, 0-10 km" 360983 "$(pob '0-10 km')"
igual "habitantes de Chaco, 10-20 km" 26080 "$(pob '10-20 km')"

echo "== GeoServer"
wms=$(curl -sf "$GS/wms?service=WMS&version=1.1.1&request=GetCapabilities")
wfs=$(curl -sf "$GS/wfs?service=WFS&version=2.0.0&request=GetCapabilities")
for c in provincias red_vial localidades puente_red_vial_puntos curso_de_agua_hid espejo_de_agua_hid r11_chaco r11_buffers observaciones; do
  contiene "WMS publica $c" "<Name>tpi:$c</Name>" "$wms"
  contiene "WFS publica $c" "<Name>tpi:$c</Name>" "$wfs"
done
faltan_wms=0
faltan_wfs=0
for t in $(sql "select f_table_name from geometry_columns where f_table_schema='ign' and f_table_name<>'observaciones'"); do
  printf '%s' "$wms" | grep -q "<Name>tpi:$t</Name>" || faltan_wms=$((faltan_wms+1))
  printf '%s' "$wfs" | grep -q "<Name>tpi:$t</Name>" || faltan_wfs=$((faltan_wfs+1))
done
igual "capas IGN faltantes en WMS (de 47)" 0 "$faltan_wms"
igual "capas IGN faltantes en WFS (de 47)" 0 "$faltan_wfs"
echo "INFO   capas publicadas por WFS en tpi: $(printf '%s' "$wfs" | grep -o '<Name>tpi:[a-z0-9_]*</Name>' | sort -u | wc -l | tr -d ' ')"

for c in edif_educacion red_ferroviaria ejido; do
  ley=$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$GS/tpi/wms?service=WMS&version=1.1.0&request=GetLegendGraphic&format=image/png&layer=tpi:$c")
  igual "WMS GetLegendGraphic $c" "200 image/png" "$ley"
  gf=$(curl -sf "$GS/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=tpi:$c&count=1&outputFormat=application/json")
  contiene "WFS GetFeature $c devuelve feature" '"type":"Feature"' "$gf"
done

mapa=$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$GS/tpi/wms?service=WMS&version=1.1.1&request=GetMap&layers=tpi:r11_chaco&srs=EPSG:4326&bbox=-60,-28,-58,-26&width=200&height=200&format=image/png&styles=")
igual "WMS GetMap devuelve imagen" "200 image/png" "$mapa"
info=$(curl -sf "$GS/tpi/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=tpi:puente_red_vial_puntos&query_layers=tpi:puente_red_vial_puntos&srs=EPSG:4326&bbox=-59.01949,-27.43203,-58.99949,-27.41203&width=101&height=101&x=50&y=50&styles=&info_format=application/json&buffer=8")
contiene "WMS GetFeatureInfo encuentra el puente del Rio Negro" '"id":"puente_red_vial_puntos' "$info"
info3857=$(curl -sf "$GS/tpi/wms?service=WMS&version=1.3.0&request=GetFeatureInfo&layers=tpi:puente_red_vial_puntos&query_layers=tpi:puente_red_vial_puntos&crs=EPSG:3857&bbox=-6569907,-3177290,-6567907,-3175290&width=101&height=101&i=50&j=50&styles=&info_format=application/json&buffer=15")
contiene "WMS GetFeatureInfo en EPSG:3857 devuelve CRS 3857" 'EPSG::3857' "$info3857"
contiene "visor usa CRS del GeoJSON en GetFeatureInfo" 'crs\.properties' "$(cat ../app/app.js)"
contiene "visor tiene selector de capa a consultar" 'id="capa-consulta"' "$(cat ../app/index.html)"
contiene "visor filtra capasAConsultar en punto y rectangulo" 'capasAConsultar' "$(cat ../app/app.js)"
info_off=$(curl -sf "$GS/tpi/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=tpi:r11_buffers&query_layers=tpi:r11_buffers&srs=EPSG:4326&bbox=-59.01949,-27.43203,-58.99949,-27.41203&width=101&height=101&x=50&y=50&styles=&info_format=application/json&buffer=8")
contiene "WMS GetFeatureInfo funciona en capa apagada (r11_buffers)" '0-10 km' "$info_off"
rect=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:localidades --data-urlencode outputFormat=application/json \
  --data-urlencode "cql_filter=BBOX(geom,-59.1,-27.5,-58.9,-27.3,'EPSG:4326')")
contiene "WFS por rectangulo encuentra Resistencia" 'Resistencia' "$rect"
busq1=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:buscar_localidades --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=q:resistencia")
contiene "WFS buscar_localidades encuentra Resistencia" '"nombre":"Resistencia"' "$busq1"
busq2=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:buscar_localidades --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=q:saenz pena")
contiene "WFS buscar_localidades sin acento encuentra Saenz Pena" 'Sáenz Peña' "$busq2"
cerc=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:cercania --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=lon:-58.9867;lat:-27.4514;radio_m:15000")
contiene "WFS cercania (15 km) devuelve Resistencia con dist_m" '"dist_m":' "$cerc"
contiene "WFS cercania (15 km) incluye puentes cercanos" '"categoria":"Puente"' "$cerc"
sim10=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:simulador_obra --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=desde_km:0;hasta_km:172.4;radio_km:10")
contiene "Simulador tramo completo 10 km da 360983 hab Chaco" '"pob_chaco":360983' "$sim10"
contiene "Simulador tramo completo 10 km da 21 puentes" '"puentes":21' "$sim10"
sim20=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:simulador_obra --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=desde_km:0;hasta_km:172.4;radio_km:20")
contiene "Simulador tramo completo 20 km da 387063 hab Chaco" '"pob_chaco":387063' "$sim20"
sim_p=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:simulador_obra --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=desde_km:50;hasta_km:100;radio_km:10")
pob_p=$(printf '%s' "$sim_p" | grep -o '"pob_chaco":[0-9]*' | head -n1 | cut -d: -f2)
if [ -n "$pob_p" ] && [ "$pob_p" -le 360983 ]; then echo "OK     Simulador tramo parcial (50-100 km) no supera completo: $pob_p <= 360983"
else echo "FALLA  Simulador tramo parcial: obtuve '$pob_p'"; fallas=$((fallas+1)); fi
rec_lin=$(curl -sf "$GS/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=tpi:r11_linea&outputFormat=application/json")
contiene "WFS r11_linea devuelve total_km (~172.4)" '"total_km":172\.' "$rec_lin"
rec_hit=$(curl -sf "$GS/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=tpi:recorrido_hitos&outputFormat=application/json")
pue_rec=$(printf '%s' "$rec_hit" | grep -o '"tipo":"Puente"' | wc -l | tr -d ' ')
igual "WFS recorrido_hitos incluye los 21 puentes" 21 "$pue_rec"
contiene "WFS recorrido_hitos incluye Resistencia" '"nombre":"Resistencia"' "$rec_hit"

gid_res=$(sql "select gid from ign.localidades where nombre='Resistencia' and provincia='Chaco' limit 1")
est_res=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:estadisticas_localidad --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=gid:${gid_res};radio_km:10")
contiene "WFS estadisticas_localidad devuelve Resistencia con km_rutas" '"km_rutas":' "$est_res"
inf_res=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:impacto_infraestructura --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=lon:-58.9867;lat:-27.4514;r1:4000;r2:12000;r3:25000")
contiene "WFS impacto_infraestructura devuelve 3 anillos con poblacion" '"anillo":3' "$inf_res"
buf_res=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:influencia_cruzada --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=wkt:POINT(-58.9867 -27.4514);radio_m:5000")
contiene "WFS influencia_cruzada devuelve Buffer y elementos" '"categoria":"Buffer"' "$buf_res"
cru_res=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:cruce_espacial --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=origen:edif_educacion;ref:curso_de_agua_hid;dist_m:500;prov:Chaco;min_hab:0;loc:")
contiene "WFS cruce_espacial encuentra escuelas <=500m de cursos de agua en Chaco" '"capa":"Edificios de educación"' "$cru_res"
mcda_res=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:sitio_optimo --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=ruta_km:5;agua_m:500;pob_km:15;min_hab:5000;solo_r11:1")
contiene "WFS sitio_optimo (MCDA) devuelve Zona optima y candidatas" '"tipo":"Zona"' "$mcda_res"
hid_res=$(curl -sf -G "$GS/ows" --data-urlencode service=WFS --data-urlencode version=2.0.0 --data-urlencode request=GetFeature \
  --data-urlencode typeNames=tpi:exposicion_hidrica --data-urlencode outputFormat=application/json \
  --data-urlencode "viewparams=capa:edif_educacion;alto_m:300;medio_m:1000")
contiene "WFS exposicion_hidrica clasifica riesgo ALTO/MEDIO/BAJO" '"riesgo":"ALTO"' "$hid_res"

echo "== Visor"
for f in "" app.js v3.js style.css lib/ol.js; do
  igual "visor /$f" 200 "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8081/$f")"
done

echo "== Alta, edicion y borrado por WFS-T (2 filas de prueba, sin dejar basura)"
MARCA2="${MARCA}-B"
xml1="<wfs:Transaction service=\"WFS\" version=\"1.1.0\" xmlns:wfs=\"http://www.opengis.net/wfs\" xmlns:gml=\"http://www.opengis.net/gml\" xmlns:tpi=\"http://tpi\"><wfs:Insert><tpi:observaciones><tpi:nombre>$MARCA</tpi:nombre><tpi:tipo>Obra</tpi:tipo><tpi:geom><gml:Point srsName=\"EPSG:4326\"><gml:pos>-59 -27.4</gml:pos></gml:Point></tpi:geom></tpi:observaciones></wfs:Insert></wfs:Transaction>"
xml2="<wfs:Transaction service=\"WFS\" version=\"1.1.0\" xmlns:wfs=\"http://www.opengis.net/wfs\" xmlns:gml=\"http://www.opengis.net/gml\" xmlns:tpi=\"http://tpi\"><wfs:Insert><tpi:observaciones><tpi:nombre>$MARCA2</tpi:nombre><tpi:tipo>Obra</tpi:tipo><tpi:geom><gml:Point srsName=\"EPSG:4326\"><gml:pos>-59.1 -27.5</gml:pos></gml:Point></tpi:geom></tpi:observaciones></wfs:Insert></wfs:Transaction>"
resp=$(curl -s -X POST -H 'Content-Type: text/xml' --data "$xml1" "$GS/wfs")
contiene "WFS-T Insert fila 1 responde 1 insertado" 'totalInserted>1<' "$resp"
resp2=$(curl -s -X POST -H 'Content-Type: text/xml' --data "$xml2" "$GS/wfs")
contiene "WFS-T Insert fila 2 responde 1 insertado" 'totalInserted>1<' "$resp2"
gid1=$(sql "select gid from ign.observaciones where nombre='$MARCA' limit 1")
gid2=$(sql "select gid from ign.observaciones where nombre='$MARCA2' limit 1")
igual "la fila 1 quedo en PostGIS" 1 "$(sql "select count(*) from ign.observaciones where gid=$gid1")"

xml_upd="<wfs:Transaction service=\"WFS\" version=\"1.1.0\" xmlns:wfs=\"http://www.opengis.net/wfs\" xmlns:ogc=\"http://www.opengis.net/ogc\" xmlns:gml=\"http://www.opengis.net/gml\" xmlns:tpi=\"http://tpi\"><wfs:Update typeName=\"tpi:observaciones\"><wfs:Property><wfs:Name>nombre</wfs:Name><wfs:Value>${MARCA}-EDIT</wfs:Value></wfs:Property><wfs:Property><wfs:Name>geom</wfs:Name><wfs:Value><gml:Point srsName=\"EPSG:4326\"><gml:pos>-59.05 -27.45</gml:pos></gml:Point></wfs:Value></wfs:Property><ogc:Filter><ogc:FeatureId fid=\"observaciones.$gid1\"/></ogc:Filter></wfs:Update></wfs:Transaction>"
resp_upd=$(curl -s -X POST -H 'Content-Type: text/xml' --data "$xml_upd" "$GS/wfs")
contiene "WFS-T Update fila 1 responde 1 actualizado" 'totalUpdated>1<' "$resp_upd"
igual "fila 1 actualizo nombre y geom en PostGIS" "${MARCA}-EDIT|-59.05|-27.45" "$(sql "select nombre || '|' || round(st_x(geom)::numeric,2) || '|' || round(st_y(geom)::numeric,2) from ign.observaciones where gid=$gid1")"
igual "fila 2 no cambio tras Update de fila 1" "$MARCA2|-59.10|-27.50" "$(sql "select nombre || '|' || round(st_x(geom)::numeric,2) || '|' || round(st_y(geom)::numeric,2) from ign.observaciones where gid=$gid2")"

xml_del1="<wfs:Transaction service=\"WFS\" version=\"1.1.0\" xmlns:wfs=\"http://www.opengis.net/wfs\" xmlns:ogc=\"http://www.opengis.net/ogc\" xmlns:tpi=\"http://tpi\"><wfs:Delete typeName=\"tpi:observaciones\"><ogc:Filter><ogc:FeatureId fid=\"observaciones.$gid1\"/></ogc:Filter></wfs:Delete></wfs:Transaction>"
resp_del1=$(curl -s -X POST -H 'Content-Type: text/xml' --data "$xml_del1" "$GS/wfs")
contiene "WFS-T Delete fila 1 responde 1 borrado" 'totalDeleted>1<' "$resp_del1"
igual "fila 1 borrada de PostGIS" 0 "$(sql "select count(*) from ign.observaciones where gid=$gid1")"
igual "fila 2 sigue intacta tras Delete de fila 1" 1 "$(sql "select count(*) from ign.observaciones where gid=$gid2")"

xml_del2="<wfs:Transaction service=\"WFS\" version=\"1.1.0\" xmlns:wfs=\"http://www.opengis.net/wfs\" xmlns:ogc=\"http://www.opengis.net/ogc\" xmlns:tpi=\"http://tpi\"><wfs:Delete typeName=\"tpi:observaciones\"><ogc:Filter><ogc:FeatureId fid=\"observaciones.$gid2\"/></ogc:Filter></wfs:Delete></wfs:Transaction>"
resp_del2=$(curl -s -X POST -H 'Content-Type: text/xml' --data "$xml_del2" "$GS/wfs")
contiene "WFS-T Delete fila 2 limpia prueba" 'totalDeleted>1<' "$resp_del2"
igual "fila 2 borrada de PostGIS" 0 "$(sql "select count(*) from ign.observaciones where gid=$gid2")"

xml_ro="<wfs:Transaction service=\"WFS\" version=\"1.1.0\" xmlns:wfs=\"http://www.opengis.net/wfs\" xmlns:ogc=\"http://www.opengis.net/ogc\" xmlns:tpi=\"http://tpi\"><wfs:Delete typeName=\"tpi:provincias\"><ogc:Filter><ogc:FeatureId fid=\"provincias.-999999\"/></ogc:Filter></wfs:Delete></wfs:Transaction>"
resp_ro=$(curl -s -X POST -H 'Content-Type: text/xml' --data "$xml_ro" "$GS/wfs")
contiene "WFS-T anonimo bloqueado en otras capas (provincias)" 'is read-only' "$resp_ro"

echo
if [ "$fallas" -eq 0 ]; then echo "RESULTADO: TODO OK"; else echo "RESULTADO: $fallas FALLA(S)"; exit 1; fi
