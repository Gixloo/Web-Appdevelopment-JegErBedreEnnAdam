# Bidra til RepGrade / Contributing to RepGrade

RepGrade eies av Adam Sommernes og medeier. Bare Adam fletter inn endringer (merge). Alle andre jobber i sin egen kopi (fork) og sender pull requests.
RepGrade is owned by Adam Sommernes and a co-owner. Only Adam merges changes; everyone else works in their own fork and opens pull requests.

## Grenene / The branches
| Gren / Branch | Hva / What |
|---|---|
| `developing` | Her havner alle endringer først. **Send pull requests hit.** / All changes land here first. **Send pull requests here.** |
| `claude/practical-babbage-919na2` (main) | Det som er live på repgrade.app. Bare Adam flytter testede endringer fra `developing` hit. / What is live; only Adam moves tested changes here from `developing`. |
| `stable` | En fryst kopi av en versjon som virker, til nødstilfeller. Røres ikke. / A frozen copy of a working version for emergencies. Do not touch. |

## Første gang / First time
1. Fork repoet på GitHub (knappen «Fork» oppe til høyre) / Fork the repo on GitHub.
2. Klon forken din / Clone your fork:
   ```bash
   git clone https://github.com/<ditt-brukernavn>/Web-Appdevelopment.git
   cd Web-Appdevelopment/gym-logger
   npm install
   ```
3. Legg til Adams repo som «upstream», så du kan hente det nyeste / Add Adam's repo as upstream:
   ```bash
   git remote add upstream https://github.com/adamsommernes-pixel/Web-Appdevelopment.git
   ```
4. Start appen / Run the app: `npm run dev`. Uten Supabase-nøkler kjører appen med lokal konto (alt lagres i nettleseren), så du trenger ingen hemmeligheter.
   Without Supabase keys the app runs with a local account (everything stays in the browser), so you need no secrets.

## Hver endring / Every change
1. Hent det nyeste / Get the latest:
   ```bash
   git fetch upstream
   git checkout -b min-endring upstream/developing
   ```
2. Gjør endringen, og kjør / Make the change, then run: `npm test`, `npm run lint`, `npm run format:check`, og `npm run build && npm run e2e` hvis appen er endret.
3. Push til forken din og åpne en pull request mot **`developing`** i Adams repo (velg den som «base» på GitHub). Fyll ut malen.
   Push to your fork and open a pull request against **`developing`** in Adam's repo (pick it as the base on GitHub).
4. Adam ser over og fletter inn i `developing`. Ingenting går live da. Når Adam har testet `developing`, flytter han det til main, og først da publiseres nettsiden.
   Adam reviews and merges into `developing`; nothing goes live then. When Adam has tested `developing`, he moves it to main, and only then does the website deploy.

## Regler / Rules
- Appen er i bruk av ekte brukere. Ikke ødelegg lokale data eller synken; nye felt trenger en migrasjon først.
  Real people use the app. Don't break local data or sync; new fields need a migration first.
- Databaseendringer: ny nummerert fil i `gym-logger/supabase/migrations/`, så `node scripts/make-setup-sql.mjs`. Aldri endre en migrasjon som er kjørt. Adam kjører migrasjoner i produksjon.
  Database changes: a new numbered migration file, never edit an applied one. Adam runs migrations in production.
- Endringer brukerne merker: øk versjonen i `gym-logger/package.json` og skriv punktene i `gym-logger/public/whats-new.json` («Nytt i denne versjonen»), på norsk og engelsk.
  User-visible changes: bump the version in `gym-logger/package.json` and add the points to `gym-logger/public/whats-new.json`, in Norwegian and English.
- Tekst i appen på norsk og engelsk med `t('norsk', 'English')`. Commit-meldinger på engelsk.
  App text in Norwegian and English with `t()`. Commit messages in English.
- Aldri legg nøkler eller passord i koden. Ikke send treningsdata, kroppsvekt eller kosthold til feilrapporter eller analyse.
  Never commit keys or passwords. Never send training, bodyweight or diet data to error reports or analytics.
- Spør Adam før nye tredjepartstjenester, endringer i personvernerklæringen, eller sletting av databasekolonner.
  Ask Adam before adding third-party services, changing the privacy policy, or dropping database columns.
