#!/bin/sh
# Publica las capas del TPI en GeoServer (WMS + WFS) vía REST. Idempotente salvo errores de "ya existe".
set -u
GS=http://127.0.0.1:8080/geoserver/rest
A="-u admin:geoserver"
J='-H Content-Type:application/json'
cd "$(dirname "$0")"

curl -s $A $J -X POST $GS/workspaces -d '{"workspace":{"name":"tpi"}}' >/dev/null

ds() { # nombre schema
  curl -s $A $J -X POST $GS/workspaces/tpi/datastores -d "{\"dataStore\":{\"name\":\"$1\",\"connectionParameters\":{\"entry\":[
   {\"@key\":\"host\",\"\$\":\"postgis\"},{\"@key\":\"port\",\"\$\":\"5432\"},{\"@key\":\"database\",\"\$\":\"ign\"},
   {\"@key\":\"user\",\"\$\":\"gis\"},{\"@key\":\"passwd\",\"\$\":\"gis\"},{\"@key\":\"dbtype\",\"\$\":\"postgis\"},
   {\"@key\":\"schema\",\"\$\":\"$2\"},{\"@key\":\"Expose primary keys\",\"\$\":\"true\"},{\"@key\":\"Loose bbox\",\"\$\":\"true\"}]}}}" >/dev/null
}
ds ign ign
ds analisis analisis

for f in styles/*.sld; do
  n=$(basename "$f" .sld)
  curl -s $A $J -X POST $GS/workspaces/tpi/styles -d "{\"style\":{\"name\":\"$n\",\"filename\":\"$n.sld\"}}" >/dev/null
  curl -s $A -H 'Content-Type: application/vnd.ogc.sld+xml' -X PUT "$GS/workspaces/tpi/styles/$n" --data-binary @"$f" -o /dev/null -w "estilo $n: %{http_code}\n"
done

pub() { # store tabla titulo estilo
  curl -s $A $J -X POST "$GS/workspaces/tpi/datastores/$1/featuretypes?recalculate=nativebbox,latlonbbox" \
    -d "{\"featureType\":{\"name\":\"$2\",\"nativeName\":\"$2\",\"title\":\"$3\",\"srs\":\"EPSG:4326\",\"enabled\":true}}" -o /dev/null -w "capa $2: %{http_code}\n"
  curl -s $A $J -X PUT "$GS/layers/tpi:$2" -d "{\"layer\":{\"defaultStyle\":{\"name\":\"tpi:$4\",\"workspace\":\"tpi\"}}}" -o /dev/null
}
pub ign provincias "Provincias" tpi_provincias
pub ign red_vial "Red vial" tpi_red_vial
pub ign localidades "Localidades" tpi_localidades
pub ign puente_red_vial_puntos "Puentes" tpi_puentes
pub ign curso_de_agua_hid "Cursos de agua" tpi_cursos_agua
pub ign espejo_de_agua_hid "Espejos de agua" tpi_espejos_agua
pub analisis r11_chaco "Ruta Nacional 11 en Chaco" tpi_r11
pub analisis r11_linea "Ruta Nacional 11 ordenada (sur-norte)" tpi_r11
pub analisis r11_buffers "Áreas de influencia (10 y 20 km)" tpi_buffers
pub ign observaciones "Observaciones (editable)" tpi_observaciones

# Resto de las 47 capas del IGN
pub ign pais_lim "País (límite nacional)" tpi_ign_poligono
pub ign ejido "Ejidos urbanos" tpi_ign_poligono
pub ign isla "Islas" tpi_ign_poligono
pub ign limite_politico_administrativo_lim "Límites político-administrativos" tpi_ign_linea
pub ign vias_secundarias "Vías secundarias" tpi_ign_linea
pub ign red_ferroviaria "Red ferroviaria" tpi_ign_linea
pub ign edificios_ferroviarios "Edificios ferroviarios" tpi_ign_edif
pub ign infraestructura_aeroportuaria_punto "Infraestructura aeroportuaria" tpi_ign_punto
pub ign estructuras_portuarias "Estructuras portuarias" tpi_ign_punto
pub ign obra_portuaria "Obras portuarias" tpi_ign_punto
pub ign salvado_de_obstaculo "Salvado de obstáculo" tpi_ign_punto
pub ign sealizaciones "Señalizaciones" tpi_ign_punto
pub ign marcas_y_seales "Marcas y señales" tpi_ign_punto
pub ign infraestructura_hidro "Infraestructura hidrográfica" tpi_ign_punto
pub ign muro_embalse "Muros de embalse" tpi_ign_linea
pub ign edificio_de_salud_ips "Edificios de salud" tpi_ign_edif
pub ign edif_educacion "Edificios de educación" tpi_ign_edif
pub ign edificio_de_seguridad_ips "Edificios de seguridad" tpi_ign_edif
pub ign edificio_publico_ips "Edificios públicos" tpi_ign_edif
pub ign edif_religiosos "Edificios religiosos" tpi_ign_edif
pub ign edif_depor_y_esparcimiento "Deporte y esparcimiento" tpi_ign_edif
pub ign edif_construcciones_turisticas "Construcciones turísticas" tpi_ign_edif
pub ign otras_edificaciones "Otras edificaciones" tpi_ign_edif
pub ign complejo_de_energia_ene "Complejos de energía" tpi_ign_punto
pub ign lneas_de_conduccin_ene "Líneas de conducción eléctrica" tpi_ign_linea
pub ign obra_de_comunicacin "Obras de comunicación" tpi_ign_punto
pub ign actividades_agropecuarias "Actividades agropecuarias" tpi_ign_punto
pub ign actividades_economicas "Actividades económicas" tpi_ign_punto
pub ign curvas_de_nivel "Curvas de nivel" tpi_ign_relieve
pub ign puntos_de_alturas_topograficas "Alturas topográficas" tpi_ign_punto
pub ign puntos_del_terreno "Puntos del terreno" tpi_ign_punto
pub ign sue_congelado "Suelo congelado" tpi_ign_poligono
pub ign sue_consolidado "Suelo consolidado" tpi_ign_poligono
pub ign sue_costero "Suelo costero" tpi_ign_poligono
pub ign sue_hidromorfologico "Suelo hidromorfológico" tpi_ign_poligono
pub ign sue_no_consolidado "Suelo no consolidado" tpi_ign_poligono
pub ign veg_arborea "Vegetación arbórea" tpi_ign_veg
pub ign veg_arbustiva "Vegetación arbustiva" tpi_ign_veg
pub ign veg_cultivos "Cultivos" tpi_ign_veg
pub ign veg_hidrofila "Vegetación hidrófila" tpi_ign_veg
pub ign veg_suelo_desnudo "Suelo desnudo" tpi_ign_veg

# Vistas SQL parametrizadas (búsqueda sin acentos y cercanía en metros reales con geography)
pub_vista() { # store nombre xml
  code=$(curl -s $A -H 'Content-Type: application/xml; charset=utf-8' -X POST "$GS/workspaces/tpi/datastores/$1/featuretypes" -d "$3" -o /dev/null -w '%{http_code}')
  if [ "$code" != "201" ]; then
    code=$(curl -s $A -H 'Content-Type: application/xml; charset=utf-8' -X PUT "$GS/workspaces/tpi/datastores/$1/featuretypes/$2" -d "$3" -o /dev/null -w '%{http_code}')
  fi
  echo "vista $2: $code"
}
pub_vista ign buscar_localidades '
<featureType>
  <name>buscar_localidades</name>
  <nativeName>buscar_localidades</nativeName>
  <title>Búsqueda de localidades</title>
  <srs>EPSG:4326</srs>
  <nativeBoundingBox><minx>-73.6</minx><maxx>-53.6</maxx><miny>-55.1</miny><maxy>-21.8</maxy><crs>EPSG:4326</crs></nativeBoundingBox>
  <latLonBoundingBox><minx>-73.6</minx><maxx>-53.6</maxx><miny>-55.1</miny><maxy>-21.8</maxy><crs>EPSG:4326</crs></latLonBoundingBox>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>buscar_localidades</name>
        <sql>select gid, nombre, provincia, departamen, canthab, geom from ign.localidades where translate(lower(nombre), U&amp;&apos;\00e1\00e9\00ed\00f3\00fa\00fc\00f1\00c1\00c9\00cd\00d3\00da\00dc\00d1&apos;, &apos;aeiouunaeiouun&apos;) like &apos;%&apos; || translate(lower(&apos;%q%&apos;), U&amp;&apos;\00e1\00e9\00ed\00f3\00fa\00fc\00f1\00c1\00c9\00cd\00d3\00da\00dc\00d1&apos;, &apos;aeiouunaeiouun&apos;) || &apos;%&apos; order by (provincia = &apos;Chaco&apos;) desc, canthab desc nulls last, nombre limit 25</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>gid</keyColumn>
        <geometry><name>geom</name><type>MultiPoint</type><srid>4326</srid></geometry>
        <parameter><name>q</name><defaultValue>Resistencia</defaultValue><regexpValidator>^[a-zA-Z0-9 áéíóúüñÁÉÍÓÚÜÑ\.\-]{1,60}$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista ign cercania '
<featureType>
  <name>cercania</name>
  <nativeName>cercania</nativeName>
  <title>Consulta de cercanía (metros reales)</title>
  <srs>EPSG:4326</srs>
  <nativeBoundingBox><minx>-73.6</minx><maxx>-53.6</maxx><miny>-55.1</miny><maxy>-21.8</maxy><crs>EPSG:4326</crs></nativeBoundingBox>
  <latLonBoundingBox><minx>-73.6</minx><maxx>-53.6</maxx><miny>-55.1</miny><maxy>-21.8</maxy><crs>EPSG:4326</crs></latLonBoundingBox>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>cercania</name>
        <sql>with pt as (select ST_SetSRID(ST_MakePoint(%lon%, %lat%), 4326)::geography g) select id, categoria, nombre, detalle, dist_m, geom from (select &apos;loc_&apos; || gid as id, &apos;Localidad&apos; as categoria, nombre, coalesce(provincia, &apos;&apos;) || case when canthab &gt; 0 then &apos; · &apos; || canthab || &apos; hab.&apos; else &apos;&apos; end as detalle, round(ST_Distance(l.geom::geography, pt.g)::numeric) as dist_m, ST_PointOnSurface(l.geom) as geom from ign.localidades l, pt where ST_DWithin(l.geom::geography, pt.g, %radio_m%) union all select &apos;pue_&apos; || gid as id, &apos;Puente&apos; as categoria, coalesce(nombre, tipo, &apos;Puente #&apos; || gid) as nombre, coalesce(material, &apos;&apos;) as detalle, round(ST_Distance(p.geom::geography, pt.g)::numeric) as dist_m, ST_PointOnSurface(p.geom) as geom from ign.puente_red_vial_puntos p, pt where ST_DWithin(p.geom::geography, pt.g, %radio_m%)) u order by dist_m asc limit 100</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Point</type><srid>4326</srid></geometry>
        <parameter><name>lon</name><defaultValue>-58.9867</defaultValue><regexpValidator>^-?[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>lat</name><defaultValue>-27.4514</defaultValue><regexpValidator>^-?[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>radio_m</name><defaultValue>15000</defaultValue><regexpValidator>^[0-9]{2,6}$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista analisis simulador_obra '
<featureType>
  <name>simulador_obra</name>
  <nativeName>simulador_obra</nativeName>
  <title>Simulador de obra RN11 (resumen y buffer)</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>simulador_obra</name>
        <sql>with t as (select st_linesubstring(l.geom, greatest(0.0, least(1.0, least(%desde_km%, %hasta_km%) / l.total_km)), greatest(0.0, least(1.0, greatest(%desde_km%, %hasta_km%) / l.total_km))) tr from analisis.r11_linea l), b as (select tr, st_buffer(tr::geography, %radio_km% * 1000, &apos;quad_segs=32&apos;)::geometry buf from t) select 1 as id, round((st_length(tr::geography)/1000)::numeric, 1) as km_tramo, round((st_area(buf::geography)/1000000)::numeric, 1) as area_km2, (select count(*) from ign.localidades l where l.provincia = &apos;Chaco&apos; and st_intersects(b.buf, l.geom)) as loc_chaco, (select coalesce(sum(l.canthab), 0) from ign.localidades l where l.provincia = &apos;Chaco&apos; and st_intersects(b.buf, l.geom)) as pob_chaco, (select count(*) from ign.localidades l where st_intersects(b.buf, l.geom)) as loc_total, (select coalesce(sum(l.canthab), 0) from ign.localidades l where st_intersects(b.buf, l.geom)) as pob_total, (select count(*) from analisis.r11_puentes p where st_dwithin(p.geom::geography, b.tr::geography, 500)) as puentes, st_multi(buf)::geometry(MultiPolygon,4326) as geom from b</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>MultiPolygon</type><srid>4326</srid></geometry>
        <parameter><name>desde_km</name><defaultValue>0</defaultValue><regexpValidator>^[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>hasta_km</name><defaultValue>172.4</defaultValue><regexpValidator>^[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>radio_km</name><defaultValue>10</defaultValue><regexpValidator>^([1-9]|[1-4][0-9]|50)$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista analisis simulador_elementos '
<featureType>
  <name>simulador_elementos</name>
  <nativeName>simulador_elementos</nativeName>
  <title>Simulador de obra RN11 (elementos afectados)</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>simulador_elementos</name>
        <sql>with l0 as (select geom, total_km from analisis.r11_linea), t as (select st_linesubstring(l0.geom, greatest(0.0, least(1.0, least(%desde_km%, %hasta_km%) / l0.total_km)), greatest(0.0, least(1.0, greatest(%desde_km%, %hasta_km%) / l0.total_km))) tr, l0.geom full_g, l0.total_km from l0), b as (select tr, full_g, total_km, st_buffer(tr::geography, %radio_km% * 1000, &apos;quad_segs=32&apos;)::geometry buf from t) select id, categoria, nombre, detalle, orden, geom from (select &apos;tramo_1&apos; as id, &apos;Tramo&apos; as categoria, &apos;Tramo RN 11&apos; as nombre, round((st_length(b.tr::geography)/1000)::numeric, 1)::text || &apos; km&apos; as detalle, 0::numeric as orden, b.tr::geometry(Geometry,4326) as geom from b union all select &apos;loc_&apos; || l.gid, &apos;Localidad&apos;, l.nombre, coalesce(l.provincia, &apos;&apos;) || case when l.canthab &gt; 0 then &apos; - &apos; || l.canthab || &apos; hab.&apos; else &apos; - sin dato hab.&apos; end, (case when l.provincia = &apos;Chaco&apos; then 0 else 100000000 end) - coalesce(l.canthab, 0), st_pointonsurface(l.geom)::geometry(Geometry,4326) from ign.localidades l, b where st_intersects(b.buf, l.geom) union all select &apos;pue_&apos; || p.gid, &apos;Puente&apos;, coalesce(p.curso_agua, &apos;Arroyo s/n&apos;) || &apos; (&apos; || coalesce(p.localidad_cercana, &apos;&apos;) || &apos;)&apos;, &apos;km &apos; || round((st_linelocatepoint(b.full_g, p.geom) * b.total_km)::numeric, 1)::text || &apos; - &apos; || coalesce(p.material, &apos;&apos;), round((st_linelocatepoint(b.full_g, p.geom) * b.total_km)::numeric, 1), p.geom::geometry(Geometry,4326) from analisis.r11_puentes p, b where st_dwithin(p.geom::geography, b.tr::geography, 500)) u order by categoria, orden</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Geometry</type><srid>4326</srid></geometry>
        <parameter><name>desde_km</name><defaultValue>0</defaultValue><regexpValidator>^[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>hasta_km</name><defaultValue>172.4</defaultValue><regexpValidator>^[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>radio_km</name><defaultValue>10</defaultValue><regexpValidator>^([1-9]|[1-4][0-9]|50)$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista analisis recorrido_hitos '
<featureType>
  <name>recorrido_hitos</name>
  <nativeName>recorrido_hitos</nativeName>
  <title>Hitos del recorrido RN 11 (puentes y localidades)</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>recorrido_hitos</name>
        <sql>with l0 as (select geom, total_km from analisis.r11_linea) select id, tipo, nombre, detalle, km, geom from (select &apos;pue_&apos; || p.gid as id, &apos;Puente&apos; as tipo, coalesce(p.curso_agua, &apos;Arroyo s/n&apos;) || &apos; (&apos; || coalesce(p.localidad_cercana, &apos;&apos;) || &apos;)&apos; as nombre, coalesce(p.material, &apos;&apos;) as detalle, round((st_linelocatepoint(l0.geom, p.geom) * l0.total_km)::numeric, 1) as km, p.geom::geometry(Point,4326) as geom from analisis.r11_puentes p, l0 union all select &apos;loc_&apos; || loc.gid as id, &apos;Localidad&apos; as tipo, loc.nombre, case when loc.canthab &gt; 0 then loc.canthab || &apos; hab.&apos; else &apos;Chaco&apos; end as detalle, round((st_linelocatepoint(l0.geom, st_pointonsurface(loc.geom)) * l0.total_km)::numeric, 1) as km, st_pointonsurface(loc.geom)::geometry(Point,4326) as geom from ign.localidades loc, l0 where loc.provincia = &apos;Chaco&apos; and st_dwithin(loc.geom::geography, l0.geom::geography, 10000)) u order by km asc, tipo desc</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Point</type><srid>4326</srid></geometry>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

# Vistas SQL v3: dashboard por localidad, impacto de infraestructura, influencia cruzada y cruce espacial IA
pub_vista ign estadisticas_localidad '
<featureType>
  <name>estadisticas_localidad</name>
  <nativeName>estadisticas_localidad</nativeName>
  <title>Estadísticas instantáneas por localidad</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>estadisticas_localidad</name>
        <sql>with loc as (select gid, nombre, provincia, departamen, coalesce(canthab,0) as canthab, st_pointonsurface(geom) pt from ign.localidades where gid = %gid%), z as (select loc.*, st_buffer(loc.pt::geography, %radio_km% * 1000, &apos;quad_segs=24&apos;)::geometry g from loc), a as (select z.*, st_area(z.g::geography) area_m2 from z) select a.gid, a.nombre, coalesce(a.provincia,&apos;&apos;) as provincia, coalesce(a.departamen,&apos;&apos;) as departamen, a.canthab, round((a.area_m2/1000000)::numeric, 1) as area_km2, round((coalesce((select sum(st_length(st_intersection(r.geom, a.g)::geography)) from ign.red_vial r where st_intersects(r.geom, a.g)),0)/1000)::numeric, 1) as km_rutas, round((coalesce((select sum(st_length(st_intersection(c.geom, a.g)::geography)) from ign.curso_de_agua_hid c where st_intersects(c.geom, a.g)),0)/1000)::numeric, 1) as km_agua, (select count(*) from ign.edif_educacion e where st_intersects(e.geom, a.g)) as escuelas, (select count(*) from ign.edificio_de_salud_ips s where st_intersects(s.geom, a.g)) as salud, (select count(*) from ign.edificio_de_seguridad_ips g where st_intersects(g.geom, a.g)) as seguridad, (select count(*) from ign.edificio_publico_ips p where st_intersects(p.geom, a.g)) as publicos, (select count(*) from ign.puente_red_vial_puntos b where st_intersects(b.geom, a.g)) as puentes, round((least(100, coalesce((select sum(st_area(st_intersection(e.geom, a.g)::geography)) from ign.espejo_de_agua_hid e where st_intersects(e.geom, a.g)),0) * 100.0 / nullif(a.area_m2,0)))::numeric, 1) as pct_agua, round((least(100, coalesce((select sum(st_area(st_intersection(v.geom, a.g)::geography)) from ign.veg_cultivos v where st_intersects(v.geom, a.g)),0) * 100.0 / nullif(a.area_m2,0)))::numeric, 1) as pct_cultivos, round((least(100, coalesce((select sum(st_area(st_intersection(v.geom, a.g)::geography)) from ign.veg_arborea v where st_intersects(v.geom, a.g)),0) * 100.0 / nullif(a.area_m2,0)))::numeric, 1) as pct_bosque, st_multi(a.g)::geometry(MultiPolygon,4326) as geom from a</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>gid</keyColumn>
        <geometry><name>geom</name><type>MultiPolygon</type><srid>4326</srid></geometry>
        <parameter><name>gid</name><defaultValue>1</defaultValue><regexpValidator>^[0-9]{1,9}$</regexpValidator></parameter>
        <parameter><name>radio_km</name><defaultValue>10</defaultValue><regexpValidator>^([1-9]|[1-4][0-9]|50)$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista ign impacto_infraestructura '
<featureType>
  <name>impacto_infraestructura</name>
  <nativeName>impacto_infraestructura</nativeName>
  <title>Simulador de impacto de nueva infraestructura</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>impacto_infraestructura</name>
        <sql>with pt as (select st_setsrid(st_makepoint(%lon%, %lat%), 4326) g), b as (select pt.g, st_buffer(pt.g::geography, %r1%, &apos;quad_segs=24&apos;)::geometry g1, st_buffer(pt.g::geography, %r2%, &apos;quad_segs=24&apos;)::geometry g2, st_buffer(pt.g::geography, %r3%, &apos;quad_segs=24&apos;)::geometry g3 from pt), dists as (select round((coalesce((select min(st_distance(s.geom::geography, pt.g::geography)) from ign.edificio_de_salud_ips s),0)/1000)::numeric, 1) as salud_dist_km, round((coalesce((select min(st_distance(e.geom::geography, pt.g::geography)) from ign.edif_educacion e),0)/1000)::numeric, 1) as escuela_dist_km from pt), anillos as (select 1 as anillo, %r1%::integer as radio_m, b.g1 as buf, b.g1 as ring from b union all select 2, %r2%::integer, b.g2, st_difference(b.g2, b.g1) from b union all select 3, %r3%::integer, b.g3, st_difference(b.g3, b.g2) from b) select an.anillo, an.radio_m, round((st_area(an.buf::geography)/1000000)::numeric, 1) as area_km2, (select count(*) from ign.localidades l where st_intersects(an.buf, l.geom)) as localidades, (select coalesce(sum(l.canthab),0) from ign.localidades l where st_intersects(an.buf, l.geom)) as poblacion, (select count(*) from ign.edif_educacion e where st_intersects(an.buf, e.geom)) as escuelas, (select count(*) from ign.puente_red_vial_puntos p where st_intersects(an.buf, p.geom)) as puentes, d.salud_dist_km, d.escuela_dist_km, st_multi(an.ring)::geometry(MultiPolygon,4326) as geom from anillos an, dists d order by an.anillo</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>anillo</keyColumn>
        <geometry><name>geom</name><type>MultiPolygon</type><srid>4326</srid></geometry>
        <parameter><name>lon</name><defaultValue>-58.9867</defaultValue><regexpValidator>^-?[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>lat</name><defaultValue>-27.4514</defaultValue><regexpValidator>^-?[0-9]+(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>r1</name><defaultValue>4000</defaultValue><regexpValidator>^[0-9]{2,6}$</regexpValidator></parameter>
        <parameter><name>r2</name><defaultValue>12000</defaultValue><regexpValidator>^[0-9]{2,6}$</regexpValidator></parameter>
        <parameter><name>r3</name><defaultValue>25000</defaultValue><regexpValidator>^[0-9]{2,6}$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista ign influencia_cruzada '
<featureType>
  <name>influencia_cruzada</name>
  <nativeName>influencia_cruzada</nativeName>
  <title>Selección espacial cruzada por buffer dinámico</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>influencia_cruzada</name>
        <sql>with src as (select st_geomfromtext(&apos;%wkt%&apos;, 4326) g), buf as (select src.g, st_buffer(src.g::geography, %radio_m%, &apos;quad_segs=20&apos;)::geometry b from src) select id, categoria, nombre, detalle, dist_m, geom from (select &apos;buf_0&apos; as id, &apos;Buffer&apos; as categoria, U&amp;&apos;\00c1rea de influencia&apos; as nombre, round((st_area(buf.b::geography)/1000000)::numeric, 2)::text || U&amp;&apos; km\00b2&apos; as detalle, 0::numeric as dist_m, buf.b::geometry(Geometry,4326) as geom from buf union all select &apos;loc_&apos;||l.gid, &apos;Localidad&apos;, coalesce(nullif(l.nombre,&apos;&apos;),&apos;Localidad #&apos;||l.gid), coalesce(l.provincia,&apos;&apos;) || case when l.canthab &gt; 0 then &apos; - &apos;||l.canthab||&apos; hab.&apos; else &apos;&apos; end, round(st_distance(l.geom::geography, buf.g::geography)::numeric), st_pointonsurface(l.geom)::geometry(Geometry,4326) from ign.localidades l, buf where st_intersects(l.geom, buf.b) union all select &apos;edu_&apos;||e.gid, U&amp;&apos;Educaci\00f3n&apos;, coalesce(nullif(e.nombre,&apos;&apos;), nullif(e.tipo,&apos;&apos;), &apos;Escuela #&apos;||e.gid), coalesce(e.administra, e.tipo, &apos;&apos;), round(st_distance(e.geom::geography, buf.g::geography)::numeric), st_pointonsurface(e.geom)::geometry(Geometry,4326) from ign.edif_educacion e, buf where st_intersects(e.geom, buf.b) union all select &apos;sal_&apos;||s.gid, &apos;Salud&apos;, coalesce(nullif(s.nombre,&apos;&apos;), nullif(s.tipo,&apos;&apos;), &apos;Salud #&apos;||s.gid), coalesce(s.administra, s.tipo, &apos;&apos;), round(st_distance(s.geom::geography, buf.g::geography)::numeric), st_pointonsurface(s.geom)::geometry(Geometry,4326) from ign.edificio_de_salud_ips s, buf where st_intersects(s.geom, buf.b) union all select &apos;seg_&apos;||g.gid, &apos;Seguridad&apos;, coalesce(nullif(g.nombre,&apos;&apos;), nullif(g.tipo,&apos;&apos;), &apos;Seguridad #&apos;||g.gid), coalesce(g.administra, g.tipo, &apos;&apos;), round(st_distance(g.geom::geography, buf.g::geography)::numeric), st_pointonsurface(g.geom)::geometry(Geometry,4326) from ign.edificio_de_seguridad_ips g, buf where st_intersects(g.geom, buf.b) union all select &apos;pub_&apos;||p.gid, U&amp;&apos;Edificio p\00fablico&apos;, coalesce(nullif(p.nombre,&apos;&apos;), nullif(p.tipo,&apos;&apos;), U&amp;&apos;Edificio p\00fablico #&apos;||p.gid), coalesce(p.administra, p.tipo, &apos;&apos;), round(st_distance(p.geom::geography, buf.g::geography)::numeric), st_pointonsurface(p.geom)::geometry(Geometry,4326) from ign.edificio_publico_ips p, buf where st_intersects(p.geom, buf.b) union all select &apos;pue_&apos;||b.gid, &apos;Puente&apos;, coalesce(nullif(b.nombre,&apos;&apos;), nullif(b.tipo,&apos;&apos;), &apos;Puente #&apos;||b.gid), coalesce(b.material, &apos;&apos;), round(st_distance(b.geom::geography, buf.g::geography)::numeric), st_pointonsurface(b.geom)::geometry(Geometry,4326) from ign.puente_red_vial_puntos b, buf where st_intersects(b.geom, buf.b) union all select &apos;agu_&apos;||c.gid, &apos;Curso de agua&apos;, coalesce(nullif(c.nombre,&apos;&apos;), nullif(c.tipo,&apos;&apos;), &apos;Curso #&apos;||c.gid), coalesce(c.tipo, &apos;&apos;), round(st_distance(c.geom::geography, buf.g::geography)::numeric), st_intersection(c.geom, buf.b)::geometry(Geometry,4326) from ign.curso_de_agua_hid c, buf where st_intersects(c.geom, buf.b)) u order by (categoria = &apos;Buffer&apos;) desc, categoria, dist_m asc limit 160</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Geometry</type><srid>4326</srid></geometry>
        <parameter><name>wkt</name><defaultValue>POINT(-58.9867 -27.4514)</defaultValue><regexpValidator>^(POINT|LINESTRING)\([-0-9\. ,]+\)$</regexpValidator></parameter>
        <parameter><name>radio_m</name><defaultValue>5000</defaultValue><regexpValidator>^[0-9]{2,6}$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista analisis cruce_espacial '
<featureType>
  <name>cruce_espacial</name>
  <nativeName>cruce_espacial</nativeName>
  <title>Cruce espacial genérico (Chat IA / Text-to-Spatial)</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>cruce_espacial</name>
        <sql>select id, capa, nombre, detalle, dist_m, geom from analisis.fn_cruce_espacial(&apos;%origen%&apos;, &apos;%ref%&apos;, %dist_m%, &apos;%prov%&apos;, %min_hab%, &apos;%loc%&apos;)</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Point</type><srid>4326</srid></geometry>
        <parameter><name>origen</name><defaultValue>edif_educacion</defaultValue><regexpValidator>^[a-z_]{3,40}$</regexpValidator></parameter>
        <parameter><name>ref</name><defaultValue>curso_de_agua_hid</defaultValue><regexpValidator>^[a-z0-9_]{0,40}$</regexpValidator></parameter>
        <parameter><name>dist_m</name><defaultValue>1000</defaultValue><regexpValidator>^[0-9]{1,6}$</regexpValidator></parameter>
        <parameter><name>prov</name><defaultValue>Chaco</defaultValue><regexpValidator>^[a-zA-Z0-9 áéíóúüñÁÉÍÓÚÜÑ]{0,40}$</regexpValidator></parameter>
        <parameter><name>min_hab</name><defaultValue>0</defaultValue><regexpValidator>^[0-9]{1,8}$</regexpValidator></parameter>
        <parameter><name>loc</name><defaultValue></defaultValue><regexpValidator>^[a-zA-Z0-9 áéíóúüñÁÉÍÓÚÜÑ\.\-]{0,50}$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista analisis sitio_optimo '
<featureType>
  <name>sitio_optimo</name>
  <nativeName>sitio_optimo</nativeName>
  <title>Buscador de sitio óptimo (Análisis Multicriterio MCDA)</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>sitio_optimo</name>
        <sql>select id, tipo, nombre, detalle, area_km2, pct_chaco, candidatas, geom from analisis.fn_sitio_optimo(%ruta_km%, %agua_m%, %pob_km%, %min_hab%, %solo_r11%)</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Geometry</type><srid>4326</srid></geometry>
        <parameter><name>ruta_km</name><defaultValue>5</defaultValue><regexpValidator>^[0-9]{1,2}(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>agua_m</name><defaultValue>500</defaultValue><regexpValidator>^[0-9]{2,5}$</regexpValidator></parameter>
        <parameter><name>pob_km</name><defaultValue>15</defaultValue><regexpValidator>^[0-9]{1,2}(\.[0-9]+)?$</regexpValidator></parameter>
        <parameter><name>min_hab</name><defaultValue>5000</defaultValue><regexpValidator>^[0-9]{1,6}$</regexpValidator></parameter>
        <parameter><name>solo_r11</name><defaultValue>1</defaultValue><regexpValidator>^[01]$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

pub_vista analisis exposicion_hidrica '
<featureType>
  <name>exposicion_hidrica</name>
  <nativeName>exposicion_hidrica</nativeName>
  <title>Semáforo de exposición hídrica (riesgo por proximidad)</title>
  <srs>EPSG:4326</srs>
  <enabled>true</enabled>
  <metadata>
    <entry key="JDBC_VIRTUAL_TABLE">
      <virtualTable>
        <name>exposicion_hidrica</name>
        <sql>select id, capa, nombre, detalle, riesgo, dist_agua_m, cuerpo_agua, geom from analisis.fn_exposicion_hidrica(&apos;%capa%&apos;, %alto_m%, %medio_m%)</sql>
        <escapeSql>false</escapeSql>
        <keyColumn>id</keyColumn>
        <geometry><name>geom</name><type>Point</type><srid>4326</srid></geometry>
        <parameter><name>capa</name><defaultValue>edif_educacion</defaultValue><regexpValidator>^[a-z_]{3,40}$</regexpValidator></parameter>
        <parameter><name>alto_m</name><defaultValue>300</defaultValue><regexpValidator>^[0-9]{2,5}$</regexpValidator></parameter>
        <parameter><name>medio_m</name><defaultValue>1000</defaultValue><regexpValidator>^[0-9]{2,5}$</regexpValidator></parameter>
      </virtualTable>
    </entry>
  </metadata>
</featureType>'

# WFS transaccional (insertar features desde la app web)
curl -s $A $J -X PUT $GS/services/wfs/workspaces/tpi/settings -d '{"wfs":{"serviceLevel":"TRANSACTIONAL","enabled":true}}' -o /dev/null -w "wfs-t: %{http_code}\n"

# escritura anónima solo sobre la capa editable (entorno local de práctica)
curl -s $A $J -X POST $GS/security/acl/layers -d '{"tpi.observaciones.w":"*"}' -o /dev/null -w "acl observaciones: %{http_code}\n" || true
