import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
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
import { ArrowLeft, Eye, EyeOff, Mail, ShieldCheck, RotateCcw, CheckCircle2 } from 'lucide-react';

const AuthPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, register, sendOtp } = useAuth();
  
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Signup multi-step: 'form' -> 'otp'
  const [signupStep, setSignupStep] = useState('form');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRefs = useRef([]);

  const defaultRole = searchParams.get('role') || 'farmer';
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: defaultRole,
    city: '',
    address: ''
  });

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer = null;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [resendCooldown]);

  // Focus first OTP input when transitioning to OTP step
  useEffect(() => {
    if (signupStep === 'otp' && otpInputRefs.current[0]) {
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    }
  }, [signupStep]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRoleChange = (value) => {
    setFormData({ ...formData, role: value, city: '' });
  };

  const handleCityChange = (value) => {
    setFormData({ ...formData, city: value });
  };

  // OTP box input handler with auto-advance
  const handleOtpDigitChange = (index, value) => {
    // Only accept numbers
    const cleanVal = value.replace(/\D/g, '');
    const newDigits = [...otpDigits];

    if (!cleanVal) {
      newDigits[index] = '';
      setOtpDigits(newDigits);
      return;
    }

    // Handle single digit
    newDigits[index] = cleanVal.slice(-1);
    setOtpDigits(newDigits);

    // Auto-focus next input
    if (index < 5 && cleanVal) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim();
    const numbersOnly = pastedData.replace(/\D/g, '').slice(0, 6);
    if (!numbersOnly) return;

    const newDigits = [...otpDigits];
    for (let i = 0; i < numbersOnly.length; i++) {
      newDigits[i] = numbersOnly[i];
    }
    setOtpDigits(newDigits);

    // Focus the next empty slot or the last slot
    const nextIndex = Math.min(numbersOnly.length, 5);
    otpInputRefs.current[nextIndex]?.focus();
  };

  // Step 1: Send OTP to user's email
  const handleInitiateSignup = async (e) => {
    e.preventDefault();
    
    // Form validations
    if (!formData.name.trim()) {
      toast.error('Please enter your full name');
      return;
    }
    if (!formData.phone.trim()) {
      toast.error('Please enter your phone number');
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (!formData.password || formData.password.length < 6) {
      toast.error('Password must be at least 6 characters long');
      return;
    }
    if (!formData.city) {
      toast.error(formData.role === 'farmer' ? 'Please select your region' : 'Please select your city');
      return;
    }

    setLoading(true);
    try {
      await sendOtp(formData.email.trim().toLowerCase(), formData.name.trim(), 'signup');
      toast.success(`Verification code sent to ${formData.email}! Please check your email inbox.`);
      setSignupStep('otp');
      setResendCooldown(60);
      setOtpDigits(['', '', '', '', '', '']);
    } catch (error) {
      const message = error.response?.data?.detail 
        || (error.message === 'Network Error' 
            ? 'Backend server is unreachable. Please ensure the backend is running.' 
            : (error.message || 'Failed to send verification code'));
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    try {
      await sendOtp(formData.email.trim().toLowerCase(), formData.name.trim(), 'signup');
      toast.success('A fresh verification code has been sent to your email.');
      setResendCooldown(60);
      setOtpDigits(['', '', '', '', '', '']);
      otpInputRefs.current[0]?.focus();
    } catch (error) {
      const message = error.response?.data?.detail || 'Failed to resend verification code';
      toast.error(message);
    } finally {
      setResending(false);
    }
  };

  // Step 2: Verify OTP and complete registration
  const handleVerifyOtpAndRegister = async (e) => {
    e.preventDefault();
    const otpCode = otpDigits.join('').trim();
    if (otpCode.length !== 6) {
      toast.error('Please enter the full 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const user = await register({
        ...formData,
        email: formData.email.trim().toLowerCase(),
        otp: otpCode
      });
      toast.success(`Account verified & created successfully! Welcome, ${user.name}!`);
      navigateToDashboard(user.role);
    } catch (error) {
      const message = error.response?.data?.detail 
        || (error.message === 'Network Error' 
            ? 'Backend server is unreachable.' 
            : (error.message || 'Verification failed'));
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  // Login handler
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let user;
      try {
        user = await login(formData.email.trim().toLowerCase(), formData.password);
      } catch (firstErr) {
        if (firstErr.message === 'Network Error') {
          await new Promise((r) => setTimeout(r, 1500));
          user = await login(formData.email.trim().toLowerCase(), formData.password);
        } else {
          throw firstErr;
        }
      }
      toast.success(`Welcome back, ${user.name}!`);
      navigateToDashboard(user.role);
    } catch (error) {
      const message = error.response?.data?.detail 
        || (error.message === 'Network Error' 
            ? 'Backend server is unreachable. Please ensure the backend is running (launch via start-app.bat or npm run dev).' 
            : (error.message || 'Invalid email or password'));
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const navigateToDashboard = (role) => {
    if (role === 'farmer') navigate('/farmer');
    else if (role === 'buyer') navigate('/buyer');
    else if (role === 'admin') navigate('/admin');
  };

  const toggleAuthMode = () => {
    setIsLogin(!isLogin);
    setSignupStep('form');
    setOtpDigits(['', '', '', '', '', '']);
    setResendCooldown(0);
  };

  return (
    <div className="min-h-screen bg-[#F9F9F5] flex">
      {/* Left Side - Form */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-8">
        <div className="w-full max-w-md">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-[#4A4A4A] hover:text-[#1A4D2E] mb-6 transition-colors"
            data-testid="back-link"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>

          {/* Header Title */}
          <div className="mb-6">
            <h1 
              className="text-3xl font-bold text-[#1A1A1A]"
              style={{ fontFamily: "'Playfair Display', serif" }}
              data-testid="auth-title"
            >
              {isLogin 
                ? 'Welcome Back' 
                : (signupStep === 'otp' ? 'Verify Your Email' : 'Create Account')}
            </h1>
            <p className="mt-2 text-[#4A4A4A] text-sm md:text-base">
              {isLogin 
                ? 'Sign in to access your dashboard' 
                : (signupStep === 'otp' 
                    ? `Enter the 6-digit code sent to your email` 
                    : 'Join ABLE and start trading direct across India')}
            </p>
          </div>

          {/* LOGIN FORM */}
          {isLogin && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="form-group">
                <Label htmlFor="login-email" className="form-label text-sm font-medium text-[#2D3748]">
                  Email Address
                </Label>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="input-field mt-1"
                  placeholder="Enter your email"
                  data-testid="email-input"
                />
              </div>

              <div className="form-group">
                <Label htmlFor="login-password" className="form-label text-sm font-medium text-[#2D3748]">
                  Password
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={formData.password}
                    onChange={handleChange}
                    className="input-field pr-10"
                    placeholder="Enter your password"
                    data-testid="password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#1A1A1A]"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full py-6 text-base font-semibold transition-all mt-2"
                data-testid="submit-btn"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Signing in...
                  </span>
                ) : (
                  'Sign In'
                )}
              </Button>
            </form>
          )}

          {/* SIGNUP STEP 1: REGISTRATION DETAILS */}
          {!isLogin && signupStep === 'form' && (
            <form onSubmit={handleInitiateSignup} className="space-y-4">
              <div className="form-group">
                <Label htmlFor="name" className="form-label text-sm font-medium text-[#2D3748]">
                  Full Name
                </Label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="input-field mt-1"
                  placeholder="Enter your full name"
                  data-testid="name-input"
                />
              </div>

              <div className="form-group">
                <Label htmlFor="phone" className="form-label text-sm font-medium text-[#2D3748]">
                  Phone Number
                </Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={handleChange}
                  className="input-field mt-1"
                  placeholder="Enter phone number"
                  data-testid="phone-input"
                />
              </div>

              <div className="form-group">
                <Label className="form-label text-sm font-medium text-[#2D3748]">Register As</Label>
                <Select value={formData.role} onValueChange={handleRoleChange}>
                  <SelectTrigger className="input-field mt-1" data-testid="role-select">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="farmer">Farmer (Producer)</SelectItem>
                    <SelectItem value="buyer">Buyer (Trader / Merchant)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="form-group">
                <Label className="form-label text-sm font-medium text-[#2D3748]">
                  {formData.role === 'farmer' ? 'Your Region (nearest railway hub)' : 'Destination City'}
                </Label>
                <Select value={formData.city} onValueChange={handleCityChange}>
                  <SelectTrigger className="input-field mt-1" data-testid="city-select">
                    <SelectValue placeholder={formData.role === 'farmer' ? 'Select your region' : 'Select city'} />
                  </SelectTrigger>
                  <SelectContent>
                    {(formData.role === 'farmer'
                      ? [['nashik', 'Nashik (Maharashtra)'], ['guntur', 'Guntur (Andhra Pradesh)'], ['nagpur', 'Nagpur (Maharashtra)'], ['indore', 'Indore (Madhya Pradesh)'], ['bhubaneswar', 'Bhubaneswar (Odisha)'], ['bhopal', 'Bhopal (Madhya Pradesh)']]
                      : [['kolkata', 'Kolkata'], ['chennai', 'Chennai'], ['delhi', 'Delhi']]
                    ).map(([v, l]) => (
                      <SelectItem key={v} value={v} data-testid={`city-option-${v}`}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="form-group">
                <Label htmlFor="email" className="form-label text-sm font-medium text-[#2D3748]">
                  Email Address <span className="text-xs text-[#1A4D2E] font-normal">(OTP verification required)</span>
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="input-field mt-1"
                  placeholder="name@example.com"
                  data-testid="email-input"
                />
              </div>

              <div className="form-group">
                <Label htmlFor="password" className="form-label text-sm font-medium text-[#2D3748]">
                  Password
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={formData.password}
                    onChange={handleChange}
                    className="input-field pr-10"
                    placeholder="At least 6 characters"
                    data-testid="password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#1A1A1A]"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full py-6 text-base font-semibold transition-all mt-3"
                data-testid="submit-btn"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Sending verification code...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Mail className="w-4 h-4" />
                    Continue & Verify Email
                  </span>
                )}
              </Button>
            </form>
          )}

          {/* SIGNUP STEP 2: OTP VERIFICATION */}
          {!isLogin && signupStep === 'otp' && (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-center mb-4">
                <div className="w-14 h-14 bg-[#E8F5E9] rounded-full flex items-center justify-center text-[#1A4D2E]">
                  <ShieldCheck className="w-7 h-7" />
                </div>
              </div>

              <div className="text-center mb-6">
                <p className="text-sm text-[#4A5568]">
                  We sent a 6-digit verification code to
                </p>
                <div className="font-semibold text-[#1A4D2E] text-base mt-0.5 break-all">
                  {formData.email}
                </div>
                <button
                  type="button"
                  onClick={() => setSignupStep('form')}
                  className="mt-1 text-xs text-[#718096] hover:text-[#1A4D2E] underline transition-colors"
                >
                  Edit details or email
                </button>
              </div>

              <form onSubmit={handleVerifyOtpAndRegister} className="space-y-5">
                <div>
                  <Label className="block text-center text-xs font-semibold text-[#718096] uppercase tracking-wider mb-3">
                    Enter 6-Digit Code
                  </Label>
                  <div className="flex justify-center gap-2 sm:gap-3" onPaste={handleOtpPaste}>
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => (otpInputRefs.current[index] = el)}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength="1"
                        value={digit}
                        onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        className={`w-11 h-13 sm:w-12 sm:h-14 text-center text-2xl font-bold rounded-xl border transition-all outline-none ${
                          digit 
                            ? 'border-[#1A4D2E] bg-[#F0FDF4] text-[#1A4D2E] shadow-sm' 
                            : 'border-[#CBD5E1] bg-[#FAFAFA] text-[#1A1A1A] focus:border-[#1A4D2E] focus:bg-white focus:ring-2 focus:ring-[#1A4D2E]/20'
                        }`}
                        data-testid={`otp-input-${index}`}
                      />
                    ))}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading || otpDigits.join('').length < 6}
                  className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full py-6 text-base font-semibold transition-all"
                  data-testid="verify-otp-btn"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      Verifying & Creating Account...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5" />
                      Verify & Create Account
                    </span>
                  )}
                </Button>

                {/* Resend OTP Section */}
                <div className="pt-2 text-center">
                  {resendCooldown > 0 ? (
                    <p className="text-xs text-[#718096]">
                      Didn't get the code? Resend in{' '}
                      <span className="font-semibold text-[#1A4D2E]">{resendCooldown}s</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={resending}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A4D2E] hover:underline"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                      {resending ? 'Resending code...' : 'Resend Verification Code'}
                    </button>
                  )}
                  <p className="text-[11px] text-[#A0AEC0] mt-2">
                    Tip: If not in your primary inbox, check your Spam/Promotions folder and select <strong>"Not spam"</strong> so future codes arrive directly in your Inbox.
                  </p>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setSignupStep('form')}
                    className="text-xs text-[#718096] hover:text-[#1A1A1A] transition-colors"
                  >
                    ← Back to account details
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Toggle between Login and Signup */}
          <div className="mt-6 text-center">
            <p className="text-[#4A4A4A] text-sm">
              {isLogin ? "Don't have an account?" : 'Already have an account?'}
              <button
                type="button"
                onClick={toggleAuthMode}
                className="ml-2 text-[#1A4D2E] font-semibold hover:underline"
                data-testid="toggle-auth"
              >
                {isLogin ? 'Sign Up' : 'Sign In'}
              </button>
            </p>
          </div>

          {/* Demo accounts hint */}
          {isLogin && (
            <div className="mt-6 p-4 bg-[#E8F5E9] rounded-xl border border-[#C8E6C9]">
              <p className="text-xs font-bold text-[#1A4D2E] mb-1.5 uppercase tracking-wide">Demo Accounts:</p>
              <p className="text-xs text-[#374151] font-mono">Admin: admin@agriconnect.com / admin123</p>
              <p className="text-xs text-[#374151] font-mono">Farmer: farmer@agriconnect.com / farmer123</p>
              <p className="text-xs text-[#6B7280] mt-1.5">Or click Sign Up to register and verify via email OTP</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Side - Image */}
      <div className="hidden lg:block lg:w-1/2 relative">
        <img
          src="https://images.pexels.com/photos/5458363/pexels-photo-5458363.jpeg"
          alt="Farmers in field"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#1A4D2E]/85 via-[#1A4D2E]/70 to-[#0F2918]/90"></div>
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-medium mb-4 text-[#D8F3DC]">
            🌱 Secure Direct Trading
          </div>
          <h2 
            className="text-4xl font-bold mb-4 leading-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Empowering Farmers Across India
          </h2>
          <p className="text-white/85 text-base leading-relaxed max-w-lg">
            Join thousands of farmers and certified buyers trading vegetables with transparent pricing, guaranteed escrow payments, and verified email identity.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
