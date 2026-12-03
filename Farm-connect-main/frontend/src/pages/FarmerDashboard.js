import React, { useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { NearbyStation } from '../components/NearbyStation';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { StatusBadge, Countdown, inr } from '../components/bidding/Shared';
import { ImageUpload } from '../components/bidding/Extras';
import RequestBids from './farmer/RequestBids';
import axios from 'axios';
import {
  Home,
  Plus,
  Package,
  Bell,
  Calculator,
  LogOut,
  Menu,
  X,
  MapPin,
  Eye,
  ShieldCheck,
  AlertCircle,
  TrainFront,
  TrendingUp,
  RefreshCw,
  Search
} from 'lucide-react';

import { API_URL } from '../config';

// Sidebar Component
const Sidebar = ({ isOpen, setIsOpen }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const menuItems = [
    { path: '/farmer', icon: <Home className="w-5 h-5" />, label: 'Dashboard' },
    { path: '/farmer/prices', icon: <TrendingUp className="w-5 h-5" />, label: 'Live Market Prices' },
    { path: '/farmer/new-request', icon: <Plus className="w-5 h-5" />, label: 'New Sell Request' },
    { path: '/farmer/my-requests', icon: <Package className="w-5 h-5" />, label: 'My Requests' },
    { path: '/tracking', icon: <TrainFront className="w-5 h-5" />, label: 'Train PNR Tracking' },
    { path: '/farmer/calculator', icon: <Calculator className="w-5 h-5" />, label: 'Calculator' },
    { path: '/farmer/notifications', icon: <Bell className="w-5 h-5" />, label: 'Notifications' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
    toast.success('Logged out successfully');
  };

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
      
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#1A4D2E] text-white transform transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-8">
            <Link to="/farmer" className="flex items-center gap-2">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <span className="text-xl font-bold">A</span>
              </div>
              <span className="text-xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>
                ABLE
              </span>
            </Link>
            <button className="lg:hidden" onClick={() => setIsOpen(false)}>
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* User Info */}
          <div className="mb-8 p-4 bg-white/10 rounded-lg">
            <p className="font-medium">{user?.name}</p>
            <p className="text-sm text-white/70 capitalize">{user?.role}</p>
          </div>

          {/* Navigation */}
          <nav className="space-y-2">
            {menuItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  location.pathname === item.path 
                    ? 'bg-white/20' 
                    : 'hover:bg-white/10'
                }`}
                onClick={() => setIsOpen(false)}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s/g, '-')}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          {/* Logout */}
          <div className="absolute bottom-6 left-6 right-6">
            <Button
              variant="outline"
              onClick={handleLogout}
              className="w-full border-white/30 text-white hover:bg-white/10 rounded-lg"
              data-testid="logout-btn"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
};

// Dashboard Home
const DashboardHome = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [r, d] = await Promise.all([axios.get(`${API_URL}/sell-requests`), axios.get(`${API_URL}/dashboard/farmer`)]);
      setRecentRequests(r.data.slice(0, 5));
      setStats(d.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  return (
    <div className="space-y-8" data-testid="farmer-dashboard">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
          Welcome back, {user?.name}!
        </h1>
        <p className="text-[#71717A] mt-1">Here's your farming business overview</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="farmer-stats">
        {[
          ['Active Requests', stats?.active_requests ?? 0, 'active-requests'],
          ['Total Bids', stats?.total_bids ?? 0, 'total-bids'],
          ['Best Current Bid', stats?.best_current_bid ? `${inr(stats.best_current_bid.net_per_kg)}/kg net` : '—', 'best-bid'],
          ['Accepted Bids', stats?.accepted_bids ?? 0, 'accepted-bids'],
          ['Pending Payments', stats?.pending_payments ?? 0, 'pending-payments'],
          ['Completed Sales', stats?.completed_sales ?? 0, 'completed-sales'],
          ['Quantity Sold', `${stats?.total_quantity_sold ?? 0} kg`, 'quantity-sold'],
          ['Total Earnings', inr(stats?.total_earnings ?? 0), 'total-earnings'],
        ].map(([label, value, id]) => (
          <div key={id} className="bg-white/90 backdrop-blur rounded-xl border border-[#E2E2DC] p-5" data-testid={`stat-${id}`}>
            <p className="text-2xl font-bold text-[#1A4D2E] truncate" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{value}</p>
            <p className="text-xs text-[#71717A] mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="flex gap-4 flex-wrap">
        <Link to="/farmer/new-request">
          <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid="quick-new-request-btn">
            <Plus className="w-4 h-4 mr-2" />
            New Sell Request
          </Button>
        </Link>
        <Link to="/farmer/prices">
          <Button variant="outline" className="border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#E8F5E9] rounded-full">
            <TrendingUp className="w-4 h-4 mr-2" />
            Live Market Prices
          </Button>
        </Link>
      </div>

      <NearbyStation city={user?.city} mode="farmer" />

      {/* Recent Requests */}
      <div className="bg-white/90 backdrop-blur rounded-xl border border-[#E2E2DC] overflow-hidden">
        <div className="p-6 border-b border-[#E2E2DC]">
          <h2 className="text-lg font-semibold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Recent Requests
          </h2>
        </div>
        {recentRequests.length > 0 ? (
          <div className="divide-y divide-[#E2E2DC]">
            {recentRequests.map((request) => (
              <div key={request.id} className="p-4 hover:bg-[#F9F9F5] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[#1A1A1A]">{request.vegetable_name}</p>
                    <p className="text-sm text-[#71717A]">
                      {request.quantity_kg} kg → <span className="capitalize">{request.destination_city || 'any market'}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={request.request_status || 'OPEN'} />
                    <p className="text-sm font-mono text-[#1A4D2E] mt-1">
                      {request.active_bid_count || 0} bid(s)
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-[#71717A]">
            <Package className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>No requests yet. Create your first sell request!</p>
          </div>
        )}
      </div>
    </div>
  );
};

// New Sell Request
const NewSellRequest = () => {
  const navigate = useNavigate();
  const [vegetables, setVegetables] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    vegetable_name: '',
    quantity_kg: '',
    destination_city: '',
    min_price_per_kg: '',
    farmer_location: (user?.city || '').replace(/^./, (c) => c.toUpperCase()),
    available_date: '',
    quality_grade: 'A',
    description: '',
    bidding_hours: '48',
  });
  const [images, setImages] = useState([]);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    fetchVegetables();
  }, []);

  const fetchVegetables = async () => {
    try {
      const response = await axios.get(`${API_URL}/prices`);
      setVegetables(response.data);
    } catch (error) {
      console.error('Failed to fetch vegetables:', error);
    }
  };

  useEffect(() => {
    if (formData.vegetable_name && formData.quantity_kg && formData.destination_city && formData.destination_city !== 'any') {
      calculatePreview();
    } else {
      setPreview(null);
    }
  }, [formData.vegetable_name, formData.quantity_kg, formData.destination_city]); // eslint-disable-line react-hooks/exhaustive-deps

  const calculatePreview = async () => {
    try {
      const response = await axios.post(
        `${API_URL}/calculator?vegetable_name=${encodeURIComponent(formData.vegetable_name)}&quantity_kg=${formData.quantity_kg}&destination_city=${formData.destination_city}`
      );
      setPreview(response.data);
    } catch (error) {
      console.error('Preview calculation failed:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await axios.post(`${API_URL}/sell-requests`, {
        vegetable_name: formData.vegetable_name,
        quantity_kg: parseFloat(formData.quantity_kg),
        destination_city: formData.destination_city && formData.destination_city !== 'any' ? formData.destination_city : null,
        min_price_per_kg: formData.min_price_per_kg ? parseFloat(formData.min_price_per_kg) : null,
        farmer_location: formData.farmer_location || null,
        available_date: formData.available_date || null,
        quality_grade: formData.quality_grade || null,
        description: formData.description || null,
        images,
        bidding_hours: parseFloat(formData.bidding_hours) || 48,
      });
      
      toast.success('Sell request submitted! Awaiting Admin review and approval before going live to buyers.');
      navigate('/farmer/my-requests');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create request');
    } finally {
      setLoading(false);
    }
  };

  const cities = [
    { value: 'kolkata', label: 'Kolkata' },
    { value: 'chennai', label: 'Chennai' },
    { value: 'delhi', label: 'Delhi' }
  ];

  return (
    <div className="max-w-4xl" data-testid="new-sell-request">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Create Sell Request
      </h1>
      <p className="text-[#71717A] mb-8">Fill in the details to sell your vegetables</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="form-group">
              <Label className="form-label">Select Vegetable</Label>
              <Select 
                value={formData.vegetable_name} 
                onValueChange={(v) => setFormData({ ...formData, vegetable_name: v })}
              >
                <SelectTrigger className="input-field" data-testid="vegetable-select">
                  <SelectValue placeholder="Choose a vegetable" />
                </SelectTrigger>
                <SelectContent>
                  {vegetables.map((veg) => (
                    <SelectItem key={veg.id} value={veg.vegetable_name}>
                      {veg.vegetable_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="form-group">
              <Label className="form-label">Quantity (kg)</Label>
              <Input
                type="number"
                min="1"
                step="0.5"
                value={formData.quantity_kg}
                onChange={(e) => setFormData({ ...formData, quantity_kg: e.target.value })}
                className="input-field"
                placeholder="Enter quantity in kg"
                data-testid="quantity-input"
              />
            </div>

            <div className="form-group">
              <Label className="form-label">Preferred Destination (optional)</Label>
              <Select 
                value={formData.destination_city} 
                onValueChange={(v) => setFormData({ ...formData, destination_city: v })}
              >
                <SelectTrigger className="input-field" data-testid="city-select">
                  <SelectValue placeholder="Any market" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any market</SelectItem>
                  {cities.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <Label className="form-label">Min expected price (₹/kg)</Label>
                <Input type="number" min="1" step="0.5" value={formData.min_price_per_kg} onChange={(e) => setFormData({ ...formData, min_price_per_kg: e.target.value })} className="input-field" placeholder="e.g. 25" data-testid="min-price-input" />
              </div>
              <div className="form-group">
                <Label className="form-label">Your location</Label>
                <Input value={formData.farmer_location} onChange={(e) => setFormData({ ...formData, farmer_location: e.target.value })} className="input-field" placeholder="Village / District" data-testid="farmer-location-input" />
              </div>
              <div className="form-group">
                <Label className="form-label">Available date</Label>
                <Input type="date" value={formData.available_date} onChange={(e) => setFormData({ ...formData, available_date: e.target.value })} className="input-field" data-testid="available-date-input" />
              </div>
              <div className="form-group">
                <Label className="form-label">Quality / grade</Label>
                <Select value={formData.quality_grade} onValueChange={(v) => setFormData({ ...formData, quality_grade: v })}>
                  <SelectTrigger className="input-field" data-testid="grade-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Grade A (Premium)</SelectItem>
                    <SelectItem value="B">Grade B (Standard)</SelectItem>
                    <SelectItem value="C">Grade C (Economy)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="form-group col-span-2">
                <Label className="form-label">Bidding duration</Label>
                <Select value={formData.bidding_hours} onValueChange={(v) => setFormData({ ...formData, bidding_hours: v })}>
                  <SelectTrigger className="input-field" data-testid="bidding-duration-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="6">6 hours</SelectItem>
                    <SelectItem value="12">12 hours</SelectItem>
                    <SelectItem value="24">24 hours</SelectItem>
                    <SelectItem value="48">48 hours</SelectItem>
                    <SelectItem value="72">3 days</SelectItem>
                    <SelectItem value="168">7 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="form-group">
              <Label className="form-label">Description</Label>
              <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="input-field" placeholder="Variety, harvest details, packaging…" data-testid="description-input" />
            </div>

            <div className="form-group">
              <Label className="form-label">Photos (optional)</Label>
              <ImageUpload images={images} onChange={setImages} />
            </div>

            <Button
              type="submit"
              disabled={loading || !formData.vegetable_name || !formData.quantity_kg}
              className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full py-6"
              data-testid="submit-btn"
            >
              {loading ? 'Creating...' : 'Create Request & Open Bidding'}
            </Button>
          </form>
        </div>

        {/* Preview */}
        <div>
          {preview ? (
            <div className="bg-[#1A4D2E] rounded-xl p-6 text-white">
              <h3 className="text-lg font-semibold mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>
                Market Rate Reference
              </h3>
              <p className="text-xs text-white/60 mb-4">Based on today's fixed market rate. Trader bids may be higher — you choose the best net return.</p>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-white/20">
                  <span className="text-white/70">Gross Amount</span>
                  <span className="font-mono">₹{preview.gross_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-white/20">
                  <span className="text-white/70">Transport (₹5/kg)</span>
                  <span className="font-mono text-red-300">-₹{preview.transport_cost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-white/20">
                  <span className="text-white/70">Commission (₹1/kg)</span>
                  <span className="font-mono text-red-300">-₹{preview.commission.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-3 mt-2 border-t-2 border-[#FFD700]">
                  <span className="font-semibold">Net Earnings</span>
                  <span className="text-xl font-bold text-[#FFD700]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                    ₹{preview.net_earnings.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#E2E2DC] p-6 h-full flex items-center justify-center text-center">
              <div>
                <Calculator className="w-12 h-12 text-[#E2E2DC] mx-auto mb-4" />
                <p className="text-[#71717A]">Pick a destination to see the market-rate reference. Traders will bid on your request and you select the best net return.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// My Requests
const MyRequests = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await axios.get(`${API_URL}/sell-requests`);
      setRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTrackingStatus = (status) => {
    const statuses = ['awaiting_pickup', 'picked_up', 'in_transit', 'delivered'];
    const current = statuses.indexOf(status);
    return { statuses, current };
  };

  return (
    <div data-testid="my-requests">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        My Sell Requests
      </h1>
      <p className="text-[#71717A] mb-8">Track and manage your sell requests</p>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-[#E2E2DC] p-6">
              <div className="skeleton h-6 w-32 rounded mb-4"></div>
              <div className="skeleton h-4 w-48 rounded"></div>
            </div>
          ))}
        </div>
      ) : requests.length > 0 ? (
        <div className="space-y-4">
          {requests.map((request) => {
            const tracking = getTrackingStatus(request.tracking_status);
            return (
              <div key={request.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6 shadow-sm">
                {/* Admin Approval Banner */}
                {request.admin_approval === 'pending' && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2" data-testid={`approval-pending-alert-${request.id}`}>
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span><strong>Awaiting Admin Approval:</strong> Your sell request is being reviewed by the platform admin. Once approved, it will be enabled in the marketplace for buyers to purchase directly via Razorpay.</span>
                  </div>
                )}
                {request.admin_approval === 'rejected' && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 flex items-center gap-2" data-testid={`approval-rejected-alert-${request.id}`}>
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span><strong>Request Rejected:</strong> {request.rejection_reason || 'Does not meet platform quality or pricing criteria.'}</span>
                  </div>
                )}

                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-xs text-[#71717A]">{request.request_code}</span>
                      {request.admin_approval === 'pending' && (
                        <Badge className="bg-amber-100 text-amber-800 border-amber-300">
                          Pending Admin Review
                        </Badge>
                      )}
                      {(request.admin_approval === 'approved' || (!request.admin_approval && request.status !== 'rejected')) && (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Live for Buyers
                        </Badge>
                      )}
                      {request.admin_approval === 'rejected' && (
                        <Badge className="bg-red-100 text-red-800 border-red-300">
                          Rejected
                        </Badge>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-[#1A1A1A]">{request.vegetable_name}</h3>
                    <p className="text-[#71717A]">
                      {request.quantity_kg} kg → <span className="capitalize">{request.destination_city || 'any market'}</span>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={request.request_status || 'OPEN'} testId={`request-status-${request.id}`} />
                      <span className="text-sm text-[#71717A]" data-testid={`bid-count-${request.id}`}>{request.active_bid_count || 0} bid(s)</span>
                    </div>
                    <Link to={`/farmer/requests/${request.id}/bids`}>
                      <Button size="sm" className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid={`view-bids-btn-${request.id}`}>
                        <Eye className="w-4 h-4 mr-1" /> View Bids
                      </Button>
                    </Link>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm text-[#71717A] mb-4">
                  {request.bidding_ends_at && ['OPEN', 'BIDDING'].includes(request.request_status) && <Countdown seconds={request.seconds_remaining} testId={`countdown-${request.id}`} />}
                  {request.min_price_per_kg && <span>Min {inr(request.min_price_per_kg)}/kg</span>}
                  {request.accepted_bid_id && <span className="text-[#1A4D2E] font-medium">Sold {request.accepted_quantity_kg} kg @ {inr(request.accepted_price_per_kg)}/kg · Final {inr(request.final_farmer_amount)}</span>}
                  {!request.accepted_bid_id && <span>Market ref {inr(request.total_earnings)}</span>}
                </div>

                {/* Stations */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  <div className="flex items-start gap-3 p-4 bg-[#FFF8E1] rounded-lg" data-testid="pickup-station-info">
                    <MapPin className="w-5 h-5 text-[#B8860B] mt-0.5" />
                    <div>
                      <p className="font-medium text-[#8A6508]">Drop-off: {request.pickup_station || 'To be assigned by admin'}</p>
                      {request.pickup_address && <p className="text-sm text-[#4A4A4A]">{request.pickup_address}</p>}
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-4 bg-[#E8F5E9] rounded-lg" data-testid="delivery-point-info">
                    <MapPin className="w-5 h-5 text-[#1A4D2E] mt-0.5" />
                    <div>
                      <p className="font-medium text-[#1A4D2E]">Delivery: {request.collection_point || 'To be assigned by admin'}</p>
                      {request.collection_address && <p className="text-sm text-[#4A4A4A]">{request.collection_address}</p>}
                    </div>
                  </div>
                </div>

                {/* Tracking */}
                <div className="flex items-center gap-2 mt-4">
                  {tracking.statuses.map((s, i) => (
                    <React.Fragment key={s}>
                      <div className={`flex items-center gap-2 ${i <= tracking.current ? 'text-[#1A4D2E]' : 'text-[#E2E2DC]'}`}>
                        <div className={`w-3 h-3 rounded-full ${i <= tracking.current ? 'bg-[#1A4D2E]' : 'bg-[#E2E2DC]'}`} />
                        <span className="text-xs capitalize hidden sm:inline">{s.replace('_', ' ')}</span>
                      </div>
                      {i < tracking.statuses.length - 1 && (
                        <div className={`flex-1 h-0.5 ${i < tracking.current ? 'bg-[#1A4D2E]' : 'bg-[#E2E2DC]'}`} />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs text-gray-500 font-mono">
                    Ref: {request.request_code || request.id?.slice(0, 8)}
                  </span>
                  <Link
                    to={`/tracking?pnr=${encodeURIComponent(request.request_code || request.id)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#1A4D2E] text-white hover:bg-[#143D24] transition-all shadow-sm"
                  >
                    <TrainFront className="w-3.5 h-3.5" />
                    Track Train PNR
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-12 text-center">
          <Package className="w-16 h-16 text-[#E2E2DC] mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-[#1A1A1A] mb-2">No Requests Yet</h3>
          <p className="text-[#71717A] mb-6">Start by creating your first sell request</p>
          <Link to="/farmer/new-request">
            <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full">
              <Plus className="w-4 h-4 mr-2" />
              Create Sell Request
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
};

// Farmer Calculator
const FarmerCalculator = () => {
  const [vegetables, setVegetables] = useState([]);
  const [selectedVegetable, setSelectedVegetable] = useState('');
  const [quantity, setQuantity] = useState('');
  const [city, setCity] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetchVegetables();
  }, []);

  const fetchVegetables = async () => {
    try {
      const response = await axios.get(`${API_URL}/prices`);
      setVegetables(response.data);
    } catch (error) {
      console.error('Failed to fetch vegetables:', error);
    }
  };

  useEffect(() => {
    if (selectedVegetable && quantity && city) {
      calculateEarnings();
    } else {
      setResult(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVegetable, quantity, city]);

  const calculateEarnings = async () => {
    try {
      const response = await axios.post(
        `${API_URL}/calculator?vegetable_name=${encodeURIComponent(selectedVegetable)}&quantity_kg=${quantity}&destination_city=${city}`
      );
      setResult(response.data);
    } catch (error) {
      console.error('Calculation failed:', error);
    }
  };

  return (
    <div className="max-w-4xl" data-testid="farmer-calculator">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Earnings Calculator
      </h1>
      <p className="text-[#71717A] mb-8">Calculate your potential earnings</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-6">
          <div className="space-y-6">
            <div className="form-group">
              <Label className="form-label">Select Vegetable</Label>
              <Select value={selectedVegetable} onValueChange={setSelectedVegetable}>
                <SelectTrigger className="input-field">
                  <SelectValue placeholder="Choose a vegetable" />
                </SelectTrigger>
                <SelectContent>
                  {vegetables.map((veg) => (
                    <SelectItem key={veg.id} value={veg.vegetable_name}>
                      {veg.vegetable_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="form-group">
              <Label className="form-label">Quantity (kg)</Label>
              <Input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="input-field"
                placeholder="Enter quantity"
              />
            </div>

            <div className="form-group">
              <Label className="form-label">Destination City</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger className="input-field">
                  <SelectValue placeholder="Select city" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kolkata">Kolkata</SelectItem>
                  <SelectItem value="chennai">Chennai</SelectItem>
                  <SelectItem value="delhi">Delhi</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {result ? (
          <div className="bg-[#1A4D2E] rounded-xl p-6 text-white">
            <h3 className="text-lg font-semibold mb-4">Earnings Breakdown</h3>
            <div className="space-y-3">
              <div className="flex justify-between py-2 border-b border-white/20">
                <span>Gross Amount</span>
                <span className="font-mono">₹{result.gross_amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/20">
                <span>Transport</span>
                <span className="font-mono text-red-300">-₹{result.transport_cost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/20">
                <span>Commission</span>
                <span className="font-mono text-red-300">-₹{result.commission.toFixed(2)}</span>
              </div>
              <div className="flex justify-between py-3 mt-2 border-t-2 border-[#FFD700]">
                <span className="font-semibold">Net Earnings</span>
                <span className="text-xl font-bold text-[#FFD700]">₹{result.net_earnings.toFixed(2)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E2E2DC] p-6 flex items-center justify-center">
            <div className="text-center">
              <Calculator className="w-12 h-12 text-[#E2E2DC] mx-auto mb-4" />
              <p className="text-[#71717A]">Fill in details to see earnings</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Notifications
const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const response = await axios.get(`${API_URL}/notifications`);
      setNotifications(response.data);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await axios.put(`${API_URL}/notifications/${id}/read`);
      setNotifications(notifications.map(n => 
        n.id === id ? { ...n, is_read: true } : n
      ));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await axios.put(`${API_URL}/notifications/read-all`);
      setNotifications(notifications.map(n => ({ ...n, is_read: true })));
      toast.success('All notifications marked as read');
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  return (
    <div data-testid="notifications">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Notifications
          </h1>
          <p className="text-[#71717A] mt-1">Stay updated on your requests</p>
        </div>
        {notifications.some(n => !n.is_read) && (
          <Button variant="outline" onClick={markAllAsRead} className="rounded-full">
            Mark all as read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-[#E2E2DC] p-4">
              <div className="skeleton h-4 w-48 rounded mb-2"></div>
              <div className="skeleton h-3 w-64 rounded"></div>
            </div>
          ))}
        </div>
      ) : notifications.length > 0 ? (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <div 
              key={notification.id}
              className={`bg-white rounded-xl border border-[#E2E2DC] p-4 cursor-pointer transition-colors ${
                !notification.is_read ? 'border-l-4 border-l-[#1A4D2E]' : ''
              }`}
              onClick={() => !notification.is_read && markAsRead(notification.id)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className={`font-medium ${!notification.is_read ? 'text-[#1A1A1A]' : 'text-[#71717A]'}`}>
                    {notification.title}
                  </p>
                  <p className="text-sm text-[#71717A] mt-1">{notification.message}</p>
                </div>
                {!notification.is_read && (
                  <div className="w-2 h-2 bg-[#1A4D2E] rounded-full"></div>
                )}
              </div>
              <p className="text-xs text-[#71717A] mt-2">
                {new Date(notification.created_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-12 text-center">
          <Bell className="w-16 h-16 text-[#E2E2DC] mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-[#1A1A1A] mb-2">No Notifications</h3>
          <p className="text-[#71717A]">You're all caught up!</p>
        </div>
      )}
    </div>
  );
};

// Embedded Live Market Prices for Farmers
const FarmerPricesView = () => {
  const [prices, setPrices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedCity, setSelectedCity] = useState('all');
  const [search, setSearch] = useState('');

  const fetchPrices = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/prices`);
      if (res.data && Array.isArray(res.data)) {
        setPrices(res.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrices();
  }, []);

  const filtered = prices.filter(p => 
    !search || p.vegetable_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold uppercase tracking-wider mb-2 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Real-Time Wholesale Mandi Rates
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Live Vegetable Market Prices
          </h1>
          <p className="text-gray-600 text-sm mt-1">
            Compare prices across destination cities (Kolkata, Chennai, Delhi) to maximize your farm profits.
          </p>
        </div>
        <Button
          onClick={fetchPrices}
          variant="outline"
          className="border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#1A4D2E] hover:text-white rounded-full self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh Live Prices
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between bg-white p-4 rounded-xl border border-[#E2E2DC]">
        <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          {['all', 'kolkata', 'chennai', 'delhi'].map((city) => (
            <Button
              key={city}
              variant={selectedCity === city ? 'default' : 'outline'}
              className={`rounded-full capitalize text-xs h-9 ${
                selectedCity === city 
                  ? 'bg-[#1A4D2E] text-white' 
                  : 'border-[#E2E2DC] text-[#4A4A4A] hover:border-[#1A4D2E]'
              }`}
              onClick={() => setSelectedCity(city)}
            >
              {city === 'all' ? 'All Markets' : city}
            </Button>
          ))}
        </div>
        <div className="relative min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vegetable..."
            className="pl-9 h-9 text-sm rounded-full bg-[#F9F9F5] border-gray-200"
          />
        </div>
      </div>

      {/* Prices Grid / Table */}
      <div className="bg-white rounded-xl border border-[#E2E2DC] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F9F9F5] text-gray-600 border-b border-[#E2E2DC]">
              <tr>
                <th className="px-5 py-3.5 text-left font-semibold">Vegetable</th>
                {(selectedCity === 'all' || selectedCity === 'kolkata') && (
                  <th className="px-5 py-3.5 text-right font-semibold">Kolkata (₹/kg)</th>
                )}
                {(selectedCity === 'all' || selectedCity === 'chennai') && (
                  <th className="px-5 py-3.5 text-right font-semibold">Chennai (₹/kg)</th>
                )}
                {(selectedCity === 'all' || selectedCity === 'delhi') && (
                  <th className="px-5 py-3.5 text-right font-semibold">Delhi (₹/kg)</th>
                )}
                <th className="px-5 py-3.5 text-center font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((item) => (
                <tr key={item.vegetable_name || item.id} className="hover:bg-emerald-50/40 transition-colors">
                  <td className="px-5 py-4 font-medium text-gray-900 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    {item.vegetable_name}
                  </td>
                  {(selectedCity === 'all' || selectedCity === 'kolkata') && (
                    <td className="px-5 py-4 text-right font-mono font-semibold text-[#1A4D2E]">
                      ₹{item.kolkata_price}
                    </td>
                  )}
                  {(selectedCity === 'all' || selectedCity === 'chennai') && (
                    <td className="px-5 py-4 text-right font-mono font-semibold text-[#1A4D2E]">
                      ₹{item.chennai_price}
                    </td>
                  )}
                  {(selectedCity === 'all' || selectedCity === 'delhi') && (
                    <td className="px-5 py-4 text-right font-mono font-semibold text-[#1A4D2E]">
                      ₹{item.delhi_price}
                    </td>
                  )}
                  <td className="px-5 py-4 text-center">
                    <Link to={`/farmer/new-request?vegetable=${encodeURIComponent(item.vegetable_name)}`}>
                      <Button size="sm" className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full text-xs h-8 px-4">
                        Sell Now
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// Main Farmer Dashboard
const FarmerDashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F9F9F5] flex">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile Header */}
        <header className="lg:hidden glass sticky top-0 z-30 border-b border-[#E2E2DC]">
          <div className="flex items-center justify-between px-4 h-16">
            <button onClick={() => setSidebarOpen(true)} data-testid="mobile-menu">
              <Menu className="w-6 h-6" />
            </button>
            <span className="font-bold text-[#1A4D2E]" style={{ fontFamily: "'Playfair Display', serif" }}>
              ABLE
            </span>
            <div className="w-6" />
          </div>
        </header>

        {/* Main Content */}
        <main
          className="flex-1 p-6 lg:p-8 relative"
          style={{
            backgroundImage: "linear-gradient(rgba(249,249,245,0.72), rgba(249,249,245,0.82)), url('/farmer-bg.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundAttachment: 'fixed',
          }}
          data-testid="farmer-main"
        >
          <Routes>
            <Route index element={<DashboardHome />} />
            <Route path="prices" element={<FarmerPricesView />} />
            <Route path="new-request" element={<NewSellRequest />} />
            <Route path="my-requests" element={<MyRequests />} />
            <Route path="requests/:id/bids" element={<RequestBids />} />
            <Route path="calculator" element={<FarmerCalculator />} />
            <Route path="notifications" element={<Notifications />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default FarmerDashboard;
