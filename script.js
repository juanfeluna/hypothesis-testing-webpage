const $ = (id) => document.getElementById(id);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function toNumber(value, fallback = 0) {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function mean(arr) {
  if (!arr.length) return NaN;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function sampleStd(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((sum, x) => sum + (x - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const abs = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * abs);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-abs * abs);
  return sign * y;
}

function normalCdf(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function normalPdf(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function inverseNormal(p) {
  if (p <= 0 || p >= 1) {
    return NaN;
  }
  const a = [
    -3.969683028665376e+01,
     2.209460984245205e+02,
    -2.759285104469687e+02,
     1.383577518672690e+02,
    -3.066479806614716e+01,
     2.506628277459239e+00
  ];
  const b = [
    -5.447609879822406e+01,
     1.615858368580409e+02,
    -1.556989798598866e+02,
     6.680131188771972e+01,
    -1.328068155288572e+01
  ];
  const c = [
    -7.784894002430293e-03,
    -3.223964580411365e-01,
    -2.400758277161838e+00,
    -2.549732539343734e+00,
     4.374664141464968e+00,
     2.938163982698783e+00
  ];
  const d = [
     7.784695709041462e-03,
     3.224671290700398e-01,
     2.445134137142996e+00,
     3.754408661907416e+00
  ];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q, r;

  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (phigh < p) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5;
  r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

function formatNum(value, digits = 4) {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

function formatP(value) {
  if (!Number.isFinite(value)) return '—';
  return value < 0.0001 ? '< 0.0001' : value.toFixed(4);
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      row.push(current.trim());
      current = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      row.push(current.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      current = '';
    } else {
      current += char;
    }
  }
  if (current.length || row.length) {
    row.push(current.trim());
    if (row.some(cell => cell !== '')) rows.push(row);
  }
  return rows;
}

function numericColumn(values) {
  return values.every(v => v !== '' && Number.isFinite(Number(v)));
}

function isBinary(values) {
  return values.every(v => v === '0' || v === '1' || v === 0 || v === 1 || v === 'yes' || v === 'no' || v === 'true' || v === 'false');
}

function binaryTo01(v) {
  const s = String(v).trim().toLowerCase();
  if (s === '1' || s === 'yes' || s === 'true') return 1;
  return 0;
}

function detectType(rows, headers) {
  const body = rows.slice(1);
  if (headers.length === 2) {
    const cols = [body.map(r => r[0]), body.map(r => r[1])];
    if (cols.every(numericColumn)) {
      return 'wide-mean';
    }
  }
  if (headers.length >= 2) {
    return 'long';
  }
  return 'unknown';
}

function createTable(headers, rows, maxRows = 8) {
  const limited = rows.slice(0, maxRows);
  let html = '<table><thead><tr>';
  headers.forEach(h => html += `<th>${escapeHTML(h)}</th>`);
  html += '</tr></thead><tbody>';
  limited.forEach(r => {
    html += '<tr>' + r.map(cell => `<td>${escapeHTML(cell)}</td>`).join('') + '</tr>';
  });
  html += '</tbody></table>';
  return html;
}

function escapeHTML(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function drawNormalChart(canvas, z, alpha, direction, title, pValue) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const displayWidth = canvas.clientWidth || canvas.width;
  const displayHeight = canvas.height;
  canvas.width = displayWidth * dpr;
  canvas.height = displayHeight * dpr;
  ctx.scale(dpr, dpr);

  const width = displayWidth;
  const height = displayHeight;
  ctx.clearRect(0, 0, width, height);

  const margin = { top: 28, right: 30, bottom: 46, left: 44 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const baselineY = margin.top + plotH * 0.82;
  const xMin = -4;
  const xMax = 4;
  const yMax = normalPdf(0);

  const xToPx = (x) => margin.left + (x - xMin) / (xMax - xMin) * plotW;
  const yToPx = (y) => baselineY - (y / yMax) * (plotH * 0.72);

  function shadeRegion(startX, endX) {
    ctx.beginPath();
    let first = true;
    const step = 0.02;
    for (let x = startX; x <= endX; x += step) {
      const px = xToPx(x);
      const py = yToPx(normalPdf(x));
      if (first) {
        ctx.moveTo(px, baselineY);
        ctx.lineTo(px, py);
        first = false;
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.lineTo(xToPx(endX), baselineY);
    ctx.closePath();
    ctx.fill();
  }

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Grid and axes
  ctx.strokeStyle = '#dbe3f0';
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    const x = xToPx(i);
    ctx.beginPath();
    ctx.moveTo(x, margin.top);
    ctx.lineTo(x, baselineY);
    ctx.stroke();

    ctx.fillStyle = '#5f6b85';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(String(i), x, baselineY + 18);
  }

  ctx.beginPath();
  ctx.moveTo(margin.left, baselineY);
  ctx.lineTo(width - margin.right, baselineY);
  ctx.strokeStyle = '#162033';
  ctx.stroke();

  // curve
  ctx.beginPath();
  ctx.strokeStyle = '#2f6fed';
  ctx.lineWidth = 3;
  for (let i = -4; i <= 4; i += 0.01) {
    const px = xToPx(i);
    const py = yToPx(normalPdf(i));
    if (i === -4) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // critical region
  const zCritLeft = direction === 'left' ? inverseNormal(alpha) : (direction === 'two' ? inverseNormal(alpha / 2) : inverseNormal(1 - alpha));
  const zCritRight = direction === 'left' ? inverseNormal(1 - alpha) : (direction === 'two' ? inverseNormal(1 - alpha / 2) : inverseNormal(1 - alpha));

  ctx.fillStyle = 'rgba(214, 69, 69, 0.28)';
  if (direction === 'left') {
    shadeRegion(xMin, zCritLeft);
  } else if (direction === 'right') {
    shadeRegion(zCritRight, xMax);
  } else {
    shadeRegion(xMin, zCritLeft);
    shadeRegion(zCritRight, xMax);
  }

  // p-value region
  ctx.fillStyle = 'rgba(30, 142, 90, 0.26)';
  if (direction === 'left') {
    shadeRegion(xMin, z);
  } else if (direction === 'right') {
    shadeRegion(z, xMax);
  } else {
    shadeRegion(xMin, -Math.abs(z));
    shadeRegion(Math.abs(z), xMax);
  }

  // observed z
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xToPx(z), margin.top + 4);
  ctx.lineTo(xToPx(z), baselineY);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`z = ${Number.isFinite(z) ? z.toFixed(3) : '—'}`, xToPx(z), margin.top - 2);

  // labels
  ctx.fillStyle = '#5f6b85';
  ctx.font = '13px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(title, margin.left, 18);
  ctx.fillText(`p-value ≈ ${formatP(pValue)}`, width - 220, 18);

  ctx.fillStyle = '#d64545';
  ctx.fillText('critical region', margin.left, margin.top + 18);
  ctx.fillStyle = '#1e8e5a';
  ctx.fillText('p-value region', margin.left + 120, margin.top + 18);
}

function decisionText(pValue, alpha) {
  return pValue <= alpha ? 'Reject H₀' : 'Fail to reject H₀';
}

function conclusionText({ decision, direction, kind, testLabel, benchmarkLabel }) {
  const relation = direction === 'left' ? 'lower than' : direction === 'right' ? 'higher than' : 'different from';
  if (decision === 'Reject H₀') {
    return `There is enough statistical evidence to say that ${testLabel} is ${relation} ${benchmarkLabel} for this ${kind} test.`;
  }
  return `There is not enough statistical evidence to say that ${testLabel} is ${relation} ${benchmarkLabel} for this ${kind} test.`;
}

function updateManual() {
  const testType = $('manualTestType').value;
  const direction = $('manualDirection').value;
  const alpha = toNumber($('manualAlphaNumber').value, 0.05);

  $('manualAlphaRange').value = alpha;
  $('manualAlphaNumber').value = alpha;

  $('manualProportion').classList.toggle('hidden', testType !== 'proportion');
  $('manualMean').classList.toggle('hidden', testType !== 'mean');

  let z = NaN;
  let pValue = NaN;
  let crit = NaN;
  let formula = '';
  let kind = '';
  let testLabel = '';
  let benchmarkLabel = '';

  if (testType === 'proportion') {
    const p0 = clamp(toNumber($('p0Number').value, 0.5), 0, 1);
    const phat = clamp(toNumber($('phatNumber').value, 0.6), 0, 1);
    const n = Math.max(1, Math.floor(toNumber($('nPropNumber').value, 100)));

    $('p0Range').value = p0;
    $('p0Number').value = p0;
    $('phatRange').value = phat;
    $('phatNumber').value = phat;
    $('nPropRange').value = n;
    $('nPropNumber').value = n;

    const se = Math.sqrt((p0 * (1 - p0)) / n);
    z = se > 0 ? (phat - p0) / se : NaN;
    pValue = direction === 'left'
      ? normalCdf(z)
      : direction === 'right'
        ? 1 - normalCdf(z)
        : 2 * (1 - normalCdf(Math.abs(z)));
    crit = direction === 'left'
      ? inverseNormal(alpha)
      : direction === 'right'
        ? inverseNormal(1 - alpha)
        : inverseNormal(1 - alpha / 2);

    formula = `z = (p̂ - p₀) / √[p₀(1 - p₀) / n] = (${phat.toFixed(3)} - ${p0.toFixed(3)}) / √[...]`;
    kind = 'proportion';
    testLabel = 'the sample proportion';
    benchmarkLabel = 'the benchmark proportion';
  } else {
    const mu0 = toNumber($('mu0Number').value, 50);
    const xbar = toNumber($('xbarNumber').value, 56);
    const sd = Math.max(0.0001, toNumber($('sdNumber').value, 12));
    const n = Math.max(1, Math.floor(toNumber($('nMeanNumber').value, 36)));
    const seManual = toNumber($('seNumber').value, NaN);

    $('mu0Range').value = mu0;
    $('mu0Number').value = mu0;
    $('xbarRange').value = xbar;
    $('xbarNumber').value = xbar;
    $('sdRange').value = sd;
    $('sdNumber').value = sd;
    $('nMeanRange').value = n;
    $('nMeanNumber').value = n;

    let se = Number.isFinite(seManual) && seManual > 0 ? seManual : sd / Math.sqrt(n);
    $('seRange').value = se;
    if (Number.isFinite(seManual) && seManual > 0) $('seNumber').value = seManual;

    z = se > 0 ? (xbar - mu0) / se : NaN;
    pValue = direction === 'left'
      ? normalCdf(z)
      : direction === 'right'
        ? 1 - normalCdf(z)
        : 2 * (1 - normalCdf(Math.abs(z)));
    crit = direction === 'left'
      ? inverseNormal(alpha)
      : direction === 'right'
        ? inverseNormal(1 - alpha)
        : inverseNormal(1 - alpha / 2);

    formula = `z = (x̄ - μ₀) / SE = (${xbar.toFixed(3)} - ${mu0.toFixed(3)}) / ${se.toFixed(3)}`;
    kind = 'mean';
    testLabel = 'the sample mean';
    benchmarkLabel = 'the benchmark mean';
  }

  const decision = decisionText(pValue, alpha);
  $('manualFormula').textContent = formula;
  $('manualZ').textContent = formatNum(z);
  $('manualP').textContent = formatP(pValue);
  $('manualCritical').textContent = formatNum(crit);
  $('manualDecision').textContent = decision;
  $('manualConclusion').textContent = conclusionText({ decision, direction, kind, testLabel, benchmarkLabel });
  $('manualErrors').textContent = decision === 'Reject H₀'
    ? 'Type I risk remains if H₀ is true.'
    : 'Type II risk remains if H₁ is true.';

  drawNormalChart($('manualChart'), z, alpha, direction, 'Manual test on the normal curve', pValue);
}

let csvState = {
  headers: [],
  rows: [],
  mode: 'auto',
  detected: 'unknown'
};

function setSelectOptions(select, options, selected = '') {
  select.innerHTML = '';
  options.forEach(opt => {
    const option = document.createElement('option');
    option.value = opt;
    option.textContent = opt;
    if (opt === selected) option.selected = true;
    select.appendChild(option);
  });
}

function updateCSVControls() {
  const { headers, detected } = csvState;
  const hasData = headers.length > 0;

  for (const id of ['groupColumn', 'valueColumn', 'groupAColumn', 'groupBColumn', 'benchmarkGroup', 'testGroup']) {
    $(id).disabled = !hasData;
  }

  if (!hasData) return;

  setSelectOptions($('groupColumn'), headers, headers[0]);
  setSelectOptions($('valueColumn'), headers, headers[Math.min(1, headers.length - 1)]);
  setSelectOptions($('groupAColumn'), headers, headers[0]);
  setSelectOptions($('groupBColumn'), headers, headers[Math.min(1, headers.length - 1)]);

  const groups = getLongGroups();
  if (groups.length) {
    setSelectOptions($('benchmarkGroup'), groups, groups[0]);
    setSelectOptions($('testGroup'), groups, groups[Math.min(1, groups.length - 1)] || groups[0]);
  }

  $('csvDetected').textContent = detected;
}

function getLongGroups() {
  const groupIdx = $('groupColumn').selectedIndex;
  if (groupIdx < 0) return [];
  const headers = csvState.headers;
  const groupHeader = $('groupColumn').value || headers[0];
  const valueHeader = $('valueColumn').value || headers[1];

  const gIndex = headers.indexOf(groupHeader);
  const vIndex = headers.indexOf(valueHeader);
  if (gIndex < 0 || vIndex < 0) return [];

  const groups = [...new Set(csvState.rows.slice(1).map(r => r[gIndex]).filter(v => v !== ''))];
  return groups;
}

function summarizeArray(arr) {
  return {
    n: arr.length,
    mean: mean(arr),
    sd: sampleStd(arr)
  };
}

function updateCSV() {
  const alpha = toNumber($('csvAlphaNumber').value, 0.05);
  $('csvAlphaRange').value = alpha;
  $('csvAlphaNumber').value = alpha;

  if (!csvState.headers.length) {
    $('csvSummary').textContent = 'Upload a CSV to begin.';
    $('csvDecision').textContent = '—';
    $('csvConclusion').textContent = '';
    $('csvZ').textContent = '—';
    $('csvP').textContent = '—';
    $('csvCritical').textContent = '—';
    $('csvDetected').textContent = '—';
    drawNormalChart($('csvChart'), 0, alpha, 'two', 'CSV test on the normal curve', NaN);
    return;
  }

  const headers = csvState.headers;
  const rows = csvState.rows;
  const mode = $('csvMode').value;
  const detected = csvState.detected;
  const longMode = mode === 'long' || (mode === 'auto' && detected === 'long');
  const wideMode = mode === 'wide' || (mode === 'auto' && detected === 'wide-mean');

  let z = NaN, pValue = NaN, crit = NaN, decision = '—', conclusion = '';
  let kind = '';
  let summary = '';
  let direction = $('csvDirection').value;

  if (wideMode) {
    const aIdx = headers.indexOf($('groupAColumn').value || headers[0]);
    const bIdx = headers.indexOf($('groupBColumn').value || headers[1]);
    const aVals = rows.slice(1).map(r => toNumber(r[aIdx], NaN)).filter(Number.isFinite);
    const bVals = rows.slice(1).map(r => toNumber(r[bIdx], NaN)).filter(Number.isFinite);

    const a = summarizeArray(aVals);
    const b = summarizeArray(bVals);
    const se = Math.sqrt((a.sd ** 2) / a.n + (b.sd ** 2) / b.n);
    z = se > 0 ? (a.mean - b.mean) / se : NaN;
    pValue = direction === 'left' ? normalCdf(z) : direction === 'right' ? 1 - normalCdf(z) : 2 * (1 - normalCdf(Math.abs(z)));
    crit = direction === 'left' ? inverseNormal(alpha) : direction === 'right' ? inverseNormal(1 - alpha) : inverseNormal(1 - alpha / 2);
    decision = decisionText(pValue, alpha);
    conclusion = conclusionText({
      decision,
      direction,
      kind: 'mean',
      testLabel: 'Group A',
      benchmarkLabel: 'Group B'
    });
    kind = 'mean';
    summary = `Wide format detected. Group A: n=${a.n}, mean=${formatNum(a.mean)}, sd=${formatNum(a.sd)}. Group B: n=${b.n}, mean=${formatNum(b.mean)}, sd=${formatNum(b.sd)}.`;
  } else {
    const gHeader = $('groupColumn').value || headers[0];
    const vHeader = $('valueColumn').value || headers[1];
    const gIdx = headers.indexOf(gHeader);
    const vIdx = headers.indexOf(vHeader);

    const map = new Map();
    rows.slice(1).forEach(r => {
      const g = r[gIdx];
      const v = r[vIdx];
      if (g === '' || v === '') return;
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(v);
    });

    const benchmark = $('benchmarkGroup').value || [...map.keys()][0];
    const testGroup = $('testGroup').value || [...map.keys()][1] || benchmark;
    const benchmarkValues = map.get(benchmark) || [];
    const testValues = map.get(testGroup) || [];

    const allValues = [...benchmarkValues, ...testValues];
    const binary = isBinary(allValues);

    if (binary) {
      const benchSuccess = benchmarkValues.map(binaryTo01);
      const testSuccess = testValues.map(binaryTo01);
      const p1 = mean(testSuccess);
      const p0 = mean(benchSuccess);
      const x1 = testSuccess.reduce((a, b) => a + b, 0);
      const x0 = benchSuccess.reduce((a, b) => a + b, 0);
      const n1 = testSuccess.length;
      const n0 = benchSuccess.length;
      const pooled = (x1 + x0) / (n1 + n0);
      const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n0));
      z = se > 0 ? (p1 - p0) / se : NaN;
      pValue = direction === 'left' ? normalCdf(z) : direction === 'right' ? 1 - normalCdf(z) : 2 * (1 - normalCdf(Math.abs(z)));
      crit = direction === 'left' ? inverseNormal(alpha) : direction === 'right' ? inverseNormal(1 - alpha) : inverseNormal(1 - alpha / 2);
      decision = decisionText(pValue, alpha);
      conclusion = conclusionText({
        decision,
        direction,
        kind: 'proportion',
        testLabel: testGroup,
        benchmarkLabel: benchmark
      });
      kind = 'proportion';
      summary = `Long format detected as binary data. ${benchmark}: ${n0} observations, success rate ${formatNum(p0)}. ${testGroup}: ${n1} observations, success rate ${formatNum(p1)}.`;
    } else {
      const testNums = testValues.map(Number).filter(Number.isFinite);
      const a = summarizeArray(testNums);
      const b = summarizeArray(benchmarkValues.map(Number).filter(Number.isFinite));
      const se = Math.sqrt((a.sd ** 2) / a.n + (b.sd ** 2) / b.n);
      z = se > 0 ? (a.mean - b.mean) / se : NaN;
      pValue = direction === 'left' ? normalCdf(z) : direction === 'right' ? 1 - normalCdf(z) : 2 * (1 - normalCdf(Math.abs(z)));
      crit = direction === 'left' ? inverseNormal(alpha) : direction === 'right' ? inverseNormal(1 - alpha) : inverseNormal(1 - alpha / 2);
      decision = decisionText(pValue, alpha);
      conclusion = conclusionText({
        decision,
        direction,
        kind: 'mean',
        testLabel: testGroup,
        benchmarkLabel: benchmark
      });
      kind = 'mean';
      summary = `Long format detected as numeric data. ${benchmark}: n=${b.n}, mean=${formatNum(b.mean)}, sd=${formatNum(b.sd)}. ${testGroup}: n=${a.n}, mean=${formatNum(a.mean)}, sd=${formatNum(a.sd)}.`;
    }
  }

  $('csvSummary').textContent = summary;
  $('csvDecision').textContent = decision;
  $('csvConclusion').textContent = conclusion;
  $('csvZ').textContent = formatNum(z);
  $('csvP').textContent = formatP(pValue);
  $('csvCritical').textContent = formatNum(crit);
  $('csvDetected').textContent = mode === 'auto' ? csvState.detected : mode;

  drawNormalChart($('csvChart'), z, alpha, direction, 'CSV test on the normal curve', pValue);
}

function syncRangeAndNumber(rangeId, numberId, handler) {
  const range = $(rangeId);
  const number = $(numberId);
  range.addEventListener('input', () => {
    number.value = range.value;
    handler();
  });
  number.addEventListener('input', () => {
    range.value = number.value;
    handler();
  });
}

function setupTabs() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.tab).classList.add('active');
    });
  });
}

function updateCSVGroupSelectorsFromGroups(groups) {
  setSelectOptions($('benchmarkGroup'), groups, groups[0] || '');
  setSelectOptions($('testGroup'), groups, groups[Math.min(1, groups.length - 1)] || '');
}

function handleCSVFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '');
    const rows = parseCSV(text).filter(r => r.length);
    if (rows.length < 2) {
      $('csvPreview').textContent = 'The file has no data rows.';
      return;
    }
    const headers = rows[0];
    csvState.headers = headers;
    csvState.rows = rows;
    csvState.detected = detectType(rows, headers);

    $('csvPreview').innerHTML = createTable(headers, rows.slice(1));
    updateCSVControls();

    if (csvState.detected === 'wide-mean') {
      $('groupAColumn').value = headers[0];
      $('groupBColumn').value = headers[1];
      $('csvMode').value = 'auto';
    } else {
      $('groupColumn').value = headers[0];
      $('valueColumn').value = headers[1] || headers[0];
      const groups = getLongGroups();
      if (groups.length) updateCSVGroupSelectorsFromGroups(groups);
      $('csvMode').value = 'auto';
    }
    updateCSV();
  };
  reader.readAsText(file);
}

function wireManual() {
  setupTabs();
  syncRangeAndNumber('manualAlphaRange', 'manualAlphaNumber', updateManual);
  syncRangeAndNumber('p0Range', 'p0Number', updateManual);
  syncRangeAndNumber('phatRange', 'phatNumber', updateManual);
  syncRangeAndNumber('nPropRange', 'nPropNumber', updateManual);
  syncRangeAndNumber('mu0Range', 'mu0Number', updateManual);
  syncRangeAndNumber('xbarRange', 'xbarNumber', updateManual);
  syncRangeAndNumber('sdRange', 'sdNumber', updateManual);
  syncRangeAndNumber('nMeanRange', 'nMeanNumber', updateManual);
  syncRangeAndNumber('seRange', 'seNumber', updateManual);

  ['manualTestType','manualDirection'].forEach(id => $(id).addEventListener('change', updateManual));
  updateManual();
}

function wireCSV() {
  syncRangeAndNumber('csvAlphaRange', 'csvAlphaNumber', updateCSV);
  $('csvFile').addEventListener('change', (e) => handleCSVFile(e.target.files[0]));
  ['csvMode','csvDirection','groupColumn','valueColumn','groupAColumn','groupBColumn','benchmarkGroup','testGroup'].forEach(id => {
    $(id).addEventListener('change', () => {
      if (id === 'groupColumn' || id === 'valueColumn') {
        const groups = getLongGroups();
        if (groups.length) updateCSVGroupSelectorsFromGroups(groups);
      }
      updateCSV();
    });
  });
  updateCSV();
}

wireManual();
wireCSV();
window.addEventListener('resize', () => {
  updateManual();
  updateCSV();
});
