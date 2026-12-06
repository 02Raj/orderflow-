import { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function I({ size = 18, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export const Icons = {
  floor: (p?: IconProps) => (
    <I {...p}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </I>
  ),
  tickets: (p?: IconProps) => (
    <I {...p}>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </I>
  ),
  kitchen: (p?: IconProps) => (
    <I {...p}>
      <path d="M4 20h16M6 20V9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v11" />
      <path d="M9 7V4M12 7V3M15 7V5" />
    </I>
  ),
  menu: (p?: IconProps) => (
    <I {...p}>
      <path d="M4 6h16M4 12h10M4 18h16" />
    </I>
  ),
  tables: (p?: IconProps) => (
    <I {...p}>
      <rect x="3" y="8" width="18" height="10" rx="2" />
      <path d="M8 8V6M16 8V6M12 18v2" />
    </I>
  ),
  reports: (p?: IconProps) => (
    <I {...p}>
      <path d="M4 19V5M4 19h16" />
      <path d="M8 15l3-4 3 2 5-7" />
    </I>
  ),
  staff: (p?: IconProps) => (
    <I {...p}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5 19a7 7 0 0 1 14 0" />
    </I>
  ),
  settings: (p?: IconProps) => (
    <I {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.2 6.2l1.4 1.4M16.4 16.4l1.4 1.4M17.8 6.2l-1.4 1.4M7.6 16.4l-1.4 1.4" />
    </I>
  ),
  globe: (p?: IconProps) => (
    <I {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </I>
  ),
  chevronDown: (p?: IconProps) => (
    <I {...p}>
      <path d="M6 9l6 6 6-6" />
    </I>
  ),
  arrowRight: (p?: IconProps) => (
    <I {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </I>
  ),
  check: (p?: IconProps) => (
    <I {...p}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </I>
  ),
  clock: (p?: IconProps) => (
    <I {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </I>
  ),
  device: (p?: IconProps) => (
    <I {...p}>
      <rect x="2" y="4" width="14" height="10" rx="1.5" />
      <path d="M6 18h6" />
      <rect x="17" y="8" width="5" height="12" rx="1.2" />
    </I>
  ),
  shield: (p?: IconProps) => (
    <I {...p}>
      <path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z" />
      <path d="M9 12l2 2 4-4" />
    </I>
  ),
  qr: (p?: IconProps) => (
    <I {...p}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3M21 14v.01M17 21h4v-4M14 18v3" />
    </I>
  ),
  coins: (p?: IconProps) => (
    <I {...p}>
      <ellipse cx="9" cy="7" rx="6" ry="3" />
      <path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7" />
      <path d="M9 15v2c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3" />
    </I>
  ),
  wifi: (p?: IconProps) => (
    <I {...p}>
      <path d="M2 8.5a15 15 0 0 1 20 0M5 12a10.5 10.5 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0M12 19h.01" />
    </I>
  ),
  alert: (p?: IconProps) => (
    <I {...p}>
      <path d="M12 3l9.5 17h-19z" />
      <path d="M12 10v4M12 17h.01" />
    </I>
  ),
  reset: (p?: IconProps) => (
    <I {...p}>
      <path d="M4 4v6h6" />
      <path d="M5.5 15a7.5 7.5 0 1 0 1.3-8.2L4 10" />
    </I>
  ),
  phone: (p?: IconProps) => (
    <I {...p}>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </I>
  ),
  bolt: (p?: IconProps) => (
    <I {...p}>
      <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </I>
  ),
  receipt: (p?: IconProps) => (
    <I {...p}>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </I>
  ),
  ban: (p?: IconProps) => (
    <I {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6l12.8 12.8" />
    </I>
  ),
  plus: (p?: IconProps) => (
    <I {...p}>
      <path d="M12 5v14M5 12h14" />
    </I>
  ),
  star: (p?: IconProps) => (
    <I {...p}>
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
    </I>
  ),
  camera: (p?: IconProps) => (
    <I {...p}>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </I>
  ),
  split: (p?: IconProps) => (
    <I {...p}>
      <path d="M12 3v7M12 10l-6 6v5M12 10l6 6v5" />
    </I>
  ),
  minus: (p?: IconProps) => (
    <I {...p}>
      <path d="M5 12h14" />
    </I>
  ),
};
