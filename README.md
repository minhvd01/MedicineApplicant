# PharmaCheck — Trợ lý Tra cứu và Cảnh báo Tương tác Thuốc

## 1. Giới thiệu về ứng dụng (Overview)

- **Tên ứng dụng**: **PharmaCheck** — Trợ lý tra cứu và cảnh báo tương tác thuốc lâm sàng.
- **Bối cảnh thực hiện**: Sản phẩm đồ án / bài tập lớn thuộc học phần **Nhập môn công nghệ số và Trí tuệ nhân tạo**.
- **Mục tiêu giải quyết vấn đề**: Trong thực hành Dược lâm sàng, việc rà soát tương tác thuốc trên các đơn thuốc đa trị liệu (polypharmacy) đòi hỏi sinh viên phải nhớ nhiều cặp hoạt chất, cơ chế chuyển hóa qua enzym (CYP450, P-gp...) và mức độ nguy hiểm lâm sàng. **PharmaCheck** ứng dụng AI Agent đóng vai trò Dược sĩ lâm sàng để hỗ trợ tra cứu nhanh tương tác tiềm ẩn, phân loại mức độ nghiêm trọng và giải thích cơ chế ngắn gọn, giúp sinh viên học tập và thực hành phân tích đơn thuốc hiệu quả hơn.
- **Liên kết truy cập bản chạy thử trực tuyến**:
  - **Google AI Studio**: [https://ais-pre-n24gvjzpcnf2v4hiodd64y-988152140411.asia-southeast1.run.app](https://ais-pre-n24gvjzpcnf2v4hiodd64y-988152140411.asia-southeast1.run.app)
  - **Vercel**: `[Điền đường dẫn Vercel sau khi triển khai, ví dụ: https://pharmacheck.vercel.app]`

---

## 2. Đối tượng sử dụng (Target Audience)

- **Sinh viên khối ngành Khoa học Sức khỏe** (đặc biệt là sinh viên ngành Dược, Y khoa, Điều dưỡng): Thực hành duyệt đơn thuốc, ôn tập cơ chế dược động học (ADME) và dược lực học.
- **Giảng viên**: Sử dụng làm công cụ trực quan minh họa các ca lâm sàng mẫu trong quá trình giảng dạy các môn Dược lý học, Dược lâm sàng.
- **Người dùng phổ thông**: Tra cứu tham khảo nhanh các nguy cơ tương tác thuốc trước khi hỏi ý kiến bác sĩ hoặc dược sĩ chuyên môn.

---

## 3. Chức năng ứng dụng (Key Features)

- **Nhập danh sách thuốc linh hoạt**: Cho phép nhập nhiều loại thuốc bệnh nhân đang dùng (theo tên hoạt chất hoặc biệt dược kèm hàm lượng), hỗ trợ thêm nhanh từng thuốc, xóa từng mục hoặc nạp các ca lâm sàng mẫu có sẵn.
- **Phân tích tương tác thuốc bằng AI Agent**: AI Agent đóng vai trò Dược sĩ lâm sàng, tự động chuẩn hóa tên thuốc sang hoạt chất chuẩn (INN), xác định nhóm dược lý và rà soát toàn diện các cặp tương tác tiềm ẩn thông qua API máy chủ (`/api/analyze-interactions`).
- **Phân loại mức độ nghiêm trọng**: Chia rõ 3 cấp độ (**Nghiêm trọng**, **Trung bình**, **Nhẹ**) kèm bộ lọc trực quan và sơ đồ mạng lưới tương tác thuốc (SVG) giúp nhận diện nhanh các cặp nguy cơ cao.
- **Giải thích cơ chế & hướng xử trí**: Tóm tắt ngắn gọn cơ chế dược động học / dược lực học, hệ quả lâm sàng và khuyến nghị theo dõi hoặc xử trí thực tế của dược sĩ.
- **Cảnh báo miễn trừ trách nhiệm y khoa**: Luôn hiển thị thông báo miễn trừ trách nhiệm y khoa rõ ràng ở cuối kết quả phân tích để đảm bảo an toàn học thuật và thực hành.
- **Chatbot hội thoại đa lượt có ghi nhớ ngữ cảnh phiên (v2.0) 
---

## 4. Cách triển khai ứng dụng (Deployment & Installation)

### A. Triển khai lên Vercel từ GitHub

1. Đẩy toàn bộ mã nguồn dự án lên kho lưu trữ (Repository) trên **GitHub**.
2. Truy cập [Vercel](https://vercel.com), đăng nhập bằng tài khoản GitHub và chọn **Add New... → Project**.
3. Chọn repository của dự án **PharmaCheck** và nhấn **Import**.
4. Trong mục **Environment Variables**, khai báo các biến môi trường cần thiết:
   - `GEMINI_API_KEY`: Khóa API Gemini lấy từ Google AI Studio.
   - `APP_URL`: Đường dẫn URL của ứng dụng trên Vercel (sau khi tạo hoặc cập nhật lại sau lần deploy đầu tiên).
5. Cấu hình lệnh build (nếu Vercel chưa tự nhận diện):
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`
6. Nhấn **Deploy** và chờ hệ thống hoàn tất quá trình triển khai.

> **Lưu ý kỹ thuật**: Dự án hiện sử dụng máy chủ Express (`server.ts`) để bảo mật `GEMINI_API_KEY` phía backend qua endpoint `/api/analyze-interactions`. Khi triển khai lên Vercel, đảm bảo định tuyến API hoặc Serverless Function tương thích với `/api/analyze-interactions`.

### B. Chạy thử nghiệm trên máy cá nhân (Localhost)

1. **Sao chép mã nguồn về máy**:
   ```bash
   git clone <đường-dẫn-repository-github>
   cd <tên-thư-mục-dự-án>
   ```
2. **Cài đặt thư viện**:
   ```bash
   npm install
   ```
3. **Cấu hình biến môi trường**:
   Tạo tệp `.env` từ tệp mẫu `.env.example` và điền thông tin:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   ```
4. **Khởi chạy môi trường phát triển**:
   ```bash
   npm run dev
   ```
   Truy cập ứng dụng tại `http://localhost:3000`.

---

## 5. Cách sử dụng ứng dụng (Usage Guide)

1. **Mở trang web**: Truy cập liên kết chạy thử trực tuyến hoặc `http://localhost:3000` trên trình duyệt.
2. **Nhập danh sách thuốc**:
   - Nhập trực tiếp các thuốc bệnh nhân đang sử dụng vào ô **Danh sách các loại thuốc bệnh nhân đang dùng** (mỗi thuốc một dòng hoặc ngăn cách bằng dấu phẩy).
   - Hoặc dùng ô **Thêm nhanh 1 thuốc** rồi nhấn **Thêm**, hoặc chọn một trong các **Ca lâm sàng mẫu** để nạp nhanh đơn thuốc thử nghiệm.
   - Có thể bổ sung thông tin bối cảnh bệnh nhân (tuổi, bệnh nền, chức năng thận...) vào ô **Thông tin bệnh nhân (tùy chọn)**.
3. **Thực hiện phân tích**: Nhấn nút **Phân tích** và chờ hệ thống xử lý trong vài giây.
4. **Đọc kết quả phân tích**:
   - Xem tóm tắt số lượng hoạt chất và phân bổ số cặp tương tác theo 3 mức độ (**Nghiêm trọng**, **Trung bình**, **Nhẹ**).
   - Đọc **Nhận định tổng quan của Dược sĩ lâm sàng** và bảng **Chuẩn hóa hoạt chất (INN)**.
   - Quan sát **Sơ đồ mạng lưới tương tác thuốc** (có thể nhấp vào từng đường nối để cuộn tới cặp tương tác tương ứng).
   - Dùng thanh lọc theo mức độ để xem chi tiết từng cặp tương tác: **Cơ chế dược lý**, **Hệ quả lâm sàng** và **Khuyến nghị của Dược sĩ**.
   - Đọc kỹ phần **Cảnh báo miễn trừ trách nhiệm y khoa** ở cuối kết quả.
5. - **Chatbot hội thoại đa lượt có ghi nhớ ngữ cảnh phiên (v2.0) 

---

## 6. Cách cập nhật và nâng cấp ứng dụng (Updating & Upgrading)

Quy trình bảo trì và phát hành phiên bản mới được thực hiện theo luồng tự động:

1. **Chỉnh sửa & kiểm thử trên Google AI Studio**:
   - Mô tả yêu cầu nâng cấp tính năng hoặc giao diện mới trực tiếp trên Google AI Studio Build.
   - Kiểm tra bản chạy thử trên giao diện Preview của AI Studio để đảm bảo không phát sinh lỗi biên dịch hoặc lỗi giao diện.
2. **Đẩy mã nguồn lên GitHub**:
   - Đồng bộ hoặc tải mã nguồn đã cập nhật và commit lên nhánh chính (`main`) của repository GitHub:
     ```bash
     git add .
     git commit -m "Cập nhật tính năng mới"
     git push origin main
     ```
3. **Tự động triển khai lại (Auto-Deploy) trên Vercel**:
   - Ngay sau khi GitHub nhận commit mới trên nhánh `main`, Vercel sẽ tự động kích hoạt quy trình build lại (`npm run build`) và cập nhật phiên bản mới lên đường dẫn chính thức mà không cần thao tác thủ công.

---

## 7. Thông tin liên hệ của nhà phát triển (Developer Contact)

- **Họ và tên sinh viên**: `[Vũ Đắc Minh]`
- **Mã số sinh viên (MSSV)**: `26250023]`
- **Lớp / Khoa**: `262501/Khoa KHSK]`
- **Email học tập**: `lttsdb62@gmail.com`
- **GitHub cá nhân**: `[Điền đường dẫn GitHub của bạn, ví dụ: https://github.com/minhvd01]`

---

## 8. Thông tin về bản quyền (License & Copyright)

- **Bản quyền**: © 2026 `[Vũ Đắc Minh]`.
- **Giấy phép sử dụng**: Dự án được phát hành theo giấy phép mã nguồn mở **MIT License** — cho phép sử dụng, sao chép, chỉnh sửa và phân phối lại cho mục đích học tập và nghiên cứu với điều kiện giữ nguyên thông báo bản quyền.
- **Tuyên bố miễn trừ trách nhiệm chuyên môn / học thuật**:
  > Ứng dụng **PharmaCheck** được xây dựng phục vụ mục đích học tập và nghiên cứu trong học phần *Nhập môn công nghệ số và Trí tuệ nhân tạo*. Mọi kết quả phân tích do AI tạo ra chỉ mang tính chất tham khảo, không có giá trị pháp lý y khoa và không thay thế chẩn đoán lâm sàng, quyết định kê đơn hay tư vấn chuyên môn từ bác sĩ điều trị và dược sĩ lâm sàng có chứng chỉ hành nghề.
  ## Cấu hình & Tùy chỉnh AI Agent
- **Mô hình LLM:** Cấu hình động qua biến môi trường `GEMINI_MODEL` (mặc định: `models/gemini-3.5-flash-lite`).
- **Tham số sinh nội dung:** `temperature = 0.2` (đảm bảo tính nhất quán, bám sát kiến thức dược
lý).
- **System Prompt:** Thiết lập vai trò Dược sĩ lâm sàng, bắt buộc phân loại 3 mức độ tương tác, từ
chối câu hỏi ngoài phạm vi y dược và luôn đính kèm cảnh báo miễn trừ trách nhiệm.
- **Biến môi trường bắt buộc:** `GEMINI_API_KEY` và `GEMINI_MODEL` (cấu hình trong Google AI
Studio Secrets và Vercel Environment Variables).
