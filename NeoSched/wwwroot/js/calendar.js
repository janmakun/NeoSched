// ============================================
//  NEOSCHED - calendar.js
// ============================================

var currentDate = new Date();
var selectedDate = null;
var selectedTime = null;
var bookedSlots = [];

var monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];
var dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// All slots in order
var allSlots = [
    '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
    '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM',
    '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM'
];

// Operating hour cutoff — 5:00 PM = 1020 minutes (17 * 60)
var OPERATING_CUTOFF_MINS = 17 * 60;

// -----------------------------------------------
// CONVERT "9:30 AM" → minutes since midnight
// -----------------------------------------------
function slotToMinutes(slot) {
    var parts = slot.split(' ');
    var hm = parts[0].split(':');
    var h = parseInt(hm[0]);
    var m = parseInt(hm[1]);
    var period = parts[1];
    if (period === 'PM' && h !== 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return h * 60 + m;
}

// -----------------------------------------------
// CHECK IF CURRENT TIME IS PAST OPERATING HOURS
// i.e. now >= 5:00 PM → today is fully disabled
// -----------------------------------------------
function isPastOperatingHours() {
    var now = new Date();
    var currentMins = now.getHours() * 60 + now.getMinutes();
    return currentMins >= OPERATING_CUTOFF_MINS;
}

// -----------------------------------------------
// CHECK IF A SPECIFIC SLOT IS PAST FOR TODAY
// -----------------------------------------------
function isSlotPastForToday(slot) {
    var now = new Date();
    var currentMins = now.getHours() * 60 + now.getMinutes() + 30; // 30 min buffer
    return slotToMinutes(slot) <= currentMins;
}

// -----------------------------------------------
// FETCH BOOKED SLOTS THEN RENDER
// -----------------------------------------------
function fetchBookedSlotsAndRender(dateStr) {
    fetch('/Appointment/GetBookedSlots?date=' + dateStr)
        .then(function (r) { return r.json(); })
        .then(function (data) {
            bookedSlots = data || [];
            renderTimeSlots();
        })
        .catch(function () {
            bookedSlots = [];
            renderTimeSlots();
        });
}

// -----------------------------------------------
// RENDER TIME SLOTS
// -----------------------------------------------
function renderTimeSlots() {
    var container = document.getElementById('timeSlots');
    if (!container) return;

    var now = new Date();
    var isToday = selectedDate &&
        selectedDate.getFullYear() === now.getFullYear() &&
        selectedDate.getMonth() === now.getMonth() &&
        selectedDate.getDate() === now.getDate();

    // If no date selected yet — show placeholder
    if (!selectedDate) {
        container.innerHTML =
            '<div style="grid-column:1/-1;text-align:center;color:#6b7280;' +
            'font-size:14px;padding:20px 0;">Please select a date first.</div>';
        return;
    }

    container.innerHTML = '';

    allSlots.forEach(function (slot) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'timeslot';
        btn.textContent = slot;

        var isPast = isToday && isSlotPastForToday(slot);
        var isBooked = bookedSlots.indexOf(slot) !== -1;

        if (isPast || isBooked) {
            btn.disabled = true;
            btn.classList.add('slot-disabled');
            btn.style.background = '#f1f5f9';
            btn.style.borderColor = '#e2e8f0';
            btn.style.color = '#c0c8d0';
            btn.style.cursor = 'not-allowed';
            btn.style.opacity = '0.6';
            btn.style.textDecoration = isBooked ? 'line-through' : 'none';
            btn.title = isBooked ? 'Already booked' : 'Time has passed';
        } else {
            if (selectedTime === slot) {
                btn.classList.add('selected');
            }
            (function (b, s) {
                b.addEventListener('click', function () {
                    selectTime(b, s);
                });
            })(btn, slot);
        }

        container.appendChild(btn);
    });
}

// -----------------------------------------------
// RENDER CALENDAR
// -----------------------------------------------
function renderCalendar() {
    var year = currentDate.getFullYear();
    var month = currentDate.getMonth();

    document.getElementById('calMonthYear').textContent =
        monthNames[month] + ' ' + year;

    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var today = new Date();
    var todayMidnight = new Date(
        today.getFullYear(), today.getMonth(), today.getDate()
    );

    var container = document.getElementById('calDays');
    container.innerHTML = '';

    // Empty cells
    for (var i = 0; i < firstDay; i++) {
        var empty = document.createElement('div');
        empty.className = 'cal-day empty';
        container.appendChild(empty);
    }

    for (var d = 1; d <= daysInMonth; d++) {
        var cell = document.createElement('div');
        var cellDate = new Date(year, month, d);
        cell.className = 'cal-day';
        cell.textContent = d;

        var isToday = (
            d === today.getDate() &&
            month === today.getMonth() &&
            year === today.getFullYear()
        );

        // Past date — disabled
        if (cellDate < todayMidnight) {
            cell.classList.add('disabled');
        }
        // Today — disable if past 5:00 PM operating cutoff
        else if (isToday && isPastOperatingHours()) {
            cell.classList.add('disabled');
            cell.title = 'Clinic is now closed. Please book for tomorrow.';
        }
        // All other dates (including Sundays) — clickable
        else {
            (function (date, el) {
                el.addEventListener('click', function () {
                    selectDate(date, el);
                });
            })(cellDate, cell);
        }

        // Highlight today
        if (isToday) {
            cell.classList.add('today');
        }

        // Highlight selected
        if (
            selectedDate &&
            d === selectedDate.getDate() &&
            month === selectedDate.getMonth() &&
            year === selectedDate.getFullYear()
        ) {
            cell.classList.add('selected');
        }

        container.appendChild(cell);
    }
}

// -----------------------------------------------
// SELECT A DATE
// -----------------------------------------------
function selectDate(date, el) {
    var now = new Date();
    var isToday = date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate();

    // Block if today is past operating hours
    if (isToday && isPastOperatingHours()) {
        return;
    }

    selectedDate = date;
    selectedTime = null;
    document.getElementById('apptTimeHidden').value = '';

    var y = date.getFullYear();
    var mo = String(date.getMonth() + 1).padStart(2, '0');
    var day = String(date.getDate()).padStart(2, '0');
    var dateStr = y + '-' + mo + '-' + day;

    document.getElementById('apptDateHidden').value = dateStr;

    var dayName = dayNames[date.getDay()];
    var monthName = monthNames[date.getMonth()];
    document.getElementById('calSelectedDate').innerHTML =
        '&#128197; ' + dayName + ', ' + monthName + ' ' + date.getDate();

    renderCalendar();
    fetchBookedSlotsAndRender(dateStr);
}

// -----------------------------------------------
// AUTO-SELECT NEXT AVAILABLE DATE ON LOAD
// Skips today if past operating hours
// -----------------------------------------------
function autoSelectFirstAvailableDate() {
    var today = new Date();
    var start;

    // If past 5PM, start from tomorrow
    if (isPastOperatingHours()) {
        start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    } else {
        start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    }

    // Set calendar to that month
    currentDate = new Date(start.getFullYear(), start.getMonth(), 1);

    // Pre-select that date
    selectedDate = start;

    var y = start.getFullYear();
    var mo = String(start.getMonth() + 1).padStart(2, '0');
    var day = String(start.getDate()).padStart(2, '0');
    var dateStr = y + '-' + mo + '-' + day;

    document.getElementById('apptDateHidden').value = dateStr;

    var dayName = dayNames[start.getDay()];
    var monthName = monthNames[start.getMonth()];
    document.getElementById('calSelectedDate').innerHTML =
        '&#128197; ' + dayName + ', ' + monthName + ' ' + start.getDate();

    renderCalendar();
    fetchBookedSlotsAndRender(dateStr);
}

// -----------------------------------------------
// SELECT TIME SLOT
// -----------------------------------------------
function selectTime(el, time) {
    document.querySelectorAll('.timeslot').forEach(function (s) {
        s.classList.remove('selected');
    });
    el.classList.add('selected');
    selectedTime = time;
    document.getElementById('apptTimeHidden').value = time;
}

// -----------------------------------------------
// CHANGE MONTH
// -----------------------------------------------
function changeMonth(direction) {
    currentDate.setMonth(currentDate.getMonth() + direction);
    renderCalendar();
}

// -----------------------------------------------
// INIT
// -----------------------------------------------
document.addEventListener('DOMContentLoaded', function () {
    autoSelectFirstAvailableDate();
});