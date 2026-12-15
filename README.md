# ModuBox Studio

[![Live App](https://img.shields.io/badge/Launch-ModuBox%20Studio-ea580c?style=for-the-badge)](https://niluan.github.io/Modubox/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](LICENSE)

> **👉 Åbn webappen direkte i browseren (intet skal installeres):** **[https://niluan.github.io/Modubox/](https://niluan.github.io/Modubox/)**
> *(Supports **English & Danish** — auto-detected from your browser language with a `DA / EN` switcher in the top bar.)*

**ModuBox Studio** er et 100 % gratis, open-source og modulært 3D-printbart opbevaringssystem med fuld **Gridfinity**-kompatibilitet, **0 supports** på samtlige modeller, **100 % limfri samling** (klik-samlinger, T-svalehaler & standard M3-skruer) samt eksport til færdige **multi-plate `.3MF`-projekter** (sorteret efter farve eller type), **`.STL`** og parametriske **FreeCAD `.FCMacro`**-filer.

Alle eksporterede filer er **færdigroteret i den optimale print-orientering** til Textured PEI-plade (f.eks. **Bambu Lab P2S**, P1S, X1C, A1, A1 Mini, Prusa MK4 m.fl.) i **OrcaSlicer** eller **Bambu Studio**.

### English Quick Overview
- **Live Browser Configurator:** [https://niluan.github.io/Modubox/](https://niluan.github.io/Modubox/) — runs 100% locally in your browser (nothing uploaded to servers).
- **Zero Supports & Zero Glue:** All 3D parts print flat with ≤ 45° overhangs and assemble via snap-fits, dovetails, and standard M3×8 / M3×16 screws.
- **Bambu Studio / OrcaSlicer Ready (`.3MF`):** Export named build plates sorted either **By Color** (monochrome plates, zero AMS purge waste) or **By Type** (shells → drawers → Gridfinity → hardware).
- **1 kg Filament Drybox (`L` = 2× 1 kg · `XL` = 3× 1 kg):** Airtight drybox with AMS-style 608ZZ bottom rollers (or Ø16 mm aluminum tube), perforated silica-gel lid, printable TPU 95A gasket, PC4-M10 fittings & hygrometer.
- **Gridfinity Studio, 3D Nameplates & 15-Min Tolerance Test Kit** built right into the web app.

---

## 1. Interaktive Demo-videoer (11 klip)

Webappen indeholder **11 dedikerede HD-videoklip** under fanen **Videoer / Videos** på [https://niluan.github.io/Modubox/#videoer](https://niluan.github.io/Modubox/#videoer), som gennemgår samtlige bevægelige dele: stabel-lås, 2-delt Guide Rail, T-svalehale-facade, M3×8 tryk-ind-og-drej skuffelås, navneskilt-sliske, vippe-skuffe, sortimentskasse, kabelspole, bærehåndtag, væg-/SKÅDIS-beslag samt 1 kg Filament Drybox.

---

## 2. Indkøbsliste (Hardware — 0 dråber lim!)

Systemet bruger **ingen lim overhovedet**. Webappens fane **Printplan & STL** udregner automatisk det nøjagtige skrueantal for netop dit tårn:

| Hardware | Antal | Hvor bruges det? |
|---|---|---|
| **M3 × 8 mm maskinskrue** (pan-head / cylinderhoved) | **1 stk. pr. skuffe** | Skrues bagfra gennem `SkuffeLaasePal.stl` (Ø3,4 mm hul) ind i `SkuffeDrejeLaas.stl` (Ø2,84 mm selvskærende pilot-hul). Låser både drejelås og klik-på facade. |
| **M3 × 16 mm maskinskrue** (pan-head / cylinderhoved) | **2 stk.** *(kun hvis top-låget har bærehåndtag)* | Skrues op nedefra gennem top-lågets Ø3,4 mm huller ind i bærehåndtagets to ben (`2,9×2,9×12 mm` selvskærende huller). |
| **1,75 mm filament-stump** *(ca. 20 mm)* | **2 stk.** *(kun ved Sortimentskasse)* | Bruges som gratis hængselspind i baghængslet på det klare støvlåg. |
| **Ø6 × 2 mm neodym-magneter** *(valgfrit)* | **4 stk. pr. 1×1 felt** | Kun hvis du slår magnethuller til på dine Gridfinity-bokse. |

---

## 3. Materialevalg (PLA vs. PETG)

For det bedste, mest holdbare og glidende resultat på en Bambu Lab P2S anbefales denne opdeling:

- **PLA / PLA+ / Matte PLA** → Til alle stive dele:
  - Skuffehuse (`SkuffeHus`), dybe værktøjskasser (`Vaerktoejskasse`), bundmoduler, top-låg, skuffekasser (`SkuffeBakke`), klik-på facader (`SkuffeFacade`), navneskilte og alle Gridfinity-bokse.
  - Giver skarp finish, mindst warping og præcise mål.
- **PETG** *(vigtigt til fjedrende & glidende dele!)* → Til:
  - `ModuBox_SkuffeLaasePal.stl` *(har integrerede returfjeder-arme — PLA mister spændstigheden over tid, PETG holder!)*.
  - `ModuBox_BundKlikLaas.stl` *(fjedrende klik-arm + side-modhager)*.
  - `ModuBox_*_TeleskopSkinne.stl`, `ModuBox_*_YdreSkinneKanal.stl` og `ModuBox_SkinneKlikStop.stl` *(lavere friktion og mere slidstærkt udtræk)*.
  - `ModuBox_*_Baerehaandtag.stl` *(PETG eller PLA+ med 4 vægge til tunge værktøjskasser)*.

---

## 4. Print- & Slicer-indstillinger (OrcaSlicer / Bambu Studio)

### Grundindstillinger (0,4 mm dyse · Textured PEI Plate)
- **Support:** **SLÅET FRA (0 supports!)** — samtlige dele er designet med ≤ 45° skråkanter og 45° dråbeformede spor, så intet kræver støttemateriale.
- **Brim:** Normalt **FRA** (slå kun `5 mm` Outer Brim til ved store L/XL skuffehuse i koldt rum for at undgå løftede hjørner).
- **Elephant Foot Compensation:** `0,15 mm` (sikrer at skinner, svalehaler og klik-låse passer lige fra printpladen).
- **Seam position:** `Aligned` eller `Back` (undgå sømme inde i skinne-sporene).
- **Wall Generator:** `Arachne` (giver ekstra skarpe bogstaver på 3D-navneskilte).

### Komplet Print-orienteringstabel (alle 21 STL-typer)

> **Tip:** Når du downloader STL-filerne fra ModuBox Studio, er **alle filer allerede roteret præcis som i tabellen herunder** — du skal blot trække dem direkte ind i OrcaSlicer / Bambu Studio uden at vende dem.

| Del (STL-fil) | Print-orientering på PEI-pladen | Materiale | Laghøjde | Vægge | Infill | Supports |
|---|---|---|---|---|---|---|
| **Skuffehus** (`SkuffeHus`, `Dobbelt`, `Split`, `Micro`) | **Liggende på bagsiden** (åbning lige opad) | PLA / PLA+ | `0,20 mm` | 3 | 15 % Gyroid | **0** |
| **Vippe-skuffehus** (`VippeSkuffeHus`) | **Liggende på bagsiden** (åbning lige opad) | PLA / PLA+ | `0,20 mm` | 3 | 15 % Gyroid | **0** |
| **Skuffekasse** (`SkuffeBakke`) | **Opretstående på bunden** (T-svalehaler peger fremad) | PLA / PLA+ | `0,20 mm` | 3 | 15 % Gyroid | **0** |
| **Klik-på Facade** (`SkuffeFacade`) | **Fladt på bagsiden** (100 % plan bagside på PEI, sliske opad) | PLA / PLA+ | `0,16 mm` | 3 | 15 % | **0** |
| **Top-låg: Fladt & Håndtag-låg** (`FladtLaag`, `HaandtagLaag`) | **På hovedet** (topfladen ned mod PEI, 0 broer!) | PLA / PLA+ | `0,20 mm` | 3 | 20 % Gyroid | **0** |
| **Top-låg: Gridfinity, Skål, Arbejdsbord, Bit-låg** | **Opretstående på bunden** (45° dråbeformede spor i bunden) | PLA / PLA+ | `0,20 mm` | 3 | 20 % Gyroid | **0** |
| **Bærehåndtag** (`Baerehaandtag`) | **Liggende fladt på siden** (maks. lagstyrke gennem bøjlen!) | PETG / PLA+ | `0,20 mm` | 4 | 30 % Gyroid | **0** |
| **Bundmodul** (`StandardFoedder`, `GridfinityBund`, `Rullevogn`) | **Opretstående på bunden** | PLA / PETG | `0,20 mm` | 3–4 | 20–30 % | **0** |
| **Væg- & SKÅDIS Klik-dock** (`VaegKlikDock`, `SkadisKlikDock`) | **Liggende på bagsiden** (45° sidekiler opad) | **PETG** / PLA+ | `0,20 mm` | 4 | 25 % Gyroid | **0** |
| **45° Vægskinne** (`VaegSkinne`) | **Fladt på bagsiden** | **PETG** / PLA+ | `0,20 mm` | 4 | 30 % | **0** |
| **IKEA SKÅDIS Klik-kroge** (`SkadisKlikKrog`, 3–5 stk.) | **Fladt på siden** (`4,6 mm` i Z — maks. bærestyrke!) | **PETG** | `0,16 mm` | 4 | 100 % | **0** |
| **Filament Drybox-hus (L: 2× 1 kg · XL: 3× 1 kg)** (`FilamentDrybox`) | **Opretstående på bunden** (`224 mm` høj — `32 mm` frihøjde på P2S!) | PLA+ / PETG | `0,20 mm` | 4 *(fugttæt)* | 15 % Gyroid | **0** |
| **Drybox Silica Klik-ristlåg** (`DryboxSilicaRistLaag`) | **100 % fladt på bunden** (`1,6 mm` spalter — 0 kugler falder ud!) | PLA / PETG | `0,20 mm` | 3 | 100 % | **0** |
| **Filament TPU-pakning** (`FilamentPakning_TPU`) | **100 % fladt på bunden** (~12 min — el. brug Ø3 mm silikonesnor) | **TPU 95A** | `0,16 mm` | 3 | 100 % | **0** |
| **Filament Tæt Låg + 4× Klemlåse** (`FilamentTaetLaag`, `DryboxKlemLaas`) | **Låg fladt på undersiden · Klemlåse fladt på siden** | PLA+ / **PETG** | `0,20 / 0,16 mm` | 4 | 20 / 100 % | **0** |
| **608ZZ Klik-pinde / Ø16 Alu-propper / Ø28 Aksel** (`608ZZ_Pin`, `Alu16Prop`, `FilamentAksel`) | **Stående på hoved/flange** (100 % runde aksler uden supports!) | PETG / PLA+ | `0,16 / 0,20 mm` | 4 | 100 / 25 % | **0** |
| **Drejelås Del 1** (`SkuffeDrejeLaas`) | **På hovedet med grebet nedad** (45° overgang op til aksel) | PLA+ / PETG | `0,16 mm` | 4 | 100 % | **0** |
| **Drejelås Del 2** (`SkuffeLaasePal`) | **100 % fladt på bagsiden** | **PETG** | `0,16 mm` | 4 | 100 % | **0** |
| **Bund Klik-lås** (`BundKlikLaas`) | **Fladt liggende** (`22×21×3,4 mm`) | **PETG** | `0,16 mm` | 4 | 100 % | **0** |
| **Guide Rail · Ydre kanal** (`YdreSkinneKanal`) | **Fladt på den brede side** | **PETG** / PLA | `0,16 mm` | 4 | 100 % | **0** |
| **Guide Rail · Indre teleskop** (`TeleskopSkinne`) | **Fladt på den brede side** (laglinjer i glideretningen!) | **PETG** | `0,16 mm` | 4 | 100 % | **0** |
| **Guide Rail · Slids-stopper** (`SkinneKlikStop`) | **Fladt liggende** (`13×4×2,2 mm`) | **PETG** | `0,16 mm` | 4 | 100 % | **0** |
| **Udskifteligt Navneskilt** (`EtiketPlade` / 3D-tekst) | **Fladt med bagsiden nedad** *(farveskift ved top-lag for 2-farvet tekst!)* | PLA | `0,16 mm` | 3 | 100 % | **0** |
| **Dyb værktøjskasse, Sortimentskasse, Caddy, Spole-hus, Åben bakke** | **Opretstående på bunden** | PLA / PLA+ | `0,20 mm` | 3 | 15–20 % | **0** |
| **Hængslet støvlåg** (`SortimentKlartLaag`) | **Fladt på bunden** (flugtende `W×D`, 45° svalehaler opad) | PLA / PLA+ (samme farve som kassen) | `0,20 mm` | 3 | 15 % | **0** |
| **Sortiments-haspe** (`SortimentHaspe`, 2 stk.) | **Fladt på siden** (maks. bøjlestyrke, slutter `0,6 mm` under topkant) | **PETG** | `0,16 mm` | 4 | 100 % | **0** |
| **Spole-aksel** (`SpoleAksel`) | **Stående på flad bund-flange** (45° konisk top-flange) | PLA+ / PETG | `0,20 mm` | 4 | 25 % | **0** |
| **Gridfinity-bokse & holdere** | **Opretstående på 45° fødderne** | PLA | `0,20 mm` | 2–3 | 15 % | **0** |

> **2-farvet navneskilt uden AMS:** I OrcaSlicer kan du højreklikke i lag-bjælken lige over pladens top (`z = 1,8 mm`) og indsætte **Pause / Change Filament**, så selve 3D-teksten printes i en kontrastfarve!

---

## 5. Trin-for-trin Samlevejledning (100 % limfri)

### A. Samling af Skuffe, Facade, Tryk-ind-og-drej Lås & Navneskilt
*(Se også video #3: `modubox_facade_laas_samling_demo.mp4`)*

1. **Monter Klik-på Facaden (0 lim):**
   - Sæt `SkuffeFacade.stl` ind mod fronten af `SkuffeBakke.stl`, så de 2 lodrette **T-svalehale-tunger** går ind i nøglehul-åbningerne på bagsiden af facaden.
   - Skyd facaden **`6 mm` lige ned**, til overkanten flugter med skuffekassen. Den er nu mekanisk låst mod at kunne trækkes fremad.
2. **Monter 2-delt Tryk-ind-og-drej Lås (`1× M3×8 mm`):**
   - Stik **Del 1** (`SkuffeDrejeLaas.stl`) ind **forfra** gennem det runde Ø8,4 mm centerhul i facaden (med grebet stående lodret).
   - Sæt **Del 2** (`SkuffeLaasePal.stl`, printet i PETG) på den firkantede `5,4×5,4 mm` aksel **bagfra**, så låsepalen peger **lige opad** og de to fjedrende PETG-arme hviler mod bagsiden af facaden.
   - Skru **1× M3×8 mm skrue** ind bagfra gennem spændeskiven ind i akslens Ø2,84 mm hul — stram let til, så låsen sidder fast uden at klemme rotationen.
   - **Bonus:** Akslen gennem midterhullet låser samtidigt facaden, så den aldrig kan glide op af T-svalehalerne igen!
3. **Funktionstest af skuffelåsen:**
   - I hvile skubber PETG-fjedrene grebet fremad, og de små sikkerhedstappe forhindrer utilsigtede drej.
   - **Åbn:** Tryk grebet `2,8 mm` ind → drej `90°` → træk skuffen ud.
4. **Indsæt Navneskilt:**
   - Sæt dit `42×12 mm` navneskilt (eller et stykke 12 mm Dymo/Brother-tape på en blank plade) **ned ovenfra** i den 3-sidede U-sliske, til det giver et lille klik forbi de øverste `0,25 mm` knopper.

### B. Samling af 2-delt Guide Rail (Skinner)
*(Se også video #2: `modubox_skinnesystem_demo.mp4`)*

1. **Ydre skinne-kanal:** Klik de to hvide `YdreSkinneKanal.stl` ind i indersiderne på skuffehuset (med slidsen ind mod skuffen).
2. **Indre teleskop-stang:** Skyd de to mørke `TeleskopSkinne.stl` ind i sporene langs skuffekassens ydersider.
3. **Sæt skuffen i huset:** Før skuffen med teleskop-stængerne lige ind i skuffehusets ydre kanaler, og klik den orange **Slids-stopper** (`SkinneKlikStop.stl`) i fra siden, så skuffen stopper blødt ved fuldt udtræk uden at falde ud.
4. *(Valgfrit tip)* En anelse tør PTFE-spray eller bare 10–15 hurtige ind/ud-bevægelser polerer PETG-skinnerne silkeglatte.

### C. Samling af Bund Klik-lås & Stabling af Moduler
*(Se også video #1: `modubox_laasesystem_demo.mp4`)*

1. **Klik `BundKlikLaas.stl` i (0 lim):**
   - Vend hver kasse og hvert top-låg om. Tryk `BundKlikLaas.stl` (printet i PETG) ned i den forsænkede front-lomme med udløser-knappen mod forkanten — de dobbelte side-modhager klikker låsen fast helt uden lim og med **0 mm fremspring**.
   - *(S og M bruger 1 bundlås pr. modul; L og XL bruger 2 bundlåse pr. modul, så du også kan sætte 2 små kasser side om side ovenpå 1 stor kasse).*
2. **Stabl kasserne sammen:**
   - Sæt den øverste kasse ca. `16 mm` forskudt bagud ned over de 4 (eller 8) **45° top-svalehaler**.
   - Skyd den øverste kasse **`16 mm` fremad**, til `BundKlikLaas` klikker i top-sporet!
   - **Adskil igen:** Tryk udløser-fligen under forkanten let op/ind, og skyd den øverste kasse `16 mm` bagud og løft af.

### D. Montering af Centreret Bærehåndtag (`2× M3×16 mm`)
*(Se også video #4: `modubox_vippe_sortiment_spole_demo.mp4`)*

1. Stil `Baerehaandtag.stl` midt på top-låget (håndtaget sidder altid centreret i `X=0, Z=0`).
2. Vend top-låget om, og skru **2× M3×16 mm skruer** op nedefra gennem lågets to Ø3,4 mm huller ind i håndtagsbenenes selvskærende huller. Stram jævnt til.

### E. Øvrige bevægelige moduler
*(Se også video #4: `modubox_vippe_sortiment_spole_demo.mp4`)*

- **Vippe-skuffe (`Tilt-bin`):** Sæt blot beholderens to integrerede Ø6,4 mm hængseltappe skråt ned i husets forreste bund-lejer — helt uden værktøj eller skruer.
- **Sortimentskasse (`Organizer Case`):** Stik et `20 mm` stykke `1,75 mm` filament gennem baghængslerne på det klare støvlåg, og klik de to front-hasper på de åbne front-aksler (`0,30 mm` frigang pr. side).
- **Kabel- & Spole-dispenser (`Cable Spool`):** Træk dine ruller (loddetin, krympeflex, ledning, tape) ind på Ø17 mm spole-akslen, sænk akslen ned i sidevæggenes U-lejer, og før enderne ud gennem frontens Ø8 mm huller.

### F. Vægmontering & IKEA SKÅDIS (100 % klik-på, 0 lim!)
Begge vægsystemer bruger vores nøjagtigt samme **45° top-svalehaler + `BundKlikLaas`** ovenpå docken — så **enhver ModuBox-kasse** klikkes direkte af og på væggen med ét greb!

- **Almindelig væg (`Vægbeslag`):**
  1. Skru `ModuBox_<STR>_VaegSkinne.stl` vandret på væggen (gips, træ eller murværk) med almindelige 4 mm skruer.
  2. Hæng `VaegKlikDock.stl` ned over den 45° French-Cleat skinne (eller klik først din ModuBox fast på docken og hæng hele enheden op).
- **IKEA SKÅDIS (`IKEA SKÅDIS`):**
  1. Print 3 stk. (`S`), 4 stk. (`M`) eller 5 stk. (`L/XL`) `ModuBox_SkadisKlikKrog.stl` **fladt på siden i PETG** (0 supports, maksimal styrke!).
  2. Skyd krogene ned i T-svalehale-sporene på bagsiden af `SkadisKlikDock.stl` (præcis `40,0 mm` IKEA SKÅDIS standard-afstand, `4,6 mm` krog i `5,0 mm` slids, `5,3 mm` gab til `5,0 mm` plade).
  3. Hæng docken direkte ind i SKÅDIS-tavlen og klik dine ModuBox-kasser på!

### G. Lufttæt 1 KG Filament Drybox (`L` = 2× 1 kg · `XL` = 3× 1 kg)
1. **Silica-gel bund med klik-ristlåg:** Fyld det `12 mm` dybe bundkammer med silica-gel kugler og klik det perforerede `DryboxSilicaRistLaag.stl` (`1,6 mm` spalter) på plads, så kuglerne aldrig kan falde ud.
2. **Rulle-/akselsystem (3 valgmuligheder):**
   - **AMS Bund-ruller (Anbefalet):** Sæt **4× standard `608ZZ / 608-2RS` kuglelejer (`Ø22×Ø8×7 mm`)** pr. spole ned i bund-lommerne og skub `ModuBox_Drybox_608ZZ_Pin.stl` ind indefra — integrerede **AMS-styreskinner** holder hver 1 kg spole midt på lejerne.
   - **Jem & Fix Ø16 mm Alurør (`varenr. 9032127`):** Sav **1 kort `72 mm` rør pr. spole** (`1 rør = 13 spole-rum`), tryk 2× `ModuBox_Drybox_Alu16Prop.stl` i enderne, og læg hver spole uafhængigt i U-vuggerne mellem midter-holderne.
   - **100 % 3D-printet Ø28 mm aksel:** Sænk den printbare spole-aksel ned i side-vuggerne.
3. **Lufttæt pakning, PC4-M10 & Hygrometer:** Læg `FilamentPakning_TPU.stl` (eller Ø3 mm silikonesnor) i topkantens `3,6×2,0 mm` spor, skru **PC4-M10 lynkoblinger (`Amazon B0CZLH5QZB`)** i front/side-studsene, klik et rundt `Ø41,5 mm` mini-hygrometer i fronten og spænd det tætte kompressionslåg fast med de 4× PETG klemlåse!

---

## 6. Fejlfinding & Kalibrering

- **15-min Tolerance-testbrik:** Print gerne kalibreringssættet (`ModuBox_ToleranceTestPlade` + `ModuBox_ToleranceTestStik`, ~16 g) fra fanen **Printplan & STL** før dit første store kasseprint for at tjekke alle pasformer på din printer.
- **Skinner eller T-svalehaler går stramt på første print:**
  - Tjek at **Elephant Foot Compensation** står på `0,15 mm` i OrcaSlicer.
  - Kør evt. en hurtig **Flow Rate-kalibrering** på dit filament (overekstrudering på +3–5 % gør `0,20–0,30 mm` frigange stramme).
  - I nødstilfælde kan du sætte **XY Hole Compensation** til `+0,05 mm` eller åbne delens `.FCMacro` i **FreeCAD 1.0+** og justere tolerance-konstanten øverst i filen.

---

<details>
<summary><strong>For udviklere / For Developers (kør kildekoden lokalt)</strong></summary>

```bash
npm install
npm run dev
```

Automatisk tolerance-tjek:
```bash
node scripts/audit-tolerances.mjs
```

</details>

---

## Licens, Ansvarsfraskrivelse & Varemærker / License, Disclaimer & Trademarks

- **Licens / License:** Udgivet under **[MIT-licensen](LICENSE)** — 100 % gratis og open-source. Al kildekode og alle parametriske 3D-modeller i dette repository er skrevet fra bunden uden kopierede tredjeparts-STL- eller CAD-filer.
- **Ansvarsfraskrivelse (Print på eget ansvar) / Disclaimer (Print at Your Own Risk):**
  - Alle genererede 3D-modeller (`.STL`, `.3MF`, `.FCMacro`), slicer-profiler, mål og monteringsvejledninger leveres **"som de er" (AS IS)** uden nogen form for garanti.
  - Al 3D-printning, slicing, samling, væg-/SKÅDIS-montering og brug sker **100 % på eget ansvar**. Kontrollér altid lag-preview i din slicer (f.eks. OrcaSlicer / Bambu Studio) og testprint gerne den 15-min Tolerance-testbrik før større print.
  - Ophavsmanden og bidragyderne påtager sig intet ansvar for fejlprint, spildt filament, printerskader, tolerancer/pasform, bæreevne eller skader på personer, værktøj eller ejendom.
- **Gridfinity:** Kompatibel med den åbne Gridfinity-standard (42 mm gitter, oprindeligt skabt af Zack Freedman under MIT-licens).
- **Varemærker / Trademarks:** ModuBox Studio er et uafhængigt, ikke-kommercielt open-source projekt. Enhver reference til tredjepartsprodukter eller -mærker (såsom Bambu Lab®, IKEA SKÅDIS®, OrcaSlicer, PrusaSlicer, FreeCAD m.fl.) angiver udelukkende fysisk printplade- eller monteringskompatibilitet og indebærer ingen tilknytning, sponsorering eller godkendelse fra de respektive rettighedshavere.
