import { addDaysYMD, getTodayString, normalizeDateStr } from "@/lib/date-utils";

/**
 * 浮動小数点演算の丸め誤差を抑えるため、小数第4位で丸める。
 */
export function roundQuantity(value: number, decimals: number = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function nonNegativeNumber(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

/**
 * 個数を「ケース(c/s) + パック(p)」へ変換する（1パック = 2個）。
 */
export function pcsToDisplay(totalPcs: number, unitPerCs: number): { cs: number; p: number } {
  const safeUnit = unitPerCs > 0 ? unitPerCs : 24;
  const safePcs = Math.max(0, Math.floor(Number.isFinite(totalPcs) ? totalPcs : 0));
  const cs = Math.floor(safePcs / safeUnit);
  const remainder = safePcs % safeUnit;
  const p = Math.floor(remainder / 2);
  return { cs, p };
}

/**
 * 「ケース(c/s) + パック(p)」を総個数へ変換する（1パック = 2個）。
 */
export function displayToPcs(cs: number, p: number, unitPerCs: number): number {
  const safeUnit = unitPerCs > 0 ? unitPerCs : 24;
  const safeCs = nonNegativeNumber(cs);
  const safeP = nonNegativeNumber(p);
  return Math.round(safeCs * safeUnit + safeP * 2);
}

export function formatCsAndP(cs: number, p: number): string {
  return [cs > 0 ? `${cs} c/s` : "", p > 0 ? `${p} p` : ""].filter(Boolean).join(" ") || "0";
}

export type BomRule = {
  product_id: string;
  item_id: string;
  usage_rate: number;
  basis_type: string;
};

export function calculateBomRequirement(
  usageRate: number,
  basisType: string,
  productionKg: number,
  plannedCs: number,
): number {
  const safeRate = nonNegativeNumber(usageRate);
  const baseQty =
    basisType === "production_qty"
      ? nonNegativeNumber(productionKg)
      : nonNegativeNumber(plannedCs);
  return roundQuantity(safeRate * baseQty);
}

export function aggregateBomRequirements(
  boms: BomRule[],
  plans: Array<{ product_id: string; production_kg: number; planned_cs: number }>,
): Map<string, number> {
  const bomsByProduct = new Map<string, BomRule[]>();
  for (const bom of boms) {
    const list = bomsByProduct.get(bom.product_id) ?? [];
    list.push(bom);
    bomsByProduct.set(bom.product_id, list);
  }

  const totals = new Map<string, number>();
  for (const plan of plans) {
    for (const bom of bomsByProduct.get(plan.product_id) ?? []) {
      const req = calculateBomRequirement(
        bom.usage_rate,
        bom.basis_type,
        plan.production_kg,
        plan.planned_cs,
      );
      if (req <= 0) continue;
      totals.set(bom.item_id, roundQuantity((totals.get(bom.item_id) ?? 0) + req));
    }
  }
  return totals;
}

export type ForecastDayEntry = {
  date: string;
  inQty: number;
  arrivedQty: number;
  outQty: number;
  endQty: number;
};

export type ForecastInputItem = {
  id: string;
  current_qty: number;
  item_type?: "raw_material" | "material";
};

export type ForecastInputArrival = {
  item_id: string;
  expected_date: string;
  quantity: number;
  status?: string;
};

export type ForecastInputPlan = {
  product_id: string;
  production_date: string;
  production_kg: number;
  planned_cs: number;
  status?: string;
};

/**
 * 指定日数分の原材料・資材 在庫推移シミュレーションを作成する。
 */
export function calculateInventoryForecast(params: {
  items: ForecastInputItem[];
  boms: BomRule[];
  plans: ForecastInputPlan[];
  arrivals: ForecastInputArrival[];
  daysCount?: number;
  startDate?: string;
}): {
  dates: string[];
  byItemId: Record<string, Record<string, ForecastDayEntry>>;
} {
  const daysCount = params.daysCount ?? 20;
  const startDate = normalizeDateStr(params.startDate) || getTodayString();
  const dates = Array.from({ length: daysCount }, (_, i) => addDaysYMD(startDate, i));
  const dateSet = new Set(dates);
  const isRawMaterialById = new Map(
    params.items.map((item) => [item.id, item.item_type !== "material"]),
  );

  const bomsByProduct = new Map<string, BomRule[]>();
  for (const bom of params.boms) {
    const list = bomsByProduct.get(bom.product_id) ?? [];
    list.push(bom);
    bomsByProduct.set(bom.product_id, list);
  }

  const byItemId: Record<string, Record<string, ForecastDayEntry>> = {};
  for (const item of params.items) {
    const dayMap: Record<string, ForecastDayEntry> = {};
    for (const d of dates) {
      dayMap[d] = { date: d, inQty: 0, arrivedQty: 0, outQty: 0, endQty: 0 };
    }
    byItemId[item.id] = dayMap;
  }

  for (const arr of params.arrivals) {
    const arrivalDate = normalizeDateStr(arr.expected_date);
    if (!arrivalDate) continue;
    const dStr = arr.status === "arrived"
      ? arrivalDate
      : arrivalDate < startDate
        ? startDate
        : arrivalDate;
    if (!dateSet.has(dStr) || !byItemId[arr.item_id]) continue;
    if (arr.status === "arrived" && arrivalDate < startDate) continue;
    const rawMaterial = isRawMaterialById.get(arr.item_id) ?? true;
    const qty = rawMaterial
      ? roundQuantity(nonNegativeNumber(arr.quantity))
      : Math.round(nonNegativeNumber(arr.quantity));
    if (arr.status === "arrived") {
      byItemId[arr.item_id][dStr].arrivedQty = roundQuantity(
        byItemId[arr.item_id][dStr].arrivedQty + qty,
      );
    } else {
      byItemId[arr.item_id][dStr].inQty = roundQuantity(
        byItemId[arr.item_id][dStr].inQty + qty,
      );
    }
  }

  for (const plan of params.plans) {
    if (plan.status && plan.status !== "planned") continue;
    const planDate = normalizeDateStr(plan.production_date);
    if (!planDate) continue;
    const dStr = planDate < startDate ? startDate : planDate;
    if (!dateSet.has(dStr)) continue;

    for (const bom of bomsByProduct.get(plan.product_id) ?? []) {
      if (!byItemId[bom.item_id]) continue;
      const req = calculateBomRequirement(
        bom.usage_rate,
        bom.basis_type,
        plan.production_kg,
        plan.planned_cs,
      );
      const outQty = isRawMaterialById.get(bom.item_id) === false
        ? Math.round(req)
        : req;
      byItemId[bom.item_id][dStr].outQty = roundQuantity(
        byItemId[bom.item_id][dStr].outQty + outQty,
      );
    }
  }

  for (const item of params.items) {
    let running = Number.isFinite(item.current_qty) ? item.current_qty : 0;
    for (const d of dates) {
      const entry = byItemId[item.id][d];
      const rawNext = roundQuantity(running + entry.inQty - entry.outQty);
      running = item.item_type === "material" ? Math.round(rawNext) : rawNext;
      entry.endQty = running;
    }
  }

  return { dates, byItemId };
}

