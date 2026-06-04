import { useState, useCallback, useEffect } from "react";
import { AppSidebar } from "../../components/AppSidebar";
import { GoogleMap, Polyline, Marker, InfoWindow, useJsApiLoader } from "@react-google-maps/api";
import { app_config } from "../../lib/config";
import { http_get } from "../../services/http/client";
import { get_my_stick } from "../../features/linking/api";
import { ThemeToggle } from "../../components/ThemeToggle";
import "../../styles/history.css";

// ─── Types ────────────────────────────────────────────────────────────────────

type DateFilter = "today" | "yesterday" | "day_before" | "custom";
type HistoryTab = "detections" | "routes";

interface HistorySummaryResponse {
  total_images: number;
  available_hours: number[];
  avg_confidence: number;
}

interface DetectionImage {
  id: string;
  timestamp: string;
  hour_label: string;
  object_name: string;
  confidence: number;
  image_url: string;
  stick_id: string;
}

interface APIPoint {
  lat: number;
  lon: number;
  battery: number;
  timestamp: string;
}

interface APIRouteResponse {
  stick_id: string;
  session_start: string;
  session_end: string;
  total_points: number;
  points: APIPoint[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function get_date_label(filter: DateFilter, custom_date: string): string {
  const today = new Date();
  const fmt = (d: Date) =>
    d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  if (filter === "today") return `Hôm nay – ${fmt(today)}`;
  if (filter === "yesterday") { const d = new Date(today); d.setDate(d.getDate() - 1); return `Hôm qua – ${fmt(d)}`; }
  if (filter === "day_before") { const d = new Date(today); d.setDate(d.getDate() - 2); return `Hôm kia – ${fmt(d)}`; }
  if (custom_date) return `Ngày chọn – ${custom_date}`;
  return "Tùy chọn";
}

function filter_to_date_str(filter: DateFilter, custom_date: string): string {
  const today = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  if (filter === "today") return fmt(today);
  if (filter === "yesterday") { const d = new Date(today); d.setDate(d.getDate() - 1); return fmt(d); }
  if (filter === "day_before") { const d = new Date(today); d.setDate(d.getDate() - 2); return fmt(d); }
  return custom_date;
}

// ─── No Mock data ──────────────────────────────────────────────────────────────

// ─── Helpers ──────────────────────────────────────────────────────────────────

function confidence_color(conf: number) {
  if (conf >= 90) return "#34d399";
  if (conf >= 75) return "#fbbf24";
  return "#f87171";
}

function calculateDistance(points: APIPoint[]) {
  if (points.length < 2) return 0;
  let dist = 0;
  const toRad = (value: number) => (value * Math.PI) / 180;
  for (let i = 0; i < points.length - 1; i++) {
    const R = 6371; // km
    const dLat = toRad(points[i+1].lat - points[i].lat);
    const dLon = toRad(points[i+1].lon - points[i].lon);
    const lat1 = toRad(points[i].lat);
    const lat2 = toRad(points[i+1].lat);
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.sin(dLon/2) * Math.sin(dLon/2) * Math.cos(lat1) * Math.cos(lat2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    dist += R * c;
  }
  return dist;
}

// ─── Split GPS points into sessions by 15-minute gap ─────────────────────────
const SESSION_GAP_MS = 15 * 60 * 1000; // 15 minutes

function splitIntoSessions(points: APIPoint[]): APIPoint[][] {
  if (points.length === 0) return [];
  const sessions: APIPoint[][] = [];
  let current: APIPoint[] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const prev_ms = new Date(points[i - 1].timestamp).getTime();
    const curr_ms = new Date(points[i].timestamp).getTime();
    if (curr_ms - prev_ms >= SESSION_GAP_MS) {
      // Gap ≥ 15 min → close current session, start new one
      sessions.push(current);
      current = [points[i]];
    } else {
      current.push(points[i]);
    }
  }
  sessions.push(current);
  return sessions;
}

function fmt_time(ts: string) {
  return new Date(ts).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

// ─── API Functions ───────────────────────────────────────────────

async function fetch_history_summary(stick_id: string, date: string): Promise<HistorySummaryResponse | null> {
  try {
    return await http_get<HistorySummaryResponse>(`/api/history/summary?stick_id=${stick_id}&date=${date}`, true);
  } catch (error) {
    console.error("Failed to fetch summary", error);
    return null;
  }
}

async function fetch_detections(stick_id: string, date: string, hour: number): Promise<DetectionImage[]> {
  try {
    return await http_get<DetectionImage[]>(`/api/history/detections?stick_id=${stick_id}&date=${date}&hour=${hour}`, true);
  } catch (error) {
    console.error(`Failed to fetch detections for hour ${hour}`, error);
    return [];
  }
}

// ─── Detection section ────────────────────────────────────────────────────────

function DetectionSection({ date_str }: { date_str: string }) {
  const [stick_id, set_stick_id] = useState<string | null>(null);
  const [selected_img, set_selected_img] = useState<DetectionImage | null>(null);
  const [summary, set_summary] = useState<HistorySummaryResponse | null>(null);
  const [loaded_data, set_loaded_data] = useState<Record<number, DetectionImage[]>>({});
  const [expanded_hours, set_expanded_hours] = useState<number[]>([]);
  const [loading_hours, set_loading_hours] = useState<number[]>([]);
  const [loading_summary, set_loading_summary] = useState(false);

  // Lấy stick_id của user
  useEffect(() => {
    get_my_stick()
      .then(res => set_stick_id(res.stick_id))
      .catch(() => set_stick_id("STK001")); // Fallback tạm nếu lỗi hoặc là caretaker chưa có gậy mặc định
  }, []);

  // When date changes, fetch summary
  useEffect(() => {
    if (!stick_id) return;
    
    set_loading_summary(true);
    set_summary(null);
    set_loaded_data({});
    set_expanded_hours([]);
    
    fetch_history_summary(stick_id, date_str).then((res) => {
      set_summary(res);
      set_loading_summary(false);
      
      const hours = res?.available_hours || [];
      // Auto load first hour
      if (hours.length > 0) {
        const first_hour = hours[0];
        set_expanded_hours([first_hour]);
        set_loading_hours([first_hour]);
        fetch_detections(stick_id, date_str, first_hour).then((data) => {
          set_loaded_data(prev => ({ ...prev, [first_hour]: data }));
          set_loading_hours(prev => prev.filter(h => h !== first_hour));
        });
      }
    });
  }, [date_str, stick_id]);

  const handle_toggle_hour = async (hour: number, current_date: string) => {
    if (!stick_id) return;
    
    // If already expanded, collapse it
    if (expanded_hours.includes(hour)) {
      set_expanded_hours(prev => prev.filter(h => h !== hour));
      return;
    }
    
    // Expand it
    set_expanded_hours(prev => [...prev, hour]);
    
    // If not loaded yet, fetch it
    if (!loaded_data[hour] && !loading_hours.includes(hour)) {
      set_loading_hours(prev => [...prev, hour]);
      try {
        const data = await fetch_detections(stick_id, current_date, hour);
        set_loaded_data(prev => ({ ...prev, [hour]: data }));
      } finally {
        set_loading_hours(prev => prev.filter(h => h !== hour));
      }
    }
  };

  const format_hour_label = (h: number) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(h)}:00 – ${pad(h + 1)}:00`;
  };

  if (loading_summary) {
    return <div className="hist-empty"><div className="hist-empty-sub">Đang tải dữ liệu...</div></div>;
  }

  const hours = summary?.available_hours || [];

  if (!hours.length) {
    return (
      <div className="hist-empty">
        <div className="hist-empty-icon">📷</div>
        <div className="hist-empty-title">Không có hình ảnh phát hiện</div>
        <div className="hist-empty-sub">Chưa ghi nhận dữ liệu vào {date_str}</div>
      </div>
    );
  }

  return (
    <div className="hist-detect-wrap">
      <div className="hist-stat-row">
        <div className="hist-stat-chip"><span className="hist-stat-icon">🖼️</span><span>{summary?.total_images ?? 0} hình ảnh</span></div>
        <div className="hist-stat-chip"><span className="hist-stat-icon">🕐</span><span>{hours.length} khung giờ</span></div>
        <div className="hist-stat-chip">
          <span className="hist-stat-icon">🎯</span>
          <span>TB {summary?.avg_confidence?.toFixed(1) ?? "0.0"}%</span>
        </div>
      </div>

      <div className="hist-hour-list">
        {hours.map((hour) => {
          const is_expanded = expanded_hours.includes(hour);
          const is_loading = loading_hours.includes(hour);
          const images = loaded_data[hour];
          const has_data = !!images;

          return (
            <div key={hour} className="hist-hour-block">
              <button 
                type="button" 
                className="hist-hour-label" 
                onClick={() => handle_toggle_hour(hour, date_str)}
                style={{ background: "transparent", border: "none", width: "100%", padding: 0, cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <span className="hist-hour-dot" style={{ opacity: is_expanded ? 1 : 0.5 }} />
                <span>{format_hour_label(hour)}</span>
                <span style={{ fontSize: "0.8rem", color: "#64748b", marginLeft: "0.5rem" }}>
                  {is_expanded ? "▼" : "▶"}
                </span>
                
                <span className="hist-hour-count" style={{ marginLeft: "auto" }}>
                  {has_data ? `${images.length} ảnh` : "Có dữ liệu"}
                </span>
              </button>
              
              {is_expanded && (
                <div style={{ marginTop: "0.5rem" }}>
                  {is_loading ? (
                    <div style={{ padding: "1rem", color: "#64748b", fontSize: "0.85rem", textAlign: "center" }}>Đang tải ảnh...</div>
                  ) : has_data && images.length > 0 ? (
                    <div className="hist-img-grid">
                      {images.map((img) => (
                        <button key={img.id} type="button" className="hist-img-card" onClick={() => set_selected_img(img)}>
                          <div className="hist-img-wrap">
                            <img src={img.image_url} alt={img.object_name} className="hist-img" />
                            <div className="hist-img-badge" style={{ background: confidence_color(img.confidence) + "22", borderColor: confidence_color(img.confidence) + "55", color: confidence_color(img.confidence) }}>
                              {img.confidence.toFixed(1)}%
                            </div>
                          </div>
                          <div className="hist-img-meta">
                            <div className="hist-img-class">{img.object_name}</div>
                            <div className="hist-img-time">{new Date(img.timestamp).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : has_data && images.length === 0 ? (
                     <div style={{ padding: "1rem", color: "#64748b", fontSize: "0.85rem", textAlign: "center" }}>Không có ảnh trong khung giờ này.</div>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selected_img && (
        <div className="hist-lightbox" onClick={() => set_selected_img(null)}>
          <div className="hist-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="hist-lightbox-close" onClick={() => set_selected_img(null)}>✕</button>
            <img src={selected_img.image_url} alt={selected_img.object_name} className="hist-lightbox-img" />
            <div className="hist-lightbox-info">
              <div className="hist-lightbox-title">{selected_img.object_name}</div>
              <div className="hist-lightbox-meta-row">
                <span>{new Date(selected_img.timestamp).toLocaleString("vi-VN")}</span>
                <span className="hist-lightbox-conf" style={{ color: confidence_color(selected_img.confidence) }}>
                  Độ tin cậy: {selected_img.confidence.toFixed(1)}%
                </span>
              </div>
              <div className="hist-lightbox-sub">Gậy: {selected_img.stick_id}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Route section: compact list + map ───────────────────────────────────────

const routeMapStyle = { width: "100%", height: "100%", borderRadius: "16px" };

const polylineOptions = {
  strokeColor: "#10b981",
  strokeOpacity: 0.9,
  strokeWeight: 5,
};

// Màu cho từng lộ trình (tuần hoàn)
const SESSION_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

function RouteSection({ date_str }: { date_str: string }) {
  const [stick_id, set_stick_id] = useState<string | null>(null);
  const [route_data, set_route_data] = useState<APIRouteResponse | null>(null);
  const [loading, set_loading] = useState(true);
  const [hovered_point, set_hovered_point] = useState<APIPoint | null>(null);
  const [selected_session_idx, set_selected_session_idx] = useState(0);

  // Lấy stick_id của user
  useEffect(() => {
    get_my_stick()
      .then(res => set_stick_id(res.stick_id))
      .catch(() => set_stick_id("STK001"));
  }, []);

  useEffect(() => {
    if (!stick_id) return;
    set_loading(true);
    set_selected_session_idx(0);
    const startStr = `${date_str}T00:00:00`;
    const endStr = `${date_str}T23:59:59`;

    http_get<APIRouteResponse>(`/api/hardware/${stick_id}/session-route?session_start=${startStr}&session_end=${endStr}`, true)
      .then(res => set_route_data(res))
      .catch(err => { console.error(err); set_route_data(null); })
      .finally(() => set_loading(false));
  }, [date_str, stick_id]);

  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: app_config.google_maps_api_key,
  });
  const [, setMap] = useState<google.maps.Map | null>(null);
  const onLoad = useCallback((m: google.maps.Map) => setMap(m), []);
  const onUnmount = useCallback(() => setMap(null), []);

  if (loading) {
    return (
      <div className="hist-empty">
        <div className="hist-empty-sub">Đang tải dữ liệu lộ trình...</div>
      </div>
    );
  }

  const all_points = route_data?.points || [];

  if (!all_points.length) {
    return (
      <div className="hist-empty">
        <div className="hist-empty-icon">🗺️</div>
        <div className="hist-empty-title">Không có dữ liệu lộ trình</div>
        <div className="hist-empty-sub">Chưa ghi nhận GPS vào {date_str}</div>
      </div>
    );
  }

  // ── Tách điểm thành nhiều lộ trình theo khoảng cách 15 phút ──
  const sessions = splitIntoSessions(all_points);
  const sel_idx = Math.min(selected_session_idx, sessions.length - 1);
  const sel_points = sessions[sel_idx];
  const total_km_all = sessions.reduce((s, pts) => s + calculateDistance(pts), 0);
  const sel_km = calculateDistance(sel_points);

  const sel_map_points = sel_points.map(p => ({ lat: p.lat, lng: p.lon }));
  const map_center = sel_map_points.length > 0
    ? sel_map_points[Math.floor(sel_map_points.length / 2)]
    : { lat: 16.0748, lng: 108.1512 };
  const sel_color = SESSION_COLORS[sel_idx % SESSION_COLORS.length];

  return (
    <div>
      {/* Summary chips */}
      <div className="hist-stat-row">
        <div className="hist-stat-chip"><span>🛣️</span><span>{sessions.length} lộ trình</span></div>
        <div className="hist-stat-chip"><span>📍</span><span>{total_km_all.toFixed(2)} km tổng</span></div>
        <div className="hist-stat-chip"><span>🎯</span><span>{all_points.length} điểm GPS</span></div>
      </div>

      {/* Two-column layout */}
      <div className="hist-route-layout">
        {/* Left: compact route list */}
        <div className="hist-route-sidebar">
          <div className="hist-route-sidebar-title">Danh sách lộ trình</div>
          <div className="hist-route-compact-list">
            {sessions.map((sess, idx) => {
              const km = calculateDistance(sess);
              const color = SESSION_COLORS[idx % SESSION_COLORS.length];
              const start_t = fmt_time(sess[0].timestamp);
              const end_t = fmt_time(sess[sess.length - 1].timestamp);
              const is_active = idx === sel_idx;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`hist-route-compact-card ${is_active ? "active" : ""}`}
                  onClick={() => { set_selected_session_idx(idx); set_hovered_point(null); }}
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <div className="hist-rcc-left">
                    <div className="hist-rcc-num" style={{ background: color }}>{idx + 1}</div>
                    <div>
                      <div className="hist-rcc-time">{start_t} – {end_t}</div>
                      <div className="hist-rcc-stats">
                        <span>📍 {km.toFixed(2)} km</span>
                        <span>🔘 {sess.length} điểm</span>
                      </div>
                    </div>
                  </div>
                  {is_active && <div className="hist-rcc-active-dot" style={{ background: color }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Map */}
        <div className="hist-route-map-panel">
          <div className="hist-route-map-header">
            <div className="hist-route-map-title">🗺️ Lộ trình #{sel_idx + 1}</div>
            <div className="hist-route-map-meta">
              {fmt_time(sel_points[0].timestamp)} – {fmt_time(sel_points[sel_points.length - 1].timestamp)}
              &nbsp;·&nbsp;{sel_km.toFixed(2)} km
              &nbsp;·&nbsp;{sel_points.length} điểm
            </div>
          </div>
          <div className="hist-route-map-body">
            {isLoaded ? (
              <GoogleMap
                mapContainerStyle={routeMapStyle}
                center={map_center}
                zoom={16}
                onLoad={onLoad}
                onUnmount={onUnmount}
                options={{ disableDefaultUI: true, zoomControl: true }}
              >
                {/* Route polyline – chỉ vẽ lộ trình đang chọn */}
                <Polyline
                  path={sel_map_points}
                  options={{ strokeColor: sel_color, strokeOpacity: 0.9, strokeWeight: 5 }}
                />

                {/* Markers cho từng điểm */}
                {sel_points.map((pt, i) => (
                  <Marker
                    key={i}
                    position={{ lat: pt.lat, lng: pt.lon }}
                    icon={{
                      path: google.maps.SymbolPath.CIRCLE,
                      scale: 5,
                      fillColor: sel_color,
                      fillOpacity: 1,
                      strokeWeight: 2,
                      strokeColor: "#ffffff",
                    }}
                    onMouseOver={() => set_hovered_point(pt)}
                    onMouseOut={() => set_hovered_point(null)}
                  />
                ))}

                {hovered_point && (
                  <InfoWindow
                    position={{ lat: hovered_point.lat, lng: hovered_point.lon }}
                    onCloseClick={() => set_hovered_point(null)}
                  >
                    <div style={{ padding: "4px", color: "#000" }}>
                      <div style={{ fontWeight: "bold", marginBottom: "4px" }}>Thông tin điểm GPS</div>
                      <div>⏰ {new Date(hovered_point.timestamp).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>
                      <div>🔋 Pin: {hovered_point.battery}%</div>
                      <div>📍 {hovered_point.lat.toFixed(5)}, {hovered_point.lon.toFixed(5)}</div>
                    </div>
                  </InfoWindow>
                )}

                {/* Marker điểm bắt đầu */}
                {sel_map_points.length > 0 && (
                  <Marker
                    position={sel_map_points[0]}
                    label={{ text: "S", color: "#fff", fontWeight: "bold" }}
                  />
                )}
                {/* Marker điểm kết thúc */}
                {sel_map_points.length > 1 && (
                  <Marker
                    position={sel_map_points[sel_map_points.length - 1]}
                    label={{ text: "E", color: "#fff", fontWeight: "bold" }}
                  />
                )}
              </GoogleMap>
            ) : (
              <div className="hist-route-map-placeholder">
                <div style={{ color: "#64748b" }}>Đang tải bản đồ...</div>
              </div>
            )}
          </div>

          {/* GPS points timeline – chỉ hiện lộ trình đang chọn */}
          <div className="hist-route-points-strip">
            {sel_points.map((pt, i) => (
              <div key={i} className="hist-rps-item">
                <div className="hist-rps-dot" style={{ background: sel_color }} />
                <span className="hist-rps-time">{new Date(pt.timestamp).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                <span className="hist-rps-coord">{pt.lat.toFixed(5)}, {pt.lon.toFixed(5)}</span>
                <span className="hist-rps-speed">🔋 {pt.battery}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export function HistoryPage() {
  const [active_tab, set_active_tab] = useState<HistoryTab>("detections");
  const [date_filter, set_date_filter] = useState<DateFilter>("today");
  const [custom_date, set_custom_date] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });

  const date_str = filter_to_date_str(date_filter, custom_date);
  const date_label = get_date_label(date_filter, custom_date);

  return (
    <div className="dash-shell">
      <AppSidebar active="history" />

      <main className="dash-main hist-main">
        <header className="hist-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div className="dash-page-title">Lịch sử</div>
            <div className="dash-page-sub">Hình ảnh phát hiện & lộ trình di chuyển của gậy</div>
          </div>
          <div className="dash-top-actions">
            <ThemeToggle />
          </div>
        </header>

        {/* Date filter bar */}
        <div className="hist-filter-bar">
          <div className="hist-date-tabs">
            {(["today", "yesterday", "day_before"] as DateFilter[]).map((f) => {
              const labels: Record<string, string> = { today: "Hôm nay", yesterday: "Hôm qua", day_before: "Hôm kia" };
              return (
                <button key={f} type="button" className={`hist-date-tab ${date_filter === f ? "active" : ""}`} onClick={() => set_date_filter(f)}>
                  {labels[f]}
                </button>
              );
            })}
            <button type="button" className={`hist-date-tab ${date_filter === "custom" ? "active" : ""}`} onClick={() => set_date_filter("custom")}>
              📅 Tùy chọn
            </button>
          </div>
          {date_filter === "custom" && (
            <div className="hist-custom-date">
              <input type="date" id="hist-date-picker" className="hist-date-input" value={custom_date}
                max={new Date().toISOString().split("T")[0]} onChange={(e) => set_custom_date(e.target.value)} />
            </div>
          )}
          <div className="hist-date-label">{date_label}</div>
        </div>

        {/* Tab switcher */}
        <div className="hist-content-tabs">
          <button type="button" className={`hist-content-tab ${active_tab === "detections" ? "active" : ""}`} onClick={() => set_active_tab("detections")}>
            <span className="hist-tab-icon">📷</span> Hình ảnh phát hiện
          </button>
          <button type="button" className={`hist-content-tab ${active_tab === "routes" ? "active" : ""}`} onClick={() => set_active_tab("routes")}>
            <span className="hist-tab-icon">🗺️</span> Lộ trình di chuyển
          </button>
        </div>

        <div className="hist-body">
          {active_tab === "detections"
            ? <DetectionSection date_str={date_str} />
            : <RouteSection date_str={date_str} />
          }
        </div>
      </main>
    </div>
  );
}
