"use client";

import { IconStar } from "./icons";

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
      className={`grid cursor-pointer place-items-center rounded-lg p-1.5 transition hover:bg-[#e7bb6b]/10 ${
        active ? "text-[#e7bb6b]" : "text-[#5f6674] hover:text-[#a1a8b5]"
      }`}
    >
      <IconStar size={size} filled={active} />
    </button>
  );
}
