"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Factory, Loader2, Lock, Plus } from "lucide-react";
import { calculateExpiryDate, generateLotNumber } from "@/lib/lot-generator";
import { useAuth } from "@/contexts/AuthContext";
import { addDaysYMD, getMonthRange, getTodayString } from "@/lib/date-utils";
import { pcsToDisplay, roundQuantity } from "@/lib/bom-calculator";
import {
  cancelProductionPlanTx,
  completeProductionPlanTx,
  startProductionPlanTx,
} from "@/lib/erp-transactions";
import { validatePositiveNumber, validateProductionCompletionInput } from "@/lib/validation";
import { PlanCreatePanel } from "@/components/production/PlanCreatePanel";
import { ProductionCalendarView } from "@/components/production/ProductionCalendarView";
import { ProductionDialogs } from "@/components/production/ProductionDialogs";
import type {
  ProductionEvent,
  ProductionOrder,
  ProductionPlan,
  ProductionProduct,
} from "@/components/production/types";

type ProductionPlanOrder = { order_id: string; planned_units: number };
type OrderWithPlans = Omit<ProductionOrder, "plannedPieces" | "remainPieces">;
type CalendarNoteRow = { note_content: string };

export default function ProductionPage() {
  const { canEdit } = useAuth();
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [plans, setPlans] = useState<ProductionPlan[]>([]);
  const [products, setProducts] = useState<ProductionProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [multiOrderSelection, setMultiOrderSelection] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [calendarPlans, setCalendarPlans] = useState<ProductionPlan[]>([]);
  const [calendarOrders, setCalendarOrders] = useState<ProductionOrder[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<ProductionEvent[]>([]);

  const [selectedOrder, setSelectedOrder] = useState<ProductionOrder | null>(null);
  const [isStockProduction, setIsStockProduction] = useState(false);
  const [stockProductId, setStockProductId] = useState("");

  const [planDate, setPlanDate] = useState(getTodayString);
  const [planKg, setPlanKg] = useState<number | "">("");
  const [planNotes, setPlanNotes] = useState("");
  const [calculatedLot, setCalculatedLot] = useState("");
  const [isLotEdited, setIsLotEdited] = useState(false);
  const [calculatedExpiry, setCalculatedExpiry] = useState("");
  const [calculatedCs, setCalculatedCs] = useState(0);

  const [editingPlan, setEditingPlan] = useState<ProductionPlan | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editKg, setEditKg] = useState<number | "">("");
  const [editLot, setEditLot] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const [completionModalOpen, setCompletionModalOpen] = useState(false);
  const [actualCs, setActualCs] = useState<number | "">("");
  const [actualPiece, setActualPiece] = useState<number | "">("");

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ProductionEvent | null>(null);
  const [eventDate, setEventDate] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventNotes, setEventNotes] = useState("");

  const [ordersModalOpen, setOrdersModalOpen] = useState(false);
  const [ordersModalDate, setOrdersModalDate] = useState("");

  const [monthlyNote, setMonthlyNote] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);

  const selectedOrders = orders.filter((order) => selectedOrderIds.includes(order.id));
  const selectedOrderRemainingPieces = selectedOrders.reduce(
    (sum, order) => sum + order.remainPieces,
    0,
  );

  const resetInputForNextDay = useCallback((order: ProductionOrder, currentDateStr: string) => {
    setPlanDate(addDaysYMD(currentDateStr || getTodayString(), 1));
    const unitPerKg = order.products?.unit_per_kg || 10;
    const requiredKg = Math.ceil(order.remainPieces / unitPerKg);
    setPlanKg(requiredKg);
    setPlanNotes("");
    setIsLotEdited(false);
  }, []);

  const fetchData = useCallback(
    async (preserveSelectedId?: string, currentPlanDate?: string) => {
      setLoading(true);
      const [
        { data: oData, error: oError },
        { data: linkData, error: linkError },
        { data: pData, error: pError },
        { data: prData, error: prError },
      ] = await Promise.all([
        supabase
          .from("orders")
          .select("*, customers(name), products(name, variant_name, unit_per_kg, unit_per_cs)")
          .in("status", ["received", "in_production"])
          .order("planned_ship_date", { ascending: true }),
        supabase.from("production_plan_orders").select("order_id, planned_units"),
        supabase
          .from("production_plans")
          .select(
            "*, products(name, variant_name, unit_per_kg, unit_per_cs), production_plan_orders(order_id, planned_units)",
          )
          .order("production_date", { ascending: false })
          .limit(30),
        supabase.from("products").select("*"),
      ]);

      const dataError = oError || linkError || pError || prError;
      if (dataError) {
        alert(
          `製造データの取得に失敗しました: ${dataError.message}\n複数受注製造を利用するには、supabase/migrations のSQLを適用してください。`,
        );
        setLoading(false);
        return;
      }

      const plannedPiecesByOrder = new Map<string, number>();
      (linkData as ProductionPlanOrder[] | null)?.forEach((link) => {
        plannedPiecesByOrder.set(
          link.order_id,
          (plannedPiecesByOrder.get(link.order_id) || 0) + Number(link.planned_units || 0),
        );
      });

      const processedOrders =
        (oData as OrderWithPlans[] | null)
          ?.map((o) => {
            const plannedPieces = plannedPiecesByOrder.get(o.id) || 0;
            const remainPieces = o.quantity - plannedPieces;
            return { ...o, plannedPieces, remainPieces };
          })
          .filter((o) => o.remainPieces > 0) || [];

      setOrders(processedOrders);
      if (pData) setPlans(pData as ProductionPlan[]);
      if (prData) setProducts(prData as ProductionProduct[]);

      if (preserveSelectedId) {
        const stillRemainingOrder = processedOrders.find((o) => o.id === preserveSelectedId);
        if (stillRemainingOrder) {
          setSelectedOrder(stillRemainingOrder);
          resetInputForNextDay(stillRemainingOrder, currentPlanDate || getTodayString());
        } else {
          setSelectedOrder(null);
          setIsStockProduction(false);
        }
      }
      setLoading(false);
    },
    [resetInputForNextDay],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  const fetchCalendarPlans = useCallback(async () => {
    const { startDate, endDate, monthStr } = getMonthRange(calendarMonth);

    const [{ data: pData }, { data: oData }, { data: eData }, { data: noteData }] =
      await Promise.all([
        supabase
          .from("production_plans")
          .select(
            "*, products(name, variant_name, unit_per_kg, unit_per_cs), production_plan_orders(order_id, planned_units)",
          )
          .gte("production_date", startDate)
          .lte("production_date", endDate)
          .order("production_date", { ascending: true }),
        supabase
          .from("orders")
          .select("*, customers(name), products(name, variant_name, unit_per_cs)")
          .gte("planned_ship_date", startDate)
          .lte("planned_ship_date", endDate)
          .order("planned_ship_date", { ascending: true }),
        supabase
          .from("events")
          .select("*")
          .gte("event_date", startDate)
          .lte("event_date", endDate)
          .order("event_date", { ascending: true }),
        supabase
          .from("calendar_notes")
          .select("note_content")
          .eq("month_str", monthStr)
          .maybeSingle(),
      ]);

    if (pData) setCalendarPlans(pData as ProductionPlan[]);
    if (oData) setCalendarOrders(oData as ProductionOrder[]);
    if (eData) setCalendarEvents(eData as ProductionEvent[]);
    setMonthlyNote(noteData ? (noteData as CalendarNoteRow).note_content : "");
  }, [calendarMonth]);

  useEffect(() => {
    if (viewMode === "calendar") {
      const timer = window.setTimeout(() => {
        void fetchCalendarPlans();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [fetchCalendarPlans, viewMode]);

  const handleSaveMonthlyNote = async () => {
    setIsSavingNote(true);
    const { month, monthStr } = getMonthRange(calendarMonth);
    try {
      await supabase.from("calendar_notes").upsert(
        {
          month_str: monthStr,
          note_content: monthlyNote,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "month_str" },
      );
      alert(`${month}月の備考を保存しました。`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("エラー: " + message);
    } finally {
      setIsSavingNote(false);
    }
  };

  useEffect(() => {
    const pId = isStockProduction ? stockProductId : selectedOrder?.product_id;
    const targetProduct = isStockProduction
      ? products.find((p) => p.id === stockProductId)
      : selectedOrder?.products;

    const timer = window.setTimeout(() => {
      if (pId && targetProduct && planDate && planKg && Number(planKg) > 0) {
        setCalculatedExpiry(calculateExpiryDate(planDate));
        const pcs = Number(planKg) * targetProduct.unit_per_kg;
        setCalculatedCs(Math.floor(pcs / (targetProduct.unit_per_cs || 24)));
        if (!isLotEdited) {
          setCalculatedLot(generateLotNumber(planDate, pId, 1));
        }
      } else {
        if (!isLotEdited) setCalculatedLot("");
        setCalculatedExpiry("");
        setCalculatedCs(0);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selectedOrder, planDate, planKg, isStockProduction, stockProductId, products, isLotEdited]);

  const handleSelectOrder = (order: ProductionOrder) => {
    setMultiOrderSelection(false);
    setSelectedOrderIds([order.id]);
    setIsStockProduction(false);
    setStockProductId("");
    setSelectedOrder(order);
    setPlanDate(getTodayString());
    const unitPerKg = order.products?.unit_per_kg || 10;
    const requiredKg = Math.ceil(order.remainPieces / unitPerKg);
    setPlanKg(requiredKg);
    setPlanNotes("");
    setIsLotEdited(false);
  };

  const handleToggleOrder = (order: ProductionOrder) => {
    const alreadySelected = selectedOrderIds.includes(order.id);
    if (
      !alreadySelected &&
      selectedOrders.length > 0 &&
      selectedOrders[0].product_id !== order.product_id
    ) {
      alert("製品が異なる受注は同じ製造計画にまとめられません。");
      return;
    }

    const nextIds = alreadySelected
      ? selectedOrderIds.filter((id) => id !== order.id)
      : [...selectedOrderIds, order.id];
    const nextOrders = orders.filter((item) => nextIds.includes(item.id));
    setSelectedOrderIds(nextIds);
    setSelectedOrder(nextOrders[0] || null);
    setIsStockProduction(false);
    setStockProductId("");
    setPlanDate(getTodayString());
    setPlanNotes("");
    setIsLotEdited(false);
    if (nextOrders.length > 0) {
      const unitPerKg = nextOrders[0].products?.unit_per_kg || 10;
      const remainingPieces = nextOrders.reduce((sum, item) => sum + item.remainPieces, 0);
      setPlanKg(roundQuantity(remainingPieces / unitPerKg, 2));
    } else {
      setPlanKg("");
    }
  };

  const handleToggleMultiOrderSelection = () => {
    setMultiOrderSelection((enabled) => !enabled);
    setSelectedOrder(null);
    setSelectedOrderIds([]);
    setIsStockProduction(false);
    setPlanKg("");
    setPlanNotes("");
    setIsLotEdited(false);
  };

  const handleSelectStockProduction = () => {
    setSelectedOrder(null);
    setSelectedOrderIds([]);
    setMultiOrderSelection(false);
    setIsStockProduction(true);
    setPlanDate(getTodayString());
    setPlanKg("");
    setPlanNotes("");
    setStockProductId("");
    setIsLotEdited(false);
  };

  const handleSavePlan = async () => {
    if (isProcessing) return;
    const pId = isStockProduction ? stockProductId : selectedOrder?.product_id;
    const targetProduct = isStockProduction
      ? products.find((p) => p.id === stockProductId)
      : selectedOrder?.products;

    const kgRes = validatePositiveNumber(planKg, "製造量(kg)");
    if (!kgRes.ok) {
      alert(kgRes.error);
      return;
    }
    if (!pId || !targetProduct || !planDate || !calculatedLot.trim()) {
      alert("製品・製造日・Lot番号を入力してください。");
      return;
    }
    if (!isStockProduction && selectedOrders.length === 0) {
      alert("製造対象の受注を選択してください。");
      return;
    }

    setIsProcessing(true);
    try {
      const dateStr = planDate.replace(/-/g, "");
      const random3 = Math.floor(Math.random() * 1000)
        .toString()
        .padStart(3, "0");
      const plannedUnits = Math.round(kgRes.data * targetProduct.unit_per_kg);
      const newPlan = {
        id: `PLN-${dateStr}-${random3}`,
        order_id: isStockProduction ? null : selectedOrder?.id,
        product_id: pId,
        production_date: planDate,
        production_kg: kgRes.data,
        planned_units: plannedUnits,
        planned_cs: calculatedCs,
        lot_code: calculatedLot.trim(),
        expiry_date: calculatedExpiry,
        status: "planned",
        notes: planNotes,
      };

      const { error } = await supabase.from("production_plans").insert(newPlan);
      if (error) throw error;

      if (!isStockProduction) {
        let remainingUnits = plannedUnits;
        const allocations = selectedOrders.flatMap((order) => {
          const allocatedUnits = Math.min(remainingUnits, order.remainPieces);
          remainingUnits -= allocatedUnits;
          return allocatedUnits > 0
            ? [
                {
                  production_plan_id: newPlan.id,
                  order_id: order.id,
                  planned_units: allocatedUnits,
                },
              ]
            : [];
        });
        const { error: allocationError } = await supabase
          .from("production_plan_orders")
          .insert(allocations);
        if (allocationError) {
          await supabase.from("production_plans").delete().eq("id", newPlan.id);
          throw allocationError;
        }

        const receivedOrderIds = selectedOrders
          .filter((order) => order.status === "received")
          .map((order) => order.id);
        if (receivedOrderIds.length > 0) {
          const { error: statusError } = await supabase
            .from("orders")
            .update({ status: "in_production" })
            .in("id", receivedOrderIds);
          if (statusError) {
            await supabase.from("production_plans").delete().eq("id", newPlan.id);
            throw statusError;
          }
        }
      }

      alert(
        isStockProduction
          ? "在庫品としての製造計画を登録しました！"
          : `${selectedOrders.length}件の受注をまとめた製造計画を登録しました！`,
      );
      if (multiOrderSelection || isStockProduction) {
        setSelectedOrder(null);
        setSelectedOrderIds([]);
        if (isStockProduction) {
          setPlanKg("");
          setPlanNotes("");
          setIsLotEdited(false);
        }
      }
      await fetchData(
        !multiOrderSelection && !isStockProduction ? selectedOrder?.id : undefined,
        planDate,
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("計画登録に失敗しました: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const openEditDialog = (e: React.MouseEvent, plan: ProductionPlan) => {
    e.stopPropagation();
    setEditingPlan(plan);
    setEditDate(plan.production_date);
    setEditKg(plan.production_kg);
    setEditLot(plan.lot_code);
    setEditNotes(plan.notes || "");
  };

  const openOrdersModal = (e: React.MouseEvent, dateStr: string) => {
    e.stopPropagation();
    setOrdersModalDate(dateStr);
    setOrdersModalOpen(true);
  };

  const handleUpdatePlan = async () => {
    if (isProcessing || !editingPlan) return;
    const kgRes = validatePositiveNumber(editKg, "製造量(kg)");
    if (!kgRes.ok) {
      alert(kgRes.error);
      return;
    }
    if (!editDate || !editLot.trim()) {
      alert("必須項目が入力されていません。");
      return;
    }
    setIsProcessing(true);
    try {
      const unitPerKg = editingPlan.products?.unit_per_kg || 10;
      const unitPerCs = editingPlan.products?.unit_per_cs || 24;
      const pcs = Math.round(kgRes.data * unitPerKg);
      const newCs = Math.floor(pcs / unitPerCs);
      const newExpiry = calculateExpiryDate(editDate);

      const updates = {
        production_date: editDate,
        production_kg: kgRes.data,
        planned_cs: newCs,
        planned_units: pcs,
        lot_code: editLot.trim(),
        expiry_date: newExpiry,
        notes: editNotes,
      };
      const { error } = await supabase
        .from("production_plans")
        .update(updates)
        .eq("id", editingPlan.id);

      if (error) throw error;
      setEditingPlan(null);
      if (viewMode === "calendar") await fetchCalendarPlans();
      await fetchData();
      alert("計画を更新しました。");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("更新失敗: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUpdateCompletedLot = async () => {
    if (isProcessing || !editingPlan || editingPlan.status !== "completed" || !canEdit) return;
    const newLotCode = editLot.trim();
    if (!newLotCode) {
      alert("Lot番号を入力してください。");
      return;
    }
    if (newLotCode === editingPlan.lot_code) return;

    setIsProcessing(true);
    try {
      const { count, error: countError } = await supabase
        .from("production_plans")
        .select("id", { count: "exact", head: true })
        .eq("product_id", editingPlan.product_id)
        .eq("lot_code", editingPlan.lot_code)
        .eq("status", "completed");
      if (countError) throw countError;

      const updateAll = (count ?? 0) > 1;
      if (
        updateAll &&
        !confirm(
          `同じ製品・Lot番号の完了済み製造計画が${count}件あります。\n関連する計画もすべて「${newLotCode}」に変更しますか？`,
        )
      ) {
        return;
      }

      const { error } = await supabase.rpc("update_completed_production_lot", {
        p_plan_id: editingPlan.id,
        p_new_lot_code: newLotCode,
        p_update_all: updateAll,
      });
      if (error) throw error;

      setEditingPlan(null);
      if (viewMode === "calendar") await fetchCalendarPlans();
      await fetchData();
      alert(
        updateAll
          ? "製造済み製品と関連する製造計画のLot番号を更新しました。"
          : "製造済み製品のLot番号と関連記録を更新しました。",
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("Lot番号の更新に失敗しました: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeletePlan = async () => {
    if (isProcessing || !editingPlan) return;
    let confirmMsg = "この製造計画を削除（キャンセル）しますか？";
    if (editingPlan.status === "in_progress") {
      confirmMsg =
        "【重要】この計画は「製造中」です。\nキャンセルすると、引き落とされた「原料・資材の在庫」が自動的に元に戻されます。\n本当に削除してよろしいですか？";
    } else if (editingPlan.status === "completed") {
      confirmMsg =
        "【超重要】この計画は「完了」しています。\nキャンセルすると、完成した「製品在庫」が自動的に取り消し(マイナス)されますがよろしいですか？\n（※すでに出荷済みの場合は削除しないでください）";
    }

    if (!confirm(confirmMsg)) return;
    setIsProcessing(true);
    try {
      await cancelProductionPlanTx(editingPlan);
      setEditingPlan(null);
      if (viewMode === "calendar") await fetchCalendarPlans();
      await fetchData();
      alert("計画をキャンセル（削除）し、必要な在庫のロールバックを完了しました。");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("削除処理中にエラーが発生しました: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartProduction = async () => {
    if (isProcessing || !editingPlan) return;
    if (editingPlan.status !== "planned") {
      alert("この計画はすでに製造開始されています！");
      return;
    }
    if (!confirm("製造を開始しますか？\n（BOMに基づいて原材料・資材の在庫が引き落とされます）")) {
      return;
    }
    setIsProcessing(true);
    try {
      await startProductionPlanTx(editingPlan);
      setEditingPlan(null);
      if (viewMode === "calendar") await fetchCalendarPlans();
      await fetchData();
      alert("製造を開始し、資材の在庫を減算しました。");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "エラーが発生しました。";
      alert(message);
    } finally {
      setIsProcessing(false);
    }
  };

  const openCompletionModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!editingPlan) return;
    if (editingPlan.status === "completed") {
      alert("すでに完了処理されています。");
      return;
    }
    const unitPerCs = editingPlan.products?.unit_per_cs || 24;
    const defaultPcs = editingPlan.planned_units || editingPlan.planned_cs * unitPerCs;
    const { cs, p } = pcsToDisplay(defaultPcs, unitPerCs);
    setActualCs(cs);
    setActualPiece(p);
    setCompletionModalOpen(true);
  };

  const handleCompleteProductionWithActuals = async () => {
    if (isProcessing || !editingPlan) return;
    if (editingPlan.status === "completed") {
      alert("この計画はすでに完了済みです。");
      return;
    }
    const unitPerCs = editingPlan.products?.unit_per_cs || 24;
    const validated = validateProductionCompletionInput({
      actualCs,
      actualPiece,
      unitPerCs,
      productId: editingPlan.product_id || "",
    });
    if (!validated.ok) {
      alert(validated.error);
      return;
    }

    setIsProcessing(true);
    try {
      const keepQuantityPacks = await completeProductionPlanTx({
        planId: editingPlan.id,
        productId: editingPlan.product_id,
        lotCode: editingPlan.lot_code,
        productionDate: editingPlan.production_date,
        expiryDate: editingPlan.expiry_date,
        unitPerCs,
        actualCs: validated.data.actualCs,
        actualPiece: validated.data.actualPiece,
      });

      setCompletionModalOpen(false);
      setEditingPlan(null);
      if (viewMode === "calendar") await fetchCalendarPlans();
      await fetchData();
      alert(
        `製造完了！\nキープサンプルを ${keepQuantityPacks}パック 自動登録し、\n残りの実績を製品在庫に追加しました。`,
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("処理中にエラーが発生しました: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const openEventDialog = (e: React.MouseEvent, ev?: ProductionEvent, dateStr?: string) => {
    e.stopPropagation();
    if (ev) {
      setEditingEvent(ev);
      setEventDate(ev.event_date);
      setEventTitle(ev.title);
      setEventNotes(ev.notes || "");
    } else {
      setEditingEvent(null);
      setEventDate(dateStr || getTodayString());
      setEventTitle("");
      setEventNotes("");
    }
    setEventModalOpen(true);
  };

  const handleSaveEvent = async () => {
    if (isProcessing) return;
    if (!eventDate || !eventTitle.trim()) {
      alert("日付とタイトルは必須です。");
      return;
    }
    setIsProcessing(true);
    try {
      const eventData = {
        event_date: eventDate,
        title: eventTitle.trim(),
        notes: eventNotes,
      };
      const { error } = editingEvent
        ? await supabase.from("events").update(eventData).eq("id", editingEvent.id)
        : await supabase.from("events").insert(eventData);
      if (error) throw error;
      setEventModalOpen(false);
      await fetchCalendarPlans();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("エラー: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (isProcessing || !editingEvent || !confirm("このイベントを削除しますか？")) return;
    setIsProcessing(true);
    try {
      const { error } = await supabase.from("events").delete().eq("id", editingEvent.id);
      if (error) throw error;
      setEventModalOpen(false);
      await fetchCalendarPlans();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("エラー: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading && orders.length === 0 && plans.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-slate-500" />
      </div>
    );
  }

  return (
    <>
      {viewMode === "calendar" && (
        <ProductionCalendarView
          canEdit={canEdit}
          calendarMonth={calendarMonth}
          setCalendarMonth={setCalendarMonth}
          calendarPlans={calendarPlans}
          calendarOrders={calendarOrders}
          calendarEvents={calendarEvents}
          monthlyNote={monthlyNote}
          setMonthlyNote={setMonthlyNote}
          isSavingNote={isSavingNote}
          onSaveMonthlyNote={() => void handleSaveMonthlyNote()}
          onBackToList={() => setViewMode("list")}
          onOpenEventDialog={openEventDialog}
          onOpenOrdersModal={openOrdersModal}
          onOpenEditDialog={openEditDialog}
        />
      )}

      {viewMode === "list" && (
        <div className="bg-transparent">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-800">
                <Factory className="h-6 w-6 text-blue-600" /> 製造計画・Lot採番
              </h1>
              {!canEdit && (
                <Badge
                  variant="outline"
                  className="bg-slate-100 text-slate-500 border-slate-300 px-3 py-1 shadow-sm hidden md:flex"
                >
                  <Lock className="w-3 h-3 mr-1" /> 閲覧モード
                </Badge>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              {canEdit && (
                <Button
                  onClick={handleSelectStockProduction}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-bold shadow-sm h-12 md:h-10"
                >
                  <Plus className="h-4 w-4 mr-2" /> 在庫品として製造 (見込み生産)
                </Button>
              )}
              <Button
                onClick={() => setViewMode("calendar")}
                variant="outline"
                className="border-blue-300 text-blue-700 hover:bg-blue-50 gap-2 font-bold shadow-sm h-12 md:h-10"
              >
                <CalendarDays className="h-5 w-5" /> スケジュール表を表示
              </Button>
            </div>
          </div>

          <PlanCreatePanel
            canEdit={canEdit}
            orders={orders}
            plans={plans}
            products={products}
            multiOrderSelection={multiOrderSelection}
            selectedOrderIds={selectedOrderIds}
            selectedOrders={selectedOrders}
            selectedOrder={selectedOrder}
            selectedOrderRemainingPieces={selectedOrderRemainingPieces}
            isStockProduction={isStockProduction}
            stockProductId={stockProductId}
            planDate={planDate}
            planKg={planKg}
            planNotes={planNotes}
            calculatedLot={calculatedLot}
            calculatedExpiry={calculatedExpiry}
            calculatedCs={calculatedCs}
            isProcessing={isProcessing}
            onToggleMultiOrderSelection={handleToggleMultiOrderSelection}
            onToggleOrder={handleToggleOrder}
            onSelectOrder={handleSelectOrder}
            onChangeStockProductId={setStockProductId}
            onChangePlanDate={setPlanDate}
            onChangePlanKg={setPlanKg}
            onChangePlanNotes={setPlanNotes}
            onChangeCalculatedLot={(val) => {
              setCalculatedLot(val);
              setIsLotEdited(true);
            }}
            onSavePlan={() => void handleSavePlan()}
            onOpenEditDialog={openEditDialog}
          />
        </div>
      )}

      <ProductionDialogs
        canEdit={canEdit}
        isProcessing={isProcessing}
        eventModalOpen={eventModalOpen}
        setEventModalOpen={setEventModalOpen}
        editingEvent={editingEvent}
        eventDate={eventDate}
        setEventDate={setEventDate}
        eventTitle={eventTitle}
        setEventTitle={setEventTitle}
        eventNotes={eventNotes}
        setEventNotes={setEventNotes}
        onSaveEvent={() => void handleSaveEvent()}
        onDeleteEvent={() => void handleDeleteEvent()}
        editingPlan={editingPlan}
        setEditingPlan={setEditingPlan}
        editDate={editDate}
        setEditDate={setEditDate}
        editKg={editKg}
        setEditKg={setEditKg}
        editLot={editLot}
        setEditLot={setEditLot}
        editNotes={editNotes}
        setEditNotes={setEditNotes}
        onUpdatePlan={() => void handleUpdatePlan()}
        onUpdateCompletedLot={() => void handleUpdateCompletedLot()}
        onDeletePlan={() => void handleDeletePlan()}
        onStartProduction={() => void handleStartProduction()}
        onOpenCompletionModal={openCompletionModal}
        completionModalOpen={completionModalOpen}
        setCompletionModalOpen={setCompletionModalOpen}
        actualCs={actualCs}
        setActualCs={setActualCs}
        actualPiece={actualPiece}
        setActualPiece={setActualPiece}
        onCompleteProduction={() => void handleCompleteProductionWithActuals()}
        ordersModalOpen={ordersModalOpen}
        setOrdersModalOpen={setOrdersModalOpen}
        ordersModalDate={ordersModalDate}
        calendarOrders={calendarOrders}
      />
    </>
  );
}
