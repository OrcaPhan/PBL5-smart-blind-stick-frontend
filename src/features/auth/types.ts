export interface RegisterRequest {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  role: "blind_user" | "caretaker";
}

export interface RegisterResponse {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: "blind_user" | "caretaker" | string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Object user bên trong response đăng nhập */
export interface LoginUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: "blind_user" | "caretaker" | string;
}

/** Toàn bộ response từ API /api/auth/login */
export interface LoginResponse {
  message: string;
  user: LoginUser;
}
