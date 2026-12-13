"use client";

import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Edit,
  Factory,
  Flag,
  Loader2,
  Play,
  Printer,
  Truck,
} from "lucide-react";
import { pcsToDisplay } from "@/lib/bom-calculator";
import type {
  ProductionEvent,
  ProductionOrder,
  ProductionPlan,
} from "@/components/production/types";

function PlusIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

export function ProductionCalendarView({
  canEdit,
  calendarMonth,
  setCalendarMonth,
  calendarPlans,
  calendarOrders,
  calendarEvents,
  monthlyNote,
  setMonthlyNote,
  isSavingNote,
  onSaveMonthlyNote,
  onBackToList,
  onOpenEventDialog,
  onOpenOrdersModal,
  onOpenEditDialog,
}: {
  canEdit: boolean;
  calendarMonth: Date;
  setCalendarMonth: (d: Date) => void;
  calendarPlans: ProductionPlan[];
  calendarOrders: ProductionOrder[];
  calendarEvents: ProductionEvent[];
  monthlyNote: string;
  setMonthlyNote: (note: string) => void;
  isSavingNote: boolean;
  onSaveMonthlyNote: () => void;
  onBackToList: () => void;
  onOpenEventDialog: (e: React.MouseEvent, ev?: ProductionEvent, dateStr?: string) => void;
  onOpenOrdersModal: (e: React.MouseEvent, dateStr: string) => void;
  onOpenEditDialog: (e: React.MouseEvent, plan: ProductionPlan) => void;
}) {
  const currentYear = calendarMonth.getFullYear();
  const monthIndex = calendarMonth.getMonth();
  const currentMonthStr = String(monthIndex + 1).padStart(2, "0");
  const todayStr = new Date().toLocaleDateString("ja-JP");

  const firstDay = new Date(currentYear, monthIndex, 1).getDay();
  const daysInMonth = new Date(currentYear, monthIndex + 1, 0).getDate();
  const blanks: Array<number | null> = Array(firstDay).fill(null);
  const days: Array<number | null> = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const totalSlots = blanks.length + days.length;
  const trailingBlanks: Array<number | null> = Array(
    Math.ceil(totalSlots / 7) * 7 - totalSlots,
  ).fill(null);
  const daysArray = [...blanks, ...days, ...trailingBlanks];

  return (
    <div className="bg-white min-h-screen print:p-0 print:m-0 -mx-4 px-4 md:mx-0 md:px-0 pt-4 md:pt-0">
      <style
        dangerouslySetInnerHTML={{
          __html: `@media print { header, nav { display: none !important; } main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; } @page { size: landscape; margin: 10mm; } body { background-color: white !important; } }`,
        }}
      />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 print:hidden bg-slate-50 p-4 rounded-lg border shadow-sm">
        <Button variant="outline" onClick={onBackToList} className="gap-2">
          <ArrowLeft className="h-4 w-4" />{" "}
          <span className="hidden sm:inline">計画入力へ戻る</span>
          <span className="sm:hidden">戻る</span>
        </Button>

        <div className="flex items-center justify-center gap-4 w-full md:w-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCalendarMonth(new Date(currentYear, monthIndex - 1, 1))}
          >
            <ChevronLeft className="h-6 w-6" />
          </Button>
          <h2 className="text-xl font-bold text-slate-800 w-32 text-center">
            {currentYear}年 {currentMonthStr}月
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCalendarMonth(new Date(currentYear, monthIndex + 1, 1))}
          >
            <ChevronRight className="h-6 w-6" />
          </Button>
        </div>

        <div className="flex gap-2 w-full md:w-auto justify-end">
          {canEdit && (
            <Button
              onClick={(e) => onOpenEventDialog(e)}
              className="bg-slate-700 hover:bg-slate-800 text-white gap-1 font-bold shadow-sm flex-1 md:flex-none"
            >
              <Flag className="h-4 w-4" /> イベント
              <span className="hidden sm:inline">登録</span>
            </Button>
          )}
          <Button
            onClick={() => window.print()}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-1 font-bold shadow-sm flex-1 md:flex-none"
          >
            <Printer className="h-4 w-4" /> 印刷
          </Button>
        </div>
      </div>

      <div className="hidden print:flex justify-between items-end mb-3 border-b-2 border-black pb-2">
        <div className="text-2xl font-black">
          製造・出荷スケジュール表 ({currentYear}年 {currentMonthStr}月)
        </div>
        <div className="text-sm font-bold text-slate-800">更新日: {todayStr}</div>
      </div>

      <div className="border border-slate-300 rounded-lg md:rounded-sm overflow-hidden print:border-black print:border-2 flex flex-col">
        <div className="hidden md:block print:block">
          <div className="grid grid-cols-7 bg-slate-100 print:bg-gray-100 border-b border-slate-300 print:border-black">
            {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
              <div
                key={d}
                className={`p-2 text-center font-bold text-sm border-r border-slate-300 print:border-black last:border-r-0 ${
                  i === 0
                    ? "text-red-600"
                    : i === 6
                      ? "text-blue-600"
                      : "text-slate-700 print:text-black"
                }`}
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {daysArray.map((day, idx) => {
              const dateStr = day
                ? `${currentYear}-${currentMonthStr}-${String(day).padStart(2, "0")}`
                : null;
              const dayPlans = dateStr
                ? calendarPlans.filter((p) => p.production_date === dateStr)
                : [];
              const dayOrders = dateStr
                ? calendarOrders.filter((o) => o.planned_ship_date === dateStr)
                : [];
              const dayEvents = dateStr
                ? calendarEvents.filter((e) => e.event_date === dateStr)
                : [];

              return (
                <div
                  key={idx}
                  className={`min-h-35 print:min-h-25 border-b border-slate-300 print:border-black p-1 ${
                    idx % 7 !== 6 ? "border-r print:border-black" : ""
                  } ${!day ? "bg-slate-50 print:bg-white" : "bg-white"}`}
                >
                  {day && (
                    <>
                      <div className="flex justify-between items-start mb-1">
                        <div
                          onClick={(e) =>
                            canEdit && onOpenEventDialog(e, undefined, dateStr ?? undefined)
                          }
                          className={`print:hidden p-0.5 ${
                            canEdit
                              ? "text-slate-300 hover:text-blue-500 cursor-pointer"
                              : "text-transparent"
                          }`}
                        >
                          <PlusIcon />
                        </div>
                        <div
                          className={`text-right font-bold text-sm ${
                            idx % 7 === 0
                              ? "text-red-600"
                              : idx % 7 === 6
                                ? "text-blue-600"
                                : "text-slate-700 print:text-black"
                          }`}
                        >
                          {day}
                        </div>
                      </div>

                      <div className="space-y-1.5 print:space-y-1">
                        {dayEvents.map((ev) => (
                          <div
                            key={ev.id}
                            onClick={(e) => canEdit && onOpenEventDialog(e, ev)}
                            className={`bg-slate-100 border border-slate-300 rounded p-1.5 print:p-1 print:border-black text-xs leading-tight wrap-break-word relative group ${
                              canEdit ? "cursor-pointer hover:bg-slate-200" : ""
                            }`}
                          >
                            {canEdit && (
                              <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity print:hidden text-slate-400">
                                <Edit className="h-3 w-3" />
                              </div>
                            )}
                            <div className="font-bold text-slate-800 print:text-black flex items-start gap-1">
                              <Flag className="w-3 h-3 text-slate-500 mt-0.5 shrink-0" />
                              {ev.title}
                            </div>
                            {ev.notes && (
                              <div className="text-[10px] text-slate-600 print:text-black mt-0.5 ml-4 italic">
                                {ev.notes}
                              </div>
                            )}
                          </div>
                        ))}

                        {dayOrders.length > 0 && dateStr && (
                          <div
                            onClick={(e) => onOpenOrdersModal(e, dateStr)}
                            className="bg-purple-100 border border-purple-300 rounded px-2 py-1 print:p-1 print:border-black text-xs font-bold text-purple-800 print:text-black flex items-center justify-between shadow-sm cursor-pointer hover:bg-purple-200 transition-colors"
                          >
                            <span className="flex items-center gap-1">
                              <Truck className="w-3.5 h-3.5" /> 出荷
                            </span>
                            <span className="text-[10px] bg-white px-1.5 rounded-sm">
                              {new Set(dayOrders.map((o) => o.customers?.name)).size}件
                            </span>
                          </div>
                        )}

                        {dayPlans.map((plan) => {
                          let cardColor = "bg-blue-50 border-blue-200";
                          if (plan.status === "in_progress")
                            cardColor = "bg-amber-50 border-amber-300";
                          if (plan.status === "completed")
                            cardColor = "bg-green-50 border-green-300";

                          const unitPerCs = plan.products?.unit_per_cs || 24;
                          const isCompleted = plan.status === "completed";
                          const totalPcs = isCompleted
                            ? (plan.actual_cs !== undefined && plan.actual_cs !== null
                                ? plan.actual_cs
                                : plan.planned_cs) *
                                unitPerCs +
                              (plan.actual_piece || 0) * 2
                            : plan.planned_units || plan.planned_cs * unitPerCs;
                          const { cs: displayCs, p: displayP } = pcsToDisplay(totalPcs, unitPerCs);

                          return (
                            <div
                              key={plan.id}
                              onClick={(e) => canEdit && onOpenEditDialog(e, plan)}
                              className={`${cardColor} border rounded p-1.5 print:p-1 print:border-black print:bg-white text-xs leading-tight wrap-break-word relative group ${
                                canEdit ? "cursor-pointer hover:shadow-md transition-shadow" : ""
                              }`}
                            >
                              {canEdit && (
                                <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity print:hidden text-slate-400">
                                  <Edit className="h-3 w-3" />
                                </div>
                              )}
                              <div className="flex items-center gap-1 text-[10px] text-blue-700 font-bold mb-0.5">
                                <Factory className="w-3 h-3" />{" "}
                                {isCompleted ? "製造実績" : "製造予定"}
                              </div>
                              <div className="font-bold text-slate-800 print:text-black pr-3">
                                {plan.products?.name}
                              </div>
                              <div className="text-slate-600 print:text-black mb-0.5">
                                {plan.products?.variant_name}
                              </div>
                              <div className="font-black text-slate-900 print:text-black">
                                {displayCs} <span className="font-normal text-[10px]">c/s</span>
                                {isCompleted && displayP > 0 && (
                                  <span className="ml-1">
                                    {displayP} <span className="font-normal text-[10px]">p</span>
                                  </span>
                                )}
                                {!isCompleted && (
                                  <span className="text-slate-600 font-normal ml-1">
                                    ({plan.production_kg}kg)
                                  </span>
                                )}
                              </div>
                              {plan.notes && (
                                <div className="mt-1 pt-1 border-t border-slate-200 print:border-black text-[10px] text-slate-700 print:text-black italic wrap-break-word">
                                  {plan.notes}
                                </div>
                              )}

                              <div className="mt-1 flex justify-end print:hidden">
                                {plan.status === "planned" && (
                                  <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 rounded font-bold">
                                    計画
                                  </span>
                                )}
                                {plan.status === "in_progress" && (
                                  <span className="text-[10px] bg-amber-500 text-white px-1.5 rounded font-bold flex items-center gap-0.5">
                                    <Play className="h-2 w-2" /> 製造中
                                  </span>
                                )}
                                {plan.status === "completed" && (
                                  <span className="text-[10px] bg-green-600 text-white px-1.5 rounded font-bold flex items-center gap-0.5">
                                    <CheckCircle className="h-2 w-2" /> 完了
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="block md:hidden print:hidden divide-y divide-slate-200 bg-slate-50 flex-1">
          {daysArray
            .filter((d): d is number => d !== null)
            .map((day) => {
              const dateStr = `${currentYear}-${currentMonthStr}-${String(day).padStart(2, "0")}`;
              const dObj = new Date(currentYear, monthIndex, day);
              const dow = dObj.getDay();
              const dowStr = ["日", "月", "火", "水", "木", "金", "土"][dow];
              const dowColor =
                dow === 0 ? "text-red-600" : dow === 6 ? "text-blue-600" : "text-slate-700";

              const dayPlans = calendarPlans.filter((p) => p.production_date === dateStr);
              const dayOrders = calendarOrders.filter((o) => o.planned_ship_date === dateStr);
              const dayEvents = calendarEvents.filter((e) => e.event_date === dateStr);
              const hasAnyEvent =
                dayPlans.length > 0 || dayOrders.length > 0 || dayEvents.length > 0;

              return (
                <div
                  key={day}
                  className={`flex p-3 ${
                    dow === 0 ? "bg-red-50/30" : dow === 6 ? "bg-blue-50/30" : "bg-white"
                  }`}
                >
                  <div className="w-12 shrink-0 flex flex-col items-center pt-1 border-r border-slate-100 mr-3 pr-1">
                    <span className={`text-xl font-black leading-none ${dowColor}`}>{day}</span>
                    <span className={`text-[10px] mt-1 font-bold ${dowColor}`}>{dowStr}</span>
                    {canEdit && (
                      <div
                        onClick={(e) => onOpenEventDialog(e, undefined, dateStr)}
                        className="mt-3 text-slate-400 hover:text-blue-500 hover:bg-slate-100 cursor-pointer p-1.5 rounded-full border shadow-sm bg-white"
                      >
                        <PlusIcon />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2.5 py-1 min-h-12">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => canEdit && onOpenEventDialog(e, ev)}
                        className={`bg-slate-100 border border-slate-300 rounded p-2 text-xs relative group shadow-sm ${
                          canEdit ? "cursor-pointer hover:bg-slate-200" : ""
                        }`}
                      >
                        <div className="font-bold text-slate-800 flex items-start gap-1.5 text-sm">
                          <Flag className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                          {ev.title}
                        </div>
                        {ev.notes && (
                          <div className="text-[11px] text-slate-600 mt-1.5 ml-5 italic bg-white/50 p-1.5 rounded border border-slate-200">
                            {ev.notes}
                          </div>
                        )}
                      </div>
                    ))}

                    {dayOrders.length > 0 && (
                      <div
                        onClick={(e) => onOpenOrdersModal(e, dateStr)}
                        className="bg-purple-100 border border-purple-300 rounded px-3 py-2 text-sm font-bold text-purple-800 flex items-center justify-between shadow-sm cursor-pointer hover:bg-purple-200 transition-colors"
                      >
                        <span className="flex items-center gap-1.5">
                          <Truck className="w-4 h-4" /> 出荷
                        </span>
                        <span className="text-xs bg-white px-2 py-0.5 rounded-sm">
                          {new Set(dayOrders.map((o) => o.customers?.name)).size} 件の予定
                        </span>
                      </div>
                    )}

                    {dayPlans.map((plan) => {
                      let cardColor = "bg-blue-50 border-blue-200";
                      if (plan.status === "in_progress")
                        cardColor = "bg-amber-50 border-amber-300";
                      if (plan.status === "completed")
                        cardColor = "bg-green-50 border-green-300";

                      const unitPerCs = plan.products?.unit_per_cs || 24;
                      const isCompleted = plan.status === "completed";
                      const totalPcs = isCompleted
                        ? (plan.actual_cs !== undefined && plan.actual_cs !== null
                            ? plan.actual_cs
                            : plan.planned_cs) *
                            unitPerCs +
                          (plan.actual_piece || 0) * 2
                        : plan.planned_units || plan.planned_cs * unitPerCs;
                      const { cs: displayCs, p: displayP } = pcsToDisplay(totalPcs, unitPerCs);

                      return (
                        <div
                          key={plan.id}
                          onClick={(e) => canEdit && onOpenEditDialog(e, plan)}
                          className={`${cardColor} border rounded p-2.5 text-xs shadow-sm relative group ${
                            canEdit ? "cursor-pointer" : ""
                          }`}
                        >
                          <div className="flex justify-between items-start mb-1.5 border-b border-white/40 pb-1.5">
                            <div className="flex items-center gap-1 text-[10px] text-blue-800 font-bold">
                              <Factory className="w-3.5 h-3.5" />{" "}
                              {isCompleted ? "製造実績" : "製造予定"}
                            </div>
                            {plan.status === "planned" && (
                              <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 rounded font-bold">
                                計画
                              </span>
                            )}
                            {plan.status === "in_progress" && (
                              <span className="text-[10px] bg-amber-500 text-white px-1.5 rounded font-bold flex items-center gap-0.5">
                                <Play className="h-2.5 w-2.5" /> 製造中
                              </span>
                            )}
                            {plan.status === "completed" && (
                              <span className="text-[10px] bg-green-600 text-white px-1.5 rounded font-bold flex items-center gap-0.5">
                                <CheckCircle className="h-2.5 w-2.5" /> 完了
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-slate-800 text-sm">
                            {plan.products?.name}{" "}
                            <span className="text-slate-500 font-normal text-xs">
                              ({plan.products?.variant_name})
                            </span>
                          </div>
                          <div className="flex justify-between items-end mt-2 pt-1.5">
                            <div className="text-slate-600 italic truncate max-w-[50%]">
                              {plan.notes || ""}
                            </div>
                            <div className="font-black text-slate-900 text-lg">
                              {displayCs}{" "}
                              <span className="font-normal text-[10px] text-slate-500">c/s</span>
                              {isCompleted && displayP > 0 && (
                                <span className="font-black text-slate-900 text-lg ml-1">
                                  {displayP}{" "}
                                  <span className="font-normal text-[10px] text-slate-500">p</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {!hasAnyEvent && (
                      <div className="text-xs text-slate-400 flex h-full items-center justify-center font-medium border border-dashed rounded-lg py-4 bg-slate-50/50">
                        予定なし
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
        </div>

        <div className="bg-slate-100 print:bg-white border-t border-slate-300 print:border-black p-4 flex flex-col gap-2 shrink-0">
          <div className="text-sm font-bold text-slate-700 print:text-black flex items-center justify-between">
            <span>{currentMonthStr}月の備考・連絡事項</span>
            {isSavingNote && (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600 print:hidden" />
            )}
          </div>
          {canEdit ? (
            <textarea
              value={monthlyNote}
              onChange={(e) => setMonthlyNote(e.target.value)}
              onBlur={onSaveMonthlyNote}
              placeholder="クリックして今月の特記事項を入力...（入力後に別の場所をクリックすると自動保存されます）"
              className="w-full bg-white print:border-none print:shadow-none p-3 border border-slate-300 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-15"
            />
          ) : (
            <div className="w-full bg-white print:border-none print:shadow-none p-3 border border-slate-300 rounded-md text-sm min-h-15 whitespace-pre-wrap">
              {monthlyNote || <span className="text-slate-400">備考なし</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

