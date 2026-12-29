# Dart 27 – noter til Claude

- App til VM i dart 2027 (11. dec. 2026 – 3. jan. 2027), fra ottendedelsfinalerne: kampe, Claudes forudsigelser, spillerprofiler og et tippespil mod hinanden. Samme stak og opbygning som 2v2 (`ktroelsen/2v2` er skabelonen) – kig dér, når noget fælles mangler.
- Backend: `dotnet build -c Release -warnaserror` og `dotnet test`. Frontend: `npm --prefix web run lint`, `npm --prefix web test`, `npm --prefix web run build`. Script: `node --test scripts/predict.test.mjs`. CI kører det hele.
- Kør lokalt: API på http://localhost:5327 (admin-kode `1234`), web på http://localhost:5227 (proxier `/api`).
- UI-tekster er på dansk; kode og kommentarer på engelsk. Ruter: `/`, `/kamp/:id`, `/traeet`, `/stilling`, `/spillere`, `/spiller/:id`, `/admin`.
- Ingen database: alt er `App_Data/game.json` (`JsonDoc<GameDoc>`), billeder i `App_Data/images`. `Version` tælles op ved ændringer; ETag på `GET /api/state` er version + antal låste kampe + navn, fordi andres gæt først vises, når kampen låser (`Views.State`).
- Lodtrækningen er fast: `Draw` har kamp-id'erne `r32-1` (van Gerwen–Joyce, ikke med i træet), `r16-1..8`, `qf-1..4`, `sf-1..2`, `f-1` og flytter vindere videre (`Advance`). `Rules` er det eneste sted, der kender låsning og point. Gæt låser ved kampens forventede start (`Draw.StartOf`: 15 min. inde i sessionen, derefter 90 min. pr. kamp) eller når der er sæt på tavlen; træet ved `Draw.BracketLock`.
- Resultater: `Sync` henter Wikipedias artikel hvert 3. minut (`Wiki.Parse`). Et resultat tastet af admin (`Manual`) røres ikke. `Seed/schedule.txt` er startdata og testdata (Wikipedia, CC BY-SA).
- **Claude kører kun, når nogen trykker på knappen** – læg aldrig `schedule` på `predict.yml`. Knappen (kun admin) starter workflowet med `DISPATCH_TOKEN`, eller åbner GitHubs side, hvis den mangler. `scripts/predict.mjs` henter `/api/public/context` (kun turneringsdata, aldrig navne eller gæt), skriver opgaven, tjekker svaret og fletter det ind i `data/analysis.json`, som appen selv henter fra GitHub (repoet skal være offentligt). `data/**` udløser hverken CI eller deploy.
- "Claude" er en spiller i stillingen; hans gæt laves af forudsigelsen, og kun hvis den er fra før låsningen.
- Typerne i `web/src/api.ts` er en håndskrevet spejling af `Models.cs` og `Views.cs`.
- Farver er tokens i `web/src/index.css`; brug aldrig faste farver i komponenter. Bump `CACHE` i `web/public/sw.js`, når shell-filerne ændres.
- Hosting: Simply (IIS, self-contained win-x86) på dart27.kaspert.dk med Web Deploy – se `docs/simply-deploy.md`. Sync sletter alt på sitet undtagen `App_Data`, `logs` og `.well-known`. Ret aldrig `SITE`, uden at brugeren bekræfter det, og brug aldrig FTP.
- Hemmeligheder kommer fra GitHub Secrets (environment `Production`). Repoet er offentligt: aldrig koder, nøgler eller private navne i det.
