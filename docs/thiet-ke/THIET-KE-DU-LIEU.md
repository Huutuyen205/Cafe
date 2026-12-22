# T-005 · Thiết kế dữ liệu Cafe POS V1

Codex soạn ngày 22/12/2026, chờ Claude review. Căn cứ [hợp đồng API §2–3](HOP-DONG-API.md), [BR-01..22](../yeu-cau/YEU-CAU-V1.md), PRD, AD-2..8 và DEC-003..009. Đây là đề xuất cho T-010. Chưa thay đổi schema. **Assumption** áp dụng cho các giới hạn, chính sách và cột bổ sung chưa quy định trong nguồn.

## 1. Quy ước đọc bảng

Mỗi bảng có thêm `id text PK` do Prisma tạo bằng cuid(), trừ khi ghi khác. Tên bảng SQL như bên dưới. Tên cột ghi theo Prisma camelCase, ánh xạ snake_case. Mặc định bắt buộc, dấu ? là cho phép NULL. T = text, I = integer 32 bit, B = boolean, D = timestamp(3) UTC theo schema cũ. Giờ nghiệp vụ Asia/Ho_Chi_Minh. U = unique, IX = chỉ mục B-tree theo thứ tự ghi. C = createdAt D mặc định giờ máy chủ, M = C và updatedAt D do Prisma cập nhật. Các danh sách trạng thái dùng enum PostgreSQL riêng theo miền, giá trị đầu là mặc định nếu không nêu khác. Các khóa ngoại là text, chặn xóa bản ghi cha (RESTRICT) trừ quan hệ cũ nêu rõ. Thêm IX cho từng FK chưa đứng đầu một chỉ mục. Tên hiển thị phải khác rỗng sau trim. Assumption chuẩn hóa tên bằng trim và chữ thường trong chỉ mục duy nhất, mã món viết hoa.

## 2. Nền tảng hiện có và phần bổ sung

| Model / bảng | Cột ngoài id | Khóa, quan hệ và chỉ mục |
|---|---|---|
| User / users | username T, fullName T, role OWNER/MANAGER/CASHIER/BARISTA bắt buộc chọn, status ACTIVE/LOCKED, passwordHash T, approvalPinHash T?, M | U(username), IX(role,status). Chỉ O/M được có PIN. Không xóa nhân sự, chỉ khóa. |
| Session / sessions | tokenHash T, userId T, expiresAt D, revokedAt D?, M | U(tokenHash), userId → users CASCADE theo bản cũ, IX(userId,revokedAt,expiresAt). Chỉ lưu HMAC, hạn trượt 12 giờ. |
| PinAttemptLockout / pin_attempt_lockouts | scopeKey T, failedCount I=0, lockedUntil D?, M | U(scopeKey), phạm vi ACTOR và APPROVER theo id. |
| AuditLog / audit_logs | actorId T?, approverId T?, action T, targetType T, targetId T, detail T, C | Hai FK users SET NULL theo bản cũ, trigger bất biến ngăn sửa. IX(action,createdAt), IX(actorId,createdAt). Thêm IX(targetType,targetId,createdAt), IX(createdAt,id). |
| LoginAttemptLockout / login_attempt_lockouts (mới) | username T, failedCount I=0, lockedUntil D?, M | U(username) chuẩn hóa theo login, không FK để xử lý cả tên không tồn tại. IX(lockedUntil). |

CHECK bộ đếm 0..5 và chỉ có hạn khóa khi đếm đủ 5. Kiểm dữ liệu cũ trước khi bổ sung. Khóa tạm 5 phút tách khỏi users.status. Tạo dòng đếm nếu thiếu, khóa FOR UPDATE theo scopeKey tăng dần, đọc lại sau khi chờ. Đang khóa thì từ chối cả thông tin đúng. Hết hạn bắt đầu lại từ 0. Sai tăng một lần, ghi sự kiện sai và một PIN_LOCKOUT khi vừa chạm 5. Đúng đặt lại phạm vi tương ứng. Commit giao dịch kiểm tra trước khi trả lỗi, độc lập với rollback đơn. Không dùng kết quả /verify-pin của client để cấp quyền. Khi ghi đơn kiểm lại vai trò, trạng thái, phiên và phiên bản thông tin duyệt đã kiểm trong chính yêu cầu đó. Tuần tự hóa thay đổi nhân sự bằng khóa giao dịch chung, kiểm chủ cuối trong khóa.

## 3. Thực đơn và sơ đồ

| Model / bảng | Cột ngoài id | Khóa, quan hệ và chỉ mục |
|---|---|---|
| Area / areas | name T, sortOrder I=0, active B=true, M | U(tên chuẩn), IX(active,sortOrder,id) |
| Table / tables | areaId T, name T, sortOrder I=0, active B=true, M | areaId → areas, U(areaId,tên chuẩn), IX(areaId,active,sortOrder,id) |
| Category / categories | name T, sortOrder I=0, status ACTIVE/HIDDEN, M | U(tên chuẩn), IX(status,sortOrder,id) |
| MenuItem / menu_items | categoryId T, code T, name T, basePrice I, status AVAILABLE/OUT_OF_STOCK/ARCHIVED, M | categoryId → categories, U(code) kể cả ngừng bán, IX(categoryId,status,name) |
| SizeOption / size_options | menuItemId T, name T, extraPrice I, status ACTIVE/INACTIVE, M | menuItemId → menu_items, U(menuItemId,tên chuẩn), U(menuItemId,id) cho FK ghép, IX(menuItemId,status) |
| Modifier / modifiers | name T, price I, status AVAILABLE/OUT_OF_STOCK, M | U(tên chuẩn), IX(status,name) |

CHECK sortOrder và giá ≥ 0. Assumption topping dùng chung, mỗi loại một lần mỗi dòng. HIDDEN không nhận gọi mới. Size bị bỏ chuyển INACTIVE. Không tái kích hoạt ARCHIVED qua API-13. Bàn trống nếu không có đơn giữ bàn theo §5. Khu hoặc bàn tắt không nhận khách. Không đổi khu hay tắt khi đang có khách. Đơn tại bàn trả trước lưu tên bàn tại lúc bán, không chiếm bàn. Không lưu trạng thái bàn riêng.

## 4. Ca, đơn và sổ thu

Quy ước trong bảng dưới, các cột kết thúc bằng By hoặc ApprovedBy là FK users. Nhóm V gồm voidedAt D?, voidedBy T?, voidApprovedBy T?, voidReason T?. Khi VOIDED phải đủ cả nhóm và lý do 3..200 ký tự sau trim, trạng thái khác để trống cả nhóm.

| Model / bảng | Cột ngoài id | Khóa, quan hệ và chỉ mục |
|---|---|---|
| Shift / shifts | status OPEN/CLOSED, openedBy T, openedAt D, openingCash I, closedBy T?, closedAt D?, countedCash I?, expectedCash I?, variance I?, explanation T?, M | IX(openedAt,id), IX(closedAt,id), unique một phần §5 |
| Order / orders | code T, shiftId T, tableId T?, tableName T?, serviceType DINE_IN/TAKEAWAY, paymentMode PAY_FIRST/PAY_LATER, status SUBMITTED/PAID/VOIDED/MERGED, createdBy T, createdByName T, draftStartedAt D, submittedAt D, paidAt D?, paidBy T?, settlementTx T? (nội bộ), subtotal I, discountType PERCENT/AMOUNT?, discountValue I?, discountAmount I=0, discountReason T?, discountApprovedBy T?, total I, version I=1, V, mergedIntoOrderId T?, M | U(code), shiftId → shifts lúc tạo, tableId → tables, mergedIntoOrderId → orders, IX(status,submittedAt,id), IX(paidAt,id) WHERE PAID, IX(voidedAt,id) WHERE VOIDED |
| OrderItem / order_items | orderId T, batchNo I, menuItemId T, name T, basePrice I, sizeOptionId T?, sizeName T?, extraPrice I=0, unitPrice I, quantity I, note T?, lineTotal I, status QUEUED/IN_PROGRESS/DONE/VOIDED, sentAt D, kdsAckAt D?, startedAt D?, doneAt D?, V, originItemId T?, M | orderId → orders, menuItemId → menu_items, (menuItemId,sizeOptionId) → size_options(menuItemId,id), originItemId → order_items cho phần tách. IX(orderId,batchNo,id), IX(sentAt,id) WHERE QUEUED hoặc IN_PROGRESS, IX(voidedAt,id) WHERE VOIDED |
| OrderItemModifier / order_item_modifiers | orderItemId T, modifierId T, name T, price I | FK order_items và modifiers, U(orderItemId,modifierId) |
| Payment / payments | orderId T, shiftId T, method CASH/VIETQR/CARD, amount I, receivedAmount I?, changeAmount I=0, reference T?, C | FK orders và shifts lúc thu, IX(orderId,method), IX(shiftId,method,createdAt). Assumption U(orderId,method) thay IX đầu, gộp cùng phương thức thành một khoản. |
| ShiftHandoverSnapshot / shift_handover_snapshots | shiftId T, orderId T, orderCode T, tableId T, tableName T, total I, C | FK shifts, orders, tables. U(shiftId,orderId), U(shiftId,tableId). Chụp lại mỗi lần bàn qua ca. |
| IdempotencyKey / idempotency_keys | key uuid, userId T, action T, requestHash T, response jsonb?, httpStatus I?, C | U(key), userId → users, IX(userId,action,createdAt). response và httpStatus chỉ trống khi đang xử lý. |
| OrderCodeReservation / order_code_reservations | code T, userId T, orderId T?, businessDate date, serialNo I, C | U(code), U(businessDate,serialNo), U(orderId) khi có, FK users và orders, IX(userId,createdAt) |

### CHECK và quy tắc nhiều dòng

- Tiền VND nguyên 0..2.147.483.647 cho từng cột, trừ variance có dấu. Tính trung gian và SUM bằng bigint, từ chối vượt miền trước khi ghi. Báo cáo chỉ xuất số JSON an toàn. CHECK version, batchNo ≥1, quantity 1..50, note ≤150, unitPrice = basePrice + extraPrice. Không chọn size thì sizeName NULL và extraPrice = 0, có chọn thì bắt buộc tên. Ảnh tên và giá độc lập với thực đơn.
- Dòng = (unitPrice + tổng price topping) × quantity. Tạm tính bằng tổng dòng chưa hủy. total = subtotal − discountAmount ≥ 0. Không giảm thì số giảm 0, còn lại của nhóm giảm NULL. Có giảm bắt buộc loại, giá trị, lý do 3..200, người duyệt. AMOUNT từ 1 đến subtotal và bằng số giảm. Assumption PERCENT nguyên 1..100, số giảm = min(subtotal, floor((subtotal × value + 50.000) / 100.000) × 1.000). Quyền theo % nhập hoặc so 100 × số tiền với 20 × subtotal. Ghi AuditLog cùng giao dịch cho thay đổi đơn, thu, duyệt, hủy, gỡ giảm và ca.
- TAKEAWAY chỉ PAY_FIRST, không bàn. DINE_IN cần tên và id bàn (Assumption). SUBMITTED chỉ PAY_LATER tại bàn. PAY_FIRST phải PAID ngay. PAID khi và chỉ khi có cả paidAt và paidBy. MERGED mới có đích, khác chính nó. Chỉ gộp hai đơn mở, chuyển dòng còn hiệu lực sang đích. Nguồn MERGED không doanh thu, không tính hủy. Lưu số tiền trước khi gộp hoặc hủy trong nhật ký để báo cáo đúng ngay cả khi số còn phải thu về 0.
- CHECK amount > 0. CASH bắt buộc receivedAmount ≥ amount, changeAmount = receivedAmount − amount. Khác CASH thì receivedAmount NULL, changeAmount = 0. CARD bắt buộc reference khác trắng. Máy chủ kiểm tổng khoản bằng total, cùng ca thu, đơn khác PAID không có khoản. Assumption tổng 0 cho phép PAID với mảng rỗng, dùng AuditLog ghi ca thu và thêm cột orders.paidShiftId T? → shifts, IX(paidShiftId,paidAt), bắt buộc đúng khi PAID kể cả trả 0. Khoản thu phải cùng paidShiftId.
- OPEN không có dữ liệu chốt. CLOSED đủ người, giờ, số đếm, sổ, lệch, closedAt ≥ openedAt. expectedCash = openingCash + SUM(amount CASH của ca), variance = countedCash − expectedCash. Chỉ cho phép explanation dài 3..500 khi abs(variance) > 10.000. Giá trị NULL lúc đóng là đang chờ giải trình nếu vượt ngưỡng.
- CHECK startedAt ≥ sentAt nếu có, doneAt cần startedAt và không sớm hơn, kdsAckAt ≥ sentAt nếu có. QUEUED chưa bắt đầu, IN_PROGRESS có bắt đầu chưa xong, DONE đủ hai mốc. VOIDED giữ lịch sử. Duy trì kiểm tra tổng liên bảng ở service trong giao dịch và trigger ràng buộc hoãn tới commit trên thay đổi đơn, dòng, topping và khoản thu. Không dùng CHECK truy vấn bảng khác. Kiểm NULL tường minh để không lọt tổ hợp thiếu dữ liệu.

## 5. Đồng thời và bất biến

1. Unique một phần trên shifts(status) WHERE status='OPEN' và orders(table_id) WHERE status='SUBMITTED' AND payment_mode='PAY_LATER'. Chuyển vi phạm thành 409 SHIFT_ALREADY_OPEN hoặc TABLE_OCCUPIED. IX bổ sung shifts(closed_at) cho CLOSED chưa giải trình và abs(variance)>10000.
2. Xác thực, phân quyền, chuẩn hóa dữ liệu. Khóa UUID theo yêu cầu, action gồm phương thức, đường dẫn và id đích. Băm nội dung nghiệp vụ đã chuẩn hóa gồm phiên bản và id người duyệt, loại PIN, cookie và bí mật. Chèn trước bằng ON CONFLICT DO NOTHING. Khi trùng, đọc lại ở câu lệnh kế tiếp, chỉ trả kết quả cũ khi cùng người, action và hash, trước kiểm version. Khác trả 409. Lưu mã HTTP và DTO an toàn cùng transaction, lỗi rollback cả khóa. Không lưu PIN trong kết quả hay nhật ký. Nếu cần xác minh PIN độc lập, thực hiện trước khi giữ khóa nghiệp vụ, kiểm tra nhanh kết quả đã lưu trước bước PIN và kiểm trùng lần nữa khi chèn.
3. READ COMMITTED. Mở và chốt cùng giữ khóa tư vấn cấp giao dịch chung. Chốt khóa đúng shiftId OPEN FOR UPDATE, ghi số đếm trước khi tính sổ trong cùng transaction (Assumption dùng bản ghi AuditLog số đếm trước khi cập nhật ca). Truy vấn tổng và chụp bàn bằng câu lệnh mới sau khi chờ. Mở kiểm lại tồn đọng. Mọi thay đổi đơn và bàn giao giữ FOR SHARE ca OPEN đến commit, kiểm lại id sau chờ, không tự chuyển yêu cầu đang chờ sang ca khác. Đơn cũ vẫn thuộc ca tạo, thu ở ca mới khi gửi lệnh mới.
4. Thứ tự chung sau ca là khu, bàn, đơn, danh mục, món, size, topping, dòng đơn, tăng dần id từng nhóm. Khóa ghi FOR UPDATE với đối tượng thay đổi, FOR SHARE với thực đơn được dùng. Đọc lại liên kết sau khóa, lệch trả 409. Kiểm version cả hai đơn, tăng mỗi đơn bị thay đổi một lần. Thao tác KDS chỉ khóa dòng theo id, không thay version tài chính. Tách giữ snapshot, sentAt, ACK, tiến độ và gốc, không phát lượt pha mới. Gộp ánh xạ lượt nguồn vào số mới sau lượt cuối đích. Gỡ giảm theo BR-05, bảo toàn tổng trước giảm. Phát SSE sau commit.
5. Mọi mã kể cả mã cấp trực tiếp đi qua cùng bảng giữ mã. Khóa tư vấn theo ngày VN, lấy số tiếp theo 1..9999, kiểm định dạng ORD-YYYYMMDD-NNNN khớp ngày và số. Hết dải trả lỗi, không quay vòng. Khóa dòng giữ mã, kiểm chủ, ngày và chưa dùng, gắn orderId đúng code trong giao dịch tạo đơn. Theo DEC-026, nhận mã chưa dùng của đúng người nếu ngày trên mã là hôm nay hoặc hôm qua theo giờ Việt Nam. Các trường hợp khác trả 409 ORDER_CODE_INVALID. Doanh thu vẫn tính theo thời điểm thu.
6. Báo cáo theo khoảng [đầu ngày, đầu ngày sau) giờ VN. Tổng đơn PAID và giảm theo paidAt, ca theo paidShiftId, phương thức theo payments, món theo dòng chưa hủy trước giảm. Tổng hợp riêng trước khi nối. Đơn hủy và dòng hủy lẻ theo voidedAt, không cộng hai lần. Đối soát CASH riêng với sổ ca.

## 6. Trigger, quyền và triển khai sau duyệt

- INV-6 ở service và BEFORE DELETE chặn OLD.status PAID trên orders và CLOSED trên shifts. BEFORE UPDATE cấm thay đổi đơn PAID kể cả đổi trạng thái để xóa. Ca CLOSED chỉ cho đúng một lần NULL sang explanation hợp lệ khi cần, so toàn bộ cột khác kể cả updatedAt không đổi (dùng cập nhật SQL chuyên biệt). Ghi người và thời điểm giải trình trong audit. Giữ audit_logs_immutable_guard hiện tại. payments và ảnh bàn giao chặn UPDATE/DELETE.
- BUG-016. PostgreSQL ghi settlement_tx khi chốt đơn. Dấu này gồm mã giao dịch và thời điểm bắt đầu, không trả qua API. Các đơn PAID cũ không có dấu vẫn được bảo vệ. Ghi PAID trước khi chèn các khoản thu, trong cùng một giao dịch và cùng ca thu. Với PAY_FIRST, tạo đơn PAID rồi chèn dòng và topping ban đầu trong giao dịch đó. Với PAY_LATER, hoàn thành các dòng trước khi đổi trạng thái. Không chuyển món từ đơn khác vào đơn đã thu. Kiểm tổng khoản thu tại service theo hợp đồng mục 6.4.
- Chặn sửa ảnh giá, tên và topping đã chốt, chặn thêm, xóa và sửa phần tiền của dòng đã trả. Cho phép riêng tiến độ và ACK KDS hợp lệ kể cả sau PAID. Kiểm lúc kết thúc giao dịch tạo trả trước để cho phép chèn đủ dòng ban đầu. Thu hồi TRUNCATE, DDL và quyền tắt trigger của runtime.
- Bật ENABLE và FORCE ROW LEVEL SECURITY trên mọi bảng ứng dụng cũ và mới. REVOKE ALL từ PUBLIC, anon, authenticated nếu tồn tại, không policy cho các vai này. Assumption runtime riêng không sở hữu bảng, không BYPASSRLS, GRANT và policy chỉ cho runtime theo thao tác cần thiết, audit và payments chỉ SELECT/INSERT. Tách tài khoản migration. Kiểm cả quyền kế thừa, quyền mặc định và bảng quản lý migration nếu trong schema công khai.
- T-010 tạo migration **mới** sau 20261215000000_init_foundation, giữ nguyên bản cũ và checksum. Kiểm dữ liệu cũ trước, dừng nếu vi phạm. Tạo enum, bảng theo thứ tự phụ thuộc, FK tự tham chiếu sau bảng, index, CHECK, trigger, RLS và quyền trong giao dịch. Đồng bộ schema Prisma, ghi SQL riêng cho phần Prisma không biểu diễn. Thử từ DB trắng và từ bản nền có dữ liệu giả bằng `npm run db:migrate`, chạy lại không phát sinh thay đổi. So sánh khóa, số hàng, quyền và trigger. Nếu lỗi rollback giao dịch hoặc tạo migration sửa tiếp, không reset hay sửa lịch sử.

## 7. Seed cục bộ dự kiến

Chỉ chạy sau khi thay seed cũ. Trình chạy tự cấp kết nối loopback đã xác minh đúng cụm và DB mẫu dưới .local-db/ trong workspace, từ chối cấu hình ngoài trước kết nối. Không đọc tệp môi trường. Tạo mật khẩu ngẫu nhiên riêng và PIN sáu chữ số cho O/M trong bộ nhớ, băm scrypt, chuyển trực tiếp cho bộ thử, không log. Trong một giao dịch thêm nếu thiếu theo khóa tự nhiên, không đổi mật khẩu, quyền, trạng thái hay doanh số khi chạy lại.

| Nhóm | Dữ liệu giả | Kiểm sau hai lần seed trên DB mới |
|---|---|---|
| Nhân sự | owner, manager, cashier, barista tương ứng OWNER, MANAGER, CASHIER, BARISTA | 4 ACTIVE, đúng 2 người có PIN |
| Khu và bàn | Tầng 1 B01–B08, Sân vườn B09–B14, Tầng 2 B15–B20 | 3 khu, 8 + 6 + 6 = 20 bàn trống |
| Thực đơn | Cà phê CF01 cà phê sữa 25.000, Trà TR01 trà đào 30.000, Bánh BN01 bánh ngọt 20.000 | 3 nhóm và 3 món AVAILABLE |
| Tùy chọn | Hai đồ uống có M +0 và L +5.000, bánh không size. Trân châu 5.000 và kem muối 10.000 | 4 size ACTIVE và 2 topping AVAILABLE |

Không mở ca mặc định. Mỗi ca thử tự tạo dữ liệu giao dịch riêng theo [kế hoạch test](KE-HOACH-TEST.md).
