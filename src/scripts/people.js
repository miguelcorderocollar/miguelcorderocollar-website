import { bindDialogs, openDialog } from "./motion.js";

function normalizeSearchValue(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

// The cards are already in the page (PeopleCards.astro), portraits included. The script only adds search text.
function prepareCard(card, person) {
  card.dataset.search = normalizeSearchValue(
    [person.name, person.shortName, person.category, person.categoryLabel, person.role, person.summary, person.bio]
      .filter(Boolean)
      .join(" "),
  );
  return card;
}

function setupFilters(cards, emptyState) {
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const searchInput = document.getElementById("people-search");
  let activeFilter = "all";
  let searchTerm = "";

  function updateResults() {
    let visibleCount = 0;

    cards.forEach((card) => {
      const matchesFilter = activeFilter === "all" || card.dataset.category === activeFilter;
      const matchesSearch = !searchTerm || card.dataset.search.includes(searchTerm);
      const shouldShow = matchesFilter && matchesSearch;
      card.classList.toggle("is-hidden", !shouldShow);
      card.hidden = !shouldShow;
      if (shouldShow) visibleCount += 1;
    });

    emptyState.hidden = visibleCount > 0;
    if (visibleCount === 0) {
      emptyState.textContent = searchTerm
        ? `No people match "${searchInput.value}".`
        : "No people in this category yet.";
    }
  }

  function applyFilter(filter, activeButton) {
    activeFilter = filter;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === activeButton)));
    updateResults();
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => applyFilter(button.dataset.filter, button));
  });

  searchInput?.addEventListener("input", () => {
    searchTerm = normalizeSearchValue(searchInput.value.trim());
    updateResults();
  });

  applyFilter("all", buttons[0]);
}

function setupPersonDialog(people) {
  const dialog = document.getElementById("person-dialog");
  const heading = document.getElementById("person-dialog-heading");
  const category = document.getElementById("person-dialog-category");
  const content = document.getElementById("person-dialog-content");
  const peopleById = new Map(people.map((person) => [person.id, person]));

  document.querySelectorAll("[data-person]").forEach((button) => {
    button.addEventListener("click", () => {
      const person = peopleById.get(button.dataset.person);
      if (!person) return;
      heading.textContent = person.name;
      category.textContent = `${person.categoryLabel} · SHORT BIO`;
      const bio = document.createElement("p");
      bio.textContent = person.bio || "A short bio will be added soon.";
      const links = document.createElement("ul");
      links.className = "person-links";
      (person.links || []).forEach((link) => {
        const item = document.createElement("li");
        item.className = "person-link";
        const anchor = document.createElement("a");
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noreferrer";
        anchor.textContent = link.label;
        item.appendChild(anchor);
        links.appendChild(item);
      });
      content.replaceChildren(bio, links);
      openDialog(dialog);
    });
  });
}

function setupDisclaimerDialog() {
  const button = document.getElementById("disclaimer-button");
  const dialog = document.getElementById("disclaimer-dialog");
  if (!button || !dialog) return;

  button.addEventListener("click", () => openDialog(dialog));
}

async function loadPeople() {
  const peopleList = document.getElementById("people-list");
  bindDialogs();
  try {
    const response = await fetch("people-data.json");
    if (!response.ok) throw new Error(`Collection request failed with ${response.status}`);
    const data = await response.json();
    const cards = [...peopleList.querySelectorAll(".person-card")];
    const emptyState = document.createElement("p");
    emptyState.className = "empty-state";
    emptyState.setAttribute("role", "status");
    emptyState.hidden = true;
    peopleList.append(emptyState);
    // Drawing the portraits is heavy work. It waits until the opening form has arrived, so that stays smooth.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) await new Promise((resolve) => setTimeout(resolve, 650));
    cards.forEach((card, index) => prepareCard(card, data.people[index]));
    setupFilters(cards, emptyState);
    setupPersonDialog(data.people);
    setupDisclaimerDialog();
  } catch (error) {
    console.error(error);
    const message = document.createElement("p");
    message.className = "error-state";
    message.textContent = "Interactive controls could not be loaded. You can still read the collection below.";
    peopleList.prepend(message);
  }
}

loadPeople();
