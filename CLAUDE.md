# Proiect
PWA în limba română care învață de la zero electricitate, electronică și testare de producție (FCT, MSA, PFMEA, automatizare). Utilizator: un inginer de testare software, începător în electronică, care se pregătește pentru primele luni ca inginer de testare în producție. Termenii tehnici rămân în engleză, cu explicație în română la prima apariție.

# Regula 1: nu inventezi
- Orice afirmație tehnică (definiție, formulă, valoare, prag, procedură, regulă de siguranță) are o sursă din content/sources.json.
- Nu folosi cunoștințele tale ca sursă. Dacă știi ceva, dar nu găsești în sursă, nu scrii.
- Dacă sursa lipsește, adaugi subiectul în content/gaps.md și afișezi în aplicație „Fără sursă verificată”.
- Nu inventezi URL-uri, titluri, autori, numere de pagină sau citate.
- Dacă două surse se contrazic, le arăți pe ambele. Nu alegi tu în tăcere.
- Nu afirmi nimic despre procesele, produsele sau standurile angajatorului. Le formulezi ca întrebări pentru mentor.

# Regula 2: cum arată o afirmație
Fiecare afirmație are: id, textul în română, sourceId, url, secțiunea, quote și checkedAt.
- quote = fragment exact, în limba sursei, de maximum 25 de cuvinte, copiat din textul brut salvat, nu dintr-un rezumat.
- Textul în română spune doar ce susține citatul.
- Pentru formule, quote este propoziția care o introduce, iar câmpul formula o redă exact ca în sursă. Dacă formula este imagine, câmpul needsHumanCheck este true până o compar eu.

# Regula 3: ce nu are nevoie de sursă
- Analogiile, marcate vizibil „Analogie”.
- Exemplele numerice, marcate „Exemplu cu valori alese”. Formula are sursă, iar rezultatul este calculat de cod și acoperit de un test.

# Regula 4: siguranță
- Exercițiile practice folosesc doar baterii sau surse de cel mult 12 V, cu limitare de curent. Aceasta este o limită a proiectului, nu o afirmație tehnică.
- Nu dai niciodată pași de lucru pe rețeaua de 230 V.
- Lecțiile de siguranță afișează: „La locul de muncă urmezi instruirea și procedurile angajatorului. Nu lucrezi pe un stand fără instruire și autorizare.”
- OSHA este o sursă din SUA. Nu prezenta regulile ei ca lege în România.

# Regula 5: drepturi de autor
- Explici cu propriile cuvinte și trimiți la sursă. Nu copiezi paragrafe, figuri sau tabele.
- Textul brut al surselor stă în sources-cache/, care este în .gitignore și nu se publică.

# Regula 6: gata înseamnă verificat
- O lecție este gata doar când npm run verify trece.
- Nu slăbești verificatorul și nu ștergi teste ca să treacă.
- La final raportezi: ce ai făcut, ce nu ai găsit, ce a rămas nesigur.

# Regula 7: confidențialitate
- Nu ceri și nu salvezi informații interne ale angajatorului: scheme, specificații, limite, rezultate de test, numere de serie, coduri de produs, fotografii, nume de colegi sau clienți.
- Dacă lipesc așa ceva din greșeală, mă oprești, nu îl scrii în fișiere și îmi spui să îl elimin.
- Toate exemplele folosesc plăci fictive.


# Regula 8: depozitul este public
- Nu scrii numele angajatorului, ID-ul anunțului de angajare sau alte date despre postul meu în fișiere, commituri ori aplicație. Scrii „angajatorul”.

# Decizii de produs (completează documentul inițial)
- Doar temă deschisă. Nu adaugi mod întunecat.
- Acasă este un feed de carduri: titlu, 2–3 rânduri, schemă, „Mai mult” care deschide explicația pe loc.
- Cardurile urmează ordinea lecțiilor, nu apar la întâmplare. Un card = o singură idee.
- După cel mult 4 carduri urmează o întrebare. Întrebările greșite revin în feed în zilele următoare.
- O sesiune are un final clar („Gata pe azi”). Fără scroll infinit.
- Avertismentele de siguranță se văd întregi, niciodată sub „Mai mult”.
- Preiei doar ideea de feed. Fără logo, culori sau alte elemente de identitate Facebook.

# Găzduire: Vercel
- Site static, rute cu `#`, fără backend. Antetele HTTP și CSP stau în `vercel.json`; testele e2e le aplică și local.
- `sources-cache/` nu ajunge pe Vercel, deci acolo citatele nu pot fi verificate. `npm run verify` rulează local, pe textul brut, și scrie un raport cu amprentele conținutului și ale surselor. Build-ul de pe Vercel pică dacă acel raport lipsește sau nu corespunde conținutului.
- `sources-cache/` nu supraviețuiește unei sesiuni noi în cloud. Se descarcă din nou și se compară amprentele; paginile salvate manual se încarcă din nou de către mine.

# Structură și comenzi
- `content/modules.json`: modulele și titlurile lecțiilor. `content/lessons/<id>.json`: cardurile unei lecții. `content/claims/*.json`: afirmațiile din Regula 2. Schema: `src/content/schema.ts`.
- `content/source-pages.json`: paginile de descărcat. `content/sources.json`: metadatele și starea fiecărei surse. O sursă `propusă` nu se folosește până nu o aprob eu.
- `npm run fetch-sources` descarcă textul brut și notează amprentele în `content/source-fingerprints.json`. Paginile refuzate ajung în `content/blocked.md`; nu le ocoli.
- Textele dintr-un card sunt blocuri: `claim`, `analogy`, `example`, `job` („La job”: legătura cu munca și întrebări pentru mentor, fără numere), `gap` (subiect din `content/gaps.md`, afișat „Fără sursă verificată”), `safety`, `code` sau `placeholder`. Nu există bloc de text liber.
- `npm run check-sources` spune ce pagini-sursă s-au schimbat sau au dispărut și dacă citatele mai sunt acolo; nu modifică nimic.
- `npm run verify` aplică regulile din `src/content/verify.ts` pe textul brut și scrie `content/verify-report.json`. Rulează-l după orice schimbare de conținut și include raportul în commit; altfel build-ul pică.
- La PDF-uri, `section` conține „pagina N”, numărul paginii din fișier. În română scrii 1000, nu 1.000.
- O formulă are cod în `src/formulas.ts` și minimum trei cazuri în `tests/formula-cases.ts`, dintre care unul limită. Exemplele calculate folosesc `claimId`, `inputs` și `{=}`.
- `humanCheckedAt` se completează doar după ce eu confirm că am comparat formula cu imaginea din sursă. Nu îl completezi din proprie inițiativă.
- Calculatoarele și foaia de lucru pentru specificație (`src/spec-check.ts`, nu salvează nimic): calculul în `src/calc.ts`, ecranul în `src/ui/calculators.ts`. Unul fără exemplu publicat cu care să fie comparat afișează „Calculator nevalidat”. Datele simulate vin din `scripts/make-sample-data.mjs`, cu seed fix.
- Exercițiul de depanare (3.6): modelul plăcii fictive în `src/fault-model.ts`, ecranul în `src/ui/fault-finder.ts`. Valorile se calculează, nu se scriu de mână.
- Recapitularea: `content/flashcards.json` spune ce afirmație devine cartonaș și ce parte se ascunde (`formula`, `value` = prag sau valoare, `term`); textul vine mereu din afirmație. Logica este în `src/review.ts`, ecranele în `src/ui/review.ts`. O variantă greșită nu are voie să fie parțial adevărată. O întrebare posibil ambiguă primește `doubt`, cu motivul; nu intră în testul pe modul și blochează publicarea până o confirm eu.
- „Primele 90 de zile”: competențele, propunerea de plan și întrebările pentru mentor stau în `content/plan.json`; logica în `src/plan.ts`, ecranele în `src/ui/plan.ts`, inclusiv exercițiul zilei. O competență fără lecție are un subiect din `content/gaps.md`. Jurnalul stă doar în browser, sub cheia `rewake.90zile.v1`, și nu intră în exportul de progres.
- Simulatoarele (`#/calculator/circuit`, `stand`, `limite`, `masurare`): modelul în `src/sim.ts`, cu seed fix și doar cu formule din `src/formulas.ts`; ecranul în `src/ui/simulators.ts`. Fiecare afișează „Date simulate”, ipotezele și sursele. Ce este ales de noi se scrie ca ipoteză, nu ca afirmație.
- `lab/`: proiect Python separat, cu instrumente simulate; pornirea este în `lab/README.md`. Codul din lecții este bloc `code` cu `file` și `region`, importat din `lab/` între marcajele `# [start:nume]` și `# [stop:nume]`, niciodată scris de mână. După o schimbare în `lab/`: `ruleaza.py --salveaza`, `pytest`, apoi `npm run verify`.
- `npm run dev`, `npm test`, `npm run build` (validează conținutul), `npm run test:e2e` (după build: offline, 360 px, desktop).
- O lecție are `goal` („La final vei ști: …”), cel mult 250 de cuvinte de explicație, un card `exercise` și trei întrebări. Rămâne `draft` („Ciornă” în aplicație) până o confirm eu.
