(function () {
  const $ = (id) => document.getElementById(id);
  const gsapInstance = window.gsap;
  const isTouch = window.matchMedia("(hover: none)").matches;

  const elements = {
    activeTopicTitle: $("active-topic-title"),
    activeViewLabel: $("active-view-label"),
    searchInput: $("search-input"),
    viewGrid: $("view-grid"),
    viewFlash: $("view-flash"),
    flashView: $("flashcard-view"),
    gridStage: $("grid-stage"),
    flashcard: $("flashcard"),
    flashcardInner: document.querySelector(".flashcard-inner"),
    flashQuestion: $("fc-question"),
    flashQuestionBack: $("fc-q-back"),
    flashAnswer: $("fc-answer"),
    flashProgress: $("fc-progress"),
    flashPrev: $("fc-prev"),
    flashNext: $("fc-next"),
    masteryText: $("mastery-text"),
    masteryRingFill: $("mastery-ring-fill"),
  };

  if (!elements.searchInput) {
    return;
  }

  const topicTitles = {
    tables: "Tables",
    squares: "Squares",
    cubes: "Cubes",
    sqrt: "Square Roots",
    cbrt: "Cube Roots",
  };

  const endpointMap = {
    tables: "/api/learn/tables",
    squares: "/api/learn/squares",
    cubes: "/api/learn/cubes",
    sqrt: "/api/learn/square_roots",
    cbrt: "/api/learn/cube_roots",
  };

  const containerMap = {
    tables: "table-display",
    squares: "squares-grid",
    cubes: "cubes-grid",
    sqrt: "sqrt-grid",
    cbrt: "cbrt-grid",
  };

  const MASTERY_RADIUS = 30;
  const MASTERY_CIRCUMFERENCE = Math.PI * 2 * MASTERY_RADIUS;

  const state = {
    activeTab: "tables",
    activeTable: 2,
    viewMode: "grid",
    flashData: [],
    flashIndex: 0,
    flashFlipped: false,
    data: {},
    seenCards: new Set(),
    swipeStart: null,
    swiped: false,
  };

  function updateHeader() {
    elements.activeTopicTitle.textContent = topicTitles[state.activeTab];
    elements.activeViewLabel.textContent = state.viewMode === "grid" ? "Grid" : "Flashcards";
  }

  function resetMastery() {
    state.seenCards = new Set();
    updateMastery();
  }

  function updateMastery() {
    elements.masteryRingFill.style.strokeDasharray = String(MASTERY_CIRCUMFERENCE);
    const total = Math.max(state.flashData.length, 1);
    const ratio = state.flashData.length === 0 ? 0 : state.seenCards.size / total;
    elements.masteryRingFill.style.strokeDashoffset = String(MASTERY_CIRCUMFERENCE * (1 - ratio));
    elements.masteryText.textContent = `${Math.round(ratio * 100)}%`;
  }

  function setActiveTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".learn-tab").forEach((button) => {
      button.classList.toggle("active", button.dataset.tab === tab);
    });

    document.querySelectorAll(".tab-content").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== `tab-${tab}`);
    });

    updateHeader();
    loadTab(tab);
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    const isGrid = mode === "grid";
    elements.viewGrid.classList.toggle("active", isGrid);
    elements.viewFlash.classList.toggle("active", !isGrid);
    elements.gridStage.classList.toggle("hidden", !isGrid);
    elements.flashView.classList.toggle("hidden", isGrid);
    updateHeader();

    if (!isGrid) {
      buildFlashData();
      renderFlashcard();
    } else {
      applySearchFilter(elements.searchInput.value.trim().toLowerCase());
    }
  }

  function showSkeleton(tab) {
    const container = $(containerMap[tab]);
    if (!container) {
      return;
    }

    container.innerHTML = Array.from({ length: 12 }, () => '<div class="skeleton-row"></div>').join("");
  }

  async function loadTab(tab) {
    if (state.data[tab]) {
      renderTab(tab, state.data[tab]);
      return;
    }

    showSkeleton(tab);

    try {
      const response = await fetch(endpointMap[tab]);
      const payload = await response.json();
      state.data[tab] = payload;
      renderTab(tab, payload);
    } catch (error) {
      const container = $(containerMap[tab]);
      if (container) {
        container.innerHTML = '<div class="review-empty">Could not load this reference set right now.</div>';
      }
    }
  }

  function applyMagnitudeGlow(card, value) {
    const magnitude = Number(value);
    const glow = magnitude > 500 ? "rgba(245,158,11,0.18)" : magnitude > 100 ? "rgba(6,182,212,0.16)" : "rgba(139,92,246,0.16)";
    card.style.boxShadow = `0 18px 34px ${glow}`;
    card.addEventListener("mouseleave", () => {
      card.style.boxShadow = "";
    }, { once: true });
  }

  function renderReferenceCards(containerId, data, mapper) {
    const container = $(containerId);
    container.innerHTML = data
      .map((item) => {
        const card = mapper(item);
        return `
          <div class="ref-card" data-formula="${card.formula}">
            <span class="rc-n">${card.prompt}</span>
            <span class="rc-val">${card.value}</span>
            <span class="rc-label">${card.label}</span>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll(".ref-card").forEach((card, index) => {
      const value = data[index]?.square ?? data[index]?.cube ?? data[index]?.root ?? data[index]?.result ?? 0;
      card.addEventListener("mouseenter", () => applyMagnitudeGlow(card, value));
    });
  }

  function animateRows(selector) {
    const rows = Array.from(document.querySelectorAll(selector));
    if (rows.length === 0) {
      return;
    }

    if (gsapInstance) {
      gsapInstance.fromTo(
        rows,
        { opacity: 0, x: 24 },
        { opacity: 1, x: 0, stagger: 0.03, duration: 0.28, ease: "power2.out" }
      );
    }
  }

  function displayTable(table, data) {
    const display = $("table-display");
    const rows = data[table] || [];
    const nextMarkup = rows
      .map((row) => {
        return `
          <div class="table-row">
            <span class="tr-expr">${table} x ${row.mult}</span>
            <span class="tr-result">${row.result}</span>
          </div>
        `;
      })
      .join("");

    if (gsapInstance && display.children.length > 0) {
      gsapInstance.to(display, {
        x: -38,
        opacity: 0,
        duration: 0.18,
        ease: "power2.in",
        onComplete: () => {
          display.innerHTML = nextMarkup;
          gsapInstance.set(display, { x: 38, opacity: 0 });
          gsapInstance.to(display, {
            x: 0,
            opacity: 1,
            duration: 0.34,
            ease: "power3.out",
            onComplete: () => animateRows("#table-display .table-row"),
          });
        },
      });
    } else {
      display.innerHTML = nextMarkup;
      animateRows("#table-display .table-row");
    }

    applySearchFilter(elements.searchInput.value.trim().toLowerCase());
  }

  function renderTables(data) {
    const selector = $("table-selector");
    selector.innerHTML = "";
    for (let table = 1; table <= 30; table += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `tsel-btn${table === state.activeTable ? " active" : ""}`;
      button.textContent = String(table);
      button.addEventListener("click", () => {
        state.activeTable = table;
        document.querySelectorAll(".tsel-btn").forEach((node) => node.classList.remove("active"));
        button.classList.add("active");
        displayTable(table, data);
        if (state.viewMode === "flash") {
          buildFlashData();
          renderFlashcard();
        }
      });
      selector.appendChild(button);
    }

    displayTable(state.activeTable, data);
  }

  function renderTab(tab, data) {
    if (tab === "tables") {
      renderTables(data);
    } else if (tab === "squares") {
      renderReferenceCards("squares-grid", data, (item) => ({
        prompt: `${item.n}^2`,
        value: item.square,
        label: "square",
        formula: `${item.n}^2 = ${item.square}`,
      }));
    } else if (tab === "cubes") {
      renderReferenceCards("cubes-grid", data, (item) => ({
        prompt: `${item.n}^3`,
        value: item.cube,
        label: "cube",
        formula: `${item.n}^3 = ${item.cube}`,
      }));
    } else if (tab === "sqrt") {
      renderReferenceCards("sqrt-grid", data, (item) => ({
        prompt: `sqrt ${item.n}`,
        value: item.root,
        label: "root",
        formula: `sqrt ${item.n} = ${item.root}`,
      }));
    } else if (tab === "cbrt") {
      renderReferenceCards("cbrt-grid", data, (item) => ({
        prompt: `cbrt ${item.n}`,
        value: item.root,
        label: "cube root",
        formula: `cbrt ${item.n} = ${item.root}`,
      }));
    }

    if (state.viewMode === "flash") {
      buildFlashData();
      renderFlashcard();
    } else {
      applySearchFilter(elements.searchInput.value.trim().toLowerCase());
    }
  }

  function applySearchFilter(query) {
    if (state.viewMode !== "grid") {
      return;
    }

    const items = document.querySelectorAll(`#tab-${state.activeTab} .table-row, #tab-${state.activeTab} .ref-card`);
    items.forEach((item) => {
      if (!query) {
        item.style.display = "";
        return;
      }

      item.style.display = item.textContent.toLowerCase().includes(query) ? "" : "none";
    });
  }

  function buildFlashData() {
    const tab = state.activeTab;
    const data = state.data[tab];
    if (!data) {
      state.flashData = [];
      resetMastery();
      return;
    }

    const cards = [];
    if (tab === "tables") {
      const rows = data[state.activeTable] || [];
      rows.forEach((row) => {
        cards.push({
          key: `${tab}-${state.activeTable}-${row.mult}`,
          question: `${state.activeTable} x ${row.mult} = ?`,
          answer: row.result,
        });
      });
    } else if (tab === "squares") {
      data.forEach((item) => cards.push({ key: `${tab}-${item.n}`, question: `${item.n}^2 = ?`, answer: item.square }));
    } else if (tab === "cubes") {
      data.forEach((item) => cards.push({ key: `${tab}-${item.n}`, question: `${item.n}^3 = ?`, answer: item.cube }));
    } else if (tab === "sqrt") {
      data.forEach((item) => cards.push({ key: `${tab}-${item.n}`, question: `sqrt ${item.n} = ?`, answer: item.root }));
    } else if (tab === "cbrt") {
      data.forEach((item) => cards.push({ key: `${tab}-${item.n}`, question: `cbrt ${item.n} = ?`, answer: item.root }));
    }

    for (let index = cards.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [cards[index], cards[randomIndex]] = [cards[randomIndex], cards[index]];
    }

    state.flashData = cards;
    state.flashIndex = 0;
    state.flashFlipped = false;
    resetMastery();
  }

  function markCurrentCardSeen() {
    const card = state.flashData[state.flashIndex];
    if (!card) {
      return;
    }
    state.seenCards.add(card.key);
    updateMastery();
  }

  function renderFlashcard() {
    if (state.flashData.length === 0) {
      elements.flashQuestion.textContent = "Load a topic first";
      elements.flashQuestionBack.textContent = "";
      elements.flashAnswer.textContent = "-";
      elements.flashProgress.textContent = "0 / 0";
      elements.flashcard.classList.remove("flipped");
      updateMastery();
      return;
    }

    const card = state.flashData[state.flashIndex];
    elements.flashQuestion.textContent = card.question;
    elements.flashQuestionBack.textContent = card.question;
    elements.flashAnswer.textContent = String(card.answer);
    elements.flashProgress.textContent = `${state.flashIndex + 1} / ${state.flashData.length}`;
    elements.flashcard.classList.remove("flipped");
    state.flashFlipped = false;
    markCurrentCardSeen();
  }

  function flipFlashcard() {
    if (state.flashData.length === 0) {
      return;
    }

    state.flashFlipped = !state.flashFlipped;
    if (gsapInstance) {
      const tl = gsapInstance.timeline();
      tl.to(elements.flashcard, { rotateX: 5, duration: 0.12, ease: "power2.out" })
        .to(elements.flashcardInner, { rotateY: state.flashFlipped ? 180 : 0, duration: 0.42, ease: "power2.inOut" }, 0)
        .to(elements.flashcard, { scale: 1.04, duration: 0.14, ease: "power2.out" }, ">-0.05")
        .to(elements.flashcard, { scale: 1, rotateX: 0, duration: 0.18, ease: "back.out(1.7)" });
    } else {
      elements.flashcard.classList.toggle("flipped", state.flashFlipped);
    }

    if (!gsapInstance) {
      elements.flashcard.classList.toggle("flipped", state.flashFlipped);
    }
  }

  function moveFlash(step) {
    if (state.flashData.length === 0) {
      return;
    }

    state.flashIndex = (state.flashIndex + step + state.flashData.length) % state.flashData.length;
    renderFlashcard();
  }

  function installSwipe() {
    elements.flashcard.addEventListener("pointerdown", (event) => {
      if (!isTouch) {
        return;
      }
      state.swipeStart = { x: event.clientX, y: event.clientY };
      state.swiped = false;
    });

    elements.flashcard.addEventListener("pointerup", (event) => {
      if (!state.swipeStart || !isTouch) {
        return;
      }

      const deltaX = event.clientX - state.swipeStart.x;
      const deltaY = event.clientY - state.swipeStart.y;
      state.swipeStart = null;
      if (Math.abs(deltaX) < 18 && Math.abs(deltaY) < 18) {
        flipFlashcard();
        return;
      }

      if (Math.abs(deltaX) < 60 || Math.abs(deltaY) > 40) {
        return;
      }

      state.swiped = true;
      if (deltaX < 0) {
        moveFlash(1);
      } else {
        moveFlash(-1);
      }
    });
  }

  function bindEvents() {
    document.querySelectorAll(".learn-tab").forEach((button) => {
      button.addEventListener("click", () => setActiveTab(button.dataset.tab));
    });

    elements.viewGrid.addEventListener("click", () => setViewMode("grid"));
    elements.viewFlash.addEventListener("click", () => setViewMode("flash"));

    elements.searchInput.addEventListener("input", (event) => {
      applySearchFilter(event.target.value.trim().toLowerCase());
    });

    elements.flashcard.addEventListener("click", () => {
      if (isTouch && state.swiped) {
        state.swiped = false;
        return;
      }
      flipFlashcard();
    });

    elements.flashPrev.addEventListener("click", () => moveFlash(-1));
    elements.flashNext.addEventListener("click", () => moveFlash(1));

    document.addEventListener("keydown", (event) => {
      if (state.viewMode !== "flash") {
        return;
      }
      if (event.key === "ArrowRight") {
        moveFlash(1);
      } else if (event.key === "ArrowLeft") {
        moveFlash(-1);
      } else if (event.key === " ") {
        event.preventDefault();
        flipFlashcard();
      }
    });

    installSwipe();
  }

  bindEvents();
  updateHeader();
  elements.masteryRingFill.style.strokeDasharray = String(MASTERY_CIRCUMFERENCE);
  elements.masteryRingFill.style.strokeDashoffset = String(MASTERY_CIRCUMFERENCE);
  loadTab("tables");
})();
