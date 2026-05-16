import { http_post, http_get } from "../../services/http/client";
import type {
  LinkStickRequest,
  LinkStickResponse,
  LinkCaretakerRequest,
  LinkCaretakerResponse,
  MyStickResponse,
  BlindUser
} from "./types";

/**
 * Liên kết gậy với tài khoản người khiếm thị.
 * Role yêu cầu: blind_user
 * POST /api/users/link-stick
 */
export async function link_stick(
  payload: LinkStickRequest
): Promise<LinkStickResponse> {
  return http_post<LinkStickResponse, LinkStickRequest>(
    "/api/users/link-stick",
    payload,
    true // gửi Bearer token
  );
}

/**
 * Liên kết tài khoản người nhà (caretaker) với người khiếm thị qua email.
 * Role yêu cầu: caretaker
 * POST /api/users/link-caretaker
 */
export async function link_caretaker(
  payload: LinkCaretakerRequest
): Promise<LinkCaretakerResponse> {
  return http_post<LinkCaretakerResponse, LinkCaretakerRequest>(
    "/api/users/link-caretaker",
    payload,
    true // gửi Bearer token
  );
}

export async function get_my_stick(): Promise<MyStickResponse> {
  return http_get<MyStickResponse>("/api/users/my-stick", true);
}

export async function get_my_blind_users(): Promise<BlindUser[]> {
  return http_get<BlindUser[]>("/api/users/my-blind-users", true);
}
