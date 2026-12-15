-- Publicación de productos desde el panel (spec 005).
-- Tres piezas, sin tocar el catálogo existente:
--   1. Bucket público "product-images" para las imágenes de las presentaciones.
--   2. Política SOLO de INSERT en storage.objects para el administrador.
--   3. RPC public.publish_product(payload jsonb) que inserta todo el agregado
--      en una sola transacción (la transacción la da la llamada RPC: si algo
--      falla, se revierte todo).
-- La función es SECURITY INVOKER: siguen mandando las políticas RLS del claim
-- "role" de app_metadata (admin escribe, el cliente no).

-- ---------------------------------------------------------------------------
-- 1. Bucket público de imágenes del catálogo.
-- Las imágenes del catálogo son públicas: se descargan sin sesión. La escritura
-- la controla la política de abajo (solo INSERT del administrador).
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Política de escritura en storage.objects.
-- Solo INSERT: en este flujo no se sobrescribe ni se borra nada, y la descarga
-- la permite el bucket público. El claim va envuelto en una subconsulta para
-- que se evalúe una vez por sentencia (mismo patrón que la migración 003).
create policy product_images_admin_insert on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- ---------------------------------------------------------------------------
-- 3. RPC transaccional de publicación.
-- Contrato del payload (ver src/utils/productPublicationPayload.js):
--   name, description, category_name
--   varieties[]: name, description, presentations[]
--   presentations[]: description, weight, unit, price, stock, tag, aroma_name, storage_path
create or replace function public.publish_product(payload jsonb)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product_id bigint;
  v_variety_id bigint;
  v_presentation_id bigint;
  v_category_id bigint;
  v_aroma_id bigint;
  v_variety jsonb;
  v_presentation jsonb;
  v_varieties jsonb;
  v_presentations jsonb;
  v_name text;
  v_description text;
  v_category_name text;
  v_storage_path text;
begin
  -- Validación del payload: mensajes en español para el panel.
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'No se recibieron datos del producto para publicar.';
  end if;

  v_name := btrim(coalesce(payload ->> 'name', ''));
  v_description := btrim(coalesce(payload ->> 'description', ''));
  v_category_name := btrim(coalesce(payload ->> 'category_name', ''));

  if v_name = '' then
    raise exception 'El producto no tiene nombre.';
  end if;

  if v_description = '' then
    raise exception 'El producto no tiene descripción.';
  end if;

  if v_category_name = '' then
    raise exception 'El producto no tiene categoría.';
  end if;

  v_varieties := payload -> 'varieties';
  if v_varieties is null or jsonb_typeof(v_varieties) <> 'array' or jsonb_array_length(v_varieties) = 0 then
    raise exception 'El producto no tiene variedades.';
  end if;

  -- Categoría: se resuelve por nombre exacto; no se crea ninguna.
  select c.id into v_category_id
  from public.categories c
  where c.name = v_category_name;

  if v_category_id is null then
    raise exception 'La categoría "%" no existe.', v_category_name;
  end if;

  insert into public.products (name, description, category_id)
  values (v_name, v_description, v_category_id)
  returning id into v_product_id;

  for v_variety in select value from jsonb_array_elements(v_varieties)
  loop
    if btrim(coalesce(v_variety ->> 'name', '')) = '' then
      raise exception 'Una variedad del producto no tiene nombre.';
    end if;

    v_presentations := v_variety -> 'presentations';
    if v_presentations is null or jsonb_typeof(v_presentations) <> 'array' or jsonb_array_length(v_presentations) = 0 then
      raise exception 'La variedad "%" no tiene presentaciones.', v_variety ->> 'name';
    end if;

    insert into public.varieties (product_id, name, description)
    values (
      v_product_id,
      btrim(v_variety ->> 'name'),
      nullif(btrim(coalesce(v_variety ->> 'description', '')), '')
    )
    returning id into v_variety_id;

    for v_presentation in select value from jsonb_array_elements(v_presentations)
    loop
      -- Aroma opcional: se resuelve por nombre exacto; no se crea ninguno.
      v_aroma_id := null;
      if nullif(btrim(coalesce(v_presentation ->> 'aroma_name', '')), '') is not null then
        select a.id into v_aroma_id
        from public.aromas a
        where a.name = btrim(v_presentation ->> 'aroma_name');

        if v_aroma_id is null then
          raise exception 'El aroma "%" no existe.', btrim(v_presentation ->> 'aroma_name');
        end if;
      end if;

      insert into public.presentations (
        variety_id, aroma_id, description, weight, unit, price, stock, tag
      )
      values (
        v_variety_id,
        v_aroma_id,
        nullif(btrim(coalesce(v_presentation ->> 'description', '')), ''),
        (v_presentation ->> 'weight')::numeric,
        btrim(v_presentation ->> 'unit'),
        (v_presentation ->> 'price')::numeric,
        (v_presentation ->> 'stock')::integer,
        nullif(btrim(coalesce(v_presentation ->> 'tag', '')), '')
      )
      returning id into v_presentation_id;

      -- Imagen opcional: la ruta viene subida a Storage; sin ruta no hay fila.
      v_storage_path := nullif(btrim(coalesce(v_presentation ->> 'storage_path', '')), '');

      if v_storage_path is not null then
        insert into public.pictures (presentation_id, storage_path, is_main)
        values (v_presentation_id, v_storage_path, true);
      end if;
    end loop;
  end loop;

  return v_product_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Permisos de la función: solo el usuario autenticado puede ejecutarla.
-- El cliente autenticado sin claim "admin" igual choca contra las políticas RLS.
revoke all on function public.publish_product(jsonb) from public;
revoke execute on function public.publish_product(jsonb) from anon;
grant execute on function public.publish_product(jsonb) to authenticated;

-- Uso de las secuencias identity que generan los identificadores al insertar.
grant usage on sequence
  public.products_id_seq,
  public.varieties_id_seq,
  public.presentations_id_seq,
  public.pictures_id_seq
to authenticated;
