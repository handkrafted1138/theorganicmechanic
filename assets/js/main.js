(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;

  const header = document.querySelector(".site-header");
  const onScrollHeader = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 12);
  };
  onScrollHeader();
  window.addEventListener("scroll", onScrollHeader, { passive: true });

  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = document.body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => {
        document.body.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      })
    );
  }

  if (!reduce && fine) {
    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);
    let x = 0, y = 0, cx = 0, cy = 0, on = false;
    window.addEventListener("pointermove", (e) => {
      x = e.clientX; y = e.clientY;
      if (!on) { on = true; glow.classList.add("is-on"); }
    }, { passive: true });
    window.addEventListener("pointerleave", () => { on = false; glow.classList.remove("is-on"); });
    const tick = () => {
      cx += (x - cx) * 0.16;
      cy += (y - cy) * 0.16;
      glow.style.transform = `translate(calc(${cx}px - 50%), calc(${cy}px - 50%))`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* Hero parallax + slideshow */
  const hero = document.querySelector(".hero");
  // Hero slideshow is owned by /assets/js/hero.js when data-hero-slideshow is present.
  if (hero && !hero.hasAttribute("data-hero-slideshow")) {
    const hydrate = () => {
      hero.querySelectorAll(".hero-slide template").forEach((tpl) => {
        tpl.parentNode.appendChild(tpl.content.cloneNode(true));
        tpl.remove();
      });
    };
    if (document.readyState === "complete") hydrate();
    else window.addEventListener("load", hydrate);

    const slides = [...hero.querySelectorAll(".hero-slide")];
    const dots = [...hero.querySelectorAll(".hero-dots button")];
    let i = 0, timer;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, idx) => s.classList.toggle("is-active", idx === i));
      dots.forEach((d, idx) => d.setAttribute("aria-current", idx === i ? "true" : "false"));
    };
    const start = () => {
      if (reduce || slides.length < 2) return;
      stop();
      timer = setInterval(() => show(i + 1), 6500);
    };
    const stop = () => { if (timer) clearInterval(timer); };
    dots.forEach((d, idx) => d.addEventListener("click", () => { show(idx); start(); }));
    hero.addEventListener("mouseenter", stop);
    hero.addEventListener("mouseleave", start);
    start();

    if (!reduce) {
      const imgs = hero.querySelectorAll(".hero-slide img");
      const onScroll = () => {
        const rect = hero.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)));
        imgs.forEach((img) => { img.style.transform = `scale(1.08) translateY(${p * 8}%)`; });
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }
  }

  /* Gallery + lightbox (one or many galleries per page) */
  document.querySelectorAll("[data-gallery]").forEach((gallery) => {
    const mainImg = gallery.querySelector("[data-gallery-main] img");
    const mainPic = gallery.querySelector("[data-gallery-main] picture");
    const thumbs = [...gallery.querySelectorAll("[data-thumb]")];
    const sources = thumbs.map((t) => ({
      full: t.getAttribute("data-full"),
      alt: t.getAttribute("data-alt") || "",
      webp: t.getAttribute("data-webp") || "",
      avif: t.getAttribute("data-avif") || "",
      src: t.querySelector("img")?.getAttribute("src") || "",
    }));
    let idx = 0;

    const applyMain = (n) => {
      idx = n;
      const s = sources[n];
      if (!s || !mainImg) return;
      mainImg.src = s.src;
      mainImg.alt = s.alt;
      thumbs.forEach((t, i) => t.setAttribute("aria-current", i === n ? "true" : "false"));
      if (mainPic) {
        const av = mainPic.querySelector('source[type="image/avif"]');
        const wp = mainPic.querySelector('source[type="image/webp"]');
        if (av && s.avif) av.srcset = s.avif;
        if (wp && s.webp) wp.srcset = s.webp;
      }
    };
    thumbs.forEach((t, n) => t.addEventListener("click", () => applyMain(n)));

    const lb = gallery.querySelector(".lightbox") || document.querySelector(".lightbox");
    const lbImg = lb?.querySelector("img");
    const open = (n) => {
      if (!lb || !lbImg) return;
      idx = n;
      lbImg.src = sources[n].full || sources[n].src;
      lbImg.alt = sources[n].alt;
      lb.classList.add("is-open");
      lb.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      lb.querySelector(".lightbox-close")?.focus();
    };
    const close = () => {
      lb?.classList.remove("is-open");
      lb?.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };
    gallery.querySelector("[data-gallery-main]")?.addEventListener("click", () => open(idx));
    lb?.querySelector(".lightbox-close")?.addEventListener("click", close);
    lb?.querySelector(".prev")?.addEventListener("click", () => open((idx - 1 + sources.length) % sources.length));
    lb?.querySelector(".next")?.addEventListener("click", () => open((idx + 1) % sources.length));
    lb?.addEventListener("click", (e) => { if (e.target === lb) close(); });
    window.addEventListener("keydown", (e) => {
      if (!lb?.classList.contains("is-open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") open((idx - 1 + sources.length) % sources.length);
      if (e.key === "ArrowRight") open((idx + 1) % sources.length);
    });
  });

  /* Contact form → mailto */
  const form = document.querySelector("[data-mailto-form]");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const name = (data.get("name") || "").toString().trim();
      const email = (data.get("email") || "").toString().trim();
      const topic = (data.get("topic") || "Inquiry").toString();
      const message = (data.get("message") || "").toString().trim();
      const subject = encodeURIComponent(`${topic} — ${name || "website inquiry"}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
      window.location.href = `mailto:theorganicmechanicshop@gmail.com?subject=${subject}&body=${body}`;
    });
  }



  /* Cyber Monday 2026 — honor-system share-to-unlock (expires 2026-11-30 23:59:59 ET).
     After the sale, delete this block, the unlock calls in the share handlers below,
     and the matching .cm-banner / .cm-modal CSS in assets/css/style.css. */
  const CM_EXPIRES = Date.parse("2026-11-30T23:59:59-05:00");
  const CM_KEY = "om.cm2026.unlocked";
  const cmNow = () => (typeof window.__omNow === "number" ? window.__omNow : Date.now());
  const cmIsLive = () => cmNow() <= CM_EXPIRES;
  const cmCode = () => atob("R0lWRUxPVkVHRVRMT1ZF");
  const SHARE_ICON = '<svg class="share-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5 7.8 7.7a1 1 0 0 0 1.4 1.4L11 7.3V15a1 1 0 1 0 2 0V7.3l1.8 1.8a1 1 0 1 0 1.4-1.4L12 3.5z"/><path d="M6 13.5a1 1 0 0 0-1 1V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3.5a1 1 0 1 0-2 0V18H7v-3.5a1 1 0 0 0-1-1z"/></svg>';

  let cmBanner = null;
  let cmModal = null;
  let cmReturnFocus = null;
  let cmLive = cmIsLive();

  const cmReadUnlocked = () => {
    try { return localStorage.getItem(CM_KEY) === "1"; } catch (_) { return false; }
  };
  const cmWriteUnlocked = () => {
    try { localStorage.setItem(CM_KEY, "1"); } catch (_) { /* private mode */ }
  };

  const cmSetBannerHeight = () => {
    const h = cmBanner && cmBanner.isConnected ? cmBanner.getBoundingClientRect().height : 0;
    document.documentElement.style.setProperty("--cm-banner-h", `${h}px`);
  };

  const cmFillCodes = () => {
    const code = cmCode();
    document.querySelectorAll(".cm-code").forEach((el) => { el.textContent = code; });
  };

  const cmSyncBanner = () => {
    if (!cmBanner) return;
    const unlocked = cmReadUnlocked();
    const lockedMsg = cmBanner.querySelector(".cm-locked-msg");
    const unlockedMsg = cmBanner.querySelector(".cm-unlocked-msg");
    const shareBtn = cmBanner.querySelector(".cm-banner-share");
    const copyBtn = cmBanner.querySelector(".cm-banner-copy");
    if (lockedMsg) lockedMsg.hidden = unlocked;
    if (unlockedMsg) unlockedMsg.hidden = !unlocked;
    if (shareBtn) shareBtn.hidden = unlocked;
    if (copyBtn) copyBtn.hidden = !unlocked;
    if (unlocked) cmFillCodes();
    requestAnimationFrame(cmSetBannerHeight);
  };

  const cmCloseModal = () => {
    if (!cmModal || cmModal.hidden) return;
    cmModal.hidden = true;
    document.body.classList.remove("cm-modal-open");
    cmReturnFocus?.focus?.();
    cmReturnFocus = null;
  };

  const cmShowModal = () => {
    if (!cmModal || !cmLive) return;
    cmFillCodes();
    cmModal.hidden = false;
    document.body.classList.add("cm-modal-open");
    cmModal.querySelector(".cm-copy")?.focus();
  };

  const cmCopyCode = async (btn) => {
    const ok = await copyLink(cmCode());
    if (btn) {
      const prev = btn.dataset.label || btn.textContent;
      btn.dataset.label = prev;
      btn.textContent = ok ? "Copied!" : "Copy failed";
      window.setTimeout(() => { btn.textContent = btn.dataset.label; }, 2000);
    }
    return ok;
  };

  const cmTeardown = () => {
    cmLive = false;
    cmCloseModal();
    cmModal?.remove();
    cmBanner?.remove();
    cmModal = null;
    cmBanner = null;
    document.body.classList.remove("has-cm-banner", "cm-modal-open");
    document.documentElement.style.setProperty("--cm-banner-h", "0px");
  };

  const onShareSuccess = () => {
    if (!cmLive || !cmIsLive()) return;
    cmWriteUnlocked();
    cmSyncBanner();
    cmShowModal();
  };

  const cmInit = () => {
    if (!cmIsLive()) return;
    cmLive = true;
    document.body.classList.add("has-cm-banner");

    const banner = document.createElement("div");
    banner.className = "cm-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Cyber Monday offer");
    banner.innerHTML = `
      <div class="cm-banner-inner">
        <p class="cm-banner-msg">
          <span class="cm-kicker">Cyber Monday</span><span class="cm-sep" aria-hidden="true">•</span><span class="cm-off">50% off everything</span><span class="cm-sep" aria-hidden="true">•</span><span class="cm-locked-msg">Share any piece to unlock your code</span><span class="cm-unlocked-msg" hidden>Your code: <strong class="cm-code"></strong></span>
        </p>
        <button type="button" class="cm-banner-share" data-share data-share-url="https://theorganicmechanic.shop/" data-share-title="the Organic Mechanic — Hand Krafted Art" data-share-image="https://theorganicmechanic.shop/assets/images/brand/og-default.jpg" aria-label="Share the shop to unlock your Cyber Monday code">${SHARE_ICON}<span>Share to unlock</span></button>
        <button type="button" class="cm-banner-copy" hidden>Copy code</button>
      </div>`;
    const header = document.querySelector(".site-header");
    const skip = document.querySelector("a.skip");
    if (header) header.insertAdjacentElement("beforebegin", banner);
    else if (skip) skip.insertAdjacentElement("afterend", banner);
    else document.body.prepend(banner);
    cmBanner = banner;

    const modal = document.createElement("div");
    modal.className = "cm-modal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "cm-modal-title");
    modal.innerHTML = `
      <div class="cm-modal-card">
        <button type="button" class="cm-modal-close" aria-label="Close">×</button>
        <h2 id="cm-modal-title">Thanks for sharing the luv!</h2>
        <p>Your code: <strong class="cm-code"></strong> — 50% off your entire order, today only</p>
        <button type="button" class="btn btn-gold cm-copy">Copy code</button>
      </div>`;
    document.body.appendChild(modal);
    cmModal = modal;

    banner.querySelector(".cm-banner-copy").addEventListener("click", (e) => {
      cmCopyCode(e.currentTarget);
    });
    modal.querySelector(".cm-copy").addEventListener("click", (e) => {
      cmCopyCode(e.currentTarget);
    });
    modal.querySelector(".cm-modal-close").addEventListener("click", cmCloseModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) cmCloseModal();
    });

    cmSyncBanner();
    cmSetBannerHeight();
    window.addEventListener("resize", cmSetBannerHeight);

    const remain = CM_EXPIRES - Date.now();
    if (remain > 0 && remain < 48 * 60 * 60 * 1000) {
      window.setTimeout(() => { if (!cmIsLive()) cmTeardown(); }, remain + 50);
    }
  };

  cmInit();

  /* Share: Web Share API on supporting devices; clipboard + menu otherwise */
  const shareMenu = document.createElement("div");
  shareMenu.className = "share-menu";
  shareMenu.hidden = true;
  shareMenu.setAttribute("role", "menu");
  shareMenu.setAttribute("aria-label", "Share this piece");
  shareMenu.innerHTML = `
    <p class="share-copied" hidden>Link copied</p>
    <button type="button" role="menuitem" data-share-copy>Copy link</button>
    <a role="menuitem" data-share-net="facebook" target="_blank" rel="noopener noreferrer">Facebook</a>
    <a role="menuitem" data-share-net="pinterest" target="_blank" rel="noopener noreferrer">Pinterest</a>
    <a role="menuitem" data-share-net="x" target="_blank" rel="noopener noreferrer">X</a>
    <a role="menuitem" data-share-net="email">Email</a>
  `;
  document.body.appendChild(shareMenu);
  const copiedNote = shareMenu.querySelector(".share-copied");
  let shareTrigger = null;
  let copiedTimer = 0;
  let shareScrollY = 0;
  let shareOpenedAt = 0;

  const closeShareMenu = () => {
    shareMenu.hidden = true;
    if (shareTrigger) shareTrigger.setAttribute("aria-expanded", "false");
    shareTrigger = null;
  };

  const positionMenu = (btn) => {
    const rect = btn.getBoundingClientRect();
    const menuW = 184;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(8, rect.right - menuW), vw - menuW - 8);
    shareMenu.style.left = `${left}px`;
    shareMenu.style.top = `${rect.bottom + 8}px`;
    shareMenu.hidden = false;
    const mh = shareMenu.getBoundingClientRect().height;
    if (rect.bottom + mh + 16 > vh && rect.top > mh + 16) {
      shareMenu.style.top = `${rect.top - mh - 8}px`;
    }
  };

  const copyLink = async (url) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        return true;
      }
    } catch (_) { /* fall through */ }
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  };

  const showCopied = () => {
    copiedNote.hidden = false;
    clearTimeout(copiedTimer);
    copiedTimer = window.setTimeout(() => { copiedNote.hidden = true; }, 2200);
  };

  const openShareMenu = async (btn, { url, title, image, copied }) => {
    shareTrigger = btn;
    btn.setAttribute("aria-expanded", "true");
    const encodedUrl = encodeURIComponent(url);
    const encodedTitle = encodeURIComponent(title);
    const encodedImg = encodeURIComponent(image || "");
    shareMenu.querySelector('[data-share-net="facebook"]').href =
      `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    const pin = `https://www.pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedTitle}` +
      (image ? `&media=${encodedImg}` : "");
    shareMenu.querySelector('[data-share-net="pinterest"]').href = pin;
    shareMenu.querySelector('[data-share-net="x"]').href =
      `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`;
    shareMenu.querySelector('[data-share-net="email"]').href =
      `mailto:?subject=${encodedTitle}&body=${encodedTitle}%0A%0A${encodedUrl}`;
    copiedNote.hidden = !copied;
    shareScrollY = window.scrollY;
    shareOpenedAt = Date.now();
    positionMenu(btn);
    if (copied) showCopied();
    shareMenu.querySelector("[data-share-copy]")?.focus();
    shareScrollY = window.scrollY;
  };

  const payloadFrom = (btn) => ({
    url: btn.getAttribute("data-share-url") || "",
    title: btn.getAttribute("data-share-title") || document.title,
    image: btn.getAttribute("data-share-image") || "",
  });

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-share]");
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      const data = payloadFrom(btn);
      if (!data.url) return;
      if (shareTrigger === btn && !shareMenu.hidden) {
        closeShareMenu();
        return;
      }
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: data.title, text: data.title, url: data.url });
          closeShareMenu();
          cmReturnFocus = btn;
          onShareSuccess();
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      const copied = await copyLink(data.url);
      openShareMenu(btn, { ...data, copied });
      return;
    }
    if (!shareMenu.hidden && !shareMenu.contains(e.target) && Date.now() - shareOpenedAt > 200) closeShareMenu();
  });

  shareMenu.querySelector("[data-share-copy]").addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!shareTrigger) return;
    const { url } = payloadFrom(shareTrigger);
    if (await copyLink(url)) showCopied();
    cmReturnFocus = shareTrigger;
    onShareSuccess();
  });

  shareMenu.querySelectorAll("[data-share-net]").forEach((a) => {
    a.addEventListener("click", () => {
      // Let the navigation happen, then close.
      cmReturnFocus = shareTrigger;
      setTimeout(closeShareMenu, 0);
      onShareSuccess();
    });
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && cmModal && !cmModal.hidden) {
      e.preventDefault();
      cmCloseModal();
      return;
    }
    if (e.key === "Escape" && !shareMenu.hidden) {
      const trigger = shareTrigger;
      closeShareMenu();
      trigger?.focus();
    }
  });
  window.addEventListener("scroll", () => {
    if (shareMenu.hidden) return;
    if (Date.now() - shareOpenedAt < 200) return;
    if (Math.abs(window.scrollY - shareScrollY) < 12) return;
    closeShareMenu();
  }, { passive: true });
  window.addEventListener("resize", () => { if (!shareMenu.hidden) closeShareMenu(); });
})();

/* ===== Optional photo slots: show a <figure data-optional-photo> only if the photo file exists ===== */
(function () {
  document.querySelectorAll("[data-optional-photo]").forEach((fig) => {
    const src = fig.getAttribute("data-optional-photo");
    const probe = new Image();
    probe.onload = () => {
      const img = document.createElement("img");
      img.src = src;
      img.alt = fig.getAttribute("data-alt") || "";
      img.width = probe.naturalWidth;
      img.height = probe.naturalHeight;
      img.loading = "lazy";
      img.decoding = "async";
      fig.insertBefore(img, fig.firstChild);
      fig.hidden = false;
    };
    probe.src = src;
  });
})();

/* ===== Live Painting Bookings form =====
   Delivery: by default the form composes an email to the studio (mailto) from the visitor's own
   email app, which needs no account or backend. To deliver straight to the inbox instead, set
   data-endpoint on the <form> to a FormSubmit AJAX URL once its one-time activation email has been
   confirmed (see README "Live painting bookings form"). If the endpoint fails, it falls back to mailto. */
(function () {
  const form = document.querySelector("[data-booking-form]");
  if (!form) return;
  const TO = form.getAttribute("data-to") || "theorganicmechanicshop@gmail.com";
  const endpoint = (form.getAttribute("data-endpoint") || "").trim();
  const status = document.getElementById("codex-status");
  const button = form.querySelector("[data-send]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FIELDS = [
    ["name", "Your name"],
    ["event_name", "Event name"],
    ["event_date", "Date of event"],
    ["event_place", "Place of event (venue + city)"],
    ["event_length", "How long the event runs"],
    ["painting_time", "How long the artist is on deck (live painting time)"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["notes", "Anything else"],
  ];
  const say = (html) => { status.innerHTML = html; status.hidden = false; status.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }); };
  const openMail = (url) => { const a = document.createElement("a"); a.href = url; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const data = new FormData(form);
    if ((data.get("_honey") || "").toString() !== "") return; // spam trap
    const val = (k) => (data.get(k) || "").toString().trim();
    const lines = FIELDS.map(([k, label]) => `${label}: ${val(k) || "(not given)"}`);
    const subject = `Live painting booking request: ${val("event_name")} (${val("event_date")})`;
    const body = `${lines.join("\n")}\n\nSent from theorganicmechanic.shop/live-painting/`;
    form.classList.add("is-signing");
    button.disabled = true;
    await new Promise((r) => setTimeout(r, reduceMotion ? 0 : 850));

    const viaMail = () => {
      openMail(`mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
      say(`Your email app should now open with your request filled in. <strong>Press Send there to finish.</strong> Nothing is sent until you do. If nothing opened, email <a href="mailto:${TO}">${TO}</a> with the same details.`);
    };
    if (endpoint) {
      try {
        const payload = { _subject: subject, _replyto: val("email"), _captcha: "false", _template: "table" };
        FIELDS.forEach(([k, label]) => { payload[label] = val(k) || "(not given)"; });
        const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error("bad status " + res.status);
        say("<strong>Your request is signed and sent.</strong> William will reply by email to talk through the details.");
        form.reset();
      } catch (err) { viaMail(); }
    } else {
      viaMail();
    }
    form.classList.remove("is-signing");
    button.disabled = false;
  });
})();
