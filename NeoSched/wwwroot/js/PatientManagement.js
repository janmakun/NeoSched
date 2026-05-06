var allPatients = [];
var filteredPatients = [];
var patientPage = 1;
var patientPageSize = 10;
var currentPatient = null;
var toggleTargetId = null;
var panelMode = 'add';
var currentSort = 'alpha';

// ── HELPERS ──────────────────────────────────────────────────────────────────
function escHtml(s) {
    if (!s) return '';
    return String(s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── LOAD ─────────────────────────────────────────────────────────────────────
async function loadPatients() {
    try {
        var res = await fetch('/Admin/GetPatientsJson');
        allPatients = await res.json();
        applySearch();
    } catch (e) {
        document.getElementById('patientTableBody').innerHTML =
            '<tr><td colspan="6" style="text-align:center;color:#e24b4a;padding:28px;">Failed to load patients.</td></tr>';
    }
}

// ── SEARCH + FILTER + SORT ───────────────────────────────────────────────────
function applySearch() {
    var s = (document.getElementById('searchInput').value || '').toLowerCase();
    var statusEl = document.getElementById('statusFilter');
    var statusFilter = statusEl ? statusEl.value : 'all';

    filteredPatients = allPatients.filter(function (p) {
        var matchName = (p.fullname || '').toLowerCase().indexOf(s) !== -1;
        var matchStatus = statusFilter === 'all'
            || (statusFilter === 'active' && p.isActive)
            || (statusFilter === 'inactive' && !p.isActive);
        return matchName && matchStatus;
    });

    sortPatients();
    patientPage = 1;
    renderPatientTable();
}

function sortPatients() {
    if (currentSort === 'alpha') {
        filteredPatients.sort(function (a, b) {
            return (a.fullname || '').localeCompare(b.fullname || '');
        });
    } else if (currentSort === 'lastAppt') {
        filteredPatients.sort(function (a, b) {
            var aHas = a.lastAppointment && a.lastAppointment !== 'No appointments';
            var bHas = b.lastAppointment && b.lastAppointment !== 'No appointments';
            if (!aHas && !bHas) return 0;
            if (!aHas) return 1;
            if (!bHas) return -1;
            return new Date(b.lastAppointment) - new Date(a.lastAppointment);
        });
    } else if (currentSort === 'active') {
        filteredPatients.sort(function (a, b) {
            if (a.isActive === b.isActive)
                return (a.fullname || '').localeCompare(b.fullname || '');
            return a.isActive ? -1 : 1;
        });
    }
}

function setSort(sort) {
    currentSort = sort;
    document.querySelectorAll('.sort-btn').forEach(function (btn) {
        btn.classList.remove('sort-btn-active');
    });
    var active = document.getElementById('sort-' + sort);
    if (active) active.classList.add('sort-btn-active');
    applySearch();
}

// ── RENDER TABLE ─────────────────────────────────────────────────────────────
function renderPatientTable() {
    var total = Math.max(1, Math.ceil(filteredPatients.length / patientPageSize));
    if (patientPage > total) patientPage = total;
    var start = (patientPage - 1) * patientPageSize;
    var end = Math.min(start + patientPageSize, filteredPatients.length);
    var pageData = filteredPatients.slice(start, end);
    var tbody = document.getElementById('patientTableBody');
    tbody.innerHTML = '';

    if (!filteredPatients.length) {
        tbody.innerHTML =
            '<tr><td colspan="6" style="text-align:center;padding:28px;color:#6b7280;">No patients found.</td></tr>';
        document.getElementById('paginationInfo').textContent = 'Showing 0 patients';
        document.getElementById('patientPaginationBtns').innerHTML = '';
        return;
    }

    pageData.forEach(function (p, i) {
        var statusBadge = p.isActive
            ? '<span class="badge-active">Active</span>'
            : '<span class="badge-inactive">Inactive</span>';

        // Pass the stable MongoDB id — never an array index
        var safeId = escHtml(p.id);
        var toggleBtn = p.isActive
            ? '<button class="btn-toggle-deactivate" onclick="openToggleModal(\'' + safeId + '\')">Deactivate</button>'
            : '<button class="btn-toggle-activate"   onclick="openToggleModal(\'' + safeId + '\')">Activate</button>';

        var enc = encodeURIComponent(JSON.stringify(p));

        tbody.innerHTML +=
            '<tr>' +
            '<td>' + (start + i + 1) + '</td>' +
            '<td>' + escHtml(p.fullname) + '</td>' +
            '<td>' + escHtml(p.email) + '</td>' +
            '<td>' + escHtml(p.lastAppointment || 'No appointments') + '</td>' +
            '<td>' + statusBadge + '</td>' +
            '<td><div class="action-btns">' +
            '<button class="btn-view" onclick="viewPatientEncoded(\'' + enc + '\')">View</button>' +
            '<button class="btn-edit" onclick="openEditPanel(\'' + enc + '\')">Edit</button>' +
            toggleBtn +
            '</div></td>' +
            '</tr>';
    });

    document.getElementById('paginationInfo').textContent =
        'Showing ' + (start + 1) + '\u2013' + end + ' of ' + filteredPatients.length + ' patients';

    renderPaginationBtns('patientPaginationBtns', patientPage,
        Math.ceil(filteredPatients.length / patientPageSize),
        function (pg) { patientPage = pg; renderPatientTable(); });
}

// ── PAGINATION ───────────────────────────────────────────────────────────────
function renderPaginationBtns(containerId, currentPage, totalPages, onPageChange) {
    var container = document.getElementById(containerId);
    container.innerHTML = '';
    if (totalPages <= 1) return;

    var prev = document.createElement('button');
    prev.className = 'page-btn' + (currentPage === 1 ? ' page-btn-disabled' : '');
    prev.innerHTML = '&lsaquo;';
    prev.disabled = currentPage === 1;
    prev.onclick = function () { if (currentPage > 1) onPageChange(currentPage - 1); };
    container.appendChild(prev);

    var s = Math.max(1, currentPage - 2);
    var e = Math.min(totalPages, s + 4);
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
    next.innerHTML = '&rsaquo;';
    next.disabled = currentPage === totalPages;
    next.onclick = function () { if (currentPage < totalPages) onPageChange(currentPage + 1); };
    container.appendChild(next);
}

function viewPatientEncoded(enc) { viewPatient(JSON.parse(decodeURIComponent(enc))); }
function openEditPanel(enc) { editPatient(JSON.parse(decodeURIComponent(enc))); }

// ── TOGGLE MODAL ─────────────────────────────────────────────────────────────
// Single function — receives the patient's stable MongoDB id string.
// The onclick in every row calls openToggleModal('mongoId') — never an index.
function openToggleModal(id) {
    var p = allPatients.find(function (x) { return x.id === id; });
    if (!p) { console.error('openToggleModal: patient not found for id', id); return; }

    toggleTargetId = id;

    var isActive = p.isActive;
    var header = document.getElementById('toggleModalHeader');
    var title = document.getElementById('toggleModalTitle');
    var msg = document.getElementById('toggleModalMsg');
    var sub = document.getElementById('toggleModalSub');
    var btn = document.getElementById('toggleConfirmBtn');
    var nameSpan = document.getElementById('togglePatientName');

    // Fully reset button every time — guards against a previous disabled state
    btn.disabled = false;
    btn.textContent = isActive ? 'Deactivate' : 'Activate';
    btn.style.background = isActive ? '#d97706' : '#16a34a';
    header.style.background = isActive ? '#d97706' : '#16a34a';
    title.textContent = isActive ? 'Deactivate Patient' : 'Activate Patient';

    msg.innerHTML = (isActive
        ? 'Are you sure you want to deactivate <strong>'
        : 'Are you sure you want to activate <strong>')
        + escHtml(p.fullname) + '</strong>?';

    sub.textContent = isActive
        ? 'The patient will be marked as inactive but their data will be preserved. They will be automatically reactivated when they book again.'
        : 'The patient will be marked as active and will be able to book appointments.';

    document.getElementById('toggleModal').style.display = 'flex';
}

function closeToggleModal() {
    document.getElementById('toggleModal').style.display = 'none';
    toggleTargetId = null;
}

async function confirmToggle() {
    if (!toggleTargetId) return;

    var id = toggleTargetId;

    // Look up current status from the live array
    var p = allPatients.find(function (x) { return x.id === id; });
    if (!p) return;

    var newStatus = !p.isActive;
    var btn = document.getElementById('toggleConfirmBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
        var res = await fetch('/Admin/TogglePatientStatus', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id, isActive: newStatus })
        });
        var data = await res.json();

        if (res.ok && data.success) {
            // Update in-memory — no server re-fetch needed, avoids any race
            p.isActive = newStatus;
            var inFiltered = filteredPatients.find(function (x) { return x.id === id; });
            if (inFiltered) inFiltered.isActive = newStatus;

            closeToggleModal();
            showPatientToast(
                newStatus ? 'Patient activated successfully!' : 'Patient deactivated successfully!',
                'success'
            );
            applySearch();   // re-render with updated in-memory data only
        } else {
            btn.disabled = false;
            btn.textContent = newStatus ? 'Activate' : 'Deactivate';
            showPatientToast(data.message || 'Failed to update status.', 'error');
        }
    } catch (e) {
        btn.disabled = false;
        btn.textContent = newStatus ? 'Activate' : 'Deactivate';
        showPatientToast('Something went wrong. Please try again.', 'error');
    }
}

// ── VIEW PATIENT ─────────────────────────────────────────────────────────────
async function viewPatient(p) {
    currentPatient = p;
    var name = p.fullname || '';
    var initials = name.split(' ')
        .filter(function (n) { return n.length > 0; })
        .map(function (n) { return n[0]; })
        .join('').substring(0, 2).toUpperCase();

    document.getElementById('modalAvatar').textContent = initials || '?';
    document.getElementById('modalName').textContent = name || '-';
    document.getElementById('modalEmail').textContent = p.email || '-';
    document.getElementById('modalPhone').textContent = p.cellphonenumber || '-';
    document.getElementById('modalDob').textContent = p.dob || '-';
    document.getElementById('modalAge').textContent = p.age ? p.age + ' years old' : '-';
    document.getElementById('modalGender').textContent = p.gender || '-';
    document.getElementById('modalAddress').textContent = p.address || '-';
    document.getElementById('modalRegistered').textContent = p.lastAppointment || 'No appointments';

    var badge = document.getElementById('modalBadge');
    badge.textContent = p.isActive ? 'Active' : 'Inactive';
    badge.className = p.isActive ? 'badge-active' : 'badge-inactive';

    document.getElementById('patientModal').style.display = 'flex';

    var tbody = document.getElementById('modalHistory');
    tbody.innerHTML =
        '<tr><td colspan="4" style="text-align:center;color:#6b7280;padding:16px;">Loading...</td></tr>';

    try {
        var res = await fetch('/Admin/GetPatientHistory?email=' + encodeURIComponent(p.email || ''));
        var history = await res.json();
        tbody.innerHTML = '';
        if (!history || !history.length) {
            tbody.innerHTML =
                '<tr><td colspan="4" style="text-align:center;color:#6b7280;padding:16px;">No appointment history.</td></tr>';
        } else {
            history.forEach(function (h) {
                var cls = h.status === 'Approved' ? 'status-done'
                    : h.status === 'Pending' ? 'status-pending' : 'status-cancelled';
                tbody.innerHTML +=
                    '<tr>' +
                    '<td>' + (h.date || '-') + '</td>' +
                    '<td>' + (h.service || '-') + '</td>' +
                    '<td>' + (h.time || '-') + '</td>' +
                    '<td><span class="' + cls + '">' + escHtml(h.status) + '</span></td>' +
                    '</tr>';
            });
        }
    } catch (e) {
        tbody.innerHTML =
            '<tr><td colspan="4" style="text-align:center;color:#e24b4a;padding:16px;">Failed to load history.</td></tr>';
    }
}

function closeModal() {
    document.getElementById('patientModal').style.display = 'none';
    currentPatient = null;
}

// ── PRINT ────────────────────────────────────────────────────────────────────
async function printPatientRecord() {
    if (!currentPatient) return;
    var p = currentPatient;
    var btn = document.getElementById('printBtn');
    var svgIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>';
    var originalHTML = svgIcon + ' Print';
    btn.textContent = 'Loading...';
    btn.disabled = true;
    try {
        var res = await fetch('/Admin/GetPatientHistory?email=' + encodeURIComponent(p.email || ''));
        var history = await res.json();
        var histRows = '';
        if (history && history.length) {
            history.forEach(function (h) {
                var color = h.status === 'Approved' ? '#16a34a' : h.status === 'Pending' ? '#d97706' : '#e24b4a';
                histRows += '<tr><td>' + escHtml(h.date || '-') + '</td><td>' + escHtml(h.service || '-') +
                    '</td><td>' + escHtml(h.time || '-') + '</td><td style="color:' + color +
                    ';font-weight:600;">' + escHtml(h.status || '-') + '</td></tr>';
            });
        } else {
            histRows = '<tr><td colspan="4" style="text-align:center;color:#9ca3af;padding:14px;">No appointment history found.</td></tr>';
        }
        var now = new Date();
        var printDateTime = now.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
            + ' ' + now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' });
        var css = '* { box-sizing:border-box; margin:0; padding:0; } body { font-family:Segoe UI,Arial,sans-serif; color:#111; padding:40px; font-size:13px; } .hdr { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:20px; padding-bottom:16px; border-bottom:3px solid #1e3a8a; } .clinic { font-size:22px; font-weight:800; color:#1e3a8a; } .sub { font-size:12px; color:#6b7280; margin-top:3px; } .meta { text-align:right; font-size:11px; color:#6b7280; } .meta strong { display:block; margin-top:4px; font-size:12px; color:#1e3a8a; } .stitle { font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.08em; color:#2d6be4; background:#eff6ff; padding:6px 10px; border-left:3px solid #2d6be4; margin:20px 0 10px; } .grid { display:grid; grid-template-columns:1fr 1fr; border:1px solid #e5e7eb; border-radius:6px; overflow:hidden; } .pair { display:flex; justify-content:space-between; padding:8px 14px; border-bottom:1px solid #f3f4f6; font-size:12.5px; background:#fff; } .pair:nth-child(even) { background:#f9fafb; } .full { grid-column:1 / -1; } .lbl { color:#6b7280; } .val { font-weight:600; color:#111; } table { width:100%; border-collapse:collapse; margin-top:4px; font-size:12.5px; } thead tr { background:#1e3a8a; } thead th { color:#fff; padding:9px 12px; text-align:left; font-size:11.5px; font-weight:600; } tbody td { padding:8px 12px; border-bottom:1px solid #f3f4f6; } tbody tr:nth-child(even) td { background:#f9fafb; } .foot { margin-top:32px; padding-top:12px; border-top:1px solid #e5e7eb; font-size:11px; color:#9ca3af; text-align:center; }';
        var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Patient Record - ' + escHtml(p.fullname || '') +
            '</title><style>' + css + '</style></head><body>' +
            '<div class="hdr"><div><div class="clinic">NeoSched Clinic</div><div class="sub">Patient Record Report</div></div>' +
            '<div class="meta">Printed: ' + printDateTime + '<strong>OFFICIAL RECORD</strong></div></div>' +
            '<div class="stitle">Patient Information</div><div class="grid">' +
            '<div class="pair"><span class="lbl">Full Name</span><span class="val">' + escHtml(p.fullname || '-') + '</span></div>' +
            '<div class="pair"><span class="lbl">Gender</span><span class="val">' + escHtml(p.gender || '-') + '</span></div>' +
            '<div class="pair"><span class="lbl">Date of Birth</span><span class="val">' + escHtml(p.dob || '-') + '</span></div>' +
            '<div class="pair"><span class="lbl">Age</span><span class="val">' + (p.age ? p.age + ' years old' : '-') + '</span></div>' +
            '<div class="pair"><span class="lbl">Phone</span><span class="val">' + escHtml(p.cellphonenumber || '-') + '</span></div>' +
            '<div class="pair"><span class="lbl">Last Appointment</span><span class="val">' + escHtml(p.lastAppointment || 'No appointments') + '</span></div>' +
            '<div class="pair full"><span class="lbl">Email</span><span class="val">' + escHtml(p.email || '-') + '</span></div>' +
            '<div class="pair full"><span class="lbl">Address</span><span class="val">' + escHtml(p.address || '-') + '</span></div>' +
            '</div><div class="stitle">Appointment History</div>' +
            '<table><thead><tr><th>Date</th><th>Service</th><th>Time</th><th>Status</th></tr></thead>' +
            '<tbody>' + histRows + '</tbody></table>' +
            '<div class="foot">Generated by NeoSched Clinic System &bull; ' + printDateTime + ' &bull; Confidential Patient Record</div>' +
            '</body></html>';
        var pw = window.open('', '_blank', 'width=860,height=960,scrollbars=yes');
        if (!pw) { showPatientToast('Popup blocked. Please allow popups for this site.', 'error'); return; }
        pw.document.open(); pw.document.write(html); pw.document.close();
        setTimeout(function () { try { pw.focus(); pw.print(); } catch (err) { } }, 500);
    } catch (err) {
        showPatientToast('Something went wrong. Please try again.', 'error');
    } finally {
        btn.innerHTML = originalHTML;
        btn.disabled = false;
    }
}

// ── EDIT PATIENT ─────────────────────────────────────────────────────────────
function editPatient(p) {
    panelMode = 'edit';
    clearErrors();
    document.getElementById('addPatientForm').reset();
    document.getElementById('panelTitle').textContent = 'Edit Patient';
    document.getElementById('panelSub').textContent = 'Update the patient details below';
    document.getElementById('saveBtn').textContent = 'Save Changes';
    document.getElementById('patientId').value = p.id || '';
    var parts = (p.fullname || '').trim().split(' ');
    var last = parts.length > 1 ? parts.pop() : '';
    document.getElementById('firstName').value = parts.join(' ');
    document.getElementById('lastName').value = last;
    document.getElementById('dob').value = p.dob || '';
    document.getElementById('gender').value = p.gender || '';
    document.getElementById('email').value = p.email || '';
    document.getElementById('phone').value = p.cellphonenumber || '';
    document.getElementById('address').value = p.address || '';
    document.getElementById('age').value = p.age || '';
    if (p.dob) calcAge();
    document.getElementById('slidePanel').classList.add('open');
    document.getElementById('panelOverlay').classList.add('show');
}

// ── FORM ERRORS ───────────────────────────────────────────────────────────────
function clearErrors() {
    document.querySelectorAll('.field-error').forEach(function (el) { el.textContent = ''; });
    document.querySelectorAll('.panel-input').forEach(function (el) { el.classList.remove('input-error'); });
}
function showError(fieldId, msg) {
    var f = document.getElementById(fieldId);
    var e = document.getElementById('err-' + fieldId);
    if (f) f.classList.add('input-error');
    if (e) e.textContent = msg;
}

function calcAge() {
    var dobVal = document.getElementById('dob').value;
    if (!dobVal) return;
    var dob = new Date(dobVal), today = new Date();
    var age = today.getFullYear() - dob.getFullYear();
    var m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    document.getElementById('age').value = age >= 0 ? age : '';
}

// ── SAVE PATIENT ─────────────────────────────────────────────────────────────
async function savePatient() {
    clearErrors();
    var firstName = document.getElementById('firstName').value.trim();
    var lastName = document.getElementById('lastName').value.trim();
    var dob = document.getElementById('dob').value;
    var gender = document.getElementById('gender').value;
    var email = document.getElementById('email').value.trim();
    var phone = document.getElementById('phone').value.trim();
    var address = document.getElementById('address').value.trim();
    var age = document.getElementById('age').value;
    var hasError = false;
    if (!firstName) { showError('firstName', 'First name is required.'); hasError = true; }
    if (!lastName) { showError('lastName', 'Last name is required.'); hasError = true; }
    if (!dob) { showError('dob', 'Date of birth is required.'); hasError = true; }
    if (!gender) { showError('gender', 'Please select a gender.'); hasError = true; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError('email', 'Please enter a valid email address.'); hasError = true; }
    if (!phone || phone.length !== 11 || !phone.startsWith('09')) { showError('phone', 'Must be 11 digits starting with 09.'); hasError = true; }
    if (!address) { showError('address', 'Address is required.'); hasError = true; }
    if (hasError) return;

    var url = panelMode === 'edit' ? '/Admin/UpdatePatient' : '/Admin/AddPatient';
    var payload = {
        _id: document.getElementById('patientId').value || null,
        fullname: (firstName + ' ' + lastName).trim(),
        email: email, cellphonenumber: phone,
        dob: dob, gender: gender, age: parseInt(age) || 0, address: address
    };
    try {
        var res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        var data = await res.json();
        if (res.ok && data.success) {
            closePanel();
            document.getElementById('addPatientForm').reset();
            showPatientToast(panelMode === 'edit' ? 'Patient updated successfully!' : 'Patient added successfully!', 'success');
            await loadPatients();
        } else {
            showPatientToast(data.message || 'Failed to save patient.', 'error');
        }
    } catch (e) {
        showPatientToast('Something went wrong. Please try again.', 'error');
    }
}

// ── TOAST ─────────────────────────────────────────────────────────────────────
function showPatientToast(message, type) {
    var toast = document.getElementById('patientToast');
    document.getElementById('patientToastMsg').textContent = message;
    toast.className = 'toast ' + (type === 'error' ? 'toast-error' : 'toast-success');
    toast.style.display = 'flex';
    setTimeout(function () { toast.style.display = 'none'; }, 3500);
}

// ── PANEL OPEN / CLOSE ────────────────────────────────────────────────────────
function openPanel(mode) {
    panelMode = mode || 'add';
    clearErrors();
    document.getElementById('addPatientForm').reset();
    document.getElementById('patientId').value = '';
    document.getElementById('panelTitle').textContent = 'Add New Patient';
    document.getElementById('panelSub').textContent = 'Fill in the patient details below';
    document.getElementById('saveBtn').textContent = 'Save Patient';
    document.getElementById('slidePanel').classList.add('open');
    document.getElementById('panelOverlay').classList.add('show');
}
function closePanel() {
    document.getElementById('slidePanel').classList.remove('open');
    document.getElementById('panelOverlay').classList.remove('show');
}

// ── INIT ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
    var patientModal = document.getElementById('patientModal');
    var toggleModal = document.getElementById('toggleModal');
    if (patientModal) patientModal.addEventListener('click', function (e) { if (e.target === this) closeModal(); });
    if (toggleModal) toggleModal.addEventListener('click', function (e) { if (e.target === this) closeToggleModal(); });

    var defaultBtn = document.getElementById('sort-alpha');
    if (defaultBtn) defaultBtn.classList.add('sort-btn-active');

    loadPatients();
});