"use client";

import { useEffect, useState, useMemo, useCallback, useRef, type ChangeEvent } from "react";
import { supabase } from "@/lib/supabase";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, Save, Loader2, Lock, Printer, Plus, UploadCloud } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { addDaysYMD, getTodayString, normalizeDateStr } from "@/lib/date-utils";
import { calculateBomRequirement, roundQuantity } from "@/lib/bom-calculator";
import { ItemStockTable } from "@/components/inventory/ItemStockTable";
import { ProductStockTable } from "@/components/inventory/ProductStockTable";
import { StockForecastTab } from "@/components/inventory/StockForecastTab";
import {
  InventoryForecastPrintView,
  InventoryStockPrintView,
  InventoryUsagePrintView,
} from "@/components/inventory/InventoryPrintViews";
import { InventoryDialogs } from "@/components/inventory/InventoryDialogs";
import {
  formatInventoryQty,
  safeAlert,
  safeConfirm,
  type AdjustmentHistory,
  type AdjustmentModalState,
  type ForecastFilter,
  type ForecastItemData,
  type ItemStock,
  type ParsedProductCsvRow,
  type ProductOption,
  type ProductStock,
} from "@/components/inventory/types";

type BomRow = {
  product_id: string;
  item_id: string;
  basis_type: "production_qty" | "planned_cs";
  usage_rate: number;
};

type ProductionPlanRow = {
  product_id: string;
  production_date: string;
  production_kg: number;
  planned_cs: number;
  status?: string;
};

type ArrivalRow = {
  item_id: string;
  expected_date: string;
  quantity: number;
  status?: string;
};

type ItemRecordFromDb = {
  id: string;
  name: string;
  item_type: ItemStock["item_type"];
  unit: string;
  unit_size?: number;
  unit_price?: number;
  safety_stock: number;
  item_stocks?: { quantity?: number } | Array<{ quantity?: number }> | null;
};

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text.includes("\uFFFD")) {
        const utf8Reader = new FileReader();
        utf8Reader.onload = (e2) => resolve(e2.target?.result as string);
        utf8Reader.onerror = () => resolve(text);
        utf8Reader.readAsText(file, "UTF-8");
      } else {
        resolve(text);
      }
    };
    reader.onerror = (e) => reject(e);
    reader.readAsText(file, "Shift_JIS");
  });
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current.trim().replace(/^"(.*)"$/, "$1"));
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim().replace(/^"(.*)"$/, "$1"));
  return result;
}

export default function InventoryPage() {
  const { canEdit } = useAuth();
  const [viewMode, setViewMode] = useState<"list" | "print" | "print_forecast" | "print_usage">(
    "list",
  );
  const [loading, setLoading] = useState(true);
  const [rawMaterials, setRawMaterials] = useState<ItemStock[]>([]);
  const [materials, setMaterials] = useState<ItemStock[]>([]);
  const [productStocks, setProductStocks] = useState<ProductStock[]>([]);
  const [histories, setHistories] = useState<AdjustmentHistory[]>([]);

  const [boms, setBoms] = useState<BomRow[]>([]);
  const [pendingPlans, setPendingPlans] = useState<ProductionPlanRow[]>([]);
  const [allArrivals, setAllArrivals] = useState<ArrivalRow[]>([]);
  const [forecastFilter, setForecastFilter] = useState<ForecastFilter>("all");
  const [showOnlyScheduled, setShowOnlyScheduled] = useState(false);
  const [forecastPaperSize, setForecastPaperSize] = useState<"A4" | "A3">("A3");

  const [adjustmentModal, setAdjustmentModal] = useState<AdjustmentModalState>({
    isOpen: false,
    type: "item",
    targetId: "",
    targetName: "",
    currentQty: 0,
    unit: "",
  });

  const [actualQty, setActualQty] = useState<number | "">("");
  const [adjReason, setAdjReason] = useState("定例棚卸");
  const [isProcessing, setIsProcessing] = useState(false);

  const [isBatchMode, setIsBatchMode] = useState(false);
  const [batchInputs, setBatchInputs] = useState<Record<string, number | "">>({});
  const [batchReason, setBatchReason] = useState("月末一斉棚卸");

  const [newStockModalOpen, setNewStockModalOpen] = useState(false);
  const [productsList, setProductsList] = useState<ProductOption[]>([]);
  const [newStockData, setNewStockData] = useState({
    lotCode: "",
    productId: "",
    expiryDate: "",
    cs: 0,
    p: 0,
  });

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvParsedRows, setCsvParsedRows] = useState<ParsedProductCsvRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<"add" | "overwrite">("add");
  const [csvLoading, setCsvLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: itemsData },
        { data: pStocksData },
        { data: histData },
        { data: bData },
        { data: plData },
        { data: aData },
        { data: prData },
      ] = await Promise.all([
        supabase.from("items").select(`*, item_stocks(quantity)`).order("id"),
        supabase
          .from("product_stocks")
          .select(`*, products(name, variant_name, unit_per_cs)`)
          .order("expiry_date", { ascending: true }),
        supabase
          .from("inventory_adjustments")
          .select(`*, items(name), products(name)`)
          .order("adjusted_at", { ascending: false })
          .limit(50),
        supabase.from("bom").select("*"),
        supabase.from("production_plans").select("*").eq("status", "planned"),
        supabase.from("arrivals").select("*").in("status", ["pending", "arrived"]),
        supabase.from("products").select("id, name, variant_name, unit_per_cs"),
      ]);

      if (itemsData) {
        const formattedItems = (itemsData as ItemRecordFromDb[]).map((item) => {
          const itemStocks = Array.isArray(item.item_stocks)
            ? item.item_stocks[0]
            : item.item_stocks;
          const qty = itemStocks?.quantity ?? 0;
          return {
            id: item.id,
            name: item.name,
            item_type: item.item_type,
            unit: item.unit,
            unit_size: item.unit_size || 1,
            unit_price: item.unit_price || 0,
            safety_stock: item.safety_stock,
            current_qty: qty,
          } satisfies ItemStock;
        });
        setRawMaterials(formattedItems.filter((i) => i.item_type === "raw_material"));
        setMaterials(formattedItems.filter((i) => i.item_type === "material"));
      }
      if (pStocksData) setProductStocks(pStocksData as ProductStock[]);
      if (histData) setHistories(histData as AdjustmentHistory[]);
      if (bData) setBoms(bData as BomRow[]);
      if (plData) setPendingPlans(plData as ProductionPlanRow[]);
      if (aData) setAllArrivals(aData as ArrivalRow[]);
      if (prData) {
        setProductsList(
          prData.map((p) => ({
            id: p.id,
            name: p.name,
            variant: p.variant_name,
            unit: p.unit_per_cs,
          })),
        );
      }
    } catch (error) {
      console.error(error);
    } finally {
      setViewMode("list");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchInventory();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchInventory]);

  const handleAdjustmentSubmit = async () => {
    if (isProcessing || actualQty === "" || Number(actualQty) < 0) return;
    setIsProcessing(true);
    const { type, targetId, currentQty, lotCode, productId, itemType } = adjustmentModal;
    const finalQty =
      itemType === "raw_material" ? roundQuantity(Number(actualQty)) : Math.round(Number(actualQty));

    try {
      if (type === "item") {
        await supabase
          .from("item_stocks")
          .upsert({ item_id: targetId, quantity: finalQty }, { onConflict: "item_id" });
        await supabase.from("inventory_adjustments").insert({
          item_id: targetId,
          before_qty: currentQty,
          after_qty: finalQty,
          reason: adjReason,
        });
      } else {
        if (finalQty <= 0) {
          await supabase.from("product_stocks").delete().eq("id", targetId);
        } else {
          await supabase
            .from("product_stocks")
            .update({ total_pieces: finalQty })
            .eq("id", targetId);
        }
        await supabase.from("inventory_adjustments").insert({
          product_id: productId,
          lot_code: lotCode,
          before_qty: currentQty,
          after_qty: finalQty,
          reason: adjReason,
        });
      }
      setAdjustmentModal({
        isOpen: false,
        type: "item",
        targetId: "",
        targetName: "",
        currentQty: 0,
        unit: "",
      });
      setActualQty("");
      setAdjReason("定例棚卸");
      await fetchInventory();
    } catch (error) {
      console.error(error);
      safeAlert("エラーが発生しました");
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleBatchMode = () => {
    if (isBatchMode) {
      setIsBatchMode(false);
      setBatchInputs({});
    } else {
      const newInputs: Record<string, number> = {};
      rawMaterials.forEach((i) => (newInputs[i.id] = i.current_qty));
      materials.forEach((i) => (newInputs[i.id] = i.current_qty));
      productStocks.forEach((p) => (newInputs[p.id] = p.total_pieces));
      setBatchInputs(newInputs);
      setIsBatchMode(true);
    }
  };

  const handleBatchSubmit = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const itemUpdates: { item_id: string; quantity: number }[] = [];
      const productUpdates: { id: string; total_pieces: number }[] = [];
      const productDeletes: string[] = [];
      const historyInserts: {
        item_id?: string;
        product_id?: string;
        lot_code?: string;
        before_qty: number;
        after_qty: number;
        reason: string;
      }[] = [];

      for (const item of [...rawMaterials, ...materials]) {
        const newVal = batchInputs[item.id];
        if (newVal !== undefined && newVal !== "" && Number(newVal) >= 0 && Number(newVal) !== item.current_qty) {
          const finalVal =
            item.item_type === "raw_material"
              ? roundQuantity(Number(newVal))
              : Math.round(Number(newVal));
          itemUpdates.push({ item_id: item.id, quantity: finalVal });
          historyInserts.push({
            item_id: item.id,
            before_qty: item.current_qty,
            after_qty: finalVal,
            reason: batchReason,
          });
        }
      }

      for (const stock of productStocks) {
        const newVal = batchInputs[stock.id];
        if (newVal !== undefined && newVal !== "" && Number(newVal) >= 0 && Number(newVal) !== stock.total_pieces) {
          const finalVal = Math.round(Number(newVal));
          if (finalVal <= 0) {
            productDeletes.push(stock.id);
          } else {
            productUpdates.push({ id: stock.id, total_pieces: finalVal });
          }
          historyInserts.push({
            product_id: stock.product_id,
            lot_code: stock.lot_code,
            before_qty: stock.total_pieces,
            after_qty: finalVal,
            reason: batchReason,
          });
        }
      }

      const totalChanges = itemUpdates.length + productUpdates.length + productDeletes.length;
      if (totalChanges === 0) {
        safeAlert("変更された在庫はありません。");
        return;
      }

      if (
        !safeConfirm(
          `合計 ${totalChanges} 件の在庫を一括で上書き更新しますか?\n(理由は「${batchReason}」として記録されます)`,
        )
      ) {
        return;
      }

      if (itemUpdates.length > 0) {
        await supabase.from("item_stocks").upsert(itemUpdates, { onConflict: "item_id" });
      }
      if (productUpdates.length > 0) {
        await supabase.from("product_stocks").upsert(productUpdates, { onConflict: "id" });
      }
      if (productDeletes.length > 0) {
        await supabase.from("product_stocks").delete().in("id", productDeletes);
      }
      if (historyInserts.length > 0) {
        await supabase.from("inventory_adjustments").insert(historyInserts);
      }

      safeAlert(`一括棚卸を完了しました!\n(${totalChanges} 件の在庫を更新しました)`);
      setIsBatchMode(false);
      setBatchInputs({});
      await fetchInventory();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラー";
      safeAlert("エラー: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddNewStock = async () => {
    if (isProcessing) return;
    if (!newStockData.lotCode.trim() || !newStockData.productId || !newStockData.expiryDate) {
      safeAlert("必須項目を入力してください。");
      return;
    }
    if (newStockData.cs <= 0 && newStockData.p <= 0) {
      safeAlert("在庫数を入力してください。");
      return;
    }
    setIsProcessing(true);
    try {
      const lotCode = newStockData.lotCode.trim();
      const selectedProduct = productsList.find((p) => p.id === newStockData.productId);
      const unitPerCs = selectedProduct?.unit || 24;
      const totalPieces = Math.round(newStockData.cs * unitPerCs + newStockData.p);

      const { data: existingStock } = await supabase
        .from("product_stocks")
        .select("id, total_pieces")
        .eq("lot_code", lotCode)
        .maybeSingle();

      if (existingStock) {
        const existingCs = Math.floor(existingStock.total_pieces / unitPerCs);
        if (
          !safeConfirm(
            `Lot番号「${lotCode}」は既に存在します。\n現在の在庫(${existingCs}c/s)に、入力した数を追加加算しますか?`,
          )
        ) {
          return;
        }
        await supabase
          .from("product_stocks")
          .update({ total_pieces: existingStock.total_pieces + totalPieces })
          .eq("id", existingStock.id);
        await supabase.from("inventory_adjustments").insert({
          lot_code: lotCode,
          product_id: newStockData.productId,
          before_qty: existingStock.total_pieces,
          after_qty: existingStock.total_pieces + totalPieces,
          reason: "既存Lotへの追加登録",
        });
      } else {
        await supabase.from("product_stocks").insert({
          lot_code: lotCode,
          product_id: newStockData.productId,
          total_pieces: totalPieces,
          expiry_date: newStockData.expiryDate,
        });
        await supabase.from("inventory_adjustments").insert({
          product_id: newStockData.productId,
          lot_code: lotCode,
          before_qty: 0,
          after_qty: totalPieces,
          reason: "システム導入前在庫の新規登録",
        });
      }
      safeAlert("在庫の追加登録が完了しました!");
      setNewStockModalOpen(false);
      setNewStockData({ lotCode: "", productId: "", expiryDate: "", cs: 0, p: 0 });
      await fetchInventory();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラー";
      safeAlert("エラーが発生しました:" + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadCsvTemplate = () => {
    const templateHeader = "製品名,バリエーション,Lot番号,賞味期限,ケース数,バラ数\n";
    let sampleRows = "";
    if (productsList.length > 0) {
      const p1 = productsList[0];
      const p2 = productsList[1] || productsList[0];
      sampleRows += `"${p1.name}","${p1.variant}","260723A","2026-08-15",10,0\n`;
      sampleRows += `"${p2.name}","${p2.variant}","260723B","2026-08-20",5,12\n`;
    } else {
      sampleRows += `"食パン","角食 2斤","260723A","2026-08-15",10,0\n`;
      sampleRows += `"フランスパン","バゲット","260723B","2026-08-20",5,12\n`;
    }

    const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
    const blob = new Blob([bom, templateHeader + sampleRows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "製品在庫一括登録テンプレート.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCsvFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setCsvLoading(true);

    try {
      const text = await readFileAsText(files[0]);
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      if (lines.length < 2) {
        safeAlert("CSVファイルにデータ行が含まれていません。");
        return;
      }

      const headers = parseCsvLine(lines[0]);
      const idxProductId = headers.findIndex((h) => /製品ID|product_id|ID/i.test(h));
      const idxProductName = headers.findIndex((h) => /製品名|品名|product_name|product/i.test(h));
      const idxVariant = headers.findIndex((h) =>
        /バリエーション|規格|変種|variant|variant_name/i.test(h),
      );
      const idxLot = headers.findIndex((h) => /Lot|ロット|lot_code|lot_number/i.test(h));
      const idxExpiry = headers.findIndex((h) =>
        /賞味期限|有効期限|期限|expiry_date|expiry/i.test(h),
      );
      const idxCs = headers.findIndex((h) => /ケース|ケース数|cs|cs_qty/i.test(h));
      const idxP = headers.findIndex((h) => /バラ|バラ数|個数|p|p_qty|piece/i.test(h));

      const parsed: ParsedProductCsvRow[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (cols.length === 0 || cols.every((c) => c === "")) continue;

        const rawProductId = idxProductId >= 0 ? cols[idxProductId] || "" : "";
        const rawProduct = idxProductName >= 0 ? cols[idxProductName] || "" : "";
        const rawVariant = idxVariant >= 0 ? cols[idxVariant] || "" : "";
        const rawLot = idxLot >= 0 ? cols[idxLot] || "" : "";
        const rawExpiry = idxExpiry >= 0 ? cols[idxExpiry] || "" : "";
        const rawCsStr = idxCs >= 0 ? cols[idxCs] || "0" : "0";
        const rawPStr = idxP >= 0 ? cols[idxP] || "0" : "0";

        const csVal = Number(rawCsStr.replace(/[^0-9.]/g, "")) || 0;
        const pVal = Number(rawPStr.replace(/[^0-9.]/g, "")) || 0;

        let matchedProduct = productsList.find((p) => p.id === rawProductId);
        if (!matchedProduct && rawProduct) {
          matchedProduct = productsList.find((p) => {
            const nameMatch = p.name.trim().toLowerCase() === rawProduct.trim().toLowerCase();
            const variantMatch =
              !rawVariant || p.variant.trim().toLowerCase() === rawVariant.trim().toLowerCase();
            return nameMatch && variantMatch;
          });

          if (!matchedProduct) {
            matchedProduct = productsList.find((p) => {
              const fullName = `${p.name} (${p.variant})`.toLowerCase();
              const fullName2 = `${p.name}${p.variant}`.toLowerCase();
              const target = rawProduct.toLowerCase();
              return (
                fullName === target ||
                fullName2 === target ||
                p.name.trim().toLowerCase() === target
              );
            });
          }
        }

        let formattedExpiry = rawExpiry.replace(/\//g, "-").trim();
        if (/^\d{8}$/.test(formattedExpiry)) {
          formattedExpiry = `${formattedExpiry.substring(0, 4)}-${formattedExpiry.substring(
            4,
            6,
          )}-${formattedExpiry.substring(6, 8)}`;
        }
        const normalizedExpiry = normalizeDateStr(formattedExpiry);

        let error = "";
        if (!matchedProduct) {
          error = `製品が見つかりません (${rawProduct || rawProductId || "未指定"})`;
        } else if (!rawLot) {
          error = "Lot番号が未入力です";
        } else if (!normalizedExpiry) {
          error = `賞味期限が不正です (${rawExpiry})`;
        } else if (csVal <= 0 && pVal <= 0) {
          error = "ケース数またはバラ数を入力してください";
        }

        const unitPerCs = matchedProduct?.unit || 24;
        const totalPieces = Math.round(csVal * unitPerCs + pVal);

        parsed.push({
          lineNo: i + 1,
          rawProduct,
          rawVariant,
          rawLot,
          rawExpiry: normalizedExpiry || formattedExpiry,
          rawCs: csVal,
          rawP: pVal,
          matchedProductId: matchedProduct?.id,
          matchedProductName: matchedProduct
            ? `${matchedProduct.name} (${matchedProduct.variant})`
            : undefined,
          unitPerCs,
          totalPieces,
          error,
        });
      }

      setCsvParsedRows(parsed);
    } catch (err) {
      console.error(err);
      safeAlert("CSVファイルの解析中にエラーが発生しました。");
    } finally {
      setCsvLoading(false);
    }
  };

  const handleCsvSubmit = async () => {
    if (isProcessing) return;
    const validRows = csvParsedRows.filter((r) => !r.error);
    if (validRows.length === 0) {
      safeAlert("登録可能な有効データがありません。");
      return;
    }

    if (
      !safeConfirm(
        `${validRows.length} 件の製品在庫を一括登録しますか?\n(重複Lot処理: ${
          duplicateMode === "add" ? "既存在庫へ加算" : "既存在庫を上書き"
        })`,
      )
    ) {
      return;
    }

    setIsProcessing(true);
    try {
      let successCount = 0;

      for (const row of validRows) {
        if (!row.matchedProductId || !row.rawLot || !row.rawExpiry) continue;

        const { data: existingStock } = await supabase
          .from("product_stocks")
          .select("id, total_pieces")
          .eq("lot_code", row.rawLot)
          .maybeSingle();

        if (existingStock) {
          if (duplicateMode === "add") {
            const newTotal = existingStock.total_pieces + row.totalPieces;
            await supabase
              .from("product_stocks")
              .update({ total_pieces: newTotal, expiry_date: row.rawExpiry })
              .eq("id", existingStock.id);

            await supabase.from("inventory_adjustments").insert({
              lot_code: row.rawLot,
              product_id: row.matchedProductId,
              before_qty: existingStock.total_pieces,
              after_qty: newTotal,
              reason: "CSV一括登録 (既存Lot加算)",
            });
          } else {
            await supabase
              .from("product_stocks")
              .update({ total_pieces: row.totalPieces, expiry_date: row.rawExpiry })
              .eq("id", existingStock.id);

            await supabase.from("inventory_adjustments").insert({
              lot_code: row.rawLot,
              product_id: row.matchedProductId,
              before_qty: existingStock.total_pieces,
              after_qty: row.totalPieces,
              reason: "CSV一括登録 (既存Lot上書き)",
            });
          }
        } else {
          await supabase.from("product_stocks").insert({
            lot_code: row.rawLot,
            product_id: row.matchedProductId,
            total_pieces: row.totalPieces,
            expiry_date: row.rawExpiry,
          });

          await supabase.from("inventory_adjustments").insert({
            lot_code: row.rawLot,
            product_id: row.matchedProductId,
            before_qty: 0,
            after_qty: row.totalPieces,
            reason: "CSV一括登録 (新規Lot)",
          });
        }

        successCount++;
      }

      safeAlert(`${successCount} 件の製品在庫一括登録が完了しました!`);
      setCsvModalOpen(false);
      setCsvParsedRows([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await fetchInventory();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "不明なエラー";
      safeAlert("一括登録中にエラーが発生しました: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  const forecastResult = useMemo(() => {
    const todayStr = getTodayString();
    const dates = Array.from({ length: 30 }, (_, i) => addDaysYMD(todayStr, i));
    const fData: Record<string, ForecastItemData> = {};

    [...rawMaterials, ...materials].forEach((item) => {
      fData[item.id] = { item, days: {} };
      dates.forEach((date) => {
        fData[item.id].days[date] = { date, inQty: 0, arrivedQty: 0, outQty: 0, endQty: 0 };
      });
    });

    allArrivals.forEach((arr) => {
      const itemF = fData[arr.item_id];
      if (!itemF) return;
      const arrDate = normalizeDateStr(arr.expected_date);
      if (!arrDate) return;

      const qty =
        itemF.item.item_type === "raw_material"
          ? roundQuantity(arr.quantity)
          : Math.round(arr.quantity);

      if (arr.status === "arrived") {
        if (arrDate >= todayStr && itemF.days[arrDate]) {
          itemF.days[arrDate].arrivedQty = roundQuantity(
            itemF.days[arrDate].arrivedQty + qty,
          );
        }
      } else {
        const targetDate = arrDate < todayStr ? todayStr : arrDate;
        if (itemF.days[targetDate]) {
          itemF.days[targetDate].inQty = roundQuantity(itemF.days[targetDate].inQty + qty);
        }
      }
    });

    pendingPlans.forEach((plan) => {
      const planDate = normalizeDateStr(plan.production_date);
      if (!planDate) return;

      const targetDate = planDate < todayStr ? todayStr : planDate;
      const productBoms = boms.filter((b) => b.product_id === plan.product_id);
      productBoms.forEach((bom) => {
        const itemF = fData[bom.item_id];
        if (itemF && itemF.days[targetDate]) {
          const calculatedOut = calculateBomRequirement(
            bom.usage_rate,
            bom.basis_type,
            plan.production_kg,
            plan.planned_cs,
          );
          const outQty =
            itemF.item.item_type === "raw_material"
              ? calculatedOut
              : Math.round(calculatedOut);
          itemF.days[targetDate].outQty = roundQuantity(itemF.days[targetDate].outQty + outQty);
        }
      });
    });

    Object.values(fData).forEach((itemF) => {
      let current = itemF.item.current_qty;
      dates.forEach((date) => {
        const day = itemF.days[date];
        const rawNext = roundQuantity(current + day.inQty - day.outQty);
        current = itemF.item.item_type === "raw_material" ? rawNext : Math.round(rawNext);
        day.endQty = current;
      });
    });

    return { dates, fData };
  }, [rawMaterials, materials, boms, pendingPlans, allArrivals]);

  const filteredForecastData = useMemo(() => {
    let allData = Object.values(forecastResult.fData);
    if (forecastFilter !== "all") {
      allData = allData.filter((f) => f.item.item_type === forecastFilter);
    }
    if (showOnlyScheduled) {
      allData = allData.filter((f) =>
        forecastResult.dates.some((date) => f.days[date].outQty > 0),
      );
    }
    return allData;
  }, [forecastResult.fData, forecastFilter, showOnlyScheduled, forecastResult.dates]);

  const plannedUsageByItem = useMemo(() => {
    const totals: Record<string, number> = {};
    Object.values(forecastResult.fData).forEach(({ item, days }) => {
      totals[item.id] = roundQuantity(
        forecastResult.dates.reduce((sum, date) => sum + days[date].outQty, 0),
      );
    });
    return totals;
  }, [forecastResult]);

  if (viewMode === "print") {
    return (
      <InventoryStockPrintView
        materials={materials}
        rawMaterials={rawMaterials}
        productStocks={productStocks}
        onBack={() => setViewMode("list")}
      />
    );
  }

  if (viewMode === "print_forecast") {
    return (
      <InventoryForecastPrintView
        forecastPaperSize={forecastPaperSize}
        setForecastPaperSize={setForecastPaperSize}
        forecastDates={forecastResult.dates}
        filteredForecastData={filteredForecastData}
        onBack={() => setViewMode("list")}
      />
    );
  }

  if (viewMode === "print_usage") {
    return (
      <InventoryUsagePrintView
        forecastDates={forecastResult.dates}
        filteredForecastData={filteredForecastData}
        onBack={() => setViewMode("list")}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-slate-400" />
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen md:bg-transparent -mx-4 px-4 md:mx-0 md:px-0 pt-4 md:pt-0">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 md:mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-xl md:text-2xl font-black flex items-center gap-2 text-slate-800">
            <Package className="h-6 w-6 text-blue-600" /> 在庫管理・棚卸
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
        <div className="flex gap-2 w-full md:w-auto">
          {canEdit && (
            <>
              <Button
                onClick={() => setCsvModalOpen(true)}
                className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm h-11 md:h-10 text-sm"
              >
                <UploadCloud className="h-4 w-4 mr-1.5" /> CSV一括登録
              </Button>
              <Button
                onClick={() => setNewStockModalOpen(true)}
                className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm h-11 md:h-10 text-sm"
              >
                <Plus className="h-4 w-4 mr-1.5" /> 新規 Lot 登録
              </Button>
            </>
          )}
          <Button
            onClick={() => setViewMode("print")}
            className="w-full md:w-auto bg-slate-800 hover:bg-slate-900 text-white font-bold shadow-sm h-11 md:h-10 text-sm"
          >
            <Printer className="h-4 w-4 mr-1.5" /> 在庫表印刷(PDF)
          </Button>
        </div>
      </div>

      <Tabs defaultValue="product" className="w-full">
        <div className="flex flex-col mb-4 md:mb-6 gap-3">
          <TabsList className="bg-slate-200/80 p-1 rounded-xl h-12 w-full md:w-auto self-start shadow-inner">
            <TabsTrigger value="product" className="rounded-lg font-bold px-4">
              製品在庫 (Lot別)
            </TabsTrigger>
            <TabsTrigger value="raw_material" className="rounded-lg font-bold px-4">
              原材料一覧
            </TabsTrigger>
            <TabsTrigger value="material" className="rounded-lg font-bold px-4">
              資材一覧
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-lg font-bold px-4">
              棚卸・調整履歴
            </TabsTrigger>
            <TabsTrigger value="forecast" className="rounded-lg font-bold px-4">
              在庫推移予測 (MRP)
            </TabsTrigger>
          </TabsList>

          {canEdit && (
            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge
                  variant={isBatchMode ? "default" : "outline"}
                  className={isBatchMode ? "bg-blue-600 border-none" : ""}
                >
                  {isBatchMode ? "一括棚卸モード中" : "通常モード"}
                </Badge>
                <p className="text-xs text-slate-500 font-medium">
                  {isBatchMode
                    ? "各品目の実数を入力し「一括保存」を押してください。資材・製品は自動で整数に丸められます。"
                    : "個別、または一斉に棚卸更新を行うことができます。"}
                </p>
              </div>
              <div className="flex items-center gap-2 self-end md:self-auto w-full md:w-auto justify-end">
                {isBatchMode && (
                  <select
                    value={batchReason}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                      setBatchReason(e.currentTarget.value)
                    }
                    className="border border-slate-300 rounded-lg text-xs font-bold p-2 bg-slate-50 h-9"
                  >
                    <option value="月末一斉棚卸">月末一斉棚卸</option>
                    <option value="中間棚卸">中間棚卸</option>
                    <option value="データ補正">データ補正</option>
                  </select>
                )}
                <Button
                  variant={isBatchMode ? "ghost" : "outline"}
                  size="sm"
                  onClick={toggleBatchMode}
                  className="font-bold shrink-0 h-9"
                >
                  {isBatchMode ? "キャンセル" : "一括棚卸を始める"}
                </Button>
                {isBatchMode && (
                  <Button
                    size="sm"
                    onClick={() => void handleBatchSubmit()}
                    disabled={isProcessing}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shrink-0 h-9"
                  >
                    {isProcessing ? (
                      <Loader2 className="animate-spin w-4 h-4" />
                    ) : (
                      <Save className="w-4 h-4 mr-1" />
                    )}{" "}
                    一括保存
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        <TabsContent value="product" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <ProductStockTable
            productStocks={productStocks}
            canEdit={canEdit}
            isBatchMode={isBatchMode}
            batchInputs={batchInputs}
            setBatchInputs={setBatchInputs}
            onOpenAdjustment={(modal) => {
              setActualQty(modal.currentQty);
              setAdjustmentModal(modal);
            }}
          />
        </TabsContent>

        <TabsContent
          value="raw_material"
          className="mt-0 focus-visible:outline-none focus-visible:ring-0"
        >
          <ItemStockTable
            itemList={rawMaterials}
            canEdit={canEdit}
            isBatchMode={isBatchMode}
            batchInputs={batchInputs}
            setBatchInputs={setBatchInputs}
            plannedUsageByItem={plannedUsageByItem}
            forecastDates={forecastResult.dates}
            forecastDataMap={forecastResult.fData}
            onOpenAdjustment={(modal) => {
              setActualQty(modal.currentQty);
              setAdjustmentModal(modal);
            }}
          />
        </TabsContent>

        <TabsContent value="material" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <ItemStockTable
            itemList={materials}
            canEdit={canEdit}
            isBatchMode={isBatchMode}
            batchInputs={batchInputs}
            setBatchInputs={setBatchInputs}
            plannedUsageByItem={plannedUsageByItem}
            forecastDates={forecastResult.dates}
            forecastDataMap={forecastResult.fData}
            onOpenAdjustment={(modal) => {
              setActualQty(modal.currentQty);
              setAdjustmentModal(modal);
            }}
          />
        </TabsContent>

        <TabsContent value="history" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <Table className="w-full border-collapse">
              <TableHeader className="bg-slate-50 border-b border-slate-200">
                <TableRow>
                  <TableHead className="pl-4 w-44 text-slate-600 font-bold">調整日時</TableHead>
                  <TableHead className="text-slate-600 font-bold">対象品目 / Lot</TableHead>
                  <TableHead className="text-right w-28 text-slate-600 font-bold">調整前</TableHead>
                  <TableHead className="text-right w-28 text-slate-600 font-bold">調整後</TableHead>
                  <TableHead className="text-right w-28 text-slate-600 font-bold">
                    在庫差異
                  </TableHead>
                  <TableHead className="pl-6 text-slate-600 font-bold">調整理由</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {histories.map((h) => {
                  const name = h.items?.name || h.products?.name || "不明な品目";
                  const suffix = h.lot_code ? ` (Lot: ${h.lot_code})` : "";
                  const isRaw =
                    !h.product_id && rawMaterials.some((r) => r.name === h.items?.name);
                  const typeLabel = isRaw ? "raw_material" : "material";
                  const diff = roundQuantity(h.after_qty - h.before_qty);

                  return (
                    <TableRow
                      key={h.id}
                      className="text-xs hover:bg-slate-50 border-b border-slate-100 last:border-none transition-colors"
                    >
                      <TableCell className="pl-4 text-slate-500 font-mono">
                        {new Date(h.adjusted_at).toLocaleString("ja-JP")}
                      </TableCell>
                      <TableCell className="font-bold text-slate-700">
                        {name}
                        {suffix}
                      </TableCell>
                      <TableCell className="text-right font-mono text-slate-600">
                        {formatInventoryQty(h.before_qty, typeLabel)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold text-slate-800">
                        {formatInventoryQty(h.after_qty, typeLabel)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-mono font-bold ${
                          diff > 0
                            ? "text-green-600 bg-green-50/30"
                            : diff < 0
                              ? "text-red-600 bg-red-50/30"
                              : "text-slate-400"
                        }`}
                      >
                        {diff > 0 ? "+" : ""}
                        {formatInventoryQty(diff, typeLabel)}
                      </TableCell>
                      <TableCell className="pl-6 text-slate-600 font-medium">{h.reason}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="forecast" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <StockForecastTab
            forecastFilter={forecastFilter}
            setForecastFilter={setForecastFilter}
            showOnlyScheduled={showOnlyScheduled}
            setShowOnlyScheduled={setShowOnlyScheduled}
            forecastDates={forecastResult.dates}
            filteredForecastData={filteredForecastData}
            onPrintForecast={() => setViewMode("print_forecast")}
            onPrintUsage={() => setViewMode("print_usage")}
          />
        </TabsContent>
      </Tabs>

      <InventoryDialogs
        adjustmentModal={adjustmentModal}
        setAdjustmentModal={setAdjustmentModal}
        actualQty={actualQty}
        setActualQty={setActualQty}
        adjReason={adjReason}
        setAdjReason={setAdjReason}
        onSubmitAdjustment={() => void handleAdjustmentSubmit()}
        newStockModalOpen={newStockModalOpen}
        setNewStockModalOpen={setNewStockModalOpen}
        productsList={productsList}
        newStockData={newStockData}
        setNewStockData={setNewStockData}
        onAddNewStock={() => void handleAddNewStock()}
        csvModalOpen={csvModalOpen}
        onCloseCsvModal={() => {
          setCsvModalOpen(false);
          setCsvParsedRows([]);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }}
        fileInputRef={fileInputRef}
        csvLoading={csvLoading}
        csvParsedRows={csvParsedRows}
        duplicateMode={duplicateMode}
        setDuplicateMode={setDuplicateMode}
        onDownloadCsvTemplate={downloadCsvTemplate}
        onCsvFileUpload={(e) => void handleCsvFileUpload(e)}
        onSubmitCsv={() => void handleCsvSubmit()}
        isProcessing={isProcessing}
      />
    </div>
  );
}
