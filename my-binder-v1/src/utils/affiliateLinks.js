const EBAY_CAMPAIGN_ID = import.meta.env.VITE_EBAY_CAMPAIGN_ID?.trim() || "";

export function hasEbayAffiliate() {
  return Boolean(EBAY_CAMPAIGN_ID);
}

export function buildEbaySearchUrl(card) {
  const parts = [
    card?.name,
    card?.set,
    card?.cardNumber,
    card?.gradingCompany && card.gradingCompany !== "Raw"
      ? `${card.gradingCompany} ${card.grade || ""}`.trim()
      : "",
  ].filter(Boolean);

  const query = parts.join(" ").trim() || "trading card";
  const params = new URLSearchParams({ _nkw: query });

  if (EBAY_CAMPAIGN_ID) {
    params.set("mkcid", "1");
    params.set("mkrid", "711-53200-19255-0");
    params.set("siteid", "0");
    params.set("campid", EBAY_CAMPAIGN_ID);
    params.set("toolid", "10001");
    params.set("customid", "beacon-collect");
  }

  return `https://www.ebay.com/sch/i.html?${params.toString()}`;
}
