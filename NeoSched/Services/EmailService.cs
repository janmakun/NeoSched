using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;
using NeoSched.Interface;
using NeoSched.Models;

namespace NeoSched.Services
{
    public class EmailService : IEmailService
    {
        private readonly EmailSettings _settings;

        public EmailService(IOptions<EmailSettings> settings)
        {
            _settings = settings.Value;
        }

        // ── SHARED SMTP SENDER ───────────────────────────────────────
        private async Task SendAsync(MimeMessage message)
        {
            using var smtp = new SmtpClient();
            try
            {
                await smtp.ConnectAsync(
                    _settings.SmtpHost,
                    _settings.SmtpPort,
                    SecureSocketOptions.StartTls);

                await smtp.AuthenticateAsync(
                    _settings.SenderEmail,
                    _settings.AppPassword);

                await smtp.SendAsync(message);
                await smtp.DisconnectAsync(true);
            }
            catch (MailKit.Net.Smtp.SmtpCommandException ex)
            {
                // SMTP server rejected the recipient address
                throw new Exception(
                    $"The email address '{message.To}' could not be reached. " +
                    $"Please check the address and try again. ({ex.StatusCode})",
                    ex);
            }
            catch (MailKit.Net.Smtp.SmtpProtocolException ex)
            {
                throw new Exception(
                    "A mail server error occurred. Please try again later.",
                    ex);
            }
            catch (Exception ex)
            {
                throw new Exception(
                    "Failed to send email. Please check your connection and try again. " +
                    ex.Message,
                    ex);
            }
        }

        // ── SEND OTP ─────────────────────────────────────────────────
        public async Task SendOtpAsync(string toEmail, string otp)
        {
            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(_settings.SenderName, _settings.SenderEmail));
            message.To.Add(MailboxAddress.Parse(toEmail));
            message.Subject = "Your NeoSched Verification Code";

            message.Body = new TextPart("html")
            {
                Text = $@"
                <div style='font-family:Nunito,sans-serif;max-width:480px;margin:auto;
                            padding:40px 32px;border-radius:16px;border:1px solid #e2e8f0;'>
                    <h2 style='color:#1e3a6e;margin-bottom:8px;'>NeoSched</h2>
                    <p style='color:#6b7280;margin-bottom:24px;'>
                        Use the code below to verify your identity.
                    </p>
                    <div style='background:#f0f6fb;border-radius:12px;padding:24px;
                                text-align:center;margin-bottom:24px;'>
                        <span style='font-size:40px;font-weight:900;letter-spacing:10px;
                                     color:#2d6be4;'>{otp}</span>
                    </div>
                    <p style='color:#6b7280;font-size:13px;'>
                        This code expires in <strong>5 minutes</strong>.
                        Do not share it with anyone.
                    </p>
                </div>"
            };

            await SendAsync(message);
        }

        // ── APPROVAL EMAIL ───────────────────────────────────────────
        public async Task SendApprovalEmailAsync(
            string toEmail, string patientName,
            string service, string date, string time)
        {
            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(_settings.SenderName, _settings.SenderEmail));
            message.To.Add(MailboxAddress.Parse(toEmail));
            message.Subject = "Your NeoSched Appointment is Confirmed!";

            message.Body = new TextPart("html")
            {
                Text = $@"
                <div style='font-family:Nunito,sans-serif;max-width:480px;margin:auto;
                            padding:40px 32px;border-radius:16px;border:1px solid #e2e8f0;'>
                    <h2 style='color:#1e3a6e;margin-bottom:8px;'>NeoSched</h2>
                    <p style='color:#6b7280;margin-bottom:24px;'>
                        Hi <strong>{patientName}</strong>, your appointment has been confirmed!
                    </p>
                    <div style='background:#dcfce7;border-radius:12px;padding:24px;
                                margin-bottom:24px;'>
                        <p style='margin:0 0 8px;font-weight:800;color:#15803d;font-size:18px;'>
                            ✓ Appointment Confirmed
                        </p>
                        <p style='margin:4px 0;color:#374151;'>
                            <strong>Service:</strong> {service}
                        </p>
                        <p style='margin:4px 0;color:#374151;'>
                            <strong>Date:</strong> {date}
                        </p>
                        <p style='margin:4px 0;color:#374151;'>
                            <strong>Time:</strong> {time}
                        </p>
                    </div>
                    <p style='color:#6b7280;font-size:13px;'>
                        Please arrive 10 minutes before your scheduled time.
                    </p>
                </div>"
            };

            await SendAsync(message);
        }

        // ── CANCELLATION EMAIL ───────────────────────────────────────
        public async Task SendCancellationEmailAsync(
            string toEmail, string patientName,
            string service, string date, string time)
        {
            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(_settings.SenderName, _settings.SenderEmail));
            message.To.Add(MailboxAddress.Parse(toEmail));
            message.Subject = "Your NeoSched Appointment has been Cancelled";

            message.Body = new TextPart("html")
            {
                Text = $@"
                <div style='font-family:Nunito,sans-serif;max-width:480px;margin:auto;
                            padding:40px 32px;border-radius:16px;border:1px solid #e2e8f0;'>
                    <h2 style='color:#1e3a6e;margin-bottom:8px;'>NeoSched</h2>
                    <p style='color:#6b7280;margin-bottom:24px;'>
                        Hi <strong>{patientName}</strong>, unfortunately your appointment
                        has been cancelled.
                    </p>
                    <div style='background:#fee2e2;border-radius:12px;padding:24px;
                                margin-bottom:24px;'>
                        <p style='margin:0 0 8px;font-weight:800;color:#b91c1c;font-size:18px;'>
                            ✕ Appointment Cancelled
                        </p>
                        <p style='margin:4px 0;color:#374151;'>
                            <strong>Service:</strong> {service}
                        </p>
                        <p style='margin:4px 0;color:#374151;'>
                            <strong>Date:</strong> {date}
                        </p>
                        <p style='margin:4px 0;color:#374151;'>
                            <strong>Time:</strong> {time}
                        </p>
                    </div>
                    <p style='color:#6b7280;font-size:13px;'>
                        Please contact us to reschedule your appointment.
                    </p>
                </div>"
            };

            await SendAsync(message);
        }
    }
}
