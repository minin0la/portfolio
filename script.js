// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Sticky nav border + mobile toggle
const nav = document.querySelector(".nav");
const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");

window.addEventListener("scroll", () => {
  nav.classList.toggle("scrolled", window.scrollY > 10);
}, { passive: true });

toggle.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
links.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    links.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  })
);

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Terminal typing effect
const script = [
  { type: "cmd", text: "whoami" },
  { type: "out", html: '<span class="t-key">Natawat Hebnak</span> — Cloud Engineer @ NCS Group' },
  { type: "cmd", text: "cat ~/profile.yaml" },
  { type: "out", html:
    '<span class="t-key">clouds:</span>    [AWS, Azure]\n' +
    '<span class="t-key">fleet:</span>     90+ RHEL VMs\n' +
    '<span class="t-key">iac:</span>       Terraform + GitLab CI/CD\n' +
    '<span class="t-key">security:</span>  CIS / OpenSCAP / Nessus\n' +
    '<span class="t-key">automate:</span>  Ansible, Bash, Python' },
  { type: "cmd", text: "ls ~/homelab" },
  { type: "out", html:
    '<span class="t-ok">proxmox/</span>  <span class="t-ok">truenas/</span>  <span class="t-ok">opnsense/</span>\n' +
    '<span class="t-ok">traefik/</span>  <span class="t-ok">grafana/</span>  <span class="t-ok">crowdsec/</span>' },
  { type: "cmd", text: "" },
];

const typedEl = document.getElementById("typed");
const PROMPT = '<span class="t-prompt">$</span> ';

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function runTerminal() {
  if (reduceMotion) {
    typedEl.innerHTML = script
      .map((s) => (s.type === "cmd" ? PROMPT + `<span class="t-cmd">${s.text}</span>` : s.html))
      .join("\n");
    return;
  }
  let html = "";
  for (const step of script) {
    if (step.type === "cmd") {
      html += (html ? "\n" : "") + PROMPT;
      let typed = "";
      for (const ch of step.text) {
        typed += ch;
        typedEl.innerHTML = html + `<span class="t-cmd">${typed}</span>`;
        await sleep(45 + Math.random() * 40);
      }
      html += `<span class="t-cmd">${step.text}</span>`;
      await sleep(350);
    } else {
      html += "\n" + step.html;
      typedEl.innerHTML = html;
      await sleep(600);
    }
  }
  typedEl.innerHTML = html;
}
runTerminal();

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("visible");
    observer.unobserve(entry.target);
  });
}, { threshold: 0.15 });

document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
