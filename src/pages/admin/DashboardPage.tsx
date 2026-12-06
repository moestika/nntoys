import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Car,
  Package,
  Plus,
  ReceiptText,
  TrendingUp,
} from 'lucide-react';
import { formatDate, formatRupiah } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { ORDER_STATUS_CONFIG, type Order, type Product } from '../../types/database';

export function DashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [prodRes, ordRes] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase
          .from('orders')
          .select('*, order_items(*)')
          .order('created_at', { ascending: false })
          .limit(30),
      ]);
      if (prodRes.data) setProducts(prodRes.data as Product[]);
      if (ordRes.data) setOrders(ordRes.data as Order[]);
      setLoading(false);
    }
    load();
  }, []);

  const totalUnits = products.reduce((s, p) => s + p.stock, 0);
  const readySkus = products.filter((p) => p.stock > 0).length;
  const inventoryValue = products.reduce((s, p) => s + p.stock * p.sell_price, 0);
  const inventoryCostValue = products.reduce((s, p) => s + p.stock * (p.cost_price || 0), 0);

  const now = new Date();
  const monthOrders = orders.filter((o) => {
    const d = new Date(o.created_at);
    return (
      o.status !== 'CANCELLED' &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  });

  const monthRevenue = monthOrders.reduce((s, o) => s + o.total_amount, 0);
  const monthProfit = monthOrders.reduce((sum, o) => {
    const itemsCost = (o.order_items || []).reduce(
      (c, i) => c + (i.cost_price || 0) * i.quantity,
      0
    );
    return sum + (o.subtotal - o.discount - itemsCost);
  }, 0);

  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= 2).slice(0, 6);
  const recentOrders = orders.slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Ringkasan stok diecast dan penjualan bulan ini.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition"
          >
            <Car className="w-4 h-4" />
            <span>Kelola Stok</span>
          </Link>
          <Link
            to="/admin/orders?new=1"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Order &amp; Invoice</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Total Unit Ready</span>
            <Package className="w-5 h-5 text-orange-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">
            {loading ? '...' : `${totalUnits} pcs`}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {readySkus} model ready / {products.length} total
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Nilai Stok (Jual)</span>
            <Car className="w-5 h-5 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">
            {loading ? '...' : formatRupiah(inventoryValue)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Nilai kulak: <span className="font-semibold text-slate-700">{formatRupiah(inventoryCostValue)}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Omzet Bulan Ini</span>
            <ReceiptText className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-600">
            {loading ? '...' : formatRupiah(monthRevenue)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{monthOrders.length} order aktif</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Est. Profit Bulan Ini</span>
            <TrendingUp className="w-5 h-5 text-purple-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">
            {loading ? '...' : formatRupiah(monthProfit)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Harga jual - diskon - kulak</div>
        </div>
      </div>

      {/* Two Column Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Order Terbaru</h2>
            <Link
              to="/admin/orders"
              className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              Lihat semua <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentOrders.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 text-center">Belum ada order tercatat.</p>
            ) : (
              recentOrders.map((order) => {
                const st = ORDER_STATUS_CONFIG[order.status];
                return (
                  <div
                    key={order.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">
                        {order.customer_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {order.invoice_number} • {formatDate(order.created_at)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-sm text-slate-900">
                        {formatRupiah(order.total_amount)}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${st.bg} ${st.color}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Low Stock Alert */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <h2 className="font-bold text-slate-900">Stok Menipis (1-2 pcs)</h2>
            </div>
            <Link
              to="/admin/products"
              className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              Kelola <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {lowStockProducts.length === 0 ? (
              <p className="p-6 text-sm text-slate-400 text-center">
                Tidak ada produk dengan stok menipis.
              </p>
            ) : (
              lowStockProducts.map((p) => (
                <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 truncate">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      {p.series} • {p.condition}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 shrink-0">
                    Sisa {p.stock}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
