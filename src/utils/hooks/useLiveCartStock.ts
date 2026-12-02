import { useContext, useEffect, useMemo, useState } from 'react';
import { CartContext, Product } from '@/stores/CartProvider';
import { availableStockForSelection } from '@/lib/orderStock';

/** null = stan nie jest prowadzony */
export const purchasableQuantity = (product: Product): number | null => {
  const decision = availableStockForSelection(product, {
    variationId: product.variationId,
    attributes: product.attributes,
  });
  if (decision.unresolved) return 0;
  return decision.available;
};

export const hasEnoughStock = (product: Product): boolean => {
  const available = purchasableQuantity(product);
  if (available === null) return true;
  return available > 0 && product.qty <= available;
};

const noUnavailable: Product[] = [];

/**
 * Przy wejściu w koszyk / checkout dociąga aktualny stan i wskazuje pozycje,
 * których nie da się już kupić. Sam koszyk zostaje — blokujemy tylko przejście dalej.
 */
export const useLiveCartStock = () => {
  const { cart, refreshCartAvailability } = useContext(CartContext);
  const [stockChecked, setStockChecked] = useState(false);

  const stockKey = (cart?.products ?? [])
    .map((product) => `${product.productId}:${product.variationId ?? ''}`)
    .join('|');

  useEffect(() => {
    let cancelled = false;
    setStockChecked(false);

    if (!stockKey) {
      setStockChecked(true);
      return;
    }

    refreshCartAvailability().finally(() => {
      if (!cancelled) setStockChecked(true);
    });

    return () => {
      cancelled = true;
    };
  }, [stockKey, refreshCartAvailability]);

  const unavailable = useMemo(() => {
    if (!stockChecked) return noUnavailable;
    return (cart?.products ?? []).filter((product) => !hasEnoughStock(product));
  }, [cart, stockChecked]);

  return { unavailable, stockChecked };
};
