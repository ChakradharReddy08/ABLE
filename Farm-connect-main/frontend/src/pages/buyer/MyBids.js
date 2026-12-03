import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { CreditCard, Truck, Pencil } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { StatusBadge, Countdown, ConfirmDialog, inr } from '../../components/bidding/Shared';
import { AuditTimeline } from '../../components/bidding/Extras';
import { BidForm } from './Marketplace';

import { API_URL, BACKEND_URL } from '../../config';

const CounterPanel = ({ bid, onDone }) => {
  const co = bid.pending_counter;
  const [newPrice, setNewPrice] = useState('');
  const [confirm, setConfirm] = useState(null);
  if (!co) return null;
  const respond = async (action) => {
    try {
      await axios.post(`${API_URL}/counter-offers/${co.id}/respond`, { action, price_per_kg: action === 'new_offer' ? Number(newPrice) : null });
      toast.success(action === 'accept' ? 'Counter offer accepted' : action === 'reject' ? 'Counter offer rejected' : 'New offer sent');
      setConfirm(null);
      onDone();
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed'); }
  };
  return (
    <div className="mt-4 p-4 bg-[#FFF8E1] rounded-lg" data-testid={`counter-panel-${bid.id}`}>
      <p className="text-sm text-[#8A6508] font-medium">Farmer counter offer: <span className="font-mono">{inr(co.price_per_kg)}/kg</span> (your bid {inr(co.previous_price_per_kg)}/kg)</p>
      {co.message && <p className="text-sm text-[#4A4A4A] italic mt-1">“{co.message}”</p>}
      <div className="flex flex-wrap items-end gap-3 mt-3">
        <Button size="sm" onClick={() => setConfirm('accept')} className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid={`accept-counter-btn-${bid.id}`}>Accept Counter Offer</Button>
        <Button size="sm" variant="outline" onClick={() => setConfirm('reject')} className="border-red-300 text-red-700 rounded-full" data-testid={`reject-counter-btn-${bid.id}`}>Reject</Button>
        <div className="flex items-end gap-2">
          <div><Label className="text-xs">New offer (₹/kg)</Label><Input type="number" step="0.5" className="w-28 h-9" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} data-testid={`new-offer-input-${bid.id}`} /></div>
          <Button size="sm" variant="outline" disabled={!newPrice || Number(newPrice) <= 0} onClick={() => setConfirm('new_offer')} className="rounded-full" data-testid={`new-offer-btn-${bid.id}`}>Make New Offer</Button>
        </div>
      </div>
      <ConfirmDialog open={!!confirm} onOpenChange={() => setConfirm(null)}
        title={confirm === 'accept' ? 'Accept counter offer?' : confirm === 'reject' ? 'Reject counter offer?' : 'Send new offer?'}
        rows={confirm === 'new_offer' ? [['New price', `${inr(newPrice)}/kg`], ['Total', inr(Number(newPrice) * bid.quantity_kg)]] : confirm === 'accept' ? [['New price', `${inr(co.price_per_kg)}/kg`], ['Total', inr(co.price_per_kg * bid.quantity_kg)]] : []}
        confirmLabel="Confirm" onConfirm={() => respond(confirm)} testId="counter-confirm-dialog" />
    </div>
  );
};

const DealActions = ({ bid, onDone }) => {
  const p = bid.payment;
  const [confirm, setConfirm] = useState(null);
  if (!p || !['ACCEPTED', 'COMPLETED'].includes(bid.status)) return null;
  const req = bid.request;
  const pay = async () => {
    try { await axios.post(`${API_URL}/payments/${p.id}/advance`); toast.success('Payment updated'); setConfirm(null); onDone(); } catch (e) { toast.error(e.response?.data?.detail || 'Failed'); }
  };
  const transport = async (status) => {
    try { await axios.put(`${API_URL}/transport/${req.id}/status`, { status }); toast.success(`Transport ${status.replace('_', ' ').toLowerCase()}`); setConfirm(null); onDone(); } catch (e) { toast.error(e.response?.data?.detail || 'Failed'); }
  };
  return (
    <div className="mt-4 p-4 bg-[#E8F5E9] rounded-lg" data-testid={`deal-actions-${bid.id}`}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div><p className="text-xs text-[#71717A]">Total sale</p><p className="font-mono font-semibold">{inr(p.total_sale_amount)}</p></div>
        <div><p className="text-xs text-[#71717A]">Transport</p><p className="font-mono">{inr(p.transport_cost)}</p></div>
        <div><p className="text-xs text-[#71717A]">Service fee</p><p className="font-mono">{inr(p.service_fee)}</p></div>
        <div><p className="text-xs text-[#71717A]">Farmer receives</p><p className="font-mono">{inr(p.final_farmer_amount)}</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <span className="inline-flex items-center gap-1 text-sm"><CreditCard className="w-4 h-4" /> <StatusBadge status={p.status} testId={`payment-status-${bid.id}`} /></span>
        <span className="inline-flex items-center gap-1 text-sm"><Truck className="w-4 h-4" /> <StatusBadge status={req?.request_status} testId={`deal-request-status-${bid.id}`} /></span>
        {p.status === 'PAYMENT_PENDING' && <Button size="sm" onClick={() => setConfirm('pay')} className="bg-[#1A4D2E] text-white rounded-full" data-testid={`pay-now-btn-${bid.id}`}>Pay {inr(p.total_sale_amount)} (simulated)</Button>}
        {p.status === 'PAYMENT_PROCESSING' && <Button size="sm" onClick={() => setConfirm('pay')} className="bg-[#1A4D2E] text-white rounded-full" data-testid={`confirm-payment-btn-${bid.id}`}>Confirm Payment</Button>}
        {req?.request_status === 'TRANSPORT' && <Button size="sm" variant="outline" onClick={() => setConfirm('IN_TRANSIT')} className="rounded-full" data-testid={`start-transport-btn-${bid.id}`}>Mark In Transit</Button>}
        {req?.request_status === 'TRANSPORT' && <Button size="sm" variant="outline" onClick={() => setConfirm('DELIVERED')} className="rounded-full" data-testid={`confirm-delivery-btn-${bid.id}`}>Confirm Delivery</Button>}
      </div>
      <ConfirmDialog open={!!confirm} onOpenChange={() => setConfirm(null)}
        title={confirm === 'pay' ? 'Proceed with payment?' : confirm === 'IN_TRANSIT' ? 'Mark goods in transit?' : 'Confirm delivery received?'}
        description={confirm === 'pay' ? 'This is a simulated payment workflow (no real money is moved).' : undefined}
        rows={confirm === 'pay' ? [['Amount', inr(p.total_sale_amount)], ['Status after', p.status === 'PAYMENT_PENDING' ? 'PAYMENT PROCESSING' : 'PAYMENT COMPLETED']] : []}
        confirmLabel="Confirm" onConfirm={() => (confirm === 'pay' ? pay() : transport(confirm))} testId="deal-confirm-dialog" />
    </div>
  );
};

export default function MyBids() {
  const [bids, setBids] = useState([]);
  const [settings, setSettings] = useState(null);
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState(null);

  const load = useCallback(async () => {
    try { const r = await axios.get(`${API_URL}/bids/my`); setBids(r.data); } catch (e) { toast.error('Failed to load bids'); }
  }, []);
  useEffect(() => { load(); axios.get(`${API_URL}/settings/pricing`).then((r) => setSettings(r.data)).catch(() => {}); }, [load]);

  return (
    <div data-testid="my-bids-page">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>My Bids</h1>
      <p className="text-[#71717A] mb-6">Track your bids, negotiations, payments and deliveries</p>

      {bids.length === 0 && <div className="bg-white rounded-xl border border-[#E2E2DC] p-12 text-center text-[#71717A]" data-testid="no-my-bids">You haven't placed any bids yet. Visit the Marketplace.</div>}
      <div className="space-y-4">
        {bids.map((b) => (
          <div key={b.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6" data-testid={`my-bid-${b.id}`}>
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#71717A]">{b.request_code}</p>
                <h3 className="text-lg font-semibold text-[#1A1A1A]">{b.vegetable_name} · {b.quantity_kg} kg</h3>
                <p className="text-sm text-[#71717A]">From {b.farmer_location || '—'} → <span className="capitalize">{b.destination}</span> · Bid placed {new Date(b.created_at).toLocaleString()}</p>
              </div>
              <div className="text-right">
                <StatusBadge status={b.status} testId={`my-bid-status-${b.id}`} />
                <p className="text-xl font-bold text-[#1A4D2E] mt-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{inr(b.bid_price_per_kg)}/kg</p>
                <p className="text-xs text-[#71717A] font-mono">Total {inr(b.total_bid_value)}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm">
              {b.request && <Countdown seconds={b.request.seconds_remaining} testId={`my-bid-countdown-${b.id}`} />}
              {b.request && <StatusBadge status={b.request.request_status} />}
              {b.status === 'OUTBID' && <span className="text-orange-700 text-xs">Another trader currently offers the farmer a higher net return.</span>}
              {['SUBMITTED', 'OUTBID', 'COUNTERED'].includes(b.status) && b.request?.bidding_open && (
                <Button size="sm" variant="outline" onClick={() => setEditing(b)} className="rounded-full ml-auto" data-testid={`update-bid-btn-${b.id}`}><Pencil className="w-3.5 h-3.5 mr-1" /> Update Bid</Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setHistory(history === b.request_id ? null : b.request_id)} data-testid={`history-btn-${b.id}`}>{history === b.request_id ? 'Hide' : 'History'}</Button>
            </div>
            <CounterPanel bid={b} onDone={load} />
            <DealActions bid={b} onDone={load} />
            {history === b.request_id && <div className="mt-4"><AuditTimeline requestId={b.request_id} /></div>}
          </div>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg" data-testid="update-bid-dialog">
          <DialogHeader><DialogTitle>Update bid · {editing?.vegetable_name}</DialogTitle></DialogHeader>
          {editing?.request && <BidForm request={editing.request} existing={editing} settings={settings} onDone={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
