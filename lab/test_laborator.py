"""Verifică laboratorul: cele trei cazuri, limitele și fișierul folosit în lecții."""

import openhtf as htf
import pytest

import placa
import ruleaza
import salut
from placa import AICI, Instrument, Sursa


@pytest.fixture(scope="module")
def iesire(tmp_path_factory):
    return ruleaza.ruleaza(tmp_path_factory.mktemp("rapoarte"))


def test_idn():
    assert salut.intreaba() == "REWAKE,DMM-SIM,0,1"


def test_cele_trei_cazuri(iesire):
    assert [text.splitlines()[0] for text in iesire.values()] == [
        "PLACA-FICTIVA-001: PASS",
        "PLACA-FICTIVA-002: FAIL",
        "PLACA-FICTIVA-003: ERROR",
    ]


def test_oprirea_ruleaza_si_dupa_eroare(iesire):
    assert all("opreste_placa: PASS" in text for text in iesire.values())


def test_iesirea_din_lectii_este_cea_reala(iesire):
    for serie, text in iesire.items():
        assert (AICI / f"{serie}.txt").read_text() == text


def test_fara_valoare_inseamna_fail():
    @htf.measures(htf.Measurement("iesire").in_range(4.75, 5.25))
    def uita_masurarea(test):
        pass

    rapoarte = []
    test = htf.Test(uita_masurarea)
    test.add_output_callbacks(rapoarte.append)
    test.execute(test_start=lambda: "PLACA-FICTIVA-005")
    assert rapoarte[0].phases[-1].measurements["iesire"].outcome.name == "UNSET"
    assert rapoarte[0].outcome.name == "FAIL"


def test_sursa_refuza_peste_limita():
    sursa = Sursa()
    try:
        with pytest.raises(RuntimeError):
            sursa.seteaza(13)
        sursa.seteaza(12)
        assert float(sursa.cere(":VOLT?")) == 12
    finally:
        sursa.tearDown()


def test_sursa_se_opreste_si_cand_pica_pregatirea(tmp_path, monkeypatch):
    comenzi = []
    cere = Sursa.cere
    monkeypatch.setattr(Sursa, "cere", lambda self, c: (comenzi.append(c), cere(self, c))[1])

    @htf.plug(sursa=Sursa)
    def porneste_si_pica(test, sursa):
        sursa.seteaza(12)
        raise RuntimeError("pregătirea a picat")

    monkeypatch.setattr(placa, "porneste_placa", porneste_si_pica)
    placa.test_nou("bună", tmp_path).execute(test_start=lambda: "PLACA-FICTIVA-004")
    # Faza opreste_placa este sărită; oprirea vine doar din tearDown().
    assert comenzi == [":VOLT 12.00", ":VOLT 0.00"]
