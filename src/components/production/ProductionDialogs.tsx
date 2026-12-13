"use client";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle,
  CheckCircle2,
  Edit,
  Flag,
  Loader2,
  Lock,
  Play,
  Trash2,
  Truck,
} from "lucide-react";
import { pcsToDisplay } from "@/lib/bom-calculator";
import { parseLocalDate } from "@/lib/date-utils";
import type {
  ProductionEvent,
  ProductionOrder,
  ProductionPlan,
} from "@/components/production/types";

export function ProductionDialogs({
  canEdit,
  isProcessing,
  eventModalOpen,
  setEventModalOpen,
  editingEvent,
  eventDate,
  setEventDate,
  eventTitle,
  setEventTitle,
  eventNotes,
  setEventNotes,
  onSaveEvent,
  onDeleteEvent,
  editingPlan,
  setEditingPlan,
  editDate,
  setEditDate,
  editKg,
  setEditKg,
  editLot,
  setEditLot,
  editNotes,
  setEditNotes,
  onUpdatePlan,
  onUpdateCompletedLot,
  onDeletePlan,
  onStartProduction,
  onOpenCompletionModal,
  completionModalOpen,
  setCompletionModalOpen,
  actualCs,
  setActualCs,
  actualPiece,
  setActualPiece,
  onCompleteProduction,
  ordersModalOpen,
  setOrdersModalOpen,
  ordersModalDate,
  calendarOrders,
}: {
  canEdit: boolean;
  isProcessing: boolean;
  eventModalOpen: boolean;
  setEventModalOpen: (open: boolean) => void;
  editingEvent: ProductionEvent | null;
  eventDate: string;
  setEventDate: (val: string) => void;
  eventTitle: string;
  setEventTitle: (val: string) => void;
  eventNotes: string;
  setEventNotes: (val: string) => void;
  onSaveEvent: () => void;
  onDeleteEvent: () => void;
  editingPlan: ProductionPlan | null;
  setEditingPlan: (plan: ProductionPlan | null) => void;
  editDate: string;
  setEditDate: (val: string) => void;
  editKg: number | "";
  setEditKg: (val: number | "") => void;
  editLot: string;
  setEditLot: (val: string) => void;
  editNotes: string;
  setEditNotes: (val: string) => void;
  onUpdatePlan: () => void;
  onUpdateCompletedLot: () => void;
  onDeletePlan: () => void;
  onStartProduction: () => void;
  onOpenCompletionModal: (e: React.MouseEvent) => void;
  completionModalOpen: boolean;
  setCompletionModalOpen: (open: boolean) => void;
  actualCs: number | "";
  setActualCs: (val: number | "") => void;
  actualPiece: number | "";
  setActualPiece: (val: number | "") => void;
  onCompleteProduction: () => void;
  ordersModalOpen: boolean;
  setOrdersModalOpen: (open: boolean) => void;
  ordersModalDate: string;
  calendarOrders: ProductionOrder[];
}) {
  return (
    <div className="print:hidden">
      <Dialog open={eventModalOpen} onOpenChange={setEventModalOpen}>
        <DialogContent className="w-[95vw] max-w-sm bg-white p-4 md:p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-800">
              <Flag className="w-5 h-5 text-slate-600" />{" "}
              {editingEvent ? "イベントの編集" : "新規イベントの登録"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">日付</label>
              <Input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="h-10 md:h-9"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                イベント名・内容 (必須)
              </label>
              <Input
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="例: 月末棚卸、大掃除..."
                className="h-10 md:h-9 font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">備考 (任意)</label>
              <textarea
                value={eventNotes}
                onChange={(e) => setEventNotes(e.target.value)}
                placeholder="詳細なメモ..."
                className="w-full p-3 md:p-2 border border-slate-200 rounded-md text-sm resize-none h-24 md:h-20 bg-slate-50"
              />
            </div>
          </div>
          <DialogFooter className="mt-6 border-t pt-4 flex flex-col sm:flex-row gap-2 sm:justify-between">
            {editingEvent ? (
              <Button
                onClick={onDeleteEvent}
                disabled={isProcessing}
                variant="outline"
                className="w-full sm:w-auto border-red-200 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                削除
              </Button>
            ) : (
              <div className="hidden sm:block" />
            )}
            <div className="flex gap-2 w-full sm:w-auto mt-2 sm:mt-0">
              <Button
                variant="ghost"
                onClick={() => setEventModalOpen(false)}
                className="flex-1 sm:flex-none"
              >
                キャンセル
              </Button>
              <Button
                onClick={onSaveEvent}
                disabled={isProcessing || !eventTitle}
                className="flex-1 sm:flex-none bg-slate-800 hover:bg-slate-900 text-white font-bold h-10 md:h-9"
              >
                {isProcessing && <Loader2 className="animate-spin h-4 w-4 mr-2" />}保存
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingPlan} onOpenChange={(open) => !open && setEditingPlan(null)}>
        <DialogContent className="w-[95vw] max-w-md bg-white p-4 md:p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex justify-between items-center">
              <span>計画詳細 / ステータス更新</span>
            </DialogTitle>
          </DialogHeader>
          {editingPlan && (
            <div className="space-y-4 mt-2">
              <div className="bg-slate-50 p-3 rounded-lg border text-sm">
                <div className="flex items-center gap-2 mb-2">
                  <div className="text-slate-500 text-xs font-bold shrink-0">Lot番号:</div>
                  <Input
                    value={editLot}
                    onChange={(e) => setEditLot(e.target.value)}
                    disabled={
                      (editingPlan.status !== "planned" &&
                        editingPlan.status !== "completed") ||
                      !canEdit
                    }
                    className="h-8 font-black text-blue-800 bg-white border-blue-200"
                  />
                </div>
                <div className="font-bold text-lg text-blue-900 leading-tight">
                  {editingPlan.products?.name}
                </div>
                <div className="text-slate-600 mt-1">{editingPlan.products?.variant_name}</div>
                {editingPlan.order_id && (
                  <div className="text-xs text-purple-700 mt-2">
                    紐付け受注: {editingPlan.production_plan_orders?.length || 1}件
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    製造予定日
                  </label>
                  <Input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    disabled={editingPlan.status !== "planned" || !canEdit}
                    className="h-10 md:h-9"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    製造量 (kg)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={editKg}
                    onChange={(e) =>
                      setEditKg(
                        e.target.value === "" ? "" : Math.max(0, Number(e.target.value)),
                      )
                    }
                    disabled={editingPlan.status !== "planned" || !canEdit}
                    className="h-10 md:h-9 text-right font-bold text-lg"
                  />
                </div>
              </div>
              <div className="text-xs text-right text-slate-500">
                予定ケース数:{" "}
                <span className="font-bold">
                  {Math.floor(
                    (editingPlan.planned_units ||
                      editingPlan.planned_cs * (editingPlan.products?.unit_per_cs || 24)) /
                      (editingPlan.products?.unit_per_cs || 24),
                  )}{" "}
                  c/s
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">備考</label>
                <Input
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  disabled={editingPlan.status !== "planned" || !canEdit}
                  className="h-10 md:h-9"
                  placeholder="備考を入力..."
                />
              </div>

              {canEdit && (
                <div className="pt-4 border-t flex flex-col gap-3">
                  <div className="flex gap-2">
                    {editingPlan.status !== "completed" && (
                      <Button
                        onClick={onUpdatePlan}
                        disabled={isProcessing || editingPlan.status !== "planned"}
                        className="flex-1 bg-slate-800 hover:bg-slate-900 text-white h-10 md:h-9"
                      >
                        <Edit className="h-4 w-4 mr-2" /> 内容更新
                      </Button>
                    )}
                    {editingPlan.status === "completed" && (
                      <Button
                        onClick={onUpdateCompletedLot}
                        disabled={
                          isProcessing ||
                          !editLot.trim() ||
                          editLot.trim() === editingPlan.lot_code
                        }
                        className="flex-1 bg-slate-800 hover:bg-slate-900 text-white h-10 md:h-9"
                      >
                        <Edit className="h-4 w-4 mr-2" /> Lot番号を更新
                      </Button>
                    )}
                    <Button
                      onClick={onDeletePlan}
                      disabled={isProcessing}
                      variant="outline"
                      className="border-red-200 text-red-600 hover:bg-red-50 h-10 md:h-9"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />{" "}
                      {editingPlan.status === "planned" ? "削除" : "キャンセル"}
                    </Button>
                  </div>

                  {editingPlan.status === "planned" && (
                    <Button
                      onClick={onStartProduction}
                      disabled={isProcessing}
                      className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold h-12 shadow-sm text-base"
                    >
                      <Play className="h-5 w-5 mr-2" />
                      製造を開始する (在庫減算)
                    </Button>
                  )}

                  {editingPlan.status === "in_progress" && (
                    <Button
                      onClick={onOpenCompletionModal}
                      disabled={isProcessing}
                      className="w-full bg-green-600 hover:bg-green-700 text-white font-bold h-12 shadow-sm text-base"
                    >
                      <CheckCircle className="h-5 w-5 mr-2" />
                      製造を完了し、実績数を入力
                    </Button>
                  )}
                </div>
              )}
              {editingPlan.status === "completed" && (
                <div className="text-center text-sm font-bold text-green-700 bg-green-50 py-3 rounded-md border border-green-200">
                  この計画は完了し、在庫へ反映済みです。
                </div>
              )}
              {!canEdit && editingPlan.status !== "completed" && (
                <div className="text-center text-sm font-bold text-slate-500 bg-slate-50 py-3 rounded-md">
                  <Lock className="w-4 h-4 inline mr-1" />
                  閲覧モードのため処理はできません
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={completionModalOpen} onOpenChange={setCompletionModalOpen}>
        <DialogContent className="max-w-sm bg-white p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-700">
              <CheckCircle2 className="w-5 h-5" /> 製造完了と実績の登録
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="bg-slate-50 p-4 rounded-lg text-center border">
              <div className="text-xs text-slate-500 mb-1">予定ケース数</div>
              <div className="text-2xl font-black text-slate-400 line-through">
                {Math.floor(
                  (editingPlan?.planned_units ||
                    (editingPlan?.planned_cs ?? 0) *
                      (editingPlan?.products?.unit_per_cs || 24)) /
                    (editingPlan?.products?.unit_per_cs || 24),
                )}
                <span className="text-sm font-normal ml-1">c/s</span>
              </div>
            </div>

            <div className="text-center">
              <label className="block text-sm font-bold text-blue-800 mb-2">
                実際の完成数を入力してください
              </label>
              <div className="flex items-center justify-center gap-2">
                <Input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  autoFocus
                  value={actualCs}
                  onChange={(e) =>
                    setActualCs(
                      e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                    )
                  }
                  className="w-24 h-14 text-3xl font-black text-right border-blue-400 focus-visible:ring-blue-500 shadow-sm"
                />
                <span className="font-bold text-slate-500">c/s</span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={
                    editingPlan?.products?.unit_per_cs
                      ? editingPlan.products.unit_per_cs / 2 - 1
                      : 11
                  }
                  value={actualPiece}
                  onChange={(e) =>
                    setActualPiece(
                      e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                    )
                  }
                  className="w-16 h-14 text-2xl font-bold text-right border-blue-400 focus-visible:ring-blue-500 shadow-sm ml-2"
                />
                <span className="font-bold text-slate-500">p</span>
              </div>
            </div>

            {actualCs !== "" && editingPlan && (
              <div
                className={`text-center font-bold text-sm mt-4 ${
                  Number(actualCs) * (editingPlan.products?.unit_per_cs || 24) +
                    Number(actualPiece || 0) * 2 -
                    (editingPlan.planned_units ||
                      editingPlan.planned_cs * (editingPlan.products?.unit_per_cs || 24)) ===
                  0
                    ? "text-green-600"
                    : "text-amber-600"
                }`}
              >
                予定との誤差:{" "}
                {Number(actualCs) * (editingPlan.products?.unit_per_cs || 24) +
                  Number(actualPiece || 0) * 2 -
                  (editingPlan.planned_units ||
                    editingPlan.planned_cs * (editingPlan.products?.unit_per_cs || 24)) >
                0
                  ? "+"
                  : ""}
                {Math.floor(
                  (Number(actualCs) * (editingPlan.products?.unit_per_cs || 24) +
                    Number(actualPiece || 0) * 2 -
                    (editingPlan.planned_units ||
                      editingPlan.planned_cs * (editingPlan.products?.unit_per_cs || 24))) /
                    2,
                )}{" "}
                パック
              </div>
            )}
          </div>

          <DialogFooter className="mt-6 border-t pt-4 flex gap-2">
            <Button
              variant="outline"
              onClick={() => setCompletionModalOpen(false)}
              className="flex-1"
            >
              戻る
            </Button>
            <Button
              onClick={onCompleteProduction}
              disabled={isProcessing || actualCs === ""}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold"
            >
              {isProcessing ? (
                <Loader2 className="animate-spin h-4 w-4 mr-2" />
              ) : (
                <CheckCircle2 className="h-4 w-4 mr-2" />
              )}{" "}
              完了して在庫に加算
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={ordersModalOpen} onOpenChange={setOrdersModalOpen}>
        <DialogContent className="w-[95vw] max-w-md bg-white p-4 md:p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-purple-800">
              <Truck className="w-5 h-5" /> 出荷予定 (
              {ordersModalDate
                ? parseLocalDate(ordersModalDate).toLocaleDateString("ja-JP")
                : ""}
              )
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2 max-h-[60vh] overflow-y-auto pr-2">
            {calendarOrders
              .filter((o) => o.planned_ship_date === ordersModalDate)
              .map((ord) => {
                const isShipped = ord.status === "shipped";
                const unitPerCs = ord.products?.unit_per_cs || 24;
                const { cs: displayCs, p: displayP } = pcsToDisplay(ord.quantity, unitPerCs);

                return (
                  <div
                    key={ord.id}
                    className={`p-4 rounded-lg border ${
                      isShipped
                        ? "bg-slate-50 border-slate-200 opacity-70"
                        : "bg-purple-50 border-purple-200"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div
                        className={`font-bold text-base ${
                          isShipped ? "text-slate-500 line-through" : "text-slate-800"
                        }`}
                      >
                        {ord.customers?.name}
                      </div>
                      {isShipped ? (
                        <Badge className="bg-slate-200 text-slate-600 border-none shadow-none text-xs">
                          出荷済
                        </Badge>
                      ) : (
                        <Badge className="bg-purple-500 text-white border-none shadow-sm text-xs">
                          出荷予定
                        </Badge>
                      )}
                    </div>
                    <div className="flex justify-between items-end border-t border-purple-200/50 pt-2">
                      <div>
                        <div className="text-slate-700 font-bold">{ord.products?.name}</div>
                        <div className="text-xs text-slate-500">
                          {ord.products?.variant_name}
                        </div>
                        {ord.customer_order_no && (
                          <div className="text-[10px] text-slate-400 mt-1">
                            発注: {ord.customer_order_no}
                          </div>
                        )}
                      </div>
                      <div className="font-black text-purple-800 text-2xl">
                        {displayCs}{" "}
                        <span className="font-normal text-sm text-slate-500">c/s</span>
                        {displayP > 0 && (
                          <span className="text-lg ml-1">
                            {displayP}{" "}
                            <span className="text-xs font-normal text-slate-500">p</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            {calendarOrders.filter((o) => o.planned_ship_date === ordersModalDate).length === 0 && (
              <div className="text-center py-8 text-slate-400 font-bold bg-slate-50 rounded-lg">
                この日の出荷予定はありません
              </div>
            )}
          </div>
          <DialogFooter className="mt-4 border-t pt-4">
            <Button
              variant="outline"
              onClick={() => setOrdersModalOpen(false)}
              className="w-full font-bold h-10 md:h-9"
            >
              閉じる
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

