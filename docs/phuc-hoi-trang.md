# Phục hồi trang khi thiếu JavaScript

Với website công khai, đoạn mã trong head chạy độc lập với React. Một tab chỉ tự tải lại một lần cho mỗi đường dẫn. Khi tải vẫn lỗi, khách có thể gọi, nhắn Zalo hoặc tải lại bằng tay. Số liên hệ lấy cùng nguồn với hai nút nổi của website. Trình duyệt giữ nguyên URL khi tải lại, kể cả tham số quảng cáo và phần sau dấu #.

## Khi triển khai

- Dùng `npm run build` để chạy cả hai bước lưu và phục hồi tài nguyên. Chạy riêng `next build` sẽ bỏ qua hai bước này.
- Khi build trong thư mục mới, chép `.next/static`, `.next/BUILD_ID`, `.next/retained-assets.json` và `.next-static-archive` từ bản đang chạy vào thư mục đó trước khi build nếu chúng tồn tại. Giữ lại cả `.next-static-archive` cùng `.next` sau khi chuyển bản. Thư mục lưu trữ nằm ngoài thư mục public.
- Chỉ lưu tệp có mã băm trong `chunks`, `css` và `media` của ba bản trước. Không đưa HTML, RSC, source map hoặc mã máy chủ cũ sang bản mới.
- Giữ các khối trong `scripts/nginx-next-chunks.conf` ở server Nginx của xeghep24h.vn. Khi chuyển qua cổng xem trước, đổi tất cả proxy_pass của website đồng thời. Kiểm tra cấu hình bằng `nginx -t` trước khi nạp lại.
- Dự phòng Nginx dành cho tab mở trước khi website có mã khôi phục. Chỉ khi chunk không tồn tại, trình duyệt yêu cầu script và có referrer hợp lệ từ website thì Nginx mới trả mã khôi phục. URL tệp đó khi mở trực tiếp vẫn trả 404.

## Kiểm tra sau khi phát hành

1. Mở trang bình thường, kiểm tra tên miền, đường dẫn, tham số và các nút liên hệ.
2. Kiểm tra một tệp có mã băm từ bản trước vẫn trả 200 với đúng nội dung ban đầu.
3. Dùng công cụ kiểm thử trình duyệt giả lập 404 cho một script layout. Nếu chỉ lỗi lần đầu thì trang phải phục hồi sau một lần tải lại. Nếu lỗi liên tục thì phải thấy ba nút và không có lượt tải tự động thứ ba.
4. Kiểm tra nút tải lại thủ công và đối chiếu đích gọi, Zalo với cấu hình doanh nghiệp. Không gửi yêu cầu đặt xe, cuộc gọi hay sự kiện chuyển đổi thật khi thử.
5. Chạy `npx vitest run tests/chunk-recovery.test.ts tests/retain-next-assets.test.ts` để kiểm tra logic tránh lặp và vòng đời tệp tĩnh.
