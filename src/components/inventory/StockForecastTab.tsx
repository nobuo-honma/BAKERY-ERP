"use client";

import type { ChangeEvent } from "react";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Filter, Printer } from "lucide-react";
import { parseLocalDate } from "@/lib/date-utils";
import {
  formatInventoryQty,
  type ForecastFilter,
  type ForecastItemData,
} from "@/components/inventory/types";

export function StockForecastTab({
  forecastFilter,
  setForecastFilter,
  showOnlyScheduled,
  setShowOnlyScheduled,
  forecastDates,
  filteredForecastData,
  onPrintForecast,
  onPrintUsage,
}: {
  forecastFilter: ForecastFilter;
  setForecastFilter: (val: ForecastFilter) => void;
  showOnlyScheduled: boolean;
  setShowOnlyScheduled: (val: boolean) => void;
  forecastDates: string[];
  filteredForecastData: ForecastItemData[];
  onPrintForecast: () => void;
  onPrintUsage: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={forecastFilter}
              onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                setForecastFilter(e.currentTarget.value as ForecastFilter)
              }
              className="border border-slate-200 rounded-lg p-1.5 text-xs font-bold bg-white text-slate-700 h-9"
            >
              <option value="all">すべての品目</option>
              <option value="raw_material">原材料のみ</option>
              <option value="material">資材のみ</option>
            </select>
          </div>
          <label className="flex items-center gap-2 cursor-pointer bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg h-9 hover:bg-slate-100 transition-colors">
            <input
              type="checkbox"
              checked={showOnlyScheduled}
              onChange={(e) => setShowOnlyScheduled(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span className="text-xs font-bold text-slate-700">使用予定の品目のみ表示</span>
          </label>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onPrintForecast}
            className="border-slate-200 font-bold text-xs h-9"
          >
            <Printer className="w-3.5 h-3.5 mr-1" /> 推移表(PDF)
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onPrintUsage}
            className="border-slate-200 font-bold text-xs h-9"
          >
            <Printer className="w-3.5 h-3.5 mr-1" /> 消費カレンダー(PDF)
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <Table className="text-[11px] min-w-612.5 table-fixed w-full border-collapse">
          <TableHeader className="bg-slate-50 border-b border-slate-200">
            <TableRow>
              <TableHead className="w-44 font-bold pl-3 text-slate-600">品目名</TableHead>
              <TableHead className="w-16 text-center font-bold text-slate-600">単位</TableHead>
              <TableHead className="w-24 text-right font-bold bg-slate-50 pr-3 text-red-700">
                期間使用量
              </TableHead>
              <TableHead className="w-24 text-right font-bold bg-slate-100/60 pr-3 text-slate-700 border-r border-slate-200">
                現在庫
              </TableHead>
              {forecastDates.map((date) => {
                const d = parseLocalDate(date);
                return (
                  <TableHead
                    key={date}
                    className="w-20 text-center font-bold p-1 text-slate-600 border-r border-slate-100 last:border-0"
                  >
                    {d.getMonth() + 1}/{d.getDate()}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredForecastData.map((f) => {
              const totalOutQty = forecastDates.reduce(
                (sum, dStr) => sum + f.days[dStr].outQty,
                0,
              );
              return (
                <TableRow
                  key={f.item.id}
                  className="hover:bg-slate-50/80 border-b border-slate-100 last:border-none transition-colors"
                >
                  <td className="font-bold text-slate-800 truncate pl-3">{f.item.name}</td>
                  <td className="text-center text-slate-500">{f.item.unit}</td>
                  <td className="text-right font-sans font-bold text-red-600 bg-red-50/20 pr-3">
                    {formatInventoryQty(totalOutQty, f.item.item_type)}
                  </td>
                  <td className="text-right font-sans font-bold bg-slate-50/50 pr-3 text-blue-800 border-r border-slate-200">
                    {formatInventoryQty(f.item.current_qty, f.item.item_type)}
                  </td>
                  {forecastDates.map((date) => {
                    const day = f.days[date];
                    const isShort = day.endQty < 0;
                    const hasChange = day.inQty > 0 || day.arrivedQty > 0 || day.outQty > 0;
                    return (
                      <td
                        key={date}
                        className={`text-center p-1 border-r border-slate-100 last:border-0 h-12 w-20 ${
                          isShort ? "bg-red-50/70" : ""
                        }`}
                      >
                        <div className="flex flex-col justify-between h-full min-h-10 py-0.5">
                          <div className="flex flex-col text-[8px] leading-none tracking-tighter font-sans font-bold">
                            {day.arrivedQty > 0 && (
                              <span className="text-blue-600">
                                済+{formatInventoryQty(day.arrivedQty, f.item.item_type)}
                              </span>
                            )}
                            {day.inQty > 0 && (
                              <span className="text-amber-500">
                                予+{formatInventoryQty(day.inQty, f.item.item_type)}
                              </span>
                            )}
                            {day.outQty > 0 && (
                              <span className="text-red-500">
                                使-{formatInventoryQty(day.outQty, f.item.item_type)}
                              </span>
                            )}
                            {!hasChange && <div className="h-1.75 opacity-0">-</div>}
                          </div>
                          <div
                            className={`font-sans text-[10px] font-bold tracking-tighter leading-none mt-auto ${
                              isShort ? "text-red-600 font-black" : "text-slate-700"
                            }`}
                          >
                            {formatInventoryQty(day.endQty, f.item.item_type)}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="mt-3 text-[10px] text-slate-500 flex flex-wrap gap-4 border-t border-slate-100 pt-3">
        <div>
          <span className="text-blue-600 font-bold">済+N</span> は入荷済実績
        </div>
        <div>
          <span className="text-amber-500 font-bold">予+N</span> は入荷予定
        </div>
        <div>
          <span className="text-red-500 font-bold">使-N</span> は製造使用予定
        </div>
        <div className="bg-red-50 px-1 border border-red-200 text-red-600 font-medium">
          背景薄赤は在庫不足(マイナス)警告
        </div>
      </div>
    </div>
  );
}

