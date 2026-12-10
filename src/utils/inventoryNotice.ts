/**
 * Annual inventory notice.
 * NEXT_PUBLIC_INVENTORY_NOTICE=true shows the bar and switches PL checkout
 * to cash-on-delivery shipping only.
 */

const parseEnvFlag = (value: string | undefined): boolean => {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
};

export const INVENTORY_NOTICE_MESSAGE =
  'Inwentaryzacja roczna – tymczasowo tylko płatność za pobraniem. Dostawa GRATIS, wysyłka od 2 stycznia 2027.';

export const isInventoryNoticeEnabled = (): boolean =>
  parseEnvFlag(process.env.NEXT_PUBLIC_INVENTORY_NOTICE);

/** The notice and COD-only checkout apply only on the Polish site. */
export const isInventoryNoticeActive = (language: string): boolean =>
  language === 'pl' && isInventoryNoticeEnabled();
