"use client";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calculator, Loader2, Plus, Save, ShoppingCart, Trash2, X } from "lucide-react";
import type {
  BomSimulationEntry,
  OrderCustomer,
  OrderDetailFormData,
  OrderFormDataState,
  OrderGroup,
  OrderProduct,
} from "@/components/orders/types";

export function OrderFormDialog({
  open,
  onOpenChange,
  editingGroup,
  formData,
  setFormData,
  customers,
  products,
  simResult,
  isSimulating,
  isProcessing,
  onAddDetailRow,
  onRemoveDetailRow,
  onUpdateDetail,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGroup: OrderGroup | null;
  formData: OrderFormDataState;
  setFormData: React.Dispatch<React.SetStateAction<OrderFormDataState>>;
  customers: OrderCustomer[];
  products: OrderProduct[];
  simResult: Record<string, BomSimulationEntry>;
  isSimulating: boolean;
  isProcessing: boolean;
  onAddDetailRow: () => void;
  onRemoveDetailRow: (index: number) => void;
  onUpdateDetail: (
    index: number,
    field: keyof OrderDetailFormData,
    value: OrderDetailFormData[keyof OrderDetailFormData],
  ) => void;
  onSave: () => void;
  onDelete: (group: OrderGroup) => void;
}) {
  const productNames = Array.from(new Set(products.map((p) => p.name)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] lg:max-w-6xl bg-white max-h-[95vh] flex flex-col p-6">
        <DialogHeader className="shrink-0">
          <DialogTitle className="text-xl flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />{" "}
            {editingGroup ? "受注内容の編集 / キャンセル" : "新規受注の登録"}
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto pr-4 mr-4 py-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4 bg-slate-50 p-6 rounded-lg border shadow-inner">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-700">受注日</label>
                  <Input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-700">発注番号</label>
                  <Input
                    value={formData.customerOrderNo}
                    onChange={(e) => setFormData({ ...formData, customerOrderNo: e.target.value })}
                    className="bg-white border-blue-300 text-sm"
                    placeholder="FAX・注番"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-700">
                    出荷先名(納入先)<span className="text-red-500">*</span>
                  </label>
                  <Input
                    list="customers-list"
                    placeholder="検索..."
                    value={formData.customerId}
                    onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                    className="bg-white border-blue-300 text-sm font-bold"
                  />
                  <datalist id="customers-list">
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 bg-white p-3 rounded border border-blue-200">
                <div>
                  <label className="block text-xs font-bold mb-1 text-blue-800">
                    工場からの出荷予定日 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={formData.plannedShipDate}
                    onChange={(e) => setFormData({ ...formData, plannedShipDate: e.target.value })}
                    className="bg-white border-blue-400 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-700">
                    納入期限(着予定日)<span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={formData.shipDate}
                    onChange={(e) => setFormData({ ...formData, shipDate: e.target.value })}
                    className="bg-white border-slate-300 font-bold"
                  />
                </div>
              </div>
              <div className="bg-blue-50/50 p-4 mx-2 rounded-md border border-blue-100 space-y-3">
                <label className="block text-sm font-bold text-blue-900 mb-2">
                  注文製品と数量 <span className="text-red-500">*</span>
                </label>
                {formData.details.map((detail, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-2 bg-white p-3 rounded border shadow-sm relative"
                  >
                    <div className="flex flex-col sm:flex-row items-end gap-2">
                      <div className="w-full sm:flex-1">
                        <label className="block text-[10px] font-bold mb-1 text-slate-500">
                          1. 品目
                        </label>
                        <select
                          className="w-full border-slate-200 rounded p-2 text-sm bg-white font-bold"
                          value={detail.selectedName}
                          onChange={(e) => onUpdateDetail(idx, "selectedName", e.target.value)}
                        >
                          <option value="">選択</option>
                          {productNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-full sm:flex-1">
                        <label className="block text-[10px] font-bold mb-1 text-slate-500">
                          2. テキスト(味)
                        </label>
                        <select
                          className="w-full border-slate-200 rounded p-2 text-sm bg-white disabled:bg-slate-50"
                          value={detail.productId}
                          onChange={(e) => onUpdateDetail(idx, "productId", e.target.value)}
                          disabled={!detail.selectedName}
                        >
                          <option value="">選択</option>
                          {products
                            .filter((p) => p.name === detail.selectedName)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.variant_name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="w-full sm:w-20">
                        <label className="block text-[10px] font-bold mb-1 text-slate-500">
                          3. c/s
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={detail.cs !== undefined ? detail.cs : ""}
                          onChange={(e) =>
                            onUpdateDetail(
                              idx,
                              "cs",
                              e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            )
                          }
                          className="font-bold text-right h-9"
                        />
                      </div>
                      <div className="w-full sm:w-20">
                        <label className="block text-[10px] font-bold mb-1 text-slate-500">
                          4. p(パック)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={detail.p !== undefined ? detail.p : ""}
                          onChange={(e) =>
                            onUpdateDetail(
                              idx,
                              "p",
                              e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            )
                          }
                          className="font-bold text-right h-9"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-2 mt-1 pt-2 border-t border-slate-100 border-dashed">
                      <div className="w-full sm:w-1/3 flex items-center gap-1">
                        <label className="text-[10px] font-bold text-slate-500 shrink-0">
                          単価 ¥
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={detail.unitPrice !== undefined ? detail.unitPrice : ""}
                          onChange={(e) =>
                            onUpdateDetail(
                              idx,
                              "unitPrice",
                              e.target.value === "" ? "" : Math.max(0, Number(e.target.value) || 0),
                            )
                          }
                          className="h-8 text-sm text-right font-bold"
                          placeholder="任意"
                        />
                      </div>
                      <div className="w-full sm:flex-1 flex items-center gap-1">
                        <label className="text-[10px] font-bold text-slate-500 shrink-0">摘要</label>
                        <Input
                          value={detail.remarks}
                          onChange={(e) => onUpdateDetail(idx, "remarks", e.target.value)}
                          className="h-8 text-xs text-slate-600"
                          placeholder="備考..."
                        />
                      </div>
                    </div>
                    {formData.details.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onRemoveDetailRow(idx)}
                        className="h-9 w-9 text-red-500 hover:bg-red-50 absolute -right-2 -top-2 bg-white rounded-full border shadow-sm"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onAddDetailRow}
                  className="w-full mt-2 border-blue-300 text-blue-700 bg-white hover:bg-blue-50 font-bold"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  品目を追加する
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-5 h-full shadow-inner">
                <h3 className="font-bold text-blue-900 flex items-center gap-2 mb-4 text-lg">
                  <Calculator className="h-6 w-6" />
                  合算 必要資材シミュレーション
                </h3>
                {Object.keys(simResult).length > 0 ? (
                  <div className="overflow-x-auto rounded-md border shadow-sm">
                    <Table className="bg-white">
                      <TableHeader className="bg-slate-100">
                        <TableRow>
                          <TableHead className="font-bold text-slate-700">必要品</TableHead>
                          <TableHead className="text-right font-bold text-slate-700">
                            必要量
                          </TableHead>
                          <TableHead className="text-right font-bold text-slate-700">
                            現在庫
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isSimulating ? (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-12 text-slate-500 font-bold">
                              <Loader2 className="animate-spin h-6 w-6 mx-auto mb-2" />
                              計算中...
                            </TableCell>
                          </TableRow>
                        ) : (
                          Object.values(simResult).map((item, idx) => (
                            <TableRow
                              key={idx}
                              className={
                                item.isShort && item.required > 0
                                  ? "bg-red-50 hover:bg-red-100"
                                  : "hover:bg-slate-50"
                              }
                            >
                              <TableCell className="font-medium text-slate-800 text-sm py-3">
                                {item.name}
                              </TableCell>
                              <TableCell className="text-right font-black text-blue-600 text-base py-3">
                                {item.required.toLocaleString(undefined, {
                                  maximumFractionDigits: 1,
                                })}{" "}
                                <span className="text-xs font-normal text-slate-500">
                                  {item.unit}
                                </span>
                              </TableCell>
                              <TableCell
                                className={`text-right font-bold text-base py-3 ${
                                  item.isShort && item.required > 0
                                    ? "text-red-600"
                                    : "text-slate-700"
                                }`}
                              >
                                {item.stock.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                                {item.isShort && item.required > 0 && (
                                  <span className="ml-2 inline-block bg-red-600 text-white text-xs px-2 py-0.5 rounded-full shadow-sm">
                                    不足!
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-75 text-slate-400 bg-white/50 rounded-lg border-dashed border-blue-200">
                    <Calculator className="h-12 w-12 mb-4 opacity-50" />
                    <p className="font-bold">製品と数量を入力してください</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <DialogFooter className="mt-6 border-t pt-4 flex flex-col sm:flex-row gap-4 sm:justify-between shrink-0">
          {editingGroup ? (
            <Button
              onClick={() => onDelete(editingGroup)}
              disabled={isProcessing}
              variant="outline"
              className="w-full sm:w-auto border-red-200 text-red-600 hover:bg-red-50 font-bold"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              注文書全体をキャンセル(削除)
            </Button>
          ) : (
            <div />
          )}
          <div className="flex gap-2 w-full sm:w-auto">
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="flex-1 sm:flex-none"
            >
              キャンセル
            </Button>
            <Button
              onClick={onSave}
              disabled={isProcessing}
              className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white px-8 font-bold"
            >
              {isProcessing ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              {editingGroup ? "更新する" : "受注を確定する"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

