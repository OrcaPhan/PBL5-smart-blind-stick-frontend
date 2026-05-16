import { app_config } from "../../lib/config";
import type { ApiErrorResponse } from "../../types/api/common";

const STORAGE_KEY = "smart_stick_current_user";

function get_token(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    // Support both flat {token, ...} and nested {user:{token,...}}
    if (parsed && "access_token" in parsed) return parsed["access_token"] as string;
    if (parsed && "token" in parsed) return parsed["token"] as string;
    // Tạm thời: mock backend đang dùng email làm token
    if (parsed && "email" in parsed) return parsed["email"] as string;
    return null;
  } catch {
    return null;
  }
}

async function parse_error_message(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiErrorResponse;
    return data.detail ?? "Có lỗi xảy ra từ máy chủ.";
  } catch {
    return "Không thể xử lý phản hồi lỗi từ máy chủ.";
  }
}

export async function http_post<TResponse, TRequest>(
  path: string,
  payload: TRequest,
  with_auth = false
): Promise<TResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (with_auth) {
    const token = get_token();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${app_config.api_base_url}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const message = await parse_error_message(response);
    throw new Error(message);
  }

  return (await response.json()) as TResponse;
}

export async function http_get<TResponse>(
  path: string,
  with_auth = false
): Promise<TResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (with_auth) {
    const token = get_token();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${app_config.api_base_url}${path}`, {
    method: "GET",
    headers
  });

  if (!response.ok) {
    const message = await parse_error_message(response);
    throw new Error(message);
  }

  return (await response.json()) as TResponse;
}
