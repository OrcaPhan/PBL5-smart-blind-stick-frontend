import { useCallback, useEffect, useMemo, useRef } from "react";
import { GoogleMap, MarkerF, useJsApiLoader } from "@react-google-maps/api";
import { app_config } from "../../../lib/config";

const mapContainerStyle = { width: "100%", height: "100%", borderRadius: "16px" };
const defaultCenter = { lat: 21.028511, lng: 105.804817 };

interface DashboardMapProps {
  current_location: { lat: number; lng: number } | null;
  current_battery: number | null;
  is_ws_connected: boolean;
  last_updated_at: Date | null;
  // The exact time when GPS last received a valid coordinate (never resets to null)
  last_position_updated_at: Date | null;
}

export function DashboardMap({
  current_location,
  current_battery,
  is_ws_connected,
  last_updated_at,
  last_position_updated_at,
}: DashboardMapProps) {
  const { isLoaded: isMapLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: app_config.google_maps_api_key,
  });

  const map_ref = useRef<google.maps.Map | null>(null);

  const onLoadMap = useCallback((m: google.maps.Map) => { map_ref.current = m; }, []);
  const onUnmountMap = useCallback(() => { map_ref.current = null; }, []);

  // Smoothly pan the map to new position
  useEffect(() => {
    if (map_ref.current && current_location) {
      map_ref.current.panTo(current_location);
    }
  }, [current_location]);

  // Marker color: blue = live, amber = last known position (GPS offline)
  const marker_icon = useMemo(() => {
    if (!isMapLoaded || !window.google) return undefined;
    const color = is_ws_connected ? "#2563eb" : "#f59e0b";
    return {
      path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
      fillColor: color,
      fillOpacity: 1,
      strokeWeight: 1.5,
      strokeColor: "#ffffff",
      scale: 1.5,
      anchor: new window.google.maps.Point(12, 22),
    };
  }, [isMapLoaded, is_ws_connected]);

  // Format a Date as "HH:mm:ss"
  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  // Human-readable elapsed time since last GPS fix
  const elapsed = (() => {
    if (!last_position_updated_at) return null;
    const secs = Math.floor((Date.now() - last_position_updated_at.getTime()) / 1000);
    if (secs < 60) return `${secs}s trước`;
    if (secs < 3600) return `${Math.floor(secs / 60)} phút trước`;
    return `${Math.floor(secs / 3600)} giờ trước`;
  })();

  return (
    <div className="dash-panel">
      <div className="dash-panel-head">
        <div className="dash-panel-title">Vị trí theo dõi</div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span
            style={{
              width: 8, height: 8, borderRadius: "50%", display: "inline-block",
              background: is_ws_connected ? "#2563eb" : "#f59e0b",
              boxShadow: is_ws_connected ? "0 0 6px #2563eb" : undefined,
            }}
          />
          <span className="dash-muted">
            {is_ws_connected ? "Realtime GPS" : "GPS – Vị trí cuối cùng"}
          </span>
        </div>
      </div>

      <div style={{ padding: "0.9rem", height: "420px", position: "relative" }}>
        {isMapLoaded ? (
          <GoogleMap
            mapContainerStyle={mapContainerStyle}
            center={current_location || defaultCenter}
            zoom={16}
            onLoad={onLoadMap}
            onUnmount={onUnmountMap}
            options={{ disableDefaultUI: true, zoomControl: true }}
          >
            <MarkerF
              position={current_location || defaultCenter}
              icon={marker_icon}
            />
          </GoogleMap>
        ) : (
          <div className="dash-camera-placeholder">Đang tải bản đồ...</div>
        )}

        {/* Glassmorphism info overlay */}
        {isMapLoaded && (
          <div
            style={{
              position: "absolute",
              bottom: "28px",
              left: "28px",
              background: "rgba(10, 10, 20, 0.62)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              borderRadius: "12px",
              padding: "10px 14px",
              color: "#fff",
              fontSize: "0.76rem",
              display: "flex",
              flexDirection: "column",
              gap: "5px",
              zIndex: 10,
              border: "1px solid rgba(255,255,255,0.12)",
              minWidth: 200,
              pointerEvents: "none",
            }}
          >
            {/* Live / Last position status */}
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: "0.8rem" }}>
              <span
                style={{
                  width: 7, height: 7, borderRadius: "50%", display: "inline-block",
                  background: is_ws_connected ? "#2563eb" : "#f59e0b",
                  boxShadow: is_ws_connected ? "0 0 5px #2563eb" : "0 0 5px #f59e0b",
                }}
              />
              {is_ws_connected ? "Đang theo dõi realtime" : "Vị trí dừng chân cuối"}
            </div>

            {/* If offline, show when they were last seen */}
            {!is_ws_connected && last_position_updated_at && (
              <div style={{ color: "#fbbf24", fontSize: "0.72rem", fontWeight: 600 }}>
                📍 Dừng chân lúc: {fmtTime(last_position_updated_at)}
                {elapsed && <span style={{ opacity: 0.7, marginLeft: "5px" }}>({elapsed})</span>}
              </div>
            )}

            {/* Battery */}
            <div style={{ opacity: 0.85 }}>
              🔋 {current_battery !== null ? `${current_battery}%` : "--"}
            </div>

            {/* Coordinates */}
            <div style={{ opacity: 0.75, fontFamily: "monospace", fontSize: "0.72rem" }}>
              {current_location
                ? `${current_location.lat.toFixed(5)}, ${current_location.lng.toFixed(5)}`
                : "Chưa có tọa độ"}
            </div>

            {/* WS heartbeat time */}
            {last_updated_at && (
              <div style={{ opacity: 0.5, fontSize: "0.7rem" }}>
                🕐 {fmtTime(last_updated_at)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
