const bookingForm = document.querySelector("#booking-form");
const bookingDate = document.querySelector("#booking-date");
const bookingDay = document.querySelector("#booking-day");
const bookingPackage = document.querySelector("#booking-package");
const bookingPrice = document.querySelector("#booking-price");
const bookingMessage = document.querySelector("#booking-message");
const bookingTime = document.querySelector("#booking-time");
const customTimeField = document.querySelector("#custom-time-field");
const customTimeEndField = document.querySelector("#custom-time-end-field");
const customTimeStart = document.querySelector("#custom-time-start");
const customTimeEnd = document.querySelector("#custom-time-end");

const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function formatTime(minutes) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    const mins = String(minutes % 60).padStart(2, "0");
    return hours + "." + mins;
}

function updateTimeOptions() {
    if (!bookingTime) return;

    bookingTime.innerHTML = '<option value="" selected disabled>Pilih waktu</option>';

    bookingTime.required = true;
    bookingTime.disabled = false;

    for (let start = 540; start <= 1320; start += 30) {
        const end = start + 30;
        if (end > 1320) break;

        const overlapsLunch = start < 780 && end > 720;
        const overlapsLunchStart = start >= 720 && start < 780;
        const overlapsDinner = start < 1140 && end > 1020;
        const overlapsDinnerStart = start >= 1020 && start < 1140;
        if (overlapsLunch || overlapsLunchStart || overlapsDinner || overlapsDinnerStart) continue;

        const option = document.createElement("option");
        option.value = formatTime(start) + "-" + formatTime(end);
        option.textContent = formatTime(start) + "-" + formatTime(end);
        bookingTime.appendChild(option);
    }

    const customOption = document.createElement("option");
    customOption.value = "custom";
    customOption.textContent = "Lainnya - isi sendiri";
    bookingTime.appendChild(customOption);
}

if (bookingTime) {
    bookingTime.addEventListener("change", function() {
        const isCustom = bookingTime.value === "custom";
        if (customTimeField) customTimeField.hidden = !isCustom;
        if (customTimeEndField) customTimeEndField.hidden = !isCustom;
        if (customTimeStart) customTimeStart.required = isCustom;
        if (customTimeEnd) customTimeEnd.required = isCustom;
        if (!isCustom && customTimeStart) {
            customTimeStart.value = "";
            customTimeStart.setCustomValidity("");
        }
        if (!isCustom && customTimeEnd) {
            customTimeEnd.value = "";
            customTimeEnd.setCustomValidity("");
        }
    });
}

function validateCustomTime() {
    if (!customTimeStart || !customTimeEnd) return;
    if (!customTimeStart.value || !customTimeEnd.value) return;

    const startParts = customTimeStart.value.split(":");
    const endParts = customTimeEnd.value.split(":");
    const start = Number(startParts[0]) * 60 + Number(startParts[1]);
    const end = Number(endParts[0]) * 60 + Number(endParts[1]);

    if (end <= start) {
        customTimeEnd.setCustomValidity("Waktu selesai harus lebih dari waktu mulai.");
    } else if (
        (start < 780 && end > 720) ||
        (start >= 720 && start < 780) ||
        (start < 1140 && end > 1020) ||
        (start >= 1020 && start < 1140)
    ) {
        customTimeStart.setCustomValidity("Waktu istirahat adalah 12.00-13.00 dan 17.00-19.00.");
        customTimeEnd.setCustomValidity("Waktu istirahat adalah 12.00-13.00 dan 17.00-19.00.");
    } else if (end > 1320) {
        customTimeEnd.setCustomValidity("Waktu selesai maksimal pukul 22.00.");
    } else {
        customTimeStart.setCustomValidity("");
        customTimeEnd.setCustomValidity("");
    }
}

if (customTimeStart) customTimeStart.addEventListener("input", validateCustomTime);
if (customTimeEnd) customTimeEnd.addEventListener("input", validateCustomTime);

updateTimeOptions();

if (bookingDate) {
    bookingDate.min = new Date().toISOString().split("T")[0];
}

if (bookingDate && bookingDay) {
    bookingDate.addEventListener("change", function() {
        if (!bookingDate.value) {
            bookingDay.value = "";
            return;
        }

        const date = new Date(bookingDate.value + "T00:00:00");
        bookingDay.value = dayNames[date.getDay()];
    });
}

if (bookingPackage && bookingPrice) {
    bookingPackage.addEventListener("change", function() {
        const selected = bookingPackage.options[bookingPackage.selectedIndex];
        const price = Number(selected.dataset.price || 0);

        if (!price) {
            bookingPrice.value = "";
            return;
        }

        bookingPrice.value = "Rp " + price.toLocaleString("id-ID");
    });
}

const requestedPackage = new URLSearchParams(window.location.search).get("package");
if (requestedPackage && bookingPackage) {
    const packageName = decodeURIComponent(requestedPackage);
    const matchingOption = Array.from(bookingPackage.options).find(function(option) {
        return option.value === packageName;
    });
    if (matchingOption) {
        bookingPackage.value = packageName;
        bookingPackage.dispatchEvent(new Event("change"));
    }
}

if (bookingForm) {
    bookingForm.addEventListener("submit", function(event) {
        event.preventDefault();
        const data = new FormData(bookingForm);
        const telegram = String(data.get("telegram") || "").trim();
        const isCustomTime = bookingTime && bookingTime.value === "custom";
        const waktu = isCustomTime
            ? data.get("waktu_mulai") + "-" + data.get("waktu_selesai")
            : data.get("waktu");
        const text = [
            "Halo Admin Multiframe, saya ingin melakukan booking:",
            "Nama: " + data.get("nama"),
            "Prodi: " + data.get("prodi"),
            "Semester: " + data.get("semester"),
            "ID Telegram: " + telegram,
            "Waktu: " + waktu,
            "Tanggal: " + data.get("tanggal"),
            "Hari: " + data.get("hari"),
            "Paket: " + data.get("paket"),
            "Jenis foto: " + data.get("jenis_foto"),
            "Harga: " + data.get("harga")
        ].join("\n");

        window.open("https://wa.me/6285732763562?text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer");
        bookingMessage.textContent = "Form booking sudah siap dikirim melalui WhatsApp.";
        bookingMessage.hidden = false;
        bookingMessage.dataset.state = "success";
    });
}
