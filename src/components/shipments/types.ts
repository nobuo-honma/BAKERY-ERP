export type ShipmentOrder = {
  id: string;
  order_date: string;
  planned_ship_date: string;
  desired_ship_date: string;
  quantity: number;
  status: string;
  product_id: string;
  customer_id: string;
  customer_order_no?: string;
  customers?: { name: string };
  products?: { name: string; variant_name: string; unit_per_cs: number };
};

export type ShipmentProductStock = {
  id: string;
  lot_code: string;
  product_id: string;
  total_pieces: number;
  expiry_date: string;
  products?: { name: string; variant_name: string; unit_per_cs: number };
};

export type ShipmentItem = {
  id: string;
  order_id: string;
  ship_date: string;
  lot_code: string;
  qty_cs: number;
  qty_piece: number;
  status: string;
  orders?: {
    product_id: string;
    desired_ship_date: string;
    planned_ship_date: string;
    customer_order_no?: string;
    customers?: { name: string };
    products?: { name: string; variant_name: string; unit_per_cs: number };
  };
};

export type ShipmentOrderGroup = {
  groupId: string;
  customerOrderNo: string;
  plannedShipDate: string;
  desiredShipDate: string;
  customerName: string;
  items: ShipmentOrder[];
  isLate: boolean;
};

export type ShipmentPrintGroup = {
  customerName: string;
  customerOrderNo: string;
  shipDate: string;
  desiredShipDate: string;
  shipments: ShipmentItem[];
};

export type ShipmentPrintRow = {
  productId: string;
  name: string;
  variant: string;
  lots: ShipmentItem[];
  qtyCs: number;
  qtyPiece: number;
};

export type ShipmentPrintTicket = ShipmentPrintGroup & {
  key: string;
  rows: ShipmentPrintRow[];
};

