# ModuBox Studio — Verificeret FreeCAD CAD-Bibliotek (`public/cad/`)

Denne mappe gør det muligt at udskifte webappsens dynamiske preview-geometri med **dine egne gennemtestede FreeCAD-bodyer** (`.STL`), så både 3D-visningen og ZIP/STL-eksporten udleverer dine 100 % verificerede og testprintede filer.

## Sådan tilføjer du en testet FreeCAD-body

1. **Design og testprint** din body i **FreeCAD** (du kan starte fra en af `.FCMacro`-filerne fra appens *Printplan & STL*-fane).
2. **Sørg for ens koordinatsystem i FreeCAD før eksport til `.STL`:**
   - Enhed: **millimeter (`mm`)**
   - Op-akse: **`+Z`** (bunden hviler fladt på `Z = 0`)
   - Centrering: **Centreret omkring `X = 0, Y = 0`**
   - Forside (skuffeåbning / front-etiket): peger mod **`-Y`** (FreeCADs standard *Front*-visning)
3. **Eksporter som binær `.STL`** fra FreeCAD (Mesh Design → Create mesh from shape → Export mesh) med det præcise filnavn fra printplanen, f.eks.:
   - `ModuBox_M_2U_SkuffeHus.stl`
   - `ModuBox_M_2U_SkuffeBakke.stl`
   - `ModuBox_M_Top_GridfinityTag.stl`
   - `ModuBox_SideLaas_Clip.stl`
4. **Læg filen i `public/cad/`** og tilføj en linje i `public/cad/manifest.json`, f.eks.:

```json
{
  "version": "1.0.0",
  "files": {
    "ModuBox_M_2U_SkuffeHus.stl": {
      "path": "/cad/ModuBox_M_2U_SkuffeHus.stl",
      "freecadSource": "ModuBox_M_2U_SkuffeHus.FCStd",
      "version": "v1.2",
      "testedOn": "Bambu P1S · 0.20mm PLA",
      "notes": "Testprintet med 0.35mm skuffefrigang og 45° skinner"
    }
  }
}
```

> **Tip:** Du kan også teste dine FreeCAD `.STL`-filer **med det samme uden at redigere `manifest.json`** ved blot at trække dem ind i *FreeCAD CAD-Bibliotek*-panelet inde i webappen under fanen **Printplan & STL**!
