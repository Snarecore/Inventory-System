import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KpiCardsGrid } from './components/KpiCardsGrid';
import { SaleAnalysisChart } from './components/SaleAnalysisChart';
import { ProfitLossChart } from './components/ProfitLossChart';
import { AssetAnalysisChart } from './components/AssetAnalysisChart';
import { TopCustomersWidget } from './components/TopCustomersWidget';
import { TopSaleItemsWidget } from './components/TopSaleItemsWidget';
import { useUserDashboardQuery } from '@/hooks/useUserDashboard';
import PageHeader from '@/components/page-header/PageHeader';
import { RefreshButton } from '@/components/common';
import DateRangePicker from '@/components/date-range-picker/DateRangePicker';

const formatYmdToDmy = (ymd: string): string => {
  const [year, month, day] = ymd.split('-');
  return year && month && day ? `${day}-${month}-${year}` : ymd;
};

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [datePreset, setDatePreset] = useState<string>('all');

  const apiDateRange = useMemo(() => {
    if (!startDate && !endDate) return undefined;
    return {
      fromDate: startDate ? formatYmdToDmy(startDate) : undefined,
      toDate: endDate ? formatYmdToDmy(endDate) : undefined,
    };
  }, [startDate, endDate]);

  const {
    data: userDashboard,
    refetch: refetchUserDashboard,
    isRefetching: isRefreshing,
  } = useUserDashboardQuery(apiDateRange);

  const activeKpiData = useMemo(() => {
    const base = userDashboard?.kpiData;
    const todaysSale = Number(base?.todaysSale) || 0;
    const todaysPurchase = Number(base?.todaysPurchase) || 0;
    const todaysExpense = Number(base?.todaysExpense ?? base?.todaysPurchase) || 0;
    const customerDue = Number(base?.customerDue) || 0;
    const supplierDue = Number(base?.supplierDue) || 0;
    const dena = Number(base?.denaPawnaDena ?? base?.denaPawnaPabo) || 0;
    const pawna = Number(base?.denaPawnaPawna ?? base?.denaPawnaDibo) || 0;
    const cashBalance = Number(base?.cashBalance) || 0;
    const bankBalance = Number(base?.bankBalance) || 0;
    const mfsBalance = Number(base?.mfsBalance) || 0;

    return {
      todaysSale,
      todaysPurchase,
      todaysExpense,
      customerDue,
      supplierDue,
      denaPawnaDena: dena,
      denaPawnaPawna: pawna,
      denaPawnaPabo: dena,
      denaPawnaDibo: pawna,
      totalReceivable: Number(base?.totalReceivable) || customerDue + pawna,
      totalPayable: Number(base?.totalPayable) || supplierDue + dena,
      cashBalance,
      bankBalance,
      mfsBalance,
      totalBalance: Number(base?.totalBalance) || cashBalance + bankBalance + mfsBalance,
    };
  }, [userDashboard?.kpiData]);

  const activeSalesAnalysis = useMemo(() => {
    const base = userDashboard?.salesAnalysis;
    return {
      daily: base?.daily || { summary: { total: 0, average: 0 }, points: [] },
      weekly: base?.weekly || { summary: { total: 0, average: 0 }, points: [] },
      monthly: base?.monthly || { summary: { total: 0, average: 0 }, points: [] },
    };
  }, [userDashboard?.salesAnalysis]);

  const activeAssetAnalysis = useMemo(() => {
    const base = userDashboard?.assetAnalysis;
    const breakdown = Array.isArray(base?.breakdown) ? base.breakdown : [];

    const findAmount = (matchers: string[], fallback: number): number => {
      const found = breakdown.find((item) => {
        const category = String(item?.category || '').toLowerCase();
        return matchers.some((matcher) => category.includes(matcher));
      });
      return found && typeof found.amount === 'number' && found.amount > 0
        ? found.amount
        : fallback;
    };

    const bankBalance = activeKpiData.bankBalance > 0
      ? activeKpiData.bankBalance
      : findAmount(['bank'], 0);
    const stockValue = findAmount(['stock', 'inventory'], 0);
    const receivable = activeKpiData.customerDue > 0
      ? activeKpiData.customerDue
      : findAmount(['receivable', 'customer due'], 0);
    const cashBalance = activeKpiData.cashBalance > 0
      ? activeKpiData.cashBalance
      : findAmount(['cash in hand', 'cash'], 0);
    const mfsBalance = activeKpiData.mfsBalance > 0
      ? activeKpiData.mfsBalance
      : findAmount(['mfs'], 0);

    const items = [
      { category: 'Bank Balance', amount: bankBalance, color: '#28c76f' },
      { category: 'Stock / Inventory', amount: stockValue, color: '#009fe3' },
      { category: 'Accounts Receivable', amount: receivable, color: '#1b2850' },
      { category: 'Cash in Hand', amount: cashBalance, color: '#ff9f43' },
      { category: 'MFS Balance', amount: mfsBalance, color: '#7367f0' },
    ];

    const totalAsset = items.reduce((sum, item) => sum + item.amount, 0);
    return {
      totalAsset,
      breakdown: items.map((item) => ({
        ...item,
        percentage: totalAsset > 0
          ? Number(((item.amount / totalAsset) * 100).toFixed(1))
          : 0,
      })),
    };
  }, [userDashboard?.assetAnalysis, activeKpiData]);

  const handleRefresh = async () => {
    await refetchUserDashboard();
  };

  return (
    <div className="flex flex-col gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          headerTitle="Dashboard"
          headerDescription="Overview of business performance and standing balances"
        />
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="w-36 sm:w-40 shrink-0 z-40">
            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              selectedPreset={datePreset}
              onPresetChange={setDatePreset}
              onChange={(range) => {
                setStartDate(range.startDate);
                setEndDate(range.endDate);
              }}
              align="right"
              size="sm"
              placeholder={t('Select date range...')}
              inputClassName="!h-8 !rounded-lg !py-0"
            />
          </div>
          <RefreshButton onClick={handleRefresh} isLoading={isRefreshing} />
        </div>
      </div>
      <KpiCardsGrid data={activeKpiData} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
        <div className="col-span-12 lg:col-span-8 flex flex-col h-full">
          <SaleAnalysisChart data={activeSalesAnalysis} />
        </div>
        <div className="col-span-12 lg:col-span-4 flex flex-col h-full">
          <AssetAnalysisChart data={activeAssetAnalysis} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
        <div className="col-span-12 lg:col-span-8 flex flex-col h-full">
          <ProfitLossChart data={userDashboard?.profitLoss} />
        </div>
        <div className="col-span-12 lg:col-span-4 flex flex-col h-full">
          <TopSaleItemsWidget data={userDashboard?.topSaleItems || []} />
        </div>
      </div>

      <div className="w-full">
        <TopCustomersWidget data={userDashboard?.topCustomers || []} />
      </div>
    </div>
  );
};

export default AdminDashboard;
