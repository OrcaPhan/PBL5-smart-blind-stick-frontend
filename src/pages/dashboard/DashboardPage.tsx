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
import { DashboardIMU } from "./components/DashboardIMU";
import { Dashboard3D } from "./components/Dashboard3D";

import { http_get } from "../../services/http/client";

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

  // ── IMU States ───────────────────────────────────────────────────────────
  const [imu_activity, set_imu_activity] = useState<string | null>(null);
  const [imu_velocity, set_imu_velocity] = useState<string | null>(null);
  const [imu_tilt, set_imu_tilt] = useState<number | null>(null);
  const [imu_acc_g, set_imu_acc_g] = useState<number | null>(null);
  const [imu_gyro, set_imu_gyro] = useState<number | null>(null);
  const [imu_pitch, set_imu_pitch] = useState<number | null>(null);
  const [imu_roll, set_imu_roll] = useState<number | null>(null);

  // ── Fall Detection State ──────────────────────────────────────────────────
  interface FallAlertDetails {
    max_impact_ms2: number;
    current_tilt_deg: number;
    message: string;
    timestamp: string;
  }
  const [fall_alert, set_fall_alert] = useState<FallAlertDetails | null>(null);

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
  // last_known_location never resets to null — preserves last valid GPS position
  // so the map always shows where the user was, even when GPS stops sending.
  const [last_known_location, set_last_known_location] = useState<{ lat: number; lng: number } | null>(null);
  const [last_position_updated_at, set_last_position_updated_at] = useState<Date | null>(null);
  const [current_battery, set_current_battery] = useState<number | null>(null);
  const [is_ws_connected, set_is_ws_connected] = useState(false);
  const [last_updated_at, set_last_updated_at] = useState<Date | null>(null);

  // Load last known location from sessionStorage & Fetch latest from DB as fallback when offline
  useEffect(() => {
    if (!linked_stick_id) return;
    
    // 1. Try loading from sessionStorage first (instant cache)
    try {
      const storedLocation = sessionStorage.getItem(`gps_location_${linked_stick_id}`);
      const storedUpdatedAt = sessionStorage.getItem(`gps_updated_at_${linked_stick_id}`);
      if (storedLocation) {
        const parsed = JSON.parse(storedLocation);
        set_last_known_location(parsed);
        set_current_location(parsed);
      }
      if (storedUpdatedAt) {
        set_last_position_updated_at(new Date(storedUpdatedAt));
      }
    } catch (e) {
      console.error("Lỗi đọc dữ liệu định vị từ sessionStorage:", e);
    }

    // 2. Fetch last known position & battery from API history
    http_get<{ stick_id: string; lat: number; lon: number; battery: number; timestamp: string | null }>(
      `/api/hardware/${linked_stick_id}/current-location`,
      true
    )
      .then((res) => {
        if (res && res.lat !== undefined && res.lon !== undefined) {
          const newPos = { lat: res.lat, lng: res.lon };
          set_current_location(newPos);
          set_last_known_location(newPos);
          if (res.timestamp) {
            const updatedTime = new Date(res.timestamp);
            set_last_position_updated_at(updatedTime);
            set_last_updated_at(updatedTime);
          }
          if (res.battery !== undefined) {
            set_current_battery(res.battery);
          }
        }
      })
      .catch((err) => {
        console.warn("Không lấy được vị trí lịch sử cũ từ API:", err);
      });
  }, [linked_stick_id]);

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
          const payload = JSON.parse(event.data);
          console.log("📍 Nhận dữ liệu WS: ", payload);

          // Handle Activity Update
          if (payload.event === "ACTIVITY_UPDATE") {
            const sensorData = payload.data || {};
            set_imu_activity(sensorData.activity ?? null);
            set_imu_velocity(sensorData.velocity ?? null);
            set_imu_tilt(sensorData.tilt_deg ?? null);
            set_imu_acc_g(sensorData.acc_magnitude_g ?? null);
            set_imu_gyro(sensorData.gyro_magnitude_degs ?? null);
            set_imu_pitch(sensorData.pitch_calibrated ?? sensorData.pitch_deg ?? null);
            set_imu_roll(sensorData.roll_calibrated ?? sensorData.roll_deg ?? null);
            if (payload.timestamp) {
              set_last_updated_at(new Date(payload.timestamp));
            }
          }
          // Handle Fall Detection
          else if (payload.event === "FALL_DETECTION") {
            const details = payload.details || {};
            set_fall_alert({
              max_impact_ms2: details.max_impact_ms2 ?? 0,
              current_tilt_deg: details.current_tilt_deg ?? 0,
              message: payload.message ?? "Cảnh báo khẩn cấp: Phát hiện người dùng gậy bị té ngã!",
              timestamp: payload.timestamp ?? new Date().toISOString(),
            });
            // Update activity state immediately to show warning in widget
            set_imu_activity("Gậy bị đổ/Rơi");
          }

          // Backwards compatibility/support for position and battery updates
          if (payload.lat && payload.lon) {
            const newPos = { lat: payload.lat, lng: payload.lon };
            set_current_location(newPos);
            // Always update last_known_location — this never goes null
            set_last_known_location(newPos);
            const now = new Date();
            set_last_position_updated_at(now);
            set_last_updated_at(now);

            // Save to sessionStorage
            if (linked_stick_id) {
              try {
                sessionStorage.setItem(`gps_location_${linked_stick_id}`, JSON.stringify(newPos));
                sessionStorage.setItem(`gps_updated_at_${linked_stick_id}`, now.toISOString());
              } catch (e) {
                console.error("Lỗi lưu dữ liệu định vị vào sessionStorage:", e);
              }
            }
          }
          if (payload.battery !== undefined) {
            set_current_battery(payload.battery);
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
            <div className="dash-card-value">{imu_velocity || "--"}</div>
            <div className="dash-card-sub">Vận tốc di chuyển</div>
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

            {/* IMU Telemetry Panel */}
            <DashboardIMU
              activity={imu_activity}
              velocity={imu_velocity}
              tilt_deg={imu_tilt}
              acc_magnitude_g={imu_acc_g}
              gyro_magnitude_degs={imu_gyro}
            />

            {/* Real-time 3D Smart Cane Simulation */}
            <Dashboard3D
              stickId={linked_stick_id}
              pitch_calibrated={imu_pitch}
              roll_calibrated={imu_roll}
            />

            {/* Map */}
            <DashboardMap
              current_location={last_known_location}
              current_battery={current_battery}
              is_ws_connected={is_ws_connected}
              last_updated_at={last_updated_at}
              last_position_updated_at={last_position_updated_at}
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
                <div className="dash-info"><div className="k">Tốc độ</div><div className="v">{imu_velocity || "—"}</div></div>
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

      {/* Connection Status Badge (Floating in Corner) */}
      <div className="ws-status-badge-floating">
        <span className={`ws-status-dot ${is_ws_connected ? "connected" : "disconnected"}`} />
        <span>{is_ws_connected ? "Connected" : "Disconnected"}</span>
      </div>

      {/* Emergency Fall Alarm Modal */}
      {fall_alert && (
        <div className="fall-modal-overlay">
          <div className="fall-modal-card">
            <div className="fall-modal-glow" />
            <span className="fall-warning-icon">⚠️</span>
            <h2>CẢNH BÁO TÉ NGÃ!</h2>
            <div className="fall-modal-msg">
              {fall_alert.message}
            </div>

            <div className="fall-modal-details">
              <div className="fall-detail-row">
                <span>Lực va chạm (Impact Force):</span>
                <span>{fall_alert.max_impact_ms2.toFixed(2)} m/s²</span>
              </div>
              <div className="fall-detail-row">
                <span>Góc nghiêng (Tilt Angle):</span>
                <span>{fall_alert.current_tilt_deg.toFixed(1)}°</span>
              </div>
              <div className="fall-detail-row">
                <span>Thời gian (Timestamp):</span>
                <span>{new Date(fall_alert.timestamp).toLocaleString("vi-VN")}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-ack-dismiss"
              onClick={() => set_fall_alert(null)}
            >
              ACKNOWLEDGE & DISMISS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
