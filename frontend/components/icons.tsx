type IconProps = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true,
});

export function IconHome({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.8 20v-5.4h4.4V20" />
    </svg>
  );
}

export function IconFamily({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 20.5v-6.2L12 8l9 6.3v6.2" />
      <path d="M7 20.5v-4h4v4M14 20.5v-4h3.5v4" />
      <path d="M12 8V4.5" />
    </svg>
  );
}

export function IconUsers({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.4 20c0-3.1 2.5-5.6 5.6-5.6s5.6 2.5 5.6 5.6" />
      <path d="M16.2 5.2a3 3 0 0 1 0 5.6M17.5 14.7c1.9.6 3.2 2.4 3.2 4.5" />
    </svg>
  );
}

export function IconTree({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 21v-5.5" />
      <path d="M12 15.5 7 12M12 15.5l5-3.5M7 12V8.5M17 12V8.5" />
      <circle cx="7" cy="6.5" r="2.2" />
      <circle cx="17" cy="6.5" r="2.2" />
      <circle cx="12" cy="21" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconSun({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </svg>
  );
}

export function IconMoon({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M20 14.5A8.2 8.2 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

export function IconArrange({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 6h6M4 12h10M4 18h7" />
      <path d="M16.5 8.5 20 12l-3.5 3.5" />
    </svg>
  );
}

export function IconRoute({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="6" cy="6" r="2.4" />
      <circle cx="18" cy="18" r="2.4" />
      <path d="M8.4 6H14a3.5 3.5 0 0 1 0 7h-4a3.5 3.5 0 0 0 0 5h5.6" />
    </svg>
  );
}

export function IconLink({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
      <path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.3 2.3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
    </svg>
  );
}

export function IconSearch({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.2 4.2" />
    </svg>
  );
}

export function IconSettings({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 2.6 14H2.5a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 2.6V2.5a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 16.9 4a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21.4 10h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1Z" />
    </svg>
  );
}

export function IconArchive({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M4.5 9v10.5h15V9" />
      <path d="M10 13h4" />
    </svg>
  );
}

export function IconImage({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="4.5" width="18" height="15" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.6" />
      <path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
    </svg>
  );
}

export function IconCamera({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 8.5h3l1.5-2h9L18 8.5h3v10H3z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  );
}

export function IconPlus({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconClose({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function IconMenu({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </svg>
  );
}

export function IconChevronLeft({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m14 6-6 6 6 6" />
    </svg>
  );
}

export function IconChevronRight({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m10 6 6 6-6 6" />
    </svg>
  );
}

export function IconLogout({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M14.5 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4" />
      <path d="M11 8l-4 4 4 4M7 12h9" />
    </svg>
  );
}

export function IconStar({ size = 18, className, filled }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size, className)} fill={filled ? "currentColor" : "none"}>
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z" />
    </svg>
  );
}

export function IconTrash({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 7h16M9 7V5h6v2M6.5 7l.9 13h9.2l.9-13" />
      <path d="M10.5 11v5M13.5 11v5" />
    </svg>
  );
}

export function IconEdit({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m14.5 6 3 3" />
    </svg>
  );
}

export function IconUpload({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4.5 15v3.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V15" />
    </svg>
  );
}

export function IconChevronDown({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m6 9.5 6 6 6-6" />
    </svg>
  );
}

export function IconArrowUpRight({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

export function TreeMark({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={1.5}>
      <path d="M12 21v-6.5" />
      <path d="M12 14.5 8.5 12M12 16l3.4-2.4M12 11.5V7" />
      <circle cx="8.2" cy="9.6" r="2.4" />
      <circle cx="15.6" cy="9.8" r="2.4" />
      <circle cx="12" cy="5.4" r="2.6" />
    </svg>
  );
}

export function IconLeaf({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M5 19c0-7 5-12 14-12 0 8-5 12-12 12H5Z" />
      <path d="M5 19c3-4 6-6 10-7.5" />
    </svg>
  );
}

export function IconMemorial({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3v9" />
      <path d="M9.5 6.5C9.5 4.6 10.6 3 12 3s2.5 1.6 2.5 3.5S13.4 11 12 11 9.5 8.4 9.5 6.5Z" />
      <path d="M7 21h10M9 21v-3.5A3 3 0 0 1 12 14a3 3 0 0 1 3 3.5V21" />
    </svg>
  );
}

export function IconFlag({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M6 21V4h11l-2 4 2 4H6" />
    </svg>
  );
}

export function IconPin({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 21s6-5.3 6-11a6 6 0 0 0-12 0c0 5.7 6 11 6 11Z" />
      <circle cx="12" cy="10" r="2.2" />
    </svg>
  );
}

export function IconHeart({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 20s-7-4.4-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.6C19 15.6 12 20 12 20Z" />
    </svg>
  );
}
