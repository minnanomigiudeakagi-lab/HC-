-- 帳票テーブル
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  air_conditioner_id INTEGER,
  report_type TEXT NOT NULL, -- 'current_analysis', 'spec_calculation', 'proposal_draft', 'estimate', 'customer_proposal'
  report_name TEXT NOT NULL,
  report_data TEXT, -- JSON形式でデータを保存
  created_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE CASCADE
);

-- インデックス
CREATE INDEX IF NOT EXISTS idx_reports_customer_id ON reports(customer_id);
CREATE INDEX IF NOT EXISTS idx_reports_air_conditioner_id ON reports(air_conditioner_id);
CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(report_type);
