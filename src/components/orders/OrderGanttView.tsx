"use client";

import { Fragment, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, ChevronLeft, ChevronRight, Truck } from "lucide-react";
import { pcsToDisplay } from "@/lib/bom-calculator";
import { formatDateYMD, formatShortMD, getMonday, parseLocalDate } from "@/lib/date-utils";
import type { OrderGroup, ProductionDateEntry } from "@/components/orders/types";

const PHASE_COLORS = [
  { bg: "bg-sky-100/90", text: "text-sky-950", border: "border-sky-200" },
  { bg: "bg-rose-100/90", text: "text-rose-950", border: "border-rose-200" },
  { bg: "bg-emerald-100/90", text: "text-emerald-950", border: "border-emerald-200" },
];

export function OrderGanttView({
  orderGroups,
  productionDates,
  loading,
  canEdit,
  ganttStartDate,
  setGanttStartDate,
  ganttWeeks,
  setGanttWeeks,
  onEditGroup,
}: {
  orderGroups: OrderGroup[];
  productionDates: Record<string, ProductionDateEntry[]>;
  loading: boolean;
  canEdit: boolean;
  ganttStartDate: string;
  setGanttStartDate: (val: string) => void;
  ganttWeeks: number;
  setGanttWeeks: (weeks: number) => void;
  onEditGroup: (group: OrderGroup) => void;
}) {
  const ganttTimeline = useMemo(() => {
    const start = parseLocalDate(ganttStartDate);
    const totalDays = ganttWeeks * 7;
    const days: {
      date: Date;
      ymd: string;
      dayNum: number;
      dowLabel: string;
      isWeekend: boolean;
      isToday: boolean;
    }[] = [];
    const weeks: { label: string; days: typeof days }[] = [];
    const todayYmd = formatDateYMD(new Date());
    const dowNames = ["日", "月", "火", "水", "木", "金", "土"];

    for (let i = 0; i < totalDays; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const ymd = formatDateYMD(d);
      const dow = d.getDay();
      days.push({
        date: d,
        ymd,
        dayNum: d.getDate(),
        dowLabel: dowNames[dow],
        isWeekend: dow === 0 || dow === 6,
        isToday: ymd === todayYmd,
      });
    }

    for (let w = 0; w < ganttWeeks; w++) {
      const slice = days.slice(w * 7, w * 7 + 7);
      const first = slice[0].date;
      weeks.push({
        label: `${first.getFullYear()}/${first.getMonth() + 1}/${first.getDate()}`,
        days: slice,
      });
    }

    return { days, weeks };
  }, [ganttStartDate, ganttWeeks]);

  const shiftGanttWeeks = (deltaWeeks: number) => {
    const cur = parseLocalDate(ganttStartDate);
    cur.setDate(cur.getDate() + deltaWeeks * 7);
    setGanttStartDate(formatDateYMD(cur));
  };

  return (
    <Card className="shadow-sm border-slate-300 overflow-hidden bg-white">
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-lg font-black text-slate-800 tracking-tight">
            受注・製造スケジュール進捗表
          </span>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 sm:ml-2">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 bg-emerald-600 rounded-xs shadow-2xs" />
              製造完了
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 bg-amber-400 rounded-xs shadow-2xs" />
              製造中
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 bg-slate-100 border border-slate-300 border-dashed rounded-xs" />
              未開始(予定)
            </span>
            <span className="flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-blue-600" />
              出荷予定日
            </span>
            <span className="flex items-center gap-1 text-slate-400">
              <span className="inline-block w-4 border-t-2 border-dashed border-slate-400" />
              出荷までの猶予
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 orders-print-hide">
          <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-md px-2.5 py-1 shadow-2xs">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-bold text-slate-600">開始日:</span>
            <input
              type="date"
              value={ganttStartDate}
              onChange={(e) => e.target.value && setGanttStartDate(e.target.value)}
              className="text-xs font-bold text-slate-800 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-md p-0.5 shadow-2xs">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => shiftGanttWeeks(-1)}
              title="前週へ"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs font-bold"
              onClick={() => setGanttStartDate(formatDateYMD(getMonday(new Date())))}
            >
              今週
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => shiftGanttWeeks(1)}
              title="翌週へ"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-md px-2.5 py-1 shadow-2xs">
            <span className="text-xs font-bold text-slate-600">週表示:</span>
            <select
              value={ganttWeeks}
              onChange={(e) => setGanttWeeks(Number(e.target.value))}
              className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none"
            >
              <option value={2}>2週間</option>
              <option value={4}>4週間</option>
              <option value={6}>6週間</option>
              <option value={8}>8週間</option>
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto relative">
        <table className="border-collapse w-max min-w-full text-xs select-none">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300">
              <th
                colSpan={6}
                style={{ left: 0 }}
                className="sticky z-20 bg-white border-r border-slate-300 p-1.5 text-right text-[11px] font-normal text-slate-500 w-2xl min-w-2xl"
              >
                表示期間: {formatShortMD(ganttTimeline.days[0]?.ymd)} 〜{" "}
                {formatShortMD(ganttTimeline.days[ganttTimeline.days.length - 1]?.ymd)}
              </th>
              {ganttTimeline.weeks.map((week, wIdx) => (
                <th
                  key={wIdx}
                  colSpan={7}
                  className="border-r border-slate-300 bg-slate-200/80 py-1.5 px-2 text-center font-bold text-slate-800 text-xs"
                >
                  {week.label}
                </th>
              ))}
            </tr>

            <tr className="bg-slate-50 border-b border-slate-300">
              <th
                colSpan={6}
                style={{ left: 0 }}
                className="sticky z-20 bg-slate-50 border-r border-slate-300 w-2xl min-w-2xl"
              />
              {ganttTimeline.days.map((d) => (
                <th
                  key={d.ymd}
                  className={`w-7 min-w-7 text-center py-1 font-bold text-[11px] border-r border-slate-200 ${
                    d.isToday
                      ? "bg-amber-200 text-amber-950"
                      : d.isWeekend
                        ? "bg-slate-100 text-slate-500"
                        : "text-slate-700"
                  }`}
                >
                  {d.dayNum}
                </th>
              ))}
            </tr>

            <tr className="bg-neutral-700 text-white border-b border-neutral-800">
              <th
                style={{ left: 0 }}
                className="sticky z-20 bg-neutral-700 py-2 px-3 text-left font-bold w-44 min-w-44 border-r border-neutral-600"
              >
                タスク（製品・種類）
              </th>
              <th
                style={{ left: 176 }}
                className="sticky z-20 bg-neutral-700 py-2 px-2 text-right font-bold w-20 min-w-20 border-r border-neutral-600"
              >
                受注数
              </th>
              <th
                style={{ left: 256 }}
                className="sticky z-20 bg-neutral-700 py-2 px-2 text-center font-bold w-24 min-w-24 border-r border-neutral-600"
              >
                進捗率
              </th>
              <th
                style={{ left: 352 }}
                className="sticky z-20 bg-neutral-700 py-2 px-2 text-center font-bold w-24 min-w-24 border-r border-neutral-600"
              >
                残り作業量
              </th>
              <th
                style={{ left: 448 }}
                className="sticky z-20 bg-neutral-700 py-2 px-2 text-center font-bold w-28 min-w-28 border-r border-neutral-600"
              >
                製造期間
              </th>
              <th
                style={{ left: 560 }}
                className="sticky z-20 bg-neutral-700 py-2 px-2 text-center font-bold w-28 min-w-28 border-r border-neutral-500"
              >
                出荷予定日
              </th>
              {ganttTimeline.days.map((d) => (
                <th
                  key={d.ymd}
                  className={`w-7 min-w-7 text-center py-1.5 font-medium text-[10px] border-r border-neutral-600 ${
                    d.isToday ? "bg-amber-500 text-white font-bold" : ""
                  }`}
                >
                  {d.dowLabel}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {orderGroups.map((group, gIdx) => {
              const pColor = PHASE_COLORS[gIdx % PHASE_COLORS.length];
              return (
                <Fragment key={`group-container-${group.groupId}`}>
                  <tr className={`${pColor.bg} ${pColor.text} border-b ${pColor.border}`}>
                    <td
                      colSpan={6}
                      style={{ left: 0 }}
                      className={`sticky z-10 ${pColor.bg} py-2 px-3 font-black text-xs border-r border-slate-300 w-2xl min-w-2xl max-w-2xl`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {group.customerName}
                          {group.customerOrderNo && (
                            <span className="ml-2 font-normal opacity-80">
                              （発注No: {group.customerOrderNo}）
                            </span>
                          )}
                        </span>
                        {canEdit && (
                          <button
                            onClick={() => onEditGroup(group)}
                            className="text-[10px] underline opacity-70 hover:opacity-100 shrink-0 orders-print-hide"
                          >
                            編集
                          </button>
                        )}
                      </div>
                    </td>
                    {ganttTimeline.days.map((d) => (
                      <td
                        key={d.ymd}
                        className={`border-r border-slate-300/60 ${
                          d.isToday ? "bg-amber-100/50" : ""
                        }`}
                      />
                    ))}
                  </tr>

                  {group.items.map((item) => {
                    const unitPerCs = item.products?.unit_per_cs || 24;
                    const { cs, p } = pcsToDisplay(item.quantity, unitPerCs);
                    const entries = productionDates[item.id] ?? [];

                    const validPlanDates = entries
                      .map((e) => e.overrideDate || e.productionDate)
                      .filter((d): d is string => Boolean(d))
                      .sort();

                    const hasMfgPlan = validPlanDates.length > 0;
                    const mfgStartYmd = hasMfgPlan ? validPlanDates[0] : null;
                    const mfgEndYmd = hasMfgPlan ? validPlanDates[validPlanDates.length - 1] : null;
                    const shipYmd = group.plannedShipDate || group.desiredShipDate || null;

                    const hasInProgress = entries.some((e) => e.status === "in_progress");
                    const completedUnits = entries
                      .filter((e) => e.status === "completed")
                      .reduce((sum, e) => sum + (e.plannedUnits || 0), 0);

                    let progressPct = 0;
                    if (item.status === "shipped") {
                      progressPct = 100;
                    } else if (item.quantity > 0 && completedUnits > 0) {
                      progressPct = Math.min(100, Math.round((completedUnits / item.quantity) * 100));
                    }

                    type MfgState = "unplanned" | "not_started" | "in_progress" | "completed";
                    let mfgState: MfgState = "unplanned";
                    if (item.status === "shipped" || progressPct === 100) {
                      mfgState = "completed";
                    } else if (!hasMfgPlan) {
                      mfgState = "unplanned";
                    } else if (hasInProgress || completedUnits > 0) {
                      mfgState = "in_progress";
                    } else {
                      mfgState = "not_started";
                    }

                    const effectiveCompletedUnits =
                      item.status === "shipped"
                        ? item.quantity
                        : Math.min(item.quantity, completedUnits);
                    const remainingUnits = Math.max(0, item.quantity - effectiveCompletedUnits);
                    const remainingPcsDisplay = pcsToDisplay(remainingUnits, unitPerCs);

                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const shipDateObj = shipYmd ? parseLocalDate(shipYmd) : null;
                    const daysUntilShip = shipDateObj
                      ? Math.round((shipDateObj.getTime() - today.getTime()) / 86400000)
                      : null;
                    const isLate =
                      daysUntilShip !== null &&
                      daysUntilShip < 0 &&
                      item.status !== "shipped" &&
                      remainingUnits > 0;

                    const mfgStartDt = mfgStartYmd ? parseLocalDate(mfgStartYmd) : null;
                    const mfgEndDt = mfgEndYmd ? parseLocalDate(mfgEndYmd) : null;

                    return (
                      <tr key={item.id} className="border-b border-slate-200 hover:bg-slate-50/90 bg-white">
                        <td
                          style={{ left: 0 }}
                          className="sticky z-10 bg-white py-2 pl-6 pr-2 border-r border-slate-200 w-44 min-w-44"
                        >
                          <div className="font-bold text-slate-800 truncate" title={item.products?.name}>
                            {item.products?.name || "-"}
                          </div>
                          {item.products?.variant_name && (
                            <div className="text-[10px] text-slate-500 truncate">
                              {item.products.variant_name}
                            </div>
                          )}
                        </td>

                        <td
                          style={{ left: 176 }}
                          className="sticky z-10 bg-white py-2 px-2 text-right font-bold text-slate-700 border-r border-slate-200 w-20 min-w-20 whitespace-nowrap"
                        >
                          {cs} c/s {p > 0 && <span className="text-[10px] text-slate-500">{p}p</span>}
                        </td>

                        <td
                          style={{ left: 256 }}
                          className="sticky z-10 bg-white py-1.5 px-2 text-center border-r border-slate-200 w-24 min-w-24"
                        >
                          <div className="flex flex-col items-center gap-1">
                            <div className="flex items-center justify-between w-full text-[11px] font-bold">
                              <span
                                className={
                                  mfgState === "completed"
                                    ? "text-emerald-700 font-black"
                                    : mfgState === "in_progress"
                                      ? "text-amber-700 font-bold"
                                      : mfgState === "not_started"
                                        ? "text-slate-500 font-bold"
                                        : "text-slate-400"
                                }
                              >
                                {progressPct}%
                              </span>
                              <span className="text-[9px] text-slate-400 font-normal">
                                {pcsToDisplay(effectiveCompletedUnits, unitPerCs).cs}/{cs}cs
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${
                                  mfgState === "completed"
                                    ? "bg-emerald-600"
                                    : mfgState === "in_progress"
                                      ? "bg-amber-500"
                                      : "bg-slate-300"
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            <div className="text-[9px] leading-none">
                              {mfgState === "completed" && (
                                <span className="text-emerald-700 font-bold">完了</span>
                              )}
                              {mfgState === "in_progress" && (
                                <span className="text-amber-600 font-bold">製造中</span>
                              )}
                              {mfgState === "not_started" && (
                                <span className="text-slate-400 font-medium">未開始</span>
                              )}
                              {mfgState === "unplanned" && (
                                <span className="text-slate-400 font-medium">未計画</span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td
                          style={{ left: 352 }}
                          className="sticky z-10 bg-white py-2 px-2 text-center border-r border-slate-200 w-24 min-w-24 whitespace-nowrap"
                        >
                          {mfgState === "completed" || remainingUnits === 0 ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              完了
                            </span>
                          ) : (
                            <div className="text-right">
                              <span
                                className={`font-bold text-xs ${
                                  mfgState === "in_progress" ? "text-amber-700" : "text-slate-700"
                                }`}
                              >
                                残 {remainingPcsDisplay.cs}{" "}
                                <span className="text-[10px] font-normal">c/s</span>
                              </span>
                              {remainingPcsDisplay.p > 0 && (
                                <span className="text-[10px] text-slate-500 ml-0.5">
                                  {remainingPcsDisplay.p}p
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td
                          style={{ left: 448 }}
                          className="sticky z-10 bg-white py-2 px-1 text-center text-slate-700 text-xs font-medium border-r border-slate-200 w-28 min-w-28"
                        >
                          {hasMfgPlan ? (
                            mfgStartYmd === mfgEndYmd ? (
                              <span className="font-bold">{formatShortMD(mfgStartYmd)}</span>
                            ) : (
                              <div className="leading-tight">
                                <span className="font-bold">{formatShortMD(mfgStartYmd)}</span>
                                <span className="text-slate-400 mx-0.5">〜</span>
                                <span className="font-bold">{formatShortMD(mfgEndYmd)}</span>
                              </div>
                            )
                          ) : (
                            <span className="text-[10px] text-slate-400">未計画</span>
                          )}
                        </td>

                        <td
                          style={{ left: 560 }}
                          className="sticky z-10 bg-white py-2 px-1.5 text-center text-slate-700 border-r border-slate-300 w-28 min-w-28"
                        >
                          {shipYmd ? (
                            <div className="flex flex-col items-center">
                              <span className="font-bold text-xs">{formatShortMD(shipYmd)}</span>
                              {item.status === "shipped" ? (
                                <span className="text-[9px] text-emerald-600 font-bold">
                                  出荷済
                                </span>
                              ) : isLate ? (
                                <span className="text-[9px] bg-rose-100 text-rose-700 px-1 rounded font-bold">
                                  遅延!
                                </span>
                              ) : daysUntilShip === 0 ? (
                                <span className="text-[9px] bg-amber-100 text-amber-800 px-1 rounded font-bold">
                                  本日出荷
                                </span>
                              ) : daysUntilShip !== null ? (
                                <span className="text-[9px] text-slate-500 font-medium">
                                  あと{daysUntilShip}日
                                </span>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400">-</span>
                          )}
                        </td>

                        {ganttTimeline.days.map((d) => {
                          const curTime = d.date.getTime();
                          const isShipDay = Boolean(shipYmd && d.ymd === shipYmd);

                          const dayEntries = entries.filter(
                            (e) => (e.overrideDate || e.productionDate) === d.ymd,
                          );
                          const isDayCompleted =
                            dayEntries.length > 0 &&
                            dayEntries.every((e) => e.status === "completed");
                          const isDayInProgress = dayEntries.some((e) => e.status === "in_progress");

                          const inMfgRange =
                            hasMfgPlan &&
                            mfgStartDt &&
                            mfgEndDt &&
                            curTime >= mfgStartDt.getTime() &&
                            curTime <= mfgEndDt.getTime();
                          const isMfgStart = inMfgRange && d.ymd === mfgStartYmd;
                          const isMfgEnd = inMfgRange && d.ymd === mfgEndYmd;

                          const inLeadTime =
                            hasMfgPlan &&
                            mfgEndDt &&
                            shipDateObj &&
                            curTime > mfgEndDt.getTime() &&
                            curTime < shipDateObj.getTime();

                          const inUnplannedLeadTime =
                            !hasMfgPlan &&
                            shipDateObj &&
                            group.orderDate &&
                            curTime >= parseLocalDate(group.orderDate).getTime() &&
                            curTime < shipDateObj.getTime();

                          const isOverdueMfg =
                            inMfgRange &&
                            shipDateObj &&
                            curTime > shipDateObj.getTime() &&
                            remainingUnits > 0;

                          const isBarCompleted = mfgState === "completed" || isDayCompleted;
                          const isBarInProgress =
                            !isBarCompleted &&
                            (isDayInProgress ||
                              (mfgState === "in_progress" && dayEntries.length === 0));

                          return (
                            <td
                              key={d.ymd}
                              className={`p-0 border-r border-slate-200 relative h-10 ${
                                d.isToday
                                  ? "bg-amber-50/70"
                                  : d.isWeekend
                                    ? "bg-slate-50/60"
                                    : ""
                              }`}
                              title={`${item.products?.name}\n製造: ${
                                hasMfgPlan
                                  ? `${formatShortMD(mfgStartYmd)}〜${formatShortMD(mfgEndYmd)}`
                                  : "未計画"
                              }\n進捗: ${progressPct}% (${
                                mfgState === "completed"
                                  ? "完了"
                                  : mfgState === "in_progress"
                                    ? "製造中"
                                    : mfgState === "not_started"
                                      ? "未開始"
                                      : "未計画"
                              })\n残作業: ${
                                remainingUnits === 0 ? "完了" : `${remainingPcsDisplay.cs}c/s`
                              }\n出荷予定: ${formatShortMD(shipYmd)}`}
                            >
                              {inMfgRange && (
                                <div
                                  className={`h-6 my-auto w-full flex items-center justify-center text-[10px] shadow-2xs ${
                                    isOverdueMfg
                                      ? "bg-rose-500 text-white font-bold"
                                      : isBarCompleted
                                        ? "bg-emerald-600 text-white font-bold"
                                        : isBarInProgress
                                          ? "bg-amber-400 text-amber-950 font-bold"
                                          : "bg-slate-100 text-slate-500 border border-slate-300 border-dashed"
                                  } ${isMfgStart ? "rounded-l-xs" : ""} ${
                                    isMfgEnd ? "rounded-r-xs" : ""
                                  }`}
                                >
                                  {(isMfgStart || mfgStartYmd === mfgEndYmd) && (
                                    <span className="truncate px-0.5 select-none text-[9px] font-medium">
                                      {mfgState === "completed"
                                        ? "100%"
                                        : mfgState === "not_started"
                                          ? "予定"
                                          : progressPct > 0
                                            ? `${progressPct}%`
                                            : "製造中"}
                                    </span>
                                  )}
                                </div>
                              )}

                              {(inLeadTime || inUnplannedLeadTime) && (
                                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
                                  <div
                                    className={`w-full border-t-2 border-dashed ${
                                      inUnplannedLeadTime ? "border-slate-300" : "border-slate-400"
                                    }`}
                                  />
                                </div>
                              )}

                              {isShipDay && (
                                <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                                  <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center shadow-sm pointer-events-auto ${
                                      mfgState === "completed"
                                        ? "bg-emerald-600 text-white"
                                        : isLate
                                          ? "bg-rose-600 text-white animate-pulse"
                                          : "bg-blue-600 text-white"
                                    }`}
                                    title={`出荷予定日: ${formatShortMD(shipYmd)}${
                                      remainingUnits > 0
                                        ? ` (残り作業: ${remainingPcsDisplay.cs}c/s)`
                                        : " (製造完了)"
                                    }`}
                                  >
                                    <Truck className="w-3.5 h-3.5" />
                                  </div>
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })}

            {!loading && orderGroups.length === 0 && (
              <tr>
                <td
                  colSpan={6 + ganttTimeline.days.length}
                  className="text-center py-16 text-slate-400 font-bold"
                >
                  表示する受注・進捗データがありません。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

