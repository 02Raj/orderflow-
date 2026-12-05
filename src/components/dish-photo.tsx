"use client";

import { ChangeEvent, useState } from "react";
import { api } from "@/lib/api";
import { compressPhoto } from "@/lib/image-compress";
import type { MenuItem } from "@/lib/types";

export function DishPhotoDialog({
  item,
  token,
  onSaved,
  onClose,
}: {
  item: MenuItem;
  token: string;
  onSaved: (item: MenuItem) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<"" | "upload" | "remove">("");
  const [error, setError] = useState("");

  async function run(kind: "upload" | "remove", request: () => Promise<MenuItem>) {
    setBusy(kind);
    setError("");
    try {
      onSaved(await request());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the photo.");
    } finally {
      setBusy("");
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    void run("upload", async () => {
      const photo = await compressPhoto(file);
      return api<MenuItem>(`/menu/items/${item.id}/image`, {
        method: "POST",
        token,
        body: photo,
        headers: { "content-type": photo.type },
      });
    });
  }

  return (
    <dialog
      ref={(node) => { if (node && !node.open) node.showModal(); }}
      onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
      aria-labelledby="photo-title"
      className="card fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto p-5 backdrop:bg-black/50"
    >
      <h2 id="photo-title" className="display text-2xl">Photo for {item.name}</h2>
      <div className="mt-4 grid aspect-[4/3] place-items-center overflow-hidden rounded-xl border border-[var(--rule)] bg-[var(--paper)]">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={`Current photo of ${item.name}`} className="h-full w-full object-cover" />
        ) : (
          <p className="text-sm text-[var(--ink-soft)]">No photo yet</p>
        )}
      </div>
      <p className="mt-3 text-xs text-[var(--ink-soft)]">
        Photos are resized and compressed on this device before upload. Location data is removed.
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-[var(--chili-dark)]">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <label className={`btn btn-ink ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
          {busy === "upload" ? "Uploading…" : item.imageUrl ? "Replace photo" : "Upload photo"}
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={choose} />
        </label>
        {item.imageUrl ? (
          <button
            type="button"
            disabled={!!busy}
            className="btn btn-ghost"
            onClick={() => run("remove", () => api<MenuItem>(`/menu/items/${item.id}/image`, { method: "DELETE", token }))}
          >
            {busy === "remove" ? "Removing…" : "Remove"}
          </button>
        ) : null}
        <button type="button" disabled={!!busy} className="btn btn-ghost" onClick={onClose}>Done</button>
      </div>
    </dialog>
  );
}
