# BAKERY-ERP（災害備蓄用パン 製造・HACCP統合管理システム）

Next.js (App Router) + TypeScript + Supabase で構築された、災害備蓄用パンの受注・製造計画・在庫・入出荷・トレーサビリティ・HACCP衛生記録・AI分析チャットを統合管理するERPシステムです。

## 主な機能

- **中核業務**:
  - ダッシュボード (`/`)：在庫アラート、本日の製造・出荷予定、進行中受注、期限アラート、HACCP未入力状況、横断検索
  - 受注管理 (`/orders`)：受注登録・編集・ガントチャート型製造進捗・必要資材計算
  - 製造管理 (`/production`)：受注紐付け/在庫製造計画、Lot番号・賞味期限自動計算、完了処理、月間スケジュール印刷
  - 在庫管理 (`/inventory`)：原材料・資材在庫、製品Lot別在庫、先々在庫予測、CSV入出力、棚卸調整履歴
  - 入荷管理 (`/arrivals`)：発注不足分析、製造シミュレーター、入荷予定・入荷確定処理、発注書印刷
  - 出荷管理 (`/shipments`)：Lot別ピッキング出荷・在庫減算、出荷管理票印刷
  - トレーサビリティ (`/traceability`)：Lot番号による製造実績・使用原料・加熱記録・官能検査・出荷先追跡
  - マスタ管理 (`/master`)：製品・品目・BOM・出荷先マスタ
- **HACCP・衛生・品質管理 (`/haccp` ほか)**:
  - 清掃チェック (`YO-21`: `/area-cleaning-checks`)、清掃・点検 (`YO-22`: `/cleaning-checks`)
  - 施設設備 (`YO-26`: `/facility-checks`)、製造施設 (`YO-27`: `/manufacturing-checks`)
  - 廃棄物 (`YO-41`: `/waste-checks`)、計量器点検 (`/scale-checks`)
  - 原材料受入 (`YO-14`: `/material-receiving`)、エコパック製品チェック (`YO-4`: `/ecopack-checks`)
  - 官能検査 (`YO-30`: `/sensory-tests`)、加熱殺菌記録 (`/fuji-steamy`)
  - キープサンプル (`/keep-samples`)、来場者記録 (`/visitor-logs`)
  - 製品説明書 (`/product-descriptions`)、製造工程フロー (`/manufacturing-flows`)、監査ログ (`/audit-logs`)
- **AI分析アシスタント**:
  - `POST /api/chat` + 右下フローティングチャット (`ChatAssistant`) による業務データ照会

## 技術スタック

- **Frontend / App**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Lucide React
- **Backend / DB**: Supabase (`@supabase/supabase-js`) + PostgreSQL RPC / Migrations (`supabase/migrations/`)
- **AI**: Vercel AI SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/google`)

## セットアップ

### 1. 依存関係のインストール

```bash
npm ci
```

### 2. 環境変数 (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
GOOGLE_GENERATIVE_AI_API_KEY=your-gemini-api-key
```

> GitHub Pagesでは静的エクスポートで公開するため、サーバー側の `POST /api/chat` を使うAIチャット機能は無効になります。AIチャットを利用する場合は、VercelやNode.jsサーバー等のNext.jsサーバー実行環境にデプロイしてください。

### 3. 開発・検証コマンド

```bash
npm run dev       # 開発サーバー起動
npx tsc --noEmit  # 型チェック
npm run lint      # ESLint チェック
npm test          # 単体テスト実行
npm run build     # 本番ビルド
```

## データベース構成

- 参考スキーマ: `schema.sql`
- 差分マイグレーション: `supabase/migrations/`
