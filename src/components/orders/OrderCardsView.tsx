"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, FileText, Printer } from "lucide-react";
import { pcsToDisplay } from "@/lib/bom-calculator";
import { parseLocalDate } from "@/lib/date-utils";
import { formatListDate, type OrderGroup } from "@/components/orders/types";

export function OrderCardsView({
  orderGroups,
  canEdit,
  onEditGroup,
  onPrintOrder,
}: {
  orderGroups: OrderGroup[];
  canEdit: boolean;
  onEditGroup: (group: OrderGroup) => void;
  onPrintOrder: (group: OrderGroup) => void;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="orders-cards grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {orderGroups.map((group) => {
        const plannedDate = parseLocalDate(group.plannedShipDate);
        const isLate = !Number.isNaN(plannedDate.getTime()) && plannedDate < today;

        return (
          <Card
            key={group.groupId}
            className="hover:shadow-md transition-all border-slate-200 relative group"
          >
            <CardHeader className="pb-2 bg-slate-50 border-b rounded-t-lg">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 mb-1 flex items-center gap-2">
                    {group.groupId.slice(-6)}
                    {group.customerOrderNo && (
                      <Badge variant="outline" className="text-[10px] bg-white text-slate-500 py-0">
                        <FileText className="w-3 h-3 mr-1" />
                        発注:{group.customerOrderNo}
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-lg text-slate-800 line-clamp-1" title={group.customerName}>
                    {group.customerName}
                  </CardTitle>
                </div>
                <div className="flex shrink-0 items-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onPrintOrder(group)}
                    title="受注確認書を印刷"
                    aria-label="受注確認書を印刷"
                    className="h-8 px-2 text-xs text-slate-600 hover:text-blue-700"
                  >
                    <Printer className="mr-1 h-3.5 w-3.5" />
                    受注書PDF
                  </Button>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onEditGroup(group)}
                      title="受注編集"
                      className="h-8 w-8 text-slate-500 hover:text-blue-600"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="mt-2">
                {group.status === "received" && (
                  <Badge className="bg-amber-100 text-amber-800 border-none shadow-sm">
                    出荷予定(未処理)
                  </Badge>
                )}
                {group.status === "in_production" && (
                  <Badge className="bg-blue-100 text-blue-800 border-none shadow-sm">
                    製造中あり
                  </Badge>
                )}
                {group.status === "shipped" && (
                  <Badge className="bg-green-100 text-green-800 border-none shadow-sm">
                    出荷済
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0 bg-white rounded-b-lg">
              <div className="divide-y divide-slate-100">
                {group.items.map((item) => {
                  const unitPerCs = item.products?.unit_per_cs || 24;
                  const { cs, p } = pcsToDisplay(item.quantity, unitPerCs);
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3 flex justify-between items-center text-sm relative"
                    >
                      <div className="font-bold text-slate-700 truncate mr-2">
                        {item.products?.name}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({item.products?.variant_name})
                        </span>
                      </div>
                      <div className="font-black text-lg text-blue-600 shrink-0">
                        {cs > 0 && (
                          <>
                            {cs} <span className="text-[10px] font-normal text-slate-500">c/s</span>
                          </>
                        )}
                        {p > 0 && (
                          <span className="text-slate-700 ml-1">
                            {p} <span className="text-[10px] font-normal text-slate-500">p</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="px-4 py-3 border-t bg-slate-50 rounded-b-lg text-xs text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>出荷予定:</span>
                  <span className={`font-bold ${isLate ? "text-red-600" : "text-blue-800"}`}>
                    {formatListDate(group.plannedShipDate)} {isLate && "(遅延!)"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>納入期限(着):</span>
                  <span className="font-bold text-slate-700">
                    {formatListDate(group.desiredShipDate)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

