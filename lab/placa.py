"""Testul unei plăci fictive de 12 V la 5 V, scris cu OpenHTF pe instrumente simulate."""

from pathlib import Path

import openhtf as htf
import pyvisa
from openhtf.core import base_plugs
from openhtf.output.callbacks.json_factory import OutputToJSON

AICI = Path(__file__).parent
MULTIMETRE = {
    "bună": "ASRL2::INSTR",
    "în afara limitelor": "ASRL3::INSTR",
    "multimetru mut": "ASRL4::INSTR",
}


class Instrument(base_plugs.BasePlug):
    """Deschide un instrument simulat și îl închide la finalul testului."""

    adresa = ""

    def __init__(self):
        self.rm = pyvisa.ResourceManager(f"{AICI / 'instrumente.yaml'}@sim")
        self.aparat = self.rm.open_resource(
            self.adresa, read_termination="\n", write_termination="\n", timeout=500
        )

    def cere(self, comanda: str) -> str:
        return self.aparat.query(comanda)

    def tearDown(self):
        self.aparat.close()
        self.rm.close()


class Sursa(Instrument):
    adresa = "ASRL1::INSTR"

    def seteaza(self, volti: float):
        raspuns = self.cere(f":VOLT {volti:.2f}")
        if raspuns != "OK":
            raise RuntimeError(f"Sursa a refuzat {volti} V: {raspuns}")

    # [start:oprire]
    def tearDown(self):
        try:
            self.seteaza(0)
        finally:
            super().tearDown()
    # [stop:oprire]


class Multimetru(Instrument):
    pass


# [start:pornire]
@htf.plug(sursa=Sursa)
def porneste_placa(test, sursa):
    sursa.seteaza(12)
# [stop:pornire]


def test_nou(caz: str, dosar: Path) -> htf.Test:
    """Construiește testul pentru unul dintre cele trei cazuri."""

    class Dmm(Multimetru):
        adresa = MULTIMETRE[caz]

    # [start:masurare]
    @htf.measures(
        htf.Measurement("iesire")
        .in_range(4.75, 5.25)
        .with_units(htf.units.VOLT)
    )
    @htf.plug(dmm=Dmm)
    def masoara_iesirea(test, dmm):
        citire = float(dmm.cere(":VOLT?"))
        test.measurements.iesire = citire
    # [stop:masurare]

    # [start:secventa]
    test = htf.Test(
        htf.PhaseGroup(
            setup=[porneste_placa],
            main=[masoara_iesirea],
            teardown=[opreste_placa],
        )
    )
    # [stop:secventa]
    # [start:raport]
    fisier = str(dosar / "{dut_id}.json")
    raport = OutputToJSON(fisier, indent=2)
    test.add_output_callbacks(raport)
    # [stop:raport]
    return test


@htf.plug(sursa=Sursa)
def opreste_placa(test, sursa):
    sursa.seteaza(0)
