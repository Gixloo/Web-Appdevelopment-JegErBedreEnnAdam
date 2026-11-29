# Juridiske gjøremål (ikke kode)

Ting som bør avklares av noen med juridisk kompetanse. Appen er i bruk, behandler mulige helseopplysninger
(GDPR art. 9), har et sosialt lag med en egenerklært 16-årsgrense og annonseres aktivt. Ingenting her er
gjort ennå. Eier: Adam.

## 1. Gjennomgang av personvernerklæringen
- `src/features/legal/PrivacyPage.tsx` har kommentaren «Bør gjennomgås av noen med juridisk kompetanse før lansering».
- Få hele erklæringen (norsk og engelsk) lest av en jurist med personvern som felt, særlig:
  - samtykket til kroppsvekt, høyde, fødselsår og kjønn (art. 9 nr. 2 a) og hvordan det trekkes
  - hva som deles i Sosialt (synlighetsnivåene, forslag til private kontoer på 16+, ledertavler)
  - databehandlerne (Supabase, Resend, GitHub Pages) og overføring utenfor EØS
  - feilrapporter og rapporter (se PR for oppgave 3)

## 2. Aldersgrense
- Appen er for 13+, og Sosialt krever en egenerklært bekreftelse på 16+ (`social_profiles.is_16_plus`) for alt annet enn privat konto.
- Avklar om egenerklæring er nok (norsk aldersgrense for samtykke til informasjonssamfunnstjenester er 13 år, men
  helseopplysninger og et sosialt lag kan kreve mer), og om vilkårene bør si noe eksplisitt om mindreårige.

## 3. DPIA og behandlingsprotokoll
- Vurder om en personvernkonsekvensvurdering (DPIA, art. 35) trengs: helseopplysninger + sosial deling + profilering
  (styrkenivå, forslag til folk å følge).
- Lag en enkel protokoll over behandlingsaktiviteter (art. 30): hvilke data, formål, rettslig grunnlag, databehandlere, lagringstid.
- Inngå/aksepter databehandleravtaler (DPA) med Supabase og Resend, og noter dem i protokollen.

## 4. Kontaktadresse for behandlingsansvarlig
- Personvernerklæringen og landingssiden bruker en personlig iCloud-adresse som kontakt.
- Vurder en egen adresse på domenet (f.eks. `personvern@repgrade.app` / `privacy@repgrade.app`), slik at henvendelser
  ikke er knyttet til en privat konto og kan overtas om ansvaret flyttes. (Krever e-postmottak på domenet; Resend sender bare.)

## 5. Annet å nevne for juristen
- Sammenlignende reklame (Hevy, Strong og Lyfto nevnt ved navn i TikTok-reklamen): navnene står som ren tekst, uten logoer, og ingen negative påstander.
- Navnet «Olympia» på toppnivået ligner varemerket «Mr. Olympia» (se tidligere vurdering); vurder å bytte navn.
- Bruk av AI-stemme (ElevenLabs) i reklame: sjekk at abonnementet tillater kommersiell bruk.
