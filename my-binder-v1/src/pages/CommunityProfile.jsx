import { useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PageHeader from "../ui/PageHeader";
import CommunityCard from "../ui/CommunityCard";
import { UserPreferencesContext } from "../context/UserPreferencesContext";
import { getPublicProfile, sharedCards } from "../services/profileService";
import { getPublicStoreEventsByStore } from "../services/storeEventService";
import "../styles/profileClean.css";

function toProfileView(profile) {
  const accountType = profile.account_type || "Collector";
  const isStore = accountType === "Store";

  return {
    id: profile.id,
    accountType,
    isStore,
    name: profile.username || (isStore ? "Beacon Store" : "Beacon Collector"),
    favoriteTcg: profile.favorite_tcg || "Cards",
    favoriteSet: profile.favorite_set ?? "",
    location: profile.location ?? "",
    collectorSince: profile.collector_since ?? "",
    bio: profile.bio ?? "",
    avatar: profile.avatar || "",
    profileAccentColor: profile.profile_accent_color || "#2563EB",
    profileBanner: profile.profile_banner || "",
    profileTagline: profile.profile_tagline || "",
  };
}

function normalizeStoreEvent(event) {
  return {
    id: "store-event-" + event.id,
    type: event.event_type || "Store Event",
    title: event.title || "Store Event",
    date: event.event_date || "",
    time: event.event_time || "",
    location: event.location || "",
    details: event.details || "",
    flyer: event.event_flyer || "",
  };
}

function SharedBinders({ id }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    sharedCards(id)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (failed) return <p role="alert">Shared binders could not load. Refresh to try again.</p>;
  if (!rows) return <p>Loading shared binders…</p>;

  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.binder_name)) groups.set(row.binder_name, []);
    if (row.card_id != null) groups.get(row.binder_name).push(row);
  }
  if (!groups.size) return null;

  return (
    <section className="bc-section">
      <h3>Shared Binders</h3>
      {[...groups].map(([name, cards]) => (
        <details key={name} className="bc-shared-binder">
          <summary>
            {name} · {cards.length} {cards.length === 1 ? "card" : "cards"}
          </summary>
          <div className="bc-shared-cards">
            {cards.map((card) => (
              <article key={card.card_id}>
                {card.image && (
                  <img
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    src={card.image}
                    alt={card.name}
                  />
                )}
                <strong>{card.name}</strong>
                <span>{[card.set_name, card.card_number].filter(Boolean).join(" · ")}</span>
              </article>
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}

function CommunityProfile() {
  const { profileId } = useParams();
  const [profile, setProfile] = useState(null);
  const [storeEvents, setStoreEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const {
    savedEvents,
    savedShops,
    followedCollectors,
    toggleSavedEvent,
    toggleSavedStore,
    toggleFollowCollector,
  } = useContext(UserPreferencesContext);

  useEffect(() => {
    async function loadProfile() {
      setIsLoading(true);
      setMessage("");

      try {
        const publicProfile = await getPublicProfile(profileId);
        if (!publicProfile) {
          setMessage("This Beacon profile could not be found.");
          setIsLoading(false);
          return;
        }

        const profileView = toProfileView(publicProfile);
        setProfile(profileView);

        if (profileView.isStore) {
          const events = await getPublicStoreEventsByStore(profileId);
          setStoreEvents(events.map(normalizeStoreEvent));
        }
      } catch (error) {
        setMessage(error.message);
      }

      setIsLoading(false);
    }

    loadProfile();
  }, [profileId]);

  if (isLoading) {
    return (
      <div className="bc-profile-shell">
        <PageHeader
          label="BEACON COMMUNITY"
          title="Loading profile"
          description="Getting this public Beacon profile."
        />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bc-profile-shell">
        <PageHeader
          label="BEACON COMMUNITY"
          title="Profile Not Found"
          description={message || "This public profile does not exist yet."}
        />
        <Link className="secondary-button" to="/community">
          Back to Community
        </Link>
      </div>
    );
  }

  const isStoreSaved = savedShops.includes(profile.id);
  const isFollowing = followedCollectors.includes(profile.id);

  return (
    <div className="bc-profile-shell">
      <PageHeader
        label={profile.isStore ? "STORE PROFILE" : "COLLECTOR PROFILE"}
        title={profile.name}
        description={
          profile.isStore
            ? "View this shop's profile, public events, and shared binders."
            : "View this collector's profile and shared binders."
        }
      />

      {message && <p className="auth-message">{message}</p>}

      <section
        className="bc-profile-card"
        style={{ "--bc-accent": profile.profileAccentColor }}
      >
        <div className="bc-profile-banner">
          {profile.profileBanner && (
            <img src={profile.profileBanner} alt="Profile banner" />
          )}
        </div>

        <div className="bc-profile-body">
          <div className="bc-profile-header">
            <div className="bc-profile-identity">
              <div className="bc-profile-avatar">
                {profile.avatar ? (
                  <img src={profile.avatar} alt={profile.name} />
                ) : (
                  <span>{profile.name.charAt(0).toUpperCase()}</span>
                )}
              </div>

              <div className="bc-profile-name-block">
                <p className="bc-profile-eyebrow">
                  {profile.isStore
                    ? "BEACON STORE"
                    : `${profile.favoriteTcg} COLLECTOR`}
                </p>
                <h2>{profile.name}</h2>
                {profile.profileTagline && (
                  <p className="bc-profile-tagline">{profile.profileTagline}</p>
                )}
              </div>
            </div>

            <div className="bc-profile-actions">
              <button
                className={
                  (profile.isStore ? isStoreSaved : isFollowing)
                    ? "secondary-button"
                    : "primary-button"
                }
                type="button"
                onClick={() =>
                  profile.isStore
                    ? toggleSavedStore(profile.id)
                    : toggleFollowCollector(profile.id)
                }
              >
                {profile.isStore
                  ? isStoreSaved
                    ? "Saved Shop"
                    : "Save Shop"
                  : isFollowing
                    ? "Following"
                    : "Follow Collector"}
              </button>
              <Link className="secondary-button" to="/community">
                Back
              </Link>
            </div>
          </div>

          {profile.bio && <p className="bc-profile-bio">{profile.bio}</p>}

          {(profile.location || profile.collectorSince) && (
            <div className="bc-profile-meta">
              {profile.location && (
                <span>
                  <strong>{profile.location}</strong>
                </span>
              )}
              {profile.collectorSince && (
                <span>
                  {profile.isStore ? "Store since" : "Collecting since"}{" "}
                  <strong>{profile.collectorSince}</strong>
                </span>
              )}
            </div>
          )}

          <div className="bc-profile-stats">
            <div className="bc-stat-tile">
              <span>Account</span>
              <strong>{profile.accountType}</strong>
            </div>
            <div className="bc-stat-tile">
              <span>{profile.isStore ? "Shop Focus" : "Favorite TCG"}</span>
              <strong>{profile.favoriteTcg}</strong>
            </div>
            {profile.favoriteSet && (
              <div className="bc-stat-tile">
                <span>{profile.isStore ? "Known For" : "Favorite Set"}</span>
                <strong>{profile.favoriteSet}</strong>
              </div>
            )}
            {profile.isStore && (
              <div className="bc-stat-tile">
                <span>Events</span>
                <strong>{storeEvents.length}</strong>
              </div>
            )}
          </div>
        </div>
      </section>

      <SharedBinders key={profile.id} id={profile.id} />

      {profile.isStore && (
        <section className="bc-section" id="store-events">
          <div className="bc-section-head">
            <div>
              <h3>Public Events</h3>
              <p>Card shows, trade nights, and shop events posted by this store.</p>
            </div>
          </div>

          {storeEvents.length > 0 ? (
            <div className="community-events-grid">
              {storeEvents.map((event) => {
                const isSaved = savedEvents.includes(event.id);
                return (
                  <CommunityCard
                    key={event.id}
                    label={"STORE " + event.type}
                    title={event.title}
                    details={[event.date, event.time, event.location]}
                    description={event.details}
                    image={event.flyer}
                    imageAlt={`${event.title} flyer`}
                    buttonText={isSaved ? "Saved" : "Save Event"}
                    buttonClassName={isSaved ? "saved-event-button" : ""}
                    onButtonClick={() => toggleSavedEvent(event.id)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="bc-empty-note">
              No public events yet. This store has not posted any events.
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default CommunityProfile;
