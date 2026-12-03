import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Edit3,
  FileDown,
  Loader2,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../contexts/StoreContext';
import {
  formatDate,
  formatRupiah,
  generateInvoiceNumber,
} from '../../lib/format';
import {
  buildWhatsappInvoiceSummary,
  downloadInvoicePdf,
} from '../../lib/invoicePdf';
import { supabase } from '../../lib/supabase';
import {
  ORDER_STATUS_CONFIG,
  type Order,
  type OrderStatus,
  type Product,
} from '../../types/database';

interface DraftOrderItem {
  key: string;
  product_id: string | null;
  name: string;
  series: string;
  condition: string;
  max_stock: number | null;
  quantity: number;
  unit_price: number;
  is_custom?: boolean;
}

const CUSTOM_ITEM_PRESETS = [
  { name: 'Jasa Packing Buket Hot Wheels', note: 'Wrapping + pita + filler', price: 35000 },
  { name: 'Protector Case Regular', note: 'Pelindung card', price: 15000 },
  { name: 'Kartu Ucapan Custom', note: 'Free tulis pesan', price: 5000 },
];

export function OrdersPage() {
  const { settings } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Create / Edit Order Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [shippingCost, setShippingCost] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [initialStatus, setInitialStatus] = useState<OrderStatus>('PENDING');
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [customName, setCustomName] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customPrice, setCustomPrice] = useState('');
  const [autoDownloadPdf, setAutoDownloadPdf] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const products = useMemo(() => allProducts.filter((p) => p.stock > 0), [allProducts]);

  const loadData = async () => {
    setLoading(true);
    const [ordRes, prodRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false }),
      supabase
        .from('products')
        .select('*')
        .order('name', { ascending: true }),
    ]);
    if (ordRes.data) setOrders(ordRes.data as Order[]);
    if (prodRes.data) setAllProducts(prodRes.data as Product[]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNewOrderModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openNewOrderModal = () => {
    setEditingOrder(null);
    setInvoiceNumber(generateInvoiceNumber());
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setShippingCost('0');
    setDiscount('0');
    setPaymentMethod('Transfer Bank');
    setInitialStatus('PENDING');
    setNotes('');
    setDraftItems([]);
    setProductSearch('');
    setCustomName('');
    setCustomNote('');
    setCustomQty('1');
    setCustomPrice('');
    setAutoDownloadPdf(true);
    setModalOpen(true);
  };

  const openEditOrderModal = (order: Order) => {
    setEditingOrder(order);
    setInvoiceNumber(order.invoice_number);
    setCustomerName(order.customer_name);
    setCustomerPhone(order.customer_phone || '');
    setCustomerAddress(order.customer_address || '');
    setShippingCost(String(order.shipping_cost || 0));
    setDiscount(String(order.discount || 0));
    setPaymentMethod(order.payment_method || 'Transfer Bank');
    setInitialStatus(order.status);
    setNotes(order.notes || '');

    const mappedItems: DraftOrderItem[] = (order.order_items || []).map((item, idx) => {
      if (item.product_id) {
        const prod = allProducts.find((p) => p.id === item.product_id);
        // Maks stok saat edit = stok tersisa sekarang + qty yang sedang dipakai di order ini
        const maxStock = (prod?.stock ?? 0) + item.quantity;
        return {
          key: `prod-${item.product_id}-${idx}`,
          product_id: item.product_id,
          name: item.product_name,
          series: item.product_series || 'Mainline',
          condition: item.product_condition || 'Card Mint',
          max_stock: maxStock,
          quantity: item.quantity,
          unit_price: item.unit_price,
          is_custom: false,
        };
      }
      return {
        key: `custom-${item.id}-${idx}`,
        product_id: null,
        name: item.product_name,
        series: item.product_series || 'Tambahan',
        condition: item.product_condition || '',
        max_stock: null,
        quantity: item.quantity,
        unit_price: item.unit_price,
        is_custom: true,
      };
    });

    setDraftItems(mappedItems);
    setProductSearch('');
    setCustomName('');
    setCustomNote('');
    setCustomQty('1');
    setCustomPrice('');
    setAutoDownloadPdf(false);
    setModalOpen(true);
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (q) {
        const hay = `${o.invoice_number} ${o.customer_name} ${o.customer_phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const availableProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return `${p.name} ${p.series} ${p.sku || ''}`.toLowerCase().includes(q);
    });
  }, [products, productSearch]);

  const addDraftItem = (p: Product) => {
    setDraftItems((prev) => {
      const existing = prev.find((i) => i.product_id === p.id);
      if (existing) {
        if (existing.quantity >= p.stock) return prev;
        return prev.map((i) =>
          i.product_id === p.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          key: `prod-${p.id}`,
          product_id: p.id,
          name: p.name,
          series: p.series,
          condition: p.condition,
          max_stock: p.stock,
          quantity: 1,
          unit_price: p.sell_price,
          is_custom: false,
        },
      ];
    });
  };

  const addCustomItem = (
    nameOverride?: string,
    noteOverride?: string,
    priceOverride?: number,
    qtyOverride?: number
  ) => {
    const finalName = (nameOverride ?? customName).trim();
    if (!finalName) return;
    const finalPrice = priceOverride ?? (parseInt(customPrice || '0', 10) || 0);
    const finalQty = Math.max(1, qtyOverride ?? (parseInt(customQty || '1', 10) || 1));
    const finalNote = (noteOverride ?? customNote).trim();

    setDraftItems((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        product_id: null,
        name: finalName,
        series: 'Tambahan',
        condition: finalNote,
        max_stock: null,
        quantity: finalQty,
        unit_price: finalPrice,
        is_custom: true,
      },
    ]);

    if (!nameOverride) {
      setCustomName('');
      setCustomNote('');
      setCustomQty('1');
      setCustomPrice('');
    }
  };

  const updateDraftItem = (
    itemKey: string,
    field: 'quantity' | 'unit_price',
    value: number
  ) => {
    setDraftItems((prev) =>
      prev.map((item) => {
        if (item.key !== itemKey) return item;
        if (field === 'quantity') {
          const capped =
            item.max_stock !== null ? Math.min(item.max_stock, value) : value;
          return { ...item, quantity: Math.max(1, capped) };
        }
        return { ...item, unit_price: Math.max(0, value) };
      })
    );
  };

  const removeDraftItem = (itemKey: string) => {
    setDraftItems((prev) => prev.filter((i) => i.key !== itemKey));
  };

  const draftSubtotal = draftItems.reduce((s, i) => s + i.quantity * i.unit_price, 0);
  const draftTotal = Math.max(
    0,
    draftSubtotal + (parseInt(shippingCost || '0', 10) || 0) - (parseInt(discount || '0', 10) || 0)
  );

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftItems.length === 0) {
      alert('Pilih minimal 1 item untuk disimpan.');
      return;
    }

    setSubmitting(true);
    try {
      const itemsPayload = draftItems.map((i) => ({
        product_id: i.product_id,
        product_name: i.name,
        product_series: i.series,
        product_condition: i.condition,
        quantity: i.quantity,
        unit_price: i.unit_price,
      }));

      let savedOrderId: string | null = null;

      if (editingOrder) {
        const { data, error } = await supabase.rpc('update_order_with_stock', {
          p_order_id: editingOrder.id,
          p_invoice_number: invoiceNumber.trim(),
          p_customer_name: customerName.trim(),
          p_customer_phone: customerPhone.trim() || null,
          p_customer_address: customerAddress.trim() || null,
          p_shipping_cost: parseInt(shippingCost || '0', 10) || 0,
          p_discount: parseInt(discount || '0', 10) || 0,
          p_status: initialStatus,
          p_payment_method: paymentMethod,
          p_notes: notes.trim() || null,
          p_items: itemsPayload,
        });
        if (error) throw error;
        savedOrderId = (data as string) || editingOrder.id;
      } else {
        const { data, error } = await supabase.rpc('create_order_with_stock', {
          p_invoice_number: invoiceNumber.trim(),
          p_customer_name: customerName.trim(),
          p_customer_phone: customerPhone.trim() || null,
          p_customer_address: customerAddress.trim() || null,
          p_shipping_cost: parseInt(shippingCost || '0', 10) || 0,
          p_discount: parseInt(discount || '0', 10) || 0,
          p_status: initialStatus,
          p_payment_method: paymentMethod,
          p_notes: notes.trim() || null,
          p_items: itemsPayload,
        });
        if (error) throw error;
        savedOrderId = data as string;
      }

      setModalOpen(false);
      setEditingOrder(null);
      await loadData();

      if (autoDownloadPdf && savedOrderId) {
        const { data: savedOrder } = await supabase
          .from('orders')
          .select('*, order_items(*)')
          .eq('id', savedOrderId)
          .single();
        if (savedOrder) {
          await downloadInvoicePdf(savedOrder as Order, settings);
        }
      }
    } catch (err) {
      alert(`Gagal menyimpan order: ${(err as Error).message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    if (nextStatus === order.status) return;
    if (nextStatus === 'CANCELLED') {
      if (
        !confirm(
          `Batalkan order ${order.invoice_number}? Stok mobil di order ini akan otomatis dikembalikan.`
        )
      ) {
        return;
      }
      const { error } = await supabase.rpc('cancel_order_and_restore_stock', {
        p_order_id: order.id,
      });
      if (error) {
        alert(`Gagal membatalkan order: ${error.message}`);
        return;
      }
    } else {
      if (order.status === 'CANCELLED') {
        alert('Order yang sudah dibatalkan tidak bisa diubah kembali. Silakan buat order baru.');
        return;
      }
      const { error } = await supabase
        .from('orders')
        .update({ status: nextStatus })
        .eq('id', order.id);
      if (error) {
        alert(`Gagal update status: ${error.message}`);
        return;
      }
    }
    await loadData();
  };

  const handleDownloadPdf = async (order: Order) => {
    setDownloadingId(order.id);
    try {
      await downloadInvoicePdf(order, settings);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopySummary = async (order: Order) => {
    const text = buildWhatsappInvoiceSummary(order, settings);
    await navigator.clipboard.writeText(text);
    setCopiedId(order.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Order &amp; Invoice PDF</h1>
          <p className="text-sm text-slate-500">
            Catat pesanan masuk (stok otomatis berkurang) dan unduh invoice PDF siap kirim.
          </p>
        </div>
        <button
          onClick={openNewOrderModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Order &amp; Invoice</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. invoice, nama pembeli, atau no. WA..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="ALL">Semua Status</option>
          {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
            <option key={key} value={key}>
              {cfg.label}
            </option>
          ))}
        </select>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
            Memuat daftar order...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <ReceiptText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">Belum ada order tercatat</p>
            <p className="text-xs text-slate-500 mt-1">
              Klik &ldquo;Buat Order &amp; Invoice&rdquo; untuk mencatat barang keluar pertama.
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const st = ORDER_STATUS_CONFIG[order.status];
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 hover:border-slate-300 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {order.invoice_number}
                      </span>
                      <span className="text-xs text-slate-500">{formatDate(order.created_at)}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${st.bg} ${st.color}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-slate-900 text-base mt-1">
                      {order.customer_name}
                      {order.customer_phone && (
                        <span className="font-normal text-slate-500 text-xs ml-2">
                          ({order.customer_phone})
                        </span>
                      )}
                    </h3>
                    {order.customer_address && (
                      <p className="text-xs text-slate-500 mt-0.5">{order.customer_address}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={order.status}
                      disabled={order.status === 'CANCELLED'}
                      onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                      className="text-xs font-semibold border border-slate-200 rounded-lg px-2.5 py-2 bg-white disabled:opacity-50"
                    >
                      {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
                        <option key={key} value={key}>
                          {cfg.label}
                        </option>
                      ))}
                    </select>

                    {order.status !== 'CANCELLED' && (
                      <button
                        onClick={() => openEditOrderModal(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleCopySummary(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                    >
                      {copiedId === order.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === order.id ? 'Tersalin!' : 'Salin WA'}</span>
                    </button>

                    <button
                      onClick={() => handleDownloadPdf(order)}
                      disabled={downloadingId === order.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-orange-600 text-white text-xs font-bold transition cursor-pointer"
                    >
                      {downloadingId === order.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      <span>Invoice PDF</span>
                    </button>
                  </div>
                </div>

                {/* Items summary */}
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs space-y-1.5">
                  {(order.order_items || []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2">
                      <span className="text-slate-700">
                        <strong className="text-slate-900">{item.quantity}x</strong> {item.product_name}{' '}
                        <span className="text-slate-400">
                          ({[item.product_series, item.product_condition].filter(Boolean).join(', ')})
                        </span>
                      </span>
                      <span className="font-semibold text-slate-800 shrink-0">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  ))}
                  <div className="pt-2 mt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">
                      Ongkir: {order.shipping_cost > 0 ? formatRupiah(order.shipping_cost) : 'Gratis'}
                      {order.discount > 0 && ` • Diskon: -${formatRupiah(order.discount)}`}
                    </span>
                    <span className="text-sm font-black text-orange-600">
                      Total: {formatRupiah(order.total_amount)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Order Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h2 className="font-bold text-lg text-slate-900">
                  {editingOrder ? `Edit Order (${editingOrder.invoice_number})` : 'Buat Order Baru (Stok Keluar)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingOrder
                    ? 'Tambah/ubah item, ongkir, atau diskon — stok mobil otomatis disesuaikan.'
                    : 'Stok mobil akan otomatis berkurang saat order disimpan.'}
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="p-6 space-y-5">
              {/* Step 1: Pilih Mobil */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  1. Pilih Mobil dari Stok Ready
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Ketik nama mobil untuk menambahkan..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {availableProducts.length === 0 ? (
                    <p className="p-3 text-xs text-slate-400 text-center">
                      Tidak ada produk ready stock yang cocok.
                    </p>
                  ) : (
                    availableProducts.slice(0, 20).map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => addDraftItem(p)}
                        className="w-full px-3.5 py-2 flex items-center justify-between text-left hover:bg-orange-50 transition text-xs cursor-pointer"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-slate-500">
                            {p.series} • {p.condition} • Stok: {p.stock}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-orange-600">
                            {formatRupiah(p.sell_price)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-semibold">
                            + Pilih
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {/* Custom Item (Buket, Protector, Kartu Ucapan, dll.) */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                      <span>Tambah Custom Item (Buket, Protector, Jasa Packing, dll.)</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_ITEM_PRESETS.map((preset) => (
                        <button
                          type="button"
                          key={preset.name}
                          onClick={() => addCustomItem(preset.name, preset.note, preset.price, 1)}
                          className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 hover:border-orange-400 hover:text-orange-600 text-[11px] font-semibold text-slate-600 transition cursor-pointer"
                        >
                          + {preset.name.replace('Jasa Packing ', '')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Nama item (misal: Buket Hot Wheels)"
                      className="sm:col-span-5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Keterangan (opsional)"
                      className="sm:col-span-3 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder="Harga (Rp)"
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addCustomItem()}
                      disabled={!customName.trim()}
                      className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-orange-600 disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>

                {/* Selected Items */}
                {draftItems.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {draftItems.map((item) => (
                      <div
                        key={item.key}
                        className={`flex flex-col sm:flex-row sm:items-center gap-2 justify-between p-3 rounded-xl border ${
                          item.is_custom
                            ? 'bg-blue-50/60 border-blue-200'
                            : 'bg-orange-50/60 border-orange-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {item.is_custom && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">
                                CUSTOM
                              </span>
                            )}
                            <span className="font-bold text-sm text-slate-900 truncate">
                              {item.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.is_custom
                              ? item.condition || 'Item tambahan (tidak memotong stok)'
                              : `${item.series} • ${item.condition} (Maks: ${item.max_stock})`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={1}
                            max={item.max_stock ?? undefined}
                            value={item.quantity}
                            onChange={(e) =>
                              updateDraftItem(
                                item.key,
                                'quantity',
                                parseInt(e.target.value || '1', 10)
                              )
                            }
                            className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-center"
                            title="Qty"
                          />
                          <span className="text-xs text-slate-400">×</span>
                          <input
                            type="number"
                            min={0}
                            value={item.unit_price}
                            onChange={(e) =>
                              updateDraftItem(
                                item.key,
                                'unit_price',
                                parseInt(e.target.value || '0', 10)
                              )
                            }
                            className="w-28 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-right"
                            title="Harga Satuan"
                          />
                          <button
                            type="button"
                            onClick={() => removeDraftItem(item.key)}
                            className="p-1.5 text-red-500 hover:bg-red-100 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 2: Info Pembeli & Invoice */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  2. Data Pembeli &amp; Pengiriman
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. Invoice *
                    </label>
                    <input
                      type="text"
                      required
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Pembeli *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Budi Santoso"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. WhatsApp
                    </label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0812xxxx"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alamat Pengiriman
                  </label>
                  <textarea
                    rows={2}
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Jl. Merdeka No. 10, Jakarta Selatan..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              {/* Step 3: Biaya & Status */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ongkir (Rp) <span className="font-normal text-slate-400">(0 = Gratis)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shippingCost}
                    onChange={(e) => setShippingCost(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Diskon (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pembayaran
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS">QRIS</option>
                    <option value="COD / Ketemu">COD / Ketemu</option>
                    <option value="Marketplace">Marketplace</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="PENDING">Belum Bayar</option>
                    <option value="PAID">Lunas</option>
                    <option value="SHIPPED">Dikirim</option>
                    <option value="COMPLETED">Selesai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Packing / Order
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Packing dus tebal + bubble wrap + protector"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {/* Total & Submit */}
              <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">Grand Total Invoice</div>
                  <div className="text-2xl font-black text-orange-400">
                    {formatRupiah(draftTotal)}
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoDownloadPdf}
                      onChange={(e) => setAutoDownloadPdf(e.target.checked)}
                      className="rounded accent-orange-500"
                    />
                    <span>Langsung download Invoice PDF</span>
                  </label>
                  <button
                    type="submit"
                    disabled={submitting || draftItems.length === 0}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileDown className="w-4 h-4" />
                    )}
                    <span>
                      {submitting
                        ? 'Menyimpan...'
                        : editingOrder
                        ? 'Simpan Perubahan Order'
                        : 'Simpan Order & Potong Stok'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
