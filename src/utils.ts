import { useMemo } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatNumber = (val: any) => {
  if (val === undefined || val === null) return '0';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '0';
  const rounded = Math.round(num * 100) / 100;
  const parts = rounded.toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return parts.join('.');
};

export const useInvoiceMap = (sales: any[]) => {
  return useMemo(() => {
    const map = new Map<string, string>();
    const validSales = sales || [];
    const regularSales = validSales.filter(s => !s.id.startsWith('R'));
    const fastSales = validSales.filter(s => s.id.startsWith('R'));
    
    const sortedRegular = [...regularSales].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    sortedRegular.forEach((s, idx) => map.set(s.id, String(idx + 1).padStart(6, "0")));
    fastSales.forEach((s) => map.set(s.id, s.id));
    return map;
  }, [sales]);
};
