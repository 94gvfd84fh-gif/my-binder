const TCGDEX_BASE = "https://api.tcgdex.net/v2/en";

function cleanSearchTerm(value) {
  return value.trim().replace(/\s+/g, " ");
}

function extractTcgplayerPrice(pricing) {
  const tcg = pricing?.tcgplayer;
  if (!tcg || typeof tcg !== "object") return "";
  for (const variant of Object.values(tcg)) {
    if (variant && typeof variant === "object") {
      const amount =
        Number(variant.marketPrice || 0) || Number(variant.midPrice || 0);
      if (amount > 0) return amount;
    }
  }
  return "";
}

async function searchWithTcgdex(cleaned) {
  const params = new URLSearchParams({ name: cleaned });
  const response = await fetch(`${TCGDEX_BASE}/cards?${params.toString()}`);

  if (!response.ok) {
    throw new Error("TCGdex search failed");
  }

  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    return [];
  }

  // Prefer entries that already have images and hydrate top 20 for set, rarity & live price.
  const withImages = rows.filter((card) => Boolean(card.image));
  const shortlist = (withImages.length > 0 ? withImages : rows).slice(0, 20);

  const detailed = await Promise.allSettled(
    shortlist.map(async (item) => {
      const res = await fetch(`${TCGDEX_BASE}/cards/${encodeURIComponent(item.id)}`);
      if (!res.ok) return item;
      return res.json();
    })
  );

  return detailed
    .filter((entry) => entry.status === "fulfilled" && entry.value)
    .map(({ value: card }) => {
      const imageBase = card.image || "";
      const image = imageBase ? `${imageBase}/high.png` : "";
      const setName = card.set?.name || "";
      const cardNumber = card.localId || "";
      const rarity = card.rarity || "";
      const value = extractTcgplayerPrice(card.pricing);

      return {
        apiId: `tcgdex-${card.id}`,
        name: card.name || "",
        set: setName,
        cardNumber,
        rarity,
        image,
        value,
      };
    })
    .filter((card) => Boolean(card.name));
}

async function searchWithPokemonTcgIoFallback(cleaned) {
  const queryValue = cleaned
    .split(" ")
    .filter(Boolean)
    .map((word) => `name:*${word}*`)
    .join(" ");

  const params = new URLSearchParams({
    q: queryValue,
    pageSize: "30",
  });

  const response = await fetch(
    `https://api.pokemontcg.io/v2/cards?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error("Failed to search Pokémon cards");
  }

  const data = await response.json();
  const rows = Array.isArray(data.data) ? data.data : [];

  return rows.map((card) => ({
    apiId: card.id,
    name: card.name || "",
    set: card.set?.name || "",
    cardNumber: card.number || "",
    rarity: card.rarity || "",
    image: card.images?.large || card.images?.small || "",
    value: "",
  }));
}

export async function searchPokemonCards(searchTerm) {
  const cleaned = cleanSearchTerm(searchTerm);
  if (!cleaned) return [];

  try {
    return await searchWithTcgdex(cleaned);
  } catch {
    return searchWithPokemonTcgIoFallback(cleaned);
  }
}
