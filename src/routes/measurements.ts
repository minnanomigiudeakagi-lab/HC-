// 測定データ管理用のAPIルートハンドラ（10回測定対応）

import type { Context } from 'hono';

// 測定データ一覧取得（エアコンID別）
export async function getMeasurementsByAC(c: Context) {
  try {
    const acId = c.req.param('ac_id');
    
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM measurements 
       WHERE air_conditioner_id = ? 
       ORDER BY measurement_number ASC`
    ).bind(acId).all();
    
    return c.json({ measurements: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
}

// 測定データ詳細取得
export async function getMeasurementDetail(c: Context) {
  try {
    const id = c.req.param('id');
    
    const measurement = await c.env.DB.prepare(
      'SELECT * FROM measurements WHERE id = ?'
    ).bind(id).first();
    
    if (!measurement) {
      return c.json({ error: '測定データが見つかりません' }, 404);
    }

    return c.json({ measurement });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
}

// 新規測定開始（自動で次の測定番号を割り当て）
export async function startNewMeasurement(c: Context) {
  try {
    const { air_conditioner_id } = await c.req.json();
    
    // 既存の測定回数を確認
    const { results } = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM measurements 
       WHERE air_conditioner_id = ?`
    ).bind(air_conditioner_id).all();
    
    const count = results[0]?.count || 0;
    
    if (count >= 10) {
      return c.json({ error: '測定回数が上限（10回）に達しました' }, 400);
    }
    
    const measurementNumber = count + 1;
    
    // 新規測定データを作成（in_progress状態で）
    const result = await c.env.DB.prepare(`
      INSERT INTO measurements (
        air_conditioner_id, measurement_number, status
      ) VALUES (?, ?, 'in_progress')
    `).bind(air_conditioner_id, measurementNumber).run();

    return c.json({ 
      success: true, 
      id: result.meta.last_row_id,
      measurement_number: measurementNumber
    });
  } catch (error) {
    console.error('測定開始エラー:', error);
    return c.json({ error: '測定開始エラー' }, 500);
  }
}

// 測定データ更新（全フィールド対応）
export async function updateMeasurement(c: Context) {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE measurements SET
        manufacturer = ?, outdoor_unit_model = ?, refrigerant_type = ?,
        refrigerant_recovery_amount = ?,
        indoor_intake_temp_before = ?, indoor_discharge_temp_before = ?,
        outdoor_freq_1_before = ?, outdoor_amp_1_before = ?,
        outdoor_freq_2_before = ?, outdoor_amp_2_before = ?,
        outdoor_freq_3_before = ?, outdoor_amp_3_before = ?,
        outdoor_freq_4_before = ?, outdoor_amp_4_before = ?,
        outdoor_freq_5_before = ?, outdoor_amp_5_before = ?,
        outdoor_freq_6_before = ?, outdoor_amp_6_before = ?,
        discharge_refrigerant_temp_before = ?, intake_refrigerant_temp_before = ?,
        liquid_pipe_temp_before = ?, gas_pipe_temp_before = ?,
        operation_pressure_before = ?,
        indoor_intake_temp_after = ?, indoor_discharge_temp_after = ?,
        outdoor_freq_1_after = ?, outdoor_amp_1_after = ?,
        outdoor_freq_2_after = ?, outdoor_amp_2_after = ?,
        outdoor_freq_3_after = ?, outdoor_amp_3_after = ?,
        outdoor_freq_4_after = ?, outdoor_amp_4_after = ?,
        outdoor_freq_5_after = ?, outdoor_amp_5_after = ?,
        outdoor_freq_6_after = ?, outdoor_amp_6_after = ?,
        discharge_refrigerant_temp_after = ?, intake_refrigerant_temp_after = ?,
        liquid_pipe_temp_after = ?, gas_pipe_temp_after = ?,
        operation_pressure_after = ?,
        switch_system = ?, equipment_type = ?, notes = ?,
        status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.manufacturer, data.outdoor_unit_model, data.refrigerant_type,
      data.refrigerant_recovery_amount,
      data.indoor_intake_temp_before, data.indoor_discharge_temp_before,
      data.outdoor_freq_1_before, data.outdoor_amp_1_before,
      data.outdoor_freq_2_before, data.outdoor_amp_2_before,
      data.outdoor_freq_3_before, data.outdoor_amp_3_before,
      data.outdoor_freq_4_before, data.outdoor_amp_4_before,
      data.outdoor_freq_5_before, data.outdoor_amp_5_before,
      data.outdoor_freq_6_before, data.outdoor_amp_6_before,
      data.discharge_refrigerant_temp_before, data.intake_refrigerant_temp_before,
      data.liquid_pipe_temp_before, data.gas_pipe_temp_before,
      data.operation_pressure_before,
      data.indoor_intake_temp_after, data.indoor_discharge_temp_after,
      data.outdoor_freq_1_after, data.outdoor_amp_1_after,
      data.outdoor_freq_2_after, data.outdoor_amp_2_after,
      data.outdoor_freq_3_after, data.outdoor_amp_3_after,
      data.outdoor_freq_4_after, data.outdoor_amp_4_after,
      data.outdoor_freq_5_after, data.outdoor_amp_5_after,
      data.outdoor_freq_6_after, data.outdoor_amp_6_after,
      data.discharge_refrigerant_temp_after, data.intake_refrigerant_temp_after,
      data.liquid_pipe_temp_after, data.gas_pipe_temp_after,
      data.operation_pressure_after,
      data.switch_system, data.equipment_type, data.notes,
      data.status || 'in_progress',
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('測定データ更新エラー:', error);
    return c.json({ error: '測定データ更新エラー' }, 500);
  }
}

// 測定完了（ステータスをcompletedに変更して次の測定へ）
export async function completeMeasurement(c: Context) {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare(`
      UPDATE measurements SET
        status = 'completed',
        measured_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(id).run();

    return c.json({ 
      success: true, 
      message: '測定が完了しました。記録フォームに自動保存されました。'
    });
  } catch (error) {
    return c.json({ error: '測定完了エラー' }, 500);
  }
}

// 測定データ削除
export async function deleteMeasurement(c: Context) {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare('DELETE FROM measurements WHERE id = ?')
      .bind(id).run();

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: '測定データ削除エラー' }, 500);
  }
}
