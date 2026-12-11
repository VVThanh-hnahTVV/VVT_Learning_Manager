// Xác định mùa theo quý trong năm (Bắc bán cầu / lịch VN):
//  Q1 (T1-3)  → Xuân  (hoa đào, hồng + trắng)
//  Q2 (T4-6)  → Hạ    (nắng vàng)
//  Q3 (T7-9)  → Thu   (lá phong, cam)
//  Q4 (T10-12)→ Đông  (tuyết rơi, xanh dương + trắng)

export const SEASONS = [
  {
    key: "spring",
    label: "Mùa xuân",
    note: "Hoa đào",
    emoji: "🌸",
    primary: { dark: "#F06AA0", light: "#D6447A" },
    accent: "#FFB7D5",
    count: 46,
    sizes: [14, 26],
    speed: [22, 46],
  },
  {
    key: "summer",
    label: "Mùa hạ",
    note: "Nắng vàng",
    emoji: "🌻",
    primary: { dark: "#F4C01F", light: "#B88600" },
    accent: "#FFD84D",
    count: 30,
    sizes: [16, 28],
    speed: [26, 52],
  },
  {
    key: "autumn",
    label: "Mùa thu",
    note: "Lá phong",
    emoji: "🍁",
    primary: { dark: "#F2793B", light: "#D9601F" },
    accent: "#FFA866",
    count: 42,
    sizes: [16, 28],
    speed: [20, 44],
  },
  {
    key: "winter",
    label: "Mùa đông",
    note: "Tuyết rơi",
    emoji: "❄️",
    primary: { dark: "#4C8DFF", light: "#2563EB" },
    accent: "#BBD6FF",
    count: 64,
    sizes: [10, 20],
    speed: [16, 38],
  },
];

export function getSeason(date = new Date()) {
  const q = Math.floor(date.getMonth() / 3); // 0..3
  return SEASONS[q];
}

export function getSeasonByKey(key) {
  return SEASONS.find((s) => s.key === key) || null;
}
