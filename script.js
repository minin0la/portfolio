// Page interactions (the 3D fleet lives in fleet.js)
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;

document.getElementById("year").textContent = new Date().getFullYear();

// ---- Split text into per-letter spans ----
function splitLetters(el) {
  const text = el.textContent;
  el.textContent = "";
  [...text].forEach((ch, i) => {
    const s = document.createElement("span");
    s.className = "ch";
    s.textContent = ch;
    s.dataset.ch = ch;
    s.style.setProperty("--i", i);
    el.appendChild(s);
  });
}
let offset = 0;
document.querySelectorAll(".headline .line").forEach((line) => {
  splitLetters(line);
  line.querySelectorAll(".ch").forEach((c) => c.style.setProperty("--i", offset++));
});
document.querySelectorAll(".roll").forEach(splitLetters);

// ---- Singapore clock ----
const clockEl = document.getElementById("clock");
const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});
const tick = () => { clockEl.textContent = fmt.format(new Date()); };
tick();
setInterval(tick, 1000);

// ---- Mobile menu ----
const nav = document.getElementById("nav");
const menuBtn = document.querySelector(".menu-btn");
menuBtn.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.textContent = open ? "Close" : "Menu";
});
nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
  nav.classList.remove("open");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.textContent = "Menu";
}));

// ---- CAD crosshair ----
if (finePointer && !reduceMotion) {
  const ch = document.querySelector(".crosshair");
  const x = ch.querySelector(".ch-x");
  const y = ch.querySelector(".ch-y");
  const readout = ch.querySelector(".ch-readout");
  let mx = -100, my = -100, queued = false;

  const draw = () => {
    queued = false;
    x.style.transform = `translateY(${my}px)`;
    y.style.transform = `translateX(${mx}px)`;
    readout.style.transform = `translate(${mx + 12}px, ${my + 12}px)`;
    readout.textContent = `X ${String(Math.round(mx)).padStart(4, "0")} · Y ${String(Math.round(my + window.scrollY)).padStart(5, "0")}`;
  };
  window.addEventListener("pointermove", (e) => {
    mx = e.clientX; my = e.clientY;
    ch.classList.add("active");
    const t = e.target;
    ch.classList.toggle("on-link", !!(t.closest && t.closest("a, button, .unit, .node")));
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => ch.classList.remove("active"));
}

// ---- Reveal on scroll ----
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    revealObs.unobserve(e.target);
  });
}, { threshold: 0.18, rootMargin: "0px 0px -40px 0px" });
document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));

// Topology draws itself, rack units slide into their slots
const onceVisible = (el, cls, threshold = 0.25) => {
  if (!el) return;
  const o = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { el.classList.add(cls); o.disconnect(); }
  }, { threshold });
  o.observe(el);
};
onceVisible(document.getElementById("topology"), "live");
onceVisible(document.getElementById("rackStage"), "in", 0.2);

document.querySelectorAll(".rack .unit").forEach((u) =>
  u.addEventListener("animationend", () => u.classList.add("done"), { once: true })
);

// ---- Rack tilts with the pointer ----
const stage = document.getElementById("rackStage");
const rack = stage.querySelector(".rack");
if (finePointer && !reduceMotion) {
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    rack.style.setProperty("--ry", `${px * 12}deg`);
    rack.style.setProperty("--rx", `${-py * 8}deg`);
  });
  stage.addEventListener("pointerleave", () => {
    rack.style.removeProperty("--ry");
    rack.style.removeProperty("--rx");
  });
}

// ---- Sheet indicator + active nav ----
const indicator = document.querySelector(".sheet-indicator");
const sheetNo = document.getElementById("sheetNo");
const sheetTitle = document.getElementById("sheetTitle");
const sheetBar = document.getElementById("sheetBar");
const sections = [...document.querySelectorAll("[data-sheet]")];
const navLinks = [...nav.querySelectorAll("a")];
const footer = document.querySelector(".footer");

function onScroll() {
  const mid = window.innerHeight * 0.4;
  let current = sections[0];
  for (const s of sections) if (s.getBoundingClientRect().top <= mid) current = s;
  sheetNo.textContent = current.dataset.sheet;
  sheetTitle.textContent = current.dataset.title;
  navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${current.id}`));

  const max = document.documentElement.scrollHeight - window.innerHeight;
  sheetBar.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
  const footerVisible = footer.getBoundingClientRect().top < window.innerHeight;
  indicator.classList.toggle("show", window.scrollY > window.innerHeight * 0.5 && !footerVisible);
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
