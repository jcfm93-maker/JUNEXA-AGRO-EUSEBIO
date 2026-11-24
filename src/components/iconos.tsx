// Iconos del diseño JUNEXA Agrocontrol (mismo juego que el prototipo aprobado).
export type NombreIcono =
  | "leaf" | "home" | "trend" | "layers" | "tractor" | "coins" | "cart" | "drop" | "doc"
  | "history" | "list" | "plus" | "users" | "gear" | "info" | "out" | "chev" | "menu" | "x";

export function SpriteIconos() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#1f8f6a"/><stop offset=".55" stopColor="#3fbf7a"/><stop offset="1" stopColor="#8be08f"/></linearGradient>
        <symbol id="i-leaf" viewBox="0 0 64 64"><path d="M8 58C6 34 18 12 58 6c2 30-14 50-42 50-3 0-6 1-8 2z" fill="url(#lg)"/><path d="M12 54c8-14 20-26 38-38" stroke="#0b1d16" strokeWidth="3.2" fill="none" strokeLinecap="round" opacity=".55"/></symbol>
        <symbol id="i-home" viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor"/></symbol>
        <symbol id="i-trend" viewBox="0 0 24 24"><path d="M3 17 9 11l4 4 8-8M15 7h6v6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></symbol>
        <symbol id="i-layers" viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5z" fill="currentColor"/><path d="m3 12.5 9 5 9-5M3 16.5l9 5 9-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></symbol>
        <symbol id="i-tractor" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><circle cx="7" cy="16.5" r="3.5"/><circle cx="18" cy="18" r="2"/><path d="M4 13V6h7l2 6h5a2 2 0 0 1 2 2v2M11 6v6M16 12V8"/></g></symbol>
        <symbol id="i-coins" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7"><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 10v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4M5 14v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/></g></symbol>
        <symbol id="i-cart" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2.4 10.5h10.8L21 7H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/></g></symbol>
        <symbol id="i-drop" viewBox="0 0 24 24"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" fill="none" stroke="currentColor" strokeWidth="1.7"/></symbol>
        <symbol id="i-doc" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 15h6M9 18h4"/></g></symbol>
        <symbol id="i-history" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4M12 8v4.5l3 2"/></g></symbol>
        <symbol id="i-list" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></symbol>
        <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></symbol>
        <symbol id="i-users" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.5 5.2"/></g></symbol>
        <symbol id="i-gear" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></g></symbol>
        <symbol id="i-info" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></g></symbol>
        <symbol id="i-out" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/></g></symbol>
        <symbol id="i-chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></symbol>
        <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></symbol>
        <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></symbol>
      </defs>
    </svg>
  );
}

export function Icono({ nombre, tam, className }: { nombre: NombreIcono; tam?: number; className?: string }) {
  return (
    <svg width={tam} height={tam} className={className} aria-hidden>
      <use href={`#i-${nombre}`} />
    </svg>
  );
}

export function Logo({ tam = 64 }: { tam?: number }) {
  return (
    <>
      <Icono nombre="leaf" tam={tam} />
      <span>
        <span className="w1">JUNEXA</span>
        <span className="w2">Agrocontrol</span>
      </span>
    </>
  );
}
