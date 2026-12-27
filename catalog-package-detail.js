(function() {
    const serviceKey = new URLSearchParams(window.location.search).get("service");
    const detailContent = document.querySelector("#catalog-detail-content");
    const detailError = document.querySelector("#catalog-detail-error");

    detailContent.hidden = true;
    detailError.textContent = "Memuat detail paket...";
    detailError.hidden = false;

    function showError(message) {
        detailContent.hidden = true;
        detailError.textContent = message;
        detailError.hidden = false;
    }

    function renderPackage(item) {
        detailError.hidden = true;
        detailContent.hidden = false;
        document.title = item.name + " | Multiframe.id";
        document.querySelector("#service-title").textContent = item.name;
        document.querySelector("#service-summary").textContent = item.summary || "";
        document.querySelector("#service-description-title").textContent = item.name;
        document.querySelector("#service-price").textContent = item.price_label || "Harga belum ditentukan";
        document.querySelector("#service-description").textContent = item.description || "";
        document.querySelector("#service-category").textContent = item.category || "Paket Foto";

        const includes = document.querySelector("#service-includes");
        includes.textContent = "";
        (item.includes || []).forEach(function(value) {
            const listItem = document.createElement("li");
            listItem.textContent = value;
            includes.appendChild(listItem);
        });

        const priceList = document.querySelector("#service-price-list");
        priceList.textContent = "";
        (item.price_options || []).forEach(function(option) {
            const row = document.createElement("div");
            row.className = "detail-price-row";
            [
                ["strong", option.label || item.name],
                ["span", "Harga: " + (option.price || item.price_label || "Rp 0")],
                ["span", "Durasi: " + (option.duration || "-")],
                ["span", "Kapasitas: " + (option.capacity || "-")]
            ].forEach(function(field) {
                const element = document.createElement(field[0]);
                element.textContent = field[1];
                row.appendChild(element);
            });
            priceList.appendChild(row);
        });

        const priceListSection = priceList.closest(".detail-price-list");
        priceListSection.hidden = !(item.price_options && item.price_options.length);
        priceListSection.classList.toggle("detail-price-list-3x4", item.slug === "foto-3x4");

        const detailBook = document.querySelector(".detail-book");
        detailBook.href = "booking.html?package=" + encodeURIComponent(item.slug);

        const gallery = document.querySelector("#service-gallery");
        gallery.textContent = "";
        gallery.className = "detail-gallery";
        gallery.classList.toggle("gallery-foto-personal", item.slug === "foto-personal");
        gallery.setAttribute("aria-label", "Foto " + item.name);
        (item.photos || []).forEach(function(path, index) {
            const photo = document.createElement("div");
            photo.className = "detail-photo";
            const image = document.createElement("img");
            image.alt = item.name + " " + (index + 1);
            image.src = path;
            image.loading = "lazy";
            photo.appendChild(image);
            gallery.appendChild(photo);
        });
    }

    async function refreshPackage() {
        try {
            const packages = await window.MultiFramePackageService.list();
            const selected = packages.find(function(item) { return item.slug === serviceKey; });
            if (!selected) {
                showError("Paket tidak ditemukan atau sudah dihapus. Silakan kembali ke katalog.");
                return;
            }
            renderPackage(selected);
        } catch (error) {
            console.error("Gagal memuat detail paket:", error);
            showError("Detail paket tidak dapat dimuat. Silakan coba lagi nanti.");
        }
    }

    refreshPackage();
    window.MultiFramePackageService.subscribe(refreshPackage);
}());
