import { useState } from "react";
import { AppSidebar } from "../../components/AppSidebar";
import { ThemeToggle } from "../../components/ThemeToggle";
import { get_current_user } from "../../services/storage/auth";
import "../../styles/settings.css";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SosContact {
  id: number;
  name: string;
  phone: string;
  relation: string;
}

interface DeviceSettings {
  alert_notification: boolean;
  alert_sound: boolean;
  location_tracking: boolean;
  safety_mode: boolean;
}

// ─── Mock data ─────────────────────────────────────────────────────────────────

const MOCK_CONTACTS: SosContact[] = [
  { id: 1, name: "Nguyễn Văn B", phone: "0901234567", relation: "Con trai" },
  { id: 2, name: "Trần Thị C", phone: "0912345678", relation: "Con gái" },
  { id: 3, name: "Lê Văn D", phone: "0923456789", relation: "Cháu" },
];

// ─── Toggle switch component ──────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`sett-toggle ${checked ? "on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="sett-toggle-thumb" />
    </button>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export function SettingsPage() {
  const user = get_current_user();

  // User info
  const [full_name, set_full_name] = useState(user?.full_name ?? "");
  const [phone, set_phone] = useState(user?.phone ?? "");
  const [age, set_age] = useState("");
  const [address, set_address] = useState("");
  const [info_saved, set_info_saved] = useState(false);

  // SOS contacts
  const [contacts, set_contacts] = useState<SosContact[]>(MOCK_CONTACTS);
  const [editing_contact, set_editing_contact] = useState<SosContact | null>(null);
  const [show_add, set_show_add] = useState(false);
  const [new_name, set_new_name] = useState("");
  const [new_phone, set_new_phone] = useState("");
  const [new_relation, set_new_relation] = useState("");

  // Device settings
  const [device, set_device] = useState<DeviceSettings>({
    alert_notification: true,
    alert_sound: true,
    location_tracking: true,
    safety_mode: false,
  });

  function toggle_device(key: keyof DeviceSettings) {
    set_device((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function save_user_info() {
    // TODO: API PATCH /api/users/me
    set_info_saved(true);
    setTimeout(() => set_info_saved(false), 2000);
  }

  function add_contact() {
    if (!new_name.trim() || !new_phone.trim()) return;
    set_contacts((prev) => [
      ...prev,
      { id: Date.now(), name: new_name.trim(), phone: new_phone.trim(), relation: new_relation.trim() || "Người thân" },
    ]);
    set_new_name(""); set_new_phone(""); set_new_relation(""); set_show_add(false);
  }

  function delete_contact(id: number) {
    set_contacts((prev) => prev.filter((c) => c.id !== id));
  }

  function save_edit() {
    if (!editing_contact) return;
    set_contacts((prev) => prev.map((c) => c.id === editing_contact.id ? editing_contact : c));
    set_editing_contact(null);
  }

  return (
    <div className="dash-shell">
      <AppSidebar active="settings" />

      <main className="dash-main sett-main">
        <header className="sett-header">
          <div>
            <div className="dash-page-title">Cài đặt</div>
            <div className="dash-page-sub">Quản lý thiết bị và liên hệ khẩn cấp</div>
          </div>
          <div className="dash-top-actions">
            <ThemeToggle />
            <button type="button" className="sett-save-btn" onClick={save_user_info}>
              {info_saved ? "✓ Đã lưu" : "💾 Lưu thay đổi"}
            </button>
          </div>
        </header>

        <div className="sett-grid">
          {/* ── User info ─────────────────────────────────────────────────── */}
          <div className="sett-card">
            <div className="sett-card-head">
              <span className="sett-card-icon">👤</span>
              <div>
                <div className="sett-card-title">Thông tin người dùng</div>
                <div className="sett-card-sub">Thông tin của người sử dụng thiết bị</div>
              </div>
            </div>
            <div className="sett-form-grid">
              <div className="sett-field">
                <label className="sett-label" htmlFor="sett-fullname">Họ và tên</label>
                <input id="sett-fullname" className="sett-input" value={full_name}
                  onChange={(e) => set_full_name(e.target.value)} placeholder="Nhập họ và tên" />
              </div>
              <div className="sett-field">
                <label className="sett-label" htmlFor="sett-phone">Số điện thoại</label>
                <input id="sett-phone" className="sett-input" value={phone}
                  onChange={(e) => set_phone(e.target.value)} placeholder="Nhập số điện thoại" />
              </div>
              <div className="sett-field">
                <label className="sett-label" htmlFor="sett-age">Tuổi</label>
                <input id="sett-age" className="sett-input" value={age}
                  onChange={(e) => set_age(e.target.value)} placeholder="Nhập tuổi" type="number" min="0" max="150" />
              </div>
              <div className="sett-field">
                <label className="sett-label" htmlFor="sett-address">Địa chỉ</label>
                <input id="sett-address" className="sett-input" value={address}
                  onChange={(e) => set_address(e.target.value)} placeholder="Nhập địa chỉ" />
              </div>
            </div>
          </div>

          {/* ── SOS Contacts ─────────────────────────────────────────────── */}
          <div className="sett-card">
            <div className="sett-card-head">
              <span className="sett-card-icon sett-card-icon--red">📞</span>
              <div>
                <div className="sett-card-title">Liên hệ SOS</div>
                <div className="sett-card-sub">Danh sách người nhận khi nhấn nút SOS</div>
              </div>
              <button type="button" className="sett-add-btn" onClick={() => set_show_add(true)}>
                + Thêm
              </button>
            </div>

            {/* Add form */}
            {show_add && (
              <div className="sett-add-form">
                <div className="sett-add-form-grid">
                  <input className="sett-input" placeholder="Họ tên" value={new_name} onChange={(e) => set_new_name(e.target.value)} />
                  <input className="sett-input" placeholder="Số điện thoại" value={new_phone} onChange={(e) => set_new_phone(e.target.value)} />
                  <input className="sett-input" placeholder="Quan hệ (vd: Con trai)" value={new_relation} onChange={(e) => set_new_relation(e.target.value)} />
                </div>
                <div className="sett-add-form-actions">
                  <button type="button" className="sett-btn-confirm" onClick={add_contact}>Thêm</button>
                  <button type="button" className="sett-btn-cancel" onClick={() => set_show_add(false)}>Huỷ</button>
                </div>
              </div>
            )}

            {/* Contact list */}
            <div className="sett-contact-list">
              {contacts.map((c, idx) => (
                <div key={c.id} className="sett-contact-row">
                  {editing_contact?.id === c.id ? (
                    /* Edit inline */
                    <div className="sett-contact-edit">
                      <input className="sett-input" value={editing_contact.name}
                        onChange={(e) => set_editing_contact({ ...editing_contact, name: e.target.value })} />
                      <input className="sett-input" value={editing_contact.phone}
                        onChange={(e) => set_editing_contact({ ...editing_contact, phone: e.target.value })} />
                      <input className="sett-input" value={editing_contact.relation}
                        onChange={(e) => set_editing_contact({ ...editing_contact, relation: e.target.value })} />
                      <div className="sett-contact-edit-actions">
                        <button type="button" className="sett-btn-confirm sett-btn-sm" onClick={save_edit}>Lưu</button>
                        <button type="button" className="sett-btn-cancel sett-btn-sm" onClick={() => set_editing_contact(null)}>Huỷ</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="sett-contact-num">{idx + 1}</div>
                      <div className="sett-contact-info">
                        <div className="sett-contact-name">{c.name}</div>
                        <div className="sett-contact-sub">{c.phone} • {c.relation}</div>
                      </div>
                      <div className="sett-contact-actions">
                        <button type="button" className="sett-icon-btn" title="Chỉnh sửa" onClick={() => set_editing_contact(c)}>✏️</button>
                        <button type="button" className="sett-icon-btn sett-icon-btn--red" title="Xoá" onClick={() => delete_contact(c.id)}>🗑️</button>
                      </div>
                    </>
                  )}
                </div>
              ))}
              {contacts.length === 0 && (
                <div className="sett-contact-empty">Chưa có liên hệ SOS nào. Nhấn "+ Thêm" để bổ sung.</div>
              )}
            </div>
          </div>

          {/* ── Device settings ───────────────────────────────────────────── */}
          <div className="sett-card">
            <div className="sett-card-head">
              <span className="sett-card-icon sett-card-icon--blue">📡</span>
              <div>
                <div className="sett-card-title">Cài đặt thiết bị</div>
                <div className="sett-card-sub">Tuỳ chỉnh hoạt động của Smart Stick</div>
              </div>
            </div>
            <div className="sett-toggle-list">
              {(
                [
                  { key: "alert_notification", label: "Thông báo cảnh báo", sub: "Nhận thông báo khi có cảnh báo mới", icon: "🔔" },
                  { key: "alert_sound", label: "Âm thanh cảnh báo", sub: "Phát âm thanh khi có cảnh báo khẩn cấp", icon: "🔊" },
                  { key: "location_tracking", label: "Theo dõi vị trí", sub: "Cho phép theo dõi vị trí liên tục", icon: "📍" },
                  { key: "safety_mode", label: "Chế độ an toàn", sub: "Tự động gọi SOS sau 30 giây té ngã", icon: "🛡️" },
                ] as { key: keyof DeviceSettings; label: string; sub: string; icon: string }[]
              ).map(({ key, label, sub, icon }) => (
                <div key={key} className="sett-toggle-row">
                  <div className="sett-toggle-icon">{icon}</div>
                  <div className="sett-toggle-text">
                    <div className="sett-toggle-label">{label}</div>
                    <div className="sett-toggle-sub" style={{ color: key === "safety_mode" && device[key] ? "#fbbf24" : undefined }}>
                      {sub}
                    </div>
                  </div>
                  <Toggle checked={device[key]} onChange={() => toggle_device(key)} />
                </div>
              ))}
            </div>
          </div>

          {/* ── Stick info ────────────────────────────────────────────────── */}
          <div className="sett-card">
            <div className="sett-card-head">
              <span className="sett-card-icon sett-card-icon--green">🦯</span>
              <div>
                <div className="sett-card-title">Thông tin tài khoản</div>
                <div className="sett-card-sub">Thông tin đăng nhập hiện tại</div>
              </div>
            </div>
            <div className="sett-info-rows">
              <div className="sett-info-row">
                <span className="sett-info-key">Email</span>
                <span className="sett-info-val">{user?.email ?? "—"}</span>
              </div>
              <div className="sett-info-row">
                <span className="sett-info-key">Vai trò</span>
                <span className="sett-info-val sett-role-pill">
                  {user?.role === "blind_user" ? "Người khiếm thị" : user?.role === "caretaker" ? "Người nhà" : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
