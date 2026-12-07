// Pure menu paste parser, shared by the server import and the live preview on the menu page.
//
// Accepts what owners actually paste:
//   Mains:                       category header (a line ending with a colon)
//   Fish pie 16.50               name then price
//   Fish pie - 16.50 / Fish pie, 16.50 / Fish pie ...... 16.50
//   Caesar Salad £12.50 / Caesar Salad 12.50 AED / AED 12.50
//   Steak 1,250.00 / Steak 1.250,00 / Steak 12,50
//   Spreadsheet or PDF rows separated by tabs, ";" or "|", or CSV with a header row
//   (Name / Item / Dish, Price, optional Category / Section).

export interface ParsedMenuGroup {
  category: string;
  items: { name: string; priceMinor: number }[];
}

export interface MenuParseResult {
  groups: ParsedMenuGroup[];
  /** Non-blank lines that held neither a category nor a dish with a price. */
  skipped: string[];
}

// Currency markers are only ever removed next to the price, never from inside a dish name
// ("Caesar Salad" must keep its "sar").
// Letter codes need a word boundary so "Caesar" never loses its "sar".
const CURRENCY = String.raw`(?:[$£€₹¥]|\b(?:AED|SAR|QAR|KWD|BHD|OMR|USD|GBP|EUR|CAD|AUD|NZD|INR|Dhs?|Rs)\b\.?)`;
// No spaces inside a number, so "Pizza 2 for 1 10" stays a 10 pizza, not 110.
const NUMBER = String.raw`\d[\d.,]*\d|\d`;
const TRAILING_PRICE = new RegExp(String.raw`^(.*?)[\s.,:;|\-–—=]*(?:${CURRENCY}\s*)?(${NUMBER})\s*(?:${CURRENCY})?\.?\s*$`, "i");
const PRICE_CELL = new RegExp(String.raw`^(?:${CURRENCY}\s*)?(${NUMBER})\s*(?:${CURRENCY})?$`, "i");

/** "12.50", "12,50", "1,250.00", "1.250,00", "1 250" → major units, or null. */
export function parsePriceText(raw: string): number | null {
  let text = raw.replace(/\s/g, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? "." : ",";
    const group = decimal === "." ? "," : ".";
    text = text.split(group).join("").replace(decimal, ".");
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = text.split(sep);
    const tail = parts[parts.length - 1];
    // One separator followed by 1–2 digits is a decimal point; groups of three digits are thousands.
    text = parts.length === 2 && tail.length <= 2 ? `${parts[0]}.${tail}` : parts.join("");
  }
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function cleanName(name: string) {
  return name
    .replace(/^[\s•*·\-–—]+/, "")
    .replace(new RegExp(String.raw`[\s.,:;|\-–—=]*(?:${CURRENCY})?[\s.,:;|\-–—=]*$`, "i"), "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitCells(line: string, delimiter: string) {
  if (delimiter !== ",") return line.split(delimiter).map((cell) => cell.trim());
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i += 1; } else quoted = !quoted;
    } else if (ch === "," && !quoted) { cells.push(cell.trim()); cell = ""; }
    else cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

type Columns = { delimiter: string; name: number; price: number; category: number };

/** A spreadsheet/CSV header row such as "Category, Name, Description, Price". */
function headerColumns(line: string): Columns | null {
  for (const delimiter of ["\t", ";", "|", ","]) {
    if (!line.includes(delimiter)) continue;
    const cells = splitCells(line, delimiter).map((cell) => cell.toLowerCase());
    const name = cells.findIndex((cell) => /^(item|dish|product|menu item)?\s*(name|item|dish|product)$/.test(cell));
    const price = cells.findIndex((cell) => /^(price|amount|cost)\b/.test(cell));
    if (name >= 0 && price >= 0) {
      return { delimiter, name, price, category: cells.findIndex((cell) => /^(category|section|group|course|menu)$/.test(cell)) };
    }
  }
  return null;
}

function priceToMinor(value: number) {
  return Math.round(value * 100);
}

export function parseMenu(text: string): MenuParseResult {
  const groups: ParsedMenuGroup[] = [];
  const skipped: string[] = [];
  const byCategory = new Map<string, ParsedMenuGroup>();
  let current = "Menu";
  let columns: Columns | null = null;

  const add = (category: string, name: string, price: number) => {
    let group = byCategory.get(category);
    if (!group) {
      group = { category, items: [] };
      byCategory.set(category, group);
      groups.push(group);
    }
    group.items.push({ name, priceMinor: priceToMinor(price) });
  };

  for (const rawLine of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (!columns && (columns = headerColumns(line))) continue;

    if (line.endsWith(":") && !/\d\s*:$/.test(line)) {
      current = line.slice(0, -1).replace(/^[\s#•*·\-–—]+/, "").trim() || "Menu";
      continue;
    }

    if (columns) {
      const cells = splitCells(line, columns.delimiter);
      const name = cleanName(cells[columns.name] ?? "");
      const price = parsePriceText((cells[columns.price] ?? "").replace(new RegExp(CURRENCY, "gi"), ""));
      if (name && price !== null) {
        add((columns.category >= 0 && cells[columns.category]) || current, name, price);
        continue;
      }
    }

    // Header-less spreadsheet/PDF rows: first cell is the name, last price-looking cell is the price.
    const delimiter = ["\t", "|", ";"].find((d) => line.includes(d));
    if (delimiter) {
      const cells = splitCells(line, delimiter).filter(Boolean);
      let priceIndex = -1;
      cells.forEach((cell, i) => { if (PRICE_CELL.test(cell)) priceIndex = i; });
      const price = priceIndex > 0 ? parsePriceText(PRICE_CELL.exec(cells[priceIndex])![1]) : null;
      const name = priceIndex > 0 ? cleanName(cells[0]) : "";
      if (name && price !== null) {
        add(current, name, price);
        continue;
      }
    }

    const match = TRAILING_PRICE.exec(line);
    const name = match ? cleanName(match[1]) : "";
    const price = match ? parsePriceText(match[2]) : null;
    if (name && price !== null && /\p{L}/u.test(name)) add(current, name, price);
    else skipped.push(line);
  }

  return { groups, skipped };
}

/** Back-compatible shape used by the import endpoint. */
export function parseMenuText(text: string): ParsedMenuGroup[] {
  return parseMenu(text).groups;
}
