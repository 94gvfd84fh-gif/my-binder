import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CardContext } from "../context/CardContext";
import { BinderContext } from "../context/BinderContext";
import { AuthContext } from "../context/AuthContext";
import { UserPreferencesContext } from "../context/UserPreferencesContext";
import { DialogContext } from "../context/DialogContext";
import {
  getProfile,
  isUsernameAvailable,
  saveProfile,
  publishProfile,
} from "../services/profileService";
import StoreEvents from "../components/StoreEvents";
import "../styles/profileClean.css";

const ACCENT_PRESETS = [
  { label: "Beacon Blue", value: "#2563EB" },
  { label: "Cyan", value: "#06B6D4" },
  { label: "Emerald", value: "#10B981" },
  { label: "Gold", value: "#F59E0B" },
  { label: "Rose", value: "#F43F5E" },
  { label: "Violet", value: "#8B5CF6" },
];

const defaultProfile = {
  username: "Beacon Collector",
  accountType: "Collector",
  favoriteTcg: "Pokémon",
  favoriteSet: "",
  location: "",
  collectorSince: "",
  bio: "",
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
    username: profile.username ?? defaultProfile.username,
    accountType: profile.account_type ?? profile.accountType ?? "Collector",
    favoriteTcg: profile.favorite_tcg ?? defaultProfile.favoriteTcg,
    favoriteSet: profile.favorite_set ?? "",
    location: profile.location ?? "",
    collectorSince: profile.collector_since ?? "",
    bio: profile.bio ?? "",
    avatar: profile.avatar ?? "",
    featuredCardId: profile.featured_card_id ?? "",
    profileAccentColor:
      profile.profile_accent_color ||
      profile.profileAccentColor ||
      defaultProfile.profileAccentColor,
    profileBanner: profile.profile_banner ?? profile.profileBanner ?? "",
    profileTagline: profile.profile_tagline ?? profile.profileTagline ?? "",
  };
}

function toDatabaseProfile(profile, userId) {
  return {
    id: userId,
    username: profile.username || defaultProfile.username,
    account_type: profile.accountType || "Collector",
    favorite_tcg: profile.favoriteTcg || "",
    favorite_set: profile.favoriteSet || "",
    location: profile.location || "",
    collector_since: profile.collectorSince || "",
    bio: profile.bio || "",
    avatar: profile.avatar || "",
    featured_card_id: profile.featuredCardId || "",
    profile_accent_color:
      profile.profileAccentColor || defaultProfile.profileAccentColor,
    profile_banner: profile.profileBanner || "",
    profile_tagline: profile.profileTagline || "",
    updated_at: new Date().toISOString(),
  };
}

function Profile() {
  const { user } = useContext(AuthContext);
  const { showToast, confirmAction } = useContext(DialogContext);
  const { cards, cardsLoading, cardsError, replaceCards } = useContext(CardContext);
  const { followedCollectors } = useContext(UserPreferencesContext);
  const {
    binders,
    binderGoals,
    binderVisibility,
    binderColors,
    BINDER_VISIBILITY,
    getBinderVisibility,
    binderCovers,
    binderCardLayouts,
    binderSlotLabels,
    binderSettingsLoading,
    replaceBinderSettings,
  } = useContext(BinderContext);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isPreviewingPublic, setIsPreviewingPublic] = useState(false);
  const [collectorProfile, setCollectorProfile] = useState(defaultProfile);
  const [draftProfile, setDraftProfile] = useState(defaultProfile);
  const [sharing, setSharing] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const isStoreAccount = collectorProfile.accountType === "Store";

  useEffect(() => {
    async function loadSupabaseProfile() {
      if (!user) return;

      try {
        const supabaseProfile = await getProfile(user.id);

        if (supabaseProfile) {
          if ("community_visible" in supabaseProfile) {
            setSharing({
              visible: supabaseProfile.community_visible,
              names: supabaseProfile.shared_binders || [],
            });
          }
          const loaded = toAppProfile(supabaseProfile);
          setCollectorProfile(loaded);
          setDraftProfile(loaded);
          return;
        }

        await saveProfile(toDatabaseProfile(defaultProfile, user.id));
      } catch (error) {
        showToast(error.message || "Could not load your profile.", "error");
      }
    }

    loadSupabaseProfile();
  }, [user, showToast]);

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
  const totalValue = ownedCards.reduce((total, card) => total + Number(card.value || 0), 0);
  const tradeCards = ownedCards.filter(
    (card) =>
      card.status === "For Trade" || getExtraBinders(card).includes("Trade Binder")
  ).length;
  const gradedCards = ownedCards.filter(
    (card) => card.gradingCompany && card.gradingCompany !== "Raw"
  ).length;

  const cardTypeCounts = ownedCards.reduce((counts, card) => {
    const cardType = card.cardType || "Pokémon";
    return { ...counts, [cardType]: (counts[cardType] || 0) + 1 };
  }, {});

  const collectionMix = Object.entries(cardTypeCounts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  const publicBinders = binders.filter(isPublicBinder).map((binderName) => ({
    name: binderName,
    cardCount: cards.filter((card) => cardBelongsToBinder(card, binderName)).length,
    visibility: getBinderVisibility(binderName),
  }));

  async function publish(visible) {
    setPublishing(true);
    try {
      const names = visible
        ? sharing.names.filter(
            (name) => binders.includes(name) && getBinderVisibility(name) !== "Private"
          )
        : [];
      await publishProfile(user.id, visible, names);
      setSharing({ visible, names });
      showToast(
        visible ? "Community sharing saved." : "Your profile and binders are hidden.",
        "success"
      );
    } catch {
      showToast("Sharing could not be updated. Reload and try again.", "error");
    } finally {
      setPublishing(false);
    }
  }

  async function persistProfile(updatedProfile, successMessage = "Profile saved.") {
    if (!user) return false;
    setIsSavingProfile(true);
    try {
      await saveProfile(toDatabaseProfile(updatedProfile, user.id));
      setCollectorProfile(updatedProfile);
      setDraftProfile(updatedProfile);
      if (successMessage) showToast(successMessage, "success");
      return true;
    } catch (error) {
      if (error?.code === "23505") {
        showToast("That username is already taken. Try another one.", "error");
      } else {
        showToast(error.message || "Could not save profile.", "error");
      }
      return false;
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSaveEdits(event) {
    event.preventDefault();
    const cleanUsername = (draftProfile.username || "").trim().toLowerCase();

    if (!/^[a-z0-9._-]{3,24}$/.test(cleanUsername)) {
      showToast(
        "Usernames must be 3-24 characters (letters, numbers, dots, underscores, or hyphens).",
        "error"
      );
      return;
    }

    const currentUsername = (collectorProfile.username || "").trim().toLowerCase();
    if (cleanUsername !== currentUsername) {
      try {
        const available = await isUsernameAvailable(cleanUsername, user?.id);
        if (!available) {
          showToast("That username is already taken. Try another one.", "error");
          return;
        }
      } catch (error) {
        showToast(error.message || "Could not verify username availability.", "error");
        return;
      }
    }

    const ok = await persistProfile(
      { ...draftProfile, username: cleanUsername },
      "Profile saved."
    );
    if (ok) setIsEditingProfile(false);
  }

  function handleImageUpload(event, field) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function () {
      const updated = { ...collectorProfile, [field]: reader.result };
      await persistProfile(
        updated,
        field === "avatar" ? "Avatar updated." : "Banner updated."
      );
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function removeImage(field) {
    const updated = { ...collectorProfile, [field]: "" };
    persistProfile(
      updated,
      field === "avatar" ? "Avatar removed." : "Banner removed."
    );
  }

  function exportCollection() {
    const backup = {
      app: "Beacon Collect",
      backupVersion: 7,
      exportedAt: new Date().toISOString(),
      cards,
      binders,
      binderGoals,
      binderVisibility,
      binderColors,
      binderCovers,
      binderCardLayouts,
      binderSlotLabels,
      collectorProfile,
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "beacon-collect-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function importCollection(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function () {
      try {
        const importedBackup = JSON.parse(reader.result);
        const isOldCardBackup = Array.isArray(importedBackup);
        const importedCards = isOldCardBackup ? importedBackup : importedBackup.cards;

        if (
          !Array.isArray(importedCards) ||
          !importedCards.length ||
          importedCards.some(
            (card) => typeof card?.name !== "string" || !card.name.trim()
          )
        ) {
          showToast("Choose a backup containing at least one named card.", "error");
          return;
        }

        const confirmImport = await confirmAction({
          title: "Replace current data?",
          message:
            "This will replace your current Beacon Collect data with the imported backup. Continue?",
          confirmLabel: "Import backup",
          danger: true,
        });
        if (!confirmImport) return;

        const cardsImported = await replaceCards(importedCards);
        if (!cardsImported) {
          showToast(
            "Restore interrupted. Some copies may have been saved. Reload and check your collection before retrying.",
            "error",
            6000
          );
          return;
        }

        if (!isOldCardBackup) {
          const ids = new Map(
            importedCards.map((card, index) => [String(card.id), cardsImported[index]?.id])
          );
          const layouts = importedBackup.binderCardLayouts ?? binderCardLayouts;
          const restoredLayouts = Object.fromEntries(
            Object.entries(layouts).map(([name, slots]) => [
              name,
              Object.fromEntries(
                Object.entries(slots || {})
                  .filter(([id]) => ids.has(id) && ids.get(id) != null)
                  .map(([id, slot]) => [ids.get(id), slot])
              ),
            ])
          );
          if (
            !(await replaceBinderSettings({
              ...importedBackup,
              binderCardLayouts: restoredLayouts,
            }))
          ) {
            showToast(
              "Cards were imported, but binder settings could not be saved. Please retry.",
              "error",
              6000
            );
            return;
          }
          if (
            importedBackup.collectorProfile &&
            typeof importedBackup.collectorProfile === "object"
          ) {
            await persistProfile(
              toAppProfile(importedBackup.collectorProfile),
              ""
            );
          }
        }

        showToast("Beacon Collect backup imported successfully.", "success");
      } catch {
        showToast("Could not import this file.", "error");
      }
    };

    reader.readAsText(file);
    event.target.value = "";
  }

  const activeProfile = isEditingProfile ? draftProfile : collectorProfile;

  return (
    <div className="bc-profile-shell">
      <section
        className="bc-profile-card"
        style={{ "--bc-accent": activeProfile.profileAccentColor }}
      >
        <div className="bc-profile-banner">
          {activeProfile.profileBanner && (
            <img src={activeProfile.profileBanner} alt="Profile banner" />
          )}
        </div>

        <div className="bc-profile-body">
          <div className="bc-profile-header">
            <div className="bc-profile-identity">
              <div className="bc-profile-avatar">
                {activeProfile.avatar ? (
                  <img src={activeProfile.avatar} alt={activeProfile.username} />
                ) : (
                  <span>{activeProfile.username.charAt(0).toUpperCase()}</span>
                )}
              </div>

              <div className="bc-profile-name-block">
                <p className="bc-profile-eyebrow">
                  {activeProfile.accountType === "Store"
                    ? "STORE ACCOUNT"
                    : `${activeProfile.favoriteTcg} COLLECTOR`}
                </p>
                <h2>{activeProfile.username}</h2>
                {activeProfile.profileTagline && (
                  <p className="bc-profile-tagline">{activeProfile.profileTagline}</p>
                )}
              </div>
            </div>

            <div className="bc-profile-actions">
              <Link className="secondary-button" to="/u/collector">
                Public View
              </Link>
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setIsPreviewingPublic((current) => !current);
                  setIsEditingProfile(false);
                }}
              >
                {isPreviewingPublic ? "Exit Preview" : "Preview"}
              </button>
              {!isPreviewingPublic && (
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => {
                    if (isEditingProfile) {
                      setDraftProfile(collectorProfile);
                      setIsEditingProfile(false);
                    } else {
                      setDraftProfile(collectorProfile);
                      setIsEditingProfile(true);
                    }
                  }}
                >
                  {isEditingProfile ? "Cancel" : "Edit Profile"}
                </button>
              )}
            </div>
          </div>

          {isPreviewingPublic && (
            <div className="bc-preview-pill">
              Showing how your profile looks to other collectors.
            </div>
          )}

          {activeProfile.bio && (
            <p className="bc-profile-bio">{activeProfile.bio}</p>
          )}

          {(activeProfile.location ||
            activeProfile.favoriteSet ||
            activeProfile.collectorSince) && (
            <div className="bc-profile-meta">
              {activeProfile.location && (
                <span>
                  <strong>{activeProfile.location}</strong>
                </span>
              )}
              {activeProfile.favoriteSet && (
                <span>
                  Favorite Set: <strong>{activeProfile.favoriteSet}</strong>
                </span>
              )}
              {activeProfile.collectorSince && (
                <span>
                  {activeProfile.accountType === "Store"
                    ? "Store since"
                    : "Collecting since"}{" "}
                  <strong>{activeProfile.collectorSince}</strong>
                </span>
              )}
            </div>
          )}

          <div className="bc-profile-stats">
            <div className="bc-stat-tile">
              <span>Owned Cards</span>
              <strong>{ownedCards.length}</strong>
            </div>
            {!isPreviewingPublic && (
              <div className="bc-stat-tile">
                <span>Est. Value</span>
                <strong>${totalValue.toLocaleString()}</strong>
              </div>
            )}
            <div className="bc-stat-tile">
              <span>For Trade</span>
              <strong>{tradeCards}</strong>
            </div>
            <div className="bc-stat-tile">
              <span>Graded</span>
              <strong>{gradedCards}</strong>
            </div>
            <div className="bc-stat-tile">
              <span>Public Binders</span>
              <strong>{publicBinders.length}</strong>
            </div>
            {!isPreviewingPublic && (
              <div className="bc-stat-tile">
                <span>Following</span>
                <strong>{followedCollectors.length}</strong>
              </div>
            )}
          </div>
        </div>
      </section>

      {isEditingProfile && !isPreviewingPublic && (
        <form className="bc-section" onSubmit={handleSaveEdits}>
          <div className="bc-section-head">
            <div>
              <h3>Edit Profile</h3>
              <p>Optional fields can be left blank anytime for privacy — blank fields stay hidden on your public profile.</p>
            </div>
          </div>

          <div className="bc-editor-grid">
            <label>
              <span>Account Type</span>
              <select
                value={draftProfile.accountType}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, accountType: event.target.value })
                }
              >
                <option value="Collector">Collector</option>
                <option value="Store">Store</option>
              </select>
            </label>

            <label>
              <span>{draftProfile.accountType === "Store" ? "Store Name" : "Username"}</span>
              <input
                value={draftProfile.username}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, username: event.target.value })
                }
              />
            </label>

            <label>
              <span>{draftProfile.accountType === "Store" ? "Store Focus" : "Favorite TCG"}</span>
              <input
                value={draftProfile.favoriteTcg}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, favoriteTcg: event.target.value })
                }
              />
            </label>

            <label>
              <span>Favorite Set (Optional)</span>
              <input
                placeholder="Leave blank to hide"
                value={draftProfile.favoriteSet}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, favoriteSet: event.target.value })
                }
              />
            </label>

            <label>
              <span>Location (Optional)</span>
              <input
                placeholder="City / State — leave blank for privacy"
                value={draftProfile.location}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, location: event.target.value })
                }
              />
            </label>

            <label>
              <span>
                {draftProfile.accountType === "Store"
                  ? "Store Since (Optional)"
                  : "Collector Since (Optional)"}
              </span>
              <input
                placeholder="e.g. 2026"
                value={draftProfile.collectorSince}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, collectorSince: event.target.value })
                }
              />
            </label>

            <label className="bc-editor-wide">
              <span>Short Tagline (Optional)</span>
              <input
                placeholder="e.g. Chasing vintage holos & slabbed rookies"
                value={draftProfile.profileTagline}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, profileTagline: event.target.value })
                }
              />
            </label>

            <label className="bc-editor-wide">
              <span>Bio (Optional)</span>
              <textarea
                placeholder="Share a little about what you collect — or leave blank"
                value={draftProfile.bio}
                onChange={(event) =>
                  setDraftProfile({ ...draftProfile, bio: event.target.value })
                }
              />
            </label>

            <div className="bc-editor-wide">
              <span style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, color: "#cbd5e1", marginBottom: 8 }}>
                Accent Color
              </span>
              <div className="bc-accent-row">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={
                      draftProfile.profileAccentColor.toLowerCase() ===
                      preset.value.toLowerCase()
                        ? "bc-swatch active"
                        : "bc-swatch"
                    }
                    style={{ background: preset.value }}
                    aria-label={preset.label}
                    onClick={() =>
                      setDraftProfile({
                        ...draftProfile,
                        profileAccentColor: preset.value,
                      })
                    }
                  />
                ))}
                <input
                  className="bc-color-input"
                  type="color"
                  aria-label="Custom accent color"
                  value={draftProfile.profileAccentColor}
                  onChange={(event) =>
                    setDraftProfile({
                      ...draftProfile,
                      profileAccentColor: event.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="bc-editor-wide">
              <span style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, color: "#cbd5e1", marginBottom: 8 }}>
                Photos
              </span>
              <div className="bc-media-row">
                <label className="bc-file-button">
                  Upload Avatar
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => handleImageUpload(event, "avatar")}
                  />
                </label>
                {collectorProfile.avatar && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => removeImage("avatar")}
                  >
                    Remove Avatar
                  </button>
                )}
                <label className="bc-file-button">
                  Upload Banner
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => handleImageUpload(event, "profileBanner")}
                  />
                </label>
                {collectorProfile.profileBanner && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => removeImage("profileBanner")}
                  >
                    Remove Banner
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="bc-profile-actions">
            <button className="primary-button" type="submit" disabled={isSavingProfile}>
              {isSavingProfile ? "Saving..." : "Save Profile"}
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                setDraftProfile(collectorProfile);
                setIsEditingProfile(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {collectionMix.length > 0 && (
        <section className="bc-section">
          <div className="bc-section-head">
            <h3>{isStoreAccount ? "Store Inventory Mix" : "Collection Mix"}</h3>
          </div>
          <div className="bc-mix-pills">
            {collectionMix.map((item) => (
              <span className="bc-mix-pill" key={item.type}>
                {item.type} <strong>{item.count}</strong>
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="bc-section">
        <div className="bc-section-head">
          <div>
            <h3>Public Binders</h3>
            <p>Change visibility anytime from the Binders page.</p>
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
              </Link>
            ))}
          </div>
        ) : (
          <div className="bc-empty-note">
            No public binders yet. Set a binder to Public or Trade Visible on the Binders page.
          </div>
        )}
      </section>

      {isStoreAccount && !isPreviewingPublic && <StoreEvents />}

      {!isPreviewingPublic && sharing && (
        <details className="bc-disclosure">
          <summary>
            Community Sharing · {sharing.visible ? "Listed" : "Hidden"}
          </summary>
          <div className="bc-disclosure-body">
            <p>
              When listed, signed-in members can see your username, bio, location, avatar, banner, and any binders you check below.
            </p>
            <div className="bc-checkbox-list">
              {binders
                .filter((name) => getBinderVisibility(name) !== "Private")
                .map((name) => (
                  <label key={name}>
                    <input
                      type="checkbox"
                      disabled={publishing}
                      checked={sharing.names.includes(name)}
                      onChange={(e) =>
                        setSharing({
                          ...sharing,
                          names: e.target.checked
                            ? [...sharing.names, name]
                            : sharing.names.filter((n) => n !== name),
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
            </div>
            <div className="bc-profile-actions">
              <button
                className="primary-button"
                disabled={publishing || binderSettingsLoading}
                onClick={() => publish(true)}
              >
                {sharing.visible ? "Save Sharing" : "Publish to Community"}
              </button>
              {sharing.visible && (
                <>
                  <button
                    className="secondary-button"
                    disabled={publishing}
                    onClick={() => publish(false)}
                  >
                    Hide Profile
                  </button>
                  <Link className="secondary-button" to={"/community/profile/" + user.id}>
                    View as Member
                  </Link>
                </>
              )}
            </div>
          </div>
        </details>
      )}

      {!isPreviewingPublic && (
        <details className="bc-disclosure">
          <summary>Backup &amp; Restore</summary>
          <div className="bc-disclosure-body">
            <div className="bc-backup-grid">
              <div className="bc-backup-box">
                <h4>Export Backup</h4>
                <p>Save a JSON copy of your cards, binders, covers, and profile.</p>
                <button
                  className="primary-button"
                  disabled={binderSettingsLoading || cardsLoading || Boolean(cardsError)}
                  onClick={exportCollection}
                >
                  Export JSON
                </button>
              </div>
              <div className="bc-backup-box">
                <h4>Import Backup</h4>
                <p>Restore a previously exported Beacon Collect JSON file.</p>
                <label className="bc-file-button">
                  Choose File
                  <input
                    type="file"
                    accept="application/json"
                    disabled={binderSettingsLoading || cardsLoading || Boolean(cardsError)}
                    onChange={importCollection}
                  />
                </label>
              </div>
            </div>
          </div>
        </details>
      )}
    </div>
  );
}

export default Profile;
