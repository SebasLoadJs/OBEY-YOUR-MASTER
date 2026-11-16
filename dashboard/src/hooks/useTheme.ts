import { type Preference, useRootPreference } from "@/hooks/rootPreference";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Dark is the OBEY default; system mode follows the browser when explicitly selected. */
export const THEME: Preference<Theme> = {
	attribute: "data-theme",
	storageKey: "testify:theme",
	options: THEMES,
	fallback: "dark",
};

export function useTheme(): { theme: Theme; setTheme: (next: Theme) => void } {
	const { value, choose } = useRootPreference(THEME);

	return { theme: value, setTheme: choose };
}
