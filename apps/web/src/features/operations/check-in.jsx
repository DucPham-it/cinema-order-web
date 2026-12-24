import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "../../api/client.js";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";

export function normalizeQrToken(raw) { return raw.toUpperCase().replace(/[-\s]/g, ""); }
const schema = z.object({ qrToken: z.string().min(8, "Mã cần ít nhất 8 ký tự.").max(64, "Mã tối đa 64 ký tự.")
  .refine(raw => /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/.test(normalizeQrToken(raw)), "Mã vé gồm 8 ký tự hợp lệ, có thể nhập dạng XXXX-XXXX.") });

export function CheckInPage() {
  const [ticket, setTicket] = useState(null);
  const [copyMessage, setCopyMessage] = useState("");
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { qrToken: "" } });
  const canonical = normalizeQrToken(form.watch("qrToken"));
  function clearResult() {
    setTicket(null);
    setCopyMessage("");
    form.clearErrors("root");
  }
  async function copyCode() {
    const raw = form.getValues("qrToken");
    let message;
    try {
      await navigator.clipboard.writeText(canonical.slice(0, 4) + "-" + canonical.slice(4));
      message = "Đã sao chép mã vé.";
    } catch {
      message = "Chưa sao chép được. Bạn có thể chọn và sao chép mã ở trên.";
    }
    if (form.getValues("qrToken") === raw) setCopyMessage(message);
  }
  async function submit(values) {
    clearResult();
    try { const { data } = await api.post("/ticket-check-ins", { qrToken: values.qrToken }); setTicket(data.data); }
    catch (error) { form.setError("root", { message: requestMessage(error) }); }
  }
  return <section className="panel form-panel space-y-3">
    <p className="cinema-eyebrow mb-0"><span className="cinema-eyebrow-dot" aria-hidden="true" />Nghiệp vụ cửa rạp</p>
    <h1 className="m-0">Soát vé</h1>
    <p className="m-0 text-sm text-[#B8BECB]">Nhập hoặc dán mã trên vé điện tử.</p>
    <form onChange={clearResult} onSubmit={form.handleSubmit(submit, clearResult)} noValidate className="pt-1">
      <fieldset disabled={form.formState.isSubmitting} className="space-y-3">
        <Field name="qrToken" label="Mã vé" register={form.register} errors={form.formState.errors} autoComplete="off" spellCheck={false} maxLength={64} />
        {canonical.length === 8 && <p className="m-0 text-sm text-[#D4D7E0]">Mã chuẩn: <strong className="text-[#F5C518]">{canonical.slice(0, 4)}-{canonical.slice(4)}</strong></p>}
        <div className="flex flex-wrap gap-2">
          {/^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/.test(canonical) && <Button type="button" variant="outline" onClick={copyCode}>Sao chép mã</Button>}
          <Button type="submit">{form.formState.isSubmitting ? "Đang kiểm tra…" : "Kiểm tra vé"}</Button>
        </div>
      </fieldset>
      {form.formState.errors.root && <p role="alert" className="field-error">{form.formState.errors.root.message}</p>}
      {ticket && <p role="status" className="mt-3 rounded-lg border border-[#34D399]/40 bg-[#34D399]/12 px-3.5 py-2.5 text-sm font-bold text-[#6EE7B7]">Soát vé thành công · Ghế {ticket.seatLabel}</p>}
      {copyMessage && <p role="status" className="mt-2 text-sm text-[#7EE0FF]">{copyMessage}</p>}
    </form>
  </section>;
}
