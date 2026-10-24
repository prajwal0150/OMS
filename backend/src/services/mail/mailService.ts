import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Outgoing email over SMTP. Optional: without `SMTP_HOST` nothing is sent and
 * `send` reports that, so callers can fall back (e.g. an administrator resets
 * the password from the workspace).
 */
export class MailService {
  private transport: Transporter | null = null;

  constructor() {
    if (env.SMTP_HOST) {
      this.transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
      });
    }
  }

  /** Replaces the transport (tests use nodemailer's JSON transport). */
  configure(transport: Transporter | null): void {
    this.transport = transport;
  }

  get enabled(): boolean {
    return this.transport !== null;
  }

  /** Sends a message; resolves false (never throws) when it could not be sent. */
  async send(message: MailMessage): Promise<boolean> {
    if (!this.transport) return false;
    try {
      await this.transport.sendMail({ from: env.MAIL_FROM, ...message });
      return true;
    } catch (error) {
      logger.error('Email could not be sent', { subject: message.subject, error: (error as Error).message });
      return false;
    }
  }
}

export const mailService = new MailService();
