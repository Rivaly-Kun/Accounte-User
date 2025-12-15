export const BOOKS_PATH = "adminPortal/inventory/books";

export const CATEGORY_FILTERS = [
  {
    id: "coab",
    label: "Accountancy and Business",
    codes: ["COAB"],
  },
  {
    id: "conahs",
    label: "College of Nursing and Allied Health Sciences",
    codes: ["CONAHS", "NAHS"],
  },
  { id: "chm", label: "Hospitality Management", codes: ["CHM"] },
  {
    id: "polsci",
    label: "Political Science and Governance",
    codes: ["POLSCI"],
  },
  { id: "gened", label: "General Education", codes: ["GENED"] },
];

const DEPARTMENT_LABELS = CATEGORY_FILTERS.reduce((map, category) => {
  category.codes.forEach((code) => {
    map[code] = category.label;
  });
  return map;
}, {});

export const ensureArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((entry, index) =>
        entry
          ? {
              ...entry,
              id: entry.id ?? `book-${index}`,
            }
          : null
      )
      .filter(Boolean);
  }
  return Object.entries(value).map(([key, entry]) => ({
    ...(entry ?? {}),
    id: entry?.id ?? key,
  }));
};

const parseNumericValue = (value) => {
  if (typeof value === "number" && !Number.isNaN(value)) {
    return value;
  }

  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.]/g, "");
    if (!cleaned) return 0;
    const numeric = Number(cleaned);
    return Number.isNaN(numeric) ? 0 : numeric;
  }

  const numeric = Number(value);
  return Number.isNaN(numeric) ? 0 : numeric;
};

export const normalizeBookEntry = (book = {}) => ({
  ...book,
  department: book.department ?? "GENED",
  title: book.title ?? "Untitled Listing",
  condition: book.condition ?? "pre-owned",
  quantity: Number(book.quantity ?? 1),
  askingPrice: parseNumericValue(book.askingPrice),
  estimatedValue: parseNumericValue(
    book.estimatedValue ?? book.marketPrice ?? book.marketValue
  ),
});

export const normalizeBooks = (raw) =>
  ensureArray(raw)
    .map(normalizeBookEntry)
    .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));

export const formatPeso = (value) => {
  const numeric = Number(value) || 0;
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(numeric);
};

export const departmentLabel = (code) =>
  DEPARTMENT_LABELS[code] ?? "General Education";
