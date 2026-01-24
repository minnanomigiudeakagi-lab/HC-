-- 室外機測定を6回から10回に拡張

-- 交換前データ（7~10回目追加）
ALTER TABLE measurements ADD COLUMN outdoor_freq_7_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_7_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_freq_8_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_8_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_freq_9_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_9_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_freq_10_before REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_10_before REAL;

-- 交換後データ（7~10回目追加）
ALTER TABLE measurements ADD COLUMN outdoor_freq_7_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_7_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_freq_8_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_8_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_freq_9_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_9_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_freq_10_after REAL;
ALTER TABLE measurements ADD COLUMN outdoor_amp_10_after REAL;
