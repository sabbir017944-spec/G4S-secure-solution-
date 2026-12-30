import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, getDocs, setDoc, updateDoc, collection, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const fb = initializeApp(firebaseConfig), auth = getAuth(fb), db = getFirestore(fb);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ROLES = { admin: "Admin", site_incharge: "Site In-charge", supervisor: "Supervisor", assistant: "Assistant Supervisor", guard: "Security Guard" };
const SHIFTS = { A: 360, B: 840, C: 1320 };       // start, minutes after midnight
const OFFSET = 360;                               // Bangladesh time UTC+6; keep equal to firestore.rules
const day = (ago = 0) => new Date(Date.now() + OFFSET * 60000 - ago * 864e5).toISOString().slice(0, 10);
const time = t => t ? t.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "–";
const late = r => { if (!r.checkIn) return false; const d = r.checkIn.toDate(); const m = (d.getHours() * 60 + d.getMinutes() - SHIFTS[r.shift] + 1440) % 1440; return m > 10 && m < 720; };
let me, uid, page = "Dashboard";

function toast(msg) { $("#toast").textContent = msg; clearTimeout(toast.t); toast.t = setTimeout(() => $("#toast").textContent = "", 4000); }
const fail = e => { console.error(e); toast("That didn’t work: " + (e.code || e.message)); };
const rows = async (name, ...filters) => (await getDocs(query(collection(db, name), ...filters))).docs.map(d => ({ id: d.id, ...d.data() }));
const list = (items, empty) => items.length ? items.join("") : `<p>${empty}</p>`;
const record = r => `<div class="row"><span>${esc(r.name)} (${esc(r.employeeId)})<br><small>${r.date}, shift ${r.shift}${late(r) ? ", late" : ""}</small></span><span>${time(r.checkIn)} to ${time(r.checkOut)}</span></div>`;

const views = {
  async Dashboard() {
    const mine = (await rows("attendance", where("uid", "==", uid))).sort((a, b) => b.date.localeCompare(a.date));
    let stats = "";
    if (me.role !== "guard") {
      const admin = me.role === "admin", site = where("siteId", "==", me.siteId);
      const staff = (await rows("users", ...(admin ? [] : [site]))).filter(u => u.active);
      const today = await rows("attendance", where("date", "==", day()), ...(admin ? [] : [site]));
      stats = `<div class="stats">${[["Total employees", staff.length], ["Present today", today.length], ["Not checked in", Math.max(0, staff.length - today.length)], ["On duty now", today.filter(r => !r.checkOut).length]].map(([l, n]) => `<div class="card">${l}<b>${n}</b></div>`).join("")}</div>
      <div class="card"><h3>Today’s attendance</h3>${list(today.map(record), "No one has checked in today.")}</div>`;
    }
    const open = mine.find(r => !r.checkOut && r.date >= day(1));
    const done = !open && mine.some(r => r.date === day());
    return `${stats}<div class="card"><h3>My duty</h3>
      ${open ? `<p>Checked in at ${time(open.checkIn)}, shift ${open.shift}.</p><button data-out="${open.id}">Check out</button>`
        : done ? "<p>Today’s duty is complete.</p>"
        : `<label>Shift<select id="shift"><option value="A">A (06:00)</option><option value="B">B (14:00)</option><option value="C">C (22:00)</option></select></label><button data-in>Check in</button>`}</div>
      <div class="card"><h3>My history</h3>${list(mine.slice(0, 31).map(record), "Your check-ins will appear here.")}</div>`;
  },
  async Employees() {
    const all = await rows("users");
    const field = (id, label) => `<label>${label}<input name="${id}" required></label>`;
    return `<form class="card" id="emp"><h3>Add or edit employee</h3>${field("uid", "Login UID (from Firebase Authentication)")}${field("name", "Full name")}${field("employeeId", "Employee ID")}${field("siteId", "Site code")}
      <label>Role<select name="role">${Object.entries(ROLES).reverse().map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
      <label>Status<select name="active"><option value="1">Active</option><option value="">Deactivated</option></select></label><button>Save employee</button></form>
      <div class="card">${all.map(u => `<div class="row"><span>${esc(u.name)}<br><small>${esc(u.employeeId)}, ${ROLES[u.role]}, ${esc(u.siteId)}${u.active ? "" : ", deactivated"}</small></span><button class="ghost" data-edit='${esc(JSON.stringify(u))}'>Edit</button></div>`).join("")}</div>`;
  }
};

async function render() {
  const pages = me.role === "admin" ? ["Dashboard", "Employees"] : ["Dashboard"];
  $("#nav").innerHTML = pages.map(p => `<button data-page="${p}" ${p === page ? 'aria-current="page"' : ""}>${p}</button>`).join("");
  $("#view").innerHTML = "<p>Loading…</p>";
  try { $("#view").innerHTML = await views[page](); }
  catch (e) { $("#view").innerHTML = "<p>Couldn’t load this page. Check your connection and try again.</p>"; fail(e); }
}

onAuthStateChanged(auth, async user => {
  $("#app").hidden = true; $("#view").innerHTML = ""; $("#login").hidden = !!user;
  if (!user) return;
  try {
    uid = user.uid; me = (await getDoc(doc(db, "users", uid))).data();
    if (!me?.active) { toast("This account isn’t active. Contact your admin."); return signOut(auth); }
    page = "Dashboard"; $("#app").hidden = false;
    $("#who").textContent = me.name; $("#role").textContent = ROLES[me.role];
    render();
  } catch (e) { fail(e); signOut(auth); }
});

$("#loginForm").onsubmit = e => { e.preventDefault(); signInWithEmailAndPassword(auth, $("#email").value, $("#password").value).catch(fail); };
$("#reset").onclick = () => $("#email").value && $("#email").checkValidity()
  ? sendPasswordResetEmail(auth, $("#email").value).then(() => toast("If that account exists, a reset email is on its way.")).catch(fail)
  : toast("Enter your email first.");
$("#logout").onclick = () => signOut(auth);
$("#theme").onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === "dark" ? "" : "dark"; };
$("#nav").onclick = e => { if (e.target.dataset.page) { page = e.target.dataset.page; render(); } };

$("#view").onclick = async e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.edit) {
    const u = JSON.parse(b.dataset.edit), f = $("#emp").elements;
    for (const k of ["name", "employeeId", "siteId", "role"]) f[k].value = u[k];
    f.uid.value = u.id; f.active.value = u.active ? "1" : ""; return scrollTo(0, 0);
  }
  if (!("in" in b.dataset) && !b.dataset.out) return;
  if (b.dataset.out && !confirm("Check out now?")) return;
  b.disabled = true;
  try {
    if (b.dataset.out) await updateDoc(doc(db, "attendance", b.dataset.out), { checkOut: serverTimestamp() });
    else await setDoc(doc(db, "attendance", `${uid}_${day()}`), { uid, name: me.name, employeeId: me.employeeId, siteId: me.siteId, shift: $("#shift").value, date: day(), checkIn: serverTimestamp(), checkOut: null });
    toast(b.dataset.out ? "Checked out" : "Checked in"); render();
  } catch (err) { b.disabled = false; fail(err); }
};
$("view").onsubmit = async e => {
  e.preventDefault();
  const { uid: id, active, ...data } = Object.fromEntries(new FormData(e.target));
  if (id === uid && (!active || data.role !== "admin")) return toast("You can’t remove your own admin access.");
  try { await setDoc(doc(db, "users", id.trim()), { ...data, active: !!active }); toast("Employee saved"); render(); }
  catch (err) { fail(err); }
};
