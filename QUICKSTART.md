# エアコンレトロフィットCRM - クイックスタートガイド

## 📋 目次
1. [システム概要](#システム概要)
2. [5分でわかるシステム構成](#5分でわかるシステム構成)
3. [ローカル環境構築](#ローカル環境構築)
4. [データベース初期化](#データベース初期化)
5. [開発サーバー起動](#開発サーバー起動)
6. [テストアカウント](#テストアカウント)
7. [よくある問題と解決方法](#よくある問題と解決方法)

---

## システム概要

**エアコンレトロフィットCRM** は、エアコンのレトロフィット（既存機器の改修・改善）事業における顧客管理、機器管理、測定データ管理を行うCRMシステムです。

### 主要な特徴
✅ **組織ベースアクセス制御**: 複数の代理店が独立してデータ管理  
✅ **4段階ロール権限**: HCジャパン、代理店、スタッフ、閲覧者  
✅ **データマスク機能**: スタッフ・閲覧者は他組織データを「非公開」表示  
✅ **レポート自動生成**: 顧客向け現状分析レポート作成  
✅ **エッジデプロイ**: Cloudflare Pages/Workers で世界中から高速アクセス  

---

## 5分でわかるシステム構成

### アーキテクチャ図
```
┌─────────────────────────────────────────────────────────┐
│                  ユーザー（ブラウザ）                     │
└────────────────────┬────────────────────────────────────┘
                     │ HTTPS
                     ↓
┌─────────────────────────────────────────────────────────┐
│            Cloudflare Pages (CDN + 静的ホスティング)      │
│  ┌─────────────────────────────────────────────────┐    │
│  │  HTML/CSS/JavaScript (Frontend)                  │    │
│  │  • メインシステム (app.js)                       │    │
│  │  • 管理画面 (admin.js)                           │    │
│  │  • システムマニュアル (manual-system.html)        │    │
│  └─────────────────────────────────────────────────┘    │
└────────────────────┬────────────────────────────────────┘
                     │ API Calls (/api/*)
                     ↓
┌─────────────────────────────────────────────────────────┐
│           Cloudflare Workers (Backend API)               │
│  ┌─────────────────────────────────────────────────┐    │
│  │  Hono Framework (src/index.tsx)                  │    │
│  │  • /api/auth/* - 認証API                         │    │
│  │  • /api/customers/* - 顧客管理API                │    │
│  │  • /api/air-conditioners/* - 機器管理API         │    │
│  │  • /api/measurements/* - 測定データAPI           │    │
│  │  • /api/reports/* - レポートAPI                  │    │
│  │  • /api/admin/* - 管理画面API                    │    │
│  └─────────────────────────────────────────────────┘    │
└────────────────────┬────────────────────────────────────┘
                     │ SQL Queries
                     ↓
┌─────────────────────────────────────────────────────────┐
│         Cloudflare D1 (SQLite互換 グローバルDB)          │
│  ┌─────────────────────────────────────────────────┐    │
│  │  • users - ユーザー情報                          │    │
│  │  • organizations - 組織情報                      │    │
│  │  • user_organizations - ユーザー-組織リンク      │    │
│  │  • roles - ロール・権限定義                      │    │
│  │  • customers - 顧客情報                          │    │
│  │  • air_conditioners - エアコン機器情報           │    │
│  │  • measurements - 測定データ                     │    │
│  │  • reports - レポート                            │    │
│  └─────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

### 技術スタック
| レイヤー | 技術 |
|---------|------|
| **Frontend** | Vanilla JavaScript + Tailwind CSS (CDN) + Chart.js |
| **Backend** | Hono v4 (TypeScript) |
| **Runtime** | Cloudflare Workers (Edge Computing) |
| **Database** | Cloudflare D1 (SQLite互換) |
| **Build** | Vite v6 |
| **Deploy** | Cloudflare Pages + Wrangler |
| **Local Dev** | PM2 + Wrangler Pages Dev |

---

## ローカル環境構築

### 前提条件
- Node.js 18+ インストール済み
- npm 9+ インストール済み
- Git インストール済み

### ステップ1: プロジェクトクローン
```bash
cd /home/user
git clone https://github.com/YOUR_USERNAME/webapp.git
cd webapp
```

### ステップ2: 依存関係インストール
```bash
# タイムアウトを300秒に設定（npmコマンドは時間がかかる場合あり）
npm install
```

**注意**: `npm install` は初回実行時に数分かかることがあります。

### ステップ3: 設定ファイル確認
プロジェクトルートに以下のファイルが存在することを確認：

✅ `wrangler.jsonc` - Cloudflare設定  
✅ `vite.config.ts` - Vite設定  
✅ `package.json` - 依存関係・スクリプト  
✅ `ecosystem.config.cjs` - PM2設定  

---

## データベース初期化

### ステップ1: マイグレーション実行
```bash
# ローカルD1データベースにマイグレーション適用
npm run db:migrate:local
```

実行すると `.wrangler/state/v3/d1/` にローカルSQLiteデータベースが作成されます。

### ステップ2: サンプルデータ投入
```bash
# ユーザー、組織、顧客、機器、測定データを一括投入
npx wrangler d1 execute webapp-production --local --file=./sample_data.sql
```

### ステップ3: データ確認
```bash
# ユーザー数確認
npx wrangler d1 execute webapp-production --local --command="SELECT COUNT(*) as count FROM users;"

# 顧客数確認
npx wrangler d1 execute webapp-production --local --command="SELECT COUNT(*) as count FROM customers;"

# エアコン機器数確認
npx wrangler d1 execute webapp-production --local --command="SELECT COUNT(*) as count FROM air_conditioners;"
```

**期待される結果**:
- ユーザー: 7件
- 顧客: 10件
- エアコン機器: 15件
- 測定データ: 10件

---

## 開発サーバー起動

### ステップ1: ビルド
```bash
npm run build
```

ビルドが成功すると `dist/` ディレクトリに以下が生成されます：
- `_worker.js` - バックエンドWorkerコード
- `_routes.json` - ルーティング設定
- `admin.html`, `manual.html`, `manual-system.html` - 静的HTML

### ステップ2: PM2で開発サーバー起動
```bash
# PM2でWranglerサーバーを起動
pm2 start ecosystem.config.cjs

# 起動確認
pm2 list
```

**期待される出力**:
```
┌────┬────────┬─────────┬──────┬─────┬
│ id │ name   │ status  │ cpu  │ mem │
├────┼────────┼─────────┼──────┼─────┤
│ 0  │ webapp │ online  │ 0%   │ 20M │
└────┴────────┴─────────┴──────┴─────┘
```

### ステップ3: アクセス確認
```bash
# メインページ確認
curl http://localhost:3000

# API動作確認
curl http://localhost:3000/api/customers \
  -H "X-User-Id: 2" \
  -H "X-User-Role-Id: 1"
```

### ステップ4: ブラウザでアクセス
開発サーバーが起動したら、ブラウザで以下にアクセス：

- **メインシステム**: http://localhost:3000
- **管理画面**: http://localhost:3000/admin
- **システムマニュアル**: http://localhost:3000/manual-system

---

## テストアカウント

### ログインアカウント一覧

#### 1. HCジャパンロール（全権限）
| Username | Password | 所属組織 | 閲覧可能データ |
|----------|----------|---------|---------------|
| `minnanomigiude` | `19950422` | 株式会社みんなの右腕 | 全組織（10顧客、15機器） |
| `hcjapan` | `hcjapan2024` | HCジャパン株式会社 | 全組織（10顧客、15機器） |

**できること**:
- 全組織のデータ閲覧・編集
- ユーザー管理（全組織）
- 組織管理
- ロール管理

---

#### 2. 代理店ロール（自組織管理）
| Username | Password | 所属組織 | 閲覧可能データ |
|----------|----------|---------|---------------|
| `admin` | `admin123` | テスト会社 | 自組織のみ（0顧客） |
| `adminaka` | `U%8T7yg@UB0%` | テスト会社 | 自組織のみ（0顧客） |

**できること**:
- 自組織のデータ閲覧・編集
- 自組織のユーザー管理（スタッフ・閲覧者のみ作成可能）
- ロール閲覧（編集不可）

---

#### 3. スタッフロール（データ入力）
| Username | Password | 所属組織 | 閲覧可能データ |
|----------|----------|---------|---------------|
| `teststaff` | `123456` | 株式会社みんなの右腕 | 自組織のみ（5顧客、13機器、他組織はマスク） |
| `staff` | `staff123` | 株式会社みんなの右腕 | 自組織のみ（5顧客、13機器、他組織はマスク） |
| `akagi` | `akagi2024` | 株式会社みんなの右腕 | 自組織のみ（5顧客、13機器、他組織はマスク） |

**できること**:
- 自組織の顧客作成・編集
- 自組織のエアコン機器作成・編集
- 測定データ入力
- レポート作成
- **制限**: 他組織のデータは「非公開」と表示

---

### ログインテスト手順
1. http://localhost:3000 にアクセス
2. 上記のアカウントでログイン
3. ダッシュボードでデータ件数を確認
   - HCジャパン: 顧客10件、機器15件
   - スタッフ（組織1）: 顧客5件、機器13件
   - 代理店（組織7）: 顧客0件

---

## よくある問題と解決方法

### 問題1: `npm install` が失敗する
**症状**: `EACCES` または `permission denied` エラー

**解決方法**:
```bash
# npmキャッシュをクリア
npm cache clean --force

# 再度インストール
npm install
```

---

### 問題2: ポート3000が既に使用されている
**症状**: `Error: listen EADDRINUSE: address already in use :::3000`

**解決方法**:
```bash
# ポートを使用しているプロセスを強制終了
npm run clean-port

# または手動でPM2を停止
pm2 delete all
pm2 start ecosystem.config.cjs
```

---

### 問題3: データベースが空になった
**症状**: ログインできない、データが表示されない

**原因**: `.wrangler/` ディレクトリが削除された

**解決方法**:
```bash
# データベースリセット（マイグレーション再実行）
npm run db:reset

# または手動実行
rm -rf .wrangler
npm run db:migrate:local
npx wrangler d1 execute webapp-production --local --file=./sample_data.sql

# サーバー再起動
pm2 restart webapp
```

---

### 問題4: ビルドエラーが発生する
**症状**: `npm run build` が失敗する

**解決方法**:
```bash
# node_modulesとdistを削除
rm -rf node_modules dist

# 再インストール
npm install

# ビルド
npm run build
```

---

### 問題5: PM2が起動しない
**症状**: `pm2 start ecosystem.config.cjs` が失敗する

**解決方法**:
```bash
# PM2をグローバルインストール（必要に応じて）
npm install -g pm2

# 既存プロセスを全て削除
pm2 delete all

# 再起動
pm2 start ecosystem.config.cjs

# ログ確認
pm2 logs webapp --nostream
```

---

### 問題6: マニュアルページでログイン要求が表示される
**症状**: マニュアルページを開くと「ログインしてください」と表示

**原因**: `localStorage` にログイン情報が保存されていない

**解決方法**:
```bash
# ブラウザで以下を実行（DevToolsのConsole）
localStorage.clear();
sessionStorage.clear();

# メインシステムに戻ってログインし直す
# マニュアルページを新しいタブで開く
```

---

### 問題7: 管理画面にアクセスできない
**症状**: 管理画面ログインで「管理者権限がありません」エラー

**原因**: スタッフ・閲覧者ロールでログインしている

**解決方法**:
- HCジャパンまたは代理店ロールのアカウントでログイン
- テストアカウント: `minnanomigiude` / `19950422` または `adminaka` / `U%8T7yg@UB0%`

---

## 次のステップ

### 1. 詳細ドキュメント参照
完全なシステム仕様を確認：
```bash
# システム完全仕様書
cat SYSTEM_DOCUMENTATION.md

# データベーススキーマ
cat database_schema.sql

# サンプルデータ
cat sample_data.sql
```

### 2. 本番環境デプロイ準備
Cloudflare Pagesへのデプロイ手順は `SYSTEM_DOCUMENTATION.md` の「デプロイ・運用」セクションを参照。

### 3. カスタマイズ開発
- **バックエンド**: `src/index.tsx` を編集
- **フロントエンド**: `public/static/app.js` または `public/static/admin.js` を編集
- **スタイル**: Tailwind CSSクラスを使用（CDN）

### 4. Git管理
```bash
# 変更をコミット
npm run git:commit "変更内容の説明"

# GitHub環境設定（初回のみ）
# setup_github_environment ツールを実行

# GitHub にプッシュ
git push origin main
```

---

## サポート・お問い合わせ

### 主要ファイル
- **バックエンド**: `/home/user/webapp/src/index.tsx`
- **メインJS**: `/home/user/webapp/public/static/app.js`
- **管理画面JS**: `/home/user/webapp/public/static/admin.js`
- **マニュアル**: `/home/user/webapp/public/manual-system.html`

### システムURL（開発環境）
- **メインシステム**: http://localhost:3000
- **管理画面**: http://localhost:3000/admin
- **システムマニュアル**: http://localhost:3000/manual-system

---

## まとめチェックリスト

✅ Node.js 18+ インストール済み  
✅ プロジェクトクローン完了  
✅ `npm install` 実行完了  
✅ `npm run db:migrate:local` 実行完了  
✅ `sample_data.sql` 投入完了  
✅ `npm run build` 実行完了  
✅ `pm2 start ecosystem.config.cjs` 実行完了  
✅ http://localhost:3000 にアクセス可能  
✅ テストアカウントでログイン成功  

**すべてチェックできたら、開発準備完了です！**
