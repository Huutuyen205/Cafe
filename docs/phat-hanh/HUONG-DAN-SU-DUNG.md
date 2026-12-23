# Hướng dẫn sử dụng Cafe POS

Tài liệu dành cho nhân viên quán (Thu ngân, Pha chế, Quản lý, Chủ quán). Các bước dưới đây viết theo đúng tên nút hiển thị trên màn hình.

## Đăng nhập và nguyên tắc an toàn chung

### Cách đăng nhập

1. Mở trang hệ thống trên trình duyệt của quầy.
2. Nhập **Tên đăng nhập** và **Mật khẩu** được cấp.
3. Bấm **Đăng nhập**. Hệ thống tự đưa bạn vào đúng màn hình làm việc theo vai trò:
   - **Thu ngân**: vào thẳng **Quầy POS**.
   - **Pha chế**: vào thẳng **KDS Quầy pha chế**.
   - **Quản lý** và **Chủ quán**: vào khu **Quản trị Cafe POS**.

![Màn hình đăng nhập hệ thống](./anh/01-dang-nhap.png)

### Quy tắc an toàn bắt buộc

- **Không dùng mã PIN dễ đoán:** tránh đặt các dãy như `123456`, `000000`, `111111`, ngày sinh hoặc 6 số cuối điện thoại.
- **Không cho mượn mã PIN và mật khẩu:** khi cần duyệt giảm giá hoặc hủy món, Quản lý hoặc Chủ quán tự nhập mã PIN trên máy, không đọc to và không dán giấy ở quầy. Mọi lần duyệt đều ghi tên chủ mã PIN trong **Nhật ký**.
- **Luôn kiểm tra app ngân hàng với VietQR:** mã VietQR chỉ giúp khách điền sẵn số tiền và mã đơn. Hệ thống **không tự kiểm tra tiền đã về tài khoản hay chưa**. Thu ngân phải mở app ngân hàng của quán kiểm tra đã nhận đúng tiền rồi mới bấm **Xác nhận thu tiền**.
- **Đăng xuất khi đổi người dùng máy:** bấm **Đăng xuất** ở góc trên bên phải để tránh ghi nhầm người thao tác.

---

## Phần 1: Thu ngân

### A. Việc hằng ngày theo thứ tự

#### Bước 1: Mở ca đầu ngày (hoặc đầu ca)

Hệ thống bắt buộc có ca đang mở mới lên đơn và thu tiền được. Mỗi lúc chỉ mở một ca.

1. Sau khi đăng nhập vào **POS Bán hàng**, nếu chưa có ca mở, bấm nút **Chưa mở ca · Mở ngay** ở thanh trên cùng (hoặc nút **Mở ca ngay** trên thanh thông báo).
2. Đếm tiền mặt đang có trong két rồi nhập vào ô **Tiền mặt đầu két (VND)**, hoặc bấm nhanh một trong các nút **0 đ**, **500.000 đ**, **1.000.000 đ**, **2.000.000 đ**.
3. Bấm **Mở ca làm việc**. Khi góc trên đổi thành **Ca đang mở**, bạn bắt đầu bán hàng được.

![Hộp thoại Mở ca làm việc mới](./anh/02-mo-ca.png)

#### Bước 2: Xem sơ đồ bàn và tạo đơn

Bấm **Sơ đồ bàn** ở thanh trên cùng để mở màn hình **Sơ đồ bàn phục vụ**. Bạn có thể lọc theo khu vực hoặc theo trạng thái **Tất cả**, **Trống**, **Có khách**.

![Màn hình Sơ đồ bàn phục vụ](./anh/03-so-do-ban.png)

**Bán tại bàn:**

1. Chạm vào một bàn có nhãn **Trống** (*Chạm để mở bàn tại POS*).
2. Ở cột bên phải màn hình **POS Bán hàng**, kiểm tra đã chọn **Tại bàn** và đúng tên bàn (cần đổi thì bấm **Đổi bàn**). Chọn kiểu thu tiền:
   - **Trả sau (Giữ bàn):** khách uống xong mới trả tiền, bàn sẽ đổi sang trạng thái **Có khách**.
   - **Trả trước tại bàn:** khách trả tiền ngay tại quầy, hóa đơn chỉ ghi tên bàn và không giữ bàn.
3. Ở cột bên trái, chạm vào từng món khách gọi (hoặc tìm ở ô **Tìm nhanh theo tên hoặc mã món**):
   - Món ghi **Chọn cỡ (M/L)**: chọn cỡ, thêm topping, nhập ghi chú (ví dụ *Ít đá, ít ngọt*) rồi bấm **Thêm vào đơn — ...**.
   - Món ghi **+ 1 chạm**: chạm là vào thẳng giỏ.
   - Món có nhãn **Hết hàng** sẽ bị khóa, không thêm vào đơn được.
4. Kiểm tra lại giỏ hàng (dùng nút **−**, **+**, **Sửa / Topping**, hoặc **Xóa nháp** nếu muốn làm lại):
   - Với **Trả sau (Giữ bàn)**: bấm **Gửi pha chế (Mở bàn ...)**. Phiếu tự chuyển sang màn hình quầy pha chế.
   - Với **Trả trước tại bàn**: bấm **Thu tiền & Gửi pha chế — ...** để thu tiền ngay (xem Bước 4).

![Màn hình POS Bán hàng khi lên đơn tại bàn](./anh/04-pos-ban-hang.png)

**Bán mang đi (luôn trả trước):**

1. Bấm **+ Đơn mang đi** trên **Sơ đồ bàn**, hoặc chọn nút **Mang đi (Trả trước)** ở cột phải màn hình **POS Bán hàng**.
2. Chọn món, cỡ, topping và ghi chú giống như trên.
3. Bấm **Thu tiền & Gửi pha chế — ...** để thu tiền. Thu xong phiếu mới gửi sang quầy pha chế.

**Gọi thêm món cho bàn đang ngồi:**

1. Vào **Sơ đồ bàn**, chạm vào bàn **Có khách** cần gọi thêm.
2. Chọn thêm món từ thực đơn bên trái (món mới nằm ở mục *Món gọi thêm chưa gửi*).
3. Bấm **Gửi thêm món**. Quầy pha chế sẽ nhận thành một phiếu mới (ví dụ *Lượt 2*), món cũ vẫn giữ nguyên.

#### Bước 3: Giảm giá, hủy món, chuyển / tách / gộp bàn khi khách yêu cầu

> **Lưu ý:** Nếu đang có món gọi thêm chưa gửi, hãy bấm **Gửi thêm món** hoặc **Xóa nháp** trước khi giảm giá, hủy hay chuyển/tách/gộp bàn. Khi thêm món, hủy món, tách hoặc gộp bàn, giảm giá cũ (nếu có) sẽ tự động bị gỡ để duyệt lại.

**Giảm giá có PIN:**

1. Mở đơn đang phục vụ, bấm nút **Giảm giá** ở gần tổng tiền (khi đơn đã có giảm giá sẽ hiện **Đổi giảm** và **Gỡ**).
2. Trong hộp thoại **Giảm giá đơn hàng**, chọn **Theo phần trăm (%)** (có nút nhanh **5%**, **10%**, **15%**, **20%**, **100%**) hoặc **Theo số tiền (VND)**.
3. Nhập **Lý do giảm giá** (bắt buộc từ 3 đến 200 ký tự).
4. Chọn **Người duyệt**, mời Quản lý hoặc Chủ quán tự nhập **Mã PIN duyệt (6 chữ số)**:
   - Giảm đến **20%**: cần PIN **Quản lý** hoặc **Chủ quán**.
   - Giảm **trên 20%**: bắt buộc PIN **Chủ quán**.
5. Bấm **Xác nhận giảm giá**.

![Hộp thoại Giảm giá đơn hàng có xác thực PIN](./anh/07-giam-gia-pin.png)

**Hủy món hoặc hủy cả đơn có PIN:**

1. Trên đơn đang mở, bấm **Hủy món** ngay dòng món cần hủy, hoặc bấm **Hủy đơn** ở phía dưới nếu hủy cả bàn.
2. Trong hộp thoại **Hủy món đã gửi pha chế** (hoặc **Hủy toàn bộ đơn hàng**), bấm nhanh một lý do có sẵn (**Khách đổi ý**, **Nhập nhầm món**, **Khách hủy bàn**) hoặc tự gõ lý do (3 đến 200 ký tự).
3. Chọn **Người duyệt**, mời Quản lý hoặc Chủ quán tự nhập **Mã PIN duyệt (6 chữ số)**.
4. Bấm **Xác nhận hủy món** (hoặc **Xác nhận hủy cả đơn**). Quầy pha chế sẽ lập tức nhận cảnh báo đỏ để dừng pha. Nếu hủy món cuối cùng của bàn, cả đơn sẽ hủy và bàn tự trống lại.

**Chuyển bàn, tách bàn, gộp bàn** (áp dụng cho đơn tại bàn trả sau):

1. Mở đơn của bàn cần thao tác, bấm **Chuyển bàn**, **Tách bàn** hoặc **Gộp bàn** để mở hộp thoại **Thao tác bàn**.
2. Chọn đúng tab cần làm:
   - **Chuyển bàn:** chọn một bàn **Trống** muốn chuyển sang → bấm **Chuyển sang bàn ...**.
   - **Tách bàn:** chọn một bàn trống đích → bấm **+** / **−** chọn số lượng món muốn tách sang (phải giữ lại ít nhất 1 món ở bàn cũ) → bấm **Tách sang bàn ...**.
   - **Gộp bàn:** chọn một bàn đang **Có khách** muốn gộp vào → bấm **Gộp vào bàn ...**. Đơn cũ đổi thành *Đã gộp* (không tính là đơn hủy); bấm **Mở đơn đích sau khi gộp** để xem đơn đã gộp.

![Hộp thoại Thao tác bàn gồm Chuyển bàn, Tách bàn và Gộp bàn](./anh/08-chuyen-tach-gop-ban.png)

#### Bước 4: Thu tiền (một cách hoặc trả kết hợp) và in hóa đơn

1. Mở bàn cần thanh toán, bấm **Thu tiền — ...** (hoặc **Thu tiền & Gửi pha chế — ...** với đơn trả trước).
2. Trong hộp thoại **Thu tiền đơn hàng**, chọn phương thức thanh toán:
   - **Tiền mặt:** chọn nút nhanh **Đủ tiền**, **50.000 đ**, **100.000 đ**, **200.000 đ**, **500.000 đ** hoặc gõ số tiền khách đưa. Màn hình tự tính **Tiền thối cho khách**.
   - **VietQR:** đưa mã QR cho khách quét. **Phải mở app ngân hàng của quán kiểm tra tiền đã vào đúng số tiền và nội dung `ORD-...`** trước khi bấm xác nhận.
   - **Thẻ:** quẹt máy POS ngân hàng, sau đó nhập mã giao dịch / mã tham chiếu trên biên lai thẻ vào ô mã tham chiếu.
3. **Trả kết hợp nhiều cách** (ví dụ một phần Tiền mặt, phần còn lại VietQR hoặc Thẻ):
   - Bấm **+ Thêm phương thức (trả kết hợp)**.
   - Chọn phương thức cho từng khoản và nhập số tiền sao cho tổng các khoản bằng đúng tổng đơn (nếu lỡ thêm dư, bấm **Bỏ khoản**).
   - Khi trả kết hợp có VietQR, mã QR chỉ hiện khi tổng các khoản khớp đúng số cần thu để tránh khách quét sai tiền.
4. Bấm **Xác nhận thu tiền — ...**.

![Hộp thoại thu tiền trả kết hợp Tiền mặt và VietQR](./anh/05-thanh-toan-ket-hop-vietqr.png)

5. Hộp thoại **Hóa đơn 80mm** tự mở sau khi thu xong. Kiểm tra nhanh rồi bấm **In hóa đơn 80mm**, hoặc bấm **Đóng** nếu khách không lấy hóa đơn.
6. Muốn **in lại hóa đơn** trong ngày: bấm **Đơn đã thu hôm nay** trên thanh trên cùng của **POS Bán hàng**, tìm đơn rồi mở in lại.

![Xem trước Hóa đơn 80mm trước khi in](./anh/06-hoa-don-80mm.png)

#### Bước 5: Chốt ca mù và giải trình chênh lệch cuối ca

1. Bấm **Ca làm việc** ở thanh trên cùng để mở màn hình **Ca làm việc & Chốt ca mù**.
2. Đếm toàn bộ tiền mặt thực tế trong két (gồm cả tiền đầu ca).
3. Bấm **Chốt ca mù**.
4. Nhập chính xác số tiền mặt vừa đếm vào ô **Tiền mặt thực đếm trong két (VND)** (nếu trong két còn 0 đ thì gõ số `0`, không để trống).
5. Bấm **Tiếp tục xác nhận**. Kiểm tra lại số tiền vừa nhập và danh sách bàn còn đang mở (nếu có — các bàn này sẽ tự động bàn giao sang ca sau, tiền thu khi khách trả sẽ tính vào ca lúc thu).
6. Bấm **Xác nhận chốt ca** (nếu gõ nhầm, bấm **Quay lại sửa**). Sau khi xác nhận, ca đóng ngay và **không sửa lại được số đếm**.
7. Hệ thống hiện biên bản đối chiếu tiền sổ sách và chênh lệch:
   - Nếu lệch từ `10.000 đ` trở xuống: xong việc chốt ca.
   - Nếu **lệch hơn `10.000 đ`** (thừa hoặc thiếu): nhập rõ lý do vào ô **Lý do giải trình chênh lệch (> 10.000 đ) \*** (3 đến 500 ký tự) rồi bấm **Gửi giải trình**. Lưu ý: giải trình chỉ gửi được **một lần duy nhất**; khi chưa gửi giải trình thì chưa mở được ca mới.

![Biên bản chốt ca mù với danh sách bàn bàn giao và ô gửi giải trình](./anh/09-chot-ca-giai-trinh.png)

---

### B. Xử lý sự cố cho Thu ngân

- **Mất mạng khi đang chọn món hoặc vừa bấm gửi / thu tiền:**
  - Giỏ hàng bạn đã chọn không bị mất. Chờ có mạng lại rồi gửi tiếp.
  - Nếu mất mạng đúng lúc vừa bấm gửi đơn hoặc thu tiền và màn hình báo *Chưa rõ kết quả lần gửi trước*: **không tạo lại đơn mới**. Khi có mạng lại, bấm **Gửi lại cùng khóa** để hệ thống kiểm tra và hoàn tất an toàn, tránh bị tính trùng 2 lần. Với đơn VietQR, luôn kiểm tra app ngân hàng xem tiền đã vào theo mã `ORD-...` hay chưa trước khi thu lại.
- **Món khách chọn bỗng báo hết hàng:**
  - Quầy pha chế vừa khóa món đó. Bấm dấu **−** để bỏ món hết khỏi giỏ hoặc báo khách đổi món khác rồi gửi lại.
- **Màn hình báo quá nhiều lượt đăng nhập:**
  - Nếu trang đăng nhập hiện câu *Đang có quá nhiều lượt đăng nhập. Vui lòng thử lại sau vài giây*, chờ 5–10 giây rồi bấm **Đăng nhập** lại.
- **Bị khóa đăng nhập hoặc khóa PIN:**
  - Nhập sai mật khẩu 5 lần sẽ bị khóa đăng nhập **5 phút** (*Tạm khóa xác thực. Vui lòng thử lại sau 300 giây.*). Chờ hết 5 phút rồi đăng nhập lại; nếu quên mật khẩu thì nhờ Quản lý hoặc Chủ quán đặt mật khẩu mới. Đặt mật khẩu mới không mở khóa sớm, vẫn phải chờ đủ 5 phút.
  - Nhập sai PIN duyệt 5 lần sẽ bị khóa xác thực PIN **5 phút** (màn hình có đồng hồ đếm ngược). Lúc này tài khoản Thu ngân cũng bị khóa phần duyệt, nên đổi sang người duyệt khác trên máy đó vẫn không được. Chờ hết giờ, hoặc mời Quản lý hay Chủ quán đăng nhập tài khoản của họ rồi tự thao tác trên đơn.
- **Lỡ thu nhầm tiền đơn đã thanh toán:**
  - Bản V1 chưa hỗ trợ hoàn tiền trực tiếp trên phần mềm. Báo ngay cho Quản lý hoặc Chủ quán để xử lý ngoài hệ thống và ghi rõ vào phần giải trình nếu ảnh hưởng tiền mặt trong két.

---

## Phần 2: Pha chế

### A. Việc hằng ngày theo thứ tự

#### Bước 1: Mở màn hình quầy pha chế và bật âm báo

1. Đăng nhập bằng tài khoản Pha chế. Hệ thống mở thẳng **KDS Quầy pha chế**.
2. Kiểm tra góc trên phải xem dòng trạng thái đang là **Trực tuyến · dự phòng 1,5s** (màu xanh).
3. Chạm nút **🔕 Âm báo: Tắt** để bật âm báo, giúp nghe tiếng chuông ngay khi có phiếu mới hoặc có món đang pha bị hủy.

#### Bước 2: Nhận phiếu và cập nhật trạng thái pha chế

Các phiếu xếp từ trái sang phải theo thứ tự gửi trước làm trước. Mỗi phiếu ghi rõ bàn (hoặc **MANG ĐI**), lượt gọi (ví dụ *Lượt 2*), món, cỡ, topping và **Ghi chú** của khách.

![Màn hình KDS Quầy pha chế với các phiếu chờ và màu cảnh báo thời gian](./anh/10-kds-hang-doi.png)

- **Theo dõi màu đồng hồ chờ ở đầu phiếu:**
  - **Màu tối (`ĐANG CHỜ`):** dưới 5 phút.
  - **Màu vàng (`⚠ CHỜ ≥ 5P`):** khách đã chờ từ 5 phút trở lên, cần ưu tiên.
  - **Màu đỏ (`⛔ TRỄ ≥ 10P`):** đã chờ từ 10 phút trở lên, làm gấp.
- **Thao tác 1 chạm trên phiếu (trạng thái chỉ đi tới, không lùi lại được):**
  1. Bắt đầu làm món nào thì bấm **Bắt đầu** ngay món đó, hoặc bấm **Làm cả phiếu (...)** để nhận toàn bộ món trên phiếu.
  2. Pha xong món nào thì bấm **Xong** ngay món đó, hoặc bấm **Xong cả phiếu (...)** khi xong hết. Khi cả phiếu đã xong, phiếu tự biến mất khỏi hàng đợi và màn hình POS của Thu ngân cập nhật tiến độ ngay.
- Nếu đang xem phiếu ở phía trên mà có đơn mới gửi vào phía dưới, bấm nút nổi **↓ Có ... phiếu mới** ở góc dưới màn hình để cuộn thẳng tới phiếu mới.
- Các đơn **MANG ĐI** hoặc trả trước tuy khách đã trả tiền nhưng vẫn hiện trên KDS bình thường để quầy pha đủ món.

#### Bước 3: Xử lý khi có phiếu hủy hoặc món bị hủy

Khi Thu ngân hủy món đã gửi, màn hình KDS sẽ báo ngay:

1. Hộp cảnh báo đỏ **⛔ MÓN ĐANG PHA BỊ HỦY — DỪNG NGAY** hiện lên (kèm chuông nếu đã bật âm).
2. Bấm **Xem phiếu** để nhảy ngay tới phiếu có món bị hủy, sau đó bấm **Đã biết** để đóng hộp nhắc.
3. Trên phiếu, dòng món bị hủy được gạch ngang kèm nhãn đỏ **✕ ĐÃ HỦY — KHÔNG PHA**. Dừng làm món đó ngay, tiếp tục pha các món còn lại trên phiếu (nếu có). Dòng món hủy giữ lại **10 phút** để quầy đối chiếu rồi tự ẩn.

![Cảnh báo đỏ món bị hủy và dòng gạch ngang trên màn hình KDS](./anh/11-kds-phieu-huy.png)

#### Bước 4: Báo hết món và mở bán lại khi có hàng

1. Khi hết nguyên liệu một món hoặc topping, bấm nút **Báo hết món** ở góc trên phải màn hình KDS.
2. Trong ngăn **Báo hết món / Topping**, chọn tab **Món uống / Bánh** hoặc **Topping**.
3. Gõ tên/mã vào ô tìm kiếm (nếu cần), rồi bấm nút đỏ **Báo hết** ngay dòng món đó. Quầy POS lập tức khóa món để Thu ngân không nhận thêm đơn mới.
4. Khi đã bổ sung đủ nguyên liệu, mở lại ngăn **Báo hết món / Topping** và bấm **Mở lại** ngay dòng món đó để Thu ngân bán tiếp.

![Ngăn Báo hết món và Topping trên màn hình KDS](./anh/12-kds-bao-het-mon.png)

---

### B. Xử lý sự cố cho Pha chế

- **Mất mạng trên màn hình KDS:**
  - Đầu trang hiện thanh cảnh báo đỏ **Mất kết nối mạng** và toàn bộ nút **Bắt đầu**, **Xong**, **Làm cả phiếu** tạm bị khóa để tránh bấm nhầm khi máy chủ không nhận được.
  - Kiểm tra lại Wi-Fi của máy quầy pha chế. Khi có mạng lại, hàng đợi tự tải mới và các nút tự mở khóa (những lần bấm trong lúc mất mạng sẽ không tự gửi bù). Nếu cần tải ngay, bấm **Tải lại**.
- **Chưa thấy phiếu mới dù Thu ngân báo đã gửi:**
  - Bấm vào nút trạng thái đồng bộ ở góc trên phải (có chữ **Trực tuyến** hoặc **Đồng bộ 1,5s**) để tải lại hàng đợi ngay, hoặc kéo xuống cuối danh sách (vì phiếu mới luôn xếp ở cuối theo thứ tự thời gian).
- **Lỡ bấm nhầm Xong một món:**
  - Phần mềm không cho lùi trạng thái từ *Xong* về *Đang làm* để giữ đúng thứ tự pha. Nhớ pha bù ngay ly đó và báo Thu ngân đối chiếu nếu cần.
- **Bị khóa đăng nhập:**
  - Nhập sai mật khẩu 5 lần sẽ bị khóa **5 phút**. Chờ hết 5 phút thử lại hoặc báo Quản lý / Chủ quán đặt lại mật khẩu.

---

## Phần 3: Quản lý

Quản lý có thể mở nhanh mọi khu vực từ thanh trên cùng của **Quản trị Cafe POS**: **Sơ đồ bàn**, **Quầy POS**, **Ca làm việc**, **Màn hình KDS**, cùng 4 tab quản trị: **Thực đơn**, **Khu vực & Bàn**, **Nhân sự & PIN**, **Báo cáo**.

### A. Việc hằng ngày theo thứ tự

#### Quản lý ảnh món

1. Trong **Thực đơn → Món uống & Bánh**, tìm món đã lưu rồi chọn **Ảnh**.
2. Chọn ảnh tĩnh JPEG, PNG hoặc WebP, tối đa 4 MB và 20 triệu điểm ảnh. Đặt món ở giữa ảnh để trông rõ ở các khung hình khác nhau. Chỉ tải ảnh được phép công khai.
3. Xem trước rồi bấm **Xác nhận tải ảnh lên** hoặc **Xác nhận thay ảnh**. Muốn bỏ ảnh, chọn **Gỡ ảnh** và xác nhận. Gỡ ảnh vẫn giữ món và giá bán.
4. Kiểm tra ảnh ở quầy và trang khách `/menu`. Trang khách đang mở tự làm mới sau khoảng 30 giây. Hình tách cà phê thay cho ảnh chưa có hoặc không tải được. Nếu mạng gián đoạn, hãy tải lại thực đơn và kiểm tra ảnh hiện tại trước khi thử lại.

#### Bước 1: Kiểm tra thực đơn và khu vực bàn trước giờ mở cửa

- Vào tab **Thực đơn** (*Quản trị thực đơn*): xem 3 mục **Món uống & Bánh**, **Danh mục**, **Topping**.
  - Bấm **+ Thêm món** để thêm món mới, bấm **Sửa** để đổi tên, giá, cỡ hoặc trạng thái, bấm **Báo hết** để khóa nhanh món tạm hết.
  - *Lưu ý:* sửa tên hoặc giá món chỉ áp dụng cho đơn mới, không làm sai lệch hóa đơn đã bán trước đó.
- Vào tab **Khu vực & Bàn** (*Quản trị khu vực và bàn*): bấm **+ Thêm khu vực**, **Sửa khu vực** hoặc **Sửa** từng bàn để sắp xếp sơ đồ bàn. Không tạm ngưng được bàn đang có khách.

#### Bước 2: Hỗ trợ quầy và duyệt giảm giá / hủy món trong ca

- Quản lý có thể trực tiếp lên đơn, thu tiền tại **Quầy POS**, xem tiến độ ở **Màn hình KDS**, mở/chốt ca tại **Ca làm việc**.
- Khi Thu ngân gọi duyệt **giảm giá (tối đa 20%)** hoặc **hủy món / hủy đơn**:
  - Kiểm tra lý do khách đưa ra có đúng thực tế hay không.
  - Tự tay nhập **Mã PIN duyệt (6 chữ số)** của mình trên máy Thu ngân rồi bấm xác nhận.
  - **Không đọc mã PIN cho Thu ngân tự bấm.** Nếu khách cần giảm **trên 20%**, phải báo **Chủ quán** duyệt bằng PIN Chủ quán.

#### Bước 3: Thêm, sửa hoặc khóa tài khoản Thu ngân và Pha chế

1. Mở tab **Nhân sự & PIN**. Quản lý nhìn thấy và quản lý được hai nhóm **Thu ngân** và **Pha chế**.
2. **Thêm nhân sự mới:** bấm **+ Thêm nhân sự** → điền **Tên đăng nhập \***, **Họ và tên \***, chọn **Vai trò \*** (**Thu ngân** hoặc **Pha chế**), nhập **Mật khẩu \*** → bấm **Tạo tài khoản**.
3. **Đặt lại mật khẩu hoặc khóa tài khoản khi nhân viên nghỉ việc / nghi lộ mật khẩu:**
   - Bấm **Sửa** trên dòng nhân sự cần đổi.
   - Đổi **Mật khẩu mới (tùy chọn)** nếu nhân viên quên mật khẩu.
   - Đổi **Trạng thái \*** sang **Đã khóa** rồi bấm **Lưu thay đổi**. Tài khoản bị khóa lập tức bị đẩy ra khỏi mọi máy đang đăng nhập.
4. *Lưu ý:* Quản lý không tự đặt hoặc đổi mã PIN duyệt 6 số — việc này do Chủ quán thực hiện.

#### Bước 4: Kiểm tra chốt ca, giải trình và báo cáo cuối ngày

1. Vào **Ca làm việc** để xem ca đang mở và tab lịch sử các ca đã đóng (gồm số tiền đầu ca, tiền sổ sách, thực đếm, chênh lệch, bàn bàn giao và nội dung giải trình).
2. Vào tab **Báo cáo** (*Báo cáo & Nhật ký kiểm soát*):
   - Chọn nhanh **Hôm nay**, **Hôm qua**, **7 ngày qua**, **Tháng này**, hoặc chọn **Từ ngày** – **Đến ngày** rồi bấm **Áp dụng**. (Số liệu tính theo ngày Việt Nam 00:00–23:59 và tính vào thời điểm thu tiền.)
   - Xem tab **Doanh thu**: đối chiếu tổng doanh thu, số đơn đã thu, tổng giảm giá và tỷ trọng từng cách trả (**Tiền mặt**, **VietQR**, **Thẻ**).

![Màn hình Báo cáo doanh thu theo phương thức thanh toán và theo ngày](./anh/13-bao-cao-doanh-thu.png)

   - Xem tab **Món bán chạy**: kiểm tra nhóm món bán tốt (đã trừ món hủy).
   - Xem tab **Đơn hủy & Món hủy**: kiểm tra các đơn/món bị hủy kèm lý do, người hủy và người duyệt.
   - Xem tab **Nhật ký**: lọc theo **Lọc theo loại hành động** để kiểm tra toàn bộ vết thao tác nhạy cảm (mở/chốt ca, giảm giá, hủy món, khóa tài khoản, khóa PIN). Nhật ký chỉ xem, không ai sửa hay xóa được.

![Tab Nhật ký kiểm soát ghi lại các thao tác quan trọng trong quán](./anh/14-nhat-ky-kiem-soat.png)

---

### B. Xử lý sự cố cho Quản lý

- **Thu ngân không mở được ca mới:**
  - Kiểm tra màn hình **Ca làm việc**: thường do ca trước chốt bị lệch trên `10.000 đ` mà chưa gửi giải trình, hoặc vẫn còn ca cũ đang mở. Gửi giải trình cho ca trước (hoặc chốt ca cũ) xong sẽ mở được ca mới.
- **Thu ngân hoặc Pha chế nhập sai mật khẩu 5 lần bị khóa:**
  - Tài khoản tự mở khóa sau **5 phút**. Nếu nhân viên quên hẳn mật khẩu, vào **Nhân sự & PIN** → bấm **Sửa** → đặt **Mật khẩu mới** → bấm **Lưu thay đổi**.
- **Bị khóa mã PIN duyệt do nhập sai 5 lần:**
  - Chờ đủ **5 phút** đồng hồ đếm ngược tự mở khóa. Trong 5 phút đó, cả người duyệt và tài khoản đang thao tác đều bị khóa phần PIN, nên đổi người duyệt trên cùng tài khoản không được. Nếu cần gấp, Quản lý đăng nhập tài khoản của mình rồi tự hủy món hoặc giảm đến 20%, không cần PIN. Giảm trên 20% thì Chủ quán đăng nhập và tự làm. Nếu quên mã PIN, nhờ **Chủ quán** đặt lại mã PIN mới.
- **Chốt ca bị mất mạng ngay lúc bấm xác nhận:**
  - Không tự ý bỏ qua. Khi có mạng lại, bấm **Gửi lại cùng khóa để nhận biên bản** trên màn hình **Ca làm việc** để lấy đúng biên bản đã chốt.

---

## Phần 4: Chủ quán

Chủ quán có toàn bộ quyền của Quản lý, cộng thêm quyền quản trị đủ 4 vai trò, cài/đổi mã PIN duyệt 6 số và duyệt giảm giá trên 20%.

### A. Việc quản trị và kiểm soát theo thứ tự

#### Bước 1: Quản lý toàn bộ nhân sự và cài mã PIN duyệt 6 số

Mở tab **Nhân sự & PIN** (*Nhân sự & Mã PIN duyệt 6 số*):

![Màn hình Nhân sự và Mã PIN duyệt 6 số của Chủ quán](./anh/15-nhan-su-va-pin.png)

1. **Thêm tài khoản cho mọi vai trò** (**Chủ quán**, **Quản lý**, **Thu ngân**, **Pha chế**):
   - Bấm **+ Thêm nhân sự**.
   - Điền **Tên đăng nhập \***, **Họ và tên \***, chọn **Vai trò \***, nhập **Mật khẩu \***. Nếu tạo Chủ quán hoặc Quản lý, có thể nhập luôn **Mã PIN duyệt 6 số (tùy chọn)**.
   - Bấm **Tạo tài khoản**.
   - *Khuyến nghị:* nên đặt tên đăng nhập tài khoản Chủ quán khó đoán và có thêm một tài khoản Chủ quán dự phòng để tránh bị gián đoạn khi quên mật khẩu hoặc bị nhập sai 5 lần.
2. **Đặt hoặc đổi mã PIN duyệt 6 số** (áp dụng cho tài khoản Chủ quán và Quản lý):
   - Trên dòng tài khoản cần cài, bấm **Đặt PIN** (nếu hiện *Chưa cài PIN*) hoặc **Đổi PIN** (nếu hiện *Đã cài PIN*).
   - Nhập 6 chữ số vào ô **Mã PIN duyệt 6 số \*** rồi bấm **Lưu mã PIN**.
   - **Nhắc nhân sự cấp quản lý:** không chọn số dễ đoán (`123456`, ngày sinh...), không ghi ra giấy dán ở quầy và không cho nhân viên mượn PIN.
3. **Khóa tài khoản hoặc đổi vai trò / mật khẩu:**
   - Bấm **Sửa** trên dòng tài khoản cần chỉnh.
   - Đổi **Vai trò \***, đặt **Mật khẩu mới (tùy chọn)**, hoặc chuyển **Trạng thái \*** sang **Đã khóa** rồi bấm **Lưu thay đổi**.
   - Khi bị khóa, đổi vai trò hoặc đổi mật khẩu, mọi phiên đăng nhập cũ của người đó trên các máy khác đều tự động mất hiệu lực ngay.

#### Bước 2: Duyệt giảm giá trên 20% khi có yêu cầu đặc biệt

- Mọi khoản giảm **trên 20% đến 100%** (ví dụ khách VIP, lỗi phục vụ cần miễn phí cả đơn) đều bắt buộc **Chủ quán** duyệt bằng mã PIN 6 số (hoặc Chủ quán tự thao tác trên tài khoản của mình).
- *Mẹo khi muốn giảm miễn phí hoàn toàn `0 đ`:* nếu giảm `100%` theo phần trăm mà hệ thống làm tròn `1.000 đ` còn dư lẻ, bấm nút chuyển sang giảm theo **số tiền bằng đúng tạm tính** ngay trong hộp thoại giảm giá.

#### Bước 3: Kiểm soát tiền, đơn hủy và nhật ký cuối ngày / cuối tuần

1. Mở tab **Báo cáo** → **Doanh thu**: đối chiếu tổng tiền mặt với các biên bản chốt ca ở **Ca làm việc**, và đối chiếu tổng **VietQR**, **Thẻ** với sao kê app ngân hàng / máy quẹt thẻ.
2. Mở tab **Đơn hủy & Món hủy**: rà soát lý do hủy bất thường (hủy lặp nhiều lần, hủy sau khi đã pha xong).
3. Mở tab **Nhật ký**: lọc xem các sự kiện giảm giá lớn, hủy đơn, khóa tài khoản, nhập sai PIN bị khóa và các ca chốt lệch tiền phải giải trình.
4. Nếu có chỉnh sửa thực đơn hoặc sơ đồ bàn, dùng tab **Thực đơn** và **Khu vực & Bàn** tương tự Quản lý.

---

### B. Xử lý sự cố cho Chủ quán

- **Nghi ngờ lộ mã PIN hoặc lộ mật khẩu của Quản lý / nhân viên:**
  - Vào ngay **Nhân sự & PIN**: bấm **Đổi PIN** cho Quản lý hoặc bấm **Sửa** để đặt mật khẩu mới / chuyển sang **Đã khóa**. Mọi phiên cũ sẽ bị ngắt ngay lập tức.
- **Tài khoản Chủ quán bị khóa tạm 5 phút do nhập sai mật khẩu 5 lần:**
  - Chờ đủ **5 phút** rồi đăng nhập lại đúng mật khẩu (nếu có tài khoản Chủ quán dự phòng, có thể dùng ngay tài khoản dự phòng trong lúc chờ).
- **Lệch tiền giữa sổ sách VietQR trên báo cáo và tiền thực nhận ở app ngân hàng:**
  - Nhắc lại quy tắc quầy: hệ thống không tự kiểm tra tiền về ngân hàng. Đối chiếu mã đơn `ORD-...` trong mục **Đơn đã thu hôm nay** hoặc **Báo cáo** với lịch sử giao dịch ngân hàng để tìm đơn nào khách chưa chuyển xong nhưng Thu ngân đã lỡ bấm xác nhận.
- **Trang đăng nhập báo *Đang có quá nhiều lượt đăng nhập* kéo dài:**
  - Đây là cơ chế tự bảo vệ để quầy bán hàng không bị chậm khi có nhiều yêu cầu đăng nhập dồn dập. Nhân viên đang bán trên POS và KDS không bị thoát ra; người mới đăng nhập chờ vài giây rồi thử lại. Nếu tình trạng kéo dài bất thường, báo bộ phận kỹ thuật kiểm tra.
