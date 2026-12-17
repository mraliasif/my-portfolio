/* Shared behaviour for every CFA companion page:
   - one dark/light setting (light unless the reader picks dark) remembered
     across the home page and all four books
   - a reading-progress line at the top of the page
   - entry animations (switched off when the reader prefers reduced motion)
   - a cursor spotlight on the book and topic cards
   Loaded in <head> so the saved theme applies before the page first paints. */
(function () {
  "use strict";

  var KEY = "cfa1site:theme";
  var PAPER = { light: "#f7f4ec", dark: "#0a0b0d" };
  var root = document.documentElement;
  var reduce =
    !!window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- theme ---------- */
  function saved() {
    try {
      var value = JSON.parse(localStorage.getItem(KEY));
      return value === "dark" || value === "light" ? value : null;
    } catch (e) {
      return null;
    }
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", PAPER[theme]);
  }

  function toggle() {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {
      /* private mode: the choice still applies to this page */
    }
    if (!reduce && document.startViewTransition) {
      document.startViewTransition(function () {
        apply(next);
      });
    } else {
      apply(next);
    }
  }

  apply(saved() || "light");
  if (!reduce) root.classList.add("enter-on");

  /* The toggle sits in the sidebar on wide screens and in the top bar on
     phones; the top bar is redrawn on every navigation, so listen here. */
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (target && target.closest && target.closest("#theme, .themebtn")) {
      toggle();
    }
  });

  /* keep other open tabs in step */
  window.addEventListener("storage", function (event) {
    if (event.key === KEY) apply(saved() || "light");
  });

  /* ---------- cursor spotlight on cards (mouse and pen only) ---------- */
  if (
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches
  ) {
    var spotFrame = 0;
    var spotEvent = null;
    document.addEventListener(
      "pointermove",
      function (event) {
        spotEvent = event;
        if (spotFrame) return;
        spotFrame = window.requestAnimationFrame(function () {
          spotFrame = 0;
          var target = spotEvent && spotEvent.target;
          var card = target && target.closest && target.closest(".book, .tcard");
          if (!card) return;
          var box = card.getBoundingClientRect();
          card.style.setProperty("--mx", spotEvent.clientX - box.left + "px");
          card.style.setProperty("--my", spotEvent.clientY - box.top + "px");
        });
      },
      { passive: true }
    );
  }

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  ready(function () {
    apply(root.getAttribute("data-theme") || "light");

    /* ---------- reading-progress line ---------- */
    var bar = document.createElement("div");
    bar.className = "cfa-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    var queued = false;
    function paint() {
      queued = false;
      var max = root.scrollHeight - window.innerHeight;
      var done = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + done + ")";
    }
    function schedule() {
      if (!queued) {
        queued = true;
        window.requestAnimationFrame(paint);
      }
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    paint();

    /* ---------- home page: sections rise in as they scroll into view ---------- */
    var blocks = document.querySelectorAll(".wrap > section, .wrap > footer");
    if (blocks.length && !reduce && "IntersectionObserver" in window) {
      root.classList.add("rv-on");
      var seen = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("in");
              seen.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -60px 0px" }
      );
      blocks.forEach(function (block) {
        block.classList.add("rv");
        seen.observe(block);
      });
    }

    /* ---------- book pages: animate new content, but not a redraw that only
       flips "mark done" or "show all" on the reading already on screen ---------- */
    var main = document.getElementById("main");
    if (main && "MutationObserver" in window) {
      var quiet = false;
      document.addEventListener(
        "click",
        function (event) {
          var target = event.target;
          if (target && target.closest && target.closest("#markdone, #toggleall")) {
            quiet = true;
            root.classList.remove("enter-on");
          }
        },
        true
      );
      new MutationObserver(function () {
        if (quiet) quiet = false;
        else if (!reduce) root.classList.add("enter-on");
        schedule();
      }).observe(main, { childList: true });
    }
  });
})();
