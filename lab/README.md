# Laboratorul Rewake

Un test de producție în miniatură, pentru o placă fictivă de 12 V la 5 V. Rulează fără hardware: instrumentele sunt simulate cu PyVISA-sim, iar testul este scris cu OpenHTF. Lecțiile 6.1–6.7 afișează cod importat din acest dosar.

Placa, limitele, comenzile și numerele de serie sunt inventate pentru exercițiu. Instrumentele simulate nu se influențează între ele: multimetrul dă mereu aceeași valoare, orice i-ai cere sursei.

## Pornire

Din dosarul `lab/`, în Linux sau macOS:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python salut.py
.venv/bin/python ruleaza.py
.venv/bin/python -m pytest
```

În Windows, înlocuiești `.venv/bin/` cu `.venv\Scripts\`.

## Cele trei cazuri

| Placa | Ce se întâmplă | Rezultat |
|---|---|---|
| `PLACA-FICTIVA-001` | tensiunea este între limite | PASS |
| `PLACA-FICTIVA-002` | tensiunea este peste limită | FAIL |
| `PLACA-FICTIVA-003` | multimetrul nu răspunde | ERROR |

Rapoartele JSON complete ajung în `rapoarte/`, care nu se publică: conțin numele calculatorului și căi de pe disc.

Fișierele `PLACA-FICTIVA-*.txt` sunt ieșirea reală, afișată în lecții. Dacă schimbi codul, le refaci cu `ruleaza.py --salveaza`, apoi rulezi `npm run verify`. Testele pică dacă ele nu mai corespund.
