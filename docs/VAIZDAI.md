# Protobetlas naršyklėje

Tai atskirų bandomųjų partijų vaizdai. Jų kodai ir QR jau nebegalioja. Norint prisijungti prie vakaro reikia nuskaityti gyvą TV ekraną. [Paleidimo atmintinė](../README.md)

![TV laukiamasis su 15 svečių](screenshots/06-tv-laukiamasis.png)

## Galima žiūrėti prieš vakarą

[Šeimos Kalėdos 2026 · tuščias TV laukiamasis](screenshots/seimos-laukiamasis.png)

| Etapas | TV | Telefonas |
|---|---|---|
| Pradžia | [Susiejimas](screenshots/03-tv-kodas.png) · [Garso patikra](screenshots/04-tv-garsas.png) | [Prisijungimas](screenshots/01-prisijungimas-360.png) · [Valdymas](screenshots/08-valdymas.png) |
| „Demo“ dviese | [Naujas QR](screenshots/55-demo-tv.png) · [Abu prisijungė](screenshots/55-demo-dviese-tv.png) · [Finalas](screenshots/57-demo-finalas-tv.png) | [Mygtukas „Demo“](screenshots/55-demo-mygtukas.png) · [Laukiame antro](screenshots/55-demo-laukiamasis.png) · [Dvi komandos](screenshots/55-demo-dviese.png) · [Pradžia](screenshots/55-demo-startas.png) |
| Komandos | [23 svečiai](screenshots/33-sveciai-23.png) · [30 svečių](screenshots/33-sveciai-30.png) | [Pasirinkimas](screenshots/07-komanda.png) |
| Pavadinimai | [Vardai](screenshots/09-tv-vardai.png) · [28 vienoje komandoje](screenshots/34-didele-komanda.png) | [Kapitono pasirinkimas](screenshots/09-vardas.png) |
| Piešimas | [Kiek dalių jau yra](screenshots/10-tv-piesimas.png) | [Piešimo laukas](screenshots/10-piesimas.png) |
| Herbų paradas | [4 dalys](screenshots/36-herbas-4.png) · [5 dalys](screenshots/36-herbas-5.png) · [6 dalys](screenshots/36-herbas-6.png) · [28 dalys](screenshots/36-herbas-28.png) | [PNG išsaugojimas](screenshots/11-herbas.png) |
| Perkrovimas piešiant | [Pauzė TV](screenshots/47-piesimas-tv.png) | [Išlikusi dalis](screenshots/47-piesimas-tel.png) |
| Pirmas turas | [Įžanga](screenshots/12-tv-turas.png) | [Įžanga](screenshots/12-turas.png) |
| Rezultatai | [Pertrauka](screenshots/22-pertrauka-tv.png) · [Lygiosios](screenshots/42-lygiosios.png) | [Lentelė](screenshots/22-pertrauka-tel.png) |
| Nugalėtojai | [Automatinės repeticijos finalas](screenshots/26-repeticija-finalas.png) · [Šešios komandos](screenshots/44-podiumas.png) | [Podiumas](screenshots/26-repeticija-tel.png) |
| Įprastas tempas · 15 žaidėjų · 58 min. 54 s | [Bendras piešimas](screenshots/45-vakaras-piesiniai.png) · [Podiumas](screenshots/46-vakaras-finalas.png) | [Galutinė lentelė](screenshots/46-vakaras-telefonas.png) |

## Žemiau gali matytis klausimai, atsakymai ir bandomieji balsai

| Etapas | TV | Telefonas |
|---|---|---|
| Balsavimas | [Klausimas](screenshots/13-tv-klausimas.png) · [Užrakinimas](screenshots/15-tv-uzrakinta.png) | [Klausimas](screenshots/13-klausimas.png) · [Balso pakeitimas](screenshots/14-balsas.png) |
| Ryšys | [Pauzė](screenshots/14-pauze-tv.png) | [Ryšio praradimas](screenshots/14-atsijunge.png) · [Vietos perėmimas](screenshots/14-peremimas.png) · [Patvirtinimas](screenshots/14-patvirtinimas.png) |
| Atjungus TV | [Valdymas su priimtais balsais](screenshots/50-tv-rysio-valdymas.png) | [Pranešimas žaidėjui](screenshots/50-tv-rysio-telefonas.png) |
| Po proceso avarijos | [Atkurtas valdymas](screenshots/48-balsas-admin.png) | [Balsas](screenshots/48-balsas-tel.png) · [Taškas](screenshots/49-taskai-tel.png) |
| Medija | [Garsas](screenshots/20-q21-tv.png) · [Vaizdas](screenshots/20-q35-tv.png) · [Triktis](screenshots/37-medijos-pauze.png) | [Išdidinimas](screenshots/38-isdidinta.png) · [Kartojimas](screenshots/37-medijos-valdymas.png) |
| Atsakymai | [Klaviatūra](screenshots/21-q16-tv.png) · [Upių schema](screenshots/21-q37-tv.png) · [Dovanos](screenshots/21-q50-tv.png) | [Mano ir komandos pasirinkimai](screenshots/16-atsakymas.png) · [Poros](screenshots/21-q50-tel.png) |
| Lygiosios | [Papildomas klausimas](screenshots/43-papildomas.png) | [Pirmaujanti komanda](screenshots/43-papildomas-tel.png) |

**Administratoriui** · [Balsavimo eiga](screenshots/13-valdymas.png) · [Dalyviai](screenshots/27-dalyviai.png) · [Trukmės ir partijos](screenshots/28-trukmes-ir-partijos.png) · [Žurnalas](screenshots/29-zurnalas.png)

**Redaktoriui** · [Telefonas](screenshots/30-redaktorius-tel.png) · [Kompiuteris](screenshots/30-redaktorius.png) · [Peržiūra](screenshots/31-perziura.png) · [Pakeitimai](screenshots/32-pakeitimai.png)

## Kaip pakartoti patikrą

Visi [išsaugoti kadrai](screenshots/) gauti su „Playwright“. Televizorius tikrinamas 1280 × 720 ir 1920 × 1080, telefonas 360 × 800 ir 390 × 844. Tai naršyklės langų dydžiai. Garso ir įskaitomumo patikrą iš kambario atlik tikrame TV.

Pirmą kartą paleisk `npm ci` ir `npx playwright install chromium webkit firefox`. Žemiau išvardytus variantus pridėk prie `npm run test:e2e --`. Kiekvienas bandymas turi atskirą laikiną bazę.

| Parametras | Ką patikrina |
|---|---|
| `--temporary` | `.tmp/chromium/` išsaugo visus 400 klausimų ir atsakymų kadrų keturiais dydžiais. |
| `--demo` | Tikrina tuščią laukiamąjį, du atskirus žaidėjų prisijungimus, 2 × 3 klausimus, 12 balsų, taškus, atkūrimą ir grįžimą prie 50 klausimų. |
| `--family` | Šeimos rinkinys, 1280 × 720 TV ir 360 × 800 telefonas, 6 žaidėjai, 2 komandos, QR, 180 balsų ir vienas pakeitimas, pauzė, atkūrimas, 2 pertraukos, 30/30 ir grįžimas prie draugų rinkinio. Kadrai lieka `.tmp/seimos-chromium/` arba atitinkamos naršyklės aplanke. |
| `--family --evening` | Tas pats šeimos scenarijus su įprastomis trukmėmis ir vienu 15 s pratęsimu. |
| `--webkit`, `--firefox`, `--chrome` | Tą patį scenarijų pasirinkta naršykle. „Chrome“ turi būti įdiegta. „macOS“ sistemoje įdiegta „Firefox“ per BiDi vietoje lietimo naudoja pelę, ryšio triktį imituoja blokuodama užklausas. |
| `--stress` | 30 dalyvių, skirtingo dydžio komandos, užblokuota medija ir pakartojimas, lygiųjų sprendimas. |
| `--auto` | Pagreitinta partija su 14 imituojamų dalyvių ir vienu telefonu, taškų perskaičiavimas iš balsų, archyvo patikra. |
| `--evening` | Įprastos trukmės partija su 15 atskirų žaidėjų sesijų, TV ir valdymu. Tikrinami 750 balsų, 50 keitimų ir automatinės kopijos. |

Įprastai kadrai lieka `.tmp/`. Parametras `--gallery` perrašo atitinkamus galerijos vaizdus.
