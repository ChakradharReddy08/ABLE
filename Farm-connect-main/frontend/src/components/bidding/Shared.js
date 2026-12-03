import React, { useEffect, useState } from 'react';
import { Badge } from '../ui/badge';
import { Flame, TrendingUp, Scale, TrendingDown, Clock } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '../ui/alert-dialog';

const STATUS_STYLES = {
  OPEN: 'bg-green-100 text-green-800',
  BIDDING: 'bg-blue-100 text-blue-800',
  BIDDING_CLOSED: 'bg-gray-200 text-gray-800',
  BID_SELECTED: 'bg-indigo-100 text-indigo-800',
  PAYMENT: 'bg-amber-100 text-amber-800',
  PAYMENT_PENDING: 'bg-amber-100 text-amber-800',
  PAYMENT_PROCESSING: 'bg-amber-100 text-amber-800',
  PAYMENT_COMPLETED: 'bg-green-100 text-green-800',
  TRANSPORT: 'bg-purple-100 text-purple-800',
  IN_TRANSIT: 'bg-purple-100 text-purple-800',
  PENDING: 'bg-gray-100 text-gray-700',
  DELIVERED: 'bg-teal-100 text-teal-800',
  COMPLETED: 'bg-emerald-200 text-emerald-900',
  SUBMITTED: 'bg-blue-100 text-blue-800',
  OUTBID: 'bg-orange-100 text-orange-800',
  COUNTERED: 'bg-yellow-100 text-yellow-800',
  ACCEPTED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  EXPIRED: 'bg-gray-200 text-gray-700',
};

export const StatusBadge = ({ status, testId }) => (
  <Badge className={`${STATUS_STYLES[status] || 'bg-gray-100 text-gray-800'} font-medium tracking-wide`} data-testid={testId || `status-${status}`}>
    {(status || '').replace(/_/g, ' ')}
  </Badge>
);

const fmt = (secs) => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const Countdown = ({ seconds, onExpire, testId }) => {
  const [left, setLeft] = useState(seconds || 0);
  useEffect(() => { setLeft(seconds || 0); }, [seconds]);
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setInterval(() => setLeft((l) => {
      if (l <= 1) { clearInterval(t); onExpire && onExpire(); return 0; }
      return l - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const urgent = left > 0 && left < 3600;
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-sm ${left <= 0 ? 'text-gray-500' : urgent ? 'text-red-600' : 'text-[#1A4D2E]'}`} data-testid={testId || 'countdown'}>
      <Clock className="w-4 h-4" />
      {left <= 0 ? 'Bidding closed' : `Bidding closes in: ${fmt(left)}`}
    </span>
  );
};

const ICONS = { fire: Flame, up: TrendingUp, balanced: Scale, down: TrendingDown };
const ICON_COLORS = { fire: 'text-red-600 bg-red-50', up: 'text-green-700 bg-green-50', balanced: 'text-gray-700 bg-gray-100', down: 'text-blue-700 bg-blue-50' };

export const MarketIndicator = ({ item, compact }) => {
  if (!item) return null;
  const Icon = ICONS[item.icon] || Scale;
  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${ICON_COLORS[item.icon]}`} data-testid={`market-indicator-${item.vegetable_name}-${item.destination}`} title={item.category}>
      <Icon className="w-3.5 h-3.5" />
      <span>{item.indicator}</span>
      {!compact && <span className="opacity-70">· Supply {item.supply_kg}kg / Demand {item.demand_kg}kg</span>}
    </div>
  );
};

export const ConfirmDialog = ({ open, onOpenChange, title, description, rows = [], confirmLabel = 'Confirm', onConfirm, destructive, testId = 'confirm-dialog', children }) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent data-testid={testId}>
      <AlertDialogHeader>
        <AlertDialogTitle style={{ fontFamily: "'Playfair Display', serif" }}>{title}</AlertDialogTitle>
        {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
      </AlertDialogHeader>
      {rows.length > 0 && (
        <div className="rounded-lg border border-[#E2E2DC] divide-y divide-[#E2E2DC] text-sm">
          {rows.map(([k, v], i) => (
            <div key={i} className={`flex justify-between px-4 py-2 ${i === rows.length - 1 ? 'font-semibold bg-[#E8F5E9]' : ''}`}>
              <span className="text-[#71717A]">{k}</span>
              <span className="font-mono text-[#1A1A1A]">{v}</span>
            </div>
          ))}
        </div>
      )}
      {children}
      <AlertDialogFooter>
        <AlertDialogCancel data-testid={`${testId}-cancel`}>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm} className={destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1A4D2E] hover:bg-[#143D24]'} data-testid={`${testId}-confirm`}>
          {confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
