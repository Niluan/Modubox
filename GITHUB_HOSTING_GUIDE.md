# Komplet trin-for-trin vejledning: Host ModuBox Studio gratis på GitHub Pages

Med **GitHub Pages** får du gratis, hurtig HTTPS-hosting af hele ModuBox Studio (`https://<dit-brugernavn>.github.io/modubox-studio/`). Projektet er allerede 100 % forberedt med:
- `.gitignore` (så `node_modules/` og `dist/` ikke bliver uploadet)
- `vite.config.ts` med `base: './'` (så alle stier virker i en GitHub Pages-undermappe)
- `.github/workflows/deploy.yml` (som automatisk bygger og udgiver siden, hver gang du opdaterer koden)

---

## Forudsætninger
1. En gratis konto på [github.com](https://github.com).
2. `git` installeret på din computer (eller **GitHub Desktop** hvis du foretrækker en visuel app).

---

## Trin 1: Opret et nyt repository på GitHub
1. Log ind på [github.com](https://github.com) og klik på **+** øverst til højre → **New repository**.
2. Udfyld:
   - **Repository name:** `modubox-studio`
   - **Visibility:** Vælg **Public** *(gratis GitHub Pages på en Free-konto kræver at repo'et er Public)*.
   - **Vigtigt:** Lad være med at sætte flueben i *"Add a README file"*, *".gitignore"* eller *"Choose a license"* — de findes allerede i projektmappen!
3. Klik **Create repository**.
4. Kopiér URL'en til dit nye repo, f.eks.:
   `https://github.com/<DIT-BRUGERNAVN>/modubox-studio.git`

---

## Trin 2: Upload projektet til GitHub

### Metode A: Via terminalen (hurtigst — 5 kommandoer)
Åbn en terminal i projektmappen og kør følgende kommandoer (erstat `<DIT-BRUGERNAVN>` med dit eget GitHub-brugernavn):

```bash
cd /home/niluan/.gemini/antigravity/scratch/modubox-studio

# 1. Start Git og brug 'main' som hovedbranch
git init -b main

# 2. Tilføj alle projektfiler (.gitignore springer automatisk node_modules/ og dist/ over)
git add .

# 3. Lav første commit
git commit -m "Første udgave af ModuBox Studio"

# 4. Forbind til dit nye GitHub-repo
git remote add origin https://github.com/<DIT-BRUGERNAVN>/modubox-studio.git

# 5. Push koden op på GitHub
git push -u origin main
```

> **Tip ved login i terminalen:** Hvis Git spørger om brugernavn og adgangskode ved `git push`, accepterer GitHub ikke dit almindelige kodeord — brug enten:
> - **GitHub CLI (`gh auth login`)** *(nemmest — logger ind via browseren)*, eller
> - Et **Personal Access Token** fra *GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)* med flueben i `repo` og `workflow`.

### Metode B: Med GitHub Desktop (helt uden terminal-kommandoer)
1. Download og log ind i [GitHub Desktop](https://desktop.github.com/).
2. Klik **File → Add local repository...** og vælg mappen `/home/niluan/.gemini/antigravity/scratch/modubox-studio`.
3. Hvis den spørger om at oprette et Git-repo her, klik **Create a repository** (med navn `modubox-studio`).
4. Skriv f.eks. `Første udgave` i Summary-feltet og klik **Commit to main**.
5. Klik **Publish repository** øverst, fjern fluebenet i *"Keep this code private"* (så det er Public), og klik **Publish repository**.

---

## Trin 3: Slå GitHub Pages til (1 klik!)
1. Åbn dit nye repository på [github.com](https://github.com).
2. Klik på fanen **Settings** (tandhjulet øverst).
3. Klik på **Pages** i venstre menu (under *Code and automation*).
4. Under **Build and deployment → Source**, vælg **GitHub Actions** i dropdown-menuen.
   - *(Du skal IKKE vælge "Deploy from a branch" — vores `.github/workflows/deploy.yml` tager sig af det hele automatisk!)*

---

## Trin 4: Tjek at siden bygges og går live
1. Klik på fanen **Actions** øverst i dit repository.
2. Du vil se workflowet **Deploy ModuBox Studio to GitHub Pages** køre (gul cirkel → grønt flueben på ca. 45–60 sekunder).
   - *Kørte den ikke automatisk efter du slog Pages til?* Klik på **Deploy ModuBox Studio to GitHub Pages** i venstre side → klik **Run workflow → Run workflow**.
3. Når den bliver **grøn**, står linket direkte under `deploy`-jobbet:
   ```
   https://<DIT-BRUGERNAVN>.github.io/modubox-studio/
   ```
4. Klik på linket — nu er hele **ModuBox Studio** (inkl. 3D-designer, Navneskilt-studio, alle 4 HD demo-videoer, M3-skrueliste og STL/FreeCAD-eksport) live på nettet!

---

## Sådan opdaterer du siden senere
Hver gang du laver en ændring i projektet (f.eks. nye modeller, nye videoer eller rettelser), kører du blot:

```bash
cd /home/niluan/.gemini/antigravity/scratch/modubox-studio
git add .
git commit -m "Beskrivelse af ændring"
git push
```

GitHub Actions bygger og opdaterer automatisk din live hjemmeside inden for ca. 1 minut.

---

## Typiske faldgruber & hurtige løsninger
- **Blank skærm eller 404 på videoer/filer?**
  - Kontroller at `vite.config.ts` har `base: './'` (det er allerede sat op i dette projekt).
  - Kontroller at de 4 `.mp4`-filer ligger inde i `public/`-mappen.
- **Workflowet fejler med *"Pages not enabled"*?**
  - Gå til **Settings → Pages** og sikr dig at **Source** er sat til **GitHub Actions**, og klik derefter **Re-run all jobs** under **Actions**.
- **Vil du bruge dit eget domæne (f.eks. `modubox.ditdomaene.dk`)?**
  - Under **Settings → Pages → Custom domain** indtaster du dit domæne og opretter en `CNAME`-record hos din DNS-udbyder, som peger på `<DIT-BRUGERNAVN>.github.io`.
