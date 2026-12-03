export type ProductSeries =
  | 'Mainline'
  | 'Premium'
  | 'Car Culture'
  | 'Boulevard'
  | 'Team Transport'
  | 'Treasure Hunt (TH)'
  | 'Super Treasure Hunt (STH)'
  | 'RLC'
  | 'Silver Series'
  | 'Lainnya';

export const PRODUCT_SERIES_LIST: ProductSeries[] = [
  'Mainline',
  'Premium',
  'Car Culture',
  'Boulevard',
  'Team Transport',
  'Treasure Hunt (TH)',
  'Super Treasure Hunt (STH)',
  'RLC',
  'Silver Series',
  'Lainnya',
];

export type ProductCondition =
  | 'Card Mint'
  | 'Card Kurang Mulus'
  | 'Card Tekuk / Crack'
  | 'Loose Mint'
  | 'Loose Playworn';

export const PRODUCT_CONDITIONS: ProductCondition[] = [
  'Card Mint',
  'Card Kurang Mulus',
  'Card Tekuk / Crack',
  'Loose Mint',
  'Loose Playworn',
];

export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED';

export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; color: string; bg: string }
> = {
  PENDING: { label: 'Belum Bayar', color: 'text-amber-700', bg: 'bg-amber-100' },
  PAID: { label: 'Lunas', color: 'text-emerald-700', bg: 'bg-emerald-100' },
  SHIPPED: { label: 'Dikirim', color: 'text-blue-700', bg: 'bg-blue-100' },
  COMPLETED: { label: 'Selesai', color: 'text-slate-700', bg: 'bg-slate-200' },
  CANCELLED: { label: 'Batal', color: 'text-red-700', bg: 'bg-red-100' },
};

export interface StoreSettings {
  id: number;
  store_name: string;
  tagline: string;
  whatsapp: string;
  instagram: string;
  address: string;
  bank_info: string;
  logo_url: string | null;
  invoice_footer: string;
  updated_at?: string;
}

export interface PublicProduct {
  id: string;
  name: string;
  series: string;
  year: number | null;
  color: string | null;
  condition: string;
  sku: string | null;
  sell_price: number;
  stock: number;
  image_url: string | null;
  notes: string | null;
  is_featured: boolean;
  created_at: string;
}

export interface Product extends PublicProduct {
  cost_price: number;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  product_series: string | null;
  product_condition: string | null;
  quantity: number;
  unit_price: number;
  cost_price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_phone: string | null;
  customer_address: string | null;
  shipping_cost: number;
  discount: number;
  subtotal: number;
  total_amount: number;
  status: OrderStatus;
  payment_method: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
}

export interface StockLog {
  id: string;
  product_id: string | null;
  order_id: string | null;
  type: 'IN' | 'OUT' | 'ADJUST' | 'CANCEL_RETURN';
  quantity_change: number;
  previous_stock: number;
  new_stock: number;
  note: string | null;
  created_at: string;
  products?: {
    name: string;
    series: string;
  } | null;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'nntoys.id',
  tagline: 'Hot Wheels & Diecast Collector Store',
  whatsapp: '6281234567890',
  instagram: '@nntoys.id',
  address: 'Indonesia',
  bank_info: 'BCA 1234567890 a.n. nntoys.id',
  logo_url: null,
  invoice_footer: 'Terima kasih sudah berbelanja di nntoys.id! Happy hunting!',
};
