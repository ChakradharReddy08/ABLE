import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { StatusBadge, inr } from '../../components/bidding/Shared';

import { API_URL, BACKEND_URL } from '../../config';

const PricingSettings = () => {
  const [form, setForm] = useState(null);
  useEffect(() => { axios.get(`${API_URL}/settings/pricing`).then((r) => setForm(r.data)).catch(() => {}); }, []);
  const save = async (e) => {
    e.preventDefault();
    try {
      const r = await axios.put(`${API_URL}/admin/settings/pricing`, { service_fee_per_kg: Number(form.service_fee_per_kg), default_transport_per_kg: Number(form.default_transport_per_kg), commission_per_kg: Number(form.commission_per_kg) });
      setForm(r.data);
      toast.success('Pricing settings saved');
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to save'); }
  };
  if (!form) return null;
  return (
    <form onSubmit={save} className="bg-white rounded-xl border border-[#E2E2DC] p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end" data-testid="pricing-settings-form">
      <div><Label>Service fee (₹/kg) — bidding</Label><Input type="number" step="0.5" min="0" value={form.service_fee_per_kg} onChange={(e) => setForm({ ...form, service_fee_per_kg: e.target.value })} data-testid="service-fee-input" /></div>
      <div><Label>Default transport (₹/kg)</Label><Input type="number" step="0.5" min="0" value={form.default_transport_per_kg} onChange={(e) => setForm({ ...form, default_transport_per_kg: e.target.value })} data-testid="default-transport-input" /></div>
      <div><Label>Commission (₹/kg) — calculator</Label><Input type="number" step="0.5" min="0" value={form.commission_per_kg} onChange={(e) => setForm({ ...form, commission_per_kg: e.target.value })} data-testid="commission-input" /></div>
      <Button type="submit" className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid="save-settings-btn">Save Settings</Button>
    </form>
  );
};

export default function BiddingAdmin() {
  const [payments, setPayments] = useState([]);
  const [transports, setTransports] = useState([]);

  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([axios.get(`${API_URL}/payments`), axios.get(`${API_URL}/transport`)]);
      setPayments(p.data); setTransports(t.data);
    } catch (e) { toast.error('Failed to load'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const advance = async (id) => {
    try { await axios.post(`${API_URL}/payments/${id}/advance`); toast.success('Payment advanced'); load(); } catch (e) { toast.error(e.response?.data?.detail || 'Failed'); }
  };
  const transport = async (requestId, status) => {
    try { await axios.put(`${API_URL}/transport/${requestId}/status`, { status }); toast.success('Transport updated'); load(); } catch (e) { toast.error(e.response?.data?.detail || 'Failed'); }
  };
  const tFor = (rid) => transports.find((t) => t.request_id === rid);

  return (
    <div data-testid="bidding-admin-page" className="space-y-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>Bidding, Payments & Transport</h1>
        <p className="text-[#71717A]">Configure fees and manage accepted deals</p>
      </div>
      <PricingSettings />
      <div>
        <h2 className="text-lg font-semibold mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>Accepted Deals ({payments.length})</h2>
        {payments.length === 0 && <p className="text-[#71717A]" data-testid="no-deals">No accepted bids yet.</p>}
        <div className="space-y-4">
          {payments.map((p) => {
            const t = tFor(p.request_id);
            return (
              <div key={p.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6" data-testid={`deal-${p.id}`}>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#71717A]">{p.request_code}</p>
                    <h3 className="font-semibold">{p.vegetable_name} · {p.quantity_kg} kg · {p.trader_name}</h3>
                    <p className="text-sm text-[#71717A]">Sale {inr(p.total_sale_amount)} · Transport {inr(p.transport_cost)} · Fee {inr(p.service_fee)} · Farmer {inr(p.final_farmer_amount)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={p.status} testId={`admin-payment-status-${p.id}`} />
                    {t && <StatusBadge status={t.status} testId={`admin-transport-status-${p.id}`} />}
                    {p.status !== 'PAYMENT_COMPLETED' && <Button size="sm" onClick={() => advance(p.id)} className="bg-[#1A4D2E] text-white rounded-full" data-testid={`admin-advance-payment-${p.id}`}>Advance Payment</Button>}
                    {p.status === 'PAYMENT_COMPLETED' && t?.status === 'PENDING' && <Button size="sm" variant="outline" onClick={() => transport(p.request_id, 'IN_TRANSIT')} className="rounded-full" data-testid={`admin-start-transport-${p.id}`}>Start Transport</Button>}
                    {p.status === 'PAYMENT_COMPLETED' && t?.status === 'IN_TRANSIT' && <Button size="sm" variant="outline" onClick={() => transport(p.request_id, 'DELIVERED')} className="rounded-full" data-testid={`admin-mark-delivered-${p.id}`}>Mark Delivered</Button>}
                  </div>
                </div>
                {t && <p className="text-xs text-[#71717A] mt-2">Drop-off: {t.pickup_station || '—'} · Delivery: {t.delivery_point || t.destination}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
