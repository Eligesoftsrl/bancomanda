import api from './api';
import { Order } from '../types';

export type RiderOption = { id: string; name: string; phone: string };
export type RiderTotals = { orders: number; total: number; collected: number; toCollect: number };
export type RiderRow = RiderTotals & { riderId: string | null; riderName: string | null };
export type RiderOrder = {
  id: string; orderNumber: number; createdAt: string; customerName: string; address: string; deliveryTime: string;
  total: number; isPaid: boolean; status: string; riderId: string | null; riderName: string | null;
  cashCollected: boolean; cashCollectedAt: string | null; cashCollectedBy: { name: string } | null;
};
export type RiderReport = { date: string; riders: RiderRow[]; totals: RiderTotals; orders: RiderOrder[] };

// Rider attivi, assegnazione agli ordini da consegnare, incasso ritirato dalla direzione
export const ridersApi = {
  list: async (): Promise<RiderOption[]> => (await api.get('/riders')).data,
  assign: async (orderId: string, riderId: string | null): Promise<Order> => (await api.put(`/orders/${orderId}/rider`, { riderId })).data,
  setCashCollected: async (orderId: string, collected: boolean): Promise<Order> =>
    (await api.put(`/orders/${orderId}/cash-collected`, { collected })).data,
  // riderId: undefined = tutti, '' = senza rider
  report: async (date: string, riderId?: string): Promise<RiderReport> =>
    (await api.get('/reports/riders', { params: riderId === undefined ? { date } : { date, rider_id: riderId } })).data,
};
