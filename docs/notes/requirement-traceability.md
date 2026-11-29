# Ma trận truy vết yêu cầu và công việc

Nguồn yêu cầu: [TECH/DB/API/SEC/QA/REP và FR](../design/yeu-cau-bat-buoc-va-nghiem-thu.md), [Database Contract](../design/database-contract.md), ba OpenAPI JSON. FR-GUEST/CUSTOMER/STAFF/MANAGER/ADMIN là mã truy vết cho 5 hàng FR hiện có, không bổ sung tính năng. Task ID W1-N1…W4-N5 tương ứng từng mục N trong phiếu tuần; các link dẫn đến phiếu. Không phát sinh task độc lập ngoài 160 giờ-người.

## Cách cập nhật

Owner yêu cầu chịu trách nhiệm tổng hợp tất cả task phụ thuộc, không có nghĩa một người thực hiện thay các owner module. Mỗi PR implementation/docs ghi Task ID, mã yêu cầu, AC, link test/evidence. Owner task cập nhật bảng 1 bằng PR thực và kết quả chạy thực; owner yêu cầu cập nhật bảng 2, dẫn PR và minh chứng của mọi task liên quan, dùng nhiều link nếu cần. Trạng thái: `Chưa xác minh`, `Đang làm`, `Blocked` (kèm issue), `Ready for review`, `Done` (AC đạt, reviewer xác nhận, PR merge vào nhánh đích). T1 Done chỉ cho thiết kế/mock; không đánh dấu yêu cầu implementation Done từ mock. Yêu cầu xuyên tuần chỉ Done khi tất cả AC bắt buộc và bằng chứng đã đạt, không bắt buộc task khác không liên quan phải Done. Bảng khởi tạo chưa điền PR hoặc kết quả, vì chưa xác minh tiến độ thực; dấu — không có nghĩa đã có PR/test. Không tự tạo issue/PR giả.

## 1. Theo dõi 20 task

| Task | Người làm | Nhánh kế hoạch | PR/issue thực tế | Test/minh chứng thực tế | Trạng thái |
|---|---|---|---|---|---|
| [W1-N1](task-briefs/tuan-1.md) | N1 | `docs/auth-contract` | — | — | Chưa xác minh |
| [W1-N2](task-briefs/tuan-1.md) | N2 | `feat/catalog-fixture` | — | — | Chưa xác minh |
| [W1-N3](task-briefs/tuan-1.md) | N3 | `docs/booking-contract` | — | — | Chưa xác minh |
| [W1-N4](task-briefs/tuan-1.md) | N4 | `docs/internal-service-contracts` | — | — | Chưa xác minh |
| [W1-N5](task-briefs/tuan-1.md) | N5 | `chore/week-1-integration` | — | — | Chưa xác minh |
| [W2-N1](task-briefs/tuan-2.md) | N1 | `feat/auth-users` | — | — | Chưa xác minh |
| [W2-N2](task-briefs/tuan-2.md) | N2 | `feat/catalog-showtimes-admin` | — | — | Chưa xác minh |
| [W2-N3](task-briefs/tuan-2.md) | N3 | `feat/booking-and-tickets` | — | — | Chưa xác minh |
| [W2-N4](task-briefs/tuan-2.md) | N4 | `feat/payment-notification` | — | — | Chưa xác minh |
| [W2-N5](task-briefs/tuan-2.md) | N5 | `chore/ci-and-e2e` | — | — | Chưa xác minh |
| [W3-N1](task-briefs/tuan-3.md) | N1 | `feat/auth-integration` | — | — | Chưa xác minh |
| [W3-N2](task-briefs/tuan-3.md) | N2 | `feat/sales-reporting` | — | — | Chưa xác minh |
| [W3-N3](task-briefs/tuan-3.md) | N3 | `feat/checkout-integration` | — | — | Chưa xác minh |
| [W3-N4](task-briefs/tuan-3.md) | N4 | `feat/payment-email-integration` | — | — | Chưa xác minh |
| [W3-N5](task-briefs/tuan-3.md) | N5 | `test/primary-user-journeys` | — | — | Chưa xác minh |
| [W4-N1](task-briefs/tuan-4.md) | N1 | `test/auth-hardening` | — | — | Chưa xác minh |
| [W4-N2](task-briefs/tuan-4.md) | N2 | `test/catalog-reporting-evidence` | — | — | Chưa xác minh |
| [W4-N3](task-briefs/tuan-4.md) | N3 | `test/booking-transaction-evidence` | — | — | Chưa xác minh |
| [W4-N4](task-briefs/tuan-4.md) | N4 | `test/payment-notification-evidence` | — | — | Chưa xác minh |
| [W4-N5](task-briefs/tuan-4.md) | N5 | `chore/release-demo` | — | — | Chưa xác minh |

## 2. Truy vết từng yêu cầu

| Mã yêu cầu | Task thực hiện/nghiệm thu | Owner tổng hợp | PR thực tế | Test/minh chứng cần có | Link kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|---|
| TECH-01 | [W1-N5](task-briefs/tuan-1.md), [W2-N5](task-briefs/tuan-2.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | lockfile, npm ci, production build/CI | — | Chưa xác minh |
| TECH-02 | [W1-N5](task-briefs/tuan-1.md), [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md) | N5 | — | lockfile Router 8, loader/action/reload/protected route smoke | — | Chưa xác minh |
| TECH-03 | [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W3-N3](task-briefs/tuan-3.md) | N5 | — | Query cache/invalidate, polling cleanup test | — | Chưa xác minh |
| TECH-04 | [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W3-N2](task-briefs/tuan-3.md) | N5 | — | UI responsive, SeatMap/Recharts screenshot và test | — | Chưa xác minh |
| TECH-05 | [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W3-N1](task-briefs/tuan-3.md) | N5 | — | form RHF/Zod RTL lỗi client/server | — | Chưa xác minh |
| TECH-06 | [W1-N5](task-briefs/tuan-1.md), [W2-N5](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md) | N5 | — | state/Flux diagram, reducer unit | — | Chưa xác minh |
| TECH-07 | [W2-N1](task-briefs/tuan-2.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md) | N5 | — | 3 service health, MVC review, scope DB | — | Chưa xác minh |
| TECH-08 | [W1-N2](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md) | N2 | — | Knex migration/seed, PG17, rollback | — | Chưa xác minh |
| TECH-09 | [W1-N5](task-briefs/tuan-1.md), [W2-N5](task-briefs/tuan-2.md), [W2-N1](task-briefs/tuan-2.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | generated 3 specs, Redocly/drift CI | — | Chưa xác minh |
| TECH-10 | [W2-N1](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md), [W4-N1](task-briefs/tuan-4.md) | N1 | — | dependency/middleware test, auth negative | — | Chưa xác minh |
| TECH-11 | [W2-N5](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | Compose/health/request ID, public URL, CI | — | Chưa xác minh |
| DB-01 | [W1-N2](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md), [W4-N5](task-briefs/tuan-4.md) | N2 | — | migration blank/repeat/rollback, role isolation | — | Chưa xác minh |
| DB-02 | [W1-N3](task-briefs/tuan-1.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md) | N3 | — | idempotency concurrent/replay, HMAC rotation | — | Chưa xác minh |
| DB-03 | [W1-N4](task-briefs/tuan-1.md), [W2-N4](task-briefs/tuan-2.md), [W3-N2](task-briefs/tuan-3.md), [W3-N3](task-briefs/tuan-3.md), [W4-N2](task-briefs/tuan-4.md), [W3-N4](task-briefs/tuan-3.md) | N2 | — | Payment/refund projection; W3-N3/N4 signed mismatch 409 + snapshot DB trước/sau; W3-N2 report thật không đổi | — | Chưa xác minh |
| DB-04 | [W1-N2](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W4-N2](task-briefs/tuan-4.md) | N2 | — | snapshot/layout/capacity test | — | Chưa xác minh |
| DB-05 | [W1-N3](task-briefs/tuan-1.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md) | N3 | — | hold/booking/payment/cancel/check-in race | — | Chưa xác minh |
| DB-06 | [W1-N4](task-briefs/tuan-1.md), [W2-N4](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N4](task-briefs/tuan-4.md) | N4 | — | 1+3 retry, backoff/lease/restart evidence | — | Chưa xác minh |
| DB-07 | [W1-N2](task-briefs/tuan-1.md), [W1-N3](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W3-N2](task-briefs/tuan-3.md), [W3-N3](task-briefs/tuan-3.md), [W4-N2](task-briefs/tuan-4.md), [W4-N3](task-briefs/tuan-4.md) | N2 | — | fixture counts, EXPLAIN, API raw T3/T4 | — | Chưa xác minh |
| DB-08 | [W1-N2](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W4-N2](task-briefs/tuan-4.md) | N2 | — | 15min overlap boundary/concurrent | — | Chưa xác minh |
| DB-09 | [W1-N1](task-briefs/tuan-1.md), [W2-N1](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md), [W3-N4](task-briefs/tuan-3.md), [W4-N1](task-briefs/tuan-4.md) | N1 | — | activation, token reuse/expiry/role | — | Chưa xác minh |
| API-01 | [W1-N2](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W3-N2](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md) | N2 | — | catalog/filter/autocomplete success/error | — | Chưa xác minh |
| API-02 | [W1-N3](task-briefs/tuan-1.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md) | N3 | — | hold PATCH/version/TTL/orphan/rollback | — | Chưa xác minh |
| API-03 | [W1-N3](task-briefs/tuan-1.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W3-N4](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md) | N3 | — | paid/free/pending cancel/fail/refund | — | Chưa xác minh |
| API-04 | [W1-N4](task-briefs/tuan-1.md), [W2-N4](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N4](task-briefs/tuan-4.md), [W3-N3](task-briefs/tuan-3.md), [W3-N2](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md) | N4 | — | W2-N4 sender mock 200/409/timeout + delivery/identity; W3-N3 receiver Core thật 409 + DB/vé/email/events không đổi; W3-N4 signed integration; W3-N2 report trước/sau | — | Chưa xác minh |
| API-05 | [W1-N1](task-briefs/tuan-1.md), [W1-N3](task-briefs/tuan-1.md), [W2-N1](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md), [W3-N3](task-briefs/tuan-3.md) | N3 | — | lookup/QR/ownership/autofill | — | Chưa xác minh |
| API-06 | [W1-N3](task-briefs/tuan-1.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md), [W2-N5](task-briefs/tuan-2.md) | N3 | — | W2-N5 camera/form mock/fixture; W3-N3/N5 API thật đúng rạp/sai rạp 404/quét lại 409, camera/manual | — | Chưa xác minh |
| API-07 | [W1-N3](task-briefs/tuan-1.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md) | N3 | — | admin cancel policy/replay/role | — | Chưa xác minh |
| API-08 | [W1-N2](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W4-N2](task-briefs/tuan-4.md) | N2 | — | CRUD/lifecycle/15min/layout | — | Chưa xác minh |
| API-09 | [W1-N2](task-briefs/tuan-1.md), [W3-N2](task-briefs/tuan-3.md), [W4-N2](task-briefs/tuan-4.md) | N2 | — | groupBy/totals/issued/void/net/occupancy; W3-N2 report thật trước/sau mismatch W3-N3/N4 | — | Chưa xác minh |
| API-10 | [W1-N1](task-briefs/tuan-1.md), [W2-N1](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md), [W4-N1](task-briefs/tuan-4.md), [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md) | N1 | — | W2 form mock/fixture; W3 tạo→kích hoạt email→login API thật; logout 200/cookie clear/revoked family refresh 401/client memory clear | — | Chưa xác minh |
| API-11 | [W1-N4](task-briefs/tuan-1.md), [W2-N4](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N4](task-briefs/tuan-4.md) | N4 | — | 4 templates, retry/dedup, inbox | — | Chưa xác minh |
| API-12 | [W1-N5](task-briefs/tuan-1.md), [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | OpenAPI/mock/Redocly/Swagger | — | Chưa xác minh |
| SEC-01 | [W2-N1](task-briefs/tuan-2.md), [W4-N1](task-briefs/tuan-4.md) | N1 | — | JWT expired/tamper/alg none/claims | — | Chưa xác minh |
| SEC-02 | [W2-N1](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md), [W4-N1](task-briefs/tuan-4.md), [W3-N5](task-briefs/tuan-3.md) | N1 | — | refresh rotate/reuse/reset/lock; logout cookie clear, revoke family và refresh 401, client memory clear; access JWT cũ có thể còn hạn ≤15m | — | Chưa xác minh |
| SEC-03 | [W2-N1](task-briefs/tuan-2.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W4-N1](task-briefs/tuan-4.md) | N1 | — | role/scope/IDOR/guest bad code | — | Chưa xác minh |
| SEC-04 | [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N2](task-briefs/tuan-4.md) | N2 | — | SQLi/sort/XSS SSR/email | — | Chưa xác minh |
| SEC-05 | [W2-N1](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md), [W4-N1](task-briefs/tuan-4.md) | N1 | — | Origin/CORS/same-origin cookie | — | Chưa xác minh |
| SEC-06 | [W2-N1](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md), [W4-N3](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | 429/413/pageSize/timeout/hold abuse | — | Chưa xác minh |
| SEC-07 | [W2-N4](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N4](task-briefs/tuan-4.md) | N4 | — | service key/aud/HMAC/stale/replay | — | Chưa xác minh |
| SEC-08 | [W2-N1](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W3-N4](task-briefs/tuan-3.md), [W4-N1](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N1 | — | DTO masking, no-store, headers, no leaks | — | Chưa xác minh |
| SEC-09 | [W2-N3](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md), [W4-N3](task-briefs/tuan-4.md), [W4-N4](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | keyring/secret scan/npm audit/replay tests | — | Chưa xác minh |
| QA-01 | [W2-N1](task-briefs/tuan-2.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | unit report ≥2 cases/module | — | Chưa xác minh |
| QA-02 | [W2-N1](task-briefs/tuan-2.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W4-N1](task-briefs/tuan-4.md), [W4-N2](task-briefs/tuan-4.md), [W4-N3](task-briefs/tuan-4.md), [W4-N4](task-briefs/tuan-4.md) | N5 | — | Vitest/Supertest per main endpoint success/error | — | Chưa xác minh |
| QA-03 | [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md), [W2-N5](task-briefs/tuan-2.md) | N5 | — | W2 form/component mock/fixture validation/loading/error; W3 RTL ≥2 component và review API thật | — | Chưa xác minh |
| QA-04 | [W2-N5](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | W2 khung Playwright/mock smoke; W3/T4 5 luồng API thật trên Compose, activation/check-in/logout; không lấy mock làm evidence E2E | — | Chưa xác minh |
| QA-05 | [W4-N5](task-briefs/tuan-4.md) | N5 | — | Core coverage report ≥60% | — | Chưa xác minh |
| QA-06 | [W1-N2](task-briefs/tuan-1.md), [W1-N3](task-briefs/tuan-1.md), [W1-N5](task-briefs/tuan-1.md), [W2-N2](task-briefs/tuan-2.md), [W2-N5](task-briefs/tuan-2.md), [W3-N2](task-briefs/tuan-3.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N2](task-briefs/tuan-4.md), [W4-N3](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | runbook performance, T3 baseline/T4 repeat, raw | — | Chưa xác minh |
| QA-07 | [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | 360/768/1280, keyboard/WCAG/Intl | — | Chưa xác minh |
| REP-01 | [W1-N1](task-briefs/tuan-1.md), [W1-N2](task-briefs/tuan-1.md), [W1-N3](task-briefs/tuan-1.md), [W1-N4](task-briefs/tuan-1.md), [W1-N5](task-briefs/tuan-1.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | user stories/use cases/FR/BR mapping | — | Chưa xác minh |
| REP-02 | [W1-N5](task-briefs/tuan-1.md), [W3-N4](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N4](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | SOA/CSR-SSR comparison T3/T4 | — | Chưa xác minh |
| REP-03 | [W1-N1](task-briefs/tuan-1.md), [W1-N2](task-briefs/tuan-1.md), [W1-N3](task-briefs/tuan-1.md), [W1-N4](task-briefs/tuan-1.md), [W4-N2](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | ERD/table/constraints/index/API | — | Chưa xác minh |
| REP-04 | [W1-N5](task-briefs/tuan-1.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md) | N5 | — | route/components/Flux/state diagrams | — | Chưa xác minh |
| REP-05 | [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | desktop/mobile screenshots | — | Chưa xác minh |
| REP-06 | [W4-N1](task-briefs/tuan-4.md), [W4-N2](task-briefs/tuan-4.md), [W4-N3](task-briefs/tuan-4.md), [W4-N4](task-briefs/tuan-4.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | security/S2S/test coverage/EXPLAIN/Lighthouse | — | Chưa xác minh |
| REP-07 | [W1-N1](task-briefs/tuan-1.md), [W1-N4](task-briefs/tuan-1.md), [W2-N1](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W4-N5](task-briefs/tuan-4.md) | N5 | — | service/module README, all contributions, public URLs, PDF/video | — | Chưa xác minh |
| FR-GUEST | [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W2-N4](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N3 | — | guest browse/hold/paid/free/lookup/cancel | — | Chưa xác minh |
| FR-CUSTOMER | [W2-N1](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md) | N1 | — | register/verify/login/profile/autofill/history | — | Chưa xác minh |
| FR-STAFF | [W2-N1](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W3-N3](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N3](task-briefs/tuan-4.md), [W2-N5](task-briefs/tuan-2.md) | N3 | — | W2 mock/fixture camera/manual; W3 Core thật đúng/sai rạp, quét lại, attendees | — | Chưa xác minh |
| FR-MANAGER | [W2-N2](task-briefs/tuan-2.md), [W3-N2](task-briefs/tuan-3.md), [W3-N5](task-briefs/tuan-3.md), [W4-N2](task-briefs/tuan-4.md) | N2 | — | scoped lifecycle/bookings/report/check-in | — | Chưa xác minh |
| FR-ADMIN | [W2-N1](task-briefs/tuan-2.md), [W2-N2](task-briefs/tuan-2.md), [W2-N3](task-briefs/tuan-2.md), [W3-N5](task-briefs/tuan-3.md), [W4-N5](task-briefs/tuan-4.md), [W2-N5](task-briefs/tuan-2.md), [W3-N1](task-briefs/tuan-3.md) | N2 | — | setup CRUD/users/booking support/report; W2 form mock, W3 admin tạo→kích hoạt→login API thật | — | Chưa xác minh |

## 3. Gate theo tuần

T1: contract/mock/README thiết kế/CI smoke và manifest kế hoạch. T2: implementation module, migration/seed đích, shared Zod/generator/Redocly, keyring, test framework, fixture/script. T3: tích hợp thực, 5 E2E hoặc blocker rõ, baseline hiệu năng. T4: hồi quy, đo lại, deployment, báo cáo/demo. N5 rà ma trận trước mỗi gate, owner sửa thiếu minh chứng hoặc ghi issue blocker. Khi release, mọi yêu cầu bắt buộc phải có PR + test/evidence thực tế và trạng thái Done; nếu chưa đạt ghi rõ trong báo cáo, không tự đánh dấu.
