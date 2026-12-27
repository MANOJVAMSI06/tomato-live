import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Star, Clock, ShoppingBag, Plus, Minus, ArrowLeft,
  CreditCard, MapPin, MessageSquare, Send, ShieldCheck, XCircle, Sparkles,
  Heart, Tag, CheckCircle2, Trash2, RefreshCw, Map, X, Home, Briefcase,
} from 'lucide-react';
import { Api, API_BASE_URL, extractErrorMessage } from '../api';
import type {
  AuthSession, Coupon, MenuItem, Order, Restaurant, SupportResponse, TrackingEvent,
} from '../types';
import { LiveMap, type MapPin as MapPinData } from '../components/LiveMap';
import { RouteProgressCard } from '../components/RouteProgressCard';
import { StatusBadge } from '../components/StatusBadge';

interface CustomerViewProps {
  session: AuthSession | null;
  onRequireAuth: () => void;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
}

const CUISINE_BUBBLES = [
  { label: 'All', img: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=240&q=80' },
  { label: 'Biryani', img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=240&q=80' },
  { label: 'Pizza', img: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=240&q=80' },
  { label: 'Burgers', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=240&q=80' },
  { label: 'South Indian', img: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=240&q=80' },
  { label: 'North Indian', img: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=240&q=80' },
  { label: 'Asian', img: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=240&q=80' },
  { label: 'Desserts', img: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=240&q=80' },
  { label: 'Healthy', img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=240&q=80' },
];

const PAYMENT_METHODS = [
  { id: 'UPI', label: 'UPI (GPay / PhonePe)', sub: 'Instant · zero fee' },
  { id: 'CARD', label: 'Credit / Debit Card', sub: 'Visa, Mastercard, RuPay' },
  { id: 'WALLET', label: 'Tomato Wallet', sub: 'One-tap checkout' },
  { id: 'COD', label: 'Pay on Delivery (Demo)', sub: 'Simulated webhook confirmation' },
];

export function CustomerView({ session, onRequireAuth, notify }: CustomerViewProps) {
  const qc = useQueryClient();
  const [section, setSection] = useState<'explore' | 'orders' | 'saved'>('explore');
  const [search, setSearch] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState('All');
  const [pureVegOnly, setPureVegOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'rating' | 'speed' | 'fee'>('relevance');

  const [selectedRestId, setSelectedRestId] = useState<string | null>(null);
  const [restTab, setRestTab] = useState<'menu' | 'reviews'>('menu');
  const [menuSearch, setMenuSearch] = useState('');
  const [menuVegOnly, setMenuVegOnly] = useState(false);

  const [cart, setCart] = useState<Array<{ item: MenuItem; qty: number }>>([]);
  const [cartRest, setCartRest] = useState<Restaurant | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount_amount: number; title: string } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [customAddress, setCustomAddress] = useState('Tower B, Flat 1204, My Home Bhooja, HITEC City');

  const [addAddrOpen, setAddAddrOpen] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrText, setNewAddrText] = useState('');
  const [newAddrLandmark, setNewAddrLandmark] = useState('');

  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [showRealMap, setShowRealMap] = useState(false);
  const [tracking, setTracking] = useState<TrackingEvent | null>(null);

  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [restRating, setRestRating] = useState(5);
  const [riderRating, setRiderRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [chatOpen, setChatOpen] = useState(false);
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ q: string; resp: SupportResponse }>>([]);
  const [busy, setBusy] = useState(false);

  const restaurantsQuery = useQuery({
    queryKey: ['restaurants', search],
    queryFn: () => Api.listRestaurants(search),
  });

  const couponsQuery = useQuery({
    queryKey: ['coupons'],
    queryFn: () => Api.listCoupons(),
  });

  const favoritesQuery = useQuery({
    queryKey: ['favorites', session?.user_id],
    queryFn: () => Api.listFavorites(),
    enabled: !!session,
  });

  const addressesQuery = useQuery({
    queryKey: ['addresses', session?.user_id],
    queryFn: () => Api.listAddresses(),
    enabled: !!session,
  });

  const detailQuery = useQuery({
    queryKey: ['restaurant', selectedRestId],
    queryFn: () => Api.getRestaurant(selectedRestId!),
    enabled: !!selectedRestId,
  });

  const reviewsQuery = useQuery({
    queryKey: ['reviews', selectedRestId],
    queryFn: () => Api.listRestaurantReviews(selectedRestId!),
    enabled: !!selectedRestId && restTab === 'reviews',
  });

  const ordersQuery = useQuery({
    queryKey: ['orders', session?.user_id],
    queryFn: () => Api.listOrders(),
    enabled: !!session && (session.role === 'CUSTOMER' || session.role === 'ADMIN'),
    refetchInterval: 5000,
  });

  useEffect(() => {
    const addrs = addressesQuery.data;
    if (addrs && addrs.length > 0 && !selectedAddressId) {
      const def = addrs.find((a) => a.is_default) || addrs[0];
      setSelectedAddressId(def.id);
      setCustomAddress(def.full_address);
    }
  }, [addressesQuery.data, selectedAddressId]);

  // Live SSE tracking subscription
  useEffect(() => {
    if (!activeOrderId || !session?.token) {
      setTracking(null);
      return;
    }
    const base = API_BASE_URL || '';
    const url = `${base}/api/orders/${activeOrderId}/track?token=${encodeURIComponent(session.token)}`;
    const es = new EventSource(url);
    es.addEventListener('tracking', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as TrackingEvent;
        setTracking(data);
        qc.invalidateQueries({ queryKey: ['orders'] });
      } catch {
        // ignore parse error
      }
    });
    return () => es.close();
  }, [activeOrderId, session?.token, qc]);

  const activeOrder: Order | undefined = useMemo(
    () => ordersQuery.data?.find((o) => o.id === activeOrderId) || ordersQuery.data?.[0],
    [ordersQuery.data, activeOrderId]
  );

  useEffect(() => {
    if (!activeOrderId && ordersQuery.data && ordersQuery.data.length > 0) {
      setActiveOrderId(ordersQuery.data[0].id);
    }
  }, [ordersQuery.data, activeOrderId]);

  const favSet = useMemo(() => new Set(favoritesQuery.data || []), [favoritesQuery.data]);

  const filteredRestaurants = useMemo(() => {
    let list = (restaurantsQuery.data || []).filter((r) => !r.name.startsWith('Eval Kitchen'));
    if (cuisineFilter !== 'All') {
      list = list.filter((r) => r.cuisine.toLowerCase().includes(cuisineFilter.toLowerCase()));
    }
    if (pureVegOnly) list = list.filter((r) => r.pure_veg);
    if (favoritesOnly) list = list.filter((r) => favSet.has(r.id));
    if (sortBy === 'rating') list.sort((a, b) => Number(b.rating) - Number(a.rating));
    if (sortBy === 'speed') list.sort((a, b) => a.avg_prep_minutes - b.avg_prep_minutes);
    if (sortBy === 'fee') list.sort((a, b) => Number(a.delivery_fee) - Number(b.delivery_fee));
    return list;
  }, [restaurantsQuery.data, cuisineFilter, pureVegOnly, favoritesOnly, favSet, sortBy]);

  const filteredMenu = useMemo(() => {
    let items = [...(detailQuery.data?.menu || [])];
    if (menuVegOnly) items = items.filter((m) => m.is_veg);
    if (menuSearch.trim()) {
      const q = menuSearch.toLowerCase();
      items = items.filter((m) => m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q));
    }
    return items;
  }, [detailQuery.data?.menu, menuVegOnly, menuSearch]);

  const cartItemCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartSubtotal = cart.reduce((s, c) => s + Number(c.item.price) * c.qty, 0);
  const discountAmt = appliedCoupon ? Math.min(appliedCoupon.discount_amount, cartSubtotal) : 0;
  const grandTotal = Math.max(1, cartSubtotal - discountAmt);

  async function toggleFav(e: React.MouseEvent, restId: string) {
    e.stopPropagation();
    if (!session) {
      onRequireAuth();
      return;
    }
    try {
      const res = await Api.toggleFavorite(restId);
      qc.invalidateQueries({ queryKey: ['favorites'] });
      notify(res.favorite ? 'Added to favorites!' : 'Removed from favorites.');
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  function addToCart(rest: Restaurant, item: MenuItem) {
    if (!item.is_available) return;
    if (cartRest && cartRest.id !== rest.id) {
      setCart([{ item, qty: 1 }]);
      setCartRest(rest);
      setAppliedCoupon(null);
      notify(`Started a new cart from ${rest.name}.`);
      return;
    }
    setCartRest(rest);
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.item.id === item.id);
      if (idx >= 0) return prev.map((p, i) => (i === idx ? { ...p, qty: p.qty + 1 } : p));
      return [...prev, { item, qty: 1 }];
    });
  }

  function updateQty(itemId: string, delta: number) {
    setCart((prev) => {
      const next = prev.map((p) => (p.item.id === itemId ? { ...p, qty: p.qty + delta } : p)).filter((p) => p.qty > 0);
      if (next.length === 0) setAppliedCoupon(null);
      return next;
    });
  }

  async function applyCoupon(codeToTry?: string) {
    const code = (codeToTry ?? couponInput).trim().toUpperCase();
    if (!code) return;
    if (cartSubtotal <= 0) {
      setCouponInput(code);
      notify(`Coupon ${code} copied — add items to your cart to apply.`);
      return;
    }
    try {
      const res = await Api.validateCoupon(code, cartSubtotal);
      setAppliedCoupon({ code: res.code, discount_amount: Number(res.discount_amount), title: res.title });
      setCouponInput(res.code);
      notify(`Applied ${res.code} — you save ₹${Number(res.discount_amount).toFixed(0)}!`);
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function saveNewAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!session) {
      onRequireAuth();
      return;
    }
    try {
      const created = await Api.createAddress({
        label: newAddrLabel,
        full_address: newAddrText,
        landmark: newAddrLandmark,
        is_default: true,
      });
      await qc.invalidateQueries({ queryKey: ['addresses'] });
      setSelectedAddressId(created.id);
      setCustomAddress(created.full_address);
      setAddAddrOpen(false);
      setNewAddrText('');
      setNewAddrLandmark('');
      notify('Address saved!');
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function deleteAddr(id: string) {
    try {
      await Api.deleteAddress(id);
      qc.invalidateQueries({ queryKey: ['addresses'] });
      notify('Address removed.');
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function placeOrder(payImmediately: boolean) {
    if (!session) {
      onRequireAuth();
      return;
    }
    if (!cartRest || cart.length === 0) return;
    const addr = addressesQuery.data?.find((a) => a.id === selectedAddressId);
    setBusy(true);
    try {
      const idemKey = `ui-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const order = await Api.createOrder(
        {
          restaurant_id: cartRest.id,
          items: cart.map((c) => ({ menu_item_id: c.item.id, quantity: c.qty })),
          delivery_address: addr?.full_address || customAddress,
          delivery_lat: addr?.lat ?? cartRest.lat + 0.0085,
          delivery_lng: addr?.lng ?? cartRest.lng + 0.0072,
          coupon_code: appliedCoupon?.code,
          payment_method: paymentMethod,
        },
        idemKey
      );
      if (payImmediately) {
        await Api.simulatePayment(order.id);
        notify(`Order placed via ${paymentMethod} & signed webhook verified!`);
      } else {
        notify('Order placed unpaid (test payment-required gate).');
      }
      setCart([]);
      setCartRest(null);
      setAppliedCoupon(null);
      setCouponInput('');
      setCartOpen(false);
      setSelectedRestId(null);
      setActiveOrderId(order.id);
      setSection('orders');
      await qc.invalidateQueries({ queryKey: ['orders'] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function payOrder(orderId: string) {
    setBusy(true);
    try {
      await Api.simulatePayment(orderId);
      notify('Payment verified via HMAC-SHA256 webhook!');
      await qc.invalidateQueries({ queryKey: ['orders'] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder(orderId: string) {
    setBusy(true);
    try {
      await Api.updateOrderStatus(orderId, 'CANCELLED', 'Cancelled by customer');
      notify('Order cancelled.');
      await qc.invalidateQueries({ queryKey: ['orders'] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewOrder) return;
    setBusy(true);
    try {
      await Api.submitReview(reviewOrder.id, {
        restaurant_rating: restRating,
        rider_rating: riderRating,
        comment: reviewComment,
      });
      notify('Thanks for your rating! Restaurant score updated.');
      setReviewOrder(null);
      setReviewComment('');
      qc.invalidateQueries({ queryKey: ['restaurants'] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function sendSupport(e: React.FormEvent, preset?: string) {
    e.preventDefault();
    if (!session) {
      onRequireAuth();
      return;
    }
    const q = (preset ?? chatQuestion).trim();
    if (!q) return;
    setBusy(true);
    try {
      const resp = await Api.askSupport(q, activeOrder?.id);
      setChatHistory((prev) => [...prev, { q, resp }]);
      setChatQuestion('');
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    } finally {
      setBusy(false);
    }
  }

  const mapPins: MapPinData[] = [];
  const routePts: Array<[number, number]> = [];
  if (tracking) {
    mapPins.push({ id: 'rest', lat: tracking.restaurant_lat, lng: tracking.restaurant_lng, label: 'Restaurant', kind: 'restaurant' });
    mapPins.push({ id: 'cust', lat: tracking.delivery_lat, lng: tracking.delivery_lng, label: 'Your doorstep', kind: 'customer' });
    routePts.push([tracking.restaurant_lat, tracking.restaurant_lng]);
    if (tracking.rider_lat != null && tracking.rider_lng != null) {
      mapPins.push({ id: 'rider', lat: tracking.rider_lat, lng: tracking.rider_lng, label: `Rider (${tracking.rider_online ? 'Online' : 'Offline'})`, kind: 'rider' });
      routePts.push([tracking.rider_lat, tracking.rider_lng]);
    }
    routePts.push([tracking.delivery_lat, tracking.delivery_lng]);
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white border border-warm-border p-1 rounded-2xl shadow-soft">
          {([
            ['explore', 'Explore Food'],
            ['orders', `My Orders${ordersQuery.data?.length ? ` (${ordersQuery.data.length})` : ''}`],
            ['saved', 'Addresses & Saved'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setSection(id);
                if (id !== 'explore') setSelectedRestId(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                section === id ? 'bg-tomato-500 text-white shadow-sm' : 'text-warm-muted hover:text-warm-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-warm-ink hover:bg-black text-white text-xs font-bold shadow-soft transition"
        >
          <ShoppingBag className="w-4 h-4 text-tomato-400" />
          Cart {cartItemCount > 0 ? `(${cartItemCount}) · ₹${grandTotal.toFixed(0)}` : '(0)'}
        </button>
      </div>

      {/* ===================== EXPLORE SECTION ===================== */}
      {section === 'explore' && !selectedRestId && (
        <div className="space-y-6">
          {/* Zomato-style hero banner */}
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#b91c1c] via-[#e23744] to-[#f97316] text-white p-6 md:p-8 shadow-elevated">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-[11px] font-bold">
                <MapPin className="w-3.5 h-3.5" /> Delivering to HITEC City, Hyderabad
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
                Discover the best food &amp; drinks around you
              </h1>
              <div className="relative max-w-xl pt-1">
                <Search className="w-4 h-4 text-stone-500 absolute left-4 top-4.5 top-[18px]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search for biryani, pizza, dosa, waffles or restaurants..."
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white text-warm-ink placeholder:text-stone-400 text-sm font-medium shadow-lg focus:outline-none focus:ring-4 focus:ring-white/30"
                />
              </div>
            </div>
          </div>

          {/* Offers / Coupons strip */}
          {(couponsQuery.data?.length || 0) > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-base font-extrabold flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-tomato-500" /> Best Offers for You
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {couponsQuery.data!.map((c: Coupon) => (
                  <button
                    key={c.code}
                    onClick={() => applyCoupon(c.code)}
                    className="text-left rounded-2xl bg-white border border-dashed border-tomato-300 hover:border-tomato-500 hover:bg-tomato-50/40 p-3.5 shadow-soft transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold text-tomato-600 bg-tomato-50 px-2 py-0.5 rounded-lg">{c.code}</span>
                      <span className="text-[10px] font-bold text-emerald-700">TAP TO APPLY</span>
                    </div>
                    <div className="font-bold text-sm mt-1.5">{c.title}</div>
                    <div className="text-[11px] text-warm-muted">{c.description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* What's on your mind? Cuisine bubbles */}
          <div className="space-y-3">
            <h2 className="text-base font-extrabold">What&apos;s on your mind?</h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {CUISINE_BUBBLES.map((b) => {
                const active = cuisineFilter === b.label;
                return (
                  <button
                    key={b.label}
                    onClick={() => setCuisineFilter(b.label)}
                    className="flex flex-col items-center gap-1.5 shrink-0 group"
                  >
                    <div className={`w-20 h-20 rounded-full overflow-hidden border-[3px] transition ${
                      active ? 'border-tomato-500 scale-105 shadow-md' : 'border-transparent group-hover:border-tomato-200'
                    }`}>
                      <img src={b.img} alt={b.label} className="w-full h-full object-cover" />
                    </div>
                    <span className={`text-xs font-bold ${active ? 'text-tomato-600' : 'text-warm-ink'}`}>{b.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filters & Sort bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setPureVegOnly((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                  pureVegOnly ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-warm-border text-warm-ink hover:bg-stone-50'
                }`}
              >
                Pure Veg
              </button>
              <button
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1 transition ${
                  favoritesOnly ? 'bg-tomato-500 text-white border-tomato-500' : 'bg-white border-warm-border text-warm-ink hover:bg-stone-50'
                }`}
              >
                <Heart className="w-3.5 h-3.5" /> Favorites
              </button>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl bg-white border border-warm-border px-3 py-1.5 text-xs font-bold"
            >
              <option value="relevance">Sort: Relevance</option>
              <option value="rating">Sort: Rating (High → Low)</option>
              <option value="speed">Sort: Delivery Time</option>
              <option value="fee">Sort: Delivery Fee</option>
            </select>
          </div>

          {/* Restaurant grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredRestaurants.map((rest, idx) => (
              <motion.div
                key={rest.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                onClick={() => {
                  setSelectedRestId(rest.id);
                  setRestTab('menu');
                  setMenuSearch('');
                  setMenuVegOnly(false);
                }}
                className="group cursor-pointer rounded-3xl bg-white border border-warm-border overflow-hidden shadow-soft hover:shadow-elevated transition flex flex-col"
              >
                <div className="h-44 relative overflow-hidden bg-stone-100">
                  <img
                    src={rest.image_url}
                    alt={rest.name}
                    className={`w-full h-full object-cover group-hover:scale-105 transition duration-500 ${!rest.is_open ? 'grayscale opacity-70' : ''}`}
                  />
                  {rest.offer_badge && (
                    <span className="absolute top-3 left-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-extrabold shadow">
                      {rest.offer_badge}
                    </span>
                  )}
                  <button
                    onClick={(e) => toggleFav(e, rest.id)}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow hover:scale-110 transition"
                    title="Favorite"
                  >
                    <Heart className={`w-4 h-4 ${favSet.has(rest.id) ? 'fill-tomato-500 text-tomato-500' : 'text-stone-500'}`} />
                  </button>
                  {!rest.is_open && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white font-extrabold text-xs tracking-wider">
                      CURRENTLY CLOSED
                    </div>
                  )}
                  <div className="absolute bottom-2.5 right-2.5 bg-white/95 px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1 shadow">
                    <Clock className="w-3 h-3 text-warm-muted" /> {rest.avg_prep_minutes} min
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-extrabold text-sm text-warm-ink leading-snug line-clamp-1">{rest.name}</h3>
                      <span className="shrink-0 inline-flex items-center gap-0.5 bg-emerald-600 text-white px-1.5 py-0.5 rounded-md text-[11px] font-bold">
                        {Number(rest.rating).toFixed(1)} <Star className="w-2.5 h-2.5 fill-white" />
                      </span>
                    </div>
                    <p className="text-xs text-warm-muted mt-0.5 line-clamp-1">{rest.cuisine}</p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-warm-muted pt-2 border-t border-warm-border">
                    <span>₹{Number(rest.delivery_fee).toFixed(0)} delivery</span>
                    {rest.pure_veg && <span className="text-emerald-700 font-bold">Pure Veg</span>}
                    {!rest.pure_veg && (rest.review_count ?? 0) > 0 && <span>{rest.review_count} reviews</span>}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ===================== RESTAURANT DETAIL ===================== */}
      {section === 'explore' && selectedRestId && detailQuery.data && (
        <div className="space-y-5">
          <button
            onClick={() => setSelectedRestId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-warm-muted hover:text-warm-ink"
          >
            <ArrowLeft className="w-4 h-4" /> Back to restaurants
          </button>

          <div className="rounded-3xl bg-white border border-warm-border overflow-hidden shadow-soft">
            <div className="h-52 relative">
              <img src={detailQuery.data.restaurant.image_url} alt={detailQuery.data.restaurant.name} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
                <div>
                  {detailQuery.data.restaurant.offer_badge && (
                    <span className="inline-block mb-1.5 px-2.5 py-0.5 rounded-full bg-tomato-500 text-[10px] font-extrabold">
                      {detailQuery.data.restaurant.offer_badge}
                    </span>
                  )}
                  <h2 className="text-2xl md:text-3xl font-extrabold">{detailQuery.data.restaurant.name}</h2>
                  <p className="text-xs text-white/90">{detailQuery.data.restaurant.cuisine} · {detailQuery.data.restaurant.address}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-xl bg-emerald-600 font-extrabold text-sm inline-flex items-center gap-1">
                    {Number(detailQuery.data.restaurant.rating).toFixed(1)} <Star className="w-3.5 h-3.5 fill-white" />
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-t border-warm-border">
              <div className="flex gap-2">
                {(['menu', 'reviews'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setRestTab(t)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                      restTab === t ? 'bg-warm-ink text-white' : 'text-warm-muted hover:bg-stone-100'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {restTab === 'menu' && (
                <div className="flex gap-2 items-center">
                  <button
                    onClick={() => setMenuVegOnly((v) => !v)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                      menuVegOnly ? 'bg-emerald-600 text-white border-emerald-600' : 'border-warm-border'
                    }`}
                  >
                    Veg Only
                  </button>
                  <input
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="Search menu..."
                    className="rounded-xl border border-warm-border px-3 py-1.5 text-xs w-40"
                  />
                </div>
              )}
            </div>
          </div>

          {restTab === 'menu' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMenu.map((item) => {
                const inCart = cart.find((c) => c.item.id === item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl bg-white border border-warm-border p-4 shadow-soft flex gap-3 justify-between ${
                      !item.is_available ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-sm border ${item.is_veg ? 'border-emerald-600 bg-emerald-500' : 'border-tomato-600 bg-tomato-500'}`} />
                        <span className="text-[10px] font-bold uppercase text-warm-muted">{item.category}</span>
                      </div>
                      <h4 className="font-bold text-sm mt-1">{item.name}</h4>
                      <p className="text-xs text-warm-muted mt-1 line-clamp-2">{item.description}</p>
                      <p className="text-sm font-extrabold mt-2">₹{Number(item.price).toFixed(2)}</p>
                    </div>
                    <div className="flex flex-col items-end justify-between shrink-0">
                      {item.image_url && (
                        <img src={item.image_url} alt={item.name} className="w-24 h-24 rounded-2xl object-cover bg-stone-100" />
                      )}
                      {!item.is_available ? (
                        <span className="mt-2 px-3 py-1 rounded-full bg-stone-200 text-stone-600 text-[11px] font-bold">Sold Out</span>
                      ) : inCart ? (
                        <div className="mt-2 flex items-center gap-2 rounded-full bg-tomato-500 text-white px-2.5 py-1 text-xs font-bold shadow">
                          <button onClick={() => updateQty(item.id, -1)}><Minus className="w-3.5 h-3.5" /></button>
                          <span>{inCart.qty}</span>
                          <button onClick={() => updateQty(item.id, 1)}><Plus className="w-3.5 h-3.5" /></button>
                        </div>
                      ) : (
                        <button
                          onClick={() => addToCart(detailQuery.data!.restaurant, item)}
                          className="mt-2 px-4 py-1.5 rounded-full bg-tomato-50 hover:bg-tomato-500 hover:text-white text-tomato-600 text-xs font-extrabold border border-tomato-200 transition"
                        >
                          ADD +
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {(reviewsQuery.data?.length || 0) === 0 ? (
                <div className="rounded-3xl bg-white border border-warm-border p-10 text-center text-sm text-warm-muted">
                  No reviews yet — be the first to rate after your delivery!
                </div>
              ) : (
                reviewsQuery.data!.map((rev) => (
                  <div key={rev.id} className="rounded-2xl bg-white border border-warm-border p-4 shadow-soft">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{rev.customer_name}</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-0.5">
                        {rev.restaurant_rating} <Star className="w-3 h-3 fill-white" />
                      </span>
                    </div>
                    {rev.comment && <p className="text-xs text-warm-ink mt-1.5">{rev.comment}</p>}
                    <p className="text-[10px] text-warm-muted mt-1">{new Date(rev.created_at).toLocaleString()}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== MY ORDERS & LIVE TRACKING ===================== */}
      {section === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-lg font-extrabold">Your Orders</h2>
            {!session ? (
              <div className="rounded-3xl bg-white border border-warm-border p-8 text-center space-y-3">
                <p className="text-sm text-warm-muted">Sign in to view and track your orders.</p>
                <button onClick={onRequireAuth} className="px-4 py-2 rounded-xl bg-tomato-500 text-white text-xs font-bold">Sign In</button>
              </div>
            ) : (ordersQuery.data?.length || 0) === 0 ? (
              <div className="rounded-3xl bg-white border border-warm-border p-8 text-center text-sm text-warm-muted">
                No orders yet — explore restaurants and place your first feast!
              </div>
            ) : (
              ordersQuery.data!.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setActiveOrderId(o.id)}
                  className={`w-full text-left rounded-2xl bg-white border p-4 shadow-soft transition space-y-2 ${
                    activeOrder?.id === o.id ? 'border-tomato-500 ring-2 ring-tomato-100' : 'border-warm-border hover:bg-stone-50'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-sm">{o.restaurant_name}</div>
                      <div className="text-[11px] text-warm-muted font-mono">#{o.id.slice(0, 8)} · {o.payment_method || 'UPI'}</div>
                    </div>
                    <StatusBadge value={o.status} />
                  </div>
                  <div className="flex justify-between items-center text-xs pt-2 border-t border-warm-border">
                    <span className="text-warm-muted">{o.items.length} item(s){o.coupon_code ? ` · ${o.coupon_code}` : ''}</span>
                    <span className="font-extrabold text-warm-ink">₹{Number(o.total).toFixed(2)}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {activeOrder && (
              <>
                <RouteProgressCard
                  status={tracking?.status || activeOrder.status}
                  restaurantName={activeOrder.restaurant_name}
                  deliveryAddress={activeOrder.delivery_address}
                  etaMinutes={tracking ? tracking.eta_minutes : Math.ceil(activeOrder.eta_seconds / 60)}
                  distanceKm={tracking ? tracking.distance_remaining_km : activeOrder.distance_km}
                  riderAssigned={!!(tracking?.rider_id || activeOrder.rider_id)}
                  riderOnline={tracking?.rider_online}
                />

                <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge value={activeOrder.payment_status} />
                    {activeOrder.coupon_code && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        Saved ₹{Number(activeOrder.discount_amount || 0).toFixed(0)} ({activeOrder.coupon_code})
                      </span>
                    )}
                    <button
                      onClick={() => setShowRealMap((v) => !v)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-bold"
                    >
                      <Map className="w-3.5 h-3.5" /> {showRealMap ? 'Hide Map' : 'Show Live Map'}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    {activeOrder.payment_status !== 'SUCCEEDED' && activeOrder.status === 'PLACED' && (
                      <button
                        disabled={busy}
                        onClick={() => payOrder(activeOrder.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay ₹{Number(activeOrder.total).toFixed(0)}
                      </button>
                    )}
                    {(activeOrder.status === 'PLACED' || activeOrder.status === 'ACCEPTED') && (
                      <button
                        disabled={busy}
                        onClick={() => cancelOrder(activeOrder.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    )}
                    {activeOrder.status === 'DELIVERED' && (
                      <button
                        onClick={() => {
                          setReviewOrder(activeOrder);
                          setRestRating(5);
                          setRiderRating(5);
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                      >
                        <Star className="w-3.5 h-3.5 fill-white" /> Rate Order
                      </button>
                    )}
                  </div>
                </div>

                {showRealMap && (
                  <LiveMap
                    center={[activeOrder.restaurant_lat, activeOrder.restaurant_lng]}
                    pins={mapPins}
                    routePoints={routePts}
                    heightClass="h-64"
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================== SAVED ADDRESSES & FAVORITES ===================== */}
      {section === 'saved' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold">Saved Delivery Addresses</h3>
              <button
                onClick={() => (session ? setAddAddrOpen(true) : onRequireAuth())}
                className="px-3 py-1.5 rounded-xl bg-tomato-500 text-white text-xs font-bold"
              >
                + Add Address
              </button>
            </div>
            {(addressesQuery.data?.length || 0) === 0 ? (
              <p className="text-xs text-warm-muted py-6 text-center">No saved addresses yet.</p>
            ) : (
              addressesQuery.data!.map((a) => (
                <div key={a.id} className="rounded-2xl border border-warm-border p-4 flex justify-between items-start gap-3">
                  <div className="flex gap-3">
                    <div className="w-9 h-9 rounded-xl bg-tomato-50 text-tomato-600 flex items-center justify-center shrink-0">
                      {a.label.toLowerCase() === 'work' ? <Briefcase className="w-4 h-4" /> : <Home className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="font-bold text-sm flex items-center gap-2">
                        {a.label}
                        {a.is_default && <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">Default</span>}
                      </div>
                      <p className="text-xs text-warm-muted">{a.full_address}</p>
                    </div>
                  </div>
                  <button onClick={() => deleteAddr(a.id)} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-3">
            <h3 className="font-extrabold">Favorite Restaurants</h3>
            {(restaurantsQuery.data || []).filter((r) => favSet.has(r.id)).length === 0 ? (
              <p className="text-xs text-warm-muted py-6 text-center">Tap the heart icon on any restaurant to save it here.</p>
            ) : (
              (restaurantsQuery.data || [])
                .filter((r) => favSet.has(r.id))
                .map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      setSelectedRestId(r.id);
                      setSection('explore');
                    }}
                    className="w-full text-left rounded-2xl border border-warm-border p-3 flex items-center gap-3 hover:bg-warm-bg"
                  >
                    <img src={r.image_url} alt={r.name} className="w-14 h-14 rounded-xl object-cover" />
                    <div className="flex-1">
                      <div className="font-bold text-sm">{r.name}</div>
                      <div className="text-xs text-warm-muted">{r.cuisine}</div>
                    </div>
                    <span className="text-xs font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-md">{Number(r.rating).toFixed(1)}</span>
                  </button>
                ))
            )}
          </div>
        </div>
      )}

      {/* Floating Cart Bar */}
      {cartItemCount > 0 && !cartOpen && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => setCartOpen(true)}
            className="flex items-center gap-4 px-6 py-3.5 rounded-2xl bg-tomato-500 hover:bg-tomato-600 text-white font-extrabold text-sm shadow-elevated transition"
          >
            <span>{cartItemCount} item{cartItemCount > 1 ? 's' : ''} · ₹{grandTotal.toFixed(0)}</span>
            <span className="pl-3 border-l border-white/30">View Cart →</span>
          </button>
        </div>
      )}

      {/* Floating AI Support Button */}
      <button
        onClick={() => setChatOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-30 w-13 h-13 p-3.5 rounded-full bg-warm-ink hover:bg-black text-white shadow-elevated flex items-center justify-center"
        title="Grounded AI Support"
      >
        <MessageSquare className="w-5 h-5" />
      </button>

      {/* AI Support Popup */}
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-20 right-5 z-40 w-[340px] rounded-3xl bg-white border border-warm-border shadow-elevated p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-extrabold text-sm">
                <Sparkles className="w-4 h-4 text-tomato-500" /> Tomato AI Support
                <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5">
                  <ShieldCheck className="w-3 h-3" /> Grounded
                </span>
              </div>
              <button onClick={() => setChatOpen(false)}><X className="w-4 h-4 text-warm-muted" /></button>
            </div>
            <div className="flex gap-1.5">
              {['Where is my order?', 'Why is it late?'].map((preset) => (
                <button
                  key={preset}
                  onClick={(e) => sendSupport(e, preset)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-warm-bg border border-warm-border font-semibold hover:bg-tomato-50"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {chatHistory.map((item, i) => (
                <div key={i} className="space-y-1">
                  <div className="ml-8 rounded-2xl bg-warm-ink text-white px-3 py-2 text-xs">{item.q}</div>
                  <div className="mr-4 rounded-2xl bg-warm-bg border border-warm-border px-3 py-2 text-xs">
                    <p>{item.resp.answer}</p>
                    <p className="text-[10px] text-warm-muted mt-1">{item.resp.mode} · {item.resp.delay_reason}</p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendSupport} className="flex gap-2">
              <input
                value={chatQuestion}
                onChange={(e) => setChatQuestion(e.target.value)}
                placeholder="Ask about your order..."
                className="flex-1 rounded-xl border border-warm-border px-3 py-2 text-xs"
              />
              <button disabled={busy} type="submit" className="p-2 rounded-xl bg-tomato-500 text-white">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Over Cart & Checkout Drawer */}
      <AnimatePresence>
        {cartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
            <motion.div
              initial={{ x: 420 }}
              animate={{ x: 0 }}
              exit={{ x: 420 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="w-full max-w-md bg-white h-full overflow-y-auto p-6 shadow-2xl flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold">Your Cart</h2>
                  {cartRest && <p className="text-xs text-warm-muted">{cartRest.name}</p>}
                </div>
                <button onClick={() => setCartOpen(false)} className="p-1.5 rounded-full hover:bg-stone-100"><X className="w-5 h-5" /></button>
              </div>

              {cart.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-warm-muted gap-2">
                  <ShoppingBag className="w-10 h-10 opacity-30" />
                  <p className="text-sm font-medium">Your cart is empty.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((c) => (
                      <div key={c.item.id} className="flex items-center justify-between text-sm">
                        <div>
                          <div className="font-bold">{c.item.name}</div>
                          <div className="text-xs text-warm-muted">₹{Number(c.item.price).toFixed(2)} × {c.qty}</div>
                        </div>
                        <div className="flex items-center gap-2 rounded-full bg-tomato-50 border border-tomato-200 px-2 py-1 text-xs font-bold text-tomato-700">
                          <button onClick={() => updateQty(c.item.id, -1)}><Minus className="w-3 h-3" /></button>
                          <span>{c.qty}</span>
                          <button onClick={() => updateQty(c.item.id, 1)}><Plus className="w-3 h-3" /></button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon input */}
                  <div className="rounded-2xl bg-warm-bg border border-warm-border p-3 space-y-2">
                    <div className="flex gap-2">
                      <input
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Promo code (e.g. TOMATO50)"
                        className="flex-1 rounded-xl border border-warm-border bg-white px-3 py-2 text-xs font-mono uppercase"
                      />
                      <button onClick={() => applyCoupon()} className="px-3.5 py-2 rounded-xl bg-warm-ink text-white text-xs font-bold">
                        Apply
                      </button>
                    </div>
                    {appliedCoupon && (
                      <div className="flex items-center justify-between text-xs text-emerald-700 font-bold">
                        <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {appliedCoupon.code} (-₹{discountAmt.toFixed(0)})</span>
                        <button onClick={() => setAppliedCoupon(null)} className="text-rose-500">Remove</button>
                      </div>
                    )}
                  </div>

                  {/* Address selector */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-tomato-500" /> Delivery Address</span>
                      {session && <button onClick={() => setAddAddrOpen(true)} className="text-tomato-600">+ Add new</button>}
                    </div>
                    {(addressesQuery.data?.length || 0) > 0 ? (
                      <select
                        value={selectedAddressId || ''}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                        className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs bg-white"
                      >
                        {addressesQuery.data!.map((a) => (
                          <option key={a.id} value={a.id}>{a.label}: {a.full_address}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={customAddress}
                        onChange={(e) => setCustomAddress(e.target.value)}
                        className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs"
                      />
                    )}
                  </div>

                  {/* Payment Method Selector */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold">Payment Option (Mock Checkout → Real Signed Webhook)</div>
                    <div className="grid grid-cols-2 gap-2">
                      {PAYMENT_METHODS.map((pm) => (
                        <button
                          key={pm.id}
                          onClick={() => setPaymentMethod(pm.id)}
                          className={`text-left rounded-xl border p-2.5 transition ${
                            paymentMethod === pm.id ? 'border-tomato-500 bg-tomato-50/50' : 'border-warm-border'
                          }`}
                        >
                          <div className="text-[11px] font-extrabold">{pm.label}</div>
                          <div className="text-[10px] text-warm-muted">{pm.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bill summary */}
                  <div className="rounded-2xl bg-warm-bg border border-warm-border p-4 text-xs space-y-1.5 mt-auto">
                    <div className="flex justify-between"><span>Item Total</span><span>₹{cartSubtotal.toFixed(2)}</span></div>
                    {discountAmt > 0 && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Coupon Discount ({appliedCoupon?.code})</span><span>-₹{discountAmt.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-warm-muted"><span>Delivery Fee (Waived Demo)</span><span className="text-emerald-700 font-semibold">FREE</span></div>
                    <div className="flex justify-between font-extrabold text-base pt-2 border-t border-warm-border">
                      <span>To Pay</span><span>₹{grandTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    disabled={busy}
                    onClick={() => placeOrder(true)}
                    className="w-full py-3 rounded-2xl bg-tomato-500 hover:bg-tomato-600 text-white font-extrabold text-sm shadow transition flex items-center justify-center gap-2"
                  >
                    {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
                    Pay ₹{grandTotal.toFixed(0)} &amp; Place Order
                  </button>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Address Modal */}
      {addAddrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveNewAddress} className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-3 shadow-elevated">
            <h3 className="font-extrabold text-lg">Save New Address</h3>
            <div className="flex gap-2">
              {['Home', 'Work', 'Other'].map((lbl) => (
                <button
                  type="button"
                  key={lbl}
                  onClick={() => setNewAddrLabel(lbl)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${newAddrLabel === lbl ? 'bg-tomato-500 text-white border-tomato-500' : 'border-warm-border'}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <input required value={newAddrText} onChange={(e) => setNewAddrText(e.target.value)} placeholder="Full address" className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs" />
            <input value={newAddrLandmark} onChange={(e) => setNewAddrLandmark(e.target.value)} placeholder="Landmark (optional)" className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs" />
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setAddAddrOpen(false)} className="px-4 py-2 rounded-xl border border-warm-border text-xs font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-tomato-500 text-white text-xs font-bold">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Rate Order Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitReview} className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-elevated">
            <h3 className="font-extrabold text-lg">Rate {reviewOrder.restaurant_name}</h3>
            <div>
              <p className="text-xs font-bold mb-1">Food Quality</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} onClick={() => setRestRating(n)}>
                    <Star className={`w-7 h-7 ${n <= restRating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold mb-1">Delivery Partner</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} onClick={() => setRiderRating(n)}>
                    <Star className={`w-7 h-7 ${n <= riderRating ? 'fill-emerald-500 text-emerald-500' : 'text-stone-300'}`} />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              rows={3}
              placeholder="Share what you loved..."
              className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs"
            />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setReviewOrder(null)} className="px-4 py-2 rounded-xl border border-warm-border text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-tomato-500 text-white text-xs font-bold">Submit Rating</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
