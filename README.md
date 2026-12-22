# MediatorOS — klikalne demo (landing + symulacja produktu)

Frontend B2B SaaS dla mediatorów rodzinnych: strona sprzedażowa i działająca symulacja panelu mediatora oraz portali obu stron, w jednym projekcie. Całość działa lokalnie, bez backendu i bez sieci. Wszystkie dane są fikcyjne.

MediatorOS jest dostawcą oprogramowania. Mediację prowadzi człowiek.

## Uruchomienie

Wymagany Node 20+.

```bash
npm install
npm run dev        # serwer deweloperski Vite
npm run typecheck  # TypeScript strict
npm test           # testy jednostkowe logiki domenowej (Vitest)
npm run build      # typecheck + build + plik przenośny
npm run e2e        # scenariusze klikane w Chromium na zbudowanym pliku
```

`npm run e2e` wymaga pakietu `playwright` z przeglądarką Chromium (`npm i -D playwright && npx playwright install chromium`). Nie jest on w `devDependencies`, żeby instalacja projektu nie pobierała przeglądarki.

## Gdzie otworzyć artefakt

| Plik | Do czego |
| --- | --- |
| `dist/MediatorOS.html` | Jeden plik z osadzonym JS i CSS. Działa offline po dwukliku (`file://`) i w iframe. |
| `dist/index.html` + `dist/assets/` | Ten sam build z relatywnymi ścieżkami, do wgrania na dowolny hosting statyczny (wymaga serwera HTTP, bo moduły JS nie ładują się z `file://`). |

Routing jest w hashu:

| Adres | Ekran |
| --- | --- |
| `#/` | landing po angielsku |
| `#/pl` | landing po polsku |
| `#/app` | Today |
| `#/app/cases`, `#/app/cases/new` | lista spraw, nowa sprawa |
| `#/app/calendar`, `#/app/branding`, `#/app/billing`, `#/app/settings` | kalendarz, marka, rozliczenia, ustawienia |
| `#/case/1042` i `/preparation`, `/availability`, `/session`, `/agreement`, `/fees` | karta sprawy |
| `#/portal/a`, `#/portal/b` (opcjonalnie `?case=1031`) | portal strony A / B |
| `#/app?embed=1` | tryb osadzenia bez nawigacji marketingowej |

## Osadzenie w iframe

```html
<iframe
  src="MediatorOS.html#/app?embed=1"
  title="MediatorOS demo"
  sandbox="allow-scripts allow-modals"
  style="width:100%;height:860px;border:0">
</iframe>
```

- Demo nie sięga do okna rodzica i nie potrzebuje `allow-same-origin`. Bez niego `sessionStorage` jest niedostępne, więc stan żyje w pamięci do przeładowania ramki.
- `allow-modals` jest potrzebne tylko do „Print or save as PDF”. Bez niego przycisk pokaże komunikat zamiast okna wydruku.
- W trybie `embed=1` znika link „Back to site”, a adres `#/` otwiera aplikację zamiast landingu. Flaga zostaje w adresie przy nawigacji.

## Trasa demo na 3 minuty

Stan początkowy sprawy #1042 (Alex Morgan & Jamie Reed): 4 z 6 tematów uzgodnione, alimenty £650 vs £500, otwarte pytanie o pierwszeństwo świąt nad weekendem.

1. **Landing** `#/` → „Open case #1042 →” na karcie w hero. (0:15)
2. **Preparation** — dwa stanowiska obok siebie, tylko udostępnione odpowiedzi; prywatne są oznaczone kłódką. (0:30)
3. **Availability** — trzy kalendarze, dwa wspólne terminy. „Book” → podgląd osobnych zaproszeń (14:00 Londyn / 15:00 Madryt) → „Confirm time”. (1:00)
4. **Session** — „Open the room”, wpuść obie osoby, „Speak separately” z jedną z nich. W agendzie przy „Monthly support” kliknij „Record outcome”, wybierz „Agreed”, wpisz ręcznie `575`, treść ustalenia i zaznacz potwierdzenie obu stron. (1:45)
5. **Agreement** — „Generate draft”: pięć klauzul ze źródłami, „Holiday priority” osobno jako pominięte, ostrzeżenie o kolizji świąt i weekendów. Zaznacz trzy pola kontroli → „Mark as checked” → „Share with both (demo)”. (2:20)
6. **Portal A i B** — linki przy potwierdzeniach. Każda strona widzi markę kancelarii, własne odpowiedzi i wspólny projekt; klika „This reflects what we agreed”. (2:45)
7. Wróć do **Agreement**, zmień kwotę przy „Monthly support” → wersja 1 zostaje wycofana, kontrola mediatora i obie akceptacje przepadają. (3:00)

Na ekranie Today jest ta sama trasa jako lista z odhaczaniem. „Reset demo” w górnym pasku przywraca stan początkowy.

Inne ścieżki warte pokazania: brak wspólnego terminu (odznacz terminy Alexa w Availability), odmowa udziału (sprawa #1045 → „Record refusal”), ocena bezpieczeństwa (#1047), zmiana marki (Branding), nowa sprawa z walidacją (Cases → New case), podział opłaty (zakładka Fees).

## Wdrożenie na Railway

Repozytorium ma `railway.json`: Railway buduje stronę poleceniem `npm run build` i uruchamia `npm start`, czyli mały serwer plików z `dist/` (`scripts/serve.mjs`, bez zależności, port z `PORT`). Wymagany Node 22 lub nowszy. Strona nadal ma `noindex`; przed publicznym startem usuń ten znacznik z `index.html`.

## Układ sprzedażowy landingu

Kolejność: hasło z dowodem (system stojący za 150+ rozwodami miesięcznie) → pasek faktów → problem („dziś” kontra „z MediatorOS”) → założyciel → przykładowa sprawa → funkcje → do jakich spraw i dla kogo (oraz do czego nie służy) → white label → cennik z kosztem na sprawę → pytania → wezwanie do działania.

Wszystkie liczby i fakty pochodzą od zleceniodawcy albo z `kamiljura.pl`. Strona celowo nie zawiera opinii klientów, liczb o oszczędności czasu ani gwarancji, bo nie ma na nie danych. Zdania o występach w mediach, podcaście i powodach powstania systemu wymagają autoryzacji Kamila Jury.

## Wersje językowe

Landing ma dwie wersje: angielską (`#/`) i polską (`#/pl`), z przełącznikiem PL/EN w nawigacji. Wszystkie teksty obu wersji są w `src/landing/copy.ts`. Polska strona tłumaczy też żywą kartę sprawy (nazwy tematów i etykiety statusów), a „Back to site” z aplikacji wraca do języka, z którego się przyszło.

Sama aplikacja demo i portale pozostają po angielsku, zgodnie z pierwotnym założeniem; polska strona mówi o tym wprost.

## Propozycje symbolu

`brand/logo-proposals.html` pokazuje sześć wariantów symbolu (A–F) na jasnym i ciemnym tle, z nazwą i w małych rozmiarach. Pliki SVG są w `brand/symbols/`. Kolejne rundy są w `brand/logo-proposals-2.html` i `brand/logo-proposals-3.html`.

**Wybrany znak: F12**, czyli zbieżność na zaokrąglonym kaflu. Gotowe pliki są w `brand/logo/` (ikona ciemna i jasna, favicon, logo z nazwą na jasne i ciemne tło, sam symbol). W produkcie znak pojawia się jako: logo w nawigacji, stopce i panelu bocznym, favicon, ekran ładowania przy starcie (symbol rysuje się sam, ok. 1 s, czysty CSS), animowany wskaźnik przy budowaniu projektu ustaleń, znaczek przy nadtytułach sekcji, znak wodny w końcowym wezwaniu, linia nad stopką, puste stany i przewodnik. Portale klientów pozostają pod marką kancelarii i nie pokazują znaku MediatorOS. Animacje wyłączają się przy ustawieniu „ogranicz ruch”.

## Sekcja o założycielu

Landing zawiera sekcję „Who built it” o Kamilu Jurze i kancelarii Nowy Etap (pozycja „Founder” w nawigacji).

- Zdjęcia pochodzą z `kamiljura.pl` (podstrona „O autorze”), zostały przycięte, zmniejszone i osadzone lokalnie w `src/assets/`. Nic nie jest pobierane w czasie działania strony. Przed publikacją potwierdź prawa do ich użycia.
- Fakty: mediator i prawnik, ponad 4 000 spraw oraz cytat pochodzą z `kamiljura.pl` (cytat w tłumaczeniu na angielski). Rola założyciela Nowego Etapu, 150+ rozwodów miesięcznie i powstanie oprogramowania na potrzeby kancelarii pochodzą od zleceniodawcy.
- Strony `nowy-etap.pl` i `sekretyrozwodu.pl` odrzuciły automatyczne pobieranie, więc nie były źródłem.
- Treść historii jest szkicem do autoryzacji przez Kamila Jurę.

## Architektura

```
src/
  domain/      czysty TypeScript, bez Reacta i DOM
    types.ts        Case, Party, Consent, Slot, Session, Issue, AgreementVersion, Invoice, PracticeBrand
    availability.ts część wspólna dostępności, rezerwacja i zmiana terminu bez duplikatów
    contact.ts      próby kontaktu, zgody, zatrzymanie zaproszeń, wstrzymanie i przerwanie
    agreement.ts    statusy ustaleń, reguły konfliktu, wersje, unieważnianie akceptacji
    portal.ts       model widoku portalu strony (jedyne dane, które trafiają do portalu)
    pricing.ts, billing.ts, cases.ts, brand.ts, attention.ts, time.ts
  adapters/    symulowane adaptery: ai.ts, calendar.ts, conference.ts, documents.ts
  state/       symulowane repozytorium (pamięć + opcjonalne sessionStorage), store, router w hashu
  data/        dane przykładowe (8 spraw)
  ui/          wspólne komponenty (WaveBackground, dialog, logo, dokumenty)
  landing/ app/ portal/   widoki
tests/         testy jednostkowe domeny
e2e/           scenariusze Playwright i strona-host dla iframe
```

Katalog `domain/` nie importuje niczego z Reacta ani przeglądarki, więc można go współdzielić z React Native albo uruchomić w powłoce Capacitor. Adaptery mają interfejsy, pod które podstawia się prawdziwe usługi.

Zegar demo jest stały (poniedziałek 11 stycznia 2027, 08:30 czasu londyńskiego), żeby każdy widział ten sam tydzień.

## Ograniczenia demo

- **Role są symulowane.** Portal strony renderuje wyłącznie obiekt `PortalView` zbudowany w `domain/portal.ts` i nie ma dostępu do obiektu sprawy, ale cały stan znajduje się w przeglądarce. To rozdzielenie modeli widoku, a nie kontrola dostępu. Frontend nie zapewnia produkcyjnej kontroli dostępu: w prawdziwym produkcie filtrowanie danych musi robić serwer.
- Brak backendu, logowania, rejestracji, płatności, wysyłek, analityki i domeny. Zaproszenia i udostępnienia to podglądy; nic nie jest wysyłane.
- Pokój spotkania to makieta układu. Nie ma kamery, mikrofonu, transmisji, nagrywania, transkrypcji ani analizy rozmowy.
- „Generate draft” to lokalny szablon, który układa treści zapisane przez mediatora. Nie jest to model AI i nie dopisuje postanowień.
- Projekt ustaleń jest roboczym podsumowaniem. Potwierdzenie w portalu nie jest podpisem i nie ma mocy prawnej.
- Stan trzyma się w pamięci i w `sessionStorage` karty; znika po zamknięciu karty lub resecie.
- Siatka dostępności obejmuje jeden przykładowy tydzień w slotach godzinnych.
- Limit 4 prób kontaktu i cennik (Solo €39, Professional €99, Practice €299) to przykłady koncepcyjne.
- Integracje w Settings są opisami, bez OAuth.

## Wymagania przed produkcją

1. Backend z autoryzacją po stronie serwera: osobne tożsamości mediatora i każdej strony, filtrowanie danych per rola, dziennik dostępu.
2. Uwierzytelnianie (mediator: SSO/2FA; strony: bezpieczne linki jednorazowe), zarządzanie sesją, ekrany logowania i onboardingu.
3. RODO: podstawy przetwarzania, umowy powierzenia, retencja i usuwanie danych, rejestr zgód z rozdzieleniem zgody na udział od zgody na udostępnianie informacji, DPIA dla danych o sytuacji rodzinnej.
4. Procedura bezpieczeństwa (przemoc domowa): zatwierdzony przez praktyków proces oceny, bezpieczne kanały kontaktu weryfikowane z osobą, brak powiadomień ujawniających drugą stronę.
5. Prawdziwe integracje: kalendarz, wideokonferencja z poczekalnią i osobnymi pokojami, e-mail/SMS z kontrolą dostarczalności, płatności, ewentualnie podpis elektroniczny.
6. Jeżeli ma powstać prawdziwy asystent AI: zakres danych wejściowych, brak treści rozmów, wymuszona kontrola mediatora, ocena jakości i rejestr zmian.
7. Przegląd prawny treści dokumentów i komunikatów w każdej jurysdykcji, w której produkt będzie oferowany.
8. Strefy czasowe i zmiany czasu w pełnym kalendarzu, sesje o różnej długości, powtarzalność.
9. Audyt dostępności WCAG 2.2 AA z czytnikami ekranu i testy na fizycznych urządzeniach iOS/Android.
10. Szyfrowanie w spoczynku i w tranzycie, kopie zapasowe, monitoring, testy penetracyjne.
11. Rozliczenia SaaS (plany, nadwyżki, faktury) i panel administracyjny kancelarii z wieloma mediatorami.

## Co zostało przetestowane

Wykonane automatycznie (`npm run build`, `npm test`, `npm run e2e`):

- typecheck w trybie strict i build produkcyjny;
- 33 testy jednostkowe logiki domenowej (część wspólna terminów, limity kontaktu, odmowa i bezpieczeństwo, reguły projektu ustaleń, unieważnianie akceptacji, model widoku portalu, cennik, podział opłat, walidacja nowej sprawy);
- 169 sprawdzeń w Chromium na `dist/MediatorOS.html` otwartym z `file://`:
  - pełna ścieżka landing → sprawa → termin → zmiana terminu → spotkanie → £575 wpisane ręcznie → projekt → kontrola → udostępnienie → portal A → portal B → zmiana kwoty → wycofanie wersji i akceptacji → wersja 2 → reset;
  - brak wspólnego terminu, odmowa udziału, ocena bezpieczeństwa, limit prób, wstrzymanie i przerwanie, zmiana marki, lista spraw (szukanie, filtry, sortowanie, pusty wynik), nowa sprawa z walidacją, podział opłaty;
  - brak danych drugiej strony w wyrenderowanym DOM obu portali;
  - szerokości 360, 390, 768 i 1440 px na 20 ekranach: brak poziomego przewijania i błędów konsoli; na 360 i 390 px kontrolki mają co najmniej 44 px wysokości;
  - każdy aktywny przycisk na 20 ekranach coś zmienia, każdy link prowadzi do trasy w aplikacji;
  - praca z wyłączoną siecią i zero żądań sieciowych; iframe z `sandbox` bez `allow-same-origin`;
  - klawiatura: skip link, Spacja w siatce, dialog modalny z Escape i powrotem fokusu; `prefers-reduced-motion`;
  - zgodność z identyfikacją przy 1440, 694 i 390 px: obliczone style (tło, rama, karta, kroje, przyciski, etykiety) oraz geometria 34 ścieżek SVG porównane z wartościami z briefu.

Czego środowisko nie pozwoliło sprawdzić:

- porównania ze wzorcem `MediatorOS.html` i zrzutem karty CASE #1042 — nie było ich w repozytorium, więc weryfikacja opiera się na wartościach liczbowych z briefu;
- prawdziwej klawiatury ekranowej — zasymulowano ją zmniejszeniem wysokości okna do 420 px przy aktywnym polu;
- fizycznych urządzeń, Safari i Firefoksa, bezpiecznych marginesów iOS na sprzęcie;
- czytników ekranu i pełnego audytu kontrastu;
- rzeczywistego okna wydruku / zapisu do PDF.
