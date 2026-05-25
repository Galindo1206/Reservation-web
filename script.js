const STORAGE_KEY = "reservationPro.reservations";
const BUSINESS_PHONE_KEY = "reservationPro.businessPhone";
const DEFAULT_PHONE = "15551234567";
const SLOTS = ["09:00", "09:45", "10:30", "11:15", "12:00", "13:30", "14:15", "15:00", "15:45", "16:30", "17:15", "18:00"];

const form = document.querySelector("#bookingForm");
const dateInput = document.querySelector("#date");
const timeInput = document.querySelector("#time");
const slotsEl = document.querySelector("#slots");
const slotHint = document.querySelector("#slotHint");
const availableCount = document.querySelector("#availableCount");
const tableBody = document.querySelector("#reservationTable");
const filterDate = document.querySelector("#filterDate");
const clearFilter = document.querySelector("#clearFilter");
const clearReservations = document.querySelector("#clearReservations");
const businessPhone = document.querySelector("#businessPhone");
const toast = document.querySelector("#toast");

const totalReservations = document.querySelector("#totalReservations");
const confirmedReservations = document.querySelector("#confirmedReservations");
const pendingReservations = document.querySelector("#pendingReservations");

let reservations = loadReservations();

function todayISO() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

function loadReservations() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveReservations() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function formatDate(date) {
  return new Intl.DateTimeFormat("es", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(`${date}T12:00:00`));
}

function reservedTimesFor(date) {
  return reservations
    .filter((reservation) => reservation.date === date)
    .map((reservation) => reservation.time);
}

function renderSlots() {
  const selectedDate = dateInput.value;
  const blocked = reservedTimesFor(selectedDate);
  const available = SLOTS.filter((slot) => !blocked.includes(slot));

  slotsEl.innerHTML = "";
  timeInput.value = "";

  SLOTS.forEach((slot) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slot";
    button.textContent = slot;
    button.disabled = blocked.includes(slot) || !selectedDate;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");

    button.addEventListener("click", () => {
      slotsEl.querySelectorAll(".slot").forEach((item) => {
        item.classList.remove("active");
        item.setAttribute("aria-checked", "false");
      });
      button.classList.add("active");
      button.setAttribute("aria-checked", "true");
      timeInput.value = slot;
    });

    slotsEl.appendChild(button);
  });

  slotHint.textContent = selectedDate ? `${available.length} disponibles` : "Selecciona una fecha";
  availableCount.textContent = `${available.length} horarios`;
}

function buildWhatsAppMessage(reservation) {
  return [
    "Hola, quiero confirmar esta reserva:",
    "",
    `Cliente: ${reservation.name}`,
    `Telefono: ${reservation.phone}`,
    `Servicio: ${reservation.service}`,
    `Fecha: ${formatDate(reservation.date)}`,
    `Hora: ${reservation.time}`,
    reservation.notes ? `Nota: ${reservation.notes}` : ""
  ].filter(Boolean).join("\n");
}

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `reservation-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function openWhatsApp(reservation) {
  const phone = (businessPhone.value || DEFAULT_PHONE).replace(/\D/g, "");
  localStorage.setItem(BUSINESS_PHONE_KEY, phone);
  const text = encodeURIComponent(buildWhatsAppMessage(reservation));
  window.open(`https://wa.me/${phone}?text=${text}`, "_blank", "noopener,noreferrer");
}

function createReservation(event) {
  event.preventDefault();

  if (!timeInput.value) {
    showToast("Elige un horario disponible para continuar.");
    return;
  }

  const reservation = {
    id: createId(),
    service: document.querySelector("#service").value,
    date: dateInput.value,
    time: timeInput.value,
    name: document.querySelector("#name").value.trim(),
    phone: document.querySelector("#phone").value.trim(),
    notes: document.querySelector("#notes").value.trim(),
    status: "pendiente",
    createdAt: new Date().toISOString()
  };

  reservations.unshift(reservation);
  saveReservations();
  renderAll();
  form.reset();
  dateInput.value = todayISO();
  renderSlots();
  openWhatsApp(reservation);
  showToast("Reserva guardada. Se abrio WhatsApp con el mensaje listo.");
}

function updateStats(list) {
  const confirmed = reservations.filter((item) => item.status === "confirmada").length;
  const pending = reservations.filter((item) => item.status !== "confirmada").length;

  totalReservations.textContent = reservations.length;
  confirmedReservations.textContent = confirmed;
  pendingReservations.textContent = pending;
  tableBody.dataset.count = list.length;
}

function renderTable() {
  const selectedFilter = filterDate.value;
  const visible = selectedFilter
    ? reservations.filter((reservation) => reservation.date === selectedFilter)
    : reservations;

  updateStats(visible);
  tableBody.innerHTML = "";

  if (!visible.length) {
    tableBody.innerHTML = '<tr><td class="empty" colspan="6">No hay reservas para mostrar.</td></tr>';
    return;
  }

  visible.forEach((reservation) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${reservation.name}</strong><br><small>${reservation.phone}</small></td>
      <td>${reservation.service}</td>
      <td>${formatDate(reservation.date)}</td>
      <td>${reservation.time}</td>
      <td><span class="status ${reservation.status}">${reservation.status}</span></td>
      <td>
        <div class="actions">
          <button class="button secondary mini" data-action="toggle" data-id="${reservation.id}" type="button">Estado</button>
          <button class="button primary mini" data-action="whatsapp" data-id="${reservation.id}" type="button">WhatsApp</button>
          <button class="button danger mini" data-action="delete" data-id="${reservation.id}" type="button">Eliminar</button>
        </div>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

function handleTableAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const reservation = reservations.find((item) => item.id === button.dataset.id);
  if (!reservation) return;

  if (button.dataset.action === "toggle") {
    reservation.status = reservation.status === "confirmada" ? "pendiente" : "confirmada";
    saveReservations();
    renderAll();
    showToast("Estado actualizado.");
  }

  if (button.dataset.action === "whatsapp") {
    openWhatsApp(reservation);
  }

  if (button.dataset.action === "delete") {
    reservations = reservations.filter((item) => item.id !== reservation.id);
    saveReservations();
    renderAll();
    showToast("Reserva eliminada.");
  }
}

function renderAll() {
  renderSlots();
  renderTable();
}

dateInput.min = todayISO();
dateInput.value = todayISO();
businessPhone.value = localStorage.getItem(BUSINESS_PHONE_KEY) || DEFAULT_PHONE;

form.addEventListener("submit", createReservation);
dateInput.addEventListener("change", renderSlots);
filterDate.addEventListener("change", renderTable);
tableBody.addEventListener("click", handleTableAction);
clearFilter.addEventListener("click", () => {
  filterDate.value = "";
  renderTable();
});
clearReservations.addEventListener("click", () => {
  if (!reservations.length) return;
  const confirmed = window.confirm("Quieres borrar todas las reservas guardadas?");
  if (!confirmed) return;
  reservations = [];
  saveReservations();
  renderAll();
  showToast("Reservas borradas.");
});

renderAll();
