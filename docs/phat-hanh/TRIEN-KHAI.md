# Triển khai, sao lưu và quay lại bản cũ

Task: T-061 | Người làm: Claude | 23/12/2026

AI chưa triển khai gì. Push, merge và deploy phải do Hoàng làm hoặc cho phép. Các bước trên Vercel và Supabase chưa chạy thử vì chưa có tài khoản thử nghiệm. Việc đã thử ghi ở cuối trang.

## Hoàng cần quyết trước

1. **Gói Supabase.** Theo trang của Supabase, gói miễn phí tự tạm dừng khi một tuần ít hoạt động và không cho tải bản sao lưu. Gói Pro từ 25 USD mỗi tháng, tự sao lưu hằng ngày và giữ 7 ngày.
2. **Gói Vercel.** Trang giới hạn sử dụng không nói rõ gói miễn phí có được dùng cho việc kinh doanh hay không. Cần đọc điều khoản trước khi chọn.
3. **Máy nào chạy sao lưu hằng ngày**, và ai giữ bản sao.

## Cấu hình

Điền ở phần Environment Variables của Vercel, không ghi vào mã. Tên biến có sẵn trong `.env.example`.

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Kết nối của ứng dụng. Với Supabase dùng Transaction pooler, cổng 6543 |
| `DIRECT_DATABASE_URL` | Dùng khi cập nhật cấu trúc, sao lưu. Với Supabase dùng Session pooler hoặc kết nối trực tiếp, cổng 5432. Không dùng cổng 6543 |
| `SESSION_SECRET` | Chuỗi ngẫu nhiên từ 32 ký tự. Tạo bằng `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Đổi chuỗi này thì mọi người phải đăng nhập lại |
| `NODE_ENV` | Vercel tự đặt `production`. Nhờ vậy thẻ đăng nhập chỉ đi qua HTTPS |
| `STORE_NAME`, `STORE_ADDRESS` | In trên hóa đơn |
| `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME` | Tài khoản nhận tiền. Thiếu một trong ba thì không hiện mã QR |

Hai đường kết nối phải dùng mã hóa. Xem hướng dẫn SSL trong trang Supabase của dự án.

## Triển khai lần đầu

1. Tạo dự án Supabase mới, trống, vùng Singapore. `vercel.json` cũng đặt máy chủ ở Singapore.
2. Trên máy làm việc, tạo tệp `.env` từ `.env.example`. Tệp này không được đưa lên Git.
3. Kiểm tra mã: `npm install` rồi `npm run check`. Phải đạt hết.
4. Tạo bảng: `npm run db:generate`, rồi `node --env-file=.env node_modules/prisma/build/index.js migrate deploy`.
5. Tạo Chủ quán đầu tiên: điền bốn biến `BOOTSTRAP_OWNER_*`, chạy `node --env-file=.env --import tsx prisma/seed.ts`, sau đó xóa bốn giá trị này khỏi `.env`.
6. Đưa mã lên Vercel, điền biến, triển khai.
7. Mở `/api/v1/health`. Phải thấy `"ok":true`.
8. Đăng nhập, tạo thêm một Chủ quán dự phòng, nhân sự, thực đơn, khu và bàn.
9. Quét thử mã VietQR bằng app ngân hàng với số tiền nhỏ, in thử một hóa đơn 80mm.
10. Sao lưu lần đầu và khôi phục thử, theo mục dưới.

Nên bật giới hạn số lượt gọi theo địa chỉ mạng cho `/api/v1/auth/login` ở tường lửa Vercel, xem BUG-079.

## Cập nhật phiên bản

Làm ngoài giờ bán, khi không còn ca mở.

1. Sao lưu: `npm run db:backup -- D:\sao-luu-cafe`
2. Ghi lại phiên bản đang chạy.
3. Nếu có thay đổi ở `prisma/migrations`, chạy lệnh ở bước 4 phần trên trước.
4. Triển khai mã mới, kiểm `/api/v1/health`, đăng nhập và bán thử một đơn.

## Quay lại bản cũ

- **Chỉ mã bị lỗi:** ở Vercel, vào Deployments, chọn bản chạy tốt gần nhất rồi chọn khôi phục bản đó. Dữ liệu giữ nguyên.
- **Có thay đổi cấu trúc database:** không tự gỡ migration. Nếu mã cũ vẫn chạy với cấu trúc mới thì chỉ quay lại mã. Nếu không, khôi phục bản sao lưu trước cập nhật vào database trống rồi trỏ mã cũ sang đó. Đơn bán sau lúc sao lưu sẽ không có trong bản khôi phục.
- Giữ database cũ, chưa xóa, cho tới khi đối chiếu xong tiền.

## Sao lưu hằng ngày

Lệnh: `npm run db:backup -- D:\sao-luu-cafe`

- Tài khoản database phải đọc được mọi dòng, như tài khoản `postgres` của Supabase. Nếu bị giới hạn, công cụ báo lỗi chứ không tạo bản thiếu.
- Chạy được trong lúc đang bán. Đơn phát sinh sau lúc bắt đầu nằm ở bản kế tiếp. Mỗi lần tạo một tệp mới, không ghi đè.
- Tệp chứa đơn, tiền, nhật ký, nhân sự, và mã băm của mật khẩu, PIN. Ai có tệp là xem được sổ sách, nên phải giữ kín. Không gửi qua chat hay email.
- Không chứa phiên đăng nhập và các lượt khóa tạm.
- Nên giữ 30 bản gần nhất và một bản mỗi tháng, thêm một bản ở nơi khác. Công cụ không tự xóa bản cũ.

Đặt lịch trên Windows: mở Task Scheduler, chọn Create Basic Task, chọn Daily, giờ sau khi đóng cửa, Start a program:

- Program: `cmd.exe`
- Arguments: `/c npm run db:backup -- D:\sao-luu-cafe >> D:\sao-luu-cafe\nhat-ky.txt 2>&1`
- Start in: thư mục dự án có tệp `.env`

Tạo sẵn thư mục `D:\sao-luu-cafe`. Máy phải bật và có mạng lúc đó. Mỗi tuần kiểm hai thứ: dòng cuối của `nhat-ky.txt` ghi "Đã sao lưu" với đúng ngày gần nhất (giờ quốc tế, chậm hơn giờ Việt Nam 7 tiếng), và thư mục có tệp mới của ngày đó. Chỉ nhìn chữ "Đã sao lưu" là chưa đủ, vì lịch không chạy thì dòng cũ vẫn còn.

## Khôi phục

Chỉ khôi phục vào database trống. Công cụ từ chối nếu đích đã có dữ liệu, tệp hỏng hoặc khác phiên bản cấu trúc. Công cụ hỏi thẳng hai database để biết có phải cùng một nơi, kể cả khi địa chỉ hay tài khoản viết khác nhau. Nếu database của quán không kết nối được thì chỉ so được địa chỉ, nên hãy tự xem kỹ. Khi từ chối, đích không có dữ liệu nào, nhưng có thể đã có sẵn các bảng trống.

1. Ngừng bán trên hệ thống cũ. Nếu database cũ còn đọc được, sao lưu thêm một lần để có cả các đơn mới nhất. Rồi tạo một database hoặc dự án Supabase mới, trống.
2. Lấy đúng phiên bản mã lúc sao lưu, chạy `npm install`.
3. Điền `RESTORE_DATABASE_URL` trong `.env`, trỏ tới database mới, dùng cổng 5432. Giữ nguyên `DATABASE_URL` để công cụ nhận ra và từ chối nếu hai nơi trùng nhau. Không tự chạy lệnh tạo bảng, vì lệnh đó đọc `DATABASE_URL` của quán.
4. Chạy lệnh dưới, thay bằng tên tệp thật. Công cụ tự tạo bảng trong database mới rồi khôi phục. Phải thấy "Đã khôi phục và đối chiếu khớp".

   ```
   npm run db:restore -- "D:\sao-luu-cafe\cafe-2026-12-23T15-00-00-000Z-1a2b3c4d.ndjson.gz"
   ```

5. Đổi `DATABASE_URL` và `DIRECT_DATABASE_URL` của ứng dụng sang database mới, triển khai lại, mọi người đăng nhập lại. Đổi cả `.env` ở máy chạy sao lưu, rồi xóa giá trị `RESTORE_DATABASE_URL`.
6. So doanh thu ngày gần nhất với sổ của quán. Đơn bán sau lúc sao lưu không có trong bản khôi phục, phải nhập lại từ hóa đơn giấy hoặc sổ rồi mới bán tiếp.

Mỗi tháng nên khôi phục thử một lần. Bản sao lưu chưa từng khôi phục thử thì chưa chắc dùng được.

## Dọn dữ liệu kỹ thuật

`npm run db:cleanup`, mỗi tuần một lần. Chỉ xóa phiên hết hạn quá 7 ngày, lượt khóa đăng nhập đã hết hạn quá 1 ngày, và số lần nhập sai quá 30 ngày của tên không tồn tại. Không đụng đơn, tiền, ca, nhật ký. Cũng không xóa khóa chống gửi trùng, vì xóa thì một yêu cầu cũ gửi lại có thể ghi thu tiền hai lần.

## Khi có sự cố

| Dấu hiệu | Việc làm |
|---|---|
| Không vào được trang | Mở `/api/v1/health`. Báo `DB_UNAVAILABLE` là database ngừng, xem trang Supabase. Không mở được là Vercel hoặc mạng quán |
| Chỉ một máy bị | Kiểm tra mạng máy đó, tải lại trang |
| Báo quá nhiều lượt đăng nhập | Chờ vài giây. Nếu kéo dài, bật chặn theo địa chỉ mạng. Người đang bán không cần đăng xuất |
| Lỗi sau khi cập nhật | Quay lại bản cũ như trên |

Trong lúc chờ, ghi đơn ra giấy rồi nhập lại sau.

## Lưu ý kỹ thuật

- Thông báo tức thời giữa các máy chỉ đi trong cùng một tiến trình máy chủ. Nếu Vercel chạy nhiều tiến trình, các màn hình vẫn tự tải lại sau 1,5 đến 5 giây, và bộ tải này luôn chạy.
- Mỗi tiến trình mở tối đa 15 kết nối database, nên cần dùng pooler.
- Vercel giới hạn thời gian mỗi kết nối dài, gói miễn phí tối đa 300 giây. Màn hình tự nối lại.
- Trình duyệt giới hạn số kết nối tới một địa chỉ khi dùng HTTP/1.1. Nếu tự đặt máy chủ thì nên bật HTTP/2, vì mỗi màn hình mở giữ một kết nối.
- Dồn 300 lượt thu tiền cùng lúc từng gây lỗi hệ thống ở một trong hai lần đo. Gửi lại không thu trùng.
- Cảnh báo `client.query() when the client is already executing` phát ra từ bên trong Prisma, không phải mã của dự án. Chưa nâng `pg` lên bản 9 cho tới khi Prisma hỗ trợ.

## Đã thử

- Test tự động `tests/integration/backup.test.ts`: khôi phục vào database trống, so từng bảng, tiền theo ca, khóa bảo vệ, ràng buộc và cờ bảo mật theo dòng. Từ chối đích có dữ liệu, năm kiểu tệp hỏng, tài khoản không đọc được hết dữ liệu, và đích trùng database của quán.
- Một năm dữ liệu giả, 109.500 đơn, trên máy: sao lưu 5 đến 9 giây, tệp 8 MB, tạo bảng, khôi phục và đối chiếu 20 đến 25 giây.
- Bản build chạy trên máy với database mới, ngày 23/12/2026: tạo bảng, tạo Chủ quán, đăng nhập, tạo món, mở ca, bán mang đi và thu 25.000 đ, mở năm màn hình chính đều đạt. Chưa đăng nhập thì bị từ chối.

## Chưa thử

Vercel, Supabase, lịch Task Scheduler, quay lại bản cũ trên máy chủ thật, tường lửa.

## Nguồn

- [Tạm dừng dự án miễn phí của Supabase](https://supabase.com/kb/faqs/platform/free-project-pausing), [giá Supabase](https://supabase.com/pricing), [danh sách kiểm trước khi chạy thật](https://supabase.com/docs/guides/deployment/going-into-prod)
- [Supabase với Prisma](https://supabase.com/docs/guides/database/prisma)
- [Thời gian chạy tối đa của Vercel](https://vercel.com/docs/functions/configuring-functions/duration), [giới hạn sử dụng của Vercel](https://vercel.com/docs/limits/fair-use-guidelines)

## Ảnh thực đơn T-073, T-074

1. Sao lưu trước khi nâng cấp. Áp dụng migration 20261223000000_product_images trước khi đưa code mới lên web. Migration chỉ bổ sung cột tùy chọn và chỉ mục. Bản cũ có thể chạy khi cột này đã tồn tại.
2. Tạo bucket công khai **menu-images** trong Supabase Storage, chỉ cho lưu image/webp. Không cho khách ghi, sửa hoặc xóa. Chỉ tải ảnh muốn công khai. Người có đường dẫn có thể xem ảnh và bản đã lưu trong bộ nhớ đệm kể cả sau khi bỏ ảnh.
3. Trên máy chủ cấu hình SUPABASE_URL dạng https://<project-ref>.supabase.co và SUPABASE_SECRET_KEY bằng secret key của đúng dự án. Không dùng publishable/anon key, không đặt tiền tố NEXT_PUBLIC_, không ghi giá trị vào Git hay chat. Tạo bản triển khai mới sau khi cấu hình. Thiếu cấu hình thì các món vẫn hiển thị hình mặc định, lệnh sửa ảnh trả 503.
4. Mở một món đã lưu bằng tài khoản chủ quán hoặc quản lý. Thử tải, thay, gỡ ảnh trên bản thử và đối chiếu trang khách cùng POS. Không dùng dữ liệu quán thật để thử. Tệp cũ có thể còn trong bộ nhớ đệm. Nếu lỗi dọn tệp hoặc mất kết nối đúng lúc lưu, kiểm tra lại ảnh đang dùng trước khi dọn tệp dư.
5. Bản sao lưu PostgreSQL chỉ có tên tệp. Sao lưu riêng bucket và phục hồi cùng dữ liệu món. Đối chiếu image_key với tệp trong bucket. Bản sao lưu cũ cần khôi phục với đúng phiên bản migration tương ứng trước khi nâng cấp.

Tham khảo [khóa máy chủ Supabase](https://supabase.com/docs/guides/api/api-keys) và [phục vụ ảnh công khai](https://supabase.com/docs/guides/storage/serving/downloads).
