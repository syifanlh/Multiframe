(function() {
    const grid = document.getElementById("catalog-items");
    if (!grid) return;

    const isCatalogPage = document.body.classList.contains("catalog-page");

    function showMessage(message) {
        grid.textContent = "";
        const paragraph = document.createElement("p");
        paragraph.className = "catalog-empty";
        paragraph.textContent = message;
        grid.appendChild(paragraph);
    }

    function renderPackages(packages) {
        grid.textContent = "";
        if (!packages.length) {
            showMessage("Belum ada paket yang tersedia.");
            return;
        }

        packages.forEach(function(item, index) {
            const card = document.createElement("a");
            card.className = "bestseller-card bestseller-card-portrait";
            card.href = "catalog-detail.html?service=" + encodeURIComponent(item.slug);
            card.setAttribute("aria-label", "Lihat detail " + item.name);

            if (isCatalogPage) {
                const number = document.createElement("span");
                number.className = "catalog-card-number";
                number.textContent = String(index + 1).padStart(2, "0");
                card.appendChild(number);
            }

            const imageWrap = document.createElement("div");
            imageWrap.className = "bestseller-image";
            if (item.photos && item.photos.length) {
                const image = document.createElement("img");
                image.src = item.photos[0];
                image.alt = item.name;
                image.loading = "lazy";
                imageWrap.appendChild(image);
            } else {
                imageWrap.classList.add("bestseller-image-empty");
            }
            card.appendChild(imageWrap);

            const content = document.createElement("div");
            content.className = "bestseller-content";
            const title = document.createElement(isCatalogPage ? "h2" : "h3");
            title.textContent = item.name;

            if (isCatalogPage) {
                const category = document.createElement("span");
                category.className = "catalog-card-kicker";
                category.textContent = item.category || "Paket Foto";
                content.appendChild(category);
                content.appendChild(title);
                const price = document.createElement("p");
                price.textContent = item.price_label || "Harga belum ditentukan";
                content.appendChild(price);
                const action = document.createElement("span");
                action.className = "catalog-card-action";
                action.append("Lihat paket ");
                const arrow = document.createElement("b");
                arrow.setAttribute("aria-hidden", "true");
                arrow.textContent = "→";
                action.appendChild(arrow);
                content.appendChild(action);
            } else {
                content.appendChild(title);
                const priceLabel = document.createElement("span");
                priceLabel.textContent = "Harga";
                content.appendChild(priceLabel);
                const price = document.createElement("p");
                price.textContent = item.price_label || "Harga belum ditentukan";
                content.appendChild(price);
            }

            card.appendChild(content);
            grid.appendChild(card);
        });
    }

    async function refreshPackages() {
        try {
            renderPackages(await window.MultiFramePackageService.list());
        } catch (error) {
            console.error("Gagal memuat katalog paket:", error);
            showMessage("Paket tidak dapat dimuat. Silakan coba lagi nanti.");
        }
    }

    showMessage("Memuat paket...");
    refreshPackages();
    window.MultiFramePackageService.subscribe(refreshPackages);
}());
