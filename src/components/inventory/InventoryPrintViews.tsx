"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer } from "lucide-react";
import { parseLocalDate } from "@/lib/date-utils";
import {
  formatInventoryQty,
  safePrint,
  type ForecastItemData,
  type ItemStock,
  type ProductStock,
} from "@/components/inventory/types";

export function InventoryStockPrintView({
  materials,
  rawMaterials,
  productStocks,
  onBack,
}: {
  materials: ItemStock[];
  rawMaterials: ItemStock[];
  productStocks: ProductStock[];
  onBack: () => void;
}) {
  const todayStr = new Date().toLocaleDateString("ja-JP");

  type PrintSection = {
    sectionLabel: string;
    bgColor: string;
    items: { id: string; name: string; qty: string; expiry?: string }[];
  };

  const materialSection: PrintSection = {
    sectionLabel: "■ 資材",
    bgColor: "bg-teal-50",
    items: materials.map((i) => ({
      id: i.id,
      name: i.name,
      qty: `${formatInventoryQty(i.current_qty, "material")} ${i.unit}`,
    })),
  };

  const rawMaterialSection: PrintSection = {
    sectionLabel: "■ 原材料",
    bgColor: "bg-amber-50",
    items: rawMaterials.map((i) => ({
      id: i.id,
      name: i.name,
      qty: `${formatInventoryQty(i.current_qty, "raw_material")} ${i.unit}`,
    })),
  };

  const productSection: PrintSection = {
    sectionLabel: "■ 製品（Lot 別）",
    bgColor: "bg-blue-50",
    items: productStocks.map((p) => {
      const u = p.products.unit_per_cs || 24;
      const cs = Math.floor(p.total_pieces / u);
      const pc = Math.round(p.total_pieces % u);
      return {
        id: p.lot_code,
        name: `${p.products.name} (${p.products.variant_name})`,
        qty: `${cs.toLocaleString()} c/s${pc > 0 ? ` ${pc.toLocaleString()} p` : ""}`,
        expiry: parseLocalDate(p.expiry_date).toLocaleDateString("ja-JP"),
      };
    }),
  };

  const sections = [materialSection, rawMaterialSection, productSection];
  const ROWS_PER_PAGE = 35;
  const ITEMS_PER_PAGE = ROWS_PER_PAGE - 1;

  const printPages: PrintSection[] = [];
  for (const sec of sections) {
    if (sec.items.length === 0) continue;
    for (let i = 0; i < sec.items.length; i += ITEMS_PER_PAGE) {
      printPages.push({
        sectionLabel: sec.sectionLabel + (i > 0 ? "（続き）" : ""),
        bgColor: sec.bgColor,
        items: sec.items.slice(i, i + ITEMS_PER_PAGE),
      });
    }
  }

  if (printPages.length === 0) {
    printPages.push({ sectionLabel: "データなし", bgColor: "bg-slate-50", items: [] });
  }

  return (
    <div className="bg-slate-200 min-h-screen py-8 print:p-0 print:bg-white flex flex-col items-center">
      <style
        dangerouslySetInnerHTML={{
          __html: `@media print { header, nav { display: none !important; } main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; background: white !important; } @page { size: A4 portrait; margin: 10mm; } body { background-color: white !important; color: black !important; } .print-hide { display: none !important; } .page-break { page-break-after: always; } .section-header-material { background-color: #ccfbf1 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .section-header-raw { background-color: #fef3c7 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .section-header-product { background-color: #dbeafe !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`,
        }}
      />
      <div className="w-[210mm] print:w-full flex justify-between mb-4 print-hide">
        <Button
          variant="outline"
          onClick={onBack}
          className="bg-white text-slate-700 font-bold border-slate-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> 戻る
        </Button>
        <Button
          onClick={() => safePrint()}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg"
        >
          <Printer className="h-5 w-5 mr-2" /> 印刷する
        </Button>
      </div>

      {printPages.map((page, pageIdx) => {
        const isM = page.sectionLabel.includes("資材");
        const isR = page.sectionLabel.includes("原材料");
        const sectionClass = isM
          ? "section-header-material"
          : isR
            ? "section-header-raw"
            : "section-header-product";

        return (
          <div
            key={pageIdx}
            className={`w-[210mm] min-h-[297mm] bg-white p-10 print:p-0 shadow-xl print:shadow-none text-black font-sans box-border flex flex-col ${
              pageIdx < printPages.length - 1 ? "page-break mb-8 print:mb-0" : ""
            }`}
          >
            <div className="flex justify-between items-end mb-4 border-b-2 border-black pb-2">
              <h1 className="text-xl font-bold tracking-widest">在庫一覧 兼 実地棚卸表</h1>
              <div className="text-xs font-mono">
                作成日: {todayStr} ({pageIdx + 1} / {printPages.length} ページ)
              </div>
            </div>
            <table className="w-full border-collapse border border-slate-800 text-xs flex-1">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 py-2 w-[18%] font-bold text-center">
                    ID / Lot
                  </th>
                  <th className="border border-slate-800 py-2 w-[37%] font-bold text-left px-2">
                    品目名 / 製品名
                  </th>
                  <th className="border border-slate-800 py-2 w-[20%] font-bold text-right px-2">
                    帳簿現在庫
                  </th>
                  <th className="border border-slate-800 py-2 w-[10%] font-bold text-center">
                    賞味期限
                  </th>
                  <th className="border border-slate-800 py-2 w-[15%] font-bold text-center">
                    実数記入欄
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className={`h-7 ${sectionClass}`}>
                  <td colSpan={5} className="border border-slate-700 px-3 font-black text-sm tracking-wide">
                    {page.sectionLabel}
                  </td>
                </tr>
                {page.items.map((row, idx) => (
                  <tr key={`r-${idx}`} className="h-7 text-[11px]">
                    <td className="border border-slate-300 px-2 text-center font-mono text-[10px] text-slate-600">
                      {row.id}
                    </td>
                    <td className="border border-slate-300 px-2 font-medium">{row.name}</td>
                    <td className="border border-slate-300 px-2 text-right font-mono font-medium">
                      {row.qty}
                    </td>
                    <td className="border border-slate-300 px-1 text-center font-mono text-[10px] text-slate-500">
                      {row.expiry ?? ""}
                    </td>
                    <td className="border border-slate-400 bg-slate-50/30" />
                  </tr>
                ))}
                {Array.from({ length: Math.max(0, ROWS_PER_PAGE - 1 - page.items.length) }).map(
                  (_, idx) => (
                    <tr key={`empty-${idx}`} className="h-7">
                      <td className="border border-slate-200" />
                      <td className="border border-slate-200" />
                      <td className="border border-slate-200" />
                      <td className="border border-slate-200" />
                      <td className="border border-slate-200" />
                    </tr>
                  ),
                )}
              </tbody>
            </table>
            <div className="mt-4 flex justify-end gap-6 text-xs">
              <div className="border border-slate-800 w-44 h-16 flex flex-col">
                <div className="border-b border-slate-800 text-center py-0.5 bg-slate-100 font-bold">
                  棚卸 担当者
                </div>
              </div>
              <div className="border border-slate-800 w-44 h-16 flex flex-col">
                <div className="border-b border-slate-800 text-center py-0.5 bg-slate-100 font-bold">
                  システム入力 担当者
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function InventoryForecastPrintView({
  forecastPaperSize,
  setForecastPaperSize,
  forecastDates,
  filteredForecastData,
  onBack,
}: {
  forecastPaperSize: "A4" | "A3";
  setForecastPaperSize: (size: "A4" | "A3") => void;
  forecastDates: string[];
  filteredForecastData: ForecastItemData[];
  onBack: () => void;
}) {
  const printDate = new Date().toLocaleDateString("ja-JP");
  return (
    <div className="bg-slate-200 min-h-screen py-8 print:p-0 print:bg-white flex flex-col items-center">
      <style
        dangerouslySetInnerHTML={{
          __html: `
          @media print {
            header, nav { display: none !important; }
            main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; background: white !important; }
            @page {
              size: ${forecastPaperSize === "A3" ? "A3 portrait" : "A4 landscape"};
              margin-top: 30mm;
              margin-bottom: 20mm;
              margin-left: 10mm;
              margin-right: 10mm;
              @top-left {
                content: "在庫推移予測 (MRP カレンダー)";
                font-size: 11pt;
                font-weight: bold;
                font-family: sans-serif;
                vertical-align: bottom;
                padding-bottom: 4mm;
                border-bottom: 1pt solid black;
              }
              @top-right {
                content: "作成日: ${printDate}";
                font-size: 8pt;
                font-family: monospace;
                vertical-align: bottom;
                padding-bottom: 4mm;
              }
              @bottom-center {
                content: counter(page) " / " counter(pages);
                font-size: 9pt;
                font-family: sans-serif;
                padding-top: 3mm;
                border-top: 0.5pt solid #888;
                vertical-align: top;
              }
            }
            body { background-color: white !important; color: black !important; }
            .print-hide { display: none !important; }
            .print-doc-header { display: none !important; }
            thead { display: table-header-group !important; }
            tfoot { display: table-footer-group !important; }
          }
        `,
        }}
      />
      <div className="w-[297mm] print:w-full flex justify-between items-center mb-4 print-hide">
        <Button
          variant="outline"
          onClick={onBack}
          className="bg-white text-slate-700 font-bold border-slate-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> 戻る
        </Button>
        <div className="flex gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-md p-1 shadow-sm mr-4">
            <span className="text-xs font-bold text-slate-500 pl-2">用紙:</span>
            <Button
              variant={forecastPaperSize === "A4" ? "default" : "ghost"}
              size="sm"
              onClick={() => setForecastPaperSize("A4")}
              className={`h-7 px-3 text-xs ${
                forecastPaperSize === "A4" ? "bg-slate-700 hover:bg-slate-800" : "text-slate-600"
              }`}
            >
              A4横
            </Button>
            <Button
              variant={forecastPaperSize === "A3" ? "default" : "ghost"}
              size="sm"
              onClick={() => setForecastPaperSize("A3")}
              className={`h-7 px-3 text-xs ${
                forecastPaperSize === "A3" ? "bg-slate-700 hover:bg-slate-800" : "text-slate-600"
              }`}
            >
              A3縦
            </Button>
          </div>
          <Button
            onClick={() => safePrint()}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg"
          >
            <Printer className="h-5 w-5 mr-2" /> 印刷する
          </Button>
        </div>
      </div>
      <div className="w-[297mm] bg-white py-8 px-10 print:p-0 shadow-xl print:shadow-none text-black font-sans box-border flex flex-col justify-between">
        <div className="print-doc-header flex justify-between items-end mb-4 border-b-2 border-black pb-2">
          <h1 className="text-xl font-bold tracking-widest">在庫推移予測 (MRP カレンダー)</h1>
          <div className="text-xs font-mono">作成日: {printDate}</div>
        </div>
        <table className="w-full border-collapse border border-slate-800 text-[9px] table-fixed">
          <thead>
            <tr className="bg-slate-100 h-8">
              <th className="border border-slate-800 py-1 w-[11%] font-bold text-center text-[10px]">
                品目名
              </th>
              <th className="border border-slate-800 py-1 w-[5%] font-bold text-right px-1 text-[9px]">
                現在庫
              </th>
              {forecastDates.map((date) => {
                const d = parseLocalDate(date);
                return (
                  <th
                    key={date}
                    className="border border-slate-800 py-1 leading-tight font-bold text-center w-[2.8%] text-[8px]"
                  >
                    {d.getMonth() + 1}/{d.getDate()}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filteredForecastData.map((f) => (
              <tr key={f.item.id} className="h-12 hover:bg-slate-50 border-b border-slate-300">
                <td className="border-r border-slate-300 px-1.5 font-semibold truncate whitespace-nowrap text-slate-800 text-[10px]">
                  {f.item.name}
                </td>
                <td className="border-r border-slate-300 text-right pr-1 font-sans font-bold bg-slate-50/50 text-slate-900 text-[9px]">
                  {formatInventoryQty(f.item.current_qty, f.item.item_type)}
                </td>
                {forecastDates.map((date) => {
                  const day = f.days[date];
                  const isShort = day.endQty < 0;
                  const hasChange = day.inQty > 0 || day.arrivedQty > 0 || day.outQty > 0;
                  return (
                    <td
                      key={date}
                      className={`border-r border-slate-300 p-0 text-center ${
                        isShort ? "bg-red-50" : ""
                      }`}
                    >
                      <div className="flex flex-col justify-between h-full min-h-10 py-0.5">
                        <div className="flex flex-col text-[7px] leading-none tracking-tighter font-sans">
                          {day.arrivedQty > 0 && (
                            <span className="text-blue-600 font-bold">
                              済+{formatInventoryQty(day.arrivedQty, f.item.item_type)}
                            </span>
                          )}
                          {day.inQty > 0 && (
                            <span className="text-amber-600 font-bold">
                              予+{formatInventoryQty(day.inQty, f.item.item_type)}
                            </span>
                          )}
                          {day.outQty > 0 && (
                            <span className="text-red-500 font-bold">
                              使-{formatInventoryQty(day.outQty, f.item.item_type)}
                            </span>
                          )}
                          {!hasChange && <div className="h-1.75 opacity-0">-</div>}
                        </div>
                        <div
                          className={`font-sans text-[8px] font-bold tracking-tighter leading-none mt-auto ${
                            isShort ? "text-red-600 font-black" : "text-slate-800"
                          }`}
                        >
                          {formatInventoryQty(day.endQty, f.item.item_type)}
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 text-[10px] text-slate-500 flex gap-4 border-t pt-3">
          <div>
            <span className="text-blue-600 font-bold">済+N</span> は入荷済実績
          </div>
          <div>
            <span className="text-amber-600 font-bold">予+N</span> は入荷予定
          </div>
          <div>
            <span className="text-red-500 font-bold">使-N</span> は製造使用予定
          </div>
          <div className="bg-red-50 px-1 border border-red-200 text-red-600 font-medium">
            背景薄赤は在庫不足(マイナス)警告
          </div>
        </div>
      </div>
    </div>
  );
}

export function InventoryUsagePrintView({
  forecastDates,
  filteredForecastData,
  onBack,
}: {
  forecastDates: string[];
  filteredForecastData: ForecastItemData[];
  onBack: () => void;
}) {
  return (
    <div className="bg-slate-200 min-h-screen py-8 print:p-0 print:bg-white flex flex-col items-center">
      <style
        dangerouslySetInnerHTML={{
          __html: `@media print { header, nav { display: none !important; } main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; background: white !important; } @page { size: A4 landscape; margin: 10mm; } body { background-color: white !important; color: black !important; } .print-hide { display: none !important; } }`,
        }}
      />
      <div className="w-[297mm] print:w-full flex justify-between mb-4 print-hide">
        <Button
          variant="outline"
          onClick={onBack}
          className="bg-white text-slate-700 font-bold border-slate-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> 戻る
        </Button>
        <Button
          onClick={() => safePrint()}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg"
        >
          <Printer className="h-5 w-5 mr-2" /> 印刷する
        </Button>
      </div>
      <div className="w-[297mm] h-[210mm] bg-white pt-8 pb-6 px-10 print:p-0 shadow-xl print:shadow-none text-black font-sans box-border flex flex-col justify-between">
        <div className="flex justify-between items-end mb-4 border-b-2 border-black pb-2">
          <h1 className="text-xl font-bold tracking-widest">
            使用予測カレンダー (原料・資材 消費予定)
          </h1>
          <div className="text-xs font-mono">作成日: {new Date().toLocaleDateString("ja-JP")}</div>
        </div>
        <table className="w-full border-collapse border border-slate-800 text-[10px] flex-1 table-fixed">
          <thead>
            <tr className="bg-slate-100 h-8 border-b-2 border-slate-800">
              <th className="border border-slate-800 py-1 w-[10%] font-bold text-center">
                品目名
              </th>
              <th className="border border-slate-800 py-1 w-[4%] font-bold text-center bg-white">
                単位
              </th>
              <th className="border border-slate-800 py-1 w-[6%] font-bold text-center bg-slate-50 text-red-700">
                使用総量
              </th>
              {forecastDates.map((date) => {
                const d = parseLocalDate(date);
                const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                return (
                  <th
                    key={date}
                    className={`border border-slate-800 py-0.5 leading-tight font-bold text-center w-[2.66%] ${
                      isWeekend ? "bg-red-50 text-red-600" : "text-slate-800"
                    }`}
                  >
                    {d.getMonth() + 1}/{d.getDate()}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filteredForecastData
              .filter((f) => forecastDates.some((date) => f.days[date].outQty > 0))
              .map((f) => {
                const totalOutQty = forecastDates.reduce(
                  (sum, dStr) => sum + f.days[dStr].outQty,
                  0,
                );
                return (
                  <tr key={f.item.id} className="h-8 hover:bg-slate-50 border-b border-slate-300">
                    <td className="border-r border-b border-slate-300 px-1.5 font-medium truncate whitespace-nowrap text-slate-800">
                      {f.item.name}
                    </td>
                    <td className="border-r border-b border-slate-300 text-center text-[10px] text-slate-500 bg-slate-50/50">
                      {f.item.unit}
                    </td>
                    <td className="border-r border-b border-slate-300 text-right px-1 font-sans font-bold text-red-700 bg-red-50/20">
                      {formatInventoryQty(totalOutQty, f.item.item_type)}
                    </td>
                    {forecastDates.map((date) => {
                      const outQty = f.days[date].outQty;
                      return (
                        <td
                          key={date}
                          className="border-r border-b border-slate-300 text-center font-sans font-bold tracking-tighter text-[9px] p-0"
                        >
                          {outQty > 0 ? (
                            <span className="text-red-600">
                              {formatInventoryQty(outQty, f.item.item_type)}
                            </span>
                          ) : (
                            ""
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
          </tbody>
        </table>
        <div className="mt-2 text-[10px] text-slate-500">
          ※ この表には、製造計画に基づいて「消費(使用)」される数量のみが印字されています。
        </div>
      </div>
    </div>
  );
}

