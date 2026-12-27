import { Bike, CheckCircle2, ChefHat, Home, MapPin, PackageCheck, Receipt } from 'lucide-react';
import { motion } from 'framer-motion';

const STEPS = [
  { key: 'PLACED', label: 'Order Placed', icon: Receipt },
  { key: 'ACCEPTED', label: 'Preparing', icon: ChefHat },
  { key: 'READY', label: 'Food Ready', icon: PackageCheck },
  { key: 'PICKED_UP', label: 'On the Way', icon: Bike },
  { key: 'DELIVERED', label: 'Delivered', icon: Home },
];

const STATUS_INDEX: Record<string, number> = {
  PLACED: 0,
  ACCEPTED: 1,
  READY: 2,
  PICKED_UP: 3,
  DELIVERED: 4,
};

interface RouteProgressCardProps {
  status: string;
  restaurantName: string;
  deliveryAddress: string;
  etaMinutes: number;
  distanceKm: number;
  riderAssigned: boolean;
  riderOnline?: boolean;
}

export function RouteProgressCard({
  status,
  restaurantName,
  deliveryAddress,
  etaMinutes,
  distanceKm,
  riderAssigned,
  riderOnline,
}: RouteProgressCardProps) {
  const isCancelled = status === 'CANCELLED';
  const activeIdx = STATUS_INDEX[status] ?? 0;
  const pct = isCancelled ? 0 : Math.min(100, Math.round((activeIdx / (STEPS.length - 1)) * 100));

  const headline = isCancelled
    ? 'Order was cancelled'
    : status === 'DELIVERED'
      ? 'Enjoy your meal!'
      : status === 'PICKED_UP'
        ? `Arriving in ${etaMinutes} min`
        : status === 'READY'
          ? riderAssigned ? 'Rider heading to pickup' : 'Finding nearest delivery partner'
          : status === 'ACCEPTED'
            ? 'Kitchen is preparing your order'
            : 'Waiting for restaurant confirmation';

  return (
    <div className="rounded-3xl overflow-hidden border border-warm-border bg-white shadow-soft">
      {/* Stylized route visual banner */}
      <div className="relative bg-gradient-to-br from-rose-50 via-amber-50/70 to-emerald-50/60 p-5 border-b border-warm-border">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-tomato-600">
              <span className="w-2 h-2 rounded-full bg-tomato-500 animate-pulse" />
              {isCancelled ? 'Cancelled' : 'Live Status Preview'}
            </span>
            <h4 className="text-xl font-extrabold text-warm-ink mt-0.5">{headline}</h4>
          </div>
          {!isCancelled && status !== 'DELIVERED' && (
            <div className="rounded-2xl bg-white border border-warm-border px-4 py-2 text-center shadow-sm">
              <div className="text-xl font-extrabold text-tomato-600 leading-none">{etaMinutes}m</div>
              <div className="text-[10px] font-semibold text-warm-muted mt-0.5">{distanceKm.toFixed(1)} km</div>
            </div>
          )}
        </div>

        {/* Animated route track */}
        <div className="relative py-5 px-2">
          <div className="h-2 rounded-full bg-white/90 border border-warm-border overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-tomato-500 to-emerald-500"
            />
          </div>

          <div className="flex justify-between items-center mt-2 text-[11px] font-semibold text-warm-muted">
            <span className="flex items-center gap-1 truncate max-w-[42%]">
              <ChefHat className="w-3.5 h-3.5 text-tomato-500 shrink-0" /> {restaurantName}
            </span>
            <span className="flex items-center gap-1 truncate max-w-[45%]">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {deliveryAddress}
            </span>
          </div>

          {!isCancelled && (
            <motion.div
              initial={false}
              animate={{ left: `calc(${Math.max(4, Math.min(94, pct))}% - 16px)` }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="absolute top-1.5 w-8 h-8 rounded-full bg-warm-ink text-white flex items-center justify-center shadow-elevated border-2 border-white"
              title={riderAssigned ? (riderOnline ? 'Rider online' : 'Rider assigned') : 'Kitchen stage'}
            >
              {status === 'DELIVERED' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Bike className="w-4 h-4" />}
            </motion.div>
          )}
        </div>
      </div>

      {/* Stepper */}
      {!isCancelled && (
        <div className="grid grid-cols-5 gap-1 p-4 bg-white">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const done = idx <= activeIdx;
            return (
              <div key={s.key} className="flex flex-col items-center text-center gap-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center border transition ${
                    done
                      ? 'bg-tomato-500 text-white border-tomato-500 shadow-sm'
                      : 'bg-warm-bg text-warm-muted border-warm-border'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[10px] font-bold leading-tight ${done ? 'text-warm-ink' : 'text-warm-muted'}`}>
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
