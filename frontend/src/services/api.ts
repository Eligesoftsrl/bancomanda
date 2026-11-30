import axios from 'axios';
import { Dish, DailyMenu, Order, MissedSale, Customer, DailySummary, DailyRevenuePoint, Category, OptionGroup, CompositionEntry, PresetChanges } from '../types';
import { useAuthStore } from '../store/authStore';
import { API_URL } from './config';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Permessi cambiati dal titolare durante la sessione: si rinnova la sessione per aggiornare il menu
let lastPermissionRefresh = 0;
const PERMISSION_DENIED = 'Chiedi al titolare';

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const detail = error.response?.data?.detail;
    if (error.response?.status === 403 && typeof detail === 'string' && detail.includes(PERMISSION_DENIED) && Date.now() - lastPermissionRefresh > 15000) {
      lastPermissionRefresh = Date.now();
      useAuthStore.getState().refresh();
    }
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      if (await useAuthStore.getState().refresh()) {
        original.headers.Authorization = `Bearer ${useAuthStore.getState().accessToken}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  }
);

// Categories API
export const categoriesApi = {
  getAll: async (): Promise<Category[]> => {
    const response = await api.get('/categories');
    return response.data;
  },
  
  create: async (data: { name: string; order?: number }): Promise<Category> => {
    const response = await api.post('/categories', data);
    return response.data;
  },
  
  update: async (id: string, data: { name?: string; order?: number }): Promise<Category> => {
    const response = await api.put(`/categories/${id}`, data);
    return response.data;
  },
  
  delete: async (id: string): Promise<void> => {
    await api.delete(`/categories/${id}`);
  },
};

// Dishes API
export const dishesApi = {
  getAll: async (activeOnly = true, categoryId?: string): Promise<Dish[]> => {
    const params = new URLSearchParams();
    params.append('active_only', activeOnly.toString());
    if (categoryId) params.append('category_id', categoryId);
    const response = await api.get(`/dishes?${params.toString()}`);
    return response.data;
  },
  
  getById: async (id: string): Promise<Dish> => {
    const response = await api.get(`/dishes/${id}`);
    return response.data;
  },
  
  create: async (data: { name: string; description?: string; basePrice: number; categoryId?: string; isFavorite?: boolean; tags?: string[]; allergens?: string[]; isComposable?: boolean; optionGroupIds?: string[]; presetSelections?: SelectionInput[] }): Promise<Dish> => {
    const response = await api.post('/dishes', data);
    return response.data;
  },
  
  update: async (id: string, data: Partial<Dish>): Promise<Dish> => {
    const response = await api.put(`/dishes/${id}`, data);
    return response.data;
  },
  
  deactivate: async (id: string): Promise<void> => {
    await api.delete(`/dishes/${id}`);
  },
};

// Gruppi di scelta per i piatti componibili
export type SelectionInput = { optionId: string; quantity: number };

export const optionGroupsApi = {
  getAll: async (): Promise<OptionGroup[]> => {
    const response = await api.get('/option-groups');
    return response.data;
  },
  create: async (data: Omit<OptionGroup, 'id'>): Promise<OptionGroup> => {
    const response = await api.post('/option-groups', data);
    return response.data;
  },
  update: async (id: string, data: Omit<OptionGroup, 'id'>): Promise<OptionGroup> => {
    const response = await api.put(`/option-groups/${id}`, data);
    return response.data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/option-groups/${id}`);
  },
};

// Daily Menu API
export const menusApi = {
  getAll: async (limit = 30): Promise<DailyMenu[]> => {
    const response = await api.get(`/menus?limit=${limit}`);
    return response.data;
  },
  
  getByDate: async (date: string): Promise<DailyMenu> => {
    const response = await api.get(`/menus/date/${date}`);
    return response.data;
  },
  
  getById: async (id: string): Promise<DailyMenu> => {
    const response = await api.get(`/menus/${id}`);
    return response.data;
  },
  
  create: async (date: string): Promise<DailyMenu> => {
    const response = await api.post('/menus', { date });
    return response.data;
  },
  
  addItem: async (menuId: string, data: { dishId: string; portions: number; dailyPrice: number; notes?: string }): Promise<DailyMenu> => {
    const response = await api.post(`/menus/${menuId}/items`, data);
    return response.data;
  },
  
  updateItem: async (menuId: string, dishId: string, data: { portions?: number; dailyPrice?: number; notes?: string; unavailableOptionIds?: string[] }): Promise<DailyMenu> => {
    const response = await api.put(`/menus/${menuId}/items/${dishId}`, data);
    return response.data;
  },
  
  removeItem: async (menuId: string, dishId: string): Promise<DailyMenu> => {
    const response = await api.delete(`/menus/${menuId}/items/${dishId}`);
    return response.data;
  },

  togglePublish: async (menuId: string, isPublished: boolean): Promise<DailyMenu> => {
    const response = await api.patch(`/menus/${menuId}/publish`, { isPublished });
    return response.data;
  },
};

// Orders API
export const ordersApi = {
  getAll: async (menuDate?: string, status?: string, limit = 100): Promise<Order[]> => {
    const params = new URLSearchParams();
    if (menuDate) params.append('menu_date', menuDate);
    if (status) params.append('status', status);
    params.append('limit', limit.toString());
    const response = await api.get(`/orders?${params.toString()}`);
    return response.data;
  },
  
  // Report di periodo: ordini dal giorno più recente, a pagine, con i filtri dell'elenco
  getByRange: async (dateFrom: string, dateTo: string, skip = 0, limit = 50, f: PeriodFilters = {}): Promise<Order[]> => {
    const params = new URLSearchParams({ date_from: dateFrom, date_to: dateTo, skip: String(skip), limit: String(limit), ...periodParams(f) });
    const response = await api.get(`/orders?${params.toString()}`);
    return response.data;
  },

  getById: async (id: string): Promise<Order> => {
    const response = await api.get(`/orders/${id}`);
    return response.data;
  },
  
  create: async (menuDate: string, data: { channel: string; serviceType?: string; customerId?: string; customerName?: string; notes?: string; deliveryTime?: string }): Promise<Order> => {
    const response = await api.post(`/orders?menu_date=${menuDate}`, data);
    return response.data;
  },
  
  updateInfo: async (orderId: string, data: { customerId?: string | null; customerName?: string | null; notes?: string; deliveryTime?: string; serviceType?: string }): Promise<Order> => {
    const response = await api.patch(`/orders/${orderId}`, data);
    return response.data;
  },
  
  addItem: async (orderId: string, data: { dishId?: string; dishName?: string; quantity: number; customPrice?: number; notes?: string; selections?: SelectionInput[] }): Promise<Order> => {
    const response = await api.post(`/orders/${orderId}/items`, data);
    return response.data;
  },
  
  removeItem: async (orderId: string, dishId: string): Promise<Order> => {
    const response = await api.delete(`/orders/${orderId}/items/${dishId}`);
    return response.data;
  },
  
  removeItemByIndex: async (orderId: string, itemIndex: number): Promise<Order> => {
    const response = await api.delete(`/orders/${orderId}/items/by-index/${itemIndex}`);
    return response.data;
  },

  updateItemByIndex: async (
    orderId: string,
    itemIndex: number,
    data: { quantity?: number; notes?: string; dishName?: string; unitPrice?: number; sendToKitchen?: boolean; selections?: SelectionInput[] }
  ): Promise<Order> => {
    const response = await api.patch(`/orders/${orderId}/items/by-index/${itemIndex}`, data);
    return response.data;
  },
  
  updateStatus: async (orderId: string, status: string): Promise<Order> => {
    const response = await api.put(`/orders/${orderId}/status`, { status });
    return response.data;
  },
  
  updatePayment: async (orderId: string, isPaid: boolean): Promise<Order> => {
    const response = await api.put(`/orders/${orderId}/payment`, { isPaid });
    return response.data;
  },
  
  deleteOrder: async (orderId: string): Promise<{ message: string; orderId: string }> => {
    const response = await api.delete(`/orders/${orderId}`);
    return response.data;
  },
  
  updateItemStatus: async (orderId: string, dishId: string, itemStatus: string): Promise<Order> => {
    const response = await api.put(`/orders/${orderId}/items/${dishId}/status`, { itemStatus });
    return response.data;
  },
  
  updateItemStatusByIndex: async (orderId: string, itemIndex: number, itemStatus: string): Promise<Order> => {
    const response = await api.put(`/orders/${orderId}/items/by-index/${itemIndex}/status`, { itemStatus });
    return response.data;
  },

  updatePortionStatus: async (orderId: string, itemIndex: number, portionIndex: number, itemStatus: string): Promise<Order> => {
    const response = await api.put(`/orders/${orderId}/items/by-index/${itemIndex}/portion/${portionIndex}/status`, { itemStatus });
    return response.data;
  },
  
  uploadReceipt: async (orderId: string, receiptImage: string): Promise<Order> => {
    const response = await api.put(`/orders/${orderId}/receipt`, { receiptImage });
    return response.data;
  },
  
  deleteReceipt: async (orderId: string): Promise<Order> => {
    const response = await api.delete(`/orders/${orderId}/receipt`);
    return response.data;
  },
  
  getUnpaidByRange: async (dateFrom?: string, dateTo?: string, menuDate?: string): Promise<Order[]> => {
    const params = new URLSearchParams();
    params.append('unpaid_only', 'true');
    if (menuDate) params.append('menu_date', menuDate);
    if (dateFrom) params.append('date_from', dateFrom);
    if (dateTo) params.append('date_to', dateTo);
    params.append('limit', '500');
    const response = await api.get(`/orders?${params.toString()}`);
    return response.data;
  },
};

// Missed Sales API
export const missedSalesApi = {
  getAll: async (date?: string, limit = 100): Promise<MissedSale[]> => {
    const params = new URLSearchParams();
    if (date) params.append('date', date);
    params.append('limit', limit.toString());
    const response = await api.get(`/missed-sales?${params.toString()}`);
    return response.data;
  },
  
  create: async (data: Omit<MissedSale, 'id' | 'createdAt'>): Promise<MissedSale> => {
    const response = await api.post('/missed-sales', data);
    return response.data;
  },
};

// Customers API
export const customersApi = {
  getAll: async (opts: { scope?: 'active' | 'archived' | 'all'; withStats?: boolean } = {}): Promise<Customer[]> => {
    const params = new URLSearchParams({ limit: '5000', scope: opts.scope || 'active' });
    if (opts.withStats) params.append('with_stats', 'true');
    const response = await api.get(`/customers?${params.toString()}`);
    return response.data;
  },

  archive: async (ids: string[]): Promise<{ archived: number }> => {
    const response = await api.post('/customers/archive', { ids });
    return response.data;
  },

  restore: async (ids: string[]): Promise<{ restored: number }> => {
    const response = await api.post('/customers/restore', { ids });
    return response.data;
  },
  
  getUnpaidOrders: async (customerId: string): Promise<Order[]> => {
    const response = await api.get(`/customers/${customerId}/unpaid-orders`);
    return response.data;
  },
  
  getById: async (id: string): Promise<Customer> => {
    const response = await api.get(`/customers/${id}`);
    return response.data;
  },
  
  create: async (data: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer> => {
    const response = await api.post('/customers', data);
    return response.data;
  },
  
  update: async (id: string, data: Partial<Customer>): Promise<Customer> => {
    const response = await api.put(`/customers/${id}`, data);
    return response.data;
  },
  
  getOrders: async (customerId: string): Promise<Order[]> => {
    const response = await api.get(`/customers/${customerId}/orders`);
    return response.data;
  },
};

// Filtri dell'elenco ordini del Report di periodo
export type PeriodFilters = { customer?: string; status?: string; unpaidOnly?: boolean };
export type DayTotal = { date: string; totalOrders: number; totalRevenue: number };
const periodParams = (f: PeriodFilters): Record<string, string> => ({
  ...(f.customer?.trim() ? { customer: f.customer.trim() } : {}),
  ...(f.status ? { status: f.status } : {}),
  ...(f.unpaidOnly ? { unpaid_only: 'true' } : {}),
});

// Ordini presi e incasso per persona (id null = ordini senza autore registrato)
export type StaffTotal = { id: string | null; name: string | null; role: 'owner' | 'staff' | null; totalOrders: number; totalRevenue: number };

// Reports API
export const reportsApi = {
  getDailySummary: async (date: string): Promise<DailySummary> => {
    const response = await api.get(`/reports/daily-summary?date=${date}`);
    return response.data;
  },
  
  getTopDishes: async (startDate?: string, endDate?: string, limit = 10) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    params.append('limit', limit.toString());
    const response = await api.get(`/reports/top-dishes?${params.toString()}`);
    return response.data;
  },
  
  getOrdersByDay: async (startDate: string, endDate: string, f: PeriodFilters = {}): Promise<DayTotal[]> => {
    const params = new URLSearchParams({ start_date: startDate, end_date: endDate, ...periodParams(f) });
    const response = await api.get(`/reports/orders-by-day?${params.toString()}`);
    return response.data;
  },
  getByStaff: async (startDate: string, endDate: string): Promise<StaffTotal[]> => {
    const response = await api.get(`/reports/by-staff?start_date=${startDate}&end_date=${endDate}`);
    return response.data;
  },
  getRangeSummary: async (startDate: string, endDate: string): Promise<{ totalOrders: number; totalRevenue: number }> => {
    const response = await api.get(`/reports/range-summary?start_date=${startDate}&end_date=${endDate}`);
    return response.data;
  },
  getHourlyRevenue: async (date: string): Promise<{ date: string; prevDate: string; hours: { hour: number; revenue: number; orders: number; prevRevenue: number; prevOrders: number }[] }> => {
    const response = await api.get(`/reports/hourly-revenue?date=${date}`);
    return response.data;
  },
  getDailyRevenue: async (startDate: string, endDate: string): Promise<DailyRevenuePoint[]> => {
    const response = await api.get(`/reports/daily-revenue?start_date=${startDate}&end_date=${endDate}`);
    return response.data;
  },
  getMissedSalesSummary: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    const response = await api.get(`/reports/missed-sales-summary?${params.toString()}`);
    return response.data;
  },
};

// Kitchen API - vista aggregata piatti in cucina
export interface KitchenEntry {
  orderId: string;
  orderNumber: number;
  itemIndex: number;
  quantity: number;
  portionStatuses?: string[];
  customerName: string;
  serviceType: string;
  deliveryTime: string;
  notes: string;
  itemStatus: string;
  isCustomItem: boolean;
  composition?: CompositionEntry[];
  presetChanges?: PresetChanges | null;
}
export interface KitchenGroup {
  dishName: string;
  totalQuantity: number;
  pendingQuantity: number;
  entries: KitchenEntry[];
}
export const kitchenApi = {
  getForDate: async (menuDate: string): Promise<KitchenGroup[]> => {
    const response = await api.get(`/kitchen?menu_date=${menuDate}`);
    return response.data;
  },
};

// Porzionatura API - vista aggregata piatti (mutuamente esclusiva con Cucina)
export const porzionaturApi = {
  getForDate: async (menuDate: string): Promise<KitchenGroup[]> => {
    const response = await api.get(`/porzionatura?menu_date=${menuDate}`);
    return response.data;
  },
};

// Setup API - per inizializzare/aggiornare il database
export const setupApi = {
  getStatus: async () => {
    const response = await api.get('/setup/status');
    return response.data;
  },
  
  runSetup: async () => {
    const response = await api.post('/setup');
    return response.data;
  },
};

// Conferma password account per funzioni protette (nessun retry: un errore conta come un tentativo)
export const authApi = {
  verifyPassword: async (password: string) => {
    const response = await api.post('/auth/verify-password', { password }, { _retry: true } as any);
    return response.data;
  },
};

// Nome e logo del locale (stampa menu)
export const tenantApi = {
  getBranding: async (): Promise<{ name: string; logo: string | null }> => {
    const response = await api.get('/tenant/branding');
    return response.data;
  },
};

export default api;
