(() => {
  'use strict';

  // ═══════ CONFIGURATION ═══════
  // Centralizes all magic numbers and settings in one place
  const CONFIG = {
    waNumber: document.body.dataset.waNumber || '',
    maxItemQty: 9,
    navScrollThreshold: 100,
    navHeight: 70,
    parallaxFactor: 0.15,
    reveal: { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    counterThreshold: 0.5,
    selectableCardSelectors: [
      '.size-card',
      '.duo-row.fruto-chip',
      '.healthy-row.fruto-chip',
    ],
  };

  // ═══════ PRODUCT DATA — single source of truth ═══════
  const PRODUCTS = [
    { name: 'Pasas rubias',            price50: 2.50, price100:  5.00, premium: false, img: 'assets/img/p-pasas.png',     photo: 'assets/img/photo-pasas.png'                  },
    { name: 'Maní',                    price50: 1.00, price100:  2.00, premium: false, img: 'assets/img/p-mani.png',      photo: 'assets/img/photo-mani.png'                   },
    { name: 'Arándanos deshidratados', price50: 2.50, price100:  5.00, premium: false, img: 'assets/img/p-arandanos.png', photo: 'assets/img/photo-arandanos.png'              },
    { name: 'Nueces',                  price50: 4.00, price100:  8.00, premium: true,  img: 'assets/img/walnut.svg',      photo: 'assets/campaign/protagonista-nueces.jpeg'    },
    { name: 'Pecanas',                 price50: 4.00, price100:  8.00, premium: true,  img: 'assets/img/p-pecanas.png',   photo: 'assets/img/photo-pecanas.png'                },
    { name: 'Almendras',               price50: 3.50, price100:  7.00, premium: true,  img: 'assets/img/p-almendras.png', photo: 'assets/img/photo-almendras.png'              },
  ];

  // ═══════ DOM HELPERS ═══════
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  // ═══════ CART STATE ═══════
  const cart = new Map();

  /**
   * Calculates cart totals from current state.
   * Single source of truth — used by both updateCart() and sendToWa().
   */
  function getCartTotals() {
    const items = [...cart.values()];
    const count = items.reduce((s, i) => s + (i.qty || 1), 0);
    const total = items.reduce((s, i) => s + i.price * (i.qty || 1), 0);
    return { items, count, total };
  }

  /**
   * Toggles an item in/out of the cart.
   * Replaces 3 duplicated toggle patterns throughout the codebase.
   */
  function toggleCartItem(el) {
    const name = el.dataset.name;
    const price = parseFloat(el.dataset.price);
    if (!name || isNaN(price)) return;

    if (cart.has(name)) {
      cart.delete(name);
      el.classList.remove('on');
      el.setAttribute('aria-pressed', 'false');
      const qtyEl = $('.qty-val', el);
      if (qtyEl) qtyEl.textContent = '1';
    } else {
      cart.set(name, { name, price, qty: 1 });
      el.classList.add('on');
      el.setAttribute('aria-pressed', 'true');
    }
    updateCart();
  }

  /** Updates the sticky cart UI with current totals. */
  function updateCart() {
    const { count, total } = getCartTotals();
    $('#cartCount').textContent = count === 1 ? '1 producto' : `${count} productos`;
    $('#cartTotal').textContent = `S/ ${total.toFixed(2)}`;
  }

  /** Builds the WhatsApp message and opens the chat. */
  function sendToWa() {
    if (cart.size === 0) {
      alert('Selecciona al menos un producto para enviar tu pedido.');
      return;
    }
    if (!/^\d{9,15}$/.test(CONFIG.waNumber)) {
      alert('No se configuró correctamente el número de WhatsApp.');
      return;
    }
    const { items, total } = getCartTotals();
    const lines = items.map(i => {
      const qty = i.qty || 1;
      const subtotal = (i.price * qty).toFixed(2);
      return qty > 1
        ? `• ${i.name} ×${qty} — S/ ${subtotal}`
        : `• ${i.name} — S/ ${subtotal}`;
    }).join('\n');

    const msg = `¡Hola Healthy Life! 🌰\nQuisiera pedir:\n\n${lines}\n\nTotal estimado: S/ ${total.toFixed(2)}\n\n¿Me ayudan con la coordinación del envío?`;
    window.open(`https://wa.me/${CONFIG.waNumber}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  // ═══════ RENDERERS ═══════

  /** Renders the "Tu favorito" interactive grid in the configurator. */
  function renderFavGrid() {
    const grid = $('#favGrid');
    if (!grid) return;

    grid.innerHTML = PRODUCTS.map(p => `
      <div class="fruto-chip" role="button" tabindex="0"
           data-name="${p.name}" data-price="${p.price50}"
           aria-pressed="false"
           aria-label="${p.name} — S/ ${p.price50.toFixed(2)} por 50 gr">
        <div class="chip-dot" style="background-image:url('${p.img}')"></div>
        <div class="chip-info">
          <div class="chip-name">${p.name}</div>
          <div class="chip-price">50 gr · S/ ${p.price50.toFixed(2)}</div>
        </div>
        <div class="chip-qty">
          <button class="qty-btn" data-action="minus" aria-label="Reducir cantidad de ${p.name}">−</button>
          <span class="qty-val">1</span>
          <button class="qty-btn" data-action="plus" aria-label="Aumentar cantidad de ${p.name}">+</button>
        </div>
      </div>`).join('');
    const ensureSelected = (el) => {
      const name = el.dataset.name;
      const price = parseFloat(el.dataset.price);
      if (!name || isNaN(price)) return null;
      if (!cart.has(name)) {
        cart.set(name, { name, price, qty: 1 });
        el.classList.add('on');
        el.setAttribute('aria-pressed', 'true');
      }
      return cart.get(name);
    };

    grid.addEventListener('click', (e) => {
      const chip = e.target.closest('.fruto-chip');
      if (!chip) return;
      const qtyBtn = e.target.closest('.qty-btn');
      if (!qtyBtn) {
        toggleCartItem(chip);
        return;
      }

      e.stopPropagation();
      const item = ensureSelected(chip);
      if (!item) return;
      if (qtyBtn.dataset.action === 'plus') {
        item.qty = Math.min(item.qty + 1, CONFIG.maxItemQty);
      } else {
        item.qty -= 1;
        if (item.qty <= 0) {
          cart.delete(item.name);
          chip.classList.remove('on');
          chip.setAttribute('aria-pressed', 'false');
          $('.qty-val', chip).textContent = '1';
          updateCart();
          return;
        }
      }
      $('.qty-val', chip).textContent = item.qty;
      updateCart();
    });

    grid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const chip = e.target.closest('.fruto-chip');
      if (!chip || e.target.closest('.qty-btn')) return;
      e.preventDefault();
      toggleCartItem(chip);
    });
  }

  /** Renders the individual fruits showcase section. */
  function renderFrutos() {
    const grid = $('#frutosGrid');
    if (!grid) return;

    grid.innerHTML = PRODUCTS.map(p => `
      <div class="fruto${p.premium ? ' premium' : ''}">
        <div class="fruto-img">
          <img src="${p.photo}" alt="${p.name}" loading="lazy" decoding="async">
        </div>
        <h4>${p.name}</h4>
        <p class="prices">50 gr · <b>S/ ${p.price50.toFixed(2)}</b><br/>100 gr · <b>S/ ${p.price100.toFixed(2)}</b></p>
      </div>`).join('');
  }

  // ═══════ GENERIC TOGGLE BINDING ═══════
  /**
   * Binds click + keyboard toggle to all elements matching a selector.
   * Adds ARIA role and tabindex for accessibility.
   */
  function initToggleListeners(selector) {
    $$(selector).forEach(el => {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-pressed', 'false');

      el.addEventListener('click', () => toggleCartItem(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleCartItem(el);
        }
      });
    });
  }

  // ═══════ SMOOTH SCROLL ═══════
  function initSmoothScroll() {
    $$('a[href^="#"]').forEach(a => {
      a.addEventListener('click', (e) => {
        const href = a.getAttribute('href');
        if (!href || href === '#') return;
        const target = $(href);
        if (target) {
          e.preventDefault();
          window.scrollTo({ top: target.offsetTop - CONFIG.navHeight, behavior: 'smooth' });
          $('.nav-links')?.classList.remove('open');
          $('.mobile-toggle')?.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  // ═══════ MOBILE MENU ═══════
  function initMobileMenu() {
    const toggle = $('.mobile-toggle');
    const navLinks = $('.nav-links');
    if (!toggle || !navLinks) return;

    toggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) {
        navLinks.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });

    document.addEventListener('click', (e) => {
      if (!navLinks.classList.contains('open')) return;
      const clickedInsideNav = navLinks.contains(e.target) || toggle.contains(e.target);
      if (!clickedInsideNav) {
        navLinks.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1024 && navLinks.classList.contains('open')) {
        navLinks.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    }, { passive: true });
  }

  // ═══════ CART CTA BINDING ═══════
  function initCartCta() {
    const cta = $('#cartCta');
    if (!cta) return;
    cta.addEventListener('click', (e) => {
      e.preventDefault();
      sendToWa();
    });
  }

  // ═══════ SCROLL REVEAL ANIMATIONS ═══════
  function initReveal() {
    const revealSelectors = [
      '.section-head', '.mix-card', '.fruto', '.reel',
      '.config-card', '.why-card', '.step', '.testi',
      '.trust-card', '.about-hero', '.hero-proof',
      '.hero-values', '.social-bar', '.footer-cta',
      '.mixes-poster', '.config-poster', '.about-hero-logo',
      '.campaign-copy', '.campaign-tile', '.hero-mini-shot',
      '.study-copy', '.study-card',
    ];

    revealSelectors.forEach(sel => {
      $$(sel).forEach((el, i) => {
        el.classList.add('reveal');
        const delay = Math.min(i, 4);
        if (delay > 0) el.classList.add(`reveal-delay-${delay}`);
      });
    });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: CONFIG.reveal.threshold,
      rootMargin: CONFIG.reveal.rootMargin,
    });

    function revealVisibleNow() {
      $$('.reveal:not(.visible)').forEach((el) => {
        const rect = el.getBoundingClientRect();
        const isVisible = rect.top < window.innerHeight && rect.bottom > 0;
        if (isVisible) {
          el.classList.add('visible');
          observer.unobserve(el);
        }
      });
    }

    $$('.reveal').forEach(el => observer.observe(el));
    revealVisibleNow();
    window.setTimeout(revealVisibleNow, 80);
  }

  // ═══════ ANIMATED COUNTERS ═══════
  function animateValue(el, start, end, duration, prefix = '', decimals = 0, suffix = '') {
    const startTime = performance.now();
    function update(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      const current = start + (end - start) * eased;
      el.textContent = prefix + current.toFixed(decimals) + suffix;
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  function initCounters() {
    const counters = $$('.social-bar .stat .n');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const text = el.textContent.trim();

          if (text.includes('★')) {
            animateValue(el, 0, parseFloat(text.replace('★ ', '')), 1500, '★ ', 1);
          } else if (text.includes('%')) {
            animateValue(el, 0, parseInt(text), 1200, '', 0, '%');
          } else {
            const num = parseInt(text);
            if (!isNaN(num)) animateValue(el, 0, num, 1000);
          }
          observer.unobserve(el);
        }
      });
    }, { threshold: CONFIG.counterThreshold });

    counters.forEach(el => observer.observe(el));
  }

  // ═══════ NAV SCROLL EFFECT ═══════
  // Uses CSS class toggle instead of inline style manipulation
  function initNavScroll() {
    const nav = $('.nav');
    if (!nav) return;

    window.addEventListener('scroll', () => {
      nav.classList.toggle('nav--scrolled', window.scrollY > CONFIG.navScrollThreshold);
    }, { passive: true });
  }

  // ═══════ PARALLAX HERO WATERMARK ═══════
  // Throttled with requestAnimationFrame to avoid layout thrashing
  function initParallax() {
    const watermark = $('.hero-watermark');
    if (!watermark) return;

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          watermark.style.transform = `translateY(${window.scrollY * CONFIG.parallaxFactor}px)`;
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  // ═══════ LAZY VIDEO LOADING ═══════
  // Videos load only when approaching the viewport, saving ~6.6MB on initial load
  function initLazyVideos() {
    const videos = $$('video[data-src]');
    if (!videos.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const video = entry.target;
          video.src = video.dataset.src;
          video.removeAttribute('data-src');
          video.load();
          observer.unobserve(video);
        }
      });
    }, { rootMargin: '300px' });

    videos.forEach(v => observer.observe(v));
  }

  function initVideoPlaybackManager() {
    const videos = $$('video');
    if (!videos.length) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.35 });
    videos.forEach((video) => observer.observe(video));
  }

  function initTiltCards() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(hover: none)').matches) return;

    $$('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-2px)`;
      });

      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  function initActiveNavLinks() {
    const sections = $$('section[id], footer[id]');
    const links = $$('.nav-links a[href^="#"]');
    if (!sections.length || !links.length) return;

    const idToLink = new Map();
    links.forEach((link) => {
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      idToLink.set(href.slice(1), link);
    });

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const activeId = visible.target.id;
      links.forEach((link) => {
        const isActive = link.getAttribute('href') === `#${activeId}`;
        link.classList.toggle('is-active', isActive);
        if (isActive) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: [0.2, 0.6] });

    sections.forEach((section) => {
      if (idToLink.has(section.id)) observer.observe(section);
    });
  }

  // ═══════ INITIALIZE EVERYTHING ═══════
  renderFavGrid();
  renderFrutos();

  CONFIG.selectableCardSelectors.forEach(initToggleListeners);

  initSmoothScroll();
  initMobileMenu();
  initCartCta();
  initReveal();
  initCounters();
  initNavScroll();
  initParallax();
  initLazyVideos();
  initVideoPlaybackManager();
  initTiltCards();
  initActiveNavLinks();
})();
