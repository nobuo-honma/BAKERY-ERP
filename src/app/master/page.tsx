"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Database, Edit2, Loader2, Save, Lock, Plus, FileText } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

type Product = {
  id: string;
  name: string;
  variant_name: string;
  unit_per_kg: number;
  unit_per_cs: number;
};

type Item = {
  id: string;
  name: string;
  item_type: "raw_material" | "material" | string;
  unit_size: number;
  unit: string;
  unit_price: number;
  safety_stock: number;
};

type Bom = {
  id: string;
  product_id: string;
  item_id: string;
  usage_rate: number;
  unit: string;
  basis_type: "production_qty" | "product_cs" | string;
  products?: { name: string; variant_name: string } | null;
  items?: { name: string } | null;
};

type Customer = {
  id: string;
  name: string;
  short_name: string | null;
  contact_name: string | null;
  postal_code: string | null;
  address: string | null;
  phone: string | null;
  fax: string | null;
  notes: string | null;
};

type TabKey = "products" | "items" | "bom" | "customers";

function parseFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return fallback;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function generateBomId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `BOM-${y}${m}${d}-${rand}`;
}

function EditableCell({
  value,
  onSave,
  type = "text",
  placeholder = "",
  alignRight = false,
}: {
  value: string | number | null | undefined;
  onSave: (val: string | number) => void | Promise<void>;
  type?: "text" | "number";
  placeholder?: string;
  alignRight?: boolean;
}) {
  const { canEdit } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [val, setVal] = useState<string>(value !== null && value !== undefined ? String(value) : "");

  const handleSave = async () => {
    setIsEditing(false);
    const originalStr = value !== null && value !== undefined ? String(value) : "";

    if (type === "number") {
      const nextNum = parseFiniteNumber(val, 0);
      const prevNum = parseFiniteNumber(value, 0);
      if (nextNum !== prevNum) {
        await onSave(nextNum);
      } else {
        setVal(originalStr);
      }
      return;
    }

    const trimmedVal = val.trim();
    const trimmedOrig = originalStr.trim();
    if (trimmedVal !== trimmedOrig) {
      await onSave(trimmedVal);
    } else {
      setVal(originalStr);
    }
  };

  const isRightAligned = type === "number" || alignRight;

  if (isEditing && canEdit) {
    return (
      <Input
        type={type}
        step={type === "number" ? "any" : undefined}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={handleSave}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleSave();
          }
          if (e.key === "Escape") {
            setIsEditing(false);
            setVal(value !== null && value !== undefined ? String(value) : "");
          }
        }}
        placeholder={placeholder}
        autoFocus
        className={`h-8 py-1 px-2 text-sm border-blue-400 bg-blue-50 focus-visible:ring-blue-400 w-full ${
          isRightAligned ? "text-right" : "text-left"
        }`}
      />
    );
  }

  return (
    <div
      onClick={() => {
        if (canEdit) {
          setVal(value !== null && value !== undefined ? String(value) : "");
          setIsEditing(true);
        }
      }}
      className={`${
        canEdit ? "cursor-pointer hover:bg-slate-100" : "cursor-default"
      } p-1.5 -m-1.5 rounded flex items-center group min-h-7 transition-colors w-full ${
        isRightAligned ? "justify-end" : "justify-between"
      }`}
      title={canEdit ? "クリックして編集" : "閲覧モードのため編集できません"}
    >
      {isRightAligned && canEdit && (
        <Edit2 className="h-3 w-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity mr-2 shrink-0" />
      )}
      <span className={`truncate block ${value === null || value === undefined || value === "" ? "text-slate-300" : ""}`}>
        {value !== null && value !== undefined && value !== "" ? value : placeholder}
      </span>
      {!isRightAligned && canEdit && (
        <Edit2 className="h-3 w-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity ml-2 shrink-0" />
      )}
    </div>
  );
}

export default function MasterPage() {
  const { canEdit } = useAuth();
  const [currentTab, setCurrentTab] = useState<TabKey>("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingMsg, setSavingMsg] = useState("");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [newData, setNewData] = useState<Record<string, string | number>>({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pRes, iRes, bRes, cRes] = await Promise.all([
        supabase.from("products").select("*").order("created_at", { ascending: true }),
        supabase.from("items").select("*").order("created_at", { ascending: true }),
        supabase.from("bom").select(`*, products ( name, variant_name ), items ( name )`).order("created_at", { ascending: true }),
        supabase.from("customers").select("*").order("id", { ascending: true }),
      ]);

      if (pRes.error) console.error("products fetch error:", pRes.error);
      if (iRes.error) console.error("items fetch error:", iRes.error);
      if (bRes.error) console.error("bom fetch error:", bRes.error);
      if (cRes.error) console.error("customers fetch error:", cRes.error);

      if (pRes.data) setProducts(pRes.data);
      if (iRes.data) setItems(iRes.data);
      if (bRes.data) setBoms(bRes.data);
      if (cRes.data) setCustomers(cRes.data);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (
    table: TabKey,
    id: string,
    column: string,
    newValue: string | number
  ) => {
    if (!canEdit) {
      alert("閲覧モードのため更新できません。");
      return;
    }

    setSavingMsg("保存中...");
    const valueToSave = typeof newValue === "string" ? newValue.trim() : newValue;
    const { error } = await supabase.from(table).update({ [column]: valueToSave }).eq("id", id);

    if (error) {
      console.error("update error:", error);
      alert(`更新に失敗しました: ${error.message}${error.details ? ` (${error.details})` : ""}`);
    } else {
      if (table === "products") {
        setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, [column]: valueToSave } : p)));
      } else if (table === "items") {
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, [column]: valueToSave } : i)));
      } else if (table === "bom") {
        setBoms((prev) => prev.map((b) => (b.id === id ? { ...b, [column]: valueToSave } : b)));
      } else if (table === "customers") {
        setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, [column]: valueToSave } : c)));
      }
    }
    setTimeout(() => setSavingMsg(""), 1000);
  };

  const openAddModal = () => {
    if (!canEdit) {
      alert("閲覧モードのため新規登録できません。");
      return;
    }
    if (currentTab === "products") {
      setNewData({ id: "", name: "", variant_name: "", unit_per_kg: 0, unit_per_cs: 0 });
    } else if (currentTab === "items") {
      setNewData({ id: "", name: "", item_type: "raw_material", unit_size: 1, unit: "kg", unit_price: 0, safety_stock: 0 });
    } else if (currentTab === "bom") {
      setNewData({ id: generateBomId(), product_id: "", item_id: "", usage_rate: 0, unit: "g", basis_type: "production_qty" });
    } else if (currentTab === "customers") {
      setNewData({ id: "", name: "", short_name: "", contact_name: "", phone: "", address: "" });
    }
    setIsAddModalOpen(true);
  };

  const handleSaveNewData = async () => {
    if (!canEdit) {
      alert("閲覧モードのため新規登録できません。");
      return;
    }

    setIsProcessing(true);
    try {
      let tableName: TabKey = currentTab;
      let payload: Record<string, string | number | null> = {};

      if (currentTab === "products") {
        tableName = "products";
        const id = String(newData.id ?? "").trim();
        const name = String(newData.name ?? "").trim();
        const variantName = String(newData.variant_name ?? "").trim();
        const unitPerKg = parseFiniteNumber(newData.unit_per_kg, 0);
        const unitPerCs = parseFiniteNumber(newData.unit_per_cs, 0);

        if (!id || !name || !variantName) {
          throw new Error("製品ID・製品名・種類(味)は必須です。");
        }
        if (unitPerKg < 0 || unitPerCs < 0) {
          throw new Error("個数・入数は0以上の数値を入力してください。");
        }

        payload = {
          id,
          name,
          variant_name: variantName,
          unit_per_kg: unitPerKg,
          unit_per_cs: unitPerCs,
        };
      } else if (currentTab === "items") {
        tableName = "items";
        const id = String(newData.id ?? "").trim();
        const name = String(newData.name ?? "").trim();
        const itemType = String(newData.item_type ?? "").trim();
        const unitSize = parseFiniteNumber(newData.unit_size, 0);
        const unit = String(newData.unit ?? "").trim();
        const unitPrice = parseFiniteNumber(newData.unit_price, 0);
        const safetyStock = parseFiniteNumber(newData.safety_stock, 0);

        if (!id || !name || !itemType || !unit) {
          throw new Error("品目ID・品目名・区分・単位は必須です。");
        }
        if (unitSize <= 0) {
          throw new Error("規格量は0より大きい数値を入力してください。");
        }
        if (unitPrice < 0 || safetyStock < 0) {
          throw new Error("単価・安全在庫は0以上の数値を入力してください。");
        }

        payload = {
          id,
          name,
          item_type: itemType,
          unit_size: unitSize,
          unit,
          unit_price: unitPrice,
          safety_stock: safetyStock,
        };
      } else if (currentTab === "bom") {
        tableName = "bom";
        const id = String(newData.id ?? "").trim() || generateBomId();
        const productId = String(newData.product_id ?? "").trim();
        const itemId = String(newData.item_id ?? "").trim();
        const usageRate = parseFiniteNumber(newData.usage_rate, 0);
        const unit = String(newData.unit ?? "").trim();
        const basisType = String(newData.basis_type ?? "").trim();

        if (!productId || !itemId || !basisType || !unit) {
          throw new Error("対象製品・構成品目・使用単位・計算基準は必須です。");
        }
        if (usageRate < 0) {
          throw new Error("使用率は0以上の数値を入力してください。");
        }

        payload = {
          id,
          product_id: productId,
          item_id: itemId,
          usage_rate: usageRate,
          unit,
          basis_type: basisType,
        };
      } else if (currentTab === "customers") {
        tableName = "customers";
        const id = String(newData.id ?? "").trim();
        const name = String(newData.name ?? "").trim();

        if (!id || !name) {
          throw new Error("出荷先IDと出荷先名は必須です。");
        }

        payload = {
          id,
          name,
          short_name: normalizeOptionalText(newData.short_name),
          contact_name: normalizeOptionalText(newData.contact_name),
          phone: normalizeOptionalText(newData.phone),
          address: normalizeOptionalText(newData.address),
        };
      }

      const { error } = await supabase.from(tableName).insert([payload]);
      if (error) {
        const detailText = [error.message, error.details, error.hint].filter(Boolean).join(" / ");
        throw new Error(detailText);
      }

      alert("新規データを登録しました！");
      setIsAddModalOpen(false);
      setNewData({});
      await fetchData();
    } catch (err: unknown) {
      console.error("insert error:", err);
      const message = err instanceof Error ? err.message : "不明なエラー";
      alert("登録エラー: " + message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64 text-slate-500">
        <Loader2 className="animate-spin h-8 w-8 mr-2" /> データを読み込み中...
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-800">
            <Database className="h-6 w-6 text-blue-600" />
            マスタ管理
          </h1>
          {!canEdit && (
            <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-300 px-3 py-1 shadow-sm hidden md:flex">
              <Lock className="w-3 h-3 mr-1" /> 閲覧モード
            </Badge>
          )}
          {savingMsg && (
            <div className="flex items-center text-green-600 font-bold bg-green-50 px-3 py-1 rounded-full text-sm shadow-sm transition-all">
              <Save className="h-4 w-4 mr-1" /> {savingMsg}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Button onClick={openAddModal} className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" /> 新規データ登録
            </Button>
          )}
        </div>
      </div>

      <Tabs value={currentTab} onValueChange={(val) => setCurrentTab(val as TabKey)} className="w-full">
        <TabsList className="mb-6 bg-slate-100 flex flex-wrap h-auto">
          <TabsTrigger value="products" className="font-bold py-2">製品マスタ</TabsTrigger>
          <TabsTrigger value="items" className="font-bold py-2">品目マスタ</TabsTrigger>
          <TabsTrigger value="bom" className="font-bold py-2">BOM (部品表)</TabsTrigger>
          <TabsTrigger value="customers" className="font-bold py-2 text-blue-700">出荷先マスタ</TabsTrigger>
        </TabsList>

        <TabsContent value="products">
          <div className="border rounded-md overflow-x-auto shadow-sm">
            <Table className="w-full table-fixed min-w-175">
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="w-[10%]">製品 ID</TableHead>
                  <TableHead className="w-[30%]">製品名</TableHead>
                  <TableHead className="w-[30%]">種類(味)</TableHead>
                  <TableHead className="w-[15%] text-right pr-4">1kg あたり個数</TableHead>
                  <TableHead className="w-[15%] text-right pr-4">1c/s あたり入数</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id} className="hover:bg-slate-50">
                    <TableCell className="font-medium text-blue-600 truncate">{product.id}</TableCell>
                    <TableCell>
                      <EditableCell value={product.name} onSave={(val) => handleUpdate("products", product.id, "name", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={product.variant_name} onSave={(val) => handleUpdate("products", product.id, "variant_name", val)} />
                    </TableCell>
                    <TableCell className="text-right pr-4">
                      <EditableCell type="number" value={product.unit_per_kg} onSave={(val) => handleUpdate("products", product.id, "unit_per_kg", val)} />
                    </TableCell>
                    <TableCell className="text-right pr-4">
                      <EditableCell type="number" value={product.unit_per_cs} onSave={(val) => handleUpdate("products", product.id, "unit_per_cs", val)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="items">
          <div className="border rounded-md overflow-x-auto shadow-sm">
            <Table className="w-full table-fixed min-w-200">
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="w-[15%] pl-4">品目 ID</TableHead>
                  <TableHead className="w-[25%]">品目名</TableHead>
                  <TableHead className="w-[10%]">区分</TableHead>
                  <TableHead className="w-[10%] text-right pr-4">規格量</TableHead>
                  <TableHead className="w-[10%] pl-4">単位</TableHead>
                  <TableHead className="w-[15%] text-right pr-4">単価(円)</TableHead>
                  <TableHead className="w-[15%] text-right pr-4">安全在庫</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id} className="hover:bg-slate-50">
                    <TableCell className="font-medium text-blue-600 truncate pl-4">{item.id}</TableCell>
                    <TableCell>
                      <EditableCell value={item.name} onSave={(val) => handleUpdate("items", item.id, "name", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={item.item_type} onSave={(val) => handleUpdate("items", item.id, "item_type", val)} />
                    </TableCell>
                    <TableCell className="text-right pr-4">
                      <EditableCell type="number" value={item.unit_size} onSave={(val) => handleUpdate("items", item.id, "unit_size", val)} />
                    </TableCell>
                    <TableCell className="pl-4">
                      <EditableCell value={item.unit} alignRight={false} onSave={(val) => handleUpdate("items", item.id, "unit", val)} />
                    </TableCell>
                    <TableCell className="text-right pr-4">
                      <EditableCell type="number" value={item.unit_price} onSave={(val) => handleUpdate("items", item.id, "unit_price", val)} />
                    </TableCell>
                    <TableCell className="text-right pr-4 text-red-600 font-bold">
                      <EditableCell type="number" value={item.safety_stock} onSave={(val) => handleUpdate("items", item.id, "safety_stock", val)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="bom">
          <div className="border rounded-md overflow-x-auto shadow-sm">
            <Table className="w-full table-fixed min-w-200">
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="w-[25%] pl-4">対象製品</TableHead>
                  <TableHead className="w-[25%]">構成品目 (原料/資材)</TableHead>
                  <TableHead className="w-[15%] text-right pr-4">使用率</TableHead>
                  <TableHead className="w-[10%] pl-4">単位</TableHead>
                  <TableHead className="w-[25%]">計算基準</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {boms.map((bom) => (
                  <TableRow key={bom.id} className="hover:bg-slate-50">
                    <TableCell className="truncate pl-4">
                      <div className="font-bold text-blue-900">{bom.product_id}</div>
                      <div className="text-xs text-slate-500 truncate" title={`${bom.products?.name ?? ""} (${bom.products?.variant_name ?? ""})`}>
                        {bom.products?.name} ({bom.products?.variant_name})
                      </div>
                    </TableCell>
                    <TableCell className="truncate">
                      <div className="font-bold text-slate-700">{bom.item_id}</div>
                      <div className="text-xs text-slate-500 truncate" title={bom.items?.name ?? ""}>
                        {bom.items?.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-right pr-4">
                      <EditableCell type="number" value={bom.usage_rate} onSave={(val) => handleUpdate("bom", bom.id, "usage_rate", val)} />
                    </TableCell>
                    <TableCell className="pl-4">
                      <EditableCell value={bom.unit} alignRight={false} onSave={(val) => handleUpdate("bom", bom.id, "unit", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={bom.basis_type} onSave={(val) => handleUpdate("bom", bom.id, "basis_type", val)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="customers">
          <div className="border rounded-md overflow-x-auto shadow-sm">
            <Table className="w-full table-fixed min-w-300">
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="w-25 pl-4">出荷先 ID</TableHead>
                  <TableHead className="w-62.5">出荷先名</TableHead>
                  <TableHead className="w-37.5">略称</TableHead>
                  <TableHead className="w-37.5">担当者名</TableHead>
                  <TableHead className="w-30">郵便番号</TableHead>
                  <TableHead className="w-62.5">住所</TableHead>
                  <TableHead className="w-37.5">電話番号</TableHead>
                  <TableHead className="w-37.5">FAX</TableHead>
                  <TableHead className="w-50">備考</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow key={customer.id} className="hover:bg-slate-50">
                    <TableCell className="font-medium text-blue-600 truncate pl-4" title={customer.id}>{customer.id}</TableCell>
                    <TableCell className="font-bold">
                      <EditableCell value={customer.name} onSave={(val) => handleUpdate("customers", customer.id, "name", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.short_name} placeholder="- 未設定 -" onSave={(val) => handleUpdate("customers", customer.id, "short_name", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.contact_name} placeholder="- 空白 -" onSave={(val) => handleUpdate("customers", customer.id, "contact_name", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.postal_code} placeholder="- 空白 -" onSave={(val) => handleUpdate("customers", customer.id, "postal_code", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.address} placeholder="- 空白 -" onSave={(val) => handleUpdate("customers", customer.id, "address", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.phone} placeholder="- 空白 -" onSave={(val) => handleUpdate("customers", customer.id, "phone", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.fax} placeholder="- 空白 -" onSave={(val) => handleUpdate("customers", customer.id, "fax", val)} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={customer.notes} placeholder="- 空白 -" onSave={(val) => handleUpdate("customers", customer.id, "notes", val)} />
                    </TableCell>
                  </TableRow>
                ))}
                {customers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center text-slate-500 py-12">
                      出荷先データがありません。SQLまたは新規登録からデータを追加してください。
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="w-[95vw] max-w-md bg-white p-4 md:p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-800">
              <FileText className="w-5 h-5 text-blue-600" />
              {currentTab === "products" && "製品マスタ 新規登録"}
              {currentTab === "items" && "品目マスタ 新規登録"}
              {currentTab === "bom" && "BOM (部品表) 新規登録"}
              {currentTab === "customers" && "出荷先マスタ 新規登録"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {currentTab === "products" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    製品 ID <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.id ?? "")}
                    onChange={(e) => setNewData({ ...newData, id: e.target.value })}
                    placeholder="例: SB"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    製品名 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.name ?? "")}
                    onChange={(e) => setNewData({ ...newData, name: e.target.value })}
                    placeholder="例: キュウメイパン"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    種類 (味) <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.variant_name ?? "")}
                    onChange={(e) => setNewData({ ...newData, variant_name: e.target.value })}
                    placeholder="例: チョコチップ"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">1kg あたり個数</label>
                    <Input
                      type="number"
                      step="any"
                      value={newData.unit_per_kg ?? 0}
                      onChange={(e) => setNewData({ ...newData, unit_per_kg: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">1c/s あたり入数</label>
                    <Input
                      type="number"
                      value={newData.unit_per_cs ?? 0}
                      onChange={(e) => setNewData({ ...newData, unit_per_cs: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            {currentTab === "items" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    品目 ID <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.id ?? "")}
                    onChange={(e) => setNewData({ ...newData, id: e.target.value })}
                    placeholder="例: ITEM-001"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    品目名 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.name ?? "")}
                    onChange={(e) => setNewData({ ...newData, name: e.target.value })}
                    placeholder="例: 小麦粉"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    区分 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={String(newData.item_type ?? "")}
                    onChange={(e) => setNewData({ ...newData, item_type: e.target.value })}
                    className="w-full border border-slate-200 rounded p-2 text-sm bg-white"
                  >
                    <option value="">選択してください</option>
                    <option value="raw_material">原材料</option>
                    <option value="material">資材・包材</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      規格量 <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={newData.unit_size ?? 1}
                      onChange={(e) => setNewData({ ...newData, unit_size: e.target.value })}
                      placeholder="例: 25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      単位 <span className="text-red-500">*</span>
                    </label>
                    <Input
                      value={String(newData.unit ?? "")}
                      onChange={(e) => setNewData({ ...newData, unit: e.target.value })}
                      placeholder="例: kg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">単価 (円)</label>
                    <Input
                      type="number"
                      step="any"
                      value={newData.unit_price ?? 0}
                      onChange={(e) => setNewData({ ...newData, unit_price: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">安全在庫</label>
                    <Input
                      type="number"
                      step="any"
                      value={newData.safety_stock ?? 0}
                      onChange={(e) => setNewData({ ...newData, safety_stock: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            {currentTab === "bom" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">BOM ID（自動採番・変更可）</label>
                  <Input
                    value={String(newData.id ?? "")}
                    onChange={(e) => setNewData({ ...newData, id: e.target.value })}
                    placeholder="例: BOM-20261217-ABCD"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    対象製品 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={String(newData.product_id ?? "")}
                    onChange={(e) => setNewData({ ...newData, product_id: e.target.value })}
                    className="w-full border border-slate-200 rounded p-2 text-sm bg-white"
                  >
                    <option value="">製品を選択してください</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.variant_name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    構成品目 (原料/資材) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={String(newData.item_id ?? "")}
                    onChange={(e) => setNewData({ ...newData, item_id: e.target.value })}
                    className="w-full border border-slate-200 rounded p-2 text-sm bg-white"
                  >
                    <option value="">品目を選択してください</option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">使用率</label>
                    <Input
                      type="number"
                      step="any"
                      value={newData.usage_rate ?? 0}
                      onChange={(e) => setNewData({ ...newData, usage_rate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      単位 <span className="text-red-500">*</span>
                    </label>
                    <Input
                      value={String(newData.unit ?? "")}
                      onChange={(e) => setNewData({ ...newData, unit: e.target.value })}
                      placeholder="例: g"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    計算基準 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={String(newData.basis_type ?? "")}
                    onChange={(e) => setNewData({ ...newData, basis_type: e.target.value })}
                    className="w-full border border-slate-200 rounded p-2 text-sm bg-white"
                  >
                    <option value="">選択してください</option>
                    <option value="production_qty">製造量(kg) 基準</option>
                    <option value="product_cs">完成数(c/s) 基準</option>
                  </select>
                </div>
              </>
            )}

            {currentTab === "customers" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    出荷先 ID <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.id ?? "")}
                    onChange={(e) => setNewData({ ...newData, id: e.target.value })}
                    placeholder="例: CUST-001"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    出荷先名 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={String(newData.name ?? "")}
                    onChange={(e) => setNewData({ ...newData, name: e.target.value })}
                    placeholder="例: 株式会社サンプル"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">略称</label>
                  <Input
                    value={String(newData.short_name ?? "")}
                    onChange={(e) => setNewData({ ...newData, short_name: e.target.value })}
                    placeholder="一覧表示用（任意）"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">担当者名</label>
                    <Input
                      value={String(newData.contact_name ?? "")}
                      onChange={(e) => setNewData({ ...newData, contact_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">電話番号</label>
                    <Input
                      value={String(newData.phone ?? "")}
                      onChange={(e) => setNewData({ ...newData, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">住所</label>
                  <Input
                    value={String(newData.address ?? "")}
                    onChange={(e) => setNewData({ ...newData, address: e.target.value })}
                    placeholder="例: 北海道小樽市..."
                  />
                </div>
              </>
            )}
          </div>

          <DialogFooter className="mt-6 border-t pt-4 flex gap-2">
            <Button variant="outline" onClick={() => setIsAddModalOpen(false)} className="flex-1">
              キャンセル
            </Button>
            <Button
              onClick={handleSaveNewData}
              disabled={isProcessing}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              {isProcessing ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              登録する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}