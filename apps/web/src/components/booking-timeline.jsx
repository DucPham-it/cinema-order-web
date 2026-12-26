import { Link } from "react-router";

const STEPS = [
  "Chọn suất chiếu",
  "Chọn ghế",
  "Thông tin & combo",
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
export function BookingHeading({ step, title, description, headingRef }) {
  return <>
    {step !== 4 && <nav className="booking-breadcrumb" aria-label="Đường dẫn">
      <Link to="/">Trang chủ</Link> / <span aria-current="page">{title}</span>
    </nav>}
    <BookingTimeline step={step} />
    <header className="booking-heading">
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
      <p>{description}</p>
    </header>
  </>;
}
