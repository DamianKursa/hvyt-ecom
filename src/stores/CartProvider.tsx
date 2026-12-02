// CartProvider.tsx
import { getCurrencyByLocale } from '@/config/currencies';
import { withFreshStock } from '@/lib/orderStock';
import { deepCopy } from '@/utils/functions/functions';
import { getCurrentLanguage, Language } from '@/utils/i18n/config';
import { log } from 'console';
import React, { createContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';

export interface Category {
  id: number;
  name: string;
  slug: string;
}
export interface Product {
  cartKey: string;
  name: string;
  qty: number;
  price: number;
  regular_price?: number | string;
  sale_price?: number | string;
  on_sale?: boolean;
  stock_status?: 'instock' | 'outofstock' | string;
  manage_stock?: boolean;
  stock_quantity?: string | number | null;
  totalPrice: number;
  image: string;
  productId: number;
  slug?: string;
  variationId?: number;
  categories?: Category[];
  attributes?: { [key: string]: string };
  variationOptions?: { [key: string]: { option: string; price: number }[] };
  baselinker_variations?: {
    id: number;
    price: number;
    image?: { src: string };
    stock_quantity?: string | number | null;
    manage_stock?: boolean;
    in_stock?: boolean;
    purchasable?: boolean;
    attributes: { name: string; option: string }[];
  }[];
  availableStock?: number;
  short_description?: string;
  meta_data?: Array<{
    id?: number;
    key: string;
    value: any;
  }>;
  yoast_head_json?: {
    title?: string;
    description?: string;
    canonical?: string;
    [key: string]: any;
  };
  // Currency and language tracking for multi-language support
  currency?: string;
  currencySymbol?: string;
  lang?: Language;

  // Shipping class info
  shipping_class?: string;
	shipping_class_id?: number;
}

export interface Coupon {
  code: string;
  discountValue: number;
  discountType?: 'percent' | 'fixed';
   freeShipping?: boolean;
  allowedCats?: number[];
  allowedProductIds?: number[];
  applicableProductIds?: number[];
  eligibleProductIds?: number[];
  excludedCats?: number[];
  excludedProductIds?: number[];
  excludeSaleItems?: boolean;
  excludeCategoriesOnSale?: number[];
}

export interface Cart {
  products: Product[];
  totalProductsCount: number;
  totalProductsPrice: number;
  coupon?: Coupon;
}

interface CartContextProps {
  cart: Cart | null;
  addCartItem: (product: Product) => void;
  updateCartItem: (cartKey: string, quantity: number) => void;
  removeCartItem: (cartKey: string) => void;
  clearCart: () => void;
  updateCartVariation: (
    cartKey: string,
    attributeName: string,
    newValue: string,
    newVariationId: number
  ) => void;
  applyCoupon: (coupon: Coupon) => void;
  removeCoupon: () => void;
  updateCartItemPrice: (
    cartKey: string,
    newUnitPrice: number,
    extras?: { regular_price?: number | string; sale_price?: number | string; on_sale?: boolean }
  ) => void;
  refreshCartAvailability: () => Promise<void>;
  isUpdatingTranslations: boolean;
}

const STORAGE_KEY = 'woocommerce-cart';

const createEmptyCart = (): Cart => ({
  products: [],
  totalProductsCount: 0,
  totalProductsPrice: 0,
});

const parseCartFromStorage = (value: string | null): Cart | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const products = Array.isArray(parsed.products) ? parsed.products : [];
    const coupon =
      parsed.coupon && typeof parsed.coupon === 'object' ? parsed.coupon : undefined;

    return {
      products,
      totalProductsCount: Number(parsed.totalProductsCount) || 0,
      totalProductsPrice: Number(parsed.totalProductsPrice) || 0,
      coupon,
    };
  } catch (error) {
    console.warn('Failed to parse cart from storage:', error);
    return null;
  }
};

export const CartContext = createContext<CartContextProps>({
  cart: { products: [], totalProductsCount: 0, totalProductsPrice: 0 },
  addCartItem: () => { },
  updateCartItem: () => { },
  removeCartItem: () => { },
  clearCart: () => { },
  updateCartVariation: () => { },
  applyCoupon: () => { },
  removeCoupon: () => { },
  updateCartItemPrice: () => { },
  refreshCartAvailability: async () => { },
  isUpdatingTranslations: false,
});

export const CartProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [cart, setCart] = useState<Cart>(() => createEmptyCart());
  const [isUpdatingTranslations, setIsUpdatingTranslations] = useState(false);
  const prevLanguageRef = useRef<Language | null>(null);
  const cartRef = useRef(cart);
  cartRef.current = cart;

  // const router = useRouter();
  const currentLanguage: Language = getCurrentLanguage();

  const recalculateCartTotals = useCallback((updatedCart: Cart): Cart => {
    const totalProductsPrice = updatedCart.products.reduce(
      (total, product) => total + product.totalPrice,
      0,
    );
    const discountValue = updatedCart.coupon?.discountValue || 0;
    const totalPriceWithDiscount = totalProductsPrice - discountValue;
    const totalProductsCount = updatedCart.products.reduce(
      (count, product) => count + product.qty,
      0,
    );

    return {
      ...updatedCart,
      totalProductsPrice:
        totalPriceWithDiscount >= 0 ? totalPriceWithDiscount : 0,
      totalProductsCount,
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedCart = localStorage.getItem(STORAGE_KEY);
    if (storedCart) {
      const parsed = parseCartFromStorage(storedCart);
      if (parsed) {
        setCart(recalculateCartTotals(parsed));
      }
    }
  }, [recalculateCartTotals]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const parsed = parseCartFromStorage(event.newValue);
      setCart(parsed ? recalculateCartTotals(parsed) : createEmptyCart());
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [recalculateCartTotals]);

  // Save cart to localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  /**
   * Update cart product translations when language changes
   * IMPORTANT: Only updates translatable fields (name, description, attributes, images)
   * PRESERVES: price, regular_price, sale_price, currency, currencySymbol, lang (original purchase values)
   */
  const updateCartProductTranslations = useCallback(async (newLanguage: Language) => {
    if (cart.products.length === 0) return;
    
    setIsUpdatingTranslations(true);

    // setCart( prev => {
    //   const newCart = {...prev};

    //   return recalculateCartTotals(newCart);
    // });
    
    const newCart: Cart = { ...cart };
    
    try {
      const updatedProducts = await Promise.all(
        newCart.products.map(async (item) => {
          try {
            // Fetch product in new language

            // get product slugs and ids for all languages
            const productMultilangIdsResponse = await fetch(`/api/product?idmultilang=${item.productId}`);
            
            if (!productMultilangIdsResponse.ok) {
              throw new Error('No product id found');
            }

            const productMultilangIds = await productMultilangIdsResponse.json();
            const translatedProductId = productMultilangIds?.ids[newLanguage] ? productMultilangIds?.ids[newLanguage] : item.productId;

            const response = await fetch(
              `/api/product?id=${translatedProductId}&lang=${newLanguage}`
            );
            
            if (!response.ok) {
              console.error(`Failed to fetch translation for product ${item.productId}`);
              return item; // Keep original product on error
            }
            
            const translatedProduct = await response.json();

            // Return updated product with translated fields only
            // IMPORTANT: Preserve original price and currency data!
            
            return {
              ...item,
              name: translatedProduct.name || item.name,
              short_description: translatedProduct.short_description || item.short_description,
              attributes: item.attributes, // deepCopy(translatedProduct.attributes),
              // Update images only if different
              image: translatedProduct.images?.[0]?.src || item.image,              

              price: translatedProduct.price,
              regular_price: translatedProduct.regular_price,
              sale_price: translatedProduct.sale_price,
              totalPrice: translatedProduct.price * item.qty,
              currency: translatedProduct.currency || getCurrencyByLocale(newLanguage)?.name,
              currencySymbol: translatedProduct.currencySymbol || getCurrencyByLocale(newLanguage)?.symbol,
              lang: translatedProduct.lang,

              on_sale: translatedProduct.on_sale,
              availableStock: translatedProduct.availableStock,
              variationId: translatedProduct.variationId,
              baselinker_variations: translatedProduct.baselinker_variations,
              variationOptions: translatedProduct.variationOptions,

              shipping_class: translatedProduct.shipping_class,
              shipping_class_id: translatedProduct.shipping_class_id,
            }
          } catch (error) {
            console.error(`Failed to update product ${item.productId}:`, error);
            return item; // Keep original product on error
          }
        })
      );
      
      //add updated products back to cart
      newCart.products = updatedProducts;
 
      setCart(recalculateCartTotals(newCart));
      
    } catch (error) {
      console.error('Failed to update cart translations:', error);
    } finally {
      setIsUpdatingTranslations(false);
    }
  }, [cart.products]);

  // Listen for language changes and update cart product translations
  useEffect(() => {
    // Skip on initial mount
    if (prevLanguageRef.current === null) {
      prevLanguageRef.current = currentLanguage;
      return;
    }
    
    // Only update if language actually changed
    if (prevLanguageRef.current !== currentLanguage && cart.products.length > 0 && !isUpdatingTranslations) {
      prevLanguageRef.current = currentLanguage;
      updateCartProductTranslations(currentLanguage);
    }
  // }, [currentLanguage]);
  }, [currentLanguage, cart.products.length, isUpdatingTranslations, updateCartProductTranslations]);

  const addCartItem = (product: Product) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      const existingProduct = updatedCart.products.find(
        (item) => item.cartKey === product.cartKey,
      );

      if (existingProduct) {
        existingProduct.qty += product.qty;
        existingProduct.totalPrice += product.totalPrice;
      } else {
        updatedCart.products.push({
          ...product,
          attributes: product.attributes || {},
          variationOptions: product.variationOptions || {},
          // Persist sale/pricing flags for coupon logic
          regular_price: (product as any).regular_price,
          sale_price: (product as any).sale_price ?? undefined,
          on_sale:
            (product as any).on_sale ?? (() => {
              const toNum = (v: any) => {
                const s = String(v ?? '').replace(/\s|\u00A0|zł|PLN/gi, '').replace(',', '.');
                const n = Number(s);
                return Number.isFinite(n) ? n : NaN;
              };
              const rp = toNum((product as any).regular_price ?? product.price);
              const sp = toNum((product as any).sale_price ?? 0);
              return Number.isFinite(rp) && Number.isFinite(sp) && sp > 0 && sp < rp;
            })(),
          availableStock: typeof product.availableStock !== 'undefined' ? product.availableStock : Number((product as any).stock_quantity ?? 0),
        });
      }

      return recalculateCartTotals(updatedCart);
    });
  };

  const updateCartItem = (cartKey: string, quantity: number) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart };
      const product = updatedCart.products.find(
        (item) => item.cartKey === cartKey,
      );

      if (product) {
        product.qty = quantity;
        product.totalPrice = product.price * quantity;
      }

      return recalculateCartTotals(updatedCart);
    });
  };

  const updateCartVariation = (
    cartKey: string,
    attributeName: string,  // e.g. “Atrybut produktu: Rozstaw”
    newValue: string,       // e.g. “160 mm”
    newVariationId: number  // 12345
  ) => {
    setCart(prev => {
      const updatedCart = { ...prev };

      // 1 find the old line
      const idx = updatedCart.products.findIndex(p => p.cartKey === cartKey);
      if (idx === -1) return prev;

      const oldItem = updatedCart.products[idx];

      // 2 no change? do nothing
      if (oldItem.variationId === newVariationId) return prev;

      // 3 look‑up the full variation chosen in the modal
      const chosen = oldItem.baselinker_variations?.find(
        v => v.id === newVariationId
      );
      if (!chosen) return prev; // safety

      // 4 build the *new* cart line
      const newItem: Product = {
        ...oldItem,
        cartKey: String(chosen.id),      // <- new key
        variationId: chosen.id,
        price: chosen.price,
        totalPrice: chosen.price * oldItem.qty,
        image:
          chosen.image?.src ||
          oldItem.image ||
          '/fallback-image.jpg',
        regular_price: oldItem.regular_price,
        sale_price: oldItem.sale_price,
        on_sale: oldItem.on_sale,
        availableStock: Number(chosen.stock_quantity ?? 0),
        attributes: {
          ...oldItem.attributes,
          [attributeName]: newValue,
        },
      };

      // 5 replace the array element
      updatedCart.products.splice(idx, 1, newItem);
      return recalculateCartTotals(updatedCart);
    });
  };

  const updateCartItemPrice = (
    cartKey: string,
    newUnitPrice: number,
    extras?: { regular_price?: number | string; sale_price?: number | string; on_sale?: boolean }
  ) => {
    setCart(prevCart => {
      const updatedCart = { ...prevCart };
      const product = updatedCart.products.find(item => item.cartKey === cartKey);
      if (product) {
        product.price = newUnitPrice;
        product.totalPrice = newUnitPrice * product.qty;
        if (extras) {
          if (typeof extras.regular_price !== 'undefined') product.regular_price = extras.regular_price;
          if (typeof extras.sale_price !== 'undefined') product.sale_price = extras.sale_price;
          if (typeof extras.on_sale !== 'undefined') product.on_sale = extras.on_sale as any;
        }
      }
      return recalculateCartTotals(updatedCart);
    });
  };

  const removeCartItem = (cartKey: string) => {
    setCart((prevCart) => {
      const remaining = prevCart.products.filter((p) => p.cartKey !== cartKey);

      let newCoupon = prevCart.coupon;
      if (newCoupon?.allowedCats && newCoupon.allowedCats.length) {
        const stillHas = remaining.some((p) =>
          p.categories?.some((c) => newCoupon!.allowedCats!.includes(c.id)),
        );
        if (!stillHas) {
          newCoupon = undefined;
        }
      }
      if (
        newCoupon &&
        newCoupon.allowedProductIds &&
        newCoupon.allowedProductIds.length
      ) {
        const stillHasAllowedProduct = remaining.some((p) =>
          newCoupon!.allowedProductIds!.includes(p.productId),
        );
        if (!stillHasAllowedProduct) {
          newCoupon = undefined;
        }
      }

      const updatedCart = {
        ...prevCart,
        products: remaining,
        coupon: newCoupon,
      };
      return recalculateCartTotals(updatedCart);
    });
  };

  const clearCart = useCallback(() => {
    setCart((prev) => {
      if (prev.products.length === 0 && !prev.coupon) {
        return prev;
      }
      return createEmptyCart();
    });
  }, []);

  const applyCoupon = (coupon: Coupon) => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart, coupon };
      return recalculateCartTotals(updatedCart);
    });
  };

  const removeCoupon = () => {
    setCart((prevCart) => {
      const updatedCart = { ...prevCart, coupon: undefined };
      return recalculateCartTotals(updatedCart);
    });
  };

  // Ceny zostają z momentu dodania. Odświeżamy tylko stan, żeby koszyk zapamiętany
  // w przeglądarce nie przepuszczał produktów, które w międzyczasie zeszły do zera.
  const refreshCartAvailability = useCallback(async () => {
    const products = cartRef.current.products;
    if (!products.length) return;

    const langById = new Map<number, string>();
    for (const item of products) {
      if (!langById.has(item.productId)) {
        langById.set(item.productId, item.lang || currentLanguage);
      }
    }

    const freshById = new Map<number, Parameters<typeof withFreshStock>[1]>();
    await Promise.all(
      Array.from(langById.entries()).map(async ([id, lang]) => {
        try {
          const response = await fetch(
            `/api/product?id=${id}&lang=${encodeURIComponent(lang)}`,
          );
          if (!response.ok) return;
          freshById.set(id, await response.json());
        } catch (error) {
          console.error(`Failed to refresh stock for product ${id}:`, error);
        }
      }),
    );

    if (freshById.size === 0) return;

    setCart((prev) => {
      let changed = false;
      const nextProducts = prev.products.map((item) => {
        const fresh = freshById.get(item.productId);
        if (!fresh) return item;
        changed = true;
        return withFreshStock(item, fresh);
      });
      if (!changed) return prev;
      return { ...prev, products: nextProducts };
    });
  }, [currentLanguage]);

  return (
    <CartContext.Provider
      value={{
        cart,
        addCartItem,
        updateCartItem,
        removeCartItem,
        clearCart,
        updateCartVariation,
        applyCoupon,
        removeCoupon,
        updateCartItemPrice,
        refreshCartAvailability,
        isUpdatingTranslations,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
