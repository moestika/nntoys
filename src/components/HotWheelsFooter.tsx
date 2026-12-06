import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AtSign, Flame, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { normalizeWhatsapp } from '../lib/format';

/**
 * Footer bertema Hot Wheels dengan animasi nonstop:
 * 1 mobil melaju di lintasan datar -> naik ramp & melompati celah -> mendarat -> loop 360° -> melaju keluar (berulang terus).
 *
 * Akses Admin Tersembunyi:
 * - Klik/tap 5x berturut-turut pada teks copyright "© 2026 nntoys.id"
 * - Atau tekan Ctrl+Shift+A / Cmd+Shift+A di keyboard
 * - Atau buka langsung URL /#/admin
 */
export function HotWheelsFooter() {
  const { settings } = useStore();
  const navigate = useNavigate();
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  // Keyboard shortcut rahasia: Ctrl+Shift+A atau Cmd+Shift+A
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        navigate('/admin');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const handleSecretTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
    }
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      navigate('/admin');
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2000);
  };

  // Path lintasan penuh untuk gerakan mobil (datar -> ramp lompat -> melayang -> mendarat -> loop 360° -> datar)
  const carMotionPath =
    'M -40 150 L 235 150 Q 300 150 350 105 Q 430 42 510 105 Q 560 150 625 150 L 810 150 A 58 58 0 1 0 810 34 A 58 58 0 1 0 810 150 L 1260 150';

  return (
    <footer className="mt-14 bg-slate-950 text-slate-200 overflow-hidden relative border-t-4 border-orange-500">
      {/* Subtle racing grid background glow */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 25% 30%, #f97316 0%, transparent 45%), radial-gradient(circle at 75% 40%, #2563eb 0%, transparent 45%)',
        }}
      />

      {/* Animated Hot Wheels Circuit Track */}
      <div className="relative max-w-7xl mx-auto px-2 sm:px-6 pt-5">
        <div className="w-full overflow-hidden">
          <svg
            viewBox="0 0 1200 185"
            className="w-full h-28 sm:h-40 md:h-44 block select-none"
            preserveAspectRatio="xMidYMax meet"
            aria-label="Animasi mobil Hot Wheels melintasi sirkuit"
          >
            <defs>
              {/* Orange track gradient */}
              <linearGradient id="hwTrackOrange" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ea580c" />
                <stop offset="50%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#fb923c" />
              </linearGradient>

              {/* Flame exhaust gradient */}
              <linearGradient id="hwFlame" x1="100%" y1="50%" x2="0%" y2="50%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="55%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
              </linearGradient>

              {/* Car body metallic red-orange gradient */}
              <linearGradient id="hwCarBody" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="50%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#991b1b" />
              </linearGradient>

              {/* Glow filter for car flame & boost ring */}
              <filter id="hwGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Support Pillars (classic blue Hot Wheels track stands) */}
            <g stroke="#1e3a8a" strokeWidth="5" strokeLinecap="round" opacity="0.8">
              <line x1="342" y1="112" x2="342" y2="176" />
              <line x1="518" y1="112" x2="518" y2="176" />
              <line x1="810" y1="154" x2="810" y2="176" />
              <line x1="765" y1="130" x2="752" y2="176" />
              <line x1="855" y1="130" x2="868" y2="176" />
            </g>
            {/* Support Bases */}
            <g fill="#2563eb" opacity="0.85">
              <rect x="328" y="172" width="28" height="6" rx="3" />
              <rect x="504" y="172" width="28" height="6" rx="3" />
              <rect x="742" y="172" width="136" height="6" rx="3" />
            </g>

            {/* Jump Boost Ring (Fire Ring / Speed Arch at jump apex) */}
            <g opacity="0.75" filter="url(#hwGlow)">
              <ellipse
                cx="430"
                cy="74"
                rx="14"
                ry="30"
                fill="none"
                stroke="#f97316"
                strokeWidth="3.5"
                strokeDasharray="6 4"
              />
              <ellipse
                cx="430"
                cy="74"
                rx="10"
                ry="24"
                fill="none"
                stroke="#fde047"
                strokeWidth="1.5"
              />
            </g>

            {/* Subtle dashed jump trajectory guide */}
            <path
              d="M 355 102 Q 430 42 505 102"
              fill="none"
              stroke="#fb923c"
              strokeWidth="1.5"
              strokeDasharray="5 7"
              opacity="0.35"
            />

            {/* TRACK BACK LAYER: 360° Loop-de-Loop */}
            <circle
              cx="810"
              cy="92"
              r="58"
              fill="none"
              stroke="#9a3412"
              strokeWidth="14"
            />
            <circle
              cx="810"
              cy="92"
              r="58"
              fill="none"
              stroke="url(#hwTrackOrange)"
              strokeWidth="10"
            />
            <circle
              cx="810"
              cy="92"
              r="58"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.6"
              strokeDasharray="10 10"
              opacity="0.7"
            />

            {/* TRACK LEFT + TAKEOFF RAMP (stops before jump gap) */}
            <path
              d="M -20 150 L 235 150 Q 300 150 350 105"
              fill="none"
              stroke="#9a3412"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M -20 150 L 235 150 Q 300 150 350 105"
              fill="none"
              stroke="url(#hwTrackOrange)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M -20 150 L 235 150 Q 300 150 350 105"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.5"
              strokeDasharray="10 10"
              opacity="0.65"
            />

            {/* TRACK LANDING RAMP + FLAT EXIT */}
            <path
              d="M 510 105 Q 560 150 625 150 L 1220 150"
              fill="none"
              stroke="#9a3412"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M 510 105 Q 560 150 625 150 L 1220 150"
              fill="none"
              stroke="url(#hwTrackOrange)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M 510 105 Q 560 150 625 150 L 1220 150"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.5"
              strokeDasharray="10 10"
              opacity="0.65"
            />

            {/* Classic Blue Track Connectors */}
            <g fill="#2563eb" stroke="#60a5fa" strokeWidth="1">
              <rect x="160" y="142" width="12" height="16" rx="2" />
              <rect x="650" y="142" width="12" height="16" rx="2" />
              <rect x="804" y="142" width="12" height="16" rx="2" />
              <rect x="1030" y="142" width="12" height="16" rx="2" />
            </g>

            {/* ANIMATED HOT WHEELS CAR */}
            <g>
              <animateMotion
                dur="6.8s"
                repeatCount="indefinite"
                rotate="auto"
                path={carMotionPath}
              />

              {/* Nitro Flame Exhaust Trail */}
              <path
                d="M -18 -8 Q -32 -12 -42 -8 Q -31 -4 -18 -6 Z"
                fill="url(#hwFlame)"
                filter="url(#hwGlow)"
              >
                <animate
                  attributeName="opacity"
                  values="0.95;0.55;0.95"
                  dur="0.22s"
                  repeatCount="indefinite"
                />
              </path>

              {/* Car Chassis (positioned so wheels sit right on the track at y=0) */}
              <g transform="translate(0, -3)">
                {/* Rear Spoiler */}
                <path d="M -19 -11 L -15 -11 L -14 -7 L -18 -7 Z" fill="#facc15" />
                {/* Lower Body */}
                <path
                  d="M -18 -4 L -17 -10 L -8 -11 L -2 -16 L 9 -15 L 17 -10 L 21 -8 L 21 -4 Z"
                  fill="url(#hwCarBody)"
                  stroke="#fca5a5"
                  strokeWidth="0.6"
                />
                {/* Windshield & Cockpit */}
                <path
                  d="M -6 -11 L -1 -14.8 L 8 -14 L 12 -10.5 Z"
                  fill="#38bdf8"
                  opacity="0.9"
                />
                {/* Racing Stripe */}
                <path d="M -16 -7.5 L 18 -7.5" stroke="#fde047" strokeWidth="1.5" />
                {/* Glowing Headlight Beam */}
                <polygon
                  points="21,-7 36,-11 36,-3"
                  fill="#fef08a"
                  opacity="0.35"
                />
                <circle cx="20.5" cy="-6.5" r="1.4" fill="#fef08a" />

                {/* Rear Wheel */}
                <circle cx="-11" cy="-3" r="4.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
                <circle cx="-11" cy="-3" r="1.8" fill="#f97316" />

                {/* Front Wheel */}
                <circle cx="12" cy="-3" r="4.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
                <circle cx="12" cy="-3" r="1.8" fill="#f97316" />
              </g>
            </g>
          </svg>
        </div>
      </div>

      {/* Racing Checkered Divider */}
      <div
        className="h-2.5 w-full opacity-80"
        style={{
          backgroundImage:
            'repeating-conic-gradient(#ffffff 0% 25%, #0f172a 0% 50%)',
          backgroundSize: '12px 12px',
        }}
      />

      {/* Footer Content */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-7">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-sm">
                <Flame className="w-4 h-4" />
              </span>
              <span className="text-lg font-black tracking-tight text-white">
                {settings.store_name}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md">
              {settings.tagline} — Happy hunting &amp; koleksi terus diecast impianmu!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {settings.whatsapp && (
              <a
                href={`https://wa.me/${normalizeWhatsapp(settings.whatsapp)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
            {settings.instagram && (
              <a
                href={`https://instagram.com/${settings.instagram.replace(/^@/, '')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-300 hover:bg-orange-600 hover:text-white text-xs font-semibold transition"
              >
                <AtSign className="w-3.5 h-3.5" />
                <span>{settings.instagram}</span>
              </a>
            )}
            {settings.address && (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 text-xs">
                <MapPin className="w-3.5 h-3.5 text-orange-400" />
                <span>{settings.address}</span>
              </span>
            )}
          </div>
        </div>

        {/* Bottom Copyright (Tap 5x = Secret Admin Entry) */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <p
            onClick={handleSecretTap}
            className="select-none cursor-default"
          >
            © {new Date().getFullYear()} <strong className="text-slate-300">{settings.store_name}</strong>. All rights reserved.
          </p>
          <p className="text-slate-500">
            Hot Wheels &amp; Diecast Collector Store
          </p>
        </div>
      </div>
    </footer>
  );
}
