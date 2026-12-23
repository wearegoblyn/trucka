const QUOTE_COPY = {
  seller: {
    head: "Get a number on your company.",
    sub: "We review the MC and reply within one business day.",
    mcLabel: "MC number",
    mcPlaceholder: "e.g. 1586626",
    extraLabel: "Timeline",
    options: ["As soon as possible", "Next 1 to 3 months", "Just exploring"],
    submit: "Request a valuation",
  },
  buyer: {
    head: "Submit an MC for review",
    sub: "Or tell us what you need to access vetted listings.",
    mcLabel: "MC number, if you have one in mind",
    mcPlaceholder: "Optional",
    extraLabel: "Budget",
    options: ["Under $10,000", "$10,000 to $20,000", "$20,000 to $35,000", "Over $35,000"],
    submit: "Submit inquiry",
  },
} as const;

type QuoteKind = keyof typeof QUOTE_COPY;

function initMobileMenu() {
  const btn = document.querySelector<HTMLButtonElement>("[data-mobile-menu-btn]");
  const menu = document.querySelector<HTMLElement>("[data-mobile-menu]");
  if (!btn || !menu) return;

  const close = () => {
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  };

  btn.addEventListener("click", () => {
    const opening = menu.hidden;
    menu.hidden = !opening;
    btn.setAttribute("aria-expanded", String(opening));
  });

  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", close);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      close();
      btn.focus();
    }
  });
}

interface QuoteWidgetApi {
  widget: HTMLElement;
  setTab: (kind: QuoteKind) => void;
  reset: () => void;
}

function initQuoteWidget(widget: HTMLElement): QuoteWidgetApi | null {
  const form = widget.querySelector<HTMLFormElement>("[data-form-el]");
  const done = widget.querySelector<HTMLElement>("[data-done]");
  const tabsBar = widget.querySelector<HTMLElement>("[data-tabs-bar]");
  const tabs = widget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  const head = widget.querySelector<HTMLElement>("[data-head]");
  const sub = widget.querySelector<HTMLElement>("[data-sub]");
  const mcLabel = widget.querySelector<HTMLElement>("[data-mc-label]");
  const mcInput = form?.querySelector<HTMLInputElement>('input[name="mc"]');
  const extraLabel = widget.querySelector<HTMLElement>("[data-extra-label]");
  const extraSelect = widget.querySelector<HTMLSelectElement>("[data-extra-select]");
  const submitBtn = widget.querySelector<HTMLButtonElement>("[data-submit]");
  const resetBtn = widget.querySelector<HTMLButtonElement>("[data-reset-form]");

  if (!form || !done || !tabsBar || !head || !sub || !mcLabel || !mcInput || !extraLabel || !extraSelect || !submitBtn) {
    return null;
  }

  const setTab = (kind: QuoteKind) => {
    const copy = QUOTE_COPY[kind];
    widget.dataset.kind = kind;

    tabs.forEach((tab) => {
      tab.setAttribute("aria-selected", tab.dataset.tab === kind ? "true" : "false");
    });

    head.textContent = copy.head;
    sub.textContent = copy.sub;
    mcLabel.textContent = copy.mcLabel;
    mcInput.placeholder = copy.mcPlaceholder;
    extraLabel.textContent = copy.extraLabel;

    extraSelect.innerHTML = "";
    copy.options.forEach((optText) => {
      const option = document.createElement("option");
      option.value = optText;
      option.textContent = optText;
      extraSelect.appendChild(option);
    });

    submitBtn.textContent = copy.submit;
    submitBtn.classList.remove("btn-primary");
    submitBtn.classList.toggle("btn-buyer", kind === "buyer");
    submitBtn.classList.toggle("btn-seller", kind !== "buyer");
  };

  const reset = () => {
    form.reset();
    form.hidden = false;
    tabsBar.hidden = false;
    done.hidden = true;
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const nextTab = tab.dataset.tab === "buyer" ? "buyer" : "seller";
      setTab(nextTab);
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const payload: Record<string, string> = {};
    new FormData(form).forEach((value, key) => {
      payload[key] = String(value);
    });
    payload.kind = widget.dataset.kind || "seller";

    const endpoint = widget.dataset.endpoint;
    if (endpoint) {
      submitBtn.disabled = true;
      try {
        await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
        });
      } finally {
        submitBtn.disabled = false;
      }
    }

    form.hidden = true;
    tabsBar.hidden = true;
    done.hidden = false;
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", reset);
  }

  const initialTab: QuoteKind = widget.dataset.kind === "buyer" ? "buyer" : "seller";
  setTab(initialTab);

  return { widget, setTab, reset };
}

function initQuoteWidgets() {
  const apis: QuoteWidgetApi[] = [];
  document.querySelectorAll<HTMLElement>("[data-quote-widget]").forEach((el) => {
    const api = initQuoteWidget(el);
    if (api) apis.push(api);
  });

  if (apis.length === 0) return;

  const params = new URLSearchParams(window.location.search);
  const queryTab = params.get("tab");
  if (queryTab === "buyer" || queryTab === "seller") {
    apis[0].setTab(queryTab);
  }

  document.querySelectorAll<HTMLElement>("[data-focus-quote]").forEach((trigger) => {
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      const targetKind: QuoteKind = trigger.dataset.focusQuote === "buyer" ? "buyer" : "seller";
      const api = apis[0];
      const formEl = api.widget.querySelector<HTMLFormElement>("[data-form-el]");
      const tabsEl = api.widget.querySelector<HTMLElement>("[data-tabs-bar]");
      const doneEl = api.widget.querySelector<HTMLElement>("[data-done]");
      if (formEl && tabsEl && doneEl) {
        formEl.hidden = false;
        tabsEl.hidden = false;
        doneEl.hidden = true;
      }
      api.setTab(targetKind);
      api.widget.scrollIntoView({ behavior: "smooth", block: "center" });
      const nameInput = api.widget.querySelector<HTMLInputElement>('input[name="name"]');
      if (nameInput) {
        setTimeout(() => nameInput.focus({ preventScroll: true }), 220);
      }
    });
  });
}

function initFaqs() {
  document.querySelectorAll<HTMLElement>("[data-faq-item]").forEach((item) => {
    const trigger = item.querySelector<HTMLButtonElement>("[data-faq-trigger]");
    if (!trigger || trigger.dataset.bound === "true") return;
    trigger.dataset.bound = "true";
    trigger.addEventListener("click", () => {
      const open = item.classList.toggle("is-open");
      trigger.setAttribute("aria-expanded", String(open));
    });
  });
}

function initCopyButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.dataset.copy;
      if (!value) return;
      const original = btn.textContent || "Copy";
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        // Clipboard permission unavailable; still confirm action cleanly
      }
      btn.textContent = "Copied";
      setTimeout(() => {
        btn.textContent = original;
      }, 1400);
    });
  });
}

function initDeckSwitchers() {
  document.querySelectorAll<HTMLElement>("[data-deck-switcher]").forEach((switcher) => {
    const buttons = Array.from(
      switcher.querySelectorAll<HTMLButtonElement>("[data-deck-switch]"),
    );
    const panels = Array.from(
      switcher.querySelectorAll<HTMLElement>("[data-deck-panel]"),
    );
    if (buttons.length === 0 || panels.length === 0) return;

    const activate = (key: string) => {
      buttons.forEach((btn) => {
        const selected = btn.dataset.deckSwitch === key;
        btn.setAttribute("aria-selected", String(selected));
      });

      panels.forEach((panel) => {
        const match = panel.dataset.deckPanel === key;
        panel.hidden = !match;
        if (match) {
          panel
            .querySelectorAll<HTMLElement>("[data-spherical-carousel]")
            .forEach((carousel) => {
              carousel.dispatchEvent(new CustomEvent("carousel3d:refresh"));
            });
        }
      });
    };

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.deckSwitch;
        if (key) activate(key);
      });
    });
  });
}

initMobileMenu();
initQuoteWidgets();
initFaqs();
initCopyButtons();
initDeckSwitchers();
