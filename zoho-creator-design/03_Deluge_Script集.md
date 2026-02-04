# Deluge Script 実装サンプル集

## 📘 Deluge Scriptとは

Zoho CreatorのカスタムスクリプトDe言語。JavaScript風の構文でビジネスロジックを実装できます。

---

## 🧮 計算ロジック

### 1. エアコン年間稼働時間の自動計算

**トリガー**: Air_Conditioners Formの保存時（On Add / On Edit）

```deluge
// 冷房年間時間の計算
cooling_annual_hours = 0;
if (Cooling_Hours_Per_Day != null && Cooling_Days_Per_Month != null && Cooling_Months_Per_Year != null) {
    cooling_annual_hours = Cooling_Hours_Per_Day * Cooling_Days_Per_Month * Cooling_Months_Per_Year;
}

// 暖房年間時間の計算
heating_annual_hours = 0;
if (Heating_Hours_Per_Day != null && Heating_Days_Per_Month != null && Heating_Months_Per_Year != null) {
    heating_annual_hours = Heating_Hours_Per_Day * Heating_Days_Per_Month * Heating_Months_Per_Year;
}

// 年間合計時間
input.Total_Annual_Hours = cooling_annual_hours + heating_annual_hours;

// 年間消費電力量の計算
annual_consumption = 0;
if (Rated_Power_Cooling != null) {
    annual_consumption = annual_consumption + (Rated_Power_Cooling * cooling_annual_hours);
}
if (Rated_Power_Heating != null) {
    annual_consumption = annual_consumption + (Rated_Power_Heating * heating_annual_hours);
}

// 台数を掛ける
if (Unit_Count != null && Unit_Count > 0) {
    annual_consumption = annual_consumption * Unit_Count;
}

input.Annual_Power_Consumption = annual_consumption;
```

---

### 2. 測定データの平均値自動計算

**トリガー**: Measurements Formの保存時（On Add / On Edit）

```deluge
// 改修前の平均周波数計算
freq_before_sum = 0;
freq_before_count = 0;

// 屋外機1-10の周波数を集計
freq_list_before = {Outdoor_Freq_1_Before, Outdoor_Freq_2_Before, Outdoor_Freq_3_Before, 
                    Outdoor_Freq_4_Before, Outdoor_Freq_5_Before, Outdoor_Freq_6_Before,
                    Outdoor_Freq_7_Before, Outdoor_Freq_8_Before, Outdoor_Freq_9_Before,
                    Outdoor_Freq_10_Before};

for each freq in freq_list_before {
    if (freq != null && freq > 0) {
        freq_before_sum = freq_before_sum + freq;
        freq_before_count = freq_before_count + 1;
    }
}

if (freq_before_count > 0) {
    input.Avg_Outdoor_Freq_Before = freq_before_sum / freq_before_count;
} else {
    input.Avg_Outdoor_Freq_Before = 0;
}

// 改修前の平均電流計算
amp_before_sum = 0;
amp_before_count = 0;

amp_list_before = {Outdoor_Amp_1_Before, Outdoor_Amp_2_Before, Outdoor_Amp_3_Before,
                   Outdoor_Amp_4_Before, Outdoor_Amp_5_Before, Outdoor_Amp_6_Before,
                   Outdoor_Amp_7_Before, Outdoor_Amp_8_Before, Outdoor_Amp_9_Before,
                   Outdoor_Amp_10_Before};

for each amp in amp_list_before {
    if (amp != null && amp > 0) {
        amp_before_sum = amp_before_sum + amp;
        amp_before_count = amp_before_count + 1;
    }
}

if (amp_before_count > 0) {
    input.Avg_Outdoor_Amp_Before = amp_before_sum / amp_before_count;
} else {
    input.Avg_Outdoor_Amp_Before = 0;
}

// 改修後も同様の計算
freq_after_sum = 0;
freq_after_count = 0;

freq_list_after = {Outdoor_Freq_1_After, Outdoor_Freq_2_After, Outdoor_Freq_3_After,
                   Outdoor_Freq_4_After, Outdoor_Freq_5_After, Outdoor_Freq_6_After,
                   Outdoor_Freq_7_After, Outdoor_Freq_8_After, Outdoor_Freq_9_After,
                   Outdoor_Freq_10_After};

for each freq in freq_list_after {
    if (freq != null && freq > 0) {
        freq_after_sum = freq_after_sum + freq;
        freq_after_count = freq_after_count + 1;
    }
}

if (freq_after_count > 0) {
    input.Avg_Outdoor_Freq_After = freq_after_sum / freq_after_count;
} else {
    input.Avg_Outdoor_Freq_After = 0;
}

amp_after_sum = 0;
amp_after_count = 0;

amp_list_after = {Outdoor_Amp_1_After, Outdoor_Amp_2_After, Outdoor_Amp_3_After,
                  Outdoor_Amp_4_After, Outdoor_Amp_5_After, Outdoor_Amp_6_After,
                  Outdoor_Amp_7_After, Outdoor_Amp_8_After, Outdoor_Amp_9_After,
                  Outdoor_Amp_10_After};

for each amp in amp_list_after {
    if (amp != null && amp > 0) {
        amp_after_sum = amp_after_sum + amp;
        amp_after_count = amp_after_count + 1;
    }
}

if (amp_after_count > 0) {
    input.Avg_Outdoor_Amp_After = amp_after_sum / amp_after_count;
} else {
    input.Avg_Outdoor_Amp_After = 0;
}
```

---

## 📊 帳票生成ロジック

### 3. 空調仕様試算の自動生成

**トリガー**: カスタムボタン「空調仕様試算を作成」クリック時

```deluge
// 顧客情報を取得
customer_id = input.Customer;
customer_info = Customers[ID == customer_id];

// 顧客のエアコン機器一覧を取得
air_conditioners = Air_Conditioners[Customer == customer_id];

// エアコン総台数を計算
total_units = 0;
for each ac in air_conditioners {
    if (ac.Unit_Count != null) {
        total_units = total_units + ac.Unit_Count;
    } else {
        total_units = total_units + 1;
    }
}

// 法定点検対象機（50kW以上）
legal_inspection_units = total_units * 0.73; // 仮定: 73%が対象
legal_inspection_units = legal_inspection_units.round(0);

// 年間空調使用電力量の計算
total_annual_usage = 0;
for each ac in air_conditioners {
    if (ac.Annual_Power_Consumption != null) {
        total_annual_usage = total_annual_usage + ac.Annual_Power_Consumption;
    }
}

// 電力契約情報
basic_rate = if(customer_info.Monthly_Basic_Charge != null, customer_info.Monthly_Basic_Charge, 1200);
power_rate = if(customer_info.Power_Unit_Price != null, customer_info.Power_Unit_Price, 30);
contract_power = if(customer_info.Contract_Power != null, customer_info.Contract_Power, 100);

// CO2排出量計算
co2_factor = 0.00048; // kg-CO2/kWh
annual_co2 = total_annual_usage * co2_factor;

// 削減シミュレーション（デフォルト30%削減）
reduction_rate = 30; // %
target_capacity = contract_power; // kW

// 1年目（工事期間などで削減なし）
first_year_months = 0;
first_year_reduction_kw = target_capacity * (reduction_rate / 100) * (first_year_months / 12);
first_year_amount = first_year_reduction_kw * basic_rate;

// 2年目以降（フル稼働）
second_year_months = 12;
second_year_reduction_kw = target_capacity * (reduction_rate / 100) * (second_year_months / 12);
second_year_amount = second_year_reduction_kw * basic_rate;

// 使用量削減
reduced_usage_kwh = total_annual_usage * (reduction_rate / 100);

// 帳票データをJSON形式で作成
report_data = {
    "totalUnits": total_units,
    "legalInspectionUnits": legal_inspection_units,
    "annualUsage": total_annual_usage,
    "currentBasicRate": basic_rate,
    "currentPowerRate": power_rate,
    "annualCO2": annual_co2,
    "co2Factor": co2_factor,
    "reductionSimulation": {
        "targetCapacity": target_capacity,
        "firstYearMonths": first_year_months,
        "secondYearOnwardMonths": second_year_months,
        "reductionRate": reduction_rate,
        "unitPrice": basic_rate,
        "firstYearReduction": first_year_reduction_kw + " kw",
        "secondYearOnwardReduction": second_year_reduction_kw + " kw",
        "firstYearAmount": first_year_amount + " 円",
        "secondYearOnwardAmount": second_year_amount + " 円",
        "reducedUsage": reduced_usage_kwh + " kwh"
    }
};

// Reportsテーブルに保存
insert into Reports
[
    Customer = customer_id,
    Report_Type = "空調仕様試算",
    Report_Name = customer_info.Name + "様 空調仕様試算 " + zoho.currentdate.toString("yyyy-MM-dd"),
    Report_Data = report_data.toString(),
    Status = "下書き",
    Created_By = zoho.loginuser
];

// 成功メッセージ
alert "空調仕様試算を作成しました";
```

---

### 4. 投資回収期間の計算

**トリガー**: 提案原案または見積書作成時

```deluge
// 見積書から導入金額を取得
estimate_report = Reports[Customer == customer_id && Report_Type == "見積書" order by Created_Time desc limit 1];

investment_cost = 0;
if (estimate_report != null && estimate_report.Report_Data != null) {
    estimate_data = estimate_report.Report_Data.toMap();
    
    // 見積金額の合計を計算
    if (estimate_data.get("items") != null) {
        items = estimate_data.get("items");
        for each item in items {
            qty = if(item.get("quantity") != null, item.get("quantity").toDecimal(), 1);
            price = if(item.get("unitPrice") != null, item.get("unitPrice").toDecimal(), 0);
            tax_rate = if(item.get("taxRate") != null, item.get("taxRate").toDecimal(), 10);
            
            subtotal = qty * price;
            tax = (subtotal * tax_rate / 100).round(0);
            total = subtotal + tax;
            
            investment_cost = investment_cost + total;
        }
    }
    
    // その他費用
    if (estimate_data.get("gasRecoveryAmount") != null) {
        investment_cost = investment_cost + estimate_data.get("gasRecoveryAmount").toDecimal();
    }
    if (estimate_data.get("recoverySystemSetup") != null) {
        investment_cost = investment_cost + estimate_data.get("recoverySystemSetup").toDecimal();
    }
    if (estimate_data.get("nitrogenBlowAmount") != null) {
        investment_cost = investment_cost + estimate_data.get("nitrogenBlowAmount").toDecimal();
    }
    if (estimate_data.get("fieldManagementFee") != null) {
        investment_cost = investment_cost + estimate_data.get("fieldManagementFee").toDecimal();
    }
    if (estimate_data.get("transportationFee") != null) {
        investment_cost = investment_cost + estimate_data.get("transportationFee").toDecimal();
    }
}

// デフォルト値
if (investment_cost == 0) {
    investment_cost = 10487024; // デフォルト
}

// 空調仕様試算から年間削減額を取得
spec_report = Reports[Customer == customer_id && Report_Type == "空調仕様試算" order by Created_Time desc limit 1];

annual_savings = 0;
if (spec_report != null && spec_report.Report_Data != null) {
    spec_data = spec_report.Report_Data.toMap();
    
    // 基本料金削減（2年目以降）
    basic_reduction = 0;
    if (spec_data.get("reductionSimulation") != null) {
        reduction_sim = spec_data.get("reductionSimulation");
        second_year_amount_str = reduction_sim.get("secondYearOnwardAmount");
        // "518400 円" → 518400 に変換
        basic_reduction = second_year_amount_str.replaceAll("[^0-9]", "").toDecimal();
    }
    
    // 使用量削減
    usage_reduction = 0;
    if (spec_data.get("reductionSimulation") != null) {
        reduction_sim = spec_data.get("reductionSimulation");
        reduced_usage_str = reduction_sim.get("reducedUsage");
        // "108089 kwh" → 108089 に変換
        reduced_kwh = reduced_usage_str.replaceAll("[^0-9]", "").toDecimal();
        power_rate = if(spec_data.get("currentPowerRate") != null, spec_data.get("currentPowerRate").toDecimal(), 30);
        usage_reduction = reduced_kwh * power_rate;
    }
    
    // 点検費用削減
    total_units = if(spec_data.get("totalUnits") != null, spec_data.get("totalUnits").toDecimal(), 0);
    inspection_cost = total_units * 20000; // 1台あたり20,000円
    
    // 年間削減金額合計
    annual_savings = basic_reduction + usage_reduction + inspection_cost;
}

// 投資回収期間（年）
payback_period = 0;
if (annual_savings > 0) {
    payback_period = investment_cost / annual_savings;
    payback_period = payback_period.round(2);
}

info "投資回収期間: " + payback_period + "年";
```

---

### 5. CO2削減量の計算

```deluge
// 削減電力量（kWh）
reduced_power_kwh = 108089; // 例

// CO2換算係数
co2_factor = 0.00048; // kg-CO2/kWh

// CO2削減量（kg）
co2_reduction = reduced_power_kwh * co2_factor;
co2_reduction = co2_reduction.round(1);

info "年間CO2削減量: " + co2_reduction + " kg";
```

---

## 🔄 データ連携

### 6. 顧客削除時のカスケード削除

**トリガー**: Customers Formの削除前（On Delete）

```deluge
// 削除確認
confirm_delete = input.confirm("この顧客を削除すると、関連するエアコン機器、測定データ、帳票もすべて削除されます。本当に削除しますか？");

if (confirm_delete == true) {
    customer_id = input.ID;
    
    // 関連エアコン機器を削除
    air_conditioners = Air_Conditioners[Customer == customer_id];
    for each ac in air_conditioners {
        // エアコンに紐付く測定データも削除
        measurements = Measurements[Air_Conditioner == ac.ID];
        for each measure in measurements {
            delete from Measurements[ID == measure.ID];
        }
        
        // エアコン削除
        delete from Air_Conditioners[ID == ac.ID];
    }
    
    // 関連帳票を削除
    reports = Reports[Customer == customer_id];
    for each report in reports {
        delete from Reports[ID == report.ID];
    }
    
    info "顧客と関連データをすべて削除しました";
} else {
    cancel submit;
}
```

---

### 7. エアコン機器削除時の確認

**トリガー**: Air_Conditioners Formの削除前（On Delete）

```deluge
// 測定データの存在確認
ac_id = input.ID;
measurements = Measurements[Air_Conditioner == ac_id];

if (measurements.count() > 0) {
    confirm_delete = input.confirm("この機器には " + measurements.count() + " 件の測定データが登録されています。削除しますか？");
    
    if (confirm_delete == false) {
        cancel submit;
    }
}
```

---

## 📧 通知・アラート

### 8. 帳票作成時のメール通知

**トリガー**: Reports Formの追加時（On Add）

```deluge
// 顧客情報を取得
customer_id = input.Customer;
customer_info = Customers[ID == customer_id];

// 担当者のメールアドレス
to_email = customer_info.Email;

if (to_email != null && to_email != "") {
    // メール送信
    sendmail
    [
        from: zoho.adminuserid
        to: to_email
        subject: "【エアコンレトロフィットCRM】" + input.Report_Name + "が作成されました"
        message: "お客様各位\n\n" + 
                 input.Report_Type + "「" + input.Report_Name + "」が作成されました。\n\n" +
                 "ご確認をお願いいたします。\n\n" +
                 "作成日時: " + input.Created_Time.toString("yyyy-MM-dd HH:mm") + "\n" +
                 "作成者: " + input.Created_By + "\n\n" +
                 "エアコンレトロフィットCRMシステム"
    ]
}
```

---

## 🔍 検索・フィルター

### 9. 複合検索の実装

**カスタム関数**: 顧客検索

```deluge
// 検索パラメータ
search_keyword = ""; // 検索キーワード
power_company_filter = ""; // 電力会社フィルター
contract_type_filter = ""; // 契約種別フィルター

// 条件を動的に構築
criteria_list = List();

if (search_keyword != "") {
    criteria_list.add("(Name.contains('" + search_keyword + "') || Facility_Name.contains('" + search_keyword + "') || Power_Company.contains('" + search_keyword + "'))");
}

if (power_company_filter != "") {
    criteria_list.add("Power_Company == '" + power_company_filter + "'");
}

if (contract_type_filter != "") {
    criteria_list.add("Power_Contract_Type == '" + contract_type_filter + "'");
}

// 条件を結合
if (criteria_list.size() > 0) {
    criteria = criteria_list.toString(" && ");
    customers = Customers[eval(criteria)];
} else {
    customers = Customers[ID > 0]; // 全件
}

return customers;
```

---

## 📈 統計・集計

### 10. ダッシュボード統計の計算

**カスタム関数**: getDashboardStats

```deluge
stats = Map();

// 総顧客数
total_customers = Customers.count();
stats.put("totalCustomers", total_customers);

// 総エアコン数
total_acs = Air_Conditioners.count();
stats.put("totalAirConditioners", total_acs);

// 総測定データ数
total_measurements = Measurements.count();
stats.put("totalMeasurements", total_measurements);

// 総帳票数
total_reports = Reports.count();
stats.put("totalReports", total_reports);

// 帳票種別ごとのカウント
report_types = {"現状分析試算", "空調仕様試算", "見積書", "提案原案", "お客様ご提案"};
report_counts = Map();

for each type in report_types {
    count = Reports[Report_Type == type].count();
    report_counts.put(type, count);
}

stats.put("reportCounts", report_counts);

// メーカー別エアコン数
manufacturers = Air_Conditioners.distinct("Manufacturer");
manufacturer_stats = List();

for each manufacturer in manufacturers {
    if (manufacturer != null && manufacturer != "") {
        count = Air_Conditioners[Manufacturer == manufacturer].count();
        manufacturer_stats.add({"manufacturer": manufacturer, "count": count});
    }
}

stats.put("manufacturerStats", manufacturer_stats);

return stats;
```

---

## 🛠️ ユーティリティ関数

### 11. 日本円フォーマット

```deluge
// 数値を日本円表記に変換
void formatCurrency(amount)
{
    if (amount == null) {
        return "¥0";
    }
    
    // カンマ区切り
    formatted = amount.round(0).toString();
    
    // 正規表現でカンマ挿入（Deluge Scriptでは限定的）
    // 代替: 文字列操作
    
    return "¥" + formatted;
}

// 使用例
price = 10487024;
formatted_price = formatCurrency(price);
info formatted_price; // ¥10487024
```

---

### 12. 小数点丸め処理

```deluge
// 小数点第n位で四捨五入
decimal roundDecimal(value, places)
{
    if (value == null) {
        return 0;
    }
    
    multiplier = pow(10, places);
    rounded = (value * multiplier).round(0) / multiplier;
    
    return rounded;
}

// 使用例
co2_reduction = 51.8827;
rounded = roundDecimal(co2_reduction, 1);
info rounded; // 51.9
```

---

## 🎨 PDF生成（PageDraw使用）

### 13. 帳票PDFの生成

```deluge
// PageDrawテンプレートを使用してPDF生成
report_id = input.ID;
report_info = Reports[ID == report_id];

// テンプレートID（事前に作成）
template_id = "空調仕様試算テンプレート";

// データマッピング
pdf_data = Map();
pdf_data.put("顧客名", report_info.Customer.Name);
pdf_data.put("施設名", report_info.Customer.Facility_Name);
pdf_data.put("作成日", zoho.currentdate.toString("yyyy年MM月dd日"));

// Report_DataをJSON解析
report_data = report_info.Report_Data.toMap();
pdf_data.put("総台数", report_data.get("totalUnits"));
pdf_data.put("年間使用量", report_data.get("annualUsage"));

// PDF生成
pdf_file = zoho.writer.mergeAndDownload(template_id, pdf_data, "pdf");

// ダウンロードリンクを返す
openUrl(pdf_file, "same window");
```

---

## 次のステップ

- `04_帳票テンプレート設計.md` - 各帳票の詳細レイアウト
- `05_実装手順書.md` - ステップバイステップの構築ガイド
