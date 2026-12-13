<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# BAKERY-ERP 開発ガイドライン

- **UI言語**: すべてのUI表示・エラーメッセージ・印刷帳票ラベルは日本語で作成すること。
- **日時処理**: 日付文字列 (`YYYY-MM-DD`) の生成・パース時は `new Date().toISOString().split('T')[0]` によるUTCずれを避け、ローカル日付（JST）基準のユーティリティ（`src/lib/date-utils.ts` 等）を使用すること。
- **業務ロジックとUIの分離**: 計算ロジック（ロット採番、BOM計算、在庫集計等）やDB操作は `src/lib/` および機能別コンポーネント・フックへ切り出し、ページコンポーネント (`page.tsx`) の肥大化を防ぐこと。
- **品質チェック**: コミット・完了前に `npx tsc --noEmit`、`npm run lint`、`npm test`、`npm run build` をエラー0で確認すること。
