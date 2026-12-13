"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Factory,
  ListPlus,
  Loader2,
  Lock,
  PackageCheck,
} from "lucide-react";
import { pcsToDisplay } from "@/lib/bom-calculator";
import { parseLocalDate } from "@/lib/date-utils";
import type {
  ProductionOrder,
  ProductionPlan,
  ProductionProduct,
} from "@/components/production/types";

export function PlanCreatePanel({
  canEdit,
  orders,
  plans,
  products,
  multiOrderSelection,
  selectedOrderIds,
  selectedOrders,
  selectedOrder,
  selectedOrderRemainingPieces,
  isStockProduction,
  stockProductId,
  planDate,
  planKg,
  planNotes,
  calculatedLot,
  calculatedExpiry,
  calculatedCs,
  isProcessing,
  onToggleMultiOrderSelection,
  onToggleOrder,
  onSelectOrder,
  onChangeStockProductId,
  onChangePlanDate,
  onChangePlanKg,
  onChangePlanNotes,
  onChangeCalculatedLot,
  onSavePlan,
  onOpenEditDialog,
}: {
  canEdit: boolean;
  orders: ProductionOrder[];
  plans: ProductionPlan[];
  products: ProductionProduct[];
  multiOrderSelection: boolean;
  selectedOrderIds: string[];
  selectedOrders: ProductionOrder[];
  selectedOrder: ProductionOrder | null;
  selectedOrderRemainingPieces: number;
  isStockProduction: boolean;
  stockProductId: string;
  planDate: string;
  planKg: number | "";
  planNotes: string;
  calculatedLot: string;
  calculatedExpiry: string;
  calculatedCs: number;
  isProcessing: boolean;
  onToggleMultiOrderSelection: () => void;
  onToggleOrder: (order: ProductionOrder) => void;
  onSelectOrder: (order: ProductionOrder) => void;
  onChangeStockProductId: (id: string) => void;
  onChangePlanDate: (date: string) => void;
  onChangePlanKg: (kg: number | "") => void;
  onChangePlanNotes: (notes: string) => void;
  onChangeCalculatedLot: (lot: string) => void;
  onSavePlan: () => void;
  onOpenEditDialog: (e: React.MouseEvent, plan: ProductionPlan) => void;
}) {
  return (
    <div className="flex flex-col lg:flex-row gap-6">
      <div className="w-full lg:w-[35%]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-bold text-slate-700 flex items-center gap-2">
            <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-xs">
              1
            </span>
            未計画の残数がある受注
          </h2>
          {canEdit && (
            <Button
              variant={multiOrderSelection ? "default" : "outline"}
              size="sm"
              onClick={onToggleMultiOrderSelection}
              className="shrink-0"
            >
              {multiOrderSelection ? "複数選択を終了" : "複数受注を選択"}
            </Button>
          )}
        </div>
        {multiOrderSelection && (
          <p className="text-xs text-slate-500 mb-2">
            同じ製品の受注を選択してください。選択した未計画残数を合計して一つのLotで製造します。
          </p>
        )}
        <div className="space-y-3 h-[calc(100vh-200px)] overflow-y-auto pr-2 pb-10">
          {orders.map((order) => {
            const unitPerCs = order.products?.unit_per_cs || 24;
            const { cs: displayCs, p: displayP } = pcsToDisplay(order.remainPieces, unitPerCs);
            const { cs: totalCs, p: totalP } = pcsToDisplay(order.quantity, unitPerCs);
            const isSelected = selectedOrderIds.includes(order.id);
            const isIncompatible =
              multiOrderSelection &&
              selectedOrders.length > 0 &&
              selectedOrders[0].product_id !== order.product_id;

            return (
              <Card
                key={order.id}
                onClick={() =>
                  multiOrderSelection ? onToggleOrder(order) : onSelectOrder(order)
                }
                className={`${
                  isIncompatible ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                } transition-all border-2 ${
                  isSelected
                    ? "border-blue-500 bg-blue-50 shadow-md transform scale-[1.02]"
                    : "border-slate-200 hover:border-blue-300"
                }`}
              >
                <CardHeader className="p-4 pb-2 bg-white rounded-t-lg">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {multiOrderSelection && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={isIncompatible && !isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => onToggleOrder(order)}
                          aria-label={`${order.customers?.name || "受注"}を選択`}
                        />
                      )}
                      {order.id}
                    </div>
                    <Badge className="bg-slate-100 text-slate-800 border-none shadow-sm text-xs">
                      出荷:{" "}
                      {parseLocalDate(
                        order.planned_ship_date || order.desired_ship_date,
                      ).toLocaleDateString("ja-JP")}
                    </Badge>
                  </div>
                  <CardTitle className="text-base text-slate-800 leading-tight mt-1">
                    {order.customers?.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-2 text-sm text-slate-600 bg-white rounded-b-lg">
                  <div className="font-bold text-slate-800 mb-2">
                    {order.products?.name} ({order.products?.variant_name})
                  </div>
                  <div className="flex items-center justify-between border-t pt-2">
                    <span className="text-xs text-slate-500">
                      全体: {totalCs} c/s {totalP > 0 && `${totalP} p`}
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xs text-slate-500">未計画残数:</span>
                      <span className="font-black text-xl text-red-600">{displayCs}</span>
                      <span className="text-xs font-normal text-slate-500">c/s</span>
                      {displayP > 0 && (
                        <>
                          <span className="font-bold text-lg text-slate-700 ml-1">
                            {displayP}
                          </span>
                          <span className="text-[10px] font-normal text-slate-500">p</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-blue-500 h-full transition-all"
                      style={{
                        width: `${Math.min(100, (order.plannedPieces / Math.max(1, order.quantity)) * 100)}%`,
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="w-full lg:w-[65%] flex flex-col gap-4">
        <h2 className="font-bold text-slate-700 mb-1 flex items-center gap-2">
          <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-xs">
            2
          </span>
          日別の製造予定を入力
        </h2>

        {canEdit ? (
          <Card className="border-slate-200 shadow-sm overflow-hidden shrink-0">
            {selectedOrder || isStockProduction ? (
              <div className="p-4 md:p-6">
                <div className="bg-slate-100 p-4 rounded-md mb-6 flex flex-col md:flex-row md:justify-between md:items-center gap-4 border border-slate-200 shadow-inner">
                  {isStockProduction ? (
                    <div className="w-full">
                      <div className="text-xs text-slate-500 font-bold mb-1 flex items-center gap-1">
                        <PackageCheck className="w-3 h-3" /> 見込み生産 (在庫補充)
                      </div>
                      <select
                        value={stockProductId}
                        onChange={(e) => onChangeStockProductId(e.target.value)}
                        className="w-full border-slate-300 rounded p-2 text-sm font-bold bg-white focus:ring-blue-500"
                      >
                        <option value="">製造する製品を選択してください...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.variant_name})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="text-xs text-slate-500 mb-1">対象製品</div>
                        <div className="font-bold text-lg text-slate-800">
                          {selectedOrder?.products?.name} ({selectedOrder?.products?.variant_name})
                        </div>
                      </div>
                      <div className="md:text-right border-t md:border-none pt-2 md:pt-0 mt-2 md:mt-0">
                        <div className="text-xs text-slate-500 mb-1">
                          {multiOrderSelection
                            ? `選択した${selectedOrders.length}受注の合計残数`
                            : "この受注の残数"}
                        </div>
                        {(() => {
                          const rem = pcsToDisplay(
                            multiOrderSelection
                              ? selectedOrderRemainingPieces
                              : selectedOrder?.remainPieces || 0,
                            selectedOrder?.products?.unit_per_cs || 24,
                          );
                          return (
                            <div className="font-black text-2xl text-red-600">
                              {rem.cs}{" "}
                              <span className="text-sm font-normal text-slate-500">c/s</span>
                              {rem.p > 0 && (
                                <span className="ml-1 text-xl">
                                  {rem.p}{" "}
                                  <span className="text-xs font-normal text-slate-500">p</span>
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-bold mb-2 text-slate-700 flex items-center gap-1">
                        <CalendarIcon className="h-4 w-4" /> 製造予定日
                      </label>
                      <Input
                        type="date"
                        value={planDate}
                        onChange={(e) => onChangePlanDate(e.target.value)}
                        className="text-lg bg-white h-12 border-blue-300 shadow-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold mb-2 text-slate-700">
                        この日の製造量 (kg)
                      </label>
                      <div className="flex items-center gap-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={planKg}
                          onChange={(e) =>
                            onChangePlanKg(
                              e.target.value === "" ? "" : Math.max(0, Number(e.target.value)),
                            )
                          }
                          className="text-xl font-bold bg-white h-12 text-right border-blue-300 shadow-sm"
                        />
                        <span className="text-lg font-bold text-slate-500">kg</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-2 text-right">
                        {multiOrderSelection
                          ? "選択受注の残数から算出（変更できます）"
                          : "自動計算（変更できます）"}{" "}
                        👉 <span className="font-bold text-blue-700 text-sm">{calculatedCs} c/s</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col h-full">
                    <label className="block text-sm font-bold mb-2 text-slate-700">
                      備考 (任意)
                    </label>
                    <textarea
                      value={planNotes}
                      onChange={(e) => onChangePlanNotes(e.target.value)}
                      className="flex-1 w-full p-3 border rounded-md text-sm border-blue-300 shadow-sm min-h-25 resize-none"
                    />
                  </div>
                </div>

                <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-5 relative">
                  <h3 className="font-bold text-blue-900 mb-3 flex items-center gap-2 text-md">
                    <PackageCheck className="h-5 w-5" /> 発行されるLot情報
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white p-3 rounded-md border border-blue-100 shadow-sm text-center">
                      <div className="text-xs font-bold text-slate-500 mb-1">製造Lot番号</div>
                      <Input
                        value={calculatedLot}
                        onChange={(e) => onChangeCalculatedLot(e.target.value)}
                        className="text-xl font-black text-blue-700 tracking-wider text-center border-blue-200 h-10"
                        placeholder="自動計算"
                      />
                    </div>
                    <div className="bg-white p-3 rounded-md border border-blue-100 shadow-sm text-center">
                      <div className="text-xs font-bold text-slate-500 mb-1">賞味期限</div>
                      <div className="text-2xl font-black text-slate-800 tracking-wider">
                        {calculatedExpiry
                          ? parseLocalDate(calculatedExpiry).toLocaleDateString("ja-JP")
                          : "-"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <Button
                    onClick={onSavePlan}
                    disabled={
                      isProcessing ||
                      !planKg ||
                      Number(planKg) <= 0 ||
                      !calculatedLot.trim() ||
                      (isStockProduction && !stockProductId)
                    }
                    className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white h-12 px-6 font-bold shadow-sm"
                  >
                    {isProcessing ? (
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    ) : (
                      <ListPlus className="h-5 w-5 mr-2" />
                    )}{" "}
                    計画を追加する
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-16 text-center text-slate-400 flex flex-col items-center bg-slate-50">
                <Factory className="h-16 w-16 mb-4 opacity-30 text-blue-500" />
                <p className="text-xl font-bold text-slate-500">
                  リストから受注を選ぶか、見込み生産を開始してください
                </p>
              </div>
            )}
          </Card>
        ) : (
          <Card className="border-slate-200 bg-slate-50 opacity-70">
            <CardContent className="p-16 text-center text-slate-500">
              <Lock className="w-12 h-12 mx-auto mb-4 text-slate-300" />
              <p className="font-bold">閲覧モードのため、新規計画の追加はできません。</p>
            </CardContent>
          </Card>
        )}

        {!selectedOrder && (
          <div className="mt-4">
            <h2 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" /> 直近の製造計画一覧
            </h2>
            <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead>予定日</TableHead>
                    <TableHead>Lot / 製品</TableHead>
                    <TableHead className="text-right">数量(c/s)</TableHead>
                    <TableHead className="text-center w-24">状態</TableHead>
                    <TableHead className="w-20 text-center">詳細</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((plan) => {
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
                      <TableRow key={plan.id}>
                        <TableCell>
                          <div className="font-bold text-slate-700">
                            {parseLocalDate(plan.production_date).toLocaleDateString("ja-JP")}
                          </div>
                          {!plan.order_id && (
                            <Badge className="bg-slate-100 text-slate-500 border-none shadow-none text-[10px] mt-1 py-0">
                              見込み生産
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-blue-600">{plan.lot_code}</div>
                          <div className="text-xs text-slate-600">{plan.products?.name}</div>
                          {(plan.production_plan_orders?.length || 0) > 1 && (
                            <div className="text-[10px] text-purple-700">
                              受注 {plan.production_plan_orders?.length}件をまとめて製造
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-bold">
                          {displayCs} c/s
                          {isCompleted && displayP > 0 && (
                            <span className="ml-1">{displayP} p</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {plan.status === "planned" && (
                            <Badge className="bg-blue-100 text-blue-700 border-none shadow-sm">
                              計画
                            </Badge>
                          )}
                          {plan.status === "in_progress" && (
                            <Badge className="bg-amber-500 text-white border-none shadow-sm">
                              製造中
                            </Badge>
                          )}
                          {plan.status === "completed" && (
                            <Badge className="bg-green-600 text-white border-none shadow-sm">
                              完了
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) =>
                              canEdit ? onOpenEditDialog(e, plan) : alert("閲覧モードです")
                            }
                            className="text-blue-600 border-blue-200 hover:bg-blue-50"
                          >
                            確認
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

