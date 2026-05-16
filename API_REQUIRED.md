## API cần thiết cho Dashboard (Smart Stick)

File này mô tả các API backend nên có để frontend Dashboard chạy đúng yêu cầu:
- Có Dashboard sau login/register
- Có liên kết gậy cho người khiếm thị / liên kết người thân cho caretaker
- Có stream ESP32-CAM bật theo click
- Có dữ liệu vị trí/tốc độ và cảnh báo
- Có kết quả phát hiện vật thể (AI) khi camera đang bật

### 1) Auth (đã có)

#### POST `/api/auth/register`
- **Mục đích**: Tạo user mới, từ chối nếu email đã tồn tại.
- **Body**
```json
{
  "email": "test@gmail.com",
  "password": "123456",
  "full_name": "Tuan Anh",
  "role": "blind_user",
  "phone": "0123456789"
}
```
- **Response (gợi ý)**: trả user vừa tạo

#### POST `/api/auth/login`
- **Mục đích**: Kiểm tra email + password hash, trả thông tin user nếu đúng.
- **Body**
```json
{
  "email": "test@gmail.com",
  "password": "123456"
}
```
- **Response (gợi ý)**: `{ id, email, full_name, role, phone, ... }`

> Ghi chú: Nếu sau này cần bảo mật tốt hơn, nên trả `access_token` (JWT) và dùng Bearer Token cho các API bên dưới.

---

### 2) Gắn/Liên kết gậy (pairing)

#### POST `/api/canes/pair`
- **Ai gọi**: `blind_user`
- **Mục đích**: Người khiếm thị “thêm gậy” bằng `cane_id`.
- **Body**
```json
{ "cane_id": "SS-2024-001" }
```
- **Response**: thông tin gậy đã gắn với user

#### POST `/api/caretakers/link`
- **Ai gọi**: `caretaker`
- **Mục đích**: Người nhà liên kết “người được giám sát” bằng số điện thoại + `cane_id`.
- **Body**
```json
{
  "blind_user_phone": "0123456789",
  "cane_id": "SS-2024-001"
}
```
- **Response**: thông tin liên kết (caretaker <-> blind_user <-> cane)

#### GET `/api/me/links`
- **Mục đích**: Lấy danh sách thiết bị/người được giám sát của user đang đăng nhập.
- **Response (gợi ý)**:
```json
{
  "items": [
    {
      "blind_user": { "id": 1, "full_name": "Nguyễn Văn A", "phone": "0123..." },
      "cane": { "id": "SS-2024-001", "battery_percent": 85, "is_online": true }
    }
  ]
}
```

---

### 3) Trạng thái thiết bị + realtime vị trí

#### GET `/api/canes/{cane_id}/status`
- **Mục đích**: hiển thị các card: pin, online/offline, lần cập nhật cuối.
- **Response (gợi ý)**:
```json
{
  "cane_id": "SS-2024-001",
  "battery_percent": 85,
  "is_online": true,
  "last_seen_at": "2026-05-07T15:41:39Z"
}
```

#### GET `/api/canes/{cane_id}/location/latest`
- **Mục đích**: hiển thị vị trí theo dõi + tốc độ.
- **Response (gợi ý)**:
```json
{
  "lat": 10.7689,
  "lng": 106.7079,
  "speed_kmh": 2.5,
  "address": "123 Nguyễn Huệ, Q1",
  "updated_at": "2026-05-07T15:41:39Z"
}
```

#### GET `/api/canes/{cane_id}/location/history?from=...&to=...`
- **Mục đích**: tab Lịch sử / vẽ đường đi.

---

### 4) Cảnh báo (SOS / nguy hiểm)

#### POST `/api/canes/{cane_id}/alerts`
- **Mục đích**: nút “Gửi cảnh báo” từ Dashboard (hoặc test).
- **Body**
```json
{ "type": "manual_alert", "message": "Cần hỗ trợ ngay" }
```

#### GET `/api/canes/{cane_id}/alerts?limit=20`
- **Mục đích**: danh sách cảnh báo gần đây.

---

### 5) Camera stream (ESP32-CAM) bật theo click

Frontend hiện tại đọc từ env:
- `VITE_ESP32_STREAM_URL` (ví dụ: `http://<esp32-ip>:81/stream`)

Backend *không bắt buộc* phải proxy stream, nhưng nếu muốn quản lý quyền truy cập:

#### GET `/api/canes/{cane_id}/camera/stream-url`
- **Mục đích**: backend trả URL stream hợp lệ (có thể kèm token/time-based).
- **Response**
```json
{ "stream_url": "http://<esp32-ip>:81/stream" }
```

---

### 6) Phát hiện vật thể (AI) – chỉ khi camera bật

#### POST `/api/canes/{cane_id}/vision/start`
- **Mục đích**: khi user bật camera, yêu cầu backend bắt đầu pipeline AI.
- **Body (gợi ý)**
```json
{ "mode": "realtime" }
```

#### POST `/api/canes/{cane_id}/vision/stop`
- **Mục đích**: khi user tắt camera, dừng pipeline AI.

#### GET `/api/canes/{cane_id}/vision/latest`
- **Mục đích**: lấy kết quả nhận diện mới nhất để hiển thị dưới camera.
- **Response (gợi ý)**
```json
{
  "objects": [
    { "label": "person", "confidence": 0.91 },
    { "label": "chair", "confidence": 0.74 }
  ],
  "updated_at": "2026-05-07T15:41:39Z"
}
```

