import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Printer,
  Wrench,
} from 'lucide-react';
import { type Lang, useI18n } from '../i18n';

export interface VideoClipEntry {
  id: string;
  number: number;
  category: 'Lås & Skinner' | 'Skuffe & Skilte' | 'Moduler & Montage';
  title: string;
  shortTitle: string;
  subtitle: string;
  videoUrl: string;
  downloadName: string;
  stlFiles: string[];
  material: string;
  orientation: string;
  hardware: string;
  highlights: string[];
}

export const VIDEO_CLIPS: VideoClipEntry[] = [
  {
    id: 'stabellaas',
    number: 1,
    category: 'Lås & Skinner',
    title: 'Stabel-lås (45° Top/Bund + Skjult BundKlikLaas)',
    shortTitle: 'Stabel-lås (Top/Bund)',
    subtitle:
      '45° drop-and-slide svalehaler mellem kasser, indfældet BundKlikLaas (0 udvendige fremspring) og 2 små kasser på 1 stor.',
    videoUrl: './clips/clip_01_stabellaas.mp4',
    downloadName: 'ModuBox_01_Stabellaas.mp4',
    stlFiles: ['ModuBox_BundKlikLaas.stl'],
    material: 'PETG (til BundKlikLaas) · PLA/PLA+ (til bodyer)',
    orientation: 'BundKlikLaas printes fladt (22×21×3,4 mm) · 0 supports',
    hardware: '0 skruer · 0 lim (dobbelte side-modhager klikker låsen fast)',
    highlights: [
      'Skyd kassen 16 mm fremad over 45° svalehalerne til den klikker i lås.',
      '0 udvendige beslag på siderne — sæt 2 små kasser side om side ovenpå 1 stor L/XL kasse.',
      'Alle 7 top-låg bruger nøjagtig samme klik-lås som kasserne.',
    ],
  },
  {
    id: 'skinnesystem',
    number: 2,
    category: 'Lås & Skinner',
    title: '2-delt Teleskop-skinnesystem (Guide Rail + Stopper)',
    shortTitle: '2-delt Skinnesystem',
    subtitle:
      'Hvid ydre skinne-kanal, mørk indre teleskop-stang med 0,30 mm frigang pr. side, +2,4 mm frit løft over bunden og orange slids-stopper.',
    videoUrl: './clips/clip_02_skinnesystem.mp4',
    downloadName: 'ModuBox_02_Skinnesystem.mp4',
    stlFiles: [
      'ModuBox_<STR>_YdreSkinneKanal.stl',
      'ModuBox_<STR>_TeleskopSkinne.stl',
      'ModuBox_SkinneKlikStop.stl',
    ],
    material: 'PETG anbefales (lav friktion & lang levetid)',
    orientation: 'Alle 3 dele printes FLADT på den brede side (laglinjer i glideretning!) · 0 supports',
    hardware: '0 skruer · 0 lim (klik-montering)',
    highlights: [
      'Skuffen svæver +2,4 mm frit over husets bund — intet slæber nogensinde.',
      'Orange pille-stopper kører inde i skinne-slidsen og stopper skuffen blødt ved fuldt udtræk.',
      'Laglinjerne løber på langs langs skinnerne for silkeglat bevægelse.',
    ],
  },
  {
    id: 'facade',
    number: 3,
    category: 'Skuffe & Skilte',
    title: 'Klik-på Facade (Lodrette T-svalehaler · 0 lim)',
    shortTitle: 'Klik-på Facade',
    subtitle:
      'Separat afrundet frontplade som skydes 6 mm ned over skuffekassens lodrette T-svalehaler og låses permanent af drejeknappen.',
    videoUrl: './clips/clip_03_facade_svalehaler.mp4',
    downloadName: 'ModuBox_03_Facade_TSvalehaler.mp4',
    stlFiles: ['ModuBox_<STR>_SkuffeBakke.stl', 'ModuBox_<STR>_SkuffeFacade.stl'],
    material: 'PLA / PLA+ (0,16 mm lag på facaden for skarpe kanter)',
    orientation: 'Facade printes 100 % FLADT på bagsiden (0 supports!) · Bakke stående',
    hardware: '0 lim · 0 skruer til selve facaden (låses af drejeknappens aksel)',
    highlights: [
      '0,20 mm frigang i halsen og 0,30 mm i hoved-lommen giver let, præcis samling.',
      '0,50 mm mekanisk bagskæring pr. side gør det umuligt at trække facaden af fremad.',
      '100 % plan bagside uden udstikkende klips giver 0 supports i OrcaSlicer.',
    ],
  },
  {
    id: 'drejelas',
    number: 4,
    category: 'Skuffe & Skilte',
    title: 'Tryk-ind-og-drej Skuffelås (2-delt + 1× M3×8 mm)',
    shortTitle: 'Tryk-ind Skuffelås (M3)',
    subtitle:
      'Sikkerhedslås som kræver -2,8 mm indtryk før 90° drej — samles limfrit med 1× M3×8 mm skrue bagfra i Ø2,84 mm pilot-hul.',
    videoUrl: './clips/clip_04_dreje_laas_m3.mp4',
    downloadName: 'ModuBox_04_TrykIndDrejeLaas.mp4',
    stlFiles: ['ModuBox_SkuffeDrejeLaas.stl', 'ModuBox_SkuffeLaasePal.stl'],
    material: 'Del 1: PLA+/PETG · Del 2 (Pal & returfjeder): PETG (vigtigt!)',
    orientation: 'Del 1: Greb nedad (45° kegle) · Del 2: 100 % fladt · 0 supports',
    hardware: '1× M3 × 8 mm maskinskrue pr. skuffe (0 lim!)',
    highlights: [
      'Stik Del 1 ind forfra gennem Ø8,4 mm hullet, sæt Del 2 på firkant-akslen bagfra og skru 1× M3×8 i.',
      'Låsepalen griber +1,4 mm op i det indfræste 45° dråbeformede loft-låsespor (0 supports i huset).',
      'Låser samtidigt klik-på facaden, så den aldrig kan glide op af T-svalehalerne.',
    ],
  },
  {
    id: 'navneskilt',
    number: 5,
    category: 'Skuffe & Skilte',
    title: 'Udskifteligt Navneskilt (3-sidet Top-load U-sliske)',
    shortTitle: 'Navneskilt (Top-sliske)',
    subtitle:
      'Universal 42×12 mm plade som sættes ned ovenfra i en 3-sidet 45° svalehale-sliske med klik-knopper — falder aldrig ud!',
    videoUrl: './clips/clip_05_navneskilt_sliske.mp4',
    downloadName: 'ModuBox_05_Navneskilt_Sliske.mp4',
    stlFiles: ['ModuBox_EtiketPlade.stl (eller 3D-tekst fra Navneskilte-siden)'],
    material: 'PLA (0,16 mm lag · evt. filament-skift ved z = 1,8 mm for 2-farvet tekst)',
    orientation: '100 % fladt med bagsiden nedad · ~4 min · 2 g pr. skilt · 0 supports',
    hardware: '0 skruer · 0 lim (klikker forbi 2× 0,25 mm knopper)',
    highlights: [
      'Lukket i venstre, højre og bund — kan kun skiftes bevidst opad med fingerneglen.',
      'Passer også almindelig 12 mm Dymo/Brother label-tape direkte på blank plade.',
      'Brug siden "Navneskilte" her i appen for dansk 3D-tekst (Æ Ø Å) på få sekunder.',
    ],
  },
  {
    id: 'vippeskuffe',
    number: 6,
    category: 'Moduler & Montage',
    title: 'Vippe-skuffe / Tilt-Bin (27,5° vippebue + bundhængsler)',
    shortTitle: 'Vippe-skuffe (Tilt-Bin)',
    subtitle:
      'Front-beholder med 2–4 faste rum der hviler på integrerede Ø6,4 mm bundtappe og stopper rent mod husets øvre stop-læbe.',
    videoUrl: './clips/clip_06_vippe_skuffe.mp4',
    downloadName: 'ModuBox_06_VippeSkuffe.mp4',
    stlFiles: ['ModuBox_<STR>_VippeSkuffeHus.stl', 'ModuBox_<STR>_VippeBeholder.stl'],
    material: 'PLA / PLA+',
    orientation: 'Hus: Liggende på bagsiden · Beholder: Opretstående · 0 supports',
    hardware: '0 skruer · 0 lim (tappe lægges direkte ned i åbne bund-lejer)',
    highlights: [
      '+8,07 mm luft til husets loft gennem hele 27,5° vippebuen.',
      'Kan løftes helt ud af huset med én hånd for hurtig opfyldning af skruer/rawlplugs.',
    ],
  },
  {
    id: 'sortimentskasse',
    number: 7,
    category: 'Moduler & Montage',
    title: 'Sortimentskasse (Flugtende klart låg + forsænkede hasper)',
    shortTitle: 'Sortimentskasse',
    subtitle:
      'Spildsikker kasse med flugtende W×D klart støvlåg, 1,75 mm filament-hængsel og 2 forsænkede front-hasper (0,60 mm under topkant).',
    videoUrl: './clips/clip_07_sortimentskasse.mp4',
    downloadName: 'ModuBox_07_Sortimentskasse.mp4',
    stlFiles: [
      'ModuBox_<STR>_SortimentsKasse.stl',
      'ModuBox_<STR>_SortimentKlartLaag.stl',
      'ModuBox_SortimentHaspe.stl (2 stk.)',
    ],
    material: 'Kasse: PLA · Låg: Transparent PETG · Hasper: PETG',
    orientation: 'Kasse & låg: Opretstående · Hasper: Fladt på siden · 0 supports',
    hardware: '2× 20 mm stumper 1,75 mm filament til baghængsler (0 skruer, 0 lim!)',
    highlights: [
      'Hasperne slutter 0,60 mm under topkanten — 0 kollision med top-låg eller kasser ovenpå.',
      'Vælg "Ingen top" i 3D Designer, hvis Sortimentskassen står øverst alene.',
    ],
  },
  {
    id: 'kabelspole',
    number: 8,
    category: 'Moduler & Montage',
    title: 'Kabel- & Spole-dispenser (Aftagelig Ø17 mm aksel)',
    shortTitle: 'Kabel- & Spole-boks',
    subtitle:
      'Dispenser med 2–4 rum, Ø8 mm front-udgangshuller og aftagelig Ø17 mm spole-aksel med 45° konisk flange.',
    videoUrl: './clips/clip_08_kabelspole.mp4',
    downloadName: 'ModuBox_08_KabelSpole.mp4',
    stlFiles: ['ModuBox_<STR>_SpoleDispenser.stl', 'ModuBox_<STR>_SpoleAksel.stl'],
    material: 'PLA / PLA+ (4 vægge på spole-akslen)',
    orientation: 'Hus: Opretstående · Aksel: Stående på flad bund-flange · 0 supports',
    hardware: '0 skruer · 0 lim (drop-in U-lejer til lynhurtigt rulle-skift)',
    highlights: [
      'Ideel til loddetin, krympeflex, koblingsledning, isoleringstape og snor.',
      'Løft akslen direkte op af U-lejerne uden værktøj for at skifte rulle.',
    ],
  },
  {
    id: 'baerehaandtag',
    number: 9,
    category: 'Moduler & Montage',
    title: 'Centreret Bærehåndtag (2× M3×16 mm skruer nedefra)',
    shortTitle: 'Bærehåndtag (M3×16)',
    subtitle:
      'Kompakt bærehåndtag som altid sidder i midten (X=0, Z=0) og boltes fast nedefra gennem top-låget.',
    videoUrl: './clips/clip_09_baerehaandtag.mp4',
    downloadName: 'ModuBox_09_Baerehaandtag.mp4',
    stlFiles: ['ModuBox_<STR>_Baerehaandtag.stl', 'ModuBox_<STR>_Top_KunHaandtag.stl'],
    material: 'PETG eller PLA+ (4 vægge · 30 % gyroid)',
    orientation: 'Håndtag printes LIGGENDE PÅ SIDEN (maks. bøjlestyrke!) · 0 supports',
    hardware: '2× M3 × 16 mm maskinskruer nedefra gennem lågets Ø3,4 mm huller (0 lim!)',
    highlights: [
      'Liggende print-retning gør bøjlen ekstremt brudstærk til tunge værktøjskasser.',
      'Håndtags-top-låget printes på hovedet på Textured PEI for flot overflade og 0 supports.',
    ],
  },
  {
    id: 'vaeg-skadis',
    number: 10,
    category: 'Moduler & Montage',
    title: 'Vægbeslag (45° French-Cleat) & IKEA SKÅDIS (40 mm)',
    shortTitle: 'Væg & IKEA SKÅDIS',
    subtitle:
      'Klik-på væg-dock med 45° vægskinne til almindelige vægge ELLER IKEA SKÅDIS klik-dock med eksakt 40 mm raster og løse PETG-kroge.',
    videoUrl: './clips/clip_10_vaeg_skadis.mp4',
    downloadName: 'ModuBox_10_Vaeg_IKEA_SKADIS.mp4',
    stlFiles: [
      'ModuBox_<STR>_Bund_VaegKlikDock.stl + VaegSkinne.stl',
      'ModuBox_<STR>_Bund_SkadisKlikDock.stl + SkadisKlikKrog.stl (3–5 stk.)',
    ],
    material: 'PETG (4 vægge · 100 % infill på SKÅDIS-kroge)',
    orientation: 'Docks & vægskinne: Fladt på bagsiden · SKÅDIS-kroge: Fladt på siden · 0 supports',
    hardware: 'Alm. væg: 2–3× 4 mm vægskruer · IKEA SKÅDIS: 0 skruer, 0 lim!',
    highlights: [
      'Enhver ModuBox klikkes direkte af og på væg-docken via 45° svalehaler + BundKlikLaas.',
      'SKÅDIS-krogene (4,6 mm i 5,0 mm slids · 5,3 mm gab) printes fladt på siden for 10× styrke.',
      'Eksakt 40,0 mm SKÅDIS-afstand: 3 kroge på S, 4 kroge på M, 5 kroge på L/XL.',
    ],
  },
  {
    id: 'filament-drybox',
    number: 11,
    category: 'Moduler & Montage',
    title: 'Lufttæt 1 KG Filament Drybox (AMS 608ZZ, TPU-pakning & Silica-låg)',
    shortTitle: 'Filament Drybox (1 kg)',
    subtitle:
      'Pladsoptimeret drybox til standard 1 kg spoler (L: 2× · XL: 3×) med 608ZZ AMS bund-ruller + styreskinner, klik-ristlåg over silica-kugler, TPU-pakning, PC4-M10 og 4 klemlåse.',
    videoUrl: './clips/clip_11_filament_drybox.mp4',
    downloadName: 'ModuBox_11_Filament_Drybox.mp4',
    stlFiles: [
      'ModuBox_<L|XL>_FilamentDrybox_<2|3>Spole_AMS608ZZ_PC4M10.stl',
      'ModuBox_<L|XL>_DryboxSilicaRistLaag_AMS608ZZ.stl',
      'ModuBox_<L|XL>_FilamentPakning_TPU.stl + FilamentTaetLaag.stl + 4× DryboxKlemLaas.stl',
    ],
    material: 'Hus & låg: PLA+/PETG (4 vægge) · Pakning: TPU 95A · Klemlåse & 608ZZ-pinde: PETG',
    orientation: 'Hus opretstående (224 mm → P2S OK!) · Låg, ristlåg & pakning fladt · 0 supports',
    hardware: '4× 608ZZ kuglelejer pr. spole (el. 72 mm jem & fix Ø16 alurør) + PC4-M10 + Ø41,5 mm hygrometer',
    highlights: [
      'Spolerne står på 4× 608ZZ bund-lejer mellem 48 mm høje AMS-styreskinner — løft spoler lige op!',
      'Perforeret klik-ristlåg med 1,6 mm luftspalter holder alle silica-gel kugler 100 % på plads.',
      'Printbar TPU 95A pakning (eller Ø3 mm silikonesnor) klemmes 0,65 mm tæt af 4× PETG klemlåse.',
    ],
  },
];

type ClipTextFields = Pick<
  VideoClipEntry,
  'title' | 'shortTitle' | 'subtitle' | 'stlFiles' | 'material' | 'orientation' | 'hardware' | 'highlights'
>;

const VIDEO_CLIPS_EN_MAP: Record<string, ClipTextFields> = {
  stabellaas: {
    title: 'Stack-Lock (45° Top/Bottom + Hidden BundKlikLaas)',
    shortTitle: 'Stack-Lock (Top/Bottom)',
    subtitle:
      '45° drop-and-slide dovetails between boxes, recessed BundKlikLaas (0 external protrusions), and 2 small boxes on 1 large box.',
    stlFiles: ['ModuBox_BundKlikLaas.stl'],
    material: 'PETG (for BundKlikLaas) · PLA/PLA+ (for bodies)',
    orientation: 'BundKlikLaas prints flat (22×21×3.4 mm) · 0 supports',
    hardware: '0 screws · 0 glue (dual side barbs snap the lock in place)',
    highlights: [
      'Slide the box 16 mm forward over the 45° dovetails until it clicks into lock.',
      '0 external side brackets — place 2 small boxes side by side on top of 1 large L/XL box.',
      'All 7 top lids use the exact same snap-lock as the boxes.',
    ],
  },
  skinnesystem: {
    title: '2-Part Telescopic Rail System (Guide Rail + Stopper)',
    shortTitle: '2-Part Rail System',
    subtitle:
      'White outer rail channel, dark inner telescopic bar with 0.30 mm clearance per side, +2.4 mm free lift above bottom, and orange slot stopper.',
    stlFiles: [
      'ModuBox_<STR>_YdreSkinneKanal.stl',
      'ModuBox_<STR>_TeleskopSkinne.stl',
      'ModuBox_SkinneKlikStop.stl',
    ],
    material: 'PETG recommended (low friction & long wear life)',
    orientation: 'All 3 parts print FLAT on their wide side (layer lines along glide direction!) · 0 supports',
    hardware: '0 screws · 0 glue (snap-fit assembly)',
    highlights: [
      'The drawer floats +2.4 mm clear above the housing floor — nothing ever scrapes.',
      'Orange pill stopper rides inside the rail slot and stops the drawer smoothly at full extension.',
      'Layer lines run lengthwise along the rails for silky-smooth sliding action.',
    ],
  },
  facade: {
    title: 'Snap-On Facade (Vertical T-Dovetails · 0 Glue)',
    shortTitle: 'Snap-On Facade',
    subtitle:
      'Separate rounded front panel that slides 6 mm down onto the drawer tray’s vertical T-dovetails and is permanently locked by the turn-knob.',
    stlFiles: ['ModuBox_<STR>_SkuffeBakke.stl', 'ModuBox_<STR>_SkuffeFacade.stl'],
    material: 'PLA / PLA+ (0.16 mm layer height on facade for crisp edges)',
    orientation: 'Facade prints 100% FLAT on its back (0 supports!) · Tray upright',
    hardware: '0 glue · 0 screws for the facade itself (locked by the turn-knob shaft)',
    highlights: [
      '0.20 mm neck clearance and 0.30 mm head-pocket clearance give effortless, precise fit.',
      '0.50 mm mechanical undercut per side makes it impossible to pull the facade off forward.',
      '100% flat back with no protruding clips means 0 supports in OrcaSlicer.',
    ],
  },
  drejelas: {
    title: 'Push-and-Turn Drawer Lock (2-Part + 1× M3×8 mm)',
    shortTitle: 'Push-Turn Lock (M3)',
    subtitle:
      'Safety latch requiring -2.8 mm push-in before 90° turn — assembles glue-free with 1× M3×8 mm screw from behind into a Ø2.84 mm pilot hole.',
    stlFiles: ['ModuBox_SkuffeDrejeLaas.stl', 'ModuBox_SkuffeLaasePal.stl'],
    material: 'Part 1: PLA+/PETG · Part 2 (Pawl & return spring): PETG (important!)',
    orientation: 'Part 1: Grip down (45° cone) · Part 2: 100% flat · 0 supports',
    hardware: '1× M3 × 8 mm machine screw per drawer (0 glue!)',
    highlights: [
      'Insert Part 1 from the front through the Ø8.4 mm hole, fit Part 2 on the square shaft from behind, and drive 1× M3×8 screw.',
      'The locking pawl engages +1.4 mm into the recessed 45° teardrop ceiling lock slot (0 supports in housing).',
      'Simultaneously locks the snap-on facade so it can never slide up off the T-dovetails.',
    ],
  },
  navneskilt: {
    title: 'Swappable Nameplate (3-Sided Top-Load U-Slot)',
    shortTitle: 'Nameplate (Top-Slot)',
    subtitle:
      'Universal 42×12 mm plate dropped in from above into a 3-sided 45° dovetail slot with retention nubs — never falls out!',
    stlFiles: ['ModuBox_EtiketPlade.stl (or 3D text from the Nameplates page)'],
    material: 'PLA (0.16 mm layers · optional filament swap at z = 1.8 mm for 2-color text)',
    orientation: '100% flat back-side down · ~4 min · 2 g per plate · 0 supports',
    hardware: '0 screws · 0 glue (clicks past 2× 0.25 mm retention nubs)',
    highlights: [
      'Closed on left, right, and bottom — can only be swapped intentionally upward with a fingernail.',
      'Also fits standard 12 mm Dymo/Brother label tape directly onto a blank plate.',
      'Use the "Nameplates" page in this app for embossed 3D text (including Æ Ø Å) in seconds.',
    ],
  },
  vippeskuffe: {
    title: 'Tilt-Bin Drawer (27.5° Tilt Arc + Bottom Hinges)',
    shortTitle: 'Tilt-Bin Drawer',
    subtitle:
      'Front bin with 2–4 fixed dividers resting on integrated Ø6.4 mm bottom hinge pins, stopping cleanly against the housing’s upper stop lip.',
    stlFiles: ['ModuBox_<STR>_VippeSkuffeHus.stl', 'ModuBox_<STR>_VippeBeholder.stl'],
    material: 'PLA / PLA+',
    orientation: 'Housing: Flat on back · Bin: Upright · 0 supports',
    hardware: '0 screws · 0 glue (pins drop directly into open bottom cradles)',
    highlights: [
      '+8.07 mm ceiling clearance throughout the entire 27.5° tilt arc.',
      'Lifts completely out of the housing one-handed for fast refilling of screws or wall plugs.',
    ],
  },
  sortimentskasse: {
    title: 'Organizer Case (Flush Clear Lid + Recessed Latches)',
    shortTitle: 'Organizer Case',
    subtitle:
      'Spill-proof case with flush W×D clear dust lid, 1.75 mm filament hinge, and 2 recessed front latches (0.60 mm below top rim).',
    stlFiles: [
      'ModuBox_<STR>_SortimentsKasse.stl',
      'ModuBox_<STR>_SortimentKlartLaag.stl',
      'ModuBox_SortimentHaspe.stl (2 pcs)',
    ],
    material: 'Case: PLA · Lid: Clear PETG · Latches: PETG',
    orientation: 'Case & lid: Upright · Latches: Flat on side · 0 supports',
    hardware: '2× 20 mm pieces of 1.75 mm filament for rear hinges (0 screws, 0 glue!)',
    highlights: [
      'Latches sit 0.60 mm below the top rim — 0 collision with top lids or stacked boxes above.',
      'Choose "No Top" in the 3D Designer if the Organizer Case sits alone on top.',
    ],
  },
  kabelspole: {
    title: 'Cable & Spool Dispenser (Removable Ø17 mm Axle)',
    shortTitle: 'Cable & Spool Box',
    subtitle:
      'Dispenser with 2–4 bays, Ø8 mm front feed holes, and removable Ø17 mm spool axle with 45° conical flange.',
    stlFiles: ['ModuBox_<STR>_SpoleDispenser.stl', 'ModuBox_<STR>_SpoleAksel.stl'],
    material: 'PLA / PLA+ (4 walls on spool axle)',
    orientation: 'Housing: Upright · Axle: Standing on flat bottom flange · 0 supports',
    hardware: '0 screws · 0 glue (drop-in U-cradles for instant roll swaps)',
    highlights: [
      'Ideal for solder wire, heat-shrink tubing, hookup wire, electrical tape, and twine.',
      'Lift the axle straight out of the U-cradles without tools to swap rolls.',
    ],
  },
  baerehaandtag: {
    title: 'Centered Carry Handle (2× M3×16 mm Screws From Below)',
    shortTitle: 'Carry Handle (M3×16)',
    subtitle:
      'Compact carry handle always centered at (X=0, Z=0) and bolted securely from underneath through the top lid.',
    stlFiles: ['ModuBox_<STR>_Baerehaandtag.stl', 'ModuBox_<STR>_Top_KunHaandtag.stl'],
    material: 'PETG or PLA+ (4 walls · 30% gyroid)',
    orientation: 'Handle prints LYING ON ITS SIDE (max hoop strength!) · 0 supports',
    hardware: '2× M3 × 16 mm machine screws upward through the lid’s Ø3.4 mm holes (0 glue!)',
    highlights: [
      'Sideways print orientation makes the handle loop ultra-strong for heavy toolboxes.',
      'The handle top lid prints upside down on Textured PEI for a clean finish and 0 supports.',
    ],
  },
  'vaeg-skadis': {
    title: 'Wall Mount (45° French Cleat) & IKEA SKÅDIS (40 mm)',
    shortTitle: 'Wall & IKEA SKÅDIS',
    subtitle:
      'Snap-on wall dock with 45° cleat rail for standard walls OR IKEA SKÅDIS snap-dock with exact 40 mm pitch and separate PETG hooks.',
    stlFiles: [
      'ModuBox_<STR>_Bund_VaegKlikDock.stl + VaegSkinne.stl',
      'ModuBox_<STR>_Bund_SkadisKlikDock.stl + SkadisKlikKrog.stl (3–5 pcs)',
    ],
    material: 'PETG (4 walls · 100% infill on SKÅDIS hooks)',
    orientation: 'Docks & wall rail: Flat on back · SKÅDIS hooks: Flat on side · 0 supports',
    hardware: 'Standard wall: 2–3× 4 mm wall screws · IKEA SKÅDIS: 0 screws, 0 glue!',
    highlights: [
      'Any ModuBox snaps directly on and off the wall dock via 45° dovetails + BundKlikLaas.',
      'SKÅDIS hooks (4.6 mm in 5.0 mm slot · 5.3 mm gap) print flat on their side for 10× strength.',
      'Exact 40.0 mm SKÅDIS pitch: 3 hooks on S, 4 hooks on M, 5 hooks on L/XL.',
    ],
  },
  'filament-drybox': {
    title: 'Airtight 1 KG Filament Drybox (AMS 608ZZ, TPU Gasket & Silica Lid)',
    shortTitle: 'Filament Drybox (1 kg)',
    subtitle:
      'Space-optimized drybox for standard 1 kg spools (L: 2× · XL: 3×) with 608ZZ AMS bottom rollers + guide rails, snap-grate lid over silica beads, TPU gasket, PC4-M10, and 4 clamps.',
    stlFiles: [
      'ModuBox_<L|XL>_FilamentDrybox_<2|3>Spole_AMS608ZZ_PC4M10.stl',
      'ModuBox_<L|XL>_DryboxSilicaRistLaag_AMS608ZZ.stl',
      'ModuBox_<L|XL>_FilamentPakning_TPU.stl + FilamentTaetLaag.stl + 4× DryboxKlemLaas.stl',
    ],
    material: 'Housing & lid: PLA+/PETG (4 walls) · Gasket: TPU 95A · Clamps & 608ZZ pins: PETG',
    orientation: 'Housing upright (224 mm → P2S OK!) · Lid, grate lid & gasket flat · 0 supports',
    hardware: '4× 608ZZ bearings per spool (or 72 mm Ø16 mm alu tube) + PC4-M10 + Ø41.5 mm hygrometer',
    highlights: [
      'Spools ride on 4× 608ZZ bottom bearings between 48 mm tall AMS guide rails — lift spools straight out!',
      'Perforated snap-grate lid with 1.6 mm air slots keeps all silica-gel beads 100% contained.',
      'Printable TPU 95A gasket (or Ø3 mm silicone cord) is compressed 0.65 mm tight by 4× PETG clamps.',
    ],
  },
};

function getLocalizedClips(lang: Lang): VideoClipEntry[] {
  if (lang !== 'en') return VIDEO_CLIPS;
  return VIDEO_CLIPS.map((clip) => {
    const en = VIDEO_CLIPS_EN_MAP[clip.id];
    return en ? { ...clip, ...en } : clip;
  });
}

interface VideoClipsViewProps {
  activeClipId: string;
  onSelectClip: (clipId: string) => void;
}

const CATEGORIES: VideoClipEntry['category'][] = [
  'Lås & Skinner',
  'Skuffe & Skilte',
  'Moduler & Montage',
];

function getCategoryLabel(
  cat: VideoClipEntry['category'],
  tr: (da: string, en: string) => string,
): string {
  switch (cat) {
    case 'Lås & Skinner':
      return tr('Lås & Skinner', 'Locks & Rails');
    case 'Skuffe & Skilte':
      return tr('Skuffe & Skilte', 'Drawers & Labels');
    case 'Moduler & Montage':
      return tr('Moduler & Montage', 'Modules & Mounting');
  }
}

export const VideoClipsView: React.FC<VideoClipsViewProps> = ({
  activeClipId,
  onSelectClip,
}) => {
  const { lang, tr } = useI18n();
  const clips = getLocalizedClips(lang);

  const currentIdx = Math.max(
    0,
    clips.findIndex((c) => c.id === activeClipId),
  );
  const clip = clips[currentIdx];
  const prevClip = clips[(currentIdx - 1 + clips.length) % clips.length];
  const nextClip = clips[(currentIdx + 1) % clips.length];

  return (
    <div className="grid h-full w-full grid-cols-1 overflow-hidden bg-stone-50 lg:grid-cols-[310px_1fr]">
      {/* Left sidebar: All 11 individual clips as clean switchable pages */}
      <aside className="flex h-full flex-col overflow-y-auto border-b border-stone-200 bg-white lg:border-r lg:border-b-0">
        <div className="border-b border-stone-200 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-orange-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
              {tr(`Alle mekanik-klip (${clips.length})`, `All Mechanism Clips (${clips.length})`)}
            </h2>
          </div>
          <p className="mt-1 text-[11px] text-stone-500">
            {tr(
              'Hver bevægelig del har sit eget fokuserede CAD-klip og samledata.',
              'Each moving part has its own focused CAD clip and assembly data.',
            )}
          </p>
        </div>

        <div className="flex-1 space-y-4 p-3">
          {CATEGORIES.map((cat) => (
            <div key={cat}>
              <div className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {getCategoryLabel(cat, tr)}
              </div>
              <div className="space-y-1">
                {clips
                  .filter((c) => c.category === cat)
                  .map((item) => {
                    const active = item.id === clip.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onSelectClip(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {item.number}
                        </span>
                        <span className="truncate">{item.shortTitle}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Main clip stage */}
      <div className="h-full overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          {/* Top bar with Prev / Next + Download */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-orange-100 px-2 py-0.5 font-mono text-[11px] font-bold text-orange-800">
                  {tr(
                    `Klip ${clip.number} / ${clips.length}`,
                    `Clip ${clip.number} / ${clips.length}`,
                  )}
                </span>
                <span className="text-[11px] font-semibold text-stone-400">
                  {getCategoryLabel(clip.category, tr)}
                </span>
              </div>
              <h1 className="mt-1.5 text-lg font-bold tracking-tight text-stone-900">
                {clip.title}
              </h1>
              <p className="mt-0.5 text-xs text-stone-500">{clip.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onSelectClip(prevClip.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:bg-stone-100"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>{tr('Forrige', 'Previous')}</span>
              </button>
              <button
                onClick={() => onSelectClip(nextClip.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-600"
              >
                <span>{tr('Næste', 'Next')}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <a
                href={clip.videoUrl}
                download={clip.downloadName}
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-800 transition hover:border-orange-400 hover:bg-orange-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{tr('Hent MP4', 'Download MP4')}</span>
              </a>
            </div>
          </div>

          {/* HD 16:9 Video Player */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-900 shadow-sm">
            <video
              key={clip.id}
              src={clip.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="aspect-video w-full"
            />
          </div>

          {/* Print & Assembly quick-facts cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-700">
                <Printer className="h-4 w-4 text-orange-600" />
                <span>{tr('Printdata (0 supports)', 'Print Data (0 supports)')}</span>
              </div>
              <dl className="space-y-1.5 text-xs">
                <div>
                  <dt className="font-semibold text-stone-500">
                    {tr('STL-filer:', 'STL files:')}
                  </dt>
                  <dd className="font-mono text-[11px] text-stone-800">
                    {clip.stlFiles.join(' · ')}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">
                    {tr('Anbefalet materiale:', 'Recommended material:')}
                  </dt>
                  <dd className="text-stone-800">{clip.material}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">
                    {tr('Print-orientering:', 'Print orientation:')}
                  </dt>
                  <dd className="text-stone-800">{clip.orientation}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-700">
                <Wrench className="h-4 w-4 text-emerald-600" />
                <span>{tr('Samling & nøglepunkter', 'Assembly & Key Points')}</span>
              </div>
              <div className="mb-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-800">
                {clip.hardware}
              </div>
              <ul className="space-y-1 text-xs text-stone-600">
                {clip.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
