/** @type {import('next').NextConfig} */

const parseHostname = (value, fallback) => {
  if (!value?.trim()) return fallback;
  const trimmed = value.trim();
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).hostname.toLowerCase();
    }
  } catch {
    // fall through
  }
  return trimmed.split('/')[0].split(':')[0].toLowerCase();
};

const domainPl = parseHostname(
  process.env.NEXT_PUBLIC_DOMAIN_PL || process.env.NEXT_PUBLIC_SITE_URL_PL,
  'hvyt.pl',
);
const domainEn = parseHostname(
  process.env.NEXT_PUBLIC_DOMAIN_EN || process.env.NEXT_PUBLIC_SITE_URL_EN,
  'hvyt.eu',
);

const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'swewoocommerce.dfweb.no',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'via.placeholder.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'hvyt.pl',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'hvyt.eu',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'wp.hvyt.pl',
        pathname: '/wp-content/uploads/**',
      },
      {
        protocol: 'https',
        hostname: '**.cdninstagram.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.fbcdn.net',
        pathname: '/**',
      },
    ],
  },
  i18n: {
    locales: ['pl', 'en'],
    defaultLocale: 'pl',
    localeDetection: false,
    domains: [
      {
        domain: domainPl,
        defaultLocale: 'pl',
        locales: ['pl'],
      },
      {
        domain: domainEn,
        defaultLocale: 'en',
        locales: ['en'],
      },
    ],
  },

  // Environment variables exposed to the browser
  env: {
    NEXT_PUBLIC_DEFAULT_LOCALE: process.env.NEXT_PUBLIC_DEFAULT_LOCALE || 'pl',
    NEXT_PUBLIC_DOMAIN_PL: domainPl,
    NEXT_PUBLIC_DOMAIN_EN: domainEn,
    NEXT_PUBLIC_SITE_URL_PL:
      process.env.NEXT_PUBLIC_SITE_URL_PL || `https://${domainPl}`,
    NEXT_PUBLIC_SITE_URL_EN:
      process.env.NEXT_PUBLIC_SITE_URL_EN || `https://${domainEn}`,
    MAINTENANCE_MODE:
      process.env.MAINTENANCE_MODE ||
      process.env.NEXT_PUBLIC_MAINTENANCE_MODE ||
      'false',
    NEXT_PUBLIC_MAINTENANCE_MODE:
      process.env.NEXT_PUBLIC_MAINTENANCE_MODE ||
      process.env.MAINTENANCE_MODE ||
      'false',
    NEXT_PUBLIC_FB_PIXEL_ID:
      process.env.NEXT_PUBLIC_FB_PIXEL_ID || '831581281016056',
  },
  
  async redirects() {
    return [
      {
        source: '/kategoria/uchwyty-meblowe/page/:page(\\d+)',
        destination: 'https://hvyt.pl/kategoria/uchwyty-meblowe',
        permanent: true,
      },
    ];
  },
  
  async rewrites() {
    return [
      { source: '/category/:path*', destination: '/kategoria/:path*' },
      { source: '/product/:path*', destination: '/produkt/:path*' },
      { source: '/moje-konto/:path*', destination: '/moje-konto/:path*' },
      { source: '/my-account/my-orders/:path*', destination: '/moje-konto/moje-zamowienia/:path*' },
      { source: '/my-account/bought-products/:path*', destination: '/moje-konto/kupione-produkty/:path*' },
      { source: '/my-account/account-details/:path*', destination: '/moje-konto/moje-dane/:path*' },
      { source: '/my-account/my-addresses/:path*', destination: '/moje-konto/moje-adresy/:path*' },
      { source: '/my-account/billing-data/:path*', destination: '/moje-konto/dane-do-faktury/:path*' },
      { source: '/contact/:path*', destination: '/kontakt/:path*' },
      { source: '/orders/:path*', destination: '/orders/:path*' },
      { source: '/posts/:path*', destination: '/posts/:path*' },   
      { source: '/create-order/:path*', destination: '/create-order/:path*' },
      { source: '/payment-webhooks/:path*', destination: '/payment-webhooks/:path*' },
      { source: '/payment/:path*', destination: '/payment/:path*' },
      { source: '/reviews/:path*', destination: '/reviews/:path*' },
      { source: '/shipping/:path*', destination: '/shipping/:path*' },
      { source: '/about-us/:path*', destination: '/o-nas/:path*' },
      { source: '/wishlist/:path*', destination: '/ulubione/:path*' },
      { source: '/cart/:path*', destination: '/koszyk/:path*' },
      { source: '/thank-you/:path*', destination: '/dziekujemy/:path*' },
      { source: '/login/:path*', destination: '/logowanie/:path*' },
      { source: '/forgot-password/:path*', destination: '/zapomniane-haslo/:path*' },
      { source: '/confirm-email/:path*', destination: '/potwierdzenie-email/:path*' },
      { source: '/activate-account/:path*', destination: '/aktywacja-konta/:path*' },
      { source: '/wp-json/custom/v1/activate', destination: '/api/auth/activate' },      
      { source: '/terms/:path*', destination: '/regulamin/:path*' },      
      { source: '/order-received/:path*', destination: '/zamowienie-otrzymane/:path*' },      
      { source: '/cooperation/:path*', destination: '/wspolpraca/:path*' },      
      { source: '/delivery/:path*', destination: '/dostawa/:path*' },      
      { source: '/returns/:path*', destination: '/zwroty-i-reklamacje/:path*' },      
      { source: '/privacy-policy/:path*', destination: '/polityka-prywatnosci/:path*' },      
      // { source: '/en/about-us/:path*', destination: '/o-nas/:path*' },
               
      { source: '/_next/:path*', destination: '/_next/:path*' },
      { source: '/api/:path*', destination: '/api/:path*' },
      { source: '/static/:path*', destination: '/static/:path*' },
      { source: '/', destination: '/' },
      { source: '/auth/:path*', destination: '/auth/:path*' },

      { source: '/blog/:path*', destination: '/blog/:path*' },
      { source: '/kategoria/:path*', destination: '/kategoria/:path*' },
      { source: '/collections/:path*', destination: '/kolekcje/:path*' },


      { source: '/waiting-list/:path*', destination: '/waiting-list/:path*' },
      { source: '/woocommerce/:path*', destination: '/woocommerce/:path*' },
      { source: '/checkout/:path*', destination: '/checkout/:path*' },
      { source: '/dostawa/:path*', destination: '/dostawa/:path*' },
      { source: '/dziekujemy/:path*', destination: '/dziekujemy/:path*' },
      { source: '/hvyt-objects/:path*', destination: '/hvyt-objects/:path*' },
      { source: '/kase/:path*', destination: '/kase/:path*' },
      { source: '/koszyk/:path*', destination: '/koszyk/:path*' },
      { source: '/logowanie/:path*', destination: '/logowanie/:path*' },
      { source: '/o-nas/:path*', destination: '/o-nas/:path*' },

      { source: '/polityka-prywatnosci/:path*', destination: '/polityka-prywatnosci/:path*' },
      { source: '/potwierdzenie-email/:path*', destination: '/potwierdzenie-email/:path*' },
      { source: '/regulamin/:path*', destination: '/regulamin/:path*' },
      { source: '/ulubione/:path*', destination: '/ulubione/:path*' },
      { source: '/wspolpraca/:path*', destination: '/wspolpraca/:path*' },
      { source: '/wygodne-zwroty/:path*', destination: '/wygodne-zwroty/:path*' },
      { source: '/zapomniane-haslo/:path*', destination: '/zapomniane-haslo/:path*' },
      { source: '/zwroty-i-reklamacje/:path*', destination: '/zwroty-i-reklamacje/:path*' },
      { source: '/wp-json/:path*', destination: 'https://wp.hvyt.pl/wp-json/:path*' },
      {
        source: '/',
        has: [
          {
            type: 'query',
            key: 'wc-api',
            value: '(.*)',
          },
        ],
        destination: 'https://wp.hvyt.pl/',
      },

      // Only these WordPress paths are proxied; wp.hvyt.pl/.htaccess redirects
      // every other path back to hvyt.pl, so both lists must stay in sync.
      {
        source: '/zamowienie/:endpoint(order-pay|order-received)/:path*',
        destination: 'https://wp.hvyt.pl/zamowienie/:endpoint/:path*',
      },
      { source: '/wc-api/:path*', destination: 'https://wp.hvyt.pl/wc-api/:path*' },
      { source: '/cusrev/:path*', destination: 'https://wp.hvyt.pl/cusrev/:path*' },
      { source: '/robots.txt', destination: 'https://wp.hvyt.pl/robots.txt' },
      { source: '/main-sitemap.css', destination: 'https://wp.hvyt.pl/main-sitemap.css' },
      {
        source: '/:sitemap([a-z0-9_-]*sitemap[a-z0-9_-]*\\.xml)',
        destination: 'https://wp.hvyt.pl/:sitemap',
      },
      // English category routes
      // {
      //   source: '/en/category/:slug*',
      //   destination: '/kategoria/:slug*',
      //   locale: false,
      // },
      // // English product routes
      // {
      //   source: '/en/product/:slug*',
      //   destination: '/produkt/:slug*',
      //   locale: false,
      // },
      // // English static page routes
      // {
      //   source: '/en/cart',
      //   destination: '/koszyk',
      //   locale: false,
      // },
      // {
      //   source: '/en/checkout',
      //   destination: '/checkout',
      //   locale: false,
      // },
      // {
      //   source: '/en/thank-you',
      //   destination: '/dziekujemy',
      //   locale: false,
      // },
      // {
      //   source: '/en/login',
      //   destination: '/logowanie',
      //   locale: false,
      // },
      // {
      //   source: '/en/about-us',
      //   destination: '/o-nas',
      //   locale: false,
      // },
      // {
      //   source: '/en/contact',
      //   destination: '/kontakt',
      //   locale: false,
      // },
      // {
      //   source: '/en/delivery',
      //   destination: '/dostawa',
      //   locale: false,
      // },
      // {
      //   source: '/en/returns-and-complaints',
      //   destination: '/zwroty-i-reklamacje',
      //   locale: false,
      // },
      // {
      //   source: '/en/terms',
      //   destination: '/regulamin',
      //   locale: false,
      // },
      // {
      //   source: '/en/privacy-policy',
      //   destination: '/polityka-prywatnosci',
      //   locale: false,
      // },
      // {
      //   source: '/en/collections',
      //   destination: '/kolekcje',
      //   locale: false,
      // },
      // {
      //   source: '/en/collections/:slug*',
      //   destination: '/kolekcje/:slug*',
      //   locale: false,
      // },
      // {
      //   source: '/en/my-account',
      //   destination: '/moje-konto',
      //   locale: false,
      // },
      // {
      //   source: '/en/my-account/:section*',
      //   destination: '/moje-konto/:section*',
      //   locale: false,
      // },
      // {
      //   source: '/en/wishlist',
      //   destination: '/ulubione',
      //   locale: false,
      // },
      // {
      //   source: '/en/cooperation',
      //   destination: '/wspolpraca',
      //   locale: false,
      // },
      // {
      //   source: '/en/forgot-password',
      //   destination: '/zapomniane-haslo',
      //   locale: false,
      // },
      // {
      //   source: '/en/easy-returns',
      //   destination: '/wygodne-zwroty',
      //   locale: false,
      // },      
    ];
  },

  // Headers for security and caching
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
      {
        source: '/api/moje-konto/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, private',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
        ],
      },
    ];
  },  
};

module.exports = nextConfig;
