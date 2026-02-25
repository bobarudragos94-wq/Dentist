// Email abstraction - configure provider via env vars
// Supports: resend, postmark, mailgun, or console (dev)

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

type EmailProvider = 'resend' | 'postmark' | 'mailgun' | 'console';

function getProvider(): EmailProvider {
  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.POSTMARK_API_KEY) return 'postmark';
  if (process.env.MAILGUN_API_KEY) return 'mailgun';
  return 'console';
}

async function sendWithResend(options: EmailOptions): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'noreply@dentist.app',
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend error: ${res.status} ${body}`);
  }
}

async function sendWithPostmark(options: EmailOptions): Promise<void> {
  const res = await fetch('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: {
      'X-Postmark-Server-Token': process.env.POSTMARK_API_KEY!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      From: process.env.EMAIL_FROM || 'noreply@dentist.app',
      To: options.to,
      Subject: options.subject,
      HtmlBody: options.html,
      TextBody: options.text,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Postmark error: ${res.status} ${body}`);
  }
}

async function sendWithMailgun(options: EmailOptions): Promise<void> {
  const domain = process.env.MAILGUN_DOMAIN;
  const auth = Buffer.from(`api:${process.env.MAILGUN_API_KEY}`).toString('base64');
  const formData = new URLSearchParams();
  formData.append('from', process.env.EMAIL_FROM || `noreply@${domain}`);
  formData.append('to', options.to);
  formData.append('subject', options.subject);
  formData.append('html', options.html);
  if (options.text) formData.append('text', options.text);

  const res = await fetch(`https://api.mailgun.net/v3/${domain}/messages`, {
    method: 'POST',
    headers: { 'Authorization': `Basic ${auth}` },
    body: formData,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Mailgun error: ${res.status} ${body}`);
  }
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  const provider = getProvider();
  console.log(`[email] Sending via ${provider}: to=${options.to} subject="${options.subject}"`);

  switch (provider) {
    case 'resend':
      return sendWithResend(options);
    case 'postmark':
      return sendWithPostmark(options);
    case 'mailgun':
      return sendWithMailgun(options);
    case 'console':
      console.log(`[email][DEV] To: ${options.to}`);
      console.log(`[email][DEV] Subject: ${options.subject}`);
      console.log(`[email][DEV] Body: ${options.text || options.html}`);
      return;
  }
}

export function appointmentConfirmedEmail(patientName: string, clinicName: string, date: string, time: string): EmailOptions & { to: '' } {
  return {
    to: '' as any,
    subject: `Programare confirmată - ${clinicName}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Programare confirmată</h2>
        <p>Dragă ${patientName},</p>
        <p>Programarea dumneavoastră la <strong>${clinicName}</strong> a fost confirmată:</p>
        <p><strong>Data:</strong> ${date}<br><strong>Ora:</strong> ${time}</p>
        <p>Dacă aveți întrebări, vă rugăm să contactați clinica.</p>
        <p>Cu stimă,<br>${clinicName}</p>
      </div>
    `,
    text: `Programare confirmată\n\nDragă ${patientName},\nProgramarea la ${clinicName} a fost confirmată.\nData: ${date}\nOra: ${time}`,
  };
}

export function appointmentRequestReceivedEmail(patientName: string, clinicName: string, clinicPhone: string | null): EmailOptions & { to: '' } {
  return {
    to: '' as any,
    subject: `Cerere de programare primită - ${clinicName}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Cerere de programare primită</h2>
        <p>Dragă ${patientName},</p>
        <p>Am primit cererea dumneavoastră de programare la <strong>${clinicName}</strong>.</p>
        <p>Veți fi notificat/ă prin email când programarea va fi confirmată sau respinsă.</p>
        ${clinicPhone ? `<p>Pentru urgențe, sunați la: <strong>${clinicPhone}</strong></p>` : ''}
        <p>Cu stimă,<br>${clinicName}</p>
      </div>
    `,
    text: `Cerere de programare primită\n\nDragă ${patientName},\nAm primit cererea de programare la ${clinicName}.\n${clinicPhone ? `Pentru urgențe: ${clinicPhone}` : ''}`,
  };
}

export function appointmentReminderEmail(patientName: string, clinicName: string, date: string, time: string, procedureName: string): EmailOptions & { to: '' } {
  return {
    to: '' as any,
    subject: `Reminder programare mâine - ${clinicName}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Reminder programare</h2>
        <p>Dragă ${patientName},</p>
        <p>Vă reamintim că aveți o programare mâine la <strong>${clinicName}</strong>:</p>
        <p><strong>Data:</strong> ${date}<br><strong>Ora:</strong> ${time}<br><strong>Procedură:</strong> ${procedureName}</p>
        <p>Cu stimă,<br>${clinicName}</p>
      </div>
    `,
    text: `Reminder programare mâine\n\nDragă ${patientName},\nAveți o programare mâine la ${clinicName}.\nData: ${date}\nOra: ${time}\nProcedură: ${procedureName}`,
  };
}
