# Būsimam klausimų redaktoriui

- Gavęs prašymą keisti klausimus, liesk tik sutartus turinio ir medijos failus. Neliesk svetainės, stilių, variklio, kitų klausimų, laikmačių ar rezultatų.
- Saugok UTF-8, turo ir klausimų ID, A–D variantų ID bei eilę. Išlaikyk vieną teisingą variantą. Nerašyk HTML, CSS ar kodo.
- Patikrink faktus patikimuose šaltiniuose, įrašyk tikslias nuorodas ir ką jos patvirtina. Logikai pateik sprendimą. Neviešink privataus draugų konteksto. Patikrink vietinių failų kilmę, licencijas ir neutralias užuominas.
- Vadovaukis [formatu](README.md). Iš projekto šaknies, pvz., keisdamas 12 klausimą, vykdyk `npm run content -- check content/kaledos-2026 r2-q02`, tada `npm test` ir `npm run test:e2e -- --temporary`. Aplanke `.tmp/chromium/` peržiūrėk klausimą (`q12-*.png`) ir atsakymą (`q12-r-*.png`) abiejų dydžių TV ir telefono ekranuose.
- Jei prašoma publikuoti, po patikrų vykdyk `npm run content -- import content/kaledos-2026`. Svetainės perkompiliuoti nereikia. Aktyvioje partijoje klausimų nekeisk be atskiro nurodymo.
