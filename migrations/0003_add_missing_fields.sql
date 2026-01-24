-- 外気温を追加
ALTER TABLE measurements ADD COLUMN outdoor_temp_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_temp_after REAL;

-- 運転圧力を高圧・低圧に分割（既存のoperation_pressure_beforeは高圧として使用）
ALTER TABLE measurements ADD COLUMN operation_pressure_low_before REAL;
ALTER TABLE measurements ADD COLUMN operation_pressure_low_after REAL;

-- 既存のoperation_pressure_beforeをoperation_pressure_high_beforeとして使い続ける（カラム名変更不要）
-- 既存のoperation_pressure_afterをoperation_pressure_high_afterとして使い続ける（カラム名変更不要）

-- マルチエアコン交換時の補正圧力
ALTER TABLE measurements ADD COLUMN correction_pressure_high REAL;
ALTER TABLE measurements ADD COLUMN correction_pressure_low REAL;

-- 平均値フィールド（自動計算用）
ALTER TABLE measurements ADD COLUMN avg_outdoor_freq_before REAL;
ALTER TABLE measurements ADD COLUMN avg_outdoor_amp_before REAL;
ALTER TABLE measurements ADD COLUMN avg_outdoor_freq_after REAL;
ALTER TABLE measurements ADD COLUMN avg_outdoor_amp_after REAL;
