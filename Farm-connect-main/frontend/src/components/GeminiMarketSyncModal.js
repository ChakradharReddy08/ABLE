import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { toast } from 'sonner';
import axios from 'axios';
import {
  Sparkles,
  RefreshCw,
  Key,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Clock,
  TrendingUp,
  X,
  Building2,
  Calendar,
  Zap
} from 'lucide-react';
import { API_URL } from '../config';

const GeminiMarketSyncModal = ({ isOpen, onClose, onPricesUpdated }) => {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [aiStatus, setAiStatus] = useState({
    has_key: false,
    last_sync: null,
    vegetables_synced: 0,
    provider: 'Google Gemini Live APMC Intelligence',
    auto_daily_update: true
  });
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  useEffect(() => {
    if (isOpen) {
      fetchAiStatus();
    }
  }, [isOpen]);

  const fetchAiStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await axios.get(`${API_URL}/prices/ai-status`);
      if (res.data) {
        setAiStatus(res.data);
      }
    } catch (err) {
      console.warn('Could not fetch Gemini AI status:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleSaveKey = async () => {
    if (!apiKey || apiKey.trim().length < 10) {
      toast.error('Please enter a valid Google Gemini API Key');
      return;
    }

    setSavingKey(true);
    try {
      const res = await axios.post(`${API_URL}/prices/save-gemini-key`, {
        api_key: apiKey.trim()
      });
      toast.success(res.data?.message || 'Gemini API Key securely saved!');
      setApiKey('');
      await fetchAiStatus();
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to save Gemini API Key';
      toast.error(msg);
    } finally {
      setSavingKey(false);
    }
  };

  const handleSyncPrices = async () => {
    if (!aiStatus.has_key && (!apiKey || apiKey.trim().length < 10)) {
      toast.error('Please provide or save your Google Gemini API Key first.');
      return;
    }

    setSyncing(true);
    setSyncResult(null);

    const payload = {};
    if (apiKey && apiKey.trim().length >= 10) {
      payload.api_key = apiKey.trim();
      payload.save_key = true;
    }

    try {
      const res = await axios.post(`${API_URL}/prices/ai-sync`, payload);
      toast.success(`Successfully synchronized ${res.data?.count || 14} vegetable market prices!`);
      setSyncResult(res.data);
      setApiKey('');
      await fetchAiStatus();
      if (onPricesUpdated) {
        onPricesUpdated();
      }
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Gemini price sync failed';
      toast.error(`Sync error: ${msg}`);
    } finally {
      setSyncing(false);
    }
  };

  if (!isOpen) return null;

  const formatDate = (isoStr) => {
    if (!isoStr) return 'Never synced yet';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#1A4D2E] via-[#1E5D38] to-[#143D24] text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner">
              <Sparkles className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight" style={{ fontFamily: "'Playfair Display', serif" }}>
                Gemini Live Market Intelligence
              </h2>
              <p className="text-xs text-emerald-100 font-sans">
                Real-Time APMC Daily Wholesale Market Pricing Engine
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Status Overview Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3.5">
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span className="text-xs font-semibold text-emerald-900 uppercase tracking-wider">
                  API Key Status
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                {aiStatus.has_key ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-sm font-semibold text-emerald-800">Connected</span>
                  </>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    <span className="text-sm font-semibold text-amber-800">Key Required</span>
                  </>
                )}
              </div>
            </div>

            <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3.5">
              <div className="flex items-center gap-2 mb-1">
                <Calendar className="w-4 h-4 text-blue-700" />
                <span className="text-xs font-semibold text-blue-900 uppercase tracking-wider">
                  Daily Automation
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                <span className="text-sm font-semibold text-blue-800">24h Auto-Sync Active</span>
              </div>
            </div>

            <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-3.5">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-purple-700" />
                <span className="text-xs font-semibold text-purple-900 uppercase tracking-wider">
                  Last Synced
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-purple-900 line-clamp-1">
                {formatDate(aiStatus.last_sync)}
              </div>
            </div>
          </div>

          {/* Mandi Coverage Badge */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200/80 text-xs text-gray-600">
            <span className="flex items-center gap-1.5 font-medium text-gray-800">
              <Building2 className="w-4 h-4 text-[#1A4D2E]" />
              APMC Mandis Covered:
            </span>
            <div className="flex gap-2 font-mono">
              <span className="bg-white px-2 py-0.5 rounded border border-gray-200">Kolkata (Koley/Posta)</span>
              <span className="bg-white px-2 py-0.5 rounded border border-gray-200">Chennai (Koyambedu)</span>
              <span className="bg-white px-2 py-0.5 rounded border border-gray-200">Delhi (Azadpur)</span>
            </div>
          </div>

          {/* API Key Configuration Section */}
          <div className="space-y-3 bg-[#F9F9F5] p-4 rounded-xl border border-[#E2E2DC]">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <Key className="w-4 h-4 text-[#1A4D2E]" />
                {aiStatus.has_key ? 'Update Google Gemini API Key' : 'Enter Google Gemini API Key'}
              </Label>
              {aiStatus.has_key && (
                <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Key Saved on Server
                </span>
              )}
            </div>

            <div className="relative">
              <Input
                type={showKey ? 'text' : 'password'}
                placeholder={aiStatus.has_key ? '••••••••••••••••••••••••••••••••' : 'AIzaSy... (Paste Gemini Live Key here)'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="pr-20 font-mono text-xs border-gray-300 focus:border-[#1A4D2E] focus:ring-[#1A4D2E] bg-white"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1"
                title={showKey ? 'Hide Key' : 'Show Key'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <p className="text-[11px] text-gray-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Saved securely into local environment configuration.
              </p>
              {apiKey.trim().length >= 10 && (
                <Button
                  size="sm"
                  onClick={handleSaveKey}
                  disabled={savingKey}
                  className="bg-[#1A4D2E] hover:bg-[#143D24] text-white text-xs h-7 px-3 rounded-lg"
                >
                  {savingKey ? 'Saving...' : 'Save Key'}
                </Button>
              )}
            </div>
          </div>

          {/* Sync Action Area */}
          <div className="space-y-3">
            <Button
              onClick={handleSyncPrices}
              disabled={syncing || (!aiStatus.has_key && (!apiKey || apiKey.trim().length < 10))}
              className="w-full bg-[#1A4D2E] hover:bg-[#143D24] text-white font-medium py-3 rounded-xl shadow-md flex items-center justify-center gap-2 text-sm transition-all"
            >
              {syncing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-emerald-200" />
                  <span>Connecting to Gemini Live & Fetching Daily Mandi Rates...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 text-amber-300" />
                  <span>Sync Live Daily Market Prices Now</span>
                </>
              )}
            </Button>

            {!aiStatus.has_key && !apiKey && (
              <p className="text-center text-xs text-amber-700 font-medium flex items-center justify-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Please enter your Google Gemini API Key above to start live syncing.
              </p>
            )}
          </div>

          {/* Recent Sync Result Preview */}
          {syncResult && syncResult.prices && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between font-semibold text-emerald-900">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Synchronized {syncResult.count} Vegetables Successfully!
                </span>
                <span className="font-mono text-[10px] text-emerald-700">
                  {new Date(syncResult.updated_at).toLocaleTimeString()}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-emerald-200/60 font-mono text-[11px]">
                {syncResult.prices.slice(0, 4).map((p, idx) => (
                  <div key={idx} className="bg-white/80 p-1.5 rounded border border-emerald-100">
                    <div className="font-semibold text-gray-800">{p.vegetable_name}</div>
                    <div className="text-gray-500 text-[10px]">
                      Kol: ₹{p.kolkata_price} | Del: ₹{p.delhi_price}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* How Daily Sync Works Note */}
          <div className="border-t border-gray-100 pt-4 text-xs text-gray-500 space-y-1">
            <p className="font-semibold text-gray-700 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-[#1A4D2E]" />
              How Daily Market Updates Work:
            </p>
            <p>
              Once your Gemini key is saved, ABLE automatically queries real-time APMC Mandi commodity data every 24 hours. Daily wholesale benchmark prices for Kolkata, Chennai, and Delhi are kept up to date for farmers, buyers, and order calculations.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
          <Button
            variant="outline"
            onClick={onClose}
            className="rounded-full text-xs px-5 border-gray-300 hover:bg-gray-100"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default GeminiMarketSyncModal;
