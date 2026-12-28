# exam-admin-web — Cổng Quản trị & Kiểm duyệt Đề thi

Ứng dụng Web dành riêng cho **ADMIN**, **TEACHER** và **APPROVER** trong hệ thống thi nội bộ (Thí sinh `STUDENT` bị chặn trên Web để đảm bảo Kiosk Mode, `FLAG_SECURE` và Device Binding trên ứng dụng Android `ExamApplication`).

## Kiến trúc thư mục

- `src/config/`: Biến môi trường (`env.ts`), hằng số & Design token maps (`constants.ts`), menu phân quyền theo role (`navigation.ts`).
- `src/types/`: Hợp đồng TypeScript đồng bộ 1:1 với DTO từ `exam-app-backend`.
- `src/api/`: Axios client (`httpClient.ts` có single-flight refresh token & tải file đính kèm) và endpoint modules (`authApi`, `catalogApi`, `questionApi`, `examApi`, `approvalApi`, `operationsApi`).
- `src/services/`:
  - `excel/examExcelService.ts`: Tạo file mẫu `.xlsx` và kiểm tra lỗi từng dòng ngay trên trình duyệt.
  - `ws/proctoringSocket.ts`: STOMP WebSocket client dùng single-use `/api/ws-ticket`.
- `src/components/ui/`: Hệ thống component tái sử dụng (`Button`, `Card`, `Badge`, `Modal`, `Toast`, `FormControls`, `Feedback`).
- `src/features/`: Các module theo vai trò (`auth`, `layout`, `teacher`, `approver`, `shared`, `admin`).
- `src/routes/`: `AppRouter.tsx` phân tách route theo role và lazy-load chunk.

## Chạy môi trường Development

1. Khởi chạy `exam-app-backend` tại `http://127.0.0.1:8080`.
2. Cài đặt và chạy Web Portal:
```bash
npm install
npm run dev
```
Truy cập `http://localhost:5173`. Vite đã cấu hình proxy `/api`, `/uploads`, `/ws-proctoring` sang `http://127.0.0.1:8080`.

## Kiểm tra & Build Production

```bash
npm run lint
npm run build
```
