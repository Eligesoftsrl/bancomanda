export type LabelLine = { text: string; bold: boolean };

export type LabelItem = { quantity: number; dishName: string; subtotal: number; lines: LabelLine[]; notes?: string };

export type LabelInput = {
  orderNumber: number;
  channelLabel: string;
  serviceLabel: string;
  customerName: string;
  address?: string;
  phone?: string;
  deliveryTime?: string;
  rider?: string;
  notes?: string;
  total: number;
  scale: number;
  pages: LabelItem[][];
};
