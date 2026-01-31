// 帳票編集フォームのヘルパー関数

export function renderCurrentAnalysisEditForm(reportData: any): string {
  const ca = reportData.currentAnalysis || {};
  const months = ca.months || [];
  const monthlyUsage = ca.rate2?.monthlyUsage || [];
  const startMonth = ca.startMonth || '2024/10';

  // 月別ヘッダーを生成
  const monthHeaders = months.map(m => `<th class="border border-gray-300 p-2 text-sm">${m}</th>`).join('');
  
  // 月別入力欄を生成
  const monthInputs = months.map((m, i) => `
    <td class="border border-gray-300 p-2">
      <input type="number" id="usage_${i}" value="${monthlyUsage[i] || 60000}" class="w-full px-2 py-1 border rounded text-right">
    </td>
  `).join('');

  return `
    <div class="space-y-6">
      <div>
        <h3 class="text-lg font-bold mb-4">期間設定</h3>
        <div class="grid grid-cols-3 gap-4">
          <div>
            <label class="block text-sm font-medium mb-2">開始年月（YYYY/MM）</label>
            <input type="text" id="startMonth" value="${startMonth}" placeholder="2024/10" class="w-full px-4 py-2 border rounded-lg" onchange="updateMonthHeaders()">
            <p class="text-xs text-gray-500 mt-1">例: 2024/10（以降12ヶ月分を自動生成）</p>
          </div>
        </div>
      </div>
      
      <div>
        <h3 class="text-lg font-bold mb-4">契約情報</h3>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium mb-2">電力単価（円/kWh）</label>
            <input type="number" step="0.01" id="powerUnitPrice" value="${ca.powerUnitPrice || 30.0}" class="w-full px-4 py-2 border rounded-lg">
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">契約電力（kW）（顧客管理から取得）</label>
            <input type="number" step="0.1" id="contractPower" value="${ca.contractPower || 0}" class="w-full px-4 py-2 border rounded-lg bg-gray-100" readonly>
            <p class="text-xs text-gray-500 mt-1">※顧客管理の契約電力と同じ値です</p>
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">月額基本料金（円）</label>
            <input type="number" step="0.01" id="monthlyBasicCharge" value="${ca.monthlyBasicCharge || 0}" class="w-full px-4 py-2 border rounded-lg">
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">補正空調割合（%）</label>
            <input type="number" step="0.1" id="acCorrectionRate" value="${ca.acCorrectionRate || 30.0}" class="w-full px-4 py-2 border rounded-lg">
            <p class="text-xs text-gray-500 mt-1">最低使用電力量該当月においても空調を使用している割合</p>
          </div>
        </div>
      </div>
      
      <div>
        <h3 class="text-lg font-bold mb-4">月別使用電力量（kWh）</h3>
        <div class="overflow-x-auto">
          <table class="min-w-full border-collapse border border-gray-300">
            <thead>
              <tr class="bg-gray-100" id="month-headers">
                ${monthHeaders}
              </tr>
            </thead>
            <tbody>
              <tr id="usage-inputs">
                ${monthInputs}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      
      <div>
        <h3 class="text-lg font-bold mb-4">CO2・省エネ係数</h3>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium mb-2">CO2排出係数</label>
            <input type="number" step="0.0001" id="co2EmissionFactor" value="${ca.co2EmissionFactor || 0.000434}" class="w-full px-4 py-2 border rounded-lg">
            <p class="text-xs text-gray-500 mt-1">例: 0.000434（九州電力の値）</p>
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">省エネ単価（円/kWh）</label>
            <input type="number" step="0.01" id="energySavingPrice" value="${ca.energySavingPrice || 0.00}" class="w-full px-4 py-2 border rounded-lg">
            <p class="text-xs text-gray-500 mt-1">例: 5.00（省エネ金額計算用）</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderSpecCalculationEditForm(reportData: any): string {
  const spec = reportData.specCalculation || {};
  const equipments = spec.equipments || [];
  
  // 機器リストを生成
  const equipmentList = equipments.map((eq: any, i: number) => `
    <div class="border border-gray-300 rounded-lg p-4 bg-gray-50" data-index="${i}">
      <div class="flex justify-between items-center mb-4">
        <h4 class="font-bold">機器 ${i + 1}</h4>
        <button type="button" onclick="removeEquipment(${i})" class="text-red-600 hover:text-red-800">
          <i class="fas fa-trash"></i> 削除
        </button>
      </div>
      <div class="grid grid-cols-4 gap-3">
        <div><label class="block text-xs mb-1">空調場所</label><input type="text" class="eq-location w-full px-2 py-1 border rounded text-sm" value="${eq.location || ''}"></div>
        <div><label class="block text-xs mb-1">メーカー</label><input type="text" class="eq-manufacturer w-full px-2 py-1 border rounded text-sm" value="${eq.manufacturer || ''}"></div>
        <div><label class="block text-xs mb-1">室外機型番</label><input type="text" class="eq-model w-full px-2 py-1 border rounded text-sm" value="${eq.model || ''}"></div>
        <div><label class="block text-xs mb-1">冷房定格電力 [kw]</label><input type="number" step="0.01" class="eq-cooling-capacity w-full px-2 py-1 border rounded text-sm" value="${eq.coolingCapacity || 0}"></div>
        <div><label class="block text-xs mb-1">暖房定格電力 [kw]</label><input type="number" step="0.01" class="eq-heating-capacity w-full px-2 py-1 border rounded text-sm" value="${eq.heatingCapacity || 0}"></div>
        <div><label class="block text-xs mb-1">台数</label><input type="number" class="eq-units w-full px-2 py-1 border rounded text-sm" value="${eq.units || 1}"></div>
        <div><label class="block text-xs mb-1">圧縮機稼働率 [%]</label><input type="text" class="eq-operation-rate w-full px-2 py-1 border rounded text-sm" value="${eq.operationRate || '35%'}"></div>
        <div><label class="block text-xs mb-1">冷媒種類</label><input type="text" class="eq-refrigerant w-full px-2 py-1 border rounded text-sm" value="${eq.refrigerant || 'R410A'}"></div>
        <div><label class="block text-xs mb-1">冷媒封入量 [kg]</label><input type="number" step="0.1" class="eq-refrigerant-charge w-full px-2 py-1 border rounded text-sm" value="${eq.refrigerantCharge || 0}"></div>
        <div><label class="block text-xs mb-1">冷媒追加量 [kg]</label><input type="number" step="0.1" class="eq-additional-charge w-full px-2 py-1 border rounded text-sm" value="${eq.additionalCharge || 0}"></div>
        <div><label class="block text-xs mb-1">冷房 時間/日</label><input type="number" class="eq-cooling-hours w-full px-2 py-1 border rounded text-sm" value="${eq.coolingHours || 16}"></div>
        <div><label class="block text-xs mb-1">冷房 日/月</label><input type="number" class="eq-cooling-days w-full px-2 py-1 border rounded text-sm" value="${eq.coolingDays || 26}"></div>
        <div><label class="block text-xs mb-1">冷房 月/年</label><input type="number" class="eq-cooling-months w-full px-2 py-1 border rounded text-sm" value="${eq.coolingMonths || 5}"></div>
        <div><label class="block text-xs mb-1">冷房電力量 [kwh]</label><input type="text" class="eq-cooling-usage w-full px-2 py-1 border rounded text-sm bg-gray-100" readonly value="${eq.coolingUsage || '0'}"></div>
        <div><label class="block text-xs mb-1">暖房 時間/日</label><input type="number" class="eq-heating-hours w-full px-2 py-1 border rounded text-sm" value="${eq.heatingHours || 16}"></div>
        <div><label class="block text-xs mb-1">暖房 日/月</label><input type="number" class="eq-heating-days w-full px-2 py-1 border rounded text-sm" value="${eq.heatingDays || 26}"></div>
        <div><label class="block text-xs mb-1">暖房 月/年</label><input type="number" class="eq-heating-months w-full px-2 py-1 border rounded text-sm" value="${eq.heatingMonths || 4}"></div>
        <div><label class="block text-xs mb-1">暖房電力量 [kwh]</label><input type="text" class="eq-heating-usage w-full px-2 py-1 border rounded text-sm bg-gray-100" readonly value="${eq.heatingUsage || '0'}"></div>
        <div><label class="block text-xs mb-1">年間合計 [kwh]</label><input type="text" class="eq-total-usage w-full px-2 py-1 border rounded text-sm bg-gray-100 font-bold" readonly value="${eq.totalUsage || '0'}"></div>
      </div>
    </div>
  `).join('');

  return `
    <div class="space-y-6">
      <div>
        <h3 class="text-lg font-bold mb-4">年間空調使用電力量</h3>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium mb-2">年間空調使用電力量（本工事空調対象）</label>
            <input type="text" id="annualUsage" value="${spec.annualUsage || '360,296 kwh'}" class="w-full px-4 py-2 border rounded-lg">
          </div>
        </div>
      </div>
      
      <div>
        <h3 class="text-lg font-bold mb-4">機器リスト</h3>
        <div id="equipment-list" class="space-y-4">
          ${equipmentList}
        </div>
        <button type="button" onclick="addEquipment()" class="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          <i class="fas fa-plus mr-2"></i>機器を追加
        </button>
      </div>
    </div>
  `;
}

export function renderProposalDraftEditForm(reportData: any): string {
  const proposal = reportData.proposalDraft || {};
  const spec = reportData.specCalculation || {};
  const reduction = spec.reductionSimulation || {};
  const defaultInvestment = proposal.investmentCost || 10487024;

  return `
    <div class="space-y-6">
      <div class="bg-blue-50 p-4 rounded-lg mb-4">
        <p class="text-sm text-gray-700">
          <i class="fas fa-info-circle mr-2"></i>
          削減効果は空調仕様試算のデータから自動生成されます。投資回収期間は導入金額から自動計算されます。
        </p>
      </div>
      
      <div>
        <label class="block text-sm font-medium mb-2">導入施工費（円）</label>
        <input type="number" id="proposalInvestmentCost" value="${defaultInvestment}" class="w-full px-4 py-2 border rounded-lg">
      </div>

      ${reduction.totalReduction1 ? `
      <div class="bg-gray-100 p-4 rounded-lg">
        <h3 class="text-lg font-bold mb-4">削減効果（参照のみ）</h3>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium mb-2">1年目削減金額</label>
            <input type="text" value="${reduction.totalReduction1}" class="w-full px-4 py-2 border rounded-lg bg-white" readonly>
          </div>
          <div>
            <label class="block text-sm font-medium mb-2">2年目以降削減金額</label>
            <input type="text" value="${reduction.totalReduction2}" class="w-full px-4 py-2 border rounded-lg bg-white" readonly>
          </div>
        </div>
      </div>
      ` : ''}
      
      <div>
        <label class="block text-sm font-medium mb-2">備考</label>
        <textarea id="proposalNotes" rows="4" class="w-full px-4 py-2 border rounded-lg">${proposal.notes || ''}</textarea>
      </div>
    </div>
  `;
}

export function renderEstimateEditForm(reportData: any): string {
  const estimate = reportData.estimate || {};
  const customer = reportData.customer || {};
  
  // デフォルトの見積項目（PDFに基づく）
  const defaultItems = [
    { name: 'ハイチルガス 基本回収機セットアップ費用', quantity: '1', unit: '式', unitPrice: 180000, taxRate: 10 },
    { name: '既存フロンガス回収費', quantity: '319.48', unit: 'kg', unitPrice: 1800, taxRate: 10 },
    { name: '回収フロンガス破壊費', quantity: '319.48', unit: 'kg', unitPrice: 2000, taxRate: 10 },
    { name: '必要回収ボンベ', quantity: '24', unit: '本', unitPrice: 7500, taxRate: 10 },
    { name: '回収ボンベ運搬費', quantity: '1', unit: '式', unitPrice: 200000, taxRate: 10 },
    { name: 'マニフェスト作成・破壊証明書', quantity: '24', unit: '本', unitPrice: 2000, taxRate: 10 },
    { name: 'ハイチルガス（Minus50，HC32）', quantity: '120.0', unit: 'kg', unitPrice: 40000, taxRate: 10 },
    { name: '圧力センサー調整・取り付け', quantity: '30', unit: '個', unitPrice: 20000, taxRate: 10 },
    { name: '配管内洗浄（窒素ブロー)', quantity: '15', unit: '台', unitPrice: 29667, taxRate: 10 },
    { name: '現場管理費　　一式\n交通費、諸経費　　一式', quantity: '1', unit: '式', unitPrice: 300000, taxRate: 10 }
  ];
  
  const items = estimate.items || defaultItems;
  const subtotal = items.reduce((sum: number, item: any) => sum + (item.amount || 0), 0);
  
  // 現在の日付
  const today = new Date();
  const issueDate = `${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`;
  
  // 見積項目行を生成
  const itemRows = items.map((item: any, i: number) => `
    <tr data-item-index="${i}">
      <td class="border border-gray-800 p-2 text-center">${i + 1}</td>
      <td class="border border-gray-800 p-2">
        <textarea id="itemName_${i}" rows="2" class="w-full px-2 py-1 border rounded">${item.name || ''}</textarea>
      </td>
      <td class="border border-gray-800 p-2">
        <input type="text" id="itemQty_${i}" value="${item.quantity || ''}" class="w-full px-2 py-1 border rounded text-center" onchange="calculateItemAmount(${i})">
      </td>
      <td class="border border-gray-800 p-2">
        <input type="text" id="itemUnit_${i}" value="${item.unit || ''}" placeholder="kg" class="w-full px-2 py-1 border rounded text-center">
      </td>
      <td class="border border-gray-800 p-2">
        <input type="number" id="itemPrice_${i}" value="${item.unitPrice || 0}" min="0" class="w-full px-2 py-1 border rounded text-right" onchange="calculateItemAmount(${i})">
      </td>
      <td class="border border-gray-800 p-2">
        <input type="number" id="itemTaxRate_${i}" value="${item.taxRate || 10}" min="0" max="100" class="w-full px-2 py-1 border rounded text-center" onchange="calculateItemAmount(${i})">
      </td>
      <td class="border border-gray-800 p-2">
        <input type="number" id="itemAmount_${i}" value="${item.amount || 0}" class="w-full px-2 py-1 border rounded text-right font-bold" readonly>
      </td>
      <td class="border border-gray-800 p-2 text-center">
        <button type="button" onclick="removeEstimateItem(${i})" class="text-red-600 hover:text-red-800" title="削除">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    </tr>
  `).join('');

  return `
    <div class="space-y-6 text-sm">
      <div class="text-right mb-4">
        <p class="text-lg">発行日: <input type="text" id="estimateIssueDate" value="${issueDate}" class="border-b border-gray-400 px-2 py-1 w-40 text-center"></p>
      </div>
      
      <h2 class="text-4xl font-bold text-center mb-8">御　見　積　書</h2>
      
      <div class="mb-6 grid grid-cols-2 gap-8">
        <div>
          <h2 class="text-2xl font-bold mb-3">${customer.name || 'スーパー●●店'} <span class="font-bold text-2xl">御中</span></h2>
          <div class="space-y-1 text-sm">
            <p><span class="font-bold">設置施設：</span>${customer.facility_name || ''}</p>
            <p><span class="font-bold">設置住所：</span>${customer.address || ''}</p>
          </div>
        </div>
        
        <div class="text-sm">
          <p class="font-bold text-base mb-2">株式会社HCジャパン</p>
          <p>代表取締役　野元 一喜</p>
          <p>〒892-0822</p>
          <p>鹿児島県鹿児島市泉町4番６</p>
          <p class="mt-2">代表番号：099-225-3150</p>
          <p class="mt-2">
            <span class="font-bold">担当：</span>
            <input type="text" id="estimateContact" value="${estimate.contact || ''}" class="border-b border-gray-400 px-2 py-1 w-48" placeholder="担当者名">
          </p>
        </div>
      </div>
      
      <div class="text-center my-8 p-6 bg-gray-50 border-4 border-gray-800">
        <p class="text-lg mb-2">御見積金額</p>
        <p class="text-5xl font-bold text-red-600" id="displaySubtotal">¥${subtotal.toLocaleString()}</p>
        <p class="text-base mt-2">（消費税別途）</p>
      </div>
      
      <div class="grid grid-cols-3 gap-4 mb-6 text-sm">
        <div>
          <p class="font-bold mb-1">件名</p>
          <input type="text" id="estimateSubject" value="${estimate.subject || 'ノンフロン　ハイチルガス　施工費用'}" class="w-full px-2 py-1 border rounded">
        </div>
        <div>
          <p class="font-bold mb-1">支払方法</p>
          <select id="estimatePaymentMethod" class="w-full px-2 py-1 border rounded mb-2">
            <option value="振込" ${(estimate.paymentMethod || '振込') === '振込' ? 'selected' : ''}>振込</option>
            <option value="現金" ${estimate.paymentMethod === '現金' ? 'selected' : ''}>現金</option>
          </select>
          <div class="flex items-center gap-2">
            <span class="text-xs">割賦販売：</span>
            <select id="estimateInstallmentYears" class="px-2 py-1 border rounded text-xs">
              <option value="3" ${(estimate.installmentYears || '3') === '3' ? 'selected' : ''}>3年</option>
              <option value="4" ${estimate.installmentYears === '4' ? 'selected' : ''}>4年</option>
              <option value="5" ${estimate.installmentYears === '5' ? 'selected' : ''}>5年</option>
            </select>
          </div>
        </div>
        <div>
          <p class="font-bold mb-1">有効期限</p>
          <div class="flex items-center gap-1">
            <span class="text-xs">本御見積書発行日より</span>
            <input type="number" id="estimateValidDays" value="${estimate.validDays || 15}" class="w-16 px-2 py-1 border rounded text-center" min="1">
            <span class="text-xs">日間</span>
          </div>
        </div>
      </div>
      
      <div class="grid grid-cols-2 gap-4 mb-6 text-sm">
        <div>
          <p class="font-bold mb-1">納入場所</p>
          <input type="text" id="estimateDeliveryLocation" value="${estimate.deliveryLocation || ''}" placeholder="上記住所" class="w-full px-2 py-1 border rounded">
        </div>
        <div>
          <p class="font-bold mb-1">納期</p>
          <input type="text" id="estimateDeliveryDate" value="${estimate.deliveryDate || ''}" placeholder="受注後、ご相談" class="w-full px-2 py-1 border rounded">
        </div>
      </div>
      
      <div class="overflow-x-auto">
        <table class="w-full border-collapse border-2 border-gray-800 text-sm">
          <thead>
            <tr class="bg-gray-200">
              <th class="border border-gray-800 p-2 w-12">No.</th>
              <th class="border border-gray-800 p-2">品名</th>
              <th class="border border-gray-800 p-2 w-20">数量</th>
              <th class="border border-gray-800 p-2 w-16">単位</th>
              <th class="border border-gray-800 p-2 w-24">単価（円）</th>
              <th class="border border-gray-800 p-2 w-16">税率%</th>
              <th class="border border-gray-800 p-2 w-28">金額（円）</th>
              <th class="border border-gray-800 p-2 w-16">削除</th>
            </tr>
          </thead>
          <tbody id="estimate-items-tbody">
            ${itemRows}
            <tr class="bg-yellow-100">
              <td colspan="6" class="border border-gray-800 p-3 pr-8 font-bold text-lg">合計（税込）</td>
              <td class="border border-gray-800 p-3 text-right font-bold text-xl" id="tableSubtotal">¥${subtotal.toLocaleString()}</td>
              <td class="border border-gray-800 p-2 text-center">
                <button type="button" onclick="addEstimateItem()" class="text-green-600 hover:text-green-800" title="追加">
                  <i class="fas fa-plus"></i>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="mt-8 p-4 bg-gray-50 border-2 border-gray-400">
        <label class="block font-bold mb-2">【特記事項】</label>
        <textarea id="estimateSpecialNotes" rows="6" class="w-full px-4 py-2 border rounded-lg text-xs">${estimate.specialNotes || '上記金額は税込価格です。\n\n見積有効期限: 発行日より' + (estimate.validDays || 15) + '日間\n\n支払条件: 工事完了後、請求書発行月末締め翌月末払い\n\n納期: 受注後、ご相談\n\n※見積内容に関するご質問は、担当者までお気軽にお問い合わせください。'}</textarea>
      </div>
      
      <div class="mt-8">
        <label class="block font-bold mb-2">備考（内部メモ）</label>
        <textarea id="estimateNotes" rows="4" class="w-full px-4 py-2 border rounded-lg">${estimate.notes || ''}</textarea>
      </div>
    </div>
  `;
}

export function renderCustomerProposalEditForm(reportData: any): string {
  const cp = reportData.customerProposal || {};
  
  return `
    <div class="space-y-6">
      <div class="bg-blue-50 p-4 rounded-lg mb-4">
        <p class="text-sm text-gray-700">
          <i class="fas fa-info-circle mr-2"></i>
          このフォームで編集できる項目は限られています。データの大部分は空調仕様試算と見積書から自動生成されます。
        </p>
      </div>
      
      <div>
        <label class="block text-sm font-medium mb-2">施設名称</label>
        <input type="text" id="facilityName" value="${cp.facilityName || ''}" class="w-full px-4 py-2 border rounded-lg">
      </div>
      
      <div>
        <label class="block text-sm font-medium mb-2">住所</label>
        <input type="text" id="address" value="${cp.address || ''}" class="w-full px-4 py-2 border rounded-lg">
      </div>
      
      <div>
        <label class="block text-sm font-medium mb-2">CO2排出係数</label>
        <input type="number" step="0.0001" id="co2Factor" value="${cp.co2Factor || 0.000434}" class="w-full px-4 py-2 border rounded-lg">
      </div>
      
      <div>
        <label class="block text-sm font-medium mb-2">備考</label>
        <textarea id="proposalNotes" rows="3" class="w-full px-4 py-2 border rounded-lg" placeholder="本資料は効果を保証するものではございません。">${cp.notes || '本資料は効果を保証するものではございません。'}</textarea>
      </div>
      
      <div class="text-sm text-gray-600 p-4 bg-gray-50 rounded">
        <p class="font-semibold mb-2">自動計算される項目:</p>
        <ul class="list-disc pl-5 space-y-1">
          <li>A 空調機台数 = 空調使用電力量積算の合計行の台数</li>
          <li>C 年間空調使用電力量 = 空調仕様試算の年間空調使用電力量</li>
          <li>D 現在の年間CO2排出量 = C × CO2排出係数</li>
          <li>E 換算係数 = CO2排出係数と同じ</li>
          <li>基本電力量削減 = ①省電力機（インバータ）の2年目以降削減量</li>
          <li>年間電力量削減 = ②使用電力量削減の削減量</li>
          <li>年間基本料金削減 = ①省電力機（インバータ）の2年目以降削減金額</li>
          <li>年間使用量削減 = ②+③+④の2年目以降削減金額の合計</li>
          <li>年間CO2の削減量 = 年間電力量削減 × CO2排出係数</li>
          <li>投資回収 = 見積書金額 ÷ （年間電気削減料金合計 + 年間点検費用）</li>
        </ul>
      </div>
    </div>
  `;
}
