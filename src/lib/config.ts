export const app_config = {
  api_base_url:
    import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000",
  esp32_stream_url:
    import.meta.env.VITE_ESP32_STREAM_URL ?? "http://192.168.1.10:81/stream",
  google_maps_api_key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ""
};
