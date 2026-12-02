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

-- 2) Buscador de Sitio Óptimo — Análisis Multicriterio (MCDA) en la provincia del Chaco
create or replace function analisis.fn_sitio_optimo(
  p_ruta_km numeric default 5,
  p_agua_m numeric default 500,
  p_pob_km numeric default 15,
  p_min_hab integer default 5000,
  p_solo_r11 integer default 1
)
returns table(
  id text,
  tipo text,
  nombre text,
  detalle text,
  area_km2 numeric,
  pct_chaco numeric,
  candidatas integer,
  geom geometry(Geometry, 4326)
)
language plpgsql
stable
as $$
declare
  v_ruta_m numeric := greatest(500, least(25000, coalesce(p_ruta_km, 5) * 1000));
  v_agua_m numeric := greatest(100, least(5000, coalesce(p_agua_m, 500)));
  v_pob_m numeric := greatest(1000, least(40000, coalesce(p_pob_km, 15) * 1000));
  v_min_hab integer := greatest(0, least(300000, coalesce(p_min_hab, 5000)));
  v_chaco geometry;
  v_chaco_km2 numeric;
  v_buf_ruta geometry;
  v_buf_pob geometry;
  v_cand geometry;
  v_excl geometry;
  v_apto geometry;
  v_area_km2 numeric;
  v_pct numeric;
  v_cnt integer;
begin
  select st_union(p.geom) into v_chaco from ign.provincias p where p.provincia = 'Chaco';
  if v_chaco is null then return; end if;
  v_chaco_km2 := st_area(v_chaco::geography) / 1000000.0;

  -- Criterio 1: Accesibilidad vial (RN 11 o toda la red vial nacional/provincial del Chaco)
  if coalesce(p_solo_r11, 1) = 1 then
    select st_buffer(r.geom::geography, v_ruta_m, 'quad_segs=12')::geometry
    into v_buf_ruta
    from analisis.r11_chaco r
    limit 1;
  else
    select st_union(st_buffer(st_simplifypreservetopology(r.geom, 0.002)::geography, v_ruta_m, 'quad_segs=8')::geometry)
    into v_buf_ruta
    from ign.red_vial r
    where st_intersects(r.geom, v_chaco)
      and coalesce(r.administra, '') in ('Nacional', 'Provincial');
  end if;

  -- Criterio 2: Proximidad a demanda poblacional (localidades con >= min_hab)
  select st_union(st_buffer(st_pointonsurface(l.geom)::geography, v_pob_m, 'quad_segs=12')::geometry)
  into v_buf_pob
  from ign.localidades l
  where l.provincia = 'Chaco' and coalesce(l.canthab, 0) >= v_min_hab;

  if v_buf_ruta is null or v_buf_pob is null then return; end if;

  v_cand := st_makevalid(st_intersection(st_intersection(v_buf_ruta, v_buf_pob), v_chaco));
  if v_cand is null or st_isempty(v_cand) then return; end if;

  -- Criterio 3: Exclusión hídrica (cursos + espejos de agua que intersectan la zona candidata)
  with aguas as (
    select st_buffer(st_simplifypreservetopology(st_intersection(c.geom, st_expand(v_cand, 0.08)), 0.001)::geography, v_agua_m, 'quad_segs=6')::geometry g
    from ign.curso_de_agua_hid c
    where st_dwithin(c.geom, v_cand, (v_agua_m / 90000.0) + 0.01)
    union all
    select st_buffer(st_simplifypreservetopology(st_intersection(e.geom, st_expand(v_cand, 0.08)), 0.001)::geography, v_agua_m, 'quad_segs=6')::geometry g
    from ign.espejo_de_agua_hid e
    where st_dwithin(e.geom, v_cand, (v_agua_m / 90000.0) + 0.01)
  )
  select st_union(g) into v_excl from aguas where g is not null and not st_isempty(g);

  if v_excl is not null and not st_isempty(v_excl) then
    v_apto := st_makevalid(st_difference(v_cand, v_excl));
  else
    v_apto := v_cand;
  end if;

  if v_apto is null or st_isempty(v_apto) then return; end if;

  -- Extraer solo polígonos válidos
  v_apto := st_multi(st_collectionextract(v_apto, 3));
  if v_apto is null or st_isempty(v_apto) then return; end if;

  v_area_km2 := round((st_area(v_apto::geography) / 1000000.0)::numeric, 1);
  v_pct := round((v_area_km2 * 100.0 / nullif(v_chaco_km2, 0))::numeric, 2);

  select count(*)::integer into v_cnt
  from ign.localidades l
  where l.provincia = 'Chaco' and st_intersects(l.geom, v_apto);

  -- Fila principal: polígono de zona apta
  return query
  select 'zona_1'::text, 'Zona'::text, 'Zona óptima MCDA'::text,
         format('<= %s km ruta · >= %s m agua · <= %s km pob >= %s hab.', p_ruta_km, p_agua_m, p_pob_km, v_min_hab)::text,
         v_area_km2, v_pct, v_cnt, v_apto::geometry(Geometry, 4326);

  -- Filas secundarias: localidades candidatas dentro de la zona apta
  return query
  select ('cand_' || l.gid)::text,
         'Candidata'::text,
         coalesce(nullif(l.nombre, ''), 'Localidad #' || l.gid)::text,
         (coalesce(l.departamen, 'Chaco') || case when coalesce(l.canthab, 0) > 0 then ' · ' || l.canthab || ' hab.' else '' end)::text,
         v_area_km2, v_pct, v_cnt,
         st_pointonsurface(l.geom)::geometry(Geometry, 4326)
  from ign.localidades l
  where l.provincia = 'Chaco' and st_intersects(l.geom, v_apto)
  order by coalesce(l.canthab, 0) desc, l.nombre
  limit 40;
end;
$$;

-- 3) Semáforo de Exposición Hídrica (riesgo por proximidad a cursos y espejos de agua en Chaco)
create or replace function analisis.fn_exposicion_hidrica(
  p_capa text default 'edif_educacion',
  p_alto_m numeric default 300,
  p_medio_m numeric default 1000
)
returns table(
  id text,
  capa text,
  nombre text,
  detalle text,
  riesgo text,
  dist_agua_m numeric,
  cuerpo_agua text,
  geom geometry(Point, 4326)
)
language plpgsql
stable
as $$
declare
  v_alto numeric := greatest(50, least(5000, coalesce(p_alto_m, 300)));
  v_medio numeric := greatest(v_alto + 50, least(15000, coalesce(p_medio_m, 1000)));
  v_chaco geometry;
  v_sql_src text;
  v_sql text;
begin
  select st_union(p.geom) into v_chaco from ign.provincias p where p.provincia = 'Chaco';
  if v_chaco is null then return; end if;

  v_sql_src := case p_capa
    when 'localidades' then
      'select ''loc_''||gid as id, ''Localidades''::text as capa, coalesce(nullif(nombre,''''), ''Localidad #''||gid) as nombre, coalesce(departamen,''Chaco'') || case when coalesce(canthab,0)>0 then '' · ''||canthab||'' hab.'' else '''' end as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.localidades where provincia=''Chaco'''
    when 'puente_red_vial_puntos' then
      'select ''pue_''||gid as id, ''Puentes''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Puente #''||gid) as nombre, coalesce(material,'''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.puente_red_vial_puntos where st_intersects(geom, $1)'
    when 'edificio_de_salud_ips' then
      'select ''sal_''||gid as id, ''Edificios de salud''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Salud #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edificio_de_salud_ips where st_intersects(geom, $1)'
    when 'edificio_de_seguridad_ips' then
      'select ''seg_''||gid as id, ''Edificios de seguridad''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Seguridad #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edificio_de_seguridad_ips where st_intersects(geom, $1)'
    else
      'select ''edu_''||gid as id, ''Escuelas''::text as capa, coalesce(nullif(nombre,''''), nullif(tipo,''''), ''Escuela #''||gid) as nombre, coalesce(administra, tipo, '''') as detalle, st_pointonsurface(geom)::geometry(Point,4326) as geom from ign.edif_educacion where st_intersects(geom, $1)'
  end;

  v_sql := format(
    'with pts as (%s),
          calc as (
            select p.*,
                   c_cur.d_cur, c_cur.n_cur,
                   c_esp.d_esp, c_esp.n_esp
            from pts p
            left join lateral (
              select st_distance(p.geom::geography, c.geom::geography) as d_cur,
                     coalesce(nullif(c.nombre,''''), nullif(c.tipo,''''), ''Curso de agua'') as n_cur
              from ign.curso_de_agua_hid c
              order by p.geom <-> c.geom
              limit 1
            ) c_cur on true
            left join lateral (
              select st_distance(p.geom::geography, e.geom::geography) as d_esp,
                     coalesce(nullif(e.nombre,''''), nullif(e.tipo,''''), ''Espejo de agua'') as n_esp
              from ign.espejo_de_agua_hid e
              order by p.geom <-> e.geom
              limit 1
            ) c_esp on true
          ),
          final as (
            select id, capa, nombre, detalle, geom,
                   round(least(coalesce(d_cur, 999999), coalesce(d_esp, 999999))::numeric) as dist_m,
                   case when coalesce(d_esp, 999999) < coalesce(d_cur, 999999) then n_esp else n_cur end as cuerpo
            from calc
          )
     select id::text, capa::text, nombre::text, detalle::text,
            case
              when dist_m <= $2 then ''ALTO''
              when dist_m <= $3 then ''MEDIO''
              else ''BAJO''
            end::text as riesgo,
            dist_m as dist_agua_m,
            cuerpo::text as cuerpo_agua,
            geom
     from final
     order by dist_m asc
     limit 450',
    v_sql_src
  );

  return query execute v_sql using v_chaco, v_alto, v_medio;
end;
$$;
