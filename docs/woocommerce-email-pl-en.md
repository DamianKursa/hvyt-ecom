# Wiadomości Hvyt na stagingu

To propozycje do konfiguracji w panelu. Zmiany w Next.js przekazują język nowego zamówienia w polach `lang`, `wpml_language` i `order_language`. Same nie zmieniają szablonów ani ustawień wtyczek.

## Jednorazowe uruchomienie na każdej instalacji

1. Najpierw na stagingu wykonaj kopię bazy i zapisz obecną konfigurację XML WPML. Skopiuj `wordpress/mu-plugins/hvyt-wpml-email-strings.php` bezpośrednio do `wp-content/mu-plugins/`. Wtyczka ładuje się automatycznie. Samo skopiowanie pliku nie rejestruje tekstów.
2. Jako administrator otwórz **Narzędzia → Hvyt – e-maile WPML**. Sprawdź adres witryny. Dla każdego nowego wpisu wybierz język widocznej treści. Zostaw „Pomiń” przy niepewnych pozycjach. Wpisy w języku PL błędnie oznaczone jako EN w ustawieniach WCML wymagają również korekty w WCML.
3. Kliknij **Zarejestruj wybrane teksty**. Sprawdź liczniki i statusy. Rejestracja używa akcji WPML i sprawdza wynik w tabeli `icl_strings`. Ponowne uruchomienie pomija istniejące pary domena–klucz, także przy niezgodności treści lub języka. Zmiany takich wpisów wykonaj w panelu WPML.
4. W **WPML → Tłumaczenie wyrażeń** wyszukaj domeny `admin_texts_woocommerce_`, `admin_texts_cwginstocksettings` i `admin_texts_blogname`. Uzupełnij tłumaczenia. Jeśli brakuje mapowania opcji, w **WPML → Ustawienia → Własna konfiguracja XML** dołącz potrzebne klucze z podglądu do sekcji `admin-texts`, bez zastępowania innych reguł. XML obejmuje też pominięte pola. W przypadku `blogname` sprawdź wpływ na całą witrynę.
5. Usuń plik MU-pluginu i zweryfikuj podglądy po jego usunięciu. Usunięcie pliku pozostawia wpisy WPML. Po akceptacji powtórz procedurę na produkcji z jej własnymi wartościami i kopią bazy.

Narzędzie obejmuje zapisane tematy, nagłówki i dodatkową treść typowych maili klienta i „Nowego zamówienia”, stopkę, nazwę nadawcy, tytuł witryny oraz szablony Back In Stock w starszym i nowszym formacie. Nie rejestruje odbiorców, przełączników, pustych pól ani tekstów z nieznanych rozszerzeń. Nie zmienia ustawień WCML, nie wysyła poczty i nie tworzy tłumaczeń automatycznie.

## WooCommerce i WPML

1. Zapisz dotychczasowe wartości. W WPML sprawdź rejestrację opcji `woocommerce_customer_*_settings` i `woocommerce_email_footer_text` w tekstach panelu administracyjnego. Zarejestruj brakujące pola tekstowe, w tym własne tematy, nagłówki i dodatkową treść. Dla polskich tekstów ustaw język źródłowy PL w WCML i sprawdź go w tłumaczeniu wyrażeń.
2. W tematach zawierających `{site_title}` sprawdź wynik podstawienia. Jeśli pojawia się polski tytuł SEO, użyj nazwy Hvyt bezpośrednio w obu wersjach tematu. Nie zmieniaj globalnego tytułu SEO. Zachowaj numery zamówień i pozostałe zmienne z szablonu.
3. Uzupełnij tłumaczenia. Przetłumacz również istniejącą stopkę, zachowując dane firmy i linki. Nie włączaj wyłączonych powiadomień.

| Wiadomość | Dodatkowa treść PL | Dodatkowa treść EN |
|---|---|---|
| W realizacji | Dziękujemy za zakupy w Hvyt. | Thank you for shopping with Hvyt. |
| Zrealizowane | Do zobaczenia wkrótce! | We hope to see you again soon! |
| Szczegóły zamówienia | Masz pytania dotyczące zamówienia? Skontaktuj się z nami. | Questions about your order? Get in touch with us. |
| Nowe konto | Witamy w Hvyt! | Welcome to Hvyt! |
| Reset hasła | Jeśli nie prosisz o zmianę hasła, możesz zignorować tę wiadomość. | If you didn’t request a password reset, you can ignore this email. |
| Zwrot | W razie pytań dotyczących zwrotu skontaktuj się z nami. | If you have any questions about your refund, please contact us. |
| Wstrzymane | Dziękujemy za cierpliwość. | Thank you for your patience. |
| Notatka | W razie pytań skontaktuj się z nami. | Please contact us if you have any questions. |

## Back In Stock

Sprawdź rejestrację tematów i treści wtyczki oraz sposób wyboru języka przy późniejszej wysyłce. Formularz przekazuje do API adres i identyfikator produktu. Zweryfikuj, czy wtyczka rozróżnia wersje językowe po identyfikatorze produktu. Zachowaj oryginalne znaczniki linków potwierdzenia, produktu i wypisu.

| Pole | PL | EN |
|---|---|---|
| Potwierdzenie | Potwierdź swój adres e-mail | Confirm your email address |
| Treść | Potwierdź swój adres, aby otrzymać wiadomość, gdy produkt {product_name} będzie dostępny. | Confirm your email address so we can let you know when {product_name} is back in stock. |
| Temat powiadomienia | {product_name} znów w sprzedaży! | {product_name} is back in stock! |
| Treść | Produkt {product_name} jest ponownie dostępny. | {product_name} is available again. |

## Kontrola

W podglądzie PL i EN porównaj temat, nadawcę, nagłówek, pozycje, płatność, dostawę, dodatkową treść, stopkę i domeny linków. Na stagingu z przechwytywaniem poczty sprawdź po uzyskaniu zgody także zmianę statusu z panelu w innym języku i powiadomienie po przywróceniu zapasu. Osobno potwierdź docelowy adres dla wewnętrznego maila „Nowe zamówienie” przed zmianą odbiorcy.
