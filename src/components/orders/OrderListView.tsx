"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Edit } from "lucide-react";
import { pcsToDisplay } from "@/lib/bom-calculator";
import { formatListDate, type OrderGroup, type ProductionDateEntry } from "@/components/orders/types";

export function OrderListView({
  orderGroups,
  productionDates,
  canEdit,
  onEditGroup,
}: {
  orderGroups: OrderGroup[];
  productionDates: Record<string, ProductionDateEntry[]>;
  canEdit: boolean;
  onEditGroup: (group: OrderGroup) => void;
}) {
  const orderListRows = orderGroups.flatMap((group) => group.items.map((item) => ({ group, item })));
  const firstRowByCustomerOrderNo = new Map<string, number>();
  orderListRows.forEach(({ group }, index) => {
    if (group.customerOrderNo && !firstRowByCustomerOrderNo.has(group.customerOrderNo)) {
      firstRowByCustomerOrderNo.set(group.customerOrderNo, index);
    }
  });

  return (
    <Card className="orders-print-list overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-100">
              <TableRow>
                <TableHead className="w-12 font-bold text-slate-700">No.</TableHead>
                <TableHead className="font-bold text-slate-700">発注 No.</TableHead>
                <TableHead className="font-bold text-slate-700">受注先</TableHead>
                <TableHead className="font-bold text-slate-700">製造種類</TableHead>
                <TableHead className="font-bold text-slate-700 whitespace-nowrap">
                  受注数(c/s)
                </TableHead>
                <TableHead className="font-bold text-slate-700">製造予定日</TableHead>
                <TableHead className="font-bold text-slate-700">出荷予定日</TableHead>
                <TableHead className="font-bold text-slate-700">着日</TableHead>
                <TableHead className="font-bold text-slate-700">備考</TableHead>
                <TableHead className="orders-print-hide w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderListRows.map(({ group, item }, index) => {
                const itemProductionDates = productionDates[item.id] ?? [];
                const unitPerCs = item.products?.unit_per_cs || 24;
                const { cs, p } = pcsToDisplay(item.quantity, unitPerCs);
                const showOrderDetails =
                  !group.customerOrderNo ||
                  firstRowByCustomerOrderNo.get(group.customerOrderNo) === index;

                return (
                  <TableRow key={item.id}>
                    <TableCell className="text-center text-slate-500">{index + 1}</TableCell>
                    <TableCell className="font-medium">
                      {showOrderDetails ? group.customerOrderNo || " " : ""}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{group.customerName || ""}</div>
                      <div className="text-xs text-slate-500">
                        {showOrderDetails ? group.customerShortName || "" : ""}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{item.products?.name || "-"}</div>
                      {item.products?.variant_name && (
                        <div className="text-xs text-slate-500">{item.products.variant_name}</div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {cs} c/s {p > 0 && `${p}p`}
                    </TableCell>
                    <TableCell className="min-w-52">
                      <div className="flex flex-col gap-1">
                        {itemProductionDates.map((entry) => (
                          <span key={entry.key}>
                            {formatListDate(entry.overrideDate || entry.productionDate)}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>{formatListDate(group.plannedShipDate)}</TableCell>
                    <TableCell>{formatListDate(group.desiredShipDate)}</TableCell>
                    <TableCell>{item.remarks || "-"}</TableCell>
                    <TableCell className="orders-print-hide">
                      <div className="flex gap-1">
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onEditGroup(group)}
                            title="編集"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

