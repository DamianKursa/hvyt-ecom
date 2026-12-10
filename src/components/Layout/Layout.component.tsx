// components/Layout/Layout.component.tsx
import React, { ReactNode, useContext, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import Header from '@/components/Header/Header.component';
import Footer from '@/components/Footer/Footer.component';
import ScrollToTop from '@/components/UI/ScrollToTop';
import { isFullWidthHeroRoute } from '@/utils/i18n/routing';

import { CartContext } from '@/stores/CartProvider';

interface ILayoutProps {
  children?: ReactNode;
  title: string;
  description?: string;
}

const Layout: React.FC<ILayoutProps> = ({ children, title, description }) => {
  const { cart, addCartItem } = useContext(CartContext);
  const router = useRouter();

  const isFullWidthHero = isFullWidthHeroRoute(router.pathname, router.asPath);

  useEffect(() => {
    if (!cart) {
      const storedCart = localStorage.getItem('woocommerce-cart');
      if (storedCart) {
        const parsedCart = JSON.parse(storedCart);
        if (Array.isArray(parsedCart.products)) {
          parsedCart.products.forEach((product: any) => {
            addCartItem(product);
          });
        }
      }
    }
  }, [cart, addCartItem]);

  return (
    <>
      <Head>
        <title>{title}</title>
        {description && (
          <meta
            id="meta-description"
            name="description"
            content={description}
          />
        )}
      </Head>

      <Header title={title} />

      <main
        className={
          isFullWidthHero
            ? 'w-full pt-[var(--inventory-bar-height,0px)] sm:px-4 md:px-0'
            : 'container mx-auto max-w-[1440px] mt-0 lg:mt-[calc(88px+var(--inventory-bar-height,0px))] py-16 mt-[calc(64px+var(--inventory-bar-height,0px))]'
        }
      >
        {children}
        <Analytics />
      </main>

      <Footer />
      <ScrollToTop />
      <SpeedInsights />
    </>
  );
};

export default Layout;
