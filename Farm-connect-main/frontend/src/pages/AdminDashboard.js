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
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import BiddingAdmin from './admin/BiddingAdmin';
import { StatusBadge } from '../components/bidding/Shared';
import axios from 'axios';
import {
  Home,
  Users,
  Package,
  DollarSign,
  MapPin,
  Truck,
  LogOut,
  Menu,
  X,
  TrendingUp,
  Edit,
  Save,
  Gavel,
  Check,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Filter,
  TrainFront,
  Sparkles,
  RefreshCw,
  Zap
} from 'lucide-react';

import GeminiMarketSyncModal from '../components/GeminiMarketSyncModal';
import { API_URL } from '../config';

// Sidebar
const Sidebar = ({ isOpen, setIsOpen }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const menuItems = [
    { path: '/admin', icon: <Home className="w-5 h-5" />, label: 'Dashboard' },
    { path: '/admin/prices', icon: <DollarSign className="w-5 h-5" />, label: 'Manage Prices' },
    { path: '/admin/sell-requests', icon: <Package className="w-5 h-5" />, label: 'Sell Requests' },
    { path: '/admin/buy-requests', icon: <Package className="w-5 h-5" />, label: 'Buy Requests' },
    { path: '/admin/tracking', icon: <Truck className="w-5 h-5" />, label: 'Tracking' },
    { path: '/tracking', icon: <TrainFront className="w-5 h-5" />, label: 'Train PNR Tracking' },
    { path: '/admin/bidding', icon: <Gavel className="w-5 h-5" />, label: 'Bidding & Payments' },
    { path: '/admin/collection-points', icon: <MapPin className="w-5 h-5" />, label: 'Collection Points' },
    { path: '/admin/users', icon: <Users className="w-5 h-5" />, label: 'Users' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
    toast.success('Logged out successfully');
  };

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
      
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#1A4D2E] text-white transform transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-8">
            <Link to="/admin" className="flex items-center gap-2">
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

          <div className="mb-8 p-4 bg-white/10 rounded-lg">
            <p className="font-medium">{user?.name}</p>
            <p className="text-sm text-white/70 capitalize">{user?.role}</p>
          </div>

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
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/stats`);
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-[#E2E2DC] p-6">
            <div className="skeleton h-8 w-16 rounded mb-2"></div>
            <div className="skeleton h-4 w-24 rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  const statCards = [
    { label: 'Total Farmers', value: stats?.total_farmers || 0, icon: <Users className="w-6 h-6" />, color: 'bg-blue-100 text-blue-600' },
    { label: 'Total Buyers', value: stats?.total_buyers || 0, icon: <Users className="w-6 h-6" />, color: 'bg-purple-100 text-purple-600' },
    { label: 'Sell Requests', value: stats?.total_sell_requests || 0, icon: <Package className="w-6 h-6" />, color: 'bg-green-100 text-green-600' },
    { label: 'Buy Requests', value: stats?.total_buy_requests || 0, icon: <Package className="w-6 h-6" />, color: 'bg-orange-100 text-orange-600' },
    { label: 'Pending Sell', value: stats?.pending_sell_requests || 0, icon: <TrendingUp className="w-6 h-6" />, color: 'bg-yellow-100 text-yellow-600' },
    { label: 'Pending Buy', value: stats?.pending_buy_requests || 0, icon: <TrendingUp className="w-6 h-6" />, color: 'bg-red-100 text-red-600' },
  ];

  return (
    <div data-testid="admin-dashboard">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Admin Dashboard
      </h1>
      <p className="text-[#71717A] mb-8">Overview of ABLE platform</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((stat, index) => (
          <div key={index} className="bg-white rounded-xl border border-[#E2E2DC] p-6">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${stat.color}`}>
                {stat.icon}
              </div>
              <div>
                <p className="text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  {stat.value}
                </p>
                <p className="text-sm text-[#71717A]">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Manage Prices
const ManagePrices = () => {
  const [prices, setPrices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);

  useEffect(() => {
    fetchPrices();
    fetchAiStatus();
  }, []);

  const fetchAiStatus = async () => {
    try {
      const res = await axios.get(`${API_URL}/prices/ai-status`);
      if (res.data) setAiStatus(res.data);
    } catch (e) {
      // ignore
    }
  };

  const fetchPrices = async () => {
    try {
      const response = await axios.get(`${API_URL}/prices`);
      setPrices(response.data);
    } catch (error) {
      console.error('Failed to fetch prices:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (price) => {
    setEditingId(price.id);
    setEditForm({
      vegetable_name: price.vegetable_name,
      kolkata_price: price.kolkata_price,
      chennai_price: price.chennai_price,
      delhi_price: price.delhi_price
    });
  };

  const handleSave = async (vegetableName) => {
    try {
      await axios.put(`${API_URL}/prices/${vegetableName}`, editForm);
      toast.success('Price updated successfully');
      setEditingId(null);
      fetchPrices();
    } catch (error) {
      toast.error('Failed to update price');
    }
  };

  return (
    <div data-testid="manage-prices">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>
            Manage Market Prices
          </h1>
          <p className="text-[#71717A]">Update vegetable wholesale prices for Kolkata, Chennai, and Delhi</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => setIsSyncModalOpen(true)}
            className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-xl shadow-sm flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-emerald-300" />
            Gemini Live AI Sync
          </Button>
          <Button
            onClick={() => { fetchPrices(); fetchAiStatus(); }}
            variant="outline"
            className="border-gray-300 text-gray-700 hover:bg-gray-100 rounded-xl"
          >
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Gemini AI Live Market Banner */}
      <div className="bg-gradient-to-r from-[#1A4D2E] via-[#1E5D38] to-[#143D24] text-white p-6 rounded-2xl mb-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h2 className="text-lg font-bold">Google Gemini Live APMC Intelligence</h2>
                <Badge className={aiStatus?.has_key ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"}>
                  {aiStatus?.has_key ? "Key Active" : "Key Needed"}
                </Badge>
                <Badge className="bg-blue-600/90 text-white text-xs">
                  Auto-Daily: 24h Scheduler Active
                </Badge>
              </div>
              <p className="text-sm text-emerald-100 max-w-xl">
                Real-time daily wholesale benchmark prices fetched directly from Kolkata (Koley/Posta), Chennai (Koyambedu), and Delhi (Azadpur) Mandis using Gemini Live Intelligence.
              </p>
              {aiStatus?.last_sync && (
                <p className="text-xs text-emerald-200 mt-2 font-mono">
                  Last Synced: {new Date(aiStatus.last_sync).toLocaleString('en-IN')}
                </p>
              )}
            </div>
          </div>
          <div className="shrink-0">
            <Button
              onClick={() => setIsSyncModalOpen(true)}
              className="bg-white hover:bg-emerald-50 text-[#1A4D2E] font-semibold rounded-xl px-5 shadow"
            >
              <Zap className="w-4 h-4 mr-2 text-amber-600" />
              Configure & Sync Live
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E2DC] overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#F9F9F5]">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#4A4A4A]">Vegetable</th>
              <th className="px-4 py-3 text-right text-sm font-medium text-[#4A4A4A]">Kolkata (₹)</th>
              <th className="px-4 py-3 text-right text-sm font-medium text-[#4A4A4A]">Chennai (₹)</th>
              <th className="px-4 py-3 text-right text-sm font-medium text-[#4A4A4A]">Delhi (₹)</th>
              <th className="px-4 py-3 text-center text-sm font-medium text-[#4A4A4A]">Action</th>
            </tr>
          </thead>
          <tbody>
            {prices.map((price) => (
              <tr key={price.id} className="border-t border-[#E2E2DC] hover:bg-[#F9F9F5]">
                <td className="px-4 py-3 font-medium flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  {price.vegetable_name}
                </td>
                <td className="px-4 py-3 text-right">
                  {editingId === price.id ? (
                    <Input
                      type="number"
                      value={editForm.kolkata_price}
                      onChange={(e) => setEditForm({ ...editForm, kolkata_price: parseFloat(e.target.value) })}
                      className="w-20 text-right"
                    />
                  ) : (
                    <span className="font-mono">₹{price.kolkata_price}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {editingId === price.id ? (
                    <Input
                      type="number"
                      value={editForm.chennai_price}
                      onChange={(e) => setEditForm({ ...editForm, chennai_price: parseFloat(e.target.value) })}
                      className="w-20 text-right"
                    />
                  ) : (
                    <span className="font-mono">₹{price.chennai_price}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {editingId === price.id ? (
                    <Input
                      type="number"
                      value={editForm.delhi_price}
                      onChange={(e) => setEditForm({ ...editForm, delhi_price: parseFloat(e.target.value) })}
                      className="w-20 text-right"
                    />
                  ) : (
                    <span className="font-mono">₹{price.delhi_price}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {editingId === price.id ? (
                    <Button size="sm" onClick={() => handleSave(price.vegetable_name)} className="bg-[#1A4D2E]">
                      <Save className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => handleEdit(price)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Gemini Sync Modal */}
      <GeminiMarketSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        onPricesUpdated={() => {
          fetchPrices();
          fetchAiStatus();
        }}
      />
    </div>
  );
};

// Station assignment dropdown
const AssignStation = ({ points, label, current, onAssign, testId }) => (
  <div className="flex items-center gap-2 text-sm">
    <span className="text-[#71717A] w-20">{label}:</span>
    <Select value="" onValueChange={onAssign}>
      <SelectTrigger className="w-64" data-testid={testId}>
        <SelectValue placeholder={current || 'Assign station'} />
      </SelectTrigger>
      <SelectContent>
        {points.map((p) => (
          <SelectItem key={p.id} value={p.id} data-testid={`${testId}-option-${p.id}`}>
            {p.name} ({p.city})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

// Sell Requests
const SellRequests = () => {
  const [requests, setRequests] = useState([]);
  const [points, setPoints] = useState([]);
  const [filterTab, setFilterTab] = useState('pending'); // 'pending' | 'approved' | 'all'
  const [actionLoading, setActionLoading] = useState(null);

  useEffect(() => {
    fetchRequests();
    axios.get(`${API_URL}/collection-points`).then((r) => setPoints(r.data)).catch(() => {});
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await axios.get(`${API_URL}/sell-requests`);
      setRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    }
  };

  const approveRequest = async (id) => {
    try {
      setActionLoading(id);
      await axios.put(`${API_URL}/admin/sell-requests/${id}/approve`);
      toast.success('Sell request approved! It is now enabled in Buyer Marketplace.');
      fetchRequests();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to approve request');
    } finally {
      setActionLoading(null);
    }
  };

  const rejectRequest = async (id) => {
    const reason = window.prompt('Please enter the reason for rejecting this sell request:', 'Produce details did not meet platform quality or price criteria');
    if (reason === null) return; // user cancelled prompt

    try {
      setActionLoading(id);
      await axios.put(`${API_URL}/admin/sell-requests/${id}/reject`, { reason });
      toast.error('Sell request rejected');
      fetchRequests();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to reject request');
    } finally {
      setActionLoading(null);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await axios.put(`${API_URL}/admin/sell-requests/${id}/status?status=${status}`);
      toast.success('Status updated');
      fetchRequests();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const assignPoint = async (id, pointId, role) => {
    try {
      await axios.put(`${API_URL}/admin/sell-requests/${id}/assign-point`, { collection_point_id: pointId, point_role: role });
      toast.success('Station assigned & farmer notified');
      fetchRequests();
    } catch (error) {
      toast.error('Failed to assign station');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'approved': return 'bg-emerald-100 text-emerald-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      case 'confirmed': return 'bg-blue-100 text-blue-800';
      case 'in_transit': return 'bg-purple-100 text-purple-800';
      case 'delivered': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const pendingCount = requests.filter(r => r.admin_approval === 'pending' || (r.status === 'pending' && r.admin_approval !== 'approved' && r.admin_approval !== 'rejected')).length;
  const approvedCount = requests.filter(r => r.admin_approval === 'approved' || ['confirmed', 'in_transit', 'delivered'].includes(r.status)).length;

  const filteredRequests = requests.filter(r => {
    const isPending = r.admin_approval === 'pending' || (r.status === 'pending' && r.admin_approval !== 'approved' && r.admin_approval !== 'rejected');
    if (filterTab === 'pending') return isPending;
    if (filterTab === 'approved') return !isPending && r.admin_approval !== 'rejected';
    return true; // 'all'
  });

  return (
    <div data-testid="sell-requests">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Sell Requests Management
          </h1>
          <p className="text-[#71717A]">Review farmer sell requests, approve listings for buyer marketplace, and manage stations</p>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-2 bg-[#F9F9F5] p-1.5 rounded-xl border border-[#E2E2DC]">
          <button
            onClick={() => setFilterTab('pending')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              filterTab === 'pending'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-[#71717A] hover:text-[#1A1A1A]'
            }`}
            data-testid="filter-tab-pending"
          >
            Pending Review
            {pendingCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filterTab === 'pending' ? 'bg-white text-amber-600' : 'bg-amber-100 text-amber-800'}`}>
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setFilterTab('approved')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              filterTab === 'approved'
                ? 'bg-[#1A4D2E] text-white shadow-sm'
                : 'text-[#71717A] hover:text-[#1A1A1A]'
            }`}
            data-testid="filter-tab-approved"
          >
            Approved & Live ({approvedCount})
          </button>
          <button
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filterTab === 'all'
                ? 'bg-[#1A1A1A] text-white shadow-sm'
                : 'text-[#71717A] hover:text-[#1A1A1A]'
            }`}
            data-testid="filter-tab-all"
          >
            All Requests ({requests.length})
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {filteredRequests.length === 0 && (
          <div className="bg-white rounded-xl border border-[#E2E2DC] p-12 text-center text-[#71717A]" data-testid="no-sell-requests">
            No sell requests found in "{filterTab === 'pending' ? 'Pending Review' : filterTab === 'approved' ? 'Approved & Live' : 'All'}" tab.
          </div>
        )}
        {filteredRequests.map((request) => {
          const isPending = request.admin_approval === 'pending' || (request.status === 'pending' && request.admin_approval !== 'approved' && request.admin_approval !== 'rejected');
          const isApproved = request.admin_approval === 'approved' || ['confirmed', 'in_transit', 'delivered'].includes(request.status);
          const isRejected = request.admin_approval === 'rejected' || request.status === 'rejected';

          return (
            <div key={request.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6 shadow-sm" data-testid={`admin-sell-request-${request.id}`}>
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-[#71717A]">{request.request_code}</span>
                    {isPending && (
                      <Badge className="bg-amber-100 text-amber-800 border-amber-300 flex items-center gap-1">
                        Pending Admin Approval
                      </Badge>
                    )}
                    {isApproved && (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Live in Marketplace
                      </Badge>
                    )}
                    {isRejected && (
                      <Badge className="bg-red-100 text-red-800 border-red-300">
                        Rejected
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-semibold text-lg text-[#1A1A1A]">{request.vegetable_name} · {request.quantity_kg} kg</h3>
                  <p className="text-sm text-[#71717A]">
                    Destination: <span className="capitalize font-medium text-[#1A1A1A]">{request.destination_city || 'Any Market'}</span> · Min Price: <span className="font-mono font-medium text-[#1A4D2E]">₹{request.min_price_per_kg || request.rate_per_kg}/kg</span>
                  </p>
                  <p className="text-xs text-[#71717A] mt-1">
                    Farmer: <span className="font-medium text-[#1A1A1A]">{request.farmer_name}</span> ({request.farmer_location || 'Local Farm'}) · Bids received: {request.active_bid_count || 0}
                  </p>
                  {request.description && (
                    <p className="text-xs text-[#4A4A4A] italic mt-1">"{request.description}"</p>
                  )}
                </div>

                <div className="flex flex-col md:items-end gap-2">
                  <div className="flex items-center gap-3">
                    <StatusBadge status={request.request_status || 'OPEN'} />
                    <Select value={request.status} onValueChange={(v) => updateStatus(request.id, v)}>
                      <SelectTrigger className="w-32 h-8 text-xs" data-testid={`sell-status-select-${request.id}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="in_transit">In Transit</SelectItem>
                        <SelectItem value="delivered">Delivered</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Primary Approval Buttons */}
                  {isPending && (
                    <div className="flex items-center gap-2 mt-2" data-testid={`approval-actions-${request.id}`}>
                      <Button
                        size="sm"
                        disabled={actionLoading === request.id}
                        onClick={() => approveRequest(request.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center gap-1.5"
                        data-testid={`approve-btn-${request.id}`}
                      >
                        <Check className="w-3.5 h-3.5" /> Accept & Enable in Marketplace
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={actionLoading === request.id}
                        onClick={() => rejectRequest(request.id)}
                        className="border-red-300 text-red-600 hover:bg-red-50 rounded-lg text-xs"
                        data-testid={`reject-btn-${request.id}`}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Station Logistics */}
              <div className="mt-4 p-3.5 bg-[#F9F9F5] rounded-xl text-sm space-y-2 border border-[#E2E2DC]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#4A4A4A]">
                  <p><strong>Farmer Drop-off Station:</strong> {request.pickup_station ? `${request.pickup_station} (${request.pickup_address || ''})` : 'Not assigned'}</p>
                  <p><strong>Delivery Station Hub:</strong> {request.collection_point ? `${request.collection_point} (${request.collection_address || ''})` : 'Not assigned'}</p>
                </div>
                <div className="flex flex-col md:flex-row gap-3 pt-2 border-t border-[#E2E2DC]/60">
                  <AssignStation points={points} label="Drop-off" current={request.pickup_station} onAssign={(pid) => assignPoint(request.id, pid, 'pickup')} testId={`assign-pickup-${request.id}`} />
                  <AssignStation points={points} label="Delivery" current={request.collection_point} onAssign={(pid) => assignPoint(request.id, pid, 'delivery')} testId={`assign-delivery-${request.id}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Buy Requests
const BuyRequests = () => {
  const [requests, setRequests] = useState([]);
  const [points, setPoints] = useState([]);

  useEffect(() => {
    fetchRequests();
    axios.get(`${API_URL}/collection-points`).then((r) => setPoints(r.data)).catch(() => {});
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await axios.get(`${API_URL}/buy-requests`);
      setRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await axios.put(`${API_URL}/admin/buy-requests/${id}/status?status=${status}`);
      toast.success('Status updated');
      fetchRequests();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const assignPoint = async (id, pointId) => {
    try {
      await axios.put(`${API_URL}/admin/buy-requests/${id}/assign-point`, { collection_point_id: pointId });
      toast.success('Pickup station assigned & buyer notified');
      fetchRequests();
    } catch (error) {
      toast.error('Failed to assign station');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'confirmed': return 'bg-blue-100 text-blue-800';
      case 'in_transit': return 'bg-purple-100 text-purple-800';
      case 'delivered': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div data-testid="buy-requests">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Buy Requests
      </h1>
      <p className="text-[#71717A] mb-8">Manage buyer requests</p>

      <div className="space-y-4">
        {requests.length === 0 && <p className="text-[#71717A]" data-testid="no-buy-requests">No buy requests yet.</p>}
        {requests.map((request) => (
          <div key={request.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6" data-testid={`admin-buy-request-${request.id}`}>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h3 className="font-semibold text-[#1A1A1A]">{request.vegetable_name}</h3>
                <p className="text-sm text-[#71717A]">
                  {request.quantity_kg} kg from {request.preferred_city}
                </p>
                <p className="text-sm text-[#71717A]">Buyer: {request.buyer_name}</p>
              </div>
              <div className="flex items-center gap-4">
                <Badge className={getStatusColor(request.status)}>{request.status}</Badge>
                <Select value={request.status} onValueChange={(v) => updateStatus(request.id, v)}>
                  <SelectTrigger className="w-32" data-testid={`buy-status-select-${request.id}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="in_transit">In Transit</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-4 p-3 bg-[#F9F9F5] rounded-lg text-sm space-y-2">
              <p><strong>Pickup:</strong> {request.collection_point ? `${request.collection_point} - ${request.collection_address}` : 'Not assigned'}</p>
              <AssignStation points={points.filter((p) => p.city === request.preferred_city.toLowerCase())} label="Pickup" current={request.collection_point} onAssign={(pid) => assignPoint(request.id, pid)} testId={`assign-pickup-${request.id}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Tracking
const Tracking = () => {
  const [data, setData] = useState({ sell_requests: [], buy_requests: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const response = await axios.get(`${API_URL}/tracking/all`);
      setData(response.data);
    } catch (error) {
      console.error('Failed to fetch tracking data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTracking = async (requestId, requestType, status) => {
    try {
      await axios.put(`${API_URL}/tracking/update`, {
        request_id: requestId,
        request_type: requestType,
        status: status
      });
      toast.success('Tracking updated');
      fetchData();
    } catch (error) {
      toast.error('Failed to update tracking');
    }
  };

  const trackingStatuses = ['awaiting_pickup', 'picked_up', 'in_transit', 'delivered'];

  return (
    <div data-testid="tracking">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Tracking Management
      </h1>
      <p className="text-[#71717A] mb-8">Update shipment tracking status</p>

      <div className="space-y-8">
        <div>
          <h2 className="text-xl font-semibold mb-4">Sell Requests</h2>
          <div className="space-y-4">
            {data.sell_requests.map((request) => (
              <div key={request.id} className="bg-white rounded-xl border border-[#E2E2DC] p-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <p className="font-medium">{request.vegetable_name} - {request.quantity_kg}kg</p>
                    <p className="text-sm text-[#71717A]">{request.farmer_name} → {request.destination_city}</p>
                  </div>
                  <Select 
                    value={request.tracking_status} 
                    onValueChange={(v) => updateTracking(request.id, 'sell', v)}
                  >
                    <SelectTrigger className="w-40" data-testid={`tracking-sell-select-${request.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {trackingStatuses.map((s) => (
                        <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-4">Buy Requests</h2>
          <div className="space-y-4">
            {data.buy_requests.map((request) => (
              <div key={request.id} className="bg-white rounded-xl border border-[#E2E2DC] p-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <p className="font-medium">{request.vegetable_name} - {request.quantity_kg}kg</p>
                    <p className="text-sm text-[#71717A]">{request.buyer_name} ← {request.preferred_city}</p>
                  </div>
                  <Select 
                    value={request.tracking_status} 
                    onValueChange={(v) => updateTracking(request.id, 'buy', v)}
                  >
                    <SelectTrigger className="w-40" data-testid={`tracking-buy-select-${request.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="awaiting_assignment">Awaiting Assignment</SelectItem>
                      <SelectItem value="assigned">Assigned</SelectItem>
                      <SelectItem value="in_transit">In Transit</SelectItem>
                      <SelectItem value="delivered">Delivered</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// Collection Points
const CollectionPoints = () => {
  const [points, setPoints] = useState([]);
  const [form, setForm] = useState({ name: '', city: '', address: '', railway_station: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPoints();
  }, []);

  const fetchPoints = async () => {
    try {
      const response = await axios.get(`${API_URL}/collection-points`);
      setPoints(response.data);
    } catch (error) {
      console.error('Failed to fetch collection points:', error);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post(`${API_URL}/collection-points`, form);
      toast.success('Collection point added');
      setForm({ name: '', city: '', address: '', railway_station: '' });
      fetchPoints();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add collection point');
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, testId) => (
    <div className="form-group">
      <Label className="form-label">{label}</Label>
      <Input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} required className="input-field" data-testid={testId} />
    </div>
  );

  return (
    <div data-testid="collection-points">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Collection Points
      </h1>
      <p className="text-[#71717A] mb-8">Railway station collection points</p>

      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-[#E2E2DC] p-6 mb-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end" data-testid="add-point-form">
        {field('name', 'Point Name', 'point-name-input')}
        {field('city', 'City (lowercase)', 'point-city-input')}
        {field('railway_station', 'Railway Station', 'point-station-input')}
        {field('address', 'Address', 'point-address-input')}
        <Button type="submit" disabled={saving} className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid="add-point-btn">
          {saving ? 'Adding...' : 'Add Point'}
        </Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {points.map((point) => (
          <div key={point.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6" data-testid={`point-card-${point.id}`}>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-[#E8F5E9] rounded-lg flex items-center justify-center">
                <MapPin className="w-6 h-6 text-[#1A4D2E]" />
              </div>
              <div>
                <h3 className="font-semibold text-[#1A1A1A]">{point.name}</h3>
                <p className="text-sm text-[#71717A] capitalize">{point.city}</p>
                <p className="text-sm text-[#4A4A4A] mt-2">{point.address}</p>
                <Badge className="mt-2 bg-green-100 text-green-800">
                  {point.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Users
const UsersList = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/users`);
      setUsers(response.data);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'farmer': return 'bg-green-100 text-green-800';
      case 'buyer': return 'bg-blue-100 text-blue-800';
      case 'admin': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div data-testid="users-list">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Users
      </h1>
      <p className="text-[#71717A] mb-8">All registered users</p>

      <div className="bg-white rounded-xl border border-[#E2E2DC] overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#F9F9F5]">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#4A4A4A]">Name</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#4A4A4A]">Email</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#4A4A4A]">Phone</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#4A4A4A]">Role</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#4A4A4A]">City</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-[#E2E2DC] hover:bg-[#F9F9F5]">
                <td className="px-4 py-3 font-medium">{user.name}</td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3">{user.phone}</td>
                <td className="px-4 py-3">
                  <Badge className={getRoleColor(user.role)}>{user.role}</Badge>
                </td>
                <td className="px-4 py-3 capitalize">{user.city || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Main Admin Dashboard
const AdminDashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F9F9F5] flex">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      
      <div className="flex-1 flex flex-col min-h-screen">
        <header className="lg:hidden glass sticky top-0 z-30 border-b border-[#E2E2DC]">
          <div className="flex items-center justify-between px-4 h-16">
            <button onClick={() => setSidebarOpen(true)}>
              <Menu className="w-6 h-6" />
            </button>
            <span className="font-bold text-[#1A4D2E]" style={{ fontFamily: "'Playfair Display', serif" }}>
              ABLE Admin
            </span>
            <div className="w-6" />
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          <Routes>
            <Route index element={<DashboardHome />} />
            <Route path="prices" element={<ManagePrices />} />
            <Route path="sell-requests" element={<SellRequests />} />
            <Route path="buy-requests" element={<BuyRequests />} />
            <Route path="tracking" element={<Tracking />} />
            <Route path="bidding" element={<BiddingAdmin />} />
            <Route path="collection-points" element={<CollectionPoints />} />
            <Route path="users" element={<UsersList />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
