import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { ArrowLeft, TrainFront, MapPin, Search, RefreshCw, Phone, CheckCircle2, LayoutDashboard, LogOut } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

import { DEFAULT_STATIONS } from '../data/defaultData';

import { API_URL } from '../config';

const StationsPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [points, setPoints] = useState(DEFAULT_STATIONS);
  const [loading, setLoading] = useState(false);
  const [selectedCity, setSelectedCity] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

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
    fetchStations();
  }, []);

  const fetchStations = async () => {
    try {
      const response = await axios.get(`${API_URL}/collection-points`);
      if (response.data && Array.isArray(response.data) && response.data.length > 0) {
        setPoints(response.data);
      }
    } catch (error) {
      console.warn('Backend collection points unavailable, using fallback station network data');
    } finally {
      setLoading(false);
    }
  };

  const cities = ['all', 'kolkata', 'chennai', 'delhi', 'other'];

  const filteredPoints = points.filter((p) => {
    const matchesCity = 
      selectedCity === 'all' 
        ? true 
        : selectedCity === 'other'
          ? !['kolkata', 'chennai', 'delhi'].includes(p.city?.toLowerCase())
          : p.city?.toLowerCase() === selectedCity.toLowerCase();

    const matchesSearch = 
      searchQuery === '' 
        ? true 
        : (p.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
           p.address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
           p.city?.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesCity && matchesSearch;
  });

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
            <h1 
              className="text-3xl md:text-4xl font-bold text-[#1A1A1A]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Railway Station Collection Network
            </h1>
            <p className="mt-2 text-[#4A4A4A]">
              Drop off your harvest at your local station; buyers receive produce safely at their city terminal.
            </p>
          </div>
          <Button
            onClick={fetchStations}
            variant="outline"
            className="border-2 border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#1A4D2E] hover:text-white rounded-full"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh Stations
          </Button>
        </div>

        {/* Search & City Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8 items-stretch sm:items-center justify-between">
          <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
            {cities.map((city) => (
              <button
                key={city}
                onClick={() => setSelectedCity(city)}
                className={`px-5 py-2.5 rounded-full text-sm font-medium transition-colors capitalize whitespace-nowrap ${
                  selectedCity === city
                    ? 'bg-[#1A4D2E] text-white shadow-sm'
                    : 'bg-white border border-[#E2E2DC] text-[#4A4A4A] hover:bg-[#E8F5E9] hover:text-[#1A4D2E]'
                }`}
              >
                {city === 'all' ? 'All Stations' : city}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-3.5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search station or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-white rounded-full border-[#E2E2DC]"
            />
          </div>
        </div>

        {/* Stations Grid */}
        {loading ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-[#E2E2DC]">
            <div className="w-10 h-10 border-4 border-[#1A4D2E] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-[#4A4A4A]">Loading railway collection stations...</p>
          </div>
        ) : filteredPoints.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-[#E2E2DC]">
            <p className="text-[#4A4A4A] text-lg">No collection stations found matching your filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPoints.map((station) => (
              <div
                key={station.id}
                className="bg-white rounded-2xl border border-[#E2E2DC] p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-[#E8F5E9] text-[#1A4D2E] flex items-center justify-center">
                      <TrainFront className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-semibold capitalize px-3 py-1 rounded-full bg-[#E8F5E9] text-[#1A4D2E]">
                      {station.city} Hub
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
                    {station.name}
                  </h3>
                  <div className="flex items-start gap-2 text-sm text-[#4A4A4A] mb-4">
                    <MapPin className="w-4 h-4 text-[#1A4D2E] shrink-0 mt-0.5" />
                    <span>{station.address}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E2E2DC] flex items-center justify-between text-xs text-[#71717A]">
                  <span className="flex items-center gap-1 text-green-600 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Active Parcel Center
                  </span>
                  <span>Daily Freight Trains</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom CTA */}
        <div className="mt-16 bg-[#1A4D2E] text-white rounded-3xl p-8 sm:p-12 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>
            Ready to Drop Off or Receive Vegetables?
          </h2>
          <p className="text-white/80 max-w-xl mx-auto mb-8">
            Create an account to book space in daily railway freight cars and access guaranteed trade prices.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/auth?role=farmer">
              <Button className="bg-[#FFD700] hover:bg-[#E6C200] text-[#1A1A1A] rounded-full px-8 py-6 text-base w-full sm:w-auto font-semibold">
                Register as Farmer
              </Button>
            </Link>
            <Link to="/auth?role=buyer">
              <Button className="bg-white hover:bg-white/90 text-[#1A4D2E] rounded-full px-8 py-6 text-base w-full sm:w-auto font-semibold">
                Register as Buyer
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default StationsPage;
