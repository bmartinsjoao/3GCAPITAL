(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const wholeMoney = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
  const percentage = (value) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value);

  // Abertura original, com remoção de segurança e respeito a movimento reduzido.
  const pre = $('#pre');
  const dismissPreloader = () => pre?.remove();
  if (motion.matches || window.location.hash) dismissPreloader();
  else {
    pre?.addEventListener('animationend', (event) => {
      if (event.animationName === 'wipe') dismissPreloader();
    });
    window.setTimeout(dismissPreloader, 6200);
  }

  const menuButton = $('.menu-toggle');
  const nav = $('#primary-nav');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  };
  menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) return;
    const wasOpen = document.body.classList.contains('menu-open');
    setMenu(false);
    if (wasOpen) {
      const section = $(link.getAttribute('href'));
      section?.setAttribute('tabindex', '-1');
      section?.focus({ preventScroll: true });
    }
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
      setMenu(false);
      menuButton.focus();
    }
    if (event.key === 'Tab' && document.body.classList.contains('menu-open')) {
      const targets = [...$('.header-inner').querySelectorAll('a, button')];
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  const mobile = window.matchMedia('(max-width: 800px)');
  mobile.addEventListener('change', () => setMenu(false));

  // Scroll Expand, adaptado para JS nativo da interação em:
  // https://reactbits.dev/animations/scroll-expand
  const expand = $('[data-scroll-expand]');
  const header = $('#site-header');
  const progressBar = $('#page-progress');
  const navLinks = [...nav.querySelectorAll('a')];
  const sections = navLinks.map((link) => $(link.getAttribute('href')));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let ticking = false;
  const updateScroll = () => {
    const y = window.scrollY;
    const height = window.innerHeight;
    const pageTravel = document.documentElement.scrollHeight - height;
    header.classList.toggle('scrolled', y > 36);
    progressBar.style.transform = `scaleX(${pageTravel > 0 ? clamp(y / pageTravel, 0, 1) : 0})`;
    let active = null;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top < height * 0.45) active = index;
    });
    navLinks.forEach((link, index) => {
      if (index === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (expand && !motion.matches) {
      const rect = expand.getBoundingClientRect();
      if (rect.top < height && rect.bottom > 0) {
        const travel = Math.max(1, rect.height - height);
        const progress = clamp(-rect.top / (travel * 0.85), 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        const inset = mobile.matches ? 6 : 12;
        const startHeight = mobile.matches ? 65 : 68;
        expand.style.setProperty('--expand-inset', `${inset * (1 - eased)}%`);
        expand.style.setProperty('--expand-radius', `${(mobile.matches ? 24 : 36) * (1 - eased)}px`);
        expand.style.setProperty('--expand-height', `${startHeight + (100 - startHeight) * eased}%`);
        expand.style.setProperty('--image-scale', String(1.15 - 0.15 * eased));
        expand.style.setProperty('--caption-opacity', String(1 - clamp(progress * 3, 0, 1)));
      }
    }
    ticking = false;
  };
  const requestScrollUpdate = () => {
    if (!ticking) { ticking = true; window.requestAnimationFrame(updateScroll); }
  };
  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  motion.addEventListener('change', requestScrollUpdate);
  updateScroll();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
  }

  // Parâmetros demonstrativos; taxas reais dependem da proposta da administradora.
  const plans = {
    imovel: { name: 'Um imóvel', min: 100000, max: 1000000, step: 10000, credit: 300000, termMin: 60, termMax: 240, term: 180, labels: ['R$ 100 mil', 'R$ 1 milhão'] },
    veiculo: { name: 'Um veículo', min: 30000, max: 300000, step: 5000, credit: 80000, termMin: 36, termMax: 120, term: 84, labels: ['R$ 30 mil', 'R$ 300 mil'] },
    servico: { name: 'Um serviço', min: 10000, max: 150000, step: 5000, credit: 30000, termMin: 24, termMax: 60, term: 48, labels: ['R$ 10 mil', 'R$ 150 mil'] }
  };
  const credit = $('#credit');
  const term = $('#term');
  const adminRate = $('#admin-rate');
  const reserveRate = $('#reserve-rate');
  let selectedGoal = 'imovel';
  let currentSimulation = null;
  let requestedSimulation = null;
  const paintRange = (range) => range.style.setProperty('--range-progress', `${(Number(range.value) - Number(range.min)) / (Number(range.max) - Number(range.min)) * 100}%`);
  const updateSimulation = () => {
    if (!adminRate.checkValidity() || !reserveRate.checkValidity()) {
      $('#monthly-value').textContent = 'Revise as taxas';
      currentSimulation = null;
      return;
    }
    const value = Number(credit.value);
    const months = Number(term.value);
    const admin = value * Number(adminRate.value) / 100;
    const reserve = value * Number(reserveRate.value) / 100;
    const total = value + admin + reserve;
    currentSimulation = { goal: plans[selectedGoal].name, value, months, adminRate: Number(adminRate.value), reserveRate: Number(reserveRate.value), monthly: total / months };
    $('#credit-value').textContent = wholeMoney(value);
    $('#term-value').textContent = `${months} meses`;
    $('#monthly-value').textContent = money(total / months);
    $('#result-credit').textContent = money(value);
    $('#result-term').textContent = `${months} meses`;
    $('#result-admin-rate').textContent = `(${percentage(Number(adminRate.value))}%)`;
    $('#result-reserve-rate').textContent = `(${percentage(Number(reserveRate.value))}%)`;
    $('#result-admin').textContent = money(admin);
    $('#result-reserve').textContent = money(reserve);
    $('#result-total').textContent = money(total);
    paintRange(credit);
    paintRange(term);
  };
  $('#simulator-form').addEventListener('input', updateSimulation);
  $('#simulator-form').addEventListener('submit', (event) => event.preventDefault());
  document.querySelectorAll('input[name="goal"]').forEach((radio) => radio.addEventListener('change', () => {
    selectedGoal = radio.value;
    const plan = plans[selectedGoal];
    Object.assign(credit, { min: plan.min, max: plan.max, step: plan.step, value: plan.credit });
    Object.assign(term, { min: plan.termMin, max: plan.termMax, value: plan.term });
    $('#credit-min').textContent = plan.labels[0];
    $('#credit-max').textContent = plan.labels[1];
    $('#term-min').textContent = `${plan.termMin} meses`;
    $('#term-max').textContent = `${plan.termMax} meses`;
    updateSimulation();
  }));
  $('#simulation-cta').addEventListener('click', (event) => {
    if (!currentSimulation) {
      event.preventDefault();
      $('.simulation-assumptions').open = true;
      $('#simulator-form').reportValidity();
      return;
    }
    requestedSimulation = { ...currentSimulation };
    $('#consulting-goal').value = requestedSimulation.goal;
  });
  $('#consulting-goal').addEventListener('change', () => { requestedSimulation = null; });
  updateSimulation();

  // Os formulários só preparam uma mensagem local, que o visitante pode revisar.
  const dialog = $('#message-dialog');
  const message = $('#prepared-message');
  const status = $('#copy-status');
  const copyButton = $('#copy-message');
  const prepareMessage = (text) => {
    message.value = text;
    status.textContent = 'Copie a mensagem e cole na conversa com a equipe.';
    copyButton.textContent = 'Copiar mensagem';
    dialog.showModal();
    document.body.classList.add('dialog-open');
  };
  $('#sale-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    prepareMessage(`Olá, 3G Capital! Gostaria de avaliar a transferência da minha carta de consórcio.\n\nAdministradora: ${String(data.get('administrator')).trim()}\nValor da carta: ${money(Number(data.get('credit')))}\nSituação: ${data.get('status')}${String(data.get('observation')).trim() ? `\nObservações: ${String(data.get('observation')).trim()}` : ''}\n\nQuero entender as condições e os próximos passos da avaliação.`);
  });
  $('#consulting-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    let text = `Olá, 3G Capital! Meu nome é ${String(data.get('name')).trim()} e gostaria de uma consultoria gratuita.\n\nMeu interesse: ${data.get('goal')}.`;
    if (requestedSimulation) {
      const s = requestedSimulation;
      text += `\n\nExemplo que explorei no simulador:\nCrédito: ${money(s.value)}\nPrazo: ${s.months} meses\nParcela estimada: ${money(s.monthly)}\nAdministração total: ${percentage(s.adminRate)}%\nFundo de reserva: ${percentage(s.reserveRate)}%\nEstou ciente de que estes valores são ilustrativos.`;
    }
    if (String(data.get('message')).trim()) text += `\n\nMeu objetivo: ${String(data.get('message')).trim()}`;
    prepareMessage(text);
  });
  $('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
  const copyMessage = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(message.value);
      status.textContent = 'Mensagem copiada. Cole o texto na conversa do WhatsApp.';
      copyButton.textContent = 'Mensagem copiada';
    } catch {
      message.focus();
      message.select();
      status.textContent = 'Selecione e copie o texto acima para colar no WhatsApp.';
    }
  };
  copyButton.addEventListener('click', copyMessage);
  $('#open-whatsapp').addEventListener('click', () => { void copyMessage(); });
  $('#year').textContent = String(new Date().getFullYear());
})();
