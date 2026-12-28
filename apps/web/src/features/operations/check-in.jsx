import { useLanguage } from "../../lib/i18n.js";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useFetcher } from "react-router";
import { canonicalQrTokenSchema } from "../../../../../packages/contracts/schemas/booking-tickets.js";
import { checkInBodySchema } from "../../../../../packages/contracts/schemas/operations.js";
import { api } from "../../api/client.js";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { WorkspaceHeading } from "./shared.jsx";

export function normalizeQrToken(raw) { return raw.toUpperCase().replace(/[-\s]/g, ""); }
const schema = checkInBodySchema.superRefine(({ qrToken }, context) => {
  if (!canonicalQrTokenSchema.safeParse(normalizeQrToken(qrToken)).success) {
    context.addIssue({ code: "custom", path: ["qrToken"], message: "Mã vé gồm 8 ký tự hợp lệ, có thể nhập dạng XXXX-XXXX." });
  }
});
const resolver = zodResolver(schema, { error: issue => {
  if (issue.code === "too_small") return "Mã cần ít nhất 8 ký tự.";
  if (issue.code === "too_big") return "Mã tối đa 64 ký tự.";
} });

function checkInMessage(error) {
  if (error.response?.status === 409) {
    switch (error.response.data?.error?.code) {
      case "TICKET_ALREADY_USED": return "Vé đã được soát. Không thể soát lại.";
      case "TICKET_NOT_VALID": return "Vé không hợp lệ để soát.";
      case "CHECK_IN_WINDOW_CLOSED": return "Ngoài thời gian soát vé.";
    }
  }
  return requestMessage(error);
}

export async function checkInAction({ request }) {
  const fields = await request.formData();
  const result = schema.safeParse(Object.fromEntries(fields));
  if (!result.success) return { error: requestMessage({ response: { status: 422 } }) };
  try {
    const { data } = await api.post("/ticket-check-ins", result.data, { signal: request.signal });
    return { ticket: data.data };
  } catch (error) {
    return { error: checkInMessage(error) };
  }
}

export function CheckInPage() {
  const { t } = useLanguage();
  const fetcher = useFetcher();
  const [copyMessage, setCopyMessage] = useState("");
  const form = useForm({ resolver, defaultValues: { qrToken: "" } });
  const canonical = useWatch({
    control: form.control, name: "qrToken",
    compute: raw => {
      const code = normalizeQrToken(raw);
      return code.length === 8 ? code : "";
    },
  });
  const displayCode = canonical && canonical.slice(0, 4) + "-" + canonical.slice(4);
  const submitting = form.formState.isSubmitting || fetcher.state !== "idle";
  const response = submitting ? undefined : fetcher.data;
  function clearResult() {
    if (fetcher.data) fetcher.reset();
    setCopyMessage("");
  }
  async function copyCode() {
    const raw = form.getValues("qrToken");
    let message;
    try {
      await navigator.clipboard.writeText(displayCode);
      message = "Đã sao chép mã vé.";
    } catch {
      message = "Chưa sao chép được. Bạn có thể chọn và sao chép mã ở trên.";
    }
    if (form.getValues("qrToken") === raw) setCopyMessage(message);
  }
  async function submit(values) {
    clearResult();
    await fetcher.submit(values, { method: "post" });
  }
  return <section className="ops">
    <WorkspaceHeading title={t("Soát vé")} description={t("Nhập hoặc dán mã QR 8 ký tự. Không cần camera.")} />
    <div className="checkin-layout">
    <section className="panel form-panel">
      <h2>{t("Kiểm tra vé điện tử")}</h2>
    <form onChange={clearResult} onSubmit={form.handleSubmit(submit, clearResult)} noValidate>
      <fieldset disabled={submitting}>
        <Field name="qrToken" label={t("Mã vé")} register={form.register} errors={form.formState.errors} autoComplete="off" spellCheck={false} maxLength={64} />
        {displayCode && <p>{t("Mã chuẩn: ")}<strong>{displayCode}</strong></p>}
        {displayCode && canonicalQrTokenSchema.safeParse(canonical).success && <Button type="button" variant="outline" onClick={copyCode}>{t("Sao chép mã")}</Button>}
        <Button type="submit">{submitting ? t("Đang kiểm tra…") : t("Kiểm tra vé")}</Button>
      </fieldset>
      {response?.error && <p role="alert" className="field-error">{t(response.error)}</p>}
      {response?.ticket && <p role="status">{t("Soát vé thành công · Ghế ")}{response.ticket.seatLabel}</p>}
      {copyMessage && <p role="status">{t(copyMessage)}</p>}
    </form>
    </section>
    <section className="panel">
      <h2>{t("Quy trình soát vé")}</h2>
      <ol className="checkin-steps">
        <li>{t("Nhập mã và kiểm tra quyền tại rạp.")}</li>
        <li>{t("Kiểm tra thời gian, trạng thái suất chiếu và vé.")}</li>
        <li>{t("Xác nhận kết quả trên màn hình trước khi cho khách vào rạp.")}</li>
      </ol>
    </section>
    </div>
  </section>;
}
