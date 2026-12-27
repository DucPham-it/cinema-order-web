import { useLanguage } from "../lib/i18n.js";
import { Link } from "react-router";

const STEPS = [
  "Chọn suất chiếu",
  "Chọn ghế",
  "Thông tin & combo",
  "Thanh toán",
  "Vé điện tử",
];

export function BookingTimeline({ step = 0 }) {
  const { t } = useLanguage();
  return (
    <nav className="booking-timeline" aria-label={t("Tiến trình đặt vé")}>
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
              <span className="timeline-label">{t(label)}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
export function BookingHeading({ step, title, description, headingRef }) {
  const { t } = useLanguage();
  return <>
    {step !== 4 && <nav className="booking-breadcrumb" aria-label={t("Đường dẫn")}>
      <Link to="/">{t("Trang chủ")}</Link> / <span aria-current="page">{t(title)}</span>
    </nav>}
    <BookingTimeline step={step} />
    <header className="booking-heading">
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{t(title)}</h1>
      <p>{t(description)}</p>
    </header>
  </>;
}
