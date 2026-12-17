"use client";

import type { ChangeEvent } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AlertCircle, CheckCircle2, ClipboardEdit } from "lucide-react";
import {
  formatInventoryQty,
  type AdjustmentModalState,
  type ForecastItemData,
  type ItemStock,
} from "@/components/inventory/types";

function getStockStatus(current: number, safety: number) {
  if (safety === 0) {
    return { label: "設定なし", color: "bg-slate-100 text-slate-600 border-none", icon: null };
  }
  if (current < safety) {
    return {
      label: "不足(発注!)",
      color: "bg-red-500 text-white border-none",
      icon: <AlertCircle className="w-3 h-3 mr-1" />,
    };
  }
  if (current < safety * 1.5) {
    return {
      label: "注意",
      color: "bg-amber-400 text-white border-none",
      icon: <AlertCircle className="w-3 h-3 mr-1" />,
    };
  }
  return {
    label: "充足",
    color: "bg-green-100 text-green-800 border-none",
    icon: <CheckCircle2 className="w-3 h-3 mr-1" />,
  };
}

function getPlannedUsageStatus(
  item: ItemStock,
  plannedQty: number,
  availableQty: number,
  forecastDates: string[],
  itemForecast?: ForecastItemData,
) {
  if (plannedQty <= 0) {
    return { label: "予定なし", color: "bg-slate-100 text-slate-600 border-none" };
  }
  if (!itemForecast) {
    return { label: "充足", color: "bg-green-100 text-green-800 border-none" };
  }

  let projectedQty = availableQty;
  let shortageQty = 0;
  forecastDates.forEach((date) => {
    const day = itemForecast.days[date];
    if (!day) return;
    const rawProjectedQty = projectedQty + day.inQty - day.outQty;
    projectedQty =
      item.item_type === "raw_material" ? rawProjectedQty : Math.round(rawProjectedQty);
    shortageQty = Math.max(shortageQty, -projectedQty);
  });

  if (shortageQty > 0) {
    return {
      label: `不足 ${formatInventoryQty(shortageQty, item.item_type)} ${item.unit}`,
      color: "bg-red-500 text-white border-none",
    };
  }

  return { label: "充足", color: "bg-green-100 text-green-800 border-none" };
}

export function ItemStockTable({
  itemList,
  canEdit,
  isBatchMode,
  batchInputs,
  setBatchInputs,
  plannedUsageByItem,
  forecastDates,
  forecastDataMap,
  onOpenAdjustment,
}: {
  itemList: ItemStock[];
  canEdit: boolean;
  isBatchMode: boolean;
  batchInputs: Record<string, number | "">;
  setBatchInputs: React.Dispatch<React.SetStateAction<Record<string, number | "">>>;
  plannedUsageByItem: Record<string, number>;
  forecastDates: string[];
  forecastDataMap: Record<string, ForecastItemData>;
  onOpenAdjustment: (modal: AdjustmentModalState) => void;
}) {
  return (
    <>
      <p className="mb-2 text-xs text-slate-500">
        充足判定は、現在庫・入荷予定・製造予定を反映した30日間の在庫推移で行います。
      </p>
      <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
        <Table className="min-w-[1400px] w-full border-collapse">
          <TableHeader className="bg-slate-50/80 border-b border-slate-200">
            <TableRow>
              <TableHead className="w-24 pl-4 text-slate-600 font-bold">品目 ID</TableHead>
              <TableHead className="text-slate-600 font-bold">品目名</TableHead>
              <TableHead className="text-right w-32 text-slate-600 font-bold">現在庫</TableHead>
              <TableHead className="text-right w-32 text-red-700 font-bold">
                30日使用予定
              </TableHead>
              <TableHead className="text-center w-36 text-slate-600 font-bold">充足判定</TableHead>
              <TableHead className="text-center w-24 text-slate-600 font-bold">規格</TableHead>
              <TableHead className="text-right w-28 text-slate-600 font-bold">規格換算</TableHead>
              <TableHead className="text-right w-28 text-slate-600 font-bold">単価</TableHead>
              <TableHead className="text-right w-32 text-slate-600 font-bold">在庫金額</TableHead>
              <TableHead className="w-28 text-center text-slate-600 font-bold">状態</TableHead>
              <TableHead className="w-28 text-center pr-4 text-slate-600 font-bold">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {itemList.map((item) => {
              const status = getStockStatus(item.current_qty, item.safety_stock);
              const isChanged =
                isBatchMode &&
                batchInputs[item.id] !== undefined &&
                Number(batchInputs[item.id]) !== item.current_qty;
              const displayQty =
                isBatchMode && batchInputs[item.id] !== undefined
                  ? Number(batchInputs[item.id])
                  : item.current_qty;
              const specCount = item.unit_size > 0 ? displayQty / item.unit_size : 0;
              const totalPrice = displayQty * item.unit_price;
              const plannedQty = plannedUsageByItem[item.id] ?? 0;
              const plannedStatus = getPlannedUsageStatus(
                item,
                plannedQty,
                displayQty,
                forecastDates,
                forecastDataMap[item.id],
              );

              return (
                <TableRow
                  key={item.id}
                  className={`${
                    isChanged ? "bg-amber-50/70 hover:bg-amber-100/50" : "hover:bg-slate-50/70"
                  } border-b border-slate-100 transition-colors`}
                >
                  <TableCell className="font-mono text-xs text-blue-600 font-medium pl-4">
                    {item.id}
                  </TableCell>
                  <TableCell className="font-bold text-slate-800">{item.name}</TableCell>
                  <TableCell className="text-right">
                    {isBatchMode ? (
                      <div className="flex justify-end items-center gap-2">
                        <Input
                          type="number"
                          inputMode={item.item_type === "raw_material" ? "decimal" : "numeric"}
                          min="0"
                          step={item.item_type === "raw_material" ? "0.01" : "1"}
                          value={batchInputs[item.id] !== undefined ? batchInputs[item.id] : ""}
                          onChange={(e: ChangeEvent<HTMLInputElement>) => {
                            const value = e.currentTarget.value;
                            setBatchInputs((prev) => ({
                              ...prev,
                              [item.id]:
                                value === ""
                                  ? ""
                                  : Math.max(0, Number(value)),
                            }));
                          }}
                          className={`w-28 text-right font-mono font-bold h-9 ${
                            isChanged
                              ? "border-amber-400 bg-white ring-2 ring-amber-200"
                              : "border-slate-300 shadow-sm"
                          }`}
                        />
                        {isChanged && (
                          <span className="text-[10px] text-amber-700 bg-amber-100 rounded px-1.5 py-0.5 font-bold shrink-0">
                            変更
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="font-mono font-bold text-slate-900 text-base">
                        {formatInventoryQty(item.current_qty, item.item_type)}
                        <span className="text-xs font-normal text-slate-500 ml-1">{item.unit}</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-red-700 bg-red-50/30">
                    {formatInventoryQty(plannedQty, item.item_type)}
                    <span className="text-xs font-normal text-slate-500 ml-1">{item.unit}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className={`px-2 py-0.5 text-xs shadow-none border ${plannedStatus.color}`}>
                      {plannedStatus.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center text-slate-600 bg-slate-50/50 font-medium">
                    {item.unit_size}
                    <span className="text-xs font-normal text-slate-400 ml-0.5">{item.unit}</span>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold text-emerald-700 bg-emerald-50/30">
                    {specCount.toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}
                    <span className="text-[10px] font-normal text-emerald-600 ml-0.5">入</span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-slate-600 font-medium">
                    ¥{item.unit_price.toLocaleString()}
                    <span className="text-[10px] font-normal text-slate-400 block">
                      /{item.unit}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-blue-700 bg-blue-50/20">
                    ¥{Math.floor(totalPrice).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className={`px-2 py-0.5 text-xs shadow-none border ${status.color}`}>
                      {status.icon} {status.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center pr-4">
                    {canEdit && (
                      <Button
                        disabled={isBatchMode}
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onOpenAdjustment({
                            isOpen: true,
                            type: "item",
                            targetId: item.id,
                            targetName: item.name,
                            currentQty: item.current_qty,
                            unit: item.unit,
                            itemType: item.item_type,
                          })
                        }
                        className="h-8 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                      >
                        <ClipboardEdit className="w-3.5 h-3.5 mr-1" /> 個別調整
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="block md:hidden space-y-3 pb-24">
        {itemList.map((item) => {
          const status = getStockStatus(item.current_qty, item.safety_stock);
          const isChanged =
            isBatchMode &&
            batchInputs[item.id] !== undefined &&
            Number(batchInputs[item.id]) !== item.current_qty;
          const displayQty =
            isBatchMode && batchInputs[item.id] !== undefined
              ? Number(batchInputs[item.id])
              : item.current_qty;
          const specCount = item.unit_size > 0 ? displayQty / item.unit_size : 0;
          const totalPrice = displayQty * item.unit_price;
          const plannedQty = plannedUsageByItem[item.id] ?? 0;
          const plannedStatus = getPlannedUsageStatus(
            item,
            plannedQty,
            displayQty,
            forecastDates,
            forecastDataMap[item.id],
          );

          return (
            <Card
              key={item.id}
              className={`p-4 shadow-sm border ${
                isChanged ? "bg-amber-50/50 border-amber-300" : "border-slate-200"
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="font-bold text-slate-800 text-base">{item.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">ID: {item.id}</div>
                </div>
                <Badge className={`px-1.5 py-0.5 text-[10px] ${status.color}`}>
                  {status.label}
                </Badge>
              </div>

              {isBatchMode ? (
                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-inner flex flex-col gap-2">
                  <div className="flex justify-between items-center text-xs text-slate-500 font-bold">
                    <span>実現在庫入力</span>
                    {isChanged && (
                      <span className="text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                        変更あり
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      inputMode={item.item_type === "raw_material" ? "decimal" : "numeric"}
                      min="0"
                      step={item.item_type === "raw_material" ? "0.01" : "1"}
                      value={batchInputs[item.id] !== undefined ? batchInputs[item.id] : ""}
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const value = e.currentTarget.value;
                        setBatchInputs((prev) => ({
                          ...prev,
                          [item.id]:
                            value === ""
                              ? ""
                              : Math.max(0, Number(value)),
                        }));
                      }}
                      className="text-right font-mono font-bold text-xl h-11 border-slate-300"
                    />
                    <span className="font-medium text-slate-600 text-sm">{item.unit}</span>
                  </div>
                </div>
              ) : (
                <div className="flex justify-between items-end mt-2 pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold">現在庫</div>
                    <div className="font-mono font-bold text-2xl text-slate-800">
                      {formatInventoryQty(item.current_qty, item.item_type)}
                      <span className="text-xs font-normal text-slate-500 ml-1">{item.unit}</span>
                    </div>
                  </div>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onOpenAdjustment({
                          isOpen: true,
                          type: "item",
                          targetId: item.id,
                          targetName: item.name,
                          currentQty: item.current_qty,
                          unit: item.unit,
                          itemType: item.item_type,
                        })
                      }
                      className="border-slate-200 text-slate-700 bg-white shadow-sm"
                    >
                      <ClipboardEdit className="w-3.5 h-3.5 mr-1" /> 調整
                    </Button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between mt-3 rounded-lg border border-red-100 bg-red-50/50 px-3 py-2">
                <div>
                  <div className="text-[10px] text-slate-500 font-bold">30日使用予定</div>
                  <div className="font-mono font-bold text-red-700">
                    {formatInventoryQty(plannedQty, item.item_type)}
                    <span className="text-xs font-normal text-slate-500 ml-1">{item.unit}</span>
                  </div>
                </div>
                <Badge className={`px-2 py-0.5 text-xs shadow-none border ${plannedStatus.color}`}>
                  {plannedStatus.label}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
                <div className="space-y-1 text-slate-500">
                  <div>
                    規格:{" "}
                    <span className="font-medium text-slate-700">
                      {item.unit_size}
                      {item.unit}
                    </span>
                  </div>
                  <div>
                    単価:{" "}
                    <span className="font-medium text-slate-700">
                      ¥{item.unit_price.toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <div className="text-emerald-700 font-medium">
                    換算数:{" "}
                    {specCount.toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}{" "}
                    入
                  </div>
                  <div className="font-bold text-blue-700">
                    評価額: ¥{Math.floor(totalPrice).toLocaleString()}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

