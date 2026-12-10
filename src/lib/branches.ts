export type BranchSlug = "general" | "food" | "agricultural" | "medical";
export type BranchPrefix = "GEN" | "FOOD" | "AGRI" | "MED";
export type ChecklistSeverity = "critical" | "major" | "minor";

export interface ChecklistTemplateItem {
  id: string;
  section: string;
  title: string;
  description: string;
  severity: ChecklistSeverity;
  measurementLabel?: string;
  measurementUnit?: string;
  expectedRange?: string;
}

export interface BranchDefinition {
  slug: BranchSlug;
  prefix: BranchPrefix;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  standards: string[];
  accentHex: string;
  theme: {
    badge: string;
    pill: string;
    headerBg: string;
    border: string;
    button: string;
    ring: string;
    softBg: string;
    text: string;
  };
  sampleEntityLabel: string;
  sampleBatchLabel: string;
  checklist: ChecklistTemplateItem[];
}

export const SUPPORTED_REGIONS = [
  { code: "IN", label: "India (IN)" },
  { code: "US", label: "United States (US)" },
  { code: "EU", label: "European Union (EU)" },
  { code: "UK", label: "United Kingdom (UK)" },
  { code: "APAC", label: "Asia-Pacific (APAC)" },
  { code: "ME", label: "Middle East (ME)" },
] as const;

export const BRANCHES: Record<BranchSlug, BranchDefinition> = {
  general: {
    slug: "general",
    prefix: "GEN",
    name: "General Goods Inspection",
    shortName: "General Goods",
    tagline: "Consumer Products, Industrial Hardware & Logistics QA",
    description:
      "End-to-end pre-shipment, dimensional tolerance, packaging integrity, and safety labeling verification for manufactured & retail goods.",
    standards: ["ISO 9001:2015", "ISO 2859-1 AQL", "ASTM D4169", "CE / UL Marking"],
    accentHex: "#2563eb",
    theme: {
      badge: "bg-blue-100 text-blue-800 border-blue-200",
      pill: "bg-blue-600 text-white",
      headerBg: "from-blue-700 via-blue-800 to-slate-900",
      border: "border-blue-200",
      button: "bg-blue-600 hover:bg-blue-700 text-white",
      ring: "focus:ring-blue-500",
      softBg: "bg-blue-50/70",
      text: "text-blue-700",
    },
    sampleEntityLabel: "Manufacturer / Warehouse",
    sampleBatchLabel: "Shipment / Lot SKU",
    checklist: [
      {
        id: "gen-1",
        section: "Packaging & Labeling",
        title: "Outer Carton & Drop-Test Integrity",
        description: "Verify corrugated carton strength, strapping, pallet wrap, and absence of transit crush damage.",
        severity: "major",
        measurementLabel: "Defect Rate (AQL)",
        measurementUnit: "%",
        expectedRange: "<= 1.5%",
      },
      {
        id: "gen-2",
        section: "Packaging & Labeling",
        title: "Barcode, SKU & Regulatory Markings",
        description: "Confirm scannable GS1 barcodes, country of origin, safety warnings, and batch lot numbers.",
        severity: "critical",
      },
      {
        id: "gen-3",
        section: "Physical & Dimensional QA",
        title: "Dimensional Tolerance & Finish Check",
        description: "Measure critical dimensions against engineering spec sheet; check surface defects or burrs.",
        severity: "major",
        measurementLabel: "Max Variance",
        measurementUnit: "mm",
        expectedRange: "+/- 0.5 mm",
      },
      {
        id: "gen-4",
        section: "Functional & Safety",
        title: "Random Sample Functional Stress Test",
        description: "Operate sampled units across full duty cycle and verify electrical/mechanical safety compliance.",
        severity: "critical",
        measurementLabel: "Sample Pass Count",
        measurementUnit: "units",
        expectedRange: "100% pass",
      },
      {
        id: "gen-5",
        section: "Documentation",
        title: "Packing List & Certificate of Conformity Match",
        description: "Cross-verify declared unit quantity, gross weight, and supplier test certificates.",
        severity: "minor",
      },
    ],
  },
  food: {
    slug: "food",
    prefix: "FOOD",
    name: "Food & Beverage Inspection",
    shortName: "Food & Beverage",
    tagline: "HACCP, Cold-Chain Compliance & Sanitary Processing QA",
    description:
      "Rigorous food safety inspections covering critical control points, cold-chain temperatures, allergen segregation, and microbiological hygiene.",
    standards: ["HACCP", "ISO 22000", "FSSAI / FDA FSMA", "GMP Food Code"],
    accentHex: "#d97706",
    theme: {
      badge: "bg-amber-100 text-amber-900 border-amber-200",
      pill: "bg-amber-600 text-white",
      headerBg: "from-amber-600 via-orange-700 to-stone-900",
      border: "border-amber-200",
      button: "bg-amber-600 hover:bg-amber-700 text-white",
      ring: "focus:ring-amber-500",
      softBg: "bg-amber-50/70",
      text: "text-amber-700",
    },
    sampleEntityLabel: "Processing Plant / Cold Storage",
    sampleBatchLabel: "Production Batch / Lot Code",
    checklist: [
      {
        id: "food-1",
        section: "Cold Chain & Thermal Control",
        title: "Chilled / Frozen Storage Core Temperature",
        description: "Probe core product temperature and verify calibrated data-logger records across transit/storage.",
        severity: "critical",
        measurementLabel: "Measured Temp",
        measurementUnit: "°C",
        expectedRange: "0°C to 4°C (or <= -18°C frozen)",
      },
      {
        id: "food-2",
        section: "Sanitation & Hygiene",
        title: "Food-Contact Surface ATP Swab & PPE",
        description: "Verify sanitizer concentration, staff PPE/hairnets, and clean-in-place (CIP) logs.",
        severity: "critical",
        measurementLabel: "ATP Swab Reading",
        measurementUnit: "RLU",
        expectedRange: "< 150 RLU",
      },
      {
        id: "food-3",
        section: "Allergen & Cross-Contamination",
        title: "Allergen Segregation & Line Clearance",
        description: "Confirm dedicated utensils, color-coded zones, and validated changeover cleaning between runs.",
        severity: "critical",
      },
      {
        id: "food-4",
        section: "Labeling & Shelf Life",
        title: "Nutrition Panel, Expiry & Lot Traceability",
        description: "Check Best-Before/Use-By stamping legibility, allergen bolding, and mock recall traceability.",
        severity: "major",
      },
      {
        id: "food-5",
        section: "Pest & Facility",
        title: "Pest Control & Air-Curtain Integrity",
        description: "Inspect bait station logs, door seals, and absence of pest activity in raw material bays.",
        severity: "major",
      },
    ],
  },
  agricultural: {
    slug: "agricultural",
    prefix: "AGRI",
    name: "Agricultural Inspection",
    shortName: "Agricultural",
    tagline: "Phytosanitary Grading, Grain Moisture & Residue Screening",
    description:
      "Field-to-silo agricultural inspections covering moisture levels, mycotoxin/pesticide screening, foreign matter grading, and export phytosanitary health.",
    standards: ["USDA / APEDA Grade", "ISPM-15 Phytosanitary", "Codex Alimentarius", "GlobalG.A.P."],
    accentHex: "#059669",
    theme: {
      badge: "bg-emerald-100 text-emerald-900 border-emerald-200",
      pill: "bg-emerald-600 text-white",
      headerBg: "from-emerald-700 via-teal-800 to-slate-900",
      border: "border-emerald-200",
      button: "bg-emerald-600 hover:bg-emerald-700 text-white",
      ring: "focus:ring-emerald-500",
      softBg: "bg-emerald-50/70",
      text: "text-emerald-700",
    },
    sampleEntityLabel: "Farm Cooperative / Silo Depot",
    sampleBatchLabel: "Harvest Lot / Container ID",
    checklist: [
      {
        id: "agri-1",
        section: "Moisture & Spoilage Prevention",
        title: "Grain / Produce Moisture Content",
        description: "Sample composite lots using calibrated moisture meter to prevent fungal/mycotoxin growth.",
        severity: "critical",
        measurementLabel: "Moisture Level",
        measurementUnit: "%",
        expectedRange: "<= 13.5% (dry grain)",
      },
      {
        id: "agri-2",
        section: "Phytosanitary & Pests",
        title: "Quarantine Pest & Soil Contamination Check",
        description: "Examine representative samples for live insects, larvae, fungal spores, or prohibited weed seeds.",
        severity: "critical",
      },
      {
        id: "agri-3",
        section: "Chemical & Residue Compliance",
        title: "Pesticide MRL & Aflatoxin Lab Screening",
        description: "Verify rapid strip or accredited lab report against destination Maximum Residue Limits.",
        severity: "critical",
        measurementLabel: "Aflatoxin Level",
        measurementUnit: "ppb",
        expectedRange: "< 10 ppb",
      },
      {
        id: "agri-4",
        section: "Grading & Purity",
        title: "Foreign Matter, Broken Kernels & Size Grade",
        description: "Sieve sample to measure foreign matter, damaged kernels, and uniform size grade classification.",
        severity: "major",
        measurementLabel: "Foreign Matter",
        measurementUnit: "%",
        expectedRange: "<= 1.0%",
      },
      {
        id: "agri-5",
        section: "Storage & Fumigation",
        title: "Silo Ventilation & ISPM-15 Pallet Stamp",
        description: "Confirm ambient humidity, aeration logs, and heat-treated wood packaging compliance.",
        severity: "minor",
      },
    ],
  },
  medical: {
    slug: "medical",
    prefix: "MED",
    name: "Medical & Pharma Inspection",
    shortName: "Medical & Pharma",
    tagline: "GMP, ISO 13485 Sterility, Cleanroom & Cold-Chain Biologics",
    description:
      "High-assurance regulatory inspections for medical devices, pharmaceuticals, diagnostic kits, and sterile clinical supply chains.",
    standards: ["ISO 13485:2016", "WHO GMP", "FDA 21 CFR Part 820", "EU MDR"],
    accentHex: "#e11d48",
    theme: {
      badge: "bg-rose-100 text-rose-900 border-rose-200",
      pill: "bg-rose-600 text-white",
      headerBg: "from-rose-700 via-red-800 to-slate-900",
      border: "border-rose-200",
      button: "bg-rose-600 hover:bg-rose-700 text-white",
      ring: "focus:ring-rose-500",
      softBg: "bg-rose-50/70",
      text: "text-rose-700",
    },
    sampleEntityLabel: "Medical Facility / Pharma Depot",
    sampleBatchLabel: "Sterile Lot / UDI Batch",
    checklist: [
      {
        id: "med-1",
        section: "Sterility & Cleanroom",
        title: "Cleanroom Differential Pressure & HEPA Check",
        description: "Verify ISO Class particulate counts, positive pressure cascade, and autoclave sterilization indicators.",
        severity: "critical",
        measurementLabel: "Pressure Diff",
        measurementUnit: "Pa",
        expectedRange: ">= 15 Pa",
      },
      {
        id: "med-2",
        section: "Biologics Cold Chain",
        title: "2°C–8°C Pharma Cold-Chain Excursion Audit",
        description: "Review continuous telemetry logs for zero temperature excursions and validated thermal shippers.",
        severity: "critical",
        measurementLabel: "Chamber Temp",
        measurementUnit: "°C",
        expectedRange: "2.0°C to 8.0°C",
      },
      {
        id: "med-3",
        section: "Traceability & UDI",
        title: "Unique Device Identifier (UDI) & Serialization",
        description: "Scan DataMatrix serialization codes and verify tamper-evident seals on primary packaging.",
        severity: "critical",
      },
      {
        id: "med-4",
        section: "Calibration & Quality System",
        title: "Instrument Calibration & CoA Verification",
        description: "Confirm current NIST-traceable calibration stickers and signed Certificate of Analysis for lot.",
        severity: "major",
      },
      {
        id: "med-5",
        section: "Regulatory & Vigilance",
        title: "IFU Multilingual Inserts & CAPA Log Review",
        description: "Check Instructions for Use (IFU) accuracy and open Corrective & Preventive Action (CAPA) closures.",
        severity: "major",
      },
    ],
  },
};

export const BRANCH_LIST: BranchDefinition[] = [
  BRANCHES.general,
  BRANCHES.food,
  BRANCHES.agricultural,
  BRANCHES.medical,
];

const PREFIX_TO_SLUG: Record<BranchPrefix, BranchSlug> = {
  GEN: "general",
  FOOD: "food",
  AGRI: "agricultural",
  MED: "medical",
};

export function isValidBranchSlug(value: string): value is BranchSlug {
  return Object.prototype.hasOwnProperty.call(BRANCHES, value);
}

export function getBranchBySlug(slug: string): BranchDefinition | null {
  if (isValidBranchSlug(slug)) {
    return BRANCHES[slug];
  }
  return null;
}

export function getBranchByPrefix(prefix: string): BranchDefinition | null {
  const upper = prefix.trim().toUpperCase() as BranchPrefix;
  const slug = PREFIX_TO_SLUG[upper];
  return slug ? BRANCHES[slug] : null;
}

export function getBranchFromUsername(username: string): BranchDefinition | null {
  if (!username) return null;
  const [prefix] = username.trim().toUpperCase().split("-");
  if (!prefix) return null;
  return getBranchByPrefix(prefix);
}

export function getBranchRoute(slug: BranchSlug): string {
  return `/branch/${slug}`;
}
