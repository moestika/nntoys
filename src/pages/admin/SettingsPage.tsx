import React, { useEffect, useState } from 'react';
import { Check, Loader2, Save, Upload } from 'lucide-react';
import { StoreLogo } from '../../components/StoreLogo';
import { useStore } from '../../contexts/StoreContext';
import { supabase } from '../../lib/supabase';

export function SettingsPage() {
  const { settings, refreshSettings } = useStore();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const fileName = `logo-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('store-assets')
        .upload(fileName, file, { upsert: true });

      if (uploadErr) {
        alert(`Gagal upload logo: ${uploadErr.message}`);
        return;
      }

      const { data } = supabase.storage.from('store-assets').getPublicUrl(fileName);
      setForm((prev) => ({ ...prev, logo_url: data.publicUrl }));
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const { error } = await supabase
        .from('store_settings')
        .upsert({
          id: 1,
          store_name: form.store_name.trim(),
          tagline: form.tagline.trim(),
          whatsapp: form.whatsapp.trim(),
          instagram: form.instagram.trim(),
          address: form.address.trim(),
          bank_info: form.bank_info.trim(),
          logo_url: form.logo_url || null,
          invoice_footer: form.invoice_footer.trim(),
        });

      if (error) throw error;
      await refreshSettings();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      alert(`Gagal menyimpan pengaturan: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Pengaturan Toko &amp; Logo</h1>
        <p className="text-sm text-slate-500">
          Informasi ini otomatis muncul di halaman katalog publik dan kop Invoice PDF.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        {/* Logo Section */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
            Logo Toko (Web &amp; Invoice PDF)
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 inline-flex items-center justify-center min-w-36">
              {form.logo_url ? (
                <img
                  src={form.logo_url}
                  alt="Logo Preview"
                  className="h-12 w-auto object-contain"
                />
              ) : (
                <StoreLogo className="h-10 w-auto" />
              )}
            </div>

            <div className="space-y-2 flex-1">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
                {uploadingLogo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>{uploadingLogo ? 'Mengupload...' : 'Upload Logo (PNG / JPG)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-500">
                Disarankan format PNG transparan agar rapi di web &amp; Invoice PDF. Kamu juga bisa menaruh file{' '}
                <code className="bg-slate-200 px-1 rounded">public/logo.png</code> langsung di repository.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Toko</label>
            <input
              type="text"
              required
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              No. WhatsApp (format 628xxx)
            </label>
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="6281234567890"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Instagram</label>
            <input
              type="text"
              value={form.instagram}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              placeholder="@nntoys.id"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Alamat / Kota Toko
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Info Pembayaran / Rekening (tampil di Invoice PDF)
          </label>
          <textarea
            rows={2}
            value={form.bank_info}
            onChange={(e) => setForm({ ...form, bank_info: e.target.value })}
            placeholder="BCA 1234567890 a.n. Nama Kamu&#10;Mandiri / QRIS tersedia"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Catatan Kaki Invoice (Footer)
          </label>
          <input
            type="text"
            value={form.invoice_footer}
            onChange={(e) => setForm({ ...form, invoice_footer: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
              <Check className="w-4 h-4" /> Tersimpan!
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </form>
    </div>
  );
}
