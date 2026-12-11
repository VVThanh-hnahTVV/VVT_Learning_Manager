import { createTheme } from "@mui/material/styles";

export function getInitialMode() {
  const t = document.documentElement.getAttribute("data-theme");
  return t === "light" ? "light" : "dark";
}

// Trộn hai màu hex theo tỉ lệ t (0..1): t=0 → a, t=1 → b.
function mix(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function buildTheme(mode, season) {
  const dark = mode === "dark";
  const primary = season ? (dark ? season.primary.dark : season.primary.light) : dark ? "#4C8DFF" : "#2563EB";
  const tint = season ? season.primary.dark : "#4C8DFF"; // dùng để nhuốm nền/thẻ

  const baseBg = dark ? "#14161D" : "#F3F5F8";
  const basePaper = dark ? "#1B1E27" : "#FFFFFF";
  const baseDivider = dark ? "#333A4D" : "#D8DEE9";

  // Nhuốm màu mùa vào nền + thẻ để không còn "đen" trơ.
  const bg = mix(baseBg, tint, dark ? 0.06 : 0.04);
  const paper = mix(basePaper, tint, dark ? 0.08 : 0.05);
  const cardBg = mix(basePaper, tint, dark ? 0.16 : 0.1);
  const cardBorder = mix(baseDivider, tint, dark ? 0.4 : 0.35);

  return createTheme({
    palette: {
      mode,
      primary: { main: primary },
      secondary: { main: dark ? "#F3B24A" : "#CE820A" },
      success: { main: dark ? "#49CE8B" : "#159A61" },
      error: { main: dark ? "#FF6B78" : "#D23B49" },
      background: { default: bg, paper },
      divider: mix(baseDivider, tint, dark ? 0.25 : 0.2),
      text: {
        primary: dark ? "#EAECF2" : "#1A2030",
        secondary: dark ? "#99A1B3" : "#566074",
      },
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif',
      button: { textTransform: "none", fontWeight: 600 },
    },
    components: {
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
            backgroundColor: cardBg,
            borderColor: cardBorder,
          },
        },
      },
    },
  });
}
