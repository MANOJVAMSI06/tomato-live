import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bike, Navigation, Power, Timer, CheckCircle2, Package, Wallet, Star } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Api, extractErrorMessage } from '../api';
import type { AuthSession } from '../types';
import { LiveMap, type MapPin } from '../components/LiveMap';
import { StatusBadge } from '../components/StatusBadge';

export function RiderView({
  session,
  notify,
}: {
  session: AuthSession;
  notify: (m: string, t?: 'ok' | 'err') => void;
}) {
  const qc = useQueryClient();
  const riderId = session.actor_id || '';
  const [tab, setTab] = useState<'duty' | 'earnings'>('duty');
  const [simulatingGps, setSimulatingGps] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const profileQuery = useQuery({
    queryKey: ['rider-profile', riderId],
    queryFn: () => Api.getRiderProfile(riderId),
    enabled: !!riderId,
    refetchInterval: 3000,
  });

  const offersQuery = useQuery({
    queryKey: ['rider-offers', riderId],
    queryFn: () => Api.getRiderOffers(riderId),
    enabled: !!riderId,
    refetchInterval: 2000,
  });

  const earningsQuery = useQuery({
    queryKey: ['rider-earnings', riderId],
    queryFn: () => Api.getRiderEarnings(riderId),
    enabled: !!riderId,
    refetchInterval: 8000,
  });

  useEffect(() => {
    if (!simulatingGps || !riderId) return;
    let lat = profileQuery.data?.lat ?? 17.4491;
    let lng = profileQuery.data?.lng ?? 78.3902;
    const ping = async () => {
      lat += (Math.random() - 0.48) * 0.0012;
      lng += (Math.random() - 0.48) * 0.0012;
      try {
        await Api.pingRiderLocation(riderId, Number(lat.toFixed(6)), Number(lng.toFixed(6)), true);
        qc.invalidateQueries({ queryKey: ['rider-profile', riderId] });
      } catch {
        // silent
      }
    };
    ping();
    const id = setInterval(ping, 5000);
    return () => clearInterval(id);
  }, [simulatingGps, riderId, qc]);

  const profile = profileQuery.data;
  const offers = offersQuery.data?.offers || [];
  const earn = earningsQuery.data;

  async function toggleOnline() {
    if (!profile) return;
    try {
      await Api.setRiderOnline(riderId, !profile.online);
      notify(profile.online ? 'You are now offline.' : 'On duty! Ready for dispatch offers.');
      await qc.invalidateQueries({ queryKey: ['rider-profile', riderId] });
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  async function acceptOffer(offerId: string) {
    try {
      await Api.acceptOffer(riderId, offerId);
      notify('Offer accepted atomically! Head to restaurant for pickup.');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['rider-offers', riderId] }),
        qc.invalidateQueries({ queryKey: ['rider-profile', riderId] }),
      ]);
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
      qc.invalidateQueries({ queryKey: ['rider-offers', riderId] });
    }
  }

  async function advanceOrder(orderId: string, status: 'PICKED_UP' | 'DELIVERED') {
    try {
      await Api.updateOrderStatus(orderId, status);
      notify(status === 'DELIVERED' ? 'Delivered! Payout credited to Earnings.' : 'Pickup confirmed!');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['rider-profile', riderId] }),
        qc.invalidateQueries({ queryKey: ['rider-earnings', riderId] }),
      ]);
    } catch (err) {
      notify(extractErrorMessage(err), 'err');
    }
  }

  const pins: MapPin[] = [];
  if (profile) {
    pins.push({ id: profile.id, lat: profile.lat, lng: profile.lng, label: `${profile.name} (You)`, kind: 'rider' });
    for (const d of profile.active_deliveries) {
      pins.push({ id: d.id, lat: d.delivery_lat, lng: d.delivery_lng, label: `Drop #${d.id.slice(0, 6)}`, kind: 'customer' });
    }
  }

  const chartData = (earn?.trip_history || []).slice(0, 10).reverse().map((t, i) => ({
    trip: `#${i + 1}`,
    pay: Number(t.total_pay),
  }));

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-warm-border p-6 shadow-soft flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Bike className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">{profile?.name || 'Delivery Partner Hub'}</h1>
            <p className="text-xs text-warm-muted">
              Capacity: <b>{profile?.active_orders ?? 0}/{profile?.capacity ?? 2}</b> · Earned: <b>₹{Number(earn?.total_earnings ?? 0).toFixed(0)}</b> · ★ {earn?.avg_rating ?? 4.9}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSimulatingGps((v) => !v)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition ${
              simulatingGps ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-warm-border hover:bg-stone-50'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" /> {simulatingGps ? 'Stop 5s GPS Sim' : 'Start 5s GPS Sim'}
          </button>
          <button
            onClick={toggleOnline}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              profile?.online ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-stone-800 text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" /> {profile?.online ? 'On Duty' : 'Offline'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 bg-white border border-warm-border p-1 rounded-2xl w-fit shadow-soft">
        <button onClick={() => setTab('duty')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'duty' ? 'bg-tomato-500 text-white' : 'text-warm-muted'}`}>Duty &amp; Offers</button>
        <button onClick={() => setTab('earnings')} className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${tab === 'earnings' ? 'bg-tomato-500 text-white' : 'text-warm-muted'}`}>
          <Wallet className="w-3.5 h-3.5" /> Earnings &amp; Trips
        </button>
      </div>

      {tab === 'duty' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-3">
              <h3 className="font-bold flex items-center gap-2"><Timer className="w-4 h-4 text-tomato-500" /> Incoming Offers ({offers.length})</h3>
              {offers.length === 0 ? (
                <p className="text-xs text-warm-muted py-6 text-center">No active offers. Stay online and keep GPS active.</p>
              ) : (
                offers.map((offer) => {
                  const secsLeft = Math.max(0, Math.round((new Date(offer.expires_at).getTime() - nowMs) / 1000));
                  const pct = Math.min(100, (secsLeft / 30) * 100);
                  const estPay = Math.round(35 * Number(offer.surge_multiplier || 1) + (offer.is_batched ? 15 : 0));
                  return (
                    <div key={offer.offer_id} className="rounded-2xl border-2 border-tomato-200 bg-tomato-50/40 p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-extrabold text-sm">{offer.restaurant_name}</p>
                          <p className="text-xs text-warm-muted font-mono">
                            #{offer.order_id.slice(0, 8)} · {offer.distance_km.toFixed(2)} km · Est. Payout ₹{estPay}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-tomato-500 text-white text-xs font-extrabold tabular-nums">{secsLeft}s</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-tomato-100 overflow-hidden">
                        <div className="h-full bg-tomato-500 transition-all duration-1000" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-tomato-700">
                          {offer.is_batched ? 'Batched (+₹15) · ' : ''}Surge {Number(offer.surge_multiplier).toFixed(2)}×
                        </span>
                        <button disabled={secsLeft <= 0} onClick={() => acceptOffer(offer.offer_id)} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50">
                          Accept Delivery
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-3">
              <h3 className="font-bold flex items-center gap-2"><Package className="w-4 h-4 text-indigo-500" /> Active Deliveries</h3>
              {!profile?.active_deliveries.length ? (
                <p className="text-xs text-warm-muted py-4 text-center">No active deliveries right now.</p>
              ) : (
                profile.active_deliveries.map((d) => (
                  <div key={d.id} className="rounded-2xl border border-warm-border p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold">#{d.id.slice(0, 8)}</span>
                        <StatusBadge value={d.status} />
                      </div>
                      <p className="text-xs text-warm-muted mt-1">{d.delivery_address || 'Delivery pin'} · ₹{Number(d.total).toFixed(2)}</p>
                    </div>
                    <div className="flex gap-2">
                      {d.status === 'READY' && (
                        <button onClick={() => advanceOrder(d.id, 'PICKED_UP')} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">Confirm Pickup</button>
                      )}
                      {d.status === 'PICKED_UP' && (
                        <button onClick={() => advanceOrder(d.id, 'DELIVERED')} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-3">
              <h3 className="font-bold text-sm">Live GPS Route Preview</h3>
              <LiveMap center={[profile?.lat ?? 17.4483, profile?.lng ?? 78.3915]} pins={pins} heightClass="h-80" />
              <p className="text-[11px] text-warm-muted font-mono">
                lat: {profile?.lat?.toFixed(5) ?? '—'} · lng: {profile?.lng?.toFixed(5) ?? '—'} · silent &gt;60s → offline
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ['Total Earnings', `₹${Number(earn?.total_earnings ?? 0).toFixed(2)}`],
              ['Base Pay', `₹${Number(earn?.base_earnings ?? 0).toFixed(2)}`],
              ['Surge & Batch Bonus', `₹${Number(earn?.surge_and_batch_bonus ?? 0).toFixed(2)}`],
              ['Partner Rating', `${earn?.avg_rating ?? 4.9} ★`],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl bg-white border border-warm-border p-5 shadow-soft">
                <div className="text-[11px] font-bold text-warm-muted uppercase">{label}</div>
                <div className="text-2xl font-extrabold mt-1 flex items-center gap-1">
                  {value}
                  {String(label).includes('Rating') && <Star className="w-4 h-4 fill-amber-400 text-amber-400" />}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft">
              <h3 className="font-bold text-sm mb-3">Recent Trip Payouts</h3>
              {chartData.length === 0 ? (
                <p className="text-xs text-warm-muted py-10 text-center">Complete deliveries to see your payout chart.</p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <XAxis dataKey="trip" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="pay" fill="#16a34a" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            <div className="rounded-3xl bg-white border border-warm-border p-5 shadow-soft space-y-2">
              <h3 className="font-bold text-sm mb-2">Trip Ledger ({earn?.delivered_trips ?? 0} completed)</h3>
              {(earn?.trip_history || []).length === 0 ? (
                <p className="text-xs text-warm-muted py-10 text-center">No completed trips yet.</p>
              ) : (
                earn!.trip_history.map((t) => (
                  <div key={t.order_id} className="rounded-xl bg-warm-bg border border-warm-border px-3 py-2 text-xs flex justify-between items-center">
                    <div>
                      <div className="font-mono font-bold">#{t.order_id.slice(0, 8)}{t.is_batched ? ' · Batched' : ''}</div>
                      <div className="text-[10px] text-warm-muted">{new Date(t.delivered_at).toLocaleString()}</div>
                    </div>
                    <div className="text-right font-extrabold text-emerald-700">+₹{Number(t.total_pay).toFixed(2)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
