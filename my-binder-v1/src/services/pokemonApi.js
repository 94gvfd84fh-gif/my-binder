const SPECIAL_TYPES = ["EX", "GX", "VMAX", "VSTAR", "BREAK", "V"];

function cleanSearchTerm(value) {
  return value.trim().replace(/\s+/g, " ");
}

function normalizeForMatch(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function matchesAllWords(card, searchTerm) {
  const haystack = normalizeForMatch(
    `${card.name || ""} ${card.set?.name || ""} ${card.number || ""}`
  );
  const words = normalizeForMatch(searchTerm).split(" ").filter(Boolean);
  return words.every((word) => haystack.includes(word));
}

function buildSearchTerms(searchTerm) {
  const cleaned = cleanSearchTerm(searchTerm);
  const terms = [cleaned];

  const hasSpecialType = SPECIAL_TYPES.some((type) =>
    new RegExp(`\\b${type}\\b$`, "i").test(cleaned)
  );

  if (hasSpecialType) {
    terms.push(cleaned.replace(/\s+(EX|GX|VMAX|VSTAR|BREAK|V)$/i, "-$1"));
  }

  // Fallback to searching by the longest word so partial/unhyphenated queries
  // (like "char" or "ho oh") still find matching cards.
  const words = normalizeForMatch(cleaned)
    .split(" ")
    .filter((word) => word.length >= 2);
  if (words.length > 0) {
    const longestWord = [...words].sort((a, b) => b.length - a.length)[0];
    terms.push(longestWord);
  }

  return Array.from(new Set(terms));
}

function mapCard(card) {
  return {
    apiId: card.id,
    name: card.name,
    set: card.set?.name || "",
    cardNumber: card.number || "",
    rarity: card.rarity || "",
    image: card.images?.small || card.images?.large || "",
  };
}

export async function searchPokemonCards(searchTerm) {
  const cleaned = cleanSearchTerm(searchTerm);

  if (!cleaned) {
    return [];
  }

  const searchTerms = buildSearchTerms(cleaned);
  const uniqueMap = new Map();

  for (const term of searchTerms) {
    const queryValue = term.includes(" ")
      ? term
          .split(" ")
          .filter(Boolean)
          .map((word) => `name:*${word}*`)
          .join(" ")
      : `name:*${term}*`;

    const params = new URLSearchParams({
      q: queryValue,
      pageSize: "60",
    });

    const response = await fetch(
      `https://api.pokemontcg.io/v2/cards?${params.toString()}`
    );

    if (!response.ok) {
      throw new Error("Failed to search Pokémon cards");
    }

    const data = await response.json();
    const rows = Array.isArray(data.data) ? data.data : [];

    for (const card of rows) {
      if (matchesAllWords(card, cleaned) && !uniqueMap.has(card.id)) {
        uniqueMap.set(card.id, card);
      }
    }

    if (uniqueMap.size >= 20) {
      break;
    }
  }

  return Array.from(uniqueMap.values()).slice(0, 40).map(mapCard);
}
