export interface ServiceCategory {
  id: string;
  label: string;
  description: string;
}

export const SERVICE_CATEGORIES: readonly ServiceCategory[] = [
  { id: "plumbing_electrical", label: "水電維修", description: "漏水、跳電、馬桶衛浴、燈具安裝" },
  { id: "ac_appliance", label: "冷氣家電", description: "冷氣清洗、不冷維修、洗衣機與冰箱" },
  { id: "home_cleaning", label: "居家清潔", description: "定期打掃、空屋細清、裝潢後清潔" },
  { id: "renovation_carpentry", label: "裝修木工", description: "油漆、木作、系統櫃修繕、泥作" },
  { id: "tutor_nanny", label: "家教/保母", description: "課業伴讀、才藝教學、到府托育" },
  { id: "moving_hauling", label: "搬家清運", description: "自助搬家、大型家具清運、廢棄物處理" },
  { id: "locksmith", label: "開鎖配鎖", description: "緊急開鎖、電子鎖安裝、換鎖芯" },
  { id: "auto_moto_repair", label: "汽機車修護", description: "定期保養、道路救援、鈑金烤漆" },
] as const;

export type ServiceCategoryId = (typeof SERVICE_CATEGORIES)[number]["id"];

export interface CityAreaGroup {
  city: string;
  districts: readonly string[];
}

export const SERVICE_AREA_GROUPS: readonly CityAreaGroup[] = [
  {
    city: "新竹縣",
    districts: ["竹北市", "竹東鎮", "新豐鄉", "湖口鄉", "寶山鄉"],
  },
  {
    city: "新竹市",
    districts: ["東區", "北區", "香山區"],
  },
  {
    city: "台北市",
    districts: [
      "中正區",
      "大同區",
      "中山區",
      "松山區",
      "大安區",
      "萬華區",
      "信義區",
      "士林區",
      "北投區",
      "內湖區",
      "南港區",
      "文山區",
    ],
  },
  {
    city: "新北市",
    districts: [
      "板橋區",
      "三重區",
      "中和區",
      "永和區",
      "新莊區",
      "新店區",
      "土城區",
      "蘆洲區",
      "汐止區",
      "林口區",
      "淡水區",
    ],
  },
  {
    city: "桃園市",
    districts: ["桃園區", "中壢區", "平鎮區", "八德區", "楊梅區", "蘆竹區", "龜山區"],
  },
  {
    city: "台中市",
    districts: ["西屯區", "北屯區", "南屯區", "西區", "北區", "南區", "大里區", "太平區"],
  },
  {
    city: "台南市",
    districts: ["東區", "中西區", "北區", "安平區", "永康區", "安南區"],
  },
  {
    city: "高雄市",
    districts: ["左營區", "鼓山區", "三民區", "苓雅區", "前鎮區", "鳳山區", "楠梓區"],
  },
] as const;

export const ALL_SERVICE_AREAS: readonly string[] = SERVICE_AREA_GROUPS.flatMap(
  (group) => group.districts.map((district) => `${group.city}${district}`)
);

export function getCategoryLabel(categoryId: string): string {
  return SERVICE_CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

/**
 * Normalizes a category input: if the user typed the exact label of a preset
 * category (e.g., "水電維修"), map it back to its canonical preset ID so
 * filtering stays consistent. Otherwise keep the trimmed custom label.
 */
export function normalizeCategoryValue(raw: string): string {
  const trimmed = raw.trim();
  const byId = SERVICE_CATEGORIES.find((c) => c.id === trimmed);
  if (byId) return byId.id;
  const byLabel = SERVICE_CATEGORIES.find((c) => c.label === trimmed);
  if (byLabel) return byLabel.id;
  return trimmed;
}

export function isValidCategory(categoryValue: string): boolean {
  const trimmed = categoryValue.trim();
  if (SERVICE_CATEGORIES.some((c) => c.id === trimmed)) {
    return true;
  }
  return trimmed.length >= 2 && trimmed.length <= 20;
}

export function isValidServiceArea(area: string): boolean {
  return ALL_SERVICE_AREAS.includes(area);
}
