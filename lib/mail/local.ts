import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import type { MailMessage, Mailer } from './mailer';

/**
 * Development mail: each message is written to `.data/mail` as an `.eml`
 * file, which any mail app can open. Nothing leaves the machine.
 */
export class LocalMailer implements Mailer {
  private readonly root: string;
  private readonly transport = nodemailer.createTransport({ streamTransport: true, buffer: true });

  constructor(root = process.env.LOCAL_MAIL_DIR ?? path.join(process.cwd(), '.data', 'mail')) {
    this.root = path.resolve(root);
  }

  async send(message: MailMessage): Promise<void> {
    const info = await this.transport.sendMail({ from: 'Maison <maison@localhost>', ...message });
    await mkdir(this.root, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(this.root, `${stamp}-${message.to.replace(/[^\w.@-]/g, '_')}.eml`);
    await writeFile(file, info.message as Buffer);
    console.info(`[mail] wrote ${file}`);
  }
}
