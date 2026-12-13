"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowRight, Loader2, Lock, Truck } from "lucide-react";
import { displayToPcs, pcsToDisplay } from "@/lib/bom-calculator";
import { parseLocalDate } from "@/lib/date-utils";
import type { ShipmentOrderGroup, ShipmentProductStock } from "@/components/shipments/types";

export function ShipmentAllocationPanel({
  selectedGroup,
  groupedStocks,
  shipInputs,
  shipDate,
  shipTime,
  isOrderCompleted,
  isProcessing,
  canEdit,
  onChangeShipDate,
  onChangeShipTime,
  onChangeOrderCompleted,
  onInputChange,
  onSaveShipment,
}: {
  selectedGroup: ShipmentOrderGroup | null;
  groupedStocks: Record<string, ShipmentProductStock[]>;
  shipInputs: Record<string, { cs: number | ""; p: number | "" }>;
  shipDate: string;
  shipTime: string;
  isOrderCompleted: boolean;
  isProcessing: boolean;
  canEdit: boolean;
  onChangeShipDate: (value: string) => void;
  onChangeShipTime: (value: string) => void;
  onChangeOrderCompleted: (value: boolean) => void;
  onInputChange: (stockId: string, field: "cs" | "p", value: string) => void;
  onSaveShipment: () => void;
}) {
  const hasAnyInput = Object.values(shipInputs).some(
    (input) => (Number(input?.cs) || 0) > 0 || (Number(input?.p) || 0) > 0,
  );
  const hasOverstock = Object.keys(shipInputs).some((stockId) => {
    const input = shipInputs[stockId];
    const stock = Object.values(groupedStocks)
      .flat()
      .find((s) => s.id === stockId);
    if (!stock) return false;
    const unitPerCs = stock.products?.unit_per_cs || 24;
    return (
      displayToPcs(Number(input?.cs) || 0, Number(input?.p) || 0, unitPerCs) >
      stock.total_pieces
    );
  });

  return (
    <Card className="border-slate-200 shadow-sm overflow-hidden shrink-0">
      {selectedGroup ? (
        <div className="p-0 flex flex-col h-[calc(100vh-180px)]">
          <div className="bg-slate-50 p-4 border-b border-slate-200 shrink-0">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
              <div>
                {selectedGroup.customerOrderNo && (
                  <div className="text-xs text-slate-500 font-bold mb-1">
                    発注番号: {selectedGroup.customerOrderNo}
                  </div>
                )}
                <div className="font-black text-xl text-slate-800">
                  {selectedGroup.customerName}
                </div>
                <div className="text-xs font-bold text-slate-500 mt-1">
                  納品(着)予定日:{" "}
                  {parseLocalDate(selectedGroup.desiredShipDate).toLocaleDateString("ja-JP")}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-lg border shadow-sm">
                <label className="font-bold text-sm text-blue-800 ml-2">
                  実際の出荷日時
                </label>
                <Input
                  type="date"
                  value={shipDate}
                  onChange={(e) => onChangeShipDate(e.target.value)}
                  disabled={!canEdit}
                  className="bg-white w-36 font-bold text-xs h-9"
                />
                <Input
                  type="time"
                  value={shipTime}
                  onChange={(e) => onChangeShipTime(e.target.value)}
                  disabled={!canEdit}
                  className="bg-white w-24 font-bold text-xs h-9"
                />
              </div>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 bg-slate-100/50 p-4 space-y-6">
            {selectedGroup.items.map((order) => {
              const productStocks = groupedStocks[order.product_id] || [];
              const unitPerCs = order.products?.unit_per_cs || 24;
              const { cs: orderCs, p: orderP } = pcsToDisplay(order.quantity, unitPerCs);

              const totalInputPcs = productStocks.reduce((sum, stock) => {
                return (
                  sum +
                  displayToPcs(
                    Number(shipInputs[stock.id]?.cs) || 0,
                    Number(shipInputs[stock.id]?.p) || 0,
                    unitPerCs,
                  )
                );
              }, 0);
              const { cs: inputCs, p: inputP } = pcsToDisplay(totalInputPcs, unitPerCs);

              return (
                <div key={order.id} className="bg-white border rounded-lg shadow-sm overflow-hidden">
                  <div className="bg-blue-50 border-b border-blue-100 p-3 flex justify-between items-center">
                    <div className="font-bold text-blue-900">
                      {order.products?.name}{" "}
                      <span className="text-xs text-blue-600 font-normal">
                        ({order.products?.variant_name})
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-xs font-bold text-slate-500">
                        受注数:{" "}
                        <span className="text-sm font-black text-slate-800">
                          {orderCs} c/s {orderP > 0 && `${orderP} p`}
                        </span>
                      </div>
                      <div
                        className={`text-xs font-bold px-2 py-1 rounded ${
                          totalInputPcs === order.quantity
                            ? "bg-green-100 text-green-700"
                            : totalInputPcs > 0
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        入力計: {inputCs} c/s {inputP > 0 && `${inputP} p`}
                      </div>
                    </div>
                  </div>

                  <Table className="text-sm">
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="pl-4 w-[25%]">Lot番号</TableHead>
                        <TableHead className="w-[20%]">期限</TableHead>
                        <TableHead className="text-right bg-slate-50">現在庫</TableHead>
                        <TableHead className="text-center bg-blue-50 border-l">出荷数入力</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {productStocks.map((stock) => {
                        const { cs: stockCs, p: stockP } = pcsToDisplay(
                          stock.total_pieces,
                          unitPerCs,
                        );
                        const inputCsVal = Number(shipInputs[stock.id]?.cs) || 0;
                        const inputPVal = Number(shipInputs[stock.id]?.p) || 0;
                        const inputTotalPcs = displayToPcs(inputCsVal, inputPVal, unitPerCs);

                        const isOver = inputTotalPcs > stock.total_pieces;
                        const isSelected = inputTotalPcs > 0;

                        return (
                          <TableRow
                            key={stock.id}
                            className={`${isSelected ? "bg-blue-50/30" : ""} transition-colors`}
                          >
                            <TableCell className="font-black text-slate-700 pl-4 tracking-wider">
                              {stock.lot_code}
                            </TableCell>
                            <TableCell className="text-slate-500 text-xs">
                              {parseLocalDate(stock.expiry_date).toLocaleDateString("ja-JP")}
                            </TableCell>
                            <TableCell className="text-right bg-slate-50/50">
                              <span className="font-bold text-slate-700">
                                {stockCs} <span className="text-[10px] font-normal">c/s</span>
                              </span>
                              <span className="ml-1 font-bold text-slate-500">
                                {stockP} <span className="text-[9px] font-normal">p</span>
                              </span>
                            </TableCell>
                            <TableCell
                              className={`border-l p-1 ${isOver ? "bg-red-50" : "bg-blue-50/10"}`}
                            >
                              <div className="flex items-center justify-center gap-1">
                                {canEdit ? (
                                  <>
                                    <div className="flex items-end">
                                      <Input
                                        type="number"
                                        min="0"
                                        value={shipInputs[stock.id]?.cs ?? ""}
                                        onChange={(e) =>
                                          onInputChange(stock.id, "cs", e.target.value)
                                        }
                                        className={`w-14 text-right font-bold h-8 px-1 bg-white ${
                                          isOver ? "border-red-400" : "border-blue-300"
                                        }`}
                                      />
                                      <span className="text-[10px] text-slate-500 pb-0.5 pl-0.5">
                                        c/s
                                      </span>
                                    </div>
                                    <div className="flex items-end">
                                      <Input
                                        type="number"
                                        min="0"
                                        max={Math.floor((unitPerCs - 1) / 2)}
                                        value={shipInputs[stock.id]?.p ?? ""}
                                        onChange={(e) =>
                                          onInputChange(stock.id, "p", e.target.value)
                                        }
                                        className={`w-12 text-right font-bold h-8 px-1 bg-white ${
                                          isOver ? "border-red-400" : "border-blue-300"
                                        }`}
                                      />
                                      <span className="text-[10px] text-slate-500 pb-0.5 pl-0.5">
                                        p
                                      </span>
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-xs text-slate-400">権限なし</span>
                                )}
                              </div>
                              {isOver && (
                                <div className="text-[10px] text-red-600 font-bold text-center mt-1 leading-none">
                                  ※在庫超過
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {productStocks.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="text-center py-4 text-xs text-slate-400 bg-slate-50"
                          >
                            出荷可能な在庫がありません
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              );
            })}
          </div>

          <div className="bg-white border-t p-4 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] shrink-0">
            {canEdit ? (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-50 rounded-md border text-sm font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isOrderCompleted}
                    onChange={(e) => onChangeOrderCompleted(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  この注文書全体の出荷を完了(リストから消去)にする
                </label>
                <Button
                  onClick={onSaveShipment}
                  disabled={isProcessing || !hasAnyInput || hasOverstock}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold h-12 px-8 shadow-sm"
                >
                  {isProcessing ? (
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  ) : (
                    <ArrowRight className="w-5 h-5 mr-2" />
                  )}
                  一括で出荷を確定
                </Button>
              </div>
            ) : (
              <div className="text-slate-500 font-bold text-center">
                <Lock className="w-4 h-4 inline mr-1" /> 閲覧モードのため出荷処理はできません
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center bg-slate-50">
          <Truck className="h-16 w-16 mb-4 opacity-30 text-blue-500 mx-auto" />
          <p className="text-xl font-bold text-slate-500">
            リストから注文書を選択してください
          </p>
        </div>
      )}
    </Card>
  );
}

