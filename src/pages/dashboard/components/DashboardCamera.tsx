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
    const url = new URL(`${app_config.api_base_url}/api/camera/stream/${encodeURIComponent(linked_stick_id)}`);
    url.searchParams.set("t", String(Date.now()));
    return url.toString();
  }, [is_camera_on, linked_stick_id]);

  return (
    <>
      <div className="dash-panel">
        <div className="dash-panel-head">
          <div className="dash-panel-title">ESP32-CAM Stream</div>
          <div className="dash-panel-actions">
            <button type="button" className={is_camera_on ? "pill active" : "pill"} onClick={() => onToggleCamera(!is_camera_on)}>
              {is_camera_on ? "Tắt camera" : "Bật camera"}
            </button>
          </div>
        </div>
        <div className="dash-camera">
          {is_camera_on && stream_src ? (
            <img src={stream_src} alt="ESP32 camera stream" className="dash-camera-img" />
          ) : is_camera_on && !stream_src ? (
            <div className="dash-camera-placeholder">
              Chưa có mã gậy. Hãy liên kết gậy trước.
              <span className="dash-camera-hint">Vào phần Thiết lập để nhập mã gậy.</span>
            </div>
          ) : (
            <button id="btn-start-stream" type="button" className="dash-camera-placeholder" onClick={() => onToggleCamera(true)}>
              Nhấn để bật camera và bắt đầu stream
              <span className="dash-camera-hint">Stream sẽ chỉ chạy khi bạn kích hoạt.</span>
            </button>
          )}
        </div>
      </div>

      <div className="dash-panel">
        <div className="dash-panel-head">
          <div className="dash-panel-title">Phát hiện vật thể</div>
          <div className="dash-badge">{is_camera_on ? "Đang hoạt động" : "Chưa kích hoạt"}</div>
        </div>
        <div className="dash-detect-body">
          {is_camera_on ? (
            <>
              <div className="dash-detect-item">
                {latest_detection ? (
                  <>
                    <strong>Phát hiện: {latest_detection.class_name} ({latest_detection.confidence}%)</strong>
                    <span>Cập nhật lúc: {new Date(latest_detection.updated_at).toLocaleTimeString("vi-VN")}</span>
                  </>
                ) : (
                  <>
                    <strong>Đang phát hiện...</strong>
                    <span>Hiển thị kết quả khi backend AI trả về.</span>
                  </>
                )}
              </div>
              <div className="dash-detect-item">
                <strong>Gợi ý</strong>
                <span>Hướng tới vật thể để tăng độ chính xác.</span>
              </div>
            </>
          ) : (
            <div className="dash-muted">Bật camera để bắt đầu phát hiện vật thể.</div>
          )}
        </div>
      </div>
    </>
  );
}
