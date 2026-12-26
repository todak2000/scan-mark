import { API_BASE_URL } from "@/lib/constants";
import { getFirebaseAuth } from "@/lib/firebase";
import type { ApiErrorPayload } from "@/types/api";

export class ApiError extends Error {
  public readonly status: number;
  public readonly errorCode: string;

  constructor(status: number, errorCode: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const data = (await response.json()) as Partial<ApiErrorPayload> & {
      detail?: Partial<ApiErrorPayload> | string;
    };
    if (typeof data.error_code === "string" && typeof data.message === "string") {
      return new ApiError(response.status, data.error_code, data.message);
    }
    if (data.detail && typeof data.detail === "object") {
      const code = typeof data.detail.error_code === "string" ? data.detail.error_code : "HTTP_ERROR";
      const msg = typeof data.detail.message === "string" ? data.detail.message : response.statusText;
      return new ApiError(response.status, code, msg);
    }
    if (typeof data.detail === "string") {
      return new ApiError(response.status, "HTTP_ERROR", data.detail);
    }
  } catch {
    // Fallback below if body is not JSON
  }
  return new ApiError(response.status, "HTTP_ERROR", response.statusText || "Request failed.");
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const authHeader = await getAuthHeader();
  const headers: Record<string, string> = {
    ...authHeader,
    ...(init.headers as Record<string, string> | undefined),
  };

  if (init.body && !(init.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Connection lost. Please check your network and try again.");
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
