/**
 * Stability screening engine — pure module, no DOM.
 * Module 1: Fickian moisture ingress through the container wall, scaled by the water vapour pressure
 * differential, against the useful capacity of a desiccant (AP-M28, AP-M31).
 * Module 2: Arrhenius thermal acceleration factor between a reference temperature and an exposure
 * temperature, with the equivalent duration at the reference (AP-M31, AP-M32).
 * Statuses: PASS, INFO, WARN. Screening model only: it never replaces real-time ICH Q1A(R2) testing.
 */

export const STATUS_ORDER = { INVALID: 0, PASS: 1, INFO: 2, WARN: 3 };
export const ABSOLUTE_ZERO_C = -273.15;

const validationError = (code, message) => ({ code, message });
const invalidResult = (errors, extra = {}) => ({ status: 'INVALID', validationErrors: errors, ...extra });

export const GAS_CONSTANT = 8.3144626;
export const DEFAULT_EA_KJ = 83.14;
export const DAYS_PER_MONTH = 30.4375;

/** Saturation vapour pressure of water in kPa at the temperatures used by the ionic zones. */
export const VAPOUR_PRESSURE_KPA = {
  5: 0.872,
  20: 2.339,
  25: 3.17,
  30: 4.245,
  38: 6.63,
  40: 7.381,
  60: 19.94,
};

/** Reference condition of the published WVTR figures. */
export const REFERENCE_CONDITION = { temperatureC: 38, rhPercent: 90 };

/** Storage conditions of ICH Q1A(R2), plus the raw option. */
export const ICH_CONDITIONS = [
  { id: 'zone2', label: 'ICH Zone II — 25 °C / 60% RH', temperatureC: 25, rhPercent: 60 },
  { id: 'zone4b', label: 'ICH Zone IVb — 30 °C / 75% RH', temperatureC: 30, rhPercent: 75 },
  { id: 'accelerated', label: 'Accelerated — 40 °C / 75% RH', temperatureC: 40, rhPercent: 75 },
  { id: 'raw', label: 'Raw unscaled WVTR (measured at the storage condition)', scalingFactor: 1 },
];

/** Verified material presets, editable in the tool. WVTR in g/m2/day at 38 °C / 90% RH. */
export const MATERIALS = [
  { id: 'alu-alu', label: 'Alu-Alu blister', wvtr: 0.01, areaM2: 0.025 },
  { id: 'monobloc', label: 'Monobloc aluminum tube / sealed glass', wvtr: 0.04, areaM2: 0.02 },
  { id: 'mono-pe', label: 'High-barrier Mono-PE pouch', wvtr: 0.5, areaM2: 0.025 },
  { id: 'hdpe', label: 'Standard HDPE pill bottle', wvtr: 1.2, areaM2: 0.022 },
  { id: 'pla', label: 'Uncoated PLA / bio-laminate pouch', wvtr: 30.0, areaM2: 0.025 },
];

/** Desiccant presets. capacityFraction is the useful uptake at the low humidity the sachet must hold. */
export const DESICCANTS = [
  {
    id: 'sieve-4a',
    label: '4A molecular sieve',
    capacityFraction: 0.18,
    note: 'Holds about 18% of its mass at humidity below 20% RH: the grade that keeps aw below 0.20.',
  },
  {
    id: 'silica',
    label: 'Silica gel (low-RH target <= 20% RH)',
    capacityFraction: 0.1,
    note: 'About 10% useful uptake at 20% RH. The 20 to 25% often announced is reached near 50% RH, which does not hold aw below 0.20.',
  },
  {
    id: 'none',
    label: 'None (0 g)',
    capacityFraction: 0,
    note: 'No desiccant: the water activity of the headspace follows the ingress.',
  },
];

export const DESICCANT_BY_ID = Object.fromEntries(DESICCANTS.map((item) => [item.id, item]));
export const MATERIAL_BY_ID = Object.fromEntries(MATERIALS.map((item) => [item.id, item]));

const round = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function saturationPressure(temperatureC) {
  const key = Number(temperatureC);
  if (Object.prototype.hasOwnProperty.call(VAPOUR_PRESSURE_KPA, key)) return VAPOUR_PRESSURE_KPA[key];
  // Magnus approximation for a temperature outside the table.
  const t = key;
  return round(0.61094 * Math.exp((17.625 * t) / (t + 243.04)), 3);
}

/**
 * Ratio of the water vapour partial pressure at the storage condition to the reference condition
 * (38 °C / 90% RH). Membrane permeation is driven by the partial pressure difference.
 */
export function humidityScalingFactor({ temperatureC = 25, rhPercent = 60 } = {}) {
  const errors = [];
  const temperature = Number(temperatureC);
  const humidity = Number(rhPercent);
  if (!Number.isFinite(temperature) || temperature <= ABSOLUTE_ZERO_C) {
    errors.push(validationError('INVALID_TEMPERATURE', `temperatureC = ${temperatureC} is at or below absolute zero and cannot be scaled.`));
  }
  if (!Number.isFinite(humidity) || humidity < 0 || humidity > 100) {
    errors.push(validationError('INVALID_RH', `rhPercent = ${rhPercent} is outside the physical range 0 to 100.`));
  }
  if (errors.length > 0) return invalidResult(errors);
  const reference = saturationPressure(REFERENCE_CONDITION.temperatureC) * (REFERENCE_CONDITION.rhPercent / 100);
  const condition = saturationPressure(temperature) * (humidity / 100);
  return round(condition / reference, 4);
}

/**
 * Module 1 — moisture ingress and desiccant saturation.
 * Daily ingress (mg/day) = WVTR (g/m2/day) x area (m2) x 1000 x scaling factor.
 */
export function screenPackaging(input = {}) {
  const material = MATERIAL_BY_ID[input.materialId];
  const desiccant = DESICCANT_BY_ID[input.desiccantId ?? 'sieve-4a'] ?? DESICCANTS[0];
  const condition = ICH_CONDITIONS.find((item) => item.id === input.conditionId) ?? ICH_CONDITIONS[0];

  const pick = (value, fallback) => (value === undefined || value === null || value === '' ? fallback : Number(value));
  const wvtr = pick(input.wvtr, material?.wvtr ?? 0.01);
  const areaM2 = pick(input.areaM2, material?.areaM2 ?? 0.025);
  const months = pick(input.months, 24);
  const desiccantMassG = pick(input.desiccantMassG, 2);

  const errors = [];
  if (!Number.isFinite(wvtr) || wvtr < 0) {
    errors.push(validationError('INVALID_WVTR', `wvtr = ${input.wvtr} must be a finite value of 0 or more (g/m2/day).`));
  }
  if (!Number.isFinite(areaM2) || areaM2 <= 0) {
    errors.push(validationError('INVALID_AREA', `areaM2 = ${input.areaM2} must be strictly greater than 0.`));
  }
  if (!Number.isFinite(months) || months <= 0) {
    errors.push(validationError('INVALID_MONTHS', `months = ${input.months} must be strictly greater than 0.`));
  }
  if (!Number.isFinite(desiccantMassG) || desiccantMassG < 0) {
    errors.push(validationError('INVALID_DESICCANT_MASS', `desiccantMassG = ${input.desiccantMassG} cannot be negative.`));
  }
  const scalingFactor = condition.scalingFactor ?? humidityScalingFactor(condition);
  if (scalingFactor && typeof scalingFactor === 'object') {
    errors.push(...(scalingFactor.validationErrors ?? []));
  }
  if (errors.length > 0) return invalidResult(errors, { materialId: material?.id ?? 'custom' });

  const dailyMg = wvtr * areaM2 * 1000 * scalingFactor;
  const shelfDays = months * DAYS_PER_MONTH;
  const totalIngressMg = dailyMg * shelfDays;

  const capacityMg = desiccant.capacityFraction * desiccantMassG * 1000;
  const saturationDays = dailyMg > 0 && capacityMg > 0 ? capacityMg / dailyMg : null;

  let status = 'PASS';
  let reading = '';
  if (desiccant.capacityFraction === 0 || desiccantMassG <= 0) {
    status = 'WARN';
    reading = 'No desiccant declared: the water activity of the powder follows the ingress through the wall.';
  } else if (saturationDays === null) {
    status = 'PASS';
    reading = 'Ingress below the resolution of the model: the desiccant is not consumed at the stated WVTR.';
  } else if (saturationDays < shelfDays) {
    status = 'WARN';
    reading = 'The desiccant is saturated before the end of the dated period.';
  } else if (saturationDays < shelfDays * 1.2) {
    status = 'INFO';
    reading = 'The desiccant lasts to the dated period with a margin below 20%.';
  } else {
    status = 'PASS';
    reading = 'The desiccant lasts beyond the dated period with a margin of 20% or more.';
  }

  return {
    materialId: material?.id ?? 'custom',
    materialLabel: material?.label ?? 'Custom barrier',
    wvtr,
    areaM2,
    condition,
    scalingFactor,
    dailyMg: round(dailyMg, 3),
    shelfDays: round(shelfDays, 1),
    months,
    totalIngressMg: round(totalIngressMg, 1),
    desiccantId: desiccant.id,
    desiccantLabel: desiccant.label,
    desiccantMassG,
    capacityMg: round(capacityMg, 1),
    saturationDays: saturationDays === null ? null : round(saturationDays, 1),
    status,
    reading,
  };
}

/**
 * Module 2 — Arrhenius acceleration factor.
 * AF = exp[ (Ea / R) x (1 / T_ref - 1 / T_exp) ], temperatures in kelvin.
 */
export function arrheniusFactor({ eaKJ = DEFAULT_EA_KJ, temperatureRefC = 25, temperatureExpC = 40 } = {}) {
  const errors = [];
  const eaValue = Number(eaKJ);
  const refC = Number(temperatureRefC);
  const expC = Number(temperatureExpC);
  if (!Number.isFinite(eaValue) || eaValue <= 0) {
    errors.push(validationError('INVALID_EA', `eaKJ = ${eaKJ} must be a finite activation energy above 0 kJ/mol.`));
  }
  if (!Number.isFinite(refC) || refC <= ABSOLUTE_ZERO_C) {
    errors.push(validationError('INVALID_TEMPERATURE', `temperatureRefC = ${temperatureRefC} is at or below absolute zero (${ABSOLUTE_ZERO_C} °C).`));
  }
  if (!Number.isFinite(expC) || expC <= ABSOLUTE_ZERO_C) {
    errors.push(validationError('INVALID_TEMPERATURE', `temperatureExpC = ${temperatureExpC} is at or below absolute zero (${ABSOLUTE_ZERO_C} °C).`));
  }
  if (errors.length > 0) return invalidResult(errors, { factor: null, q10: null });

  const ea = eaValue * 1000;
  const tRefK = refC - ABSOLUTE_ZERO_C;
  const tExpK = expC - ABSOLUTE_ZERO_C;
  const exponent = (ea / GAS_CONSTANT) * (1 / tRefK - 1 / tExpK);
  const factor = Math.exp(exponent);
  const q10 = Math.exp((ea / GAS_CONSTANT) * (1 / tRefK - 1 / (tRefK + 10)));
  if (!Number.isFinite(factor) || !Number.isFinite(q10)) {
    return invalidResult([validationError('INVALID_RESULT', 'The Arrhenius factor is not a finite number for these inputs.')], { factor: null, q10: null });
  }
  return { factor: round(factor, 3), q10: round(q10, 2) };
}

export function screenThermal(input = {}) {
  // A key that is absent takes the default; a key that is present must be a finite number.
  const pick = (value, fallback) => (value === undefined || value === null || value === '' ? fallback : Number(value));
  const eaKJ = pick(input.eaKJ, DEFAULT_EA_KJ);
  const temperatureRefC = pick(input.temperatureRefC, 25);
  const temperatureExpC = pick(input.temperatureExpC, 40);
  const exposureDays = pick(input.exposureDays, 60);
  const zeroOverage = Boolean(input.zeroOverage);

  const errors = [];
  if (!Number.isFinite(eaKJ) || eaKJ <= 0) errors.push(validationError('INVALID_EA', `eaKJ = ${input.eaKJ} must be a finite activation energy above 0 kJ/mol.`));
  if (!Number.isFinite(temperatureRefC) || temperatureRefC <= ABSOLUTE_ZERO_C) {
    errors.push(validationError('INVALID_TEMPERATURE', `temperatureRefC = ${input.temperatureRefC} is at or below absolute zero.`));
  }
  if (!Number.isFinite(temperatureExpC) || temperatureExpC <= ABSOLUTE_ZERO_C) {
    errors.push(validationError('INVALID_TEMPERATURE', `temperatureExpC = ${input.temperatureExpC} is at or below absolute zero.`));
  }
  if (!Number.isFinite(exposureDays) || exposureDays < 0) {
    errors.push(validationError('INVALID_EXPOSURE_DAYS', `exposureDays = ${input.exposureDays} cannot be negative.`));
  }
  if (errors.length > 0) return invalidResult(errors, { eaKJ, temperatureRefC, temperatureExpC, exposureDays, factor: null, q10: null });

  const arrhenius = arrheniusFactor({ eaKJ, temperatureRefC, temperatureExpC });
  if (arrhenius.status === 'INVALID') return invalidResult(arrhenius.validationErrors, { eaKJ, temperatureRefC, temperatureExpC, exposureDays, factor: null, q10: null });
  const { factor, q10 } = arrhenius;
  const equivalentDays = exposureDays * factor;
  if (!Number.isFinite(equivalentDays)) {
    return invalidResult([validationError('INVALID_RESULT', 'Equivalent days are not a finite number for these inputs.')], { eaKJ, temperatureRefC, temperatureExpC, exposureDays, factor, q10: null });
  }

  let status = 'PASS';
  let reading = '';
  if (equivalentDays >= 180) {
    status = 'WARN';
    reading = 'The exposure is equivalent to six months or more at the reference temperature.';
  } else if (equivalentDays >= 90) {
    status = 'INFO';
    reading = 'The exposure is equivalent to three to six months at the reference temperature.';
  } else {
    status = 'PASS';
    reading = 'The exposure stays below three months of equivalent ageing at the reference temperature.';
  }
  if (zeroOverage && status !== 'WARN') {
    status = status === 'PASS' ? 'INFO' : status;
    reading += ' With no legal overage at T0, any loss is a loss against the labelled dose itself.';
  }

  return {
    eaKJ,
    temperatureRefC,
    temperatureExpC,
    exposureDays,
    zeroOverage,
    factor,
    q10,
    equivalentDays: round(equivalentDays, 1),
    status,
    reading,
    zeroOverageNote: zeroOverage
      ? 'Active dosed at the statutory maximum: no overage at T0 compensates a thermal drift.'
      : null,
  };
}

/** One-click demonstration presets. */
export const DEMO_PRESETS = [
  {
    id: 'monobloc',
    button: 'Monobloc aluminum + 2 g 4A sieve (24m, 25 C / 60% RH)',
    packaging: {
      materialId: 'monobloc',
      conditionId: 'zone2',
      months: 24,
      desiccantId: 'sieve-4a',
      desiccantMassG: 2,
    },
    thermal: null,
  },
  {
    id: 'mono-pe-stress',
    button: 'High-barrier Mono-PE pouch + 2 g 4A sieve (24m, 38 C / 90% RH unscaled stress)',
    packaging: {
      materialId: 'mono-pe',
      conditionId: 'raw',
      months: 24,
      desiccantId: 'sieve-4a',
      desiccantMassG: 2,
    },
    thermal: null,
  },
  {
    id: 'summer-excursion',
    button: '60-day 40 C summer warehouse excursion (Ea = 83.14 kJ/mol, 0% legal overage)',
    packaging: null,
    thermal: {
      eaKJ: 83.14,
      temperatureRefC: 25,
      temperatureExpC: 40,
      exposureDays: 60,
      zeroOverage: true,
    },
  },
];

export function toStabilityMarkdown(report) {
  const lines = ['# Acta Probata — stability screening report', ''];
  if (report.packaging && report.packaging.status === 'INVALID') {
    lines.push('## Moisture ingress and desiccant saturation (AP-M28, AP-M31)');
    lines.push('');
    lines.push('- Status: INVALID — input rejected, no figure computed.');
    for (const error of report.packaging.validationErrors ?? []) lines.push(`  - ${error.code}: ${error.message}`);
    lines.push('');
  } else if (report.packaging) {
    const p = report.packaging;
    lines.push('## Moisture ingress and desiccant saturation (AP-M28, AP-M31)');
    lines.push('');
    lines.push(`- Container: ${p.materialLabel} · WVTR ${p.wvtr} g/m2/day · area ${p.areaM2} m2`);
    lines.push(`- Condition: ${p.condition.label} · scaling factor ${p.scalingFactor}`);
    lines.push(`- Daily ingress: ${p.dailyMg} mg/day · over ${p.months} months: ${p.totalIngressMg} mg`);
    lines.push(`- Desiccant: ${p.desiccantLabel}, ${p.desiccantMassG} g · useful capacity ${p.capacityMg} mg`);
    lines.push(`- Estimated saturation: ${p.saturationDays === null ? 'not reached in the model' : `${p.saturationDays} days`}`);
    lines.push(`- Status: ${p.status} — ${p.reading}`);
    lines.push('');
  }
  if (report.thermal && report.thermal.status === 'INVALID') {
    lines.push('## Arrhenius thermal acceleration (AP-M31, AP-M32)');
    lines.push('');
    lines.push('- Status: INVALID — input rejected, no figure computed.');
    for (const error of report.thermal.validationErrors ?? []) lines.push(`  - ${error.code}: ${error.message}`);
    lines.push('');
  } else if (report.thermal) {
    const t = report.thermal;
    lines.push('## Arrhenius thermal acceleration (AP-M31, AP-M32)');
    lines.push('');
    lines.push(`- Ea ${t.eaKJ} kJ/mol · ${t.temperatureRefC} °C reference against ${t.temperatureExpC} °C exposure`);
    lines.push(`- Acceleration factor: ${t.factor}x · local Q10 ${t.q10}`);
    lines.push(`- ${t.exposureDays} days at ${t.temperatureExpC} °C = ${t.equivalentDays} equivalent days at ${t.temperatureRefC} °C`);
    lines.push(`- Status: ${t.status} — ${t.reading}`);
    if (t.zeroOverageNote) lines.push(`- ${t.zeroOverageNote}`);
    lines.push('');
  }
  lines.push('Screening model only: it never replaces real-time ICH Q1A(R2) HPLC stability testing.');
  lines.push('Generated in the browser by https://actaprobata.org/stability-calc/ — CC BY 4.0.');
  return lines.join('\n');
}
