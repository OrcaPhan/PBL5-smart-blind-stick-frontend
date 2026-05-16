# FrontendV1 - Smart Cane App

Frontend cho hệ thống Gậy Thông Minh sử dụng React + Vite + TypeScript.

## Màn hình hiện có

- Register (đã triển khai flow gọi API)
- Login (placeholder)
- Dashboard (placeholder)
- Devices (placeholder)
- Alerts (placeholder)
- Map (placeholder)

## Cấu hình môi trường

Tạo file `.env.local`:

```bash
VITE_API_BASE_URL=http://localhost:8000
```

## Chạy dự án

```bash
npm install
npm run dev
```

## API đăng ký hiện tại

- Endpoint mặc định: `POST /api/auth/register`
- File gọi API: `src/features/auth/api.ts`
