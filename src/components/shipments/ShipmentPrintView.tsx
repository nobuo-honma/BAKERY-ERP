"use client";

import type { CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer } from "lucide-react";
import { formatCsAndP } from "@/lib/bom-calculator";
import { parseLocalDate } from "@/lib/date-utils";
import type {
  ShipmentItem,
  ShipmentPrintGroup,
  ShipmentPrintRow,
  ShipmentPrintTicket,
} from "@/components/shipments/types";

function formatShipmentQuantity(cs: number, pieces: number): string {
  if (cs <= 0 && pieces <= 0) return "";
  return formatCsAndP(cs, pieces);
}

function PrintInput({
  value,
  ariaLabel,
  className = "",
  style,
}: {
  value: string;
  ariaLabel: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <input
      type="text"
      aria-label={ariaLabel}
      defaultValue={value}
      className={`block w-full min-w-0 border-b border-dotted border-slate-400 bg-transparent text-inherit outline-none focus:border-blue-500 focus:bg-yellow-50 print:appearance-none print:border-0 print:bg-transparent print:p-0 print:shadow-none ${className}`}
      style={style}
    />
  );
}

function formatShipDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;

  const year = `${d.getFullYear()}年`;
  const monthDay = `${d.getMonth() + 1}月${d.getDate()}日`;
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");

  return `${year}\n${monthDay}\n${hours}:${minutes}`;
}

function formatDesiredDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = parseLocalDate(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function ShipmentPrintView({
  filteredShipments,
  availableShipDates,
  filterPrintDate,
  onChangeFilterPrintDate,
  onBack,
}: {
  filteredShipments: ShipmentItem[];
  availableShipDates: string[];
  filterPrintDate: string;
  onChangeFilterPrintDate: (date: string) => void;
  onBack: () => void;
}) {
  const pGroups: Record<string, ShipmentPrintGroup> = {};

  filteredShipments.forEach((s) => {
    const parts = s.order_id.split("-");
    const oPrefix = parts.length > 3 ? parts.slice(0, 3).join("-") : s.order_id;
    const shipDateOnly = s.ship_date.split("T")[0];
    const groupKey = s.orders?.customer_order_no
      ? `${s.orders.customer_order_no}_${shipDateOnly}`
      : `${oPrefix}_${shipDateOnly}`;

    if (!pGroups[groupKey]) {
      pGroups[groupKey] = {
        customerName: s.orders?.customers?.name || "",
        customerOrderNo: s.orders?.customer_order_no || "",
        shipDate: s.ship_date,
        desiredShipDate: s.orders?.desired_ship_date || "",
        shipments: [],
      };
    }
    pGroups[groupKey].shipments.push(s);
  });

  const printChunks: ShipmentPrintTicket[] = [];
  Object.entries(pGroups).forEach(([groupKey, group]) => {
    const products: Record<
      string,
      { productId: string; name: string; variant: string; lots: ShipmentItem[] }
    > = {};
    group.shipments.forEach((s) => {
      const productId = s.orders?.product_id || "";
      if (!products[productId]) {
        products[productId] = {
          productId,
          name: s.orders?.products?.name || "",
          variant: s.orders?.products?.variant_name || "",
          lots: [],
        };
      }
      products[productId].lots.push(s);
    });

    const rows = Object.values(products).flatMap((product) => {
      const productRows: ShipmentPrintRow[] = [];
      for (let i = 0; i < product.lots.length; i += 2) {
        const lots = product.lots.slice(i, i + 2);
        productRows.push({
          ...product,
          lots,
          qtyCs: lots.reduce((total, shipment) => total + shipment.qty_cs, 0),
          qtyPiece: lots.reduce((total, shipment) => total + shipment.qty_piece, 0),
        });
      }
      return productRows;
    });

    for (let i = 0; i < rows.length; i += 10) {
      printChunks.push({
        ...group,
        key: `${groupKey}_${i / 10}`,
        rows: rows.slice(i, i + 10),
      });
    }
  });

  const itemsPerPage = 3;
  const pagesCount = Math.max(1, Math.ceil(printChunks.length / itemsPerPage));
  const chunkedPages: Array<Array<ShipmentPrintTicket | null>> = [];

  for (let p = 0; p < pagesCount; p++) {
    const pageChunks: Array<ShipmentPrintTicket | null> = [];
    for (let i = 0; i < itemsPerPage; i++) {
      pageChunks.push(printChunks[p * itemsPerPage + i] || null);
    }
    chunkedPages.push(pageChunks);
  }

  return (
    <div className="bg-slate-200 min-h-screen py-8 print:p-0 print:bg-white flex flex-col items-center">
      <style
        dangerouslySetInnerHTML={{
          __html: `@media print { header, nav { display: none !important; } main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; background: white !important; } @page { size: A4 portrait; margin: 8mm; } body { background-color: white !important; color: black !important; } .print-hide { display: none !important; } .page-break { page-break-after: always; } }`,
        }}
      />

      <div className="w-[210mm] print:w-full flex justify-between items-center mb-4 print-hide gap-4">
        <Button
          variant="outline"
          onClick={onBack}
          className="bg-white text-slate-700 font-bold border-slate-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> 戻る
        </Button>

        <span className="text-xs text-slate-600">
          管理票の入力内容は印刷用のみで、出荷実績・在庫には反映されません。
        </span>

        <div className="flex items-center gap-3 bg-white px-3 py-1.5 rounded-lg border border-slate-300 shadow-sm flex-1 max-w-sm justify-between">
          <span className="text-xs font-bold text-slate-500 whitespace-nowrap">
            出荷日の選択:
          </span>
          <select
            value={filterPrintDate}
            onChange={(e) => onChangeFilterPrintDate(e.target.value)}
            className="text-xs font-bold p-1 border rounded bg-white text-slate-800 focus:outline-none cursor-pointer w-full ml-2"
          >
            <option value="">すべての出荷実績（直近）</option>
            {availableShipDates.map((d) => (
              <option key={d} value={d}>
                {parseLocalDate(d).toLocaleDateString("ja-JP")} の出荷実績
              </option>
            ))}
          </select>
        </div>

        <Button
          onClick={() => window.print()}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg"
        >
          <Printer className="h-5 w-5 mr-2" /> 印刷する (PDFに保存)
        </Button>
      </div>

      {chunkedPages.map((pageChunks, pageIdx) => (
        <div
          key={pageIdx}
          className={`w-[210mm] h-[297mm] bg-white p-6 print:p-0 shadow-xl print:shadow-none text-black font-sans box-border flex flex-col justify-between ${
            pageIdx < chunkedPages.length - 1 ? "page-break mb-8 print:mb-0" : ""
          }`}
        >
          {pageChunks.map((group, gIdx) => {
            const rows = group?.rows || [];
            const shipNotes = group?.customerOrderNo ? `発注№: ${group.customerOrderNo}` : "";

            return (
              <div
                key={group?.key || gIdx}
                className="flex-1 flex flex-col justify-between relative overflow-hidden py-1 border-b last:border-b-0 border-dashed border-slate-300"
              >
                <div className="relative flex justify-end items-end shrink-0">
                  <h1 className="absolute left-[45%] -translate-x-1/2 text-2xl font-bold tracking-[0.4em] whitespace-nowrap">
                    出 荷 管 理 票
                  </h1>
                  <table className="border-collapse border border-black text-center text-[7px] leading-tight w-48 shrink-0">
                    <tbody>
                      <tr>
                        <th className="border border-black px-1 py-0.5 font-medium bg-slate-50 w-24">
                          ワークセンターやまびこ
                        </th>
                        <th className="border border-black px-1 py-0.5 font-medium bg-slate-50 w-10">
                          制定日
                        </th>
                        <td className="border border-black px-1 py-0.5 font-bold w-16">
                          2021/4/1
                        </td>
                      </tr>
                      <tr>
                        <th className="border border-black px-1 py-0.5 font-medium bg-slate-50">
                          文章No.　　YO-29
                        </th>
                        <th className="border border-black px-1 py-0.5 font-medium bg-slate-50">
                          改定日
                        </th>
                        <td className="border border-black px-1 py-0.5 font-bold">-</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <table className="w-full border-collapse border-2 border-black text-[10px] my-1 shrink-0">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="border border-black py-0.5 w-[12%] font-medium">出荷日</th>
                      <th className="border border-black py-0.5 w-[12%] font-medium">着予定日</th>
                      <th className="border border-black py-0.5 w-[56%] font-medium">出荷先</th>
                      <th className="border border-black py-0.5 w-[10%] font-medium">施設長</th>
                      <th className="border border-black py-0.5 w-[10%] font-medium">担当</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ height: "18mm" }}>
                      <td className="border border-black text-center font-bold text-[15px] leading-tight py-1">
                        {group && (
                          <div className="flex h-full flex-col justify-center">
                            {formatShipDate(group.shipDate)
                              .split("\n")
                              .map((line, index) => (
                                <PrintInput
                                  key={index}
                                  value={line}
                                  ariaLabel={`出荷日 ${index + 1}段目`}
                                  className="border-0 text-center leading-tight"
                                />
                              ))}
                          </div>
                        )}
                      </td>
                      <td className="border border-black text-center font-bold text-[15px] leading-tight py-1">
                        {group && (
                          <PrintInput
                            value={formatDesiredDate(group.desiredShipDate)}
                            ariaLabel="着予定日"
                            className="text-center"
                          />
                        )}
                      </td>
                      <td className="border border-black px-2.5 font-black tracking-wide leading-tight align-middle">
                        <div style={{ containerType: "inline-size", width: "100%" }}>
                          <div className="whitespace-nowrap overflow-hidden">
                            {group && (
                              <PrintInput
                                value={group.customerName}
                                ariaLabel="出荷先"
                                className="border-0 text-left font-black tracking-wide"
                                style={{
                                  fontSize: `min(25px, 100cqi / ${Math.max(group.customerName.length, 1)})`,
                                }}
                              />
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="border border-black"></td>
                      <td className="border border-black"></td>
                    </tr>
                  </tbody>
                </table>

                <table className="w-full border-collapse border-2 border-black text-[9px] flex-1 table-fixed">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="border border-black py-0.5 w-[10%] font-medium">注番</th>
                      <th className="border border-black py-0.5 w-[20%] font-medium">出荷種類</th>
                      <th className="border border-black py-0.5 w-[10%] font-medium">出荷数</th>
                      <th className="border border-black py-0.5 w-[15%] font-medium">LotNo.</th>
                      <th className="border border-black py-0.5 w-[10%] font-medium">数量</th>
                      <th className="border border-black py-0.5 w-[15%] font-medium">LotNo.</th>
                      <th className="border border-black py-0.5 w-[10%] font-medium">数量</th>
                      <th className="border border-black py-0.5 w-[10%] font-medium text-[8px] leading-tight">
                        数量確認欄
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 10 }).map((_, i) => {
                      const row = rows[i];
                      const lot1 = row?.lots[0];
                      const lot2 = row?.lots[1];

                      const productId = row ? row.productId : "";
                      const productName = row ? row.variant || row.name : "";
                      const displayType = productId ? `${productId}（${productName}）` : productName;
                      const rowQuantity = row
                        ? formatShipmentQuantity(row.qtyCs, row.qtyPiece)
                        : "";

                      return (
                        <tr key={i} className="h-3.5">
                          <td className="border border-black text-center font-bold text-[8px] px-0.5 truncate overflow-hidden whitespace-nowrap">
                            <PrintInput
                              value={i === 0 && group ? group.customerOrderNo : ""}
                              ariaLabel={`注番 ${i + 1}行目`}
                              className="text-center font-bold"
                            />
                          </td>
                          <td className="border border-black px-1 font-bold text-[9px] truncate overflow-hidden whitespace-nowrap">
                            <PrintInput
                              value={displayType}
                              ariaLabel={`出荷種類 ${i + 1}行目`}
                              className="font-bold"
                            />
                          </td>
                          <td className="border border-black text-right pr-4 font-bold relative text-[9px] h-3.5 py-0">
                            <PrintInput
                              value={rowQuantity}
                              ariaLabel={`出荷数 ${i + 1}行目`}
                              className="text-right font-bold"
                            />
                          </td>
                          <td className="border border-black text-center font-bold text-[8px] tracking-wider truncate overflow-hidden">
                            <PrintInput
                              value={lot1?.lot_code || ""}
                              ariaLabel={`LotNo 1 ${i + 1}行目`}
                              className="text-center font-bold tracking-wider"
                            />
                          </td>
                          <td className="border border-black text-right pr-4 font-bold relative text-[9px] h-3.5 py-0">
                            <PrintInput
                              value={
                                lot1
                                  ? formatShipmentQuantity(lot1.qty_cs, lot1.qty_piece)
                                  : ""
                              }
                              ariaLabel={`Lot数量 1 ${i + 1}行目`}
                              className="text-right font-bold"
                            />
                          </td>
                          <td className="border border-black text-center font-bold text-[8px] tracking-wider truncate overflow-hidden">
                            <PrintInput
                              value={lot2?.lot_code || ""}
                              ariaLabel={`LotNo 2 ${i + 1}行目`}
                              className="text-center font-bold tracking-wider"
                            />
                          </td>
                          <td className="border border-black text-right pr-4 font-bold relative text-[9px] h-3.5 py-0">
                            <PrintInput
                              value={
                                lot2
                                  ? formatShipmentQuantity(lot2.qty_cs, lot2.qty_piece)
                                  : ""
                              }
                              ariaLabel={`Lot数量 2 ${i + 1}行目`}
                              className="text-right font-bold"
                            />
                          </td>
                          <td className="border border-black relative text-right pr-4 h-3.5 py-0 bg-slate-50/50 print:bg-transparent">
                            <PrintInput
                              value={rowQuantity}
                              ariaLabel={`数量確認欄 ${i + 1}行目`}
                              className="text-right font-bold"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="border border-black border-t-0 p-1 flex h-6 text-[8px] shrink-0">
                  <span className="font-bold mr-2 shrink-0">備考</span>
                  <PrintInput value={shipNotes} ariaLabel="備考" className="text-slate-700" />
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

