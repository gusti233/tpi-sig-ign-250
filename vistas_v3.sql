-- Funciones SQL de análisis espacial avanzado para la rama v3-ia-analisis
-- Se ejecutan en PostGIS y se exponen en GeoServer como vistas SQL parametrizadas (WFS).

create schema if not exists analisis;

-- 1) Cruce espacial genérico (para Chat IA / Text-to-Spatial y consultas cruzadas)
create or replace function analisis.fn_cruce_espacial(
  p_origen text,
  p_ref text,
  p_dist_m numeric,
  p_prov text default '',
  p_min_hab integer default 0,
  p_loc text default ''
)
returns table(
  id text,
  capa text,
  nombre text,
  detalle text,
  dist_m numeric,
  geom geometry(Point, 4326)
)
language plpgsql
stable
as $$
declare
  v_dist numeric := greatest(50, least(100000, coalesce(p_dist_m, 1000)));
  v_deg numeric := (v_dist / 90000.0) + 0.02;
  v_prov text := trim(coalesce(p_prov, ''));
  v_loc text := trim(coalesce(p_loc, ''));
  v_minhab integer := greatest(0, coalesce(p_min_hab, 0));
  v_zona geometry;
  v_sql_orig text;
  v_sql_ref text;
  v_sql text;
begin
  -- Zona opcional por localidad (entorno de 25 km) o provincia
  if v_loc <> '' then
    select st_buffer(st_pointonsurface(l.geom)::geography, 25000)::geometry
    into v_zona
    from ign.localidades l
    where translate(lower(l.nombre), U&'\00e1\00e9\00ed\00f3\00fa\00fc\00f1\00c1\00c9\00cd\00d3\00da\00dc\00d1', 'aeiouunaeiouun')
          like '%' || translate(lower(v_loc), U&'\00e1\00e9\00ed\00f3\00fa\00fc\00f1\00c1\00c9\00cd\00d3\00da\00dc\00d1', 'aeiouunaeiouun') || '%'
    order by (l.provincia = 'Chaco') desc, l.canthab desc nulls last
    limit 1;
  elsif v_prov <> '' then
    select st_union(p.geom) into v_zona
    from ign.provincias p
    where translate(lower(p.provincia), U&'\00e1\00e9\00ed\00f3\00fa\00fc\00f1\00c1\00c9\00cd\00d3\00da\00dc\00d1', 'aeiouunaeiouun')
          like '%' || translate(lower(v_prov), U&'\00e1\00e9\00ed\00f3\00fa\00fc\00f1\00c1\00c9\00cd\00d3\00da\00dc\00d1', 'aeiouunaeiouun') || '%';
  end if;

  -- Whitelist estricta para capa origen
  v_sql_orig := case p_origen
    when 'edif_educacion' then
      'select ''edu_''||gid as id, ''Edificios de educación''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Escuela #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edif_educacion'
    when 'edificio_de_salud_ips' then
      'select ''sal_''||gid as id, ''Edificios de salud''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Centro de salud #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edificio_de_salud_ips'
    when 'edificio_de_seguridad_ips' then
      'select ''seg_''||gid as id, ''Edificios de seguridad''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Seguridad #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edificio_de_seguridad_ips'
    when 'edificio_publico_ips' then
      'select ''pub_''||gid as id, ''Edificios públicos''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Edificio público #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edificio_publico_ips'
    when 'puente_red_vial_puntos' then
      'select ''pue_''||gid as id, ''Puentes''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Puente #''||gid) as nombre, coalesce(material, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.puente_red_vial_puntos'
    when 'edif_religiosos' then
      'select ''rel_''||gid as id, ''Edificios religiosos''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Edificio religioso #''||gid) as nombre, coalesce(tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edif_religiosos'
    when 'edif_depor_y_esparcimiento' then
      'select ''dep_''||gid as id, ''Deporte y esparcimiento''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Espacio deportivo #''||gid) as nombre, coalesce(tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edif_depor_y_esparcimiento'
    when 'edif_construcciones_turisticas' then
      'select ''tur_''||gid as id, ''Construcciones turísticas''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Sitio turístico #''||gid) as nombre, coalesce(tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edif_construcciones_turisticas'
    when 'infraestructura_aeroportuaria_punto' then
      'select ''aer_''||gid as id, ''Infraestructura aeroportuaria''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Aeródromo #''||gid) as nombre, coalesce(tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.infraestructura_aeroportuaria_punto'
    when 'observaciones' then
      'select ''obs_''||gid as id, ''Observaciones''::text as capa, coalesce(nullif(nombre,''''), ''Observación #''||gid) as nombre, coalesce(tipo, '''') || case when descripcion is not null and descripcion<>'''' then '' · ''||descripcion else '''' end as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.observaciones'
    else
      format(
        'select ''loc_''||gid as id, ''Localidades''::text as capa, coalesce(nullif(nombre,''''), ''Localidad #''||gid) as nombre, coalesce(provincia, '''') || case when canthab > 0 then '' · ''||canthab||'' hab.'' else '''' end as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.localidades where coalesce(canthab,0) >= %s',
        v_minhab
      )
  end;

  -- Sin capa de referencia: solo filtro por zona/atributos
  if coalesce(p_ref, '') in ('', 'none') then
    if v_zona is not null then
      v_sql := format('with orig as (%s) select o.id::text, o.capa::text, o.nombre::text, o.detalle::text, 0::numeric as dist_m, o.geom from orig o where st_intersects(o.geom, $1) limit 120', v_sql_orig);
      return query execute v_sql using v_zona;
    else
      v_sql := format('with orig as (%s) select o.id::text, o.capa::text, o.nombre::text, o.detalle::text, 0::numeric as dist_m, o.geom from orig o limit 120', v_sql_orig);
      return query execute v_sql;
    end if;
    return;
  end if;

  -- Whitelist estricta para capa de referencia
  v_sql_ref := case p_ref
    when 'curso_de_agua_hid' then 'select geom from ign.curso_de_agua_hid'
    when 'espejo_de_agua_hid' then 'select geom from ign.espejo_de_agua_hid'
    when 'red_vial' then 'select geom from ign.red_vial'
    when 'red_ferroviaria' then 'select geom from ign.red_ferroviaria'
    when 'r11_chaco' then 'select geom from analisis.r11_chaco'
    when 'localidades' then 'select geom from ign.localidades'
    when 'puente_red_vial_puntos' then 'select geom from ign.puente_red_vial_puntos'
    when 'edificio_de_salud_ips' then 'select geom from ign.edificio_de_salud_ips'
    when 'edif_educacion' then 'select geom from ign.edif_educacion'
    when 'veg_cultivos' then 'select geom from ign.veg_cultivos'
    when 'veg_arborea' then 'select geom from ign.veg_arborea'
    else 'select geom from ign.curso_de_agua_hid'
  end;

  if v_zona is not null then
    v_sql := format(
      'with orig as (select * from (%s) s where st_intersects(s.geom, $1)),
            ref as (select geom from (%s) r where st_dwithin(r.geom, $1, $2))
       select o.id::text, o.capa::text, o.nombre::text, o.detalle::text,
              round(min(st_distance(o.geom::geography, r.geom::geography))::numeric) as dist_m,
              o.geom
       from orig o
       join ref r on st_dwithin(o.geom, r.geom, $2) and st_dwithin(o.geom::geography, r.geom::geography, $3)
       group by o.id, o.capa, o.nombre, o.detalle, o.geom
       order by dist_m asc
       limit 120',
      v_sql_orig, v_sql_ref
    );
    return query execute v_sql using v_zona, v_deg, v_dist;
  else
    v_sql := format(
      'with orig as (%s),
            ref as (%s)
       select o.id::text, o.capa::text, o.nombre::text, o.detalle::text,
              round(min(st_distance(o.geom::geography, r.geom::geography))::numeric) as dist_m,
              o.geom
       from orig o
       join ref r on st_dwithin(o.geom, r.geom, $1) and st_dwithin(o.geom::geography, r.geom::geography, $2)
       group by o.id, o.capa, o.nombre, o.detalle, o.geom
       order by dist_m asc
       limit 120',
      v_sql_orig, v_sql_ref
    );
    return query execute v_sql using v_deg, v_dist;
  end if;
end;
$$;
