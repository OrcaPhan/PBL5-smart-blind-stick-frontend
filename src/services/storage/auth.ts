import type { LoginUser, RegisterResponse } from "../../features/auth/types";

const STORAGE_KEY = "smart_stick_current_user";

export type UiRole = "blind_user" | "caretaker";

export type CurrentUser = (LoginUser | RegisterResponse) & {
  ui_role?: UiRole;
};

export function set_current_user(user: CurrentUser): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function get_current_user(): CurrentUser | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    // Migrate: nếu data cũ lưu dạng wrapper {message, user:{...}}
    if (parsed && typeof parsed === "object" && "user" in parsed && "message" in parsed) {
      const migrated = parsed["user"] as CurrentUser;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return parsed as unknown as CurrentUser;
  } catch {
    return null;
  }
}

export function set_current_user_ui_role(ui_role: UiRole): void {
  const current = get_current_user();
  if (!current) return;
  set_current_user({ ...current, ui_role });
}

export function clear_current_user(): void {
  localStorage.removeItem(STORAGE_KEY);
}

