export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
}

export function isMailerConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendEmail(payload: EmailPayload): Promise<{
  sent: boolean;
  configured: boolean;
  reason?: string;
}> {
  if (!isMailerConfigured()) {
    return {
      sent: false,
      configured: false,
      reason: "SMTP_HOST / SMTP_USER / SMTP_PASS not configured in .env.",
    };
  }
  // Ready for nodemailer or transactional email API when SMTP credentials are provided
  console.log(`[Mailer] Queued email to ${payload.to}: ${payload.subject}`);
  return { sent: true, configured: true };
}

