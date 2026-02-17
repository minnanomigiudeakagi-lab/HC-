import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from 'hono/cloudflare-workers';
import type { Bindings, Customer, AirConditioner, Measurement, Quote, Project } from './types';
import * as calc from './calculations';

const app = new Hono<{ Bindings: Bindings }>();
// 帳票編集フォームのヘルパー関数

function renderCurrentAnalysisEditForm(reportData: any): string {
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

function renderSpecCalculationEditForm(reportData: any): string {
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

function renderProposalDraftEditForm(reportData: any): string {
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

function renderEstimateEditForm(reportData: any): string {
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

function renderCustomerProposalEditForm(reportData: any): string {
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

// CORS設定
app.use('/api/*', cors());

// 静的ファイル配信
app.use('/static/*', serveStatic({ root: './public' }));

// admin画面と manual画面は別途処理
// （開発環境ではserveStaticでエラーが発生するため、ビルド後のdist/に配置して配信）

// manual.htmlの配信（serveStaticの代わりに直接レスポンス）
app.get('/manual.html', async (c) => {
  // manual.htmlの内容を直接返す
  // 本番環境ではserveStaticを使用するが、開発環境ではこの方法を使用
  return c.html(`<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>エアコンレトロフィットCRMシステム - 操作マニュアル</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        @media print {
            .no-print { display: none !important; }
            .page-break { page-break-before: always; }
        }
        .step-number {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            background: #2563eb;
            color: white;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            flex-shrink: 0;
        }
        .info-box {
            border-left: 4px solid #3b82f6;
            background: #eff6ff;
            padding: 1rem;
            margin: 1rem 0;
        }
        .warning-box {
            border-left: 4px solid #f59e0b;
            background: #fffbeb;
            padding: 1rem;
            margin: 1rem 0;
        }
        .tip-box {
            border-left: 4px solid #10b981;
            background: #f0fdf4;
            padding: 1rem;
            margin: 1rem 0;
        }
        .screenshot {
            border: 2px solid #e5e7eb;
            border-radius: 8px;
            max-width: 100%;
            margin: 1rem 0;
        }
    </style>
</head>
<body class="bg-gray-50">
    <!-- ヘッダー -->
    <header class="bg-blue-600 text-white py-6 shadow-lg no-print">
        <div class="container mx-auto px-4">
            <div class="flex items-center justify-between">
                <div>
                    <h1 class="text-3xl font-bold flex items-center">
                        <i class="fas fa-book mr-3"></i>
                        エアコンレトロフィットCRMシステム 操作マニュアル
                    </h1>
                    <p class="mt-2 text-blue-100">初めての方でも安心してご利用いただけます</p>
                </div>
                <button onclick="window.close()" class="bg-white text-blue-600 px-4 py-2 rounded hover:bg-blue-50">
                    <i class="fas fa-times mr-2"></i>閉じる
                </button>
            </div>
        </div>
    </header>

    <!-- 目次 -->
    <nav class="bg-white shadow-md sticky top-0 z-10 no-print">
        <div class="container mx-auto px-4 py-4">
            <h2 class="text-lg font-bold mb-3 text-gray-800"><i class="fas fa-list mr-2"></i>目次</h2>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                <a href="#login" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-sign-in-alt mr-1"></i>1. ログイン</a>
                <a href="#dashboard" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-home mr-1"></i>2. ダッシュボード</a>
                <a href="#customers" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-users mr-1"></i>3. 顧客管理</a>
                <a href="#airconditioners" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-wind mr-1"></i>4. エアコン管理</a>
                <a href="#measurement-before" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-clipboard-check mr-1"></i>5. 交換前測定</a>
                <a href="#measurement-after" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-clipboard-check mr-1"></i>6. 交換後測定</a>
                <a href="#measurement-edit" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-edit mr-1"></i>7. 測定データ編集</a>
                <a href="#comparison" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-exchange-alt mr-1"></i>8. 測定データ比較</a>
                <a href="#estimate" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-file-invoice-dollar mr-1"></i>9. 見積書作成</a>
                <a href="#proposal" class="text-blue-600 hover:text-blue-800 text-sm"><i class="fas fa-file-alt mr-1"></i>10. 提案書作成</a>
            </div>
        </div>
    </nav>

    <!-- メインコンテンツ -->
    <main class="container mx-auto px-4 py-8 max-w-5xl">

        <!-- システム概要 -->
        <section class="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg shadow-md p-6 mb-8 border border-blue-200">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center">
                <i class="fas fa-info-circle mr-3 text-blue-600"></i>
                システム概要
            </h2>
            <p class="text-gray-700 mb-4">
                エアコンレトロフィットCRMシステムは、エアコンの冷媒交換（レトロフィット）業務を効率的に管理するためのシステムです。
                顧客情報の管理から、交換前後の測定データ収集、比較分析、見積書・提案書の作成まで、一連の業務をサポートします。
            </p>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <div class="bg-white p-4 rounded shadow">
                    <i class="fas fa-database text-blue-600 text-2xl mb-2"></i>
                    <h3 class="font-bold mb-1">データ管理</h3>
                    <p class="text-sm text-gray-600">顧客・エアコン情報を一元管理</p>
                </div>
                <div class="bg-white p-4 rounded shadow">
                    <i class="fas fa-chart-line text-green-600 text-2xl mb-2"></i>
                    <h3 class="font-bold mb-1">測定比較</h3>
                    <p class="text-sm text-gray-600">交換前後のデータを自動比較</p>
                </div>
                <div class="bg-white p-4 rounded shadow">
                    <i class="fas fa-file-invoice text-purple-600 text-2xl mb-2"></i>
                    <h3 class="font-bold mb-1">書類作成</h3>
                    <p class="text-sm text-gray-600">見積書・提案書を簡単作成</p>
                </div>
            </div>
        </section>

        <!-- 1. ログイン -->
        <section id="login" class="bg-white rounded-lg shadow-md p-6 mb-8">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-sign-in-alt mr-3 text-blue-600"></i>
                1. ログイン
            </h2>

            <div class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">システムにアクセス</h3>
                        <p class="text-gray-700">ブラウザで以下のURLにアクセスします。</p>
                        <div class="bg-gray-100 p-3 rounded mt-2 font-mono text-sm">
                            https://your-domain.pages.dev
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">認証情報を入力</h3>
                        <p class="text-gray-700">ログイン画面でユーザー名とパスワードを入力します。</p>
                        <div class="info-box mt-2">
                            <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                            <strong>デフォルト認証情報：</strong>
                            <ul class="mt-2 ml-6 list-disc">
                                <li>ユーザー名: <code class="bg-gray-200 px-2 py-1 rounded">admin</code></li>
                                <li>パスワード: <code class="bg-gray-200 px-2 py-1 rounded">admin123</code></li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">ログインボタンをクリック</h3>
                        <p class="text-gray-700">「ログイン」ボタンをクリックすると、ダッシュボード画面に移動します。</p>
                    </div>
                </div>

                <div class="warning-box">
                    <i class="fas fa-exclamation-triangle text-yellow-600 mr-2"></i>
                    <strong>セキュリティに関する注意：</strong>
                    初回ログイン後は、必ずパスワードを変更してください。
                </div>
            </div>
        </section>

        <!-- 2. ダッシュボード -->
        <section id="dashboard" class="bg-white rounded-lg shadow-md p-6 mb-8">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-home mr-3 text-blue-600"></i>
                2. ダッシュボード
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    ダッシュボードでは、システム全体の概要を確認できます。
                </p>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="border rounded-lg p-4">
                        <h3 class="font-semibold text-lg mb-2 flex items-center">
                            <i class="fas fa-chart-bar text-green-600 mr-2"></i>
                            統計情報
                        </h3>
                        <ul class="space-y-2 text-sm text-gray-700">
                            <li>• 顧客数</li>
                            <li>• 登録エアコン台数</li>
                            <li>• 測定完了台数</li>
                            <li>• 月間レポート数</li>
                        </ul>
                    </div>

                    <div class="border rounded-lg p-4">
                        <h3 class="font-semibold text-lg mb-2 flex items-center">
                            <i class="fas fa-tasks text-blue-600 mr-2"></i>
                            最近の活動
                        </h3>
                        <ul class="space-y-2 text-sm text-gray-700">
                            <li>• 最近追加された顧客</li>
                            <li>• 最近の測定データ</li>
                            <li>• 最近作成されたレポート</li>
                        </ul>
                    </div>
                </div>

                <div class="tip-box">
                    <i class="fas fa-lightbulb text-green-600 mr-2"></i>
                    <strong>ヒント：</strong>
                    上部のナビゲーションバーから、各機能に素早くアクセスできます。
                </div>
            </div>
        </section>

        <!-- 3. 顧客管理 -->
        <section id="customers" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-users mr-3 text-blue-600"></i>
                3. 顧客管理
            </h2>

            <h3 class="text-xl font-semibold text-gray-800 mb-3 mt-6">3.1 新規顧客の登録</h3>
            <div class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">「顧客管理」をクリック</h4>
                        <p class="text-gray-700">ナビゲーションバーの「顧客管理」をクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">「新規顧客登録」ボタンをクリック</h4>
                        <p class="text-gray-700">画面右上の緑色のボタンをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">顧客情報を入力</h4>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <p class="font-medium mb-2">入力項目：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>顧客名</strong>（必須）</li>
                                <li>• <strong>施設名</strong></li>
                                <li>• <strong>住所</strong></li>
                                <li>• <strong>電話番号</strong></li>
                                <li>• <strong>メールアドレス</strong></li>
                                <li>• <strong>契約電力</strong>（kW）</li>
                                <li>• <strong>基本料金単価</strong>（円/kW）</li>
                                <li>• <strong>その他の情報</strong></li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">「登録」ボタンをクリック</h4>
                        <p class="text-gray-700">入力内容を確認して、「登録」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="info-box">
                    <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                    必須項目（赤いアスタリスク*）は必ず入力してください。
                </div>
            </div>

            <h3 class="text-xl font-semibold text-gray-800 mb-3 mt-6">3.2 顧客情報の閲覧・編集</h3>
            <div class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">顧客リストから選択</h4>
                        <p class="text-gray-700">顧客管理画面のリストから、詳細を見たい顧客をクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">顧客詳細画面を表示</h4>
                        <p class="text-gray-700">顧客の基本情報とエアコン一覧が表示されます。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">編集する場合</h4>
                        <p class="text-gray-700">「編集」ボタンをクリックして、情報を変更し、「更新」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="tip-box">
                    <i class="fas fa-lightbulb text-green-600 mr-2"></i>
                    <strong>ヒント：</strong>
                    検索バーを使って、顧客名や施設名で素早く検索できます。
                </div>
            </div>
        </section>

        <!-- 4. エアコン管理 -->
        <section id="airconditioners" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-wind mr-3 text-blue-600"></i>
                4. エアコン管理
            </h2>

            <h3 class="text-xl font-semibold text-gray-800 mb-3 mt-6">4.1 新規エアコン登録</h3>
            <div class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">顧客詳細画面を開く</h4>
                        <p class="text-gray-700">エアコンを登録したい顧客の詳細画面を表示します。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">「新規エアコン登録」ボタンをクリック</h4>
                        <p class="text-gray-700">エアコン一覧セクションの「新規エアコン登録」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">エアコン情報を入力</h4>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <p class="font-medium mb-2">入力項目：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>設置場所</strong>（必須）</li>
                                <li>• <strong>メーカー</strong>（必須）</li>
                                <li>• <strong>型式</strong>（必須）</li>
                                <li>• <strong>冷房能力</strong>（kW）</li>
                                <li>• <strong>暖房能力</strong>（kW）</li>
                                <li>• <strong>室内機台数</strong></li>
                                <li>• <strong>圧縮機占有率</strong>（%）</li>
                                <li>• <strong>冷媒種類</strong></li>
                                <li>• <strong>標準冷媒充填量</strong>（kg）</li>
                                <li>• <strong>追加冷媒充填量</strong>（kg）</li>
                                <li>• <strong>その他の詳細情報</strong></li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">「登録」ボタンをクリック</h4>
                        <p class="text-gray-700">入力内容を確認して、「登録」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="warning-box">
                    <i class="fas fa-exclamation-triangle text-yellow-600 mr-2"></i>
                    <strong>注意：</strong>
                    メーカーと型式は、後の測定データと紐づくため、正確に入力してください。
                </div>
            </div>

            <h3 class="text-xl font-semibold text-gray-800 mb-3 mt-6">4.2 エアコン情報の編集・削除</h3>
            <div class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">エアコン一覧から選択</h4>
                        <p class="text-gray-700">顧客詳細画面のエアコン一覧から、編集・削除したいエアコンを確認します。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h4 class="font-semibold mb-2">編集または削除</h4>
                        <ul class="text-gray-700 space-y-2 mt-2">
                            <li>• <strong>編集：</strong>黄色の「編集」ボタンをクリック</li>
                            <li>• <strong>削除：</strong>赤色の「削除」ボタンをクリック（確認ダイアログが表示されます）</li>
                        </ul>
                    </div>
                </div>
            </div>
        </section>

        <!-- 5. 交換前測定 -->
        <section id="measurement-before" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-clipboard-check mr-3 text-green-600"></i>
                5. 交換前測定
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    冷媒交換前のエアコンの運転状態を測定し、記録します。
                </p>

                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「交換前測定」ボタンをクリック</h3>
                        <p class="text-gray-700">顧客詳細画面のエアコン一覧から、測定したいエアコンの「交換前測定」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">基本情報の入力</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>測定日</strong></li>
                                <li>• <strong>測定者名</strong></li>
                                <li>• <strong>冷媒回収量</strong>（kg）</li>
                                <li>• <strong>ナチュラル冷媒の種類</strong></li>
                                <li>• <strong>ナチュラル冷媒量</strong>（kg）</li>
                                <li>• <strong>充填率</strong>（%）</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">室内機データの入力</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>吸込温度</strong>（°C）</li>
                                <li>• <strong>吹出温度</strong>（°C）</li>
                                <li>• <strong>室外温度</strong>（°C）</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">室外機データの入力（最大10回）</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <p class="text-sm mb-2">各測定回ごとに以下を入力します：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>周波数</strong>（Hz）</li>
                                <li>• <strong>アンペア</strong>（A）</li>
                            </ul>
                            <p class="text-sm mt-2 text-blue-600">
                                <i class="fas fa-info-circle mr-1"></i>
                                平均値は自動計算されます
                            </p>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">5</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">冷媒・配管温度の入力</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>吐出冷媒温度</strong>（°C）</li>
                                <li>• <strong>吸入冷媒温度</strong>（°C）</li>
                                <li>• <strong>液管温度</strong>（°C）</li>
                                <li>• <strong>ガス管温度</strong>（°C）</li>
                                <li>• <strong>運転圧力（高圧）</strong>（MPa）</li>
                                <li>• <strong>運転圧力（低圧）</strong>（MPa）</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">6</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">システム情報の入力</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>スイッチシステム</strong></li>
                                <li>• <strong>機器区分</strong></li>
                                <li>• <strong>備考</strong></li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">7</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「保存」ボタンをクリック</h3>
                        <p class="text-gray-700">すべての入力が完了したら、「保存」ボタンをクリックします。</p>
                        <p class="text-sm text-green-600 mt-2">
                            <i class="fas fa-check-circle mr-1"></i>
                            保存が成功すると、エアコン一覧に「✓ 交換前」のチェックマークが表示されます
                        </p>
                    </div>
                </div>

                <div class="tip-box">
                    <i class="fas fa-lightbulb text-green-600 mr-2"></i>
                    <strong>ヒント：</strong>
                    室外機の測定は、安定した運転状態で10回測定すると、より正確な平均値が得られます。
                </div>
            </div>
        </section>

        <!-- 6. 交換後測定 -->
        <section id="measurement-after" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-clipboard-check mr-3 text-purple-600"></i>
                6. 交換後測定
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    冷媒交換後のエアコンの運転状態を測定し、記録します。手順は交換前測定とほぼ同じです。
                </p>

                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「交換後測定」ボタンをクリック</h3>
                        <p class="text-gray-700">顧客詳細画面のエアコン一覧から、測定したいエアコンの「交換後測定」ボタンをクリックします。</p>
                        <div class="info-box mt-2">
                            <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                            交換前測定を完了していなくても、交換後測定は実施できます。
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">測定データの入力</h3>
                        <p class="text-gray-700">交換前測定と同じ項目を入力します：</p>
                        <ul class="mt-2 space-y-1 text-sm ml-4">
                            <li>• 基本情報（測定日、測定者名など）</li>
                            <li>• 室内機データ（吸込・吹出温度など）</li>
                            <li>• 室外機データ（周波数・アンペア、最大10回）</li>
                            <li>• 冷媒・配管温度</li>
                            <li>• システム情報</li>
                        </ul>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「保存」ボタンをクリック</h3>
                        <p class="text-gray-700">すべての入力が完了したら、「保存」ボタンをクリックします。</p>
                        <p class="text-sm text-purple-600 mt-2">
                            <i class="fas fa-check-circle mr-1"></i>
                            保存が成功すると、エアコン一覧に「✓ 交換後」のチェックマークが表示されます
                        </p>
                    </div>
                </div>

                <div class="warning-box">
                    <i class="fas fa-exclamation-triangle text-yellow-600 mr-2"></i>
                    <strong>重要：</strong>
                    交換後の測定は、冷媒交換作業完了後、エアコンの運転が安定してから実施してください。
                </div>
            </div>
        </section>

        <!-- 7. 測定データ編集 -->
        <section id="measurement-edit" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-edit mr-3 text-yellow-600"></i>
                7. 測定データ編集
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    既に保存した交換前・交換後の測定データを編集できます。
                </p>

                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">測定ステータスを確認</h3>
                        <p class="text-gray-700">顧客詳細画面のエアコン一覧で、「測定ステータス」列を確認します。</p>
                        <div class="bg-gray-50 p-3 rounded mt-2">
                            <p class="text-sm">測定完了のエアコンには、以下のようなチェックマークが表示されます：</p>
                            <div class="mt-2 flex gap-2">
                                <span class="bg-green-100 text-green-800 px-2 py-1 rounded text-xs">✓ 交換前</span>
                                <span class="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs">✓ 交換後</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「📝」編集ボタンをクリック</h3>
                        <p class="text-gray-700">編集したい測定データのチェックマークの横にある、黄色の「📝」ボタンをクリックします。</p>
                        <ul class="mt-2 space-y-1 text-sm ml-4">
                            <li>• 交換前データを編集：「✓ 交換前」横の📝ボタン</li>
                            <li>• 交換後データを編集：「✓ 交換後」横の📝ボタン</li>
                        </ul>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">測定フォームが開く</h3>
                        <p class="text-gray-700">既存の測定データがフォームにプリフィル（自動入力）されます。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">データを編集</h3>
                        <p class="text-gray-700">必要な項目を変更します。すべての項目が編集可能です：</p>
                        <ul class="mt-2 space-y-1 text-sm ml-4">
                            <li>• 測定日、測定者名</li>
                            <li>• 室内機データ（温度）</li>
                            <li>• 室外機データ（周波数・アンペア、10回分）</li>
                            <li>• 冷媒・配管温度</li>
                            <li>• 圧力データ</li>
                            <li>• システム情報・備考</li>
                        </ul>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">5</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「保存」ボタンをクリック</h3>
                        <p class="text-gray-700">編集が完了したら、「保存」ボタンをクリックします。</p>
                        <p class="text-sm text-green-600 mt-2">
                            <i class="fas fa-check-circle mr-1"></i>
                            「交換前測定データを更新しました」または「交換後測定データを更新しました」というメッセージが表示されます
                        </p>
                    </div>
                </div>

                <div class="tip-box">
                    <i class="fas fa-lightbulb text-green-600 mr-2"></i>
                    <strong>ヒント：</strong>
                    編集後、測定データ比較機能で最新のデータが反映されていることを確認できます。
                </div>

                <div class="info-box">
                    <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                    <strong>注意：</strong>
                    平均値（室外機周波数・アンペア）は保存時に自動計算され、更新されます。
                </div>
            </div>
        </section>

        <!-- 8. 測定データ比較 -->
        <section id="comparison" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-exchange-alt mr-3 text-blue-600"></i>
                8. 測定データ比較
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    交換前と交換後の測定データを並べて比較し、削減効果を確認できます。
                </p>

                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「比較」ボタンをクリック</h3>
                        <p class="text-gray-700">顧客詳細画面のエアコン一覧で、交換前・交換後の両方が測定完了しているエアコンの「比較」ボタンをクリックします。</p>
                        <div class="info-box mt-2">
                            <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                            「比較」ボタンは、「✓ 交換前」と「✓ 交換後」の両方のチェックマークがある場合のみ表示されます。
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">比較モーダルが表示される</h3>
                        <p class="text-gray-700">以下の情報が表形式で表示されます：</p>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <p class="font-medium mb-2">基本情報：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• 測定日</li>
                                <li>• 測定者名</li>
                                <li>• メーカー・型式</li>
                                <li>• 冷媒情報</li>
                            </ul>
                            <p class="font-medium mb-2 mt-3">室内機データ：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• 吸込温度、吹出温度</li>
                                <li>• 室外温度</li>
                            </ul>
                            <p class="font-medium mb-2 mt-3">室外機測定データ（最大10回分）：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• 各回の周波数（Hz）とアンペア（A）</li>
                                <li>• 交換前と交換後が左右に並んで表示</li>
                                <li>• 差分（Δ）が自動計算されて表示</li>
                            </ul>
                            <p class="font-medium mb-2 mt-3">平均値：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• 平均周波数（Hz）</li>
                                <li>• 平均アンペア（A）</li>
                            </ul>
                            <p class="font-medium mb-2 mt-3">アンペア削減率：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• 手動入力可能（緑色のハイライト表示）</li>
                            </ul>
                            <p class="font-medium mb-2 mt-3">冷媒・配管データ：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• 吐出/吸入冷媒温度</li>
                                <li>• 液管/ガス管温度</li>
                                <li>• 運転圧力（高圧/低圧）</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">アンペア削減率を編集（任意）</h3>
                        <p class="text-gray-700">必要に応じて、アンペア削減率の欄に直接数値を入力できます。</p>
                        <div class="bg-yellow-50 p-3 rounded mt-2 border border-yellow-200">
                            <p class="text-sm">
                                <i class="fas fa-calculator text-yellow-600 mr-2"></i>
                                例：15.5% → 15.5 と入力
                            </p>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「保存」ボタンをクリック（アンペア削減率を編集した場合）</h3>
                        <p class="text-gray-700">アンペア削減率を変更した場合は、青色の「保存」ボタンをクリックします。</p>
                        <p class="text-sm text-green-600 mt-2">
                            <i class="fas fa-check-circle mr-1"></i>
                            「アンペア削減率を保存しました」というメッセージが表示されます
                        </p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">5</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「印刷」ボタンで印刷（任意）</h3>
                        <p class="text-gray-700">緑色の「印刷」ボタンをクリックすると、ブラウザの印刷ダイアログが開きます。</p>
                        <div class="tip-box mt-2">
                            <i class="fas fa-lightbulb text-green-600 mr-2"></i>
                            <strong>ヒント：</strong>
                            印刷プレビューでは、ナビゲーションやボタンが非表示になり、データのみが印刷されます。
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">6</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「閉じる」ボタンをクリック</h3>
                        <p class="text-gray-700">比較を終了する場合は、「閉じる」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="info-box">
                    <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                    <strong>データの見方：</strong>
                    <ul class="mt-2 space-y-1 text-sm ml-4">
                        <li>• 緑色の数値：削減されている（良好）</li>
                        <li>• 赤色の数値：増加している（要確認）</li>
                        <li>• 黄色背景：平均値の行</li>
                    </ul>
                </div>
            </div>
        </section>

        <!-- 9. 見積書作成 -->
        <section id="estimate" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-file-invoice-dollar mr-3 text-green-600"></i>
                9. 見積書作成
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    顧客向けの見積書を作成し、印刷またはPDF出力できます。
                </p>

                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">顧客詳細画面を開く</h3>
                        <p class="text-gray-700">見積書を作成したい顧客の詳細画面を表示します。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「見積書」タブをクリック</h3>
                        <p class="text-gray-700">顧客詳細画面の「見積書」タブをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「新規見積書作成」ボタンをクリック</h3>
                        <p class="text-gray-700">緑色のボタンをクリックして、見積書作成フォームを開きます。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">見積書情報を入力</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <p class="font-medium mb-2">入力項目：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>発行日</strong></li>
                                <li>• <strong>件名</strong></li>
                                <li>• <strong>担当者</strong></li>
                                <li>• <strong>支払方法</strong></li>
                                <li>• <strong>割賦年数</strong></li>
                                <li>• <strong>有効期限</strong>（日数）</li>
                                <li>• <strong>納期</strong></li>
                                <li>• <strong>その他項目</strong>（追加配管封入量など）</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">5</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">見積項目を追加</h3>
                        <p class="text-gray-700">「項目追加」ボタンで見積項目を追加します。各項目について：</p>
                        <ul class="mt-2 space-y-1 text-sm ml-4">
                            <li>• 機種名</li>
                            <li>• 数量</li>
                            <li>• 単位</li>
                            <li>• 単価</li>
                            <li>• 税率（%）</li>
                        </ul>
                        <p class="text-sm text-blue-600 mt-2">
                            <i class="fas fa-calculator mr-1"></i>
                            金額（税込）は自動計算されます
                        </p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">6</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「保存」ボタンをクリック</h3>
                        <p class="text-gray-700">入力が完了したら、「保存」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">7</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">見積書をプレビュー・印刷</h3>
                        <p class="text-gray-700">保存後、以下の操作が可能です：</p>
                        <ul class="mt-2 space-y-1 text-sm ml-4">
                            <li>• 「プレビュー」ボタン：見積書を画面で確認</li>
                            <li>• 「印刷」ボタン：ブラウザの印刷ダイアログを開く</li>
                            <li>• 「編集」ボタン：内容を修正</li>
                            <li>• 「削除」ボタン：見積書を削除</li>
                        </ul>
                    </div>
                </div>

                <div class="tip-box">
                    <i class="fas fa-lightbulb text-green-600 mr-2"></i>
                    <strong>ヒント：</strong>
                    印刷時にPDFとして保存すれば、メールで送付することもできます。
                </div>
            </div>
        </section>

        <!-- 10. 提案書作成 -->
        <section id="proposal" class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-file-alt mr-3 text-indigo-600"></i>
                10. 提案書作成
            </h2>

            <div class="space-y-4">
                <p class="text-gray-700">
                    冷媒交換による削減効果を示す提案書を作成できます。
                </p>

                <div class="flex items-start gap-3">
                    <div class="step-number">1</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">顧客詳細画面を開く</h3>
                        <p class="text-gray-700">提案書を作成したい顧客の詳細画面を表示します。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">2</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「提案書」タブをクリック</h3>
                        <p class="text-gray-700">顧客詳細画面の「提案書」タブをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">3</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「新規提案書作成」ボタンをクリック</h3>
                        <p class="text-gray-700">緑色のボタンをクリックして、提案書作成フォームを開きます。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">4</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">提案書情報を入力</h3>
                        <div class="bg-gray-50 p-4 rounded mt-2">
                            <p class="font-medium mb-2">入力項目：</p>
                            <ul class="space-y-1 text-sm ml-4">
                                <li>• <strong>発行日</strong></li>
                                <li>• <strong>提案件名</strong></li>
                                <li>• <strong>対象容量</strong>（kW）</li>
                                <li>• <strong>削減方法</strong>（インバータ、ナチュラルなど）</li>
                                <li>• <strong>削減率</strong>（%）</li>
                                <li>• <strong>削減量</strong>（kW）</li>
                                <li>• <strong>削減金額</strong>（年間、円）</li>
                                <li>• <strong>CO2削減量</strong>（kg-CO2/年）</li>
                                <li>• <strong>導入費用</strong>（円）</li>
                                <li>• <strong>投資回収年数</strong>（年）</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">5</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">「保存」ボタンをクリック</h3>
                        <p class="text-gray-700">入力が完了したら、「保存」ボタンをクリックします。</p>
                    </div>
                </div>

                <div class="flex items-start gap-3">
                    <div class="step-number">6</div>
                    <div class="flex-1">
                        <h3 class="font-semibold text-lg mb-2">提案書をプレビュー・印刷</h3>
                        <p class="text-gray-700">保存後、以下の操作が可能です：</p>
                        <ul class="mt-2 space-y-1 text-sm ml-4">
                            <li>• 「プレビュー」ボタン：提案書を画面で確認</li>
                            <li>• 「印刷」ボタン：ブラウザの印刷ダイアログを開く</li>
                            <li>• 「編集」ボタン：内容を修正</li>
                            <li>• 「削除」ボタン：提案書を削除</li>
                        </ul>
                    </div>
                </div>

                <div class="info-box">
                    <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                    <strong>提案書の特徴：</strong>
                    測定データに基づいた削減効果を数値とグラフで分かりやすく表示します。
                </div>
            </div>
        </section>

        <!-- トラブルシューティング -->
        <section class="bg-white rounded-lg shadow-md p-6 mb-8 page-break">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center border-b pb-2">
                <i class="fas fa-tools mr-3 text-red-600"></i>
                トラブルシューティング
            </h2>

            <div class="space-y-6">
                <div>
                    <h3 class="font-semibold text-lg mb-2 text-red-600">
                        <i class="fas fa-question-circle mr-2"></i>
                        ログインできない
                    </h3>
                    <ul class="space-y-2 text-sm ml-4">
                        <li>• ユーザー名とパスワードが正しいか確認してください</li>
                        <li>• ブラウザのキャッシュをクリアして再度試してください</li>
                        <li>• システム管理者に連絡してください</li>
                    </ul>
                </div>

                <div>
                    <h3 class="font-semibold text-lg mb-2 text-red-600">
                        <i class="fas fa-question-circle mr-2"></i>
                        データが保存されない
                    </h3>
                    <ul class="space-y-2 text-sm ml-4">
                        <li>• 必須項目（赤いアスタリスク*）が入力されているか確認してください</li>
                        <li>• ブラウザのJavaScriptが有効になっているか確認してください</li>
                        <li>• インターネット接続が正常か確認してください</li>
                    </ul>
                </div>

                <div>
                    <h3 class="font-semibold text-lg mb-2 text-red-600">
                        <i class="fas fa-question-circle mr-2"></i>
                        比較ボタンが表示されない
                    </h3>
                    <ul class="space-y-2 text-sm ml-4">
                        <li>• 交換前と交換後の両方の測定が完了しているか確認してください</li>
                        <li>• 両方のチェックマーク（✓ 交換前、✓ 交換後）が表示されているか確認してください</li>
                        <li>• ページをリロード（F5キー）してみてください</li>
                    </ul>
                </div>

                <div>
                    <h3 class="font-semibold text-lg mb-2 text-red-600">
                        <i class="fas fa-question-circle mr-2"></i>
                        印刷がうまくいかない
                    </h3>
                    <ul class="space-y-2 text-sm ml-4">
                        <li>• ブラウザの印刷プレビュー機能を使用してください</li>
                        <li>• PDFとして保存する場合は、「送信先」で「PDFに保存」を選択してください</li>
                        <li>• 横向き/縦向きの設定を確認してください</li>
                    </ul>
                </div>
            </div>
        </section>

        <!-- お問い合わせ -->
        <section class="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg shadow-md p-6 mb-8 border border-blue-200">
            <h2 class="text-2xl font-bold text-gray-800 mb-4 flex items-center">
                <i class="fas fa-phone-alt mr-3 text-blue-600"></i>
                お問い合わせ
            </h2>
            <p class="text-gray-700 mb-4">
                システムの使用方法でご不明な点がございましたら、以下までお問い合わせください。
            </p>
            <div class="bg-white p-4 rounded shadow">
                <p class="font-bold text-lg mb-2">株式会社HCジャパン</p>
                <div class="space-y-1 text-sm">
                    <p><i class="fas fa-phone text-blue-600 mr-2"></i>代表番号：099-225-3150</p>
                    <p><i class="fas fa-map-marker-alt text-blue-600 mr-2"></i>〒892-0822 鹿児島県鹿児島市泉町4番６</p>
                    <p><i class="fas fa-clock text-blue-600 mr-2"></i>営業時間：平日 9:00〜17:00</p>
                </div>
            </div>
        </section>

    </main>

    <!-- フッター -->
    <footer class="bg-gray-800 text-white py-6 mt-12 no-print">
        <div class="container mx-auto px-4 text-center">
            <p class="text-sm">
                © 2026 株式会社HCジャパン - エアコンレトロフィットCRMシステム
            </p>
            <p class="text-xs text-gray-400 mt-2">
                本マニュアルの内容は予告なく変更される場合があります
            </p>
        </div>
    </footer>

    <!-- 印刷用のページトップへ戻るボタン -->
    <div class="fixed bottom-6 right-6 no-print">
        <button onclick="window.scrollTo({top:0, behavior:'smooth'})" 
                class="bg-blue-600 text-white rounded-full w-12 h-12 shadow-lg hover:bg-blue-700 transition-colors">
            <i class="fas fa-arrow-up"></i>
        </button>
    </div>
</body>
</html>`);
});

// ============================================
// 認証関連API
// ============================================

// ログイン
app.post('/api/auth/login', async (c) => {
  try {
    const { username, password } = await c.req.json();
    
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE username = ? AND status = ?'
    ).bind(username, 'active').first();

    if (!user) {
      return c.json({ error: 'ユーザーが見つかりません、または無効化されています' }, 401);
    }

    // 実際の本番環境では bcrypt で比較
    // 簡易実装として直接比較（本番では要修正）
    if (user.password_hash !== password) {
      return c.json({ error: 'パスワードが正しくありません' }, 401);
    }
    
    // ロール名を取得
    const role = await c.env.DB.prepare(
      'SELECT name, display_name FROM roles WHERE id = ?'
    ).bind(user.role_id).first();
    
    // 所属組織を取得
    const organizations = await c.env.DB.prepare(`
      SELECT o.id, o.name 
      FROM organizations o
      INNER JOIN user_organizations uo ON o.id = uo.organization_id
      WHERE uo.user_id = ?
    `).bind(user.id).all();
    
    // 最終ログイン時刻を更新
    await c.env.DB.prepare(
      'UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).bind(user.id).run();

    return c.json({ 
      success: true, 
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        role_id: user.role_id,
        role_name: role?.name || '',
        role_display_name: role?.display_name || '',
        company_name: user.company_name,
        organizations: organizations.results || []
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return c.json({ error: '認証エラー' }, 500);
  }
});

// ============================================
// 顧客管理API
// ============================================

// 顧客一覧取得
app.get('/api/customers', async (c) => {
  try {
    // リクエストヘッダーからユーザー情報を取得（フロントエンドから送信される想定）
    const userId = c.req.header('X-User-Id');
    const userRoleName = c.req.header('X-User-Role');
    
    let query = `
      SELECT c.*, o.name as organization_name
      FROM customers c
      LEFT JOIN organizations o ON c.organization_id = o.id
    `;
    let params = [];
    
    // スタッフロールの場合は自分の組織の顧客のみ取得
    if (userRoleName === 'staff' && userId) {
      query += `
        WHERE c.organization_id IN (
          SELECT organization_id FROM user_organizations WHERE user_id = ?
        )
      `;
      params.push(userId);
    }
    
    query += ' ORDER BY c.created_at DESC';
    
    const { results } = await c.env.DB.prepare(query).bind(...params).all();
    
    return c.json({ customers: results });
  } catch (error) {
    console.error('Error fetching customers:', error);
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 顧客詳細取得
app.get('/api/customers/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    const customer = await c.env.DB.prepare(`
      SELECT c.*, o.name as organization_name
      FROM customers c
      LEFT JOIN organizations o ON c.organization_id = o.id
      WHERE c.id = ?
    `).bind(id).first();
    
    if (!customer) {
      return c.json({ error: '顧客が見つかりません' }, 404);
    }

    // 関連するエアコン情報を取得
    const { results: airConditioners } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ?'
    ).bind(id).all();

    // 各エアコンの測定データを取得
    for (let ac of airConditioners) {
      // 測定データを取得（1つのレコードに交換前後の両方が含まれる）
      const measurementData = await c.env.DB.prepare(
        'SELECT avg_outdoor_amp_before, avg_outdoor_amp_after FROM measurements WHERE air_conditioner_id = ? LIMIT 1'
      ).bind(ac.id).first();
      
      ac.has_before_measurement = !!(measurementData && measurementData.avg_outdoor_amp_before);
      ac.has_after_measurement = !!(measurementData && measurementData.avg_outdoor_amp_after);
      
      // アンペア減少率：DBに保存されている値を優先、なければ自動計算
      if (ac.ampere_reduction_rate !== null && ac.ampere_reduction_rate !== undefined) {
        // DBに保存された値を使用
        ac.ampere_reduction_rate = parseFloat(ac.ampere_reduction_rate).toFixed(1);
      } else if (measurementData && measurementData.avg_outdoor_amp_before && measurementData.avg_outdoor_amp_after) {
        // 自動計算
        const reduction = ((measurementData.avg_outdoor_amp_before - measurementData.avg_outdoor_amp_after) / measurementData.avg_outdoor_amp_before) * 100;
        ac.ampere_reduction_rate = reduction.toFixed(1);
      } else {
        ac.ampere_reduction_rate = null;
      }
    }

    return c.json({ customer, airConditioners });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 顧客作成
app.post('/api/customers', async (c) => {
  try {
    const data = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO customers (
        name, facility_name, contact_person, phone, email, address,
        power_company, power_contract_type, contract_power, monthly_basic_charge,
        power_unit_price, demand_charge, notes, organization_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.name || data.customer_name,
      data.facility_name || null,
      data.contact_person || null,
      data.phone || data.contact_phone || null,
      data.email || data.contact_email || null,
      data.address || null,
      data.power_company || null,
      data.power_contract_type || data.contract_type || null,
      data.contract_power || null,
      data.monthly_basic_charge || data.basic_rate || 0,
      data.power_unit_price || data.power_rate || 30,
      data.demand_charge || 0,
      data.notes || null,
      data.organization_id || null
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('顧客作成エラー:', error);
    return c.json({ error: '顧客作成エラー', details: error.message }, 500);
  }
});

// 顧客更新
app.put('/api/customers/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    console.log('顧客更新データ:', data);
    
    await c.env.DB.prepare(`
      UPDATE customers SET
        name = ?, facility_name = ?, contact_person = ?,
        phone = ?, email = ?, address = ?,
        power_company = ?, power_contract_type = ?,
        contract_power = ?, monthly_basic_charge = ?, power_unit_price = ?,
        demand_charge = ?, notes = ?, organization_id = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.name || data.customer_name,
      data.facility_name || null,
      data.contact_person || null,
      data.phone || data.contact_phone || null,
      data.email || data.contact_email || null,
      data.address || null,
      data.power_company || null,
      data.power_contract_type || data.contract_type || null,
      data.contract_power || null,
      data.monthly_basic_charge || data.basic_rate || 0,
      data.power_unit_price || data.power_rate || 30,
      data.demand_charge || 0,
      data.notes || null,
      data.organization_id || null,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('顧客更新エラー:', error);
    return c.json({ error: '顧客更新エラー', details: error.message }, 500);
  }
});

// 顧客削除
app.delete('/api/customers/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare('DELETE FROM customers WHERE id = ?').bind(id).run();
    
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: '顧客削除エラー' }, 500);
  }
});

// ============================================
// エアコン機器管理API
// ============================================

// エアコン一覧取得（顧客別）
// 全エアコン機器一覧取得（顧客情報付き）
app.get('/api/air-conditioners/all', async (c) => {
  try {
    // リクエストヘッダーからユーザー情報を取得
    const userId = c.req.header('X-User-Id');
    const userRoleName = c.req.header('X-User-Role');
    
    // 全件取得（スタッフでも全件表示）
    const query = `
      SELECT 
        ac.*,
        c.name as customer_name,
        c.facility_name as customer_facility_name,
        o.name as organization_name,
        c.organization_id
      FROM air_conditioners ac
      LEFT JOIN customers c ON ac.customer_id = c.id
      LEFT JOIN organizations o ON c.organization_id = o.id
      ORDER BY ac.created_at DESC
    `;
    
    const { results } = await c.env.DB.prepare(query).all();
    
    // スタッフロールの場合は、自分の組織以外の顧客名のみマスク（組織名は表示）
    let maskedResults = results;
    if (userRoleName === 'staff' && userId) {
      // 自分の組織IDを取得
      const userOrgs = await c.env.DB.prepare(`
        SELECT organization_id FROM user_organizations WHERE user_id = ?
      `).bind(userId).all();
      const userOrgIds = userOrgs.results.map(o => o.organization_id);
      
      maskedResults = results.map(ac => {
        // 自分の組織以外の顧客の場合、顧客名のみマスク
        if (ac.organization_id && !userOrgIds.includes(ac.organization_id)) {
          return {
            ...ac,
            customer_name: '非公開',
            customer_facility_name: '非公開'
            // organization_name はマスクしない（そのまま表示）
          };
        }
        return ac;
      });
    }
    
    return c.json({ airConditioners: maskedResults });
  } catch (error) {
    console.error('全エアコン一覧取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// エアコン機器詳細取得（測定データ付き）
app.get('/api/air-conditioners/:id/details', async (c) => {
  try {
    const id = c.req.param('id');
    const userId = c.req.header('X-User-Id');
    const userRoleName = c.req.header('X-User-Role');
    
    // エアコン機器情報を取得
    const ac = await c.env.DB.prepare(`
      SELECT 
        ac.*,
        c.name as customer_name,
        c.facility_name as customer_facility_name,
        o.name as organization_name,
        c.organization_id
      FROM air_conditioners ac
      LEFT JOIN customers c ON ac.customer_id = c.id
      LEFT JOIN organizations o ON c.organization_id = o.id
      WHERE ac.id = ?
    `).bind(id).first();
    
    if (!ac) {
      return c.json({ error: 'エアコン機器が見つかりません' }, 404);
    }
    
    // スタッフロールの場合、自分の組織に属していない顧客の名前のみマスク（組織名は表示）
    if (userRoleName === 'staff' && userId) {
      const userOrgs = await c.env.DB.prepare(`
        SELECT organization_id FROM user_organizations WHERE user_id = ?
      `).bind(userId).all();
      const userOrgIds = userOrgs.results.map(o => o.organization_id);
      
      if (ac.organization_id && !userOrgIds.includes(ac.organization_id)) {
        ac.customer_name = '非公開';
        ac.customer_facility_name = '非公開';
        // ac.organization_name はマスクしない（そのまま表示）
      }
    }
    
    // 測定データを取得（交換前と交換後が1つのレコードに含まれる）
    const measurement = await c.env.DB.prepare(
      'SELECT * FROM measurements WHERE air_conditioner_id = ? ORDER BY measurement_date DESC LIMIT 1'
    ).bind(id).first();
    
    // 交換前データの存在確認（いずれかのフィールドが存在すればOK）
    const hasBeforeData = measurement && (
      measurement.indoor_intake_temp_before !== null ||
      measurement.indoor_discharge_temp_before !== null ||
      measurement.outdoor_temp_before !== null
    );
    
    // 交換後データの存在確認
    const hasAfterData = measurement && (
      measurement.indoor_intake_temp_after !== null ||
      measurement.indoor_discharge_temp_after !== null ||
      measurement.outdoor_temp_after !== null
    );
    
    return c.json({ 
      airConditioner: ac,
      measurement: measurement || null,
      hasBeforeData: hasBeforeData,
      hasAfterData: hasAfterData
    });
  } catch (error) {
    console.error('エアコン詳細取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// エアコン一覧取得（顧客別）
app.get('/api/customers/:customerId/air-conditioners', async (c) => {
  try {
    const customerId = c.req.param('customerId');
    
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ? ORDER BY created_at DESC'
    ).bind(customerId).all();
    
    return c.json({ airConditioners: results });
  } catch (error) {
    console.error('エアコン一覧取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// すべてのエアコン機器一覧取得（顧客名を含む）
app.get('/api/airconditioners/all', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT 
        ac.*,
        c.name as customer_name,
        c.id as customer_id,
        ac.model as outdoor_unit_model,
        ac.rated_power_cooling as cooling_capacity,
        ac.rated_power_heating as heating_capacity
      FROM air_conditioners ac
      LEFT JOIN customers c ON ac.customer_id = c.id
      ORDER BY c.name, ac.location
    `).all();
    
    return c.json(results);
  } catch (error) {
    console.error('全エアコン一覧取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// エアコン詳細取得（単一）
app.get('/api/airconditioners/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    const ac = await c.env.DB.prepare(`
      SELECT 
        ac.*,
        c.name as customer_name,
        ac.model as outdoor_unit_model,
        ac.rated_power_cooling as cooling_capacity,
        ac.rated_power_heating as heating_capacity,
        ac.installation_year as manufacture_year,
        ac.location as indoor_unit_model
      FROM air_conditioners ac
      LEFT JOIN customers c ON ac.customer_id = c.id
      WHERE ac.id = ?
    `).bind(id).first();
    
    if (!ac) {
      return c.json({ error: 'エアコンが見つかりません' }, 404);
    }
    
    return c.json(ac);
  } catch (error) {
    console.error('エアコン詳細取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// エアコン作成
app.post('/api/air-conditioners', async (c) => {
  try {
    const data = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO air_conditioners (
        customer_id, location, ac_location, manufacturer, model,
        rated_power_cooling, rated_power_heating, unit_count, compressor_percentage,
        refrigerant_type, standard_refrigerant_amount, additional_refrigerant_amount,
        cooling_hours_per_day, cooling_days_per_month, cooling_months_per_year,
        heating_hours_per_day, heating_days_per_month, heating_months_per_year,
        total_annual_hours, compressor_wear_rate, intake_sensor_location,
        installation_year, annual_power_consumption
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.customer_id,
      data.location || data.outdoor_location || null,
      data.ac_location || data.air_condition_location || null,
      data.manufacturer,
      data.model || data.outdoor_model,
      data.rated_power_cooling || data.cooling_power || null,
      data.rated_power_heating || data.heating_power || null,
      data.unit_count || 1,
      data.compressor_percentage || data.compressor_rate || null,
      data.refrigerant_type || null,
      data.standard_refrigerant_amount || data.refrigerant_amount || null,
      data.additional_refrigerant_amount || data.additional_refrigerant || 0,
      data.cooling_hours_per_day || 16,
      data.cooling_days_per_month || 26,
      data.cooling_months_per_year || 5,
      data.heating_hours_per_day || 16,
      data.heating_days_per_month || 26,
      data.heating_months_per_year || 4,
      data.total_annual_hours || null,
      data.compressor_wear_rate || null,
      data.intake_sensor_location || null,
      data.installation_year || null,
      data.annual_power_consumption || null
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('エアコン作成エラー:', error);
    return c.json({ error: 'エアコン作成エラー', details: error.message }, 500);
  }
});

// エアコン取得（単体）
app.get('/api/air-conditioners/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const userId = c.req.header('X-User-Id');
    const userRoleName = c.req.header('X-User-Role');
    
    const ac = await c.env.DB.prepare(`
      SELECT 
        ac.*,
        c.name as customer_name,
        c.facility_name as customer_facility_name,
        o.name as organization_name,
        c.organization_id
      FROM air_conditioners ac
      LEFT JOIN customers c ON ac.customer_id = c.id
      LEFT JOIN organizations o ON c.organization_id = o.id
      WHERE ac.id = ?
    `).bind(id).first();
    
    if (!ac) {
      return c.json({ error: 'エアコンが見つかりません' }, 404);
    }
    
    // スタッフロールの場合、自分の組織以外の顧客名のみマスク
    if (userRoleName === 'staff' && userId) {
      const userOrgs = await c.env.DB.prepare(`
        SELECT organization_id FROM user_organizations WHERE user_id = ?
      `).bind(userId).all();
      const userOrgIds = userOrgs.results.map(o => o.organization_id);
      
      if (ac.organization_id && !userOrgIds.includes(ac.organization_id)) {
        ac.customer_name = '非公開';
        ac.customer_facility_name = '非公開';
        // ac.organization_name はマスクしない
      }
    }
    
    return c.json(ac);
  } catch (error) {
    console.error('エアコン取得エラー:', error);
    return c.json({ error: 'エアコン取得エラー', details: error.message }, 500);
  }
});

// エアコン更新
app.put('/api/air-conditioners/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE air_conditioners SET
        location = ?, ac_location = ?, manufacturer = ?, model = ?,
        rated_power_cooling = ?, rated_power_heating = ?, unit_count = ?,
        compressor_percentage = ?, refrigerant_type = ?,
        standard_refrigerant_amount = ?, additional_refrigerant_amount = ?,
        cooling_hours_per_day = ?, cooling_days_per_month = ?,
        cooling_months_per_year = ?, heating_hours_per_day = ?,
        heating_days_per_month = ?, heating_months_per_year = ?,
        total_annual_hours = ?, compressor_wear_rate = ?,
        intake_sensor_location = ?, installation_year = ?,
        annual_power_consumption = ?, ampere_reduction_rate = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.location || data.outdoor_location || null,
      data.ac_location || data.air_condition_location || null,
      data.manufacturer,
      data.model || data.outdoor_model,
      data.rated_power_cooling || data.cooling_power || null,
      data.rated_power_heating || data.heating_power || null,
      data.unit_count || 1,
      data.compressor_percentage || data.compressor_rate || null,
      data.refrigerant_type || null,
      data.standard_refrigerant_amount || data.refrigerant_amount || null,
      data.additional_refrigerant_amount || data.additional_refrigerant || 0,
      data.cooling_hours_per_day || 16,
      data.cooling_days_per_month || 26,
      data.cooling_months_per_year || 5,
      data.heating_hours_per_day || 16,
      data.heating_days_per_month || 26,
      data.heating_months_per_year || 4,
      data.total_annual_hours || null,
      data.compressor_wear_rate || null,
      data.intake_sensor_location || null,
      data.installation_year || null,
      data.annual_power_consumption || null,
      data.ampere_reduction_rate || null,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('エアコン更新エラー:', error);
    return c.json({ error: 'エアコン更新エラー', details: error.message }, 500);
  }
});

// エアコン削除
app.delete('/api/air-conditioners/:id', async (c) => {
  try {
    const id = c.req.param('id');
    
    await c.env.DB.prepare('DELETE FROM air_conditioners WHERE id = ?').bind(id).run();
    
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: 'エアコン削除エラー' }, 500);
  }
});

// ============================================
// 測定データ管理API
// ============================================

// エアコン別の測定データ一覧取得
app.get('/api/air-conditioners/:acId/measurements', async (c) => {
  try {
    const acId = c.req.param('acId');
    
    const { results } = await c.env.DB.prepare(`
      SELECT * FROM measurements 
      WHERE air_conditioner_id = ? 
      ORDER BY measurement_number ASC
    `).bind(acId).all();
    
    return c.json({ measurements: results });
  } catch (error) {
    console.error('測定データ取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// 測定データ一覧取得
app.get('/api/measurements', async (c) => {
  try {
    const customerId = c.req.query('customer_id');
    let query = `
      SELECT m.*, ac.air_condition_location, ac.manufacturer, ac.outdoor_model,
             c.customer_name, c.facility_name
      FROM measurements m
      JOIN air_conditioners ac ON m.air_conditioner_id = ac.id
      JOIN customers c ON ac.customer_id = c.id
    `;
    
    const params: any[] = [];
    if (customerId) {
      query += ' WHERE ac.customer_id = ?';
      params.push(customerId);
    }
    
    query += ' ORDER BY m.measurement_date DESC';
    
    const { results } = await c.env.DB.prepare(query).bind(...params).all();
    
    return c.json({ measurements: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// エアコン別の測定データ取得
app.get('/api/measurements/ac/:acId/:type', async (c) => {
  try {
    const acId = c.req.param('acId');
    const type = c.req.param('type'); // 'before' or 'after'
    
    // 交換前または交換後のデータを取得
    let query = '';
    if (type === 'before') {
      query = `
        SELECT * FROM measurements 
        WHERE air_conditioner_id = ? 
        AND avg_outdoor_amp_before IS NOT NULL
        ORDER BY id DESC 
        LIMIT 1
      `;
    } else {
      query = `
        SELECT * FROM measurements 
        WHERE air_conditioner_id = ? 
        AND avg_outdoor_amp_after IS NOT NULL
        ORDER BY id DESC 
        LIMIT 1
      `;
    }
    
    const measurement = await c.env.DB.prepare(query).bind(acId).first();
    
    if (!measurement) {
      return c.json({ error: '測定データが見つかりません' }, 404);
    }
    
    return c.json(measurement);
  } catch (error) {
    console.error('測定データ取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// 測定データ作成
// 測定データ作成（新スキーマ対応）
app.post('/api/measurements', async (c) => {
  try {
    const data = await c.req.json();
    console.log('受信した測定データのキー数:', Object.keys(data).length);
    
    const result = await c.env.DB.prepare(`
      INSERT INTO measurements (
        air_conditioner_id, measurement_number, status,
        measurement_date, measurer_name, natural_refrigerant_type, natural_refrigerant_amount, filling_rate,
        manufacturer, outdoor_unit_model, refrigerant_type, refrigerant_recovery_amount,
        indoor_intake_temp_before, indoor_discharge_temp_before, outdoor_temp_before,
        outdoor_freq_1_before, outdoor_amp_1_before,
        outdoor_freq_2_before, outdoor_amp_2_before,
        outdoor_freq_3_before, outdoor_amp_3_before,
        outdoor_freq_4_before, outdoor_amp_4_before,
        outdoor_freq_5_before, outdoor_amp_5_before,
        outdoor_freq_6_before, outdoor_amp_6_before,
        outdoor_freq_7_before, outdoor_amp_7_before,
        outdoor_freq_8_before, outdoor_amp_8_before,
        outdoor_freq_9_before, outdoor_amp_9_before,
        outdoor_freq_10_before, outdoor_amp_10_before,
        discharge_refrigerant_temp_before, intake_refrigerant_temp_before,
        liquid_pipe_temp_before, gas_pipe_temp_before, operation_pressure_before, operation_pressure_low_before,
        indoor_intake_temp_after, indoor_discharge_temp_after, outdoor_temp_after,
        outdoor_freq_1_after, outdoor_amp_1_after,
        outdoor_freq_2_after, outdoor_amp_2_after,
        outdoor_freq_3_after, outdoor_amp_3_after,
        outdoor_freq_4_after, outdoor_amp_4_after,
        outdoor_freq_5_after, outdoor_amp_5_after,
        outdoor_freq_6_after, outdoor_amp_6_after,
        outdoor_freq_7_after, outdoor_amp_7_after,
        outdoor_freq_8_after, outdoor_amp_8_after,
        outdoor_freq_9_after, outdoor_amp_9_after,
        outdoor_freq_10_after, outdoor_amp_10_after,
        discharge_refrigerant_temp_after, intake_refrigerant_temp_after,
        liquid_pipe_temp_after, gas_pipe_temp_after, operation_pressure_after, operation_pressure_low_after,
        switch_system, equipment_type, notes,
        correction_pressure_high, correction_pressure_low,
        avg_outdoor_freq_before, avg_outdoor_amp_before,
        avg_outdoor_freq_after, avg_outdoor_amp_after
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.air_conditioner_id,
      data.measurement_number || 1,
      data.status || 'completed',
      data.measurement_date || null, data.measurer_name || null, data.natural_refrigerant_type || null, data.natural_refrigerant_amount || null, data.filling_rate || null,
      data.manufacturer || null, data.outdoor_unit_model || null, data.refrigerant_type || null, data.refrigerant_recovery_amount || null,
      data.indoor_intake_temp_before || null, data.indoor_discharge_temp_before || null, data.outdoor_temp_before || null,
      data.outdoor_freq_1_before || null, data.outdoor_amp_1_before || null,
      data.outdoor_freq_2_before || null, data.outdoor_amp_2_before || null,
      data.outdoor_freq_3_before || null, data.outdoor_amp_3_before || null,
      data.outdoor_freq_4_before || null, data.outdoor_amp_4_before || null,
      data.outdoor_freq_5_before || null, data.outdoor_amp_5_before || null,
      data.outdoor_freq_6_before || null, data.outdoor_amp_6_before || null,
      data.outdoor_freq_7_before || null, data.outdoor_amp_7_before || null,
      data.outdoor_freq_8_before || null, data.outdoor_amp_8_before || null,
      data.outdoor_freq_9_before || null, data.outdoor_amp_9_before || null,
      data.outdoor_freq_10_before || null, data.outdoor_amp_10_before || null,
      data.discharge_refrigerant_temp_before || null, data.intake_refrigerant_temp_before || null,
      data.liquid_pipe_temp_before || null, data.gas_pipe_temp_before || null, data.operation_pressure_before || null, data.operation_pressure_low_before || null,
      data.indoor_intake_temp_after || null, data.indoor_discharge_temp_after || null, data.outdoor_temp_after || null,
      data.outdoor_freq_1_after || null, data.outdoor_amp_1_after || null,
      data.outdoor_freq_2_after || null, data.outdoor_amp_2_after || null,
      data.outdoor_freq_3_after || null, data.outdoor_amp_3_after || null,
      data.outdoor_freq_4_after || null, data.outdoor_amp_4_after || null,
      data.outdoor_freq_5_after || null, data.outdoor_amp_5_after || null,
      data.outdoor_freq_6_after || null, data.outdoor_amp_6_after || null,
      data.outdoor_freq_7_after || null, data.outdoor_amp_7_after || null,
      data.outdoor_freq_8_after || null, data.outdoor_amp_8_after || null,
      data.outdoor_freq_9_after || null, data.outdoor_amp_9_after || null,
      data.outdoor_freq_10_after || null, data.outdoor_amp_10_after || null,
      data.discharge_refrigerant_temp_after || null, data.intake_refrigerant_temp_after || null,
      data.liquid_pipe_temp_after || null, data.gas_pipe_temp_after || null, data.operation_pressure_after || null, data.operation_pressure_low_after || null,
      data.switch_system || null, data.equipment_type || null, data.notes || null,
      data.correction_pressure_high || null, data.correction_pressure_low || null,
      data.avg_outdoor_freq_before || null, data.avg_outdoor_amp_before || null,
      data.avg_outdoor_freq_after || null, data.avg_outdoor_amp_after || null
    ).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('測定データ作成エラー:', error);
    return c.json({ error: '測定データ作成エラー', details: error.message }, 500);
  }
});

// 測定データ更新
app.put('/api/measurements/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE measurements SET
        measurement_date = ?,
        measurer_name = ?,
        manufacturer = ?,
        outdoor_unit_model = ?,
        refrigerant_type = ?,
        refrigerant_recovery_amount = ?,
        natural_refrigerant_type = ?,
        natural_refrigerant_amount = ?,
        filling_rate = ?,
        indoor_intake_temp_before = ?,
        indoor_discharge_temp_before = ?,
        outdoor_temp_before = ?,
        indoor_intake_temp_after = ?,
        indoor_discharge_temp_after = ?,
        outdoor_temp_after = ?,
        outdoor_freq_1_before = ?,
        outdoor_amp_1_before = ?,
        outdoor_freq_2_before = ?,
        outdoor_amp_2_before = ?,
        outdoor_freq_3_before = ?,
        outdoor_amp_3_before = ?,
        outdoor_freq_4_before = ?,
        outdoor_amp_4_before = ?,
        outdoor_freq_5_before = ?,
        outdoor_amp_5_before = ?,
        outdoor_freq_6_before = ?,
        outdoor_amp_6_before = ?,
        outdoor_freq_7_before = ?,
        outdoor_amp_7_before = ?,
        outdoor_freq_8_before = ?,
        outdoor_amp_8_before = ?,
        outdoor_freq_9_before = ?,
        outdoor_amp_9_before = ?,
        outdoor_freq_10_before = ?,
        outdoor_amp_10_before = ?,
        outdoor_freq_1_after = ?,
        outdoor_amp_1_after = ?,
        outdoor_freq_2_after = ?,
        outdoor_amp_2_after = ?,
        outdoor_freq_3_after = ?,
        outdoor_amp_3_after = ?,
        outdoor_freq_4_after = ?,
        outdoor_amp_4_after = ?,
        outdoor_freq_5_after = ?,
        outdoor_amp_5_after = ?,
        outdoor_freq_6_after = ?,
        outdoor_amp_6_after = ?,
        outdoor_freq_7_after = ?,
        outdoor_amp_7_after = ?,
        outdoor_freq_8_after = ?,
        outdoor_amp_8_after = ?,
        outdoor_freq_9_after = ?,
        outdoor_amp_9_after = ?,
        outdoor_freq_10_after = ?,
        outdoor_amp_10_after = ?,
        avg_outdoor_freq_before = ?,
        avg_outdoor_amp_before = ?,
        avg_outdoor_freq_after = ?,
        avg_outdoor_amp_after = ?,
        discharge_refrigerant_temp_before = ?,
        intake_refrigerant_temp_before = ?,
        liquid_pipe_temp_before = ?,
        gas_pipe_temp_before = ?,
        operation_pressure_before = ?,
        operation_pressure_low_before = ?,
        discharge_refrigerant_temp_after = ?,
        intake_refrigerant_temp_after = ?,
        liquid_pipe_temp_after = ?,
        gas_pipe_temp_after = ?,
        operation_pressure_after = ?,
        operation_pressure_low_after = ?,
        switch_system = ?,
        equipment_type = ?,
        notes = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      data.measurement_date || null,
      data.measurer_name || null,
      data.manufacturer || null,
      data.outdoor_unit_model || null,
      data.refrigerant_type || null,
      data.refrigerant_recovery_amount || null,
      data.natural_refrigerant_type || null,
      data.natural_refrigerant_amount || null,
      data.filling_rate || null,
      data.indoor_intake_temp_before || null,
      data.indoor_discharge_temp_before || null,
      data.outdoor_temp_before || null,
      data.indoor_intake_temp_after || null,
      data.indoor_discharge_temp_after || null,
      data.outdoor_temp_after || null,
      data.outdoor_freq_1_before || null,
      data.outdoor_amp_1_before || null,
      data.outdoor_freq_2_before || null,
      data.outdoor_amp_2_before || null,
      data.outdoor_freq_3_before || null,
      data.outdoor_amp_3_before || null,
      data.outdoor_freq_4_before || null,
      data.outdoor_amp_4_before || null,
      data.outdoor_freq_5_before || null,
      data.outdoor_amp_5_before || null,
      data.outdoor_freq_6_before || null,
      data.outdoor_amp_6_before || null,
      data.outdoor_freq_7_before || null,
      data.outdoor_amp_7_before || null,
      data.outdoor_freq_8_before || null,
      data.outdoor_amp_8_before || null,
      data.outdoor_freq_9_before || null,
      data.outdoor_amp_9_before || null,
      data.outdoor_freq_10_before || null,
      data.outdoor_amp_10_before || null,
      data.outdoor_freq_1_after || null,
      data.outdoor_amp_1_after || null,
      data.outdoor_freq_2_after || null,
      data.outdoor_amp_2_after || null,
      data.outdoor_freq_3_after || null,
      data.outdoor_amp_3_after || null,
      data.outdoor_freq_4_after || null,
      data.outdoor_amp_4_after || null,
      data.outdoor_freq_5_after || null,
      data.outdoor_amp_5_after || null,
      data.outdoor_freq_6_after || null,
      data.outdoor_amp_6_after || null,
      data.outdoor_freq_7_after || null,
      data.outdoor_amp_7_after || null,
      data.outdoor_freq_8_after || null,
      data.outdoor_amp_8_after || null,
      data.outdoor_freq_9_after || null,
      data.outdoor_amp_9_after || null,
      data.outdoor_freq_10_after || null,
      data.outdoor_amp_10_after || null,
      data.avg_outdoor_freq_before || null,
      data.avg_outdoor_amp_before || null,
      data.avg_outdoor_freq_after || null,
      data.avg_outdoor_amp_after || null,
      data.discharge_refrigerant_temp_before || null,
      data.intake_refrigerant_temp_before || null,
      data.liquid_pipe_temp_before || null,
      data.gas_pipe_temp_before || null,
      data.operation_pressure_before || null,
      data.operation_pressure_low_before || null,
      data.discharge_refrigerant_temp_after || null,
      data.intake_refrigerant_temp_after || null,
      data.liquid_pipe_temp_after || null,
      data.gas_pipe_temp_after || null,
      data.operation_pressure_after || null,
      data.operation_pressure_low_after || null,
      data.switch_system || null,
      data.equipment_type || null,
      data.notes || null,
      id
    ).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('測定データ更新エラー:', error);
    return c.json({ error: '測定データ更新エラー', details: error.message }, 500);
  }
});

// ============================================
// 見積もり管理API
// ============================================

// 見積もり一覧取得
app.get('/api/quotes', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT q.*, c.customer_name, c.facility_name
      FROM quotes q
      JOIN customers c ON q.customer_id = c.id
      ORDER BY q.quote_date DESC
    `).all();
    
    return c.json({ quotes: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// 見積もり作成（自動計算機能付き）
app.post('/api/quotes', async (c) => {
  try {
    const data = await c.req.json();
    
    // 顧客のエアコン情報を取得
    const { results: airConditioners } = await c.env.DB.prepare(
      'SELECT * FROM air_conditioners WHERE customer_id = ?'
    ).bind(data.customer_id).all();

    // 顧客の電力料金情報を取得
    const customer = await c.env.DB.prepare(
      'SELECT * FROM customers WHERE id = ?'
    ).bind(data.customer_id).first() as Customer;

    const acList = airConditioners as AirConditioner[];
    
    // 自動計算
    const totalPowerConsumption = calc.calculateTotalPowerConsumption(acList);
    const totalCoolingPower = calc.calculateTotalCoolingPower(acList);
    const powerReduction = calc.calculatePowerReduction(totalPowerConsumption, 0.3);
    const co2Reduction = calc.calculateCO2Reduction(powerReduction);
    const demandReduction = calc.calculateDemandReduction(totalCoolingPower, 0.3);
    
    const year1Savings = calc.calculateYear1Savings(
      powerReduction,
      customer?.power_rate || 30,
      demandReduction,
      customer?.basic_rate || 1200
    );
    
    const year2PlusSavings = calc.calculateYear2PlusSavings(
      powerReduction,
      customer?.power_rate || 30,
      demandReduction,
      customer?.basic_rate || 1200
    );
    
    const paybackPeriod = calc.calculatePaybackPeriod(
      data.total_construction_cost,
      year2PlusSavings
    );
    
    const result = await c.env.DB.prepare(`
      INSERT INTO quotes (
        customer_id, quote_number, quote_date, total_construction_cost,
        total_refrigerant_cost, total_labor_cost, expected_annual_savings_year1,
        expected_annual_savings_year2plus, expected_power_reduction,
        expected_co2_reduction, payback_period, status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.customer_id,
      data.quote_number,
      data.quote_date,
      data.total_construction_cost,
      data.total_refrigerant_cost || null,
      data.total_labor_cost || null,
      year1Savings,
      year2PlusSavings,
      powerReduction,
      co2Reduction,
      paybackPeriod,
      data.status || 'draft',
      data.notes || null,
      data.created_by || 1
    ).run();

    return c.json({ 
      success: true, 
      id: result.meta.last_row_id,
      calculations: {
        year1Savings,
        year2PlusSavings,
        powerReduction,
        co2Reduction,
        paybackPeriod
      }
    });
  } catch (error) {
    return c.json({ error: '見積もり作成エラー' }, 500);
  }
});

// ============================================
// 統計・分析API
// ============================================

// ダッシュボード統計データ取得
app.get('/api/statistics', async (c) => {
  try {
    // 総顧客数
    const totalCustomers = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM customers'
    ).first();

    // 総エアコン数
    const totalAirConditioners = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM air_conditioners'
    ).first();

    // 総測定データ数
    const totalMeasurements = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM measurements'
    ).first();

    // 総帳票数
    const totalReports = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM reports'
    ).first();

    // 帳票種別ごとの集計
    const { results: reportTypeStats } = await c.env.DB.prepare(`
      SELECT 
        report_type,
        COUNT(*) as count
      FROM reports
      GROUP BY report_type
      ORDER BY count DESC
    `).all();

    // メーカー別統計
    const { results: manufacturerStats } = await c.env.DB.prepare(`
      SELECT 
        ac.manufacturer,
        COUNT(DISTINCT ac.id) as count
      FROM air_conditioners ac
      GROUP BY ac.manufacturer
      ORDER BY count DESC
    `).all();

    return c.json({
      totalCustomers: (totalCustomers as any)?.count || 0,
      totalAirConditioners: (totalAirConditioners as any)?.count || 0,
      totalMeasurements: (totalMeasurements as any)?.count || 0,
      totalReports: (totalReports as any)?.count || 0,
      reportTypeStats: reportTypeStats || [],
      manufacturerStats: manufacturerStats || []
    });
  } catch (error) {
    console.error('統計データ取得エラー:', error);
    return c.json({ error: '統計データ取得エラー' }, 500);
  }
});

// メーカー別削減率ランキング
app.get('/api/statistics/manufacturers', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT 
        ac.manufacturer,
        COUNT(DISTINCT ac.id) as total_units,
        COUNT(DISTINCT m.id) as measured_units
      FROM air_conditioners ac
      LEFT JOIN measurements m ON ac.id = m.air_conditioner_id AND m.status = 'completed'
      WHERE ac.manufacturer IS NOT NULL
      GROUP BY ac.manufacturer
      ORDER BY total_units DESC
    `).all();
    
    return c.json({ manufacturers: results });
  } catch (error) {
    return c.json({ error: 'データ取得エラー' }, 500);
  }
});

// ============================================
// 帳票API
// ============================================

// 帳票一覧取得
app.get('/api/reports', async (c) => {
  try {
    const customerId = c.req.query('customer_id');
    let query = 'SELECT * FROM reports';
    const params: any[] = [];
    
    if (customerId) {
      query += ' WHERE customer_id = ?';
      params.push(customerId);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const { results } = await c.env.DB.prepare(query).bind(...params).all();
    return c.json(results);
  } catch (error) {
    console.error('帳票一覧取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// 帳票作成
app.post('/api/reports', async (c) => {
  try {
    const data = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO reports (customer_id, air_conditioner_id, report_type, report_name, report_data, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      data.customer_id,
      data.air_conditioner_id || null,
      data.report_type,
      data.report_name,
      data.report_data,
      data.created_by || null
    ).run();
    
    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('帳票作成エラー:', error);
    return c.json({ error: '帳票作成エラー', details: error.message }, 500);
  }
});

// 帳票詳細取得
app.get('/api/reports/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const report = await c.env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
    
    if (!report) {
      return c.json({ error: '帳票が見つかりません' }, 404);
    }
    
    return c.json(report);
  } catch (error) {
    console.error('帳票取得エラー:', error);
    return c.json({ error: 'データ取得エラー', details: error.message }, 500);
  }
});

// 帳票更新
app.put('/api/reports/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const data = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE reports 
      SET report_data = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(data.report_data, id).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('帳票更新エラー:', error);
    return c.json({ error: '帳票更新エラー', details: error.message }, 500);
  }
});

// 帳票削除
app.delete('/api/reports/:id', async (c) => {
  try {
    const id = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(id).run();
    return c.json({ success: true });
  } catch (error) {
    console.error('帳票削除エラー:', error);
    return c.json({ error: '帳票削除エラー', details: error.message }, 500);
  }
});

// ============================================
// メインページ
// ============================================

app.get('/', (c) => {
  return c.html(`
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>エアコンレトロフィットCRMシステム</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        /* 印刷用スタイル */
        @media print {
            /* 印刷時に非表示にする要素 */
            .no-print {
                display: none !important;
            }
            
            /* 印刷時のみ表示 */
            .print-only {
                display: block !important;
            }
            
            /* モーダルの背景を白に */
            #measurement-modal {
                position: static !important;
                background: white !important;
            }
            
            /* モーダルのコンテンツを全幅に */
            #measurement-modal > div {
                max-width: 100% !important;
                max-height: none !important;
                overflow: visible !important;
                box-shadow: none !important;
                padding: 20px !important;
            }
            
            /* テーブルのフォントサイズを調整 */
            table {
                font-size: 10pt !important;
            }
            
            /* 改ページを防ぐ */
            table, tr, td, th {
                page-break-inside: avoid !important;
            }
            
            /* 背景色を印刷 */
            * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
        }
        
        /* 通常表示時は印刷専用要素を非表示 */
        .print-only {
            display: none;
        }
    </style>
</head>
<body class="bg-gray-50">
    <div id="app" class="min-h-screen">
        <!-- ナビゲーション -->
        <nav class="bg-blue-600 text-white shadow-lg">
            <div class="container mx-auto px-4 py-3">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-4">
                        <i class="fas fa-wind text-2xl"></i>
                        <h1 class="text-xl font-bold">エアコンレトロフィットCRM</h1>
                    </div>
                    <div id="nav-links" class="hidden space-x-6">
                        <a href="#" onclick="showDashboard()" class="hover:text-blue-200"><i class="fas fa-home mr-2"></i>ダッシュボード</a>
                        <a href="#" onclick="showCustomers()" class="hover:text-blue-200"><i class="fas fa-users mr-2"></i>顧客管理</a>
                        <a href="#" onclick="showAllAirConditioners()" class="hover:text-blue-200"><i class="fas fa-wind mr-2"></i>エアコン機器一覧</a>
                        <a href="#" onclick="showStatistics()" class="hover:text-blue-200"><i class="fas fa-chart-bar mr-2"></i>統計分析</a>
                        <a href="/manual.html" target="_blank" class="hover:text-blue-200"><i class="fas fa-book mr-2"></i>操作マニュアル</a>
                        <a href="#" onclick="logout()" class="hover:text-blue-200"><i class="fas fa-sign-out-alt mr-2"></i>ログアウト</a>
                    </div>
                </div>
            </div>
        </nav>

        <!-- メインコンテンツ -->
        <div class="container mx-auto px-4 py-8">
            <!-- ログインフォーム -->
            <div id="login-form" class="max-w-md mx-auto bg-white rounded-lg shadow-md p-8">
                <h2 class="text-2xl font-bold text-center mb-6">ログイン</h2>
                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium mb-2">ユーザー名</label>
                        <input type="text" id="username" class="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" value="admin">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-2">パスワード</label>
                        <input type="password" id="password" class="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" value="admin123">
                    </div>
                    <button id="login-button" class="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-sign-in-alt mr-2"></i>ログイン
                    </button>
                </div>
                <div class="mt-4 text-sm text-gray-600 text-center">
                    <p>デフォルトユーザー: admin / admin123</p>
                </div>
            </div>

            <!-- ダッシュボード -->
            <div id="dashboard" class="hidden">
                <h2 class="text-3xl font-bold mb-6"><i class="fas fa-tachometer-alt mr-2"></i>ダッシュボード</h2>
                
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総顧客数</p>
                                <p id="stat-customers" class="text-3xl font-bold text-blue-600">0</p>
                            </div>
                            <i class="fas fa-users text-4xl text-blue-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総エアコン数</p>
                                <p id="stat-acs" class="text-3xl font-bold text-green-600">0</p>
                            </div>
                            <i class="fas fa-wind text-4xl text-green-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総帳票数</p>
                                <p id="stat-projects" class="text-3xl font-bold text-purple-600">0</p>
                            </div>
                            <i class="fas fa-file-invoice text-4xl text-purple-200"></i>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow p-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <p class="text-gray-500 text-sm">総測定データ数</p>
                                <p id="stat-measurements" class="text-3xl font-bold text-orange-600">0</p>
                            </div>
                            <i class="fas fa-thermometer-half text-4xl text-orange-200"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-lg shadow p-6">
                    <h3 class="text-xl font-bold mb-4">メーカー別エアコン導入数</h3>
                    <canvas id="manufacturer-chart"></canvas>
                </div>
            </div>

            <!-- 顧客一覧 -->
            <div id="customers-list" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-users mr-2"></i>顧客管理</h2>
                    <button onclick="showCustomerForm()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-plus mr-2"></i>新規顧客登録
                    </button>
                </div>
                
                <!-- 検索バーとフィルター -->
                <div class="mb-4 space-y-3">
                    <div class="relative">
                        <input type="text" id="customer-search" placeholder="顧客名、施設名、電力会社で検索..." 
                               class="w-full px-4 py-2 pl-10 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                               oninput="filterCustomers()">
                        <i class="fas fa-search absolute left-3 top-3 text-gray-400"></i>
                    </div>
                    <div class="flex gap-3 flex-wrap">
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">組織:</label>
                            <select id="customer-organization-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterCustomers()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">電力会社:</label>
                            <select id="customer-power-company-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterCustomers()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">契約種別:</label>
                            <select id="customer-contract-type-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterCustomers()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <button onclick="clearCustomerFilters()" 
                                class="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300">
                            <i class="fas fa-times mr-1"></i>フィルタークリア
                        </button>
                    </div>
                </div>
                
                <div class="bg-white rounded-lg shadow overflow-hidden">
                    <table class="w-full">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">顧客名</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">組織</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">施設名</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">電力会社</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">登録日</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
                            </tr>
                        </thead>
                        <tbody id="customers-table-body" class="divide-y divide-gray-200">
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- 顧客登録フォーム -->
            <div id="customer-form" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold" id="customer-form-title"><i class="fas fa-user-plus mr-2"></i>顧客登録</h2>
                    <button onclick="showCustomers()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <input type="hidden" id="customer-edit-id">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">顧客名 *</label>
                            <input type="text" id="customer-name" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">組織</label>
                            <select id="customer-organization" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">選択してください</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">施設名</label>
                            <input type="text" id="facility-name" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">住所</label>
                            <input type="text" id="address" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">担当者名</label>
                            <input type="text" id="contact-person" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">メールアドレス</label>
                            <input type="email" id="contact-email" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">電話番号</label>
                            <input type="tel" id="contact-phone" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">電力会社</label>
                            <input type="text" id="power-company" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">契約種別</label>
                            <input type="text" id="contract-type" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">契約電力 (kW)</label>
                            <input type="number" step="0.01" id="contract-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">基本料金 (円)</label>
                            <input type="number" step="0.01" id="basic-rate" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">電力単価 (円/kWh)</label>
                            <input type="number" step="0.01" id="power-rate" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">備考</label>
                            <textarea id="notes" rows="3" class="w-full px-4 py-2 border rounded-lg"></textarea>
                        </div>
                    </div>
                    
                    <div class="mt-6 flex space-x-4">
                        <button onclick="saveCustomer()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>保存
                        </button>
                        <button onclick="showCustomers()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 顧客詳細 -->
            <div id="customer-detail" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-user mr-2"></i>顧客詳細</h2>
                    <div class="space-x-2">
                        <button onclick="editCustomer()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-edit mr-2"></i>編集
                        </button>
                        <button onclick="showCustomers()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                            <i class="fas fa-arrow-left mr-2"></i>戻る
                        </button>
                    </div>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6 mb-6">
                    <div id="customer-detail-info"></div>
                </div>

                <div class="bg-white rounded-lg shadow p-6">
                    <div class="flex justify-between items-center mb-4">
                        <h3 class="text-xl font-bold">エアコン機器一覧</h3>
                        <button onclick="showAirConditionerForm()" class="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
                            <i class="fas fa-plus mr-2"></i>エアコン追加
                        </button>
                    </div>
                    <div id="air-conditioners-list"></div>
                </div>

                <!-- 帳票一覧 -->
                <div class="bg-white rounded-lg shadow p-6 mt-6">
                    <div class="flex justify-between items-center mb-4">
                        <h3 class="text-xl font-bold"><i class="fas fa-file-invoice mr-2"></i>帳票一覧</h3>
                        <button onclick="showReportMenu()" class="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700">
                            <i class="fas fa-plus mr-2"></i>帳票作成
                        </button>
                    </div>
                    <div id="reports-list">
                        <p class="text-gray-500 text-center py-4">帳票が作成されていません</p>
                    </div>
                </div>
            </div>

            <!-- エアコン登録フォーム -->
            <div id="ac-form" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold" id="ac-form-title"><i class="fas fa-wind mr-2"></i>エアコン機器登録</h2>
                    <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <input type="hidden" id="ac-edit-id">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">ユニット番号</label>
                            <input type="number" id="ac-unit-number" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機設置場所</label>
                            <input type="text" id="ac-outdoor-location" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">空調場所 *</label>
                            <input type="text" id="ac-location" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">メーカー *</label>
                            <select id="ac-manufacturer" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">メーカーを選択してください</option>
                                <option value="ダイキン工業株式会社">ダイキン工業株式会社</option>
                                <option value="三菱電機株式会社">三菱電機株式会社</option>
                                <option value="パナソニック株式会社">パナソニック株式会社</option>
                                <option value="東芝キャリア株式会社">東芝キャリア株式会社</option>
                                <option value="日立ジョンソンコントロールズ空調株式会社">日立ジョンソンコントロールズ空調株式会社</option>
                                <option value="三菱重工サーマルシステムズ株式会社">三菱重工サーマルシステムズ株式会社</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機型番 *</label>
                            <input type="text" id="ac-model" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房消費電力 (kW) *</label>
                            <input type="number" step="0.01" id="ac-cooling-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">暖房消費電力 (kW) *</label>
                            <input type="number" step="0.01" id="ac-heating-power" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">台数</label>
                            <input type="number" id="ac-unit-count" value="1" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">圧縮機稼働率</label>
                            <input type="number" step="0.01" id="ac-compressor-rate" value="0.35" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷媒種類 *</label>
                            <select id="ac-refrigerant-type" class="w-full px-4 py-2 border rounded-lg">
                                <option value="R410A">R410A</option>
                                <option value="R32">R32</option>
                                <option value="R407C">R407C</option>
                                <option value="R404A">R404A</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷媒封入量 (kg)</label>
                            <input type="number" step="0.01" id="ac-refrigerant-amount" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">追加冷媒量 (kg)</label>
                            <input type="number" step="0.01" id="ac-additional-refrigerant" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房稼働時間/日</label>
                            <input type="number" step="0.1" id="ac-cooling-hours" value="16" class="w-full px-4 py-2 border rounded-lg" onchange="calculateTotalOperatingHours()">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房稼働日数/月</label>
                            <input type="number" step="0.1" id="ac-cooling-days" value="26" class="w-full px-4 py-2 border rounded-lg" onchange="calculateTotalOperatingHours()">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">冷房稼働月数/年</label>
                            <input type="number" step="0.1" id="ac-cooling-months" value="5" class="w-full px-4 py-2 border rounded-lg" onchange="calculateTotalOperatingHours()">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">暖房稼働時間/日</label>
                            <input type="number" step="0.1" id="ac-heating-hours" value="16" class="w-full px-4 py-2 border rounded-lg" onchange="calculateTotalOperatingHours()">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">暖房稼働日数/月</label>
                            <input type="number" step="0.1" id="ac-heating-days" value="26" class="w-full px-4 py-2 border rounded-lg" onchange="calculateTotalOperatingHours()">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">暖房稼働月数/年</label>
                            <input type="number" step="0.1" id="ac-heating-months" value="4" class="w-full px-4 py-2 border rounded-lg" onchange="calculateTotalOperatingHours()">
                        </div>
                        <div class="col-span-2">
                            <label class="block text-sm font-medium mb-2">年間稼働時間（自動計算）</label>
                            <input type="number" id="ac-total-hours" readonly class="w-full px-4 py-2 border rounded-lg bg-gray-100 font-bold text-lg">
                            <p class="text-xs text-gray-500 mt-1">計算式: (冷房時間/日 × 冷房日数/月 × 冷房月数/年) + (暖房時間/日 × 暖房日数/月 × 暖房月数/年)</p>
                        </div>
                    </div>
                    
                    <div class="mt-6 flex space-x-4">
                        <button onclick="saveAirConditioner()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>保存
                        </button>
                        <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 測定データ一覧 -->
            <!-- エアコン機器一覧 -->
            <div id="all-airconditioners-list" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-wind mr-2"></i>エアコン機器一覧</h2>
                </div>
                
                <div class="bg-white rounded-lg shadow overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">顧客名</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">組織</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">設置場所</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">メーカー</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">室外機型番</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">冷房能力</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">暖房能力</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">測定状況</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
                            </tr>
                        </thead>
                        <tbody id="all-ac-table-body" class="divide-y divide-gray-200">
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- エアコン機器詳細（測定データなし） -->
            <div id="ac-detail" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-wind mr-2"></i>エアコン機器詳細</h2>
                    <button onclick="showAllAirConditioners()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>一覧に戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6 mb-6">
                    <h3 class="text-xl font-bold mb-4 border-b pb-2">基本情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-600">顧客名</label>
                            <p id="ac-customer-name" class="text-lg font-semibold">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">組織</label>
                            <p id="ac-organization-name" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">設置場所</label>
                            <p id="ac-location" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">メーカー</label>
                            <p id="ac-manufacturer" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">室外機型番</label>
                            <p id="ac-outdoor-model" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">室内機型番</label>
                            <p id="ac-indoor-model" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">製造年</label>
                            <p id="ac-manufacture-year" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">冷房能力</label>
                            <p id="ac-cooling-capacity" class="text-lg">-</p>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600">暖房能力</label>
                            <p id="ac-heating-capacity" class="text-lg">-</p>
                        </div>
                    </div>
                </div>
                
                <div id="ac-measurements-section" class="bg-white rounded-lg shadow p-6">
                    <h3 class="text-xl font-bold mb-4 border-b pb-2">測定データ</h3>
                    <div id="ac-measurements-buttons" class="flex gap-4">
                        <p class="text-gray-500">測定データがありません</p>
                    </div>
                </div>
            </div>

            <!-- 旧測定データセクション（非表示） -->
            <div id="measurements-list" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-clipboard-check mr-2"></i>測定データ</h2>
                    <button onclick="showMeasurementForm()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-plus mr-2"></i>測定データ追加
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">測定日</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">顧客名</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">設置場所</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">メーカー</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">型番</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">削減率</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ステータス</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
                            </tr>
                        </thead>
                        <tbody id="measurements-table-body" class="divide-y divide-gray-200">
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- 測定データ登録フォーム -->
            <!-- 測定データ登録フォーム（施工データシート対応） -->
            <div id="measurement-form" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold"><i class="fas fa-clipboard-check mr-2"></i>測定データ登録（施工データシート）</h2>
                    <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6 mb-4">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 bg-blue-50 p-4 rounded">
                        <div>
                            <strong>顧客:</strong> <span id="m-customer-name"></span>
                        </div>
                        <div>
                            <strong>機器:</strong> <span id="m-ac-info"></span>
                        </div>
                        <div>
                            <strong id="m-measurement-count">測定回数: 1/10</strong>
                        </div>
                    </div>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <input type="hidden" id="m-customer-id">
                    <input type="hidden" id="m-ac-id">
                    <input type="hidden" id="m-measurement-number">
                    
                    <!-- 基本情報 -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2">基本情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">メーカー名</label>
                            <input type="text" id="m-manufacturer" class="w-full px-4 py-2 border rounded-lg" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機型番</label>
                            <input type="text" id="m-outdoor-model" class="w-full px-4 py-2 border rounded-lg" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">フロンガス種類</label>
                            <input type="text" id="m-refrigerant-type" class="w-full px-4 py-2 border rounded-lg" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">フロンガス回収量（kg）</label>
                            <input type="number" step="0.01" id="m-refrigerant-recovery" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室内機 交換前データ -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">室内機 交換前データ</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">施工前吸込温度（℃）</label>
                            <input type="number" step="0.1" id="m-indoor-intake-temp-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">施工前吐出温度（℃）</label>
                            <input type="number" step="0.1" id="m-indoor-discharge-temp-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室外機 交換前データ（6回分） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">室外機 交換前データ</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数1（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-1-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア1（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-1-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数2（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-2-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア2（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-2-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数3（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-3-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア3（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-3-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数4（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-4-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア4（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-4-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数5（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-5-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア5（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-5-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数6（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-6-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア6（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-6-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- その他温度・圧力データ（交換前） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">その他温度・圧力データ（交換前）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">吐出冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="m-discharge-refrigerant-temp-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">吸込冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="m-intake-refrigerant-temp-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">液管温度（℃）</label>
                            <input type="number" step="0.1" id="m-liquid-pipe-temp-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">ガス管温度（℃）</label>
                            <input type="number" step="0.1" id="m-gas-pipe-temp-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転圧力（Mpa）</label>
                            <input type="number" step="0.01" id="m-operation-pressure-before" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室内機 交換後データ -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 bg-green-50 p-2">室内機 交換後データ</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">施工後吸込温度（℃）</label>
                            <input type="number" step="0.1" id="m-indoor-intake-temp-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">施工後吐出温度（℃）</label>
                            <input type="number" step="0.1" id="m-indoor-discharge-temp-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室外機 交換後データ（6回分） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 bg-green-50 p-2">室外機 交換後データ</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数1（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-1-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア1（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-1-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数2（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-2-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア2（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-2-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数3（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-3-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア3（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-3-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数4（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-4-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア4（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-4-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数5（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-5-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア5（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-5-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転周波数6（Hz）</label>
                            <input type="number" step="0.1" id="m-outdoor-freq-6-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">アンペア6（A）</label>
                            <input type="number" step="0.01" id="m-outdoor-amp-6-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- その他温度・圧力データ（交換後） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 bg-green-50 p-2">その他温度・圧力データ（交換後）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">吐出冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="m-discharge-refrigerant-temp-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">吸込冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="m-intake-refrigerant-temp-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">液管温度（℃）</label>
                            <input type="number" step="0.1" id="m-liquid-pipe-temp-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">ガス管温度（℃）</label>
                            <input type="number" step="0.1" id="m-gas-pipe-temp-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">運転圧力（Mpa）</label>
                            <input type="number" step="0.01" id="m-operation-pressure-after" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- システム情報 -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">システム情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">スイッチ系統（親機含）</label>
                            <input type="text" id="m-switch-system" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">機器種別</label>
                            <select id="m-equipment-type" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">選択してください</option>
                                <option value="マルチエアコン">マルチエアコン</option>
                                <option value="パッケージエアコン">パッケージエアコン</option>
                                <option value="ルームエアコン">ルームエアコン</option>
                                <option value="冷凍機">冷凍機</option>
                                <option value="その他">その他</option>
                            </select>
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">特記事項</label>
                            <textarea id="m-notes" rows="3" class="w-full px-4 py-2 border rounded-lg" placeholder="3馬力以下の各種データは周波数（Hz）及び高圧（Mpa）・低圧(Mpa)は特に記入なし。"></textarea>
                        </div>
                    </div>
                    
                    <div class="mt-6 flex space-x-4">
                        <button onclick="saveMeasurement()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                            <i class="fas fa-save mr-2"></i>測定完了・保存
                        </button>
                        <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 交換前測定フォーム -->
            <div id="measurement-form-before" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold text-green-700"><i class="fas fa-clipboard-check mr-2"></i>交換前測定データ登録</h2>
                    <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6 mb-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 bg-green-50 p-4 rounded">
                        <div><strong>顧客:</strong> <span id="mb-customer-name"></span></div>
                        <div><strong>機器:</strong> <span id="mb-ac-info"></span></div>
                    </div>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <input type="hidden" id="mb-customer-id">
                    <input type="hidden" id="mb-ac-id">
                    
                    <!-- 基本情報 -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2">基本情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">測定日</label>
                            <input type="date" id="mb-measurement-date" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定者名</label>
                            <input type="text" id="mb-measurer-name" class="w-full px-4 py-2 border rounded-lg" placeholder="測定者の名前">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">メーカー名</label>
                            <input type="text" id="mb-manufacturer" class="w-full px-4 py-2 border rounded-lg bg-gray-50" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機型番</label>
                            <input type="text" id="mb-outdoor-model" class="w-full px-4 py-2 border rounded-lg bg-gray-50" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">フロンガス種類</label>
                            <input type="text" id="mb-refrigerant-type" class="w-full px-4 py-2 border rounded-lg bg-gray-50" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">フロンガス回収量（kg）</label>
                            <input type="number" step="0.01" id="mb-refrigerant-recovery" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">自然冷媒ガス種類</label>
                            <select id="mb-natural-refrigerant-type" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">選択してください</option>
                                <option value="Minus 60">Minus 60</option>
                                <option value="Minus 50">Minus 50</option>
                                <option value="Minus 40">Minus 40</option>
                                <option value="Minus 30">Minus 30</option>
                                <option value="Minus 10">Minus 10</option>
                                <option value="HC 32">HC 32</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">自然冷媒ガス封入量（kg）</label>
                            <input type="number" step="0.01" id="mb-natural-refrigerant-amount" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">封入率（%）</label>
                            <input type="number" step="0.1" id="mb-filling-rate" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室内機データ -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 text-green-700">室内機データ（交換前）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">吸込温度（℃）</label>
                            <input type="number" step="0.1" id="mb-indoor-intake-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">吐出温度（℃）</label>
                            <input type="number" step="0.1" id="mb-indoor-discharge-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">外気温（℃）</label>
                            <input type="number" step="0.1" id="mb-outdoor-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室外機データ（10回分・表形式） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 text-green-700">室外機データ（交換前・10回測定）</h3>
                    <div class="overflow-x-auto mb-6">
                        <table class="w-full text-sm border-collapse border">
                            <thead class="bg-green-100">
                                <tr>
                                    <th class="border px-4 py-2">回数</th>
                                    <th class="border px-4 py-2">周波数（Hz）</th>
                                    <th class="border px-4 py-2">電力（A）</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr><td class="border px-4 py-2 text-center font-medium">1回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-1" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-1" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">2回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-2" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-2" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">3回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-3" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-3" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">4回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-4" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-4" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">5回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-5" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-5" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">6回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-6" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-6" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">7回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-7" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-7" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">8回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-8" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-8" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">9回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-9" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-9" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">10回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="mb-outdoor-freq-10" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="mb-outdoor-amp-10" class="w-full px-2 py-1 border rounded"></td></tr>
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- その他温度・圧力データ -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">その他温度・圧力データ（交換前）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">吐出冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="mb-discharge-refrigerant-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">吸入冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="mb-intake-refrigerant-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">液管温度（℃）</label>
                            <input type="number" step="0.1" id="mb-liquid-pipe-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">ガス管温度（℃）</label>
                            <input type="number" step="0.1" id="mb-gas-pipe-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">高圧（MPa）</label>
                            <input type="number" step="0.01" id="mb-operation-pressure-high" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">低圧（MPa）</label>
                            <input type="number" step="0.01" id="mb-operation-pressure-low" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- システム情報 -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">システム情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">切替システム</label>
                            <input type="text" id="mb-switch-system" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">設備タイプ</label>
                            <input type="text" id="mb-equipment-type" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">※マルチエアコン交換時の補正圧力（高圧）（MPa）</label>
                            <input type="number" step="0.01" id="mb-correction-pressure-high" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">※マルチエアコン交換時の補正圧力（低圧）（MPa）</label>
                            <input type="number" step="0.01" id="mb-correction-pressure-low" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">備考</label>
                            <textarea id="mb-notes" rows="3" class="w-full px-4 py-2 border rounded-lg"></textarea>
                        </div>
                    </div>
                    
                    <!-- 平均値（自動計算） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 text-blue-700">測定平均値（自動計算）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 bg-blue-50 p-4 rounded">
                        <div>
                            <label class="block text-sm font-medium mb-2">平均周波数（Hz）</label>
                            <input type="number" step="0.1" id="mb-avg-freq" class="w-full px-4 py-2 border rounded-lg bg-gray-100" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">平均電力（A）</label>
                            <input type="number" step="0.01" id="mb-avg-amp" class="w-full px-4 py-2 border rounded-lg bg-gray-100" readonly>
                        </div>
                    </div>
                    
                    <!-- 保存ボタン -->
                    <div class="flex gap-4 mt-6">
                        <button onclick="saveMeasurementBefore()" class="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 flex-1">
                            <i class="fas fa-save mr-2"></i>交換前データ保存
                        </button>
                        <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-6 py-3 rounded-lg hover:bg-gray-600">
                            <i class="fas fa-times mr-2"></i>キャンセル
                        </button>
                    </div>
                </div>
            </div>

            <!-- 交換後測定フォーム -->
            <div id="measurement-form-after" class="hidden">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-3xl font-bold text-purple-700"><i class="fas fa-clipboard-check mr-2"></i>交換後測定データ登録</h2>
                    <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-arrow-left mr-2"></i>戻る
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6 mb-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 bg-purple-50 p-4 rounded">
                        <div><strong>顧客:</strong> <span id="ma-customer-name"></span></div>
                        <div><strong>機器:</strong> <span id="ma-ac-info"></span></div>
                    </div>
                </div>
                
                <div class="bg-white rounded-lg shadow p-6">
                    <input type="hidden" id="ma-customer-id">
                    <input type="hidden" id="ma-ac-id">
                    
                    <!-- 基本情報 -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2">基本情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">測定日</label>
                            <input type="date" id="ma-measurement-date" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">測定者名</label>
                            <input type="text" id="ma-measurer-name" class="w-full px-4 py-2 border rounded-lg" placeholder="測定者の名前">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">メーカー名</label>
                            <input type="text" id="ma-manufacturer" class="w-full px-4 py-2 border rounded-lg bg-gray-50" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">室外機型番</label>
                            <input type="text" id="ma-outdoor-model" class="w-full px-4 py-2 border rounded-lg bg-gray-50" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">フロンガス種類</label>
                            <input type="text" id="ma-refrigerant-type" class="w-full px-4 py-2 border rounded-lg bg-gray-50" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">フロンガス回収量（kg）</label>
                            <input type="number" step="0.01" id="ma-refrigerant-recovery" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">自然冷媒ガス種類</label>
                            <select id="ma-natural-refrigerant-type" class="w-full px-4 py-2 border rounded-lg">
                                <option value="">選択してください</option>
                                <option value="Minus 60">Minus 60</option>
                                <option value="Minus 50">Minus 50</option>
                                <option value="Minus 40">Minus 40</option>
                                <option value="Minus 30">Minus 30</option>
                                <option value="Minus 10">Minus 10</option>
                                <option value="HC 32">HC 32</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">自然冷媒ガス封入量（kg）</label>
                            <input type="number" step="0.01" id="ma-natural-refrigerant-amount" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">封入率（%）</label>
                            <input type="number" step="0.1" id="ma-filling-rate" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室内機データ -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 text-purple-700">室内機データ（交換後）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">吸込温度（℃）</label>
                            <input type="number" step="0.1" id="ma-indoor-intake-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">吐出温度（℃）</label>
                            <input type="number" step="0.1" id="ma-indoor-discharge-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">外気温（℃）</label>
                            <input type="number" step="0.1" id="ma-outdoor-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- 室外機データ（10回分・表形式） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 text-purple-700">室外機データ（交換後・10回測定）</h3>
                    <div class="overflow-x-auto mb-6">
                        <table class="w-full text-sm border-collapse border">
                            <thead class="bg-purple-100">
                                <tr>
                                    <th class="border px-4 py-2">回数</th>
                                    <th class="border px-4 py-2">周波数（Hz）</th>
                                    <th class="border px-4 py-2">電力（A）</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr><td class="border px-4 py-2 text-center font-medium">1回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-1" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-1" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">2回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-2" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-2" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">3回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-3" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-3" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">4回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-4" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-4" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">5回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-5" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-5" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">6回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-6" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-6" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">7回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-7" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-7" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">8回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-8" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-8" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">9回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-9" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-9" class="w-full px-2 py-1 border rounded"></td></tr>
                                <tr><td class="border px-4 py-2 text-center font-medium">10回目</td><td class="border px-2 py-1"><input type="number" step="0.1" id="ma-outdoor-freq-10" class="w-full px-2 py-1 border rounded"></td><td class="border px-2 py-1"><input type="number" step="0.01" id="ma-outdoor-amp-10" class="w-full px-2 py-1 border rounded"></td></tr>
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- その他温度・圧力データ -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">その他温度・圧力データ（交換後）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">吐出冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="ma-discharge-refrigerant-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">吸入冷媒温度（℃）</label>
                            <input type="number" step="0.1" id="ma-intake-refrigerant-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">液管温度（℃）</label>
                            <input type="number" step="0.1" id="ma-liquid-pipe-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">ガス管温度（℃）</label>
                            <input type="number" step="0.1" id="ma-gas-pipe-temp" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">高圧（MPa）</label>
                            <input type="number" step="0.01" id="ma-operation-pressure-high" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">低圧（MPa）</label>
                            <input type="number" step="0.01" id="ma-operation-pressure-low" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                    </div>
                    
                    <!-- システム情報 -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6">システム情報</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                            <label class="block text-sm font-medium mb-2">切替システム</label>
                            <input type="text" id="ma-switch-system" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">設備タイプ</label>
                            <input type="text" id="ma-equipment-type" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">※マルチエアコン交換時の補正圧力（高圧）（MPa）</label>
                            <input type="number" step="0.01" id="ma-correction-pressure-high" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">※マルチエアコン交換時の補正圧力（低圧）（MPa）</label>
                            <input type="number" step="0.01" id="ma-correction-pressure-low" class="w-full px-4 py-2 border rounded-lg">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-medium mb-2">備考</label>
                            <textarea id="ma-notes" rows="3" class="w-full px-4 py-2 border rounded-lg"></textarea>
                        </div>
                    </div>
                    
                    <!-- 平均値（自動計算） -->
                    <h3 class="text-xl font-bold mb-4 border-b pb-2 mt-6 text-blue-700">測定平均値（自動計算）</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 bg-blue-50 p-4 rounded">
                        <div>
                            <label class="block text-sm font-medium mb-2">平均周波数（Hz）</label>
                            <input type="number" step="0.1" id="ma-avg-freq" class="w-full px-4 py-2 border rounded-lg bg-gray-100" readonly>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-2">平均電力（A）</label>
                            <input type="number" step="0.01" id="ma-avg-amp" class="w-full px-4 py-2 border rounded-lg bg-gray-100" readonly>
                        </div>
                    </div>
                    
                    <!-- 保存ボタン -->
                    <div class="flex gap-4 mt-6">
                        <button onclick="saveMeasurementAfter()" class="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 flex-1">
                            <i class="fas fa-save mr-2"></i>交換後データ保存
                        </button>
                        <button onclick="backToCustomerDetail()" class="bg-gray-500 text-white px-6 py-3 rounded-lg hover:bg-gray-600">
                            <i class="fas fa-times mr-2"></i>キャンセル
                        </button>
                    </div>
                </div>
            </div>
            <!-- エアコン機器一覧 -->
            <div id="all-air-conditioners" class="hidden">
                <h2 class="text-3xl font-bold mb-6"><i class="fas fa-wind mr-2"></i>エアコン機器一覧</h2>
                
                <!-- 検索バーとフィルター -->
                <div class="mb-4 space-y-3">
                    <div class="relative">
                        <input type="text" id="ac-search" placeholder="メーカー、型番、設置場所で検索..." 
                               class="w-full px-4 py-2 pl-10 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                               oninput="filterAirConditioners()">
                        <i class="fas fa-search absolute left-3 top-3 text-gray-400"></i>
                    </div>
                    <div class="flex gap-3 flex-wrap">
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">組織:</label>
                            <select id="ac-organization-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterAirConditioners()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">メーカー:</label>
                            <select id="ac-manufacturer-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterAirConditioners()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">冷媒タイプ:</label>
                            <select id="ac-refrigerant-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterAirConditioners()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-2">
                            <label class="text-sm font-medium text-gray-700">設置場所:</label>
                            <select id="ac-location-filter" 
                                    class="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" 
                                    onchange="filterAirConditioners()">
                                <option value="">すべて</option>
                            </select>
                        </div>
                        <button onclick="clearAirConditionerFilters()" 
                                class="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300">
                            <i class="fas fa-times mr-1"></i>フィルタークリア
                        </button>
                    </div>
                </div>
                
                <div id="all-air-conditioners-list"></div>
            </div>

            <!-- 統計分析 -->
            <div id="statistics" class="hidden">
                <h2 class="text-3xl font-bold mb-6"><i class="fas fa-chart-bar mr-2"></i>統計分析</h2>
                
                <div class="bg-white rounded-lg shadow p-6 mb-6">
                    <h3 class="text-xl font-bold mb-4">メーカー別削減率ランキング</h3>
                    <div id="manufacturer-ranking"></div>
                </div>

                <div class="bg-white rounded-lg shadow p-6">
                    <h3 class="text-xl font-bold mb-4">削減率分布チャート</h3>
                    <canvas id="reduction-rate-chart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <!-- 帳票作成メニューモーダル -->
    <div id="report-menu-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 class="text-xl font-bold mb-4"><i class="fas fa-file-invoice mr-2"></i>帳票作成</h3>
            <div class="space-y-3">
                <button onclick="createReport('current_analysis')" class="w-full text-left px-4 py-3 border rounded-lg hover:bg-blue-50">
                    <i class="fas fa-chart-line mr-2 text-blue-600"></i>
                    <span class="font-medium">現状分析試算</span>
                </button>
                <button onclick="createReport('spec_calculation')" class="w-full text-left px-4 py-3 border rounded-lg hover:bg-green-50">
                    <i class="fas fa-calculator mr-2 text-green-600"></i>
                    <span class="font-medium">空調仕様試算</span>
                </button>
                <button onclick="createReport('proposal_draft')" class="w-full text-left px-4 py-3 border rounded-lg hover:bg-purple-50">
                    <i class="fas fa-lightbulb mr-2 text-purple-600"></i>
                    <span class="font-medium">提案原案</span>
                </button>
                <button onclick="createReport('estimate')" class="w-full text-left px-4 py-3 border rounded-lg hover:bg-orange-50">
                    <i class="fas fa-file-invoice-dollar mr-2 text-orange-600"></i>
                    <span class="font-medium">見積書（縦）</span>
                </button>
                <button onclick="createReport('customer_proposal')" class="w-full text-left px-4 py-3 border rounded-lg hover:bg-pink-50">
                    <i class="fas fa-handshake mr-2 text-pink-600"></i>
                    <span class="font-medium">お客様ご提案</span>
                </button>
            </div>
            <button onclick="closeReportMenu()" class="w-full mt-4 bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                キャンセル
            </button>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script src="/static/app.js?v=${Date.now()}"></script>
</body>
</html>
  `);
});

// 帳票表示ページ
app.get('/report/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const isPrint = c.req.query('print') === 'true';
    
    const report = await c.env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
    
    if (!report) {
      return c.html('<h1>帳票が見つかりません</h1>');
    }
    
    const reportData = JSON.parse(report.report_data);
    
    // 提案原案の場合、最新の見積書と空調仕様試算を動的に取得
    if (report.report_type === 'proposal_draft' && reportData.customer && reportData.customer.id) {
      const customerId = reportData.customer.id;
      
      // 最新の見積書を取得
      const latestEstimate = await c.env.DB.prepare(
        'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(customerId, 'estimate').first();
      
      if (latestEstimate) {
        const estimateData = JSON.parse(latestEstimate.report_data);
        
        // estimateオブジェクトがnullまたは未定義の場合、estimateDataから直接データを取得
        if (estimateData.estimate && estimateData.estimate.items) {
          reportData.estimate = estimateData.estimate;
          console.log('見積書データ（estimate.items）を取得しました');
        } else {
          // estimateがnullの場合、estimateDataをそのまま使用
          // renderEstimate関数と同じロジックでdefaultItemsを使用
          reportData.estimate = estimateData.estimate || {};
          console.log('見積書データを取得しました（estimate: null、デフォルト値使用）');
        }
      } else {
        console.log('見積書データが見つかりません');
      }
      
      // 最新の空調仕様試算を取得（見積書が取得できない場合は既存データを使用）
      const latestSpecCalc = await c.env.DB.prepare(
        'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(customerId, 'spec_calculation').first();
      
      if (latestSpecCalc) {
        const specCalcData = JSON.parse(latestSpecCalc.report_data);
        reportData.specCalculation = specCalcData.specCalculation;
        console.log('空調仕様試算データを取得しました（提案原案用）');
        
        // 削減シミュレーションを再計算（空調仕様試算と同じロジック）
        const spec = reportData.specCalculation;
        if (spec && spec.totals && reportData.customer) {
          const reduction = spec.reductionSimulation || {};
          const totals = spec.totals;
          const totalUsageValue = parseInt((totals.totalUsage || '0').replace(/,/g, '')) || 0;
          const reductionRate = 0.30; // 30%削減
          const reducedUsage = Math.round(totalUsageValue * reductionRate);
          const powerRate = parseFloat(reportData.customer.power_unit_price) || 30.00;
          
          // 現状分析試算からCO2係数と省エネ単価を取得
          let co2Factor = 0.00;
          let energySavingPrice = 0.00;
          
          const latestCurrentAnalysis = await c.env.DB.prepare(
            'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
          ).bind(customerId, 'current_analysis').first();
          
          if (latestCurrentAnalysis) {
            const currentAnalysisData = JSON.parse(latestCurrentAnalysis.report_data);
            if (currentAnalysisData.currentAnalysis) {
              co2Factor = currentAnalysisData.currentAnalysis.co2Factor || 0.00;
              energySavingPrice = currentAnalysisData.currentAnalysis.energySavingPrice || 0.00;
            }
          }
          
          // ①省電力機（インバータ）の削減量と削減金額を再計算
          const targetCapacity = parseFloat((reduction.targetCapacity || '0').replace(/[^0-9.]/g, '')) || 0;
          const firstYearMonths = parseFloat((reduction.firstYearMonths || '0').replace(/[^0-9.]/g, '')) || 0;
          const secondYearMonths = parseFloat((reduction.secondYearOnwardMonths || '12').replace(/[^0-9.]/g, '')) || 12;
          const reductionRatePercent = parseFloat((reduction.reductionRate || '30').replace(/[^0-9.]/g, '')) || 30;
          const unitPrice = parseFloat((reduction.unitPrice || reportData.customer.monthly_basic_charge || '1200').replace(/[^0-9.]/g, '')) || 1200;
          
          const firstYearReduction = Math.round(targetCapacity * firstYearMonths * (reductionRatePercent / 100));
          const secondYearReduction = Math.round(targetCapacity * secondYearMonths * (reductionRatePercent / 100));
          
          const firstYearAmount = Math.round(firstYearReduction * unitPrice);
          const secondYearAmount = Math.round(secondYearReduction * unitPrice);
          
          reduction.firstYearReduction = firstYearReduction.toLocaleString() + ' kw';
          reduction.secondYearOnwardReduction = secondYearReduction.toLocaleString() + ' kw';
          reduction.firstYearAmount = firstYearAmount.toLocaleString() + ' 円';
          reduction.secondYearOnwardAmount = secondYearAmount.toLocaleString() + ' 円';
          
          // ②使用電力量削減の金額を再計算
          const powerRateReduction = Math.round(reducedUsage * powerRate);
          reduction.reducedUsage = reducedUsage.toLocaleString() + ' kwh';
          reduction.powerReductionAmount1 = powerRateReduction.toLocaleString() + ' 円';
          reduction.powerReductionAmount2 = powerRateReduction.toLocaleString() + ' 円';
          
          // ③CO2削減金額を再計算
          const co2Reduction = Math.round(reducedUsage * co2Factor);
          reduction.co2ReductionAmount1 = co2Reduction.toLocaleString() + ' 円';
          reduction.co2ReductionAmount2 = co2Reduction.toLocaleString() + ' 円';
          
          // ④省エネ削減金額を再計算
          const energySavingReduction = Math.round(reducedUsage * energySavingPrice);
          reduction.energySavingReductionAmount1 = energySavingReduction.toLocaleString() + ' 円';
          reduction.energySavingReductionAmount2 = energySavingReduction.toLocaleString() + ' 円';
          
          // 合計を再計算
          const totalReduction1 = firstYearAmount + powerRateReduction + co2Reduction + energySavingReduction;
          const totalReduction2 = secondYearAmount + powerRateReduction + co2Reduction + energySavingReduction;
          
          reduction.totalReduction1 = totalReduction1.toLocaleString() + ' 円';
          reduction.totalReduction2 = totalReduction2.toLocaleString() + ' 円';
          
          reportData.specCalculation.reductionSimulation = reduction;
          console.log('削減シミュレーションを再計算しました（提案原案用）:', reduction);
        }
      } else if (!reportData.specCalculation) {
        // 空調仕様試算がない場合は、保存されているデータを使用
        console.log('空調仕様試算データが見つかりません。既存データを使用します。');
      }
    }
    
    // 空調仕様試算の場合、annualUsageをtotals.totalUsageから設定
    if (report.report_type === 'spec_calculation') {
      if (reportData.specCalculation && reportData.specCalculation.totals) {
        const totals = reportData.specCalculation.totals;
        // totals.totalUsageから数値を抽出（カンマを除去）
        const totalUsageValue = parseInt((totals.totalUsage || '0').replace(/,/g, '')) || 0;
        
        // annualUsageを更新（ヘッダー部分）
        reportData.specCalculation.annualUsage = totalUsageValue.toLocaleString() + ' kwh';
        
        // 削減シミュレーションの再計算
        const customerId = reportData.customer.id;
        const reduction = reportData.specCalculation.reductionSimulation || {};
        const reductionRate = 0.30; // 30%削減
        const reducedUsage = Math.round(totalUsageValue * reductionRate);
        const powerRate = parseFloat(reportData.customer.power_unit_price) || 30.00;
        
        // 現状分析試算からCO2係数と省エネ単価を取得（削減金額計算用）
        let co2Factor = 0.00;
        let energySavingPrice = 0.00;
        
        const latestCurrentAnalysis = await c.env.DB.prepare(
          'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
        ).bind(customerId, 'current_analysis').first();
        
        if (latestCurrentAnalysis) {
          const currentAnalysisData = JSON.parse(latestCurrentAnalysis.report_data);
          if (currentAnalysisData.currentAnalysis) {
            co2Factor = currentAnalysisData.currentAnalysis.co2Factor || 0.00;
            energySavingPrice = currentAnalysisData.currentAnalysis.energySavingPrice || 0.00;
          }
        }
        
        // ①省電力機（インバータ）の削減量と削減金額を再計算
        // 計算式: 削減量 = 対象電力 × 何か月 × 削減率
        const targetCapacity = parseFloat((reduction.targetCapacity || '0').replace(/[^0-9.]/g, '')) || 0;
        const firstYearMonths = parseFloat((reduction.firstYearMonths || '0').replace(/[^0-9.]/g, '')) || 0;
        const secondYearMonths = parseFloat((reduction.secondYearOnwardMonths || '12').replace(/[^0-9.]/g, '')) || 12;
        const reductionRatePercent = parseFloat((reduction.reductionRate || '30').replace(/[^0-9.]/g, '')) || 30;
        const unitPrice = parseFloat((reduction.unitPrice || reportData.customer.monthly_basic_charge || '1200').replace(/[^0-9.]/g, '')) || 1200;
        
        const firstYearReduction = Math.round(targetCapacity * firstYearMonths * (reductionRatePercent / 100));
        const secondYearReduction = Math.round(targetCapacity * secondYearMonths * (reductionRatePercent / 100));
        
        const firstYearAmount = Math.round(firstYearReduction * unitPrice);
        const secondYearAmount = Math.round(secondYearReduction * unitPrice);
        
        reduction.firstYearReduction = firstYearReduction.toLocaleString() + ' kw';
        reduction.secondYearOnwardReduction = secondYearReduction.toLocaleString() + ' kw';
        reduction.firstYearAmount = firstYearAmount.toLocaleString() + ' 円';
        reduction.secondYearOnwardAmount = secondYearAmount.toLocaleString() + ' 円';
        
        // ②使用電力量削減の金額を再計算
        const powerRateReduction = Math.round(reducedUsage * powerRate);
        reduction.reducedUsage = reducedUsage.toLocaleString() + ' kwh';
        reduction.powerReductionAmount1 = powerRateReduction.toLocaleString() + ' 円';
        reduction.powerReductionAmount2 = powerRateReduction.toLocaleString() + ' 円';
        
        // ③CO2削減金額を再計算
        const co2Reduction = Math.round(reducedUsage * co2Factor);
        reduction.co2ReductionAmount1 = co2Reduction.toLocaleString() + ' 円';
        reduction.co2ReductionAmount2 = co2Reduction.toLocaleString() + ' 円';
        
        // ④省エネ削減金額を再計算
        const energySavingReduction = Math.round(reducedUsage * energySavingPrice);
        reduction.energySavingReductionAmount1 = energySavingReduction.toLocaleString() + ' 円';
        reduction.energySavingReductionAmount2 = energySavingReduction.toLocaleString() + ' 円';
        
        // 合計を再計算
        const totalReduction1 = firstYearAmount + powerRateReduction + co2Reduction + energySavingReduction;
        const totalReduction2 = secondYearAmount + powerRateReduction + co2Reduction + energySavingReduction;
        
        reduction.totalReduction1 = totalReduction1.toLocaleString() + ' 円';
        reduction.totalReduction2 = totalReduction2.toLocaleString() + ' 円';
        
        reportData.specCalculation.reductionSimulation = reduction;
        
        console.log('空調使用電力量積算の合計から年間空調使用電力量を設定:', totalUsageValue);
      }
    }
    
    // 現状分析試算の場合、最新の空調仕様試算からtotalAcUsageを取得
    if (report.report_type === 'current_analysis') {
      const customerId = reportData.customer.id;
      
      // 最新の空調仕様試算を取得
      const latestSpecCalc = await c.env.DB.prepare(
        'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(customerId, 'spec_calculation').first();
      
      if (latestSpecCalc) {
        const specCalcData = JSON.parse(latestSpecCalc.report_data);
        if (specCalcData.specCalculation && specCalcData.specCalculation.totals) {
          // totals.totalUsageから数値を抽出
          const totalUsageValue = parseInt((specCalcData.specCalculation.totals.totalUsage || '0').replace(/,/g, '')) || 0;
          
          if (reportData.currentAnalysis && totalUsageValue > 0) {
            reportData.currentAnalysis.totalAcUsage = totalUsageValue;
            console.log('空調仕様試算から年間空調使用電力量を取得:', totalUsageValue);
          }
        }
      } else {
        console.log('空調仕様試算データが見つかりません');
      }
    }
    
    // 顧客提案の場合、最新の空調仕様試算、見積書、提案原案を動的に取得
    if (report.report_type === 'customer_proposal' && reportData.customer && reportData.customer.id) {
      const customerId = reportData.customer.id;
      
      // 最新の空調仕様試算を取得
      const latestSpecCalc = await c.env.DB.prepare(
        'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(customerId, 'spec_calculation').first();
      
      if (latestSpecCalc) {
        const specCalcData = JSON.parse(latestSpecCalc.report_data);
        reportData.specCalculation = specCalcData.specCalculation;
        console.log('空調仕様試算データを取得しました（お客様ご提案用）');
        
        // 削減シミュレーションを再計算（空調仕様試算と同じロジック）
        const spec = reportData.specCalculation;
        if (spec && spec.totals && reportData.customer) {
          const reduction = spec.reductionSimulation || {};
          const totals = spec.totals;
          const totalUsageValue = parseInt((totals.totalUsage || '0').replace(/,/g, '')) || 0;
          const reductionRate = 0.30; // 30%削減
          const reducedUsage = Math.round(totalUsageValue * reductionRate);
          const powerRate = parseFloat(reportData.customer.power_unit_price) || 30.00;
          
          // ①省電力機（インバータ）の削減量と削減金額を再計算
          const targetCapacity = parseFloat((reduction.targetCapacity || '0').replace(/[^0-9.]/g, '')) || 0;
          const firstYearMonths = parseFloat((reduction.firstYearMonths || '0').replace(/[^0-9.]/g, '')) || 0;
          const secondYearMonths = parseFloat((reduction.secondYearOnwardMonths || '12').replace(/[^0-9.]/g, '')) || 12;
          const reductionRatePercent = parseFloat((reduction.reductionRate || '30').replace(/[^0-9.]/g, '')) || 30;
          const unitPrice = parseFloat((reduction.unitPrice || reportData.customer.monthly_basic_charge || '1200').replace(/[^0-9.]/g, '')) || 1200;
          
          const firstYearReduction = Math.round(targetCapacity * firstYearMonths * (reductionRatePercent / 100));
          const secondYearReduction = Math.round(targetCapacity * secondYearMonths * (reductionRatePercent / 100));
          
          const firstYearAmount = Math.round(firstYearReduction * unitPrice);
          const secondYearAmount = Math.round(secondYearReduction * unitPrice);
          
          reduction.firstYearReduction = firstYearReduction.toLocaleString() + ' kw';
          reduction.secondYearOnwardReduction = secondYearReduction.toLocaleString() + ' kw';
          reduction.firstYearAmount = firstYearAmount.toLocaleString() + ' 円';
          reduction.secondYearOnwardAmount = secondYearAmount.toLocaleString() + ' 円';
          
          reportData.specCalculation.reductionSimulation = reduction;
          console.log('削減シミュレーションを再計算しました（お客様ご提案用）:', reduction);
        }
      }
      
      // 最新の見積書を取得
      const latestEstimate = await c.env.DB.prepare(
        'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(customerId, 'estimate').first();
      
      if (latestEstimate) {
        const estimateData = JSON.parse(latestEstimate.report_data);
        reportData.estimate = estimateData.estimate;
        console.log('見積書データを取得しました（お客様ご提案用）');
      }
      
      // 最新の提案原案を取得（導入金額を取得するため）
      const latestProposalDraft = await c.env.DB.prepare(
        'SELECT * FROM reports WHERE customer_id = ? AND report_type = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(customerId, 'proposal_draft').first();
      
      if (latestProposalDraft) {
        const proposalDraftData = JSON.parse(latestProposalDraft.report_data);
        reportData.proposalDraft = proposalDraftData.proposalDraft;
        console.log('提案原案データを取得しました（お客様ご提案用）');
      }
    }
    
    // 帳票タイプに応じてテンプレートを選択
    let content = '';
    switch (report.report_type) {
      case 'current_analysis':
        content = renderCurrentAnalysis(reportData);
        break;
      case 'spec_calculation':
        content = renderSpecCalculation(reportData);
        break;
      case 'proposal_draft':
        content = renderProposalDraft(reportData);
        break;
      case 'estimate':
        content = renderEstimate(reportData);
        break;
      case 'customer_proposal':
        content = renderCustomerProposal(reportData);
        break;
      default:
        content = '<p>不明な帳票タイプです</p>';
    }
    
    return c.html(`
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${report.report_name} - ${reportData.customer.name}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        @media print {
            body { margin: 0; }
            .no-print { display: none !important; }
            .page-break { page-break-after: always; }
        }
        @page { size: A4; margin: 20mm; }
    </style>
    ${isPrint ? '<script>window.onload = () => { window.print(); }</script>' : ''}
</head>
<body class="bg-white">
    <div class="no-print fixed top-4 right-4 space-x-2">
        <button onclick="window.location.href='/report/${id}/edit'" class="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
            <i class="fas fa-edit mr-2"></i>編集
        </button>
        <button onclick="window.print()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
            <i class="fas fa-print mr-2"></i>印刷
        </button>
        <button onclick="window.close()" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
            閉じる
        </button>
    </div>
    
    <div class="max-w-4xl mx-auto p-8">
        ${content}
    </div>
</body>
</html>
    `);
  } catch (error) {
    console.error('帳票表示エラー:', error);
    return c.html('<h1>エラーが発生しました</h1>');
  }
});

app.get('/report/:id/edit', async (c) => {
  try {
    const id = c.req.param('id');
    const report = await c.env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
    
    if (!report) {
      return c.html('<h1>帳票が見つかりません</h1>');
    }
    
    const reportData = JSON.parse(report.report_data);
    
    // 帳票タイプに応じてフォームHTMLを生成
    let formHTML = '';
    switch(report.report_type) {
      case 'current_analysis':
        formHTML = renderCurrentAnalysisEditForm(reportData);
        break;
      case 'spec_calculation':
        formHTML = renderSpecCalculationEditForm(reportData);
        break;
      case 'proposal_draft':
        formHTML = renderProposalDraftEditForm(reportData);
        break;
      case 'estimate':
        formHTML = renderEstimateEditForm(reportData);
        break;
      case 'customer_proposal':
        formHTML = renderCustomerProposalEditForm(reportData);
        break;
      default:
        formHTML = '<p>不明な帳票タイプです</p>';
    }
    
    return c.html(`
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${report.report_name}の編集</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
</head>
<body class="bg-gray-50">
    <div class="container mx-auto px-4 py-8">
        <div class="max-w-6xl mx-auto">
            <div class="flex justify-between items-center mb-6">
                <h1 class="text-3xl font-bold">
                    <i class="fas fa-edit mr-2"></i>${report.report_name}の編集
                </h1>
                <div class="space-x-2">
                    <button onclick="saveReport()" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                        <i class="fas fa-save mr-2"></i>保存
                    </button>
                    <button onclick="window.location.href='/report/${id}'" class="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600">
                        <i class="fas fa-times mr-2"></i>キャンセル
                    </button>
                </div>
            </div>
            
            <div id="edit-form" class="bg-white rounded-lg shadow p-6">
                ${formHTML}
            </div>
        </div>
    </div>
    
    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script>
        const reportId = ${id};
        const reportType = '${report.report_type}';
        const reportData = ${JSON.stringify(reportData)};
        
        // ページ読み込み後に初期化
        document.addEventListener('DOMContentLoaded', function() {
            if (reportType === 'current_analysis') {
                // 月別使用電力量の入力欄に変更イベントを追加
                for (let i = 0; i < 12; i++) {
                    const input = document.getElementById(\`usage_\${i}\`);
                    if (input) {
                        input.addEventListener('input', recalculateCurrentAnalysis);
                    }
                }
                
                // 補正空調割合の変更イベントを追加
                const acCorrectionRateInput = document.getElementById('acCorrectionRate');
                if (acCorrectionRateInput) {
                    acCorrectionRateInput.addEventListener('input', recalculateCurrentAnalysis);
                }
            }
        });
        
        // 機器追加機能（空調仕様試算用）
        window.addEquipment = function() {
            const list = document.getElementById('equipment-list');
            if (!list) return;
            
            const index = list.children.length;
            const html = \`
                <div class="border border-gray-300 rounded-lg p-4 bg-gray-50" data-index="\${index}">
                    <div class="flex justify-between items-center mb-4">
                        <h4 class="font-bold">機器 \${index + 1}</h4>
                        <button type="button" onclick="removeEquipment(\${index})" class="text-red-600 hover:text-red-800">
                            <i class="fas fa-trash"></i> 削除
                        </button>
                    </div>
                    <div class="grid grid-cols-4 gap-3">
                        <div><label class="block text-xs mb-1">空調場所</label><input type="text" class="eq-location w-full px-2 py-1 border rounded text-sm"></div>
                        <div><label class="block text-xs mb-1">メーカー</label><input type="text" class="eq-manufacturer w-full px-2 py-1 border rounded text-sm"></div>
                        <div><label class="block text-xs mb-1">室外機型番</label><input type="text" class="eq-model w-full px-2 py-1 border rounded text-sm"></div>
                        <div><label class="block text-xs mb-1">冷房定格電力 [kw]</label><input type="number" step="0.01" class="eq-cooling-capacity w-full px-2 py-1 border rounded text-sm" value="0"></div>
                        <div><label class="block text-xs mb-1">暖房定格電力 [kw]</label><input type="number" step="0.01" class="eq-heating-capacity w-full px-2 py-1 border rounded text-sm" value="0"></div>
                        <div><label class="block text-xs mb-1">台数</label><input type="number" class="eq-units w-full px-2 py-1 border rounded text-sm" value="1"></div>
                        <div><label class="block text-xs mb-1">圧縮機稼働率 [%]</label><input type="text" class="eq-operation-rate w-full px-2 py-1 border rounded text-sm" value="35%"></div>
                        <div><label class="block text-xs mb-1">冷媒種類</label><input type="text" class="eq-refrigerant w-full px-2 py-1 border rounded text-sm" value="R410A"></div>
                        <div><label class="block text-xs mb-1">冷媒封入量 [kg]</label><input type="number" step="0.1" class="eq-refrigerant-charge w-full px-2 py-1 border rounded text-sm" value="0"></div>
                        <div><label class="block text-xs mb-1">冷媒追加量 [kg]</label><input type="number" step="0.1" class="eq-additional-charge w-full px-2 py-1 border rounded text-sm" value="0"></div>
                        <div><label class="block text-xs mb-1">冷房 時間/日</label><input type="number" class="eq-cooling-hours w-full px-2 py-1 border rounded text-sm" value="16"></div>
                        <div><label class="block text-xs mb-1">冷房 日/月</label><input type="number" class="eq-cooling-days w-full px-2 py-1 border rounded text-sm" value="26"></div>
                        <div><label class="block text-xs mb-1">冷房 月/年</label><input type="number" class="eq-cooling-months w-full px-2 py-1 border rounded text-sm" value="5"></div>
                        <div><label class="block text-xs mb-1">冷房電力量 [kwh]</label><input type="text" class="eq-cooling-usage w-full px-2 py-1 border rounded text-sm bg-gray-100" readonly></div>
                        <div><label class="block text-xs mb-1">暖房 時間/日</label><input type="number" class="eq-heating-hours w-full px-2 py-1 border rounded text-sm" value="16"></div>
                        <div><label class="block text-xs mb-1">暖房 日/月</label><input type="number" class="eq-heating-days w-full px-2 py-1 border rounded text-sm" value="26"></div>
                        <div><label class="block text-xs mb-1">暖房 月/年</label><input type="number" class="eq-heating-months w-full px-2 py-1 border rounded text-sm" value="4"></div>
                        <div><label class="block text-xs mb-1">暖房電力量 [kwh]</label><input type="text" class="eq-heating-usage w-full px-2 py-1 border rounded text-sm bg-gray-100" readonly></div>
                        <div><label class="block text-xs mb-1">年間合計 [kwh]</label><input type="text" class="eq-total-usage w-full px-2 py-1 border rounded text-sm bg-gray-100 font-bold" readonly></div>
                    </div>
                </div>
            \`;
            list.insertAdjacentHTML('beforeend', html);
        };
        
        window.removeEquipment = function(index) {
            const list = document.getElementById('equipment-list');
            if (!list) return;
            
            const items = Array.from(list.children);
            if (items.length > 1) {
                items[index].remove();
                // Re-index
                Array.from(list.children).forEach((item, i) => {
                    item.dataset.index = i;
                    item.querySelector('h4').textContent = \`機器 \${i + 1}\`;
                });
            } else {
                alert('最低1つの機器が必要です');
            }
        };
        
        // 月ヘッダー更新機能（現状分析試算用）
        window.updateMonthHeaders = function() {
            const startMonth = document.getElementById('startMonth').value;
            if (!/^\\d{4}\\/\\d{1,2}$/.test(startMonth)) {
                alert('年月の形式が正しくありません。YYYY/MM の形式で入力してください（例: 2024/10）');
                return;
            }
            
            const [yearStr, monthStr] = startMonth.split('/');
            let year = parseInt(yearStr);
            let month = parseInt(monthStr);
            
            const newMonths = [];
            for (let i = 0; i < 12; i++) {
                newMonths.push(\`\${year}/\${month}\`);
                month++;
                if (month > 12) {
                    month = 1;
                    year++;
                }
            }
            
            // 既存の値を保持
            const existingValues = [];
            for (let i = 0; i < 12; i++) {
                const input = document.getElementById(\`usage_\${i}\`);
                existingValues.push(input ? input.value : '60000');
            }
            
            // ヘッダーを更新
            const headersRow = document.getElementById('month-headers');
            if (headersRow) {
                headersRow.innerHTML = newMonths.map(m => \`<th class="border border-gray-300 p-2 text-sm">\${m}</th>\`).join('');
            }
            
            // 入力欄を更新
            const inputsRow = document.getElementById('usage-inputs');
            if (inputsRow) {
                inputsRow.innerHTML = newMonths.map((m, i) => \`
                    <td class="border border-gray-300 p-2">
                        <input type="number" id="usage_\${i}" value="\${existingValues[i]}" class="w-full px-2 py-1 border rounded text-right">
                    </td>
                \`).join('');
            }
        };
        
        // 見積項目の金額計算（見積書用）
        window.calculateItemAmount = function(index) {
            const qtyInput = document.getElementById(\`itemQty_\${index}\`);
            const priceInput = document.getElementById(\`itemPrice_\${index}\`);
            const taxRateInput = document.getElementById(\`itemTaxRate_\${index}\`);
            const amountInput = document.getElementById(\`itemAmount_\${index}\`);
            
            if (!qtyInput || !priceInput || !taxRateInput || !amountInput) return;
            
            // 個数から数値を抽出（"319.48kg" → 319.48）
            const qtyStr = qtyInput.value || '1';
            const qtyMatch = qtyStr.match(/([0-9]+\\.?[0-9]*)/);
            const qty = qtyMatch ? parseFloat(qtyMatch[1]) : 1;
            
            const price = parseFloat(priceInput.value) || 0;
            const taxRate = parseFloat(taxRateInput.value) || 10;
            
            // 税抜金額 = 個数 × 単価
            const amountExclTax = qty * price;
            
            // 税込金額 = 税抜金額 × (1 + 税率/100)
            const amountInclTax = Math.round(amountExclTax * (1 + taxRate / 100));
            
            amountInput.value = amountInclTax;
            updateTotals();
        };
        
        window.updateTotals = function() {
            let totalInclTax = 0;
            let i = 0;
            
            while (document.getElementById(\`itemName_\${i}\`)) {
                const amountInput = document.getElementById(\`itemAmount_\${i}\`);
                if (amountInput) {
                    totalInclTax += parseFloat(amountInput.value) || 0;
                }
                i++;
            }
            
            const displaySubtotal = document.getElementById('displaySubtotal');
            const tableSubtotal = document.getElementById('tableSubtotal');
            
            if (displaySubtotal) {
                displaySubtotal.textContent = \`¥\${totalInclTax.toLocaleString()}\`;
            }
            if (tableSubtotal) {
                tableSubtotal.textContent = \`¥\${totalInclTax.toLocaleString()}\`;
            }
        };
        
        window.addEstimateItem = function() {
            const tbody = document.getElementById('estimate-items-tbody');
            if (!tbody) return;
            
            const totalRow = tbody.querySelector('.bg-yellow-100');
            const newIndex = tbody.children.length - 1;
            
            const newRow = document.createElement('tr');
            newRow.dataset.itemIndex = newIndex;
            newRow.innerHTML = \`
                <td class="border border-gray-800 p-2 text-center">\${newIndex + 1}</td>
                <td class="border border-gray-800 p-2">
                    <textarea id="itemName_\${newIndex}" rows="2" class="w-full px-2 py-1 border rounded"></textarea>
                </td>
                <td class="border border-gray-800 p-2">
                    <input type="text" id="itemQty_\${newIndex}" value="1" class="w-full px-2 py-1 border rounded text-center" onchange="calculateItemAmount(\${newIndex})">
                </td>
                <td class="border border-gray-800 p-2">
                    <input type="text" id="itemUnit_\${newIndex}" placeholder="kg" class="w-full px-2 py-1 border rounded text-center">
                </td>
                <td class="border border-gray-800 p-2">
                    <input type="number" id="itemPrice_\${newIndex}" value="0" min="0" class="w-full px-2 py-1 border rounded text-right" onchange="calculateItemAmount(\${newIndex})">
                </td>
                <td class="border border-gray-800 p-2">
                    <input type="number" id="itemTaxRate_\${newIndex}" value="10" min="0" max="100" class="w-full px-2 py-1 border rounded text-center" onchange="calculateItemAmount(\${newIndex})">
                </td>
                <td class="border border-gray-800 p-2">
                    <input type="number" id="itemAmount_\${newIndex}" value="0" class="w-full px-2 py-1 border rounded text-right font-bold" readonly>
                </td>
                <td class="border border-gray-800 p-2 text-center">
                    <button type="button" onclick="removeEstimateItem(\${newIndex})" class="text-red-600 hover:text-red-800" title="削除">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            \`;
            tbody.insertBefore(newRow, totalRow);
            renumberItems();
        };
        
        window.removeEstimateItem = function(index) {
            if (confirm('この項目を削除しますか？')) {
                const row = document.querySelector(\`tr[data-item-index="\${index}"]\`);
                if (row) {
                    row.remove();
                    renumberItems();
                    updateTotals();
                }
            }
        };
        
        function renumberItems() {
            const tbody = document.getElementById('estimate-items-tbody');
            if (!tbody) return;
            
            const rows = tbody.querySelectorAll('tr:not(.bg-yellow-100)');
            rows.forEach((row, index) => {
                row.dataset.itemIndex = index;
                const firstCell = row.querySelector('td:first-child');
                if (firstCell) firstCell.textContent = index + 1;
            });
        }
        
        // 帳票を保存
        async function saveReport() {
            try {
                let updatedData = {...reportData};
                
                switch(reportType) {
                    case 'current_analysis':
                        updatedData = saveCurrentAnalysisData();
                        break;
                    case 'spec_calculation':
                        updatedData = saveSpecCalculationData();
                        break;
                    case 'proposal_draft':
                        updatedData = saveProposalDraftData();
                        break;
                    case 'estimate':
                        updatedData = saveEstimateData();
                        break;
                    case 'customer_proposal':
                        updatedData = saveCustomerProposalData();
                        break;
                }
                
                await axios.put(\`/api/reports/\${reportId}\`, {
                    report_data: JSON.stringify(updatedData)
                });
                
                alert('帳票を保存しました');
                window.location.href = \`/report/\${reportId}\`;
            } catch (error) {
                console.error('保存エラー:', error);
                alert('保存に失敗しました: ' + error.message);
            }
        }
        
        // 現状分析データの再計算
        function recalculateCurrentAnalysis() {
            const monthlyUsage = [];
            for (let i = 0; i < 12; i++) {
                const input = document.getElementById(\`usage_\${i}\`);
                monthlyUsage.push(parseFloat(input ? input.value : 0) || 0);
            }
            
            const acCorrectionRate = parseFloat(document.getElementById('acCorrectionRate').value) || 30.0;
            const minUsage = Math.min(...monthlyUsage);
            const nonAcUsage = minUsage * (1 - acCorrectionRate / 100);
            const acMonthlyUsage = monthlyUsage.map(usage => usage - nonAcUsage);
            const totalUsage = monthlyUsage.reduce((sum, val) => sum + val, 0);
            const totalAcUsage = acMonthlyUsage.reduce((sum, val) => sum + val, 0);
            const totalNonAcUsage = nonAcUsage * 12;
            
            console.log('再計算結果:', {
                minUsage,
                nonAcUsage,
                totalUsage,
                totalAcUsage,
                totalNonAcUsage,
                acUsageRate: (totalAcUsage / totalUsage * 100).toFixed(1) + '%',
                nonAcUsageRate: (totalNonAcUsage / totalUsage * 100).toFixed(1) + '%'
            });
        }
        
        // 現状分析データを保存
        function saveCurrentAnalysisData() {
            const data = {...reportData};
            
            const startMonth = document.getElementById('startMonth').value;
            if (!/^(\\d{4})\\/(\\d{1,2})$/.test(startMonth)) {
                alert('年月の形式が正しくありません');
                return data;
            }
            
            const monthlyUsage = [];
            for (let i = 0; i < 12; i++) {
                const input = document.getElementById(\`usage_\${i}\`);
                monthlyUsage.push(parseFloat(input ? input.value : 0) || 0);
            }
            
            // 再計算
            const acCorrectionRate = parseFloat(document.getElementById('acCorrectionRate').value) || 30.0;
            const minUsage = Math.min(...monthlyUsage);
            const nonAcUsage = minUsage * (1 - acCorrectionRate / 100);
            const acMonthlyUsage = monthlyUsage.map(usage => usage - nonAcUsage);
            const totalUsage = monthlyUsage.reduce((sum, val) => sum + val, 0);
            const totalAcUsage = acMonthlyUsage.reduce((sum, val) => sum + val, 0);
            const totalNonAcUsage = nonAcUsage * 12;
            
            // 月ヘッダーを生成
            const [year, month] = startMonth.split('/').map(Number);
            const months = [];
            for (let i = 0; i < 12; i++) {
                const m = (month + i - 1) % 12 + 1;
                const y = year + Math.floor((month + i - 1) / 12);
                months.push(\`\${y}/\${m}\`);
            }
            
            data.currentAnalysis = {
                ...data.currentAnalysis,
                startMonth,
                months,
                powerUnitPrice: parseFloat(document.getElementById('powerUnitPrice').value) || 30.0,
                contractPower: parseFloat(document.getElementById('contractPower').value) || 0,
                monthlyBasicCharge: parseFloat(document.getElementById('monthlyBasicCharge').value) || 0,
                acCorrectionRate: acCorrectionRate,
                co2Factor: parseFloat(document.getElementById('co2EmissionFactor').value) || 0.000434,
                energySavingPrice: parseFloat(document.getElementById('energySavingPrice').value) || 0.00,
                rate2: {
                    unitPrice: parseFloat(document.getElementById('powerUnitPrice').value) || 30.0,
                    monthlyUsage
                },
                totalMonthlyUsage: monthlyUsage,
                totalUsage,
                minUsage,
                nonAcUsage,
                acMonthlyUsage,
                acMonthlyUsageFixed: months.map(() => nonAcUsage),
                totalAcUsage,
                totalNonAcUsage,
                acUsageRate: (totalAcUsage / totalUsage * 100).toFixed(1),
                nonAcUsageRate: (totalNonAcUsage / totalUsage * 100).toFixed(1)
            };
            
            return data;
        }
        
        // 空調仕様試算データを保存
        function saveSpecCalculationData() {
            const data = {...reportData};
            
            const list = document.getElementById('equipment-list');
            const equipments = [];
            
            Array.from(list.children).forEach((item, i) => {
                equipments.push({
                    location: item.querySelector('.eq-location').value,
                    manufacturer: item.querySelector('.eq-manufacturer').value,
                    model: item.querySelector('.eq-model').value,
                    coolingCapacity: parseFloat(item.querySelector('.eq-cooling-capacity').value) || 0,
                    heatingCapacity: parseFloat(item.querySelector('.eq-heating-capacity').value) || 0,
                    units: parseInt(item.querySelector('.eq-units').value) || 1,
                    operationRate: item.querySelector('.eq-operation-rate').value || '35%',
                    refrigerant: item.querySelector('.eq-refrigerant').value || 'R410A',
                    refrigerantCharge: parseFloat(item.querySelector('.eq-refrigerant-charge').value) || 0,
                    additionalCharge: parseFloat(item.querySelector('.eq-additional-charge').value) || 0,
                    coolingHours: parseInt(item.querySelector('.eq-cooling-hours').value) || 16,
                    coolingDays: parseInt(item.querySelector('.eq-cooling-days').value) || 26,
                    coolingMonths: parseInt(item.querySelector('.eq-cooling-months').value) || 5,
                    coolingUsage: item.querySelector('.eq-cooling-usage').value || '0',
                    heatingHours: parseInt(item.querySelector('.eq-heating-hours').value) || 16,
                    heatingDays: parseInt(item.querySelector('.eq-heating-days').value) || 26,
                    heatingMonths: parseInt(item.querySelector('.eq-heating-months').value) || 4,
                    heatingUsage: item.querySelector('.eq-heating-usage').value || '0',
                    totalUsage: item.querySelector('.eq-total-usage').value || '0'
                });
            });
            
            data.specCalculation = {
                ...data.specCalculation,
                annualUsage: document.getElementById('annualUsage').value,
                equipments
            };
            
            return data;
        }
        
        // 提案原案データを保存
        function saveProposalDraftData() {
            const data = {...reportData};
            
            data.proposalDraft = {
                ...data.proposalDraft,
                investmentCost: parseFloat(document.getElementById('proposalInvestmentCost').value) || 0,
                notes: document.getElementById('proposalNotes').value
            };
            
            return data;
        }
        
        // 見積書データを保存
        function saveEstimateData() {
            const data = {...reportData};
            
            const items = [];
            let i = 0;
            
            while (document.getElementById(\`itemName_\${i}\`)) {
                items.push({
                    name: document.getElementById(\`itemName_\${i}\`).value,
                    quantity: document.getElementById(\`itemQty_\${i}\`).value,
                    unit: document.getElementById(\`itemUnit_\${i}\`).value,
                    unitPrice: parseFloat(document.getElementById(\`itemPrice_\${i}\`).value) || 0,
                    taxRate: parseFloat(document.getElementById(\`itemTaxRate_\${i}\`).value) || 10,
                    amount: parseFloat(document.getElementById(\`itemAmount_\${i}\`).value) || 0
                });
                i++;
            }
            
            data.estimate = {
                items,
                contact: document.getElementById('estimateContact').value,
                subject: document.getElementById('estimateSubject').value,
                paymentMethod: document.getElementById('estimatePaymentMethod').value,
                installmentYears: document.getElementById('estimateInstallmentYears').value,
                validDays: parseInt(document.getElementById('estimateValidDays').value) || 15,
                deliveryDate: document.getElementById('estimateDeliveryDate').value,
                specialNotes: document.getElementById('estimateSpecialNotes').value,
                notes: document.getElementById('estimateNotes').value
            };
            
            return data;
        }
        
        // お客様ご提案データを保存
        function saveCustomerProposalData() {
            const data = {...reportData};
            
            data.customerProposal = {
                ...data.customerProposal,
                facilityName: document.getElementById('facilityName').value,
                address: document.getElementById('address').value,
                co2Factor: parseFloat(document.getElementById('co2Factor').value) || 0.000434,
                notes: document.getElementById('proposalNotes').value
            };
            
            return data;
        }
    </script>
</body>
</html>
    `);
  } catch (error) {
    console.error('帳票編集ページエラー:', error);
    return c.html('<h1>エラーが発生しました</h1>');
  }
});


// 帳票テンプレート関数
function renderCurrentAnalysis(data: any): string {
  const { customer, airConditioners, currentAnalysis } = data;
  
  if (!currentAnalysis) {
    return '<p>現状分析データがありません</p>';
  }
  
  const ca = currentAnalysis;
  
  return `
    <div class="space-y-6 text-sm">
      <div class="text-center border-b-2 border-gray-800 pb-3 mb-4">
        <h1 class="text-2xl font-bold mb-1">１．電気料金削減効果に基づく空調使用電力試算</h1>
        <p class="text-xs text-gray-600">過去1年間の電気料金を調べ、削減対象となる [ 空調使用電力量(年間) ] を試算します。</p>
        <p class="text-right font-bold mt-2">年間空調使用電力量 [ 全空調対象 ]: ${ca.totalAcUsage.toLocaleString()} kWh</p>
      </div>
      
      <div class="mb-4">
        <h3 class="font-bold mb-2 bg-gray-100 p-1">■ 契約情報</h3>
        <table class="w-full border-collapse border border-gray-400 text-xs">
          <tr>
            <td class="border border-gray-400 bg-gray-50 p-1 w-24">電力会社</td>
            <td class="border border-gray-400 p-1">${customer.power_company || ''}</td>
            <td class="border border-gray-400 bg-gray-50 p-1 w-24">契約電力</td>
            <td class="border border-gray-400 p-1">${ca.contractPower} kW</td>
          </tr>
          <tr>
            <td class="border border-gray-400 bg-gray-50 p-1">電力単価</td>
            <td class="border border-gray-400 p-1">¥${ca.powerUnitPrice.toFixed(2)}</td>
            <td class="border border-gray-400 bg-gray-50 p-1">月額基本料金</td>
            <td class="border border-gray-400 p-1">¥${ca.monthlyBasicCharge.toLocaleString()}</td>
          </tr>
        </table>
      </div>
      
      <div class="mb-4">
        <h3 class="font-bold mb-2 bg-gray-100 p-1">■ 月別使用電力量（単位：kWh）</h3>
        <table class="w-full border-collapse border border-gray-400 text-xs">
          <thead>
            <tr class="bg-gray-100">
              <th class="border border-gray-400 p-1">区分</th>
              <th class="border border-gray-400 p-1">単価</th>
              ${ca.months.map((month: string) => `<th class="border border-gray-400 p-1">${month}</th>`).join('')}
              <th class="border border-gray-400 p-1 bg-yellow-100">合計</th>
              <th class="border border-gray-400 p-1">使用割合</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="border border-gray-400 p-1">区分1</td>
              <td class="border border-gray-400 p-1 text-right">¥${ca.rate1.unitPrice.toFixed(2)}</td>
              ${ca.rate1.monthlyUsage.map((val: number) => `<td class="border border-gray-400 p-1 text-right">${val > 0 ? val.toLocaleString() : ''}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100">${ca.rate1.monthlyUsage.reduce((s: number, v: number) => s + v, 0).toLocaleString()}</td>
              <td class="border border-gray-400 p-1 text-right">0.0%</td>
            </tr>
            <tr>
              <td class="border border-gray-400 p-1">区分2</td>
              <td class="border border-gray-400 p-1 text-right">¥${ca.rate2.unitPrice.toFixed(2)}</td>
              ${ca.rate2.monthlyUsage.map((val: number) => `<td class="border border-gray-400 p-1 text-right">${val.toLocaleString()}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100">${ca.totalUsage.toLocaleString()}</td>
              <td class="border border-gray-400 p-1 text-right">100.0%</td>
            </tr>
            <tr class="font-bold">
              <td class="border border-gray-400 p-1" colspan="2">合計</td>
              ${ca.totalMonthlyUsage.map((val: number) => `<td class="border border-gray-400 p-1 text-right">${val.toLocaleString()}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100">${ca.totalUsage.toLocaleString()}</td>
              <td class="border border-gray-400 p-1 text-right">100.0%</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="mb-4">
        <p class="text-xs mb-1"><strong>電力平均単価:</strong> ¥${ca.powerUnitPrice.toFixed(2)} （各電力単価×使用割合の総和）</p>
        <p class="text-xs mb-1"><strong>最低使用電力量:</strong> ${ca.minUsage.toLocaleString()} kWh（過去1年間で最も少ない使用電力量）</p>
      </div>
      
      <div class="mb-4">
        <h3 class="font-bold mb-2 bg-gray-100 p-1">■ 空調使用電力量</h3>
        <p class="text-xs mb-2">各月の使用電力量から空調以外の使用電力量を差し引いて試算。空調以外の使用電力量=最低使用電力量×補正空調割合（最低使用電力量該当月においても空調を使用している割合）</p>
        <p class="text-xs mb-2"><strong>補正空調割合:</strong> ${ca.acCorrectionRate.toFixed(1)}%　<strong>空調以外の使用電力量:</strong> ${ca.nonAcUsage.toLocaleString()} kWh</p>
        
        <table class="w-full border-collapse border border-gray-400 text-xs">
          <thead>
            <tr class="bg-gray-100">
              <th class="border border-gray-400 p-1">区分</th>
              ${ca.months.map((month: string) => `<th class="border border-gray-400 p-1">${month}</th>`).join('')}
              <th class="border border-gray-400 p-1 bg-yellow-100">合計</th>
              <th class="border border-gray-400 p-1">使用割合</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="border border-gray-400 p-1 font-bold">空調</td>
              ${ca.acMonthlyUsage.map((val: number) => `<td class="border border-gray-400 p-1 text-right">${val.toLocaleString()}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100 font-bold">${ca.totalAcUsage.toLocaleString()}</td>
              <td class="border border-gray-400 p-1 text-right">${ca.acUsageRate}%</td>
            </tr>
            <tr>
              <td class="border border-gray-400 p-1">空調以外</td>
              ${ca.acMonthlyUsageFixed.map((val: number) => `<td class="border border-gray-400 p-1 text-right">${val.toLocaleString()}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100">${ca.totalNonAcUsage.toLocaleString()}</td>
              <td class="border border-gray-400 p-1 text-right">${ca.nonAcUsageRate}%</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="page-break"></div>
      
      <div class="mb-4">
        <h3 class="font-bold mb-2 bg-gray-100 p-1">■ CO2削減・省エネ効果</h3>
        <table class="w-full border-collapse border border-gray-400 text-xs">
          <thead>
            <tr class="bg-gray-100">
              <th class="border border-gray-400 p-1">項目</th>
              <th class="border border-gray-400 p-1">係数/単価</th>
              ${ca.months.map((month: string) => `<th class="border border-gray-400 p-1">${month}</th>`).join('')}
              <th class="border border-gray-400 p-1 bg-yellow-100">合計</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="border border-gray-400 p-1">CO2削減量</td>
              <td class="border border-gray-400 p-1 text-right">¥${ca.co2Factor.toFixed(2)}</td>
              ${ca.acMonthlyUsage.map((val: number) => `<td class="border border-gray-400 p-1 text-right">¥${(val * ca.co2Factor).toLocaleString()}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100">¥${(ca.totalAcUsage * ca.co2Factor).toLocaleString()}</td>
            </tr>
            <tr>
              <td class="border border-gray-400 p-1">省エネ削減</td>
              <td class="border border-gray-400 p-1 text-right">¥${ca.energySavingPrice.toFixed(2)}</td>
              ${ca.acMonthlyUsage.map((val: number) => `<td class="border border-gray-400 p-1 text-right">¥${(val * ca.energySavingPrice).toLocaleString()}</td>`).join('')}
              <td class="border border-gray-400 p-1 text-right bg-yellow-100">¥${(ca.totalAcUsage * ca.energySavingPrice).toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSpecCalculation(data: any): string {
  const { customer, specCalculation } = data;
  const spec = specCalculation || {};
  const equipments = spec.equipments || [];
  const totals = spec.totals || {};
  const reduction = spec.reductionSimulation || {};
  
  return `
    <div class="space-y-8 text-sm">
      <div class="text-center border-b-2 border-gray-300 pb-4 mb-6">
        <h1 class="text-2xl font-bold mb-2">本工事対象空調機の使用電力・削減シミュレーション</h1>
        <p class="text-gray-600">作成日: ${new Date().toLocaleDateString('ja-JP')}</p>
      </div>
      
      <div class="mb-4">
        <p class="text-gray-700">本工事対象空調機の仕様と稼働想定より、削減対象となる <strong>年間空調使用電力量（年間）</strong> 及び <strong>削減金額（年間）</strong> を算出します。</p>
        <p class="mt-2"><strong>年間空調使用電力量：${spec.annualUsage || '360,296 kwh'}</strong></p>
      </div>
      
      <div class="mb-8">
        <h2 class="text-lg font-bold mb-4 bg-blue-100 p-2">■ 空調使用電力量積算</h2>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse border border-gray-300 text-xs">
            <thead>
              <tr class="bg-gray-100">
                <th class="border border-gray-300 p-1">空調場所</th>
                <th class="border border-gray-300 p-1">メーカー</th>
                <th class="border border-gray-300 p-1">室外機型番</th>
                <th class="border border-gray-300 p-1">冷房<br>[kw]</th>
                <th class="border border-gray-300 p-1">暖房<br>[kw]</th>
                <th class="border border-gray-300 p-1">台数</th>
                <th class="border border-gray-300 p-1">稼働率<br>[%]</th>
                <th class="border border-gray-300 p-1">冷媒</th>
                <th class="border border-gray-300 p-1">封入量<br>[kg]</th>
                <th class="border border-gray-300 p-1">追加量<br>[kg]</th>
                <th class="border border-gray-300 p-1" colspan="3">冷房</th>
                <th class="border border-gray-300 p-1">冷房電力<br>[kwh]</th>
                <th class="border border-gray-300 p-1" colspan="3">暖房</th>
                <th class="border border-gray-300 p-1">暖房電力<br>[kwh]</th>
                <th class="border border-gray-300 p-1">年間合計<br>[kwh]</th>
              </tr>
              <tr class="bg-gray-50">
                <th class="border border-gray-300 p-1" colspan="10"></th>
                <th class="border border-gray-300 p-1">時/日</th>
                <th class="border border-gray-300 p-1">日/月</th>
                <th class="border border-gray-300 p-1">月/年</th>
                <th class="border border-gray-300 p-1"></th>
                <th class="border border-gray-300 p-1">時/日</th>
                <th class="border border-gray-300 p-1">日/月</th>
                <th class="border border-gray-300 p-1">月/年</th>
                <th class="border border-gray-300 p-1" colspan="2"></th>
              </tr>
            </thead>
            <tbody>
              ${equipments.map((eq: any, i: number) => `
                <tr>
                  <td class="border border-gray-300 p-1">${eq.location || ''}</td>
                  <td class="border border-gray-300 p-1">${eq.manufacturer || ''}</td>
                  <td class="border border-gray-300 p-1">${eq.model || ''}</td>
                  <td class="border border-gray-300 p-1 text-right">${eq.coolingCapacity || ''}</td>
                  <td class="border border-gray-300 p-1 text-right">${eq.heatingCapacity || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.units || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.operationRate || ''}</td>
                  <td class="border border-gray-300 p-1">${eq.refrigerant || ''}</td>
                  <td class="border border-gray-300 p-1 text-right">${eq.refrigerantCharge || ''}</td>
                  <td class="border border-gray-300 p-1 text-right">${eq.additionalCharge || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.coolingHours || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.coolingDays || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.coolingMonths || ''}</td>
                  <td class="border border-gray-300 p-1 text-right font-bold">${eq.coolingUsage || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.heatingHours || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.heatingDays || ''}</td>
                  <td class="border border-gray-300 p-1 text-center">${eq.heatingMonths || ''}</td>
                  <td class="border border-gray-300 p-1 text-right font-bold">${eq.heatingUsage || ''}</td>
                  <td class="border border-gray-300 p-1 text-right font-bold bg-yellow-50">${eq.totalUsage || ''}</td>
                </tr>
              `).join('')}
              <tr class="bg-blue-50 font-bold">
                <td class="border border-gray-300 p-1" colspan="3">合計</td>
                <td class="border border-gray-300 p-1 text-right">${totals.totalCapacityCooling || ''}</td>
                <td class="border border-gray-300 p-1 text-right">${totals.totalCapacityHeating || ''}</td>
                <td class="border border-gray-300 p-1 text-center">${totals.totalUnits || ''}</td>
                <td class="border border-gray-300 p-1"></td>
                <td class="border border-gray-300 p-1"></td>
                <td class="border border-gray-300 p-1 text-right">${totals.totalRefrigerantCharge || ''}</td>
                <td class="border border-gray-300 p-1 text-right">${totals.totalAdditionalCharge || ''}</td>
                <td class="border border-gray-300 p-1" colspan="3"></td>
                <td class="border border-gray-300 p-1 text-right">${totals.totalCoolingUsage || ''}</td>
                <td class="border border-gray-300 p-1" colspan="3"></td>
                <td class="border border-gray-300 p-1 text-right">${totals.totalHeatingUsage || ''}</td>
                <td class="border border-gray-300 p-1 text-right bg-yellow-100">${totals.totalUsage || ''}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-2 text-xs text-gray-600">空調暦年利用の使用電力量：${totals.totalUsage || ''}</p>
      </div>
      
      <div class="mb-8">
        <h2 class="text-lg font-bold mb-4 bg-green-100 p-2">■ 本工事対象空調・電力量削減シミュレーション</h2>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse border border-gray-300 text-xs">
            <thead>
              <tr class="bg-gray-100">
                <th class="border border-gray-300 p-2" rowspan="2">削減方法案</th>
                <th class="border border-gray-300 p-2" rowspan="2">削減可能量</th>
                <th class="border border-gray-300 p-2" rowspan="2">対象電力</th>
                <th class="border border-gray-300 p-2" colspan="2">年間削減量適用期間</th>
                <th class="border border-gray-300 p-2" colspan="2">削減量</th>
                <th class="border border-gray-300 p-2" rowspan="2">単価<br>[円]</th>
                <th class="border border-gray-300 p-2" colspan="2">削減金額（年間）</th>
              </tr>
              <tr class="bg-gray-100">
                <th class="border border-gray-300 p-2">1年目</th>
                <th class="border border-gray-300 p-2">2年目以降</th>
                <th class="border border-gray-300 p-2">1年目</th>
                <th class="border border-gray-300 p-2">2年目以降</th>
                <th class="border border-gray-300 p-2">1年目</th>
                <th class="border border-gray-300 p-2">2年目以降</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="border border-gray-300 p-2">${reduction.reductionMethod || '①省電力機（インバータ）'}</td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2 text-right">${reduction.targetCapacity || '281kw'}</td>
                <td class="border border-gray-300 p-2 text-center">${reduction.firstYearMonths || '0 ヶ月'}</td>
                <td class="border border-gray-300 p-2 text-center">${reduction.secondYearOnwardMonths || '12 ヶ月'}</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.firstYearReduction || '0 kw'}</td>
                <td class="border border-gray-300 p-2 text-right font-bold">${reduction.secondYearOnwardReduction || '1,012 kw'}</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.unitPrice || '1,200.00 円'}</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.firstYearAmount || '0 円'}</td>
                <td class="border border-gray-300 p-2 text-right font-bold bg-yellow-50">${reduction.secondYearOnwardAmount || '1,214,957 円'}</td>
              </tr>
              <tr>
                <td class="border border-gray-300 p-2">②使用電力量削減</td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2 text-right">${spec.annualUsage || '360,296kwh'}</td>
                <td class="border border-gray-300 p-2" colspan="2" rowspan="3">①</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.reductionRate || '30 %'}</td>
                <td class="border border-gray-300 p-2 text-right font-bold" rowspan="3">${reduction.reducedUsage || '108,089 kwh'}</td>
                <td class="border border-gray-300 p-2 text-right" rowspan="3">${reduction.powerUnitPrice || '30.00 円'}</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.powerReductionAmount1 || '3,242,663 円'}</td>
                <td class="border border-gray-300 p-2 text-right font-bold bg-yellow-50">${reduction.powerReductionAmount2 || '3,242,663 円'}</td>
              </tr>
              <tr>
                <td class="border border-gray-300 p-2">③CO2削減金額</td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2 text-right">${reduction.co2UnitPrice || '0.00 円'}</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.co2ReductionAmount1 || '0 円'}</td>
                <td class="border border-gray-300 p-2 text-right font-bold bg-yellow-50">${reduction.co2ReductionAmount2 || '0 円'}</td>
              </tr>
              <tr>
                <td class="border border-gray-300 p-2">④省エネ削減金額</td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2"></td>
                <td class="border border-gray-300 p-2 text-right">${reduction.energySavingUnitPrice || '0.00 円'}</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.energySavingReductionAmount1 || '0 円'}</td>
                <td class="border border-gray-300 p-2 text-right font-bold bg-yellow-50">${reduction.energySavingReductionAmount2 || '0 円'}</td>
              </tr>
              <tr class="bg-blue-50 font-bold">
                <td class="border border-gray-300 p-2" colspan="8">合計</td>
                <td class="border border-gray-300 p-2 text-right">${reduction.totalReduction1 || '3,242,663 円'}</td>
                <td class="border border-gray-300 p-2 text-right bg-yellow-100">${reduction.totalReduction2 || '4,457,620 円'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderProposalDraft(data: any): string {
  const { customer, airConditioners, proposalDraft, specCalculation, estimate } = data;
  const pd = proposalDraft || {};
  const spec = specCalculation || {};
  const reduction = spec.reductionSimulation || {};
  const est = estimate || {};
  
  // 金額・数値の抽出（文字列から数値に変換）
  const parseAmount = (str: string) => {
    if (!str) return 0;
    return parseInt(str.replace(/[^0-9.-]/g, '')) || 0;
  };
  
  const parseFloat2 = (str: string) => {
    if (!str) return 0;
    return parseFloat(str.replace(/[^0-9.-]/g, '')) || 0;
  };
  
  // 期待削減効果のデータ（空調仕様試算から取得）
  // ■契約電力
  // 1年目: ①省電力機（インバータ）の1年目の削減量（そのまま）
  const firstYearReductionKw = parseFloat2(reduction.firstYearReduction || '0');
  const contractPower1Year = firstYearReductionKw.toFixed(0) + ' kw';
  
  // 2年目以降: ①省電力機（インバータ）の2年目以降の削減量 ÷ 12
  const secondYearReductionKw = parseFloat2(reduction.secondYearOnwardReduction || '0');
  const contractPower2YearOnward = (secondYearReductionKw / 12).toFixed(0) + ' kw';
  
  // ■削減電力と使用電力
  // ②使用電力料金の削減電力と同じ
  const usageReduction = reduction.reducedUsage || '108,089 kwh';
  
  // ■削減CO2
  // 使用電力 × 0.617 kg-CO2/kWh
  const co2Factor = 0.617;
  const usageReductionKwh = parseAmount(usageReduction);
  const co2Reduction = Math.round(usageReductionKwh * co2Factor).toLocaleString();
  
  // ■削減金額
  // 空調仕様試算の合計金額と同じ
  const year1Total = parseAmount(reduction.totalReduction1 || '0');
  const year2Total = parseAmount(reduction.totalReduction2 || '0');
  
  // 導入金額を見積書から取得
  // 見積書の税込合計を計算（個数×単価×(1+税率)の合計）
  
  // デフォルトの見積項目（est.itemsがない場合に使用）
  const defaultEstimateItems = [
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
  
  const estimateItems = est.items || defaultEstimateItems;
  let estimateTotalInclTax = 0;
  
  estimateItems.forEach((item: any) => {
    const qty = parseFloat(String(item.quantity).match(/([0-9]+\.?[0-9]*)/)?.[1] || '1');
    const price = parseFloat(item.unitPrice) || 0;
    const taxRate = item.taxRate !== undefined ? parseFloat(item.taxRate) : 10;
    
    // 税抜金額 = 個数 × 単価
    const exclTax = qty * price;
    // 税額 = 税抜金額 × 税率 ÷ 100
    const tax = Math.round(exclTax * taxRate / 100);
    // 税込金額 = 税抜金額 + 税額
    const inclTax = exclTax + tax;
    
    estimateTotalInclTax += inclTax;
  });
  
  // その他セクションの金額も加算（税込）
  if (est.otherItemQty && est.otherItemPrice) {
    const otherQty = parseFloat(String(est.otherItemQty).match(/([0-9]+\.?[0-9]*)/)?.[1] || '0');
    const otherPrice = parseFloat(est.otherItemPrice) || 0;
    const otherTaxRate = est.otherItemTaxRate !== undefined ? parseFloat(est.otherItemTaxRate) : 10;
    
    const otherExclTax = otherQty * otherPrice;
    const otherTax = Math.round(otherExclTax * otherTaxRate / 100);
    const otherInclTax = otherExclTax + otherTax;
    
    estimateTotalInclTax += otherInclTax;
  }
  
  estimateTotalInclTax = Math.round(estimateTotalInclTax);
  
  // 導入金額: 見積書があればその金額（税込）、なければproposalDraftから、どちらもなければデフォルト
  const investmentCost = estimateTotalInclTax > 0 ? estimateTotalInclTax : (pd.investmentCost || 10487024);
  
  // 投資回収期間の計算: 導入金額 ÷ 2年目以降の削減金額
  const paybackPeriod = year2Total > 0 ? (investmentCost / year2Total).toFixed(2) : '0.00';
  
  // 5年間のシミュレーション
  const yearlyData = [
    {
      year: '1年目',
      reduction: year1Total.toLocaleString(),
      investment: investmentCost.toLocaleString(),
      benefit: (year1Total - investmentCost).toLocaleString(),
      cumulative: (year1Total - investmentCost).toLocaleString()
    },
    {
      year: '2年目',
      reduction: year2Total.toLocaleString(),
      investment: '0',
      benefit: year2Total.toLocaleString(),
      cumulative: (year1Total - investmentCost + year2Total).toLocaleString()
    },
    {
      year: '3年目',
      reduction: year2Total.toLocaleString(),
      investment: '0',
      benefit: year2Total.toLocaleString(),
      cumulative: (year1Total - investmentCost + year2Total * 2).toLocaleString()
    },
    {
      year: '4年目',
      reduction: year2Total.toLocaleString(),
      investment: '0',
      benefit: year2Total.toLocaleString(),
      cumulative: (year1Total - investmentCost + year2Total * 3).toLocaleString()
    },
    {
      year: '5年目',
      reduction: year2Total.toLocaleString(),
      investment: '0',
      benefit: year2Total.toLocaleString(),
      cumulative: (year1Total - investmentCost + year2Total * 4).toLocaleString()
    }
  ];
  
  return `
    <div class="space-y-6 text-sm">
      <div class="text-center border-b-4 border-blue-500 pb-4 mb-6">
        <h1 class="text-3xl font-bold mb-2 text-blue-700">ノンフロン 削減(節電)試算・導入提案書</h1>
      </div>
      
      <div class="mb-6">
        <h2 class="text-2xl font-bold mb-2">${customer.name || 'スーパー●●店'} 御中</h2>
        <p class="text-gray-600">（対象施設）${customer.facility_name || ''}</p>
      </div>
      
      <div class="mb-8">
        <h2 class="text-xl font-bold mb-4 bg-yellow-100 p-2 border-l-4 border-yellow-500">■期待削減効果</h2>
        <table class="w-full border-collapse border-2 border-gray-400">
          <thead>
            <tr class="bg-blue-100">
              <th class="border-2 border-gray-400 p-3 text-left font-bold">削減年</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">契約電力</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">削減電力</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">使用電力</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">削減CO2</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">削減金額</th>
            </tr>
          </thead>
          <tbody>
            <tr class="bg-white">
              <td class="border-2 border-gray-400 p-3 font-bold">１年目</td>
              <td class="border-2 border-gray-400 p-3 text-center">${contractPower1Year}</td>
              <td class="border-2 border-gray-400 p-3 text-center" colspan="2">${usageReduction}</td>
              <td class="border-2 border-gray-400 p-3 text-center">${co2Reduction} kg</td>
              <td class="border-2 border-gray-400 p-3 text-right font-bold text-lg text-red-600">${year1Total.toLocaleString()} 円</td>
            </tr>
            <tr class="bg-yellow-50">
              <td class="border-2 border-gray-400 p-3 font-bold">２年目以降</td>
              <td class="border-2 border-gray-400 p-3 text-center">${contractPower2YearOnward}</td>
              <td class="border-2 border-gray-400 p-3 text-center" colspan="2">${usageReduction}</td>
              <td class="border-2 border-gray-400 p-3 text-center">${co2Reduction} kg</td>
              <td class="border-2 border-gray-400 p-3 text-right font-bold text-lg text-red-600">${year2Total.toLocaleString()} 円</td>
            </tr>
          </tbody>
        </table>
        <div class="mt-2 text-xs text-gray-600 space-y-1">
          <p>※２年目以降は、最大需要電力（デマンド）の削減効果が100%見込め、削減額が増えます。</p>
          <p>※CO2排出量：使用電力1kw当たり${co2Factor} kg-CO2/kWhにて換算</p>
        </div>
      </div>
      
      <div class="mb-8">
        <h2 class="text-xl font-bold mb-4 bg-green-100 p-2 border-l-4 border-green-500">■導入プラン</h2>
        <div class="mb-3 p-3 bg-blue-50 border-2 border-blue-300 rounded">
          <p class="text-lg"><span class="font-bold">投資回収期間：</span><span class="text-2xl font-bold text-red-600">${paybackPeriod} 年</span></p>
        </div>
        
        <table class="w-full border-collapse border-2 border-gray-400">
          <thead>
            <tr class="bg-gray-100">
              <th class="border-2 border-gray-400 p-3 text-left font-bold">項目</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">1年目</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">2年目</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">3年目</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">4年目</th>
              <th class="border-2 border-gray-400 p-3 text-center font-bold">5年目</th>
            </tr>
          </thead>
          <tbody>
            <tr class="bg-white">
              <td class="border-2 border-gray-400 p-3 font-bold">削 減 金 額</td>
              ${yearlyData.map(y => `<td class="border-2 border-gray-400 p-3 text-right">${y.reduction}円</td>`).join('')}
            </tr>
            <tr class="bg-white">
              <td class="border-2 border-gray-400 p-3 font-bold">導 入 施 工 費<br><span class="text-xs font-normal">（一括お支払い）</span></td>
              ${yearlyData.map(y => `<td class="border-2 border-gray-400 p-3 text-right">${y.investment}円</td>`).join('')}
            </tr>
            <tr class="bg-blue-50">
              <td class="border-2 border-gray-400 p-3 font-bold">年間メリット</td>
              ${yearlyData.map((y, i) => {
                const val = parseFloat(y.benefit.replace(/,/g, ''));
                const isNegative = val < 0;
                return `<td class="border-2 border-gray-400 p-3 text-right font-bold ${isNegative ? 'text-red-600' : 'text-green-600'}">${isNegative ? '▲' : ''}${Math.abs(val).toLocaleString()}円</td>`;
              }).join('')}
            </tr>
            <tr class="bg-yellow-50">
              <td class="border-2 border-gray-400 p-3 font-bold">メリット累計</td>
              ${yearlyData.map((y, i) => {
                const val = parseFloat(y.cumulative.replace(/,/g, ''));
                const isNegative = val < 0;
                return `<td class="border-2 border-gray-400 p-3 text-right font-bold ${isNegative ? 'text-red-600' : 'text-green-600'}">${isNegative ? '▲' : ''}${Math.abs(val).toLocaleString()}円</td>`;
              }).join('')}
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="mb-8">
        <h2 class="text-xl font-bold mb-4 bg-orange-100 p-2 border-l-4 border-orange-500">■導入金額・投資回収</h2>
        ${estimateTotalInclTax > 0 ? `
        <div class="mb-3 p-2 bg-blue-50 border border-blue-300 rounded text-xs">
          <p class="text-blue-700">
            <i class="fas fa-info-circle mr-1"></i>
            導入金額は見積書（縦）の本体小計（税抜）と連動しています
          </p>
        </div>
        ` : ''}
        <div class="grid grid-cols-2 gap-6">
          <div class="p-4 bg-gray-50 border-2 border-gray-300 rounded">
            <p class="text-gray-600 mb-1">導入金額</p>
            <p class="text-3xl font-bold text-blue-700">${investmentCost.toLocaleString()} 円</p>
            ${estimateTotalInclTax > 0 ? '<p class="text-xs text-gray-500 mt-1">（見積書から自動取得）</p>' : ''}
          </div>
          <div class="p-4 bg-blue-50 border-2 border-blue-400 rounded">
            <p class="text-gray-600 mb-1">投資回収期間</p>
            <p class="text-3xl font-bold text-red-600">${paybackPeriod} 年</p>
            <p class="text-xs text-gray-500 mt-1">計算式：導入金額 ÷ 削減金額（2年目以降）</p>
          </div>
        </div>
      </div>
      
      ${pd.notes ? `
      <div class="mb-8">
        <h2 class="text-xl font-bold mb-4 bg-gray-100 p-2 border-l-4 border-gray-500">■備考</h2>
        <p class="whitespace-pre-wrap">${pd.notes}</p>
      </div>
      ` : ''}
      
      <div class="text-right text-xs text-gray-500 mt-8 pt-4 border-t">
        <p>© HC Japan Co.,Ltd. ${new Date().getFullYear()}-</p>
      </div>
    </div>
  `;
}

function renderEstimate(data: any): string {
  const { customer, airConditioners, estimate } = data;
  const est = estimate || {};
  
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
  
  const items = est.items || defaultItems;
  
  // 税抜合計、消費税合計、税込合計を計算
  let subtotalExclTax = 0;
  let totalTax = 0;
  let totalInclTax = 0;
  
  items.forEach((item: any) => {
    const qty = parseFloat(String(item.quantity).match(/([0-9]+\.?[0-9]*)/)?.[1] || '1');
    const price = parseFloat(item.unitPrice) || 0;
    const taxRate = item.taxRate !== undefined ? parseFloat(item.taxRate) : 10;
    
    // 税抜金額 = 個数 × 単価
    const exclTax = qty * price;
    // 税額 = 税抜金額 × 税率 ÷ 100
    const tax = Math.round(exclTax * taxRate / 100);
    // 税込金額 = 税抜金額 + 税額
    const inclTax = exclTax + tax;
    
    subtotalExclTax += exclTax;
    totalTax += tax;
    totalInclTax += inclTax;
  });
  
  subtotalExclTax = Math.round(subtotalExclTax);
  totalTax = Math.round(totalTax);
  totalInclTax = Math.round(totalInclTax);
  
  // 現在の日付
  const today = new Date();
  const issueDate = `${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`;
  
  // 有効期限
  const validDays = est.validDays || 15;
  const expireDate = new Date(today);
  expireDate.setDate(expireDate.getDate() + validDays);
  
  // 納期の表示
  let deliveryDisplay = est.deliveryDate || '';
  if (est.deliveryDate) {
    const deliveryDate = new Date(est.deliveryDate);
    deliveryDisplay = deliveryDate.toLocaleDateString('ja-JP');
  }
  
  return `
    <div class="space-y-6 text-sm">
      <div class="text-center border-b-4 border-gray-800 pb-4 mb-6">
        <h1 class="text-4xl font-bold mb-4" style="letter-spacing: 0.5em;">御　見　積　書</h1>
        <div class="text-right text-base">
          <p><span class="font-bold">発行日：</span>${issueDate}</p>
        </div>
      </div>
      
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
          <p class="mt-2"><span class="font-bold">担当：</span>${est.contact || ''}</p>
        </div>
      </div>
      
      <div class="text-center my-8 p-6 bg-gray-50 border-4 border-gray-800">
        <p class="text-lg mb-2">御見積金額</p>
        <p class="text-5xl font-bold text-red-600">¥${subtotalExclTax.toLocaleString()}</p>
        <p class="text-base mt-2">（消費税別途）</p>
      </div>
      
      <div class="grid grid-cols-3 gap-4 mb-6 text-sm">
        <div>
          <p class="font-bold mb-1">件名</p>
          <p>${est.subject || 'ノンフロン　ハイチルガス　施工費用'}</p>
        </div>
        <div>
          <p class="font-bold mb-1">支払方法</p>
          <p>${est.paymentMethod || '振込'}</p>
          <p>割賦販売（${est.installmentYears || '3'}年）</p>
        </div>
        <div>
          <p class="font-bold mb-1">有効期限</p>
          <p>本御見積書発行日より${validDays}日間</p>
        </div>
      </div>
      
      <div class="grid grid-cols-2 gap-4 mb-6 text-sm">
        <div>
          <p class="font-bold mb-1">消費税</p>
          <p>項目ごとに異なる税率を適用</p>
        </div>
        <div>
          <p class="font-bold mb-1">納期</p>
          <p>${deliveryDisplay}</p>
        </div>
      </div>
      
      <p class="font-bold mb-4">下記の通り、お見積り申し上げます。</p>
      
      <div class="mb-6">
        <table class="w-full border-collapse border-2 border-gray-800 text-xs">
          <thead>
            <tr class="bg-gray-200">
              <th class="border border-gray-800 p-2 w-12">No</th>
              <th class="border border-gray-800 p-2">機種名</th>
              <th class="border border-gray-800 p-2 w-20">個数</th>
              <th class="border border-gray-800 p-2 w-16">単位</th>
              <th class="border border-gray-800 p-2 w-24">単価</th>
              <th class="border border-gray-800 p-2 w-16">税率</th>
              <th class="border border-gray-800 p-2 w-32">金額<br/>(税込)</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((item: any, index: number) => {
              const qty = parseFloat(String(item.quantity).match(/([0-9]+\.?[0-9]*)/)?.[1] || '1');
              const price = parseFloat(item.unitPrice) || 0;
              const taxRate = item.taxRate !== undefined ? parseFloat(item.taxRate) : 10;
              const exclTax = qty * price;
              const tax = Math.round(exclTax * taxRate / 100);
              const inclTax = Math.round(exclTax + tax);
              
              return `
              <tr>
                <td class="border border-gray-800 p-2 text-center">${index + 1}</td>
                <td class="border border-gray-800 p-2">${item.name}</td>
                <td class="border border-gray-800 p-2 text-center">${item.quantity || ''}</td>
                <td class="border border-gray-800 p-2 text-center">${item.unit || ''}</td>
                <td class="border border-gray-800 p-2 text-right">${price > 0 ? '¥' + price.toLocaleString() : ''}</td>
                <td class="border border-gray-800 p-2 text-center">${taxRate}%</td>
                <td class="border border-gray-800 p-2 text-right font-bold">${inclTax > 0 ? '¥' + inclTax.toLocaleString() : ''}</td>
              </tr>
              `;
            }).join('')}
            <tr class="bg-yellow-100">
              <td colspan="6" class="border border-gray-800 p-2 text-right font-bold">合計（税込）</td>
              <td class="border border-gray-800 p-2 text-right font-bold text-base">¥${totalInclTax.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="mb-6">
        <p class="font-bold mb-2">&lt;その他&gt;</p>
        <table class="w-full border-collapse border-2 border-gray-800 text-xs">
          <thead>
            <tr class="bg-gray-200">
              <th class="border border-gray-800 p-2 w-12">No</th>
              <th class="border border-gray-800 p-2">機種名</th>
              <th class="border border-gray-800 p-2 w-20">個数</th>
              <th class="border border-gray-800 p-2 w-16">単位</th>
              <th class="border border-gray-800 p-2 w-24">単価</th>
              <th class="border border-gray-800 p-2 w-32">金額</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="border border-gray-800 p-2 text-center">1</td>
              <td class="border border-gray-800 p-2">${est.otherItemName || '追加配管封入量'}</td>
              <td class="border border-gray-800 p-2 text-center">${est.otherItemQty || ''}</td>
              <td class="border border-gray-800 p-2 text-center">${est.otherItemUnit || ''}</td>
              <td class="border border-gray-800 p-2 text-right">${est.otherItemPrice || ''}</td>
              <td class="border border-gray-800 p-2 text-right">${est.otherItemAmount || ''}</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="text-right">
        <table class="ml-auto border-collapse border-2 border-gray-800">
          <tbody>
            <tr class="bg-gray-100">
              <td class="border border-gray-800 p-3 pr-8 font-bold">本体小計（税抜）</td>
              <td class="border border-gray-800 p-3 text-right w-40 font-bold">¥${subtotalExclTax.toLocaleString()}</td>
            </tr>
            <tr>
              <td class="border border-gray-800 p-3 pr-8 font-bold">消費税</td>
              <td class="border border-gray-800 p-3 text-right font-bold">¥${totalTax.toLocaleString()}</td>
            </tr>
            <tr class="bg-yellow-100">
              <td class="border border-gray-800 p-3 pr-8 font-bold text-lg">合計（税込）</td>
              <td class="border border-gray-800 p-3 text-right font-bold text-xl">¥${totalInclTax.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      ${est.specialNotes ? `
      <div class="mt-8 p-4 bg-gray-50 border-2 border-gray-400">
        <p class="font-bold mb-2">【特記事項】</p>
        <p class="whitespace-pre-wrap text-xs">${est.specialNotes}</p>
      </div>
      ` : `
      <div class="mt-8 p-4 bg-gray-50 border-2 border-gray-400">
        <p class="font-bold mb-2">【特記事項】</p>
        <p class="whitespace-pre-wrap text-xs">上記金額は税込価格です。

見積有効期限: 発行日より${validDays}日間

支払条件: 工事完了後、請求書発行月末締め翌月末払い

納期: 受注後、ご相談

※見積内容に関するご質問は、担当者までお気軽にお問い合わせください。</p>
      </div>
      `}
      
      ${est.notes ? `
      <div class="mt-8 p-4 bg-blue-50 border-2 border-blue-400">
        <p class="font-bold mb-2">備考（内部メモ）</p>
        <p class="whitespace-pre-wrap text-sm">${est.notes}</p>
      </div>
      ` : ''}
    </div>
  `;
}

function renderCustomerProposal(data: any): string {
  const { customer, specCalculation, estimate, customerProposal, proposalDraft } = data;
  const spec = specCalculation || {};
  const reduction = spec.reductionSimulation || {};
  const totals = spec.totals || {};
  const cp = customerProposal || {};
  const pd = proposalDraft || {};
  
  // 空調仕様試算からデータを取得
  // A空調機台数 = 空調使用電力量積算の合計行の台数列
  const totalUnits = parseInt(totals.totalUnits) || 15;
  
  // B法定点検対象機（編集可能、デフォルトは約73%）
  const legalInspectionUnits = cp.legalInspectionUnits || Math.round(totalUnits * 0.73);
  
  // C年間空調使用電力量 = 空調仕様試算のannualUsage
  const annualUsage = parseInt((spec.annualUsage || '360296').replace(/[^0-9]/g, ''));
  
  // CO2排出係数（編集可能、デフォルト値）
  const co2Factor = cp.co2Factor || 0.00048;
  
  // D現在の年間CO2排出量 = C × CO2排出係数
  const annualCO2 = (annualUsage * co2Factor).toFixed(1);
  
  // E換算係数 = CO2排出係数と同じ
  const conversionFactor = co2Factor;
  
  // 電力契約情報
  const powerCompany = customer.power_company || '中国電力';
  const basicRate = parseFloat(customer.monthly_basic_charge) || 1200;
  const powerRate = parseFloat(customer.power_unit_price) || 30.00;
  
  // 削減効果データの取得
  // 基本電力量削減 = ①省電力機（インバータ）の2年目以降の削減量（kw）
  const basicPowerReductionStr = (reduction.secondYearOnwardReduction || '1012 kw').replace(/[^0-9.]/g, '');
  const basicPowerReduction = parseFloat(basicPowerReductionStr) || 1012;
  
  // 年間基本料金削減 = ①省電力機（インバータ）の2年目以降の削減金額
  const basicRateReductionStr = (reduction.secondYearOnwardAmount || '1214957 円').replace(/[^0-9]/g, '');
  const basicRateReduction = parseInt(basicRateReductionStr) || 1214957;
  
  // 年間電力量削減 = ②使用電力量削減の削減量（kwh）
  const annualPowerReductionStr = (reduction.reducedUsage || '108089 kwh').replace(/[^0-9]/g, '');
  const annualPowerReduction = parseInt(annualPowerReductionStr) || 108089;
  
  // 年間使用量削減 = ②+③+④の2年目以降の削減金額の合計
  const powerReductionAmount2Str = (reduction.powerReductionAmount2 || '0').replace(/[^0-9]/g, '');
  const powerReductionAmount2 = parseInt(powerReductionAmount2Str) || 0;
  
  const co2ReductionAmount2Str = (reduction.co2ReductionAmount2 || '0').replace(/[^0-9]/g, '');
  const co2ReductionAmount2 = parseInt(co2ReductionAmount2Str) || 0;
  
  const energySavingReductionAmount2Str = (reduction.energySavingReductionAmount2 || '0').replace(/[^0-9]/g, '');
  const energySavingReductionAmount2 = parseInt(energySavingReductionAmount2Str) || 0;
  
  const annualUsageReduction = powerReductionAmount2 + co2ReductionAmount2 + energySavingReductionAmount2;
  
  // 年間電気削減料金合計 = 年間基本料金削減 + 年間使用量削減
  const totalElectricReduction = basicRateReduction + annualUsageReduction;
  
  // 年間CO2の削減量 = 年間電力量削減 × CO2排出係数
  const co2Reduction = (annualPowerReduction * co2Factor).toFixed(1);
  
  // 年間フロン排出抑制法　点検・報告費用（削減される費用）
  const inspectionUnitsCount = totalUnits; // 台数 = A空調機台数
  const annualInspectionFeePerUnit = cp.annualInspectionFeePerUnit || 20000; // 年間点検費用（編集可能）
  const annualInspectionCost = inspectionUnitsCount * annualInspectionFeePerUnit;
  
  // 投資回収
  // 導入金額（見積書）= 提案原案の導入金額を使用
  // 提案原案では見積書の税込金額またはproposalDraft.investmentCostを使用
  let investmentCost = 10487024; // デフォルト値
  
  // 提案原案の投資金額を取得（提案原案が持っている導入金額）
  if (pd.investmentCost) {
    investmentCost = parseFloat(pd.investmentCost) || 10487024;
    console.log('提案原案から導入金額を取得:', investmentCost);
  } else if (estimate && estimate.items && estimate.items.length > 0) {
    // 提案原案がない場合は見積書から税込金額を計算
    let estimateTotalInclTax = 0;
    estimate.items.forEach((item: any) => {
      const qty = parseFloat(String(item.quantity).match(/([0-9]+\.?[0-9]*)/)?.[1] || '0');
      const price = parseFloat(item.unitPrice) || 0;
      const taxRate = item.taxRate !== undefined ? parseFloat(item.taxRate) : 10;
      
      const exclTax = qty * price;
      const tax = Math.round(exclTax * taxRate / 100);
      const inclTax = exclTax + tax;
      
      estimateTotalInclTax += inclTax;
    });
    
    if (estimate.otherItemQty && estimate.otherItemPrice) {
      const otherQty = parseFloat(String(estimate.otherItemQty).match(/([0-9]+\.?[0-9]*)/)?.[1] || '0');
      const otherPrice = parseFloat(estimate.otherItemPrice) || 0;
      const otherTaxRate = estimate.otherItemTaxRate !== undefined ? parseFloat(estimate.otherItemTaxRate) : 10;
      
      const otherExclTax = otherQty * otherPrice;
      const otherTax = Math.round(otherExclTax * otherTaxRate / 100);
      const otherInclTax = otherExclTax + otherTax;
      
      estimateTotalInclTax += otherInclTax;
    }
    
    estimateTotalInclTax = Math.round(estimateTotalInclTax);
    if (estimateTotalInclTax > 0) {
      investmentCost = estimateTotalInclTax;
      console.log('見積書から導入金額を計算:', investmentCost);
    }
  }
  
  // （年間電気削減料金合計 ＋ 年間点検費用）= 提案原案の年間基本料金削減 + 年間使用量削減 + 年間点検費用
  const totalAnnualSavings = totalElectricReduction + annualInspectionCost;
  
  // 投資回収期間 = 導入金額 ÷ 年間削減金額合計
  const paybackPeriod = totalAnnualSavings > 0 ? (investmentCost / totalAnnualSavings).toFixed(2) : '0.00';
  
  // 日付
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
  
  // ご提案有効期限（編集可能）
  const validUntilDate = cp.validUntilDate || '発行日より1か月間';
  
  return `
    <div class="space-y-6 text-sm">
      <div class="text-center border-b-4 border-gray-800 pb-4 mb-6">
        <h1 class="text-2xl font-bold mb-4">ハイチルガス（自然冷媒）を使用したノンフロン化のご提案</h1>
        <p class="text-right text-base mb-2">${dateStr}</p>
      </div>
      
      <div class="mb-6">
        <h2 class="text-3xl font-bold mb-3">${customer.name || 'スーパー●●店'} <span class="font-bold">御中</span></h2>
        <div class="text-center my-6 p-4 bg-gray-50 border-2 border-gray-300">
          <p class="text-lg font-bold mb-2">環境と省エネのために。脱フロン＆CO2削減のために。</p>
          <p class="text-xl font-bold">ノンフロン化をご検討下さりありがとうございます。</p>
          <p class="text-lg font-bold mt-2">今回のご提案は以下の通りです。</p>
        </div>
      </div>
      
      <div class="mb-6 text-sm">
        <p class="font-bold">株式会社HCジャパン 代表取締役 野元 一喜</p>
        <p>〒892-0822</p>
        <p>鹿児島県鹿児島市泉町4番６</p>
        <p>代表番号：099-225-3150</p>
        <div class="mt-3">
          <p><span class="font-bold">現場名：</span>${customer.facility_name || ''}</p>
          <p><span class="font-bold">ご提案有効期限：</span>${validUntilDate}</p>
        </div>
      </div>
      
      <div class="mb-8">
        <h2 class="text-xl font-bold mb-4 bg-blue-100 p-2">Ⅰ.ノンフロン化によるお客様の省エネと環境改善（CO２削減）</h2>
        
        <h3 class="text-lg font-bold mb-3 bg-gray-200 p-2">基礎事項</h3>
        <div class="grid grid-cols-2 gap-4 mb-4">
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">A空調機台数</p>
            <p class="text-xl font-bold">${totalUnits} <span class="text-base">台</span></p>
          </div>
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">F電力会社</p>
            <p class="text-base font-bold">${powerCompany}</p>
          </div>
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">B法定点検対象機</p>
            <p class="text-xl font-bold">${legalInspectionUnits} <span class="text-base">台</span></p>
          </div>
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">G契約種別</p>
            <p class="text-base font-bold">-</p>
          </div>
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">C現在の年間消費電力量</p>
            <p class="text-xl font-bold">${annualUsage.toLocaleString()} <span class="text-base">kwh</span></p>
          </div>
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">H電力量単価</p>
            <div class="text-sm">
              <p><span class="font-semibold">基本料金</span> ¥${basicRate.toLocaleString()}</p>
              <p><span class="font-semibold">使用料単価</span> ¥${powerRate.toFixed(2)}</p>
            </div>
          </div>
          <div class="border border-gray-300 p-3">
            <p class="text-xs text-gray-600 mb-1">D現在の年間CO2排出量</p>
            <p class="text-xl font-bold">${annualCO2} <span class="text-base">t</span></p>
          </div>
          <div class="border border-gray-300 p-3 col-span-1">
            <p class="text-xs text-gray-600 mb-1">E換算係数（電力量vs排出量）</p>
            <p class="text-sm font-bold">${conversionFactor} t-co2/kwh</p>
            <p class="text-xs text-gray-500">${powerCompany} 係数</p>
          </div>
        </div>
        
        <h3 class="text-lg font-bold mb-3 bg-gray-200 p-2">Ⅱ.置省エネ・環境改善事項</h3>
        <table class="w-full border-collapse border-2 border-gray-800 mb-4">
          <tbody>
            <tr>
              <td class="border border-gray-800 p-2 bg-yellow-50 font-bold">基本電力量削減</td>
              <td class="border border-gray-800 p-2 text-right font-bold">${basicPowerReduction.toLocaleString()} kw</td>
              <td class="border border-gray-800 p-2 bg-yellow-50 font-bold">年間基本料金削減</td>
              <td class="border border-gray-800 p-2 text-right font-bold">${basicRateReduction.toLocaleString()}</td>
              <td class="border border-gray-800 p-2">円</td>
            </tr>
            <tr>
              <td class="border border-gray-800 p-2 bg-yellow-50 font-bold">年間電力量削減</td>
              <td class="border border-gray-800 p-2 text-right font-bold">${annualPowerReduction.toLocaleString()} kwh</td>
              <td class="border border-gray-800 p-2 bg-yellow-50 font-bold">年間使用量削減</td>
              <td class="border border-gray-800 p-2 text-right font-bold">${annualUsageReduction.toLocaleString()}</td>
              <td class="border border-gray-800 p-2">円</td>
            </tr>
            <tr class="bg-blue-100">
              <td class="border border-gray-800 p-2 font-bold" colspan="3">年間電気削減料金合計</td>
              <td class="border border-gray-800 p-2 text-right font-bold text-lg">${totalElectricReduction.toLocaleString()}</td>
              <td class="border border-gray-800 p-2 font-bold">円</td>
            </tr>
            <tr>
              <td class="border border-gray-800 p-2 bg-green-50 font-bold" colspan="3">年間CO2の削減量</td>
              <td class="border border-gray-800 p-2 text-right font-bold">${co2Reduction}</td>
              <td class="border border-gray-800 p-2">ｔ</td>
            </tr>
            <tr>
              <td class="border border-gray-800 p-2 bg-gray-100" colspan="2">年間フロン排出抑制法　点検・報告費用</td>
              <td class="border border-gray-800 p-2 text-center">${inspectionUnitsCount} 台 × 年間点検費用 ¥${annualInspectionFeePerUnit.toLocaleString()}</td>
              <td class="border border-gray-800 p-2 text-right font-bold">${annualInspectionCost.toLocaleString()}</td>
              <td class="border border-gray-800 p-2">円</td>
            </tr>
          </tbody>
        </table>
        
        <div class="bg-yellow-100 border-2 border-yellow-600 p-4 mb-4">
          <h3 class="text-lg font-bold mb-2 text-center">投資回収</h3>
          <p class="text-center text-base mb-2">
            <span class="font-bold">¥${investmentCost.toLocaleString()}</span>
            <span class="mx-2">÷</span>
            <span class="font-bold">¥${totalAnnualSavings.toLocaleString()}</span>
            <span class="mx-2">=</span>
            <span class="font-bold text-red-600 text-2xl">${paybackPeriod}</span>
            <span class="font-bold text-red-600 text-2xl">年</span>
          </p>
          <p class="text-xs text-gray-600 text-center">導入金額（見積書） ÷ （年間電気削減料金合計 ＋ 年間点検費用）</p>
        </div>
        
        <div class="text-xs text-gray-600 mt-4">
          <p class="mb-2">※1　フロン漏洩点検費用、簡易点検1台1回５,000円×4回/年で算出しております</p>
          <h4 class="font-bold mb-1">備考</h4>
          <p class="whitespace-pre-wrap">${cp.notes || '本資料は効果を保証するものではございません。'}</p>
        </div>
      </div>
    </div>
  `;
}

// ============================================
// 管理画面API
// ============================================

// 管理者認証API（スーパー管理者のみ）
app.post('/api/admin/auth/login', async (c) => {
  try {
    const { username, password } = await c.req.json();
    
    // スーパー管理者ロールのユーザーのみ認証
    const user = await c.env.DB.prepare(`
      SELECT u.*, r.name as role_name
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      WHERE u.username = ? AND u.status = ? AND r.name = ?
    `).bind(username, 'active', 'super_admin').first();

    if (!user) {
      return c.json({ error: 'スーパー管理者権限がありません' }, 403);
    }

    if (user.password_hash !== password) {
      return c.json({ error: 'パスワードが正しくありません' }, 401);
    }

    return c.json({ 
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role_name: user.role_name
      }
    });
  } catch (error) {
    console.error('Error in admin auth:', error);
    return c.json({ error: '認証エラー' }, 500);
  }
});

// 管理者認証ミドルウェア
const requireAdmin = async (c: any, next: any) => {
  // 簡易的な認証チェック（本番環境では JWT トークンなどを使用）
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: '認証が必要です' }, 401);
  }
  
  // TODO: JWTトークン検証をここに追加
  // 現在は簡易実装
  await next();
};

// 組織一覧取得
app.get('/api/admin/organizations', async (c) => {
  try {
    const organizations = await c.env.DB.prepare(`
      SELECT o.*, 
        (SELECT name FROM organizations WHERE id = o.parent_id) as parent_name,
        (SELECT COUNT(*) FROM user_organizations uo WHERE uo.organization_id = o.id) as member_count
      FROM organizations o
      ORDER BY o.name
    `).all();
    
    return c.json({ organizations: organizations.results || [] });
  } catch (error) {
    console.error('Error fetching organizations:', error);
    return c.json({ error: '組織の取得に失敗しました' }, 500);
  }
});

// 組織作成
app.post('/api/admin/organizations', async (c) => {
  try {
    const { name, parent_id, description } = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO organizations (name, parent_id, description)
      VALUES (?, ?, ?)
    `).bind(name, parent_id || null, description || null).run();
    
    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('Error creating organization:', error);
    return c.json({ error: '組織の作成に失敗しました' }, 500);
  }
});

// 組織更新
app.put('/api/admin/organizations/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const { name, parent_id, description } = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE organizations 
      SET name = ?, parent_id = ?, description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(name, parent_id || null, description || null, id).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('Error updating organization:', error);
    return c.json({ error: '組織の更新に失敗しました' }, 500);
  }
});

// 組織削除
app.delete('/api/admin/organizations/:id', async (c) => {
  try {
    const id = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM organizations WHERE id = ?').bind(id).run();
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting organization:', error);
    return c.json({ error: '組織の削除に失敗しました' }, 500);
  }
});

// 組織のメンバー一覧取得
app.get('/api/admin/organizations/:id/members', async (c) => {
  try {
    const id = c.req.param('id');
    
    const members = await c.env.DB.prepare(`
      SELECT u.id, u.username, u.email, u.status, r.display_name as role_name
      FROM users u
      INNER JOIN user_organizations uo ON u.id = uo.user_id
      LEFT JOIN roles r ON u.role_id = r.id
      WHERE uo.organization_id = ?
      ORDER BY u.username
    `).bind(id).all();
    
    return c.json({ members: members.results || [] });
  } catch (error) {
    console.error('Error fetching organization members:', error);
    return c.json({ error: 'メンバーの取得に失敗しました' }, 500);
  }
});

// 組織にメンバーを追加
app.post('/api/admin/organizations/:id/members', async (c) => {
  try {
    const orgId = c.req.param('id');
    const { user_ids } = await c.req.json();
    
    // 既存の関連をチェックして重複を避ける
    for (const userId of user_ids) {
      await c.env.DB.prepare(`
        INSERT OR IGNORE INTO user_organizations (user_id, organization_id)
        VALUES (?, ?)
      `).bind(userId, orgId).run();
    }
    
    return c.json({ success: true });
  } catch (error) {
    console.error('Error adding members to organization:', error);
    return c.json({ error: 'メンバーの追加に失敗しました' }, 500);
  }
});

// 組織からメンバーを削除
app.delete('/api/admin/organizations/:orgId/members/:userId', async (c) => {
  try {
    const orgId = c.req.param('orgId');
    const userId = c.req.param('userId');
    
    await c.env.DB.prepare(`
      DELETE FROM user_organizations 
      WHERE user_id = ? AND organization_id = ?
    `).bind(userId, orgId).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('Error removing member from organization:', error);
    return c.json({ error: 'メンバーの削除に失敗しました' }, 500);
  }
});

// ロール一覧取得
app.get('/api/admin/roles', async (c) => {
  try {
    const roles = await c.env.DB.prepare(`
      SELECT r.*,
        (SELECT COUNT(*) FROM users WHERE role_id = r.id) as user_count
      FROM roles r
      ORDER BY r.id
    `).all();
    
    return c.json({ roles: roles.results || [] });
  } catch (error) {
    console.error('Error fetching roles:', error);
    return c.json({ error: 'ロールの取得に失敗しました' }, 500);
  }
});

// ロール作成
app.post('/api/admin/roles', async (c) => {
  try {
    const { name, display_name, description } = await c.req.json();
    
    const result = await c.env.DB.prepare(`
      INSERT INTO roles (name, display_name, description)
      VALUES (?, ?, ?)
    `).bind(name, display_name, description || null).run();
    
    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (error) {
    console.error('Error creating role:', error);
    return c.json({ error: 'ロールの作成に失敗しました' }, 500);
  }
});

// ロール更新
app.put('/api/admin/roles/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const { name, display_name, description } = await c.req.json();
    
    await c.env.DB.prepare(`
      UPDATE roles 
      SET name = ?, display_name = ?, description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(name, display_name, description || null, id).run();
    
    return c.json({ success: true });
  } catch (error) {
    console.error('Error updating role:', error);
    return c.json({ error: 'ロールの更新に失敗しました' }, 500);
  }
});

// ロール削除
app.delete('/api/admin/roles/:id', async (c) => {
  try {
    const id = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM roles WHERE id = ?').bind(id).run();
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting role:', error);
    return c.json({ error: 'ロールの削除に失敗しました' }, 500);
  }
});

// ロールの権限一覧取得
app.get('/api/admin/roles/:id/permissions', async (c) => {
  try {
    const roleId = c.req.param('id');
    
    const permissions = await c.env.DB.prepare(`
      SELECT p.*, 
        CASE WHEN rp.id IS NOT NULL THEN 1 ELSE 0 END as granted
      FROM permissions p
      LEFT JOIN role_permissions rp ON p.id = rp.permission_id AND rp.role_id = ?
      ORDER BY p.resource, p.action
    `).bind(roleId).all();
    
    return c.json({ permissions: permissions.results || [] });
  } catch (error) {
    console.error('Error fetching role permissions:', error);
    return c.json({ error: '権限の取得に失敗しました' }, 500);
  }
});

// ロールに権限を付与
app.post('/api/admin/roles/:id/permissions', async (c) => {
  try {
    const roleId = c.req.param('id');
    const { permission_ids } = await c.req.json();
    
    // 既存の権限をすべて削除
    await c.env.DB.prepare('DELETE FROM role_permissions WHERE role_id = ?').bind(roleId).run();
    
    // 新しい権限を追加
    for (const permissionId of permission_ids) {
      await c.env.DB.prepare(`
        INSERT INTO role_permissions (role_id, permission_id)
        VALUES (?, ?)
      `).bind(roleId, permissionId).run();
    }
    
    return c.json({ success: true });
  } catch (error) {
    console.error('Error updating role permissions:', error);
    return c.json({ error: '権限の更新に失敗しました' }, 500);
  }
});

// 権限一覧取得
app.get('/api/admin/permissions', async (c) => {
  try {
    const permissions = await c.env.DB.prepare(`
      SELECT * FROM permissions
      ORDER BY resource, action
    `).all();
    
    return c.json({ permissions: permissions.results || [] });
  } catch (error) {
    console.error('Error fetching permissions:', error);
    return c.json({ error: '権限の取得に失敗しました' }, 500);
  }
});

// ユーザー一覧取得（管理画面用）
app.get('/api/admin/users', async (c) => {
  try {
    const users = await c.env.DB.prepare(`
      SELECT u.id, u.username, u.email, u.role_id, u.company_name, u.status, 
        u.password_plain, u.created_at, u.last_login_at,
        r.display_name as role_name,
        GROUP_CONCAT(o.name, ', ') as organization_names
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      LEFT JOIN user_organizations uo ON u.id = uo.user_id
      LEFT JOIN organizations o ON uo.organization_id = o.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `).all();
    
    return c.json({ users: users.results || [] });
  } catch (error) {
    console.error('Error fetching users:', error);
    return c.json({ error: 'ユーザーの取得に失敗しました' }, 500);
  }
});

// ユーザー作成
app.post('/api/admin/users', async (c) => {
  try {
    const { username, password, email, role_id, company_name, organization_ids } = await c.req.json();
    
    // ユーザー作成（password_hashとpassword_plainの両方を保存）
    const result = await c.env.DB.prepare(`
      INSERT INTO users (username, password_hash, password_plain, email, role_id, company_name, status)
      VALUES (?, ?, ?, ?, ?, ?, 'active')
    `).bind(username, password, password, email || null, role_id, company_name || null).run();
    
    const userId = result.meta.last_row_id;
    
    // 組織に所属
    if (organization_ids && organization_ids.length > 0) {
      for (const orgId of organization_ids) {
        await c.env.DB.prepare(`
          INSERT INTO user_organizations (user_id, organization_id)
          VALUES (?, ?)
        `).bind(userId, orgId).run();
      }
    }
    
    return c.json({ success: true, id: userId });
  } catch (error) {
    console.error('Error creating user:', error);
    return c.json({ error: 'ユーザーの作成に失敗しました' }, 500);
  }
});

// ユーザー更新
app.put('/api/admin/users/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const { username, password, email, role_id, company_name, status, organization_ids } = await c.req.json();
    
    // パスワードが空でない場合のみ更新
    if (password && password.trim() !== '') {
      await c.env.DB.prepare(`
        UPDATE users 
        SET username = ?, password_hash = ?, password_plain = ?, email = ?, role_id = ?, 
            company_name = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).bind(username, password, password, email || null, role_id, company_name || null, status, id).run();
    } else {
      await c.env.DB.prepare(`
        UPDATE users 
        SET username = ?, email = ?, role_id = ?, 
            company_name = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).bind(username, email || null, role_id, company_name || null, status, id).run();
    }
    
    // 組織の更新
    if (organization_ids !== undefined) {
      // 既存の組織関連を削除
      await c.env.DB.prepare('DELETE FROM user_organizations WHERE user_id = ?').bind(id).run();
      
      // 新しい組織を追加
      if (organization_ids && organization_ids.length > 0) {
        for (const orgId of organization_ids) {
          await c.env.DB.prepare(`
            INSERT INTO user_organizations (user_id, organization_id)
            VALUES (?, ?)
          `).bind(id, orgId).run();
        }
      }
    }
    
    return c.json({ success: true });
  } catch (error) {
    console.error('Error updating user:', error);
    return c.json({ error: 'ユーザーの更新に失敗しました' }, 500);
  }
});

// ユーザー削除
app.delete('/api/admin/users/:id', async (c) => {
  try {
    const id = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
    return c.json({ success: true });
  } catch (error) {
    console.error('Error deleting user:', error);
    return c.json({ error: 'ユーザーの削除に失敗しました' }, 500);
  }
});

// ユーザーの組織一覧取得
app.get('/api/admin/users/:id/organizations', async (c) => {
  try {
    const userId = c.req.param('id');
    
    const organizations = await c.env.DB.prepare(`
      SELECT o.*
      FROM organizations o
      INNER JOIN user_organizations uo ON o.id = uo.organization_id
      WHERE uo.user_id = ?
      ORDER BY o.name
    `).bind(userId).all();
    
    return c.json({ organizations: organizations.results || [] });
  } catch (error) {
    console.error('Error fetching user organizations:', error);
    return c.json({ error: '組織の取得に失敗しました' }, 500);
  }
});

// 管理画面 (/admin) へのリダイレクト
app.get('/admin', (c) => {
  // admin.htmlの内容を直接返す
  return c.html(`<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>管理画面 - エアコンレトロフィットCRM</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
</head>
<body class="bg-gray-100">
    <!-- ログイン画面 -->
    <div id="login-screen" class="min-h-screen flex items-center justify-center">
        <div class="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
            <div class="text-center mb-8">
                <i class="fas fa-shield-alt text-6xl text-indigo-600 mb-4"></i>
                <h1 class="text-3xl font-bold text-gray-800 mb-2">管理者ログイン</h1>
                <p class="text-gray-600">スーパー管理者のみアクセス可能</p>
            </div>
            
            <form id="admin-login-form" class="space-y-4">
                <div>
                    <label class="block text-sm font-semibold mb-2 text-gray-700">ユーザー名</label>
                    <input type="text" id="admin-username" required 
                           class="w-full border rounded-lg px-4 py-3 focus:ring-2 focus:ring-indigo-500 focus:border-transparent">
                </div>
                
                <div>
                    <label class="block text-sm font-semibold mb-2 text-gray-700">パスワード</label>
                    <input type="password" id="admin-password" required 
                           class="w-full border rounded-lg px-4 py-3 focus:ring-2 focus:ring-indigo-500 focus:border-transparent">
                </div>
                
                <div id="login-error" class="hidden bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                </div>
                
                <button type="submit" 
                        class="w-full bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700 transition font-semibold">
                    <i class="fas fa-sign-in-alt mr-2"></i>ログイン
                </button>
            </form>
            
            <div class="mt-6 text-center">
                <a href="/" class="text-indigo-600 hover:text-indigo-800 text-sm">
                    <i class="fas fa-arrow-left mr-1"></i>メインシステムへ戻る
                </a>
            </div>
        </div>
    </div>

    <!-- 管理画面（ログイン後に表示） -->
    <div id="admin-screen" class="hidden">
    <!-- ヘッダー -->
    <header class="bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg">
        <div class="container mx-auto px-4 py-4">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <i class="fas fa-shield-alt text-3xl"></i>
                    <div>
                        <h1 class="text-2xl font-bold">管理画面</h1>
                        <p class="text-sm text-indigo-100" id="admin-username-display"></p>
                    </div>
                </div>
                <div class="flex items-center gap-4">
                    <a href="/" class="hover:text-indigo-200 transition">
                        <i class="fas fa-home mr-2"></i>メインシステムへ
                    </a>
                    <button onclick="logout()" class="bg-white text-indigo-600 px-4 py-2 rounded-lg hover:bg-indigo-50 transition">
                        <i class="fas fa-sign-out-alt mr-2"></i>ログアウト
                    </button>
                </div>
            </div>
        </div>
    </header>

    <!-- ナビゲーションタブ -->
    <nav class="bg-white shadow-md">
        <div class="container mx-auto px-4">
            <div class="flex space-x-1">
                <button onclick="showTab('users')" id="tab-users" class="tab-button px-6 py-3 font-semibold text-gray-600 hover:text-indigo-600 border-b-2 border-transparent hover:border-indigo-600 transition">
                    <i class="fas fa-users mr-2"></i>ユーザー管理
                </button>
                <button onclick="showTab('organizations')" id="tab-organizations" class="tab-button px-6 py-3 font-semibold text-gray-600 hover:text-indigo-600 border-b-2 border-transparent hover:border-indigo-600 transition">
                    <i class="fas fa-building mr-2"></i>組織管理
                </button>
                <button onclick="showTab('roles')" id="tab-roles" class="tab-button px-6 py-3 font-semibold text-gray-600 hover:text-indigo-600 border-b-2 border-transparent hover:border-indigo-600 transition">
                    <i class="fas fa-user-tag mr-2"></i>ロール・権限管理
                </button>
            </div>
        </div>
    </nav>

    <!-- メインコンテンツ -->
    <main class="container mx-auto px-4 py-8">
        
        <!-- ユーザー管理 -->
        <div id="content-users" class="tab-content hidden">
            <div class="bg-white rounded-lg shadow-md p-6">
                <div class="flex items-center justify-between mb-6">
                    <h2 class="text-2xl font-bold text-gray-800">
                        <i class="fas fa-users mr-2 text-indigo-600"></i>ユーザー管理
                    </h2>
                    <button onclick="showUserModal()" class="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition">
                        <i class="fas fa-plus mr-2"></i>新規ユーザー作成
                    </button>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ID</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ユーザー名</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">パスワード</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">メールアドレス</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ロール</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">所属組織</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ステータス</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">操作</th>
                            </tr>
                        </thead>
                        <tbody id="users-table-body" class="divide-y divide-gray-200">
                            <!-- ユーザーリストがここに表示されます -->
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- 組織管理 -->
        <div id="content-organizations" class="tab-content hidden">
            <div class="bg-white rounded-lg shadow-md p-6">
                <div class="flex items-center justify-between mb-6">
                    <h2 class="text-2xl font-bold text-gray-800">
                        <i class="fas fa-building mr-2 text-indigo-600"></i>組織管理
                    </h2>
                    <button onclick="showOrganizationModal()" class="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition">
                        <i class="fas fa-plus mr-2"></i>新規組織作成
                    </button>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ID</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">組織名</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">親組織</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">メンバー数</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">説明</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">操作</th>
                            </tr>
                        </thead>
                        <tbody id="organizations-table-body" class="divide-y divide-gray-200">
                            <!-- 組織リストがここに表示されます -->
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ロール・権限管理 -->
        <div id="content-roles" class="tab-content hidden">
            <div class="bg-white rounded-lg shadow-md p-6">
                <div class="flex items-center justify-between mb-6">
                    <h2 class="text-2xl font-bold text-gray-800">
                        <i class="fas fa-user-tag mr-2 text-indigo-600"></i>ロール・権限管理
                    </h2>
                    <button onclick="showRoleModal()" class="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition">
                        <i class="fas fa-plus mr-2"></i>新規ロール作成
                    </button>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ID</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ロール名</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">表示名</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">説明</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">ユーザー数</th>
                                <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">操作</th>
                            </tr>
                        </thead>
                        <tbody id="roles-table-body" class="divide-y divide-gray-200">
                            <!-- ロールリストがここに表示されます -->
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

    </main>

    <!-- ユーザー作成/編集モーダル -->
    <div id="user-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h3 class="text-xl font-bold mb-4" id="user-modal-title">新規ユーザー作成</h3>
            <form id="user-form" class="space-y-4">
                <input type="hidden" id="user-id">
                
                <div>
                    <label class="block text-sm font-semibold mb-1">ユーザー名 <span class="text-red-500">*</span></label>
                    <input type="text" id="user-username" required class="w-full border rounded px-3 py-2">
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">パスワード <span class="text-red-500" id="password-required">*</span></label>
                    <div class="flex gap-2">
                        <input type="text" id="user-password" class="flex-1 border rounded px-3 py-2">
                        <button type="button" onclick="generatePassword()" class="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 whitespace-nowrap">
                            <i class="fas fa-key mr-1"></i>自動生成
                        </button>
                    </div>
                    <p class="text-xs text-gray-500 mt-1" id="password-hint">編集時は空欄で変更なし</p>
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">メールアドレス</label>
                    <input type="email" id="user-email" class="w-full border rounded px-3 py-2">
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">ロール <span class="text-red-500">*</span></label>
                    <select id="user-role" required class="w-full border rounded px-3 py-2">
                        <option value="">選択してください</option>
                    </select>
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">会社名</label>
                    <input type="text" id="user-company" class="w-full border rounded px-3 py-2">
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">所属組織</label>
                    <div id="user-organizations" class="border rounded p-3 max-h-40 overflow-y-auto space-y-2">
                        <!-- 組織チェックボックスがここに表示されます -->
                    </div>
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">ステータス</label>
                    <select id="user-status" class="w-full border rounded px-3 py-2">
                        <option value="active">有効</option>
                        <option value="inactive">無効</option>
                    </select>
                </div>

                <div class="flex gap-2 justify-end">
                    <button type="button" onclick="closeUserModal()" class="px-4 py-2 border rounded hover:bg-gray-100">
                        キャンセル
                    </button>
                    <button type="submit" class="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">
                        保存
                    </button>
                </div>
            </form>
        </div>
    </div>

    <!-- 組織作成/編集モーダル -->
    <div id="organization-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg p-6 max-w-lg w-full">
            <h3 class="text-xl font-bold mb-4" id="organization-modal-title">新規組織作成</h3>
            <form id="organization-form" class="space-y-4">
                <input type="hidden" id="organization-id">
                
                <div>
                    <label class="block text-sm font-semibold mb-1">組織名 <span class="text-red-500">*</span></label>
                    <input type="text" id="organization-name" required class="w-full border rounded px-3 py-2">
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">親組織</label>
                    <select id="organization-parent" class="w-full border rounded px-3 py-2">
                        <option value="">なし（最上位組織）</option>
                    </select>
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">説明</label>
                    <textarea id="organization-description" rows="3" class="w-full border rounded px-3 py-2"></textarea>
                </div>

                <div class="flex gap-2 justify-end">
                    <button type="button" onclick="closeOrganizationModal()" class="px-4 py-2 border rounded hover:bg-gray-100">
                        キャンセル
                    </button>
                    <button type="submit" class="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">
                        保存
                    </button>
                </div>
            </form>
        </div>
    </div>

    <!-- 組織メンバー管理モーダル -->
    <div id="org-members-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <h3 class="text-xl font-bold mb-4" id="org-members-title">組織メンバー管理</h3>
            <input type="hidden" id="org-members-org-id">
            
            <div class="grid grid-cols-2 gap-4 mb-4">
                <!-- すべてのユーザー -->
                <div>
                    <h4 class="font-semibold mb-2">すべてのユーザー</h4>
                    <input type="text" id="all-users-search" placeholder="検索..." class="w-full border rounded px-3 py-2 mb-2">
                    <div id="all-users-list" class="border rounded p-2 h-96 overflow-y-auto space-y-1">
                        <!-- ユーザーリストがここに表示されます -->
                    </div>
                    <button type="button" onclick="addSelectedUsers()" class="mt-2 w-full bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
                        <i class="fas fa-arrow-right mr-2"></i>追加
                    </button>
                </div>

                <!-- 組織のメンバー -->
                <div>
                    <h4 class="font-semibold mb-2">組織のメンバー</h4>
                    <input type="text" id="org-members-search" placeholder="検索..." class="w-full border rounded px-3 py-2 mb-2">
                    <div id="org-members-list" class="border rounded p-2 h-96 overflow-y-auto space-y-1">
                        <!-- メンバーリストがここに表示されます -->
                    </div>
                    <button type="button" onclick="removeSelectedMembers()" class="mt-2 w-full bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">
                        <i class="fas fa-arrow-left mr-2"></i>削除
                    </button>
                </div>
            </div>

            <div class="flex gap-2 justify-end">
                <button type="button" onclick="closeOrgMembersModal()" class="px-4 py-2 border rounded hover:bg-gray-100">
                    閉じる
                </button>
            </div>
        </div>
    </div>

    <!-- ロール作成/編集モーダル -->
    <div id="role-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg p-6 max-w-lg w-full">
            <h3 class="text-xl font-bold mb-4" id="role-modal-title">新規ロール作成</h3>
            <form id="role-form" class="space-y-4">
                <input type="hidden" id="role-id">
                
                <div>
                    <label class="block text-sm font-semibold mb-1">ロール名（英数字） <span class="text-red-500">*</span></label>
                    <input type="text" id="role-name" required pattern="[a-z_]+" class="w-full border rounded px-3 py-2">
                    <p class="text-xs text-gray-500">例: sales_manager</p>
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">表示名 <span class="text-red-500">*</span></label>
                    <input type="text" id="role-display-name" required class="w-full border rounded px-3 py-2">
                    <p class="text-xs text-gray-500">例: 営業マネージャー</p>
                </div>

                <div>
                    <label class="block text-sm font-semibold mb-1">説明</label>
                    <textarea id="role-description" rows="3" class="w-full border rounded px-3 py-2"></textarea>
                </div>

                <div class="flex gap-2 justify-end">
                    <button type="button" onclick="closeRoleModal()" class="px-4 py-2 border rounded hover:bg-gray-100">
                        キャンセル
                    </button>
                    <button type="submit" class="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">
                        保存
                    </button>
                </div>
            </form>
        </div>
    </div>

    <!-- ロール権限管理モーダル -->
    <div id="role-permissions-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <h3 class="text-xl font-bold mb-4" id="role-permissions-title">ロール権限管理</h3>
            <input type="hidden" id="role-permissions-role-id">
            
            <div id="permissions-list" class="space-y-4">
                <!-- 権限リストがここに表示されます -->
            </div>

            <div class="flex gap-2 justify-end mt-6">
                <button type="button" onclick="closeRolePermissionsModal()" class="px-4 py-2 border rounded hover:bg-gray-100">
                    キャンセル
                </button>
                <button type="button" onclick="saveRolePermissions()" class="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">
                    保存
                </button>
            </div>
        </div>
    </div>

    </div><!-- admin-screen の終了 -->

    <script src="/static/admin.js"></script>
</body>
</html>`);
});

// ============================================
// 組織一覧API（一般ユーザー用）
// ============================================
app.get('/api/organizations', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT id, name FROM organizations ORDER BY name ASC'
    ).all();
    
    return c.json({ organizations: results || [] });
  } catch (error) {
    console.error('Error fetching organizations:', error);
    return c.json({ error: '組織の取得に失敗しました' }, 500);
  }
});

export default app;
