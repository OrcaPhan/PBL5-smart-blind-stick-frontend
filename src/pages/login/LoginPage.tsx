import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login_user } from "../../features/auth/api";
import type { LoginRequest, LoginUser } from "../../features/auth/types";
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

interface LoginFormState {
  email: string;
  password: string;
}

const initial_form: LoginFormState = {
  email: "",
  password: ""
};

export function LoginPage() {
  const navigate = useNavigate();
  const [form_state, set_form_state] = useState<LoginFormState>(initial_form);
  const [is_submitting, set_is_submitting] = useState(false);
  const [error_message, set_error_message] = useState("");
  const [logged_in_user, set_logged_in_user] = useState<LoginUser | null>(
    null
  );
  const [is_password_visible, set_is_password_visible] = useState(false);

  const can_submit = useMemo(() => {
    return form_state.email.trim().length > 0 && form_state.password.length >= 6;
  }, [form_state]);

  async function on_submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    set_error_message("");
    set_logged_in_user(null);
    set_is_submitting(true);

    try {
      const payload: LoginRequest = {
        email: form_state.email.trim(),
        password: form_state.password
      };
      const response = await login_user(payload);
      set_logged_in_user(response.user);
      set_current_user(response.user);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Đăng nhập thất bại.";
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
          Hệ thống Smart Stick giúp người khiếm thị di chuyển an toàn hơn, đồng
          thời cho phép người thân theo dõi và hỗ trợ từ xa.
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
          <button className="tab-button active" type="button">
            Đăng nhập
          </button>
          <Link to="/register" className="tab-button">
            Đăng ký
          </Link>
        </div>

        <h1>Chào mừng trở lại</h1>
        <p className="helper-text">Đăng nhập để tiếp tục theo dõi thiết bị Smart Stick.</p>

        <form onSubmit={on_submit} className="auth-form">
          <label>
            Email
            <input
              type="email"
              value={form_state.email}
              onChange={(event) =>
                set_form_state((prev) => ({ ...prev, email: event.target.value }))
              }
              placeholder="email@example.com"
              required
            />
          </label>

          <label>
            Mật khẩu
            <div className="input-with-icon">
              <input
                type={is_password_visible ? "text" : "password"}
                value={form_state.password}
                onChange={(event) =>
                  set_form_state((prev) => ({
                    ...prev,
                    password: event.target.value
                  }))
                }
                placeholder="******"
                minLength={6}
                required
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

          <p className="form-link-row">
            <Link to="/login">Quên mật khẩu?</Link>
          </p>

          {error_message.length > 0 ? (
            <p className="status-message error">{error_message}</p>
          ) : null}

          {logged_in_user ? (
            <p className="status-message success">
              Đăng nhập thành công: {logged_in_user.full_name} ({logged_in_user.role})
            </p>
          ) : null}

          <button type="submit" disabled={!can_submit || is_submitting}>
            {is_submitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <p className="helper-text switch-auth-text">
          Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </p>
      </section>
    </main>
  );
}
