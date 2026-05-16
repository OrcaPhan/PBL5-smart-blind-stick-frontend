import { http_post } from "../../services/http/client";
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse
} from "./types";

/**
 * Gọi API đăng ký tài khoản người dùng mới.
 */
export async function register_user(
  payload: RegisterRequest
): Promise<RegisterResponse> {
  return http_post<RegisterResponse, RegisterRequest>(
    "/api/auth/register",
    payload
  );
}

/**
 * Gọi API đăng nhập.
 */
export async function login_user(payload: LoginRequest): Promise<LoginResponse> {
  return http_post<LoginResponse, LoginRequest>("/api/auth/login", payload);
}
