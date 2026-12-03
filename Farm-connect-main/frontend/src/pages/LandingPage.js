import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { 
  Truck, 
  Calculator, 
  MapPin, 
  TrendingUp, 
  ArrowRight, 
  TrainFront, 
  Search, 
  Sparkles, 
  ShieldCheck,
  LayoutDashboard,
  LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

const LandingPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [homePnr, setHomePnr] = useState('');

  const getDashboardPath = () => {
    if (!user) return '/auth';
    if (user.role === 'farmer') return '/farmer';
    if (user.role === 'buyer') return '/buyer';
    if (user.role === 'admin') return '/admin';
    return '/';
  };
  const dashboardPath = getDashboardPath();

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
  };

  const handlePnrSearch = (e) => {
    e.preventDefault();
    if (homePnr.trim()) {
      navigate(`/tracking?pnr=${encodeURIComponent(homePnr.trim().toUpperCase())}`);
    }
  };

  const features = [
    {
      to: "/prices",
      icon: <TrendingUp className="w-8 h-8" />,
      title: "Live Market Prices",
      description: "Real-time vegetable prices from Kolkata, Chennai, and Delhi markets"
    },
    {
      to: "/calculator",
      icon: <Calculator className="w-8 h-8" />,
      title: "Earnings Calculator",
      description: "Know your exact earnings before selling - transparent pricing"
    },
    {
      to: "/stations",
      icon: <MapPin className="w-8 h-8" />,
      title: "Railway Station Collection",
      description: "Convenient collection points near major railway stations"
    },
    {
      to: "/tracking",
      icon: <TrainFront className="w-8 h-8" />,
      title: "Train PNR Live Tracking",
      description: "Track your vegetable consignments on trains with exact GPS track coordinates, delay status & cold telemetry"
    }
  ];

  return (
    <div className="min-h-screen bg-[#F9F9F5]">
      {/* Navigation */}
      <nav className="glass sticky top-0 z-50 border-b border-[#E2E2DC] bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center gap-2" data-testid="logo">
              <div className="w-10 h-10 bg-[#1A4D2E] rounded-full flex items-center justify-center">
                <span className="text-white text-xl font-bold">A</span>
              </div>
              <span className="font-heading text-xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'Playfair Display', serif" }}>
                ABLE
              </span>
            </Link>

            <div className="flex items-center gap-3">
              {user ? (
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-emerald-900 bg-emerald-100/90 font-medium px-3 py-1.5 rounded-full border border-emerald-200 hidden sm:inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    {user.name} ({user.role})
                  </span>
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
                </div>
              ) : (
                <Link to="/auth" data-testid="nav-login">
                  <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-6">
                    Get Started
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-16 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              {user && (
                <div className="mb-6 inline-flex items-center gap-2 p-2 pr-4 bg-emerald-50 border border-emerald-200 rounded-full text-emerald-900 text-sm shadow-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse ml-2"></span>
                  <span>Welcome back, <strong>{user.name}</strong> ({user.role})</span>
                  <Link to={dashboardPath} className="font-bold underline text-[#1A4D2E] hover:text-emerald-700 ml-2">
                    Open Your Dashboard →
                  </Link>
                </div>
              )}

              <h1 
                className="text-4xl md:text-5xl lg:text-6xl font-bold text-[#1A1A1A] leading-tight"
                style={{ fontFamily: "'Playfair Display', serif" }}
                data-testid="hero-title"
              >
                Connecting Farmers with Buyers Across India
              </h1>
              <p className="mt-6 text-lg text-[#4A4A4A] leading-relaxed max-w-xl">
                Sell your vegetables directly to buyers in Kolkata, Chennai, and Delhi. 
                Get the best prices, transparent calculations, and convenient railway station collection points.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-4">
                {user ? (
                  <Link to={dashboardPath}>
                    <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-8 py-6 text-lg w-full sm:w-auto shadow-md">
                      Go to {user.role === 'farmer' ? 'Farmer' : user.role === 'buyer' ? 'Buyer' : 'Admin'} Dashboard
                      <ArrowRight className="ml-2 w-5 h-5" />
                    </Button>
                  </Link>
                ) : (
                  <Link to="/auth" data-testid="hero-cta">
                    <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-8 py-6 text-lg w-full sm:w-auto">
                      Start Selling Today
                      <ArrowRight className="ml-2 w-5 h-5" />
                    </Button>
                  </Link>
                )}
                <Link to="/calculator" data-testid="hero-calculator">
                  <Button variant="outline" className="border-2 border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#1A4D2E] hover:text-white rounded-full px-8 py-6 text-lg w-full sm:w-auto">
                    Calculate Earnings
                  </Button>
                </Link>
              </div>
            </div>
            <div className="relative">
              <img 
                src="https://images.unsplash.com/photo-1623211265502-412854043d15?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzR8MHwxfHNlYXJjaHwyfHxpbmRpYW4lMjBmYXJtZXIlMjBmaWVsZHxlbnwwfHx8fDE3NjY2Nzg3NDh8MA&ixlib=rb-4.1.0&q=85&w=800"
                alt="Indian farmer in field"
                className="rounded-2xl shadow-2xl w-full object-cover max-h-[500px]"
                data-testid="hero-image"
              />
              <div className="absolute -bottom-6 -left-6 bg-white rounded-xl p-4 shadow-lg">
                <p className="text-sm text-[#71717A]">Average Farmer Earnings</p>
                <p className="text-2xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>₹25,000+</p>
                <p className="text-xs text-[#71717A]">per month</p>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* Train Parcel PNR Search Section */}
      <section className="py-12 bg-white border-y border-[#E2E2DC] relative overflow-hidden" data-testid="train-pnr-section">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-[#1A4D2E] to-[#123620] rounded-3xl p-6 sm:p-10 text-white shadow-2xl relative overflow-hidden">
            {/* Background train silhouette */}
            <div className="absolute -right-10 -bottom-10 opacity-10 pointer-events-none">
              <TrainFront className="w-80 h-80 text-white" />
            </div>

            <div className="relative z-10 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-3 border border-white/15">
                <TrainFront className="w-4 h-4 text-emerald-400" />
                Train-Only Cargo & Parcel Tracking
              </div>
              <h2 
                className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white mb-2"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Track Your Train Parcel by PNR
              </h2>
              <p className="text-emerald-100 text-sm sm:text-base mb-6">
                Enter your 10-digit Indian Railways PNR or ABLE consignment code to view exact live train location, passing stations, speed, and cold-chain temperature.
              </p>

              <form onSubmit={handlePnrSearch} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <TrainFront className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Enter 10-digit Train PNR or Booking Code (e.g. 8492015823)"
                    value={homePnr}
                    onChange={(e) => setHomePnr(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 rounded-2xl bg-white text-gray-900 placeholder-gray-400 text-base focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-inner"
                  />
                </div>
                <Button 
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold px-8 py-4 rounded-2xl text-base shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"
                >
                  <Search className="w-5 h-5" />
                  Track Live Train
                </Button>
              </form>

              {/* Sample PNR quick clicks */}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-emerald-200">
                <span className="font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Exact Trains:
                </span>
                <button
                  type="button"
                  onClick={() => { setHomePnr('16339'); navigate('/tracking?pnr=16339'); }}
                  className="bg-emerald-400 text-gray-950 font-bold px-3 py-1 rounded-full border border-emerald-300 transition-all font-mono shadow-sm hover:bg-emerald-300"
                >
                  16339 (Mumbai LTT → Nagercoil)
                </button>
                <button
                  type="button"
                  onClick={() => { setHomePnr('12301'); navigate('/tracking?pnr=12301'); }}
                  className="bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-full border border-white/20 transition-all font-mono"
                >
                  12301 (Howrah → Delhi)
                </button>
                <button
                  type="button"
                  onClick={() => { setHomePnr('12626'); navigate('/tracking?pnr=12626'); }}
                  className="bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-full border border-white/20 transition-all font-mono"
                >
                  12626 (Kerala Express)
                </button>
                <button
                  type="button"
                  onClick={() => { setHomePnr('00101'); navigate('/tracking?pnr=00101'); }}
                  className="bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-full border border-white/20 transition-all font-mono"
                >
                  00101 (Kisan Rail)
                </button>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 lg:py-32" id="features">

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 
              className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1A1A1A]"
              style={{ fontFamily: "'Playfair Display', serif" }}
              data-testid="features-title"
            >
              Why Choose ABLE?
            </h2>
            <p className="mt-4 text-lg text-[#4A4A4A] max-w-2xl mx-auto">
              Click any feature below to explore live prices, earnings calculations, station hubs, and more
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <Link 
                key={index} 
                to={feature.to}
                className="bg-white rounded-2xl border border-[#E2E2DC] p-8 card-hover block text-left group transition-all duration-200 hover:border-[#1A4D2E] hover:shadow-xl relative cursor-pointer"
                data-testid={`feature-card-${index}`}
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="w-16 h-16 bg-[#E8F5E9] rounded-xl flex items-center justify-center text-[#1A4D2E] group-hover:bg-[#1A4D2E] group-hover:text-white transition-colors">
                    {feature.icon}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#F9F9F5] group-hover:bg-[#1A4D2E] flex items-center justify-center text-[#4A4A4A] group-hover:text-white transition-all shadow-sm">
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-[#1A1A1A] mb-3 group-hover:text-[#1A4D2E] transition-colors" style={{ fontFamily: "'Playfair Display', serif" }}>
                  {feature.title}
                </h3>
                <p className="text-[#4A4A4A] leading-relaxed">
                  {feature.description}
                </p>
                <div className="mt-4 inline-flex items-center text-sm font-semibold text-[#1A4D2E] group-hover:underline">
                  Open Page <ArrowRight className="w-4 h-4 ml-1" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 lg:py-32 bg-[#E8F5E9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 
              className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1A1A1A]"
              style={{ fontFamily: "'Playfair Display', serif" }}
              data-testid="how-it-works-title"
            >
              How It Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { step: "1", title: "Register", desc: "Sign up as a farmer or buyer" },
              { step: "2", title: "List Vegetables", desc: "Select vegetables and destination city" },
              { step: "3", title: "Get Collection Point", desc: "Receive nearest railway station address" },
              { step: "4", title: "Track & Get Paid", desc: "Track goods and receive payment" }
            ].map((item, index) => (
              <div key={index} className="text-center" data-testid={`step-${index}`}>
                <div className="w-16 h-16 bg-[#1A4D2E] rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4">
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold text-[#1A1A1A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
                  {item.title}
                </h3>
                <p className="text-[#4A4A4A]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Marketplace Preview */}
      <section className="py-20 lg:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <img 
                src="https://images.unsplash.com/photo-1609126986933-e3c84f19d49c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzV8MHwxfHNlYXJjaHwzfHxmcmVzaCUyMHZlZ2V0YWJsZXMlMjBtYXJrZXR8ZW58MHx8fHwxNzY2Njc4NzUxfDA&ixlib=rb-4.1.0&q=85&w=800"
                alt="Fresh vegetables market"
                className="rounded-2xl shadow-xl w-full object-cover max-h-[500px]"
                data-testid="marketplace-image"
              />
            </div>
            <div>
              <h2 
                className="text-3xl md:text-4xl font-bold text-[#1A1A1A]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Fresh Vegetables, Fair Prices
              </h2>
              <p className="mt-6 text-lg text-[#4A4A4A] leading-relaxed">
                Our platform ensures farmers get the best market rates while buyers receive fresh, 
                quality vegetables directly from farms across India.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-6">
                <div>
                  <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>500+</p>
                  <p className="text-[#71717A]">Active Farmers</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>200+</p>
                  <p className="text-[#71717A]">Verified Buyers</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>3</p>
                  <p className="text-[#71717A]">Major Cities</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-[#1A4D2E]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>6</p>
                  <p className="text-[#71717A]">Collection Points</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-[#1A4D2E]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 
            className="text-3xl md:text-4xl lg:text-5xl font-bold text-white"
            style={{ fontFamily: "'Playfair Display', serif" }}
            data-testid="cta-title"
          >
            Ready to Grow Your Business?
          </h2>
          <p className="mt-6 text-lg text-white/80 max-w-2xl mx-auto">
            Join thousands of farmers and buyers already using ABLE to trade vegetables across India
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/auth?role=farmer" data-testid="cta-farmer">
              <Button className="bg-[#FFD700] hover:bg-[#E6C200] text-[#1A1A1A] rounded-full px-8 py-6 text-lg w-full sm:w-auto">
                Register as Farmer
              </Button>
            </Link>
            <Link to="/auth?role=buyer" data-testid="cta-buyer">
              <Button className="bg-white hover:bg-white/90 text-[#1A4D2E] rounded-full px-8 py-6 text-lg w-full sm:w-auto">
                Register as Buyer
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#1A1A1A] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 bg-[#1A4D2E] rounded-full flex items-center justify-center">
                  <span className="text-white text-xl font-bold">A</span>
                </div>
                <span className="text-xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
                  ABLE
                </span>
              </div>
              <p className="text-white/60 text-sm">
                Connecting farmers with buyers across India for better prices and transparent transactions.
              </p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Quick Links</h4>
              <div className="space-y-2">
                <Link to="/prices" className="block text-white/60 hover:text-white text-sm">Prices</Link>
                <Link to="/calculator" className="block text-white/60 hover:text-white text-sm">Calculator</Link>
                <Link to="/auth" className="block text-white/60 hover:text-white text-sm">Login</Link>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Cities</h4>
              <div className="space-y-2 text-white/60 text-sm">
                <p>Kolkata</p>
                <p>Chennai</p>
                <p>Delhi</p>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Contact</h4>
              <div className="space-y-2 text-white/60 text-sm">
                <p>support@agriconnect.in</p>
                <p>+91 1800-XXX-XXXX</p>
              </div>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-white/10 text-center text-white/40 text-sm">
            <p>&copy; 2024 ABLE. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
