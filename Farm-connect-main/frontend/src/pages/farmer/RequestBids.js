import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, Trophy, MapPin, Truck, CreditCard, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { StatusBadge, Countdown, ConfirmDialog, inr } from '../../components/bidding/Shared';
import { AuditTimeline, fileUrl } from '../../components/bidding/Extras';

import { API_URL, BACKEND_URL } from '../../config';

const Recommendation = ({ rec }) => {
  if (!rec || !rec.bid_count) return null;
  return (
    <div className="bg-white rounded-xl border border-[#E2E2DC] p-6" data-testid="price-recommendation">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>Price Recommendation</h3>
        <span className="text-xs bg-[#FFF8E1] text-[#8A6508] px-2 py-1 rounded-full">System recommendation</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
        {[
          ['Best Net Return', `${inr(rec.best_net_per_kg)}/kg`, 'best-net'],
          ['Highest Bid', `${inr(rec.highest_bid)}/kg`, 'highest-bid'],
          ['Average Bid', `${inr(rec.average_bid)}/kg`, 'average-bid'],
          ['Recommended Range', `${inr(rec.recommended_range[0])}–${inr(rec.recommended_range[1])}/kg`, 'recommended-range'],
        ].map(([l, v, id]) => (
          <div key={id} className="p-3 bg-[#F9F9F5] rounded-lg" data-testid={`rec-${id}`}>
            <p className="text-xs text-[#71717A]">{l}</p>
            <p className="font-mono font-bold text-[#1A4D2E] mt-1">{v}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-[#71717A] mt-3">{rec.label}. The platform optimises for your NET return (bid − transport − service fee), not the highest headline bid.</p>
    </div>
  );
};

const BidCard = ({ bid, isBest, canAct, onAccept, onReject, onCounter }) => {
  const active = ['SUBMITTED', 'OUTBID', 'COUNTERED'].includes(bid.status);
  const pendingCounter = bid.counter_offers?.find((c) => c.status === 'pending' && c.from_role === 'farmer');
  return (
    <div className={`bg-white rounded-xl border p-6 ${isBest ? 'border-[#FFD700] ring-2 ring-[#FFD700]/40' : 'border-[#E2E2DC]'}`} data-testid={`bid-card-${bid.id}`}>
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-[#1A1A1A]">{bid.trader_name}</h3>
            <span className="text-sm text-[#71717A]">· {bid.trader_company}</span>
            <StatusBadge status={bid.status} testId={`bid-status-${bid.id}`} />
            {isBest && active && (
              <span className="inline-flex items-center gap-1 text-xs bg-[#FFD700]/30 text-[#8A6508] px-2 py-0.5 rounded-full font-medium" data-testid={`best-net-badge-${bid.id}`}>
                <Trophy className="w-3 h-3" /> Highest net return
              </span>
            )}
          </div>
          <p className="text-sm text-[#71717A] mt-1">
            Destination: <span className="capitalize">{bid.destination}</span> · Qty {bid.quantity_kg} kg · {new Date(bid.created_at).toLocaleString()}
            {bid.expected_delivery_date && ` · Delivery ${bid.expected_delivery_date}`}
          </p>
          {bid.message && <p className="text-sm text-[#4A4A4A] mt-2 italic">“{bid.message}”</p>}
        </div>
        <div className="text-right">
          <p className="text-xs text-[#71717A]">Net to you</p>
          <p className="text-2xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }} data-testid={`bid-net-total-${bid.id}`}>{inr(bid.net_total)}</p>
          <p className="text-xs text-[#71717A] font-mono">{inr(bid.net_per_kg)}/kg × {bid.quantity_kg} kg</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-4 text-sm">
        {[
          ['Bid price', `${inr(bid.bid_price_per_kg)}/kg`, ''],
          ['Total bid value', inr(bid.total_bid_value), ''],
          ['Transport', `− ${inr(bid.transport_cost_per_kg)}/kg`, 'text-red-600'],
          ['Service fee', `− ${inr(bid.service_fee_per_kg)}/kg`, 'text-red-600'],
          ['= Net return', `${inr(bid.net_per_kg)}/kg`, 'text-[#1A4D2E] font-semibold'],
        ].map(([l, v, cls]) => (
          <div key={l} className="p-2 bg-[#F9F9F5] rounded">
            <p className="text-xs text-[#71717A]">{l}</p>
            <p className={`font-mono ${cls}`}>{v}</p>
          </div>
        ))}
      </div>

      {bid.history?.length > 1 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-[#1A4D2E]">Negotiation history ({bid.history.length})</summary>
          <ul className="mt-2 space-y-1 text-[#4A4A4A]">
            {bid.history.map((h, i) => (
              <li key={i} className="flex justify-between border-b border-[#E2E2DC] py-1">
                <span className="capitalize">{h.by}: {h.note || '—'}</span>
                <span className="font-mono">{inr(h.price_per_kg)}/kg · {new Date(h.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {pendingCounter && <p className="mt-3 text-sm text-[#8A6508] bg-[#FFF8E1] p-2 rounded" data-testid={`pending-counter-${bid.id}`}>Counter offer of {inr(pendingCounter.price_per_kg)}/kg sent — awaiting trader response.</p>}

      {canAct && active && (
        <div className="flex flex-wrap gap-3 mt-4">
          <Button onClick={() => onAccept(bid)} className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid={`accept-bid-btn-${bid.id}`}>Accept Bid</Button>
          <Button onClick={() => onReject(bid)} variant="outline" className="border-red-300 text-red-700 hover:bg-red-50 rounded-full" data-testid={`reject-bid-btn-${bid.id}`}>Reject Bid</Button>
          {!pendingCounter && <Button onClick={() => onCounter(bid)} variant="outline" className="rounded-full" data-testid={`counter-bid-btn-${bid.id}`}>Counter Offer</Button>}
        </div>
      )}
    </div>
  );
};

const DealPanel = ({ data, onRefresh }) => {
  const { request, payment, transport, bids } = data;
  const accepted = bids.find((b) => b.id === request.accepted_bid_id);
  if (!accepted) return null;
  const complete = async () => {
    try {
      await axios.post(`${API_URL}/sell-requests/${request.id}/complete`);
      toast.success('Sale completed');
      onRefresh();
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed'); }
  };
  return (
    <div className="bg-[#1A4D2E] text-white rounded-xl p-6" data-testid="deal-panel">
      <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ fontFamily: "'Playfair Display', serif" }}><CheckCircle2 className="w-5 h-5 text-[#FFD700]" /> Accepted Deal with {accepted.trader_name}</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div><p className="text-white/60">Total sale</p><p className="font-mono text-lg">{inr(payment?.total_sale_amount)}</p></div>
        <div><p className="text-white/60">Transport</p><p className="font-mono text-lg text-red-300">− {inr(payment?.transport_cost)}</p></div>
        <div><p className="text-white/60">Service fee</p><p className="font-mono text-lg text-red-300">− {inr(payment?.service_fee)}</p></div>
        <div><p className="text-white/60">Final farmer amount</p><p className="font-mono text-lg text-[#FFD700]" data-testid="final-farmer-amount">{inr(payment?.final_farmer_amount)}</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-4 mt-5 text-sm">
        <span className="inline-flex items-center gap-2"><CreditCard className="w-4 h-4" /> Payment: <StatusBadge status={payment?.status} testId="payment-status" /></span>
        <span className="inline-flex items-center gap-2"><Truck className="w-4 h-4" /> Transport: <StatusBadge status={transport?.status} testId="transport-status" /></span>
        {transport?.pickup_station && <span className="inline-flex items-center gap-1 text-white/80"><MapPin className="w-4 h-4" /> Drop at {transport.pickup_station}</span>}
      </div>
      {request.request_status === 'DELIVERED' && (
        <Button onClick={complete} className="mt-4 bg-[#FFD700] text-[#1A1A1A] hover:bg-[#e6c200] rounded-full" data-testid="complete-sale-btn">Confirm Delivery & Complete Sale</Button>
      )}
    </div>
  );
};

export default function RequestBids() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [dialog, setDialog] = useState(null); // {type, bid}
  const [counterPrice, setCounterPrice] = useState('');
  const [counterMsg, setCounterMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await axios.get(`${API_URL}/bids/request/${id}`);
      setData(r.data);
    } catch (e) { toast.error('Failed to load bids'); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const act = async (url, body, msg) => {
    try {
      await axios.post(url, body);
      toast.success(msg);
      setDialog(null);
      load();
    } catch (e) { toast.error(e.response?.data?.detail || 'Action failed'); }
  };

  if (!data) return <div className="skeleton h-40 rounded-xl" />;
  const { request, bids, recommendation } = data;
  const canAct = !request.accepted_bid_id && ['OPEN', 'BIDDING', 'BIDDING_CLOSED'].includes(request.request_status);
  const bid = dialog?.bid;

  return (
    <div className="space-y-6" data-testid="request-bids-page">
      <Link to="/farmer/my-requests" className="inline-flex items-center gap-1 text-sm text-[#1A4D2E]" data-testid="back-to-requests"><ArrowLeft className="w-4 h-4" /> Back to My Requests</Link>

      <div className="bg-white rounded-xl border border-[#E2E2DC] p-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#71717A]" data-testid="request-code">{request.request_code}</p>
            <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>{request.vegetable_name} · {request.quantity_kg} kg</h1>
            <p className="text-[#71717A] mt-1">
              Min price {inr(request.min_price_per_kg)}/kg · Grade {request.quality_grade || '—'} · From {request.farmer_location || '—'}
              {request.destination_city && <> · To <span className="capitalize">{request.destination_city}</span></>}
              {request.available_date && ` · Available ${request.available_date}`}
            </p>
            {request.description && <p className="text-sm text-[#4A4A4A] mt-2">{request.description}</p>}
            {request.images?.length > 0 && (
              <div className="flex gap-2 mt-3">
                {request.images.map((img) => <img key={img} src={fileUrl(img)} alt="produce" className="w-16 h-16 rounded-lg object-cover border border-[#E2E2DC]" />)}
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge status={request.request_status} testId="request-status" />
            {['OPEN', 'BIDDING'].includes(request.request_status) ? <Countdown seconds={request.seconds_remaining} onExpire={load} /> : <span className="text-sm text-[#71717A]" data-testid="bidding-closed-label">Bidding closed</span>}
            <p className="text-sm text-[#71717A]">{bids.filter((b) => ['SUBMITTED', 'OUTBID', 'COUNTERED'].includes(b.status)).length} active bid(s)</p>
          </div>
        </div>
      </div>

      <DealPanel data={data} onRefresh={load} />
      <Recommendation rec={recommendation} />

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>Bids Received ({bids.length})</h2>
        {bids.length === 0 && <div className="bg-white rounded-xl border border-[#E2E2DC] p-10 text-center text-[#71717A]" data-testid="no-bids">No bids yet. Traders have been notified about your request.</div>}
        {bids.map((b) => (
          <BidCard key={b.id} bid={b} isBest={b.id === recommendation.current_best_bid_id} canAct={canAct}
            onAccept={(x) => setDialog({ type: 'accept', bid: x })} onReject={(x) => setDialog({ type: 'reject', bid: x })}
            onCounter={(x) => { setCounterPrice(''); setCounterMsg(''); setDialog({ type: 'counter', bid: x }); }} />
        ))}
      </div>

      <AuditTimeline requestId={request.id} />

      {bid && (
        <ConfirmDialog open={dialog.type === 'accept'} onOpenChange={() => setDialog(null)} title="Accept this bid?" description="Do you want to accept this bid? All other active bids will be closed and the request will move to BID SELECTED."
          rows={[['Trader', `${bid.trader_name} (${bid.trader_company})`], ['Vegetable', request.vegetable_name], ['Quantity', `${bid.quantity_kg} kg`], ['Bid price', `${inr(bid.bid_price_per_kg)}/kg`], ['Transport cost', `− ${inr(bid.transport_cost_per_kg)}/kg`], ['Service fee', `− ${inr(bid.service_fee_per_kg)}/kg`], ['Final farmer amount', `${inr(bid.net_total)} (${inr(bid.net_per_kg)}/kg)`]]}
          confirmLabel="Yes, Accept Bid" onConfirm={() => act(`${API_URL}/bids/${bid.id}/accept`, {}, 'Bid accepted! Trader notified.')} testId="accept-dialog" />
      )}
      {bid && (
        <ConfirmDialog open={dialog.type === 'reject'} onOpenChange={() => setDialog(null)} title="Reject this bid?" description={`Reject ${bid.trader_name}'s bid of ${inr(bid.bid_price_per_kg)}/kg? The trader will be notified.`}
          confirmLabel="Reject Bid" destructive onConfirm={() => act(`${API_URL}/bids/${bid.id}/reject`, {}, 'Bid rejected')} testId="reject-dialog" />
      )}
      {bid && (
        <Dialog open={dialog.type === 'counter'} onOpenChange={() => setDialog(null)}>
          <DialogContent data-testid="counter-dialog">
            <DialogHeader><DialogTitle style={{ fontFamily: "'Playfair Display', serif" }}>Send Counter Offer to {bid.trader_name}</DialogTitle></DialogHeader>
            <p className="text-sm text-[#71717A]">Current bid: <span className="font-mono">{inr(bid.bid_price_per_kg)}/kg</span>. Propose a new price per kg.</p>
            <div className="space-y-4">
              <div><Label>Your price (₹/kg)</Label><Input type="number" min="0.5" step="0.5" value={counterPrice} onChange={(e) => setCounterPrice(e.target.value)} data-testid="counter-price-input" /></div>
              <div><Label>Message (optional)</Label><Textarea value={counterMsg} onChange={(e) => setCounterMsg(e.target.value)} data-testid="counter-message-input" /></div>
              {counterPrice && <p className="text-sm bg-[#E8F5E9] p-2 rounded">Net to you at this price: <span className="font-mono font-semibold">{inr(counterPrice - bid.transport_cost_per_kg - bid.service_fee_per_kg)}/kg</span></p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button disabled={!counterPrice || Number(counterPrice) <= 0} className="bg-[#1A4D2E] hover:bg-[#143D24] text-white" onClick={() => act(`${API_URL}/bids/${bid.id}/counter`, { price_per_kg: Number(counterPrice), message: counterMsg || null }, 'Counter offer sent')} data-testid="send-counter-btn">Send Counter Offer</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
