import { AlertTriangle, Database } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export function SupabaseSetupBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-sm text-amber-900">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <div className="flex items-start sm:items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
          <div>
            <span className="font-semibold">Supabase belum terhubung.</span>{' '}
            Salin <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs font-mono">.env.example</code> ke{' '}
            <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs font-mono">.env</code> lalu isi{' '}
            <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs font-mono">VITE_SUPABASE_URL</code> &amp;{' '}
            <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs font-mono">VITE_SUPABASE_ANON_KEY</code>.
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800 shrink-0">
          <Database className="w-4 h-4" />
          <span>SQL Schema: supabase/schema.sql</span>
        </div>
      </div>
    </div>
  );
}
