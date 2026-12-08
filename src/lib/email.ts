import nodemailer from "nodemailer";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendStudioNotificationEmail(options: {
  to?: string | null;
  subject: string;
  heading: string;
  lines: Array<{ label: string; value: string }>;
}) {
  const transporter = createTransport();
  if (!transporter) return;

  const from = process.env.SMTP_FROM || process.env.SMTP_USER!;
  const studioEmail = process.env.SUPER_ADMIN_EMAIL || process.env.SMTP_USER!;
  const recipients = new Set<string>([studioEmail]);
  if (options.to && options.to.includes("@")) {
    recipients.add(options.to.trim());
  }

  const rowsHtml = options.lines
    .map(
      (row) =>
        `<tr><td style="padding:6px 12px;font-weight:600;color:#0F3D2E;">${escapeHtml(
          row.label
        )}</td><td style="padding:6px 12px;color:#3D4A44;">${escapeHtml(
          row.value
        )}</td></tr>`
    )
    .join("");

  const html = `
    <div style="font-family:Arial,sans-serif;background:#FAF9F5;padding:24px;color:#0F3D2E;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8E4;border-radius:12px;padding:24px;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#0F5C4D;font-weight:700;">
          Sarah Ann Aari Designer · Chennai
        </p>
        <h2 style="margin:0 0 16px;font-size:20px;color:#0F3D2E;">${escapeHtml(options.heading)}</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${rowsHtml}</table>
        <p style="margin:18px 0 0;font-size:12px;color:#5B6761;">
          Studio WhatsApp Lines: +91 73051 05037 (Classes) · +91 90940 47777 (Materials)
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from,
      to: Array.from(recipients).join(", "),
      subject: options.subject,
      html,
    });
  } catch (err) {
    console.warn("Non-blocking SMTP delivery warning:", err);
  }
}
