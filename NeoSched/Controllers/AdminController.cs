using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NeoSched.Interface;
using NeoSched.Models;
using System.Security.Claims;

namespace NeoSched.Controllers
{
    public class AdminController : Controller
    {
        private readonly IAdminService _adminService;
        private readonly IAppointmentService _apptService;
        private readonly IEmailService _emailService;
        private readonly INeoSched _db;

        public AdminController(
            IAdminService adminService,
            IAppointmentService apptService,
            IEmailService emailService,
            INeoSched db)
        {
            _adminService = adminService;
            _apptService = apptService;
            _emailService = emailService;
            _db = db;
        }

        // ── LOGIN ────────────────────────────────────────
        [HttpGet]
        public IActionResult Login()
        {
            if (User.Identity?.IsAuthenticated == true)
                return RedirectToAction("Dashboard");
            return View();
        }

        [HttpPost]
        public async Task<IActionResult> Login(string username, string password)
        {
            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
            {
                ViewBag.Error = "Please enter your username and password.";
                return View();
            }

            var admin = _adminService.GetByUsername(username);
            if (admin == null || !_adminService.ValidatePassword(password, admin.PasswordHash))
            {
                ViewBag.Error = "Invalid username or password.";
                return View();
            }

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.Name,           admin.Username),
                new Claim(ClaimTypes.Role,           admin.Role),
                new Claim("FullName",                admin.FullName),
                new Claim(ClaimTypes.NameIdentifier, admin.Id)
            };

            var identity = new ClaimsIdentity(claims, "AdminCookie");
            var principal = new ClaimsPrincipal(identity);
            await HttpContext.SignInAsync("AdminCookie", principal);

            return RedirectToAction("Dashboard");
        }

        // ── DASHBOARD ────────────────────────────────────
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult Dashboard()
        {
            var allAppts = _apptService.GetAll();
            var allPatients = _db.GetAllCredentials();
            var today = DateTime.Now.ToString("yyyy-MM-dd");

            ViewBag.AdminName = User.FindFirst("FullName")?.Value;
            ViewBag.TotalPatients = allPatients.Count();
            ViewBag.TodayCount = allAppts.Count(a => a.ApptDate == today);
            ViewBag.Pending = allAppts.Count(a => a.Status == "Pending");
            ViewBag.Approved = allAppts.Count(a => a.Status == "Approved");
            ViewBag.Cancelled = allAppts.Count(a => a.Status == "Cancelled");

            var serviceData = allAppts
                .GroupBy(a => a.Service)
                .Select(g => new { service = g.Key, count = g.Count() })
                .OrderByDescending(x => x.count)
                .ToList();

            ViewBag.ServiceLabels = System.Text.Json.JsonSerializer.Serialize(
                serviceData.Select(x => x.service).ToList());
            ViewBag.ServiceCounts = System.Text.Json.JsonSerializer.Serialize(
                serviceData.Select(x => x.count).ToList());

            return View();
        }

        // ── PATIENT MANAGEMENT ───────────────────────────
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult PatientManagement() => View();

        // API — get all patients as JSON
        //[HttpGet]
        //[Authorize(AuthenticationSchemes = "AdminCookie")]
        //public IActionResult GetPatientsJson()
        //{
        //    var allAppts = _apptService.GetAll();
        //    var today = DateTime.UtcNow;

        //    var result = _db.GetAllCredentials()
        //        .Where(p => !string.IsNullOrWhiteSpace(p.fullname))
        //        .Select(p =>
        //        {
        //            // Find this patient's most recent non-cancelled appointment
        //            var lastAppt = allAppts
        //                .Where(a => string.Equals(a.Email, p.email,
        //                            StringComparison.OrdinalIgnoreCase)
        //                         && a.Status != "Cancelled")
        //                .OrderByDescending(a => a.BookedAt)
        //                .FirstOrDefault();

        //            // Auto-deactivate if no appointment in the last 30 days
        //            bool hasRecentAppt = lastAppt != null
        //                && lastAppt.BookedAt >= today.AddDays(-30);

        //            //if (p.IsActive && !hasRecentAppt)
        //            //{
        //            //    p.IsActive = false;
        //            //    _db.UpdateActiveStatus(p._id, false);
        //            //}

        //            string lastApptDisplay = lastAppt != null
        //                ? DateTime.TryParse(lastAppt.ApptDate, out var d)
        //                    ? d.ToString("MMM dd, yyyy")
        //                    : lastAppt.ApptDate
        //                : "No appointments";

        //            return new
        //            {
        //                id = p._id ?? "",
        //                fullname = p.fullname ?? "",
        //                email = p.email ?? "",
        //                cellphonenumber = p.cellphonenumber ?? "",
        //                dob = p.dob ?? "",
        //                age = p.age,
        //                gender = p.gender ?? "",
        //                address = p.address ?? "",
        //                isActive = p.IsActive,
        //                lastAppointment = lastApptDisplay
        //            };
        //        })
        //        .ToList();

        //    return Json(result);
        //}
        [HttpGet]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult GetPatientsJson()
        {
            var allAppts = _apptService.GetAll();

            var result = _db.GetAllCredentials()
                .Where(p => !string.IsNullOrWhiteSpace(p.fullname))
                .Select(p =>
                {
                    var lastAppt = allAppts
                        .Where(a => string.Equals(a.Email, p.email,
                                    StringComparison.OrdinalIgnoreCase)
                                 && a.Status != "Cancelled")
                        .OrderByDescending(a => a.BookedAt)
                        .FirstOrDefault();

                    string lastApptDisplay = lastAppt != null
                        ? DateTime.TryParse(lastAppt.ApptDate, out var d)
                            ? d.ToString("MMM dd, yyyy")
                            : lastAppt.ApptDate
                        : "No appointments";

                    return new
                    {
                        id = p._id ?? "",
                        fullname = p.fullname ?? "",
                        email = p.email ?? "",
                        cellphonenumber = p.cellphonenumber ?? "",
                        dob = p.dob ?? "",
                        age = p.age,
                        gender = p.gender ?? "",
                        address = p.address ?? "",
                        isActive = p.IsActive,       // respect whatever is stored in DB
                        lastAppointment = lastApptDisplay
                    };
                })
                .ToList();

            return Json(result);
        }

        // API — add patient manually (with proper duplicate check)
        [HttpPost]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult AddPatient([FromBody] Credentials patient)
        {
            if (patient == null || string.IsNullOrWhiteSpace(patient.fullname))
                return BadRequest(new { success = false, message = "Invalid patient data." });

            // Check by email — the most reliable unique identifier
            var byEmail = _db.GetCredentialsByEmail(patient.email);
            if (byEmail != null)
                return BadRequest(new { success = false, message = "A patient with this email already exists." });

            // Also check exact full-name match as a secondary guard
            var byName = _db.GetCredentials(patient.fullname);
            if (byName != null)
                return BadRequest(new { success = false, message = $"A patient named \"{patient.fullname}\" already exists." });

            _db.Create(patient); // RegisteredAt stamped inside Create()
            return Ok(new { success = true });
        }

        // API — update patient record
        [HttpPost]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult UpdatePatient([FromBody] Credentials patient)
        {
            if (patient == null || string.IsNullOrWhiteSpace(patient._id))
                return BadRequest(new { success = false, message = "Invalid patient data." });

            // If email changed, make sure it's not taken by another patient
            var byEmail = _db.GetCredentialsByEmail(patient.email);
            if (byEmail != null && byEmail._id != patient._id)
                return BadRequest(new { success = false, message = "Another patient already uses this email." });

            _db.Update(patient._id, patient);
            return Ok(new { success = true });
        }

        // API — delete patient by id
        [HttpPost]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult TogglePatientStatus([FromBody] ToggleStatusRequest req)
        {
            if (req == null || string.IsNullOrWhiteSpace(req.Id))
                return BadRequest(new { success = false, message = "Invalid request." });

            var patient = _db.GetCredentialsById(req.Id);
            if (patient == null)
                return BadRequest(new { success = false, message = "Patient not found." });

            _db.UpdateActiveStatus(req.Id, req.IsActive);
            return Ok(new { success = true, isActive = req.IsActive });
        }

        // API — get patient appointment history
        [HttpGet]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult GetPatientHistory(string email)
        {
            var history = _apptService.GetByPatientEmail(email)
                .Select(a => new {
                    date = a.ApptDate,
                    service = a.Service,
                    time = a.ApptTime,
                    status = a.Status
                }).ToList();
            return Json(history);
        }

        // ── APPOINTMENT MANAGEMENT ───────────────────────
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult AppointmentManagement() => View();

        [HttpGet]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult GetAppointmentsJson()
        {
            var list = _apptService.GetAll().Select(a => new {
                id = a.Id,
                patientName = a.PatientName,
                email = a.Email,
                phone = a.Phone,
                service = a.Service,
                apptDate = a.ApptDate,
                apptTime = a.ApptTime,
                status = a.Status,
                patientType = a.PatientType
            });
            return Json(list);
        }

        [HttpPost]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public IActionResult AddAppointment([FromBody] Appointment appt)
        {
            if (appt == null || string.IsNullOrWhiteSpace(appt.PatientName))
                return BadRequest(new { success = false, message = "Invalid data." });
            // Double booking on the same day
            if (!string.IsNullOrWhiteSpace(appt.Email))
            {
                var existingBookings = _apptService.GetByPatientEmail(appt.Email);
                bool alreadyBookedThatDay = existingBookings.Any(a =>
                    a.ApptDate == appt.ApptDate &&
                    a.Status != "Cancelled");

                if (alreadyBookedThatDay)
                    return BadRequest(new
                    {
                        success = false,
                        message = $"This patient already has an appointment on {appt.ApptDate}. " +
                                   "Please choose a different date."
                    });
            }
            if (_apptService.IsSlotTaken(appt.ApptDate, appt.ApptTime))
                return BadRequest(new
                {
                    success = false,
                    message = $"The {appt.ApptTime} slot on {appt.ApptDate} is already booked."
                });

            // Auto-reactivate patient if they were inactive
            if (!string.IsNullOrWhiteSpace(appt.Email))
            {
                var patient = _db.GetCredentialsByEmail(appt.Email);
                if (patient != null && !patient.IsActive)
                    _db.UpdateActiveStatus(patient._id, true);
            }

            appt.Status = "Pending";
            appt.BookedAt = DateTime.UtcNow;
            _apptService.Book(appt);
            return Ok(new { success = true });
        }

        [HttpPost]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public async Task<IActionResult> ApproveAppointment([FromBody] StatusRequest req)
        {
            var appt = _apptService.GetById(req.Id);
            if (appt == null)
                return Json(new { success = false, message = "Appointment not found." });

            _apptService.UpdateStatus(req.Id, "Approved");
            try { await _emailService.SendApprovalEmailAsync(appt.Email, appt.PatientName, appt.Service, appt.ApptDate, appt.ApptTime); }
            catch { }

            return Json(new { success = true });
        }

        [HttpPost]
        [Authorize(AuthenticationSchemes = "AdminCookie")]
        public async Task<IActionResult> CancelAppointment([FromBody] StatusRequest req)
        {
            var appt = _apptService.GetById(req.Id);
            if (appt == null)
                return Json(new { success = false, message = "Appointment not found." });

            _apptService.UpdateStatus(req.Id, "Cancelled");
            try { await _emailService.SendCancellationEmailAsync(appt.Email, appt.PatientName, appt.Service, appt.ApptDate, appt.ApptTime); }
            catch { }

            return Json(new { success = true });
        }


        // ── LOGOUT ───────────────────────────────────────
        public async Task<IActionResult> Logout()
        {
            await HttpContext.SignOutAsync("AdminCookie");
            return RedirectToAction("Login");
        }
    }

    public class StatusRequest { public string Id { get; set; } }
    public class DeleteRequest { public string Id { get; set; } }
    public class ToggleStatusRequest { public string Id { get; set; } public bool IsActive { get; set; } }
}