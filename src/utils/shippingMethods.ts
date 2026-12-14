import type { ShippingMethod } from '@/types/checkout';

const methodTitle = (method?: { title?: string } | null): string =>
  method?.title?.toLowerCase().trim() ?? '';

/** InPost parcel lockers — Woo title is currently "Paczkomaty 24/7 Inpost". */
export const isPaczkomatyMethod = (
  method?: { title?: string } | null,
): boolean => methodTitle(method).includes('paczkomat');

export const isPunktyGlsMethod = (
  method?: { title?: string } | null,
): boolean => methodTitle(method).includes('punkty gls');

type InventoryCarrier = 'paczkomaty' | 'inpost-courier' | 'gls-courier';

const inventoryCarrier = (title: string): InventoryCarrier | null => {
  if (
    title.includes('zagranica') ||
    title.includes('zadbano') ||
    title.includes('punkty') ||
    title.includes('darmowa')
  ) {
    return null;
  }

  if (title.includes('paczkomat')) return 'paczkomaty';
  if (title.includes('kurier inpost')) return 'inpost-courier';
  if (title.includes('kurier gls')) return 'gls-courier';
  return null;
};

const INVENTORY_COD_TITLES: Record<InventoryCarrier, string> = {
  paczkomaty: 'Paczkomaty 24/7 Inpost Pobranie',
  'inpost-courier': 'Kurier Inpost Pobranie',
  'gls-courier': 'Kurier GLS Pobranie',
};

/**
 * During the inventory notice, Poland checkout offers only the COD variants
 * of InPost lockers, InPost courier and GLS courier.
 * An existing "Pobranie" method wins over the regular one for the same carrier.
 */
export const selectInventoryCodMethods = (
  methods: ShippingMethod[],
): ShippingMethod[] => {
  const grouped = new Map<InventoryCarrier, ShippingMethod[]>();

  methods.forEach((method) => {
    const carrier = inventoryCarrier(methodTitle(method));
    if (!carrier) return;
    const current = grouped.get(carrier) ?? [];
    current.push(method);
    grouped.set(carrier, current);
  });

  const order: InventoryCarrier[] = ['paczkomaty', 'inpost-courier', 'gls-courier'];

  return order.flatMap((carrier) => {
    const matches = grouped.get(carrier);
    if (!matches?.length) return [];

    const preferred =
      matches.find((method) => methodTitle(method).includes('pobranie')) ?? matches[0];

    return [{ ...preferred, title: INVENTORY_COD_TITLES[carrier] }];
  });
};

/** Place InPost lockers first on the shipping list. */
export const placePaczkomatyFirst = (
  methods: ShippingMethod[],
): ShippingMethod[] => {
  const paczkomaty = methods.filter(isPaczkomatyMethod);
  if (paczkomaty.length === 0) return methods;

  const withoutPaczkomaty = methods.filter((method) => !isPaczkomatyMethod(method));
  return [...paczkomaty, ...withoutPaczkomaty];
};
