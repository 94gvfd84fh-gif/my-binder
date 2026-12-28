// Vercel Serverless Function: /api/tcg-search
// Searches complete, up-to-date One Piece (category 68) and Union Arena (category 81)
// catalogs via tcgcsv.com with clean watermark-free TCGplayer images and prices.

const CATEGORY_MAP = {
  "one-piece": 68,
  "union-arena": 81,
};

const USER_AGENT = "BeaconCollect/1.0 (+https://beacon-collect.vercel.app)";
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours in warm memory
const catalogCache = new Map();

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getExtendedValue(product, targetName) {
  const list = Array.isArray(product?.extendedData) ? product.extendedData : [];
  const entry = list.find(
    (item) => String(item?.name || "").toLowerCase() === targetName.toLowerCase()
  );
  return entry?.value || "";
}

function upgradeImageUrl(url) {
  if (!url) return "";
  return String(url).replace(/_200w\.jpg$/i, "_in_400x400.jpg");
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!response.ok) return null;
  return response.json();
}

async function loadCategoryCatalog(categoryId) {
  const cached = catalogCache.get(categoryId);
  if (cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) {
    return cached.items;
  }

  const groupsJson = await fetchJson(
    `https://tcgcsv.com/tcgplayer/${categoryId}/groups`
  );
  const groups = Array.isArray(groupsJson?.results) ? groupsJson.results : [];
  const items = [];
  const BATCH_SIZE = 20;

  for (let i = 0; i < groups.length; i += BATCH_SIZE) {
    const batch = groups.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (group) => {
        const [productsJson, pricesJson] = await Promise.all([
          fetchJson(
            `https://tcgcsv.com/tcgplayer/${categoryId}/${group.groupId}/products`
          ),
          fetchJson(
            `https://tcgcsv.com/tcgplayer/${categoryId}/${group.groupId}/prices`
          ),
        ]);

        const products = Array.isArray(productsJson?.results)
          ? productsJson.results
          : [];
        const prices = Array.isArray(pricesJson?.results)
          ? pricesJson.results
          : [];

        const priceByProduct = new Map();
        for (const priceRow of prices) {
          const id = priceRow.productId;
          const amount =
            Number(priceRow.marketPrice || 0) ||
            Number(priceRow.midPrice || 0) ||
            Number(priceRow.lowPrice || 0);
          if (amount > 0 && !priceByProduct.has(id)) {
            priceByProduct.set(id, amount);
          }
        }

        const mapped = [];
        for (const product of products) {
          const number = getExtendedValue(product, "Number");
          const rarity = getExtendedValue(product, "Rarity");
          // Skip sealed boxes/packs (real single cards almost always have a Number or Rarity).
          if (!number && !rarity) continue;

          const cleanName = String(product.name || "").trim();
          const setName = String(group.name || "").trim();
          const cardImage = upgradeImageUrl(product.imageUrl || "");

          mapped.push({
            apiId: `tcgcsv-${categoryId}-${product.productId}`,
            name: cleanName,
            set: setName,
            cardNumber: number,
            rarity,
            image: cardImage,
            value: priceByProduct.get(product.productId) || "",
            _search: normalize(`${cleanName} ${setName} ${number} ${rarity}`),
          });
        }
        return mapped;
      })
    );

    for (const result of results) {
      if (result.status === "fulfilled" && Array.isArray(result.value)) {
        items.push(...result.value);
      }
    }
  }

  if (items.length > 0) {
    catalogCache.set(categoryId, { loadedAt: Date.now(), items });
  }
  return items;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const game = String(req.query?.game || "").toLowerCase();
  const query = String(req.query?.q || "").trim();
  const categoryId = CATEGORY_MAP[game];

  if (!categoryId) {
    return res.status(400).json({ error: "Unsupported game." });
  }

  if (!query) {
    return res.status(200).json({ results: [] });
  }

  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) {
    return res.status(200).json({ results: [] });
  }

  try {
    const catalog = await loadCategoryCatalog(categoryId);
    const matches = [];

    for (const card of catalog) {
      if (words.every((word) => card._search.includes(word))) {
        matches.push({
          apiId: card.apiId,
          name: card.name,
          set: card.set,
          cardNumber: card.cardNumber,
          rarity: card.rarity,
          image: card.image,
          value: card.value,
        });
        if (matches.length >= 40) break;
      }
    }

    res.setHeader(
      "Cache-Control",
      "s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).json({ results: matches });
  } catch (error) {
    return res.status(502).json({
      error: error?.message || "Failed to search cards.",
      results: [],
    });
  }
}
