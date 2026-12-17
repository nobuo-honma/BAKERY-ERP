"use client";

import type { ChangeEvent, RefObject } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Download, FileSpreadsheet, Loader2, Save, UploadCloud } from "lucide-react";
import {
  formatInventoryQty,
  type AdjustmentModalState,
  type ParsedProductCsvRow,
  type ProductOption,
} from "@/components/inventory/types";

export function InventoryDialogs({
  adjustmentModal,
  setAdjustmentModal,
  actualQty,
  setActualQty,
  adjReason,
  setAdjReason,
  onSubmitAdjustment,
  newStockModalOpen,
  setNewStockModalOpen,
  productsList,
  newStockData,
  setNewStockData,
  onAddNewStock,
  csvModalOpen,
  onCloseCsvModal,
  fileInputRef,
  csvLoading,
  csvParsedRows,
  duplicateMode,
  setDuplicateMode,
  onDownloadCsvTemplate,
  onCsvFileUpload,
  onSubmitCsv,
  isProcessing,
}: {
  adjustmentModal: AdjustmentModalState;
  setAdjustmentModal: React.Dispatch<React.SetStateAction<AdjustmentModalState>>;
  actualQty: number | "";
  setActualQty: (qty: number | "") => void;
  adjReason: string;
  setAdjReason: (reason: string) => void;
  onSubmitAdjustment: () => void;
  newStockModalOpen: boolean;
  setNewStockModalOpen: (open: boolean) => void;
  productsList: ProductOption[];
  newStockData: { lotCode: string; productId: string; expiryDate: string; cs: number; p: number };
  setNewStockData: React.Dispatch<
    React.SetStateAction<{
      lotCode: string;
      productId: string;
      expiryDate: string;
      cs: number;
      p: number;
    }>
  >;
  onAddNewStock: () => void;
  csvModalOpen: boolean;
  onCloseCsvModal: () => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  csvLoading: boolean;
  csvParsedRows: ParsedProductCsvRow[];
  duplicateMode: "add" | "overwrite";
  setDuplicateMode: (mode: "add" | "overwrite") => void;
  onDownloadCsvTemplate: () => void;
  onCsvFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onSubmitCsv: () => void;
  isProcessing: boolean;
}) {
  return (
    <>
      <Dialog
        open={adjustmentModal.isOpen}
        onOpenChange={(open) => !open && setAdjustmentModal((prev) => ({ ...prev, isOpen: false }))}
      >
        <DialogContent className="sm:max-w-106.25">
          <DialogHeader>
            <DialogTitle className="font-black text-slate-800 text-lg">
              実地棚卸・在庫調整
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 text-sm">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="text-xs text-slate-400 font-bold mb-1">対象品目</div>
              <div className="font-bold text-slate-800 text-base leading-tight">
                {adjustmentModal.targetName}
              </div>
              {adjustmentModal.lotCode && (
                <div className="text-xs font-mono text-blue-600 mt-1 font-bold">
                  Lot: {adjustmentModal.lotCode}
                </div>
              )}
              <div className="text-xs text-slate-500 mt-2.5 font-medium">
                理論現在庫:{" "}
                <span className="font-mono font-bold text-slate-800">
                  {formatInventoryQty(
                    adjustmentModal.currentQty,
                    adjustmentModal.itemType || "product",
                  )}{" "}
                  {adjustmentModal.unit}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-500">
                棚卸実数入力 ({adjustmentModal.unit})
              </label>
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  inputMode={adjustmentModal.itemType === "raw_material" ? "decimal" : "numeric"}
                  min="0"
                  step={adjustmentModal.itemType === "raw_material" ? "0.01" : "1"}
                  placeholder="実数量を入力"
                  value={actualQty}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setActualQty(
                      e.currentTarget.value === ""
                        ? ""
                        : Math.max(0, Number(e.currentTarget.value)),
                    )
                  }
                  className="text-right font-mono font-bold text-2xl h-12 border-slate-300"
                />
                <span className="font-bold text-slate-500 shrink-0 w-8">
                  {adjustmentModal.unit}
                </span>
              </div>
              {actualQty !== "" && (
                <div
                  className={`text-xs font-bold p-2.5 rounded-lg flex justify-between ${
                    Number(actualQty) - adjustmentModal.currentQty === 0
                      ? "bg-slate-100 text-slate-600"
                      : Number(actualQty) - adjustmentModal.currentQty > 0
                        ? "bg-green-50 text-green-700"
                        : "bg-red-50 text-red-700"
                  }`}
                >
                  <span>在庫差異:</span>
                  <span className="font-mono">
                    {Number(actualQty) - adjustmentModal.currentQty > 0 ? "+" : ""}
                    {formatInventoryQty(
                      Number(actualQty) - adjustmentModal.currentQty,
                      adjustmentModal.itemType || "product",
                    )}{" "}
                    {adjustmentModal.unit}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-500">調整理由</label>
              <select
                value={adjReason}
                onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                  setAdjReason(e.currentTarget.value)
                }
                className="w-full border border-slate-300 rounded-lg p-2.5 bg-white font-bold text-slate-700 text-sm h-11"
              >
                <option value="定例棚卸">定例棚卸</option>
                <option value="ロス・廃棄">ロス・廃棄による減算</option>
                <option value="入力もれ補正">入力もれ補正</option>
                <option value="その他">その他</option>
              </select>
            </div>
          </div>
          <DialogFooter className="mt-2 border-t border-slate-100 pt-3">
            <Button
              variant="outline"
              onClick={() => setAdjustmentModal((prev) => ({ ...prev, isOpen: false }))}
              className="font-bold h-10"
            >
              キャンセル
            </Button>
            <Button
              onClick={onSubmitAdjustment}
              disabled={isProcessing || actualQty === ""}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-10"
            >
              {isProcessing ? <Loader2 className="animate-spin w-4 h-4" /> : "確定する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={newStockModalOpen} onOpenChange={setNewStockModalOpen}>
        <DialogContent className="sm:max-w-106.25">
          <DialogHeader>
            <DialogTitle className="font-black text-slate-800">
              既存製品 Lot の追加登録
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">製品選択</label>
              <select
                value={newStockData.productId}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                  const value = e.currentTarget.value;
                  setNewStockData((prev) => ({ ...prev, productId: value }));
                }}
                className="w-full border border-slate-300 rounded-lg p-2.5 bg-white font-bold text-slate-700 text-sm h-11"
              >
                <option value="">製品を選択してください</option>
                {productsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.variant})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">Lot 番号</label>
              <Input
                type="text"
                placeholder="例: 2026A"
                value={newStockData.lotCode}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const value = e.currentTarget.value;
                  setNewStockData((prev) => ({ ...prev, lotCode: value }));
                }}
                className="font-bold h-10"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500">賞味・有効期限</label>
              <Input
                type="date"
                value={newStockData.expiryDate}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const value = e.currentTarget.value;
                  setNewStockData((prev) => ({ ...prev, expiryDate: value }));
                }}
                className="font-bold font-mono h-10"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 bg-blue-50/30 p-3 rounded-lg border border-blue-100">
              <div className="space-y-1">
                <label className="text-xs font-bold text-blue-700">追加ケース数 (cs)</label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={newStockData.cs || ""}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const value = e.currentTarget.value;
                    setNewStockData((prev) => ({
                      ...prev,
                      cs:
                        value === ""
                          ? 0
                          : Math.max(0, Math.round(Number(value) || 0)),
                    }));
                  }}
                  className="text-right font-mono font-bold bg-white h-10"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-blue-700">追加バラ数 (p)</label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={newStockData.p || ""}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const value = e.currentTarget.value;
                    setNewStockData((prev) => ({
                      ...prev,
                      p:
                        value === ""
                          ? 0
                          : Math.max(0, Math.round(Number(value) || 0)),
                    }));
                  }}
                  className="text-right font-mono font-bold bg-white h-10"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button
              variant="outline"
              onClick={() => setNewStockModalOpen(false)}
              className="font-bold h-10"
            >
              閉じる
            </Button>
            <Button
              onClick={onAddNewStock}
              disabled={isProcessing}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-10"
            >
              {isProcessing ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : null}
              登録保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={csvModalOpen}
        onOpenChange={(open) => {
          if (!open) onCloseCsvModal();
        }}
      >
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-black text-slate-800 flex items-center justify-between text-lg border-b pb-3 pr-6">
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                製品在庫 CSV一括登録
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={onDownloadCsvTemplate}
                className="text-xs font-bold text-slate-600 border-slate-300"
              >
                <Download className="w-3.5 h-3.5 mr-1 text-emerald-600" />{" "}
                CSVテンプレート（雛形）をダウンロード
              </Button>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 overflow-y-auto flex-1 pr-1 text-sm">
            <div
              className="border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-6 text-center bg-slate-50/50 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                accept=".csv"
                ref={fileInputRef}
                onChange={onCsvFileUpload}
                className="hidden"
              />
              <UploadCloud className="w-10 h-10 mx-auto text-emerald-600 mb-2 animate-bounce" />
              <div className="font-bold text-slate-700 text-base">
                {csvLoading
                  ? "ファイルを読み込み中..."
                  : "ここをクリックしてCSVファイルを選択"}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Excel等から書き出したCSV（Shift_JIS / UTF-8）に対応しています
              </p>
            </div>

            {csvParsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-100 p-3 rounded-lg border border-slate-200 gap-2">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-600 text-white font-bold">
                      総行数: {csvParsedRows.length} 件
                    </Badge>
                    <Badge className="bg-emerald-600 text-white font-bold">
                      登録可能: {csvParsedRows.filter((r) => !r.error).length} 件
                    </Badge>
                    {csvParsedRows.some((r) => r.error) && (
                      <Badge className="bg-red-600 text-white font-bold">
                        エラー: {csvParsedRows.filter((r) => r.error).length} 件
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <span>同一Lotが存在する場合:</span>
                    <select
                      value={duplicateMode}
                      onChange={(e) => setDuplicateMode(e.target.value as "add" | "overwrite")}
                      className="border border-slate-300 rounded p-1 bg-white font-bold text-slate-800"
                    >
                      <option value="add">既存在庫に加算する</option>
                      <option value="overwrite">既存在庫を上書きする</option>
                    </select>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
                  <Table className="text-xs w-full">
                    <TableHeader className="bg-slate-100 sticky top-0 z-10">
                      <TableRow>
                        <TableHead className="w-12 text-center">行</TableHead>
                        <TableHead className="w-24 text-center">判定</TableHead>
                        <TableHead className="w-28 font-bold">Lot番号</TableHead>
                        <TableHead className="font-bold">対象製品</TableHead>
                        <TableHead className="w-24 text-center font-bold">賞味期限</TableHead>
                        <TableHead className="w-24 text-right font-bold">ケース/バラ</TableHead>
                        <TableHead className="w-24 text-right font-bold">換算総数</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {csvParsedRows.map((r, idx) => (
                        <TableRow
                          key={idx}
                          className={r.error ? "bg-red-50/70" : "hover:bg-slate-50"}
                        >
                          <TableCell className="text-center font-mono text-slate-400">
                            {r.lineNo}
                          </TableCell>
                          <TableCell className="text-center">
                            {r.error ? (
                              <Badge className="bg-red-500 text-white text-[10px] px-1.5 py-0.5">
                                {r.error}
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-500 text-white text-[10px] px-1.5 py-0.5">
                                正常
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-mono font-bold">{r.rawLot}</TableCell>
                          <TableCell className="font-bold text-slate-800">
                            {r.matchedProductName ? (
                              r.matchedProductName
                            ) : (
                              <span className="text-red-500">{r.rawProduct || "未指定"}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center font-mono">{r.rawExpiry}</TableCell>
                          <TableCell className="text-right font-mono">
                            {r.rawCs}cs / {r.rawP}p
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-blue-700">
                            {r.totalPieces.toLocaleString()} P
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-2 border-t border-slate-100 pt-3 flex justify-between items-center">
            <Button variant="outline" onClick={onCloseCsvModal} className="font-bold h-10">
              キャンセル
            </Button>
            <Button
              onClick={onSubmitCsv}
              disabled={isProcessing || csvParsedRows.filter((r) => !r.error).length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-10 px-6 shadow-md"
            >
              {isProcessing ? (
                <Loader2 className="animate-spin w-4 h-4 mr-2" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {csvParsedRows.filter((r) => !r.error).length} 件を一括登録する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

