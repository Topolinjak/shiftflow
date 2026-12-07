import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./auth";
import { getMyShifts } from "./my-shifts";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("getMyShifts", () => {
  it("pokliče osebni urnik z weekStart in glavo Authorization", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ weekStart: "2030-02-04", shifts: [], totalMinutes: 0 })
    );

    await getMyShifts("zeton-123", "2030-02-04");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/me/shifts?weekStart=2030-02-04",
      {
        headers: { Authorization: "Bearer zeton-123" },
        signal: undefined
      }
    );
  });

  it("vrne izmene in seštevek načrtovanih minut", async () => {
    const week = {
      weekStart: "2030-02-04",
      shifts: [
        {
          id: "a",
          date: "2030-02-04",
          startTime: "08:00",
          endTime: "16:00"
        }
      ],
      totalMinutes: 480
    };

    fetchMock.mockResolvedValue(Response.json(week));

    await expect(getMyShifts("zeton", "2030-02-04")).resolves.toEqual(week);
  });

  it("ob 401 vrže ApiError s statusom 401", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Potrebna je prijava." }, { status: 401 })
    );

    const promise = getMyShifts("zeton", "2030-02-04");

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({ status: 401 });
  });
});
