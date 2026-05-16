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
}

export function DashboardMap({
  current_location,
  current_battery,
  is_ws_connected,
  last_updated_at,
}: DashboardMapProps) {
  const { isLoaded: isMapLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: app_config.google_maps_api_key
  });
  
  const map_ref = useRef<google.maps.Map | null>(null);

  const onLoadMap = useCallback((m: google.maps.Map) => {
    map_ref.current = m;
  }, []);
  
  const onUnmountMap = useCallback(() => {
    map_ref.current = null;
  }, []);

  // Di chuyển bản đồ mượt đến vị trí mới thay vì re-center toàn bộ (tránh nhảy)
  useEffect(() => {
    if (map_ref.current && current_location) {
      map_ref.current.panTo(current_location);
    }
  }, [current_location]);

  // Dùng vector CIRCLE chuẩn của Google Maps (giống bên HistoryPage) thay vì SVG custom để đảm bảo hiển thị 100%
  const marker_icon = useMemo(() => {
    if (!isMapLoaded || !window.google) return undefined;
    const color = is_ws_connected ? "#10b981" : "#ea4335"; // Xanh lá nếu online, Đỏ nếu offline
    
    return {
      path: window.google.maps.SymbolPath.CIRCLE,
      scale: 8,
      fillColor: color,
      fillOpacity: 1,
      strokeWeight: 3,
      strokeColor: "#ffffff",
    };
  }, [isMapLoaded, is_ws_connected]);

  return (
    <div className="dash-panel">
      <div className="dash-panel-head">
        <div className="dash-panel-title">Vị trí theo dõi</div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{
            width: 8, height: 8, borderRadius: "50%", display: "inline-block",
            background: is_ws_connected ? "#10b981" : "#f59e0b",
            boxShadow: is_ws_connected ? "0 0 6px #10b981" : undefined,
          }} />
          <span className="dash-muted">{is_ws_connected ? "Realtime GPS" : "GPS – Ngừng cập nhật"}</span>
        </div>
      </div>

      {/* Bản đồ + overlay */}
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
            {/* Marker dạng đinh ghim SVG – tạo từ useMemo */}
            <MarkerF
              position={current_location || defaultCenter}
              icon={marker_icon}
            />
          </GoogleMap>
        ) : (
          <div className="dash-camera-placeholder">Đang tải bản đồ...</div>
        )}

        {/* Glassmorphism overlay – góc trái dưới bản đồ */}
        {isMapLoaded && (
          <div style={{
            position: "absolute",
            bottom: "28px",
            left: "28px",
            background: "rgba(10, 10, 20, 0.6)",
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
            minWidth: 180,
            pointerEvents: "none",
          }}>
            {/* Trạng thái */}
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: "0.8rem" }}>
              <span style={{
                width: 7, height: 7, borderRadius: "50%", display: "inline-block",
                background: is_ws_connected ? "#10b981" : "#f59e0b",
                boxShadow: is_ws_connected ? "0 0 5px #10b981" : undefined,
              }} />
              {is_ws_connected ? "Đang theo dõi" : "Vị trí cuối"}
            </div>
            {/* Pin */}
            <div style={{ opacity: 0.85 }}>
              🔋 {current_battery !== null ? `${current_battery}%` : "--"}
            </div>
            {/* Tọa độ */}
            <div style={{ opacity: 0.75, fontFamily: "monospace", fontSize: "0.72rem" }}>
              {current_location
                ? `${current_location.lat.toFixed(5)}, ${current_location.lng.toFixed(5)}`
                : "Chưa có tọa độ"}
            </div>
            {/* Giờ cập nhật */}
            {last_updated_at && (
              <div style={{ opacity: 0.55, fontSize: "0.7rem" }}>
                🕐 {last_updated_at.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
