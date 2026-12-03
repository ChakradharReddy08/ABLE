import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { ArrowLeft, TrendingUp, TrendingDown, Minus, RefreshCw, LayoutDashboard, LogOut, Sparkles, Zap, Bot, Search } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

import { DEFAULT_PRICES } from '../data/defaultData';
import GeminiMarketSyncModal from '../components/GeminiMarketSyncModal';

import { API_URL } from '../config';

const PricesPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [prices, setPrices] = useState(DEFAULT_PRICES);
  const [loading, setLoading] = useState(false);
  const [selectedCity, setSelectedCity] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);

  const getDashboardPath = () => {
    if (!user) return '/';
    if (user.role === 'farmer') return '/farmer';
    if (user.role === 'buyer') return '/buyer';
    if (user.role === 'admin') return '/admin';
    return '/';
  };

  const dashboardPath = getDashboardPath();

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
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/prices`);
      if (response.data && Array.isArray(response.data) && response.data.length > 0) {
        setPrices(response.data);
      }
    } catch (error) {
      console.warn('Backend prices unavailable, using fallback price data');
    } finally {
      setLoading(false);
    }
  };

  const cities = ['all', 'kolkata', 'chennai', 'delhi'];

  const getPriceForCity = (price, city) => {
    if (city === 'all') return null;
    return price[`${city}_price`];
  };

  const getRandomTrend = () => {
    const trends = ['up', 'down', 'stable'];
    return trends[Math.floor(Math.random() * 3)];
  };

  const TrendIcon = ({ trend }) => {
    if (trend === 'up') return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (trend === 'down') return <TrendingDown className="w-4 h-4 text-red-500" />;
    return <Minus className="w-4 h-4 text-gray-400" />;
  };

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F9F9F5]">
      {/* Header */}
      <header className="glass sticky top-0 z-50 border-b border-[#E2E2DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to={dashboardPath} className="flex items-center gap-2">
              <div className="w-10 h-10 bg-[#1A4D2E] rounded-full flex items-center justify-center">
                <span className="text-white text-xl font-bold">A</span>
              </div>
              <span className="font-heading text-xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'Playfair Display', serif" }}>
                ABLE
              </span>
            </Link>

            <div className="flex items-center gap-3">
              {user ? (
                <>
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="font-medium">{user.name}</span>
                    <span className="capitalize text-emerald-600 font-semibold">({user.role})</span>
                  </div>
                  <Link to={dashboardPath}>
                    <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-5 text-sm flex items-center gap-1.5 shadow-sm">
                      <LayoutDashboard className="w-4 h-4" />
                      Dashboard
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    onClick={handleLogout}
                    className="text-gray-500 hover:text-red-600 p-2 h-auto"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </Button>
                </>
              ) : (
                <Link to="/auth">
                  <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-6">
                    Get Started
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link 
          to={dashboardPath} 
          className="inline-flex items-center gap-2 text-[#4A4A4A] hover:text-[#1A4D2E] mb-8 font-medium transition-colors"
          data-testid="back-link"
        >
          <ArrowLeft className="w-4 h-4" />
          {user ? 'Back to Dashboard' : 'Back to Home'}
        </Link>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold uppercase tracking-wider border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Real-time APMC Mandi Feed
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-medium border border-blue-200">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Google Gemini Live AI</span>
                {aiStatus?.has_key && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Gemini Key Configured"></span>
                )}
              </div>
            </div>
            <h1 
              className="text-3xl md:text-4xl font-bold text-[#1A1A1A]"
              style={{ fontFamily: "'Playfair Display', serif" }}
              data-testid="prices-title"
            >
              Live Vegetable Market Prices
            </h1>
            <p className="mt-2 text-[#4A4A4A]">
              Current live wholesale benchmark prices across Kolkata, Chennai, and Delhi markets
              {aiStatus?.last_sync && (
                <span className="ml-2 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Updated: {new Date(aiStatus.last_sync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              onClick={() => setIsSyncModalOpen(true)}
              className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-5 shadow-sm flex items-center gap-2"
              data-testid="gemini-sync-btn"
            >
              <Sparkles className="w-4 h-4 text-emerald-300" />
              Gemini Live Sync
            </Button>
            <Button
              onClick={fetchPrices}
              variant="outline"
              className="border-2 border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#1A4D2E] hover:text-white rounded-full"
              data-testid="refresh-btn"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* City Filter & Search */}
        <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between mb-8">
          <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
            {cities.map((city) => (
              <Button
                key={city}
                variant={selectedCity === city ? 'default' : 'outline'}
                className={`rounded-full capitalize text-sm ${
                  selectedCity === city 
                    ? 'bg-[#1A4D2E] text-white' 
                    : 'border-[#E2E2DC] text-[#4A4A4A] hover:border-[#1A4D2E]'
                }`}
                onClick={() => setSelectedCity(city)}
                data-testid={`filter-${city}`}
              >
                {city === 'all' ? 'All Cities' : city}
              </Button>
            ))}
          </div>

          <div className="relative min-w-[260px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search vegetable (e.g. Potato, Tomato)..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-full bg-white border border-[#E2E2DC] focus:outline-none focus:ring-2 focus:ring-[#1A4D2E]"
            />
          </div>
        </div>

        {/* Price Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-[#E2E2DC] p-6">
                <div className="skeleton h-6 w-24 rounded mb-4"></div>
                <div className="skeleton h-8 w-16 rounded mb-2"></div>
                <div className="skeleton h-4 w-20 rounded"></div>
              </div>
            ))}
          </div>
        ) : selectedCity === 'all' ? (
          // All cities view - table format
          <div className="bg-white rounded-xl border border-[#E2E2DC] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#F9F9F5]">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-medium text-[#4A4A4A]">Vegetable</th>
                    <th className="px-6 py-4 text-right text-sm font-medium text-[#4A4A4A]">Kolkata (₹/kg)</th>
                    <th className="px-6 py-4 text-right text-sm font-medium text-[#4A4A4A]">Chennai (₹/kg)</th>
                    <th className="px-6 py-4 text-right text-sm font-medium text-[#4A4A4A]">Delhi (₹/kg)</th>
                    <th className="px-6 py-4 text-center text-sm font-medium text-[#4A4A4A]">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {prices
                    .filter(p => !searchQuery || p.vegetable_name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((price, index) => (
                    <tr 
                      key={price.id || index} 
                      className="border-t border-[#E2E2DC] hover:bg-[#F9F9F5] transition-colors"
                      data-testid={`price-row-${index}`}
                    >
                      <td className="px-6 py-4">
                        <span className="font-semibold text-[#1A1A1A]">{price.vegetable_name}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="font-mono text-[#1A4D2E] font-bold">₹{price.kolkata_price}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="font-mono text-[#1A4D2E] font-bold">₹{price.chennai_price}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="font-mono text-[#1A4D2E] font-bold">₹{price.delhi_price}</span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Link to={user ? dashboardPath : '/auth'}>
                          <Button size="sm" className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full text-xs px-3.5 h-7">
                            {user?.role === 'buyer' ? 'Order' : 'Trade'}
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {prices.filter(p => !searchQuery || p.vegetable_name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-[#71717A]">
                        No vegetables found matching "{searchQuery}"
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          // Single city view - card format
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {prices
              .filter(p => !searchQuery || p.vegetable_name.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((price, index) => {
              const cityPrice = getPriceForCity(price, selectedCity);
              const trend = getRandomTrend();
              
              return (
                <div 
                  key={price.id || index}
                  className="bg-white rounded-xl border border-[#E2E2DC] p-6 card-hover flex flex-col justify-between"
                  data-testid={`price-card-${index}`}
                >
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <h3 className="font-semibold text-[#1A1A1A] text-lg" style={{ fontFamily: "'Playfair Display', serif" }}>
                        {price.vegetable_name}
                      </h3>
                      <TrendIcon trend={trend} />
                    </div>
                    <p 
                      className="text-3xl font-bold text-[#1A4D2E]"
                      style={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      ₹{cityPrice}
                    </p>
                    <p className="text-sm text-[#71717A] mt-1">per kg</p>
                    <p className="text-xs text-[#71717A] mt-3 capitalize">
                      {selectedCity} Market
                    </p>
                  </div>
                  <Link to={user ? dashboardPath : '/auth'} className="mt-4">
                    <Button size="sm" className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full text-xs">
                      {user?.role === 'buyer' ? 'Order at this Price' : 'Sell at this Price'}
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        {/* Info Section */}
        <div className="mt-12 bg-[#E8F5E9] rounded-xl p-8">
          <h2 
            className="text-2xl font-bold text-[#1A1A1A] mb-4"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            About Our Pricing
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <h3 className="font-semibold text-[#1A4D2E] mb-2">Transport Cost</h3>
              <p className="text-[#4A4A4A]">₹5 per kg is charged for transportation to the destination city.</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#1A4D2E] mb-2">Commission</h3>
              <p className="text-[#4A4A4A]">₹1 per kg commission for platform services and support.</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#1A4D2E] mb-2">Your Earnings</h3>
              <p className="text-[#4A4A4A]">Net = (Quantity × Rate) - Transport - Commission</p>
            </div>
          </div>
          <div className="mt-6">
            <Link to="/calculator">
              <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full">
                Calculate Your Earnings
              </Button>
            </Link>
          </div>
        </div>

        {/* Gemini Market Sync Modal */}
        <GeminiMarketSyncModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
          onPricesUpdated={() => {
            fetchPrices();
            fetchAiStatus();
          }}
        />
      </main>
    </div>
  );
};

export default PricesPage;
