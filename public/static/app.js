// グローバル状態
let currentUser = null;
let currentCustomerId = null;
let manufacturerChart = null;
let reductionRateChart = null;
let allOrganizations = []; // 全組織リスト

// Axios インターセプター：すべてのリクエストにユーザー情報ヘッダーを追加
axios.interceptors.request.use(config => {
    if (currentUser) {
        config.headers['X-User-Id'] = currentUser.id;
        config.headers['X-User-Role'] = currentUser.role_name || '';
        config.headers['X-User-Role-Id'] = currentUser.role_id || '';
    }
    return config;
}, error => {
    return Promise.reject(error);
});

// メーカー一覧
const MANUFACTURERS = [
    'ダイキン工業株式会社',
    '三菱電機株式会社',
    'パナソニック株式会社',
    '東芝キャリア株式会社',
    '日立ジョンソンコントロールズ空調株式会社',
    '三菱重工サーマルシステムズ株式会社'
];

// ページ読み込み時
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded');
    
    // ログインボタンのイベントリスナー
    const loginButton = document.getElementById('login-button');
    if (loginButton) {
        console.log('Login button found, adding event listener');
        loginButton.addEventListener('click', login);
    } else {
        console.error('Login button not found!');
    }
    
    // Enterキーでログイン
    const passwordInput = document.getElementById('password');
    if (passwordInput) {
        passwordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                login();
            }
        });
    }
    
    // セッションストレージからユーザー情報を取得
    const user = sessionStorage.getItem('user');
    if (user) {
        currentUser = JSON.parse(user);
        showDashboard();
    }
});

// ============================================
// 認証関連
// ============================================

async function login() {
    console.log('login() function called');
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    console.log('Username:', username, 'Password:', password);
    
    try {
        console.log('Sending login request...');
        const response = await axios.post('/api/auth/login', { username, password });
        console.log('Login response:', response.data);
        
        if (response.data.success) {
            currentUser = response.data.user;
            sessionStorage.setItem('user', JSON.stringify(currentUser));
            localStorage.setItem('user', JSON.stringify(currentUser)); // マニュアル用
            console.log('Login successful, calling showDashboard()');
            showDashboard();
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('ログインに失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

function logout() {
    currentUser = null;
    sessionStorage.removeItem('user');
    localStorage.removeItem('user'); // マニュアル用
    hideAllSections();
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('nav-links').classList.add('hidden');
}

// ============================================
// 画面制御
// ============================================

function hideAllSections() {
    const sections = [
        'login-form', 'dashboard', 'customers-list', 'customer-form', 
        'customer-detail', 'ac-form', 'measurements-list', 'measurement-form',
        'measurement-form-before', 'measurement-form-after',
        'statistics', 'all-airconditioners-list', 'ac-detail', 'all-air-conditioners'
    ];
    sections.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
}

function showDashboard() {
    console.log('showDashboard() called, currentUser:', currentUser);
    if (!currentUser) {
        console.error('No currentUser, returning');
        return;
    }
    
    console.log('Hiding all sections...');
    hideAllSections();
    console.log('Showing dashboard and nav-links...');
    document.getElementById('dashboard').classList.remove('hidden');
    document.getElementById('nav-links').classList.remove('hidden');
    console.log('Loading dashboard data...');
    loadDashboardData();
}

function showCustomers() {
    hideAllSections();
    document.getElementById('customers-list').classList.remove('hidden');
    loadOrganizations(); // 組織一覧を読み込み
    loadCustomers();
}

function showCustomerForm() {
    hideAllSections();
    document.getElementById('customer-form').classList.remove('hidden');
    loadOrganizations().then(() => {
        populateOrganizationSelect();
        clearCustomerForm();
    });
}

// 組織セレクトボックスにオプションを追加
function populateOrganizationSelect() {
    const select = document.getElementById('customer-organization');
    if (!select) return;
    
    select.innerHTML = '<option value="">選択してください</option>';
    
    // 権限に基づいて表示する組織をフィルタ
    let organizationsToShow = allOrganizations;
    
    // can_view_all_dataが0の場合は自分の組織のみ表示
    if (currentUser && currentUser.permissions && !currentUser.permissions.can_view_all_data) {
        const userOrgIds = (currentUser.organizations || []).map(org => org.id);
        organizationsToShow = allOrganizations.filter(org => userOrgIds.includes(org.id));
    }
    
    organizationsToShow.forEach(org => {
        const option = document.createElement('option');
        option.value = org.id;
        option.textContent = org.name;
        select.appendChild(option);
    });
    
    // 新規登録時: ユーザーの組織が1つしかない場合は自動選択
    if (!document.getElementById('customer-edit-id').value && organizationsToShow.length === 1) {
        select.value = organizationsToShow[0].id;
    }
}

function showCustomerDetail(customerId) {
    currentCustomerId = customerId;
    hideAllSections();
    document.getElementById('customer-detail').classList.remove('hidden');
    loadCustomerDetail(customerId);
}

function showAirConditionerForm() {
    if (!currentCustomerId) {
        alert('顧客を選択してください');
        return;
    }
    hideAllSections();
    document.getElementById('ac-form').classList.remove('hidden');
    
    // フォームをクリア（新規登録モード）
    document.getElementById('ac-form-title').innerHTML = '<i class="fas fa-wind mr-2"></i>エアコン機器登録';
    document.getElementById('ac-edit-id').value = '';
    document.getElementById('ac-unit-number').value = '';
    document.getElementById('ac-outdoor-location').value = '';
    document.getElementById('ac-location').value = '';
    document.getElementById('ac-manufacturer').value = '';
    document.getElementById('ac-model').value = '';
    document.getElementById('ac-cooling-power').value = '';
    document.getElementById('ac-heating-power').value = '';
    document.getElementById('ac-unit-count').value = '1';
    document.getElementById('ac-compressor-rate').value = '0.35';
    document.getElementById('ac-refrigerant-type').value = '';
    document.getElementById('ac-refrigerant-amount').value = '';
    document.getElementById('ac-additional-refrigerant').value = '';
    document.getElementById('ac-cooling-hours').value = '16';
    document.getElementById('ac-cooling-days').value = '26';
    document.getElementById('ac-cooling-months').value = '5';
}

function backToCustomerDetail() {
    if (currentCustomerId) {
        showCustomerDetail(currentCustomerId);
    } else {
        showCustomers();
    }
}

function showMeasurements() {
    hideAllSections();
    document.getElementById('measurements-list').classList.remove('hidden');
    loadMeasurements();
}

// ============================================
// エアコン機器一覧機能
// ============================================


async function showAirConditionerDetail(acId, hasBefore, hasAfter) {
    try {
        const response = await axios.get(`/api/airconditioners/${acId}`);
        const ac = response.data;
        
        hideAllSections();
        document.getElementById('ac-detail').classList.remove('hidden');
        
        // 基本情報を表示
        document.getElementById('ac-customer-name').textContent = ac.customer_name || '-';
        document.getElementById('ac-organization-name').textContent = ac.organization_name || '-';
        document.getElementById('ac-location').textContent = ac.location || '-';
        document.getElementById('ac-manufacturer').textContent = ac.manufacturer || '-';
        document.getElementById('ac-outdoor-model').textContent = ac.outdoor_unit_model || '-';
        document.getElementById('ac-indoor-model').textContent = ac.indoor_unit_model || '-';
        document.getElementById('ac-manufacture-year').textContent = ac.manufacture_year || '-';
        document.getElementById('ac-cooling-capacity').textContent = ac.cooling_capacity ? ac.cooling_capacity + ' kW' : '-';
        document.getElementById('ac-heating-capacity').textContent = ac.heating_capacity ? ac.heating_capacity + ' kW' : '-';
        
        // 測定データボタンを表示
        const buttonsContainer = document.getElementById('ac-measurements-buttons');
        if (hasBefore || hasAfter) {
            let buttons = '<div class="flex gap-4">';
            if (hasBefore) {
                buttons += `
                    <button onclick="viewMeasurement(${acId}, 'before')" class="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700">
                        <i class="fas fa-clipboard-check mr-2"></i>交換前測定データ
                    </button>
                `;
            }
            if (hasAfter) {
                buttons += `
                    <button onclick="viewMeasurement(${acId}, 'after')" class="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700">
                        <i class="fas fa-clipboard-check mr-2"></i>交換後測定データ
                    </button>
                `;
            }
            // 両方ある場合は比較ボタンも表示
            if (hasBefore && hasAfter) {
                buttons += `
                    <button onclick="compareMeasurements(${acId})" class="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-exchange-alt mr-2"></i>測定ステータス比較
                    </button>
                `;
            }
            buttons += '</div>';
            buttonsContainer.innerHTML = buttons;
        } else {
            buttonsContainer.innerHTML = '<p class="text-gray-500">測定データがありません</p>';
        }
    } catch (error) {
        console.error('エアコン機器詳細取得エラー:', error);
        alert('エアコン機器詳細の取得に失敗しました');
    }
}

function showMeasurementForm() {
    hideAllSections();
    document.getElementById('measurement-form').classList.remove('hidden');
    loadCustomersForMeasurement();
}

// 測定開始（顧客とエアコンを自動設定）
// 測定データ比較表示（交換前後）- 完全版
async function compareMeasurements(acId) {
    try {
        const beforeResponse = await axios.get(`/api/measurements/ac/${acId}/before`);
        const afterResponse = await axios.get(`/api/measurements/ac/${acId}/after`);
        
        // エアコン情報を取得（削減率取得のため）
        const acResponse = await axios.get(`/api/air-conditioners/${acId}`);
        const acData = acResponse.data;
        
        const beforeData = beforeResponse.data;
        const afterData = afterResponse.data;
        
        // 室外機データ10回分を生成（周波数とアンペアを横並びで表示）
        let outdoorUnitsRows = '';
        for (let i = 1; i <= 10; i++) {
            const beforeFreq = beforeData[`outdoor_freq_${i}_before`];
            const beforeAmp = beforeData[`outdoor_amp_${i}_before`];
            const afterFreq = afterData[`outdoor_freq_${i}_after`];
            const afterAmp = afterData[`outdoor_amp_${i}_after`];
            
            if (beforeFreq || beforeAmp || afterFreq || afterAmp) {
                outdoorUnitsRows += `
                    <tr>
                        <td class="border border-gray-300 px-3 py-2 font-semibold">室外機${i}</td>
                        <td class="border border-gray-300 px-2 py-2">
                            <div class="grid grid-cols-2 gap-2 text-sm">
                                <div><span class="font-medium">Hz:</span> ${beforeFreq || '-'}</div>
                                <div><span class="font-medium">A:</span> ${beforeAmp || '-'}</div>
                            </div>
                        </td>
                        <td class="border border-gray-300 px-2 py-2">
                            <div class="grid grid-cols-2 gap-2 text-sm">
                                <div><span class="font-medium">Hz:</span> ${afterFreq || '-'}</div>
                                <div><span class="font-medium">A:</span> ${afterAmp || '-'}</div>
                            </div>
                        </td>
                        <td class="border border-gray-300 px-2 py-2">
                            <div class="grid grid-cols-2 gap-2 text-sm font-bold">
                                <div>${calculateDiff(afterFreq, beforeFreq)}</div>
                                <div class="${calculateDiffClass(afterAmp, beforeAmp)}">${calculateDiff(afterAmp, beforeAmp)}</div>
                            </div>
                        </td>
                    </tr>
                `;
            }
        }
        
        // 比較モーダルの内容を作成
        const content = `
            <div id="measurement-modal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onclick="event.target.id === 'measurement-modal' && closeComparisonModal()">
                <div class="bg-white rounded-lg shadow-xl max-w-7xl max-h-[95vh] overflow-y-auto p-6 w-full mx-4" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center mb-6 no-print">
                        <h3 class="text-3xl font-bold text-blue-700">
                            <i class="fas fa-exchange-alt mr-2"></i>測定ステータス比較
                        </h3>
                        <div class="flex gap-2">
                            <button onclick="window.print()" class="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
                                <i class="fas fa-print mr-2"></i>印刷
                            </button>
                            <button onclick="closeComparisonModal()" class="text-gray-500 hover:text-gray-700">
                                <i class="fas fa-times text-3xl"></i>
                            </button>
                        </div>
                    </div>
                    <div class="print-only mb-4">
                        <h2 class="text-2xl font-bold text-center">測定ステータス比較表</h2>
                    </div>
                    
                    <!-- 比較テーブル -->
                    <div class="overflow-x-auto">
                        <table class="min-w-full border-collapse border border-gray-300 text-sm">
                            <thead>
                                <tr class="bg-gray-200">
                                    <th class="border border-gray-300 px-4 py-2 text-left font-bold">測定項目</th>
                                    <th class="border border-gray-300 px-4 py-2 text-center font-bold bg-green-100">交換前</th>
                                    <th class="border border-gray-300 px-4 py-2 text-center font-bold bg-purple-100">交換後</th>
                                    <th class="border border-gray-300 px-4 py-2 text-center font-bold bg-blue-100">差分</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- 基本情報 -->
                                <tr class="bg-gray-100">
                                    <td colspan="4" class="border border-gray-300 px-4 py-2 font-bold text-lg">基本情報</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">測定日</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.measurement_date || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.measurement_date || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">測定者</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.measurer_name || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.measurer_name || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">メーカー</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.manufacturer || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.manufacturer || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">室外機型番</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.outdoor_unit_model || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.outdoor_unit_model || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">フロンガス種類</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.refrigerant_type || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.refrigerant_type || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">フロンガス回収量（kg）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.refrigerant_recovery_amount || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.refrigerant_recovery_amount || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">自然冷媒種類</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.natural_refrigerant_type || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.natural_refrigerant_type || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">自然冷媒封入量（kg）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.natural_refrigerant_amount || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.natural_refrigerant_amount || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">封入率（%）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.filling_rate || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.filling_rate || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                
                                <!-- 室内機データ -->
                                <tr class="bg-gray-100">
                                    <td colspan="4" class="border border-gray-300 px-4 py-2 font-bold text-lg">室内機データ</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">吸込温度（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.indoor_intake_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.indoor_intake_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.indoor_intake_temp_after, beforeData.indoor_intake_temp_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">吐出温度（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.indoor_discharge_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.indoor_discharge_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.indoor_discharge_temp_after, beforeData.indoor_discharge_temp_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">外気温（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.outdoor_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.outdoor_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.outdoor_temp_after, beforeData.outdoor_temp_before)}
                                    </td>
                                </tr>
                                
                                <!-- 室外機データ（10回分） -->
                                <tr class="bg-gray-100">
                                    <td colspan="4" class="border border-gray-300 px-4 py-2 font-bold text-lg">室外機測定データ（10回分）</td>
                                </tr>
                                ${outdoorUnitsRows}
                                
                                <!-- 室外機平均値 -->
                                <tr class="bg-yellow-50">
                                    <td class="border border-gray-300 px-3 py-2 font-bold">室外機平均値</td>
                                    <td class="border border-gray-300 px-2 py-2">
                                        <div class="grid grid-cols-2 gap-2 text-sm font-bold">
                                            <div><span class="font-semibold">Hz:</span> ${beforeData.avg_outdoor_freq_before || '-'}</div>
                                            <div><span class="font-semibold">A:</span> ${beforeData.avg_outdoor_amp_before || '-'}</div>
                                        </div>
                                    </td>
                                    <td class="border border-gray-300 px-2 py-2">
                                        <div class="grid grid-cols-2 gap-2 text-sm font-bold">
                                            <div><span class="font-semibold">Hz:</span> ${afterData.avg_outdoor_freq_after || '-'}</div>
                                            <div><span class="font-semibold">A:</span> ${afterData.avg_outdoor_amp_after || '-'}</div>
                                        </div>
                                    </td>
                                    <td class="border border-gray-300 px-2 py-2">
                                        <div class="grid grid-cols-2 gap-2 text-sm font-bold">
                                            <div>${calculateDiff(afterData.avg_outdoor_freq_after, beforeData.avg_outdoor_freq_before)}</div>
                                            <div class="text-lg ${calculateDiffClass(afterData.avg_outdoor_amp_after, beforeData.avg_outdoor_amp_before)}">
                                                ${calculateDiff(afterData.avg_outdoor_amp_after, beforeData.avg_outdoor_amp_before, 'A')}
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                                
                                <!-- 冷媒温度・配管温度 -->
                                <tr class="bg-gray-100">
                                    <td colspan="4" class="border border-gray-300 px-4 py-2 font-bold text-lg">冷媒・配管データ</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">吐出冷媒温度（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.discharge_refrigerant_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.discharge_refrigerant_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.discharge_refrigerant_temp_after, beforeData.discharge_refrigerant_temp_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">吸入冷媒温度（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.intake_refrigerant_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.intake_refrigerant_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.intake_refrigerant_temp_after, beforeData.intake_refrigerant_temp_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">液管温度（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.liquid_pipe_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.liquid_pipe_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.liquid_pipe_temp_after, beforeData.liquid_pipe_temp_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">ガス管温度（℃）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.gas_pipe_temp_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.gas_pipe_temp_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.gas_pipe_temp_after, beforeData.gas_pipe_temp_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">運転圧力（高）（MPa）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.operation_pressure_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.operation_pressure_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.operation_pressure_after, beforeData.operation_pressure_before)}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">運転圧力（低）（MPa）</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.operation_pressure_low_before || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.operation_pressure_low_after || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center font-bold">
                                        ${calculateDiff(afterData.operation_pressure_low_after, beforeData.operation_pressure_low_before)}
                                    </td>
                                </tr>
                                
                                <!-- システム情報 -->
                                <tr class="bg-gray-100">
                                    <td colspan="4" class="border border-gray-300 px-4 py-2 font-bold text-lg">システム情報</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">切替システム</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.switch_system || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.switch_system || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">機器タイプ</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.equipment_type || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.equipment_type || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                <tr>
                                    <td class="border border-gray-300 px-4 py-2">備考</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${beforeData.notes || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">${afterData.notes || '-'}</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                </tr>
                                
                                <!-- 削減率（編集可能） -->
                                <tr class="bg-green-50">
                                    <td class="border border-gray-300 px-4 py-2 font-bold text-lg">アンペア削減率</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center text-gray-400">-</td>
                                    <td class="border border-gray-300 px-4 py-2 text-center">
                                        <div class="flex items-center justify-center gap-2">
                                            <input type="number" step="0.1" id="comp-ampere-reduction-rate" value="${acData.ampere_reduction_rate || calculateReductionRate(beforeData.avg_outdoor_amp_before, afterData.avg_outdoor_amp_after).replace('%', '')}" class="w-24 px-2 py-1 text-center border rounded font-bold text-xl text-green-600">
                                            <span class="font-bold text-xl text-green-600">%</span>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    
                    <div class="mt-6 flex justify-end gap-4 no-print">
                        <button onclick="saveComparisonData(${acId})" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>保存
                        </button>
                        <button onclick="closeComparisonModal()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            <i class="fas fa-times mr-2"></i>閉じる
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        // モーダルを表示
        document.body.insertAdjacentHTML('beforeend', content);
        
    } catch (error) {
        console.error('測定データ比較取得エラー:', error);
        alert('測定データの取得に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// 比較モーダルを閉じる専用関数
function closeComparisonModal() {
    const modal = document.getElementById('measurement-modal');
    if (modal) {
        modal.remove();
    }
}

// 比較データを保存（アンペア削減率のみ）
async function saveComparisonData(acId) {
    try {
        // アンペア削減率を取得
        const reductionRate = parseFloat(document.getElementById('comp-ampere-reduction-rate')?.value);
        
        if (isNaN(reductionRate)) {
            alert('アンペア削減率を正しく入力してください');
            return;
        }
        
        // エアコン情報を更新
        await axios.put(`/api/air-conditioners/${acId}`, {
            ampere_reduction_rate: reductionRate
        });
        
        alert('アンペア削減率を保存しました');
        closeComparisonModal();
        
        // ページをリロードして最新データを表示
        location.reload();
        
    } catch (error) {
        console.error('削減率保存エラー:', error);
        alert('保存に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// 差分計算ヘルパー関数
function calculateDiff(after, before, unit = '') {
    if (!after || !before) return '-';
    const diff = parseFloat(after) - parseFloat(before);
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff.toFixed(2)} ${unit}`;
}

// 差分のクラス（削減の場合は緑、増加の場合は赤）
function calculateDiffClass(after, before) {
    if (!after || !before) return '';
    const diff = parseFloat(after) - parseFloat(before);
    return diff < 0 ? 'text-green-600' : 'text-red-600';
}

// 削減率計算
function calculateReductionRate(before, after) {
    if (!before || !after) return '-';
    const rate = ((parseFloat(before) - parseFloat(after)) / parseFloat(before)) * 100;
    return `${rate.toFixed(2)}%`;
}

// 測定データ更新（インライン編集）
async function updateMeasurement(acId, type) {
    // ここでは簡易的に実装（実際にはAPIを呼び出してDB更新）
    console.log(`Updating measurement for AC ${acId}, type: ${type}`);
    // TODO: 実際のAPI呼び出し実装
}

// 測定データの表示
async function viewMeasurement(acId, type) {
    try {
        const response = await axios.get(`/api/measurements/ac/${acId}/${type}`);
        const data = response.data;
        
        // モーダルの内容を作成
        const typeLabel = type === 'before' ? '交換前' : '交換後';
        const typeColor = type === 'before' ? 'green' : 'purple';
        
        let content = `
            <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onclick="closeModal(event)">
                <div class="bg-white rounded-lg shadow-xl max-w-4xl max-h-[90vh] overflow-y-auto p-6" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center mb-4">
                        <h3 class="text-2xl font-bold text-${typeColor}-700">
                            <i class="fas fa-clipboard-check mr-2"></i>${typeLabel}測定データ
                        </h3>
                        <button onclick="closeModal()" class="text-gray-500 hover:text-gray-700">
                            <i class="fas fa-times text-2xl"></i>
                        </button>
                    </div>
                    
                    <div class="space-y-4">
                        <!-- 基本情報 -->
                        <div class="bg-gray-50 p-4 rounded">
                            <h4 class="font-bold mb-2 text-lg">基本情報</h4>
                            <div class="grid grid-cols-2 gap-2 text-sm">
                                <div><span class="font-semibold">測定日:</span> ${data.measurement_date || '-'}</div>
                                <div><span class="font-semibold">測定者:</span> ${data.measurer_name || '-'}</div>
                                <div><span class="font-semibold">メーカー:</span> ${data.manufacturer || '-'}</div>
                                <div><span class="font-semibold">室外機型番:</span> ${data.outdoor_unit_model || '-'}</div>
                                <div><span class="font-semibold">フロンガス種類:</span> ${data.refrigerant_type || '-'}</div>
                                <div><span class="font-semibold">フロンガス回収量:</span> ${data.refrigerant_recovery_amount || '-'} kg</div>
                                <div><span class="font-semibold">自然冷媒種類:</span> ${data.natural_refrigerant_type || '-'}</div>
                                <div><span class="font-semibold">自然冷媒封入量:</span> ${data.natural_refrigerant_amount || '-'} kg</div>
                                <div><span class="font-semibold">封入率:</span> ${data.filling_rate || '-'} %</div>
                            </div>
                        </div>
                        
                        <!-- 室内機データ -->
                        <div class="bg-gray-50 p-4 rounded">
                            <h4 class="font-bold mb-2 text-lg">室内機データ</h4>
                            <div class="grid grid-cols-3 gap-2 text-sm">
                                ${type === 'before' ? `
                                    <div><span class="font-semibold">吸込温度:</span> ${data.indoor_intake_temp_before || '-'} ℃</div>
                                    <div><span class="font-semibold">吐出温度:</span> ${data.indoor_discharge_temp_before || '-'} ℃</div>
                                    <div><span class="font-semibold">外気温:</span> ${data.outdoor_temp_before || '-'} ℃</div>
                                ` : `
                                    <div><span class="font-semibold">吸込温度:</span> ${data.indoor_intake_temp_after || '-'} ℃</div>
                                    <div><span class="font-semibold">吐出温度:</span> ${data.indoor_discharge_temp_after || '-'} ℃</div>
                                    <div><span class="font-semibold">外気温:</span> ${data.outdoor_temp_after || '-'} ℃</div>
                                `}
                            </div>
                        </div>
                        
                        <!-- 室外機データ（10回分） -->
                        <div class="bg-gray-50 p-4 rounded">
                            <h4 class="font-bold mb-2 text-lg">室外機データ（10回測定）</h4>
                            <div class="overflow-x-auto">
                                <table class="w-full text-sm border-collapse border">
                                    <thead class="bg-gray-200">
                                        <tr>
                                            <th class="border px-2 py-1">回数</th>
                                            <th class="border px-2 py-1">周波数(Hz)</th>
                                            <th class="border px-2 py-1">電力(A)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${Array.from({length: 10}, (_, i) => i + 1).map(i => {
                                            const freq = type === 'before' ? data[`outdoor_freq_${i}_before`] : data[`outdoor_freq_${i}_after`];
                                            const amp = type === 'before' ? data[`outdoor_amp_${i}_before`] : data[`outdoor_amp_${i}_after`];
                                            if (!freq && !amp) return '';
                                            return `
                                                <tr>
                                                    <td class="border px-2 py-1 text-center">${i}回目</td>
                                                    <td class="border px-2 py-1 text-center">${freq || '-'}</td>
                                                    <td class="border px-2 py-1 text-center">${amp || '-'}</td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        
                        <!-- その他測定データ -->
                        <div class="bg-gray-50 p-4 rounded">
                            <h4 class="font-bold mb-2 text-lg">その他測定データ</h4>
                            <div class="grid grid-cols-2 gap-2 text-sm">
                                ${type === 'before' ? `
                                    <div><span class="font-semibold">吐出冷媒温度:</span> ${data.discharge_refrigerant_temp_before || '-'} ℃</div>
                                    <div><span class="font-semibold">吸入冷媒温度:</span> ${data.intake_refrigerant_temp_before || '-'} ℃</div>
                                    <div><span class="font-semibold">液管温度:</span> ${data.liquid_pipe_temp_before || '-'} ℃</div>
                                    <div><span class="font-semibold">ガス管温度:</span> ${data.gas_pipe_temp_before || '-'} ℃</div>
                                    <div><span class="font-semibold">運転圧力(高圧):</span> ${data.operation_pressure_before || '-'} MPa</div>
                                    <div><span class="font-semibold">運転圧力(低圧):</span> ${data.operation_pressure_low_before || '-'} MPa</div>
                                ` : `
                                    <div><span class="font-semibold">吐出冷媒温度:</span> ${data.discharge_refrigerant_temp_after || '-'} ℃</div>
                                    <div><span class="font-semibold">吸入冷媒温度:</span> ${data.intake_refrigerant_temp_after || '-'} ℃</div>
                                    <div><span class="font-semibold">液管温度:</span> ${data.liquid_pipe_temp_after || '-'} ℃</div>
                                    <div><span class="font-semibold">ガス管温度:</span> ${data.gas_pipe_temp_after || '-'} ℃</div>
                                    <div><span class="font-semibold">運転圧力(高圧):</span> ${data.operation_pressure_after || '-'} MPa</div>
                                    <div><span class="font-semibold">運転圧力(低圧):</span> ${data.operation_pressure_low_after || '-'} MPa</div>
                                `}
                            </div>
                        </div>
                        
                        <!-- システム情報 -->
                        <div class="bg-gray-50 p-4 rounded">
                            <h4 class="font-bold mb-2 text-lg">システム情報</h4>
                            <div class="grid grid-cols-2 gap-2 text-sm">
                                <div><span class="font-semibold">補正圧力(高圧):</span> ${data.correction_pressure_high || '-'} MPa</div>
                                <div><span class="font-semibold">補正圧力(低圧):</span> ${data.correction_pressure_low || '-'} MPa</div>
                                <div><span class="font-semibold">切替システム:</span> ${data.switch_system || '-'}</div>
                                <div><span class="font-semibold">設備タイプ:</span> ${data.equipment_type || '-'}</div>
                            </div>
                            ${data.notes ? `<div class="mt-2 text-sm"><span class="font-semibold">備考:</span> ${data.notes}</div>` : ''}
                        </div>
                        
                        <!-- 平均値 -->
                        <div class="bg-blue-50 p-4 rounded">
                            <h4 class="font-bold mb-2 text-lg text-blue-700">測定平均値</h4>
                            <div class="grid grid-cols-2 gap-2 text-sm">
                                ${type === 'before' ? `
                                    <div><span class="font-semibold">平均周波数:</span> <span class="text-blue-600 font-bold">${data.avg_outdoor_freq_before || '-'} Hz</span></div>
                                    <div><span class="font-semibold">平均電力:</span> <span class="text-blue-600 font-bold">${data.avg_outdoor_amp_before || '-'} A</span></div>
                                ` : `
                                    <div><span class="font-semibold">平均周波数:</span> <span class="text-blue-600 font-bold">${data.avg_outdoor_freq_after || '-'} Hz</span></div>
                                    <div><span class="font-semibold">平均電力:</span> <span class="text-blue-600 font-bold">${data.avg_outdoor_amp_after || '-'} A</span></div>
                                `}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // モーダルを表示
        const modalDiv = document.createElement('div');
        modalDiv.id = 'measurement-modal';
        modalDiv.innerHTML = content;
        document.body.appendChild(modalDiv);
        
    } catch (error) {
        console.error('測定データ取得エラー:', error);
        alert('測定データの取得に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

function closeModal(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const modal = document.getElementById('measurement-modal');
    if (modal) {
        modal.remove();
    }
}

async function startMeasurementBefore(customerId, acId) {
    try {
        const customerResponse = await axios.get(`/api/customers/${customerId}`);
        const customer = customerResponse.data.customer;
        const airConditioner = customerResponse.data.airConditioners.find(ac => ac.id === acId);
        
        if (!airConditioner) {
            alert('エアコン情報が見つかりません');
            return;
        }
        
        hideAllSections();
        document.getElementById('measurement-form-before').classList.remove('hidden');
        
        // DOMが表示された後にクリア
        setTimeout(() => {
            clearMeasurementFormBefore();
            
            // 基本情報を自動設定
            document.getElementById('mb-customer-id').value = customerId;
            document.getElementById('mb-ac-id').value = acId;
            document.getElementById('mb-manufacturer').value = airConditioner.manufacturer || '';
            document.getElementById('mb-outdoor-model').value = airConditioner.model || '';
            document.getElementById('mb-refrigerant-type').value = airConditioner.refrigerant_type || '';
            document.getElementById('mb-refrigerant-recovery').value = airConditioner.standard_refrigerant_amount || '';
            
            // 顧客名とエアコン情報を表示
            document.getElementById('mb-customer-name').textContent = customer.name || '';
            document.getElementById('mb-ac-info').textContent = `${airConditioner.manufacturer} ${airConditioner.model} (${airConditioner.ac_location || ''})`;
        }, 0);
        
    } catch (error) {
        console.error('交換前測定開始エラー:', error);
        alert('測定を開始できませんでした: ' + (error.response?.data?.error || error.message));
    }
}

async function startMeasurementAfter(customerId, acId) {
    try {
        const customerResponse = await axios.get(`/api/customers/${customerId}`);
        const customer = customerResponse.data.customer;
        const airConditioner = customerResponse.data.airConditioners.find(ac => ac.id === acId);
        
        if (!airConditioner) {
            alert('エアコン情報が見つかりません');
            return;
        }
        
        hideAllSections();
        document.getElementById('measurement-form-after').classList.remove('hidden');
        
        // DOMが表示された後にクリア
        setTimeout(() => {
            clearMeasurementFormAfter();
            
            // 基本情報を自動設定
            document.getElementById('ma-customer-id').value = customerId;
            document.getElementById('ma-ac-id').value = acId;
            document.getElementById('ma-manufacturer').value = airConditioner.manufacturer || '';
            document.getElementById('ma-outdoor-model').value = airConditioner.model || '';
            document.getElementById('ma-refrigerant-type').value = airConditioner.refrigerant_type || '';
            document.getElementById('ma-refrigerant-recovery').value = airConditioner.standard_refrigerant_amount || '';
            
            // 顧客名とエアコン情報を表示
            document.getElementById('ma-customer-name').textContent = customer.name || '';
            document.getElementById('ma-ac-info').textContent = `${airConditioner.manufacturer} ${airConditioner.model} (${airConditioner.ac_location || ''})`;
        }, 0);
        
    } catch (error) {
        console.error('交換後測定開始エラー:', error);
        alert('測定を開始できませんでした: ' + (error.response?.data?.error || error.message));
    }
}

// 交換前測定データを編集
async function editMeasurementBefore(customerId, acId) {
    try {
        // 既存の測定データを取得
        const measurementResponse = await axios.get(`/api/measurements/ac/${acId}/before`);
        const measurementData = measurementResponse.data;
        
        if (!measurementData) {
            alert('測定データが見つかりません');
            return;
        }
        
        // 顧客・エアコン情報を取得
        const customerResponse = await axios.get(`/api/customers/${customerId}`);
        const customer = customerResponse.data.customer;
        const airConditioner = customerResponse.data.airConditioners.find(ac => ac.id === acId);
        
        if (!airConditioner) {
            alert('エアコン情報が見つかりません');
            return;
        }
        
        hideAllSections();
        document.getElementById('measurement-form-before').classList.remove('hidden');
        
        // DOMが表示された後にデータをセット
        setTimeout(() => {
            // 基本情報
            document.getElementById('mb-customer-id').value = customerId;
            document.getElementById('mb-ac-id').value = acId;
            document.getElementById('mb-measurement-date').value = measurementData.measurement_date || '';
            document.getElementById('mb-measurer-name').value = measurementData.measurer_name || '';
            document.getElementById('mb-manufacturer').value = measurementData.manufacturer || '';
            document.getElementById('mb-outdoor-model').value = measurementData.outdoor_unit_model || '';
            document.getElementById('mb-refrigerant-type').value = measurementData.refrigerant_type || '';
            document.getElementById('mb-refrigerant-recovery').value = measurementData.refrigerant_recovery_amount || '';
            document.getElementById('mb-natural-refrigerant-type').value = measurementData.natural_refrigerant_type || '';
            document.getElementById('mb-natural-refrigerant-amount').value = measurementData.natural_refrigerant_amount || '';
            document.getElementById('mb-filling-rate').value = measurementData.filling_rate || '';
            
            // 室内機データ
            document.getElementById('mb-indoor-intake-temp').value = measurementData.indoor_intake_temp_before || '';
            document.getElementById('mb-indoor-discharge-temp').value = measurementData.indoor_discharge_temp_before || '';
            document.getElementById('mb-outdoor-temp').value = measurementData.outdoor_temp_before || '';
            
            // 室外機データ（10回分）
            for (let i = 1; i <= 10; i++) {
                document.getElementById(`mb-outdoor-freq-${i}`).value = measurementData[`outdoor_freq_${i}_before`] || '';
                document.getElementById(`mb-outdoor-amp-${i}`).value = measurementData[`outdoor_amp_${i}_before`] || '';
            }
            
            // 冷媒・配管データ
            document.getElementById('mb-discharge-refrigerant-temp').value = measurementData.discharge_refrigerant_temp_before || '';
            document.getElementById('mb-intake-refrigerant-temp').value = measurementData.intake_refrigerant_temp_before || '';
            document.getElementById('mb-liquid-pipe-temp').value = measurementData.liquid_pipe_temp_before || '';
            document.getElementById('mb-gas-pipe-temp').value = measurementData.gas_pipe_temp_before || '';
            document.getElementById('mb-operation-pressure-high').value = measurementData.operation_pressure_before || '';
            document.getElementById('mb-operation-pressure-low').value = measurementData.operation_pressure_low_before || '';
            
            // システム情報
            document.getElementById('mb-switch-system').value = measurementData.switch_system || '';
            document.getElementById('mb-equipment-type').value = measurementData.equipment_type || '';
            document.getElementById('mb-correction-pressure-high').value = measurementData.correction_pressure_high || '';
            document.getElementById('mb-correction-pressure-low').value = measurementData.correction_pressure_low || '';
            document.getElementById('mb-notes').value = measurementData.notes || '';
            
            // 平均値
            document.getElementById('mb-avg-freq').value = measurementData.avg_outdoor_freq_before || '';
            document.getElementById('mb-avg-amp').value = measurementData.avg_outdoor_amp_before || '';
            
            // 顧客名とエアコン情報を表示
            document.getElementById('mb-customer-name').textContent = customer.name || '';
            document.getElementById('mb-ac-info').textContent = `${airConditioner.manufacturer} ${airConditioner.model} (${airConditioner.ac_location || ''})`;
        }, 0);
        
    } catch (error) {
        console.error('交換前測定編集エラー:', error);
        alert('測定データの読み込みに失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// 交換後測定データを編集
async function editMeasurementAfter(customerId, acId) {
    try {
        // 既存の測定データを取得
        const measurementResponse = await axios.get(`/api/measurements/ac/${acId}/before`);
        const measurementData = measurementResponse.data;
        
        if (!measurementData) {
            alert('測定データが見つかりません');
            return;
        }
        
        // 顧客・エアコン情報を取得
        const customerResponse = await axios.get(`/api/customers/${customerId}`);
        const customer = customerResponse.data.customer;
        const airConditioner = customerResponse.data.airConditioners.find(ac => ac.id === acId);
        
        if (!airConditioner) {
            alert('エアコン情報が見つかりません');
            return;
        }
        
        hideAllSections();
        document.getElementById('measurement-form-after').classList.remove('hidden');
        
        // DOMが表示された後にデータをセット
        setTimeout(() => {
            // 基本情報
            document.getElementById('ma-customer-id').value = customerId;
            document.getElementById('ma-ac-id').value = acId;
            document.getElementById('ma-measurement-date').value = measurementData.measurement_date || '';
            document.getElementById('ma-measurer-name').value = measurementData.measurer_name || '';
            document.getElementById('ma-manufacturer').value = measurementData.manufacturer || '';
            document.getElementById('ma-outdoor-model').value = measurementData.outdoor_unit_model || '';
            document.getElementById('ma-refrigerant-type').value = measurementData.refrigerant_type || '';
            document.getElementById('ma-refrigerant-recovery').value = measurementData.refrigerant_recovery_amount || '';
            document.getElementById('ma-natural-refrigerant-type').value = measurementData.natural_refrigerant_type || '';
            document.getElementById('ma-natural-refrigerant-amount').value = measurementData.natural_refrigerant_amount || '';
            document.getElementById('ma-filling-rate').value = measurementData.filling_rate || '';
            
            // 室内機データ（交換後）
            document.getElementById('ma-indoor-intake-temp').value = measurementData.indoor_intake_temp_after || '';
            document.getElementById('ma-indoor-discharge-temp').value = measurementData.indoor_discharge_temp_after || '';
            document.getElementById('ma-outdoor-temp').value = measurementData.outdoor_temp_after || '';
            
            // 室外機データ（10回分、交換後）
            for (let i = 1; i <= 10; i++) {
                document.getElementById(`ma-outdoor-freq-${i}`).value = measurementData[`outdoor_freq_${i}_after`] || '';
                document.getElementById(`ma-outdoor-amp-${i}`).value = measurementData[`outdoor_amp_${i}_after`] || '';
            }
            
            // 冷媒・配管データ（交換後）
            document.getElementById('ma-discharge-refrigerant-temp').value = measurementData.discharge_refrigerant_temp_after || '';
            document.getElementById('ma-intake-refrigerant-temp').value = measurementData.intake_refrigerant_temp_after || '';
            document.getElementById('ma-liquid-pipe-temp').value = measurementData.liquid_pipe_temp_after || '';
            document.getElementById('ma-gas-pipe-temp').value = measurementData.gas_pipe_temp_after || '';
            document.getElementById('ma-operation-pressure-high').value = measurementData.operation_pressure_after || '';
            document.getElementById('ma-operation-pressure-low').value = measurementData.operation_pressure_low_after || '';
            
            // システム情報
            document.getElementById('ma-switch-system').value = measurementData.switch_system || '';
            document.getElementById('ma-equipment-type').value = measurementData.equipment_type || '';
            document.getElementById('ma-correction-pressure-high').value = measurementData.correction_pressure_high || '';
            document.getElementById('ma-correction-pressure-low').value = measurementData.correction_pressure_low || '';
            document.getElementById('ma-notes').value = measurementData.notes || '';
            
            // 平均値
            document.getElementById('ma-avg-freq').value = measurementData.avg_outdoor_freq_after || '';
            document.getElementById('ma-avg-amp').value = measurementData.avg_outdoor_amp_after || '';
            
            // 顧客名とエアコン情報を表示
            document.getElementById('ma-customer-name').textContent = customer.name || '';
            document.getElementById('ma-ac-info').textContent = `${airConditioner.manufacturer} ${airConditioner.model} (${airConditioner.ac_location || ''})`;
        }, 0);
        
    } catch (error) {
        console.error('交換後測定編集エラー:', error);
        alert('測定データの読み込みに失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function startMeasurement(customerId, acId) {
    try {
        // 顧客情報とエアコン情報を取得
        const customerResponse = await axios.get(`/api/customers/${customerId}`);
        const customer = customerResponse.data.customer;
        const airConditioner = customerResponse.data.airConditioners.find(ac => ac.id === acId);
        
        if (!airConditioner) {
            alert('エアコン情報が見つかりません');
            return;
        }
        
        // 測定フォームを表示
        hideAllSections();
        document.getElementById('measurement-form').classList.remove('hidden');
        
        // 基本情報を自動設定
        document.getElementById('m-customer-id').value = customerId;
        document.getElementById('m-ac-id').value = acId;
        
        // 施工データシートの基本情報を自動入力
        document.getElementById('m-manufacturer').value = airConditioner.manufacturer || '';
        document.getElementById('m-outdoor-model').value = airConditioner.model || '';
        document.getElementById('m-refrigerant-type').value = airConditioner.refrigerant_type || '';
        document.getElementById('m-refrigerant-recovery').value = airConditioner.standard_refrigerant_amount || '';
        
        // 測定回数を確認
        const measurementsResponse = await axios.get(`/api/air-conditioners/${acId}/measurements`);
        const measurementCount = measurementsResponse.data.measurements?.length || 0;
        
        if (measurementCount >= 10) {
            alert('この機器は既に10回の測定が完了しています。');
            return;
        }
        
        // 測定回数を表示
        document.getElementById('m-measurement-number').value = measurementCount + 1;
        document.getElementById('m-measurement-count').textContent = `測定回数: ${measurementCount + 1}/10`;
        
        // 顧客名とエアコン情報を表示
        document.getElementById('m-customer-name').textContent = customer.name || '';
        document.getElementById('m-ac-info').textContent = `${airConditioner.manufacturer} ${airConditioner.model} (${airConditioner.ac_location || ''})`;
        
    } catch (error) {
        console.error('測定開始エラー:', error);
        alert('測定を開始できませんでした: ' + (error.response?.data?.error || error.message));
    }
}

function showStatistics() {
    hideAllSections();
    document.getElementById('statistics').classList.remove('hidden');
    loadManufacturerStatistics();
}

// ============================================
// ダッシュボード
// ============================================

async function loadDashboardData() {
    try {
        const response = await axios.get('/api/statistics');
        const data = response.data;
        
        document.getElementById('stat-customers').textContent = data.totalCustomers;
        document.getElementById('stat-acs').textContent = data.totalAirConditioners;
        document.getElementById('stat-projects').textContent = data.totalReports;
        document.getElementById('stat-measurements').textContent = data.totalMeasurements;
        
        // チャート描画
        renderManufacturerChart(data.manufacturerStats);
    } catch (error) {
        console.error('統計データの取得に失敗:', error);
    }
}

function renderManufacturerChart(data) {
    const ctx = document.getElementById('manufacturer-chart');
    if (!ctx) return;
    
    if (manufacturerChart) {
        manufacturerChart.destroy();
    }
    
    const labels = data.map(m => m.manufacturer || '不明');
    const counts = data.map(m => m.count);
    
    manufacturerChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'エアコン台数',
                data: counts,
                backgroundColor: 'rgba(59, 130, 246, 0.5)',
                borderColor: 'rgb(59, 130, 246)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// ============================================
// 組織管理
// ============================================

async function loadOrganizations() {
    try {
        const response = await axios.get('/api/organizations');
        allOrganizations = response.data.organizations || [];
        console.log('Organizations loaded:', allOrganizations);
    } catch (error) {
        console.error('Error loading organizations:', error);
    }
}

// ============================================
// 顧客管理
// ============================================

async function loadCustomers() {
    try {
        const response = await axios.get('/api/customers');
        const customers = response.data.customers;
        
        const tbody = document.getElementById('customers-table-body');
        tbody.innerHTML = '';
        
        customers.forEach(customer => {
            const row = document.createElement('tr');
            row.className = 'hover:bg-gray-50';
            row.innerHTML = `
                <td class="px-6 py-4">${customer.name || customer.customer_name}</td>
                <td class="px-6 py-4">${customer.organization_name || '-'}</td>
                <td class="px-6 py-4">${customer.facility_name || '-'}</td>
                <td class="px-6 py-4">${customer.power_company || '-'}</td>
                <td class="px-6 py-4">${new Date(customer.created_at).toLocaleDateString('ja-JP')}</td>
                <td class="px-6 py-4">
                    <button onclick="showCustomerDetail(${customer.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                        <i class="fas fa-eye"></i> 詳細
                    </button>
                    <button onclick="deleteCustomer(${customer.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i> 削除
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('顧客一覧の取得に失敗:', error);
    }
}

async function loadCustomerDetail(customerId) {
    try {
        const response = await axios.get(`/api/customers/${customerId}`);
        const { customer, airConditioners } = response.data;
        
        const infoDiv = document.getElementById('customer-detail-info');
        infoDiv.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><strong>顧客名:</strong> ${customer.name}</div>
                <div><strong>組織:</strong> ${customer.organization_name || '-'}</div>
                <div><strong>施設名:</strong> ${customer.facility_name || '-'}</div>
                <div><strong>住所:</strong> ${customer.address || '-'}</div>
                <div><strong>担当者:</strong> ${customer.contact_person || '-'}</div>
                <div><strong>メール:</strong> ${customer.email || '-'}</div>
                <div><strong>電話:</strong> ${customer.phone || '-'}</div>
                <div><strong>電力会社:</strong> ${customer.power_company || '-'}</div>
                <div><strong>契約種別:</strong> ${customer.power_contract_type || '-'}</div>
                <div><strong>月額基本料金:</strong> ${customer.monthly_basic_charge || '-'} 円</div>
                <div><strong>電力単価:</strong> ${customer.power_unit_price || '-'} 円/kWh</div>
                <div><strong>デマンド料金:</strong> ${customer.demand_charge || '-'} 円</div>
            </div>
        `;
        
        const listDiv = document.getElementById('air-conditioners-list');
        if (airConditioners && airConditioners.length > 0) {
            listDiv.innerHTML = `
                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-4 py-2 text-left">設置場所</th>
                                <th class="px-4 py-2 text-left">空調場所</th>
                                <th class="px-4 py-2 text-left">メーカー</th>
                                <th class="px-4 py-2 text-left">型番</th>
                                <th class="px-4 py-2 text-left">冷媒</th>
                                <th class="px-4 py-2 text-left">測定ステータス</th>
                                <th class="px-4 py-2 text-left">アンペア減少率</th>
                                <th class="px-4 py-2 text-left">操作</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y">
                            ${airConditioners.map(ac => `
                                <tr>
                                    <td class="px-4 py-2">${ac.location || '-'}</td>
                                    <td class="px-4 py-2">${ac.ac_location || '-'}</td>
                                    <td class="px-4 py-2">${ac.manufacturer}</td>
                                    <td class="px-4 py-2">${ac.model}</td>
                                    <td class="px-4 py-2">${ac.refrigerant_type || '-'}</td>
                                    <td class="px-4 py-2">
                                        ${ac.has_before_measurement ? `
                                            <span onclick="viewMeasurement(${ac.id}, 'before')" class="bg-green-100 text-green-800 px-2 py-1 rounded text-xs cursor-pointer hover:bg-green-200">✓ 交換前</span>
                                            <button onclick="editMeasurementBefore(${customerId}, ${ac.id})" class="bg-yellow-500 text-white px-2 py-1 rounded text-xs ml-1 hover:bg-yellow-600">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                        ` : '<span class="bg-gray-100 text-gray-500 px-2 py-1 rounded text-xs">- 交換前</span>'}
                                        <br>
                                        ${ac.has_after_measurement ? `
                                            <span onclick="viewMeasurement(${ac.id}, 'after')" class="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs cursor-pointer hover:bg-purple-200">✓ 交換後</span>
                                            <button onclick="editMeasurementAfter(${customerId}, ${ac.id})" class="bg-yellow-500 text-white px-2 py-1 rounded text-xs ml-1 hover:bg-yellow-600">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                        ` : '<span class="bg-gray-100 text-gray-500 px-2 py-1 rounded text-xs">- 交換後</span>'}
                                        ${ac.has_before_measurement && ac.has_after_measurement ? `<br><button onclick="compareMeasurements(${ac.id})" class="bg-blue-600 text-white px-2 py-1 rounded text-xs mt-1 hover:bg-blue-700"><i class="fas fa-exchange-alt mr-1"></i>比較</button>` : ''}
                                    </td>
                                    <td class="px-4 py-2">
                                        ${ac.ampere_reduction_rate ? `<span class="font-bold text-blue-600">${ac.ampere_reduction_rate}%</span>` : '<span class="text-gray-400">-</span>'}
                                    </td>
                                    <td class="px-4 py-2 space-x-2">
                                        <button onclick="editAirConditioner(${ac.id})" class="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 text-xs">
                                            <i class="fas fa-edit mr-1"></i>編集
                                        </button>
                                        <button onclick="startMeasurementBefore(${customerId}, ${ac.id})" class="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 text-xs">
                                            <i class="fas fa-clipboard-check mr-1"></i>交換前測定
                                        </button>
                                        <button onclick="startMeasurementAfter(${customerId}, ${ac.id})" class="bg-purple-600 text-white px-3 py-1 rounded hover:bg-purple-700 text-xs">
                                            <i class="fas fa-clipboard-check mr-1"></i>交換後測定
                                        </button>
                                        <button onclick="deleteAirConditioner(${ac.id})" class="text-red-600 hover:text-red-800">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            listDiv.innerHTML = '<p class="text-gray-500">エアコン機器が登録されていません</p>';
        }
        
        // 帳票一覧も読み込み
        loadReports();
    } catch (error) {
        console.error('顧客詳細の取得に失敗:', error);
    }
}

function clearCustomerForm() {
    // フォームタイトルを新規登録に戻す
    document.getElementById('customer-form-title').innerHTML = '<i class="fas fa-user-plus mr-2"></i>顧客登録';
    // 隠しIDをクリア
    document.getElementById('customer-edit-id').value = '';
    
    document.getElementById('customer-name').value = '';
    document.getElementById('facility-name').value = '';
    document.getElementById('address').value = '';
    document.getElementById('contact-person').value = '';
    document.getElementById('contact-email').value = '';
    document.getElementById('contact-phone').value = '';
    document.getElementById('power-company').value = '';
    document.getElementById('contract-type').value = '';
    document.getElementById('contract-power').value = '';
    document.getElementById('basic-rate').value = '';
    document.getElementById('power-rate').value = '';
    document.getElementById('notes').value = '';
}

async function saveCustomer() {
    const editId = document.getElementById('customer-edit-id').value;
    
    const organizationSelect = document.getElementById('customer-organization');
    const organizationId = organizationSelect && organizationSelect.value ? parseInt(organizationSelect.value) : null;
    
    const data = {
        customer_name: document.getElementById('customer-name').value,
        facility_name: document.getElementById('facility-name').value,
        address: document.getElementById('address').value,
        contact_person: document.getElementById('contact-person').value,
        contact_email: document.getElementById('contact-email').value,
        contact_phone: document.getElementById('contact-phone').value,
        power_company: document.getElementById('power-company').value,
        contract_type: document.getElementById('contract-type').value,
        contract_power: parseFloat(document.getElementById('contract-power').value) || null,
        basic_rate: parseFloat(document.getElementById('basic-rate').value) || null,
        power_rate: parseFloat(document.getElementById('power-rate').value) || null,
        notes: document.getElementById('notes').value,
        organization_id: organizationId,
        created_by: currentUser.id
    };
    
    if (!data.customer_name) {
        alert('顧客名を入力してください');
        return;
    }
    
    try {
        if (editId) {
            // 更新モード
            await axios.put(`/api/customers/${editId}`, data);
            alert('顧客情報を更新しました');
            showCustomerDetail(editId);
        } else {
            // 新規登録モード
            await axios.post('/api/customers', data);
            alert('顧客を登録しました');
            showCustomers();
        }
    } catch (error) {
        alert('顧客の保存に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function editCustomer() {
    if (!currentCustomerId) {
        alert('顧客が選択されていません');
        return;
    }
    
    try {
        // 組織一覧を読み込み
        await loadOrganizations();
        
        // 顧客データを取得
        const response = await axios.get(`/api/customers/${currentCustomerId}`);
        const customer = response.data.customer;
        
        // フォームタイトルを変更
        document.getElementById('customer-form-title').innerHTML = '<i class="fas fa-edit mr-2"></i>顧客情報編集';
        
        // 組織セレクトボックスにオプションを追加
        populateOrganizationSelect();
        
        // フォームに値を設定
        document.getElementById('customer-edit-id').value = customer.id;
        document.getElementById('customer-name').value = customer.name || '';
        document.getElementById('customer-organization').value = customer.organization_id || '';
        document.getElementById('facility-name').value = customer.facility_name || '';
        document.getElementById('address').value = customer.address || '';
        document.getElementById('contact-person').value = customer.contact_person || '';
        document.getElementById('contact-email').value = customer.email || '';
        document.getElementById('contact-phone').value = customer.phone || '';
        document.getElementById('power-company').value = customer.power_company || '';
        document.getElementById('contract-type').value = customer.power_contract_type || '';
        document.getElementById('contract-power').value = customer.contract_power || '';
        document.getElementById('basic-rate').value = customer.monthly_basic_charge || '';
        document.getElementById('power-rate').value = customer.power_unit_price || '';
        document.getElementById('notes').value = customer.notes || '';
        
        // フォームを表示
        hideAllSections();
        document.getElementById('customer-form').classList.remove('hidden');
    } catch (error) {
        alert('顧客情報の取得に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function deleteCustomer(customerId) {
    if (!confirm('この顧客を削除してもよろしいですか?')) return;
    
    try {
        await axios.delete(`/api/customers/${customerId}`);
        alert('顧客を削除しました');
        loadCustomers();
    } catch (error) {
        alert('顧客の削除に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// ============================================
// エアコン機器管理
// ============================================

// 年間稼働時間の自動計算
function calculateTotalOperatingHours() {
    const coolingHours = parseFloat(document.getElementById('ac-cooling-hours')?.value) || 0;
    const coolingDays = parseFloat(document.getElementById('ac-cooling-days')?.value) || 0;
    const coolingMonths = parseFloat(document.getElementById('ac-cooling-months')?.value) || 0;
    
    const heatingHours = parseFloat(document.getElementById('ac-heating-hours')?.value) || 0;
    const heatingDays = parseFloat(document.getElementById('ac-heating-days')?.value) || 0;
    const heatingMonths = parseFloat(document.getElementById('ac-heating-months')?.value) || 0;
    
    const totalHours = (coolingHours * coolingDays * coolingMonths) + (heatingHours * heatingDays * heatingMonths);
    
    const totalHoursInput = document.getElementById('ac-total-hours');
    if (totalHoursInput) {
        totalHoursInput.value = totalHours.toFixed(1);
    }
}

async function saveAirConditioner() {
    const editId = document.getElementById('ac-edit-id').value;
    
    const data = {
        customer_id: currentCustomerId,
        unit_number: parseInt(document.getElementById('ac-unit-number').value) || null,
        outdoor_location: document.getElementById('ac-outdoor-location').value,
        air_condition_location: document.getElementById('ac-location').value,
        manufacturer: document.getElementById('ac-manufacturer').value,
        outdoor_model: document.getElementById('ac-model').value,
        cooling_power: parseFloat(document.getElementById('ac-cooling-power').value),
        heating_power: parseFloat(document.getElementById('ac-heating-power').value),
        unit_count: parseInt(document.getElementById('ac-unit-count').value) || 1,
        compressor_rate: parseFloat(document.getElementById('ac-compressor-rate').value) || 0.35,
        refrigerant_type: document.getElementById('ac-refrigerant-type').value,
        refrigerant_amount: parseFloat(document.getElementById('ac-refrigerant-amount').value) || null,
        additional_refrigerant: parseFloat(document.getElementById('ac-additional-refrigerant').value) || null,
        cooling_hours_per_day: parseFloat(document.getElementById('ac-cooling-hours').value) || 16,
        cooling_days_per_month: parseFloat(document.getElementById('ac-cooling-days').value) || 26,
        cooling_months_per_year: parseFloat(document.getElementById('ac-cooling-months').value) || 5,
        heating_hours_per_day: parseFloat(document.getElementById('ac-heating-hours').value) || 16,
        heating_days_per_month: parseFloat(document.getElementById('ac-heating-days').value) || 26,
        heating_months_per_year: parseFloat(document.getElementById('ac-heating-months').value) || 4
    };
    
    if (!data.air_condition_location || !data.manufacturer || !data.outdoor_model || 
        !data.cooling_power || !data.heating_power || !data.refrigerant_type) {
        alert('必須項目を入力してください');
        return;
    }
    
    try {
        if (editId) {
            // 更新モード
            await axios.put(`/api/air-conditioners/${editId}`, data);
            alert('エアコン機器を更新しました');
        } else {
            // 新規登録モード
            await axios.post('/api/air-conditioners', data);
            alert('エアコン機器を登録しました');
        }
        backToCustomerDetail();
    } catch (error) {
        alert('エアコン機器の保存に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function editAirConditioner(acId) {
    try {
        // エアコンデータを取得
        const response = await axios.get(`/api/air-conditioners/${acId}`);
        const ac = response.data;
        
        // フォームタイトルを変更
        document.getElementById('ac-form-title').innerHTML = '<i class="fas fa-edit mr-2"></i>エアコン機器編集';
        
        // フォームに値を設定
        document.getElementById('ac-edit-id').value = ac.id;
        document.getElementById('ac-unit-number').value = ac.unit_number || '';
        document.getElementById('ac-outdoor-location').value = ac.location || '';
        document.getElementById('ac-location').value = ac.ac_location || '';
        document.getElementById('ac-manufacturer').value = ac.manufacturer || '';
        document.getElementById('ac-model').value = ac.model || '';
        document.getElementById('ac-cooling-power').value = ac.rated_power_cooling || '';
        document.getElementById('ac-heating-power').value = ac.rated_power_heating || '';
        document.getElementById('ac-unit-count').value = ac.unit_count || 1;
        document.getElementById('ac-compressor-rate').value = ac.compressor_percentage || 0.35;
        document.getElementById('ac-refrigerant-type').value = ac.refrigerant_type || '';
        document.getElementById('ac-refrigerant-amount').value = ac.standard_refrigerant_amount || '';
        document.getElementById('ac-additional-refrigerant').value = ac.additional_refrigerant_amount || '';
        document.getElementById('ac-cooling-hours').value = ac.cooling_hours_per_day || 16;
        document.getElementById('ac-cooling-days').value = ac.cooling_days_per_month || 26;
        document.getElementById('ac-cooling-months').value = ac.cooling_months_per_year || 5;
        
        // フォームを表示
        hideAllSections();
        document.getElementById('ac-form').classList.remove('hidden');
    } catch (error) {
        alert('エアコン機器情報の取得に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function deleteAirConditioner(acId) {
    if (!confirm('このエアコン機器を削除してもよろしいですか?')) return;
    
    try {
        await axios.delete(`/api/air-conditioners/${acId}`);
        alert('エアコン機器を削除しました');
        showCustomerDetail(currentCustomerId);
    } catch (error) {
        alert('エアコン機器の削除に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// ============================================
// 測定データ管理
// ============================================

async function loadMeasurements() {
    try {
        const response = await axios.get('/api/measurements');
        const measurements = response.data.measurements;
        
        const tbody = document.getElementById('measurements-table-body');
        tbody.innerHTML = '';
        
        measurements.forEach(m => {
            const row = document.createElement('tr');
            row.className = 'hover:bg-gray-50';
            
            const statusColor = m.work_status === 'completed' ? 'green' : 
                              m.work_status === 'in_progress' ? 'yellow' : 'gray';
            const statusText = m.work_status === 'completed' ? '完了' : 
                             m.work_status === 'in_progress' ? '作業中' : '予定';
            
            row.innerHTML = `
                <td class="px-4 py-3">${new Date(m.measurement_date).toLocaleDateString('ja-JP')}</td>
                <td class="px-4 py-3">${m.customer_name}</td>
                <td class="px-4 py-3">${m.air_condition_location}</td>
                <td class="px-4 py-3">${m.manufacturer}</td>
                <td class="px-4 py-3">${m.outdoor_model}</td>
                <td class="px-4 py-3">${m.power_reduction_rate ? m.power_reduction_rate.toFixed(1) + '%' : '-'}</td>
                <td class="px-4 py-3">
                    <span class="px-2 py-1 text-xs rounded-full bg-${statusColor}-100 text-${statusColor}-800">
                        ${statusText}
                    </span>
                </td>
                <td class="px-4 py-3">
                    <button onclick="deleteMeasurement(${m.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('測定データの取得に失敗:', error);
    }
}

async function loadCustomersForMeasurement() {
    try {
        const response = await axios.get('/api/customers');
        const customers = response.data.customers;
        
        const select = document.getElementById('m-customer-id');
        select.innerHTML = '<option value="">選択してください</option>';
        
        customers.forEach(c => {
            const option = document.createElement('option');
            option.value = c.id;
            option.textContent = c.customer_name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('顧客一覧の取得に失敗:', error);
    }
}

async function loadAirConditionersForMeasurement() {
    const customerId = document.getElementById('m-customer-id').value;
    if (!customerId) return;
    
    try {
        const response = await axios.get(`/api/customers/${customerId}/air-conditioners`);
        const acs = response.data.airConditioners;
        
        const select = document.getElementById('m-ac-id');
        select.innerHTML = '<option value="">選択してください</option>';
        
        acs.forEach(ac => {
            const option = document.createElement('option');
            option.value = ac.id;
            option.textContent = `${ac.air_condition_location} - ${ac.manufacturer} ${ac.outdoor_model}`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('エアコン一覧の取得に失敗:', error);
    }
}

async function saveMeasurement() {
    const acId = parseInt(document.getElementById('m-ac-id').value);
    if (!acId) {
        alert('エアコンが選択されていません');
        return;
    }
    
    const data = {
        air_conditioner_id: acId,
        measurement_number: parseInt(document.getElementById('m-measurement-number').value) || 1,
        status: 'completed',
        
        // 基本情報
        manufacturer: document.getElementById('m-manufacturer').value,
        outdoor_unit_model: document.getElementById('m-outdoor-model').value,
        refrigerant_type: document.getElementById('m-refrigerant-type').value,
        refrigerant_recovery_amount: parseFloat(document.getElementById('m-refrigerant-recovery').value) || null,
        
        // 室内機 交換前
        indoor_intake_temp_before: parseFloat(document.getElementById('m-indoor-intake-temp-before').value) || null,
        indoor_discharge_temp_before: parseFloat(document.getElementById('m-indoor-discharge-temp-before').value) || null,
        
        // 室外機 交換前（6回分）
        outdoor_freq_1_before: parseFloat(document.getElementById('m-outdoor-freq-1-before').value) || null,
        outdoor_amp_1_before: parseFloat(document.getElementById('m-outdoor-amp-1-before').value) || null,
        outdoor_freq_2_before: parseFloat(document.getElementById('m-outdoor-freq-2-before').value) || null,
        outdoor_amp_2_before: parseFloat(document.getElementById('m-outdoor-amp-2-before').value) || null,
        outdoor_freq_3_before: parseFloat(document.getElementById('m-outdoor-freq-3-before').value) || null,
        outdoor_amp_3_before: parseFloat(document.getElementById('m-outdoor-amp-3-before').value) || null,
        outdoor_freq_4_before: parseFloat(document.getElementById('m-outdoor-freq-4-before').value) || null,
        outdoor_amp_4_before: parseFloat(document.getElementById('m-outdoor-amp-4-before').value) || null,
        outdoor_freq_5_before: parseFloat(document.getElementById('m-outdoor-freq-5-before').value) || null,
        outdoor_amp_5_before: parseFloat(document.getElementById('m-outdoor-amp-5-before').value) || null,
        outdoor_freq_6_before: parseFloat(document.getElementById('m-outdoor-freq-6-before').value) || null,
        outdoor_amp_6_before: parseFloat(document.getElementById('m-outdoor-amp-6-before').value) || null,
        
        // その他温度・圧力（交換前）
        discharge_refrigerant_temp_before: parseFloat(document.getElementById('m-discharge-refrigerant-temp-before').value) || null,
        intake_refrigerant_temp_before: parseFloat(document.getElementById('m-intake-refrigerant-temp-before').value) || null,
        liquid_pipe_temp_before: parseFloat(document.getElementById('m-liquid-pipe-temp-before').value) || null,
        gas_pipe_temp_before: parseFloat(document.getElementById('m-gas-pipe-temp-before').value) || null,
        operation_pressure_before: parseFloat(document.getElementById('m-operation-pressure-before').value) || null,
        
        // 室内機 交換後
        indoor_intake_temp_after: parseFloat(document.getElementById('m-indoor-intake-temp-after').value) || null,
        indoor_discharge_temp_after: parseFloat(document.getElementById('m-indoor-discharge-temp-after').value) || null,
        
        // 室外機 交換後（6回分）
        outdoor_freq_1_after: parseFloat(document.getElementById('m-outdoor-freq-1-after').value) || null,
        outdoor_amp_1_after: parseFloat(document.getElementById('m-outdoor-amp-1-after').value) || null,
        outdoor_freq_2_after: parseFloat(document.getElementById('m-outdoor-freq-2-after').value) || null,
        outdoor_amp_2_after: parseFloat(document.getElementById('m-outdoor-amp-2-after').value) || null,
        outdoor_freq_3_after: parseFloat(document.getElementById('m-outdoor-freq-3-after').value) || null,
        outdoor_amp_3_after: parseFloat(document.getElementById('m-outdoor-amp-3-after').value) || null,
        outdoor_freq_4_after: parseFloat(document.getElementById('m-outdoor-freq-4-after').value) || null,
        outdoor_amp_4_after: parseFloat(document.getElementById('m-outdoor-amp-4-after').value) || null,
        outdoor_freq_5_after: parseFloat(document.getElementById('m-outdoor-freq-5-after').value) || null,
        outdoor_amp_5_after: parseFloat(document.getElementById('m-outdoor-amp-5-after').value) || null,
        outdoor_freq_6_after: parseFloat(document.getElementById('m-outdoor-freq-6-after').value) || null,
        outdoor_amp_6_after: parseFloat(document.getElementById('m-outdoor-amp-6-after').value) || null,
        
        // その他温度・圧力（交換後）
        discharge_refrigerant_temp_after: parseFloat(document.getElementById('m-discharge-refrigerant-temp-after').value) || null,
        intake_refrigerant_temp_after: parseFloat(document.getElementById('m-intake-refrigerant-temp-after').value) || null,
        liquid_pipe_temp_after: parseFloat(document.getElementById('m-liquid-pipe-temp-after').value) || null,
        gas_pipe_temp_after: parseFloat(document.getElementById('m-gas-pipe-temp-after').value) || null,
        operation_pressure_after: parseFloat(document.getElementById('m-operation-pressure-after').value) || null,
        
        // システム情報
        switch_system: document.getElementById('m-switch-system').value || null,
        equipment_type: document.getElementById('m-equipment-type').value || null,
        notes: document.getElementById('m-notes').value || null
    };
    
    try {
        await axios.post('/api/measurements', data);
        alert('測定データを保存しました');
        showCustomerDetail(parseInt(document.getElementById('m-customer-id').value));
    } catch (error) {
        alert('測定データの登録に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function deleteMeasurement(measurementId) {
    if (!confirm('この測定データを削除してもよろしいですか?')) return;
    
    try {
        await axios.delete(`/api/measurements/${measurementId}`);
        alert('測定データを削除しました');
        loadMeasurements();
    } catch (error) {
        alert('測定データの削除に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// 交換前測定フォームのクリア
function clearMeasurementFormBefore() {
    // 安全にフィールドをクリアする関数
    const clearField = (id) => {
        const element = document.getElementById(id);
        if (element) element.value = '';
    };
    
    // 基本情報
    clearField('mb-measurement-date');
    clearField('mb-measurer-name');
    clearField('mb-refrigerant-recovery');
    clearField('mb-natural-refrigerant-type');
    clearField('mb-natural-refrigerant-amount');
    clearField('mb-filling-rate');
    
    // 室内機データ
    clearField('mb-indoor-intake-temp');
    clearField('mb-indoor-discharge-temp');
    clearField('mb-outdoor-temp');
    
    // 室外機データ（10回分）
    for (let i = 1; i <= 10; i++) {
        clearField(`mb-outdoor-freq-${i}`);
        clearField(`mb-outdoor-amp-${i}`);
    }
    
    // その他測定データ
    clearField('mb-discharge-refrigerant-temp');
    clearField('mb-intake-refrigerant-temp');
    clearField('mb-liquid-pipe-temp');
    clearField('mb-gas-pipe-temp');
    clearField('mb-operation-pressure');
    clearField('mb-operation-pressure-low');
    
    // システム情報
    clearField('mb-correction-pressure-high');
    clearField('mb-correction-pressure-low');
    clearField('mb-switch-system');
    clearField('mb-equipment-type');
    clearField('mb-notes');
    
    // 平均値
    clearField('mb-avg-freq');
    clearField('mb-avg-amp');
}

// 交換後測定フォームのクリア
function clearMeasurementFormAfter() {
    // 安全にフィールドをクリアする関数
    const clearField = (id) => {
        const element = document.getElementById(id);
        if (element) element.value = '';
    };
    
    // 基本情報
    clearField('ma-measurement-date');
    clearField('ma-measurer-name');
    clearField('ma-refrigerant-recovery');
    clearField('ma-natural-refrigerant-type');
    clearField('ma-natural-refrigerant-amount');
    clearField('ma-filling-rate');
    
    // 室内機データ
    clearField('ma-indoor-intake-temp');
    clearField('ma-indoor-discharge-temp');
    clearField('ma-outdoor-temp');
    
    // 室外機データ（10回分）
    for (let i = 1; i <= 10; i++) {
        clearField(`ma-outdoor-freq-${i}`);
        clearField(`ma-outdoor-amp-${i}`);
    }
    
    // その他測定データ
    clearField('ma-discharge-refrigerant-temp');
    clearField('ma-intake-refrigerant-temp');
    clearField('ma-liquid-pipe-temp');
    clearField('ma-gas-pipe-temp');
    clearField('ma-operation-pressure');
    clearField('ma-operation-pressure-low');
    
    // システム情報
    clearField('ma-correction-pressure-high');
    clearField('ma-correction-pressure-low');
    clearField('ma-switch-system');
    clearField('ma-equipment-type');
    clearField('ma-notes');
    
    // 平均値
    clearField('ma-avg-freq');
    clearField('ma-avg-amp');
}

// 平均値を計算（空の値を除外）
function calculateAverage(prefix, fieldName, count = 10) {
    const values = [];
    for (let i = 1; i <= count; i++) {
        const value = parseFloat(document.getElementById(`${prefix}-${fieldName}-${i}`).value);
        if (!isNaN(value) && value !== null) {
            values.push(value);
        }
    }
    if (values.length === 0) return null;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
}

async function saveMeasurementBefore() {
    const acId = parseInt(document.getElementById('mb-ac-id').value);
    if (!acId) {
        alert('エアコンが選択されていません');
        return;
    }
    
    // 平均値を計算
    const avgFreq = calculateAverage('mb', 'outdoor-freq', 10);
    const avgAmp = calculateAverage('mb', 'outdoor-amp', 10);
    
    // 平均値を表示（小数点2桁）
    if (avgFreq !== null) {
        document.getElementById('mb-avg-freq').value = avgFreq.toFixed(2);
    }
    if (avgAmp !== null) {
        document.getElementById('mb-avg-amp').value = avgAmp.toFixed(2);
    }
    
    const data = {
        air_conditioner_id: acId,
        measurement_number: 1,
        status: 'completed',
        
        // 基本情報
        measurement_date: document.getElementById('mb-measurement-date').value || null,
        measurer_name: document.getElementById('mb-measurer-name').value || null,
        manufacturer: document.getElementById('mb-manufacturer').value,
        outdoor_unit_model: document.getElementById('mb-outdoor-model').value,
        refrigerant_type: document.getElementById('mb-refrigerant-type').value,
        refrigerant_recovery_amount: parseFloat(document.getElementById('mb-refrigerant-recovery').value) || null,
        natural_refrigerant_type: document.getElementById('mb-natural-refrigerant-type').value || null,
        natural_refrigerant_amount: parseFloat(document.getElementById('mb-natural-refrigerant-amount').value) || null,
        filling_rate: parseFloat(document.getElementById('mb-filling-rate').value) || null,
        
        // 室内機 交換前
        indoor_intake_temp_before: parseFloat(document.getElementById('mb-indoor-intake-temp').value) || null,
        indoor_discharge_temp_before: parseFloat(document.getElementById('mb-indoor-discharge-temp').value) || null,
        outdoor_temp_before: parseFloat(document.getElementById('mb-outdoor-temp').value) || null,
        
        // 室外機 交換前（10回分）
        outdoor_freq_1_before: parseFloat(document.getElementById('mb-outdoor-freq-1').value) || null,
        outdoor_amp_1_before: parseFloat(document.getElementById('mb-outdoor-amp-1').value) || null,
        outdoor_freq_2_before: parseFloat(document.getElementById('mb-outdoor-freq-2').value) || null,
        outdoor_amp_2_before: parseFloat(document.getElementById('mb-outdoor-amp-2').value) || null,
        outdoor_freq_3_before: parseFloat(document.getElementById('mb-outdoor-freq-3').value) || null,
        outdoor_amp_3_before: parseFloat(document.getElementById('mb-outdoor-amp-3').value) || null,
        outdoor_freq_4_before: parseFloat(document.getElementById('mb-outdoor-freq-4').value) || null,
        outdoor_amp_4_before: parseFloat(document.getElementById('mb-outdoor-amp-4').value) || null,
        outdoor_freq_5_before: parseFloat(document.getElementById('mb-outdoor-freq-5').value) || null,
        outdoor_amp_5_before: parseFloat(document.getElementById('mb-outdoor-amp-5').value) || null,
        outdoor_freq_6_before: parseFloat(document.getElementById('mb-outdoor-freq-6').value) || null,
        outdoor_amp_6_before: parseFloat(document.getElementById('mb-outdoor-amp-6').value) || null,
        outdoor_freq_7_before: parseFloat(document.getElementById('mb-outdoor-freq-7').value) || null,
        outdoor_amp_7_before: parseFloat(document.getElementById('mb-outdoor-amp-7').value) || null,
        outdoor_freq_8_before: parseFloat(document.getElementById('mb-outdoor-freq-8').value) || null,
        outdoor_amp_8_before: parseFloat(document.getElementById('mb-outdoor-amp-8').value) || null,
        outdoor_freq_9_before: parseFloat(document.getElementById('mb-outdoor-freq-9').value) || null,
        outdoor_amp_9_before: parseFloat(document.getElementById('mb-outdoor-amp-9').value) || null,
        outdoor_freq_10_before: parseFloat(document.getElementById('mb-outdoor-freq-10').value) || null,
        outdoor_amp_10_before: parseFloat(document.getElementById('mb-outdoor-amp-10').value) || null,
        
        // その他温度・圧力（交換前）
        discharge_refrigerant_temp_before: parseFloat(document.getElementById('mb-discharge-refrigerant-temp').value) || null,
        intake_refrigerant_temp_before: parseFloat(document.getElementById('mb-intake-refrigerant-temp').value) || null,
        liquid_pipe_temp_before: parseFloat(document.getElementById('mb-liquid-pipe-temp').value) || null,
        gas_pipe_temp_before: parseFloat(document.getElementById('mb-gas-pipe-temp').value) || null,
        operation_pressure_before: parseFloat(document.getElementById('mb-operation-pressure-high').value) || null,
        operation_pressure_low_before: parseFloat(document.getElementById('mb-operation-pressure-low').value) || null,
        
        // システム情報
        switch_system: document.getElementById('mb-switch-system').value || null,
        equipment_type: document.getElementById('mb-equipment-type').value || null,
        correction_pressure_high: parseFloat(document.getElementById('mb-correction-pressure-high').value) || null,
        correction_pressure_low: parseFloat(document.getElementById('mb-correction-pressure-low').value) || null,
        notes: document.getElementById('mb-notes').value || null,
        
        // 平均値
        avg_outdoor_freq_before: avgFreq,
        avg_outdoor_amp_before: avgAmp
    };
    
    try {
        // まず、既存の測定レコードを取得
        let existingMeasurement = null;
        try {
            const response = await axios.get(`/api/measurements/ac/${acId}/before`);
            existingMeasurement = response.data;
        } catch (error) {
            console.log('既存の測定データが見つかりません。新規作成します。');
        }
        
        if (existingMeasurement) {
            // 既存レコードを更新
            await axios.put(`/api/measurements/${existingMeasurement.id}`, {
                ...existingMeasurement,
                ...data
            });
            alert('交換前測定データを更新しました');
        } else {
            // 新規作成
            await axios.post('/api/measurements', data);
            alert('交換前測定データを保存しました');
        }
        
        showCustomerDetail(parseInt(document.getElementById('mb-customer-id').value));
    } catch (error) {
        alert('測定データの登録に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

async function saveMeasurementAfter() {
    const acId = parseInt(document.getElementById('ma-ac-id').value);
    if (!acId) {
        alert('エアコンが選択されていません');
        return;
    }
    
    // 平均値を計算
    const avgFreq = calculateAverage('ma', 'outdoor-freq', 10);
    const avgAmp = calculateAverage('ma', 'outdoor-amp', 10);
    
    // 平均値を表示（小数点2桁）
    if (avgFreq !== null) {
        document.getElementById('ma-avg-freq').value = avgFreq.toFixed(2);
    }
    if (avgAmp !== null) {
        document.getElementById('ma-avg-amp').value = avgAmp.toFixed(2);
    }
    
    try {
        // まず、既存の測定レコードを取得
        let existingMeasurement = null;
        try {
            const response = await axios.get(`/api/measurements/ac/${acId}/before`);
            existingMeasurement = response.data;
        } catch (error) {
            console.log('既存の測定データが見つかりません。新規作成します。');
        }
        
        const data = {
            air_conditioner_id: acId,
            measurement_number: 1,
            status: 'completed',
            
            // 基本情報（既存データがあれば維持、なければ新規）
            measurement_date: document.getElementById('ma-measurement-date').value || existingMeasurement?.measurement_date || null,
            measurer_name: document.getElementById('ma-measurer-name').value || existingMeasurement?.measurer_name || null,
            manufacturer: document.getElementById('ma-manufacturer').value,
            outdoor_unit_model: document.getElementById('ma-outdoor-model').value,
            refrigerant_type: document.getElementById('ma-refrigerant-type').value,
            refrigerant_recovery_amount: parseFloat(document.getElementById('ma-refrigerant-recovery').value) || existingMeasurement?.refrigerant_recovery_amount || null,
            natural_refrigerant_type: document.getElementById('ma-natural-refrigerant-type').value || existingMeasurement?.natural_refrigerant_type || null,
            natural_refrigerant_amount: parseFloat(document.getElementById('ma-natural-refrigerant-amount').value) || existingMeasurement?.natural_refrigerant_amount || null,
            filling_rate: parseFloat(document.getElementById('ma-filling-rate').value) || existingMeasurement?.filling_rate || null,
            
            // 室内機 交換後
            indoor_intake_temp_after: parseFloat(document.getElementById('ma-indoor-intake-temp').value) || null,
            indoor_discharge_temp_after: parseFloat(document.getElementById('ma-indoor-discharge-temp').value) || null,
            outdoor_temp_after: parseFloat(document.getElementById('ma-outdoor-temp').value) || null,
            
            // 室外機 交換後（10回分）
            outdoor_freq_1_after: parseFloat(document.getElementById('ma-outdoor-freq-1').value) || null,
            outdoor_amp_1_after: parseFloat(document.getElementById('ma-outdoor-amp-1').value) || null,
            outdoor_freq_2_after: parseFloat(document.getElementById('ma-outdoor-freq-2').value) || null,
            outdoor_amp_2_after: parseFloat(document.getElementById('ma-outdoor-amp-2').value) || null,
            outdoor_freq_3_after: parseFloat(document.getElementById('ma-outdoor-freq-3').value) || null,
            outdoor_amp_3_after: parseFloat(document.getElementById('ma-outdoor-amp-3').value) || null,
            outdoor_freq_4_after: parseFloat(document.getElementById('ma-outdoor-freq-4').value) || null,
            outdoor_amp_4_after: parseFloat(document.getElementById('ma-outdoor-amp-4').value) || null,
            outdoor_freq_5_after: parseFloat(document.getElementById('ma-outdoor-freq-5').value) || null,
            outdoor_amp_5_after: parseFloat(document.getElementById('ma-outdoor-amp-5').value) || null,
            outdoor_freq_6_after: parseFloat(document.getElementById('ma-outdoor-freq-6').value) || null,
            outdoor_amp_6_after: parseFloat(document.getElementById('ma-outdoor-amp-6').value) || null,
            outdoor_freq_7_after: parseFloat(document.getElementById('ma-outdoor-freq-7').value) || null,
            outdoor_amp_7_after: parseFloat(document.getElementById('ma-outdoor-amp-7').value) || null,
            outdoor_freq_8_after: parseFloat(document.getElementById('ma-outdoor-freq-8').value) || null,
            outdoor_amp_8_after: parseFloat(document.getElementById('ma-outdoor-amp-8').value) || null,
            outdoor_freq_9_after: parseFloat(document.getElementById('ma-outdoor-freq-9').value) || null,
            outdoor_amp_9_after: parseFloat(document.getElementById('ma-outdoor-amp-9').value) || null,
            outdoor_freq_10_after: parseFloat(document.getElementById('ma-outdoor-freq-10').value) || null,
            outdoor_amp_10_after: parseFloat(document.getElementById('ma-outdoor-amp-10').value) || null,
            
            // その他温度・圧力（交換後）
            discharge_refrigerant_temp_after: parseFloat(document.getElementById('ma-discharge-refrigerant-temp').value) || null,
            intake_refrigerant_temp_after: parseFloat(document.getElementById('ma-intake-refrigerant-temp').value) || null,
            liquid_pipe_temp_after: parseFloat(document.getElementById('ma-liquid-pipe-temp').value) || null,
            gas_pipe_temp_after: parseFloat(document.getElementById('ma-gas-pipe-temp').value) || null,
            operation_pressure_after: parseFloat(document.getElementById('ma-operation-pressure-high').value) || null,
            operation_pressure_low_after: parseFloat(document.getElementById('ma-operation-pressure-low').value) || null,
            
            // システム情報
            switch_system: document.getElementById('ma-switch-system').value || existingMeasurement?.switch_system || null,
            equipment_type: document.getElementById('ma-equipment-type').value || existingMeasurement?.equipment_type || null,
            correction_pressure_high: parseFloat(document.getElementById('ma-correction-pressure-high').value) || existingMeasurement?.correction_pressure_high || null,
            correction_pressure_low: parseFloat(document.getElementById('ma-correction-pressure-low').value) || existingMeasurement?.correction_pressure_low || null,
            notes: document.getElementById('ma-notes').value || existingMeasurement?.notes || null,
            
            // 平均値
            avg_outdoor_freq_after: avgFreq,
            avg_outdoor_amp_after: avgAmp
        };
        
        if (existingMeasurement) {
            // 既存レコードを更新
            await axios.put(`/api/measurements/${existingMeasurement.id}`, {
                ...existingMeasurement,
                ...data
            });
            alert('交換後測定データを更新しました');
        } else {
            // 新規作成
            await axios.post('/api/measurements', data);
            alert('交換後測定データを保存しました');
        }
        
        showCustomerDetail(parseInt(document.getElementById('ma-customer-id').value));
    } catch (error) {
        console.error('測定データ保存エラー:', error);
        alert('測定データの登録に失敗しました: ' + (error.response?.data?.error || error.message));
    }
}

// ============================================
// 統計分析
// ============================================

async function loadManufacturerStatistics() {
    try {
        const response = await axios.get('/api/statistics/manufacturers');
        const manufacturers = response.data.manufacturers;
        
        const rankingDiv = document.getElementById('manufacturer-ranking');
        if (manufacturers && manufacturers.length > 0) {
            rankingDiv.innerHTML = `
                <table class="w-full">
                    <thead class="bg-gray-100">
                        <tr>
                            <th class="px-4 py-2 text-left">メーカー</th>
                            <th class="px-4 py-2 text-left">測定済台数</th>
                            <th class="px-4 py-2 text-left">平均削減率</th>
                            <th class="px-4 py-2 text-left">最大削減率</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y">
                        ${manufacturers.map((m, i) => `
                            <tr>
                                <td class="px-4 py-3">
                                    <span class="font-bold text-lg mr-2">${i + 1}.</span>
                                    ${m.manufacturer}
                                </td>
                                <td class="px-4 py-3">${m.measured_units}台</td>
                                <td class="px-4 py-3">
                                    <span class="font-bold text-green-600">
                                        ${m.avg_reduction_rate ? m.avg_reduction_rate.toFixed(1) : '-'}%
                                    </span>
                                </td>
                                <td class="px-4 py-3">${m.max_reduction_rate ? m.max_reduction_rate.toFixed(1) : '-'}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
            
            // チャート描画
            renderReductionRateChart(manufacturers);
        } else {
            rankingDiv.innerHTML = '<p class="text-gray-500">測定データがありません</p>';
        }
    } catch (error) {
        console.error('メーカー統計の取得に失敗:', error);
    }
}

function renderReductionRateChart(data) {
    const ctx = document.getElementById('reduction-rate-chart');
    if (!ctx) return;
    
    if (reductionRateChart) {
        reductionRateChart.destroy();
    }
    
    const labels = data.map(m => m.manufacturer);
    const avgRates = data.map(m => m.avg_reduction_rate || 0);
    
    reductionRateChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '平均削減率 (%)',
                data: avgRates,
                backgroundColor: 'rgba(34, 197, 94, 0.5)',
                borderColor: 'rgb(34, 197, 94)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });
}

// ========== 帳票機能 ==========

// 帳票作成メニューを表示
function showReportMenu() {
    if (!currentCustomerId) {
        alert('顧客を選択してください');
        return;
    }
    document.getElementById('report-menu-modal').classList.remove('hidden');
}

// 帳票作成メニューを閉じる
function closeReportMenu() {
    document.getElementById('report-menu-modal').classList.add('hidden');
}

// 帳票を作成
async function createReport(reportType) {
    try {
        // 顧客データを取得
        const response = await axios.get(`/api/customers/${currentCustomerId}`);
        const { customer, airConditioners } = response.data;

        // すべてのエアコンの測定データを取得
        const measurementPromises = airConditioners.map(async (ac) => {
            try {
                const beforeRes = await axios.get(`/api/measurements/ac/${ac.id}/before`);
                const afterRes = await axios.get(`/api/measurements/ac/${ac.id}/after`);
                return {
                    ...ac,
                    measurementBefore: beforeRes.data,
                    measurementAfter: afterRes.data
                };
            } catch (error) {
                return { ...ac, measurementBefore: null, measurementAfter: null };
            }
        });

        const airConditionersWithMeasurements = await Promise.all(measurementPromises);

        // 空調仕様試算、提案原案、または顧客提案の場合は最新の現状分析試算を取得
        let latestCurrentAnalysis = null;
        if (reportType === 'spec_calculation' || reportType === 'proposal_draft' || reportType === 'customer_proposal') {
            try {
                const reportsResponse = await axios.get(`/api/reports?customer_id=${currentCustomerId}`);
                const reports = reportsResponse.data;
                
                // 現状分析試算を抽出して日付順にソート
                const currentAnalysisReports = reports
                    .filter(r => r.report_type === 'current_analysis')
                    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
                
                if (currentAnalysisReports.length > 0) {
                    // 最新の現状分析試算のデータを取得
                    const latestReport = currentAnalysisReports[0];
                    const reportDetailResponse = await axios.get(`/api/reports/${latestReport.id}`);
                    const reportDetail = reportDetailResponse.data;
                    const reportData = typeof reportDetail.report_data === 'string' 
                        ? JSON.parse(reportDetail.report_data) 
                        : reportDetail.report_data;
                    
                    latestCurrentAnalysis = reportData.currentAnalysis;
                    console.log('最新の現状分析試算を取得:', latestCurrentAnalysis);
                }
            } catch (error) {
                console.error('現状分析試算の取得に失敗:', error);
            }
        }
        
        // 提案原案の場合は最新の見積書を取得
        let latestEstimate = null;
        if (reportType === 'proposal_draft') {
            try {
                const reportsResponse = await axios.get(`/api/reports?customer_id=${currentCustomerId}`);
                const reports = reportsResponse.data;
                
                // 見積書を抽出して日付順にソート
                const estimateReports = reports
                    .filter(r => r.report_type === 'estimate')
                    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
                
                if (estimateReports.length > 0) {
                    // 最新の見積書のデータを取得
                    const latestReport = estimateReports[0];
                    const reportDetailResponse = await axios.get(`/api/reports/${latestReport.id}`);
                    const reportDetail = reportDetailResponse.data;
                    const reportData = typeof reportDetail.report_data === 'string' 
                        ? JSON.parse(reportDetail.report_data) 
                        : reportDetail.report_data;
                    
                    latestEstimate = reportData.estimate;
                    console.log('最新の見積書を取得:', latestEstimate);
                }
            } catch (error) {
                console.error('見積書の取得に失敗:', error);
            }
        }

        // 空調仕様試算データを生成（空調仕様試算、提案原案、または顧客提案の場合）
        let specCalculationData = null;
        if (reportType === 'spec_calculation' || reportType === 'proposal_draft' || reportType === 'customer_proposal') {
            specCalculationData = generateSpecCalculationData(
                customer, 
                airConditionersWithMeasurements, 
                latestCurrentAnalysis || generateCurrentAnalysisData(customer, airConditionersWithMeasurements)
            );
        }

        // 帳票データを作成
        const reportData = {
            customer,
            airConditioners: airConditionersWithMeasurements,
            generatedAt: new Date().toISOString(),
            // 現状分析試算用のデフォルトデータ
            currentAnalysis: reportType === 'current_analysis' ? generateCurrentAnalysisData(customer, airConditionersWithMeasurements) : null,
            // 空調仕様試算用のデフォルトデータ（最新の現状分析試算のデータを参照）
            specCalculation: (reportType === 'spec_calculation' || reportType === 'proposal_draft') ? specCalculationData : null,
            // 見積書データ（提案原案の場合に最新の見積書を含める）
            estimate: reportType === 'proposal_draft' ? latestEstimate : null,
            // 顧客提案用のデフォルトデータ（空調仕様試算のデータを活用）
            customerProposal: reportType === 'customer_proposal' ? generateCustomerProposalData(
                customer,
                airConditionersWithMeasurements,
                specCalculationData
            ) : null
        };

        // 帳票を保存
        const saveResponse = await axios.post('/api/reports', {
            customer_id: currentCustomerId,
            report_type: reportType,
            report_name: getReportName(reportType),
            report_data: JSON.stringify(reportData)
        });

        closeReportMenu();
        
        // 帳票を表示
        window.open(`/report/${saveResponse.data.id}`, '_blank');
        
        // 帳票一覧を更新
        loadReports();
    } catch (error) {
        console.error('帳票作成エラー:', error);
        alert('帳票の作成に失敗しました: ' + error.message);
    }
}

// 現状分析データを生成
function generateCurrentAnalysisData(customer, airConditioners) {
    // デフォルトの開始年月
    const startMonth = '2024/10';
    
    // デフォルトの月データ（2024/10～2025/9）
    const months = [];
    for (let i = 10; i <= 12; i++) {
        months.push(`2024/${i}`);
    }
    for (let i = 1; i <= 9; i++) {
        months.push(`2025/${i}`);
    }
    
    // デフォルト値：各月60,000kWh（5月のみ40,000kWh）
    const monthlyUsage = months.map((month, index) => {
        return index === 7 ? 40000 : 60000; // 8番目（2025/5）は40,000
    });
    
    // 電力単価
    const powerUnitPrice = customer.power_unit_price || 30.0;
    
    // 最小使用電力量
    const minUsage = Math.min(...monthlyUsage);
    
    // 補正空調割合（デフォルト30%）
    const acCorrectionRate = 0.30;
    
    // 空調以外の使用電力量
    const nonAcUsage = minUsage * (1 - acCorrectionRate);
    
    // 空調使用電力量（月別）
    const acMonthlyUsage = monthlyUsage.map(usage => usage - nonAcUsage);
    
    // 総使用電力量
    const totalUsage = monthlyUsage.reduce((sum, val) => sum + val, 0);
    const totalAcUsage = acMonthlyUsage.reduce((sum, val) => sum + val, 0);
    const totalNonAcUsage = nonAcUsage * 12;
    
    return {
        startMonth, // 開始年月を追加
        months,
        powerUnitPrice,
        contractPower: parseFloat(customer.contract_power) || 0,
        monthlyBasicCharge: customer.monthly_basic_charge || 0,
        // 月別使用電力量（4つの料金区分）
        rate1: { unitPrice: 0.00, monthlyUsage: months.map(() => 0) },
        rate2: { unitPrice: powerUnitPrice, monthlyUsage: monthlyUsage },
        rate3: { unitPrice: 0.00, monthlyUsage: months.map(() => 0) },
        rate4: { unitPrice: 0.00, monthlyUsage: months.map(() => 0) },
        // 合計
        totalMonthlyUsage: monthlyUsage,
        totalUsage,
        // 最小使用電力量
        minUsage,
        // 補正空調割合
        acCorrectionRate: acCorrectionRate * 100, // パーセント表示
        nonAcUsage,
        // 空調・空調以外の月別使用電力量
        acMonthlyUsage,
        acMonthlyUsageFixed: months.map(() => nonAcUsage), // 空調以外（固定）
        totalAcUsage,
        totalNonAcUsage,
        acUsageRate: (totalAcUsage / totalUsage * 100).toFixed(1),
        nonAcUsageRate: (totalNonAcUsage / totalUsage * 100).toFixed(1),
        // CO2・省エネ
        co2Factor: 0.00, // t-CO2/kWh（設定可能）
        energySavingPrice: 0.00 // 円/kWh（設定可能）
    };
}

// 空調仕様試算のデフォルトデータを生成
function generateSpecCalculationData(customer, airConditioners, currentAnalysisData) {
    const equipments = airConditioners.map((ac, index) => {
        const coolingCapacity = parseFloat(ac.rated_power_cooling) || 30.40;
        const heatingCapacity = parseFloat(ac.rated_power_heating) || 28.00;
        const units = parseInt(ac.unit_number) || 1;
        const operationRate = ac.compressor_rate ? (ac.compressor_rate > 1 ? ac.compressor_rate + '%' : (ac.compressor_rate * 100) + '%') : '35%';
        const operationRateValue = ac.compressor_rate ? (ac.compressor_rate > 1 ? ac.compressor_rate / 100 : ac.compressor_rate) : 0.35;
        const refrigerant = ac.refrigerant_type || 'R410A';
        const refrigerantCharge = parseFloat(ac.standard_refrigerant_amount) || 18.5;
        const additionalCharge = parseFloat(ac.additional_refrigerant_amount) || 13.0;
        
        // データベースから冷房・暖房の運転時間を取得（デフォルト値も設定）
        const coolingHours = parseInt(ac.cooling_hours_per_day) || 16;
        const coolingDays = parseInt(ac.cooling_days_per_month) || 26;
        const coolingMonths = parseInt(ac.cooling_months_per_year) || 5;
        const heatingHours = parseInt(ac.heating_hours_per_day) || 16;
        const heatingDays = parseInt(ac.heating_days_per_month) || 26;
        const heatingMonths = parseInt(ac.heating_months_per_year) || 4;
        
        // 計算式：冷房kWh = 冷房kW × 台数 × 稼働率% × 冷房時間/日 × 冷房日数/月 × 冷房月数/年
        const coolingUsage = Math.round(coolingCapacity * units * coolingHours * coolingDays * coolingMonths * operationRateValue);
        // 計算式：暖房kWh = 暖房kW × 台数 × 稼働率% × 暖房時間/日 × 暖房日数/月 × 暖房月数/年
        const heatingUsage = Math.round(heatingCapacity * units * heatingHours * heatingDays * heatingMonths * operationRateValue);
        // 年間合計kWh = 冷房kWh + 暖房kWh
        const totalUsage = coolingUsage + heatingUsage;
        
        return {
            location: ac.air_condition_location || `ホール${index + 1}`,
            manufacturer: ac.manufacturer || 'ダイキン',
            model: ac.outdoor_model || 'RXMP500DA/335DA',
            coolingCapacity,
            heatingCapacity,
            units,
            operationRate,
            refrigerant,
            refrigerantCharge,
            additionalCharge,
            coolingHours,
            coolingDays,
            coolingMonths,
            coolingUsage: coolingUsage.toLocaleString(),
            heatingHours,
            heatingDays,
            heatingMonths,
            heatingUsage: heatingUsage.toLocaleString(),
            totalUsage: totalUsage.toLocaleString()
        };
    });
    
    // 合計値を計算
    let totalCapacityCooling = 0;
    let totalCapacityHeating = 0;
    let totalUnits = 0;
    let totalRefrigerantCharge = 0;
    let totalAdditionalCharge = 0;
    let totalCoolingUsage = 0;
    let totalHeatingUsage = 0;
    let totalUsage = 0;
    
    equipments.forEach(eq => {
        totalCapacityCooling += eq.coolingCapacity;
        totalCapacityHeating += eq.heatingCapacity;
        totalUnits += eq.units;
        totalRefrigerantCharge += eq.refrigerantCharge;
        totalAdditionalCharge += eq.additionalCharge;
        totalCoolingUsage += parseInt(eq.coolingUsage.replace(/,/g, '')) || 0;
        totalHeatingUsage += parseInt(eq.heatingUsage.replace(/,/g, '')) || 0;
        totalUsage += parseInt(eq.totalUsage.replace(/,/g, '')) || 0;
    });
    
    // 顧客管理と現状分析試算から単価を取得
    // 削減シミュレーションには空調使用電力量積算の合計を使用
    const annualAcUsage = totalUsage; // 各機器の年間合計の合計
    
    console.log('generateSpecCalculationData - totalUsage (空調使用電力量積算の合計):', totalUsage);
    console.log('generateSpecCalculationData - annualAcUsage (削減シミュレーション用):', annualAcUsage);
    
    // ①省電力機（インバータ）の単価 = 月額基本料金
    const basicRate = parseFloat(customer.monthly_basic_charge) || 0;
    // ②使用電力量削減の単価 = 電力平均単価
    const powerRate = parseFloat(customer.power_unit_price) || 30.00;
    // ③CO2削減金額の単価 = 現状分析試算のCO2係数
    const co2Factor = currentAnalysisData ? (currentAnalysisData.co2Factor || 0.00) : 0.00;
    // ④省エネ削減金額の単価 = 現状分析試算の省エネ単価
    const energySavingPrice = currentAnalysisData ? (currentAnalysisData.energySavingPrice || 0.00) : 0.00;
    
    // 削減量の計算（30%削減を想定）
    const reductionRate = 0.30;
    const reducedUsage = Math.round(annualAcUsage * reductionRate);
    
    // 各項目の削減金額を計算
    // ①省電力機の削減金額 = 対象電力 × 削減率 × 基本料金単価
    const basicRateReduction = Math.round(totalCapacityCooling * reductionRate * basicRate);
    // ②使用電力量削減の金額 = 削減電力量 × 電力単価
    const powerRateReduction = Math.round(reducedUsage * powerRate);
    // ③CO2削減金額 = 削減電力量 × CO2係数
    const co2Reduction = Math.round(reducedUsage * co2Factor);
    // ④省エネ削減金額 = 削減電力量 × 省エネ単価
    const energySavingReduction = Math.round(reducedUsage * energySavingPrice);
    
    return {
        annualUsage: annualAcUsage.toLocaleString() + ' kwh', // 現状分析試算から取得（削減シミュレーション用）
        equipments,
        totals: {
            totalCapacityCooling: totalCapacityCooling.toFixed(2),
            totalCapacityHeating: totalCapacityHeating.toFixed(2),
            totalUnits,
            totalRefrigerantCharge: totalRefrigerantCharge.toFixed(1),
            totalAdditionalCharge: totalAdditionalCharge.toFixed(1),
            totalCoolingUsage: totalCoolingUsage.toLocaleString(),
            totalHeatingUsage: totalHeatingUsage.toLocaleString(),
            totalUsage: totalUsage.toLocaleString() // 各機器の年間合計の合計
        },
        reductionSimulation: {
            reductionMethod: '①省電力機（インバータ）',
            targetCapacity: totalCapacityCooling.toFixed(0) + 'kw',
            reductionRate: (reductionRate * 100) + ' %',
            firstYearMonths: '0 ヶ月',
            firstYearReduction: '0 kw',
            firstYearAmount: '0 円',
            secondYearOnwardMonths: '12 ヶ月',
            secondYearOnwardReduction: Math.round(totalCapacityCooling * reductionRate).toLocaleString() + ' kw',
            secondYearOnwardAmount: basicRateReduction.toLocaleString() + ' 円',
            unitPrice: basicRate.toFixed(2) + ' 円',
            // 使用電力量削減
            powerUnitPrice: powerRate.toFixed(2) + ' 円',
            powerReductionAmount1: powerRateReduction.toLocaleString() + ' 円',
            powerReductionAmount2: powerRateReduction.toLocaleString() + ' 円',
            reducedUsage: reducedUsage.toLocaleString() + ' kwh',
            // CO2削減
            co2UnitPrice: co2Factor.toFixed(2) + ' 円',
            co2ReductionAmount1: co2Reduction.toLocaleString() + ' 円',
            co2ReductionAmount2: co2Reduction.toLocaleString() + ' 円',
            // 省エネ削減
            energySavingUnitPrice: energySavingPrice.toFixed(2) + ' 円',
            energySavingReductionAmount1: energySavingReduction.toLocaleString() + ' 円',
            energySavingReductionAmount2: energySavingReduction.toLocaleString() + ' 円',
            // 合計
            totalReduction1: (powerRateReduction + co2Reduction + energySavingReduction).toLocaleString() + ' 円',
            totalReduction2: (basicRateReduction + powerRateReduction + co2Reduction + energySavingReduction).toLocaleString() + ' 円'
        }
    };
}

// お客様ご提案のデータ生成（空調仕様試算のデータを活用）
function generateCustomerProposalData(customer, airConditioners, specCalculation) {
    // 空調仕様試算のデータがあればそれを使用、なければデフォルト
    const spec = specCalculation || generateSpecCalculationData(customer, airConditioners);
    
    // 削減シミュレーションデータを取得
    const reduction = spec.reductionSimulation;
    
    return {
        greeting: '平素は格別のお引き立てを賜り、厚く御礼申し上げます。\nこの度、貴施設の空調設備について、省エネ化・CO2削減のご提案をさせていただきます。',
        content: '現在ご使用中のエアコンを最新の省エネ型エアコンに更新することで、以下のメリットが期待できます。',
        benefits: `- 電力消費量の削減: 年間 ${reduction.reducedUsage} の削減見込み\n- 電気料金の削減: 1年目 ${reduction.totalReduction1}、2年目以降 ${reduction.totalReduction2}/年 の削減効果\n- CO2排出量の削減: 環境負荷の低減に貢献\n- 快適性の向上: 最新の空調制御技術により、より快適な室内環境を実現`,
        closing: 'ご不明な点がございましたら、お気軽にお問い合わせください。\n何卒よろしくお願い申し上げます。',
        // 削減効果の詳細データ
        reductionDetails: {
            // 年間空調使用電力量
            annualUsage: spec.annualUsage,
            // 削減電力量
            reducedUsage: reduction.reducedUsage,
            reductionRate: reduction.reductionRate,
            // 削減金額の内訳
            powerReduction: {
                amount1: reduction.powerReductionAmount1,
                amount2: reduction.powerReductionAmount2,
                unitPrice: reduction.powerUnitPrice
            },
            co2Reduction: {
                amount1: reduction.co2ReductionAmount1,
                amount2: reduction.co2ReductionAmount2,
                unitPrice: reduction.co2UnitPrice
            },
            energySavingReduction: {
                amount1: reduction.energySavingReductionAmount1,
                amount2: reduction.energySavingReductionAmount2,
                unitPrice: reduction.energySavingUnitPrice
            },
            basicRateReduction: {
                amount: reduction.secondYearOnwardAmount,
                unitPrice: reduction.unitPrice
            },
            // 合計
            total1: reduction.totalReduction1,
            total2: reduction.totalReduction2
        },
        // 対象機器の集計情報
        equipmentSummary: {
            totalUnits: spec.totals.totalUnits,
            totalCapacityCooling: spec.totals.totalCapacityCooling,
            totalCapacityHeating: spec.totals.totalCapacityHeating,
            totalUsage: spec.totals.totalUsage
        }
    };
}

// 帳票名を取得
function getReportName(reportType) {
    const names = {
        'current_analysis': '現状分析試算',
        'spec_calculation': '空調仕様試算',
        'proposal_draft': '提案原案',
        'estimate': '見積書（縦）',
        'customer_proposal': 'お客様ご提案'
    };
    return names[reportType] || '帳票';
}

// 帳票一覧を読み込み
async function loadReports() {
    if (!currentCustomerId) return;

    try {
        const response = await axios.get(`/api/reports?customer_id=${currentCustomerId}`);
        const reports = response.data;

        const container = document.getElementById('reports-list');
        
        if (reports.length === 0) {
            container.innerHTML = '<p class="text-gray-500 text-center py-4">帳票が作成されていません</p>';
            return;
        }

        container.innerHTML = `
            <div class="overflow-x-auto">
                <table class="min-w-full">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">帳票名</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">作成日時</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
                        ${reports.map(report => `
                            <tr>
                                <td class="px-6 py-4 whitespace-nowrap">
                                    <i class="fas fa-file-alt mr-2 text-gray-400"></i>
                                    ${report.report_name}
                                </td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                    ${new Date(report.created_at).toLocaleString('ja-JP')}
                                </td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm">
                                    <button onclick="window.open('/report/${report.id}', '_blank')" class="text-blue-600 hover:text-blue-800 mr-3">
                                        <i class="fas fa-eye mr-1"></i>表示
                                    </button>
                                    <button onclick="printReport(${report.id})" class="text-green-600 hover:text-green-800 mr-3">
                                        <i class="fas fa-print mr-1"></i>印刷
                                    </button>
                                    <button onclick="deleteReport(${report.id})" class="text-red-600 hover:text-red-800">
                                        <i class="fas fa-trash mr-1"></i>削除
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        console.error('帳票一覧の取得に失敗:', error);
    }
}

// 帳票を印刷
function printReport(reportId) {
    window.open(`/report/${reportId}?print=true`, '_blank');
}

// 帳票を削除
async function deleteReport(reportId) {
    if (!confirm('この帳票を削除してもよろしいですか？')) {
        return;
    }

    try {
        await axios.delete(`/api/reports/${reportId}`);
        alert('帳票を削除しました');
        loadReports();
    } catch (error) {
        console.error('帳票削除エラー:', error);
        alert('帳票の削除に失敗しました');
    }
}

// ============================================
// エアコン機器一覧機能
// ============================================

// 全エアコン機器一覧を表示
async function showAllAirConditioners() {
    hideAllSections();
    document.getElementById('all-air-conditioners').classList.remove('hidden');
    
    try {
        const response = await axios.get('/api/air-conditioners/all');
        const airConditioners = response.data.airConditioners || [];
        
        const container = document.getElementById('all-air-conditioners-list');
        
        if (airConditioners.length === 0) {
            container.innerHTML = `
                <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
                    <i class="fas fa-info-circle text-yellow-600 text-3xl mb-3"></i>
                    <p class="text-gray-600">登録されているエアコン機器がありません</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = `
            <div class="bg-white rounded-lg shadow overflow-hidden">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">顧客名</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">組織</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">設置場所</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">メーカー</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">型番</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">定格電力（冷房）</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">台数</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
                        ${airConditioners.map(ac => `
                            <tr class="hover:bg-gray-50 cursor-pointer" onclick="showAirConditionerDetails(${ac.id})">
                                <td class="px-6 py-4 whitespace-nowrap">
                                    <div class="text-sm font-medium text-gray-900">${ac.customer_name || '不明'}</div>
                                    <div class="text-sm text-gray-500">${ac.customer_facility_name || ''}</div>
                                </td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.organization_name || '-'}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.location || '-'}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.manufacturer || '-'}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.model || '-'}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.rated_power_cooling || '-'} kW</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.unit_count || 1}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm">
                                    <button onclick="event.stopPropagation(); showAirConditionerDetails(${ac.id})" class="text-blue-600 hover:text-blue-800">
                                        <i class="fas fa-eye mr-1"></i>詳細
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        console.error('エアコン機器一覧取得エラー:', error);
        alert('エアコン機器一覧の取得に失敗しました');
    }
}

// エアコン機器詳細を表示（モーダル）
async function showAirConditionerDetails(acId) {
    try {
        const response = await axios.get(`/api/air-conditioners/${acId}/details`);
        const { airConditioner, measurement, hasBeforeData, hasAfterData } = response.data;
        
        // 測定データボタンのHTML
        let measurementButtons = '';
        if (hasBeforeData || hasAfterData) {
            measurementButtons = `
                <div class="mt-6 pt-6 border-t border-gray-200">
                    <h4 class="text-lg font-semibold mb-4">測定データ</h4>
                    <div class="flex gap-4">
                        ${hasBeforeData ? `
                            <button onclick="showMeasurementDetails(${acId}, 'before')" class="flex-1 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700">
                                <i class="fas fa-clipboard-list mr-2"></i>交換前測定データ
                            </button>
                        ` : ''}
                        ${hasAfterData ? `
                            <button onclick="showMeasurementDetails(${acId}, 'after')" class="flex-1 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700">
                                <i class="fas fa-clipboard-check mr-2"></i>交換後測定データ
                            </button>
                        ` : ''}
                    </div>
                </div>
            `;
        }
        
        // モーダルを作成
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50';
        modal.innerHTML = `
            <div class="relative top-20 mx-auto p-8 border w-full max-w-4xl shadow-lg rounded-lg bg-white">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="text-2xl font-bold text-gray-900">
                        <i class="fas fa-wind text-blue-600 mr-2"></i>エアコン機器詳細
                    </h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-600">
                        <i class="fas fa-times text-2xl"></i>
                    </button>
                </div>
                
                <div class="space-y-6">
                    <!-- 顧客情報（顧客詳細へは遷移しない） -->
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3 text-gray-700">
                            <i class="fas fa-building mr-2"></i>顧客情報
                        </h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">顧客名</p>
                                <p class="font-medium">${airConditioner.customer_name || '不明'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">施設名</p>
                                <p class="font-medium">${airConditioner.customer_facility_name || '-'}</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 機器基本情報 -->
                    <div class="bg-blue-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3 text-blue-800">
                            <i class="fas fa-info-circle mr-2"></i>機器基本情報
                        </h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">設置場所</p>
                                <p class="font-medium">${airConditioner.location || '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">メーカー</p>
                                <p class="font-medium">${airConditioner.manufacturer || '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">型番</p>
                                <p class="font-medium">${airConditioner.model || '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">設置年</p>
                                <p class="font-medium">${airConditioner.installation_year || '-'}年</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">台数</p>
                                <p class="font-medium">${airConditioner.unit_count || 1}台</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 定格電力情報 -->
                    <div class="bg-green-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3 text-green-800">
                            <i class="fas fa-bolt mr-2"></i>定格電力
                        </h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">定格電力（冷房）</p>
                                <p class="font-medium text-lg">${airConditioner.rated_power_cooling || '-'} kW</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">定格電力（暖房）</p>
                                <p class="font-medium text-lg">${airConditioner.rated_power_heating || '-'} kW</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 冷媒情報 -->
                    <div class="bg-yellow-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3 text-yellow-800">
                            <i class="fas fa-flask mr-2"></i>冷媒情報
                        </h4>
                        <div class="grid grid-cols-3 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">冷媒種類</p>
                                <p class="font-medium">${airConditioner.refrigerant_type || '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">標準冷媒量</p>
                                <p class="font-medium">${airConditioner.standard_refrigerant_amount || '-'} kg</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">追加冷媒量</p>
                                <p class="font-medium">${airConditioner.additional_refrigerant_amount || '-'} kg</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 運転情報 -->
                    <div class="bg-purple-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3 text-purple-800">
                            <i class="fas fa-clock mr-2"></i>運転情報
                        </h4>
                        <div class="grid grid-cols-2 gap-6">
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-2">冷房運転</p>
                                <div class="space-y-2">
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-600">時間/日:</span>
                                        <span class="font-medium">${airConditioner.cooling_hours_per_day || '-'}時間</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-600">日数/月:</span>
                                        <span class="font-medium">${airConditioner.cooling_days_per_month || '-'}日</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-600">月数/年:</span>
                                        <span class="font-medium">${airConditioner.cooling_months_per_year || '-'}ヶ月</span>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-2">暖房運転</p>
                                <div class="space-y-2">
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-600">時間/日:</span>
                                        <span class="font-medium">${airConditioner.heating_hours_per_day || '-'}時間</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-600">日数/月:</span>
                                        <span class="font-medium">${airConditioner.heating_days_per_month || '-'}日</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-600">月数/年:</span>
                                        <span class="font-medium">${airConditioner.heating_months_per_year || '-'}ヶ月</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    ${measurementButtons}
                </div>
                
                <div class="mt-6 flex justify-end">
                    <button onclick="this.closest('.fixed').remove()" class="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600">
                        <i class="fas fa-times mr-2"></i>閉じる
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    } catch (error) {
        console.error('エアコン詳細取得エラー:', error);
        alert('エアコン詳細の取得に失敗しました');
    }
}

// 測定データ詳細を表示（モーダル）
async function showMeasurementDetails(acId, type) {
    try {
        const response = await axios.get(`/api/measurements/ac/${acId}/${type}`);
        const measurement = response.data.measurement;
        
        if (!measurement) {
            alert('測定データが見つかりません');
            return;
        }
        
        const typeLabel = type === 'before' ? '交換前' : '交換後';
        const suffix = type === 'before' ? '_before' : '_after';
        
        // フィールド名を取得
        const outdoorTemp = measurement[`outdoor_temp${suffix}`];
        const indoorIntakeTemp = measurement[`indoor_intake_temp${suffix}`];
        const indoorDischargeTemp = measurement[`indoor_discharge_temp${suffix}`];
        const avgOutdoorAmp = measurement[`avg_outdoor_amp${suffix}`];
        const avgOutdoorFreq = measurement[`avg_outdoor_freq${suffix}`];
        const operationPressure = measurement[`operation_pressure${suffix}`];
        const operationPressureLow = measurement[`operation_pressure_low${suffix}`];
        
        // モーダルを作成
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50';
        modal.innerHTML = `
            <div class="relative top-10 mx-auto p-8 border w-full max-w-5xl shadow-lg rounded-lg bg-white">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="text-2xl font-bold text-gray-900">
                        <i class="fas fa-clipboard-check text-blue-600 mr-2"></i>${typeLabel}測定データ
                    </h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-600">
                        <i class="fas fa-times text-2xl"></i>
                    </button>
                </div>
                
                <div class="space-y-6">
                    <!-- 測定基本情報 -->
                    <div class="bg-blue-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3">測定基本情報</h4>
                        <div class="grid grid-cols-3 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">測定日</p>
                                <p class="font-medium">${measurement.measurement_date ? new Date(measurement.measurement_date).toLocaleDateString('ja-JP') : '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">測定者</p>
                                <p class="font-medium">${measurement.measurer_name || '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">メーカー</p>
                                <p class="font-medium">${measurement.manufacturer || '-'}</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 温度データ -->
                    <div class="bg-green-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3">温度データ</h4>
                        <div class="grid grid-cols-3 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">外気温度</p>
                                <p class="font-medium text-lg">${outdoorTemp !== null && outdoorTemp !== undefined ? outdoorTemp + '°C' : '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">室内吸込温度</p>
                                <p class="font-medium text-lg">${indoorIntakeTemp !== null && indoorIntakeTemp !== undefined ? indoorIntakeTemp + '°C' : '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">室内吹出温度</p>
                                <p class="font-medium text-lg">${indoorDischargeTemp !== null && indoorDischargeTemp !== undefined ? indoorDischargeTemp + '°C' : '-'}</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 電流・周波数データ -->
                    <div class="bg-yellow-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3">室外機データ</h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">平均電流</p>
                                <p class="font-medium text-lg">${avgOutdoorAmp !== null && avgOutdoorAmp !== undefined ? avgOutdoorAmp + ' A' : '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">平均周波数</p>
                                <p class="font-medium text-lg">${avgOutdoorFreq !== null && avgOutdoorFreq !== undefined ? avgOutdoorFreq + ' Hz' : '-'}</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 圧力データ -->
                    <div class="bg-purple-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3">圧力データ</h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">運転圧力（高圧）</p>
                                <p class="font-medium text-lg">${operationPressure !== null && operationPressure !== undefined ? operationPressure + ' MPa' : '-'}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">運転圧力（低圧）</p>
                                <p class="font-medium text-lg">${operationPressureLow !== null && operationPressureLow !== undefined ? operationPressureLow + ' MPa' : '-'}</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 冷媒情報 -->
                    ${measurement.refrigerant_type ? `
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3">冷媒情報</h4>
                        <div class="grid grid-cols-3 gap-4">
                            <div>
                                <p class="text-sm text-gray-600">冷媒種類</p>
                                <p class="font-medium">${measurement.refrigerant_type}</p>
                            </div>
                            <div>
                                <p class="text-sm text-gray-600">回収量</p>
                                <p class="font-medium">${measurement.refrigerant_recovery_amount || '-'} kg</p>
                            </div>
                            ${measurement.natural_refrigerant_type ? `
                            <div>
                                <p class="text-sm text-gray-600">自然冷媒</p>
                                <p class="font-medium">${measurement.natural_refrigerant_type} (${measurement.natural_refrigerant_amount || '-'} kg)</p>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                    ` : ''}
                    
                    <!-- 備考 -->
                    ${measurement.notes ? `
                    <div class="bg-red-50 p-4 rounded-lg">
                        <h4 class="text-lg font-semibold mb-3">備考</h4>
                        <p class="text-gray-700 whitespace-pre-wrap">${measurement.notes}</p>
                    </div>
                    ` : ''}
                </div>
                
                <div class="mt-6 flex justify-end">
                    <button onclick="this.closest('.fixed').remove()" class="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600">
                        <i class="fas fa-times mr-2"></i>閉じる
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    } catch (error) {
        console.error('測定データ取得エラー:', error);
        alert('測定データの取得に失敗しました');
    }
}

// ============================================
// 検索機能
// ============================================

// 顧客一覧の検索フィルター
let allCustomers = []; // グローバル変数で顧客データを保持

async function loadCustomersWithSearch() {
    try {
        const response = await axios.get('/api/customers');
        allCustomers = response.data.customers;
        
        // フィルター選択肢を構築
        populateCustomerFilters();
        
        renderCustomers(allCustomers);
    } catch (error) {
        console.error('顧客一覧の取得に失敗:', error);
    }
}

function populateCustomerFilters() {
    // 組織のユニークな値を取得
    const organizations = [...new Set(allCustomers.map(c => ({
        id: c.organization_id,
        name: c.organization_name
    })).filter(org => org.id).map(org => JSON.stringify(org)))].map(str => JSON.parse(str));
    organizations.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const organizationSelect = document.getElementById('customer-organization-filter');
    organizationSelect.innerHTML = '<option value="">すべて</option>';
    organizations.forEach(org => {
        const option = document.createElement('option');
        option.value = org.id;
        option.textContent = org.name || '-';
        organizationSelect.appendChild(option);
    });
    
    // 電力会社のユニークな値を取得
    const powerCompanies = [...new Set(allCustomers.map(c => c.power_company).filter(Boolean))].sort();
    const powerCompanySelect = document.getElementById('customer-power-company-filter');
    powerCompanySelect.innerHTML = '<option value="">すべて</option>';
    powerCompanies.forEach(company => {
        const option = document.createElement('option');
        option.value = company;
        option.textContent = company;
        powerCompanySelect.appendChild(option);
    });
    
    // 契約種別のユニークな値を取得
    const contractTypes = [...new Set(allCustomers.map(c => c.power_contract_type).filter(Boolean))].sort();
    const contractTypeSelect = document.getElementById('customer-contract-type-filter');
    contractTypeSelect.innerHTML = '<option value="">すべて</option>';
    contractTypes.forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = type;
        contractTypeSelect.appendChild(option);
    });
}

function renderCustomers(customers) {
    const tbody = document.getElementById('customers-table-body');
    tbody.innerHTML = '';
    
    if (customers.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="px-6 py-8 text-center text-gray-500">
                    <i class="fas fa-search text-3xl mb-2"></i>
                    <p>該当する顧客が見つかりません</p>
                </td>
            </tr>
        `;
        return;
    }
    
    customers.forEach(customer => {
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="px-6 py-4">${customer.name || customer.customer_name}</td>
            <td class="px-6 py-4">${customer.organization_name || '-'}</td>
            <td class="px-6 py-4">${customer.facility_name || '-'}</td>
            <td class="px-6 py-4">${customer.power_company || '-'}</td>
            <td class="px-6 py-4">${new Date(customer.created_at).toLocaleDateString('ja-JP')}</td>
            <td class="px-6 py-4">
                <button onclick="showCustomerDetail(${customer.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                    <i class="fas fa-eye"></i> 詳細
                </button>
                <button onclick="deleteCustomer(${customer.id})" class="text-red-600 hover:text-red-800">
                    <i class="fas fa-trash"></i> 削除
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function filterCustomers() {
    const searchTerm = document.getElementById('customer-search').value.toLowerCase();
    const organizationFilter = document.getElementById('customer-organization-filter').value;
    const powerCompanyFilter = document.getElementById('customer-power-company-filter').value;
    const contractTypeFilter = document.getElementById('customer-contract-type-filter').value;
    
    const filtered = allCustomers.filter(customer => {
        // 検索語フィルター
        const name = (customer.name || customer.customer_name || '').toLowerCase();
        const facility = (customer.facility_name || '').toLowerCase();
        const powerCompany = (customer.power_company || '').toLowerCase();
        const matchesSearch = searchTerm === '' || 
                             name.includes(searchTerm) || 
                             facility.includes(searchTerm) || 
                             powerCompany.includes(searchTerm);
        
        // 組織フィルター
        const matchesOrganization = organizationFilter === '' || (customer.organization_id && customer.organization_id.toString() === organizationFilter);
        
        // 電力会社フィルター
        const matchesPowerCompany = powerCompanyFilter === '' || customer.power_company === powerCompanyFilter;
        
        // 契約種別フィルター
        const matchesContractType = contractTypeFilter === '' || customer.power_contract_type === contractTypeFilter;
        
        return matchesSearch && matchesOrganization && matchesPowerCompany && matchesContractType;
    });
    
    renderCustomers(filtered);
}

function clearCustomerFilters() {
    document.getElementById('customer-search').value = '';
    document.getElementById('customer-organization-filter').value = '';
    document.getElementById('customer-power-company-filter').value = '';
    document.getElementById('customer-contract-type-filter').value = '';
    renderCustomers(allCustomers);
}

// エアコン機器一覧の検索フィルター
let allAirConditioners = []; // グローバル変数でエアコンデータを保持

async function showAllAirConditionersWithSearch() {
    hideAllSections();
    document.getElementById('all-air-conditioners').classList.remove('hidden');
    
    try {
        const response = await axios.get('/api/air-conditioners/all');
        allAirConditioners = response.data.airConditioners || [];
        
        // フィルター選択肢を構築
        populateAirConditionerFilters();
        
        renderAirConditioners(allAirConditioners);
    } catch (error) {
        console.error('エアコン機器一覧取得エラー:', error);
        alert('エアコン機器一覧の取得に失敗しました');
    }
}

function populateAirConditionerFilters() {
    // 組織のユニークな値を取得
    const organizations = [...new Set(allAirConditioners.map(ac => ({
        id: ac.organization_id,
        name: ac.organization_name
    })).filter(org => org.id).map(org => JSON.stringify(org)))].map(str => JSON.parse(str));
    organizations.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const organizationSelect = document.getElementById('ac-organization-filter');
    organizationSelect.innerHTML = '<option value="">すべて</option>';
    organizations.forEach(org => {
        const option = document.createElement('option');
        option.value = org.id;
        option.textContent = org.name || '-';
        organizationSelect.appendChild(option);
    });
    
    // メーカーのユニークな値を取得
    const manufacturers = [...new Set(allAirConditioners.map(ac => ac.manufacturer).filter(Boolean))].sort();
    const manufacturerSelect = document.getElementById('ac-manufacturer-filter');
    manufacturerSelect.innerHTML = '<option value="">すべて</option>';
    manufacturers.forEach(manufacturer => {
        const option = document.createElement('option');
        option.value = manufacturer;
        option.textContent = manufacturer;
        manufacturerSelect.appendChild(option);
    });
    
    // 冷媒タイプのユニークな値を取得
    const refrigerants = [...new Set(allAirConditioners.map(ac => ac.refrigerant_type).filter(Boolean))].sort();
    const refrigerantSelect = document.getElementById('ac-refrigerant-filter');
    refrigerantSelect.innerHTML = '<option value="">すべて</option>';
    refrigerants.forEach(refrigerant => {
        const option = document.createElement('option');
        option.value = refrigerant;
        option.textContent = refrigerant;
        refrigerantSelect.appendChild(option);
    });
    
    // 設置場所のユニークな値を取得
    const locations = [...new Set(allAirConditioners.map(ac => ac.location).filter(Boolean))].sort();
    const locationSelect = document.getElementById('ac-location-filter');
    locationSelect.innerHTML = '<option value="">すべて</option>';
    locations.forEach(location => {
        const option = document.createElement('option');
        option.value = location;
        option.textContent = location;
        locationSelect.appendChild(option);
    });
}

function renderAirConditioners(airConditioners) {
    const container = document.getElementById('all-air-conditioners-list');
    
    if (airConditioners.length === 0) {
        container.innerHTML = `
            <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
                <i class="fas fa-info-circle text-yellow-600 text-3xl mb-3"></i>
                <p class="text-gray-600">該当するエアコン機器が見つかりません</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="bg-white rounded-lg shadow overflow-hidden">
            <table class="min-w-full divide-y divide-gray-200">
                <thead class="bg-gray-50">
                    <tr>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">顧客名</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">組織</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">設置場所</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">メーカー</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">型番</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">定格電力（冷房）</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">台数</th>
                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                    </tr>
                </thead>
                <tbody class="bg-white divide-y divide-gray-200">
                    ${airConditioners.map(ac => `
                        <tr class="hover:bg-gray-50 cursor-pointer" onclick="showAirConditionerDetails(${ac.id})">
                            <td class="px-6 py-4 whitespace-nowrap">
                                <div class="text-sm font-medium text-gray-900">${ac.customer_name || '不明'}</div>
                                <div class="text-sm text-gray-500">${ac.customer_facility_name || ''}</div>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.organization_name || '-'}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.location || '-'}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.manufacturer || '-'}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.model || '-'}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.rated_power_cooling || '-'} kW</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${ac.unit_count || 1}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm">
                                <button onclick="event.stopPropagation(); showAirConditionerDetails(${ac.id})" class="text-blue-600 hover:text-blue-800">
                                    <i class="fas fa-eye mr-1"></i>詳細
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function filterAirConditioners() {
    const searchTerm = document.getElementById('ac-search').value.toLowerCase();
    const organizationFilter = document.getElementById('ac-organization-filter').value;
    const manufacturerFilter = document.getElementById('ac-manufacturer-filter').value;
    const refrigerantFilter = document.getElementById('ac-refrigerant-filter').value;
    const locationFilter = document.getElementById('ac-location-filter').value;
    
    const filtered = allAirConditioners.filter(ac => {
        // 検索語フィルター
        const manufacturer = (ac.manufacturer || '').toLowerCase();
        const model = (ac.model || '').toLowerCase();
        const location = (ac.location || '').toLowerCase();
        const acLocation = (ac.ac_location || '').toLowerCase();
        const customerName = (ac.customer_name || '').toLowerCase();
        const matchesSearch = searchTerm === '' || 
                             manufacturer.includes(searchTerm) || 
                             model.includes(searchTerm) || 
                             location.includes(searchTerm) ||
                             acLocation.includes(searchTerm) ||
                             customerName.includes(searchTerm);
        
        // 組織フィルター
        const matchesOrganization = organizationFilter === '' || (ac.organization_id && ac.organization_id.toString() === organizationFilter);
        
        // メーカーフィルター
        const matchesManufacturer = manufacturerFilter === '' || ac.manufacturer === manufacturerFilter;
        
        // 冷媒タイプフィルター
        const matchesRefrigerant = refrigerantFilter === '' || ac.refrigerant_type === refrigerantFilter;
        
        // 設置場所フィルター
        const matchesLocation = locationFilter === '' || ac.location === locationFilter;
        
        return matchesSearch && matchesOrganization && matchesManufacturer && matchesRefrigerant && matchesLocation;
    });
    
    renderAirConditioners(filtered);
}

function clearAirConditionerFilters() {
    document.getElementById('ac-search').value = '';
    document.getElementById('ac-organization-filter').value = '';
    document.getElementById('ac-manufacturer-filter').value = '';
    document.getElementById('ac-refrigerant-filter').value = '';
    document.getElementById('ac-location-filter').value = '';
    renderAirConditioners(allAirConditioners);
}

// 既存のloadCustomers関数を上書き
loadCustomers = loadCustomersWithSearch;

// 既存のshowAllAirConditioners関数を上書き
showAllAirConditioners = showAllAirConditionersWithSearch;
