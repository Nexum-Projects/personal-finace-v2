import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ResendEmailService {
  private readonly apiKey: string;

  private readonly fromEmail: string;

  private readonly fromName: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('RESEND_API_KEY', '');
    this.fromEmail = this.configService.get<string>('RESEND_EMAIL_FROM', '');
    this.fromName = this.configService.get<string>(
      'RESEND_EMAIL_FROM_NAME',
      'Personal Finance',
    );
  }

  async sendEmail(
    toEmail: string,
    subject: string,
    html: string,
  ): Promise<string> {
    if (!this.fromEmail.trim()) {
      throw new Error(
        'Resend from email is not configured (RESEND_EMAIL_FROM)',
      );
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: [toEmail],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to send email');
    }

    const payload = (await response.json()) as { id?: string };
    if (!payload.id) {
      throw new Error('Resend returned empty response');
    }

    return payload.id;
  }
}
