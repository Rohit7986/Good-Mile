import { site } from "@/lib/site";

export type SendState = "idle" | "sending" | "sent" | "error";

/**
 * Sends a form's text fields by email through FormSubmit (formsubmit.co).
 * Temporary: replace with our own backend when it exists.
 * Files are not sent. If one was chosen, the email says so, so the team can ask for it.
 */
export async function sendForm(form: HTMLFormElement, subject: string): Promise<boolean> {
  const data = new FormData(form);
  // Honeypot: real people leave this hidden field empty.
  if (String(data.get("_honey") ?? "") !== "") return true;

  const body: Record<string, string> = {};
  let replyTo = "";
  data.forEach((value, key) => {
    if (key === "_honey") return;
    const label = labelFor(form, key);
    if (value instanceof File) {
      if (value.name) body[label] = `${value.name} (file not sent with this email, please ask the sender for it)`;
      return;
    }
    const text = value.trim();
    if (!text) return;
    body[label] = text;
    const field = form.elements.namedItem(key);
    if (field instanceof HTMLInputElement && field.type === "email") replyTo = text;
  });
  body["Sent from"] = window.location.href;

  try {
    const response = await fetch(`https://formsubmit.co/ajax/${site.formsTo}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        ...body,
        _subject: subject,
        _template: "table",
        _captcha: "false",
        ...(replyTo ? { _replyto: replyTo } : {}),
      }),
    });
    const result = await response.json().catch(() => null);
    return response.ok && String(result?.success) === "true";
  } catch {
    return false;
  }
}

function labelFor(form: HTMLFormElement, name: string): string {
  const field = form.elements.namedItem(name);
  const id = field instanceof HTMLElement ? field.id : "";
  const label = id ? form.querySelector(`label[for="${id}"]`) : null;
  const text = label?.firstChild?.textContent?.trim();
  return text || name;
}
