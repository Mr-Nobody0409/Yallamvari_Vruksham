"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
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
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();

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

  const showList = open && !selected;

  useEffect(() => {
    setActive(0);
  }, [q, open]);

  useEffect(() => {
    if (!showList || rows.length === 0) return;
    const el = document.getElementById(`${listId}-${rows[active]?.id}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active, listId, rows, showList]);

  function choose(m: MemberBrief) {
    onChange(String(m.id));
    setOpen(false);
    setQ("");
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!showList) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (rows.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + rows.length) % rows.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(rows.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = rows[Math.min(active, rows.length - 1)];
      if (pick) choose(pick);
    }
  }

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
            onKeyDown={onKeyDown}
            placeholder={placeholder ?? t("member.search_member")}
            autoComplete="off"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              showList && rows[active] ? `${listId}-${rows[active].id}` : undefined
            }
          />
        </div>
      )}

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("member.select_related")}
          className="pop absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#0b120e] p-1 shadow-2xl"
        >
          {rows.length === 0 ? (
            <li className="px-3 py-2 text-xs text-[#7f879a]" role="presentation">
              {t("search.no_results")}
            </li>
          ) : (
            rows.map((m, index) => (
              <li key={m.id} role="presentation">
                <button
                  type="button"
                  id={`${listId}-${m.id}`}
                  role="option"
                  aria-selected={index === active}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    index === active ? "bg-white/8" : "hover:bg-white/6"
                  }`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(m)}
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
            <li className="px-3 pb-1.5 pt-1 text-[10.5px] text-[#5f6674]" role="presentation">
              {t("member.picker_hint")}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
