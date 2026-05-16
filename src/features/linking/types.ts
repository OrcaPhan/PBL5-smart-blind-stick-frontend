/** ── Gậy ────────────────────────────────────────────────── */

export interface LinkStickRequest {
  stick_id: string;
}

export interface LinkStickResponse {
  message: string;
  stick_id: string;
  owner_id: number;
}

/** ── Người nhà ──────────────────────────────────────────── */

export interface LinkCaretakerRequest {
  blind_user_email: string;
}

export interface LinkCaretakerResponse {
  message: string;
  caretaker_email: string;
  blind_user_email: string;
}

/** ── GET Queries ────────────────────────────────────────── */

export interface MyStickResponse {
  role: string;
  stick_id: string | null;
}

export interface BlindUser {
  id: number;
  email: string;
  full_name: string;
  role: string;
  phone: string | null;
}
