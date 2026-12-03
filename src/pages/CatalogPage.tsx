import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AtSign,
  Car,
  CheckCircle2,
  Filter,
  Lock,
  MessageCircle,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { StoreLogo } from '../components/StoreLogo';
import { SupabaseSetupBanner } from '../components/SupabaseSetupBanner';
import { useStore } from '../contexts/StoreContext';
import {
  buildWhatsappOrderUrl,
  formatRupiah,
  normalizeImageUrl,
  normalizeWhatsapp,
} from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  PRODUCT_CONDITIONS,
  PRODUCT_SERIES_LIST,
  type PublicProduct,
} from '../types/database';

type StockFilter = 'ready' | 'all' | 'sold';
type SortBy = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

interface BagItem {
  product: PublicProduct;
  qty: number;
}

export function CatalogPage() {
  const { settings } = useStore();
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter default: Ready Stock
  const [stockFilter, setStockFilter] = useState<StockFilter>('ready');
  const [search, setSearch] = useState('');
  const [seriesFilter, setSeriesFilter] = useState<string>('ALL');
  const [conditionFilter, setConditionFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortBy>('newest');

  const [selectedProduct, setSelectedProduct] = useState<PublicProduct | null>(null);
  const [bag, setBag] = useState<BagItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);

  useEffect(() => {
    async function loadCatalog() {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      const { data, error: fetchErr } = await supabase
        .from('public_catalog')
        .select('*')
        .order('created_at', { ascending: false });

      if (fetchErr) {
        setError(fetchErr.message);
      } else {
        setProducts((data as PublicProduct[]) || []);
      }
      setLoading(false);
    }
    loadCatalog();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (stockFilter === 'ready' && p.stock <= 0) return false;
      if (stockFilter === 'sold' && p.stock > 0) return false;
      if (seriesFilter !== 'ALL' && p.series !== seriesFilter) return false;
      if (conditionFilter !== 'ALL' && p.condition !== conditionFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.series} ${p.color || ''} ${p.year || ''} ${p.sku || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.sell_price - b.sell_price;
      if (sortBy === 'price_desc') return b.sell_price - a.sell_price;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [products, stockFilter, search, seriesFilter, conditionFilter, sortBy]);

  const readyCount = useMemo(() => products.filter((p) => p.stock > 0).length, [products]);
  const totalBagQty = useMemo(() => bag.reduce((s, item) => s + item.qty, 0), [bag]);
  const totalBagPrice = useMemo(
    () => bag.reduce((s, item) => s + item.qty * item.product.sell_price, 0),
    [bag]
  );

  const addToBag = (product: PublicProduct) => {
    setBag((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateBagQty = (productId: string, delta: number) => {
    setBag((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = Math.min(item.product.stock, item.qty + delta);
          return { ...item, qty: nextQty };
        })
        .filter((item) => item.qty > 0)
    );
  };

  const handleCheckoutWhatsapp = () => {
    if (bag.length === 0) return;
    const phone = normalizeWhatsapp(settings.whatsapp);
    const lines = bag.map(
      (item, idx) =>
        `${idx + 1}. *${item.product.name}* (${item.product.series} - ${item.product.condition})\n   Qty: ${item.qty} x ${formatRupiah(item.product.sell_price)} = ${formatRupiah(item.qty * item.product.sell_price)}`
    );
    const message = `Halo admin ${settings.store_name}! Saya mau order diecast berikut:\n\n${lines.join('\n')}\n\n*Estimasi Total: ${formatRupiah(totalBagPrice)}* (belum termasuk ongkir)\n\nMohon info ketersediaan & total ongkir ya!`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SupabaseSetupBanner />

      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <StoreLogo className="h-10 w-auto" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {settings.instagram && (
              <a
                href={`https://instagram.com/${settings.instagram.replace(/^@/, '')}`}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-orange-600 px-3 py-1.5 rounded-lg hover:bg-orange-50 transition"
              >
                <AtSign className="w-4 h-4" />
                <span>{settings.instagram}</span>
              </a>
            )}

            <button
              onClick={() => setBagOpen(true)}
              className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition shadow-sm cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Keranjang</span>
              {totalBagQty > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-bold bg-white text-orange-600 rounded-full">
                  {totalBagQty}
                </span>
              )}
            </button>

            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-sm font-medium transition"
              title="Masuk Admin Dashboard"
            >
              <Lock className="w-4 h-4" />
              <span className="hidden md:inline">Admin</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-300 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Katalog Online Resmi</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {settings.store_name}
            </h1>
            <p className="text-slate-300 mt-1 text-sm sm:text-base max-w-xl">
              {settings.tagline} — Cek stok diecast terbaru secara real-time dan langsung order via WhatsApp.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white/10 backdrop-blur border border-white/15 rounded-2xl px-5 py-4 shrink-0">
            <div>
              <div className="text-xs text-slate-300 uppercase tracking-wider font-semibold">
                Ready Stock
              </div>
              <div className="text-2xl font-black text-orange-400">
                {readyCount} <span className="text-sm font-medium text-white">item</span>
              </div>
            </div>
            <div className="h-9 w-px bg-white/15" />
            <a
              href={`https://wa.me/${normalizeWhatsapp(settings.whatsapp)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat WA</span>
            </a>
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama mobil, seri, warna, tahun... (misal: Skyline, Porsche, STH)"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
              />
            </div>

            {/* Stock Status Tabs (Default: Ready Stock) */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 shrink-0 self-start lg:self-auto">
              {[
                { key: 'ready', label: 'Ready Stock' },
                { key: 'all', label: 'Semua' },
                { key: 'sold', label: 'Sold Out' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStockFilter(tab.key as StockFilter)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    stockFilter === tab.key
                      ? 'bg-white text-orange-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </div>

            <select
              value={seriesFilter}
              onChange={(e) => setSeriesFilter(e.target.value)}
              className="text-xs sm:text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">Semua Seri</option>
              {PRODUCT_SERIES_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="text-xs sm:text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">Semua Kondisi</option>
              {PRODUCT_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 ml-auto">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortBy)}
                className="text-xs sm:text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:outline-none focus:border-orange-500"
              >
                <option value="newest">Terbaru</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="name_asc">Nama A - Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Catalog Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="aspect-square bg-slate-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                  <div className="h-5 bg-slate-200 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-700">
            <p className="font-semibold">Gagal memuat katalog</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <Car className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-bold text-slate-800 text-lg">Belum ada mobil ditemukan</h3>
            <p className="text-slate-500 text-sm mt-1">
              {products.length === 0
                ? 'Katalog masih kosong. Admin dapat menambahkan produk lewat halaman Admin.'
                : 'Coba ubah kata kunci pencarian atau filter seri/stok.'}
            </p>
          </div>
        ) : (
          <>
            <div className="text-xs font-medium text-slate-500 mb-3">
              Menampilkan <span className="font-bold text-slate-800">{filteredProducts.length}</span> mobil
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => {
                const isSoldOut = product.stock <= 0;
                const inBag = bag.find((b) => b.product.id === product.id);
                return (
                  <div
                    key={product.id}
                    className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md hover:border-orange-300 transition flex flex-col"
                  >
                    <div
                      onClick={() => setSelectedProduct(product)}
                      className="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer"
                    >
                      {product.image_url ? (
                        <img
                          src={normalizeImageUrl(product.image_url) || ''}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover group-hover:scale-105 transition duration-300 ${
                            isSoldOut ? 'grayscale opacity-60' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                          <Car className="w-12 h-12" />
                          <span className="text-[11px] font-medium mt-1">No Photo</span>
                        </div>
                      )}

                      {/* Top Badges */}
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-900/80 text-white backdrop-blur-xs">
                          {product.series}
                        </span>
                      </div>

                      {/* Stock Badge */}
                      <div className="absolute bottom-2.5 right-2.5">
                        {isSoldOut ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-600 text-white shadow-xs">
                            SOLD OUT
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-xs">
                            Stok: {product.stock}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col">
                      <div
                        onClick={() => setSelectedProduct(product)}
                        className="cursor-pointer flex-1"
                      >
                        <h3 className="font-bold text-slate-900 text-sm sm:text-base line-clamp-2 leading-snug group-hover:text-orange-600 transition">
                          {product.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            {product.condition}
                          </span>
                          {product.year && <span>• {product.year}</span>}
                          {product.color && <span>• {product.color}</span>}
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="font-extrabold text-orange-600 text-base sm:text-lg">
                          {formatRupiah(product.sell_price)}
                        </div>
                        {!isSoldOut && (
                          <button
                            onClick={() => addToBag(product)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                              inBag
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-900 text-white hover:bg-orange-600'
                            }`}
                          >
                            {inBag ? `+1 (${inBag.qty})` : '+ Keranjang'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} <strong className="text-slate-700">{settings.store_name}</strong>. {settings.tagline}.
          </p>
          <p>{settings.address}</p>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] bg-slate-100">
              {selectedProduct.image_url ? (
                <img
                  src={normalizeImageUrl(selectedProduct.image_url) || ''}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <Car className="w-16 h-16" />
                </div>
              )}
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-white/90 text-slate-700 hover:bg-white shadow cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-700">
                    {selectedProduct.series}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {selectedProduct.condition}
                  </span>
                  {selectedProduct.year && (
                    <span className="text-slate-500">Tahun {selectedProduct.year}</span>
                  )}
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 mt-2">
                  {selectedProduct.name}
                </h2>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-2xl font-black text-orange-600">
                    {formatRupiah(selectedProduct.sell_price)}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      selectedProduct.stock > 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {selectedProduct.stock > 0
                      ? `Ready Stock (${selectedProduct.stock} pcs)`
                      : 'Sold Out'}
                  </span>
                </div>
              </div>

              {selectedProduct.notes && (
                <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  {selectedProduct.notes}
                </p>
              )}

              {selectedProduct.stock > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    onClick={() => {
                      addToBag(selectedProduct);
                      setSelectedProduct(null);
                      setBagOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-sm text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>+ Keranjang</span>
                  </button>
                  <a
                    href={buildWhatsappOrderUrl(
                      settings.whatsapp,
                      selectedProduct.name,
                      selectedProduct.series,
                      selectedProduct.condition,
                      selectedProduct.sell_price
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Order via WA</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shopping Bag Drawer */}
      {bagOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end"
          onClick={() => setBagOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-orange-600" />
                <h3 className="font-bold text-slate-900">Keranjang Order WA</h3>
              </div>
              <button
                onClick={() => setBagOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {bag.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Keranjang masih kosong.</p>
                  <p className="text-xs mt-1">Pilih mobil dari katalog untuk order sekaligus via WA.</p>
                </div>
              ) : (
                bag.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50"
                  >
                    <div className="w-16 h-16 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                      {item.product.image_url ? (
                        <img
                          src={normalizeImageUrl(item.product.image_url) || ''}
                          alt={item.product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <Car className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-sm text-slate-900 truncate">
                        {item.product.name}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {item.product.series} • {item.product.condition}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="font-bold text-sm text-orange-600">
                          {formatRupiah(item.product.sell_price)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateBagQty(item.product.id, -1)}
                            className="w-6 h-6 rounded bg-white border border-slate-300 text-sm font-bold hover:bg-slate-100 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="text-xs font-bold w-5 text-center">{item.qty}</span>
                          <button
                            onClick={() => updateBagQty(item.product.id, 1)}
                            disabled={item.qty >= item.product.stock}
                            className="w-6 h-6 rounded bg-white border border-slate-300 text-sm font-bold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {bag.length > 0 && (
              <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Estimasi Subtotal ({totalBagQty} unit)</span>
                  <span className="text-lg font-extrabold text-slate-900">
                    {formatRupiah(totalBagPrice)}
                  </span>
                </div>
                <button
                  onClick={handleCheckoutWhatsapp}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Kirim Daftar Order ke WhatsApp</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
