using Microsoft.AspNetCore.Mvc;
using NeoSched.Interface;

namespace NeoSched.Controllers
{
    public class OtpController : Controller
    {
        private readonly IEmailService _emailService;
        private readonly INeoSched _db;

        public OtpController(IEmailService emailService, INeoSched db)
        {
            _emailService = emailService;
            _db = db;
        }

        [HttpPost]
        public async Task<IActionResult> SendOtp([FromBody] SendOtpRequest request)
        {
            if (string.IsNullOrWhiteSpace(request?.Email))
                return BadRequest(new { success = false, message = "Email is required." });

            // ✅ Check if email OR phone already exists in the database
            if (!string.IsNullOrWhiteSpace(request.Phone) &&
                _db.ExistsByEmailOrPhone(request.Email, request.Phone))
            {
                return BadRequest(new
                {
                    success = false,
                    message = "This email or phone number is already registered. " +
                              "Please use 'Existing Patient' instead."
                });
            }

            var otp = new Random().Next(100000, 999999).ToString();

            HttpContext.Session.SetString("Otp_Code", otp);
            HttpContext.Session.SetString("Otp_Email", request.Email);
            HttpContext.Session.SetString("Otp_Expiry",
                DateTime.UtcNow.AddMinutes(5).ToString("o"));

            try
            {
                await _emailService.SendOtpAsync(request.Email, otp);
                return Ok(new { success = true, message = "OTP sent." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Failed to send email. " + ex.Message
                });
            }
        }

        [HttpPost]
        public IActionResult VerifyOtp([FromBody] VerifyOtpRequest request)
        {
            var storedOtp = HttpContext.Session.GetString("Otp_Code");
            var storedEmail = HttpContext.Session.GetString("Otp_Email");
            var expiryStr = HttpContext.Session.GetString("Otp_Expiry");

            if (storedOtp == null || storedEmail == null || expiryStr == null)
                return BadRequest(new
                {
                    success = false,
                    message = "No OTP found. Please request a new code."
                });

            if (!storedEmail.Equals(request.Email, StringComparison.OrdinalIgnoreCase))
                return BadRequest(new { success = false, message = "Email mismatch." });

            if (DateTime.UtcNow > DateTime.Parse(expiryStr))
                return BadRequest(new
                {
                    success = false,
                    message = "OTP has expired. Please request a new code."
                });

            if (storedOtp != request.Code)
                return BadRequest(new
                {
                    success = false,
                    message = "Incorrect code. Please try again."
                });

            HttpContext.Session.Remove("Otp_Code");
            HttpContext.Session.Remove("Otp_Email");
            HttpContext.Session.Remove("Otp_Expiry");

            return Ok(new { success = true });
        }

        // ── Also add real-time check endpoint ──────────
        [HttpPost]
        public IActionResult CheckDuplicate([FromBody] CheckDuplicateRequest request)
        {
            if (string.IsNullOrWhiteSpace(request?.Email) &&
                string.IsNullOrWhiteSpace(request?.Phone))
                return Ok(new { exists = false });

            var exists = _db.ExistsByEmailOrPhone(
                request.Email ?? "",
                request.Phone ?? "");

            return Ok(new { exists });
        }
    }

    public class SendOtpRequest { public string Email { get; set; } public string Phone { get; set; } }
    public class VerifyOtpRequest { public string Email { get; set; } public string Code { get; set; } }
    public class CheckDuplicateRequest { public string Email { get; set; } public string Phone { get; set; } }
}