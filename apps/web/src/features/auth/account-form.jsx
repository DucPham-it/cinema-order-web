import { useState } from "react";
import { useLanguage } from "../../lib/i18n.js";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";

export function AccountForm({
  title,
  subtitle,
  schema,
  fields,
  defaults = {},
  submit,
  submitLabel = "Xác nhận",
  success = "Thao tác thành công.",
  children,
  disabled = false,
  footer,
}) {
  const { t } = useLanguage();
  const [succeeded, setSucceeded] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  async function onSubmit(values) {
    setSucceeded(false);
    try {
      await submit(values);
      for (const field of fields.filter(field => field.type === "password")) form.resetField(field.name, { defaultValue: "" });
      setSucceeded(true);
    } catch (error) { form.setError("root", { message: requestMessage(error) }); }
  }
  return <section className="panel form-panel auth-panel">
    {title && <h1>{t(title)}</h1>}
    {subtitle && <p className="auth-subtitle muted">{t(subtitle)}</p>}
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <fieldset disabled={disabled || form.formState.isSubmitting}>
        {fields.map(field => <Field key={field.name} {...field} register={form.register} errors={form.formState.errors} />)}
        <Button type="submit" className="auth-submit-btn">{form.formState.isSubmitting ? t("Đang xử lý…") : t(submitLabel)}</Button>
      </fieldset>
      {form.formState.errors.root && <p role="alert" className="field-error">{t(form.formState.errors.root.message)}</p>}
      {succeeded && success && <p role="status">{t(success)}</p>}
    </form>
    {children}
    {footer && <>
      <div className="auth-rule" />
      <div className="auth-footer">{footer}</div>
    </>}
  </section>;
}

export const emailField = { name: "email", label: "Email", type: "email", autoComplete: "email" };
