document.querySelectorAll('a[href^="#"]').forEach(function(link) {
    link.addEventListener("click", function(event) {
        const target = document.querySelector(this.getAttribute("href"));

        if (!target || target.hidden || document.body.classList.contains("auth-mode")) return;

        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
    });
});

const bestsellerGrid = document.querySelector("#catalog-items");
const previousBestsellerButton = document.querySelector(".bestseller-scroll-previous");
const nextBestsellerButton = document.querySelector(".bestseller-scroll-next");

if (bestsellerGrid && previousBestsellerButton && nextBestsellerButton) {
    const updateBestsellerButtons = function() {
        const maxScroll = bestsellerGrid.scrollWidth - bestsellerGrid.clientWidth;
        previousBestsellerButton.hidden = bestsellerGrid.scrollLeft <= 0;
        nextBestsellerButton.hidden = maxScroll <= 0 || bestsellerGrid.scrollLeft >= maxScroll - 1;
    };

    const scrollBestsellerGrid = function(direction) {
        const card = bestsellerGrid.querySelector(".bestseller-card");
        if (!card) return;

        const gap = parseFloat(window.getComputedStyle(bestsellerGrid).gap) || 0;
        bestsellerGrid.scrollBy({
            left: direction * (card.getBoundingClientRect().width + gap),
            behavior: "smooth"
        });
    };

    previousBestsellerButton.addEventListener("click", function() {
        scrollBestsellerGrid(-1);
    });
    nextBestsellerButton.addEventListener("click", function() {
        scrollBestsellerGrid(1);
    });
    bestsellerGrid.addEventListener("scroll", updateBestsellerButtons, { passive: true });
    window.addEventListener("resize", updateBestsellerButtons);
    updateBestsellerButtons();
}

const authPage = document.querySelector("#auth-page");
const authTitle = document.querySelector("#auth-title");
const authDescription = document.querySelector("#auth-description");
const authMessage = document.querySelector("#auth-message");
const googleLoginButton = document.querySelector("#google-login-button");
const loginButton = document.querySelector(".login-button");
const authActions = document.querySelector(".auth-actions");
const config = window.MULTIFRAME_SUPABASE_CONFIG;
const supabaseLibrary = window.supabase;
const adminEmail = "arsip@unida.gontor.ac.id";
const supabaseClient = config && supabaseLibrary && supabaseLibrary.createClient
    ? supabaseLibrary.createClient(config.url, config.publishableKey)
    : null;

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

    if (!user) {
        loginButton.disabled = false;
        loginButton.textContent = "Log In";
        loginButton.removeAttribute("data-auth-logout");
        loginButton.dataset.authOpen = "login";
        return;
    }

    loginButton.textContent = "Log Out";
    loginButton.removeAttribute("data-auth-open");
    loginButton.dataset.authLogout = "true";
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

    const storedError = sessionStorage.getItem("multiframe-auth-error");
    if (storedError) {
        sessionStorage.removeItem("multiframe-auth-error");
        showAuthMessage("Gagal keluar dari akun. " + storedError, "error");
    }
}

document.addEventListener("click", function(event) {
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

if (authActions) authActions.addEventListener("click", async function(event) {
    const logoutButton = event.target.closest("[data-auth-logout]");
    if (!logoutButton || !supabaseClient) return;

    logoutButton.disabled = true;
    try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
    } catch (error) {
        console.error("Supabase sign out failed:", error);
        const showLogoutError = function() {
            showAuthMessage("Gagal keluar dari akun. " + error.message, "error");
        };

        if (!authPage) {
            sessionStorage.setItem("multiframe-auth-error", error.message);
            window.location.href = "index.html#login";
        } else if (window.location.hash === "#login") {
            showLogoutError();
        } else {
            window.addEventListener("hashchange", showLogoutError, { once: true });
            window.location.hash = "login";
        }
    } finally {
        logoutButton.disabled = false;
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
