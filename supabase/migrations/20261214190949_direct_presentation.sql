-- Alta de producto con presentación directa (spec 006).
-- Una variedad por defecto sin nombre ni descripción: el frontend envía name y description nulos
-- y la base los persiste como nombre vacío y descripción nula.
-- No se edita ninguna migración anterior; esta migración solo:
--   1. elimina el constraint que exigía nombre no vacío en public.varieties;
--   2. reemplaza public.publish_product para aceptar y normalizar el nombre vacío.
-- No se crean índices ni permisos nuevos: el índice único existente
-- varieties_product_name_unique (product_id, lower(btrim(name))) ya impide dos variedades con
-- nombre '' en el mismo producto (name es NOT NULL), y "create or replace function" conserva
-- los permisos de la función.

-- ---------------------------------------------------------------------------
-- 1. Nombre vacío permitido en public.varieties.
-- El nombre vacío pasa a representar la variedad por defecto del producto.
alter table public.varieties drop constraint varieties_name_not_blank;

-- ---------------------------------------------------------------------------
-- 2. RPC transaccional de publicación: acepta la variedad por defecto sin nombre.
-- Contrato del payload (ver src/utils/productPublicationPayload.js):
--   name, description, category_name
--   varieties[]: name, description, presentations[]
--   presentations[]: description, weight, unit, price, stock, tag, aroma_name, storage_path
-- Cambios respecto de la versión anterior, y solo estos:
--   - se quita el rechazo de la variedad sin nombre;
--   - el nombre se persiste como btrim(coalesce(..., '')) para que un null quede como '';
--   - el error de variedad sin presentaciones usa "(sin nombre)" cuando no hay nombre.
-- El resto del cuerpo, la seguridad (SECURITY INVOKER, search_path vacío) y el contrato
-- quedan igual. No se agregan grant/revoke ni alter function: create or replace conserva
-- los permisos existentes.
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
    v_presentations := v_variety -> 'presentations';
    if v_presentations is null or jsonb_typeof(v_presentations) <> 'array' or jsonb_array_length(v_presentations) = 0 then
      raise exception 'La variedad "%" no tiene presentaciones.', coalesce(nullif(btrim(coalesce(v_variety ->> 'name', '')), ''), '(sin nombre)');
    end if;

    insert into public.varieties (product_id, name, description)
    values (
      v_product_id,
      btrim(coalesce(v_variety ->> 'name', '')),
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
