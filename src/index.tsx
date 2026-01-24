import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from 'hono/cloudflare-workers';
import type { Bindings, Customer, AirConditioner, Measurement, Quote, Project } from './types';
import * as calc from './calculations';

const app = new Hono<{ Bindings: Bindings }>();

// CORS設定
app.use('/api/*', cors());

// 静的ファイル配信
app.use('/static/*', serveStatic({ root: './public' }));

// ============================================
// 認証関連API
// ============================================

// ログイン
app.post('/api/auth/login', async (c) => {
  try {
    const { username, password } = await c.req.json();
    
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE username = ?'
    ).bind(username).first();

    if (!user) {
      return c.json({ error: 'ユーザーが見つかりません' }, 401);
    }

    // 実際の本番環境では bcrypt で比較
    // 簡易実装として直接比較（本番では要修正）
    if (password !== 'admin123') {
      return c.json({ error: 'パスワードが正しくありません' }, 401);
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
    });
  } catch (error) {
    return c.json({ error: '認証エラー' }, 500);
  }
});

// ============================================
// 顧客管理API
// ============================================

// 顧客一覧取得
app.get('/api/customers', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM customers ORDER BY created_at DESC'
    ).all();
    
    return c.json({ customers: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 顧客詳細取得
app.get('/api/customers/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    const customer = await c.env.DB.prepare(
      'SELECT * FROM customers WHERE id = ?'
    ).bind(id).first();
    
    if (!customer) {
      return c.json({ error: '顧客が見つかりません' }, 404);
    }

    // 関連するエアコン情報も取得
    const { results: airConditioners } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ?'
    ).bind(id).all();

    return c.json({ customer, airConditioners });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 顧客作成
app.post('/api/customers', async (c) => {
  try {
    const data = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO customers (
        name, facility_name, contact_person, phone, email, address,
        power_company, power_contract_type, monthly_basic_charge,
        power_unit_price, demand_charge, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.name || data.customer_name,
      data.facility_name || null,
      data.contact_person || null,
      data.phone || data.contact_phone || null,
      data.email || data.contact_email || null,
      data.address || null,
      data.power_company || null,
      data.power_contract_type || data.contract_type || null,
      data.monthly_basic_charge || data.basic_rate || 0,
      data.power_unit_price || data.power_rate || 30,
      data.demand_charge || 0,
      data.notes || null
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('顧客作成エラー:', error);
    return c.json({ error: '顧客作成エラー', details: error.message }, 500);
  }
});

// 顧客更新
app.put('/api/customers/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE customers SET
        name = ?, facility_name = ?, contact_person = ?,
        phone = ?, email = ?, address = ?,
        power_company = ?, power_contract_type = ?,
        monthly_basic_charge = ?, power_unit_price = ?,
        demand_charge = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.name || data.customer_name,
      data.facility_name || null,
      data.contact_person || null,
      data.phone || data.contact_phone || null,
      data.email || data.contact_email || null,
      data.address || null,
      data.power_company || null,
      data.power_contract_type || data.contract_type || null,
      data.monthly_basic_charge || data.basic_rate || 0,
      data.power_unit_price || data.power_rate || 30,
      data.demand_charge || 0,
      data.notes || null,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: '顧客更新エラー' }, 500);
  }
});

// 顧客削除
app.delete('/api/customers/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare('DELETE FROM customers WHERE id = ?').bind(id).run();
    
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: '顧客削除エラー' }, 500);
  }
});

// ============================================
// エアコン機器管理API
// ============================================

// エアコン一覧取得（顧客別）
app.get('/api/customers/:customerId/air-conditioners', async (c) => {
  try {
    const customerId = c.req.param('customerId');
    
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ? ORDER BY created_at DESC'
    ).bind(customerId).all();
    
    return c.json({ airConditioners: results });
  } catch (error) {
    console.error('エアコン一覧取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// エアコン作成
app.post('/api/air-conditioners', async (c) => {
  try {
    const data = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO air_conditioners (
        customer_id, location, ac_location, manufacturer, model,
        rated_power_cooling, rated_power_heating, unit_count, compressor_percentage,
        refrigerant_type, standard_refrigerant_amount, additional_refrigerant_amount,
        cooling_hours_per_day, cooling_days_per_month, cooling_months_per_year,
        heating_hours_per_day, heating_days_per_month, heating_months_per_year,
        total_annual_hours, compressor_wear_rate, intake_sensor_location,
        installation_year, annual_power_consumption
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.customer_id,
      data.location || data.outdoor_location || null,
      data.ac_location || data.air_condition_location || null,
      data.manufacturer,
      data.model || data.outdoor_model,
      data.rated_power_cooling || data.cooling_power || null,
      data.rated_power_heating || data.heating_power || null,
      data.unit_count || 1,
      data.compressor_percentage || data.compressor_rate || null,
      data.refrigerant_type || null,
      data.standard_refrigerant_amount || data.refrigerant_amount || null,
      data.additional_refrigerant_amount || data.additional_refrigerant || 0,
      data.cooling_hours_per_day || 16,
      data.cooling_days_per_month || 26,
      data.cooling_months_per_year || 5,
      data.heating_hours_per_day || 16,
      data.heating_days_per_month || 26,
      data.heating_months_per_year || 4,
      data.total_annual_hours || null,
      data.compressor_wear_rate || null,
      data.intake_sensor_location || null,
      data.installation_year || null,
      data.annual_power_consumption || null
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('エアコン作成エラー:', error);
    return c.json({ error: 'エアコン作成エラー', details: error.message }, 500);
  }
});

// エアコン更新
app.put('/api/air-conditioners/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE air_conditioners SET
        location = ?, ac_location = ?, manufacturer = ?, model = ?,
        rated_power_cooling = ?, rated_power_heating = ?, unit_count = ?,
        compressor_percentage = ?, refrigerant_type = ?,
        standard_refrigerant_amount = ?, additional_refrigerant_amount = ?,
        cooling_hours_per_day = ?, cooling_days_per_month = ?,
        cooling_months_per_year = ?, heating_hours_per_day = ?,
        heating_days_per_month = ?, heating_months_per_year = ?,
        total_annual_hours = ?, compressor_wear_rate = ?,
        intake_sensor_location = ?, installation_year = ?,
        annual_power_consumption = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.location || data.outdoor_location || null,
      data.ac_location || data.air_condition_location || null,
      data.manufacturer,
      data.model || data.outdoor_model,
      data.rated_power_cooling || data.cooling_power || null,
      data.rated_power_heating || data.heating_power || null,
      data.unit_count || 1,
      data.compressor_percentage || data.compressor_rate || null,
      data.refrigerant_type || null,
      data.standard_refrigerant_amount || data.refrigerant_amount || null,
      data.additional_refrigerant_amount || data.additional_refrigerant || 0,
      data.cooling_hours_per_day || 16,
      data.cooling_days_per_month || 26,
      data.cooling_months_per_year || 5,
      data.heating_hours_per_day || 16,
      data.heating_days_per_month || 26,
      data.heating_months_per_year || 4,
      data.total_annual_hours || null,
      data.compressor_wear_rate || null,
      data.intake_sensor_location || null,
      data.installation_year || null,
      data.annual_power_consumption || null,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('エアコン更新エラー:', error);
    return c.json({ error: 'エアコン更新エラー', details: error.message }, 500);
  }
});

// エアコン削除
app.delete('/api/air-conditioners/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare('DELETE FROM air_conditioners WHERE id = ?').bind(id).run();
    
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: 'エアコン削除エラー' }, 500);
  }
});

// ============================================
// 測定データ管理API
// ============================================

// 測定データ一覧取得
app.get('/api/measurements', async (c) => {
  try {
    const customerId = c.req.query('customer_id');
    let query = `
      SELECT m.*, ac.air_condition_location, ac.manufacturer, ac.outdoor_model,
             c.customer_name, c.facility_name
      FROM measurements m
      JOIN air_conditioners ac ON m.air_conditioner_id = ac.id
      JOIN customers c ON ac.customer_id = c.id
    `;
    
    const params: any[] = [];
    if (customerId) {
      query += ' WHERE ac.customer_id = ?';
      params.push(customerId);
    }
    
    query += ' ORDER BY m.measurement_date DESC';
    
    const { results } = await c.env.DB.prepare(query).bind(...params).all();
    
    return c.json({ measurements: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 測定データ作成
app.post('/api/measurements', async (c) => {
  try {
    const data = await c.req.json();
    
    // 削減率を自動計算
    let reductionRate = data.power_reduction_rate;
    if (data.before_power_consumption && data.after_power_consumption) {
      reductionRate = ((data.before_power_consumption - data.after_power_consumption) / 
                       data.before_power_consumption) * 100;
    }
    
    const result = await c.env.DB.prepare(`
      INSERT INTO measurements (
        air_conditioner_id, measurement_date, measured_by,
        before_power_consumption, after_power_consumption, power_reduction_rate,
        before_temperature, after_temperature, before_pressure, after_pressure,
        work_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.air_conditioner_id,
      data.measurement_date,
      data.measured_by || 1,
      data.before_power_consumption || null,
      data.after_power_consumption || null,
      reductionRate || null,
      data.before_temperature || null,
      data.after_temperature || null,
      data.before_pressure || null,
      data.after_pressure || null,
      data.work_status || 'scheduled',
      data.notes || null
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    return c.json({ error: '測定データ作成エラー' }, 500);
  }
});

// 測定データ更新
app.put('/api/measurements/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    // 削減率を自動計算
    let reductionRate = data.power_reduction_rate;
    if (data.before_power_consumption && data.after_power_consumption) {
      reductionRate = ((data.before_power_consumption - data.after_power_consumption) / 
                       data.before_power_consumption) * 100;
    }
    
    await c.env.DB.prepare(`
      UPDATE measurements SET
        measurement_date = ?, before_power_consumption = ?,
        after_power_consumption = ?, power_reduction_rate = ?,
        before_temperature = ?, after_temperature = ?,
        before_pressure = ?, after_pressure = ?,
        work_status = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.measurement_date,
      data.before_power_consumption || null,
      data.after_power_consumption || null,
      reductionRate || null,
      data.before_temperature || null,
      data.after_temperature || null,
      data.before_pressure || null,
      data.after_pressure || null,
      data.work_status,
      data.notes || null,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: '測定データ更新エラー' }, 500);
  }
});

// ============================================
// 見積もり管理API
// ============================================

// 見積もり一覧取得
app.get('/api/quotes', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT q.*, c.customer_name, c.facility_name
      FROM quotes q
      JOIN customers c ON q.customer_id = c.id
      ORDER BY q.quote_date DESC
    `).all();
    
    return c.json({ quotes: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 見積もり作成（自動計算機能付き）
app.post('/api/quotes', async (c) => {
  try {
    const data = await c.req.json();
    
    // 顧客のエアコン情報を取得
    const { results: airConditioners } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ?'
    ).bind(data.customer_id).all();

    // 顧客の電力料金情報を取得
    const customer = await c.env.DB.prepare(
      'SELECT * FROM customers WHERE id = ?'
    ).bind(data.customer_id).first() as Customer;

    const acList = airConditioners as AirConditioner[];
    
    // 自動計算
    const totalPowerConsumption = calc.calculateTotalPowerConsumption(acList);
    const totalCoolingPower = calc.calculateTotalCoolingPower(acList);
    const powerReduction = calc.calculatePowerReduction(totalPowerConsumption, 0.3);
    const co2Reduction = calc.calculateCO2Reduction(powerReduction);
    const demandReduction = calc.calculateDemandReduction(totalCoolingPower, 0.3);
    
    const year1Savings = calc.calculateYear1Savings(
      powerReduction,
      customer?.power_rate || 30,
      demandReduction,
      customer?.basic_rate || 1200
    );
    
    const year2PlusSavings = calc.calculateYear2PlusSavings(
      powerReduction,
      customer?.power_rate || 30,
      demandReduction,
      customer?.basic_rate || 1200
    );
    
    const paybackPeriod = calc.calculatePaybackPeriod(
      data.total_construction_cost,
      year2PlusSavings
    );
    
    const result = await c.env.DB.prepare(`
      INSERT INTO quotes (
        customer_id, quote_number, quote_date, total_construction_cost,
        total_refrigerant_cost, total_labor_cost, expected_annual_savings_year1,
        expected_annual_savings_year2plus, expected_power_reduction,
        expected_co2_reduction, payback_period, status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.customer_id,
      data.quote_number,
      data.quote_date,
      data.total_construction_cost,
      data.total_refrigerant_cost || null,
      data.total_labor_cost || null,
      year1Savings,
      year2PlusSavings,
      powerReduction,
      co2Reduction,
      paybackPeriod,
      data.status || 'draft',
      data.notes || null,
      data.created_by || 1
    ).run();

    return c.json({ 
      success: true, 
      id: result.meta.last_row_id,
      calculations: {
        year1Savings,
        year2PlusSavings,
        powerReduction,
        co2Reduction,
        paybackPeriod
      }
    });
  } catch (error) {
    return c.json({ error: '見積もり作成エラー' }, 500);
  }
});

// ============================================
// 統計・分析API
// ============================================

// ダッシュボード統計データ取得
app.get('/api/statistics', async (c) => {
  try {
    // 総顧客数
    const totalCustomers = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM customers'
    ).first();

    // 総エアコン数
    const totalAirConditioners = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM air_conditioners'
    ).first();

    // 総プロジェクト数
    const totalProjects = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM projects'
    ).first();

    // 完了プロジェクト数
    const completedProjects = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM projects WHERE project_status = ?'
    ).bind('completed').first();

    // 総CO2削減量
    const totalCO2 = await c.env.DB.prepare(
      'SELECT SUM(actual_co2_reduction) as total FROM projects WHERE project_status = ?'
    ).bind('completed').first();

    // 総電力削減量
    const totalPower = await c.env.DB.prepare(
      'SELECT SUM(actual_power_reduction) as total FROM projects WHERE project_status = ?'
    ).bind('completed').first();

    // メーカー別統計
    const { results: manufacturerStats } = await c.env.DB.prepare(`
      SELECT 
        ac.manufacturer,
        COUNT(*) as count,
        AVG(m.power_reduction_rate) as avg_reduction_rate
      FROM air_conditioners ac
      LEFT JOIN measurements m ON ac.id = m.air_conditioner_id AND m.work_status = 'completed'
      GROUP BY ac.manufacturer
      ORDER BY count DESC
    `).all();

    return c.json({
      totalCustomers: (totalCustomers as any)?.count || 0,
      totalAirConditioners: (totalAirConditioners as any)?.count || 0,
      totalProjects: (totalProjects as any)?.count || 0,
      completedProjects: (completedProjects as any)?.count || 0,
      totalCO2Reduction: (totalCO2 as any)?.total || 0,
      totalPowerReduction: (totalPower as any)?.total || 0,
      manufacturerStats: manufacturerStats || []
    });
  } catch (error) {
    return c.json({ error: '統計データ取得エラー' }, 500);
  }
});

// メーカー別削減率ランキング
app.get('/api/statistics/manufacturers', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT 
        ac.manufacturer,
        COUNT(DISTINCT ac.id) as total_units,
        COUNT(DISTINCT m.id) as measured_units,
        AVG(m.power_reduction_rate) as avg_reduction_rate,
        MAX(m.power_reduction_rate) as max_reduction_rate,
        MIN(m.power_reduction_rate) as min_reduction_rate
      FROM air_conditioners ac
      LEFT JOIN measurements m ON ac.id = m.air_conditioner_id AND m.work_status = 'completed'
      WHERE m.id IS NOT NULL
      GROUP BY ac.manufacturer
      ORDER BY avg_reduction_rate DESC
    `).all();
    
    return c.json({ manufacturers: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// ============================================
// メインページ
// ============================================

app.get('/', (c) => {
  return c.html(`
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>エアコンレトロフィットCRMシステム</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body class="bg-gray-50">
    <div id="app" class="min-h-screen">
        <!-- ナビゲーション -->
        <nav class="bg-blue-600 text-white shadow-lg">
            <div class="container mx-auto px-4 py-3">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-4">
                        <i class="fas fa-wind text-2xl"></i>
                        <h1 class="text-xl font-bold">エアコンレトロフィットCRM</h1>
                    </div>
                    <div id="nav-links" class="hidden space-x-6">
                        <a href="#" onclick="showDashboard()" class="hover:text-blue-200"><i class="fas fa-home mr-2"></i>ダッシュボード</a>
                        <a href="#" onclick="showCustomers()" class="hover:text-blue-200"><i class="fas fa-users mr-2"></i>顧客管理</a>
                        <a href="#" onclick="showMeasurements()" class="hover:text-blue-200"><i class="fas fa-clipboard-check mr-2"></i>測定データ</a>
                        <a href="#" onclick="showStatistics()" class="hover:text-blue-200"><i class="fas fa-chart-bar mr-2"></i>統計分析</a>
                        <a href="#" onclick="logout()" class="hover:text-blue-200"><i class="fas fa-sign-out-alt mr-2"></i>ログアウト</a>
                    </div>
                </div>
            </div>
        </nav>

        <!-- メインコンテンツ -->
        <div class="container mx-auto px-4 py-8">
            <!-- ログインフォーム -->
            <div id="login-form" class="max-w-md mx-auto bg-white rounded-lg shadow-md p-8">
                <h2 class="text-2xl font-bold text-center mb-6">ログイン</h2>
                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium mb-2">ユーザー名</label>
                        <input type="text" id="username" class="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" value="admin">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-2">パスワード</label>
                        <input type="password" id="password" class="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" value="admin123">
                    </div>
                    <button onclick="login()" class="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-sign-in-alt mr-2"></i>ログイン
                    </button>
                </div>
                <div class="mt-4 text-sm text-gray-600 text-center">
                    <p>デフォルトユーザー: admin / admin123</p>
                </div>
            </div>

            <!-- ダッシュボード -->
            <div id="dashboard" class="hidden">
                <h2 class="text-3xl font-bold mb-6"><i class="fas fa-tachometer-alt mr-2"></i>ダッシュボード</h2>
                
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総顧客数</p>
                                <p id="stat-customers" class="text-3xl font-bold text-blue-600">0</p>
                            </div>
                            <i class="fas fa-users text-4xl text-blue-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総エアコン数</p>
                                <p id="stat-acs" class="text-3xl font-bold text-green-600">0</p>
                            </div>
                            <i class="fas fa-wind text-4xl text-green-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">完了プロジェクト</p>
                                <p id="stat-projects" class="text-3xl font-bold text-purple-600">0</p>
                            </div>
                            <i class="fas fa-check-circle text-4xl text-purple-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総CO2削減量</p>
                                <p id="stat-co2" class="text-3xl font-bold text-orange-600">0 <span class="text-lg">kg</span></p>
                            </div>
                            <i class="fas fa-leaf text-4xl text-orange-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総電力削減量</p>
                                <p id="stat-power" class="text-3xl font-bold text-red-600">0 <span class="text-lg">kWh</span></p>
                            </div>
                            <i class="fas fa-bolt text-4xl text-red-200"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-lg shadow p-6">
                    <h3 class="text-xl font-bold mb-4">メーカー別エアコン導入数</h3>
                    <canvas id="manufacturer-chart"></canvas>
                </div>
            </div>

            <!-- 顧客一覧 -->
            <div id="customers-list" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-users mr-2"></i>顧客管理</h2>
                    <button onclick="showCustomerForm()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-plus mr-2"></i>新規顧客登録
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow overflow-hidden">
                    <table class="w-full">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">顧客名</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">施設名</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">電力会社</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">登録日</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
                            </tr>
                        </thead>
                        <tbody id="customers-table-body" class="divide-y divide-gray-200">
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- 顧客登録フォーム -->
            <div id="customer-form" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-user-plus mr-2"></i>顧客登録</h2>
                    <button onclick="showCustomers()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">顧客名 *</label>
                            <input type="text" id="customer-name" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">施設名</label>
                            <input type="text" id="facility-name" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">住所</label>
                            <input type="text" id="address" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">担当者名</label>
                            <input type="text" id="contact-person" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">メールアドレス</label>
                            <input type="email" id="contact-email" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">電話番号</label>
                            <input type="tel" id="contact-phone" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">電力会社</label>
                            <input type="text" id="power-company" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">契約種別</label>
                            <input type="text" id="contract-type" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">契約電力 (kW)</label>
                            <input type="number" step="0.01" id="contract-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">基本料金 (円)</label>
                            <input type="number" step="0.01" id="basic-rate" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">電力単価 (円/kWh)</label>
                            <input type="number" step="0.01" id="power-rate" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">備考</label>
                            <textarea id="notes" rows="3" class="w-full px-4 py-2 border rounded-lg"></textarea>
                        </div>
                    </div>
                    
                    <div class="mt-6 flex space-x-4">
                        <button onclick="saveCustomer()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>保存
                        </button>
                        <button onclick="showCustomers()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 顧客詳細 -->
            <div id="customer-detail" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-user mr-2"></i>顧客詳細</h2>
                    <button onclick="showCustomers()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6 mb-6">
                    <div id="customer-detail-info"></div>
                </div>

                <div class="bg-white rounded-lg shadow p-6">
                    <div class="flex justify-between items-center mb-4">
                        <h3 class="text-xl font-bold">エアコン機器一覧</h3>
                        <button onclick="showAirConditionerForm()" class="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
                            <i class="fas fa-plus mr-2"></i>エアコン追加
                        </button>
                    </div>
                    <div id="air-conditioners-list"></div>
                </div>
            </div>

            <!-- エアコン登録フォーム -->
            <div id="ac-form" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-wind mr-2"></i>エアコン機器登録</h2>
                    <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">ユニット番号</label>
                            <input type="number" id="ac-unit-number" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機設置場所</label>
                            <input type="text" id="ac-outdoor-location" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">空調場所 *</label>
                            <input type="text" id="ac-location" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">メーカー *</label>
                            <input type="text" id="ac-manufacturer" class="w-full px-4 py-2 border rounded-lg" placeholder="ダイキン、三菱電機等">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機型番 *</label>
                            <input type="text" id="ac-model" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房消費電力 (kW) *</label>
                            <input type="number" step="0.01" id="ac-cooling-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">暖房消費電力 (kW) *</label>
                            <input type="number" step="0.01" id="ac-heating-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">台数</label>
                            <input type="number" id="ac-unit-count" value="1" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">圧縮機稼働率</label>
                            <input type="number" step="0.01" id="ac-compressor-rate" value="0.35" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷媒種類 *</label>
                            <select id="ac-refrigerant-type" class="w-full px-4 py-2 border rounded-lg">
                                <option value="R410A">R410A</option>
                                <option value="R32">R32</option>
                                <option value="R407C">R407C</option>
                                <option value="R404A">R404A</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷媒封入量 (kg)</label>
                            <input type="number" step="0.01" id="ac-refrigerant-amount" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">追加冷媒量 (kg)</label>
                            <input type="number" step="0.01" id="ac-additional-refrigerant" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房稼働時間/日</label>
                            <input type="number" step="0.1" id="ac-cooling-hours" value="16" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房稼働日数/月</label>
                            <input type="number" step="0.1" id="ac-cooling-days" value="26" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房稼働月数/年</label>
                            <input type="number" step="0.1" id="ac-cooling-months" value="5" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <div class="mt-6 flex space-x-4">
                        <button onclick="saveAirConditioner()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>保存
                        </button>
                        <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 測定データ一覧 -->
            <div id="measurements-list" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-clipboard-check mr-2"></i>測定データ</h2>
                    <button onclick="showMeasurementForm()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-plus mr-2"></i>測定データ追加
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">測定日</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">顧客名</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">設置場所</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">メーカー</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">型番</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">削減率</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ステータス</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
                            </tr>
                        </thead>
                        <tbody id="measurements-table-body" class="divide-y divide-gray-200">
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- 測定データ登録フォーム -->
            <div id="measurement-form" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-clipboard-check mr-2"></i>測定データ登録</h2>
                    <button onclick="showMeasurements()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">顧客選択 *</label>
                            <select id="m-customer-id" onchange="loadAirConditionersForMeasurement()" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">選択してください</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">エアコン選択 *</label>
                            <select id="m-ac-id" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">選択してください</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定日 *</label>
                            <input type="datetime-local" id="m-date" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">作業ステータス</label>
                            <select id="m-status" class="w-full px-4 py-2 border rounded-lg">
                                <option value="scheduled">予定</option>
                                <option value="in_progress">作業中</option>
                                <option value="completed">完了</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定前消費電力 (kW)</label>
                            <input type="number" step="0.01" id="m-before-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定後消費電力 (kW)</label>
                            <input type="number" step="0.01" id="m-after-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定前温度 (℃)</label>
                            <input type="number" step="0.1" id="m-before-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定後温度 (℃)</label>
                            <input type="number" step="0.1" id="m-after-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定前圧力 (MPa)</label>
                            <input type="number" step="0.01" id="m-before-pressure" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定後圧力 (MPa)</label>
                            <input type="number" step="0.01" id="m-after-pressure" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">備考</label>
                            <textarea id="m-notes" rows="3" class="w-full px-4 py-2 border rounded-lg"></textarea>
                        </div>
                    </div>
                    
                    <div class="mt-6 flex space-x-4">
                        <button onclick="saveMeasurement()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>保存
                        </button>
                        <button onclick="showMeasurements()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 統計分析 -->
            <div id="statistics" class="hidden">
                <h2 class="text-3xl font-bold mb-6"><i class="fas fa-chart-bar mr-2"></i>統計分析</h2>
                
                <div class="bg-white rounded-lg shadow p-6 mb-6">
                    <h3 class="text-xl font-bold mb-4">メーカー別削減率ランキング</h3>
                    <div id="manufacturer-ranking"></div>
                </div>

                <div class="bg-white rounded-lg shadow p-6">
                    <h3 class="text-xl font-bold mb-4">削減率分布チャート</h3>
                    <canvas id="reduction-rate-chart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script src="/static/app.js"></script>
</body>
</html>
  `);
});

export default app;
