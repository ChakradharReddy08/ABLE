import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { ArrowLeft, Calculator, ArrowRight, LayoutDashboard, LogOut } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

import { DEFAULT_PRICES, calculateNetEarnings } from '../data/defaultData';

import { API_URL } from '../config';

const CalculatorPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [vegetables, setVegetables] = useState(DEFAULT_PRICES);
  const [selectedVegetable, setSelectedVegetable] = useState('');
  const [quantity, setQuantity] = useState('');
  const [city, setCity] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const getDashboardPath = () => {
    if (!user) return '/';
    if (user.role === 'farmer') return '/farmer';
    if (user.role === 'buyer') return '/buyer';
    if (user.role === 'admin') return '/admin';
    return '/';
  };

  const dashboardPath = getDashboardPath();

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/');
  };

  useEffect(() => {
    fetchVegetables();
  }, []);

  const fetchVegetables = async () => {
    try {
      const response = await axios.get(`${API_URL}/prices`);
      if (response.data && Array.isArray(response.data) && response.data.length > 0) {
        setVegetables(response.data);
      }
    } catch (error) {
      console.warn('Backend prices unavailable, using fallback vegetable prices');
    }
  };

  const calculateEarnings = async (e) => {
    e.preventDefault();
    if (!selectedVegetable || !quantity || !city) return;

    setLoading(true);
    try {
      const response = await axios.post(
        `${API_URL}/calculator?vegetable_name=${encodeURIComponent(selectedVegetable)}&quantity_kg=${quantity}&destination_city=${city}`
      );
      setResult(response.data);
    } catch (error) {
      console.warn('Backend calculator unavailable, using local calculation calculation fallback');
      const calcResult = calculateNetEarnings(selectedVegetable, parseFloat(quantity), city, vegetables);
      setResult(calcResult);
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
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link 
          to={dashboardPath} 
          className="inline-flex items-center gap-2 text-[#4A4A4A] hover:text-[#1A4D2E] mb-8 font-medium transition-colors"
          data-testid="back-link"
        >
          <ArrowLeft className="w-4 h-4" />
          {user ? 'Back to Dashboard' : 'Back to Home'}
        </Link>

        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#1A4D2E] rounded-full mb-4">
            <Calculator className="w-8 h-8 text-white" />
          </div>
          <h1 
            className="text-3xl md:text-4xl font-bold text-[#1A1A1A]"
            style={{ fontFamily: "'Playfair Display', serif" }}
            data-testid="calculator-title"
          >
            Earnings Calculator
          </h1>
          <p className="mt-2 text-[#4A4A4A] max-w-lg mx-auto">
            Calculate your net earnings before selling. Transparent pricing with no hidden costs.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Calculator Form */}
          <div className="bg-white rounded-2xl border border-[#E2E2DC] p-8">
            <h2 className="text-xl font-semibold text-[#1A1A1A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
              Enter Details
            </h2>
            <form onSubmit={calculateEarnings} className="space-y-6">
              <div className="form-group">
                <Label className="form-label">Select Vegetable</Label>
                <Select value={selectedVegetable} onValueChange={setSelectedVegetable}>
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
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="input-field"
                  placeholder="Enter quantity in kg"
                  data-testid="quantity-input"
                />
              </div>

              <div className="form-group">
                <Label className="form-label">Destination City</Label>
                <Select value={city} onValueChange={setCity}>
                  <SelectTrigger className="input-field" data-testid="city-select">
                    <SelectValue placeholder="Select destination" />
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

              <Button
                type="submit"
                disabled={loading || !selectedVegetable || !quantity || !city}
                className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full py-6 text-lg"
                data-testid="calculate-btn"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Calculating...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Calculate Earnings
                    <ArrowRight className="w-5 h-5" />
                  </span>
                )}
              </Button>
            </form>
          </div>

          {/* Results */}
          <div>
            {result ? (
              <div className="bg-[#1A4D2E] rounded-2xl p-8 text-white" data-testid="result-card">
                <h2 className="text-xl font-semibold mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Your Earnings Breakdown
                </h2>
                
                <div className="space-y-4">
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Vegetable</span>
                    <span className="font-medium">{result.vegetable_name}</span>
                  </div>
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Quantity</span>
                    <span className="font-mono font-medium">{result.quantity_kg} kg</span>
                  </div>
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Destination</span>
                    <span className="font-medium capitalize">{result.destination_city}</span>
                  </div>
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Rate per kg</span>
                    <span className="font-mono font-medium">₹{result.rate_per_kg}</span>
                  </div>
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Gross Amount</span>
                    <span className="font-mono font-medium">₹{result.gross_amount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Transport (₹5/kg)</span>
                    <span className="font-mono font-medium text-red-300">-₹{result.transport_cost.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-3 border-b border-white/20">
                    <span className="text-white/80">Commission (₹1/kg)</span>
                    <span className="font-mono font-medium text-red-300">-₹{result.commission.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between py-4 mt-4 border-t-2 border-[#FFD700]">
                    <span className="text-xl font-semibold">Net Earnings</span>
                    <span 
                      className="text-2xl font-bold text-[#FFD700]"
                      style={{ fontFamily: "'JetBrains Mono', monospace" }}
                      data-testid="net-earnings"
                    >
                      ₹{result.net_earnings.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="mt-8">
                  <Link to="/auth?role=farmer">
                    <Button className="w-full bg-[#FFD700] hover:bg-[#E6C200] text-[#1A1A1A] rounded-full py-6 text-lg">
                      Start Selling Now
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#E2E2DC] p-8 h-full flex flex-col items-center justify-center text-center">
                <Calculator className="w-16 h-16 text-[#E2E2DC] mb-4" />
                <h3 className="text-xl font-semibold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Enter Details to Calculate
                </h3>
                <p className="text-[#71717A]">
                  Select a vegetable, enter quantity, and choose destination city to see your earnings
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Pricing Info */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-[#E2E2DC] p-6 text-center">
            <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              ₹5/kg
            </p>
            <p className="text-[#71717A] mt-2">Transportation Cost</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E2E2DC] p-6 text-center">
            <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              ₹1/kg
            </p>
            <p className="text-[#71717A] mt-2">Platform Commission</p>
          </div>
          <div className="bg-white rounded-xl border border-[#E2E2DC] p-6 text-center">
            <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              100%
            </p>
            <p className="text-[#71717A] mt-2">Transparent Pricing</p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default CalculatorPage;
