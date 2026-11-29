import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiGrid } from 'react-icons/fi';
import { TopSaleItem } from '../types/dashboard.types';

interface TopSaleItemsWidgetProps {
  data?: TopSaleItem[];
}

export const TopSaleItemsWidget: React.FC<TopSaleItemsWidgetProps> = ({ data: propData }) => {
  const { t } = useTranslation();
  const items =
    propData && Array.isArray(propData) && propData.length > 0
      ? propData
      : [];

  return (
    <div className="w-full bg-white p-4 rounded-2xl shadow-sm flex flex-col h-full">
      <div>
        <div className="flex items-center gap-2.5 mb-2.5">
          <span className="bg-[#e6f4fe] text-[#009fe3] p-1.5 rounded-full">
            <FiGrid size={18} />
          </span>
          <p className="text-xl font-bold">
            {items.length > 0
              ? t('Top {{count}} Sale Items', { count: items.length, defaultValue: `Top ${items.length} Sale Items` })
              : t('Top Sale Items', 'Top Sale Items')}
          </p>
        </div>

        <div className="border-b border-gray-200 mb-2"></div>
      </div>

      {/* Item List */}
      <div className="flex flex-col flex-1 gap-2">
        {items.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-xs text-gray-400 py-6">
            {t('No sale items recorded yet.', 'No sale items recorded yet.')}
          </div>
        ) : (
          items.map((item, index) => (
          <div key={`${item.id}-${index}`} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <div>
                  <span className="font-semibold text-gray-800 line-clamp-1">{item.name}</span>
                  <span className="text-[11px] text-gray-400"> • {item.category}</span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="font-bold text-black">
                  ৳{item.totalRevenue.toLocaleString('en-IN')}
                </span>
                <p className="text-[10px] text-gray-500">
                  {t('{{count}} Sold', { count: item.soldQuantity, defaultValue: `${item.soldQuantity} Sold` })}
                </p>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${item.percentage}%`,
                  backgroundColor: [
                    '#009fe3',
                    '#1b2850',
                    '#28c76f',
                    '#FE9F43',
                    '#7367f0',
                    '#00cfe8',
                    '#ea5455',
                  ][index % 7],
                }}
              ></div>
            </div>
          </div>
        )))}
      </div>
    </div>
  );
};

export default TopSaleItemsWidget;
