# Audit al conținutului

Auditor: Claude, 28 decembrie 2026, pe conținutul din `claude/serene-pasteur-krl6dx` (commit `96feb64`). Nimic nu a fost corectat. Singurul fișier scris este acesta.

> **Audit în lucru.** Module terminate: 1. Restul sunt neauditate, nu „corecte”.

## Rezumat

| Modul | Afirmații | SUSȚINUTĂ | PARȚIAL | NESUSȚINUTĂ | NEVERIFICAT |
|---|---:|---:|---:|---:|---:|
| 1. Electricitate și siguranță | 126 | 122 | 4 | 0 | 0 |
| 5. Măsurare capabilă și risc | 117 | neauditat | | | |
| 4. Testare în producție | 82 | neauditat | | | |
| 3. Măsurare și depanare | 92 | neauditat | | | |
| 2. Electronică | 116 | neauditat | | | |
| 6. Automatizarea testelor | 55 | neauditat | | | |
| **Total auditat** | **126** | **122** | **4** | **0** | **0** |

În afara verdictelor pe afirmații: **4** probleme de siguranță și **5** alte probleme în texte, întrebări, cartonașe, scheme și ecrane (grave: 1, medii: 3, mici: 5).

Cum am lucrat: am citit fiecare citat împreună cu aproximativ 260–300 de caractere dinainte și de după el, din textul brut descărcat, și am căutat separat în sursă când contextul nu ajungea. Rezultatul verificatorului automat nu a contat pentru niciun verdict.

## Rularea comenzilor

| Comandă | Rezultat |
|---|---|
| `npm ci` | reușit |
| `npm run fetch-sources` | 26 de surse descărcate, **nicio amprentă schimbată**. 8 refuzate cu 403, deja în `content/blocked.md`: OSHA-EL, ASQ-FMEA, KEY-ICT, GS-FCT, TEK, ASQ-PY, ASQ-8D, KEY-FPY. Nicio afirmație nu le folosește. |
| `npm run verify` | ACCEPTAT: 588 trec, 0 cad; 3 întrebări așteaptă un om (`doubt`) |
| `npm test` | 12 fișiere, 198 de teste trecute |
| `npm run build` | reușit |
| `npm run test:e2e` | 16 scenarii OK, 0 picate |

## Probleme de siguranță

1. **1.2-short-pericol, card 1.2-k-open** (gravă). Singura afirmație despre pericolul scurtcircuitului îl leagă de sursele de tensiune mare. Cine exersează cu baterii înțelege că acolo nu este nicio problemă. Același manual spune altceva: a lega direct polii unei surse „can be quite dangerous” (vol. I, cap. 1), iar scurtcircuitele încălzesc firele și, la o sursă puternică, căldura poate fi „of explosive proportions” (partea despre breadboard).
   - Corectura propusă: adaugă o afirmație din aceste pasaje, vizibilă pe card, nu sub „Mai mult”: scurtcircuitul unei surse sau baterii încălzește firele și poate fi periculos.
2. **1.1-k-30v, titlul „Cât înseamnă «tensiune mică»”** (medie). Titlul transformă pragul de 30 V într-o definiție a tensiunii mici, deci sigure. Sursa îl numește „conservative threshold value for dangerous voltage” și avertizează că și tensiunile mici pot produce arsuri prin bijuterii.
   - Corectura propusă: titlu neutru, de exemplu „De la 30 V în sus, pericol”, plus o afirmație despre arsurile prin inele și brățări la tensiune mică.
3. **1.9-incetineste, card 1.9-k-bratara** (medie). Rezistorul din brățară este explicat doar ca protecție pentru componentă. Sursa dă și motivul de siguranță: dacă persoana atinge accidental o tensiune mare, rezistorul face ca legătura ESD să nu fie cea care o pune în pericol. Lipsește tocmai motivul pentru care nu te legi direct la pământ.
   - Corectura propusă: adaugă afirmația din același paragraf și păstreaz-o vizibilă.
4. **1.1-k-urgenta** (mică). Cardul se oprește la „ajutor medical”. Sursa continuă cu verificarea respirației și a pulsului, resuscitare la nevoie și supravegherea victimei conștiente. Numărul de urgență lipsește și nu are sursă.
   - Corectura propusă: adaugă pașii din sursă; pentru numărul de urgență din România caută o sursă oficială sau trece-l în `gaps.md`.

## Afirmații cu verdict PARȚIAL, NESUSȚINUTĂ sau NEVERIFICAT

### Modulul 1. Electricitate și siguranță

| id | verdict | motiv | corectura propusă |
|---|---|---|---|
| `1.1-un-fir` | PARȚIAL | Sursa pune condiția: oamenii stau de obicei pe pământ când ating firul, iar al doilea punct este pământul. Textul omite ambele lucruri, deci pare că atingerea unui fir ajunge oricum. | „Când circuitul este legat la pământ, iar tu stai pe pământ, atingerea unui singur fir face contact între două puncte: firul și pământul.” |
| `1.2-coulomb` | PARȚIAL | Sursa spune „number of electrons **in an imbalanced state**”. Fără dezechilibru, textul sugerează că orice corp cu mulți electroni are sarcină mare. | „…proporțională cu numărul de electroni aflați în dezechilibru (în plus sau în minus).” |
| `1.2-la-fel` | PARȚIAL | „Single circuit” înseamnă aici circuit cu o singură buclă; sursa o spune explicit în rezumat: „In a single (one loop) circuit”. „Într-un singur circuit” se citește și ca „în orice circuit”, ceea ce este fals pentru ramuri în paralel și contrazice lecția 1.5. | „Într-un circuit cu o singură buclă, curentul este același în orice punct.” |
| `1.6-semn` | PARȚIAL | Textul prezintă minus = iese ca regulă fixă. Sursa spune imediat după citat că alegerea semnului este complet arbitrară, cât timp ești consecvent. | „În exemplul din manual, minus arată că un curent iese. Ce sens primește minus alegi tu, dar păstrezi aceeași alegere peste tot.” |

## Alte probleme: texte, întrebări, cartonașe, scheme, ecrane

### Modulul 1. Electricitate și siguranță

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 1.9, obiectivul lecției | medie | „…de ce o placă atinsă greșit poate trece testul și ceda mai târziu” prezintă defectul latent ca fapt stabilit. ESDA, citată în lecție, îl numește controversat. | „…și ce spun sursele despre plăcile care trec testul și cedează mai târziu.” |
| 1.4-rezistoare.svg și descrierea ei | mică | „Cel mare elimină mai multă căldură” și cele patru valuri roșii arată căldură efectivă. Sursa spune doar că rezistorul mai mare are o putere nominală mai mare; căldura depinde de circuit. | „Cel mare **poate** elimina mai multă căldură”; aceeași schimbare în eticheta din desen. |
| 1.6-k-necunoscuta, titlul „Afli ce nu poți măsura” | mică | Sursa vorbește despre o tensiune necunoscută, nu despre una care nu se poate măsura. | „Afli o tensiune care lipsește”. |
| 1.5-q-paralel | mică | Răspunsul („Scade”) este corect, dar afirmația citată spune doar că totalul este sub fiecare rezistență. Nu spune direct ce se întâmplă când adaugi una. | arată în explicație și formula sau un exemplu calculat cu încă o ramură. |
| 1.9-k-bratara, „La job” | mică | „Folosești doar brățara și punctul de legare indicate de angajator. Nu improvizezi unul.” este o regulă, nu o întrebare pentru mentor. | mută ideea într-un bloc de siguranță aprobat ca regulă a proiectului. |

## Întrebări marcate cu `doubt`

- `1.9-q-latent`: **răspuns corect, se poate confirma**, cu o completare. „Poate avea un defect…” este compatibil cu ambele surse, fiindcă și ESDA spune „may be partially degraded”. Explicația nu arată însă controversa; adaugă `1.9-disputa` la explicație.

## Calcule și scheme

- Am recalculat independent toate cele 40 de exemple numerice din lecții, cu formule scrise separat din surse, fără `src/formulas.ts`. **Diferențe: 0.**
- Modulul 1: am privit toate cele 11 scheme. Corespund textului și sursei, cu excepția `1.4-rezistoare.svg` (vezi mai sus).

## Afirmații SUSȚINUTE

**Modulul 1** (122): `1.1-doua-puncte`, `1.1-pasare`, `1.1-curentul`, `1.1-tensiune-mare`, `1.1-bijuterii`, `1.1-30v`, `1.1-tresarire`, `1.1-umezeala`, `1.1-opreste`, `1.1-zes`, `1.1-toate`, `1.1-arc`, `1.1-lacat`, `1.1-eticheta`, `1.1-verifica`, `1.1-aparat`, `1.1-urgenta`, `1.1-nu-atinge`, `1.1-medic`, `1.2-circuit`, `1.2-intrerupere`, `1.2-curent`, `1.2-amper`, `1.2-tensiune`, `1.2-volti`, `1.2-ohmi`, `1.2-depinde`, `1.2-volt`, `1.2-relativa`, `1.2-ruptura`, `1.2-rezistenta`, `1.2-materiale`, `1.2-open`, `1.2-short`, `1.2-short-pericol`, `1.2-conventional`, `1.2-electroni`, `1.2-la-fel-de-bun`, `1.3-lege`, `1.3-curent`, `1.3-rezistenta`, `1.3-proportional`, `1.3-alta`, `1.3-triunghi`, `1.3-exemplu`, `1.3-kilo`, `1.3-filament`, `1.3-neliniar`, `1.4-ce`, `1.4-formula`, `1.4-impreuna`, `1.4-deschis`, `1.4-dublu`, `1.4-caldura`, `1.4-nominal`, `1.4-sfert`, `1.4-marime`, `1.4-exemplu`, `1.4-ars`, `1.5-serie`, `1.5-paralel`, `1.5-zigzag`, `1.5-dreptunghi`, `1.5-s-curent`, `1.5-s-total`, `1.5-s-tensiune`, `1.5-p-tensiune`, `1.5-p-curent`, `1.5-p-total`, `1.5-greseala`, `1.5-exemplu`, `1.6-kvl`, `1.6-algebrica`, `1.6-bucla`, `1.6-oriunde`, `1.6-orice`, `1.6-necunoscuta`, `1.6-kcl`, `1.6-tevi`, `1.7-ce`, `1.7-formula`, `1.7-mare`, `1.7-raport`, `1.7-pot`, `1.7-mijloc`, `1.7-invers`, `1.7-unu`, `1.7-masura`, `1.8-dc`, `1.8-ac`, `1.8-baterie`, `1.8-sinus`, `1.8-perioada`, `1.8-frecventa`, `1.8-invers`, `1.8-europa`, `1.8-varf`, `1.8-rms`, `1.8-sinusrms`, `1.8-forma`, `1.9-clanta`, `1.9-sarcina`, `1.9-esd`, `1.9-contact`, `1.9-semne`, `1.9-mers`, `1.9-mocheta`, `1.9-100v`, `1.9-atinge`, `1.9-catastrofal`, `1.9-detectat`, `1.9-latent`, `1.9-greu`, `1.9-disputa`, `1.9-nesimtit`, `1.9-luni`, `1.9-bratara`, `1.9-rezistor`, `1.9-incetineste`, `1.9-scaun`, `1.9-ambalaj`, `1.9-punga`

