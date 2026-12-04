import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeCsvValue, toCsv } from "../src/lib/csv.js";

test("Navadna vrednost in šumniki ostanejo nespremenjeni", () => {
  assert.equal(escapeCsvValue("Ana Novak"), "Ana Novak");
  assert.equal(escapeCsvValue("Žiga Šušteršič"), "Žiga Šušteršič");
  assert.equal(escapeCsvValue(""), "");
});

test("Vrednost z ločilom, narekovajem ali prelomom je v narekovajih", () => {
  assert.equal(escapeCsvValue("Novak; Ana"), '"Novak; Ana"');
  assert.equal(escapeCsvValue('Ana "Ančka"'), '"Ana ""Ančka"""');
  assert.equal(escapeCsvValue("vrstica\nnova"), '"vrstica\nnova"');
  assert.equal(escapeCsvValue("vrstica\r\nnova"), '"vrstica\r\nnova"');
});

test("Vrednost, ki bi jo Excel izvedel kot formulo, dobi predpono '", () => {
  assert.equal(escapeCsvValue("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(escapeCsvValue("+386"), "'+386");
  assert.equal(escapeCsvValue("-1"), "'-1");
  assert.equal(escapeCsvValue("@ukaz"), "'@ukaz");
  assert.equal(escapeCsvValue("\tzavihek"), "'\tzavihek");
});

test("Zaščita pred formulo in navajanje delujeta skupaj", () => {
  assert.equal(escapeCsvValue('=HYPERLINK("x";"y")'), `"'=HYPERLINK(""x"";""y"")"`);
});

test("Znak za formulo sredi vrednosti ni spremenjen", () => {
  assert.equal(escapeCsvValue("Ana-Marija"), "Ana-Marija");
  assert.equal(escapeCsvValue("ana@example.com"), "ana@example.com");
});

test("CSV ima BOM, ločilo ; in vrstice zaključene s CRLF", () => {
  const csv = toCsv(
    ["Datum", "Zaposleni"],
    [
      ["2033-03-07", "Ana Novak"],
      ["2033-03-08", "=Luka"]
    ]
  );

  assert.equal(
    csv,
    "\uFEFFDatum;Zaposleni\r\n2033-03-07;Ana Novak\r\n2033-03-08;'=Luka\r\n"
  );
});

test("CSV brez vrstic vsebuje samo glavo", () => {
  assert.equal(toCsv(["Datum", "Konec"], []), "\uFEFFDatum;Konec\r\n");
});
