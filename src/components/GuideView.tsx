import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Disc,
  Github,
  Layers,
  Printer,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../i18n';

type GuideSection = 'print' | 'assembly' | 'drybox' | 'wall' | 'github';

const ORIENTATION_ROWS_DA: Array<[string, string, string, string, string]> = [
  ['Skuffehus & Vippe-hus', 'Liggende på bagsiden (åbning opad)', 'PLA / PLA+', '0,20 mm · 3 vægge · 15%', '0 supports'],
  ['Skuffekasse (SkuffeBakke)', 'Opretstående på bunden', 'PLA / PLA+', '0,20 mm · 3 vægge · 15%', '0 supports'],
  ['Klik-på Facade', '100 % fladt på bagsiden', 'PLA / PLA+', '0,16 mm · 3 vægge · 15%', '0 supports'],
  ['Fladt låg & Håndtag-låg', 'På hovedet (topflade mod PEI)', 'PLA / PLA+', '0,20 mm · 3 vægge · 20%', '0 supports'],
  ['Gridfinity / Skål / Bit-låg', 'Opretstående på bunden', 'PLA / PLA+', '0,20 mm · 3 vægge · 20%', '0 supports'],
  ['Bærehåndtag', 'Liggende fladt på siden', 'PETG / PLA+', '0,20 mm · 4 vægge · 30%', '2× M3×16'],
  ['Drejelås Del 1 (Frontgreb)', 'Greb nedad (45° kegle op)', 'PLA+ / PETG', '0,16 mm · 4 vægge · 100%', '1× M3×8'],
  ['Drejelås Del 2 (Pal + Fjeder)', '100 % fladt på bagsiden', 'PETG (vigtigt!)', '0,16 mm · 4 vægge · 100%', '0 supports'],
  ['Bund Klik-lås (BundKlikLaas)', 'Fladt liggende (22×21×3,4)', 'PETG', '0,16 mm · 4 vægge · 100%', 'Klik-modhager'],
  ['2-delt Guide Rail + Stopper', 'Fladt på den brede side', 'PETG', '0,16 mm · 4 vægge · 100%', '0 supports'],
  ['Udskifteligt Navneskilt', 'Fladt på bagsiden (~4 min)', 'PLA', '0,16 mm · 100% · farveskift', '0 supports'],
  ['Sortimentskasse + Klart låg', 'Opretstående på bunden', 'PLA + Transp. PETG', '0,20 mm · 3 vægge', '1,75 mm tråd'],
  ['Sortiments-hasper (2 stk.)', 'Fladt på siden', 'PETG', '0,16 mm · 4 vægge · 100%', '0 supports'],
  ['Væg- & SKÅDIS Klik-dock', 'Liggende på bagsiden', 'PETG / PLA+', '0,20 mm · 4 vægge · 25%', '0 supports'],
  ['45° Vægskinne (VaegSkinne)', 'Fladt på bagsiden', 'PETG / PLA+', '0,20 mm · 4 vægge · 30%', '4 mm skruer'],
  ['IKEA SKÅDIS Klik-kroge', 'Fladt på siden (4,6 mm i Z)', 'PETG', '0,16 mm · 4 vægge · 100%', '40 mm raster'],
  ['Filament Drybox-hus (L/XL)', 'Opretstående på bunden (224 mm)', 'PLA+ / PETG', '0,20 mm · 4 vægge · 15%', '0 supports (fugttæt)'],
  ['Drybox Silica Klik-ristlåg', '100 % fladt på bunden (1,6 mm spalter)', 'PLA / PETG', '0,20 mm · 3 vægge · 100%', '0 supports (klik-i)'],
  ['Drybox TPU 95A Pakning', '100 % fladt på bunden (~12 min)', 'TPU 95A', '0,16 mm · 3 vægge · 100%', 'El. Ø3 mm silikone'],
  ['Drybox Kompressionslåg + 4× Klem', 'Låg fladt på bund · Klem på siden', 'PLA+ / PETG', '0,20 / 0,16 mm · 4 vægge', '0 lim · 0 supports'],
  ['608ZZ Klik-pinde / Ø16 Alu-propper', 'Stående på hoved/flange', 'PETG / PLA+', '0,16 mm · 4 vægge · 100%', '0 supports'],
];

const ORIENTATION_ROWS_EN: Array<[string, string, string, string, string]> = [
  ['Drawer Housing & Tilt-Bin Housing', 'Flat on back (opening facing up)', 'PLA / PLA+', '0.20 mm · 3 walls · 15%', '0 supports'],
  ['Drawer Tray (SkuffeBakke)', 'Upright on bottom', 'PLA / PLA+', '0.20 mm · 3 walls · 15%', '0 supports'],
  ['Snap-On Facade', '100% flat on back', 'PLA / PLA+', '0.16 mm · 3 walls · 15%', '0 supports'],
  ['Flat Lid & Handle Lid', 'Upside down (top face on PEI)', 'PLA / PLA+', '0.20 mm · 3 walls · 20%', '0 supports'],
  ['Gridfinity / Tray / Bit Lid', 'Upright on bottom', 'PLA / PLA+', '0.20 mm · 3 walls · 20%', '0 supports'],
  ['Carry Handle', 'Lying flat on its side', 'PETG / PLA+', '0.20 mm · 4 walls · 30%', '2× M3×16'],
  ['Turn-Lock Part 1 (Front Knob)', 'Grip facing down (45° cone up)', 'PLA+ / PETG', '0.16 mm · 4 walls · 100%', '1× M3×8'],
  ['Turn-Lock Part 2 (Pawl + Spring)', '100% flat on back', 'PETG (important!)', '0.16 mm · 4 walls · 100%', '0 supports'],
  ['Bottom Snap-Lock (BundKlikLaas)', 'Lying flat (22×21×3.4 mm)', 'PETG', '0.16 mm · 4 walls · 100%', 'Snap barbs'],
  ['2-Part Guide Rail + Stopper', 'Flat on the wide side', 'PETG', '0.16 mm · 4 walls · 100%', '0 supports'],
  ['Swappable Nameplate', 'Flat on back (~4 min)', 'PLA', '0.16 mm · 100% · color swap', '0 supports'],
  ['Organizer Case + Clear Lid', 'Upright on bottom', 'PLA + Clear PETG', '0.20 mm · 3 walls', '1.75 mm filament'],
  ['Organizer Latches (2 pcs)', 'Flat on side', 'PETG', '0.16 mm · 4 walls · 100%', '0 supports'],
  ['Wall & SKÅDIS Snap-Dock', 'Lying flat on back', 'PETG / PLA+', '0.20 mm · 4 walls · 25%', '0 supports'],
  ['45° Wall Rail (VaegSkinne)', 'Flat on back', 'PETG / PLA+', '0.20 mm · 4 walls · 30%', '4 mm screws'],
  ['IKEA SKÅDIS Snap-Hooks', 'Flat on side (4.6 mm in Z)', 'PETG', '0.16 mm · 4 walls · 100%', '40 mm pitch'],
  ['Filament Drybox Housing (L/XL)', 'Upright on bottom (224 mm)', 'PLA+ / PETG', '0.20 mm · 4 walls · 15%', '0 supports (airtight)'],
  ['Drybox Silica Snap-Grate Lid', '100% flat on bottom (1.6 mm slots)', 'PLA / PETG', '0.20 mm · 3 walls · 100%', '0 supports (snap-in)'],
  ['Drybox TPU 95A Gasket', '100% flat on bottom (~12 min)', 'TPU 95A', '0.16 mm · 3 walls · 100%', 'Or Ø3 mm silicone cord'],
  ['Drybox Compression Lid + 4× Clamps', 'Lid flat on bottom · Clamps on side', 'PLA+ / PETG', '0.20 / 0.16 mm · 4 walls', '0 glue · 0 supports'],
  ['608ZZ Snap-Pins / Ø16 Alu Plugs', 'Standing on head/flange', 'PETG / PLA+', '0.16 mm · 4 walls · 100%', '0 supports'],
];

export const GuideView: React.FC = () => {
  const { lang, tr } = useI18n();
  const [section, setSection] = useState<GuideSection>('print');

  const orientationRows = lang === 'en' ? ORIENTATION_ROWS_EN : ORIENTATION_ROWS_DA;

  const tabs: Array<{ id: GuideSection; label: string; icon: React.ReactNode }> = [
    { id: 'print', label: tr('1. Print & OrcaSlicer', '1. Print & OrcaSlicer'), icon: <Printer className="h-3.5 w-3.5" /> },
    { id: 'assembly', label: tr('2. Limfri Samling', '2. Glue-Free Assembly'), icon: <Wrench className="h-3.5 w-3.5" /> },
    { id: 'drybox', label: tr('3. Filament Drybox', '3. Filament Drybox'), icon: <Disc className="h-3.5 w-3.5" /> },
    { id: 'wall', label: tr('4. Væg & IKEA SKÅDIS', '4. Wall & IKEA SKÅDIS'), icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'github', label: tr('5. Host på GitHub', '5. Host on GitHub'), icon: <Github className="h-3.5 w-3.5" /> },
  ];

  const assemblyCards = [
    {
      title: tr(
        '1. Skuffe, Facade & Tryk-ind Lås (1× M3×8)',
        '1. Drawer, Facade & Push-Turn Lock (1× M3×8)',
      ),
      steps: [
        tr(
          'Sæt SkuffeFacade ind på SkuffeBakkes to lodrette T-svalehaler og skyd facaden 6 mm lige ned.',
          'Align SkuffeFacade onto SkuffeBakke’s two vertical T-dovetails and slide the facade 6 mm straight down.',
        ),
        tr(
          'Stik Del 1 (SkuffeDrejeLaas) ind forfra gennem Ø8,4 mm hullet med grebet lodret.',
          'Insert Part 1 (SkuffeDrejeLaas) from the front through the Ø8.4 mm hole with the grip vertical.',
        ),
        tr(
          'Sæt Del 2 (SkuffeLaasePal i PETG) på firkant-akslen bagfra og skru 1× M3×8 mm i (låser både pal og facade — 0 lim!).',
          'Fit Part 2 (SkuffeLaasePal in PETG) onto the square shaft from behind and tighten 1× M3×8 mm screw (locks both pawl and facade — 0 glue!).',
        ),
        tr(
          'Sæt 42×12 mm navneskilt ned ovenfra i den 3-sidede U-sliske til det klikker.',
          'Drop the 42×12 mm nameplate in from the top into the 3-sided U-slot until it clicks.',
        ),
      ],
    },
    {
      title: tr('2. 2-delt Guide Rail (Skinner)', '2. 2-Part Guide Rail (Slides)'),
      steps: [
        tr(
          'Klik de 2 hvide ydre skinne-kanaler ind i skuffehusets sidevægge.',
          'Snap the 2 white outer rail channels into the drawer housing side walls.',
        ),
        tr(
          'Skyd de 2 mørke teleskop-stænger ind i sporene langs skuffekassens ydersider.',
          'Slide the 2 dark telescopic bars into the grooves along the drawer tray exterior sides.',
        ),
        tr(
          'Før skuffen ind i huset og klik de orange pille-stoppere i fra siden.',
          'Slide the drawer into the housing and snap the orange pill stoppers in from the side.',
        ),
      ],
    },
    {
      title: tr('3. BundKlikLaas & Stabling (0 lim)', '3. BundKlikLaas & Stacking (0 Glue)'),
      steps: [
        tr(
          'Tryk BundKlikLaas (PETG) ned i undersidens front-lomme — de dobbelte side-modhager klikker den fast.',
          'Press BundKlikLaas (PETG) into the underside front pocket — the dual side barbs snap it securely in place.',
        ),
        tr(
          'Sæt kassen 16 mm bagud ned over de 4 (eller 8) 45° top-svalehaler og skyd den 16 mm fremad til den klikker i lås.',
          'Set the box 16 mm back over the 4 (or 8) 45° top dovetails and slide it 16 mm forward until it clicks locked.',
        ),
        tr(
          'S/M bruger 1 bundlås pr. lag; L/XL bruger 2 (så 2 små kasser kan stå side om side på 1 stor!).',
          'S/M use 1 bottom lock per layer; L/XL use 2 (so 2 small boxes can sit side by side on 1 large box!).',
        ),
      ],
    },
    {
      title: tr('4. Bærehåndtag & Specialmoduler', '4. Carry Handle & Specialty Modules'),
      steps: [
        tr(
          'Bærehåndtag: Skru 2× M3×16 mm op nedefra gennem top-lågets Ø3,4 mm huller i håndtagets ben.',
          'Carry Handle: Drive 2× M3×16 mm screws upward from underneath through the top lid’s Ø3.4 mm holes into the handle legs.',
        ),
        tr(
          'Sortimentskasse: Brug 2× 20 mm stumper 1,75 mm filament som baghængsel og klik de 2 orange front-hasper på.',
          'Organizer Case: Use 2× 20 mm pieces of 1.75 mm filament as rear hinge pins and snap on the 2 orange front latches.',
        ),
        tr(
          'Vippe-skuffe & Spole-boks: Drop-in tappe / Ø17 mm aksel — 0 skruer, 0 værktøj!',
          'Tilt-Bin & Spool Dispenser: Drop-in pins / Ø17 mm axle — 0 screws, 0 tools!',
        ),
      ],
    },
  ];

  return (
    <div className="h-full overflow-y-auto bg-stone-50 p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header + Sub-page Tabs */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-xs">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-stone-900">
                  {tr(
                    'ModuBox Studio · Print-, Samle- & Hosting-vejledning',
                    'ModuBox Studio · Print, Assembly & Hosting Guide',
                  )}
                </h1>
                <p className="text-xs text-stone-500">
                  {tr(
                    'Alt du skal vide om Bambu Lab P2S / OrcaSlicer, 100 % limfri samling, IKEA SKÅDIS og gratis GitHub Pages.',
                    'Everything you need to know about Bambu Lab P2S / OrcaSlicer, 100% glue-free assembly, IKEA SKÅDIS, and free GitHub Pages.',
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-stone-100 p-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSection(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    section === t.id
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-white hover:text-stone-900'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* SECTION 1: PRINT & ORCASLICER */}
        {section === 'print' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  {tr(
                    'OrcaSlicer / Bambu Studio grundindstillinger',
                    'OrcaSlicer / Bambu Studio Base Settings',
                  )}
                </h2>
                <ul className="mt-2.5 space-y-1.5 text-xs text-stone-600">
                  <li>
                    <strong>{tr('Support:', 'Supports:')}</strong>{' '}
                    <span className="font-semibold text-emerald-700">
                      {tr('SLÅET FRA (0 supports!)', 'DISABLED (0 supports!)')}
                    </span>{' '}
                    — {tr('alle STL-filer er forhåndsroteret korrekt.', 'all STL files are pre-oriented correctly.')}
                  </li>
                  <li>
                    <strong>{tr('Dyse & plade:', 'Nozzle & plate:')}</strong>{' '}
                    {tr(
                      '0,4 mm dyse · Textured PEI Plate (Bambu Lab P2S m.fl.).',
                      '0.4 mm nozzle · Textured PEI Plate (Bambu Lab P2S, etc.).',
                    )}
                  </li>
                  <li>
                    <strong>Elephant Foot Compensation:</strong>{' '}
                    <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">
                      {tr('0,15 mm', '0.15 mm')}
                    </code>{' '}
                    {tr(
                      '(sikrer at skinner og T-svalehaler glider rent).',
                      '(ensures rails and T-dovetails glide smoothly).',
                    )}
                  </li>
                  <li>
                    <strong>Wall Generator:</strong>{' '}
                    <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">Arachne</code>{' '}
                    {tr(
                      '(ekstra skarpe 3D-bogstaver på navneskilte).',
                      '(extra sharp 3D lettering on nameplates).',
                    )}
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  {tr(
                    'PLA vs. PETG — hvad skal printes i hvad?',
                    'PLA vs. PETG — What to Print in Each?',
                  )}
                </h2>
                <ul className="mt-2.5 space-y-1.5 text-xs text-stone-600">
                  <li>
                    <strong>PLA / PLA+:</strong>{' '}
                    {tr(
                      'Alle stive dele — skuffehuse, skuffekasser, klik-på facader, top-låg, bunde, navneskilte og Gridfinity-bokse.',
                      'All rigid parts — drawer housings, drawer trays, snap-on facades, top lids, bases, nameplates, and Gridfinity bins.',
                    )}
                  </li>
                  <li>
                    <strong>{tr('PETG (vigtigt!):', 'PETG (important!):')}</strong>{' '}
                    {tr('Alle fjedrende og glidende dele — ', 'All flexible and sliding parts — ')}
                    <code className="font-mono">SkuffeLaasePal</code>,{' '}
                    <code className="font-mono">BundKlikLaas</code>,{' '}
                    {tr(
                      '2-delte Guide rails, Sortiments-hasper og ',
                      '2-part Guide Rails, Organizer Latches, and ',
                    )}
                    <code className="font-mono">SkadisKlikKrog</code>.
                  </li>
                </ul>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
              <div className="border-b border-stone-200 px-4 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  {tr(
                    'Print-orienteringstabel (alle STL-filer er forhåndsroteret ved download)',
                    'Print Orientation Table (All STL Files Are Pre-Oriented on Download)',
                  )}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 text-[11px] uppercase text-stone-500">
                    <tr>
                      <th className="px-4 py-2.5">{tr('Del', 'Part')}</th>
                      <th className="px-4 py-2.5">
                        {tr('Printplade-orientering', 'Build Plate Orientation')}
                      </th>
                      <th className="px-4 py-2.5">{tr('Materiale', 'Material')}</th>
                      <th className="px-4 py-2.5">{tr('Indstillinger', 'Settings')}</th>
                      <th className="px-4 py-2.5">
                        {tr('Montering / Support', 'Hardware / Support')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {orientationRows.map(([part, orient, mat, cfg, note]) => (
                      <tr key={part} className="hover:bg-stone-50/70">
                        <td className="px-4 py-2 font-semibold text-stone-900">{part}</td>
                        <td className="px-4 py-2 text-stone-700">{orient}</td>
                        <td className="px-4 py-2 font-medium text-stone-700">{mat}</td>
                        <td className="px-4 py-2 font-mono text-[11px] text-stone-600">{cfg}</td>
                        <td className="px-4 py-2 font-semibold text-emerald-700">{note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2: ASSEMBLY */}
        {section === 'assembly' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {assemblyCards.map((card) => (
              <div
                key={card.title}
                className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
              >
                <h2 className="text-sm font-bold text-stone-900">{card.title}</h2>
                <ol className="mt-2.5 space-y-2 text-xs text-stone-600">
                  {card.steps.map((s, idx) => (
                    <li key={s} className="flex items-start gap-2">
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-orange-100 font-mono text-[10px] font-bold text-orange-800">
                        {idx + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}

        {/* SECTION 3: FILAMENT DRYBOX */}
        {section === 'drybox' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-emerald-950">
                  {tr(
                    'Lufttæt 1 KG Filament Drybox · L (2× 1 kg) & XL (3× 1 kg)',
                    'Airtight 1 KG Filament Drybox · L (2× 1 kg) & XL (3× 1 kg)',
                  )}
                </h2>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {tr(
                    '224 mm hus · 32 mm margin på Bambu Lab P2S',
                    '224 mm housing · 32 mm margin on Bambu Lab P2S',
                  )}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-900/90">
                {lang === 'en' ? (
                  <>
                    Always sized precisely for <strong>standard 1 kg spools (Ø200×67 mm)</strong>{' '}
                    with zero wasted space — featuring a{' '}
                    <strong>12 mm silica-gel bottom bay with perforated snap-grate lid</strong>,{' '}
                    <strong>printable TPU 95A gasket</strong> (or Ø3 mm silicone cord),{' '}
                    <strong>4× PETG compression clamp latches</strong>,{' '}
                    <strong>PC4-M10 quick couplers (Amazon B0CZLH5QZB)</strong>, and a{' '}
                    <strong>Ø41.5 mm mini digital hygrometer</strong>.
                  </>
                ) : (
                  <>
                    Altid dimensioneret præcist til <strong>standard 1 kg spoler (Ø200×67 mm)</strong>{' '}
                    uden spildplads — med{' '}
                    <strong>12 mm silica-gel bundkammer m. perforeret klik-ristlåg</strong>,{' '}
                    <strong>printbar TPU 95A pakning</strong> (eller Ø3 mm silikonesnor),{' '}
                    <strong>4× PETG kompressions-klemlåse</strong>,{' '}
                    <strong>PC4-M10 lynkoblinger (Amazon B0CZLH5QZB)</strong> og{' '}
                    <strong>Ø41,5 mm mini digitalt hygrometer</strong>.
                  </>
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="inline-flex rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                  {tr('Anbefalet · AMS-stil bundruller', 'Recommended · AMS-Style Bottom Rollers')}
                </div>
                <h3 className="mt-2 text-sm font-bold text-stone-900">
                  {tr(
                    'A. 608ZZ Bund-kuglelejer & Styreskinner',
                    'A. 608ZZ Bottom Bearings & Guide Rails',
                  )}
                </h3>
                <ol className="mt-2.5 space-y-2 text-xs text-stone-600">
                  <li>
                    <strong>1.</strong>{' '}
                    {lang === 'en' ? (
                      <>
                        Pour <strong>12 mm silica-gel beads</strong> into the center bottom bay and
                        snap <code className="font-mono">DryboxSilicaRistLaag</code> into place
                        (1.6 mm slots keep every bead contained!).
                      </>
                    ) : (
                      <>
                        Fyld <strong>12 mm silica-gel kugler</strong> i midterkammeret i bunden og
                        klik <code className="font-mono">DryboxSilicaRistLaag</code> på plads
                        (1,6 mm spalter holder alle kugler inde!).
                      </>
                    )}
                  </li>
                  <li>
                    <strong>2.</strong>{' '}
                    {lang === 'en' ? (
                      <>
                        Drop <strong>4× standard 608ZZ / 608-2RS bearings (Ø22×Ø8×7 mm)</strong> per
                        spool into the bottom pockets and push the 3D-printed{' '}
                        <code className="font-mono">Drybox_608ZZ_Pin.stl</code> (Ø7.8×12.4 mm) in
                        from the inside until they click.
                      </>
                    ) : (
                      <>
                        Sæt <strong>4× standard 608ZZ / 608-2RS kuglelejer (Ø22×Ø8×7 mm)</strong>{' '}
                        pr. spole ned i bund-lommerne og skub de 3D-printede{' '}
                        <code className="font-mono">Drybox_608ZZ_Pin.stl</code> (Ø7,8×12,4 mm) ind
                        indefra til klik.
                      </>
                    )}
                  </li>
                  <li>
                    <strong>3.</strong>{' '}
                    {lang === 'en' ? (
                      <>
                        Set your 1 kg spools straight down between the tall{' '}
                        <strong>AMS guide rails</strong> — spools can never walk off the bearings
                        and lift straight out for quick color swaps!
                      </>
                    ) : (
                      <>
                        Sæt dine 1 kg spoler lige ned mellem de høje{' '}
                        <strong>AMS-styreskinner</strong> — spolerne kan aldrig vandre af lejerne og
                        løftes lige op ved farveskift!
                      </>
                    )}
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="inline-flex rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                  {tr(
                    'Alternativ · Separate korte alurør pr. rum',
                    'Alternative · Individual Short Alu Tubes per Bay',
                  )}
                </div>
                <h3 className="mt-2 text-sm font-bold text-stone-900">
                  {tr(
                    'B. Jem & Fix Ø16 mm Alurør (varenr. 9032127)',
                    'B. Ø16 mm Aluminum Tube (Jem & Fix #9032127)',
                  )}
                </h3>
                <ol className="mt-2.5 space-y-2 text-xs text-stone-600">
                  <li>
                    <strong>1.</strong>{' '}
                    {lang === 'en' ? (
                      <>
                        Cut <strong>1× 72 mm tube per spool</strong> from a 100 cm Ø16×1 mm aluminum
                        tube (1 tube yields 13 spool bays!).
                      </>
                    ) : (
                      <>
                        Sav <strong>1× 72 mm rør pr. spole</strong> af et 100 cm Ø16×1 mm alurør (1
                        rør rækker til 13 spole-rum!).
                      </>
                    )}
                  </li>
                  <li>
                    <strong>2.</strong>{' '}
                    {lang === 'en' ? (
                      <>
                        Press 2× <code className="font-mono">Drybox_Alu16Prop.stl</code> (Ø13.7 mm
                        press-fit) into the ends of each 72 mm tube — 0 glue.
                      </>
                    ) : (
                      <>
                        Tryk 2× <code className="font-mono">Drybox_Alu16Prop.stl</code> (Ø13,7 mm
                        prespasning) ind i enderne på hvert 72 mm rør — 0 lim.
                      </>
                    )}
                  </li>
                  <li>
                    <strong>3.</strong>{' '}
                    {lang === 'en' ? (
                      <>
                        Fill each bay with silica gel, snap on the individual{' '}
                        <strong>bay grate lids</strong>, and drop each spool + its own 72 mm tube
                        into the U-cradles between the center holders.
                      </>
                    ) : (
                      <>
                        Fyld silica-gel i hvert rum, klik de separate <strong>rum-ristlåg</strong>{' '}
                        på, og sænk hver spole + sit eget 72 mm rør ned i U-vuggerne mellem
                        midter-holderne.
                      </>
                    )}
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs md:col-span-2">
                <h3 className="text-sm font-bold text-stone-900">
                  {tr(
                    'C. Lufttæt forsegling, PC4-M10 koblinger & Hygrometer (0 lim!)',
                    'C. Airtight Seal, PC4-M10 Couplers & Hygrometer (0 Glue!)',
                  )}
                </h3>
                <ol className="mt-2.5 grid grid-cols-1 gap-2 text-xs text-stone-600 sm:grid-cols-2">
                  <li>
                    {lang === 'en' ? (
                      <>
                        <strong>1. Gasket:</strong> Press the printable{' '}
                        <strong>TPU 95A gasket</strong> (
                        <code className="font-mono">FilamentPakning_TPU.stl</code>) or standard{' '}
                        <strong>Ø3 mm silicone cord</strong> into the top rim’s 3.6×2.0 mm groove.
                      </>
                    ) : (
                      <>
                        <strong>1. Pakning:</strong> Tryk den printbare{' '}
                        <strong>TPU 95A pakning</strong> (
                        <code className="font-mono">FilamentPakning_TPU.stl</code>) eller en
                        almindelig <strong>Ø3 mm silikonesnor</strong> ned i topkantens 3,6×2,0 mm
                        spor.
                      </>
                    )}
                  </li>
                  <li>
                    {lang === 'en' ? (
                      <>
                        <strong>2. PC4-M10 (Amazon B0CZLH5QZB):</strong> Thread the quick couplers
                        directly into the reinforced Ø9.3 mm bosses (front on XL, right side on L) —
                        the threads self-tap airtight into the plastic.
                      </>
                    ) : (
                      <>
                        <strong>2. PC4-M10 (Amazon B0CZLH5QZB):</strong> Skru lynkoblingerne direkte
                        ind i de forstærkede Ø9,3 mm studse (foran på XL, på højre side af L) —
                        gevindet skærer sig selv lufttæt i plasten.
                      </>
                    )}
                  </li>
                  <li>
                    {lang === 'en' ? (
                      <>
                        <strong>3. Hygrometer:</strong> Snap a standard round mini hygrometer into
                        the front Ø41.5 mm cutout (optionally add a thin TPU ring behind the bezel
                        for extra sealing).
                      </>
                    ) : (
                      <>
                        <strong>3. Hygrometer:</strong> Klik et standard rundt mini-hygrometer ind i
                        frontens Ø41,5 mm udskæring (sæt evt. en tynd TPU-ring bag kanten for ekstra
                        tæthed).
                      </>
                    )}
                  </li>
                  <li>
                    {lang === 'en' ? (
                      <>
                        <strong>4. Compression Lid:</strong> Clip the 4×{' '}
                        <strong>PETG clamp latches</strong> (
                        <code className="font-mono">DryboxKlemLaas.stl</code>) onto the front and
                        rear rims, place the compression lid on top, and latch all 4 clamps — the
                        TPU rib compresses 0.65 mm tight!
                      </>
                    ) : (
                      <>
                        <strong>4. Kompressionslåg:</strong> Klik de 4×{' '}
                        <strong>PETG klemlåse</strong> (
                        <code className="font-mono">DryboxKlemLaas.stl</code>) på for- og bagkant,
                        læg kompressionslåget på og spænd alle 4 låse — TPU-ribben klemmes 0,65 mm
                        tæt!
                      </>
                    )}
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 4: WALL & IKEA SKADIS */}
        {section === 'wall' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
              <div className="inline-flex rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                {tr('Almindelig væg · 45° French-Cleat', 'Standard Wall · 45° French Cleat')}
              </div>
              <h2 className="mt-2 text-base font-bold text-stone-900">
                {tr(
                  'Vægbeslag (Klik-dock + 45° Vægskinne)',
                  'Wall Mount (Snap-Dock + 45° Wall Rail)',
                )}
              </h2>
              <ol className="mt-3 space-y-2 text-xs text-stone-600">
                <li>
                  <strong>1.</strong>{' '}
                  {lang === 'en' ? (
                    <>
                      Select <strong>Wall Mount</strong> under <em>Base</em> in the 3D Designer and
                      print both <code className="font-mono">VaegKlikDock.stl</code> and{' '}
                      <code className="font-mono">VaegSkinne.stl</code> flat on their back (0
                      supports).
                    </>
                  ) : (
                    <>
                      Vælg <strong>Vægbeslag</strong> under <em>Bund</em> i 3D Designer og print
                      både <code className="font-mono">VaegKlikDock.stl</code> og{' '}
                      <code className="font-mono">VaegSkinne.stl</code> liggende fladt på bagsiden
                      (0 supports).
                    </>
                  )}
                </li>
                <li>
                  <strong>2.</strong>{' '}
                  {lang === 'en' ? (
                    <>
                      Screw <code className="font-mono">VaegSkinne.stl</code> horizontally onto the
                      wall with standard 4 mm wall screws.
                    </>
                  ) : (
                    <>
                      Skru <code className="font-mono">VaegSkinne.stl</code> vandret på væggen med
                      almindelige 4 mm vægskruer.
                    </>
                  )}
                </li>
                <li>
                  <strong>3.</strong>{' '}
                  {lang === 'en' ? (
                    <>
                      Hang <code className="font-mono">VaegKlikDock.stl</code> down onto the 45°
                      rail — now you can snap any ModuBox directly on and off the wall via our 45°
                      dovetails + BundKlikLaas!
                    </>
                  ) : (
                    <>
                      Hæng <code className="font-mono">VaegKlikDock.stl</code> ned over 45° skinnen
                      — nu kan du klikke enhver ModuBox direkte af og på væggen via vores 45°
                      svalehaler + BundKlikLaas!
                    </>
                  )}
                </li>
              </ol>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-xs">
              <div className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                {tr(
                  'IKEA SKÅDIS · Eksakt 40,0 mm raster',
                  'IKEA SKÅDIS · Exact 40.0 mm Pitch',
                )}
              </div>
              <h2 className="mt-2 text-base font-bold text-stone-900">
                {tr(
                  'IKEA SKÅDIS Klik-beslag (0 lim · 0 skruer)',
                  'IKEA SKÅDIS Snap-Mount (0 Glue · 0 Screws)',
                )}
              </h2>
              <ol className="mt-3 space-y-2 text-xs text-stone-600">
                <li>
                  <strong>1.</strong>{' '}
                  {lang === 'en' ? (
                    <>
                      Select <strong>IKEA SKÅDIS</strong> under <em>Base</em> in the 3D Designer.
                    </>
                  ) : (
                    <>
                      Vælg <strong>IKEA SKÅDIS</strong> under <em>Bund</em> i 3D Designer.
                    </>
                  )}
                </li>
                <li>
                  <strong>2.</strong>{' '}
                  {lang === 'en' ? (
                    <>
                      Print <code className="font-mono">SkadisKlikDock.stl</code> flat on its back
                      and 3–5× <code className="font-mono">SkadisKlikKrog.stl</code>{' '}
                      <strong>flat on their side in PETG</strong> (max load strength, 0
                      supports!).
                    </>
                  ) : (
                    <>
                      Print <code className="font-mono">SkadisKlikDock.stl</code> fladt på bagsiden
                      og 3–5 stk. <code className="font-mono">SkadisKlikKrog.stl</code>{' '}
                      <strong>fladt på siden i PETG</strong> (maks. bærestyrke, 0 supports!).
                    </>
                  )}
                </li>
                <li>
                  <strong>3.</strong>{' '}
                  {lang === 'en' ? (
                    <>
                      Slide the hooks down into the T-dovetail slots (S: 3 pcs · M: 4 pcs · L/XL: 5
                      pcs at exact 40 mm spacing) and hang the dock directly onto your IKEA SKÅDIS
                      pegboard!
                    </>
                  ) : (
                    <>
                      Skyd krogene ned i T-svalehale-sporene (S: 3 stk · M: 4 stk · L/XL: 5 stk på
                      eksakt 40 mm afstand) og hæng docken direkte ind i din IKEA SKÅDIS-tavle!
                    </>
                  )}
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* SECTION 5: GITHUB PAGES */}
        {section === 'github' && (
          <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-bold uppercase tracking-wider">
                {tr(
                  'Projektet er 100 % forberedt til gratis GitHub Pages-hosting',
                  'The project is 100% ready for free GitHub Pages hosting',
                )}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-stone-600">
              <code className="font-mono">.gitignore</code>,{' '}
              <code className="font-mono">vite.config.ts (base: &apos;./&apos;)</code>{' '}
              {tr('og', 'and')}{' '}
              <code className="font-mono">.github/workflows/deploy.yml</code>{' '}
              {tr(
                'ligger allerede klar i projektmappen.',
                'are already configured and ready in the project folder.',
              )}
            </p>

            <div className="mt-4 space-y-3 text-xs text-stone-700">
              <div>
                {lang === 'en' ? (
                  <>
                    <strong>Step 1:</strong> Create a new <strong>Public</strong> repository on{' '}
                    <em>github.com</em> (e.g. <code className="font-mono">modubox-studio</code>) —
                    leave README and .gitignore unchecked.
                  </>
                ) : (
                  <>
                    <strong>Trin 1:</strong> Opret et nyt <strong>Public</strong> repository på{' '}
                    <em>github.com</em> (f.eks. <code className="font-mono">modubox-studio</code>) —
                    lad README og .gitignore være tomme.
                  </>
                )}
              </div>
              <div>
                {lang === 'en' ? (
                  <>
                    <strong>Step 2:</strong> Run these commands inside the project folder (replace{' '}
                    <code className="font-mono">&lt;YOUR-USERNAME&gt;</code>):
                  </>
                ) : (
                  <>
                    <strong>Trin 2:</strong> Kør disse kommandoer i projektmappen (erstat{' '}
                    <code className="font-mono">&lt;DIT-BRUGERNAVN&gt;</code>):
                  </>
                )}
                <pre className="mt-1.5 overflow-x-auto rounded-xl bg-stone-900 p-3 font-mono text-[11px] text-stone-100">
                  {lang === 'en'
                    ? `cd /home/niluan/.gemini/antigravity/scratch/modubox-studio
git init -b main
git add .
git commit -m "Initial release of ModuBox Studio"
git remote add origin https://github.com/<YOUR-USERNAME>/modubox-studio.git
git push -u origin main`
                    : `cd /home/niluan/.gemini/antigravity/scratch/modubox-studio
git init -b main
git add .
git commit -m "Første udgave af ModuBox Studio"
git remote add origin https://github.com/<DIT-BRUGERNAVN>/modubox-studio.git
git push -u origin main`}
                </pre>
              </div>
              <div>
                {lang === 'en' ? (
                  <>
                    <strong>Step 3:</strong> On GitHub →{' '}
                    <strong>Settings → Pages → Build and deployment → Source</strong> → choose{' '}
                    <strong>GitHub Actions</strong>.
                  </>
                ) : (
                  <>
                    <strong>Trin 3:</strong> På GitHub →{' '}
                    <strong>Settings → Pages → Build and deployment → Source</strong> → vælg{' '}
                    <strong>GitHub Actions</strong>.
                  </>
                )}
              </div>
              <div>
                {lang === 'en' ? (
                  <>
                    <strong>Step 4:</strong> After ~1 minute under the <strong>Actions</strong> tab,
                    the entire app is live at{' '}
                    <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">
                      https://&lt;YOUR-USERNAME&gt;.github.io/modubox-studio/
                    </code>
                    !
                  </>
                ) : (
                  <>
                    <strong>Trin 4:</strong> Efter ~1 minut under fanen <strong>Actions</strong> er
                    hele appen live på{' '}
                    <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">
                      https://&lt;DIT-BRUGERNAVN&gt;.github.io/modubox-studio/
                    </code>
                    !
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Independent Open-Source License, Print-at-Your-Own-Risk Disclaimer & Trademark Notice */}
        <div className="space-y-2 rounded-xl border border-stone-200 bg-white/80 px-4 py-3 text-[11px] leading-relaxed text-stone-500">
          <p>
            <strong className="text-stone-700">
              {tr('Ansvarsfraskrivelse (Print på eget ansvar):', 'Disclaimer (Print & Use at Your Own Risk):')}
            </strong>{' '}
            {tr(
              'Alle genererede 3D-filer (.STL, .3MF, .FCMacro), slicer-anbefalinger og monteringsvejledninger leveres "som de er" (AS IS) uden nogen form for garanti. Al 3D-printning, slicing, væg-/SKÅDIS-montering og belastning af håndtag/beslag sker udelukkende på eget ansvar — tjek altid lag-preview i din slicer og print gerne Tolerance-testbrikken før store print. Ophavsmanden fraskriver sig ethvert ansvar for fejlprint, spildt filament, printerskader, pasform, bæreevne eller skader på personer, værktøj eller ejendom.',
              'All generated 3D files (.STL, .3MF, .FCMacro), slicer recommendations and assembly guides are provided "AS IS" without warranty of any kind. All 3D printing, slicing, wall/SKÅDIS mounting and loading of handles/brackets are strictly at your own risk — always inspect the layer preview in your slicer and print the Tolerance Test Kit before large prints. The author and contributors disclaim all liability for failed prints, wasted filament, printer damage, fit/tolerances, load capacity, or damage to persons, tools or property.',
            )}
          </p>
          <p>
            <strong className="text-stone-700">
              {tr('MIT Open-Source & Varemærke-oplysning:', 'MIT Open-Source & Trademark Notice:')}
            </strong>{' '}
            {tr(
              'ModuBox Studio er et 100 % uafhængigt, gratis open-source projekt (MIT-licens), hvor al kode og parametrisk 3D-geometri er bygget fra bunden. Gridfinity er en åben community-standard (42 mm gitter). Enhver nævnelse af tredjepartsmærker (f.eks. Bambu Lab®, IKEA SKÅDIS®, OrcaSlicer, PrusaSlicer, FreeCAD) angiver udelukkende fysisk kompatibilitet og indebærer ingen tilknytning eller godkendelse.',
              'ModuBox Studio is a 100% independent, free open-source project (MIT License) with all code and parametric 3D geometry written from scratch. Gridfinity is an open community standard (42 mm grid). Any mention of third-party brands (such as Bambu Lab®, IKEA SKÅDIS®, OrcaSlicer, PrusaSlicer, FreeCAD) is strictly for physical compatibility reference and implies no affiliation or endorsement.',
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
