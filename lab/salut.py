"""Prima comandă: întrebi un instrument simulat cine este."""

from pathlib import Path

FISIER = Path(__file__).with_name("instrumente.yaml")


def intreaba() -> str:
    # [start:idn]
    import pyvisa

    rm = pyvisa.ResourceManager(
        f"{FISIER}@sim"
    )
    dmm = rm.open_resource(
        "ASRL2::INSTR",
        read_termination="\n",
        write_termination="\n",
    )
    raspuns = dmm.query("*IDN?")
    # [stop:idn]
    dmm.close()
    rm.close()
    return raspuns


if __name__ == "__main__":
    print(intreaba())
