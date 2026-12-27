import axios from 'axios';
import type {
  AdminOverview,
  AuthSession,
  Coupon,
  MenuItem,
  Order,
  Restaurant,
  RestaurantAnalytics,
  ReviewItem,
  RiderEarnings,
  RiderOffer,
  RiderProfile,
  SavedAddress,
  SupportResponse,
} from './types';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export const SESSION_KEY = 'tomato_live_session';

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const session = loadSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; code?: string } | undefined;
    return data?.message || data?.code || err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export const Api = {
  login: async (email: string, password: string) =>
    (await api.post<AuthSession>('/api/auth/login', { email, password })).data,

  register: async (payload: {
    email: string;
    password: string;
    full_name: string;
    role: string;
    restaurant_name?: string;
    cuisine?: string;
  }) => (await api.post<AuthSession>('/api/auth/register', payload)).data,

  listRestaurants: async (q?: string) =>
    (await api.get<Restaurant[]>('/api/restaurants', { params: q ? { q } : undefined })).data,

  getRestaurant: async (id: string) =>
    (await api.get<{ restaurant: Restaurant; menu: MenuItem[] }>(`/api/restaurants/${id}`)).data,

  createOrder: async (
    payload: {
      restaurant_id: string;
      items: Array<{ menu_item_id: string; quantity: number }>;
      delivery_address: string;
      delivery_lat: number;
      delivery_lng: number;
      coupon_code?: string;
      payment_method?: string;
    },
    idempotencyKey: string
  ) =>
    (
      await api.post<Order>('/api/orders', payload, {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ).data,

  listCoupons: async () => (await api.get<Coupon[]>('/api/coupons')).data,
  validateCoupon: async (code: string, subtotal: number) =>
    (await api.post<{ code: string; title: string; discount_amount: number; final_total: number }>('/api/coupons/validate', { code, subtotal })).data,

  listAddresses: async () => (await api.get<SavedAddress[]>('/api/addresses')).data,
  createAddress: async (payload: { label: string; full_address: string; landmark?: string; lat?: number; lng?: number; is_default?: boolean }) =>
    (await api.post<SavedAddress>('/api/addresses', payload)).data,
  deleteAddress: async (id: string) => (await api.delete(`/api/addresses/${id}`)).data,

  listFavorites: async () => (await api.get<string[]>('/api/favorites')).data,
  toggleFavorite: async (restaurantId: string) =>
    (await api.post<{ restaurant_id: string; favorite: boolean }>(`/api/favorites/${restaurantId}/toggle`)).data,

  listRestaurantReviews: async (restaurantId: string) =>
    (await api.get<ReviewItem[]>(`/api/restaurants/${restaurantId}/reviews`)).data,
  submitReview: async (orderId: string, payload: { restaurant_rating: number; rider_rating?: number; comment?: string }) =>
    (await api.post<ReviewItem>(`/api/orders/${orderId}/review`, payload)).data,

  addMenuItem: async (restaurantId: string, payload: { name: string; description: string; category: string; price: number; is_veg: boolean; image_url?: string }) =>
    (await api.post<MenuItem>(`/api/restaurants/${restaurantId}/menu`, payload)).data,
  updateMenuItem: async (restaurantId: string, itemId: string, payload: Partial<{ name: string; description: string; category: string; price: number; is_veg: boolean; is_available: boolean }>) =>
    (await api.patch<MenuItem>(`/api/restaurants/${restaurantId}/menu/${itemId}`, payload)).data,
  deleteMenuItem: async (restaurantId: string, itemId: string) =>
    (await api.delete(`/api/restaurants/${restaurantId}/menu/${itemId}`)).data,
  toggleRestaurantOpen: async (restaurantId: string, is_open: boolean) =>
    (await api.patch<{ restaurant_id: string; is_open: boolean }>(`/api/restaurants/${restaurantId}/toggle-open`, { is_open })).data,
  getRestaurantAnalytics: async (restaurantId: string) =>
    (await api.get<RestaurantAnalytics>(`/api/restaurants/${restaurantId}/analytics`)).data,
  getRiderEarnings: async (riderId: string) =>
    (await api.get<RiderEarnings>(`/api/riders/${riderId}/earnings`)).data,

  simulatePayment: async (orderId: string) =>
    (await api.post('/api/payments/simulate-checkout', { order_id: orderId })).data,

  listOrders: async () => (await api.get<Order[]>('/api/orders')).data,

  getOrder: async (id: string) => (await api.get<Order>(`/api/orders/${id}`)).data,

  updateOrderStatus: async (id: string, status: string, reason?: string) =>
    (await api.post<Order>(`/api/orders/${id}/status`, { status, reason })).data,

  askSupport: async (question: string, orderId?: string) =>
    (await api.post<SupportResponse>('/api/support/ask', { question, order_id: orderId })).data,

  getRiderProfile: async (riderId: string) =>
    (await api.get<RiderProfile>(`/api/riders/${riderId}/profile`)).data,

  setRiderOnline: async (riderId: string, online: boolean) =>
    (await api.post(`/api/riders/${riderId}/status`, { online })).data,

  pingRiderLocation: async (riderId: string, lat: number, lng: number, online = true) =>
    (await api.post(`/api/riders/${riderId}/location`, { lat, lng, online })).data,

  getRiderOffers: async (riderId: string) =>
    (await api.get<{ offers: RiderOffer[] }>(`/api/riders/${riderId}/offers`)).data,

  acceptOffer: async (riderId: string, offerId: string) =>
    (await api.post(`/api/riders/${riderId}/offers/${offerId}/accept`)).data,

  getAdminOverview: async () => (await api.get<AdminOverview>('/api/admin/overview')).data,
};
