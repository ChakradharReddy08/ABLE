import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { TrainFront, MapPin, ArrowRight } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

import { API_URL } from '../config';
const CITIES = [['kolkata', 'Kolkata'], ['chennai', 'Chennai'], ['delhi', 'Delhi']];

export const HomePriceTable = ({ prices }) => (
  <section className="py-16 lg:py-24" id="prices" data-testid="home-prices-section">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between mb-8 gap-4 flex-wrap">
        <div>
          <h2 className="text-3xl md:text-4xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>Today's Market Prices</h2>
          <p className="text-[#4A4A4A] mt-2">Live rates per kg in Kolkata, Chennai and Delhi — no login required</p>
        </div>
        <Link to="/prices"><Button variant="outline" className="rounded-full border-[#1A4D2E] text-[#1A4D2E]" data-testid="home-view-all-prices">All prices <ArrowRight className="w-4 h-4 ml-1" /></Button></Link>
      </div>
      <div className="bg-white rounded-2xl border border-[#E2E2DC] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F9F9F5]"><tr>
            <th className="px-4 py-3 text-left font-medium text-[#4A4A4A]">Vegetable</th>
            {CITIES.map(([v, l]) => <th key={v} className="px-4 py-3 text-right font-medium text-[#4A4A4A]">{l} (₹/kg)</th>)}
          </tr></thead>
          <tbody>
            {prices.map((p) => (
              <tr key={p.id} className="border-t border-[#E2E2DC] hover:bg-[#F9F9F5]" data-testid={`home-price-row-${p.vegetable_name}`}>
                <td className="px-4 py-3 font-medium">{p.vegetable_name}</td>
                <td className="px-4 py-3 text-right font-mono">₹{p.kolkata_price}</td>
                <td className="px-4 py-3 text-right font-mono">₹{p.chennai_price}</td>
                <td className="px-4 py-3 text-right font-mono">₹{p.delhi_price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </section>
);

export const HomeStations = () => {
  const [points, setPoints] = useState([]);
  useEffect(() => { axios.get(`${API_URL}/collection-points`).then((r) => setPoints(r.data)).catch(() => {}); }, []);
  const groups = points.reduce((acc, p) => { (acc[p.city] = acc[p.city] || []).push(p); return acc; }, {});
  return (
    <section className="py-16 lg:py-24 bg-[#1A4D2E] text-white" id="stations" data-testid="home-stations-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-2"><TrainFront className="w-8 h-8 text-[#FFD700]" /><h2 className="text-3xl md:text-4xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>Railway Station Collection Points</h2></div>
        <p className="text-white/70 mb-10 max-w-2xl">Farmers drop produce at the nearest station; buyers pick up at their city station. Here is the full network.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(groups).map(([city, pts]) => (
            <div key={city} className="bg-white/10 rounded-xl p-5 backdrop-blur" data-testid={`home-station-city-${city}`}>
              <h3 className="font-semibold capitalize text-[#FFD700] mb-3">{city}</h3>
              <ul className="space-y-2 text-sm">
                {pts.map((p) => <li key={p.id} className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0" /><span><span className="font-medium">{p.name}</span><br /><span className="text-white/60">{p.address}</span></span></li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const HomeCalculator = ({ prices }) => {
  const [veg, setVeg] = useState('');
  const [qty, setQty] = useState('');
  const [city, setCity] = useState('');
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!veg || !qty || !city) { setResult(null); return; }
    axios.post(`${API_URL}/calculator?vegetable_name=${encodeURIComponent(veg)}&quantity_kg=${qty}&destination_city=${city}`).then((r) => setResult(r.data)).catch(() => setResult(null));
  }, [veg, qty, city]);
  return (
    <section className="py-16 lg:py-24 bg-[#E8F5E9]" id="calculator" data-testid="home-calculator-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div>
          <h2 className="text-3xl md:text-4xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>Quick Earnings Calculator</h2>
          <p className="text-[#4A4A4A] mt-3 mb-6">(Quantity × market rate) − ₹5/kg transport − ₹1/kg commission. Try it instantly.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div><Label>Vegetable</Label>
              <Select value={veg} onValueChange={setVeg}><SelectTrigger data-testid="home-calc-vegetable"><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>{prices.map((p) => <SelectItem key={p.id} value={p.vegetable_name}>{p.vegetable_name}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Quantity (kg)</Label><Input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 500" data-testid="home-calc-quantity" /></div>
            <div><Label>Destination</Label>
              <Select value={city} onValueChange={setCity}><SelectTrigger data-testid="home-calc-city"><SelectValue placeholder="City" /></SelectTrigger>
                <SelectContent>{CITIES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
          </div>
        </div>
        <div className="bg-[#1A4D2E] rounded-2xl p-6 text-white min-h-[220px] flex flex-col justify-center" data-testid="home-calc-result">
          {result ? (
            <div className="space-y-2">
              <div className="flex justify-between border-b border-white/20 py-2"><span className="text-white/70">Gross ({result.quantity_kg} kg × ₹{result.rate_per_kg})</span><span className="font-mono">₹{result.gross_amount.toFixed(2)}</span></div>
              <div className="flex justify-between border-b border-white/20 py-2"><span className="text-white/70">Transport (₹5/kg)</span><span className="font-mono text-red-300">−₹{result.transport_cost.toFixed(2)}</span></div>
              <div className="flex justify-between border-b border-white/20 py-2"><span className="text-white/70">Commission (₹1/kg)</span><span className="font-mono text-red-300">−₹{result.commission.toFixed(2)}</span></div>
              <div className="flex justify-between pt-3"><span className="font-semibold">Net Earnings</span><span className="text-2xl font-bold text-[#FFD700] font-mono" data-testid="home-calc-net">₹{result.net_earnings.toFixed(2)}</span></div>
            </div>
          ) : <p className="text-white/70 text-center">Select a vegetable, quantity and destination to see your net earnings.</p>}
        </div>
      </div>
    </section>
  );
};
