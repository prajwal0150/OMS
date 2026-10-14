import type { Request } from 'express';
import { AUDIT_ACTION } from '../../constants/enums';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { generateResetToken, hashPassword } from '../../utils/password';
import { hashToken } from '../../utils/token';
import { logger } from '../../utils/logger';
import { userRepository } from '../users/user.repository';
import { auditLogService } from '../auditLogs/auditLog.service';
import { mailService } from '../../services/mail/mailService';

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Where reset links point: the first configured web client origin. */
const resetLink = (token: string): string =>
  `${(env.clientUrls[0] ?? 'http://localhost:5173').replace(/\/$/, '')}/reset-password/${token}`;

/**
 * Password recovery. Responses never reveal whether an account exists.
 * The reset link is emailed when SMTP is configured. Outside production the
 * token is also returned, which keeps the flow testable without a mail server.
 */
export class PasswordRecoveryService {
  async requestReset(email: string, req?: Request): Promise<{ token?: string }> {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      logger.info(`Password reset requested for an unknown email address`);
      return {};
    }

    const { token, tokenHash, expiresAt } = generateResetToken();
    const userId = String(user._id);
    await userRepository.setPasswordReset(userId, tokenHash, expiresAt);
    await auditLogService.record({
      action: AUDIT_ACTION.PASSWORD_RESET,
      entity: 'Auth',
      entityId: userId,
      description: `Password reset requested for ${user.email}`,
      request: req,
    });

    const link = resetLink(token);
    const sent = await mailService.send({
      to: user.email,
      subject: 'Reset your HEAVENLY PATH SUNSARI password',
      text: [
        `Hello ${user.firstName ?? ''}`.trim() + ',',
        '',
        'We received a request to reset the password for your HEAVENLY PATH SUNSARI DISTRICT account.',
        `Open this link within the next hour to choose a new password:`,
        link,
        '',
        'If you did not ask for this, ignore this email - your password stays the same.',
      ].join('\n'),
      html: `<p>Hello ${escapeHtml(user.firstName ?? '')},</p>
<p>We received a request to reset the password for your HEAVENLY PATH SUNSARI DISTRICT account.</p>
<p><a href="${link}">Choose a new password</a> (the link works for one hour).</p>
<p>If you did not ask for this, ignore this email - your password stays the same.</p>`,
    });
    if (!sent && env.isProduction) {
      logger.warn('Password reset requested but no email was sent: SMTP is not configured or failed');
    }

    return env.isProduction ? {} : { token };
  }

  async completeReset(
    input: { token: string; newPassword: string },
    req?: Request,
  ): Promise<void> {
    const user = await userRepository.findByPasswordResetToken(hashToken(input.token));
    if (!user) throw ApiError.badRequest('This password reset link is invalid or has expired');

    const userId = String(user._id);
    await userRepository.setPassword(userId, await hashPassword(input.newPassword));
    await userRepository.revokeAllRefreshTokens(userId);
    await auditLogService.record({
      action: AUDIT_ACTION.PASSWORD_RESET,
      entity: 'Auth',
      entityId: userId,
      description: `Password reset completed for ${user.email}`,
      request: req,
    });
  }
}

export const passwordRecoveryService = new PasswordRecoveryService();
