"use client";

import { IconClose } from "./icons";

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 py-16 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pop w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0e1118] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-3.5">
          <h2 className="display text-lg text-[#e8f5ec]">{title}</h2>
          <button
            type="button"
            className="grid h-8 w-8 place-items-center rounded-lg text-[#8b93a3] transition hover:bg-white/5 hover:text-[#eae6dc]"
            onClick={onClose}
            aria-label="Close"
          >
            <IconClose size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
