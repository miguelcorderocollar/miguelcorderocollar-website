import { motion, toast } from "./motion.js";

function normalizeSearchValue(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

const TRANSLATION_ICON = `<span class="quote-translation-glyph" aria-hidden="true">A文</span>`;
const COPY_ICON = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8"/><path d="M10.5 2.5h-8v8"/></svg>`;
const LONG_QUOTE_LENGTH = 100;
// In the list, longer quotes are set smaller so one quote does not fill the page. QuoteCards.astro uses the same limits.
const lengthClass = (text) => (text.length > 320 ? "is-very-long" : text.length > 170 ? "is-long" : "");
const RECENCY_BIAS_POWER = 1.35;

function getLocalDateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

function createSeededRandom(seedText) {
  let seed = 2166136261;
  for (const character of seedText) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  }

  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function orderQuotesForDay(quotes, date = new Date()) {
  const random = createSeededRandom(`quotes:${getLocalDateKey(date)}`);

  // Newer entries are appended to the data file, so later positions receive more weight.
  return quotes
    .map((quote, index) => {
      const recencyWeight = Math.pow(index + 1, RECENCY_BIAS_POWER);
      return {
        quote,
        index,
        sortKey: Math.pow(random(), 1 / recencyWeight),
      };
    })
    .sort((left, right) => right.sortKey - left.sortKey || right.index - left.index)
    .map(({ quote }) => quote);
}

function quoteAsMarkdown(quote, text = quote.text) {
  const lines = text.split(/\r?\n/).map((line) => `> ${line}`).join("\n");
  return `${lines}\n>\n> — ${quote.author}, *${quote.source}*`;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("Clipboard access is unavailable");
}

function createCopyButton(quote, getText = () => quote.text) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "quote-copy-button";
  button.innerHTML = COPY_ICON;
  button.title = "Copy quote as Markdown";
  button.setAttribute("aria-label", `Copy quote by ${quote.author} as Markdown`);

  button.addEventListener("click", async () => {
    try {
      await copyText(quoteAsMarkdown(quote, getText()));
      toast("Quote copied");
    } catch (error) {
      console.error(error);
      toast("Could not copy the quote");
    }
  });

  return button;
}

function createTranslationControl(quote, onToggle = () => {}) {
  if (!quote.originalText) return null;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "mcc-text-button quote-translation-button";
  button.innerHTML = TRANSLATION_ICON;
  let showingOriginal = false;

  function updateButton() {
    const action = showingOriginal ? "Show English translation" : "Show original Spanish";
    button.title = action;
    button.setAttribute("aria-label", action);
    button.setAttribute("aria-pressed", String(showingOriginal));
  }

  button.addEventListener("click", () => {
    showingOriginal = !showingOriginal;
    updateButton();
    onToggle(showingOriginal);
  });

  updateButton();
  return button;
}

function createQuoteContents(quote, showOriginal = false) {
  const blockquote = document.createElement("blockquote");
  const text = document.createElement("p");
  text.textContent = showOriginal ? quote.originalText : quote.text;
  if (showOriginal) text.lang = "es";

  const footer = document.createElement("footer");
  const author = document.createElement("cite");
  author.className = "quote-author";
  author.textContent = quote.author;

  footer.append(author);
  blockquote.append(text, footer);
  return blockquote;
}

function createQuoteCard(quote) {
  const card = document.createElement("article");
  card.className = `quote-card ${lengthClass(quote.text)}`.trim();
  card.dataset.category = quote.category;
  card.dataset.search = normalizeSearchValue(
    [quote.text, quote.originalText, quote.author, quote.source, quote.categoryLabel].join(" "),
  );
  let showingOriginal = false;
  const translationControl = createTranslationControl(quote, (showOriginal) => {
    showingOriginal = showOriginal;
    card.querySelector("blockquote")?.replaceWith(createQuoteContents(quote, showingOriginal));
  });
  const actions = document.createElement("div");
  actions.className = "quote-actions";
  if (translationControl) actions.append(translationControl);
  actions.append(createCopyButton(quote, () => (showingOriginal ? quote.originalText : quote.text)));
  card.append(createQuoteContents(quote), actions);
  return card;
}

function setupBrowseMode(cards) {
  const searchInput = document.getElementById("quote-search");
  const resultCount = document.getElementById("result-count");
  const emptyState = document.createElement("p");
  let searchTerm = "";

  emptyState.className = "empty-state";
  emptyState.setAttribute("role", "status");
  emptyState.hidden = true;
  document.getElementById("quote-list").append(emptyState);

  function updateResults() {
    let visibleCount = 0;
    cards.forEach((card) => {
      const matchesSearch = !searchTerm || card.dataset.search.includes(searchTerm);
      const shouldShow = matchesSearch;
      card.hidden = !shouldShow;
      card.classList.toggle("is-hidden", !shouldShow);
      if (shouldShow) visibleCount += 1;
    });

    resultCount.textContent = `${visibleCount} ${visibleCount === 1 ? "quote" : "quotes"}`;
    emptyState.hidden = visibleCount !== 0;
    if (!visibleCount) {
      emptyState.textContent = searchTerm
        ? `No quotes match "${searchInput.value}".`
        : "No quotes in the collection yet.";
    }
  }

  searchInput.addEventListener("input", () => {
    searchTerm = normalizeSearchValue(searchInput.value.trim());
    updateResults();
  });

  updateResults();
}

function setupModes() {
  const modeButtons = [...document.querySelectorAll("[data-mode]")];
  const browseMode = document.getElementById("browse-mode");
  const randomMode = document.getElementById("random-mode");
  const randomQuote = document.getElementById("random-quote");
  const randomPosition = document.getElementById("random-position");
  let quotes = [];
  let currentIndex = -1;

  function showRandomQuote() {
    if (!quotes.length) {
      randomQuote.textContent = "Loading the next quote...";
      return;
    }

    let nextIndex = currentIndex;
    if (quotes.length > 1) {
      while (nextIndex === currentIndex) nextIndex = Math.floor(Math.random() * quotes.length);
    } else {
      nextIndex = 0;
    }
    currentIndex = nextIndex;
    const quote = quotes[currentIndex];
    randomQuote.classList.remove("is-changing");
    randomQuote.classList.toggle("is-long", quote.text.length >= LONG_QUOTE_LENGTH);
    void randomQuote.offsetWidth;
    let showingOriginal = false;
    const translationControl = createTranslationControl(quote, (showOriginal) => {
      showingOriginal = showOriginal;
      randomQuote.querySelector("blockquote")?.replaceWith(createQuoteContents(quote, showingOriginal));
    });
    const actions = document.createElement("div");
    actions.className = "quote-actions";
    if (translationControl) actions.append(translationControl);
    actions.append(createCopyButton(quote, () => (showingOriginal ? quote.originalText : quote.text)));
    randomQuote.replaceChildren(createQuoteContents(quote), actions);
    randomQuote.classList.add("is-changing");
    randomPosition.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${String(quotes.length).padStart(2, "0")}`;
  }

  function setMode(mode) {
    const isBrowse = mode === "browse";
    browseMode.hidden = !isBrowse;
    randomMode.hidden = isBrowse;
    modeButtons.forEach((button) => {
      const active = button.dataset.mode === mode;
      button.setAttribute("aria-pressed", String(active));
      if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
    history.replaceState(null, "", isBrowse ? "#browse" : "#random");
    if (!isBrowse && currentIndex < 0) showRandomQuote();
  }

  modeButtons.forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));
  document.getElementById("another-quote").addEventListener("click", (event) => {
    showRandomQuote();
    if (event.detail !== 0) motion.enter(randomQuote, { duration: 160, offset: 0 });
  });

  document.addEventListener("keydown", (event) => {
    if (event.code !== "Space" || randomMode.hidden || event.target.matches("button, input")) return;
    event.preventDefault();
    showRandomQuote();
  });

  setMode(location.hash === "#random" ? "random" : "browse");

  return {
    setQuotes(nextQuotes) {
      quotes = nextQuotes;
      currentIndex = -1;
      if (!randomMode.hidden) showRandomQuote();
    },
  };
}

async function loadQuotes() {
  const quoteList = document.getElementById("quote-list");
  const modeController = setupModes();
  try {
    const response = await fetch("quotes-data.json");
    if (!response.ok) throw new Error(`Collection request failed with ${response.status}`);
    const data = await response.json();
    const cards = orderQuotesForDay(data.quotes).map(createQuoteCard);
    quoteList.replaceChildren(...cards);
    setupBrowseMode(cards);
    modeController.setQuotes(data.quotes);
  } catch (error) {
    console.error(error);
    const message = document.createElement("p");
    message.className = "error-state";
    message.textContent = "Interactive controls could not be loaded. You can still read the quotes below.";
    quoteList.prepend(message);
  }
}

loadQuotes();
