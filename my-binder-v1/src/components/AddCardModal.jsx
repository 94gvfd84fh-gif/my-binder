import { useContext, useState } from "react";
import { CardContext } from "../context/CardContext";
import { BinderContext } from "../context/BinderContext";
import { DialogContext } from "../context/DialogContext";
import { searchCardsByType, supportsCardSearch } from "../services/cardSearchApi";
import { triggerHaptic } from "../utils/nativeFeatures";

const CARD_TYPES = [
  "Pokémon",
  "Magic: The Gathering",
  "Yu-Gi-Oh!",
  "One Piece",
  "Union Arena",
  "Baseball",
  "Basketball",
  "Football",
  "Soccer",
  "Other",
];

function AddCardModal({ onClose, cardToEdit }) {
  const { addCard, editCard, cardsError } = useContext(CardContext);
  const { binders } = useContext(BinderContext);
  const { showToast } = useContext(DialogContext);

  function getStartingPrimaryBinder(card) {
    if (!card) {
      return "Main Collection";
    }

    if (card.primaryBinder) {
      return card.primaryBinder;
    }

    if (
      card.binder === "Main Collection" ||
      card.binder === "Graded Collection" ||
      card.binder === "Wishlist"
    ) {
      return card.binder;
    }

    if (card.gradingCompany && card.gradingCompany !== "Raw") {
      return "Graded Collection";
    }

    return "Main Collection";
  }

  function getStartingExtraBinders(card) {
    if (!card) {
      return [];
    }

    const extras = Array.isArray(card.extraBinders)
      ? [...card.extraBinders]
      : [];

    if (
      card.binder &&
      card.binder !== "Main Collection" &&
      card.binder !== "Graded Collection" &&
      card.binder !== "Wishlist" &&
      !extras.includes(card.binder)
    ) {
      extras.push(card.binder);
    }

    return extras;
  }

  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isExtraBinderOpen, setIsExtraBinderOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [cardType, setCardType] = useState(
    cardToEdit ? cardToEdit.cardType || "Pokémon" : "Pokémon"
  );
  const [name, setName] = useState(cardToEdit ? cardToEdit.name : "");
  const [set, setSet] = useState(cardToEdit ? cardToEdit.set : "");
  const [cardNumber, setCardNumber] = useState(
    cardToEdit ? cardToEdit.cardNumber || "" : ""
  );
  const [rarity, setRarity] = useState(cardToEdit ? cardToEdit.rarity || "" : "");
  const [condition, setCondition] = useState(
    cardToEdit ? cardToEdit.condition || "Near Mint" : "Near Mint"
  );
  const [notes, setNotes] = useState(cardToEdit ? cardToEdit.notes || "" : "");
  const [value, setValue] = useState(cardToEdit ? cardToEdit.value : "");
  const [salePrice, setSalePrice] = useState(
    cardToEdit ? cardToEdit.salePrice || "" : ""
  );
  const [status, setStatus] = useState(cardToEdit ? cardToEdit.status : "Keep");

  const [gradingCompany, setGradingCompany] = useState(
    cardToEdit ? cardToEdit.gradingCompany || "Raw" : "Raw"
  );
  const [grade, setGrade] = useState(cardToEdit ? cardToEdit.grade || "" : "");
  const [certNumber, setCertNumber] = useState(
    cardToEdit ? cardToEdit.certNumber || "" : ""
  );

  const [extraBinders, setExtraBinders] = useState(
    getStartingExtraBinders(cardToEdit)
  );

  const [favorite, setFavorite] = useState(
    cardToEdit ? cardToEdit.favorite : false
  );
  const [image, setImage] = useState(cardToEdit ? cardToEdit.image : "");

  const canSearchCards = supportsCardSearch(cardType);
  const searchExample =
    cardType === "Magic: The Gathering"
      ? "Sol Ring"
      : cardType === "Yu-Gi-Oh!"
        ? "Blue-Eyes"
        : cardType === "One Piece"
          ? "Luffy"
          : cardType === "Union Arena"
            ? "Ichigo"
            : "Charizard";

  const primaryBinder =
    status === "Wishlist"
      ? "Wishlist"
      : gradingCompany && gradingCompany !== "Raw"
      ? "Graded Collection"
      : getStartingPrimaryBinder(cardToEdit) === "Wishlist"
      ? "Main Collection"
      : "Main Collection";

  const extraBinderOptions = binders.filter((binderName) => {
    return binderName !== "Main Collection" && binderName !== "Graded Collection";
  });

  const selectedExtraBinderCount =
    status === "For Trade" && !extraBinders.includes("Trade Binder")
      ? extraBinders.length + 1
      : extraBinders.length;

  function handleCardTypeChange(event) {
    setCardType(event.target.value);
    setSearchTerm("");
    setSearchResults([]);
  }

  async function handleCardSearch() {
    if (!canSearchCards || !searchTerm.trim()) {
      return;
    }

    try {
      setIsSearching(true);
      const results = await searchCardsByType(cardType, searchTerm);
      setSearchResults(results);
      if (results.length === 0) {
        showToast(`No ${cardType} cards matched "${searchTerm.trim()}".`, "info");
      }
    } catch {
      showToast(`Could not search ${cardType} cards right now.`, "error");
    } finally {
      setIsSearching(false);
    }
  }

  function selectSearchResult(result) {
    setName(result.name);
    setSet(result.set);
    setCardNumber(result.cardNumber);
    setRarity(result.rarity);
    setImage(result.image);
    if (result.value && !value) {
      setValue(String(result.value));
    }
    setSearchResults([]);
    setSearchTerm("");
  }

  function handleImageUpload(event) {
    const file = event.target.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = function () {
      setImage(reader.result);
    };

    reader.readAsDataURL(file);
  }

  function toggleExtraBinder(binderName) {
    if (extraBinders.includes(binderName)) {
      setExtraBinders(
        extraBinders.filter((binder) => {
          return binder !== binderName;
        })
      );

      return;
    }

    setExtraBinders([...extraBinders, binderName]);
  }

  function getFinalExtraBinders() {
    const finalExtraBinders = [...extraBinders];

    if (status === "For Trade" && !finalExtraBinders.includes("Trade Binder")) {
      finalExtraBinders.push("Trade Binder");
    }

    return Array.from(
      new Set(
        finalExtraBinders.filter((binderName) => {
          return binderName !== primaryBinder;
        })
      )
    );
  }

  function getExtraBinderSummary() {
    if (selectedExtraBinderCount === 0) {
      return "Choose extra binders";
    }

    if (selectedExtraBinderCount === 1) {
      return "1 extra binder selected";
    }

    return `${selectedExtraBinderCount} extra binders selected`;
  }

  async function handleSave() {
    if (!name.trim()) {
      showToast("Card name is required.", "error");
      return;
    }

    const now = new Date().toISOString();
    const finalExtraBinders = getFinalExtraBinders();

    const cardData = {
      ...(cardToEdit || {}),
      cardType,
      name,
      set,
      cardNumber,
      rarity,
      condition,
      notes,
      value: Number(value || 0),
      salePrice: status === "For Sale" ? Number(salePrice || 0) : "",
      status,
      binder: primaryBinder,
      primaryBinder,
      extraBinders: finalExtraBinders,
      gradingCompany,
      grade,
      certNumber,
      favorite,
      image,
      createdAt: cardToEdit?.createdAt || now,
      updatedAt: now,
    };

    setIsSaving(true);

    const savedCard = cardToEdit
      ? await editCard(cardData)
      : await addCard(cardData);

    setIsSaving(false);

    if (savedCard) {
      triggerHaptic("success");
      showToast(
        cardToEdit ? "Changes saved!" : "Card added to your collection!",
        "success",
        10000
      );
      onClose();
    } else {
      showToast("Could not save card. Please try again.", "error", 6000);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-header">
          <h2>{cardToEdit ? "Edit Card" : "Add Card"}</h2>
          <button aria-label="Close card form" onClick={onClose}>X</button>
        </div>

        <form className="add-card-form">
          <div className="form-section">
            <h3>Card Type</h3>

            <select value={cardType} onChange={handleCardTypeChange}>
              {CARD_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>

            {!cardToEdit && canSearchCards && (
              <>
                <h3>{cardType} Smart Search</h3>

                <div className="smart-search-row">
                  <input
                    placeholder={`Search ${cardType} card ex: ${searchExample}`}
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleCardSearch();
                      }
                    }}
                  />

                  <button type="button" onClick={handleCardSearch}>
                    {isSearching ? "Searching..." : "Search"}
                  </button>
                </div>

                {searchResults.length > 0 && (
                  <div className="search-results">
                    {searchResults.map((result) => (
                      <button
                        type="button"
                        className="search-result-card"
                        key={result.apiId}
                        onClick={() => selectSearchResult(result)}
                      >
                        {result.image && (
                          <img src={result.image} alt={result.name} />
                        )}

                        <div>
                          <strong>{result.name}</strong>
                          <span>{result.set}</span>
                          <small>
                            #{result.cardNumber} · {result.rarity || "Unknown"}
                          </small>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {!cardToEdit && !canSearchCards && (
              <div className="manual-entry-note">
                <strong>Manual Entry</strong>
                <span>
                  Add {cardType} cards by entering the details below. Automatic
                  search for this card type can be added later.
                </span>
              </div>
            )}
          </div>

          <div className="form-section">
            <h3>Basic Information</h3>

            <input
              placeholder="Card name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />

            <input
              placeholder="Set name"
              value={set}
              onChange={(event) => setSet(event.target.value)}
            />

            <input
              placeholder="Card number ex: 199/165"
              value={cardNumber}
              onChange={(event) => setCardNumber(event.target.value)}
            />

            <input
              placeholder="Rarity ex: Secret Rare"
              value={rarity}
              onChange={(event) => setRarity(event.target.value)}
            />
          </div>

          <div className="form-section">
            <h3>Collection Details</h3>

            <select
              value={condition}
              onChange={(event) => setCondition(event.target.value)}
            >
              <option>Mint</option>
              <option>Near Mint</option>
              <option>Lightly Played</option>
              <option>Moderately Played</option>
              <option>Heavily Played</option>
              <option>Damaged</option>
            </select>

            <input
              placeholder="Estimated value"
              type="number"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />

            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option>Keep</option>
              <option>For Trade</option>
              <option>For Sale</option>
              <option>Wishlist</option>
            </select>

            {status === "For Sale" && (
              <input
                placeholder="Sale price"
                type="number"
                value={salePrice}
                onChange={(event) => setSalePrice(event.target.value)}
              />
            )}

            <div className="primary-binder-preview">
              <p>Primary Binder</p>
              <strong>{primaryBinder}</strong>
              <span>
                {primaryBinder === "Graded Collection"
                  ? "Graded cards are stored here automatically."
                  : primaryBinder === "Wishlist"
                  ? "Wishlist cards are tracked separately from owned cards."
                  : "Raw owned cards stay in your Main Collection."}
              </span>
            </div>

            <div className="extra-binder-picker">
              <p>Extra Binders</p>

              <div className="extra-binder-dropdown">
                <button
                  type="button"
                  className="extra-binder-trigger"
                  onClick={() => setIsExtraBinderOpen(!isExtraBinderOpen)}
                >
                  <span>{getExtraBinderSummary()}</span>
                  <span>{isExtraBinderOpen ? "▲" : "▼"}</span>
                </button>

                {isExtraBinderOpen && (
                  <div className="extra-binder-menu">
                    {extraBinderOptions.map((binderName) => {
                      const isAutoTradeBinder =
                        status === "For Trade" && binderName === "Trade Binder";

                      return (
                        <label
                          key={binderName}
                          className="extra-binder-option"
                        >
                          <input
                            type="checkbox"
                            checked={
                              extraBinders.includes(binderName) ||
                              isAutoTradeBinder
                            }
                            disabled={isAutoTradeBinder}
                            onChange={() => toggleExtraBinder(binderName)}
                          />

                          <span>{binderName}</span>

                          {isAutoTradeBinder && (
                            <small>Auto-added for trade cards</small>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3>Grading</h3>

            <select
              value={gradingCompany}
              onChange={(event) => setGradingCompany(event.target.value)}
            >
              <option>Raw</option>
              <option>PSA</option>
              <option>Beckett</option>
              <option>TAG</option>
              <option>CGC</option>
              <option>Other</option>
            </select>

            <input
              placeholder="Grade ex: 10, 9.5, Pristine 10"
              value={grade}
              onChange={(event) => setGrade(event.target.value)}
            />

            <input
              placeholder="Certification number"
              value={certNumber}
              onChange={(event) => setCertNumber(event.target.value)}
            />
          </div>

          <div className="form-section">
            <h3>Extras</h3>

            <textarea
              placeholder="Notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />

            <input type="file" accept="image/*" onChange={handleImageUpload} />

            {image && (
              <img className="image-preview" src={image} alt="Preview" />
            )}

            <label className="favorite-toggle">
              <input
                type="checkbox"
                checked={favorite}
                onChange={(event) => setFavorite(event.target.checked)}
              />
              Favorite
            </label>
          </div>

          {cardsError && <p className="auth-message">{cardsError}</p>}

          <button
            type="button"
            className="primary-button"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving
              ? "Saving..."
              : cardToEdit
              ? "Save Changes"
              : "Save Card"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddCardModal;