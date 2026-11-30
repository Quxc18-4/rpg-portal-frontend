const STAGE_RADIUS_MAP = {
  1: 50,
  2: 100,
  3: 150,
  4: 200,
};

export function getZoneRadiusByStage(growthStage = 1) {
  const stage = Math.min(4, Math.max(1, Number(growthStage || 1)));
  return STAGE_RADIUS_MAP[stage] || 50;
}

export function getTerritoryRadius(entity, kind) {
  const resolvedKind = kind || entity?.kind;
  if (resolvedKind === 'SAFEZONE') return Number(entity?.radius || 50);
  if (resolvedKind === 'WAYSTONE') return Number(entity?.radius || 50);
  if (resolvedKind === 'DEN') return 150;
  return getZoneRadiusByStage(entity?.growthStage);
}

// Ánh xạ chuẩn từ All_camp.yml (Stage 1 -> Stage 4)
const ZONE_CONFIG_TRANSLATIONS = {
  goblin_camp: {
    vi: ['TIỀN ĐỒN GOBLIN', 'DOANH TRẠI GOBLIN', 'PHÁO ĐÀI GOBLIN', 'VƯƠNG QUỐC GOBLIN'],
    en: ['Goblin Outpost', 'Goblin Encampment', 'Goblin Fortress', 'Goblin Kingdom'],
  },
  slime_swamp: {
    vi: ['VẾT TÍCH SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG DỊCH NHẦY'],
    en: ['Slime Traces', 'Slime Nest', 'Slime Colony', 'Mire of Ooze'],
  },
  rock_slime_cave: {
    vi: ['TÀN TÍCH SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG ĐÁ CỨNG'],
    en: ['Slime Remnants', 'Rock Slime Nest', 'Rock Slime Colony', 'Hardstone Cavern'],
  },
  poison_slime_swamp: {
    vi: ['DẤU VẾT SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG ĐỘC TỐ'],
    en: ['Toxic Traces', 'Venom Slime Nest', 'Venom Slime Colony', 'Toxic Marsh'],
  },
  heat_slime_pool: {
    vi: ['TRO TÀN SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG DUNG NHAM'],
    en: ['Slime Ashes', 'Magma Slime Nest', 'Magma Slime Colony', 'Molten Basin'],
  },
  spider_nest: {
    vi: ['DẤU VẾT NHỆN', 'Ổ NHỆN', 'TỔ NHỆN KHỔNG LỒ', 'VƯƠNG QUỐC NHỆN'],
    en: ['Spider Webbing', 'Spider Nest', 'Giant Arachnid Lair', 'Arachnid Kingdom'],
  },
  bandit_hideout: {
    vi: ['TIỀN TRẠM ĐẠO TẶC', 'DOANH TRẠI ĐẠO TẶC', 'SÀO HUYỆT ĐẠO TẶC', 'CĂN CỨ ĐẠO TẶC'],
    en: ['Bandit Watchpost', 'Bandit Camp', 'Bandit Hideout', 'Bandit Stronghold'],
  },
  undead_graveyard: {
    vi: ['ĐIỂM NHIỄM BỆNH', 'VÙNG LÂY NHIỄM', 'NGHĨA TRANG TÀ ÁC', 'VÙNG ĐẤT CHẾT'],
    en: ['Blighted Spot', 'Infection Zone', 'Cursed Graveyard', 'Deadlands'],
  },
  wolf_den: {
    vi: ['DẤU CHÂN SÓI', 'BẦY SÓI HOANG', 'LÃNH THỔ SÓI', 'VƯƠNG QUỐC SÓI ĐẦU ĐÀN'],
    en: ['Wolf Tracks', 'Feral Wolf Pack', 'Wolf Territory', 'Alpha Wolf Domain'],
  },
  spirit_ruins: {
    vi: ['HIỆN TƯỢNG SƯƠNG GIÁ', 'TÀN TÍCH BĂNG GIÁ', 'ĐIỂM ĐÓNG BĂNG', 'VÙNG TÍCH TỤ MA THUẬT'],
    en: ['Frost Anomaly', 'Glacial Ruins', 'Permafrost Core', 'Arcane Frost Nexus'],
  },
  desert_oasis: {
    vi: ['DẤU VẾT BÒ SÁT', 'Ổ DÃ THÚ', 'SÀO HUYỆT BÒ SÁT', 'VƯƠNG QUỐC SA MẠC'],
    en: ['Reptile Tracks', 'Beast Burrow', 'Reptile Lair', 'Desert Kingdom'],
  },
};

// Hỗ trợ dịch theo cả family_id lẫn zone_id (API /world/ecosystems trả về key theo zone/family)
const FAMILY_TRANSLATIONS = {
  goblin_tribe: { vi: 'Bộ Tộc Goblin', en: 'Goblin Tribe' },
  goblin_camp: { vi: 'Bộ Tộc Goblin', en: 'Goblin Tribe' },

  slime_tribe: { vi: 'Chủng Tộc Slime Đầm Lầy', en: 'Swamp Slime Tribe' },
  slime_swamp: { vi: 'Chủng Tộc Slime Đầm Lầy', en: 'Swamp Slime Tribe' },

  cave_slime_tribe: { vi: 'Chủng Tộc Slime Hang Đá', en: 'Cave Slime Tribe' },
  rock_slime_cave: { vi: 'Chủng Tộc Slime Hang Đá', en: 'Cave Slime Tribe' },

  poison_slime_tribe: { vi: 'Chủng Tộc Slime Độc', en: 'Poison Slime Tribe' },
  poison_slime_swamp: { vi: 'Chủng Tộc Slime Độc', en: 'Poison Slime Tribe' },

  heat_slime_tribe: { vi: 'Chủng Tộc Slime Dung Nham', en: 'Magma Slime Tribe' },
  heat_slime_pool: { vi: 'Chủng Tộc Slime Dung Nham', en: 'Magma Slime Tribe' },

  spider_tribe: { vi: 'Bầy Nhện Khổng Lồ', en: 'Giant Spider Brood' },
  spider_nest: { vi: 'Bầy Nhện Khổng Lồ', en: 'Giant Spider Brood' },

  bandit_faction: { vi: 'Băng Đảng Đạo Tặc', en: 'Bandit Faction' },
  bandit_hideout: { vi: 'Băng Đảng Đạo Tặc', en: 'Bandit Faction' },

  undead_horde: { vi: 'Binh Đoàn Xác Sống', en: 'Undead Horde' },
  undead_graveyard: { vi: 'Binh Đoàn Xác Sống', en: 'Undead Horde' },

  wolf_pack: { vi: 'Bầy Sói Hoang', en: 'Feral Wolf Pack' },
  wolf_den: { vi: 'Bầy Sói Hoang', en: 'Feral Wolf Pack' },

  spirit_legion: { vi: 'Quân Đoàn Băng Linh', en: 'Frost Spirit Legion' },
  spirit_ruins: { vi: 'Quân Đoàn Băng Linh', en: 'Frost Spirit Legion' },

  desert_predators: { vi: 'Dã Thú Sa Mạc', en: 'Desert Predators' },
  desert_oasis: { vi: 'Dã Thú Sa Mạc', en: 'Desert Predators' },
};

const MOB_TRANSLATIONS = {
  // Goblin
  goblin: { vi: 'Chiến Binh Goblin', en: 'Goblin Warrior' },
  goblin_shaman: { vi: 'Pháp Sư Goblin', en: 'Goblin Shaman' },
  goblin_rider: { vi: 'Kỵ Sĩ Goblin', en: 'Goblin Rider' },
  hobgoblin_vanguard: { vi: 'Hộ Vệ Hobgoblin', en: 'Hobgoblin Vanguard' },
  goblin_king: { vi: 'Vua Goblin (Boss)', en: 'Goblin King (Boss)' },
  // Slime
  smolslime: { vi: 'Slime Non', en: 'Smol Slime' },
  slime_gai: { vi: 'Slime Gai', en: 'Spiked Slime' },
  slime_nuoc: { vi: 'Slime Nước', en: 'Aqua Slime' },
  slime_da: { vi: 'Slime Đá', en: 'Rock Slime' },
  slime_crystal: { vi: 'Slime Pha Lê', en: 'Crystal Slime' },
  slime_doc_nho: { vi: 'Slime Độc Nhỏ', en: 'Small Venom Slime' },
  slime_doc: { vi: 'Slime Độc', en: 'Venom Slime' },
  slime_doc_biendi: { vi: 'Slime Độc Biến Dị', en: 'Mutated Venom Slime' },
  slime_lua: { vi: 'Slime Dung Nham', en: 'Magma Slime' },
  // Spider
  nhencon: { vi: 'Nhện Con', en: 'Spiderling' },
  nhentho: { vi: 'Nhện Thợ', en: 'Worker Spider' },
  nhengiapthep: { vi: 'Nhện Giáp Thép', en: 'Ironclad Spider' },
  nhentobac: { vi: 'Nhện Tơ Bạc', en: 'Silverweb Spider' },
  nhentusat: { vi: 'Nhện Tự Sát', en: 'Volatile Spider' },
  nhenchua: { vi: 'Nhện Chúa (Boss)', en: 'Broodmother (Boss)' },
  // Bandit
  daotac: { vi: 'Đạo Tặc', en: 'Bandit' },
  sontacchienbinh: { vi: 'Sơn Tặc Chiến Binh', en: 'Mountain Raider' },
  sontaccungthu: { vi: 'Sơn Tặc Cung Thủ', en: 'Mountain Archer' },
  // Undead
  heonhiembenh: { vi: 'Heo Nhiễm Bệnh', en: 'Plague Boar' },
  xacsong: { vi: 'Xác Sống', en: 'Risen Undead' },
  // Wolf & Snow
  soihoang: { vi: 'Sói Hoang', en: 'Feral Wolf' },
  soicathoangmac: { vi: 'Sói Cát Hoang Mạc', en: 'Dune Wolf' },
  thotuyet: { vi: 'Thỏ Tuyết', en: 'Snow Hare' },
  // Spirit
  phapsubanggia: { vi: 'Pháp Sư Băng Giá', en: 'Frost Mage' },
  // Desert
  rancat: { vi: 'Rắn Cát', en: 'Sand Viper' },
  bocapsamac: { vi: 'Bọ Cạp Sa Mạc', en: 'Desert Scorpion' },
};

function humanizeFallbackId(raw) {
  return String(raw || '')
    .replace(/&[0-9a-fk-or]/gi, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getZoneLocalizedName(configId, growthStage = 1, lang = 'vi') {
  const key = String(configId || '').toLowerCase().trim();
  const entry = ZONE_CONFIG_TRANSLATIONS[key];
  if (!entry) return humanizeFallbackId(configId || 'Vùng Quái');
  const names = entry[lang] || entry.vi;
  const idx = Math.min(names.length - 1, Math.max(0, Number(growthStage || 1) - 1));
  return names[idx];
}

export function getFamilyLocalizedName(familyOrZoneId, lang = 'vi') {
  const key = String(familyOrZoneId || '').toLowerCase().trim();
  const entry = FAMILY_TRANSLATIONS[key];
  if (!entry) return humanizeFallbackId(familyOrZoneId || 'Hệ Sinh Thái');
  return entry[lang] || entry.vi;
}

export function getMobLocalizedName(mobId, lang = 'vi') {
  const raw = String(mobId || '').trim();
  const key = raw.toLowerCase();
  const entry = MOB_TRANSLATIONS[key];
  if (entry) return entry[lang] || entry.vi;

  // Nếu backend đã trả về tiếng Việt có dấu thì giữ nguyên, chỉ đổi nếu là raw ID tiếng Anh/không dấu
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(raw)) {
    return raw;
  }
  return humanizeFallbackId(raw);
}

export function resolveNearestMainCity(world, x, z, safezones = []) {
  const mainCities = safezones.filter(
    (sz) => !sz.isOutpost && (sz.world || 'world') === (world || 'world')
  );

  if (mainCities.length === 0) {
    return {
      cityId: null,
      cityName: 'Spawn (0, 0)',
      distance: Math.round(Math.hypot(Number(x || 0), Number(z || 0)) * 10) / 10,
    };
  }

  let nearestCity = mainCities[0];
  let minDist = Infinity;

  for (const city of mainCities) {
    const cx = Number(city.coordinates?.x ?? 0);
    const cz = Number(city.coordinates?.z ?? 0);
    const radius = Number(city.radius ?? 50);
    const distFromEdge = Math.max(0, Math.hypot(Number(x || 0) - cx, Number(z || 0) - cz) - radius);
    if (distFromEdge < minDist) {
      minDist = distFromEdge;
      nearestCity = city;
    }
  }

  return {
    cityId: nearestCity.id,
    cityName: nearestCity.displayName || humanizeFallbackId(nearestCity.id),
    distance: Math.round(minDist * 10) / 10,
  };
}