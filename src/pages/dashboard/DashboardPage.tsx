import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { app_config } from "../../lib/config";
import { get_current_user } from "../../services/storage/auth";
import { link_stick, link_caretaker, get_my_stick } from "../../features/linking/api";
import { toggle_camera, get_latest_result } from "../../features/camera/api";
import type { LatestResultData } from "../../features/camera/types";
import { AppSidebar } from "../../components/AppSidebar";
import { ThemeToggle } from "../../components/ThemeToggle";
import { DashboardCamera } from "./components/DashboardCamera";
import { DashboardMap } from "./components/DashboardMap";

type Role = "blind_user" | "caretaker" | string;

export function DashboardPage() {
  const user = get_current_user();
  const setup_section_ref = useRef<HTMLDivElement | null>(null);
  const relative_phone_ref = useRef<HTMLInputElement | null>(null);
  const effective_role: Role = (user?.role as Role | undefined) ?? "";

  // ── Camera ───────────────────────────────────────────────────────────────
  const [is_camera_on, set_is_camera_on] = useState(false);
  const [latest_detection, set_latest_detection] = useState<LatestResultData | null>(null);

  // ── Stick ────────────────────────────────────────────────────────────────
  const [cane_id, set_cane_id] = useState("");
  const [cane_loading, set_cane_loading] = useState(false);
  const [cane_error, set_cane_error] = useState<string | null>(null);
  const [cane_success, set_cane_success] = useState<string | null>(null);
  const [fetched_stick_id, set_fetched_stick_id] = useState<string | null>(null);

  // ── Caretaker linking ────────────────────────────────────────────────────
  const [blind_user_email, set_blind_user_email] = useState("");
  const [caretaker_loading, set_caretaker_loading] = useState(false);
  const [caretaker_error, set_caretaker_error] = useState<string | null>(null);
  const [caretaker_success, set_caretaker_success] = useState<string | null>(null);

  useEffect(() => {
    get_my_stick()
      .then((r) => set_fetched_stick_id(r.stick_id))
      .catch((e) => console.error("Failed to fetch stick:", e));
  }, []);

  const linked_stick_id = fetched_stick_id ?? cane_id;

  // ── Realtime Tracking (WebSocket) ────────────────────────────────────────
  const [current_location, set_current_location] = useState<{ lat: number; lng: number } | null>(null);
  const [current_battery, set_current_battery] = useState<number | null>(null);
  const [is_ws_connected, set_is_ws_connected] = useState(false);
  const [last_updated_at, set_last_updated_at] = useState<Date | null>(null);

  useEffect(() => {
    if (!linked_stick_id) return;

    // Thay thế http/https bằng ws/wss
    const ws_base = app_config.api_base_url.replace(/^http/, "ws");
    const wsUrl = `${ws_base}/api/hardware/ws/${linked_stick_id}`;

    let socket: WebSocket;
    let reconnectTimeout: ReturnType<typeof setTimeout>;

    const connect = () => {
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log("Đã kết nối WebSocket thành công. Đang lắng nghe tọa độ...");
        set_is_ws_connected(true);
      };

      socket.onmessage = (event) => {
        try {
          const locationData = JSON.parse(event.data);
          console.log("📍 Có vị trí mới: ", locationData);
          if (locationData.lat && locationData.lon) {
            const newPos = { lat: locationData.lat, lng: locationData.lon };
            set_current_location(newPos);
            set_last_updated_at(new Date());
          }
          if (locationData.battery !== undefined) {
            set_current_battery(locationData.battery);
          }
        } catch (e) {
          console.error("Lỗi parse WS data:", e);
        }
      };

      socket.onclose = () => {
        console.log("Mất kết nối WebSocket. Đang thử kết nối lại...");
        set_is_ws_connected(false);
        reconnectTimeout = setTimeout(connect, 3000); // Tự động reconnect sau 3 giây
      };

      socket.onerror = (error) => {
        console.error("Lỗi WebSocket: ", error);
      };
    };

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (socket) {
        socket.onclose = null; // Ngăn reconnect khi component unmount
        socket.close();
      }
    };
  }, [linked_stick_id]);

  useEffect(() => {
    if (!is_camera_on || !linked_stick_id) { set_latest_detection(null); return; }
    const interval = setInterval(async () => {
      try {
        const res = await get_latest_result(linked_stick_id);
        if (res.status === "success" && res.data) set_latest_detection(res.data);
      } catch (e) { console.error("Lỗi khi lấy kết quả AI:", e); }
    }, 1000);
    return () => clearInterval(interval);
  }, [is_camera_on, linked_stick_id]);

  const handle_toggle_camera = async (turn_on: boolean) => {
    if (!linked_stick_id) { alert("Chưa có mã gậy. Hãy liên kết gậy trước."); return; }
    set_is_camera_on(turn_on);
    try {
      await toggle_camera({ stick_id: linked_stick_id, action: turn_on ? "on" : "off" });
    } catch {
      alert("Lỗi kết nối đến gậy. Vui lòng thử lại!");
      set_is_camera_on(!turn_on);
    }
  };

  async function on_submit_add_cane() {
    if (cane_loading) return;
    set_cane_error(null); set_cane_success(null); set_cane_loading(true);
    try {
      const res = await link_stick({ stick_id: cane_id.trim() });
      set_cane_success(res.message ?? "Liên kết gậy thành công!");
      set_cane_id("");
    } catch (err) {
      set_cane_error(err instanceof Error ? err.message : "Không thể liên kết gậy.");
    } finally { set_cane_loading(false); }
  }

  async function on_submit_add_relative() {
    if (caretaker_loading) return;
    set_caretaker_error(null); set_caretaker_success(null); set_caretaker_loading(true);
    try {
      const res = await link_caretaker({ blind_user_email: blind_user_email.trim() });
      set_caretaker_success(res.message ?? "Liên kết tài khoản thành công!");
      set_blind_user_email("");
    } catch (err) {
      set_caretaker_error(err instanceof Error ? err.message : "Không thể liên kết tài khoản.");
    } finally { set_caretaker_loading(false); }
  }

  // ── Sidebar extra: linking forms ─────────────────────────────────────────
  const sidebar_extra = (
    <div ref={setup_section_ref}>
      <div className="dash-section-title">Thiết lập</div>

      {effective_role === "blind_user" && (
        <div className="dash-mini-card">
          <div className="dash-mini-title">🦯 Liên kết Gậy thông minh</div>
          <div className="dash-mini-body">
            {fetched_stick_id && (
              <div className="dash-form-success" style={{ marginBottom: "0.5rem" }}>
                Gậy: <strong>{fetched_stick_id}</strong>
              </div>
            )}
            <input
              id="input-stick-id"
              value={cane_id}
              onChange={(e) => { set_cane_id(e.target.value); set_cane_error(null); set_cane_success(null); }}
              placeholder="Nhập mã gậy (vd: STK_001)"
              disabled={cane_loading}
            />
            <button id="btn-link-stick" type="button" disabled={!cane_id.trim() || cane_loading} onClick={on_submit_add_cane}>
              {cane_loading ? "Đang liên kết…" : "Liên kết gậy"}
            </button>
            {cane_success && <div className="dash-form-success">{cane_success}</div>}
            {cane_error && <div className="dash-form-error">{cane_error}</div>}
          </div>
        </div>
      )}

      {effective_role === "caretaker" && (
        <div className="dash-mini-card">
          <div className="dash-mini-title">👥 Liên kết người khiếm thị</div>
          <div className="dash-mini-body">
            <input
              id="input-blind-email"
              ref={relative_phone_ref}
              type="email"
              value={blind_user_email}
              onChange={(e) => { set_blind_user_email(e.target.value); set_caretaker_error(null); set_caretaker_success(null); }}
              placeholder="Email người khiếm thị"
              disabled={caretaker_loading}
            />
            <button id="btn-link-caretaker" type="button" disabled={!blind_user_email.trim() || caretaker_loading} onClick={on_submit_add_relative}>
              {caretaker_loading ? "Đang liên kết…" : "Liên kết"}
            </button>
            {caretaker_success && <div className="dash-form-success">{caretaker_success}</div>}
            {caretaker_error && <div className="dash-form-error">{caretaker_error}</div>}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="dash-shell">
      <AppSidebar active="dashboard" extra_section={sidebar_extra} />

      <main className="dash-main">
        <header className="dash-topbar">
          <div>
            <div className="dash-page-title">Bảng điều khiển</div>
            <div className="dash-page-sub">Giám sát thiết bị Smart Stick theo thời gian thực</div>
          </div>
          <div className="dash-top-actions">
            <ThemeToggle />
            <button className="dash-icon" type="button" aria-label="Thông báo">🔔</button>
            <Link className="dash-icon" to="/alerts" aria-label="Cảnh báo">!</Link>
          </div>
        </header>

        <section className="dash-cards">
          <div className="dash-card">
            <div className="dash-card-kicker">Pin thiết bị</div>
            <div className="dash-card-value">{current_battery !== null ? `${current_battery}%` : "--%"}</div>
            <div className="dash-card-sub">Cập nhật qua WebSocket</div>
          </div>
          <div className="dash-card">
            <div className="dash-card-kicker">Kết nối</div>
            <div className={`dash-card-value ${is_ws_connected ? "ok" : "warn"}`}>
              {is_ws_connected ? "Online" : "Đang tìm..."}
            </div>
            <div className="dash-card-sub">Tín hiệu WebSocket</div>
          </div>
          <div className="dash-card">
            <div className="dash-card-kicker">Tốc độ</div>
            <div className="dash-card-value">2.5 km/h</div>
            <div className="dash-card-sub">Đang di chuyển</div>
          </div>
          <div className="dash-card">
            <div className="dash-card-kicker">Phát hiện</div>
            <div className="dash-card-value warn">{is_camera_on ? "Đang quét" : "Chưa bật cam"}</div>
            <div className="dash-card-sub">Phát hiện vật cản khi bật camera</div>
          </div>
        </section>

        <section className="dash-grid">
          <div className="dash-center">
            {/* Camera Stream & Detection Result */}
            <DashboardCamera 
              linked_stick_id={linked_stick_id}
              is_camera_on={is_camera_on}
              latest_detection={latest_detection}
              onToggleCamera={handle_toggle_camera}
            />

            {/* Map */}
            <DashboardMap 
              current_location={current_location}
              current_battery={current_battery}
              is_ws_connected={is_ws_connected}
              last_updated_at={last_updated_at}
            />
          </div>

          <aside className="dash-right">
            <div className="dash-panel">
              <div className="dash-panel-head">
                <div className="dash-panel-title">Thông tin thiết bị</div>
                <div className={`dash-badge ${is_ws_connected ? "ok" : "warn"}`}>
                  {is_ws_connected ? "Đang kết nối" : "Mất kết nối"}
                </div>
              </div>
              <div className="dash-info-grid">
                <div className="dash-info"><div className="k">Pin</div><div className="v">{current_battery !== null ? `${current_battery}%` : "--%"}</div></div>
                <div className="dash-info"><div className="k">Kết nối</div><div className={`v ${is_ws_connected ? "ok" : "warn"}`}>{is_ws_connected ? "Online" : "Offline"}</div></div>
                <div className="dash-info"><div className="k">Tốc độ</div><div className="v">-- km/h</div></div>
                <div className="dash-info"><div className="k">Gậy ID</div><div className="v">{fetched_stick_id ?? "—"}</div></div>
              </div>
            </div>

            <div className="dash-panel">
              <div className="dash-panel-head"><div className="dash-panel-title">Hành động nhanh</div></div>
              <div className="dash-actions">
                <button className="dash-action" type="button">Gửi cảnh báo</button>
                <button className="dash-action ghost" type="button">Xem lịch sử</button>
              </div>
            </div>

            <div className="dash-panel">
              <div className="dash-panel-head"><div className="dash-panel-title">Hoạt động gần đây</div></div>
              <div className="dash-activity">
                <div className="dash-activity-item"><strong>14:30</strong><span>Di chuyển qua Nguyễn Huệ</span></div>
                <div className="dash-activity-item"><strong>14:05</strong><span>Thiết bị online</span></div>
              </div>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
