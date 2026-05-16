export interface ToggleCameraRequest {
  stick_id: string;
  action: "on" | "off";
}

export interface ToggleCameraResponse {
  message: string;
}

export interface LatestResultData {
  class_name: string;
  confidence: number;
  updated_at: string;
}

export interface LatestResultResponse {
  status: string;
  data: LatestResultData | null;
}
