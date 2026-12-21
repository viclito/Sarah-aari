import nodemailer from "nodemailer";
import { STUDIO_WHATSAPP } from "@/lib/whatsapp";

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
          Demo Aari Studio · Demo City
        </p>
        <h2 style="margin:0 0 16px;font-size:20px;color:#0F3D2E;">${escapeHtml(options.heading)}</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${rowsHtml}</table>
        <p style="margin:18px 0 0;font-size:12px;color:#5B6761;">
          Studio WhatsApp Lines: ${STUDIO_WHATSAPP.classesDisplay} (Classes) · ${STUDIO_WHATSAPP.materialsDisplay} (Materials)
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

export async function sendCustomerOtpEmail(options: {
  to: string;
  fullName: string;
  otp: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const transporter = createTransport();
  if (!transporter) {
    return { sent: false, reason: "Email delivery service is not configured." };
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER!;
  const html = `
    <div style="font-family:Arial,sans-serif;background:#FAF9F5;padding:24px;color:#241012;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E2D9D9;border-radius:14px;padding:28px;">
        <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#9E1C24;font-weight:700;">
          Demo Aari Store · Account Verification
        </p>
        <h2 style="margin:0 0 12px;font-size:20px;color:#241012;">Verify your email address</h2>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#4E3A3C;">
          Hi ${escapeHtml(options.fullName)}, enter the 6-digit code below to verify your email and activate your Demo Aari store account. This code expires in 10 minutes.
        </p>
        <div style="background:#F4EDED;border:1px solid #E5D5D6;border-radius:10px;padding:16px;text-align:center;margin:0 0 18px;">
          <span style="font-size:28px;font-weight:700;letter-spacing:8px;color:#9E1C24;font-family:monospace;">${escapeHtml(
            options.otp
          )}</span>
        </div>
        <p style="margin:0;font-size:12px;color:#63494B;">
          If you did not request this verification code, you can safely ignore this email.
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from,
      to: options.to.trim(),
      subject: `${options.otp} is your Demo Aari verification code`,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("Customer OTP SMTP send error:", err);
    return { sent: false, reason: "Failed to send verification email. Please verify your email address." };
  }
}
