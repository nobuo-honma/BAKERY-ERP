-- ============================================================
-- 製造開始・製造完了・製造キャンセル・出荷・入荷確定の原子性（トランザクション）担保 RPC
-- ============================================================

-- 1. 製造開始（BOM引き落とし + ステータスを in_progress に更新）
create or replace function public.start_production_plan(
  p_plan_id text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_plan public.production_plans%rowtype;
  v_bom record;
  v_current_qty numeric;
  v_required_qty numeric;
  v_after_qty numeric;
begin
  select *
    into v_plan
    from public.production_plans
   where id = p_plan_id
   for update;

  if not found then
    raise exception '製造計画が見つかりません。';
  end if;

  if v_plan.status <> 'planned' then
    raise exception 'この計画はすでに製造開始または完了しています。';
  end if;

  for v_bom in
    select item_id, usage_rate, basis_type
      from public.bom
     where product_id = v_plan.product_id
  loop
    v_required_qty := round((
      case
        when v_bom.basis_type = 'production_qty' then coalesce(v_plan.production_kg, 0) * coalesce(v_bom.usage_rate, 0)
        else coalesce(v_plan.planned_cs, 0) * coalesce(v_bom.usage_rate, 0)
      end
    )::numeric, 4);

    select quantity
      into v_current_qty
      from public.item_stocks
     where item_id = v_bom.item_id
     for update;

    v_current_qty := coalesce(v_current_qty, 0);
    v_after_qty := round((v_current_qty - v_required_qty)::numeric, 4);

    insert into public.item_stocks (item_id, quantity)
    values (v_bom.item_id, v_after_qty)
    on conflict (item_id) do update
      set quantity = excluded.quantity;

    insert into public.inventory_adjustments (item_id, before_qty, after_qty, reason)
    values (
      v_bom.item_id,
      v_current_qty,
      v_after_qty,
      '製造消費 (Lot: ' || coalesce(v_plan.lot_code, '') || ')'
    );
  end loop;

  update public.production_plans
     set status = 'in_progress'
   where id = p_plan_id;
end;
$$;

-- 2. 製造完了（製品在庫加算 + キープサンプル自動登録 + ステータスを completed に更新）
create or replace function public.complete_production_plan(
  p_plan_id text,
  p_actual_cs integer,
  p_actual_piece integer default 0
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_plan public.production_plans%rowtype;
  v_unit_per_cs integer;
  v_total_actual_pcs integer;
  v_keep_packs integer;
  v_add_pcs integer;
  v_existing_stock record;
  v_manage_no text;
begin
  if p_actual_cs is null or p_actual_cs < 0 or coalesce(p_actual_piece, 0) < 0 then
    raise exception '実績ケース数・端数パックには0以上の整数を指定してください。';
  end if;

  if p_actual_cs = 0 and coalesce(p_actual_piece, 0) = 0 then
    raise exception '実績数が0になっています。';
  end if;

  select *
    into v_plan
    from public.production_plans
   where id = p_plan_id
   for update;

  if not found then
    raise exception '製造計画が見つかりません。';
  end if;

  if v_plan.status = 'completed' then
    raise exception 'この計画はすでに完了済みです。';
  end if;

  select coalesce(unit_per_cs, 24)
    into v_unit_per_cs
    from public.products
   where id = v_plan.product_id;

  v_unit_per_cs := coalesce(v_unit_per_cs, 24);
  v_total_actual_pcs := (p_actual_cs * v_unit_per_cs) + (coalesce(p_actual_piece, 0) * 2);

  if v_plan.product_id like 'MA%' or v_plan.product_id like 'FD%' then
    v_keep_packs := 5;
  else
    v_keep_packs := 10;
  end if;

  v_add_pcs := v_total_actual_pcs - (v_keep_packs * 2);
  if v_add_pcs < 0 then
    raise exception '実績数(%パック)がキープサンプル必要数(%パック)を下回っています。',
      floor(v_total_actual_pcs / 2), v_keep_packs;
  end if;

  select id, total_pieces
    into v_existing_stock
    from public.product_stocks
   where lot_code = v_plan.lot_code
   for update;

  if found then
    update public.product_stocks
       set total_pieces = v_existing_stock.total_pieces + v_add_pcs
     where id = v_existing_stock.id;

    insert into public.inventory_adjustments (product_id, lot_code, before_qty, after_qty, reason)
    values (
      v_plan.product_id,
      v_plan.lot_code,
      v_existing_stock.total_pieces,
      v_existing_stock.total_pieces + v_add_pcs,
      '製造完成 (サンプル引当後)'
    );
  else
    insert into public.product_stocks (lot_code, product_id, total_pieces, expiry_date)
    values (v_plan.lot_code, v_plan.product_id, v_add_pcs, v_plan.expiry_date);

    insert into public.inventory_adjustments (product_id, lot_code, before_qty, after_qty, reason)
    values (
      v_plan.product_id,
      v_plan.lot_code,
      0,
      v_add_pcs,
      '製造完成 (新規Lot / サンプル引当後)'
    );
  end if;

  v_manage_no := 'KS-' || v_plan.lot_code || '-' || lpad((floor(random() * 1000))::int::text, 3, '0');

  insert into public.keep_samples (
    lot_code, product_id, management_no, saved_quantity, used_quantity, production_date, expiry_date
  ) values (
    v_plan.lot_code,
    v_plan.product_id,
    v_manage_no,
    v_keep_packs,
    0,
    v_plan.production_date,
    v_plan.expiry_date
  );

  update public.production_plans
     set status = 'completed',
         actual_cs = p_actual_cs,
         actual_piece = coalesce(p_actual_piece, 0)
   where id = p_plan_id;

  return v_keep_packs;
end;
$$;

-- 3. 製造計画キャンセル・削除（ステータスに応じた在庫ロールバック）
create or replace function public.cancel_production_plan(
  p_plan_id text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_plan public.production_plans%rowtype;
  v_bom record;
  v_used_qty numeric;
  v_current_qty numeric;
  v_after_qty numeric;
  v_unit_per_cs integer;
  v_actual_cs integer;
  v_actual_piece integer;
  v_cancel_pcs integer;
  v_stock record;
  v_new_pcs integer;
begin
  select *
    into v_plan
    from public.production_plans
   where id = p_plan_id
   for update;

  if not found then
    raise exception '製造計画が見つかりません。';
  end if;

  if v_plan.status = 'in_progress' then
    for v_bom in
      select item_id, usage_rate, basis_type
        from public.bom
       where product_id = v_plan.product_id
    loop
      v_used_qty := round((
        case
          when v_bom.basis_type = 'production_qty' then coalesce(v_plan.production_kg, 0) * coalesce(v_bom.usage_rate, 0)
          else coalesce(v_plan.planned_cs, 0) * coalesce(v_bom.usage_rate, 0)
        end
      )::numeric, 4);

      select quantity
        into v_current_qty
        from public.item_stocks
       where item_id = v_bom.item_id
       for update;

      v_current_qty := coalesce(v_current_qty, 0);
      v_after_qty := round((v_current_qty + v_used_qty)::numeric, 4);

      insert into public.item_stocks (item_id, quantity)
      values (v_bom.item_id, v_after_qty)
      on conflict (item_id) do update
        set quantity = excluded.quantity;

      insert into public.inventory_adjustments (item_id, before_qty, after_qty, reason)
      values (
        v_bom.item_id,
        v_current_qty,
        v_after_qty,
        '製造キャンセルによる原料戻し (Lot: ' || coalesce(v_plan.lot_code, '') || ')'
      );
    end loop;
  elsif v_plan.status = 'completed' then
    select coalesce(unit_per_cs, 24)
      into v_unit_per_cs
      from public.products
     where id = v_plan.product_id;

    v_unit_per_cs := coalesce(v_unit_per_cs, 24);
    v_actual_cs := coalesce(v_plan.actual_cs, v_plan.planned_cs, 0);
    v_actual_piece := coalesce(v_plan.actual_piece, 0);
    v_cancel_pcs := (v_actual_cs * v_unit_per_cs) + (v_actual_piece * 2);

    select id, total_pieces
      into v_stock
      from public.product_stocks
     where lot_code = v_plan.lot_code
     for update;

    if found then
      v_new_pcs := v_stock.total_pieces - v_cancel_pcs;
      if v_new_pcs <= 0 then
        delete from public.product_stocks where id = v_stock.id;
      else
        update public.product_stocks set total_pieces = v_new_pcs where id = v_stock.id;
      end if;

      insert into public.inventory_adjustments (product_id, lot_code, before_qty, after_qty, reason)
      values (
        v_plan.product_id,
        v_plan.lot_code,
        v_stock.total_pieces,
        greatest(0, v_new_pcs),
        '製造完了取り消しによる製品減算'
      );
    end if;
  end if;

  delete from public.production_plans where id = p_plan_id;
end;
$$;

-- 4. 出荷確定（製品在庫減算 + 出荷履歴登録 + 調整履歴 + 受注ステータス更新）
create or replace function public.process_shipment(
  p_ship_date_time text,
  p_customer_name text,
  p_complete_order_ids text[],
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item jsonb;
  v_stock public.product_stocks%rowtype;
  v_order_id text;
  v_qty_cs integer;
  v_qty_piece integer;
  v_ship_pcs integer;
  v_unit_per_cs integer;
  v_new_pcs integer;
  v_ship_id text;
  v_date_compact text;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception '出荷する明細がありません。';
  end if;

  v_date_compact := replace(left(p_ship_date_time, 10), '-', '');

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_order_id := v_item->>'order_id';
    v_qty_cs := coalesce((v_item->>'qty_cs')::integer, 0);
    v_qty_piece := coalesce((v_item->>'qty_piece')::integer, 0);

    if v_qty_cs < 0 or v_qty_piece < 0 or (v_qty_cs = 0 and v_qty_piece = 0) then
      raise exception '出荷数量が不正です。';
    end if;

    select *
      into v_stock
      from public.product_stocks
     where id = (v_item->>'stock_id')::uuid
     for update;

    if not found then
      raise exception '対象の製品在庫ロットが見つかりません。画面を更新して再度お試しください。';
    end if;

    select coalesce(unit_per_cs, 24)
      into v_unit_per_cs
      from public.products
     where id = v_stock.product_id;

    v_unit_per_cs := coalesce(v_unit_per_cs, 24);
    v_ship_pcs := (v_qty_cs * v_unit_per_cs) + (v_qty_piece * 2);

    if v_ship_pcs > v_stock.total_pieces then
      raise exception 'Lot[%] の出荷数(%個)が現在庫(%個)を超えています。',
        v_stock.lot_code, v_ship_pcs, v_stock.total_pieces;
    end if;

    v_new_pcs := v_stock.total_pieces - v_ship_pcs;
    if v_new_pcs <= 0 then
      delete from public.product_stocks where id = v_stock.id;
    else
      update public.product_stocks
         set total_pieces = v_new_pcs
       where id = v_stock.id;
    end if;

    v_ship_id := 'SHP-' || v_date_compact || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');

    insert into public.shipments (id, order_id, ship_date, lot_code, qty_cs, qty_piece, status)
    values (v_ship_id, v_order_id, p_ship_date_time, v_stock.lot_code, v_qty_cs, v_qty_piece, 'shipped');

    insert into public.inventory_adjustments (product_id, lot_code, before_qty, after_qty, reason)
    values (
      v_stock.product_id,
      v_stock.lot_code,
      v_stock.total_pieces,
      v_new_pcs,
      '出荷 (' || coalesce(p_customer_name, '') || '様宛)'
    );
  end loop;

  if p_complete_order_ids is not null and array_length(p_complete_order_ids, 1) > 0 then
    update public.orders
       set status = 'shipped'
     where id = any(p_complete_order_ids);
  end if;
end;
$$;

-- 5. 入荷確定（item_stocks加算 + 履歴登録 + arrivalsステータス更新）
create or replace function public.confirm_arrival(
  p_arrival_id text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_arrival public.arrivals%rowtype;
  v_current_qty numeric;
  v_after_qty numeric;
begin
  select *
    into v_arrival
    from public.arrivals
   where id = p_arrival_id
   for update;

  if not found then
    raise exception '対象の入荷予定が見つかりません。';
  end if;

  if v_arrival.status = 'arrived' then
    raise exception 'この入荷予定はすでに入荷確定済みです。';
  end if;

  select quantity
    into v_current_qty
    from public.item_stocks
   where item_id = v_arrival.item_id
   for update;

  v_current_qty := coalesce(v_current_qty, 0);
  v_after_qty := round((v_current_qty + coalesce(v_arrival.quantity, 0))::numeric, 4);

  insert into public.item_stocks (item_id, quantity)
  values (v_arrival.item_id, v_after_qty)
  on conflict (item_id) do update
    set quantity = excluded.quantity;

  insert into public.inventory_adjustments (item_id, before_qty, after_qty, reason)
  values (
    v_arrival.item_id,
    v_current_qty,
    v_after_qty,
    '入荷処理 (' || coalesce(v_arrival.expected_date::text, '') || '分)'
  );

  update public.arrivals
     set status = 'arrived'
   where id = p_arrival_id;
end;
$$;

