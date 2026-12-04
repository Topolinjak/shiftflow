import { describe, expect, it } from "vitest";
import {
  buildExportFileName,
  countCsvDataRows,
  describeExport
} from "./csv-export";

// Oznako BOM sestavimo programsko, da v izvorni kodi ni nevidnega znaka.
const BOM = String.fromCharCode(0xfeff);
const HEADER = "Datum;Začetek;Konec;Zaposleni;E-pošta";

describe("buildExportFileName", () => {
  it("vrne ime datoteke z začetkom tedna", () => {
    expect(buildExportFileName("2030-02-04")).toBe(
      "shiftflow-urnik-2030-02-04.csv"
    );
  });
});

describe("countCsvDataRows", () => {
  it("za CSV samo z glavo vrne 0", () => {
    expect(countCsvDataRows(`${BOM}${HEADER}\r\n`)).toBe(0);
  });

  it("prešteje vrstice brez glave", () => {
    const csv =
      `${BOM}${HEADER}\r\n` +
      "2030-02-04;08:00;16:00;Ana Novak;ana@example.com\r\n" +
      "2030-02-05;08:00;16:00;Luka Kovač;luka@example.com\r\n";

    expect(countCsvDataRows(csv)).toBe(2);
  });

  it("deluje tudi brez BOM in brez končnega preloma vrstice", () => {
    expect(
      countCsvDataRows(`${HEADER}\n2030-02-04;08:00;16:00;Ana;ana@x.si`)
    ).toBe(1);
  });

  it("za prazno besedilo vrne 0", () => {
    expect(countCsvDataRows("")).toBe(0);
  });
});

describe("describeExport", () => {
  it("za prazen izvoz opozori, da je izvožena samo glava", () => {
    expect(describeExport(0)).toBe(
      "V izbranem tednu ni objavljenih izmen; izvožena je samo glava."
    );
  });

  it("za neprazen izvoz navede število izmen", () => {
    expect(describeExport(3)).toBe("Izvoženih izmen: 3.");
  });
});
