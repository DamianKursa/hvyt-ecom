import React, { useContext, useEffect, useState } from 'react';
import Layout from '@/components/Layout/Layout.component';
import { CartContext, Product } from '@/stores/CartProvider';
import CartProgress from '@/components/Cart/CartProgress';
import CartItems from '@/components/Cart/CartItems';
import CartSummary from '@/components/Cart/CartSummary';
import Link from 'next/link';
import Bestsellers from '@/components/Index/Bestsellers.component';
import { pushGTMEvent } from '@/utils/gtm';
import { useI18n } from '@/utils/hooks/useI18n';
import { purchasableQuantity, useLiveCartStock } from '@/utils/hooks/useLiveCartStock';

const Koszyk: React.FC = () => {
  const {t} = useI18n();
  const { cart, updateCartItem, removeCartItem } = useContext(CartContext);
  const { unavailable, stockChecked } = useLiveCartStock();
  const [mounted, setMounted] = useState(false);
  const [variationMessage, setVariationMessage] = useState<string | null>(null);
  const [cartErrorMessage, setCartErrorMessage] = useState<string | null>(null);

  /**
   * UWAGA: Synchronizacja cen z serwera została WYŁĄCZONA dla wielojęzyczności.
   *
   * Problem: Poprzednia implementacja pobierała ceny z API bez parametru `lang`,
   * co powodowało nadpisywanie cen EUR na PLN (domyślne dla serwera).
   *
   * Ceny zostają z momentu dodania do koszyka. Odświeżany jest tylko stan magazynowy
   * (`useLiveCartStock`), żeby zapamiętany koszyk nie przepuścił produktu ze stanem 0.
   */

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (cart && cart.products && cart.products.length > 0) {
      pushGTMEvent('view_cart', {
        items: cart.products.map((product: Product) => ({
          item_id: product.productId,
          item_name: product.name,
          price: product.price,
          quantity: product.qty,
        })),
      });
    }
  }, [cart]);

  // --- Compute invalid items and update error banner accordingly ---
  useEffect(() => {
    if (!stockChecked) return;
    if (unavailable.length > 0) {
      const names = unavailable.map((p: Product) => `„${p.name}”`).join(', ');
      setCartErrorMessage(t.cart.errors.availabilityOrQuantity.replace('{names}', names));
    } else if (cartErrorMessage) {
      setCartErrorMessage(null);
    }
  }, [unavailable, stockChecked]);

  if (!mounted) return <div>Loading...</div>;

  const handleIncreaseQuantity = (product: Product) => {
    const currentStock = purchasableQuantity(product);

    if (currentStock !== null && currentStock <= 0) {
      const hasVariations = Array.isArray(((product as any).baselinker_variations) || []) && ((product as any).baselinker_variations || []).length > 0;
      if (hasVariations) {
        setCartErrorMessage(t.cart.errors.variantUnavailable.replace('{product}', product.name));
      } else {
        setCartErrorMessage(t.cart.errors.outOfStock.replace('{product}', product.name));
      }
      return;
    }

    if (currentStock !== null && product.qty >= currentStock) {
      console.log(`Reached maximum stock for ${product.name}`);
      setCartErrorMessage(t.cart.errors.maxQuantity.replace('{count}', currentStock.toString()).replace('{product}', product.name));
      return;
    }

    if (cartErrorMessage) setCartErrorMessage(null);
    updateCartItem(product.cartKey, product.qty + 1);
  };

  const handleDecreaseQuantity = (product: Product) => {
    if (product.qty > 1) {
      if (cartErrorMessage) setCartErrorMessage(null);
      updateCartItem(product.cartKey, product.qty - 1);
    }
  };

  const handleRemoveItem = (product: Product) => {
    removeCartItem(product.cartKey);
    pushGTMEvent('remove_from_cart', {
      items: [
        {
          item_id: product.productId,
          item_name: product.name,
          price: product.price,
          quantity: product.qty,
        },
      ],
    });
  };

  const handleCheckout = () => {
    if (!cart || !cart.products) return;
    if (unavailable.length > 0 || !stockChecked) {
      // Error banner is already set in the effect above; just hard-block here.
      return;
    }

    pushGTMEvent('begin_checkout', {
      items: cart.products.map((product: Product) => ({
        item_id: product.productId,
        item_name: product.name,
        price: product.price,
        quantity: product.qty,
      })),
    });

    console.log('Proceeding to checkout...');
  };

  const isCartEmpty = !cart || cart.products.length === 0;

  return (
    <Layout title="Hvyt | Koszyk">
      <section className="container mx-auto px-4 md:px-0">
        {isCartEmpty ? (
          <div className="mt-[64px] md:mt-0 rounded-[25px] py-[90px] bg-white p-8 shadow-sm flex flex-col items-center justify-center">
            <img
              src="/icons/empty-cart-icon.svg"
              alt="Empty Cart"
              className="w-28 h-28 mb-4"
            />
            <h2 className="text-[18px] md:text-[28px] font-semibold mb-4 text-black">
              {t.cart.emptyCartMessage}
            </h2>
            <p className="text-[18px] text-black text-center font-light mb-6">
              {t.cart.emptyCart.description}
            </p>
            <div className="flex gap-4">
              <Link
                href="/kategoria/uchwyty-meblowe"
                className="px-10 md:px-16 py-3 bg-black text-white rounded-full text-sm font-[16px]"
              >
                {t.cart.emptyCart.handlesButton}
              </Link>
              <Link
                href="/"
                className="px-6 md:px-16 py-3 border border-black text-black rounded-full text-sm font-medium"
              >
                {t.cart.emptyCart.homeButton}
              </Link>
            </div>
          </div>
        ) : (
          <div>
            <CartProgress />
            {variationMessage && (
              <div className="bg-green-800 text-white rounded-full py-3 px-4 mt-6 mb-6 flex items-center">
                <img
                  src="/icons/circle-check.svg"
                  alt="Success"
                  className="w-5 h-5 mr-2"
                />
                <span>{variationMessage}</span>
              </div>
            )}
            {cartErrorMessage && (
              <div className="bg-red-600 text-white rounded-full py-3 px-4 mt-6 mb-6">
                {cartErrorMessage}
              </div>
            )}
            <div className="flex flex-col lg:flex-row gap-8">
              <CartItems
                onIncreaseQuantity={handleIncreaseQuantity}
                onDecreaseQuantity={handleDecreaseQuantity}
                onRemoveItem={handleRemoveItem}
                onVariationChange={(name: string) => {
                  setVariationMessage(t.cart.messages.variationChanged.replace('{name}', name));
                  setCartErrorMessage(null);
                }}
              />
              <CartSummary
                totalProductsPrice={cart?.totalProductsPrice || 0}
                onCheckout={handleCheckout}
                disabled={unavailable.length > 0 || !stockChecked}
              />
            </div>
          </div>
        )}

        <div className="mt-16">
          <Bestsellers
            title={t.cart.recommendations.title}
            description={t.cart.recommendations.description}
          />
        </div>
      </section>
    </Layout>
  );
};

export default Koszyk;
