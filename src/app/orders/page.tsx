"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart,
  Plus,
  Lock,
  Printer,
  LayoutGrid,
  List,
  CheckCircle2,
  Truck,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  calculateBomRequirement,
  displayToPcs,
  pcsToDisplay,
  roundQuantity,
} from "@/lib/bom-calculator";
import { formatDateYMD, getMonday, getTodayString } from "@/lib/date-utils";
import { OrderFormDialog } from "@/components/orders/OrderFormDialog";
import { OrderGanttView } from "@/components/orders/OrderGanttView";
import { OrderListView } from "@/components/orders/OrderListView";
import { OrderCardsView } from "@/components/orders/OrderCardsView";
import { ShippedOrdersView } from "@/components/orders/ShippedOrdersView";
import { OrderConfirmationPrintView } from "@/components/orders/OrderConfirmationPrintView";
import type {
  BomSimulationEntry,
  OrderBomWithStock,
  OrderCustomer,
  OrderDetailFormData,
  OrderFormDataState,
  OrderGroup,
  OrderItem,
  OrderProduct,
  OrderShipmentRecord,
  ProductionDateEntry,
} from "@/components/orders/types";

export default function OrdersPage() {
  const { canEdit } = useAuth();
  const [orderGroups, setOrderGroups] = useState<OrderGroup[]>([]);
  const [shippedShipments, setShippedShipments] = useState<OrderShipmentRecord[]>([]);
  const [shipmentHistoryError, setShipmentHistoryError] = useState<string | null>(null);
  const [productionDates, setProductionDates] = useState<Record<string, ProductionDateEntry[]>>({});
  const [customers, setCustomers] = useState<OrderCustomer[]>([]);
  const [products, setProducts] = useState<OrderProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [printingGroup, setPrintingGroup] = useState<OrderGroup | null>(null);

  const [displayMode, setDisplayMode] = useState<"cards" | "list" | "progress" | "shipped">("cards");
  const [ganttStartDate, setGanttStartDate] = useState<string>(() =>
    formatDateYMD(getMonday(new Date())),
  );
  const [ganttWeeks, setGanttWeeks] = useState<number>(4);

  const [isOpen, setIsOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<OrderGroup | null>(null);
  const [formData, setFormData] = useState<OrderFormDataState>({
    date: getTodayString(),
    plannedShipDate: "",
    shipDate: "",
    customerId: "",
    customerOrderNo: "",
    details: [{ productId: "", cs: 0, p: 0, unitPrice: "", remarks: "", selectedName: "" }],
  });
  const [boms, setBoms] = useState<OrderBomWithStock[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const resetForm = useCallback(() => {
    setEditingGroup(null);
    setFormData({
      date: getTodayString(),
      plannedShipDate: "",
      shipDate: "",
      customerId: "",
      customerOrderNo: "",
      details: [{ productId: "", cs: 0, p: 0, unitPrice: "", remarks: "", selectedName: "" }],
    });
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setShipmentHistoryError(null);
    const [{ data: oData }, { data: cData }, { data: pData }] = await Promise.all([
      supabase
        .from("orders")
        .select(
          "*, customers (name, short_name, address, contact_name, postal_code, phone, fax), products (name, variant_name, unit_per_kg, unit_per_cs)",
        )
        .order("order_date", { ascending: false }),
      supabase.from("customers").select("id, name, address"),
      supabase.from("products").select("*"),
    ]);

    const shipmentHistory: OrderShipmentRecord[] = [];
    const shipmentPageSize = 500;
    let shipmentOffset = 0;
    let shipmentHistoryFailed = false;
    while (true) {
      const { data, error } = await supabase
        .from("shipments")
        .select(
          "id, order_id, ship_date, lot_code, qty_cs, qty_piece, orders(customer_order_no, customers(name), products(name, variant_name))",
        )
        .eq("status", "shipped")
        .order("ship_date", { ascending: false })
        .order("id", { ascending: false })
        .range(shipmentOffset, shipmentOffset + shipmentPageSize - 1);
      if (error) {
        setShipmentHistoryError(`出荷実績の取得に失敗しました: ${error.message}`);
        shipmentHistoryFailed = true;
        break;
      }

      const page = (data ?? []) as OrderShipmentRecord[];
      shipmentHistory.push(...page);
      if (page.length < shipmentPageSize) break;
      shipmentOffset += shipmentPageSize;
    }
    setShippedShipments(shipmentHistoryFailed ? [] : shipmentHistory);

    const typedOrders = (oData ?? []) as OrderItem[];
    const orderIds = typedOrders.map((order) => order.id);
    const datesByOrder: Record<string, Map<string, ProductionDateEntry>> = {};

    if (orderIds.length > 0) {
      const [{ data: planLinks }, { data: directPlans }] = await Promise.all([
        supabase
          .from("production_plan_orders")
          .select("order_id, production_plan_id, production_date_override, planned_units")
          .in("order_id", orderIds),
        supabase
          .from("production_plans")
          .select("id, order_id, production_date, planned_units, status")
          .in("order_id", orderIds),
      ]);

      let linkedPlans: Array<{
        id: string;
        production_date: string;
        planned_units: number;
        status: string;
      }> = [];
      const planIds = [...new Set((planLinks ?? []).map((link) => link.production_plan_id))];
      if (planIds.length > 0) {
        const result = await supabase
          .from("production_plans")
          .select("id, production_date, planned_units, status")
          .in("id", planIds);
        linkedPlans = result.data ?? [];
      }

      const addProductionDate = (orderId: string, entry: ProductionDateEntry) => {
        if (!datesByOrder[orderId]) datesByOrder[orderId] = new Map();
        datesByOrder[orderId].set(entry.key, entry);
      };

      const linkedPlansById = new Map(linkedPlans.map((plan) => [plan.id, plan]));
      (planLinks ?? []).forEach((link) => {
        const plan = linkedPlansById.get(link.production_plan_id);
        if (plan) {
          addProductionDate(link.order_id, {
            key: `plan:${link.production_plan_id}`,
            productionPlanId: link.production_plan_id,
            productionDate: plan.production_date,
            overrideDate: link.production_date_override,
            plannedUnits: link.planned_units,
            status: plan.status,
          });
        }
      });

      (directPlans ?? []).forEach((plan) => {
        if (!datesByOrder[plan.order_id]?.has(`plan:${plan.id}`)) {
          addProductionDate(plan.order_id, {
            key: `plan:${plan.id}`,
            productionPlanId: plan.id,
            productionDate: plan.production_date,
            overrideDate: null,
            plannedUnits: plan.planned_units,
            status: plan.status,
          });
        }
      });
    }

    const productionDateEntries = Object.fromEntries(
      Object.entries(datesByOrder).map(([orderId, entries]) => [
        orderId,
        [...entries.values()].sort((a, b) =>
          (a.overrideDate || a.productionDate || "").localeCompare(
            b.overrideDate || b.productionDate || "",
          ),
        ),
      ]),
    );

    typedOrders.forEach((order) => {
      if (!productionDateEntries[order.id]?.length) {
        productionDateEntries[order.id] = [
          {
            key: `order:${order.id}`,
            productionPlanId: null,
            productionDate: null,
            overrideDate: order.production_date_override ?? null,
            plannedUnits: 0,
            status: null,
          },
        ];
      }
    });

    setProductionDates(productionDateEntries);

    const groups: Record<string, OrderGroup> = {};
    typedOrders.forEach((o) => {
      const parts = o.id.split("-");
      const gId = parts.length > 3 ? parts.slice(0, 3).join("-") : o.id;
      if (!groups[gId]) {
        groups[gId] = {
          groupId: gId,
          customerName: o.customers?.name || "",
          customerShortName: o.customers?.short_name || "",
          customerAddress: o.customers?.address || "",
          customerContactName: o.customers?.contact_name || "",
          customerPostalCode: o.customers?.postal_code || "",
          customerPhone: o.customers?.phone || "",
          customerFax: o.customers?.fax || "",
          customerId: o.customer_id,
          customerOrderNo: o.customer_order_no || "",
          orderDate: o.order_date,
          plannedShipDate: o.planned_ship_date,
          desiredShipDate: o.desired_ship_date,
          status: o.status,
          items: [],
        };
      }
      groups[gId].items.push(o);
      if (
        o.status === "shipped" ||
        (o.status === "in_production" && groups[gId].status !== "shipped")
      ) {
        groups[gId].status = o.status;
      }
    });

    setOrderGroups(
      Object.values(groups)
        .filter((group) => group.status !== "shipped")
        .sort((a, b) => (a.plannedShipDate || "").localeCompare(b.plannedShipDate || "")),
    );
    if (cData) setCustomers(cData as OrderCustomer[]);
    if (pData) setProducts(pData as OrderProduct[]);
    resetForm();
    setLoading(false);
  }, [resetForm]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  const openModal = (group?: OrderGroup) => {
    if (group) {
      setEditingGroup(group);
      const details: OrderDetailFormData[] = group.items.map((item) => {
        const unitPerCs = item.products?.unit_per_cs || 24;
        const { cs, p } = pcsToDisplay(item.quantity, unitPerCs);
        return {
          id: item.id,
          productId: item.product_id,
          cs,
          p,
          unitPrice: (item.unit_price ?? "") as number | "",
          remarks: item.remarks || "",
          selectedName: item.products?.name || "",
        };
      });
      setFormData({
        date: group.orderDate,
        plannedShipDate: group.plannedShipDate || "",
        shipDate: group.desiredShipDate,
        customerId: group.customerId,
        customerOrderNo: group.customerOrderNo,
        details,
      });
    } else {
      resetForm();
    }
    setIsOpen(true);
  };

  const addDetailRow = () =>
    setFormData((prev) => ({
      ...prev,
      details: [
        ...prev.details,
        { productId: "", cs: 0, p: 0, unitPrice: "", remarks: "", selectedName: "" },
      ],
    }));

  const removeDetailRow = (index: number) =>
    setFormData((prev) => ({
      ...prev,
      details: prev.details.filter((_, i) => i !== index),
    }));

  const updateDetail = (
    index: number,
    field: keyof OrderDetailFormData,
    value: OrderDetailFormData[keyof OrderDetailFormData],
  ) => {
    setFormData((prev) => {
      const newDetails = [...prev.details];
      const nextDetail = { ...newDetails[index], [field]: value } as OrderDetailFormData;
      newDetails[index] = nextDetail;
      if (field === "selectedName") newDetails[index].productId = "";
      return { ...prev, details: newDetails };
    });
  };

  useEffect(() => {
    const productIds = formData.details.map((d) => d.productId).filter(Boolean);
    if (productIds.length === 0) {
      const timer = window.setTimeout(() => setBoms([]), 0);
      return () => window.clearTimeout(timer);
    }
    const fetchBoms = async () => {
      setIsSimulating(true);
      const { data: bomData } = await supabase
        .from("bom")
        .select(`*, items (id, name, item_type)`)
        .in("product_id", productIds);
      if (bomData && bomData.length > 0) {
        const mappedBoms = bomData as OrderBomWithStock[];
        const itemIds = mappedBoms.map((b) => b.item_id);
        const { data: stockData } = await supabase
          .from("item_stocks")
          .select("item_id, quantity")
          .in("item_id", itemIds);
        const stockRows = (stockData ?? []) as Array<{ item_id: string; quantity: number }>;
        const mergedBoms = mappedBoms.map((b) => {
          const stock = stockRows.find((s) => s.item_id === b.item_id);
          return {
            ...b,
            items: { ...b.items, item_stocks: stock ? [{ quantity: stock.quantity }] : [] },
          };
        });
        setBoms(mergedBoms);
      } else {
        setBoms([]);
      }
      setIsSimulating(false);
    };
    const timer = window.setTimeout(() => {
      void fetchBoms();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [formData.details]);

  const simResult: Record<string, BomSimulationEntry> = {};
  formData.details.forEach((detail) => {
    const csVal = Number(detail.cs) || 0;
    const pVal = Number(detail.p) || 0;
    if (!detail.productId || (csVal <= 0 && pVal <= 0)) return;
    const selectedProduct = products.find((p) => p.id === detail.productId);
    if (!selectedProduct) return;

    const totalPcs = displayToPcs(csVal, pVal, selectedProduct.unit_per_cs);
    const productionKg =
      selectedProduct.unit_per_kg > 0 ? totalPcs / selectedProduct.unit_per_kg : 0;
    const csCount = Math.floor(totalPcs / (selectedProduct.unit_per_cs || 24));
    const productBoms = boms.filter((b) => b.product_id === detail.productId);

    productBoms.forEach((bom) => {
      const reqQty = calculateBomRequirement(
        bom.usage_rate,
        bom.basis_type,
        productionKg,
        csCount,
      );
      const currentStock = Array.isArray(bom.items.item_stocks)
        ? bom.items.item_stocks[0]?.quantity || 0
        : 0;
      if (!simResult[bom.item_id]) {
        simResult[bom.item_id] = {
          name: bom.items.name,
          unit: bom.unit,
          required: 0,
          stock: currentStock,
          isShort: false,
        };
      }
      simResult[bom.item_id].required = roundQuantity(
        simResult[bom.item_id].required + reqQty,
      );
      simResult[bom.item_id].isShort =
        simResult[bom.item_id].required > simResult[bom.item_id].stock;
    });
  });

  const deleteOrdersAndUnlinkPlans = async (orderIds: string[]) => {
    const { error: unlinkError } = await supabase
      .from("production_plans")
      .update({ order_id: null })
      .in("order_id", orderIds);
    if (unlinkError) throw unlinkError;
    const { error } = await supabase.from("orders").delete().in("id", orderIds);
    if (error) throw error;
  };

  const handleSaveOrder = async () => {
    if (isProcessing) return;
    if (!formData.date || !formData.customerId || !formData.shipDate || !formData.plannedShipDate) {
      alert("受注日・出荷先・出荷予定日・納入期限などの必須項目を入力してください。");
      return;
    }
    const validDetails = formData.details.filter(
      (d) => d.productId && ((Number(d.cs) || 0) > 0 || (Number(d.p) || 0) > 0),
    );
    if (validDetails.length === 0) {
      alert("少なくとも1つの製品と数量を正しく入力してください。");
      return;
    }

    const existingIds = editingGroup?.items.map((item) => item.id) || [];
    const currentIds = validDetails
      .map((detail) => detail.id)
      .filter((id): id is string => Boolean(id));
    const idsToDelete = existingIds.filter((id) => !currentIds.includes(id));
    const deletedItems =
      editingGroup?.items.filter((item) => idsToDelete.includes(item.id)) || [];

    if (deletedItems.some((item) => item.status === "shipped")) {
      alert("出荷済みの製品は削除できません。");
      return;
    }
    if (
      deletedItems.some((item) => item.status === "in_production") &&
      !confirm(
        "製造中の製品を受注から削除しますか？\n紐づく製造計画は継続し、製造済みの原料在庫も戻しません。",
      )
    ) {
      return;
    }

    setIsProcessing(true);
    try {
      const dateStr = formData.date.replace(/-/g, "");
      const random3 = editingGroup
        ? editingGroup.groupId.split("-")[2]
        : Math.floor(Math.random() * 1000)
            .toString()
            .padStart(3, "0");
      const baseGroupId = `ORD-${dateStr}-${random3}`;

      const upserts = validDetails.map((detail, i) => {
        const selectedProduct = products.find((p) => p.id === detail.productId);
        const totalPcs = displayToPcs(
          Number(detail.cs) || 0,
          Number(detail.p) || 0,
          selectedProduct?.unit_per_cs || 24,
        );
        return {
          id: detail.id || `${baseGroupId}-${i}`,
          order_date: formData.date,
          planned_ship_date: formData.plannedShipDate,
          desired_ship_date: formData.shipDate,
          customer_id: formData.customerId,
          customer_order_no: formData.customerOrderNo || null,
          product_id: detail.productId,
          quantity: totalPcs,
          unit_price: Math.max(0, Number(detail.unitPrice) || 0),
          remarks: detail.remarks || null,
          production_date_override:
            editingGroup?.items.find((item) => item.id === detail.id)?.production_date_override ??
            null,
          status: editingGroup?.items.find((item) => item.id === detail.id)?.status || "received",
        };
      });

      if (idsToDelete.length > 0) await deleteOrdersAndUnlinkPlans(idsToDelete);
      const { error } = await supabase.from("orders").upsert(upserts);
      if (error) throw error;
      alert(editingGroup ? "受注データを更新しました！" : `新規受注を登録しました！(${upserts.length}件)`);
      setIsOpen(false);
      await fetchData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("エラー: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteOrder = async (group: OrderGroup) => {
    if (isProcessing) return;
    if (group.items.some((item) => item.status === "shipped")) {
      alert("出荷済みのデータが含まれているため削除できません。");
      return;
    }
    const hasInProduction = group.items.some((item) => item.status === "in_production");
    const confirmMessage = hasInProduction
      ? "この注文書を削除しますか？\n紐づく製造計画は継続し、製造済みの原料在庫は戻しません。"
      : "この注文書を本当にキャンセル（削除）しますか？";
    if (!confirm(confirmMessage)) return;

    setIsProcessing(true);
    try {
      const idsToDelete = group.items.map((item) => item.id);
      await deleteOrdersAndUnlinkPlans(idsToDelete);
      setIsOpen(false);
      await fetchData();
      alert("注文書全体をキャンセルしました。");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラーが発生しました。";
      alert("削除に失敗しました: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (printingGroup) {
    return (
      <OrderConfirmationPrintView
        group={printingGroup}
        onBack={() => setPrintingGroup(null)}
      />
    );
  }

  return (
    <div className="bg-transparent">
      {(displayMode === "list" || displayMode === "progress" || displayMode === "shipped") && (
        <style>{`
          @media print {
            header, nav, .orders-screen-controls { display: none !important; }
            main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; }
            body { background: white !important; color: black !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            @page { size: A4 landscape; margin: 8mm; }
            .orders-cards { display: none !important; }
            .orders-print-list { border: 0 !important; box-shadow: none !important; }
            .orders-print-list table { font-size: 9pt; }
            .orders-print-list thead { display: table-header-group; }
            .orders-print-list tr { break-inside: avoid; }
            .orders-shipped-list table { font-size: 9pt; }
            .orders-shipped-list thead { display: table-header-group; }
            .orders-shipped-list tr { break-inside: avoid; }
            .orders-print-hide { display: none !important; }
          }
        `}</style>
      )}

      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-800">
            <ShoppingCart className="h-6 w-6 text-blue-600" />
            受注管理
          </h1>
          {!canEdit && (
            <Badge
              variant="outline"
              className="bg-slate-100 text-slate-500 border-slate-300 px-3 py-1 shadow-sm"
            >
              <Lock className="w-3 h-3 mr-1" />
              閲覧モード
            </Badge>
          )}
        </div>
        <div className="orders-screen-controls flex flex-wrap justify-end gap-2">
          <Button
            variant={displayMode === "cards" ? "default" : "outline"}
            onClick={() => setDisplayMode("cards")}
            className={displayMode === "cards" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
          >
            <LayoutGrid className="h-4 w-4 mr-2" />
            カード
          </Button>
          <Button
            variant={displayMode === "list" ? "default" : "outline"}
            onClick={() => setDisplayMode("list")}
            className={displayMode === "list" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
          >
            <List className="h-4 w-4 mr-2" />
            一覧
          </Button>
          <Button
            variant={displayMode === "progress" ? "default" : "outline"}
            onClick={() => setDisplayMode("progress")}
            className={
              displayMode === "progress" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""
            }
          >
            <CheckCircle2 className="h-4 w-4 mr-2" />
            進捗表
          </Button>
          <Button
            variant={displayMode === "shipped" ? "default" : "outline"}
            onClick={() => setDisplayMode("shipped")}
            className={displayMode === "shipped" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
          >
            <Truck className="h-4 w-4 mr-2" />
            出荷済一覧
          </Button>
          {(displayMode === "list" || displayMode === "progress" || displayMode === "shipped") && (
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" />
              印刷/PDF保存
            </Button>
          )}
          {canEdit && (
            <Button
              onClick={() => openModal()}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm"
            >
              <Plus className="h-4 w-4 mr-2" />
              新規受注登録
            </Button>
          )}
        </div>
      </div>

      <OrderFormDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        editingGroup={editingGroup}
        formData={formData}
        setFormData={setFormData}
        customers={customers}
        products={products}
        simResult={simResult}
        isSimulating={isSimulating}
        isProcessing={isProcessing}
        onAddDetailRow={addDetailRow}
        onRemoveDetailRow={removeDetailRow}
        onUpdateDetail={updateDetail}
        onSave={() => void handleSaveOrder()}
        onDelete={(group) => void handleDeleteOrder(group)}
      />

      {displayMode === "progress" && (
        <OrderGanttView
          orderGroups={orderGroups}
          productionDates={productionDates}
          loading={loading}
          canEdit={canEdit}
          ganttStartDate={ganttStartDate}
          setGanttStartDate={setGanttStartDate}
          ganttWeeks={ganttWeeks}
          setGanttWeeks={setGanttWeeks}
          onEditGroup={openModal}
        />
      )}

      {displayMode === "list" && (
        <OrderListView
          orderGroups={orderGroups}
          productionDates={productionDates}
          canEdit={canEdit}
          onEditGroup={openModal}
        />
      )}

      {displayMode === "cards" && (
        <OrderCardsView
          orderGroups={orderGroups}
          canEdit={canEdit}
          onEditGroup={openModal}
          onPrintOrder={setPrintingGroup}
        />
      )}

      {displayMode === "shipped" && (
        <ShippedOrdersView
          shipments={shippedShipments}
          loading={loading}
          error={shipmentHistoryError}
        />
      )}
    </div>
  );
}
