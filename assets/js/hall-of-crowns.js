/* Hall of Crowns lightbox: opens the larger photo, arrows/swipe/keys to browse. */
(function () {
  "use strict";
  var grid = document.querySelector("[data-hoc-grid]");
  var box = document.querySelector(".hoc-lightbox");
  if (!grid || !box) return;
  var tiles = Array.prototype.slice.call(grid.querySelectorAll(".hoc-tile"));
  var img = box.querySelector(".hoc-stage img");
  var counter = box.querySelector(".hoc-counter");
  var closeBtn = box.querySelector(".hoc-close");
  var prevBtn = box.querySelector(".prev");
  var nextBtn = box.querySelector(".next");
  var cur = -1, lastFocus = null, startX = null;

  function preload(i) {
    if (i < 0 || i >= tiles.length) return;
    var p = new Image();
    p.src = tiles[i].getAttribute("href");
  }
  function show(i) {
    cur = (i + tiles.length) % tiles.length;
    var t = tiles[cur];
    img.classList.add("is-loading");
    img.onload = function () { img.classList.remove("is-loading"); };
    img.width = +t.dataset.w; img.height = +t.dataset.h;
    img.src = t.getAttribute("href");
    img.alt = t.querySelector("img").alt;
    counter.textContent = "Hat " + (cur + 1) + " of " + tiles.length;
    preload(cur + 1); preload(cur - 1);
  }
  function open(i) {
    lastFocus = document.activeElement;
    box.hidden = false;
    box.classList.add("is-open");
    box.setAttribute("aria-hidden", "false");
    document.body.classList.add("hoc-open");
    show(i);
    closeBtn.focus();
  }
  function close() {
    box.classList.remove("is-open");
    box.hidden = true;
    box.setAttribute("aria-hidden", "true");
    document.body.classList.remove("hoc-open");
    img.removeAttribute("src");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    cur = -1;
  }
  grid.addEventListener("click", function (e) {
    var a = e.target.closest(".hoc-tile");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(+a.dataset.i);
  });
  closeBtn.addEventListener("click", close);
  prevBtn.addEventListener("click", function () { show(cur - 1); });
  nextBtn.addEventListener("click", function () { show(cur + 1); });
  box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("hoc-stage")) close(); });
  document.addEventListener("keydown", function (e) {
    if (cur < 0) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") show(cur - 1);
    else if (e.key === "ArrowRight") show(cur + 1);
    else if (e.key === "Tab") {
      var f = box.querySelectorAll("button, a[href]");
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  box.addEventListener("touchstart", function (e) { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX; startX = null;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
