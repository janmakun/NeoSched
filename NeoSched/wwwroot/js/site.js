// ── SLIDING NAV INDICATOR ──
document.addEventListener('DOMContentLoaded', function () {
    const indicator = document.querySelector('.nav-indicator');
    const links = document.querySelectorAll('.nav-links a');
    const navLinks = document.querySelector('.nav-links');

    if (!indicator || !links.length) return;

    const active = document.querySelector('.nav-links a.active');

    function moveIndicator(el, animate) {
        const parent = navLinks.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        if (!animate) {
            indicator.style.transition = 'none';
        } else {
            indicator.style.transition = 'left 0.35s cubic-bezier(0.4, 0, 0.2, 1), width 0.35s cubic-bezier(0.4, 0, 0.2, 1)';
        }
        indicator.style.left = (rect.left - parent.left) + 'px';
        indicator.style.width = rect.width + 'px';
        indicator.style.opacity = '1';
    }

    // Snap to active link on page load instantly
    if (active) {
        moveIndicator(active, false);
        setTimeout(() => {
            indicator.style.transition = 'left 0.35s cubic-bezier(0.4, 0, 0.2, 1), width 0.35s cubic-bezier(0.4, 0, 0.2, 1)';
        }, 50);
    }

    // Slide indicator on hover
    links.forEach(link => {
        link.addEventListener('mouseenter', function () {
            moveIndicator(this, true);
        });
    });

    // Snap back to active when mouse leaves the nav
    navLinks.addEventListener('mouseleave', function () {
        if (active) moveIndicator(active, true);
    });
});