"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api, errorText, fullName, genderHex, type MemberBrief, type MemberDetail } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { formatDate, formatYear, yearsBetween } from "@/lib/format";
import { Modal } from "@/components/Modal";
import { MemberForm } from "@/components/MemberForm";
import {
  IconEdit,
  IconFlag,
  IconLeaf,
  IconMemorial,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUsers,
  TreeMark,
} from "@/components/icons";

export default function MembersPage() {
  const { t } = usePrefs();
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [q, setQ] = useState("");
  const [gender, setGender] = useState("");
  const [surname, setSurname] = useState("");
  const [generation, setGeneration] = useState("");
  const [marital, setMarital] = useState("");
  const [vital, setVital] = useState("");
  const [siblingsOnly, setSiblingsOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<MemberBrief | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // A slow answer for an old search must not overwrite a newer one.
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const params = new URLSearchParams();
      params.set("limit", "2000");
      if (q.trim()) params.set("q", q.trim());
      const list = await api<MemberBrief[]>(`members?${params.toString()}`);
      if (id !== requestId.current) return;
      setMembers(list);
      setError("");
    } catch (e) {
      if (id !== requestId.current) return;
      setError(errorText(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    // Keep the current list on screen while a new search runs.
    const id = setTimeout(load, 200);
    return () => clearTimeout(id);
  }, [load]);

  const generations = useMemo(
    () => [...new Set(members.map((m) => m.generation))].sort((a, b) => a - b),
    [members]
  );

  const surnames = useMemo(
    () => [...new Set(members.map((m) => m.surname.trim()).filter(Boolean))].sort(),
    [members]
  );

  const shown = useMemo(
    () =>
      members.filter((m) => {
        if (gender && m.gender !== gender) return false;
        if (surname && m.surname.trim().toLowerCase() !== surname.toLowerCase()) return false;
        if (generation !== "" && m.generation !== Number(generation)) return false;
        if (marital) {
          if (marital === "with_spouse") {
            if (!["married", "divorced", "widowed"].includes(m.marital_status)) return false;
          } else if (m.marital_status !== marital) return false;
        }
        if (vital === "alive" && !m.is_alive) return false;
        if (vital === "deceased" && m.is_alive) return false;
        if (siblingsOnly && !(m.sibling_count > 0)) return false;
        return true;
      }),
    [members, gender, surname, generation, marital, vital, siblingsOnly]
  );

  async function remove(m: MemberBrief) {
    if (busyId !== null) return;
    if (!window.confirm(`${t("common.confirm")}\n${m.name} ${m.surname}`)) return;
    setBusyId(m.id);
    try {
      await api(`members/${m.id}`, { method: "DELETE" });
      await load();
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
  }

  function clearFilters() {
    setGender("");
    setSurname("");
    setGeneration("");
    setMarital("");
    setVital("");
    setSiblingsOnly(false);
  }

  const filterCount = [gender, surname, generation, marital, vital].filter(Boolean).length + (siblingsOnly ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <TreeMark size={13} />
            {t("nav.members")}
          </p>
          <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("members.title")}</h1>
          <p className="mt-1 text-sm text-[#8b93a3]">{t("members.subtitle")}</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          <IconPlus size={16} />
          {t("members.add")}
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 focus-within:border-[#4ade80]/50">
          <IconSearch size={15} className="text-[#7f879a]" />
          <input
            className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
            placeholder={t("members.search_ph")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            aria-label={t("common.search")}
            autoComplete="off"
          />
        </div>
        <select className="input max-w-40" value={gender} onChange={(e) => setGender(e.target.value)}
          aria-label={t("members.filter_gender")}>
          <option value="">{t("members.filter_gender")}: {t("members.all")}</option>
          <option value="male">{t("gender.male")}</option>
          <option value="female">{t("gender.female")}</option>
          <option value="other">{t("gender.other")}</option>
        </select>
        <select className="input max-w-44" value={surname} onChange={(e) => setSurname(e.target.value)}
          aria-label={t("members.filter_surname")}>
          <option value="">{t("members.filter_surname")}: {t("members.all")}</option>
          {surnames.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select className="input max-w-40" value={generation} onChange={(e) => setGeneration(e.target.value)}
          aria-label={t("members.filter_generation")}>
          <option value="">{t("members.filter_generation")}: {t("members.all")}</option>
          {generations.map((g) => (
            <option key={g} value={g}>{t("tree.generation_short")} {g + 1}</option>
          ))}
        </select>
        <select className="input max-w-44" value={marital} onChange={(e) => setMarital(e.target.value)}
          aria-label={t("members.filter_marital")}>
          <option value="">{t("members.filter_marital")}: {t("members.all")}</option>
          <option value="married">{t("members.married")}</option>
          <option value="divorced">{t("members.divorced")}</option>
          <option value="widowed">{t("members.widowed")}</option>
          <option value="single">{t("members.single")}</option>
          <option value="with_spouse">{t("members.with_spouse")}</option>
        </select>
        <select className="input max-w-40" value={vital} onChange={(e) => setVital(e.target.value)}
          aria-label={t("members.filter_vital")}>
          <option value="">{t("members.filter_vital")}: {t("members.all")}</option>
          <option value="alive">{t("members.alive")}</option>
          <option value="deceased">{t("members.deceased")}</option>
        </select>
        <button
          type="button"
          className={`chip ${siblingsOnly ? "border-[#4ade80]/50 text-[#4ade80]" : ""}`}
          onClick={() => setSiblingsOnly((v) => !v)}
        >
          {t("members.siblings_only")}
        </button>
        {filterCount > 0 && (
          <button type="button" className="chip" onClick={clearFilters}>
            {t("members.clear_filters")} ({filterCount})
          </button>
        )}
      </div>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && (
        <p className="text-xs text-[#6f7787]" aria-live="polite">
          {shown.length} / {members.length}
        </p>
      )}

      {loading ? (
        <p className="panel text-sm text-[#8b93a3]" aria-live="polite">
          {t("common.loading")}
        </p>
      ) : shown.length === 0 ? (
        <div className="panel py-10 text-center">
          <IconUsers size={28} className="mx-auto text-[#3f4552]" />
          <p className="mt-3 text-sm text-[#8b93a3]">
            {q.trim() || filterCount > 0 ? t("members.no_match") : t("members.empty")}
          </p>
          {members.length > 0 && (
            <button type="button" className="chip mt-4" onClick={clearFilters}>
              {t("members.clear_filters")}
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((m, i) => {
            const age = m.is_alive ? yearsBetween(m.dob) : null;
            return (
              <div
                key={m.id}
                className="panel-hover rise flex min-w-0 items-center gap-3 !p-3.5"
                style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}
              >
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 bg-[#0d1511] text-sm font-semibold"
                  style={{ borderColor: genderHex(m.gender), color: genderHex(m.gender) }}
                >
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/members/${m.id}`} className="flex items-center gap-1.5 truncate text-sm font-medium text-[#e9e3d6] hover:text-[#4ade80]">
                    {fullName(m)}
                    {!m.is_alive && <IconMemorial size={12} className="shrink-0 text-[#9ca3af]" />}
                    {m.is_alive && <IconLeaf size={12} className="shrink-0 text-[#4ade80]" />}
                    {m.relation_unknown && <IconFlag size={12} className="shrink-0 text-amber-300" />}
                  </Link>
                  <p className="flex flex-wrap items-center gap-x-2 truncate text-[11px] text-[#7f879a]">
                    <span>{t("tree.generation_short")} {m.generation + 1}</span>
                    {m.dob && <span>{formatDate(m.dob)}</span>}
                    {age !== null && (
                      <span>{t("member.age")} {age}</span>
                    )}
                    {!m.is_alive && m.dod && <span>† {formatYear(m.dod)}</span>}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    className="btn-ghost px-2 text-xs"
                    onClick={() => {
                      setEditing(m);
                      setShowForm(true);
                    }}
                    title={t("common.edit")}
                    aria-label={t("common.edit")}
                  >
                    <IconEdit size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2 text-xs hover:!bg-rose-500/10 hover:!text-rose-300"
                    onClick={() => remove(m)}
                    disabled={busyId !== null}
                    title={t("common.delete")}
                    aria-label={t("common.delete")}
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <Modal
          title={editing ? t("members.edit") : t("members.add")}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
        >
          <MemberForm
            initial={editing}
            members={members.filter((m) => m.id !== editing?.id)}
            onClose={() => {
              setShowForm(false);
              setEditing(null);
            }}
            onSaved={(_m: MemberDetail) => {
              setShowForm(false);
              setEditing(null);
              load();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
