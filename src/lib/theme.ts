export const THEME_KEY = "tff-theme";

// Runs before paint (inlined in <head>) so the saved/system theme never flashes.
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_KEY}");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark")}catch(e){}`;
