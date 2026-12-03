-- ============================================================================
-- NNTOYS.ID - Supabase Database Schema & Security Setup
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. TABLES

-- Pengaturan Toko (singleton id = 1)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'nntoys.id',
  tagline TEXT NOT NULL DEFAULT 'Hot Wheels & Diecast Collector Store',
  whatsapp TEXT NOT NULL DEFAULT '6281234567890',
  instagram TEXT NOT NULL DEFAULT '@nntoys.id',
  address TEXT NOT NULL DEFAULT 'Indonesia',
  bank_info TEXT NOT NULL DEFAULT 'BCA 1234567890 a.n. nntoys.id',
  logo_url TEXT,
  invoice_footer TEXT NOT NULL DEFAULT 'Terima kasih sudah berbelanja di nntoys.id! Happy hunting!',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.store_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Katalog & Inventory Produk Diecast
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  series TEXT NOT NULL DEFAULT 'Mainline',
  year INTEGER,
  color TEXT,
  condition TEXT NOT NULL DEFAULT 'Card Mint',
  sku TEXT,
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  sell_price INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url TEXT,
  notes TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_stock ON public.products(stock);
CREATE INDEX IF NOT EXISTS idx_products_series ON public.products(series);
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products(name);

-- Tabel Order / Penjualan
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  customer_address TEXT,
  shipping_cost INTEGER NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  discount INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0),
  subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED')),
  payment_method TEXT NOT NULL DEFAULT 'Transfer Bank',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);

-- Item di dalam Order
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  product_series TEXT,
  product_condition TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- Riwayat Mutasi Stok (Masuk / Keluar / Koreksi)
CREATE TABLE IF NOT EXISTS public.stock_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('IN', 'OUT', 'ADJUST', 'CANCEL_RETURN')),
  quantity_change INTEGER NOT NULL,
  previous_stock INTEGER NOT NULL,
  new_stock INTEGER NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_logs_created_at ON public.stock_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_logs_product_id ON public.stock_logs(product_id);

-- 3. PUBLIC CATALOG VIEW (Menyembunyikan harga modal / cost_price dari pembeli)
CREATE OR REPLACE VIEW public.public_catalog AS
SELECT
  id,
  name,
  series,
  year,
  color,
  condition,
  sku,
  sell_price,
  stock,
  image_url,
  notes,
  is_featured,
  created_at
FROM public.products;

-- 4. AUTO-UPDATE updated_at TRIGGER
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_products_updated_at ON public.products;
CREATE TRIGGER set_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_orders_updated_at ON public.orders;
CREATE TRIGGER set_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_store_settings_updated_at ON public.store_settings;
CREATE TRIGGER set_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. ATOMIC RPC FUNCTIONS (Transaksi aman untuk potong/kembalikan stok)

-- Buat order baru + otomatis kurangi stok (untuk item produk) + dukung custom item (buket, protector, dll.)
CREATE OR REPLACE FUNCTION public.create_order_with_stock(
  p_invoice_number TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_address TEXT,
  p_shipping_cost INTEGER,
  p_discount INTEGER,
  p_status TEXT,
  p_payment_method TEXT,
  p_notes TEXT,
  p_items JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID;
  v_item JSONB;
  v_product RECORD;
  v_product_id_text TEXT;
  v_qty INTEGER;
  v_unit_price INTEGER;
  v_custom_name TEXT;
  v_custom_note TEXT;
  v_subtotal INTEGER := 0;
  v_total INTEGER := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan login sebagai admin terlebih dahulu';
  END IF;

  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order harus memiliki minimal 1 item';
  END IF;

  -- Hitung subtotal & validasi stok (hanya untuk item yang punya product_id)
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::INTEGER;
    v_product_id_text := NULLIF(TRIM(COALESCE(v_item->>'product_id', '')), '');

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah item harus lebih dari 0';
    END IF;

    IF v_product_id_text IS NOT NULL THEN
      SELECT * INTO v_product
      FROM public.products
      WHERE id = v_product_id_text::UUID
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Produk tidak ditemukan';
      END IF;

      IF v_product.stock < v_qty THEN
        RAISE EXCEPTION 'Stok tidak cukup untuk % (tersisa %, diminta %)', v_product.name, v_product.stock, v_qty;
      END IF;
    ELSE
      v_custom_name := NULLIF(TRIM(COALESCE(v_item->>'product_name', '')), '');
      IF v_custom_name IS NULL THEN
        RAISE EXCEPTION 'Nama custom item tidak boleh kosong';
      END IF;
    END IF;

    v_subtotal := v_subtotal + (v_qty * v_unit_price);
  END LOOP;

  v_total := GREATEST(0, v_subtotal + COALESCE(p_shipping_cost, 0) - COALESCE(p_discount, 0));

  -- Insert order
  INSERT INTO public.orders (
    invoice_number, customer_name, customer_phone, customer_address,
    shipping_cost, discount, subtotal, total_amount, status, payment_method, notes
  ) VALUES (
    p_invoice_number, p_customer_name, p_customer_phone, p_customer_address,
    COALESCE(p_shipping_cost, 0), COALESCE(p_discount, 0), v_subtotal, v_total,
    COALESCE(p_status, 'PENDING'), COALESCE(p_payment_method, 'Transfer Bank'), p_notes
  ) RETURNING id INTO v_order_id;

  -- Insert items, potong stok (jika produk inventory), dan catat riwayat stok
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::INTEGER;
    v_product_id_text := NULLIF(TRIM(COALESCE(v_item->>'product_id', '')), '');

    IF v_product_id_text IS NOT NULL THEN
      SELECT * INTO v_product
      FROM public.products
      WHERE id = v_product_id_text::UUID;

      INSERT INTO public.order_items (
        order_id, product_id, product_name, product_series, product_condition,
        quantity, unit_price, cost_price, subtotal
      ) VALUES (
        v_order_id, v_product.id, v_product.name, v_product.series, v_product.condition,
        v_qty, v_unit_price, v_product.cost_price, v_qty * v_unit_price
      );

      UPDATE public.products
      SET stock = stock - v_qty
      WHERE id = v_product.id;

      INSERT INTO public.stock_logs (
        product_id, order_id, type, quantity_change, previous_stock, new_stock, note
      ) VALUES (
        v_product.id, v_order_id, 'OUT', -v_qty, v_product.stock, v_product.stock - v_qty,
        'Order ' || p_invoice_number || ' - ' || p_customer_name
      );
    ELSE
      v_custom_name := TRIM(v_item->>'product_name');
      v_custom_note := NULLIF(TRIM(COALESCE(v_item->>'product_condition', '')), '');

      INSERT INTO public.order_items (
        order_id, product_id, product_name, product_series, product_condition,
        quantity, unit_price, cost_price, subtotal
      ) VALUES (
        v_order_id, NULL, v_custom_name,
        COALESCE(NULLIF(TRIM(COALESCE(v_item->>'product_series', '')), ''), 'Tambahan'),
        v_custom_note,
        v_qty, v_unit_price, 0, v_qty * v_unit_price
      );
    END IF;
  END LOOP;

  RETURN v_order_id;
END;
$$;

-- Update order yang sudah ada (tambah/hapus/ubah item, ongkir, diskon, data pembeli) + sinkronisasi stok atomik
CREATE OR REPLACE FUNCTION public.update_order_with_stock(
  p_order_id UUID,
  p_invoice_number TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_address TEXT,
  p_shipping_cost INTEGER,
  p_discount INTEGER,
  p_status TEXT,
  p_payment_method TEXT,
  p_notes TEXT,
  p_items JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_old_item RECORD;
  v_item JSONB;
  v_product RECORD;
  v_product_id_text TEXT;
  v_qty INTEGER;
  v_unit_price INTEGER;
  v_custom_name TEXT;
  v_custom_note TEXT;
  v_subtotal INTEGER := 0;
  v_total INTEGER := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan login sebagai admin terlebih dahulu';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order tidak ditemukan';
  END IF;

  IF v_order.status = 'CANCELLED' THEN
    RAISE EXCEPTION 'Order yang sudah dibatalkan tidak dapat diedit';
  END IF;

  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order harus memiliki minimal 1 item';
  END IF;

  -- 1. Kembalikan stok lama terlebih dahulu (dalam 1 transaksi atomik; jika validasi baru gagal semua rollback)
  FOR v_old_item IN
    SELECT * FROM public.order_items WHERE order_id = p_order_id AND product_id IS NOT NULL
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id = v_old_item.product_id FOR UPDATE;
    IF FOUND THEN
      UPDATE public.products
      SET stock = stock + v_old_item.quantity
      WHERE id = v_product.id;

      INSERT INTO public.stock_logs (
        product_id, order_id, type, quantity_change, previous_stock, new_stock, note
      ) VALUES (
        v_product.id, p_order_id, 'ADJUST', v_old_item.quantity,
        v_product.stock, v_product.stock + v_old_item.quantity,
        'Edit Order ' || p_invoice_number || ' (kembalikan item lama)'
      );
    END IF;
  END LOOP;

  DELETE FROM public.order_items WHERE order_id = p_order_id;

  -- 2. Validasi stok & hitung subtotal untuk item baru
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::INTEGER;
    v_product_id_text := NULLIF(TRIM(COALESCE(v_item->>'product_id', '')), '');

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah item harus lebih dari 0';
    END IF;

    IF v_product_id_text IS NOT NULL THEN
      SELECT * INTO v_product
      FROM public.products
      WHERE id = v_product_id_text::UUID
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Produk tidak ditemukan';
      END IF;

      IF v_product.stock < v_qty THEN
        RAISE EXCEPTION 'Stok tidak cukup untuk % (tersisa %, diminta %)', v_product.name, v_product.stock, v_qty;
      END IF;
    ELSE
      v_custom_name := NULLIF(TRIM(COALESCE(v_item->>'product_name', '')), '');
      IF v_custom_name IS NULL THEN
        RAISE EXCEPTION 'Nama custom item tidak boleh kosong';
      END IF;
    END IF;

    v_subtotal := v_subtotal + (v_qty * v_unit_price);
  END LOOP;

  v_total := GREATEST(0, v_subtotal + COALESCE(p_shipping_cost, 0) - COALESCE(p_discount, 0));

  -- 3. Update header order
  UPDATE public.orders
  SET
    invoice_number = p_invoice_number,
    customer_name = p_customer_name,
    customer_phone = p_customer_phone,
    customer_address = p_customer_address,
    shipping_cost = COALESCE(p_shipping_cost, 0),
    discount = COALESCE(p_discount, 0),
    subtotal = v_subtotal,
    total_amount = v_total,
    status = COALESCE(p_status, v_order.status),
    payment_method = COALESCE(p_payment_method, v_order.payment_method),
    notes = p_notes
  WHERE id = p_order_id;

  -- 4. Insert item baru & potong stok
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::INTEGER;
    v_product_id_text := NULLIF(TRIM(COALESCE(v_item->>'product_id', '')), '');

    IF v_product_id_text IS NOT NULL THEN
      SELECT * INTO v_product
      FROM public.products
      WHERE id = v_product_id_text::UUID;

      INSERT INTO public.order_items (
        order_id, product_id, product_name, product_series, product_condition,
        quantity, unit_price, cost_price, subtotal
      ) VALUES (
        p_order_id, v_product.id, v_product.name, v_product.series, v_product.condition,
        v_qty, v_unit_price, v_product.cost_price, v_qty * v_unit_price
      );

      UPDATE public.products
      SET stock = stock - v_qty
      WHERE id = v_product.id;

      INSERT INTO public.stock_logs (
        product_id, order_id, type, quantity_change, previous_stock, new_stock, note
      ) VALUES (
        v_product.id, p_order_id, 'OUT', -v_qty, v_product.stock, v_product.stock - v_qty,
        'Edit Order ' || p_invoice_number || ' - ' || p_customer_name
      );
    ELSE
      v_custom_name := TRIM(v_item->>'product_name');
      v_custom_note := NULLIF(TRIM(COALESCE(v_item->>'product_condition', '')), '');

      INSERT INTO public.order_items (
        order_id, product_id, product_name, product_series, product_condition,
        quantity, unit_price, cost_price, subtotal
      ) VALUES (
        p_order_id, NULL, v_custom_name,
        COALESCE(NULLIF(TRIM(COALESCE(v_item->>'product_series', '')), ''), 'Tambahan'),
        v_custom_note,
        v_qty, v_unit_price, 0, v_qty * v_unit_price
      );
    END IF;
  END LOOP;

  RETURN p_order_id;
END;
$$;

-- Batalkan order + kembalikan stok otomatis
CREATE OR REPLACE FUNCTION public.cancel_order_and_restore_stock(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_product RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order tidak ditemukan';
  END IF;

  IF v_order.status = 'CANCELLED' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id
  LOOP
    IF v_item.product_id IS NOT NULL THEN
      SELECT * INTO v_product FROM public.products WHERE id = v_item.product_id FOR UPDATE;
      IF FOUND THEN
        UPDATE public.products
        SET stock = stock + v_item.quantity
        WHERE id = v_product.id;

        INSERT INTO public.stock_logs (
          product_id, order_id, type, quantity_change, previous_stock, new_stock, note
        ) VALUES (
          v_product.id, p_order_id, 'CANCEL_RETURN', v_item.quantity,
          v_product.stock, v_product.stock + v_item.quantity,
          'Batal Order ' || v_order.invoice_number
        );
      END IF;
    END IF;
  END LOOP;

  UPDATE public.orders SET status = 'CANCELLED' WHERE id = p_order_id;
END;
$$;

-- Penyesuaian stok manual (Restock / Koreksi)
CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  p_product_id UUID,
  p_delta INTEGER,
  p_type TEXT,
  p_note TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product RECORD;
  v_new_stock INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan';
  END IF;

  v_new_stock := v_product.stock + p_delta;
  IF v_new_stock < 0 THEN
    RAISE EXCEPTION 'Stok akhir tidak boleh negatif';
  END IF;

  UPDATE public.products SET stock = v_new_stock WHERE id = p_product_id;

  INSERT INTO public.stock_logs (
    product_id, type, quantity_change, previous_stock, new_stock, note
  ) VALUES (
    p_product_id, p_type, p_delta, v_product.stock, v_new_stock, p_note
  );

  RETURN v_new_stock;
END;
$$;

-- 6. ROW LEVEL SECURITY (RLS) & GRANTS

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.store_settings TO authenticated;

GRANT SELECT ON public.public_catalog TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_logs TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_order_with_stock(TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_order_with_stock(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_order_and_restore_stock(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_product_stock(UUID, INTEGER, TEXT, TEXT) TO authenticated;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_logs ENABLE ROW LEVEL SECURITY;

-- Store settings: publik boleh baca (untuk katalog & logo), hanya admin boleh ubah
DROP POLICY IF EXISTS "Public can read store settings" ON public.store_settings;
CREATE POLICY "Public can read store settings"
  ON public.store_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can update store settings" ON public.store_settings;
CREATE POLICY "Admin can update store settings"
  ON public.store_settings FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Products: hanya admin bisa akses penuh (termasuk cost_price)
-- Publik mengakses lewat view public_catalog
DROP POLICY IF EXISTS "Admin full access to products" ON public.products;
CREATE POLICY "Admin full access to products"
  ON public.products FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Agar public_catalog view bisa dibaca anon tanpa membuka cost_price secara langsung:
-- Kita buat policy read terbatas atau gunakan security definer pada view (default Postgres view).
GRANT SELECT ON public.public_catalog TO anon, authenticated;

-- Orders, Order Items, Stock Logs: khusus admin (authenticated)
DROP POLICY IF EXISTS "Admin full access to orders" ON public.orders;
CREATE POLICY "Admin full access to orders"
  ON public.orders FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin full access to order_items" ON public.order_items;
CREATE POLICY "Admin full access to order_items"
  ON public.order_items FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin full access to stock_logs" ON public.stock_logs;
CREATE POLICY "Admin full access to stock_logs"
  ON public.stock_logs FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 7. STORAGE BUCKETS (Foto Produk & Logo Toko)
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('store-assets', 'store-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Policy Storage: publik bisa lihat gambar, hanya admin bisa upload/hapus
DROP POLICY IF EXISTS "Public read product images" ON storage.objects;
CREATE POLICY "Public read product images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id IN ('product-images', 'store-assets'));

DROP POLICY IF EXISTS "Admin upload images" ON storage.objects;
CREATE POLICY "Admin upload images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id IN ('product-images', 'store-assets'));

DROP POLICY IF EXISTS "Admin update images" ON storage.objects;
CREATE POLICY "Admin update images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id IN ('product-images', 'store-assets'));

DROP POLICY IF EXISTS "Admin delete images" ON storage.objects;
CREATE POLICY "Admin delete images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id IN ('product-images', 'store-assets'));
