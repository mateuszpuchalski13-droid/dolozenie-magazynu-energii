"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  BatteryCharging,
  Banknote,
  BarChart3,
  CalendarDays,
  Clock3,
  Database,
  Download,
  Home,
  ShieldCheck,
  Snowflake,
  Sun,
  TrendingUp,
  Wind,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Bar,
  BarChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ProfileKey = "heatPump" | "ac" | "flat";
type TariffMode = "g11" | "g12w" | "dynamic";
type TgeHourlyPrices = Record<string, number[]>;

type DayProfile = {
  date: string;
  dayOfYear: number;
  month: number;
  dayInMonth: number;
  isSunny: boolean;
  effectiveSunHours: number;
  firstProductionHour: number;
  lastProductionHour: number;
};

type HourRow = {
  date: string;
  day: number;
  month: number;
  hour: number;
  pvProductionKwh: number;
  consumptionKwh: number;
  directSelfKwh: number;
  noStorageGridImportKwh: number;
  noStorageSurplusKwh: number;
  noStorageSaleValue: number;
  chargeFromPvKwh: number;
  batteryFromPvToHomeKwh: number;
  gridChargeKwh: number;
  gridChargeCost: number;
  batteryFromGridToHomeKwh: number;
  withStorageGridImportKwh: number;
  withStorageSurplusKwh: number;
  withStorageSaleValue: number;
  batteryTradeSaleKwh: number;
  batteryTradeSaleValue: number;
  batterySocEndKwh: number;
  marketPricePlnPerKwh: number;
  buyPricePlnPerKwh: number;
};

const monthNames = ["Sty", "Lut", "Mar", "Kwi", "Maj", "Cze", "Lip", "Sie", "Wrz", "Paź", "Lis", "Gru"];
const daysByMonth2025 = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const sunnyDaysByMonth = [8, 10, 20, 24, 27, 28, 29, 28, 25, 22, 16, 16];
const sunnyHoursByMonth = [2.5, 3, 4, 5, 5.5, 6, 6, 5.5, 4.5, 3.5, 2.5, 2];
const cloudyHours = 1.5;
const storageEfficiency = 0.9;
const customerEnergyPrice = 1.1;
const g12wEnergyPrice = 0.62;

const profiles: Record<ProfileKey, { label: string; icon: React.ElementType; monthlyWeights: number[]; hourlyShape: number[] }> = {
  heatPump: {
    label: "Pompa ciepła",
    icon: Snowflake,
    monthlyWeights: [15, 13, 10, 7, 5, 4, 4, 4, 6, 8, 11, 13],
    hourlyShape: [0.03, 0.03, 0.028, 0.028, 0.03, 0.04, 0.055, 0.06, 0.045, 0.035, 0.03, 0.028, 0.03, 0.032, 0.035, 0.04, 0.052, 0.065, 0.08, 0.085, 0.075, 0.06, 0.05, 0.042],
  },
  ac: {
    label: "Klimatyzacja",
    icon: Wind,
    monthlyWeights: [6, 6, 7, 8, 9, 12, 15, 14, 9, 6, 4, 4],
    hourlyShape: [0.02, 0.018, 0.017, 0.017, 0.018, 0.022, 0.035, 0.04, 0.04, 0.045, 0.05, 0.06, 0.07, 0.075, 0.075, 0.07, 0.065, 0.06, 0.055, 0.05, 0.045, 0.04, 0.032, 0.026],
  },
  flat: {
    label: "Równe zużycie",
    icon: BarChart3,
    monthlyWeights: [8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.7],
    hourlyShape: Array.from({ length: 24 }, () => 1 / 24),
  },
};

const chartColors = {
  consumption: "#2563EB",
  production: "#F59E0B",
  selfConsumption: "#16A34A",
  savings: "#22C55E",
  sale: "#2563EB",
  comparison: "#7C3AED",
  danger: "#DC2626",
  grid: "#EF4444",
  muted: "#64748B",
};

const nEnergiaBattery = { label: "N Energia", cycles: 10000, capacityAfterCycles: 0.6 };
const marketBattery = { label: "Standard rynkowy", cycles: 6000, capacityAfterCycles: 0.7 };

const money = (value: number) => Math.round(Number(value) || 0).toLocaleString("pl-PL");
const kwh = (value: number) => Math.round(Number(value) || 0).toLocaleString("pl-PL");

function Field({ label, children, dark = false }: { label: React.ReactNode; children: React.ReactNode; dark?: boolean }) {
  return (
    <div className="space-y-2">
      <label className={dark ? "text-sm font-medium text-slate-200" : "text-sm font-medium text-slate-700"}>{label}</label>
      {children}
    </div>
  );
}

function SummaryItem({ icon: Icon, label, value, accent = false, danger = false }: { icon: React.ElementType; label: string; value: string; accent?: boolean; danger?: boolean }) {
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-slate-500">
          <Icon className="h-4 w-4" />
          <p className="text-sm">{label}</p>
        </div>
        <p className={danger ? "mt-2 text-2xl font-bold text-red-600" : accent ? "mt-2 text-2xl font-bold text-emerald-600" : "mt-2 text-2xl font-bold text-slate-950"}>{value}</p>
      </CardContent>
    </Card>
  );
}

function normalize(values: number[]) {
  const sum = values.reduce((a, b) => a + b, 0) || 1;
  return values.map((x) => x / sum);
}

function getDateString2025(month: number, dayInMonth: number) {
  return `2025-${String(month + 1).padStart(2, "0")}-${String(dayInMonth).padStart(2, "0")}`;
}

function getAzimuthDirection(azimuth: number) {
  if (azimuth < 135) return "east";
  if (azimuth > 225) return "west";
  return "south";
}

function getDirectionLabel(azimuth: number) {
  const direction = getAzimuthDirection(azimuth);
  if (direction === "east") return "Wschód";
  if (direction === "west") return "Zachód";
  return "Południe";
}

function getAzimuthFactor(azimuth: number) {
  const diff = Math.abs(180 - azimuth);
  if (diff <= 15) return 1;
  if (diff <= 45) return 0.94;
  if (diff <= 75) return 0.84;
  if (diff <= 105) return 0.72;
  return 0.58;
}

function getSunWindowByMonth(month: number) {
  const windows = [[9, 15], [8, 16], [7, 17], [6, 18], [5, 19], [5, 20], [5, 20], [6, 19], [7, 18], [8, 17], [8, 16], [9, 15]];
  return windows[month] || [7, 17];
}

function getHourlyProductionWeights({ month, direction, isSunny }: { month: number; direction: string; isSunny: boolean }) {
  const [start, end] = getSunWindowByMonth(month);
  const weights = Array.from({ length: 24 }, (_, hour) => {
    if (hour < start || hour > end) return 0;
    const center = direction === "east" ? start + (end - start) * 0.35 : direction === "west" ? start + (end - start) * 0.65 : start + (end - start) * 0.5;
    const width = Math.max(1.2, (end - start) / 3.2);
    const distance = (hour - center) / width;
    return Math.exp(-0.5 * distance * distance) * (isSunny ? 1 : 0.65);
  });
  return normalize(weights);
}

function fallbackMarketPrice(hour: number) {
  if (hour >= 10 && hour <= 16) return 0.1;
  if (hour >= 17 && hour <= 21) return 0.7;
  return 0.18;
}

function getMarketPrice({ prices, date, hour }: { prices: TgeHourlyPrices | null; date: string; hour: number }) {
  const daily = prices?.[date];
  if (Array.isArray(daily) && typeof daily[hour] === "number") return daily[hour] / 1000;
  return fallbackMarketPrice(hour);
}

function getGridBuyPrice({ tariffMode, hour, marketPrice }: { tariffMode: TariffMode; hour: number; marketPrice: number }) {
  if (tariffMode === "g11") return customerEnergyPrice;
  if (tariffMode === "g12w") return g12wEnergyPrice;
  return Math.max(0, marketPrice + 0.25);
}

function getCheapHoursForDay({ tariffMode, date, prices }: { tariffMode: TariffMode; date: string; prices: TgeHourlyPrices | null }) {
  if (tariffMode === "g11") return [];
  if (tariffMode === "g12w") return [0, 1, 2, 3, 4, 5, 22, 23];
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, price: getMarketPrice({ prices, date, hour }) }));
  return hourly.sort((a, b) => a.price - b.price).slice(0, 4).map((x) => x.hour);
}

function getTradeHoursForDay({ date, prices }: { date: string; prices: TgeHourlyPrices | null }) {
  // Energia z magazynu ma być sprzedawana po zakończeniu typowej produkcji PV,
  // najczęściej po 19:00. Jeżeli mamy TGE, bierzemy najdroższe godziny wieczorne.
  const eveningHours = [19, 20, 21, 22];
  const ranked = eveningHours
    .map((hour) => ({ hour, price: getMarketPrice({ prices, date, hour }) }))
    .sort((a, b) => b.price - a.price);
  return ranked.slice(0, 3).map((x) => x.hour);
}

function buildDayTable2025() {
  const rows: DayProfile[] = [];
  let dayOfYear = 1;
  for (let month = 0; month < 12; month++) {
    const daysInMonth = daysByMonth2025[month];
    const sunnyDays = sunnyDaysByMonth[month];
    const [firstProductionHour, lastProductionHour] = getSunWindowByMonth(month);
    for (let dayInMonth = 1; dayInMonth <= daysInMonth; dayInMonth++) {
      const isSunny = Math.floor((dayInMonth - 1) * sunnyDays / daysInMonth) !== Math.floor(dayInMonth * sunnyDays / daysInMonth);
      const base = isSunny ? sunnyHoursByMonth[month] : cloudyHours;
      const variation = isSunny ? 0.88 + ((dayOfYear * 37) % 25) / 100 : 0.75 + ((dayOfYear * 19) % 35) / 100;
      rows.push({
        date: getDateString2025(month, dayInMonth),
        dayOfYear,
        month,
        dayInMonth,
        isSunny,
        effectiveSunHours: Math.max(0.4, base * variation),
        firstProductionHour,
        lastProductionHour,
      });
      dayOfYear++;
    }
  }
  return rows;
}

function generateStorageModel({
  pvPowerKwp,
  azimuth,
  annualConsumption,
  profile,
  batteryCapacityKwh,
  batteryPowerKw,
  tariffMode,
  prices,
}: {
  pvPowerKwp: number;
  azimuth: number;
  annualConsumption: number;
  profile: ProfileKey;
  batteryCapacityKwh: number;
  batteryPowerKw: number;
  tariffMode: TariffMode;
  prices: TgeHourlyPrices | null;
}) {
  const direction = getAzimuthDirection(azimuth);
  const azimuthFactor = getAzimuthFactor(azimuth);
  const hourlyConsumptionShape = normalize(profiles[profile].hourlyShape);
  const monthlyConsumptionWeights = normalize(profiles[profile].monthlyWeights);
  const dayTable = buildDayTable2025();
  const rows: HourRow[] = [];

  dayTable.forEach((day) => {
    const pvWeights = getHourlyProductionWeights({ month: day.month, direction, isSunny: day.isSunny });
    const dailyPvProduction = pvPowerKwp * azimuthFactor * day.effectiveSunHours;
    const monthlyConsumption = annualConsumption * monthlyConsumptionWeights[day.month];
    const dailyConsumption = monthlyConsumption / daysByMonth2025[day.month];
    const cheapHours = getCheapHoursForDay({ tariffMode, date: day.date, prices });
    let soc = 0;

    for (let hour = 0; hour < 24; hour++) {
      const marketPrice = getMarketPrice({ prices, date: day.date, hour });
      const buyPrice = getGridBuyPrice({ tariffMode, hour, marketPrice });
      const pvProductionKwh = dailyPvProduction * pvWeights[hour];
      const consumptionKwh = dailyConsumption * hourlyConsumptionShape[hour];

      const directSelfKwh = Math.min(pvProductionKwh, consumptionKwh);
      const noStorageGridImportKwh = Math.max(0, consumptionKwh - pvProductionKwh);
      const noStorageSurplusKwh = Math.max(0, pvProductionKwh - consumptionKwh);
      const noStorageSaleValue = noStorageSurplusKwh * marketPrice;

      let remainingDemand = Math.max(0, consumptionKwh - directSelfKwh);
      const pvSurplus = Math.max(0, pvProductionKwh - directSelfKwh);
      const chargeFromPvKwh = Math.min(pvSurplus, batteryPowerKw, Math.max(0, batteryCapacityKwh - soc));
      soc += chargeFromPvKwh * storageEfficiency;

      const batteryFromPvToHomeKwh = Math.min(soc, remainingDemand);
      soc -= batteryFromPvToHomeKwh;
      remainingDemand -= batteryFromPvToHomeKwh;

      let gridChargeKwh = 0;
      let gridChargeCost = 0;
      let batteryFromGridToHomeKwh = 0;

      const dailyPvShortage = dailyPvProduction < dailyConsumption / storageEfficiency;
      if (dailyPvShortage && cheapHours.includes(hour)) {
        const possibleGridCharge = Math.min(batteryPowerKw, Math.max(0, batteryCapacityKwh - soc));
        gridChargeKwh = possibleGridCharge;
        gridChargeCost = gridChargeKwh * buyPrice;
        soc += gridChargeKwh * storageEfficiency;
      }

      if (remainingDemand > 0) {
        batteryFromGridToHomeKwh = Math.min(soc, remainingDemand);
        soc -= batteryFromGridToHomeKwh;
        remainingDemand -= batteryFromGridToHomeKwh;
      }

      const withStorageGridImportKwh = Math.max(0, remainingDemand);
      const withStorageSurplusKwh = Math.max(0, pvSurplus - chargeFromPvKwh);

      // Kluczowa poprawka: energia, która została w magazynie po pokryciu domu,
      // nie przepada. Sprzedajemy ją w najdroższych godzinach wieczornych,
      // z ograniczeniem mocy magazynu. Bez tego przewaga magazynu była zaniżona.
      const tradeHours = getTradeHoursForDay({ date: day.date, prices });
      const batteryTradeSaleKwh = tradeHours.includes(hour) ? Math.min(soc, batteryPowerKw) : 0;
      soc -= batteryTradeSaleKwh;
      const batteryTradeSaleValue = batteryTradeSaleKwh * marketPrice;
      const withStorageSaleValue = withStorageSurplusKwh * marketPrice + batteryTradeSaleValue;

      rows.push({
        date: day.date,
        day: day.dayOfYear,
        month: day.month,
        hour,
        pvProductionKwh,
        consumptionKwh,
        directSelfKwh,
        noStorageGridImportKwh,
        noStorageSurplusKwh,
        noStorageSaleValue,
        chargeFromPvKwh,
        batteryFromPvToHomeKwh,
        gridChargeKwh,
        gridChargeCost,
        batteryFromGridToHomeKwh,
        withStorageGridImportKwh,
        withStorageSurplusKwh,
        withStorageSaleValue,
        batteryTradeSaleKwh,
        batteryTradeSaleValue,
        batterySocEndKwh: soc,
        marketPricePlnPerKwh: marketPrice,
        buyPricePlnPerKwh: buyPrice,
      });
    }
  });

  return { rows, dayTable };
}

function calculateBatteryLifetime({ annualThroughputKwh, batteryCapacityKwh }: { annualThroughputKwh: number; batteryCapacityKwh: number }) {
  const cyclesPerYear = batteryCapacityKwh > 0 ? annualThroughputKwh / batteryCapacityKwh : 0;
  const nEnergiaYears = cyclesPerYear > 0 ? nEnergiaBattery.cycles / cyclesPerYear : 0;
  const marketYears = cyclesPerYear > 0 ? marketBattery.cycles / cyclesPerYear : 0;
  const extraYears = Math.max(0, nEnergiaYears - marketYears);
  const nEnergiaLifetimeEnergy = nEnergiaBattery.cycles * batteryCapacityKwh * nEnergiaBattery.capacityAfterCycles;
  const marketLifetimeEnergy = marketBattery.cycles * batteryCapacityKwh * marketBattery.capacityAfterCycles;
  const extraUsefulEnergy = Math.max(0, nEnergiaLifetimeEnergy - marketLifetimeEnergy);
  const extraUsefulEnergyValue = extraUsefulEnergy * customerEnergyPrice;
  return {
    cyclesPerYear,
    nEnergiaYears,
    marketYears,
    extraYears,
    nEnergiaLifetimeEnergy,
    marketLifetimeEnergy,
    extraUsefulEnergy,
    extraUsefulEnergyValue,
    chart: [
      { name: "Standard", lata: Math.round(marketYears * 10) / 10, energia: Math.round(marketLifetimeEnergy), cykle: marketBattery.cycles },
      { name: "N Energia", lata: Math.round(nEnergiaYears * 10) / 10, energia: Math.round(nEnergiaLifetimeEnergy), cykle: nEnergiaBattery.cycles },
    ],
  };
}

function buildNoStorageForecast({
  years,
  annualGridImportKwh,
  annualSurplusKwh,
  currentBuyPrice,
  currentSellPrice,
  buyPriceGrowth,
  sellPriceDecline,
  zeroPriceHoursGrowth,
  storageAnnualCost,
}: {
  years: number;
  annualGridImportKwh: number;
  annualSurplusKwh: number;
  currentBuyPrice: number;
  currentSellPrice: number;
  buyPriceGrowth: number;
  sellPriceDecline: number;
  zeroPriceHoursGrowth: number;
  storageAnnualCost: number;
}) {
  let cumulativeNoStorage = 0;
  let cumulativeWithStorage = 0;
  return Array.from({ length: years }, (_, index) => {
    const buyPrice = currentBuyPrice * Math.pow(1 + buyPriceGrowth / 100, index);
    const baseSellPrice = currentSellPrice * Math.pow(1 - sellPriceDecline / 100, index);
    const zeroPricePenalty = Math.max(0, 1 - (zeroPriceHoursGrowth / 100) * index);
    const effectiveSellPrice = Math.max(0, baseSellPrice * zeroPricePenalty);
    const gridPurchaseCost = annualGridImportKwh * buyPrice;
    const surplusSaleValue = annualSurplusKwh * effectiveSellPrice;
    const annualNoStorageCost = Math.max(0, gridPurchaseCost - surplusSaleValue);
    const annualWithStorageCost = storageAnnualCost * Math.pow(1.03, index);
    cumulativeNoStorage += annualNoStorageCost;
    cumulativeWithStorage += annualWithStorageCost;
    return {
      year: `Rok ${index + 1}`,
      buyPrice,
      effectiveSellPrice,
      gridPurchaseCost,
      surplusSaleValue,
      annualNoStorageCost,
      annualWithStorageCost,
      cumulativeNoStorage,
      cumulativeWithStorage,
      lostBenefit: cumulativeNoStorage - cumulativeWithStorage,
    };
  });
}

export default function RozbudowaPvOMagazynEnergii() {
  const [clientName, setClientName] = useState("Anna Kowalska");
  const [pvPowerKwp, setPvPowerKwp] = useState(10);
  const [azimuth, setAzimuth] = useState(180);
  const [annualConsumption, setAnnualConsumption] = useState(8200);
  const [profile, setProfile] = useState<ProfileKey>("heatPump");
  const [batteryCapacityKwh, setBatteryCapacityKwh] = useState(20);
  const [batteryPowerKw, setBatteryPowerKw] = useState(5);
  const [tariffMode, setTariffMode] = useState<TariffMode>("g11");
  const [priceSource, setPriceSource] = useState("fallback");
  const [prices, setPrices] = useState<TgeHourlyPrices | null>(null);
  const [buyPriceGrowth, setBuyPriceGrowth] = useState(10);
  const [sellPriceDecline, setSellPriceDecline] = useState(3);
  const [zeroPriceHoursGrowth, setZeroPriceHoursGrowth] = useState(2);

  useEffect(() => {
    let ignore = false;
    async function loadPrices() {
      try {
        const response = await fetch("/data/tge-hourly-2025.json", { cache: "force-cache" });
        if (!response.ok) throw new Error("Brak pliku /data/tge-hourly-2025.json");
        const data = await response.json();
        if (!ignore) {
          setPrices(data);
          setPriceSource("TGE 2025 JSON");
        }
      } catch (_error) {
        if (!ignore) {
          setPrices(null);
          setPriceSource("Fallback cenowy");
        }
      }
    }
    loadPrices();
    return () => { ignore = true; };
  }, []);

  const { rows, dayTable } = useMemo(() => generateStorageModel({ pvPowerKwp, azimuth, annualConsumption, profile, batteryCapacityKwh, batteryPowerKw, tariffMode, prices }), [pvPowerKwp, azimuth, annualConsumption, profile, batteryCapacityKwh, batteryPowerKw, tariffMode, prices]);

  const summary = useMemo(() => {
    const totalPv = rows.reduce((s, x) => s + x.pvProductionKwh, 0);
    const totalConsumption = rows.reduce((s, x) => s + x.consumptionKwh, 0);
    const directSelf = rows.reduce((s, x) => s + x.directSelfKwh, 0);
    const noStorageGridImport = rows.reduce((s, x) => s + x.noStorageGridImportKwh, 0);
    const noStorageSurplus = rows.reduce((s, x) => s + x.noStorageSurplusKwh, 0);
    const noStorageSaleValue = rows.reduce((s, x) => s + x.noStorageSaleValue, 0);
    const withStorageGridImport = rows.reduce((s, x) => s + x.withStorageGridImportKwh, 0);
    const withStorageSurplus = rows.reduce((s, x) => s + x.withStorageSurplusKwh, 0);
    const withStorageSaleValue = rows.reduce((s, x) => s + x.withStorageSaleValue, 0);
    const batteryTradeSaleKwh = rows.reduce((s, x) => s + x.batteryTradeSaleKwh, 0);
    const batteryTradeSaleValue = rows.reduce((s, x) => s + x.batteryTradeSaleValue, 0);
    const batteryPvHome = rows.reduce((s, x) => s + x.batteryFromPvToHomeKwh, 0);
    const batteryGridHome = rows.reduce((s, x) => s + x.batteryFromGridToHomeKwh, 0);
    const gridCharge = rows.reduce((s, x) => s + x.gridChargeKwh, 0);
    const gridChargeCost = rows.reduce((s, x) => s + x.gridChargeCost, 0);
    const annualThroughput = batteryPvHome + batteryGridHome;
    const avgSellPrice = noStorageSurplus > 0 ? noStorageSaleValue / noStorageSurplus : 0;
    const noStorageAnnualBill = Math.max(0, noStorageGridImport * customerEnergyPrice - noStorageSaleValue);
    const withStorageAnnualBill = Math.max(0, withStorageGridImport * customerEnergyPrice + gridChargeCost - withStorageSaleValue);
    const annualSaving = Math.max(0, noStorageAnnualBill - withStorageAnnualBill);
    const sunnyDays = dayTable.filter((x) => x.isSunny).length;
    const lifetime = calculateBatteryLifetime({ annualThroughputKwh: annualThroughput, batteryCapacityKwh });

    const monthly = monthNames.map((month, i) => {
      const m = rows.filter((x) => x.month === i);
      return {
        month,
        pv: Math.round(m.reduce((s, x) => s + x.pvProductionKwh, 0)),
        zuzycie: Math.round(m.reduce((s, x) => s + x.consumptionKwh, 0)),
        bezMagazynuZakup: Math.round(m.reduce((s, x) => s + x.noStorageGridImportKwh, 0)),
        zMagazynemZakup: Math.round(m.reduce((s, x) => s + x.withStorageGridImportKwh, 0)),
        autokonsumpcja: Math.round(m.reduce((s, x) => s + x.directSelfKwh + x.batteryFromPvToHomeKwh + x.batteryFromGridToHomeKwh, 0)),
        ladowanieSiec: Math.round(m.reduce((s, x) => s + x.gridChargeKwh, 0)),
        sprzedazBez: Math.round(m.reduce((s, x) => s + x.noStorageSaleValue, 0)),
        sprzedazMagazyn: Math.round(m.reduce((s, x) => s + x.batteryTradeSaleValue, 0)),
      };
    });

    const hourlySurplus = Array.from({ length: 24 }, (_, hour) => {
      const h = rows.filter((x) => x.hour === hour);
      return {
        hour: `${hour}:00`,
        nadwyzkaBez: Math.round(h.reduce((s, x) => s + x.noStorageSurplusKwh, 0)),
        cena: h.length > 0 ? h.reduce((s, x) => s + x.marketPricePlnPerKwh, 0) / h.length : 0,
      };
    });

    return {
      totalPv,
      totalConsumption,
      directSelf,
      noStorageGridImport,
      noStorageSurplus,
      noStorageSaleValue,
      withStorageGridImport,
      withStorageSurplus,
      withStorageSaleValue,
      batteryTradeSaleKwh,
      batteryTradeSaleValue,
      batteryPvHome,
      batteryGridHome,
      gridCharge,
      gridChargeCost,
      annualThroughput,
      avgSellPrice,
      noStorageAnnualBill,
      noStorageMonthlyBill: noStorageAnnualBill / 12,
      withStorageAnnualBill,
      withStorageMonthlyBill: withStorageAnnualBill / 12,
      annualSaving,
      monthlySaving: annualSaving / 12,
      sunnyDays,
      cloudyDays: 365 - sunnyDays,
      lifetime,
      monthly,
      hourlySurplus,
    };
  }, [rows, dayTable, batteryCapacityKwh]);

  const forecast = useMemo(() => buildNoStorageForecast({
    years: 15,
    annualGridImportKwh: summary.noStorageGridImport,
    annualSurplusKwh: summary.noStorageSurplus,
    currentBuyPrice: customerEnergyPrice,
    currentSellPrice: summary.avgSellPrice || 0.18,
    buyPriceGrowth,
    sellPriceDecline,
    zeroPriceHoursGrowth,
    storageAnnualCost: summary.withStorageAnnualBill,
  }), [summary.noStorageGridImport, summary.noStorageSurplus, summary.avgSellPrice, summary.withStorageAnnualBill, buyPriceGrowth, sellPriceDecline, zeroPriceHoursGrowth]);

  const year15 = forecast[14];
  const tableRows = [forecast[0], forecast[4], forecast[9], forecast[14]].filter(Boolean);
  const ProfileIcon = profiles[profile].icon;

  return (
    <div className="min-h-screen bg-slate-50 p-4 text-slate-950 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-slate-950 p-3 text-white"><BatteryCharging className="h-6 w-6" /></div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Rozbudowa instalacji PV o magazyn energii</h1>
              <p className="mt-1 text-slate-500">Analiza dla klienta, który ma już fotowoltaikę w net-billingu.</p>
            </div>
          </div>
          <Button onClick={() => window.print()} className="rounded-2xl gap-2"><Download className="h-4 w-4" /> Drukuj / PDF</Button>
        </motion.div>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><Home className="h-5 w-5" /> 1. Dane klienta i istniejącej instalacji PV</CardTitle></CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Klient"><Input className="rounded-2xl" value={clientName} onChange={(e) => setClientName(e.target.value)} /></Field>
            <Field label="Moc istniejącej PV [kWp]"><Input className="rounded-2xl" type="number" value={pvPowerKwp} onChange={(e) => setPvPowerKwp(Number(e.target.value) || 0)} /></Field>
            <Field label={`Azymut paneli: ${azimuth}°`}><input className="w-full" type="range" min="90" max="270" value={azimuth} onChange={(e) => setAzimuth(Number(e.target.value))} /><p className="text-xs text-slate-500">Kierunek produkcji: {getDirectionLabel(azimuth)}</p></Field>
            <Field label="Roczne zużycie energii [kWh]"><Input className="rounded-2xl" type="number" value={annualConsumption} onChange={(e) => setAnnualConsumption(Number(e.target.value) || 0)} /></Field>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><ProfileIcon className="h-5 w-5" /> 2. Profil zużycia i magazyn</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-2 md:grid-cols-3">
              {(Object.entries(profiles) as [ProfileKey, typeof profiles[ProfileKey]][]).map(([key, p]) => (
                <Button key={key} variant={profile === key ? "default" : "outline"} className="rounded-2xl gap-2" onClick={() => setProfile(key)}>{React.createElement(p.icon, { className: "h-4 w-4" })}{p.label}</Button>
              ))}
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <Field label="Pojemność magazynu [kWh]"><Input className="rounded-2xl" type="number" value={batteryCapacityKwh} onChange={(e) => setBatteryCapacityKwh(Number(e.target.value) || 0)} /></Field>
              <Field label="Moc magazynu [kW]"><Input className="rounded-2xl" type="number" value={batteryPowerKw} onChange={(e) => setBatteryPowerKw(Number(e.target.value) || 0)} /></Field>
              <Field label="Wzrost ceny zakupu [%/rok]"><Input className="rounded-2xl" type="number" value={buyPriceGrowth} onChange={(e) => setBuyPriceGrowth(Number(e.target.value) || 0)} /></Field>
              <Field label="Spadek ceny sprzedaży [%/rok]"><Input className="rounded-2xl" type="number" value={sellPriceDecline} onChange={(e) => setSellPriceDecline(Number(e.target.value) || 0)} /></Field>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><Zap className="h-5 w-5" /> 3. Taryfa dokupu brakującej energii</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <Button className="rounded-2xl" variant={tariffMode === "g11" ? "default" : "outline"} onClick={() => setTariffMode("g11")}>G11: 1,10 zł/kWh</Button>
              <Button className="rounded-2xl" variant={tariffMode === "g12w" ? "default" : "outline"} onClick={() => setTariffMode("g12w")}>G12W: 0,62 zł/kWh</Button>
              <Button className="rounded-2xl" variant={tariffMode === "dynamic" ? "default" : "outline"} onClick={() => setTariffMode("dynamic")}>Dynamiczna: najtańsze godziny</Button>
            </div>
            <p className="text-sm text-slate-500">Moc magazynu ogranicza ładowanie: magazyn 20 kWh i moc 5 kW przyjmie maksymalnie 5 kWh w godzinę.</p>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-7">
          <SummaryItem icon={Database} label="Źródło cen" value={priceSource} />
          <SummaryItem icon={Sun} label="Produkcja PV" value={`${kwh(summary.totalPv)} kWh`} />
          <SummaryItem icon={Home} label="Autokonsumpcja z magazynem" value={`${kwh(summary.directSelf + summary.batteryPvHome + summary.batteryGridHome)} kWh`} accent />
          <SummaryItem icon={Banknote} label="Rachunek bez magazynu" value={`${money(summary.noStorageMonthlyBill)} zł/mies.`} danger />
          <SummaryItem icon={BatteryCharging} label="Rachunek z magazynem" value={`${money(summary.withStorageMonthlyBill)} zł/mies.`} accent />
          <SummaryItem icon={TrendingUp} label="Mniej na rachunku" value={`-${money(summary.monthlySaving)} zł/mies.`} accent />
          <SummaryItem icon={Banknote} label="Sprzedaż z magazynu po 19:00" value={`${money(summary.batteryTradeSaleValue)} zł/rok`} accent />
        </div>

        {priceSource === "Fallback cenowy" && <Card className="rounded-2xl border-amber-200 bg-amber-50 shadow-sm"><CardContent className="p-4 text-sm text-amber-900">Nie znaleziono pliku <strong>/public/data/tge-hourly-2025.json</strong>. Dashboard działa na fallbacku cenowym. Po dodaniu pliku JSON przeliczy sprzedaż według historycznych cen godzinowych TGE/RDN.</CardContent></Card>}

        <Card className="rounded-2xl shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><Banknote className="h-5 w-5" /> 4. Rachunek: sama PV vs PV + magazyn</CardTitle></CardHeader>
          <CardContent className="grid gap-4 xl:grid-cols-2">
            <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={[{ name: "Sama PV", rachunek: summary.noStorageMonthlyBill }, { name: "PV + magazyn", rachunek: summary.withStorageMonthlyBill }]}><XAxis dataKey="name" /><YAxis /><Tooltip formatter={(v) => `${money(Number(v))} zł/mies.`} /><Bar dataKey="rachunek" name="Rachunek miesięczny" fill={chartColors.comparison} radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
            <div className="h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={summary.monthly}><XAxis dataKey="month" /><YAxis /><Tooltip /><Legend /><Line type="monotone" dataKey="pv" name="Produkcja PV" stroke={chartColors.production} strokeWidth={3} /><Line type="monotone" dataKey="autokonsumpcja" name="Autokonsumpcja" stroke={chartColors.selfConsumption} strokeWidth={3} /><Line type="monotone" dataKey="zMagazynemZakup" name="Zakup z sieci" stroke={chartColors.grid} strokeWidth={3} /></LineChart></ResponsiveContainer></div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><Clock3 className="h-5 w-5" /> 5. Kiedy klient sprzedaje nadwyżki bez magazynu?</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">Bez magazynu prąd jest sprzedawany dokładnie wtedy, kiedy powstaje nadwyżka. Przy instalacji południowej są to najczęściej godziny 10:00–16:00, czyli zwykle najtańsze godziny sprzedaży.</p>
            <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.hourlySurplus}><XAxis dataKey="hour" /><YAxis /><Tooltip /><Bar dataKey="nadwyzkaBez" name="Nadwyżka bez magazynu [kWh/rok]" fill={chartColors.production} radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-emerald-200 bg-emerald-50 shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> 6. Żywotność magazynu — N Energia vs standard rynkowy</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <SummaryItem icon={BatteryCharging} label="N Energia" value="10 000 cykli" accent />
              <SummaryItem icon={BatteryCharging} label="Standard rynkowy" value="6 000 cykli" />
              <SummaryItem icon={Clock3} label="Dłuższa praca" value={`+${summary.lifetime.extraYears.toFixed(1)} lat`} accent />
              <SummaryItem icon={Banknote} label="Dodatkowa energia" value={`${kwh(summary.lifetime.extraUsefulEnergy)} kWh`} accent />
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.lifetime.chart}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="lata" name="Szacowana praca [lata]" fill={chartColors.comparison} radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
              <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.lifetime.chart}><XAxis dataKey="name" /><YAxis /><Tooltip formatter={(v) => `${kwh(Number(v))} kWh`} /><Bar dataKey="energia" name="Energia użyteczna [kWh]" fill={chartColors.savings} radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </div>
            <Badge className="rounded-xl">N Energia: 10 000 cykli i 60% po tej wartości. Standard rynkowy: 6 000 cykli i 70%.</Badge>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-red-200 bg-red-50 shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2 text-red-900"><AlertTriangle className="h-5 w-5" /> 7. Prognoza kosztów bez magazynu energii</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <SummaryItem icon={Banknote} label="Koszt bez magazynu przez 15 lat" value={`${money(year15.cumulativeNoStorage)} zł`} danger />
              <SummaryItem icon={BatteryCharging} label="Koszt z magazynem przez 15 lat" value={`${money(year15.cumulativeWithStorage)} zł`} accent />
              <SummaryItem icon={TrendingUp} label="Utracone korzyści" value={`${money(year15.lostBenefit)} zł`} danger />
              <SummaryItem icon={AlertTriangle} label="Rachunek w roku 15 bez magazynu" value={`${money(year15.annualNoStorageCost)} zł/rok`} danger />
            </div>
            <div className="overflow-hidden rounded-2xl border bg-white">
              <table className="w-full text-sm">
                <thead className="bg-red-100 text-red-900"><tr><th className="p-3 text-left">Okres</th><th className="p-3 text-left">Cena zakupu</th><th className="p-3 text-left">Cena sprzedaży</th><th className="p-3 text-left">Koszt zakupu</th><th className="p-3 text-left">Wartość sprzedaży</th><th className="p-3 text-left">Roczny rachunek</th></tr></thead>
                <tbody>{tableRows.map((row) => <tr key={row.year} className="border-t"><td className="p-3 font-medium">{row.year}</td><td className="p-3">{row.buyPrice.toFixed(2)} zł/kWh</td><td className="p-3">{row.effectiveSellPrice.toFixed(2)} zł/kWh</td><td className="p-3">{money(row.gridPurchaseCost)} zł</td><td className="p-3">{money(row.surplusSaleValue)} zł</td><td className="p-3 font-bold text-red-600">{money(row.annualNoStorageCost)} zł</td></tr>)}</tbody>
              </table>
            </div>
            <div className="h-80"><ResponsiveContainer width="100%" height="100%"><LineChart data={forecast}><XAxis dataKey="year" /><YAxis /><Tooltip formatter={(v) => `${money(Number(v))} zł`} /><Legend /><Line type="monotone" dataKey="annualNoStorageCost" name="PV bez magazynu" stroke={chartColors.danger} strokeWidth={3} /><Line type="monotone" dataKey="annualWithStorageCost" name="PV + magazyn" stroke={chartColors.savings} strokeWidth={3} /></LineChart></ResponsiveContainer></div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl bg-slate-950 text-white shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm text-slate-300">Podsumowanie dla klienta: {clientName}</p>
            <h2 className="mt-2 text-2xl font-bold">Sama fotowoltaika nie zatrzymuje wzrostu rachunku.</h2>
            <p className="mt-3 text-slate-300">Bez magazynu klient kupuje energię po cenie G11 wtedy, gdy jej potrzebuje, a sprzedaje nadwyżki wtedy, gdy produkuje PV. Magazyn zwiększa autokonsumpcję, ogranicza zakup z sieci i pozwala wykorzystać tańsze godziny ładowania.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
