# エアコンレトロフィットCRM 完全コード集 Part4

## 5. フロントエンド JavaScript（public/static/app.js）

### 5.1 概要
- **ファイルサイズ**: 2,650行
- **役割**: 顧客管理、エアコン機器管理、測定データ管理、帳票生成のフロントエンドロジック
- **主要技術**: Vanilla JavaScript、Axios（HTTP通信）、Chart.js（グラフ表示）

### 5.2 グローバル変数
```javascript
// 認証・セッション管理
let currentUser = null;
let currentCustomerId = null;

// チャート管理
let manufacturerChart = null;
let reductionRateChart = null;

// データキャッシュ（検索・フィルタリング用）
let allCustomers = [];        // 全顧客データ
let allAirConditioners = [];  // 全エアコンデータ

// マスターデータ
const MANUFACTURERS = [
  'パナソニック株式会社',
  'ダイキン工業株式会社',
  '三菱電機株式会社',
  '日立ジョンソンコントロールズ空調株式会社',
  '東芝キヤリア株式会社',
  'シャープ株式会社',
  '富士通ゼネラル株式会社'
];
```

### 5.3 主要関数リスト（50関数以上）

#### 認証・セッション管理
```javascript
function login()                    // ログイン処理
function logout()                   // ログアウト処理
function hideAllSections()          // 全セクション非表示
```

#### ダッシュボード・画面遷移
```javascript
function showDashboard()            // ダッシュボード表示
function showCustomers()            // 顧客一覧表示
function showCustomerForm()         // 顧客登録フォーム表示
function showCustomerDetail(id)     // 顧客詳細表示
function showAirConditionerForm()   // エアコン登録フォーム表示
function backToCustomerDetail()     // 顧客詳細に戻る
function showMeasurements()         // 測定データ一覧表示
function showMeasurementForm()      // 測定フォーム表示
function showStatistics()           // 統計分析表示
function showReportMenu()           // 帳票メニュー表示
function closeReportMenu()          // 帳票メニュー閉じる
function closeModal(event)          // モーダル閉じる
```

#### 顧客管理（検索・フィルタリング機能付き）
```javascript
// 基本CRUD操作
async function loadCustomers()                    // 顧客一覧取得
async function saveCustomer()                     // 顧客登録・更新
async function deleteCustomer(id)                 // 顧客削除

// 検索・フィルタリング（新機能）
async function loadCustomersWithSearch()          // 検索機能付き顧客一覧取得
function renderCustomers(customers)               // 顧客一覧レンダリング
function filterCustomers()                        // 顧客フィルタリング実行
function populateCustomerFilters()                // フィルター選択肢生成
function clearCustomerFilters()                   // フィルタークリア

// 詳細・統計
async function loadCustomerDetail(id)             // 顧客詳細取得
async function loadCustomerStatistics(id)         // 顧客統計取得
```

#### エアコン機器管理（検索・フィルタリング機能付き）
```javascript
// 基本CRUD操作
async function loadAirConditioners(customerId)    // エアコン一覧取得
async function saveAirConditioner()               // エアコン登録・更新
async function deleteAirConditioner(id)           // エアコン削除

// 検索・フィルタリング（新機能）
async function showAllAirConditionersWithSearch() // 検索機能付きエアコン一覧表示
function renderAirConditioners(airConditioners)   // エアコン一覧レンダリング
function filterAirConditioners()                  // エアコンフィルタリング実行
function populateAirConditionerFilters()          // フィルター選択肢生成
function clearAirConditionerFilters()             // フィルタークリア

// 詳細
async function showAirConditionerDetails(id)      // エアコン詳細表示
```

#### 測定データ管理
```javascript
async function loadMeasurements(acId)             // 測定データ一覧取得
async function saveMeasurement(number)            // 測定データ保存
async function deleteMeasurement(id)              // 測定データ削除
async function loadMeasurementDetail(id)          // 測定データ詳細取得

// 計算・入力補助
function calculateAverage(prefix, fieldName, count = 10)  // 平均値計算
function clearMeasurementFormBefore()             // 測定前データクリア
function clearMeasurementFormAfter()              // 測定後データクリア
function clearCustomerForm()                      // 顧客フォームクリア
```

#### 帳票生成・管理
```javascript
// データ生成
function generateCurrentAnalysisData(customer, airConditioners)   
  // 現状分析データ生成
function generateSpecCalculationData(customer, airConditioners, currentAnalysisData)  
  // 空調仕様試算データ生成
function generateCustomerProposalData(customer, airConditioners, specCalculation)     
  // 顧客向け提案書データ生成

// 帳票操作
async function generateReport(reportType, customerId)  // 帳票生成
async function loadReports(customerId)                 // 帳票一覧取得
async function deleteReport(reportId)                  // 帳票削除
async function editReport(reportId)                    // 帳票編集
async function printReport(reportId)                   // 帳票印刷
function getReportName(reportType)                     // 帳票名取得
```

#### グラフ・統計表示
```javascript
function renderManufacturerChart(data)            // メーカー別削減率チャート
function renderReductionRateChart(data)           // 削減率分布チャート
```

### 5.4 重要な機能の実装例

#### 5.4.1 検索機能（顧客管理）
```javascript
// グローバルキャッシュ
let allCustomers = [];

// 検索機能付き読み込み
async function loadCustomersWithSearch() {
  try {
    const response = await axios.get('/api/customers');
    allCustomers = response.data.customers || [];
    
    // フィルター選択肢を生成
    populateCustomerFilters();
    
    // 全顧客を表示
    renderCustomers(allCustomers);
  } catch (error) {
    console.error('顧客一覧の取得に失敗:', error);
  }
}

// フィルター選択肢生成
function populateCustomerFilters() {
  const powerCompanies = [...new Set(allCustomers.map(c => c.power_company).filter(Boolean))];
  const contractTypes = [...new Set(allCustomers.map(c => c.power_contract_type).filter(Boolean))];
  
  // 電力会社セレクトボックス
  const powerCompanySelect = document.getElementById('customer-power-company-filter');
  if (powerCompanySelect) {
    powerCompanySelect.innerHTML = '<option value="">すべて</option>';
    powerCompanies.forEach(company => {
      const option = document.createElement('option');
      option.value = company;
      option.textContent = company;
      powerCompanySelect.appendChild(option);
    });
  }
  
  // 契約種別セレクトボックス
  const contractTypeSelect = document.getElementById('customer-contract-type-filter');
  if (contractTypeSelect) {
    contractTypeSelect.innerHTML = '<option value="">すべて</option>';
    contractTypes.forEach(type => {
      const option = document.createElement('option');
      option.value = type;
      option.textContent = type;
      contractTypeSelect.appendChild(option);
    });
  }
}

// リアルタイムフィルタリング
function filterCustomers() {
  const searchTerm = document.getElementById('customer-search')?.value.toLowerCase() || '';
  const powerCompanyFilter = document.getElementById('customer-power-company-filter')?.value || '';
  const contractTypeFilter = document.getElementById('customer-contract-type-filter')?.value || '';
  
  const filtered = allCustomers.filter(customer => {
    const name = (customer.name || customer.customer_name || '').toLowerCase();
    const facilityName = (customer.facility_name || '').toLowerCase();
    const powerCompany = customer.power_company || '';
    const contractType = customer.power_contract_type || '';
    
    // 検索語でフィルタ
    const matchesSearch = searchTerm === '' || 
      name.includes(searchTerm) || 
      facilityName.includes(searchTerm) ||
      powerCompany.toLowerCase().includes(searchTerm);
    
    // 電力会社でフィルタ
    const matchesPowerCompany = powerCompanyFilter === '' || powerCompany === powerCompanyFilter;
    
    // 契約種別でフィルタ
    const matchesContractType = contractTypeFilter === '' || contractType === contractTypeFilter;
    
    return matchesSearch && matchesPowerCompany && matchesContractType;
  });
  
  renderCustomers(filtered);
}

// レンダリング
function renderCustomers(customers) {
  const tbody = document.getElementById('customers-table-body');
  
  if (!tbody) return;
  
  if (customers.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-6 py-12 text-center text-gray-500">
          <i class="fas fa-info-circle text-4xl mb-4 text-gray-300"></i>
          <p class="text-lg">該当する顧客が見つかりません</p>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = customers.map(customer => `
    <tr class="hover:bg-gray-50">
      <td class="px-6 py-4 border-b">${customer.name || customer.customer_name || '-'}</td>
      <td class="px-6 py-4 border-b">${customer.facility_name || '-'}</td>
      <td class="px-6 py-4 border-b">${customer.power_company || '-'}</td>
      <td class="px-6 py-4 border-b">
        ${new Date(customer.created_at).toLocaleDateString('ja-JP')}
      </td>
      <td class="px-6 py-4 border-b">
        <button onclick="showCustomerDetail(${customer.id})" 
                class="bg-blue-600 text-white px-4 py-1 rounded hover:bg-blue-700 mr-2">
          詳細
        </button>
        <button onclick="deleteCustomer(${customer.id})" 
                class="bg-red-600 text-white px-4 py-1 rounded hover:bg-red-700">
          削除
        </button>
      </td>
    </tr>
  `).join('');
}
```

#### 5.4.2 検索機能（エアコン機器一覧）
```javascript
// グローバルキャッシュ
let allAirConditioners = [];

// 検索機能付き読み込み
async function showAllAirConditionersWithSearch() {
  hideAllSections();
  document.getElementById('all-air-conditioners').classList.remove('hidden');
  
  try {
    const response = await axios.get('/api/air-conditioners/all');
    allAirConditioners = response.data.air_conditioners || [];
    
    // フィルター選択肢を生成
    populateAirConditionerFilters();
    
    // 全エアコンを表示
    renderAirConditioners(allAirConditioners);
  } catch (error) {
    console.error('エアコン機器一覧取得エラー:', error);
    alert('エアコン機器一覧の取得に失敗しました');
  }
}

// フィルター選択肢生成
function populateAirConditionerFilters() {
  const manufacturers = [...new Set(allAirConditioners.map(ac => ac.manufacturer).filter(Boolean))];
  const refrigerantTypes = [...new Set(allAirConditioners.map(ac => ac.refrigerant_type).filter(Boolean))];
  const locations = [...new Set(allAirConditioners.map(ac => ac.location || ac.ac_location).filter(Boolean))];
  
  // メーカーセレクトボックス
  const manufacturerSelect = document.getElementById('ac-manufacturer-filter');
  if (manufacturerSelect) {
    manufacturerSelect.innerHTML = '<option value="">すべて</option>';
    manufacturers.forEach(mfr => {
      const option = document.createElement('option');
      option.value = mfr;
      option.textContent = mfr;
      manufacturerSelect.appendChild(option);
    });
  }
  
  // 冷媒タイプセレクトボックス
  const refrigerantSelect = document.getElementById('ac-refrigerant-filter');
  if (refrigerantSelect) {
    refrigerantSelect.innerHTML = '<option value="">すべて</option>';
    refrigerantTypes.forEach(type => {
      const option = document.createElement('option');
      option.value = type;
      option.textContent = type;
      refrigerantSelect.appendChild(option);
    });
  }
  
  // 設置場所セレクトボックス
  const locationSelect = document.getElementById('ac-location-filter');
  if (locationSelect) {
    locationSelect.innerHTML = '<option value="">すべて</option>';
    locations.forEach(loc => {
      const option = document.createElement('option');
      option.value = loc;
      option.textContent = loc;
      locationSelect.appendChild(option);
    });
  }
}

// リアルタイムフィルタリング
function filterAirConditioners() {
  const searchTerm = document.getElementById('ac-search')?.value.toLowerCase() || '';
  const manufacturerFilter = document.getElementById('ac-manufacturer-filter')?.value || '';
  const refrigerantFilter = document.getElementById('ac-refrigerant-filter')?.value || '';
  const locationFilter = document.getElementById('ac-location-filter')?.value || '';
  
  const filtered = allAirConditioners.filter(ac => {
    const manufacturer = (ac.manufacturer || '').toLowerCase();
    const model = (ac.model || '').toLowerCase();
    const location = (ac.location || ac.ac_location || '').toLowerCase();
    const customerName = (ac.customer_name || '').toLowerCase();
    const refrigerant = ac.refrigerant_type || '';
    const acLocation = (ac.location || ac.ac_location || '');
    
    // 検索語でフィルタ
    const matchesSearch = searchTerm === '' ||
      manufacturer.includes(searchTerm) ||
      model.includes(searchTerm) ||
      location.includes(searchTerm) ||
      customerName.includes(searchTerm);
    
    // メーカーでフィルタ
    const matchesManufacturer = manufacturerFilter === '' || ac.manufacturer === manufacturerFilter;
    
    // 冷媒タイプでフィルタ
    const matchesRefrigerant = refrigerantFilter === '' || refrigerant === refrigerantFilter;
    
    // 設置場所でフィルタ
    const matchesLocation = locationFilter === '' || acLocation === locationFilter;
    
    return matchesSearch && matchesManufacturer && matchesRefrigerant && matchesLocation;
  });
  
  renderAirConditioners(filtered);
}

// レンダリング
function renderAirConditioners(airConditioners) {
  const container = document.getElementById('all-air-conditioners-list');
  
  if (!container) return;
  
  if (airConditioners.length === 0) {
    container.innerHTML = `
      <div class="bg-yellow-50 border-l-4 border-yellow-400 p-4 my-4">
        <div class="flex">
          <div class="flex-shrink-0">
            <i class="fas fa-info-circle text-yellow-400 text-xl"></i>
          </div>
          <div class="ml-3">
            <p class="text-sm text-yellow-700">該当するエアコン機器が見つかりません</p>
          </div>
        </div>
      </div>
    `;
    return;
  }
  
  // テーブル形式で表示
  container.innerHTML = `
    <div class="overflow-x-auto">
      <table class="min-w-full bg-white border">
        <thead class="bg-gray-100">
          <tr>
            <th class="px-6 py-3 border-b text-left">顧客名</th>
            <th class="px-6 py-3 border-b text-left">設置場所</th>
            <th class="px-6 py-3 border-b text-left">メーカー</th>
            <th class="px-6 py-3 border-b text-left">型番</th>
            <th class="px-6 py-3 border-b text-left">定格電力（冷房）</th>
            <th class="px-6 py-3 border-b text-left">台数</th>
            <th class="px-6 py-3 border-b text-left">操作</th>
          </tr>
        </thead>
        <tbody>
          ${airConditioners.map(ac => `
            <tr class="hover:bg-gray-50">
              <td class="px-6 py-4 border-b">${ac.customer_name || '-'}</td>
              <td class="px-6 py-4 border-b">${ac.location || ac.ac_location || '-'}</td>
              <td class="px-6 py-4 border-b">${ac.manufacturer}</td>
              <td class="px-6 py-4 border-b">${ac.model}</td>
              <td class="px-6 py-4 border-b">${ac.rated_power_cooling || '-'} kW</td>
              <td class="px-6 py-4 border-b">${ac.unit_count}台</td>
              <td class="px-6 py-4 border-b">
                <button onclick="showAirConditionerDetails(${ac.id})" 
                        class="bg-blue-600 text-white px-4 py-1 rounded hover:bg-blue-700">
                  詳細
                </button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}
```

#### 5.4.3 帳票データ生成（現状分析）
```javascript
function generateCurrentAnalysisData(customer, airConditioners) {
  // 12ヶ月のサンプルデータ生成
  const months = [];
  const monthlyUsage = [];
  const startDate = new Date(2024, 9); // 2024年10月
  
  for (let i = 0; i < 12; i++) {
    const date = new Date(startDate);
    date.setMonth(startDate.getMonth() + i);
    months.push(`${date.getFullYear()}/${date.getMonth() + 1}`);
    
    // ランダムな使用電力量（実データに置き換え可能）
    monthlyUsage.push(Math.floor(50000 + Math.random() * 20000));
  }
  
  // 最小・最大月の特定
  const minUsage = Math.min(...monthlyUsage);
  const maxUsage = Math.max(...monthlyUsage);
  const minMonth = months[monthlyUsage.indexOf(minUsage)];
  const maxMonth = months[monthlyUsage.indexOf(maxUsage)];
  
  // 空調割合推定
  const acRatio = ((maxUsage - minUsage) / maxUsage * 100).toFixed(1);
  
  return {
    customer: customer.name,
    facilityName: customer.facility_name,
    address: customer.address,
    startMonth: months[0],
    endMonth: months[11],
    months: months,
    powerUnitPrice: customer.power_unit_price || 30.0,
    contractPower: customer.demand_charge || 0,
    monthlyBasicCharge: customer.monthly_basic_charge || 0,
    acCorrectionRate: 30.0,
    co2EmissionFactor: 0.000434,
    energySavingPrice: 0.00,
    rate2: {
      monthlyUsage: monthlyUsage,
      totalUsage: monthlyUsage.reduce((a, b) => a + b, 0),
      minUsage: minUsage,
      maxUsage: maxUsage,
      minMonth: minMonth,
      maxMonth: maxMonth,
      acRatio: parseFloat(acRatio)
    }
  };
}
```

### 5.5 ファイル構成のポイント
- **モジュール化**: 各機能ごとに関数を分離
- **データキャッシュ**: 検索・フィルタリングのためにグローバル変数を使用
- **イベント駆動**: ユーザー操作に応じて適切な関数を呼び出し
- **エラーハンドリング**: try-catchとconsole.errorでエラーを記録
- **レスポンシブ対応**: Tailwind CSSクラスで画面サイズに対応

---

**Part4完了**
- フロントエンドJavaScript概要（2,650行）
- 50以上の主要関数リスト
- 検索・フィルタリング機能の実装詳細
- 帳票データ生成ロジック

次はPart5（メインアプリケーション - バックエンドルート概要）を作成します。
