# ChatGPT Operator 指示文・ナレッジ資料

## 🎯 このドキュメントの目的

ChatGPT Operatorを使用して、Zoho Creator上で「エアコンレトロフィットCRMシステム」を自動構築するための完全な指示文とナレッジ資料です。

---

## 📋 前提条件

### 必要なアカウント・環境
1. **Zoho Creatorアカウント**（無料トライアル可）
   - URL: https://www.zoho.com/creator/
   - ログイン情報を準備

2. **ブラウザ環境**
   - Google Chrome（推奨）
   - 安定したインターネット接続

3. **設計書一式**（このディレクトリ内）
   - 01_システム概要.md
   - 02_データベース設計.md
   - 03_Deluge_Script集.md
   - 04_帳票テンプレート設計.md
   - 05_実装手順書.md

---

## 🤖 ChatGPT Operator への完全指示文

### Phase 1: 環境準備とアプリ作成

```markdown
# 指示: Zoho CreatorでエアコンレトロフィットCRMシステムを構築

## 目的
Zoho Creator上で「エアコンレトロフィットCRMシステム」を構築します。
このシステムは、エアコンのノンフロン化提案を管理するCRMです。

## Phase 1: アプリケーション作成

### ステップ1: Zoho Creatorにログイン
1. https://creator.zoho.com/ にアクセス
2. 提供されたアカウント情報でログイン
3. ダッシュボードが表示されることを確認

### ステップ2: 新規アプリケーション作成
1. 「+ 新しいアプリケーション」または「Create Application」ボタンをクリック
2. アプリケーション名に「エアコンレトロフィットCRM」と入力
3. 「白紙から作成」（Start from Scratch）を選択
4. 「作成」ボタンをクリック

### 確認ポイント
- アプリケーションが作成され、左サイドバーにフォーム一覧が表示される

【スクリーンショットを撮影して次に進んでください】
```

---

### Phase 2: Customersフォーム作成

```markdown
## Phase 2: Customers（顧客マスター）フォーム作成

### ステップ1: 新規フォーム作成
1. 左サイドバーの「フォーム」セクションを見つける
2. 「+ 新規フォーム」または「+ Add Form」ボタンをクリック
3. フォーム名に「Customers」と入力
4. 「作成」ボタンをクリック

### ステップ2: 基本情報セクションの作成

#### セクションヘッダー追加
1. フォームビルダー画面で「+ セクション」を追加
2. セクション名を「基本情報」に変更

#### フィールド1: Name（顧客名）
1. 「Single Line」フィールドをドラッグ＆ドロップ
2. Field Name: `Name`
3. Display Name: `顧客名`
4. 「必須」チェックボックスをON
5. 「完了」をクリック

#### フィールド2: Facility_Name（施設名）
1. 「Single Line」フィールドを追加
2. Field Name: `Facility_Name`
3. Display Name: `施設名`
4. 必須: OFF
5. 「完了」をクリック

#### フィールド3: Contact_Person（担当者名）
1. 「Single Line」フィールドを追加
2. Field Name: `Contact_Person`
3. Display Name: `担当者名`
4. 必須: OFF

#### フィールド4: Phone（電話番号）
1. 「Phone」フィールドを追加
2. Field Name: `Phone`
3. Display Name: `電話番号`
4. 必須: OFF

#### フィールド5: Email（メールアドレス）
1. 「Email」フィールドを追加
2. Field Name: `Email`
3. Display Name: `メールアドレス`
4. 必須: OFF

#### フィールド6: Address（住所）
1. 「Multi Line」フィールドを追加
2. Field Name: `Address`
3. Display Name: `住所`
4. 必須: OFF

### ステップ3: 電力契約情報セクションの作成

#### セクションヘッダー追加
1. 「+ セクション」を追加
2. セクション名を「電力契約情報」に変更

#### フィールド7: Power_Company（電力会社）
1. 「Dropdown」フィールドを追加
2. Field Name: `Power_Company`
3. Display Name: `電力会社`
4. 必須: OFF
5. 選択肢を追加:
   - 中国電力
   - 中部電力
   - 九州電力
   - 四国電力
   - 東北電力
   - 関東電力
   - 関西電力
   - その他
6. 「完了」をクリック

#### フィールド8: Power_Contract_Type（契約種別）
1. 「Dropdown」フィールドを追加
2. Field Name: `Power_Contract_Type`
3. Display Name: `契約種別`
4. 必須: OFF
5. 選択肢を追加:
   - 高圧電力
   - 低圧電力
   - その他

#### フィールド9: Monthly_Basic_Charge（月額基本料金）
1. 「Decimal」フィールドを追加
2. Field Name: `Monthly_Basic_Charge`
3. Display Name: `月額基本料金（円）`
4. 必須: OFF
5. Default Value: `0`

#### フィールド10: Power_Unit_Price（電力単価）
1. 「Decimal」フィールドを追加
2. Field Name: `Power_Unit_Price`
3. Display Name: `電力単価（円/kWh）`
4. 必須: OFF
5. Default Value: `30`

#### フィールド11: Demand_Charge（デマンド単価）
1. 「Decimal」フィールドを追加
2. Field Name: `Demand_Charge`
3. Display Name: `デマンド単価（円/kW）`
4. 必須: OFF
5. Default Value: `0`

#### フィールド12: Contract_Power（契約電力）
1. 「Decimal」フィールドを追加
2. Field Name: `Contract_Power`
3. Display Name: `契約電力（kW）`
4. 必須: OFF

### ステップ4: その他セクションの作成

#### セクションヘッダー追加
1. 「+ セクション」を追加
2. セクション名を「その他」に変更

#### フィールド13: Notes（備考）
1. 「Multi Line」フィールドを追加
2. Field Name: `Notes`
3. Display Name: `備考`
4. 必須: OFF

### ステップ5: フォーム保存
1. 画面右上の「保存」ボタンをクリック
2. 保存完了のメッセージを確認

### 確認ポイント
- Customersフォームが13個のフィールドで構成されている
- 基本情報、電力契約情報、その他の3セクションに分かれている
- 「顧客名」のみ必須フィールドになっている

【スクリーンショットを撮影して次に進んでください】
```

---

### Phase 3: Air_Conditionersフォーム作成

```markdown
## Phase 3: Air_Conditioners（エアコン機器マスター）フォーム作成

### ステップ1: 新規フォーム作成
1. 左サイドバーの「+ 新規フォーム」をクリック
2. フォーム名に「Air_Conditioners」と入力
3. 「作成」ボタンをクリック

### ステップ2: 基本情報セクションの作成

#### セクションヘッダー追加
1. 「+ セクション」を追加
2. セクション名を「基本情報」に変更

#### フィールド1: Customer（顧客）**重要: Lookupフィールド**
1. 「Lookup」フィールドをドラッグ＆ドロップ
2. Field Name: `Customer`
3. Display Name: `顧客`
4. 必須: ON
5. Lookup先フォーム: `Customers`を選択
6. 表示フィールド: `Name`を選択
7. 「完了」をクリック

#### フィールド2: Location（設置場所）
1. 「Dropdown」フィールドを追加
2. Field Name: `Location`
3. Display Name: `設置場所`
4. 必須: OFF
5. 選択肢を追加:
   - 屋外
   - 屋内
   - 屋上
   - 機械室
   - その他

#### フィールド3: AC_Location（エアコン設置場所）
1. 「Single Line」フィールドを追加
2. Field Name: `AC_Location`
3. Display Name: `エアコン設置場所`
4. 必須: OFF
5. Placeholder: `例：ホール、事務所、会議室`

#### フィールド4: Manufacturer（メーカー）
1. 「Dropdown」フィールドを追加
2. Field Name: `Manufacturer`
3. Display Name: `メーカー`
4. 必須: ON
5. 選択肢を追加:
   - ダイキン工業株式会社
   - パナソニック株式会社
   - 三菱電機株式会社
   - 日立ジョンソンコントロールズ空調株式会社
   - 東芝キヤリア株式会社
   - シャープ株式会社
   - 富士通ゼネラル株式会社
   - その他

#### フィールド5: Model（型番）
1. 「Single Line」フィールドを追加
2. Field Name: `Model`
3. Display Name: `型番`
4. 必須: ON

### ステップ3: 性能情報セクションの作成

#### セクションヘッダー追加
1. 「+ セクション」を追加
2. セクション名を「性能情報」に変更

#### フィールド6-9を順次追加:
- Rated_Power_Cooling（冷房定格電力）: Decimal
- Rated_Power_Heating（暖房定格電力）: Decimal
- Unit_Count（台数）: Decimal, Default: 1
- Compressor_Percentage（圧縮機稼働率）: Decimal

### ステップ4: 冷媒情報セクションの作成

#### セクションヘッダー追加
1. 「+ セクション」を追加
2. セクション名を「冷媒情報」に変更

#### フィールド10: Refrigerant_Type（冷媒タイプ）
1. 「Dropdown」フィールドを追加
2. Field Name: `Refrigerant_Type`
3. Display Name: `冷媒タイプ`
4. 必須: OFF
5. 選択肢を追加:
   - R410A
   - R32
   - R407C
   - R134a
   - その他

#### フィールド11-12を追加:
- Standard_Refrigerant_Amount（冷媒封入量）: Decimal
- Additional_Refrigerant_Amount（冷媒追加量）: Decimal, Default: 0

### ステップ5: 運転時間情報セクションの作成

#### セクションヘッダー追加
1. 「+ セクション」を追加
2. セクション名を「運転時間情報」に変更

#### フィールド13-19を順次追加:
- Cooling_Hours_Per_Day: Decimal
- Cooling_Days_Per_Month: Decimal
- Cooling_Months_Per_Year: Decimal
- Heating_Hours_Per_Day: Decimal
- Heating_Days_Per_Month: Decimal
- Heating_Months_Per_Year: Decimal
- Total_Annual_Hours: Decimal（後で自動計算設定）

### ステップ6: その他セクションの作成

#### フィールド20-21を追加:
- Installation_Year（設置年）: Number
- Annual_Power_Consumption（年間消費電力量）: Decimal

### ステップ7: フォーム保存
1. 「保存」ボタンをクリック

### 確認ポイント
- Air_Conditionersフォームが21個のフィールドで構成されている
- Customerフィールドが正しくCustomersフォームにLookupされている
- メーカー、冷媒タイプがDropdownで設定されている

【スクリーンショットを撮影して次に進んでください】
```

---

### Phase 4: 自動計算ロジックの実装

```markdown
## Phase 4: Air_Conditioners 自動計算ロジックの実装

### 目的
エアコンの年間稼働時間と年間消費電力量を自動計算するワークフローを作成します。

### ステップ1: ワークフロー作成画面を開く
1. Air_Conditionersフォームを開く
2. 画面上部の「ワークフロー」タブをクリック
3. 「+ 新規ワークフロー」または「+ Add Workflow」をクリック

### ステップ2: ワークフロー設定
1. ワークフロー名: `Calculate Annual Hours and Consumption`
2. トリガー: `On Add`と`On Edit`の両方にチェック
3. 「次へ」をクリック

### ステップ3: カスタムアクション追加
1. 「+ アクション」をクリック
2. 「カスタム関数」または「Custom Function」を選択
3. 関数名: `Calculate_Values`

### ステップ4: Deluge Scriptの入力

以下のスクリプトを**正確に**コピー＆ペーストしてください:

```deluge
// 冷房年間時間の計算
cooling_annual_hours = 0;
if(Cooling_Hours_Per_Day != null && Cooling_Days_Per_Month != null && Cooling_Months_Per_Year != null)
{
    cooling_annual_hours = Cooling_Hours_Per_Day * Cooling_Days_Per_Month * Cooling_Months_Per_Year;
}

// 暖房年間時間の計算
heating_annual_hours = 0;
if(Heating_Hours_Per_Day != null && Heating_Days_Per_Month != null && Heating_Months_Per_Year != null)
{
    heating_annual_hours = Heating_Hours_Per_Day * Heating_Days_Per_Month * Heating_Months_Per_Year;
}

// 年間合計時間
input.Total_Annual_Hours = cooling_annual_hours + heating_annual_hours;

// 年間消費電力量の計算
annual_consumption = 0;
if(Rated_Power_Cooling != null)
{
    annual_consumption = annual_consumption + (Rated_Power_Cooling * cooling_annual_hours);
}
if(Rated_Power_Heating != null)
{
    annual_consumption = annual_consumption + (Rated_Power_Heating * heating_annual_hours);
}

// 台数を掛ける
if(Unit_Count != null && Unit_Count > 0)
{
    annual_consumption = annual_consumption * Unit_Count;
}

input.Annual_Power_Consumption = annual_consumption;
```

### ステップ5: 保存と有効化
1. 「保存」ボタンをクリック
2. ワークフローが「有効」になっていることを確認

### 確認ポイント
- ワークフローが作成され、「有効」ステータスになっている
- Deluge Scriptにエラーがない

### テスト方法
1. Air_Conditionersフォームに新規レコードを追加
2. 運転時間データを入力（例: 冷房10時間/日、25日/月、6月/年）
3. Total_Annual_Hoursが自動計算されることを確認（10×25×6=1500）

【スクリーンショットを撮影して次に進んでください】
```

---

## ⚠️ Operatorの制約と現実的な対応

### Operatorで可能なこと ✅

1. **単純なUI操作**
   - ボタンクリック
   - テキスト入力
   - ドロップダウン選択
   - フォーム保存

2. **繰り返し作業**
   - 複数のフィールド追加
   - 同じパターンの操作

3. **コピー＆ペースト**
   - Deluge Scriptの貼り付け
   - JSON データの入力

### Operatorで困難なこと ❌

1. **複雑なフォーム構築**
   - 80以上のフィールドがあるMeasurementsフォーム
   - 多数のLookupリレーション設定
   - 条件付きフィールド表示

2. **エラーハンドリング**
   - Deluge Scriptのデバッグ
   - バリデーションエラーの修正

3. **視覚的な確認**
   - レイアウトの美しさ
   - UX/UIの最適化

---

## 📊 実現可能性の評価

### 各フェーズの自動化可能性

| Phase | 内容 | 自動化可能性 | 推奨アプローチ |
|-------|------|--------------|----------------|
| 1 | 環境準備・アプリ作成 | ✅ 80% | Operator |
| 2 | Customersフォーム | ✅ 90% | Operator |
| 3 | Air_Conditionersフォーム | ⚠️ 70% | Operator + 手動確認 |
| 4 | 自動計算ロジック | ⚠️ 60% | Operator（Script貼り付け）+ 手動デバッグ |
| 5 | Measurementsフォーム | ❌ 30% | **手動推奨** |
| 6 | Reportsフォーム | ✅ 85% | Operator |
| 7 | 帳票生成ロジック | ⚠️ 50% | Operator（Script貼り付け）+ 手動実装 |
| 8 | ダッシュボード | ✅ 75% | Operator + 手動調整 |

---

## 🎯 現実的な実装戦略

### 推奨: ハイブリッドアプローチ

#### Step 1: Operatorで基礎構築（1-2日）
- Customersフォーム作成
- Air_Conditionersフォーム作成
- Reportsフォーム作成
- 基本的なワークフロー設定

#### Step 2: 手動で複雑部分を実装（1週間）
- Measurementsフォーム（80+フィールド）
- 平均値自動計算のDeluge Script
- 帳票生成のDeluge Script
- エラーハンドリング

#### Step 3: Operatorで仕上げ（1-2日）
- ダッシュボード作成
- レポート作成
- サンプルデータ投入

---

## 📝 Operatorへの段階的指示例

### 最小限の動作確認用指示

```markdown
# ChatGPT Operatorへの指示: 最小限のCRM構築

## 目標
Zoho Creatorで最小限のエアコンCRMを構築し、動作確認を行う。

## Phase 1: 顧客管理のみ実装

### ステップ1: Customersフォーム作成
[前述のPhase 2の指示文を使用]

### ステップ2: テストデータ投入
1. Customersフォームを開く
2. 「+ 新規レコード」をクリック
3. 以下のデータを入力:
   - 顧客名: 株式会社AAA
   - 施設名: ショッピングセンター1号店
   - 電力会社: 関西電力
   - 契約種別: 高圧電力
   - 月額基本料金: 3461.57
   - 電力単価: 27.17
   - 契約電力: 134
4. 「保存」をクリック

### ステップ3: 顧客一覧レポート作成
1. 左サイドバー「レポート」→「+ 新規レポート」
2. レポート名: `顧客一覧`
3. データソース: `Customers`
4. 表示列を選択:
   - Name
   - Facility_Name
   - Power_Company
5. 「保存して公開」

### 確認ポイント
- 顧客データが正しく保存されている
- レポートで顧客一覧が表示される

【ここまで完了したらスクリーンショットを撮影】
```

---

## 🔧 トラブルシューティングガイド

### Operatorが詰まった時の対処法

#### 問題1: フィールド名が見つからない
**症状**: "Name field not found"などのエラー
**対処**:
1. フォームビルダー画面のスクリーンショットを撮る
2. フィールドリストを確認
3. 正しいフィールド名を指定し直す

#### 問題2: Lookupが設定できない
**症状**: Lookup先フォームが選択できない
**対処**:
1. Lookup先フォーム（Customers）が先に作成されているか確認
2. フォームが保存されているか確認
3. 手動でLookup設定を完了する

#### 問題3: Deluge Scriptがエラー
**症状**: スクリプト保存時にエラー
**対処**:
1. エラーメッセージをコピー
2. フィールド名のタイポを確認
3. シンタックスエラーを修正
4. 最悪の場合、手動で修正

---

## 📚 ナレッジベース（Operatorに渡す資料）

### 必須ドキュメント一覧

1. **02_データベース設計.md**
   - 全フィールドの詳細定義
   - Lookupリレーション情報

2. **03_Deluge_Script集.md**
   - コピー可能なスクリプトサンプル
   - 計算ロジックの実装例

3. **05_実装手順書.md**
   - ステップバイステップの手順
   - UI操作の詳細説明

### Operatorへの資料提示方法

```markdown
以下の設計書を参照して、Zoho Creatorでシステムを構築してください:

【添付ファイル】
- 02_データベース設計.md
- 03_Deluge_Script集.md
- 05_実装手順書.md

【重点事項】
1. Customersフォームから順番に作成
2. Lookupフィールドは依存関係に注意
3. Deluge Scriptは正確にコピー＆ペースト
4. エラーが発生したら即座に報告

【制約事項】
- Measurementsフォーム（80+フィールド）は手動推奨
- 帳票生成ロジックは一部手動実装が必要
```

---

## ✅ 成功の判定基準

### 最低限の成功ライン

- [ ] Customersフォームが動作
- [ ] Air_Conditionersフォームが動作
- [ ] Lookupリレーションが機能
- [ ] 年間稼働時間の自動計算が動作
- [ ] 顧客一覧レポートが表示される

### 理想的な成功ライン

- [ ] 上記 + Reportsフォーム
- [ ] 上記 + ダッシュボード
- [ ] 上記 + 帳票生成ボタン（一部）
- [ ] 上記 + サンプルデータ10件

---

## 🎬 次のステップ

### Operatorテスト実施手順

1. **このドキュメントをChatGPT Operatorに提示**
2. **Phase 1から順次実行**
3. **各Phaseで詰まったら手動介入**
4. **スクリーンショットで進捗確認**
5. **最低限の成功ラインを目指す**

### 結果の評価

- **80%以上自動化できた**: 素晴らしい！
- **50-79%自動化できた**: 期待通り
- **50%未満**: 手動実装を推奨

---

## 📞 サポート

質問や問題が発生した場合は、以下の情報を提供してください:

1. エラーメッセージのスクリーンショット
2. 実行していた操作の詳細
3. どのPhaseで詰まったか
4. 現在の進捗状況

---

## 最終メッセージ

Operatorによる完全自動化は困難ですが、**基礎部分の70%程度は自動化可能**です。
残りは手動で実装することで、高品質なシステムが完成します。

**頑張ってください！** 🚀
