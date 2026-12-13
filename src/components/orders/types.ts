export type OrderItem = {
  id: string;
  order_date: string;
  planned_ship_date: string;
  desired_ship_date: string;
  quantity: number;
  status: string;
  product_id: string;
  customer_id: string;
  customer_order_no?: string;
  unit_price?: number;
  remarks?: string;
  production_date_override?: string | null;
  customers?: {
    name: string;
    short_name?: string | null;
    address?: string | null;
    contact_name?: string | null;
    postal_code?: string | null;
    phone?: string | null;
    fax?: string | null;
  };
  products?: { name: string; variant_name: string; unit_per_cs: number };
};

export type OrderShipmentRecord = {
  id: string;
  order_id: string;
  ship_date: string;
  lot_code: string;
  qty_cs: number;
  qty_piece: number;
  orders?: {
    customer_order_no?: string | null;
    customers?: { name: string } | null;
    products?: { name: string; variant_name: string } | null;
  } | null;
};

export type ProductionDateEntry = {
  key: string;
  productionPlanId: string | null;
  productionDate: string | null;
  overrideDate: string | null;
  plannedUnits: number;
  status: string | null;
};

export type OrderCustomer = {
  id: string;
  name: string;
  address?: string;
};

export type OrderProduct = {
  id: string;
  name: string;
  variant_name: string;
  unit_per_kg: number;
  unit_per_cs: number;
};

export type OrderDetailFormData = {
  id?: string;
  productId: string;
  cs: number | "";
  p: number | "";
  unitPrice: number | "";
  remarks: string;
  selectedName: string;
};

export type OrderFormDataState = {
  date: string;
  plannedShipDate: string;
  shipDate: string;
  customerId: string;
  customerOrderNo: string;
  details: OrderDetailFormData[];
};

export type OrderBomWithStock = {
  id: string;
  product_id: string;
  item_id: string;
  usage_rate: number;
  unit: string;
  basis_type: string;
  items: { name: string; item_type: string; item_stocks: { quantity: number }[] };
};

export type OrderGroup = {
  groupId: string;
  customerName: string;
  customerShortName: string;
  customerAddress: string;
  customerContactName: string;
  customerPostalCode: string;
  customerPhone: string;
  customerFax: string;
  customerId: string;
  customerOrderNo: string;
  orderDate: string;
  plannedShipDate: string;
  desiredShipDate: string;
  status: string;
  items: OrderItem[];
};

export type BomSimulationEntry = {
  name: string;
  unit: string;
  required: number;
  stock: number;
  isShort: boolean;
};

export function formatListDate(date: string | null | undefined): string {
  if (!date) return "未設定";
  const [, month, day] = date.slice(0, 10).split("-");
  return month && day ? `${Number(month)}月${Number(day)}日` : date;
}

