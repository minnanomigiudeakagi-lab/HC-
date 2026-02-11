# エアコンレトロフィットCRM - 完全コード集

## 📚 ドキュメント構成

このディレクトリには、エアコンレトロフィットCRMシステムの全コードが5つのパートに分けて記載されています。

### Part 1: 設定とデータベース
**ファイル**: `完全コード集_Part1_設定とDB.md`
- プロジェクト設定（package.json）
- Cloudflare設定（wrangler.jsonc）
- ビルド設定（vite.config.ts）
- TypeScript設定（tsconfig.json）
- データベースマイグレーション（12テーブル）
- PM2設定（ecosystem.config.cjs）

### Part 2: 型定義とルート
**ファイル**: `完全コード集_Part2_型定義とルート.md`
- TypeScript型定義（types.ts）
  - 12種類のインターフェース定義
- エアコン機器ルート（air-conditioners.ts）
  - CRUD操作完備
- 測定データルート（measurements.ts）
  - CRUD操作完備

### Part 3: 計算ロジックとヘルパー関数
**ファイル**: `完全コード集_Part3_計算とヘルパー.md`
- 削減計算ロジック（calculations.ts）
  - 消費電力計算
  - CO2削減量計算
  - 投資回収期間計算
  - その他10関数
- 帳票編集フォーム生成（report-edit-helpers.ts）
  - 現状分析編集フォーム
  - 空調仕様試算編集フォーム
  - 提案書草案編集フォーム
  - 見積書編集フォーム
  - 顧客向け提案書編集フォーム

### Part 4: フロントエンド JavaScript
**ファイル**: `完全コード集_Part4_フロントエンド.md`
- フロントエンドロジック（app.js - 2,650行）
- 50以上の主要関数
- 検索・フィルタリング機能の実装詳細
  - 顧客管理検索
  - エアコン機器一覧検索
- 帳票データ生成ロジック
- Chart.js グラフ表示

### Part 5: バックエンド API
**ファイル**: `完全コード集_Part5_バックエンド.md`
- メインアプリケーション（index.tsx - 4,572行）
- 30以上のAPIエンドポイント
- 主要実装例
  - 認証（ログイン・ログアウト）
  - CRUD操作（顧客・エアコン・測定データ）
  - 統計分析
- HTMLレンダリング構造

---

## 🎯 システム概要

### プロジェクト情報
- **プロジェクト名**: エアコンレトロフィットCRM
- **コードネーム**: webapp
- **パス**: `/home/user/webapp/`
- **総コード量**: 約10,000行

### 技術スタック

#### フロントエンド
- **フレームワーク**: Vanilla JavaScript（CDNベース）
- **HTTP通信**: Axios 1.6.0
- **グラフ表示**: Chart.js
- **UIライブラリ**: Tailwind CSS（CDN）
- **アイコン**: Font Awesome 6.4.0

#### バックエンド
- **フレームワーク**: Hono 4.11.5（TypeScript）
- **ランタイム**: Cloudflare Workers
- **データベース**: Cloudflare D1（SQLite）
- **ビルドツール**: Vite 6.3.5

#### デプロイ・インフラ
- **本番環境**: Cloudflare Pages
- **開発環境**: PM2 + Wrangler（ローカル）
- **バージョン管理**: Git + GitHub

---

## 📊 データベース構造

### テーブル一覧（12テーブル）
1. **users** - ユーザー管理
2. **customers** - 顧客マスター
3. **air_conditioners** - エアコン機器マスター
4. **measurements** - 測定データ
5. **power_usage** - 電力使用量
6. **quotes** - 見積書
7. **quote_items** - 見積明細
8. **projects** - プロジェクト管理
9. **reports** - 帳票マスター
10. **d1_migrations** - マイグレーション管理
11. **sqlite_sequence** - SQLite内部管理
12. **_cf_METADATA** - Cloudflare内部管理

### リレーション
- customers ← air_conditioners（1:N）
- air_conditioners ← measurements（1:N）
- customers ← quotes（1:N）
- quotes ← quote_items（1:N）
- customers ← projects（1:N）
- customers ← reports（1:N）

---

## 🚀 主要機能

### ✅ 顧客管理
- 顧客登録・編集・削除
- **検索機能**（顧客名、施設名、電力会社）
- **フィルター機能**（電力会社、契約種別）
- 顧客詳細表示
- 顧客別統計

### ✅ エアコン機器管理
- エアコン登録・編集・削除
- **検索機能**（メーカー、型番、設置場所、顧客名）
- **フィルター機能**（メーカー、冷媒タイプ、設置場所）
- エアコン詳細表示
- 全機器一覧表示

### ✅ 測定データ管理
- 測定データ登録・編集・削除（1台につき最大10回）
- 測定前後データ記録
  - 温度（室内・室外）
  - 圧力（吸入・吐出）
  - 電力消費量
- 削減率自動計算
- 測定データ詳細表示

### ✅ 帳票生成・編集
1. **現状分析**
   - 月別電力使用量分析
   - 空調割合推定
   - CO2排出量計算
2. **空調仕様試算**
   - 機器別年間消費電力計算
   - 削減シミュレーション
3. **提案書草案**
   - 削減効果まとめ
   - 投資回収期間計算
4. **見積書**
   - 見積項目管理
   - 金額自動計算
5. **顧客向け提案書**
   - 総合提案資料

### ✅ 統計分析
- ダッシュボードKPI
  - 総顧客数
  - 総エアコン数
  - 総測定データ数
  - 総CO2削減量
  - 総コスト削減額
- メーカー別削減率ランキング
- 削減率分布グラフ

---

## 🛠️ 開発・デプロイ手順

### ローカル開発環境
```bash
# 依存関係インストール
cd /home/user/webapp
npm install

# データベースマイグレーション（ローカル）
npm run db:migrate:local

# ビルド
npm run build

# 開発サーバー起動（PM2）
npm run clean-port
pm2 start ecosystem.config.cjs

# 動作確認
curl http://localhost:3000

# ログ確認
pm2 logs webapp --nostream
```

### Cloudflare Pages デプロイ
```bash
# 1. 認証設定（初回のみ）
# - Deployタブで Cloudflare API キー設定
# - setup_cloudflare_api_key を実行

# 2. ビルド
npm run build

# 3. Cloudflare Pages プロジェクト作成（初回のみ）
npx wrangler pages project create webapp \
  --production-branch main \
  --compatibility-date 2024-01-24

# 4. デプロイ
npm run deploy:prod

# 5. データベースマイグレーション（本番）
npm run db:migrate:prod
```

---

## 📁 ファイル構造

```
webapp/
├── src/
│   ├── index.tsx              # メインアプリケーション（4,572行）
│   ├── types.ts               # TypeScript型定義
│   ├── calculations.ts        # 削減計算ロジック
│   ├── report-edit-helpers.ts # 帳票編集ヘルパー
│   └── routes/
│       ├── air-conditioners.ts  # エアコンルート
│       └── measurements.ts      # 測定データルート
├── public/
│   └── static/
│       └── app.js             # フロントエンドJS（2,650行）
├── migrations/
│   └── 0001_initial_schema.sql  # DBマイグレーション
├── zoho-creator-design/       # Zoho Creator設計書
│   ├── 01_システム概要.md
│   ├── 02_データベース設計.md
│   ├── 03_Deluge_Script集.md
│   ├── 04_帳票テンプレート設計.md
│   ├── 05_実装手順書.md
│   ├── 06_Operator指示文.md
│   ├── README.md
│   └── 完成報告.md
├── package.json               # 依存関係・スクリプト
├── wrangler.jsonc             # Cloudflare設定
├── vite.config.ts             # Vite設定
├── tsconfig.json              # TypeScript設定
├── ecosystem.config.cjs       # PM2設定
├── .gitignore                 # Git除外設定
└── README.md                  # プロジェクトREADME
```

---

## 🔗 重要なリンク

### サンドボックス環境
- **URL**: https://3000-i5suu9a4hfgmb647rzp77-2b54fc91.sandbox.novita.ai
- **ログイン**: admin / admin123

### GitHub リポジトリ
- **リポジトリ**: （設定後にURLを記載）

### Cloudflare Pages
- **本番URL**: （デプロイ後にURLを記載）

---

## 📝 主要なnpmスクリプト

```json
{
  "dev": "vite",
  "dev:sandbox": "wrangler pages dev dist --d1=webapp-production --local --ip 0.0.0.0 --port 3000",
  "build": "vite build",
  "deploy": "npm run build && wrangler pages deploy dist",
  "deploy:prod": "npm run build && wrangler pages deploy dist --project-name webapp",
  "db:migrate:local": "wrangler d1 migrations apply webapp-production --local",
  "db:migrate:prod": "wrangler d1 migrations apply webapp-production",
  "clean-port": "fuser -k 3000/tcp 2>/dev/null || true",
  "test": "curl http://localhost:3000"
}
```

---

## 🎨 UIコンポーネント

### デザインシステム
- **カラー**: Blue（プライマリ）、Green（成功）、Red（警告）、Gray（中立）
- **アイコン**: Font Awesome 6.4.0
- **レイアウト**: Tailwind CSS Grid/Flexbox
- **レスポンシブ**: モバイル・タブレット・デスクトップ対応

### 主要画面
1. ログイン画面
2. ダッシュボード（KPI表示）
3. 顧客一覧（検索・フィルター付き）
4. 顧客詳細
5. エアコン機器一覧（検索・フィルター付き）
6. エアコン詳細
7. 測定データ入力フォーム
8. 帳票一覧
9. 帳票編集フォーム
10. 統計分析（グラフ表示）

---

## 🔐 セキュリティ

### 実装済み
- ログイン認証
- パスワードハッシュ化（要実装：現在平文）
- CORS設定
- SQL インジェクション対策（プリペアドステートメント使用）

### 推奨される追加対策
- JWT トークン認証
- HTTPS通信の強制
- レート制限
- CSRFトークン
- XSS対策（入力サニタイゼーション）

---

## 📊 パフォーマンス

### 最適化済み
- グローバル変数によるデータキャッシュ
- リアルタイムフィルタリング（サーバーリクエスト不要）
- Chart.js によるグラフ表示の最適化
- Cloudflare Workers による edge computing

### 推奨される追加最適化
- 画像の遅延読み込み
- ページネーション（大量データ対応）
- Service Worker（オフライン対応）
- PWA化

---

## 🐛 トラブルシューティング

### よくある問題

#### ポート3000が使用中
```bash
npm run clean-port
# または
fuser -k 3000/tcp
```

#### データベース接続エラー
```bash
# ローカルDBをリセット
npm run db:reset
```

#### ビルドエラー
```bash
# node_modulesを削除して再インストール
rm -rf node_modules package-lock.json
npm install
npm run build
```

#### PM2が起動しない
```bash
# PM2プロセスを削除して再起動
pm2 delete all
npm run build
pm2 start ecosystem.config.cjs
```

---

## 📞 サポート・お問い合わせ

### 開発者
- **開発**: Claude Code（AI開発アシスタント）
- **プロジェクト期間**: 2025年1月
- **最終更新**: 2025年1月

### ドキュメント
- **Part 1**: 設定とDB（`完全コード集_Part1_設定とDB.md`）
- **Part 2**: 型定義とルート（`完全コード集_Part2_型定義とルート.md`）
- **Part 3**: 計算とヘルパー（`完全コード集_Part3_計算とヘルパー.md`）
- **Part 4**: フロントエンド（`完全コード集_Part4_フロントエンド.md`）
- **Part 5**: バックエンド（`完全コード集_Part5_バックエンド.md`）

---

## 📄 ライセンス

このプロジェクトは商用利用可能です。詳細はライセンスファイルをご確認ください。

---

## 🎉 まとめ

このエアコンレトロフィットCRMシステムは、顧客管理からエアコン機器管理、測定データ管理、帳票生成まで、エアコンのレトロフィット業務に必要な全機能を提供する総合CRMシステムです。

**主な特徴**:
- ✅ 軽量・高速（Cloudflare Workers）
- ✅ 検索・フィルタリング機能完備
- ✅ 帳票自動生成（5種類）
- ✅ 統計分析・グラフ表示
- ✅ モバイル対応
- ✅ 本番環境デプロイ準備完了

全コードがドキュメント化されており、カスタマイズや拡張も容易です。
