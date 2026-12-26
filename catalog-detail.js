const catalogServices = {
    "foto-3x4": {
        name: "Foto 3x4",
        summary: "Foto ukuran 3x4 untuk kebutuhan dokumen dan identitas.",
        description: "Sesi foto potret dengan hasil yang cocok untuk dokumen, kartu identitas, dan keperluan resmi.",
        price: "Rp 15.000",
        category: "Foto Identitas",
        includes: ["Berkas digital foto", "5 foto diedit", "Cetak foto +Rp5.000"],
        priceList: [
            { label: "Paket 1 Foto", price: "Rp 10.000", duration: "30 menit", capacity: "1 orang" },
            { label: "Paket 20 Orang", price: "Rp 100.000", duration: "30 menit", capacity: "20 orang / individu satu jepret" }
        ],
        photos: [
            "foto/foto 3x4 1.jpg",
            "foto/foto 3x4 3.JPG",
            "foto/3x4 3.JPG",
            "foto/3x4 4.JPG"
        ]
    },
    "foto-indoor": {
        name: "Foto Indoor",
        summary: "Sesi foto di dalam studio dengan suasana yang nyaman.",
        description: "Pilih sesi foto indoor untuk potret personal maupun foto bersama dengan pilihan paket sesuai kebutuhan.",
        price: "Rp 15.000–60.000",
        category: "Sesi Foto Indoor",
        includes: [
            "Sesi foto di studio",
            "Arahan pose dari tim",
            "Hasil foto sesuai paket",
            "Berkas digital foto",
            "5 foto diedit",
            "Cetak foto +Rp5.000"
        ],
        priceList: [
            { label: "Foto Personal", price: "Rp 15.000", duration: "30 menit", capacity: "1 orang" },
            { label: "Foto Group", price: "Rp 60.000", duration: "30 menit", capacity: "-" }
        ],
        photos: ["foto/foto group 3.jpg", "foto/indoor-photo.jpg", "foto/foto group 1.jpg"]
    },
    "foto-outdoor": {
        name: "Foto Outdoor",
        summary: "Abadikan momen dengan latar dan suasana luar ruangan.",
        description: "Sesi foto outdoor untuk potret personal maupun grup dengan suasana yang lebih terbuka.",
        price: "Rp 50.000",
        category: "Sesi Foto Outdoor",
        includes: [
            "Sesi foto di studio",
            "Arahan pose dari tim",
            "Hasil foto sesuai paket",
            "Berkas digital foto",
            "5 foto diedit",
            "Cetak foto +Rp5.000"
        ],
        priceList: [
            { label: "Paket Outdoor", price: "Rp 50.000", duration: "20 menit", capacity: "1 orang" }
        ],
        photos: [
            "foto/outdoor group 1.jpg",
            "foto/outdoor group 2.jpg",
            "foto/outdoor group 3.jpg"
        ]
    },
    "foto-strobist": {
        name: "Foto Strobist",
        summary: "Sesi foto dengan pencahayaan strobist untuk hasil yang lebih dramatis.",
        description: "Gunakan layanan foto strobist untuk mendapatkan potret dengan pengaturan cahaya yang terarah.",
        price: "Rp 15.000",
        category: "Sesi Foto Strobist",
        includes: [
            "Sesi foto di studio",
            "Arahan pose dari tim",
            "Hasil foto sesuai paket",
            "Berkas digital foto",
            "5 foto diedit",
            "Cetak foto +Rp5.000"
        ],
        priceList: [
            { label: "Paket Strobist", price: "Rp 15.000", duration: "30 menit", capacity: "1 orang" }
        ],
        photos: ["foto/strobist 1.JPG", "foto/strobist 2.jpg", "foto/strobist 3.jpg"]
    },
    "foto-personal": {
        name: "Foto Wisuda",
        summary: "Sesi foto untuk mengabadikan momen wisuda.",
        description: "Pilih sesi foto wisuda untuk mendapatkan koleksi potret diri dan momen kelulusan yang berkesan.",
        price: "Rp 20.000",
        category: "Sesi Foto Wisuda",
        includes: [
            "Sesi foto di studio",
            "Arahan pose dari tim",
            "Hasil foto sesuai paket",
            "Berkas digital foto",
            "5 foto diedit",
            "Cetak foto +Rp5.000"
        ],
        priceList: [
            { label: "Paket Wisuda", price: "Rp 20.000", duration: "30 menit", capacity: "1 orang" }
        ],
        photos: ["foto/outdoor 2.jpg", "foto/outdoor 1.jpg", "foto/outdoor 3.jpg"]
    }
};

const serviceKey = new URLSearchParams(window.location.search).get("service");
const selectedService = Object.prototype.hasOwnProperty.call(catalogServices, serviceKey)
    ? catalogServices[serviceKey]
    : null;
const detailContent = document.querySelector("#catalog-detail-content");
const detailError = document.querySelector("#catalog-detail-error");

if (!selectedService) {
    detailContent.hidden = true;
    detailError.hidden = false;
} else {
    document.title = selectedService.name + " | Multiframe.id";
    document.querySelector("#service-title").textContent = selectedService.name;
    document.querySelector("#service-summary").textContent = selectedService.summary;
    document.querySelector("#service-description-title").textContent = selectedService.name;
    document.querySelector("#service-price").textContent = selectedService.price;
    document.querySelector("#service-category").textContent = selectedService.category;

    const includes = document.querySelector("#service-includes");
    selectedService.includes.forEach(function(item) {
        const li = document.createElement("li");
        li.textContent = item;
        includes.appendChild(li);
    });

    const priceList = document.querySelector("#service-price-list");
    if (serviceKey === "foto-3x4") {
        priceList.closest(".detail-price-list").classList.add("detail-price-list-3x4");
    }
    selectedService.priceList.forEach(function(item) {
        const row = document.createElement("div");
        row.className = "detail-price-row";

        const title = document.createElement("strong");
        title.textContent = item.label;

        const price = document.createElement("span");
        price.textContent = "Harga: " + item.price;

        const duration = document.createElement("span");
        duration.textContent = "Durasi: " + item.duration;

        const capacity = document.createElement("span");
        capacity.textContent = "Kapasitas: " + item.capacity;

        row.append(title, price, duration, capacity);
        priceList.appendChild(row);
    });

    const detailBook = document.querySelector(".detail-book");
    if (detailBook) {
        detailBook.href = "booking.html?package=" + encodeURIComponent(selectedService.name);
    }

    const gallery = document.querySelector("#service-gallery");
    gallery.classList.add("gallery-" + serviceKey);
    selectedService.photos.forEach(function(photoPath, index) {
        const photo = document.createElement("div");
        photo.className = "detail-photo";

        const image = document.createElement("img");
        image.alt = "Contoh " + selectedService.name + " " + (index + 1);
        image.src = photoPath;
        photo.appendChild(image);
        gallery.appendChild(photo);
    });
}
