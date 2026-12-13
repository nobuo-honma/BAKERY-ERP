export type OrderStatus = "received" | "in_production" | "shipped";
export type ProductionPlanStatus = "planned" | "in_progress" | "completed";
export type ArrivalStatus = "pending" | "arrived";
export type ItemType = "raw_material" | "material";
export type BomBasisType = "production_qty" | "planned_cs";
export type CheckResult = "ok" | "ng" | null;

export type ProductRecord = {
  id: string;
  name: string;
  variant_name: string;
  unit_per_kg: number;
  unit_per_cs: number;
};

export type ItemRecord = {
  id: string;
  name: string;
  item_type: ItemType;
  unit_size: number;
  unit: string;
  unit_price: number;
  safety_stock: number;
};

export type CustomerRecord = {
  id: string;
  name: string;
  short_name?: string | null;
  contact_name?: string | null;
  postal_code?: string | null;
  address?: string | null;
  phone?: string | null;
  fax?: string | null;
  notes?: string | null;
};

export type BomRecord = {
  id: string;
  product_id: string;
  item_id: string;
  usage_rate: number;
  unit: string;
  basis_type: BomBasisType;
};

export type OrderRecord = {
  id: string;
  order_date: string;
  planned_ship_date: string;
  desired_ship_date: string;
  production_date_override?: string | null;
  quantity: number;
  status: OrderStatus | string;
  product_id: string;
  customer_id: string;
  customer_order_no?: string | null;
  unit_price?: number | null;
  remarks?: string | null;
};

export type ProductionPlanRecord = {
  id: string;
  order_id: string | null;
  product_id: string;
  production_date: string;
  production_kg: number;
  planned_cs: number;
  planned_units: number;
  actual_cs?: number | null;
  actual_piece?: number | null;
  lot_code: string;
  expiry_date: string;
  status: ProductionPlanStatus | string;
  notes?: string | null;
};

export type ProductionPlanOrderRecord = {
  production_plan_id: string;
  order_id: string;
  planned_units: number;
  production_date_override?: string | null;
};

export type ProductStockRecord = {
  id: string;
  product_id: string;
  lot_code: string;
  total_pieces: number;
  expiry_date: string;
};

export type ArrivalRecord = {
  id: string;
  item_id: string;
  order_date: string;
  expected_date: string;
  quantity: number;
  unit: string;
  status: ArrivalStatus | string;
  notes?: string | null;
};

export type ShipmentRecord = {
  id: string;
  order_id: string;
  ship_date: string;
  lot_code: string;
  qty_cs: number;
  qty_piece: number;
  status: string;
};

export type HaccpMatrixCheckRecord = {
  check_date: string;
  results?: Record<string, CheckResult>;
  checker_name?: string | null;
  notes?: string | null;
  updated_at?: string;
};

