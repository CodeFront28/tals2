(() => {
  if (!window.gsap) return;

  gsap.registerPlugin(Observer);

  const home = document.querySelector(".home");
  const narrative = document.querySelector(".narrative");
  const story = document.querySelector(".story"); // 3-я секция

  const portal =
    document.querySelector("#homePortal") ||
    document.querySelector(".narrative .screen.active .media");

  const screensTrack = document.querySelector(".screens");
  const screens = screensTrack
    ? Array.from(screensTrack.querySelectorAll(".screen"))
    : [];

  if (!home || !narrative || !portal || !screensTrack || screens.length === 0)
    return;

  const lastScreen = screens[screens.length - 1];
  const lastPortal = lastScreen ? lastScreen.querySelector(".media") : null;

  // ====== Rules:
  // - active screen is ALWAYS index 1 (2nd) or more
  // - index 0 is NEVER active
  const MIN_ACTIVE = screens.length > 1 ? 1 : 0;

  // phase 0: home->portal
  // phase 1: horizontal screens
  // phase 2: story (3rd section)
  let phase = 0;

  let homeTl = null;
  let homeTween = null;

  let storyTl = null;
  let storyTween = null;

  let activeIndex = MIN_ACTIVE;
  let lastActiveIndex = -1;

  let quickX = null;
  let isStepping = false;

  // ---------- helpers ----------
  function setNarrativeInteractive(on) {
    if (on) narrative.classList.add("is-active");
    else narrative.classList.remove("is-active");
  }

  function setStoryInteractive(on) {
    if (!story) return;
    story.style.pointerEvents = on ? "auto" : "none";
  }

  // z-index layer control (чтобы story всегда была сверху, когда надо)
  function setLayer(mode) {
    // mode: "home" | "narrative" | "story"
    if (mode === "story") {
      gsap.set(narrative, { zIndex: 5 });
      gsap.set(home, { zIndex: 10 });
      if (story) gsap.set(story, { zIndex: 50 });
    } else {
      // default
      gsap.set(narrative, { zIndex: 5 });
      gsap.set(home, { zIndex: 20 });
      if (story) gsap.set(story, { zIndex: 8 });
    }
  }

  function calcTransformTo(el) {
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // cover
    const s = Math.max(r.width / vw, r.height / vh);

    const scaledW = vw * s;
    const scaledH = vh * s;

    const x = r.left + (r.width - scaledW) / 2;
    const y = r.top + (r.height - scaledH) / 2;

    return { x, y, s };
  }

  function calcHomePortalTransform() {
    return calcTransformTo(portal);
  }

  function calcLastPortalTransform() {
    return lastPortal ? calcTransformTo(lastPortal) : { x: 0, y: 0, s: 1 };
  }

  // ---- make .home follow the portal while screens track moves ----
  let isFollowingPortal = false;

  function syncHomeToPortal() {
    const { x, y, s } = calcHomePortalTransform();
    gsap.set(home, {
      x,
      y,
      scale: s,
      borderRadius: 12,
      boxShadow: "0 4px 20px rgba(162, 235, 255, 0.35)",
      force3D: true,
    });
  }

  function startPortalFollow() {
    if (isFollowingPortal) return;
    isFollowingPortal = true;
    gsap.ticker.add(syncHomeToPortal);
    syncHomeToPortal();
  }

  function stopPortalFollow() {
    if (!isFollowingPortal) return;
    isFollowingPortal = false;
    gsap.ticker.remove(syncHomeToPortal);
  }

  // ---------- screens active ----------
  function setActiveScreen(i, immediate = false) {
    i = Math.max(MIN_ACTIVE, Math.min(screens.length - 1, i));
    if (i === lastActiveIndex) return;

    const prev = screens[lastActiveIndex];
    const next = screens[i];

    if (prev) prev.classList.remove("active");
    if (next) next.classList.add("active");

    if (prev) {
      gsap.to(prev, {
        scale: 1,
        duration: immediate ? 0 : 0.35,
        ease: "power2.out",
        overwrite: true,
      });
    }

    if (next) {
      gsap.fromTo(
        next,
        { scale: immediate ? 1 : 0.995 },
        {
          scale: 1.015,
          duration: immediate ? 0 : 0.5,
          ease: "power2.out",
          overwrite: true,
        },
      );
    }

    lastActiveIndex = i;
  }

  function centerOnIndex(i, immediate = false) {
    i = Math.max(MIN_ACTIVE, Math.min(screens.length - 1, i));

    const viewport = screensTrack.parentElement;
    const viewportRect = viewport.getBoundingClientRect();
    const viewportCenterX = viewportRect.left + viewportRect.width / 2;

    const r = screens[i].getBoundingClientRect();
    const targetCenter = r.left + r.width / 2;

    const delta = viewportCenterX - targetCenter;

    const currentX = gsap.getProperty(screensTrack, "x") || 0;
    const nextX = currentX + delta;

    if (immediate || !quickX) gsap.set(screensTrack, { x: nextX });
    else quickX(nextX);
  }

  function forceActiveSecondScreen() {
    screens.forEach((el) => el.classList.remove("active"));
    activeIndex = MIN_ACTIVE;
    lastActiveIndex = -1;
    setActiveScreen(activeIndex, true);
    centerOnIndex(activeIndex, true);
  }

  // ---------- HOME -> PORTAL ----------
  function buildHomeTimeline() {
    if (homeTl) homeTl.kill();

    gsap.set(home, {
      x: 0,
      y: 0,
      scale: 1,
      borderRadius: 0,
      boxShadow: "none",
      force3D: true,
      transformOrigin: "0 0",
      autoAlpha: 1,
    });

    const proxy = { p: 0 };

    homeTl = gsap.timeline({
      paused: true,
      defaults: { ease: "none" },
      onUpdate: () => {
        const p = proxy.p;
        stopPortalFollow();

        if (p > 0.02) {
          setNarrativeInteractive(true);
          forceActiveSecondScreen();
        } else {
          setNarrativeInteractive(false);
        }

        const { x, y, s } = calcHomePortalTransform();

        gsap.set(home, {
          x: x * p,
          y: y * p,
          scale: 1 + (s - 1) * p,
          borderRadius: 12 * p,
          boxShadow: p > 0 ? "0 4px 20px rgba(162, 235, 255, 0.35)" : "none",
          force3D: true,
        });
      },
    });

    homeTl.call(() => home.classList.add("is-portal"), null, 0.001);
    homeTl.to(proxy, { p: 1, duration: 1 }, 0);
    homeTl.progress(0);
  }

  function goHome(toPortal) {
    const target = toPortal ? 1 : 0;
    if (homeTween) homeTween.kill();

    homeTween = gsap.to(homeTl, {
      progress: target,
      duration: toPortal ? 0.95 : 0.85,
      ease: toPortal ? "power2.inOut" : "power2.out",
      overwrite: true,
      onStart: () => {
        setLayer("home");
        if (story) {
          gsap.set(story, { autoAlpha: 0 });
          setStoryInteractive(false);
        }
      },
      onComplete: () => {
        if (toPortal) {
          phase = 1;
          setNarrativeInteractive(true);
          initHorizontal(true);
          startPortalFollow();
          setLayer("narrative");
        } else {
          phase = 0;
          setNarrativeInteractive(false);
          stopPortalFollow();
          setLayer("home");
          gsap.set(home, { autoAlpha: 1 });
        }
      },
    });
  }

  // ---------- HORIZONTAL ----------
  function initHorizontal(immediate = false) {
    quickX = gsap.quickTo(screensTrack, "x", {
      duration: 0.9,
      ease: "power3.out",
    });

    forceActiveSecondScreen();
    centerOnIndex(activeIndex, immediate);
    syncHomeToPortal();
  }

  function stepScreen(dir) {
    if (isStepping) return;

    // назад с 2-й -> домой
    if (dir < 0 && activeIndex === MIN_ACTIVE) {
      phase = 0;
      goHome(false);
      return;
    }

    // вперёд с последней -> в story
    if (dir > 0 && activeIndex === screens.length - 1) {
      if (story && lastPortal) {
        phase = 2;
        goStory(true);
      }
      return;
    }

    const next = activeIndex + dir;
    activeIndex = Math.max(MIN_ACTIVE, Math.min(screens.length - 1, next));

    isStepping = true;

    setActiveScreen(activeIndex);

    gsap.delayedCall(0.01, () => {
      centerOnIndex(activeIndex);
      syncHomeToPortal();
    });

    gsap.delayedCall(0.95, () => {
      isStepping = false;
    });
  }

  // ---------- STORY (3rd section) ----------
  function buildStoryTimeline() {
    if (!story || !lastPortal) return;
    if (storyTl) storyTl.kill();

    // story должна быть fullscreen absolute (у тебя уже так), просто гарантируем скрытие
    gsap.set(story, {
      autoAlpha: 0,
      x: 0,
      y: 0,
      scale: 1,
      transformOrigin: "0 0",
      force3D: true,
    });
    setStoryInteractive(false);

    const proxy = { p: 0 }; // 0 = в портале, 1 = fullscreen

    storyTl = gsap.timeline({
      paused: true,
      defaults: { ease: "none" },
      onUpdate: () => {
        const p = proxy.p;

        // портал может двигаться, берём актуально
        const { x, y, s } = calcLastPortalTransform();

        // из портала -> в fullscreen
        const ix = x * (1 - p);
        const iy = y * (1 - p);
        const is = s + (1 - s) * p;

        gsap.set(story, {
          autoAlpha: p > 0 ? 1 : 0,
          x: ix,
          y: iy,
          scale: is,
          borderRadius: 18 * (1 - p),
          force3D: true,
        });
      },
    });

    storyTl.to(proxy, { p: 1, duration: 1 }, 0);
    storyTl.progress(0);
  }

  function goStory(toStory) {
    if (!story || !lastPortal) return;

    // фиксируем: мы точно на последнем экране перед переходом
    stopPortalFollow();
    isStepping = false;

    activeIndex = screens.length - 1;
    setActiveScreen(activeIndex, true);
    centerOnIndex(activeIndex, true);

    if (!storyTl) buildStoryTimeline();

    const target = toStory ? 1 : 0;
    if (storyTween) storyTween.kill();

    storyTween = gsap.to(storyTl, {
      progress: target,
      duration: toStory ? 0.95 : 0.85,
      ease: toStory ? "power2.inOut" : "power2.out",
      overwrite: true,
      onStart: () => {
        if (toStory) {
          setLayer("story"); // ВАЖНО: story сверху
          gsap.set(story, { autoAlpha: 1 });
          setStoryInteractive(false);
          gsap.to(home, { autoAlpha: 0, duration: 0.2, ease: "power2.out" });
        } else {
          setStoryInteractive(false);
        }
      },
      onComplete: () => {
        if (toStory) {
          phase = 2;
          setStoryInteractive(true);
        } else {
          // вернулись в narrative
          phase = 1;

          gsap.set(story, { autoAlpha: 0 });
          setStoryInteractive(false);

          setLayer("narrative");
          gsap.to(home, { autoAlpha: 1, duration: 0.2, ease: "power2.out" });

          startPortalFollow();

          // гарантируем что активный всё ещё последний
          activeIndex = screens.length - 1;
          setActiveScreen(activeIndex, true);
          centerOnIndex(activeIndex, true);
          syncHomeToPortal();
        }
      },
    });
  }

  // ---------- INPUT ----------
  Observer.create({
    target: window,
    type: "wheel,touch,pointer",
    preventDefault: true,
    tolerance: 12,
    wheelSpeed: 0.8,

    onDown: () => {
      if (phase === 0) goHome(true);
      else if (phase === 1) stepScreen(+1);
      else if (phase === 2) {
        // пока дальше не уводим (следующий этап можно потом)
      }
    },

    onUp: () => {
      if (phase === 0) return;
      if (phase === 1) stepScreen(-1);
      else if (phase === 2) {
        // из story вверх — обратно в последний screen
        goStory(false);
      }
    },
  });

  // ---------- RESIZE ----------
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      buildHomeTimeline();
      buildStoryTimeline();

      if (phase === 1) {
        initHorizontal(true);
        startPortalFollow();
        setLayer("narrative");
      } else if (phase === 2) {
        setLayer("story");
        if (storyTl) storyTl.progress(1);
      } else {
        forceActiveSecondScreen();
        stopPortalFollow();
        setLayer("home");
      }
    }, 120);
  });

  // ---------- LOAD ----------
  window.addEventListener("load", () => {
    setLayer("home");

    if (story) {
      gsap.set(story, { autoAlpha: 0 });
      setStoryInteractive(false);
    }

    buildHomeTimeline();
    buildStoryTimeline();

    phase = 0;
    setNarrativeInteractive(false);

    // всегда заранее активна 2-я карточка
    forceActiveSecondScreen();

    stopPortalFollow();
  });
})();
