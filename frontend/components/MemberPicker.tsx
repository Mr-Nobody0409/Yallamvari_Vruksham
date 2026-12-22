"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fullName, genderHex, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconClose, IconSearch } from "./icons";

const MAX_ROWS = 6;

/** Search a short list of members. Newest members of the highest generation come first. */
export function MemberPicker({
  members,
  value,
  onChange,
  id,
  placeholder,
}: {
  members: MemberBrief[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
}) {
  const { t } = usePrefs();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const selected = members.find((m) => String(m.id) === value) ?? null;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = term
      ? members.filter((m) =>
          `${fullName(m)} ${m.village} ${m.surname}`.toLowerCase().includes(term)
        )
      : members;
    return list
      .slice()
      .sort((a, b) => b.generation - a.generation || b.id - a.id)
      .slice(0, MAX_ROWS);
  }, [members, q]);

  return (
    <div ref={boxRef} className="relative">
      {selected ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#4ade80]/30 bg-[#4ade80]/[0.06] px-3 py-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: genderHex(selected.gender) }}
          />
          <span className="min-w-0 flex-1 truncate text-sm text-[#e3ded2]">{fullName(selected)}</span>
          <span className="shrink-0 text-[10px] uppercase tracking-wider text-[#7f879a]">
            {t("tree.generation_short")} {selected.generation + 1}
          </span>
          <button
            type="button"
            className="shrink-0 text-[#7f879a] transition hover:text-rose-300"
            onClick={() => {
              onChange("");
              setQ("");
            }}
            aria-label={t("common.cancel")}
          >
            <IconClose size={13} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 focus-within:border-[#4ade80]/50">
          <IconSearch size={14} className="text-[#7f879a]" />
          <input
            id={id}
            className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            placeholder={placeholder ?? t("member.search_member")}
            autoComplete="off"
          />
        </div>
      )}

      {open && !selected && (
        <ul className="pop absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#0b120e] p-1 shadow-2xl">
          {rows.length === 0 ? (
            <li className="px-3 py-2 text-xs text-[#7f879a]">{t("search.no_results")}</li>
          ) : (
            rows.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/6"
                  onClick={() => {
                    onChange(String(m.id));
                    setOpen(false);
                  }}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: genderHex(m.gender) }}
                  />
                  <span className="min-w-0 flex-1 truncate text-xs text-[#e3ded2]">{fullName(m)}</span>
                  <span className="shrink-0 text-[10px] uppercase tracking-wider text-[#6f7787]">
                    {t("tree.generation_short")} {m.generation + 1}
                  </span>
                </button>
              </li>
            ))
          )}
          {q.trim() === "" && (
            <li className="px-3 pb-1.5 pt-1 text-[10.5px] text-[#5f6674]">{t("member.picker_hint")}</li>
          )}
        </ul>
      )}
    </div>
  );
}
