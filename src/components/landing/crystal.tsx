/** The faceted crystal art used across the site (decorative). */
export function Crystal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 300" className={className} aria-hidden>
      <defs>
        <linearGradient id="cw-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3c3a8" stopOpacity="0.95" /><stop offset="1" stopColor="#a94f48" stopOpacity="0.75" /></linearGradient>
        <linearGradient id="cw-b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d98f76" stopOpacity="0.85" /><stop offset="1" stopColor="#5b2a35" stopOpacity="0.85" /></linearGradient>
        <linearGradient id="cw-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3e6" stopOpacity="0.9" /><stop offset="1" stopColor="#c78c86" stopOpacity="0.4" /></linearGradient>
        <radialGradient id="cw-glow" cx="0.5" cy="0.55" r="0.5"><stop offset="0" stopColor="#ffcf9e" stopOpacity="0.9" /><stop offset="1" stopColor="#ffcf9e" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="100" cy="165" rx="70" ry="95" fill="url(#cw-glow)" opacity="0.55" />
      <polygon points="100,8 40,92 100,120" fill="url(#cw-c)" />
      <polygon points="100,8 160,92 100,120" fill="url(#cw-a)" />
      <polygon points="40,92 100,120 100,292" fill="url(#cw-a)" opacity="0.9" />
      <polygon points="160,92 100,120 100,292" fill="url(#cw-b)" />
      <polygon points="40,92 22,150 100,292" fill="url(#cw-b)" opacity="0.8" />
      <polygon points="160,92 178,150 100,292" fill="url(#cw-a)" opacity="0.55" />
      <g stroke="#fff3e6" strokeOpacity="0.45" strokeWidth="0.8" fill="none">
        <polyline points="100,8 40,92 22,150 100,292 178,150 160,92 100,8" />
        <polyline points="40,92 100,120 160,92" />
        <line x1="100" y1="120" x2="100" y2="292" />
      </g>
      <path d="M78 60 L92 40" stroke="#fff" strokeOpacity="0.8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
