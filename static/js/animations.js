/* MentiMath — Landing Animations */

// ─── Animated Number Counters ─────────────────
function animateCounter(el, target, duration = 1800) {
  let start = 0;
  const step = target / (duration / 16);
  const timer = setInterval(() => {
    start += step;
    if (start >= target) {
      start = target;
      clearInterval(timer);
    }
    const formatted = start >= 1000
      ? Math.floor(start).toLocaleString('en-IN') + '+'
      : Math.floor(start) + (target === 100 ? '%' : '');
    el.textContent = formatted;
  }, 16);
}

// ─── Intersection Observer for scroll triggers ─
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      const el = e.target;
      const target = parseInt(el.dataset.target);
      animateCounter(el, target);
      io.unobserve(el);
    }
  });
}, { threshold: 0.5 });

document.querySelectorAll('[data-target]').forEach(el => io.observe(el));

// ─── Stagger feature cards ────────────────────
const cards = document.querySelectorAll('.feature-card');
const cardIO = new IntersectionObserver((entries) => {
  entries.forEach((e, i) => {
    if (e.isIntersecting) {
      e.target.style.animation = `fadeUp 0.5s ${i * 0.08}s ease both`;
      cardIO.unobserve(e.target);
    }
  });
}, { threshold: 0.1 });
cards.forEach(c => cardIO.observe(c));

// ─── Topic chips hover sparkle ────────────────
document.querySelectorAll('.topic-chip').forEach(chip => {
  chip.addEventListener('mouseenter', () => {
    chip.style.transform = 'translateY(-4px) scale(1.02)';
  });
  chip.addEventListener('mouseleave', () => {
    chip.style.transform = '';
  });
});

// ─── Smooth scroll for anchor links ──────────
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
  });
});
