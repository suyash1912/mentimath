(function () {
  const gsapInstance = window.gsap;
  if (!gsapInstance) {
    return;
  }

  const ScrollTrigger = window.ScrollTrigger;
  if (ScrollTrigger) {
    gsapInstance.registerPlugin(ScrollTrigger);
  }

  const q = (selector, scope = document) => scope.querySelector(selector);
  const qa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const isTouch = window.matchMedia("(hover: none)").matches;
  document.body.dataset.touch = isTouch ? "true" : "false";

  const state = {
    muted: localStorage.getItem("mentimath-muted") === "true",
  };

  const muteToggle = q("#mute-toggle");
  const overlay = q(".page-transition-overlay");
  const loader = q("#loading-screen");
  const loaderFill = q("#loading-progress-fill");
  const loaderWordmark = q("#loading-wordmark");
  const cursor = q("#cursor");
  const cursorGlow = q("#cursor-glow");

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioContext = null;

  function ensureAudioContext() {
    if (!AudioCtx || state.muted) {
      return null;
    }

    if (!audioContext) {
      audioContext = new AudioCtx();
    }

    if (audioContext.state === "suspended") {
      audioContext.resume().catch(() => undefined);
    }

    return audioContext;
  }

  function playCorrect() {
    const context = ensureAudioContext();
    if (!context) {
      return;
    }

    [523, 784].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.frequency.value = frequency;
      oscillator.type = "sine";
      gain.gain.setValueAtTime(0.15, context.currentTime + index * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + index * 0.12 + 0.3);
      oscillator.start(context.currentTime + index * 0.12);
      oscillator.stop(context.currentTime + index * 0.12 + 0.3);
    });
  }

  function playWrong() {
    const context = ensureAudioContext();
    if (!context) {
      return;
    }

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.setValueAtTime(300, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(150, context.currentTime + 0.25);
    oscillator.type = "sawtooth";
    gain.gain.setValueAtTime(0.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.25);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.25);
  }

  function vibrate(pattern) {
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  window.MentiMathEffects = {
    playCorrect,
    playWrong,
    vibrate,
    isMuted: () => state.muted,
  };

  function syncMuteToggle() {
    if (!muteToggle) {
      return;
    }

    muteToggle.classList.toggle("is-muted", state.muted);
  }

  syncMuteToggle();

  muteToggle?.addEventListener("click", () => {
    state.muted = !state.muted;
    localStorage.setItem("mentimath-muted", String(state.muted));
    syncMuteToggle();
    if (!state.muted) {
      ensureAudioContext();
      playCorrect();
    }
  });

  document.addEventListener(
    "pointerdown",
    () => {
      ensureAudioContext();
    },
    { once: true }
  );

  function setActiveLinks() {
    const path = window.location.pathname;
    const linkMap = [
      { test: path === "/", id: "nav-home", mobileId: "mobile-nav-home" },
      { test: path.startsWith("/playground"), id: "nav-playground", mobileId: "mobile-nav-playground" },
      { test: path.startsWith("/learn"), id: "nav-learn", mobileId: "mobile-nav-learn" },
    ];

    linkMap.forEach((entry) => {
      q(`#${entry.id}`)?.classList.toggle("active", entry.test);
      q(`#${entry.mobileId}`)?.classList.toggle("active", entry.test);
    });
  }

  setActiveLinks();

  function runLoader() {
    if (!loader || !loaderFill || !loaderWordmark) {
      return Promise.resolve();
    }

    const firstLoad = sessionStorage.getItem("mentimath-loader-seen") !== "true";
    sessionStorage.setItem("mentimath-loader-seen", "true");

    return new Promise((resolve) => {
      const duration = firstLoad ? 1.5 : 0.35;
      const tl = gsapInstance.timeline({
        onComplete: () => {
          gsapInstance.set(loader, { display: "none" });
          resolve();
        },
      });

      gsapInstance.set(loader, { display: "grid" });
      gsapInstance.set(loaderWordmark, { textContent: "Initializing cognitive engine" });
      tl.fromTo(
        loader,
        { autoAlpha: 1 },
        { autoAlpha: 1, duration: 0.01 }
      )
        .fromTo(loaderFill, { width: "0%" }, { width: "100%", duration, ease: "power2.inOut" }, 0)
        .to(loaderWordmark, { opacity: 0.65, duration: duration * 0.45 }, 0)
        .to(loader, { autoAlpha: 0, duration: 0.35, ease: "power2.inOut" }, `>-${firstLoad ? 0.05 : 0.12}`);
    });
  }

  function revealPageOverlay() {
    if (!overlay) {
      return;
    }

    gsapInstance.set(overlay, { scaleY: 1, transformOrigin: "top" });
    gsapInstance.to(overlay, {
      scaleY: 0,
      duration: 0.55,
      ease: "power3.inOut",
      transformOrigin: "top",
    });
  }

  function installPageTransitions() {
    qa('a[href^="/"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        const href = link.getAttribute("href");
        if (!href || href === window.location.pathname || link.target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }

        event.preventDefault();
        gsapInstance.to(overlay, {
          scaleY: 1,
          duration: 0.42,
          ease: "power3.inOut",
          transformOrigin: "bottom",
          onComplete: () => {
            window.location.href = href;
          },
        });
      });
    });
  }

  function installCursor() {
    if (isTouch || !cursor || !cursorGlow) {
      return;
    }

    gsapInstance.set([cursor, cursorGlow], { autoAlpha: 1 });
    const moveCursorX = gsapInstance.quickTo(cursor, "x", { duration: 0.12, ease: "power3.out" });
    const moveCursorY = gsapInstance.quickTo(cursor, "y", { duration: 0.12, ease: "power3.out" });
    const moveGlowX = gsapInstance.quickTo(cursorGlow, "x", { duration: 0.22, ease: "power3.out" });
    const moveGlowY = gsapInstance.quickTo(cursorGlow, "y", { duration: 0.22, ease: "power3.out" });

    window.addEventListener("mousemove", (event) => {
      moveCursorX(event.clientX);
      moveCursorY(event.clientY);
      moveGlowX(event.clientX);
      moveGlowY(event.clientY);
    });

    qa("a, button, input, .feature-card, .testi-card, .topic-chip, .option-btn, .learn-tab, .vt-btn, .ref-card").forEach((node) => {
      node.addEventListener("mouseenter", () => cursor.classList.add("is-hover"));
      node.addEventListener("mouseleave", () => cursor.classList.remove("is-hover"));
    });
  }

  function installMagneticButtons() {
    if (isTouch) {
      return;
    }

    qa(".btn-primary").forEach((button) => {
      button.addEventListener("mousemove", (event) => {
        const rect = button.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        gsapInstance.to(button, {
          x: x * 0.3,
          y: y * 0.3,
          duration: 0.25,
          ease: "power2.out",
        });
      });

      button.addEventListener("mouseleave", () => {
        gsapInstance.to(button, {
          x: 0,
          y: 0,
          duration: 0.8,
          ease: "elastic.out(1, 0.45)",
        });
      });
    });
  }

  function installDividerShimmers() {
    if (!ScrollTrigger) {
      return;
    }

    qa(".section-divider").forEach((divider) => {
      const shine = q(".divider-shine", divider);
      if (!shine) {
        return;
      }

      gsapInstance.fromTo(
        shine,
        { xPercent: -130 },
        {
          xPercent: 330,
          ease: "none",
          scrollTrigger: {
            trigger: divider,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.8,
          },
        }
      );
    });
  }

  function installCardTilt() {
    if (isTouch) {
      return;
    }

    qa(".feature-card, .testi-card").forEach((card) => {
      const shine = q(".card-shine", card);
      card.addEventListener("mousemove", (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(600px) rotateX(${-y * 14}deg) rotateY(${x * 14}deg) translateZ(8px)`;
        if (shine) {
          shine.style.background = `radial-gradient(circle at ${event.clientX - rect.left}px ${event.clientY - rect.top}px, rgba(255,255,255,0.12), transparent 60%)`;
        }
      });

      card.addEventListener("mouseenter", () => {
        if (shine) {
          shine.style.opacity = "1";
        }
      });

      card.addEventListener("mouseleave", () => {
        if (shine) {
          shine.style.opacity = "0";
        }
        gsapInstance.to(card, {
          rotationX: 0,
          rotationY: 0,
          x: 0,
          y: 0,
          duration: 0.6,
          ease: "elastic.out(1, 0.5)",
          clearProps: "transform",
        });
      });
    });
  }

  function animateCount(element) {
    const target = Number(element.dataset.target || 0);
    const suffix = element.dataset.suffix || "";
    const stateObj = { value: 0 };
    gsapInstance.to(stateObj, {
      value: target,
      duration: 1.4,
      ease: "power2.out",
      onUpdate: () => {
        const rounded = Math.floor(stateObj.value);
        element.textContent = `${rounded.toLocaleString("en-IN")}${suffix}`;
      },
      scrollTrigger: {
        trigger: element,
        start: "top 80%",
        once: true,
      },
    });
  }

  function installLandingAnimations() {
    if (document.body.dataset.page !== "landing") {
      return;
    }

    const heroTimeline = gsapInstance.timeline({ delay: 0.3 });
    heroTimeline
      .from(".hero-eyebrow", { opacity: 0, y: 30, duration: 0.6, ease: "power3.out" })
      .from(".hero-title .line-1", { opacity: 0, y: 60, duration: 0.8, ease: "power4.out" }, "-=0.2")
      .from(".hero-title .line-2", { opacity: 0, y: 60, skewX: -5, duration: 0.8, ease: "power4.out" }, "-=0.5")
      .from(".hero-sub", { opacity: 0, y: 30, duration: 0.6, ease: "power3.out" }, "-=0.3")
      .from(".hero-actions .btn", { opacity: 0, y: 20, stagger: 0.12, duration: 0.5, ease: "back.out(1.7)" }, "-=0.2");

    qa(".stat-num[data-target]").forEach(animateCount);

    if (ScrollTrigger) {
      gsapInstance.from(".stat-card", {
        scrollTrigger: { trigger: ".stats-grid", start: "top 75%" },
        opacity: 0,
        y: 28,
        stagger: 0.1,
        duration: 0.6,
        ease: "power3.out",
      });

      gsapInstance.from(".feature-card", {
        scrollTrigger: { trigger: ".features-grid", start: "top 75%" },
        rotationY: 90,
        opacity: 0,
        stagger: 0.1,
        duration: 0.7,
        ease: "back.out(1.4)",
      });

      const connector = q("#steps-connector");
      if (connector) {
        const length = connector.getTotalLength();
        gsapInstance.set(connector, { strokeDasharray: length, strokeDashoffset: length });
        gsapInstance.to(connector, {
          strokeDashoffset: 0,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".steps-shell",
            start: "top 70%",
            end: "bottom 45%",
            scrub: 0.8,
          },
        });
      }

      qa(".step-number").forEach((step) => {
        gsapInstance.from(step, {
          scale: 0.7,
          opacity: 0,
          duration: 0.55,
          ease: "back.out(1.8)",
          scrollTrigger: {
            trigger: step,
            start: "top 80%",
          },
        });
      });

      qa(".testi-card").forEach((card, index) => {
        gsapInstance.from(card, {
          x: index % 2 === 0 ? -60 : 60,
          rotate: index % 2 === 0 ? -3 : 3,
          opacity: 0,
          duration: 0.7,
          ease: "power3.out",
          scrollTrigger: {
            trigger: card,
            start: "top 82%",
          },
        });
      });

      gsapInstance.from(".topic-chip", {
        scrollTrigger: { trigger: ".topics-grid", start: "top 75%" },
        opacity: 0,
        y: 18,
        scale: 0.85,
        stagger: 0.05,
        duration: 0.6,
        ease: "back.out(1.8)",
      });
    }
  }

  function installTopicChipHover() {
    qa(".topic-chip").forEach((chip) => {
      chip.addEventListener("mouseenter", () => {
        gsapInstance.to(chip, { y: -4, scale: 1.02, duration: 0.2, ease: "power2.out" });
      });
      chip.addEventListener("mouseleave", () => {
        gsapInstance.to(chip, { y: 0, scale: 1, duration: 0.3, ease: "power2.out" });
      });
    });
  }

  function installSmoothAnchors() {
    qa('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (event) => {
        const target = q(anchor.getAttribute("href"));
        if (!target) {
          return;
        }
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  Promise.resolve()
    .then(runLoader)
    .then(() => {
      revealPageOverlay();
      installPageTransitions();
      installCursor();
      installMagneticButtons();
      installDividerShimmers();
      installCardTilt();
      installLandingAnimations();
      installTopicChipHover();
      installSmoothAnchors();
    });
})();
