import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CardContext } from "../context/CardContext";
import { BinderContext } from "../context/BinderContext";
import { AuthContext } from "../context/AuthContext";
import { getProfile } from "../services/profileService";
import PageHeader from "../ui/PageHeader";
import "../styles/profileClean.css";

const defaultProfile = {
  username: "Beacon Collector",
  accountType: "Collector",
  favoriteTcg: "Pokémon",
  favoriteSet: "Team Rocket Returns",
  location: "Sacramento, CA",
  collectorSince: "2026",
  bio: "Collecting since I was a kid. Always looking for vintage holos.",
  avatar: "",
  featuredCardId: "",
  profileAccentColor: "#2563EB",
  profileBanner: "",
  profileTagline: "",
};

function toAppProfile(profile) {
  if (!profile) return defaultProfile;

  return {
    ...defaultProfile,
    username: profile.username || defaultProfile.username,
    accountType: profile.account_type || profile.accountType || "Collector",
    favoriteTcg: profile.favorite_tcg || defaultProfile.favoriteTcg,
    favoriteSet: profile.favorite_set || defaultProfile.favoriteSet,
    location: profile.location || defaultProfile.location,
    collectorSince: profile.collector_since || defaultProfile.collectorSince,
    bio: profile.bio || defaultProfile.bio,
    avatar: profile.avatar || "",
    featuredCardId: profile.featured_card_id || "",
    profileAccentColor:
      profile.profile_accent_color ||
      profile.profileAccentColor ||
      defaultProfile.profileAccentColor,
    profileBanner: profile.profile_banner || profile.profileBanner || "",
    profileTagline: profile.profile_tagline || profile.profileTagline || "",
  };
}

function PublicProfile() {
  const { user } = useContext(AuthContext);
  const { cards } = useContext(CardContext);
  const { binders, BINDER_VISIBILITY, getBinderVisibility } =
    useContext(BinderContext);

  const [collectorProfile, setCollectorProfile] = useState(defaultProfile);

  useEffect(() => {
    async function loadSupabaseProfile() {
      if (!user) return;
      try {
        const supabaseProfile = await getProfile(user.id);
        if (supabaseProfile) {
          setCollectorProfile(toAppProfile(supabaseProfile));
        }
      } catch {
        // Keep preview usable if Supabase profile fetch fails.
      }
    }
    loadSupabaseProfile();
  }, [user]);

  function getPrimaryBinder(card) {
    if (card.status === "Wishlist") return "Wishlist";
    if (card.primaryBinder) return card.primaryBinder;
    if (card.binder) return card.binder;
    if (card.gradingCompany && card.gradingCompany !== "Raw") return "Graded Collection";
    return "Main Collection";
  }

  function getExtraBinders(card) {
    return Array.isArray(card.extraBinders) ? card.extraBinders : [];
  }

  function cardBelongsToBinder(card, binderName) {
    if (
      binderName === "Main Collection" ||
      binderName === "Graded Collection" ||
      binderName === "Wishlist"
    ) {
      return getPrimaryBinder(card) === binderName;
    }
    return getExtraBinders(card).includes(binderName);
  }

  function isPublicBinder(binderName) {
    const visibility = getBinderVisibility(binderName);
    return (
      visibility === BINDER_VISIBILITY.PUBLIC ||
      visibility === BINDER_VISIBILITY.TRADE_VISIBLE
    );
  }

  const ownedCards = cards.filter((card) => getPrimaryBinder(card) !== "Wishlist");

  const cardTypeCounts = ownedCards.reduce((counts, card) => {
    const cardType = card.cardType || "Pokémon";
    return { ...counts, [cardType]: (counts[cardType] || 0) + 1 };
  }, {});

  const collectionMix = Object.entries(cardTypeCounts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  const topCardType = collectionMix[0]?.type || "None yet";

  const publicBinders = binders.filter(isPublicBinder).map((binderName) => {
    const binderCards = cards.filter((card) => cardBelongsToBinder(card, binderName));
    return {
      name: binderName,
      cardCount: binderCards.length,
      visibility: getBinderVisibility(binderName),
      previewCards: binderCards.slice(0, 3),
    };
  });

  const featuredCard =
    ownedCards.find((card) => String(card.id) === String(collectorProfile.featuredCardId)) ||
    ownedCards[0];

  const isStoreAccount = collectorProfile.accountType === "Store";

  return (
    <div className="bc-profile-shell">
      <PageHeader
        label="PUBLIC PROFILE"
        title={collectorProfile.username}
        description={
          isStoreAccount
            ? "Preview your shop identity, featured cards, and public binders."
            : "Preview your collector identity, featured card, and public binders."
        }
      />

      <section
        className="bc-profile-card"
        style={{ "--bc-accent": collectorProfile.profileAccentColor }}
      >
        <div className="bc-profile-banner">
          {collectorProfile.profileBanner && (
            <img src={collectorProfile.profileBanner} alt="Profile banner" />
          )}
        </div>

        <div className="bc-profile-body">
          <div className="bc-profile-header">
            <div className="bc-profile-identity">
              <div className="bc-profile-avatar">
                {collectorProfile.avatar ? (
                  <img src={collectorProfile.avatar} alt={collectorProfile.username} />
                ) : (
                  <span>{collectorProfile.username.charAt(0).toUpperCase()}</span>
                )}
              </div>

              <div className="bc-profile-name-block">
                <p className="bc-profile-eyebrow">
                  {isStoreAccount
                    ? "STORE / SHOP"
                    : `${collectorProfile.favoriteTcg} COLLECTOR`}
                </p>
                <h2>{collectorProfile.username}</h2>
                {collectorProfile.profileTagline && (
                  <p className="bc-profile-tagline">{collectorProfile.profileTagline}</p>
                )}
              </div>
            </div>

            <div className="bc-profile-actions">
              <Link className="secondary-button" to="/profile">
                Back to Profile
              </Link>
            </div>
          </div>

          <p className="bc-profile-bio">{collectorProfile.bio}</p>

          <div className="bc-profile-meta">
            <span>
              <strong>{collectorProfile.location || "Online"}</strong>
            </span>
            <span>
              Favorite Set: <strong>{collectorProfile.favoriteSet || "Not set"}</strong>
            </span>
            <span>
              {isStoreAccount ? "Store since" : "Collecting since"}{" "}
              <strong>{collectorProfile.collectorSince}</strong>
            </span>
          </div>

          <div className="bc-profile-stats">
            <div className="bc-stat-tile">
              <span>Account</span>
              <strong>{collectorProfile.accountType}</strong>
            </div>
            <div className="bc-stat-tile">
              <span>Owned Cards</span>
              <strong>{ownedCards.length}</strong>
            </div>
            <div className="bc-stat-tile">
              <span>Public Binders</span>
              <strong>{publicBinders.length}</strong>
            </div>
            <div className="bc-stat-tile">
              <span>Top TCG</span>
              <strong>{topCardType}</strong>
            </div>
          </div>
        </div>
      </section>

      {collectionMix.length > 0 && (
        <section className="bc-section">
          <h3>Collection Mix</h3>
          <div className="bc-mix-pills">
            {collectionMix.map((item) => (
              <span className="bc-mix-pill" key={item.type}>
                {item.type} <strong>{item.count}</strong>
              </span>
            ))}
          </div>
        </section>
      )}

      {featuredCard && (
        <section className="bc-section">
          <h3>Featured Card</h3>
          <Link className="bc-featured-card" to={`/collection/${featuredCard.id}`}>
            <div className="bc-featured-thumb">
              {featuredCard.image ? (
                <img src={featuredCard.image} alt={featuredCard.name} />
              ) : (
                <span>{featuredCard.name}</span>
              )}
            </div>
            <div>
              <h4>{featuredCard.name}</h4>
              <p>{featuredCard.set || "Unknown Set"}</p>
              <p>{featuredCard.cardType || "Pokémon"}</p>
            </div>
          </Link>
        </section>
      )}

      <section className="bc-section">
        <div className="bc-section-head">
          <div>
            <h3>Featured Binders</h3>
            <p>
              {isStoreAccount
                ? "Binders this shop has chosen to share."
                : "Binders this collector has chosen to share."}
            </p>
          </div>
        </div>

        {publicBinders.length > 0 ? (
          <div className="bc-binder-grid">
            {publicBinders.map((binder) => (
              <Link
                key={binder.name}
                className="bc-binder-card"
                to={`/binder?view=${encodeURIComponent(binder.name)}`}
              >
                <span className="bc-binder-badge">{binder.visibility}</span>
                <strong>{binder.name}</strong>
                <span>{binder.cardCount} {binder.cardCount === 1 ? "card" : "cards"}</span>

                <div className="bc-binder-thumbs">
                  {binder.previewCards.length > 0 ? (
                    binder.previewCards.map((card) => (
                      <div className="bc-binder-thumb" key={card.id}>
                        {card.image ? (
                          <img src={card.image} alt={card.name} />
                        ) : (
                          <span>{card.name}</span>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="bc-binder-thumb">Empty</div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="bc-empty-note">
            No public binders yet. Set a binder to Public or Trade Visible on the Binders page.
          </div>
        )}
      </section>
    </div>
  );
}

export default PublicProfile;
