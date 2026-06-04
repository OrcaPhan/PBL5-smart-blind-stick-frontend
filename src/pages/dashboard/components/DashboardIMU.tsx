import { useMemo } from "react";

interface DashboardIMUProps {
  activity: string | null;
  velocity: string | null;
  tilt_deg: number | null;
  acc_magnitude_g: number | null;
  gyro_magnitude_degs: number | null;
}

export function DashboardIMU({
  activity,
  velocity,
  tilt_deg,
  acc_magnitude_g,
  gyro_magnitude_degs,
}: DashboardIMUProps) {
  // Convert acceleration from g to m/s2 (1g ≈ 9.8 m/s2)
  const acc_ms2 = useMemo(() => {
    if (acc_magnitude_g === null) return null;
    return acc_magnitude_g * 9.8;
  }, [acc_magnitude_g]);

  // Determine helper colors/classes for highlights
  const activityClass = useMemo(() => {
    if (!activity) return "imu-val-default";
    if (activity === "Đang đi bộ") return "imu-val-walking";
    if (activity === "Gậy bị đổ/Rơi") return "imu-val-fallen";
    return "imu-val-default";
  }, [activity]);

  const velocityClass = useMemo(() => {
    if (!velocity) return "imu-val-default";
    if (velocity === "Đi nhanh") return "imu-val-fast";
    return "imu-val-default";
  }, [velocity]);

  return (
    <div className="dash-panel imu-panel">
      <div className="dash-panel-head">
        <div className="dash-panel-title">📱 Telemetry Cảm biến IMU</div>
        <div className="dash-badge">Real-Time</div>
      </div>

      <div className="imu-body">
        {/* Main Status Widgets */}
        <div className="imu-main-status">
          <div className="imu-status-card">
            <span className="imu-status-label">Trạng thái (Activity)</span>
            <div className={`imu-status-value ${activityClass}`}>
              {activity ? (
                <>
                  <span className="imu-status-icon">
                    {activity === "Đang đi bộ" ? "🚶‍♂️" : activity === "Gậy bị đổ/Rơi" ? "🚨" : "🧍‍♂️"}
                  </span>
                  <span>{activity}</span>
                </>
              ) : (
                "--"
              )}
            </div>
          </div>

          <div className="imu-status-card">
            <span className="imu-status-label">Vận tốc (Velocity)</span>
            <div className={`imu-status-value ${velocityClass}`}>
              {velocity ? (
                <>
                  <span className="imu-status-icon">
                    {velocity === "Đi nhanh" ? "⚡" : velocity === "Đi chậm" ? "🐢" : "🚶"}
                  </span>
                  <span>{velocity}</span>
                </>
              ) : (
                "--"
              )}
            </div>
          </div>
        </div>

        {/* Secondary Metrics Section */}
        <div className="imu-divider"></div>
        
        <div className="imu-metrics-grid">
          <div className="imu-metric-item">
            <span className="imu-metric-icon">📐</span>
            <div className="imu-metric-meta">
              <span className="imu-metric-label">Góc nghiêng (Tilt Angle)</span>
              <span className="imu-metric-value">
                {tilt_deg !== null ? `${tilt_deg.toFixed(1)}°` : "--°"}
              </span>
            </div>
          </div>

          <div className="imu-metric-item">
            <span className="imu-metric-icon">🚀</span>
            <div className="imu-metric-meta">
              <span className="imu-metric-label">Gia tốc (Acceleration)</span>
              <span className="imu-metric-value">
                {acc_magnitude_g !== null && acc_ms2 !== null ? (
                  <>
                    {acc_magnitude_g.toFixed(2)} g <small className="imu-metric-subtext">({acc_ms2.toFixed(2)} m/s²)</small>
                  </>
                ) : (
                  "-- g"
                )}
              </span>
            </div>
          </div>

          <div className="imu-metric-item">
            <span className="imu-metric-icon">🔄</span>
            <div className="imu-metric-meta">
              <span className="imu-metric-label">Vận tốc góc (Rotation)</span>
              <span className="imu-metric-value">
                {gyro_magnitude_degs !== null ? `${gyro_magnitude_degs.toFixed(1)} °/s` : "-- °/s"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
