/**
 * タイムゾーン（UTC）による1日ズレを防ぐローカル日付ユーティリティ。
 */

export function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayString(): string {
  return formatDateYMD(new Date());
}

/**
 * YYYY-MM-DD または ISO 文字列からローカル日付文字列 (YYYY-MM-DD) を正規化する。
 */
export function normalizeDateStr(val?: string | null): string {
  if (!val) return "";
  const trimmed = val.trim();
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ymdMatch) {
    const y = Number(ymdMatch[1]);
    const m = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const candidate = new Date(y, m - 1, day);
    if (
      candidate.getFullYear() === y &&
      candidate.getMonth() === m - 1 &&
      candidate.getDate() === day
    ) {
      return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return "";
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "";
  return formatDateYMD(parsed);
}

/**
 * YYYY-MM-DD 文字列をローカル時間の 00:00:00 Date に変換する。
 */
export function parseLocalDate(dateStr: string): Date {
  const normalized = normalizeDateStr(dateStr);
  if (!normalized) return new Date(Number.NaN);
  const [y, m, d] = normalized.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatShortMD(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const normalized = normalizeDateStr(dateStr);
  if (!normalized) return dateStr;
  const [, m, d] = normalized.split("-");
  return `${Number(m)}/${Number(d)}`;
}

export function addDaysYMD(dateStr: string, days: number): string {
  const base = parseLocalDate(dateStr);
  if (Number.isNaN(base.getTime())) return "";
  base.setDate(base.getDate() + days);
  return formatDateYMD(base);
}

export function getMonthRange(dateObj: Date): {
  year: number;
  month: number;
  daysInMonth: number;
  startDate: string;
  endDate: string;
  monthStr: string;
} {
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1;
  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const daysInMonth = new Date(year, month, 0).getDate();
  return {
    year,
    month,
    daysInMonth,
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(daysInMonth).padStart(2, "0")}`,
    monthStr,
  };
}

export function getMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

