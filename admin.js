(function() {
    const adminEmail = "arsip@unida.gontor.ac.id";
    const config = window.MULTIFRAME_SUPABASE_CONFIG;
    const supabaseLibrary = window.supabase;
    const supabaseClient = config && supabaseLibrary && supabaseLibrary.createClient
        ? supabaseLibrary.createClient(config.url, config.publishableKey)
        : null;

    const rows = document.getElementById("booking-rows");
    const search = document.getElementById("booking-search");
    const filter = document.getElementById("status-filter");
    const orderRows = document.getElementById("orders-rows");
    const orderSearch = document.getElementById("order-search");
    const orderStatusFilter = document.getElementById("order-status-filter");
    const orderDateFrom = document.getElementById("order-date-from");
    const orderDateTo = document.getElementById("order-date-to");
    const packageRows = document.getElementById("package-rows");
    const packageModal = document.getElementById("package-modal");
    const packageForm = document.getElementById("package-form");
    const packagePhotos = document.getElementById("package-photos");
    const packagePhotoPreview = document.getElementById("package-photo-preview");
    const packagePhotoUpload = document.getElementById("package-photo-upload");
    const sopRows = document.getElementById("sop-rows");
    const sopPage = document.getElementById("sop");
    const sopModal = document.getElementById("sop-modal");
    const sopForm = document.getElementById("sop-form");
    const bookingDetailModal = document.getElementById("booking-detail-modal");
    const bookingDetailStatus = document.getElementById("booking-detail-status");
    const bookingDetailSaveButton = document.getElementById("booking-detail-save");
    const bookingDetailTelegramLink = document.getElementById("booking-detail-telegram");
    const bookingDetailReminderLink = document.getElementById("booking-detail-reminder");
    const toast = document.getElementById("toast");
    const notificationPopover = document.getElementById("notification-popover");
    const notificationDot = document.getElementById("notification-dot");
    const notificationList = document.getElementById("notification-list");
    const ordersPage = document.getElementById("bookings");
    const packagesPage = document.getElementById("packages");
    const reportsPage = document.getElementById("reports");
    const dashboardView = document.getElementById("dashboard-view");
    const breadcrumbTitle = document.getElementById("breadcrumb-title");
    const notificationButton = document.getElementById("notification-button");
    const chartGrid = document.getElementById("report-chart-grid");
    const chartYLabels = document.getElementById("report-chart-y-labels");
    const chartXLabels = document.getElementById("report-chart-x-labels");
    const chartLine = document.getElementById("report-chart-line");
    const chartArea = document.getElementById("report-chart-area");
    const chartPoints = document.getElementById("report-chart-points");
    const reportIncomeGrid = document.getElementById("report-income-grid");
    const reportIncomeYLabels = document.getElementById("report-income-y-labels");
    const reportIncomeBars = document.getElementById("report-income-bars");
    const reportIncomeXLabels = document.getElementById("report-income-x-labels");
    const additionalIncomeRows = document.getElementById("additional-income-rows");
    const additionalIncomeMessage = document.getElementById("additional-income-message");
    const incomeModal = document.getElementById("income-modal");
    const incomeForm = document.getElementById("income-form");
    const incomeDateInput = document.getElementById("income-date");
    const incomeTitleInput = document.getElementById("income-title");
    const incomeAmountInput = document.getElementById("income-amount");
    const incomeNotesInput = document.getElementById("income-notes");
    const reviewRatingChartContent = document.getElementById("review-rating-chart-content");
    const reviewReportList = document.getElementById("review-report-list");
    const reportIncomeMessage = document.getElementById("report-income-message");
    const reviewReportMessage = document.getElementById("review-report-message");
    const scheduleList = document.getElementById("schedule-list");
    let toastTimer;
    let packagesCache = [];
    let sopStepsCache = [];
    let bookingsCache = [];
    let reviewsCache = [];
    let selectedBooking = null;
    let packagePhotoUploadInProgress = false;

    function redirectFromAdmin() {
        window.location.replace("index.html#login");
    }

    function notify(message) {
        toast.textContent = message;
        toast.classList.add("show");
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function() { toast.classList.remove("show"); }, 2600);
    }

    // --- 1. VERIFIKASI LOGIN ADMIN ---
    document.body.classList.add("auth-pending");
    if (!supabaseClient) {
        console.error("Supabase configuration is unavailable; admin access cannot be verified.");
        redirectFromAdmin();
        return;
    }

    supabaseClient.auth.onAuthStateChange(function(_event, session) {
        const email = session && session.user && session.user.email;
        if (!email || email.toLowerCase() !== adminEmail) redirectFromAdmin();
    });

    document.getElementById("admin-logout").addEventListener("click", async function() {
        const button = this;
        button.disabled = true;
        try {
            const { error } = await supabaseClient.auth.signOut({ scope: "local" });
            if (error) throw error;
            redirectFromAdmin();
        } catch (error) {
            console.error("Unable to sign out admin:", error);
            notify("Gagal keluar: " + error.message);
            button.disabled = false;
        }
    });

    supabaseClient.auth.getSession().then(function(result) {
        if (result.error) {
            console.error("Unable to verify admin session:", result.error);
            redirectFromAdmin();
            return;
        }
        const user = result.data.session && result.data.session.user;
        if (!user || !user.email || user.email.toLowerCase() !== adminEmail) {
            window.location.replace(user ? "index.html" : "index.html#login");
            return;
        }
        const displayName = user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name);
        document.getElementById("admin-name").textContent = displayName || "Admin MultiFrame";
        document.getElementById("admin-email").textContent = user.email;
        document.body.classList.remove("auth-pending");

        // Ambil data asli dari Supabase begitu admin terverifikasi
        loadBookingsFromSupabase();
        loadPackagesFromSupabase();
        loadSopSteps();
        loadReviewsFromSupabase();
        window.MultiFramePackageService.subscribe(loadPackagesFromSupabase);
    }).catch(function(error) {
        console.error("Unable to verify admin session:", error);
        redirectFromAdmin();
    });

    document.getElementById("today-date").textContent = new Intl.DateTimeFormat("id-ID", {
        weekday: "short", day: "numeric", month: "short", year: "numeric"
    }).format(new Date());

    // --- 2. LOAD DATA BOOKING DARI SUPABASE ---
    function formatCurrency(amount) {
        return "Rp " + amount.toLocaleString("id-ID");
    }

    function getBookingCode(item, index, total) {
        return "MF-" + String(item.id || (total - index)).toString().padStart(4, "0");
    }

    function normalizeBookingStatus(status) {
        if (status === "Dikonfirmasi") return "Konfirmasi";
        if (status === "Dibatalkan") return "Batal";
        return status || "Menunggu";
    }

    function getBookingAmount(item) {
        if (item.harga_angka !== undefined && item.harga_angka !== null && String(item.harga_angka).trim() !== "") {
            const amount = Number(item.harga_angka);
            if (Number.isFinite(amount)) return amount;
        }
        const amountText = String(item.harga || "").replace(/\D/g, "");
        return amountText ? Number(amountText) : 0;
    }

    function updateSummary(data) {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const currentMonthBookings = data.filter(function(item) {
            const date = item.tanggal ? new Date(item.tanggal + "T12:00:00") : null;
            return date && date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        });
        const completedBookings = data.filter(function(item) { return item.status === "Selesai"; });
        const monthlyRevenue = currentMonthBookings
            .filter(function(item) { return item.status === "Selesai"; })
            .reduce(function(total, item) { return total + getBookingAmount(item); }, 0);
        const revenue = completedBookings.reduce(function(total, item) {
            return total + getBookingAmount(item);
        }, 0);
        const customersThisMonth = new Set(currentMonthBookings.map(function(item) {
            return (item.nama || "").trim().toLocaleLowerCase("id");
        }).filter(Boolean));

        document.getElementById("total-bookings").textContent = data.length;
        document.getElementById("pending-bookings").textContent = data.filter(function(item) {
            return (item.status || "Menunggu") === "Menunggu";
        }).length;
        document.getElementById("monthly-revenue").textContent = formatCurrency(monthlyRevenue);
        document.getElementById("new-customers").textContent = customersThisMonth.size;
        document.getElementById("revenue-summary").textContent = formatCurrency(revenue);
        document.getElementById("report-total-bookings").textContent = data.length;
        document.getElementById("report-completed-bookings").textContent = completedBookings.length;
        document.getElementById("report-cancelled-bookings").textContent = data.filter(function(item) {
            return item.status === "Batal" || item.status === "Dibatalkan";
        }).length;
    }

    function renderTodaySchedule(data) {
        const now = new Date();
        const today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
        const todayBookings = data.filter(function(item) { return item.tanggal === today; })
            .sort(function(a, b) { return (a.waktu || "").localeCompare(b.waktu || ""); });
        scheduleList.textContent = "";
        if (!todayBookings.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "schedule-empty";
            emptyMessage.textContent = "Belum ada jadwal hari ini";
            scheduleList.appendChild(emptyMessage);
            return;
        }

        todayBookings.forEach(function(item) {
            const schedule = document.createElement("div");
            schedule.className = "schedule-item";
            const time = document.createElement("time");
            time.className = "schedule-time";
            time.textContent = item.waktu || "-";
            const mark = document.createElement("span");
            mark.className = "schedule-mark";
            const copy = document.createElement("div");
            copy.className = "schedule-copy";
            const service = document.createElement("strong");
            service.textContent = item.paket || "-";
            const customer = document.createElement("span");
            customer.textContent = item.nama || "Tanpa Nama";
            const status = document.createElement("span");
            status.className = "schedule-tag";
            status.textContent = item.status || "Menunggu";
            copy.appendChild(service);
            copy.appendChild(customer);
            schedule.appendChild(time);
            schedule.appendChild(mark);
            schedule.appendChild(copy);
            schedule.appendChild(status);
            scheduleList.appendChild(schedule);
        });
    }

    function renderPackageRows(packages) {
        packageRows.textContent = "";
        if (!packages.length) {
            const emptyRow = document.createElement("tr");
            const emptyCell = document.createElement("td");
            emptyCell.className = "package-empty";
            emptyCell.colSpan = 5;
            emptyCell.textContent = "Belum ada paket. Tambahkan paket pertama.";
            emptyRow.appendChild(emptyCell);
            packageRows.appendChild(emptyRow);
            return;
        }

        packages.forEach(function(item) {
            const row = document.createElement("tr");
            const photoCell = document.createElement("td");
            const coverPhoto = item.photos && item.photos[0] ? String(item.photos[0]).trim() : "";
            if (coverPhoto) {
                const thumbnail = document.createElement("img");
                thumbnail.className = "package-cover-thumbnail";
                thumbnail.src = coverPhoto;
                thumbnail.alt = "Foto sampul " + item.name;
                photoCell.appendChild(thumbnail);
            } else {
                photoCell.textContent = "-";
            }
            row.appendChild(photoCell);
            [item.name, item.category || "-", item.price_label || formatCurrency(item.price_amount || 0)].forEach(function(value) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });
            const actions = document.createElement("td");
            actions.className = "package-row-actions";
            const editButton = document.createElement("button");
            editButton.className = "button package-edit-button";
            editButton.type = "button";
            editButton.dataset.packageEdit = item.id;
            editButton.textContent = "Edit";
            const deleteButton = document.createElement("button");
            deleteButton.className = "button package-delete-button";
            deleteButton.type = "button";
            deleteButton.dataset.packageDelete = item.id;
            deleteButton.textContent = "Hapus";
            actions.append(editButton, deleteButton);
            row.appendChild(actions);
            packageRows.appendChild(row);
        });
    }

    async function loadPackagesFromSupabase() {
        packageRows.innerHTML = '<tr><td colspan="5" class="package-empty">Memuat paket...</td></tr>';
        try {
            const { data, error } = await supabaseClient
                .from("packages")
                .select("*")
                .order("sort_order", { ascending: true })
                .order("name", { ascending: true });
            if (error) throw error;

            packagesCache = data || [];
            renderPackageRows(packagesCache);
        } catch (error) {
            console.error("Gagal memuat paket:", error);
            packageRows.innerHTML = "";
            const errorRow = document.createElement("tr");
            const errorCell = document.createElement("td");
            errorCell.className = "package-empty package-error";
            errorCell.colSpan = 5;
            errorCell.textContent = "Gagal memuat paket: " + error.message;
            errorRow.appendChild(errorCell);
            packageRows.appendChild(errorRow);
        }
    }

    function packageSlug(value) {
        return value.normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLocaleLowerCase("id")
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
    }

    function linesFromTextarea(value) {
        return value.split(/\r?\n/).map(function(line) { return line.trim(); }).filter(Boolean);
    }

    function renderPackagePhotoPreview() {
        packagePhotoPreview.textContent = "";
        linesFromTextarea(packagePhotos.value).forEach(function(photoPath, index) {
            const thumbnail = document.createElement("div");
            thumbnail.className = "package-photo-thumbnail";
            const image = document.createElement("img");
            image.src = photoPath;
            image.alt = "Preview foto " + (index + 1);
            const removeButton = document.createElement("button");
            removeButton.className = "package-photo-remove";
            removeButton.type = "button";
            removeButton.dataset.removePackagePhoto = String(index);
            removeButton.setAttribute("aria-label", "Hapus foto " + (index + 1));
            removeButton.textContent = "×";
            thumbnail.append(image, removeButton);
            packagePhotoPreview.appendChild(thumbnail);
        });
    }

    function showPackageForm(item) {
        packageForm.reset();
        document.getElementById("package-id").value = item ? item.id : "";
        document.getElementById("package-name").value = item ? item.name : "";
        document.getElementById("package-category").value = item ? item.category || "" : "";
        document.getElementById("package-price-label").value = item ? item.price_label || "" : "";
        document.getElementById("package-price-amount").value = item ? item.price_amount || 0 : "";
        document.getElementById("package-summary").value = item ? item.summary || "" : "";
        document.getElementById("package-description").value = item ? item.description || "" : "";
        document.getElementById("package-includes").value = item ? (item.includes || []).join("\n") : "";
        document.getElementById("package-price-options").value = item
            ? (item.price_options || []).map(function(option) {
                const amount = option.price_amount !== undefined
                    ? option.price_amount
                    : Number(String(option.price || "").replace(/\D/g, "")) || 0;
                return [option.label || "", amount, option.duration || "", option.capacity || ""].join(" | ");
            }).join("\n")
            : "";
        packagePhotos.value = item ? (item.photos || []).join("\n") : "";
        renderPackagePhotoPreview();
        document.getElementById("package-modal-title").textContent = item ? "Edit paket" : "Tambah paket";
        document.getElementById("save-package-button").textContent = item ? "Simpan perubahan" : "Simpan paket";
        packageModal.hidden = false;
        document.getElementById("package-name").focus();
    }

    function closePackageForm() {
        if (packagePhotoUploadInProgress) return;
        packageModal.hidden = true;
        packageForm.reset();
        renderPackagePhotoPreview();
    }

    packagePhotos.addEventListener("input", renderPackagePhotoPreview);
    packagePhotoPreview.addEventListener("click", function(event) {
        const removeButton = event.target.closest("[data-remove-package-photo]");
        if (!removeButton) return;

        const photoIndex = Number(removeButton.dataset.removePackagePhoto);
        const photos = linesFromTextarea(packagePhotos.value);
        if (!Number.isInteger(photoIndex) || photoIndex < 0 || photoIndex >= photos.length) return;
        photos.splice(photoIndex, 1);
        packagePhotos.value = photos.join("\n");
        renderPackagePhotoPreview();
    });
    packagePhotoUpload.addEventListener("change", async function() {
        const files = Array.from(packagePhotoUpload.files || []);
        if (!files.length) return;

        const saveButton = document.getElementById("save-package-button");
        const closeButton = document.getElementById("package-modal-close");
        const cancelButton = document.getElementById("package-modal-cancel");
        const originalSaveLabel = saveButton.textContent;
        let uploadedCount = 0;
        packagePhotoUploadInProgress = true;
        packagePhotoUpload.disabled = true;
        saveButton.disabled = true;
        saveButton.textContent = "Mengunggah foto...";
        closeButton.disabled = true;
        cancelButton.disabled = true;

        try {
            for (const file of files) {
                if (file.type && !file.type.startsWith("image/")) {
                    throw new Error("File " + file.name + " bukan gambar.");
                }

                const safeFileName = file.name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "foto";
                const storagePath = "packages/" + Date.now() + "-" + window.crypto.randomUUID() + "-" + safeFileName;
                const { data, error } = await supabaseClient
                    .storage
                    .from("package-photos")
                    .upload(storagePath, file, { cacheControl: "3600", upsert: false });
                if (error) throw error;

                const publicUrl = supabaseClient.storage.from("package-photos").getPublicUrl(data.path).data.publicUrl;
                if (!publicUrl || !publicUrl.startsWith("https://")) {
                    throw new Error("URL publik foto HTTPS tidak tersedia.");
                }

                const photos = linesFromTextarea(packagePhotos.value);
                photos.push(publicUrl);
                packagePhotos.value = photos.join("\n");
                renderPackagePhotoPreview();
                uploadedCount += 1;
            }
            notify(uploadedCount + " foto berhasil diunggah.");
        } catch (error) {
            console.error("Gagal mengunggah foto paket:", error);
            const errorMessage = error && error.message ? error.message : String(error);
            notify("Gagal mengunggah foto: " + errorMessage + (uploadedCount
                ? " " + uploadedCount + " foto yang berhasil diunggah tetap ditambahkan."
                : ""));
        } finally {
            packagePhotoUploadInProgress = false;
            packagePhotoUpload.disabled = false;
            packagePhotoUpload.value = "";
            saveButton.disabled = false;
            saveButton.textContent = originalSaveLabel;
            closeButton.disabled = false;
            cancelButton.disabled = false;
        }
    });

    function getPriceOptions(value) {
        return linesFromTextarea(value).map(function(line, index) {
            const parts = line.split("|").map(function(part) { return part.trim(); });
            const amount = Number(parts[1]);
            if (!parts[0] || !/^\d+$/.test(parts[1] || "") || !Number.isSafeInteger(amount)) {
                throw new Error("Variasi harga baris " + (index + 1) + " harus mengikuti format nama | harga angka | durasi | kapasitas.");
            }
            return {
                label: parts[0],
                price: formatCurrency(amount),
                price_amount: amount,
                duration: parts[2] || "",
                capacity: parts[3] || ""
            };
        });
    }

    function getPackagePayload() {
        const id = document.getElementById("package-id").value;
        const name = document.getElementById("package-name").value.trim();
        const amount = Number(document.getElementById("package-price-amount").value);
        if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Harga booking harus berupa bilangan bulat yang valid.");
        const slug = packageSlug(name);
        if (!slug) throw new Error("Nama paket harus menghasilkan alamat katalog yang valid.");

        const existing = packagesCache.find(function(item) { return item.id === id; });
        return {
            slug: slug,
            name: name,
            category: document.getElementById("package-category").value.trim(),
            price_label: document.getElementById("package-price-label").value.trim(),
            price_amount: amount,
            summary: document.getElementById("package-summary").value.trim(),
            description: document.getElementById("package-description").value.trim(),
            includes: linesFromTextarea(document.getElementById("package-includes").value),
            price_options: getPriceOptions(document.getElementById("package-price-options").value),
            photos: linesFromTextarea(document.getElementById("package-photos").value),
            sort_order: existing ? existing.sort_order : packagesCache.reduce(function(max, item) {
                return Math.max(max, Number(item.sort_order) || 0);
            }, 0) + 1,
            updated_at: new Date().toISOString()
        };
    }

    document.getElementById("add-package-button").addEventListener("click", function() { showPackageForm(null); });
    document.getElementById("package-modal-close").addEventListener("click", closePackageForm);
    document.getElementById("package-modal-cancel").addEventListener("click", closePackageForm);
    packageModal.addEventListener("click", function(event) {
        if (event.target === packageModal) closePackageForm();
    });
    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" && !packageModal.hidden) closePackageForm();
    });
    packageRows.addEventListener("click", async function(event) {
        const editButton = event.target.closest("[data-package-edit]");
        if (editButton) {
            const item = packagesCache.find(function(packageItem) { return packageItem.id === editButton.dataset.packageEdit; });
            if (item) showPackageForm(item);
            return;
        }

        const deleteButton = event.target.closest("[data-package-delete]");
        if (!deleteButton) return;
        const item = packagesCache.find(function(packageItem) { return packageItem.id === deleteButton.dataset.packageDelete; });
        if (!item || !window.confirm('Hapus paket "' + item.name + '"? Booking yang sudah masuk tidak akan dihapus.')) return;

        try {
            const { error } = await supabaseClient.from("packages").delete().eq("id", item.id);
            if (error) throw error;
            notify("Paket berhasil dihapus.");
            await loadPackagesFromSupabase();
        } catch (error) {
            console.error("Gagal menghapus paket:", error);
            notify("Gagal menghapus paket: " + error.message);
            return;
        }
    });
    packageForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        if (!packageForm.reportValidity()) return;

        const saveButton = document.getElementById("save-package-button");
        const originalLabel = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = "Menyimpan...";
        try {
            const id = document.getElementById("package-id").value;
            const payload = getPackagePayload();
            const result = id
                ? await supabaseClient.from("packages").update(payload).eq("id", id)
                : await supabaseClient.from("packages").insert([payload]);
            if (result.error) throw result.error;
            closePackageForm();
            notify(id ? "Perubahan paket berhasil disimpan." : "Paket berhasil ditambahkan.");
            await loadPackagesFromSupabase();
        } catch (error) {
            console.error("Gagal menyimpan paket:", error);
            notify("Gagal menyimpan paket: " + error.message);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = originalLabel;
        }
    });

    function renderSopRows(steps) {
        sopRows.textContent = "";
        if (!steps.length) {
            const emptyRow = document.createElement("tr");
            const emptyCell = document.createElement("td");
            emptyCell.className = "package-empty";
            emptyCell.colSpan = 4;
            emptyCell.textContent = "Belum ada langkah SOP. Tambahkan langkah pertama.";
            emptyRow.appendChild(emptyCell);
            sopRows.appendChild(emptyRow);
            return;
        }

        steps.forEach(function(step) {
            const row = document.createElement("tr");
            const numberCell = document.createElement("td");
            numberCell.textContent = String(step.step_number).padStart(2, "0");
            const titleCell = document.createElement("td");
            titleCell.textContent = step.title_id || "-";
            const descriptionCell = document.createElement("td");
            descriptionCell.className = "sop-description";
            descriptionCell.textContent = step.desc_en || "-";
            const actions = document.createElement("td");
            actions.className = "package-row-actions";

            const editButton = document.createElement("button");
            editButton.className = "button package-edit-button";
            editButton.type = "button";
            editButton.dataset.sopEdit = step.id;
            editButton.textContent = "Edit";
            const deleteButton = document.createElement("button");
            deleteButton.className = "button package-delete-button";
            deleteButton.type = "button";
            deleteButton.dataset.sopDelete = step.id;
            deleteButton.textContent = "Hapus";

            actions.append(editButton, deleteButton);
            row.append(numberCell, titleCell, descriptionCell, actions);
            sopRows.appendChild(row);
        });
    }

    async function loadSopSteps() {
        sopRows.innerHTML = '<tr><td colspan="4" class="package-empty">Memuat langkah SOP...</td></tr>';
        try {
            const { data, error } = await supabaseClient
                .from("sop_steps")
                .select("id, step_number, title_id, desc_en, updated_at")
                .order("step_number", { ascending: true })
                .order("id", { ascending: true });
            if (error) throw error;

            sopStepsCache = data || [];
            renderSopRows(sopStepsCache);
        } catch (error) {
            console.error("Gagal memuat SOP reservasi:", error);
            sopRows.textContent = "";
            const errorRow = document.createElement("tr");
            const errorCell = document.createElement("td");
            errorCell.className = "package-empty package-error";
            errorCell.colSpan = 4;
            errorCell.textContent = "Gagal memuat SOP: " + error.message;
            errorRow.appendChild(errorCell);
            sopRows.appendChild(errorRow);
        }
    }

    function showSopForm(step) {
        sopForm.reset();
        document.getElementById("sop-id").value = step ? step.id : "";
        document.getElementById("sop-step-number").value = step ? step.step_number : "";
        document.getElementById("sop-title-id").value = step ? step.title_id || "" : "";
        document.getElementById("sop-desc-en").value = step ? step.desc_en || "" : "";
        document.getElementById("sop-modal-title").textContent = step ? "Edit langkah SOP" : "Tambah langkah SOP";
        document.getElementById("save-sop-step-button").textContent = step ? "Simpan perubahan" : "Simpan langkah";
        sopModal.hidden = false;
        document.getElementById("sop-step-number").focus();
    }

    function closeSopForm() {
        sopModal.hidden = true;
        sopForm.reset();
    }

    document.getElementById("add-sop-step-button").addEventListener("click", function() { showSopForm(null); });
    document.getElementById("sop-modal-close").addEventListener("click", closeSopForm);
    document.getElementById("sop-modal-cancel").addEventListener("click", closeSopForm);
    sopModal.addEventListener("click", function(event) {
        if (event.target === sopModal) closeSopForm();
    });
    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" && !sopModal.hidden) closeSopForm();
    });
    sopRows.addEventListener("click", async function(event) {
        const editButton = event.target.closest("[data-sop-edit]");
        if (editButton) {
            const step = sopStepsCache.find(function(item) { return String(item.id) === editButton.dataset.sopEdit; });
            if (step) showSopForm(step);
            return;
        }

        const deleteButton = event.target.closest("[data-sop-delete]");
        if (!deleteButton) return;
        const step = sopStepsCache.find(function(item) { return String(item.id) === deleteButton.dataset.sopDelete; });
        if (!step || !window.confirm('Hapus langkah SOP "' + step.title_id + '"?')) return;

        try {
            const { error } = await supabaseClient.from("sop_steps").delete().eq("id", step.id);
            if (error) throw error;
            notify("Langkah SOP berhasil dihapus.");
            await loadSopSteps();
        } catch (error) {
            console.error("Gagal menghapus langkah SOP:", error);
            notify("Gagal menghapus langkah SOP: " + error.message);
        }
    });
    sopForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        if (!sopForm.reportValidity()) return;

        const stepNumber = Number(document.getElementById("sop-step-number").value);
        if (!Number.isSafeInteger(stepNumber) || stepNumber < 1) {
            notify("Nomor urut SOP harus berupa bilangan bulat positif.");
            return;
        }

        const saveButton = document.getElementById("save-sop-step-button");
        const originalLabel = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = "Menyimpan...";
        try {
            const id = document.getElementById("sop-id").value;
            const payload = {
                step_number: stepNumber,
                title_id: document.getElementById("sop-title-id").value.trim(),
                desc_en: document.getElementById("sop-desc-en").value.trim(),
                updated_at: new Date().toISOString()
            };
            const result = id
                ? await supabaseClient.from("sop_steps").update(payload).eq("id", Number(id))
                : await supabaseClient.from("sop_steps").insert([payload]);
            if (result.error) throw result.error;

            closeSopForm();
            notify(id ? "Langkah SOP berhasil diperbarui." : "Langkah SOP berhasil ditambahkan.");
            await loadSopSteps();
        } catch (error) {
            console.error("Gagal menyimpan langkah SOP:", error);
            notify("Gagal menyimpan langkah SOP: " + error.message);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = originalLabel;
        }
    });

    function renderBookingNotifications(bookings) {
        const pendingBookings = bookings.map(function(item, index) {
            return { item: item, index: index };
        }).filter(function(entry) {
            return (entry.item.status || "Menunggu") === "Menunggu";
        }).slice(0, 5);

        notificationDot.hidden = pendingBookings.length === 0;
        notificationList.textContent = "";
        if (pendingBookings.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "notification-empty";
            emptyMessage.textContent = "Belum ada notifikasi baru";
            notificationList.appendChild(emptyMessage);
            return;
        }

        pendingBookings.forEach(function(entry) {
            const item = entry.item;
            const bookingLink = document.createElement("a");
            bookingLink.className = "notification-item";
            bookingLink.href = "#bookings";

            const marker = document.createElement("span");
            marker.setAttribute("aria-hidden", "true");
            const details = document.createElement("span");
            const customer = document.createElement("strong");
            customer.textContent = item.nama || "Tanpa Nama";
            const summary = document.createElement("p");
            const date = item.tanggal
                ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(item.tanggal + "T12:00:00"))
                : "-";
            summary.textContent =
                "#" + getBookingCode(item, entry.index, bookings.length) + " · " +
                (item.paket || item.jenis_foto || "Paket belum ditentukan") + " · " +
                date + ", pukul " + (item.waktu || "-") + " WIB";

            details.appendChild(customer);
            details.appendChild(summary);
            bookingLink.appendChild(marker);
            bookingLink.appendChild(details);
            notificationList.appendChild(bookingLink);
        });
    }

    async function loadBookingsFromSupabase() {
        updateSummary([]);
        renderTodaySchedule([]);
        reportIncomeMessage.textContent = "Memuat data pemasukan...";
        reportIncomeMessage.hidden = false;
        rows.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;">Memuat data booking dari Supabase...</td></tr>';

        const { data, error } = await supabaseClient
            .from("bookings")
            .select("*")
            .order("id", { ascending: false });

        if (error) {
            console.error("Gagal memuat bookings:", error);
            rows.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:#b94a48;">Gagal memuat data: ' + error.message + '</td></tr>';
            reportIncomeMessage.textContent = "Gagal memuat data pemasukan: " + error.message;
            return;
        }

        rows.textContent = "";

        const bookings = data || [];
        bookingsCache = bookings;
        renderBookingNotifications(bookings);
        updateSummary(bookings);
        renderTodaySchedule(bookings);
        loadIncomeReportsFromSupabase();

        if (bookings.length === 0) {
            rows.innerHTML = '<tr class="empty-row"><td colspan="7">Belum ada data booking masuk.</td></tr>';
            refreshBookings();
            return;
        }

        const statusClassMap = {
            Menunggu: "status-pending",
            Konfirmasi: "status-confirmed",
            Diproses: "status-processing",
            Selesai: "status-done",
            Batal: "status-cancelled"
        };

        bookings.forEach(function(item, index) {
            const name = item.nama || "Tanpa Nama";
            const service = item.paket || "-";
            const statusText = normalizeBookingStatus(item.status);
            const dateValue = item.tanggal || "";
            const timeValue = item.waktu || "-";
            const priceText = item.harga || (item.harga_angka ? "Rp " + Number(item.harga_angka).toLocaleString("id-ID") : "—");
            const code = getBookingCode(item, index, bookings.length);

            const formattedDate = dateValue
                ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(dateValue + "T12:00:00"))
                : "-";
            const initials = name.split(/\s+/).slice(0, 2).map(function(part) { return part.charAt(0); }).join("").toLocaleUpperCase("id");

            const tr = document.createElement("tr");
            tr.dataset.id = item.id;
            tr.dataset.code = code;
            tr.dataset.date = dateValue;
            tr.dataset.time = timeValue;
            tr.dataset.name = name;
            tr.dataset.service = service;
            tr.dataset.status = statusText;
            tr.dataset.telegram = item.telegram || "";

            tr.innerHTML = `
                <td>#${code}</td>
                <td>
                    <div class="customer-cell">
                        <span class="avatar">${initials}</span>
                        <span>${name}<span class="customer-meta">${item.telegram || item.prodi || ""}</span></span>
                    </div>
                </td>
                <td>${service}</td>
                <td>${formattedDate} <span class="customer-meta">${timeValue} WIB</span></td>
                <td>${priceText}</td>
                <td><span class="status ${statusClassMap[statusText] || "status-pending"}">${statusText}</span></td>
                <td>
                    <select class="select-small status-updater" data-id="${item.id}" aria-label="Ubah status ${name}">
                        <option value="Menunggu" ${statusText === "Menunggu" ? "selected" : ""}>Menunggu</option>
                        <option value="Konfirmasi" ${statusText === "Konfirmasi" ? "selected" : ""}>Konfirmasi</option>
                        <option value="Diproses" ${statusText === "Diproses" ? "selected" : ""}>Diproses</option>
                        <option value="Selesai" ${statusText === "Selesai" ? "selected" : ""}>Selesai</option>
                        <option value="Batal" ${statusText === "Batal" ? "selected" : ""}>Batal</option>
                    </select>
                </td>
            `;
            rows.appendChild(tr);
        });

        refreshBookings();
    }

    // --- 3. UPDATE STATUS KE SUPABASE ---
    rows.addEventListener("change", async function(event) {
        const select = event.target.closest(".status-updater");
        if (!select) return;

        const bookingId = select.dataset.id;
        const newStatus = select.value;

        const { error } = await supabaseClient
            .from("bookings")
            .update({ status: newStatus })
            .eq("id", bookingId);

        if (error) {
            console.error("Gagal update status:", error);
            notify("Gagal mengubah status: " + error.message);
            return;
        }

        notify("Status berhasil diubah menjadi " + newStatus);
        loadBookingsFromSupabase();
    });

    // --- 4. GRAFIK LAPORAN ---
    const reportPeriods = {
        daily: { label: "7 Hari", axis: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"], values: [0, 0, 0, 0, 0, 0, 0], max: 0 },
        weekly: { label: "4 Minggu", axis: ["Minggu 1", "Minggu 2", "Minggu 3", "Minggu 4"], values: [0, 0, 0, 0], max: 0 },
        monthly: { label: "6 Bulan", axis: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun"], values: [0, 0, 0, 0, 0, 0], max: 0 },
        yearly: { label: "5 Tahun", axis: ["2022", "2023", "2024", "2025", "2026"], values: [0, 0, 0, 0, 0], max: 0 }
    };

    function renderReport(periodName) {
        const period = reportPeriods[periodName];
        const namespace = "http://www.w3.org/2000/svg";
        const left = 48, right = 690, top = 18, bottom = 220;
        const chartHeight = bottom - top;
        const scaleMaximum = period.max || 1;
        chartGrid.textContent = "";
        chartYLabels.textContent = "";
        chartXLabels.textContent = "";
        chartPoints.textContent = "";

        for (let tick = 0; tick <= 4; tick += 1) {
            const y = bottom - chartHeight * tick / 4;
            const gridLine = document.createElementNS(namespace, "line");
            gridLine.setAttribute("class", "report-chart-grid");
            gridLine.setAttribute("x1", left); gridLine.setAttribute("x2", right);
            gridLine.setAttribute("y1", y); gridLine.setAttribute("y2", y);
            chartGrid.appendChild(gridLine);

            const label = document.createElementNS(namespace, "text");
            label.setAttribute("class", "report-chart-axis");
            label.setAttribute("text-anchor", "end");
            label.setAttribute("x", left - 10); label.setAttribute("y", y + 3);
            label.textContent = Math.round(period.max * tick / 4);
            chartYLabels.appendChild(label);
        }

        const points = period.values.map(function(value, index) {
            return {
                x: left + (right - left) * index / Math.max(period.values.length - 1, 1),
                y: bottom - chartHeight * value / scaleMaximum
            };
        });
        const linePath = points.map(function(point, index) {
            return (index === 0 ? "M " : "L ") + point.x + " " + point.y;
        }).join(" ");
        chartLine.setAttribute("d", linePath);
        chartArea.setAttribute("d", linePath + " L " + points[points.length - 1].x + " " + bottom + " L " + points[0].x + " " + bottom + " Z");

        points.forEach(function(point, index) {
            const marker = document.createElementNS(namespace, "circle");
            marker.setAttribute("class", "report-chart-point");
            marker.setAttribute("cx", point.x); marker.setAttribute("cy", point.y); marker.setAttribute("r", 3.5);
            chartPoints.appendChild(marker);

            const label = document.createElementNS(namespace, "text");
            label.setAttribute("class", "report-chart-axis");
            label.setAttribute("text-anchor", "middle");
            label.setAttribute("x", point.x); label.setAttribute("y", bottom + 24);
            label.textContent = period.axis[index];
            chartXLabels.appendChild(label);
        });
        document.getElementById("report-chart-period").textContent = period.label;
        document.getElementById("report-chart-description").textContent = "Grafik jumlah pemesanan untuk " + period.label + ".";
    }

    const indonesianRevenueMonths = {
        januari: 0, jan: 0,
        februari: 1, feb: 1,
        maret: 2, mar: 2,
        april: 3, apr: 3,
        mei: 4,
        juni: 5, jun: 5,
        juli: 6, jul: 6,
        agustus: 7, agu: 7, agt: 7,
        september: 8, sep: 8,
        oktober: 9, okt: 9,
        november: 10, nov: 10,
        desember: 11, des: 11
    };

    function parseRevenueBookingDate(value) {
        if (!value) return null;
        const text = String(value).trim();
        const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? text + "T12:00:00" : text);
        if (!Number.isNaN(date.getTime())) return date;

        const match = /^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i.exec(text);
        if (!match) return null;
        const month = indonesianRevenueMonths[match[2].toLocaleLowerCase("id")];
        if (month === undefined) return null;

        const parsedDate = new Date(Number(match[3]), month, Number(match[1]), 12);
        return parsedDate.getFullYear() === Number(match[3]) &&
            parsedDate.getMonth() === month &&
            parsedDate.getDate() === Number(match[1])
            ? parsedDate
            : null;
    }

    function getAdditionalIncomeAmount(item) {
        const amount = Number(item.amount);
        return Number.isSafeInteger(amount) && amount >= 0 ? amount : 0;
    }

    function renderMonthlyRevenue(bookings, additionalIncomes) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const today = new Date(year, month, now.getDate());
        const weekStart = new Date(today);
        weekStart.setDate(weekStart.getDate() - 6);
        const monthLabels = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
        const totals = Array(12).fill(0);
        const incomeSummary = { daily: 0, weekly: 0, monthly: 0, yearly: 0 };
        const namespace = "http://www.w3.org/2000/svg";

        const totalBookingRevenue = bookings.reduce(function(total, item) {
            return item.status === "Selesai" ? total + getBookingAmount(item) : total;
        }, 0);
        const totalAdditionalRevenue = additionalIncomes.reduce(function(total, item) {
            return total + getAdditionalIncomeAmount(item);
        }, 0);

        function addIncomeToPeriods(dateValue, amount) {
            const date = parseRevenueBookingDate(dateValue);
            if (!date) return;

            const bookingDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
            if (bookingDay.getTime() === today.getTime()) incomeSummary.daily += amount;
            if (bookingDay >= weekStart && bookingDay <= today) incomeSummary.weekly += amount;
            if (date.getFullYear() === year) {
                incomeSummary.yearly += amount;
                if (date.getMonth() === month) incomeSummary.monthly += amount;
                totals[date.getMonth()] += amount;
            }
        }

        bookings.forEach(function(item) {
            if (item.status === "Selesai") addIncomeToPeriods(item.tanggal, getBookingAmount(item));
        });
        additionalIncomes.forEach(function(item) {
            addIncomeToPeriods(item.income_date, getAdditionalIncomeAmount(item));
        });

        document.getElementById("report-income-daily").textContent = formatCurrency(incomeSummary.daily);
        document.getElementById("report-income-weekly").textContent = formatCurrency(incomeSummary.weekly);
        document.getElementById("report-income-monthly").textContent = formatCurrency(incomeSummary.monthly);
        document.getElementById("report-income-yearly").textContent = formatCurrency(incomeSummary.yearly);
        document.getElementById("report-revenue").textContent = formatCurrency(totalBookingRevenue + totalAdditionalRevenue);

        const maximum = Math.max.apply(null, totals);
        const left = 116, right = 744, top = 18, bottom = 226;
        const chartHeight = bottom - top;
        const slotWidth = (right - left) / totals.length;
        const hasRevenue = totals.some(function(amount) { return amount > 0; });

        reportIncomeGrid.textContent = "";
        reportIncomeYLabels.textContent = "";
        reportIncomeBars.textContent = "";
        reportIncomeXLabels.textContent = "";

        for (let tick = 0; tick <= 4; tick += 1) {
            const y = bottom - chartHeight * tick / 4;
            const value = maximum * tick / 4;
            const line = document.createElementNS(namespace, "line");
            line.setAttribute("x1", left);
            line.setAttribute("x2", right);
            line.setAttribute("y1", y);
            line.setAttribute("y2", y);
            reportIncomeGrid.appendChild(line);

            const label = document.createElementNS(namespace, "text");
            label.setAttribute("class", "report-chart-axis");
            label.setAttribute("text-anchor", "end");
            label.setAttribute("x", left - 9);
            label.setAttribute("y", y + 3);
            label.textContent = formatCurrency(Math.round(value));
            reportIncomeYLabels.appendChild(label);
        }

        totals.forEach(function(amount, index) {
            const x = left + slotWidth * index + slotWidth * .25;
            const barHeight = maximum > 0 ? chartHeight * amount / maximum : 0;
            const bar = document.createElementNS(namespace, "rect");
            bar.setAttribute("class", "report-income-bar");
            bar.setAttribute("x", x);
            bar.setAttribute("y", bottom - barHeight);
            bar.setAttribute("width", slotWidth * .5);
            bar.setAttribute("height", barHeight);
            const barTitle = document.createElementNS(namespace, "title");
            barTitle.textContent = monthLabels[index] + " " + year + ": " + formatCurrency(amount);
            bar.appendChild(barTitle);
            reportIncomeBars.appendChild(bar);

            const label = document.createElementNS(namespace, "text");
            label.setAttribute("class", "report-chart-axis");
            label.setAttribute("text-anchor", "middle");
            label.setAttribute("x", left + slotWidth * (index + .5));
            label.setAttribute("y", bottom + 21);
            label.textContent = monthLabels[index];
            reportIncomeXLabels.appendChild(label);
        });

        document.getElementById("report-income-year").textContent = "Tahun " + year;
        document.getElementById("report-income-description").textContent =
            "Pendapatan per bulan dari booking selesai dan pemasukan tambahan pada tahun " + year + ".";
        reportIncomeMessage.textContent = hasRevenue
            ? ""
            : "Belum ada pemasukan pada tahun " + year + ".";
        reportIncomeMessage.hidden = hasRevenue;
    }

    async function loadCompletedBookingIncomes() {
        const bookings = [];
        const pageSize = 1000;
        let start = 0;
        let hasMore = true;

        while (hasMore) {
            const { data, error } = await supabaseClient
                .from("bookings")
                .select("id,tanggal,status,harga_angka,harga")
                .eq("status", "Selesai")
                .order("id", { ascending: true })
                .range(start, start + pageSize - 1);
            if (error) throw error;

            const page = data || [];
            bookings.push.apply(bookings, page);
            hasMore = page.length === pageSize;
            start += pageSize;
        }

        return bookings;
    }

    async function loadAdditionalIncomes() {
        const incomes = [];
        const pageSize = 1000;
        let start = 0;
        let hasMore = true;

        while (hasMore) {
            const { data, error } = await supabaseClient
                .from("additional_incomes")
                .select("id,title,amount,income_date,notes")
                .order("income_date", { ascending: false })
                .order("id", { ascending: false })
                .range(start, start + pageSize - 1);
            if (error) throw error;

            const page = data || [];
            incomes.push.apply(incomes, page);
            hasMore = page.length === pageSize;
            start += pageSize;
        }

        return incomes;
    }

    function renderAdditionalIncomeRows(incomes) {
        additionalIncomeRows.textContent = "";
        additionalIncomeMessage.hidden = true;

        if (!incomes.length) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.className = "package-empty";
            cell.colSpan = 5;
            cell.textContent = "Belum ada pemasukan tambahan.";
            row.appendChild(cell);
            additionalIncomeRows.appendChild(row);
            return;
        }

        incomes.forEach(function(income) {
            const row = document.createElement("tr");
            const dateCell = document.createElement("td");
            const date = parseRevenueBookingDate(income.income_date);
            dateCell.textContent = date
                ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(date)
                : income.income_date || "-";

            const titleCell = document.createElement("td");
            titleCell.textContent = income.title || "-";
            const notesCell = document.createElement("td");
            notesCell.className = "additional-income-notes";
            notesCell.textContent = income.notes || "-";
            const amountCell = document.createElement("td");
            amountCell.textContent = formatCurrency(getAdditionalIncomeAmount(income));
            const actionCell = document.createElement("td");
            const deleteButton = document.createElement("button");
            deleteButton.className = "button income-delete-button";
            deleteButton.type = "button";
            deleteButton.dataset.incomeDelete = String(income.id);
            deleteButton.dataset.incomeTitle = income.title || "";
            deleteButton.textContent = "Hapus";

            actionCell.appendChild(deleteButton);
            row.append(dateCell, titleCell, notesCell, amountCell, actionCell);
            additionalIncomeRows.appendChild(row);
        });
    }

    async function loadIncomeReportsFromSupabase() {
        reportIncomeMessage.textContent = "Memuat data pemasukan...";
        reportIncomeMessage.hidden = false;
        additionalIncomeMessage.textContent = "Memuat riwayat pemasukan...";
        additionalIncomeMessage.hidden = false;

        try {
            const results = await Promise.all([
                loadCompletedBookingIncomes(),
                loadAdditionalIncomes()
            ]);
            renderMonthlyRevenue(results[0], results[1]);
            renderAdditionalIncomeRows(results[1]);
        } catch (error) {
            console.error("Gagal memuat laporan pemasukan:", error);
            const message = error && error.message ? error.message : String(error);
            reportIncomeMessage.textContent = "Gagal memuat data pemasukan: " + message;
            reportIncomeMessage.hidden = false;
            additionalIncomeMessage.textContent = "Gagal memuat riwayat pemasukan: " + message;
            additionalIncomeMessage.hidden = false;
            additionalIncomeRows.textContent = "";
            const errorRow = document.createElement("tr");
            const errorCell = document.createElement("td");
            errorCell.className = "package-empty";
            errorCell.colSpan = 5;
            errorCell.textContent = "Riwayat pemasukan tidak dapat dimuat.";
            errorRow.appendChild(errorCell);
            additionalIncomeRows.appendChild(errorRow);
        }
    }

    function getLocalDateInputValue(date) {
        return date.getFullYear() + "-" +
            String(date.getMonth() + 1).padStart(2, "0") + "-" +
            String(date.getDate()).padStart(2, "0");
    }

    function openIncomeModal() {
        incomeForm.reset();
        incomeDateInput.value = getLocalDateInputValue(new Date());
        incomeModal.hidden = false;
        incomeTitleInput.focus();
    }

    function closeIncomeModal() {
        incomeModal.hidden = true;
    }

    document.getElementById("add-income-button").addEventListener("click", openIncomeModal);
    document.getElementById("income-modal-close").addEventListener("click", closeIncomeModal);
    document.getElementById("income-modal-cancel").addEventListener("click", closeIncomeModal);
    incomeModal.addEventListener("click", function(event) {
        if (event.target === incomeModal) closeIncomeModal();
    });
    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" && !incomeModal.hidden) closeIncomeModal();
    });
    incomeForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        if (!incomeForm.reportValidity()) return;

        const title = incomeTitleInput.value.trim();
        const amount = Number(incomeAmountInput.value);
        if (!title) {
            notify("Keterangan pemasukan wajib diisi.");
            incomeTitleInput.focus();
            return;
        }
        if (!Number.isSafeInteger(amount) || amount < 1000) {
            notify("Nominal pemasukan minimal Rp 1.000 dan harus berupa bilangan bulat.");
            incomeAmountInput.focus();
            return;
        }

        const saveButton = document.getElementById("save-income-button");
        saveButton.disabled = true;
        saveButton.textContent = "Menyimpan...";
        try {
            const { error } = await supabaseClient
                .from("additional_incomes")
                .insert([{
                    income_date: incomeDateInput.value,
                    title: title,
                    amount: amount,
                    notes: incomeNotesInput.value.trim() || null
                }]);
            if (error) throw error;

            closeIncomeModal();
            notify("Pemasukan tambahan berhasil ditambahkan.");
            await loadIncomeReportsFromSupabase();
        } catch (error) {
            console.error("Gagal menambahkan pemasukan tambahan:", error);
            notify("Gagal menambahkan pemasukan: " + (error.message || String(error)));
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Simpan pemasukan";
        }
    });

    additionalIncomeRows.addEventListener("click", async function(event) {
        const deleteButton = event.target.closest("[data-income-delete]");
        if (!deleteButton) return;
        const title = deleteButton.dataset.incomeTitle;
        if (!window.confirm('Hapus pemasukan "' + title + '"?')) return;

        deleteButton.disabled = true;
        deleteButton.textContent = "Menghapus...";
        try {
            const { error } = await supabaseClient
                .from("additional_incomes")
                .delete()
                .eq("id", Number(deleteButton.dataset.incomeDelete));
            if (error) throw error;

            notify("Pemasukan tambahan berhasil dihapus.");
            await loadIncomeReportsFromSupabase();
            if (additionalIncomeRows.contains(deleteButton)) {
                deleteButton.disabled = false;
                deleteButton.textContent = "Hapus";
            }
        } catch (error) {
            console.error("Gagal menghapus pemasukan tambahan:", error);
            notify("Gagal menghapus pemasukan: " + (error.message || String(error)));
            deleteButton.disabled = false;
            deleteButton.textContent = "Hapus";
        }
    });

    function renderReviewReport(reviews) {
        const ratingsByStar = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        let ratingTotal = 0;
        let validRatingCount = 0;

        reviews.forEach(function(review) {
            const rating = Number(review.rating);
            if (!Number.isInteger(rating) || rating < 1 || rating > 5) return;
            ratingsByStar[rating] += 1;
            ratingTotal += rating;
            validRatingCount += 1;
        });

        document.getElementById("review-report-average").textContent = validRatingCount
            ? (ratingTotal / validRatingCount).toFixed(1) + "/5"
            : "0.0/5";
        document.getElementById("review-report-total").textContent = reviews.length.toLocaleString("id-ID");
        reviewRatingChartContent.textContent = "";

        const namespace = "http://www.w3.org/2000/svg";
        const stars = [5, 4, 3, 2, 1];
        const maximum = Math.max.apply(null, stars.map(function(star) { return ratingsByStar[star]; }));
        const left = 50, right = 744, top = 18, bottom = 202;
        const chartHeight = bottom - top;
        const slotWidth = (right - left) / stars.length;

        for (let tick = 0; tick <= 4; tick += 1) {
            const y = bottom - chartHeight * tick / 4;
            const line = document.createElementNS(namespace, "line");
            line.setAttribute("class", "review-rating-grid");
            line.setAttribute("x1", left);
            line.setAttribute("x2", right);
            line.setAttribute("y1", y);
            line.setAttribute("y2", y);
            reviewRatingChartContent.appendChild(line);

            const label = document.createElementNS(namespace, "text");
            label.setAttribute("class", "report-chart-axis");
            label.setAttribute("text-anchor", "end");
            label.setAttribute("x", left - 9);
            label.setAttribute("y", y + 3);
            label.textContent = Math.round(maximum * tick / 4);
            reviewRatingChartContent.appendChild(label);
        }

        stars.forEach(function(star, index) {
            const count = ratingsByStar[star];
            const barHeight = maximum > 0 ? chartHeight * count / maximum : 0;
            const bar = document.createElementNS(namespace, "rect");
            bar.setAttribute("class", "review-rating-bar");
            bar.setAttribute("x", left + slotWidth * index + slotWidth * .28);
            bar.setAttribute("y", bottom - barHeight);
            bar.setAttribute("width", slotWidth * .44);
            bar.setAttribute("height", barHeight);
            const barTitle = document.createElementNS(namespace, "title");
            barTitle.textContent = "Bintang " + star + ": " + count + " ulasan";
            bar.appendChild(barTitle);
            reviewRatingChartContent.appendChild(bar);

            const label = document.createElementNS(namespace, "text");
            label.setAttribute("class", "report-chart-axis");
            label.setAttribute("text-anchor", "middle");
            label.setAttribute("x", left + slotWidth * (index + .5));
            label.setAttribute("y", bottom + 22);
            label.textContent = "Bintang " + star;
            reviewRatingChartContent.appendChild(label);
        });

        reviewReportList.textContent = "";
        if (reviews.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "review-report-empty";
            emptyMessage.textContent = "Belum ada ulasan.";
            reviewReportList.appendChild(emptyMessage);
            reviewReportMessage.hidden = true;
            return;
        }

        reviews.slice(0, 5).forEach(function(review) {
            const item = document.createElement("article");
            item.className = "review-report-item";

            const head = document.createElement("div");
            head.className = "review-report-item-head";
            const name = document.createElement("strong");
            name.textContent = String(review.name || "").trim() || "Anonim";
            const rating = Number(review.rating);
            const ratingLabel = document.createElement("span");
            ratingLabel.className = "review-report-rating";
            ratingLabel.textContent = Number.isInteger(rating) && rating >= 1 && rating <= 5
                ? "★".repeat(rating) + " " + rating + "/5"
                : "Rating tidak valid";
            const date = document.createElement("time");
            date.className = "review-report-date";
            const parsedDate = review.created_at ? new Date(review.created_at) : null;
            date.textContent = parsedDate && !Number.isNaN(parsedDate.getTime())
                ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(parsedDate)
                : "Tanggal tidak tersedia";
            if (review.created_at) date.dateTime = review.created_at;
            head.append(name, ratingLabel, date);

            const comment = document.createElement("p");
            comment.className = "review-report-comment";
            comment.textContent = String(review.comment || "").trim() || "Tanpa komentar";

            const deleteButton = document.createElement("button");
            deleteButton.className = "button review-delete-button";
            deleteButton.type = "button";
            deleteButton.dataset.reviewDelete = String(review.id);
            deleteButton.setAttribute("aria-label", "Hapus ulasan dari " + name.textContent);
            deleteButton.textContent = "Hapus";

            item.append(head, comment, deleteButton);
            reviewReportList.appendChild(item);
        });

        reviewReportMessage.hidden = true;
    }

    async function loadReviewsFromSupabase() {
        reviewReportMessage.textContent = "Memuat ulasan...";
        reviewReportMessage.hidden = false;
        reviewReportList.textContent = "";

        try {
            const reviews = [];
            const pageSize = 1000;
            let start = 0;
            let hasMore = true;

            while (hasMore) {
                const { data, error } = await supabaseClient
                    .from("reviews")
                    .select("id,name,rating,comment,created_at")
                    .order("created_at", { ascending: false })
                    .order("id", { ascending: false })
                    .range(start, start + pageSize - 1);
                if (error) throw error;

                const page = data || [];
                reviews.push.apply(reviews, page);
                hasMore = page.length === pageSize;
                start += pageSize;
            }

            reviewsCache = reviews;
            renderReviewReport(reviews);
        } catch (error) {
            console.error("Gagal memuat ulasan:", error);
            const message = error && error.message ? error.message : String(error);
            reviewReportMessage.textContent = "Gagal memuat ulasan: " + message;
            reviewReportMessage.hidden = false;
        }
    }

    reviewReportList.addEventListener("click", async function(event) {
        const deleteButton = event.target.closest("[data-review-delete]");
        if (!deleteButton) return;

        const review = reviewsCache.find(function(item) {
            return String(item.id) === deleteButton.dataset.reviewDelete;
        });
        if (!review || !window.confirm("Hapus ulasan ini?")) return;

        deleteButton.disabled = true;
        deleteButton.textContent = "Menghapus...";
        try {
            const { error } = await supabaseClient.from("reviews").delete().eq("id", review.id);
            if (error) throw error;
            notify("Ulasan berhasil dihapus.");
            await loadReviewsFromSupabase();
        } catch (error) {
            console.error("Gagal menghapus ulasan:", error);
            notify("Gagal menghapus ulasan: " + error.message);
            deleteButton.disabled = false;
            deleteButton.textContent = "Hapus";
        }
    });

    document.querySelectorAll("[data-report-period]").forEach(function(tab) {
        tab.addEventListener("click", function() {
            document.querySelectorAll("[data-report-period]").forEach(function(item) {
                const isActive = item === tab;
                item.classList.toggle("active", isActive);
                item.setAttribute("aria-selected", String(isActive));
            });
            renderReport(tab.dataset.reportPeriod);
        });
    });
    renderReport("daily");
    document.getElementById("download-report").addEventListener("click", function() { window.print(); });

    // --- 5. RENDER & FILTER TABEL ---
    function renderOrders() {
        const query = orderSearch.value.trim().toLocaleLowerCase("id");
        const statusFilter = orderStatusFilter.value;
        const allRows = Array.from(rows.querySelectorAll("tr[data-status]"));
        const matchingRows = allRows.filter(function(row) {
            const matchesSearch = row.dataset.name.toLocaleLowerCase("id").includes(query);
            const matchesStatus = statusFilter === "all" || row.dataset.status === statusFilter;
            const matchesFrom = !orderDateFrom.value || row.dataset.date >= orderDateFrom.value;
            const matchesTo = !orderDateTo.value || row.dataset.date <= orderDateTo.value;
            return matchesSearch && matchesStatus && matchesFrom && matchesTo;
        });

        orderRows.textContent = "";
        matchingRows.forEach(function(row) {
            const date = row.dataset.date
                ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(row.dataset.date + "T12:00:00"))
                : "-";
            const statusClass = {
                Menunggu: "order-status-new",
                Konfirmasi: "order-status-confirmed",
                Diproses: "order-status-processing",
                Selesai: "order-status-done",
                Batal: "order-status-cancelled"
            }[row.dataset.status] || "order-status-new";
            const statusLabel = row.dataset.status;

            const orderRow = document.createElement("tr");
            [
                { text: "#" + row.dataset.code, className: "order-code" },
                { text: row.dataset.name, className: "order-customer" },
                { text: row.dataset.service },
                { text: date },
                { text: row.dataset.time + " WIB", className: "order-time" }
            ].forEach(function(value) {
                const cell = document.createElement("td");
                cell.textContent = value.text;
                if (value.className) cell.className = value.className;
                orderRow.appendChild(cell);
            });

            const statusCell = document.createElement("td");
            const status = document.createElement("span");
            status.className = "order-status " + statusClass;
            status.textContent = statusLabel;
            statusCell.appendChild(status);
            orderRow.appendChild(statusCell);

            const actionCell = document.createElement("td");
            const action = document.createElement("button");
            action.className = "order-action";
            action.type = "button";
            action.dataset.orderCode = row.dataset.code;
            action.dataset.orderId = row.dataset.id;
            action.dataset.orderAction = "details";
            action.textContent = "Detail →";
            actionCell.appendChild(action);

            const telegramUsername = String(row.dataset.telegram || "").trim().replace(/^@/, "");
            if (row.dataset.status === "Selesai" && /^[A-Za-z0-9_]{5,32}$/.test(telegramUsername)) {
                const reviewAction = document.createElement("a");
                reviewAction.className = "order-action order-review-action";
                reviewAction.href = "https://t.me/" + telegramUsername + "?text=" +
                    encodeURIComponent(createReviewRequestMessage(row.dataset.name));
                reviewAction.target = "_blank";
                reviewAction.rel = "noopener noreferrer";
                reviewAction.textContent = "Minta Ulasan";
                reviewAction.setAttribute("aria-label", "Minta ulasan dari " + row.dataset.name);
                actionCell.appendChild(reviewAction);
            }

            orderRow.appendChild(actionCell);
            orderRows.appendChild(orderRow);
        });

        if (!matchingRows.length) {
            const emptyRow = document.createElement("tr");
            emptyRow.className = "orders-empty";
            emptyRow.innerHTML = '<td colspan="7">Pemesanan tidak ditemukan.</td>';
            orderRows.appendChild(emptyRow);
        }
        document.getElementById("orders-summary").textContent = "Menampilkan " + matchingRows.length + " dari " + allRows.length + " pemesanan";
    }

    function refreshBookings() {
        const query = search.value.trim().toLocaleLowerCase("id");
        const status = filter.value;
        const allRows = Array.from(rows.querySelectorAll("tr[data-status]"));
        let visible = 0;

        allRows.forEach(function(row) {
            const matchesSearch = (row.dataset.name + " " + row.dataset.service).toLocaleLowerCase("id").includes(query);
            const matchesStatus = status === "all" || row.dataset.status === status;
            row.hidden = !(matchesSearch && matchesStatus);
            if (!row.hidden) visible += 1;
        });

        let emptyRow = rows.querySelector(".empty-row");
        if (!visible && !emptyRow && allRows.length > 0) {
            emptyRow = document.createElement("tr");
            emptyRow.className = "empty-row";
            emptyRow.innerHTML = '<td colspan="7">Booking tidak ditemukan. Coba ubah kata kunci atau filter.</td>';
            rows.appendChild(emptyRow);
        } else if (visible && emptyRow) {
            emptyRow.remove();
        }

        document.getElementById("booking-count").textContent = visible + " booking";
        document.getElementById("table-summary").textContent = "Menampilkan " + visible + " dari " + allRows.length + " booking";
        const pendingCount = allRows.filter(function(row) { return row.dataset.status === "Menunggu"; }).length;
        const pendingBadge = document.getElementById("pending-count");
        pendingBadge.textContent = pendingCount;
        pendingBadge.hidden = pendingCount === 0;
        renderOrders();
    }

    search.addEventListener("input", refreshBookings);
    filter.addEventListener("change", refreshBookings);
    orderSearch.addEventListener("input", renderOrders);
    orderStatusFilter.addEventListener("change", renderOrders);
    orderDateFrom.addEventListener("change", renderOrders);
    orderDateTo.addEventListener("change", renderOrders);
    document.getElementById("order-search-button").addEventListener("click", renderOrders);

    function closeBookingDetailModal() {
        bookingDetailModal.hidden = true;
        selectedBooking = null;
    }

    function getReviewPageUrl(name) {
        const reviewUrl = new URL("index.html", window.location.href);
        reviewUrl.searchParams.set("ulasan", "1");
        const customerName = String(name || "").trim();
        if (customerName && customerName !== "Tanpa Nama") {
            reviewUrl.searchParams.set("nama", customerName);
        }
        return reviewUrl.toString();
    }

    function getReviewRequestPrompt(name) {
        return "Jika berkenan, kami akan sangat berterima kasih bila Kakak dapat berbagi ulasan singkat " +
            "untuk membantu evaluasi dan peningkatan layanan tim kami:\n" + getReviewPageUrl(name);
    }

    function createReviewRequestMessage(name) {
        const customerName = String(name || "").trim();
        const greeting = customerName && customerName !== "Tanpa Nama"
            ? "Halo Kak " + customerName + ","
            : "Halo Kak,";
        return greeting + " terima kasih telah memilih MultiFrame untuk sesi foto kamu.\n\n" +
            getReviewRequestPrompt(customerName) + "\n\nTerima kasih atas waktu dan bantuannya!";
    }

    function updateBookingTelegramLink(item, code, date, price) {
        const telegramUsername = String(item.telegram || "").trim().replace(/^@/, "");
        const hasValidTelegramUsername = /^[A-Za-z0-9_]{5,32}$/.test(telegramUsername);
        bookingDetailTelegramLink.hidden = !hasValidTelegramUsername;
        bookingDetailReminderLink.hidden = !hasValidTelegramUsername;

        if (!hasValidTelegramUsername) {
            bookingDetailTelegramLink.href = "#";
            bookingDetailReminderLink.href = "#";
            return;
        }

        const status = normalizeBookingStatus(bookingDetailStatus.value || item.status);
        const name = item.nama || "Tanpa Nama";
        const time = item.waktu || "-";
        const packageName = String(item.paket || item.jenis_foto || "-").trim() || "-";
        const packageType = [item.jenis_foto, item.tipe, item.kategori]
            .map(function(value) { return String(value || "").trim(); })
            .find(function(value) { return value && value !== packageName; });
        const packageDescription = packageName + (packageType ? " (" + packageType + ")" : "");
        const completionMessage = status === "Selesai"
            ? "\n\n" + getReviewRequestPrompt(name) + "\n\nTerima kasih atas waktu dan bantuannya!"
            : "\n\nTerima kasih!";
        const message =
            "Halo Kak " + name + ", pesanan foto kamu di MultiFrame sudah kami " + status + " dengan detail berikut:\n" +
            "- Kode Booking: " + code + "\n" +
            "- Paket: " + packageDescription + "\n" +
            "- Jadwal: " + date + ", pukul " + time + " WIB\n" +
            "- Total: " + price + completionMessage;

        bookingDetailTelegramLink.href =
            "https://t.me/" + telegramUsername + "?text=" + encodeURIComponent(message);

        const reminderMessage = status === "Selesai"
            ? createReviewRequestMessage(name)
            : "Halo Kak " + name + ", mengingatkan kembali jadwal sesi foto kamu di MultiFrame:\n" +
                "- Kode Booking: " + code + "\n" +
                "- Paket: " + packageDescription + "\n" +
                "- Jadwal: " + date + ", pukul " + time + " WIB\n\n" +
                "Mohon hadir 10 menit sebelum jadwal ya. Sampai ketemu di studio!";
        bookingDetailReminderLink.href =
            "https://t.me/" + telegramUsername + "?text=" + encodeURIComponent(reminderMessage);
        bookingDetailReminderLink.textContent = status === "Selesai"
            ? "Minta Ulasan via Telegram"
            : "Kirim Pengingat";
    }

    function openBookingDetailModal(item) {
        selectedBooking = item;
        const index = bookingsCache.indexOf(item);
        const code = "#" + getBookingCode(item, index, bookingsCache.length);
        const date = item.tanggal
            ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(item.tanggal + "T12:00:00"))
            : "-";
        const contact = [
            item.telegram ? "Telegram: " + item.telegram : "",
            item.prodi ? "Prodi: " + item.prodi : ""
        ].filter(Boolean).join(" · ") || "-";
        const service = [item.paket, item.jenis_foto].filter(Boolean).join(" · ") || "-";
        const price = item.harga || (item.harga_angka ? formatCurrency(Number(item.harga_angka)) : "—");

        document.getElementById("booking-detail-code").textContent = code;
        document.getElementById("booking-detail-name").textContent = item.nama || "Tanpa Nama";
        document.getElementById("booking-detail-contact").textContent = contact;
        document.getElementById("booking-detail-service").textContent = service;
        document.getElementById("booking-detail-date").textContent = date;
        document.getElementById("booking-detail-time").textContent = item.waktu || "-";
        document.getElementById("booking-detail-price").textContent = price;
        const currentStatus = normalizeBookingStatus(item.status);
        document.getElementById("booking-detail-current-status").textContent = currentStatus;
        bookingDetailStatus.value = currentStatus;
        updateBookingTelegramLink(item, code, date, price);
        bookingDetailModal.hidden = false;
        document.getElementById("booking-detail-close").focus();
    }

    bookingDetailStatus.addEventListener("change", function() {
        if (!selectedBooking) return;

        const index = bookingsCache.indexOf(selectedBooking);
        const code = "#" + getBookingCode(selectedBooking, index, bookingsCache.length);
        const date = selectedBooking.tanggal
            ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(selectedBooking.tanggal + "T12:00:00"))
            : "-";
        const price = selectedBooking.harga || (selectedBooking.harga_angka ? formatCurrency(Number(selectedBooking.harga_angka)) : "—");
        updateBookingTelegramLink(selectedBooking, code, date, price);
    });

    orderRows.addEventListener("click", function(event) {
        const action = event.target.closest("[data-order-action='details']");
        if (!action) return;
        const booking = bookingsCache.find(function(item) {
            return String(item.id) === action.dataset.orderId;
        });
        if (booking) openBookingDetailModal(booking);
    });
    document.getElementById("booking-detail-close").addEventListener("click", closeBookingDetailModal);
    document.getElementById("booking-detail-cancel").addEventListener("click", closeBookingDetailModal);
    bookingDetailModal.addEventListener("click", function(event) {
        if (event.target === bookingDetailModal) closeBookingDetailModal();
    });
    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" && !bookingDetailModal.hidden) closeBookingDetailModal();
    });
    bookingDetailSaveButton.addEventListener("click", async function() {
        if (!selectedBooking) return;

        const booking = selectedBooking;
        const newStatus = bookingDetailStatus.value;
        bookingDetailSaveButton.disabled = true;
        try {
            const { error } = await supabaseClient
                .from("bookings")
                .update({ status: newStatus })
                .eq("id", booking.id);
            if (error) throw error;

            closeBookingDetailModal();
            notify("Status pemesanan berhasil disimpan.");
            await loadBookingsFromSupabase();
        } catch (error) {
            console.error("Gagal menyimpan status pemesanan:", error);
            notify("Gagal menyimpan status: " + error.message);
        } finally {
            bookingDetailSaveButton.disabled = false;
        }
    });

    // --- 6. EXPORT CSV ---
    document.getElementById("export-button").addEventListener("click", function() {
        const visibleRows = Array.from(rows.querySelectorAll("tr[data-status]")).filter(function(row) { return !row.hidden; });
        const csvRows = [["ID Booking", "Pelanggan", "Layanan", "Tanggal & Waktu", "Total", "Status"]];
        visibleRows.forEach(function(row) {
            csvRows.push([
                '"#' + row.dataset.code + '"',
                '"' + row.dataset.name.replace(/"/g, '""') + '"',
                '"' + row.dataset.service.replace(/"/g, '""') + '"',
                '"' + row.dataset.date + ' ' + row.dataset.time + '"',
                '"' + (row.cells[4] ? row.cells[4].innerText.trim() : "") + '"',
                '"' + row.dataset.status + '"'
            ]);
        });
        const blob = new Blob(["\uFEFF" + csvRows.map(function(row) { return row.join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "laporan-booking-multiframe.csv";
        link.click();
        URL.revokeObjectURL(url);
        notify("Laporan CSV berhasil diunduh.");
    });

    // --- 7. NOTIFIKASI & NAVIGASI ---
    function toggleNotifications(open) {
        notificationPopover.hidden = !open;
        notificationButton.setAttribute("aria-expanded", String(open));
    }
    notificationButton.setAttribute("aria-expanded", "false");
    notificationButton.addEventListener("click", function() { toggleNotifications(notificationPopover.hidden); });
    notificationList.addEventListener("click", function(event) {
        if (event.target.closest('a[href="#bookings"]')) toggleNotifications(false);
    });
    document.addEventListener("click", function(event) {
        if (!notificationPopover.hidden && !notificationPopover.contains(event.target) && !notificationButton.contains(event.target)) {
            toggleNotifications(false);
        }
    });

    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("mobile-overlay");
    const menuToggle = document.getElementById("menu-toggle");
    function toggleMenu(open) {
        sidebar.classList.toggle("open", open);
        overlay.classList.toggle("visible", open);
        menuToggle.setAttribute("aria-expanded", String(open));
    }
    function showView(view) {
        const isOrders = view === "bookings";
        const isPackages = view === "packages";
        const isReports = view === "reports";
        const isSop = view === "sop";
        ordersPage.hidden = !isOrders;
        packagesPage.hidden = !isPackages;
        reportsPage.hidden = !isReports;
        sopPage.hidden = !isSop;
        dashboardView.hidden = isOrders || isPackages || isReports || isSop;
        breadcrumbTitle.textContent = isOrders ? "Pemesanan" : isPackages ? "Paket MultiFrame" : isReports ? "Laporan" : isSop ? "SOP Reservasi" : "Dashboard";
    }
    menuToggle.addEventListener("click", function() { toggleMenu(!sidebar.classList.contains("open")); });
    overlay.addEventListener("click", function() { toggleMenu(false); });
    sidebar.querySelectorAll(".side-link").forEach(function(link) {
        link.addEventListener("click", function() {
            const view = link.hash.slice(1);
            showView(view === "bookings" || view === "packages" || view === "reports" || view === "sop" ? view : "dashboard");
            if (link.hash === "#reports" && link.hash === window.location.hash && !document.body.classList.contains("auth-pending")) {
                loadIncomeReportsFromSupabase();
            }
            if (link.hash) {
                sidebar.querySelectorAll(".side-link").forEach(function(item) {
                    item.classList.remove("active");
                    item.removeAttribute("aria-current");
                });
                link.classList.add("active");
                link.setAttribute("aria-current", "page");
            }
            toggleMenu(false);
        });
    });
    function syncNavigationToHash() {
        const hash = window.location.hash || "#overview";
        const activeLink = sidebar.querySelector('.side-link[href="' + hash + '"]') || sidebar.querySelector('[href="#overview"]');
        const isOrders = hash === "#bookings";
        const isPackages = hash === "#packages";
        const isReports = hash === "#reports";
        const isSop = hash === "#sop";
        showView(isOrders ? "bookings" : isPackages ? "packages" : isReports ? "reports" : isSop ? "sop" : "dashboard");
        if (isReports && !document.body.classList.contains("auth-pending")) {
            loadIncomeReportsFromSupabase();
            loadReviewsFromSupabase();
        }
        sidebar.querySelectorAll(".side-link").forEach(function(link) {
            link.classList.toggle("active", link === activeLink);
            if (link === activeLink) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        });
        toggleNotifications(false);
    }
    window.addEventListener("hashchange", syncNavigationToHash);
    syncNavigationToHash();
}());