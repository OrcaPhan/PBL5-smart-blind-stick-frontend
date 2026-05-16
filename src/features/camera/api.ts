import { http_post, http_get } from "../../services/http/client";
import type { ToggleCameraRequest, ToggleCameraResponse, LatestResultResponse } from "./types";

/**
 * Bật/Tắt camera thông qua MQTT (gửi message CAM_ON / CAM_OFF)
 */
export async function toggle_camera(
  payload: ToggleCameraRequest
): Promise<ToggleCameraResponse> {
  return http_post<ToggleCameraResponse, ToggleCameraRequest>(
    "/api/camera/toggle",
    payload,
    true // gửi kèm token
  );
}

export async function get_latest_result(stick_id: string): Promise<LatestResultResponse> {
  return http_get<LatestResultResponse>(`/api/camera/latest-result/${encodeURIComponent(stick_id)}`, false);
}
