"use client";

export function StarButton({
  active,
  onClick,
  label,
  size = 20,
}: {
  active: boolean;
  onClick: () => void;
  label?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`cursor-pointer rounded-md p-1 transition hover:bg-amber-50 ${
        active ? "text-amber-500" : "text-slate-300"
      }`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      >
        <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z" />
      </svg>
    </button>
  );
}
