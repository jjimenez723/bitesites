// The invoice email: branded HTML + plain text, PDF attached, sent through Resend.
//
// The payment area mirrors the PDF exactly (see paymentNotice in billing-pdf.js):
// bank-first Pay Now buttons when autopay is off and a pay link exists — "Pay by
// bank (ACH)" primary, "Pay by card" secondary (billing-pay-options.js) — an
// autopay notice when it is on, and Zelle/check details either way.

import { readFileSync } from 'node:fs';
import { BILLING_ISSUER, formatLongDate, formatMoney } from './billing-math.js';
import { invoiceFilename, paymentNotice } from './billing-pdf.js';
import { resendTagValue } from './email.js';

// The logo travels inside the message as an inline (CID) attachment, so it
// renders in every inbox without depending on a hosted URL. (The hosted copy at
// bitesites.org/email/ 404'd until the billing deploy, which left a broken image
// in the header.) The 240px PNG is shown at 112px for sharp retina rendering.
export const INVOICE_LOGO_CID = 'bitesites-logo';
const INVOICE_LOGO_PNG = readFileSync(new URL('./billing-assets/bitesites-invoice-logo.png', import.meta.url));

const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const escapeHtml = value => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const lineAmount = (invoice, line) => (line.kind === 'leads' && (invoice.leadCount === null || invoice.leadCount === undefined)
  ? '—'
  : formatMoney(line.amountCents));

export const invoiceSubject = invoice =>
  `Your BiteSites invoice for ${invoice.periodLabel} (#${invoice.number}) — ${formatMoney(invoice.totalCents)}`;

/** True when the lead line catches up on every lead to date (a client's first invoice). */
const isCatchUp = invoice => invoice?.leadsCatchUp === true
  && (invoice.lineItems || []).some(line => line.kind === 'leads');

/**
 * Builds the Resend message for an invoice.
 * `pdf` is the rendered PDF Buffer; it is attached as base64.
 */
export function buildInvoiceEmail({ invoice, client, pdf, from, to = client?.billingEmails, replyTo = BILLING_ISSUER.email, issuer = BILLING_ISSUER, logoPng = INVOICE_LOGO_PNG }) {
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!recipients.length) throw new Error('This client has no billing email address.');
  if (!pdf?.length) throw new Error('The invoice PDF is missing.');
  const bccList = (Array.isArray(client?.bccEmails) ? client.bccEmails : []).filter(Boolean).filter(address => !recipients.includes(address));
  const notice = paymentNotice(invoice);
  const firstName = String(client?.contactName || '').trim().split(/\s+/)[0];
  const greetingName = firstName || (client?.name ? `${client.name} team` : 'there');
  const subject = invoiceSubject(invoice);
  const due = formatLongDate(invoice.dueDate);
  const showDue = due && !['autopay', 'paid', 'void'].includes(notice.kind);
  const catchUp = isCatchUp(invoice);
  const leadCount = Number(invoice.leadCount) || 0;
  const catchUpNote = catchUp
    ? `Since this is our first invoice, it also covers every lead we've sent your way so far (${leadCount} in total). From here on, each invoice will include just the previous month's leads.`
    : '';
  const pastDueLines = (invoice.lineItems || []).filter(line => line.kind === 'past_due' && Number(line.amountCents) > 0);
  const pastDueCents = pastDueLines.reduce((sum, line) => sum + Number(line.amountCents), 0);
  const pastDueNote = pastDueCents
    ? `Past-due notice: this invoice includes ${formatMoney(pastDueCents)} that is past due (${pastDueLines.map(line => line.description).join('; ')}). Please pay it along with this invoice. If it's already on its way, thank you!`
    : '';
  const intro = `Thanks for another great month working together! Your invoice for ${invoice.periodLabel} is attached as a PDF for your records.`;

  const rows = invoice.lineItems.map(line => `<tr>
      <td style="padding:12px 12px 12px 0;border-bottom:1px solid #e8e8e8;color:#222222;font-size:14px;line-height:20px;">${escapeHtml(line.description)}<div style="color:#8a8a8a;font-size:12px;line-height:18px;">${escapeHtml(line.periodLabel || invoice.periodLabel)}</div></td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid #e8e8e8;color:#222222;font-size:14px;line-height:20px;white-space:nowrap;">${escapeHtml(lineAmount(invoice, line))}</td>
    </tr>`).join('');

  // Colors go on bgcolor + background-color on BOTH the cell and the link:
  // Gmail strips the `background:` shorthand, which left the primary button
  // white with white text.
  const payNowButton = option => (option.primary
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0 0;"><tr><td bgcolor="#111111" style="border-radius:8px;background-color:#111111;"><a href="${escapeHtml(option.url)}" style="display:inline-block;padding:15px 34px;border:1px solid #111111;border-radius:8px;background-color:#111111;color:#ffffff;font-family:${font};font-size:16px;line-height:20px;font-weight:700;text-decoration:none;">${escapeHtml(option.label)}</a></td></tr></table><p style="margin:8px 0 0;color:#6b6b6b;font-size:13px;line-height:20px;">${escapeHtml(option.note)}</p>`
    : `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0 0;"><tr><td bgcolor="#ffffff" style="border-radius:8px;background-color:#ffffff;"><a href="${escapeHtml(option.url)}" style="display:inline-block;padding:10px 24px;border:1px solid #111111;border-radius:8px;background-color:#ffffff;color:#111111;font-family:${font};font-size:14px;line-height:18px;font-weight:600;text-decoration:none;">${escapeHtml(option.label)}</a></td></tr></table>`);
  const payNow = notice.kind === 'pay_now'
    ? `${notice.options.map(payNowButton).join('')}<p style="margin:14px 0 0;color:#6b6b6b;font-size:13px;line-height:20px;">Prefer Zelle or a check? That works too. The details are below.</p>`
    : '';
  const banner = ['autopay', 'paid', 'void'].includes(notice.kind)
    ? `<p style="margin:28px 0 0;padding:14px 16px;border:1px solid #e1e1e1;border-radius:10px;background-color:#fafafa;color:#222222;font-size:14px;line-height:21px;font-weight:600;">${escapeHtml(notice.text)}</p>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escapeHtml(subject)}</title></head>
<body bgcolor="#ffffff" style="margin:0;padding:0;background-color:#ffffff;color:#222222;font-family:${font};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">Here's your ${escapeHtml(invoice.periodLabel)} invoice: ${escapeHtml(formatMoney(invoice.totalCents))}${showDue ? `, due ${escapeHtml(due)}` : ''}. Thanks for working with us!&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;background-color:#ffffff;">
    <tr><td align="center" style="padding:40px 24px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:560px;">
        <tr><td style="padding:0 0 24px;border-bottom:1px solid #e8e8e8;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
            <td valign="middle"><a href="https://bitesites.org" style="text-decoration:none;"><img src="cid:${INVOICE_LOGO_CID}" width="112" height="112" alt="BiteSites" style="display:block;width:112px;height:112px;border:0;" /></a></td>
            <td valign="middle" align="right" style="color:#555555;font-size:12px;line-height:18px;">
              <strong style="display:block;color:#111111;font-size:15px;letter-spacing:.04em;">${escapeHtml(issuer.name)}</strong>
              ${escapeHtml(issuer.title)}<br>${escapeHtml(issuer.location)}<br>${escapeHtml(issuer.email)}<br>${escapeHtml(issuer.phone)}
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:36px 0 8px;">
          <p style="margin:0 0 6px;color:#777777;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Invoice #${escapeHtml(invoice.number)}</p>
          <h1 style="margin:0 0 18px;color:#111111;font-size:28px;line-height:35px;font-weight:700;letter-spacing:-.4px;">${escapeHtml(formatMoney(invoice.totalCents))} for ${escapeHtml(invoice.periodLabel)}</h1>
          <p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#3f3f3f;">Hi ${escapeHtml(greetingName)},</p>
          <p style="margin:0;font-size:16px;line-height:26px;color:#3f3f3f;">${escapeHtml(intro)}${showDue ? ` It's due by <strong style="color:#222222;">${escapeHtml(due)}</strong>${notice.kind === 'pay_now' ? ', and you can pay in a couple of clicks below' : ''}.` : ''}</p>
          ${catchUpNote ? `<p style="margin:16px 0 0;font-size:16px;line-height:26px;color:#3f3f3f;">${escapeHtml(catchUpNote)}</p>` : ''}
          ${pastDueNote ? `<p style="margin:20px 0 0;padding:14px 16px;border:1px solid #e5c9c9;border-radius:10px;background-color:#fdf3f3;color:#7a1f1f;font-size:14px;line-height:21px;font-weight:600;">${escapeHtml(pastDueNote)}</p>` : ''}
          ${payNow}${banner}
        </td></tr>
        <tr><td style="padding:28px 0 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e8e8e8;">
            ${rows}
            <tr><td style="padding:14px 12px 0 0;color:#111111;font-size:15px;font-weight:700;">Total</td><td align="right" style="padding:14px 0 0;color:#111111;font-size:15px;font-weight:700;white-space:nowrap;">${escapeHtml(formatMoney(invoice.totalCents))}</td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:32px 0 0;">
          <p style="margin:0 0 6px;color:#111111;font-size:14px;font-weight:700;">Other ways to pay</p>
          <p style="margin:0;color:#3f3f3f;font-size:14px;line-height:22px;"><strong>Zelle:</strong> ${escapeHtml(issuer.zelle)}<br><strong>Checks payable to:</strong> ${escapeHtml(issuer.checksPayableTo)}<br><strong>Terms:</strong> ${escapeHtml(client?.terms || invoice.terms || '')}</p>
        </td></tr>
        <tr><td style="padding:32px 0 0;">
          <p style="margin:0 0 4px;color:#3f3f3f;font-size:15px;line-height:24px;">${escapeHtml(issuer.thankYou)}</p>
          <p style="margin:0 0 22px;color:#3f3f3f;font-size:15px;line-height:24px;">${escapeHtml(issuer.signature)}</p>
          <p style="margin:0;padding:20px 0 0;border-top:1px solid #e8e8e8;color:#777777;font-size:12px;line-height:19px;">Questions about anything on this invoice? Just reply to this email and we'll be happy to help. BiteSites · ${escapeHtml(issuer.location)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const textLines = invoice.lineItems.map(line => `- ${line.description} (${line.periodLabel || invoice.periodLabel}): ${lineAmount(invoice, line)}`);
  const text = [
    `Hi ${greetingName},`,
    '',
    intro,
    ...(catchUpNote ? ['', catchUpNote] : []),
    ...(pastDueNote ? ['', pastDueNote] : []),
    '',
    `Invoice #${invoice.number}`,
    ...textLines,
    `Total: ${formatMoney(invoice.totalCents)}`,
    '',
    ...(notice.kind === 'pay_now' ? notice.options.map(option => `${option.label}: ${option.url}`) : [notice.text]),
    showDue ? `Due by ${due}.` : '',
    '',
    'Other ways to pay:',
    `Zelle: ${issuer.zelle}`,
    `Checks payable to: ${issuer.checksPayableTo}`,
    `Terms: ${client?.terms || invoice.terms || ''}`,
    '',
    issuer.thankYou,
    issuer.signature,
    '',
    `${issuer.name} · ${issuer.title}`,
    `${issuer.email} · ${issuer.phone}`
  ].filter((line, index, all) => !(line === '' && all[index - 1] === '')).join('\n');

  return {
    from,
    to: recipients,
    ...(bccList.length ? { bcc: bccList } : {}),
    subject,
    html,
    text,
    reply_to: replyTo,
    attachments: [
      { filename: invoiceFilename(invoice), content: Buffer.from(pdf).toString('base64') },
      { filename: 'bitesites-logo.png', content: Buffer.from(logoPng).toString('base64'), content_id: INVOICE_LOGO_CID }
    ],
    tags: [
      { name: 'stream', value: 'transactional' },
      { name: 'category', value: 'invoice' },
      { name: 'invoice', value: resendTagValue(`${invoice.clientId || 'client'}-${invoice.number}`) }
    ]
  };
}
