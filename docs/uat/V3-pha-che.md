# UAT vòng 3 · Pha chế · 23/12/2026

Codex dùng hồ sơ riêng UAT3-PhaChe-Codex trên Orca, tài khoản thử BARISTA, ứng dụng cục bộ cổng 3217. Tab A 1024×768, tab B 390×844. Mọi tên ảnh dưới đây tính từ `.local-db/uat-v3/`. Mã #0755 viết tắt cho ORD-20261223-0755, tương tự các đơn khác. Giờ Việt Nam.

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 3 | 1 | Pha chế | Codex | Đăng nhập, bật âm báo, tải lại /kds | Nhớ lựa chọn, nút khớp thực tế | Từ Tắt sang Bật, sau tải lại vẫn Bật. Hàng đợi 309 phiếu, 438 món, 3 cột. Khi có phiếu, bộ phát âm của trình duyệt chạy | Đạt phần mềm | pc-reload.png |
| 3 | 2 | Pha chế | Codex | Chờ 02, bấm “Có 4 phiếu mới” | Thấy phiếu trong 2 giây, nhảy đúng nhóm | Tới nhóm #0752, #0753, #0755 và #0754. W01 #0755 hiện sau 475 ms. Riêng #0754 trễ trong đợt giả lập mất mạng | Đạt khi kết nối ổn định | pc-jump.png |
| 3 | 2a | Pha chế | Codex | #0752 bấm Bắt đầu hai lần cách 80 ms, sau đó hoàn thành lần lượt cà phê sữa và bánh chuối | Mỗi lần chỉ tiến một bước, hoàn thành hết thì ẩn | Sau bấm đúp cà phê Đang pha, bánh Chờ pha. Bấm Xong từng món, phiếu rời hàng đợi sau món cuối | Đạt | pc-double.png |
| 3 | 3 | Pha chế | Codex | Sau 03 tìm TR01, báo hết, phát 04, sau 05 mở lại | Đổi đúng Trà đào | Hết hàng, có nút Mở lại, sau mở hiển thị Còn hàng. Chỉ kiểm phía KDS | Đạt | pc-het-ok.png, pc-mo.png |
| 3 | 4 | Pha chế | Codex | Chỉ bắt đầu Latte L #0755 W01, cuộn về #0001, phát 06, chờ hủy | Báo đúng món đang pha dù ở xa, Xem phiếu đưa về đúng chỗ | 05:31:33 cảnh báo đỏ “DỪNG NGAY” ghi đúng bàn, mã và món. Ba lần phát nốt so với hai cho phiếu mới. Xem phiếu đưa #0755 vào giữa màn hình, Latte gạch ngang, mất nút pha. 05:32:00 báo thêm Trà vải đang chờ, phân biệt đúng | Đạt phần mềm | pc-latte.png, pc-cancel.png, pc-cancel-see.png, pc-tables.png |
| 3 | 5a | Pha chế | Codex | Theo dõi gọi thêm rồi chuyển W01 sang W04 | Hai lượt cùng đổi bàn, giữ ghi chú và trạng thái | 05:32:27 có lượt 2. 05:32:40 cả hai lượt #0755 sang W04, còn Bánh ngọt, Bánh chuối, Bánh phô mai chờ pha và hai món đã hủy | Đạt | pc-move1.png |
| 3 | 5b | Pha chế | Codex | Theo dõi tách rồi gộp | Không mất, nhân đôi hoặc báo hủy nhầm | 05:33:06 Bánh phô mai sang W05 #0759, Bánh chuối ở lại lượt 2 W04. 05:33:20 W05 có ba bánh mỗi loại một, lượt 2, 3, 4. W04 chỉ còn hai dòng hủy từ trước. Không có cảnh báo hủy mới | Đạt về số món | pc-move2.png, pc-merge.png, pc-merge2.png |
| 3 | 6a | Pha chế | Codex | Ngắt mạng B, nhận #0752 ở A, nối lại B | Giữ phiếu, báo mất mạng, tự nhận bù | B giữ 309 phiếu, cảnh báo đỏ. Khi nối lại lên 310, #0752 hiện một lần, đúng ghi chú Ít ngọt | Đạt | pc-offline.png, pc-back.png, pc-mobile-new.png |
| 3 | 6b | Pha chế | Codex | Ngắt mạng B rồi thử Bắt đầu #0752. Chặn riêng API KDS rồi thử lại trên #0754 | Theo SCR-05, khóa nút khi không gửi được, báo lỗi rõ tại nơi thao tác | Vẫn bấm được, có lúc hiện Đang gửi. Thông báo lỗi nằm đầu danh sách ngoài tầm nhìn. Sau kết nối lại cả hai vẫn Chờ pha | Lỗi PC-01 | pc-offline-click.png, pc-blocked.png |
| 3 | 6c | Pha chế | Codex | Chỉ chặn luồng sự kiện trên B, tải lại, chờ #0753 | Vẫn nhận trong 2 giây | Nhãn Đồng bộ 1,5s, các lần hỏi cách nhau khoảng 1,5 giây. #0753 hiện sau 1.423 ms. Gỡ chặn tự trở lại Trực tuyến | Đạt về thời gian | pc-sse.png, pc-mobile-new.png |
| 3 | 7 | Pha chế | Codex | 05:29:50.758 trên #0753, A bấm Bắt đầu Bánh phô mai, B bấm Làm cả phiếu (2) | Hai màn hình thống nhất, không nhảy bước | Hai món đều Đang pha trên cả hai tab. A có thông báo trạng thái đã thay đổi ở đầu danh sách. Kiểm tra API thấy cả hai IN_PROGRESS | Đạt | pc-race-a.png, pc-race-b.png |
| 3 | 8 | Pha chế | Codex | Gõ trực tiếp /tables, /pos, /shift, /admin/menu, /admin/tables, /admin/staff, /admin/reports | Chặn trang ngoài quyền, ẩn giá và liên kết | Cả 7 lần về /kds, không thấy giá hay liên kết ngoài quyền, kể cả lúc chọn TR01 | Đạt | pc-role.png, pc-het-ok.png |
| 3 | 8a | Pha chế | Codex | Điện thoại 390×844, cuộn tới W02 khi có 2 phiếu mới | Dùng được từng nút | Một cột, không cuộn ngang. Nút báo phiếu che một phần nút Làm cả phiếu, bấm phần chồng lên nhau bị cuộn đi | Lỗi PC-02 | pc-mobile.png, pc-cover.png, pc-cover-after.png |
| 3 | 9 | Pha chế | Codex | Theo dõi kết nối cả hai tab | Tự hồi, xác định được lúc gián đoạn | A có một lần báo mất kết nối trong lúc giả lập trên B, chi tiết bên dưới | Cần theo dõi | pc-offline.png, pc-back.png |
| 3 | 10 | Pha chế | Codex | Sau 08 lúc 05:35:06, đối chiếu A lúc 05:35:56 rồi tải lại B | Phiếu bàn để lại không biến mất | Cả hai còn W02 #0756 hai bánh, W03 #0757 một bánh, W03 #0760 cà phê đen L và bánh chuối, W05 #0759 ba bánh. Tổng 8 món chờ trên các bàn này. KDS không phân biệt đơn nào còn nợ | Đạt | pc-after.png, pc-after2.png |

## Danh sách lỗi đã tái hiện

### PC-01 · Trung bình · Bấm được khi mất kết nối, lỗi gửi nằm ngoài màn hình

- Mở 390×844, ngắt mạng, chờ KDS hiện Mất kết nối, cuộn xuống #0752, bấm Bắt đầu. Thử lại với #0754 khi chặn riêng các yêu cầu KDS.
- Mong đợi theo SCR-05 là khóa nút khi không gửi được và báo rõ ngay lúc bấm.
- Thực tế 2/2 lần nút vẫn nhận bấm. Ở #0752 hiện Đang gửi. Ở #0754 sau khi gửi lỗi nút lại ghi Bắt đầu, không có cảnh báo tại phiếu. Dòng “Mất kết nối khi gửi trạng thái” ở đầu danh sách trong khi vị trí cuộn hơn 76.000 px. Khi mạng lại cả hai món vẫn chờ. Chưa thấy mất dữ liệu.

### PC-02 · Thấp · Nút phiếu mới che nút làm cả phiếu ở 390×844

- Để còn thông báo phiếu mới, cuộn cho chân phiếu W02 #0756 sát đáy màn hình. Mong đợi đọc và bấm được nút làm cả phiếu.
- Thấy chồng nút 2 lần (pc-blocked.png, pc-cover.png). Bấm tọa độ (285, 785) trong vùng chồng 1/1 lần nhảy tới nhóm #0759, cả hai bánh #0756 vẫn chờ. Cuộn thêm một chút có thể bấm đúng.

## Nhật ký kết nối và cách đo

Cả bốn đợt dưới đây có 2 tab cùng hồ sơ. Giờ lấy từ giao diện và đồng hồ trình duyệt. Thời lượng là khoảng hiện trạng thái, gồm cả thời gian cố ý giữ mất mạng.

| Tab | Bắt đầu | Tự hết | Thời lượng | Tình huống |
|---|---|---|---|---|
| B | Khoảng 05:26:14, đã thấy lúc 05:26:23.811 | 05:26:35.158 | Quan sát ít nhất 11,35 giây | Chủ động ngắt mạng rồi nối lại, chưa đo được chính xác lúc bắt đầu |
| B | 05:27:50.173 | 05:28:08.621 | 18,45 giây | Ngắt mạng lần hai. Lúc 05:27:50.240 nhãn tạm về đồng bộ định kỳ, 05:27:51.562 báo mất lại đến khi có mạng |
| A | 05:28:01.619 | 05:28:09.042 | 7,42 giây | Chỉ ra lệnh ngắt B. A có yêu cầu hàng đợi 05:28:02.522 kéo dài 5.000 ms. #0754 gửi 05:27:54.337, hiện 05:28:09.042, trễ 14,705 giây. Chưa đủ bằng chứng quy nguyên nhân cho số tab, ứng dụng hay giả lập |
| B | 05:32:36.080 | 05:32:48.209 | 12,13 giây | Chặn API KDS, bấm lúc khoảng 05:32:43, thấy lỗi gửi lúc 05:32:43.945, gỡ chặn sau 05:32:47.302. Lúc kiểm lại 05:33 lỗi gửi cũng đã hết |

Không thấy dòng riêng “quá thời gian” trong các lần quan sát. Khi chỉ chặn SSE, B báo Đồng bộ 1,5s lúc 05:27:06.477 và đã trở lại Trực tuyến lúc 05:27:39 sau khi gỡ chặn. SCR-05 ghi 2 giây. Không tính chế độ dự phòng là mất mạng.

- Lệnh đã dùng qua Orca CLI và script tạm gồm `tab create`, `viewport`, `snapshot --interactive`, `fill --value-stdin`, `click`, `reload`, `eval`, `goto`, `mouse click`, `screenshot`. Dùng `eval` để bấm nút giao diện, hẹn cùng thời điểm trên hai tab, đọc thay đổi giao diện và theo dõi bộ phát âm. Không ghi thông tin đăng nhập.
- Dùng `exec --command "set offline true"` rồi `set offline false` trên B. Giả lập lỗi bằng `network route **/api/v1/events/stream* --abort` hoặc `network route **/api/v1/kds/** --abort`, sau đó `network unroute` từng mẫu. Chỉ đọc API `GET /api/v1/kds/queue` để đối chiếu thời điểm gửi, số món và trạng thái. Không dùng API để thay thao tác bán hàng hay pha chế.
- Độ trễ xấp xỉ từ sentAt đến lúc trình duyệt A cập nhật hàng đợi trên cùng máy. #0752 381 ms, #0753 384 ms, #0755 475 ms, #0756 871 ms, #0757 550 ms, #0758 293 ms, #0755 lượt 2 295 ms, #0760 491 ms. Tách riêng #0754 trong bảng trên. Lúc đầu dùng thay đổi số phiếu để xác định thời điểm, từ W01 có thêm nội dung thẻ. Nhật ký trong pc-1a52052603437.json và pc-79ca*.json, phần mili giây có khoảng trống bên trái đọc như số 0.

## Chỗ khó hiểu

- Khi tách rồi gộp, chuông báo phiếu mới hai lần trong khi số món vẫn 449. W05 có lượt 3 hiển thị trước lượt 2 vì giữ giờ gọi ban đầu. Dễ hiểu nhầm là khách gọi thêm. Chưa có quy tắc riêng yêu cầu tắt âm trong tình huống này.
- W03 cùng lúc có #0757 và #0760. Cần nhìn cả mã đơn khi giao bánh, nhất là hai phiếu đều có Bánh chuối. Không kết luận trùng đơn từ tên bàn.

## Thao tác thừa

Sau khi bấm Xem phiếu vẫn cần bấm Đã biết để dọn cảnh báo. Nếu gửi lỗi ở cuối hàng đợi phải cuộn lên đầu để đọc lý do rồi tìm lại phiếu.

## Điều làm nhân viên bực mình

Khi hai người cùng thao tác #0753, lời nhắc xem lại hàng đợi ở đầu danh sách ngoài vùng nhìn thấy. Tại quầy chỉ thấy nút đổi, khó biết đồng nghiệp vừa làm thay.

## Chưa chạy

Không kiểm tra độ to, độ dễ nghe của loa thật trong quán. Chưa thử ngắt đường truyền vật lý hoặc chờ trọn 10 phút từ lúc hủy Latte để kiểm thời điểm tự ẩn. Không kiểm phần POS khóa TR01 và số tiền do thuộc vai khác.
