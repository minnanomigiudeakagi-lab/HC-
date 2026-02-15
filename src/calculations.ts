import { AirConditioner } from './types';

// 消費電力計算（年間kWh）
// 冷房kWh = 冷房kW × 台数 × 稼働率% × 冷房時間/日 × 冷房日数/月 × 冷房月数/年
// 暖房kWh = 暖房kW × 台数 × 稼働率% × 暖房時間/日 × 暖房日数/月 × 暖房月数/年
// 年間合計kWh = 冷房kWh + 暖房kWh
export function calculateAnnualPowerConsumption(ac: AirConditioner): number {
  // 稼働率を0-1の範囲に正規化（100以上なら100で割る）
  const operationRate = ac.compressor_rate > 1 ? ac.compressor_rate / 100 : ac.compressor_rate;
  
  const coolingConsumption = 
    (ac.cooling_power || 0) * 
    (ac.unit_count || 1) * 
    operationRate * 
    (ac.cooling_hours_per_day || 16) * 
    (ac.cooling_days_per_month || 26) * 
    (ac.cooling_months_per_year || 5);
  
  const heatingConsumption = 
    (ac.heating_power || 0) * 
    (ac.unit_count || 1) * 
    operationRate * 
    (ac.heating_hours_per_day || 16) * 
    (ac.heating_days_per_month || 26) * 
    (ac.heating_months_per_year || 5);
  
  return coolingConsumption + heatingConsumption;
}

// 削減電力量計算（削減率を適用）
export function calculatePowerReduction(
  annualConsumption: number, 
  reductionRate: number = 0.3
): number {
  return annualConsumption * reductionRate;
}

// CO2削減量計算（kg-CO2）
export function calculateCO2Reduction(
  powerReduction: number, 
  co2Factor: number = 0.617
): number {
  return powerReduction * co2Factor;
}

// 削減金額計算（年間）
export function calculateAnnualSavings(
  powerReduction: number,
  powerRate: number = 30,
  demandReduction: number = 0,
  basicRate: number = 1200,
  demandMonths: number = 0
): number {
  const usageSavings = powerReduction * powerRate;
  const demandSavings = demandReduction * basicRate * demandMonths;
  return usageSavings + demandSavings;
}

// 1年目削減金額（デマンド削減は一部のみ）
export function calculateYear1Savings(
  powerReduction: number,
  powerRate: number,
  demandReduction: number,
  basicRate: number
): number {
  return calculateAnnualSavings(powerReduction, powerRate, demandReduction, basicRate, 0);
}

// 2年目以降削減金額（デマンド削減100%）
export function calculateYear2PlusSavings(
  powerReduction: number,
  powerRate: number,
  demandReduction: number,
  basicRate: number
): number {
  return calculateAnnualSavings(powerReduction, powerRate, demandReduction, basicRate, 12);
}

// 投資回収期間計算（年）
export function calculatePaybackPeriod(
  totalCost: number,
  annualSavings: number
): number {
  if (annualSavings <= 0) return 0;
  return totalCost / annualSavings;
}

// デマンド削減量計算（kW）
export function calculateDemandReduction(
  totalCoolingPower: number,
  reductionRate: number = 0.3
): number {
  return totalCoolingPower * reductionRate;
}

// 冷媒総量計算（回収量）
export function calculateTotalRefrigerant(
  refrigerantAmount: number,
  additionalRefrigerant: number = 0
): number {
  return refrigerantAmount + additionalRefrigerant;
}

// 複数のエアコンの合計消費電力を計算
export function calculateTotalPowerConsumption(airConditioners: AirConditioner[]): number {
  return airConditioners.reduce((total, ac) => {
    return total + calculateAnnualPowerConsumption(ac);
  }, 0);
}

// 複数のエアコンの合計冷房能力を計算
export function calculateTotalCoolingPower(airConditioners: AirConditioner[]): number {
  return airConditioners.reduce((total, ac) => {
    return total + (ac.cooling_power * ac.unit_count);
  }, 0);
}
