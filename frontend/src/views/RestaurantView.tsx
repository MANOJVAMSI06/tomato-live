import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { ChefHat, CheckCircle2, Flame, Clock, XCircle, Plus, Trash2, Power, Star, TrendingUp } from 'lucide-react';
import { Api, extractErrorMessage } from '../api';
import type { AuthSession, MenuItem, Order } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export function RestaurantView({
  session,
  notify,
}: {
  session: AuthSession;
  notify: (m: string, t?: 'ok' | 'err') => void;
}) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'kitchen' | 'menu' | 'analytics'>('kitchen');
  const [newDish, setNewDish] = useState({ name: '', description: '', category: 'Mains', price: '249', is_veg: true });

  const restaurantId = session.actor_id || '';

  const ordersQuery = useQuery({
    queryKey: ['orders', session.user_id],
    queryFn: () => Api.listOrders(),
    refetchInterval: 3000,
  });

  const detailQuery = useQuery({
    queryKey: ['restaurant', restaurantId],
    queryFn: () => Api.getRestaurant(restaurantId),
    enabled: !!restaurantId,
  });

  const analyticsQuery = useQuery({
    queryKey: ['rest-analytics', restaurantId],
    queryFn: () => Api.getRestaurantAnalytics(restaurantId),
    enabled: !!restaurantId,
    refetchInterval: 6000,
  });

  const reviewsQuery = useQuery({
    queryKey: ['reviews', restaurantId],
    queryFn: () => Api.listRestaurantReviews(restaurantId),
    enabled: !!restaurantId && tab === 'analytics',
  });

  const orders = ordersQuery.data || [];
  const placed = orders.filter((o) => o.status === 'PLACED');
  const preparing = orders.filter((o) => o.status === 'ACCEPTED');
  const readyOrDone = orders.filter((o) => o.status === 'READY' || o.status === 'PICKED_UP' || o.status === 'DELIVERED');
  const rest = detailQuery.data?.restaurant;

  async function transition(orderId: string, status: string, reason?: string) {
    try {
      await Api.updateOrderStatus(orderId, status, reason);
      notify(status === 'READY' ? 'Marked READY — async dispatch worker notified!' : `Order moved to ${status}.`);
      await Promise.all([qc.invalidateQueries({ queryKey: ['orders'] }), qc.invalidateQueries({ queryKey: ['rest-analytics'] })]);
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function toggleOpen() {
    if (!rest) return;
    try {
      await Api.toggleRestaurantOpen(restaurantId, !rest.is_open);
      notify(!rest.is_open ? 'Kitchen is now OPEN and accepting orders!' : 'Kitchen paused (Closed).');
      qc.invalidateQueries({ queryKey: ['restaurant', restaurantId] });
      qc.invalidateQueries({ queryKey: ['restaurants'] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function addDish(e: React.FormEvent) {
    e.preventDefault();
    try {
      await Api.addMenuItem(restaurantId, {
        name: newDish.name,
        description: newDish.description,
        category: newDish.category,
        price: Number(newDish.price),
        is_veg: newDish.is_veg,
      });
      setNewDish({ name: '', description: '', category: 'Mains', price: '249', is_veg: true });
      notify('New dish added to live menu!');
      qc.invalidateQueries({ queryKey: ['restaurant', restaurantId] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function toggleDishAvailability(item: MenuItem) {
    try {
      await Api.updateMenuItem(restaurantId, item.id, { is_available: !item.is_available });
      notify(`${item.name} marked ${!item.is_available ? 'In Stock' : 'Sold Out'}.`);
      qc.invalidateQueries({ queryKey: ['restaurant', restaurantId] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function deleteDish(itemId: string) {
    try {
      await Api.deleteMenuItem(restaurantId, itemId);
      notify('Dish deleted.');
      qc.invalidateQueries({ queryKey: ['restaurant', restaurantId] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  function OrderCard({ order }: { order: Order }) {
    return (
      <div className="rounded-2xl bg-white border border-warm-border p-4 shadow-soft space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold">#{order.id.slice(0, 8)}</span>
          <div className="flex gap-1.5">
            <StatusBadge value={order.payment_status} />
            <StatusBadge value={order.status} />
          </div>
        </div>
        <div className="text-xs text-warm-muted space-y-0.5">
          {order.items.map((it, idx) => (
            <div key={idx} className="flex justify-between">
              <span>{it.quantity}× {it.name}</span>
              <span className="font-medium text-warm-ink">₹{(Number(it.unit_price) * it.quantity).toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-warm-border">
          <span className="font-extrabold text-sm">₹{Number(order.total).toFixed(2)}</span>
          <div className="flex gap-1.5">
            {order.status === 'PLACED' && (
              <>
                <button onClick={() => transition(order.id, 'ACCEPTED')} className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                  Accept
                </button>
                <button onClick={() => transition(order.id, 'CANCELLED', 'Kitchen unavailable')} className="px-2.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold">
                  <XCircle className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            {order.status === 'ACCEPTED' && (
              <button onClick={() => transition(order.id, 'READY')} className="px-3 py-1.5 rounded-xl bg-tomato-500 hover:bg-tomato-600 text-white text-xs font-bold inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" /> Mark Ready
              </button>
            )}
          </div>
        </div>
        {order.rider_id && (
          <p className="text-[11px] text-emerald-700 font-semibold">Rider assigned ({order.rider_id.slice(0, 8)}){order.is_batched ? ' · Batched' : ''}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-warm-border p-6 shadow-soft flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-tomato-50 text-tomato-600 flex items-center justify-center">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">{rest?.name || 'Restaurant Partner Hub'}</h1>
            <p className="text-xs text-warm-muted">
              ₹{Number(analyticsQuery.data?.total_revenue ?? 0).toFixed(0)} revenue · {analyticsQuery.data?.total_orders ?? 0} orders · ★ {Number(rest?.rating ?? 4.5).toFixed(1)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <button
            onClick={toggleOpen}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              rest?.is_open ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-stone-700 text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" /> {rest?.is_open ? 'Kitchen Open' : 'Kitchen Closed'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 bg-white border border-warm-border p-1 rounded-2xl w-fit shadow-soft">
        {([
          ['kitchen', 'Live Kitchen Board'],
          ['menu', `Menu Manager (${detailQuery.data?.menu.length ?? 0})`],
          ['analytics', 'Analytics & Reviews'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === id ? 'bg-tomato-500 text-white' : 'text-warm-muted hover:text-warm-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'kitchen' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-amber-700"><Clock className="w-4 h-4" /> Incoming ({placed.length})</h3>
            {placed.length === 0 ? <div className="rounded-2xl border border-dashed border-warm-border p-6 text-center text-xs text-warm-muted">No new orders waiting.</div> : placed.map((o) => <OrderCard key={o.id} order={o} />)}
          </div>
          <div className="space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-blue-700"><Flame className="w-4 h-4" /> Preparing ({preparing.length})</h3>
            {preparing.length === 0 ? <div className="rounded-2xl border border-dashed border-warm-border p-6 text-center text-xs text-warm-muted">Kitchen queue is clear.</div> : preparing.map((o) => <OrderCard key={o.id} order={o} />)}
          </div>
          <div className="space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Ready &amp; Dispatched ({readyOrDone.length})</h3>
            {readyOrDone.length === 0 ? <div className="rounded-2xl border border-dashed border-warm-border p-6 text-center text-xs text-warm-muted">Dispatched orders appear here.</div> : readyOrDone.map((o) => <OrderCard key={o.id} order={o} />)}
          </div>
        </div>
      )}

      {tab === 'menu' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={addDish} className="lg:col-span-4 rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-3 h-fit">
            <h3 className="font-extrabold flex items-center gap-1.5"><Plus className="w-4 h-4 text-tomato-500" /> Add New Dish</h3>
            <input required value={newDish.name} onChange={(e) => setNewDish({ ...newDish, name: e.target.value })} placeholder="Dish name" className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs" />
            <textarea value={newDish.description} onChange={(e) => setNewDish({ ...newDish, description: e.target.value })} placeholder="Short appetizing description" rows={2} className="w-full rounded-xl border border-warm-border px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input value={newDish.category} onChange={(e) => setNewDish({ ...newDish, category: e.target.value })} placeholder="Category" className="rounded-xl border border-warm-border px-3 py-2 text-xs" />
              <input required type="number" min="1" value={newDish.price} onChange={(e) => setNewDish({ ...newDish, price: e.target.value })} placeholder="Price ₹" className="rounded-xl border border-warm-border px-3 py-2 text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={newDish.is_veg} onChange={(e) => setNewDish({ ...newDish, is_veg: e.target.checked })} />
              Vegetarian dish
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-tomato-500 hover:bg-tomato-600 text-white font-bold text-xs">
              Publish to Live Menu
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(detailQuery.data?.menu || []).map((item) => (
              <div key={item.id} className="rounded-2xl bg-white border border-warm-border p-4 shadow-soft flex justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-sm border ${item.is_veg ? 'border-emerald-600 bg-emerald-500' : 'border-tomato-600 bg-tomato-500'}`} />
                    <span className="text-[10px] font-bold uppercase text-warm-muted">{item.category}</span>
                  </div>
                  <h4 className="font-bold text-sm mt-0.5">{item.name}</h4>
                  <p className="font-extrabold text-sm mt-1">₹{Number(item.price).toFixed(2)}</p>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => toggleDishAvailability(item)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        item.is_available ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {item.is_available ? 'In Stock' : 'Sold Out'}
                    </button>
                    <button onClick={() => deleteDish(item.id)} className="p-1 rounded-lg text-rose-500 hover:bg-rose-50">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {item.image_url && <img src={item.image_url} alt={item.name} className="w-20 h-20 rounded-xl object-cover bg-stone-100 shrink-0" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Revenue', `₹${Number(analyticsQuery.data?.total_revenue ?? 0).toFixed(0)}`],
                ['Today Orders', analyticsQuery.data?.today_orders ?? 0],
                ['Avg Order', `₹${Number(analyticsQuery.data?.avg_order_value ?? 0).toFixed(0)}`],
                ['Delivered', analyticsQuery.data?.delivered_orders ?? 0],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-2xl bg-white border border-warm-border p-4 shadow-soft">
                  <div className="text-[11px] font-semibold text-warm-muted uppercase">{label}</div>
                  <div className="text-xl font-extrabold mt-1">{val}</div>
                </div>
              ))}
            </div>

            <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft">
              <h3 className="font-bold text-sm mb-3 flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-tomato-500" /> Top Selling Dishes</h3>
              {(analyticsQuery.data?.top_dishes?.length || 0) === 0 ? (
                <p className="text-xs text-warm-muted py-10 text-center">Orders will populate your bestseller chart here.</p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsQuery.data!.top_dishes}>
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="orders" fill="#e23744" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-3">
            <h3 className="font-bold text-sm">Customer Reviews</h3>
            {(reviewsQuery.data?.length || 0) === 0 ? (
              <p className="text-xs text-warm-muted py-10 text-center">No customer reviews yet.</p>
            ) : (
              reviewsQuery.data!.map((rev) => (
                <div key={rev.id} className="rounded-2xl bg-warm-bg border border-warm-border p-3 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>{rev.customer_name}</span>
                    <span className="text-emerald-700 inline-flex items-center gap-0.5">{rev.restaurant_rating} <Star className="w-3 h-3 fill-emerald-600" /></span>
                  </div>
                  {rev.comment && <p className="text-warm-ink mt-1">{rev.comment}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
