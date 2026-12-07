# Bảng nghiệm thu theo AC ID

Nguồn chuẩn nội dung: ba phiếu giao việc. Mã task và AC theo đúng ba tuần hiện tại (W1/W2/W3); các tiêu chí được đánh lại số để không trùng giữa các task. [Ma trận tổng hợp](requirement-traceability.md) liên kết đến từng task và nhóm AC theo mã yêu cầu. Bảng này không thay thế contract hoặc phiếu giao việc.

## Quy tắc sử dụng

- ID dạng `W2-N3-AC01`, cấp lần đầu theo thứ tự hiện tại. Giữ nguyên ID khi sửa câu hoặc đổi vị trí; AC mới dùng số chưa từng cấp. Không tái sử dụng mã đã bỏ; giữ dòng Retired và mã thay thế nếu có, duy trì anchor cũ nếu di chuyển.
- AC chuyển owner được đánh dấu Moved và liên kết AC mới, không tái sử dụng ID. Mỗi AC là một hành vi hoặc đầu ra nghiệm thu riêng; bước thực hiện và hậu điều kiện của cùng ca test giữ chung. Chỉ gắn mã yêu cầu mà hành vi/đầu ra của AC trực tiếp kiểm chứng hoặc đặc tả; không kế thừa toàn bộ mã của nhóm. AC T1 chỉ chứng minh thiết kế/mock. Một AC không mặc nhiên chứng minh toàn bộ yêu cầu. Retired/Moved không có mapping đang áp dụng, không tính vào số lượng hoặc gate; giữ link cũ và lý do.
- Trước PR: owner copy dòng AC thuộc phạm vi PR, ghi mã yêu cầu, tên/lệnh test, link CI artifact hoặc tài liệu/screenshot/assertion DB, SHA, PR và kết quả thực tế. T1 dùng evidence contract/mock; T2 đúng fixture/gateway mock; T3 bằng chứng thực thi theo phiếu. Không tick từ kết quả mock thay API thật.
- Kết quả: Chưa xác minh / Pass / Fail / Blocked / Retired / Moved. Fail/Blocked ghi issue và owner. Reviewer xác nhận từng AC; task/yêu cầu Done theo gate của ma trận. Một test có thể chứng minh nhiều AC nhưng phải ghi kết quả từng AC. Ô — là chưa điền, không phải minh chứng đã có.

### Mẫu bảng trong PR

| AC ID | Mã yêu cầu | Test/minh chứng (lệnh + link, SHA) | Kết quả thực tế |
|---|---|---|---|
| Link tới AC trong phiếu | Mã TECH/DB/API/SEC/QA/REP/FR | Tên test, kết quả, CI/evidence | Pass / Fail / Blocked |

## Theo từng task

<a name="w1-n1-evidence"></a>

### W1-N1 — 19 AC đang áp dụng

[W1-N1](task-briefs/tuan-1.md#w1-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W1-N1-AC01](task-briefs/tuan-1.md#w1-n1-ac01) | README và bàn giao | REP-07 | — | — | Chưa xác minh |
| [W1-N1-AC02](task-briefs/tuan-1.md#w1-n1-ac02) | README và bàn giao | REP-07 | — | — | Chưa xác minh |
| [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03) | Tạo và kích hoạt nhân viên | API-10, DB-09, REP-03 | — | — | Chưa xác minh |
| [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04) | Tạo và kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05) | Tạo và kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06) | Ma trận quyền và lỗi | SEC-03, REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC07](task-briefs/tuan-1.md#w1-n1-ac07) | Ma trận quyền và lỗi | SEC-03 | — | — | Chưa xác minh |
| [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08) | Phiên đăng nhập | SEC-01, SEC-02, SEC-05, API-10 | — | — | Chưa xác minh |
| [W1-N1-AC09](task-briefs/tuan-1.md#w1-n1-ac09) | Phiên đăng nhập | SEC-08 | — | — | Chưa xác minh |
| [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10) | Smoke mock Auth | API-10, API-12 | — | — | Chưa xác minh |
| [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11) | Smoke mock Auth | API-10, API-12 | — | — | Chưa xác minh |
| [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12) | Smoke mock Auth | API-10, API-11 | — | — | Chưa xác minh |
| [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13) | Phân quyền và use case | SEC-03, REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14) | Phân quyền và use case | API-06, SEC-03, FR-STAFF | — | — | Chưa xác minh |
| [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15) | Phân quyền và use case | API-07 | — | — | Chưa xác minh |
| [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16) | Phân quyền và use case | REP-01, SEC-01, SEC-03, SEC-08, API-10 | — | — | Chưa xác minh |
| [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17) | Chính sách mật khẩu và token | API-10, SEC-02 | — | — | Chưa xác minh |
| [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18) | Chính sách mật khẩu và token | API-10, DB-09, FR-ADMIN | — | — | Chưa xác minh |
| [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19) | Chính sách mật khẩu và token | API-11, DB-09 | — | — | Chưa xác minh |

<a name="w1-n2-evidence"></a>

### W1-N2 — 14 AC đang áp dụng

[W1-N2](task-briefs/tuan-1.md#w1-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01) | Kế hoạch đo hiệu năng | DB-07, QA-06 | — | — | Chưa xác minh |
| [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02) | Database và DTO báo cáo | DB-04, DB-08 | — | — | Chưa xác minh |
| [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03) | Database và DTO báo cáo | API-08 | — | — | Chưa xác minh |
| [W1-N2-AC04](task-briefs/tuan-1.md#w1-n2-ac04) | Database và DTO báo cáo | API-09 | — | — | Chưa xác minh |
| [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05) | Fixture và bàn giao dữ liệu | DB-01, API-01, API-02 | — | — | Chưa xác minh |
| [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06) | Fixture và bàn giao dữ liệu | DB-01, REP-03 | — | — | Chưa xác minh |
| [W1-N2-AC07](task-briefs/tuan-1.md#w1-n2-ac07) | Trailer | API-01 | — | — | Chưa xác minh |
| [W1-N2-AC08](task-briefs/tuan-1.md#w1-n2-ac08) | Trailer | API-08 | — | — | Chưa xác minh |
| [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09) | README và response mẫu | REP-07, API-01, DB-08 | — | — | Chưa xác minh |
| [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10) | README và response mẫu | API-01, API-02 | — | — | Chưa xác minh |
| [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11) | ERD và lịch chiếu | DB-01, DB-04, DB-08, API-08, REP-03 | — | — | Chưa xác minh |
| [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12) | Báo cáo và bàn giao FE | DB-03, DB-04, API-09 | — | — | Chưa xác minh |
| [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13) | Báo cáo và bàn giao FE | API-01 | — | — | Chưa xác minh |
| [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14) | Báo cáo và bàn giao FE | API-01, API-09 | — | — | Chưa xác minh |

<a name="w1-n3-evidence"></a>

### W1-N3 — 33 AC đang áp dụng

[W1-N3](task-briefs/tuan-1.md#w1-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01) | Fixture ghế và README | DB-07, QA-06 | — | — | Chưa xác minh |
| [W1-N3-AC02](task-briefs/tuan-1.md#w1-n3-ac02) | Fixture ghế và README | REP-07 | — | — | Chưa xác minh |
| [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03) | Contract và credential | API-02, API-03, API-06, REP-03 | — | — | Chưa xác minh |
| [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04) | Contract và credential | DB-02, SEC-09, REP-07 | — | — | Chưa xác minh |
| [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05) | Chuỗi ví dụ nghiệp vụ | API-02, API-03, API-06, REP-03 | — | — | Chưa xác minh |
| [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06) | Chuỗi ví dụ nghiệp vụ | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07) | Chuỗi ví dụ nghiệp vụ | API-02, API-05, SEC-03 | — | — | Chưa xác minh |
| [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08) | Tình huống bắt buộc | API-02, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09) | Tình huống bắt buộc | API-02, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10) | Tình huống bắt buộc | API-03, API-04, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC11](task-briefs/tuan-1.md#w1-n3-ac11) | Tình huống bắt buộc | API-06 | — | — | Chưa xác minh |
| [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12) | Smoke mock | API-02, API-12 | — | — | Chưa xác minh |
| [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13) | Smoke mock | API-05, API-06, API-12 | — | — | Chưa xác minh |
| [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14) | Smoke mock | DB-05, QA-02 | — | — | Chưa xác minh |
| [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15) | Giữ và đổi ghế | DB-02, REP-03 | — | — | Chưa xác minh |
| [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16) | Giữ và đổi ghế | API-02, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17) | Giữ và đổi ghế | API-02, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18) | Giữ và đổi ghế | API-02, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19) | Giữ và đổi ghế | API-02, API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20) | Giữ và đổi ghế | API-02, API-12 | — | — | Chưa xác minh |
| [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21) | Giữ và đổi ghế | API-02, API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC28](task-briefs/tuan-1.md#w1-n3-ac28) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W1-N3-AC30](task-briefs/tuan-1.md#w1-n3-ac30) | Giá, thanh toán, hủy và soát vé | API-03 | — | — | Chưa xác minh |
| [W1-N3-AC31](task-briefs/tuan-1.md#w1-n3-ac31) | Giá, thanh toán, hủy và soát vé | API-07 | — | — | Chưa xác minh |
| [W1-N3-AC32](task-briefs/tuan-1.md#w1-n3-ac32) | Giá, thanh toán, hủy và soát vé | API-06 | — | — | Chưa xác minh |
| [W1-N3-AC33](task-briefs/tuan-1.md#w1-n3-ac33) | Giá, thanh toán, hủy và soát vé | REP-01 | — | — | Chưa xác minh |

<a name="w1-n4-evidence"></a>

### W1-N4 — 19 AC đang áp dụng

[W1-N4](task-briefs/tuan-1.md#w1-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W1-N4-AC01](task-briefs/tuan-1.md#w1-n4-ac01) | README dịch vụ | REP-07 | — | — | Chưa xác minh |
| [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02) | README dịch vụ | REP-02, TECH-07 | — | — | Chưa xác minh |
| [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03) | Schema event và template | API-04, API-11, REP-03 | — | — | Chưa xác minh |
| [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04) | Schema event và template | API-04, DB-06 | — | — | Chưa xác minh |
| [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05) | Ví dụ liên dịch vụ | API-04 | — | — | Chưa xác minh |
| [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06) | Ví dụ liên dịch vụ | API-04, DB-03 | — | — | Chưa xác minh |
| [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07) | Idempotency và xác thực | DB-02, API-04, API-11 | — | — | Chưa xác minh |
| [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08) | Idempotency và xác thực | DB-02 | — | — | Chưa xác minh |
| [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09) | Idempotency và xác thực | API-04, DB-03 | — | — | Chưa xác minh |
| [W1-N4-AC10](task-briefs/tuan-1.md#w1-n4-ac10) | Idempotency và xác thực | SEC-07 | — | — | Chưa xác minh |
| [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11) | Smoke ba mock | API-03, API-04, API-11, API-12 | — | — | Chưa xác minh |
| [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12) | Smoke ba mock | API-03, API-04, API-11, API-12 | — | — | Chưa xác minh |
| [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13) | Smoke ba mock | API-11, DB-06 | — | — | Chưa xác minh |
| [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14) | Smoke ba mock | API-12, REP-03 | — | — | Chưa xác minh |
| [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15) | Projection và retry | API-04, DB-03 | — | — | Chưa xác minh |
| [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16) | Projection và retry | API-03, API-04, DB-03 | — | — | Chưa xác minh |
| [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17) | Projection và retry | DB-03, DB-06 | — | — | Chưa xác minh |
| [W1-N4-AC18](task-briefs/tuan-1.md#w1-n4-ac18) | Contract Notification | API-11 | — | — | Chưa xác minh |
| [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19) | Contract Notification | API-11, REP-03 | — | — | Chưa xác minh |

<a name="w1-n5-evidence"></a>

### W1-N5 — 22 AC đang áp dụng

[W1-N5](task-briefs/tuan-1.md#w1-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01) | Kế hoạch đo và truy vết | QA-06, REP-02, REP-01 | — | — | Chưa xác minh |
| [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02) | Kế hoạch đo và truy vết | REP-07 | — | — | Chưa xác minh |
| [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03) | Mock và thiết kế nền tảng | API-12 | — | — | Chưa xác minh |
| [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04) | Mock và thiết kế nền tảng | API-12 | — | — | Chưa xác minh |
| [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05) | Mock và thiết kế nền tảng | API-12 | — | — | Chưa xác minh |
| [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06) | Mock và thiết kế nền tảng | TECH-09, SEC-09, DB-01 | — | — | Chưa xác minh |
| [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07) | Mock và thiết kế nền tảng | SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08) | Clone sạch và health | TECH-11, API-12 | — | — | Chưa xác minh |
| [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09) | Clone sạch và health | TECH-08, DB-01, TECH-11 | — | — | Chưa xác minh |
| [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10) | Clone sạch và health | TECH-07, TECH-11 | — | — | Chưa xác minh |
| [W1-N5-AC11](task-briefs/tuan-1.md#w1-n5-ac11) | CI smoke | TECH-01 | — | — | Chưa xác minh |
| [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12) | CI smoke | REP-07 | — | — | Chưa xác minh |
| [W1-N5-AC13](task-briefs/tuan-1.md#w1-n5-ac13) | CI smoke | API-12 | — | — | Chưa xác minh |
| [W1-N5-AC14](task-briefs/tuan-1.md#w1-n5-ac14) | CI smoke | API-12 | — | — | Chưa xác minh |
| [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15) | Màn hình mẫu | TECH-02, REP-05 | — | — | Chưa xác minh |
| [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16) | Màn hình mẫu | QA-07 | — | — | Chưa xác minh |
| [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17) | Màn hình mẫu | SEC-09 | — | — | Chưa xác minh |
| [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18) | Stack và kiến trúc FE | TECH-01, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, TECH-07, TECH-08, TECH-09, TECH-10, TECH-11, REP-04 | — | — | Chưa xác minh |
| [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19) | Stack và kiến trúc FE | TECH-02, TECH-07, TECH-08, TECH-09, DB-01 | — | — | Chưa xác minh |
| [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20) | Bàn giao thiết kế | REP-01 | — | — | Chưa xác minh |
| [W1-N5-AC21](task-briefs/tuan-1.md#w1-n5-ac21) | Bàn giao thiết kế | REP-07 | — | — | Chưa xác minh |
| [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22) | Bàn giao thiết kế | REP-01, REP-02 | — | — | Chưa xác minh |

<a name="w2-n1-evidence"></a>

### W2-N1 — 28 AC đang áp dụng, 7 Retired

[W2-N1](task-briefs/tuan-2.md#w2-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W2-N1-AC01](task-briefs/tuan-2.md#w2-n1-ac01) | README | REP-07 | — | — | Chưa xác minh |
| [W2-N1-AC02](task-briefs/tuan-2.md#w2-n1-ac02) | README | REP-07 | — | — | Chưa xác minh |
| [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03) | Kích hoạt nhân viên | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC26](task-briefs/tuan-2.md#w2-n1-ac26). | Retired |
| [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04) | Kích hoạt nhân viên | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC27](task-briefs/tuan-2.md#w2-n1-ac27). | Retired |
| [W2-N1-AC05](task-briefs/tuan-2.md#w2-n1-ac05) | Kích hoạt nhân viên | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC28](task-briefs/tuan-2.md#w2-n1-ac28). | Retired |
| [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06) | Kích hoạt nhân viên | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC29](task-briefs/tuan-2.md#w2-n1-ac29). | Retired |
| [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07) | Test Auth và phân quyền | API-10, FR-CUSTOMER, QA-02 | — | — | Chưa xác minh |
| [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08) | Test Auth và phân quyền | API-10, QA-02 | — | — | Chưa xác minh |
| [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09) | Test Auth và phân quyền | SEC-02 | — | — | Chưa xác minh |
| [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10) | Test Auth và phân quyền | SEC-02 | — | — | Chưa xác minh |
| [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11) | Test Auth và phân quyền | SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12) | Test Auth và phân quyền | SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13) | Test Auth và phân quyền | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC29](task-briefs/tuan-2.md#w2-n1-ac29). | Retired |
| [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14) | Stack bảo mật | TECH-10 | — | — | Chưa xác minh |
| [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15) | Stack bảo mật | SEC-01, SEC-02, SEC-03, SEC-05, SEC-06 | — | — | Chưa xác minh |
| [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16) | Stack bảo mật | TECH-09, API-12 | — | — | Chưa xác minh |
| [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17) | Ca kích hoạt và chính sách token | API-10, DB-09, FR-ADMIN | — | — | Chưa xác minh |
| [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18) | Ca kích hoạt và chính sách token | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19) | Ca kích hoạt và chính sách token | API-10, DB-09, SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20) | Ca kích hoạt và chính sách token | API-10, SEC-03 | — | — | Chưa xác minh |
| [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21) | Ca kích hoạt và chính sách token | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC27](task-briefs/tuan-2.md#w2-n1-ac27). | Retired |
| [W2-N1-AC22](task-briefs/tuan-2.md#w2-n1-ac22) | Ca kích hoạt và chính sách token | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC27](task-briefs/tuan-2.md#w2-n1-ac27). | Retired |
| [W2-N1-AC23](task-briefs/tuan-2.md#w2-n1-ac23) | Ca kích hoạt và chính sách token | API-10 | — | — | Chưa xác minh |
| [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24) | Ca kích hoạt và chính sách token | API-06, SEC-03, FR-STAFF | — | — | Chưa xác minh |
| [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25) | Ca kích hoạt và chính sách token | SEC-03, API-03 | — | — | Chưa xác minh |
| [W2-N1-AC26](task-briefs/tuan-2.md#w2-n1-ac26) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC27](task-briefs/tuan-2.md#w2-n1-ac27) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC28](task-briefs/tuan-2.md#w2-n1-ac28) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W2-N1-AC29](task-briefs/tuan-2.md#w2-n1-ac29) | Kích hoạt nhân viên | API-10, SEC-08 | — | — | Chưa xác minh |
| [W2-N1-AC30](task-briefs/tuan-2.md#w2-n1-ac30) | Email, refresh và logout | API-10 | — | — | Chưa xác minh |
| [W2-N1-AC31](task-briefs/tuan-2.md#w2-n1-ac31) | Email, refresh và logout | SEC-02, SEC-05 | — | — | Chưa xác minh |
| [W2-N1-AC32](task-briefs/tuan-2.md#w2-n1-ac32) | Contract tooling | TECH-09, API-12 | — | — | Chưa xác minh |
| [W2-N1-AC33](task-briefs/tuan-2.md#w2-n1-ac33) | Contract tooling | TECH-09, API-12 | — | — | Chưa xác minh |
| [W2-N1-AC34](task-briefs/tuan-2.md#w2-n1-ac34) | Shared Zod | TECH-09, API-10, API-12 | — | — | Chưa xác minh |
| [W2-N1-AC35](task-briefs/tuan-2.md#w2-n1-ac35) | Outbox Auth | DB-09, SEC-09, API-11 | — | — | Chưa xác minh |

<a name="w2-n2-evidence"></a>

### W2-N2 — 34 AC đang áp dụng, 3 Retired

[W2-N2](task-briefs/tuan-2.md#w2-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01) | Fixture hiệu năng | DB-07, QA-06 | — | — | Chưa xác minh |
| [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02) | Fixture hiệu năng | API-01 | — | — | Chưa xác minh |
| [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03) | Database và báo cáo | DB-04, DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04) | Database và báo cáo | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N2-AC24](task-briefs/tuan-2.md#w2-n2-ac24). | Retired |
| [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05) | Database và báo cáo | API-09 | — | — | Chưa xác minh |
| [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06) | Test CRUD và lịch chiếu | API-08, FR-ADMIN | — | — | Chưa xác minh |
| [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07) | Test CRUD và lịch chiếu | API-08, SEC-03, FR-MANAGER | — | — | Chưa xác minh |
| [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08) | Test CRUD và lịch chiếu | DB-08, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09) | Test CRUD và lịch chiếu | DB-04, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10) | Test CRUD và lịch chiếu | API-01, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11) | Test CRUD và lịch chiếu | API-01, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12) | Test CRUD và lịch chiếu | DB-01, QA-02 | — | — | Chưa xác minh |
| [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13) | Migration và truy vấn | TECH-08, DB-01 | — | — | Chưa xác minh |
| [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14) | Migration và truy vấn | DB-04, DB-07, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15) | Migration và truy vấn | API-01, API-08, SEC-03, SEC-04, TECH-09, QA-01, QA-02 | — | — | Chưa xác minh |
| [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16) | Ràng buộc lịch phòng | DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17) | Ràng buộc lịch phòng | DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18) | Ràng buộc lịch phòng | DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19) | Ràng buộc lịch phòng | DB-08 | — | — | Chưa xác minh |
| [W2-N2-AC20](task-briefs/tuan-2.md#w2-n2-ac20) | Ràng buộc lịch phòng | API-08 | — | — | Chưa xác minh |
| [W2-N2-AC21](task-briefs/tuan-2.md#w2-n2-ac21) | Ràng buộc lịch phòng | API-08 | — | — | Chưa xác minh |
| [W2-N2-AC22](task-briefs/tuan-2.md#w2-n2-ac22) | Ràng buộc lịch phòng | DB-04, API-08 | — | — | Chưa xác minh |
| [W2-N2-AC23](task-briefs/tuan-2.md#w2-n2-ac23) | Database và DTO | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03). | Retired |
| [W2-N2-AC24](task-briefs/tuan-2.md#w2-n2-ac24) | Database và DTO | API-08 | — | — | Chưa xác minh |
| [W2-N2-AC25](task-briefs/tuan-2.md#w2-n2-ac25) | Database và DTO | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05). | Retired |
| [W2-N2-AC26](task-briefs/tuan-2.md#w2-n2-ac26) | Vận hành và đối soát | API-08, FR-MANAGER | — | — | Chưa xác minh |
| [W2-N2-AC27](task-briefs/tuan-2.md#w2-n2-ac27) | Vận hành và đối soát | API-09 | — | — | Chưa xác minh |
| [W2-N2-AC28](task-briefs/tuan-2.md#w2-n2-ac28) | Vận hành và đối soát | API-09, DB-03, DB-04 | — | — | Chưa xác minh |
| [W2-N2-AC29](task-briefs/tuan-2.md#w2-n2-ac29) | Vận hành và đối soát | API-09, SEC-03, FR-MANAGER | — | — | Chưa xác minh |
| [W2-N2-AC30](task-briefs/tuan-2.md#w2-n2-ac30) | Vận hành và đối soát | DB-03, API-09 | — | — | Chưa xác minh |
| [W2-N2-AC31](task-briefs/tuan-2.md#w2-n2-ac31) | Báo cáo và webhook mismatch | API-09 | — | — | Chưa xác minh |
| [W2-N2-AC32](task-briefs/tuan-2.md#w2-n2-ac32) | Báo cáo và webhook mismatch | DB-03, API-09 | — | — | Chưa xác minh |
| [W2-N2-AC33](task-briefs/tuan-2.md#w2-n2-ac33) | Báo cáo và webhook mismatch | API-09 | — | — | Chưa xác minh |
| [W2-N2-AC34](task-briefs/tuan-2.md#w2-n2-ac34) | Báo cáo và webhook mismatch | API-09 | — | — | Chưa xác minh |
| [W2-N2-AC35](task-briefs/tuan-2.md#w2-n2-ac35) | Báo cáo và webhook mismatch | DB-04, API-09 | — | — | Chưa xác minh |
| [W2-N2-AC36](task-briefs/tuan-2.md#w2-n2-ac36) | Shared Zod | TECH-09, API-08, API-09, API-12 | — | — | Chưa xác minh |
| [W2-N2-AC37](task-briefs/tuan-2.md#w2-n2-ac37) | Performance tooling | DB-07, QA-06 | — | — | Chưa xác minh |

<a name="w2-n3-evidence"></a>

### W2-N3 — 62 AC đang áp dụng, 8 Retired

[W2-N3](task-briefs/tuan-2.md#w2-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01) | Credential và README | DB-02, SEC-09, QA-01 | — | — | Chưa xác minh |
| [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02) | Credential và README | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03) | Credential và README | REP-07 | — | — | Chưa xác minh |
| [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04) | Credential và README | DB-07, QA-06 | — | — | Chưa xác minh |
| [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05) | Schema và test credential | API-02, TECH-09 | — | — | Chưa xác minh |
| [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06) | Schema và test credential | API-03, TECH-09 | — | — | Chưa xác minh |
| [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07) | Schema và test credential | API-06, TECH-09 | — | — | Chưa xác minh |
| [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08) | Schema và test credential | DB-02, API-02, API-06, SEC-09 | — | — | Chưa xác minh |
| [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09) | Schema và test credential | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10) | Schema và test credential | — | — | Trùng ca booking tổng 0; nghiệm thu một lần tại AC49. Xem [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49). | Retired |
| [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11) | Schema và test credential | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12) | Schema và test credential | API-05 | — | — | Chưa xác minh |
| [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13) | Test giữ ghế và booking | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14) | Test giữ ghế và booking | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26). | Retired |
| [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15) | Test giữ ghế và booking | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16) | Test giữ ghế và booking | API-05, SEC-03 | — | — | Chưa xác minh |
| [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17) | Test giữ ghế và booking | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18) | Test giữ ghế và booking | API-02, DB-02 | — | — | Chưa xác minh |
| [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19) | Test giữ ghế và booking | API-03, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20) | Test giữ ghế và booking | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC58](task-briefs/tuan-2.md#w2-n3-ac58). | Retired |
| [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21) | Test giữ ghế và booking | DB-01, DB-02, TECH-08 | — | — | Chưa xác minh |
| [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22) | Migration, idempotency và unit test | DB-01, DB-02, DB-05, TECH-08 | — | — | Chưa xác minh |
| [W2-N3-AC23](task-briefs/tuan-2.md#w2-n3-ac23) | Migration, idempotency và unit test | DB-02 | — | — | Chưa xác minh |
| [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24) | Migration, idempotency và unit test | API-03, QA-01 | — | — | Chưa xác minh |
| [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25) | Migration, idempotency và unit test | API-02, QA-01 | — | — | Chưa xác minh |
| [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26) | Migration, idempotency và unit test | API-02, DB-05, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27) | Migration, idempotency và unit test | API-02, DB-05, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28) | Migration, idempotency và unit test | API-05, SEC-03, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29) | Migration, idempotency và unit test | API-03, DB-05, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30) | Migration, idempotency và unit test | API-06, DB-05, QA-02 | — | — | Chưa xác minh |
| [W2-N3-AC31](task-briefs/tuan-2.md#w2-n3-ac31) | Migration, idempotency và unit test | DB-02, QA-02 | — | — | Chưa xác minh |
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
| [W2-N3-AC44](task-briefs/tuan-2.md#w2-n3-ac44) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC45](task-briefs/tuan-2.md#w2-n3-ac45) | Đổi ghế, giá và checkout | API-02, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC46](task-briefs/tuan-2.md#w2-n3-ac46) | Đổi ghế, giá và checkout | API-02, SEC-06 | — | — | Chưa xác minh |
| [W2-N3-AC47](task-briefs/tuan-2.md#w2-n3-ac47) | Đổi ghế, giá và checkout | DB-02, API-02 | — | — | Chưa xác minh |
| [W2-N3-AC48](task-briefs/tuan-2.md#w2-n3-ac48) | Đổi ghế, giá và checkout | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49) | Đổi ghế, giá và checkout | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC50](task-briefs/tuan-2.md#w2-n3-ac50) | Đổi ghế, giá và checkout | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC51](task-briefs/tuan-2.md#w2-n3-ac51) | Đổi ghế, giá và checkout | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC52](task-briefs/tuan-2.md#w2-n3-ac52) | Checkout và soát vé | API-03, FR-GUEST, FR-CUSTOMER | — | — | Chưa xác minh |
| [W2-N3-AC53](task-briefs/tuan-2.md#w2-n3-ac53) | Checkout và soát vé | API-03, API-04, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC54](task-briefs/tuan-2.md#w2-n3-ac54) | Checkout và soát vé | API-04, DB-03 | — | — | Chưa xác minh |
| [W2-N3-AC55](task-briefs/tuan-2.md#w2-n3-ac55) | Checkout và soát vé | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC56](task-briefs/tuan-2.md#w2-n3-ac56) | Checkout và soát vé | API-03 | — | — | Chưa xác minh |
| [W2-N3-AC57](task-briefs/tuan-2.md#w2-n3-ac57) | Checkout và soát vé | API-06, SEC-03 | — | — | Chưa xác minh |
| [W2-N3-AC58](task-briefs/tuan-2.md#w2-n3-ac58) | Checkout và soát vé | API-06, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC59](task-briefs/tuan-2.md#w2-n3-ac59) | Đổi ghế và SeatMap | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC33](task-briefs/tuan-2.md#w2-n3-ac33). | Retired |
| [W2-N3-AC60](task-briefs/tuan-2.md#w2-n3-ac60) | Đổi ghế và SeatMap | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC34](task-briefs/tuan-2.md#w2-n3-ac34). | Retired |
| [W2-N3-AC61](task-briefs/tuan-2.md#w2-n3-ac61) | Đổi ghế và SeatMap | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42). | Retired |
| [W2-N3-AC62](task-briefs/tuan-2.md#w2-n3-ac62) | Đổi ghế và SeatMap | API-02, API-03, TECH-03, TECH-04, TECH-06 | — | — | Chưa xác minh |
| [W2-N3-AC63](task-briefs/tuan-2.md#w2-n3-ac63) | Đổi ghế và SeatMap | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC39](task-briefs/tuan-2.md#w2-n3-ac39). | Retired |
| [W2-N3-AC64](task-briefs/tuan-2.md#w2-n3-ac64) | Thanh toán, hủy và QR | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC65](task-briefs/tuan-2.md#w2-n3-ac65) | Thanh toán, hủy và QR | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11). | Retired |
| [W2-N3-AC66](task-briefs/tuan-2.md#w2-n3-ac66) | Thanh toán, hủy và QR | API-03, DB-05 | — | — | Chưa xác minh |
| [W2-N3-AC67](task-briefs/tuan-2.md#w2-n3-ac67) | Thanh toán, hủy và QR | API-05, SEC-03 | — | — | Chưa xác minh |
| [W2-N3-AC68](task-briefs/tuan-2.md#w2-n3-ac68) | Credential keyring | SEC-09, DB-02, API-05 | — | — | Chưa xác minh |
| [W2-N3-AC69](task-briefs/tuan-2.md#w2-n3-ac69) | Shared Zod | TECH-09, API-02, API-03, API-12 | — | — | Chưa xác minh |
| [W2-N3-AC70](task-briefs/tuan-2.md#w2-n3-ac70) | Outbox Booking | DB-02, DB-05, SEC-09, API-11 | — | — | Chưa xác minh |

<a name="w2-n4-evidence"></a>

### W2-N4 — 28 AC đang áp dụng, 7 Retired

[W2-N4](task-briefs/tuan-2.md#w2-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W2-N4-AC01](task-briefs/tuan-2.md#w2-n4-ac01) | README và retry | REP-07 | — | — | Chưa xác minh |
| [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02) | README và retry | DB-06, API-11 | — | — | Chưa xác minh |
| [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03) | README và retry | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W2-N4-AC19](task-briefs/tuan-2.md#w2-n4-ac19). | Retired |
| [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04) | Bằng chứng phía gửi (N4, Core mock) | API-04 | — | — | Chưa xác minh |
| [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05) | Bằng chứng phía gửi (N4, Core mock) | SEC-07 | — | — | Chưa xác minh |
| [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09) | Bằng chứng phía gửi (N4, Core mock) | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10) | Bằng chứng phía gửi (N4, Core mock) | API-03, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11) | Bằng chứng phía gửi (N4, Core mock) | DB-06, API-04 | — | — | Chưa xác minh |
| [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12) | Bằng chứng phía gửi (N4, Core mock) | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W2-N4-AC19](task-briefs/tuan-2.md#w2-n4-ac19). | Retired |
| [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13) | Giới hạn bằng chứng mock | — | — | Ghi chú phạm vi: mock Core chỉ chứng minh hành vi phía Payment. | Retired |
| [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14) | Giới hạn bằng chứng mock | — | — | Ghi chú phạm vi: không dùng 409 mock để kết luận booking/vé/email/doanh thu Core không đổi. | Retired |
| [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15) | Giới hạn bằng chứng mock | — | — | Bàn giao receiver thật cho W3-N3 phối hợp W3-N4; cả ca sai amount và reference thuộc W3-N3-AC11/AC19. Xem [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11). | Retired |
| [W2-N4-AC16](task-briefs/tuan-2.md#w2-n4-ac16) | Giới hạn bằng chứng mock | — | — | Bàn giao đối chiếu report thật trước/sau cho N2 tuần 3. Xem [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04). | Retired |
| [W2-N4-AC17](task-briefs/tuan-2.md#w2-n4-ac17) | Payment và Notification | DB-02, API-03, API-04 | — | — | Chưa xác minh |
| [W2-N4-AC18](task-briefs/tuan-2.md#w2-n4-ac18) | Payment và Notification | SEC-07 | — | — | Chưa xác minh |
| [W2-N4-AC19](task-briefs/tuan-2.md#w2-n4-ac19) | Payment và Notification | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC20](task-briefs/tuan-2.md#w2-n4-ac20) | Payment và Notification | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21) | Payment và Notification | API-11, TECH-11 | — | — | Chưa xác minh |
| [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22) | Xác thực và test | SEC-07, SEC-06, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23) | Xác thực và test | SEC-07, QA-01, QA-02, API-03, API-11, DB-02 | — | — | Chưa xác minh |
| [W2-N4-AC24](task-briefs/tuan-2.md#w2-n4-ac24) | Retry và event | DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC25](task-briefs/tuan-2.md#w2-n4-ac25) | Retry và event | DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC26](task-briefs/tuan-2.md#w2-n4-ac26) | Retry và event | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC27](task-briefs/tuan-2.md#w2-n4-ac27) | Retry và event | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04). | Retired |
| [W2-N4-AC28](task-briefs/tuan-2.md#w2-n4-ac28) | Retry và event | API-11, DB-09 | — | — | Chưa xác minh |
| [W2-N4-AC29](task-briefs/tuan-2.md#w2-n4-ac29) | Tích hợp sender/receiver (N4 + N3) | API-11 | — | — | Chưa xác minh |
| [W2-N4-AC30](task-briefs/tuan-2.md#w2-n4-ac30) | Webhook, refund và inbox | API-04, SEC-07 | — | — | Chưa xác minh |
| [W2-N4-AC31](task-briefs/tuan-2.md#w2-n4-ac31) | Webhook, refund và inbox | API-04, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC32](task-briefs/tuan-2.md#w2-n4-ac32) | Webhook, refund và inbox | API-11, DB-06 | — | — | Chưa xác minh |
| [W2-N4-AC33](task-briefs/tuan-2.md#w2-n4-ac33) | Bảo mật, retry và email | API-11, DB-09 | — | — | Chưa xác minh |
| [W2-N4-AC34](task-briefs/tuan-2.md#w2-n4-ac34) | Shared Zod | TECH-09, API-04, API-11, API-12 | — | — | Chưa xác minh |
| [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35) | Outbox Payment/Notification | DB-06, API-04, API-11, SEC-09 | — | — | Chưa xác minh |

<a name="w2-n5-evidence"></a>

### W2-N5 — 41 AC đang áp dụng, 3 Retired, 5 Moved

[W2-N5](task-briefs/tuan-2.md#w2-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01) | Generator và công cụ đo | — | — | Generator/Redocly, keyring/outbox chia theo owner; N5 giữ seed/CI. Xem [W2-N1-AC32](task-briefs/tuan-2.md#w2-n1-ac32), [W2-N1-AC33](task-briefs/tuan-2.md#w2-n1-ac33), [W2-N3-AC68](task-briefs/tuan-2.md#w2-n3-ac68), [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35), [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48). | Moved |
| [W2-N5-AC02](task-briefs/tuan-2.md#w2-n5-ac02) | Generator và công cụ đo | — | — | Script API chuyển N2; công cụ web vẫn N5. Xem [W2-N2-AC37](task-briefs/tuan-2.md#w2-n2-ac37), [W2-N5-AC49](task-briefs/tuan-2.md#w2-n5-ac49). | Moved |
| [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03) | Generator và công cụ đo | REP-01 | — | — | Chưa xác minh |
| [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04) | Schema, mock và keyring | API-12, SEC-05 | — | — | Chưa xác minh |
| [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05) | Schema, mock và keyring | API-12 | — | — | Chưa xác minh |
| [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06) | Schema, mock và keyring | — | — | Generator N1, shared Zod theo module N1–N4. Xem [W2-N1-AC32](task-briefs/tuan-2.md#w2-n1-ac32), [W2-N1-AC34](task-briefs/tuan-2.md#w2-n1-ac34), [W2-N2-AC36](task-briefs/tuan-2.md#w2-n2-ac36), [W2-N3-AC69](task-briefs/tuan-2.md#w2-n3-ac69), [W2-N4-AC34](task-briefs/tuan-2.md#w2-n4-ac34). | Moved |
| [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07) | Schema, mock và keyring | — | — | N1 Redocly/drift, N5 CI. Xem [W2-N1-AC33](task-briefs/tuan-2.md#w2-n1-ac33), [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48). | Moved |
| [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08) | Schema, mock và keyring | — | — | N3 keyring, outbox do owner module. Xem [W2-N1-AC35](task-briefs/tuan-2.md#w2-n1-ac35), [W2-N3-AC68](task-briefs/tuan-2.md#w2-n3-ac68), [W2-N3-AC70](task-briefs/tuan-2.md#w2-n3-ac70), [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35). | Moved |
| [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09) | Schema, mock và keyring | DB-01, SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10) | Schema, mock và keyring | SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11) | Schema, mock và keyring | TECH-11, DB-01 | — | — | Chưa xác minh |
| [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12) | Clone sạch và CI | TECH-01, QA-01 | — | — | Chưa xác minh |
| [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13) | Clone sạch và CI | QA-02 | — | — | Chưa xác minh |
| [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14) | Clone sạch và CI | QA-02 | — | — | Chưa xác minh |
| [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15) | Clone sạch và CI | SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16) | Clone sạch và CI | SEC-09 | — | — | Chưa xác minh |
| [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17) | Stack FE và test framework | TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, QA-06 | — | — | Chưa xác minh |
| [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18) | Stack FE và test framework | TECH-03, TECH-05 | — | — | Chưa xác minh |
| [W2-N5-AC19](task-briefs/tuan-2.md#w2-n5-ac19) | Stack FE và test framework | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N1-AC32](task-briefs/tuan-2.md#w2-n1-ac32). | Retired |
| [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20) | Stack FE và test framework | QA-01, QA-02, QA-03, QA-04 | — | — | Chưa xác minh |
| [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21) | Compose và vận hành | TECH-11, DB-01, SEC-06, SEC-09, REP-07, TECH-07, TECH-08 | — | — | Chưa xác minh |
| [W2-N5-AC22](task-briefs/tuan-2.md#w2-n5-ac22) | Mốc UI T2 (mock/fixture) | API-10, FR-ADMIN, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23) | Mốc UI T2 (mock/fixture) | API-10, DB-09, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24) | Mốc UI T2 (mock/fixture) | API-06, FR-STAFF, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC25](task-briefs/tuan-2.md#w2-n5-ac25) | Mốc UI T2 (mock/fixture) | QA-03, QA-07 | — | — | Chưa xác minh |
| [W2-N5-AC26](task-briefs/tuan-2.md#w2-n5-ac26) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC27](task-briefs/tuan-2.md#w2-n5-ac27) | Mốc UI T2 (mock/fixture) | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N5-AC42](task-briefs/tuan-2.md#w2-n5-ac42). | Retired |
| [W2-N5-AC28](task-briefs/tuan-2.md#w2-n5-ac28) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC29](task-briefs/tuan-2.md#w2-n5-ac29) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC30](task-briefs/tuan-2.md#w2-n5-ac30) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC32](task-briefs/tuan-2.md#w2-n5-ac32) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC33](task-briefs/tuan-2.md#w2-n5-ac33) | Mốc UI T2 (mock/fixture) | QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34) | Mốc UI T2 (mock/fixture) | API-06, QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35) | Mốc UI T2 (mock/fixture) | QA-03 | — | — | Chưa xác minh |
| [W2-N5-AC36](task-briefs/tuan-2.md#w2-n5-ac36) | E2E và responsive | QA-07 | — | — | Chưa xác minh |
| [W2-N5-AC37](task-briefs/tuan-2.md#w2-n5-ac37) | E2E và responsive | API-02, QA-07 | — | — | Chưa xác minh |
| [W2-N5-AC38](task-briefs/tuan-2.md#w2-n5-ac38) | Nghiệm thu UI theo nghiệp vụ | API-03, FR-GUEST, FR-CUSTOMER | — | — | Chưa xác minh |
| [W2-N5-AC39](task-briefs/tuan-2.md#w2-n5-ac39) | Nghiệm thu UI theo nghiệp vụ | API-03 | — | — | Chưa xác minh |
| [W2-N5-AC40](task-briefs/tuan-2.md#w2-n5-ac40) | Nghiệm thu UI theo nghiệp vụ | API-03 | — | — | Chưa xác minh |
| [W2-N5-AC41](task-briefs/tuan-2.md#w2-n5-ac41) | Nghiệm thu UI theo nghiệp vụ | API-05 | — | — | Chưa xác minh |
| [W2-N5-AC42](task-briefs/tuan-2.md#w2-n5-ac42) | Nghiệm thu UI theo nghiệp vụ | TECH-03, API-02 | — | — | Chưa xác minh |
| [W2-N5-AC43](task-briefs/tuan-2.md#w2-n5-ac43) | Nghiệm thu UI theo nghiệp vụ | API-02 | — | — | Chưa xác minh |
| [W2-N5-AC44](task-briefs/tuan-2.md#w2-n5-ac44) | Nghiệm thu UI theo nghiệp vụ | API-02 | — | — | Chưa xác minh |
| [W2-N5-AC45](task-briefs/tuan-2.md#w2-n5-ac45) | Nghiệm thu UI theo nghiệp vụ | API-02 | — | — | Chưa xác minh |
| [W2-N5-AC46](task-briefs/tuan-2.md#w2-n5-ac46) | Nghiệm thu UI theo nghiệp vụ | API-02 | — | — | Chưa xác minh |
| [W2-N5-AC47](task-briefs/tuan-2.md#w2-n5-ac47) | Nghiệm thu UI theo nghiệp vụ | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N5-AC30](task-briefs/tuan-2.md#w2-n5-ac30). | Retired |
| [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48) | CI integration | TECH-09, API-12, TECH-11, QA-05 | — | — | Chưa xác minh |
| [W2-N5-AC49](task-briefs/tuan-2.md#w2-n5-ac49) | Web performance tooling | QA-06, REP-02 | — | — | Chưa xác minh |

<a name="w3-n1-evidence"></a>

### W3-N1 — 25 AC đang áp dụng, 1 Retired

[W3-N1](task-briefs/tuan-3.md#w3-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01) | Email, refresh và logout | API-10, SEC-02, SEC-05 | — | — | Chưa xác minh |
| [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02) | Email, refresh và logout | SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03) | Email, refresh và logout | SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04) | Email, refresh và logout | SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05) | Email, refresh và logout | SEC-01, SEC-02 | — | — | Chưa xác minh |
| [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06) | Email, refresh và logout | SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07) | Email, refresh và logout | SEC-03 | — | — | Chưa xác minh |
| [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08) | Luồng tài khoản và quyền | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26). | Retired |
| [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09) | Luồng tài khoản và quyền | SEC-03, API-03 | — | — | Chưa xác minh |
| [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10) | Luồng tài khoản và quyền | API-06, SEC-03, FR-STAFF | — | — | Chưa xác minh |
| [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11) | Luồng tài khoản và quyền | API-10, API-05, SEC-02, SEC-03, FR-CUSTOMER, QA-07 | — | — | Chưa xác minh |
| [W3-N1-AC12](task-briefs/tuan-3.md#w3-n1-ac12) | Luồng tài khoản và quyền | SEC-05 | — | — | Chưa xác minh |
| [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15) | Kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16) | Kích hoạt nhân viên | API-10, SEC-08 | — | — | Chưa xác minh |
| [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17) | Bảng ca bảo mật | SEC-01, SEC-02, SEC-03, SEC-05 | — | — | Chưa xác minh |
| [W3-N1-AC18](task-briefs/tuan-3.md#w3-n1-ac18) | Bảng ca bảo mật | QA-02 | — | — | Chưa xác minh |
| [W3-N1-AC19](task-briefs/tuan-3.md#w3-n1-ac19) | Bảng ca bảo mật | SEC-08, SEC-09 | — | — | Chưa xác minh |
| [W3-N1-AC20](task-briefs/tuan-3.md#w3-n1-ac20) | Bảng ca bảo mật | REP-07 | — | — | Chưa xác minh |
| [W3-N1-AC21](task-briefs/tuan-3.md#w3-n1-ac21) | Hồi quy Auth và phân quyền | SEC-01, QA-02 | — | — | Chưa xác minh |
| [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22) | Hồi quy Auth và phân quyền | SEC-02, SEC-03, SEC-05, SEC-08, SEC-09 | — | — | Chưa xác minh |
| [W3-N1-AC23](task-briefs/tuan-3.md#w3-n1-ac23) | Hồi quy Auth và phân quyền | API-10, DB-09 | — | — | Chưa xác minh |
| [W3-N1-AC24](task-briefs/tuan-3.md#w3-n1-ac24) | Hồi quy Auth và phân quyền | SEC-03, API-06 | — | — | Chưa xác minh |
| [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25) | Auth E2E | API-10, DB-09, QA-04, FR-CUSTOMER | — | — | Chưa xác minh |
| [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26) | Auth E2E | API-10, SEC-03, QA-04, FR-ADMIN, FR-STAFF | — | — | Chưa xác minh |

<a name="w3-n2-evidence"></a>

### W3-N2 — 16 AC đang áp dụng, 2 Retired

[W3-N2](task-briefs/tuan-3.md#w3-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01) | Baseline API danh sách | DB-07, QA-06 | — | — | Chưa xác minh |
| [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02) | Báo cáo và webhook mismatch | API-09, DB-03 | — | — | Chưa xác minh |
| [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03) | Báo cáo và webhook mismatch | DB-08, API-08 | — | — | Chưa xác minh |
| [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04) | Báo cáo và webhook mismatch | API-09, DB-03, API-04 | — | — | Chưa xác minh |
| [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05) | Review UI | API-01, API-08, API-09, TECH-04 | — | — | Chưa xác minh |
| [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06) | Đo lại API danh sách | QA-06, DB-07, REP-06 | — | — | Chưa xác minh |
| [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07) | Database và DTO | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03). | Retired |
| [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08) | Database và DTO | API-08 | — | — | Chưa xác minh |
| [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09) | Database và DTO | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05). | Retired |
| [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10) | Đối soát và minh chứng | DB-03, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11) | Đối soát và minh chứng | API-09, SEC-03 | — | — | Chưa xác minh |
| [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12) | Đối soát và minh chứng | QA-06, DB-07 | — | — | Chưa xác minh |
| [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13) | ERD, truy vấn và báo cáo | REP-03, REP-06 | — | — | Chưa xác minh |
| [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14) | ERD, truy vấn và báo cáo | SEC-04, DB-07, QA-06 | — | — | Chưa xác minh |
| [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15) | ERD, truy vấn và báo cáo | DB-08, API-08, DB-04 | — | — | Chưa xác minh |
| [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16) | ERD, truy vấn và báo cáo | DB-03, DB-04, API-09 | — | — | Chưa xác minh |
| [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17) | Admin E2E | API-08, API-09, QA-04, FR-ADMIN | — | — | Chưa xác minh |
| [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18) | Operations E2E | API-06, API-08, QA-04, FR-STAFF, FR-MANAGER | — | — | Chưa xác minh |

<a name="w3-n3-evidence"></a>

### W3-N3 — 57 AC đang áp dụng, 6 Retired

[W3-N3](task-briefs/tuan-3.md#w3-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01) | Baseline API ghế | DB-07, QA-06 | — | — | Chưa xác minh |
| [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02) | Schema và credential | API-02, API-03, API-06, TECH-09 | — | — | Chưa xác minh |
| [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03) | Schema và credential | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04) | Schema và credential | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05) | Schema và credential | DB-02, API-02 | — | — | Chưa xác minh |
| [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06) | Schema và credential | API-05, DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07) | Schema và credential | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC08](task-briefs/tuan-3.md#w3-n3-ac08) | Schema và credential | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W2-N3-AC64](task-briefs/tuan-2.md#w2-n3-ac64). | Retired |
| [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09) | Schema và credential | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W2-N3-AC65](task-briefs/tuan-2.md#w2-n3-ac65). | Retired |
| [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10) | Schema và credential | API-05 | — | — | Chưa xác minh |
| [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, DB-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, DB-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, QA-02 | — | — | Chưa xác minh |
| [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14) | Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi) | API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15) | Thanh toán, hủy và QR | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16) | Thanh toán, hủy và QR | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17) | Thanh toán, hủy và QR | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18) | Thanh toán, hủy và QR | DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19) | Thanh toán, hủy và QR | DB-02, API-04, DB-06 | — | — | Chưa xác minh |
| [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20) | Thanh toán, hủy và QR | API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21) | Thanh toán, hủy và QR | API-03, API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N3-AC22](task-briefs/tuan-3.md#w3-n3-ac22) | Thanh toán, hủy và QR | API-03 | — | — | Chưa xác minh |
| [W3-N3-AC23](task-briefs/tuan-3.md#w3-n3-ac23) | Thanh toán, hủy và QR | API-07 | — | — | Chưa xác minh |
| [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24) | Thanh toán, hủy và QR | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25) | Thanh toán, hủy và QR | API-06, SEC-03, FR-STAFF | — | — | Chưa xác minh |
| [W3-N3-AC26](task-briefs/tuan-3.md#w3-n3-ac26) | Thanh toán, hủy và QR | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC27](task-briefs/tuan-3.md#w3-n3-ac27) | Thanh toán, hủy và QR | API-06, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC28](task-briefs/tuan-3.md#w3-n3-ac28) | Đo lại API ghế | QA-06, DB-07 | — | — | Chưa xác minh |
| [W3-N3-AC29](task-briefs/tuan-3.md#w3-n3-ac29) | Đo lại API ghế | QA-06 | — | — | Chưa xác minh |
| [W3-N3-AC30](task-briefs/tuan-3.md#w3-n3-ac30) | Schema và credential | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02). | Retired |
| [W3-N3-AC31](task-briefs/tuan-3.md#w3-n3-ac31) | Schema và credential | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32) | Schema và credential | DB-02, SEC-09 | — | — | Chưa xác minh |
| [W3-N3-AC33](task-briefs/tuan-3.md#w3-n3-ac33) | Schema và credential | DB-02, API-02 | — | — | Chưa xác minh |
| [W3-N3-AC34](task-briefs/tuan-3.md#w3-n3-ac34) | Schema và credential | API-05, DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC35](task-briefs/tuan-3.md#w3-n3-ac35) | Schema và credential | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N3-AC46](task-briefs/tuan-3.md#w3-n3-ac46). | Retired |
| [W3-N3-AC36](task-briefs/tuan-3.md#w3-n3-ac36) | Schema và credential | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N3-AC48](task-briefs/tuan-3.md#w3-n3-ac48). | Retired |
| [W3-N3-AC37](task-briefs/tuan-3.md#w3-n3-ac37) | Schema và credential | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N3-AC50](task-briefs/tuan-3.md#w3-n3-ac50). | Retired |
| [W3-N3-AC38](task-briefs/tuan-3.md#w3-n3-ac38) | Schema và credential | API-05 | — | — | Chưa xác minh |
| [W3-N3-AC39](task-briefs/tuan-3.md#w3-n3-ac39) | Minh chứng giao dịch | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC40](task-briefs/tuan-3.md#w3-n3-ac40) | Minh chứng giao dịch | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41) | Minh chứng giao dịch | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC42](task-briefs/tuan-3.md#w3-n3-ac42) | Minh chứng giao dịch | API-03, API-04, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC43](task-briefs/tuan-3.md#w3-n3-ac43) | Minh chứng giao dịch | API-03, API-06, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC44](task-briefs/tuan-3.md#w3-n3-ac44) | Minh chứng giao dịch | API-06, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC45](task-briefs/tuan-3.md#w3-n3-ac45) | Minh chứng giao dịch | QA-06, DB-07 | — | — | Chưa xác minh |
| [W3-N3-AC46](task-briefs/tuan-3.md#w3-n3-ac46) | Hồi quy booking và thanh toán | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC47](task-briefs/tuan-3.md#w3-n3-ac47) | Hồi quy booking và thanh toán | API-02 | — | — | Chưa xác minh |
| [W3-N3-AC48](task-briefs/tuan-3.md#w3-n3-ac48) | Hồi quy booking và thanh toán | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC49](task-briefs/tuan-3.md#w3-n3-ac49) | Hồi quy booking và thanh toán | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC50](task-briefs/tuan-3.md#w3-n3-ac50) | Hồi quy booking và thanh toán | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC51](task-briefs/tuan-3.md#w3-n3-ac51) | Hồi quy booking và thanh toán | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC52](task-briefs/tuan-3.md#w3-n3-ac52) | Hồi quy booking và thanh toán | DB-02 | — | — | Chưa xác minh |
| [W3-N3-AC53](task-briefs/tuan-3.md#w3-n3-ac53) | Hồi quy booking và thanh toán | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC54](task-briefs/tuan-3.md#w3-n3-ac54) | Hồi quy booking và thanh toán | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC55](task-briefs/tuan-3.md#w3-n3-ac55) | Hồi quy booking và thanh toán | API-02, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC56](task-briefs/tuan-3.md#w3-n3-ac56) | Hồi quy booking và thanh toán | API-02, API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC57](task-briefs/tuan-3.md#w3-n3-ac57) | Hồi quy booking và thanh toán | API-02 | — | — | Chưa xác minh |
| [W3-N3-AC58](task-briefs/tuan-3.md#w3-n3-ac58) | Hồi quy booking và thanh toán | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC59](task-briefs/tuan-3.md#w3-n3-ac59) | Hồi quy booking và thanh toán | API-03, API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N3-AC60](task-briefs/tuan-3.md#w3-n3-ac60) | Hủy, check-in và chống giữ ảo | API-07 | — | — | Chưa xác minh |
| [W3-N3-AC61](task-briefs/tuan-3.md#w3-n3-ac61) | Hủy, check-in và chống giữ ảo | API-06 | — | — | Chưa xác minh |
| [W3-N3-AC62](task-briefs/tuan-3.md#w3-n3-ac62) | Hủy, check-in và chống giữ ảo | API-03, API-06, DB-05 | — | — | Chưa xác minh |
| [W3-N3-AC63](task-briefs/tuan-3.md#w3-n3-ac63) | Hủy, check-in và chống giữ ảo | API-02, SEC-06 | — | — | Chưa xác minh |

<a name="w3-n4-evidence"></a>

### W3-N4 — 36 AC đang áp dụng, 1 Retired

[W3-N4](task-briefs/tuan-3.md#w3-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01) | Review số đo SOA | REP-02, QA-06 | — | — | Chưa xác minh |
| [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02) | Tích hợp sender/receiver (N4 + N3) | API-04 | — | — | Chưa xác minh |
| [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03) | Tích hợp sender/receiver (N4 + N3) | API-04, SEC-07 | — | — | Chưa xác minh |
| [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04) | Tích hợp sender/receiver (N4 + N3) | API-04 | — | — | Chưa xác minh |
| [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05) | Tích hợp sender/receiver (N4 + N3) | API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06) | Tích hợp sender/receiver (N4 + N3) | API-04, DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07) | Tích hợp sender/receiver (N4 + N3) | API-04, DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC08](task-briefs/tuan-3.md#w3-n4-ac08) | Tích hợp sender/receiver (N4 + N3) | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16). | Retired |
| [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09) | Webhook, refund và inbox | DB-03, API-04 | — | — | Chưa xác minh |
| [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10) | Bảo mật, retry và email | API-04, SEC-07, DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11) | Bảo mật, retry và email | TECH-11, SEC-04 | — | — | Chưa xác minh |
| [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12) | Review giao diện thanh toán | API-03 | — | — | Chưa xác minh |
| [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13) | Hồi quy mismatch liên dịch vụ | API-04, DB-03, DB-05 | — | — | Chưa xác minh |
| [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14) | Hồi quy mismatch liên dịch vụ | API-09, DB-03 | — | — | Chưa xác minh |
| [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15) | Hồi quy mismatch liên dịch vụ | API-04, DB-03, DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16) | Hồi quy mismatch liên dịch vụ | API-03, DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC17](task-briefs/tuan-3.md#w3-n4-ac17) | Hồi quy mismatch liên dịch vụ | API-11 | — | — | Chưa xác minh |
| [W3-N4-AC18](task-briefs/tuan-3.md#w3-n4-ac18) | Minh chứng retry và email | API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N4-AC19](task-briefs/tuan-3.md#w3-n4-ac19) | Minh chứng retry và email | SEC-07 | — | — | Chưa xác minh |
| [W3-N4-AC20](task-briefs/tuan-3.md#w3-n4-ac20) | Minh chứng retry và email | DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC21](task-briefs/tuan-3.md#w3-n4-ac21) | Minh chứng retry và email | DB-06, API-11 | — | — | Chưa xác minh |
| [W3-N4-AC22](task-briefs/tuan-3.md#w3-n4-ac22) | Minh chứng retry và email | API-11 | — | — | Chưa xác minh |
| [W3-N4-AC23](task-briefs/tuan-3.md#w3-n4-ac23) | Minh chứng retry và email | TECH-11, API-11 | — | — | Chưa xác minh |
| [W3-N4-AC24](task-briefs/tuan-3.md#w3-n4-ac24) | Bảo mật liên dịch vụ | SEC-07 | — | — | Chưa xác minh |
| [W3-N4-AC25](task-briefs/tuan-3.md#w3-n4-ac25) | Bảo mật liên dịch vụ | SEC-07 | — | — | Chưa xác minh |
| [W3-N4-AC26](task-briefs/tuan-3.md#w3-n4-ac26) | Bảo mật liên dịch vụ | SEC-07 | — | — | Chưa xác minh |
| [W3-N4-AC27](task-briefs/tuan-3.md#w3-n4-ac27) | Bảo mật liên dịch vụ | SEC-07, API-04 | — | — | Chưa xác minh |
| [W3-N4-AC28](task-briefs/tuan-3.md#w3-n4-ac28) | Bảo mật liên dịch vụ | SEC-06 | — | — | Chưa xác minh |
| [W3-N4-AC29](task-briefs/tuan-3.md#w3-n4-ac29) | Bảo mật liên dịch vụ | API-04, DB-03 | — | — | Chưa xác minh |
| [W3-N4-AC30](task-briefs/tuan-3.md#w3-n4-ac30) | Bảo mật liên dịch vụ | DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC31](task-briefs/tuan-3.md#w3-n4-ac31) | Bảo mật liên dịch vụ | DB-06 | — | — | Chưa xác minh |
| [W3-N4-AC32](task-briefs/tuan-3.md#w3-n4-ac32) | Bảo mật liên dịch vụ | API-03, DB-05 | — | — | Chưa xác minh |
| [W3-N4-AC33](task-briefs/tuan-3.md#w3-n4-ac33) | Bảo mật liên dịch vụ | TECH-11, SEC-09 | — | — | Chưa xác minh |
| [W3-N4-AC34](task-briefs/tuan-3.md#w3-n4-ac34) | Bảo mật liên dịch vụ | API-11, DB-09 | — | — | Chưa xác minh |
| [W3-N4-AC35](task-briefs/tuan-3.md#w3-n4-ac35) | Bảo mật liên dịch vụ | REP-06 | — | — | Chưa xác minh |
| [W3-N4-AC36](task-briefs/tuan-3.md#w3-n4-ac36) | Guest E2E | API-02, API-03, API-05, QA-04, FR-GUEST | — | — | Chưa xác minh |
| [W3-N4-AC37](task-briefs/tuan-3.md#w3-n4-ac37) | Deploy Payment/Notification | TECH-11, API-04, API-11, DB-06 | — | — | Chưa xác minh |

<a name="w3-n5-evidence"></a>

### W3-N5 — 63 AC đang áp dụng, 6 Retired, 4 Moved

[W3-N5](task-briefs/tuan-3.md#w3-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|---|
| [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01) | Baseline hiệu năng web | QA-06, REP-02 | — | — | Chưa xác minh |
| [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02) | Baseline hiệu năng web | QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03) | Baseline hiệu năng web | QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04) | Baseline hiệu năng web | REP-01 | — | — | Chưa xác minh |
| [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05) | Nền tảng và CI | TECH-09, SEC-09, DB-01 | — | — | Chưa xác minh |
| [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06) | Nền tảng và CI | TECH-09, API-12 | — | — | Chưa xác minh |
| [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07) | Nền tảng và CI | SEC-09, DB-02 | — | — | Chưa xác minh |
| [W3-N5-AC08](task-briefs/tuan-3.md#w3-n5-ac08) | E2E và responsive | — | — | Trùng gate 5 luồng E2E, nghiệm thu tại [W3-N5-AC61](task-briefs/tuan-3.md#w3-n5-ac61). | Retired |
| [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09) | E2E và responsive | QA-07, TECH-02, REP-02 | — | — | Chưa xác minh |
| [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10) | Nghiệm thu UI theo nghiệp vụ | FR-GUEST, FR-CUSTOMER, FR-STAFF, FR-MANAGER, FR-ADMIN, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11) | Nghiệm thu UI theo nghiệp vụ | API-03 | — | — | Chưa xác minh |
| [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12) | Nghiệm thu UI theo nghiệp vụ | API-10, DB-09, FR-ADMIN | — | — | Chưa xác minh |
| [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13) | Nghiệm thu UI theo nghiệp vụ | API-07, FR-ADMIN | — | — | Chưa xác minh |
| [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14) | Nghiệm thu UI theo nghiệp vụ | API-09, TECH-04 | — | — | Chưa xác minh |
| [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15) | Mốc UI T3 (API thật) | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16) | Mốc UI T3 (API thật) | API-10, DB-09, FR-ADMIN, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17) | Mốc UI T3 (API thật) | API-10, DB-09, QA-07 | — | — | Chưa xác minh |
| [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20) | Mốc UI T3 (API thật) | API-06, SEC-03, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22) | Mốc UI T3 (API thật) | API-06, FR-STAFF | — | — | Chưa xác minh |
| [W3-N5-AC23](task-briefs/tuan-3.md#w3-n5-ac23) | Mốc UI T3 (API thật) | — | — | N2 viết E2E camera, N5 kiểm nghiệm UI camera. Xem [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18), [W3-N5-AC67](task-briefs/tuan-3.md#w3-n5-ac67). | Moved |
| [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24) | Mốc UI T3 (API thật) | — | — | N2 viết assertion check-in DB thật. Xem [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18). | Moved |
| [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25) | Mốc UI T3 (API thật) | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC26](task-briefs/tuan-3.md#w3-n5-ac26) | Mốc UI T3 (API thật) | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27) | Logout UI | SEC-02, API-10 | — | — | Chưa xác minh |
| [W3-N5-AC28](task-briefs/tuan-3.md#w3-n5-ac28) | Logout UI | SEC-02 | — | — | Chưa xác minh |
| [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29) | Component test và E2E | QA-03 | — | — | Chưa xác minh |
| [W3-N5-AC30](task-briefs/tuan-3.md#w3-n5-ac30) | Component test và E2E | QA-01, TECH-06 | — | — | Chưa xác minh |
| [W3-N5-AC31](task-briefs/tuan-3.md#w3-n5-ac31) | Component test và E2E | — | — | Trùng hoặc bị bao trọn bởi AC cụ thể hơn. Xem [W3-N5-AC61](task-briefs/tuan-3.md#w3-n5-ac61). | Retired |
| [W3-N5-AC32](task-briefs/tuan-3.md#w3-n5-ac32) | Component test và E2E | QA-07 | — | — | Chưa xác minh |
| [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33) | Component test và E2E | REP-04 | — | — | Chưa xác minh |
| [W3-N5-AC34](task-briefs/tuan-3.md#w3-n5-ac34) | Số đo và báo cáo | QA-06, REP-02, REP-06 | — | — | Chưa xác minh |
| [W3-N5-AC35](task-briefs/tuan-3.md#w3-n5-ac35) | Số đo và báo cáo | QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC36](task-briefs/tuan-3.md#w3-n5-ac36) | Số đo và báo cáo | REP-02, REP-06 | — | — | Chưa xác minh |
| [W3-N5-AC37](task-briefs/tuan-3.md#w3-n5-ac37) | Số đo và báo cáo | REP-01 | — | — | Chưa xác minh |
| [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38) | Contract, secret và README | TECH-09, API-12, SEC-09, DB-01 | — | — | Chưa xác minh |
| [W3-N5-AC39](task-briefs/tuan-3.md#w3-n5-ac39) | Contract, secret và README | API-12, SEC-09 | — | — | Chưa xác minh |
| [W3-N5-AC40](task-briefs/tuan-3.md#w3-n5-ac40) | Contract, secret và README | REP-07 | — | — | Chưa xác minh |
| [W3-N5-AC41](task-briefs/tuan-3.md#w3-n5-ac41) | Contract, secret và README | REP-01 | — | — | Chưa xác minh |
| [W3-N5-AC42](task-briefs/tuan-3.md#w3-n5-ac42) | CI và bài nộp | TECH-11 | — | — | Chưa xác minh |
| [W3-N5-AC43](task-briefs/tuan-3.md#w3-n5-ac43) | CI và bài nộp | QA-05 | — | — | Chưa xác minh |
| [W3-N5-AC44](task-briefs/tuan-3.md#w3-n5-ac44) | CI và bài nộp | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N5-AC57](task-briefs/tuan-3.md#w3-n5-ac57). | Retired |
| [W3-N5-AC45](task-briefs/tuan-3.md#w3-n5-ac45) | CI và bài nộp | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC46](task-briefs/tuan-3.md#w3-n5-ac46) | CI và bài nộp | REP-07, TECH-11 | — | — | Chưa xác minh |
| [W3-N5-AC47](task-briefs/tuan-3.md#w3-n5-ac47) | CI và bài nộp | REP-07, TECH-11 | — | — | Chưa xác minh |
| [W3-N5-AC48](task-briefs/tuan-3.md#w3-n5-ac48) | CI và bài nộp | REP-07 | — | — | Chưa xác minh |
| [W3-N5-AC49](task-briefs/tuan-3.md#w3-n5-ac49) | CI và bài nộp | — | — | Đầu ra này không còn thuộc phạm vi giao việc 3 tuần. | Retired |
| [W3-N5-AC50](task-briefs/tuan-3.md#w3-n5-ac50) | CI và bài nộp | — | — | Đầu ra này không còn thuộc phạm vi giao việc 3 tuần. | Retired |
| [W3-N5-AC51](task-briefs/tuan-3.md#w3-n5-ac51) | Ngưỡng kiểm thử và hiệu năng | QA-01, QA-02, QA-03, QA-04, QA-05 | — | — | Chưa xác minh |
| [W3-N5-AC52](task-briefs/tuan-3.md#w3-n5-ac52) | Ngưỡng kiểm thử và hiệu năng | — | — | Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N5-AC43](task-briefs/tuan-3.md#w3-n5-ac43). | Retired |
| [W3-N5-AC53](task-briefs/tuan-3.md#w3-n5-ac53) | Ngưỡng kiểm thử và hiệu năng | SEC-09 | — | — | Chưa xác minh |
| [W3-N5-AC54](task-briefs/tuan-3.md#w3-n5-ac54) | Ngưỡng kiểm thử và hiệu năng | SEC-06 | — | — | Chưa xác minh |
| [W3-N5-AC55](task-briefs/tuan-3.md#w3-n5-ac55) | Ngưỡng kiểm thử và hiệu năng | SEC-06 | — | — | Chưa xác minh |
| [W3-N5-AC56](task-briefs/tuan-3.md#w3-n5-ac56) | Ngưỡng kiểm thử và hiệu năng | QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC57](task-briefs/tuan-3.md#w3-n5-ac57) | Ngưỡng kiểm thử và hiệu năng | QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC58](task-briefs/tuan-3.md#w3-n5-ac58) | Ngưỡng kiểm thử và hiệu năng | QA-06, TECH-03 | — | — | Chưa xác minh |
| [W3-N5-AC59](task-briefs/tuan-3.md#w3-n5-ac59) | Ngưỡng kiểm thử và hiệu năng | REP-02, QA-06 | — | — | Chưa xác minh |
| [W3-N5-AC60](task-briefs/tuan-3.md#w3-n5-ac60) | Ngưỡng kiểm thử và hiệu năng | QA-07 | — | — | Chưa xác minh |
| [W3-N5-AC61](task-briefs/tuan-3.md#w3-n5-ac61) | E2E và phát hành | QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC62](task-briefs/tuan-3.md#w3-n5-ac62) | E2E và phát hành | API-02, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC63](task-briefs/tuan-3.md#w3-n5-ac63) | E2E và phát hành | API-03, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC64](task-briefs/tuan-3.md#w3-n5-ac64) | E2E và phát hành | API-03, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC65](task-briefs/tuan-3.md#w3-n5-ac65) | E2E và phát hành | — | — | N1 viết E2E activation, N5 làm UI/runner. Xem [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26). | Moved |
| [W3-N5-AC66](task-briefs/tuan-3.md#w3-n5-ac66) | E2E và phát hành | API-05, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC67](task-briefs/tuan-3.md#w3-n5-ac67) | E2E và phát hành | API-06, QA-04 | — | — | Chưa xác minh |
| [W3-N5-AC68](task-briefs/tuan-3.md#w3-n5-ac68) | E2E và phát hành | — | — | N2 viết E2E Admin/report, N5 UI/runner. Xem [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17). | Moved |
| [W3-N5-AC69](task-briefs/tuan-3.md#w3-n5-ac69) | E2E và phát hành | TECH-11, DB-01 | — | — | Chưa xác minh |
| [W3-N5-AC70](task-briefs/tuan-3.md#w3-n5-ac70) | E2E và phát hành | TECH-11, API-12 | — | — | Chưa xác minh |
| [W3-N5-AC71](task-briefs/tuan-3.md#w3-n5-ac71) | E2E và phát hành | DB-01, SEC-03 | — | — | Chưa xác minh |
| [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72) | E2E và phát hành | REP-01, REP-02, REP-03, REP-04, REP-05, REP-06, REP-07 | — | — | Chưa xác minh |
| [W3-N5-AC73](task-briefs/tuan-3.md#w3-n5-ac73) | Customer E2E | API-02, API-03, API-05, QA-04, FR-CUSTOMER | — | — | Chưa xác minh |

## Chỉ mục theo mã yêu cầu

Chỉ tính AC đang áp dụng. Moved/Retired lưu dấu vết nhưng không tính gate; mock, API thật và hồi quy là các loại kiểm thử riêng biệt.

<a name="req-tech-01"></a>

### TECH-01 — 3 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC11](task-briefs/tuan-1.md#w1-n5-ac11), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12)

<a name="req-tech-02"></a>

### TECH-02 — 6 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10)

<a name="req-tech-03"></a>

### TECH-03 — 7 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC62](task-briefs/tuan-2.md#w2-n3-ac62)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18), [W2-N5-AC42](task-briefs/tuan-2.md#w2-n5-ac42)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC58](task-briefs/tuan-3.md#w3-n5-ac58)

<a name="req-tech-04"></a>

### TECH-04 — 6 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC62](task-briefs/tuan-2.md#w2-n3-ac62)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14)

<a name="req-tech-05"></a>

### TECH-05 — 4 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10)

<a name="req-tech-06"></a>

### TECH-06 — 5 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC62](task-briefs/tuan-2.md#w2-n3-ac62)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC30](task-briefs/tuan-3.md#w3-n5-ac30)

<a name="req-tech-07"></a>

### TECH-07 — 5 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)

<a name="req-tech-08"></a>

### TECH-08 — 7 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)

<a name="req-tech-09"></a>

### TECH-09 — 19 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16), [W2-N1-AC32](task-briefs/tuan-2.md#w2-n1-ac32), [W2-N1-AC33](task-briefs/tuan-2.md#w2-n1-ac33), [W2-N1-AC34](task-briefs/tuan-2.md#w2-n1-ac34)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15), [W2-N2-AC36](task-briefs/tuan-2.md#w2-n2-ac36)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06), [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07), [W2-N3-AC69](task-briefs/tuan-2.md#w2-n3-ac69)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC34](task-briefs/tuan-2.md#w2-n4-ac34)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06), [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38)

<a name="req-tech-10"></a>

### TECH-10 — 2 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14)

<a name="req-tech-11"></a>

### TECH-11 — 17 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08), [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11), [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21), [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC23](task-briefs/tuan-3.md#w3-n4-ac23), [W3-N4-AC33](task-briefs/tuan-3.md#w3-n4-ac33), [W3-N4-AC37](task-briefs/tuan-3.md#w3-n4-ac37)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC42](task-briefs/tuan-3.md#w3-n5-ac42), [W3-N5-AC46](task-briefs/tuan-3.md#w3-n5-ac46), [W3-N5-AC47](task-briefs/tuan-3.md#w3-n5-ac47), [W3-N5-AC69](task-briefs/tuan-3.md#w3-n5-ac69), [W3-N5-AC70](task-briefs/tuan-3.md#w3-n5-ac70)

<a name="req-db-01"></a>

### DB-01 — 17 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12), [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11), [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38), [W3-N5-AC69](task-briefs/tuan-3.md#w3-n5-ac69), [W3-N5-AC71](task-briefs/tuan-3.md#w3-n5-ac71)

<a name="req-db-02"></a>

### DB-02 — 29 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04), [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01), [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18), [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22), [W2-N3-AC23](task-briefs/tuan-2.md#w2-n3-ac23), [W2-N3-AC31](task-briefs/tuan-2.md#w2-n3-ac31), [W2-N3-AC47](task-briefs/tuan-2.md#w2-n3-ac47), [W2-N3-AC68](task-briefs/tuan-2.md#w2-n3-ac68), [W2-N3-AC70](task-briefs/tuan-2.md#w2-n3-ac70)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC17](task-briefs/tuan-2.md#w2-n4-ac17), [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03), [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04), [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05), [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06), [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18), [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19), [W3-N3-AC31](task-briefs/tuan-3.md#w3-n3-ac31), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32), [W3-N3-AC33](task-briefs/tuan-3.md#w3-n3-ac33), [W3-N3-AC34](task-briefs/tuan-3.md#w3-n3-ac34), [W3-N3-AC52](task-briefs/tuan-3.md#w3-n3-ac52)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07)

<a name="req-db-03"></a>

### DB-03 — 27 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06), [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09), [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16), [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC28](task-briefs/tuan-2.md#w2-n2-ac28), [W2-N2-AC30](task-briefs/tuan-2.md#w2-n2-ac30), [W2-N2-AC32](task-briefs/tuan-2.md#w2-n2-ac32)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC54](task-briefs/tuan-2.md#w2-n3-ac54)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02), [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04), [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10), [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14), [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20), [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21), [W3-N3-AC59](task-briefs/tuan-3.md#w3-n3-ac59)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05), [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15), [W3-N4-AC18](task-briefs/tuan-3.md#w3-n4-ac18), [W3-N4-AC29](task-briefs/tuan-3.md#w3-n4-ac29)

<a name="req-db-04"></a>

### DB-04 — 11 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11), [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14), [W2-N2-AC22](task-briefs/tuan-2.md#w2-n2-ac22), [W2-N2-AC28](task-briefs/tuan-2.md#w2-n2-ac28), [W2-N2-AC35](task-briefs/tuan-2.md#w2-n2-ac35)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15), [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16)

<a name="req-db-05"></a>

### DB-05 — 73 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17), [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21), [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22), [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23), [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25), [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26), [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27), [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15), [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22), [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27), [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29), [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30), [W2-N3-AC33](task-briefs/tuan-2.md#w2-n3-ac33), [W2-N3-AC34](task-briefs/tuan-2.md#w2-n3-ac34), [W2-N3-AC35](task-briefs/tuan-2.md#w2-n3-ac35), [W2-N3-AC36](task-briefs/tuan-2.md#w2-n3-ac36), [W2-N3-AC37](task-briefs/tuan-2.md#w2-n3-ac37), [W2-N3-AC39](task-briefs/tuan-2.md#w2-n3-ac39), [W2-N3-AC41](task-briefs/tuan-2.md#w2-n3-ac41), [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42), [W2-N3-AC43](task-briefs/tuan-2.md#w2-n3-ac43), [W2-N3-AC44](task-briefs/tuan-2.md#w2-n3-ac44), [W2-N3-AC45](task-briefs/tuan-2.md#w2-n3-ac45), [W2-N3-AC48](task-briefs/tuan-2.md#w2-n3-ac48), [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49), [W2-N3-AC50](task-briefs/tuan-2.md#w2-n3-ac50), [W2-N3-AC51](task-briefs/tuan-2.md#w2-n3-ac51), [W2-N3-AC53](task-briefs/tuan-2.md#w2-n3-ac53), [W2-N3-AC55](task-briefs/tuan-2.md#w2-n3-ac55), [W2-N3-AC58](task-briefs/tuan-2.md#w2-n3-ac58), [W2-N3-AC64](task-briefs/tuan-2.md#w2-n3-ac64), [W2-N3-AC66](task-briefs/tuan-2.md#w2-n3-ac66), [W2-N3-AC70](task-briefs/tuan-2.md#w2-n3-ac70)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07), [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15), [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24), [W3-N3-AC27](task-briefs/tuan-3.md#w3-n3-ac27), [W3-N3-AC39](task-briefs/tuan-3.md#w3-n3-ac39), [W3-N3-AC40](task-briefs/tuan-3.md#w3-n3-ac40), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41), [W3-N3-AC42](task-briefs/tuan-3.md#w3-n3-ac42), [W3-N3-AC43](task-briefs/tuan-3.md#w3-n3-ac43), [W3-N3-AC44](task-briefs/tuan-3.md#w3-n3-ac44), [W3-N3-AC46](task-briefs/tuan-3.md#w3-n3-ac46), [W3-N3-AC48](task-briefs/tuan-3.md#w3-n3-ac48), [W3-N3-AC49](task-briefs/tuan-3.md#w3-n3-ac49), [W3-N3-AC50](task-briefs/tuan-3.md#w3-n3-ac50), [W3-N3-AC51](task-briefs/tuan-3.md#w3-n3-ac51), [W3-N3-AC53](task-briefs/tuan-3.md#w3-n3-ac53), [W3-N3-AC54](task-briefs/tuan-3.md#w3-n3-ac54), [W3-N3-AC55](task-briefs/tuan-3.md#w3-n3-ac55), [W3-N3-AC56](task-briefs/tuan-3.md#w3-n3-ac56), [W3-N3-AC58](task-briefs/tuan-3.md#w3-n3-ac58), [W3-N3-AC62](task-briefs/tuan-3.md#w3-n3-ac62)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC32](task-briefs/tuan-3.md#w3-n4-ac32)

<a name="req-db-06"></a>

### DB-06 — 28 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04), [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13), [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02), [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09), [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11), [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22), [W2-N4-AC24](task-briefs/tuan-2.md#w2-n4-ac24), [W2-N4-AC25](task-briefs/tuan-2.md#w2-n4-ac25), [W2-N4-AC26](task-briefs/tuan-2.md#w2-n4-ac26), [W2-N4-AC31](task-briefs/tuan-2.md#w2-n4-ac31), [W2-N4-AC32](task-briefs/tuan-2.md#w2-n4-ac32), [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06), [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07), [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15), [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16), [W3-N4-AC20](task-briefs/tuan-3.md#w3-n4-ac20), [W3-N4-AC21](task-briefs/tuan-3.md#w3-n4-ac21), [W3-N4-AC30](task-briefs/tuan-3.md#w3-n4-ac30), [W3-N4-AC31](task-briefs/tuan-3.md#w3-n4-ac31), [W3-N4-AC37](task-briefs/tuan-3.md#w3-n4-ac37)

<a name="req-db-07"></a>

### DB-07 — 13 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14), [W2-N2-AC37](task-briefs/tuan-2.md#w2-n2-ac37)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01), [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01), [W3-N3-AC28](task-briefs/tuan-3.md#w3-n3-ac28), [W3-N3-AC45](task-briefs/tuan-3.md#w3-n3-ac45)

<a name="req-db-08"></a>

### DB-08 — 11 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02), [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17), [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18), [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15)

<a name="req-db-09"></a>

### DB-09 — 24 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03), [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04), [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17), [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18), [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19), [W2-N1-AC26](task-briefs/tuan-2.md#w2-n1-ac26), [W2-N1-AC27](task-briefs/tuan-2.md#w2-n1-ac27), [W2-N1-AC28](task-briefs/tuan-2.md#w2-n1-ac28), [W2-N1-AC35](task-briefs/tuan-2.md#w2-n1-ac35)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC28](task-briefs/tuan-2.md#w2-n4-ac28), [W2-N4-AC33](task-briefs/tuan-2.md#w2-n4-ac33)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14), [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15), [W3-N1-AC23](task-briefs/tuan-3.md#w3-n1-ac23), [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC34](task-briefs/tuan-3.md#w3-n4-ac34)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16), [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17)

<a name="req-api-01"></a>

### API-01 — 11 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC07](task-briefs/tuan-1.md#w1-n2-ac07), [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09), [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10), [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02), [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10), [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11), [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05)

<a name="req-api-02"></a>

### API-02 — 63 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09), [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17), [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15), [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25), [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27), [W2-N3-AC33](task-briefs/tuan-2.md#w2-n3-ac33), [W2-N3-AC34](task-briefs/tuan-2.md#w2-n3-ac34), [W2-N3-AC35](task-briefs/tuan-2.md#w2-n3-ac35), [W2-N3-AC36](task-briefs/tuan-2.md#w2-n3-ac36), [W2-N3-AC37](task-briefs/tuan-2.md#w2-n3-ac37), [W2-N3-AC38](task-briefs/tuan-2.md#w2-n3-ac38), [W2-N3-AC39](task-briefs/tuan-2.md#w2-n3-ac39), [W2-N3-AC40](task-briefs/tuan-2.md#w2-n3-ac40), [W2-N3-AC41](task-briefs/tuan-2.md#w2-n3-ac41), [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42), [W2-N3-AC44](task-briefs/tuan-2.md#w2-n3-ac44), [W2-N3-AC45](task-briefs/tuan-2.md#w2-n3-ac45), [W2-N3-AC46](task-briefs/tuan-2.md#w2-n3-ac46), [W2-N3-AC47](task-briefs/tuan-2.md#w2-n3-ac47), [W2-N3-AC62](task-briefs/tuan-2.md#w2-n3-ac62), [W2-N3-AC69](task-briefs/tuan-2.md#w2-n3-ac69)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC37](task-briefs/tuan-2.md#w2-n5-ac37), [W2-N5-AC42](task-briefs/tuan-2.md#w2-n5-ac42), [W2-N5-AC43](task-briefs/tuan-2.md#w2-n5-ac43), [W2-N5-AC44](task-briefs/tuan-2.md#w2-n5-ac44), [W2-N5-AC45](task-briefs/tuan-2.md#w2-n5-ac45), [W2-N5-AC46](task-briefs/tuan-2.md#w2-n5-ac46)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05), [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07), [W3-N3-AC33](task-briefs/tuan-3.md#w3-n3-ac33), [W3-N3-AC39](task-briefs/tuan-3.md#w3-n3-ac39), [W3-N3-AC40](task-briefs/tuan-3.md#w3-n3-ac40), [W3-N3-AC41](task-briefs/tuan-3.md#w3-n3-ac41), [W3-N3-AC46](task-briefs/tuan-3.md#w3-n3-ac46), [W3-N3-AC47](task-briefs/tuan-3.md#w3-n3-ac47), [W3-N3-AC53](task-briefs/tuan-3.md#w3-n3-ac53), [W3-N3-AC54](task-briefs/tuan-3.md#w3-n3-ac54), [W3-N3-AC55](task-briefs/tuan-3.md#w3-n3-ac55), [W3-N3-AC56](task-briefs/tuan-3.md#w3-n3-ac56), [W3-N3-AC57](task-briefs/tuan-3.md#w3-n3-ac57), [W3-N3-AC63](task-briefs/tuan-3.md#w3-n3-ac63)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC36](task-briefs/tuan-3.md#w3-n4-ac36)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC62](task-briefs/tuan-3.md#w3-n5-ac62), [W3-N5-AC73](task-briefs/tuan-3.md#w3-n5-ac73)

<a name="req-api-03"></a>

### API-03 — 71 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21), [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22), [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23), [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25), [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26), [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27), [W1-N3-AC28](task-briefs/tuan-1.md#w1-n3-ac28), [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29), [W1-N3-AC30](task-briefs/tuan-1.md#w1-n3-ac30)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06), [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17), [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19), [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24), [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29), [W2-N3-AC42](task-briefs/tuan-2.md#w2-n3-ac42), [W2-N3-AC43](task-briefs/tuan-2.md#w2-n3-ac43), [W2-N3-AC48](task-briefs/tuan-2.md#w2-n3-ac48), [W2-N3-AC49](task-briefs/tuan-2.md#w2-n3-ac49), [W2-N3-AC50](task-briefs/tuan-2.md#w2-n3-ac50), [W2-N3-AC51](task-briefs/tuan-2.md#w2-n3-ac51), [W2-N3-AC52](task-briefs/tuan-2.md#w2-n3-ac52), [W2-N3-AC53](task-briefs/tuan-2.md#w2-n3-ac53), [W2-N3-AC55](task-briefs/tuan-2.md#w2-n3-ac55), [W2-N3-AC56](task-briefs/tuan-2.md#w2-n3-ac56), [W2-N3-AC62](task-briefs/tuan-2.md#w2-n3-ac62), [W2-N3-AC64](task-briefs/tuan-2.md#w2-n3-ac64), [W2-N3-AC66](task-briefs/tuan-2.md#w2-n3-ac66), [W2-N3-AC69](task-briefs/tuan-2.md#w2-n3-ac69)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10), [W2-N4-AC17](task-briefs/tuan-2.md#w2-n4-ac17), [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC38](task-briefs/tuan-2.md#w2-n5-ac38), [W2-N5-AC39](task-briefs/tuan-2.md#w2-n5-ac39), [W2-N5-AC40](task-briefs/tuan-2.md#w2-n5-ac40)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15), [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16), [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17), [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21), [W3-N3-AC22](task-briefs/tuan-3.md#w3-n3-ac22), [W3-N3-AC24](task-briefs/tuan-3.md#w3-n3-ac24), [W3-N3-AC42](task-briefs/tuan-3.md#w3-n3-ac42), [W3-N3-AC43](task-briefs/tuan-3.md#w3-n3-ac43), [W3-N3-AC48](task-briefs/tuan-3.md#w3-n3-ac48), [W3-N3-AC49](task-briefs/tuan-3.md#w3-n3-ac49), [W3-N3-AC50](task-briefs/tuan-3.md#w3-n3-ac50), [W3-N3-AC51](task-briefs/tuan-3.md#w3-n3-ac51), [W3-N3-AC56](task-briefs/tuan-3.md#w3-n3-ac56), [W3-N3-AC58](task-briefs/tuan-3.md#w3-n3-ac58), [W3-N3-AC59](task-briefs/tuan-3.md#w3-n3-ac59), [W3-N3-AC62](task-briefs/tuan-3.md#w3-n3-ac62)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12), [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16), [W3-N4-AC32](task-briefs/tuan-3.md#w3-n4-ac32), [W3-N4-AC36](task-briefs/tuan-3.md#w3-n4-ac36)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11), [W3-N5-AC63](task-briefs/tuan-3.md#w3-n5-ac63), [W3-N5-AC64](task-briefs/tuan-3.md#w3-n5-ac64), [W3-N5-AC73](task-briefs/tuan-3.md#w3-n5-ac73)

<a name="req-api-04"></a>

### API-04 — 49 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04), [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05), [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06), [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09), [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC53](task-briefs/tuan-2.md#w2-n3-ac53), [W2-N3-AC54](task-briefs/tuan-2.md#w2-n3-ac54)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04), [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11), [W2-N4-AC17](task-briefs/tuan-2.md#w2-n4-ac17), [W2-N4-AC26](task-briefs/tuan-2.md#w2-n4-ac26), [W2-N4-AC30](task-briefs/tuan-2.md#w2-n4-ac30), [W2-N4-AC31](task-briefs/tuan-2.md#w2-n4-ac31), [W2-N4-AC34](task-briefs/tuan-2.md#w2-n4-ac34), [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13), [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14), [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19), [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20), [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21), [W3-N3-AC42](task-briefs/tuan-3.md#w3-n3-ac42), [W3-N3-AC59](task-briefs/tuan-3.md#w3-n3-ac59)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02), [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04), [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05), [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06), [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07), [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09), [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15), [W3-N4-AC18](task-briefs/tuan-3.md#w3-n4-ac18), [W3-N4-AC27](task-briefs/tuan-3.md#w3-n4-ac27), [W3-N4-AC29](task-briefs/tuan-3.md#w3-n4-ac29), [W3-N4-AC37](task-briefs/tuan-3.md#w3-n4-ac37)

<a name="req-api-05"></a>

### API-05 — 16 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12), [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28), [W2-N3-AC67](task-briefs/tuan-2.md#w2-n3-ac67), [W2-N3-AC68](task-briefs/tuan-2.md#w2-n3-ac68)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC41](task-briefs/tuan-2.md#w2-n5-ac41)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06), [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10), [W3-N3-AC34](task-briefs/tuan-3.md#w3-n3-ac34), [W3-N3-AC38](task-briefs/tuan-3.md#w3-n3-ac38)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC36](task-briefs/tuan-3.md#w3-n4-ac36)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC66](task-briefs/tuan-3.md#w3-n5-ac66), [W3-N5-AC73](task-briefs/tuan-3.md#w3-n5-ac73)

<a name="req-api-06"></a>

### API-06 — 37 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC11](task-briefs/tuan-1.md#w1-n3-ac11), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13), [W1-N3-AC32](task-briefs/tuan-1.md#w1-n3-ac32)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30), [W2-N3-AC57](task-briefs/tuan-2.md#w2-n3-ac57), [W2-N3-AC58](task-briefs/tuan-2.md#w2-n3-ac58)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24), [W2-N5-AC26](task-briefs/tuan-2.md#w2-n5-ac26), [W2-N5-AC28](task-briefs/tuan-2.md#w2-n5-ac28), [W2-N5-AC29](task-briefs/tuan-2.md#w2-n5-ac29), [W2-N5-AC30](task-briefs/tuan-2.md#w2-n5-ac30), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC32](task-briefs/tuan-2.md#w2-n5-ac32), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10), [W3-N1-AC24](task-briefs/tuan-3.md#w3-n1-ac24)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25), [W3-N3-AC26](task-briefs/tuan-3.md#w3-n3-ac26), [W3-N3-AC27](task-briefs/tuan-3.md#w3-n3-ac27), [W3-N3-AC43](task-briefs/tuan-3.md#w3-n3-ac43), [W3-N3-AC44](task-briefs/tuan-3.md#w3-n3-ac44), [W3-N3-AC61](task-briefs/tuan-3.md#w3-n3-ac61), [W3-N3-AC62](task-briefs/tuan-3.md#w3-n3-ac62)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18), [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19), [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC67](task-briefs/tuan-3.md#w3-n5-ac67)

<a name="req-api-07"></a>

### API-07 — 5 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC31](task-briefs/tuan-1.md#w1-n3-ac31)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC23](task-briefs/tuan-3.md#w3-n3-ac23), [W3-N3-AC60](task-briefs/tuan-3.md#w3-n3-ac60)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13)

<a name="req-api-08"></a>

### API-08 — 23 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03), [W1-N2-AC08](task-briefs/tuan-1.md#w1-n2-ac08), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10), [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14), [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15), [W2-N2-AC20](task-briefs/tuan-2.md#w2-n2-ac20), [W2-N2-AC21](task-briefs/tuan-2.md#w2-n2-ac21), [W2-N2-AC22](task-briefs/tuan-2.md#w2-n2-ac22), [W2-N2-AC24](task-briefs/tuan-2.md#w2-n2-ac24), [W2-N2-AC26](task-briefs/tuan-2.md#w2-n2-ac26), [W2-N2-AC36](task-briefs/tuan-2.md#w2-n2-ac36)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15), [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17), [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)

<a name="req-api-09"></a>

### API-09 — 23 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC04](task-briefs/tuan-1.md#w1-n2-ac04), [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05), [W2-N2-AC27](task-briefs/tuan-2.md#w2-n2-ac27), [W2-N2-AC28](task-briefs/tuan-2.md#w2-n2-ac28), [W2-N2-AC29](task-briefs/tuan-2.md#w2-n2-ac29), [W2-N2-AC30](task-briefs/tuan-2.md#w2-n2-ac30), [W2-N2-AC31](task-briefs/tuan-2.md#w2-n2-ac31), [W2-N2-AC32](task-briefs/tuan-2.md#w2-n2-ac32), [W2-N2-AC33](task-briefs/tuan-2.md#w2-n2-ac33), [W2-N2-AC34](task-briefs/tuan-2.md#w2-n2-ac34), [W2-N2-AC35](task-briefs/tuan-2.md#w2-n2-ac35), [W2-N2-AC36](task-briefs/tuan-2.md#w2-n2-ac36)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02), [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04), [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05), [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16), [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14)

<a name="req-api-10"></a>

### API-10 — 38 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03), [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04), [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05), [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10), [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11), [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16), [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08), [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17), [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18), [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19), [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20), [W2-N1-AC23](task-briefs/tuan-2.md#w2-n1-ac23), [W2-N1-AC26](task-briefs/tuan-2.md#w2-n1-ac26), [W2-N1-AC27](task-briefs/tuan-2.md#w2-n1-ac27), [W2-N1-AC28](task-briefs/tuan-2.md#w2-n1-ac28), [W2-N1-AC29](task-briefs/tuan-2.md#w2-n1-ac29), [W2-N1-AC30](task-briefs/tuan-2.md#w2-n1-ac30), [W2-N1-AC34](task-briefs/tuan-2.md#w2-n1-ac34)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC22](task-briefs/tuan-2.md#w2-n5-ac22), [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14), [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC23](task-briefs/tuan-3.md#w3-n1-ac23), [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25), [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16), [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17), [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27)

<a name="req-api-11"></a>

### API-11 — 28 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13), [W1-N4-AC18](task-briefs/tuan-1.md#w1-n4-ac18), [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC35](task-briefs/tuan-2.md#w2-n1-ac35)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC70](task-briefs/tuan-2.md#w2-n3-ac70)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02), [W2-N4-AC19](task-briefs/tuan-2.md#w2-n4-ac19), [W2-N4-AC20](task-briefs/tuan-2.md#w2-n4-ac20), [W2-N4-AC21](task-briefs/tuan-2.md#w2-n4-ac21), [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23), [W2-N4-AC28](task-briefs/tuan-2.md#w2-n4-ac28), [W2-N4-AC29](task-briefs/tuan-2.md#w2-n4-ac29), [W2-N4-AC32](task-briefs/tuan-2.md#w2-n4-ac32), [W2-N4-AC33](task-briefs/tuan-2.md#w2-n4-ac33), [W2-N4-AC34](task-briefs/tuan-2.md#w2-n4-ac34), [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC17](task-briefs/tuan-3.md#w3-n4-ac17), [W3-N4-AC21](task-briefs/tuan-3.md#w3-n4-ac21), [W3-N4-AC22](task-briefs/tuan-3.md#w3-n4-ac22), [W3-N4-AC23](task-briefs/tuan-3.md#w3-n4-ac23), [W3-N4-AC34](task-briefs/tuan-3.md#w3-n4-ac34), [W3-N4-AC37](task-briefs/tuan-3.md#w3-n4-ac37)

<a name="req-api-12"></a>

### API-12 — 28 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10), [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03), [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04), [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05), [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08), [W1-N5-AC13](task-briefs/tuan-1.md#w1-n5-ac13), [W1-N5-AC14](task-briefs/tuan-1.md#w1-n5-ac14)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16), [W2-N1-AC32](task-briefs/tuan-2.md#w2-n1-ac32), [W2-N1-AC33](task-briefs/tuan-2.md#w2-n1-ac33), [W2-N1-AC34](task-briefs/tuan-2.md#w2-n1-ac34)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC36](task-briefs/tuan-2.md#w2-n2-ac36)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC69](task-briefs/tuan-2.md#w2-n3-ac69)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC34](task-briefs/tuan-2.md#w2-n4-ac34)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05), [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06), [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38), [W3-N5-AC39](task-briefs/tuan-3.md#w3-n5-ac39), [W3-N5-AC70](task-briefs/tuan-3.md#w3-n5-ac70)

<a name="req-sec-01"></a>

### SEC-01 — 6 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17), [W3-N1-AC21](task-briefs/tuan-3.md#w3-n1-ac21)

<a name="req-sec-02"></a>

### SEC-02 — 16 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09), [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15), [W2-N1-AC31](task-briefs/tuan-2.md#w2-n1-ac31)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02), [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03), [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04), [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC27](task-briefs/tuan-3.md#w3-n5-ac27), [W3-N5-AC28](task-briefs/tuan-3.md#w3-n5-ac28)

<a name="req-sec-03"></a>

### SEC-03 — 34 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06), [W1-N1-AC07](task-briefs/tuan-1.md#w1-n1-ac07), [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13), [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11), [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15), [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19), [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20), [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24), [W2-N1-AC25](task-briefs/tuan-2.md#w2-n1-ac25)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15), [W2-N2-AC29](task-briefs/tuan-2.md#w2-n2-ac29)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28), [W2-N3-AC38](task-briefs/tuan-2.md#w2-n3-ac38), [W2-N3-AC57](task-briefs/tuan-2.md#w2-n3-ac57), [W2-N3-AC67](task-briefs/tuan-2.md#w2-n3-ac67)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22), [W3-N1-AC24](task-briefs/tuan-3.md#w3-n1-ac24), [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20), [W3-N5-AC71](task-briefs/tuan-3.md#w3-n5-ac71)

<a name="req-sec-04"></a>

### SEC-04 — 3 AC

- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11)

<a name="req-sec-05"></a>

### SEC-05 — 8 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15), [W2-N1-AC31](task-briefs/tuan-2.md#w2-n1-ac31)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC12](task-briefs/tuan-3.md#w3-n1-ac12), [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22)

<a name="req-sec-06"></a>

### SEC-06 — 9 AC

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC32](task-briefs/tuan-2.md#w2-n3-ac32), [W2-N3-AC46](task-briefs/tuan-2.md#w2-n3-ac46)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC63](task-briefs/tuan-3.md#w3-n3-ac63)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC28](task-briefs/tuan-3.md#w3-n4-ac28)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC54](task-briefs/tuan-3.md#w3-n5-ac54), [W3-N5-AC55](task-briefs/tuan-3.md#w3-n5-ac55)

<a name="req-sec-07"></a>

### SEC-07 — 13 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC10](task-briefs/tuan-1.md#w1-n4-ac10)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05), [W2-N4-AC18](task-briefs/tuan-2.md#w2-n4-ac18), [W2-N4-AC22](task-briefs/tuan-2.md#w2-n4-ac22), [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23), [W2-N4-AC30](task-briefs/tuan-2.md#w2-n4-ac30)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10), [W3-N4-AC19](task-briefs/tuan-3.md#w3-n4-ac19), [W3-N4-AC24](task-briefs/tuan-3.md#w3-n4-ac24), [W3-N4-AC25](task-briefs/tuan-3.md#w3-n4-ac25), [W3-N4-AC26](task-briefs/tuan-3.md#w3-n4-ac26), [W3-N4-AC27](task-briefs/tuan-3.md#w3-n4-ac27)

<a name="req-sec-08"></a>

### SEC-08 — 6 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC09](task-briefs/tuan-1.md#w1-n1-ac09), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC29](task-briefs/tuan-2.md#w2-n1-ac29)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16), [W3-N1-AC19](task-briefs/tuan-3.md#w3-n1-ac19), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22)

<a name="req-sec-09"></a>

### SEC-09 — 28 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07), [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC35](task-briefs/tuan-2.md#w2-n1-ac35)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01), [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC68](task-briefs/tuan-2.md#w2-n3-ac68), [W2-N3-AC70](task-briefs/tuan-2.md#w2-n3-ac70)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC35](task-briefs/tuan-2.md#w2-n4-ac35)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09), [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10), [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15), [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16), [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC19](task-briefs/tuan-3.md#w3-n1-ac19), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03), [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04), [W3-N3-AC31](task-briefs/tuan-3.md#w3-n3-ac31), [W3-N3-AC32](task-briefs/tuan-3.md#w3-n3-ac32)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC33](task-briefs/tuan-3.md#w3-n4-ac33)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07), [W3-N5-AC38](task-briefs/tuan-3.md#w3-n5-ac38), [W3-N5-AC39](task-briefs/tuan-3.md#w3-n5-ac39), [W3-N5-AC53](task-briefs/tuan-3.md#w3-n5-ac53)

<a name="req-qa-01"></a>

### QA-01 — 9 AC

- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01), [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12), [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC30](task-briefs/tuan-3.md#w3-n5-ac30), [W3-N5-AC51](task-briefs/tuan-3.md#w3-n5-ac51)

<a name="req-qa-02"></a>

### QA-02 — 21 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12), [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19), [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28), [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29), [W2-N3-AC30](task-briefs/tuan-2.md#w2-n3-ac30), [W2-N3-AC31](task-briefs/tuan-2.md#w2-n3-ac31), [W2-N3-AC40](task-briefs/tuan-2.md#w2-n3-ac40)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC23](task-briefs/tuan-2.md#w2-n4-ac23)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13), [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14), [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC18](task-briefs/tuan-3.md#w3-n1-ac18), [W3-N1-AC21](task-briefs/tuan-3.md#w3-n1-ac21)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC51](task-briefs/tuan-3.md#w3-n5-ac51)

<a name="req-qa-03"></a>

### QA-03 — 16 AC

- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20), [W2-N5-AC22](task-briefs/tuan-2.md#w2-n5-ac22), [W2-N5-AC23](task-briefs/tuan-2.md#w2-n5-ac23), [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24), [W2-N5-AC25](task-briefs/tuan-2.md#w2-n5-ac25), [W2-N5-AC26](task-briefs/tuan-2.md#w2-n5-ac26), [W2-N5-AC28](task-briefs/tuan-2.md#w2-n5-ac28), [W2-N5-AC29](task-briefs/tuan-2.md#w2-n5-ac29), [W2-N5-AC30](task-briefs/tuan-2.md#w2-n5-ac30), [W2-N5-AC31](task-briefs/tuan-2.md#w2-n5-ac31), [W2-N5-AC32](task-briefs/tuan-2.md#w2-n5-ac32), [W2-N5-AC33](task-briefs/tuan-2.md#w2-n5-ac33), [W2-N5-AC34](task-briefs/tuan-2.md#w2-n5-ac34), [W2-N5-AC35](task-briefs/tuan-2.md#w2-n5-ac35)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC29](task-briefs/tuan-3.md#w3-n5-ac29), [W3-N5-AC51](task-briefs/tuan-3.md#w3-n5-ac51)

<a name="req-qa-04"></a>

### QA-04 — 19 AC

- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25), [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17), [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC36](task-briefs/tuan-3.md#w3-n4-ac36)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16), [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25), [W3-N5-AC26](task-briefs/tuan-3.md#w3-n5-ac26), [W3-N5-AC45](task-briefs/tuan-3.md#w3-n5-ac45), [W3-N5-AC51](task-briefs/tuan-3.md#w3-n5-ac51), [W3-N5-AC61](task-briefs/tuan-3.md#w3-n5-ac61), [W3-N5-AC62](task-briefs/tuan-3.md#w3-n5-ac62), [W3-N5-AC63](task-briefs/tuan-3.md#w3-n5-ac63), [W3-N5-AC64](task-briefs/tuan-3.md#w3-n5-ac64), [W3-N5-AC66](task-briefs/tuan-3.md#w3-n5-ac66), [W3-N5-AC67](task-briefs/tuan-3.md#w3-n5-ac67), [W3-N5-AC73](task-briefs/tuan-3.md#w3-n5-ac73)

<a name="req-qa-05"></a>

### QA-05 — 3 AC

- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC48](task-briefs/tuan-2.md#w2-n5-ac48)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC43](task-briefs/tuan-3.md#w3-n5-ac43), [W3-N5-AC51](task-briefs/tuan-3.md#w3-n5-ac51)

<a name="req-qa-06"></a>

### QA-06 — 26 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01), [W2-N2-AC37](task-briefs/tuan-2.md#w2-n2-ac37)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC49](task-briefs/tuan-2.md#w2-n5-ac49)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01), [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01), [W3-N3-AC28](task-briefs/tuan-3.md#w3-n3-ac28), [W3-N3-AC29](task-briefs/tuan-3.md#w3-n3-ac29), [W3-N3-AC45](task-briefs/tuan-3.md#w3-n3-ac45)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02), [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03), [W3-N5-AC34](task-briefs/tuan-3.md#w3-n5-ac34), [W3-N5-AC35](task-briefs/tuan-3.md#w3-n5-ac35), [W3-N5-AC56](task-briefs/tuan-3.md#w3-n5-ac56), [W3-N5-AC57](task-briefs/tuan-3.md#w3-n5-ac57), [W3-N5-AC58](task-briefs/tuan-3.md#w3-n5-ac58), [W3-N5-AC59](task-briefs/tuan-3.md#w3-n5-ac59)

<a name="req-qa-07"></a>

### QA-07 — 9 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC25](task-briefs/tuan-2.md#w2-n5-ac25), [W2-N5-AC36](task-briefs/tuan-2.md#w2-n5-ac36), [W2-N5-AC37](task-briefs/tuan-2.md#w2-n5-ac37)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17), [W3-N5-AC32](task-briefs/tuan-3.md#w3-n5-ac32), [W3-N5-AC60](task-briefs/tuan-3.md#w3-n5-ac60)

<a name="req-rep-01"></a>

### REP-01 — 12 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06), [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC33](task-briefs/tuan-1.md#w1-n3-ac33)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01), [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20), [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04), [W3-N5-AC37](task-briefs/tuan-3.md#w3-n5-ac37), [W3-N5-AC41](task-briefs/tuan-3.md#w3-n5-ac41), [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-rep-02"></a>

### REP-02 — 11 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01), [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC49](task-briefs/tuan-2.md#w2-n5-ac49)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC34](task-briefs/tuan-3.md#w3-n5-ac34), [W3-N5-AC36](task-briefs/tuan-3.md#w3-n5-ac36), [W3-N5-AC59](task-briefs/tuan-3.md#w3-n5-ac59), [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-rep-03"></a>

### REP-03 — 11 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03)
- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14), [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-rep-04"></a>

### REP-04 — 3 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC33](task-briefs/tuan-3.md#w3-n5-ac33), [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-rep-05"></a>

### REP-05 — 2 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-rep-06"></a>

### REP-06 — 6 AC

- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC35](task-briefs/tuan-3.md#w3-n4-ac35)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC34](task-briefs/tuan-3.md#w3-n5-ac34), [W3-N5-AC36](task-briefs/tuan-3.md#w3-n5-ac36), [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-rep-07"></a>

### REP-07 — 20 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC01](task-briefs/tuan-1.md#w1-n1-ac01), [W1-N1-AC02](task-briefs/tuan-1.md#w1-n1-ac02)
- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC02](task-briefs/tuan-1.md#w1-n3-ac02), [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC01](task-briefs/tuan-1.md#w1-n4-ac01)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02), [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12), [W1-N5-AC21](task-briefs/tuan-1.md#w1-n5-ac21)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC01](task-briefs/tuan-2.md#w2-n1-ac01), [W2-N1-AC02](task-briefs/tuan-2.md#w2-n1-ac02)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC01](task-briefs/tuan-2.md#w2-n4-ac01)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC21](task-briefs/tuan-2.md#w2-n5-ac21)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC20](task-briefs/tuan-3.md#w3-n1-ac20)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC40](task-briefs/tuan-3.md#w3-n5-ac40), [W3-N5-AC46](task-briefs/tuan-3.md#w3-n5-ac46), [W3-N5-AC47](task-briefs/tuan-3.md#w3-n5-ac47), [W3-N5-AC48](task-briefs/tuan-3.md#w3-n5-ac48), [W3-N5-AC72](task-briefs/tuan-3.md#w3-n5-ac72)

<a name="req-fr-guest"></a>

### FR-GUEST — 4 AC

- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC52](task-briefs/tuan-2.md#w2-n3-ac52)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC38](task-briefs/tuan-2.md#w2-n5-ac38)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC36](task-briefs/tuan-3.md#w3-n4-ac36)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10)

<a name="req-fr-customer"></a>

### FR-CUSTOMER — 7 AC

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC52](task-briefs/tuan-2.md#w2-n3-ac52)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC38](task-briefs/tuan-2.md#w2-n5-ac38)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC73](task-briefs/tuan-3.md#w3-n5-ac73)

<a name="req-fr-staff"></a>

### FR-STAFF — 13 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC24](task-briefs/tuan-2.md#w2-n1-ac24)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC24](task-briefs/tuan-2.md#w2-n5-ac24)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10), [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC25](task-briefs/tuan-3.md#w3-n3-ac25)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18), [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19), [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22)

<a name="req-fr-manager"></a>

### FR-MANAGER — 5 AC

- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC26](task-briefs/tuan-2.md#w2-n2-ac26), [W2-N2-AC29](task-briefs/tuan-2.md#w2-n2-ac29)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC18](task-briefs/tuan-3.md#w3-n2-ac18)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10)

<a name="req-fr-admin"></a>

### FR-ADMIN — 10 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC22](task-briefs/tuan-2.md#w2-n5-ac22)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12), [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13), [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16)

