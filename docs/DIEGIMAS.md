# Diegimas į protobetlas.vild.lt

**Kitam agentui.** Gavęs užduotį diegti, naudok naujausią projekto versiją ir savininko nurodytą serverį. Tikslinis adresas yra **https://protobetlas.vild.lt**. Šiame perdavime paruoštas vietinis žaidimas ir diegimo failai. Viešas diegimas dar neatliktas. Domeno, sertifikato ir viešos partijos būseną patikrink diegdamas.

- Naujam serveriui atlik 1–5 žingsnius. Jei jau yra šio žaidimo duomenų, prieš pakeitimus pereik prie [atnaujinimo](#atnaujinimas).
- Naudok vieną `app` procesą. Jis aptarnauja žaidimą, failus, HTTP POST komandas ir SSE srautus. SQLite, įkeltai medijai ir archyvams skirti ilgalaikiai tomai. Atskiros DB, AI rakto ar mokamos paslaugos nereikia.
- Jei jau naudojama diegimo platforma, išlaikyk jos nustatytą leidimų ir paslapčių valdymą. Viešink tik `app` HTTP paslaugą per HTTPS. Projekto kataloge ir atsarginėse kopijose yra privatūs atsakymai.

## 1. Aplinka ir šaltiniai

1. Patikrink suteiktą prieigą, naudojamą „Docker“ kontekstą, laisvą disko vietą ir ar tuo pačiu [„Compose“ projekto vardu](https://docs.docker.com/compose/how-tos/project-name/) `protobetlas` jau nėra veikiančios paslaugos arba tomų. Toliau pateiktos komandos skirtos „Linux“ serveriui su „Docker Engine“ ir „Docker Compose“ papildiniu. Vykdyk iš aplanko su [compose.yaml](../compose.yaml).

```sh
docker context show
docker version
docker compose version
docker compose ls -a
docker volume ls --filter label=com.docker.compose.project=protobetlas
df -h .
```

2. Patikrink `protobetlas.vild.lt` A ir, jei yra, AAAA įrašus. Jie turi vesti į viešą įėjimo tašką. Jei už domeną atsakingas savininkas, perduok jam tikslų trūkstamą įrašą ir adresą. Esamų svetainių paslaugų nestabdyk. Patikrink, kas jau aptarnauja TCP 80, TCP 443 ir UDP 443, ir pasirink 4A arba 4B.
3. Jei gavai paruoštą `protobetlas.tar.gz` ir `protobetlas.tar.gz.sha256`, pereik prie 4 punkto. Jei diegi iš „Git“, įsitikink, kad serveryje bus ir paskutiniai vietiniai pakeitimai. `git status --short` parodo, kas liktų už paskutinio įrašo ribų. Jei reikia naujo paketo, šios komandos darbo aplanke surenka šaltinius, migracijas, testus ir dokumentaciją. Jos neįtraukia vietinio `.env`, duomenų bazės, kopijų ar `node_modules`.

```sh
mkdir -p .tmp
COPYFILE_DISABLE=1 tar --exclude=.DS_Store -czf .tmp/protobetlas.tar.gz \
  .dockerignore .env.example .gitignore Caddyfile Dockerfile compose.yaml \
  README.md package.json package-lock.json tsconfig.json src scripts migrations content tests docs &&
  (cd .tmp && shasum -a 256 protobetlas.tar.gz > protobetlas.tar.gz.sha256)
```

4. Abu failus iš `.tmp/` perduok saugiu kanalu. „Linux“ serveryje jų aplanke vykdyk `sha256sum --check protobetlas.tar.gz.sha256`. Jei suma nesutampa, pakartok perdavimą. Sėkmingai patikrinęs išskleisk paketą atskirame tuščiame leidimo aplanke su `tar -xzf /kelias/iki/protobetlas.tar.gz`. Išsaugok ankstesnį leidimą grįžimui.

Projekto šaknyje turi matytis [Dockerfile](../Dockerfile), [Caddyfile](../Caddyfile), [migracija](../migrations/001.sql), [vakaro klausimynas](../content/kaledos-2026/) ir [„Demo“ klausimynas](../content/demo/). Naudok naujausius `Dockerfile` ir [.dockerignore](../.dockerignore). Į surinkimo etapą turi patekti [tsconfig.json](../tsconfig.json), kuris nustato „React“ komponentų kompiliavimą.

## 2. Aplinkos kintamieji

**Tik naujai instaliacijai.** Jei yra `.env` ar ankstesnės partijos, išsaugok esamas paslaptis. Atkuriant archyvą būtinas jo pradinis `BACKUP_KEY`. Naujas raktas senų archyvų neatvers. [Pavyzdys](../.env.example) rodo laukus. Turint „OpenSSL“, serveryje galima saugiai sukurti naują failą šia komanda.

```sh
(
  set -euC
  umask 077
  test ! -e .env
  admin_secret=$(openssl rand -hex 24)
  backup_key=$(openssl rand -hex 24)
  printf 'PUBLIC_URL=https://protobetlas.vild.lt\nADMIN_SECRET=%s\nBACKUP_KEY=%s\n' \
    "$admin_secret" "$backup_key" > .env
)
```

- `ADMIN_SECRET` yra administratoriaus slaptažodis ir sesijų pasirašymo raktas. Pakeitus jį, reikės iš naujo prisijungti ir susieti TV.
- `BACKUP_KEY` naudojamas archyvų vientisumui patikrinti. Išsaugok abu raktus savininko paslapčių saugykloje, atskirai nuo serverio ir jo archyvų. Žurnale, pokalbyje ir ekrano nuotraukose jų nerodyk. Patikrink `.env` teises (`chmod 600 .env`).
- `PUBLIC_URL=https://protobetlas.vild.lt` lemia QR adresą, užklausų kilmės patikrą ir HTTPS slapukus. Įsitikink, kad kiti aplinkos kintamieji jo ar raktų nepakeičia. Konteinerio `PORT` jau nustatytas į `3100`.

## 3. Patikra prieš startą

```sh
docker compose config --quiet
docker compose config --services
docker compose config --volumes
docker compose build app
docker compose run --rm --no-deps -T app node scripts/content.ts check
docker compose run --rm --no-deps -T app node scripts/content.ts check content/seimos-kaledos-2026
docker compose run --rm --no-deps -T app node scripts/content.ts check content/demo
```

Paslaugos yra `app` ir `caddy`. Tomai yra `data`, `media`, `backups`, `caddy-data` ir `caddy-config`. Nenaudok `docker compose config` be parametrų viešuose žurnaluose, nes jame gali matytis paslaptys. [Vienkartinis patikros procesas](https://docs.docker.com/reference/cli/docker/compose/run/) klausimyną tikrina laikinoje bazėje. Pradiniame rinkinyje turi būti 5 × 10 pagrindinių klausimų, 5 atsarginiai ir 23 medijos failai. „Demo“ turi 2 × 3 klausimus ir 2 paveikslus. Jo atskirai importuoti nereikia.

„Šeimos Kalėdos 2026“ turi 3 × 10 klausimų, 3 atsarginius ir 7 paveikslus. Valdyme patikrink, ar **Partijos ir repeticija → Rinkinys** leidžia rinktis abu vakarus. Jei tuščioje bazėje reikia atkurti ankstesnę partiją, tai daryk [prieš pirmą startą](#atkūrimas).

## 4A. Atskiras serveris su projekto „Caddy“

Kai prievadai laisvi, naudok pridėtą [Caddyfile](../Caddyfile). TCP 80 ir 443 turi būti pasiekiami iš interneto. UDP 443 naudojamas HTTP/3. [Automatiniam HTTPS](https://caddyserver.com/docs/automatic-https) reikalingas veikiantis domenas, o sertifikatų duomenys saugomi `caddy-data`.

```sh
docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose up -d --wait --wait-timeout 180
docker compose ps
```

„Caddy“ persiunčia užklausas į `app:3100` ir perduoda `X-Real-IP`. [SSE srautas](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#streaming) perduodamas iš karto. `app` turi sveikatos patikrą. Abi paslaugos nustatytos automatiškai atsigauti. [Paleidimo komanda](https://docs.docker.com/reference/cli/docker/compose/up/) palaukia, kol paslaugos pasileis. Sertifikatą ir tikrą ryšį papildomai patikrink 5 žingsnyje.

## 4B. HTTPS jau aptarnauja kitas serveris

Šiuo atveju paleisk **tik `app`**. Jei tarpinis serveris veikia tiesiogiai tame pačiame kompiuteryje, greta `compose.yaml` sukurk `compose.proxy.yaml`. Pasirink laisvą vietinį prievadą.

```yaml
services:
  app:
    ports:
      - "127.0.0.1:3100:3100"
```

```sh
export COMPOSE_FILE=compose.yaml:compose.proxy.yaml
docker compose config --quiet
docker compose up -d --wait --wait-timeout 180 app
docker compose ps
curl --fail --silent --show-error http://127.0.0.1:3100/health
```

[Abu konfigūracijos failus](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/) naudok ir vėliau. Naujame terminale pakartok `export COMPOSE_FILE=compose.yaml:compose.proxy.yaml`. Paleidimo komandose visada nurodyk `app`. Į jau veikiantį „Caddy“ įtrauk tik šio domeno bloką, patikrink konfigūraciją ir perkrauk ją įprastu to serverio būdu.

```caddyfile
protobetlas.vild.lt {
    reverse_proxy 127.0.0.1:3100 {
        header_up X-Real-IP {remote_host}
    }
}
```

Jei HTTPS tarpinis serveris pats veikia konteineryje, prijunk `app` prie jo vidinio tinklo ir naudok per tą tinklą pasiekiamą unikalų paslaugos vardą bei prievadą `3100`. Tokiu atveju nereikia skelbti kompiuterio prievado. Jei platforma pati surenka [Dockerfile](../Dockerfile), priskirk tris išliekančius, naudotojui `node` rašomus tomus į `/app/data`, `/app/media` ir `/app/backups`. Įrašyk 2 skyriaus kintamuosius, parink vieną kopiją, automatinį paleidimą po gedimo ir `GET /health`.

Kitokiame tarpiniame serveryje perduok visus kelius į HTTP paslaugą, išlaikyk tikrą `Host` ir `Origin`, nustatyk patikimą `X-Real-IP`, išjunk `/api/` talpyklą ir `/api/events` atsakymų kaupimą. Leisk ilgai trunkančias jungtis ir iki 128 MiB dydžio kūną archyvo įkėlimui. Naršyklės gauna `text/event-stream`. Atskiro „WebSocket“ prievado nereikia.

## 5. Viešo adreso priėmimas

```sh
base=https://protobetlas.vild.lt
curl --fail --silent --show-error "$base/health"
for path in / /tv /admin; do
  curl --fail --silent --show-error --output /dev/null \
    --write-out '%{http_code} %{url_effective}\n' "$base$path" || exit 1
done
docker compose exec -T app node scripts/content.ts verify
```

Sveikata turi grąžinti `{"ok":true}`, kiti trys adresai – HTTP 200 su galiojančiu TLS sertifikatu. `verify` palygina atkurtą būseną nuo pirmo įvykio ir nuo naujausios momentinės kopijos. Jei serveris jau naudojamas vakarėliui, patikrink esamą būseną. Repeticijai pasirink laiką, kai nėra žaidžiama.

1. Atverk [valdymą](https://protobetlas.vild.lt/admin) ir [TV](https://protobetlas.vild.lt/tv). Prisijunk su `ADMIN_SECRET`. Paspausk **Susieti TV**, per 5 min. TV lange įrašyk kodą ir rinkis **Įjungti garsą ir pradėti**. Patikrink keturias natas, visą ekraną ir žalius TV bei garso indikatorius.
2. Valdyme spausk **Demo**. Laukiamasis turi būti tuščias. Dviem telefonais nuskaityk naują TV rodomą QR kodą, bent vienu per mobilųjį ryšį. Turi atsidaryti [žaidėjo puslapis](https://protobetlas.vild.lt/) su tuo pačiu šešiaženkliu `?k=` kodu. Pirmam prisijungus pradžia dar užrakinta, antram prisijungus abu turi po komandą. Vienas iš jų gali būti administratorius.
3. Paspausk **Pradėti**. Išbandyk piešimą, pakeisk balsą, atnaujink telefoną. Įsitikink, kad liko tas pats žaidėjas. Po 2 turų po 3 klausimus turi pasirodyti podiumas. **Žurnalas → Patikrinti atkūrimą** turi patvirtinti, kad būsena sutampa. Palygink `verify` taškus su podiumu. Didesnę apkrovą galima atskirai patikrinti per **Partijos ir repeticija → Paleisti repeticiją** su 14 imituojamų dalyvių ir vienu telefonu.
4. Prieš vakarą pasirink **Nauja partija** ir patikrink atnaujintą QR bei tuščią laukiamąjį. Jei vykdei esamos partijos atkūrimą, iš sąrašo atverk reikiamą kopiją. Trumpa [vedėjo atmintinė](../README.md) paaiškina, kaip tęsti.
5. Savininkui perduok patikrintus adresus, leidimo identifikatorių, aktyvios partijos fazę, kur saugoma kopija ir kaip pasiekti paslaptis. Aiškiai įvardyk patikras, kurių nepavyko atlikti.

Jei diegimo platforma nenaudoja „Compose“, toliau nurodytas `node scripts/content.ts …` komandas vykdyk `/app` kataloge veikiančiame konteineryje.

## Atnaujinimas

1. Patikrink veikiančio leidimo šaltinius, `docker compose ps`, `docker compose images app`, esamą projekto vardą ir tomus. Išsaugok ankstesnio leidimo failus, tikslią versiją ir serverio `.env`. Kai nutraukimas suderintas, aktyvią partiją valdyme pristabdyk ir [pasidaryk kopiją](#kopijos). Jei keičiama duomenų schema, reikia ir visų tomų nuoseklios kopijos sustabdžius `app`.
2. Naujame leidimo aplanke panaudok **tą patį serverio `.env`, projekto vardą, tomus ir tarpinio serverio sąranką**. Pakartok 3 žingsnį. `docker compose up -d --wait --wait-timeout 180 app` atnaujina programą. Jei naudoji 4A ir pasikeitė `Caddyfile`, patikrink jį, tada atnaujink ir `caddy`. Pakartok 5 žingsnio technines patikras. Jei žaidimas buvo pristabdytas, grįžk į tą pačią partiją.
3. **Grįžimas prie ankstesnio leidimo.** Jei naujas leidimas neveikia, sustabdyk jo `app` ir išsaugok dabartinius duomenis. Ankstesnio leidimo aplanke su tais pačiais tomais ir suderinama schema vykdyk `docker compose up -d --build --wait --wait-timeout 180 app`. Jei keitei tarpinį serverį, grąžink ir ankstesnį domeno bloką. Pakartok technines patikras. Jei senoji programa negali skaityti naujos schemos, atkurk ankstesnę kopiją į atskirus tuščius tomus ir pirmiausia patikrink ją. Išlaikyk naujesnius tomus.

**Vien klausimų atnaujinimas.** Paleidžiant automatiškai pritaikoma SQL migracija ir įdiegiami dar nepaskelbti draugų bei šeimos rinkiniai. Esamos jų versijos ir aktyvios partijos rinkinys išlieka. Jei turi naują paketą, naudok naršyklės redaktorių arba šias komandas. Šeimos rinkiniui vietoje `content/kaledos-2026` nurodyk `content/seimos-kaledos-2026`.

```sh
paketas="/tmp/klausimai-$(date -u +%Y%m%d%H%M%S)"
docker compose cp content/kaledos-2026 "app:$paketas"
docker compose exec -T app node scripts/content.ts check "$paketas"
docker compose exec -T app node scripts/content.ts versions
docker compose exec -T app node scripts/content.ts import "$paketas"
```

Skelbk tik po sėkmingos patikros. Užsirašyk žvaigždute pažymėtą ankstesnę versiją. Grąžinimo komanda yra `docker compose exec -T app node scripts/content.ts rollback VERSIJOS_SHA256`. Naujas turinys įsigalioja naujoms partijoms. Prasidėjusio žaidimo klausimai ir medija lieka užfiksuoti. [Turinio redagavimas](../content/README.md).

## Kopijos

`data` saugo SQLite bazę su WAL, `media` – nekintamus failus pagal kontrolines sumas, `backups` – pasirašytus archyvus. Pasikeitusi aktyvi partija išsaugoma kas dvi minutes ir tvarkingai stabdant procesą. Laikoma iki 12 kopijų kiekvienai partijai. Atskirame įrenginyje išsaugok bent vieną kopiją ir pasirūpink, kad turėtum jos `BACKUP_KEY`. **Nenaudok `docker compose down -v`.**

Patogiausia kitame kompiuteryje per **Žurnalas → Atkūrimo archyvas** parsisiųsti konkrečią partiją. Serveryje `backup` komanda patikrina ir nukopijuoja aktyvią partiją. Rezultato `seq` nurodo paskutinį į archyvą patekusį įvykį. Kopijavimo metu galima toliau balsuoti.

```sh
docker compose exec -T app node scripts/content.ts backup
kopijos="$HOME/protobetlas-kopijos/$(date -u +%Y%m%d%H%M%S)"
mkdir -p -m 700 "$kopijos"
docker compose cp app:/app/backups/. "$kopijos/"
printf 'Kopijų katalogas – %s\n' "$kopijos"
```

Iš kito kompiuterio, įrašęs savo SSH naudotoją, serverį ir parodytą kelią, vykdyk `scp -r naudotojas@serveris:/absoliutus/kopiju/kelias ./`. Vienas `.pbt` atkuria vieną partiją. Visų partijų istorijai išsaugok ir visų reikalingų partijų kopijas arba visus tomus.

Archyve yra JSONL įvykiai, turinio versijos, medija, slapyvardžiai, balsai, piešiniai, galutiniai herbai ir laiko žyma. HMAC-SHA256 tikrina vientisumą. Archyvas nešifruotas. Ribok prieigą prie failų ir jų atsarginių kopijų.

## Atkūrimas

**Sustojo procesas, diskas sveikas.** Paleisk 4A arba 4B komandą su tais pačiais tomais ir paslaptimis. Viena SQLite transakcija įrašo įvykį ir būseną prieš patvirtinimą naršyklei. Naudojami WAL ir `synchronous=FULL`. Laiko atskaitos taškas atnaujinamas kas sekundę. Aktyvi partija grįžta pauzėje, laukiamasis ir finalas lieka vietoje. Atverk tuos pačius adresus, patikrink etapą, likusį laiką ir priimtus balsus. Grąžink TV ir garsą, spausk **Tęsti**.

**Reikia atskiros kopijos.** Esant veikiančiai bazei naudok **Valdymas → Partijos ir repeticija → Atkurti iš archyvo (.pbt)**. Sąraše atsiras nauja partija, originalas išliks. Naujoje kopijoje pasikeičia partijos kodas. Dalyviai atsiima vietas savo slapyvardžiais, administratorius patvirtina keturženklį numerį. Detaliau [atmintinėje](../README.md).

**Prarastas diskas.** Atgausi duomenis iki paskutinės kitur išsaugotos kopijos. Vien vietinių kopijų praradus diską nepakanka. Paruošk naują aplinką su **pradiniu `BACKUP_KEY`**, tuščiais tomais ir atlik 3 žingsnį. Prieš pirmą programos startą pasirink konkretų failą ir įkelk jį per standartinę įvestį.

```sh
archyvas=/kelias/iki/partija.pbt
docker compose run --rm --no-deps -T app sh -ec '
  umask 077
  cat > /tmp/partija.pbt
  node scripts/content.ts restore /tmp/partija.pbt
  node scripts/content.ts verify
' < "$archyvas"
```

Tuščioje bazėje atkurta kopija tampa aktyvi. Tęsk 4 ir 5 žingsnius išsaugodamas atkurtą partiją. Vietiniame projekte atitinkamos komandos yra `npm ci`, `npm run content -- restore /kelias/iki/partija.pbt`, `npm run content -- verify` ir `npm run dev`.

## Jei patikra nepavyksta

| Požymis | Ką patikrinti |
|---|---|
| Neranda domeno arba netinka sertifikatas | Patikrink A ir AAAA įrašus, TCP 80/443, domeno bloką ir 4A atveju `docker compose logs --tail=80 caddy`. |
| HTTP 200, bet langas tuščias | Atverk naršyklės konsolę ir tinklo skiltį. Patikrink `/main.js`, `/main.css` ir `/api/state`. Jei klaida yra `React is not defined`, patikrink `tsconfig.json` surinkimo etape, perrink `app` iš dabartinių failų ir atnaujink naršyklę. |
| HTTP 502 arba 503 | Patikrink `docker compose ps`, `docker compose logs --tail=80 app`, laisvą vietą ir tomų rašymo teises. Nepavykus įrašyti periodinės kopijos, `/health` grąžina 503 iki kito sėkmingo įrašymo. |
| QR rodo netinkamą adresą arba neveikia prisijungimas | Patikrink `PUBLIC_URL`, HTTPS, `Origin` ir `Host`. Pakeitęs aplinką iš naujo vykdyk atitinkamą `up` komandą. |
| Ekranai atsilieka arba TV dažnai sustoja | Naršyklės tinkle patikrink, ar `/api/events` jungtis lieka atverta, o `pulse` pranešimai gaunami kas 5 s. Patikrink tarpinio serverio buferius, TV garsą ir įrenginio miego režimą. |
| Trūksta medijos | Tikrink `media` tomą. Programa iš vietinio rinkinio atkuria tik baitas į baitą sutampančią kopiją. Jei jos nėra, padės archyvas arba **Taisymai → Pakeisti atsarginiu**. |
| Nepavyksta importuoti archyvo | Patikrink pradinį `BACKUP_KEY`, failo vientisumą ir tarpinio serverio įkėlimo ribą. Originalą išsaugok. |
