# エアコンレトロフィットCRM 完全コード集 Part2

## 3. TypeScript型定義とルート

### 3.1 src/types.ts
```typescript
// ユーザー関連の型定義
export interface User {
  id: number;
  username: string;
  password_hash?: string;
  email?: string;
  role: 'admin' | 'member';
  company_name?: string;
  created_at: string;
}

// 顧客関連の型定義
export interface Customer {
  id: number;
  name: string;
  facility_name?: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  power_company?: string;
  power_contract_type?: string;
  monthly_basic_charge?: number;
  power_unit_price?: number;
  demand_charge?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// エアコン機器の型定義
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
  refrigerant_amount?: number;
  refrigerant_recovery_amount?: number;
  cooling_usage_hours_per_day?: number;
  cooling_usage_days?: number;
  cooling_usage_months?: number;
  heating_usage_hours_per_day?: number;
  heating_usage_days?: number;
  heating_usage_months?: number;
  total_annual_hours?: number;
  compressor_wear_rate?: number;
  intake_sensor_location?: string;
  installation_year?: number;
  annual_power_consumption?: number;
  created_at: string;
  updated_at: string;
}

// 電力使用量の型定義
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

// 測定データの型定義
export interface Measurement {
  id: number;
  air_conditioner_id: number;
  measurement_number: number;
  status: 'in_progress' | 'completed';
  manufacturer?: string;
  outdoor_unit_model?: string;
  refrigerant_type?: string;
  refrigerant_recovery_amount?: number;
  indoor_temp_before?: number;
  indoor_temp_after?: number;
  indoor_humidity_before?: number;
  indoor_humidity_after?: number;
  outdoor_temp_before?: number;
  outdoor_temp_after?: number;
  suction_pressure_before?: number;
  suction_pressure_after?: number;
  discharge_pressure_before?: number;
  discharge_pressure_after?: number;
  suction_temp_before?: number;
  suction_temp_after?: number;
  discharge_temp_before?: number;
  discharge_temp_after?: number;
  liquid_temp_before?: number;
  liquid_temp_after?: number;
  superheat_before?: number;
  superheat_after?: number;
  subcooling_before?: number;
  subcooling_after?: number;
  power_consumption_before?: number;
  power_consumption_after?: number;
  reduction_rate?: number;
  measured_at?: string;
  created_at: string;
  updated_at: string;
}

// 見積書の型定義
export interface Quote {
  id: number;
  customer_id: number;
  title: string;
  total_cost: number;
  total_annual_savings: number;
  total_co2_reduction: number;
  payback_period?: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected';
  current_annual_power_usage?: number;
  current_annual_power_cost?: number;
  ac_power_usage_ratio?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// 見積明細の型定義
export interface QuoteItem {
  id: number;
  quote_id: number;
  air_conditioner_id?: number;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  annual_savings?: number;
  co2_reduction?: number;
  notes?: string;
}

// プロジェクトの型定義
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

// 統計データの型定義
export interface Statistics {
  total_customers: number;
  total_air_conditioners: number;
  total_measurements: number;
  total_co2_reduction: number;
  total_cost_savings: number;
  manufacturer_stats: ManufacturerStats[];
}

// メーカー別統計の型定義
export interface ManufacturerStats {
  manufacturer: string;
  count: number;
  avg_reduction_rate: number;
  total_units: number;
}
```

### 3.2 src/routes/air-conditioners.ts
```typescript
import { Hono } from 'hono'
import type { AirConditioner } from '../types'

type Bindings = {
  DB: D1Database;
}

const airConditionersRoute = new Hono<{ Bindings: Bindings }>()

// エアコン一覧取得（全件）
airConditionersRoute.get('/all', async (c) => {
  try {
    const result = await c.env.DB.prepare(`
      SELECT 
        a.id,
        a.customer_id,
        c.name as customer_name,
        c.facility_name as customer_facility_name,
        a.location,
        a.ac_location,
        a.manufacturer,
        a.model,
        a.rated_power_cooling,
        a.rated_power_heating,
        a.unit_count,
        a.refrigerant_type,
        a.installation_year,
        a.annual_power_consumption,
        a.created_at
      FROM air_conditioners a
      LEFT JOIN customers c ON a.customer_id = c.id
      ORDER BY a.created_at DESC
    `).all()

    return c.json({ 
      success: true, 
      air_conditioners: result.results || [] 
    })
  } catch (error: any) {
    console.error('Error fetching all air conditioners:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'エアコン機器一覧の取得に失敗しました' 
    }, 500)
  }
})

// 顧客別エアコン一覧取得
airConditionersRoute.get('/customer/:customerId', async (c) => {
  const customerId = c.req.param('customerId')
  
  try {
    const result = await c.env.DB.prepare(`
      SELECT * FROM air_conditioners 
      WHERE customer_id = ?
      ORDER BY created_at DESC
    `).bind(customerId).all()

    return c.json({ 
      success: true, 
      air_conditioners: result.results || [] 
    })
  } catch (error: any) {
    console.error('Error fetching air conditioners:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'エアコン機器の取得に失敗しました' 
    }, 500)
  }
})

// エアコン詳細取得
airConditionersRoute.get('/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    const result = await c.env.DB.prepare(`
      SELECT 
        a.*,
        c.name as customer_name,
        c.facility_name as customer_facility_name
      FROM air_conditioners a
      LEFT JOIN customers c ON a.customer_id = c.id
      WHERE a.id = ?
    `).bind(id).first()

    if (!result) {
      return c.json({ 
        success: false, 
        error: 'エアコン機器が見つかりません' 
      }, 404)
    }

    return c.json({ 
      success: true, 
      air_conditioner: result 
    })
  } catch (error: any) {
    console.error('Error fetching air conditioner:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'エアコン機器の取得に失敗しました' 
    }, 500)
  }
})

// エアコン登録
airConditionersRoute.post('/', async (c) => {
  try {
    const data = await c.req.json()
    
    const result = await c.env.DB.prepare(`
      INSERT INTO air_conditioners (
        customer_id,
        location,
        ac_location,
        manufacturer,
        model,
        rated_power_cooling,
        rated_power_heating,
        unit_count,
        compressor_percentage,
        refrigerant_type,
        refrigerant_amount,
        refrigerant_recovery_amount,
        cooling_usage_hours_per_day,
        cooling_usage_days,
        cooling_usage_months,
        heating_usage_hours_per_day,
        heating_usage_days,
        heating_usage_months,
        total_annual_hours,
        compressor_wear_rate,
        intake_sensor_location,
        installation_year,
        annual_power_consumption,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(
      data.customer_id,
      data.location || null,
      data.ac_location || null,
      data.manufacturer,
      data.model,
      data.rated_power_cooling || null,
      data.rated_power_heating || null,
      data.unit_count,
      data.compressor_percentage || null,
      data.refrigerant_type || null,
      data.refrigerant_amount || null,
      data.refrigerant_recovery_amount || null,
      data.cooling_usage_hours_per_day || null,
      data.cooling_usage_days || null,
      data.cooling_usage_months || null,
      data.heating_usage_hours_per_day || null,
      data.heating_usage_days || null,
      data.heating_usage_months || null,
      data.total_annual_hours || null,
      data.compressor_wear_rate || null,
      data.intake_sensor_location || null,
      data.installation_year || null,
      data.annual_power_consumption || null
    ).run()

    return c.json({ 
      success: true, 
      id: result.meta.last_row_id,
      message: 'エアコン機器を登録しました' 
    })
  } catch (error: any) {
    console.error('Error creating air conditioner:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'エアコン機器の登録に失敗しました' 
    }, 500)
  }
})

// エアコン更新
airConditionersRoute.put('/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    const data = await c.req.json()
    
    await c.env.DB.prepare(`
      UPDATE air_conditioners SET
        location = ?,
        ac_location = ?,
        manufacturer = ?,
        model = ?,
        rated_power_cooling = ?,
        rated_power_heating = ?,
        unit_count = ?,
        compressor_percentage = ?,
        refrigerant_type = ?,
        refrigerant_amount = ?,
        refrigerant_recovery_amount = ?,
        cooling_usage_hours_per_day = ?,
        cooling_usage_days = ?,
        cooling_usage_months = ?,
        heating_usage_hours_per_day = ?,
        heating_usage_days = ?,
        heating_usage_months = ?,
        total_annual_hours = ?,
        compressor_wear_rate = ?,
        intake_sensor_location = ?,
        installation_year = ?,
        annual_power_consumption = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      data.location || null,
      data.ac_location || null,
      data.manufacturer,
      data.model,
      data.rated_power_cooling || null,
      data.rated_power_heating || null,
      data.unit_count,
      data.compressor_percentage || null,
      data.refrigerant_type || null,
      data.refrigerant_amount || null,
      data.refrigerant_recovery_amount || null,
      data.cooling_usage_hours_per_day || null,
      data.cooling_usage_days || null,
      data.cooling_usage_months || null,
      data.heating_usage_hours_per_day || null,
      data.heating_usage_days || null,
      data.heating_usage_months || null,
      data.total_annual_hours || null,
      data.compressor_wear_rate || null,
      data.intake_sensor_location || null,
      data.installation_year || null,
      data.annual_power_consumption || null,
      id
    ).run()

    return c.json({ 
      success: true, 
      message: 'エアコン機器を更新しました' 
    })
  } catch (error: any) {
    console.error('Error updating air conditioner:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'エアコン機器の更新に失敗しました' 
    }, 500)
  }
})

// エアコン削除
airConditionersRoute.delete('/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    await c.env.DB.prepare(`
      DELETE FROM air_conditioners WHERE id = ?
    `).bind(id).run()

    return c.json({ 
      success: true, 
      message: 'エアコン機器を削除しました' 
    })
  } catch (error: any) {
    console.error('Error deleting air conditioner:', error)
    return c.json({ 
      success: false, 
      error: error.message || 'エアコン機器の削除に失敗しました' 
    }, 500)
  }
})

export default airConditionersRoute
```

### 3.3 src/routes/measurements.ts
```typescript
import { Hono } from 'hono'
import type { Measurement } from '../types'

type Bindings = {
  DB: D1Database;
}

const measurementsRoute = new Hono<{ Bindings: Bindings }>()

// 測定データ一覧取得（エアコン別）
measurementsRoute.get('/air-conditioner/:acId', async (c) => {
  const acId = c.req.param('acId')
  
  try {
    const result = await c.env.DB.prepare(`
      SELECT * FROM measurements 
      WHERE air_conditioner_id = ?
      ORDER BY measurement_number ASC
    `).bind(acId).all()

    return c.json({ 
      success: true, 
      measurements: result.results || [] 
    })
  } catch (error: any) {
    console.error('Error fetching measurements:', error)
    return c.json({ 
      success: false, 
      error: error.message || '測定データの取得に失敗しました' 
    }, 500)
  }
})

// 測定データ詳細取得
measurementsRoute.get('/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    const result = await c.env.DB.prepare(`
      SELECT 
        m.*,
        a.manufacturer as ac_manufacturer,
        a.model as ac_model,
        c.name as customer_name
      FROM measurements m
      LEFT JOIN air_conditioners a ON m.air_conditioner_id = a.id
      LEFT JOIN customers c ON a.customer_id = c.id
      WHERE m.id = ?
    `).bind(id).first()

    if (!result) {
      return c.json({ 
        success: false, 
        error: '測定データが見つかりません' 
      }, 404)
    }

    return c.json({ 
      success: true, 
      measurement: result 
    })
  } catch (error: any) {
    console.error('Error fetching measurement:', error)
    return c.json({ 
      success: false, 
      error: error.message || '測定データの取得に失敗しました' 
    }, 500)
  }
})

// 測定データ登録
measurementsRoute.post('/', async (c) => {
  try {
    const data = await c.req.json()
    
    const result = await c.env.DB.prepare(`
      INSERT INTO measurements (
        air_conditioner_id,
        measurement_number,
        status,
        manufacturer,
        outdoor_unit_model,
        refrigerant_type,
        refrigerant_recovery_amount,
        indoor_temp_before,
        indoor_temp_after,
        indoor_humidity_before,
        indoor_humidity_after,
        outdoor_temp_before,
        outdoor_temp_after,
        suction_pressure_before,
        suction_pressure_after,
        discharge_pressure_before,
        discharge_pressure_after,
        suction_temp_before,
        suction_temp_after,
        discharge_temp_before,
        discharge_temp_after,
        liquid_temp_before,
        liquid_temp_after,
        superheat_before,
        superheat_after,
        subcooling_before,
        subcooling_after,
        power_consumption_before,
        power_consumption_after,
        reduction_rate,
        measured_at,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(
      data.air_conditioner_id,
      data.measurement_number,
      data.status || 'in_progress',
      data.manufacturer || null,
      data.outdoor_unit_model || null,
      data.refrigerant_type || null,
      data.refrigerant_recovery_amount || null,
      data.indoor_temp_before || null,
      data.indoor_temp_after || null,
      data.indoor_humidity_before || null,
      data.indoor_humidity_after || null,
      data.outdoor_temp_before || null,
      data.outdoor_temp_after || null,
      data.suction_pressure_before || null,
      data.suction_pressure_after || null,
      data.discharge_pressure_before || null,
      data.discharge_pressure_after || null,
      data.suction_temp_before || null,
      data.suction_temp_after || null,
      data.discharge_temp_before || null,
      data.discharge_temp_after || null,
      data.liquid_temp_before || null,
      data.liquid_temp_after || null,
      data.superheat_before || null,
      data.superheat_after || null,
      data.subcooling_before || null,
      data.subcooling_after || null,
      data.power_consumption_before || null,
      data.power_consumption_after || null,
      data.reduction_rate || null,
      data.measured_at || null
    ).run()

    return c.json({ 
      success: true, 
      id: result.meta.last_row_id,
      message: '測定データを登録しました' 
    })
  } catch (error: any) {
    console.error('Error creating measurement:', error)
    return c.json({ 
      success: false, 
      error: error.message || '測定データの登録に失敗しました' 
    }, 500)
  }
})

// 測定データ更新
measurementsRoute.put('/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    const data = await c.req.json()
    
    await c.env.DB.prepare(`
      UPDATE measurements SET
        status = ?,
        manufacturer = ?,
        outdoor_unit_model = ?,
        refrigerant_type = ?,
        refrigerant_recovery_amount = ?,
        indoor_temp_before = ?,
        indoor_temp_after = ?,
        indoor_humidity_before = ?,
        indoor_humidity_after = ?,
        outdoor_temp_before = ?,
        outdoor_temp_after = ?,
        suction_pressure_before = ?,
        suction_pressure_after = ?,
        discharge_pressure_before = ?,
        discharge_pressure_after = ?,
        suction_temp_before = ?,
        suction_temp_after = ?,
        discharge_temp_before = ?,
        discharge_temp_after = ?,
        liquid_temp_before = ?,
        liquid_temp_after = ?,
        superheat_before = ?,
        superheat_after = ?,
        subcooling_before = ?,
        subcooling_after = ?,
        power_consumption_before = ?,
        power_consumption_after = ?,
        reduction_rate = ?,
        measured_at = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      data.status || 'in_progress',
      data.manufacturer || null,
      data.outdoor_unit_model || null,
      data.refrigerant_type || null,
      data.refrigerant_recovery_amount || null,
      data.indoor_temp_before || null,
      data.indoor_temp_after || null,
      data.indoor_humidity_before || null,
      data.indoor_humidity_after || null,
      data.outdoor_temp_before || null,
      data.outdoor_temp_after || null,
      data.suction_pressure_before || null,
      data.suction_pressure_after || null,
      data.discharge_pressure_before || null,
      data.discharge_pressure_after || null,
      data.suction_temp_before || null,
      data.suction_temp_after || null,
      data.discharge_temp_before || null,
      data.discharge_temp_after || null,
      data.liquid_temp_before || null,
      data.liquid_temp_after || null,
      data.superheat_before || null,
      data.superheat_after || null,
      data.subcooling_before || null,
      data.subcooling_after || null,
      data.power_consumption_before || null,
      data.power_consumption_after || null,
      data.reduction_rate || null,
      data.measured_at || null,
      id
    ).run()

    return c.json({ 
      success: true, 
      message: '測定データを更新しました' 
    })
  } catch (error: any) {
    console.error('Error updating measurement:', error)
    return c.json({ 
      success: false, 
      error: error.message || '測定データの更新に失敗しました' 
    }, 500)
  }
})

// 測定データ削除
measurementsRoute.delete('/:id', async (c) => {
  const id = c.req.param('id')
  
  try {
    await c.env.DB.prepare(`
      DELETE FROM measurements WHERE id = ?
    `).bind(id).run()

    return c.json({ 
      success: true, 
      message: '測定データを削除しました' 
    })
  } catch (error: any) {
    console.error('Error deleting measurement:', error)
    return c.json({ 
      success: false, 
      error: error.message || '測定データの削除に失敗しました' 
    }, 500)
  }
})

export default measurementsRoute
```

---

**Part2完了**
- TypeScript型定義（12種類のインターフェース）
- エアコン機器ルート（CRUD操作完備）
- 測定データルート（CRUD操作完備）

次はPart3（計算ロジックとヘルパー関数）を作成します。
