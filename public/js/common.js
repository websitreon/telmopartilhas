export const $ = (s) => document.querySelector(s),
  root = $("#content"),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
export async function api(url, data) {
  const r = await fetch(
    "/api/" + url,
    data === undefined
      ? {}
      : data instanceof FormData
        ? { method: "POST", body: data }
        : {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(data),
          },
  );
  const out = await r.json();
  if (!r.ok) throw Error(out?.error || "Operação indisponível");
  return out;
}
export const ms = (n) =>
  n == null
    ? "—"
    : typeof n === "string"
      ? esc(n)
      : Math.floor(n / 60000) +
        ":" +
        ((n % 60000) / 1000).toFixed(3).padStart(6, "0");
export const img = (id, small = false) =>
  "/api/media/" + encodeURIComponent(id) + (small ? "?thumb" : "");
export const table = (headers, rows) =>
  rows.length
    ? `<div class="scroll" tabindex="0"><table><thead><tr>${headers
        .split("|")
        .map((h) => "<th>" + h + "</th>")
        .join(
          "",
        )}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`
    : "<p>Sem registos publicados.</p>";
export const opts = (rows, first = "Todas") =>
  `<option value="">${first}</option>` +
  rows
    .map(
      (x) =>
        `<option value="${esc(x.id ?? x)}">${esc(x.label ?? x.name ?? x)}</option>`,
    )
    .join("");
$("#menu").onclick = (e) =>
  e.target.setAttribute("aria-expanded", $("nav").classList.toggle("open"));
export const formData = (f) => Object.fromEntries(new FormData(f));
export function bind(form, fn) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    const o = form.querySelector("output"),
      btn = form.querySelector("button[type=submit]");
    if (btn) btn.disabled = true;
    o.textContent = "A enviar…";
    try {
      o.textContent = (await fn(formData(form))) || "Guardado.";
    } catch (err) {
      o.textContent = err.message;
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}
