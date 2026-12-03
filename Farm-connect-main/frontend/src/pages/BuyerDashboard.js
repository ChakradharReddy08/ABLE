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
import { NearbyStation } from '../components/NearbyStation';
import { inr } from '../components/bidding/Shared';
import Marketplace from './buyer/Marketplace';
import MyBids from './buyer/MyBids';
import axios from 'axios';
import {
  Home,
  Plus,
  Package,
  Bell,
  LogOut,
  Menu,
  X,
  MapPin,
  ShoppingCart,
  Truck,
  Clock,
  Store,
  Gavel,
  CreditCard,
  CheckCircle,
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
    { path: '/buyer', icon: <Home className="w-5 h-5" />, label: 'Dashboard' },
    { path: '/buyer/prices', icon: <TrendingUp className="w-5 h-5" />, label: 'Live Market Prices' },
    { path: '/buyer/marketplace', icon: <Store className="w-5 h-5" />, label: 'Marketplace' },
    { path: '/buyer/my-bids', icon: <Gavel className="w-5 h-5" />, label: 'My Bids' },
    { path: '/buyer/new-request', icon: <Plus className="w-5 h-5" />, label: 'New Buy Request' },
    { path: '/buyer/my-requests', icon: <Package className="w-5 h-5" />, label: 'My Orders' },
    { path: '/tracking', icon: <TrainFront className="w-5 h-5" />, label: 'Train PNR Tracking' },
    { path: '/buyer/notifications', icon: <Bell className="w-5 h-5" />, label: 'Notifications' },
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
            <Link to="/buyer" className="flex items-center gap-2">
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
  const { user } = useAuth();
  const [stats, setStats] = useState({ orders: 0, pending: 0, delivered: 0 });
  const [bidStats, setBidStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [prices, setPrices] = useState([]);

  useEffect(() => {
    fetchData();
    fetchPrices();
    axios.get(`${API_URL}/dashboard/buyer`).then((r) => setBidStats(r.data)).catch(() => {});
  }, []);

  const fetchData = async () => {
    try {
      const response = await axios.get(`${API_URL}/buy-requests`);
      const orders = response.data;
      setRecentOrders(orders.slice(0, 5));
      
      const pending = orders.filter(r => r.status === 'pending').length;
      const delivered = orders.filter(r => r.status === 'delivered').length;
      
      setStats({
        orders: orders.length,
        pending,
        delivered
      });
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const fetchPrices = async () => {
    try {
      const response = await axios.get(`${API_URL}/prices`);
      setPrices(response.data.slice(0, 4));
    } catch (error) {
      console.error('Failed to fetch prices:', error);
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
    <div className="space-y-8" data-testid="buyer-dashboard">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
          Welcome back, {user?.name}!
        </h1>
        <p className="text-[#71717A] mt-1">Here's your buying activity overview</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#E8F5E9] rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-[#1A4D2E]" />
            </div>
            <div>
              <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                {stats.orders}
              </p>
              <p className="text-sm text-[#71717A]">Total Orders</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-3xl font-bold text-yellow-600" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                {stats.pending}
              </p>
              <p className="text-sm text-[#71717A]">Pending</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl border border-[#E2E2DC] p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Truck className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-3xl font-bold text-green-600" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                {stats.delivered}
              </p>
              <p className="text-sm text-[#71717A]">Delivered</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bidding Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3" data-testid="buyer-bid-stats">
        {[
          ['Available Requests', bidStats?.available_requests ?? 0, 'available-requests'],
          ['My Active Bids', bidStats?.my_active_bids ?? 0, 'active-bids'],
          ['Accepted Bids', bidStats?.accepted_bids ?? 0, 'accepted-bids'],
          ['Rejected Bids', bidStats?.rejected_bids ?? 0, 'rejected-bids'],
          ['Purchase Qty', `${bidStats?.total_purchase_quantity ?? 0} kg`, 'purchase-qty'],
          ['Purchase Value', inr(bidStats?.total_purchase_value ?? 0), 'purchase-value'],
          ['Pending Deliveries', bidStats?.pending_deliveries ?? 0, 'pending-deliveries'],
        ].map(([label, value, id]) => (
          <div key={id} className="bg-white/90 backdrop-blur rounded-xl border border-[#E2E2DC] p-4" data-testid={`stat-${id}`}>
            <p className="text-xl font-bold text-[#1A4D2E] truncate" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{value}</p>
            <p className="text-xs text-[#71717A] mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="flex gap-4 flex-wrap">
        <Link to="/buyer/marketplace">
          <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full" data-testid="quick-marketplace-btn">
            <Store className="w-4 h-4 mr-2" />
            Browse Marketplace & Bid
          </Button>
        </Link>
        <Link to="/buyer/new-request">
          <Button variant="outline" className="border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#E8F5E9] rounded-full" data-testid="quick-new-request-btn">
            <Plus className="w-4 h-4 mr-2" />
            New Buy Request
          </Button>
        </Link>
        <Link to="/buyer/prices">
          <Button variant="outline" className="border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#E8F5E9] rounded-full">
            <TrendingUp className="w-4 h-4 mr-2" />
            Live Market Prices
          </Button>
        </Link>
      </div>

      <NearbyStation city={user?.city} mode="buyer" />

      {/* Current Prices */}
      <div className="bg-white/90 backdrop-blur rounded-xl border border-[#E2E2DC] overflow-hidden">
        <div className="p-6 border-b border-[#E2E2DC]">
          <h2 className="text-lg font-semibold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Current Market Prices
          </h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-[#E2E2DC]">
          {prices.map((price) => (
            <div key={price.id} className="p-4 text-center">
              <p className="font-medium text-[#1A1A1A]">{price.vegetable_name}</p>
              <p className="text-lg font-bold text-[#1A4D2E] mt-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                ₹{price.kolkata_price}
              </p>
              <p className="text-xs text-[#71717A]">per kg</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-xl border border-[#E2E2DC] overflow-hidden">
        <div className="p-6 border-b border-[#E2E2DC]">
          <h2 className="text-lg font-semibold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Recent Orders
          </h2>
        </div>
        {recentOrders.length > 0 ? (
          <div className="divide-y divide-[#E2E2DC]">
            {recentOrders.map((order) => (
              <div key={order.id} className="p-4 hover:bg-[#F9F9F5] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[#1A1A1A]">{order.vegetable_name}</p>
                    <p className="text-sm text-[#71717A]">
                      {order.quantity_kg} kg from {order.preferred_city}
                    </p>
                  </div>
                  <Badge className={getStatusColor(order.status)}>
                    {order.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-[#71717A]">
            <ShoppingCart className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>No orders yet. Create your first buy request!</p>
          </div>
        )}
      </div>
    </div>
  );
};

// New Buy Request
const NewBuyRequest = () => {
  const navigate = useNavigate();
  const [vegetables, setVegetables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    vegetable_name: '',
    quantity_kg: '',
    preferred_city: ''
  });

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await axios.post(`${API_URL}/buy-requests`, {
        vegetable_name: formData.vegetable_name,
        quantity_kg: parseFloat(formData.quantity_kg),
        preferred_city: formData.preferred_city
      });
      
      toast.success('Buy request created successfully!');
      navigate('/buyer/my-requests');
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

  const getPrice = () => {
    if (!formData.vegetable_name || !formData.preferred_city) return null;
    const veg = vegetables.find(v => v.vegetable_name === formData.vegetable_name);
    if (!veg) return null;
    return veg[`${formData.preferred_city}_price`];
  };

  const price = getPrice();
  const estimatedCost = price && formData.quantity_kg ? price * parseFloat(formData.quantity_kg) : null;

  return (
    <div className="max-w-2xl" data-testid="new-buy-request">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Create Buy Request
      </h1>
      <p className="text-[#71717A] mb-8">Request vegetables from farmers</p>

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
            <Label className="form-label">Preferred City</Label>
            <Select 
              value={formData.preferred_city} 
              onValueChange={(v) => setFormData({ ...formData, preferred_city: v })}
            >
              <SelectTrigger className="input-field" data-testid="city-select">
                <SelectValue placeholder="Select city" />
              </SelectTrigger>
              <SelectContent>
                {cities.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {estimatedCost && (
            <div className="p-4 bg-[#E8F5E9] rounded-lg">
              <p className="text-sm text-[#4A4A4A]">Estimated Cost</p>
              <p className="text-2xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                ₹{estimatedCost.toFixed(2)}
              </p>
              <p className="text-xs text-[#71717A]">
                {formData.quantity_kg} kg × ₹{price}/kg
              </p>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading || !formData.vegetable_name || !formData.quantity_kg || !formData.preferred_city}
            className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full py-6"
            data-testid="submit-btn"
          >
            {loading ? 'Creating...' : 'Create Buy Request'}
          </Button>
        </form>
      </div>
    </div>
  );
};

// My Orders
const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await axios.get(`${API_URL}/buy-requests`);
      setOrders(response.data);
    } catch (error) {
      console.error('Failed to fetch orders:', error);
    } finally {
      setLoading(false);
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

  const getTrackingStatus = (status) => {
    const statuses = ['awaiting_assignment', 'assigned', 'in_transit', 'delivered'];
    const current = statuses.indexOf(status);
    return { statuses, current };
  };

  return (
    <div data-testid="my-orders">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        My Orders
      </h1>
      <p className="text-[#71717A] mb-8">Track and manage your buy requests</p>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-[#E2E2DC] p-6">
              <div className="skeleton h-6 w-32 rounded mb-4"></div>
              <div className="skeleton h-4 w-48 rounded"></div>
            </div>
          ))}
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((order) => {
            const tracking = getTrackingStatus(order.tracking_status);
            return (
              <div key={order.id} className="bg-white rounded-xl border border-[#E2E2DC] p-6 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      {order.razorpay_payment_id ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                          <CreditCard className="w-3 h-3" /> Paid via Razorpay ({order.razorpay_payment_id})
                        </span>
                      ) : (
                        <span className="text-xs font-mono text-[#71717A]">Buy Request</span>
                      )}
                      {order.payment_status === 'PAID' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          <CheckCircle className="w-3 h-3" /> Payment Confirmed
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-[#1A1A1A]">{order.vegetable_name}</h3>
                    <p className="text-[#71717A]">
                      {order.quantity_kg} kg · Destination: <span className="capitalize">{order.preferred_city || 'Kolkata'}</span>
                    </p>
                    {order.farmer_name && (
                      <p className="text-xs text-[#71717A] mt-0.5">
                        Farmer: <span className="font-medium text-[#1A1A1A]">{order.farmer_name}</span>
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <Badge className={getStatusColor(order.status)}>
                      {order.status}
                    </Badge>
                    {order.total_amount && (
                      <p className="font-mono font-bold text-lg text-[#1A4D2E] mt-1">
                        ₹{Number(order.total_amount).toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-[#E8F5E9] rounded-lg mb-4" data-testid="pickup-point-info">
                  <MapPin className="w-5 h-5 text-[#1A4D2E] mt-0.5" />
                  <div>
                    <p className="font-medium text-[#1A4D2E]">Pickup / Delivery Station: {order.collection_point || 'To be assigned by admin'}</p>
                    {order.delivery_address && <p className="text-sm text-[#4A4A4A]">Address: {order.delivery_address}</p>}
                    {order.collection_address && <p className="text-xs text-[#71717A] mt-0.5">Station: {order.collection_address}</p>}
                  </div>
                </div>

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
                    Ref: {order.request_code || order.id?.slice(0, 8)}
                  </span>
                  <Link
                    to={`/tracking?pnr=${encodeURIComponent(order.request_code || order.id)}`}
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
          <ShoppingCart className="w-16 h-16 text-[#E2E2DC] mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-[#1A1A1A] mb-2">No Orders Yet</h3>
          <p className="text-[#71717A] mb-6">Start by creating your first buy request</p>
          <Link to="/buyer/new-request">
            <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full">
              <Plus className="w-4 h-4 mr-2" />
              Create Buy Request
            </Button>
          </Link>
        </div>
      )}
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

  return (
    <div data-testid="notifications">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
        Notifications
      </h1>
      <p className="text-[#71717A] mb-8">Stay updated on your orders</p>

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

// Embedded Live Market Prices for Buyers
const BuyerPricesView = () => {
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
            Real-Time Benchmark Mandi Feed
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Live Vegetable Market Prices
          </h1>
          <p className="text-gray-600 text-sm mt-1">
            Track daily wholesale market benchmark rates across major trade hubs (Kolkata, Chennai, Delhi).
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

      {/* Prices Table */}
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
                    <Link to={`/buyer/new-request?vegetable=${encodeURIComponent(item.vegetable_name)}`}>
                      <Button size="sm" className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full text-xs h-8 px-4">
                        Request Lot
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

// Main Buyer Dashboard
const BuyerDashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F9F9F5] flex">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      
      <div className="flex-1 flex flex-col min-h-screen">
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

        <main
          className="flex-1 p-6 lg:p-8 relative"
          style={{
            backgroundImage: "linear-gradient(rgba(249,249,245,0.72), rgba(249,249,245,0.82)), url('/trader-bg.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundAttachment: 'fixed',
          }}
          data-testid="buyer-main"
        >
          <Routes>
            <Route index element={<DashboardHome />} />
            <Route path="prices" element={<BuyerPricesView />} />
            <Route path="marketplace" element={<Marketplace />} />
            <Route path="my-bids" element={<MyBids />} />
            <Route path="new-request" element={<NewBuyRequest />} />
            <Route path="my-requests" element={<MyOrders />} />
            <Route path="notifications" element={<Notifications />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default BuyerDashboard;
