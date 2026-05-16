import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register_user } from "../../features/auth/api";
import type { RegisterRequest, RegisterResponse } from "../../features/auth/types";
import { set_current_user } from "../../services/storage/auth";

function EyeIcon({ is_open }: { is_open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {is_open ? (
        <>
          <path
            d="M2.1 12.1C4.3 7.7 7.8 5.5 12 5.5C16.2 5.5 19.7 7.7 21.9 12.1C19.7 16.5 16.2 18.7 12 18.7C7.8 18.7 4.3 16.5 2.1 12.1Z"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M12 15.5C13.933 15.5 15.5 13.933 15.5 12C15.5 10.067 13.933 8.5 12 8.5C10.067 8.5 8.5 10.067 8.5 12C8.5 13.933 10.067 15.5 12 15.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </>
      ) : (
        <>
          <path
            d="M3 3L21 21"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M2.1 12.1C4.3 7.7 7.8 5.5 12 5.5C14 5.5 15.8 6 17.4 7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M21.9 12.1C19.7 16.5 16.2 18.7 12 18.7C10 18.7 8.2 18.2 6.6 17.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M10.4 10.4C9.8 11 9.5 11.7 9.5 12.5C9.5 14.2 10.8 15.5 12.5 15.5C13.3 15.5 14 15.2 14.6 14.6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

interface RegisterFormState {
  full_name: string;
  email: string;
  phone: string;
  role: "blind_user" | "caretaker";
  password: string;
  confirm_password: string;
}

const initial_form: RegisterFormState = {
  full_name: "",
  email: "",
  phone: "",
  role: "caretaker",
  password: "",
  confirm_password: ""
};

export function RegisterPage() {
  const navigate = useNavigate();
  const [form_state, set_form_state] = useState<RegisterFormState>(initial_form);
  const [is_submitting, set_is_submitting] = useState(false);
  const [error_message, set_error_message] = useState<string>("");
  const [created_user, set_created_user] = useState<RegisterResponse | null>(null);
  const [is_password_visible, set_is_password_visible] = useState(false);
  const [is_confirm_password_visible, set_is_confirm_password_visible] =
    useState(false);

  const can_submit = useMemo(() => {
    return (
      form_state.full_name.trim().length > 0 &&
      form_state.email.trim().length > 0 &&
      form_state.phone.trim().length >= 9 &&
      form_state.password.length >= 6 &&
      form_state.confirm_password.length >= 6
    );
  }, [form_state]);

  function update_field(
    field: keyof RegisterFormState,
    value: string
  ): void {
    set_form_state((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  async function on_submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    set_error_message("");
    set_created_user(null);

    if (form_state.password !== form_state.confirm_password) {
      set_error_message("Mật khẩu xác nhận không khớp.");
      return;
    }

    const payload: RegisterRequest = {
      full_name: form_state.full_name.trim(),
      email: form_state.email.trim(),
      phone: form_state.phone.trim(),
      password: form_state.password,
      role: form_state.role
    };

    try {
      set_is_submitting(true);
      const response = await register_user(payload);
      set_created_user(response);
      set_current_user(response);
      navigate("/dashboard", { replace: true });
      set_form_state(initial_form);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Đăng ký thất bại.";
      set_error_message(message);
    } finally {
      set_is_submitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <div className="brand-badge">Smart Stick</div>
        <h2>
          Theo dõi và bảo vệ
          <br />
          <span>người thân yêu</span>
        </h2>
        <p>
          Hệ thống giúp người khiếm thị di chuyển an toàn hơn, đồng thời cho phép
          người thân theo dõi và hỗ trợ từ xa.
        </p>
        <div className="hero-metrics">
          <div>
            <strong>24/7</strong>
            <span>Giám sát liên tục</span>
          </div>
          <div>
            <strong>SOS</strong>
            <span>Cảnh báo khẩn cấp</span>
          </div>
          <div>
            <strong>AI</strong>
            <span>Phát hiện vật cản</span>
          </div>
        </div>
        <p className="hero-footer">Powered by IoT &amp; AI Technology</p>
      </section>

      <section className="auth-panel">
        <div className="tab-row">
          <Link to="/login" className="tab-button">
            Đăng nhập
          </Link>
          <button className="tab-button active" type="button">
            Đăng ký
          </button>
        </div>

        <h1>Tạo tài khoản mới</h1>
        <p className="helper-text">Đăng ký để bắt đầu sử dụng hệ thống Smart Stick.</p>

        <form onSubmit={on_submit} className="auth-form">
          <label>
            Họ và tên
            <input
              type="text"
              value={form_state.full_name}
              onChange={(event) => update_field("full_name", event.target.value)}
              placeholder="Nguyễn Văn A"
              required
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={form_state.email}
              onChange={(event) => update_field("email", event.target.value)}
              placeholder="email@example.com"
              required
            />
          </label>

          <label>
            Số điện thoại
            <input
              type="tel"
              value={form_state.phone}
              onChange={(event) => update_field("phone", event.target.value)}
              placeholder="0912345678"
              required
              minLength={9}
            />
          </label>

          <label>
            Vai trò
            <select
              value={form_state.role}
              onChange={(event) =>
                update_field(
                  "role",
                  event.target.value as RegisterFormState["role"]
                )
              }
            >
              <option value="blind_user">Người khiếm thị</option>
              <option value="caretaker">Người nhà/Người chăm sóc</option>
            </select>
          </label>

          <label>
            Mật khẩu
            <div className="input-with-icon">
              <input
                type={is_password_visible ? "text" : "password"}
                value={form_state.password}
                onChange={(event) => update_field("password", event.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                required
                minLength={6}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={is_password_visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                onClick={() => set_is_password_visible((prev) => !prev)}
              >
                <EyeIcon is_open={is_password_visible} />
              </button>
            </div>
          </label>

          <label>
            Xác nhận mật khẩu
            <div className="input-with-icon">
              <input
                type={is_confirm_password_visible ? "text" : "password"}
                value={form_state.confirm_password}
                onChange={(event) =>
                  update_field("confirm_password", event.target.value)
                }
                placeholder="Nhập lại mật khẩu"
                required
                minLength={6}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={
                  is_confirm_password_visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                }
                onClick={() => set_is_confirm_password_visible((prev) => !prev)}
              >
                <EyeIcon is_open={is_confirm_password_visible} />
              </button>
            </div>
          </label>

          {error_message.length > 0 ? (
            <p className="status-message error">{error_message}</p>
          ) : null}

          {created_user ? (
            <p className="status-message success">
              Đăng ký thành công: {created_user.full_name} ({created_user.role})
            </p>
          ) : null}

          <button type="submit" disabled={!can_submit || is_submitting}>
            {is_submitting ? "Đang đăng ký..." : "Đăng ký"}
          </button>
        </form>

        <p className="helper-text">
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
        <p className="auth-policy">
          Bằng việc đăng ký, bạn đồng ý với <Link to="/register">Điều khoản sử dụng</Link> và{" "}
          <Link to="/register">Chính sách bảo mật</Link>.
        </p>
      </section>
    </main>
  );
}
