import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, History, RotateCcw } from 'lucide-react';
import { formatDateTime } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { StockLog } from '../../types/database';

export function StockLogsPage() {
  const [logs, setLogs] = useState<StockLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data } = await supabase
        .from('stock_logs')
        .select('*, products(name, series)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (data) setLogs(data as StockLog[]);
      setLoading(false);
    }
    load();
  }, []);

  const filtered = filter === 'ALL' ? logs : logs.filter((l) => l.type === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Riwayat Mutasi Stok</h1>
          <p className="text-sm text-slate-500">
            Catatan otomatis setiap mobil masuk, keluar karena order, atau pembatalan.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium self-start sm:self-auto"
        >
          <option value="ALL">Semua Mutasi</option>
          <option value="OUT">Stok Keluar (Order/Manual)</option>
          <option value="IN">Stok Masuk (Restock)</option>
          <option value="CANCEL_RETURN">Pengembalian Batal Order</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Memuat riwayat stok...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <History className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">Belum ada riwayat mutasi stok.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Waktu</th>
                  <th className="px-4 py-3 font-semibold">Mobil</th>
                  <th className="px-4 py-3 font-semibold">Jenis</th>
                  <th className="px-4 py-3 font-semibold text-center">Perubahan</th>
                  <th className="px-4 py-3 font-semibold text-center">Stok Akhir</th>
                  <th className="px-4 py-3 font-semibold">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((log) => {
                  const isOut = log.quantity_change < 0;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {log.products?.name || 'Produk dihapus'}
                        </div>
                        <div className="text-xs text-slate-500">{log.products?.series || '-'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            log.type === 'OUT'
                              ? 'bg-red-100 text-red-700'
                              : log.type === 'CANCEL_RETURN'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {log.type === 'OUT' ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : log.type === 'CANCEL_RETURN' ? (
                            <RotateCcw className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          )}
                          {log.type === 'OUT'
                            ? 'Keluar'
                            : log.type === 'CANCEL_RETURN'
                            ? 'Retur Batal'
                            : 'Masuk'}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-center font-extrabold ${
                          isOut ? 'text-red-600' : 'text-emerald-600'
                        }`}
                      >
                        {isOut ? log.quantity_change : `+${log.quantity_change}`}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-700 font-semibold">
                        {log.previous_stock} → {log.new_stock}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{log.note || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
