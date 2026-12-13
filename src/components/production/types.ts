export type ProductionOrder = {
  id: string;
  order_date: string;
  desired_ship_date: string;
  planned_ship_date: string;
  quantity: number;
  status: string;
  product_id: string;
  customer_order_no?: string;
  customers?: { name: string };
  products?: { name: string; variant_name: string; unit_per_kg: number; unit_per_cs: number };
  plannedPieces: number;
  remainPieces: number;
};

export type ProductionPlan = {
  id: string;
  order_id: string | null;
  product_id: string;
  production_date: string;
  production_kg: number;
  planned_cs: number;
  planned_units: number;
  lot_code: string;
  expiry_date: string;
  status: string;
  notes?: string;
  products?: { name: string; variant_name: string; unit_per_cs?: number; unit_per_kg?: number };
  actual_cs?: number | null;
  actual_piece?: number | null;
  production_plan_orders?: Array<{ order_id: string; planned_units: number }>;
};

export type ProductionEvent = {
  id: string;
  event_date: string;
  title: string;
  notes?: string;
};

export type ProductionProduct = {
  id: string;
  name: string;
  variant_name: string;
  unit_per_kg: number;
  unit_per_cs: number;
};

