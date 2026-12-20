import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import DemoPlanner from "./DemoPlanner.jsx";
import ClientDelivery from "./ClientDelivery.jsx";

const TICKER_ITEMS = [
  "Built for what’s next",
  "People-first AI",
  "Ideas into impact",
];

function BrandMark() {
  return (
    <svg className="brand-logo" viewBox="0 0 100 44" aria-hidden="true" focusable="false">
      <path d="M26 29 A28 28 0 0 1 74 29" fill="none" stroke="#ffb43c" strokeWidth="2.4" />
      <path d="M4 35 Q50 25 96 35 Q50 29 4 35Z" fill="#f4dfbc" />
    </svg>
  );
}

function resolveRoute() {
  if (window.location.hash === "#/admin") {
    window.location.replace("/admin");
    return { view: "home", token: null };
  }
  const hashDelivery = window.location.hash.match(/^#\/delivery\/([a-zA-Z0-9_-]+)$/);
  if (hashDelivery) {
    return { view: "delivery", token: hashDelivery[1] };
  }
  const pathDelivery = window.location.pathname.match(/^\/delivery\/([a-zA-Z0-9_-]+)$/);
  if (pathDelivery) {
    return { view: "delivery", token: pathDelivery[1] };
  }
  if (window.location.hash === "#/plan-demo") {
    return { view: "planner", token: null };
  }
  return { view: "home", token: null };
}

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [route, setRoute] = useState(() => resolveRoute());
  const page = route.view;
  const heroRef = useRef(null);
  const parallaxRef = useRef(null);

  const runViewTransition = useCallback((updateFn, focusSelector) => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!document.startViewTransition || prefersReducedMotion) {
      flushSync(updateFn);
      requestAnimationFrame(() => {
        if (focusSelector) {
          document.querySelector(focusSelector)?.focus({ preventScroll: true });
        }
      });
      return;
    }

    const transition = document.startViewTransition(() => {
      flushSync(updateFn);
    });
    transition.finished.finally(() => {
      if (focusSelector) {
        document.querySelector(focusSelector)?.focus({ preventScroll: true });
      }
    });
  }, []);

  const openDemoPlanner = useCallback(
    (event) => {
      if (event) event.preventDefault();
      setMenuOpen(false);
      if (window.location.hash !== "#/plan-demo") {
        window.history.pushState(null, "", "#/plan-demo");
      }
      runViewTransition(() => {
        setRoute({ view: "planner", token: null });
      }, "#planner-heading");
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [runViewTransition]
  );

  const navigateHome = useCallback(
    (targetHash = "#home", event) => {
      if (page === "home") return;
      if (event) event.preventDefault();
      setMenuOpen(false);
      window.history.pushState(null, "", `/${targetHash}`);
      runViewTransition(() => {
        setRoute({ view: "home", token: null });
      });
      requestAnimationFrame(() => {
        if (targetHash && targetHash !== "#home") {
          const el = document.querySelector(targetHash);
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
            return;
          }
        }
        window.scrollTo({ top: 0, behavior: "auto" });
      });
    },
    [page, runViewTransition]
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = resolveRoute();
      setRoute(next);
      if (next.view === "planner") {
        window.scrollTo({ top: 0, behavior: "auto" });
        requestAnimationFrame(() => {
          document.querySelector("#planner-heading")?.focus({ preventScroll: true });
        });
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleHeroPointerMove = (event) => {
    if (event.pointerType !== "mouse" || !heroRef.current || motionPaused) return;
    const bounds = heroRef.current.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    heroRef.current.style.setProperty("--pointer-x", `${x * 100}%`);
    heroRef.current.style.setProperty("--pointer-y", `${y * 100}%`);
    heroRef.current.style.setProperty("--pointer-shift-x", `${(x - 0.5) * -18}px`);
    heroRef.current.style.setProperty("--pointer-shift-y", `${(y - 0.5) * -12}px`);
  };

  const resetHeroPointer = () => {
    if (!heroRef.current) return;
    heroRef.current.style.setProperty("--pointer-x", "68%");
    heroRef.current.style.setProperty("--pointer-y", "56%");
    heroRef.current.style.setProperty("--pointer-shift-x", "0px");
    heroRef.current.style.setProperty("--pointer-shift-y", "0px");
  };

  const handleCardPointerMove = (event) => {
    if (event.pointerType !== "mouse") return;
    const card = event.currentTarget;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - bounds.left}px`);
    card.style.setProperty("--my", `${event.clientY - bounds.top}px`);
  };

  useEffect(() => {
    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      CSS.supports("animation-timeline", "scroll()");
    const supportsViewTimeline =
      typeof CSS !== "undefined" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)");
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const items = Array.from(document.querySelectorAll(".reveal"));

    const revealVisibleOrPassed = () => {
      const thresholdY = window.innerHeight * 0.96;
      items.forEach((item) => {
        if (!item.classList.contains("in") && item.getBoundingClientRect().top <= thresholdY) {
          item.classList.add("in");
        }
      });
    };

    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (heroRef.current) {
        const progress = Math.min(1, Math.max(0, y / (heroRef.current.offsetHeight * 0.7 || 1)));
        heroRef.current.style.setProperty("--sun-progress", String(progress));
      }
      revealVisibleOrPassed();

      if (!supportsScrollTimeline) {
        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        const scale = scrollable > 0 ? Math.min(1, Math.max(0, y / scrollable)) : 0;
        document.documentElement.style.setProperty("--scroll-scale", String(scale));
      }

      if (
        !supportsViewTimeline &&
        !prefersReducedMotion &&
        !motionPaused &&
        heroRef.current &&
        parallaxRef.current
      ) {
        const heroHeight = heroRef.current.offsetHeight || 800;
        const ratio = Math.min(1, Math.max(0, y / heroHeight));
        parallaxRef.current.style.transform = `translate3d(0, ${ratio * -64}px, 0) scale(${1 + ratio * 0.06})`;
        parallaxRef.current.style.opacity = String(1 - ratio * 0.55);
      }
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    if (page !== "home") {
      return () => window.removeEventListener("scroll", onScroll);
    }

    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("in"));
      return () => window.removeEventListener("scroll", onScroll);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    items.forEach((item) => observer.observe(item));

    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [motionPaused, page]);

  return (
    <div className={`site-shell ${motionPaused ? "motion-paused" : ""}`}>
      <div className="scroll-progress" aria-hidden="true" />

      <header className={`topbar ${scrolled ? "scrolled" : ""}`}>
        <nav className="wrap nav" aria-label="Main navigation">
          <a
            className="brand"
            href="#home"
            aria-label="Ai-Rise home"
            onClick={(e) => navigateHome("#home", e)}
          >
            <BrandMark />
            <span>
              Ai-<em>Rise</em>
            </span>
          </a>
          <button
            type="button"
            className="menu-btn"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? "×" : "☰"}
          </button>
          <div
            className={`nav-links ${menuOpen ? "open" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            <a href="#about" onClick={(e) => navigateHome("#about", e)}>
              About
            </a>
            <a href="#services" onClick={(e) => navigateHome("#services", e)}>
              Services
            </a>
            <a href="#work" onClick={(e) => navigateHome("#work", e)}>
              Our work
            </a>
            <a href="#why" onClick={(e) => navigateHome("#why", e)}>
              Why Ai-Rise
            </a>
            <a
              className="nav-cta"
              href="#/plan-demo"
              onClick={openDemoPlanner}
            >
              Free demo&nbsp; ↗
            </a>
          </div>
        </nav>
      </header>

      <main>
        {page === "planner" ? (
          <DemoPlanner
            onBackHome={() => navigateHome("#demo")}
            onCardPointerMove={handleCardPointerMove}
          />
        ) : page === "delivery" ? (
          <ClientDelivery
            token={route.token}
            onBackHome={() => navigateHome("#home")}
          />
        ) : (
          <>
        <section
          className="hero"
          id="home"
          ref={heroRef}
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={resetHeroPointer}
        >
          <div className="sunrise-stage" aria-hidden="true">
            <div className="sunrise-parallax" ref={parallaxRef}>
              <div className="solar-sky" />
              <div className="hero-sunrise">
                <svg viewBox="0 0 800 360" role="presentation" focusable="false">
                  <defs>
                    <clipPath id="hero-horizon-clip">
                      <path d="M0 0H800V270 Q400 218 0 270Z" />
                    </clipPath>
                    <radialGradient id="hero-sun-fill" cx="50%" cy="85%" r="70%">
                      <stop offset="0%" stopColor="#ffad36" stopOpacity=".32" />
                      <stop offset="65%" stopColor="#b65b12" stopOpacity=".12" />
                      <stop offset="100%" stopColor="#ff9b20" stopOpacity=".04" />
                    </radialGradient>
                    <linearGradient id="hero-sun-edge" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#fff4cf" />
                      <stop offset="55%" stopColor="#ffbf48" />
                      <stop offset="100%" stopColor="#e87814" />
                    </linearGradient>
                    <filter id="hero-edge-glow" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="5" />
                    </filter>
                  </defs>
                  <g clipPath="url(#hero-horizon-clip)">
                    <g className="hero-sun-disc">
                      <circle cx="400" cy="216" r="112" fill="url(#hero-sun-fill)" />
                      <circle cx="400" cy="216" r="112" fill="none" stroke="#ff8a13" strokeWidth="6" opacity=".65" filter="url(#hero-edge-glow)" />
                      <circle cx="400" cy="216" r="112" fill="none" stroke="url(#hero-sun-edge)" strokeWidth="2.5" />
                    </g>
                  </g>
                  <path d="M35 266 Q400 220 765 266 Q400 228 35 266Z" fill="#f7dcab" opacity=".8" />
                </svg>
              </div>
            </div>
          </div>

          <div className="wrap">
            <div className="hero-copy">
              <div className="eyebrow">A smarter way forward</div>
              <h1>
                Make your next move
                <br />
                your biggest <span>rise.</span>
              </h1>
              <p className="hero-sub">
                Connecting Businesses with AI to Rise Higher. We bring ambitious
                ideas to life with thoughtful technology and creative execution.
              </p>
              <div className="actions">
                <a className="btn" href="#services">
                  Explore what we do <span className="arrow">↗</span>
                </a>
                <a className="btn btn-ghost" href="#demo">
                  Get a free demo <span className="arrow">→</span>
                </a>
              </div>
              <p className="hero-note">WEB · AI · AUTOMATION · CREATIVE</p>
            </div>
          </div>

          <a className="scroll-cue" href="#about">
            Scroll to explore
          </a>
        </section>

        <div className="ticker">
          <div className="ticker-viewport" aria-hidden="true">
            <div className="ticker-track">
              {[0, 1].map((dup) => (
                <div className="ticker-group" key={dup}>
                  {TICKER_ITEMS.map((item, idx) => (
                    <span key={`${dup}-${idx}`}>
                      {item} <b>✳</b>
                    </span>
                  ))}
                  {TICKER_ITEMS.map((item, idx) => (
                    <span key={`${dup}-b-${idx}`}>
                      {item} <b>✳</b>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="motion-toggle"
            onClick={() => setMotionPaused((prev) => !prev)}
          >
            {motionPaused ? "Play motion" : "Pause motion"}
          </button>
        </div>

        <section className="section" id="about">
          <div className="wrap about-grid">
            <div className="about-copy reveal">
              <div className="eyebrow">A little about us</div>
              <h2>
                Rise with the
                <br />
                right <span>ideas.</span>
              </h2>
              <p>
                At Ai-Rise, we make modern technology feel practical, creative
                and human. We help businesses build a clearer online presence,
                work more efficiently and find fresh ways to connect with
                customers.
              </p>
              <p>
                From your first website to custom AI tools,{" "}
                <strong>
                  we turn big possibilities into useful progress
                </strong>
                —one thoughtful step at a time.
              </p>
              <a className="btn btn-ghost" href="#contact">
                Meet your next partner <span className="arrow">→</span>
              </a>
            </div>
            <div
              className="about-art reveal"
              aria-label="Illustration of the Ai-Rise rising sun logo"
            >
              <div className="about-rays" aria-hidden="true" />
              <span className="stat">01 — THE NEXT CHAPTER</span>
              <img
                className="about-logo-echo"
                src="/ai-rise-logo.png"
                alt=""
              />
              <span className="art-label">
                Good ideas deserve to go further.
              </span>
            </div>
          </div>
        </section>

        <section className="section services" id="services">
          <div className="wrap">
            <div className="section-head reveal">
              <div>
                <div className="eyebrow">What we can build together</div>
                <h2>
                  Services for your
                  <br />
                  next <span>chapter.</span>
                </h2>
              </div>
              <p className="section-intro">
                A considered mix of digital craft and practical AI—shaped around
                your goals, your people and where you want to go.
              </p>
            </div>
            <div className="service-grid">
              <article
                className="service-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="service-no">
                  <span>01 / DIGITAL</span>
                  <i>↗</i>
                </div>
                <h3>Website Development</h3>
                <p>
                  Fast, thoughtful websites that tell your story and make it
                  easy for people to take the next step.
                </p>
              </article>
              <article
                className="service-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="service-no">
                  <span>02 / CONVERSATION</span>
                  <i>↗</i>
                </div>
                <h3>AI Agents &amp; Chatbots</h3>
                <p>
                  Helpful digital assistants that answer common questions and
                  make every interaction feel simpler.
                </p>
              </article>
              <article
                className="service-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="service-no">
                  <span>03 / WORKFLOWS</span>
                  <i>↗</i>
                </div>
                <h3>AI Automation</h3>
                <p>
                  Connect everyday tools and streamline repeat tasks, so your
                  team has more room for meaningful work.
                </p>
              </article>
              <article
                className="service-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="service-no">
                  <span>04 / VISIBILITY</span>
                  <i>↗</i>
                </div>
                <h3>Social Media &amp; PR</h3>
                <p>
                  Consistent social storytelling and thoughtful communications
                  that help your brand find its voice.
                </p>
              </article>
              <article
                className="service-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="service-no">
                  <span>05 / STORYTELLING</span>
                  <i>↗</i>
                </div>
                <h3>AI Video Creation</h3>
                <p>
                  Engaging walkthrough videos that introduce your product,
                  explain your service and show how it works.
                </p>
              </article>
              <article
                className="service-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="service-no">
                  <span>06 / COLLABORATION</span>
                  <i>↗</i>
                </div>
                <h3>A personal approach</h3>
                <p>
                  Clear communication and creative problem solving, from the
                  first conversation through launch.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section process" id="process">
          <div className="wrap">
            <div className="section-head reveal">
              <div>
                <div className="eyebrow">Simple by design</div>
                <h2>
                  From first chat
                  <br />
                  to <span>forward.</span>
                </h2>
              </div>
              <p className="section-intro">
                Good projects should feel clear. Here’s how we turn a first
                conversation into something useful for your business.
              </p>
            </div>
            <div className="process-grid">
              <article
                className="process-step spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <span className="process-index">
                  01 <i>✳</i>
                </span>
                <h3>We listen</h3>
                <p>
                  We learn about your business, the people you serve and what
                  you’d like to improve.
                </p>
                <span className="process-line" />
              </article>
              <article
                className="process-step spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <span className="process-index">
                  02 <i>✳</i>
                </span>
                <h3>We shape a plan</h3>
                <p>
                  We share a clear direction and practical next steps, shaped
                  around your goals.
                </p>
                <span className="process-line" />
              </article>
              <article
                className="process-step spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <span className="process-index">
                  03 <i>✳</i>
                </span>
                <h3>We make it happen</h3>
                <p>
                  We build, refine and keep you in the loop all the way through
                  launch.
                </p>
                <span className="process-line" />
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="work">
          <div className="wrap">
            <div className="section-head reveal">
              <div>
                <div className="eyebrow">Possibility, made tangible</div>
                <h2>
                  A glimpse of
                  <br />
                  what’s <span>possible.</span>
                </h2>
              </div>
              <p className="section-intro">
                Every business is different. Here are a few ways we can bring a
                digital idea to life.
              </p>
            </div>
            <div className="work-layout">
              <article
                className="work-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="work-visual" />
                <div className="work-copy">
                  <small>CONCEPT 01</small>
                  <span className="work-type">Web experience</span>
                  <h3>A clearer first impression</h3>
                  <p>
                    A refined home for a growing brand, designed around its
                    customers.
                  </p>
                </div>
              </article>
              <article
                className="work-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="work-visual" />
                <div className="work-copy">
                  <small>CONCEPT 02</small>
                  <span className="work-type">AI assistant</span>
                  <h3>Helpful, around the clock</h3>
                  <p>
                    A conversational guide that helps customers find their way.
                  </p>
                </div>
              </article>
              <article
                className="work-card spotlight-card reveal"
                onPointerMove={handleCardPointerMove}
              >
                <div className="work-visual" />
                <div className="work-copy">
                  <small>CONCEPT 03</small>
                  <span className="work-type">Product walkthrough</span>
                  <h3>Complex made simple</h3>
                  <p>
                    A friendly video that shows a product in its best light.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section why" id="why">
          <div className="wrap why-layout">
            <div className="reveal">
              <div className="eyebrow">The Ai-Rise difference</div>
              <h2>
                Good work.
                <br />
                Good people.
                <br />
                <span>Forward motion.</span>
              </h2>
            </div>
            <div className="why-list reveal">
              <article className="why-item">
                <span className="num">01</span>
                <div>
                  <h3>Built around your business</h3>
                  <p>
                    We start by listening, then shape the work to fit your goals
                    and your customers.
                  </p>
                </div>
              </article>
              <article className="why-item">
                <span className="num">02</span>
                <div>
                  <h3>Technology with a purpose</h3>
                  <p>
                    Every tool and idea earns its place by making something
                    better or easier.
                  </p>
                </div>
              </article>
              <article className="why-item">
                <span className="num">03</span>
                <div>
                  <h3>Creative meets practical</h3>
                  <p>
                    Thoughtful design and useful technology work together from
                    day one.
                  </p>
                </div>
              </article>
              <article className="why-item">
                <span className="num">04</span>
                <div>
                  <h3>Clear from start to finish</h3>
                  <p>
                    A straightforward process, open communication and a shared
                    sense of direction.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="demo">
          <div className="wrap">
            <div className="demo-box reveal">
              <img
                className="demo-logo-bg"
                src="/ai-rise-logo.png"
                alt=""
                aria-hidden="true"
              />
              <div className="demo-copy">
                <div className="eyebrow">No pressure, just possibilities</div>
                <h2>
                  See what AI could
                  <br />
                  do for <span>you.</span>
                </h2>
                <p>
                  Tell us a little about your business. We’ll talk through your
                  goals and show you a practical idea tailored to your next
                  step.
                </p>
              </div>
              <a
                className="btn"
                href="#/plan-demo"
                onClick={openDemoPlanner}
              >
                Let’s plan your free demo <span className="arrow">↗</span>
              </a>
            </div>
          </div>
        </section>

        <section className="section contact" id="contact">
          <div className="wrap contact-layout">
            <div className="reveal">
              <div className="eyebrow">Let’s start a conversation</div>
              <h2>
                Your next great idea starts <span>here.</span>
              </h2>
              <a className="contact-link" href="mailto:info@ai-rise.in">
                info@ai-rise.in <span>↗</span>
              </a>
            </div>
            <p className="contact-note reveal">
              Have a project in mind, a question about AI, or simply want to say
              hello? Drop us a note and let’s explore what we can make possible
              together.
            </p>
          </div>
        </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="wrap footer-row">
          <a
            className="brand"
            href="#home"
            onClick={(e) => navigateHome("#home", e)}
          >
            <BrandMark />
            <span>
              Ai-<em>Rise</em>
            </span>
          </a>
          <p>Connecting Businesses with AI to Rise Higher.</p>
          <a href="mailto:info@ai-rise.in">
            © <span>{new Date().getFullYear()}</span> Ai-Rise · Made for what’s
            next
          </a>
        </div>
      </footer>
    </div>
  );
}
