"use client";

import { useSyncExternalStore } from "react";

const themes = ["system", "light", "dark"] as const;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readTheme() {
  try {
    return localStorage.getItem("theme") ?? "system";
  } catch {
    return "system"; // storage is blocked in this browser
  }
}

function saveTheme(theme: string) {
  try {
    localStorage.setItem("theme", theme);
  } catch {
    return;
  }
  // Browsers fire "storage" only in other tabs. The script in the root layout
  // listens for it and applies the theme.
  window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
}

export function ThemePicker() {
  const current = useSyncExternalStore(subscribe, readTheme, () => "system");

  return (
    <fieldset className="flex flex-wrap gap-6">
      <legend className="mb-3 font-medium">Theme</legend>
      {themes.map((theme) => (
        <label key={theme} className="flex items-center gap-2 capitalize">
          <input
            type="radio"
            name="theme"
            value={theme}
            checked={current === theme}
            onChange={() => saveTheme(theme)}
            className="accent-primary"
          />
          {theme}
        </label>
      ))}
    </fieldset>
  );
}
