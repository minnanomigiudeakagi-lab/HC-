# エアコンレトロフィットCRM - システム完全仕様書

## 目次
1. [システム概要](#システム概要)
2. [技術スタック](#技術スタック)
3. [アーキテクチャ](#アーキテクチャ)
4. [データベース設計](#データベース設計)
5. [認証・権限管理](#認証権限管理)
6. [API仕様](#api仕様)
7. [フロントエンド構造](#フロントエンド構造)
8. [デプロイ・運用](#デプロイ運用)
9. [テストデータ](#テストデータ)

---

## システム概要

### プロジェクト名
**エアコンレトロフィットCRM**

### 目的
エアコンのレトロフィット（既存機器の改修・改善）事業における顧客管理、機器管理、測定データ管理を行うCRMシステム。

### 主要機能
1. **顧客管理**: 施設情報、連絡先、電力契約情報の管理
2. **エアコン機器管理**: 設置機器の仕様、台数、位置情報の管理
3. **測定データ管理**: レトロフィット前後の温度測定データ管理
4. **統計分析**: 測定完了率、エネルギー削減量、CO2削減量の計算
5. **レポート生成**: 顧客向けの現状分析レポート作成
6. **組織別アクセス制御**: 複数組織（代理店）のデータを分離管理
7. **ロールベース権限管理**: 4種類のロール（HCジャパン、代理店、スタッフ、閲覧者）

### ビジネスモデル
- **HCジャパン（運営会社）**: システム全体を管理、全組織のデータにアクセス可能
- **代理店（パートナー企業）**: 自組織の顧客・スタッフを管理
- **スタッフ**: 顧客データ登録・測定作業を実施
- **閲覧者**: データの閲覧のみ可能

---

## 技術スタック

### バックエンド
- **フレームワーク**: Hono v4.11.5 (軽量Web Framework)
- **ランタイム**: Cloudflare Workers (Edge Computing)
- **言語**: TypeScript
- **ビルドツール**: Vite v6.3.5

### フロントエンド
- **UI Framework**: Vanilla JavaScript + Tailwind CSS (CDN)
- **アイコン**: FontAwesome 6.4.0 (CDN)
- **チャート**: Chart.js (CDN)
- **HTTP Client**: Axios 1.6.0 (CDN)

### データベース
- **本番環境**: Cloudflare D1 (SQLite互換、グローバル分散DB)
- **開発環境**: ローカルSQLite (`wrangler pages dev --local`)

### デプロイ・ホスティング
- **プラットフォーム**: Cloudflare Pages
- **CLI**: Wrangler v4.4.0
- **開発サーバー**: PM2 + Wrangler Pages Dev (Port 3000)

### バージョン管理
- **Git**: 初回コミット完了、全履歴保存
- **ブランチ戦略**: `main` ブランチで運用

---

## アーキテクチャ

### システム構成図
```
┌─────────────────────────────────────────────────────────────┐
│                      Cloudflare Edge Network                 │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Cloudflare Pages (Frontend)              │   │
│  │  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  │   │
│  │  │ HTML/CSS/JS │  │ Static Files│  │ Manual Pages │  │   │
│  │  └────────────┘  └─────────────┘  └──────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
│                              ↕                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │          Cloudflare Workers (Backend API)             │   │
│  │  ┌─────────────────────────────────────────────────┐ │   │
│  │  │ Hono Router (src/index.tsx)                      │ │   │
│  │  │  • /api/auth/*      - 認証API                    │ │   │
│  │  │  • /api/customers/* - 顧客管理API                │ │   │
│  │  │  • /api/air-conditioners/* - 機器管理API        │ │   │
│  │  │  • /api/measurements/* - 測定データAPI          │ │   │
│  │  │  • /api/reports/* - レポートAPI                  │ │   │
│  │  │  • /api/admin/* - 管理画面API                    │ │   │
│  │  └─────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────┘   │
│                              ↕                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │        Cloudflare D1 Database (SQLite互換)           │   │
│  │  • users                  - ユーザー情報             │   │
│  │  • organizations          - 組織情報                 │   │
│  │  • user_organizations     - ユーザー-組織リンク      │   │
│  │  • roles                  - ロール・権限定義         │   │
│  │  • customers              - 顧客情報                 │   │
│  │  • air_conditioners       - エアコン機器情報         │   │
│  │  • measurements           - 測定データ               │   │
│  │  • reports                - レポート                 │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### ディレクトリ構造
```
webapp/
├── src/
│   └── index.tsx                # メインバックエンドロジック（Hono App）
├── public/
│   ├── static/
│   │   ├── app.js              # メイン画面JavaScript
│   │   └── admin.js            # 管理画面JavaScript
│   ├── admin.html              # 管理画面HTML
│   ├── manual.html             # 簡易マニュアルHTML
│   └── manual-system.html      # システムマニュアルHTML（詳細版）
├── migrations/
│   ├── 0001_initial_schema.sql
│   ├── 0002_admin_and_permissions.sql
│   ├── 0003_add_missing_fields.sql
│   ├── 0004_add_basic_info_fields.sql
│   ├── 0005_add_measurer_name.sql
│   ├── 0006_create_reports.sql
│   ├── 0007_add_contract_power.sql
│   ├── 0008_add_updated_at.sql
│   ├── 0009_add_organization_to_customers.sql
│   ├── 0010_add_role_permissions.sql
│   ├── 0011_update_admin_mask_flag.sql
│   └── 0012_update_role_display_names.sql
├── dist/                       # ビルド成果物（デプロイ対象）
│   ├── _worker.js              # バックエンドWorkerコード
│   ├── _routes.json            # ルーティング設定
│   ├── admin.html
│   ├── manual.html
│   └── manual-system.html
├── wrangler.jsonc              # Cloudflare設定ファイル
├── vite.config.ts              # Viteビルド設定
├── package.json                # 依存関係・スクリプト
├── ecosystem.config.cjs        # PM2設定（開発サーバー起動）
├── .gitignore                  # Git除外設定
└── README.md                   # プロジェクト概要

注: node_modules/, .wrangler/, .git/ は除外
```

---

## データベース設計

### ER図（概念レベル）
```
┌─────────────┐         ┌──────────────────┐         ┌─────────────┐
│   users     │─────────│user_organizations│─────────│organizations│
│             │  N    1 │                  │ 1    N  │             │
│ - id        │         │ - user_id        │         │ - id        │
│ - username  │         │ - organization_id│         │ - name      │
│ - password  │         └──────────────────┘         │ - parent_id │
│ - role_id ──┼──┐                                   └─────────────┘
└─────────────┘  │                                            │
                 │                                            │
                 │                                            │
         ┌───────┴───────┐                                   │
         │     roles     │                                   │
         │               │                                   │
         │ - id          │                                   │
         │ - name        │                                   │
         │ - permissions │                                   │
         └───────────────┘                                   │
                                                             │
┌─────────────┐                                             │
│  customers  │←────────────────────────────────────────────┘
│             │                                         (organization_id)
│ - id        │
│ - name      │
│ - facility  │─────┐
└─────────────┘     │
                    │
                    │ 1
                    │
                    │ N
         ┌──────────┴──────────┐
         │ air_conditioners    │
         │                     │
         │ - id                │
         │ - customer_id       │─────┐
         │ - location          │     │
         │ - manufacturer      │     │
         └─────────────────────┘     │ 1
                                     │
                                     │ N
                          ┌──────────┴──────────┐
                          │   measurements      │
                          │                     │
                          │ - id                │
                          │ - air_conditioner_id│
                          │ - measurement_date  │
                          │ - temperatures      │
                          └─────────────────────┘
                                     │ N
                                     │
                                     │ 1
                          ┌──────────┴──────────┐
                          │      reports        │
                          │                     │
                          │ - id                │
                          │ - customer_id       │
                          │ - report_data (JSON)│
                          └─────────────────────┘
```

### テーブル定義（詳細）

#### 1. users（ユーザー）
```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    password_plain TEXT,                -- 開発用（本番では削除推奨）
    email TEXT,
    role_id INTEGER NOT NULL,
    company_name TEXT,
    status TEXT DEFAULT 'active',       -- 'active' | 'inactive'
    last_login_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
);
```

#### 2. organizations（組織）
```sql
CREATE TABLE organizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    parent_id INTEGER,                  -- 親組織ID（階層構造）
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES organizations(id)
);
```

#### 3. user_organizations（ユーザー-組織リンク）
```sql
CREATE TABLE user_organizations (
    user_id INTEGER NOT NULL,
    organization_id INTEGER NOT NULL,
    PRIMARY KEY (user_id, organization_id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (organization_id) REFERENCES organizations(id)
);
```

#### 4. roles（ロール）
```sql
CREATE TABLE roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    mask_other_org_customers INTEGER DEFAULT 0,  -- 他組織顧客マスク
    can_manage_users INTEGER DEFAULT 0,
    can_manage_roles INTEGER DEFAULT 0,
    can_manage_organizations INTEGER DEFAULT 0,
    can_view_all_data INTEGER DEFAULT 0,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**ロール一覧**:
| ID | name | display_name | 権限概要 |
|----|------|--------------|---------|
| 1  | super_admin | HCジャパン | 全権限 |
| 2  | admin | 代理店 | 自組織のユーザー・ロール管理 |
| 4  | staff | スタッフ | 顧客・機器登録/編集、他組織データマスク |
| 5  | viewer | 閲覧者 | 閲覧のみ、他組織データマスク |

#### 5. customers（顧客）
```sql
CREATE TABLE customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    facility_name TEXT,
    contact_person TEXT,
    phone TEXT,
    email TEXT,
    address TEXT,
    power_company TEXT,
    power_contract_type TEXT,
    monthly_basic_charge REAL DEFAULT 0,
    power_unit_price REAL DEFAULT 30,
    demand_charge REAL DEFAULT 0,
    contract_power REAL,                -- 契約電力（kW）
    organization_id INTEGER,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(id)
);
```

#### 6. air_conditioners（エアコン機器）
```sql
CREATE TABLE air_conditioners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    location TEXT NOT NULL,
    manufacturer TEXT,
    model TEXT,
    rated_power_cooling REAL,           -- 定格冷房能力（kW）
    rated_power_heating REAL,           -- 定格暖房能力（kW）
    unit_count INTEGER DEFAULT 1,
    compressor_percentage REAL,         -- 圧縮機割合
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id)
);
```

#### 7. measurements（測定データ）
```sql
CREATE TABLE measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    air_conditioner_id INTEGER NOT NULL,
    measurement_date DATE NOT NULL,
    indoor_intake_temp_before REAL,     -- 室内吸込温度（施工前）
    indoor_discharge_temp_before REAL,  -- 室内吹出温度（施工前）
    outdoor_temp_before REAL,           -- 室外温度（施工前）
    indoor_intake_temp_after REAL,      -- 室内吸込温度（施工後）
    indoor_discharge_temp_after REAL,   -- 室内吹出温度（施工後）
    outdoor_temp_after REAL,            -- 室外温度（施工後）
    measurer_name TEXT,                 -- 測定者名
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id)
);
```

#### 8. reports（レポート）
```sql
CREATE TABLE reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    report_type TEXT NOT NULL,          -- 'current_analysis' | 'other'
    report_data TEXT,                   -- JSON形式のレポートデータ
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);
```

---

## 認証・権限管理

### 認証フロー
1. **ログイン**: POST `/api/auth/login` → username + password_plain 検証
2. **セッション管理**: `localStorage` + `sessionStorage` にユーザー情報を保存
   - `localStorage`: タブ間共有（マニュアル・管理画面用）
   - `sessionStorage`: タブ単位（メイン画面用）
3. **ログアウト**: `logout()` 関数で両ストレージをクリア

### 権限マトリックス
| 機能 | HCジャパン | 代理店 | スタッフ | 閲覧者 |
|------|-----------|--------|---------|--------|
| 全組織データ閲覧 | ✅ | ❌ | ❌ | ❌ |
| 自組織データ閲覧 | ✅ | ✅ | ✅ | ✅ |
| 他組織データマスク | ❌ | ❌ | ✅ | ✅ |
| 顧客作成/編集 | ✅ | ✅ | ✅ | ❌ |
| 機器作成/編集 | ✅ | ✅ | ✅ | ❌ |
| 測定データ作成/編集 | ✅ | ✅ | ✅ | ❌ |
| レポート作成 | ✅ | ✅ | ✅ | ❌ |
| ユーザー管理（全組織） | ✅ | ❌ | ❌ | ❌ |
| ユーザー管理（自組織） | ✅ | ✅ | ❌ | ❌ |
| 組織管理 | ✅ | ❌ | ❌ | ❌ |
| ロール管理 | ✅ | ❌ | ❌ | ❌ |

### 管理画面（/admin）アクセス制御
- **アクセス可能**: HCジャパン、代理店
- **表示タブ**:
  - HCジャパン: ユーザー管理、組織管理、ロール管理
  - 代理店: ユーザー管理のみ
- **ユーザー作成制限**:
  - HCジャパン: 全ロール・全組織を選択可能
  - 代理店: スタッフ・閲覧者のみ、組織は自動で自組織に固定

---

## API仕様

### 認証API

#### POST /api/auth/login
ログイン認証

**リクエスト**:
```json
{
  "username": "adminaka",
  "password": "U%8T7yg@UB0%"
}
```

**レスポンス**（成功時）:
```json
{
  "success": true,
  "user": {
    "id": 7,
    "username": "adminaka",
    "email": null,
    "role_id": 2,
    "role": "admin",
    "role_name": "admin",
    "role_display_name": "代理店",
    "company_name": null,
    "mask_other_org_customers": 0,
    "can_manage_users": 1,
    "can_manage_roles": 1,
    "can_manage_organizations": 0,
    "can_view_all_data": 0,
    "organizations": [
      {
        "id": 7,
        "name": "テスト会社"
      }
    ]
  }
}
```

**レスポンス**（失敗時）:
```json
{
  "error": "認証エラー"
}
```

---

### 顧客管理API

#### GET /api/customers
顧客一覧取得

**リクエストヘッダー**:
```
X-User-Id: 4
X-User-Role-Id: 4
```

**レスポンス**:
```json
{
  "customers": [
    {
      "id": 1,
      "name": "株式会社AAA",
      "facility_name": "ショッピングセンター1号店",
      "contact_person": "山田太郎",
      "phone": "03-1111-1111",
      "email": "yamada@aaa.com",
      "address": "東京都渋谷区1-1-1",
      "power_company": null,
      "power_contract_type": null,
      "monthly_basic_charge": 0,
      "power_unit_price": 30.0,
      "demand_charge": 2000,
      "contract_power": null,
      "organization_id": 1,
      "notes": null,
      "created_at": "2024-01-01 00:00:00",
      "updated_at": "2024-01-01 00:00:00"
    }
    // ... 他の顧客データ
  ],
  "total": 5
}
```

**アクセス制御**:
- HCジャパン: 全顧客データ
- 代理店: 自組織の顧客データ
- スタッフ: 自組織の顧客データ（他組織データはマスク）
- 閲覧者: 自組織の顧客データ（他組織データはマスク）

---

#### POST /api/customers
顧客新規作成

**リクエスト**:
```json
{
  "name": "株式会社テスト",
  "facility_name": "テストビル",
  "contact_person": "テスト太郎",
  "phone": "03-1234-5678",
  "email": "test@example.com",
  "address": "東京都千代田区1-1-1",
  "power_unit_price": 30.0,
  "organization_id": 1
}
```

**レスポンス**:
```json
{
  "id": 11,
  "message": "顧客を作成しました"
}
```

---

#### PUT /api/customers/:id
顧客情報更新

**リクエスト**:
```json
{
  "name": "株式会社テスト（更新）",
  "facility_name": "テストビル2号館",
  "phone": "03-9999-9999"
}
```

**レスポンス**:
```json
{
  "message": "顧客情報を更新しました"
}
```

---

#### DELETE /api/customers/:id
顧客削除

**レスポンス**:
```json
{
  "message": "顧客を削除しました"
}
```

---

### エアコン機器管理API

#### GET /api/air-conditioners
エアコン機器一覧取得

**クエリパラメータ**:
- `customer_id` (オプション): 特定顧客の機器のみ取得

**レスポンス**:
```json
{
  "airConditioners": [
    {
      "id": 1,
      "customer_id": 1,
      "customer_name": "株式会社AAA",
      "facility_name": "ショッピングセンター1号店",
      "location": "1階売り場",
      "manufacturer": "ダイキン",
      "model": "FXFP224PA",
      "rated_power_cooling": 22.4,
      "rated_power_heating": 25.0,
      "unit_count": 1,
      "compressor_percentage": 0.35,
      "organization_id": 1,
      "created_at": "2024-01-01 00:00:00"
    }
    // ... 他の機器データ
  ],
  "total": 13
}
```

---

#### POST /api/air-conditioners
エアコン機器新規登録

**リクエスト**:
```json
{
  "customer_id": 1,
  "location": "3階会議室",
  "manufacturer": "三菱電機",
  "model": "PLZ-ZRMP224EFZ",
  "rated_power_cooling": 22.4,
  "rated_power_heating": 25.0,
  "unit_count": 2,
  "compressor_percentage": 0.35
}
```

**レスポンス**:
```json
{
  "id": 16,
  "message": "エアコン機器を登録しました"
}
```

---

#### PUT /api/air-conditioners/:id
エアコン機器情報更新

**リクエスト**:
```json
{
  "location": "3階会議室A",
  "unit_count": 3
}
```

**レスポンス**:
```json
{
  "message": "エアコン機器情報を更新しました"
}
```

---

#### DELETE /api/air-conditioners/:id
エアコン機器削除

**レスポンス**:
```json
{
  "message": "エアコン機器を削除しました"
}
```

---

### 測定データ管理API

#### GET /api/measurements
測定データ一覧取得

**クエリパラメータ**:
- `air_conditioner_id` (必須): エアコン機器ID

**レスポンス**:
```json
{
  "measurements": [
    {
      "id": 1,
      "air_conditioner_id": 1,
      "measurement_date": "2024-01-15",
      "indoor_intake_temp_before": 28.5,
      "indoor_discharge_temp_before": 15.0,
      "outdoor_temp_before": 32.0,
      "indoor_intake_temp_after": 28.0,
      "indoor_discharge_temp_after": 12.5,
      "outdoor_temp_after": 31.5,
      "measurer_name": "測定太郎",
      "notes": null,
      "created_at": "2024-01-15 10:00:00"
    }
    // ... 他の測定データ
  ]
}
```

---

#### POST /api/measurements
測定データ新規登録

**リクエスト**:
```json
{
  "air_conditioner_id": 1,
  "measurement_date": "2024-02-01",
  "indoor_intake_temp_before": 29.0,
  "indoor_discharge_temp_before": 16.0,
  "outdoor_temp_before": 33.0,
  "indoor_intake_temp_after": 28.5,
  "indoor_discharge_temp_after": 13.0,
  "outdoor_temp_after": 32.5,
  "measurer_name": "測定花子"
}
```

**レスポンス**:
```json
{
  "id": 11,
  "message": "測定データを登録しました"
}
```

---

#### PUT /api/measurements/:id
測定データ更新

**リクエスト**:
```json
{
  "indoor_intake_temp_after": 28.0,
  "measurer_name": "測定一郎"
}
```

**レスポンス**:
```json
{
  "message": "測定データを更新しました"
}
```

---

#### DELETE /api/measurements/:id
測定データ削除

**レスポンス**:
```json
{
  "message": "測定データを削除しました"
}
```

---

### レポートAPI

#### POST /api/reports/current-analysis
現状分析レポート作成/更新

**リクエスト**:
```json
{
  "customer_id": 1,
  "report_type": "current_analysis",
  "report_data": {
    "startMonth": "2024/10",
    "months": 12,
    "monthlyUsage": [60000, 62000, 58000, ...],
    "powerUnitPrice": 30.0,
    "contractPower": 50.0,
    "customerInfo": {
      "name": "株式会社AAA",
      "facility": "ショッピングセンター1号店"
    }
  }
}
```

**レスポンス**:
```json
{
  "id": 1,
  "message": "レポートを保存しました"
}
```

---

#### GET /api/reports/current-analysis/:customerId
現状分析レポート取得

**レスポンス**:
```json
{
  "id": 1,
  "customer_id": 1,
  "report_type": "current_analysis",
  "report_data": {
    "startMonth": "2024/10",
    "months": 12,
    "monthlyUsage": [60000, 62000, 58000, ...],
    "powerUnitPrice": 30.0,
    "contractPower": 50.0
  },
  "created_at": "2024-02-01 10:00:00"
}
```

---

### 統計API

#### GET /api/stats
統計データ取得

**レスポンス**:
```json
{
  "totalCustomers": 10,
  "totalAirConditioners": 15,
  "totalMeasurements": 10,
  "completionRate": 66.67,
  "estimatedAnnualEnergyReduction": "150,000 kWh",
  "estimatedAnnualCO2Reduction": "75 t-CO2"
}
```

---

### 管理画面API

#### POST /api/admin/auth/login
管理者ログイン

**リクエスト**:
```json
{
  "username": "adminaka",
  "password": "U%8T7yg@UB0%"
}
```

**レスポンス**（成功時）:
```json
{
  "success": true,
  "user": {
    "id": 7,
    "username": "adminaka",
    "email": null,
    "role_id": 2,
    "role_name": "admin",
    "role_display_name": "代理店",
    "can_manage_users": 1,
    "can_manage_roles": 1,
    "can_manage_organizations": 0,
    "can_view_all_data": 0,
    "organizations": [
      {
        "id": 7,
        "name": "テスト会社"
      }
    ]
  }
}
```

**アクセス制御**:
- HCジャパン、代理店ロールのみログイン可能
- スタッフ、閲覧者は403エラー

---

#### GET /api/admin/users
ユーザー一覧取得

**リクエストヘッダー**:
```
X-User-Id: 7
X-User-Role-Id: 2
```

**レスポンス**:
```json
{
  "users": [
    {
      "id": 7,
      "username": "adminaka",
      "password_plain": "U%8T7yg@UB0%",
      "email": null,
      "role_id": 2,
      "role_name": "admin",
      "role_display_name": "代理店",
      "company_name": null,
      "status": "active",
      "last_login_at": "2024-02-20 10:00:00",
      "organization_ids": [7],
      "organization_names": ["テスト会社"]
    }
    // ... 他のユーザー（自組織のみ）
  ]
}
```

**アクセス制御**:
- HCジャパン: 全ユーザー
- 代理店: 自組織のユーザーのみ

---

#### POST /api/admin/users
ユーザー新規作成

**リクエスト**（HCジャパン）:
```json
{
  "username": "newuser",
  "password_plain": "newpass123",
  "email": "newuser@example.com",
  "role_id": 4,
  "company_name": "テスト会社",
  "status": "active",
  "organization_ids": [1, 7]
}
```

**リクエスト**（代理店）:
```json
{
  "username": "newstaff",
  "password_plain": "staffpass123",
  "email": "newstaff@example.com",
  "role_id": 4,  // スタッフ（4）または閲覧者（5）のみ
  "company_name": "テスト会社",
  "status": "active"
  // organization_ids は自動で代理店の組織IDに設定される
}
```

**レスポンス**:
```json
{
  "id": 8,
  "message": "ユーザーを作成しました"
}
```

---

#### PUT /api/admin/users/:id
ユーザー情報更新

**リクエスト**:
```json
{
  "email": "updated@example.com",
  "company_name": "更新会社名",
  "status": "inactive"
}
```

**レスポンス**:
```json
{
  "message": "ユーザー情報を更新しました"
}
```

---

#### DELETE /api/admin/users/:id
ユーザー削除

**レスポンス**:
```json
{
  "message": "ユーザーを削除しました"
}
```

---

#### GET /api/admin/organizations
組織一覧取得

**レスポンス**:
```json
{
  "organizations": [
    {
      "id": 1,
      "name": "株式会社みんなの右腕",
      "parent_id": null,
      "description": "本社",
      "user_count": 3,
      "created_at": "2024-01-01 00:00:00"
    },
    {
      "id": 6,
      "name": "HCジャパン株式会社",
      "parent_id": null,
      "description": "テスト組織",
      "user_count": 1,
      "created_at": "2024-01-01 00:00:00"
    }
    // ... 他の組織
  ]
}
```

---

#### POST /api/admin/organizations
組織新規作成

**リクエスト**:
```json
{
  "name": "新規代理店",
  "parent_id": null,
  "description": "新しい代理店組織"
}
```

**レスポンス**:
```json
{
  "id": 8,
  "message": "組織を作成しました"
}
```

**アクセス制御**:
- HCジャパンのみ作成可能

---

#### PUT /api/admin/organizations/:id
組織情報更新

**リクエスト**:
```json
{
  "name": "更新された組織名",
  "description": "更新された説明"
}
```

**レスポンス**:
```json
{
  "message": "組織情報を更新しました"
}
```

---

#### DELETE /api/admin/organizations/:id
組織削除

**レスポンス**:
```json
{
  "message": "組織を削除しました"
}
```

---

#### GET /api/admin/roles
ロール一覧取得

**レスポンス**:
```json
{
  "roles": [
    {
      "id": 1,
      "name": "super_admin",
      "display_name": "HCジャパン",
      "mask_other_org_customers": 0,
      "can_manage_users": 1,
      "can_manage_roles": 1,
      "can_manage_organizations": 1,
      "can_view_all_data": 1,
      "description": "システム全体の管理",
      "created_at": "2024-01-01 00:00:00"
    },
    {
      "id": 2,
      "name": "admin",
      "display_name": "代理店",
      "mask_other_org_customers": 0,
      "can_manage_users": 1,
      "can_manage_roles": 1,
      "can_manage_organizations": 0,
      "can_view_all_data": 0,
      "description": "自組織の管理",
      "created_at": "2024-01-01 00:00:00"
    }
    // ... 他のロール
  ]
}
```

---

#### PUT /api/admin/roles/:id
ロール権限更新

**リクエスト**:
```json
{
  "mask_other_org_customers": 1,
  "can_manage_users": 1,
  "description": "更新された権限設定"
}
```

**レスポンス**:
```json
{
  "message": "ロール情報を更新しました"
}
```

**アクセス制御**:
- HCジャパンのみ更新可能

---

## フロントエンド構造

### ファイル構成

#### 1. public/static/app.js（メイン画面）
**主要機能**:
- ログイン・ログアウト処理
- ダッシュボード表示
- 顧客管理（一覧・作成・編集・削除）
- エアコン機器管理（一覧・作成・編集・削除）
- 測定データ管理（一覧・作成・編集・削除）
- 統計分析画面
- 現状分析レポート作成・編集

**主要変数**:
```javascript
let currentUser = null;               // ログイン中のユーザー情報
let customers = [];                   // 顧客一覧
let airConditioners = [];             // エアコン機器一覧
let measurements = [];                // 測定データ一覧
```

**主要関数**:
```javascript
// 認証
async function login(username, password)
function logout()

// 画面制御
function showDashboard()
function showCustomerManagement()
function showAirConditionerList()
function showStats()

// 顧客管理
async function loadCustomers()
async function saveCustomer(customerData)
async function deleteCustomer(customerId)

// エアコン機器管理
async function loadAirConditioners()
async function saveAirConditioner(acData)
async function deleteAirConditioner(acId)

// 測定データ管理
async function loadMeasurements(acId)
async function saveMeasurement(measurementData)
async function deleteMeasurement(measurementId)

// レポート
async function loadCurrentAnalysisReport(customerId)
async function saveCurrentAnalysisReport(reportData)
```

---

#### 2. public/static/admin.js（管理画面）
**主要機能**:
- 管理者ログイン
- ユーザー管理（一覧・作成・編集・削除）
- 組織管理（一覧・作成・編集・削除）※HCジャパンのみ
- ロール管理（一覧・権限編集）※HCジャパンのみ

**主要変数**:
```javascript
let adminUser = null;                 // ログイン中の管理者情報
let allUsers = [];                    // ユーザー一覧
let allOrganizations = [];            // 組織一覧
let allRoles = [];                    // ロール一覧
```

**主要関数**:
```javascript
// 認証
async function handleLogin(event)
function logout()

// タブ制御
function showAdminScreen()
function switchTab(tabName)

// ユーザー管理
async function loadUsers()
async function saveUser(userData)
async function deleteUser(userId)
function showUserModal(userId = null)

// 組織管理
async function loadOrganizations()
async function saveOrganization(orgData)
async function deleteOrganization(orgId)

// ロール管理
async function loadRoles()
async function updateRole(roleId, permissions)
```

**権限制御ロジック**:
```javascript
// タブ表示制御
if (adminUser.can_manage_users) {
  document.getElementById('tab-users').style.display = 'block';
}
if (adminUser.can_manage_organizations) {
  document.getElementById('tab-organizations').style.display = 'block';
}
if (adminUser.can_manage_roles) {
  document.getElementById('tab-roles').style.display = 'block';
}

// ユーザー作成時のロール制限（代理店）
if (!adminUser.can_view_all_data) {
  // 代理店の場合、スタッフ（4）と閲覧者（5）のみ選択可能
  roleOptions = allRoles.filter(r => r.id === 4 || r.id === 5);
}

// ユーザー作成時の組織自動設定（代理店）
if (!adminUser.can_view_all_data) {
  // 代理店の場合、自組織のIDを自動設定
  organizationIds = [adminUser.organizations[0].id];
}
```

---

#### 3. public/manual-system.html（システムマニュアル）
**主要機能**:
- ロール別マニュアル表示
- セクション自動生成
- スクロールスパイ（現在のセクションをハイライト）
- スムーズスクロール

**マニュアルセクション数**:
| ロール | セクション数 | 表示内容 |
|--------|-------------|---------|
| HCジャパン | 11 | 全機能 + 管理画面（全タブ） |
| 代理店 | 10 | 全機能 + 管理画面（ユーザー管理のみ） |
| スタッフ | 10 | 全機能（管理画面なし） |
| 閲覧者 | 7 | 基本機能のみ |

**マニュアルロジック**:
```javascript
function getManualSections(roleId, roleName) {
  const baseSections = [
    { id: 'overview', title: 'システム概要', icon: 'fa-info-circle', content: '...' },
    { id: 'login', title: 'ログイン', icon: 'fa-sign-in-alt', content: '...' },
    { id: 'dashboard', title: 'ダッシュボード', icon: 'fa-tachometer-alt', content: '...' },
    { id: 'customer-management', title: '顧客管理', icon: 'fa-users', content: '...' },
    { id: 'ac-management', title: 'エアコン機器管理', icon: 'fa-snowflake', content: '...' },
    { id: 'measurement-management', title: '測定データ管理', icon: 'fa-thermometer-half', content: '...' },
    { id: 'report-creation', title: 'レポート作成', icon: 'fa-file-alt', content: '...' },
    { id: 'stats', title: '統計分析', icon: 'fa-chart-bar', content: '...' },
    { id: 'mask-function', title: 'マスク機能', icon: 'fa-eye-slash', content: '...' }
  ];

  // HCジャパン・代理店のみ管理画面セクションを追加
  if (roleId === 1 || roleId === 2) {
    baseSections.push({
      id: 'admin-overview',
      title: '管理画面',
      icon: 'fa-user-shield',
      content: '...'
    });
  }

  // HCジャパンのみロール管理セクションを追加
  if (roleId === 1) {
    baseSections.push({
      id: 'admin-roles',
      title: 'ロール管理',
      icon: 'fa-user-tag',
      content: '...'
    });
  }

  return baseSections;
}
```

---

### UIコンポーネント

#### モーダルウィンドウ
- **顧客作成/編集モーダル**: `customer-modal`
- **エアコン機器作成/編集モーダル**: `ac-modal`
- **測定データ作成/編集モーダル**: `measurement-modal`
- **レポート編集モーダル**: `report-edit-modal`
- **ユーザー作成/編集モーダル（管理画面）**: `user-modal`
- **組織作成/編集モーダル（管理画面）**: `organization-modal`

#### テーブル
- **顧客一覧テーブル**: `customers-table`
- **エアコン機器一覧テーブル**: `ac-table`
- **測定データ一覧テーブル**: `measurements-table`
- **ユーザー一覧テーブル（管理画面）**: `users-table`
- **組織一覧テーブル（管理画面）**: `organizations-table`
- **ロール一覧テーブル（管理画面）**: `roles-table`

#### フォーム
- **ログインフォーム**: `login-form`
- **管理者ログインフォーム**: `admin-login-form`
- **顧客作成/編集フォーム**: `customer-form`
- **エアコン機器作成/編集フォーム**: `ac-form`
- **測定データ作成/編集フォーム**: `measurement-form`
- **レポート編集フォーム**: 動的生成（月別使用量入力）

---

## デプロイ・運用

### ローカル開発環境

#### 環境構築
```bash
# 1. プロジェクトクローン
cd /home/user/webapp

# 2. 依存関係インストール（300s+ timeout推奨）
npm install

# 3. ローカルD1データベース作成（自動）
# wrangler pages dev --local 実行時に .wrangler/state/v3/d1 に自動生成

# 4. マイグレーション実行
npm run db:migrate:local

# 5. サンプルデータ投入（オプション）
# 手動でSQL実行（本ドキュメント「テストデータ」セクション参照）

# 6. ビルド
npm run build

# 7. 開発サーバー起動（PM2）
pm2 start ecosystem.config.cjs

# 8. 動作確認
curl http://localhost:3000
```

#### 開発サーバー設定（ecosystem.config.cjs）
```javascript
module.exports = {
  apps: [
    {
      name: 'webapp',
      script: 'npx',
      args: 'wrangler pages dev dist --d1=webapp-production --local --ip 0.0.0.0 --port 3000',
      env: {
        NODE_ENV: 'development',
        PORT: 3000
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork'
    }
  ]
}
```

#### よく使うコマンド
```bash
# ビルド
npm run build

# サーバー再起動
pm2 restart webapp

# ログ確認（非ブロッキング）
pm2 logs webapp --nostream

# ポートクリア
npm run clean-port

# データベースリセット
npm run db:reset

# ローカルDBコンソール
npm run db:console:local

# Git操作
npm run git:status
npm run git:commit "コミットメッセージ"
```

---

### 本番環境デプロイ

#### 事前準備
1. **Cloudflare アカウント作成**
2. **Cloudflare API Token取得**（Deploy タブから設定）
3. **setup_cloudflare_api_key ツール実行**（認証設定）

#### D1データベース作成
```bash
# 本番D1データベース作成
npx wrangler d1 create webapp-production

# 出力された database_id を wrangler.jsonc にコピー
# {
#   "d1_databases": [
#     {
#       "binding": "DB",
#       "database_name": "webapp-production",
#       "database_id": "ここに貼り付け"
#     }
#   ]
# }
```

#### マイグレーション実行
```bash
# 本番DBにマイグレーション適用
npm run db:migrate:prod

# 確認
npx wrangler d1 execute webapp-production --command="SELECT COUNT(*) FROM users;"
```

#### Cloudflare Pages プロジェクト作成
```bash
# プロジェクト作成（main ブランチを本番環境に設定）
npx wrangler pages project create webapp \
  --production-branch main \
  --compatibility-date 2024-01-01
```

#### デプロイ実行
```bash
# ビルド + デプロイ
npm run deploy:prod

# または手動実行
npm run build
npx wrangler pages deploy dist --project-name webapp

# デプロイ成功後、以下のURLが表示される
# Production: https://webapp.pages.dev
# Branch: https://main.webapp.pages.dev
```

#### 環境変数設定（オプション）
```bash
# シークレット設定（例: API Key）
npx wrangler pages secret put API_KEY --project-name webapp

# 確認
npx wrangler pages secret list --project-name webapp
```

#### カスタムドメイン設定（オプション）
```bash
npx wrangler pages domain add example.com --project-name webapp
```

---

### Git管理

#### 初期設定
```bash
# Git初期化
cd /home/user/webapp
git init

# .gitignore作成（既に存在）
# 内容:
# node_modules/
# .wrangler/
# dist/
# .env
# *.log
# *.tar.gz

# 初回コミット
git add .
git commit -m "Initial commit"
```

#### GitHub連携
```bash
# 1. setup_github_environment ツール実行（認証設定）

# 2. リモートリポジトリ追加
git remote add origin https://github.com/ユーザー名/webapp.git

# 3. プッシュ（新規リポジトリの場合）
git push -f origin main

# 4. 以降の通常プッシュ
git add .
git commit -m "コミットメッセージ"
git push origin main
```

---

### バックアップ

#### ProjectBackup ツール使用
```bash
# システムから ProjectBackup ツールを呼び出し
# 引数:
# - project_path: /home/user/webapp
# - backup_name: エアコンCRM_バックアップ_2024-02-20
# - description: マイグレーション0012完了、ロール名変更実装後

# 結果: tar.gz ファイルがBlobストレージにアップロード
# ダウンロードURL提供
```

---

## テストデータ

### ユーザーアカウント
| ID | Username | Password | Role | Organization |
|----|----------|----------|------|--------------|
| 1 | admin | admin123 | 代理店(2) | テスト会社(7) |
| 2 | minnanomigiude | 19950422 | HCジャパン(1) | 株式会社みんなの右腕(1) |
| 3 | hcjapan | hcjapan2024 | HCジャパン(1) | HCジャパン株式会社(6) |
| 4 | teststaff | 123456 | スタッフ(4) | 株式会社みんなの右腕(1) |
| 5 | staff | staff123 | スタッフ(4) | 株式会社みんなの右腕(1) |
| 6 | akagi | akagi2024 | スタッフ(4) | 株式会社みんなの右腕(1) |
| 7 | adminaka | U%8T7yg@UB0% | 代理店(2) | テスト会社(7) |

---

### 組織データ
| ID | Name | Parent ID | Description |
|----|------|-----------|-------------|
| 1 | 株式会社みんなの右腕 | null | 本社 |
| 6 | HCジャパン株式会社 | null | テスト組織 |
| 7 | テスト会社 | null | テスト組織 |

---

### 顧客データ（10件）
| ID | Name | Facility | Contact | Phone | Organization |
|----|------|----------|---------|-------|--------------|
| 1 | 株式会社AAA | ショッピングセンター1号店 | 山田太郎 | 03-1111-1111 | 1 |
| 2 | 株式会社BBB | オフィスビルB棟 | 佐藤花子 | 03-2222-2222 | 6 |
| 3 | 株式会社CCC | 物流センター | 鈴木一郎 | 045-3333-3333 | 1 |
| 4 | 株式会社DDD | データセンター | 田中次郎 | 03-4444-4444 | 6 |
| 5 | 合同会社EEE | 工場施設 | 伊藤三郎 | 048-5555-5555 | 1 |
| 6 | 合同会社FFF | ホテルF館 | 渡辺四郎 | 03-6666-6666 | 6 |
| 7 | 株式会社GGG | 商業施設G | 高橋五郎 | 03-7777-7777 | 1 |
| 8 | 株式会社HHH | 研究所H棟 | 小林六郎 | 044-8888-8888 | 6 |
| 9 | 株式会社III | 店舗I | 加藤七郎 | 03-9999-9999 | 1 |
| 10 | 株式会社JJJ | ビルJ棟 | 吉田八郎 | 03-0000-0000 | 6 |

**組織別分布**:
- 組織ID 1（株式会社みんなの右腕）: 顧客ID 1, 3, 5, 7, 9（5件）
- 組織ID 6（HCジャパン株式会社）: 顧客ID 2, 4, 6, 8, 10（5件）

---

### エアコン機器データ（15件）
| ID | Customer | Location | Manufacturer | Model | Cooling(kW) | Heating(kW) |
|----|----------|----------|--------------|-------|-------------|-------------|
| 1 | 1 | 1階売り場 | ダイキン | FXFP224PA | 22.4 | 25.0 |
| 2 | 1 | 2階売り場 | 三菱電機 | PLZ-ZRMP224EFZ | 22.4 | 25.0 |
| 3 | 1 | 3階売り場 | パナソニック | PA-P224T7GN | 22.4 | 25.0 |
| 4 | 2 | 1階オフィス | 東芝キヤリア | ACRA22487X | 22.4 | 25.0 |
| 5 | 2 | 2階オフィス | ダイキン | SZRM224BF | 22.4 | 25.0 |
| 6 | 3 | 倉庫A | 三菱電機 | PCZ-ZRMP224KLZ | 22.4 | 25.0 |
| 7 | 3 | 倉庫B | パナソニック | PA-P224T7HN | 22.4 | 25.0 |
| 8 | 4 | サーバールーム | 日立ジョンソンコントロールズ | RPI-AP224GHG7 | 22.4 | 25.0 |
| 9 | 5 | 工場1階 | 三菱重工 | FDUZ2245HKP5SA | 22.4 | 25.0 |
| 10 | 5 | 工場2階 | ダイキン | SSRM224BCV | 22.4 | 25.0 |
| 11 | 5 | 工場3階 | 東芝キヤリア | ASRA22487M | 22.4 | 25.0 |
| 12 | 6 | 客室エリア | パナソニック | PA-P224T7KN | 22.4 | 25.0 |
| 13 | 7 | 店舗1階 | ダイキン | SZRM224BCT | 22.4 | 25.0 |
| 14 | 8 | 研究室A | 三菱電機 | PLZ-ZRMP224LFZ | 22.4 | 25.0 |
| 15 | 9 | 店舗1階 | 東芝キヤリア | ACRA22487Y | 22.4 | 25.0 |

**顧客別分布**:
- 顧客1: 3台（機器ID 1-3）
- 顧客2: 2台（機器ID 4-5）
- 顧客3: 2台（機器ID 6-7）
- 顧客4: 1台（機器ID 8）
- 顧客5: 3台（機器ID 9-11）
- 顧客6: 1台（機器ID 12）
- 顧客7: 1台（機器ID 13）
- 顧客8: 1台（機器ID 14）
- 顧客9: 1台（機器ID 15）

---

### 測定データ（10件）
| ID | AC ID | Date | Indoor Intake Before | Indoor Discharge Before | Outdoor Before | Indoor Intake After | Indoor Discharge After | Outdoor After | Measurer |
|----|-------|------|---------------------|------------------------|----------------|--------------------|-----------------------|---------------|----------|
| 1 | 1 | 2024-01-15 | 28.5 | 15.0 | 32.0 | 28.0 | 12.5 | 31.5 | 測定太郎 |
| 2 | 2 | 2024-01-16 | 29.0 | 16.0 | 33.0 | 28.5 | 13.0 | 32.5 | 測定花子 |
| 3 | 3 | 2024-01-17 | 27.5 | 14.5 | 31.0 | 27.0 | 12.0 | 30.5 | 測定一郎 |
| 4 | 4 | 2024-01-18 | 28.0 | 15.5 | 32.5 | 27.5 | 12.8 | 32.0 | 測定次郎 |
| 5 | 5 | 2024-01-19 | 29.5 | 16.5 | 34.0 | 29.0 | 13.5 | 33.5 | 測定三郎 |
| 6 | 6 | 2024-01-15 | 28.0 | 15.0 | 31.5 | 27.5 | 12.5 | 31.0 | 測定太郎 |
| 7 | 7 | 2024-01-16 | 28.5 | 15.5 | 32.0 | 28.0 | 13.0 | 31.5 | 測定花子 |
| 8 | 8 | 2024-01-17 | 27.0 | 14.0 | 30.0 | 26.5 | 11.5 | 29.5 | 測定一郎 |
| 9 | 9 | 2024-01-18 | 29.0 | 16.0 | 33.5 | 28.5 | 13.5 | 33.0 | 測定次郎 |
| 10 | 10 | 2024-01-19 | 28.0 | 15.0 | 32.0 | 27.5 | 12.5 | 31.5 | 測定三郎 |

**測定完了率**: 10/15 = 66.67%

---

## 重要な実装ノート

### 1. セッション管理（localStorage + sessionStorage）
- **localStorage**: タブ間共有、マニュアル・管理画面で使用
- **sessionStorage**: タブ単位、メイン画面で使用
- ログイン時に両方に保存、ログアウト時に両方をクリア

### 2. 他組織データマスク機能
スタッフ・閲覧者ロールは他組織のデータを「非公開」と表示：
```javascript
if (currentUser.mask_other_org_customers && 
    customer.organization_id !== currentUser.organizations[0].id) {
  // マスク表示
  customerName = '非公開';
  facilityName = '非公開';
  address = '非公開';
  contactPerson = '非公開';
}
```

### 3. ルーティング設定（_routes.json）
```json
{
  "version": 1,
  "description": "Route worker to API and root only",
  "include": ["/api/*", "/"],
  "exclude": []
}
```
- `/api/*`: Worker（Hono）が処理
- `/`: Worker（Hono）が処理（メインHTML生成）
- `/admin`, `/manual-system`, `/manual`: 静的HTMLファイル（dist/からCloudflare Pagesが直接配信）

### 4. 代理店ユーザー作成制限
管理画面（admin.js）でロールと組織を制限：
```javascript
// ロール選択制限
if (!adminUser.can_view_all_data) {
  // 代理店: スタッフ(4)と閲覧者(5)のみ
  roleOptions = allRoles.filter(r => r.id === 4 || r.id === 5);
} else {
  // HCジャパン: 全ロール
  roleOptions = allRoles;
}

// 組織自動設定
if (!adminUser.can_view_all_data) {
  // 代理店: 自組織IDを自動設定
  organizationIds = [adminUser.organizations[0].id];
  // 組織選択UIを非表示
  document.getElementById('user-organization-container').style.display = 'none';
}
```

### 5. D1 ローカル開発モード
```bash
# ローカルD1使用（自動でSQLite作成）
npx wrangler pages dev dist --d1=webapp-production --local

# データベース格納場所
.wrangler/state/v3/d1/miniflare-D1DatabaseObject/

# マイグレーション適用
npx wrangler d1 migrations apply webapp-production --local

# データベースリセット（.wranglerディレクトリ削除後、再マイグレーション必須）
rm -rf .wrangler
npm run db:migrate:local
```

### 6. ビルドプロセス（package.json）
```json
{
  "scripts": {
    "build": "vite build",
    "postbuild": "cp public/admin.html public/manual.html public/manual-system.html dist/ && echo '{\"version\":1,\"description\":\"Route worker to API and root only\",\"include\":[\"/api/*\",\"/\"],\"exclude\":[]}' > dist/_routes.json"
  }
}
```
- `vite build`: TypeScriptをコンパイル → `dist/_worker.js`
- `postbuild`: 静的HTMLをdist/にコピー + `_routes.json`生成

---

## まとめ

このシステムは以下の要素で構成されています：

### コアコンポーネント
1. **Hono バックエンド**（src/index.tsx）: 全API処理
2. **D1 データベース**（Cloudflare SQLite）: データ永続化
3. **Vanilla JavaScript フロントエンド**（public/static/）: UI・ビジネスロジック
4. **静的HTML**（public/*.html）: 管理画面・マニュアル
5. **Cloudflare Pages**: エッジデプロイ・CDN配信

### ビジネスロジック
- **組織ベースアクセス制御**: 各代理店は自組織のデータのみ管理
- **4段階ロール**: HCジャパン（全権限）、代理店（自組織管理）、スタッフ（データ入力）、閲覧者（読み取り専用）
- **他組織データマスク**: スタッフ・閲覧者は他組織データを「非公開」表示
- **レトロフィット管理**: 顧客 → 機器 → 測定データ → レポート の一連フロー

### デプロイ環境
- **ローカル開発**: PM2 + Wrangler Pages Dev + ローカルD1
- **本番環境**: Cloudflare Pages + Cloudflare Workers + Cloudflare D1

---

## 補足資料

### 主要ファイルパス
- バックエンド: `/home/user/webapp/src/index.tsx`
- メインJS: `/home/user/webapp/public/static/app.js`
- 管理画面JS: `/home/user/webapp/public/static/admin.js`
- マニュアル: `/home/user/webapp/public/manual-system.html`
- 設定ファイル: `/home/user/webapp/wrangler.jsonc`
- パッケージ: `/home/user/webapp/package.json`
- マイグレーション: `/home/user/webapp/migrations/*.sql`

### 現在のシステムURL
- **開発環境**: https://3000-i5suu9a4hfgmb647rzp77-2b54fc91.sandbox.novita.ai/
- **本番環境**: 未デプロイ（デプロイ手順は本ドキュメント参照）

### 最終更新
- **日付**: 2024-02-20
- **バージョン**: マイグレーション0012完了、ロール名変更実装後
- **コミットハッシュ**: 最新コミット参照（git log --oneline）

---

このドキュメントを他のAIに渡すことで、システム全体の理解と継続開発が可能です。
