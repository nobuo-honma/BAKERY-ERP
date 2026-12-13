import { normalizeDateStr } from "@/lib/date-utils";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function validatePositiveNumber(value: unknown, label: string): ValidationResult<number> {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return { ok: false, error: `${label}には0より大きい数値を入力してください。` };
  }
  return { ok: true, data: num };
}

export function validateNonNegativeNumber(value: unknown, label: string): ValidationResult<number> {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: `${label}には0以上の数値を入力してください。` };
  }
  return { ok: true, data: num };
}

export function validateNonNegativeInteger(value: unknown, label: string): ValidationResult<number> {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
    return { ok: false, error: `${label}には0以上の整数を入力してください。` };
  }
  return { ok: true, data: num };
}

export function validateRequiredDate(value: string | null | undefined, label: string): ValidationResult<string> {
  const normalized = normalizeDateStr(value);
  if (!normalized) {
    return { ok: false, error: `${label}を正しい日付形式で入力してください。` };
  }
  return { ok: true, data: normalized };
}

export function validateRequiredText(value: string | null | undefined, label: string, maxLength = 200): ValidationResult<string> {
  const trimmed = (value ?? "").trim();
  if (!trimmed) {
    return { ok: false, error: `${label}を入力してください。` };
  }
  if (trimmed.length > maxLength) {
    return { ok: false, error: `${label}は${maxLength}文字以内で入力してください。` };
  }
  return { ok: true, data: trimmed };
}

export function validateProductionCompletionInput(params: {
  actualCs: number | "";
  actualPiece: number | "";
  unitPerCs: number;
  productId: string;
}): ValidationResult<{ actualCs: number; actualPiece: number; totalActualPcs: number; keepQuantityPacks: number }> {
  if (params.actualCs === "") {
    return { ok: false, error: "実績ケース数を入力してください。" };
  }
  const csRes = validateNonNegativeInteger(params.actualCs, "実績ケース数");
  if (!csRes.ok) return csRes;

  const pieceVal = params.actualPiece === "" ? 0 : params.actualPiece;
  const pRes = validateNonNegativeInteger(pieceVal, "実績端数パック");
  if (!pRes.ok) return pRes;

  if (csRes.data === 0 && pRes.data === 0) {
    return { ok: false, error: "実績数が0になっています。" };
  }

  const unitPerCs = params.unitPerCs > 0 ? params.unitPerCs : 24;
  const totalActualPcs = csRes.data * unitPerCs + pRes.data * 2;
  const keepQuantityPacks =
    params.productId.startsWith("MA") || params.productId.startsWith("FD") ? 5 : 10;

  if (totalActualPcs < keepQuantityPacks * 2) {
    return {
      ok: false,
      error: `実績数(${Math.floor(totalActualPcs / 2)}パック)が、キープサンプル必要数(${keepQuantityPacks}パック)を下回っています。`,
    };
  }

  return {
    ok: true,
    data: {
      actualCs: csRes.data,
      actualPiece: pRes.data,
      totalActualPcs,
      keepQuantityPacks,
    },
  };
}

