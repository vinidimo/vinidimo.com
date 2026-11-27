const yearElement = document.getElementById("year");
if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}

// Header and navigation
const header = document.querySelector("header");
const nav = document.querySelector("header nav");
const hamburger = document.getElementById("hamburger");
const navLinks = [...document.querySelectorAll("header nav a")];
const usesSharedLayout = document.documentElement.hasAttribute("data-shared-layout");
const sections = navLinks
    .map(link => {
        const url = new URL(link.href, window.location.href);
        return url.origin === window.location.origin && url.pathname === window.location.pathname && url.hash
            ? document.querySelector(url.hash)
            : null;
    })
    .filter(Boolean);
const carousel = document.querySelector(".infinite-carousel");
const viewport = carousel?.querySelector(".carousel-viewport") ?? null;
const prevButton = document.querySelector(".carousel-control-previous");
const nextButton = document.querySelector(".carousel-control-next");
const lightbox = document.getElementById("projectLightbox");
const lightboxImage = document.getElementById("projectImg");
const lightboxTitle = document.getElementById("projectTitle");
const lightboxCaption = document.getElementById("projectCaption");
const lightboxCloseButton = document.querySelector(".lightbox-close");
const lightboxDialog = document.querySelector("#projectLightbox .lightbox-dialog");
const lightboxContent = document.querySelector("#projectLightbox .lightbox-content");
const lightboxGalleryGrid = document.querySelector(".lightbox-gallery-grid");
const lightboxZoomOverlay = document.querySelector(".lightbox-zoom-overlay");
const lightboxZoomStage = document.querySelector(".lightbox-zoom-stage");
const bgImages = [...document.querySelectorAll(".bg-img")];
const hero = document.getElementById("hero");
const heroBackgroundCarousel = document.querySelector(".hero-background-carousel");
const heroUnderlineWord = document.querySelector(".hero-underline-word");
const heroUnderlinePath = document.querySelector(".hero-underline-stroke");
const portfolioLogoTrack = document.querySelector(".portfolio-logo-track");
const currentScales = new WeakMap();
const visibleBackgrounds = new Set();
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const heroVideoReplayDelay = 4000;

const heroFeatureVideo = document.querySelector(".hero-feature-video");
if (heroFeatureVideo) {
    let replayTimer;
    heroFeatureVideo.addEventListener("ended", () => {
        window.clearTimeout(replayTimer);
        replayTimer = window.setTimeout(() => {
            heroFeatureVideo.currentTime = 0;
            heroFeatureVideo.play().catch(() => { });
        }, heroVideoReplayDelay);
    });
}

let projects = [];
let originalSlides = [];
let observedSlide = null;
let current = 0;
let currentPosition = 0;
let targetPosition = 0;
let slideWidth = 0;
let heroBackgroundTimer = null;
let visibleSlides = 3;
let autoPlayTimer;
let carouselMeasureFrame = 0;
let carouselAnimationFrame = 0;
let carouselLastFrameTime = 0;
let carouselCurrentSpeedBoost = 1;
let carouselPointerInside = false;
let currentProject = { images: [], index: 0 };
const preloadedProjectImages = new Set();
const decodedProjectImages = new Map();
const carouselStepDurationMs = 220;
const carouselMaxSpeedBoost = 3.2;
const carouselSpeedBoostPerSlide = 0.4;
const carouselSpeedLerp = 0.14;
const carouselMaxFrameDeltaMs = 64;

function setMenuState(isOpen) {
    if (!nav || !hamburger) {
        return;
    }

    nav.classList.toggle("open", isOpen);
    hamburger.classList.toggle("active", isOpen);
    hamburger.setAttribute("aria-expanded", String(isOpen));
    hamburger.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
}

function onScrollHeader() {
    if (!header) {
        return;
    }

    header.classList.toggle("scrolled", window.scrollY > 40);
}

const fadeObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            fadeObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.2 });

document.querySelectorAll(".fade-in").forEach(element => fadeObserver.observe(element));

navLinks.forEach((link, index) => {
    link.style.setProperty("--nav-item-index", String(index));
});

if (!usesSharedLayout && hamburger && nav) {
    hamburger.addEventListener("click", () => {
        setMenuState(!nav.classList.contains("open"));
    });
}

if (!usesSharedLayout) {
    navLinks.forEach(link => {
        link.addEventListener("click", () => setMenuState(false));
    });
}

function setActiveNavLink() {
    if (!header || !navLinks.length || !sections.length) {
        return;
    }

    const headerHeight = header.offsetHeight;
    const position = window.scrollY + headerHeight + 5;
    let currentSection = sections[0];

    for (const section of sections) {
        const top = section.offsetTop;
        const bottom = top + section.offsetHeight;
        if (position >= top && position < bottom) {
            currentSection = section;
            break;
        }
    }

    navLinks.forEach(link => {
        link.classList.toggle("active", new URL(link.href, window.location.href).hash === `#${currentSection.id}`);
    });
}

const whatsForm = document.getElementById("whatsForm");
if (whatsForm) {
    whatsForm.addEventListener("submit", event => {
        event.preventDefault();
        const nome = document.getElementById("nome")?.value.trim() ?? "";
        const email = document.getElementById("email")?.value.trim() ?? "";
        const mensagem = document.getElementById("mensagem")?.value.trim() ?? "";
        const texto = encodeURIComponent(`Olá, meu nome é ${nome} (${email}).\n${mensagem}`);
        window.open(`https://wa.me/?text=${texto}`, "_blank", "noopener");
    });
}

const contactForm = document.getElementById("contactForm");
const formStatus = document.getElementById("formStatus");
if (contactForm) {
    const submitButton = contactForm.querySelector('button[type="submit"]');
    const honeypotField = contactForm.querySelector('[name="website"]');
    const formStartedAt = Date.now();

    if (submitButton instanceof HTMLButtonElement) {
        submitButton.textContent = "Enviar mensagem";
    }

    contactForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (honeypotField instanceof HTMLInputElement && honeypotField.value.trim() !== "") {
            return;
        }

        if (Date.now() - formStartedAt < 5000) {
            if (formStatus) {
                formStatus.textContent = "Aguarde alguns segundos e tente novamente.";
                formStatus.dataset.state = "error";
            }
            return;
        }

        const formData = new FormData(contactForm);

        if (formStatus) {
            formStatus.textContent = "Enviando mensagem...";
            formStatus.dataset.state = "loading";
        }

        if (submitButton instanceof HTMLButtonElement) {
            submitButton.disabled = true;
        }

        try {
            const response = await fetch("https://api.web3forms.com/submit", {
                method: "POST",
                body: formData
            });
            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Nao foi possivel enviar a mensagem.");
            }

            contactForm.reset();

            if (formStatus) {
                formStatus.textContent = "Mensagem enviada com sucesso. Vou responder no seu e-mail.";
                formStatus.dataset.state = "success";
            }
        } catch (error) {
            if (formStatus) {
                formStatus.textContent = "Nao foi possivel enviar agora. Tente novamente em instantes.";
                formStatus.dataset.state = "error";
            }
        } finally {
            if (submitButton instanceof HTMLButtonElement) {
                submitButton.disabled = false;
            }
        }
    });
}

function updateBgZoom() {
    if (reducedMotion) {
        return;
    }

    visibleBackgrounds.forEach(element => {
        const rect = element.getBoundingClientRect();
        const scrollPercent = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
        const target = 1 + Math.max(0, Math.min(scrollPercent, 1)) * 0.25;
        const currentScale = currentScales.get(element) ?? 1;
        const nextScale = currentScale + (target - currentScale) * 0.12;

        currentScales.set(element, nextScale);
        element.style.transform = `scale(${nextScale})`;
    });
}

const backgroundObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            visibleBackgrounds.add(entry.target);
        } else {
            visibleBackgrounds.delete(entry.target);
        }
    });
}, { threshold: 0 });

bgImages.forEach(element => backgroundObserver.observe(element));
if (!reducedMotion) {
    window.addEventListener("scroll", updateBgZoom, { passive: true });
    window.addEventListener("resize", updateBgZoom);
    updateBgZoom();
}

// Shared interactions
function enableSwipe(element, onSwipeLeft, onSwipeRight) {
    if (!element) {
        return;
    }

    let startX = 0;
    let startY = 0;
    let isDragging = false;

    function onStart(event) {
        isDragging = true;
        const point = event.touches ? event.touches[0] : event;
        startX = point.pageX;
        startY = point.pageY;
    }

    function onMove(event) {
        if (!isDragging || !event.touches) {
            return;
        }

        const point = event.touches[0];
        const diffX = point.pageX - startX;
        const diffY = point.pageY - startY;

        if (Math.abs(diffX) > Math.abs(diffY)) {
            event.preventDefault();
        }
    }

    function onEnd(event) {
        if (!isDragging) {
            return;
        }

        isDragging = false;
        const point = event.changedTouches ? event.changedTouches[0] : event;
        const diff = point.pageX - startX;

        if (Math.abs(diff) > 50) {
            if (diff > 0) {
                onSwipeRight();
            } else {
                onSwipeLeft();
            }
        }
    }

    element.addEventListener("touchstart", onStart, { passive: true });
    element.addEventListener("touchmove", onMove, { passive: false });
    element.addEventListener("touchend", onEnd);
    element.addEventListener("mousedown", onStart);
    element.addEventListener("mouseup", onEnd);
}

function setupHeroBackgroundCarousel() {
    if (!hero || !heroBackgroundCarousel) {
        return;
    }

    const backgroundImages = (hero.dataset.heroBackgrounds || "")
        .split(",")
        .map(image => image.trim())
        .filter(Boolean);

    if (!backgroundImages.length) {
        return;
    }

    heroBackgroundCarousel.textContent = "";

    const slides = backgroundImages.map((image, index) => {
        const slide = document.createElement("div");
        slide.className = "hero-background-slide";
        const isVideo = /\.(mp4|webm|ogg)$/i.test(image);
        let video = null;

        if (isVideo) {
            video = document.createElement("video");
            video.src = image;
            video.autoplay = true;
            video.muted = true;
            video.loop = backgroundImages.length === 1;
            video.playsInline = true;
            video.preload = "metadata";
            slide.append(video);
        } else {
            slide.style.backgroundImage = `url("${image}")`;
        }

        if (index === 0) {
            slide.classList.add("active");
        }

        heroBackgroundCarousel.append(slide);
        return { element: slide, video };
    });

    if (slides.length <= 1) {
        return;
    }

    if (reducedMotion) {
        return;
    }

    let activeIndex = 0;

    function showNextSlide() {
        window.clearTimeout(heroBackgroundTimer);
        slides[activeIndex].element.classList.remove("active");
        activeIndex = (activeIndex + 1) % slides.length;
        slides[activeIndex].element.classList.add("active");
        scheduleNextSlide();
    }

    function scheduleNextSlide() {
        const activeSlide = slides[activeIndex];

        if (activeSlide.video) {
            activeSlide.video.currentTime = 0;
            activeSlide.video.play().catch(() => {
                heroBackgroundTimer = window.setTimeout(showNextSlide, 7000);
            });
            activeSlide.video.addEventListener("ended", () => {
                heroBackgroundTimer = window.setTimeout(showNextSlide, heroVideoReplayDelay);
            }, { once: true });
            return;
        }

        heroBackgroundTimer = window.setTimeout(showNextSlide, 7000);
    }

    scheduleNextSlide();
}

function updateHeroUnderlineTiming() {
    if (!heroUnderlineWord || !heroUnderlinePath) {
        return;
    }

    const svg = heroUnderlinePath.ownerSVGElement;
    if (!svg?.viewBox?.baseVal?.width) {
        return;
    }

    const pathLength = heroUnderlinePath.getTotalLength();
    const renderedSvgWidth = svg.getBoundingClientRect().width;
    const scale = renderedSvgWidth / svg.viewBox.baseVal.width;
    const renderedPathLength = pathLength * scale;
    const isMobileViewport = window.innerWidth <= 768;

    // Keep a near-constant drawing speed in px/s across screen sizes.
    const pixelsPerSecond = isMobileViewport ? 42 : 92;
    const duration = clamp(renderedPathLength / pixelsPerSecond, isMobileViewport ? 3.4 : 1.9, isMobileViewport ? 5.6 : 3.4);
    heroUnderlineWord.style.setProperty("--hero-underline-duration", `${duration.toFixed(2)}s`);
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function getPortfolioLogos() {
    return [...document.querySelectorAll(".portfolio-logo-list img")];
}

function setupPortfolioMarquee() {
    if (!portfolioLogoTrack) {
        return;
    }

    const logoLists = portfolioLogoTrack.querySelectorAll(".portfolio-logo-list");
    if (logoLists.length > 1) {
        return;
    }

    const clone = logoLists[0].cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("img").forEach(image => {
        image.alt = "";
    });

    portfolioLogoTrack.append(clone);

    let activeLogo;
    let activeTimeout;
    portfolioLogoTrack.addEventListener("pointerup", event => {
        const logo = event.target.closest(".portfolio-logo-list li");
        if (!logo || (event.pointerType !== "touch" &&
            !window.matchMedia("(hover: none)").matches)) {
            return;
        }

        clearTimeout(activeTimeout);
        if (activeLogo && activeLogo !== logo) {
            activeLogo.classList.add("is-replaced");
            activeLogo.classList.remove("is-active");
        }

        activeLogo = logo;
        activeLogo.classList.remove("is-replaced");
        activeLogo.classList.add("is-active");
        activeTimeout = setTimeout(() => {
            activeLogo.classList.remove("is-active");
        }, 3000);
    });
}

function bindPortfolioLogoListeners() {
    getPortfolioLogos().forEach(logo => {
        if (logo.dataset.balanceBound === "true" || logo.complete) {
            return;
        }

        logo.addEventListener("load", balancePortfolioLogos, { once: true });
        logo.dataset.balanceBound = "true";
    });

    document.querySelectorAll(".portfolio-logo-list li").forEach(item => {
        if (item.dataset.contextBound === "true") {
            return;
        }

        item.addEventListener("contextmenu", event => event.preventDefault());
        item.dataset.contextBound = "true";
    });
}

function balancePortfolioLogos() {
    const portfolioLogos = getPortfolioLogos();
    if (!portfolioLogos.length) {
        return;
    }

    const measuredLogos = portfolioLogos
        .map(logo => {
            const width = logo.naturalWidth || Number(logo.getAttribute("width")) || 0;
            const height = logo.naturalHeight || Number(logo.getAttribute("height")) || 0;

            if (!width || !height) {
                return null;
            }

            return {
                logo,
                aspectRatio: width / height
            };
        })
        .filter(Boolean);

    if (!measuredLogos.length) {
        return;
    }

    const sortedRatios = measuredLogos
        .map(item => item.aspectRatio)
        .sort((first, second) => first - second);
    const medianIndex = Math.floor(sortedRatios.length / 2);
    const medianAspectRatio = sortedRatios.length % 2 === 0
        ? (sortedRatios[medianIndex - 1] + sortedRatios[medianIndex]) / 2
        : sortedRatios[medianIndex];

    measuredLogos.forEach(({ logo, aspectRatio }) => {
        // Keep the perceived visual area closer between narrow and wide wordmarks.
        const balanceFactor = clamp(Math.sqrt(medianAspectRatio / aspectRatio), 0.68, 1.32);
        logo.style.setProperty("--logo-balance-factor", balanceFactor.toFixed(3));
    });
}

setupPortfolioMarquee();
bindPortfolioLogoListeners();
balancePortfolioLogos();
setupHeroBackgroundCarousel();
updateHeroUnderlineTiming();

// Portfolio carousel
function setCarouselControlsDisabled(disabled) {
    if (prevButton) {
        prevButton.disabled = disabled;
    }

    if (nextButton) {
        nextButton.disabled = disabled;
    }
}

function hydrateCarouselSlides() {
    if (!viewport) {
        return;
    }

    viewport.querySelectorAll(".slide-clone").forEach(slide => slide.remove());
    originalSlides = [...viewport.querySelectorAll(".slide")];
    current = originalSlides.length;
    currentPosition = current;
    targetPosition = current;

    if (!originalSlides.length) {
        stopCarouselAuto();
        return;
    }

    const leadingClones = document.createDocumentFragment();
    const trailingClones = document.createDocumentFragment();

    originalSlides.forEach(slide => {
        const clone = slide.cloneNode(true);
        clone.classList.add("slide-clone");
        clone.setAttribute("aria-hidden", "true");
        trailingClones.append(clone);
    });

    originalSlides.forEach(slide => {
        const clone = slide.cloneNode(true);
        clone.classList.add("slide-clone");
        clone.setAttribute("aria-hidden", "true");
        leadingClones.append(clone);
    });

    viewport.prepend(leadingClones);
    viewport.append(trailingClones);

    setCarouselControlsDisabled(originalSlides.length <= 1);
}

function moveTo(position) {
    if (!viewport) {
        return;
    }

    viewport.style.transition = "none";
    viewport.style.transform = `translateX(${-position * slideWidth}px)`;
}

function stopCarouselAnimation() {
    window.cancelAnimationFrame(carouselAnimationFrame);
    carouselAnimationFrame = 0;
    carouselLastFrameTime = 0;
    carouselCurrentSpeedBoost = 1;
}

function calculateCarousel() {
    if (!viewport || !carousel) {
        return;
    }

    if (!originalSlides.length) {
        viewport.style.transform = "translateX(0)";
        return;
    }

    const width = window.innerWidth;

    if (width <= 600) {
        visibleSlides = 1;
    } else if (width <= 900) {
        visibleSlides = 2;
    } else {
        visibleSlides = 3;
    }

    carousel.style.setProperty("--carousel-slides-per-view", String(visibleSlides));
    slideWidth = originalSlides[0].getBoundingClientRect().width;
    stopCarouselAnimation();
    moveTo(currentPosition);
}

function scheduleCarouselMeasure() {
    window.cancelAnimationFrame(carouselMeasureFrame);
    carouselMeasureFrame = window.requestAnimationFrame(calculateCarousel);
}

function normalizeCarousel() {
    const max = originalSlides.length;
    if (!max) {
        return;
    }

    while (currentPosition >= max * 2) {
        currentPosition -= max;
        targetPosition -= max;
    }

    while (currentPosition < max) {
        currentPosition += max;
        targetPosition += max;
    }

    current = Math.round(targetPosition);
    moveTo(currentPosition);
}

function animateCarousel(timestamp) {
    if (document.hidden || !slideWidth || !originalSlides.length) {
        stopCarouselAnimation();
        return;
    }

    if (!carouselLastFrameTime) {
        carouselLastFrameTime = timestamp;
    }

    const delta = Math.min(timestamp - carouselLastFrameTime, carouselMaxFrameDeltaMs);
    carouselLastFrameTime = timestamp;

    const distance = targetPosition - currentPosition;
    const pendingSlides = Math.max(0, Math.abs(distance) - 1);
    const targetSpeedBoost = Math.min(
        carouselMaxSpeedBoost,
        1 + ((carouselMaxSpeedBoost - 1) * (1 - Math.exp(-pendingSlides * carouselSpeedBoostPerSlide)))
    );
    carouselCurrentSpeedBoost += (targetSpeedBoost - carouselCurrentSpeedBoost) * carouselSpeedLerp;
    const maxStep = (delta / carouselStepDurationMs) * carouselCurrentSpeedBoost;

    if (Math.abs(distance) <= maxStep) {
        currentPosition = targetPosition;
    } else {
        currentPosition += Math.sign(distance) * maxStep;
    }

    normalizeCarousel();
    moveTo(currentPosition);

    if (Math.abs(targetPosition - currentPosition) > 0.0001) {
        carouselAnimationFrame = window.requestAnimationFrame(animateCarousel);
        return;
    }

    currentPosition = targetPosition;
    current = Math.round(targetPosition);
    moveTo(currentPosition);
    stopCarouselAnimation();
}

function ensureCarouselAnimation() {
    if (carouselAnimationFrame) {
        return;
    }

    carouselAnimationFrame = window.requestAnimationFrame(animateCarousel);
}

function stepCarousel(direction) {
    if (originalSlides.length <= 1 || !slideWidth) {
        return;
    }

    targetPosition += direction;
    current = Math.round(targetPosition);
    normalizeCarousel();
    ensureCarouselAnimation();
}

function nextCarousel() {
    stepCarousel(1);
}

function prevCarousel() {
    stepCarousel(-1);
}

function startCarouselAuto() {
    window.clearTimeout(autoPlayTimer);
    if (!reducedMotion && !document.hidden && !carouselPointerInside && originalSlides.length > 1) {
        autoPlayTimer = window.setTimeout(() => {
            if (document.hidden || carouselPointerInside) {
                startCarouselAuto();
                return;
            }

            nextCarousel();
            startCarouselAuto();
        }, 4000);
    }
}

function stopCarouselAuto() {
    window.clearTimeout(autoPlayTimer);
}

function pauseCarouselForInactivePage() {
    stopCarouselAuto();
    stopCarouselAnimation();
    targetPosition = currentPosition;
    current = Math.round(currentPosition);
}

function resumeCarouselForActivePage() {
    carouselLastFrameTime = 0;
    startCarouselAuto();
}

const carouselResizeObserver = new ResizeObserver(() => {
    scheduleCarouselMeasure();
});

// Lightbox
function observeCarouselSlides() {
    if (observedSlide) {
        carouselResizeObserver.unobserve(observedSlide);
    }

    observedSlide = originalSlides[0] ?? null;

    if (observedSlide) {
        carouselResizeObserver.observe(observedSlide);
    }
}

function openLightbox(projectIndex, updateHistory = true) {
    const project = projects[projectIndex];
    if (!project || !lightbox || !lightboxTitle || !lightboxCaption || !lightboxDialog) {
        return;
    }

    currentProject = {
        images: project.images,
        index: 0,
        projectIndex,
        title: project.title,
        description: project.description
    };
    renderLightboxGallery();
    lightboxTitle.textContent = project.title;
    lightboxCaption.textContent = project.description;
    closeProjectImageZoom(false);
    lightbox.classList.remove("is-closing");
    lightboxDialog.inert = false;
    lightbox.hidden = false;
    lightbox.scrollTop = 0;
    if (lightboxContent) {
        lightboxContent.scrollTop = 0;
    }
    lightbox.style.removeProperty("--description-visibility");
    lightbox.style.removeProperty("--description-row");
    document.body.style.overflow = "hidden";

    if (updateHistory) {
        history.pushState({
            ...history.state,
            portfolioLightbox: { layer: "project", projectIndex }
        }, "");
    }
}

function closeLightbox(updateHistory = true) {
    if (!lightbox || lightbox.hidden || lightbox.classList.contains("is-closing")) {
        return;
    }

    if (updateHistory && history.state?.portfolioLightbox) {
        const steps = history.state.portfolioLightbox.layer === "image" ? -2 : -1;
        history.go(steps);
        return;
    }

    lightbox.classList.add("is-closing");
    lightboxDialog.inert = true;

    const finishClose = () => {
        if (!lightbox.classList.contains("is-closing")) {
            return;
        }

        closeProjectImageZoom(false);
        lightbox.hidden = true;
        lightbox.classList.remove("is-closing");
        document.body.style.overflow = "";
    };

    const exitAnimation = lightbox.getAnimations().find(animation =>
        animation.animationName === "project-lightbox-out"
    );
    if (exitAnimation) {
        exitAnimation.finished.then(finishClose, finishClose);
    } else {
        finishClose();
    }
}

function openProjectImageZoom(index, updateHistory = true) {
    if (!currentProject.images.length || !lightboxZoomOverlay) {
        return;
    }

    const wasHidden = lightboxZoomOverlay.hidden;
    currentProject.index = (index + currentProject.images.length) % currentProject.images.length;
    prepareProjectImageZoom(currentProject.index);
    syncLightboxGallery();
    lightboxZoomOverlay.hidden = false;

    if (updateHistory && wasHidden) {
        history.pushState({
            ...history.state,
            portfolioLightbox: {
                layer: "image",
                projectIndex: currentProject.projectIndex,
                imageIndex: currentProject.index
            }
        }, "");
    }
}

function closeProjectImageZoom(updateHistory = true) {
    if (updateHistory && history.state?.portfolioLightbox?.layer === "image") {
        history.back();
        return;
    }

    if (lightboxZoomOverlay) {
        lightboxZoomOverlay.hidden = true;
    }
}

function syncPortfolioLightboxWithHistory(state) {
    const overlayState = state?.portfolioLightbox;

    if (!overlayState) {
        closeLightbox(false);
        return;
    }

    if (lightbox?.hidden || lightbox?.classList.contains("is-closing") ||
        currentProject.projectIndex !== overlayState.projectIndex) {
        openLightbox(overlayState.projectIndex, false);
    }

    if (overlayState.layer === "image") {
        openProjectImageZoom(overlayState.imageIndex ?? 0, false);
        return;
    }

    closeProjectImageZoom(false);
}

function renderLightboxGallery() {
    if (!lightboxGalleryGrid) {
        return;
    }

    lightboxGalleryGrid.innerHTML = "";
    lightboxGalleryGrid.className = "lightbox-gallery-grid";
    lightboxGalleryGrid.classList.add(`gallery-count-${currentProject.images.length}`);
    preloadProjectImages(currentProject.images);

    currentProject.images.forEach((imagePath, index) => {
        const thumb = document.createElement("button");
        const thumbImage = document.createElement("img");

        thumb.type = "button";
        thumb.className = `lightbox-gallery-thumb gallery-item-${index + 1}`;
        thumb.setAttribute("aria-label", `Abrir imagem ${index + 1} do projeto`);
        thumbImage.src = imagePath;
        thumbImage.alt = `${currentProject.title} - miniatura ${index + 1}`;
        thumbImage.decoding = "async";
        thumbImage.loading = "eager";
        thumb.append(thumbImage);
        thumb.addEventListener("click", event => {
            event.stopPropagation();
            openProjectImageZoom(index);
        });
        thumb.addEventListener("pointerenter", () => prepareProjectImageZoom(index));
        thumb.addEventListener("focus", () => prepareProjectImageZoom(index));
        thumb.addEventListener("touchstart", () => prepareProjectImageZoom(index), { passive: true });
        lightboxGalleryGrid.append(thumb);
    });
}

function prepareProjectImageZoom(index) {
    const imagePath = currentProject.images[index];
    if (!imagePath || !lightboxImage) {
        return;
    }

    lightboxImage.alt = `${currentProject.title} - imagem ${index + 1}`;
    if (lightboxImage.src !== new URL(imagePath, window.location.href).href) {
        lightboxImage.src = imagePath;
    }
}

function preloadProjectImages(imagePaths) {
    imagePaths.forEach(imagePath => {
        if (preloadedProjectImages.has(imagePath)) {
            return;
        }

        preloadedProjectImages.add(imagePath);
        const image = new Image();
        image.decoding = "async";
        image.src = imagePath;
        decodedProjectImages.set(imagePath, {
            image,
            ready: image.decode ? image.decode().catch(() => undefined) : Promise.resolve()
        });
    });
}

function syncLightboxGallery() {
    if (!lightboxGalleryGrid) {
        return;
    }

    [...lightboxGalleryGrid.children].forEach((thumb, index) => {
        thumb.classList.toggle("active", index === currentProject.index);
        thumb.toggleAttribute("aria-current", index === currentProject.index);
    });
}

async function loadProjectsFromDocument() {
    if (!viewport) {
        throw new Error("Missing portfolio viewport");
    }

    const response = await fetch("assets/projects/projects.json", { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`Could not load projects (${response.status})`);
    }

    projects = await response.json();

    if (!projects.length) {
        viewport.innerHTML = '<p class="carousel-status">Nenhum projeto disponivel no momento.</p>';
        setCarouselControlsDisabled(true);
        return;
    }

    hydrateCarouselSlides();
    observeCarouselSlides();
    scheduleCarouselMeasure();
    startCarouselAuto();
}

if (prevButton) {
    prevButton.addEventListener("click", () => {
        prevCarousel();
        startCarouselAuto();
    });
}

if (nextButton) {
    nextButton.addEventListener("click", () => {
        nextCarousel();
        startCarouselAuto();
    });
}

window.addEventListener("resize", scheduleCarouselMeasure);
window.addEventListener("load", scheduleCarouselMeasure);
window.addEventListener("resize", updateHeroUnderlineTiming);
window.addEventListener("load", balancePortfolioLogos);
window.addEventListener("load", updateHeroUnderlineTiming);
if (carousel) {
    carousel.addEventListener("mouseenter", () => {
        carouselPointerInside = true;
        stopCarouselAuto();
    });
    carousel.addEventListener("mouseleave", () => {
        carouselPointerInside = false;
        startCarouselAuto();
    });
}
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        pauseCarouselForInactivePage();
        return;
    }

    resumeCarouselForActivePage();
});
window.addEventListener("blur", pauseCarouselForInactivePage);
window.addEventListener("focus", resumeCarouselForActivePage);
enableSwipe(carousel, () => {
    nextCarousel();
    startCarouselAuto();
}, () => {
    prevCarousel();
    startCarouselAuto();
});

if (viewport) {
    viewport.addEventListener("click", event => {
        const slide = event.target.closest(".slide");
        if (!slide) {
            return;
        }

        openLightbox(Number(slide.dataset.projectIndex));
    });
}

if (lightboxCloseButton) {
    lightboxCloseButton.addEventListener("click", event => {
        event.stopPropagation();
        closeLightbox();
    });
}

if (lightbox) {
    lightboxContent?.addEventListener("scroll", () => {
        const visibility = 1 - Math.min(1, Math.max(0, lightboxContent.scrollTop) / 64);
        lightbox.style.setProperty("--description-visibility", visibility);
        lightbox.style.setProperty("--description-row", `${visibility}fr`);
    }, { passive: true });

    lightbox.addEventListener("click", event => {
        if (!lightboxZoomOverlay?.hidden) {
            closeProjectImageZoom();
            return;
        }

        if (event.target === lightbox) {
            closeLightbox();
        }
    });
}

document.querySelector(".site-header")?.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || !lightbox || lightbox.hidden || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
    }

    const { portfolioLightbox, ...pageState } = history.state ?? {};
    if (portfolioLightbox) {
        history.replaceState(pageState, "");
    }
    closeLightbox(false);
});

document.querySelectorAll("#projectLightbox .lightbox-dialog, #projectLightbox img, #projectLightbox .lightbox-caption, #projectLightbox .lightbox-gallery-grid, #projectLightbox .lightbox-close")
    .forEach(element => {
        element.addEventListener("click", event => event.stopPropagation());
    });

if (lightboxZoomOverlay) {
    lightboxZoomOverlay.addEventListener("click", () => {
        closeProjectImageZoom();
    });
}

if (lightboxZoomStage) {
    lightboxZoomStage.addEventListener("click", event => {
        event.stopPropagation();
    });
}

document.addEventListener("keydown", event => {
    if (!lightbox || lightbox.hidden) {
        return;
    }

    if (event.key === "Escape") {
        if (!lightboxZoomOverlay.hidden) {
            closeProjectImageZoom();
            return;
        }

        closeLightbox();
    }

    if (lightboxZoomOverlay?.hidden !== false) {
        return;
    }

    if (event.key === "ArrowRight") {
        openProjectImageZoom(currentProject.index + 1);
    }

    if (event.key === "ArrowLeft") {
        openProjectImageZoom(currentProject.index - 1);
    }
});

enableSwipe(lightboxZoomOverlay, () => openProjectImageZoom(currentProject.index + 1), () => openProjectImageZoom(currentProject.index - 1));

if (!usesSharedLayout) {
    window.addEventListener("scroll", onScrollHeader, { passive: true });
}
window.addEventListener("scroll", setActiveNavLink, { passive: true });
window.addEventListener("load", setActiveNavLink);
window.addEventListener("popstate", event => syncPortfolioLightboxWithHistory(event.state));

if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
        scheduleCarouselMeasure();
        updateHeroUnderlineTiming();
    });
}

loadProjectsFromDocument().catch(error => {
    console.error(error);
    if (viewport) {
        viewport.innerHTML = '<p class="carousel-status">Nao foi possivel carregar os projetos agora.</p>';
    }
    setCarouselControlsDisabled(true);
});

if (!usesSharedLayout) {
    onScrollHeader();
}
setActiveNavLink();

// Reveal the footer beneath the content using native scrolling.
function setupFooterReveal() {
    const footer = document.querySelector("body > footer");
    const content = document.querySelector(".site-content");
    if (!footer || !content || reducedMotion) return;

    function updateFooterSpace() {
        const footerHeight = Math.ceil(footer.getBoundingClientRect().height);
        const headerHeight = header?.getBoundingClientRect().height || 0;
        const fitsViewport = footerHeight + headerHeight + 32 < window.innerHeight;
        document.body.style.setProperty("--footer-reveal-height", `${footerHeight}px`);
        document.body.classList.toggle("footer-reveal", fitsViewport);
    }

    updateFooterSpace();
    const observer = new ResizeObserver(updateFooterSpace);
    observer.observe(footer);
    window.addEventListener("resize", updateFooterSpace);

    // Bring keyboard-focused footer links into view when still covered.
    footer.addEventListener("focusin", () => {
        if (document.body.classList.contains("footer-reveal")) {
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
        }
    });
}

if (!usesSharedLayout) {
    setupFooterReveal();
}

