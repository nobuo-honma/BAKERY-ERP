"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTodayString, normalizeDateStr, parseLocalDate } from "@/lib/date-utils";
import { pcsToDisplay } from "@/lib/bom-calculator";
import type { OrderGroup } from "@/components/orders/types";

function formatDocumentDate(value?: string | null): string {
  const date = normalizeDateStr(value);
  if (!date) return "";
  const parsed = parseLocalDate(date);
  return `${parsed.getFullYear()}年${parsed.getMonth() + 1}月${parsed.getDate()}日`;
}

export function OrderConfirmationPrintView({
  group,
  onBack,
}: {
  group: OrderGroup;
  onBack: () => void;
}) {
  const totals = group.items.reduce(
    (sum, item) => {
      const { cs, p } = pcsToDisplay(
        item.quantity,
        item.products?.unit_per_cs || 24,
      );
      return { cs: sum.cs + cs, p: sum.p + p };
    },
    { cs: 0, p: 0 },
  );
  const orderNumber = group.customerOrderNo || group.groupId.slice(-8).toUpperCase();
  const remarks = group.items
    .filter((item) => item.remarks?.trim())
    .map((item) => `${item.products?.name || "製品"}: ${item.remarks?.trim()}`);

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:min-h-0 print:bg-white print:p-0">
      <style>{`
        @media print {
          header, nav { display: none !important; }
          main { max-width: 100% !important; margin: 0 !important; padding: 0 !important; }
          @page { size: A4 portrait; margin: 12mm; }
          .order-confirmation-print-controls { display: none !important; }
          .order-confirmation-table tr { break-inside: avoid; }
        }
      `}</style>
      <div className="order-confirmation-print-controls mx-auto mb-4 flex w-[210mm] justify-between">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          受注一覧へ戻る
        </Button>
        <Button onClick={() => window.print()} className="bg-blue-600 text-white hover:bg-blue-700">
          <Printer className="mr-2 h-4 w-4" />
          印刷する（PDFに保存）
        </Button>
      </div>
      <article className="mx-auto min-h-[297mm] w-[210mm] bg-white px-12 py-10 text-black shadow-xl print:min-h-0 print:w-full print:p-0 print:shadow-none">
        <div className="mb-8 border-t-4 border-black pt-4">
          <div className="flex items-start justify-between gap-6">
            <h1 className="text-3xl font-bold tracking-[0.35em]">受注確認書</h1>
            <dl className="space-y-1 text-right text-xs">
              <div className="flex justify-end gap-6">
                <dt>受注番号：</dt>
                <dd>{orderNumber}</dd>
              </div>
              <div className="flex justify-end gap-6">
                <dt>発行日：</dt>
                <dd>{formatDocumentDate(getTodayString())}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mb-6 flex min-h-32 justify-between gap-8">
          <div className="flex-1 pt-2">
            <div className="text-xl font-bold">
              {group.customerName}
              {group.customerContactName ? ` ${group.customerContactName} 様` : " 御中"}
            </div>
            <div className="mt-4 text-sm leading-6">
              {group.customerPostalCode && <div>〒{group.customerPostalCode}</div>}
              {group.customerAddress && <div>{group.customerAddress}</div>}
              {group.customerPhone && <div>TEL：{group.customerPhone}</div>}
              {group.customerFax && <div>FAX：{group.customerFax}</div>}
            </div>
          </div>
          <div className="w-64 text-sm leading-6">
            <div className="font-bold">社会福祉法人 小樽高島福祉会</div>
            <div>ワークセンター・やまびこ</div>
            <div className="mt-2">担当：本間</div>
            <div>TEL：0134-21-0011</div>
            <div>FAX：0134-21-0022</div>
          </div>
        </div>

        <div className="mb-5 text-sm">
          <div className="mb-4 flex gap-2">
            <span className="font-bold">件名：</span>
            <span>受注内容のご確認</span>
          </div>
          <p>下記の通り、ご注文を承りました。</p>
        </div>

        <div className="mb-5 flex items-center justify-between border-b-2 border-black pb-2">
          <span className="text-lg font-bold">総出荷数：</span>
          <span className="text-2xl font-black">
            {totals.cs}c/s{totals.p > 0 ? `・${totals.p}p` : ""}
          </span>
        </div>

        <table className="order-confirmation-table w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-600 text-white print:bg-slate-600">
              <th className="w-[23%] border border-slate-700 px-2 py-2">製品名</th>
              <th className="w-[19%] border border-slate-700 px-2 py-2">種類</th>
              <th className="w-[12%] border border-slate-700 px-2 py-2">数量</th>
              <th className="w-[9%] border border-slate-700 px-2 py-2">単位</th>
              <th className="w-[19%] border border-slate-700 px-2 py-2">出荷予定日</th>
              <th className="w-[18%] border border-slate-700 px-2 py-2">着日</th>
            </tr>
          </thead>
          <tbody>
            {group.items.map((item, index) => {
              const { cs, p } = pcsToDisplay(
                item.quantity,
                item.products?.unit_per_cs || 24,
              );
              return (
                <tr key={item.id} className={index % 2 === 1 ? "bg-slate-100" : "bg-white"}>
                  <td className="border border-slate-300 px-2 py-2 font-semibold">
                    {item.products?.name || "製品名未設定"}
                  </td>
                  <td className="border border-slate-300 px-2 py-2">
                    {item.products?.variant_name || ""}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 text-right">
                    {cs}
                    {p > 0 ? `・${p}` : ""}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 text-center">
                    {p > 0 ? "c/s・p" : "c/s"}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 text-center">
                    {formatDocumentDate(item.planned_ship_date)}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 text-center">
                    {formatDocumentDate(item.desired_ship_date)}
                  </td>
                </tr>
              );
            })}
            {Array.from({ length: Math.max(0, 8 - group.items.length) }).map((_, index) => (
              <tr key={`empty-${index}`} className="h-8 even:bg-slate-100">
                {Array.from({ length: 6 }).map((__, cellIndex) => (
                  <td key={cellIndex} className="border border-slate-300 px-2 py-2" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-12 border-t-2 border-slate-700">
          <div className="bg-slate-600 px-4 py-2 font-bold text-white print:bg-slate-600">備考</div>
          <div className="min-h-24 whitespace-pre-wrap border-b-2 border-black px-3 py-3 text-sm">
            {remarks.join("\n")}
          </div>
        </div>
      </article>
    </div>
  );
}
