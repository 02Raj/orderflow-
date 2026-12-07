"use client";

import { PageHeader } from "@/components/ui";
import { AllergenDialog, AllergenStatus } from "@/components/allergen-info";
import { DishPhotoDialog } from "@/components/dish-photo";
import { ModifierGroupEditor } from "@/components/modifier-group-editor";
import { api, formatMoney } from "@/lib/api";
import { dishThumbnail } from "@/lib/dish-thumbnail";
import { parseMenu } from "@/lib/menu-parse";
import { getToken } from "@/lib/session";
import { MenuCategory, MenuItem, Restaurant } from "@/lib/types";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

const fetchMenu = (token: string, signal?: AbortSignal) =>
  api<{ categories: MenuCategory[]; items: MenuItem[] }>("/menu", { token, signal });

export default function MenuPage() {
  const [token, setToken] = useState<string | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [paste, setPaste] = useState("");
  const preview = useMemo(() => parseMenu(paste), [paste]);
  const previewCount = preview.groups.reduce((sum, group) => sum + group.items.length, 0);
  const [itemForm, setItemForm] = useState({
    name: "",
    price: "",
    categoryId: "",
    description: "",
    imageUrl: "",
  });
  const [catName, setCatName] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [setup, setSetup] = useState(false);
  const [stationItem, setStationItem] = useState<MenuItem | null>(null);
  const [stationError, setStationError] = useState("");
  const [savingStation, setSavingStation] = useState(false);
  const [allergenItem, setAllergenItem] = useState<MenuItem | null>(null);
  const [photoItem, setPhotoItem] = useState<MenuItem | null>(null);
  const stations = [...new Set(items.flatMap((item) => item.prepStation ? [item.prepStation] : []))].sort();

  async function reload() {
    if (!token) return;
    const menu = await fetchMenu(token);
    setCategories(menu.categories);
    setItems(menu.items);
    setLoaded(true);
  }

  useEffect(() => {
    const t = getToken();
    if (!t) return;
    const controller = new AbortController();
    const wantsSetup = new URLSearchParams(window.location.search).get("setup") === "1";
    void api<Restaurant>("/restaurant", { token: t, signal: controller.signal }).then(setRestaurant).catch(() => undefined);
    void fetchMenu(t, controller.signal).then((menu) => {
      setCategories(menu.categories);
      setItems(menu.items);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load the menu.");
    }).finally(() => {
      if (controller.signal.aborted) return;
      setLoaded(true);
      setToken(t);
      setSetup(wantsSetup);
    });
    return () => controller.abort();
  }, []);

  async function importMenu(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError("");
    if (previewCount === 0) {
      setError("No dishes found. Put each dish on its own line with its price, e.g. “Fish pie 16.50”.");
      return;
    }
    try {
      await api("/menu/import", { method: "POST", token, json: { text: paste, replace: false } });
      setPaste("");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    }
  }

  async function addCategory(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    await api("/menu/categories", { method: "POST", token, json: { name: catName } });
    setCatName("");
    await reload();
  }

  async function addItem(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    const priceMinor = Math.round(Number(itemForm.price) * 100);
    await api("/menu/items", {
      method: "POST",
      token,
      json: {
        name: itemForm.name,
        priceMinor,
        categoryId: itemForm.categoryId || undefined,
        description: itemForm.description,
        imageUrl: itemForm.imageUrl || undefined,
      },
    });
    setItemForm({
      name: "",
      price: "",
      categoryId: itemForm.categoryId,
      description: "",
      imageUrl: "",
    });
    await reload();
  }

  async function toggle(item: MenuItem) {
    if (!token) return;
    await api(`/menu/items/${item.id}`, {
      method: "PATCH",
      token,
      json: { isAvailable: !item.isAvailable, unavailableReason: item.isAvailable ? "86" : null },
    });
    await reload();
  }

  const currency = restaurant?.currency ?? "USD";

  async function saveStation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !stationItem || savingStation) return;
    setSavingStation(true);
    setStationError("");
    try {
      const form = new FormData(event.currentTarget);
      const updated = await api<MenuItem>(`/menu/items/${stationItem.id}`, { method: "PATCH", token, json: {
        prepStation: form.get("station"),
        taxCategory: form.get("taxCategory"),
        taxRateBp: form.get("taxRate") === "" ? null : Math.round(Number(form.get("taxRate")) * 100),
        isUpsell: form.get("isUpsell") === "on",
      } });
      setItems((items) => items.map((item) => item.id === updated.id ? updated : item));
      setStationItem(null);
    } catch (error) {
      setStationError(error instanceof Error ? error.message : "Could not save the station.");
    } finally {
      setSavingStation(false);
    }
  }

  function renderItem(item: MenuItem) {
    return (
      <li key={item.id} className="flex items-start justify-between gap-3 py-3">
        <div className="flex gap-3">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              {...dishThumbnail(item.imageUrl, 48)}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-12 w-12 rounded-lg object-cover"
            />
          ) : null}
          <div>
            <p className={!item.isAvailable ? "line-through opacity-60" : ""}>
              {item.name}
            </p>
            {item.description ? (
              <p className="text-xs text-[var(--ink-soft)]">{item.description}</p>
            ) : null}
            {item.modifiers?.length ? (
              <p className="text-xs text-[var(--ink-soft)]">
                {item.modifiers.map((m) => m.name).join(" · ")}
              </p>
            ) : null}
            <AllergenStatus item={item} />
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
          <span>{formatMoney(item.priceMinor, currency, restaurant?.locale)}</span>
          <button className="min-h-9 text-xs underline" onClick={() => { setStationError(""); setStationItem(item); }}>
            {item.prepStation ?? "Assign station"}
          </button>
          <button className="min-h-9 text-xs underline" onClick={() => setAllergenItem(item)}>
            Allergens
          </button>
          <button className="min-h-9 text-xs underline" onClick={() => setPhotoItem(item)}>
            Photo
          </button>
          <button className="text-xs font-medium text-[var(--chili)]" onClick={() => toggle(item)}>
            {item.isAvailable ? "Mark sold out" : "Available"}
          </button>
        </div>
      </li>
    );
  }

  function importForm(className: string) {
    return (
      <form onSubmit={importMenu} className={`card p-4 ${className}`}>
        <textarea
          className="field h-48"
          aria-label="Paste your menu"
          placeholder={"Mains:\nFish pie 16.50\nCaesar salad - £12.50\nDrinks:\nLemonade, 3.50"}
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <p className="mt-2 text-xs text-[var(--ink-soft)]">
          Works with “Dish 12.50”, “Dish - 12.50”, “Dish, £12.50”, “Dish 12.50 AED” and rows copied from a spreadsheet.
        </p>
        {paste.trim() ? (
          <div className="mt-3 rounded-xl bg-[var(--paper)] px-3 py-2.5 text-sm" aria-live="polite">
            <p>
              <strong>{previewCount} {previewCount === 1 ? "dish" : "dishes"}</strong> in {preview.groups.length}{" "}
              {preview.groups.length === 1 ? "category" : "categories"}
              {preview.groups.length ? `: ${preview.groups.map((group) => `${group.category} (${group.items.length})`).join(", ")}` : ""}
            </p>
            {preview.skipped.length ? (
              <details className="mt-1 text-xs text-[var(--ink-soft)]">
                <summary className="cursor-pointer">
                  {preview.skipped.length} {preview.skipped.length === 1 ? "line" : "lines"} without a price will be skipped
                </summary>
                <p className="mt-1">Add a price to a dish line, or end a category name with a colon (“Starters:”).</p>
                <ul className="mt-1 list-disc pl-4">
                  {preview.skipped.slice(0, 8).map((line, i) => <li key={`${i}-${line}`}>{line}</li>)}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
        <button className="btn btn-chili mt-3" disabled={previewCount === 0}>
          {previewCount ? `Import ${previewCount} ${previewCount === 1 ? "dish" : "dishes"}` : "Import menu"}
        </button>
      </form>
    );
  }

  return (
    <div className="grid gap-8 p-5 md:grid-cols-[1fr_320px] md:p-8">
        <div>
          <PageHeader
            kicker="Menu"
            title="Menu"
            copy="Paste the list you already use — from a PDF, website, spreadsheet or your old ordering system. Category on its own line with a colon, then each dish and price."
          />
          {setup ? (
            <div className="mt-4 rounded-xl border border-[#ead7a4] bg-[#fff4d6] px-4 py-3 text-sm">
              {items.some((item) => item.isAvailable) ? (
                <Link href="/app/tables" className="font-semibold underline">Continue to table QR codes</Link>
              ) : "Add an available menu item before sending your first guest order."}
            </div>
          ) : null}
          {error ? <p className="mt-3 text-sm text-[var(--chili)]">{error}</p> : null}

          {!loaded ? (
            <div className="mt-8 skeleton h-64 w-full" />
          ) : categories.length === 0 ? (
            importForm("mt-6")
          ) : (
            <div className="mt-6 space-y-8">
              {categories.map((cat) => (
                <section key={cat.id} className="card p-5">
                  <h2 className="display border-b border-[var(--rule)] pb-2 text-xl">{cat.name}</h2>
                  <ul>
                    {items
                      .filter((item) => item.categoryId === cat.id)
                      .map(renderItem)}
                  </ul>
                </section>
              ))}
              {items.some((item) => !item.categoryId || !categories.some((c) => c.id === item.categoryId)) && (
                <section className="card p-5">
                  <h2 className="display border-b border-[var(--rule)] pb-2 text-xl">Other dishes</h2>
                  <ul>
                    {items
                      .filter((item) => !item.categoryId || !categories.some((c) => c.id === item.categoryId))
                      .map(renderItem)}
                  </ul>
                </section>
              )}
              <details className="card p-4">
                <summary className="cursor-pointer font-semibold">Paste more dishes</summary>
                {importForm("mt-3 border-0 p-0 shadow-none")}
              </details>
            </div>
          )}
        </div>

        {stationItem && <dialog ref={(node) => { if (node && !node.open) node.showModal(); }} onClose={() => setStationItem(null)}
          onCancel={(event) => { if (savingStation) event.preventDefault(); }} aria-labelledby="prep-station-title"
          className="card fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md p-5 backdrop:bg-black/50">
          <h2 id="prep-station-title" className="display text-2xl">Station, tax and upsell for {stationItem.name}</h2>
          <form className="mt-4 space-y-3" onSubmit={saveStation}>
            <label className="block text-sm">Station name
              <input className="field mt-1" name="station" list="existing-prep-stations" maxLength={40} defaultValue={stationItem.prepStation ?? ""} placeholder="e.g. Bar" />
            </label>
            <datalist id="existing-prep-stations">{stations.map((station) => <option key={station} value={station} />)}</datalist>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">Tax category
                <select className="field mt-1" name="taxCategory" defaultValue={stationItem.taxCategory ?? "standard"}>
                  <option value="standard">Standard</option>
                  <option value="reduced">Reduced on takeaway</option>
                  <option value="zero">Zero-rated</option>
                </select>
              </label>
              <label className="block text-sm">Item tax rate (%)
                <input className="field mt-1" name="taxRate" type="number" min={0} max={30} step={0.01} placeholder="Venue rate"
                  defaultValue={stationItem.taxRateBp == null ? "" : stationItem.taxRateBp / 100} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isUpsell" defaultChecked={stationItem.isUpsell ?? false} />
              Suggest at checkout (&ldquo;Add a side or drink?&rdquo;)
            </label>
            <p className="text-sm text-[var(--ink-soft)]">Applies to new tickets. Leave the station blank to clear it, and the rate blank to use the venue rate (e.g. 7% food, 19% drinks in Germany).</p>
            {stationError && <p role="alert" className="text-sm text-[var(--chili-dark)]">{stationError}</p>}
            <div className="flex gap-2"><button disabled={savingStation} className="btn btn-ink">Save station</button>
              <button type="button" disabled={savingStation} className="btn btn-ghost" onClick={() => setStationItem(null)}>Cancel</button></div>
          </form>
        </dialog>}
        {allergenItem && token && (
          <AllergenDialog
            item={allergenItem}
            token={token}
            onClose={() => setAllergenItem(null)}
            onSaved={(updated) => {
              setItems((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
              setAllergenItem(null);
            }}
          />
        )}
        {photoItem && token && (
          <DishPhotoDialog
            item={photoItem}
            token={token}
            onClose={() => setPhotoItem(null)}
            onSaved={(updated) => {
              setItems((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
              setPhotoItem((current) => current && { ...current, ...updated });
            }}
          />
        )}
        <aside className="space-y-6">
          {token && <ModifierGroupEditor items={items} token={token} currency={currency} reload={reload} />}
          <form onSubmit={addCategory} className="card p-4">
            <h3 className="font-semibold">Add category</h3>
            <input
              className="field mt-2"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              required
            />
            <button className="btn btn-ink mt-2 w-full">Add</button>
          </form>
          <form onSubmit={addItem} className="card p-4">
            <h3 className="font-semibold">Add item</h3>
            <select
              className="field mt-2"
              value={itemForm.categoryId}
              onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
            >
              <option value="">Category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              className="field mt-2"
              placeholder="Name"
              required
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
            />
            <input
              className="field mt-2"
              placeholder="Price"
              required
              value={itemForm.price}
              onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
            />
            <input
              className="field mt-2"
              placeholder="Description"
              value={itemForm.description}
              onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
            />
            <input
              className="field mt-2"
              placeholder="Image URL (optional)"
              value={itemForm.imageUrl}
              onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
            />
            <button className="btn btn-ink mt-2 w-full">Add item</button>
          </form>
          <form onSubmit={importMenu} className="card p-4">
            <h3 className="font-semibold">Paste more items</h3>
            <textarea
              className="field mt-2 h-28"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            <button className="btn btn-ghost mt-2 w-full">Import</button>
          </form>
        </aside>
      </div>
  );
}
