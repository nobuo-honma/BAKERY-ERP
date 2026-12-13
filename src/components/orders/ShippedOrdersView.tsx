"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCsAndP } from "@/lib/bom-calculator";
import { normalizeDateStr } from "@/lib/date-utils";
import type { OrderShipmentRecord } from "@/components/orders/types";

export function ShippedOrdersView({
  shipments,
  loading,
  error,
}: {
  shipments: OrderShipmentRecord[];
  loading: boolean;
  error: string | null;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg border bg-white py-12 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" />
        出荷実績を読み込んでいます...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <AlertCircle className="h-5 w-5 shrink-0" />
        {error}
      </div>
    );
  }

  return (
    <div className="orders-shipped-list overflow-hidden rounded-lg border bg-white shadow-sm">
      <div className="border-b bg-slate-50 px-4 py-3 text-sm text-slate-600">
        出荷実績: <span className="font-bold text-slate-800">{shipments.length}</span> 件
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-slate-100">
            <TableRow>
              <TableHead className="whitespace-nowrap font-bold text-slate-700">出荷日</TableHead>
              <TableHead className="whitespace-nowrap font-bold text-slate-700">受注番号</TableHead>
              <TableHead className="whitespace-nowrap font-bold text-slate-700">受注先</TableHead>
              <TableHead className="whitespace-nowrap font-bold text-slate-700">商品</TableHead>
              <TableHead className="whitespace-nowrap font-bold text-slate-700">ロット</TableHead>
              <TableHead className="whitespace-nowrap text-right font-bold text-slate-700">
                出荷数
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shipments.map((shipment) => {
              const shipDate = normalizeDateStr(shipment.ship_date);
              const [year, month, day] = shipDate ? shipDate.split("-") : [];

              return (
                <TableRow key={shipment.id}>
                  <TableCell className="whitespace-nowrap">
                    {year && month && day
                      ? `${year}年${Number(month)}月${Number(day)}日`
                      : shipment.ship_date}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {shipment.orders?.customer_order_no || shipment.order_id}
                  </TableCell>
                  <TableCell>{shipment.orders?.customers?.name || "-"}</TableCell>
                  <TableCell>
                    <div>{shipment.orders?.products?.name || "-"}</div>
                    {shipment.orders?.products?.variant_name && (
                      <div className="text-xs text-slate-500">
                        {shipment.orders.products.variant_name}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium">{shipment.lot_code}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-semibold">
                    {formatCsAndP(shipment.qty_cs, shipment.qty_piece)}
                  </TableCell>
                </TableRow>
              );
            })}
            {shipments.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-slate-500">
                  出荷実績はありません。
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
