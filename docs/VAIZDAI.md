# Protobetlas naršyklėje

Tai atskirų bandomųjų partijų vaizdai. Jų kodai ir QR jau nebegalioja. Norint prisijungti prie vakaro reikia nuskaityti gyvą TV ekraną. [Paleidimo atmintinė](../README.md)

![TV laukiamasis su 15 svečių](screenshots/06-tv-laukiamasis.png)

## Galima žiūrėti prieš vakarą

| Etapas | TV | Telefonas |
|---|---|---|
| Pradžia | [Susiejimas](screenshots/03-tv-kodas.png) · [Garso patikra](screenshots/04-tv-garsas.png) | [Prisijungimas](screenshots/01-prisijungimas-360.png) · [Valdymas](screenshots/08-valdymas.png) |
| Komandos | [23 svečiai](screenshots/33-sveciai-23.png) · [30 svečių](screenshots/33-sveciai-30.png) | [Pasirinkimas](screenshots/07-komanda.png) |
| Pavadinimai | [Vardai](screenshots/09-tv-vardai.png) | [Kapitono pasirinkimas](screenshots/09-vardas.png) |
| Piešimas | [Kiek dalių jau yra](screenshots/10-tv-piesimas.png) | [Piešimo laukas](screenshots/10-piesimas.png) |
| Herbų paradas | [4 dalys](screenshots/36-herbas-4.png) · [5 dalys](screenshots/36-herbas-5.png) · [6 dalys](screenshots/36-herbas-6.png) | [PNG išsaugojimas](screenshots/11-herbas.png) |
| Pirmas turas | [Įžanga](screenshots/12-tv-turas.png) | [Įžanga](screenshots/12-turas.png) |
| Rezultatai | [Pertrauka](screenshots/22-pertrauka-tv.png) · [Lygiosios](screenshots/42-lygiosios.png) | [Lentelė](screenshots/22-pertrauka-tel.png) |
| Nugalėtojai | [Automatinės repeticijos finalas](screenshots/26-repeticija-finalas.png) · [Šešios komandos](screenshots/44-podiumas.png) | [Podiumas](screenshots/26-repeticija-tel.png) |

## Žemiau gali matytis klausimai, atsakymai ir bandomieji balsai

| Etapas | TV | Telefonas |
|---|---|---|
| Balsavimas | [Klausimas](screenshots/13-tv-klausimas.png) · [Užrakinimas](screenshots/15-tv-uzrakinta.png) | [Klausimas](screenshots/13-klausimas.png) · [Balso pakeitimas](screenshots/14-balsas.png) |
| Ryšys | [Pauzė](screenshots/14-pauze-tv.png) | [Ryšio praradimas](screenshots/14-atsijunge.png) · [Vietos perėmimas](screenshots/14-peremimas.png) · [Patvirtinimas](screenshots/14-patvirtinimas.png) |
| Medija | [Garsas](screenshots/20-q21-tv.png) · [Vaizdas](screenshots/20-q35-tv.png) · [Triktis](screenshots/37-medijos-pauze.png) | [Išdidinimas](screenshots/38-isdidinta.png) · [Kartojimas](screenshots/37-medijos-valdymas.png) |
| Atsakymai | [Klaviatūra](screenshots/21-q16-tv.png) · [Upių schema](screenshots/21-q37-tv.png) · [Dovanos](screenshots/21-q50-tv.png) | [Mano ir komandos pasirinkimai](screenshots/16-atsakymas.png) · [Poros](screenshots/21-q50-tel.png) |
| Lygiosios | [Papildomas klausimas](screenshots/43-papildomas.png) | [Pirmaujanti komanda](screenshots/43-papildomas-tel.png) |

**Administratoriui** · [Balsavimo eiga](screenshots/13-valdymas.png) · [Dalyviai](screenshots/27-dalyviai.png) · [Trukmės ir partijos](screenshots/28-trukmes-ir-partijos.png) · [Žurnalas](screenshots/29-zurnalas.png)

**Redaktoriui** · [Telefonas](screenshots/30-redaktorius-tel.png) · [Kompiuteris](screenshots/30-redaktorius.png) · [Peržiūra](screenshots/31-perziura.png) · [Pakeitimai](screenshots/32-pakeitimai.png)

Visi [išsaugoti kadrai](screenshots/) gauti „Playwright“ naršyklėje. Komanda `npm run test:e2e -- --temporary` į `.tmp/chromium/` įrašo visų 50 klausimų ir atsakymų vaizdus keturiais dydžiais. TV tikrinamas 1280 × 720 ir 1920 × 1080, telefonas 360 × 800 ir 390 × 844.
