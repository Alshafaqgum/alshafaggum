import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Resend } from 'resend';

interface ContactPayload {
  name?: unknown;
  company?: unknown;
  email?: unknown;
  phone?: unknown;
  country?: unknown;
  inquiryType?: unknown;
  productInterest?: unknown;
  message?: unknown;
  language?: unknown;
  website?: unknown;
}

const limits = {
  name: 100,
  company: 150,
  email: 254,
  phone: 50,
  country: 100,
  interest: 100,
  message: 5000,
};

function text(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (req.body ?? {}) as ContactPayload;

  if (text(body.website, 500).length > 0) {
    return res.status(200).json({ ok: true });
  }

  const name = text(body.name, limits.name);
  const company = text(body.company, limits.company);
  const email = text(body.email, limits.email);
  const phone = text(body.phone, limits.phone);
  const country = text(body.country, limits.country);
  const productInterest = text(body.inquiryType || body.productInterest, limits.interest);
  const message = text(body.message, limits.message);
  const language = body.language === 'ar' ? 'Arabic (RTL)' : 'English (LTR)';

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email) || email.length > limits.email) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  if (
    (typeof body.name === 'string' && body.name.trim().length > limits.name) ||
    (typeof body.company === 'string' && body.company.trim().length > limits.company) ||
    (typeof body.email === 'string' && body.email.trim().length > limits.email) ||
    (typeof body.phone === 'string' && body.phone.trim().length > limits.phone) ||
    (typeof body.country === 'string' && body.country.trim().length > limits.country) ||
    ((typeof body.inquiryType === 'string' && body.inquiryType.trim().length > limits.interest) ||
      (typeof body.productInterest === 'string' && body.productInterest.trim().length > limits.interest)) ||
    (typeof body.message === 'string' && body.message.trim().length > limits.message)
  ) {
    return res.status(400).json({ error: 'One or more fields exceed the allowed length.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  const to = process.env.CONTACT_TO_EMAIL;

  if (!apiKey || !from || !to) {
    console.error('Missing Resend contact environment variables');
    return res.status(500).json({ error: 'Email service is not configured.' });
  }

  const safe = {
    name: escapeHtml(name),
    company: escapeHtml(company || 'Not provided'),
    email: escapeHtml(email),
    phone: escapeHtml(phone || 'Not provided'),
    country: escapeHtml(country || 'Not provided'),
    productInterest: escapeHtml(productInterest || 'Not specified'),
    language: escapeHtml(language),
    message: escapeHtml(message).replace(/\r?\n/g, '<br />'),
  };

  const html = `
    <div style="font-family:Arial,sans-serif;color:#172033;max-width:680px;margin:0 auto">
      <h1 style="font-size:22px;margin-bottom:20px">New B2B Website Inquiry</h1>
      <table role="presentation" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;border:1px solid #e5e7eb">
        <tr><td style="font-weight:bold;width:180px;border-bottom:1px solid #e5e7eb">Name</td><td style="border-bottom:1px solid #e5e7eb">${safe.name}</td></tr>
        <tr><td style="font-weight:bold;border-bottom:1px solid #e5e7eb">Company</td><td style="border-bottom:1px solid #e5e7eb">${safe.company}</td></tr>
        <tr><td style="font-weight:bold;border-bottom:1px solid #e5e7eb">Email</td><td style="border-bottom:1px solid #e5e7eb">${safe.email}</td></tr>
        <tr><td style="font-weight:bold;border-bottom:1px solid #e5e7eb">Phone</td><td style="border-bottom:1px solid #e5e7eb">${safe.phone}</td></tr>
        <tr><td style="font-weight:bold;border-bottom:1px solid #e5e7eb">Country</td><td style="border-bottom:1px solid #e5e7eb">${safe.country}</td></tr>
        <tr><td style="font-weight:bold;border-bottom:1px solid #e5e7eb">Product / Inquiry Type</td><td style="border-bottom:1px solid #e5e7eb">${safe.productInterest}</td></tr>
        <tr><td style="font-weight:bold;border-bottom:1px solid #e5e7eb">Language</td><td style="border-bottom:1px solid #e5e7eb">${safe.language}</td></tr>
        <tr><td style="font-weight:bold;vertical-align:top">Message</td><td>${safe.message}</td></tr>
      </table>
    </div>
  `;

  const textBody = [
    'New B2B Website Inquiry',
    '',
    `Name: ${name}`,
    `Company: ${company || 'Not provided'}`,
    `Email: ${email}`,
    `Phone: ${phone || 'Not provided'}`,
    `Country: ${country || 'Not provided'}`,
    `Product / Inquiry Type: ${productInterest || 'Not specified'}`,
    `Language: ${language}`,
    '',
    'Message:',
    message,
  ].join('\n');

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `Website inquiry from ${name}`,
      html,
      text: textBody,
    });

    if (error) {
      console.error('Resend send failed:', error);
      return res.status(502).json({ error: 'Email delivery failed.' });
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Contact API error:', error);
    return res.status(500).json({ error: 'Email delivery failed.' });
  }
}
