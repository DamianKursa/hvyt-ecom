# AGENTS.md

## 1. Informacje o projekcie

- Nazwa projektu: Hvyt (hvyt-ecom)
- Cel projektu: Sklep internetowy marki Hvyt (uchwyty meblowe,
  kolekcje, Hvyt Objects) działający jako headless frontend
  dla WordPress + WooCommerce. Dwie wersje językowe
  rozdzielone domenami: `hvyt.pl` (PL) i `hvyt.eu` (EN).
- Technologie:
  - Next.js 14 (Pages Router, katalog `src/pages`), React 18,
    TypeScript (`strict`), Node.js 22.x
  - Tailwind CSS 3 + PostCSS, framer-motion, Swiper
  - Backend danych: WordPress/WooCommerce (`wp.hvyt.pl`)
    przez REST API (`@woocommerce/woocommerce-rest-api`, axios)
    i GraphQL (Apollo Client), WPML do tłumaczeń treści
  - Płatności: Stripe (Checkout Session + webhook)
  - Cache: Redis (`ioredis`, `src/lib/cache.ts`), `@vercel/kv`
  - Wyszukiwarka: Algolia
  - Integracje: Meta Pixel / Conversions API, Pinterest CAPI,
    Mailchimp, Instagram, Cloudflare Turnstile
  - Testy E2E: Playwright
  - Wtyczki/mu-plugins WordPressa (PHP) w katalogu `wordpress/`
- Środowisko lokalne: Windows 11, PowerShell
- Środowisko produkcyjne: Vercel (wskazują na to
  `@vercel/analytics`, `@vercel/speed-insights` oraz użycie
  `VERCEL_ENV` w `src/lib/cache.ts`), z osobnym środowiskiem
  staging. Backend WordPress/WooCommerce na `wp.hvyt.pl`.
- System kontroli wersji: Git, zdalne repozytorium
  `github.com/DamianKursa/hvyt-ecom`. Praca na gałęziach
  `feature/*`; CI (Playwright, CodeQL) uruchamia się dla
  `main`/`master`.

### Struktura katalogów

- `src/pages` – strony (polskie slugi, np. `koszyk`, `kategoria`,
  `produkt`, `moje-konto`) oraz `src/pages/api` – API routes
  (auth, zamówienia, Stripe, cache, newsletter, CAPI itd.)
- `src/components` – komponenty pogrupowane domenowo
  (`Cart`, `Checkout`, `Product`, `SingleProduct`, `MojeKonto`, `UI`...)
- `src/context`, `src/stores` – stan globalny (React Context:
  użytkownik, język, wishlist, koszyk w `CartProvider.tsx`)
- `src/utils/api` – klienci API WooCommerce/WordPress/Stripe
- `src/utils/i18n` – konfiguracja języków, routing domenowy
  i tłumaczenia (`locales/pl.ts` jest źródłem typu `Translations`,
  `locales/en.ts` musi mieć ten sam kształt)
- `src/utils/hooks` – hooki (`useI18n`, `useProductState`)
- `src/lib` – cache Redis, logika Stripe, tłumaczenia WPML
- `src/types` – typy TypeScript (WooCommerce, checkout, filtry)
- `src/middleware.ts` – tryb serwisowy, locale wg domeny,
  ochrona ścieżek konta
- `src/tests` – testy Playwright
- `next.config.js` – i18n domenowe, rewrites (angielskie ścieżki
  na polskie strony, proxy nieobsłużonych ścieżek do `wp.hvyt.pl`),
  nagłówki bezpieczeństwa
- `wordpress/` – kod PHP wdrażany po stronie WordPressa
  (mu-plugins, wtyczka CusRev); nie jest częścią builda Next.js
- `data/seo-data.json` – dane SEO

## 2. Zasady komunikacji

- Komunikuj się z użytkownikiem w języku polskim.
- Nazwy zmiennych i funkcji zapisuj w języku angielskim.
- Informuj o istotnych problemach technicznych.
- Nie ukrywaj błędów ani nieudanych operacji.
- Nie przedstawiaj przypuszczeń jako faktów.
- Zadawaj pytania tylko wtedy, gdy brak informacji
  uniemożliwia poprawną realizację zadania.

## 3. Organizacja pracy

- Przed rozpoczęciem zmian przeanalizuj istniejący kod.
- Sprawdź strukturę projektu i aktualny stan Git
  (`git status`, bieżąca gałąź).
- Zachowuj istniejącą architekturę projektu (Pages Router,
  API routes w `src/pages/api`, Context zamiast zewnętrznych
  bibliotek stanu).
- W przypadku złożonych zadań przygotuj plan działania.
- Wprowadzaj możliwie małe, uzasadnione zmiany.
- Nie modyfikuj plików niezwiązanych z zadaniem.
- Nie nadpisuj zmian wprowadzonych przez użytkownika.
- Preferuj rozwiązania natywne dla używanej technologii
  (mechanizmy Next.js, klasy Tailwind).
- Teksty widoczne dla użytkownika dodawaj do obu plików
  tłumaczeń (`src/utils/i18n/locales/pl.ts` i `en.ts`)
  i pobieraj przez `useI18n`, zamiast wpisywać je na sztywno.
- Nowe strony/ścieżki mogą wymagać zmian w `rewrites`
  w `next.config.js` (angielski alias oraz wykluczenie
  z reguły proxy do WordPressa) i w `src/middleware.ts`.
- Klasy Tailwind używane w HTML pochodzącym z WordPressa
  (`dangerouslySetInnerHTML`) trzeba dodać do `safelist`
  w `tailwind.config.js`.

## 4. Samodzielność agenta

W ramach zleconego zadania możesz bez dodatkowego
potwierdzenia:

- Odczytywać pliki projektu.
- Analizować kod źródłowy.
- Wyszukiwać błędy.
- Edytować pliki związane z zadaniem.
- Tworzyć niezbędne pliki źródłowe.
- Uruchamiać lokalne testy.
- Uruchamiać lokalny proces budowania projektu.
- Analizować logi i komunikaty błędów.
- Naprawiać błędy wynikające z własnych zmian.

Wymagaj zgody użytkownika przed:

- Usunięciem istotnych plików lub katalogów.
- Instalacją nowych zależności.
- Aktualizacją głównych wersji bibliotek.
- Zmianą architektury aplikacji.
- Zmianą struktury bazy danych.
- Modyfikacją konfiguracji produkcyjnej.
- Wykonaniem git commit lub git push.
- Wdrożeniem projektu na serwer.
- Wykonaniem operacji nieodwracalnych.
- Czyszczeniem cache Redis (`/api/cache/flush`) na stagingu
  lub produkcji.
- Wykonywaniem zapytań modyfikujących dane w WooCommerce
  (zamówienia, produkty, klienci) oraz operacji w Stripe.
- Zmianami w kodzie PHP w `wordpress/`, który działa na
  serwerze WordPressa.
- Uruchomieniem skryptu `npm run refresh` (usuwa
  `node_modules` i `package-lock.json`).

## 5. Standardy kodowania

- Stosuj istniejące konwencje projektu.
- Pisz w TypeScript (`.ts`/`.tsx`) z trybem `strict`;
  unikaj `any`, korzystaj z typów w `src/types`.
- Importy z `src` przez alias `@/*`.
- Formatowanie zgodne z `.prettierrc`: średniki,
  pojedyncze cudzysłowy w TS/JS, podwójne w JSX.
- Lint wg `.eslintrc.json` (`next/core-web-vitals`);
  nieużywane argumenty poprzedzaj `_`.
- Stylowanie przez Tailwind; kolory i fonty z motywu
  w `tailwind.config.js`.
- Pisz czytelny i łatwy w utrzymaniu kod.
- Unikaj powielania kodu.
- Stosuj zasadę KISS.
- Nie komplikuj prostych rozwiązań.
- Nie dodawaj zbędnych zależności.
- Komentuj przede wszystkim nietypową logikę.
- Zachowuj kompatybilność wsteczną (m.in. istniejące URL-e
  i przekierowania SEO).
- Uwzględniaj wydajność i dostępność WCAG.

## 6. Bezpieczeństwo

- Nie zapisuj haseł ani kluczy API w kodzie.
- Nie ujawniaj zawartości plików `.env*`
  (`.env.local`, `.envLOCAL.local`, `.envSTAGING.local`,
  `.envPROD.local`) – zawierają klucze WooCommerce, Stripe,
  JWT, Redis i innych usług.
- Sekrety używaj wyłącznie po stronie serwera (API routes,
  `getServerSideProps`); zmienne `NEXT_PUBLIC_*` trafiają
  do przeglądarki.
- Nie przesyłaj danych projektu do zewnętrznych usług
  bez zgody użytkownika.
- Waliduj dane wejściowe w API routes.
- Zabezpieczaj operacje na danych (WooCommerce, Redis).
- Weryfikuj podpisy webhooków (Stripe) i tokeny JWT;
  nie osłabiaj tych mechanizmów.
- Sanityzuj HTML z WordPressa (DOMPurify) przed
  renderowaniem przez `dangerouslySetInnerHTML`.
- Nie wyłączaj mechanizmów bezpieczeństwa w celu
  obejścia błędów (np. `NODE_TLS_REJECT_UNAUTHORIZED`,
  nagłówki w `next.config.js`).
- Nie wykonuj operacji na produkcyjnej bazie danych
  ani produkcyjnym sklepie bez wyraźnej zgody.

## 7. Polecenia projektowe

Przed uruchomieniem poleceń sprawdź ich dostępność
w `package.json`. Menedżer pakietów: npm (CI używa
`npm ci`; `yarn.lock` istnieje, ale nie jest używany w CI).

- Instalacja: `npm ci`
- Development: `npm run dev` (http://localhost:3000)
- Build: `npm run build`
- Start produkcyjny lokalnie: `npm run start`
- Lint: `npm run lint`
- Sprawdzenie typów: `npx tsc --noEmit`
- Formatowanie: `npm run format`
- Testy E2E: `npm run playwright`
  (sam uruchamia `npm run dev`, jeśli serwer nie działa)
- Brak skryptu `npm test` i testów jednostkowych.

Uwaga: skrypt `refresh` używa `rm -rf` i nie działa
w PowerShell bez dodatkowych narzędzi.

## 8. Testowanie

Po wprowadzeniu zmian:

- Sprawdź poprawność składni i typów (`npx tsc --noEmit`).
- Uruchom `npm run lint` dla zmienionych obszarów.
- Uruchom odpowiednie testy Playwright, jeśli dotyczą
  zmienianego obszaru (wymagają dostępu do backendu
  z `.env.local`).
- Sprawdź proces budowania (`npm run build`), jeśli zmiana
  dotyczy konfiguracji, routingu, middleware lub API.
- Przy zmianach tekstów sprawdź obie wersje językowe.
- Zweryfikuj potencjalne regresje (koszyk, checkout,
  płatności, konto użytkownika).
- Przeanalizuj git diff.
- Nie uznawaj testów za zaliczone, jeśli nie zostały
  faktycznie wykonane.

## 9. Dokumentacja

- Aktualizuj dokumentację, jeśli zmienia się sposób
  działania aplikacji.
- Dokumentuj istotne decyzje architektoniczne.
- Aktualizuj `.env.example` po dodaniu nowych
  zmiennych środowiskowych (obecnie zawiera tylko część
  używanych zmiennych – uzupełniaj o nazwy, nigdy
  o wartości sekretów).
- Nie umieszczaj danych poufnych w dokumentacji.

## 10. Zakończenie zadania

Po zakończeniu pracy przedstaw:

1. Podsumowanie wykonanych zmian.
2. Listę istotnych zmodyfikowanych plików.
3. Wyniki testów i weryfikacji.
4. Informacje o napotkanych problemach.
5. Ewentualne czynności wymagane od użytkownika.
