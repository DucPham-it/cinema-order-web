# Hợp đồng và smoke test Payment, Core, Notification

## Payload thử để đính kèm PR

[Bộ fixture JSON](payment-notification-fixtures.json) chứa payload mẫu dùng để đối chiếu OpenAPI và chạy smoke test. Đường dẫn HTTP dưới đây dùng tiền tố `/api/v1`. QR/bookingCode chỉ là fixture định dạng mock, không đảm bảo HMAC hợp lệ. Payment/refund không yêu cầu Idempotency-Key; Notification dùng UUID Core outbox event.

| Luồng | Thứ tự dùng fixture |
|---|---|
| Thanh toán và nhận vé | POST `createPayment.body` đến `/internal/payments`, nhận `createPayment.response` (201). Payment gửi `webhooks["payment.succeeded"].body` đến `/internal/payment-events`. Sau khi xác nhận đơn, Core gửi `notifications.ticket_issued` đến `/internal/notifications`. |
| Hoàn tiền khi hủy đơn | Lấy `createRefund.pathParams.paymentId` điền vào `/internal/payments/{paymentId}/refunds`. POST `createRefund.body`, nhận `createRefund.response` (202). Khi hoàn tiền thành công, Payment gửi `webhooks["refund.succeeded"].body`. |
| Thanh toán hoặc hoàn tiền thất bại | Chọn `webhooks["payment.failed"]` hoặc `webhooks["refund.failed"]` làm kết quả thay thế cho lần mô phỏng tương ứng. `fixtureReason` mô tả nguyên nhân cho người chạy thử. Chỉ gửi `body` theo schema Core. Trường `body.reason` của refund mô tả lý do yêu cầu hoàn tiền (`booking_cancellation`). |
| Email tài khoản | POST lần lượt `notifications.verify_email`, `notifications.reset_password` đến `/internal/notifications`. Mỗi payload có `data.actionUrl` minh họa trên origin `https://example.test`. |

## Đối chiếu định danh

| Trường | Giá trị trong fixture | Nguồn và nơi sử dụng |
|---|---|---|
| `bookingRef` / `bookingId` | `00000000-0000-4000-8000-000000000012` | Request và response tạo Payment → bốn webhook → `ticket_issued.data.bookingId` |
| `paymentId` | `00000000-0000-4000-8000-000000000014` | `createPayment.response.data.id` → path tạo Refund và bốn webhook |
| `attemptRef` | `00000000-0000-4000-8000-000000000013` | ID Core gửi khi tạo Payment, Payment trả lại → bốn webhook |
| `refundId` | `00000000-0000-4000-8000-000000000015` | Response tạo Refund → hai webhook refund |
| `refundRef` | `00000000-0000-4000-8000-000000000016` | Request và response tạo Refund → hai webhook refund |
| `amountVnd` | `160000` | Request và response tạo Payment → request hoàn toàn phần và bốn webhook |
| `currency` | `VND` | Request và response tạo Payment → bốn webhook |

Response tạo Refund theo contract hiện tại trả `data.refundId`, `data.refundRef` và `data.status`. Khi lập webhook, lấy hai ID hoàn tiền từ response này, lấy `paymentId` từ path và đối chiếu số tiền hoàn với giao dịch Payment gốc. Giao dịch gốc cung cấp `bookingRef`, `attemptRef` và `currency`.

## Kiểm tra lại từ thư mục gốc repo

```bash
python3 - <<'PY'
import json
import re
from uuid import UUID
from pathlib import Path

f = json.loads(Path('docs/evidence/payment-notification-fixtures.json').read_text())
create, refund = f['createPayment'], f['createRefund']
p, r = create['response']['data'], refund['response']['data']
assert create['response']['statusCode'] == 201 and refund['response']['statusCode'] == 202
shared = ('bookingRef', 'attemptRef', 'amountVnd', 'currency')
assert all(create['body'][k] == p[k] for k in shared)
assert p['currency'] == 'VND' and refund['body']['amountVnd'] == p['amountVnd']
assert refund['pathParams']['paymentId'] == p['id']
assert refund['body']['refundRef'] == r['refundRef']
assert set(f['webhooks']) == {'payment.succeeded', 'payment.failed', 'refund.succeeded', 'refund.failed'}
for kind, case in f['webhooks'].items():
    e = case['body']
    assert e['type'] == kind and e['paymentId'] == p['id']
    assert all(e[k] == p[k] for k in shared)
    if kind.startswith('refund.'):
        assert all(e[k] == r[k] for k in ('refundRef', 'refundId'))
        assert e['reason'] == refund['body']['reason']
    if kind.endswith('.failed'):
        assert case['fixtureReason'].strip()
assert len({c['body']['eventId'] for c in f['webhooks'].values()}) == 4
emails = f['notifications']
assert set(emails) == {'verify_email', 'reset_password', 'ticket_issued'}
UUID(f['notificationOutboxId'])
assert re.fullmatch(r'[A-Za-z0-9_-]{43}', emails['ticket_issued']['data']['bookingCode'])
assert all(re.fullmatch(r'[ABCDEFGHJKMNPQRTUVWXY346789]{8}', t['qrToken']) for t in emails['ticket_issued']['data']['tickets'])
assert emails['ticket_issued']['data']['bookingId'] == p['bookingRef']
for name in ('verify_email', 'reset_password'):
    assert emails[name]['template'] == name and emails[name]['data']['actionUrl'].startswith('https://example.test/')
print('OK: Payment, Refund, 4 webhook, 3 email')
PY
```

## Chạy smoke local

Từ repo root, chạy khối Bash dưới đây với Node/npm, curl, jq và setsid (Linux). Khối lệnh khởi động mock, chờ cả ba cổng lắng nghe và dừng nhóm tiến trình do nó tạo khi thoát. Mỗi lần gọi in HTTP status và toàn bộ JSON response. Hai lần gọi Notification dùng chung biến chứa payload và key. Tham số `__status` chọn ví dụ tĩnh trong OpenAPI.

```bash
(
  set -euo pipefail
  work=$(mktemp -d)
  setsid npm run mock > "$work/server.log" 2>&1 &
  mock_pid=$!
  trap 'kill -- "-$mock_pid" 2>/dev/null || true; wait "$mock_pid" 2>/dev/null || true; rm -f "$work/server.log" "$work/body"; rmdir "$work"' EXIT
  for i in {1..100}; do
    if ! kill -0 "$mock_pid" 2>/dev/null; then cat "$work/server.log"; exit 1; fi
    if [[ $(grep -c '^Mock ' "$work/server.log") == 3 ]]; then break; fi
    sleep 0.1
  done
  cat "$work/server.log"
  [[ $(grep -c '^Mock ' "$work/server.log") == 3 ]]
  fixture=docs/evidence/payment-notification-fixtures.json
  payment=$(jq -c '.createPayment.body' "$fixture")
  event=$(jq -c '.webhooks["payment.succeeded"].body' "$fixture")
  email=$(jq -c '.notifications.ticket_issued' "$fixture")
  mail_key="Idempotency-Key: $(jq -r '.notificationOutboxId' "$fixture")"

  post() {
    local url=$1 payload=$2 expected=$3 check=$4 status
    shift 4
    status=$(curl --silent --show-error --max-time 5 -o "$work/body" -w '%{http_code}' \
      -H 'Content-Type: application/json' "$@" --data-binary "$payload" "$url")
    printf 'POST %s -> HTTP %s\n' "$url" "$status"
    cat "$work/body"
    printf '\n'
    [[ "$status" == "$expected" ]]
    jq -e --argjson status "$expected" "(.success == true and .statusCode == \$status) and ($check)" "$work/body" >/dev/null
  }

  post 'http://127.0.0.1:4011/api/v1/internal/payments' "$payment" 201 '.data.status == "pending"'
  post 'http://127.0.0.1:4010/api/v1/internal/payment-events' "$event" 200 '.data.accepted == true'
  url='http://127.0.0.1:4012/api/v1/internal/notifications'
  post "$url" "$email" 200 '.data.status == "sent"' -H "$mail_key"
  post "$url?__status=202" "$email" 202 '.data.status == "processing"' -H "$mail_key"
)
```

## Output lịch sử PR #12

Output dưới đây do tác giả ghi nhận trước closeout, exit 0, với fixture cũ. Chưa chạy lại khối lệnh đã sửa; mock chỉ trả example tĩnh, không xác minh auth, dedup hoặc nghiệp vụ.

```text

> mock
> node scripts/mock.mjs

Mock core: http://localhost:4010/api/v1
Mock payment: http://localhost:4011/api/v1
Mock notification: http://localhost:4012/api/v1
POST http://127.0.0.1:4011/api/v1/internal/payments -> HTTP 201
{"success":true,"statusCode":201,"message":"OK","data":{"id":"00000000-0000-4000-8000-000000000014","attemptRef":"00000000-0000-4000-8000-000000000013","bookingRef":"00000000-0000-4000-8000-000000000012","amountVnd":160000,"currency":"VND","status":"pending","expiresAt":"2026-12-20T10:05:00Z"}}
POST http://127.0.0.1:4010/api/v1/internal/payment-events -> HTTP 200
{"success":true,"statusCode":200,"message":"OK","data":{"accepted":true}}
POST http://127.0.0.1:4012/api/v1/internal/notifications -> HTTP 200
{"success":true,"statusCode":200,"message":"OK","data":{"id":"00000000-0000-4000-8000-000000000018","status":"sent","providerMessageId":"demo-provider-message-id"}}
POST http://127.0.0.1:4012/api/v1/internal/notifications?__status=202 -> HTTP 202
{"success":true,"statusCode":202,"message":"OK","data":{"id":"00000000-0000-4000-8000-000000000018","status":"processing"}}
```
