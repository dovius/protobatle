# Diegimas į protobetlas.vild.lt

Vienas „Node.js“ procesas aptarnauja žaidimą ir naršykles. Komandos keliauja HTTP POST, o aktuali būsena perduodama SSE srautu. „Caddy“ yra vienintelis viešas įėjimas. Jis perduoda kliento adresą ir [tiesiogiai persiunčia įvykių srautą](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#streaming). Šriftai ir visa medija diegiami kartu su projektu.

## Paleidimas

1. Reikia serverio su „Docker“ ir „Docker Compose“, į jį nukreipto `protobetlas.vild.lt` bei pasiekiamų 80 ir 443 TCP prievadų. Konfigūracija taip pat naudoja 443 UDP. Jei šiuos prievadus jau valdo kita paslauga, prie esamo tarpinio serverio pritaikyk [Caddyfile](../Caddyfile).
2. Įkelk projekto šaltinius. Savo `.env`, žaidimų, kopijų ar kūrimo aplankų į viešą katalogą nedėk. Naujam serveriui nukopijuok `.env.example` į `.env`, priskirk teises `chmod 600 .env`. Dviem skirtingais `openssl rand -hex 24` paleidimais sugeneruok `ADMIN_SECRET` ir `BACKUP_KEY`. Išsaugok juos slaptažodžių tvarkyklėje. Jei atkuri seną archyvą, naudok jo pradinį raktą.
3. Nustatyk `PUBLIC_URL=https://protobetlas.vild.lt`. `compose.yaml` abi paslaugas konfigūruoja tuo pačiu adresu ir naudoja jį kaip numatytąjį. Projekto šaknyje vykdyk šias komandas.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl --fail https://protobetlas.vild.lt/health
```

Turėtum gauti `{"ok":true}`. Patikrink `/admin`, susiek `/tv`, įjunk garsą ir mobiliuoju ryšiu nuskaityk QR. Telefono slapyvardis turi iškart pasirodyti TV. Sužaisk repeticiją, atsisiųsk ir patikrink pirmą archyvą. Diagnostikai tinka `docker compose logs --tail=80 app caddy`.

- Vidinis prievadas yra 3100. Naudok vieną `app` egzempliorių. „Compose“ įjungia automatinį paleidimą iš naujo. Tomai `data`, `media`, `backups` saugo bazę, leidimų failus ir kopijas. Kiti du tomai skirti „Caddy“. Išsaugojimui nenaudok `docker compose down -v`.
- Kiekvieną kartą paleidžiant automatiškai pritaikoma [SQL migracija](../migrations/001.sql). Tuščia bazė gauna pradinį rinkinį. Paskelbus kitą rinkinį jo neperrašo nei programos atnaujinimas, nei perkrovimas.
- Atnaujintą rinkinį galima perduoti veikiančiam konteineriui. Pirma vykdyk `docker compose cp content/kaledos-2026 app:/tmp/paketas` į dar nenaudotą aplanką, tada `docker compose exec app node scripts/content.ts check /tmp/paketas` ir `docker compose exec app node scripts/content.ts import /tmp/paketas`. Naršyklės redaktorius veikia ir serveryje.
- Vietiniame režime `npm run build && npm start` atitinka `npm run dev`. Kelius galima nustatyti per `DATA_DIR`, `MEDIA_DIR`, `BACKUP_DIR`. Įprastai tai `data/`, `data/media/`, `backups/`. Serveris klauso `HOST` ir `PORT`, pagal nutylėjimą `0.0.0.0` ir `3100`. Sesijų pasirašymui naudojamas `ADMIN_SECRET`, jį pakeitus reikės prisijungti iš naujo.

## Atkūrimas

**Procesas ar konteineris sustojo, diskas sveikas.** Paleisk tą patį procesą su tais pačiais tomais ir paslaptimis. Pavyzdžiui, `docker compose up -d`. SQLite naudoja WAL ir `synchronous=FULL`. Viena transakcija įrašo įvykį ir būseną prieš patvirtinimą naršyklei. Kartojama komanda atpažįstama pagal partijos ir komandos ID. Kartą per sekundę atnaujinamas laiko atskaitos taškas. Aktyvus žaidimas grįžta pauzėje, laukiamasis ir finalas lieka vietoje. Palygink balsus ir laiką, prijunk TV, spausk **Tęsti**.

**Patikra.** `game_events` yra tik papildomas žurnalas. Būsena atkuriama iš įrašytų pokyčių, todėl nereikia kartoti burtų ar perskaičiuoti balsų. Keičiantis fazei ir periodiškai įrašomos momentinės kopijos. `npm run content -- verify` patikrina atkūrimą nuo pradžios ir nuo paskutinės kopijos. Konteineryje naudok `docker compose exec app node scripts/content.ts verify`. CSV ir JSONL galima gauti privačiame žurnale. Savarankiškam atkūrimui naudok `.pbt`.

**Kopija kitame įrenginyje.** Kas dvi minutes pasikeitusi aktyvi partija išsaugoma atskirame kataloge, laikoma iki 12 jos kopijų. Kopija daroma ir tvarkingai stabdant serverį. Paskutinį archyvą gali parsisiųsti per **Žurnalas → Atkūrimo archyvas** kitame kompiuteryje. Alternatyva serveryje iš projekto aplanko yra tokia.

```sh
docker compose exec app node scripts/content.ts backup
mkdir -p kopijos
docker compose cp app:/app/backups/. ./kopijos/
```

Iš kito kompiuterio, įrašęs savo SSH naudotoją, serverį ir tikrą projekto kelią, vykdyk `scp -r naudotojas@serveris:/kelias/iki/protobetlas/kopijos ./`. Archyvas turi JSONL įvykius, piešinius, herbus, reikalingus turinio leidimus, mediją, laiko žymą ir schemos versiją. HMAC-SHA256 patikrina vientisumą. Archyvas nešifruotas. Jame yra privatūs balsai, slapyvardžiai ir teisingi atsakymai. Laikyk ribotos prieigos saugykloje, raktą laikyk atskirai.

**Prarastas diskas.** Atkuriami duomenys iki paskutinės kitur išsaugotos kopijos. Jei liko tik tame diske buvusios kopijos arba pamestas jų raktas, šis būdas nepadės. Naujoje aplinkoje paruošk projektą ir `.env` su ankstesniu `BACKUP_KEY`. Iki pirmo serverio paleidimo įkelk archyvą.

```sh
npm ci
npm run content -- restore /kelias/iki/partija.pbt
npm run content -- verify
npm run dev
```

Tuščioje bazėje kopija tampa aktyvi. Jei serveris jau paleistas, importuok per **Partijos ir repeticija**, pasirink naują kopiją ir spausk **Atidaryti**. Pradinė partija išlieka. Atkurtos kopijos kodas naujas. Perimk žaidėjų vietas pagal [atmintinę](../README.md), patikrink balsus ir tęsk.
