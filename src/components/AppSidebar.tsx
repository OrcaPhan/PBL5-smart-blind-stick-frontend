import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { get_current_user, clear_current_user } from "../services/storage/auth";
import { get_my_blind_users } from "../features/linking/api";
import type { BlindUser } from "../features/linking/types";

export type ActivePage = "dashboard" | "history" | "settings";

interface AppSidebarProps {
  active: ActivePage;
  /** Slot for page-specific content in the sidebar (e.g., linking forms) */
  extra_section?: React.ReactNode;
}

function role_label(role: string): string {
  if (role === "blind_user") return "Người khiếm thị";
  if (role === "caretaker") return "Người nhà";
  return role;
}

export function AppSidebar({ active, extra_section }: AppSidebarProps) {
  const navigate = useNavigate();
  const user = get_current_user();
  const effective_role = user?.role ?? "";

  const [supervised_people, set_supervised_people] = useState<BlindUser[]>([]);
  const [expanded_user_id, set_expanded_user_id] = useState<number | null>(null);
  const [mobile_open, set_mobile_open] = useState(false);

  useEffect(() => {
    if (effective_role === "caretaker") {
      get_my_blind_users()
        .then(set_supervised_people)
        .catch((err) => console.error("Failed to fetch blind users:", err));
    }
  }, [effective_role]);

  // Close sidebar on route navigation
  function go(path: string) {
    set_mobile_open(false);
    navigate(path);
  }

  function on_logout() {
    clear_current_user();
    navigate("/login", { replace: true });
  }

  const sidebar_content = (
    <>
      {/* Brand + close button (mobile) */}
      <div className="dash-brand">
        <div className="dash-brand-dot" />
        <div style={{ flex: 1 }}>
          <div className="dash-brand-title">Smart Stick</div>
          <div className="dash-brand-sub">IoT Dashboard</div>
        </div>
        <button
          type="button"
          className="sidebar-close-btn"
          aria-label="Đóng menu"
          onClick={() => set_mobile_open(false)}
        >
          ✕
        </button>
      </div>

      {/* User info */}
      <div className="dash-section">
        <div className="dash-section-title">Tài khoản</div>
        <div className="dash-user-card">
          <div className="dash-user-avatar">👤</div>
          <div className="dash-user-meta">
            <div className="dash-user-name">{user?.full_name ?? "—"}</div>
            {user?.email && <div className="dash-user-email">{user.email}</div>}
            {user?.phone && <div className="dash-user-phone">{user.phone}</div>}
            <div className="dash-user-role">
              {effective_role ? role_label(effective_role) : "Chưa xác định"}
            </div>
          </div>
        </div>
      </div>

      {/* Supervised people (caretaker only) */}
      {effective_role === "caretaker" && (
        <div className="dash-section">
          <div className="dash-section-title">Người được giám sát</div>
          {supervised_people.length > 0 ? (
            <div className="dash-follow-list">
              {supervised_people.map((person) => (
                <div
                  key={person.id}
                  className="dash-follow-card"
                  style={{ cursor: "pointer", flexDirection: "column", alignItems: "flex-start" }}
                  onClick={() =>
                    set_expanded_user_id((p) => (p === person.id ? null : person.id))
                  }
                >
                  <div style={{ display: "flex", gap: "0.7rem", alignItems: "center", width: "100%" }}>
                    <div className="dash-follow-avatar" />
                    <div className="dash-follow-meta">
                      <div className="dash-follow-name">{person.full_name}</div>
                      <div className="dash-follow-sub">{person.email}</div>
                    </div>
                  </div>
                  {expanded_user_id === person.id && (
                    <div style={{ marginTop: "0.5rem", fontSize: "0.85rem", color: "var(--text-muted, #94a3b8)", background: "rgba(0,0,0,0.2)", padding: "0.6rem", borderRadius: "8px", width: "100%" }}>
                      <div style={{ marginBottom: "0.3rem" }}>
                        <strong>📞 SĐT:</strong> {person.phone || "Chưa cập nhật"}
                      </div>
                      <div><strong>👤 Vai trò:</strong> Người khiếm thị</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="dash-empty" style={{ padding: "0.7rem" }}>
              <div className="dash-empty-title" style={{ fontSize: "0.88rem" }}>Chưa có người giám sát</div>
            </div>
          )}
        </div>
      )}

      {/* Main nav */}
      <div className="dash-section">
        <div className="dash-section-title">Menu chính</div>
        <nav className="dash-nav">
          <button
            type="button"
            className={active === "dashboard" ? "dash-nav-item active" : "dash-nav-item"}
            onClick={() => go("/dashboard")}
          >
            <span className="dash-nav-icon">📊</span> Bảng điều khiển
          </button>
          <button
            type="button"
            className={active === "history" ? "dash-nav-item active" : "dash-nav-item"}
            onClick={() => go("/history")}
          >
            <span className="dash-nav-icon">🕐</span> Lịch sử
          </button>
          <button
            type="button"
            className={active === "settings" ? "dash-nav-item active" : "dash-nav-item"}
            onClick={() => go("/settings")}
          >
            <span className="dash-nav-icon">⚙️</span> Cài đặt
          </button>

          <button
            type="button"
            className="dash-nav-item dash-nav-logout"
            onClick={on_logout}
          >
            <span className="dash-nav-icon">↪</span> Đăng xuất
          </button>
        </nav>
      </div>

      {/* Page-specific extra content */}
      {extra_section && (
        <div className="dash-section">
          {extra_section}
        </div>
      )}
    </>
  );

  return (
    <>
      {/* ── Desktop sidebar ──────────────────────── */}
      <aside className="dash-sidebar dash-sidebar--desktop">
        {sidebar_content}
      </aside>

      {/* ── Mobile: hamburger button (shown in topbar via CSS) ── */}
      <button
        type="button"
        className="hamburger-btn"
        aria-label="Mở menu"
        onClick={() => set_mobile_open(true)}
      >
        ☰
      </button>

      {/* ── Mobile: overlay backdrop ─────────────── */}
      {mobile_open && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => set_mobile_open(false)}
        />
      )}

      {/* ── Mobile: slide-in drawer ──────────────── */}
      <aside className={`dash-sidebar dash-sidebar--mobile ${mobile_open ? "open" : ""}`}>
        {sidebar_content}
      </aside>
    </>
  );
}
