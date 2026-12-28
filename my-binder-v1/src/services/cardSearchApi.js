import { searchPokemonCards } from "./pokemonApi";

export const SEARCHABLE_CARD_TYPES = [
  "Pokémon",
  "Magic: The Gathering",
  "Yu-Gi-Oh!",
  "One Piece",
  "Union Arena",
];

export function supportsCardSearch(cardType) {
  return SEARCHABLE_CARD_TYPES.includes(cardType);
}

function titleCase(text) {
  if (!text) return "";
  return String(text).replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalizeForMatch(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function matchesAllWords(haystackText, searchTerm) {
  const normalizedHaystack = normalizeForMatch(haystackText);
  const words = normalizeForMatch(searchTerm).split(" ").filter(Boolean);
  return words.every((word) => normalizedHaystack.includes(word));
}

async function fetchScryfallQuery(query) {
  const params = new URLSearchParams({
    q: query,
    unique: "prints",
    order: "released",
  });

  const response = await fetch(
    `https://api.scryfall.com/cards/search?${params.toString()}`
  );

  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    throw new Error("Failed to search Magic: The Gathering cards");
  }

  const data = await response.json();
  return Array.isArray(data.data) ? data.data : [];
}

async function searchMagicCards(searchTerm) {
  const cleaned = searchTerm.trim().replace(/\s+/g, " ");
  if (!cleaned) return [];

  const candidateQueries = [cleaned];
  if (cleaned.includes(" ")) {
    candidateQueries.push(cleaned.replace(/\s+/g, "-"));
  }

  const uniqueById = new Map();

  for (const query of candidateQueries) {
    const matches = await fetchScryfallQuery(query);
    for (const card of matches) {
      if (!uniqueById.has(card.id)) {
        uniqueById.set(card.id, card);
      }
    }
    if (uniqueById.size >= 20) {
      break;
    }
  }

  return Array.from(uniqueById.values())
    .slice(0, 40)
    .map((card) => {
      const faceImages = card.card_faces?.[0]?.image_uris;
      const images = card.image_uris || faceImages || {};
      const usdPrice = card.prices?.usd || card.prices?.usd_foil || "";

      return {
        apiId: `mtg-${card.id}`,
        name: card.name || "",
        set: card.set_name || "",
        cardNumber: card.collector_number || "",
        rarity: titleCase(card.rarity || ""),
        image: images.normal || images.small || images.large || "",
        value: usdPrice ? Number(usdPrice) : "",
      };
    });
}

async function fetchYugiohByFname(query) {
  const params = new URLSearchParams({
    fname: query,
    num: "30",
    offset: "0",
  });

  const response = await fetch(
    `https://db.ygoprodeck.com/api/v7/cardinfo.php?${params.toString()}`
  );

  if (response.status === 400) {
    return [];
  }

  if (!response.ok) {
    throw new Error("Failed to search Yu-Gi-Oh! cards");
  }

  const data = await response.json();
  return Array.isArray(data.data) ? data.data : [];
}

async function searchYugiohCards(searchTerm) {
  const cleaned = searchTerm.trim().replace(/\s+/g, " ");
  if (!cleaned) return [];

  const candidateQueries = [cleaned];
  if (cleaned.includes(" ")) {
    // Handles cards like "Blue-Eyes", "Red-Eyes", "Odd-Eyes", etc.
    candidateQueries.push(cleaned.replace(/\s+/g, "-"));
    const words = cleaned.split(" ").filter((word) => word.length >= 2);
    if (words.length >= 2) {
      const hyphenFirstTwo = `${words[0]}-${words[1]}`;
      if (!candidateQueries.includes(hyphenFirstTwo)) {
        candidateQueries.push(hyphenFirstTwo);
      }
      const longestWord = [...words].sort((a, b) => b.length - a.length)[0];
      candidateQueries.push(longestWord);
    }
  }

  const uniqueById = new Map();

  for (const query of candidateQueries) {
    const matches = await fetchYugiohByFname(query);
    for (const card of matches) {
      if (matchesAllWords(card.name, cleaned) && !uniqueById.has(card.id)) {
        uniqueById.set(card.id, card);
      }
    }
    if (uniqueById.size >= 15) {
      break;
    }
  }

  const cards = Array.from(uniqueById.values());
  const results = [];

  for (const card of cards) {
    const image =
      card.card_images?.[0]?.image_url ||
      card.card_images?.[0]?.image_url_small ||
      "";
    const sets = Array.isArray(card.card_sets) ? card.card_sets.slice(0, 3) : [];
    const fallbackPrice =
      card.card_prices?.[0]?.tcgplayer_price ||
      card.card_prices?.[0]?.ebay_price ||
      "";

    if (sets.length === 0) {
      results.push({
        apiId: `ygo-${card.id}`,
        name: card.name || "",
        set: "",
        cardNumber: "",
        rarity: card.type || "",
        image,
        value: Number(fallbackPrice) > 0 ? Number(fallbackPrice) : "",
      });
      continue;
    }

    for (const printing of sets) {
      const setPrice = Number(printing.set_price || 0);
      results.push({
        apiId: `ygo-${card.id}-${printing.set_code || results.length}`,
        name: card.name || "",
        set: printing.set_name || "",
        cardNumber: printing.set_code || "",
        rarity: printing.set_rarity || "",
        image,
        value:
          setPrice > 0
            ? setPrice
            : Number(fallbackPrice) > 0
              ? Number(fallbackPrice)
              : "",
      });
    }
  }

  return results.slice(0, 40);
}

let onePieceCache = null;

async function loadOnePieceCards() {
  if (onePieceCache) {
    return onePieceCache;
  }

  const [setsResult, decksResult] = await Promise.allSettled([
    fetch("https://optcgapi.com/api/allSetCards/").then((res) => {
      if (!res.ok) throw new Error("Failed to load One Piece set cards");
      return res.json();
    }),
    fetch("https://optcgapi.com/api/allSTCards/").then((res) => {
      if (!res.ok) return [];
      return res.json();
    }),
  ]);

  const setCards =
    setsResult.status === "fulfilled" && Array.isArray(setsResult.value)
      ? setsResult.value
      : [];
  const deckCards =
    decksResult.status === "fulfilled" && Array.isArray(decksResult.value)
      ? decksResult.value
      : [];

  if (setCards.length === 0 && deckCards.length === 0) {
    throw new Error("Failed to search One Piece cards");
  }

  onePieceCache = [...setCards, ...deckCards];
  return onePieceCache;
}

async function searchOnePieceCards(searchTerm) {
  const cleaned = searchTerm.trim().replace(/\s+/g, " ");
  if (!cleaned) return [];

  const allCards = await loadOnePieceCards();
  const seen = new Set();
  const results = [];

  for (const card of allCards) {
    const name = card.card_name || "";
    const setName = card.set_name || "";
    const cardNumber = card.card_set_id || card.card_number || "";
    const haystack = `${name} ${setName} ${cardNumber} ${card.card_type || ""}`;

    if (!matchesAllWords(haystack, cleaned)) {
      continue;
    }

    const key = `${card.card_image_id || cardNumber}-${name}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const price = Number(card.market_price || card.inventory_price || 0);

    results.push({
      apiId: `op-${key}`,
      name,
      set: setName,
      cardNumber,
      rarity: card.rarity || card.card_type || "",
      image: card.card_image || "",
      value: price > 0 ? price : "",
    });

    if (results.length >= 40) {
      break;
    }
  }

  return results;
}

let unionArenaCache = null;

async function loadUnionArenaCards() {
  if (unionArenaCache) {
    return unionArenaCache;
  }

  const response = await fetch(
    "https://raw.githubusercontent.com/apitcg/union-arena-tcg-data/main/cards/en/general.json"
  );

  if (!response.ok) {
    throw new Error("Failed to search Union Arena cards");
  }

  const data = await response.json();
  unionArenaCache = Array.isArray(data) ? data : [];
  return unionArenaCache;
}

async function searchUnionArenaCards(searchTerm) {
  const cleaned = searchTerm.trim().replace(/\s+/g, " ");
  if (!cleaned) return [];

  const allCards = await loadUnionArenaCards();
  const seen = new Set();
  const results = [];

  for (const card of allCards) {
    const name = card.name || "";
    const setName = card.set?.name || "";
    const cardNumber = card.code || card.id || "";
    const haystack = `${name} ${setName} ${cardNumber} ${card.type || ""} ${card.affinity || ""}`;

    if (!matchesAllWords(haystack, cleaned)) {
      continue;
    }

    const key = card.id || `${cardNumber}-${name}`;
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      apiId: `ua-${key}`,
      name,
      set: setName,
      cardNumber,
      rarity: card.rarity || card.type || "",
      image: card.images?.large || card.images?.small || "",
      value: "",
    });

    if (results.length >= 40) {
      break;
    }
  }

  return results;
}

export async function searchCardsByType(cardType, searchTerm) {
  if (cardType === "Pokémon") {
    return searchPokemonCards(searchTerm);
  }
  if (cardType === "Magic: The Gathering") {
    return searchMagicCards(searchTerm);
  }
  if (cardType === "Yu-Gi-Oh!") {
    return searchYugiohCards(searchTerm);
  }
  if (cardType === "One Piece") {
    return searchOnePieceCards(searchTerm);
  }
  if (cardType === "Union Arena") {
    return searchUnionArenaCards(searchTerm);
  }
  return [];
}
