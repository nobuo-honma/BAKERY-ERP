export type ItemStock = {
  id: string;
  name: string;
  item_type: "raw_material" | "material";
  unit: string;
  unit_size: number;
  unit_price: number;
  safety_stock: number;
  current_qty: number;
};

export type ProductStock = {
  id: string;
  lot_code: string;
  product_id: string;
  total_pieces: number;
  expiry_date: string;
  products: { name: string; variant_name: string; unit_per_cs: number };
};

export type AdjustmentHistory = {
  id: string;
  adjusted_at: string;
  item_id?: string;
  product_id?: string;
  items?: { name: string };
  products?: { name: string };
  lot_code?: string;
  before_qty: number;
  after_qty: number;
  diff: number;
  reason: string;
};

export type ForecastFilter = "all" | "raw_material" | "material";

export type ForecastDay = {
  date: string;
  inQty: number;
  arrivedQty: number;
  outQty: number;
  endQty: number;
};

export type ForecastItemData = {
  item: ItemStock;
  days: Record<string, ForecastDay>;
};

export type ProductOption = {
  id: string;
  name: string;
  variant: string;
  unit: number;
};

export type ParsedProductCsvRow = {
  lineNo: number;
  rawProduct: string;
  rawVariant: string;
  rawLot: string;
  rawExpiry: string;
  rawCs: number;
  rawP: number;
  matchedProductId?: string;
  matchedProductName?: string;
  unitPerCs?: number;
  totalPieces: number;
  error?: string;
};

export type AdjustmentModalState = {
  isOpen: boolean;
  type: "item" | "product";
  targetId: string;
  targetName: string;
  currentQty: number;
  unit: string;
  itemType?: "raw_material" | "material";
  lotCode?: string;
  productId?: string;
};

export function formatInventoryQty(
  qty: number,
  itemType?: "raw_material" | "material" | "product",
): string {
  if (!Number.isFinite(qty)) return "0";
  if (itemType === "raw_material") {
    return qty.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  return Math.round(qty).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function safeAlert(message?: string) {
  if (typeof window !== "undefined" && typeof window.alert === "function") {
    window.alert(message);
  }
}

export function safeConfirm(message?: string): boolean {
  if (typeof window !== "undefined" && typeof window.confirm === "function") {
    return window.confirm(message);
  }
  return false;
}

export function safePrint() {
  if (typeof window !== "undefined" && typeof window.print === "function") {
    window.print();
  }
}

