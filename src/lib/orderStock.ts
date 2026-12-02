/**
 * Stan magazynowy przy finalizacji zamówienia.
 * Koszyk w przeglądarce trzyma ilości z chwili dodania produktu — tu liczymy je od nowa
 * z aktualnych danych WooCommerce / Baselinker.
 *
 * `available: null` oznacza, że produkt nie ma prowadzonego stanu (można kupić).
 * `unresolved: true` oznacza wariant, którego nie dało się dopasować w danych rodzica.
 */

export interface StockVariation {
  id?: number | string;
  stock_quantity?: string | number | null;
  manage_stock?: boolean;
  in_stock?: boolean;
  purchasable?: boolean;
  attributes?: { name?: string; option?: string }[];
}

export interface StockProduct {
  id?: number | string;
  name?: string;
  stock_quantity?: string | number | null;
  stock_status?: string;
  manage_stock?: boolean;
  baselinker_variations?: StockVariation[];
}

export interface StockSelection {
  variationId?: number | string | null;
  attributes?: Record<string, string> | { key: string; value: string }[];
}

export interface StockDecision {
  available: number | null;
  unresolved: boolean;
}

export interface OrderLineForStock {
  product_id: number;
  variation_id?: number;
  quantity: number;
  meta_data?: { key: string; value: string }[];
}

export interface UnavailableOrderItem {
  product_id: number;
  variation_id?: number;
  name: string;
  requested: number;
  available: number;
}

export interface StockDemand {
  productId: number;
  variationId?: number;
  quantity: number;
  attributes: Record<string, string>;
}

const normalize = (value: unknown): string =>
  String(value ?? '')
    .replace(/[\s-]+/g, '')
    .toLowerCase();

export const parseStockQuantity = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(numeric)) return null;
  return Math.max(0, numeric);
};

const selectionAttributes = (attributes?: StockSelection['attributes']): Record<string, string> => {
  if (!attributes) return {};
  if (Array.isArray(attributes)) {
    return Object.fromEntries(attributes.map((entry) => [entry.key, entry.value]));
  }
  return attributes;
};

const matchVariation = (
  variations: StockVariation[],
  selection: StockSelection,
): StockVariation | undefined => {
  const variationId = selection.variationId;
  if (variationId !== undefined && variationId !== null && variationId !== '') {
    const byId = variations.find((variation) => Number(variation.id) === Number(variationId));
    if (byId) return byId;
  }

  const attributes = selectionAttributes(selection.attributes);
  const names = Object.keys(attributes);
  if (!names.length) return undefined;

  return variations.find(
    (variation) =>
      Array.isArray(variation.attributes) &&
      variation.attributes.length > 0 &&
      variation.attributes.every(
        (attribute) =>
          normalize(attributes[attribute.name || '']) === normalize(attribute.option),
      ),
  );
};

const variationAvailability = (variation: StockVariation): number | null => {
  // Liczba z Baselinkera jest tym, co widać jako „stan”. Flagi in_stock nie nadpisują jej,
  // bo na karcie produktu decyduje właśnie stock_quantity (także 0).
  const quantity = parseStockQuantity(variation.stock_quantity);
  if (quantity !== null) return quantity;
  if (variation.in_stock === false || variation.purchasable === false || variation.manage_stock) {
    return 0;
  }
  return null;
};

const simpleAvailability = (product: StockProduct): number | null => {
  if (product.stock_status === 'outofstock') return 0;
  const quantity = parseStockQuantity(product.stock_quantity);
  if (quantity !== null) return quantity;
  if (product.manage_stock) return 0;
  return null;
};

export const availableStockForSelection = (
  product: StockProduct,
  selection: StockSelection,
): StockDecision => {
  const variations = Array.isArray(product.baselinker_variations)
    ? product.baselinker_variations
    : [];

  if (variations.length > 0) {
    const matched = matchVariation(variations, selection);
    if (!matched) return { available: 0, unresolved: true };
    return { available: variationAvailability(matched), unresolved: false };
  }

  return { available: simpleAvailability(product), unresolved: false };
};

/** Stan wariantu WooCommerce, gdy rodzic nie ma `baselinker_variations`. */
export const stockFromWooVariation = (variation: {
  stock_quantity?: string | number | null;
  stock_status?: string;
  manage_stock?: boolean;
  purchasable?: boolean;
}): number | null => {
  if (variation.purchasable === false || variation.stock_status === 'outofstock') return 0;
  const quantity = parseStockQuantity(variation.stock_quantity);
  if (quantity !== null) return quantity;
  if (variation.manage_stock) return 0;
  if (variation.stock_status === 'instock' || variation.stock_status === 'onbackorder') {
    return null;
  }
  return 0;
};

const metaToAttributes = (
  meta?: { key: string; value: string }[],
): Record<string, string> => {
  const attributes: Record<string, string> = {};
  for (const entry of meta || []) {
    if (!entry?.key) continue;
    attributes[entry.key] = String(entry.value ?? '');
  }
  return attributes;
};

export const collectStockDemand = (lines: OrderLineForStock[]): StockDemand[] => {
  const grouped = new Map<string, StockDemand>();

  for (const line of lines) {
    const productId = Number(line.product_id);
    const variationId = line.variation_id ? Number(line.variation_id) : undefined;
    const attributes = metaToAttributes(line.meta_data);
    const attributeKey = Object.entries(attributes)
      .map(([key, value]) => `${normalize(key)}=${normalize(value)}`)
      .sort()
      .join('|');
    const key = variationId
      ? `${productId}:v:${variationId}`
      : `${productId}:a:${attributeKey}`;

    const existing = grouped.get(key);
    if (existing) {
      existing.quantity += Number(line.quantity);
      continue;
    }

    grouped.set(key, {
      productId,
      variationId: variationId && Number.isFinite(variationId) ? variationId : undefined,
      quantity: Number(line.quantity),
      attributes,
    });
  }

  return Array.from(grouped.values());
};

const variationLabel = (product: StockProduct, variation?: StockVariation): string => {
  const name = product.name || `#${product.id ?? ''}`;
  const options = (variation?.attributes || [])
    .map((attribute) => attribute.option)
    .filter((option): option is string => Boolean(option));
  return options.length ? `${name} (${options.join(', ')})` : name;
};

export const findUnavailableOrderItems = (
  lines: OrderLineForStock[],
  products: StockProduct[],
): { unavailable: UnavailableOrderItem[]; needsVariationLookup: StockDemand[] } => {
  const byId = new Map<number, StockProduct>();
  for (const product of products) {
    const id = Number(product.id);
    if (Number.isFinite(id)) byId.set(id, product);
  }

  const unavailable: UnavailableOrderItem[] = [];
  const needsVariationLookup: StockDemand[] = [];

  for (const demand of collectStockDemand(lines)) {
    const product = byId.get(demand.productId);
    if (!product) {
      unavailable.push({
        product_id: demand.productId,
        variation_id: demand.variationId,
        name: `#${demand.productId}`,
        requested: demand.quantity,
        available: 0,
      });
      continue;
    }

    const decision = availableStockForSelection(product, {
      variationId: demand.variationId,
      attributes: demand.attributes,
    });

    if (decision.unresolved && demand.variationId) {
      needsVariationLookup.push(demand);
      continue;
    }

    const available = decision.available;
    if (available === null) continue;
    if (demand.quantity <= available && available > 0) continue;

    const variations = product.baselinker_variations || [];
    const matched = variations.length
      ? matchVariation(variations, {
          variationId: demand.variationId,
          attributes: demand.attributes,
        })
      : undefined;

    unavailable.push({
      product_id: demand.productId,
      variation_id: demand.variationId,
      name: variationLabel(product, matched),
      requested: demand.quantity,
      available,
    });
  }

  return { unavailable, needsVariationLookup };
};

export const withFreshStock = <
  T extends {
    variationId?: number;
    attributes?: Record<string, string>;
    baselinker_variations?: StockVariation[];
    availableStock?: number;
    stock_status?: string;
    manage_stock?: boolean;
    stock_quantity?: string | number | null;
  },
>(
  item: T,
  fresh: StockProduct,
): T => {
  const freshVariations = Array.isArray(fresh.baselinker_variations)
    ? fresh.baselinker_variations
    : [];
  const currentVariations = Array.isArray(item.baselinker_variations)
    ? item.baselinker_variations
    : [];

  const baselinker_variations = currentVariations.map((variation) => {
    const updated = freshVariations.find(
      (candidate) => Number(candidate.id) === Number(variation.id),
    );
    if (!updated) return variation;
    return {
      ...variation,
      stock_quantity: updated.stock_quantity,
      manage_stock: updated.manage_stock,
      in_stock: updated.in_stock,
      purchasable: updated.purchasable,
    };
  });

  const decision = availableStockForSelection(
    {
      ...fresh,
      baselinker_variations: baselinker_variations.length ? baselinker_variations : freshVariations,
    },
    { variationId: item.variationId, attributes: item.attributes },
  );

  return {
    ...item,
    baselinker_variations,
    stock_status: fresh.stock_status ?? item.stock_status,
    manage_stock:
      typeof fresh.manage_stock === 'boolean' ? fresh.manage_stock : item.manage_stock,
    stock_quantity: fresh.stock_quantity,
    availableStock: typeof decision.available === 'number' ? decision.available : undefined,
  };
};
