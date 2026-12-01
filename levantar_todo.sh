#!/bin/sh
# Levanta todo el TPI desde cero: contenedores, base, capas, análisis y GeoServer.
# Requisitos: Docker (con compose), curl y sh. Los shapefiles deben estar en tpi/datos/sig_ign/SIG_IGN2011.
set -e
cd "$(dirname "$0")/docker"
[ -d ../datos/sig_ign/SIG_IGN2011 ] || { echo "Falta tpi/datos/sig_ign/SIG_IGN2011: descomprimí sig_ign.zip dentro de tpi/datos/"; exit 1; }
docker compose --profile tools up -d
echo "Esperando PostGIS..."
until docker compose exec -T postgis pg_isready -U gis -d ign >/dev/null 2>&1; do sleep 2; done
docker compose exec -T postgis psql -U gis -d ign -v ON_ERROR_STOP=1 -q -f - < ../preparar_base.sql
docker compose cp ../cargar_capas.sh qgis:/tmp/cargar_capas.sh
docker compose exec -T qgis sh /tmp/cargar_capas.sh > /dev/null
docker compose exec -T postgis psql -U gis -d ign -v ON_ERROR_STOP=1 -q -f - < ../analisis_b.sql
docker compose exec -T postgis psql -U gis -d ign -v ON_ERROR_STOP=1 -q -f - < ../vistas_v3.sql
echo "Esperando GeoServer..."
until curl -sf -u admin:geoserver http://127.0.0.1:8080/geoserver/rest/about/version.json >/dev/null; do sleep 3; done
sh ../geoserver/publicar.sh
echo "Listo. Visor: http://127.0.0.1:8081  GeoServer: http://127.0.0.1:8080/geoserver"
