import { apiFetch } from "./client";
import { readResponse } from "./auth";

export type MyShift = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
};

export type MyWeek = {
  weekStart: string;
  shifts: MyShift[];
  totalMinutes: number;
};

export async function getMyShifts(
  token: string,
  weekStart: string,
  signal?: AbortSignal
): Promise<MyWeek> {
  const query = new URLSearchParams({ weekStart });

  const response = await apiFetch(`/api/me/shifts?${query}`, {
    headers: {
      Authorization: `Bearer ${token}`
    },
    signal
  });

  return readResponse<MyWeek>(response);
}
