namespace NeoSched.Interface
{
    public interface IEmailService
    {
        Task SendOtpAsync(string toEmail, string otp);
        Task SendApprovalEmailAsync(string toEmail, string patientName,
                                    string service, string date, string time);
        Task SendCancellationEmailAsync(string toEmail, string patientName,
                                        string service, string date, string time);
    }
}