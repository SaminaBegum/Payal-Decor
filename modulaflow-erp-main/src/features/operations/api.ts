import { getAuthToken } from "@/lib/auth";
import { API_BASE } from "./types";

/** Authenticated JSON request. Throws an Error with a readable message on failure. */
export async function api(path: string, method = "GET", body?: unknown) {
  const token = getAuthToken();
  if (!token) {
    throw new Error("Your login session has expired. Please log in again.");
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      "Cannot connect to the server. Please check that the backend is running."
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Request failed. Please try again.");
  }
  return data;
}

export const errorText = (e: unknown, fallback: string) =>
  e instanceof Error && e.message ? e.message : fallback;
