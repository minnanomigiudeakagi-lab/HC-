# エアコンレトロフィットCRM 完全コード集 Part5

## 6. メインアプリケーション（src/index.tsx）

### 6.1 概要
- **ファイルサイズ**: 4,572行
- **役割**: Honoフレームワークを使用したバックエンドAPI + HTMLレンダリング
- **主要機能**: 
  - 認証（ログイン・ログアウト）
  - 顧客管理CRUD
  - エアコン機器管理CRUD
  - 測定データ管理CRUD
  - 帳票生成・編集・削除
  - 統計分析
  - 静的ファイル配信

### 6.2 アプリケーション構成
```typescript
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import airConditionersRoute from './routes/air-conditioners'
import measurementsRoute from './routes/measurements'
import type { User, Customer, AirConditioner, Measurement } from './types'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

// CORSミドルウェア
app.use('/api/*', cors())

// 静的ファイル配信（/static/* パス）
app.use('/static/*', serveStatic({ root: './public' }))

// ルートマウント
app.route('/api/air-conditioners', airConditionersRoute)
app.route('/api/measurements', measurementsRoute)
```

### 6.3 APIエンドポイント一覧

#### 認証関連
```typescript
POST   /api/login           // ログイン
POST   /api/logout          // ログアウト
GET    /api/check-auth      // 認証チェック
```

#### 顧客管理
```typescript
GET    /api/customers              // 顧客一覧取得
GET    /api/customers/:id          // 顧客詳細取得
POST   /api/customers              // 顧客登録
PUT    /api/customers/:id          // 顧客更新
DELETE /api/customers/:id          // 顧客削除
GET    /api/customers/:id/statistics  // 顧客統計取得
```

#### エアコン機器管理
```typescript
GET    /api/air-conditioners/all                  // 全エアコン取得
GET    /api/air-conditioners/customer/:customerId // 顧客別エアコン一覧
GET    /api/air-conditioners/:id                  // エアコン詳細取得
POST   /api/air-conditioners                      // エアコン登録
PUT    /api/air-conditioners/:id                  // エアコン更新
DELETE /api/air-conditioners/:id                  // エアコン削除
```

#### 測定データ管理
```typescript
GET    /api/measurements/air-conditioner/:acId   // エアコン別測定データ一覧
GET    /api/measurements/:id                     // 測定データ詳細取得
POST   /api/measurements                         // 測定データ登録
PUT    /api/measurements/:id                     // 測定データ更新
DELETE /api/measurements/:id                     // 測定データ削除
```

#### 帳票管理
```typescript
GET    /api/reports/customer/:customerId  // 顧客別帳票一覧
GET    /api/reports/:id                   // 帳票詳細取得
POST   /api/reports                       // 帳票生成
PUT    /api/reports/:id                   // 帳票更新
DELETE /api/reports/:id                   // 帳票削除
```

#### 統計・ダッシュボード
```typescript
GET    /api/dashboard/statistics          // 全体統計取得
GET    /api/dashboard/manufacturer-stats  // メーカー別統計
GET    /api/dashboard/reduction-stats     // 削減率統計
```

### 6.4 主要実装例

#### 6.4.1 ログイン認証
```typescript
app.post('/api/login', async (c) => {
  try {
    const { username, password } = await c.req.json()
    
    // データベースからユーザー取得
    const user = await c.env.DB.prepare(`
      SELECT id, username, email, role, company_name 
      FROM users 
      WHERE username = ? AND password_hash = ?
    `).bind(username, password).first()
    
    if (!user) {
      return c.json({ 
        success: false, 
        error: 'ユーザー名またはパスワードが正しくありません' 
      }, 401)
    }
    
    return c.json({ 
      success: true, 
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        company_name: user.company_name
      }
    })
  } catch (error: any) {
    console.error('ログインエラー:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'ログインに失敗しました' 
    }, 500)
  }
})
```

#### 6.4.2 顧客一覧取得
```typescript
app.get('/api/customers', async (c) => {
  try {
    const result = await c.env.DB.prepare(`
      SELECT 
        c.*,
        COUNT(DISTINCT a.id) as air_conditioner_count,
        COUNT(DISTINCT m.id) as measurement_count
      FROM customers c
      LEFT JOIN air_conditioners a ON c.id = a.customer_id
      LEFT JOIN measurements m ON a.id = m.air_conditioner_id
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `).all()
    
    return c.json({ 
      success: true, 
      customers: result.results || [] 
    })
  } catch (error: any) {
    console.error('顧客一覧取得エラー:', error)
    return c.json({ 
      success: false, 
      error: error.message || '顧客一覧の取得に失敗しました' 
    }, 500)
  }
})
```

#### 6.4.3 顧客詳細取得
```typescript
app.get('/api/customers/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    const customer = await c.env.DB.prepare(`
      SELECT * FROM customers WHERE id = ?
    `).bind(id).first()
    
    if (!customer) {
      return c.json({ 
        success: false, 
        error: '顧客が見つかりません' 
      }, 404)
    }
    
    // エアコン一覧取得
    const airConditioners = await c.env.DB.prepare(`
      SELECT * FROM air_conditioners WHERE customer_id = ?
    `).bind(id).all()
    
    // 測定データ数取得
    const measurements = await c.env.DB.prepare(`
      SELECT COUNT(*) as count 
      FROM measurements m
      JOIN air_conditioners a ON m.air_conditioner_id = a.id
      WHERE a.customer_id = ?
    `).bind(id).first()
    
    return c.json({ 
      success: true, 
      customer: customer,
      air_conditioners: airConditioners.results || [],
      measurement_count: measurements?.count || 0
    })
  } catch (error: any) {
    console.error('顧客詳細取得エラー:', error)
    return c.json({ 
      success: false, 
      error: error.message || '顧客詳細の取得に失敗しました' 
    }, 500)
  }
})
```

#### 6.4.4 顧客統計取得
```typescript
app.get('/api/customers/:id/statistics', async (c) => {
  const id = c.req.param('id')
  
  try {
    // エアコン統計
    const acStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_count,
        SUM(unit_count) as total_units,
        SUM(annual_power_consumption) as total_consumption
      FROM air_conditioners 
      WHERE customer_id = ?
    `).bind(id).first()
    
    // 測定統計
    const measurementStats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_count,
        AVG(reduction_rate) as avg_reduction_rate,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count
      FROM measurements m
      JOIN air_conditioners a ON m.air_conditioner_id = a.id
      WHERE a.customer_id = ?
    `).bind(id).first()
    
    // CO2削減量計算（仮）
    const totalReduction = (acStats?.total_consumption || 0) * 0.3 // 30%削減想定
    const co2Reduction = totalReduction * 0.617 // CO2排出係数
    
    return c.json({ 
      success: true, 
      statistics: {
        air_conditioner_count: acStats?.total_count || 0,
        total_units: acStats?.total_units || 0,
        total_consumption: acStats?.total_consumption || 0,
        measurement_count: measurementStats?.total_count || 0,
        avg_reduction_rate: measurementStats?.avg_reduction_rate || 0,
        completed_measurements: measurementStats?.completed_count || 0,
        estimated_co2_reduction: co2Reduction
      }
    })
  } catch (error: any) {
    console.error('顧客統計取得エラー:', error)
    return c.json({ 
      success: false, 
      error: error.message || '顧客統計の取得に失敗しました' 
    }, 500)
  }
})
```

#### 6.4.5 ダッシュボード統計
```typescript
app.get('/api/dashboard/statistics', async (c) => {
  try {
    // 顧客数
    const customerCount = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM customers
    `).first()
    
    // エアコン数
    const acCount = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM air_conditioners
    `).first()
    
    // 測定データ数
    const measurementCount = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM measurements
    `).first()
    
    // 総CO2削減量（実測値から計算）
    const co2Stats = await c.env.DB.prepare(`
      SELECT 
        AVG(reduction_rate) as avg_reduction_rate,
        SUM(power_consumption_before - power_consumption_after) as total_reduction
      FROM measurements
      WHERE status = 'completed'
    `).first()
    
    const totalCO2Reduction = (co2Stats?.total_reduction || 0) * 0.617
    
    // 総コスト削減額（年間）
    const costSavings = (co2Stats?.total_reduction || 0) * 30 // 電力単価30円/kWh
    
    return c.json({ 
      success: true, 
      statistics: {
        total_customers: customerCount?.count || 0,
        total_air_conditioners: acCount?.count || 0,
        total_measurements: measurementCount?.count || 0,
        total_co2_reduction: totalCO2Reduction,
        total_cost_savings: costSavings,
        avg_reduction_rate: co2Stats?.avg_reduction_rate || 0
      }
    })
  } catch (error: any) {
    console.error('ダッシュボード統計取得エラー:', error)
    return c.json({ 
      success: false, 
      error: error.message || '統計の取得に失敗しました' 
    }, 500)
  }
})
```

#### 6.4.6 メーカー別統計
```typescript
app.get('/api/dashboard/manufacturer-stats', async (c) => {
  try {
    const result = await c.env.DB.prepare(`
      SELECT 
        a.manufacturer,
        COUNT(DISTINCT a.id) as equipment_count,
        SUM(a.unit_count) as total_units,
        AVG(m.reduction_rate) as avg_reduction_rate,
        COUNT(DISTINCT m.id) as measurement_count
      FROM air_conditioners a
      LEFT JOIN measurements m ON a.id = m.air_conditioner_id AND m.status = 'completed'
      GROUP BY a.manufacturer
      ORDER BY avg_reduction_rate DESC
    `).all()
    
    return c.json({ 
      success: true, 
      stats: result.results || [] 
    })
  } catch (error: any) {
    console.error('メーカー別統計取得エラー:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'メーカー別統計の取得に失敗しました' 
    }, 500)
  }
})
```

### 6.5 HTMLレンダリング

#### 6.5.1 メインHTML（トップページ）
```typescript
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="ja">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>エアコンレトロフィットCRM</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    </head>
    <body class="bg-gray-100">
        <!-- ログイン画面 -->
        <div id="login-section" class="min-h-screen flex items-center justify-center">
            <div class="bg-white p-8 rounded-lg shadow-md w-96">
                <h1 class="text-2xl font-bold text-center mb-6">
                    <i class="fas fa-snowflake mr-2 text-blue-600"></i>
                    エアコンレトロフィットCRM
                </h1>
                <form id="login-form" class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium mb-2">ユーザー名</label>
                        <input type="text" id="username" value="admin" required 
                               class="w-full px-4 py-2 border rounded-lg">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-2">パスワード</label>
                        <input type="password" id="password" value="admin123" required 
                               class="w-full px-4 py-2 border rounded-lg">
                    </div>
                    <button type="submit" 
                            class="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-sign-in-alt mr-2"></i>ログイン
                    </button>
                </form>
            </div>
        </div>

        <!-- ダッシュボード（ログイン後） -->
        <div id="dashboard-section" class="hidden">
            <!-- ナビゲーションバー -->
            <nav class="bg-blue-600 text-white p-4">
                <div class="container mx-auto flex justify-between items-center">
                    <h1 class="text-xl font-bold">
                        <i class="fas fa-snowflake mr-2"></i>
                        エアコンレトロフィットCRM
                    </h1>
                    <div class="flex space-x-4">
                        <button onclick="showDashboard()" class="hover:bg-blue-700 px-4 py-2 rounded">
                            <i class="fas fa-home mr-2"></i>ダッシュボード
                        </button>
                        <button onclick="showCustomers()" class="hover:bg-blue-700 px-4 py-2 rounded">
                            <i class="fas fa-users mr-2"></i>顧客管理
                        </button>
                        <button onclick="showAllAirConditioners()" class="hover:bg-blue-700 px-4 py-2 rounded">
                            <i class="fas fa-wind mr-2"></i>エアコン機器一覧
                        </button>
                        <button onclick="showStatistics()" class="hover:bg-blue-700 px-4 py-2 rounded">
                            <i class="fas fa-chart-bar mr-2"></i>統計分析
                        </button>
                        <button onclick="logout()" class="hover:bg-blue-700 px-4 py-2 rounded">
                            <i class="fas fa-sign-out-alt mr-2"></i>ログアウト
                        </button>
                    </div>
                </div>
            </nav>
            
            <!-- コンテンツエリア -->
            <div class="container mx-auto p-6">
                <!-- ダッシュボードKPI -->
                <div id="dashboard-content" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div class="bg-white p-6 rounded-lg shadow">
                            <div class="flex items-center justify-between">
                                <div>
                                    <p class="text-gray-500 text-sm">総顧客数</p>
                                    <p class="text-3xl font-bold text-blue-600" id="total-customers">0</p>
                                </div>
                                <i class="fas fa-users text-4xl text-blue-200"></i>
                            </div>
                        </div>
                        
                        <div class="bg-white p-6 rounded-lg shadow">
                            <div class="flex items-center justify-between">
                                <div>
                                    <p class="text-gray-500 text-sm">総エアコン数</p>
                                    <p class="text-3xl font-bold text-green-600" id="total-air-conditioners">0</p>
                                </div>
                                <i class="fas fa-wind text-4xl text-green-200"></i>
                            </div>
                        </div>
                        
                        <!-- 他のKPIカード... -->
                    </div>
                </div>
                
                <!-- 顧客一覧セクション -->
                <div id="customers-list" class="hidden">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-2xl font-bold">
                            <i class="fas fa-users mr-2"></i>顧客管理
                        </h2>
                        <button onclick="showCustomerForm()" 
                                class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-plus mr-2"></i>新規顧客登録
                        </button>
                    </div>
                    
                    <!-- 検索・フィルターバー -->
                    <div class="bg-white p-4 rounded-lg shadow mb-4">
                        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div class="col-span-2">
                                <input type="text" id="customer-search" 
                                       placeholder="顧客名、施設名、電力会社で検索..." 
                                       oninput="filterCustomers()"
                                       class="w-full px-4 py-2 border rounded-lg">
                            </div>
                            <div>
                                <select id="customer-power-company-filter" 
                                        onchange="filterCustomers()"
                                        class="w-full px-4 py-2 border rounded-lg">
                                    <option value="">電力会社（すべて）</option>
                                </select>
                            </div>
                            <div>
                                <button onclick="clearCustomerFilters()" 
                                        class="w-full bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300">
                                    <i class="fas fa-times mr-2"></i>フィルタークリア
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 顧客テーブル -->
                    <div class="bg-white rounded-lg shadow overflow-hidden">
                        <table class="min-w-full">
                            <thead class="bg-gray-100">
                                <tr>
                                    <th class="px-6 py-3 text-left">顧客名</th>
                                    <th class="px-6 py-3 text-left">施設名</th>
                                    <th class="px-6 py-3 text-left">電力会社</th>
                                    <th class="px-6 py-3 text-left">登録日</th>
                                    <th class="px-6 py-3 text-left">操作</th>
                                </tr>
                            </thead>
                            <tbody id="customers-table-body">
                                <!-- JavaScriptで動的生成 -->
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <!-- 他のセクション... -->
            </div>
        </div>
        
        <!-- JavaScriptファイル読み込み -->
        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <script src="/static/app.js"></script>
    </body>
    </html>
  `)
})
```

### 6.6 エクスポート
```typescript
export default app
```

---

**Part5完了**
- メインアプリケーション概要（4,572行）
- 全APIエンドポイント一覧（30以上）
- 主要実装例（認証、CRUD、統計）
- HTMLレンダリング構造

---

## 7. 完全コード集まとめ

### 作成したドキュメント
1. **Part1**: 設定とデータベース（package.json, wrangler.jsonc, vite.config.ts, tsconfig.json, DB migrations）
2. **Part2**: 型定義とルート（types.ts, air-conditioners.ts, measurements.ts）
3. **Part3**: 計算とヘルパー（calculations.ts, report-edit-helpers.ts）
4. **Part4**: フロントエンド（app.js - 2,650行）
5. **Part5**: メインアプリケーション（index.tsx - 4,572行）

### 総コード量
- **TypeScript**: 約7,000行
- **JavaScript**: 約2,650行
- **設定ファイル**: 約200行
- **合計**: 約10,000行

### 主要技術スタック
- **フロントエンド**: Vanilla JavaScript, Axios, Chart.js, Tailwind CSS
- **バックエンド**: Hono (TypeScript), Cloudflare Workers
- **データベース**: Cloudflare D1 (SQLite)
- **デプロイ**: Cloudflare Pages

### 主要機能
✅ 顧客管理（CRUD + 検索・フィルタリング）
✅ エアコン機器管理（CRUD + 検索・フィルタリング）
✅ 測定データ管理（CRUD）
✅ 帳票生成・編集（5種類）
✅ 統計分析・ダッシュボード
✅ 認証・セッション管理

このシステムは現在サンドボックス環境で稼働中で、Cloudflare Pagesへのデプロイ準備が完了しています。
