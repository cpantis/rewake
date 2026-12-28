# Audit al conținutului

Auditor: Claude, 28 decembrie 2026, pe conținutul din `claude/serene-pasteur-krl6dx` (commit `96feb64`). În timpul auditului nu s-a corectat nimic. Verdictele și cifrele de mai jos descriu conținutul de atunci.

## Corecturi făcute după audit

La cererea proprietarului au fost corectate cele 5 probleme grave. Restul sunt neatinse.

- **2.3**: card nou, „Montat invers, poate exploda”, cu `2.3-invers-6v` și `2.3-explodeaza`; întrebarea `2.3-q-invers` are alt răspuns corect.
- **1.1 și 3.1**: `1.1-acdc` și `1.1-perechi`, la vedere pe cardurile `1.1-k-verifica` și `3.1-k-mod`.
- **3.2**: `1.1-opreste` și `3.5-scanteie`, la vedere pe cardul `3.2-k-serie`.
- **1.2**: card nou despre scurtcircuit, cu `1.2-short-cald` și `1.2-short-sursa`.
- **5.8**: sensul notei D apare „Fără sursă verificată” pe cardurile `5.8-k-sod` și `5.8-k-rpn` și este în `gaps.md`.

Cele 6 afirmații noi au fost scrise de același auditor, deci nu au trecut printr-un audit separat.

## Rezumat

| Modul | Afirmații | SUSȚINUTĂ | PARȚIAL | NESUSȚINUTĂ | NEVERIFICAT |
|---|---:|---:|---:|---:|---:|
| 1. Electricitate și siguranță | 126 | 122 | 4 | 0 | 0 |
| 5. Măsurare capabilă și risc | 117 | 114 | 3 | 0 | 0 |
| 4. Testare în producție | 82 | 77 | 5 | 0 | 0 |
| 3. Măsurare și depanare | 92 | 91 | 1 | 0 | 0 |
| 2. Electronică | 116 | 111 | 5 | 0 | 0 |
| 6. Automatizarea testelor | 55 | 55 | 0 | 0 | 0 |
| **Total auditat** | **588** | **570** | **18** | **0** | **0** |

În afara verdictelor pe afirmații: **10** probleme de siguranță și **45** alte probleme în texte, întrebări, cartonașe, scheme și ecrane (grave: 5, medii: 16, mici: 34).

Cele mai grave probleme:

1. **Condensatorul electrolitic montat invers** (2.3): lecția spune că „se poate distruge”; sursa spune că explodează, chiar la 6 V.
2. **Verificarea lipsei tensiunii** (1.1, 3.1): lipsește regula din sursă de a măsura și pe AC, și pe DC.
3. **Ampermetrul în serie** (3.2): cititorul învață să rupă circuitul, fără „oprește întâi alimentarea”.
4. **Scurtcircuitul** (1.2): pericolul este limitat la sursele de tensiune mare.
5. **PFMEA** (5.8): nota D este explicată ca șansă de a fi prins, apoi înmulțită în RPN, fără avertisment despre sensul scalei.

Niciuna nu este un citat inventat. Problema tipică este un text care pierde o condiție sau un avertisment aflat lângă citat.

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
5. **3.2-rupi, card 3.2-k-serie** (gravă). Cititorul învață să întrerupă circuitul și să lege ampermetrul, dar lecția nu spune nicăieri să oprească întâi alimentarea. Sursa face demonstrația pe o baterie de 9 V și avertizează că la circuite mai puternice este periculos: chiar la tensiune mică, curentul poate produce o scânteie care rănește. Avertismentul apare abia în lecția 3.5.
   - Corectura propusă: pune `1.1-opreste` și `3.5-scanteie` pe același card, vizibile, înainte de „Întrerupi circuitul”.
6. **3.1-mod, card 3.1-k-mod și 1.1-k-verifica** (gravă). Lecția spune că pe AC nu se vede DC și invers, dar omite concluzia de siguranță din aceeași sursă: când verifici dacă un circuit are tensiune periculoasă, măsori **și pe AC, și pe DC**, între toate perechile de conductoare și față de pământ. Fără ea, un afișaj de 0 V pare dovadă că circuitul este oprit.
   - Corectura propusă: adaugă o afirmație din „Remember to always check for both AC and DC voltage…”, vizibilă în 1.1 și 3.1.
7. **2.3-invers, cardul 2.3-k-limite, întrebarea 2.3-q-invers** (gravă). Lecția spune doar că un condensator electrolitic montat invers „se poate distruge”. Sursa avertizează în alte capitole că **explodează**: „they typically explode, spewing caustic chemicals”, chiar la o sursă de numai 6 V, deci în limita de 12 V a proiectului. Cititorul înțelege că riscă o piesă, nu ochii.
   - Corectura propusă: adaugă o afirmație din LIEC, volumul VI (capitolul despre circuite de curent continuu), vizibilă pe cardul despre polaritate. Schimbă răspunsul corect în „Poate exploda”.
8. **2.5-k-test, 2.6-k-test** (medie). Cardurile „Cum o verifici” și „Cum îl verifici” trimit la ohmmetru și la „diode check” fără să repete că circuitul trebuie oprit și componenta scoasă. Regula apare doar în 2.2 (`2.2-oprit`, `2.2-placa`).
   - Corectura propusă: adaugă `2.2-oprit` și `2.2-placa` la vedere pe ambele carduri.
9. **2.4-k-salt, 2.4-e-neon** (medie). Exemplul arată că o baterie de 6 V și o bobină trec de 70 V. Lecția nu spune că vârful poate atinge și omul care ține firele, iar limita de 12 V a proiectului dă aici o siguranță falsă.
   - Corectura propusă: scrie la vedere „Doar pe hârtie: nu construi circuitul”. Riscul pentru om cere o afirmație cu sursă sau un subiect în `gaps.md`.
10. **6.5-neintrat, 6.5-e-ordine, cardul „Atenție la pregătire”** (medie). Exercițiul pune „pornește alimentarea” în setup și „oprește alimentarea” în teardown. Tot lecția spune că, dacă pică setup-ul, teardown-ul este sărit. Urmarea nu este spusă: placa poate rămâne alimentată. La fel în `lab/placa.py`, unde `tearDown()` închide doar conexiunea, nu și sursa.
   - Corectura propusă: spune urmarea la vedere și arată oprirea sursei în `tearDown()` al plug-ului. Adaugă că oprirea din program nu ține loc de siguranța standului: întrebare pentru mentor.

## Afirmații cu verdict PARȚIAL, NESUSȚINUTĂ sau NEVERIFICAT

### Modulul 1. Electricitate și siguranță

| id | verdict | motiv | corectura propusă |
|---|---|---|---|
| `1.1-un-fir` | PARȚIAL | Sursa pune condiția: oamenii stau de obicei pe pământ când ating firul, iar al doilea punct este pământul. Textul omite ambele lucruri, deci pare că atingerea unui fir ajunge oricum. | „Când circuitul este legat la pământ, iar tu stai pe pământ, atingerea unui singur fir face contact între două puncte: firul și pământul.” |
| `1.2-coulomb` | PARȚIAL | Sursa spune „number of electrons **in an imbalanced state**”. Fără dezechilibru, textul sugerează că orice corp cu mulți electroni are sarcină mare. | „…proporțională cu numărul de electroni aflați în dezechilibru (în plus sau în minus).” |
| `1.2-la-fel` | PARȚIAL | „Single circuit” înseamnă aici circuit cu o singură buclă; sursa o spune explicit în rezumat: „In a single (one loop) circuit”. „Într-un singur circuit” se citește și ca „în orice circuit”, ceea ce este fals pentru ramuri în paralel și contrazice lecția 1.5. | „Într-un circuit cu o singură buclă, curentul este același în orice punct.” |
| `1.6-semn` | PARȚIAL | Textul prezintă minus = iese ca regulă fixă. Sursa spune imediat după citat că alegerea semnului este complet arbitrară, cât timp ești consecvent. | „În exemplul din manual, minus arată că un curent iese. Ce sens primește minus alegi tu, dar păstrezi aceeași alegere peste tot.” |

### Modulul 5. Măsurare capabilă și risc

| id | verdict | motiv | corectura propusă |
|---|---|---|---|
| `5.7-ref` | PARȚIAL | Sursa vorbește doar despre „golden unit”. Expresia „Golden Sample” nu apare în niciun text descărcat, deci echivalarea ei cu „golden unit” nu are sursă. În plus, „unit” a devenit „placă”. | „Un golden unit este o unitate de referință pentru dezvoltarea și depanarea testelor.” Pentru „Golden Sample” caută o sursă sau trece echivalarea în `gaps.md`. |
| `5.9-cheie` | PARȚIAL | Ghidul DoD pune piesele cu cheie la „ușurarea asamblării”, imediat după punctul despre Poka-Yoke, nu ca exemplu de Poka-Yoke. Textul o prezintă drept exemplu al definiției. | „Ghidul DoD recomandă piese cu cheie, care se montează doar într-o anumită poziție.” Legătura cu Poka-Yoke se face prin definiție, nu prin „Exemplu:”. |
| `5.9-simetrie` | PARȚIAL | „Alt exemplu” o prezintă ca Poka-Yoke. În sursă este o recomandare separată, pentru inspecție mai ușoară, și are condiția „where possible”. O orientare uniformă nu face greșeala imposibilă. | „Unde se poate, componentele se orientează cu pinul 1 sau polaritatea în aceeași direcție, ca inspecția să fie mai ușoară.” |

### Modulul 4. Testare în producție

| id | verdict | motiv | corectura propusă |
|---|---|---|---|
| `4.1-optional` | PARȚIAL | În sursă, fraza descrie doar asamblarea capsulelor flip chip BGA de la Texas Instruments. Textul o prezintă ca regulă pentru orice linie. | „Pentru capsulele flip chip BGA, Texas Instruments consideră opționale inspecția pastei, curățarea și inspecția cu raze X; depind de materiale și de proces.” |
| `4.7-spec` | PARȚIAL | Sursa începe cu „**Usually**, measurements are declared along with a specification”. Textul spune „Fiecare măsurătoare”. În OpenHTF există și măsurători fără specificație. | „De obicei, o măsurătoare vine cu o specificație, care spune ce valoare înseamnă PASS.” |
| `4.8-fail` | PARȚIAL | Este comportamentul unui program, OpenHTF. Textul îl prezintă ca regulă generală a testelor, fără să numească sursa. Titlul cardului și întrebarea `4.8-q-fail` moștenesc problema. | „În OpenHTF, dacă o singură măsurătoare iese din specificație, tot testul este FAIL.” Pentru standul real: întrebare pentru mentor. |
| `4.9-pas75` | PARȚIAL | Sursa spune că nu mai este nevoie de ghidarea **receptaculelor** („additional guidance of receptacles”). Textul spune „nicio ghidare”, deși aceeași pagină cere placă de ghidare pentru punctele de 0,4–0,5 mm, indiferent de pas. | „De la 75 mil (1,91 mm) în sus, contactarea obișnuită este posibilă fără ghidare suplimentară pentru receptacule.” |
| `4.12-instabil` | PARȚIAL | Citatul este un punct dintr-o listă de simptome ale unei firme fără lucru standardizat („timpii sunt inegali **și** supraveghetorii nu pot spune…”). Textul îl transformă într-o regulă cauzală și adaugă „mult”. | „Printre semnele că lipsește lucrul standardizat: timpii de ciclu sunt inegali, iar supraveghetorii nu pot spune dacă procesul merge normal.” |

### Modulul 3. Măsurare și depanare

| id | verdict | motiv | corectura propusă |
|---|---|---|---|
| `3.4-banda` | PARȚIAL | Pragul „cel puțin cât a semnalului” se referă la banda **reală**. Fraza următoare din sursă spune că aparatele sunt specificate de obicei la −3 dB și că atunci ai nevoie de cel puțin **de 10 ori** banda semnalului. Cu pragul din text, comparat cu cifra de pe aparat, cititorul alege o bandă prea mică. | „Banda reală a osciloscopului și a sondelor trebuie să fie cel puțin cât a semnalului. Dacă banda este dată la −3 dB, cum se întâmplă de obicei, TI recomandă cel puțin de 10 ori banda semnalului.” |

### Modulul 2. Electronică

| id | verdict | motiv | corectura propusă |
|---|---|---|---|
| `2.1-litere` | PARȚIAL | Sursa dă doar trei exemple: R, C și Q. Textul adaugă regula „Fiecare tip de componentă are o literă”, pe care citatul nu o spune. | „Literele standard din scheme: R pentru rezistor, C pentru condensator, Q pentru tranzistor.” |
| `2.1-bobine` | PARȚIAL | Sursa spune doar că pe placa din fotografie două bobine sunt marcate L1 și L2. „Bobinele se notează cu L” este o generalizare a exemplului. | „Pe o placă din manual, bobinele sunt marcate L1 și L2.” Regula generală cere altă sursă. |
| `2.3-leak` | PARȚIAL | Sursa vorbește despre un condensator lăsat neatins („left untouched”). „Își pierde sarcina **doar** treptat, prin scurgeri interne” nu este adevărat pentru unul legat la un circuit: aceeași pagină spune că dă curent circuitului. | „Un condensator lăsat neatins își pierde sarcina treptat, prin scurgeri interne.” |
| `2.6-ce` | PARȚIAL | Sursa vorbește despre tranzistorul **bipolar**. Același manual descrie și tranzistoare cu efect de câmp (JFET, IGFET/MOSFET), comandate prin tensiune. Lecția 2.6 nu spune nicăieri „bipolar”, deci cititorul va aplica regula la orice tranzistor. `2.6-baza` are aceeași limită: JFET-ul conduce fără tensiune de comandă. | „Tranzistorul bipolar (bipolar junction transistor) lasă un curent mic să controleze un curent mai mare.” Adaugă pe primul card că există și tranzistoare comandate prin tensiune. |
| `2.7-castig` | PARȚIAL | Formula este doar pentru amplificatorul neinversor cu reacție negativă. Textul („Rezistoarele dau câștigul”) nu spune nici condiția, nici care rezistor este R1 și care R2. Pentru amplificatorul inversor, sursa dă altă formulă, imediat după. | „La amplificatorul neinversor, câștigul în tensiune se află din cele două rezistoare ale divizorului.” Adaugă o schemă cu R1 și R2. |

### Modulul 6. Automatizarea testelor

Niciuna.

## Alte probleme: texte, întrebări, cartonașe, scheme, ecrane

### Modulul 1. Electricitate și siguranță

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 1.9, obiectivul lecției | medie | „…de ce o placă atinsă greșit poate trece testul și ceda mai târziu” prezintă defectul latent ca fapt stabilit. ESDA, citată în lecție, îl numește controversat. | „…și ce spun sursele despre plăcile care trec testul și cedează mai târziu.” |
| 1.4-rezistoare.svg și descrierea ei | mică | „Cel mare elimină mai multă căldură” și cele patru valuri roșii arată căldură efectivă. Sursa spune doar că rezistorul mai mare are o putere nominală mai mare; căldura depinde de circuit. | „Cel mare **poate** elimina mai multă căldură”; aceeași schimbare în eticheta din desen. |
| 1.6-k-necunoscuta, titlul „Afli ce nu poți măsura” | mică | Sursa vorbește despre o tensiune necunoscută, nu despre una care nu se poate măsura. | „Afli o tensiune care lipsește”. |
| 1.5-q-paralel | mică | Răspunsul („Scade”) este corect, dar afirmația citată spune doar că totalul este sub fiecare rezistență. Nu spune direct ce se întâmplă când adaugi una. | arată în explicație și formula sau un exemplu calculat cu încă o ramură. |
| 1.9-k-bratara, „La job” | mică | „Folosești doar brățara și punctul de legare indicate de angajator. Nu improvizezi unul.” este o regulă, nu o întrebare pentru mentor. | mută ideea într-un bloc de siguranță aprobat ca regulă a proiectului. |

### Modulul 5. Măsurare capabilă și risc

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 5.8-k-sod, 5.8-k-rpn, 5.8-d | gravă | D este definit ca șansa ca defectul **să fie prins** (așa scrie în ghidul DoD), iar apoi intră direct în S × O × D. Citit așa, un defect ușor de prins ar mări RPN-ul, adică riscul. Nicio sursă descărcată nu spune sensul scalei de notare pentru D, iar cardul nu avertizează. | lângă `5.8-d`, vizibil: „Fără sursă verificată: dacă nota mare la D înseamnă ușor sau greu de prins. Întreabă mentorul înainte să calculezi.” Caută o sursă pentru sensul scalei. |
| 5.1, obiectivul lecției | medie | „…strică **orice** decizie PASS sau FAIL” este absolut. Sursele spun că riscul crește și că nu te poți baza pe aparat, nu că orice decizie este greșită. | „…de ce un aparat nesigur poate duce la decizii PASS sau FAIL greșite.” |
| 5.1-e-retest, rezolvarea | medie | O placă pică, apoi trece. Rezolvarea citează doar false reject și reparații inutile. Celălalt risc, false accept, lipsește, deși cerința întreabă „ce risc apare”. | adaugă `5.1-accept` și `5.1-client` în rezolvare. |
| 5.10-dece.svg | mică | Schema arată trei întrebări „de ce?”, sub o metodă definită cu cinci și lângă un exemplu cu cinci. | desenează cinci pași sau scrie în schemă „variantă scurtată”. |
| 5.6-lant.svg | mică | Verigile „etalon național”, „laborator”, „multimetrul de pe stand” nu apar în citat, care vorbește doar de o referință și un lanț neîntrerupt. NIST spune „typically national or international standards”. | marchează schema „Exemplu de lanț” sau leag-o de citatul despre etaloane naționale ori internaționale. |
| 5.9-cheie.svg, descrierea | mică | Descrierea spune „Rotit, nu intră”, dar desenul nu arată conectorul rotit. | scoate propoziția sau desenează și varianta rotită. |
| 5.9-e-idee | mică | Cerința întreabă „Care este mai puternică?”. Rezolvarea nu conține o afirmație care compară cele două soluții. | reformulează: „Care împiedică greșeala și care doar o semnalează?” |
| 5.5-k-cifre, analogia | mică | „Un număr afișat cu multe zecimale nu este mai exact…” nu este o analogie, ci chiar afirmația tehnică, reformulată. | înlocuiește cu o comparație reală sau scoate blocul. |
| 5.7-e-decizie | mică | Cerința cere ordinea verificărilor. Rezolvarea nu dă nicio ordine, iar sursa nu o susține. | cere doar o listă de cauze posibile. |
| 5.12-q-gol | mică | „…iar media scade” este adevărat doar dacă media este pozitivă. Citatul spune doar că zerourile sunt incluse. | precizează în enunț „tensiuni pozitive”. |

### Modulul 4. Testare în producție

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 4.3 și 4.5, toate cardurile bazate pe TI-BSCAN | medie | Avertismentul că documentul este vechi apare doar în lecția 4.6, sub „Mai mult”. În 4.3 și 4.5, afirmații ca „acele sunt mai greu de făcut și mai scumpe” sunt la prezent, fără an. | arată anul sursei pe primul card din 4.3 și 4.5, vizibil. |
| 4.9, cardurile „Ținta”, „Distanța dintre puncte”, „Loc liber lângă componente” | medie | Pragurile de 0,6 mm, 50 mil, 1 mm și 2 mm sunt date fără să se spună că sunt recomandările INGUN. Precizarea apare o singură dată, sub „Mai mult”, pe primul card. | adaugă „INGUN recomandă” în fiecare afirmație cu prag sau mută precizarea la vedere. |
| 4.6-an | mică | Documentul din august 1996 retipărește o lucrare prezentată în octombrie–noiembrie 1994, scris pe aceeași pagină. Comparația este deci cu doi ani mai veche decât se spune. | „…dintr-un document din 1996, care retipărește o lucrare din 1994.” |
| 4.6-tabel.svg, descrierea | mică | Descrierea spune că limita FCT este izolarea defectului. În imagine, la „Limită” scrie „test tot mai lung și mai greu”. Afirmația `4.5-greu`, pe care se sprijină rândul, nu este legată de schemă. | aliniază descrierea cu imaginea și adaugă `4.5-greu` la afirmațiile schemei. |
| 4.1-e-ordine | mică | Cerința întreabă ce se întâmplă dacă pasta lipsește de pe un pad. Rezolvarea nu răspunde. | scoate a doua cerință sau adaugă o afirmație cu sursă. |
| 4.3-cuie.svg | mică | „Ace cu arc”: în afirmațiile cardului și în citatele lor apar doar „probes” și „nails”, fără arc. | „Ace care ating placa de jos”, sau o afirmație cu sursă despre arc. |

### Modulul 3. Măsurare și depanare

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 3.5, afirmațiile despre CV și CC | mică | Provin din manualul unui singur model (Tektronix 2260B). Doar `3.5-trebuie` spune asta; restul sunt formulate general. | spune pe primul card că descrierea vine din manualul acelui model. |
| 3.5-k-protectii | mică | OCP și limita CC apar una lângă alta, fără diferența dintre ele. Cititorul le poate lua drept același lucru. | adaugă din manual că la declanșarea protecției ieșirea se oprește, dacă textul sursei o susține. |

### Modulul 2. Electronică

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 2.5-k-led și obiectivul 2.5 | mică | „LED-ul cere un rezistor” este fără condiție. Sursa o cere când tensiunea sursei este mai mare decât cea a LED-ului; condiția apare în text, nu și în titlu. | „De ce pui un rezistor lângă LED”. |
| 2.8-ttl, 2.8-incert | mică | Pragurile sunt corecte pentru porțile TTL din sursă, alimentate la 5 V. Alimentarea este spusă la CMOS, dar nu și la TTL. | „La TTL alimentat cu 5 V, …” |
| 2.7-e-castig | mică | Cerința „verifică dacă ieșirea ar depăși alimentarea” nu are date: nici tensiunea de intrare, nici alimentarea. Rezolvarea nu răspunde. | dă valori alese pentru intrare și alimentare sau scoate cerința. |
| 2.7-k-ce, analogia | mică | „Un arbitru care nu notează scorul, ci doar cine conduce” descrie comparatorul, nu amplificarea diferenței. Contrazice ușor afirmația de deasupra. | mut-o pe cardul despre comparator. |
| 2.2-k-ce, 2.3-k-ce, titlurile | mică | „O frână cu valoare cunoscută” și „Un mic rezervor” sunt analogii fără marcajul „Analogie”. | titluri descriptive: „Rezistență cu valoare cunoscută”, „Păstrează energie”. |
| 2.2-q-placa | mică | Întrebarea spune că valoarea citită pare mai **mică**. Afirmația citată spune doar că legăturile în paralel „schimbă” valoarea. | adaugă la explicație `1.5-p-total` (paralelul este mai mic decât oricare rezistență). |

### Modulul 6. Automatizarea testelor

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| 6.7-k-fail, titlul „FAIL: valoarea există” | medie | Fals pentru OpenHTF. O măsurătoare rămasă fără valoare (UNSET) face faza și testul FAIL, în configurația implicită. Am văzut asta în codul bibliotecii instalate pentru laborator (`test_state.py`, opțiunea `allow_unset_measurements`); și textul brut descărcat o sugerează. | titlu: „FAIL: o măsurătoare nu a trecut”. Adaugă o afirmație despre UNSET, din `test_state.py`, după ce aprobi fișierul ca pagină de sursă. |
| 6.4-k-unset, 6.4-q-unset | medie | Lecția se oprește la „apare UNSET”, iar varianta FAIL este notată greșită. La nivel de măsurătoare este corect, dar testul întreg iese FAIL. Varianta greșită este deci parțial adevărată. | întreabă explicit „Ce rezultat are **măsurătoarea**?” și spune în explicație ce se întâmplă cu testul. |
| 6.7, obiectivul, 6.7-k-trei, 6.7-ramuri.svg, 6.7-e-clasifica | medie | Împărțirea „produs, stand, limită” și regulile „timeout la toate plăcile → standul”, „multe plăci bune aproape de limită → limita” nu au sursă. Schema trimite la `6.7-eroare`, care vorbește despre excepții. | adaugă o sursă sau marchează împărțirea ca alegere a proiectului și subiect în `gaps.md`. Leagă schema de afirmațiile potrivite. |
| 6.5, obiectivul | mică | „Cum te asiguri că partea de încheiere rulează” promite mai mult decât sursa („to **better** guarantee”) și decât `6.5-neintrat`. | „…și când rulează partea de încheiere.” |
| 6.2-k-scpi | mică | SCPI apare fără nicio explicație, deși regula proiectului cere una la prima apariție. | explică termenul dintr-o sursă sau adaugă subiectul în `gaps.md`. |
| 6.7-repornire | mică | Sursa spune „you **may** have to restart it”. Textul spune „merg din nou doar după repornire”. Verdictul rămâne SUSȚINUTĂ, pentru că afirmația este limitată la „unele aparate”. | „…poate fi nevoie să le repornești.” |

### Cartonașe, calculatoare, simulatoare, plan, exercițiul zilei

| unde | gravitate | problemă | corectura propusă |
|---|---|---|---|
| Cartonașele 3.4-banda, 5.7-ref, 2.6-ce | medie | Repetă singure, fără restul lecției, afirmații cu verdict PARȚIAL. Aici greșeala se memorează. | corectează afirmațiile; cartonașele se schimbă odată cu ele. |
| Cartonașul 5.11-unu | medie | „Dacă Cp este peste 1, specificația acoperă aproape toate observațiile.” Fraza este ca în sursă, dar următoarea avertizează că Cp ignoră un proces descentrat. Singur pe cartonaș sau pe „Fișa mea”, pragul induce în eroare. | adaugă condiția: „…dacă procesul este centrat între limite.” |
| Cartonașele 4.9-gauri, 4.9-pas, 4.9-componente, 4.9-pad | medie | Doar primul spune că valoarea vine de la INGUN. Celelalte arată pragul ca regulă generală, inclusiv pe fișa tipărită. `4.9-componente` omite și excepția din sursă: 2 mm pentru componente mai înalte de 5 mm. | „INGUN recomandă…” în fiecare afirmație. |
| Cartonașele care ascund o prescurtare: KVL, KCL, DC, AC, ICT, AOI, YTP, YRT, RPN, op-amp | mică | Au două răspunsuri bune, de exemplu „DC” și „direct current”. Ecranul nu spune dacă așteaptă prescurtarea sau termenul întreg. | „Care este prescurtarea?”, sau arată ambele forme la răspuns. |
| Cartonașul 1.3-rezistenta | mică | Începe cu „La fel afli…”, care trimite la un text absent de pe cartonaș. | „Rezistența este tensiunea împărțită la curent.” |
| Cartonașul 5.3-l | mică | „Valoarea implicită este 6”: nu spune în ce program și nici că este pentru Cg. Cartonașul 5.3-lk cere 3 pentru aceeași literă. | „La Cg, L… Valoarea implicită în Minitab este 6.” |
| Exercițiul zilei, verificarea răspunsului | mică | Toleranța este de 1% din valoare. La randamente acceptă ca „Corect” un răspuns greșit: pentru 97% trece și 96,1%, și 97,9%. | pentru procente, toleranță de 0,1 puncte. |
| Simulatorul de depanare (3.6 și exercițiul zilei) | mică | Valorile pieselor (R1 = 100 Ω, R2 = 200 Ω) și ipotezele (siguranța, firele și conectorul fără rezistență, voltmetru ideal) nu sunt afișate, deși de ele depind cei 8 V din TP3. Scrie doar „circuit ideal, cu valori alese”. | listă scurtă „Ipotezele modelului”, ca la celelalte simulatoare. |
| Foaia de lucru pentru specificație | mică | Lista de verificare este aleasă de proiect; asta scrie doar într-un comentariu din cod. Pe ecran, „Pe ce se sprijină lista” lasă impresia că toate punctele au sursă. Punctul „Spune ce urmează după FAIL” nu are. | scrie pe ecran: „Lista este a proiectului, nu un standard.” |
| content/plan.json, competența „Calibrare și Golden Sample” | mică | Termenul „Golden Sample” nu apare în nicio sursă descărcată; sursa folosește „golden unit”. Aceeași problemă ca la `5.7-ref`. | „Calibrare și placa de referință (golden unit)”, cu precizarea că „Golden Sample” este un termen de verificat cu mentorul. |

## Întrebări marcate cu `doubt`

- `1.9-q-latent`: **răspuns corect, se poate confirma**, cu o completare. „Poate avea un defect…” este compatibil cu ambele surse, fiindcă și ESDA spune „may be partially degraded”. Explicația nu arată însă controversa; adaugă `1.9-disputa` la explicație.
- `5.2-q-reprod`: **răspuns corect, se poate confirma.** Ghidul DoD spune la pagina 78 „differing inspection technicians”, iar la pagina 118 leagă termenul direct de operatori. Niciuna dintre celelalte variante nu devine corectă în sensul NIST. Precizează în enunț „după ghidul DoD”.
- `4.7-q-spec`: **răspunsul este corect dintre variantele date**, dar „în primul rând” nu are sursă, fiindcă citatul nu ierarhizează nimic. Schimbă întrebarea în „Care dintre acestea lipsește?”, apoi se poate confirma.

## Calcule și scheme

- Am recalculat independent toate cele 40 de exemple numerice din lecții, cu formule scrise separat din surse, fără `src/formulas.ts`. **Diferențe: 0.**
- Modulul 1: am privit toate cele 11 scheme. Corespund textului și sursei, cu excepția `1.4-rezistoare.svg` (vezi mai sus).
- Formulele Cg și Cgk (`5.3-cg`, `5.3-cgk`) sunt imagini la sursă. Am descărcat imaginile de la Minitab și le-am comparat vizual: sunt redate corect. Pagina JMP are aceeași structură.
- `placi-simulate.csv`, recalculat: 100 de plăci, suma 504,734 V, media 5,04734 V, abaterea standard 0,1155 V. Standul B are 4 din cele 5 plăci FAIL. Rezolvarea din 5.12 este corectă.
- Modulul 5: am privit toate cele 8 scheme. `5.2`, `5.3`, `5.4`, `5.5` și `5.11` corespund; observații la `5.6`, `5.9` și `5.10`.
- Modulul 4: am privit toate cele 11 scheme. Corespund textului, cu observații la `4.3-cuie.svg` și la descrierea lui `4.6-tabel.svg`.
- Modulul 3: am privit toate cele 7 scheme. Corespund textului și surselor.
- Modulul 2: am privit toate cele 9 scheme. Corespund textului. LED-ul este desenat fără cercul pomenit în sursă, ceea ce nu schimbă sensul.
- Modulul 6: am privit toate cele 7 scheme. Corespund textului; `6.7-ramuri.svg` nu are sursa potrivită.
- Laboratorul: l-am rulat într-o copie separată. Rezultatele PASS, FAIL și ERROR sunt identice cu fișierele afișate în lecții, iar cele 5 teste trec.
- Exercițiul zilei: am generat 4000 de zile și am recalculat separat fiecare răspuns, pentru toate cele 9 tipuri de calcul. **Diferențe: 0.** Nicio tensiune de alimentare nu trece de 12 V.
- Simulatoare: am recalculat separat circuitul, standul FCT, Cg și Cgk. Coincid. La limitele de test am verificat cazurile extreme: cu împrăștiere zero nu apar greșeli, iar limitele mai strânse resping mai multe plăci bune.
- Exercițiul de depanare: tensiunile din TP1–TP4 sunt corecte pentru placa bună (12, 12, 8, 0 V) și pentru toate cele 5 întreruperi.
- Calculatorul NIST: s2 = 0,02742 și varianța negativă a zilelor coincid cu pagina NIST.
- „Întotdeauna”, „mereu”, „niciodată”: le-am căutat în lecții și afirmații. În afara celor semnalate mai sus, aparițiile sunt susținute de citat sau de context.
- Date interne: nu am găsit nume de angajator, coduri de produs sau limite prezentate ca reale. Plăcile și numerele de serie sunt marcate ca fictive.

## Ce nu am putut verifica

- **Figurile manualului LIEC.** Textul descărcat nu le conține. Am comparat simbolurile din scheme cu descrierea în cuvinte din manual, nu cu desenele lui. Rolul lui R1 și R2 din `2.7-castig` cere o privire pe figură.
- **Lista de competențe din `content/plan.json`.** Nu pot ști de unde vine. NEVERIFICAT: confirmă tu că respectă Regula 8.
- **Imaginile formulelor.** Am comparat vizual doar Cg și Cgk. Celelalte formule sunt text sau LaTeX în sursă.
- **Practica de la angajator.** Nicio concluzie de aici nu spune ce praguri, proceduri sau instrumente se folosesc acolo.
- **Corectitudinea surselor.** Am verificat dacă textul spune ce spune sursa, nu dacă sursa are dreptate.

## Afirmații SUSȚINUTE

**Modulul 1** (122): `1.1-doua-puncte`, `1.1-pasare`, `1.1-curentul`, `1.1-tensiune-mare`, `1.1-bijuterii`, `1.1-30v`, `1.1-tresarire`, `1.1-umezeala`, `1.1-opreste`, `1.1-zes`, `1.1-toate`, `1.1-arc`, `1.1-lacat`, `1.1-eticheta`, `1.1-verifica`, `1.1-aparat`, `1.1-urgenta`, `1.1-nu-atinge`, `1.1-medic`, `1.2-circuit`, `1.2-intrerupere`, `1.2-curent`, `1.2-amper`, `1.2-tensiune`, `1.2-volti`, `1.2-ohmi`, `1.2-depinde`, `1.2-volt`, `1.2-relativa`, `1.2-ruptura`, `1.2-rezistenta`, `1.2-materiale`, `1.2-open`, `1.2-short`, `1.2-short-pericol`, `1.2-conventional`, `1.2-electroni`, `1.2-la-fel-de-bun`, `1.3-lege`, `1.3-curent`, `1.3-rezistenta`, `1.3-proportional`, `1.3-alta`, `1.3-triunghi`, `1.3-exemplu`, `1.3-kilo`, `1.3-filament`, `1.3-neliniar`, `1.4-ce`, `1.4-formula`, `1.4-impreuna`, `1.4-deschis`, `1.4-dublu`, `1.4-caldura`, `1.4-nominal`, `1.4-sfert`, `1.4-marime`, `1.4-exemplu`, `1.4-ars`, `1.5-serie`, `1.5-paralel`, `1.5-zigzag`, `1.5-dreptunghi`, `1.5-s-curent`, `1.5-s-total`, `1.5-s-tensiune`, `1.5-p-tensiune`, `1.5-p-curent`, `1.5-p-total`, `1.5-greseala`, `1.5-exemplu`, `1.6-kvl`, `1.6-algebrica`, `1.6-bucla`, `1.6-oriunde`, `1.6-orice`, `1.6-necunoscuta`, `1.6-kcl`, `1.6-tevi`, `1.7-ce`, `1.7-formula`, `1.7-mare`, `1.7-raport`, `1.7-pot`, `1.7-mijloc`, `1.7-invers`, `1.7-unu`, `1.7-masura`, `1.8-dc`, `1.8-ac`, `1.8-baterie`, `1.8-sinus`, `1.8-perioada`, `1.8-frecventa`, `1.8-invers`, `1.8-europa`, `1.8-varf`, `1.8-rms`, `1.8-sinusrms`, `1.8-forma`, `1.9-clanta`, `1.9-sarcina`, `1.9-esd`, `1.9-contact`, `1.9-semne`, `1.9-mers`, `1.9-mocheta`, `1.9-100v`, `1.9-atinge`, `1.9-catastrofal`, `1.9-detectat`, `1.9-latent`, `1.9-greu`, `1.9-disputa`, `1.9-nesimtit`, `1.9-luni`, `1.9-bratara`, `1.9-rezistor`, `1.9-incetineste`, `1.9-scaun`, `1.9-ambalaj`, `1.9-punga`

**Modulul 5** (114): `5.1-variatie`, `5.1-cilindru`, `5.1-mica`, `5.1-reject`, `5.1-accept`, `5.1-rework`, `5.1-client`, `5.1-inceput`, `5.1-cerut`, `5.1-apoi`, `5.2-repet`, `5.2-reprod`, `5.2-zile`, `5.2-bias`, `5.2-biascauze`, `5.2-sistematic`, `5.2-drift`, `5.2-driftcum`, `5.2-luni`, `5.3-tip`, `5.3-cine`, `5.3-cg`, `5.3-k`, `5.3-l`, `5.3-s`, `5.3-cgk`, `5.3-lk`, `5.3-scade`, `5.3-prag`, `5.3-prag-jmp`, `5.4-ce`, `5.4-compara`, `5.4-sv10`, `5.4-sv30`, `5.4-svpeste`, `5.4-aiag`, `5.4-c1`, `5.4-c9`, `5.4-cpeste`, `5.4-coloana`, `5.4-varianta`, `5.4-random`, `5.4-oameni`, `5.4-wheeler`, `5.4-s1`, `5.4-s2`, `5.4-negativ`, `5.5-cinci`, `5.5-deosebi`, `5.5-rez`, `5.5-cifre`, `5.5-buna`, `5.5-slaba`, `5.5-inutil`, `5.5-laborator`, `5.6-def`, `5.6-ajuta`, `5.6-bias`, `5.6-mediu`, `5.6-interval`, `5.6-cerinte`, `5.6-stabil`, `5.6-lant`, `5.6-nuajunge`, `5.7-script`, `5.7-aproape`, `5.7-degradare`, `5.7-inlocuire`, `5.7-cum`, `5.7-neclar`, `5.8-fmea`, `5.8-devreme`, `5.8-pfmea`, `5.8-pas`, `5.8-sursemsa`, `5.8-s`, `5.8-o`, `5.8-d`, `5.8-rpn`, `5.8-prag`, `5.9-def`, `5.9-semnal`, `5.9-epa`, `5.9-error`, `5.9-mistake`, `5.9-sinonime`, `5.10-radacina`, `5.10-reactiv`, `5.10-proactiv`, `5.10-why`, `5.10-os`, `5.10-grup`, `5.10-pareto`, `5.10-masurare`, `5.11-capabil`, `5.11-cp`, `5.11-unu`, `5.11-centru`, `5.11-cpk`, `5.11-esantion`, `5.11-normal`, `5.11-proces`, `5.12-filtru`, `5.12-aditiv`, `5.12-amestec`, `5.12-pivot`, `5.12-cap`, `5.12-count`, `5.12-media`, `5.12-gol`, `5.12-abatere`, `5.12-stdevs`, `5.12-histo`, `5.12-meniu`

**Modulul 4** (77): `4.1-pasta`, `4.1-stencil`, `4.1-lipici`, `4.1-plasare`, `4.1-fiducial`, `4.1-reflow`, `4.1-wave`, `4.1-flux`, `4.1-indoire`, `4.2-scop`, `4.2-lista`, `4.2-bga`, `4.2-reflow`, `4.2-gol`, `4.2-aoi`, `4.2-raze`, `4.2-limita`, `4.2-open`, `4.3-baza`, `4.3-nume`, `4.3-mic`, `4.3-acces`, `4.3-complex`, `4.3-virtual`, `4.3-fara`, `4.3-efort`, `4.5-intrari`, `4.5-greu`, `4.5-izolare`, `4.5-tinta`, `4.6-an`, `4.6-inceput`, `4.7-dut`, `4.7-test`, `4.7-nume`, `4.7-ordine`, `4.7-sarcina`, `4.7-sarcina2`, `4.7-nominal`, `4.7-standard`, `4.7-validare`, `4.8-toleranta`, `4.8-test`, `4.8-inauntru`, `4.8-afara`, `4.8-mult`, `4.8-perceput`, `4.8-eroare`, `4.9-gauri`, `4.9-departe`, `4.9-pad`, `4.9-ghidare`, `4.9-pas`, `4.9-componente`, `4.9-inalte`, `4.9-sprijin`, `4.9-altfel`, `4.10-ytp`, `4.10-numara`, `4.10-exemplu`, `4.10-yrt`, `4.10-produs`, `4.10-rezultat`, `4.11-producator`, `4.11-consumator`, `4.11-bani`, `4.11-secvential`, `4.11-respinge`, `4.11-scade`, `4.11-creste`, `4.11-repeta`, `4.12-ciclu`, `4.12-lead`, `4.12-takt`, `4.12-ritm`, `4.12-strangulare`, `4.12-schimbare`

**Modulul 3** (91): `3.1-ce`, `3.1-paralel`, `3.1-com`, `3.1-rosu`, `3.1-mod`, `3.1-sus`, `3.1-jos`, `3.1-ol`, `3.1-auto`, `3.1-semn`, `3.1-varfuri`, `3.1-izolatie`, `3.1-loading`, `3.1-mare`, `3.2-serie`, `3.2-rupi`, `3.2-pericol`, `3.2-mufa`, `3.2-zero`, `3.2-scurt`, `3.2-uita`, `3.2-rezultat`, `3.2-bip`, `3.2-fuse`, `3.2-protejeaza`, `3.2-nimic`, `3.2-shunt`, `3.2-clamp`, `3.3-baterie`, `3.3-fals`, `3.3-mufa`, `3.3-cont`, `3.3-atinge`, `3.3-rupt`, `3.3-ol`, `3.3-fuse`, `3.3-comune`, `3.4-ce`, `3.4-axe`, `3.4-perioada`, `3.4-varf`, `3.4-ac`, `3.4-mic`, `3.4-distors`, `3.4-dc`, `3.4-timp`, `3.4-volti`, `3.4-trigger`, `3.4-nivel`, `3.4-masa`, `3.4-fir`, `3.4-x10`, `3.4-x1`, `3.4-maxim`, `3.5-regla`, `3.5-scurt`, `3.5-scanteie`, `3.5-cv`, `3.5-variaza`, `3.5-cc`, `3.5-scade`, `3.5-trebuie`, `3.5-prag`, `3.5-sub`, `3.5-puls`, `3.5-ocp`, `3.5-ovp`, `3.5-sarcina`, `3.6-mers`, `3.6-siguranta`, `3.6-schimbari`, `3.6-merge`, `3.6-ipoteze`, `3.6-sectiuni`, `3.6-conexiuni`, `3.6-noi`, `3.6-piesa`, `3.6-multe`, `3.6-swap`, `3.6-risc`, `3.7-bias`, `3.7-calibrare`, `3.7-mediu`, `3.7-factori`, `3.7-repet`, `3.7-scurt`, `3.7-cauze`, `3.7-medie`, `3.7-stabil`, `3.7-aparate`, `3.7-baterie`

**Modulul 2** (111): `2.1-punct`, `2.1-vechi`, `2.1-ground`, `2.1-referinta`, `2.1-sageata`, `2.1-polarizat`, `2.1-sarcina`, `2.2-ce`, `2.2-culori`, `2.2-exemplu`, `2.2-trei`, `2.2-oprit`, `2.2-ranire`, `2.2-degete`, `2.2-placa`, `2.2-defect`, `2.3-ce`, `2.3-farad`, `2.3-simbol`, `2.3-opune`, `2.3-ani`, `2.3-tensiune`, `2.3-strapuns`, `2.3-polaritate`, `2.3-electrolitic`, `2.3-invers`, `2.3-fara`, `2.3-defect`, `2.4-ce`, `2.4-henry`, `2.4-fir`, `2.4-simbol`, `2.4-miez`, `2.4-opune`, `2.4-salt`, `2.4-neon`, `2.4-aprins`, `2.4-curent`, `2.4-rezistenta`, `2.4-defect`, `2.4-miros`, `2.5-ce`, `2.5-direct`, `2.5-invers`, `2.5-anod`, `2.5-catod`, `2.5-vf`, `2.5-piv`, `2.5-test`, `2.5-functie`, `2.5-putin`, `2.5-sonda`, `2.5-led`, `2.5-ledsimbol`, `2.5-ledpicior`, `2.5-ledvf`, `2.5-rezistor`, `2.5-exemplu`, `2.5-ohmi`, `2.5-defect`, `2.6-drumuri`, `2.6-comutator`, `2.6-cutoff`, `2.6-sat`, `2.6-baza`, `2.6-avantaj`, `2.6-sageata`, `2.6-test`, `2.6-eb`, `2.6-pini`, `2.6-defect`, `2.7-ce`, `2.7-simbol`, `2.7-intrari`, `2.7-comparator`, `2.7-alarma`, `2.7-feedback`, `2.7-urmaritor`, `2.7-neinversor`, `2.7-multiplu`, `2.7-limita`, `2.7-test`, `2.7-pica`, `2.8-nivel`, `2.8-not`, `2.8-and`, `2.8-and0`, `2.8-or`, `2.8-nand`, `2.8-tabel`, `2.8-ttl`, `2.8-incert`, `2.8-cmos`, `2.8-amestec`, `2.8-marja`, `2.8-voltmetru`, `2.9-ce`, `2.9-tipuri`, `2.9-redresare`, `2.9-ripple`, `2.9-filtru`, `2.9-liniar`, `2.9-minim`, `2.9-switching`, `2.9-zgomot`, `2.9-eficienta`, `2.9-load`, `2.9-line`, `2.9-dc`, `2.9-ac`, `2.9-greu`

**Modulul 6** (55): `6.1-esenta`, `6.1-aparate`, `6.1-statie`, `6.1-openhtf`, `6.1-unde`, `6.1-face`, `6.1-run`, `6.1-reteta`, `6.2-lista`, `6.2-adresa`, `6.2-incepe`, `6.2-tipuri`, `6.2-idn`, `6.2-query`, `6.2-sfarsit`, `6.2-manual`, `6.2-timeout`, `6.2-scpi`, `6.3-simulat`, `6.3-sim`, `6.3-acelasi`, `6.3-yaml`, `6.3-dialog`, `6.3-mut`, `6.3-memorie`, `6.3-limite`, `6.3-aleator`, `6.4-masurare`, `6.4-auto`, `6.4-interval`, `6.4-minim`, `6.4-maxim`, `6.4-imediat`, `6.4-unset`, `6.5-faze`, `6.5-functii`, `6.5-ordine`, `6.5-plug`, `6.5-viata`, `6.5-grup`, `6.5-intrat`, `6.5-neintrat`, `6.6-dutid`, `6.6-cere`, `6.6-operator`, `6.6-program`, `6.6-json`, `6.6-record`, `6.6-camp`, `6.7-eroare`, `6.7-tace`, `6.7-lent`, `6.7-panou`, `6.7-repornire`, `6.7-repeta`

