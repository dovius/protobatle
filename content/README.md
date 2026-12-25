# Klausimyno redagavimas

Draugų rinkinys yra UTF-8 JSON kataloge [kaledos-2026](kaledos-2026/). [Vykdoma sutartis](../src/shared/content.ts) apibrėžta griežtomis „Zod“ schemomis. Tos pačios taisyklės naudojamos naršyklėje, komandų eilutėje ir serveryje. Vaizdus ir garsus papildomai [tikrina serveris](../src/server/catalog.ts).

[Šeimos Kalėdos 2026](seimos-kaledos-2026/) turi atskirą `id` ir savas versijas. Rinkinį sudaro 3 × 10 klausimų, 3 atsarginiai ir 7 vietiniai paveikslai. Originalius „WebP“ failus perrašo `node scripts/seimos-atvirukai.mjs`. Išlaikyk klausimų bei medijos ID ir eilę. Jei TV neparodo būtino vaizdo, susijusią vietą užima pirmas nepanaudotas atsarginis klausimas. Kol vaizdas nepatikrintas, tam paliekamas bent vienas atsarginis klausimas.

Pirmą kartą serveris pridės šį rinkinį ir į esamą bazę. Pakeitęs failus tikrink `npm run content -- check content/seimos-kaledos-2026` bei `npm run test:e2e -- --family`. Šeimos partijai skirti kadrai yra `.tmp/seimos-chromium/`. Jei reikia paskelbti pakeitimus, vykdyk `npm run content -- import content/seimos-kaledos-2026`. Naują partiją kurk valdyme pasirinkęs rinkinį. Paskelbtą versiją taip pat gali keisti redaktoriuje pasirinkęs **Rinkinys**.

Trumpai partijai skirtas atskiras [demo](demo/) rinkinys su dviem turais po tris klausimus. Jį tikrink komanda `npm run content -- check content/demo`, žaidimą dviese – `npm run test:e2e -- --demo`. Iliustracijas sugeneruoja `node scripts/demo.mjs`. Kuriant „Demo“ partiją serveris pats perskaito šį katalogą. Pagrindinio klausimyno versija lieka ta pati.

| Failas | Turinys |
|---|---|
| `manifest.json` | `schema: 1`, pavadinimas `title` ir atskiram rinkiniui skirtas stabilus `id`. Draugų rinkinys lieka be `id`. |
| `round-01.json` … `round-12.json` | Turo `id`, `title` ir masyvas `questions`. Galima pridėti įžangą `intro` ir pertraukos užrašą `conversation`. Failų numeriai ir eilučių tvarka masyve nustato žaidimo eilę. Leidžiama 1–12 turų po 1–50 klausimų. |
| `reserve.json` | Atskiras iki 30 atsarginių klausimų masyvas. Naudojami iš eilės. |
| `media.json` ir `media/` | Failo vardas siejamas su `alt`, `origin`, `license` ir pasirenkama šaltinio nuoroda `url`. |

## Vienas klausimas arba visas turas

Pavyzdžiui, 12 klausimas yra `round-02.json` įrašas `r2-q02`. Keisk tik reikiamus laukus. Keisdamas visą turą perrašyk jo pavadinimą ir `questions`, palik stabilų turo ID ir esamų vietų ID. Naujiems klausimams suteik unikalius ID. Papildomas turas yra kitas `round-XX.json`. Atskirą paketą patogu pradėti nuo eksporto į tuščią aplanką.

- `id` prasideda mažąja lotyniška raide, leidžiami skaitmenys ir brūkšneliai, daugiausia 41 ženklas. `kind` yra `choice` arba `gifts`. Pastarasis naudoja tik iš anksto įdiegtą serverio generatorių. Tekste palik „Šįvakar mūsų yra 15“. Vienam bandymui skaičius užfiksuojamas prieš klausimą. Kai žaidžia 4 arba 5 žmonės, rodoma hipotetinė 15 žmonių situacija.
- Nurodyk `topic`, `difficulty` (`easy`, `medium`, `hard`), `seconds` (10–60), `question` (iki 196 ženklų), jei reikia `clue` (iki 36). 35 s naudoja įprasto klausimo nuostatą, kitoms trukmėms taikoma ilgo klausimo viršutinė riba.
- `options` yra keturi objektai su `id` reikšmėmis `a`, `b`, `c`, `d` šia tvarka. Kiekvienas turi unikalų `text` iki 54 ženklų. `correctOptionId` yra viena iš keturių raidžių. `explanation` iki 208 ženklų. Ilgiausius tekstus būtinai peržiūrėk.
- `verification.type` yra `source` su tikslių nuorodų sąrašu `urls` arba `derivation`. Į `detail` įrašyk, ką šaltinis patvirtina, arba visą sprendimą. Pirmiausia patikrink faktą pats. Automatinė patikra tikrina struktūrą ir failus.
- `media` yra vietinis failo vardas arba `null`. Neprivalomas `reveal` yra paveikslas, rodomas po atsakymo. Vardams naudok mažąsias lotyniškas raides, skaitmenis ir brūkšnelius. Pakete nėra HTML, vykdomo kodo, stilių ar savavališkų kelių.

## Medija

Lengviausia įkelti per redaktorių. Pasirink **Klausimo medija** arba **Atsakymo vaizdas**, įkelk failą, aprašyk kilmę bei leidimą ir išsaugok naują versiją. Paveikslai paverčiami į „WebP“. Garso failams reikia toliau aprašyto WAV formato. Vienas failas iki 5 MiB, visas rinkinys mažesnis nei 64 MiB. Naudok savo arba tinkamai licencijuotus failus.

Redaguojant failuose tinka vieno kadro JPG, PNG arba WebP be EXIF, XMP, IPTC ir komentarų, bent 120×80, iki 16 mln. taškų. Garsui reikia iki 30 s 22 050 Hz mono PCM 16 bitų WAV be papildomų antraščių. Jei turi „FFmpeg“ ir savo failą `irasas.wav`, iš jo gali paruošti dešimties sekundžių ištrauką.

```sh
ffmpeg -i irasas.wav -t 10 -af loudnorm=I=-16:TP=-2:LRA=7 \
  -ac 1 -ar 22050 -c:a pcm_s16le -map_metadata -1 -fflags +bitexact \
  -flags:a +bitexact content/kaledos-2026/media/m51.wav
```

Įrašyk failą į katalogo aprašą, priskirk klausimui, patikrink per TV. Originalų licencijos ir nuorodos yra [media.json](kaledos-2026/media.json). [Vaizdų kilmė ir integruoto „ImageGen“ užklausa](provenance/kilme.md) atskleidžia 43 klausimo atsakymą. Pradiniams failams atkurti skirti `scripts/pictures.mjs` ir `scripts/audio.mjs`. Pirmam reikia originalų iš `npm test -- tests/sources.ts`. Šie scenarijai perrašo atitinkamus rinkinio failus.

## Patikra ir publikavimas

Komandas vykdyk projekto šaknyje. Patikra visada tikrina ir visą rinkinį. Paskutinis argumentas papildomai suranda nurodytą ID.

```sh
npm run content -- check content/kaledos-2026 r2-q02
npm run test:e2e
npm run content -- import content/kaledos-2026
npm run content -- versions
npm run content -- export .tmp/mano-rinkinys
```

Žvaigždute pažymėta kiekvieno rinkinio paskelbta versija. Grąžinimui naudok `npm run content -- rollback VERSIJOS_SHA256`, pasirinktos versijos eksportui – `npm run content -- export KITAS_TUŠČIAS_APLANKAS VERSIJOS_SHA256`. Be versijos eksportuojamas draugų rinkinys. Publikavimas ir grąžinimas keičia tik to rinkinio versiją naujoms partijoms. Redaktoriaus pakeitimai lieka bazėje, todėl prieš tolesnius failų pakeitimus eksportuok reikiamą versiją.
