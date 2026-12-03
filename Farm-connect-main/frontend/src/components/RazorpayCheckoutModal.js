import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { 
  CreditCard, 
  CheckCircle2, 
  ShieldCheck, 
  MapPin, 
  Truck, 
  Package, 
  Sparkles, 
  ArrowRight,
  AlertCircle,
  Smartphone,
  Landmark,
  QrCode
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { API_URL } from '../config';

const CITIES = [
  ['kolkata', 'Kolkata'],
  ['chennai', 'Chennai'],
  ['delhi', 'Delhi']
];

// Dynamically load Razorpay SDK
const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.warn('Razorpay SDK failed to load from CDN. Using test sandbox mode.');
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

export default function RazorpayCheckoutModal({ open, onOpenChange, item, onSuccess }) {
  const [quantity, setQuantity] = useState(item?.quantity_kg || 10);
  const [destination, setDestination] = useState(item?.destination_city || 'kolkata');
  const [address, setAddress] = useState('');
  const [stations, setStations] = useState([]);
  const [selectedStation, setSelectedStation] = useState(item?.collection_point || '');
  const [loading, setLoading] = useState(false);
  const [successReceipt, setSuccessReceipt] = useState(null);
  const [testModeOrder, setTestModeOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('upi'); // 'upi' | 'netbanking'
  const [rzpActive, setRzpActive] = useState(false);

  useEffect(() => {
    if (item) {
      setQuantity(item.quantity_kg || 10);
      setDestination(item.destination_city || 'kolkata');
      setSelectedStation(item.collection_point || '');
      setSuccessReceipt(null);
      setTestModeOrder(null);
      setPaymentMethod('upi');
      setRzpActive(false);
    }
  }, [item, open]);

  useEffect(() => {
    if (!open) {
      setRzpActive(false);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      loadRazorpayScript();
      axios.get(`${API_URL}/collection-points`).then((r) => setStations(r.data)).catch(() => {});
    }
  }, [open]);

  if (!item) return null;

  const maxQty = item.quantity_kg || 0;
  const ratePerKg = Number(item.min_price_per_kg || item.rate_per_kg || 40);
  const numQty = Math.max(1, Math.min(Number(quantity) || 1, maxQty));
  const produceAmount = Math.round(ratePerKg * numQty);
  const transportCost = Math.round(5 * numQty); // ₹5/kg standard
  const serviceFee = Math.round(2 * numQty);   // ₹2/kg standard
  const totalAmount = produceAmount + transportCost + serviceFee;

  // Complete backend verification
  const verifyPayment = async (orderId, paymentId, signature) => {
    try {
      setLoading(true);
      const res = await axios.post(`${API_URL}/payments/razorpay/verify`, {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature
      });

      if (res.data.success) {
        toast.success('Payment verified! Your order has been placed.');
        setSuccessReceipt({
          ...res.data.payment,
          order: res.data.order,
          razorpay_payment_id: paymentId
        });
        if (onSuccess) onSuccess(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Payment verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleInitiatePayment = async () => {
    if (numQty <= 0 || numQty > maxQty) {
      toast.error(`Please select a valid quantity up to ${maxQty} kg`);
      return;
    }

    try {
      setLoading(true);
      const orderPayload = {
        request_id: item.id,
        quantity_kg: numQty,
        destination_city: destination,
        delivery_address: address,
        collection_point: selectedStation,
        payment_method: paymentMethod
      };

      const orderRes = await axios.post(`${API_URL}/payments/razorpay/create-order`, orderPayload);
      const orderData = orderRes.data;

      const scriptLoaded = await loadRazorpayScript();

      if (scriptLoaded && window.Razorpay && !orderData.is_mock) {
        // Hide our underlying dialog and open Razorpay with full focus
        setRzpActive(true);
        const options = {
          key: orderData.key_id || process.env.REACT_APP_RAZORPAY_KEY_ID,
          amount: orderData.amount,
          currency: orderData.currency || 'INR',
          name: 'ABLE Marketplace',
          description: `${numQty}kg ${item.vegetable_name} (${paymentMethod === 'upi' ? 'Pay via UPI' : 'Pay via Internet Banking'})`,
          image: 'https://cdn-icons-png.flaticon.com/512/2909/2909765.png',
          order_id: orderData.order_id,
          handler: async function (response) {
            setRzpActive(false);
            await verifyPayment(
              response.razorpay_order_id,
              response.razorpay_payment_id,
              response.razorpay_signature
            );
          },
          prefill: {
            ...orderData.prefill,
            contact: (orderData.prefill?.contact && orderData.prefill.contact.length === 10 ? orderData.prefill.contact : '9876543210'),
            method: paymentMethod
          },
          config: {
            display: {
              blocks: {
                selected_block: {
                  name: paymentMethod === 'upi' ? 'Pay with UPI' : 'Pay with Internet Banking',
                  instruments: [
                    {
                      method: paymentMethod
                    }
                  ]
                }
              },
              sequence: ['block.selected_block'],
              preferences: {
                show_default_blocks: false
              }
            }
          },
          theme: {
            color: '#1A4D2E'
          },
          modal: {
            ondismiss: function () {
              setRzpActive(false);
              setLoading(false);
              toast.info('Razorpay payment cancelled');
            }
          }
        };

        try {
          const rzp = new window.Razorpay(options);
          rzp.on('payment.failed', function (resp) {
            setRzpActive(false);
            toast.error(resp.error?.description || 'Payment failed');
            setLoading(false);
          });
          rzp.open();
        } catch (e) {
          setRzpActive(false);
          console.warn('Razorpay pop-up failed, falling back to sandbox simulator:', e);
          setTestModeOrder(orderData);
        }
      } else {
        // Test sandbox simulator
        setTestModeOrder(orderData);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to initiate Razorpay order');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateTestPayment = async () => {
    if (!testModeOrder) return;
    const mockPaymentId = `pay_test_${testModeOrder.order_id.replace('order_', '')}`;
    await verifyPayment(
      testModeOrder.order_id,
      mockPaymentId,
      'mock_razorpay_test_signature'
    );
  };

  return (
    <Dialog modal={false} open={open && !rzpActive} onOpenChange={onOpenChange}>
      <DialogContent 
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="max-w-xl p-0 overflow-hidden bg-white rounded-2xl border border-[#E2E2DC]" 
        data-testid="razorpay-checkout-modal"
      >
        {/* Header */}
        <div className="bg-[#1A4D2E] text-white p-6 relative">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">₹</span>
              <div>
                <DialogTitle className="text-xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
                  {successReceipt ? 'Payment Confirmed' : 'Complete Purchase'}
                </DialogTitle>
                <p className="text-xs text-white/80">Secured with Razorpay Payment Gateway</p>
              </div>
            </div>
            <Badge className="bg-emerald-500/30 text-emerald-100 border border-emerald-400/30 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Admin Verified
            </Badge>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-6">
          {successReceipt ? (
            /* Success Receipt View */
            <div className="text-center py-4 space-y-5" data-testid="payment-success-receipt">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Payment of ₹{successReceipt.total_amount?.toFixed(2)} Successful!
                </h3>
                <p className="text-sm text-[#71717A] mt-1">
                  Your order for <span className="font-semibold text-[#1A4D2E]">{successReceipt.quantity_kg}kg {successReceipt.vegetable_name}</span> has been confirmed.
                </p>
              </div>

              <div className="bg-[#F9F9F5] border border-[#E2E2DC] rounded-xl p-4 text-left space-y-2 text-sm">
                <div className="flex justify-between py-1 border-b border-[#E2E2DC]">
                  <span className="text-[#71717A]">Razorpay Payment ID:</span>
                  <span className="font-mono font-medium text-[#1A4D2E]">{successReceipt.razorpay_payment_id || 'pay_test'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E2DC]">
                  <span className="text-[#71717A]">Order Code:</span>
                  <span className="font-mono font-medium">{successReceipt.request_code || 'REQ'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E2DC]">
                  <span className="text-[#71717A]">Farmer:</span>
                  <span className="font-medium">{successReceipt.farmer_name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E2DC]">
                  <span className="text-[#71717A]">Destination:</span>
                  <span className="font-medium capitalize">{successReceipt.destination_city || 'Kolkata'}</span>
                </div>
                <div className="flex justify-between py-1 text-base font-bold text-[#1A4D2E]">
                  <span>Total Amount Paid:</span>
                  <span>₹{successReceipt.total_amount?.toFixed(2)}</span>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded-lg text-emerald-800 text-xs flex items-center justify-center gap-2">
                <Sparkles className="w-4 h-4" /> The farmer has been notified and goods will be dispatched shortly!
              </div>

              <div className="flex justify-center gap-3 pt-2">
                <Button 
                  onClick={() => onOpenChange(false)} 
                  className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-6"
                  data-testid="close-receipt-btn"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : testModeOrder ? (
            /* Sandbox / Test Mode Checkout Modal */
            <div className="space-y-4 py-2" data-testid="razorpay-sandbox-prompt">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Razorpay Test Sandbox Ready</p>
                  <p className="text-xs text-amber-700 mt-1">
                    Order created on Razorpay Test Gateway. (Order ID: <code className="font-mono">{testModeOrder.order_id}</code>).
                    Click below to confirm your simulated payment.
                  </p>
                </div>
              </div>

              <div className="bg-[#F9F9F5] rounded-xl p-4 border border-[#E2E2DC] space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Produce:</span>
                  <span className="font-semibold">{testModeOrder.item.vegetable_name} ({testModeOrder.item.quantity_kg}kg)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Farmer:</span>
                  <span>{testModeOrder.item.farmer_name}</span>
                </div>
                <div className="flex justify-between font-bold text-base text-[#1A4D2E] border-t border-[#E2E2DC] pt-2 mt-2">
                  <span>Total Payable:</span>
                  <span>₹{testModeOrder.amount_inr?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#71717A] pt-1">
                  <span>Payment Option:</span>
                  <span className="font-semibold text-[#1A4D2E]">
                    {paymentMethod === 'upi' ? '1. Pay with UPI' : '2. Internet Banking'}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" onClick={() => setTestModeOrder(null)}>
                  Back
                </Button>
                <Button 
                  disabled={loading}
                  onClick={handleSimulateTestPayment} 
                  className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-6"
                  data-testid="confirm-sandbox-payment-btn"
                >
                  {loading ? 'Verifying...' : `Pay ₹${testModeOrder.amount_inr?.toFixed(2)} (Simulated Razorpay)`}
                </Button>
              </div>
            </div>
          ) : (
            /* Order Selection & Summary */
            <div className="space-y-5">
              {/* Product Info Card */}
              <div className="flex items-start gap-4 p-4 bg-[#F9F9F5] rounded-xl border border-[#E2E2DC]">
                <div className="w-12 h-12 bg-[#1A4D2E]/10 rounded-xl flex items-center justify-center text-2xl">
                  🥦
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-[#1A1A1A] text-lg">{item.vegetable_name}</h4>
                    <span className="text-sm font-mono font-semibold text-[#1A4D2E]">₹{ratePerKg}/kg</span>
                  </div>
                  <p className="text-xs text-[#71717A]">
                    Farmer: <span className="text-[#1A1A1A] font-medium">{item.farmer_name || 'Farmer'}</span> · {item.farmer_location || 'Local Farm'}
                  </p>
                  <p className="text-xs text-emerald-700 font-medium mt-1 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified by Admin for Instant Purchase
                  </p>
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Quantity to Purchase (kg)</Label>
                  <span className="text-xs text-[#71717A]">Max available: {maxQty} kg</span>
                </div>
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    min="1"
                    max={maxQty}
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="font-mono text-base h-11"
                    data-testid="buy-quantity-input"
                  />
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setQuantity(maxQty)}
                    className="h-11 px-4 text-xs font-semibold text-[#1A4D2E] border-[#1A4D2E]/30 hover:bg-[#E8F5E9]"
                    data-testid="buy-max-quantity-btn"
                  >
                    Buy All ({maxQty}kg)
                  </Button>
                </div>
              </div>

              {/* Delivery Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Destination Market</Label>
                  <Select value={destination} onValueChange={setDestination}>
                    <SelectTrigger className="h-11" data-testid="buy-destination-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CITIES.map(([val, lbl]) => (
                        <SelectItem key={val} value={val}>{lbl}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Delivery Station / Hub</Label>
                  <Select value={selectedStation} onValueChange={setSelectedStation}>
                    <SelectTrigger className="h-11" data-testid="buy-station-select">
                      <SelectValue placeholder="Select station hub" />
                    </SelectTrigger>
                    <SelectContent>
                      {stations
                        .filter(s => !destination || s.city.toLowerCase() === destination.toLowerCase())
                        .map((st) => (
                          <SelectItem key={st.id} value={st.name}>
                            {st.name} ({st.city})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Delivery Address / Shop Details</Label>
                <Input
                  placeholder="e.g. Shop 24, Burrabazar Wholesale Market"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-11"
                  data-testid="buy-address-input"
                />
              </div>

              {/* Price Breakdown */}
              <div className="bg-[#F9F9F5] rounded-xl p-4 border border-[#E2E2DC] space-y-2 text-sm" data-testid="buy-price-breakdown">
                <div className="flex justify-between text-[#4A4A4A]">
                  <span>Produce Price ({numQty} kg × ₹{ratePerKg}/kg):</span>
                  <span className="font-mono">₹{produceAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#4A4A4A]">
                  <span>Railway Freight & Logistics (₹5/kg):</span>
                  <span className="font-mono">₹{transportCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#4A4A4A]">
                  <span>ABLE Platform Fee (₹2/kg):</span>
                  <span className="font-mono">₹{serviceFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-base text-[#1A4D2E] border-t border-[#E2E2DC] pt-2 mt-2">
                  <span>Total Amount Payable:</span>
                  <span className="font-mono text-lg" data-testid="buy-total-amount">₹{totalAmount.toFixed(2)}</span>
                </div>
              </div>

              {/* Choose Payment Method: 1. UPI or 2. Internet Banking */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-[#1A1A1A]">Payment Options</Label>
                  <span className="text-xs text-[#71717A]">Select one to proceed</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Option 1: Pay with UPI */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`w-full text-left rounded-xl p-4 border-2 transition-all flex flex-col justify-between relative focus:outline-none ${
                      paymentMethod === 'upi'
                        ? 'border-[#1A4D2E] bg-emerald-50/70 shadow-sm ring-1 ring-[#1A4D2E]'
                        : 'border-[#E2E2DC] hover:border-[#1A4D2E]/40 bg-white'
                    }`}
                    data-testid="pay-method-upi"
                  >
                    <div className="flex items-start justify-between w-full mb-2">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold transition-colors ${
                          paymentMethod === 'upi' ? 'bg-[#1A4D2E] text-white shadow-sm' : 'bg-gray-100 text-[#1A4D2E]'
                        }`}>
                          <Smartphone className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-[#1A1A1A]">1. Pay with UPI</p>
                          <p className="text-xs text-[#71717A]">GPay, PhonePe, Paytm, QR</p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                        paymentMethod === 'upi' ? 'border-[#1A4D2E] bg-[#1A4D2E]' : 'border-gray-300'
                      }`}>
                        {paymentMethod === 'upi' && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[11px] font-medium bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        ⚡ Instant & Zero Fee
                      </span>
                    </div>
                  </button>

                  {/* Option 2: Pay with Internet Banking */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('netbanking')}
                    className={`w-full text-left rounded-xl p-4 border-2 transition-all flex flex-col justify-between relative focus:outline-none ${
                      paymentMethod === 'netbanking'
                        ? 'border-[#1A4D2E] bg-emerald-50/70 shadow-sm ring-1 ring-[#1A4D2E]'
                        : 'border-[#E2E2DC] hover:border-[#1A4D2E]/40 bg-white'
                    }`}
                    data-testid="pay-method-netbanking"
                  >
                    <div className="flex items-start justify-between w-full mb-2">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold transition-colors ${
                          paymentMethod === 'netbanking' ? 'bg-[#1A4D2E] text-white shadow-sm' : 'bg-gray-100 text-[#1A4D2E]'
                        }`}>
                          <Landmark className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-[#1A1A1A]">2. Internet Banking</p>
                          <p className="text-xs text-[#71717A]">SBI, HDFC, ICICI & 50+ Banks</p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                        paymentMethod === 'netbanking' ? 'border-[#1A4D2E] bg-[#1A4D2E]' : 'border-gray-300'
                      }`}>
                        {paymentMethod === 'netbanking' && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[11px] font-medium bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                        🏦 All Indian Banks
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Razorpay Gateway Badge */}
              <div className="flex items-center justify-between p-3 rounded-xl border border-blue-100 bg-blue-50/50 text-xs text-blue-900">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-600" />
                  <span>Secured by <strong>Razorpay Payment Gateway</strong></span>
                </div>
                <span className="font-bold tracking-wider text-blue-800">RAZORPAY</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {!successReceipt && !testModeOrder && (
          <DialogFooter className="p-4 bg-[#F9F9F5] border-t border-[#E2E2DC] flex items-center justify-between">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={loading || numQty <= 0}
              onClick={handleInitiatePayment}
              className="bg-[#1A4D2E] hover:bg-[#143D24] text-white rounded-full px-6 font-semibold shadow-md flex items-center gap-2"
              data-testid="pay-with-razorpay-btn"
            >
              {paymentMethod === 'upi' ? <Smartphone className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}
              {loading
                ? 'Processing...'
                : `Pay ₹${totalAmount.toFixed(2)} via ${paymentMethod === 'upi' ? 'UPI' : 'Internet Banking'}`}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
