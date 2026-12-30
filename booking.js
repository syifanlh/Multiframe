const bookingForm = document.querySelector("#booking-form");
const bookingDate = document.querySelector("#booking-date");
const bookingDay = document.querySelector("#booking-day");
const bookingPackage = document.querySelector("#booking-package");
const bookingPhotoType = document.querySelector('select[name="jenis_foto"]');
const bookingPrice = document.querySelector("#booking-price");
const bookingMessage = document.querySelector("#booking-message");
const bookingTime = document.querySelector("#booking-time");
const customTimeField = document.querySelector("#custom-time-field");
const customTimeEndField = document.querySelector("#custom-time-end-field");
const customTimeStart = document.querySelector("#custom-time-start");
const customTimeEnd = document.querySelector("#custom-time-end");
const bookingStatusForm = document.querySelector("#booking-status-form");
const bookingStatusInput = document.querySelector("#booking-status-lookup");
const bookingStatusSubmit = document.querySelector("#booking-status-submit");
const bookingStatusMessage = document.querySelector("#booking-status-message");
const bookingStatusResult = document.querySelector("#booking-status-result");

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

function getSelectedBookingPrice() {
    if (!bookingPackage) return 0;
    const selected = bookingPackage.options[bookingPackage.selectedIndex];
    if (!selected || !selected.value) return 0;

    const photoType = bookingPhotoType ? bookingPhotoType.value.trim().toLocaleLowerCase("id") : "";
    const priceOptions = JSON.parse(selected.dataset.priceOptions || "[]");
    const matchingPriceOption = priceOptions.find(function(option) {
        const label = String(option.label || "").trim().toLocaleLowerCase("id");
        return photoType && (label === photoType || label === "foto " + photoType);
    });

    if (matchingPriceOption) {
        const optionPrice = Number(matchingPriceOption.price_amount);
        if (Number.isFinite(optionPrice) && optionPrice >= 0) return optionPrice;
        const priceFromLabel = String(matchingPriceOption.price || "").replace(/\D/g, "");
        if (priceFromLabel) return Number(priceFromLabel);
    }

    const packagePrice = Number(selected.dataset.price || 0);
    return Number.isFinite(packagePrice) ? packagePrice : 0;
}

function updateBookingPrice() {
    if (!bookingPrice) return 0;

    const price = getSelectedBookingPrice();
    if (!price) {
        bookingPrice.value = "";
        return 0;
    }

    bookingPrice.value = "Rp " + price.toLocaleString("id-ID");
    return price;
}
if (bookingPackage) bookingPackage.addEventListener("change", updateBookingPrice);
if (bookingPhotoType) bookingPhotoType.addEventListener("change", updateBookingPrice);

const requestedPackage = new URLSearchParams(window.location.search).get("package");

async function loadPackageOptions() {
    if (!bookingPackage) return;
    try {
        const packages = await window.MultiFramePackageService.list();
        const previousValue = bookingPackage.value;
        bookingPackage.textContent = "";
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.disabled = true;
        placeholder.selected = true;
        placeholder.textContent = packages.length ? "Pilih paket foto" : "Belum ada paket tersedia";
        bookingPackage.appendChild(placeholder);

        packages.forEach(function(item) {
            const option = document.createElement("option");
            option.value = item.slug;
            option.dataset.price = item.price_amount || 0;
            option.dataset.priceOptions = JSON.stringify(item.price_options || []);
            option.textContent = item.name;
            bookingPackage.appendChild(option);
        });
        bookingPackage.disabled = packages.length === 0;

        const selectedOption = Array.from(bookingPackage.options).find(function(option) {
            return option.value === previousValue ||
                option.value === requestedPackage ||
                option.textContent === requestedPackage;
        });
        if (selectedOption) {
            selectedOption.selected = true;
            bookingPackage.dispatchEvent(new Event("change"));
        } else if (bookingPrice) {
            bookingPrice.value = "";
        }
    } catch (error) {
        console.error("Gagal memuat paket booking:", error);
        bookingPackage.textContent = "";
        const errorOption = document.createElement("option");
        errorOption.value = "";
        errorOption.disabled = true;
        errorOption.selected = true;
        errorOption.textContent = "Paket tidak dapat dimuat";
        bookingPackage.appendChild(errorOption);
        bookingPackage.disabled = true;
    }
}

if (bookingPackage && window.MultiFramePackageService) {
    loadPackageOptions();
    window.MultiFramePackageService.subscribe(loadPackageOptions);
}

const sopModal = document.querySelector("#booking-sop-modal");
const bookingSopContent = document.querySelector("#booking-sop-content");
const bookingSopLoadMessage = document.querySelector("#booking-sop-load-message");
const sopOpen = document.querySelector("#booking-sop-open");
const sopConfirm = document.querySelector("#booking-sop-confirm");
const bookingSubmit = document.querySelector("#booking-submit");
const bookingSubmitWrap = document.querySelector("#booking-submit-wrap");

const supabaseConfig = window.MULTIFRAME_SUPABASE_CONFIG;
const SUPABASE_URL = supabaseConfig ? supabaseConfig.url : "";
const SUPABASE_ANON_KEY = supabaseConfig ? supabaseConfig.publishableKey : "";
const bookingSupabase = typeof supabase !== "undefined" && SUPABASE_URL && SUPABASE_ANON_KEY
    ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

async function loadSopSteps() {
    if (!bookingSopContent) return;

    try {
        if (!bookingSupabase) throw new Error("Koneksi Supabase belum tersedia.");
        const { data, error } = await bookingSupabase
            .from("sop_steps")
            .select("step_number, title_id, desc_en")
            .order("step_number", { ascending: true });
        if (error) throw error;

        bookingSopContent.textContent = "";
        if (!data || !data.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "booking-sop-empty";
            emptyMessage.textContent = "Belum ada langkah SOP.";
            bookingSopContent.appendChild(emptyMessage);
            bookingSopLoadMessage.hidden = true;
            return;
        }

        data.forEach(function(step) {
            const article = document.createElement("article");
            const number = document.createElement("span");
            number.textContent = String(step.step_number).padStart(2, "0");
            const copy = document.createElement("div");
            const title = document.createElement("strong");
            title.textContent = step.title_id || "";
            const description = document.createElement("p");
            description.textContent = step.desc_en || "";
            copy.append(title, description);
            article.append(number, copy);
            bookingSopContent.appendChild(article);
        });
        bookingSopLoadMessage.hidden = true;
    } catch (error) {
        console.error("Gagal memuat SOP reservasi:", error);
        bookingSopLoadMessage.textContent = "Gagal memuat SOP terbaru: " + error.message + " Panduan bawaan ditampilkan.";
        bookingSopLoadMessage.hidden = false;
    }
}

function formatBookingStatusCode(id) {
    return "MF-" + String(id).padStart(4, "0");
}

function showBookingStatusMessage(message, state) {
    bookingStatusMessage.textContent = message;
    bookingStatusMessage.dataset.state = state;
    bookingStatusMessage.hidden = false;
}

function displayBookingStatus(booking) {
    const date = booking.tanggal
        ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" })
            .format(new Date(booking.tanggal + "T12:00:00"))
        : "-";
    const price = booking.harga || (booking.harga_angka !== null && booking.harga_angka !== undefined
        ? "Rp " + Number(booking.harga_angka).toLocaleString("id-ID")
        : "—");
    const status = booking.status || "Menunggu";
    const statusClasses = {
        Menunggu: "booking-status-pending",
        Dikonfirmasi: "booking-status-confirmed",
        Diproses: "booking-status-processing",
        Selesai: "booking-status-done"
    };

    document.getElementById("booking-status-code").textContent = formatBookingStatusCode(booking.id);
    document.getElementById("booking-status-name").textContent = booking.nama || "Tanpa Nama";
    document.getElementById("booking-status-package").textContent = booking.paket || "-";
    document.getElementById("booking-status-date").textContent = date;
    document.getElementById("booking-status-time").textContent = booking.waktu || "-";
    document.getElementById("booking-status-price").textContent = price;

    const statusBadge = document.getElementById("booking-status-badge");
    statusBadge.textContent = status;
    statusBadge.className = "booking-status-badge " + (statusClasses[status] || "booking-status-pending");
    bookingStatusResult.hidden = false;
}

if (bookingStatusForm) {
    bookingStatusForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        bookingStatusResult.hidden = true;

        if (!bookingSupabase) {
            showBookingStatusMessage("Koneksi ke database belum tersedia. Silakan coba lagi nanti.", "error");
            return;
        }

        const query = bookingStatusInput.value.trim();

        const originalButtonText = bookingStatusSubmit.textContent;
        bookingStatusSubmit.disabled = true;
        bookingStatusSubmit.textContent = "Memeriksa...";
        showBookingStatusMessage("Sedang memeriksa status booking...", "pending");

        try {
            const { data, error } = await bookingSupabase.rpc("check_booking_status", {
                search_query: query
            });
            if (error) throw error;

            const booking = Array.isArray(data) ? data[0] : data;
            if (!booking) {
                showBookingStatusMessage("Booking tidak ditemukan. Periksa kembali kode booking atau ID Telegram.", "error");
                return;
            }

            displayBookingStatus(booking);
            bookingStatusMessage.hidden = true;
        } catch (error) {
            console.error("Gagal memeriksa status booking:", error);
            const errorMessage = error && error.message ? error.message : String(error);
            showBookingStatusMessage("Gagal memeriksa status booking: " + errorMessage, "error");
        } finally {
            bookingStatusSubmit.disabled = false;
            bookingStatusSubmit.textContent = originalButtonText;
        }
    });
}

async function loadBookedSchedule() {
    const tbody = document.getElementById("booked-schedule-list");
    if (!tbody || !bookingSupabase) return;

    const { data, error } = await bookingSupabase.rpc("get_booked_schedule");
    if (error) {
        console.error("Gagal memuat jadwal:", error);
        tbody.innerHTML = '<tr><td colspan="3" class="booked-schedule-empty" style="color:#b91c1c;">Gagal memuat jadwal studio.</td></tr>';
        return;
    }

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="booked-schedule-empty" style="color:#23845b;">Semua jadwal masih kosong! Silakan pilih tanggal yang kamu mau.</td></tr>';
        return;
    }

    tbody.innerHTML = data.map(function(item) {
        const tgl = new Date(item.tanggal + "T12:00:00").toLocaleDateString("id-ID", {
            weekday: "long", day: "numeric", month: "long", year: "numeric"
        });
        return `
            <tr>
                <td style="font-weight: 500;">${tgl}</td>
                <td style="color: #52627a;">${item.waktu} WIB</td>
                <td><span class="booked-badge">Booked</span></td>
            </tr>
        `;
    }).join("");
}

document.addEventListener("DOMContentLoaded", loadBookedSchedule);
document.addEventListener("DOMContentLoaded", loadSopSteps);

function openSopModal() {
    if (!sopModal) return;
    sopModal.hidden = false;
    document.body.classList.add("sop-modal-open");
}

function closeSopModal() {
    if (!sopModal) return;
    sopModal.hidden = true;
    document.body.classList.remove("sop-modal-open");
}

if (sopOpen) sopOpen.addEventListener("click", openSopModal);
if (bookingSubmitWrap) {
    bookingSubmitWrap.addEventListener("click", function() {
        if (bookingSubmit && bookingSubmit.disabled) {
            openSopModal();
            bookingSubmitWrap.classList.add("is-warning");
            window.setTimeout(function() {
                bookingSubmitWrap.classList.remove("is-warning");
            }, 3000);
        }
    });
}
if (sopConfirm) {
    sopConfirm.addEventListener("click", function() {
        closeSopModal();
        if (bookingSubmit) {
            bookingSubmit.disabled = false;
            bookingSubmit.textContent = "Kirim Booking ";
            const arrow = document.createElement("span");
            arrow.setAttribute("aria-hidden", "true");
            arrow.textContent = "→";
            bookingSubmit.appendChild(arrow);
        }
    });
}
document.querySelectorAll("[data-sop-close]").forEach(function(button) {
    button.addEventListener("click", closeSopModal);
});
document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && sopModal && !sopModal.hidden) closeSopModal();
});

if (bookingForm) {
    bookingForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        if (bookingSubmit && bookingSubmit.disabled) {
            openSopModal();
            if (bookingMessage) {
                bookingMessage.textContent = "Baca SOP dan konfirmasi terlebih dahulu sebelum mengirim booking.";
                bookingMessage.hidden = false;
                bookingMessage.dataset.state = "error";
            }
            return;
        }
        const hargaAngka = updateBookingPrice();
        const data = new FormData(bookingForm);
        const telegram = String(data.get("telegram") || "").trim();
        const isCustomTime = bookingTime && bookingTime.value === "custom";
        const waktu = isCustomTime
            ? data.get("waktu_mulai") + "-" + data.get("waktu_selesai")
            : String(data.get("waktu") || "");

        const selectedPackage = bookingPackage.options[bookingPackage.selectedIndex];

        const newBooking = {
            nama: String(data.get("nama") || "").trim(),
            prodi: String(data.get("prodi") || "").trim(),
            semester: String(data.get("semester") || ""),
            telegram: telegram,
            waktu: waktu,
            tanggal: String(data.get("tanggal") || ""),
            hari: String(data.get("hari") || ""),
            paket: String(selectedPackage ? selectedPackage.textContent : ""),
            jenis_foto: String(data.get("jenis_foto") || ""),
            harga: String(data.get("harga") || ""),
            harga_angka: hargaAngka,
            status: "Menunggu"
        };

        if (!bookingSupabase) {
            bookingMessage.textContent = "Koneksi database Supabase belum siap.";
            bookingMessage.hidden = false;
            bookingMessage.dataset.state = "error";
            return;
        }

        const originalText = bookingSubmit.innerHTML;
        bookingSubmit.disabled = true;
        bookingSubmit.textContent = "Menyimpan booking...";

        const { error } = await bookingSupabase.from("bookings").insert([newBooking]);

        bookingSubmit.disabled = false;
        bookingSubmit.innerHTML = originalText;

        if (error) {
            console.error("Error insert booking:", error);
            bookingMessage.textContent = "Gagal menyimpan booking: " + error.message;
            bookingMessage.hidden = false;
            bookingMessage.dataset.state = "error";
            return;
        }

        bookingMessage.textContent = "Booking berhasil disimpan! Tim Multimedia UNIDA Putri akan segera mengonfirmasi melalui Telegram.";
        bookingMessage.hidden = false;
        bookingMessage.dataset.state = "success";

        bookingForm.reset();
        updateTimeOptions();
        if (bookingDay) bookingDay.value = "";
        if (bookingPrice) bookingPrice.value = "";
        await loadBookedSchedule();
    });
}
