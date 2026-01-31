// 新しい帳票編集ページ（簡潔版）
import { renderCurrentAnalysisEditForm, renderSpecCalculationEditForm, renderProposalDraftEditForm, renderEstimateEditForm, renderCustomerProposalEditForm } from './report-edit-helpers';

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
            
            data.currentAnalysis = {
                ...data.currentAnalysis,
                startMonth,
                powerUnitPrice: parseFloat(document.getElementById('powerUnitPrice').value) || 30.0,
                contractPower: parseFloat(document.getElementById('contractPower').value) || 0,
                monthlyBasicCharge: parseFloat(document.getElementById('monthlyBasicCharge').value) || 0,
                acCorrectionRate: parseFloat(document.getElementById('acCorrectionRate').value) || 30.0,
                co2EmissionFactor: parseFloat(document.getElementById('co2EmissionFactor').value) || 0.000434,
                energySavingPrice: parseFloat(document.getElementById('energySavingPrice').value) || 0.00,
                rate2: {
                    ...data.currentAnalysis?.rate2,
                    monthlyUsage
                }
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
