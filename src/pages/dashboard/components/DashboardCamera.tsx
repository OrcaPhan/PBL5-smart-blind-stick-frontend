import { useMemo } from "react";
import { app_config } from "../../../lib/config";
import type { LatestResultData } from "../../../features/camera/types";

interface DashboardCameraProps {
  linked_stick_id: string | null;
  is_camera_on: boolean;
  latest_detection: LatestResultData | null;
  onToggleCamera: (turn_on: boolean) => void;
}

export function DashboardCamera({
  linked_stick_id,
  is_camera_on,
  latest_detection,
  onToggleCamera,
}: DashboardCameraProps) {
  const stream_src = useMemo(() => {
    if (!is_camera_on || !linked_stick_id) return "";
    const url = new URL(
      `${app_config.api_base_url}/api/camera/stream/${encodeURIComponent(linked_stick_id)}`
    );
    url.searchParams.set("t", String(Date.now()));
    return url.toString();
  }, [is_camera_on, linked_stick_id]);

  // Format confidence to 2 decimal places
  const confidence_label = latest_detection
    ? `${parseFloat(String(latest_detection.confidence)).toFixed(2)}%`
    : null;

  return (
    <div className="dash-panel">
      <div className="dash-panel-head">
        <div className="dash-panel-title">📷 ESP32-CAM Stream</div>
        <div className="dash-panel-actions">
          <div className={`dash-badge ${is_camera_on ? "ok" : ""}`}>
            {is_camera_on ? "🔴 Live" : "Chưa kích hoạt"}
          </div>
          <button
            type="button"
            className={is_camera_on ? "pill active" : "pill"}
            onClick={() => onToggleCamera(!is_camera_on)}
          >
            {is_camera_on ? "Tắt camera" : "Bật camera"}
          </button>
        </div>
      </div>

      <div className="dash-camera">
        {/* Stream / placeholder container with relative positioning for overlay */}
        <div style={{ position: "relative", width: "100%" }}>
          {is_camera_on && stream_src ? (
            <>
              {/* Stream image */}
              <img
                src={stream_src}
                alt="ESP32 camera stream"
                className="dash-camera-img"
              />

              {/* Detection result overlay — top-left corner */}
              <div
                style={{
                  position: "absolute",
                  top: "10px",
                  left: "10px",
                  zIndex: 10,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  pointerEvents: "none",
                }}
              >
                {latest_detection ? (
                  <div
                    style={{
                      background: "rgba(0, 0, 0, 0.72)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid rgba(63, 185, 80, 0.55)",
                      borderRadius: "10px",
                      padding: "7px 13px",
                      color: "#3fb950",
                      fontSize: "0.87rem",
                      fontWeight: 700,
                      lineHeight: 1.5,
                      boxShadow: "0 2px 12px rgba(0,0,0,0.45)",
                    }}
                  >
                    <div style={{ color: "#86efac", fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "2px" }}>
                      Phát hiện
                    </div>
                    <div>
                      {latest_detection.class_name}{" "}
                      <span style={{ color: "#fbbf24" }}>({confidence_label})</span>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      background: "rgba(0, 0, 0, 0.65)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid rgba(148, 163, 184, 0.3)",
                      borderRadius: "10px",
                      padding: "7px 13px",
                      color: "#94a3b8",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      boxShadow: "0 2px 12px rgba(0,0,0,0.45)",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        width: "8px",
                        height: "8px",
                        borderRadius: "50%",
                        background: "#94a3b8",
                        marginRight: "7px",
                        animation: "pulse-scan 1.2s infinite",
                        verticalAlign: "middle",
                      }}
                    />
                    Đang quét...
                  </div>
                )}

                {/* Timestamp badge */}
                {latest_detection && (
                  <div
                    style={{
                      background: "rgba(0,0,0,0.55)",
                      backdropFilter: "blur(4px)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      padding: "4px 10px",
                      color: "#94a3b8",
                      fontSize: "0.72rem",
                      fontWeight: 500,
                    }}
                  >
                    🕐 {new Date(latest_detection.updated_at).toLocaleTimeString("vi-VN")}
                  </div>
                )}
              </div>
            </>
          ) : is_camera_on && !stream_src ? (
            <div className="dash-camera-placeholder">
              Chưa có mã gậy. Hãy liên kết gậy trước.
              <span className="dash-camera-hint">
                Vào phần Thiết lập để nhập mã gậy.
              </span>
            </div>
          ) : (
            <button
              id="btn-start-stream"
              type="button"
              className="dash-camera-placeholder"
              onClick={() => onToggleCamera(true)}
            >
              Nhấn để bật camera và bắt đầu stream
              <span className="dash-camera-hint">
                Stream sẽ chỉ chạy khi bạn kích hoạt.
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
