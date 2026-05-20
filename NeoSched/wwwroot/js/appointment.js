// ============================================
//  NEOSCHED - appointment.js
// ============================================

var selectedType = null;
var newOtpVerified = false;
var newOtpPending = false; // guard against double-fire at 6 digits

// ════════════════════════════════════════════
//  CUSTOM MODAL HELPERS — no Bootstrap needed
// ════════════════════════════════════════════
function showAlert(msg) {
    document.getElementById('alertModalMessage').textContent = msg;
    document.getElementById('alertModal').classList.add('active');
}

function closeAlertModal() {
    document.getElementById('alertModal').classList.remove('active');
}

function showServerError(msg) {
    document.getElementById('serverErrorMessage').textContent = msg;
    document.getElementById('serverErrorModal').classList.add('active');
}

function closeServerErrorModal() {
    document.getElementById('serverErrorModal').classList.remove('active');
}

// Keep old name as alias so any existing calls still work
function showEmailModal(msg) { showAlert(msg); }
function showErrorModal(msg) { showServerError(msg); }

// ── PATIENT TYPE SELECTION ───────────────────────
function selectType(type) {
    selectedType = type;
    document.getElementById('card-existing').classList.remove('selected');
    document.getElementById('card-new').classList.remove('selected');
    if (type === 'existing') {
        document.getElementById('card-existing').classList.add('selected');
    } else {
        document.getElementById('card-new').classList.add('selected');
    }
}

function handleContinue(event) {
    event.preventDefault();
    if (!selectedType) {
        showAlert('Please select a patient type first.');
        return;
    }
    window.location.href = '/Appointment/PersonalDetails?patientType=' + selectedType;
}

// ── SHARED HELPERS ───────────────────────────────
function resetSendBtn(btn) {
    btn.textContent = 'Send Code';
    btn.style.background = '';
    btn.disabled = false;
}

function startResendCountdown(btn) {
    var countdown = 60;
    var timer = setInterval(function () {
        countdown--;
        btn.textContent = 'Resend (' + countdown + 's)';
        if (countdown <= 0) {
            clearInterval(timer);
            resetSendBtn(btn);
        }
    }, 1000);
}

// ── AGE CALCULATOR ───────────────────────────────
function calculateAge(dobValue) {
    var ageInput = document.getElementById('ageInput');
    if (!dobValue || !ageInput) return;
    var today = new Date();
    var birth = new Date(dobValue);
    if (birth > today) { ageInput.value = ''; return; }
    var age = today.getFullYear() - birth.getFullYear();
    var monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age--;
    ageInput.value = age;
}

// ── APPOINTMENT DETAILS VALIDATION ───────────────
function validateAndSubmit() {
    var reason = document.getElementById('apptReason').value;
    var date = document.getElementById('apptDateHidden').value;
    var time = document.getElementById('apptTimeHidden').value;

    if (!reason) {
        showAlert('Please select a procedure or service first.');
        return;
    }
    if (!date) {
        showAlert('Please select an appointment date first.');
        return;
    }
    if (!time) {
        showAlert('Please select a preferred time slot.');
        return;
    }
    document.querySelector('form').submit();
}

// ════════════════════════════════════════════════
//  EXISTING PATIENT — SEND CODE
// ════════════════════════════════════════════════
function sendCode() {
    var emailInput = document.getElementById('emailInput');
    var codeInput = document.getElementById('codeInput');
    var btn = document.querySelector('.btn-send-code');

    if (!emailInput || !emailInput.value.trim()) {
        showAlert('Please enter your email address first.');
        return;
    }
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(emailInput.value.trim())) {
        showAlert('Please enter a valid email address.');
        return;
    }

    btn.textContent = 'Sending...';
    btn.disabled = true;

    fetch('/Otp/SendOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.value.trim(), phone: '' })
    })
        .then(function (res) {
            return res.json().then(function (data) { return { ok: res.ok, data: data }; });
        })
        .then(function (result) {
            if (result.ok) {
                btn.textContent = 'Code Sent!';
                btn.style.background = '#16a34a';
                if (codeInput) {
                    codeInput.disabled = false;
                    codeInput.style.background = 'white';
                    codeInput.style.cursor = 'text';
                    codeInput.placeholder = 'Enter code';
                    codeInput.focus();
                }
                startResendCountdown(btn);
            } else {
                showAlert(result.data.message || 'Failed to send code. Please try again.');
                resetSendBtn(btn);
            }
        })
        .catch(function () {
            showAlert('Something went wrong. Please try again.');
            resetSendBtn(btn);
        });
}

// ════════════════════════════════════════════════
//  NEW PATIENT — SEND OTP
// ════════════════════════════════════════════════
function sendNewPatientOtp() {
    var emailInput = document.getElementById('newEmailInput');
    var phoneInput = document.getElementById('phoneInput');
    var otpInput = document.getElementById('newOtpInput');
    var btn = document.getElementById('newSendBtn');
    var dupMsg = document.getElementById('emailDuplicateMsg');

    if (!emailInput) {
        showAlert('Email input not found. Please refresh the page.');
        return;
    }

    var email = emailInput.value.trim();
    var phone = phoneInput ? phoneInput.value.trim() : '';

    if (dupMsg) dupMsg.style.display = 'none';

    if (!email) {
        showAlert('Please enter your email address first.');
        return;
    }
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
        showAlert('Please enter a valid email address.');
        return;
    }
    if (!phone || phone.length !== 11 || !phone.startsWith('09')) {
        showAlert('Please enter a valid phone number first (11 digits, starting with 09).');
        return;
    }

    btn.textContent = 'Sending...';
    btn.disabled = true;

    // Reset OTP state fully
    newOtpVerified = false;
    newOtpPending = false;
    if (otpInput) {
        otpInput.style.borderColor = '';
        otpInput.style.background = 'white';
        otpInput.style.color = '';
        otpInput.value = '';
        // Keep disabled until send succeeds
        otpInput.disabled = true;
    }

    fetch('/Otp/SendOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, phone: phone })
    })
        .then(function (res) {
            return res.json().then(function (data) { return { ok: res.ok, data: data }; });
        })
        .then(function (result) {
            if (result.ok && result.data.success) {
                btn.textContent = 'Code Sent!';
                btn.style.background = '#16a34a';
                if (otpInput) {
                    otpInput.disabled = false;
                    otpInput.style.background = 'white';
                    otpInput.style.cursor = 'text';
                    otpInput.style.borderColor = '';
                    otpInput.placeholder = 'Enter code';
                    otpInput.focus();
                }
                startResendCountdown(btn);
            } else {
                var msg = (result.data && result.data.message)
                    ? result.data.message
                    : 'Failed to send code. Please try again.';
                if (dupMsg && msg.toLowerCase().includes('already registered')) {
                    dupMsg.style.display = 'block';
                } else {
                    showAlert(msg);
                }
                resetSendBtn(btn);
            }
        })
        .catch(function () {
            showAlert('Something went wrong. Please check your connection and try again.');
            resetSendBtn(btn);
        });
}

// ── NEW PATIENT — AUTO-VERIFY WHEN 6 DIGITS TYPED ─
// Called from the input event listener (not inline onclick)
function verifyNewPatientOtp() {
    var emailInput = document.getElementById('newEmailInput');
    var otpInput = document.getElementById('newOtpInput');
    if (!emailInput || !otpInput) return;

    var email = emailInput.value.trim();
    var code = otpInput.value.trim();

    // Guard: only fire once per 6-digit entry
    if (newOtpPending) return;
    newOtpPending = true;

    fetch('/Otp/VerifyOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, code: code })
    })
        .then(function (res) {
            return res.json().then(function (data) { return { ok: res.ok, data: data }; });
        })
        .then(function (result) {
            newOtpPending = false;
            if (result.ok && result.data.success) {
                newOtpVerified = true;
                otpInput.style.borderColor = '#2ecc71';
                otpInput.style.background = '#f0fdf4';
                otpInput.style.color = '#15803d';
            } else {
                newOtpVerified = false;
                otpInput.style.borderColor = '#e24b4a';
                otpInput.style.background = '#fff5f5';
                otpInput.style.color = '#e24b4a';
                var msg = (result.data && result.data.message)
                    ? result.data.message
                    : 'Incorrect code. Please try again.';
                showAlert(msg);
                // Allow user to fix the code — clear value so they can retype
                // (they must retype all 6 digits to re-trigger verification)
                otpInput.value = '';
                otpInput.style.borderColor = '#e24b4a';
                otpInput.style.background = '#fff5f5';
                otpInput.style.color = '';
            }
        })
        .catch(function () {
            newOtpPending = false;
            showAlert('Verification failed. Please try again.');
        });
}

// ════════════════════════════════════════════════
//  DOM READY
// ════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', function () {

    // Close modals when clicking outside the box
    document.getElementById('alertModal').addEventListener('click', function (e) {
        if (e.target === this) closeAlertModal();
    });
    document.getElementById('serverErrorModal').addEventListener('click', function (e) {
        if (e.target === this) closeServerErrorModal();
    });

    // Server-side error trigger
    var trigger = document.getElementById('errorTrigger');
    if (trigger) {
        var msg = trigger.getAttribute('data-message');
        if (msg) showServerError(msg);
    }

    var form = document.querySelector('form');
    if (!form) return;

    // ════════════════════════════════════════════
    //  EXISTING PATIENT FORM
    // ════════════════════════════════════════════
    var codeInput = document.getElementById('codeInput');
    var emailInput = document.getElementById('emailInput');

    if (codeInput && emailInput) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();

            var code = codeInput.value.trim();
            var email = emailInput.value.trim();

            if (!code) {
                showAlert('Please enter the verification code sent to your email.');
                return;
            }

            fetch('/Otp/VerifyOtp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, code: code })
            })
                .then(function (res) {
                    return res.json().then(function (data) { return { ok: res.ok, data: data }; });
                })
                .then(function (result) {
                    if (result.ok) {
                        form.submit();
                    } else {
                        var msg = (result.data && result.data.message)
                            ? result.data.message
                            : 'Invalid code. Please try again.';
                        showAlert(msg);
                    }
                })
                .catch(function () {
                    showAlert('Verification failed. Please try again.');
                });
        });
        return;
    }

    // ════════════════════════════════════════════
    //  NEW PATIENT FORM
    // ════════════════════════════════════════════
    var newOtpInput = document.getElementById('newOtpInput');
    var newEmailInput = document.getElementById('newEmailInput');
    var dupMsg = document.getElementById('emailDuplicateMsg');
    var phoneInput = document.getElementById('phoneInput');

    if (newOtpInput && newEmailInput) {

        // Auto-verify on 6 digits
        newOtpInput.addEventListener('input', function () {
            // Strip non-digits
            this.value = this.value.replace(/[^0-9]/g, '');

            // Reset verified state and styling whenever user edits the field
            newOtpVerified = false;
            newOtpPending = false;

            if (this.value.length < 6) {
                // Not enough digits yet — clear error styling, wait for more input
                this.style.borderColor = '';
                this.style.background = 'white';
                this.style.color = '';
                return;
            }

            if (this.value.length === 6) {
                verifyNewPatientOtp();
            }
        });

        // Real-time duplicate check on blur
        function checkDuplicate() {
            var email = newEmailInput.value.trim();
            var phone = phoneInput ? phoneInput.value.trim() : '';
            if (!email && !phone) return;

            fetch('/Otp/CheckDuplicate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, phone: phone })
            })
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    if (dupMsg) dupMsg.style.display = data.exists ? 'block' : 'none';
                    var sendBtn = document.getElementById('newSendBtn');
                    if (sendBtn) {
                        sendBtn.disabled = !!data.exists;
                        sendBtn.style.background = data.exists ? '#9ca3af' : '';
                        sendBtn.title = data.exists
                            ? 'Email or phone already registered'
                            : '';
                    }
                })
                .catch(function () { });
        }

        newEmailInput.addEventListener('blur', checkDuplicate);
        if (phoneInput) phoneInput.addEventListener('blur', checkDuplicate);

        // Block submit until OTP verified
        form.addEventListener('submit', function (e) {
            e.preventDefault();

            if (dupMsg && dupMsg.style.display === 'block') {
                showAlert(
                    'This email or phone is already registered. ' +
                    'Please go back and choose "Existing Patient" instead.');
                return;
            }
            if (!newOtpInput.value) {
                showAlert(
                    'Please verify your email first. ' +
                    'Click "Send Code" and enter the 6-digit code.');
                return;
            }
            if (!newOtpVerified) {
                showAlert(
                    'Your verification code is incorrect or expired. ' +
                    'Please request a new code and try again.');
                return;
            }

            form.submit();
        });
    }
});