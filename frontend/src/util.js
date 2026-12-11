export function fmt(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60),
    s = sec % 60;
  if (m >= 60) {
    const hh = Math.floor(m / 60);
    return `${hh}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function baseTitle(id) {
  return (id || "").split("/").pop().replace(/\.(mp4|webm|mkv|m4v|mov)$/i, "");
}

// Bảng màu cho nhánh cây tri thức (khớp bản cũ).
export const KCOLORS = [
  ["blue", "#8795FF"],
  ["green", "#49CE8B"],
  ["yellow", "#F3B24A"],
  ["red", "#FF6B78"],
  ["purple", "#B57CFF"],
];

export function kcolorHex(name) {
  const f = KCOLORS.find((c) => c[0] === name);
  return f ? f[1] : KCOLORS[0][1];
}
