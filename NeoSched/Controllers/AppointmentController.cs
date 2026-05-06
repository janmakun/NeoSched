    using Microsoft.AspNetCore.Mvc;
    using MongoDB.Driver;
    using NeoSched.Data;
    using NeoSched.Interface;
    using NeoSched.Models;

    namespace NeoSched.Controllers
    {
        public class AppointmentController : Controller
        {
            private readonly INeoSched _db;
            private readonly IAppointmentService _apptService;
            private bool HasValidFlow(string expectedKey)
            {
                return TempData.ContainsKey(expectedKey) && TempData[expectedKey]?.ToString() == "true";
            }
            private void AllowNextStep(string key)
            {
                TempData[key] = "true";
                TempData.Keep(key); // keep it available for the next request
            }

        public AppointmentController(INeoSched db, IAppointmentService apptService)
            {
                _db = db;
                _apptService = apptService;
            }

            // STEP 1 - Welcome
            public IActionResult Index()
            {
                AllowNextStep("step1Done");
                return View();
            }

            // STEP 2 - Personal Details
            [HttpGet]
            public IActionResult PersonalDetails(string patientType)
            {
                if (!HasValidFlow("step1Done"))
                    return RedirectToAction("Index");

                TempData.Keep("step1Done");
                AllowNextStep("step2Done");
                ViewBag.PatientType = patientType;
                return View();
            }

            // STEP 3 - Appointment Details
            [HttpGet]
            public IActionResult AppointmentDetails(
                string patientType,
                string firstName,
                string lastName,
                string email,
                string phone,
                string dob,
                string gender,
                string age,
                string address)
            {
                if (!HasValidFlow("step2Done"))
                    return RedirectToAction("Index");
                if (patientType == "existing")
                {
                    string fullname = (firstName + " " + lastName).Trim();
                    var patient = _db.GetCredentials(fullname);

                    if (patient == null)
                    {
                        ViewBag.PatientType = patientType;
                        ViewBag.Error = "No existing patient record found. Please check your details.";
                        return View("PersonalDetails");
                    }

                    if (!patient.email.Equals(email, StringComparison.OrdinalIgnoreCase))
                    {
                        ViewBag.PatientType = patientType;
                        ViewBag.Error = "Email does not match our records. Please check your details.";
                        return View("PersonalDetails");
                    }

                    // Pre-fill from DB
                    ViewBag.PatientType = patientType;
                    ViewBag.FirstName = firstName;
                    ViewBag.LastName = lastName;
                    ViewBag.Email = patient.email;
                    ViewBag.Phone = patient.cellphonenumber;
                    ViewBag.Dob = patient.dob;
                    ViewBag.Gender = patient.gender;
                    ViewBag.Age = patient.age;
                    ViewBag.Address = patient.address;
                }
                else
                {
                    // NEW PATIENT — check if already registered
                    string fullname = (firstName + " " + lastName).Trim();
                    var existing = _db.GetCredentials(fullname);

                    if (existing != null &&
                        existing.email.Equals(email, StringComparison.OrdinalIgnoreCase) &&
                        existing.cellphonenumber == phone)
                    {
                        ViewBag.PatientType = patientType;
                        ViewBag.Error = "This patient is already registered. Please use 'Existing Patient' instead.";
                        return View("PersonalDetails");
                    }

                    // Save new patient to MongoDB
                    var newPatient = new Credentials
                    {
                        fullname = fullname,
                        email = email,
                        cellphonenumber = phone,
                        dob = dob,
                        gender = gender,
                        age = int.TryParse(age, out int parsedAge) ? parsedAge : 0,
                        address = address
                    };

                    _db.Create(newPatient);

                    // Pass along to next step
                    ViewBag.PatientType = patientType;
                    ViewBag.FirstName = firstName;
                    ViewBag.LastName = lastName;
                    ViewBag.Email = email;
                    ViewBag.Phone = phone;
                    ViewBag.Dob = dob;
                    ViewBag.Gender = gender;
                    ViewBag.Age = age;
                    ViewBag.Address = address;
                }
                AllowNextStep("step3Done");
                return View();
            }

            // FINAL SUBMIT
            [HttpPost]
            public IActionResult BookAppointment(
                string patientType,
                string firstName,
                string lastName,
                string email,
                string phone,
                string dob,
                string gender,
                int age,    
                string address,
                string apptDate,
                string apptTime,
                string reason)
            {
                if (!HasValidFlow("step3Done"))
                    return RedirectToAction("Index");

                if (string.IsNullOrWhiteSpace(reason))
                {
                    ViewBag.PatientType = patientType;
                    ViewBag.FirstName = firstName;
                    ViewBag.LastName = lastName;
                    ViewBag.Email = email;
                    ViewBag.Phone = phone;
                    ViewBag.Dob = dob;
                    ViewBag.Gender = gender;
                    ViewBag.Age = age;
                    ViewBag.Address = address;
                    ViewBag.SlotError = "Please select a procedure/service before booking.";
                    return View("AppointmentDetails");
                }

                // Prevent same-day double booking for the same patient
                var existingBookings = _apptService.GetByPatientEmail(email);
                bool alreadyBookedToday = existingBookings.Any(a =>
                    a.ApptDate == apptDate &&
                    a.Status != "Cancelled");

                if (alreadyBookedToday)
                {
                    ViewBag.PatientType = patientType;
                    ViewBag.FirstName = firstName;
                    ViewBag.LastName = lastName;
                    ViewBag.Email = email;
                    ViewBag.Phone = phone;
                    ViewBag.Dob = dob;
                    ViewBag.Gender = gender;
                    ViewBag.Age = age;
                    ViewBag.Address = address;
                    ViewBag.SlotError = $"You already have an appointment booked on {apptDate}. " +
                                         "Please wait for it to be resolved before booking again.";
                    return View("AppointmentDetails");
                }

                // ✅ Check if slot is already taken
                if (_apptService.IsSlotTaken(apptDate, apptTime))
                {
                    // Re-populate ViewBag so the form re-renders correctly
                    ViewBag.PatientType = patientType;
                    ViewBag.FirstName = firstName;
                    ViewBag.LastName = lastName;
                    ViewBag.Email = email;
                    ViewBag.Phone = phone;
                    ViewBag.Dob = dob;
                    ViewBag.Gender = gender;
                    ViewBag.Age = age;
                    ViewBag.Address = address;
                    ViewBag.SlotError = $"The {apptTime} slot on {apptDate} is already taken. Please choose another time.";
                    return View("AppointmentDetails");
                }

                var appointment = new Appointment
                {
                    PatientName = (firstName + " " + lastName).Trim(),
                    Email = email,
                    Phone = phone,
                    Service = reason,
                    ApptDate = apptDate,
                    ApptTime = apptTime,
                    PatientType = patientType,
                    Status = "Pending",
                    BookedAt = DateTime.UtcNow
                };

            // Auto-reactivate patient if they were set inactive
            var bookingPatient = _db.GetCredentialsByEmail(email);
            if (bookingPatient != null && !bookingPatient.IsActive)
                _db.UpdateActiveStatus(bookingPatient._id, true);

            _apptService.Book(appointment);

            TempData["PatientName"] = appointment.PatientName;
                TempData["ApptDate"] = apptDate;
                TempData["ApptTime"] = apptTime;
                TempData["Service"] = reason;
                AllowNextStep("step4Done");
                return RedirectToAction("Success");
            }
            // SUCCESS
            public IActionResult Success()
            {
                if (!HasValidFlow("step4Done"))
                    return RedirectToAction("Index");
                return View();
            }

            // API — returns booked time slots for a given date (called by calendar.js)
            [HttpGet]
            public IActionResult GetBookedSlots(string date)
            {
                if (string.IsNullOrEmpty(date))
                    return Json(new List<string>());

                var booked = _apptService.GetByDate(date)
                    .Where(a => a.Status != "Cancelled")
                    .Select(a => a.ApptTime)
                    .ToList();

                return Json(booked);
            }
        }
    }