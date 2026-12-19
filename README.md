# Likus 10 minučių iki svečių

**Protobetlas.exe · Kalėdos 2026** · 4–30 dalyvių · 2–6 komandos · 5 turai po 10 klausimų · 5 atsarginiai · apie valandą nuo starto.

**Diegiančiam agentui** – [visas diegimas į protobetlas.vild.lt, patikra ir atkūrimas](docs/DIEGIMAS.md). Toliau aprašytas vietinis vakaras.

1. **Paleisk.** Projekto aplanke reikia „Node.js“ 24.8 ar naujesnės 24-os versijos. Pirmą kartą vykdyk `npm ci && npm run setup`. Prieš vakarą vykdyk `npm run content -- check && npm run dev`. Terminalą palik atvertą, kompiuterį prijunk prie maitinimo ir išjunk jo užmigdymą.
2. **Susiek TV.** Atverk [valdymą](http://127.0.0.1:3100/admin) ir [TV](http://127.0.0.1:3100/tv). Slaptažodis yra vietinio `.env` failo `ADMIN_SECRET` eilutėje. Spausk **Susieti TV**, per 5 min. įvesk vienkartinį kodą TV lange.
3. **Patikrink garsą ir QR.** TV spausk **Įjungti garsą ir pradėti**. Turi nuskambėti keturios natos. Nuo sofos patikrink A–D įskaitomumą. Garsumas ir pakartotinis testas yra viršuje dešinėje. Telefone tame pačiame „Wi-Fi“ nuskaityk QR. Turi atsiverti [žaidėjo langas](http://127.0.0.1:3100/) su užpildytu partijos kodu. Telefone naudok TV rodomą adresą.
4. **Išbandyk dviese.** Valdyme spausk **Demo**. Abu žaidėjai telefonais nuskaito naują TV rodomą QR kodą arba įveda tą patį šešiaženklį kodą. Vedėjas gali rinktis **Prisijungti kaip žaidėjui**. Kai abu turite po komandą, valdyme spausk **Pradėti**. Du turai po tris atskirus klausimus užtruks apie 2 min. Po finalo skiltyje **Partijos ir repeticija** atverk išsaugotą partiją arba rinkis **Nauja partija**.
5. **Žaisk.** Visi, taip pat ir administratorius, prisijungia per QR. Administratoriaus langą palik kitame skirtuke. Galima rinktis komandas arba spausti **Burtai**. Patikrink skaičių, TV, garsą ir automatinį režimą. Spausk **Pradėti** vieną kartą. Klausimų redaktoriuje matosi atsakymai.
6. **Jei kas nutiktų.** Prireikus spausk **Pauzė**. Nutrūkus TV ryšiui grįžk į `/tv`, įjunk garsą, valdyme spausk **Tęsti**. Jei procesas sustojo, tame pačiame aplanke vėl paleisk `npm run dev`. **Nekurk naujos partijos.** Atverk tuos pačius adresus, patikrink fazę ir balsus, tada tęsk.

## Adresai ir eiga

| Kam | Šiame kompiuteryje | Įdiegus serveryje |
|---|---|---|
| Žaidėjams | [Pradžia](http://127.0.0.1:3100/) | [protobetlas.vild.lt](https://protobetlas.vild.lt/) |
| Televizoriui | [TV](http://127.0.0.1:3100/tv) | [TV](https://protobetlas.vild.lt/tv) |
| Administratoriui | [Valdymas](http://127.0.0.1:3100/admin) | [Valdymas](https://protobetlas.vild.lt/admin) |
| Patikrai | [Būsena](http://127.0.0.1:3100/health) | [Būsena](https://protobetlas.vild.lt/health) |

Vietiniam žaidimui palik `PUBLIC_URL=` tuščią. Terminale patikrink aptiktą LAN adresą. Jei naudojamas VPN ar keli tinklai, įrašyk į `.env` kompiuterio adresą, pvz., `PUBLIC_URL=http://192.168.1.25:3100`, ir paleisk iš naujo. Tinkle įrenginiai turi galėti bendrauti tarpusavyje. Vietinis HTTP tinka patikimam privačiam tinklui. Žaidžiant mobiliuoju ryšiu reikia viešo HTTPS serverio. [Diegimas ir kopijų iškėlimas](docs/DIEGIMAS.md).

**Demo** laukiamasis tuščias, užtenka dviejų žmonių. Žaidėjų vardus, piešinius ir balsus siunčia tik jų telefonai. Pirmi penki klausimai trunka po 10 s, paskutinis – 14 s. Jei po šešto klausimo taškai lygūs, abu dalijasi pirma vieta. Atskirai pasiekiama **Partijos ir repeticija → Paleisti repeticiją** skirta ilgosios partijos techninei patikrai su imituojamais dalyviais.

Komandos vardui skiriamos 45 s, piešimui 60 s. Klausimui įprastai 35 s, ilgesniam iki 60 s, intrigai 2 s, paaiškinimui 16 s, rezultatui 5 s, pertraukai 75 s. **Eiga ir trukmės** leidžia keisti laiką bei režimą. Rankiniu režimu pasibaigus balsavimui atsakymai užsirakina automatiškai, kitus etapus patvirtina administratorius.

Balsą galima keisti iki termino. Lygybę sprendžia kapitonas, paskui fiksuota narių eilė. Prisijungę vėliau ar perkelti balsuoja naujoje komandoje nuo kito klausimo. Naujam telefonui pasirink **Keiti telefoną? Perimk savo vietą**, įrašyk tą patį slapyvardį ir kodą. Administratoriui sutikrinus keturis skaitmenis ir paspaudus **Perduoti**, senas telefonas praranda vietą. Paprastai grįžtant pakanka tos pačios naršyklės.

**Kartoti mediją** padeda po įkėlimo klaidos. Jei failo atverti nepavyksta, skiltyje **Taisymai** įrašyk priežastį ir rinkis **Pakeisti atsarginiu**. Pakartotinė peržiūra taškų neprideda. Naujas bandymas anuliuoja seno bandymo taškus. Lyderiams surinkus po lygiai galima palikti bendrą vietą arba skirti papildomą klausimą.

## Klausimų keitimas

- Naršyklėje atverk **Klausimų redagavimas**, pasirink klausimą, keisk tekstą ir teisingą raidę. Įkelk paveikslą arba garsą su kilme, leidimu ir neutraliu aprašu. Patikrink TV ir telefoną prieš bei po atsakymo, peržiūrėk skirtumus, skelbk. Norint grįžti, pasirink ankstesnę versiją ir ją paskelbk.
- Failuose keisk vieną objektą arba visą `questions` sąrašą atitinkamame `content/kaledos-2026/round-XX.json`. Išlaikyk esamus ID. Vietinę mediją dėk į `media/`, jos aprašą į `media.json`. [Formatas ir komandų pavyzdžiai](content/README.md).
- Patikra vienam klausimui – `npm run content -- check content/kaledos-2026 r2-q02`. Publikavimas – `npm run content -- import content/kaledos-2026`. Perkompiliuoti nereikia. **Nauja versija taikoma naujoms partijoms.** Esamai partijai administratorius gali per **Taisymai** atnaujinti vieną dar nerodytą klausimą.

## Atkūrimas ir patikra

- **Žurnalas → Patikrinti atkūrimą** palygina iš įvykių atkurtą būseną su saugoma. Žurnalas privatus. CSV skirtas balsams ir rezultatams, JSONL yra įvykių seka. **Atkūrimo archyvas** atsisiunčia visą partiją su klausimais ir medija. Laikyk archyvą saugiai.
- Atverk **Valdymas → Partijos ir repeticija → Atkurti iš archyvo (.pbt)**. Bus sukurta atskira kopija. Atverk ją sąraše. Kopija turi naują kodą, žaidėjai atsiima senas vietas per telefono perėmimą. Originalas lieka sąraše.
- `npm run content -- backup` sukuria kopiją iškart. Kopijos rašomos ir automatiškai į `backups/`. Išsaugok `BACKUP_KEY` atskirai nuo archyvo. [Kur laikomi duomenys ir kaip grįžti po disko gedimo](docs/DIEGIMAS.md#atkūrimas).
- `npm run check && npm test` tikrina tipus, taisykles, ryšį, duomenis ir avarinius perkrovimus. Naršyklėms pirmą kartą paleisk `npx playwright install chromium webkit`. Tada `npm run test:e2e`, `npm run test:e2e -- --webkit`, `npm run test:e2e -- --stress` ir `npm run test:e2e -- --auto`. Visą vakarą įprastu greičiu su 15 atskirų žaidėjų naršyklių atkuria `npm run test:e2e -- --evening`. Testai naudoja laikinas bazes. [Naršyklės vaizdai ir testų režimai](docs/VAIZDAI.md).

Visi vakaro vaizdai, šriftai ir garsai yra vietiniai. Žaisti nereikia AI rakto, išorinio grotuvo ar mokamos paslaugos.
