// エアコン機器管理用のAPI ルートハンドラ

import type { Context } from 'hono';

// メーカー一覧
export const MANUFACTURERS = [
  'ダイキン工業株式会社',
  '三菱電機株式会社',
  'パナソニック株式会社',
  '東芝キャリア株式会社',
  '日立ジョンソンコントロールズ空調株式会社',
  '三菱重工サーマルシステムズ株式会社'
];

// エアコン一覧取得（顧客ID別）
export async function getAirConditionersByCustomer(c: Context) {
  try {
    const customerId = c.req.param('customer_id');
    
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ? ORDER BY created_at DESC'
    ).bind(customerId).all();
    
    return c.json({ airConditioners: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
}

// エアコン詳細取得（測定データ含む）
export async function getAirConditionerDetail(c: Context) {
  try {
    const id = c.req.param('id');
    
    const ac = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE id = ?'
    ).bind(id).first();
    
    if (!ac) {
      return c.json({ error: 'エアコンが見つかりません' }, 404);
    }

    // 測定データ取得（最大10回）
    const { results: measurements } = await c.env.DB.prepare(
      `SELECT * FROM measurements 
       WHERE air_conditioner_id = ? 
       ORDER BY measurement_number ASC`
    ).bind(id).all();

    return c.json({ airConditioner: ac, measurements });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
}

// エアコン作成（拡張フィールド対応）
export async function createAirConditioner(c: Context) {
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
      data.customer_id, data.location, data.ac_location, data.manufacturer, data.model,
      data.rated_power_cooling, data.rated_power_heating, data.unit_count || 1, 
      data.compressor_percentage,
      data.refrigerant_type, data.standard_refrigerant_amount, 
      data.additional_refrigerant_amount || 0,
      data.cooling_hours_per_day, data.cooling_days_per_month, data.cooling_months_per_year,
      data.heating_hours_per_day, data.heating_days_per_month, data.heating_months_per_year,
      data.total_annual_hours, data.compressor_wear_rate, data.intake_sensor_location,
      data.installation_year, data.annual_power_consumption
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('エアコン作成エラー:', error);
    return c.json({ error: 'エアコン作成エラー' }, 500);
  }
}

// エアコン更新
export async function updateAirConditioner(c: Context) {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE air_conditioners SET
        location = ?, ac_location = ?, manufacturer = ?, model = ?,
        rated_power_cooling = ?, rated_power_heating = ?, unit_count = ?, 
        compressor_percentage = ?,
        refrigerant_type = ?, standard_refrigerant_amount = ?, 
        additional_refrigerant_amount = ?,
        cooling_hours_per_day = ?, cooling_days_per_month = ?, cooling_months_per_year = ?,
        heating_hours_per_day = ?, heating_days_per_month = ?, heating_months_per_year = ?,
        total_annual_hours = ?, compressor_wear_rate = ?, intake_sensor_location = ?,
        installation_year = ?, annual_power_consumption = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.location, data.ac_location, data.manufacturer, data.model,
      data.rated_power_cooling, data.rated_power_heating, data.unit_count,
      data.compressor_percentage,
      data.refrigerant_type, data.standard_refrigerant_amount,
      data.additional_refrigerant_amount || 0,
      data.cooling_hours_per_day, data.cooling_days_per_month, data.cooling_months_per_year,
      data.heating_hours_per_day, data.heating_days_per_month, data.heating_months_per_year,
      data.total_annual_hours, data.compressor_wear_rate, data.intake_sensor_location,
      data.installation_year, data.annual_power_consumption,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: 'エアコン更新エラー' }, 500);
  }
}

// エアコン削除
export async function deleteAirConditioner(c: Context) {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare('DELETE FROM air_conditioners WHERE id = ?')
      .bind(id).run();

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: 'エアコン削除エラー' }, 500);
  }
}
