const STEPS = [
  "Chọn suất chiếu",
  "Chọn ghế",
  "Bắp nước",
  "Thông tin",
  "Thanh toán",
  "Vé điện tử",
];

export function BookingTimeline({ step = 0 }) {
  return (
    <nav className="booking-timeline" aria-label="Tiến trình đặt vé">
      <ol>
        {STEPS.map((label, index) => {
          const state = index < step ? "is-done" : index === step ? "is-current" : "is-next";
          return (
            <li
              key={label}
              className={`timeline-step ${state}`}
              aria-current={index === step ? "step" : undefined}
            >
              <span className="timeline-dot" aria-hidden="true">
                {index < step ? "✓" : String(index + 1)}
              </span>
              <span className="timeline-label">{label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
