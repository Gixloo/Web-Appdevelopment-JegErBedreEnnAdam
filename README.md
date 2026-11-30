# RepGrade

Treningsdagbok som måler styrken din, med valgfri kaloridagbok og sosiale funksjoner. Live på [repgrade.app](https://repgrade.app).
A training log that measures your strength, with an optional calorie diary and social features.

- Appen / The app: [`gym-logger/`](gym-logger/README.md)
- Bidra / Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md)

## Grener og regler / Branches and rules

> **Ingen endrer kode direkte på main. Aldri.** Main (`claude/practical-babbage-919na2`) er det som er live på repgrade.app, og får bare endringer ved at Adam fletter inn en testet pull request fra `developing`.
> **Nobody changes code directly on main. Ever.** Main is what is live on repgrade.app and only changes when Adam merges a tested pull request from `developing`.

| Gren / Branch | Hva / What | Hvem / Who |
|---|---|---|
| `developing` | Alt arbeid havner her først, via pull requests. / All work lands here first, via pull requests. | Alle sender PR hit; bare Adam fletter inn. / Everyone opens PRs here; only Adam merges. |
| `claude/practical-babbage-919na2` (main) | Live versjon. Publiseres automatisk. / The live version; deploys automatically. | Bare Adam, bare ved å flette `developing` → main etter testing. / Only Adam, only by merging `developing` → main after testing. |
| `stable` | Fryst kopi av en versjon som virker, til nødstilfeller. / Frozen copy of a working version, for emergencies. | Røres ikke. / Do not touch. |

Slik jobber du / How to work:
1. Lag en egen gren fra `developing` (eller en fork). / Make your own branch from `developing` (or a fork).
2. Gjør endringen og kjør testene (se `CONTRIBUTING.md`). / Make the change and run the tests.
3. Åpne en pull request mot **`developing`**. Aldri mot main. / Open a pull request against **`developing`**, never main.
4. Adam tester `developing` og flytter den til main når den er klar. / Adam tests `developing` and moves it to main when ready.
