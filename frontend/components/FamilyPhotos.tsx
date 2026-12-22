"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorText, photoSrc, type FamilyPhoto } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconCamera, IconClose, IconImage, IconTrash, IconUpload } from "./icons";

export function FamilyPhotos({ familyId, canEdit = true }: { familyId: number; canEdit?: boolean }) {
  const { t } = usePrefs();
  const [photos, setPhotos] = useState<FamilyPhoto[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lightbox, setLightbox] = useState<FamilyPhoto | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setPhotos(await api<FamilyPhoto[]>(`families/${familyId}/photos`));
    } catch (e) {
      setError(errorText(e));
    }
  }, [familyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("caption", caption.trim());
      await api(`families/${familyId}/photos`, { method: "POST", body: form });
      setFile(null);
      setCaption("");
      if (fileRef.current) fileRef.current.value = "";
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(photo: FamilyPhoto) {
    if (!window.confirm(t("common.confirm"))) return;
    try {
      await api(`photos/${photo.id}`, { method: "DELETE" });
      setLightbox(null);
      load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <section className="panel">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="display flex items-center gap-2 text-lg text-[#e6efe9]">
          <IconImage size={17} className="text-[#4ade80]" />
          {t("photo.title")}
          <span className="text-xs font-normal text-[#7f879a]">({photos.length})</span>
        </h2>
        {canEdit && (
          <span className="chip">
            <IconCamera size={13} />
            {t("photo.hint")}
          </span>
        )}
      </div>

      {photos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-black/20 px-4 py-8 text-center">
          <IconImage size={26} className="mx-auto text-[#5f6674]" />
          <p className="mt-3 text-sm text-[#8b93a3]">{t("photo.empty")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => (
            <figure
              key={p.id}
              className="group relative overflow-hidden rounded-xl border border-white/10 bg-black/30"
            >
              <button type="button" onClick={() => setLightbox(p)} className="block aspect-[4/3] w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoSrc(p.id)}
                  alt={p.caption || t("photo.title")}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                  loading="lazy"
                />
              </button>
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pb-2 pt-6 text-[11px] text-[#e3ded2]">
                <span className="line-clamp-1">{p.caption || "—"}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {error && <p className="field-error mt-3">{error}</p>}

      {canEdit && (
        <form onSubmit={upload} className="mt-4 grid gap-2 border-t border-white/8 pt-4 sm:grid-cols-[1fr_1fr_auto]">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="input file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#4ade80]/15 file:px-2.5 file:py-1 file:text-xs file:text-[#4ade80]"
            aria-label={t("photo.add")}
          />
          <input
            className="input"
            placeholder={t("photo.caption_ph")}
            value={caption}
            maxLength={160}
            onChange={(e) => setCaption(e.target.value)}
            aria-label={t("photo.caption")}
          />
          <button type="submit" className="btn-primary" disabled={busy || !file}>
            <IconUpload size={15} />
            {busy ? t("photo.uploading") : t("photo.upload")}
          </button>
        </form>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
        >
          <div className="pop relative max-h-full w-full max-w-3xl overflow-hidden rounded-2xl border border-white/12 bg-[#0b0e14]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoSrc(lightbox.id)}
              alt={lightbox.caption || t("photo.title")}
              className="max-h-[75vh] w-full object-contain"
            />
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm text-[#d3d7de]">{lightbox.caption || "—"}</p>
              {canEdit && (
                <button type="button" className="btn-danger px-2.5 py-1.5 text-xs" onClick={() => remove(lightbox)}>
                  <IconTrash size={14} /> {t("common.delete")}
                </button>
              )}
            </div>
            <button
              type="button"
              className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-black/60 text-[#e3ded2] transition hover:bg-black/90"
              onClick={() => setLightbox(null)}
              aria-label="Close"
            >
              <IconClose size={15} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
