import { searchPokemonCards } from "./pokemonApi";

export const SEARCHABLE_CARD_TYPES = [
  "Pokémon",
  "Magic: The Gathering",
  "Yu-Gi-Oh!",
];

export function supportsCardSearch(cardType) {
  return SEARCHABLE_CARD_TYPES.includes(cardType);
}

function titleCase(text) {
  if (!text) return "";
  return String(text).replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function searchMagicCards(searchTerm) {
  const cleaned = searchTerm.trim();
  if (!cleaned) return [];

  const params = new URLSearchParams({
    q: cleaned,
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
  const cards = Array.isArray(data.data) ? data.data.slice(0, 40) : [];

  return cards.map((card) => {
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

async function searchYugiohCards(searchTerm) {
  const cleaned = searchTerm.trim();
  if (!cleaned) return [];

  const params = new URLSearchParams({
    fname: cleaned,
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
  const cards = Array.isArray(data.data) ? data.data : [];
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
  return [];
}
