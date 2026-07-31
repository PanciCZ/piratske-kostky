# Pirátské kostky — počítadlo

Webová appka na počítání bodů u pirátských kostek. Běží celá v prohlížeči, žádný server. Data se ukládají lokálně v telefonu.

## Jak to spustit
- **Lokálně:** otevři `index.html` v prohlížeči (dvojklik stačí).
- **Na webu:** nahraj soubory do repozitáře a zapni GitHub Pages (Settings → Pages → Deploy from a branch → `main` / `root`).

## Soubory
- `index.html` — struktura stránky
- `style.css` — vzhled (lodní kniha kořisti)
- `app.js` — logika (hráči, body, ukládání)

## Verze
- **v0.4** — Ostrov lebek: jedním zápisem odečteš body všem ostatním hráčům; přepínač, komu kolo patří.
- **v0.3** — automatické vyskočení klávesnice na mobilu, přepínač +/− u zadávání.
- **v0.2** — historie kol u každého hráče, mazání jednotlivých zápisů.
- **v0.1** — tabulka hráčů, ruční připisování bodů, ukládání v prohlížeči.

## Co přijde dál
- Kalkulačka bodů podle pravidel (zadáš kostky a kartu, appka spočítá kolo)
- Instalace na plochu + běh offline (service worker + manifest)
- Foťák u hráče a ukládání fotek pro pozdější trénink modelu
- Automatický výpočet bodů z vyfocené plochy
