(function () {
  const $ = (id) => document.getElementById(id);
  const gsapInstance = window.gsap;
  const uiEffects = window.MentiMathEffects || {
    playCorrect() {},
    playWrong() {},
    vibrate() {},
  };

  const elements = {
    setupPanel: $("setup-panel"),
    quizPanel: $("quiz-panel"),
    resultPanel: $("result-panel"),
    startBtn: $("start-btn"),
    setupError: $("setup-error"),
    summaryTopic: $("summary-topic"),
    summaryMode: $("summary-mode"),
    summaryCount: $("summary-count"),
    summaryAnswerMode: $("summary-answer-mode"),
    quizTopicBadge: $("quiz-topic-badge"),
    counter: $("q-counter"),
    progressNote: $("progress-note"),
    segProgress: $("seg-progress"),
    questionMotion: $("question-motion"),
    questionCard: $("question-card"),
    questionText: $("question-text"),
    optionsContainer: $("options-container"),
    fillContainer: $("fill-container"),
    fillInput: $("fill-input"),
    fillSubmit: $("fill-submit"),
    feedback: $("feedback-msg"),
    skipBtn: $("skip-btn"),
    ringTimer: $("ring-timer"),
    timerRing: $("timer-ring"),
    ringTime: $("ring-time"),
    particleCanvas: $("particle-canvas"),
    uiFlash: $("ui-flash"),
    resultLevel: $("result-level"),
    resultReadiness: $("result-readiness"),
    scoreRingFill: $("score-ring-fill"),
    correct: $("rs-correct"),
    wrong: $("rs-wrong"),
    skip: $("rs-skip"),
    avgTime: $("rs-avg-time"),
    breakdownBars: $("breakdown-bars"),
    timeBars: $("time-bars"),
    reviewList: $("review-list"),
    wrongCountBadge: $("wrong-count-badge"),
    retryBtn: $("retry-btn"),
    newQuizBtn: $("new-quiz-btn"),
    shareScoreBtn: $("share-score-btn"),
    resultCard: $("result-card"),
  };

  if (!elements.setupPanel || !elements.startBtn) {
    return;
  }

  const topicNames = {
    addition: "Addition",
    subtraction: "Subtraction",
    multiplication: "Multiplication",
    division: "Division",
    percentage: "Percentage",
    square_roots: "Square Roots",
    cube_roots: "Cube Roots",
    tables: "Tables",
    arithmetic: "Arithmetic Mix",
  };

  const modeNames = {
    easy: "Easy",
    medium: "Medium",
    beast: "Beast",
  };

  const TIMER_RADIUS = 34;
  const TIMER_CIRCUMFERENCE = Math.PI * 2 * TIMER_RADIUS;
  const SCORE_RING_RADIUS = 72;
  const SCORE_RING_CIRCUMFERENCE = Math.PI * 2 * SCORE_RING_RADIUS;
  const PAR_TIME = 20;

  const state = {
    topic: null,
    mode: null,
    count: 10,
    answerMode: "mcq",
    questions: [],
    current: 0,
    answers: [],
    statuses: [],
    loading: false,
    timerInterval: null,
    questionStartTime: 0,
    answerLocked: false,
    renderToken: 0,
    firstQuestion: true,
    swipeStart: null,
    swipeAnswered: false,
    advanceTimeout: null,
    lastResult: null,
    particles: [],
    particleContext: null,
    particleFrame: null,
  };

  function sleep(duration) {
    return new Promise((resolve) => window.setTimeout(resolve, duration));
  }

  function setView(view) {
    elements.setupPanel.hidden = view !== "setup";
    elements.quizPanel.hidden = view !== "quiz";
    elements.resultPanel.hidden = view !== "result";
  }

  function setSetupError(message) {
    if (!message) {
      elements.setupError.textContent = "";
      elements.setupError.classList.add("hidden");
      return;
    }

    elements.setupError.textContent = message;
    elements.setupError.classList.remove("hidden");
  }

  function updateSummary() {
    elements.summaryTopic.textContent = state.topic ? topicNames[state.topic] : "Pick a topic";
    elements.summaryMode.textContent = state.mode ? modeNames[state.mode] : "Pick a mode";
    elements.summaryCount.textContent = String(state.count);
    elements.summaryAnswerMode.textContent = state.answerMode === "mcq" ? "MCQ" : "Fill In";
    elements.startBtn.disabled = state.loading || !(state.topic && state.mode);
    elements.startBtn.textContent = state.loading ? "Generating..." : "Launch Drill";
  }

  function selectButton(groupSelector, button) {
    document.querySelectorAll(groupSelector).forEach((node) => node.classList.remove("selected"));
    button.classList.add("selected");
  }

  function bindSelectionButtons() {
    document.querySelectorAll(".topic-btn").forEach((button) => {
      button.addEventListener("click", () => {
        selectButton(".topic-btn", button);
        state.topic = button.dataset.topic;
        setSetupError("");
        updateSummary();
      });
    });

    document.querySelectorAll(".mode-btn").forEach((button) => {
      button.addEventListener("click", () => {
        selectButton(".mode-btn", button);
        state.mode = button.dataset.mode;
        setSetupError("");
        updateSummary();
      });
    });

    document.querySelectorAll(".count-btn").forEach((button) => {
      button.addEventListener("click", () => {
        selectButton(".count-btn", button);
        state.count = Number.parseInt(button.dataset.count || "10", 10);
        updateSummary();
      });
    });

    document.querySelectorAll(".ansmode-btn").forEach((button) => {
      button.addEventListener("click", () => {
        selectButton(".ansmode-btn", button);
        state.answerMode = button.dataset.mode || "mcq";
        updateSummary();
      });
    });

    document.querySelector('.count-btn[data-count="10"]')?.classList.add("selected");
    document.querySelector('.ansmode-btn[data-mode="mcq"]')?.classList.add("selected");
  }

  function setRequestErrorMessage(payload, fallback) {
    if (!payload) {
      return fallback;
    }

    if (typeof payload.detail === "string") {
      return payload.detail;
    }

    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      return payload.detail[0].msg || fallback;
    }

    return fallback;
  }

  function buildSegments() {
    elements.segProgress.innerHTML = Array.from({ length: state.questions.length }, (_, index) => {
      return `<div class="seg${index === 0 ? " current" : ""}" data-index="${index}"></div>`;
    }).join("");
  }

  function updateSegments() {
    const segments = Array.from(elements.segProgress.querySelectorAll(".seg"));
    segments.forEach((segment, index) => {
      segment.className = "seg";
      const status = state.statuses[index];
      if (status === "correct") {
        segment.classList.add("correct");
      } else if (status === "wrong") {
        segment.classList.add("wrong");
      } else if (status === "skipped") {
        segment.classList.add("skipped");
      }

      if (index === state.current && !state.statuses[index]) {
        segment.classList.add("current");
      }
    });
  }

  function setTimerProgress(elapsed) {
    const ratio = Math.min(elapsed / PAR_TIME, 1);
    elements.timerRing.style.strokeDasharray = String(TIMER_CIRCUMFERENCE);
    elements.timerRing.style.strokeDashoffset = String(TIMER_CIRCUMFERENCE * ratio);
    elements.ringTime.textContent = String(Math.max(0, Math.floor(elapsed)));

    if (elapsed < 8) {
      elements.timerRing.style.stroke = "var(--green)";
    } else if (elapsed < 16) {
      elements.timerRing.style.stroke = "var(--amber)";
    } else {
      elements.timerRing.style.stroke = "var(--red)";
    }

    elements.ringTimer.classList.toggle("is-alert", elapsed >= PAR_TIME);
  }

  function startTimer() {
    state.questionStartTime = Date.now();
    clearInterval(state.timerInterval);
    setTimerProgress(0);
    state.timerInterval = window.setInterval(() => {
      const elapsed = (Date.now() - state.questionStartTime) / 1000;
      setTimerProgress(elapsed);
    }, 100);
  }

  function stopTimer() {
    clearInterval(state.timerInterval);
    return (Date.now() - state.questionStartTime) / 1000;
  }

  function ensureParticleCanvas() {
    if (!elements.particleCanvas) {
      return;
    }

    const rect = elements.quizPanel.getBoundingClientRect();
    elements.particleCanvas.width = rect.width;
    elements.particleCanvas.height = rect.height;
    state.particleContext = elements.particleCanvas.getContext("2d");
  }

  function animateParticles() {
    if (!state.particleContext || state.particles.length === 0) {
      return;
    }

    const context = state.particleContext;
    context.clearRect(0, 0, elements.particleCanvas.width, elements.particleCanvas.height);

    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.particles.forEach((particle) => {
      particle.life -= 1;
      particle.velocityY += 0.12;
      particle.x += particle.velocityX;
      particle.y += particle.velocityY;
      particle.rotation += particle.spin;
      context.save();
      context.globalAlpha = Math.max(particle.life / particle.maxLife, 0);
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.fillStyle = particle.color;
      context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
      context.restore();
    });

    if (state.particles.length > 0) {
      state.particleFrame = window.requestAnimationFrame(animateParticles);
    } else {
      context.clearRect(0, 0, elements.particleCanvas.width, elements.particleCanvas.height);
      state.particleFrame = null;
    }
  }

  function spawnParticles(originRect) {
    ensureParticleCanvas();
    if (!state.particleContext) {
      return;
    }

    const shellRect = elements.quizPanel.getBoundingClientRect();
    const originX = originRect.left - shellRect.left + originRect.width / 2;
    const originY = originRect.top - shellRect.top + originRect.height / 2;
    const colors = ["#f59e0b", "#06b6d4", "#10b981", "#f8fafc"];

    for (let index = 0; index < 36; index += 1) {
      state.particles.push({
        x: originX,
        y: originY,
        velocityX: (Math.random() - 0.5) * 6.5,
        velocityY: -3.6 - Math.random() * 3.4,
        size: 4 + Math.random() * 5,
        color: colors[index % colors.length],
        life: 48,
        maxLife: 48,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
      });
    }

    if (!state.particleFrame) {
      animateParticles();
    }
  }

  function flashWrongFeedback(originRect) {
    if (gsapInstance) {
      gsapInstance.fromTo(elements.uiFlash, { opacity: 0 }, { opacity: 1, duration: 0.08, yoyo: true, repeat: 1 });
    } else {
      elements.uiFlash.style.opacity = "1";
      window.setTimeout(() => {
        elements.uiFlash.style.opacity = "0";
      }, 120);
    }

    const shellRect = elements.quizPanel.getBoundingClientRect();
    const marker = document.createElement("div");
    marker.className = "wrong-float";
    marker.textContent = "X";
    marker.style.left = `${originRect.left - shellRect.left + originRect.width / 2}px`;
    marker.style.top = `${originRect.top - shellRect.top}px`;
    elements.quizPanel.appendChild(marker);

    const animateOut = () => {
      marker.remove();
    };

    if (gsapInstance) {
      gsapInstance.to(marker, {
        y: -28,
        opacity: 0,
        duration: 0.7,
        ease: "power2.out",
        onComplete: animateOut,
      });
    } else {
      marker.style.transition = "transform 0.7s ease, opacity 0.7s ease";
      requestAnimationFrame(() => {
        marker.style.transform = "translateY(-28px)";
        marker.style.opacity = "0";
      });
      window.setTimeout(animateOut, 700);
    }
  }

  async function typeQuestion(text, token) {
    elements.questionText.textContent = "";
    for (let index = 0; index < text.length; index += 1) {
      if (token !== state.renderToken) {
        return;
      }

      elements.questionText.textContent += text[index];
      if (/[A-Za-z0-9]/.test(text[index])) {
        await sleep(30);
      } else {
        await sleep(12);
      }
    }
  }

  function animateEntry(nodes) {
    if (gsapInstance) {
      gsapInstance.fromTo(
        nodes,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, stagger: 0.08, duration: 0.35, ease: "power3.out" }
      );
    } else {
      nodes.forEach((node) => {
        node.style.opacity = "1";
      });
    }
  }

  async function transitionQuestionOut() {
    if (state.firstQuestion) {
      state.firstQuestion = false;
      return;
    }

    if (gsapInstance) {
      await gsapInstance.to(elements.questionMotion, {
        x: -36,
        opacity: 0,
        duration: 0.2,
        ease: "power2.in",
      });
    } else {
      elements.questionMotion.style.opacity = "0";
      await sleep(200);
    }
  }

  async function transitionQuestionIn() {
    if (gsapInstance) {
      gsapInstance.set(elements.questionMotion, { x: 36, opacity: 0 });
      await gsapInstance.to(elements.questionMotion, {
        x: 0,
        opacity: 1,
        duration: 0.35,
        ease: "power3.out",
      });
    } else {
      elements.questionMotion.style.opacity = "1";
    }
  }

  async function renderQuestion() {
    const question = state.questions[state.current];
    if (!question) {
      return;
    }

    state.answerLocked = false;
    state.swipeAnswered = false;
    state.renderToken += 1;
    const token = state.renderToken;

    elements.counter.textContent = `Question ${state.current + 1} / ${state.questions.length}`;
    elements.progressNote.textContent = "Stay under 20 seconds for ideal pacing";
    elements.feedback.textContent = "";
    elements.feedback.style.color = "";
    updateSegments();

    elements.optionsContainer.classList.add("hidden");
    elements.fillContainer.classList.add("hidden");

    await transitionQuestionOut();
    await transitionQuestionIn();
    await typeQuestion(question.question, token);

    if (token !== state.renderToken) {
      return;
    }

    if (state.answerMode === "mcq") {
      elements.optionsContainer.classList.remove("hidden");
      const optionNodes = [];
      question.options.forEach((option, index) => {
        const button = $(`opt-${index}`);
        if (!button) {
          return;
        }
        button.disabled = false;
        button.className = "option-btn";
        button.textContent = option.label;
        button.dataset.value = String(option.value);
        button.onclick = () => handleMcqAnswer(button, option.value, question._answer);
        button.style.opacity = "0";
        optionNodes.push(button);
      });
      animateEntry(optionNodes);
    } else {
      elements.fillContainer.classList.remove("hidden");
      elements.fillInput.value = "";
      elements.fillInput.disabled = false;
      elements.fillInput.className = "fill-input";
      elements.fillSubmit.disabled = false;
      elements.fillSubmit.onclick = () => handleFillAnswer(question);
      elements.fillInput.onkeydown = (event) => {
        if (event.key === "Enter") {
          handleFillAnswer(question);
        }
      };
      elements.fillContainer.style.opacity = "0";
      animateEntry([elements.fillContainer]);
      elements.fillInput.focus();
    }

    startTimer();
  }

  function showFeedback(message, isCorrect) {
    elements.feedback.textContent = message;
    elements.feedback.style.color = isCorrect ? "var(--green)" : "var(--red)";
  }

  function finalizeAnswer(status, payload) {
    state.statuses[state.current] = status;
    state.answers[state.current] = payload;
    state.swipeAnswered = true;
    updateSegments();
    clearTimeout(state.advanceTimeout);
    state.advanceTimeout = window.setTimeout(() => {
      advanceQuestion();
    }, status === "correct" ? 780 : 1080);
  }

  async function handleMcqAnswer(button, given, correctAnswer) {
    if (state.answerLocked) {
      return;
    }

    state.answerLocked = true;
    const elapsed = stopTimer();
    const isCorrect = Number(given) === Number(correctAnswer);

    for (let index = 0; index < 4; index += 1) {
      const node = $(`opt-${index}`);
      if (!node) {
        continue;
      }
      node.disabled = true;
      const optionValue = Number(node.dataset.value);
      if (optionValue === Number(correctAnswer)) {
        node.classList.add("correct");
      } else if (optionValue === Number(given) && !isCorrect) {
        node.classList.add("wrong");
      }
    }

    if (isCorrect) {
      uiEffects.playCorrect();
      uiEffects.vibrate(50);
      spawnParticles(button.getBoundingClientRect());
      showFeedback("Correct. Keep the streak moving.", true);
    } else {
      uiEffects.playWrong();
      uiEffects.vibrate([30, 50, 30]);
      flashWrongFeedback(button.getBoundingClientRect());
      showFeedback(`Incorrect. Correct answer: ${correctAnswer}`, false);
    }

    finalizeAnswer(isCorrect ? "correct" : "wrong", {
      id: state.current,
      given,
      time_taken: Number(elapsed.toFixed(2)),
    });
  }

  async function handleFillAnswer(question) {
    if (state.answerLocked) {
      return;
    }

    const given = Number.parseInt(elements.fillInput.value, 10);
    if (Number.isNaN(given)) {
      return;
    }

    state.answerLocked = true;
    const elapsed = stopTimer();
    const isCorrect = given === Number(question._answer);

    elements.fillInput.disabled = true;
    elements.fillSubmit.disabled = true;
    elements.fillInput.classList.add(isCorrect ? "correct" : "wrong");

    if (isCorrect) {
      uiEffects.playCorrect();
      uiEffects.vibrate(50);
      spawnParticles(elements.fillSubmit.getBoundingClientRect());
      showFeedback("Correct. Nice pace.", true);
    } else {
      uiEffects.playWrong();
      uiEffects.vibrate([30, 50, 30]);
      flashWrongFeedback(elements.fillSubmit.getBoundingClientRect());
      showFeedback(`Incorrect. Correct answer: ${question._answer}`, false);
    }

    finalizeAnswer(isCorrect ? "correct" : "wrong", {
      id: state.current,
      given,
      time_taken: Number(elapsed.toFixed(2)),
    });
  }

  async function skipQuestion() {
    if (state.answerLocked || !state.questions[state.current]) {
      return;
    }

    state.answerLocked = true;
    stopTimer();
    showFeedback("Question skipped. Move on quickly.", false);
    finalizeAnswer("skipped", {
      id: state.current,
      given: null,
      time_taken: 0,
    });
  }

  function advanceQuestion() {
    state.current += 1;
    if (state.current >= state.questions.length) {
      finishQuiz();
      return;
    }

    renderQuestion();
  }

  function renderBreakdown(result) {
    const rows = [
      { label: "Correct", value: result.correct, color: "#10b981" },
      { label: "Wrong", value: result.wrong, color: "#ef4444" },
      { label: "Skipped", value: result.unattempted, color: "#f59e0b" },
    ];

    elements.breakdownBars.innerHTML = rows
      .map((row) => {
        const width = result.total ? (row.value / result.total) * 100 : 0;
        return `
          <div class="metric-row">
            <div class="metric-label">
              <span>${row.label}</span>
              <span>${row.value} / ${result.total}</span>
            </div>
            <div class="metric-track">
              <div class="metric-fill" style="width:${width}%; background:${row.color};"></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderTimeBars(result) {
    const maxTime = Math.max(...result.times, 1);
    elements.timeBars.innerHTML = result.times
      .map((value, index) => {
        const status = result.per_question[index]?.status || "unattempted";
        const color = status === "correct" ? "#10b981" : status === "wrong" ? "#ef4444" : "#f59e0b";
        const width = maxTime ? (Number(value) / maxTime) * 100 : 0;
        return `
          <div class="time-row">
            <div class="time-label">
              <span>Q${index + 1}</span>
              <span>${Number(value).toFixed(1)}s</span>
            </div>
            <div class="time-track">
              <div class="time-fill" style="width:${width}%; background:${color};"></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function bindAccordion() {
    elements.reviewList.querySelectorAll(".review-item").forEach((item) => {
      const trigger = item.querySelector(".review-trigger");
      const content = item.querySelector(".accordion-content");
      if (!trigger || !content) {
        return;
      }

      trigger.addEventListener("click", () => {
        const isOpen = item.classList.contains("is-open");
        item.classList.toggle("is-open", !isOpen);
        const chevron = item.querySelector(".review-chevron");
        if (chevron) {
          chevron.textContent = isOpen ? "Open" : "Close";
        }

        if (gsapInstance) {
          gsapInstance.to(content, {
            height: isOpen ? 0 : content.scrollHeight,
            duration: 0.38,
            ease: "power2.out",
          });
        } else {
          content.style.height = isOpen ? "0px" : `${content.scrollHeight}px`;
        }
      });
    });
  }

  function renderReview(result) {
    elements.wrongCountBadge.textContent = String(result.wrong_questions.length);
    if (result.wrong_questions.length === 0) {
      elements.reviewList.innerHTML = '<div class="review-empty">Clean run. No wrong answers to reopen.</div>';
      return;
    }

    elements.reviewList.innerHTML = result.wrong_questions
      .map((item, index) => {
        return `
          <div class="review-item">
            <button class="review-trigger accordion-trigger" type="button">
              <span class="review-trigger-text">${index + 1}. ${item.question}</span>
              <span class="review-chevron">Open</span>
            </button>
            <div class="accordion-content">
              <div class="review-body">
                <div class="review-line"><strong>Your answer:</strong> ${item.your_answer ?? "-"}</div>
                <div class="review-line"><strong>Correct answer:</strong> ${item.correct_answer}</div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    bindAccordion();
  }

  function animateScoreRing(targetPercent) {
    elements.scoreRingFill.style.strokeDasharray = String(SCORE_RING_CIRCUMFERENCE);
    elements.scoreRingFill.style.strokeDashoffset = String(SCORE_RING_CIRCUMFERENCE);
    const color = targetPercent >= 85 ? "#10b981" : targetPercent >= 65 ? "#f59e0b" : targetPercent >= 40 ? "#8b5cf6" : "#ef4444";
    elements.scoreRingFill.style.stroke = color;

    if (!gsapInstance) {
      elements.scoreRingFill.style.strokeDashoffset = String(SCORE_RING_CIRCUMFERENCE * (1 - targetPercent / 100));
      return;
    }

    gsapInstance.to(elements.scoreRingFill, {
      strokeDashoffset: SCORE_RING_CIRCUMFERENCE * (1 - targetPercent / 100),
      duration: 1.2,
      ease: "power2.out",
    });
  }

  function animateNumber(element, target, suffix = "") {
    if (!gsapInstance) {
      element.textContent = `${target}${suffix}`;
      return;
    }

    const stateObj = { value: 0 };
    gsapInstance.to(stateObj, {
      value: Number(target),
      duration: 1.1,
      ease: "power2.out",
      onUpdate: () => {
        element.textContent = `${Math.round(stateObj.value)}${suffix}`;
      },
    });
  }

  function showResult(result) {
    state.lastResult = result;
    setView("result");
    elements.resultLevel.textContent = result.level;
    elements.resultLevel.style.color = result.level_color;
    elements.resultReadiness.textContent = "0%";
    elements.correct.textContent = "0";
    elements.wrong.textContent = "0";
    elements.skip.textContent = "0";
    elements.avgTime.textContent = `${result.avg_time}s`;
    renderBreakdown(result);
    renderTimeBars(result);
    renderReview(result);
    animateScoreRing(result.readiness);

    if (gsapInstance) {
      gsapInstance.set(".result-stat, .viz-card, .review-section, .result-actions .btn, .result-actions a", { opacity: 0, y: 24 });
      const tl = gsapInstance.timeline();
      tl.to({ value: 0 }, {
        value: result.readiness,
        duration: 1.2,
        ease: "power2.out",
        onUpdate: function () {
          elements.resultReadiness.textContent = `${Math.round(this.targets()[0].value)}%`;
        },
      })
        .to(".result-stat", { opacity: 1, y: 0, stagger: 0.1, duration: 0.5, ease: "back.out(1.7)" }, "-=0.6")
        .to(".viz-card", { opacity: 1, y: 0, stagger: 0.1, duration: 0.45, ease: "power3.out" }, "-=0.2")
        .to(".review-section", { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }, "-=0.1")
        .to(".result-actions .btn, .result-actions a", { opacity: 1, y: 0, stagger: 0.05, duration: 0.35, ease: "power3.out" }, "-=0.15");
    } else {
      elements.resultReadiness.textContent = `${result.readiness}%`;
    }

    animateNumber(elements.correct, result.correct);
    animateNumber(elements.wrong, result.wrong);
    animateNumber(elements.skip, result.unattempted);
  }

  async function finishQuiz() {
    clearInterval(state.timerInterval);
    clearTimeout(state.advanceTimeout);
    const answers = state.answers.map((answer, index) => answer || { id: index, given: null, time_taken: 0 });

    try {
      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questions: state.questions.map((question) => ({
            id: question.id,
            question: question.question,
            answer: question._answer,
            topic: question.topic,
            mode: question.mode,
          })),
          answers,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(setRequestErrorMessage(payload, "Could not evaluate this session."));
      }

      showResult(payload);
    } catch (error) {
      setSetupError(error.message || "The quiz finished, but the result payload failed.");
      setView("setup");
    }
  }

  function resetVisualState() {
    clearInterval(state.timerInterval);
    clearTimeout(state.advanceTimeout);
    state.answerLocked = false;
    state.firstQuestion = true;
    state.renderToken += 1;
    state.statuses = [];
    state.answers = [];
    state.questions = [];
    state.current = 0;
    state.lastResult = null;
    state.swipeAnswered = false;
    elements.feedback.textContent = "";
    elements.feedback.style.color = "";
    elements.segProgress.innerHTML = "";
    elements.questionText.textContent = "Loading...";
    elements.breakdownBars.innerHTML = "";
    elements.timeBars.innerHTML = "";
    elements.reviewList.innerHTML = "";
    elements.wrongCountBadge.textContent = "0";
    elements.ringTimer.classList.remove("is-alert");
    setTimerProgress(0);
    if (state.particleContext) {
      state.particleContext.clearRect(0, 0, elements.particleCanvas.width, elements.particleCanvas.height);
    }
  }

  async function startQuiz() {
    if (!state.topic || !state.mode || state.loading) {
      return;
    }

    state.loading = true;
    setSetupError("");
    updateSummary();

    try {
      const response = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: state.topic,
          mode: state.mode,
          count: state.count,
          answer_mode: state.answerMode,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(setRequestErrorMessage(payload, "Could not generate a quiz right now."));
      }

      if (!Array.isArray(payload.questions) || payload.questions.length === 0) {
        throw new Error("No questions were generated for this setup.");
      }

      resetVisualState();
      state.questions = payload.questions;
      state.answers = new Array(payload.questions.length).fill(null);
      state.statuses = new Array(payload.questions.length).fill("");
      elements.quizTopicBadge.textContent = `${topicNames[state.topic]} - ${modeNames[state.mode]}`;
      buildSegments();
      setView("quiz");
      ensureParticleCanvas();
      renderQuestion();
    } catch (error) {
      setSetupError(error.message || "Failed to start the drill.");
      setView("setup");
    } finally {
      state.loading = false;
      updateSummary();
    }
  }

  async function shareScore() {
    if (!state.lastResult) {
      return;
    }

    const result = state.lastResult;
    const canvas = document.createElement("canvas");
    canvas.width = 1400;
    canvas.height = 900;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const gradient = context.createLinearGradient(0, 0, 1400, 900);
    gradient.addColorStop(0, "#05070f");
    gradient.addColorStop(0.45, "#0b1223");
    gradient.addColorStop(1, "#08111f");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.strokeStyle = "rgba(255,255,255,0.08)";
    context.lineWidth = 2;
    context.strokeRect(54, 54, 1292, 792);

    context.fillStyle = "#f59e0b";
    context.font = "700 30px JetBrains Mono";
    context.fillText("MENTIMATH MISSION REPORT", 100, 130);

    context.fillStyle = "#f8fafc";
    context.font = "800 92px Syne";
    context.fillText(`${result.readiness}%`, 100, 260);

    context.font = "600 38px Syne";
    context.fillStyle = result.level_color;
    context.fillText(result.level, 100, 320);

    context.font = "500 26px DM Sans";
    context.fillStyle = "#94a3b8";
    context.fillText("Accuracy and pace combined into one readiness score.", 100, 370);

    const stats = [
      ["Correct", result.correct, "#10b981"],
      ["Wrong", result.wrong, "#ef4444"],
      ["Skipped", result.unattempted, "#f59e0b"],
      ["Avg Time", `${result.avg_time}s`, "#06b6d4"],
    ];

    stats.forEach((stat, index) => {
      const x = 100 + index * 290;
      context.fillStyle = "rgba(255,255,255,0.05)";
      context.fillRect(x, 430, 250, 120);
      context.strokeStyle = "rgba(255,255,255,0.08)";
      context.strokeRect(x, 430, 250, 120);
      context.fillStyle = stat[2];
      context.font = "800 48px Syne";
      context.fillText(String(stat[1]), x + 24, 500);
      context.fillStyle = "#94a3b8";
      context.font = "600 18px DM Sans";
      context.fillText(stat[0], x + 24, 532);
    });

    context.fillStyle = "#f8fafc";
    context.font = "700 28px Syne";
    context.fillText("Time per question", 100, 640);
    const maxTime = Math.max(...result.times, 1);
    result.times.slice(0, 10).forEach((timeValue, index) => {
      const barX = 100;
      const barY = 680 + index * 18;
      const barWidth = 420 * (Number(timeValue) / maxTime);
      context.fillStyle = "rgba(255,255,255,0.08)";
      context.fillRect(barX, barY, 420, 10);
      context.fillStyle = result.per_question[index]?.status === "correct" ? "#10b981" : result.per_question[index]?.status === "wrong" ? "#ef4444" : "#f59e0b";
      context.fillRect(barX, barY, barWidth, 10);
      context.fillStyle = "#94a3b8";
      context.font = "500 14px JetBrains Mono";
      context.fillText(`Q${index + 1}`, 540, barY + 10);
      context.fillText(`${Number(timeValue).toFixed(1)}s`, 590, barY + 10);
    });

    context.fillStyle = "#67e8f9";
    context.font = "600 20px DM Sans";
    context.fillText("Generated by MentiMath V2", 100, 820);

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "mentimath-score.png";
    link.click();
  }

  function installSwipe() {
    const surface = elements.quizPanel;
    surface.addEventListener("pointerdown", (event) => {
      if (!window.matchMedia("(hover: none)").matches) {
        return;
      }
      state.swipeStart = { x: event.clientX, y: event.clientY };
    });

    surface.addEventListener("pointerup", (event) => {
      if (!state.swipeStart || !window.matchMedia("(hover: none)").matches) {
        return;
      }

      const deltaX = event.clientX - state.swipeStart.x;
      const deltaY = event.clientY - state.swipeStart.y;
      state.swipeStart = null;

      if (Math.abs(deltaX) < 60 || Math.abs(deltaY) > 40) {
        return;
      }

      if (deltaX > 0) {
        skipQuestion();
      } else if (state.swipeAnswered) {
        clearTimeout(state.advanceTimeout);
        advanceQuestion();
      }
    });
  }

  function bindEvents() {
    elements.startBtn.addEventListener("click", startQuiz);
    elements.skipBtn.addEventListener("click", skipQuestion);
    elements.retryBtn.addEventListener("click", () => {
      resetVisualState();
      startQuiz();
    });
    elements.newQuizBtn.addEventListener("click", () => {
      resetVisualState();
      setView("setup");
      updateSummary();
    });
    elements.shareScoreBtn.addEventListener("click", shareScore);
    window.addEventListener("resize", ensureParticleCanvas);
    installSwipe();
  }

  bindSelectionButtons();
  bindEvents();
  updateSummary();
  setTimerProgress(0);
  elements.scoreRingFill.style.strokeDasharray = String(SCORE_RING_CIRCUMFERENCE);
  elements.scoreRingFill.style.strokeDashoffset = String(SCORE_RING_CIRCUMFERENCE);

  const params = new URLSearchParams(window.location.search);
  const presetTopic = params.get("topic");
  if (presetTopic) {
    document.querySelector(`.topic-btn[data-topic="${presetTopic}"]`)?.click();
  }
})();
