import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Car,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatRupiah, normalizeImageUrl } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import {
  PRODUCT_CONDITIONS,
  PRODUCT_SERIES_LIST,
  type Product,
} from '../../types/database';

interface ProductFormState {
  name: string;
  series: string;
  year: string;
  color: string;
  condition: string;
  sku: string;
  cost_price: string;
  sell_price: string;
  stock: string;
  image_url: string;
  notes: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  series: 'Mainline',
  year: String(new Date().getFullYear()),
  color: '',
  condition: 'Card Mint',
  sku: '',
  cost_price: '',
  sell_price: '',
  stock: '1',
  image_url: '',
  notes: '',
};

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'ready' | 'empty'>('all');
  const [seriesFilter, setSeriesFilter] = useState('ALL');

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Stock Adjust / Kulakan Modal
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<'IN' | 'OUT' | 'ADJUST'>('IN');
  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustCostPrice, setAdjustCostPrice] = useState('');
  const [adjustSellPrice, setAdjustSellPrice] = useState('');
  const [adjustPriceMode, setAdjustPriceMode] = useState<'average' | 'replace'>('average');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setProducts(data as Product[]);
    setLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'ready' && p.stock <= 0) return false;
      if (stockFilter === 'empty' && p.stock > 0) return false;
      if (seriesFilter !== 'ALL' && p.series !== seriesFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.series} ${p.color || ''} ${p.sku || ''} ${p.condition}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, stockFilter, seriesFilter]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      series: p.series,
      year: p.year ? String(p.year) : '',
      color: p.color || '',
      condition: p.condition,
      sku: p.sku || '',
      cost_price: String(p.cost_price),
      sell_price: String(p.sell_price),
      stock: String(p.stock),
      image_url: p.image_url || '',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('product-images')
        .upload(fileName, file, { upsert: true });

      if (uploadErr) {
        alert(`Gagal upload foto: ${uploadErr.message}`);
        return;
      }

      const { data } = supabase.storage.from('product-images').getPublicUrl(fileName);
      setForm((prev) => ({ ...prev, image_url: data.publicUrl }));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        series: form.series,
        year: form.year ? parseInt(form.year, 10) : null,
        color: form.color.trim() || null,
        condition: form.condition,
        sku: form.sku.trim() || null,
        cost_price: parseInt(form.cost_price || '0', 10) || 0,
        sell_price: parseInt(form.sell_price || '0', 10) || 0,
        stock: parseInt(form.stock || '0', 10) || 0,
        image_url: normalizeImageUrl(form.image_url) || null,
        notes: form.notes.trim() || null,
      };

      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;

        if (inserted && payload.stock > 0) {
          await supabase.from('stock_logs').insert({
            product_id: inserted.id,
            type: 'IN',
            quantity_change: payload.stock,
            previous_stock: 0,
            new_stock: payload.stock,
            note: 'Stok awal produk baru',
          });
        }
      }

      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      alert(`Gagal menyimpan produk: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!confirm(`Hapus "${p.name}" dari inventory?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) {
      alert(`Gagal menghapus: ${error.message}`);
      return;
    }
    await loadProducts();
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustProduct) return;
    const qty = parseInt(adjustQty, 10);
    if (!qty || qty <= 0) return;

    const delta = adjustType === 'OUT' ? -qty : qty;
    setAdjustSaving(true);
    try {
      const parsedNewCost =
        adjustType === 'IN' && adjustCostPrice.trim() !== ''
          ? Math.max(0, parseInt(adjustCostPrice, 10) || 0)
          : null;
      const parsedNewSell =
        adjustType === 'IN' && adjustSellPrice.trim() !== ''
          ? Math.max(0, parseInt(adjustSellPrice, 10) || 0)
          : null;

      let noteText =
        adjustNote.trim() ||
        (adjustType === 'IN'
          ? 'Kulakan / Restock masuk'
          : adjustType === 'OUT'
          ? 'Stok keluar manual'
          : 'Koreksi stok');

      if (adjustType === 'IN' && parsedNewCost !== null) {
        noteText = `${noteText} (Kulak @ ${formatRupiah(parsedNewCost)})`;
      }

      const { error } = await supabase.rpc('adjust_product_stock', {
        p_product_id: adjustProduct.id,
        p_delta: delta,
        p_type: adjustType,
        p_note: noteText,
      });
      if (error) throw error;

      // Update harga kulak / harga jual jika diisi saat kulakan masuk
      if (adjustType === 'IN' && (parsedNewCost !== null || parsedNewSell !== null)) {
        const updates: Partial<Product> = {};
        if (parsedNewCost !== null) {
          if (adjustPriceMode === 'average' && adjustProduct.stock > 0 && adjustProduct.cost_price > 0) {
            const totalUnits = adjustProduct.stock + qty;
            updates.cost_price = Math.round(
              (adjustProduct.stock * adjustProduct.cost_price + qty * parsedNewCost) / totalUnits
            );
          } else {
            updates.cost_price = parsedNewCost;
          }
        }
        if (parsedNewSell !== null) {
          updates.sell_price = parsedNewSell;
        }
        const { error: priceErr } = await supabase
          .from('products')
          .update(updates)
          .eq('id', adjustProduct.id);
        if (priceErr) throw priceErr;
      }

      setAdjustProduct(null);
      setAdjustQty('1');
      setAdjustCostPrice('');
      setAdjustSellPrice('');
      setAdjustNote('');
      await loadProducts();
    } catch (err) {
      alert(`Gagal update stok: ${(err as Error).message}`);
    } finally {
      setAdjustSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Stok Mobil Diecast</h1>
          <p className="text-sm text-slate-500">
            Kelola daftar Hot Wheels, harga kulak/jual, margin profit, dan mutasi stok.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Mobil</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama mobil, seri, warna, SKU..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
          />
        </div>

        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as 'all' | 'ready' | 'empty')}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="all">Semua Stok</option>
          <option value="ready">Ready Stock (&gt; 0)</option>
          <option value="empty">Habis (0)</option>
        </select>

        <select
          value={seriesFilter}
          onChange={(e) => setSeriesFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="ALL">Semua Seri</option>
          {PRODUCT_SERIES_LIST.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-400 text-sm">Memuat daftar mobil...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Car className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">Belum ada data mobil</p>
            <p className="text-xs text-slate-500 mt-1">
              Klik tombol &ldquo;Tambah Mobil&rdquo; untuk mulai mencatat stok.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Mobil</th>
                  <th className="px-4 py-3 font-semibold">Seri &amp; Kondisi</th>
                  <th className="px-4 py-3 font-semibold text-right">Harga Kulak</th>
                  <th className="px-4 py-3 font-semibold text-right">Harga Jual</th>
                  <th className="px-4 py-3 font-semibold text-right">Margin</th>
                  <th className="px-4 py-3 font-semibold text-center">Stok</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.image_url ? (
                            <img
                              src={normalizeImageUrl(p.image_url) || ''}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Car className="w-5 h-5 text-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            {[p.year, p.color, p.sku].filter(Boolean).join(' • ') || '-'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{p.series}</div>
                      <div className="text-xs text-slate-500">{p.condition}</div>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {p.cost_price > 0 ? (
                        formatRupiah(p.cost_price)
                      ) : (
                        <span className="text-xs text-slate-400 italic">Belum diisi</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatRupiah(p.sell_price)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.cost_price > 0 ? (
                        <span
                          className={`text-xs font-bold ${
                            p.sell_price - p.cost_price >= 0
                              ? 'text-emerald-600'
                              : 'text-red-600'
                          }`}
                        >
                          {p.sell_price - p.cost_price >= 0 ? '+' : ''}
                          {formatRupiah(p.sell_price - p.cost_price)}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-300">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                          p.stock <= 0
                            ? 'bg-red-100 text-red-700'
                            : p.stock <= 2
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.stock} pcs
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setAdjustProduct(p);
                            setAdjustType('IN');
                            setAdjustQty('1');
                            setAdjustCostPrice(p.cost_price > 0 ? String(p.cost_price) : '');
                            setAdjustSellPrice(String(p.sell_price));
                            setAdjustPriceMode('average');
                            setAdjustNote('');
                          }}
                          title="Kulakan / Atur Stok"
                          className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                        >
                          <ArrowDownUp className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(p)}
                          title="Edit"
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p)}
                          title="Hapus"
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="font-bold text-lg text-slate-900">
                {editingProduct ? 'Edit Mobil Diecast' : 'Tambah Mobil Diecast'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Mobil / Casting *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Nissan Skyline GT-R (BNR34) Godzilla"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Seri</label>
                  <select
                    value={form.series}
                    onChange={(e) => setForm({ ...form, series: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {PRODUCT_SERIES_LIST.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kondisi</label>
                  <select
                    value={form.condition}
                    onChange={(e) => setForm({ ...form, condition: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {PRODUCT_CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun</label>
                  <input
                    type="number"
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    placeholder="2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Warna</label>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Putih / Biru"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode / SKU
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="HTB32"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Kulak (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.cost_price}
                    onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                    placeholder="15000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Jual (Rp) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.sell_price}
                    onChange={(e) => setForm({ ...form, sell_price: e.target.value })}
                    placeholder="20000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stok {editingProduct ? '(saat ini)' : 'Awal'} *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              {/* Photo upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Foto Produk
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="Paste URL foto / link Google Drive, atau upload →"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                    {uploadingPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{uploadingPhoto ? 'Uploading...' : 'Upload Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {form.image_url && (
                  <img
                    src={normalizeImageUrl(form.image_url) || ''}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="mt-2 h-24 rounded-xl object-cover border border-slate-200"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan (tampil di detail katalog)
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Contoh: Bubble mulus, card ada soft corner kanan bawah."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingProduct ? 'Simpan Perubahan' : 'Simpan Mobil'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Adjust Modal */}
      {adjustProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAdjustProduct(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Kulakan / Atur Stok</h3>
              <button
                onClick={() => setAdjustProduct(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-0.5">
              <div className="font-bold text-slate-900">{adjustProduct.name}</div>
              <div className="text-xs text-slate-500">
                Stok saat ini: <strong className="text-slate-800">{adjustProduct.stock} pcs</strong>
                {' • '}Kulak: <strong className="text-slate-800">{formatRupiah(adjustProduct.cost_price)}</strong>
                {' • '}Jual: <strong className="text-slate-800">{formatRupiah(adjustProduct.sell_price)}</strong>
              </div>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustType('IN')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    adjustType === 'IN'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  + Kulakan / Restock
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('OUT')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    adjustType === 'OUT'
                      ? 'bg-red-50 border-red-500 text-red-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  - Kurangi Stok (Keluar)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah (pcs)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {adjustType === 'IN' && (
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Harga Kulak Baru (Rp)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={adjustCostPrice}
                        onChange={(e) => setAdjustCostPrice(e.target.value)}
                        placeholder="15000"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Harga Jual Baru (Rp)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={adjustSellPrice}
                        onChange={(e) => setAdjustSellPrice(e.target.value)}
                        placeholder="20000"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm"
                      />
                    </div>
                  </div>

                  {adjustProduct.stock > 0 && adjustProduct.cost_price > 0 && (
                    <div className="flex items-center gap-3 text-[11px] text-slate-600">
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="priceMode"
                          checked={adjustPriceMode === 'average'}
                          onChange={() => setAdjustPriceMode('average')}
                          className="accent-emerald-600"
                        />
                        <span>Hitung rata-rata kulak</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="priceMode"
                          checked={adjustPriceMode === 'replace'}
                          onChange={() => setAdjustPriceMode('replace')}
                          className="accent-emerald-600"
                        />
                        <span>Ganti ke harga baru</span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="Contoh: Kulakan dari gantungan / supplier baru"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustProduct(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={adjustSaving}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
                >
                  {adjustSaving ? 'Menyimpan...' : 'Simpan Mutasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
