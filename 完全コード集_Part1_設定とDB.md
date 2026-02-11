# エアコンレトロフィットCRMシステム - 完全コード集

## 📋 目次

1. プロジェクト設定ファイル
2. TypeScript型定義
3. データベース初期化
4. メインアプリケーション（index.tsx）
5. フロントエンドJavaScript（app.js）
6. ルーティング（API）
7. 計算ロジック
8. レンダリング関数
9. データベーススキーマ

---

## 1. プロジェクト設定ファイル

### package.json

```json
{
  "name": "webapp",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "dev:sandbox": "wrangler pages dev dist --d1=webapp-production --local --ip 0.0.0.0 --port 3000",
    "build": "vite build",
    "preview": "wrangler pages dev",
    "deploy": "npm run build && wrangler pages deploy",
    "deploy:prod": "npm run build && wrangler pages deploy dist --project-name webapp",
    "cf-typegen": "wrangler types --env-interface CloudflareBindings",
    "db:migrate:local": "wrangler d1 migrations apply webapp-production --local",
    "db:migrate:prod": "wrangler d1 migrations apply webapp-production",
    "db:console:local": "wrangler d1 execute webapp-production --local",
    "db:console:prod": "wrangler d1 execute webapp-production",
    "clean-port": "fuser -k 3000/tcp 2>/dev/null || true",
    "test": "curl http://localhost:3000"
  },
  "dependencies": {
    "hono": "^4.11.5"
  },
  "devDependencies": {
    "@hono/vite-build": "^1.2.0",
    "@hono/vite-dev-server": "^0.18.2",
    "vite": "^6.3.5",
    "wrangler": "^4.4.0"
  }
}
```

### wrangler.jsonc

```jsonc
{
  "name": "webapp",
  "compatibility_date": "2026-01-24",
  "pages_build_output_dir": "./dist",
  "compatibility_flags": [
    "nodejs_compat"
  ],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "webapp-production",
      "database_id": "local-db"
    }
  ]
}
```

### vite.config.ts

```typescript
import build from '@hono/vite-build/cloudflare-pages'
import devServer from '@hono/vite-dev-server'
import adapter from '@hono/vite-dev-server/cloudflare'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    build(),
    devServer({
      adapter,
      entry: 'src/index.tsx'
    })
  ]
})
```

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "lib": ["ESNext"],
    "moduleResolution": "bundler",
    "types": ["@cloudflare/workers-types"],
    "jsx": "react-jsx",
    "jsxImportSource": "hono/jsx"
  }
}
```

### ecosystem.config.cjs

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

---

## 2. TypeScript型定義（src/types.ts）

```typescript
// TypeScript型定義

export interface User {
  id: number;
  username: string;
  password_hash: string;
  email?: string;
  role: 'admin' | 'member';
  company_name?: string;
  created_at: string;
}

export interface Customer {
  id: number;
  name: string;
  facility_name?: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  power_company?: string;
  power_contract_type?: string;
  monthly_basic_charge?: number;
  power_unit_price?: number;
  demand_charge?: number;
  contract_power?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface AirConditioner {
  id: number;
  customer_id: number;
  location?: string;
  ac_location?: string;
  manufacturer: string;
  model: string;
  rated_power_cooling?: number;
  rated_power_heating?: number;
  unit_count: number;
  compressor_percentage?: number;
  refrigerant_type?: string;
  standard_refrigerant_amount?: number;
  additional_refrigerant_amount?: number;
  cooling_hours_per_day?: number;
  cooling_days_per_month?: number;
  cooling_months_per_year?: number;
  heating_hours_per_day?: number;
  heating_days_per_month?: number;
  heating_months_per_year?: number;
  total_annual_hours?: number;
  compressor_wear_rate?: number;
  intake_sensor_location?: string;
  installation_year?: number;
  annual_power_consumption?: number;
  created_at: string;
  updated_at: string;
}

export interface PowerUsage {
  id: number;
  customer_id: number;
  year_month: string;
  total_usage?: number;
  ac_usage?: number;
  other_usage?: number;
  total_cost?: number;
  notes?: string;
  created_at: string;
}

export interface Measurement {
  id: number;
  air_conditioner_id: number;
  measurement_number: number;
  status: 'in_progress' | 'completed';
  manufacturer?: string;
  outdoor_unit_model?: string;
  refrigerant_type?: string;
  refrigerant_recovery_amount?: number;
  
  // 測定データ（改修前・改修後）
  indoor_intake_temp_before?: number;
  indoor_discharge_temp_before?: number;
  outdoor_freq_1_before?: number;
  outdoor_amp_1_before?: number;
  // ... (最大10台分のデータ)
  
  indoor_intake_temp_after?: number;
  indoor_discharge_temp_after?: number;
  outdoor_freq_1_after?: number;
  outdoor_amp_1_after?: number;
  // ... (最大10台分のデータ)
  
  discharge_refrigerant_temp_before?: number;
  intake_refrigerant_temp_before?: number;
  liquid_pipe_temp_before?: number;
  gas_pipe_temp_before?: number;
  operation_pressure_before?: number;
  
  discharge_refrigerant_temp_after?: number;
  intake_refrigerant_temp_after?: number;
  liquid_pipe_temp_after?: number;
  gas_pipe_temp_after?: number;
  operation_pressure_after?: number;
  
  switch_system?: string;
  equipment_type?: string;
  notes?: string;
  
  measured_at: string;
  created_at: string;
  updated_at: string;
}

export interface Quote {
  id: number;
  customer_id: number;
  title: string;
  total_cost: number;
  total_annual_savings: number;
  total_co2_reduction: number;
  payback_period: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected';
  current_annual_power_usage?: number;
  current_annual_power_cost?: number;
  ac_power_usage_ratio?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface QuoteItem {
  id: number;
  quote_id: number;
  air_conditioner_id?: number;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  annual_savings: number;
  co2_reduction: number;
  notes?: string;
}

export interface Project {
  id: number;
  customer_id: number;
  quote_id?: number;
  name: string;
  status: 'planning' | 'in_progress' | 'completed' | 'cancelled';
  start_date?: string;
  completion_date?: string;
  actual_savings?: number;
  actual_co2_reduction?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Statistics {
  total_customers: number;
  total_air_conditioners: number;
  total_measurements: number;
  total_co2_reduction: number;
  total_cost_savings: number;
  manufacturer_stats: ManufacturerStats[];
}

export interface ManufacturerStats {
  manufacturer: string;
  count: number;
  avg_reduction_rate: number;
  total_units: number;
}
```

---

## 3. データベース初期化（migrations/0001_initial_schema.sql）

```sql
-- ユーザーテーブル
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  email TEXT,
  role TEXT DEFAULT 'member',
  company_name TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 顧客テーブル
CREATE TABLE IF NOT EXISTS customers (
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
  contract_power REAL DEFAULT NULL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- エアコン機器テーブル
CREATE TABLE IF NOT EXISTS air_conditioners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  location TEXT,
  ac_location TEXT,
  manufacturer TEXT NOT NULL,
  model TEXT NOT NULL,
  rated_power_cooling REAL,
  rated_power_heating REAL,
  unit_count REAL DEFAULT 1,
  compressor_percentage REAL,
  refrigerant_type TEXT,
  standard_refrigerant_amount REAL,
  additional_refrigerant_amount REAL DEFAULT 0,
  cooling_hours_per_day REAL,
  cooling_days_per_month REAL,
  cooling_months_per_year REAL,
  heating_hours_per_day REAL,
  heating_days_per_month REAL,
  heating_months_per_year REAL,
  total_annual_hours REAL,
  compressor_wear_rate REAL,
  intake_sensor_location TEXT,
  installation_year INTEGER,
  annual_power_consumption REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- 測定データテーブル
CREATE TABLE IF NOT EXISTS measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  air_conditioner_id INTEGER NOT NULL,
  measurement_number INTEGER NOT NULL DEFAULT 1,
  status TEXT DEFAULT 'in_progress',
  manufacturer TEXT,
  outdoor_unit_model TEXT,
  refrigerant_type TEXT,
  refrigerant_recovery_amount REAL,
  
  -- 改修前データ
  indoor_intake_temp_before REAL,
  indoor_discharge_temp_before REAL,
  outdoor_temp_before REAL,
  outdoor_freq_1_before REAL,
  outdoor_amp_1_before REAL,
  outdoor_freq_2_before REAL,
  outdoor_amp_2_before REAL,
  outdoor_freq_3_before REAL,
  outdoor_amp_3_before REAL,
  outdoor_freq_4_before REAL,
  outdoor_amp_4_before REAL,
  outdoor_freq_5_before REAL,
  outdoor_amp_5_before REAL,
  outdoor_freq_6_before REAL,
  outdoor_amp_6_before REAL,
  outdoor_freq_7_before REAL,
  outdoor_amp_7_before REAL,
  outdoor_freq_8_before REAL,
  outdoor_amp_8_before REAL,
  outdoor_freq_9_before REAL,
  outdoor_amp_9_before REAL,
  outdoor_freq_10_before REAL,
  outdoor_amp_10_before REAL,
  discharge_refrigerant_temp_before REAL,
  intake_refrigerant_temp_before REAL,
  liquid_pipe_temp_before REAL,
  gas_pipe_temp_before REAL,
  operation_pressure_before REAL,
  operation_pressure_low_before REAL,
  avg_outdoor_freq_before REAL,
  avg_outdoor_amp_before REAL,
  
  -- 改修後データ
  indoor_intake_temp_after REAL,
  indoor_discharge_temp_after REAL,
  outdoor_temp_after REAL,
  outdoor_freq_1_after REAL,
  outdoor_amp_1_after REAL,
  outdoor_freq_2_after REAL,
  outdoor_amp_2_after REAL,
  outdoor_freq_3_after REAL,
  outdoor_amp_3_after REAL,
  outdoor_freq_4_after REAL,
  outdoor_amp_4_after REAL,
  outdoor_freq_5_after REAL,
  outdoor_amp_5_after REAL,
  outdoor_freq_6_after REAL,
  outdoor_amp_6_after REAL,
  outdoor_freq_7_after REAL,
  outdoor_amp_7_after REAL,
  outdoor_freq_8_after REAL,
  outdoor_amp_8_after REAL,
  outdoor_freq_9_after REAL,
  outdoor_amp_9_after REAL,
  outdoor_freq_10_after REAL,
  outdoor_amp_10_after REAL,
  discharge_refrigerant_temp_after REAL,
  intake_refrigerant_temp_after REAL,
  liquid_pipe_temp_after REAL,
  gas_pipe_temp_after REAL,
  operation_pressure_after REAL,
  operation_pressure_low_after REAL,
  avg_outdoor_freq_after REAL,
  avg_outdoor_amp_after REAL,
  
  correction_pressure_high REAL,
  correction_pressure_low REAL,
  switch_system TEXT,
  equipment_type TEXT,
  notes TEXT,
  measurement_date TEXT,
  natural_refrigerant_type TEXT,
  natural_refrigerant_amount REAL,
  filling_rate REAL,
  measurer_name TEXT,
  
  measured_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE CASCADE
);

-- 電力使用実績テーブル
CREATE TABLE IF NOT EXISTS power_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  year_month TEXT NOT NULL,
  total_usage REAL,
  ac_usage REAL,
  other_usage REAL,
  total_cost REAL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- 見積テーブル
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  total_cost REAL DEFAULT 0,
  total_annual_savings REAL DEFAULT 0,
  total_co2_reduction REAL DEFAULT 0,
  payback_period REAL DEFAULT 0,
  status TEXT DEFAULT 'draft',
  current_annual_power_usage REAL,
  current_annual_power_cost REAL,
  ac_power_usage_ratio REAL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- 見積明細テーブル
CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL,
  air_conditioner_id INTEGER,
  item_name TEXT NOT NULL,
  quantity REAL DEFAULT 1,
  unit_price REAL DEFAULT 0,
  total_price REAL DEFAULT 0,
  annual_savings REAL DEFAULT 0,
  co2_reduction REAL DEFAULT 0,
  notes TEXT,
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE,
  FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE SET NULL
);

-- プロジェクトテーブル
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  quote_id INTEGER,
  name TEXT NOT NULL,
  status TEXT DEFAULT 'planning',
  start_date DATE,
  completion_date DATE,
  actual_savings REAL,
  actual_co2_reduction REAL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE SET NULL
);

-- 帳票テーブル
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  air_conditioner_id INTEGER,
  report_type TEXT NOT NULL,
  report_name TEXT NOT NULL,
  report_data TEXT,
  created_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE CASCADE
);

-- デフォルトユーザー挿入
INSERT OR IGNORE INTO users (id, username, password_hash, email, role, company_name) 
VALUES (1, 'admin', '$2a$10$YourHashedPasswordHere', 'admin@example.com', 'admin', 'システム管理');
```

---

## 4. README.md

```markdown
# エアコンレトロフィットCRMシステム

## 概要

エアコンのノンフロン化（R410A → R32等）による省エネ・CO2削減提案を管理するCRMシステムです。

## 主要機能

1. **顧客管理**
   - 顧客情報・施設情報の管理
   - 電力契約情報の管理
   - 検索・フィルター機能

2. **エアコン機器管理**
   - 機器スペックの管理
   - 設置場所・メーカー・型番
   - 運転時間・消費電力の管理
   - 検索・フィルター機能

3. **測定データ管理**
   - 改修前後の測定データ
   - 温度・圧力・周波数・電流データ
   - 屋外機データ（最大10台分）
   - 自動平均値計算

4. **帳票作成機能**
   - 現状分析試算
   - 空調仕様試算
   - 見積書（縦型）
   - 提案原案
   - お客様ご提案

5. **統計・分析**
   - ダッシュボード
   - メーカー別導入数グラフ
   - 削減率ランキング

## 技術スタック

- **フレームワーク**: Hono (v4)
- **ランタイム**: Cloudflare Workers
- **データベース**: Cloudflare D1 (SQLite)
- **ビルドツール**: Vite
- **フロントエンド**: Vanilla JavaScript + Tailwind CSS
- **デプロイ**: Cloudflare Pages

## セットアップ

### 1. 依存関係のインストール

\`\`\`bash
npm install
\`\`\`

### 2. データベースマイグレーション

\`\`\`bash
# ローカル環境
npm run db:migrate:local

# 本番環境
npm run db:migrate:prod
\`\`\`

### 3. 開発サーバー起動

\`\`\`bash
# ビルド
npm run build

# サンドボックス環境で起動（PM2使用）
pm2 start ecosystem.config.cjs
\`\`\`

## デプロイ

### Cloudflare Pagesへのデプロイ

\`\`\`bash
# ビルドとデプロイ
npm run deploy:prod
\`\`\`

## スクリプト

- \`npm run dev\`: Vite開発サーバー
- \`npm run dev:sandbox\`: Wrangler開発サーバー（D1ローカル）
- \`npm run build\`: プロダクションビルド
- \`npm run deploy:prod\`: 本番環境へデプロイ
- \`npm run db:migrate:local\`: ローカルDBマイグレーション
- \`npm run db:migrate:prod\`: 本番DBマイグレーション

## プロジェクト構成

\`\`\`
webapp/
├── src/
│   ├── index.tsx              # メインアプリケーション
│   ├── types.ts               # TypeScript型定義
│   ├── calculations.ts        # 計算ロジック
│   ├── renderer.tsx           # 帳票レンダリング
│   ├── db-init.ts            # DB初期化
│   └── routes/
│       ├── air-conditioners.ts
│       └── measurements.ts
├── public/
│   └── static/
│       ├── app.js            # フロントエンドJS
│       └── styles.css        # カスタムCSS
├── migrations/
│   └── 0001_initial_schema.sql
├── package.json
├── wrangler.jsonc            # Cloudflare設定
├── vite.config.ts            # Viteビルド設定
└── ecosystem.config.cjs      # PM2設定
\`\`\`

## データモデル

- **customers**: 顧客マスター
- **air_conditioners**: エアコン機器マスター
- **measurements**: 測定データ
- **reports**: 帳票データ
- **users**: ユーザー管理
- **power_usage**: 電力使用実績
- **projects**: 案件管理

## ライセンス

Proprietary - クライアントプロジェクト用
```

---

## 📦 ファイル配置

このメモファイルには以下が含まれています：

1. ✅ プロジェクト設定（package.json, wrangler.jsonc, vite.config.ts）
2. ✅ TypeScript型定義（src/types.ts）
3. ✅ データベーススキーマ（migrations/0001_initial_schema.sql）
4. ✅ README

## 🚀 残りのコード

メインアプリケーション（src/index.tsx）とフロントエンド（public/static/app.js）は
非常に大きいため（4500行以上）、別ファイルとして出力します。

次のファイルが必要ですか？

- src/index.tsx（4500行）
- public/static/app.js（2400行）
- src/calculations.ts
- src/renderer.tsx
- その他
