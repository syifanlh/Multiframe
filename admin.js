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
            const modal = document.getElementById("booking-modal");
            const form = document.getElementById("booking-form");
            const toast = document.getElementById("toast");
            const notificationPopover = document.getElementById("notification-popover");
            const notificationPage = document.getElementById("notifications");
            const ordersPage = document.getElementById("bookings");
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
            let toastTimer;

            function redirectFromAdmin() {
                window.location.replace("index.html#login");
            }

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
            }).catch(function(error) {
                console.error("Unable to verify admin session:", error);
                redirectFromAdmin();
            });

            document.getElementById("today-date").textContent = new Intl.DateTimeFormat("id-ID", {
                weekday: "short", day: "numeric", month: "short", year: "numeric"
            }).format(new Date());

            function notify(message) {
                toast.textContent = message;
                toast.classList.add("show");
                window.clearTimeout(toastTimer);
                toastTimer = window.setTimeout(function() { toast.classList.remove("show"); }, 2600);
            }

            const reportPeriods = {
                daily: { label: "7 Hari", axis: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"], values: [14, 18, 21, 19, 23, 16, 24], max: 40 },
                weekly: { label: "4 Minggu", axis: ["Minggu 1", "Minggu 2", "Minggu 3", "Minggu 4"], values: [68, 83, 75, 92], max: 100 },
                monthly: { label: "6 Bulan", axis: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun"], values: [75, 88, 81, 104, 96, 120], max: 140 },
                yearly: { label: "5 Tahun", axis: ["2022", "2023", "2024", "2025", "2026"], values: [320, 480, 610, 870, 1200], max: 1400 }
            };
            function renderReport(periodName) {
                const period = reportPeriods[periodName];
                const namespace = "http://www.w3.org/2000/svg";
                const left = 48;
                const right = 690;
                const top = 18;
                const bottom = 220;
                const chartHeight = bottom - top;
                chartGrid.textContent = "";
                chartYLabels.textContent = "";
                chartXLabels.textContent = "";
                chartPoints.textContent = "";
                for (let tick = 0; tick <= 4; tick += 1) {
                    const y = bottom - chartHeight * tick / 4;
                    const gridLine = document.createElementNS(namespace, "line");
                    gridLine.setAttribute("class", "report-chart-grid");
                    gridLine.setAttribute("x1", left);
                    gridLine.setAttribute("x2", right);
                    gridLine.setAttribute("y1", y);
                    gridLine.setAttribute("y2", y);
                    chartGrid.appendChild(gridLine);

                    const label = document.createElementNS(namespace, "text");
                    label.setAttribute("class", "report-chart-axis");
                    label.setAttribute("text-anchor", "end");
                    label.setAttribute("x", left - 10);
                    label.setAttribute("y", y + 3);
                    label.textContent = Math.round(period.max * tick / 4);
                    chartYLabels.appendChild(label);
                }
                const points = period.values.map(function(value, index) {
                    const x = left + (right - left) * index / Math.max(period.values.length - 1, 1);
                    const y = bottom - chartHeight * value / period.max;
                    return { x: x, y: y };
                });
                const linePath = points.map(function(point, index) {
                    return (index === 0 ? "M " : "L ") + point.x + " " + point.y;
                }).join(" ");
                chartLine.setAttribute("d", linePath);
                chartArea.setAttribute("d", linePath + " L " + points[points.length - 1].x + " " + bottom + " L " + points[0].x + " " + bottom + " Z");
                points.forEach(function(point, index) {
                    const marker = document.createElementNS(namespace, "circle");
                    marker.setAttribute("class", "report-chart-point");
                    marker.setAttribute("cx", point.x);
                    marker.setAttribute("cy", point.y);
                    marker.setAttribute("r", 3.5);
                    chartPoints.appendChild(marker);

                    const label = document.createElementNS(namespace, "text");
                    label.setAttribute("class", "report-chart-axis");
                    label.setAttribute("text-anchor", "middle");
                    label.setAttribute("x", point.x);
                    label.setAttribute("y", bottom + 24);
                    label.textContent = period.axis[index];
                    chartXLabels.appendChild(label);
                });
                document.getElementById("report-chart-period").textContent = period.label;
                document.getElementById("report-chart-description").textContent =
                    "Grafik jumlah pemesanan untuk " + period.label + ".";
            }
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
            document.getElementById("download-report").addEventListener("click", function() {
                window.print();
            });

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
                    const date = new Intl.DateTimeFormat("id-ID", {
                        day: "2-digit", month: "short", year: "numeric"
                    }).format(new Date(row.dataset.date + "T12:00:00"));
                    const statusClass = {
                        Menunggu: "order-status-new",
                        Dikonfirmasi: "order-status-confirmed",
                        Diproses: "order-status-processing",
                        Selesai: "order-status-done"
                    }[row.dataset.status];
                    const statusLabel = row.dataset.status === "Menunggu" ? "Baru" : row.dataset.status;
                    const values = [
                        { text: "#" + row.dataset.code, className: "order-code" },
                        { text: row.dataset.name, className: "order-customer" },
                        { text: row.dataset.service },
                        { text: date },
                        { text: row.dataset.time + " WIB", className: "order-time" }
                    ];
                    const orderRow = document.createElement("tr");
                    values.forEach(function(value) {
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
                    action.dataset.orderAction = "details";
                    action.textContent = "Detail →";
                    actionCell.appendChild(action);
                    orderRow.appendChild(actionCell);
                    orderRows.appendChild(orderRow);
                });
                if (!matchingRows.length) {
                    const emptyRow = document.createElement("tr");
                    emptyRow.className = "orders-empty";
                    const emptyCell = document.createElement("td");
                    emptyCell.colSpan = 7;
                    emptyCell.textContent = "Pemesanan tidak ditemukan. Coba ubah pencarian atau filter.";
                    emptyRow.appendChild(emptyCell);
                    orderRows.appendChild(emptyRow);
                }
                document.getElementById("orders-summary").textContent =
                    "Menampilkan " + matchingRows.length + " dari " + allRows.length + " pemesanan";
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
                if (!visible && !emptyRow) {
                    emptyRow = document.createElement("tr");
                    emptyRow.className = "empty-row";
                    emptyRow.innerHTML = '<td colspan="7">Booking tidak ditemukan. Coba ubah kata kunci atau filter.</td>';
                    rows.appendChild(emptyRow);
                } else if (visible && emptyRow) {
                    emptyRow.remove();
                }
                document.getElementById("booking-count").textContent = visible + " booking";
                document.getElementById("table-summary").textContent = "Menampilkan " + visible + " dari " + allRows.length + " booking";
                document.getElementById("pending-count").textContent = allRows.filter(function(row) { return row.dataset.status === "Menunggu"; }).length;
                renderOrders();
            }
            search.addEventListener("input", refreshBookings);
            filter.addEventListener("change", refreshBookings);
            orderSearch.addEventListener("input", renderOrders);
            orderStatusFilter.addEventListener("change", renderOrders);
            orderDateFrom.addEventListener("change", renderOrders);
            orderDateTo.addEventListener("change", renderOrders);
            document.getElementById("order-search-button").addEventListener("click", renderOrders);
            orderRows.addEventListener("click", function(event) {
                const action = event.target.closest("[data-order-action='details']");
                if (!action) return;
                const sourceRow = rows.querySelector('tr[data-code="' + action.dataset.orderCode + '"]');
                if (sourceRow) {
                    notify(sourceRow.dataset.name + " · " + sourceRow.dataset.service + " · " + sourceRow.dataset.status);
                }
            });
            refreshBookings();

            const dateInput = document.getElementById("booking-date");
            dateInput.min = new Date().toISOString().slice(0, 10);
            document.getElementById("add-booking-button").addEventListener("click", function() {
                modal.hidden = false;
                document.getElementById("customer-name").focus();
            });
            function closeModal() {
                modal.hidden = true;
                form.reset();
            }
            document.getElementById("modal-close").addEventListener("click", closeModal);
            document.getElementById("modal-cancel").addEventListener("click", closeModal);
            modal.addEventListener("click", function(event) {
                if (event.target === modal) closeModal();
            });
            document.addEventListener("keydown", function(event) {
                if (event.key === "Escape" && !modal.hidden) closeModal();
            });
            form.addEventListener("submit", function(event) {
                event.preventDefault();
                if (!form.reportValidity()) return;
                const data = new FormData(form);
                const name = data.get("customer").trim();
                const email = data.get("email").trim();
                const service = data.get("service");
                const dateValue = data.get("date");
                const date = new Date(dateValue + "T12:00:00");
                const formattedDate = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(date);
                const initials = name.split(/\s+/).slice(0, 2).map(function(part) { return part.charAt(0); }).join("").toLocaleUpperCase("id");
                const row = document.createElement("tr");
                row.dataset.code = "MF-" + String(249 + rows.querySelectorAll("tr[data-status]").length - 5).padStart(4, "0");
                row.dataset.date = dateValue;
                row.dataset.time = data.get("time");
                row.dataset.name = name;
                row.dataset.service = service;
                row.dataset.status = "Menunggu";
                const cells = [document.createElement("td"), document.createElement("td"), document.createElement("td"), document.createElement("td"), document.createElement("td"), document.createElement("td"), document.createElement("td")];
                cells[0].textContent = "#" + row.dataset.code;
                const customer = document.createElement("div");
                customer.className = "customer-cell";
                const avatar = document.createElement("span");
                avatar.className = "avatar";
                avatar.textContent = initials;
                const customerText = document.createElement("span");
                customerText.appendChild(document.createTextNode(name));
                const emailText = document.createElement("span");
                emailText.className = "customer-meta";
                emailText.textContent = email;
                customerText.appendChild(emailText);
                customer.append(avatar, customerText);
                cells[1].appendChild(customer);
                cells[2].textContent = service;
                const dateCell = document.createElement("span");
                dateCell.textContent = formattedDate;
                const timeCell = document.createElement("span");
                timeCell.className = "customer-meta";
                timeCell.textContent = data.get("time") + " WIB";
                cells[3].append(dateCell, timeCell);
                cells[4].textContent = "—";
                const status = document.createElement("span");
                status.className = "status status-pending";
                status.textContent = "Menunggu";
                cells[5].appendChild(status);
                const options = document.createElement("button");
                options.className = "row-menu";
                options.type = "button";
                options.setAttribute("aria-label", "Opsi booking " + name);
                options.textContent = "···";
                cells[6].appendChild(options);
                cells.forEach(function(cell) { row.appendChild(cell); });
                rows.prepend(row);
                closeModal();
                search.value = "";
                filter.value = "all";
                refreshBookings();
                notify("Booking baru berhasil ditambahkan ke daftar demo.");
            });

            document.getElementById("export-button").addEventListener("click", function() {
                const visibleRows = Array.from(rows.querySelectorAll("tr[data-status]")).filter(function(row) { return !row.hidden; });
                const csvRows = [["ID Booking", "Pelanggan", "Layanan", "Tanggal & Waktu", "Total", "Status"]];
                visibleRows.forEach(function(row) {
                    csvRows.push(Array.from(row.cells).slice(0, 6).map(function(cell) {
                        return '"' + cell.innerText.replace(/\s+/g, " ").trim().replace(/"/g, '""') + '"';
                    }));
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

            function toggleNotifications(open) {
                notificationPopover.hidden = !open;
                notificationButton.setAttribute("aria-expanded", String(open));
            }
            notificationButton.setAttribute("aria-expanded", "false");
            notificationButton.addEventListener("click", function() {
                toggleNotifications(notificationPopover.hidden);
            });
            function markAllNotificationsRead() {
                document.querySelectorAll(".activity-row[data-unread='true']").forEach(function(row) {
                    row.dataset.unread = "false";
                    row.classList.add("is-read");
                });
                document.getElementById("notification-dot").hidden = true;
                document.getElementById("notification-count").hidden = true;
                toggleNotifications(false);
                notify("Semua notifikasi ditandai sudah dibaca.");
            }
            document.getElementById("mark-notifications-read").addEventListener("click", markAllNotificationsRead);
            document.getElementById("mark-all-notifications-read").addEventListener("click", markAllNotificationsRead);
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
                const isNotifications = view === "notifications";
                const isOrders = view === "bookings";
                const isReports = view === "reports";
                notificationPage.hidden = !isNotifications;
                ordersPage.hidden = !isOrders;
                reportsPage.hidden = !isReports;
                dashboardView.hidden = isNotifications || isOrders || isReports;
                breadcrumbTitle.textContent = isNotifications ? "Notifikasi" : isOrders ? "Pemesanan" : isReports ? "Laporan" : "Dashboard";
            }
            menuToggle.addEventListener("click", function() { toggleMenu(!sidebar.classList.contains("open")); });
            overlay.addEventListener("click", function() { toggleMenu(false); });
            sidebar.querySelectorAll(".side-link").forEach(function(link) {
                link.addEventListener("click", function() {
                    const isNotifications = link.hash === "#notifications";
                    const view = link.hash.slice(1);
                    showView(isNotifications ? "notifications" : view === "bookings" || view === "reports" ? view : "dashboard");
                    if (isNotifications) toggleNotifications(false);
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
                const isNotifications = hash === "#notifications";
                const isOrders = hash === "#bookings";
                const isReports = hash === "#reports";
                showView(isNotifications ? "notifications" : isOrders ? "bookings" : isReports ? "reports" : "dashboard");
                sidebar.querySelectorAll(".side-link").forEach(function(link) {
                    link.classList.toggle("active", link === activeLink);
                    if (link === activeLink) {
                        link.setAttribute("aria-current", "page");
                    } else {
                        link.removeAttribute("aria-current");
                    }
                });
                if (!isNotifications) toggleNotifications(false);
            }
            window.addEventListener("hashchange", syncNavigationToHash);
            syncNavigationToHash();
            document.querySelectorAll(".pagination button").forEach(function(button) {
                button.addEventListener("click", function() { notify("Data demo menampilkan halaman pertama."); });
            });
        }());
