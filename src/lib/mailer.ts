import nodemailer from "nodemailer";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

export async function sendEmail(to: string, subject: string, text: string) {
  const env = getServerEnv();
  const recipient = z.string().email().max(320).parse(to).trim();
  if ([recipient, subject, text].some((value) => /[\r\n]/.test(value))) {
    throw new Error("Email content contains invalid line breaks");
  }
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER && env.SMTP_PASSWORD ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  await transport.sendMail({ from: env.MAIL_FROM, to: recipient, subject, text });
  logger.info({ to: recipient, subject }, "email sent");
}
