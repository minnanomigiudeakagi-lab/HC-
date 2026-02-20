-- 管理者ロールのマスクフラグを有効化
-- スーパー管理者のみが全データを閲覧可能、それ以外はマスク適用

UPDATE roles SET mask_other_org_customers = 1 WHERE name = 'admin';

-- 確認: 最終的な権限設定
-- super_admin: mask_other_org_customers=0, can_view_all_data=1 (全データ閲覧可能、マスクなし)
-- admin:       mask_other_org_customers=1, can_view_all_data=0 (自組織のみ閲覧、他組織はマスク)
-- staff:       mask_other_org_customers=1, can_view_all_data=0 (自組織のみ閲覧、他組織はマスク)
-- viewer:      mask_other_org_customers=1, can_view_all_data=0 (自組織のみ閲覧、他組織はマスク)
