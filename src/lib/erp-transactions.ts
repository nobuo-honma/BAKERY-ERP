import { supabase } from "@/lib/supabase";
import { calculateBomRequirement, displayToPcs, roundQuantity } from "@/lib/bom-calculator";

function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    Boolean(error.message && error.message.includes("Could not find the function"))
  );
}

/**
 * 製造開始トランザクション:
 * 1. PostgreSQL RPC `start_production_plan` を優先して原子的実行
 * 2. RPC未適用環境ではガード付きフォールバック実行
 */
export async function startProductionPlanTx(plan: {
  id: string;
  product_id: string;
  production_kg: number;
  planned_cs: number;
  lot_code: string;
  status: string;
}): Promise<void> {
  if (plan.status !== "planned") {
    throw new Error("この計画はすでに製造開始または完了しています。");
  }

  const { error } = await supabase.rpc("start_production_plan", {
    p_plan_id: plan.id,
  });

  if (!error) return;
  if (!isMissingRpcError(error)) {
    throw new Error(error.message);
  }

  // Fallback for environments where 20261213000000 migration is not yet applied
  const { data: currentPlan, error: planReadError } = await supabase
    .from("production_plans")
    .select("status")
    .eq("id", plan.id)
    .single();
  if (planReadError) throw new Error(planReadError.message);
  if (currentPlan?.status !== "planned") {
    throw new Error("この計画はすでに他の端末で開始されています。");
  }

  const { error: statusLockError } = await supabase
    .from("production_plans")
    .update({ status: "in_progress" })
    .eq("id", plan.id)
    .eq("status", "planned");
  if (statusLockError) throw new Error(statusLockError.message);

  const { data: boms, error: bomError } = await supabase
    .from("bom")
    .select("*")
    .eq("product_id", plan.product_id);
  if (bomError) throw new Error(bomError.message);

  for (const bom of boms ?? []) {
    const requiredQty = calculateBomRequirement(
      bom.usage_rate,
      bom.basis_type,
      plan.production_kg,
      plan.planned_cs,
    );
    const { data: stock } = await supabase
      .from("item_stocks")
      .select("quantity")
      .eq("item_id", bom.item_id)
      .maybeSingle();
    const currentQty = Number(stock?.quantity) || 0;
    const afterQty = roundQuantity(currentQty - requiredQty);

    const { error: stockErr } = await supabase
      .from("item_stocks")
      .upsert({ item_id: bom.item_id, quantity: afterQty }, { onConflict: "item_id" });
    if (stockErr) throw new Error(stockErr.message);

    const { error: adjErr } = await supabase.from("inventory_adjustments").insert({
      item_id: bom.item_id,
      before_qty: currentQty,
      after_qty: afterQty,
      reason: `製造消費 (Lot: ${plan.lot_code})`,
    });
    if (adjErr) throw new Error(adjErr.message);
  }
}

/**
 * 製造完了トランザクション
 */
export async function completeProductionPlanTx(params: {
  planId: string;
  productId: string;
  lotCode: string;
  productionDate: string;
  expiryDate: string;
  unitPerCs: number;
  actualCs: number;
  actualPiece: number;
}): Promise<number> {
  const { data, error } = await supabase.rpc("complete_production_plan", {
    p_plan_id: params.planId,
    p_actual_cs: params.actualCs,
    p_actual_piece: params.actualPiece,
  });

  if (!error) {
    return typeof data === "number" ? data : params.productId.startsWith("MA") || params.productId.startsWith("FD") ? 5 : 10;
  }
  if (!isMissingRpcError(error)) {
    throw new Error(error.message);
  }

  // Fallback
  const totalActualPcs = displayToPcs(params.actualCs, params.actualPiece, params.unitPerCs);
  const keepQuantityPacks =
    params.productId.startsWith("MA") || params.productId.startsWith("FD") ? 5 : 10;
  const addPcsToStock = totalActualPcs - keepQuantityPacks * 2;

  if (addPcsToStock < 0) {
    throw new Error(
      `実績数(${Math.floor(totalActualPcs / 2)}パック)が、キープサンプル必要数(${keepQuantityPacks}パック)を下回っています。`,
    );
  }

  const { data: lockedPlan, error: lockError } = await supabase
    .from("production_plans")
    .update({
      status: "completed",
      actual_cs: params.actualCs,
      actual_piece: params.actualPiece,
    })
    .eq("id", params.planId)
    .neq("status", "completed")
    .select("id")
    .maybeSingle();

  if (lockError) throw new Error(lockError.message);
  if (!lockedPlan) {
    throw new Error("この製造計画はすでに完了済みです。");
  }

  const { data: existingStock } = await supabase
    .from("product_stocks")
    .select("id, total_pieces")
    .eq("lot_code", params.lotCode)
    .maybeSingle();

  if (existingStock) {
    await supabase
      .from("product_stocks")
      .update({ total_pieces: existingStock.total_pieces + addPcsToStock })
      .eq("id", existingStock.id);
    await supabase.from("inventory_adjustments").insert({
      product_id: params.productId,
      lot_code: params.lotCode,
      before_qty: existingStock.total_pieces,
      after_qty: existingStock.total_pieces + addPcsToStock,
      reason: "製造完成 (サンプル引当後)",
    });
  } else {
    await supabase.from("product_stocks").insert({
      lot_code: params.lotCode,
      product_id: params.productId,
      total_pieces: addPcsToStock,
      expiry_date: params.expiryDate,
    });
    await supabase.from("inventory_adjustments").insert({
      product_id: params.productId,
      lot_code: params.lotCode,
      before_qty: 0,
      after_qty: addPcsToStock,
      reason: "製造完成 (新規Lot / サンプル引当後)",
    });
  }

  const randomManageNo = `KS-${params.lotCode}-${Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0")}`;
  const { error: ksError } = await supabase.from("keep_samples").insert({
    lot_code: params.lotCode,
    product_id: params.productId,
    management_no: randomManageNo,
    saved_quantity: keepQuantityPacks,
    used_quantity: 0,
    production_date: params.productionDate,
    expiry_date: params.expiryDate,
  });
  if (ksError) {
    console.error("キープサンプル登録エラー:", ksError);
  }

  return keepQuantityPacks;
}

/**
 * 製造計画キャンセル・削除トランザクション
 */
export async function cancelProductionPlanTx(plan: {
  id: string;
  product_id: string;
  production_kg: number;
  planned_cs: number;
  actual_cs?: number | null;
  actual_piece?: number | null;
  lot_code: string;
  status: string;
  products?: { unit_per_cs?: number };
}): Promise<void> {
  const { error } = await supabase.rpc("cancel_production_plan", {
    p_plan_id: plan.id,
  });

  if (!error) return;
  if (!isMissingRpcError(error)) {
    throw new Error(error.message);
  }

  // Fallback
  if (plan.status === "in_progress") {
    const { data: boms } = await supabase
      .from("bom")
      .select("*")
      .eq("product_id", plan.product_id);
    for (const bom of boms ?? []) {
      const usedQty = calculateBomRequirement(
        bom.usage_rate,
        bom.basis_type,
        plan.production_kg,
        plan.planned_cs,
      );
      const { data: stock } = await supabase
        .from("item_stocks")
        .select("quantity")
        .eq("item_id", bom.item_id)
        .maybeSingle();
      const currentQty = Number(stock?.quantity) || 0;
      const afterQty = roundQuantity(currentQty + usedQty);
      await supabase
        .from("item_stocks")
        .upsert({ item_id: bom.item_id, quantity: afterQty }, { onConflict: "item_id" });
      await supabase.from("inventory_adjustments").insert({
        item_id: bom.item_id,
        before_qty: currentQty,
        after_qty: afterQty,
        reason: `製造キャンセルによる原料戻し (Lot: ${plan.lot_code})`,
      });
    }
  } else if (plan.status === "completed") {
    const unitPerCs = plan.products?.unit_per_cs || 24;
    const actualCsVal = plan.actual_cs !== undefined && plan.actual_cs !== null ? plan.actual_cs : plan.planned_cs;
    const actualPieceVal = plan.actual_piece || 0;
    const cancelPcs = displayToPcs(actualCsVal, actualPieceVal, unitPerCs);

    const { data: existingStock } = await supabase
      .from("product_stocks")
      .select("id, total_pieces")
      .eq("lot_code", plan.lot_code)
      .maybeSingle();

    if (existingStock) {
      const newPcs = existingStock.total_pieces - cancelPcs;
      if (newPcs <= 0) {
        await supabase.from("product_stocks").delete().eq("id", existingStock.id);
      } else {
        await supabase.from("product_stocks").update({ total_pieces: newPcs }).eq("id", existingStock.id);
      }
      await supabase.from("inventory_adjustments").insert({
        product_id: plan.product_id,
        lot_code: plan.lot_code,
        before_qty: existingStock.total_pieces,
        after_qty: Math.max(0, newPcs),
        reason: "製造完了取り消しによる製品減算",
      });
    }
  }

  const { error: deleteErr } = await supabase.from("production_plans").delete().eq("id", plan.id);
  if (deleteErr) throw new Error(deleteErr.message);
}

export type ShipmentLineInput = {
  order_id: string;
  stock_id: string;
  lot_code: string;
  product_id: string;
  expiry_date: string;
  current_total_pieces: number;
  unit_per_cs: number;
  qty_cs: number;
  qty_piece: number;
};

/**
 * 出荷確定トランザクション
 */
export async function processShipmentTx(params: {
  shipDateTimeStr: string;
  customerName: string;
  completeOrderIds: string[];
  lines: ShipmentLineInput[];
}): Promise<void> {
  const rpcItems = params.lines.map((line) => ({
    order_id: line.order_id,
    stock_id: line.stock_id,
    qty_cs: line.qty_cs,
    qty_piece: line.qty_piece,
  }));

  const { error } = await supabase.rpc("process_shipment", {
    p_ship_date_time: params.shipDateTimeStr,
    p_customer_name: params.customerName,
    p_complete_order_ids: params.completeOrderIds,
    p_items: rpcItems,
  });

  if (!error) return;
  if (!isMissingRpcError(error)) {
    throw new Error(error.message);
  }

  // Fallback
  const shipDateCompact = params.shipDateTimeStr.slice(0, 10).replace(/-/g, "");
  const stockUpdates: Array<{ id: string; lot_code: string; product_id: string; expiry_date: string; total_pieces: number }> = [];
  const stockDeletes: string[] = [];
  const shipmentInserts: Array<{ id: string; order_id: string; ship_date: string; lot_code: string; qty_cs: number; qty_piece: number; status: string }> = [];
  const historyInserts: Array<{ product_id: string; lot_code: string; before_qty: number; after_qty: number; reason: string }> = [];

  for (const line of params.lines) {
    const shipTotalPcs = displayToPcs(line.qty_cs, line.qty_piece, line.unit_per_cs);
    if (shipTotalPcs > line.current_total_pieces) {
      throw new Error(`Lot[${line.lot_code}] の出荷数(${shipTotalPcs}個)が現在庫(${line.current_total_pieces}個)を超えています！`);
    }

    const newTotalPcs = line.current_total_pieces - shipTotalPcs;
    if (newTotalPcs <= 0) {
      stockDeletes.push(line.stock_id);
    } else {
      stockUpdates.push({
        id: line.stock_id,
        lot_code: line.lot_code,
        product_id: line.product_id,
        expiry_date: line.expiry_date,
        total_pieces: newTotalPcs,
      });
    }

    const random4 = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
    shipmentInserts.push({
      id: `SHP-${shipDateCompact}-${random4}`,
      order_id: line.order_id,
      ship_date: params.shipDateTimeStr,
      lot_code: line.lot_code,
      qty_cs: line.qty_cs,
      qty_piece: line.qty_piece,
      status: "shipped",
    });

    historyInserts.push({
      product_id: line.product_id,
      lot_code: line.lot_code,
      before_qty: line.current_total_pieces,
      after_qty: newTotalPcs,
      reason: `出荷 (${params.customerName}様宛)`,
    });
  }

  if (stockUpdates.length > 0) {
    const { error: err } = await supabase.from("product_stocks").upsert(stockUpdates, { onConflict: "id" });
    if (err) throw new Error(err.message);
  }
  if (stockDeletes.length > 0) {
    const { error: err } = await supabase.from("product_stocks").delete().in("id", stockDeletes);
    if (err) throw new Error(err.message);
  }
  if (shipmentInserts.length > 0) {
    const { error: err } = await supabase.from("shipments").insert(shipmentInserts);
    if (err) throw new Error(err.message);
  }
  if (historyInserts.length > 0) {
    const { error: err } = await supabase.from("inventory_adjustments").insert(historyInserts);
    if (err) throw new Error(err.message);
  }
  if (params.completeOrderIds.length > 0) {
    const { error: err } = await supabase
      .from("orders")
      .update({ status: "shipped" })
      .in("id", params.completeOrderIds);
    if (err) throw new Error(err.message);
  }
}

/**
 * 入荷確定トランザクション
 */
export async function confirmArrivalTx(arrival: {
  id: string;
  item_id: string;
  quantity: number;
  expected_date: string;
}): Promise<void> {
  const { error } = await supabase.rpc("confirm_arrival", {
    p_arrival_id: arrival.id,
  });

  if (!error) return;
  if (!isMissingRpcError(error)) {
    throw new Error(error.message);
  }

  // Fallback
  const { data: lockedArrival, error: lockErr } = await supabase
    .from("arrivals")
    .update({ status: "arrived" })
    .eq("id", arrival.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (lockErr) throw new Error(lockErr.message);
  if (!lockedArrival) {
    throw new Error("この入荷予定はすでに入荷確定済みです。");
  }

  const { data: stock } = await supabase
    .from("item_stocks")
    .select("quantity")
    .eq("item_id", arrival.item_id)
    .maybeSingle();
  const currentQty = Number(stock?.quantity) || 0;
  const afterQty = roundQuantity(currentQty + Number(arrival.quantity));

  const { error: stockErr } = await supabase
    .from("item_stocks")
    .upsert({ item_id: arrival.item_id, quantity: afterQty }, { onConflict: "item_id" });
  if (stockErr) throw new Error(stockErr.message);

  const { error: adjErr } = await supabase.from("inventory_adjustments").insert({
    item_id: arrival.item_id,
    before_qty: currentQty,
    after_qty: afterQty,
    reason: `入荷処理 (${arrival.expected_date}分)`,
  });
  if (adjErr) throw new Error(adjErr.message);
}

