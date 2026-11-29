# Bảng nghiệm thu theo AC ID

Nguồn chuẩn nội dung: bốn phiếu giao việc. [Ma trận tổng hợp](requirement-traceability.md) liên kết đến từng task và nhóm AC theo mã yêu cầu. Bảng này không thay thế contract hoặc phiếu giao việc.

## Quy tắc sử dụng

- ID dạng `W2-N3-AC01`, cấp lần đầu theo thứ tự hiện tại. Giữ nguyên ID khi sửa câu hoặc đổi vị trí; AC mới dùng số chưa từng cấp. Không tái sử dụng mã đã bỏ; giữ dòng Retired và mã thay thế nếu có, duy trì anchor cũ nếu di chuyển.
- Mỗi AC là một hành vi hoặc đầu ra nghiệm thu riêng; bước thực hiện và hậu điều kiện của cùng ca test giữ chung. Các mã yêu cầu liên quan là liên kết truy vết, không có nghĩa một AC chứng minh toàn bộ yêu cầu.
- Trước PR: owner copy dòng AC thuộc phạm vi PR, ghi mã yêu cầu, tên/lệnh test, link CI artifact hoặc tài liệu/screenshot/assertion DB, SHA, PR và kết quả thực tế. T1 dùng evidence contract/mock; T2 đúng fixture/gateway mock; T3–4 bằng chứng thực thi theo phiếu. Không tick từ kết quả mock thay API thật.
- Kết quả: Chưa xác minh / Pass / Fail / Blocked / Retired. Fail/Blocked ghi issue và owner. Reviewer xác nhận từng AC; task/yêu cầu Done theo gate của ma trận. Một test có thể chứng minh nhiều AC nhưng phải ghi kết quả từng AC. Ô — là chưa điền, không phải minh chứng đã có.

### Mẫu bảng trong PR

| AC ID | Mã yêu cầu | Test/minh chứng (lệnh + link, SHA) | Kết quả thực tế |
|---|---|---|---|
| Link tới AC trong phiếu | Mã TECH/DB/API/SEC/QA/REP/FR | Tên test, kết quả, CI/evidence | Pass / Fail / Blocked |

## Theo từng task

<a name="w1-n1-evidence"></a>

### W1-N1 — 19 AC

[W1-N1](task-briefs/tuan-1.md#w1-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N1-AC01](task-briefs/tuan-1.md#w1-n1-ac01) | README và bàn giao | REP-07 | — | — | Chưa xác minh |
| [W1-N1-AC02](task-briefs/tuan-1.md#w1-n1-ac02) | README và bàn giao | REP-07 | — | — | Chưa xác minh |
| [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03) | Tạo và kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04) | Tạo và kích hoạt nhân viên | DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05) | Tạo và kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06) | Ma trận quyền và lỗi | REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC07](task-briefs/tuan-1.md#w1-n1-ac07) | Ma trận quyền và lỗi | SEC-03 | — | — | Chưa xác minh |
| [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08) | Phiên đăng nhập | SEC-02, SEC-01, SEC-05 | — | — | Chưa xác minh |
| [W1-N1-AC09](task-briefs/tuan-1.md#w1-n1-ac09) | Phiên đăng nhập | SEC-02 | — | — | Chưa xác minh |
| [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10) | Smoke mock Auth | API-10 | — | — | Chưa xác minh |
| [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11) | Smoke mock Auth | API-10, API-11 | — | — | Chưa xác minh |
| [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12) | Smoke mock Auth | API-10, API-11 | — | — | Chưa xác minh |
| [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13) | Phân quyền và use case | SEC-03, REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14) | Phân quyền và use case | SEC-03, REP-01, API-07 | — | — | Chưa xác minh |
| [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15) | Phân quyền và use case | SEC-03, REP-01, API-07 | — | — | Chưa xác minh |
| [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16) | Phân quyền và use case | REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17) | Chính sách mật khẩu và token | API-10, SEC-02 | — | — | Chưa xác minh |
| [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18) | Chính sách mật khẩu và token | API-10, DB-09, API-11 | — | — | Chưa xác minh |
| [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19) | Chính sách mật khẩu và token | API-10, DB-09, API-11 | — | — | Chưa xác minh |

<a name="w1-n2-evidence"></a>

### W1-N2 — 14 AC

[W1-N2](task-briefs/tuan-1.md#w1-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01) | Kế hoạch đo hiệu năng | QA-06, DB-07 | — | — | Chưa xác minh |
| [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02) | Database và DTO báo cáo | DB-04, DB-08 | — | — | Chưa xác minh |
| [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03) | Database và DTO báo cáo | DB-04, DB-08, API-09 | — | — | Chưa xác minh |
| [W1-N2-AC04](task-briefs/tuan-1.md#w1-n2-ac04) | Database và DTO báo cáo | API-09 | — | — | Chưa xác minh |
| [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05) | Fixture và bàn giao dữ liệu | DB-01, API-01 | — | — | Chưa xác minh |
| [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06) | Fixture và bàn giao dữ liệu | API-01, DB-01 | — | — | Chưa xác minh |
| [W1-N2-AC07](task-briefs/tuan-1.md#w1-n2-ac07) | Trailer | API-01 | — | — | Chưa xác minh |
| [W1-N2-AC08](task-briefs/tuan-1.md#w1-n2-ac08) | Trailer | API-01 | — | — | Chưa xác minh |
| [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09) | README và response mẫu | REP-07, API-01, API-08 | — | — | Chưa xác minh |
| [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10) | README và response mẫu | API-08 | — | — | Chưa xác minh |
| [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11) | ERD và lịch chiếu | DB-04, DB-08, API-08, REP-03 | — | — | Chưa xác minh |
| [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12) | Báo cáo và bàn giao FE | API-09 | — | — | Chưa xác minh |
| [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13) | Báo cáo và bàn giao FE | API-09, API-01, TECH-04 | — | — | Chưa xác minh |
| [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14) | Báo cáo và bàn giao FE | API-01, API-09, TECH-04 | — | — | Chưa xác minh |

<a name="w1-n3-evidence"></a>

### W1-N3 — 33 AC

[W1-N3](task-briefs/tuan-1.md#w1-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01) | Fixture ghế và README | QA-06, DB-07 | — | — | Chưa xác minh |
| [W1-N3-AC02](task-briefs/tuan-1.md#w1-n3-ac02) | Fixture ghế và README | REP-07 | — | — | Chưa xác minh |
| [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03) | Contract và credential | DB-02, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04) | Contract và credential | SEC-09, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05) | Chuỗi ví dụ nghiệp vụ | API-02, API-03 | — | — | Chưa xác minh |
| [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06) | Chuỗi ví dụ nghiệp vụ | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07) | Chuỗi ví dụ nghiệp vụ | API-02, API-03 | — | — | Chưa xác minh |
| [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08) | Tình huống bắt buộc | DB-05, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09) | Tình huống bắt buộc | API-02 | — | — | Chưa xác minh |
| [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10) | Tình huống bắt buộc | DB-05, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC11](task-briefs/tuan-1.md#w1-n3-ac11) | Tình huống bắt buộc | API-06 | — | — | Chưa xác minh |
| [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12) | Smoke mock | API-02 | — | — | Chưa xác minh |
| [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13) | Smoke mock | API-05, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14) | Smoke mock | API-02, API-05, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15) | Giữ và đổi ghế | DB-02 | — | — | Chưa xác minh |
| [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16) | Giữ và đổi ghế | DB-02, DB-05, API-02 | — | — | Chưa xác minh |
| [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17) | Giữ và đổi ghế | API-02 | — | — | Chưa xác minh |
| [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18) | Giữ và đổi ghế | API-02 | — | — | Chưa xác minh |
| [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19) | Giữ và đổi ghế | DB-05, API-02 | — | — | Chưa xác minh |
| [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20) | Giữ và đổi ghế | DB-02, DB-05, API-02 | — | — | Chưa xác minh |
| [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21) | Giữ và đổi ghế | DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23) | Giá, thanh toán, hủy và soát vé | API-03, API-06 | — | — | Chưa xác minh |
| [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24) | Giá, thanh toán, hủy và soát vé | API-03, API-06, API-07, REP-01 | — | — | Chưa xác minh |
| [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC28](task-briefs/tuan-1.md#w1-n3-ac28) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC30](task-briefs/tuan-1.md#w1-n3-ac30) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC31](task-briefs/tuan-1.md#w1-n3-ac31) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC32](task-briefs/tuan-1.md#w1-n3-ac32) | Giá, thanh toán, hủy và soát vé | API-06 | — | — | Chưa xác minh |
| [W1-N3-AC33](task-briefs/tuan-1.md#w1-n3-ac33) | Giá, thanh toán, hủy và soát vé | REP-01 | — | — | Chưa xác minh |

<a name="w1-n4-evidence"></a>

### W1-N4 — 19 AC

[W1-N4](task-briefs/tuan-1.md#w1-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N4-AC01](task-briefs/tuan-1.md#w1-n4-ac01) | README dịch vụ | REP-07 | — | — | Chưa xác minh |
| [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02) | README dịch vụ | REP-02 | — | — | Chưa xác minh |
| [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03) | Schema event và template | API-11 | — | — | Chưa xác minh |
| [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04) | Schema event và template | DB-06, API-04 | — | — | Chưa xác minh |
| [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05) | Ví dụ liên dịch vụ | API-04, DB-03 | — | — | Chưa xác minh |
| [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06) | Ví dụ liên dịch vụ | API-04 | — | — | Chưa xác minh |
| [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07) | Idempotency và xác thực | DB-02, API-04 | — | — | Chưa xác minh |
| [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08) | Idempotency và xác thực | DB-02, API-04, SEC-07 | — | — | Chưa xác minh |
| [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09) | Idempotency và xác thực | API-04 | — | — | Chưa xác minh |
| [W1-N4-AC10](task-briefs/tuan-1.md#w1-n4-ac10) | Idempotency và xác thực | SEC-07 | — | — | Chưa xác minh |
| [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11) | Smoke ba mock | API-04, API-11, API-12 | — | — | Chưa xác minh |
| [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12) | Smoke ba mock | API-04, API-11, API-12 | — | — | Chưa xác minh |
| [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13) | Smoke ba mock | API-11 | — | — | Chưa xác minh |
| [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14) | Smoke ba mock | API-04, API-11, API-12 | — | — | Chưa xác minh |
| [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15) | Projection và retry | API-04 | — | — | Chưa xác minh |
| [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16) | Projection và retry | DB-03, DB-06, API-04 | — | — | Chưa xác minh |
| [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17) | Projection và retry | DB-03, DB-06 | — | — | Chưa xác minh |
| [W1-N4-AC18](task-briefs/tuan-1.md#w1-n4-ac18) | Contract Notification | API-11 | — | — | Chưa xác minh |
| [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19) | Contract Notification | API-11 | — | — | Chưa xác minh |

<a name="w1-n5-evidence"></a>

### W1-N5 — 22 AC

[W1-N5](task-briefs/tuan-1.md#w1-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01) | Kế hoạch đo và truy vết | REP-02, REP-01 | — | — | Chưa xác minh |
| [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02) | Kế hoạch đo và truy vết | QA-06, REP-02, REP-01 | — | — | Chưa xác minh |
| [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03) | Mock và thiết kế nền tảng | API-12, TECH-09 | — | — | Chưa xác minh |
| [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04) | Mock và thiết kế nền tảng | API-12, TECH-09, SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05) | Mock và thiết kế nền tảng | API-12, TECH-09, SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06) | Mock và thiết kế nền tảng | SEC-09, API-12, TECH-09 | — | — | Chưa xác minh |
| [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07) | Mock và thiết kế nền tảng | API-12, TECH-09, SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08) | Clone sạch và health | TECH-11 | — | — | Chưa xác minh |
| [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09) | Clone sạch và health | DB-01, TECH-11 | — | — | Chưa xác minh |
| [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10) | Clone sạch và health | TECH-11 | — | — | Chưa xác minh |
| [W1-N5-AC11](task-briefs/tuan-1.md#w1-n5-ac11) | CI smoke | TECH-11 | — | — | Chưa xác minh |
| [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12) | CI smoke | TECH-11, QA-04, API-12 | — | — | Chưa xác minh |
| [W1-N5-AC13](task-briefs/tuan-1.md#w1-n5-ac13) | CI smoke | QA-04 | — | — | Chưa xác minh |
| [W1-N5-AC14](task-briefs/tuan-1.md#w1-n5-ac14) | CI smoke | API-12 | — | — | Chưa xác minh |
| [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15) | Màn hình mẫu | REP-05 | — | — | Chưa xác minh |
| [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16) | Màn hình mẫu | QA-07, REP-05, SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17) | Màn hình mẫu | QA-07, REP-05, SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18) | Stack và kiến trúc FE | TECH-01, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, TECH-07, TECH-08, TECH-09, TECH-10, TECH-11, REP-04 | — | — | Chưa xác minh |
| [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19) | Stack và kiến trúc FE | TECH-09, TECH-11, TECH-02, TECH-08 | — | — | Chưa xác minh |
| [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20) | Bàn giao thiết kế | REP-01, REP-04, REP-07 | — | — | Chưa xác minh |
| [W1-N5-AC21](task-briefs/tuan-1.md#w1-n5-ac21) | Bàn giao thiết kế | REP-07 | — | — | Chưa xác minh |
| [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22) | Bàn giao thiết kế | REP-01, REP-04 | — | — | Chưa xác minh |

<a name="w2-n1-evidence"></a>

### W2-N1 — 25 AC

[W2-N1](task-briefs/tuan-2.md#w2-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N1-AC01](task-briefs/tuan-2.md#w2-n1-ac01) | README | REP-07 | — | — | Chưa xác minh |
| [W2-N1-AC02](task-briefs/tuan-2.md#w2-n1-ac02) | README | REP-07 | — | — | Chưa xác minh |
| [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC05](task-briefs/tuan-2.md#w2-n1-ac05) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07) | Test Auth và phân quyền | API-10 | — | — | Chưa xác minh |
| [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08) | Test Auth và phân quyền | API-10, QA-02 | — | — | Chưa xác minh |
| [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09) | Test Auth và phân quyền | API-10, SEC-02 | — | — | Chưa xác minh |
| [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10) | Test Auth và phân quyền | API-10, SEC-02 | — | — | Chưa xác minh |
| [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11) | Test Auth và phân quyền | SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12) | Test Auth và phân quyền | API-10, SEC-02, SEC-03, SEC-08, QA-02 | — | — | Chưa xác minh |
| [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13) | Test Auth và phân quyền | API-10, SEC-02, SEC-08 | — | — | Chưa xác minh |
| [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14) | Stack bảo mật | SEC-05, TECH-10 | — | — | Chưa xác minh |
| [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15) | Stack bảo mật | SEC-02, SEC-01, SEC-05, SEC-03, SEC-06 | — | — | Chưa xác minh |
| [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16) | Stack bảo mật | TECH-09 | — | — | Chưa xác minh |
| [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17) | Ca kích hoạt và chính sách token | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18) | Ca kích hoạt và chính sách token | API-10, DB-09, SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19) | Ca kích hoạt và chính sách token | SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20) | Ca kích hoạt và chính sách token | SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21) | Ca kích hoạt và chính sách token | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC22](task-briefs/tuan-2.md#w2-n1-ac22) | Ca kích hoạt và chính sách token | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC23](task-briefs/tuan-2.md#w2-n1-ac23) | Ca kích hoạt và chính sách token | API-10 | — | — | Chưa xác minh |
| [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24) | Ca kích hoạt và chính sách token | API-10, DB-09, SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25) | Ca kích hoạt và chính sách token | API-10, DB-09, SEC-03 | — | — | Chưa xác minh |

<a name="w2-n2-evidence"></a>

### W2-N2 — 22 AC

[W2-N2](task-briefs/tuan-2.md#w2-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01) | Fixture hiệu năng | QA-06, DB-07 | — | — | Chưa xác minh |
| [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02) | Fixture hiệu năng | DB-07, QA-06 | — | — | Chưa xác minh |
| [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03) | Database và báo cáo | DB-04, DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04) | Database và báo cáo | DB-04, DB-08, API-09 | — | — | Chưa xác minh |
| [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05) | Database và báo cáo | API-09 | — | — | Chưa xác minh |
| [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06) | Test CRUD và lịch chiếu | API-08, SEC-03, DB-08, DB-04, API-01, DB-01, QA-02 | — | — | Chưa xác minh |
| [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07) | Test CRUD và lịch chiếu | API-08, SEC-03, DB-08, DB-04, API-01, DB-01, QA-02 | — | — | Chưa xác minh |
| [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08) | Test CRUD và lịch chiếu | DB-08, API-08, QA-02 | — | — | Chưa xác minh |
| [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09) | Test CRUD và lịch chiếu | DB-04, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10) | Test CRUD và lịch chiếu | API-01 | — | — | Chưa xác minh |
| [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11) | Test CRUD và lịch chiếu | API-01 | — | — | Chưa xác minh |
| [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12) | Test CRUD và lịch chiếu | DB-01, QA-02 | — | — | Chưa xác minh |
| [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13) | Migration và truy vấn | DB-01 | — | — | Chưa xác minh |
| [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14) | Migration và truy vấn | DB-07, DB-04 | — | — | Chưa xác minh |
| [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15) | Migration và truy vấn | SEC-03, TECH-09 | — | — | Chưa xác minh |
| [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16) | Ràng buộc lịch phòng | DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17) | Ràng buộc lịch phòng | DB-08, API-08, DB-04 | — | — | Chưa xác minh |
| [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18) | Ràng buộc lịch phòng | API-08 | — | — | Chưa xác minh |
| [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19) | Ràng buộc lịch phòng | DB-08, API-08, DB-04 | — | — | Chưa xác minh |
| [W2-N2-AC20](task-briefs/tuan-2.md#w2-n2-ac20) | Ràng buộc lịch phòng | API-08 | — | — | Chưa xác minh |
| [W2-N2-AC21](task-briefs/tuan-2.md#w2-n2-ac21) | Ràng buộc lịch phòng | DB-08, API-08, DB-04 | — | — | Chưa xác minh |
| [W2-N2-AC22](task-briefs/tuan-2.md#w2-n2-ac22) | Ràng buộc lịch phòng | DB-04, API-08 | — | — | Chưa xác minh |

<a name="w2-n3-evidence"></a>

### W2-N3 — 51 AC

[W2-N3](task-briefs/tuan-2.md#w2-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01) | Credential và README | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02) | Credential và README | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03) | Credential và README | REP-07 | — | — | Chưa xác minh |
| [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04) | Credential và README | DB-07, QA-06 | — | — | Chưa xác minh |
| [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05) | Schema và test credential | API-02, TECH-09 | — | — | Chưa xác minh |
| [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06) | Schema và test credential | API-03, TECH-09 | — | — | Chưa xác minh |
| [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07) | Schema và test credential | API-06, TECH-09 | — | — | Chưa xác minh |
| [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08) | Schema và test credential | DB-02, SEC-09, API-06 | — | — | Chưa xác minh |
| [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09) | Schema và test credential | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10) | Schema và test credential | API-03 | — | — | Chưa xác minh |
| [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11) | Schema và test credential | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12) | Schema và test credential | API-05, API-06 | — | — | Chưa xác minh |
| [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13) | Test giữ ghế và booking | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14) | Test giữ ghế và booking | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15) | Test giữ ghế và booking | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16) | Test giữ ghế và booking | API-05, SEC-03 | — | — | Chưa xác minh |
| [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17) | Test giữ ghế và booking | API-03 | — | — | Chưa xác minh |
| [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18) | Test giữ ghế và booking | API-02, DB-02 | — | — | Chưa xác minh |
| [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19) | Test giữ ghế và booking | API-03 | — | — | Chưa xác minh |
| [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20) | Test giữ ghế và booking | API-06 | — | — | Chưa xác minh |
| [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21) | Test giữ ghế và booking | DB-01, DB-02 | — | — | Chưa xác minh |
| [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22) | Migration, idempotency và unit test | DB-01, DB-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC23](task-briefs/tuan-2.md#w2-n3-ac23) | Migration, idempotency và unit test | DB-02 | — | — | Chưa xác minh |
| [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24) | Migration, idempotency và unit test | QA-01, API-03 | — | — | Chưa xác minh |
| [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25) | Migration, idempotency và unit test | QA-01, API-02 | — | — | Chưa xác minh |
| [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26) | Migration, idempotency và unit test | QA-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27) | Migration, idempotency và unit test | QA-02, API-02 | — | — | Chưa xác minh |
| [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28) | Migration, idempotency và unit test | QA-02, SEC-03 | — | — | Chưa xác minh |
| [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29) | Migration, idempotency và unit test | QA-02, API-03 | — | — | Chưa xác minh |
| [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30) | Migration, idempotency và unit test | QA-02, API-06 | — | — | Chưa xác minh |
| [W2-N3-AC31](task-briefs/tuan-2.md#w2-n3-ac31) | Migration, idempotency và unit test | QA-02, DB-02 | — | — | Chưa xác minh |
| [W2-N3-AC32](task-briefs/tuan-2.md#w2-n3-ac32) | Migration, idempotency và unit test | SEC-06 | — | — | Chưa xác minh |
| [W2-N3-AC33](task-briefs/tuan-2.md#w2-n3-ac33) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC34](task-briefs/tuan-2.md#w2-n3-ac34) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC35](task-briefs/tuan-2.md#w2-n3-ac35) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC36](task-briefs/tuan-2.md#w2-n3-ac36) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC37](task-briefs/tuan-2.md#w2-n3-ac37) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC38](task-briefs/tuan-2.md#w2-n3-ac38) | Đổi ghế, giá và checkout | API-02, SEC-03 | — | — | Chưa xác minh |
| [W2-N3-AC39](task-briefs/tuan-2.md#w2-n3-ac39) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC40](task-briefs/tuan-2.md#w2-n3-ac40) | Đổi ghế, giá và checkout | API-02, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC41](task-briefs/tuan-2.md#w2-n3-ac41) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42) | Đổi ghế, giá và checkout | API-02, API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC43](task-briefs/tuan-2.md#w2-n3-ac43) | Đổi ghế, giá và checkout | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC44](task-briefs/tuan-2.md#w2-n3-ac44) | Đổi ghế, giá và checkout | API-02 | — | — | Chưa xác minh |
| [W2-N3-AC45](task-briefs/tuan-2.md#w2-n3-ac45) | Đổi ghế, giá và checkout | API-02 | — | — | Chưa xác minh |
| [W2-N3-AC46](task-briefs/tuan-2.md#w2-n3-ac46) | Đổi ghế, giá và checkout | API-02, SEC-06 | — | — | Chưa xác minh |
| [W2-N3-AC47](task-briefs/tuan-2.md#w2-n3-ac47) | Đổi ghế, giá và checkout | DB-02, API-02 | — | — | Chưa xác minh |
| [W2-N3-AC48](task-briefs/tuan-2.md#w2-n3-ac48) | Đổi ghế, giá và checkout | API-03 | — | — | Chưa xác minh |
| [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49) | Đổi ghế, giá và checkout | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC50](task-briefs/tuan-2.md#w2-n3-ac50) | Đổi ghế, giá và checkout | API-03 | — | — | Chưa xác minh |
| [W2-N3-AC51](task-briefs/tuan-2.md#w2-n3-ac51) | Đổi ghế, giá và checkout | API-03, API-05 | — | — | Chưa xác minh |

<a name="w2-n4-evidence"></a>

### W2-N4 — 28 AC

[W2-N4](task-briefs/tuan-2.md#w2-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N4-AC01](task-briefs/tuan-2.md#w2-n4-ac01) | README và retry | REP-07 | — | — | Chưa xác minh |
| [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02) | README và retry | DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03) | README và retry | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04) | Bằng chứng phía gửi (N4, Core mock) | API-04 | — | — | Chưa xác minh |
| [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05) | Bằng chứng phía gửi (N4, Core mock) | SEC-07 | — | — | Chưa xác minh |
| [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10) | Bằng chứng phía gửi (N4, Core mock) | API-03, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12) | Bằng chứng phía gửi (N4, Core mock) | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13) | Giới hạn bằng chứng mock | API-04, DB-03 | — | — | Chưa xác minh |
| [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14) | Giới hạn bằng chứng mock | DB-03 | — | — | Chưa xác minh |
| [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15) | Giới hạn bằng chứng mock | API-04, DB-03 | — | — | Chưa xác minh |
| [W2-N4-AC16](task-briefs/tuan-2.md#w2-n4-ac16) | Giới hạn bằng chứng mock | API-04, DB-03 | — | — | Chưa xác minh |
| [W2-N4-AC17](task-briefs/tuan-2.md#w2-n4-ac17) | Payment và Notification | API-04 | — | — | Chưa xác minh |
| [W2-N4-AC18](task-briefs/tuan-2.md#w2-n4-ac18) | Payment và Notification | SEC-07 | — | — | Chưa xác minh |
| [W2-N4-AC19](task-briefs/tuan-2.md#w2-n4-ac19) | Payment và Notification | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC20](task-briefs/tuan-2.md#w2-n4-ac20) | Payment và Notification | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21) | Payment và Notification | DB-02, API-04, API-11, SEC-07 | — | — | Chưa xác minh |
| [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22) | Xác thực và test | SEC-07, SEC-06, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23) | Xác thực và test | SEC-07, QA-01 | — | — | Chưa xác minh |
| [W2-N4-AC24](task-briefs/tuan-2.md#w2-n4-ac24) | Retry và event | DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC25](task-briefs/tuan-2.md#w2-n4-ac25) | Retry và event | DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC26](task-briefs/tuan-2.md#w2-n4-ac26) | Retry và event | DB-06, API-04 | — | — | Chưa xác minh |
| [W2-N4-AC27](task-briefs/tuan-2.md#w2-n4-ac27) | Retry và event | API-04 | — | — | Chưa xác minh |
| [W2-N4-AC28](task-briefs/tuan-2.md#w2-n4-ac28) | Retry và event | DB-09 | — | — | Chưa xác minh |

<a name="w2-n5-evidence"></a>

### W2-N5 — 35 AC

[W2-N5](task-briefs/tuan-2.md#w2-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01) | Generator và công cụ đo | SEC-09, DB-01, TECH-09 | — | — | Chưa xác minh |
| [W2-N5-AC02](task-briefs/tuan-2.md#w2-n5-ac02) | Generator và công cụ đo | QA-06 | — | — | Chưa xác minh |
| [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03) | Generator và công cụ đo | TECH-09, SEC-09, DB-01, QA-06 | — | — | Chưa xác minh |
| [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04) | Schema, mock và keyring | API-12 | — | — | Chưa xác minh |
| [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05) | Schema, mock và keyring | API-12, TECH-09, SEC-09, DB-01 | — | — | Chưa xác minh |
| [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06) | Schema, mock và keyring | DB-01, API-12, TECH-09 | — | — | Chưa xác minh |
| [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07) | Schema, mock và keyring | API-12, TECH-09 | — | — | Chưa xác minh |
| [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08) | Schema, mock và keyring | SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09) | Schema, mock và keyring | DB-01 | — | — | Chưa xác minh |
| [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10) | Schema, mock và keyring | SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11) | Schema, mock và keyring | API-12, TECH-09, SEC-09, DB-01 | — | — | Chưa xác minh |
| [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12) | Clone sạch và CI | TECH-11, QA-02 | — | — | Chưa xác minh |
| [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13) | Clone sạch và CI | QA-02 | — | — | Chưa xác minh |
| [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14) | Clone sạch và CI | TECH-11 | — | — | Chưa xác minh |
| [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15) | Clone sạch và CI | TECH-01, TECH-11, QA-02, SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16) | Clone sạch và CI | TECH-01, TECH-11, QA-02, SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17) | Stack FE và test framework | TECH-09, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, QA-01, QA-04 | — | — | Chưa xác minh |
| [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18) | Stack FE và test framework | TECH-03, TECH-05, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC19](task-briefs/tuan-2.md#w2-n5-ac19) | Stack FE và test framework | TECH-09 | — | — | Chưa xác minh |
| [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20) | Stack FE và test framework | QA-02, QA-03, QA-04 | — | — | Chưa xác minh |
| [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21) | Compose và vận hành | SEC-09, SEC-06, DB-01, TECH-11 | — | — | Chưa xác minh |
| [W2-N5-AC22](task-briefs/tuan-2.md#w2-n5-ac22) | Mốc UI T2 (mock/fixture) | QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23) | Mốc UI T2 (mock/fixture) | API-10, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC25](task-briefs/tuan-2.md#w2-n5-ac25) | Mốc UI T2 (mock/fixture) | QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC26](task-briefs/tuan-2.md#w2-n5-ac26) | Mốc UI T2 (mock/fixture) | API-06 | — | — | Chưa xác minh |
| [W2-N5-AC27](task-briefs/tuan-2.md#w2-n5-ac27) | Mốc UI T2 (mock/fixture) | API-02 | — | — | Chưa xác minh |
| [W2-N5-AC28](task-briefs/tuan-2.md#w2-n5-ac28) | Mốc UI T2 (mock/fixture) | API-06 | — | — | Chưa xác minh |
| [W2-N5-AC29](task-briefs/tuan-2.md#w2-n5-ac29) | Mốc UI T2 (mock/fixture) | API-06 | — | — | Chưa xác minh |
| [W2-N5-AC30](task-briefs/tuan-2.md#w2-n5-ac30) | Mốc UI T2 (mock/fixture) | API-06 | — | — | Chưa xác minh |
| [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31) | Mốc UI T2 (mock/fixture) | API-10, API-06, API-02, QA-03, QA-04 | — | — | Chưa xác minh |
| [W2-N5-AC32](task-briefs/tuan-2.md#w2-n5-ac32) | Mốc UI T2 (mock/fixture) | API-06 | — | — | Chưa xác minh |
| [W2-N5-AC33](task-briefs/tuan-2.md#w2-n5-ac33) | Mốc UI T2 (mock/fixture) | API-06 | — | — | Chưa xác minh |
| [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34) | Mốc UI T2 (mock/fixture) | API-10, API-06, API-02, QA-03, QA-04 | — | — | Chưa xác minh |
| [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35) | Mốc UI T2 (mock/fixture) | API-10, API-06, API-02, QA-03, QA-04 | — | — | Chưa xác minh |

<a name="w3-n1-evidence"></a>

### W3-N1 — 18 AC

[W3-N1](task-briefs/tuan-3.md#w3-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05) | Email, refresh và logout | API-10, SEC-02, SEC-05, SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06) | Email, refresh và logout | API-10, SEC-02, SEC-05 | — | — | Chưa xác minh |
| [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07) | Email, refresh và logout | API-10, SEC-02, SEC-05 | — | — | Chưa xác minh |
| [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08) | Email, refresh và logout | API-10, SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09) | Email, refresh và logout | API-10, SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10) | Email, refresh và logout | API-10, SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11) | Email, refresh và logout | API-10, SEC-02, SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC12](task-briefs/tuan-3.md#w3-n1-ac12) | Email, refresh và logout | SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13) | Email, refresh và logout | API-10, SEC-02, SEC-05, SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14) | Luồng tài khoản và quyền | API-10, FR-ADMIN | — | — | Chưa xác minh |
| [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15) | Luồng tài khoản và quyền | SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16) | Luồng tài khoản và quyền | API-05, API-10, SEC-02, SEC-03, SEC-05, FR-CUSTOMER, FR-ADMIN | — | — | Chưa xác minh |
| [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17) | Luồng tài khoản và quyền | API-10, SEC-02, SEC-03, API-05, FR-CUSTOMER | — | — | Chưa xác minh |
| [W3-N1-AC18](task-briefs/tuan-3.md#w3-n1-ac18) | Luồng tài khoản và quyền | SEC-05 | — | — | Chưa xác minh |

<a name="w3-n2-evidence"></a>

### W3-N2 — 18 AC

[W3-N2](task-briefs/tuan-3.md#w3-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01) | Baseline API danh sách | QA-06, DB-07 | — | — | Chưa xác minh |
| [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02) | Database và DTO | DB-04, DB-08 | — | — | Chưa xác minh |
| [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03) | Database và DTO | DB-04, DB-08, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04) | Database và DTO | API-09 | — | — | Chưa xác minh |
| [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05) | Vận hành và đối soát | API-08 | — | — | Chưa xác minh |
| [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06) | Vận hành và đối soát | DB-03, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07) | Vận hành và đối soát | API-08, API-09, DB-03, SEC-03 | — | — | Chưa xác minh |
| [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08) | Vận hành và đối soát | API-08, API-09, DB-03, SEC-03 | — | — | Chưa xác minh |
| [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09) | Vận hành và đối soát | API-08, API-09, DB-03, SEC-03 | — | — | Chưa xác minh |
| [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10) | Báo cáo và webhook mismatch | DB-03, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11) | Báo cáo và webhook mismatch | DB-03, DB-04, API-09, API-04, DB-08 | — | — | Chưa xác minh |
| [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12) | Báo cáo và webhook mismatch | DB-03, DB-04, API-09, API-04, DB-08 | — | — | Chưa xác minh |
| [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13) | Báo cáo và webhook mismatch | API-09 | — | — | Chưa xác minh |
| [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14) | Báo cáo và webhook mismatch | DB-04, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15) | Báo cáo và webhook mismatch | API-04 | — | — | Chưa xác minh |
| [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16) | Báo cáo và webhook mismatch | DB-08 | — | — | Chưa xác minh |
| [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17) | Báo cáo và webhook mismatch | DB-03, DB-04, API-04, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18) | Review UI | API-01, API-08, TECH-04 | — | — | Chưa xác minh |

<a name="w3-n3-evidence"></a>

### W3-N3 — 43 AC

[W3-N3](task-briefs/tuan-3.md#w3-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01) | Baseline API ghế | QA-06, DB-07 | — | — | Chưa xác minh |
| [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02) | Schema và credential | DB-02, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03) | Schema và credential | SEC-09, DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04) | Schema và credential | SEC-09, DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05) | Schema và credential | DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06) | Schema và credential | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07) | Schema và credential | API-02 | — | — | Chưa xác minh |
| [W3-N3-AC08](task-briefs/tuan-3.md#w3-n3-ac08) | Schema và credential | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09) | Schema và credential | DB-02, SEC-09, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10) | Schema và credential | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11) | Checkout và soát vé | API-03, FR-CUSTOMER, FR-GUEST | — | — | Chưa xác minh |
| [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12) | Checkout và soát vé | API-03, API-04, API-06, FR-GUEST, FR-CUSTOMER | — | — | Chưa xác minh |
| [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13) | Checkout và soát vé | API-04 | — | — | Chưa xác minh |
| [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14) | Checkout và soát vé | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15) | Checkout và soát vé | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16) | Checkout và soát vé | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17) | Checkout và soát vé | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, DB-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, DB-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, QA-02 | — | — | Chưa xác minh |
| [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N3-AC22](task-briefs/tuan-3.md#w3-n3-ac22) | Đổi ghế và SeatMap | API-02 | — | — | Chưa xác minh |
| [W3-N3-AC23](task-briefs/tuan-3.md#w3-n3-ac23) | Đổi ghế và SeatMap | API-02, TECH-03, TECH-06 | — | — | Chưa xác minh |
| [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24) | Đổi ghế và SeatMap | API-02, TECH-03, TECH-06 | — | — | Chưa xác minh |
| [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25) | Đổi ghế và SeatMap | API-02, TECH-03, TECH-06 | — | — | Chưa xác minh |
| [W3-N3-AC26](task-briefs/tuan-3.md#w3-n3-ac26) | Đổi ghế và SeatMap | API-02 | — | — | Chưa xác minh |
| [W3-N3-AC27](task-briefs/tuan-3.md#w3-n3-ac27) | Thanh toán, hủy và QR | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC28](task-briefs/tuan-3.md#w3-n3-ac28) | Thanh toán, hủy và QR | DB-05, API-03 | — | — | Chưa xác minh |
| [W3-N3-AC29](task-briefs/tuan-3.md#w3-n3-ac29) | Thanh toán, hủy và QR | DB-05, API-03 | — | — | Chưa xác minh |
| [W3-N3-AC30](task-briefs/tuan-3.md#w3-n3-ac30) | Thanh toán, hủy và QR | DB-05, API-03 | — | — | Chưa xác minh |
| [W3-N3-AC31](task-briefs/tuan-3.md#w3-n3-ac31) | Thanh toán, hủy và QR | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32) | Thanh toán, hủy và QR | API-02, API-03, API-04, API-05, API-06, API-07, DB-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC33](task-briefs/tuan-3.md#w3-n3-ac33) | Thanh toán, hủy và QR | DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC34](task-briefs/tuan-3.md#w3-n3-ac34) | Thanh toán, hủy và QR | API-04 | — | — | Chưa xác minh |
| [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35) | Thanh toán, hủy và QR | API-02, API-03, API-04, API-05, API-06, API-07, DB-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36) | Thanh toán, hủy và QR | API-02, API-03, API-04, API-05, API-06, API-07, DB-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC37](task-briefs/tuan-3.md#w3-n3-ac37) | Thanh toán, hủy và QR | API-05 | — | — | Chưa xác minh |
| [W3-N3-AC38](task-briefs/tuan-3.md#w3-n3-ac38) | Thanh toán, hủy và QR | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC39](task-briefs/tuan-3.md#w3-n3-ac39) | Thanh toán, hủy và QR | API-03, API-07 | — | — | Chưa xác minh |
| [W3-N3-AC40](task-briefs/tuan-3.md#w3-n3-ac40) | Thanh toán, hủy và QR | API-02, API-03 | — | — | Chưa xác minh |
| [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41) | Thanh toán, hủy và QR | API-02, API-03, API-04, API-05, API-06, API-07, DB-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC42](task-briefs/tuan-3.md#w3-n3-ac42) | Thanh toán, hủy và QR | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC43](task-briefs/tuan-3.md#w3-n3-ac43) | Thanh toán, hủy và QR | API-06 | — | — | Chưa xác minh |

<a name="w3-n4-evidence"></a>

### W3-N4 — 17 AC

[W3-N4](task-briefs/tuan-3.md#w3-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01) | Review số đo SOA | QA-06, REP-02 | — | — | Chưa xác minh |
| [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02) | Tích hợp sender/receiver (N4 + N3) | API-04 | — | — | Chưa xác minh |
| [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03) | Tích hợp sender/receiver (N4 + N3) | SEC-07, DB-06, API-04 | — | — | Chưa xác minh |
| [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04) | Tích hợp sender/receiver (N4 + N3) | SEC-07, API-04 | — | — | Chưa xác minh |
| [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05) | Tích hợp sender/receiver (N4 + N3) | DB-03 | — | — | Chưa xác minh |
| [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06) | Tích hợp sender/receiver (N4 + N3) | DB-06, API-04 | — | — | Chưa xác minh |
| [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07) | Tích hợp sender/receiver (N4 + N3) | DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC08](task-briefs/tuan-3.md#w3-n4-ac08) | Tích hợp sender/receiver (N4 + N3) | DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09) | Tích hợp sender/receiver (N4 + N3) | API-11 | — | — | Chưa xác minh |
| [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10) | Webhook, refund và inbox | API-04 | — | — | Chưa xác minh |
| [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11) | Webhook, refund và inbox | DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12) | Webhook, refund và inbox | DB-03 | — | — | Chưa xác minh |
| [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13) | Webhook, refund và inbox | API-04, API-11 | — | — | Chưa xác minh |
| [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14) | Bảo mật, retry và email | SEC-07, DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15) | Bảo mật, retry và email | SEC-04, API-11, TECH-11 | — | — | Chưa xác minh |
| [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16) | Bảo mật, retry và email | DB-09, API-11 | — | — | Chưa xác minh |
| [W3-N4-AC17](task-briefs/tuan-3.md#w3-n4-ac17) | Review giao diện thanh toán | API-03 | — | — | Chưa xác minh |

<a name="w3-n5-evidence"></a>

### W3-N5 — 45 AC

[W3-N5](task-briefs/tuan-3.md#w3-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01) | Baseline hiệu năng web | QA-06, REP-02 | — | — | Chưa xác minh |
| [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02) | Baseline hiệu năng web | QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03) | Baseline hiệu năng web | QA-06, REP-02 | — | — | Chưa xác minh |
| [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04) | Baseline hiệu năng web | QA-06, REP-02 | — | — | Chưa xác minh |
| [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05) | Nền tảng và CI | SEC-09, API-12, TECH-09 | — | — | Chưa xác minh |
| [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06) | Nền tảng và CI | API-12 | — | — | Chưa xác minh |
| [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07) | Nền tảng và CI | SEC-09 | — | — | Chưa xác minh |
| [W3-N5-AC08](task-briefs/tuan-3.md#w3-n5-ac08) | E2E và responsive | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09) | E2E và responsive | QA-04, QA-07, TECH-02, API-02, REP-02 | — | — | Chưa xác minh |
| [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10) | E2E và responsive | API-02 | — | — | Chưa xác minh |
| [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11) | E2E và responsive | TECH-02, QA-07 | — | — | Chưa xác minh |
| [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12) | Nghiệm thu UI theo nghiệp vụ | API-02, API-03, API-05, API-06, API-07, API-09, API-10, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13) | Nghiệm thu UI theo nghiệp vụ | API-03 | — | — | Chưa xác minh |
| [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14) | Nghiệm thu UI theo nghiệp vụ | API-02, API-03, API-05, API-06, API-07, API-09, API-10, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15) | Nghiệm thu UI theo nghiệp vụ | API-02, API-03, API-05, API-06, API-07, API-09, API-10, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16) | Nghiệm thu UI theo nghiệp vụ | API-05, API-06 | — | — | Chưa xác minh |
| [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17) | Nghiệm thu UI theo nghiệp vụ | API-03 | — | — | Chưa xác minh |
| [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18) | Nghiệm thu UI theo nghiệp vụ | API-02, TECH-03 | — | — | Chưa xác minh |
| [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19) | Nghiệm thu UI theo nghiệp vụ | API-02 | — | — | Chưa xác minh |
| [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20) | Nghiệm thu UI theo nghiệp vụ | API-02 | — | — | Chưa xác minh |
| [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21) | Nghiệm thu UI theo nghiệp vụ | API-02, API-03, API-05, API-06, API-07, API-09, API-10, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22) | Nghiệm thu UI theo nghiệp vụ | API-02, API-03, API-05, API-06, API-07, API-09, API-10, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC23](task-briefs/tuan-3.md#w3-n5-ac23) | Nghiệm thu UI theo nghiệp vụ | API-06 | — | — | Chưa xác minh |
| [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24) | Nghiệm thu UI theo nghiệp vụ | API-02, API-03, API-05, API-06, API-07, API-09, API-10, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25) | Nghiệm thu UI theo nghiệp vụ | API-03, API-07 | — | — | Chưa xác minh |
| [W3-N5-AC26](task-briefs/tuan-3.md#w3-n5-ac26) | Nghiệm thu UI theo nghiệp vụ | TECH-04 | — | — | Chưa xác minh |
| [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27) | Mốc UI T3 (API thật) | API-10, API-06, QA-04, FR-ADMIN, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC28](task-briefs/tuan-3.md#w3-n5-ac28) | Mốc UI T3 (API thật) | API-10, FR-ADMIN, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29) | Mốc UI T3 (API thật) | API-10, API-06, QA-04, FR-ADMIN, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC30](task-briefs/tuan-3.md#w3-n5-ac30) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC31](task-briefs/tuan-3.md#w3-n5-ac31) | Mốc UI T3 (API thật) | FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC32](task-briefs/tuan-3.md#w3-n5-ac32) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33) | Mốc UI T3 (API thật) | API-10, API-06, QA-04, FR-ADMIN, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC34](task-briefs/tuan-3.md#w3-n5-ac34) | Mốc UI T3 (API thật) | API-06 | — | — | Chưa xác minh |
| [W3-N5-AC35](task-briefs/tuan-3.md#w3-n5-ac35) | Mốc UI T3 (API thật) | API-06, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC36](task-briefs/tuan-3.md#w3-n5-ac36) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC37](task-briefs/tuan-3.md#w3-n5-ac37) | Mốc UI T3 (API thật) | API-10, API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38) | Mốc UI T3 (API thật) | API-06, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC39](task-briefs/tuan-3.md#w3-n5-ac39) | Logout UI | API-10, SEC-02 | — | — | Chưa xác minh |
| [W3-N5-AC40](task-briefs/tuan-3.md#w3-n5-ac40) | Logout UI | API-10, SEC-02 | — | — | Chưa xác minh |
| [W3-N5-AC41](task-briefs/tuan-3.md#w3-n5-ac41) | Component test và E2E | QA-03 | — | — | Chưa xác minh |
| [W3-N5-AC42](task-briefs/tuan-3.md#w3-n5-ac42) | Component test và E2E | QA-01 | — | — | Chưa xác minh |
| [W3-N5-AC43](task-briefs/tuan-3.md#w3-n5-ac43) | Component test và E2E | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC44](task-briefs/tuan-3.md#w3-n5-ac44) | Component test và E2E | QA-07 | — | — | Chưa xác minh |
| [W3-N5-AC45](task-briefs/tuan-3.md#w3-n5-ac45) | Component test và E2E | QA-03, REP-04 | — | — | Chưa xác minh |

<a name="w4-n1-evidence"></a>

### W4-N1 — 12 AC

[W4-N1](task-briefs/tuan-4.md#w4-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W4-N1-AC01](task-briefs/tuan-4.md#w4-n1-ac01) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W4-N1-AC02](task-briefs/tuan-4.md#w4-n1-ac02) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W4-N1-AC03](task-briefs/tuan-4.md#w4-n1-ac03) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W4-N1-AC04](task-briefs/tuan-4.md#w4-n1-ac04) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W4-N1-AC05](task-briefs/tuan-4.md#w4-n1-ac05) | Bảng ca bảo mật | SEC-02, SEC-01, SEC-05 | — | — | Chưa xác minh |
| [W4-N1-AC06](task-briefs/tuan-4.md#w4-n1-ac06) | Bảng ca bảo mật | QA-02 | — | — | Chưa xác minh |
| [W4-N1-AC07](task-briefs/tuan-4.md#w4-n1-ac07) | Bảng ca bảo mật | SEC-05, SEC-08 | — | — | Chưa xác minh |
| [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08) | Bảng ca bảo mật | SEC-01, SEC-02, SEC-03, SEC-05, SEC-08, QA-02, REP-07 | — | — | Chưa xác minh |
| [W4-N1-AC09](task-briefs/tuan-4.md#w4-n1-ac09) | Hồi quy Auth và phân quyền | SEC-01 | — | — | Chưa xác minh |
| [W4-N1-AC10](task-briefs/tuan-4.md#w4-n1-ac10) | Hồi quy Auth và phân quyền | SEC-02, SEC-05, SEC-03, SEC-08 | — | — | Chưa xác minh |
| [W4-N1-AC11](task-briefs/tuan-4.md#w4-n1-ac11) | Hồi quy Auth và phân quyền | DB-09, SEC-03, QA-02 | — | — | Chưa xác minh |
| [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12) | Hồi quy Auth và phân quyền | SEC-01, SEC-02, SEC-03, SEC-05, SEC-08, QA-01, QA-02, DB-09 | — | — | Chưa xác minh |

<a name="w4-n2-evidence"></a>

### W4-N2 — 11 AC

[W4-N2](task-briefs/tuan-4.md#w4-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W4-N2-AC01](task-briefs/tuan-4.md#w4-n2-ac01) | Đo lại API danh sách | QA-06, DB-07, REP-06 | — | — | Chưa xác minh |
| [W4-N2-AC02](task-briefs/tuan-4.md#w4-n2-ac02) | Database và DTO | DB-04, DB-08 | — | — | Chưa xác minh |
| [W4-N2-AC03](task-briefs/tuan-4.md#w4-n2-ac03) | Database và DTO | DB-04, DB-08, API-09 | — | — | Chưa xác minh |
| [W4-N2-AC04](task-briefs/tuan-4.md#w4-n2-ac04) | Database và DTO | API-09 | — | — | Chưa xác minh |
| [W4-N2-AC05](task-briefs/tuan-4.md#w4-n2-ac05) | Đối soát và minh chứng | DB-03, API-09, QA-06 | — | — | Chưa xác minh |
| [W4-N2-AC06](task-briefs/tuan-4.md#w4-n2-ac06) | Đối soát và minh chứng | DB-03, API-09 | — | — | Chưa xác minh |
| [W4-N2-AC07](task-briefs/tuan-4.md#w4-n2-ac07) | Đối soát và minh chứng | QA-06 | — | — | Chưa xác minh |
| [W4-N2-AC08](task-briefs/tuan-4.md#w4-n2-ac08) | ERD, truy vấn và báo cáo | DB-07, REP-03 | — | — | Chưa xác minh |
| [W4-N2-AC09](task-briefs/tuan-4.md#w4-n2-ac09) | ERD, truy vấn và báo cáo | DB-07, SEC-04 | — | — | Chưa xác minh |
| [W4-N2-AC10](task-briefs/tuan-4.md#w4-n2-ac10) | ERD, truy vấn và báo cáo | DB-04, DB-08, API-08 | — | — | Chưa xác minh |
| [W4-N2-AC11](task-briefs/tuan-4.md#w4-n2-ac11) | ERD, truy vấn và báo cáo | DB-04, API-09 | — | — | Chưa xác minh |

<a name="w4-n3-evidence"></a>

### W4-N3 — 36 AC

[W4-N3](task-briefs/tuan-4.md#w4-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W4-N3-AC01](task-briefs/tuan-4.md#w4-n3-ac01) | Đo lại API ghế | QA-06, DB-07 | — | — | Chưa xác minh |
| [W4-N3-AC02](task-briefs/tuan-4.md#w4-n3-ac02) | Đo lại API ghế | QA-06 | — | — | Chưa xác minh |
| [W4-N3-AC03](task-briefs/tuan-4.md#w4-n3-ac03) | Schema và credential | DB-02, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W4-N3-AC04](task-briefs/tuan-4.md#w4-n3-ac04) | Schema và credential | SEC-09, DB-02 | — | — | Chưa xác minh |
| [W4-N3-AC05](task-briefs/tuan-4.md#w4-n3-ac05) | Schema và credential | SEC-09, DB-02 | — | — | Chưa xác minh |
| [W4-N3-AC06](task-briefs/tuan-4.md#w4-n3-ac06) | Schema và credential | DB-02 | — | — | Chưa xác minh |
| [W4-N3-AC07](task-briefs/tuan-4.md#w4-n3-ac07) | Schema và credential | API-06 | — | — | Chưa xác minh |
| [W4-N3-AC08](task-briefs/tuan-4.md#w4-n3-ac08) | Schema và credential | API-02 | — | — | Chưa xác minh |
| [W4-N3-AC09](task-briefs/tuan-4.md#w4-n3-ac09) | Schema và credential | API-03 | — | — | Chưa xác minh |
| [W4-N3-AC10](task-briefs/tuan-4.md#w4-n3-ac10) | Schema và credential | DB-02, SEC-09, API-02, API-03, API-06 | — | — | Chưa xác minh |
| [W4-N3-AC11](task-briefs/tuan-4.md#w4-n3-ac11) | Schema và credential | API-06 | — | — | Chưa xác minh |
| [W4-N3-AC12](task-briefs/tuan-4.md#w4-n3-ac12) | Minh chứng giao dịch | DB-05 | — | — | Chưa xác minh |
| [W4-N3-AC13](task-briefs/tuan-4.md#w4-n3-ac13) | Minh chứng giao dịch | DB-05 | — | — | Chưa xác minh |
| [W4-N3-AC14](task-briefs/tuan-4.md#w4-n3-ac14) | Minh chứng giao dịch | DB-05, API-02, API-03, API-06, QA-06 | — | — | Chưa xác minh |
| [W4-N3-AC15](task-briefs/tuan-4.md#w4-n3-ac15) | Minh chứng giao dịch | API-03 | — | — | Chưa xác minh |
| [W4-N3-AC16](task-briefs/tuan-4.md#w4-n3-ac16) | Minh chứng giao dịch | DB-05, API-06 | — | — | Chưa xác minh |
| [W4-N3-AC17](task-briefs/tuan-4.md#w4-n3-ac17) | Minh chứng giao dịch | API-06 | — | — | Chưa xác minh |
| [W4-N3-AC18](task-briefs/tuan-4.md#w4-n3-ac18) | Minh chứng giao dịch | DB-05, API-02, API-03, API-06, QA-06 | — | — | Chưa xác minh |
| [W4-N3-AC19](task-briefs/tuan-4.md#w4-n3-ac19) | Hồi quy booking và thanh toán | API-02, QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC20](task-briefs/tuan-4.md#w4-n3-ac20) | Hồi quy booking và thanh toán | API-02, QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC21](task-briefs/tuan-4.md#w4-n3-ac21) | Hồi quy booking và thanh toán | API-03, QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC22](task-briefs/tuan-4.md#w4-n3-ac22) | Hồi quy booking và thanh toán | QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC23](task-briefs/tuan-4.md#w4-n3-ac23) | Hồi quy booking và thanh toán | QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC24](task-briefs/tuan-4.md#w4-n3-ac24) | Hồi quy booking và thanh toán | QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC25](task-briefs/tuan-4.md#w4-n3-ac25) | Hồi quy booking và thanh toán | DB-02, DB-05, QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC26](task-briefs/tuan-4.md#w4-n3-ac26) | Hồi quy booking và thanh toán | API-02, QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC27](task-briefs/tuan-4.md#w4-n3-ac27) | Hồi quy booking và thanh toán | DB-05, API-02 | — | — | Chưa xác minh |
| [W4-N3-AC28](task-briefs/tuan-4.md#w4-n3-ac28) | Hồi quy booking và thanh toán | DB-05, API-02 | — | — | Chưa xác minh |
| [W4-N3-AC29](task-briefs/tuan-4.md#w4-n3-ac29) | Hồi quy booking và thanh toán | DB-05, API-02 | — | — | Chưa xác minh |
| [W4-N3-AC30](task-briefs/tuan-4.md#w4-n3-ac30) | Hồi quy booking và thanh toán | API-03 | — | — | Chưa xác minh |
| [W4-N3-AC31](task-briefs/tuan-4.md#w4-n3-ac31) | Hồi quy booking và thanh toán | DB-05, QA-02 | — | — | Chưa xác minh |
| [W4-N3-AC32](task-briefs/tuan-4.md#w4-n3-ac32) | Hồi quy booking và thanh toán | API-03 | — | — | Chưa xác minh |
| [W4-N3-AC33](task-briefs/tuan-4.md#w4-n3-ac33) | Hủy, check-in và chống giữ ảo | API-07 | — | — | Chưa xác minh |
| [W4-N3-AC34](task-briefs/tuan-4.md#w4-n3-ac34) | Hủy, check-in và chống giữ ảo | API-06 | — | — | Chưa xác minh |
| [W4-N3-AC35](task-briefs/tuan-4.md#w4-n3-ac35) | Hủy, check-in và chống giữ ảo | API-07, API-06, API-02, SEC-06 | — | — | Chưa xác minh |
| [W4-N3-AC36](task-briefs/tuan-4.md#w4-n3-ac36) | Hủy, check-in và chống giữ ảo | SEC-06 | — | — | Chưa xác minh |

<a name="w4-n4-evidence"></a>

### W4-N4 — 23 AC

[W4-N4](task-briefs/tuan-4.md#w4-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W4-N4-AC01](task-briefs/tuan-4.md#w4-n4-ac01) | Hồi quy mismatch liên dịch vụ | API-04, API-11 | — | — | Chưa xác minh |
| [W4-N4-AC02](task-briefs/tuan-4.md#w4-n4-ac02) | Hồi quy mismatch liên dịch vụ | DB-03 | — | — | Chưa xác minh |
| [W4-N4-AC03](task-briefs/tuan-4.md#w4-n4-ac03) | Hồi quy mismatch liên dịch vụ | DB-03, DB-06, API-04 | — | — | Chưa xác minh |
| [W4-N4-AC04](task-briefs/tuan-4.md#w4-n4-ac04) | Hồi quy mismatch liên dịch vụ | DB-06 | — | — | Chưa xác minh |
| [W4-N4-AC05](task-briefs/tuan-4.md#w4-n4-ac05) | Hồi quy mismatch liên dịch vụ | API-11 | — | — | Chưa xác minh |
| [W4-N4-AC06](task-briefs/tuan-4.md#w4-n4-ac06) | Minh chứng retry và email | API-04 | — | — | Chưa xác minh |
| [W4-N4-AC07](task-briefs/tuan-4.md#w4-n4-ac07) | Minh chứng retry và email | SEC-07 | — | — | Chưa xác minh |
| [W4-N4-AC08](task-briefs/tuan-4.md#w4-n4-ac08) | Minh chứng retry và email | DB-06 | — | — | Chưa xác minh |
| [W4-N4-AC09](task-briefs/tuan-4.md#w4-n4-ac09) | Minh chứng retry và email | API-04, DB-06, SEC-07, API-11 | — | — | Chưa xác minh |
| [W4-N4-AC10](task-briefs/tuan-4.md#w4-n4-ac10) | Minh chứng retry và email | API-11 | — | — | Chưa xác minh |
| [W4-N4-AC11](task-briefs/tuan-4.md#w4-n4-ac11) | Minh chứng retry và email | API-04, DB-06, SEC-07, API-11 | — | — | Chưa xác minh |
| [W4-N4-AC12](task-briefs/tuan-4.md#w4-n4-ac12) | Bảo mật liên dịch vụ | SEC-07 | — | — | Chưa xác minh |
| [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13) | Bảo mật liên dịch vụ | SEC-07, DB-06, API-04, API-11, TECH-11, SEC-09, REP-02, REP-06 | — | — | Chưa xác minh |
| [W4-N4-AC14](task-briefs/tuan-4.md#w4-n4-ac14) | Bảo mật liên dịch vụ | SEC-07 | — | — | Chưa xác minh |
| [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15) | Bảo mật liên dịch vụ | SEC-07, DB-06, API-04, API-11, TECH-11, SEC-09, REP-02, REP-06 | — | — | Chưa xác minh |
| [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16) | Bảo mật liên dịch vụ | SEC-07, DB-06, API-04, API-11, TECH-11, SEC-09, REP-02, REP-06 | — | — | Chưa xác minh |
| [W4-N4-AC17](task-briefs/tuan-4.md#w4-n4-ac17) | Bảo mật liên dịch vụ | API-04 | — | — | Chưa xác minh |
| [W4-N4-AC18](task-briefs/tuan-4.md#w4-n4-ac18) | Bảo mật liên dịch vụ | DB-06 | — | — | Chưa xác minh |
| [W4-N4-AC19](task-briefs/tuan-4.md#w4-n4-ac19) | Bảo mật liên dịch vụ | DB-06 | — | — | Chưa xác minh |
| [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20) | Bảo mật liên dịch vụ | SEC-07, DB-06, API-04, API-11, TECH-11, SEC-09, REP-02, REP-06 | — | — | Chưa xác minh |
| [W4-N4-AC21](task-briefs/tuan-4.md#w4-n4-ac21) | Bảo mật liên dịch vụ | SEC-09, TECH-11 | — | — | Chưa xác minh |
| [W4-N4-AC22](task-briefs/tuan-4.md#w4-n4-ac22) | Bảo mật liên dịch vụ | API-11 | — | — | Chưa xác minh |
| [W4-N4-AC23](task-briefs/tuan-4.md#w4-n4-ac23) | Bảo mật liên dịch vụ | SEC-07 | — | — | Chưa xác minh |

<a name="w4-n5-evidence"></a>

### W4-N5 — 39 AC

[W4-N5](task-briefs/tuan-4.md#w4-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W4-N5-AC01](task-briefs/tuan-4.md#w4-n5-ac01) | Số đo và báo cáo | QA-06, REP-02, REP-06 | — | — | Chưa xác minh |
| [W4-N5-AC02](task-briefs/tuan-4.md#w4-n5-ac02) | Số đo và báo cáo | QA-06 | — | — | Chưa xác minh |
| [W4-N5-AC03](task-briefs/tuan-4.md#w4-n5-ac03) | Số đo và báo cáo | REP-06 | — | — | Chưa xác minh |
| [W4-N5-AC04](task-briefs/tuan-4.md#w4-n5-ac04) | Số đo và báo cáo | REP-06 | — | — | Chưa xác minh |
| [W4-N5-AC05](task-briefs/tuan-4.md#w4-n5-ac05) | Contract, secret và README | SEC-09, API-12, TECH-09 | — | — | Chưa xác minh |
| [W4-N5-AC06](task-briefs/tuan-4.md#w4-n5-ac06) | Contract, secret và README | SEC-09 | — | — | Chưa xác minh |
| [W4-N5-AC07](task-briefs/tuan-4.md#w4-n5-ac07) | Contract, secret và README | REP-07 | — | — | Chưa xác minh |
| [W4-N5-AC08](task-briefs/tuan-4.md#w4-n5-ac08) | Contract, secret và README | TECH-09, API-12, SEC-09, REP-07 | — | — | Chưa xác minh |
| [W4-N5-AC09](task-briefs/tuan-4.md#w4-n5-ac09) | CI và bài nộp | TECH-11 | — | — | Chưa xác minh |
| [W4-N5-AC10](task-briefs/tuan-4.md#w4-n5-ac10) | CI và bài nộp | QA-05 | — | — | Chưa xác minh |
| [W4-N5-AC11](task-briefs/tuan-4.md#w4-n5-ac11) | CI và bài nộp | QA-06 | — | — | Chưa xác minh |
| [W4-N5-AC12](task-briefs/tuan-4.md#w4-n5-ac12) | CI và bài nộp | QA-04 | — | — | Chưa xác minh |
| [W4-N5-AC13](task-briefs/tuan-4.md#w4-n5-ac13) | CI và bài nộp | REP-07 | — | — | Chưa xác minh |
| [W4-N5-AC14](task-briefs/tuan-4.md#w4-n5-ac14) | CI và bài nộp | TECH-11 | — | — | Chưa xác minh |
| [W4-N5-AC15](task-briefs/tuan-4.md#w4-n5-ac15) | CI và bài nộp | REP-07 | — | — | Chưa xác minh |
| [W4-N5-AC16](task-briefs/tuan-4.md#w4-n5-ac16) | CI và bài nộp | QA-04, QA-05, QA-06, REP-07, TECH-11 | — | — | Chưa xác minh |
| [W4-N5-AC17](task-briefs/tuan-4.md#w4-n5-ac17) | CI và bài nộp | REP-07 | — | — | Chưa xác minh |
| [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18) | Ngưỡng kiểm thử và hiệu năng | QA-01, QA-02, QA-03, QA-04, QA-05, SEC-06, SEC-09, QA-06, QA-07 | — | — | Chưa xác minh |
| [W4-N5-AC19](task-briefs/tuan-4.md#w4-n5-ac19) | Ngưỡng kiểm thử và hiệu năng | QA-05 | — | — | Chưa xác minh |
| [W4-N5-AC20](task-briefs/tuan-4.md#w4-n5-ac20) | Ngưỡng kiểm thử và hiệu năng | SEC-09 | — | — | Chưa xác minh |
| [W4-N5-AC21](task-briefs/tuan-4.md#w4-n5-ac21) | Ngưỡng kiểm thử và hiệu năng | SEC-06 | — | — | Chưa xác minh |
| [W4-N5-AC22](task-briefs/tuan-4.md#w4-n5-ac22) | Ngưỡng kiểm thử và hiệu năng | SEC-06 | — | — | Chưa xác minh |
| [W4-N5-AC23](task-briefs/tuan-4.md#w4-n5-ac23) | Ngưỡng kiểm thử và hiệu năng | QA-06 | — | — | Chưa xác minh |
| [W4-N5-AC24](task-briefs/tuan-4.md#w4-n5-ac24) | Ngưỡng kiểm thử và hiệu năng | QA-06 | — | — | Chưa xác minh |
| [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25) | Ngưỡng kiểm thử và hiệu năng | QA-01, QA-02, QA-03, QA-04, QA-05, SEC-06, SEC-09, QA-06, QA-07 | — | — | Chưa xác minh |
| [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26) | Ngưỡng kiểm thử và hiệu năng | QA-01, QA-02, QA-03, QA-04, QA-05, SEC-06, SEC-09, QA-06, QA-07 | — | — | Chưa xác minh |
| [W4-N5-AC27](task-briefs/tuan-4.md#w4-n5-ac27) | Ngưỡng kiểm thử và hiệu năng | QA-07 | — | — | Chưa xác minh |
| [W4-N5-AC28](task-briefs/tuan-4.md#w4-n5-ac28) | E2E và phát hành | QA-04 | — | — | Chưa xác minh |
| [W4-N5-AC29](task-briefs/tuan-4.md#w4-n5-ac29) | E2E và phát hành | API-02 | — | — | Chưa xác minh |
| [W4-N5-AC30](task-briefs/tuan-4.md#w4-n5-ac30) | E2E và phát hành | API-03 | — | — | Chưa xác minh |
| [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31) | E2E và phát hành | QA-04, API-02, API-03, API-05, API-06, API-09, API-10, TECH-11, REP-07, FR-GUEST, FR-CUSTOMER, FR-STAFF, FR-MANAGER, FR-ADMIN | — | — | Chưa xác minh |
| [W4-N5-AC32](task-briefs/tuan-4.md#w4-n5-ac32) | E2E và phát hành | API-10 | — | — | Chưa xác minh |
| [W4-N5-AC33](task-briefs/tuan-4.md#w4-n5-ac33) | E2E và phát hành | API-05, API-06 | — | — | Chưa xác minh |
| [W4-N5-AC34](task-briefs/tuan-4.md#w4-n5-ac34) | E2E và phát hành | API-06 | — | — | Chưa xác minh |
| [W4-N5-AC35](task-briefs/tuan-4.md#w4-n5-ac35) | E2E và phát hành | API-09, FR-ADMIN | — | — | Chưa xác minh |
| [W4-N5-AC36](task-briefs/tuan-4.md#w4-n5-ac36) | E2E và phát hành | TECH-11 | — | — | Chưa xác minh |
| [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37) | E2E và phát hành | QA-04, API-02, API-03, API-05, API-06, API-09, API-10, TECH-11, REP-07, FR-GUEST, FR-CUSTOMER, FR-STAFF, FR-MANAGER, FR-ADMIN | — | — | Chưa xác minh |
| [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38) | E2E và phát hành | QA-04, API-02, API-03, API-05, API-06, API-09, API-10, TECH-11, REP-07, FR-GUEST, FR-CUSTOMER, FR-STAFF, FR-MANAGER, FR-ADMIN | — | — | Chưa xác minh |
| [W4-N5-AC39](task-briefs/tuan-4.md#w4-n5-ac39) | E2E và phát hành | REP-07 | — | — | Chưa xác minh |

## Chỉ mục theo mã yêu cầu

Các liên kết đến đúng AC trong phiếu; tra kết quả ở bảng task tương ứng. Không phải mỗi AC liên quan đều đủ để kết luận toàn bộ yêu cầu đạt.

<a name="req-tech-01"></a>

### TECH-01

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15), [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16)

<a name="req-tech-02"></a>

### TECH-02

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11), [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-tech-03"></a>

### TECH-03

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC23](task-briefs/tuan-3.md#w3-n3-ac23), [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24), [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-tech-04"></a>

### TECH-04

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC26](task-briefs/tuan-3.md#w3-n5-ac26)

<a name="req-tech-05"></a>

### TECH-05

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-tech-06"></a>

### TECH-06

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC23](task-briefs/tuan-3.md#w3-n3-ac23), [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24), [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-tech-07"></a>

### TECH-07

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)

<a name="req-tech-08"></a>

### TECH-08

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)

<a name="req-tech-09"></a>

### TECH-09

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03), [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04), [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05), [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06), [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01), [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05), [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06), [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11), [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC19](task-briefs/tuan-2.md#w2-n5-ac19)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC05](task-briefs/tuan-4.md#w4-n5-ac05), [W4-N5-AC08](task-briefs/tuan-4.md#w4-n5-ac08)

<a name="req-tech-10"></a>

### TECH-10

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14)

<a name="req-tech-11"></a>

### TECH-11

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08), [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10), [W1-N5-AC11](task-briefs/tuan-1.md#w1-n5-ac11), [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12), [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14), [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15), [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16), [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20), [W4-N4-AC21](task-briefs/tuan-4.md#w4-n4-ac21)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC09](task-briefs/tuan-4.md#w4-n5-ac09), [W4-N5-AC14](task-briefs/tuan-4.md#w4-n5-ac14), [W4-N5-AC16](task-briefs/tuan-4.md#w4-n5-ac16), [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC36](task-briefs/tuan-4.md#w4-n5-ac36), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-db-01"></a>

### DB-01

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12), [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01), [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05), [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06), [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11), [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)

<a name="req-db-02"></a>

### DB-02

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01), [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18), [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22), [W2-N3-AC23](task-briefs/tuan-2.md#w2-n3-ac23), [W2-N3-AC31](task-briefs/tuan-2.md#w2-n3-ac31), [W2-N3-AC47](task-briefs/tuan-2.md#w2-n3-ac47)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03), [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04), [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC33](task-briefs/tuan-3.md#w3-n3-ac33), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC03](task-briefs/tuan-4.md#w4-n3-ac03), [W4-N3-AC04](task-briefs/tuan-4.md#w4-n3-ac04), [W4-N3-AC05](task-briefs/tuan-4.md#w4-n3-ac05), [W4-N3-AC06](task-briefs/tuan-4.md#w4-n3-ac06), [W4-N3-AC10](task-briefs/tuan-4.md#w4-n3-ac10), [W4-N3-AC25](task-briefs/tuan-4.md#w4-n3-ac25)

<a name="req-db-03"></a>

### DB-03

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16), [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13), [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15), [W2-N4-AC16](task-briefs/tuan-2.md#w2-n4-ac16)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09), [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18), [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19), [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05), [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC05](task-briefs/tuan-4.md#w4-n2-ac05), [W4-N2-AC06](task-briefs/tuan-4.md#w4-n2-ac06)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC02](task-briefs/tuan-4.md#w4-n4-ac02), [W4-N4-AC03](task-briefs/tuan-4.md#w4-n4-ac03)

<a name="req-db-04"></a>

### DB-04

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02), [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04), [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17), [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19), [W2-N2-AC21](task-briefs/tuan-2.md#w2-n2-ac21), [W2-N2-AC22](task-briefs/tuan-2.md#w2-n2-ac22)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02), [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14), [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC02](task-briefs/tuan-4.md#w4-n2-ac02), [W4-N2-AC03](task-briefs/tuan-4.md#w4-n2-ac03), [W4-N2-AC10](task-briefs/tuan-4.md#w4-n2-ac10), [W4-N2-AC11](task-briefs/tuan-4.md#w4-n2-ac11)

<a name="req-db-05"></a>

### DB-05

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14), [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22), [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26), [W2-N3-AC33](task-briefs/tuan-2.md#w2-n3-ac33), [W2-N3-AC34](task-briefs/tuan-2.md#w2-n3-ac34), [W2-N3-AC35](task-briefs/tuan-2.md#w2-n3-ac35), [W2-N3-AC36](task-briefs/tuan-2.md#w2-n3-ac36), [W2-N3-AC37](task-briefs/tuan-2.md#w2-n3-ac37), [W2-N3-AC39](task-briefs/tuan-2.md#w2-n3-ac39), [W2-N3-AC41](task-briefs/tuan-2.md#w2-n3-ac41), [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42), [W2-N3-AC43](task-briefs/tuan-2.md#w2-n3-ac43), [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18), [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19), [W3-N3-AC28](task-briefs/tuan-3.md#w3-n3-ac28), [W3-N3-AC29](task-briefs/tuan-3.md#w3-n3-ac29), [W3-N3-AC30](task-briefs/tuan-3.md#w3-n3-ac30), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC12](task-briefs/tuan-4.md#w4-n3-ac12), [W4-N3-AC13](task-briefs/tuan-4.md#w4-n3-ac13), [W4-N3-AC14](task-briefs/tuan-4.md#w4-n3-ac14), [W4-N3-AC16](task-briefs/tuan-4.md#w4-n3-ac16), [W4-N3-AC18](task-briefs/tuan-4.md#w4-n3-ac18), [W4-N3-AC25](task-briefs/tuan-4.md#w4-n3-ac25), [W4-N3-AC27](task-briefs/tuan-4.md#w4-n3-ac27), [W4-N3-AC28](task-briefs/tuan-4.md#w4-n3-ac28), [W4-N3-AC29](task-briefs/tuan-4.md#w4-n3-ac29), [W4-N3-AC31](task-briefs/tuan-4.md#w4-n3-ac31)

<a name="req-db-06"></a>

### DB-06

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16), [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02), [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09), [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11), [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22), [W2-N4-AC24](task-briefs/tuan-2.md#w2-n4-ac24), [W2-N4-AC25](task-briefs/tuan-2.md#w2-n4-ac25), [W2-N4-AC26](task-briefs/tuan-2.md#w2-n4-ac26)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06), [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07), [W3-N4-AC08](task-briefs/tuan-3.md#w3-n4-ac08), [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC03](task-briefs/tuan-4.md#w4-n4-ac03), [W4-N4-AC04](task-briefs/tuan-4.md#w4-n4-ac04), [W4-N4-AC08](task-briefs/tuan-4.md#w4-n4-ac08), [W4-N4-AC09](task-briefs/tuan-4.md#w4-n4-ac09), [W4-N4-AC11](task-briefs/tuan-4.md#w4-n4-ac11), [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC18](task-briefs/tuan-4.md#w4-n4-ac18), [W4-N4-AC19](task-briefs/tuan-4.md#w4-n4-ac19), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20)

<a name="req-db-07"></a>

### DB-07

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01), [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC01](task-briefs/tuan-4.md#w4-n2-ac01), [W4-N2-AC08](task-briefs/tuan-4.md#w4-n2-ac08), [W4-N2-AC09](task-briefs/tuan-4.md#w4-n2-ac09)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC01](task-briefs/tuan-4.md#w4-n3-ac01)

<a name="req-db-08"></a>

### DB-08

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02), [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04), [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17), [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19), [W2-N2-AC21](task-briefs/tuan-2.md#w2-n2-ac21)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02), [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC02](task-briefs/tuan-4.md#w4-n2-ac02), [W4-N2-AC03](task-briefs/tuan-4.md#w4-n2-ac03), [W4-N2-AC10](task-briefs/tuan-4.md#w4-n2-ac10)

<a name="req-db-09"></a>

### DB-09

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03), [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04), [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03), [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04), [W2-N1-AC05](task-briefs/tuan-2.md#w2-n1-ac05), [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06), [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17), [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18), [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21), [W2-N1-AC22](task-briefs/tuan-2.md#w2-n1-ac22), [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24), [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC28](task-briefs/tuan-2.md#w2-n4-ac28)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02), [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03), [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC01](task-briefs/tuan-4.md#w4-n1-ac01), [W4-N1-AC02](task-briefs/tuan-4.md#w4-n1-ac02), [W4-N1-AC03](task-briefs/tuan-4.md#w4-n1-ac03), [W4-N1-AC04](task-briefs/tuan-4.md#w4-n1-ac04), [W4-N1-AC11](task-briefs/tuan-4.md#w4-n1-ac11), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)

<a name="req-api-01"></a>

### API-01

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06), [W1-N2-AC07](task-briefs/tuan-1.md#w1-n2-ac07), [W1-N2-AC08](task-briefs/tuan-1.md#w1-n2-ac08), [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09), [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10), [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)

<a name="req-api-02"></a>

### API-02

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12), [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17), [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14), [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15), [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27), [W2-N3-AC33](task-briefs/tuan-2.md#w2-n3-ac33), [W2-N3-AC34](task-briefs/tuan-2.md#w2-n3-ac34), [W2-N3-AC35](task-briefs/tuan-2.md#w2-n3-ac35), [W2-N3-AC36](task-briefs/tuan-2.md#w2-n3-ac36), [W2-N3-AC37](task-briefs/tuan-2.md#w2-n3-ac37), [W2-N3-AC38](task-briefs/tuan-2.md#w2-n3-ac38), [W2-N3-AC39](task-briefs/tuan-2.md#w2-n3-ac39), [W2-N3-AC40](task-briefs/tuan-2.md#w2-n3-ac40), [W2-N3-AC41](task-briefs/tuan-2.md#w2-n3-ac41), [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42), [W2-N3-AC44](task-briefs/tuan-2.md#w2-n3-ac44), [W2-N3-AC45](task-briefs/tuan-2.md#w2-n3-ac45), [W2-N3-AC46](task-briefs/tuan-2.md#w2-n3-ac46), [W2-N3-AC47](task-briefs/tuan-2.md#w2-n3-ac47)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC27](task-briefs/tuan-2.md#w2-n5-ac27), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34), [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC22](task-briefs/tuan-3.md#w3-n3-ac22), [W3-N3-AC23](task-briefs/tuan-3.md#w3-n3-ac23), [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24), [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25), [W3-N3-AC26](task-briefs/tuan-3.md#w3-n3-ac26), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC40](task-briefs/tuan-3.md#w3-n3-ac40), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18), [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19), [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC03](task-briefs/tuan-4.md#w4-n3-ac03), [W4-N3-AC08](task-briefs/tuan-4.md#w4-n3-ac08), [W4-N3-AC10](task-briefs/tuan-4.md#w4-n3-ac10), [W4-N3-AC14](task-briefs/tuan-4.md#w4-n3-ac14), [W4-N3-AC18](task-briefs/tuan-4.md#w4-n3-ac18), [W4-N3-AC19](task-briefs/tuan-4.md#w4-n3-ac19), [W4-N3-AC20](task-briefs/tuan-4.md#w4-n3-ac20), [W4-N3-AC26](task-briefs/tuan-4.md#w4-n3-ac26), [W4-N3-AC27](task-briefs/tuan-4.md#w4-n3-ac27), [W4-N3-AC28](task-briefs/tuan-4.md#w4-n3-ac28), [W4-N3-AC29](task-briefs/tuan-4.md#w4-n3-ac29), [W4-N3-AC35](task-briefs/tuan-4.md#w4-n3-ac35)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC29](task-briefs/tuan-4.md#w4-n5-ac29), [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-api-03"></a>

### API-03

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06), [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22), [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23), [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25), [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26), [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27), [W1-N3-AC28](task-briefs/tuan-1.md#w1-n3-ac28), [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29), [W1-N3-AC30](task-briefs/tuan-1.md#w1-n3-ac30), [W1-N3-AC31](task-briefs/tuan-1.md#w1-n3-ac31)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06), [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10), [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17), [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19), [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24), [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29), [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42), [W2-N3-AC43](task-briefs/tuan-2.md#w2-n3-ac43), [W2-N3-AC48](task-briefs/tuan-2.md#w2-n3-ac48), [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49), [W2-N3-AC50](task-briefs/tuan-2.md#w2-n3-ac50), [W2-N3-AC51](task-briefs/tuan-2.md#w2-n3-ac51)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC08](task-briefs/tuan-3.md#w3-n3-ac08), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14), [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15), [W3-N3-AC27](task-briefs/tuan-3.md#w3-n3-ac27), [W3-N3-AC28](task-briefs/tuan-3.md#w3-n3-ac28), [W3-N3-AC29](task-briefs/tuan-3.md#w3-n3-ac29), [W3-N3-AC30](task-briefs/tuan-3.md#w3-n3-ac30), [W3-N3-AC31](task-briefs/tuan-3.md#w3-n3-ac31), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC38](task-briefs/tuan-3.md#w3-n3-ac38), [W3-N3-AC39](task-briefs/tuan-3.md#w3-n3-ac39), [W3-N3-AC40](task-briefs/tuan-3.md#w3-n3-ac40), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC17](task-briefs/tuan-3.md#w3-n4-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC03](task-briefs/tuan-4.md#w4-n3-ac03), [W4-N3-AC09](task-briefs/tuan-4.md#w4-n3-ac09), [W4-N3-AC10](task-briefs/tuan-4.md#w4-n3-ac10), [W4-N3-AC14](task-briefs/tuan-4.md#w4-n3-ac14), [W4-N3-AC15](task-briefs/tuan-4.md#w4-n3-ac15), [W4-N3-AC18](task-briefs/tuan-4.md#w4-n3-ac18), [W4-N3-AC21](task-briefs/tuan-4.md#w4-n3-ac21), [W4-N3-AC30](task-briefs/tuan-4.md#w4-n3-ac30), [W4-N3-AC32](task-briefs/tuan-4.md#w4-n3-ac32)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC30](task-briefs/tuan-4.md#w4-n5-ac30), [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-api-04"></a>

### API-04

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04), [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05), [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06), [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08), [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09), [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14), [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04), [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11), [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15), [W2-N4-AC16](task-briefs/tuan-2.md#w2-n4-ac16), [W2-N4-AC17](task-briefs/tuan-2.md#w2-n4-ac17), [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21), [W2-N4-AC26](task-briefs/tuan-2.md#w2-n4-ac26), [W2-N4-AC27](task-briefs/tuan-2.md#w2-n4-ac27)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15), [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13), [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18), [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19), [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20), [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC34](task-briefs/tuan-3.md#w3-n3-ac34), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02), [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04), [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06), [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC01](task-briefs/tuan-4.md#w4-n4-ac01), [W4-N4-AC03](task-briefs/tuan-4.md#w4-n4-ac03), [W4-N4-AC06](task-briefs/tuan-4.md#w4-n4-ac06), [W4-N4-AC09](task-briefs/tuan-4.md#w4-n4-ac09), [W4-N4-AC11](task-briefs/tuan-4.md#w4-n4-ac11), [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC17](task-briefs/tuan-4.md#w4-n4-ac17), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20)

<a name="req-api-05"></a>

### API-05

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13), [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12), [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16), [W2-N3-AC51](task-briefs/tuan-2.md#w2-n3-ac51)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC37](task-briefs/tuan-3.md#w3-n3-ac37), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC33](task-briefs/tuan-4.md#w4-n5-ac33), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-api-06"></a>

### API-06

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC11](task-briefs/tuan-1.md#w1-n3-ac11), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13), [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14), [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23), [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC32](task-briefs/tuan-1.md#w1-n3-ac32)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12), [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20), [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24), [W2-N5-AC26](task-briefs/tuan-2.md#w2-n5-ac26), [W2-N5-AC28](task-briefs/tuan-2.md#w2-n5-ac28), [W2-N5-AC29](task-briefs/tuan-2.md#w2-n5-ac29), [W2-N5-AC30](task-briefs/tuan-2.md#w2-n5-ac30), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC32](task-briefs/tuan-2.md#w2-n5-ac32), [W2-N5-AC33](task-briefs/tuan-2.md#w2-n5-ac33), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34), [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16), [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41), [W3-N3-AC42](task-briefs/tuan-3.md#w3-n3-ac42), [W3-N3-AC43](task-briefs/tuan-3.md#w3-n3-ac43)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC23](task-briefs/tuan-3.md#w3-n5-ac23), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27), [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29), [W3-N5-AC30](task-briefs/tuan-3.md#w3-n5-ac30), [W3-N5-AC32](task-briefs/tuan-3.md#w3-n5-ac32), [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33), [W3-N5-AC34](task-briefs/tuan-3.md#w3-n5-ac34), [W3-N5-AC35](task-briefs/tuan-3.md#w3-n5-ac35), [W3-N5-AC36](task-briefs/tuan-3.md#w3-n5-ac36), [W3-N5-AC37](task-briefs/tuan-3.md#w3-n5-ac37), [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC03](task-briefs/tuan-4.md#w4-n3-ac03), [W4-N3-AC07](task-briefs/tuan-4.md#w4-n3-ac07), [W4-N3-AC10](task-briefs/tuan-4.md#w4-n3-ac10), [W4-N3-AC11](task-briefs/tuan-4.md#w4-n3-ac11), [W4-N3-AC14](task-briefs/tuan-4.md#w4-n3-ac14), [W4-N3-AC16](task-briefs/tuan-4.md#w4-n3-ac16), [W4-N3-AC17](task-briefs/tuan-4.md#w4-n3-ac17), [W4-N3-AC18](task-briefs/tuan-4.md#w4-n3-ac18), [W4-N3-AC34](task-briefs/tuan-4.md#w4-n3-ac34), [W4-N3-AC35](task-briefs/tuan-4.md#w4-n3-ac35)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC33](task-briefs/tuan-4.md#w4-n5-ac33), [W4-N5-AC34](task-briefs/tuan-4.md#w4-n5-ac34), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-api-07"></a>

### API-07

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14), [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35), [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36), [W3-N3-AC39](task-briefs/tuan-3.md#w3-n3-ac39), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC33](task-briefs/tuan-4.md#w4-n3-ac33), [W4-N3-AC35](task-briefs/tuan-4.md#w4-n3-ac35)

<a name="req-api-08"></a>

### API-08

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09), [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17), [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18), [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19), [W2-N2-AC20](task-briefs/tuan-2.md#w2-n2-ac20), [W2-N2-AC21](task-briefs/tuan-2.md#w2-n2-ac21), [W2-N2-AC22](task-briefs/tuan-2.md#w2-n2-ac22)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05), [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09), [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC10](task-briefs/tuan-4.md#w4-n2-ac10)

<a name="req-api-09"></a>

### API-09

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03), [W1-N2-AC04](task-briefs/tuan-1.md#w1-n2-ac04), [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12), [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04), [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04), [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09), [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13), [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14), [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC03](task-briefs/tuan-4.md#w4-n2-ac03), [W4-N2-AC04](task-briefs/tuan-4.md#w4-n2-ac04), [W4-N2-AC05](task-briefs/tuan-4.md#w4-n2-ac05), [W4-N2-AC06](task-briefs/tuan-4.md#w4-n2-ac06), [W4-N2-AC11](task-briefs/tuan-4.md#w4-n2-ac11)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC35](task-briefs/tuan-4.md#w4-n5-ac35), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-api-10"></a>

### API-10

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03), [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05), [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10), [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11), [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12), [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03), [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04), [W2-N1-AC05](task-briefs/tuan-2.md#w2-n1-ac05), [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06), [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08), [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09), [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10), [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12), [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13), [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17), [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18), [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21), [W2-N1-AC22](task-briefs/tuan-2.md#w2-n1-ac22), [W2-N1-AC23](task-briefs/tuan-2.md#w2-n1-ac23), [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24), [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34), [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02), [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03), [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04), [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07), [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27), [W3-N5-AC28](task-briefs/tuan-3.md#w3-n5-ac28), [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29), [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33), [W3-N5-AC37](task-briefs/tuan-3.md#w3-n5-ac37), [W3-N5-AC39](task-briefs/tuan-3.md#w3-n5-ac39), [W3-N5-AC40](task-briefs/tuan-3.md#w3-n5-ac40)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC01](task-briefs/tuan-4.md#w4-n1-ac01), [W4-N1-AC02](task-briefs/tuan-4.md#w4-n1-ac02), [W4-N1-AC03](task-briefs/tuan-4.md#w4-n1-ac03), [W4-N1-AC04](task-briefs/tuan-4.md#w4-n1-ac04)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC32](task-briefs/tuan-4.md#w4-n5-ac32), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-api-11"></a>

### API-11

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11), [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14), [W1-N4-AC18](task-briefs/tuan-1.md#w1-n4-ac18), [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03), [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC19](task-briefs/tuan-2.md#w2-n4-ac19), [W2-N4-AC20](task-briefs/tuan-2.md#w2-n4-ac20), [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15), [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC01](task-briefs/tuan-4.md#w4-n4-ac01), [W4-N4-AC05](task-briefs/tuan-4.md#w4-n4-ac05), [W4-N4-AC09](task-briefs/tuan-4.md#w4-n4-ac09), [W4-N4-AC10](task-briefs/tuan-4.md#w4-n4-ac10), [W4-N4-AC11](task-briefs/tuan-4.md#w4-n4-ac11), [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20), [W4-N4-AC22](task-briefs/tuan-4.md#w4-n4-ac22)

<a name="req-api-12"></a>

### API-12

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03), [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04), [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05), [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07), [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12), [W1-N5-AC14](task-briefs/tuan-1.md#w1-n5-ac14)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05), [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06), [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC05](task-briefs/tuan-4.md#w4-n5-ac05), [W4-N5-AC08](task-briefs/tuan-4.md#w4-n5-ac08)

<a name="req-sec-01"></a>

### SEC-01

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC05](task-briefs/tuan-4.md#w4-n1-ac05), [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08), [W4-N1-AC09](task-briefs/tuan-4.md#w4-n1-ac09), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)

<a name="req-sec-02"></a>

### SEC-02

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC09](task-briefs/tuan-1.md#w1-n1-ac09), [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09), [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10), [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12), [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07), [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC39](task-briefs/tuan-3.md#w3-n5-ac39), [W3-N5-AC40](task-briefs/tuan-3.md#w3-n5-ac40)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC05](task-briefs/tuan-4.md#w4-n1-ac05), [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08), [W4-N1-AC10](task-briefs/tuan-4.md#w4-n1-ac10), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)

<a name="req-sec-03"></a>

### SEC-03

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC07](task-briefs/tuan-1.md#w1-n1-ac07), [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13), [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14), [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11), [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15), [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18), [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19), [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20), [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24), [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28), [W2-N3-AC38](task-briefs/tuan-2.md#w2-n3-ac38)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC12](task-briefs/tuan-3.md#w3-n1-ac12), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08), [W4-N1-AC10](task-briefs/tuan-4.md#w4-n1-ac10), [W4-N1-AC11](task-briefs/tuan-4.md#w4-n1-ac11), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)

<a name="req-sec-04"></a>

### SEC-04

- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC09](task-briefs/tuan-4.md#w4-n2-ac09)

<a name="req-sec-05"></a>

### SEC-05

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC18](task-briefs/tuan-3.md#w3-n1-ac18)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC05](task-briefs/tuan-4.md#w4-n1-ac05), [W4-N1-AC07](task-briefs/tuan-4.md#w4-n1-ac07), [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08), [W4-N1-AC10](task-briefs/tuan-4.md#w4-n1-ac10), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)

<a name="req-sec-06"></a>

### SEC-06

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC32](task-briefs/tuan-2.md#w2-n3-ac32), [W2-N3-AC46](task-briefs/tuan-2.md#w2-n3-ac46)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC35](task-briefs/tuan-4.md#w4-n3-ac35), [W4-N3-AC36](task-briefs/tuan-4.md#w4-n3-ac36)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC21](task-briefs/tuan-4.md#w4-n5-ac21), [W4-N5-AC22](task-briefs/tuan-4.md#w4-n5-ac22), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-sec-07"></a>

### SEC-07

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08), [W1-N4-AC10](task-briefs/tuan-1.md#w1-n4-ac10)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05), [W2-N4-AC18](task-briefs/tuan-2.md#w2-n4-ac18), [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21), [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22), [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC07](task-briefs/tuan-4.md#w4-n4-ac07), [W4-N4-AC09](task-briefs/tuan-4.md#w4-n4-ac09), [W4-N4-AC11](task-briefs/tuan-4.md#w4-n4-ac11), [W4-N4-AC12](task-briefs/tuan-4.md#w4-n4-ac12), [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC14](task-briefs/tuan-4.md#w4-n4-ac14), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20), [W4-N4-AC23](task-briefs/tuan-4.md#w4-n4-ac23)

<a name="req-sec-08"></a>

### SEC-08

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12), [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC07](task-briefs/tuan-4.md#w4-n1-ac07), [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08), [W4-N1-AC10](task-briefs/tuan-4.md#w4-n1-ac10), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)

<a name="req-sec-09"></a>

### SEC-09

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04), [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05), [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07), [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16), [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01), [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01), [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05), [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08), [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11), [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15), [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16), [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03), [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC04](task-briefs/tuan-4.md#w4-n3-ac04), [W4-N3-AC05](task-briefs/tuan-4.md#w4-n3-ac05), [W4-N3-AC10](task-briefs/tuan-4.md#w4-n3-ac10)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20), [W4-N4-AC21](task-briefs/tuan-4.md#w4-n4-ac21)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC05](task-briefs/tuan-4.md#w4-n5-ac05), [W4-N5-AC06](task-briefs/tuan-4.md#w4-n5-ac06), [W4-N5-AC08](task-briefs/tuan-4.md#w4-n5-ac08), [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC20](task-briefs/tuan-4.md#w4-n5-ac20), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-qa-01"></a>

### QA-01

- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC42](task-briefs/tuan-3.md#w3-n5-ac42)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-qa-02"></a>

### QA-02

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08), [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28), [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29), [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30), [W2-N3-AC31](task-briefs/tuan-2.md#w2-n3-ac31), [W2-N3-AC40](task-briefs/tuan-2.md#w2-n3-ac40)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12), [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13), [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15), [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16), [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC06](task-briefs/tuan-4.md#w4-n1-ac06), [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08), [W4-N1-AC11](task-briefs/tuan-4.md#w4-n1-ac11), [W4-N1-AC12](task-briefs/tuan-4.md#w4-n1-ac12)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC19](task-briefs/tuan-4.md#w4-n3-ac19), [W4-N3-AC20](task-briefs/tuan-4.md#w4-n3-ac20), [W4-N3-AC21](task-briefs/tuan-4.md#w4-n3-ac21), [W4-N3-AC22](task-briefs/tuan-4.md#w4-n3-ac22), [W4-N3-AC23](task-briefs/tuan-4.md#w4-n3-ac23), [W4-N3-AC24](task-briefs/tuan-4.md#w4-n3-ac24), [W4-N3-AC25](task-briefs/tuan-4.md#w4-n3-ac25), [W4-N3-AC26](task-briefs/tuan-4.md#w4-n3-ac26), [W4-N3-AC31](task-briefs/tuan-4.md#w4-n3-ac31)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-qa-03"></a>

### QA-03

- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18), [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20), [W2-N5-AC22](task-briefs/tuan-2.md#w2-n5-ac22), [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23), [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24), [W2-N5-AC25](task-briefs/tuan-2.md#w2-n5-ac25), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34), [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC41](task-briefs/tuan-3.md#w3-n5-ac41), [W3-N5-AC45](task-briefs/tuan-3.md#w3-n5-ac45)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-qa-04"></a>

### QA-04

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12), [W1-N5-AC13](task-briefs/tuan-1.md#w1-n5-ac13)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34), [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC08](task-briefs/tuan-3.md#w3-n5-ac08), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27), [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29), [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33), [W3-N5-AC35](task-briefs/tuan-3.md#w3-n5-ac35), [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38), [W3-N5-AC43](task-briefs/tuan-3.md#w3-n5-ac43)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC12](task-briefs/tuan-4.md#w4-n5-ac12), [W4-N5-AC16](task-briefs/tuan-4.md#w4-n5-ac16), [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26), [W4-N5-AC28](task-briefs/tuan-4.md#w4-n5-ac28), [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-qa-05"></a>

### QA-05

- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC10](task-briefs/tuan-4.md#w4-n5-ac10), [W4-N5-AC16](task-briefs/tuan-4.md#w4-n5-ac16), [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC19](task-briefs/tuan-4.md#w4-n5-ac19), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-qa-06"></a>

### QA-06

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01), [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC02](task-briefs/tuan-2.md#w2-n5-ac02), [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02), [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03), [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC01](task-briefs/tuan-4.md#w4-n2-ac01), [W4-N2-AC05](task-briefs/tuan-4.md#w4-n2-ac05), [W4-N2-AC07](task-briefs/tuan-4.md#w4-n2-ac07)
- [W4-N3 — bảng kết quả](#w4-n3-evidence): [W4-N3-AC01](task-briefs/tuan-4.md#w4-n3-ac01), [W4-N3-AC02](task-briefs/tuan-4.md#w4-n3-ac02), [W4-N3-AC14](task-briefs/tuan-4.md#w4-n3-ac14), [W4-N3-AC18](task-briefs/tuan-4.md#w4-n3-ac18)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC01](task-briefs/tuan-4.md#w4-n5-ac01), [W4-N5-AC02](task-briefs/tuan-4.md#w4-n5-ac02), [W4-N5-AC11](task-briefs/tuan-4.md#w4-n5-ac11), [W4-N5-AC16](task-briefs/tuan-4.md#w4-n5-ac16), [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC23](task-briefs/tuan-4.md#w4-n5-ac23), [W4-N5-AC24](task-briefs/tuan-4.md#w4-n5-ac24), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26)

<a name="req-qa-07"></a>

### QA-07

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16), [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11), [W3-N5-AC44](task-briefs/tuan-3.md#w3-n5-ac44)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC18](task-briefs/tuan-4.md#w4-n5-ac18), [W4-N5-AC25](task-briefs/tuan-4.md#w4-n5-ac25), [W4-N5-AC26](task-briefs/tuan-4.md#w4-n5-ac26), [W4-N5-AC27](task-briefs/tuan-4.md#w4-n5-ac27)

<a name="req-rep-01"></a>

### REP-01

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06), [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13), [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14), [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC33](task-briefs/tuan-1.md#w1-n3-ac33)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01), [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02), [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20), [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22)

<a name="req-rep-02"></a>

### REP-02

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01), [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03), [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC01](task-briefs/tuan-4.md#w4-n5-ac01)

<a name="req-rep-03"></a>

### REP-03

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC08](task-briefs/tuan-4.md#w4-n2-ac08)

<a name="req-rep-04"></a>

### REP-04

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20), [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC45](task-briefs/tuan-3.md#w3-n5-ac45)

<a name="req-rep-05"></a>

### REP-05

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15), [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16), [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17)

<a name="req-rep-06"></a>

### REP-06

- [W4-N2 — bảng kết quả](#w4-n2-evidence): [W4-N2-AC01](task-briefs/tuan-4.md#w4-n2-ac01)
- [W4-N4 — bảng kết quả](#w4-n4-evidence): [W4-N4-AC13](task-briefs/tuan-4.md#w4-n4-ac13), [W4-N4-AC15](task-briefs/tuan-4.md#w4-n4-ac15), [W4-N4-AC16](task-briefs/tuan-4.md#w4-n4-ac16), [W4-N4-AC20](task-briefs/tuan-4.md#w4-n4-ac20)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC01](task-briefs/tuan-4.md#w4-n5-ac01), [W4-N5-AC03](task-briefs/tuan-4.md#w4-n5-ac03), [W4-N5-AC04](task-briefs/tuan-4.md#w4-n5-ac04)

<a name="req-rep-07"></a>

### REP-07

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC01](task-briefs/tuan-1.md#w1-n1-ac01), [W1-N1-AC02](task-briefs/tuan-1.md#w1-n1-ac02)
- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC02](task-briefs/tuan-1.md#w1-n3-ac02)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC01](task-briefs/tuan-1.md#w1-n4-ac01)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20), [W1-N5-AC21](task-briefs/tuan-1.md#w1-n5-ac21)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC01](task-briefs/tuan-2.md#w2-n1-ac01), [W2-N1-AC02](task-briefs/tuan-2.md#w2-n1-ac02)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC01](task-briefs/tuan-2.md#w2-n4-ac01)
- [W4-N1 — bảng kết quả](#w4-n1-evidence): [W4-N1-AC08](task-briefs/tuan-4.md#w4-n1-ac08)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC07](task-briefs/tuan-4.md#w4-n5-ac07), [W4-N5-AC08](task-briefs/tuan-4.md#w4-n5-ac08), [W4-N5-AC13](task-briefs/tuan-4.md#w4-n5-ac13), [W4-N5-AC15](task-briefs/tuan-4.md#w4-n5-ac15), [W4-N5-AC16](task-briefs/tuan-4.md#w4-n5-ac16), [W4-N5-AC17](task-briefs/tuan-4.md#w4-n5-ac17), [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38), [W4-N5-AC39](task-briefs/tuan-4.md#w4-n5-ac39)

<a name="req-fr-guest"></a>

### FR-GUEST

- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-fr-customer"></a>

### FR-CUSTOMER

- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-fr-staff"></a>

### FR-STAFF

- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27), [W3-N5-AC28](task-briefs/tuan-3.md#w3-n5-ac28), [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29), [W3-N5-AC30](task-briefs/tuan-3.md#w3-n5-ac30), [W3-N5-AC31](task-briefs/tuan-3.md#w3-n5-ac31), [W3-N5-AC32](task-briefs/tuan-3.md#w3-n5-ac32), [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33), [W3-N5-AC36](task-briefs/tuan-3.md#w3-n5-ac36), [W3-N5-AC37](task-briefs/tuan-3.md#w3-n5-ac37)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-fr-manager"></a>

### FR-MANAGER

- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)

<a name="req-fr-admin"></a>

### FR-ADMIN

- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27), [W3-N5-AC28](task-briefs/tuan-3.md#w3-n5-ac28), [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29), [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33)
- [W4-N5 — bảng kết quả](#w4-n5-evidence): [W4-N5-AC31](task-briefs/tuan-4.md#w4-n5-ac31), [W4-N5-AC35](task-briefs/tuan-4.md#w4-n5-ac35), [W4-N5-AC37](task-briefs/tuan-4.md#w4-n5-ac37), [W4-N5-AC38](task-briefs/tuan-4.md#w4-n5-ac38)
