import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./auth";
import { exportWeeklyShiftsCsv } from "./shifts";

const fetchMock = vi.fn();
const BOM = String.fromCharCode(0xfeff);

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("exportWeeklyShiftsCsv", () => {
  it("pokliče izvoz z weekStart in glavo Authorization", async () => {
    fetchMock.mockResolvedValue(
      new Response(`${BOM}Datum\r\n`, {
        headers: { "Content-Type": "text/csv; charset=utf-8" }
      })
    );

    await exportWeeklyShiftsCsv("zeton-123", "2030-02-04");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/shifts/export?weekStart=2030-02-04",
      { headers: { Authorization: "Bearer zeton-123" } }
    );
  });

  it("vrne Blob z nespremenjeno vsebino, vključno z BOM", async () => {
    const csv = `${BOM}Datum;Zaposleni\r\n2030-02-04;Žiga Šuštar\r\n`;
    fetchMock.mockResolvedValue(new Response(csv));

    const blob = await exportWeeklyShiftsCsv("zeton", "2030-02-04");
    const bytes = new Uint8Array(await blob.arrayBuffer());

    // UTF-8 kodiranje BOM je EF BB BF.
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toBe(csv.slice(1));
  });

  it("ob 403 vrže ApiError s sporočilom backenda", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { message: "Nimate dovoljenja za to dejanje." },
        { status: 403 }
      )
    );

    const promise = exportWeeklyShiftsCsv("zeton", "2030-02-04");

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 403,
      message: "Nimate dovoljenja za to dejanje."
    });
  });

  it("ob 401 vrže ApiError s statusom 401", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Potrebna je prijava." }, { status: 401 })
    );

    await expect(
      exportWeeklyShiftsCsv("zeton", "2030-02-04")
    ).rejects.toMatchObject({ status: 401 });
  });
});
