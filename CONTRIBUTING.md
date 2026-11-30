# Bidra til RepGrade / Contributing to RepGrade

RepGrade eies av Adam Sommernes og medeier. Bare Adam fletter inn endringer (merge). Alle andre jobber i sin egen kopi (fork) og sender pull requests.
RepGrade is owned by Adam Sommernes and a co-owner. Only Adam merges changes; everyone else works in their own fork and opens pull requests.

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
   git checkout -b min-endring upstream/claude/practical-babbage-919na2
   ```
2. Gjør endringen, og kjør / Make the change, then run: `npm test`, `npm run lint`, `npm run format:check`, og `npm run build && npm run e2e` hvis appen er endret.
3. Push til forken din og åpne en pull request mot `claude/practical-babbage-919na2` i Adams repo. Fyll ut malen.
   Push to your fork and open a pull request against `claude/practical-babbage-919na2` in Adam's repo.
4. Adam ser over og fletter inn. Når den er flettet inn, publiseres nettsiden automatisk.
   Adam reviews and merges. Once merged, the website deploys automatically.

## Regler / Rules
- Appen er i bruk av ekte brukere. Ikke ødelegg lokale data eller synken; nye felt trenger en migrasjon først.
  Real people use the app. Don't break local data or sync; new fields need a migration first.
- Databaseendringer: ny nummerert fil i `gym-logger/supabase/migrations/`, så `node scripts/make-setup-sql.mjs`. Aldri endre en migrasjon som er kjørt. Adam kjører migrasjoner i produksjon.
  Database changes: a new numbered migration file, never edit an applied one. Adam runs migrations in production.
- Tekst i appen på norsk og engelsk med `t('norsk', 'English')`. Commit-meldinger på engelsk.
  App text in Norwegian and English with `t()`. Commit messages in English.
- Aldri legg nøkler eller passord i koden. Ikke send treningsdata, kroppsvekt eller kosthold til feilrapporter eller analyse.
  Never commit keys or passwords. Never send training, bodyweight or diet data to error reports or analytics.
- Spør Adam før nye tredjepartstjenester, endringer i personvernerklæringen, eller sletting av databasekolonner.
  Ask Adam before adding third-party services, changing the privacy policy, or dropping database columns.
