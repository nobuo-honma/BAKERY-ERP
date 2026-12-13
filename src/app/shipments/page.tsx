"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Truck, Loader2, Lock, FileText } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { displayToPcs, pcsToDisplay } from "@/lib/bom-calculator";
import { getTodayString, parseLocalDate } from "@/lib/date-utils";
import { processShipmentTx, type ShipmentLineInput } from "@/lib/erp-transactions";
import { ShipmentPrintView } from "@/components/shipments/ShipmentPrintView";
import { ShipmentAllocationPanel } from "@/components/shipments/ShipmentAllocationPanel";
import type {
  ShipmentItem,
  ShipmentOrder,
  ShipmentOrderGroup,
  ShipmentProductStock,
} from "@/components/shipments/types";

export default function ShipmentsPage() {
  const { canEdit } = useAuth();
  const [viewMode, setViewMode] = useState<"list" | "print">("list");
  const [loading, setLoading] = useState(true);

  const [orderGroups, setOrderGroups] = useState<ShipmentOrderGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<ShipmentOrderGroup | null>(null);
  const [groupedStocks, setGroupedStocks] = useState<Record<string, ShipmentProductStock[]>>({});
  const [shipments, setShipments] = useState<ShipmentItem[]>([]);

  const [filterPrintDate, setFilterPrintDate] = useState<string>("");
  const [shipInputs, setShipInputs] = useState<Record<string, { cs: number | ""; p: number | "" }>>(
    {},
  );
  const [shipDate, setShipDate] = useState(getTodayString);
  const [shipTime, setShipTime] = useState("13:00");
  const [isOrderCompleted, setIsOrderCompleted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("orders")
      .select("*, customers(name), products(name, variant_name, unit_per_cs)")
      .in("status", ["received", "in_production"])
      .order("planned_ship_date", { ascending: true });

    if (data) {
      const groups: Record<string, ShipmentOrderGroup> = {};
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      const monthStartDate = `${monthStart.getFullYear()}-${String(
        monthStart.getMonth() + 1,
      ).padStart(2, "0")}-01`;

      (data as ShipmentOrder[]).forEach((o) => {
        const plannedShipDate = o.planned_ship_date || o.desired_ship_date;
        if (plannedShipDate && plannedShipDate < monthStartDate) return;

        const parts = o.id.split("-");
        const gId = o.customer_order_no
          ? `${o.customer_order_no}_${o.customer_id}_${o.planned_ship_date}`
          : parts.length > 3
            ? parts.slice(0, 3).join("-")
            : o.id;

        if (!groups[gId]) {
          const targetDate = parseLocalDate(plannedShipDate);
          groups[gId] = {
            groupId: gId,
            customerOrderNo: o.customer_order_no || "",
            plannedShipDate,
            desiredShipDate: o.desired_ship_date,
            customerName: o.customers?.name || "",
            items: [],
            isLate: !Number.isNaN(targetDate.getTime()) && targetDate < today,
          };
        }
        groups[gId].items.push(o);
      });
      setOrderGroups(Object.values(groups));
    }

    const { data: sData } = await supabase
      .from("shipments")
      .select(
        "*, orders(product_id, desired_ship_date, planned_ship_date, customer_order_no, customers(name), products(name, variant_name, unit_per_cs))",
      )
      .order("ship_date", { ascending: false })
      .limit(100);
    if (sData) setShipments(sData as ShipmentItem[]);

    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchOrders();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchOrders]);

  const availableShipDates = useMemo(() => {
    const dates = shipments.map((s) => s.ship_date.split("T")[0]);
    return Array.from(new Set(dates)).sort((a, b) => b.localeCompare(a));
  }, [shipments]);

  const effectiveFilterPrintDate = useMemo(() => {
    if (filterPrintDate) return filterPrintDate;
    return availableShipDates[0] || "";
  }, [availableShipDates, filterPrintDate]);

  const filteredShipments = useMemo(() => {
    if (!effectiveFilterPrintDate) return shipments;
    return shipments.filter((s) => s.ship_date.startsWith(effectiveFilterPrintDate));
  }, [shipments, effectiveFilterPrintDate]);

  const handleSelectGroup = async (group: ShipmentOrderGroup) => {
    setSelectedGroup(group);
    setShipInputs({});
    setIsOrderCompleted(true);
    setShipTime("13:00");
    setShipDate(group.plannedShipDate || getTodayString());

    const productIds = group.items.map((i) => i.product_id);
    const { data, error } = await supabase
      .from("product_stocks")
      .select("*, products(name, variant_name, unit_per_cs)")
      .in("product_id", productIds)
      .gt("total_pieces", 0)
      .order("expiry_date", { ascending: true });

    if (error) {
      console.error("在庫取得エラー:", error);
      alert("在庫の取得に失敗しました。");
      return;
    }

    const gStocks: Record<string, ShipmentProductStock[]> = {};
    ((data ?? []) as ShipmentProductStock[]).forEach((s) => {
      if (!gStocks[s.product_id]) gStocks[s.product_id] = [];
      gStocks[s.product_id].push(s);
    });
    setGroupedStocks(gStocks);
  };

  const handleInputChange = (stockId: string, field: "cs" | "p", value: string) => {
    if (value === "") {
      setShipInputs((prev) => ({
        ...prev,
        [stockId]: { ...prev[stockId], [field]: "" },
      }));
      return;
    }
    const parsed = Math.max(0, Math.floor(Number(value) || 0));
    setShipInputs((prev) => ({
      ...prev,
      [stockId]: { ...prev[stockId], [field]: parsed },
    }));
  };

  const handleSaveShipment = async () => {
    if (!selectedGroup || isProcessing) return;
    const hasInput = Object.values(shipInputs).some(
      (input) => (Number(input?.cs) || 0) > 0 || (Number(input?.p) || 0) > 0,
    );
    if (!hasInput) {
      alert("出荷する数量を入力してください。");
      return;
    }

    setIsProcessing(true);
    try {
      const lines: ShipmentLineInput[] = [];
      const completedOrderIds: string[] = [];
      const shipDateTimeStr = `${shipDate || getTodayString()}T${shipTime || "13:00"}:00`;

      for (const order of selectedGroup.items) {
        const stocksForProduct = groupedStocks[order.product_id] || [];
        const unitPerCs = order.products?.unit_per_cs || 24;
        let totalShippedForThisOrder = 0;

        for (const stock of stocksForProduct) {
          const input = shipInputs[stock.id];
          const inputCs = Number(input?.cs) || 0;
          const inputP = Number(input?.p) || 0;
          const shipTotalPcs = displayToPcs(inputCs, inputP, unitPerCs);

          if (shipTotalPcs > 0) {
            if (shipTotalPcs > stock.total_pieces) {
              alert(
                `Lot[${stock.lot_code}] の出荷数(${shipTotalPcs}個)が現在庫(${stock.total_pieces}個)を超えています！`,
              );
              setIsProcessing(false);
              return;
            }
            lines.push({
              order_id: order.id,
              stock_id: stock.id,
              lot_code: stock.lot_code,
              product_id: stock.product_id,
              expiry_date: stock.expiry_date,
              current_total_pieces: stock.total_pieces,
              unit_per_cs: unitPerCs,
              qty_cs: inputCs,
              qty_piece: inputP,
            });
            totalShippedForThisOrder += shipTotalPcs;
          }
        }
        if (totalShippedForThisOrder > 0 || isOrderCompleted) {
          completedOrderIds.push(order.id);
        }
      }

      await processShipmentTx({
        shipDateTimeStr,
        customerName: selectedGroup.customerName,
        completeOrderIds: isOrderCompleted ? completedOrderIds : [],
        lines,
      });

      if (isOrderCompleted) {
        setSelectedGroup(null);
      } else {
        await handleSelectGroup(selectedGroup);
      }

      alert("出荷処理が完了し、在庫から正確に減算されました！");
      await fetchOrders();
    } catch (err: unknown) {
      console.error(err);
      const message = err instanceof Error ? err.message : "不明なエラーです";
      alert("エラー: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (viewMode === "print") {
    return (
      <ShipmentPrintView
        filteredShipments={filteredShipments}
        availableShipDates={availableShipDates}
        filterPrintDate={effectiveFilterPrintDate}
        onChangeFilterPrintDate={setFilterPrintDate}
        onBack={() => setViewMode("list")}
      />
    );
  }

  return (
    <div className="bg-transparent">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-800">
            <Truck className="h-6 w-6 text-blue-600" /> 出荷管理 (引当・実績登録)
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
        <Button
          onClick={() => setViewMode("print")}
          className="bg-slate-800 hover:bg-slate-900 text-white font-bold shadow-sm h-12 md:h-10"
        >
          <FileText className="h-4 w-4 mr-2" /> 出荷実績から管理票(PDF)を作成
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="w-full lg:w-[35%]">
          <h2 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
            <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-xs">
              1
            </span>{" "}
            出荷予定の注文書を選択
          </h2>
          <div className="space-y-3 h-[calc(100vh-150px)] overflow-y-auto pr-2 pb-10">
            {orderGroups.map((group) => (
              <Card
                key={group.groupId}
                onClick={() => void handleSelectGroup(group)}
                className={`cursor-pointer transition-all border-2 ${
                  selectedGroup?.groupId === group.groupId
                    ? "border-blue-500 bg-blue-50 shadow-md transform scale-[1.02]"
                    : "border-slate-200 hover:border-blue-300"
                }`}
              >
                <CardHeader className="p-4 pb-2 bg-white rounded-t-lg border-b">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex flex-col">
                      {group.customerOrderNo && (
                        <Badge
                          variant="outline"
                          className="w-fit text-[10px] bg-white text-blue-700 font-bold border-blue-200 py-0 mb-1"
                        >
                          <FileText className="w-3 h-3 mr-1" />
                          発注: {group.customerOrderNo}
                        </Badge>
                      )}
                      <CardTitle className="text-lg text-slate-800 leading-tight">
                        {group.customerName}
                      </CardTitle>
                    </div>
                    <Badge
                      className={`${
                        group.isLate ? "bg-red-500 text-white" : "bg-blue-100 text-blue-800"
                      } border-none shadow-sm text-xs`}
                    >
                      出荷予定: {parseLocalDate(group.plannedShipDate).toLocaleDateString("ja-JP")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-0 bg-slate-50 rounded-b-lg">
                  <div className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const unitPerCs = item.products?.unit_per_cs || 24;
                      const { cs, p } = pcsToDisplay(item.quantity, unitPerCs);
                      return (
                        <div
                          key={item.id}
                          className="px-4 py-2.5 flex justify-between items-center text-sm bg-white"
                        >
                          <div className="font-bold text-slate-700 truncate mr-2">
                            {item.products?.name}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              ({item.products?.variant_name})
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-bold text-slate-500">受注数:</span>
                            <span className="font-black text-lg text-blue-600">
                              {cs} <span className="text-[10px] font-normal text-slate-500">c/s</span>
                              {p > 0 && (
                                <span className="text-slate-700 ml-1">
                                  {p} <span className="text-[10px] font-normal text-slate-500">p</span>
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
            {loading && orderGroups.length === 0 && (
              <div className="text-center py-12">
                <Loader2 className="animate-spin h-8 w-8 text-slate-400 mx-auto" />
              </div>
            )}
            {!loading && orderGroups.length === 0 && (
              <div className="text-center py-12 text-slate-500 border border-dashed rounded-lg bg-white">
                出荷待ちのデータはありません。
              </div>
            )}
          </div>
        </div>

        <div className="w-full lg:w-[65%] flex flex-col gap-4">
          <h2 className="font-bold text-slate-700 mb-1 flex items-center gap-2">
            <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-xs">
              2
            </span>{" "}
            出荷するLotと数量を入力
          </h2>
          <ShipmentAllocationPanel
            selectedGroup={selectedGroup}
            groupedStocks={groupedStocks}
            shipInputs={shipInputs}
            shipDate={shipDate}
            shipTime={shipTime}
            isOrderCompleted={isOrderCompleted}
            isProcessing={isProcessing}
            canEdit={canEdit}
            onChangeShipDate={setShipDate}
            onChangeShipTime={setShipTime}
            onChangeOrderCompleted={setIsOrderCompleted}
            onInputChange={handleInputChange}
            onSaveShipment={() => void handleSaveShipment()}
          />
        </div>
      </div>
    </div>
  );
}
