import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_PRODUCT_SILHOUETTE, getProductImage, PaymentMethod, Product } from '../../types';
import {
  AlertCircle,
  Barcode,
  Bot,
  Building2,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  LayoutGrid,
  ListFilter,
  Lock,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Split,
  Trash2,
  Wallet,
  X,
  Zap,
  ChevronDown,
  ChevronUp,
  Banknote,
  Mic,
  Share2,
} from 'lucide-react';

import { BarcodeScannerModal } from '../common/BarcodeScannerModal';
import { CardBody, CardContainer, CardItem } from '../common/ThreeDCard';
import { CashRegisterModal } from './CashRegisterModal';
import { useCashRegister } from '../../context/CashRegisterContext';
import { DenominationCounts, DenominationValue } from '../../types/cashRegister';
import { ProductImageModal } from '../common/ProductImageModal';
import { AICopilotPanel } from '../ai/AICopilotPanel';
import { deviceBridge } from '../../services/deviceBridge';
import { audio } from '../../services/audioService';
import { cashfreeService } from '../../services/cashfreeService';
import { api } from '../../services/api';
import { MarketBasketService, MarketBasketRecommendation } from '../../services/marketBasketService';
import { VoiceBillingModal } from './VoiceBillingModal';
import { DailySummaryModal } from '../common/DailySummaryModal';

export const POSBilling: React.FC = () => {
  const {
    products,
    cart,
    addToCart,
    updateCartQuantity,
    updateCartDiscount,
    removeFromCart,
    clearCart,
    cartTotals,
    completeCheckout,
    batches,
    transactions,
    parkedOrders,
    parkCurrentCart,
    recallParkedOrder,
    deleteParkedOrder,
  } = useApp();
  const { ownerProfile } = useAuth();
  const { currentDrawerBalance, calculateOptimalChange, recordCashSale } = useCashRegister();

  const toast = useToast();
  const [isCashRegisterModalOpen, setIsCashRegisterModalOpen] = useState(false);
  const [receivedDenominations, setReceivedDenominations] = useState<Partial<DenominationCounts>>({});
  const [selectedProductForImage, setSelectedProductForImage] = useState<Product | null>(null);

  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [isVoiceBillingModalOpen, setIsVoiceBillingModalOpen] = useState(false);
  const [isDailySummaryModalOpen, setIsDailySummaryModalOpen] = useState(false);

  // Market Basket Cross-Sell Recommendations
  const [basketRecommendations, setBasketRecommendations] = useState<MarketBasketRecommendation[]>([]);
  const [isBasketRecOpen, setIsBasketRecOpen] = useState<boolean>(true);

  useEffect(() => {
    if (cart.length === 0) {
      setBasketRecommendations([]);
      return;
    }

    // Immediately compute high-affinity contextual recommendations based on current cart
    const immediateRecs = MarketBasketService.getRecommendations(cart, products, transactions, 3);
    setBasketRecommendations(immediateRecs);

    // Also attempt backend association rules endpoint asynchronously
    const timer = setTimeout(async () => {
      try {
        const pids = cart.map((i) => i.product.id || (i.product as any).customId).filter(Boolean).join(',');
        const res = await api.get(`/basket/recommend?productIds=${pids}&limit=3`);
        const serverRecs = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.data)
          ? res.data.data
          : [];
        if (serverRecs.length > 0) {
          setBasketRecommendations(serverRecs);
        }
      } catch {
        // Keep the local high-affinity recommendations
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [cart, products, transactions]);

  const handleAddRecommendation = (rec: MarketBasketRecommendation) => {
    const match = products.find((p) => p.id === rec.productId || p.name === rec.name);
    if (match) {
      const nearestBatch = batches
        .filter((b) => b.productId === match.id && b.quantity > 0 && b.status !== 'expired')
        .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())[0];
      addToCart(match, 1, nearestBatch);
      audio.playBeep();
      toast.success(`Added ${match.name} to cart`);
    }
  };

  const handleCopilotAddToCart = (skuOrName: string, quantity: number) => {
    const q = skuOrName.toLowerCase();
    const match = products.find(
      (p) => p.sku?.toLowerCase() === q || p.barcode === q || p.name.toLowerCase().includes(q)
    );
    if (match) {
      addToCart(match, quantity);
      audio.playBeep();
      toast.success(`Added ${quantity}x ${match.name} to cart.`);
    } else {
      toast.warning(`Copilot: Product '${skuOrName}' not found in current catalogue.`);
    }
  };

  const handleDiscountChange = (productId: string, requestedDiscount: number) => {
    updateCartDiscount(productId, requestedDiscount);
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [mobileScanToast, setMobileScanToast] = useState<{ message: string; isError?: boolean } | null>(null);


  // Customer state
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('+91 98765 43210');
  const [isB2B, setIsB2B] = useState<boolean>(false);
  const [buyerGSTIN, setBuyerGSTIN] = useState<string>('');
  const [buyerLegalName, setBuyerLegalName] = useState<string>('');
  const [sendWhatsAppReceipt, setSendWhatsAppReceipt] = useState<boolean>(true);

  // Checkout modal / payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Cashfree Sandbox Gateway state
  const [isCashfreeLoading, setIsCashfreeLoading] = useState(false);
  const [cashfreeOrderId, setCashfreeOrderId] = useState<string>('');
  const [cashfreeSessionId, setCashfreeSessionId] = useState<string>('');
  const [cashfreeOrderAmount, setCashfreeOrderAmount] = useState<number>(0);
  const [isCashfreeModalOpen, setIsCashfreeModalOpen] = useState(false);
  const [cashfreeGroup, setCashfreeGroup] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [cashfreeUpiId, setCashfreeUpiId] = useState('success@cashfree');
  const [cashfreeCardNumber, setCashfreeCardNumber] = useState('4111 1111 1111 1111');
  const [cashfreeCardExpiry, setCashfreeCardExpiry] = useState('12/28');
  const [cashfreeCardCvv, setCashfreeCardCvv] = useState('123');
  const [cashfreeBank, setCashfreeBank] = useState('HDFC Bank');
  const [isCashfreeProcessing, setIsCashfreeProcessing] = useState(false);
  const [cashfreeStatusMessage, setCashfreeStatusMessage] = useState<string | null>(null);

  // Split Payment tenders
  const [splitCash, setSplitCash] = useState<string>('');
  const [splitUpi, setSplitUpi] = useState<string>('');
  const [splitCard, setSplitCard] = useState<string>('');

  // Card Terminal fields
  const [cardLast4, setCardLast4] = useState<string>('4022');
  const [cardNetwork, setCardNetwork] = useState<string>('RuPay / Visa');

  // Dynamic NPCI UPI QR
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');
  const [isUpiSimulated, setIsUpiSimulated] = useState<boolean>(false);

  // Commercial Layout & Cashier Ergonomics
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [isNumpadOpen, setIsNumpadOpen] = useState<boolean>(false);
  const [numpadBuffer, setNumpadBuffer] = useState<string>('');
  const [isHeldOrdersModalOpen, setIsHeldOrdersModalOpen] = useState<boolean>(false);
  const isManagerOrOwner = true;

  // Global Cashier Keyboard Hotkeys Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCopilotOpen((prev) => !prev);
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        setIsHelpModalOpen((prev) => !prev);
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (cart.length > 0) {
          clearCart();
          toast.info('New bill started. Cart cleared.');
          audio.playBeep();
        } else {
          toast.info('Cart is ready for a new bill.');
        }
      } else if (e.key === 'F3') {
        e.preventDefault();
        const searchInput = document.getElementById('pos-search-input');
        if (searchInput) searchInput.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0) {
          parkCurrentCart(`Parked at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
          toast.success('Current bill parked successfully.');
        } else {
          toast.warning('Cart is empty, nothing to park.');
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        setIsHeldOrdersModalOpen((prev) => !prev);
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (cart.length > 0) {
          setPaymentMethod('cash');
          setIsCheckingOut(true);
        } else {
          toast.warning('Cart is empty.');
        }
      } else if (e.key === 'F10') {
        e.preventDefault();
        if (cart.length > 0) {
          setPaymentMethod('cashfree');
          setIsCheckingOut(true);
        } else {
          toast.warning('Cart is empty.');
        }
      } else if (e.code === 'Space' && !isInput && cart.length > 0 && !isCheckingOut) {
        e.preventDefault();
        setIsCheckingOut(true);
      } else if (e.key === 'Escape') {
        if (isCheckingOut) {
          setIsCheckingOut(false);
        } else if (isHeldOrdersModalOpen) {
          setIsHeldOrdersModalOpen(false);
        } else if (isScannerOpen) {
          setIsScannerOpen(false);
        } else if (isHelpModalOpen) {
          setIsHelpModalOpen(false);
        } else if (cart.length > 0) {
          clearCart();
          toast.info('Cart cleared.');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, isCheckingOut, isHeldOrdersModalOpen, isScannerOpen, isHelpModalOpen, parkCurrentCart, clearCart, toast]);

  // Generate Dynamic NPCI UPI QR code whenever checkout opens or amount changes
  useEffect(() => {
    if (!isCheckingOut) {
      setIsUpiSimulated(false);
      return;
    }

    const upiTargetAmount =
      paymentMethod === 'split'
        ? (parseFloat(splitUpi) || 0) > 0
          ? parseFloat(splitUpi)
          : cartTotals.grandTotal
        : cartTotals.grandTotal;

    const payeeVpa = 'ledger@icici';
    const payeeName = ownerProfile?.shopName || 'LEDGER Store';
    const txnNote = `POS-${Date.now().toString().slice(-6)}`;
    const upiUri = `upi://pay?pa=${encodeURIComponent(payeeVpa)}&pn=${encodeURIComponent(payeeName)}&am=${upiTargetAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(txnNote)}`;

    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setUpiQrDataUrl(url))
      .catch((err) => console.error('Failed to generate UPI QR:', err));
  }, [isCheckingOut, cartTotals.grandTotal, paymentMethod, splitUpi, ownerProfile?.shopName]);

  // Sync cart to mobile companion in real time
  useEffect(() => {
    deviceBridge.syncCart({
      itemCount: cartTotals.itemCount,
      subtotal: cartTotals.subtotal,
      grandTotal: cartTotals.grandTotal,
      items: cart.map((i) => ({
        productName: i.product.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalAmount: i.totalAmount,
      })),
    });
  }, [cart, cartTotals]);

  // Listen for wireless scans from mobile phone
  useEffect(() => {
    const unsub = deviceBridge.onBarcodeScanned((scannedBarcode, deviceName) => {
      const match = products.find(
        (p) => p.barcode === scannedBarcode || p.sku.toUpperCase() === scannedBarcode.toUpperCase()
      );

      if (match) {
        const prodBatches = batches
          .filter((b) => b.productId === match.id && b.quantity > 0)
          .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
        const nearestBatch = prodBatches[0];

        addToCart(match, 1, nearestBatch);
        audio.playBeep();
        setMobileScanToast({
          message: `${deviceName} scanned: ${match.name} (₹${match.sellingPrice})`,
          isError: false,
        });
        setTimeout(() => setMobileScanToast(null), 3500);
      } else {
        audio.playAlert();
        setMobileScanToast({
          message: `Unrecognized barcode scanned from ${deviceName}: ${scannedBarcode}`,
          isError: true,
        });
        setTimeout(() => setMobileScanToast(null), 3500);
      }
    });

    return () => unsub();
  }, [products, batches, addToCart]);

  // Categories list
  const categories = ['ALL', ...Array.from(new Set(products.map((p) => p.category)))];

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory;
    const matchesQuery =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.barcode.includes(searchTerm);
    return matchesCat && matchesQuery;
  });

  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeToReturn = Math.max(0, tenderedNum - cartTotals.grandTotal);

  const changeResult = React.useMemo(() => {
    if (paymentMethod !== 'cash' || changeToReturn <= 0) return null;
    return calculateOptimalChange(changeToReturn);
  }, [paymentMethod, changeToReturn, calculateOptimalChange]);

  const splitCashNum = parseFloat(splitCash) || 0;
  const splitUpiNum = parseFloat(splitUpi) || 0;
  const splitCardNum = parseFloat(splitCard) || 0;
  const totalSplitTendered = splitCashNum + splitUpiNum + splitCardNum;
  const splitRemaining = Number((cartTotals.grandTotal - totalSplitTendered).toFixed(2));

  // Open official Cashfree v3 SDK modal for an active payment session
  const openCashfreeSdkCheckout = async (sessionId: string, orderId: string) => {
    const sdk = await cashfreeService.getSdkInstance();
    const result = await sdk.checkout({
      paymentSessionId: sessionId,
      redirectTarget: '_modal',
    });

    if (result?.error) {
      setCashfreeStatusMessage(`Cashfree Checkout Error: ${result.error.message || 'Payment window closed with an error'}`);
      setIsCashfreeModalOpen(true);
      audio.playAlert();
      return;
    }

    if (result?.redirect) {
      return;
    }

    // Modal closed / payment attempted — verify directly against Cashfree PG API via backend
    setIsCashfreeModalOpen(true);
    await completeCashfreePayment(orderId);
  };

  // Trigger real Cashfree Sandbox Payment
  const initiateCashfreePayment = async (group: 'upi' | 'card' | 'netbanking' = 'upi') => {
    setIsCashfreeLoading(true);
    setCashfreeStatusMessage(null);
    setCashfreeGroup(group);

    const targetAmount = paymentMethod === 'split' && splitRemaining > 0 ? splitRemaining : cartTotals.grandTotal;
    setCashfreeOrderAmount(targetAmount);

    try {
      const order = await cashfreeService.createOrder(targetAmount, {
        name: customerName,
        phone: customerPhone,
      });

      if (order && order.success && order.paymentSessionId) {
        setCashfreeOrderId(order.orderId);
        setCashfreeSessionId(order.paymentSessionId);
        await openCashfreeSdkCheckout(order.paymentSessionId, order.orderId);
      } else {
        audio.playAlert();
        toast.error('Could not initialize Cashfree order. Please verify backend credentials.');
      }
    } catch (err: any) {
      console.error('Cashfree order creation error:', err);
      audio.playAlert();
      toast.error('Error initiating Cashfree payment: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsCashfreeLoading(false);
    }
  };

  // Complete verified Cashfree payment strictly via backend PG verification
  const completeCashfreePayment = async (orderIdOverride?: string) => {
    const activeOrderId = orderIdOverride || cashfreeOrderId;
    if (!activeOrderId) {
      setCashfreeStatusMessage('No active Cashfree order ID found. Please start a new payment.');
      return;
    }

    setIsCashfreeProcessing(true);
    setCashfreeStatusMessage('Verifying payment directly with Cashfree Sandbox...');

    try {
      const verifyRes = await cashfreeService.verifyPayment(activeOrderId);

      if (verifyRes.status === 'FAILED') {
        setCashfreeStatusMessage(`Payment Declined: ${verifyRes.message || 'Transaction rejected by issuing bank'}`);
        audio.playAlert();
        return;
      }

      if (verifyRes.status === 'PENDING') {
        setCashfreeStatusMessage(verifyRes.message || 'Awaiting payment confirmation from Cashfree. Complete checkout or click Verify again.');
        return;
      }

      if (verifyRes.status === 'CANCELLED') {
        setCashfreeStatusMessage('Payment was cancelled by customer.');
        return;
      }

      if (verifyRes.verified) {
        setCashfreeStatusMessage('Payment Captured Successfully!');
        audio.playSuccess();

        if (paymentMethod === 'split') {
          setSplitUpi(String(cashfreeOrderAmount || splitRemaining));
          setTimeout(() => {
            setIsCashfreeModalOpen(false);
            setCashfreeStatusMessage(null);
          }, 800);
          return;
        }

        const tx = completeCheckout(
          {
            method: 'cashfree',
            cashfreeOrderId: verifyRes.orderId,
            cfPaymentId: verifyRes.cfPaymentId,
            paymentSessionId: cashfreeSessionId,
            cashfreeStatus: 'PAID',
          },
          { name: customerName, phone: customerPhone }
        );

        if (tx) {
          deviceBridge.sendPrintJob(tx);
          audio.playPrinterSound();
        }

        setTimeout(() => {
          setIsCashfreeModalOpen(false);
          setIsCheckingOut(false);
          setCashfreeStatusMessage(null);
        }, 1000);
      } else {
        setCashfreeStatusMessage('Payment verification failed.');
      }
    } catch (e: any) {
      setCashfreeStatusMessage('Verification error: ' + (e?.message || 'Unable to reach server'));
    } finally {
      setIsCashfreeProcessing(false);
    }
  };

  // Auto-verify Cashfree return_url (?order_id=...) if customer was redirected back
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get('order_id');
    if (returnedOrderId && returnedOrderId.startsWith('cf_')) {
      setCashfreeOrderId(returnedOrderId);
      setIsCashfreeModalOpen(true);
      void completeCashfreePayment(returnedOrderId);
      params.delete('order_id');
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (paymentMethod === 'cashfree') {
      initiateCashfreePayment('upi');
      return;
    }

    if (paymentMethod === 'cash' && tenderedNum > 0 && tenderedNum < cartTotals.grandTotal) {
      audio.playAlert();
      toast.error(`Tendered amount (₹${tenderedNum}) is less than payable amount (₹${cartTotals.grandTotal.toFixed(2)})!`);
      return;
    }

    if (paymentMethod === 'split') {
      if (Math.abs(splitRemaining) > 0.05) {
        audio.playAlert();
        toast.error(
          `Split payment amounts must equal the total bill of ₹${cartTotals.grandTotal.toFixed(2)}. Balance remaining: ₹${splitRemaining.toFixed(2)}`
        );
        return;
      }
      if (totalSplitTendered <= 0) {
        audio.playAlert();
        toast.warning('Please enter at least one split tender amount.');
        return;
      }
    }

    const tx = await completeCheckout(
      {
        method: paymentMethod,
        cashTendered:
          paymentMethod === 'cash'
            ? tenderedNum || cartTotals.grandTotal
            : paymentMethod === 'split' && splitCashNum > 0
            ? splitCashNum
            : undefined,
        changeReturned: paymentMethod === 'cash' ? changeToReturn : undefined,
        upiRef:
          paymentMethod === 'upi' || (paymentMethod === 'split' && splitUpiNum > 0)
            ? `UPI/${Date.now().toString().slice(-6)}@okaxis`
            : undefined,
        cardLast4:
          paymentMethod === 'card' || (paymentMethod === 'split' && splitCardNum > 0)
            ? cardLast4 || '4022'
            : undefined,
        splitCash: paymentMethod === 'split' ? splitCashNum : undefined,
        splitUpi: paymentMethod === 'split' ? splitUpiNum : undefined,
        splitCard: paymentMethod === 'split' ? splitCardNum : undefined,
      },
      { name: customerName, phone: customerPhone }
    );

    if (tx) {
      if (paymentMethod === 'cash') {
        recordCashSale(
          cartTotals.grandTotal,
          tenderedNum || cartTotals.grandTotal,
          receivedDenominations,
          changeResult?.denominations,
          tx.invoiceNumber
        );
        setReceivedDenominations({});
      } else if (paymentMethod === 'split' && splitCashNum > 0) {
        recordCashSale(
          splitCashNum,
          splitCashNum,
          undefined,
          undefined,
          tx.invoiceNumber
        );
      }

      deviceBridge.sendPrintJob(tx);
      audio.playPrinterSound();

      if (sendWhatsAppReceipt && customerPhone) {
        api.post('/communications/receipt', {
          phone: customerPhone,
          receipt: {
            invoiceNumber: tx.invoiceNumber,
            items: tx.items.map((it) => ({
              name: it.product.name,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              totalPrice: it.totalAmount,
            })),
            subtotal: tx.taxableSubtotal,
            gstTotal: tx.cgstTotal + tx.sgstTotal,
            grandTotal: tx.grandTotal,
            paymentMethod: tx.payment.method,
          },
        }).catch(() => {});
      }

      if (isB2B && buyerGSTIN) {
        api.post(`/einvoice/register/${tx.invoiceNumber}`).then((res) => {
          if (res && res.data) {
            toast.success(`E-Invoice registered on IRP! IRN: ${res.data.irn?.slice(0, 14)}...`);
          }
        }).catch(() => {});
      }
    }

    setIsCheckingOut(false);
    setCashTendered('');
    setSplitCash('');
    setSplitUpi('');
    setSplitCard('');
    setIsUpiSimulated(false);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: '20px', minHeight: 'calc(100vh - 160px)', padding: '0 24px 24px' }}>
      {/* LEFT COLUMN: Catalog & Fast Lookup */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Real-time Mobile Scan Toast Notification */}
        {mobileScanToast && (
          <div
            style={{
              marginBottom: '12px',
              padding: '10px 16px',
              borderRadius: '8px',
              backgroundColor: mobileScanToast.isError ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)',
              border: `1px solid ${mobileScanToast.isError ? '#ef4444' : '#22c55e'}`,
              color: mobileScanToast.isError ? '#f87171' : '#4ade80',
              fontWeight: 600,
              fontSize: '0.86rem',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              animation: 'fadeIn 0.2s ease-in-out',
            }}
          >
            <Smartphone size={16} />
            <span>{mobileScanToast.message}</span>
          </div>
        )}

        {/* Search & Commercial Action Bar */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={18} style={{ position: 'absolute', left: '14px', top: '11px', color: 'var(--ink-muted)' }} />
            <input
              id="pos-search-input"
              type="text"
              placeholder="Search product by name, brand, SKU or barcode (or press [F1] to focus)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field"
              style={{
                paddingLeft: '40px',
                background: 'var(--paper-elevated)',
                borderRadius: 'var(--radius-md)',
                border: '1.5px solid var(--ink)',
                boxShadow: 'var(--shadow-neo-xs)',
                fontWeight: 600,
              }}
            />
          </div>

          <button
            onClick={() => setIsNumpadOpen((prev) => !prev)}
            className={`btn ${isNumpadOpen ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}
            title="Toggle Tactile Touch Numpad [F3]"
          >
            <Calculator size={17} />
            <span style={{ fontSize: '0.8rem' }}>Numpad</span>
          </button>

          <button
            onClick={() => setIsScannerOpen(true)}
            className="btn btn-primary"
            style={{ padding: '9px 16px', whiteSpace: 'nowrap' }}
            title="Scan Barcode via Camera or Wireless Mobile Scanner [F2]"
          >
            <Barcode size={18} />
            <span>Scan [F2]</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCopilotOpen((prev) => !prev)}
            className={`btn ${isCopilotOpen ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 12px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}
            title="Toggle AI Cashier Copilot [Ctrl+K]"
            aria-label="Toggle AI Cashier Copilot"
          >
            <Bot size={16} strokeWidth={1.5} color={isCopilotOpen ? 'var(--paper)' : 'var(--ink-secondary)'} />
            <span style={{ fontSize: '0.8125rem' }}>Copilot</span>
          </button>

          {/* Cash Register Drawer Manager */}
          <button
            type="button"
            onClick={() => setIsCashRegisterModalOpen(true)}
            className="btn btn-secondary"
            style={{
              padding: '8px 12px',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 500,
              color: 'var(--ink)',
            }}
            title="Open cash register and denominations"
          >
            <Banknote size={16} strokeWidth={1.5} color="var(--ink-secondary)" />
            <span className="font-mono tabular-nums" style={{ fontSize: '0.8125rem' }}>
              ₹{currentDrawerBalance.toLocaleString('en-IN')}
            </span>
          </button>

          {/* Trilingual Voice Billing Button (SaathPOS Engine) */}
          <button
            type="button"
            onClick={() => setIsVoiceBillingModalOpen(true)}
            className="btn btn-secondary"
            style={{
              padding: '8px 12px',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 500,
              color: 'var(--ink)',
            }}
            title="Trilingual voice billing (Hindi, Gujarati, English)"
          >
            <Mic size={16} strokeWidth={1.5} color="var(--ink-secondary)" />
            <span style={{ fontSize: '0.8125rem' }}>Voice</span>
          </button>

          {/* Daily WhatsApp Summary Button */}
          <button
            type="button"
            onClick={() => setIsDailySummaryModalOpen(true)}
            className="btn btn-secondary"
            style={{
              padding: '8px 12px',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 500,
              color: 'var(--ink)',
            }}
            title="Daily store summary (WhatsApp and Telegram)"
          >
            <Share2 size={16} strokeWidth={1.5} color="var(--ink-secondary)" />
            <span style={{ fontSize: '0.8125rem' }}>Summary</span>
          </button>

          {/* Grid vs List View Toggle */}
          <div
            style={{
              display: 'flex',
              gap: '2px',
              border: '1.5px solid var(--ink)',
              borderRadius: 'var(--radius-md)',
              padding: '2px',
              background: 'var(--paper-elevated)',
              boxShadow: 'var(--shadow-neo-xs)',
            }}
          >
            <button
              onClick={() => setLayoutMode('grid')}
              className={`btn btn-sm ${layoutMode === 'grid' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 10px', border: 'none', boxShadow: 'none', borderRadius: 'var(--radius-sm)' }}
              title="Grid View (Large Product Cards)"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setLayoutMode('list')}
              className={`btn btn-sm ${layoutMode === 'list' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 10px', border: 'none', boxShadow: 'none', borderRadius: 'var(--radius-sm)' }}
              title="Compact Cashier List View"
            >
              <ListFilter size={15} />
            </button>
          </div>
        </div>

        {/* Collapsible Tactile Touch Numpad */}
        {isNumpadOpen && (
          <div
            className="glass-panel"
            style={{
              padding: '14px 18px',
              marginBottom: '14px',
              background: 'var(--paper-elevated)',
              border: '1.5px solid var(--ink)',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-neo-sm)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calculator size={16} color="var(--ink)" />
                <span style={{ fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Touch Register Numpad:
                </span>
                <span
                  className="font-mono"
                  style={{
                    padding: '2px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--paper-container)',
                    border: '1px solid var(--ink-border)',
                    fontSize: '1rem',
                    fontWeight: 900,
                    minWidth: '80px',
                    textAlign: 'right',
                    color: 'var(--ink)',
                  }}
                >
                  {numpadBuffer || '0'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={() => {
                    if (!numpadBuffer) return;
                    const match = products.find(
                      (p) => p.barcode === numpadBuffer || p.sku.toLowerCase() === numpadBuffer.toLowerCase()
                    );
                    if (match) {
                      addToCart(match, 1);
                      audio.playBeep();
                      setNumpadBuffer('');
                    } else {
                      audio.playAlert();
                      toast.error(`Product with barcode/SKU '${numpadBuffer}' not found.`);
                    }
                  }}
                  className="btn btn-emerald btn-sm"
                  style={{ fontSize: '0.725rem', padding: '4px 10px' }}
                >
                  Enter / Add Barcode
                </button>
                <button
                  onClick={() => setNumpadBuffer('')}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.725rem', padding: '4px 8px' }}
                >
                  Clear (C)
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px' }}>
              {['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '00', '.'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => setNumpadBuffer((prev) => (prev === '0' ? digit : prev + digit))}
                  className="numpad-key"
                >
                  {digit}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Category Pills */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '10px', marginBottom: '10px' }}>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`btn btn-sm ${selectedCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
              style={{ whiteSpace: 'nowrap', borderRadius: 'var(--radius-full)' }}
            >
              {cat === 'ALL' ? 'All Items' : cat}
            </button>
          ))}
        </div>

        {/* Product Catalog Display (Grid View or Compact List View) */}
        {filteredProducts.length === 0 ? (
          <div
            className="neo-card"
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--paper)',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'var(--canvas)',
                border: '1.5px solid var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                boxShadow: 'var(--shadow-neo-sm)',
              }}
            >
              <Search size={28} color="var(--ink-secondary)" />
            </div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: '0 0 6px 0' }}>
              No Products Found
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', margin: '0 0 16px 0', maxWidth: '340px' }}>
              We couldn't find any products matching &ldquo;{searchTerm}&rdquo; in {selectedCategory === 'ALL' ? 'any category' : selectedCategory}.
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('ALL');
                }}
              >
                Clear Search & Filters
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setIsScannerOpen(true)}
              >
                Scan Barcode
              </button>
            </div>
          </div>
        ) : layoutMode === 'grid' ? (
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
              gap: '14px',
              alignContent: 'start',
            }}
          >
            {filteredProducts.map((product) => {
              const productBatches = batches
                .filter((b) => b.productId === product.id && b.quantity > 0)
                .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
              const nearestBatch = productBatches[0];
              const isLowStock = product.currentStock <= product.minStockLevel;

              return (
                <CardContainer
                  key={product.id}
                  onClick={() => {
                    if (product.currentStock > 0) {
                      addToCart(product, 1, nearestBatch);
                    }
                  }}
                  sensitivity={24}
                  style={{
                    cursor: product.currentStock > 0 ? 'pointer' : 'not-allowed',
                    opacity: product.currentStock === 0 ? 0.6 : 1,
                    height: '355px',
                    minHeight: '355px',
                    maxHeight: '355px',
                  }}
                >
                  <CardBody
                    className="pos-product-card"
                    style={{
                      border: isLowStock ? '1.5px solid var(--red)' : '1.5px solid var(--ink)',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                  {/* Photo Frame with Product Thumbnail */}
                  <CardItem translateZ={18} className="pos-card-img-wrap" style={{ position: 'relative', overflow: 'hidden', height: '125px', minHeight: '125px', maxHeight: '125px' }}>
                    <img
                      src={getProductImage(product.imageUrl)}
                      alt={product.name}
                      className="pos-card-img"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = DEFAULT_PRODUCT_SILHOUETTE;
                      }}
                    />

                    {/* Top-Left: GST Badge Only */}
                    <div style={{ position: 'absolute', top: '8px', left: '8px', zIndex: 2 }}>
                      <span className="badge badge-cyan" style={{ fontSize: '0.625rem' }}>
                        GST {product.taxRate}%
                      </span>
                    </div>

                    {/* Top-Right: Promo/Discount Badge Only */}
                    {product.activeDiscountPercent && product.activeDiscountPercent > 0 ? (
                      <div style={{ position: 'absolute', top: '8px', right: '8px', zIndex: 2 }}>
                        <span className="badge badge-purple" style={{ fontSize: '0.625rem', fontWeight: 800 }}>
                          {product.activeDiscountPercent}% OFF
                        </span>
                      </div>
                    ) : null}

                    {/* Bottom-Right FAB: Camera Icon for Managers */}
                    {isManagerOrOwner && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProductForImage(product);
                        }}
                        aria-label={`Upload photo for ${product.name}`}
                        style={{
                          position: 'absolute',
                          bottom: isLowStock || product.currentStock === 0 ? '26px' : '8px',
                          right: '8px',
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          background: 'var(--paper, #ffffff)',
                          border: '1.5px solid var(--ink)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: 'var(--shadow-neo-xs)',
                          zIndex: 3,
                        }}
                        title="Manager: Upload or Update Product Image"
                      >
                        <Camera size={13} color="var(--ink)" />
                      </button>
                    )}

                    {/* Bottom Overlay Strip: Stock Status (Full-Width Bottom Bar) */}
                    {product.currentStock === 0 ? (
                      <div
                        style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          background: 'rgba(239, 68, 68, 0.95)',
                          color: '#ffffff',
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          textAlign: 'center',
                          padding: '3px 0',
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                          zIndex: 2,
                        }}
                      >
                        Out of Stock
                      </div>
                    ) : isLowStock ? (
                      <div
                        style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          background: 'rgba(245, 158, 11, 0.95)',
                          color: '#ffffff',
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          textAlign: 'center',
                          padding: '3px 0',
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                          zIndex: 2,
                        }}
                      >
                        Low Stock ({product.currentStock} left)
                      </div>
                    ) : null}
                  </CardItem>

                  <div
                    style={{
                      padding: '12px 14px',
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    {/* Brand & Name */}
                    <div>
                      <div
                        style={{
                          fontSize: '0.7rem',
                          color: 'var(--ink-secondary)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          fontWeight: 700,
                        }}
                      >
                        {product.brand} • {product.category}
                      </div>
                      <h4
                        style={{
                          fontSize: '0.9rem',
                          fontWeight: 800,
                          color: 'var(--ink)',
                          margin: '3px 0 6px',
                          lineHeight: 1.2,
                          height: '2.4rem',
                          minHeight: '2.4rem',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {product.name}
                      </h4>
                      <div className="font-mono" style={{ fontSize: '0.65rem', color: 'var(--ink-muted)' }}>
                        SKU: {product.sku}
                      </div>
                    </div>

                    {/* Stock Gauge */}
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.675rem', fontWeight: 700 }}>
                        <span style={{ color: product.currentStock > 0 ? 'var(--emerald-dark)' : 'var(--red)' }}>
                          {product.currentStock > 0 ? `${product.currentStock} ${product.unit} left` : 'Out of Stock'}
                        </span>
                        {nearestBatch && (
                          <span className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                            FEFO: {nearestBatch.batchNumber}
                          </span>
                        )}
                      </div>
                      <div className="pos-stock-bar">
                        <div
                          className="pos-stock-bar-fill"
                          style={{
                            width: `${Math.min(100, Math.round((product.currentStock / product.targetStockLevel) * 100))}%`,
                            background:
                              product.currentStock <= product.minStockLevel
                                ? 'var(--red)'
                                : product.currentStock <= product.targetStockLevel / 2
                                ? 'var(--amber)'
                                : 'var(--emerald)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Pricing Row with Quick Add */}
                    <CardItem
                      translateZ={14}
                      style={{
                        marginTop: '10px',
                        paddingTop: '8px',
                        borderTop: '1px solid var(--paper-container)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontFamily: 'var(--display)', fontSize: '1.25rem', fontWeight: 900, color: 'var(--ink)' }}>
                          ₹{product.sellingPrice.toFixed(2)}
                        </div>
                        {product.mrp > product.sellingPrice && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', textDecoration: 'line-through' }}>
                            MRP ₹{product.mrp.toFixed(2)}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (product.currentStock > 0) addToCart(product, 1, nearestBatch);
                        }}
                        disabled={product.currentStock === 0}
                        className="btn btn-sm"
                        style={{
                          padding: '5px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--ink)',
                          color: 'var(--paper)',
                          border: '1.5px solid var(--ink)',
                          boxShadow: 'var(--shadow-neo-xs)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      >
                        <Plus size={14} /> Add
                      </button>
                    </CardItem>
                  </div>
                  </CardBody>
                </CardContainer>
              );
            })}
          </div>
        ) : (
          /* Compact Cashier List Mode */
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              overflowY: 'auto',
            }}
          >
            {filteredProducts.map((product) => {
              const productBatches = batches
                .filter((b) => b.productId === product.id && b.quantity > 0)
                .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
              const nearestBatch = productBatches[0];
              const isLowStock = product.currentStock <= product.minStockLevel;

              return (
                <div
                  key={product.id}
                  onClick={() => {
                    if (product.currentStock > 0) {
                      addToCart(product, 1, nearestBatch);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 14px',
                    background: 'var(--paper-elevated)',
                    border: '1.5px solid var(--ink)',
                    borderRadius: 'var(--radius-sm)',
                    boxShadow: 'var(--shadow-neo-xs)',
                    cursor: product.currentStock > 0 ? 'pointer' : 'not-allowed',
                    opacity: product.currentStock === 0 ? 0.6 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{ position: 'relative' }}
                      onClick={(e) => {
                        if (isManagerOrOwner) {
                          e.stopPropagation();
                          setSelectedProductForImage(product);
                        }
                      }}
                      title={isManagerOrOwner ? 'Manager: Click to Upload/Update Product Image' : undefined}
                    >
                      <img
                        src={getProductImage(product.imageUrl)}
                        alt={product.name}
                        style={{
                          width: '38px',
                          height: '38px',
                          objectFit: 'contain',
                          borderRadius: '4px',
                          background: 'var(--paper-container)',
                          border: '1px solid var(--ink)',
                          padding: '2px',
                          cursor: isManagerOrOwner ? 'pointer' : 'default',
                        }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = DEFAULT_PRODUCT_SILHOUETTE;
                        }}
                      />
                      {isManagerOrOwner && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            right: 0,
                            background: 'var(--ink)',
                            color: '#fff',
                            borderRadius: '3px 0 0 0',
                            padding: '2px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Camera size={8} />
                        </div>
                      )}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--ink)' }}>{product.name}</div>
                      <div className="font-mono" style={{ fontSize: '0.675rem', color: 'var(--ink-secondary)' }}>
                        {product.sku} • {product.brand} • GST {product.taxRate}%
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div className="font-mono" style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--ink)' }}>
                        ₹{product.sellingPrice.toFixed(2)}
                      </div>
                      <div style={{ fontSize: '0.675rem', fontWeight: 700, color: isLowStock ? 'var(--red)' : 'var(--emerald-dark)' }}>
                        {product.currentStock} {product.unit} left
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (product.currentStock > 0) addToCart(product, 1, nearestBatch);
                      }}
                      className="btn btn-sm"
                      style={{
                        padding: '4px 10px',
                        background: 'var(--ink)',
                        color: '#ffffff',
                        border: '1.5px solid var(--ink)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.75rem',
                      }}
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Active Cart, GST Breakdown & Checkout Panel */}
      <div
        className="glass-panel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflow: 'hidden',
          background: 'var(--paper-elevated)',
          position: 'sticky',
          top: '120px',
          border: '1.5px solid var(--ink)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-neo-md)',
        }}
      >
        {/* Cart Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--nav-line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShoppingCart size={18} color="var(--ink)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
              Register Cart
            </h3>
            <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
              {cartTotals.itemCount % 1 === 0 ? cartTotals.itemCount : cartTotals.itemCount.toFixed(2)} items
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {parkedOrders.length > 0 && (
              <button
                id="btn-view-held-orders"
                onClick={() => setIsHeldOrdersModalOpen(true)}
                className="btn btn-secondary btn-sm"
                style={{
                  padding: '4px 8px',
                  fontSize: '0.725rem',
                  background: 'var(--amber-light)',
                  borderColor: 'var(--amber-dark)',
                  color: 'var(--amber-dark)',
                  fontWeight: 800,
                }}
                title="View Held / Parked Carts [F5]"
              >
                <Clock size={12} /> Held ({parkedOrders.length})
              </button>
            )}

            {cart.length > 0 && (
              <>
                <button
                  id="btn-park-cart"
                  onClick={() =>
                    parkCurrentCart(
                      `Held at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    )
                  }
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '4px 8px', fontSize: '0.725rem', fontWeight: 700 }}
                  title="Park Cart & Hold Order [F4]"
                >
                  <PauseCircle size={12} /> Park [F4]
                </button>

                <button
                  onClick={clearCart}
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '4px 8px', fontSize: '0.725rem' }}
                >
                  <Trash2 size={13} /> Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Customer Info & Quick Loyalty */}
        <div
          style={{
            padding: '10px 18px',
            background: 'var(--paper)',
            borderBottom: '1px solid var(--nav-line)',
            display: 'flex',
            gap: '8px',
          }}
        >
          <div style={{ flex: 1 }}>
            <input
              type="text"
              placeholder="Customer Name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="input-field"
              style={{ fontSize: '0.75rem', padding: '6px 10px' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <input
              type="text"
              placeholder="Mobile Number"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="input-field font-mono"
              style={{ fontSize: '0.75rem', padding: '6px 10px' }}
            />
          </div>
        </div>

        {/* Customer Loyalty Strip */}
        <div
          style={{
            padding: '5px 18px',
            background: 'var(--paper-container)',
            borderBottom: '1px solid var(--ink-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.7rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--purple-dark)', fontWeight: 800 }}>
            <Sparkles size={12} color="var(--purple)" />
            <span>LEDGER Club Rewards: <strong>340 Pts</strong> (₹34)</span>
          </div>
          <span className="badge badge-purple" style={{ fontSize: '0.625rem' }}>VIP Gold</span>
        </div>

        {/* Cart Items List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '420px' }}>
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', margin: 'auto', padding: '40px 0' }}>
              <ShoppingCart size={44} style={{ color: 'var(--ink)', margin: '0 auto 12px', display: 'block' }} strokeWidth={1.75} />
              <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--ink)' }}>Cart is empty</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', fontWeight: 600, marginTop: '4px' }}>
                Scan barcode or tap items in the catalogue
              </div>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.product.id}
                style={{
                  padding: '12px 14px',
                  background: 'var(--paper-elevated)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: 'var(--shadow-neo-xs)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--ink)', lineHeight: 1.2 }}>
                      {item.product.name}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--nav-muted)' }}>
                      ₹{item.unitPrice.toFixed(2)} / {item.product.unit} • GST {item.taxRate}%
                    </div>
                  </div>
                  <div className="font-mono" style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--ink)' }}>
                    ₹{item.totalAmount.toFixed(2)}
                  </div>
                </div>

                {/* Quantity Controls & Line Discount */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px' }}
                    >
                      <Minus size={12} />
                    </button>
                    <span className="font-mono" style={{ width: '28px', textAlign: 'center', fontWeight: 800, fontSize: '0.9rem' }}>
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px' }}
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--nav-muted)' }}>Disc %:</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={item.discountPercent || ''}
                      placeholder="0"
                      onChange={(e) => handleDiscountChange(item.product.id, parseFloat(e.target.value) || 0)}
                      className="input-field font-mono"
                      style={{ width: '45px', padding: '3px 6px', fontSize: '0.75rem', textAlign: 'center' }}
                    />

                    <button
                      onClick={() => removeFromCart(item.product.id)}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px', color: '#c52a12' }}
                      title="Remove Item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Phase 3: Market Basket Intelligence Strip - Customers Also Buy */}
        {cart.length > 0 && basketRecommendations.length > 0 && (
          <div
            style={{
              padding: '10px 16px',
              backgroundColor: '#fffbeb',
              borderTop: '1.5px solid var(--ink)',
              borderBottom: '1.5px solid var(--ink)',
            }}
          >
            <div
              onClick={() => setIsBasketRecOpen(!isBasketRecOpen)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--ink)' }}>
                  Customers also buy
                </span>
                <span className="font-mono tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  {basketRecommendations.length}
                </span>
              </div>
              <button
                type="button"
                aria-expanded={isBasketRecOpen}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', color: 'var(--ink-secondary)' }}
                aria-label={isBasketRecOpen ? 'Collapse recommendations' : 'Expand recommendations'}
              >
                {isBasketRecOpen ? <ChevronUp size={16} strokeWidth={1.5} /> : <ChevronDown size={16} strokeWidth={1.5} />}
              </button>
            </div>

            {isBasketRecOpen && (
              <div
                style={{
                  display: 'flex',
                  gap: '8px',
                  marginTop: '8px',
                  overflowX: 'auto',
                  paddingBottom: '2px',
                }}
              >
                {basketRecommendations.slice(0, 3).map((rec, idx) => (
                  <div
                    key={rec.productId || idx}
                    style={{
                      flex: '1 0 135px',
                      maxWidth: '185px',
                      padding: '8px',
                      background: 'var(--paper-elevated)',
                      border: '1.5px solid var(--ink)',
                      borderRadius: 'var(--radius-sm)',
                      boxShadow: 'var(--shadow-neo-xs)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <span
                          className="badge badge-amber"
                          style={{ fontSize: '0.575rem', padding: '1px 4px', fontWeight: 900 }}
                          title={`${rec.lift}x purchase lift`}
                        >
                          {rec.lift}x Lift
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.725rem',
                          fontWeight: 800,
                          color: 'var(--ink)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={rec.name}
                      >
                        {rec.name}
                      </div>
                      <div
                        style={{
                          fontSize: '0.625rem',
                          color: 'var(--ink-muted)',
                          fontWeight: 600,
                          marginTop: '2px',
                          lineHeight: 1.2,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={rec.reason}
                      >
                        {rec.reason}
                      </div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 900, color: '#16a34a', fontFamily: 'var(--mono)', marginTop: '4px' }}>
                        ₹{Number(rec.price).toFixed(2)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddRecommendation(rec)}
                      className="btn btn-secondary btn-sm"
                      style={{
                        marginTop: '6px',
                        padding: '3px 6px',
                        fontSize: '0.675rem',
                        fontWeight: 900,
                        background: '#fde047',
                        border: '1px solid var(--ink)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      <Plus size={11} />
                      <span>Add</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* GST & Financial Summary */}
        <div
          style={{
            padding: '16px 20px',
            borderTop: '1.5px solid var(--ink)',
            background: 'var(--paper)',
            fontSize: '0.825rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>Items Subtotal:</span>
            <span className="font-mono" style={{ fontWeight: 800, color: 'var(--ink)' }}>₹{cartTotals.subtotal.toFixed(2)}</span>
          </div>
          {cartTotals.discountTotal > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b91c1c', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600 }}>Total Discount:</span>
              <span className="font-mono" style={{ fontWeight: 800 }}>-₹{cartTotals.discountTotal.toFixed(2)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>Taxable Value:</span>
            <span className="font-mono" style={{ fontWeight: 800, color: 'var(--ink)' }}>₹{cartTotals.taxableSubtotal.toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>CGST + SGST:</span>
            <span className="font-mono" style={{ fontWeight: 800, color: 'var(--ink)' }}>
              ₹{(cartTotals.cgstTotal + cartTotals.sgstTotal).toFixed(2)}
            </span>
          </div>
          {cartTotals.roundOff !== 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-secondary)', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600 }}>Round Off:</span>
              <span className="font-mono" style={{ fontWeight: 800, color: 'var(--ink)' }}>₹{cartTotals.roundOff.toFixed(2)}</span>
            </div>
          )}

          {/* Grand Total Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              borderTop: '1.5px solid var(--ink)',
              paddingTop: '10px',
              marginTop: '10px',
            }}
          >
            <div>
              <div style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: '1.25rem', color: 'var(--ink)', textTransform: 'uppercase' }}>
                PAYABLE:
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>Inclusive of GST</div>
            </div>
            <div className="font-mono" style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: '1.85rem', color: 'var(--ink)' }}>
              ₹{cartTotals.grandTotal.toFixed(2)}
            </div>
          </div>

          {/* Checkout Launch Button */}
          <button
            onClick={() => setIsCheckingOut(true)}
            disabled={cart.length === 0}
            className={`btn ${cart.length === 0 ? 'btn-secondary' : 'btn-emerald'} btn-lg`}
            style={{
              width: '100%',
              marginTop: '14px',
              cursor: cart.length === 0 ? 'not-allowed' : 'pointer',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              border: '1.5px solid var(--ink)',
              fontWeight: 800,
              background: cart.length === 0 ? '#f4f4f6' : undefined,
              color: cart.length === 0 ? '#52525b' : '#ffffff',
              boxShadow: cart.length === 0 ? 'none' : 'var(--shadow-neo-md)',
            }}
          >
            <Zap size={20} color={cart.length === 0 ? '#52525b' : '#ffffff'} />
            Proceed to Payment (₹{cartTotals.grandTotal.toFixed(2)})
          </button>
        </div>
      </div>

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanned={(prod) => addToCart(prod, 1)}
      />

      {/* CHECKOUT / PAYMENT MODAL */}
      {isCheckingOut && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--nav-line)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wallet size={18} color="var(--ink)" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
                  Choose Payment Method
                </h3>
              </div>
              <button onClick={() => setIsCheckingOut(false)} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} style={{ padding: '20px' }}>
              {/* Grand Total Banner */}
              <div
                style={{
                  textAlign: 'center',
                  background: 'var(--paper)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-neo-xs)',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                  Total Amount Due
                </div>
                <div className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '2.4rem', fontWeight: 900, color: 'var(--ink)' }}>
                  ₹{cartTotals.grandTotal.toFixed(2)}
                </div>
              </div>

              {/* Payment Mode Selector Tabs (Cash, Cashfree Sandbox, Split) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`btn ${paymentMethod === 'cash' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '10px 4px', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}
                >
                  <Wallet size={16} /> Cash Register
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('cashfree');
                    initiateCashfreePayment(cashfreeGroup);
                  }}
                  className={`btn ${paymentMethod === 'cashfree' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{
                    padding: '10px 4px',
                    fontSize: '0.78rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '3px',
                    backgroundColor: paymentMethod === 'cashfree' ? '#0f766e' : undefined,
                    borderColor: '#0f766e',
                    color: paymentMethod === 'cashfree' ? '#fff' : '#0f766e',
                  }}
                  title="Cashfree Sandbox (Card, UPI & Netbanking)"
                >
                  <Building2 size={16} /> Cashfree Sandbox
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('split');
                    if (!splitCash && !splitUpi && !splitCard) {
                      const half = Number((cartTotals.grandTotal / 2).toFixed(2));
                      setSplitCash(half.toString());
                      setSplitUpi((cartTotals.grandTotal - half).toFixed(2));
                    }
                  }}
                  className={`btn ${paymentMethod === 'split' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '10px 4px', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}
                >
                  <Split size={16} /> Split Tender
                </button>
              </div>

              {/* Cash payment details */}
              {paymentMethod === 'cash' && (
                <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--nav-line)' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--nav-muted)', marginBottom: '6px' }}>
                    Cash Received / Tendered (₹):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={`e.g. ${cartTotals.grandTotal}`}
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    className="input-field font-mono"
                    style={{ fontSize: '1.1rem', fontWeight: 700 }}
                    autoFocus
                  />

                  {/* Fast Currency Notes & Additive Chips */}
                  <div style={{ marginTop: '10px' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-secondary)', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Fast Currency Tenders:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setCashTendered(cartTotals.grandTotal.toFixed(2));
                          setReceivedDenominations({});
                        }}
                        className={`btn btn-sm font-mono ${parseFloat(cashTendered) === cartTotals.grandTotal ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ fontSize: '0.75rem', padding: '5px 10px', fontWeight: 800 }}
                      >
                        Exact (₹{cartTotals.grandTotal.toFixed(2)})
                      </button>
                      {[50, 100, 200, 500, 2000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setCashTendered(val.toString());
                            setReceivedDenominations({ [val as DenominationValue]: 1 });
                          }}
                          className={`btn btn-sm font-mono ${parseFloat(cashTendered) === val ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ fontSize: '0.75rem', padding: '5px 10px', fontWeight: 800 }}
                        >
                          ₹{val}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                      {[10, 20, 50, 100, 500].map((addVal) => (
                        <button
                          key={`add-${addVal}`}
                          type="button"
                          onClick={() => {
                            const cur = parseFloat(cashTendered) || 0;
                            setCashTendered((cur + addVal).toString());
                            setReceivedDenominations((prev) => ({
                              ...prev,
                              [addVal as DenominationValue]: (prev[addVal as DenominationValue] || 0) + 1,
                            }));
                          }}
                          className="btn btn-secondary btn-sm font-mono"
                          style={{ fontSize: '0.7rem', padding: '3px 8px', color: 'var(--emerald-dark)', borderColor: 'var(--emerald)' }}
                        >
                          +₹{addVal}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Change returned calculation */}
                  {tenderedNum > 0 && (
                    <div
                      style={{
                        marginTop: '12px',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: tenderedNum >= cartTotals.grandTotal ? 'var(--emerald-light)' : 'var(--red-light)',
                        border: `1.5px solid ${tenderedNum >= cartTotals.grandTotal ? 'var(--emerald)' : 'var(--red)'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontSize: '0.825rem', fontWeight: 800, color: 'var(--ink)' }}>
                        {tenderedNum >= cartTotals.grandTotal ? 'Change Due to Customer:' : 'Short by:'}
                      </span>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: '1.25rem',
                          fontWeight: 900,
                          color: tenderedNum >= cartTotals.grandTotal ? 'var(--emerald-dark)' : 'var(--red-dark)',
                        }}
                      >
                        ₹{Math.abs(changeToReturn).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* Change Denominations Recommendation Breakdown */}
                  {tenderedNum >= cartTotals.grandTotal && changeResult && changeResult.breakdown.length > 0 && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px 12px',
                        backgroundColor: '#ecfdf5',
                        border: '1.5px solid #10b981',
                        borderRadius: 'var(--radius-sm)',
                      }}
                    >
                      <div style={{ fontSize: '0.725rem', fontWeight: 800, color: '#065f46', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Change Denominations to Dispense:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {changeResult.breakdown.map((item) => (
                          <span
                            key={item.value}
                            className="font-mono"
                            style={{
                              fontSize: '0.775rem',
                              fontWeight: 900,
                              backgroundColor: 'var(--paper-elevated)',
                              border: '1.5px solid var(--ink-border)',
                              padding: '3px 8px',
                              borderRadius: '4px',
                              color: '#065f46',
                              boxShadow: '1px 1px 0px #0f172a',
                            }}
                          >
                            {item.count} × ₹{item.value} ({item.value >= 10 ? 'Note' : 'Coin'})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cash Drawer Status Footer */}
                  <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid var(--hairline)' }}>
                    <span style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                      Available in Drawer: <strong className="font-mono" style={{ color: '#065f46' }}>₹{currentDrawerBalance.toLocaleString('en-IN')}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCashRegisterModalOpen(true)}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.7rem', padding: '3px 8px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Banknote size={13} color="#065f46" /> Cash Register
                    </button>
                  </div>
                </div>
              )}

              {/* Dynamic NPCI UPI QR */}
              {paymentMethod === 'upi' && (
                <div style={{ textAlign: 'center', background: '#fcfbf8', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--nav-line)' }}>
                  <div style={{ display: 'inline-block', padding: '10px', background: 'var(--paper-elevated)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', border: '1px solid var(--nav-line)' }}>
                    {upiQrDataUrl ? (
                      <img src={upiQrDataUrl} alt="NPCI UPI QR Code" style={{ width: '180px', height: '180px', display: 'block' }} />
                    ) : (
                      <div style={{ width: '180px', height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <RefreshCw size={24} className="animate-spin" />
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--nav-muted)' }}>UPI VPA:</span>
                    <span className="font-mono" style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0284c7' }}>
                      ledger@icici
                    </span>
                  </div>

                  <div style={{ fontSize: '0.72rem', color: 'var(--nav-muted)', marginTop: '2px' }}>
                    Customer scans with PhonePe, Google Pay, Paytm, BHIM or Cred
                  </div>

                  {/* Interactive UPI Simulation Button */}
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {isUpiSimulated ? (
                      <div
                        style={{
                          padding: '8px 12px',
                          borderRadius: '6px',
                          background: 'rgba(34, 197, 94, 0.15)',
                          border: '1px solid #22c55e',
                          color: '#15803d',
                          fontWeight: 700,
                          fontSize: '0.825rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                        }}
                      >
                        <CheckCircle2 size={16} color="#16a34a" />
                        <span>Payment Received: ₹{cartTotals.grandTotal.toFixed(2)} (NPCI OKAXIS)</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsUpiSimulated(true);
                          audio.playSuccess();
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{
                          padding: '6px 14px',
                          fontSize: '0.75rem',
                          borderColor: '#0284c7',
                          color: '#0369a1',
                          background: 'rgba(2, 132, 199, 0.08)',
                        }}
                      >
                        Simulate Customer Scan & Successful Payment
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => initiateCashfreePayment('upi')}
                      className="btn btn-secondary btn-sm"
                      style={{
                        padding: '6px 14px',
                        fontSize: '0.75rem',
                        borderColor: '#0f766e',
                        color: '#0f766e',
                        background: 'rgba(15, 118, 110, 0.08)',
                      }}
                    >
                      Or Pay via Cashfree Sandbox UPI
                    </button>
                  </div>
                </div>
              )}

              {/* Card details */}
              {paymentMethod === 'card' && (
                <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--nav-line)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--nav-muted)' }}>PinPad Terminal:</span>
                    <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>CONNECTED (T-01)</span>
                  </div>

                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '4px' }}>
                    Card Network:
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginBottom: '10px' }}>
                    {['RuPay', 'Visa', 'Mastercard', 'Amex'].map((net) => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setCardNetwork(net)}
                        className={`btn btn-sm ${cardNetwork === net ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '4px', fontSize: '0.72rem' }}
                      >
                        {net}
                      </button>
                    ))}
                  </div>

                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '4px' }}>
                    Card Last 4 Digits:
                  </label>
                  <input
                    type="text"
                    placeholder="4022"
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="input-field font-mono"
                    maxLength={4}
                    style={{ fontSize: '1rem', fontWeight: 700 }}
                  />

                  <div style={{ marginTop: '10px' }}>
                    <button
                      type="button"
                      onClick={() => initiateCashfreePayment('card')}
                      className="btn btn-secondary btn-sm"
                      style={{
                        width: '100%',
                        padding: '6px 14px',
                        fontSize: '0.75rem',
                        borderColor: '#0f766e',
                        color: '#0f766e',
                        background: 'rgba(15, 118, 110, 0.08)',
                      }}
                    >
                      Or Pay via Cashfree Sandbox Card Gateway
                    </button>
                  </div>
                </div>
              )}

              {/* Cashfree Sandbox Tab - Complete Integrated Gateway */}
              {paymentMethod === 'cashfree' && (
                <div style={{ background: '#f0fdfa', padding: '16px', borderRadius: 'var(--radius-md)', border: '1.5px solid #0f766e' }}>
                  {/* Gateway Header Banner */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Building2 size={22} color="#0f766e" />
                      <div>
                        <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#134e4a', letterSpacing: '-0.01em' }}>
                          CASHFREE PAYMENT GATEWAY
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#0f766e' }}>
                          Client ID: <span className="font-mono">TEST11299359...</span> • API v2023-08-01
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: 900,
                        background: '#ccfbf1',
                        color: '#0f766e',
                        border: '1.5px solid #0f766e',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        textTransform: 'uppercase',
                      }}
                    >
                      Sandbox Mode
                    </span>
                  </div>

                  {/* Channel Sub-Tabs: UPI, Card, Netbanking */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '14px' }}>
                    <button
                      type="button"
                      onClick={() => setCashfreeGroup('upi')}
                      className={`btn btn-sm ${cashfreeGroup === 'upi' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{
                        fontSize: '0.74rem',
                        padding: '6px 4px',
                        backgroundColor: cashfreeGroup === 'upi' ? '#0f766e' : '#ffffff',
                        borderColor: '#0f766e',
                        color: cashfreeGroup === 'upi' ? '#ffffff' : '#0f766e',
                        fontWeight: 800,
                      }}
                    >
                      <QrCode size={13} /> UPI Apps & QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashfreeGroup('card')}
                      className={`btn btn-sm ${cashfreeGroup === 'card' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{
                        fontSize: '0.74rem',
                        padding: '6px 4px',
                        backgroundColor: cashfreeGroup === 'card' ? '#0f766e' : '#ffffff',
                        borderColor: '#0f766e',
                        color: cashfreeGroup === 'card' ? '#ffffff' : '#0f766e',
                        fontWeight: 800,
                      }}
                    >
                      <CreditCard size={13} /> Test Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashfreeGroup('netbanking')}
                      className={`btn btn-sm ${cashfreeGroup === 'netbanking' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{
                        fontSize: '0.74rem',
                        padding: '6px 4px',
                        backgroundColor: cashfreeGroup === 'netbanking' ? '#0f766e' : '#ffffff',
                        borderColor: '#0f766e',
                        color: cashfreeGroup === 'netbanking' ? '#ffffff' : '#0f766e',
                        fontWeight: 800,
                      }}
                    >
                      <Building2 size={13} /> Netbanking
                    </button>
                  </div>

                  {/* 1. UPI Mode */}
                  {cashfreeGroup === 'upi' && (
                    <div style={{ background: 'var(--paper-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid #99f6e4', textAlign: 'center' }}>
                      <div style={{ display: 'inline-block', padding: '8px', background: 'var(--paper-elevated)', borderRadius: '8px', border: '1.5px solid #0f766e', boxShadow: '0 2px 8px rgba(15,118,110,0.1)' }}>
                        {upiQrDataUrl ? (
                          <img src={upiQrDataUrl} alt="Cashfree Sandbox UPI QR" style={{ width: '150px', height: '150px', display: 'block' }} />
                        ) : (
                          <div style={{ width: '150px', height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <RefreshCw size={24} className="animate-spin" color="#0f766e" />
                          </div>
                        )}
                      </div>

                      <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Test VPA:</span>
                        <span className="font-mono" style={{ fontWeight: 800, fontSize: '0.8rem', color: '#0f766e' }}>
                          {cashfreeUpiId}
                        </span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'center', gap: '4px', marginTop: '6px' }}>
                        {['success@cashfree', 'user@okaxis', 'test@okhdfcbank'].map((vpa) => (
                          <button
                            key={vpa}
                            type="button"
                            onClick={() => setCashfreeUpiId(vpa)}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.65rem', padding: '2px 6px', borderColor: '#99f6e4' }}
                          >
                            {vpa}
                          </button>
                        ))}
                      </div>

                      <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', marginTop: '6px' }}>
                        Scan via Google Pay, PhonePe, Paytm, BHIM or Cred (Cashfree Sandbox)
                      </div>
                    </div>
                  )}

                  {/* 2. Card Mode */}
                  {cashfreeGroup === 'card' && (
                    <div style={{ background: 'var(--paper-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid #99f6e4' }}>
                      <label style={{ display: 'block', fontSize: '0.725rem', color: '#0f766e', fontWeight: 800, marginBottom: '4px' }}>
                        Sandbox Test Card Number:
                      </label>
                      <input
                        type="text"
                        value={cashfreeCardNumber}
                        onChange={(e) => setCashfreeCardNumber(e.target.value)}
                        className="input-field font-mono"
                        style={{ fontSize: '0.88rem', fontWeight: 700 }}
                      />

                      <div style={{ display: 'flex', gap: '4px', marginTop: '6px' }}>
                        {[
                          { label: 'Visa', num: '4111 1111 1111 1111' },
                          { label: 'Mastercard', num: '5123 4567 8901 2345' },
                          { label: 'RuPay', num: '6070 1234 5678 9012' },
                        ].map((card) => (
                          <button
                            key={card.label}
                            type="button"
                            onClick={() => setCashfreeCardNumber(card.num)}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.65rem', padding: '2px 6px', borderColor: '#99f6e4' }}
                          >
                            {card.label} Test
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
                            Expiry (MM/YY):
                          </label>
                          <input
                            type="text"
                            value={cashfreeCardExpiry}
                            onChange={(e) => setCashfreeCardExpiry(e.target.value)}
                            className="input-field font-mono"
                            style={{ fontSize: '0.8rem' }}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
                            CVV (Test):
                          </label>
                          <input
                            type="password"
                            value={cashfreeCardCvv}
                            onChange={(e) => setCashfreeCardCvv(e.target.value)}
                            className="input-field font-mono"
                            maxLength={3}
                            style={{ fontSize: '0.8rem' }}
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: '8px', fontSize: '0.7rem', color: '#0f766e', fontWeight: 700 }}>
                        3DS Sandbox OTP: <span className="font-mono">123456</span>
                      </div>
                    </div>
                  )}

                  {/* 3. Netbanking Mode */}
                  {cashfreeGroup === 'netbanking' && (
                    <div style={{ background: 'var(--paper-elevated)', padding: '12px', borderRadius: '8px', border: '1px solid #99f6e4' }}>
                      <label style={{ display: 'block', fontSize: '0.725rem', color: '#0f766e', fontWeight: 800, marginBottom: '6px' }}>
                        Select Supported Test Bank:
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                        {['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Bank', 'Punjab National Bank'].map((bank) => (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => setCashfreeBank(bank)}
                            className={`btn btn-sm ${cashfreeBank === bank ? 'btn-primary' : 'btn-secondary'}`}
                            style={{
                              fontSize: '0.72rem',
                              padding: '5px 8px',
                              justifyContent: 'flex-start',
                              backgroundColor: cashfreeBank === bank ? '#0f766e' : undefined,
                              borderColor: '#0f766e',
                            }}
                          >
                            <Building2 size={12} /> {bank}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Status Message */}
                  {cashfreeStatusMessage && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        background: cashfreeStatusMessage.includes('Successfully') || cashfreeStatusMessage.includes('Captured')
                          ? '#ecfdf5'
                          : '#fef2f2',
                        border: `1px solid ${
                          cashfreeStatusMessage.includes('Successfully') || cashfreeStatusMessage.includes('Captured')
                            ? '#059669'
                            : '#dc2626'
                        }`,
                        color: cashfreeStatusMessage.includes('Successfully') || cashfreeStatusMessage.includes('Captured')
                          ? '#065f46'
                          : '#991b1b',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      {cashfreeStatusMessage.includes('Successfully') || cashfreeStatusMessage.includes('Captured') ? (
                        <CheckCircle2 size={15} color="#059669" />
                      ) : (
                        <AlertCircle size={15} color="#dc2626" />
                      )}
                      <span>{cashfreeStatusMessage}</span>
                    </div>
                  )}

                  {/* Primary Cashfree Sandbox Actions */}
                  <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (cashfreeOrderId) {
                          void completeCashfreePayment();
                        } else {
                          void initiateCashfreePayment(cashfreeGroup);
                        }
                      }}
                      disabled={isCashfreeProcessing || isCashfreeLoading}
                      className="btn btn-primary"
                      style={{
                        width: '100%',
                        padding: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 900,
                        backgroundColor: '#0f766e',
                        borderColor: '#0f766e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                      }}
                    >
                      {isCashfreeProcessing || isCashfreeLoading ? (
                        <>
                          <RefreshCw size={16} className="animate-spin" />
                          <span>{isCashfreeLoading ? 'Creating Cashfree Order...' : 'Verifying with Cashfree Sandbox...'}</span>
                        </>
                      ) : (
                        <>
                          <Check size={16} />
                          <span>
                            {cashfreeOrderId ? 'Verify Payment Status' : 'Open Cashfree Checkout'} (₹{(cashfreeOrderAmount || cartTotals.grandTotal).toFixed(2)})
                          </span>
                        </>
                      )}
                    </button>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (cashfreeSessionId && cashfreeOrderId) {
                            void openCashfreeSdkCheckout(cashfreeSessionId, cashfreeOrderId);
                          } else {
                            void initiateCashfreePayment(cashfreeGroup);
                          }
                        }}
                        disabled={isCashfreeProcessing || isCashfreeLoading}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.72rem' }}
                      >
                        {cashfreeSessionId ? 'Re-open Checkout' : 'Start New Order'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCashfreeStatusMessage(null);
                          setPaymentMethod('cash');
                        }}
                        disabled={isCashfreeProcessing || isCashfreeLoading}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.72rem' }}
                      >
                        Switch to Cash
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Multi-Tender Split Payment */}
              {paymentMethod === 'split' && (
                <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--nav-line)' }}>
                  {/* Split Summary Bar */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      marginBottom: '12px',
                      background: Math.abs(splitRemaining) <= 0.05 ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.12)',
                      border: `1px solid ${Math.abs(splitRemaining) <= 0.05 ? '#22c55e' : '#ef4444'}`,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--nav-muted)' }}>
                        Allocated: ₹{totalSplitTendered.toFixed(2)}
                      </div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: Math.abs(splitRemaining) <= 0.05 ? '#15803d' : '#b91c1c' }}>
                        {Math.abs(splitRemaining) <= 0.05
                          ? 'Fully Settled'
                          : splitRemaining > 0
                          ? `Remaining: ₹${splitRemaining.toFixed(2)}`
                          : `Overpaid by: ₹${Math.abs(splitRemaining).toFixed(2)}`}
                      </div>
                    </div>

                    {/* Quick Presets */}
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const half = Number((cartTotals.grandTotal / 2).toFixed(2));
                          setSplitCash(half.toString());
                          setSplitUpi((cartTotals.grandTotal - half).toFixed(2));
                          setSplitCard('');
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.675rem', padding: '3px 6px' }}
                      >
                        50/50 Cash+UPI
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const half = Number((cartTotals.grandTotal / 2).toFixed(2));
                          setSplitUpi(half.toString());
                          setSplitCard((cartTotals.grandTotal - half).toFixed(2));
                          setSplitCash('');
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.675rem', padding: '3px 6px' }}
                      >
                        50/50 UPI+Card
                      </button>
                    </div>
                  </div>

                  {/* 3 Split Rows */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {/* Cash Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 70px', gap: '6px', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Wallet size={14} /> Cash:
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={splitCash}
                        onChange={(e) => setSplitCash(e.target.value)}
                        className="input-field font-mono"
                        style={{ padding: '6px 10px', fontSize: '0.9rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => setSplitCash((splitCashNum + splitRemaining).toFixed(2))}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.675rem', padding: '5px' }}
                        title="Auto-fill remaining balance to Cash"
                      >
                        Fill Rest
                      </button>
                    </div>

                    {/* UPI Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr 58px 76px', gap: '5px', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <QrCode size={14} /> UPI:
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={splitUpi}
                        onChange={(e) => setSplitUpi(e.target.value)}
                        className="input-field font-mono"
                        style={{ padding: '6px 8px', fontSize: '0.85rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => setSplitUpi((splitUpiNum + splitRemaining).toFixed(2))}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.65rem', padding: '4px' }}
                        title="Auto-fill remaining balance to UPI"
                      >
                        Fill Rest
                      </button>
                      <button
                        type="button"
                        onClick={() => initiateCashfreePayment('upi')}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.65rem', padding: '4px 6px', color: '#0f766e', borderColor: '#0f766e', fontWeight: 700 }}
                        title="Collect UPI portion via Cashfree Sandbox"
                      >
                        Cashfree
                      </button>
                    </div>

                    {/* Card Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 70px', gap: '6px', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <CreditCard size={14} /> Card:
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={splitCard}
                        onChange={(e) => setSplitCard(e.target.value)}
                        className="input-field font-mono"
                        style={{ padding: '6px 10px', fontSize: '0.9rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => setSplitCard((splitCardNum + splitRemaining).toFixed(2))}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.675rem', padding: '5px' }}
                        title="Auto-fill remaining balance to Card"
                      >
                        Fill Rest
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Phase 7: B2B Sale & GST E-Invoicing Options */}
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px 14px',
                  background: 'var(--paper-container)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0, fontWeight: 800, fontSize: '0.8rem' }}>
                    <input
                      type="checkbox"
                      checked={isB2B}
                      onChange={(e) => setIsB2B(e.target.checked)}
                      style={{ width: '16px', height: '16px' }}
                    />
                    <span>B2B Commercial Sale (Register on IRP E-Invoice)</span>
                  </label>
                  <ShieldCheck size={16} color={isB2B ? '#16a34a' : '#64748b'} />
                </div>

                {isB2B && (
                  <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-secondary)', textTransform: 'uppercase', marginBottom: '2px' }}>
                        Buyer GSTIN (15 Digits):
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 27AABCT3518Q1ZP"
                        value={buyerGSTIN}
                        onChange={(e) => setBuyerGSTIN(e.target.value.toUpperCase())}
                        maxLength={15}
                        className="input-field font-mono"
                        style={{ fontSize: '0.8rem', padding: '6px 10px' }}
                      />
                      {buyerGSTIN && buyerGSTIN.length === 15 && (
                        <div style={{ fontSize: '0.675rem', color: '#16a34a', fontWeight: 800, marginTop: '2px' }}>
                          Valid GSTIN format (State code: {buyerGSTIN.slice(0, 2)})
                        </div>
                      )}
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-secondary)', textTransform: 'uppercase', marginBottom: '2px' }}>
                        Buyer Legal Business Name:
                      </label>
                      <input
                        type="text"
                        placeholder="Company or Enterprise Name"
                        value={buyerLegalName}
                        onChange={(e) => setBuyerLegalName(e.target.value)}
                        className="input-field"
                        style={{ fontSize: '0.8rem', padding: '6px 10px' }}
                      />
                    </div>
                  </div>
                )}

                {/* Phase 5: Digital WhatsApp Receipt Option */}
                <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--hairline)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0, fontWeight: 700, fontSize: '0.775rem' }}>
                    <input
                      type="checkbox"
                      checked={sendWhatsAppReceipt}
                      onChange={(e) => setSendWhatsAppReceipt(e.target.checked)}
                      style={{ width: '15px', height: '15px' }}
                    />
                    <span>Send digital itemized receipt via WhatsApp</span>
                  </label>
                  <span style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 800 }}>Free</span>
                </div>
              </div>

              {/* Complete Action Button */}
              {paymentMethod !== 'cashfree' && (
                <button
                  type="submit"
                  disabled={paymentMethod === 'split' && Math.abs(splitRemaining) > 0.05}
                  className="btn btn-primary btn-lg"
                  style={{
                    width: '100%',
                    marginTop: '18px',
                    opacity: paymentMethod === 'split' && Math.abs(splitRemaining) > 0.05 ? 0.6 : 1,
                    cursor: paymentMethod === 'split' && Math.abs(splitRemaining) > 0.05 ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Check size={18} />
                  {paymentMethod === 'split' && Math.abs(splitRemaining) > 0.05
                    ? `Settle Balance (₹${splitRemaining.toFixed(2)} remaining)`
                    : 'Complete Transaction & Print Receipt'}
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* CASHFREE SANDBOX GATEWAY SIMULATOR MODAL */}
      {isCashfreeModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '520px', borderRadius: '14px', overflow: 'hidden' }}>
            {/* Modal Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)',
                color: '#ffffff',
                padding: '16px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Building2 size={20} color="#5eead4" />
                  <span style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '0.02em' }}>
                    CASHFREE PAYMENTS
                  </span>
                  <span
                    style={{
                      background: 'rgba(255, 255, 255, 0.2)',
                      fontSize: '0.65rem',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                    }}
                  >
                    Sandbox
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '2px' }}>
                  Order: <span className="font-mono">{cashfreeOrderId}</span> • LEDGER Retail
                </div>
              </div>
              <button
                onClick={() => setIsCashfreeModalOpen(false)}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px', color: '#fff', borderColor: 'rgba(255,255,255,0.3)', background: 'transparent' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px' }}>
              {/* Amount Banner */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--paper-container)',
                  border: '1px solid var(--hairline)',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', textTransform: 'uppercase' }}>Amount to Pay</div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {customerName} ({customerPhone})
                  </div>
                </div>
                <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f766e' }}>
                  ₹{(cashfreeOrderAmount || cartTotals.grandTotal).toFixed(2)}
                </div>
              </div>

              {/* Cashfree Payment Methods Tabs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={() => setCashfreeGroup('upi')}
                  className={`btn btn-sm ${cashfreeGroup === 'upi' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{
                    backgroundColor: cashfreeGroup === 'upi' ? '#0f766e' : undefined,
                    borderColor: '#0f766e',
                    fontSize: '0.75rem',
                  }}
                >
                  <QrCode size={14} /> UPI Apps
                </button>
                <button
                  type="button"
                  onClick={() => setCashfreeGroup('card')}
                  className={`btn btn-sm ${cashfreeGroup === 'card' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{
                    backgroundColor: cashfreeGroup === 'card' ? '#0f766e' : undefined,
                    borderColor: '#0f766e',
                    fontSize: '0.75rem',
                  }}
                >
                  <CreditCard size={14} /> Cards
                </button>
                <button
                  type="button"
                  onClick={() => setCashfreeGroup('netbanking')}
                  className={`btn btn-sm ${cashfreeGroup === 'netbanking' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{
                    backgroundColor: cashfreeGroup === 'netbanking' ? '#0f766e' : undefined,
                    borderColor: '#0f766e',
                    fontSize: '0.75rem',
                  }}
                >
                  <Building2 size={14} /> Netbanking
                </button>
              </div>

              {/* Group 1: UPI */}
              {cashfreeGroup === 'upi' && (
                <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: '8px', border: '1px solid var(--nav-line)' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '4px' }}>
                    Customer UPI VPA ID:
                  </label>
                  <input
                    type="text"
                    value={cashfreeUpiId}
                    onChange={(e) => setCashfreeUpiId(e.target.value)}
                    className="input-field font-mono"
                    placeholder="success@cashfree"
                    style={{ fontSize: '0.875rem' }}
                  />

                  {/* Quick UPI Presets */}
                  <div style={{ display: 'flex', gap: '4px', marginTop: '6px' }}>
                    {['success@cashfree', 'user@okaxis', 'test@okhdfcbank'].map((vpa) => (
                      <button
                        key={vpa}
                        type="button"
                        onClick={() => setCashfreeUpiId(vpa)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.675rem', padding: '2px 6px' }}
                      >
                        {vpa}
                      </button>
                    ))}
                  </div>

                  <div style={{ marginTop: '12px', fontSize: '0.72rem', color: 'var(--nav-muted)' }}>
                    Simulates collect request or intent QR to PhonePe, Google Pay, Paytm, BHIM.
                  </div>
                </div>
              )}

              {/* Group 2: Cards */}
              {cashfreeGroup === 'card' && (
                <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: '8px', border: '1px solid var(--nav-line)' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '4px' }}>
                    Sandbox Test Card Number:
                  </label>
                  <input
                    type="text"
                    value={cashfreeCardNumber}
                    onChange={(e) => setCashfreeCardNumber(e.target.value)}
                    className="input-field font-mono"
                    style={{ fontSize: '0.9rem', fontWeight: 600 }}
                  />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '4px' }}>
                        Expiry (MM/YY):
                      </label>
                      <input
                        type="text"
                        value={cashfreeCardExpiry}
                        onChange={(e) => setCashfreeCardExpiry(e.target.value)}
                        className="input-field font-mono"
                        style={{ fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '4px' }}>
                        CVV:
                      </label>
                      <input
                        type="password"
                        value={cashfreeCardCvv}
                        onChange={(e) => setCashfreeCardCvv(e.target.value)}
                        className="input-field font-mono"
                        maxLength={3}
                        style={{ fontSize: '0.85rem' }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      background: 'rgba(15, 118, 110, 0.08)',
                      borderRadius: '6px',
                      fontSize: '0.72rem',
                      color: '#0f766e',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Lock size={12} />
                    <span>3DS OTP for Sandbox Testing: <strong>123456</strong></span>
                  </div>
                </div>
              )}

              {/* Group 3: Netbanking */}
              {cashfreeGroup === 'netbanking' && (
                <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: '8px', border: '1px solid var(--nav-line)' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--nav-muted)', marginBottom: '6px' }}>
                    Select Test Bank:
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                    {['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Bank'].map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setCashfreeBank(bank)}
                        className={`btn btn-sm ${cashfreeBank === bank ? 'btn-primary' : 'btn-secondary'}`}
                        style={{
                          fontSize: '0.725rem',
                          padding: '6px 8px',
                          justifyContent: 'flex-start',
                          backgroundColor: cashfreeBank === bank ? '#0f766e' : undefined,
                          borderColor: '#0f766e',
                        }}
                      >
                        <Building2 size={12} /> {bank}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Status Message */}
              {cashfreeStatusMessage && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    background: cashfreeStatusMessage.includes('Successfully') ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.12)',
                    border: `1px solid ${cashfreeStatusMessage.includes('Successfully') ? '#22c55e' : '#ef4444'}`,
                    color: cashfreeStatusMessage.includes('Successfully') ? '#15803d' : '#b91c1c',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  {cashfreeStatusMessage.includes('Successfully') ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{cashfreeStatusMessage}</span>
                </div>
              )}

              {/* Action Buttons (Live Cashfree Sandbox Verification) */}
              <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => completeCashfreePayment()}
                  disabled={isCashfreeProcessing}
                  className="btn btn-primary btn-lg"
                  style={{
                    width: '100%',
                    backgroundColor: '#0f766e',
                    borderColor: '#0f766e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    fontWeight: 800,
                  }}
                >
                  {isCashfreeProcessing ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      <span>Verifying with Cashfree Sandbox...</span>
                    </>
                  ) : (
                    <>
                      <Check size={18} />
                      <span>Verify Payment Status (₹{(cashfreeOrderAmount || cartTotals.grandTotal).toFixed(2)})</span>
                    </>
                  )}
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={!cashfreeSessionId || isCashfreeProcessing}
                    onClick={() => {
                      if (cashfreeSessionId && cashfreeOrderId) {
                        void openCashfreeSdkCheckout(cashfreeSessionId, cashfreeOrderId);
                      }
                    }}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.75rem', padding: '8px 10px' }}
                  >
                    Re-open Cashfree Checkout
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCashfreeModalOpen(false)}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.75rem', padding: '8px 10px' }}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Held / Parked Orders Drawer Modal */}
      {isHeldOrdersModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1200 }}>
          <div
            className="modal-content"
            style={{
              maxWidth: '560px',
              background: 'var(--paper-elevated)',
              borderRadius: 'var(--radius-lg)',
              border: '1.5px solid var(--ink)',
              boxShadow: 'var(--shadow-neo-lg)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1.5px solid var(--ink)',
                background: 'var(--paper)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} color="var(--amber-dark)" />
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    fontFamily: 'var(--display)',
                    textTransform: 'uppercase',
                  }}
                >
                  Parked / Held Customer Carts ({parkedOrders.length})
                </h3>
              </div>
              <button
                id="btn-close-held-orders"
                onClick={() => setIsHeldOrdersModalOpen(false)}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                padding: '20px',
                maxHeight: '60vh',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {parkedOrders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--ink-muted)' }}>
                  <PauseCircle size={36} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
                  <div style={{ fontWeight: 700 }}>No parked carts on hold</div>
                  <div style={{ fontSize: '0.8rem' }}>When a customer steps away, click 'Park [F4]' to hold their cart.</div>
                </div>
              ) : (
                parkedOrders.map((order) => (
                  <div
                    key={order.id}
                    style={{
                      padding: '14px 16px',
                      background: 'var(--paper)',
                      border: '1.5px solid var(--ink)',
                      borderRadius: 'var(--radius-md)',
                      boxShadow: 'var(--shadow-neo-xs)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="badge badge-amber" style={{ fontSize: '0.7rem', fontWeight: 800 }}>
                            {order.orderNumber}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                            {new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--ink)', marginTop: '4px' }}>
                          {order.notes || 'Walk-in Customer'} • {order.itemCount % 1 === 0 ? order.itemCount : order.itemCount.toFixed(2)} items
                        </div>
                      </div>

                      <div className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--ink)' }}>
                        ₹{order.grandTotal.toFixed(2)}
                      </div>
                    </div>

                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      Items: {order.items.map((i) => `${i.product.name} (x${i.quantity})`).join(', ')}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                      <button
                        onClick={() => deleteParkedOrder(order.id)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.725rem', padding: '4px 8px', color: 'var(--red-dark)' }}
                      >
                        Discard
                      </button>
                      <button
                        onClick={() => {
                          recallParkedOrder(order.id);
                          setIsHeldOrdersModalOpen(false);
                        }}
                        className="btn btn-emerald btn-sm"
                        style={{ fontSize: '0.75rem', padding: '4px 12px', fontWeight: 800 }}
                      >
                        <PlayCircle size={14} /> Resume Order
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Shortcuts Dock */}
      <div className="pos-hotkeys-dock no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, color: 'var(--ink)', fontSize: '0.725rem', textTransform: 'uppercase' }}>
            Billing Hotkeys:
          </span>
          <button
            type="button"
            onClick={() => setIsHelpModalOpen(true)}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F1</kbd> Help
          </button>
          <button
            type="button"
            onClick={() => {
              if (cart.length > 0) {
                clearCart();
                toast.info('Cart cleared. Ready for new bill.');
                audio.playBeep();
              } else {
                toast.info('Cart is empty and ready.');
              }
            }}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F2</kbd> New Bill
          </button>
          <button
            type="button"
            onClick={() => {
              const input = document.getElementById('pos-search-input');
              if (input) input.focus();
            }}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F3</kbd> Search
          </button>
          <button
            type="button"
            onClick={() => {
              if (cart.length > 0) {
                parkCurrentCart(`Held at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
                toast.success('Current bill parked.');
              } else {
                toast.warning('Cart is empty.');
              }
            }}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F4</kbd> Hold Cart
          </button>
          <button
            type="button"
            onClick={() => setIsHeldOrdersModalOpen(true)}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F8</kbd> Recall ({parkedOrders.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (cart.length > 0) {
                setPaymentMethod('cash');
                setIsCheckingOut(true);
              } else {
                toast.warning('Cart is empty.');
              }
            }}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F9</kbd> Pay Cash
          </button>
          <button
            type="button"
            onClick={() => {
              if (cart.length > 0) {
                setPaymentMethod('cashfree');
                setIsCheckingOut(true);
              } else {
                toast.warning('Cart is empty.');
              }
            }}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>F10</kbd> Cashfree Sandbox
          </button>
          <button
            type="button"
            onClick={() => {
              if (cart.length > 0) {
                clearCart();
                toast.info('Cart cleared.');
              }
            }}
            className="hotkey-chip"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <kbd>Esc</kbd> Clear
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.7rem', color: 'var(--ink-secondary)' }}>
          <span>LEDGER Terminal Active</span>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
        </div>
      </div>

      {/* CASHIER QUICK HELP MODAL */}
      {isHelpModalOpen && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }}>
          <div className="neo-card" style={{ maxWidth: '580px', width: '92%', padding: '24px', background: 'var(--paper)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '2px solid var(--ink)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={22} color="var(--primary)" />
                <h3 style={{ margin: 0, fontWeight: 800 }}>POS Quick Reference & Hotkeys</h3>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsHelpModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: '20px' }}>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F1</kbd> Help & Shortcuts</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Toggle this guide reference sheet</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F2</kbd> New Bill / Clear</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Clear cart and start new transaction</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F3</kbd> Search Catalog</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Focus the product search bar</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F4</kbd> Hold / Park Cart</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Save current bill to park queue</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F8</kbd> Recall Parked Order</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Open held orders drawer</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F9</kbd> Pay Cash</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Instant cash payment modal</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>F10</kbd> Pay UPI / Cashfree</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>UPI dynamic QR / digital gateway</p>
              </div>
              <div style={{ border: '1.5px solid var(--ink)', padding: '10px', borderRadius: '8px', background: 'var(--canvas)' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}><kbd>Esc</kbd> Close Dialog / Cancel</span>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>Close any open modal</p>
              </div>
            </div>

            <div style={{ background: 'var(--canvas)', padding: '12px', borderRadius: '8px', border: '1.5px solid var(--ink)', fontSize: '0.8rem', lineHeight: 1.5 }}>
              <strong>Quick Tips:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                <li>Type barcode or SKU directly into numpad or search input.</li>
                <li>Press <strong>Space</strong> when cart has items to open checkout.</li>
                <li>UPI dynamic QR supports instant mock verification or real sandbox scan.</li>
                <li>Apply any discount 0-99% directly without override restrictions.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* MANAGER PRODUCT PHOTO UPLOAD MODAL */}
      <ProductImageModal
        product={selectedProductForImage}
        isOpen={!!selectedProductForImage}
        onClose={() => setSelectedProductForImage(null)}
      />

      {/* AI CASHIER COPILOT SLIDE-OUT PANEL */}
      <AICopilotPanel
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        onAddToCart={handleCopilotAddToCart}
        onApplyDiscount={(pct) => {
          if (cart.length > 0) {
            cart.forEach((it) => updateCartDiscount(it.product.id, pct));
          }
        }}
      />

      {/* CASH REGISTER MANAGEMENT MODAL */}
      <CashRegisterModal
        isOpen={isCashRegisterModalOpen}
        onClose={() => setIsCashRegisterModalOpen(false)}
      />

      {/* TRILINGUAL VOICE BILLING MODAL (SAATHPOS) */}
      <VoiceBillingModal
        isOpen={isVoiceBillingModalOpen}
        onClose={() => setIsVoiceBillingModalOpen(false)}
      />

      {/* DAILY WHATSAPP & TELEGRAM STORE SUMMARY */}
      <DailySummaryModal
        isOpen={isDailySummaryModalOpen}
        onClose={() => setIsDailySummaryModalOpen(false)}
      />
    </div>
  );
};
