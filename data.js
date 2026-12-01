'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — données du jeu (équilibrage)
   ========================================================= */
const GRID = 32, TW = 64, TH = 32;

const RES = {
  cuivre: { name: 'Cuivre', color: '#f0a04b' },
  ether: { name: 'Lumérite', color: '#3ee89a' },
  vivres: { name: 'Vivres', color: '#9ad66b' },
  perles: { name: "Perles d'orage", color: '#b48cff' },
};
const ITEMS = {
  manuel: { name: 'Manuel de bord', desc: '+100 XP pour un héros' },
  boussole: { name: 'Boussole des vents', desc: '1 recrutement de héros' },
  code: { name: 'Code numérique', desc: 'Gagné dans les combats ; sert à améliorer le Cuirassé céleste' },
};

/* ---------------- Bâtiments ----------------
   res = ressource payée · base = coût niv.1 · t = durée niv.1 (s)
   prod/rate/store = production (par heure, à effectif complet) · capRes/cap = stockage */
const BUILD = {
  coeur: { name: "Cœur de l'île", desc: "Le cristal de Lumérite qui maintient l'île dans les airs et projette le Champ de Lumérite, qui absorbe les radiations. Son niveau débloque tout le reste.",
    size: 3, max: 25, res: 'cuivre', costs: Array.from({ length: 25 }, (_, i) => i ? Math.round(1000 * Math.pow(i, 2.2) / 10) * 10 : 0), times: Array.from({ length: 25 }, (_, i) => i ? Math.round(60 * Math.pow(i, 1.9)) : 0),
    hp: l => 1500 + 700 * l, top: '#3f6b58', side: '#2a4a3c', h: 30, cap: l => 1500 * l },
  mine: { name: 'Foreuse à cuivre', desc: 'Extrait le cuivre des roches flottantes. Produit selon le nombre de travailleurs.', size: 2, max: 25, res: 'ether', base: 150, t: 10,
    hp: l => 250 + 100 * l, top: '#b87a46', side: '#7d5232', h: 14, prod: 'cuivre', rate: l => 1200 * l, store: l => 1000 * l, workers: true },
  extracteur: { name: 'Puits de Lumérite', desc: "Extrait les éclats de Lumérite enfouis sous l'île. Produit selon le nombre de travailleurs.", size: 2, max: 25, res: 'cuivre', base: 150, t: 10,
    hp: l => 250 + 100 * l, top: '#3f8f9c', side: '#2a5f6a', h: 14, prod: 'ether', rate: l => 1200 * l, store: l => 1000 * l, workers: true },
  serre: { name: 'Serre céleste', desc: 'Cultive les vivres qui nourrissent tes colons.', size: 2, max: 25, res: 'cuivre', base: 120, t: 10,
    hp: l => 250 + 100 * l, top: '#6f9e52', side: '#4a6e36', h: 10, prod: 'vivres', rate: l => 1000 * l, store: l => 1500 * l, workers: true },
  cantine: { name: 'Cantine', desc: "Tes villageois y prennent leurs repas. Place des cuisiniers aux fourneaux : chaque cuisinier prépare les repas de plusieurs colons. Un colon nourri à la cantine consomme 30 % de vivres en moins et garde le moral.", size: 2, max: 25, res: 'cuivre', base: 180, t: 15,
    hp: l => 300 + 110 * l, top: '#c8784a', side: '#8a4e2e', h: 12, workers: true, seats: l => 8 + 4 * l, perCook: l => 3 + l },
  coffre: { name: 'Coffre-fort', desc: 'Stocke ton cuivre.', size: 2, max: 25, res: 'ether', base: 300, t: 20,
    hp: l => 400 + 200 * l, top: '#9c6b3a', side: '#694626', h: 12, capRes: 'cuivre', cap: l => 1500 * l * l },
  reservoir: { name: 'Réservoir de Lumérite', desc: 'Stocke ta Lumérite.', size: 2, max: 25, res: 'cuivre', base: 300, t: 20,
    hp: l => 400 + 200 * l, top: '#4c6f8a', side: '#33495c', h: 12, capRes: 'ether', cap: l => 1500 * l * l },
  grenier: { name: 'Grenier suspendu', desc: 'Stocke tes vivres.', size: 2, max: 25, res: 'cuivre', base: 250, t: 20,
    hp: l => 400 + 150 * l, top: '#b89a5a', side: '#7d683c', h: 12, capRes: 'vivres', cap: l => 1500 * l * l },
  cabane: { name: 'Cabane de colons', desc: 'Loge des colons. Plus de logements = plus de survivants qui rejoignent ton île.', size: 2, max: 25, res: 'cuivre', base: 100, t: 10,
    hp: l => 200 + 80 * l, top: '#a87452', side: '#714c34', h: 10, housing: l => 4 + 2 * l },
  infirmerie: { name: 'Infirmerie', desc: 'Soigne les colons irradiés.', size: 2, max: 25, res: 'ether', base: 300, t: 30,
    hp: l => 300 + 100 * l, top: '#d8e4e0', side: '#93a8a2', h: 12, heal: l => l },
  academie: { name: 'Académie des vents', desc: 'Débloque les recherches : économie, survie et art militaire.', size: 3, max: 25, res: 'cuivre', base: 500, t: 40,
    hp: l => 500 + 150 * l, top: '#5a6aa8', side: '#3c4775', h: 16 },
  phare: { name: 'Phare des héros', desc: "Attire les héros de l'Archipel. Son niveau fixe le niveau maximum de tes héros (10 par niveau).", size: 2, max: 25, res: 'ether', base: 400, t: 30,
    hp: l => 400 + 120 * l, top: '#c9c2b0', side: '#8f887a', h: 14 },
  atelier: { name: 'Atelier de guerre', desc: 'Forme les troupes. Chaque niveau débloque une nouvelle unité.', size: 3, max: 25, res: 'ether', base: 200, t: 20,
    hp: l => 500 + 150 * l, top: '#a8604c', side: '#713c2f', h: 18 },
  quai: { name: "Quai d'embarquement", desc: "Héberge ton armée. Chaque niveau augmente la capacité.", size: 3, max: 25, res: 'ether', base: 250, t: 30,
    hp: l => 400 + 100 * l, top: '#8a7a5c', side: '#5c513d', h: 8, army: l => 15 + 10 * l },
  canon: { name: 'Canon à vapeur', desc: 'Défense au sol, gros dégâts.', size: 2, max: 25, res: 'cuivre', base: 250, t: 15,
    hp: l => 420 + 150 * l, top: '#55606e', side: '#383f49', h: 16, def: { range: 7, dmg: l => 14 + 7 * l, cd: 0.9, ground: true, air: false } },
  baliste: { name: 'Baliste céleste', desc: 'Tire de lourds carreaux sur les cibles au sol et aériennes.', size: 2, max: 25, res: 'cuivre', base: 600, t: 30,
    hp: l => 380 + 130 * l, top: '#6f5a3f', side: '#4a3c2a', h: 22, def: { range: 9, dmg: l => 24 + 10 * l, cd: 1.5, ground: true, air: true } },
  caserne: { name: "Caserne d'escouade", desc: "Abrite une escouade de 3 héros. Chaque caserne ouvre une nouvelle escouade (4 au maximum) et renforce ses héros : +3 % de PV et de dégâts par niveau.", size: 2, max: 25, res: 'cuivre', base: 400, t: 30,
    hp: l => 450 + 150 * l, top: '#7a5aa8', side: '#4e3a6e', h: 16 },
  forge: { name: 'Forge des héros', desc: "Forge et améliore l'équipement de tes héros : armes, armures, casques et talismans.", size: 2, max: 25, res: 'cuivre', base: 900, t: 60,
    hp: l => 500 + 160 * l, top: '#8a5a3a', side: '#5a3a26', h: 18 },
  chantier: { name: 'Chantier naval', desc: 'Abrite le Cuirassé céleste, qui accompagne tes héros en raid et tire une Salve de Lumérite toutes les 20 secondes. Améliore-le avec des codes numériques.', size: 3, max: 1, res: 'ether', base: 800, t: 60,
    hp: l => 600 + 180 * l, top: '#5a6a8a', side: '#3a4a5e', h: 14 },
  hangar: { name: 'Abri de bâtisseur', desc: "Abrite un bâtisseur mécanique : un chantier de plus en parallèle.", size: 2, max: 1, res: 'perles',
    hp: l => 300, top: '#d9b45a', side: '#9a7d38', h: 12, instant: true },
  mur: { name: 'Rempart', desc: 'Bloque les troupes au sol ennemies. Amélioration instantanée.', size: 1, max: 25, res: 'cuivre', base: 50, t: 0,
    hp: l => 300 * l, top: '#9aa3ad', side: '#6b737c', h: 12 },
};
const SHOP_ORDER = ['cabane', 'serre', 'cantine', 'mine', 'extracteur', 'grenier', 'coffre', 'reservoir', 'infirmerie', 'academie', 'phare', 'caserne', 'forge', 'chantier', 'canon', 'baliste', 'mur', 'atelier', 'quai', 'hangar'];

// Nombre maximum par niveau du Cœur (index = niveau - 1)
// Nombre maximum de chaque bâtiment selon le niveau du Cœur (1 à 25)
const CORE_MAX = 25;
const LIM_RULES = {
  coeur: L => 1,
  mine: L => Math.min(8, 1 + Math.floor((L + 1) / 3)), extracteur: L => Math.min(8, 1 + Math.floor((L + 1) / 3)), serre: L => Math.min(8, 1 + Math.floor((L + 1) / 3)),
  coffre: L => Math.min(4, 1 + Math.floor(L / 5)), reservoir: L => Math.min(4, 1 + Math.floor(L / 5)), grenier: L => Math.min(4, 1 + Math.floor(L / 5)),
  cabane: L => Math.min(12, 3 + Math.floor(L / 2)), cantine: L => L >= 12 ? 3 : L >= 6 ? 2 : 1,
  infirmerie: L => L >= 2 ? Math.min(3, 1 + Math.floor(L / 10)) : 0, academie: L => L >= 2 ? 1 : 0, phare: L => 1,
  atelier: L => 1, quai: L => Math.min(4, 1 + Math.floor(L / 6)), canon: L => Math.min(8, 1 + Math.floor(L / 3)),
  caserne: L => L >= 16 ? 4 : L >= 9 ? 3 : L >= 4 ? 2 : 1, // 1re dès le début, 2e au niv. 4, 3e au niv. 9, 4e au niv. 16 (5e : pack)
  forge: L => L >= 9 ? 1 : 0, chantier: L => L >= 13 ? 1 : 0,
  baliste: L => L >= 2 ? Math.min(6, 1 + Math.floor(L / 3)) : 0, hangar: L => Math.min(5, 2 + Math.floor(L / 6)), mur: L => L >= 2 ? Math.min(200, 20 * L) : 0,
};
const LIMITS = {};
for (const k in LIM_RULES) LIMITS[k] = Array.from({ length: CORE_MAX }, (_, i) => LIM_RULES[k](i + 1));

/* ---------------- Survie ---------------- */
const SURV = {
  foodPerColon: 50,      // vivres / heure / colon
  fieldPerCore: 10,      // puissance du Champ par niveau de Cœur
  fieldCost: 100,        // Lumérite / heure / niveau de Cœur
  radCalm: 4,            // radiations ambiantes hors vague
  stormFactor: 1.3,      // radiations pendant une vague = niveau Cœur × 10 × facteur
  stormDur: 900,         // durée d'une vague de radiations (s) : 15 min
  stormEvery: [120, 120], // minutes entre deux vagues : toutes les 2 h
  warnBefore: 300,       // alerte avant une vague (s) : 5 min
  sickEvery: 40,         // s : un colon tombe malade si le Champ est insuffisant
  arriveEvery: 150,      // s : arrivée d'un colon si moral ≥ 60
  leaveEvery: 120,       // s : départ d'un colon si moral < 20
};

/* ---------------- Troupes ---------------- */
const TROOPS = {
  mousse: { name: 'Mousse', desc: 'Matelot bagarreur, rapide et pas cher.', hp: 70, dmg: 11, cd: 1, range: 0.7, speed: 1.3, space: 1, cost: 25, time: 5, atelier: 1, color: '#ffcf5a', target: 'any', air: false },
  harponneur: { name: 'Harponneuse', desc: 'Attaque à distance, mais fragile.', hp: 35, dmg: 10, cd: 1, range: 3.2, speed: 1.3, space: 1, cost: 50, time: 8, atelier: 2, color: '#7ee081', target: 'any', air: false },
  golem: { name: 'Golem de vapeur', desc: 'Colosse blindé qui ne cible que les défenses.', hp: 600, dmg: 22, cd: 1.2, range: 1, speed: 0.6, space: 5, cost: 250, time: 30, atelier: 3, color: '#9aa0b5', target: 'def', air: false },
  brulot: { name: 'Brûlot volant', desc: 'Ballon incendiaire : survole les remparts et bombarde les défenses.', hp: 150, dmg: 70, cd: 2, range: 0.5, speed: 0.8, space: 4, cost: 200, time: 25, atelier: 4, color: '#ff6b5a', target: 'def', air: true },
};

/* ---------------- Évolutions des troupes ----------------
   3 classes × 8 rangs. Rangs 1 à 7 : niveau de l'Atelier de guerre ; rang 8 : recherche « Doctrine d'Éclat ». */
const TROOP_CLASSES = {
  mousse: { cls: 'Mêlée', names: ['Mousse', 'Matelot', 'Bretteur', 'Vétéran des ponts', "Sabreur d'acier", 'Gardien du Cœur', 'Lame de Lumérite', "Champion d'Éclat"] },
  harponneur: { cls: 'Tir', names: ['Harponneuse', 'Tireuse', 'Arbalétrière', 'Fusilière', 'Canonnière', "Tireuse d'élite", 'Œil de Lumérite', "Sentinelle d'Éclat"] },
  golem: { cls: 'Colosse', names: ['Golem de vapeur', 'Golem de fer', 'Golem blindé', 'Golem de guerre', 'Titan de cuivre', "Titan d'acier", 'Colosse de Lumérite', "Léviathan d'Éclat"] },
};
const TIER_ATELIER = [1, 3, 6, 9, 12, 15, 18, 20]; // niveau d'Atelier requis par rang
const TIER_COL = ['#c8ccd8', '#8ad86a', '#5aa8ff', '#b07cff', '#ffb347', '#ff6a5a', '#5af08a', '#ffe08a'];
const troopId = (base, t) => t === 1 ? base : base + '_' + t;
for (const base in TROOP_CLASSES) {
  const B0 = TROOPS[base]; B0.base = base; B0.tier = 1; B0.atelier = 1;
  for (let t = 2; t <= 8; t++) {
    const m = Math.pow(1.32, t - 1);
    TROOPS[troopId(base, t)] = Object.assign({}, B0, {
      name: TROOP_CLASSES[base].names[t - 1], base, tier: t, atelier: TIER_ATELIER[t - 1],
      hp: Math.round(B0.hp * m), dmg: Math.round(B0.dmg * m), cost: Math.round(B0.cost * Math.pow(1.3, t - 1)), time: Math.round(B0.time * Math.pow(1.25, t - 1)),
      desc: `${TROOP_CLASSES[base].cls} · rang ${t}. ` + B0.desc, color: TIER_COL[t - 1],
    });
  }
  B0.name = TROOP_CLASSES[base].names[0];
}
TROOPS.brulot.base = 'brulot'; TROOPS.brulot.tier = 1; TROOPS.brulot.atelier = 5;

/* ---------------- Héros ---------------- */
const RARITY = {
  C: { name: 'Commun', color: '#a0a8b8', rate: 0.50, dup: 5 },
  R: { name: 'Rare', color: '#5aa8ff', rate: 0.38, dup: 10 },
  E: { name: 'Épique', color: '#b07cff', rate: 0.10, dup: 20 },
  L: { name: 'Légendaire', color: '#ffb347', rate: 0.02, dup: 40 },
};
const CLASSES = { assaut: 'Assaut', garde: 'Garde', eclaireur: 'Éclaireur' };
const SKILLS = { atk: 'Dégâts des troupes', hp: 'PV des troupes', gather: 'Vitesse de récolte', speed: 'Vitesse de marche', loot: 'Butin' };
const HEROES = {
  lys: { name: 'Lys Ventbrise', r: 'L', cls: 'assaut', color: '#ff7a9c', hp: 900, atk: 70, range: 1, skill: { k: 'atk', v: 0.06 }, lore: "Duelliste des hauts courants, elle danse entre les rafales." },
  orvan: { name: 'Capitaine Orvan', r: 'L', cls: 'garde', color: '#4f8cff', hp: 1500, atk: 45, range: 1, skill: { k: 'hp', v: 0.07 }, lore: "Vieux loup du ciel, il a survécu à cent vagues de radiations." },
  selene: { name: "Sélène Brume-d'Argent", r: 'E', cls: 'eclaireur', color: '#c8d4ff', hp: 600, atk: 40, range: 3.5, skill: { k: 'gather', v: 0.10 }, lore: "Cartographe qui lit les nuages comme des livres." },
  bram: { name: 'Bram le Forgeron', r: 'E', cls: 'garde', color: '#c27a4a', hp: 1200, atk: 35, range: 1, skill: { k: 'hp', v: 0.05 }, lore: "Il forge ses armures dans le cœur des orages." },
  mira: { name: 'Mira Étincelle', r: 'E', cls: 'assaut', color: '#ffd34d', hp: 520, atk: 60, range: 4, skill: { k: 'atk', v: 0.05 }, lore: "Inventrice des fusées à Lumérite. Un peu trop enthousiaste." },
  tobi: { name: 'Tobi Hélice', r: 'R', cls: 'eclaireur', color: '#7ee0c8', hp: 450, atk: 28, range: 1, skill: { k: 'speed', v: 0.08 }, lore: "Pilote de gyroplane, toujours le premier arrivé." },
  noor: { name: 'Noor Ancre', r: 'R', cls: 'garde', color: '#6fa0b0', hp: 800, atk: 24, range: 1, skill: { k: 'hp', v: 0.03 }, lore: "Docker solide comme un rocher flottant." },
  kael: { name: 'Kael Rafale', r: 'R', cls: 'assaut', color: '#ff8a5a', hp: 500, atk: 38, range: 1, skill: { k: 'atk', v: 0.03 }, lore: "Corsaire repenti… la plupart du temps." },
  pip: { name: 'Pip le Mousse', r: 'C', cls: 'assaut', color: '#ffe08a', hp: 380, atk: 22, range: 1, skill: { k: 'loot', v: 0.05 }, lore: "Le plus jeune de l'équipage, le plus doué pour trouver des trésors." },
  ashka: { name: 'Ashka Lamecendre', r: 'E', cls: 'assaut', color: '#ff6a3a', hp: 1000, atk: 66, range: 1, skill: { k: 'atk', v: 0.06 }, special: true, lore: "Survivante de la planète Nécrosa, elle a juré d'éteindre jusqu'au dernier mutant. Sa lame de cendre ne s'émousse jamais." },
  vesna: { name: 'Vesna Corde', r: 'C', cls: 'eclaireur', color: '#a8e07e', hp: 340, atk: 18, range: 3, skill: { k: 'gather', v: 0.04 }, lore: "Grimpeuse qui récolte là où personne n'ose aller." },
};
const RECRUIT_GEMS = 150;

/* ---------------- Recherche ---------------- */
const RESEARCH = {
  prod_cuivre: { cat: 'eco', name: 'Forage profond', txt: 'Production de cuivre', per: 0.08, max: 5, c: [300, 150], t: 20 },
  prod_ether: { cat: 'eco', name: 'Taille des cristaux', txt: 'Production de Lumérite', per: 0.08, max: 5, c: [150, 300], t: 20 },
  prod_vivres: { cat: 'eco', name: 'Hydroponie céleste', txt: 'Production de vivres', per: 0.08, max: 5, c: [250, 200], t: 20 },
  build_speed: { cat: 'eco', name: 'Outils mécaniques', txt: 'Vitesse de construction', per: 0.06, max: 5, c: [500, 300], t: 40 },
  champ: { cat: 'surv', name: 'Résonance du Cœur', txt: 'Puissance du Champ', per: 0.10, max: 5, c: [300, 500], t: 30 },
  champ_eco: { cat: 'surv', name: 'Cristaux purs', txt: 'Consommation du Champ', per: -0.08, max: 5, c: [200, 400], t: 30 },
  ration: { cat: 'surv', name: 'Rationnement', txt: 'Consommation de vivres', per: -0.06, max: 5, c: [300, 200], t: 25 },
  soins: { cat: 'surv', name: 'Médecine anti-radiations', txt: 'Vitesse de soin', per: 0.20, max: 5, c: [200, 300], t: 25 },
  atk: { cat: 'mil', name: 'Lames aiguisées', txt: 'Dégâts des troupes', per: 0.05, max: 5, c: [400, 400], t: 40 },
  hp: { cat: 'mil', name: 'Blindage', txt: 'PV des troupes', per: 0.05, max: 5, c: [400, 400], t: 40 },
  marche: { cat: 'mil', name: 'Logistique', txt: 'Marches simultanées', per: 1, max: 3, c: [600, 600], t: 60, flat: true },
  vitesse: { cat: 'mil', name: 'Voiles légères', txt: 'Vitesse de marche', per: 0.08, max: 5, c: [300, 300], t: 30 },
  charge: { cat: 'mil', name: 'Soutes renforcées', txt: 'Capacité de récolte', per: 0.10, max: 5, c: [300, 300], t: 30 },
  elite: { cat: 'mil', name: "Doctrine d'Éclat", txt: 'Débloque les troupes de rang 8', per: 1, max: 1, c: [60000, 60000], t: 7200, flat: true },
  formation: { cat: 'mil', name: 'Instruction', txt: 'Vitesse de formation', per: 0.08, max: 5, c: [250, 350], t: 30 },
};
const RCAT = { eco: 'Économie', surv: 'Survie', mil: 'Militaire' };

/* ---------------- Carte du monde ---------------- */
const WORLD = { size: 48, tile: 44 };
// Mutants : des survivants transformés par les radiations du Grand Éclair
const BEASTS = [
  { name: 'Rôdeur irradié', color: '#8ad86a' },
  { name: 'Colosse muté', color: '#6ab0a0' },
  { name: 'Hurleuse des cendres', color: '#c8a0ff' },
  { name: 'Brute cristalline', color: '#5af08a' },
  { name: 'Titan du Grand Éclair', color: '#ff5a3a' }, // boss unique (n'apparaît pas au hasard)
];
const NODE_NAMES = { cuivre: 'Gisement de cuivre', ether: 'Filon de Lumérite', vivres: 'Verger flottant' };
const ISLE_A = ['Rocher', 'Atoll', 'Pic', 'Nid', 'Récif', 'Bastion', 'Écueil', 'Cime'];
const ISLE_B = ['des Cendres', 'du Vent Gris', 'Pourpre', 'des Corsaires', "d'Ambre", 'des Orages', 'Foudroyé', 'Silencieux'];

/* ---------------- Quêtes ----------------
   check(S) renvoie [valeur, objectif] */
const MAIN_QUESTS = [
  { txt: 'Récolte une production (touche une bulle)', check: () => [S.stats.collect, 1], rew: { cuivre: 300 } },
  { txt: "Construis une Caserne d'escouade (menu Construire)", check: () => [countBuilt('caserne'), 1], rew: { boussole: 1, perles: 50 } },
  { txt: 'Construis une 3e Cabane de colons', check: () => [countBuilt('cabane'), 3], rew: { vivres: 500 } },
  { txt: 'Forme 5 troupes', check: () => [S.stats.trained, 5], rew: { ether: 400 } },
  { txt: 'Recrute un héros au Phare', check: () => [S.stats.recruits, 1], rew: { boussole: 2 } },
  { txt: "Améliore le Cœur de l'île au niv. 2", check: () => [coreLvl(), 2], rew: { perles: 100 } },
  { txt: 'Construis une Académie des vents', check: () => [countBuilt('academie'), 1], rew: { cuivre: 1000 } },
  { txt: 'Termine une recherche', check: () => [S.stats.research, 1], rew: { manuel: 5 } },
  { txt: 'Atteins 12 colons', check: () => [S.pop.n, 12], rew: { vivres: 1500 } },
  { txt: 'Récolte 1 000 ressources sur la carte', check: () => [S.stats.gathered, 1000], rew: { ether: 1500 } },
  { txt: 'Vaincs un Mutant', check: () => [S.stats.beasts, 1], rew: { boussole: 2, manuel: 5 } },
  { txt: 'Construis une Infirmerie', check: () => [countBuilt('infirmerie'), 1], rew: { perles: 100 } },
  { txt: 'Gagne un raid contre une île rivale', check: () => [S.stats.raidWins, 1], rew: { cuivre: 2500 } },
  { txt: 'Survis à une vague de radiations', check: () => [S.stats.storms, 1], rew: { ether: 2500 } },
  { txt: "Améliore le Cœur de l'île au niv. 3", check: () => [coreLvl(), 3], rew: { perles: 200, boussole: 3 } },
  { txt: "Améliore le Cœur de l'île au niv. 4 (2e caserne d'escouade)", check: () => [coreLvl(), 4], rew: { perles: 300, boussole: 3 } },
  { txt: 'Monte un héros au niv. 10', check: () => [maxHeroLvl(), 10], rew: { manuel: 10 } },
  { txt: 'Vaincs 5 Mutants', check: () => [S.stats.beasts, 5], rew: { boussole: 3 } },
  { txt: 'Atteins 2 000 de puissance', check: () => [power(), 2000], rew: { perles: 300 } },
  { txt: "Améliore le Cœur de l'île au niv. 6", check: () => [coreLvl(), 6], rew: { perles: 400, boussole: 5 } },
  { txt: 'Atteins 30 colons', check: () => [S.pop.n, 30], rew: { vivres: 8000 } },
  { txt: "Améliore le Cœur de l'île au niv. 9 (équipement et 3e caserne)", check: () => [coreLvl(), 9], rew: { perles: 600, boussole: 6 } },
  { txt: 'Construis la Forge des héros', check: () => [countBuilt('forge'), 1], rew: { cuivre: 20000, code: 5 } },
  { txt: "Améliore le Cœur de l'île au niv. 13 (Cuirassé céleste)", check: () => [coreLvl(), 13], rew: { perles: 800, code: 10 } },
  { txt: 'Construis le Chantier naval', check: () => [countBuilt('chantier'), 1], rew: { code: 15 } },
  { txt: "Améliore le Cœur de l'île au niv. 16 (4e caserne)", check: () => [coreLvl(), 16], rew: { perles: 1000, boussole: 8 } },
  { txt: "Améliore le Cœur de l'île au niv. 20", check: () => [coreLvl(), 20], rew: { perles: 1500, boussole: 10 } },
  { txt: "Améliore le Cœur de l'île au niv. 25", check: () => [coreLvl(), 25], rew: { perles: 3000, boussole: 15 } },
  { txt: 'Vaincs le Titan du Grand Éclair', check: () => [S.stats.titans || 0, 1], rew: { perles: 2000, boussole: 10, manuel: 30 } },
];
const DAILY = [
  { k: 'collect', txt: 'Récolte 5 productions', n: 5, pts: 10 },
  { k: 'trained', txt: 'Forme 10 troupes', n: 10, pts: 15 },
  { k: 'gathers', txt: 'Termine 1 récolte sur la carte', n: 1, pts: 20 },
  { k: 'beasts', txt: 'Vaincs 2 Mutants', n: 2, pts: 20 },
  { k: 'raids', txt: 'Lance 1 raid', n: 1, pts: 20 },
  { k: 'recruits', txt: 'Recrute 1 héros', n: 1, pts: 15 },
  { k: 'expe', txt: "Franchis 1 étape d'Expédition", n: 1, pts: 15 },
  { k: 'extinction', txt: 'Gagne 1 duel de L\'Extinction des mutants', n: 1, pts: 15 },
];
const DAILY_CHESTS = [
  { pts: 20, rew: { perles: 30, manuel: 2 } },
  { pts: 50, rew: { boussole: 1, cuivre: 1000 } },
  { pts: 80, rew: { perles: 100, boussole: 1, manuel: 5 } },
];
