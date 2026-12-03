import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Filter, Gavel, MapPin, Users, CreditCard, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { StatusBadge, Countdown, ConfirmDialog, MarketIndicator, inr } from '../../components/bidding/Shared';
import { fileUrl } from '../../components/bidding/Extras';
import RazorpayCheckoutModal from '../../components/RazorpayCheckoutModal';

import { API_URL, BACKEND_URL } from '../../config';
const CITIES = [['kolkata', 'Kolkata'], ['chennai', 'Chennai'], ['delhi', 'Delhi']];

export const BidForm = ({ request, existing, settings, onDone, onCancel }) => {
  const [form, setForm] = useState({
    bid_price_per_kg: existing?.bid_price_per_kg ?? '',
    quantity_kg: existing?.quantity_kg ?? request.quantity_kg,
    destination: existing?.destination ?? request.destination_city ?? 'kolkata',
    transport_cost_per_kg: existing?.transport_cost_per_kg ?? settings?.default_transport_per_kg ?? 5,
    expected_delivery_date: existing?.expected_delivery_date ?? '',
    message: existing?.message ?? '',
  });
  const [confirm, setConfirm] = useState(false);
  const fee = settings?.service_fee_per_kg ?? 2;
  const price = Number(form.bid_price_per_kg) || 0;
  const qty = Number(form.quantity_kg) || 0;
  const transport = Number(form.transport_cost_per_kg) || 0;
  const total = price * qty;
  const net = price - transport - fee;
  const errors = [];
  if (price <= 0) errors.push('Bid price must be greater than zero');
  if (qty <= 0) errors.push('Quantity must be greater than zero');
  if (qty > request.quantity_kg) errors.push(`Quantity cannot exceed ${request.quantity_kg} kg`);
  if (transport < 0) errors.push('Transport cost cannot be negative');
  if (request.min_price_per_kg && price > 0 && price < request.min_price_per_kg) errors.push(`Farmer expects at least ${inr(request.min_price_per_kg)}/kg`);

  const submit = async () => {
    try {
      const body = { ...form, bid_price_per_kg: price, quantity_kg: qty, transport_cost_per_kg: transport, expected_delivery_date: form.expected_delivery_date || null, message: form.message || null };
      if (existing) await axios.put(`${API_URL}/bids/${existing.id}`, body);
      else await axios.post(`${API_URL}/bids`, { ...body, request_id: request.id });
      toast.success(existing ? 'Bid updated' : 'Bid placed successfully');
      setConfirm(false);
      onDone();
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to place bid'); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="space-y-4" data-testid="bid-form">
      <div className="grid grid-cols-2 gap-4">
        <div><Label>Bid price (₹/kg)</Label><Input type="number" min="0" step="0.5" value={form.bid_price_per_kg} onChange={set('bid_price_per_kg')} data-testid="bid-price-input" /></div>
        <div><Label>Quantity (kg) · max {request.quantity_kg}</Label><Input type="number" min="1" max={request.quantity_kg} value={form.quantity_kg} onChange={set('quantity_kg')} data-testid="bid-quantity-input" /></div>
        <div>
          <Label>Destination</Label>
          <Select value={form.destination} onValueChange={(v) => setForm({ ...form, destination: v })}>
            <SelectTrigger data-testid="bid-destination-select"><SelectValue /></SelectTrigger>
            <SelectContent>{CITIES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><Label>Est. transport (₹/kg)</Label><Input type="number" min="0" step="0.5" value={form.transport_cost_per_kg} onChange={set('transport_cost_per_kg')} data-testid="bid-transport-input" /></div>
        <div className="col-span-2"><Label>Expected delivery date</Label><Input type="date" value={form.expected_delivery_date} onChange={set('expected_delivery_date')} data-testid="bid-delivery-date-input" /></div>
        <div className="col-span-2"><Label>Message to farmer</Label><Textarea value={form.message} onChange={set('message')} data-testid="bid-message-input" /></div>
      </div>
      <div className="rounded-lg bg-[#E8F5E9] p-4 text-sm space-y-1" data-testid="bid-summary">
        <div className="flex justify-between"><span>Total bid value</span><span className="font-mono font-semibold" data-testid="bid-total-value">{inr(total)}</span></div>
        <div className="flex justify-between text-[#4A4A4A]"><span>Farmer net (bid − transport − ₹{fee} fee)</span><span className="font-mono">{inr(net)}/kg · {inr(net * qty)}</span></div>
      </div>
      {errors.length > 0 && <ul className="text-sm text-red-600 list-disc pl-5" data-testid="bid-errors">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button disabled={errors.length > 0} onClick={() => setConfirm(true)} className="bg-[#1A4D2E] hover:bg-[#143D24] text-white" data-testid="review-bid-btn">{existing ? 'Review Update' : 'Review Bid'}</Button>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={existing ? 'Confirm bid update' : 'Confirm your bid'}
        rows={[['Vegetable', request.vegetable_name], ['Quantity', `${qty} kg`], ['Bid price', `${inr(price)}/kg`], ['Destination', form.destination], ['Transport', `${inr(transport)}/kg`], ['Total bid value', inr(total)]]}
        confirmLabel={existing ? 'Update Bid' : 'Place Bid'} onConfirm={submit} testId="bid-confirm-dialog" />
    </div>
  );
};

const RequestCard = ({ r, indicator, onBid, onBuy }) => (
  <div className="bg-white rounded-xl border border-[#E2E2DC] p-6 flex flex-col hover:border-[#1A4D2E]/40 transition-all shadow-sm" data-testid={`market-request-${r.id}`}>
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <p className="text-xs font-mono text-[#71717A]">{r.request_code}</p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            <ShieldCheck className="w-3 h-3" /> Admin Verified
          </span>
        </div>
        <h3 className="text-lg font-semibold text-[#1A1A1A]">{r.vegetable_name} · {r.quantity_kg} kg</h3>
        <p className="text-sm text-[#71717A] inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {r.farmer_location || '—'} {r.destination_city && <>→ <span className="capitalize">{r.destination_city}</span></>}</p>
      </div>
      <StatusBadge status={r.request_status} />
    </div>
    {r.images?.length > 0 && (
      <div className="flex gap-2 mt-3">{r.images.slice(0, 3).map((i) => <img key={i} src={fileUrl(i)} alt="" className="w-14 h-14 rounded object-cover border border-[#E2E2DC]" />)}</div>
    )}
    <div className="grid grid-cols-2 gap-2 mt-4 text-sm">
      <div className="p-2 bg-[#F9F9F5] rounded"><p className="text-xs text-[#71717A]">Price</p><p className="font-mono font-semibold text-[#1A4D2E]">{inr(r.min_price_per_kg || r.rate_per_kg)}/kg</p></div>
      <div className="p-2 bg-[#F9F9F5] rounded"><p className="text-xs text-[#71717A]">Quality</p><p>{r.quality_grade || 'Grade A'}</p></div>
      <div className="p-2 bg-[#F9F9F5] rounded"><p className="text-xs text-[#71717A]">Farmer</p><p className="truncate font-medium">{r.farmer_name || 'Farmer'}</p></div>
      <div className="p-2 bg-[#F9F9F5] rounded"><p className="text-xs text-[#71717A]">Bids</p><p className="inline-flex items-center gap-1" data-testid={`bid-count-${r.id}`}><Users className="w-3.5 h-3.5" /> {r.bid_count}</p></div>
    </div>
    {indicator && <div className="mt-3"><MarketIndicator item={indicator} compact /></div>}
    <div className="mt-4 pt-3 border-t border-[#E2E2DC] flex items-center justify-between gap-2 flex-wrap">
      <Countdown seconds={r.seconds_remaining} testId={`countdown-${r.id}`} />
      <div className="flex items-center gap-2">
        <Button onClick={() => onBid(r)} variant="outline" size="sm" className="rounded-full text-xs" data-testid={`place-bid-btn-${r.id}`}>
          <Gavel className="w-3.5 h-3.5 mr-1" /> {r.my_bid ? 'Update Bid' : 'Bid'}
        </Button>
        <Button onClick={() => onBuy(r)} size="sm" className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full text-xs font-semibold shadow-sm px-4" data-testid={`buy-now-btn-${r.id}`}>
          <CreditCard className="w-3.5 h-3.5 mr-1.5" /> Buy Now
        </Button>
      </div>
    </div>
    {r.my_bid && <div className="text-xs text-[#71717A] mt-2 flex items-center gap-2 flex-wrap" data-testid={`my-bid-info-${r.id}`}><span>Your bid: {inr(r.my_bid.bid_price_per_kg)}/kg × {r.my_bid.quantity_kg} kg</span><StatusBadge status={r.my_bid.status} /></div>}
  </div>
);

export default function Marketplace() {
  const [requests, setRequests] = useState([]);
  const [indicators, setIndicators] = useState([]);
  const [settings, setSettings] = useState(null);
  const [vegetables, setVegetables] = useState([]);
  const [filters, setFilters] = useState({ vegetable: '', location: '', destination: '', min_qty: '', max_qty: '', min_price: '', max_price: '', closing_soon: false });
  const [active, setActive] = useState(null);
  const [activeBuy, setActiveBuy] = useState(null);

  const load = useCallback(async () => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v !== false));
    try {
      const [r, i] = await Promise.all([axios.get(`${API_URL}/marketplace/requests`, { params }), axios.get(`${API_URL}/market/indicators`)]);
      setRequests(r.data);
      setIndicators(i.data);
    } catch (e) { toast.error('Failed to load marketplace'); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    axios.get(`${API_URL}/settings/pricing`).then((r) => setSettings(r.data)).catch(() => {});
    axios.get(`${API_URL}/prices`).then((r) => setVegetables(r.data)).catch(() => {});
  }, []);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const ind = (r) => indicators.find((i) => i.vegetable_name === r.vegetable_name && i.destination === (r.destination_city || 'any'));

  return (
    <div data-testid="marketplace-page">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>Marketplace</h1>
      <p className="text-[#71717A] mb-6">Admin-verified produce listings — buy directly with Razorpay or place your bid</p>

      <div className="bg-white/90 backdrop-blur rounded-xl border border-[#E2E2DC] p-4 mb-6 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 items-end" data-testid="marketplace-filters">
        <div className="col-span-2 lg:col-span-1">
          <Label className="text-xs">Vegetable</Label>
          <Select value={filters.vegetable || 'all'} onValueChange={(v) => setFilters({ ...filters, vegetable: v === 'all' ? '' : v })}>
            <SelectTrigger data-testid="filter-vegetable"><SelectValue placeholder="All" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All</SelectItem>{vegetables.map((v) => <SelectItem key={v.id} value={v.vegetable_name}>{v.vegetable_name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><Label className="text-xs">Location</Label><Input placeholder="e.g. Nashik" value={filters.location} onChange={set('location')} data-testid="filter-location" /></div>
        <div>
          <Label className="text-xs">Destination</Label>
          <Select value={filters.destination || 'all'} onValueChange={(v) => setFilters({ ...filters, destination: v === 'all' ? '' : v })}>
            <SelectTrigger data-testid="filter-destination"><SelectValue placeholder="All" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All</SelectItem>{CITIES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><Label className="text-xs">Min qty</Label><Input type="number" value={filters.min_qty} onChange={set('min_qty')} data-testid="filter-min-qty" /></div>
        <div><Label className="text-xs">Max qty</Label><Input type="number" value={filters.max_qty} onChange={set('max_qty')} data-testid="filter-max-qty" /></div>
        <div><Label className="text-xs">Min ₹/kg</Label><Input type="number" value={filters.min_price} onChange={set('min_price')} data-testid="filter-min-price" /></div>
        <div><Label className="text-xs">Max ₹/kg</Label><Input type="number" value={filters.max_price} onChange={set('max_price')} data-testid="filter-max-price" /></div>
        <Button variant={filters.closing_soon ? 'default' : 'outline'} onClick={() => setFilters({ ...filters, closing_soon: !filters.closing_soon })} className={`rounded-full ${filters.closing_soon ? 'bg-[#1A4D2E]' : ''}`} data-testid="filter-closing-soon">
          <Filter className="w-4 h-4 mr-1" /> Closing soon
        </Button>
      </div>

      {indicators.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6" data-testid="market-indicators">
          {indicators.slice(0, 6).map((i) => <div key={`${i.vegetable_name}-${i.destination}`} className="flex items-center gap-1 text-xs"><span className="text-[#4A4A4A]">{i.vegetable_name} <span className="capitalize">({i.destination})</span></span><MarketIndicator item={i} compact /></div>)}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-12 text-center text-[#71717A]" data-testid="no-open-requests">No open requests match your filters.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{requests.map((r) => <RequestCard key={r.id} r={r} indicator={ind(r)} onBid={setActive} onBuy={setActiveBuy} />)}</div>
      )}

      {/* Place / Update Bid Dialog */}
      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-lg" data-testid="place-bid-dialog">
          <DialogHeader><DialogTitle style={{ fontFamily: "'Playfair Display', serif" }}>{active?.my_bid ? 'Update your bid' : 'Place a bid'} · {active?.vegetable_name} {active?.quantity_kg} kg</DialogTitle></DialogHeader>
          {active && <BidForm request={active} existing={active.my_bid} settings={settings} onDone={() => { setActive(null); load(); }} onCancel={() => setActive(null)} />}
          <DialogFooter />
        </DialogContent>
      </Dialog>

      {/* Razorpay Instant Checkout Modal */}
      <RazorpayCheckoutModal
        open={!!activeBuy}
        onOpenChange={(o) => !o && setActiveBuy(null)}
        item={activeBuy}
        onSuccess={() => {
          load();
        }}
      />
    </div>
  );
}
