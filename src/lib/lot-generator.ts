import { normalizeDateStr, parseLocalDate } from "@/lib/date-utils";

/**
 * 賞味期限の自動計算（製造日 + 5年6ヶ月）。
 * 月末日を跨ぐ場合も翌月へはみ出さず、対象月の末日に丸める。
 */
export function calculateExpiryDate(manufacturingDateStr: string): string {
  const normalized = normalizeDateStr(manufacturingDateStr);
  if (!normalized) return "";

  const mDate = parseLocalDate(normalized);
  if (Number.isNaN(mDate.getTime())) return "";

  const origDay = mDate.getDate();
  const totalMonths = mDate.getFullYear() * 12 + mDate.getMonth() + (5 * 12 + 6);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const targetDay = Math.min(origDay, lastDayOfTargetMonth);

  return `${String(targetYear).padStart(4, "0")}-${String(targetMonthIndex + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
}

// 日付変換表（タ行抜きの31文字）
const DAY_KATAKANA_MAP = [
  "",
  "ア", "イ", "ウ", "エ", "オ", // 1〜5
  "カ", "キ", "ク", "ケ", "コ", // 6〜10
  "サ", "シ", "ス", "セ", "ソ", // 11〜15 (13=ス)
  "ナ", "ニ", "ヌ", "ネ", "ノ", // 16〜20
  "ハ", "ヒ", "フ", "ヘ", "ホ", // 21〜25
  "マ", "ミ", "ム", "メ", "モ", // 26〜30
  "ヤ",                         // 31
];

// 月変換表（A〜L）
const MONTH_ALPHA_MAP = ["", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

/**
 * Lot番号の自動生成。
 * タイムゾーンの影響を受けないローカル日付ベースで採番する。
 */
export function generateLotNumber(
  manufacturingDateStr: string,
  productId: string,
  dailySequence: number = 1,
): string {
  const trimmedProductId = productId.trim();
  const normalized = normalizeDateStr(manufacturingDateStr);
  if (!normalized || !trimmedProductId) return "";

  const mDate = parseLocalDate(normalized);
  if (Number.isNaN(mDate.getTime())) return "";

  const year2 = String(mDate.getFullYear()).slice(-2);
  const month = mDate.getMonth() + 1;
  const day = mDate.getDate();

  const monthAlpha = MONTH_ALPHA_MAP[month] ?? "";
  const dayKatakana = DAY_KATAKANA_MAP[day] ?? "";
  const day2Digit = String(day).padStart(2, "0");

  if (!monthAlpha || !dayKatakana) return "";

  if (trimmedProductId.startsWith("MA") || trimmedProductId.startsWith("FD")) {
    // MA/FD複合製品: yy + MA/FD + 連番2桁 (例: 26MA01)
    const baseId = trimmedProductId.split("-")[0];
    const safeSeq = Number.isFinite(dailySequence) && dailySequence >= 1 ? Math.floor(dailySequence) : 1;
    const seqStr = String(safeSeq).padStart(2, "0");
    return `${year2}${baseId}${seqStr}`;
  }

  if (trimmedProductId === "YC50" || trimmedProductId === "YO50") {
    // YC50/YO50: dd(2桁) + 月alpha + 年2桁 + 製品ID (例: 13B26YC50)
    return `${day2Digit}${monthAlpha}${year2}${trimmedProductId}`;
  }

  // 通常品: カタカナ(日付) + 月alpha + 年2桁 + 製品ID (例: スB26SB)
  return `${dayKatakana}${monthAlpha}${year2}${trimmedProductId}`;
}
