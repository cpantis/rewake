"""Rulează cele trei cazuri și arată un rezumat citit din rapoartele JSON."""

import json
import logging
import sys
from pathlib import Path

from placa import AICI, MULTIMETRE, test_nou

CAZURI = {
    "PLACA-FICTIVA-001": "bună",
    "PLACA-FICTIVA-002": "în afara limitelor",
    "PLACA-FICTIVA-003": "multimetru mut",
}
assert set(CAZURI.values()) == set(MULTIMETRE)


def rezumat(raport: dict) -> str:
    """Doar câmpurile discutate în lecții; raportul complet rămâne în fișier."""
    linii = [f"{raport['dut_id']}: {raport['outcome']}"]
    for faza in raport["phases"]:
        if faza["name"] == "trigger_phase":
            continue
        linii.append(f"  {faza['name']}: {faza['outcome']}")
        for nume, m in faza["measurements"].items():
            valoare = f"{m['measured_value']} V" if "measured_value" in m else "fără valoare"
            linii.append(f"    {nume}: {valoare} -> {m['outcome']}")
    for d in raport["outcome_details"]:
        linii.append(f"  cauza: {d['code']}")
    return "\n".join(linii) + "\n"


def ruleaza(dosar: Path) -> dict[str, str]:
    dosar.mkdir(exist_ok=True)
    rezumate = {}
    for serie, caz in CAZURI.items():
        # [start:serie]
        test = test_nou(caz, dosar)
        test.execute(test_start=lambda: serie)
        # [stop:serie]
        raport = json.loads((dosar / f"{serie}.json").read_text())
        rezumate[serie] = rezumat(raport)
    return rezumate


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    for serie, text in ruleaza(AICI / "rapoarte").items():
        print(text, end="")
        if "--salveaza" in sys.argv:  # reface fișierele afișate în lecții
            (AICI / f"{serie}.txt").write_text(text)
