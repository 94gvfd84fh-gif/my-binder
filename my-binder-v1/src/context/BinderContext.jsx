import { createContext, useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContext";
import { DialogContext } from "./DialogContext";
import { LEGACY_STORAGE_KEYS, STORAGE_KEYS } from "../constants/storageKeys";
import {
  getBinderSettings,
  saveBinderSettings,
} from "../services/binderService";

// eslint-disable-next-line react-refresh/only-export-components
export const BinderContext = createContext();

const BINDERS_STORAGE_KEY = STORAGE_KEYS.binders;
const GOALS_STORAGE_KEY = STORAGE_KEYS.binderGoals;
const VISIBILITY_STORAGE_KEY = STORAGE_KEYS.binderVisibility;
const COLORS_STORAGE_KEY = STORAGE_KEYS.binderColors;
const COVERS_STORAGE_KEY = STORAGE_KEYS.binderCovers;
const LEGACY_BINDERS_STORAGE_KEY = LEGACY_STORAGE_KEYS.binders;
const LEGACY_GOALS_STORAGE_KEY = LEGACY_STORAGE_KEYS.binderGoals;
const LEGACY_VISIBILITY_STORAGE_KEY = LEGACY_STORAGE_KEYS.binderVisibility;
const LEGACY_COLORS_STORAGE_KEY = LEGACY_STORAGE_KEYS.binderColors;
const LEGACY_COVERS_STORAGE_KEY = LEGACY_STORAGE_KEYS.binderCovers;

// eslint-disable-next-line react-refresh/only-export-components
export const BINDER_VISIBILITY = {
  PRIVATE: "Private",
  PUBLIC: "Public",
  TRADE_VISIBLE: "Trade Visible",
};

// eslint-disable-next-line react-refresh/only-export-components
export const defaultBinders = [
  "Main Collection",
  "Showcase Binder",
  "Trade Binder",
  "Graded Collection",
  "Wishlist",
];

const defaultBinderVisibility = {
  "Main Collection": BINDER_VISIBILITY.PRIVATE,
  "Showcase Binder": BINDER_VISIBILITY.PUBLIC,
  "Trade Binder": BINDER_VISIBILITY.TRADE_VISIBLE,
  "Graded Collection": BINDER_VISIBILITY.PRIVATE,
  Wishlist: BINDER_VISIBILITY.PRIVATE,
};

const defaultBinderColors = {
  "Main Collection": "#2563EB",
  "Showcase Binder": "#06B6D4",
  "Trade Binder": "#22C55E",
  "Graded Collection": "#F59E0B",
  Wishlist: "#EC4899",
};

function getStoredBinders() {
  const savedBinders =
    localStorage.getItem(BINDERS_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_BINDERS_STORAGE_KEY);

  if (savedBinders) {
    try {
      const parsedBinders = JSON.parse(savedBinders);

      if (Array.isArray(parsedBinders) && parsedBinders.length > 0) {
        return parsedBinders;
      }
    } catch {
      return defaultBinders;
    }
  }

  return defaultBinders;
}

function getStoredGoals() {
  const savedGoals =
    localStorage.getItem(GOALS_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_GOALS_STORAGE_KEY);

  if (savedGoals) {
    try {
      const parsedGoals = JSON.parse(savedGoals);

      if (parsedGoals && typeof parsedGoals === "object") {
        return parsedGoals;
      }
    } catch {
      return {};
    }
  }

  return {};
}

function getStoredVisibility() {
  const savedVisibility =
    localStorage.getItem(VISIBILITY_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_VISIBILITY_STORAGE_KEY);

  if (savedVisibility) {
    try {
      const parsedVisibility = JSON.parse(savedVisibility);

      if (parsedVisibility && typeof parsedVisibility === "object") {
        return {
          ...defaultBinderVisibility,
          ...parsedVisibility,
        };
      }
    } catch {
      return defaultBinderVisibility;
    }
  }

  return defaultBinderVisibility;
}

function getStoredColors() {
  const savedColors =
    localStorage.getItem(COLORS_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_COLORS_STORAGE_KEY);

  if (savedColors) {
    try {
      const parsedColors = JSON.parse(savedColors);

      if (parsedColors && typeof parsedColors === "object") {
        return {
          ...defaultBinderColors,
          ...parsedColors,
        };
      }
    } catch {
      return defaultBinderColors;
    }
  }

  return defaultBinderColors;
}

function getStoredCovers() {
  const savedCovers =
    localStorage.getItem(COVERS_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_COVERS_STORAGE_KEY);

  if (savedCovers) {
    try {
      const parsedCovers = JSON.parse(savedCovers);

      if (parsedCovers && typeof parsedCovers === "object") {
        return parsedCovers;
      }
    } catch {
      return {};
    }
  }

  return {};
}

const BINDER_SLOT_LABELS_KEY = "beacon-collect-binder-slot-labels";
const BINDER_CARD_LAYOUT_KEY = "beacon-collect-binder-card-layouts";
function getStoredObject(storageKey) {
  const savedValue = localStorage.getItem(storageKey);

  if (savedValue) {
    try {
      const parsedValue = JSON.parse(savedValue);

      if (parsedValue && typeof parsedValue === "object") {
        return parsedValue;
      }
    } catch {
      return {};
    }
  }

  return {};
}

function movePocketData(pockets, from, to) {
  function move(values) {
    const copy = { ...values };
    if (to && Object.hasOwn(copy, from)) copy[to] = copy[from];
    delete copy[from];
    return copy;
  }
  return { layouts: move(pockets.layouts), labels: move(pockets.labels) };
}

function BinderProvider({ children }) {
  const { user, authLoading } = useContext(AuthContext);

  const userId = user?.id;
  return (
    <AccountBinders key={userId || "guest"} userId={userId} authLoading={authLoading}>
      {children}
    </AccountBinders>
  );
}

function AccountBinders({ children, userId, authLoading }) {
  const { confirmAction } = useContext(DialogContext);
  const [binders, setBinders] = useState(defaultBinders);
  const [binderGoals, setBinderGoals] = useState({});
  const [binderVisibility, setBinderVisibility] = useState(defaultBinderVisibility);
  const [binderColors, setBinderColors] = useState(defaultBinderColors);
  const [binderCovers, setBinderCovers] = useState({});
  const [pockets, setPockets] = useState({ layouts: {}, labels: {} });
  const saveQueue = useRef(Promise.resolve());
  const [ready, setReady] = useState(false);
  const [binderSettingsError, setBinderSettingsError] = useState("");

  useEffect(() => {
    if (authLoading || !userId) return;
    let cancelled = false;
    async function load() {
      try {
        const row = await getBinderSettings(userId);
        if (cancelled) return;
        // Older local settings had no account identifier. Never silently
        // upload someone else's covers on a shared device.
        const legacyColors = getStoredColors();
        const legacyCovers = getStoredCovers();
        const hasLegacy = (!row && getStoredBinders().length > defaultBinders.length) ||
          (row?.binder_covers == null && Object.keys(legacyCovers).length > 0) ||
          (row?.binder_colors == null && Object.entries(legacyColors)
            .some(([name, color]) => defaultBinderColors[name] !== color));
        const migrate = hasLegacy && (await confirmAction({
          title: "Import older binder settings?",
          message:
            "This browser has older binder settings. Copy them into your signed-in account? Only choose Import if they are yours.",
          confirmLabel: "Import",
          cancelLabel: "Skip",
        }));
        if (cancelled) return;
        const names = row?.binders ?? (migrate ? getStoredBinders() : []);
        if (row && !("binder_pockets" in row)) {
          throw new Error("Run the binder pockets database update, then refresh.");
        }
        const local = {
          layouts: getStoredObject(BINDER_CARD_LAYOUT_KEY),
          labels: getStoredObject(BINDER_SLOT_LABELS_KEY),
        };
        const hasLocal = Object.keys(local.layouts).length || Object.keys(local.labels).length;
        const importPockets = row?.binder_pockets == null && hasLocal && (await confirmAction({
          title: "Import saved pocket layout?",
          message:
            "Import this browser's card positions and pocket labels into your signed-in account? Only choose Import if they are yours.",
          confirmLabel: "Import",
          cancelLabel: "Skip",
        }));
        if (cancelled) return;
        const initialPockets = row?.binder_pockets ??
          (importPockets ? local : { layouts: {}, labels: {} });
        const next = {
          pockets: initialPockets,
          userId,
          binders: [...new Set([...defaultBinders, ...names])],
          binderGoals: row?.binder_goals ?? (!row && migrate ? getStoredGoals() : {}),
          binderVisibility: { ...defaultBinderVisibility,
            ...(row?.binder_visibility ?? (!row && migrate ? getStoredVisibility() : {})) },
          binderColors: { ...defaultBinderColors,
            ...(row?.binder_colors ?? (migrate ? legacyColors : {})) },
          binderCovers: row?.binder_covers ?? (migrate ? legacyCovers : {}),
        };
        setBinders(next.binders);
        setBinderGoals(next.binderGoals);
        setBinderVisibility(next.binderVisibility);
        setBinderColors(next.binderColors);
        setBinderCovers(next.binderCovers);
        if (row && (!("binder_colors" in row) || !("binder_covers" in row))) {
          throw new Error("The database needs the binder customization update.");
        }
        setPockets(initialPockets);
        if (migrate || importPockets) await saveBinderSettings(next);
        if (!cancelled) setReady(true);
      } catch (error) {
        if (!cancelled) setBinderSettingsError(error.message);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [userId, authLoading, confirmAction]);

  async function persistBinderSettings(
    nextBinders,
    nextGoals,
    nextVisibility,
    nextColors = binderColors,
    nextCovers = binderCovers,
    nextPockets
  ) {
    if (!userId || !ready) {
      return false;
    }

    setBinderSettingsError("");

    try {
      const pendingSave = saveQueue.current.then(() => saveBinderSettings({
        userId,
        binders: nextBinders,
        binderGoals: nextGoals,
        binderVisibility: nextVisibility,
        binderColors: nextColors,
        binderCovers: nextCovers,
        pockets: nextPockets,
      }));
      saveQueue.current = pendingSave.catch(() => {});
      await pendingSave;
      setBinderSettingsError("");
      return true;
    } catch (error) {
      setBinderSettingsError(error.message);
      return false;
    }
  }

  function updatePockets(field, update) {
    const next = { ...pockets, [field]: update(pockets[field]) };
    setPockets(next);
    persistBinderSettings(binders, binderGoals, binderVisibility, binderColors, binderCovers, next);
  }

  function isDefaultBinder(name) {
    return defaultBinders.some((binder) => {
      return binder.toLowerCase() === name.toLowerCase();
    });
  }

  function binderExists(name) {
    return binders.some((binder) => {
      return binder.toLowerCase() === name.toLowerCase();
    });
  }

  function getBinderVisibility(name) {
    return binderVisibility[name] || BINDER_VISIBILITY.PRIVATE;
  }

  function setBinderVisibilityStatus(name, visibility) {
    const updatedVisibility = {
      ...binderVisibility,
      [name]: visibility,
    };

    setBinderVisibility(updatedVisibility);
    persistBinderSettings(binders, binderGoals, updatedVisibility, binderColors, binderCovers);
  }

  function getBinderColor(name) {
    return binderColors[name] || defaultBinderColors[name] || "#2563EB";
  }

  function setBinderColor(name, color) {
    if (!color) return;

    const updatedColors = {
      ...binderColors,
      [name]: color,
    };

    setBinderColors(updatedColors);
    persistBinderSettings(binders, binderGoals, binderVisibility, updatedColors, binderCovers);
  }

  function addBinder(name) {
    const trimmedName = name.trim();

    if (!trimmedName || binderExists(trimmedName)) {
      return false;
    }

    const updatedBinders = [...binders, trimmedName];
    const updatedVisibility = {
      ...binderVisibility,
      [trimmedName]: BINDER_VISIBILITY.PRIVATE,
    };
    const updatedColors = {
      ...binderColors,
      [trimmedName]: "#2563EB",
    };
    const updatedCovers = { ...binderCovers };

    setBinders(updatedBinders);
    setBinderVisibility(updatedVisibility);
    setBinderColors(updatedColors);
    setBinderCovers(updatedCovers);
    persistBinderSettings(
      updatedBinders,
      binderGoals,
      updatedVisibility,
      updatedColors,
      updatedCovers
    );

    return true;
  }

  function renameBinder(oldName, newName) {
    const trimmedName = newName.trim();

    if (
      !trimmedName ||
      isDefaultBinder(oldName) ||
      binderExists(trimmedName)
    ) {
      return false;
    }

    const updatedBinders = binders.map((binder) => {
      if (binder === oldName) {
        return trimmedName;
      }

      return binder;
    });

    const updatedGoals = { ...binderGoals };

    if (updatedGoals[oldName]) {
      updatedGoals[trimmedName] = updatedGoals[oldName];
      delete updatedGoals[oldName];
    }

    const updatedVisibility = { ...binderVisibility };
    updatedVisibility[trimmedName] =
      updatedVisibility[oldName] || BINDER_VISIBILITY.PRIVATE;
    delete updatedVisibility[oldName];

    const updatedColors = { ...binderColors };
    updatedColors[trimmedName] = getBinderColor(oldName);
    delete updatedColors[oldName];

    const updatedCovers = { ...binderCovers };

    if (updatedCovers[oldName]) {
      updatedCovers[trimmedName] = {
        ...updatedCovers[oldName],
        title: updatedCovers[oldName].title || trimmedName,
      };
      delete updatedCovers[oldName];
    }

    const nextPockets = movePocketData(pockets, oldName, trimmedName);
    setPockets(nextPockets);
    setBinders(updatedBinders);
    setBinderGoals(updatedGoals);
    setBinderVisibility(updatedVisibility);
    setBinderColors(updatedColors);
    setBinderCovers(updatedCovers);
    persistBinderSettings(
      updatedBinders,
      updatedGoals,
      updatedVisibility,
      updatedColors,
      updatedCovers,
      nextPockets
    );

    return true;
  }

  function deleteBinder(name) {
    if (isDefaultBinder(name)) {
      return false;
    }

    const updatedBinders = binders.filter((binder) => binder !== name);

    const updatedGoals = { ...binderGoals };
    delete updatedGoals[name];

    const updatedVisibility = { ...binderVisibility };
    delete updatedVisibility[name];

    const updatedColors = { ...binderColors };
    delete updatedColors[name];

    const updatedCovers = { ...binderCovers };
    delete updatedCovers[name];

    const nextPockets = movePocketData(pockets, name);
    setPockets(nextPockets);
    setBinders(updatedBinders);
    setBinderGoals(updatedGoals);
    setBinderVisibility(updatedVisibility);
    setBinderColors(updatedColors);
    setBinderCovers(updatedCovers);
    persistBinderSettings(
      updatedBinders,
      updatedGoals,
      updatedVisibility,
      updatedColors,
      updatedCovers,
      nextPockets
    );

    return true;
  }

  function setBinderGoal(name, targetCount) {
    const numericTarget = Number(targetCount);
    const updatedGoals = { ...binderGoals };

    if (!numericTarget || numericTarget < 1) {
      delete updatedGoals[name];
    } else {
      updatedGoals[name] = numericTarget;
    }

    setBinderGoals(updatedGoals);
    persistBinderSettings(binders, updatedGoals, binderVisibility, binderColors, binderCovers);
  }

  function replaceBinders(importedBinders) {
    const updatedBinders =
      !Array.isArray(importedBinders) || importedBinders.length === 0
        ? defaultBinders
        : Array.from(new Set([...defaultBinders, ...importedBinders]));

    setBinders(updatedBinders);
    persistBinderSettings(updatedBinders, binderGoals, binderVisibility, binderColors, binderCovers);
  }

  function replaceBinderGoals(importedGoals) {
    const updatedGoals =
      !importedGoals || typeof importedGoals !== "object" ? {} : importedGoals;

    setBinderGoals(updatedGoals);
    persistBinderSettings(binders, updatedGoals, binderVisibility, binderColors, binderCovers);
  }

  function replaceBinderVisibility(importedVisibility) {
    const updatedVisibility =
      !importedVisibility || typeof importedVisibility !== "object"
        ? defaultBinderVisibility
        : {
            ...defaultBinderVisibility,
            ...importedVisibility,
          };

    setBinderVisibility(updatedVisibility);
    persistBinderSettings(binders, binderGoals, updatedVisibility, binderColors, binderCovers);
  }

  function replaceBinderColors(importedColors) {
    const updatedColors =
      !importedColors || typeof importedColors !== "object"
        ? defaultBinderColors
        : {
            ...defaultBinderColors,
            ...importedColors,
          };

    setBinderColors(updatedColors);
    persistBinderSettings(binders, binderGoals, binderVisibility, updatedColors);
  }

  function getBinderCover(name) {
    return binderCovers[name] || {};
  }

  function setBinderCover(name, cover) {
    const updatedCovers = {
      ...binderCovers,
      [name]: cover || {},
    };

    setBinderCovers(updatedCovers);
    persistBinderSettings(
      binders,
      binderGoals,
      binderVisibility,
      binderColors,
      updatedCovers
    );
  }

  function replaceBinderCovers(importedCovers) {
    const updatedCovers =
      !importedCovers || typeof importedCovers !== "object" ? {} : importedCovers;

    setBinderCovers(updatedCovers);
    persistBinderSettings(
      binders,
      binderGoals,
      binderVisibility,
      binderColors,
      updatedCovers
    );
  }

  async function replaceBinderSettings(backup) {
    const nextBinders = Array.isArray(backup.binders) && backup.binders.length
      ? Array.from(new Set([...defaultBinders, ...backup.binders])) : defaultBinders;
    const objectOr = (value, fallback) => value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
    const goals = objectOr(backup.binderGoals, {});
    const visibility = { ...defaultBinderVisibility, ...objectOr(backup.binderVisibility, {}) };
    const colors = { ...defaultBinderColors, ...objectOr(backup.binderColors, {}) };
    const covers = objectOr(backup.binderCovers, binderCovers);
    const restored = {
      layouts: objectOr(backup.binderCardLayouts, {}),
      labels: objectOr(backup.binderSlotLabels, pockets.labels),
    };
    const saved = await persistBinderSettings(nextBinders, goals, visibility, colors, covers, restored);
    if (!saved) return false;
    setBinders(nextBinders);
    setBinderGoals(goals);
    setBinderVisibility(visibility);
    setBinderColors(colors);
    setPockets(restored);
    setBinderCovers(covers);
    return true;
  }

  return (
    <BinderContext.Provider
      value={{
        binders,
        setBinders,
        binderGoals,
        setBinderGoals,
        binderVisibility,
        binderColors,
        binderCovers,
        binderCardLayouts: pockets.layouts,
        binderSlotLabels: pockets.labels,
        setBinderCardLayouts: (update) => updatePockets("layouts", update),
        setBinderSlotLabels: (update) => updatePockets("labels", update),
        replaceBinderSettings,
        binderSettingsLoading: !ready,
        binderSettingsError,
        BINDER_VISIBILITY,
        addBinder,
        renameBinder,
        deleteBinder,
        setBinderGoal,
        getBinderVisibility,
        setBinderVisibilityStatus,
        getBinderColor,
        setBinderColor,
        getBinderCover,
        setBinderCover,
        replaceBinders,
        replaceBinderGoals,
        replaceBinderVisibility,
        replaceBinderColors,
        replaceBinderCovers,
        isDefaultBinder,
      }}
    >
      {children}
    </BinderContext.Provider>
  );
}

export default BinderProvider;