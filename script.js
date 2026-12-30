document.querySelectorAll('a[href^="#"]').forEach(function(link) {
    link.addEventListener("click", function(event) {
        const target = document.querySelector(this.getAttribute("href"));

        if (!target || target.hidden || document.body.classList.contains("auth-mode")) return;

        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
    });
});


const heroSlides = Array.from(document.querySelectorAll(".home .hero-slide"));
const heroPhotoSequence = [
    "foto/halaman utama 1.png",
    "foto/halaman utama 2.png"
];

if (heroSlides.length === 2) {
    let activeHeroSlide = 0;
    let nextHeroPhoto = 1;
    let isChangingHeroPhoto = false;

    window.setInterval(function() {
        if (isChangingHeroPhoto) return;
        isChangingHeroPhoto = true;

        const image = new Image();
        image.onload = function() {
            const nextSlide = 1 - activeHeroSlide;
            heroSlides[nextSlide].src = image.src;
            heroSlides[nextSlide].classList.add("is-active");
            heroSlides[activeHeroSlide].classList.remove("is-active");
            activeHeroSlide = nextSlide;
            nextHeroPhoto = (nextHeroPhoto + 1) % heroPhotoSequence.length;
            isChangingHeroPhoto = false;
        };
        image.onerror = function() {
            console.error("Unable to load hero slideshow image:", heroPhotoSequence[nextHeroPhoto]);
            nextHeroPhoto = (nextHeroPhoto + 1) % heroPhotoSequence.length;
            isChangingHeroPhoto = false;
        };
        image.src = heroPhotoSequence[nextHeroPhoto];
    }, 5000);
}

const homeSection = document.querySelector("#home");

if (homeSection && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let heroScrollFrame = 0;

    const updateHeroScrollEffect = function() {
        heroScrollFrame = 0;
        const progress = Math.min(window.scrollY / (homeSection.offsetHeight * 0.88), 1);
        homeSection.style.setProperty("--hero-scroll-progress", progress.toFixed(3));
        homeSection.style.setProperty("--hero-scroll-opacity", (1 - progress).toFixed(3));
        homeSection.style.setProperty("--hero-scroll-blur", (progress * 6).toFixed(2) + "px");
        homeSection.style.setProperty("--hero-scroll-lift", (progress * -12).toFixed(2) + "px");
    };

    const requestHeroScrollUpdate = function() {
        if (heroScrollFrame) return;
        heroScrollFrame = window.requestAnimationFrame(updateHeroScrollEffect);
    };

    window.addEventListener("scroll", requestHeroScrollUpdate, { passive: true });
    window.addEventListener("resize", requestHeroScrollUpdate);
    updateHeroScrollEffect();
}

const revealTargets = document.querySelectorAll(
    ".bestseller-heading, .bestseller-card, .page-heading, .gallery-card, .why-intro, .feature-item, .why-stat, .contact-card"
);

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const revealOrderByGroup = new Map();

    revealTargets.forEach(function(element) {
        const group = element.closest(".bestseller-grid, .gallery-grid, .feature-strip, .why-stats, .contact-grid")
            || element.parentElement;
        const order = revealOrderByGroup.get(group) || 0;
        element.style.setProperty("--reveal-delay", Math.min(order, 4) * 70 + "ms");
        revealOrderByGroup.set(group, order + 1);
        element.classList.add("scroll-reveal");
    });

    const revealObserver = new IntersectionObserver(function(entries, observer) {
        entries.forEach(function(entry) {
            if (!entry.isIntersecting) return;

            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
        });
    }, {
        threshold: 0.12,
        rootMargin: "0px 0px -35px 0px"
    });

    revealTargets.forEach(function(element) {
        revealObserver.observe(element);
    });
}

const authPage = document.querySelector("#auth-page");
const authTitle = document.querySelector("#auth-title");
const authDescription = document.querySelector("#auth-description");
const authMessage = document.querySelector("#auth-message");
const googleLoginButton = document.querySelector("#google-login-button");
const loginButton = document.querySelector(".login-button");
const heroAuthButton = document.querySelector(".hero-actions [data-auth-open]");
const config = window.MULTIFRAME_SUPABASE_CONFIG;
const supabaseLibrary = window.supabase;
const adminEmail = "arsip@unida.gontor.ac.id";
const supabaseClient = config && supabaseLibrary && supabaseLibrary.createClient
    ? supabaseLibrary.createClient(config.url, config.publishableKey)
    : null;

const satisfactionValue = document.querySelector("#customer-satisfaction");
const reviewCountValue = document.querySelector("#customer-review-count");
const reviewOpenButton = document.querySelector("#review-open-button");
const reviewModal = document.querySelector("#review-modal");
const reviewForm = document.querySelector("#review-form");
const reviewMessage = document.querySelector("#review-message");
const reviewSubmitButton = document.querySelector("#review-submit");
const reviewStars = document.querySelector("#review-stars");
const reviewLoadMessage = document.querySelector("#review-load-message");

function showReviewLoadError(message) {
    if (!reviewLoadMessage) return;

    reviewLoadMessage.textContent = "Statistik ulasan belum dapat dimuat: " + message;
    reviewLoadMessage.hidden = false;
}

function showReviewMessage(message, state) {
    if (!reviewMessage) return;

    reviewMessage.textContent = message;
    reviewMessage.dataset.state = state;
    reviewMessage.hidden = false;
}

function renderReviewStars(rating) {
    if (!reviewStars) return;

    reviewStars.querySelectorAll("[data-rating-value]").forEach(function(star) {
        star.classList.toggle("is-active", Number(star.dataset.ratingValue) <= rating);
    });
}

let reviewStatsRequestId = 0;

async function loadReviewStats() {
    if (!satisfactionValue && !reviewCountValue) return;

    const requestId = ++reviewStatsRequestId;
    if (satisfactionValue) satisfactionValue.textContent = "—/5";
    if (reviewCountValue) reviewCountValue.textContent = "—";

    if (!supabaseClient) {
        const error = new Error("Koneksi Supabase belum tersedia.");
        console.error("Gagal memuat rating ulasan:", error);
        showReviewLoadError(error.message);
        return;
    }

    try {
        const ratings = [];
        let reviewCount = 0;
        const pageSize = 1000;
        let start = 0;
        let hasMore = true;

        while (hasMore) {
            const { data, error } = await supabaseClient
                .from("reviews")
                .select("rating")
                .range(start, start + pageSize - 1);
            if (error) throw error;

            const rows = data || [];
            reviewCount += rows.length;
            rows.forEach(function(review) {
                const rating = Number(review.rating);
                if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
                    ratings.push(rating);
                }
            });

            hasMore = rows.length === pageSize;
            start += pageSize;
        }

        if (requestId !== reviewStatsRequestId) return;

        if (reviewLoadMessage) {
            reviewLoadMessage.hidden = true;
            reviewLoadMessage.textContent = "";
        }

        if (reviewCountValue) reviewCountValue.textContent = String(reviewCount);

        if (ratings.length === 0) {
            if (satisfactionValue) satisfactionValue.textContent = "0.0/5";
            return;
        }

        const average = ratings.reduce(function(total, rating) {
            return total + rating;
        }, 0) / ratings.length;
        if (satisfactionValue) satisfactionValue.textContent = average.toFixed(1) + "/5";
    } catch (error) {
        if (requestId !== reviewStatsRequestId) return;
        console.error("Gagal memuat rating ulasan dari Supabase:", error);
        const errorMessage = error && error.message ? error.message : String(error);
        showReviewLoadError(errorMessage);
    }
}

function openReviewModal() {
    if (!reviewModal || document.body.classList.contains("auth-mode")) return;

    if (reviewForm) reviewForm.reset();
    renderReviewStars(0);
    if (reviewMessage) {
        reviewMessage.hidden = true;
        reviewMessage.textContent = "";
        delete reviewMessage.dataset.state;
    }

    reviewModal.hidden = false;
    document.body.classList.add("review-modal-open");
    const nameInput = document.querySelector("#review-name");
    if (nameInput) nameInput.focus();
}

function closeReviewModal() {
    if (!reviewModal || reviewModal.hidden) return;

    reviewModal.hidden = true;
    document.body.classList.remove("review-modal-open");
    if (reviewOpenButton) reviewOpenButton.focus();
}

if (satisfactionValue || reviewCountValue) loadReviewStats();

if (reviewOpenButton) {
    reviewOpenButton.addEventListener("click", openReviewModal);
}

const reviewQuery = new URLSearchParams(window.location.search);
if (reviewModal && reviewQuery.get("ulasan") === "1") {
    openReviewModal();
    const requestedName = reviewQuery.get("nama");
    const reviewNameInput = document.querySelector("#review-name");
    if (requestedName && reviewNameInput) {
        reviewNameInput.value = requestedName.slice(0, 100);
    }
}

document.querySelectorAll("[data-review-close]").forEach(function(button) {
    button.addEventListener("click", closeReviewModal);
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && reviewModal && !reviewModal.hidden) {
        closeReviewModal();
    }
});

if (reviewForm) {
    reviewForm.addEventListener("change", function(event) {
        if (event.target.name === "rating") {
            renderReviewStars(Number(event.target.value));
        }
    });

    reviewForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const checkedRating = reviewForm.querySelector('input[name="rating"]:checked');
        const commentInput = document.querySelector("#review-comment");
        const comment = commentInput.value.trim();
        const rating = checkedRating ? Number(checkedRating.value) : 0;
        const name = document.querySelector("#review-name").value.trim() || "Anonim";

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            showReviewMessage("Silakan pilih rating bintang 1 sampai 5.", "error");
            return;
        }

        if (!comment) {
            commentInput.setCustomValidity("Saran dan kritik wajib diisi.");
            commentInput.reportValidity();
            commentInput.setCustomValidity("");
            return;
        }

        if (!supabaseClient) {
            const error = new Error("Koneksi Supabase belum tersedia.");
            console.error("Gagal mengirim ulasan ke Supabase:", error);
            showReviewMessage("Gagal mengirim ulasan: " + error.message, "error");
            return;
        }

        reviewSubmitButton.disabled = true;
        reviewSubmitButton.textContent = "Mengirim...";

        try {
            const { error } = await supabaseClient.from("reviews").insert({
                name: name,
                rating: rating,
                comment: comment
            });
            if (error) throw error;

            showReviewMessage("Terima kasih! Ulasan Anda berhasil dikirim.", "success");
            reviewForm.reset();
            renderReviewStars(0);
            await loadReviewStats();
        } catch (error) {
            console.error("Gagal mengirim ulasan ke Supabase:", error);
            const errorMessage = error && error.message ? error.message : String(error);
            showReviewMessage("Gagal mengirim ulasan: " + errorMessage, "error");
        } finally {
            reviewSubmitButton.disabled = false;
            reviewSubmitButton.textContent = "Kirim Ulasan";
        }
    });
}

function redirectAdminSession(session) {
    const userEmail = session && session.user && session.user.email;
    if (userEmail && userEmail.toLowerCase() === adminEmail && !window.location.pathname.endsWith("/admin.html")) {
        window.location.replace("admin.html");
    }
}

function showAuthMessage(message, state) {
    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.dataset.state = state || "error";
    authMessage.hidden = false;
}

function updateAuthControls(session) {
    if (!loginButton) return;

    const user = session && session.user;
    const heroActions = heroAuthButton && heroAuthButton.closest(".hero-actions");

    if (!user) {
        loginButton.hidden = false;
        loginButton.disabled = false;
        loginButton.textContent = "Masuk";
        loginButton.dataset.authOpen = "login";
        delete loginButton.dataset.bookingOpen;
        if (heroActions) heroActions.hidden = false;
        return;
    }

    loginButton.hidden = false;
    loginButton.disabled = false;
    loginButton.textContent = "Pesan Sekarang";
    delete loginButton.dataset.authOpen;
    loginButton.dataset.bookingOpen = "catalog";
    if (heroActions) heroActions.hidden = true;
}

function showAuthPage() {
    if (!authPage) return;

    const isLogin = window.location.hash.slice(1) === "login";
    document.body.classList.toggle("auth-mode", isLogin);
    authPage.hidden = !isLogin;

    if (!isLogin) return;

    authTitle.textContent = "Masuk ke MultiFrame";
    authDescription.textContent = "Gunakan akun Google untuk melanjutkan ke layanan MultiFrame.";
    authMessage.hidden = true;
    authMessage.textContent = "";
    delete authMessage.dataset.state;

}

document.addEventListener("click", function(event) {
    const bookingButton = event.target.closest("[data-booking-open]");
    if (bookingButton) {
        event.preventDefault();
        window.location.href = "booking.html";
        return;
    }

    const authButton = event.target.closest("[data-auth-open]");
    if (!authButton) return;

    event.preventDefault();
    if (authPage) {
        window.location.hash = "login";
    } else {
        window.location.href = "index.html#login";
    }
});

document.querySelectorAll("[data-auth-back]").forEach(function(control) {
    control.addEventListener("click", function(event) {
        event.preventDefault();
        window.location.hash = "home";
    });
});

if (googleLoginButton) googleLoginButton.addEventListener("click", async function() {
    if (!supabaseClient) {
        showAuthMessage(
            "Login Google belum siap. Periksa koneksi internet dan konfigurasi Supabase.",
            "error"
        );
        return;
    }

    googleLoginButton.disabled = true;
    try {
        const { error } = await supabaseClient.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: window.location.origin + window.location.pathname
            }
        });

        if (error) throw error;
    } catch (error) {
        console.error("Google OAuth sign in failed:", error);
        showAuthMessage(
            error.message || "Login Google gagal dimulai. Periksa konfigurasi OAuth.",
            "error"
        );
        googleLoginButton.disabled = false;
    }
});

if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange(function(_event, session) {
        updateAuthControls(session);
        redirectAdminSession(session);
    });

    supabaseClient.auth.getSession().then(function({ data, error }) {
        if (error) {
            console.error("Unable to restore Supabase session:", error);
            if (window.location.hash === "#login") {
                showAuthMessage("Sesi akun tidak dapat dipulihkan. " + error.message, "error");
            }
            return;
        }

        updateAuthControls(data.session);
        redirectAdminSession(data.session);
    });
}

window.addEventListener("hashchange", showAuthPage);
showAuthPage();
