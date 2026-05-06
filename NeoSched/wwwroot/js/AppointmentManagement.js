var appointments = [];
var filteredAppts = [];
var currentApptId = null;
var apptPage = 1;
var apptPageSize = 10;
var todayFilterOn = false;
var allPatients = [];

var ALL_SLOTS = [
    '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
    '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM'
];

async function loadAppointments() {
    try {
        var res = await fetch('/Admin/GetAppointmentsJson');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        appointments = await res.json();
        applyFilters();
    } catch (err) {
        var tbody = document.getElementById('apptTableBody');
        if (tbody) tbody.innerHTML =
            '<tr><td colspan="7" style="text-align:center;color:#e24b4a;padding:28px;">Failed to load appointments.</td></tr>';
    }
}

async function loadPatientList() {
    try {
        var res = await fetch('/Admin/GetPatientsJson');
        if (res.ok) allPatients = await res.json();
    } catch { allPatients = []; }
}

function toggleTodayFilter() {
    todayFilterOn = !todayFilterOn;
    var btn = document.getElementById('todayFilterBtn');
    if (btn) btn.classList.toggle('btn-today-active', todayFilterOn);
    apptPage = 1;
    applyFilters();
}

function getTodayString() {
    var d = new Date();
    return d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
}

function applyFilters() {
    var search = (document.getElementById('searchInput').value || '').toLowerCase();
    var status = document.getElementById('statusFilter').value;
    var month = document.getElementById('monthFilter').value;
    var year = document.getElementById('yearFilter').value;
    var today = getTodayString();

    filteredAppts = appointments.filter(function (a) {
        var matchName = (a.patientName || '').toLowerCase().includes(search);
        var matchStatus = status === 'all' || a.status === status;
        var matchMonth = !month || (a.apptDate || '').split('-')[1] === month;
        var matchYear = !year || (a.apptDate || '').split('-')[0] === year;
        var matchToday = !todayFilterOn || (a.apptDate || '').substring(0, 10) === today;
        return matchName && matchStatus && matchMonth && matchYear && matchToday;
    });

    filteredAppts.sort(function (a, b) { return new Date(b.apptDate) - new Date(a.apptDate); });
    apptPage = 1;
    renderTable();
    updateSummary();
}

function renderTable() {
    var totalPages = Math.max(1, Math.ceil(filteredAppts.length / apptPageSize));
    if (apptPage > totalPages) apptPage = totalPages;
    var start = (apptPage - 1) * apptPageSize;
    var end = Math.min(start + apptPageSize, filteredAppts.length);
    var pageData = filteredAppts.slice(start, end);
    var tbody = document.getElementById('apptTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!filteredAppts.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:28px;color:#6b7280;">' +
            (todayFilterOn ? 'No appointments for today.' : 'No appointments found.') + '</td></tr>';
    } else {
        pageData.forEach(function (a, i) {
            var cls = a.status === 'Approved' ? 'status-done'
                : a.status === 'Pending' ? 'status-pending' : 'status-cancelled';
            tbody.innerHTML +=
                '<tr>' +
                '<td>' + (start + i + 1) + '</td>' +
                '<td>' + (a.patientName || '-') + '</td>' +
                '<td>' + (a.service || '-') + '</td>' +
                '<td>' + formatDate(a.apptDate) + '</td>' +
                '<td>' + (a.apptTime || '-') + '</td>' +
                '<td><span class="' + cls + '">' + a.status + '</span></td>' +
                '<td><button class="btn-view" onclick="viewAppt(\'' + a.id + '\')">View</button></td>' +
                '</tr>';
        });
    }

    var infoEl = document.getElementById('apptPaginationInfo');
    if (infoEl) infoEl.textContent = !filteredAppts.length
        ? 'No appointments found'
        : 'Showing ' + (start + 1) + '\u2013' + end + ' of ' + filteredAppts.length + ' appointments';

    renderPaginationBtns('apptPaginationBtns', apptPage, totalPages, function (p) {
        apptPage = p; renderTable();
    });
}

function renderPaginationBtns(containerId, currentPage, totalPages, onPageChange) {
    var container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    if (totalPages <= 1) return;
    var prev = document.createElement('button');
    prev.className = 'page-btn' + (currentPage === 1 ? ' page-btn-disabled' : '');
    prev.innerHTML = '&lsaquo;'; prev.disabled = currentPage === 1;
    prev.onclick = function () { if (currentPage > 1) onPageChange(currentPage - 1); };
    container.appendChild(prev);
    var s = Math.max(1, currentPage - 2), e = Math.min(totalPages, s + 4);
    if (e - s < 4) s = Math.max(1, e - 4);
    for (var i = s; i <= e; i++) {
        (function (n) {
            var btn = document.createElement('button');
            btn.className = 'page-btn' + (n === currentPage ? ' active' : '');
            btn.textContent = n;
            btn.onclick = function () { onPageChange(n); };
            container.appendChild(btn);
        })(i);
    }
    var next = document.createElement('button');
    next.className = 'page-btn' + (currentPage === totalPages ? ' page-btn-disabled' : '');
    next.innerHTML = '&rsaquo;'; next.disabled = currentPage === totalPages;
    next.onclick = function () { if (currentPage < totalPages) onPageChange(currentPage + 1); };
    container.appendChild(next);
}

// Safe: checks each element exists before touching it
function updateSummary() {
    var t = document.getElementById('totalCount');
    var p = document.getElementById('pendingCount');
    var c = document.getElementById('completedCount');
    var x = document.getElementById('cancelledCount');
    if (t) t.textContent = appointments.length;
    if (p) p.textContent = appointments.filter(function (a) { return a.status === 'Pending'; }).length;
    if (c) c.textContent = appointments.filter(function (a) { return a.status === 'Approved'; }).length;
    if (x) x.textContent = appointments.filter(function (a) { return a.status === 'Cancelled'; }).length;
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    var d = new Date(dateStr + 'T00:00:00');
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[d.getMonth()] + ' ' + String(d.getDate()).padStart(2, '0') + ', ' + d.getFullYear();
}

function clearFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('statusFilter').value = 'all';
    document.getElementById('monthFilter').value = '';
    document.getElementById('yearFilter').value = '';
    todayFilterOn = false;
    var btn = document.getElementById('todayFilterBtn');
    if (btn) btn.classList.remove('btn-today-active');
    apptPage = 1;
    applyFilters();
}

function viewAppt(id) {
    var a = appointments.find(function (x) { return x.id === id; });
    if (!a) return;
    currentApptId = id;
    var initials = (a.patientName || '??').split(' ')
        .filter(function (n) { return n.length > 0; })
        .map(function (n) { return n[0]; })
        .join('').substring(0, 2).toUpperCase();
    document.getElementById('apptModalAvatar').textContent = initials;
    document.getElementById('apptModalName').textContent = a.patientName || '-';
    document.getElementById('apptModalService').textContent = a.service || '-';
    document.getElementById('apptModalDate').textContent = formatDate(a.apptDate);
    document.getElementById('apptModalTime').textContent = a.apptTime || '-';
    document.getElementById('apptModalServiceDetail').textContent = a.service || '-';
    document.getElementById('apptModalEmail').textContent = a.email || '-';
    document.getElementById('apptModalType').textContent = (a.patientType || 'Unknown') + ' Patient';
    var cls = a.status === 'Approved' ? 'status-done' : a.status === 'Pending' ? 'status-pending' : 'status-cancelled';
    document.getElementById('apptModalStatus').innerHTML = '<span class="' + cls + '">' + a.status + '</span>';
    var isPending = a.status === 'Pending';
    document.getElementById('btnMarkComplete').style.display = isPending ? 'inline-flex' : 'none';
    document.getElementById('btnCancel').style.display = isPending ? 'inline-flex' : 'none';
    document.getElementById('apptModal').style.display = 'flex';
}

function closeApptModal() {
    document.getElementById('apptModal').style.display = 'none';
    currentApptId = null;
}

async function changeStatus(newStatus) {
    if (!currentApptId) return;
    try {
        var res = await fetch('/Admin/ApproveAppointment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: currentApptId }) });
        var data = await res.json();
        if (data.success) { closeApptModal(); showToast('Appointment approved! Confirmation email sent.'); await loadAppointments(); }
        else showToast(data.message || 'Something went wrong.');
    } catch { showToast('Something went wrong. Please try again.'); }
}

function confirmCancel() {
    var a = appointments.find(function (x) { return x.id === currentApptId; });
    if (!a) return;
    document.getElementById('cancelPatientName').textContent = a.patientName;
    document.getElementById('apptModal').style.display = 'none';
    document.getElementById('cancelModal').style.display = 'flex';
}
function closeCancelModal() {
    document.getElementById('cancelModal').style.display = 'none';
    document.getElementById('apptModal').style.display = 'flex';
}
async function cancelAppointment() {
    if (!currentApptId) return;
    try {
        var res = await fetch('/Admin/CancelAppointment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: currentApptId }) });
        var data = await res.json();
        if (data.success) { document.getElementById('cancelModal').style.display = 'none'; currentApptId = null; showToast('Appointment cancelled. Patient has been notified.'); await loadAppointments(); }
        else showToast(data.message || 'Something went wrong.');
    } catch { showToast('Something went wrong. Please try again.'); }
}

function openAddPanel() {
    clearAddErrors();
    document.getElementById('addApptForm').reset();
    document.getElementById('apptType').value = '';
    document.getElementById('existingFields').style.display = 'none';
    document.getElementById('newFields').style.display = 'none';
    document.getElementById('adminDupWarning').style.display = 'none';
    document.getElementById('patientDropdown').style.display = 'none';
    document.getElementById('apptTime').innerHTML = '<option value="">-- Pick a date first --</option>';
    ['btnTypeExisting', 'btnTypeNew'].forEach(function (id) {
        var b = document.getElementById(id);
        if (!b) return;
        b.style.background = 'white'; b.style.borderColor = '#e2e8f0'; b.style.color = '#374151';
    });
    var todayStr = getTodayString();
    var dobEl = document.getElementById('newPatientDob'); if (dobEl) dobEl.max = todayStr;
    var dateEl = document.getElementById('apptDate'); if (dateEl) dateEl.min = todayStr;
    loadPatientList();
    document.getElementById('addApptPanel').classList.add('open');
    document.getElementById('addPanelOverlay').classList.add('show');
}
function closeAddPanel() {
    document.getElementById('addApptPanel').classList.remove('open');
    document.getElementById('addPanelOverlay').classList.remove('show');
}

function switchPatientType(type) {
    document.getElementById('apptType').value = type;
    clearAddErrors();
    var isExisting = type === 'Existing';
    document.getElementById('btnTypeExisting').style.background = isExisting ? '#1e3a6e' : 'white';
    document.getElementById('btnTypeExisting').style.borderColor = isExisting ? '#1e3a6e' : '#e2e8f0';
    document.getElementById('btnTypeExisting').style.color = isExisting ? 'white' : '#374151';
    document.getElementById('btnTypeNew').style.background = !isExisting ? '#1e3a6e' : 'white';
    document.getElementById('btnTypeNew').style.borderColor = !isExisting ? '#1e3a6e' : '#e2e8f0';
    document.getElementById('btnTypeNew').style.color = !isExisting ? 'white' : '#374151';
    document.getElementById('existingFields').style.display = isExisting ? 'block' : 'none';
    document.getElementById('newFields').style.display = isExisting ? 'none' : 'block';
    document.getElementById('apptPatient').value = '';
    document.getElementById('apptEmail').value = '';
    document.getElementById('patientSearch').value = '';
    document.getElementById('patientDropdown').style.display = 'none';
    document.getElementById('adminDupWarning').style.display = 'none';
}

function filterPatientList(query) {
    var dropdown = document.getElementById('patientDropdown');
    query = (query || '').trim().toLowerCase();
    if (!query) { dropdown.style.display = 'none'; return; }
    var matches = allPatients.filter(function (p) { return (p.fullname || '').toLowerCase().includes(query); });
    if (!matches.length) {
        dropdown.innerHTML = '<div style="padding:12px 16px; color:#6b7280; font-size:13px;">No patient found</div>';
    } else {
        dropdown.innerHTML = matches.map(function (p) {
            var name = (p.fullname || '').replace(/"/g, '&quot;');
            var email = (p.email || '').replace(/"/g, '&quot;');
            return '<div data-name="' + name + '" data-email="' + email + '" onclick="selectPatient(this)" style="padding:10px 16px; cursor:pointer; font-size:14px; border-bottom:1px solid #f1f5f9;" onmouseover="this.style.background=\'#f0f4ff\'" onmouseout="this.style.background=\'white\'"><strong>' + p.fullname + '</strong><span style="color:#6b7280;font-size:12px;margin-left:8px;">' + email + '</span></div>';
        }).join('');
    }
    dropdown.style.display = 'block';
}

function selectPatient(el) {
    document.getElementById('patientSearch').value = el.getAttribute('data-name');
    document.getElementById('apptPatient').value = el.getAttribute('data-name');
    document.getElementById('apptEmail').value = el.getAttribute('data-email');
    document.getElementById('patientDropdown').style.display = 'none';
}

function calcAdminAge() {
    var dob = document.getElementById('newPatientDob').value;
    var ageEl = document.getElementById('newPatientAge');
    if (!dob) { ageEl.value = ''; return; }
    var today = new Date(), birth = new Date(dob);
    var age = today.getFullYear() - birth.getFullYear();
    var m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    ageEl.value = age > 0 ? age : '';
}

async function loadAdminTimeSlots() {
    var date = document.getElementById('apptDate').value;
    var timeEl = document.getElementById('apptTime');
    timeEl.innerHTML = '<option value="">Loading...</option>';
    if (!date) { timeEl.innerHTML = '<option value="">-- Pick a date first --</option>'; return; }
    var booked = [];
    try { var r = await fetch('/Appointment/GetBookedSlots?date=' + date); if (r.ok) booked = await r.json(); } catch { }
    var todayStr = getTodayString(), isToday = date === todayStr, nowMinutes = -1;
    if (isToday) { var now = new Date(); nowMinutes = now.getHours() * 60 + now.getMinutes(); }
    function slotToMinutes(slot) {
        var parts = slot.match(/^(\d+):(\d+)\s*(AM|PM)$/i); if (!parts) return 0;
        var h = parseInt(parts[1]), m = parseInt(parts[2]), period = parts[3].toUpperCase();
        if (period === 'PM' && h !== 12) h += 12; if (period === 'AM' && h === 12) h = 0;
        return h * 60 + m;
    }
    var available = ALL_SLOTS.filter(function (slot) {
        if (booked.indexOf(slot) !== -1) return false;
        if (isToday && slotToMinutes(slot) <= nowMinutes) return false;
        return true;
    });
    timeEl.innerHTML = !available.length
        ? '<option value="">No available slots for this date</option>'
        : '<option value="" disabled selected>-- Select Time --</option>' + available.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('');
}

function clearAddErrors() {
    document.querySelectorAll('#addApptForm .field-error').forEach(function (el) { el.textContent = ''; });
    document.querySelectorAll('#addApptForm .panel-input').forEach(function (el) { el.classList.remove('input-error'); });
}
function showAddError(fieldId, msg) {
    var f = document.getElementById(fieldId); var e = document.getElementById('err-' + fieldId);
    if (f) f.classList.add('input-error'); if (e) e.textContent = msg;
}

async function saveAppointment() {
    clearAddErrors();
    var type = document.getElementById('apptType').value;
    var service = document.getElementById('apptService').value;
    var date = document.getElementById('apptDate').value;
    var time = document.getElementById('apptTime').value;
    var hasError = false;
    if (!type) { document.getElementById('err-apptType').textContent = 'Please select a patient type.'; hasError = true; }
    var patientName = '', patientEmail = '';
    if (type === 'Existing') {
        patientName = document.getElementById('apptPatient').value.trim();
        patientEmail = document.getElementById('apptEmail').value.trim();
        if (!patientName) { showAddError('patientSearch', 'Please search and select a patient.'); hasError = true; }
    } else if (type === 'New') {
        var newName = document.getElementById('newPatientName').value.trim();
        var newEmail = document.getElementById('newPatientEmail').value.trim();
        var newPhone = document.getElementById('newPatientPhone').value.trim();
        var newDob = document.getElementById('newPatientDob').value;
        var newAddress = document.getElementById('newPatientAddress').value.trim();
        var newGender = document.getElementById('newPatientGender').value;
        var newAge = document.getElementById('newPatientAge').value;
        if (!newName) { showAddError('newPatientName', 'Full name is required.'); hasError = true; }
        if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) { showAddError('newPatientEmail', 'Enter a valid email address.'); hasError = true; }
        if (!newPhone || newPhone.length !== 11 || !newPhone.startsWith('09')) { showAddError('newPatientPhone', 'Enter a valid 11-digit phone starting with 09.'); hasError = true; }
        if (!newDob) { showAddError('newPatientDob', 'Date of birth is required.'); hasError = true; }
        if (!newAddress) { showAddError('newPatientAddress', 'Address is required.'); hasError = true; }
        if (hasError) return;
        try {
            var dupRes = await fetch('/Otp/CheckDuplicate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: newEmail, phone: newPhone }) });
            var dupData = await dupRes.json();
            if (dupData.exists) { document.getElementById('adminDupWarning').style.display = 'block'; return; }
        } catch { }
        try {
            var saveRes = await fetch('/Admin/AddPatient', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullname: newName, email: newEmail, cellphonenumber: newPhone, dob: newDob, gender: newGender, age: parseInt(newAge) || 0, address: newAddress }) });
            var saveData = await saveRes.json();
            if (!saveRes.ok || !saveData.success) { document.getElementById('adminDupWarning').style.display = 'block'; document.getElementById('adminDupWarning').textContent = '\u26a0 ' + (saveData.message || 'This patient already exists.'); return; }
        } catch { alert('Failed to save patient record. Please try again.'); return; }
        patientName = newName; patientEmail = newEmail;
    }
    if (!service) { showAddError('apptService', 'Please select a service.'); hasError = true; }
    if (!date) { showAddError('apptDate', 'Please select a date.'); hasError = true; }
    if (!time) { showAddError('apptTime', 'Please select a time.'); hasError = true; }
    if (hasError) return;
    try {
        var res = await fetch('/Admin/AddAppointment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ patientName: patientName, patientType: type, email: patientEmail, service: service, apptDate: date, apptTime: time }) });
        var data = await res.json();
        if (res.ok && data.success) { closeAddPanel(); document.getElementById('addApptForm').reset(); showToast('Appointment for ' + patientName + ' added!'); await loadAppointments(); }
        else showBookingError(data.message || 'Failed to save appointment.');
    } catch { showBookingError('Something went wrong. Please try again.'); }
}

function showToast(message) {
    var toast = document.getElementById('apptToast');
    if (!toast) return;
    document.getElementById('apptToastMsg').textContent = message;
    toast.style.display = 'flex';
    setTimeout(function () { toast.style.display = 'none'; }, 3500);
}
function showBookingError(msg) { document.getElementById('bookingErrorMsg').textContent = msg; document.getElementById('bookingErrorModal').style.display = 'flex'; }
function closeBookingError() { document.getElementById('bookingErrorModal').style.display = 'none'; }

// Wire up modal backdrop clicks
document.getElementById('apptModal').addEventListener('click', function (e) { if (e.target === this) closeApptModal(); });
document.getElementById('cancelModal').addEventListener('click', function (e) { if (e.target === this) closeCancelModal(); });
document.getElementById('bookingErrorModal').addEventListener('click', function (e) { if (e.target === this) closeBookingError(); });

// Wire up outside-click to close patient dropdown
document.addEventListener('click', function (e) {
    var dd = document.getElementById('patientDropdown'), search = document.getElementById('patientSearch');
    if (dd && search && !dd.contains(e.target) && e.target !== search) dd.style.display = 'none';
});

// Call directly — script loads at bottom of page so DOM is already ready.
// DOMContentLoaded has already fired by the time a bottom-of-body script runs.
loadAppointments();