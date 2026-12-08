/*
 * Lyall Hamson Pty Ltd – Programme Based Delay Analysis Tool: application script
 *
 * Compares an as-planned (baseline) and an as-built (update) Primavera P6 programme, read directly from .xer
 * files in the browser, and presents the comparison as a comparative Gantt chart, a delay curve, tables, a
 * relationships page and a basis of comparison, with report-sized exports. Nothing is uploaded: files are read
 * and kept in this browser only.
 *
 * The whole script runs inside one function (below) so that its names do not leak into the page. The flow is:
 *   1. The user loads two XER files (Load programmes page); they are parsed (readXER, extractXER).
 *   2. compare() matches the activities and builds state.rows; render() draws the chart.
 *   3. Every change to an option or to the analysis (matches, overrides, custom activities, windows and the like)
 *      updates state, saves it (browser storage, and the work file if one is linked) and calls render() or
 *      renderCurve() again.
 *
 * Sections:
 *    1. Shared helpers, constants and state
 *    2. Dates, working days and number formatting
 *    3. Reading Primavera P6 XER files
 *    4. Comparing the two programmes
 *    5. As-built date overrides and validations
 *    6. Custom activities
 *    7. Row calculations, filters and Find
 *    8. WBS tree
 *    9. Filter lists, sorting and grouping
 *   10. Chart drawing: colours, columns and text
 *   11. Chart drawing: timescale, tick boxes and logic trace
 *   12. Main render: the comparative Gantt chart
 *   13. Split view
 *   14. Summary cards
 *   15. Manual matching
 *   16. Basis of comparison
 *   17. Manual matching: events and drag and drop
 *   18. Relationships page
 *   19. Tooltip, selection and keyboard shortcuts
 *   20. Copy and download
 *   21. Report-sized figure export
 *   22. Delay curve: points and manual mode
 *   23. Delay curve labels
 *   24. Prospective delay
 *   25. Windows of the analysis
 *   26. Delay curve categories
 *   27. Delay curve: data
 *   28. Delay curve: drawing
 *   29. Delay curve: redraw and timeline control
 *   30. Windows table under the delay curve
 *   31. Delay curve page
 *   32. Image and PDF export
 *   33. Menus and report figure settings
 *   34. Colour settings
 *   35. Load programmes page
 *   36. Reload last programmes
 *   37. Saved views
 *   38. Work file
 *   39. Undo and redo
 *   40. Toolbar and event wiring
 *   41. Example programmes
 *   42. Pages and outputs
 *   43. Theme and start-up
 *
 * Built into the single-file tool by build.py.
 */
(function () {
  'use strict';

  /* ========================================================================================================
   * 1. SHARED HELPERS, CONSTANTS AND STATE
   * --------------------------------------------------------------------------------------------------------
   * The DOM helper $, month names, row and heading heights, the fonts used for drawing, the colour palettes
   * and presets, a wrapper for browser storage (store), and the single state object that holds the loaded
   * programmes, the comparison rows, the display options and the analysis data (matches, overrides, custom
   * activities, windows and the like).
   * ====================================================================================================== */
  const $ = s => document.querySelector(s);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONL = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December'
  ];
  let ROW = 30;
  const HEAD = 48;
  const FB = 'Work Sans, Segoe UI, Helvetica, Arial, sans-serif';
  const FM = 'JetBrains Mono, Consolas, Courier New, monospace';
  /* Okabe-Ito colour-blind-safe palette (Okabe and Ito, 2008): the default colours of the delay curve */
  var OI = {
    black: '#000000',
    orange: '#E69F00',
    sky: '#56B4E9',
    green: '#009E73',
    yellow: '#F0E442',
    blue: '#0072B2',
    verm: '#D55E00',
    purple: '#CC79A7'
  };
  const COLKEYS = {
    fcst: '--fcst',
    crit: '--crit',
    dd: '--dd',
    planned: '--planned',
    plannedFill: '--planned-tint',
    built: '--built',
    late: '--late',
    early: '--early',
    summary: '--summary',
    logic: '--logic',
    lvl1: '--lvl1',
    lvl2: '--lvl2',
    lvl3: '--lvl3',
    lvl4: '--lvl4',
    lvl5: '--lvl5',
    lvl1i: '--lvl1i',
    lvl2i: '--lvl2i',
    lvl3i: '--lvl3i',
    lvl4i: '--lvl4i',
    lvl5i: '--lvl5i'
  };
  const PRESETS = {
    soft: {
      lvl1: '#c5d3e2',
      lvl2: '#d3dfeb',
      lvl3: '#e0e8f1',
      lvl4: '#ebf0f6',
      lvl5: '#f3f6fa',
      lvl1i: '#17202b',
      lvl2i: '#17202b',
      lvl3i: '#17202b',
      lvl4i: '#17202b',
      lvl5i: '#17202b'
    },
    cb: {
      logic: '#cc79a7',
      planned: '#4d4d4d',
      plannedFill: '#e6e6e6',
      built: '#0072b2',
      late: '#d55e00',
      early: '#009e73',
      summary: '#1a1a1a',
      lvl1: '#f0c987',
      lvl2: '#f5d9a8',
      lvl3: '#f9e7c6',
      lvl4: '#fcf1de',
      lvl5: '#fef8ef',
      lvl1i: '#17202b',
      lvl2i: '#17202b',
      lvl3i: '#17202b',
      lvl4i: '#17202b',
      lvl5i: '#17202b'
    },
    grey: {
      logic: '#555555',
      planned: '#4a4a4a',
      plannedFill: '#ffffff',
      built: '#9a9a9a',
      late: '#1a1a1a',
      early: '#6b6b6b',
      summary: '#000000',
      lvl1: '#c8c8c8',
      lvl2: '#d6d6d6',
      lvl3: '#e3e3e3',
      lvl4: '#eeeeee',
      lvl5: '#f6f6f6',
      lvl1i: '#000000',
      lvl2i: '#000000',
      lvl3i: '#000000',
      lvl4i: '#000000',
      lvl5i: '#000000'
    }
  };
  let LH = 15;
  const SCRFONTS = [
    '12px Work Sans, Segoe UI, Helvetica, Arial, sans-serif',
    '700 12px Work Sans, Segoe UI, Helvetica, Arial, sans-serif'
  ];
  const RFONT = 'Arial, Helvetica, sans-serif';
  let NAMEFONT = SCRFONTS[0],
    GFONT = SCRFONTS[1];
  let framed = true;
  try {
    framed = window.self !== window.top;
  } catch (e) {
    framed = true;
  }

  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem(k);
        return v ? JSON.parse(v) : d;
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {}
    }
  };

  const state = {
    src: { ap: null, ab: null },
    same: false,
    rows: [],
    apOnly: [],
    abOnly: [],
    warn: [],
    hasGroup: false,
    example: true,
    prov: null,
    opts: Object.assign(
      {
        basis: 'cal',
        sort: 'path',
        filter: 'all',
        thr: 0,
        q: '',
        ppd: 3,
        group: false,
        ci: true,
        wbsrows: true,
        dd: true,
        namematch: 'off',
        abonly: false,
        crit: 'off',
        critBy: 'prog',
        critTf: 0,
        curve: false,
        curveLab: 'changes',
        curveSucc: false,
        curveShown: false,
        curveAbo: true,
        curveHead: '',
        wrap: true,
        strip: false,
        first: 'id',
        qmode: 'any',
        tree: true,
        indent: true,
        pagew: 96,
        treew: 280,
        logic: 'ab',
        logicScope: 'all',
        trailOnly: false,
        namew: 280,
        lvl: 0,
        lvlmode: 'eq',
        kind: 'all',
        cols: ['dS', 'dF', 'dD'],
        band: 'tint'
      },
      store.get('xerab-opts', {})
    ),
    fit: true,
    fitLock: true,
    rpadExtra: 0,
    idW: 92,
    colW: store.get('xerab-colw', {}) || {},
    items: [],
    exp: null,
    collapsed: new Set(),
    wsel: new Set(),
    focus: null,
    tree: null,
    sel: new Set(),
    excl: new Set(),
    lastCb: null,
    maxLvl: 0,
    colours: store.get('xerab-colours', {}) || {},
    preset: store.get('xerab-preset', '') || ''
  };
  state.opts.q = '';
  state.opts.qid = '';
  state.opts.thr = 0;
  state.opts.filter = 'all';
  state.opts.lvl = 0;
  state.opts.kind = 'all';
  if ('logicSel' in state.opts) {
    if (state.opts.logicSel && !store.get('xerab-opts', {}).logicScope) state.opts.logicScope = 'trail';
    delete state.opts.logicSel;
  }
  (function (o) {
    // carry over earlier column settings
    if (!Array.isArray(o.cols) || 'apDates' in o || 'dates' in o) {
      if ('apDates' in o || 'dates' in o || 'durs' in o || 'vars' in o) {
        const c = [];
        if (o.apDates || o.dates) c.push('aS', 'aF');
        if (o.abDates || o.dates) c.push('bS', 'bF');
        if (o.durs) c.push('apDur', 'abDur');
        if (o.vars !== false) c.push('dS', 'dF', 'dD');
        o.cols = c;
      }
      if (!Array.isArray(o.cols)) o.cols = ['dS', 'dF', 'dD'];
    }
    delete o.dates;
    delete o.apDates;
    delete o.abDates;
    delete o.durs;
    delete o.vars;
  })(state.opts);

  /* ========================================================================================================
   * 2. DATES, WORKING DAYS AND NUMBER FORMATTING
   * --------------------------------------------------------------------------------------------------------
   * Dates are held as day numbers (days since 1 Jan 1970, UTC). These functions read dates from XER and
   * other formats, format them as dd-Mmm-yy, count working days on the chosen basis (calendar days, Monday
   * to Friday, or the P6 calendar), and format signed variances.
   * ====================================================================================================== */
  /**
   * Day number (days since 1 Jan 1970, UTC) for a year, month (1-12) and day; null if the date does not
   * exist.
   */
  function dayYMD(y, m, d) {
    const t = Date.UTC(y, m - 1, d);
    const dt = new Date(t);
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return Math.round(t / 864e5);
  }
  /** Full year from a two- or four-digit year (two digits: 70-99 are 1900s, 00-69 are 2000s). */
  function yr(s) {
    let n = +s;
    if (String(s).length <= 2) n = n < 70 ? 2000 + n : 1900 + n;
    return n;
  }
  /** Month number (1-12) from a month name or its first three letters; null if not recognised. */
  function monIdx(s) {
    const i = MON.findIndex(m => m.toLowerCase() === s.slice(0, 3).toLowerCase());
    return i < 0 ? null : i + 1;
  }
  /**
   * Reads a date from an XER value, an ISO date, a number or text into a day number; null if it cannot be
   * read.
   */
  function parseDate(v, fmt) {
    if (v == null || v === '') return null;
    if (v instanceof Date && !isNaN(v))
      return Math.floor(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) / 864e5);
    if (typeof v === 'number') {
      if (v < 367 || v > 2958465) return null;
      return Math.floor(v) - 25569;
    }
    let s = String(v)
      .trim()
      .replace(/\s*\*+$/, '')
      .replace(/\s+A$/i, '')
      .trim();
    if (!s) return null;
    let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return dayYMD(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[\s\-\/.]+([A-Za-z]{3,9})\.?[\s\-\/.,]+(\d{2,4})\b/))) {
      const mo = monIdx(m[2]);
      return mo ? dayYMD(yr(m[3]), mo, +m[1]) : null;
    }
    if ((m = s.match(/^(?:[A-Za-z]{3,9},?\s+)?([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/))) {
      const mo = monIdx(m[1]);
      return mo ? dayYMD(+m[3], mo, +m[2]) : null;
    }
    if ((m = s.match(/^(?:[A-Za-z]{3,9},?\s+)?(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/))) {
      let a = +m[1],
        b = +m[2],
        d,
        mo;
      if (fmt === 'mdy') {
        mo = a;
        d = b;
      } else {
        d = a;
        mo = b;
      }
      return dayYMD(yr(m[3]), mo, d);
    }
    if (/^\d{5}(\.\d+)?$/.test(s)) return Math.floor(+s) - 25569;
    return null;
  }
  /** Year, month (0-11) and day of a day number. */
  function ymd(d) {
    const t = new Date(d * 864e5);
    return [t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()];
  }
  /** Formats a day number as dd-Mmm-yy (an em dash where there is no date). */
  function fD(d) {
    if (d == null) return '—';
    const [y, m, dd] = ymd(d);
    return String(dd).padStart(2, '0') + '-' + MON[m] + '-' + String(y).slice(2);
  }
  const fDL = fD;
  /** As fD, but an empty string where there is no date (for exports). */
  function fDN(d) {
    return d == null ? '' : fD(d);
  }
  /** WBS level of a WBS path or code (the number of parts in its code). */
  function lvlOf(p) {
    if (!p) return null;
    const t = String(p).trim().split(/\s+/)[0];
    const n = t.split('.').filter(Boolean).length;
    return n || null;
  }
  /** Day of the week of a day number (0 = Sunday). */
  function dow(d) {
    return (((d + 4) % 7) + 7) % 7;
  }
  /** True for Monday to Friday. */
  function isWd(d) {
    const w = dow(d);
    return w !== 0 && w !== 6;
  }
  let CUR = null;
  /** Working days from a to b inclusive, on the chosen basis (P6 calendar or Monday to Friday). */
  function wdCount(a, b) {
    if (b < a) return 0;
    if (state.opts.basis === 'p6') {
      const cal = CUR || state.defCal;
      if (cal) return calCount(cal, a, b);
    }
    const n = b - a + 1,
      wk = Math.floor(n / 7);
    let c = wk * 5;
    for (let d = a + wk * 7; d <= b; d++) if (isWd(d)) c++;
    return c;
  }
  /** Signed working-day difference from a to b. */
  function wdDiff(a, b) {
    if (b === a) return 0;
    return b > a ? wdCount(a + 1, b) : -wdCount(b + 1, a);
  }
  /** Variance from a to b in the chosen unit (calendar or working days); null if either date is missing. */
  function diff(a, b) {
    if (a == null || b == null) return null;
    return state.opts.basis !== 'cal' ? wdDiff(a, b) : b - a;
  }
  /** Duration from s to f inclusive in the chosen unit; null if either date is missing. */
  function dur(s, f) {
    if (s == null || f == null) return null;
    return state.opts.basis !== 'cal' ? wdCount(s, f) : f - s + 1;
  }
  const unit = () => (state.opts.basis !== 'cal' ? 'wd' : 'd');
  /** Signed number for display (+5, −3, 0; an em dash where null). */
  function sg(n) {
    if (n == null) return '—';
    if (n === 0) return '0';
    return (n > 0 ? '+' : '−') + Math.abs(n);
  }
  /** CSS class for a variance: late, early or muted. */
  function cls(n) {
    return n == null || n === 0 ? 'mut' : n > 0 ? 'late' : 'early';
  }
  /** Escapes text for safe use in HTML and SVG. */
  function esc(s) {
    return String(s == null ? '' : s).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  }

  /* ========================================================================================================
   * 3. READING PRIMAVERA P6 XER FILES
   * --------------------------------------------------------------------------------------------------------
   * Decodes and parses XER text into tables, reads the P6 calendars, and extracts the chosen project’s
   * activities, WBS elements, dates (on the chosen date basis), durations, activity types and relationships.
   * ====================================================================================================== */
  const ATYPE = {
    TT_Task: 'Task dependent',
    TT_Rsrc: 'Resource dependent',
    TT_Mile: 'Start milestone',
    TT_FinMile: 'Finish milestone',
    TT_LOE: 'Level of effort',
    TT_WBS: 'WBS summary',
    WBS: 'WBS element'
  };
  const PSTAT = { TK_NotStart: 'Not started', TK_Active: 'In progress', TK_Complete: 'Completed' };
  const KINDS = [
    ['T:task', 'Task dependent', t => t === 'TT_Task'],
    ['T:rsrc', 'Resource dependent', t => t === 'TT_Rsrc'],
    ['T:ms', 'Milestones', t => t === 'TT_Mile' || t === 'TT_FinMile'],
    ['T:loe', 'Level of effort', t => t === 'TT_LOE'],
    ['T:wbs', 'WBS summary activities', t => t === 'TT_WBS']
  ];
  const BASES = {
    ap: {
      cur: {
        label: 'Start / Finish (P6 default columns)',
        desc: 'the P6 "Start" and "Finish" dates (actual dates where recorded, otherwise the early dates calculated by the scheduler)'
      },
      tgt: {
        label: 'Planned Start / Planned Finish',
        desc: 'the P6 "Planned Start" and "Planned Finish" dates'
      },
      early: { label: 'Early Start / Early Finish', desc: 'the P6 "Early Start" and "Early Finish" dates' },
      late: { label: 'Late Start / Late Finish', desc: 'the P6 "Late Start" and "Late Finish" dates' },
      act: {
        label: 'Actual Start / Actual Finish only',
        desc: 'the P6 "Actual Start" and "Actual Finish" dates only; activities without actual dates are shown as not started or not finished',
        single: 1
      }
    },
    ab: {
      act: {
        label: 'Actual Start / Actual Finish only',
        desc: 'the P6 "Actual Start" and "Actual Finish" dates only; activities without actual dates are shown as not started or not finished'
      },
      cur: {
        label: 'Actual dates, otherwise forecast (remaining early) dates',
        desc: 'the P6 "Actual Start" and "Actual Finish" dates where recorded and, where not, the forecast (remaining early) dates calculated by the scheduler as at the data date'
      }
    }
  };
  /** Decodes an XER file’s bytes to text (UTF-8, falling back to Windows-1252). */
  function decodeXER(buf) {
    let u = new Uint8Array(buf);
    if (u[0] === 0xef && u[1] === 0xbb && u[2] === 0xbf) u = u.subarray(3);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(u);
    } catch (e) {
      return new TextDecoder('windows-1252').decode(u);
    }
  }
  /** Parses XER text into its tables (%T), field names (%F) and rows (%R), with the file header. */
  function parseXER(text) {
    if (!/^\s*ERMHDR/.test(text.slice(0, 400))) throw new Error('notxer');
    const T = {};
    let cur = null;
    const lines = text.split(/\r\n|\n|\r/);
    const hdr = lines[0].replace(/^\s+/, '').split('\t');
    for (const line of lines) {
      if (line.charCodeAt(0) !== 37) continue;
      const k = line[1];
      if (k === 'T') {
        const name = line.slice(3).trim();
        cur = { name, f: [], r: [] };
        T[name] = cur;
      } else if (k === 'F' && cur)
        cur.f = line
          .slice(3)
          .split('\t')
          .map(x => x.trim());
      else if (k === 'R' && cur) cur.r.push(line.slice(3).split('\t'));
    }
    return { tables: T, version: hdr[1] || '', exported: hdr[2] || '' };
  }
  /** The rows of one XER table as objects keyed by field name. */
  function rowsOf(X, name) {
    const t = X.tables[name];
    if (!t) return [];
    const f = t.f;
    return t.r.map(r => {
      const o = {};
      for (let i = 0; i < f.length; i++) o[f[i]] = r[i] == null ? '' : r[i];
      return o;
    });
  }
  /** Reads a P6 calendar (working days of the week and exceptions) from its clndr_data text. */
  function parseCal(c) {
    const hpd = +c.day_hr_cnt || 8;
    const data = String(c.clndr_data || '').replace(/[\x00-\x1f\x7f]/g, ' ');
    let wd = [false, true, true, true, true, true, false],
      hasWeek = false;
    const di = data.indexOf('DaysOfWeek');
    if (di >= 0) {
      let end = data.length;
      for (const k of ['VIEW', 'Exceptions']) {
        const j = data.indexOf(k, di);
        if (j >= 0 && j < end) end = j;
      }
      const sec = data.slice(di, end),
        re = /\(0\|\|([1-7])\(\)/g,
        idx = [];
      let m;
      while ((m = re.exec(sec))) idx.push({ d: +m[1], i: m.index });
      if (idx.length) {
        hasWeek = true;
        wd = [false, false, false, false, false, false, false];
        idx.forEach((o, j) => {
          const ch = sec.slice(o.i, j + 1 < idx.length ? idx[j + 1].i : sec.length);
          wd[o.d - 1] = /[sf]\|\d/.test(ch);
        });
      }
    }
    const exc = new Map(),
      ei = data.indexOf('Exceptions');
    if (ei >= 0) {
      const sec = data.slice(ei),
        re = /\(0\|\|\d+\(d\|(\d+)\)/g,
        idx = [];
      let m;
      while ((m = re.exec(sec))) idx.push({ d: +m[1], i: m.index });
      idx.forEach((o, j) => {
        const ch = sec.slice(o.i + 8, j + 1 < idx.length ? idx[j + 1].i : sec.length);
        exc.set(o.d - 25569, /[sf]\|\d/.test(ch));
      });
    }
    return {
      id: c.clndr_id,
      name: (c.clndr_name || '').trim() || 'Calendar ' + c.clndr_id,
      hpd,
      wd,
      exc,
      hasWeek,
      pre: null
    };
  }
  /** Whether a day is a working day on a calendar (exceptions first, then the weekly pattern). */
  function calWork(cal, d) {
    const e = cal.exc.get(d);
    return e != null ? e : cal.wd[dow(d)];
  }
  /** Pre-computes cumulative working-day counts for a calendar over a date range, for fast counting. */
  function prepCal(cal, lo, hi) {
    const n = hi - lo,
      c = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) c[i + 1] = c[i] + (calWork(cal, lo + i) ? 1 : 0);
    cal.pre = { lo, hi, c };
  }
  /** Working days on a calendar from a to b inclusive. */
  function calCount(cal, a, b) {
    if (b < a) return 0;
    const P = cal.pre;
    if (P && a >= P.lo && b < P.hi) return P.c[b - P.lo + 1] - P.c[a - P.lo];
    let n = 0;
    for (let d = a; d <= b; d++) if (calWork(cal, d)) n++;
    return n;
  }
  /** Describes a calendar’s working week in words (for the basis of comparison). */
  function calWeekText(cal) {
    const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      on = D.filter((x, i) => cal.wd[i]);
    const hol = [...cal.exc.values()].filter(v => !v).length;
    return `${on.length}-day week (${on.join(', ') || 'no working days'})${hol ? `, ${hol} non-working exception${hol === 1 ? '' : 's'}` : ''}`;
  }
  /** Parses XER text and lists its projects, ready for the project and date-basis choices. */
  function loadXERText(text, fileName) {
    const X = parseXER(text);
    if (!X.tables.TASK) throw new Error('notask');
    const tasks = rowsOf(X, 'TASK'),
      wbs = rowsOf(X, 'PROJWBS');
    const cnt = {};
    tasks.forEach(t => {
      cnt[t.proj_id] = (cnt[t.proj_id] || 0) + 1;
    });
    const rootName = {};
    wbs.forEach(w => {
      if (w.proj_node_flag === 'Y') rootName[w.proj_id] = w.wbs_name;
    });
    const projs = rowsOf(X, 'PROJECT').map(p => ({
      id: p.proj_id,
      code: (p.proj_short_name || '').trim() || 'Project ' + p.proj_id,
      name: (rootName[p.proj_id] || '').trim(),
      dd: parseDate(p.last_recalc_date),
      ddRaw: p.last_recalc_date || '',
      critType: p.critical_path_type || '',
      critHrs: p.critical_drtn_hr_cnt === '' || p.critical_drtn_hr_cnt == null ? 0 : +p.critical_drtn_hr_cnt,
      n: cnt[p.proj_id] || 0,
      clndr: p.clndr_id
    }));
    for (const id of Object.keys(cnt))
      if (!projs.some(p => p.id === id))
        projs.push({
          id,
          code: 'Project ' + id,
          name: rootName[id] || '',
          dd: null,
          ddRaw: '',
          n: cnt[id],
          clndr: ''
        });
    const cals = new Map();
    for (const c of rowsOf(X, 'CALENDAR')) cals.set(c.clndr_id, parseCal(c));
    return {
      fileName,
      tasks,
      wbs,
      preds: rowsOf(X, 'TASKPRED'),
      projs: projs.filter(p => p.n > 0),
      cals,
      sched: rowsOf(X, 'SCHEDOPTIONS'),
      version: X.version,
      exported: X.exported
    };
  }
  /** Reads an XER file chosen by the user and returns its parsed data. */
  async function readXER(file) {
    const text = decodeXER(await file.arrayBuffer()),
      d = loadXERText(text, file.name);
    d.text = text;
    d.lastMod = file.lastModified || null;
    return d;
  }
  /**
   * Chooses an activity’s start and finish from a task row according to the date basis (current, target,
   * early, late, actual).
   */
  function pickDates(t, b) {
    const A = k => parseDate(t[k]);
    const as = A('act_start_date'),
      af = A('act_end_date');
    let r;
    switch (b) {
      case 'act':
        r = { s: as, f: af };
        break;
      case 'tgt':
        r = { s: A('target_start_date'), f: A('target_end_date') };
        break;
      case 'early':
        r = { s: A('early_start_date') ?? as, f: A('early_end_date') ?? af };
        break;
      case 'late':
        r = { s: A('late_start_date') ?? as, f: A('late_end_date') ?? af };
        break;
      default:
        r = {
          s: as ?? A('early_start_date') ?? A('restart_date') ?? A('target_start_date'),
          f: af ?? A('early_end_date') ?? A('reend_date') ?? A('target_end_date')
        };
    }
    r.sA = as != null && r.s === as;
    r.fA = af != null && r.f === af;
    if (b === 'tgt') {
      r.sA = r.fA = false;
    }
    const ty = t.task_type;
    if (ty === 'TT_Mile') {
      if (r.s == null) {
        r.s = r.f;
        r.sA = r.fA;
      }
      r.f = null;
      r.fA = false;
    } else if (ty === 'TT_FinMile') {
      if (r.f == null) {
        r.f = r.s;
        r.fA = r.sA;
      }
      r.s = null;
      r.sA = false;
    }
    return r;
  }
  /**
   * Builds the activity and WBS records of the chosen project from parsed XER data: dates, durations, types,
   * WBS paths, calendars, relationships and checks.
   */
  function extractXER(src, ci, wbsRows) {
    const D = src.data,
      pid = src.proj,
      b = src.basis,
      P = D.projs.find(p => p.id === pid) || {};
    const st = { total: 0, dupes: [], nodates: 0, reversed: 0, wbs: 0, rels: 0, relsExt: 0, cycle: false };
    const out = new Map();
    const projCal = D.cals.get(P.clndr) || null;
    /* WBS hierarchy */
    const W = D.wbs.filter(w => w.proj_id === pid);
    const byId = new Map(W.map(w => [w.wbs_id, { w, kids: [], acts: [], path: '', code: '', lvl: 0 }]));
    let root = [...byId.values()].find(n => n.w.proj_node_flag === 'Y');
    if (!root) {
      root = {
        w: { wbs_id: '\u0000root', wbs_name: P.name || P.code || 'Project', wbs_short_name: '' },
        kids: [],
        acts: []
      };
      byId.set(root.w.wbs_id, root);
    }
    for (const n of byId.values()) {
      if (n === root) continue;
      const p = byId.get(n.w.parent_wbs_id);
      (p && p !== n ? p : root).kids.push(n);
    }
    const sortK = (x, y) =>
      (+x.w.seq_num || 0) - (+y.w.seq_num || 0) ||
      String(x.w.wbs_short_name).localeCompare(String(y.w.wbs_short_name), undefined, { numeric: true });
    const seen = new Set(),
      pre = [];
    const walk = (n, path, code, lvl) => {
      if (seen.has(n)) {
        st.cycle = true;
        return;
      }
      seen.add(n);
      n.path = path;
      n.code = code;
      n.lvl = lvl;
      pre.push(n);
      n.kids.sort(sortK);
      n.kids.forEach(k => {
        k.par = n;
      });
      n.kids.forEach((k, i) =>
        walk(
          k,
          path + '.' + (i + 1),
          code ? code + '.' + String(k.w.wbs_short_name).trim() : String(k.w.wbs_short_name).trim(),
          lvl + 1
        )
      );
    };
    walk(root, '1', '', 1);
    /* activities */
    const keyOf = new Map();
    let ord = 0;
    for (const t of D.tasks) {
      if (t.proj_id !== pid) continue;
      const id = String(t.task_code || '')
        .trim()
        .replace(/\s+/g, ' ');
      if (!id) continue;
      st.total++;
      const key = ci ? id.toUpperCase() : id;
      if (out.has(key)) {
        st.dupes.push(id);
        continue;
      }
      keyOf.set(t.task_id, key);
      const d = pickDates(t, b);
      if (d.s == null && d.f == null) st.nodates++;
      if (d.s != null && d.f != null && d.f < d.s) st.reversed++;
      let n = byId.get(t.wbs_id);
      if (!n || !seen.has(n)) n = root;
      const cal = D.cals.get(t.clndr_id) || projCal;
      const tfh = t.total_float_hr_cnt;
      const rec = {
        id,
        key,
        kind: 'Act',
        atype: t.task_type || '',
        stat: t.status_code || '',
        name: String(t.task_name || '').trim(),
        group: n === root ? '' : String(n.w.wbs_name || '').trim(),
        path: n.path,
        wbsCode: n.code,
        s: d.s,
        f: d.f,
        sA: d.sA,
        fA: d.fA,
        cal,
        tf:
          tfh !== '' && tfh != null && t.status_code !== 'TK_Complete'
            ? Math.round((+tfh / (cal ? cal.hpd : 8)) * 10) / 10
            : null,
        tfh: tfh !== '' && tfh != null && t.status_code !== 'TK_Complete' ? +tfh : null,
        dp: t.driving_path_flag === 'Y',
        preds: [],
        succs: [],
        ord: ord++
      };
      out.set(key, rec);
      n.acts.push(rec);
    }
    /* relationships */
    const so = D.sched.find(x => x.proj_id === pid) || {},
      lagCal = String(so.sched_calendar_on_relationship_lag || 'rcal_Predecessor');
    for (const p of D.preds) {
      const k = keyOf.get(p.task_id);
      if (!k) continue;
      const pk = keyOf.get(p.pred_task_id);
      if (!pk) {
        st.relsExt++;
        continue;
      }
      const succ = out.get(k),
        pred = out.get(pk);
      if (!succ || !pred || succ === pred) continue;
      let type = String(p.pred_type || 'PR_FS')
        .replace(/^PR_/i, '')
        .toUpperCase();
      if (!/^(FS|SS|FF|SF)$/.test(type)) type = 'FS';
      const hpd = /succ/i.test(lagCal)
        ? succ.cal
          ? succ.cal.hpd
          : 8
        : /24/.test(lagCal)
          ? 24
          : /proj/i.test(lagCal)
            ? projCal
              ? projCal.hpd
              : 8
            : pred.cal
              ? pred.cal.hpd
              : 8;
      const ld = Math.round(((+p.lag_hr_cnt || 0) / hpd) * 10) / 10;
      succ.preds.push({ id: pred.id, type, lag: ld ? (ld > 0 ? '+' : '') + ld + 'd' : '' });
      st.rels++;
    }
    /* WBS summary rows */
    if (wbsRows) {
      const all = new Map();
      for (let i = pre.length - 1; i >= 0; i--) {
        const n = pre[i];
        let a = n.acts.slice();
        for (const k of n.kids) if (all.has(k)) a = a.concat(all.get(k));
        all.set(n, a);
      }
      for (const n of pre) {
        const A = all.get(n);
        if (!A || !A.length) continue;
        const done = r => (r.atype === 'TT_Mile' ? r.s != null : r.f != null);
        const ss = A.map(r => r.s ?? r.f).filter(v => v != null),
          ff = A.map(r => r.f ?? r.s).filter(v => v != null);
        let s = minOf(ss),
          f = maxOf(ff);
        if (b === 'act' && !A.every(done)) f = null;
        const fA = b !== 'tgt' && A.every(r => (r.atype === 'TT_Mile' ? r.sA : r.fA)),
          sA = b !== 'tgt' && A.some(r => r.sA || (r.atype === 'TT_FinMile' && r.fA));
        const lastA = maxOf(A.flatMap(r => [r.sA ? r.s : null, r.fA ? r.f : null]));
        const code = n === root ? '' : n.code,
          key = '\u0001WBS:' + (ci ? code.toUpperCase() : code);
        const parent = n.par;
        out.set(key, {
          id: n === root ? P.code || 'Project' : n.code,
          key,
          kind: 'WBS',
          atype: 'WBS',
          stat: '',
          name: String(n.w.wbs_name || '').trim() || n.code,
          group: parent && parent !== root ? String(parent.w.wbs_name || '').trim() : '',
          path: n.path,
          wbsCode: code,
          s,
          f,
          sA,
          fA,
          lastA,
          cal: projCal,
          tf: null,
          preds: [],
          succs: [],
          ord: A.reduce((m, r) => Math.min(m, r.ord), Infinity) - 0.5 + n.lvl * 1e-3
        });
        st.wbs++;
      }
    }
    return { recs: out, st, proj: P, dd: P.dd, projCal, lagCal, basis: b };
  }

  /* ========================================================================================================
   * 4. COMPARING THE TWO PROGRAMMES
   * --------------------------------------------------------------------------------------------------------
   * Builds the relationship maps, matches as-planned to as-built activities (by Activity ID, manual matches
   * and name matches), builds the comparison rows and WBS rows, and works out which rows are critical.
   * ====================================================================================================== */
  /**
   * Builds the relationship (logic link) maps for each programme from its TASKPRED rows and any user-added
   * links.
   */
  function buildLinks(res) {
    const ci = state.opts.ci,
      norm = id => {
        id = String(id).trim().replace(/\s+/g, ' ');
        return ci ? id.toUpperCase() : id;
      };
    const L = new Map(),
      add = (f, t, type, lag, from) => {
        if (!f || !t || f === t) return;
        const k = f + '\u0000' + t;
        const ex = L.get(k);
        if (ex) {
          if (from === 'p') {
            ex.type = type;
            ex.lag = lag;
          }
          return;
        }
        L.set(k, { f, t, type, lag });
      };
    for (const [k, r] of res.recs) {
      for (const p of r.preds || []) add(norm(p.id), k, p.type, p.lag, 'p');
      for (const q of r.succs || []) add(k, norm(q.id), q.type, q.lag, 's');
    }
    return [...L.values()];
  }
  /** Makes one comparison row from a matched as-planned and as-built activity. */
  function pairRow(a, b, match) {
    const path = b.path || a.path;
    return {
      key: b.key,
      apKey: a.key,
      abKey: b.key,
      id: b.id + (match === 'manual' ? ' \u2194 ' : ' \u2248 ') + a.id,
      abId: b.id,
      apId: a.id,
      match,
      kind: 'Act',
      atype: b.atype || a.atype,
      apAtype: a.atype,
      abStat: b.stat,
      name: b.name || a.name,
      nameSrc: 'ab',
      group: b.group || a.group,
      path,
      wbsCode: b.wbsCode || a.wbsCode,
      lvl: lvlOf(path),
      apS: a.s,
      apF: a.f,
      abS: b.s,
      abF: b.f,
      abSA: !!b.sA,
      abFA: !!b.fA,
      abLast: null,
      cal: b.cal || a.cal,
      tf: b.tf,
      apTf: a.tf,
      apTfh: a.tfh,
      apDp: !!a.dp,
      abTfh: b.tfh,
      abDp: !!b.dp,
      apHpd: a.cal ? a.cal.hpd : 8,
      abHpd: b.cal ? b.cal.hpd : 8,
      ord: a.ord,
      apName: a.name
    };
  }
  /** A manual match side (one ID or several) as a clean array of IDs. */
  function mmArr(v) {
    return (Array.isArray(v) ? v : [v])
      .filter(x => x != null && String(x).trim() !== '')
      .map(x => String(x).trim());
  }
  /** A manual match as text (AP IDs ↔ AB IDs). */
  function mmTxt(m) {
    return mmArr(m.ap).join(' + ') + ' \u2194 ' + mmArr(m.ab).join(' + ');
  }
  /** Normalises an Activity ID for matching (trimmed; upper case when matching ignores case). */
  function normId(v) {
    v = String(v || '')
      .trim()
      .replace(/\s+/g, ' ');
    return state.opts.ci ? v.toUpperCase() : v;
  }
  /** Storage key for data kept per pair of programmes (manual matches and the like). */
  function manualKey(apRes, abRes) {
    return (
      'xerab-mm:' + ((apRes.proj && apRes.proj.code) || '') + '|' + ((abRes.proj && abRes.proj.code) || '')
    );
  }
  /**
   * Matches the two programmes (by Activity ID, then manual and name matches) and builds the comparison
   * rows, WBS rows and unmatched lists.
   */
  function compare(apRes, abRes) {
    const rows = [],
      apOnly = [],
      abOnly = [];
    const apMap = new Map();
    /* manual matches, as directed by the user: applied first, and take precedence over matching on Activity ID or name */
    {
      const ok = 'xerab-ov:' + manualKey(apRes, abRes).slice(9);
      if (state.ovFor !== ok) {
        state.ovFor = ok;
        state.ovr = store.get(ok, {}) || {};
      }
    }
    {
      const ck = 'xerab-cl:' + manualKey(apRes, abRes).slice(9);
      if (state.clFor !== ck) {
        state.clFor = ck;
        const v = store.get(ck, {});
        state.cvLabAdj = v && typeof v === 'object' ? v : {};
      }
    }
    {
      const pk = 'xerab-pd:' + manualKey(apRes, abRes).slice(9);
      if (state.pdFor !== pk) {
        state.pdFor = pk;
        state.pd = pdClean(store.get(pk, []));
        state.pdEdit = null;
        state.pdCur = 0;
      }
    }
    {
      const wk = 'xerab-win:' + manualKey(apRes, abRes).slice(9);
      if (state.winFor !== wk) {
        state.winFor = wk;
        state.win = winClean(store.get(wk, []));
        state.winEdit = null;
      }
    }
    {
      const kk = 'xerab-cc:' + manualKey(apRes, abRes).slice(9);
      if (state.ccFor !== kk) {
        state.ccFor = kk;
        state.cvCat = cvCatClean(store.get(kk, null));
      }
    }
    {
      const ck = 'xerab-ca:' + manualKey(apRes, abRes).slice(9);
      if (state.caFor !== ck) {
        state.caFor = ck;
        state.custom = store.get(ck, []) || [];
      }
    }
    caInject(abRes);
    {
      const mk = manualKey(apRes, abRes);
      if (state.manualFor !== mk) {
        state.manualFor = mk;
        state.manual = store.get(mk, []) || [];
        if (state.mmEdit != null) {
          state.mmEdit = null;
          state.mmAll = !!state.mmAllPrev;
        }
      }
    }
    state.manualStat = null;
    const used = new Set();
    if (state.manual && state.manual.length) {
      const apI = new Map([...apRes.recs.values()].filter(r => r.kind !== 'WBS').map(r => [r.key, r])),
        abI = new Map([...abRes.recs.values()].filter(r => r.kind !== 'WBS').map(r => [r.key, r])),
        miss = [];
      let n = 0;
      for (const m of state.manual) {
        const A = mmArr(m.ap).map(id => apI.get(normId(id))),
          B = mmArr(m.ab).map(id => abI.get(normId(id)));
        m._ok = false;
        if (
          !A.length ||
          !B.length ||
          (A.length > 1 && B.length > 1) ||
          A.some(x => !x) ||
          B.some(x => !x) ||
          [...A, ...B].some(x => used.has(x)) ||
          new Set(A).size < A.length ||
          new Set(B).size < B.length
        ) {
          miss.push(m);
          continue;
        }
        [...A, ...B].forEach(x => used.add(x));
        m._ok = true;
        n++;
        if (A.length === 1 && B.length === 1) {
          apMap.set(A[0].key, B[0].key);
          rows.push(pairRow(A[0], B[0], 'manual'));
          continue;
        }
        const grp = { kind: A.length === 1 ? 'split' : 'merge', ap: A.map(x => x.id), ab: B.map(x => x.id) };
        if (A.length === 1) {
          const a = A[0];
          B.forEach((b, i) => {
            const r = pairRow(a, b, 'manual');
            r.grp = { ...grp, i: i + 1, n: B.length };
            r.id += ` [${i + 1}/${B.length}]`;
            rows.push(r);
          });
          apMap.set(a.key, B[0].key);
        } else {
          const b = B[0];
          A.forEach((a, i) => {
            const r = pairRow(a, b, 'manual');
            if (i) r.key = b.key + '\u0002' + a.key;
            r.grp = { ...grp, i: i + 1, n: A.length };
            r.id += ` [${i + 1}/${A.length}]`;
            apMap.set(a.key, r.key);
            rows.push(r);
          });
        }
      }
      const disp = [];
      for (const x of used) {
        const o = (apRes.recs.get(x.key) === x ? abRes : apRes).recs.get(x.key);
        if (o && o.kind !== 'WBS' && !used.has(o))
          disp.push({ side: o === abRes.recs.get(x.key) ? 'ab' : 'ap', id: o.id, by: x.id });
      }
      state.manualStat = { n, miss, disp };
    }
    for (const [k, a] of apRes.recs) {
      if (used.has(a)) continue;
      const b = abRes.recs.get(k);
      if (!b || used.has(b)) {
        apOnly.push(a);
        continue;
      }
      const path = b.path || a.path;
      rows.push({
        key: k,
        apKey: a.key,
        abKey: b.key,
        id: b.id || a.id,
        kind: b.kind || a.kind,
        atype: b.atype || a.atype,
        apAtype: a.atype,
        abStat: b.stat,
        name: b.name || a.name,
        nameSrc: b.name ? 'ab' : a.name ? 'ap' : '',
        group: b.group || a.group,
        path,
        wbsCode: b.kind === 'WBS' ? b.wbsCode : b.wbsCode || a.wbsCode,
        lvl: lvlOf(path),
        apS: a.s,
        apF: a.f,
        abS: b.s,
        abF: b.f,
        abSA: !!b.sA,
        abFA: !!b.fA,
        abLast: b.lastA ?? null,
        cal: b.cal || a.cal,
        tf: b.tf,
        apTf: a.tf,
        apTfh: a.tfh,
        apDp: !!a.dp,
        abTfh: b.tfh,
        abDp: !!b.dp,
        apHpd: a.cal ? a.cal.hpd : 8,
        abHpd: b.cal ? b.cal.hpd : 8,
        ord: a.ord,
        apName: a.name
      });
    }
    for (const [k, b] of abRes.recs) {
      if (used.has(b)) continue;
      const a = apRes.recs.get(k);
      if (!a || used.has(a)) abOnly.push(b);
    }
    /* fallback: match remaining activities on activity name */
    const nm = state.opts.namematch || 'off';
    state.nameStat = null;
    if (nm !== 'off') {
      const norm = r =>
        String(r.name || '')
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim();
      const ms = r => (r.atype === 'TT_Mile' || r.atype === 'TT_FinMile' ? 'M' : 'A');
      const gk = r => {
        const n = norm(r);
        return n ? n + '\u0000' + ms(r) + (nm === 'wbs' ? '\u0000' + (r.wbsCode || '') : '') : null;
      };
      const group = arr => {
        const m = new Map();
        for (const r of arr) {
          if (r.kind === 'WBS') continue;
          const k = gk(r);
          if (k == null) continue;
          (m.get(k) || m.set(k, []).get(k)).push(r);
        }
        return m;
      };
      const GA = group(apOnly),
        GB = group(abOnly),
        used = new Set();
      let amb = 0,
        ambActs = 0;
      for (const [k, as] of GA) {
        const bs = GB.get(k);
        if (!bs) continue;
        if (as.length !== 1 || bs.length !== 1) {
          amb++;
          ambActs += as.length + bs.length;
          continue;
        }
        const a = as[0],
          b = bs[0],
          path = b.path || a.path;
        used.add(a);
        used.add(b);
        apMap.set(a.key, b.key);
        rows.push(pairRow(a, b, 'name'));
      }
      if (used.size) {
        for (const arr of [apOnly, abOnly]) {
          const keep = arr.filter(r => !used.has(r));
          arr.length = 0;
          arr.push(...keep);
        }
      }
      state.nameStat = { n: used.size / 2, amb, ambActs, mode: nm };
    }
    state.matched = rows;
    state.apOnly = apOnly;
    state.abOnly = abOnly;
    state.curveExcl = new Set();
    state.dS = new Set();
    state.dFoff = new Set();
    state.cvMan = [];
    state.cvDrawing = true;
    state.curveLabSet = new Set();
    state.curveForks = new Set();
    if (state.opts.curveLab === 'custom') state.opts.curveLab = 'changes';
    state.abRows = abOnly.map(b => {
      const path = b.path || '';
      return {
        key: b.key,
        abKey: b.key,
        id: b.id,
        abId: b.id,
        abOnly: true,
        match: 'abonly',
        kind: b.kind || 'Act',
        atype: b.atype,
        apAtype: null,
        abStat: b.stat,
        name: b.name,
        nameSrc: 'ab',
        group: b.group,
        path,
        wbsCode: b.wbsCode,
        lvl: lvlOf(path),
        apS: null,
        apF: null,
        abS: b.s,
        abF: b.f,
        abSA: !!b.sA,
        abFA: !!b.fA,
        abLast: b.lastA ?? null,
        cal: b.cal,
        tf: b.tf,
        apTf: null,
        apTfh: null,
        apDp: false,
        abTfh: b.tfh,
        abDp: !!b.dp,
        apHpd: 8,
        abHpd: b.cal ? b.cal.hpd : 8,
        ord: 1e6 + (b.ord || 0),
        apName: ''
      };
    });
    state.apRows = apOnly
      .filter(a => a.kind !== 'WBS')
      .map(a => {
        const path = a.path || '';
        return {
          key: abRes.recs.has(a.key) ? '\u0003' + a.key : a.key,
          apKey: a.key,
          id: a.id,
          apId: a.id,
          apOnly: true,
          match: 'aponly',
          kind: a.kind || 'Act',
          atype: a.atype,
          apAtype: a.atype,
          abStat: null,
          name: a.name,
          nameSrc: 'ap',
          group: a.group,
          path,
          wbsCode: a.wbsCode,
          lvl: lvlOf(path),
          apS: a.s,
          apF: a.f,
          abS: null,
          abF: null,
          abSA: false,
          abFA: false,
          abLast: null,
          cal: a.cal,
          tf: null,
          apTf: a.tf,
          apTfh: a.tfh,
          apDp: !!a.dp,
          abTfh: null,
          abDp: false,
          apHpd: a.cal ? a.cal.hpd : 8,
          abHpd: 8,
          ord: a.ord,
          apName: a.name
        };
      });
    for (const r of rows.concat(state.abRows)) {
      const b = abRes.recs.get(r.abKey);
      if (b && b.custom) {
        r.custom = true;
        r.caNote = b.caNote || '';
      }
    }
    syncRows();
    const apOnlyK = new Set(apOnly.map(r => r.key));
    const remap = k => apMap.get(k) || (apOnlyK.has(k) && abRes.recs.has(k) ? '\u0003' + k : k);
    state.links = {
      ap: buildLinks(apRes).map(l => ({ ...l, f: remap(l.f), t: remap(l.t) })),
      ab: buildLinks(abRes)
    };
    /* relationships added by the user in the Relationships page */
    {
      const uk = 'xerab-ul:' + manualKey(apRes, abRes).slice(9);
      if (state.ulFor !== uk) {
        state.ulFor = uk;
        state.userLinks = store.get(uk, []) || [];
      }
    }
    state.refKey = ref => {
      const m = /^(AP|AB):(.*)$/.exec(ref || '');
      if (!m) return null;
      const k = normId(m[2]);
      if (m[1] === 'AB') return abRes.recs.has(k) ? k : null;
      return apRes.recs.has(k) ? remap(k) : null;
    };
    state.ulStat = { n: 0, miss: [], dup: [] };
    for (const u of state.userLinks || []) {
      const f = state.refKey(u.f),
        t = state.refKey(u.t),
        L = state.links[u.side];
      u._ok = false;
      if (!L || !f || !t || f === t) {
        state.ulStat.miss.push(u);
        continue;
      }
      if (L.some(l => l.f === f && l.t === t)) {
        state.ulStat.dup.push(u);
        continue;
      }
      const ld = Math.round((+u.lag || 0) * 10) / 10;
      L.push({ f, t, type: u.type || 'FS', lag: ld ? (ld > 0 ? '+' : '') + ld + 'd' : '', user: true, u });
      u._ok = true;
      state.ulStat.n++;
    }
    state.nodeDates = {
      ap: new Map(
        [...apRes.recs].map(([k, r]) => [remap(k), { s: r.s, f: r.f, cal: r.cal, tf: r.tf, id: r.id }])
      ),
      ab: new Map([...abRes.recs].map(([k, r]) => [k, { s: r.s, f: r.f, cal: r.cal, tf: r.tf, id: r.id }]))
    };
    state.res = { ap: apRes, ab: abRes };
    state.dataDate = abRes.dd ?? null;
    state.defCal = abRes.projCal || apRes.projCal || null;
    state.fcMode = abRes.basis === 'cur';
    {
      const cs = new Set();
      for (const R of [apRes, abRes]) {
        if (R.projCal) cs.add(R.projCal);
        for (const r of R.recs.values()) if (r.cal) cs.add(r.cal);
      }
      let lo = Infinity,
        hi = -Infinity;
      for (const R of [apRes, abRes])
        for (const r of R.recs.values())
          for (const d of [r.s, r.f])
            if (d != null) {
              if (d < lo) lo = d;
              if (d > hi) hi = d;
            }
      if (isFinite(lo)) for (const c of cs) prepCal(c, lo - 1500, hi + 1500);
      state.cals = [...cs];
      state.hasCal = state.cals.some(c => c.hasWeek);
    }
    if (!state.hasCal && state.opts.basis === 'p6') state.opts.basis = 'wd';
    {
      const op = $('#opt-basis').querySelector('option[value="p6"]');
      op.disabled = !state.hasCal;
      op.title = state.hasCal ? '' : 'Neither file contains calendar work-week definitions';
    }
    state.hasLogic = state.links.ap.length > 0 || state.links.ab.length > 0;
    treeFromRows();
    fillLvl();
    fillKind();
    const w = [];
    const note = (lbl, st) => {
      if (st.dupes.length)
        w.push(
          `${lbl}: ${st.dupes.length} duplicate Activity ID${st.dupes.length > 1 ? 's' : ''} ignored after first occurrence (${st.dupes.slice(0, 5).join(', ')}${st.dupes.length > 5 ? ', …' : ''}).`
        );
      if (st.nodates)
        w.push(
          `${lbl}: ${st.nodates} activit${st.nodates > 1 ? 'ies have' : 'y has'} no readable start or finish date.`
        );
      if (st.reversed)
        w.push(
          `${lbl}: ${st.reversed} activit${st.reversed > 1 ? 'ies have' : 'y has'} a finish date earlier than the start date.`
        );
    };
    note('As-planned', apRes.st);
    note('As-built', abRes.st);
    for (const [lbl, R] of [
      ['As-planned', apRes],
      ['As-built', abRes]
    ]) {
      if (R.st.relsExt)
        w.push(
          `${lbl}: ${R.st.relsExt} relationship${R.st.relsExt > 1 ? 's' : ''} to activities outside the selected project ${R.st.relsExt > 1 ? 'were' : 'was'} not drawn.`
        );
      if (R.st.cycle)
        w.push(
          `${lbl}: the WBS hierarchy contains a circular parent reference; affected elements were placed under the project node.`
        );
    }
    if (state.nameStat && state.nameStat.amb)
      w.push(
        `Name matching: ${state.nameStat.amb} activity name${state.nameStat.amb > 1 ? 's' : ''} (${state.nameStat.ambActs} activities) occur more than once among the unmatched activities of one or both programmes and ${state.nameStat.amb > 1 ? 'were' : 'was'} not used for matching.`
      );
    if (state.fcMode && state.dataDate == null)
      w.push(
        'The update programme has no data date recorded, so forecast bars are not divided at the data date.'
      );
    if (state.ulStat && state.ulStat.miss.length)
      w.push(
        `Relationships: ${state.ulStat.miss.length} added relationship${state.ulStat.miss.length > 1 ? 's' : ''} could not be applied because an activity is no longer present (${state.ulStat.miss
          .slice(0, 8)
          .map(u => u.f.slice(3) + ' \u2192 ' + u.t.slice(3))
          .join(', ')}).`
      );
    if (state.ulStat && state.ulStat.dup.length)
      w.push(
        `Relationships: ${state.ulStat.dup.length} added relationship${state.ulStat.dup.length > 1 ? 's duplicate' : ' duplicates'} a relationship already recorded in the programme and ${state.ulStat.dup.length > 1 ? 'have' : 'has'} been disregarded.`
      );
    {
      const cs = state.caStat;
      if (cs) {
        if (cs.dup.length)
          w.push(
            `Custom activities: ${cs.dup.length} custom activit${cs.dup.length > 1 ? 'ies have' : 'y has'} the same Activity ID as an activity in the ${state.single ? '' : 'as-built '}programme and ${cs.dup.length > 1 ? 'were' : 'was'} not added (${cs.dup
              .slice(0, 8)
              .map(c => c.id)
              .join(', ')}).`
          );
        if (cs.miss.length)
          w.push(
            `Custom activities: ${cs.miss.length} relationship${cs.miss.length > 1 ? 's' : ''} of custom activities could not be applied because the other activity is not present (${cs.miss
              .slice(0, 8)
              .map(m => m.c + ' / ' + m.id)
              .join(', ')}).`
          );
      }
    }
    if (state.manualStat && state.manualStat.miss.length)
      w.push(
        `Manual matching: ${state.manualStat.miss.length} saved pair${state.manualStat.miss.length > 1 ? 's' : ''} could not be applied because an activity is not present, is already matched or paired twice, or several activities are paired with several (${state.manualStat.miss.slice(0, 8).map(mmTxt).join(', ')}${state.manualStat.miss.length > 8 ? ', …' : ''}).`
      );
    state.warn = w;
    state.fitLock = true;
    state.collapsed = new Set();
    state.opts.wtL = 0;
    state.opts.acts = true;
    state.wsel = new Set();
    state.focus = null;
    state.sel = new Set();
    state.excl = new Set();
    state.lastCb = null;
    state.fit = true;
    state.rpadExtra = 0;
  }
  /** Whether a row is critical in one programme, on the chosen critical-path definition. */
  function critOf(side, r) {
    if (r.kind === 'WBS') return false;
    const o = state.opts,
      tfh = side === 'ap' ? r.apTfh : r.abTfh,
      dp = side === 'ap' ? r.apDp : r.abDp,
      hpd = (side === 'ap' ? r.apHpd : r.abHpd) || 8;
    if (side === 'ap' && r.abOnly) return false;
    if (o.critBy === 'lp') return !!dp;
    if (o.critBy === 'tf') return tfh != null && tfh / hpd <= (+o.critTf || 0) + 1e-9;
    const P = (state.res && state.res[side] && state.res[side].proj) || {};
    if (/DrivPath/i.test(P.critType || '')) return !!dp;
    return tfh != null && tfh <= (+P.critHrs || 0) + 1e-9;
  }
  /** Describes the critical-path definition in use (for the legend and basis). */
  function critDesc(side) {
    const o = state.opts,
      P = (state.res && state.res[side] && state.res[side].proj) || {};
    if (o.critBy === 'lp') return 'flagged by P6 as on the longest path';
    if (o.critBy === 'tf')
      return `with total float of ${+o.critTf || 0} day${(+o.critTf || 0) === 1 ? '' : 's'} or less`;
    if (/DrivPath/i.test(P.critType || ''))
      return 'flagged by P6 as on the longest path (the definition of critical activities recorded in that programme)';
    const d = +P.critHrs || 0;
    return `with total float of ${d ? `${d} hours` : 'zero'} or less (the definition of critical activities recorded in that programme)`;
  }
  const critShow = () => {
    const c = state.opts.crit || 'off';
    return { ap: c === 'ap' || c === 'both', ab: c === 'ab' || c === 'both' };
  };
  /** Assembles the rows shown from the matched rows plus the chosen as-built-only and as-planned-only rows. */
  function syncRows() {
    let m = state.matched || [];
    if (state.abRows) m = m.concat(state.opts.abonly ? state.abRows : state.abRows.filter(r => r.custom));
    if (state.opts.aponly && state.apRows) m = m.concat(state.apRows);
    state.rows = m;
    if (state.links) treeFromRows();
  }
  /** Rebuilds the WBS tree and level information from the current rows. */
  function treeFromRows() {
    const rs = state.rows;
    state.hasGroup = rs.some(r => r.group);
    state.maxLvl = rs.reduce((m, r) => Math.max(m, r.lvl || 0), 0);
    state.tree = buildTree(rs);
  }
  /** Activity dates used for the logic trace on one side, with as-built date overrides applied. */
  function ndOf(side) {
    const nd = (state.nodeDates || {})[side] || new Map();
    if (side !== 'ab' || !state.ovr || !Object.keys(state.ovr).length) return nd;
    const m = new Map(nd),
      R = state.res && state.res.ab;
    if (!R) return nd;
    for (const o of Object.values(state.ovr)) {
      const r = ovRec(o.id);
      if (!r) continue;
      const e = m.get(r.key);
      if (!e) continue;
      m.set(r.key, { ...e, s: o.s ? parseDate(o.s) : e.s, f: o.f ? parseDate(o.f) : e.f });
    }
    return m;
  }

  /* ========================================================================================================
   * 5. AS-BUILT DATE OVERRIDES AND VALIDATIONS
   * --------------------------------------------------------------------------------------------------------
   * The analyst can override an activity’s as-built dates (with a source), or record that the programme’s
   * dates were checked and are correct (validated). Includes the Override and Validate as-built dates
   * dialog, opened by double-clicking a row, and the summary of overrides and validations.
   * ====================================================================================================== */
  /** As-built Activity ID of a row that can be overridden (null for WBS rows and as-planned-only rows). */
  function ovAbId(r) {
    return r.apOnly || r.kind === 'WBS' ? null : r.abId || r.id;
  }
  /** The date override or validation record of a row, if any. */
  function ovOf(r) {
    const id = ovAbId(r);
    if (id == null || !state.ovr) return null;
    return state.ovr[normId(id)] || null;
  }
  /** The as-built programme record of an Activity ID. */
  function ovRec(id) {
    const R = state.res && state.res.ab;
    if (!R) return null;
    let r = R.recs.get(normId(id));
    if (!r) {
      const u = String(id).toUpperCase();
      for (const x of R.recs.values())
        if (String(x.id).toUpperCase() === u) {
          r = x;
          break;
        }
    }
    return r && r.kind !== 'WBS' ? r : null;
  }
  /**
   * Opens the Override and Validate as-built dates dialog for an activity and handles its Save, Remove and
   * Cancel.
   */
  function ovOpen(id) {
    const rec = ovRec(id);
    if (!rec) {
      toast(`${id} is not an activity in the ${state.single ? '' : 'as-built '}programme`);
      return;
    }
    if (rec.custom) {
      caOpen(rec.id);
      return;
    }
    const k = normId(rec.id),
      cur = (state.ovr || {})[k] || {},
      d = $('#ovDlg'),
      f = $('#ovForm');
    const st = rec.sA ? 'actual' : rec.s != null ? 'forecast' : '',
      ft = rec.fA ? 'actual' : rec.f != null ? 'forecast' : '';
    f.innerHTML = `<h2>Override and Validate as-built dates</h2><p><b class="m">${esc(rec.id)}</b> ${esc(dispName(rec.name || ''))}</p>
   <div class="ovgrid"><span></span><span class="h">In the ${state.single ? '' : 'as-built '}programme</span><span class="h">Override</span>
    <span class="h">Start</span><span>${fD(rec.s)}${st ? ` <span class="mut">(${st})</span>` : ''}</span><input type="date" name="s" value="${esc(cur.s || isoD(rec.s))}">
    <span class="h">Finish</span><span>${fD(rec.f)}${ft ? ` <span class="mut">(${ft})</span>` : ''}</span><input type="date" name="f" value="${esc(cur.f || isoD(rec.f))}"></div>
   <p>The fields start at the programme's dates (or the current override). Change the date to be overridden; a date left the same as the programme's, or cleared, is not overridden. Overridden dates are treated as actual dates for the variances, the delay curve and the logic trace. To record that the programme's dates have been checked and are correct, leave both dates unchanged and enter the source in the box below: the activity is then marked <b style="color:#15803d">✓ Dates validated</b>.</p>
   <label>Source or reason, or the record against which the dates were validated (recorded in the basis of comparison)<textarea name="note" maxlength="400" placeholder="e.g. Site diary 14-Mar-25; Daily report DR-112">${esc(cur.note || '')}</textarea></label>
   <div class="vfoot">${cur.s || cur.f || cur.val ? `<button class="btn" value="clear" type="submit">${cur.val && !cur.s && !cur.f ? 'Remove validation' : 'Remove override'}</button>` : ''}<button class="btn" value="cancel" type="submit">Cancel</button><button class="btn primary" value="ok" type="submit">Save</button></div>`;
    f.onsubmit = e => {
      const v = e.submitter && e.submitter.value;
      if (v === 'cancel') return;
      e.preventDefault();
      const O = state.ovr || (state.ovr = {});
      if (v === 'clear') {
        const was = cur.val && !cur.s && !cur.f;
        delete O[k];
        saveOvr();
        d.close();
        ovChanged(`${was ? 'Validation' : 'Override'} for ${rec.id} removed`);
        return;
      }
      const s0 = f.s.value || '',
        f0 = f.f.value || '',
        note = f.note.value.trim();
      const s = s0 && s0 !== isoD(rec.s) ? s0 : '',
        fi = f0 && f0 !== isoD(rec.f) ? f0 : '';
      if (!s && !fi) {
        if (note) {
          O[k] = { id: rec.id, s: null, f: null, note, val: true };
          saveOvr();
          d.close();
          ovChanged(`As-built dates of ${rec.id} validated`);
          return;
        }
        delete O[k];
        saveOvr();
        d.close();
        ovChanged(
          cur.s || cur.f
            ? `Override for ${rec.id} removed`
            : cur.val
              ? `Validation for ${rec.id} removed`
              : 'No date was changed and no source entered; nothing recorded'
        );
        return;
      }
      const sd = s ? parseDate(s) : rec.s,
        fd = fi ? parseDate(fi) : rec.f;
      if (sd != null && fd != null && fd < sd) {
        toast('The finish cannot be before the start.');
        return;
      }
      O[k] = { id: rec.id, s: s || null, f: fi || null, note };
      saveOvr();
      d.close();
      ovChanged(
        `As-built ${[s ? 'start' : '', fi ? 'finish' : ''].filter(Boolean).join(' and ')} of ${rec.id} overridden`
      );
    };
    d.showModal();
    const i = f.querySelector('input[name=s]');
    if (i) i.focus();
  }
  /** Re-renders after an override changes, keeping the scroll position, and reports the change. */
  function ovChanged(msg) {
    const sc = $('#scroller'),
      t = sc.scrollTop,
      l = sc.scrollLeft;
    render();
    sc.scrollTop = t;
    sc.scrollLeft = l;
    if ($('#ovSum').open) ovSumRender();
    if (msg) toast(msg);
  }
  /** Fills the overrides and validations summary dialog. */
  function ovSumRender() {
    const O = state.ovr || {},
      ks = Object.keys(O).sort((a, b) =>
        String(O[a].id).localeCompare(String(O[b].id), undefined, { numeric: true })
      );
    $('#ovSumBody').innerHTML =
      `<div class="cardhead"><h2>As-built date overrides and validations</h2><span class="mmbtns"><button class="btn small" type="button" data-ov="clear"${ks.length ? '' : ' disabled'}>Remove all</button><button class="btn small" type="button" data-ov="close">Close</button></span></div>
  <p class="sub">An override replaces an activity's as-built start or finish date in the ${state.single ? '' : 'as-built '}programme, for example where site records show a different date. Overridden dates are treated as actual dates, are marked on the chart (▼, with the programme's own dates as a dashed outline) and are listed, with their source, in the basis of comparison. They are kept for these programmes in this browser and in saved views. Where the dates are checked and confirmed without change, entering only the source records the activity as <b style="color:#15803d">✓ Dates validated</b> (row tinted green). Double-click a row on the Gantt chart to override or validate its dates.</p>
  <div class="ovadd"><input type="text" id="ovAddId" list="mmdl-ab" placeholder="Activity ID" aria-label="Activity ID to override"><button class="btn small primary" type="button" data-ov="add">Override or validate…</button></div>
  ${
    ks.length
      ? `<div class="tbl"><table><thead><tr><th>Activity ID</th><th>Activity name</th><th>Programme start</th><th>Override start</th><th>Programme finish</th><th>Override finish</th><th>Source or reason</th><th></th></tr></thead><tbody>${ks
          .map(k => {
            const o = O[k],
              r = ovRec(o.id);
            return `<tr><td class="m">${esc(o.id)}</td><td>${esc(r ? dispName(r.name || '') : '(not in the loaded programme)')}</td><td class="m">${r ? fD(r.s) : '—'}</td><td class="m"><b>${o.s ? fD(parseDate(o.s)) : o.val ? '<span style="color:#15803d">✓ validated</span>' : '—'}</b></td><td class="m">${r ? fD(r.f) : '—'}</td><td class="m"><b>${o.f ? fD(parseDate(o.f)) : o.val ? '<span style="color:#15803d">✓ validated</span>' : '—'}</b></td><td>${esc(o.note || '')}</td><td class="mmact"><button class="btn small" type="button" data-ov="edit" data-id="${esc(o.id)}">Edit</button><button class="btn small" type="button" data-ov="del" data-k="${esc(k)}">Remove</button></td></tr>`;
          })
          .join('')}</tbody></table></div>`
      : '<p class="empty">No as-built dates have been overridden.</p>'
  }`;
  }
  /** Opens the overrides and validations summary dialog. */
  function ovSumOpen() {
    mmDatalists();
    ovSumRender();
    const d = $('#ovSum');
    if (!d.open) d.showModal();
  }
  $('#btnOvr').addEventListener('click', ovSumOpen);
  $('#ovSum').addEventListener('click', e => {
    const b = e.target.closest('[data-ov]');
    if (!b || b.disabled) return;
    const a = b.dataset.ov,
      O = state.ovr || (state.ovr = {});
    if (a === 'close') {
      $('#ovSum').close();
      return;
    }
    if (a === 'add') {
      const v = $('#ovAddId').value.trim();
      if (v) ovOpen(v);
      return;
    }
    if (a === 'edit') {
      ovOpen(b.dataset.id);
      return;
    }
    if (a === 'del') {
      const id = (O[b.dataset.k] || {}).id;
      delete O[b.dataset.k];
      saveOvr();
      ovChanged(`Override for ${id} removed`);
      return;
    }
    if (a === 'clear') {
      if (!confirmInline(b, 'Remove all overrides?')) return;
      state.ovr = {};
      saveOvr();
      ovChanged('All overrides removed');
    }
  });
  $('#ovSum').addEventListener('keydown', e => {
    if (e.target.id === 'ovAddId' && e.key === 'Enter') {
      e.preventDefault();
      const v = e.target.value.trim();
      if (v) ovOpen(v);
    }
  });
  /* double-click on a row opens the override panel. Detected from two clicks on the same row, because a click
   that changes the logic trace redraws the chart, and the browser then does not report a double-click. */
  {
    let last = null;
    $('#grid').addEventListener(
      'click',
      e => {
        if (e.target.closest('.rz,[data-cb],[data-ds],[data-tw]')) {
          last = null;
          return;
        }
        const g = e.target.closest('[data-r]');
        if (!g) {
          last = null;
          return;
        }
        const it = state.items[+g.dataset.r];
        if (!it || it.t !== 'a') {
          last = null;
          return;
        }
        const now = Date.now(),
          key = it.r.key;
        if (
          last &&
          last.key === key &&
          now - last.t < 450 &&
          Math.abs(e.clientX - last.x) < 8 &&
          Math.abs(e.clientY - last.y) < 8
        ) {
          last = null;
          const r = it.r;
          setTimeout(() => {
            if (r.kind === 'WBS') {
              toast('WBS rows take their dates from the programme; override the activities instead.');
              return;
            }
            if (r.apOnly) {
              toast(
                `${r.apId || r.id} is not in the as-built programme, so it has no as-built dates to override.`
              );
              return;
            }
            if (r.custom) {
              if (!$('#caDlg').open) caOpen(r.abId || r.id);
              return;
            }
            if (!$('#ovDlg').open) ovOpen(ovAbId(r));
          }, 0);
          return;
        }
        last = { key, t: now, x: e.clientX, y: e.clientY };
      },
      true
    );
  }
  /** Saves the overrides for these programmes in browser storage. */
  function saveOvr() {
    if (state.ovFor) store.set(state.ovFor, state.ovr || {});
  }

  /* ========================================================================================================
   * 6. CUSTOM ACTIVITIES
   * --------------------------------------------------------------------------------------------------------
   * Activities added to the as-built programme by the analyst, with their WBS element, dates and
   * relationships. They are injected into the as-built records before comparison and flagged on the chart.
   * ====================================================================================================== */
  /** Validates a stored list of custom activities. */
  function caClean(L) {
    return (Array.isArray(L) ? L : [])
      .map(c => ({
        id: String(c.id || '').trim(),
        name: String(c.name || ''),
        wbs: String(c.wbs || ''),
        ms: !!c.ms,
        s: c.s || null,
        f: c.f || null,
        preds: (c.preds || [])
          .map(p => ({ id: String(p.id || '').trim(), type: p.type || 'FS', lag: +p.lag || 0 }))
          .filter(p => p.id),
        succs: (c.succs || [])
          .map(p => ({ id: String(p.id || '').trim(), type: p.type || 'FS', lag: +p.lag || 0 }))
          .filter(p => p.id),
        note: String(c.note || '')
      }))
      .filter(c => c.id);
  }
  /** Saves the custom activities for these programmes in browser storage. */
  function saveCA() {
    if (state.caFor) store.set(state.caFor, caClean(state.custom));
  }
  /** The WBS elements of the as-built programme, for the custom activity WBS choice. */
  function caWbsList(R) {
    const m = new Map();
    for (const r of R.recs.values()) {
      if (r.custom) continue;
      const code = r.wbsCode || '';
      const e = m.get(code) || { code, ord: -Infinity };
      if (r.kind === 'WBS') {
        e.name = r.name;
        e.wpath = r.path;
        e.word = r.ord;
      } else {
        e.path = r.path;
        e.group = r.group;
        e.ord = Math.max(e.ord, r.ord);
      }
      m.set(code, e);
    }
    const pc = (a, b) => {
      const A = a.split('.').map(Number),
        B = b.split('.').map(Number);
      for (let i = 0; i < Math.max(A.length, B.length); i++) {
        const d = (A[i] ?? -1) - (B[i] ?? -1);
        if (d) return d;
      }
      return 0;
    };
    return [...m.values()]
      .map(e => ({
        code: e.code,
        path: e.path || e.wpath || '1',
        group: e.path ? e.group || '' : e.code ? e.name || '' : '',
        name: e.name || e.group || '',
        ord: isFinite(e.ord) ? e.ord : e.word != null ? e.word + 0.4 : 0
      }))
      .sort((a, b) => pc(a.path, b.path));
  }
  /** The WBS element with a given code (or the project’s top element). */
  function caWbs(R, code) {
    const L = caWbsList(R);
    return (
      L.find(w => w.code === code) ||
      L.find(w => w.code === '') ||
      L[0] || { code: '', path: '1', group: '', name: '', ord: 0 }
    );
  }
  /**
   * Adds the custom activities (and their relationships) to the as-built programme records before
   * comparison.
   */
  function caInject(R) {
    for (const [k, r] of [...R.recs]) if (r.custom) R.recs.delete(k);
    for (const r of R.recs.values())
      if (r._ca0) {
        r.s = r._ca0.s;
        r.f = r._ca0.f;
        delete r._ca0;
      }
    const st = { n: 0, dup: [], miss: [] };
    state.caStat = st;
    const L = state.custom || [];
    if (!L.length) return;
    const added = [];
    L.forEach((c, i) => {
      c._ok = false;
      const id = String(c.id || '')
        .trim()
        .replace(/\s+/g, ' ');
      if (!id) return;
      const key = normId(id);
      if (R.recs.has(key)) {
        st.dup.push(c);
        return;
      }
      const w = caWbs(R, c.wbs || ''),
        ms = !!c.ms;
      let s = c.s ? parseDate(c.s) : null,
        f = ms ? null : c.f ? parseDate(c.f) : null;
      if (ms && s == null && c.f) s = parseDate(c.f);
      const done = ms ? s != null : f != null;
      const rec = {
        id,
        key,
        kind: 'Act',
        atype: ms ? 'TT_Mile' : 'TT_Task',
        stat: done ? 'TK_Complete' : s != null ? 'TK_Active' : 'TK_NotStart',
        name: String(c.name || '').trim(),
        group: w.group,
        path: w.path,
        wbsCode: w.code,
        s,
        f,
        sA: s != null,
        fA: f != null,
        cal: R.projCal,
        tf: null,
        tfh: null,
        dp: false,
        preds: [],
        succs: [],
        ord: w.ord + 0.1 + i * 1e-3,
        custom: true,
        caNote: c.note || '',
        _c: c
      };
      R.recs.set(key, rec);
      added.push(rec);
      c._ok = true;
      st.n++;
    });
    const lg = v => {
      const d = Math.round((+v || 0) * 10) / 10;
      return d ? (d > 0 ? '+' : '') + d + 'd' : '';
    };
    for (const r of added) {
      const c = r._c;
      for (const [arr, dst] of [
        [c.preds, r.preds],
        [c.succs, r.succs]
      ])
        for (const p of arr || []) {
          const o = R.recs.get(normId(p.id));
          if (!o || o.kind === 'WBS' || o === r) {
            st.miss.push({ c: r.id, id: p.id });
            continue;
          }
          dst.push({ id: o.id, type: /^(FS|SS|FF|SF)$/.test(p.type) ? p.type : 'FS', lag: lg(p.lag) });
        }
    }
    /* WBS summary rows take in the dates of the added activities */
    for (const r of added) {
      const a = r.s ?? r.f,
        b = r.f ?? r.s;
      for (const w of R.recs.values()) {
        if (w.kind !== 'WBS' || !(r.path === w.path || r.path.startsWith(w.path + '.'))) continue;
        if (!w._ca0) w._ca0 = { s: w.s, f: w.f };
        if (a != null && (w.s == null || a < w.s)) w.s = a;
        if (b != null && w.f != null && b > w.f) w.f = b;
      }
    }
  }
  /** Basis of comparison text describing the custom activities. */
  function caBasis() {
    const R = state.res && state.res.ab;
    if (!R) return null;
    const L = (state.custom || [])
      .filter(c => c._ok)
      .map(c => R.recs.get(normId(c.id)))
      .filter(Boolean);
    if (!L.length) return null;
    const P = state.single ? '' : 'as-built ',
      rel = a => a.map(p => `${p.id} (${p.type}${p.lag ? ' ' + p.lag : ''})`).join(', ');
    const parts = L.map(r => {
      const d =
        r.atype === 'TT_Mile' ? `on ${fD(r.s)}` : `${fD(r.s)} to ${r.f != null ? fD(r.f) : '(not finished)'}`;
      const rl = [
        r.preds.length ? `predecessor${r.preds.length > 1 ? 's' : ''} ${rel(r.preds)}` : '',
        r.succs.length ? `successor${r.succs.length > 1 ? 's' : ''} ${rel(r.succs)}` : ''
      ]
        .filter(Boolean)
        .join('; ');
      return `${r.id}${r.name ? ` “${r.name}”` : ''}, ${d}${rl ? ` (${rl})` : ''}${r.caNote ? `, on the basis of ${r.caNote.replace(/[.;\s]+$/, '')}` : ''}`;
    });
    return `${L.length === 1 ? 'One activity that does' : L.length + ' activities that do'} not appear in the ${P}programme ${L.length === 1 ? 'has' : 'have'} been added, as directed, as ${L.length === 1 ? 'a custom activity' : 'custom activities'}: ${parts.join('; ')}. ${L.length === 1 ? 'It is' : 'They are'} treated as part of the ${P}programme for the comparison${state.single ? '' : ', the delay curve'} and the logic trace, but ${L.length === 1 ? 'does' : 'do'} not form part of the programme as issued, and ${L.length === 1 ? 'is' : 'are'} flagged on the chart (✚ before the Activity ID, row tinted and bar outlined).`;
  }
  /** Re-compares and refreshes after custom activities change. */
  function caChanged(msg) {
    state._mmdlFor = null;
    recompare();
    if ($('#caSum').open) caSumRender();
    if (msg) toast(msg);
  }
  /** Fills the custom activities summary dialog. */
  function caSumRender() {
    const L = state.custom || [],
      R = state.res && state.res.ab,
      rel = a =>
        (a || [])
          .map(
            p =>
              `${esc(p.id)} <span class="mut">${esc(p.type || 'FS')}${+p.lag ? (p.lag > 0 ? ' +' : ' ') + p.lag + 'd' : ''}</span>`
          )
          .join('<br>');
    const wn = c => {
      if (!R) return '';
      const w = caWbs(R, c.wbs || '');
      return w.code ? `${esc(w.code)}` : '(project)';
    };
    $('#caSumBody').innerHTML =
      `<div class="cardhead"><h2>Custom activities</h2><span class="mmbtns"><button class="btn small primary" type="button" data-ca="add">Add activity…</button><button class="btn small" type="button" data-ca="clear"${L.length ? '' : ' disabled'}>Remove all</button><button class="btn small" type="button" data-ca="close">Close</button></span></div>
  <p class="sub">A custom activity is added to the ${state.single ? '' : 'as-built '}programme by the analyst, for example an event or item of work recorded in site records that the programme does not contain. It has its own dates and may be linked to programme activities by predecessors and successors, so that it takes part in the logic trace${state.single ? '' : ', the delay curve and manual matching'}. Custom activities are flagged on the chart (<span class="caflag">✚</span>, row tinted, bar outlined), are listed with their source in the basis of ${state.single ? 'presentation' : 'comparison'}, and are kept for these programmes in this browser and in saved views. Double-click a custom activity on the chart to edit it.</p>
  ${L.length ? `<div class="tbl"><table><thead><tr><th>Activity ID</th><th>Activity name</th><th>WBS</th><th>Start</th><th>Finish</th><th>Predecessors</th><th>Successors</th><th>Source or reason</th><th></th></tr></thead><tbody>${L.map((c, i) => `<tr${c._ok === false ? ' class="late"' : ''}><td class="m"><span class="caflag">✚</span> ${esc(c.id)}${c._ok === false ? '<br><span class="late">not added: ID already in the programme</span>' : ''}</td><td>${esc(c.name || '')}</td><td class="m">${wn(c)}</td><td class="m">${c.s ? fD(parseDate(c.s)) : '—'}</td><td class="m">${c.ms ? '(milestone)' : c.f ? fD(parseDate(c.f)) : '—'}</td><td class="m">${rel(c.preds)}</td><td class="m">${rel(c.succs)}</td><td>${esc(c.note || '')}</td><td class="mmact"><button class="btn small" type="button" data-ca="edit" data-i="${i}">Edit</button><button class="btn small" type="button" data-ca="del" data-i="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No custom activities have been added.</p>'}`;
  }
  /** Opens the custom activities summary dialog. */
  function caSumOpen() {
    if (!state.res) {
      toast('Load the programmes first.');
      return;
    }
    mmDatalists();
    caSumRender();
    const d = $('#caSum');
    if (!d.open) d.showModal();
  }
  /** HTML for one relationship row in the custom activity dialog. */
  function caRelRow(p) {
    return `<div class="carow"><input type="text" list="mmdl-ab" data-f="id" value="${esc(p.id || '')}" placeholder="Activity ID" aria-label="Activity ID"><select data-f="type">${['FS', 'SS', 'FF', 'SF'].map(t => `<option${(p.type || 'FS') === t ? ' selected' : ''}>${t}</option>`).join('')}</select><input type="number" step="0.5" data-f="lag" value="${+p.lag || ''}" placeholder="Lag (days)" aria-label="Lag in days"><button class="btn small" type="button" data-carm title="Remove">×</button></div>`;
  }
  /* default WBS element for a new custom activity: that of the row last selected on the Gantt chart, else the WBS element focused or ticked in the WBS tree */
  function caDefaultWbs(W) {
    const byPath = p => {
      p = pathKey(p);
      while (p) {
        const w = W.find(x => pathKey(x.path) === p);
        if (w) return w.code;
        const i = p.lastIndexOf('.');
        if (i < 0) break;
        p = p.slice(0, i);
      }
      return null;
    };
    const sel = [...(state.sel || [])];
    for (let i = sel.length - 1; i >= 0; i--) {
      const r = (state.rows || []).find(x => x.id === sel[i]);
      if (r && r.path) {
        const c = byPath(r.path);
        if (c != null) return c;
      }
    }
    if (state.focus) {
      const c = byPath(state.focus);
      if (c != null) return c;
    }
    if (state.wsel && state.wsel.size) {
      const T = state.tree,
        top = [...state.wsel].filter(x => {
          const n = T && T.nodes.get(x);
          return !(n && n.parent && state.wsel.has(n.parent));
        });
      if (top.length === 1) {
        const c = byPath(top[0]);
        if (c != null) return c;
      }
    }
    return '';
  }
  /** Opens the custom activity dialog to add or edit one, and saves it. */
  function caOpen(id) {
    if (!state.res) return;
    const R = state.res.ab,
      L = state.custom || (state.custom = []);
    mmDatalists();
    const idx = id == null ? -1 : L.findIndex(c => normId(c.id) === normId(id)),
      c =
        idx >= 0
          ? L[idx]
          : { id: '', name: '', wbs: '', ms: false, s: null, f: null, preds: [], succs: [], note: '' };
    const W = caWbsList(R),
      d = $('#caDlg'),
      f = $('#caForm'),
      P = state.single ? '' : 'as-built ';
    if (idx < 0) c.wbs = caDefaultWbs(W);
    f.innerHTML = `<h2>${idx >= 0 ? 'Edit' : 'Add'} custom activity</h2>
   <p class="sub">Added to the ${P}programme by the analyst and flagged on the chart (<span class="caflag">✚</span>). Its dates are treated as actual dates.</p>
   <div class="cagrid"><label>Activity ID<input type="text" name="caid" value="${esc(c.id)}" required maxlength="60"></label>
    <label>Type<select name="ms"><option value="">Task</option><option value="1"${c.ms ? ' selected' : ''}>Milestone</option></select></label>
    <label class="wide">Activity name<input type="text" name="caname" value="${esc(c.name)}" maxlength="200"></label>
    <label class="wide">WBS element (where it is shown)<select name="wbs">${W.map(w => `<option value="${esc(w.code)}"${w.code === (c.wbs || '') ? ' selected' : ''}>${esc(w.code ? w.code + (w.name ? ' — ' + w.name : '') : '(project level)' + (w.name ? ' — ' + w.name : ''))}</option>`).join('')}</select></label>
    <label>Start<input type="date" name="s" value="${esc(c.s || '')}"></label><label class="cafin">Finish<input type="date" name="f" value="${esc(c.f || '')}"${c.ms ? ' disabled' : ''}></label></div>
   <div class="carels"><h3>Predecessors <span class="mut">(activities in the ${P}programme, or other custom activities)</span></h3><div data-rel="preds">${(c.preds || []).map(caRelRow).join('')}</div><button class="btn small" type="button" data-caadd="preds">Add predecessor</button>
    <h3>Successors</h3><div data-rel="succs">${(c.succs || []).map(caRelRow).join('')}</div><button class="btn small" type="button" data-caadd="succs">Add successor</button></div>
   <label style="display:block;margin-top:10px">Source or reason (recorded in the basis of ${state.single ? 'presentation' : 'comparison'})<textarea name="note" maxlength="400" placeholder="e.g. Site diary 14-Mar-25; Notice of delay NOD-07">${esc(c.note || '')}</textarea></label>
   <div class="vfoot">${idx >= 0 ? '<button class="btn" value="del" type="submit" formnovalidate>Remove activity</button>' : ''}<button class="btn" value="cancel" type="submit" formnovalidate>Cancel</button><button class="btn primary" value="ok" type="submit">${idx >= 0 ? 'Save changes' : 'Add activity'}</button></div>`;
    f.ms.onchange = () => {
      f.f.disabled = !!f.ms.value;
    };
    f.onclick = e => {
      const a = e.target.closest('[data-caadd]');
      if (a) {
        f.querySelector(`[data-rel="${a.dataset.caadd}"]`).insertAdjacentHTML('beforeend', caRelRow({}));
        f.querySelector(`[data-rel="${a.dataset.caadd}"] .carow:last-child input`).focus();
        return;
      }
      const x = e.target.closest('[data-carm]');
      if (x) x.closest('.carow').remove();
    };
    f.onsubmit = e => {
      const v = e.submitter && e.submitter.value;
      if (v === 'cancel') return;
      e.preventDefault();
      if (v === 'del') {
        L.splice(idx, 1);
        saveCA();
        d.close();
        caChanged(`Custom activity ${c.id} removed`);
        return;
      }
      const nid = f.caid.value.trim().replace(/\s+/g, ' ');
      if (!nid) {
        toast('Enter an Activity ID.');
        f.caid.focus();
        return;
      }
      const k = normId(nid);
      if (L.some((o, i) => i !== idx && normId(o.id) === k)) {
        toast(`${nid} is already a custom activity.`);
        return;
      }
      {
        const ex = R.recs.get(k);
        if (ex && !ex.custom) {
          toast(`${nid} is already an activity in the ${P}programme. Use a different Activity ID.`);
          return;
        }
      }
      const ms = !!f.ms.value,
        s = f.s.value || null,
        fi = ms ? null : f.f.value || null;
      if (ms && !s) {
        toast('Enter the milestone date in the Start field.');
        return;
      }
      if (s && fi && fi < s) {
        toast('The finish cannot be before the start.');
        return;
      }
      const rels = sd =>
        [...f.querySelectorAll(`[data-rel="${sd}"] .carow`)]
          .map(r => ({
            id: r.querySelector('[data-f=id]').value.trim(),
            type: r.querySelector('[data-f=type]').value,
            lag: +r.querySelector('[data-f=lag]').value || 0
          }))
          .filter(p => p.id);
      const preds = rels('preds'),
        succs = rels('succs'),
        others = new Set(L.filter((o, i) => i !== idx).map(o => normId(o.id)));
      const bad = [...preds, ...succs].filter(p => {
        const q = normId(p.id);
        if (q === k) return true;
        if (others.has(q)) return false;
        const o = R.recs.get(q);
        return !o || o.kind === 'WBS' || (o.custom && !others.has(q));
      });
      if (bad.length) {
        toast(`Not an activity in the ${P}programme: ${[...new Set(bad.map(p => p.id))].join(', ')}`);
        return;
      }
      const nc = {
        id: nid,
        name: f.caname.value.trim(),
        wbs: f.wbs.value,
        ms,
        s,
        f: fi,
        preds,
        succs,
        note: f.note.value.trim()
      };
      if (idx >= 0) {
        if (normId(c.id) !== k)
          for (const o of L)
            for (const p of [...(o.preds || []), ...(o.succs || [])])
              if (normId(p.id) === normId(c.id)) p.id = nid;
        L[idx] = nc;
      } else L.push(nc);
      saveCA();
      d.close();
      caChanged(idx >= 0 ? `Custom activity ${nid} updated` : `Custom activity ${nid} added`);
    };
    d.showModal();
    (idx >= 0 ? f.caname : f.caid).focus();
  }
  $('#btnCA').addEventListener('click', caSumOpen);
  $('#caSum').addEventListener('click', e => {
    const b = e.target.closest('[data-ca]');
    if (!b || b.disabled) return;
    const a = b.dataset.ca,
      L = state.custom || (state.custom = []);
    if (a === 'close') {
      $('#caSum').close();
      return;
    }
    if (a === 'add') {
      caOpen(null);
      return;
    }
    if (a === 'edit') {
      caOpen((L[+b.dataset.i] || {}).id);
      return;
    }
    if (a === 'del') {
      const c = L.splice(+b.dataset.i, 1)[0];
      saveCA();
      caChanged(`Custom activity ${c ? c.id : ''} removed`);
      return;
    }
    if (a === 'clear') {
      if (!confirmInline(b, 'Remove all custom activities?')) return;
      state.custom = [];
      saveCA();
      caChanged('All custom activities removed');
    }
  });
  const isoD = d => {
    if (d == null) return '';
    const [y, m, dd] = ymd(d);
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  };

  /* ========================================================================================================
   * 7. ROW CALCULATIONS, FILTERS AND FIND
   * --------------------------------------------------------------------------------------------------------
   * Calculates each row’s displayed dates and variances, and tests rows against the toolbar filters: Find
   * (terms, phrases, exclusions), Activity ID (wildcards and ranges), show, row type, WBS level and minimum
   * variance.
   * ====================================================================================================== */
  /** Calculates a row’s displayed dates and variances (applying overrides and the date basis). */
  function calcRow(r) {
    if (r._ab0 === undefined) r._ab0 = { s: r.abS, f: r.abF, sA: r.abSA, fA: r.abFA };
    {
      const o0 = r._ab0;
      r.abS = o0.s;
      r.abF = o0.f;
      r.abSA = o0.sA;
      r.abFA = o0.fA;
      r.ovS = r.ovF = false;
      r.ovNote = '';
      r.ovVal = false;
      const ov = ovOf(r);
      if (ov) {
        const s = ov.s ? parseDate(ov.s) : null,
          f = ov.f ? parseDate(ov.f) : null;
        if (s != null) {
          r.abS = s;
          r.abSA = true;
          r.ovS = true;
        }
        if (f != null) {
          r.abF = f;
          r.abFA = true;
          r.ovF = true;
        }
        r.ovNote = ov.note || '';
        r.ovVal = !!ov.val && s == null && f == null;
      }
    }
    CUR = r.cal || null;
    r.apMs = (r.apS == null) !== (r.apF == null);
    r.aS = r.apS ?? r.apF;
    r.aF = r.apF ?? r.apS;
    r.bS = r.abS;
    r.bF = r.abF;
    r.abMs = false;
    r.state = 'done';
    if (r.abS == null && r.abF == null) {
      r.state = 'nc';
      r.bS = r.bF = null;
    } else if (r.abF == null) {
      if (r.apMs) {
        r.bF = r.abS;
        r.abMs = true;
      } else r.state = 'open';
    } else if (r.abS == null) {
      r.bS = r.abF;
      r.abMs = true;
    }
    if (r.apMs && r.state === 'done' && r.bS === r.bF) r.abMs = true;
    r.dS = diff(r.aS, r.bS);
    r.dF = r.state === 'done' ? diff(r.aF, r.bF) : null;
    r.apDur = r.apMs ? null : dur(r.aS, r.aF);
    r.abDur = r.state === 'done' && !r.abMs ? dur(r.bS, r.bF) : null;
    r.dD = r.apDur != null && r.abDur != null ? r.abDur - r.apDur : null;
    r.critAP = critOf('ap', r);
    r.critAB = critOf('ab', r);
    r.fc = state.fcMode && r.state === 'done' && (r.abMs ? !(r.abSA || r.abFA) : r.abF != null && !r.abFA);
    r.fcS = state.fcMode && r.bS != null && !(r.abMs ? r.abSA || r.abFA : r.abSA);
    r.status = r.abOnly
      ? 'abonly'
      : r.apOnly
        ? 'aponly'
        : r.state !== 'done'
          ? r.state
          : (r.fc ? 'fc' : '') + (r.dF > 0 ? 'late' : r.dF < 0 ? 'early' : 'ontime');
    CUR = null;
  }
  /** Splits an Activity ID filter into terms (wildcards *, ranges, exclusions with a leading minus). */
  function idTerms(q) {
    return String(q || '')
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(t => {
        const neg = t.length > 1 && t[0] === '-';
        if (neg) t = t.slice(1);
        const raw = t;
        const rx = /[*?]/.test(t)
          ? new RegExp(
              '^' +
                t
                  .replace(/[.+^${}()|[\]\\]/g, '\\$&')
                  .replace(/\*/g, '.*')
                  .replace(/\?/g, '.') +
                '$',
              'i'
            )
          : null;
        return { t: t.toLowerCase(), raw, rx, neg };
      });
  }
  /** Whether any of a row’s IDs satisfies the Activity ID filter terms. */
  function idMatches(ids, terms) {
    const L = ids.filter(Boolean).map(x => String(x).toLowerCase()),
      hit = x => L.some(id => (x.rx ? x.rx.test(id) : id.includes(x.t)));
    const pos = terms.filter(x => !x.neg),
      neg = terms.filter(x => x.neg);
    return (!pos.length || pos.some(hit)) && !neg.some(hit);
  }
  /** Activity ID filter test for a row (cached per filter text). */
  function matchId(r, q) {
    if (r._qid !== q) {
      r._qid = q;
      r._qidT = idTerms(q);
    }
    return idMatches(
      [r.abId, r.apId, r.abId || r.apId ? null : r.id, r.kind === 'WBS' ? r.wbsCode : null],
      r._qidT
    );
  }
  /**
   * Whether a row passes all the toolbar filters (find, Activity ID, show, row type, level, minimum
   * variance, collapsed WBS).
   */
  function passes(r) {
    const o = state.opts;
    if (o.q && !matchQ(r, o.q)) return false;
    if (o.qid && !matchId(r, o.qid)) return false;
    if (state.focus && !inBranch(r.path, state.focus)) return false;
    if (state.wsel.size) {
      const p = pathKey(r.path);
      if (!p || !state.wsel.has(p)) return false;
    }
    if (hiddenByCollapse(r)) return false;
    if (r.kind === 'WBS') {
      if (o.wtL > 0 && r.lvl != null && r.lvl > o.wtL) return false;
    } else if (o.acts === false) return false;
    switch (o.filter) {
      case 'late':
        if (!/late$/.test(r.status)) return false;
        break;
      case 'early':
        if (!/early$/.test(r.status)) return false;
        break;
      case 'ontime':
        if (!/ontime$/.test(r.status)) return false;
        break;
      case 'slate':
        if (!(r.dS > 0)) return false;
        break;
      case 'dext':
        if (!(r.dD > 0)) return false;
        break;
      case 'open':
        if (r.state === 'done' && !r.fc) return false;
        break;
      case 'byname':
        if (r.match !== 'name') return false;
        break;
      case 'manual':
        if (r.match !== 'manual') return false;
        break;
      case 'abonly':
        if (!r.abOnly) return false;
        break;
      case 'aponly':
        if (!r.apOnly) return false;
        break;
      case 'crit': {
        const cs = critShow();
        if (!(
          (cs.ap && r.critAP) ||
          (cs.ab && r.critAB) ||
          ((state.opts.crit || 'off') === 'off' && (r.critAP || r.critAB))
        ))
          return false;
        break;
      }
    }
    if (o.thr > 0 && !(r.dF != null && Math.abs(r.dF) >= o.thr)) return false;
    if (o.kind !== 'all') {
      if (o.kind.startsWith('T:')) {
        const K = KINDS.find(x => x[0] === o.kind);
        if (r.kind === 'WBS' || !K || !K[2](r.atype)) return false;
      } else if (r.kind !== o.kind) return false;
    }
    if (o.lvl > 0) {
      if (r.lvl == null) return false;
      if (o.lvlmode === 'le' ? r.lvl > o.lvl : r.lvl !== o.lvl) return false;
    }
    return true;
  }
  /** Activity name for display, with its leading code removed when Hide name prefix is on. */
  function dispName(n) {
    n = String(n || '');
    if (!state.opts.strip) return n;
    const m = n.match(/^\s*(\S+)\s+(\S[\s\S]*)$/);
    if (!m || !/[0-9\-._\/]/.test(m[1])) return n;
    return m[2];
  }
  /** Splits the Find text into terms, keeping quoted phrases and exclusions. */
  function parseQuery(raw) {
    const out = [],
      re = /(-?)"([^"]*)"|(-?)([^\s,;]+)/g;
    let m;
    while ((m = re.exec(String(raw || '')))) {
      const neg = !!(m[1] || m[3]),
        t = (m[2] != null ? m[2] : m[4]).trim();
      if (t && t !== '-') out.push({ t, neg });
    }
    return out;
  }
  /** Find filter test for a row (all positive terms, no excluded terms). */
  function matchQ(r, raw) {
    const terms = parseQuery(raw);
    if (!terms.length) return true;
    const pos = terms.filter(x => !x.neg),
      neg = terms.filter(x => x.neg);
    if (neg.some(x => matchTerm(r, x.t))) return false;
    if (!pos.length) return true;
    return state.opts.qmode === 'all' ? pos.every(x => matchTerm(r, x.t)) : pos.some(x => matchTerm(r, x.t));
  }

  /* ========================================================================================================
   * 8. WBS TREE
   * --------------------------------------------------------------------------------------------------------
   * Builds the WBS tree from the rows and draws the WBS tree panel beside the chart (expand, collapse,
   * select, tick).
   * ====================================================================================================== */
  /** The WBS code part of a WBS path. */
  function pathKey(p) {
    return String(p || '')
      .trim()
      .split(/\s+/)[0]
      .replace(/\.+$/, '');
  }
  /** Whether a WBS path lies in or under a WBS node. */
  function inBranch(path, node) {
    const p = pathKey(path);
    return !!p && (p === node || p.startsWith(node + '.'));
  }
  /** Whether a row is hidden because a WBS element above it is collapsed. */
  function hiddenByCollapse(r) {
    const C = state.collapsed;
    if (!C.size) return false;
    const p = pathKey(r.path);
    if (!p) return false;
    const seg = p.split('.');
    for (let i = 1; i < seg.length; i++) if (C.has(seg.slice(0, i).join('.'))) return true;
    return r.kind !== 'WBS' && C.has(p);
  }
  /** Builds the WBS tree (nodes, children, counts) from the rows. */
  function buildTree(rows) {
    const hasKind = rows.some(r => r.kind === 'WBS'),
      nodes = new Map();
    const node = p => {
      let n = nodes.get(p);
      if (!n) {
        const seg = p.split('.');
        n = {
          path: p,
          lvl: seg.length,
          parent: seg.length > 1 ? seg.slice(0, -1).join('.') : null,
          children: [],
          name: '',
          count: 0,
          wbsRow: null
        };
        nodes.set(p, n);
      }
      return n;
    };
    for (const r of rows) {
      const p = pathKey(r.path);
      if (!p) continue;
      const seg = p.split('.'),
        full = !hasKind || r.kind === 'WBS';
      for (let i = 1; i <= seg.length; i++) {
        if (i === seg.length && !full) break;
        node(seg.slice(0, i).join('.'));
      }
      if (r.kind === 'WBS') {
        const n = node(p);
        if (!n.wbsRow) n.wbsRow = r;
      }
      {
        const n = nodes.get(p);
        if (n && r.wbsCode != null && (r.kind === 'WBS' || n.code == null)) n.code = r.wbsCode;
      }
    }
    for (const n of nodes.values()) {
      if (n.parent) {
        const pn = nodes.get(n.parent);
        if (pn) pn.children.push(n);
        else n.parent = null;
      }
    }
    for (const n of nodes.values()) n.children.sort((a, b) => pathCmp(a.path, b.path));
    // counts of activities (or all rows where no row type is mapped) in each branch, and a fallback name
    for (const r of rows) {
      if (hasKind && r.kind === 'WBS') continue;
      const p = pathKey(r.path);
      if (!p) continue;
      const seg = p.split('.');
      for (let i = 1; i <= seg.length; i++) {
        const n = nodes.get(seg.slice(0, i).join('.'));
        if (n) {
          n.count++;
          if (i === seg.length) {
            n.direct = true;
            if (!n.name && !n.wbsRow && r.group) n.name = r.group;
          }
        }
      }
    }
    const roots = [...nodes.values()].filter(n => !n.parent).sort((a, b) => pathCmp(a.path, b.path));
    const maxL = [...nodes.values()].reduce((m, n) => Math.max(m, n.lvl), 0);
    return { nodes, roots, hasKind, maxL, size: nodes.size };
  }
  /** Whether a WBS tree node has child elements or activities. */
  function nodeHasKids(n) {
    return n.children.length > 0 || !!n.direct;
  }
  /** Display name of a WBS tree node. */
  function nodeLabel(n) {
    return n.wbsRow ? dispName(n.wbsRow.name) : n.name;
  }
  /* the WBS code of a tree node, as recorded in the programme (the project node shows the project code); the outline position where no code is known */
  function nodeCode(n) {
    if (!n) return '';
    if (!n.parent) {
      const P = state.res && state.res.ab && state.res.ab.proj;
      return (n.wbsRow && n.wbsRow.id) || (P && P.code) || n.path;
    }
    return n.code || n.path;
  }
  /** WBS code of a WBS path, as recorded in the programme. */
  function wbsCodeOf(path) {
    const T = state.tree,
      n = T && T.nodes.get(path);
    return n ? nodeCode(n) : path;
  }
  /** Draws the WBS tree panel beside the chart (expand, collapse, select and tick elements). */
  function renderTree() {
    const T = state.tree,
      box = $('#wbsTree'),
      on = !!(T && T.size) && state.opts.tree !== false;
    box.hidden = !on;
    $('#btnTree').hidden = !(T && T.size);
    $('#btnTree').setAttribute('aria-pressed', on);
    $('#btnTree').classList.toggle('on', on);
    if (!on) return;
    const kidsCache = new Map(),
      kids = n => {
        if (!kidsCache.has(n.path)) kidsCache.set(n.path, nodeHasKids(n));
        return kidsCache.get(n.path);
      };
    const W = state.wsel,
      stM = new Map();
    const stOf = n => {
      if (stM.has(n.path)) return stM.get(n.path);
      let all = W.has(n.path),
        any = all;
      for (const c of n.children) {
        const x = stOf(c);
        all = all && x.all;
        any = any || x.any;
      }
      const r = { all, any };
      stM.set(n.path, r);
      return r;
    };
    const row = n => {
      const k = kids(n),
        col = state.collapsed.has(n.path),
        foc = state.focus === n.path,
        cs = stOf(n);
      let h =
        `<li><div class="wt-row${foc ? ' on' : ''}${col ? ' col' : ''}${W.size && !cs.any ? ' unsel' : ''}" style="--d:${n.lvl - 1}">` +
        `<input type="checkbox" class="wt-cb" data-wt-cb="${esc(n.path)}"${cs.all ? ' checked' : ''}${cs.any && !cs.all ? ' data-ind="1"' : ''} aria-label="Display WBS ${esc(nodeCode(n))}" title="${cs.all ? 'Untick to hide this WBS element and everything beneath it' : 'Tick to display this WBS element and everything beneath it'}">` +
        `<button type="button" class="wt-tw${k ? '' : ' leaf'}" data-wt-tw="${esc(n.path)}" aria-label="${col ? 'Expand' : 'Collapse'} ${esc(nodeCode(n))}" aria-expanded="${!col}">${col ? '▶' : '▼'}</button>` +
        `<button type="button" class="wt-lab" data-wt-f="${esc(n.path)}" title="${foc ? 'Show the whole programme' : 'Show only this WBS element'}"><span class="c">${esc(nodeCode(n))}</span><span class="n">${esc(nodeLabel(n) || '')}</span><span class="k">${n.count}</span></button></div>`;
      if (n.children.length && !col) h += `<ul>${n.children.map(row).join('')}</ul>`;
      return h + '</li>';
    };
    const list = $('#wtList'),
      st = list.scrollTop;
    list.innerHTML = `<ul>${T.roots.map(row).join('')}</ul>`;
    list.scrollTop = st;
    list.querySelectorAll('input[data-ind]').forEach(i => {
      i.indeterminate = true;
    });
    const sel = $('#wtLevel');
    if (sel.options.length !== T.maxL + 1) {
      let o = '<option value="0">All WBS levels</option>';
      for (let i = 1; i <= T.maxL; i++)
        o += `<option value="${i}">${i === 1 ? 'WBS level 1 only' : 'WBS levels 1 to ' + i}</option>`;
      sel.innerHTML = o;
    }
    if (state.opts.wtL > T.maxL) state.opts.wtL = 0;
    sel.value = String(state.opts.wtL || 0);
    $('#wtActs').checked = state.opts.acts !== false;
    const f = $('#wtFocus');
    const parts = [];
    if (state.focus) {
      const n = T.nodes.get(state.focus);
      parts.push(
        `Showing <b>${esc(wbsCodeOf(state.focus))}</b>${n && nodeLabel(n) ? ' ' + esc(nodeLabel(n)) : ''} only`
      );
    }
    if (W.size) {
      parts.push(`<b>${W.size}</b> of ${T.size} WBS elements ticked`);
    }
    if (parts.length) {
      f.hidden = false;
      f.innerHTML =
        parts.join(' · ') + ` <button type="button" class="btn small" id="wtClear">Show all</button>`;
    } else {
      f.hidden = true;
      f.innerHTML = '';
    }
  }
  /** Sets the collapsed WBS elements and re-renders. */
  function setCollapsed(next) {
    state.collapsed = next;
    const sc = $('#scroller'),
      t = sc.scrollTop;
    render();
    sc.scrollTop = t;
  }
  /** Collapses or expands one WBS element. */
  function toggleNode(p) {
    const n = new Set(state.collapsed);
    n.has(p) ? n.delete(p) : n.add(p);
    setCollapsed(n);
  }

  /* ========================================================================================================
   * 9. FILTER LISTS, SORTING AND GROUPING
   * --------------------------------------------------------------------------------------------------------
   * Fills the level and row type filters, describes the filters in force (for exports and the basis), sorts
   * rows in the chosen order and summarises groups of rows.
   * ====================================================================================================== */
  /** Whether a row matches one Find term (ID, name or WBS). */
  function matchTerm(r, raw) {
    const q = raw.toLowerCase().trim();
    if (r.id.toLowerCase().includes(q) || (r.name || '').toLowerCase().includes(q)) return true;
    const p = String(r.path || '')
      .trim()
      .split(/\s+/)[0]
      .toLowerCase();
    if (!p) return false;
    // an outline number (e.g. 1.2.1) matches that WBS node and everything beneath it
    if (/^[\d.]+$/.test(q)) {
      const t = q.replace(/\.+$/, '');
      return p === t || p.startsWith(t + '.');
    }
    return String(r.path).toLowerCase().includes(q);
  }
  /** Fills the WBS level filter with the levels present. */
  function fillLvl() {
    const sel = $('#opt-lvl'),
      o = state.opts;
    if (o.lvl > state.maxLvl) o.lvl = 0;
    let h = '<option value="0">All</option>';
    for (let i = 1; i <= state.maxLvl; i++) {
      const n = state.rows.filter(r => r.lvl === i).length;
      h += `<option value="${i}">Level ${i} (${n})</option>`;
    }
    sel.innerHTML = h;
    sel.value = String(o.lvl);
    const dis = !state.maxLvl;
    sel.disabled = dis;
    $('#opt-lvlmode').disabled = dis;
    sel.title = dis ? 'Map a WBS path column (outline numbering) to enable' : '';
  }
  /** Fills the row type filter with the activity types present. */
  function fillKind() {
    const sel = $('#opt-kind'),
      o = state.opts;
    const w = state.rows.filter(r => r.kind === 'WBS').length,
      a = state.rows.filter(r => r.kind === 'Act').length,
      u = state.rows.length - w - a;
    state.hasKind = w + a > 0;
    if (!state.hasKind) o.kind = 'all';
    let h = `<option value="all">All rows</option><option value="WBS">WBS components (${w})</option><option value="Act">Activities (${a})</option>`;
    for (const [k, lbl, fn] of KINDS) {
      const n = state.rows.filter(r => r.kind !== 'WBS' && fn(r.atype)).length;
      if (n) h += `<option value="${k}"> ${lbl} (${n})</option>`;
    }
    sel.innerHTML = h;
    if (!sel.querySelector(`option[value="${o.kind}"]`)) o.kind = 'all';
    sel.value = o.kind;
    sel.disabled = !state.hasKind;
    sel.title = state.hasKind
      ? u
        ? `${u} row${u > 1 ? 's have' : ' has'} no recognised row type and appear${u > 1 ? '' : 's'} only under "All rows"`
        : ''
      : 'Map a row type column (WBS / Act) to enable';
  }
  /** Describes the filters in force, for the exports and the basis of comparison. */
  function filterDesc() {
    const o = state.opts,
      p = [];
    if (o.kind === 'WBS') p.push('WBS components only');
    if (o.kind === 'Act') p.push('activities only');
    if (o.kind.startsWith('T:')) {
      const K = KINDS.find(x => x[0] === o.kind);
      if (K) p.push(K[1].toLowerCase() + ' only');
    }
    if (o.q) {
      const ts = parseQuery(o.q),
        pos = ts.filter(x => !x.neg).map(x => `"${x.t}"`),
        neg = ts.filter(x => x.neg).map(x => `"${x.t}"`);
      if (pos.length)
        p.push(
          `search: ${pos.length > 1 ? (o.qmode === 'all' ? 'all of ' : 'any of ') : ''}${pos.join(', ')}`
        );
      if (neg.length) p.push(`excluding ${neg.join(', ')}`);
    }
    if (o.qid) {
      const T = idTerms(o.qid),
        pos = T.filter(x => !x.neg).map(x => x.raw),
        neg = T.filter(x => x.neg).map(x => x.raw);
      if (pos.length) p.push(`Activity ID ${pos.length > 1 ? 'any of ' : ''}${pos.join(', ')}`);
      if (neg.length) p.push(`excluding Activity ID ${neg.join(', ')}`);
    }
    if (state.focus) p.push(`WBS ${wbsCodeOf(state.focus)} only`);
    if (state.wsel.size) {
      const T = state.tree,
        top = [...state.wsel]
          .filter(x => {
            const n = T && T.nodes.get(x);
            return !(n && n.parent && state.wsel.has(n.parent));
          })
          .sort(pathCmp)
          .map(wbsCodeOf);
      p.push(
        `selected WBS element${top.length === 1 ? '' : 's'} ${top.slice(0, 6).join(', ')}${top.length > 6 ? ` and ${top.length - 6} more` : ''}`
      );
    }
    if (state.collapsed.size)
      p.push(`${state.collapsed.size} WBS element${state.collapsed.size === 1 ? '' : 's'} collapsed`);
    if (o.wtL > 0)
      p.push(
        o.wtL === 1 ? 'WBS element rows at level 1 only' : `WBS element rows at levels 1 to ${o.wtL} only`
      );
    if (o.acts === false) p.push('activity rows hidden (WBS element rows only)');
    if (o.filter !== 'all') p.push($('#opt-filter').selectedOptions[0].textContent.toLowerCase());
    if (o.thr > 0) p.push(`finish variance of ${o.thr} or more`);
    if (o.lvl > 0) p.push(`WBS level ${o.lvlmode === 'le' ? '1 to ' + o.lvl : o.lvl}`);
    return p.join('; ');
  }
  const nz = (v, d) => (v == null ? d : v);
  const kr = r => (r.kind === 'WBS' ? 0 : 1);
  /** Compares two WBS paths in outline order. */
  function pathCmp(a, b) {
    if (!a && !b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    const x = String(a).split(/\s+/)[0].split('.'),
      y = String(b).split(/\s+/)[0].split('.');
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      const c = x[i].localeCompare(y[i], undefined, { numeric: true });
      if (c) return c;
    }
    return x.length - y.length;
  }
  /** Sort comparison function for the chosen order. */
  function sorter(k) {
    const idc = (a, b) => a.id.localeCompare(b.id, undefined, { numeric: true });
    switch (k) {
      case 'ord':
        return (a, b) => a.ord - b.ord;
      case 'id':
        return idc;
      case 'ab':
        return (a, b) => nz(a.bS, 1e9) - nz(b.bS, 1e9) || a.ord - b.ord;
      case 'dF':
        return (a, b) => nz(b.dF, -1e9) - nz(a.dF, -1e9) || a.ord - b.ord;
      case 'dS':
        return (a, b) => nz(b.dS, -1e9) - nz(a.dS, -1e9) || a.ord - b.ord;
      case 'dD':
        return (a, b) => nz(b.dD, -1e9) - nz(a.dD, -1e9) || a.ord - b.ord;
      case 'path':
        return (a, b) =>
          pathCmp(a.path, b.path) || kr(a) - kr(b) || nz(a.aS, 1e9) - nz(b.aS, 1e9) || a.ord - b.ord;
      default:
        return (a, b) =>
          nz(a.aS, 1e9) - nz(b.aS, 1e9) || kr(a) - kr(b) || nz(b.aF, -1e9) - nz(a.aF, -1e9) || a.ord - b.ord;
    }
  }
  /** Earliest of a list of dates, ignoring blanks. */
  function minOf(a) {
    let m = null;
    for (const v of a) if (v != null && (m == null || v < m)) m = v;
    return m;
  }
  /** Latest of a list of dates, ignoring blanks. */
  function maxOf(a) {
    let m = null;
    for (const v of a) if (v != null && (m == null || v > m)) m = v;
    return m;
  }
  /** Summary dates and variances for a group of rows. */
  function groupSummary(name, rs) {
    const g = {
      name,
      rows: rs,
      aS: minOf(rs.map(r => r.aS)),
      aF: maxOf(rs.map(r => r.aF)),
      bS: minOf(rs.map(r => r.bS)),
      bF: maxOf(rs.map(r => r.bF))
    };
    const allDone = rs.every(r => r.state === 'done');
    g.dS = diff(g.aS, g.bS);
    g.dF = allDone ? diff(g.aF, g.bF) : null;
    g.apDur = dur(g.aS, g.aF);
    g.abDur = allDone ? dur(g.bS, g.bF) : null;
    g.dD = allDone && g.aS != null && g.bS != null ? dur(g.bS, g.bF) - dur(g.aS, g.aF) : null;
    g.fc = rs.some(r => r.fc);
    return g;
  }

  /* ========================================================================================================
   * 10. CHART DRAWING: COLOURS, COLUMNS AND TEXT
   * --------------------------------------------------------------------------------------------------------
   * Reads the colours into C for drawing, defines the table columns either side of the timeline (with user
   * widths and resizing), row backgrounds and tints, and text measuring, wrapping and fitting.
   * ====================================================================================================== */
  let C = {};
  /** Applies the user’s chosen colours to the page’s CSS variables. */
  function applyColours() {
    const st = document.documentElement.style;
    for (const [k, v] of Object.entries(COLKEYS)) {
      if (state.colours[k]) st.setProperty(v, state.colours[k]);
      else st.removeProperty(v);
    }
  }
  /** Reads the current colours (CSS variables) into C, for drawing the SVG charts. */
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    for (const k of [
      'accent',
      'paper',
      'surface',
      'ink',
      'muted',
      'rule',
      'rule-soft',
      'planned',
      'planned-tint',
      'built',
      'late',
      'early',
      'band',
      'weekend',
      'summary',
      'logic',
      'dd',
      'crit',
      'fcst',
      'lvl1',
      'lvl2',
      'lvl3',
      'lvl4',
      'lvl5',
      'lvl1i',
      'lvl2i',
      'lvl3i',
      'lvl4i',
      'lvl5i'
    ])
      C[k] = cs.getPropertyValue('--' + k).trim();
    const map = {
      fcst: 'fcst',
      crit: 'crit',
      dd: 'dd',
      planned: 'planned',
      plannedFill: 'planned-tint',
      built: 'built',
      late: 'late',
      early: 'early',
      summary: 'summary',
      logic: 'logic',
      lvl1: 'lvl1',
      lvl2: 'lvl2',
      lvl3: 'lvl3',
      lvl4: 'lvl4',
      lvl5: 'lvl5',
      lvl1i: 'lvl1i',
      lvl2i: 'lvl2i',
      lvl3i: 'lvl3i',
      lvl4i: 'lvl4i',
      lvl5i: 'lvl5i'
    };
    for (const [k, t] of Object.entries(map)) {
      const el = $('#col-' + k);
      if (el && /^#[0-9a-f]{6}$/i.test(C[t])) el.value = C[t];
    }
    const ps = $('#colPreset');
    if (ps) ps.value = state.preset || (Object.keys(state.colours).length ? 'custom' : '');
  }
  const LCOLS = [
    { k: 'aS', w: 78, label: 'AP START', d: 1 },
    { k: 'aF', w: 78, label: 'AP FINISH', d: 1 },
    { k: 'bS', w: 78, label: 'AB START', d: 1 },
    { k: 'bF', w: 78, label: 'AB FINISH', d: 1 }
  ];
  const RCOLS = [
    { k: 'apDur', w: 60, label: 'AP DUR', n: 1, plain: 1, g: 'd' },
    { k: 'abDur', w: 60, label: 'AB DUR', n: 1, plain: 1, g: 'd' },
    { k: 'dS', w: 58, label: 'Δ START', n: 1, g: 'v' },
    { k: 'dF', w: 62, label: 'Δ FINISH', n: 1, g: 'v' },
    { k: 'dD', w: 56, label: 'Δ DUR', n: 1, g: 'v' }
  ];
  // report exports: widen a column to its heading as printed (bold, letter-spaced, at the report minimum size)
  function fitHead(c) {
    if (c.k === 'name') return c;
    const need = Math.ceil(tw(c.label, '600 ' + MINF + 'px ' + RFONT) + c.label.length * 0.6 + 16);
    return need > c.w ? { ...c, w: need } : c;
  }
  /** The left-hand table columns (ID, name, dates) to show, with their widths. */
  function cols() {
    const o = state.opts;
    const f = o.first || 'id',
      c = [];
    const RP = state.exporting ? state._rp : null;
    if (f !== 'none')
      c.push({
        k: f,
        w: state.idW || 92,
        label: f === 'path' ? 'WBS PATH' : RP ? 'ID' : 'ACTIVITY ID',
        min: 50,
        first: 1
      });
    c.push({
      k: 'name',
      w: RP ? Math.round(RP.V0 * ({ 200: 0.24, 280: 0.3, 380: 0.38 }[+o.namew] || 0.3)) : +o.namew || 280,
      label: RP ? 'NAME' : 'ACTIVITY NAME',
      min: 90
    });
    const on = new Set(o.cols);
    let first = true;
    for (const d of LCOLS)
      if (on.has(d.k)) {
        const lb = state.single ? d.label.replace(/^AB /, '') : d.label;
        c.push({
          ...d,
          label: lb,
          ...(RP ? { w: 66, label: lb.replace('START', 'ST').replace('FINISH', 'FIN') } : {}),
          min: 64,
          div: first ? 1 : 0
        });
        first = false;
      }
    return RP ? c.map(fitHead) : c.map(applyW);
  }
  /** Applies a user-set width to a column. */
  function applyW(c) {
    const w = state.colW[c.k];
    return w ? { ...c, w: Math.max(c.min || 40, w), user: 1 } : c;
  }
  /** Saves the user-set column widths. */
  function saveColW() {
    store.set('xerab-colw', state.colW);
  }
  /** Adds the drag handles for resizing table columns. */
  function rzHandles(host, cs, x0) {
    let x = x0;
    for (const c of cs) {
      x += c.w;
      const h = document.createElement('div');
      h.className = 'rz' + (c.user ? ' set' : '');
      h.style.left = x - 5 + 'px';
      h.dataset.k = c.k;
      h.dataset.w = c.w;
      h.dataset.min = c.min || 40;
      h.title =
        'Drag to resize the ' + c.label.toLowerCase().replace('δ', 'Δ') + ' column. Double-click to reset.';
      h.setAttribute('role', 'separator');
      h.setAttribute('aria-orientation', 'vertical');
      h.setAttribute('aria-label', 'Resize ' + c.label + ' column');
      h.tabIndex = 0;
      host.appendChild(h);
    }
  }
  /** The right-hand columns (durations and variances) to show, with their widths. */
  function rcols() {
    const o = state.opts,
      c = [];
    const on = new Set(o.cols);
    let prevG = null;
    const RP = state.exporting ? state._rp : null,
      RL = { apDur: ['AP DUR', 46], abDur: ['AB DUR', 46], dS: ['ΔS', 36], dF: ['ΔF', 36], dD: ['ΔD', 36] };
    for (const d of RCOLS)
      if (on.has(d.k)) {
        const sl = state.single && d.k === 'abDur';
        c.push({
          ...d,
          ...(sl ? { label: 'DURATION', w: 72 } : {}),
          ...(RP ? { label: sl ? 'DUR' : RL[d.k][0], w: RL[d.k][1] } : {}),
          min: 40,
          div: prevG != null && prevG !== d.g ? 1 : 0
        });
        prevG = d.g;
      }
    return RP ? c.map(fitHead) : c.map(applyW);
  }
  /** Colour key of a row’s WBS level band (lvl1 to lvl5), or null for activities. */
  function lvlKey(it) {
    if (it.t === 'g') return 'lvl1';
    return it.r.kind === 'WBS' ? 'lvl' + Math.min(5, Math.max(1, it.r.lvl || 1)) : null;
  }
  /** Text colour of a row (on WBS bands). */
  function rowInk(it) {
    const k = lvlKey(it);
    return k ? C[k + 'i'] : C.ink;
  }
  /** Mixes two colours (t = share of the first). */
  function mix(a, b, t) {
    const h = v => {
      v = String(v).trim();
      if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(c => c + c).join('');
      const m = v.match(/^#([0-9a-f]{6})$/i);
      return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null;
    };
    const x = h(a),
      y = h(b);
    if (!x || !y) return a;
    return (
      '#' +
      x
        .map((c, i) =>
          Math.round(c * t + y[i] * (1 - t))
            .toString(16)
            .padStart(2, '0')
        )
        .join('')
    );
  }
  const MMTINT = '#7a5af8',
    OVCOL = '#d97706',
    CACOL = '#0d9488';
  const VALCOL = '#15803d';
  /** Background tint of rows that are manually matched, custom, overridden or validated. */
  function mmTint(it) {
    return it && it.t === 'a' && it.r && it.r.ovVal
      ? mix(VALCOL, C.surface, 0.1)
      : it && it.t === 'a' && it.r && it.r.custom
        ? mix(CACOL, C.surface, 0.1)
        : it && it.t === 'a' && it.r && it.r.match === 'manual'
          ? mix(MMTINT, C.surface, 0.09)
          : null;
  }
  /** Background of a row in the timeline area. */
  function timeFill(it) {
    const k = lvlKey(it),
      m = state.opts.band;
    if (!k) {
      const t = mmTint(it);
      if (t) return t;
    }
    if (!k || m === 'none') return C.surface;
    return m === 'full' ? C[k] : mix(C[k], C.surface, 0.22);
  }
  /** Background of a row in the table area. */
  function rowFill(it) {
    const k = lvlKey(it);
    if (k) return C[k];
    {
      const t = mmTint(it);
      if (t) return t;
    }
    return C.surface;
  }
  /** Truncates text to fit a width (approximate, by character count). */
  function trunc(s, w, px) {
    const max = Math.floor((w - 12) / px);
    s = String(s || '');
    return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s;
  }
  const mctx = document.createElement('canvas').getContext('2d');
  /** Width of text in pixels in a given font (measured on a canvas). */
  function tw(s, font) {
    mctx.font = font;
    return mctx.measureText(s).width;
  }
  /** Wraps text to lines that fit a width. */
  function wrapText(t, w, font) {
    mctx.font = font;
    t = String(t || '').trim();
    if (!t) return [''];
    const fits = s => mctx.measureText(s).width <= w;
    const lines = [];
    let cur = '';
    for (let wd of t.split(/\s+/)) {
      const test = cur ? cur + ' ' + wd : wd;
      if (fits(test)) {
        cur = test;
        continue;
      }
      if (cur) lines.push(cur);
      while (!fits(wd) && wd.length > 2) {
        let k = wd.length - 1;
        while (k > 1 && !fits(wd.slice(0, k) + '-')) k--;
        lines.push(wd.slice(0, k) + '-');
        wd = wd.slice(k);
      }
      cur = wd;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  /** Shortens text with an ellipsis to fit a width. */
  function fitText(t, w, font) {
    mctx.font = font;
    t = String(t || '');
    if (mctx.measureText(t).width <= w) return t;
    let lo = 0,
      hi = t.length;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (mctx.measureText(t.slice(0, m) + '…').width <= w) lo = m;
      else hi = m - 1;
    }
    return t.slice(0, lo) + '…';
  }

  /* ========================================================================================================
   * 11. CHART DRAWING: TIMESCALE, TICK BOXES AND LOGIC TRACE
   * --------------------------------------------------------------------------------------------------------
   * The timescale zoom and heading tiers, the delay (S/F) and export tick boxes drawn on each row,
   * relationship lags, and computeTrail, which traces the logic (predecessors, successors or longest path)
   * from the selected activities.
   * ====================================================================================================== */
  /** Pixels per day from the timescale slider position. */
  function ppdFromSlider(v) {
    return 0.3 * Math.pow(80, v / 100);
  }
  /** Timescale slider position from pixels per day. */
  function sliderFromPpd(p) {
    return Math.round((100 * Math.log(p / 0.3)) / Math.log(80));
  }

  /** The timescale heading tiers (years, quarters, months, weeks, days) for the zoom level. */
  function timeTiers(t0, t1, ppd) {
    const top = [],
      bot = [];
    const months = [],
      years = [];
    let [y, m] = ymd(t0);
    for (;;) {
      const a = Math.round(Date.UTC(y, m, 1) / 864e5),
        b = Math.round(Date.UTC(y, m + 1, 1) / 864e5);
      months.push({ a: Math.max(a, t0), b: Math.min(b, t1), y, m });
      if (b >= t1) break;
      m++;
      if (m > 11) {
        m = 0;
        y++;
      }
    }
    for (let yy = ymd(t0)[0]; yy <= ymd(t1)[0]; yy++) {
      const a = Math.round(Date.UTC(yy, 0, 1) / 864e5),
        b = Math.round(Date.UTC(yy + 1, 0, 1) / 864e5);
      years.push({ a: Math.max(a, t0), b: Math.min(b, t1), lab: String(yy) });
    }
    const mlab = o => ({ a: o.a, b: o.b, lab: MON[o.m] + '-' + String(o.y).slice(2), s: MON[o.m] });
    if (ppd >= 14) {
      months.forEach(o => top.push(mlab(o)));
      for (let d = t0; d < t1; d++) {
        const dd = ymd(d)[2];
        bot.push({ a: d, b: d + 1, lab: String(dd), s: String(dd), we: !isWd(d) });
      }
    } else if (ppd >= 3.2) {
      months.forEach(o => top.push(mlab(o)));
      let d = t0;
      while (dow(d) !== 1) d++;
      if (d > t0) bot.push({ a: t0, b: d, lab: '', s: '' });
      for (; d < t1; d += 7)
        bot.push({ a: d, b: Math.min(d + 7, t1), lab: String(ymd(d)[2]), s: String(ymd(d)[2]) });
    } else if (ppd >= 0.7) {
      years.forEach(o => top.push({ a: o.a, b: o.b, lab: o.lab, s: o.lab }));
      months.forEach(o => bot.push({ a: o.a, b: o.b, lab: MON[o.m], s: MON[o.m][0] }));
    } else {
      years.forEach(o => top.push({ a: o.a, b: o.b, lab: o.lab, s: o.lab }));
      let [yy, mm] = ymd(t0);
      mm = Math.floor(mm / 3) * 3;
      for (;;) {
        const a = Math.round(Date.UTC(yy, mm, 1) / 864e5),
          b = Math.round(Date.UTC(yy, mm + 3, 1) / 864e5);
        bot.push({ a: Math.max(a, t0), b: Math.min(b, t1), lab: 'Q' + (mm / 3 + 1), s: 'Q' + (mm / 3 + 1) });
        if (b >= t1) break;
        mm += 3;
        if (mm > 11) {
          mm = 0;
          yy++;
        }
      }
    }
    return { top, bot };
  }

  /** Which delays (start, finish) of a row are ticked for the delay curve. */
  function dSel(k) {
    return { s: !!(state.dS && state.dS.has(k)), f: !(state.dFoff && state.dFoff.has(k)) };
  }
  /** Ticks or unticks a row’s start or finish delay for the delay curve. */
  function dsToggle(k, kind, on) {
    const S = state.dS || (state.dS = new Set()),
      F = state.dFoff || (state.dFoff = new Set());
    if (kind === 's') {
      on ? S.add(k) : S.delete(k);
    } else {
      on ? F.delete(k) : F.add(k);
    }
  }
  /** SVG for a delay (S/F) tick box on the chart. */
  function dbox(x, cy, st, id, title, small) {
    const sz = small ? 11 : 12,
      y = cy - sz / 2,
      on = st === 1,
      mix = st === 2,
      c = C.late;
    return (
      `<g data-ds="${id}"><title>${title}</title><rect x="${x - 3}" y="${cy - 11}" width="${sz + 6}" height="22" fill="transparent"/>` +
      `<rect x="${x}" y="${y}" width="${sz}" height="${sz}" rx="2" fill="${on || mix ? c : C.surface}" stroke="${on || mix ? c : C.muted}" stroke-width="1.1"/>` +
      (on
        ? `<path d="M${x + 2.6} ${y + sz * 0.52}l2.3 2.3l4.2 -4.9" fill="none" stroke="${C.surface}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
        : '') +
      (mix
        ? `<path d="M${x + 2.8} ${y + sz / 2}h${sz - 5.6}" stroke="${C.surface}" stroke-width="1.7" stroke-linecap="round"/>`
        : '') +
      `</g>`
    );
  }
  /** SVG for an export tick box on the chart. */
  function cbox(x, cy, st, key, title) {
    const y = cy - 6.5,
      on = st === 1,
      mix = st === 2;
    return (
      `<g data-cb="${key}"><title>${title}</title><rect x="0" y="${cy - 13}" width="${x * 2 + 13}" height="26" fill="transparent"/>` +
      `<rect x="${x}" y="${y}" width="13" height="13" rx="2.5" fill="${on || mix ? C.accent : C.surface}" stroke="${on || mix ? C.accent : C.muted}" stroke-width="1.2"/>` +
      (on
        ? `<path d="M${x + 3} ${y + 6.8}l2.6 2.6l4.6 -5.4" fill="none" stroke="${C.surface}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
        : '') +
      (mix
        ? `<path d="M${x + 3.2} ${y + 6.5}h6.6" stroke="${C.surface}" stroke-width="1.8" stroke-linecap="round"/>`
        : '') +
      `</g>`
    );
  }
  /** A relationship lag in days (from hours). */
  function lagDays(lag, wd) {
    if (!lag) return 0;
    const m = String(lag).match(/([+-]?)\s*(\d+(?:\.\d+)?)\s*([a-z]*)/i);
    if (!m) return 0;
    let v = +m[2] * (m[1] === '-' ? -1 : 1);
    const u = m[3].toLowerCase();
    if (/^(w|wk|wks|week|weeks)$/.test(u)) v *= wd ? 5 : 7;
    else if (/^(h|hr|hrs|hour|hours)$/.test(u)) v /= 8;
    else if (/^(mo|mon|mons|month|months)$/.test(u)) v *= wd ? 21.67 : 30.44;
    return v;
  }
  /**
   * Traces the logic from the selected activities (predecessors, successors or the longest path) for the
   * logic trace view.
   */
  function computeTrail(o) {
    const side = o.logic === 'ap' ? 'ap' : o.logic === 'ab' ? 'ab' : null,
      scope = o.logicScope || 'all';
    if (!side || scope === 'all' || !state.links) return null;
    const links = state.links[side];
    const sel = new Set(state.rows.filter(r => state.sel.has(r.id)).map(r => r.key));
    const T = {
      scope,
      side,
      sel,
      nodes: new Set(sel),
      allow: () => false,
      alts: [],
      altNodes: new Set(),
      altAt: new Map()
    };
    const addAlt = (at, alt, dir, chosen) => {
      if (T.alts.some(a => a.at === at && a.alt === alt)) return;
      const a = { at, alt, dir, chosen };
      T.alts.push(a);
      T.altNodes.add(alt);
      (T.altAt.get(chosen) || T.altAt.set(chosen, []).get(chosen)).push(a);
    };
    if (!sel.size) return T;
    if (scope === 'direct') {
      for (const l of links)
        if (sel.has(l.f) || sel.has(l.t)) {
          T.nodes.add(l.f);
          T.nodes.add(l.t);
        }
      T.allow = l => sel.has(l.f) || sel.has(l.t);
      return T;
    }
    const outA = new Map(),
      inA = new Map(),
      push = (m, k, v) => {
        (m.get(k) || m.set(k, []).get(k)).push(v);
      };
    for (const l of links) {
      push(outA, l.f, l.t);
      push(inA, l.t, l.f);
    }
    if (scope === 'long') {
      // longest path by duration: from an activity without predecessors, through each selected activity, to an activity without successors
      const shown = new Set(state.rows.map(r => r.key)),
        dateOf = new Map(state.rows.map(r => [r.key, side === 'ap' ? r.aS : r.bS]));
      const order = (a, b) =>
        shown.has(b) - shown.has(a) ||
        nz(dateOf.get(a), 1e9) - nz(dateOf.get(b), 1e9) ||
        String(a).localeCompare(String(b));
      const nd = ndOf(side),
        wd = o.basis !== 'cal';
      const D = k => {
        const d = nd.get(k);
        if (!d || d.s == null || d.f == null) return 0;
        CUR = d.cal || null;
        const v = Math.max(0, dur(d.s, d.f));
        CUR = null;
        return v;
      };
      const lagOf = new Map(links.map(l => [l.f + '\u0000' + l.t, lagDays(l.lag, wd)]));
      const LG = (a, b) => lagOf.get(a + '\u0000' + b) || 0;
      const longest = (adj, dirIn) => {
        const len = new Map(),
          par = new Map(),
          stack = new Set();
        const f = n => {
          if (len.has(n)) return len.get(n);
          stack.add(n);
          let best = -Infinity,
            bp = null;
          for (const m of adj.get(n) || []) {
            if (stack.has(m)) continue;
            const v = f(m) + (dirIn ? LG(m, n) : LG(n, m));
            if (v > best || (v === best && bp != null && order(m, bp) < 0)) {
              best = v;
              bp = m;
            }
          }
          stack.delete(n);
          const r = (bp == null ? 0 : best) + D(n);
          len.set(n, r);
          par.set(n, bp);
          return r;
        };
        return { f, par };
      };
      const UP = longest(inA, true),
        DN = longest(outA, false);
      const edges = new Set();
      T.paths = [];
      T.lengths = [];
      for (const k of sel) {
        const total = UP.f(k) + DN.f(k) - D(k);
        const up = [];
        for (let c = k; c != null; c = UP.par.get(c)) up.unshift(c);
        const down = [];
        for (let c = DN.par.get(k); c != null; c = DN.par.get(c)) down.push(c);
        const path = [...up, ...down];
        for (let j = 0; j < path.length; j++) {
          T.nodes.add(path[j]);
          if (j) edges.add(path[j - 1] + '\u0000' + path[j]);
        }
        T.paths.push(path);
        T.lengths.push(Math.round(total * 10) / 10);
        const onP = new Set(path),
          EPS = 1e-6;
        for (const c of up) {
          const bp = UP.par.get(c);
          if (bp == null) continue;
          const best = UP.f(bp) + LG(bp, c);
          for (const m of inA.get(c) || [])
            if (m !== bp && !onP.has(m) && Math.abs(UP.f(m) + LG(m, c) - best) < EPS)
              addAlt(c, m, 'pred', bp);
        }
        for (const c of [k, ...down]) {
          const bn = DN.par.get(c);
          if (bn == null) continue;
          const best = DN.f(bn) + LG(c, bn);
          for (const m of outA.get(c) || [])
            if (m !== bn && !onP.has(m) && Math.abs(DN.f(m) + LG(c, m) - best) < EPS)
              addAlt(c, m, 'succ', bn);
        }
      }
      T.allow = l => edges.has(l.f + '\u0000' + l.t);
      T.back = k => {
        UP.f(k);
        const up = [];
        for (let c = k; c != null; c = UP.par.get(c)) up.unshift(c);
        return up;
      };
      T.inA = inA;
      return T;
    }
    if (scope === 'float') {
      // lowest total float chain: from each selected activity, step to the predecessor (and successor) with the lowest recorded total float
      const nd = ndOf(side),
        wd = o.basis !== 'cal';
      const TF = k => {
        const d = nd.get(k);
        return d && d.tf != null && isFinite(d.tf) ? d.tf : null;
      };
      const rank = k => {
        const v = TF(k);
        return v == null ? Infinity : v;
      };
      const linkOf = new Map(links.map(l => [l.f + '\u0000' + l.t, l]));
      // date at which a predecessor link bears on its successor (later = more driving); successor link date (earlier = more driven)
      const pDate = (p, k) => {
        const l = linkOf.get(p + '\u0000' + k),
          d = nd.get(p);
        if (!d) return -1e9;
        const lag = lagDays(l && l.lag, wd);
        const ty = (l && l.type) || 'FS';
        const base = /^S/.test(ty) ? (d.s ?? d.f) : (d.f ?? d.s);
        return base == null ? -1e9 : base + lag;
      };
      const sDate = (k, n) => {
        const d = nd.get(n);
        if (!d) return 1e9;
        const v = d.s ?? d.f;
        return v == null ? 1e9 : v;
      };
      const pick = (cands, cmp) => cands.slice().sort(cmp)[0];
      const edges = new Set();
      T.paths = [];
      T.floats = [];
      for (const k of sel) {
        const fTie = [];
        const up = [k],
          seenU = new Set([k]);
        for (let c = k; ;) {
          const ps = (inA.get(c) || []).filter(p => !seenU.has(p));
          if (!ps.length) break;
          const n = pick(
            ps,
            (a, b) => rank(a) - rank(b) || pDate(b, c) - pDate(a, c) || String(a).localeCompare(String(b))
          );
          if (isFinite(rank(n)))
            for (const m of ps) if (m !== n && rank(m) === rank(n)) fTie.push([c, m, 'pred', n]);
          up.unshift(n);
          seenU.add(n);
          c = n;
        }
        const down = [],
          seenD = new Set([k, ...up]);
        for (let c = k; ;) {
          const ss = (outA.get(c) || []).filter(n => !seenD.has(n));
          if (!ss.length) break;
          const n = pick(
            ss,
            (a, b) => rank(a) - rank(b) || sDate(c, a) - sDate(c, b) || String(a).localeCompare(String(b))
          );
          if (isFinite(rank(n)))
            for (const m of ss) if (m !== n && rank(m) === rank(n)) fTie.push([c, m, 'succ', n]);
          down.push(n);
          seenD.add(n);
          c = n;
        }
        const path = [...up, ...down];
        for (let j = 0; j < path.length; j++) {
          T.nodes.add(path[j]);
          if (j) edges.add(path[j - 1] + '\u0000' + path[j]);
        }
        const fl = path.map(TF).filter(v => v != null);
        T.paths.push(path);
        T.floats.push({
          sel: TF(k),
          min: fl.length ? Math.min(...fl) : null,
          max: fl.length ? Math.max(...fl) : null,
          none: path.length - fl.length
        });
        {
          const onP = new Set(path);
          for (const [c, m, dir, ch] of fTie) if (!onP.has(m)) addAlt(c, m, dir, ch);
        }
      }
      T.allow = l => edges.has(l.f + '\u0000' + l.t);
      T.back = k => {
        const up = [k],
          seen = new Set([k]);
        for (let c = k; ;) {
          const ps = (inA.get(c) || []).filter(p => !seen.has(p));
          if (!ps.length) break;
          const n = pick(
            ps,
            (a, b) => rank(a) - rank(b) || pDate(b, c) - pDate(a, c) || String(a).localeCompare(String(b))
          );
          up.unshift(n);
          seen.add(n);
          c = n;
        }
        return up;
      };
      T.inA = inA;
      return T;
    }
    if (scope === 'path') {
      // fewest-link chain from a start activity (no predecessors), through each selected activity, to an end activity (no successors)
      const shown = new Set(state.rows.map(r => r.key)),
        dateOf = new Map(state.rows.map(r => [r.key, side === 'ap' ? r.aS : r.bS]));
      const order = (a, b) =>
        shown.has(b) - shown.has(a) ||
        nz(dateOf.get(a), 1e9) - nz(dateOf.get(b), 1e9) ||
        String(a).localeCompare(String(b));
      const bfs = (start, adj) => {
        const par = new Map([[start, null]]),
          q = [start];
        while (q.length) {
          const k = q.shift(),
            nb = (adj.get(k) || []).slice().sort(order);
          if (k !== start && !nb.length) {
            const p = [];
            for (let c = k; c != null; c = par.get(c)) p.push(c);
            return p.reverse();
          }
          for (const n of nb)
            if (!par.has(n)) {
              par.set(n, k);
              q.push(n);
            }
        }
        return [start];
      };
      const edges = new Set();
      T.paths = [];
      for (const k of sel) {
        const up = (inA.get(k) || []).length ? bfs(k, inA).reverse() : [k]; // start … k
        const down = (outA.get(k) || []).length ? bfs(k, outA) : [k]; // k … end
        const path = [...up, ...down.slice(1)];
        for (let j = 0; j < path.length; j++) {
          T.nodes.add(path[j]);
          if (j) edges.add(path[j - 1] + '\u0000' + path[j]);
        }
        T.paths.push(path);
      }
      T.allow = l => edges.has(l.f + '\u0000' + l.t);
      T.back = k => ((inA.get(k) || []).length ? bfs(k, inA).reverse() : [k]);
      T.inA = inA;
      return T;
    }
    const walk = adj => {
      const seen = new Set(sel),
        q = [...sel];
      while (q.length) {
        const k = q.pop();
        for (const n of adj.get(k) || [])
          if (!seen.has(n)) {
            seen.add(n);
            q.push(n);
          }
      }
      return seen;
    };
    const down = scope === 'trail' || scope === 'succ' ? walk(outA) : new Set(),
      up = scope === 'trail' || scope === 'pred' ? walk(inA) : new Set();
    for (const k of down) T.nodes.add(k);
    for (const k of up) T.nodes.add(k);
    T.allow = l => (down.has(l.f) && down.has(l.t)) || (up.has(l.f) && up.has(l.t));
    return T;
  }
  const ALT = '#c77c00';
  /** Activity ID of a row key. */
  function idOfKey(k) {
    const x = state.rows.find(q => q.key === k);
    return x ? x.abId || x.id : k;
  }
  /** Switches the interface between comparing two programmes and showing one. */
  function applySingleUI() {
    const S = !!state.single,
      o = state.opts;
    document.body.classList.toggle('single', S);
    if (S && state.page === 'curve') showPage('gantt', true);
    document.querySelectorAll('[data-single-label]').forEach(el => {
      if (!el.dataset.cmpLabel) el.dataset.cmpLabel = el.textContent;
      el.textContent = S ? el.dataset.singleLabel : el.dataset.cmpLabel;
    });
    document.querySelectorAll('option.cmp-only').forEach(op => {
      op.hidden = S;
      op.disabled = S;
    });
    if (S) {
      if (o.logic === 'ap') {
        o.logic = 'ab';
        $('#opt-logic').value = 'ab';
      }
      if (o.crit === 'ap' || o.crit === 'both') {
        o.crit = 'ab';
        $('#opt-crit').value = 'ab';
      }
      if (o.filter && !['all', 'open', 'crit'].includes(o.filter)) {
        o.filter = 'all';
        $('#opt-filter').value = 'all';
      }
      if (['dF', 'dS', 'dD', 'ab'].includes(o.sort)) {
        o.sort = 'ap';
        $('#opt-sort').value = 'ap';
      }
      if (o.curve) {
        o.curve = false;
        $('#opt-curve').checked = false;
      }
      if (o.abonly) {
        o.abonly = false;
        $('#opt-abonly').checked = false;
      }
      if (o.aponly) {
        o.aponly = false;
        $('#opt-aponly').checked = false;
      }
      if (o.thr) {
        o.thr = 0;
        $('#opt-thr').value = 0;
      }
      const want = ['bS', 'bF', 'abDur'];
      if (!state._colsCmp) state._colsCmp = (o.cols || []).slice();
      o.cols = (o.cols || []).filter(k => want.includes(k));
      if (!o.cols.length) o.cols = ['abDur'];
      if (typeof syncCols === 'function') syncCols();
      $('#rel-side').value = 'ab';
    } else if (state._colsCmp) {
      o.cols = state._colsCmp;
      state._colsCmp = null;
      if (typeof syncCols === 'function') syncCols();
    }
    const h = $('header h1') || document.querySelector('h1');
  }

  /* ========================================================================================================
   * 12. MAIN RENDER: THE COMPARATIVE GANTT CHART
   * --------------------------------------------------------------------------------------------------------
   * render() draws the whole chart as SVG (table, bars, logic links, headings and legend) and refreshes the
   * summary, status bar and dependent views. It is called after almost every change.
   * ====================================================================================================== */
  /* status bar under the title: the programmes loaded and their data dates */
  function renderStatus() {
    const b = $('#statusBar');
    if (!b) return;
    const R = state.res;
    if (!R) {
      b.hidden = true;
      return;
    }
    const one = (sd, lab, sw) => {
      const r = R[sd];
      if (!r) return '';
      const P = r.proj || {},
        fn = (state.src && state.src[sd] && state.src[sd].fileName) || '';
      return `<span class="si" title="${esc([lab, P.code, P.name, fn].filter(Boolean).join(' · '))}"><span class="sw" style="background:${sw}"></span><b>${lab}</b>${P.code ? `<span>${esc(P.code)}</span>` : ''}<span>data date</span><span class="dd">${r.dd != null ? fD(r.dd) : '—'}</span>${fn ? `<span class="fn">${esc(fn)}</span>` : ''}</span>`;
    };
    const gap = !state.single && R.ap.dd != null && R.ab.dd != null ? R.ab.dd - R.ap.dd : null;
    const sig = JSON.stringify([
      state.single,
      state.example,
      R.ap.dd,
      R.ab && R.ab.dd,
      R.ap.proj && R.ap.proj.code,
      R.ab && R.ab.proj && R.ab.proj.code,
      state.src && state.src.ap && state.src.ap.fileName,
      state.src && state.src.ab && state.src.ab.fileName,
      C.planned,
      C.built
    ]);
    if (b.dataset.sig === sig && !b.hidden) return;
    b.dataset.sig = sig;
    $('#statusIn').innerHTML =
      (state.single
        ? one('ab', 'Programme', C.built)
        : one('ap', 'As-planned', C.planned) + one('ab', 'As-built', C.built)) +
      (gap != null
        ? `<span class="si" title="Time between the two data dates"><span>between data dates</span><span class="dd">${gap} d</span></span>`
        : '') +
      (state.example ? '<span class="si ex">example data</span>' : '');
    b.hidden = false;
  }
  /**
   * Draws the comparative Gantt chart: rows, bars, logic links, headings, legend and summary, and refreshes
   * the dependent views.
   */
  function render() {
    applySingleUI();
    renderStatus();
    if (!state.exporting) wfSoon();
    if (!state.inGuard && !state.exporting) state.rpadExtra = 0; // label margin is re-measured for what is drawn now
    applyColours();
    readColors();
    if (!state.exporting) renderStatus();
    const o = state.opts,
      U = unit();
    state.rows.forEach(calcRow);
    const EX = !!state.exporting,
      DSW = EX || state.single ? 0 : 36,
      CBW = EX ? 0 : 26 + DSW,
      RP = EX ? state._rp : null,
      CS = critShow();
    ROW = RP ? 22 : 30;
    LH = RP ? 13.5 : 15;
    NAMEFONT = RP ? '12px ' + RFONT : SCRFONTS[0];
    GFONT = RP ? '700 12px ' + RFONT : SCRFONTS[1];
    if (!EX) {
      renderSummary();
      renderLower();
      renderTree();
      {
        const M = $('#mirror'),
          on = !!o.mirror && !state.single && !!state.res;
        M.style.setProperty('--mirw', Math.max(12, Math.min(60, +o.mirW || 25)) + '%');
        if (M.hidden !== !on) M.hidden = !on;
      }
    }
    const grid = $('#grid');
    const trail = computeTrail(o);
    state.trail = trail;
    const X0 = 8 + CBW + (trail && trail.alts && trail.alts.length ? 12 : 0);
    let list = state.rows.filter(passes);
    if (trail && o.trailOnly && trail.sel.size)
      list = list.filter(r => trail.nodes.has(r.key) || trail.altNodes.has(r.key));
    list.sort(sorter(o.sort));
    $('#opt-group').disabled = !state.hasGroup;
    let items;
    if (o.group && state.hasGroup) {
      const gm = new Map();
      for (const r of list) {
        const g = r.group || '(No WBS)';
        if (!gm.has(g)) gm.set(g, []);
        gm.get(g).push(r);
      }
      const gs = [...gm.entries()].map(([n, rs]) => groupSummary(n, rs));
      if (o.sort === 'ap' || o.sort === 'ord') gs.sort((a, b) => nz(a.aS, 1e9) - nz(b.aS, 1e9));
      items = [];
      for (const g of gs) {
        items.push({ t: 'g', g });
        g.rows.forEach(r => items.push({ t: 'a', r }));
      }
    } else items = list.map(r => ({ t: 'a', r }));
    if (EX) {
      const out = [];
      let pend = null;
      for (const it of items) {
        if (it.t === 'g') {
          pend = it;
          continue;
        }
        if (state.excl.has(it.r.key)) continue;
        if (pend) {
          const keep = pend.g.rows.filter(r => !state.excl.has(r.key));
          out.push({ t: 'g', g: groupSummary(pend.g.name, keep) });
          pend = null;
        }
        out.push(it);
      }
      items = out;
      if (!items.length) {
        state.expOut = null;
        return;
      }
    }
    state.items = items;
    if (!EX) {
      state.shownKeys = new Set(list.map(r => r.key));
      const bo = $('#basisArea .basis ol');
      if (bo)
        bo.innerHTML = basisItems()
          .map(t => `<li>${esc(t)}</li>`)
          .join('');
    }
    const nCA = state.rows.filter(r => r.abOnly && r.custom).length,
      nAB = state.rows.filter(r => r.abOnly && !r.custom).length,
      nAP = state.rows.filter(r => r.apOnly).length,
      nM = state.rows.length - nAB - nAP - nCA,
      rowsTxt = state.single
        ? `${state.rows.length} rows${nCA ? ` (${nCA} custom)` : ''}`
        : nAB || nAP || nCA
          ? `${state.rows.length} rows (${[`${nM} matched`, nAB ? `${nAB} as-built only` : '', nAP ? `${nAP} as-planned only` : '', nCA ? `${nCA} custom` : ''].filter(Boolean).join(', ')})`
          : `${nM} matched rows`;
    const critTxt =
      CS.ap || CS.ab
        ? ` · ${[CS.ap ? `${list.filter(r => r.critAP).length} critical as-planned` : '', CS.ab ? `${list.filter(r => r.critAB).length} critical${state.single ? '' : ' as-built'}` : ''].filter(Boolean).join(', ')}`
        : '';
    if (!EX)
      $('#countNote').textContent = state.rows.length ? `${list.length} of ${rowsTxt} shown${critTxt}` : '';

    let lo = Infinity,
      hi = -Infinity;
    for (const r of state.spanShown && list.length ? list : state.rows)
      for (const d of [r.aS, r.aF, r.bS, r.bF])
        if (d != null) {
          if (d < lo) lo = d;
          if (d > hi) hi = d;
        }
    const DD = o.dd && state.dataDate != null ? state.dataDate : null;
    if (
      DD != null &&
      !(state.spanShown && list.length) &&
      isFinite(lo) &&
      DD >= lo - 3650 &&
      DD <= hi + 3650
    ) {
      if (DD < lo) lo = DD;
      if (DD > hi) hi = DD;
    }
    if (!isFinite(lo) || !items.length) {
      grid.style.gridTemplateColumns = '1fr';
      grid.innerHTML = `<div class="empty">${state.rows.length ? 'No activities meet the current filter.' : 'No activities could be matched between the two programmes. Check the Activity ID columns and the sheets selected.'}</div>`;
      state.exp = null;
      if (!EX) {
        state._mir = null;
        renderMirror();
      }
      if (!EX && !state.inGuard) renderCurve();
      return;
    }
    let RPAD = 120,
      LPAD = 28;
    const tEnd = hi + 1,
      span = Math.max(1, tEnd - lo);
    const sOn = r =>
      !state.single &&
      !r.abOnly &&
      r.dS != null &&
      r.aS != null &&
      r.bS != null &&
      !r.apMs &&
      !r.abMs &&
      dSel(r.key).s;
    {
      const fk = o.first === 'path' ? 'path' : 'id';
      let m = 0;
      for (const it of items)
        if (it.t === 'a') m = Math.max(m, tw(it.r[fk] || '', RP ? '11.5px ' + RFONT : '11.5px ' + FM));
      state.idW = RP
        ? Math.round(Math.min(200, Math.max(48, m + 16)))
        : Math.round(Math.min(260, Math.max(fk === 'path' ? 84 : 92, m + 22)));
    }
    if (RP) {
      LPAD = 8;
      let m = 40;
      const U0 = unit();
      for (const it of items) {
        const d = it.t === 'g' ? it.g : it.r;
        const txt =
          d.dF != null
            ? sg(d.dF) + (d.dF ? U0 : '') + (d.fc ? ' fcst' : '')
            : it.t === 'a' && d.state === 'open'
              ? 'no actual finish'
              : it.t === 'a' && d.state === 'nc'
                ? 'no actual dates'
                : '';
        if (txt) m = Math.max(m, tw(txt, '600 11px ' + RFONT));
      }
      RPAD = Math.ceil(m + 14);
    }
    {
      let m = 0;
      const U0 = unit();
      for (const it of items)
        if (it.t === 'a' && sOn(it.r)) {
          const r = it.r;
          m = Math.max(
            m,
            tw(
              sg(r.dS) + (r.dS ? U0 : '') + (r.fcS ? ' fcst' : ''),
              RP ? '600 11px ' + RFONT : '600 10.5px ' + FM
            )
          );
        }
      if (m) LPAD = Math.max(LPAD, Math.ceil(m + 12));
    }
    const cl = cols(),
      lw = cl.reduce((s, c) => s + c.w, 0) + X0;
    const rc = rcols(),
      rw = rc.length ? rc.reduce((s, c) => s + c.w, 0) + 10 : 0;
    const nameCol = cl.find(c => c.k === 'name'),
      firstCol = cl.find(c => c.first);
    if (RP) {
      let Wt = RP.V0 - lw - rw;
      const minW = Math.round(RP.V0 * 0.3);
      RP.tight = Wt < minW;
      if (Wt < minW) Wt = minW;
      let q = Math.max(0.02, (Wt - LPAD - RPAD) / span);
      for (let i = 0; i < 6; i++) {
        const days = span + Math.ceil(LPAD / q) + Math.ceil(RPAD / q);
        q = Math.max(0.02, (Wt - 1) / days);
      }
      o.ppd = q;
    }
    $('#lvLegend').hidden = !state.rows.some(r => r.kind === 'WBS');
    if (
      !RP &&
      $('#scroller').clientWidth > 0 &&
      (state.fit || (state.fitLock && !EX) || (state.spanShown && state.autoShown && !EX))
    ) {
      const avail = Math.max(300, $('#scroller').clientWidth - (window.innerWidth > 760 ? lw + rw : 0) - 4);
      o.ppd = Math.min(24, Math.max(0.3, (avail - RPAD - LPAD - state.rpadExtra - 12) / span));
      state.fit = false;
      state.targetW = null;
    }
    if (state.targetW && !RP) o.ppd = Math.max(0.02, (state.targetW - LPAD - RPAD - state.rpadExtra) / span);
    $('#opt-zoom').value = Math.max(0, Math.min(100, sliderFromPpd(o.ppd)));
    const ppd = o.ppd,
      t0 = lo - Math.ceil(LPAD / ppd),
      t1 = tEnd + Math.ceil((RPAD + (RP ? 0 : state.rpadExtra)) / ppd),
      W = Math.ceil((t1 - t0) * ppd);
    if (!EX && document.activeElement !== $('#opt-width')) $('#opt-width').value = W;
    // row layout (variable heights when names wrap)
    const lay = [];
    let yy = 0;
    const useTree = !!(state.tree && state.tree.size) && o.indent !== false,
      IND = 12,
      TW = useTree && !EX ? 14 : 0;
    const kidsMemo = new Map(),
      hasKids = p => {
        if (!kidsMemo.has(p)) {
          const n = state.tree.nodes.get(p);
          kidsMemo.set(p, !!n && nodeHasKids(n));
        }
        return kidsMemo.get(p);
      };
    const indentOf = it => {
      if (!useTree || it.t === 'g') return 0;
      const r = it.r,
        l = r.lvl || 0;
      if (!l) return 0;
      const lv = state.tree.hasKind && r.kind !== 'WBS' ? l : l - 1;
      return Math.min(lv * IND, Math.round(nameCol.w * 0.45));
    };
    for (const it of items) {
      const isG = it.t === 'g',
        font = isG || it.r.kind === 'WBS' ? GFONT : NAMEFONT;
      const ind = indentOf(it) + (isG ? 0 : TW);
      const w = isG ? (firstCol ? firstCol.w : 0) + nameCol.w - 14 : nameCol.w - 14 - ind;
      const txt = isG ? it.g.name : dispName(it.r.name);
      const lines = o.wrap || RP ? wrapText(txt, w, font) : [fitText(txt, w, font)];
      const h = Math.max(ROW, lines.length * LH + 12);
      lay.push({ y: yy, h, lines, ind });
      yy += h;
    }
    const H = yy;
    const x = d => (d - t0) * ppd;
    const T = timeTiers(t0, t1, ppd);

    /* corner (left header) */
    const FN = fieldNames();
    if (!EX) {
      $('#lgAp').textContent = srcPair(FN.apS, FN.apF)
        ? `As-planned (${srcPair(FN.apS, FN.apF)})`
        : 'As-planned';
      $('#lgAb').textContent = state.single
        ? `Programme (${BASES.ap[state.res.ab.basis] ? BASES.ap[state.res.ab.basis].label : BASES.ab[state.res.ab.basis].label})`
        : srcPair(FN.abS, FN.abF)
          ? `As-built (${srcPair(FN.abS, FN.abF)})`
          : 'As-built';
    }
    const cn = [];
    cn.push(`<rect width="${lw}" height="${HEAD}" fill="${C.surface}"/>`);
    let cx = X0;
    for (const c of cl) {
      const anchor = c.n ? 'end' : 'start',
        tx = c.n ? cx + c.w - 8 : cx;
      cn.push(
        `<text x="${tx}" y="${HEAD - 12}" font-family="${FB}" font-size="10" font-weight="600" letter-spacing=".6" fill="${C.muted}" text-anchor="${anchor}">${c.label}</text>`
      );
      if (c.d) {
        const fk = { aS: 'apS', aF: 'apF', bS: 'abS', bF: 'abF' }[c.k],
          src = FN[fk];
        if (src)
          cn.push(
            `<text x="${tx}" y="${HEAD - 26}" font-family="${FB}" font-size="9.5" ${isLate(src) ? 'font-weight="700"' : ''} fill="${isLate(src) ? C.late : C.muted}"><title>Source field: ${esc(src)}</title>${esc(fitText(src, c.w - 8, RP ? '11px ' + RFONT : '9.5px ' + FB))}</text>`
          );
      }
      cx += c.w;
    }
    cn.push(`<line x1="0" x2="${lw}" y1="${HEAD - 0.5}" y2="${HEAD - 0.5}" stroke="${C.rule}"/>`);
    if (!EX) {
      const vis = items.filter(t => t.t === 'a'),
        nin = vis.filter(t => !state.excl.has(t.r.key)).length;
      cn.push(
        cbox(
          8,
          HEAD - 15,
          nin === vis.length ? 1 : nin ? 2 : 0,
          'all',
          'Include or exclude all rows shown in exports'
        )
      );
      cn.push(
        `<text x="8" y="${DSW ? 13 : 16}" font-family="${FB}" font-size="9" font-weight="600" letter-spacing=".5" fill="${C.muted}">EXPORT</text>`
      );
      if (DSW) {
        const va = vis.filter(t => !t.r.abOnly && !t.r.apOnly),
          cnt = kd => va.filter(t => dSel(t.r.key)[kd]).length,
          ns = cnt('s'),
          nf = cnt('f'),
          st = n => (n && n === va.length ? 1 : n ? 2 : 0);
        cn.push(
          `<g><title>Delay shown for each activity: S = start, F = finish. Sets the variance figures on the bars and the points on the delay curve.</title><text x="52" y="13" font-family="${FB}" font-size="9" font-weight="600" letter-spacing=".5" fill="${C.late}">DELAY</text><text x="40" y="24" font-family="${FB}" font-size="9" font-weight="700" fill="${C.late}" text-anchor="middle">S</text><text x="57" y="24" font-family="${FB}" font-size="9" font-weight="700" fill="${C.late}" text-anchor="middle">F</text></g>`
        );
        cn.push(dbox(34, HEAD - 15, st(ns), 'all|s', 'Show or hide the start delay for all rows shown'));
        cn.push(dbox(51, HEAD - 15, st(nf), 'all|f', 'Show or hide the finish delay for all rows shown'));
      }
    }

    /* right-hand header */
    const rn = [];
    if (rw) {
      rn.push(`<rect width="${rw}" height="${HEAD}" fill="${C.surface}"/>`);
      let rx = 2;
      for (const c of rc) {
        rn.push(
          `<text x="${rx + c.w - 8}" y="${HEAD - 12}" font-family="${FB}" font-size="10" font-weight="600" letter-spacing=".6" fill="${C.muted}" text-anchor="end">${c.label}</text>`
        );
        rx += c.w;
      }
      rn.push(
        `<text x="${rw - 8}" y="16" font-family="${FB}" font-size="10" fill="${C.muted}" text-anchor="end">${RP ? (o.basis !== 'cal' ? 'Working days' : 'Calendar days') : o.cols.some(k => k[0] === 'd' && k.length === 2) ? (o.basis !== 'cal' ? 'Working days · Δ = AB − AP' : 'Calendar days · Δ = AB − AP') : o.basis !== 'cal' ? 'Working days' : 'Calendar days'}</text>`
      );
      rn.push(`<line x1="0" x2="${rw}" y1="${HEAD - 0.5}" y2="${HEAD - 0.5}" stroke="${C.rule}"/>`);
    }

    /* time header */
    const th = [];
    th.push(`<rect width="${W}" height="${HEAD}" fill="${C.surface}"/>`);
    for (const s of T.top) {
      const a = x(s.a),
        w = x(s.b) - a;
      th.push(`<line x1="${a}" x2="${a}" y1="0" y2="${HEAD}" stroke="${C.rule}"/>`);
      const lab = w > s.lab.length * 7 + 10 ? s.lab : w > s.s.length * 7 + 6 ? s.s : '';
      if (lab)
        th.push(
          `<text x="${a + 6}" y="17" font-family="${FB}" font-size="11.5" font-weight="600" fill="${C.ink}">${lab}</text>`
        );
    }
    for (const s of T.bot) {
      const a = x(s.a),
        w = x(s.b) - a;
      if (s.we) th.push(`<rect x="${a}" y="24" width="${w}" height="${HEAD - 24}" fill="${C.weekend}"/>`);
      th.push(`<line x1="${a}" x2="${a}" y1="24" y2="${HEAD}" stroke="${C['rule-soft']}"/>`);
      const lab = w > s.lab.length * 6.4 + 6 ? s.lab : w > s.s.length * 6.4 + 4 ? s.s : '';
      if (lab)
        th.push(
          `<text x="${a + w / 2}" y="40" font-family="${FM}" font-size="10" fill="${C.muted}" text-anchor="middle">${lab}</text>`
        );
    }
    th.push(
      `<line x1="0" x2="${W}" y1="24.5" y2="24.5" stroke="${C['rule-soft']}"/><line x1="0" x2="${W}" y1="${HEAD - 0.5}" y2="${HEAD - 0.5}" stroke="${C.rule}"/>`
    );

    /* left body + bars */
    const lb = [],
      bb = [];
    const rowBgs = [];
    items.forEach((it, i) => {
      const L = lay[i];
      rowBgs.push(
        `<rect x="0" y="${L.y}" width="${W}" height="${L.h}" fill="${timeFill(it)}"/><line x1="0" x2="${W}" y1="${L.y + L.h - 0.5}" y2="${L.y + L.h - 0.5}" stroke="${C['rule-soft']}"/>`
      );
    });
    bb.push(rowBgs.join(''));
    const rb = [];
    const geo = new Map();
    if (ppd >= 6) {
      for (let d = t0; d < t1; d++)
        if (!isWd(d))
          bb.push(`<rect x="${x(d)}" y="0" width="${ppd}" height="${H}" fill="${C.weekend}" opacity=".7"/>`);
    }
    for (const s of T.bot)
      bb.push(`<line x1="${x(s.a)}" x2="${x(s.a)}" y1="0" y2="${H}" stroke="${C['rule-soft']}"/>`);
    for (const s of T.top)
      bb.push(`<line x1="${x(s.a)}" x2="${x(s.a)}" y1="0" y2="${H}" stroke="${C.rule}"/>`);

    const vtxt = (n, xx, y, bold, ink) =>
      `<text x="${xx}" y="${y}" font-family="${FM}" font-size="11.5" ${bold ? 'font-weight="600"' : ''} text-anchor="end" fill="${ink || (n == null || n === 0 ? C.muted : n > 0 ? C.late : C.early)}">${sg(n)}</text>`;
    const diamond = (cx, cy, r, fill, stroke) =>
      `<path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="1.3"` : ''}/>`;
    const lineText = (lines, xx, cy, font, weight, ink) => {
      const y0 = cy - ((lines.length - 1) * LH) / 2 + 4;
      return (
        `<text font-family="${FB}" font-size="12" ${weight ? 'font-weight="700"' : ''} fill="${ink || C.ink}">` +
        lines.map((l, k) => `<tspan x="${xx}" y="${y0 + k * LH}">${esc(l)}</tspan>`).join('') +
        '</text>'
      );
    };

    items.forEach((it, i) => {
      const { y, h, lines, ind } = lay[i],
        cy = y + h / 2,
        ty = cy + 4,
        isG = it.t === 'g',
        d = isG ? it.g : it.r;
      const bg = rowFill(it),
        banded = !!lvlKey(it),
        ink = banded ? rowInk(it) : null;
      const exr = !EX && (isG ? d.rows.every(r => state.excl.has(r.key)) : state.excl.has(d.key));
      const selc =
        (!isG && state.sel.has(d.id)) || exr
          ? ` class="${[!isG && state.sel.has(d.id) ? 'sel' : '', exr ? 'ex' : ''].join(' ').trim()}"`
          : '';
      const L = [
        `<g data-r="${i}"${selc}><rect class="rb" x="0" y="${y}" width="${lw}" height="${h}" fill="${bg}"/>`
      ];
      if (!isG && ((CS.ap && d.critAP) || (CS.ab && d.critAB)))
        L.push(
          `<rect x="${X0 - 6}" y="${y + 3}" width="3" height="${h - 6}" fill="${C.crit}"><title>Critical${CS.ap && d.critAP ? ' in the as-planned programme' : ''}${CS.ap && d.critAP && CS.ab && d.critAB ? ' and' : ''}${CS.ab && d.critAB ? ' in the as-built programme' : ''}</title></rect>`
        );
      if (!isG && trail && trail.alts.length && (trail.altAt.has(d.key) || trail.altNodes.has(d.key))) {
        const atA = trail.altAt.get(d.key),
          isAlt = trail.altNodes.has(d.key),
          mx = X0 - 11;
        const tt = [
          atA
            ? `On the traced path; ${atA.map(a => `${idOfKey(a.alt)} is an equally ${trail.scope === 'long' ? 'long' : 'low float'} alternative (also a ${a.dir === 'pred' ? 'predecessor' : 'successor'} of ${idOfKey(a.at)})`).join('; ')}`
            : '',
          isAlt
            ? `Alternative to ${trail.alts
                .filter(a => a.alt === d.key)
                .map(
                  a =>
                    `${idOfKey(a.chosen)} (${a.dir === 'pred' ? 'predecessor' : 'successor'} of ${idOfKey(a.at)})`
                )
                .join(
                  ', '
                )}: equally ${trail.scope === 'long' ? 'long' : 'low float'}, not taken by the trace`
            : ''
        ]
          .filter(Boolean)
          .join('. ');
        L.push(
          `<g><title>${esc(tt)}</title>${atA ? `<path d="M${mx} ${cy - 4.5}l4.5 4.5l-4.5 4.5l-4.5 -4.5z" fill="${ALT}"/>` : `<path d="M${mx} ${cy - 4}l4 4l-4 4l-4 -4z" fill="none" stroke="${ALT}" stroke-width="1.6"/>`}</g>`
        );
      }
      let cx = X0;
      for (const c of cl) {
        if (isG) {
          if (c.first || (c.k === 'name' && !firstCol)) L.push(lineText(lines, cx, cy, GFONT, true, ink));
          else if (c.d)
            L.push(
              `<text x="${cx}" y="${ty}" font-family="${FM}" font-size="11" fill="${ink}">${fD(d[c.k])}</text>`
            );
        } else {
          if (c.first) {
            const v = d[c.k],
              cu = !!d.custom,
              va = !!d.ovVal;
            L.push(
              `<text x="${cx}" y="${ty}" font-family="${FM}" font-size="11.5" ${banded ? 'font-weight="600"' : ''} fill="${ink || (v ? C.ink : C.muted)}">${cu ? `<tspan fill="${CACOL}" font-weight="700">✚ </tspan>` : ''}${va ? `<tspan fill="${VALCOL}" font-weight="700">✓ </tspan>` : ''}${v ? esc(fitText(v, c.w - (cu || va ? 26 : 12), '11.5px ' + FM)) : '—'}</text>${va ? `<title>Dates validated${d.ovNote ? ': ' + esc(d.ovNote) : ''}</title>` : ''}`
            );
          } else if (c.k === 'name') {
            L.push(lineText(lines, cx + ind, cy, NAMEFONT, d.kind === 'WBS', ink));
            const pk = pathKey(d.path);
            if (TW && d.kind === 'WBS' && pk && hasKids(pk)) {
              const col = state.collapsed.has(pk),
                tx = cx + ind - TW + 1;
              L.push(
                `<g data-tw="${esc(pk)}"><title>${col ? 'Expand' : 'Collapse'} ${esc(pk)}</title><rect x="${tx - 3}" y="${cy - 9}" width="16" height="18" fill="transparent"/><path d="${col ? `M${tx + 2} ${cy - 4.5}l5 4.5l-5 4.5z` : `M${tx} ${cy - 3}l9 0l-4.5 5.5z`}" fill="${ink || C.muted}"/></g>`
              );
            }
          } else if (c.d) {
            const ov = (c.k === 'bS' && d.ovS) || (c.k === 'bF' && d.ovF);
            if (ov)
              L.push(
                `<rect x="${cx - 4}" y="${cy - 9}" width="${Math.min(c.w - 6, RP ? 60 : 70)}" height="18" rx="3" fill="${mix(OVCOL, C.surface, 0.22)}" stroke="${OVCOL}" stroke-width=".8"><title>Overridden; programme date ${fD(c.k === 'bS' ? d._ab0.s : d._ab0.f)}</title></rect>`
              );
            L.push(
              `<text x="${cx}" y="${ty}" font-family="${FM}" font-size="11"${ov ? ' font-weight="700"' : ''} fill="${ov ? C.ink : ink || (c.k[0] === 'a' ? C.muted : C.ink)}">${fD(d[c.k])}</text>`
            );
          }
        }
        cx += c.w;
      }
      L.push(
        `<line x1="0" x2="${lw}" y1="${y + h - 0.5}" y2="${y + h - 0.5}" stroke="${C['rule-soft']}"/></g>`
      );
      lb.push(L.join(''));
      if (!EX) {
        const st = isG
          ? d.rows.every(r => !state.excl.has(r.key))
            ? 1
            : d.rows.some(r => !state.excl.has(r.key))
              ? 2
              : 0
          : state.excl.has(d.key)
            ? 0
            : 1;
        lb.push(
          cbox(
            8,
            cy,
            st,
            i,
            isG
              ? 'Include or exclude this group in exports'
              : 'Include in export (Shift-click to apply to a range)'
          )
        );
        if (DSW && !isG && !d.abOnly && !d.apOnly) {
          const q = dSel(d.key);
          lb.push(
            dbox(
              34,
              cy,
              q.s ? 1 : 0,
              d.key + '|s',
              'Start delay: show the start variance at the bar start and plot it on the delay curve',
              true
            )
          );
          lb.push(
            dbox(
              51,
              cy,
              q.f ? 1 : 0,
              d.key + '|f',
              'Finish delay: show the finish variance at the bar end and plot it on the delay curve',
              true
            )
          );
        }
      }

      if (rw) {
        const bold = isG || d.kind === 'WBS';
        const Rr = [
          `<g data-r="${i}"${selc}><rect class="rb" x="0" y="${y}" width="${rw}" height="${h}" fill="${bg}"/>`
        ];
        let rx = 2;
        for (const c of rc) {
          const v = d[c.k];
          if (c.plain)
            Rr.push(
              `<text x="${rx + c.w - 8}" y="${ty}" font-family="${FM}" font-size="11.5" ${bold ? 'font-weight="600"' : ''} text-anchor="end" fill="${ink || (v == null ? C.muted : C.ink)}">${v == null ? '—' : v}</text>`
            );
          else Rr.push(vtxt(v, rx + c.w - 8, ty, bold, ink));
          rx += c.w;
        }
        Rr.push(
          `<line x1="0" x2="${rw}" y1="${y + h - 0.5}" y2="${y + h - 0.5}" stroke="${C['rule-soft']}"/></g>`
        );
        rb.push(Rr.join(''));
      }

      const B = [
        `<g data-r="${i}"${selc}><rect class="rb" x="0" y="${y}" width="${W}" height="${h}" fill="transparent"/>`
      ];
      const wb = !isG && d.kind === 'WBS';
      const SG = !!state.single,
        yA = wb ? cy - 7 : cy - 9,
        yB = SG ? (wb ? cy - 3 : cy - 5) : cy + 1,
        hA = wb ? 4 : 8,
        hB = SG ? (wb ? 6 : 10) : wb ? 5 : 9;
      if (!isG) {
        const gg = { id: d.id, top: y, bot: y + h };
        if (d.aS != null && !SG) {
          if (d.apMs) {
            const c = x(d.aS + 0.5);
            gg.aS = c - 5;
            gg.aE = c + 5;
            gg.aY = yA + 4;
          } else {
            gg.aS = x(d.aS);
            gg.aE = x(d.aF + 1);
            gg.aY = yA + hA / 2;
          }
        }
        if (d.state === 'done') {
          if (d.abMs) {
            const c = x(d.bS + 0.5);
            gg.bS = c - 5.5;
            gg.bE = c + 5.5;
            gg.bY = yB + 4.5;
          } else {
            gg.bS = x(Math.min(d.bS, d.bF));
            gg.bE = x(Math.max(d.bS, d.bF) + 1);
            gg.bY = yB + hB / 2;
          }
        } else if (d.state === 'open') {
          gg.bS = x(d.bS);
          gg.bY = yB + hB / 2;
        }
        geo.set(d.key, gg);
      }
      let endX = 0;
      if (!isG && (d.ovS || d.ovF) && d._ab0) {
        const g = d._ab0.f ?? d._ab0.s;
        if (g != null) endX = x(g + 1) + 2;
      }
      if (isG) {
        if (d.aS != null && !SG) {
          const a = x(d.aS),
            b = x(d.aF + 1);
          B.push(
            `<rect x="${a}" y="${cy - 7}" width="${Math.max(2, b - a)}" height="4" fill="${C.planned}"/>`
          );
          endX = Math.max(endX, b);
        }
        if (d.bS != null && d.bF != null) {
          const a = x(d.bS),
            b = x(d.bF + 1);
          B.push(
            `<rect x="${a}" y="${SG ? cy - 3 : cy + 1}" width="${Math.max(2, b - a)}" height="${SG ? 6 : 5}" fill="${C.summary}"/>`
          );
          endX = Math.max(endX, b);
        }
        if (d.dF != null && !SG)
          B.push(
            `<text x="${endX + 6}" y="${ty + 1}" font-family="${FM}" font-size="10.5" font-weight="600" fill="${d.dF === 0 ? C.muted : d.dF > 0 ? C.late : C.early}">${sg(d.dF)}${d.dF ? U : ''}${d.fc ? ' fcst' : ''}</text>`
          );
      } else {
        if (d.aS != null && !SG) {
          const cA = CS.ap && d.critAP;
          if (d.apMs) {
            const cxm = x(d.aS + 0.5);
            B.push(diamond(cxm, yA + 4, 5, C['planned-tint'], cA ? C.crit : C.planned));
            endX = Math.max(endX, cxm + 6);
          } else {
            const a = x(d.aS),
              b = x(d.aF + 1);
            B.push(
              wb
                ? `<rect x="${a}" y="${yA}" width="${Math.max(2, b - a)}" height="${hA}" fill="${C.planned}"/>`
                : `<rect x="${a}" y="${yA}" width="${Math.max(2, b - a)}" height="${hA}" fill="${C['planned-tint']}" stroke="${cA ? C.crit : C.planned}" stroke-width="${cA ? 2 : 1.2}"/>`
            );
            endX = Math.max(endX, b);
          }
        }
        if (d.state === 'done') {
          const bc = wb ? C.summary : CS.ab && d.critAB ? C.crit : C.built;
          if (d.abMs) {
            const cxm = x(d.bS + 0.5),
              cym = SG ? cy : yB + 4.5,
              rr = SG ? 6.5 : 5.5;
            B.push(d.fc ? `<g opacity=".42">${diamond(cxm, cym, rr, bc)}</g>` : diamond(cxm, cym, rr, bc));
            endX = Math.max(endX, cxm + 7);
          } else {
            const a = x(Math.min(d.bS, d.bF)),
              b = x(Math.max(d.bS, d.bF) + 1),
              bw = Math.max(2, b - a);
            if (d.fc) {
              const sp = d.fcS ? a : state.dataDate != null ? Math.max(a, Math.min(b, x(state.dataDate))) : a;
              if (sp > a) B.push(`<rect x="${a}" y="${yB}" width="${sp - a}" height="${hB}" fill="${bc}"/>`);
              if (b > sp)
                B.push(
                  `<rect x="${sp}" y="${yB}" width="${Math.max(2, b - sp)}" height="${hB}" fill="${bc}" opacity=".42"/>`
                );
            } else B.push(`<rect x="${a}" y="${yB}" width="${bw}" height="${hB}" fill="${bc}"/>`);
            endX = Math.max(endX, b);
          }
          if (!SG && d.aF != null && d.dF !== 0 && !d.apMs && !d.abMs && dSel(d.key).f) {
            const pa = x(d.aF + 1),
              pb = x(d.bF + 1);
            B.push(
              `<line x1="${pa}" y1="${yA + hA}" x2="${pb}" y2="${yB}" stroke="${d.dF > 0 ? C.late : C.early}" stroke-width="1.2" stroke-dasharray="2 2"/>`
            );
          }
          if (d.abOnly || (!SG && dSel(d.key).f))
            B.push(
              d.abOnly
                ? `<text x="${endX + 6}" y="${ty + 1}" font-family="${FB}" font-size="10.5" font-style="italic" fill="${C.muted}">${d.custom ? 'custom activity' : 'as-built only'}${d.fc ? ' (fcst)' : ''}</text>`
                : `<text x="${endX + 6}" y="${ty + 1}" font-family="${FM}" font-size="10.5" font-weight="600" fill="${d.dF == null || d.dF === 0 ? C.muted : d.dF > 0 ? C.late : C.early}"${d.fc ? ' font-style="italic"' : ''}>${sg(d.dF)}${d.dF ? U : ''}${d.fc ? ' fcst' : ''}</text>`
            );
        } else if (d.state === 'open') {
          const a = x(d.bS),
            bw =
              wb && d.abLast != null && d.abLast >= d.bS
                ? Math.max(6, x(d.abLast + 1) - a)
                : Math.max(6, 3 * ppd);
          B.push(
            `<rect x="${a}" y="${yB}" width="${bw}" height="${hB}" fill="${wb ? C.summary : CS.ab && d.critAB ? C.crit : C.built}" opacity=".55"/>`
          );
          endX = Math.max(endX, a + bw);
          B.push(
            `<text x="${endX + 6}" y="${ty + 1}" font-family="${FB}" font-size="10.5" font-style="italic" fill="${C.muted}">${wb ? 'incomplete' : SG ? 'no finish date' : 'no actual finish'}</text>`
          );
        } else {
          B.push(
            `<text x="${endX + 6}" y="${ty + 1}" font-family="${FB}" font-size="10.5" font-style="italic" fill="${C.muted}">${d.apOnly ? 'as-planned only' : d.custom ? 'custom activity (no dates)' : state.single ? 'no dates' : 'no actual dates'}</text>`
          );
        }
      }
      if (!isG && (d.ovS || d.ovF)) {
        const o0 = d._ab0,
          oc = OVCOL;
        if (o0 && (o0.s != null || o0.f != null)) {
          const gs = o0.s ?? o0.f,
            gf = o0.f ?? o0.s,
            gx = x(gs),
            gw = Math.max(4, x(gf + 1) - gx);
          B.push(
            `<rect x="${gx}" y="${yB - 1}" width="${gw}" height="${hB + 2}" fill="none" stroke="${C.muted}" stroke-width="1" stroke-dasharray="3 2" opacity=".85"><title>Programme as-built dates: ${fD(o0.s)} – ${fD(o0.f)}</title></rect>`
          );
        }
        const tri = (px, lbl) =>
          `<path d="M${px - 4} ${yB - 7}h8l-4 5.5z" fill="${oc}"><title>${lbl}</title></path>`;
        const edge = px =>
          `<line x1="${px}" x2="${px}" y1="${yB - 2}" y2="${yB + hB + 2}" stroke="${oc}" stroke-width="2.5" stroke-linecap="round"/>`;
        if (d.ovS && d.bS != null) B.push(edge(x(d.bS)));
        if (d.ovF && d.bF != null) B.push(edge(x(d.bF + 1)));
        if (d.ovS && d.bS != null)
          B.push(tri(x(d.bS), 'As-built start overridden' + (d.ovNote ? ': ' + esc(d.ovNote) : '')));
        if (d.ovF && d.bF != null)
          B.push(tri(x(d.bF + 1), 'As-built finish overridden' + (d.ovNote ? ': ' + esc(d.ovNote) : '')));
      }
      if (!isG && d.custom && (d.bS != null || d.bF != null)) {
        const a = d.bS ?? d.bF,
          b = d.bF ?? d.bS,
          gx = x(a) - 2,
          gw = (d.state === 'open' ? Math.max(6, 3 * ppd) : Math.max(4, x(b + 1) - x(a))) + 4;
        B.push(
          `<rect x="${gx}" y="${yB - 2}" width="${gw}" height="${hB + 4}" rx="2" fill="none" stroke="${CACOL}" stroke-width="1.4" stroke-dasharray="4 2"><title>Custom activity, added by the analyst${d.caNote ? ': ' + esc(d.caNote) : ''}</title></rect>`
        );
      }
      if (!isG && sOn(d)) {
        const pa = x(d.aS),
          pb = x(d.bS),
          lx = Math.min(pa, pb) - 5,
          col = d.dS === 0 ? C.muted : d.dS > 0 ? C.late : C.early;
        if (d.dS !== 0)
          B.push(
            `<line x1="${pa}" y1="${yA + hA}" x2="${pb}" y2="${yB}" stroke="${col}" stroke-width="1.2" stroke-dasharray="2 2"/>`
          );
        B.push(
          `<text x="${lx}" y="${ty + 1}" font-family="${FM}" font-size="10.5" font-weight="600" fill="${col}" text-anchor="end"${d.fcS ? ' font-style="italic"' : ''}><title>Start variance</title>${sg(d.dS)}${d.dS ? U : ''}${d.fcS ? ' fcst' : ''}</text>`
        );
      }
      B.push('</g>');
      bb.push(B.join(''));
    });
    /* logic links */
    state.linkStat = null;
    const lside = o.logic === 'ap' ? 'ap' : o.logic === 'ab' ? 'ab' : null;
    if (lside && state.links && state.links[lside].length) {
      const P = lside === 'ap' ? { S: 'aS', E: 'aE', Y: 'aY' } : { S: 'bS', E: 'bE', Y: 'bY' };
      const out = [];
      let shown = 0,
        hidden = 0,
        nUser = 0;
      for (const l of state.links[lside]) {
        if (trail && !trail.allow(l)) continue;
        const g1 = geo.get(l.f),
          g2 = geo.get(l.t);
        if (!g1 || !g2) {
          hidden++;
          continue;
        }
        const srcEnd = l.type[0] === 'F',
          tgtStart = l.type[1] === 'S';
        const x1 = srcEnd ? g1[P.E] : g1[P.S],
          x2 = tgtStart ? g2[P.S] : g2[P.E],
          y1 = g1[P.Y],
          y2 = g2[P.Y];
        if (x1 == null || x2 == null || y1 == null || y2 == null) {
          hidden++;
          continue;
        }
        const dOut = srcEnd ? 1 : -1,
          dIn = tgtStart ? 1 : -1,
          xa = x1 + dOut * 5,
          xb = x2 - dIn * 6;
        let d;
        if (Math.abs(y2 - y1) < 0.5) d = `M${x1} ${y1}H${x2 - dIn * 1}`;
        else if ((dIn > 0 && xa <= xb) || (dIn < 0 && xa >= xb))
          d = `M${x1} ${y1}H${xa}V${y2}H${x2 - dIn * 1}`;
        else {
          const ym = y2 > y1 ? g2.top + 1.5 : g2.bot - 1.5;
          d = `M${x1} ${y1}H${xa}V${ym}H${xb}V${y2}H${x2 - dIn * 1}`;
        }
        const ah = dIn > 0 ? `M${x2} ${y2}l-5 -3v6z` : `M${x2} ${y2}l5 -3v6z`;
        out.push(
          l.user
            ? `<path d="${d}" stroke="${ALT}" stroke-dasharray="5 3" stroke-width="1.4"/><path d="${ah}" fill="${ALT}" stroke="none"/>`
            : `<path d="${d}"/><path d="${ah}" fill="${C.logic}" stroke="none"/>`
        );
        shown++;
        if (l.user) nUser++;
      }
      bb.push(
        `<g fill="none" stroke="${C.logic}" stroke-width="1.1" stroke-linejoin="round" opacity=".9">${out.join('')}</g>`
      );
      state.linkStat = { shown, hidden, side: lside, user: nUser };
    }
    if (DD != null && DD >= t0 && DD <= t1) {
      const xd = x(DD);
      bb.push(
        `<line x1="${xd}" x2="${xd}" y1="0" y2="${H}" stroke="${C.dd}" stroke-width="1.5" stroke-dasharray="5 3"/>`
      );
      th.push(
        `<path d="M${xd - 5} ${HEAD}l5 -7l5 7z" fill="${C.dd}"><title>Data date ${fD(DD)}</title></path>`
      );
      state.ddShown = true;
    } else state.ddShown = false;
    if (!EX) {
      {
        const on = CS.ap || CS.ab;
        $('#critLegend').hidden = !on;
        if (on) {
          $('#critLegend').querySelector('.critap').style.display = CS.ap ? '' : 'none';
          $('#critLegend').querySelector('.crit').style.display = CS.ab ? '' : 'none';
          $('#critLegendTxt').textContent = state.single
            ? 'Critical'
            : `Critical (${CS.ap && CS.ab ? 'as-planned / as-built' : CS.ap ? 'as-planned' : 'as-built'})`;
        }
      }
    }
    if (!EX) {
      $('#ovLegend').hidden = !state.rows.some(r => r.ovS || r.ovF);
      $('#caLegend').hidden = !state.rows.some(r => r.custom);
      $('#valLegend').hidden = !state.rows.some(r => r.ovVal);
      $('#nmLegend').hidden = !state.rows.some(r => r.match === 'name');
      $('#mmLegend').hidden = !state.rows.some(r => r.match === 'manual');
      $('#ddLegend').hidden = !state.ddShown;
      $('#fcLegend').hidden = !state.rows.some(r => r.fc);
    }
    $('#lgLegend').hidden = !(state.linkStat && state.linkStat.shown);
    if (!EX) $('#ulLegend').hidden = !(state.linkStat && state.linkStat.user);
    if (!EX) $('#altLegend').hidden = !(trail && trail.alts && trail.alts.length);
    {
      const ls = state.linkStat;
      if (ls) {
        let t = `${list.length} of ${rowsTxt} shown${critTxt} · `;
        if (trail && !trail.sel.size) t += 'select rows to trace their logic';
        else {
          t += `${ls.shown} logic link${ls.shown === 1 ? '' : 's'}${ls.hidden ? ` (${ls.hidden} to rows not shown)` : ''}`;
          if (trail && (trail.scope === 'path' || trail.scope === 'long' || trail.scope === 'float')) {
            const idOf = k => {
              const x = state.rows.find(q => q.key === k);
              return x ? x.id : k;
            };
            const p = trail.paths[0],
              n = trail.nodes.size,
              lg = trail.scope === 'long',
              fl = trail.scope === 'float',
              F = fl && trail.floats.length === 1 ? trail.floats[0] : null;
            t +=
              ` · ${fl ? 'lowest float' : lg ? 'longest' : 'shortest'} path of ${n} activit${n === 1 ? 'y' : 'ies'}` +
              (lg && trail.lengths.length === 1 ? `, ${trail.lengths[0]} ${unit()}` : '') +
              (F
                ? F.min != null
                  ? `, total float ${F.min === F.max ? F.min : F.min + '–' + F.max} d${F.none ? ` (${F.none} without float recorded)` : ''}`
                  : ', no total float recorded on this path (completed activities)'
                : '') +
              (trail.paths.length === 1 && p.length > 1 ? ` (${idOf(p[0])} → ${idOf(p[p.length - 1])})` : '');
          } else if (trail && trail.scope !== 'direct') {
            const n = [...trail.nodes].filter(k => !trail.sel.has(k)).length;
            t += ` · trail of ${n} activit${n === 1 ? 'y' : 'ies'}`;
          }
        }
        if (trail && trail.sel.size && trail.alts && trail.alts.length) {
          const n = trail.altAt.size;
          t += ` · ${n} path activit${n === 1 ? 'y has' : 'ies have'} an equally ${trail.scope === 'long' ? 'long' : 'low float'} alternative (${trail.altNodes.size} alternative activit${trail.altNodes.size === 1 ? 'y' : 'ies'}, marked ◇)`;
        }
        $('#countNote').textContent = t;
      }
    }
    $('#opt-logic').disabled = !state.hasLogic;
    $('#opt-logicscope').disabled = !state.hasLogic;
    $('#opt-trailonly').disabled =
      !state.hasLogic || state.opts.logicScope === 'all' || state.opts.logic === 'off';
    syncClearSel();
    if (!EX) {
      const it = items.filter(t => t.t === 'a'),
        anyS = it.some(t => !t.r.abOnly && dSel(t.r.key).s),
        anyF = !it.length || it.some(t => t.r.abOnly || dSel(t.r.key).f);
      $('#figLegend').textContent = [
        anyF ? 'Figure at bar end: finish variance' : '',
        anyS ? (anyF ? 'at bar start: start variance' : 'Figure at bar start: start variance') : ''
      ]
        .filter(Boolean)
        .join('; ');
      $('#figLegend').hidden = !anyF && !anyS;
    }
    $('#trailOnlyLbl').textContent = /^(path|long|float)$/.test(state.opts.logicScope)
      ? 'Path rows only'
      : 'Trail rows only';
    $('#opt-logic').title = state.hasLogic ? '' : 'Map a predecessors or successors column to enable';
    let dx = X0;
    const divs = [];
    if (!EX)
      divs.push(`<line x1="${CBW + 1.5}" x2="${CBW + 1.5}" y1="0" y2="${H}" stroke="${C['rule-soft']}"/>`);
    if (!EX && DSW)
      divs.push(`<line x1="${27.5}" x2="${27.5}" y1="${HEAD}" y2="${H}" stroke="${C['rule-soft']}"/>`);
    for (const c of cl) {
      if (c.div) divs.push(`<line x1="${dx - 6}" x2="${dx - 6}" y1="0" y2="${H}" stroke="${C.rule}"/>`);
      dx += c.w;
    }
    lb.push(divs.join(''));
    if (rw) {
      let rx = 2;
      const rd = [];
      for (const c of rc) {
        if (c.div && rx > 2)
          rd.push(`<line x1="${rx + 2}" x2="${rx + 2}" y1="0" y2="${H}" stroke="${C.rule}"/>`);
        rx += c.w;
      }
      rb.push(rd.join(''));
    }

    const corner = cn.join(''),
      head = th.join(''),
      left = lb.join(''),
      bars = bb.join(''),
      rhead = rn.join(''),
      right = rb.join('');
    if (EX) {
      state.expOut = {
        lw,
        W,
        H,
        rw,
        corner,
        head,
        left,
        bars,
        rhead,
        right,
        lay: lay.map(L => ({ y: L.y, h: L.h })),
        tight: RP ? RP.tight : false,
        n: items.filter(t => t.t === 'a').length
      };
      return;
    }
    {
      const nx = state.rows.filter(r => state.excl.has(r.key)).length;
      if (nx) $('#countNote').textContent += ` · ${nx} excluded from export`;
    }
    {
      const cn = $('#countNote');
      cn.title = cn.textContent;
    }
    grid.style.gridTemplateColumns = `${lw}px ${W}px` + (rw ? ` ${rw}px` : '');
    grid.innerHTML =
      `<div class="corner"><svg width="${lw}" height="${HEAD}" viewBox="0 0 ${lw} ${HEAD}">${corner}</svg></div>` +
      `<div class="thead"><svg width="${W}" height="${HEAD}" viewBox="0 0 ${W} ${HEAD}">${head}</svg></div>` +
      (rw
        ? `<div class="rcorner"><svg width="${rw}" height="${HEAD}" viewBox="0 0 ${rw} ${HEAD}">${rhead}</svg></div>`
        : '') +
      `<div class="lbody"><svg width="${lw}" height="${H}" viewBox="0 0 ${lw} ${H}">${left}</svg></div>` +
      `<div class="tbody"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bars}</svg></div>` +
      (rw
        ? `<div class="rbody"><svg width="${rw}" height="${H}" viewBox="0 0 ${rw} ${H}">${right}</svg></div>`
        : '');
    state.exp = { lw, W, H, rw, corner, head, left, bars, rhead, right };
    rzHandles(grid.querySelector('.corner'), cl, X0);
    if (rw) rzHandles(grid.querySelector('.rcorner'), rc, 2);
    state._mir = { items, lay, H };
    renderMirror();
    if (!state.inGuard) renderCurve();
    // guard: if any label still extends past the drawing, widen the right margin and redraw once
    if (!state.inGuard) {
      try {
        let m = 0;
        grid.querySelectorAll('.tbody svg text').forEach(t => {
          const b = t.getBBox();
          if (b.x + b.width > m) m = b.x + b.width;
        });
        const over = Math.ceil(m + 12 - W);
        if (over > 0) {
          state.rpadExtra += over;
          state.inGuard = true;
          render();
          state.inGuard = false;
        }
      } catch (e) {
        state.inGuard = false;
      }
    }
  }

  /* ========================================================================================================
   * 13. SPLIT VIEW
   * --------------------------------------------------------------------------------------------------------
   * One programme on its own, in a panel to the left of the chart, with the chart's rows.
   * ====================================================================================================== */
  /** Draws the split view panel (one programme’s bars, aligned with the chart’s rows). */
  function renderMirror() {
    const M = $('#mirror'),
      o = state.opts,
      on = !!o.mirror && !state.single && !!state.res,
      ctx = state._mir;
    const b = $('#btnMirror');
    if (b) {
      b.hidden = !!state.single;
      b.setAttribute('aria-pressed', on);
    }
    M.style.setProperty('--mirw', Math.max(12, Math.min(60, +o.mirW || 25)) + '%');
    if (M.hidden !== !on) {
      M.hidden = !on;
    }
    if (!on || !ctx || !ctx.items.length) {
      if (on) $('#mirGrid').innerHTML = '<div class="empty">No rows shown.</div>';
      return;
    }
    const { items, lay, H } = ctx,
      side = o.mirSide === 'ab' ? 'ab' : 'ap',
      kS = side === 'ap' ? 'aS' : 'bS',
      kF = side === 'ap' ? 'aF' : 'bF',
      kM = side === 'ap' ? 'apMs' : 'abMs',
      mc = o.mirCols || 'nodates',
      showD = mc !== 'nodates',
      showB0 = mc !== 'nobars';
    const absent = r => (side === 'ap' ? !!r.abOnly : !!r.apOnly);
    const idOf = it => {
      if (it.t === 'g') return '';
      const r = it.r;
      if (absent(r)) return '';
      return side === 'ap' ? r.apId || r.id : r.abId || r.id;
    };
    const nmOf = it => {
      if (it.t === 'g') return it.g.name;
      const r = it.r;
      if (absent(r)) return '';
      return dispName(
        side === 'ap' ? r.apName || r.name || '' : r.nameSrc === 'ap' && !r.apOnly ? '' : r.name || ''
      );
    };
    const sc = $('#mirScroller'),
      Wt = Math.max(220, sc.clientWidth || 0),
      DW = showD ? 70 : 0,
      IF = '11.5px ' + FM;
    let IDW = 0;
    for (const it of items) IDW = Math.max(IDW, tw(idOf(it), IF));
    IDW = Math.round(Math.min(120, Math.max(56, IDW + 16)));
    const fixed = 8 + IDW + 2 * DW + 6,
      avail = Wt - fixed;
    let NW = Math.round(showB0 ? Math.max(90, Math.min(340, avail * 0.55)) : Math.max(110, avail)),
      TW = showB0 ? avail - NW : 0;
    if (showB0 && TW < 90) {
      NW = Math.max(90, avail - 90);
      TW = avail - NW;
    }
    const showB = showB0 && TW >= 40,
      lw = fixed + NW;
    if (!showB) TW = 0;
    let lo = Infinity,
      hi = -Infinity;
    for (const it of items) {
      const d = it.t === 'g' ? it.g : it.r;
      if (it.t === 'a' && absent(d)) continue;
      for (const v of [d[kS], d[kF]])
        if (v != null) {
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
    }
    const DD = o.dd && state.dataDate != null && side === 'ab' ? state.dataDate : null;
    if (DD != null && isFinite(lo) && DD > hi && DD < hi + 3650) hi = DD;
    const col = side === 'ap' ? C.planned : C.built,
      tint = side === 'ap' ? C['planned-tint'] : C.built,
      lab = side === 'ap' ? 'As-planned' : 'As-built';
    const ctl = `<div class="mirctl"><select id="mirSide" aria-label="Programme shown in the panel" title="Programme shown in the panel"><option value="ap"${side === 'ap' ? ' selected' : ''}>As-planned</option><option value="ab"${side === 'ab' ? ' selected' : ''}>As-built</option></select><select id="mirCols" aria-label="Columns shown in the panel" title="Columns shown in the panel"><option value="all"${mc === 'all' ? ' selected' : ''}>IDs, names, dates, bars</option><option value="nodates"${mc === 'nodates' ? ' selected' : ''}>IDs, names, bars</option><option value="nobars"${mc === 'nobars' ? ' selected' : ''}>IDs, names, dates</option></select><button class="btn small mirlink${o.mirSync === false ? '' : ' on'}" type="button" id="mirSync" aria-pressed="${o.mirSync !== false}" title="${o.mirSync === false ? 'Scrolling independently. Click to scroll the panel together with the chart.' : 'Scrolling together with the chart. Click to scroll the panel independently.'}">${o.mirSync === false ? '⇅ Free' : '🔗 Linked'}</button><button class="btn small" type="button" id="mirClose" title="Close the panel">×</button></div>`;
    const xI = 8,
      xN = 8 + IDW,
      xS = xN + NW,
      xF = xS + DW,
      hl = (t, xx) =>
        `<text x="${xx}" y="${HEAD - 12}" font-family="${FB}" font-size="10" font-weight="600" letter-spacing=".6" fill="${C.muted}">${t}</text>`;
    const cn = [
      `<rect width="${lw}" height="${HEAD}" fill="${C.surface}"/>`,
      hl('ACTIVITY ID', xI),
      hl('ACTIVITY NAME', xN),
      showD ? hl('START', xS) + hl('FINISH', xF) : '',
      `<line x1="0" x2="${lw}" y1="${HEAD - 0.5}" y2="${HEAD - 0.5}" stroke="${C.rule}"/>`
    ];
    const lb = [],
      bb = [];
    const ok = showB && isFinite(lo),
      span = ok ? Math.max(1, hi + 1 - lo) : 1,
      ppd = ok ? Math.max(0.02, (TW - 24) / span) : 1,
      t0 = ok ? lo - Math.ceil(10 / ppd) : 0,
      t1 = ok ? hi + 1 + Math.ceil(14 / ppd) : 1,
      W = TW,
      x = d => (d - t0) * ppd,
      T = ok ? timeTiers(t0, t1, ppd) : { top: [], bot: [] };
    const th = [`<rect width="${W}" height="${HEAD}" fill="${C.surface}"/>`];
    if (showB) {
      for (const t of T.top) {
        const a = x(t.a),
          w = x(t.b) - a;
        th.push(`<line x1="${a}" x2="${a}" y1="0" y2="${HEAD}" stroke="${C.rule}"/>`);
        const l = w > t.lab.length * 7 + 10 ? t.lab : w > t.s.length * 7 + 6 ? t.s : '';
        if (l)
          th.push(
            `<text x="${a + 5}" y="17" font-family="${FB}" font-size="11.5" font-weight="600" fill="${C.ink}">${l}</text>`
          );
      }
      for (const t of T.bot) {
        const a = x(t.a),
          w = x(t.b) - a;
        th.push(`<line x1="${a}" x2="${a}" y1="24" y2="${HEAD}" stroke="${C['rule-soft']}"/>`);
        const l = w > t.lab.length * 6.4 + 6 ? t.lab : w > t.s.length * 6.4 + 4 ? t.s : '';
        if (l)
          th.push(
            `<text x="${a + w / 2}" y="40" font-family="${FM}" font-size="10" fill="${C.muted}" text-anchor="middle">${l}</text>`
          );
      }
      th.push(
        `<text x="${W - 6}" y="${HEAD - 28}" font-family="${FB}" font-size="10" font-weight="600" fill="${col}" text-anchor="end">${lab}</text><line x1="0" x2="${W}" y1="24.5" y2="24.5" stroke="${C['rule-soft']}"/><line x1="0" x2="${W}" y1="${HEAD - 0.5}" y2="${HEAD - 0.5}" stroke="${C.rule}"/>`
      );
      items.forEach((it, i) => {
        const L = lay[i];
        bb.push(
          `<rect x="0" y="${L.y}" width="${W}" height="${L.h}" fill="${timeFill(it)}"/><line x1="0" x2="${W}" y1="${L.y + L.h - 0.5}" y2="${L.y + L.h - 0.5}" stroke="${C['rule-soft']}"/>`
        );
      });
      for (const t of T.top)
        bb.push(`<line x1="${x(t.a)}" x2="${x(t.a)}" y1="0" y2="${H}" stroke="${C.rule}"/>`);
      if (DD != null && ok)
        bb.push(
          `<line x1="${x(DD + 1)}" x2="${x(DD + 1)}" y1="0" y2="${H}" stroke="${C.late}" stroke-dasharray="2 3"/>`
        );
    }
    const dg = (cx, cy, r, f, st) =>
      `<path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z" fill="${f}" stroke="${st}" stroke-width="1.3"/>`;
    items.forEach((it, i) => {
      const { y, h } = lay[i],
        cy = y + h / 2,
        isG = it.t === 'g',
        d = isG ? it.g : it.r,
        ab = !isG && absent(d),
        s0 = ab ? null : d[kS],
        f0 = ab ? null : d[kF],
        ink = lvlKey(it) ? rowInk(it) : null,
        wb = isG || d.kind === 'WBS';
      const sel = !isG && state.sel.has(d.id),
        ov = k => side === 'ab' && !isG && (k === 's' ? d.ovS : d.ovF);
      const dt = (v, xx, k) =>
        `<text x="${xx}" y="${cy + 4}" font-family="${FM}" font-size="11.5" ${ov(k) ? `font-weight="700" fill="${OVCOL}"` : `fill="${ink || (v == null ? C.muted : C.ink)}"`}>${v == null ? '—' : fD(v)}</text>`;
      const id = idOf(it),
        nm = nmOf(it),
        font = wb ? GFONT : NAMEFONT,
        maxL = Math.max(1, Math.floor((h - 8) / LH)),
        wr = wrapText(nm, NW - 10, font),
        lines =
          wr.length > maxL
            ? [...wr.slice(0, maxL - 1), fitText(wr.slice(maxL - 1).join(' '), NW - 10, font)]
            : wr;
      const y0 = cy - ((lines.length - 1) * LH) / 2 + 4,
        cu = side === 'ab' && !isG && d.custom;
      const nmT = ab
        ? `<text x="${xN}" y="${cy + 4}" font-family="${FB}" font-size="11.5" font-style="italic" fill="${C.muted}">not in the ${lab.toLowerCase()} programme</text>`
        : `<text font-family="${FB}" font-size="12" ${wb ? 'font-weight="700"' : ''} fill="${ink || C.ink}">${lines.map((l, k) => `<tspan x="${xN}" y="${y0 + k * LH}">${esc(l)}</tspan>`).join('')}</text>`;
      lb.push(
        `<g data-r="${i}"${sel ? ' class="sel"' : ''}><rect class="rb" x="0" y="${y}" width="${lw}" height="${h}" fill="${rowFill(it)}"/><text x="${xI}" y="${cy + 4}" font-family="${FM}" font-size="11.5" ${wb ? 'font-weight="600"' : ''} fill="${ink || C.ink}">${cu ? `<tspan fill="${CACOL}" font-weight="700">✚ </tspan>` : ''}${esc(fitText(id, IDW - 10 - (cu ? 14 : 0), IF))}</text>${nmT}${showD ? dt(s0, xS, 's') + dt(f0, xF, 'f') : ''}<title>${esc([id, nm].filter(Boolean).join(' '))}</title><line x1="0" x2="${lw}" y1="${y + h - 0.5}" y2="${y + h - 0.5}" stroke="${C['rule-soft']}"/></g>`
      );
      if (!showB || !ok || (s0 == null && f0 == null)) return;
      const tt = `<title>${esc([id, nm].filter(Boolean).join(' '))}: ${lab.toLowerCase()} ${s0 != null ? fD(s0) : '—'} – ${f0 != null ? fD(f0) : '—'}</title>`;
      const B = [`<g data-r="${i}"${sel ? ' class="sel"' : ''}>`];
      if (!isG && d[kM]) {
        const v = s0 ?? f0;
        B.push(dg(x(v + 0.5), cy, 6, side === 'ap' ? C['planned-tint'] : C.built, col));
      } else if (s0 != null && f0 != null) {
        const a = x(s0),
          w = Math.max(2, x(f0 + 1) - a);
        B.push(
          wb
            ? `<rect x="${a}" y="${cy - 3.5}" width="${w}" height="7" fill="${C.summary}"/>`
            : `<rect x="${a}" y="${cy - 6}" width="${w}" height="12" rx="1.5" fill="${tint}" stroke="${col}" stroke-width="1.1"/>`
        );
      } else if (s0 != null) {
        const a = x(s0),
          w = Math.max(6, DD != null && DD >= s0 ? x(DD + 1) - a : 3 * ppd);
        B.push(
          `<rect x="${a}" y="${cy - 6}" width="${w}" height="12" fill="${wb ? C.summary : tint}" opacity=".5"/>`
        );
      } else {
        B.push(dg(x(f0 + 0.5), cy, 5, C.surface, col));
      }
      if (cu) {
        const a = x(s0 ?? f0),
          w = Math.max(6, x((f0 ?? s0) + 1) - a);
        B.push(
          `<rect x="${a - 2}" y="${cy - 8}" width="${w + 4}" height="16" fill="none" stroke="${CACOL}" stroke-width="1.3" stroke-dasharray="4 2"/>`
        );
      }
      B.push(tt + '</g>');
      bb.push(B.join(''));
    });
    {
      let dx = xN - 6;
      const dv = [`<line x1="${dx}" x2="${dx}" y1="0" y2="${H}" stroke="${C['rule-soft']}"/>`];
      if (showD) {
        dx = xS - 6;
        dv.push(`<line x1="${dx}" x2="${dx}" y1="0" y2="${H}" stroke="${C.rule}"/>`);
      }
      lb.push(dv.join(''));
    }
    const SY = o.mirSync !== false;
    sc.classList.toggle('free', !SY);
    const g = $('#mirGrid'),
      sb = SY ? Math.max(0, $('#scroller').offsetHeight - $('#scroller').clientHeight) : 0;
    g.style.gridTemplateColumns = showB ? `${lw}px ${W}px` : `${lw}px`;
    g.style.paddingBottom = sb + 'px';
    g.innerHTML =
      `<div class="corner mircorner" style="position:sticky;height:${HEAD}px"><svg width="${lw}" height="${HEAD}" viewBox="0 0 ${lw} ${HEAD}">${cn.join('')}</svg>${ctl}</div>` +
      (showB
        ? `<div class="thead"><svg width="${W}" height="${HEAD}" viewBox="0 0 ${W} ${HEAD}">${th.join('')}</svg></div>`
        : '') +
      `<div class="lbody"><svg width="${lw}" height="${H}" viewBox="0 0 ${lw} ${H}">${lb.join('')}</svg></div>` +
      (showB
        ? `<div class="tbody"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bb.join('')}</svg></div>`
        : '');
    if (SY) sc.scrollTop = $('#scroller').scrollTop;
  }
  /** Turns the split view on or off. */
  function mirToggle(on) {
    state.opts.mirror = on;
    saveOpts();
    state.fit = true;
    const sc = $('#scroller'),
      t = sc.scrollTop;
    render();
    sc.scrollTop = t;
    $('#mirScroller').scrollTop = t;
  }
  $('#btnMirror').addEventListener('click', () => mirToggle(!state.opts.mirror));
  $('#mirGrid').addEventListener('change', e => {
    if (e.target.id === 'mirSide') {
      state.opts.mirSide = e.target.value;
      saveOpts();
      renderMirror();
    }
    if (e.target.id === 'mirCols') {
      state.opts.mirCols = e.target.value;
      saveOpts();
      renderMirror();
    }
  });
  $('#mirGrid').addEventListener('click', e => {
    if (e.target.closest('#mirClose')) {
      mirToggle(false);
      return;
    }
    if (e.target.closest('#mirSync')) {
      state.opts.mirSync = state.opts.mirSync === false;
      saveOpts();
      const B = $('#mirScroller'),
        t = B.scrollTop;
      renderMirror();
      if (state.opts.mirSync) {
        $('#mirScroller').scrollTop = $('#scroller').scrollTop;
      } else $('#mirScroller').scrollTop = t;
      toast(state.opts.mirSync ? 'Panel scrolls with the chart' : 'Panel scrolls independently');
      return;
    }
    if (e.target.closest('.mirctl')) return;
    const g = e.target.closest('[data-r]');
    if (!g) return;
    const i = +g.dataset.r,
      it = state.items[i];
    if (!it || it.t !== 'a') return;
    const id = it.r.id,
      on = !state.sel.has(id);
    on ? state.sel.add(id) : state.sel.delete(id);
    document
      .querySelectorAll(`#grid g[data-r="${i}"],#mirGrid g[data-r="${i}"]`)
      .forEach(n => n.classList.toggle('sel', on));
    syncClearSel();
    if (state.opts.logicScope !== 'all' && state.opts.logic !== 'off') {
      const sc = $('#scroller'),
        l = sc.scrollLeft,
        t = sc.scrollTop;
      render();
      sc.scrollLeft = l;
      sc.scrollTop = t;
    }
  });
  {
    let lock = 0;
    const A = $('#scroller'),
      B = $('#mirScroller');
    A.addEventListener(
      'scroll',
      () => {
        if (lock === 2) {
          lock = 0;
          return;
        }
        if ($('#mirror').hidden || state.opts.mirSync === false) return;
        if (B.scrollTop !== A.scrollTop) {
          lock = 1;
          B.scrollTop = A.scrollTop;
        }
      },
      { passive: true }
    );
    B.addEventListener(
      'scroll',
      () => {
        if (lock === 1) {
          lock = 0;
          return;
        }
        if (state.opts.mirSync === false) return;
        if (A.scrollTop !== B.scrollTop) {
          lock = 2;
          A.scrollTop = B.scrollTop;
        }
      },
      { passive: true }
    );
  }
  (function () {
    const h = $('#mirRz');
    let d = null;
    const set = px => {
      const W = $('#mirror').parentElement.getBoundingClientRect().width || 1;
      state.opts.mirW = Math.round(Math.max(12, Math.min(60, (px / W) * 100)) * 10) / 10;
      $('#mirror').style.setProperty('--mirw', state.opts.mirW + '%');
    };
    const done = () => {
      saveOpts();
      state.fit = true;
      const sc = $('#scroller'),
        t = sc.scrollTop;
      render();
      sc.scrollTop = t;
    };
    h.addEventListener('pointerdown', e => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      d = { x: e.clientX, w: $('#mirror').getBoundingClientRect().width };
      h.classList.add('on');
    });
    h.addEventListener('pointermove', e => {
      if (d) set(d.w + e.clientX - d.x);
    });
    const end = () => {
      if (!d) return;
      d = null;
      h.classList.remove('on');
      done();
    };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
    h.addEventListener('dblclick', () => {
      state.opts.mirW = 25;
      $('#mirror').style.setProperty('--mirw', '25%');
      done();
    });
    h.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      state.opts.mirW = Math.max(
        12,
        Math.min(60, (+state.opts.mirW || 25) + (e.key === 'ArrowRight' ? 2 : -2))
      );
      $('#mirror').style.setProperty('--mirw', state.opts.mirW + '%');
      done();
    });
  })();

  /* ========================================================================================================
   * 14. SUMMARY CARDS
   * --------------------------------------------------------------------------------------------------------
   * The cards above the chart: activities matched, later than planned, median and greatest variance.
   * ====================================================================================================== */
  /** Median of a list of numbers. */
  function median(a) {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y),
      m = s.length >> 1;
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  }
  /** Summary cards when one programme is shown. */
  function renderSummarySingle(el) {
    const rs = state.rows,
      act = rs.filter(r => r.kind !== 'WBS'),
      nW = rs.length - act.length,
      ms = act.filter(r => r.atype === 'TT_Mile' || r.atype === 'TT_FinMile' || r.abMs).length,
      R = state.res.ab;
    const t = (k, n, c, s) =>
      `<div class="stat"><span class="k">${k}</span><span class="n ${c || ''}">${n}</span><span class="s">${s}</span></div>`;
    const st = k => act.filter(r => r.abStat === k).length,
      done = st('TK_Complete'),
      prog = st('TK_Active'),
      ns = act.length - done - prog;
    const s0 = minOf(act.map(r => r.bS)),
      f0 = maxOf(act.map(r => r.bF)),
      ffc = act.some(r => r.fc && r.bF === f0);
    const nc = act.filter(r => r.critAB).length;
    el.innerHTML =
      t(
        'Activities',
        act.length,
        '',
        `${ms} milestone${ms === 1 ? '' : 's'}${nW ? ` · plus ${nW} WBS components` : ''}`
      ) +
      t('Start', s0 != null ? fD(s0) : '—', '', R.proj && R.proj.code ? esc(R.proj.code) : '') +
      t(
        'Finish',
        f0 != null ? fD(f0) + (ffc ? ' fcst' : '') : '—',
        '',
        ffc ? 'forecast' : 'latest finish shown'
      ) +
      t(
        'Progress',
        `${done} / ${act.length}`,
        '',
        `${done} complete · ${prog} in progress · ${ns} not started`
      ) +
      t('Data date', R.dd != null ? fD(R.dd) : '—', '', `${nc} critical (${esc(critDesc('ab'))})`);
  }
  /** Summary cards above the chart (matched, later than planned, median and greatest variance). */
  function renderSummary() {
    if (state.single && state.res) {
      renderSummarySingle($('#summary'));
      return;
    }
    const rs = state.rows.filter(r => !r.abOnly && !r.apOnly),
      U = unit(),
      el = $('#summary');
    if (!rs.length && !state.apOnly.length) {
      el.innerHTML = '';
      return;
    }
    const nW = rs.filter(r => r.kind === 'WBS').length;
    const act = nW ? rs.filter(r => r.kind !== 'WBS') : rs;
    const fin = act.filter(r => r.dF != null && !r.fc),
      fcs = act.filter(r => r.fc);
    const late = fin.filter(r => r.dF > 0).length,
      early = fin.filter(r => r.dF < 0).length,
      ont = fin.filter(r => r.dF === 0).length,
      open = act.length - fin.length,
      fcl = fcs.filter(r => r.dF > 0).length;
    const med = median(fin.map(r => r.dF));
    const worst = fin.reduce((m, r) => (!m || r.dF > m.dF ? r : m), null);
    const aF = maxOf(rs.map(r => r.aF)),
      bF = maxOf(rs.map(r => r.bF)),
      bFfc = rs.some(r => r.fc && r.bF === bF);
    CUR = null;
    const ov = diff(aF, bF);
    const t = (k, n, c, s, title) =>
      `<div class="stat"${title ? ` title="${esc(title)}"` : ''}><span class="k">${k}</span><span class="n ${c || ''}">${n}</span><span class="s">${s}</span></div>`;
    el.innerHTML =
      t(
        'Activities matched',
        act.length,
        '',
        `${state.manualStat && state.manualStat.n ? `${state.manualStat.n} manually · ` : ''}${state.nameStat && state.nameStat.n ? `${state.nameStat.n} on name · ` : ''}${nW ? `plus ${nW} WBS components · ` : ''}${state.apOnly.length} as-planned only · ${state.abOnly.length} as-built only`
      ) +
      t(
        'Finished later than planned',
        late,
        late ? 'late' : '',
        `${early} earlier · ${ont} as planned${open ? ` · ${open} without actual finish` : ''}${fcs.length ? ` (${fcl} forecast late)` : ''}`
      ) +
      t(
        'Median finish variance',
        med == null ? '—' : sg(med) + ' ' + U,
        cls(med),
        `across ${fin.length} completed activit${fin.length === 1 ? 'y' : 'ies'}`
      ) +
      t(
        'Greatest finish delay',
        worst && worst.dF > 0 ? sg(worst.dF) + ' ' + U : '—',
        worst && worst.dF > 0 ? 'late' : '',
        worst && worst.dF > 0 ? esc(worst.id + ' · ' + dispName(worst.name)) : 'No activity finished late',
        worst ? worst.id + ' ' + worst.name : ''
      ) +
      t(
        'Latest finish',
        ov == null ? '—' : sg(ov) + ' ' + U + (bFfc ? ' fcst' : ''),
        cls(ov),
        `AP ${fD(aF)} → AB ${fD(bF)}${bFfc ? ' (forecast)' : ''}${state.dataDate != null ? ` · data date ${fD(state.dataDate)}` : ''}`,
        `Latest as-planned and as-built finish dates${state.dataDate != null ? `; data date of the as-built programme ${fD(state.dataDate)}` : ''}`
      );
  }

  /* ========================================================================================================
   * 15. MANUAL MATCHING
   * --------------------------------------------------------------------------------------------------------
   * The manual matching view and drawer: tables of unmatched activities, the current selection, the list of
   * matches, and adding, merging, editing and saving matches.
   * ====================================================================================================== */
  /** Table of unmatched activities for one side of the manual matching view. */
  function listTable(arr, side, mt) {
    if (!arr.length) return '<p class="none">None.</p>';
    const LIM = 5000,
      shown = arr.slice(0, LIM),
      ms = (state.mSel || {})[side] || new Set();
    return `<div class="tbl mmtbl"><table><thead><tr><th>Activity ID</th><th>Activity name</th><th>Type</th><th>Start</th><th>Finish</th>${mt ? '<th>Matched to</th>' : ''}</tr></thead><tbody>${shown
      .map(r => {
        const can = side && r.kind !== 'WBS';
        return `<tr${can ? ` draggable="true" data-mm="${side}" data-k="${esc(r.key)}" data-q="${esc((r.id + ' ' + r.name).toLowerCase())}" data-id="${esc(r.id)}" title="Click to select for manual matching, or drag onto an activity in the other list to match them"` : ` data-q="${esc((r.id + ' ' + r.name).toLowerCase())}" data-id="${esc(r.id)}"`}${can && ms.has(r.key) ? ' class="mmsel"' : ''}><td class="m">${esc(r.id)}</td><td>${esc(r.name)}</td><td>${esc(r.kind === 'WBS' ? 'WBS' : ATYPE[r.atype] || r.atype || '')}</td><td class="m">${fD(r.s)}</td><td class="m">${fD(r.f)}</td>${mt ? `<td class="m mut">${esc(mt.get(r.key) || '—')}</td>` : ''}</tr>`;
      })
      .join(
        ''
      )}</tbody></table></div>${arr.length > LIM ? `<p class="none">and ${arr.length - LIM} more.</p>` : ''}`;
  }
  /** For each activity, what it is matched to (and how), for the matching tables. */
  function mmMatchedTo() {
    const ap = new Map(),
      ab = new Map(),
      add = (m, k, v) => {
        const x = m.get(k);
        m.set(k, x ? x + ', ' + v : v);
      },
      how = { manual: ' (manual)', name: ' (name)' };
    for (const r of state.rows) {
      if (r.abOnly || r.kind === 'WBS') continue;
      const ak = r.apId != null ? normId(r.apId) : r.key,
        bk = r.abId != null ? normId(r.abId) : r.key,
        h = how[r.match] || ' (ID)';
      add(ap, ak, (r.abId || r.id).replace(/ \[.*$/, '') + h);
      add(ab, bk, (r.apId || r.id).replace(/ \[.*$/, '') + h);
    }
    return { ap, ab };
  }
  /** Programme record of a key on one side. */
  function mmRec(side, k) {
    return state.res && state.res[side] ? state.res[side].recs.get(k) : null;
  }
  /** HTML of the manual matching panel (the current selection and the Match button). */
  function mmPanel() {
    const M = state.manual || [],
      sel = state.mSel || {},
      pickArr = (arr, S) => (S ? arr.filter(r => S.has(r.key)) : []);
    const A = [...(sel.ap || [])].map(k => mmRec('ap', k)).filter(Boolean),
      B = [...(sel.ab || [])].map(k => mmRec('ab', k)).filter(Boolean),
      ok = A.length && B.length && (A.length === 1 || B.length === 1);
    const recOf = (side, id) => {
      const R = state.res && state.res[side];
      return R ? R.recs.get(normId(id)) : null;
    };
    const pick = (arr, side) =>
      arr.length
        ? `<span class="mmpick">${arr.map(r => `<span><b class="m">${esc(r.id)}</b> ${esc(dispName(r.name || ''))}</span>`).join('')}</span>`
        : `<span class="mmpick none">Select one or more activities in the ${side} list below</span>`;
    const nm = (side, ids) =>
      ids
        .map(id => {
          const r = recOf(side, id);
          return `<span><b class="m">${esc(id)}</b> ${esc(r ? dispName(r.name || '') : '(not found)')}</span>`;
        })
        .join('');
    const kindTxt = m => {
      const a = mmArr(m.ap).length,
        b = mmArr(m.ab).length;
      return `${a} to ${b}`;
    };
    const ED = state.mmEdit != null && M[state.mmEdit] ? state.mmEdit : null;
    const nmx = (side, ids, i) =>
      ids
        .map(id => {
          const r = recOf(side, id);
          return `<span><b class="m">${esc(id)}</b> ${esc(r ? dispName(r.name || '') : '(not found)')}${ids.length > 1 && ED == null ? `<button class="mmx" type="button" data-mmrm="${i}|${side}|${esc(id)}" title="Remove ${esc(id)} from this match" aria-label="Remove ${esc(id)} from this match">×</button>` : ''}</span>`;
        })
        .join('');
    const pickx = (arr, side, sd) =>
      arr.length
        ? `<span class="mmpick">${arr.map(r => `<span><b class="m">${esc(r.id)}</b> ${esc(dispName(r.name || ''))}<button class="mmx" type="button" data-mmun="${sd}|${esc(r.key)}" title="Deselect ${esc(r.id)}" aria-label="Deselect ${esc(r.id)}">×</button></span>`).join('')}</span>`
        : `<span class="mmpick none">Select one or more activities in the ${side} list below</span>`;
    return mmSummary();
    return `<div class="card mmcard"><div class="cardhead"><h2>Manual matching</h2><span class="mmbtns"><button class="btn small" type="button" data-mmact="save"${M.length ? '' : ' disabled'}>Save matches…</button><button class="btn small" type="button" data-mmact="load">Load matches…</button><button class="btn small" type="button" data-mmact="clear"${M.length ? '' : ' disabled'}>Remove all</button></span></div>
  <p class="sub">Pair as-planned activities with as-built activities that represent the same work, where matching on Activity ID or name has left them unmatched or has paired them wrongly. Click to select in the lists below, or drag an activity onto one in the other list; click again to deselect. One activity may be matched to several on the other side (for example, a planned activity split into stages); each of the several is then compared separately against the single counterpart. Manual matches are applied first and take precedence over matching on Activity ID or name; they are kept for this pair of projects in this browser, and can be saved to a file and loaded again.</p>
  <label class="chk mmall"><input type="checkbox" data-mmact="all"${state.mmAll ? ' checked' : ''}> Include activities already matched (on Activity ID, name or manually) in the lists below; a manual match takes precedence over any existing match</label>
  ${ED != null ? `<p class="mmedithd"><b>Editing match ${ED + 1}</b> (${esc(mmTxt(M[ED]))}). Click activities in the lists below to add them to the match or take them out, or use × to take one out here; then click Update match.</p>` : ''}
  <div class="mmrow${ED != null ? ' mmediting' : ''}"><span class="mmside">As-planned</span>${pickx(A, 'as-planned', 'ap')}<span class="mmarrow">↔</span><span class="mmside">As-built</span>${pickx(B, 'as-built', 'ab')}<span class="mmgo">${A.length > 1 && B.length > 1 ? '<span class="late mmwarn">Select a single activity on one side</span>' : ''}${ED != null ? `<button class="btn small" type="button" data-mmact="cancel">Cancel</button><button class="btn primary small" type="button" data-mmact="update"${ok ? '' : ' disabled'}>Update match${ok && (A.length > 1 || B.length > 1) ? ` (${A.length} to ${B.length})` : ''}</button>` : `<button class="btn primary small" type="button" data-mmact="match"${ok ? '' : ' disabled'}>Match${ok && (A.length > 1 || B.length > 1) ? ` (${A.length} to ${B.length})` : ''}</button>`}</span></div>
  ${M.length ? `<div class="tbl"><table><thead><tr><th>As-planned</th><th></th><th>As-built</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>${M.map((m, i) => `<tr${i === ED ? ' class="mmediting"' : ''}><td class="mmlist">${nmx('ap', mmArr(m.ap), i)}</td><td>↔</td><td class="mmlist">${nmx('ab', mmArr(m.ab), i)}</td><td>${kindTxt(m)}</td><td class="${m._ok ? '' : 'late'}">${m._ok ? 'Applied' : 'Not applied'}</td><td class="mmact">${m._ok ? `<button class="btn small" type="button" data-mmrel="${i}" title="Open the Relationships page for this match">Relationships…</button>` : ''}${i === ED ? '<span class="mut">Editing…</span>' : `<button class="btn small" type="button" data-mmedit="${i}" title="Load this match into the selection above to add or take out activities">Edit</button><button class="btn small" type="button" data-mmdel="${i}" title="Remove this match">Remove</button>`}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <input type="file" id="mmFile" accept=".json,application/json" hidden></div>`;
  }
  /** Programme record of an Activity ID on one side. */
  function mmRecOfId(side, id) {
    const R = state.res && state.res[side];
    return R ? R.recs.get(normId(id)) : null;
  }
  /** HTML of the list of manual matches. */
  function mmSummary() {
    const M = state.manual || [],
      ED = state.mmEdit != null && M[state.mmEdit] ? state.mmEdit : null;
    const nmx = (side, ids, i) =>
      ids
        .map(id => {
          const r = mmRecOfId(side, id);
          return `<span><b class="m">${esc(id)}</b> ${esc(r ? dispName(r.name || '') : '(not found)')}${ids.length > 1 && ED == null ? `<button class="mmx" type="button" data-mmrm="${i}|${side}|${esc(id)}" title="Take ${esc(id)} out of this match" aria-label="Take ${esc(id)} out of this match">×</button>` : ''}</span>`;
        })
        .join('');
    return `<div class="card mmcard"><div class="cardhead"><h2>Manual matches</h2><span class="mmbtns"><button class="btn small primary" type="button" data-mmact="drawer">Open matching drawer</button><button class="btn small" type="button" data-mmact="save"${M.length ? '' : ' disabled'}>Save matches…</button><button class="btn small" type="button" data-mmact="load">Load matches…</button><button class="btn small" type="button" data-mmact="clear"${M.length ? '' : ' disabled'}>Remove all</button><button class="btn small" type="button" data-mmact="close">Close</button></span></div>
  <p class="sub">Manual matches pair as-planned activities with as-built activities that represent the same work, where matching on Activity ID or name has left them unmatched or paired them wrongly. They are applied first and take precedence over matching on Activity ID or name, and are kept for this pair of projects in this browser. To make a new match, open the matching drawer on the Gantt chart and drag activities into it. <b>Check</b> shows a match's activities on the Gantt chart; <b>Edit</b> loads it into the drawer.</p>
  ${M.length ? `<div class="tbl"><table><thead><tr><th>#</th><th>As-planned</th><th></th><th>As-built</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>${M.map((m, i) => `<tr${i === ED ? ' class="mmediting"' : ''}><td class="m">${i + 1}</td><td class="mmlist">${nmx('ap', mmArr(m.ap), i)}</td><td>↔</td><td class="mmlist">${nmx('ab', mmArr(m.ab), i)}</td><td>${mmArr(m.ap).length} to ${mmArr(m.ab).length}</td><td class="${m._ok ? '' : 'late'}">${m._ok ? 'Applied' : 'Not applied'}</td><td class="mmact"><button class="btn small" type="button" data-mmchk="${i}" title="Show this match's activities on the Gantt chart">Check</button>${m._ok ? `<button class="btn small" type="button" data-mmrel="${i}" title="Open the Relationships page for this match">Relationships…</button>` : ''}${i === ED ? '<span class="mut">Editing in the drawer…</span>' : `<button class="btn small" type="button" data-mmedit="${i}" title="Load this match into the matching drawer to add or take out activities">Edit</button><button class="btn small" type="button" data-mmdel="${i}" title="Remove this match">Remove</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No manual matches have been made for these programmes.</p>'}
  <input type="file" id="mmFile" accept=".json,application/json" hidden></div>`;
  }
  /** HTML of the matching drawer beside the chart. */
  function mmDrawerHTML() {
    const M = state.manual || [],
      S = state.mSel || {},
      ED = state.mmEdit != null && M[state.mmEdit] ? state.mmEdit : null;
    const A = [...(S.ap || [])].map(k => mmRec('ap', k)).filter(Boolean),
      B = [...(S.ab || [])].map(k => mmRec('ab', k)).filter(Boolean),
      ok = A.length && B.length && (A.length === 1 || B.length === 1);
    const chips = (arr, sd) =>
      arr
        .map(
          r =>
            `<div class="mmd-chip"><b>${esc(r.id)}</b><span>${esc(dispName(r.name || ''))}</span><button class="mmx" type="button" data-mmun="${sd}|${esc(r.key)}" title="Take ${esc(r.id)} out" aria-label="Take ${esc(r.id)} out">×</button></div>`
        )
        .join('');
    const box = (sd, arr, lbl) =>
      `<div class="mmd-box" data-mmdrop="${sd}"><div class="mmd-t">${lbl}</div>${arr.length ? chips(arr, sd) : `<div class="mmd-ph">Drag ${lbl.toLowerCase()} activities here from the Gantt chart, or enter their Activity IDs below</div>`}<div class="mmd-add"><input type="text" data-mmadd="${sd}" list="mmdl-${sd}" placeholder="Activity ID(s)" aria-label="Add ${lbl.toLowerCase()} activities by Activity ID" title="Type an Activity ID (suggestions appear as you type) and press Enter or Add. Several IDs can be entered at once, separated by commas or spaces."><button class="btn small" type="button" data-mmact="add" data-side="${sd}">Add</button></div></div>`;
    const N = x => normId(x),
      notes = [];
    if (A.length > 1 && B.length > 1)
      notes.push(
        '<li class="late">A match can have several activities on one side only. Take out activities until one side has a single activity.</li>'
      );
    if (A.length + B.length && (!A.length || !B.length))
      notes.push(
        `<li>Add ${A.length ? 'the as-built' : 'the as-planned'} activit${(A.length ? A : B).length > 1 ? 'y' : 'y or activities'} to complete the match.</li>`
      );
    const curI = [],
      curN = [];
    for (const [sd, arr] of [
      ['ap', A],
      ['ab', B]
    ])
      for (const r of arr) {
        const i = M.findIndex((m, j) => j !== ED && mmArr(m[sd]).some(x => N(x) === N(r.id)));
        if (i >= 0) {
          notes.push(`<li>${esc(r.id)} is already in manual match ${i + 1} (${esc(mmTxt(M[i]))}).</li>`);
          continue;
        }
        const row = state.rows.find(
          q => q.match !== 'manual' && (sd === 'ap' ? q.apKey : q.abKey) === r.key && !q.abOnly && !q.apOnly
        );
        if (row)
          (row.match === 'name' ? curN : curI).push(
            row.match === 'name' ? `${r.id} (to ${(sd === 'ap' ? row.abId : row.apId) || row.id})` : r.id
          );
      }
    if (curI.length)
      notes.push(
        `<li>Currently matched on Activity ID: ${esc(curI.join(', '))}. The manual match will take precedence.</li>`
      );
    if (curN.length)
      notes.push(
        `<li>Currently matched on activity name: ${esc(curN.join(', '))}. The manual match will take precedence.</li>`
      );
    if (ok && ED == null) {
      const na = A.map(r => r.id),
        nb = B.map(r => r.id);
      const i = M.findIndex(e => {
        const ea = mmArr(e.ap),
          eb = mmArr(e.ab);
        return (
          (na.length === 1 && ea.length === 1 && N(na[0]) === N(ea[0])) ||
          (nb.length === 1 && eb.length === 1 && N(nb[0]) === N(eb[0]))
        );
      });
      if (i >= 0)
        notes.push(`<li>Apply will add these to manual match ${i + 1} rather than create a new match.</li>`);
    }
    const o = state.opts;
    return `<div class="mmd-head"><h2>Manual matching</h2><button class="mmx" type="button" data-mmact="hide" title="Close the drawer" aria-label="Close the matching drawer">×</button></div>
  <p class="mmd-hint">Drag activity rows from the Gantt chart into the boxes (selected rows are dragged together), or type Activity IDs into a box and press Enter. A matched row contributes its as-planned or as-built activity, according to the box it is dropped in.</p>
  <div class="mmd-show"><label class="chk"><input type="checkbox" data-mmact="aponly"${o.aponly ? ' checked' : ''}> Show as-planned-only</label><label class="chk"><input type="checkbox" data-mmact="abonly"${o.abonly ? ' checked' : ''}> Show as-built-only</label></div>
  ${ED != null ? `<div class="mmd-edit"><b>Editing manual match ${ED + 1}</b>: add or take out activities, then Update match, or Reset to leave it unchanged.</div>` : ''}
  ${box('ap', A, 'As-planned')}${box('ab', B, 'As-built')}
  <div class="mmd-sum"><div class="mmd-t">Summary</div>${A.length || B.length ? `<div class="mmd-pair">${esc(A.map(r => r.id).join(' + ') || '…')} ↔ ${esc(B.map(r => r.id).join(' + ') || '…')}${ok ? ` <span class="mut">(${A.length} to ${B.length})</span>` : ''}</div>` : '<div class="mut">Nothing selected yet.</div>'}${notes.length ? `<ul>${notes.join('')}</ul>` : ''}<div class="mut">${M.length} manual match${M.length === 1 ? '' : 'es'} so far. <a href="#" data-mmact="summary">View all</a></div></div>
  <div class="mmd-foot"><button class="btn" type="button" data-mmact="reset"${A.length || B.length || ED != null ? '' : ' disabled'}>Reset</button><button class="btn primary" type="button" data-mmact="apply"${ok ? '' : ' disabled'}>${ED != null ? 'Update match' : 'Apply'}</button></div>`;
  }
  /** Fills the Activity ID suggestion lists used by the matching, override and custom activity inputs. */
  function mmDatalists() {
    if (!state.res || state._mmdlFor === state.res) return;
    state._mmdlFor = state.res;
    let h = $('#mmDL');
    if (!h) {
      h = document.createElement('div');
      h.id = 'mmDL';
      h.hidden = true;
      document.body.appendChild(h);
    }
    h.innerHTML = ['ap', 'ab']
      .map(
        sd =>
          `<datalist id="mmdl-${sd}">${[...state.res[sd].recs.values()]
            .filter(r => r.kind !== 'WBS')
            .map(r => `<option value="${esc(r.id)}">${esc(dispName(r.name || ''))}</option>`)
            .join('')}</datalist>`
      )
      .join('');
  }
  /** Adds activities to one side of the matching drawer from typed IDs. */
  function mmAddIds(sd, txt) {
    const R = state.res && state.res[sd];
    if (!R) return;
    const toks = String(txt || '')
      .split(/[\s,;]+/)
      .map(t => t.trim())
      .filter(Boolean);
    if (!toks.length) return;
    const S = state.mSel || (state.mSel = {}),
      set = S[sd] || (S[sd] = new Set()),
      bad = [],
      wbs = [];
    let n = 0;
    for (const t of toks) {
      let r = R.recs.get(normId(t));
      if (!r) {
        const u = t.toUpperCase();
        for (const x of R.recs.values())
          if (String(x.id).toUpperCase() === u) {
            r = x;
            break;
          }
      }
      if (!r) {
        bad.push(t);
        continue;
      }
      if (r.kind === 'WBS') {
        wbs.push(t);
        continue;
      }
      if (!set.has(r.key)) {
        set.add(r.key);
        n++;
      }
    }
    mmDrawerRender();
    const inp = $(`#mmDrawer input[data-mmadd="${sd}"]`);
    if (inp) {
      if (bad.length || wbs.length) inp.value = bad.concat(wbs).join(' ');
      inp.focus();
    }
    const P = sd === 'ap' ? 'as-planned' : 'as-built';
    if (bad.length) toast(`Not found in the ${P} programme: ${bad.join(', ')}`);
    else if (wbs.length)
      toast(
        `${wbs.join(', ')} ${wbs.length === 1 ? 'is a WBS element' : 'are WBS elements'}, not ${wbs.length === 1 ? 'an activity' : 'activities'}`
      );
  }
  /** Draws the matching drawer. */
  function mmDrawerRender() {
    const d = $('#mmDrawer');
    if (!d) return;
    mmDatalists();
    const on = !!state.mmDrawer && !state.single && !!state.res;
    d.hidden = !on;
    document.body.classList.toggle('mmdrawer-on', on);
    const b = $('#btnMatch');
    if (b) {
      b.setAttribute('aria-pressed', on);
      b.classList.toggle('on', on);
    }
    if (on) d.innerHTML = mmDrawerHTML();
  }
  /** Opens or closes the matching drawer. */
  function mmDrawerOpen(open) {
    const was = !!state.mmDrawer;
    state.mmDrawer = open;
    if (state.page !== 'gantt') showPage('gantt', true);
    mmDrawerRender();
    if (was !== open) {
      if (state.fitLock) state.fit = true;
      const sc = $('#scroller'),
        t = sc.scrollTop;
      render();
      sc.scrollTop = t;
    }
  }
  /** Opens the manual matching dialog. */
  function openMatchDlg() {
    renderLower();
    const d = $('#mmDlg');
    if (!d.open) d.showModal();
  }
  /** Adds rows dragged from the chart to one side of the matching drawer. */
  function mmDropRows(rows, sd) {
    const S = state.mSel || (state.mSel = {}),
      set = S[sd] || (S[sd] = new Set());
    let n = 0;
    const skip = [];
    for (const r of rows) {
      if (r.kind === 'WBS') continue;
      const k = sd === 'ap' ? r.apKey : r.abKey;
      if (k == null || (sd === 'ap' && r.abOnly) || (sd === 'ab' && r.apOnly)) {
        skip.push(r.abId || r.apId || r.id);
        continue;
      }
      if (!set.has(k)) {
        set.add(k);
        n++;
      }
    }
    mmDrawerRender();
    if (skip.length)
      toast(
        `${skip.join(', ')} ${skip.length === 1 ? 'is' : 'are'} not in the ${sd === 'ap' ? 'as-planned' : 'as-built'} programme`
      );
  }
  /** Programme key of an Activity ID on one side. */
  function mmKeyOf(side, id) {
    const R = state.res && state.res[side];
    if (!R) return null;
    const r = R.recs.get(normId(id));
    if (r) return r.key;
    for (const x of R.recs.values()) if (x.id === id) return x.key;
    return null;
  }
  /** Makes a manual match record from the two lists of IDs. */
  function mmMake(A, B) {
    return { ap: A.length === 1 ? A[0] : A, ab: B.length === 1 ? B[0] : B };
  }
  /* add a new match to the list, merging it into an existing set that shares its single activity */
  function mmAddMatch(m) {
    const M = state.manual || (state.manual = []),
      na = mmArr(m.ap),
      nb = mmArr(m.ab),
      N = x => normId(x);
    for (const e of M) {
      const ea = mmArr(e.ap),
        eb = mmArr(e.ab);
      let side = null;
      if (na.length === 1 && ea.length === 1 && N(na[0]) === N(ea[0])) side = 'ab';
      else if (nb.length === 1 && eb.length === 1 && N(nb[0]) === N(eb[0])) side = 'ap';
      if (!side) continue;
      const cur = side === 'ab' ? eb : ea,
        add = (side === 'ab' ? nb : na).filter(x => !cur.some(y => N(y) === N(x)));
      if (!add.length) return { merged: e, added: [], dup: true };
      if (side === 'ab' && ea.length > 1 && cur.length + add.length > 1) continue;
      if (side === 'ap' && eb.length > 1 && cur.length + add.length > 1) continue;
      const all = cur.concat(add);
      if (side === 'ab') e.ab = all.length === 1 ? all[0] : all;
      else e.ap = all.length === 1 ? all[0] : all;
      return { merged: e, added: add };
    }
    M.push(m);
    return { merged: null, added: [] };
  }
  /** Starts editing an existing manual match. */
  function mmEditStart(i) {
    const m = state.manual[i];
    if (!m) return;
    state.mmEdit = i;
    const S = { ap: new Set(), ab: new Set() };
    for (const sd of ['ap', 'ab'])
      for (const id of mmArr(m[sd])) {
        const k = mmKeyOf(sd, id);
        if (k != null) S[sd].add(k);
      }
    state.mSel = S;
    const d = $('#mmDlg');
    if (d.open) d.close();
    renderLower();
    mmDrawerOpen(true);
  }
  /** Ends editing a manual match. */
  function mmEditEnd() {
    state.mmEdit = null;
    state.mSel = {};
  }
  /** Saves the manual matches for these programmes. */
  function saveManual() {
    if (state.manualFor)
      store.set(
        state.manualFor,
        (state.manual || []).map(m => ({ ap: m.ap, ab: m.ab }))
      );
  }
  /** Re-runs the comparison after matches, links or custom activities change. */
  function recompare() {
    if (!state.res) return;
    const k = {
      sel: state.sel,
      collapsed: state.collapsed,
      wsel: state.wsel,
      focus: state.focus,
      excl: state.excl,
      cx: state.curveExcl,
      cl: state.curveLabSet,
      lab: state.opts.curveLab,
      dS: state.dS,
      dFoff: state.dFoff,
      fk: state.curveForks,
      wtL: state.opts.wtL,
      acts: state.opts.acts,
      cvMan: state.cvMan,
      cvDrawing: state.cvDrawing
    };
    const sc = $('#scroller'),
      l = sc.scrollLeft,
      t = sc.scrollTop,
      y = window.scrollY;
    compare(state.res.ap, state.res.ab);
    Object.assign(state, {
      sel: k.sel,
      collapsed: k.collapsed,
      wsel: k.wsel,
      focus: k.focus,
      excl: k.excl,
      curveExcl: k.cx,
      curveLabSet: k.cl,
      dS: k.dS,
      dFoff: k.dFoff,
      curveForks: k.fk,
      cvMan: k.cvMan,
      cvDrawing: k.cvDrawing
    });
    state.opts.curveLab = k.lab;
    state.opts.wtL = k.wtL;
    state.opts.acts = k.acts;
    render();
    sc.scrollLeft = l;
    sc.scrollTop = t;
    window.scrollTo(0, y);
  }

  /* ========================================================================================================
   * 16. BASIS OF COMPARISON
   * --------------------------------------------------------------------------------------------------------
   * Builds the numbered statement of how the comparison and chart were prepared (sources, date fields,
   * matching, calendars, filters, overrides, custom activities, delay curve, prospective delay and windows),
   * in Australian legal register, and the source files line.
   * ====================================================================================================== */
  const FIELDNAMES = {
    ap: {
      cur: ['Start', 'Finish'],
      tgt: ['Planned Start', 'Planned Finish'],
      early: ['Early Start', 'Early Finish'],
      late: ['Late Start', 'Late Finish']
    },
    ab: { act: ['Actual Start', 'Actual Finish'], cur: ['Start', 'Finish'] }
  };
  /** Names of the P6 date fields used on each side (for the basis of comparison). */
  function fieldNames() {
    const R = state.res,
      pick = side => {
        const x = R && R[side];
        const f = x && FIELDNAMES[side][x.basis];
        return f || [null, null];
      };
    const [apS, apF] = pick('ap'),
      [abS, abF] = pick('ab');
    return { apS, apF, abS, abF };
  }
  const isLate = h => !!h && /\blate\b|^l[\s_]*(start|finish)|late_/i.test(h);
  /** Two source field names as a pair (start – finish). */
  function srcPair(a, b) {
    return a && b ? `${a} – ${b}` : a || b || '';
  }
  /** Basis of comparison text describing the date overrides and validations. */
  function ovBasis() {
    const O0 = state.ovr || {},
      V = Object.values(O0).filter(o => o.val && !o.s && !o.f),
      O = Object.fromEntries(Object.entries(O0).filter(([k, o]) => o.s || o.f)),
      ks = Object.keys(O);
    const vt = V.length
      ? `The ${state.single ? '' : 'as-built '}dates of ${V.length === 1 ? 'one activity' : V.length + ' activities'} have been checked against the records and validated without change: ${V.map(
          o => `${o.id}${o.note ? ` (${o.note.replace(/[.;\s]+$/, '')})` : ''}`
        )
          .sort()
          .join('; ')}. ${V.length === 1 ? 'It is' : 'They are'} marked on the chart ✓ (row tinted green).`
      : '';
    if (!ks.length) return vt || null;
    const parts = ks
      .map(k => {
        const o = O[k],
          r = ovRec(o.id);
        const f = [
          o.s ? `start ${fD(parseDate(o.s))} (programme ${r ? fD(r.s) : '—'})` : '',
          o.f ? `finish ${fD(parseDate(o.f))} (programme ${r ? fD(r.f) : '—'})` : ''
        ]
          .filter(Boolean)
          .join(' and ');
        return `${o.id}: ${f}${o.note ? `, on the basis of ${o.note.replace(/[.;\s]+$/, '')}` : ''}`;
      })
      .sort();
    return (
      `The ${state.single ? '' : 'as-built '}dates of ${ks.length === 1 ? 'one activity' : ks.length + ' activities'} have been overridden, as directed, in place of the dates recorded in the ${state.single ? '' : 'as-built '}programme: ${parts.join('; ')}. The overridden dates are treated as actual dates in the comparison${state.single ? '' : ', the variances, the delay curve'} and the logic trace, and are marked on the chart (▼), with the programme's own dates shown as a dashed outline.` +
      (vt ? ' ' + vt : '')
    );
  }
  /**
   * The numbered paragraphs of the basis of comparison, with the custom activity, override, prospective
   * delay and window paragraphs inserted.
   */
  function basisItems() {
    const B = basisItems1();
    {
      const ca = caBasis();
      if (ca) {
        const i = B.findIndex(t => /^The delay curve/.test(t));
        if (i < 0) B.push(ca);
        else B.splice(i, 0, ca);
      }
    }
    const ov = ovBasis();
    if (ov) {
      const i = B.findIndex(t => /^The delay curve/.test(t));
      if (i < 0) B.push(ov);
      else B.splice(i, 0, ov);
    }
    {
      const pb = pdBasis();
      if (pb) {
        const i = B.findIndex(t => /^The delay curve/.test(t));
        if (i < 0) B.push(pb);
        else B.splice(i + 1, 0, pb);
      }
    }
    {
      const wb = winBasis();
      if (wb) {
        const i = B.findIndex(t => /^The delay curve/.test(t));
        if (i < 0) B.push(wb);
        else B.splice(i + 1, 0, wb);
      }
    }
    {
      const cc = cvCatBasis();
      if (cc) {
        const i = B.findIndex(t => /^The delay curve/.test(t));
        if (i < 0) B.push(cc);
        else B.splice(i + 1, 0, cc);
      }
    }
    return B;
  }
  /** The basis of comparison paragraphs for one programme or two (calls basisItems0 when comparing). */
  function basisItems1() {
    const B = basisItems0();
    if (!state.single) return B;
    const R = state.res,
      x = R && R.ab,
      p = state.prov && state.prov.ab,
      o = state.opts;
    const drop =
      /^(The as-planned programme comprises|The programmes depicted|The as-planned dates|Activities have been matched|Activities not matched on Activity ID|Each variance|Variances and durations|WBS summary rows have been derived|The delay curve|\d+ manual match)/;
    const fix = t =>
      t
        .replace(
          'Activities without an as-built finish date are shown, but no finish or duration variance is reported for them.',
          'Activities without a finish date are shown from their start only.'
        )
        .replace(
          /Forecast dates are shown as pale bars, and variances calculated on them are marked "fcst"\. They are excluded from the counts of activities finished later or earlier than planned and from the median finish variance\./,
          'Forecast dates are shown as pale bars.'
        )
        .replace(
          /, and compared on their single date; no duration variance is reported for them/,
          ', and shown on their single date'
        )
        .replace(/in each programme/g, 'in the programme')
        .replace(/recorded in the as-built programme/g, 'recorded in the programme')
        .replace(/between the as-built bars/g, 'between the bars')
        .replace(/the as-built logic/g, 'the programme’s logic')
        .replace(/as-built programme/g, 'programme')
        .replace(/in either programme/g, 'in the programme')
        .replace(/the person preparing this comparison/g, 'the person preparing this chart')
        .replace(/between the two programmes/g, '')
        .replace(/\bas-built\s/g, '');
    const bl = x ? BASES.ap[x.basis] || BASES.ab[x.basis] : null;
    const U =
      o.basis === 'wd'
        ? 'working days (Monday to Friday)'
        : o.basis === 'p6'
          ? 'working days on each activity’s own P6 calendar'
          : 'calendar days';
    const head = [
      state.example
        ? 'The programme depicted is illustrative example data generated within this tool in Primavera P6 XER format. It does not relate to any actual project.'
        : `The programme comprises ${x && x.proj ? `project ${x.proj.code}${x.proj.name ? ` (${x.proj.name})` : ''}` : 'the project'} as contained in the Primavera P6 export file "${p ? p.fileName : ''}"${p && p.version ? ` (XER version ${p.version}${p.exported ? `, exported ${p.exported}` : ''})` : ''}${x && x.dd != null ? `, having a data date of ${fD(x.dd)}` : ''}. The data have been read directly from the activity (TASK), work breakdown structure (PROJWBS), relationship (TASKPRED) and calendar (CALENDAR) tables of that file, without modification. The programme is shown on its own; no comparison with another programme has been made.`,
      `The dates shown are ${bl ? bl.desc : '—'}.`,
      ...(o.wbsrows
        ? [
            'WBS summary rows have been derived from the WBS hierarchy recorded in the programme, each spanning the earliest start and latest finish of the activities beneath it.'
          ]
        : []),
      `Durations are expressed in ${U}, and are measured inclusive of both the start and finish dates.`
    ];
    return head.concat(B.filter(t => !drop.test(t)).map(fix));
  }
  /** The basis of comparison paragraphs when comparing two programmes. */
  function basisItems0() {
    const o = state.opts,
      R = state.res || {},
      ap = R.ap,
      ab = R.ab,
      ex = state.example;
    const pj = x =>
      x && x.proj ? `project ${x.proj.code}${x.proj.name ? ` (${x.proj.name})` : ''}` : 'the project';
    const prov = state.prov;
    const src = side => {
      const p = prov && prov[side],
        x = R[side];
      if (!p) return '';
      return `${pj(x)} as contained in the Primavera P6 export file "${p.fileName}"${p.version ? ` (XER version ${p.version}${p.exported ? `, exported ${p.exported}` : ''})` : ''}${x && x.dd != null ? `, having a data date of ${fD(x.dd)}` : ''}`;
    };
    const lagTxt = l =>
      /succ/i.test(l)
        ? 'the successor activity’s calendar'
        : /24/.test(l)
          ? 'a 24-hour day'
          : /proj/i.test(l)
            ? 'the project default calendar'
            : 'the predecessor activity’s calendar';
    const ls = state.linkStat,
      tr = state.trail;
    const a = [
      ex
        ? `The programmes depicted are illustrative example data generated within this tool in Primavera P6 XER format. They do not relate to any actual project.`
        : `The as-planned programme comprises ${src('ap')}. The as-built programme comprises ${src('ab')}. The data have been read directly from the activity (TASK), work breakdown structure (PROJWBS), relationship (TASKPRED) and calendar (CALENDAR) tables of those files, without modification.`,
      `The as-planned dates are taken from the as-planned programme and are ${ap ? BASES.ap[ap.basis].desc : '—'}. The as-built dates are taken from the as-built programme and are ${ab ? BASES.ab[ab.basis].desc : '—'}.${ap && ap.basis === 'late' ? ` The as-planned start and finish dates adopted are late dates. The corresponding variances therefore measure the as-built dates against the latest dates permitted by the as-planned programme's logic without delay to its completion, rather than against its early dates.` : ''}`,
      `Activities have been matched on Activity ID${o.ci ? ', disregarding differences in letter case and surrounding white space' : ', on an exact (case-sensitive) basis after removal of surrounding white space'}. Activities appearing in only one of the two programmes are identified separately and are excluded from the variance figures. Where the activity name, activity type or WBS assignment differs between the two programmes, the as-built description has been adopted. Where the as-built programme gives no activity name, the as-planned name has been used.`,
      ...(state.manualStat && state.manualStat.n
        ? [
            (() => {
              const M = (state.manual || []).filter(m => m._ok),
                nmOf = (side, id) => {
                  const r = state.res[side].recs.get(normId(id));
                  return `${id} (${r ? dispName(r.name || '') : ''})`;
                };
              const one = M.filter(m => mmArr(m.ap).length === 1 && mmArr(m.ab).length === 1),
                grp = M.filter(m => !(mmArr(m.ap).length === 1 && mmArr(m.ab).length === 1));
              const desc = m =>
                `as-planned ${mmArr(m.ap)
                  .map(id => nmOf('ap', id))
                  .join(' and ')} with as-built ${mmArr(m.ab)
                  .map(id => nmOf('ab', id))
                  .join(' and ')}`;
              return (
                `${M.length} manual match${M.length === 1 ? ' has' : 'es have'} been made between activities in the two programmes, at the direction of the person preparing this comparison and on the basis of that person's judgement that the activities represent the same work: ${M.map(desc).join('; ')}. These matches are not derived from the programme data. Manually matched rows are identified in the chart by the symbol ↔ between the as-built and as-planned Activity IDs, and the logic of the as-planned programme has been carried across to the matched as-built activity accordingly.` +
                (grp.length
                  ? ` ${grp.length === 1 ? 'One' : grp.length} of these match${grp.length === 1 ? 'es' : ''} ${grp.length === 1 ? 'pairs' : 'pair'} a single activity in one programme with several in the other (for example, where an as-planned activity was carried out as several as-built activities). In ${grp.length === 1 ? 'that case' : 'those cases'}, each of the several activities is shown on its own row and compared separately against the single counterpart, whose dates are therefore repeated on each row; the rows are numbered within the group (for example [1/2]). The single counterpart is accordingly counted once for each of those rows in the summary figures. Where one as-planned activity is matched to several as-built activities, its as-planned logic is carried across to the first of them only.`
                  : '') +
                ` Manual matches have been applied first, and take precedence over matching on Activity ID${state.nameStat ? ' and on activity name' : ''}.` +
                (state.manualStat.disp && state.manualStat.disp.length
                  ? ` As a result, ${state.manualStat.disp.map(d => `${d.side === 'ab' ? 'as-built' : 'as-planned'} activity ${d.id}`).join(', ')}, which share${state.manualStat.disp.length === 1 ? 's' : ''} an Activity ID with a manually matched activity in the other programme, ${state.manualStat.disp.length === 1 ? 'has' : 'have'} not been matched on that ID and ${state.manualStat.disp.length === 1 ? 'is' : 'are'} treated as appearing in one programme only.`
                  : '')
              );
            })()
          ]
        : []),
      ...(state.ulStat && state.ulStat.n
        ? [
            (() => {
              const U = (state.userLinks || []).filter(u => u._ok),
                f = u =>
                  `${u.f.slice(3)} to ${u.t.slice(3)} (${u.type || 'FS'}${+u.lag ? `, lag ${+u.lag > 0 ? '+' : ''}${+u.lag} d` : ''}${u.note ? `; ${u.note}` : ''})`,
                ab = U.filter(u => u.side === 'ab'),
                ap = U.filter(u => u.side === 'ap');
              return `${U.length} relationship${U.length === 1 ? ' has' : 's have'} been added by the person preparing this comparison that ${U.length === 1 ? 'is' : 'are'} not recorded in either programme, so that the logic may be traced where activities were renumbered, divided or combined between the two programmes: ${[ab.length ? `in the as-built logic, ${ab.map(f).join('; ')}` : '', ap.length ? `in the as-planned logic, ${ap.map(f).join('; ')}` : ''].filter(Boolean).join('; and ')}. Each added relationship reflects that person's judgement of the sequence of the work. Added relationships are drawn as dashed amber links, are distinguished as "added" in the activity details, and are used, together with the recorded relationships, in tracing logic paths and in the delay curve.`;
            })()
          ]
        : []),
      ...(state.nameStat
        ? [
            `Activities not matched on Activity ID have then been matched on activity name${state.nameStat.mode === 'wbs' ? ', but only where the activity is assigned to a WBS element with the same WBS code in both programmes' : ''}. For that purpose, names have been compared disregarding letter case, punctuation and white space, and a milestone has been matched only with a milestone. A name has been used only where it identifies exactly one unmatched activity in each programme; names occurring more than once among the unmatched activities of either programme have not been used. ${state.nameStat.n ? `${state.nameStat.n} activit${state.nameStat.n === 1 ? 'y has' : 'ies have'} been matched in this way. ${state.nameStat.n === 1 ? 'It is' : 'They are'} identified by both Activity IDs (as-built ID ≈ as-planned ID) and ${state.nameStat.n === 1 ? 'has' : 'have'} been included in the variance figures; the correspondence so established rests on the activity name alone and has not otherwise been verified.` : 'No activities were matched in this way.'}${state.nameStat.amb ? ` ${state.nameStat.amb} name${state.nameStat.amb > 1 ? 's were' : ' was'} not used because ${state.nameStat.amb > 1 ? 'they were' : 'it was'} not unique.` : ''}`
          ]
        : []),
      ...(() => {
        const fd = filterDesc(),
          it = (state.items || []).filter(x => x.t === 'a'),
          nx = it.filter(x => state.excl.has(x.r.key)).length,
          tr = state.trail;
        const parts = [];
        if (fd) parts.push(`the rows displayed have been limited as follows: ${fd}`);
        if (o.trailOnly && tr && tr.sel && tr.sel.size)
          parts.push('only the selected activities and the activities on their traced logic are displayed');
        if (nx)
          parts.push(
            `${nx} of the rows displayed ${nx === 1 ? 'has' : 'have'} been excluded from the exported figures and tables`
          );
        return parts.length
          ? [
              `In the chart and in the figures and tables exported from it, ${parts.join('; and ')}. ${it.length - nx} row${it.length - nx === 1 ? ' is' : 's are'} accordingly ${nx ? 'exported' : 'shown'}, of ${state.rows.length} rows in the comparison.`
            ]
          : [];
      })(),
      ...(o.wbsrows
        ? [
            `WBS summary rows have been derived from the WBS hierarchy recorded in each programme. WBS elements have been matched on their WBS code, being the WBS short names beneath the project node joined by full stops; the project node itself has been matched irrespective of its project code. The dates shown for each WBS element are the earliest start and the latest finish of the activities assigned to that element and to the elements beneath it.${ab && ab.basis === 'act' ? ' An as-built finish is shown for a WBS element only where every activity within it has an actual finish (or, in the case of a start milestone, an actual start).' : ''} The outline numbering (WBS path) follows the WBS sequence recorded in the as-built programme.`
          ]
        : []),
      ...(o.aponly && state.apRows && state.apRows.length
        ? [
            `Activities appearing only in the as-planned programme (not matched to an as-built activity) are also shown, identified as "as-planned only", with their as-planned dates. No variance is reported for them.`
          ]
        : []),
      ...(o.abonly && state.abRows && state.abRows.length
        ? [
            `Activities${o.wbsrows ? ' and WBS elements' : ''} appearing only in the as-built programme are also shown, identified as "as-built only", with their as-built dates. No variance is reported for them, and they are excluded from the summary figures.`
          ]
        : []),
      `Each variance is expressed as the as-built value less the corresponding as-planned value. A positive figure indicates that the as-built date occurred later than, or the as-built duration was longer than, the as-planned figure. A negative figure indicates the converse.`,
      o.basis === 'wd'
        ? `Variances and durations are expressed in working days, counting Monday to Friday only. No allowance has been made for public holidays, rostered days off, inclement weather or the calendars recorded in the programmes. Durations are measured inclusive of both the start and finish dates.`
        : o.basis === 'p6'
          ? `Variances and durations are expressed in working days, counted using the P6 calendar assigned to each activity in the as-built programme (or, where none is assigned, the project default calendar), having regard to the working days of the week and the holiday and exception dates recorded in that calendar. Variances for WBS summary rows, group rows, the overall finish and path lengths are counted on the calendar of the relevant row or, failing that, the project default calendar of the as-built programme${state.defCal ? ` ("${state.defCal.name}")` : ''}. A day is treated as a working day if any working hours are assigned to it, and the number of working hours in the day has been disregarded. Durations are measured inclusive of both the start and finish dates and accordingly differ from the P6 Original and At Completion durations, which are recorded in hours.`
          : `Variances and durations are expressed in calendar days. Durations are measured inclusive of both the start and finish dates.`,
      ...(ls && ls.shown
        ? [
            `Logic links are drawn from the relationships recorded in the ${ls.side === 'ap' ? 'as-planned' : 'as-built'} programme and are drawn between the ${ls.side === 'ap' ? 'as-planned' : 'as-built'} bars. Relationships to activities not displayed in the chart, and to activities in other projects, are omitted. Relationship lags, which P6 records in hours, have been converted to days at the working hours per day of ${lagTxt(R[ls.side] ? R[ls.side].lagCal : '')}, consistent with the scheduling option recorded in the programme; lags are stated in the activity details but are not depicted graphically.${tr && tr.sel.size ? ` The links shown are limited to the ${{ direct: 'direct predecessors and successors', trail: 'complete predecessor and successor logic chains', pred: 'complete predecessor logic chain', succ: 'complete successor logic chain', path: `shortest logic path${tr.sel.size > 1 ? 's' : ''} (fewest relationships) from an activity without predecessors to an activity without successors that pass${tr.sel.size > 1 ? '' : 'es'} through`, long: `longest logic path${tr.sel.size > 1 ? 's' : ''} from an activity without predecessors to an activity without successors that pass${tr.sel.size > 1 ? '' : 'es'} through`, float: `lowest float logic path${tr.sel.size > 1 ? 's' : ''} from an activity without predecessors to an activity without successors that pass${tr.sel.size > 1 ? '' : 'es'} through` }[tr.scope]} ${/^(path|long|float)$/.test(tr.scope) ? '' : 'of '}the ${tr.sel.size > 1 ? tr.sel.size + ' ' : ''}selected activit${tr.sel.size === 1 ? 'y' : 'ies'}${/^(path|long|float)$/.test(tr.scope) && tr.sel.size > 1 ? ' (one path for each)' : ''}${o.trailOnly ? ', and only activities on that logic are displayed' : ''}.${tr.scope === 'long' ? ` Path length is measured as the sum of the ${tr.side === 'ap' ? 'as-planned' : 'as-built'} durations of the activities on the path plus any relationship lags, in ${o.basis === 'cal' ? 'calendar days' : 'working days'}; activities without both a start and finish date in that programme, and milestones, contribute no duration, and overlaps arising from start-to-start and finish-to-finish relationships are not deducted. This is not the P6 longest path, which is determined by the scheduler from total float and driving relationships.` : ''}${tr.scope === 'float' ? ` The lowest float path has been traced from the selected activit${tr.sel.size === 1 ? 'y' : 'ies'} backwards, at each step to the predecessor having the lowest total float recorded in the ${tr.side === 'ap' ? 'as-planned' : 'as-built'} programme, until an activity without predecessors is reached, and forwards in the same manner through successors until an activity without successors is reached. Total float has been taken as recorded in the programme at its data date and converted from hours to days at the working hours per day of each activity’s calendar. Where two or more predecessors have equal total float, or no total float is recorded (as is the case for completed activities), the predecessor whose relationship bears latest on the activity's dates has been taken; where successors are tied, the successor with the earliest start has been taken. The path so traced follows the recorded float values; it is not the P6 "multiple float path" analysis, which is calculated by the scheduler from free float or relationship float, and it has not been verified against that analysis.` : ''}${tr && tr.sel.size && tr.alts && tr.alts.length ? ` At ${tr.altAt.size} point${tr.altAt.size === 1 ? '' : 's'} on the traced path, another activity was equally ${tr.scope === 'long' ? 'long (the path through it having the same length)' : 'low in total float'} as the activity the trace took, so that an alternative path of equal standing exists: ${tr.alts.map(x => `${idOfKey(x.alt)} as an alternative to ${idOfKey(x.chosen)} (${x.dir === 'pred' ? 'predecessor' : 'successor'} of ${idOfKey(x.at)})`).join('; ')}. The trace has taken ${tr.scope === 'long' ? 'the activity with the earlier start (or, where the starts coincide, the lower Activity ID)' : 'the activity whose relationship bears latest on its successor (or, for successors, the earliest start)'}; the alternative activities are marked in the chart and have not been analysed separately.` : ''}` : ''}`
          ]
        : []),
      ...(o.curve && state.curve && state.curve.manual && state.curve.plot.length
        ? [
            (() => {
              const cd = state.curve,
                u = o.basis === 'cal' ? 'calendar days' : 'working days',
                S = cd.plot.some(p => p.kind === 's'),
                F = cd.plot.some(p => p.kind === 'f');
              return `The delay curve has been drawn manually. It plots the ${S && F ? 'start and finish variances' : S ? 'start variance' : 'finish variance'} (as-built less as-planned) in ${u} of ${cd.plot.length} activit${cd.plot.length === 1 ? 'y' : 'ies'} ${cd.wbs && cd.wbs.lv ? `chosen from the WBS elements at level ${cd.wbs.lv}${cd.wbs.par ? ` within ${cd.wbs.parName}` : ''} (each WBS element's dates being the summary dates of the activities within it)` : cd.ticks ? 'chosen from the start and finish delays ticked on the Gantt chart' : `chosen from those on the automatic delay curve for the ${{ path: 'shortest', long: 'longest', float: 'lowest float' }[cd.scope] || ''} logic path ${cd.succ ? 'through' : 'to'} activity ${cd.sel ? cd.sel.abId || cd.sel.id : ''}${cd.nFork ? ' and the forks plotted from it' : ''}`}, each against its as-built ${S && F ? 'start or finish' : S ? 'start' : 'finish'} date${state.fcMode ? ' (or forecast date where marked)' : ''}, joined by straight lines in the order in which they were chosen: ${cd.plot.map(p => (p.r.abId || p.r.id) + (S ? (p.kind === 's' ? ' (start)' : ' (finish)') : '')).join(', ')}. The selection of these activities, and the order in which they are joined, is a matter of judgment and has not been derived from the programme logic. ${state.opts.cvShowOff !== false && cd.cands.some(c => !c.on) ? 'The other points on the automatic curve and its forks are plotted as grey points for reference. ' : ''}The line between two points is drawn for legibility and does not represent the delay at intermediate dates.`;
            })()
          ]
        : o.curve &&
            state.curve &&
            state.curve.wbs &&
            state.curve.wbs.lv &&
            !state.curve.manual &&
            state.curve.plot.length
          ? [
              (() => {
                const cd = state.curve,
                  u = o.basis === 'cal' ? 'calendar days' : 'working days',
                  S = cd.plot.some(p => p.kind === 's'),
                  F = cd.plot.some(p => p.kind === 'f'),
                  nm = p => cvWbsName(p.r) + (S && F ? (p.kind === 's' ? ' (start)' : ' (finish)') : '');
                return `The delay curve is presented by WBS element. It plots the ${S && F ? 'start and finish variances' : S ? 'start variance' : 'finish variance'} (as-built less as-planned) in ${u} of the WBS elements at level ${cd.wbs.lv} of the WBS${cd.wbs.par ? ` within ${cd.wbs.parName}` : ''}, each against its as-built ${S && F ? 'start or finish' : S ? 'start' : 'finish'} date${state.fcMode ? ' (or forecast date where marked)' : ''}, joined by straight lines in date order: ${cd.plot.map(nm).join(', ')}. The dates of each WBS element are its summary dates, being the earliest start and latest finish of the activities within it in each programme, so that a WBS element's variance reflects the last of its activities to finish (or the first to start) and not any one activity's progress. The curve has not been derived from the programme logic; it presents the delay at the level of the WBS, and the line between two points is drawn for legibility and does not represent the delay at intermediate dates.`;
              })()
            ]
          : o.curve && state.curve && state.curve.ticks && !state.curve.manual && state.curve.plot.length
            ? [
                (() => {
                  const cd = state.curve,
                    u = o.basis === 'cal' ? 'calendar days' : 'working days',
                    S = cd.plot.some(p => p.kind === 's'),
                    F = cd.plot.some(p => p.kind === 'f'),
                    n = new Set(cd.plot.map(p => p.r.key)).size;
                  return `The delay curve has not been derived from a logic path. It plots the ${S && F ? 'start and finish variances' : S ? 'start variance' : 'finish variance'} (as-built less as-planned) in ${u} selected for the ${n} activit${n === 1 ? 'y' : 'ies'} so marked on the Gantt chart (the S and F columns), each against its as-built ${S && F ? 'start or finish' : S ? 'start' : 'finish'} date${state.fcMode ? ' (or forecast date where marked)' : ''}, joined by straight lines in date order. The choice of activities is a matter of judgment. The line between two points is drawn for legibility and does not represent the delay at intermediate dates.`;
                })()
              ]
            : o.curve &&
                state.curve &&
                !state.curve.manual &&
                !state.curve.ticks &&
                state.curve.pts &&
                state.curve.pts.length
              ? [
                  (() => {
                    const cd = state.curve,
                      sc = { path: 'shortest', long: 'longest', float: 'lowest float' }[cd.scope],
                      om = cd.omit.length;
                    return `The delay curve plots, for each activity on the ${sc} logic path ${cd.succ ? 'through' : 'to and including'} activity ${cd.sel.abId || cd.sel.id} (${dispName(cd.sel.name)}), traced on the ${cd.side === 'ap' ? 'as-planned' : 'as-built'} logic as described above, ${(() => {
                      const S = cd.plot.some(p => p.kind === 's'),
                        F = cd.plot.some(p => p.kind === 'f'),
                        u = o.basis === 'cal' ? 'calendar days' : 'working days';
                      const fs = `its finish variance (as-built finish less as-planned finish) in ${u} against its as-built finish date${state.fcMode ? ', or its forecast finish date where marked' : ''}`,
                        ss = `its start variance (as-built start less as-planned start) in ${u} against its as-built start date${state.fcMode ? ', or its forecast start date where marked' : ''}`;
                      return S && F
                        ? `${fs} and, for the ${new Set(cd.plot.filter(p => p.kind === 's').map(p => p.r.key)).size} activit${new Set(cd.plot.filter(p => p.kind === 's').map(p => p.r.key)).size === 1 ? 'y' : 'ies'} so selected, ${ss}; start delays are marked with square points and finish delays with round points.`
                        : S
                          ? `${ss}.`
                          : `${fs}.`;
                    })()} The points are joined by straight lines in date order; the line between two points is drawn for legibility and does not represent the delay at intermediate dates. ${cd.plot.some(p => p.fc) ? `Delay calculated from actual finish dates is shown as a solid line ("calculated delay"); delay calculated from forecast finish dates is shown as a dashed line ("forecast delay"), continuing from the last calculated point. ` : ''}${state.dataDate != null ? `Where the data date of the as-built programme (${fD(state.dataDate)}) falls within the period plotted, it is marked by a dotted vertical line. ` : ''}${(() => {
                      const A = [...new Map(cd.pts.map(p => [p.r.key, p.r])).values()],
                        on = new Set(cd.plot.map(p => p.r.key)),
                        off = A.filter(r => !on.has(r.key));
                      return off.length
                        ? `Of the ${A.length} activities on the path with an as-planned and an as-built date to compare, ${off.length} ${off.length === 1 ? 'has' : 'have'} been excluded from the curve by selection (${off.map(r => r.abId || r.id).join(', ')}); ${off.length === 1 ? 'it remains' : 'they remain'} listed in the table accompanying the curve. `
                        : '';
                    })()}${(() => {
                      const hid = cd.omit.filter(x => x.hid),
                        oth = cd.omit.filter(x => !x.hid && !x.marked),
                        s = [],
                        mk = cd.abo || [],
                        mkOn = mk.filter(x => x.on);
                      {
                        const FA = (cd.forks || []).filter(f => f.pts.length),
                          SP = FA.filter(f => f.split),
                          FKS = FA.filter(f => !f.split);
                        if (SP.length)
                          s.push(
                            `Where an as-planned activity on the path has been matched manually to several as-built activities (a split package), the parts of that package that are not on the path are plotted as separate lines: ${SP.map(f => `as-built ${idOfKey(f.p)}, a part of as-planned ${f.pkg} (the path following ${idOfKey(f.on)})`).join('; ')}. Each such line is drawn from the activity on the path immediately preceding the package, where that activity is plotted, to the point for that part, being its as-built finish date and its finish variance against the whole of the as-planned package. These lines show the divergence of the package into its as-built parts; they do not rejoin the path and do not form part of it.`
                          );
                        if (FKS.length)
                          s.push(
                            `In addition to the path itself, ${FKS.length === 1 ? 'one fork is plotted as a separate line' : FKS.length + ' forks are plotted as separate lines'}: ${FKS.map(f => `via ${idOfKey(f.p)} into ${idOfKey(f.at)} (${f.pts.map(q => q.r.abId || q.r.id).join(', ')})`).join('; ')}. Only forks that leave the path at one of its activities and rejoin it at a later activity are shown; branches that do not originate on the path are not. Each fork has been identified by tracing back from the stated predecessor of an activity on the path, by the same rule as the path, until the path is reached; it is drawn from the activity at which it leaves the path (where that activity is plotted) to the activity on the path that it feeds, and its points are calculated in the same way as those on the path.${FKS.some(f => f.alt) ? ' Forks marked as equal alternatives are equally long or equally low in float as the path at the point where they join it.' : ''}`
                          );
                      }
                      if (mk.length)
                        s.push(
                          `${mk.length} activit${mk.length === 1 ? 'y' : 'ies'} on the path ${mk.length === 1 ? 'exists' : 'exist'} only in the as-built programme (${mk.map(x => x.id).join(', ')}). Having no as-planned finish, no delay can be calculated for ${mk.length === 1 ? 'it' : 'them'}.${mkOn.length ? ` For legibility, ${mkOn.map(x => x.id).join(', ')} ${mkOn.length === 1 ? 'is' : 'are'} nonetheless shown on the curve as ${mkOn.length === 1 ? 'a distinct point' : 'distinct points'} (grey diamonds${mkOn.some(x => x.fc) ? ', hollow where the date is a forecast' : ''}) at ${mkOn.length === 1 ? 'its' : 'their'} as-built finish date${mkOn.some(x => x.onlyStart) ? ' (or as-built start, where no finish is recorded)' : ''}, with the delay value read off the straight line between the adjacent plotted activities by linear interpolation${mkOn.some(x => x.how === 'held') ? ', or, where the activity falls before the first or after the last plotted activity, held at the delay of the nearest plotted activity' : ''}. That value is a graphical device only: it is not a calculated delay to the activity, and it does not affect the line or any other point.` : ''}${
                            mk.length > mkOn.length
                              ? ` ${mk
                                  .filter(x => !x.on)
                                  .map(x => x.id)
                                  .join(
                                    ', '
                                  )} ${mk.length - mkOn.length === 1 ? 'has' : 'have'} not been plotted by selection.`
                              : ''
                          }`
                        );
                      if (cd.shown)
                        s.push(
                          hid.length
                            ? `The curve is confined to the activities shown on the accompanying Gantt chart after the filters described above are applied; ${hid.length} activit${hid.length === 1 ? 'y' : 'ies'} on the path ${hid.length === 1 ? 'is' : 'are'} not shown and ${hid.length === 1 ? 'has' : 'have'} been omitted from the curve (${hid.map(x => (x.r ? x.r.abId || x.r.id : x.key)).join(', ')}).`
                            : 'The curve is confined to the activities shown on the accompanying Gantt chart; every activity on the path is shown.'
                        );
                      s.push(
                        oth.length
                          ? `${oth.length} activit${oth.length === 1 ? 'y' : 'ies'} on the path ${oth.length === 1 ? 'was' : 'were'} omitted because ${oth.length === 1 ? 'it has' : 'they have'} no as-built finish or ${oth.length === 1 ? 'does' : 'do'} not appear in both programmes.`
                          : 'No activity on the path was omitted for want of an as-planned or as-built finish.'
                      );
                      return s.join(' ');
                    })()}`;
                  })()
                ]
              : []),
      ...(() => {
        const cs = critShow();
        if (!cs.ap && !cs.ab) return [];
        const sides = [cs.ap ? 'ap' : null, cs.ab ? 'ab' : null].filter(Boolean);
        return [
          `Critical activities are highlighted${sides.map(sd => ` in the ${sd === 'ap' ? 'as-planned' : 'as-built'} programme (${sd === 'ap' ? 'as-planned bars outlined' : 'as-built bars filled'} in the critical colour, with a marker beside the activity name), being those ${critDesc(sd)}`).join(';')}.${o.critBy === 'tf' ? ' Total float has been converted from hours to days at the working hours per day of each activity’s calendar.' : ''} Total float has been taken as recorded in each programme at its data date. ${cs.ab ? 'P6 records no total float for completed activities, so completed activities in the as-built programme are not identified as critical; the as-built critical path of completed work is not determinable from the programme alone. ' : ''}The identification of critical activities follows the values recorded by the scheduler and has not been independently verified.`
        ];
      })(),
      ...(state.fcMode
        ? [
            `Where an activity in the as-built programme has no actual start or actual finish, the corresponding forecast (remaining early) date calculated by the scheduler as at the data date${state.dataDate != null ? ` of ${fD(state.dataDate)}` : ''} has been used. Forecast dates are shown as pale bars, and variances calculated on them are marked "fcst". They are excluded from the counts of activities finished later or earlier than planned and from the median finish variance. Forecast dates depend on the logic, durations and progress recorded in the update and are not records of actual progress.`
          ]
        : []),
      `Any time of day recorded against a date has been disregarded. Activities have been treated as milestones according to their P6 activity type (start milestone or finish milestone), and compared on their single date; no duration variance is reported for them. Activities without an as-built finish date are shown, but no finish or duration variance is reported for them.`,
      ...(state.ddShown
        ? [
            `The dashed vertical line marks the data date of the as-built programme${state.dataDate != null ? `, ${fD(state.dataDate)}` : ''}.`
          ]
        : [])
    ];
    return a;
  }
  /** The source files line (file, XER version, project, data date) for the basis and exports. */
  function provLine() {
    const p = state.prov,
      R = state.res;
    if (!p || !R) return '';
    const one = (lbl, side) => {
      const s = p[side],
        x = R[side];
      return `${lbl}: ${s.fileName}${s.version ? ` (XER ${s.version}${s.exported ? `, exported ${s.exported}` : ''})` : ''}; project ${x.proj.code}${x.proj.name ? ` "${x.proj.name}"` : ''}; data date ${x.dd != null ? fD(x.dd) : 'not recorded'}; ${x.st.total - x.st.dupes.length} activities, ${x.st.wbs} WBS summary rows, ${x.st.rels} relationships; dates: ${BASES[side][x.basis].label}.`;
    };
    if (state.single) {
      const s = p.ab,
        x = R.ab,
        bl = (BASES.ap[x.basis] || BASES.ab[x.basis]).label;
      return `Programme: ${s.fileName}${s.version ? ` (XER ${s.version}${s.exported ? `, exported ${s.exported}` : ''})` : ''}; project ${x.proj.code}${x.proj.name ? ` "${x.proj.name}"` : ''}; data date ${x.dd != null ? fD(x.dd) : 'not recorded'}; ${x.st.total - x.st.dupes.length} activities, ${x.st.wbs} WBS summary rows, ${x.st.rels} relationships; dates: ${bl}.`;
    }
    return one('As-planned', 'ap') + '\n' + one('As-built', 'ab');
  }
  /** Draws the manual matching and basis cards. */
  function renderLower() {
    const el = $('#lower');
    el.innerHTML = state.res && !state.single ? mmSummary() : '';
    mmDrawerRender();
    const bel = $('#basisArea');
    bel.innerHTML =
      `<div class="card basis"><div class="cardhead"><h2>${state.single ? 'Basis of presentation' : 'Basis of comparison'}</h2><button class="btn small" type="button" id="btnCopyBasis">Copy statement</button></div><ol>${basisItems()
        .map(s => `<li>${esc(s)}</li>`)
        .join('')}</ol>` +
      (state.prov ? `<div class="prov">${esc(provLine()).replace(/\n/g, '<br>')}</div>` : '') +
      (state.warn.length ? state.warn.map(w => `<p class="warn">${esc(w)}</p>`).join('') : '') +
      `</div>`;
    el.querySelectorAll('.mmq').forEach(inp => {
      const sd = inp.dataset.side + (inp.dataset.kind === 'id' ? 'id' : '');
      inp.value = (state.mmQ || {})[sd] || '';
      mmFilter(inp);
    });
    $('#btnCopyBasis').onclick = copyBasis;
  }
  /** Copies the basis of comparison to the clipboard. */
  function copyBasis() {
    copyText(
      basisItems()
        .map((s, i) => `${i + 1}. ${s}`)
        .join('\n') + (state.prov ? '\n\n' + provLine() : ''),
      'Basis statement copied'
    );
  }

  /* ========================================================================================================
   * 17. MANUAL MATCHING: EVENTS AND DRAG AND DROP
   * --------------------------------------------------------------------------------------------------------
   * Search boxes, clicks and drag and drop in the matching tables and drawer, and the two-click confirmation
   * helper.
   * ====================================================================================================== */
  /** Filters a matching table as text is typed in its search boxes. */
  function mmFilter(inp) {
    const card = inp.closest('.card'),
      sd = inp.dataset.side,
      Q = state.mmQ || (state.mmQ = {});
    Q[sd + (inp.dataset.kind === 'id' ? 'id' : '')] = inp.value;
    const q = (Q[sd] || '').trim().toLowerCase(),
      T = idTerms(Q[sd + 'id'] || '');
    card.querySelectorAll('tbody tr').forEach(tr => {
      tr.hidden =
        (!!q && !(tr.dataset.q || '').includes(q)) || (T.length > 0 && !idMatches([tr.dataset.id], T));
    });
  }
  $('#lower').addEventListener('input', e => {
    if (e.target.classList.contains('mmq')) mmFilter(e.target);
  });
  /** Handles clicks in the manual matching view (select, match, remove, edit). */
  function mmClick(e) {
    const tr = e.target.closest('tr[data-mm]');
    if (tr) {
      const sd = tr.dataset.mm,
        k = tr.dataset.k,
        S = state.mSel || (state.mSel = {}),
        set = S[sd] || (S[sd] = new Set());
      if (set.has(k)) set.delete(k);
      else set.add(k);
      tr.classList.toggle('mmsel', set.has(k));
      const old = $('#lower .mmcard');
      if (old) {
        const tmp = document.createElement('div');
        tmp.innerHTML = mmPanel();
        old.replaceWith(tmp.firstElementChild);
      }
      return;
    }
    const rb = e.target.closest('[data-mmrel]');
    if (rb) {
      const m = state.manual[+rb.dataset.mmrel],
        A = new Set(mmArr(m.ap).map(normId)),
        B = new Set(mmArr(m.ab).map(normId));
      relOpen(
        state.rows
          .filter(r => r.match === 'manual' && A.has(normId(r.apId)) && B.has(normId(r.abId)))
          .map(r => r.key)
      );
      return;
    }
    const un = e.target.closest('[data-mmun]');
    if (un) {
      const [sd, ...k] = un.dataset.mmun.split('|'),
        key = k.join('|'),
        S = state.mSel || {};
      if (S[sd]) S[sd].delete(key);
      renderLower();
      return;
    }
    const rm = e.target.closest('[data-mmrm]');
    if (rm) {
      const [i, sd, ...id0] = rm.dataset.mmrm.split('|'),
        id = id0.join('|'),
        m = state.manual[+i];
      if (!m) return;
      const left = mmArr(m[sd]).filter(x => x !== id);
      if (!left.length) return;
      m[sd] = left.length === 1 ? left[0] : left;
      saveManual();
      recompare();
      toast(`${id} taken out of the match; now ${mmTxt(m)}`);
      return;
    }
    const ed = e.target.closest('[data-mmedit]');
    if (ed) {
      mmEditStart(+ed.dataset.mmedit);
      return;
    }
    const del = e.target.closest('[data-mmdel]');
    if (del) {
      const i = +del.dataset.mmdel,
        m = state.manual[i];
      state.manual.splice(i, 1);
      if (state.mmEdit != null) mmEditEnd();
      saveManual();
      recompare();
      toast(`Manual match ${mmTxt(m)} removed`);
      return;
    }
    const ck = e.target.closest('[data-mmchk]');
    if (ck) {
      const m = state.manual[+ck.dataset.mmchk];
      if (!m) return;
      const ids = [...new Set(mmArr(m.ap).concat(mmArr(m.ab)))];
      const d = $('#mmDlg');
      if (d.open) d.close();
      state.opts.qid = ids.join(' ');
      $('#opt-qid').value = state.opts.qid;
      showPage('gantt');
      toast(`Showing manual match ${+ck.dataset.mmchk + 1}; clear the Activity ID box to show all rows`);
      return;
    }
    const b = e.target.closest('[data-mmact]');
    if (!b || b.disabled) return;
    let act = b.dataset.mmact;
    if (act === 'aponly' || act === 'abonly') return;
    if (act === 'hide') {
      mmDrawerOpen(false);
      return;
    }
    if (act === 'add') {
      const sd = b.dataset.side,
        i = $(`#mmDrawer input[data-mmadd="${sd}"]`);
      mmAddIds(sd, i ? i.value : '');
      return;
    }
    if (act === 'drawer') {
      const d = $('#mmDlg');
      if (d.open) d.close();
      mmDrawerOpen(true);
      return;
    }
    if (act === 'close') {
      const d = $('#mmDlg');
      if (d.open) d.close();
      return;
    }
    if (act === 'summary') {
      e.preventDefault();
      openMatchDlg();
      return;
    }
    if (act === 'reset') {
      mmEditEnd();
      renderLower();
      return;
    }
    if (act === 'apply') act = state.mmEdit != null ? 'update' : 'match';
    if (act === 'all') {
      state.mmAll = b.checked;
      if (state.mmEdit != null) state.mmAllPrev = b.checked;
      renderLower();
      return;
    }
    if (act === 'cancel') {
      mmEditEnd();
      renderLower();
      return;
    }
    if (act === 'update') {
      const i = state.mmEdit,
        S = state.mSel || {},
        A = [...(S.ap || [])].map(k => mmRec('ap', k)).filter(Boolean),
        B = [...(S.ab || [])].map(k => mmRec('ab', k)).filter(Boolean);
      if (i == null || !state.manual[i] || !A.length || !B.length || (A.length > 1 && B.length > 1)) return;
      const old = mmTxt(state.manual[i]),
        m = mmMake(
          A.map(r => r.id),
          B.map(r => r.id)
        );
      state.manual[i] = m;
      mmEditEnd();
      saveManual();
      recompare();
      toast(
        old === mmTxt(m)
          ? 'Match unchanged'
          : `Match updated: ${mmTxt(m)}${!m._ok ? ' — not applied; see the warning in the basis of comparison' : ''}`
      );
      return;
    }
    if (act === 'match') {
      const S = state.mSel || {},
        A = [...(S.ap || [])].map(k => mmRec('ap', k)).filter(Boolean),
        B = [...(S.ab || [])].map(k => mmRec('ab', k)).filter(Boolean);
      if (!A.length || !B.length || (A.length > 1 && B.length > 1)) return;
      const m0 = mmMake(
        A.map(r => r.id),
        B.map(r => r.id)
      );
      const was = state.manualStat && state.manualStat.disp ? state.manualStat.disp.length : 0;
      const res = mmAddMatch(m0),
        m = res.merged || m0;
      state.mSel = {};
      saveManual();
      recompare();
      const now = state.manualStat && state.manualStat.disp ? state.manualStat.disp.length : 0;
      toast(
        res.dup
          ? `Already matched: ${mmTxt(m)}`
          : `${res.merged ? `Added ${res.added.join(', ')} to the existing match; now ${mmTxt(m)}` : `Matched ${mmTxt(m)}`}${!m._ok ? ' — not applied; see the warning in the basis of comparison' : now > was ? `; ${now - was} activit${now - was === 1 ? 'y' : 'ies'} that shared an Activity ID now unmatched` : ''}`
      );
      return;
    }
    if (act === 'clear') {
      if (!confirmInline(b, 'Remove all manual matches?')) return;
      if (state.mmEdit != null) mmEditEnd();
      state.manual = [];
      saveManual();
      recompare();
      toast('All manual matches removed');
      return;
    }
    if (act === 'save') {
      const R = state.res,
        P = x => ({
          file: (state.prov && state.prov[x] && state.prov[x].fileName) || '',
          project: (R[x].proj && R[x].proj.code) || ''
        });
      const j = {
        tool: 'As-Planned v As-Built (P6 XER)',
        type: 'manual-matches',
        saved: new Date().toISOString(),
        ap: P('ap'),
        ab: P('ab'),
        matches: (state.manual || []).map(m => ({ ap: m.ap, ab: m.ab }))
      };
      download(
        new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }),
        `manual-matches-${(j.ap.project || 'ap').replace(/[^\w.-]+/g, '_')}-${(j.ab.project || 'ab').replace(/[^\w.-]+/g, '_')}.json`
      );
      return;
    }
    if (act === 'load') {
      $('#mmFile').click();
      return;
    }
  }
  $('#lower').addEventListener('click', mmClick);
  $('#mmDrawer').addEventListener('click', mmClick);
  $('#mmDrawer').addEventListener('change', e => {
    const a = e.target.dataset && e.target.dataset.mmact;
    if (a === 'aponly' || a === 'abonly') {
      const id = '#opt-' + a;
      $(id).checked = e.target.checked;
      $(id).dispatchEvent(new Event('change'));
    }
  });
  $('#btnMatch').addEventListener('click', () => mmDrawerOpen(!state.mmDrawer));
  $('#mmDrawer').addEventListener('keydown', e => {
    const i = e.target.closest && e.target.closest('input[data-mmadd]');
    if (i && e.key === 'Enter') {
      e.preventDefault();
      mmAddIds(i.dataset.mmadd, i.value);
    }
  });
  {
    let dg = null,
      ghost = null,
      zone = null,
      suppress = false;
    const G = $('#grid');
    G.addEventListener('pointerdown', e => {
      if (!state.mmDrawer || e.button !== 0 || e.target.closest('[data-cb],[data-ds],.rz')) return;
      const g = e.target.closest('[data-r]');
      if (!g) return;
      const it = state.items[+g.dataset.r];
      if (!it || it.t !== 'a' || it.r.kind === 'WBS') return;
      let rows = [it.r];
      if (state.sel.has(it.r.id) && state.sel.size > 1)
        rows = state.items
          .filter(t => t.t === 'a' && t.r.kind !== 'WBS' && state.sel.has(t.r.id))
          .map(t => t.r);
      dg = { x: e.clientX, y: e.clientY, rows, on: false };
      e.preventDefault();
    });
    const setZone = z => {
      if (zone === z) return;
      if (zone) zone.classList.remove('over');
      zone = z;
      if (zone) zone.classList.add('over');
    };
    window.addEventListener('pointermove', e => {
      if (!dg) return;
      if (!dg.on) {
        if (Math.hypot(e.clientX - dg.x, e.clientY - dg.y) < 6) return;
        dg.on = true;
        document.body.classList.add('mmdragging');
        ghost = document.createElement('div');
        ghost.className = 'mmghost';
        const r = dg.rows[0];
        ghost.textContent =
          dg.rows.length > 1
            ? `${dg.rows.length} activities (${dg.rows
                .slice(0, 3)
                .map(q => q.abId || q.apId || q.id)
                .join(', ')}${dg.rows.length > 3 ? ', …' : ''})`
            : `${r.abId && r.apId && r.abId !== r.apId ? r.apId + ' / ' + r.abId : r.abId || r.apId || r.id}  ${dispName(r.name || '')}`;
        document.body.appendChild(ghost);
      }
      ghost.style.left = e.clientX + 14 + 'px';
      ghost.style.top = e.clientY + 12 + 'px';
      const el = document.elementFromPoint(e.clientX, e.clientY);
      setZone(el && el.closest ? el.closest('#mmDrawer [data-mmdrop]') : null);
    });
    const end = e => {
      if (!dg) return;
      const d = dg;
      dg = null;
      if (!d.on) return;
      suppress = true;
      setTimeout(() => {
        suppress = false;
      }, 0);
      document.body.classList.remove('mmdragging');
      if (ghost) {
        ghost.remove();
        ghost = null;
      }
      const z = zone;
      setZone(null);
      if (z && e.type === 'pointerup') mmDropRows(d.rows, z.dataset.mmdrop);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    G.addEventListener(
      'click',
      e => {
        if (suppress) {
          e.stopImmediatePropagation();
          e.preventDefault();
          suppress = false;
        }
      },
      true
    );
  }
  $('#lower').addEventListener('change', async e => {
    if (e.target.id !== 'mmFile' || !e.target.files[0]) return;
    try {
      const j = JSON.parse(await e.target.files[0].text());
      const arr = Array.isArray(j) ? j : j.matches;
      if (!Array.isArray(arr)) throw 0;
      const M = state.manual || (state.manual = []),
        kk = m => mmArr(m.ap).map(normId).join('+') + '\u0000' + mmArr(m.ab).map(normId).join('+'),
        have = new Set(M.map(kk));
      let n = 0;
      for (const m of arr) {
        if (!m || !mmArr(m.ap).length || !mmArr(m.ab).length) continue;
        const k = kk(m);
        if (have.has(k)) continue;
        have.add(k);
        const A = mmArr(m.ap),
          B = mmArr(m.ab);
        M.push({ ap: A.length === 1 ? A[0] : A, ab: B.length === 1 ? B[0] : B });
        n++;
      }
      saveManual();
      recompare();
      toast(`${n} manual match${n === 1 ? '' : 'es'} loaded`);
    } catch (err) {
      toast('That file is not a saved set of manual matches.');
    }
  });
  {
    let dragSrc = null;
    const L = $('#lower');
    L.addEventListener('dragstart', e => {
      const tr = e.target.closest && e.target.closest('tr[data-mm]');
      if (!tr) return;
      dragSrc = { side: tr.dataset.mm, key: tr.dataset.k };
      e.dataTransfer.effectAllowed = 'link';
      try {
        e.dataTransfer.setData('text/plain', tr.dataset.k);
      } catch (_) {}
    });
    L.addEventListener('dragover', e => {
      const tr = e.target.closest('tr[data-mm]');
      if (!tr || !dragSrc || tr.dataset.mm === dragSrc.side) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'link';
      L.querySelectorAll('tr.mmdrop').forEach(x => {
        if (x !== tr) x.classList.remove('mmdrop');
      });
      tr.classList.add('mmdrop');
    });
    L.addEventListener('dragleave', e => {
      const tr = e.target.closest && e.target.closest('tr.mmdrop');
      if (tr && !tr.contains(e.relatedTarget)) tr.classList.remove('mmdrop');
    });
    L.addEventListener('dragend', () => {
      dragSrc = null;
      L.querySelectorAll('tr.mmdrop').forEach(x => x.classList.remove('mmdrop'));
    });
    L.addEventListener('drop', e => {
      const tr = e.target.closest('tr[data-mm]');
      if (!tr || !dragSrc || tr.dataset.mm === dragSrc.side) return;
      e.preventDefault();
      if (state.mmEdit != null) {
        dragSrc = null;
        toast('Finish editing the match first: click activities to add them, then Update match or Cancel.');
        return;
      }
      const S = state.mSel || {},
        pickSide = (sd, k) => {
          const set = S[sd];
          return set && set.has(k) && set.size > 1 ? [...set] : [k];
        };
      const src = pickSide(dragSrc.side, dragSrc.key),
        dst = pickSide(tr.dataset.mm, tr.dataset.k);
      const apK = dragSrc.side === 'ap' ? src : dst,
        abK = dragSrc.side === 'ap' ? dst : src;
      dragSrc = null;
      if (apK.length > 1 && abK.length > 1) {
        toast('Several activities cannot be matched to several; select a single activity on one side.');
        return;
      }
      const A = apK.map(k => mmRec('ap', k)).filter(Boolean),
        B = abK.map(k => mmRec('ab', k)).filter(Boolean);
      if (!A.length || !B.length) return;
      const res = mmAddMatch(
          mmMake(
            A.map(r => r.id),
            B.map(r => r.id)
          )
        ),
        m =
          res.merged ||
          mmMake(
            A.map(r => r.id),
            B.map(r => r.id)
          );
      state.mSel = {};
      saveManual();
      recompare();
      toast(
        res.dup
          ? `Already matched: ${mmTxt(m)}`
          : res.merged
            ? `Added ${res.added.join(', ')} to the existing match; now ${mmTxt(m)}`
            : `Matched ${mmTxt(m)}`
      );
    });
  }
  /** Two-click confirmation on a button (the first click asks, the second acts). */
  function confirmInline(btn, msg) {
    if (btn.dataset.armed) {
      delete btn.dataset.armed;
      return true;
    }
    btn.dataset.armed = '1';
    const t = btn.textContent;
    btn.textContent = 'Click again to confirm';
    setTimeout(() => {
      if (btn.isConnected) {
        delete btn.dataset.armed;
        btn.textContent = t;
      }
    }, 3000);
    return false;
  }

  /* ========================================================================================================
   * 18. RELATIONSHIPS PAGE
   * --------------------------------------------------------------------------------------------------------
   * A diagram of an activity’s predecessors and successors, with user-added relationships that are saved per
   * pair of programmes and fed back into the comparison.
   * ====================================================================================================== */
  const REL = { pos: new Map(), sel: -1, drag: null };
  const RW = 232,
    RH = 54;
  /** Rows that can take part in relationships, by key. */
  function relCands() {
    const m = new Map();
    for (const r of state.rows) if (r.kind !== 'WBS') m.set(r.key, r);
    for (const r of state.abRows || []) if (r.kind !== 'WBS' && !m.has(r.key)) m.set(r.key, r);
    return m;
  }
  /** Reference of a row for a user-added relationship (AP: or AB: plus Activity ID). */
  function rowRef(r) {
    return r.grp && r.grp.kind === 'merge' && String(r.key).includes('\u0002')
      ? 'AP:' + r.apId
      : 'AB:' + (r.abId || r.id);
  }
  /** The programmes whose relationships are shown on the relationships page. */
  function relSides() {
    return ['ab', 'ap'].filter(sd => $('#rel-' + (sd === 'ab' ? 'showab' : 'showap')).checked);
  }
  /** Predecessors and successors of a set of activities. */
  function relNeighbours(keys) {
    const out = { p: new Set(), s: new Set() },
      K = new Set(keys),
      C = relCands();
    for (const sd of ['ab', 'ap'])
      for (const l of (state.links && state.links[sd]) || []) {
        if (K.has(l.t) && C.has(l.f) && !K.has(l.f)) out.p.add(l.f);
        if (K.has(l.f) && C.has(l.t) && !K.has(l.t)) out.s.add(l.t);
      }
    return out;
  }
  /** Lays out the relationships diagram: predecessors left, focus centre, successors right. */
  function relLayout(focus) {
    const C = relCands(),
      st = k => {
        const r = C.get(k);
        return r ? (r.bS ?? r.aS ?? 1e9) : 1e9;
      },
      keys = [...REL.pos.keys()];
    const F = focus && focus.length ? focus : keys;
    const nb = relNeighbours(F),
      Fs = new Set(F);
    const col0 = keys.filter(k => nb.p.has(k) && !Fs.has(k)),
      col2 = keys.filter(k => nb.s.has(k) && !Fs.has(k) && !nb.p.has(k)),
      col1 = keys.filter(k => !col0.includes(k) && !col2.includes(k));
    [col0, col1, col2].forEach((c, i) => {
      c.sort((a, b) => st(a) - st(b));
      c.forEach((k, j) => REL.pos.set(k, { x: 30 + i * (RW + 120), y: 30 + j * (RH + 22) }));
    });
  }
  /** Opens the relationships page focused on some activities. */
  function relOpen(keys) {
    if (!state.res) return;
    const C = relCands();
    keys = (keys || []).filter(k => C.has(k));
    if (!keys.length) {
      const sel = state.rows.filter(r => state.sel.has(r.id)).map(r => r.key);
      keys = sel.filter(k => C.has(k));
    }
    if (keys.length) {
      REL.pos = new Map();
      keys.forEach(k => REL.pos.set(k, { x: 0, y: 0 }));
      const nb = relNeighbours(keys);
      [...nb.p, ...nb.s].forEach(k => REL.pos.set(k, { x: 0, y: 0 }));
      relLayout(keys);
    }
    $('#relList').innerHTML = [...C.values()]
      .slice(0, 8000)
      .map(r => `<option value="${esc((r.abId || r.id) + ' — ' + dispName(r.name || ''))}">`)
      .join('');
    showPage('rel', true);
    relRender();
  }
  /** Draws the relationships diagram. */
  function relRender() {
    const CA = relCands(),
      cv = $('#relCanvas');
    if (state.page !== 'rel') return;
    for (const k of [...REL.pos.keys()]) if (!CA.has(k)) REL.pos.delete(k);
    const P = REL.pos;
    let W = 600,
      H = 300;
    for (const p of P.values()) {
      W = Math.max(W, p.x + RW + 60);
      H = Math.max(H, p.y + RH + 60);
    }
    W = Math.max(W, cv.clientWidth - 4);
    H = Math.max(H, cv.clientHeight - 4);
    const t = [
      `<defs><marker id="relArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>`
    ];
    if (!P.size)
      t.push(
        `<text x="30" y="40" font-size="14" fill="${C.muted || '#666'}">Select rows in the chart, or a manual match, and open this page again; or add an activity with the box above.</text>`
      );
    const SD = relSides(),
      cen = (k, side) => {
        const p = P.get(k);
        return side === 'out' ? [p.x + RW, p.y + RH / 2] : [p.x, p.y + RH / 2];
      };
    for (const sd of SD)
      (state.links[sd] || []).forEach(l => {
        if (!P.has(l.f) || !P.has(l.t)) return;
        const ty = l.type || 'FS',
          fo = ty[0] === 'F',
          ti = ty[1] === 'S';
        let [x1, y1] = cen(l.f, fo ? 'out' : 'in'),
          [x2, y2] = cen(l.t, ti ? 'in' : 'out');
        if (sd === 'ap' && !l.user) {
          y1 += 6;
          y2 += 6;
        }
        const dx = Math.max(40, Math.abs(x2 - x1) / 2),
          s1 = fo ? 1 : -1,
          s2 = ti ? 1 : -1,
          d = `M${x1} ${y1}C${x1 + s1 * dx} ${y1} ${x2 - s2 * dx} ${y2} ${x2 - s2 * 2} ${y2}`;
        const ui = l.user ? (state.userLinks || []).indexOf(l.u) : -1;
        const col = l.user ? ALT : sd === 'ab' ? C.built : C.planned,
          dash = l.user ? '6 3' : sd === 'ap' ? '2 3' : '';
        t.push(
          `<g${ui >= 0 ? ` data-ul="${ui}" class="relul"` : ''}><path d="${d}" fill="none" stroke="transparent" stroke-width="10"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${l.user ? (REL.sel === ui ? 3 : 2) : 1.4}"${dash ? ` stroke-dasharray="${dash}"` : ''} marker-end="url(#relArr)"/>${l.user || l.type !== 'FS' || l.lag ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 5}" font-size="11" text-anchor="middle" fill="${col}" stroke="${C.surface || '#fff'}" stroke-width="3" paint-order="stroke">${esc(l.type + (l.lag ? ' ' + l.lag : ''))}${l.user ? ' (added)' : sd === 'ap' ? ' AP' : ''}</text>` : ''}</g>`
        );
      });
    for (const [k, p] of P) {
      const r = CA.get(k);
      const ab = r.abOnly ? 'as built only' : '';
      const l2 = `AP ${r.aS != null ? fD(r.aS) + ' – ' + fD(r.aF) : '—'} · AB ${r.bS != null ? fD(r.bS) + ' – ' + fD(r.bF) : '—'}`;
      t.push(
        `<g class="relnode" data-k="${esc(k)}" transform="translate(${p.x},${p.y})"><rect width="${RW}" height="${RH}" rx="5" fill="${C.surface || '#fff'}" stroke="${r.match === 'manual' ? ALT : C.rule || '#bbb'}" stroke-width="${r.match === 'manual' ? 1.6 : 1}"/>` +
          `<text x="10" y="17" font-size="12" font-weight="700" font-family="${FM}" fill="${C.ink || '#222'}">${esc(fitText(r.id, RW - 40, '700 12px ' + FM))}</text>` +
          `<text x="10" y="32" font-size="11.5" fill="${C.ink || '#222'}">${esc(fitText(dispName(r.name || ''), RW - 24, '11.5px ' + FB))}</text>` +
          `<text x="10" y="47" font-size="10.5" fill="${C.muted || '#666'}">${esc(fitText(ab || l2, RW - 24, '10.5px ' + FB))}</text>` +
          `<g class="relx" data-x="${esc(k)}"><title>Remove from canvas</title><rect x="${RW - 20}" y="3" width="16" height="16" fill="transparent"/><path d="M${RW - 15} 8l6 6M${RW - 9} 8l-6 6" stroke="${C.muted || '#888'}" stroke-width="1.3"/></g>` +
          `<circle class="relh" data-h="${esc(k)}" cx="${RW}" cy="${RH / 2}" r="6" fill="${ALT}" stroke="${C.surface || '#fff'}" stroke-width="1.5"><title>Drag to another activity to add a relationship</title></circle></g>`
      );
    }
    t.push(
      '<path id="relTmp" pointer-events="none" fill="none" stroke="' +
        ALT +
        '" stroke-width="2" stroke-dasharray="6 3" marker-end="url(#relArr)" d=""/>'
    );
    cv.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FB}">${t.join('')}</svg>`;
    relTable();
  }
  /** Table of the user-added relationships. */
  function relTable() {
    const U = state.userLinks || [],
      nm = ref => {
        const k = state.refKey && state.refKey(ref),
          r = k && relCands().get(k);
        return `<b class="m">${esc(ref.slice(3))}</b>${r ? `<br><span class="mut">${esc(fitText(dispName(r.name || ''), 120, '12px ' + FB))}</span>` : ''}`;
      };
    $('#relTable').innerHTML = U.length
      ? `<div class="tbl"><table><thead><tr><th>Logic</th><th>From</th><th>To</th><th>Type</th><th>Lag (d)</th><th></th></tr></thead><tbody>${U.map((u, i) => `<tr data-ui="${i}"${REL.sel === i ? ' class="relsel"' : ''}><td><select data-uf="side">${['ab', 'ap'].map(v => `<option value="${v}"${u.side === v ? ' selected' : ''}>${v === 'ab' ? 'AB' : 'AP'}</option>`).join('')}</select></td><td>${nm(u.f)}</td><td>${nm(u.t)}${u._ok ? '' : ' <span class="late">not applied</span>'}</td><td><select data-uf="type">${['FS', 'SS', 'FF', 'SF'].map(v => `<option${(u.type || 'FS') === v ? ' selected' : ''}>${v}</option>`).join('')}</select></td><td><input class="lag" type="number" step="0.5" data-uf="lag" value="${+u.lag || 0}"></td><td><button class="btn small" type="button" data-udel="${i}">Remove</button></td></tr><tr data-ui="${i}"${REL.sel === i ? ' class="relsel"' : ''}><td></td><td colspan="5"><input type="text" data-uf="note" placeholder="Note (optional; stated in the basis of comparison)" value="${esc(u.note || '')}" style="width:100%"></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="none">None yet.</p>';
  }
  /** Saves the user-added relationships for these programmes. */
  function saveUL() {
    if (state.ulFor)
      store.set(
        state.ulFor,
        (state.userLinks || []).map(u => ({
          side: u.side,
          f: u.f,
          t: u.t,
          type: u.type || 'FS',
          lag: +u.lag || 0,
          ...(u.note ? { note: u.note } : {})
        }))
      );
  }
  /** Saves, re-compares and redraws after a relationship change. */
  function relCommit() {
    saveUL();
    recompare();
    relRender();
  }
  /** Adds a user relationship between two activities. */
  function relAddLink(fk, tk) {
    const C = relCands(),
      fr = C.get(fk),
      tr = C.get(tk);
    if (!fr || !tr || fk === tk) return;
    const side = $('#rel-side').value,
      L = state.links[side] || [];
    if (L.some(l => l.f === fk && l.t === tk)) {
      toast(
        `${fr.abId || fr.id} → ${tr.abId || tr.id} is already in the ${side === 'ab' ? 'as-built' : 'as-planned'} logic`
      );
      return;
    }
    (state.userLinks || (state.userLinks = [])).push({
      side,
      f: rowRef(fr),
      t: rowRef(tr),
      type: 'FS',
      lag: 0
    });
    REL.sel = state.userLinks.length - 1;
    relCommit();
    toast(
      `Relationship added: ${fr.abId || fr.id} → ${tr.abId || tr.id} (FS, ${side === 'ab' ? 'as-built' : 'as-planned'} logic)`
    );
  }
  {
    const cv = $('#relCanvas');
    const pt = e => {
      const sv = cv.querySelector('svg').getBoundingClientRect();
      return [e.clientX - sv.left, e.clientY - sv.top];
    };
    cv.addEventListener('pointerdown', e => {
      const x = e.target.closest('[data-x]');
      if (x) {
        REL.pos.delete(x.dataset.x);
        relRender();
        return;
      }
      const h = e.target.closest('[data-h]');
      if (h) {
        REL.drag = { mode: 'link', k: h.dataset.h };
        cv.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      const n = e.target.closest('.relnode');
      if (n) {
        const [px, py] = pt(e),
          p = REL.pos.get(n.dataset.k);
        REL.drag = { mode: 'move', k: n.dataset.k, dx: px - p.x, dy: py - p.y, moved: false };
        cv.setPointerCapture(e.pointerId);
        return;
      }
      const u = e.target.closest('[data-ul]');
      if (u) {
        REL.sel = +u.dataset.ul;
        relRender();
        return;
      }
    });
    cv.addEventListener('pointermove', e => {
      const D = REL.drag;
      if (!D) return;
      const [px, py] = pt(e);
      if (D.mode === 'move') {
        const p = REL.pos.get(D.k);
        p.x = Math.max(4, px - D.dx);
        p.y = Math.max(4, py - D.dy);
        D.moved = true;
        const g = cv.querySelector(`.relnode[data-k="${CSS.escape(D.k)}"]`);
        if (g) g.setAttribute('transform', `translate(${p.x},${p.y})`);
      } else {
        const p = REL.pos.get(D.k),
          x1 = p.x + RW,
          y1 = p.y + RH / 2,
          dx = Math.max(40, Math.abs(px - x1) / 2);
        cv.querySelector('#relTmp').setAttribute(
          'd',
          `M${x1} ${y1}C${x1 + dx} ${y1} ${px - dx} ${py} ${px} ${py}`
        );
      }
    });
    cv.addEventListener('pointerup', e => {
      const D = REL.drag;
      REL.drag = null;
      if (!D) return;
      if (D.mode === 'move') {
        if (D.moved) relRender();
        return;
      }
      cv.querySelector('#relTmp').setAttribute('d', '');
      const el = document.elementFromPoint(e.clientX, e.clientY),
        n = el && el.closest('.relnode');
      if (n && n.dataset.k !== D.k) relAddLink(D.k, n.dataset.k);
    });
    cv.addEventListener('dblclick', e => {
      const n = e.target.closest('.relnode');
      if (!n) return;
      const k = n.dataset.k,
        p = REL.pos.get(k),
        nb = relNeighbours([k]);
      let ip = 0,
        is = 0;
      for (const q of nb.p)
        if (!REL.pos.has(q)) REL.pos.set(q, { x: Math.max(4, p.x - RW - 120), y: p.y + ip++ * (RH + 22) });
      for (const q of nb.s)
        if (!REL.pos.has(q)) REL.pos.set(q, { x: p.x + RW + 120, y: p.y + is++ * (RH + 22) });
      relRender();
      toast(
        ip + is
          ? `Added ${ip} predecessor${ip === 1 ? '' : 's'} and ${is} successor${is === 1 ? '' : 's'}`
          : 'No further related activities'
      );
    });
  }
  $('#relTable').addEventListener('change', e => {
    const tr = e.target.closest('[data-ui]'),
      f = e.target.dataset.uf;
    if (!tr || !f) return;
    const u = state.userLinks[+tr.dataset.ui];
    if (f === 'lag') u.lag = +e.target.value || 0;
    else u[f] = e.target.value;
    REL.sel = +tr.dataset.ui;
    setTimeout(relCommit, 0);
  });
  $('#relTable').addEventListener('click', e => {
    const b = e.target.closest('[data-udel]');
    if (b) {
      const i = +b.dataset.udel;
      state.userLinks.splice(i, 1);
      REL.sel = -1;
      relCommit();
      toast('Relationship removed');
      return;
    }
    const tr = e.target.closest('[data-ui]');
    if (tr && !e.target.closest('input,select')) {
      REL.sel = +tr.dataset.ui;
      relRender();
    }
  });
  $('#rel-add').addEventListener('change', e => {
    const v = e.target.value.split(' — ')[0].trim();
    if (!v) return;
    const C = relCands(),
      r = [...C.values()].find(
        r => (r.abId || r.id) === v || r.id === v || normId(r.abId || r.id) === normId(v)
      );
    if (!r) {
      toast('No activity with that ID');
      return;
    }
    if (!REL.pos.has(r.key)) {
      let y = 30;
      for (const p of REL.pos.values()) y = Math.max(y, p.y + RH + 40);
      REL.pos.set(r.key, { x: 30 + (RW + 120), y });
    }
    e.target.value = '';
    relRender();
  });
  $('#relTidy').addEventListener('click', () => {
    relLayout(null);
    relRender();
  });
  $('#relClearCanvas').addEventListener('click', () => {
    REL.pos = new Map();
    relRender();
  });
  ['#rel-showab', '#rel-showap'].forEach(id => $(id).addEventListener('change', relRender));
  $('#btnRel').addEventListener('click', () => relOpen(null));
  window.addEventListener('resize', () => {
    if (state.page === 'rel') relRender();
  });

  /* ========================================================================================================
   * 19. TOOLTIP, SELECTION AND KEYBOARD SHORTCUTS
   * --------------------------------------------------------------------------------------------------------
   * The tooltip shown over chart rows, row selection and export tick boxes, double-Esc to clear the
   * selection and Enter to press a dialog’s main button.
   * ====================================================================================================== */
  const tip = $('#tip');
  /** Tooltip lines listing an activity’s predecessors and successors. */
  function relRows(r) {
    const side = state.opts.logic === 'ap' ? 'ap' : state.opts.logic === 'ab' ? 'ab' : null;
    if (!side || !state.links) return '';
    const L = state.links[side],
      lab = side === 'ap' ? 'as-planned' : 'as-built';
    const idOf = k => {
      const x = state.rows.find(q => q.key === k);
      return x ? x.id : k;
    };
    const fmt = (arr, which) => {
      const s = arr
        .slice(0, 8)
        .map(
          l =>
            esc(idOf(which === 'p' ? l.f : l.t)) +
            ' ' +
            l.type +
            (l.lag ? ' ' + esc(l.lag) : '') +
            (l.user ? ' <span class="mut">(added)</span>' : '')
        )
        .join(', ');
      return s + (arr.length > 8 ? `, +${arr.length - 8} more` : '');
    };
    const pr = L.filter(l => l.t === r.key),
      su = L.filter(l => l.f === r.key);
    return (
      (pr.length ? `<tr><td class="l">Predecessors (${lab})</td><td>${fmt(pr, 'p')}</td></tr>` : '') +
      (su.length ? `<tr><td class="l">Successors (${lab})</td><td>${fmt(su, 's')}</td></tr>` : '')
    );
  }
  /** Tooltip HTML for a chart row (adds the custom activity, validation and override lines). */
  function tipHTML(it) {
    let h = tipHTML0(it);
    if (it.t === 'a' && it.r.custom) {
      h = h.replace(
        /<\/table>(?![\s\S]*<\/table>)/,
        `<tr><td class="l">Custom activity</td><td>Added by the analyst; not in the programme${it.r.caNote ? `<br><span class="mut">Source: ${esc(it.r.caNote)}</span>` : ''}</td></tr></table>`
      );
    }
    if (it.t === 'a' && it.r.ovVal) {
      h = h.replace(
        /<\/table>(?![\s\S]*<\/table>)/,
        `<tr><td class="l">Dates validated</td><td>As-built dates checked and confirmed without change${it.r.ovNote ? `<br><span class="mut">Source: ${esc(it.r.ovNote)}</span>` : ''}</td></tr></table>`
      );
    }
    if (it.t === 'a' && (it.r.ovS || it.r.ovF)) {
      const r = it.r,
        o = r._ab0;
      h = h.replace(
        /<\/table>(?![\s\S]*<\/table>)/,
        `<tr><td class="l">Date override</td><td>${r.ovS ? `Start ${fD(r.abS)} (programme ${fD(o.s)})` : ''}${r.ovS && r.ovF ? '<br>' : ''}${r.ovF ? `Finish ${fD(r.abF)} (programme ${fD(o.f)})` : ''}${r.ovNote ? `<br><span class="mut">Source: ${esc(r.ovNote)}</span>` : ''}</td></tr></table>`
      );
    }
    if (!state.single) return h;
    return h
      .replace(
        /<tr><td class="l">(As-planned|Start variance|Finish variance|Duration variance|Total float \(baseline\)|Critical \(as-planned\))[\s\S]*?<\/tr>/g,
        ''
      )
      .replace('<td class="l">As-built', '<td class="l">Dates')
      .replace('P6 status (update)', 'P6 status')
      .replace('Total float (update)', 'Total float')
      .replace('Critical (as-built)', 'Critical')
      .replace(/\(as-built\)/g, '');
  }
  /** Basic tooltip HTML for a chart row: dates, durations and variances. */
  function tipHTML0(it) {
    const U = unit();
    CUR = null;
    if (it.t === 'g') {
      const g = it.g;
      return `<h4>${esc(g.name)}</h4><table><tr><td class="l">Activities</td><td>${g.rows.length}</td></tr><tr><td class="l">As-planned</td><td>${fDL(g.aS)} – ${fDL(g.aF)}</td></tr><tr><td class="l">As-built</td><td>${fDL(g.bS)} – ${fDL(g.bF)}</td></tr><tr><td class="l">Finish variance</td><td class="${cls(g.dF)}">${sg(g.dF)}${g.dF ? ' ' + U : ''}</td></tr></table>`;
    }
    const r = it.r;
    const durTxt = n => (n == null ? '' : ` (${n} ${U})`);
    return `<h4><span>${esc(r.id)}</span>${esc(dispName(r.name))}</h4><table>
  ${r.match === 'manual' ? `<tr><td class="l">Matched on</td><td>Manual match (as-built ID ${esc(r.abId)}, as-planned ID ${esc(r.apId)})${r.grp ? `<br><span class="mut">Part ${r.grp.i} of ${r.grp.n}: ${r.grp.kind === 'split' ? `as-planned ${esc(r.grp.ap[0])} matched to as-built ${esc(r.grp.ab.join(', '))}` : `as-planned ${esc(r.grp.ap.join(', '))} matched to as-built ${esc(r.grp.ab[0])}`}; this row compares ${r.grp.kind === 'split' ? `as-built ${esc(r.abId)} against the whole of ${esc(r.apId)}` : `as-planned ${esc(r.apId)} against the whole of ${esc(r.abId)}`}</span>` : ''}${r.apName && r.apName !== r.name ? `<br><span class="mut">As-planned name: ${esc(r.apName)}</span>` : ''}</td></tr>` : ''}
  ${r.match === 'name' ? `<tr><td class="l">Matched on</td><td>Activity name${state.nameStat && state.nameStat.mode === 'wbs' ? ' within the same WBS element' : ''} (as-built ID ${esc(r.abId)}, as-planned ID ${esc(r.apId)})</td></tr>` : ''}
  ${state.opts.strip && dispName(r.name) !== r.name ? `<tr><td class="l">Full name</td><td>${esc(r.name)}</td></tr>` : ''}
  ${r.group ? `<tr><td class="l">WBS</td><td>${esc(r.group)}</td></tr>` : ''}
  <tr><td class="l">Type</td><td>${r.kind === 'WBS' ? 'WBS element' : esc(ATYPE[r.atype] || r.atype || 'Activity')}${r.kind !== 'WBS' && r.apAtype && r.apAtype !== r.atype ? ` <span class="mut">(as-planned: ${esc(ATYPE[r.apAtype] || r.apAtype)})</span>` : ''}</td></tr>
  ${r.wbsCode && r.kind !== 'WBS' ? `<tr><td class="l">WBS code</td><td>${esc(r.wbsCode)}</td></tr>` : ''}
  ${r.path ? `<tr><td class="l">WBS path</td><td>${esc(r.path)} (level ${r.lvl ?? '—'})</td></tr>` : ''}
  ${r.abStat ? `<tr><td class="l">P6 status (update)</td><td>${esc(PSTAT[r.abStat] || r.abStat)}</td></tr>` : ''}
  ${r.cal && r.kind !== 'WBS' ? `<tr><td class="l">Calendar</td><td>${esc(r.cal.name)}</td></tr>` : ''}
  ${r.apTf != null ? `<tr><td class="l">Total float (baseline)</td><td>${r.apTf} d</td></tr>` : ''}
  ${(() => {
    const cs = critShow();
    return r.kind === 'WBS'
      ? ''
      : (cs.ap && !r.abOnly
          ? `<tr><td class="l">Critical (as-planned)</td><td${r.critAP ? ' class="late"' : ''}>${r.critAP ? 'Yes' : 'No'}${r.apDp ? ' · on P6 longest path' : ''}</td></tr>`
          : '') +
          (cs.ab
            ? `<tr><td class="l">Critical (as-built)</td><td${r.critAB ? ' class="late"' : ''}>${r.critAB ? 'Yes' : 'No'}${r.abDp ? ' · on P6 longest path' : ''}${r.abTfh == null && r.state === 'done' && !r.fc ? ' (complete; no float recorded)' : ''}</td></tr>`
            : '');
  })()}
  ${r.tf != null ? `<tr><td class="l">Total float (update)</td><td>${r.tf} d</td></tr>` : ''}
  ${(() => {
    const T = state.trail;
    if (!T || !T.alts || !T.alts.length) return '';
    const q = T.scope === 'long' ? 'long' : 'low float',
      o = [];
    const at = T.altAt.get(r.key);
    if (at)
      o.push(
        `<tr><td class="l">Equal alternative</td><td>${at.map(a => `${esc(idOfKey(a.alt))}, also a ${a.dir === 'pred' ? 'predecessor' : 'successor'} of ${esc(idOfKey(a.at))}, is equally ${q}; the trace took this activity`).join('<br>')}</td></tr>`
      );
    const al = T.alts.filter(a => a.alt === r.key);
    if (al.length)
      o.push(
        `<tr><td class="l">Alternative path</td><td>${al.map(a => `Equally ${q} ${a.dir === 'pred' ? 'predecessor' : 'successor'} of ${esc(idOfKey(a.at))}; the trace took ${esc(idOfKey(a.chosen))}`).join('<br>')}</td></tr>`
      );
    return o.join('');
  })()}
  <tr><td class="l">As-planned${(() => {
    const F = fieldNames(),
      p = srcPair(F.apS, F.apF);
    return p ? `<br><span style="font-size:11px">${esc(p)}</span>` : '';
  })()}</td><td>${r.abOnly ? '<i>Not in the as-planned programme</i>' : r.apMs ? fDL(r.aS) + ' (milestone)' : fDL(r.aS) + ' – ' + fDL(r.aF) + durTxt(r.apDur)}</td></tr>
  <tr><td class="l">As-built${(() => {
    const F = fieldNames(),
      p = srcPair(F.abS, F.abF);
    return p ? `<br><span style="font-size:11px">${esc(p)}</span>` : '';
  })()}</td><td>${r.state === 'nc' ? 'No actual dates recorded' : r.state === 'open' ? 'Started ' + fDL(r.bS) + '; no actual finish' : r.abMs ? fDL(r.bS) + (r.fc ? ' (forecast milestone)' : ' (milestone)') : fDL(r.bS) + (r.fcS ? ' (forecast)' : '') + ' – ' + fDL(r.bF) + (r.fc ? ' (forecast)' : '') + durTxt(r.abDur)}</td></tr>
  <tr><td class="l">Start variance</td><td class="${cls(r.dS)}">${sg(r.dS)}${r.dS ? ' ' + U : ''}</td></tr>
  <tr><td class="l">Finish variance</td><td class="${cls(r.dF)}">${sg(r.dF)}${r.dF ? ' ' + U : ''}${r.fc ? ' (forecast)' : ''}</td></tr>
  <tr><td class="l">Duration variance</td><td class="${cls(r.dD)}">${sg(r.dD)}${r.dD ? ' ' + U : ''}</td></tr>
  ${r.apName && r.apName !== r.name ? `<tr><td class="l">As-planned name</td><td>${esc(r.apName)}</td></tr>` : ''}
  ${relRows(r)}</table>`;
  }
  const gridEl = $('#grid');
  gridEl.addEventListener('mousemove', e => {
    const g = e.target.closest('[data-r]');
    if (!g) {
      tip.hidden = true;
      return;
    }
    const it = state.items[+g.dataset.r];
    if (!it) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = tipHTML(it);
    tip.hidden = false;
    const w = tip.offsetWidth,
      h = tip.offsetHeight;
    let lx = e.clientX + 16,
      ly = e.clientY + 16;
    if (lx + w > innerWidth - 8) lx = e.clientX - w - 12;
    if (ly + h > innerHeight - 8) ly = e.clientY - h - 12;
    tip.style.left = Math.max(8, lx) + 'px';
    tip.style.top = Math.max(8, ly) + 'px';
  });
  gridEl.addEventListener('mouseleave', () => (tip.hidden = true));
  /** Ticks or unticks a row for export (Shift extends to a range). */
  function toggleCb(v, shift) {
    const vis = state.items.filter(t => t.t === 'a');
    if (v === 'all') {
      const allIn = vis.every(t => !state.excl.has(t.r.key));
      vis.forEach(t => (allIn ? state.excl.add(t.r.key) : state.excl.delete(t.r.key)));
      state.lastCb = null;
    } else {
      const i = +v,
        it = state.items[i];
      if (!it) return;
      if (it.t === 'g') {
        const keys = it.g.rows.map(r => r.key),
          allIn = keys.every(k => !state.excl.has(k));
        keys.forEach(k => (allIn ? state.excl.add(k) : state.excl.delete(k)));
        state.lastCb = null;
      } else {
        const inc = state.excl.has(it.r.key); // true = will include
        let a = i,
          b = i;
        if (shift && state.lastCb != null && state.items[state.lastCb]) {
          a = Math.min(i, state.lastCb);
          b = Math.max(i, state.lastCb);
        }
        for (let j = a; j <= b; j++) {
          const t = state.items[j];
          if (t && t.t === 'a') inc ? state.excl.delete(t.r.key) : state.excl.add(t.r.key);
        }
        state.lastCb = i;
      }
    }
    const sc = $('#scroller'),
      l = sc.scrollLeft,
      tp = sc.scrollTop;
    render();
    sc.scrollLeft = l;
    sc.scrollTop = tp;
  }
  gridEl.addEventListener('mousedown', e => {
    if (e.shiftKey && e.target.closest('[data-cb]')) e.preventDefault();
  });
  gridEl.addEventListener('click', e => {
    const tw = e.target.closest('[data-tw]');
    if (tw) {
      toggleNode(tw.dataset.tw);
      return;
    }
    const dsb = e.target.closest('[data-ds]');
    if (dsb) {
      const [k, kd] = dsb.dataset.ds.split('|');
      if (k === 'all') {
        const va = state.items.filter(t => t.t === 'a' && !t.r.abOnly && !t.r.apOnly),
          allOn = va.every(t => dSel(t.r.key)[kd]);
        va.forEach(t => dsToggle(t.r.key, kd, !allOn));
      } else dsToggle(k, kd, !dSel(k)[kd]);
      const sc = $('#scroller'),
        t = sc.scrollTop,
        l = sc.scrollLeft;
      render();
      sc.scrollTop = t;
      sc.scrollLeft = l;
      return;
    }
    const cb = e.target.closest('[data-cb]');
    if (cb) {
      toggleCb(cb.dataset.cb, e.shiftKey);
      return;
    }
    const g = e.target.closest('[data-r]');
    if (!g) return;
    const i = +g.dataset.r,
      it = state.items[i];
    if (!it || it.t !== 'a') return;
    const id = it.r.id,
      on = !state.sel.has(id);
    on ? state.sel.add(id) : state.sel.delete(id);
    gridEl.querySelectorAll(`g[data-r="${i}"]`).forEach(n => n.classList.toggle('sel', on));
    $('#mirGrid')
      .querySelectorAll(`g[data-r="${i}"]`)
      .forEach(n => n.classList.toggle('sel', on));
    syncClearSel();
    if (state.opts.logicScope !== 'all' && state.opts.logic !== 'off') {
      const sc = $('#scroller'),
        l = sc.scrollLeft,
        t = sc.scrollTop;
      render();
      sc.scrollLeft = l;
      sc.scrollTop = t;
    }
  });
  $('#scroller').addEventListener('scroll', () => (tip.hidden = true), { passive: true });
  /** Enables or disables the Clear selection button. */
  function syncClearSel() {
    const b = $('#btnClearSel');
    if (!b) return;
    const n = state.sel ? state.sel.size : 0;
    b.disabled = !n;
    b.textContent = n ? `Clear selection (${n})` : 'Clear selection';
  }
  /** Clears the selected rows on the chart. */
  function clearSelection() {
    if (!state.sel || !state.sel.size) return;
    state.sel.clear();
    const sc = $('#scroller'),
      l = sc.scrollLeft,
      t = sc.scrollTop;
    render();
    sc.scrollLeft = l;
    sc.scrollTop = t;
    syncClearSel();
    toast('Selection cleared');
  }
  $('#btnClearSel').addEventListener('click', clearSelection);
  /* Esc twice in quick succession clears the selection on the Gantt chart (from anywhere on the page, including a search box), unless a dialog, menu or drawer is open */
  {
    let lastEsc = 0;
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') {
        lastEsc = 0;
        return;
      }
      if (
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        [...document.querySelectorAll('.menu:not([hidden]),#winDrawer:not([hidden])')].some(
          x => x.getClientRects().length
        ) ||
        state.page === 'load'
      ) {
        lastEsc = 0;
        return;
      }
      const now = Date.now();
      if (now - lastEsc < 500) {
        lastEsc = 0;
        const a = document.activeElement;
        if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) a.blur();
        if (state.sel && state.sel.size) clearSelection();
        else toast('Nothing is selected');
        return;
      }
      lastEsc = now;
    });
  }
  /* Enter in a text box of a dialog presses the dialog's main button (Save, Add, Apply…) rather than the first button (Cancel) */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    const t = e.target;
    if (!t || t.tagName !== 'INPUT' || /^(checkbox|radio|button|submit|file|color)$/.test(t.type)) return;
    const d = t.closest('dialog');
    if (!d || !d.open) return;
    const f = t.form || d.querySelector('form'),
      b =
        f &&
        (f.querySelector(
          'button.primary[type=submit]:not([disabled]),button.primary:not([type=button]):not([disabled])'
        ) ||
          f.querySelector('button[value=ok]:not([disabled])'));
    if (!b) return;
    e.preventDefault();
    b.click();
  });

  /* ========================================================================================================
   * 20. COPY AND DOWNLOAD
   * --------------------------------------------------------------------------------------------------------
   * Messages, the clipboard, the table export and saving files.
   * ====================================================================================================== */
  /** Shows a short message at the foot of the page. */
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }
  /** Copies text to the clipboard (with a fallback box where copying is blocked). */
  function copyText(txt, msg) {
    const fallback = () => {
      const box = document.createElement('div');
      box.className = 'copybox';
      box.innerHTML = `<div><b>Copy the text below</b><span class="mut" style="font-size:13px">Press Ctrl+C (or ⌘C), then paste into Excel or Word.</span><textarea readonly id="copyArea"></textarea><div style="display:flex;justify-content:flex-end"><button class="btn" type="button">Close</button></div></div>`;
      document.body.appendChild(box);
      const ta = box.querySelector('textarea');
      ta.value = txt;
      ta.focus();
      ta.select();
      box.querySelector('button').onclick = () => box.remove();
    };
    try {
      navigator.clipboard.writeText(txt).then(() => toast(msg), fallback);
    } catch (e) {
      fallback();
    }
  }
  /** Headings, rows and date columns of the table export. */
  function tableSpec() {
    const U = unit();
    const head = [
      'Activity ID / WBS Code',
      'Activity Name (as-built; as-planned where as-built blank)',
      'As-Planned Name (where different)',
      'WBS',
      'WBS Code',
      'WBS Path',
      'WBS Level',
      'Row Type',
      'Activity Type',
      ...(() => {
        const F = fieldNames(),
          h = (l, f) => (f ? `${l} [${f}]` : l);
        return [h('AP Start', F.apS), h('AP Finish', F.apF)];
      })(),
      `AP Duration (${U})`,
      ...(() => {
        const F = fieldNames(),
          h = (l, f) => (f ? `${l} [${f}]` : l);
        return [h('AB Start', F.abS), h('AB Finish', F.abF)];
      })(),
      `AB Duration (${U})`,
      `Start Variance (${U})`,
      `Finish Variance (${U})`,
      `Duration Variance (${U})`,
      'Status',
      'AB Date Basis',
      'P6 Status (update)',
      'Calendar (update)',
      'Total Float (update, d)',
      'Match Basis',
      'AP Activity ID (where different)',
      'Critical (AP)',
      'Critical (AB)',
      'P6 Longest Path (AP)',
      'P6 Longest Path (AB)'
    ];
    head.push('As-built Date Override');
    const st = {
      late: 'Finished late',
      early: 'Finished early',
      ontime: 'Finished as planned',
      fclate: 'Forecast to finish late',
      fcearly: 'Forecast to finish early',
      fcontime: 'Forecast to finish as planned',
      open: 'No actual finish',
      nc: 'No actual dates',
      abonly: 'As-built only'
    };
    const rows = [];
    for (const it of exportRows()) {
      const r = it.r;
      const basis =
        r.state === 'nc'
          ? ''
          : r.fc
            ? r.fcS
              ? 'Forecast'
              : 'Actual start; forecast finish'
            : r.state === 'open'
              ? 'Actual start'
              : 'Actual';
      rows.push([
        r.abId || r.id,
        r.name,
        r.apName && r.apName !== r.name ? r.apName : '',
        r.group || '',
        r.wbsCode || '',
        r.path || '',
        r.lvl ?? '',
        r.kind === 'WBS' ? 'WBS' : 'Activity',
        r.kind === 'WBS' ? '' : ATYPE[r.atype] || r.atype || '',
        r.aS,
        r.aF,
        r.apDur ?? '',
        r.bS,
        r.bF,
        r.abDur ?? '',
        r.dS ?? '',
        r.dF ?? '',
        r.dD ?? '',
        st[r.status] || '',
        state.fcMode ? basis : r.state === 'nc' ? '' : 'Actual',
        PSTAT[r.abStat] || r.abStat || '',
        r.cal && r.kind !== 'WBS' ? r.cal.name : '',
        r.tf ?? '',
        r.custom
          ? r.abOnly
            ? 'Custom activity (added; no match)'
            : 'Custom activity (added), matched manually'
          : r.abOnly
            ? 'As-built only (no match)'
            : r.kind === 'WBS'
              ? 'WBS code'
              : r.match === 'name'
                ? 'Activity name'
                : r.match === 'manual'
                  ? 'Manual match'
                  : 'Activity ID',
        r.apId || '',
        ...(r.kind === 'WBS'
          ? ['', '', '', '']
          : [
              r.abOnly ? '' : r.critAP ? 'Yes' : 'No',
              r.critAB ? 'Yes' : 'No',
              r.abOnly ? '' : r.apDp ? 'Y' : 'N',
              r.abDp ? 'Y' : 'N'
            ]),
        r.ovS || r.ovF
          ? [
              r.ovS ? `Start (programme ${fD(r._ab0.s)})` : '',
              r.ovF ? `Finish (programme ${fD(r._ab0.f)})` : '',
              r.ovNote ? `Source: ${r.ovNote}` : ''
            ]
              .filter(Boolean)
              .join('; ')
          : ''
      ]);
    }
    if (state.single) {
      const keep = [0, 1, 3, 4, 5, 6, 7, 8, 12, 13, 14, 19, 20, 21, 22, 26, 28, head.length - 1];
      const ren = {
        1: 'Activity Name',
        12: 'Start',
        13: 'Finish',
        14: `Duration (${U})`,
        19: 'Date Basis',
        20: 'P6 Status',
        21: 'Calendar',
        22: 'Total Float (d)',
        26: 'Critical',
        28: 'P6 Longest Path'
      };
      return {
        head: keep.map(i => ren[i] || head[i]),
        rows: rows.map(r => keep.map(i => r[i])),
        dateCols: [8, 9]
      };
    }
    return { head, rows, dateCols: [9, 10, 12, 13] };
  }
  /** The table export as rows of text. */
  function tableRows() {
    const t = tableSpec();
    return [t.head, ...t.rows.map(r => r.map((v, i) => (t.dateCols.includes(i) ? fDN(v) : v)))];
  }
  let DL = null,
    dlReady = null;
  if (framed) {
    try {
      if (window.claude && window.claude.use)
        dlReady = window.claude
          .use('downloads')
          .then(ns => {
            DL = ns;
            return ns;
          })
          .catch(() => null);
    } catch (e) {}
  }
  /** Saves a file (with a save dialog where the browser supports it). */
  async function download(blob, name) {
    if (framed) {
      if (!DL && dlReady) await dlReady;
      if (!DL) {
        toast('Saving files is not available in this view. Use the standalone copy of the tool.');
        return;
      }
      try {
        await DL.save({ filename: name, data: blob });
        toast('Saved ' + name);
      } catch (e) {
        if (e && e.code === 'declined') return;
        toast(
          e && e.code === 'rate_limited'
            ? 'A save is already waiting for confirmation.'
            : 'This file could not be saved here.'
        );
      }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }
  /** Rows shown on the chart that are ticked for export. */
  function exportRows() {
    return state.items.filter(t => t.t === 'a' && !state.excl.has(t.r.key));
  }

  /* ========================================================================================================
   * 21. REPORT-SIZED FIGURE EXPORT
   * --------------------------------------------------------------------------------------------------------
   * Draws the chart at report size (fonts, widths and minimum text size for print), adds the caption and
   * supporting information, and splits it into pages.
   * ====================================================================================================== */
  const PT_MM = 25.4 / 72,
    MINF = 11;
  const REP_PRESETS = {
    p150: { w: 150, h: 230, label: 'A4 portrait, 150 mm wide' },
    p160: { w: 160, h: 240, label: 'A4 portrait, full text width (160 mm)' },
    l247: { w: 247, h: 160, label: 'A4 landscape, 247 mm wide' }
  };
  /** Heading printed above a report figure. */
  function repHeading() {
    const h = (state.rep.heading ?? '').trim();
    if (state.single && h === 'As-planned v as-built programme comparison') {
      const P = state.res && state.res.ab && state.res.ab.proj;
      return 'Programme' + (P ? ` – ${P.code || ''}${P.name ? ' ' + P.name : ''}` : '');
    }
    return h;
  }
  state.rep = Object.assign(
    {
      on: true,
      title: true,
      heading: 'As-planned v as-built programme comparison',
      w: 150,
      pt: 8,
      h: 230,
      preset: 'p150'
    },
    store.get('xerab-rep', {}) || {}
  );
  /** Saves the report figure settings. */
  function saveRep() {
    store.set('xerab-rep', state.rep);
  }
  /** Draws the chart at report size for export (fonts, widths and rows set for print). */
  function buildExport() {
    const o = state.opts,
      keep = { ppd: o.ppd, idW: state.idW };
    state._rp = state.rep.on ? { V0: (MINF * state.rep.w) / (state.rep.pt * PT_MM) } : null;
    state.exporting = true;
    state.expOut = null;
    try {
      render();
    } finally {
      state.exporting = false;
    }
    const out = state.expOut,
      ls = state.linkStat;
    state._rp = null;
    o.ppd = keep.ppd;
    render();
    if (out) out.linkStat = ls;
    return out;
  }
  /** Caption printed under an exported figure. */
  function exportCaption() {
    const o = state.opts,
      Ut =
        o.basis === 'wd'
          ? 'working days (Mon–Fri)'
          : o.basis === 'p6'
            ? 'working days (P6 activity calendars)'
            : 'calendar days';
    const flt = filterDesc(),
      nx = state.items.filter(t => t.t === 'a' && state.excl.has(t.r.key)).length,
      shown = exportRows().length;
    const R = state.res,
      src =
        state.single && state.prov && R
          ? `Programme: ${state.prov.ab.fileName} [${R.ab.proj.code}${R.ab.dd != null ? ', DD ' + fD(R.ab.dd) : ''}]`
          : state.prov && R
            ? `As-planned: ${state.prov.ap.fileName} [${R.ap.proj.code}${R.ap.dd != null ? ', DD ' + fD(R.ap.dd) : ''}] · As-built: ${state.prov.ab.fileName} [${R.ab.proj.code}${R.ab.dd != null ? ', DD ' + fD(R.ab.dd) : ''}]`
            : 'Illustrative example data';
    const R2 = state.res,
      bt = R2
        ? state.single
          ? ` Dates: ${(BASES.ap[R2.ab.basis] || BASES.ab[R2.ab.basis]).label}.`
          : ` AP dates: ${BASES.ap[R2.ap.basis].label}. AB dates: ${BASES.ab[R2.ab.basis].label}.`
        : '';
    return {
      title: repHeading(),
      desc: `${shown} of ${(() => {
        if (state.single) return `${state.rows.length} rows`;
        const a = state.rows.filter(r => r.abOnly).length,
          p = state.rows.filter(r => r.apOnly).length;
        return `${state.rows.length - a - p} matched rows${a ? `${p ? ',' : ' and'} ${a} as-built-only rows` : ''}${p ? ` and ${p} as-planned-only rows` : ''}`;
      })()}${flt ? ' (' + flt + ')' : ''}${nx ? `; ${nx} further row${nx === 1 ? '' : 's'} omitted by selection` : ''}. ${state.single ? 'Durations' : 'Variances'} in ${Ut}.`,
      src,
      foot: `${state.single ? '' : 'Variance (Δ) = as-built less as-planned. '}Durations inclusive of start and finish dates. Dates shown dd-mmm-yy.${bt} Produced ${fD(Math.floor(Date.now() / 864e5))}.`
    };
  }
  /** Legend entries for the exported chart. */
  function legendItems() {
    const F = fieldNames(),
      a = srcPair(F.apS, F.apF),
      b = srcPair(F.abS, F.abF),
      L = [];
    const SG = !!state.single,
      bl = SG && state.res ? (BASES.ap[state.res.ab.basis] || BASES.ab[state.res.ab.basis]).label : '';
    if (!SG)
      L.push({
        sw: (x, y) =>
          `<rect x="${x}" y="${y - 4}" width="22" height="8" fill="${C['planned-tint']}" stroke="${C.planned}" stroke-width="1.2"/>`,
        w: 22,
        t: a ? `As-planned (${a})` : 'As-planned'
      });
    L.push({
      sw: (x, y) => `<rect x="${x}" y="${y - 4}" width="22" height="9" fill="${C.built}"/>`,
      w: 22,
      t: SG ? `Programme (${bl})` : b ? `As-built (${b})` : 'As-built'
    });
    L.push({
      sw: (x, y) =>
        `<path d="M${x + 5} ${y - 5}L${x + 10} ${y}L${x + 5} ${y + 5}L${x} ${y}Z" fill="${C.built}"/>`,
      w: 10,
      t: 'Milestone'
    });
    if (state.items.some(it => it.t === 'a' && it.r.fc))
      L.push({
        sw: (x, y) => `<rect x="${x}" y="${y - 4}" width="22" height="9" fill="${C.built}" opacity=".42"/>`,
        w: 22,
        t: 'Forecast (fcst)'
      });
    if (state.ddShown)
      L.push({
        sw: (x, y) =>
          `<path d="M${x + 4} ${y - 7}v14" stroke="${C.dd}" stroke-width="1.5" stroke-dasharray="4 2"/>`,
        w: 8,
        t: 'Data date ' + fD(state.dataDate)
      });
    if (state.rows.some(r => r.kind === 'WBS'))
      L.push({
        sw: (x, y) =>
          SG
            ? `<rect x="${x}" y="${y - 3}" width="22" height="6" fill="${C.summary}"/>`
            : `<rect x="${x}" y="${y - 5}" width="22" height="4" fill="${C.planned}"/><rect x="${x}" y="${y + 1}" width="22" height="5" fill="${C.summary}"/>`,
        w: 22,
        t: 'WBS component'
      });
    if (state.linkStat && state.linkStat.shown)
      L.push({
        sw: (x, y) =>
          `<path d="M${x} ${y}h16" stroke="${C.logic}" stroke-width="1.5"/><path d="M${x + 20} ${y}l-5 -3v6z" fill="${C.logic}"/>`,
        w: 20,
        t: state.linkStat.side === 'ap' ? 'Logic link (as-planned)' : 'Logic link (as-built)'
      });
    if (state.linkStat && state.linkStat.user)
      L.push({
        sw: (x, y) =>
          `<path d="M${x} ${y}h16" stroke="${ALT}" stroke-width="1.5" stroke-dasharray="5 3"/><path d="M${x + 20} ${y}l-5 -3v6z" fill="${ALT}"/>`,
        w: 20,
        t: 'Relationship added by the analyst (not in the programme)'
      });
    {
      const cs = critShow();
      if (cs.ap)
        L.push({
          sw: (x, y) =>
            `<rect x="${x}" y="${y - 4}" width="22" height="8" fill="${C['planned-tint']}" stroke="${C.crit}" stroke-width="2"/>`,
          w: 22,
          t: 'Critical (as-planned)'
        });
      if (cs.ab)
        L.push({
          sw: (x, y) => `<rect x="${x}" y="${y - 4}" width="22" height="9" fill="${C.crit}"/>`,
          w: 22,
          t: SG ? 'Critical' : 'Critical (as-built)'
        });
    }
    if (state.rows.some(r => r.match === 'name'))
      L.push({ sw: () => '', w: 0, t: '≈ matched on activity name' });
    if (state.items.some(it => it.t === 'a' && it.r.match === 'manual'))
      L.push({
        sw: () => '',
        w: 0,
        t: state.items.some(it => it.t === 'a' && it.r.grp)
          ? '↔ matched manually (row tinted); [n/N] part n of a one-to-several match'
          : '↔ matched manually (row tinted)'
      });
    if (state.items.some(it => it.t === 'a' && it.r.abOnly))
      L.push({ sw: () => '', w: 0, t: '“as-built only”: not in the as-planned programme; no variance' });
    if (state.items.some(it => it.t === 'a' && it.r.ovVal))
      L.push({
        sw: (x, y) =>
          `<rect x="${x}" y="${y - 6}" width="22" height="12" fill="${mix(VALCOL, C.surface, 0.1)}" stroke="${VALCOL}" stroke-width=".8"/><text x="${x + 11}" y="${y + 4}" font-size="10" font-weight="700" fill="${VALCOL}" text-anchor="middle">✓</text>`,
        w: 22,
        t: '✓ dates validated: as-built dates checked against the records and confirmed'
      });
    if (state.items.some(it => it.t === 'a' && it.r.custom))
      L.push({
        sw: (x, y) =>
          `<rect x="${x}" y="${y - 5}" width="22" height="11" rx="2" fill="none" stroke="${CACOL}" stroke-width="1.4" stroke-dasharray="4 2"/>`,
        w: 22,
        t: '✚ custom activity: added by the analyst, not in the programme'
      });
    if (state.items.some(it => it.t === 'a' && (it.r.ovS || it.r.ovF)))
      L.push({
        sw: () => '',
        w: 0,
        t: '▼ as-built date overridden (dashed outline: date in the as-built programme)'
      });
    if (state.items.some(it => it.t === 'a' && it.r.apOnly))
      L.push({ sw: () => '', w: 0, t: '“as-planned only”: not in the as-built programme; no variance' });
    {
      const T = state.trail;
      if (
        T &&
        T.alts &&
        T.alts.length &&
        state.items.some(it => it.t === 'a' && (T.altAt.has(it.r.key) || T.altNodes.has(it.r.key)))
      ) {
        L.push({
          sw: (x, y) => `<path d="M${x + 5} ${y - 5}l5 5l-5 5l-5 -5z" fill="${ALT}"/>`,
          w: 10,
          t: `Path activity with an equally ${T.scope === 'long' ? 'long' : 'low float'} alternative`
        });
        L.push({
          sw: (x, y) =>
            `<path d="M${x + 5} ${y - 4.5}l4.5 4.5l-4.5 4.5l-4.5 -4.5z" fill="none" stroke="${ALT}" stroke-width="1.6"/>`,
          w: 10,
          t: 'Alternative activity not taken by the trace'
        });
      }
    }
    if (!state.single) {
      const it = state.items.filter(t => t.t === 'a'),
        anyS = it.some(t => !t.r.abOnly && dSel(t.r.key).s),
        anyF = it.some(t => t.r.abOnly || dSel(t.r.key).f);
      const ph = [
        anyF ? 'at bar end: finish variance' : '',
        anyS ? 'at bar start: start variance' : ''
      ].filter(Boolean);
      if (ph.length)
        L.push({ sw: () => '', w: 0, t: 'Figure ' + ph.join('; figure ') + ' (+ later, − earlier)' });
    }
    return L;
  }
  /** The exported chart as one SVG. */
  function exportSvg() {
    const e = buildExport();
    if (!e) return null;
    return state.rep.on ? reportPages(e) : screenSvg(e);
  }
  /** Switches an SVG’s fonts to the report fonts. */
  function toReportFonts(str) {
    return str
      .split(`font-family="${FB}"`)
      .join(`font-family="${RFONT}"`)
      .split(`font-family="${FM}"`)
      .join(`font-family="${RFONT}"`)
      .replace(/font-size="([\d.]+)"/g, (m, v) => `font-size="${Math.max(MINF, +v)}"`);
  }
  /** The supporting information printed once under an exported chart (legend, filters, sources, notes). */
  function supportBlock(V, PAD, LF, LHh, cap) {
    // supporting information shown once, under the chart: legend, rows/filters, sources, variance note
    const TW = V - 2 * PAD,
      wl = t => wrapText(t, TW, LF);
    const leg = [];
    let lx = PAD,
      lrow = 0;
    for (const it of legendItems()) {
      const wItem = (it.w ? it.w + 5 : 0) + tw(it.t, LF) + 14;
      if (lx + wItem > V - PAD && lx > PAD) {
        lrow++;
        lx = PAD;
      }
      leg.push({ it, x: lx, row: lrow });
      lx += wItem;
    }
    const legRows = leg.length ? lrow + 1 : 0,
      dl = wl(cap.desc),
      sl = wl(cap.src),
      fl = wl(cap.foot);
    const H = 10 + legRows * 16 + 6 + (dl.length + sl.length + fl.length) * LHh + 8;
    const draw = (y0, txt) => {
      const t = [];
      let y = y0 + 16;
      for (const g of leg) {
        const ly = y0 + 16 + g.row * 16;
        let x = g.x;
        if (g.it.w) {
          t.push(g.it.sw(x, ly));
          x += g.it.w + 5;
        }
        t.push(txt(x, ly + 4, g.it.t, 11, C.muted));
      }
      y = y0 + 10 + legRows * 16 + 6 + 11;
      t.push(
        `<line x1="${PAD}" x2="${V - PAD}" y1="${y0 + 10 + legRows * 16 - 1.5}" y2="${y0 + 10 + legRows * 16 - 1.5}" stroke="${C['rule-soft']}"/>`
      );
      dl.forEach(l => {
        t.push(txt(PAD, y, l, 11, C.ink));
        y += LHh;
      });
      sl.forEach(l => {
        t.push(txt(PAD, y, l, 11, C.muted));
        y += LHh;
      });
      fl.forEach(l => {
        t.push(txt(PAD, y, l, 11, C.muted));
        y += LHh;
      });
      return t.join('');
    };
    return { H, draw };
  }
  /** Splits the exported chart into report pages of the chosen size. */
  function reportPages(e) {
    const R = state.rep,
      V = e.lw + e.W + e.rw,
      k = R.w / V,
      cap = exportCaption(),
      PAD = 8,
      TW = V - 2 * PAD;
    const LF = '11px ' + RFONT,
      LHh = 14;
    const txt = (x, y, str, size, ink, wt, anchor) =>
      `<text x="${x}" y="${y}" font-family="${RFONT}" font-size="${size}"${wt ? ` font-weight="${wt}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''} fill="${ink}">${esc(str)}</text>`;
    const SH = R.title !== false && !!cap.title,
      tl = SH ? wrapText(cap.title, TW, '700 13px ' + RFONT) : [];
    const BH = SH ? PAD + tl.length * 16 + 2 : 0;
    const sup = supportBlock(V, PAD, LF, LHh, cap),
      PN = LHh + 8;
    const pageUnits = R.h / k,
      avail = Math.max(60, pageUnits - BH - HEAD - PN),
      lastAvail = Math.max(60, pageUnits - BH - HEAD - sup.H - PN);
    // split rows at row boundaries; the last page must leave room for the supporting information
    const L = e.lay,
      N = L.length,
      end = N ? L[N - 1].y + L[N - 1].h : 0,
      pages = [];
    for (let i = 0; i < N;) {
      const y0 = L[i].y;
      if (end - y0 <= lastAvail) {
        pages.push({ y0, y1: end });
        break;
      }
      let j = i;
      while (j < N && L[j].y + L[j].h - y0 <= avail) j++;
      if (j === i) j = i + 1;
      if (j >= N) j = Math.max(i + 1, N - 1);
      pages.push({ y0, y1: L[j - 1].y + L[j - 1].h });
      i = j;
    }
    if (!pages.length) pages.push({ y0: 0, y1: 0 });
    const n = pages.length;
    const out = pages.map((pg, i) => {
      const last = i === n - 1,
        bodyH = pg.y1 - pg.y0,
        fy = BH + HEAD + bodyH,
        supH = last ? sup.H : 0,
        hU = fy + supH + (n > 1 ? PN : 4),
        t = [];
      if (SH) {
        let y = PAD + 12;
        tl.forEach(l => {
          t.push(txt(PAD, y, l, 13, C.ink, 700));
          y += 16;
        });
      }
      if (last) t.push(sup.draw(fy, txt));
      if (n > 1) t.push(txt(V - PAD, fy + supH + LHh, `Page ${i + 1} of ${n}`, 11, C.muted, null, 'end'));
      const body = `<clipPath id="cp${i}"><rect x="0" y="0" width="${V}" height="${bodyH}"/></clipPath><g transform="translate(0,${BH + HEAD})" clip-path="url(#cp${i})"><g transform="translate(0,${-pg.y0})"><g transform="translate(${e.lw},0)">${e.bars}</g>${e.left}${e.rw ? `<g transform="translate(${e.lw + e.W},0)">${e.right}</g>` : ''}</g></g>`;
      let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${R.w.toFixed(2)}mm" height="${(hU * k).toFixed(2)}mm" viewBox="0 0 ${V} ${hU}"><rect width="${V}" height="${hU}" fill="${C.surface}"/>${t.join('')}<line x1="0" x2="${V}" y1="${Math.max(0.5, BH - 0.5)}" y2="${Math.max(0.5, BH - 0.5)}" stroke="${C.rule}"/><g transform="translate(0,${BH})">${e.corner}</g><clipPath id="hc${i}"><rect x="0" y="0" width="${e.W}" height="${HEAD}"/></clipPath><g transform="translate(${e.lw},${BH})" clip-path="url(#hc${i})">${e.head}</g>${e.rw ? `<g transform="translate(${e.lw + e.W},${BH})">${e.rhead}</g>` : ''}${body}<line x1="${e.lw}" x2="${e.lw}" y1="${BH}" y2="${fy}" stroke="${C.rule}"/>${e.rw ? `<line x1="${e.lw + e.W}" x2="${e.lw + e.W}" y1="${BH}" y2="${fy}" stroke="${C.rule}"/>` : ''}<line x1="0" x2="${V}" y1="${fy + 0.5}" y2="${fy + 0.5}" stroke="${C.rule}"/></svg>`;
      svg = toReportFonts(svg);
      return { svg, w: V, h: hU, wMm: R.w, hMm: hU * k };
    });
    return {
      pages: out,
      screen: false,
      w: V,
      k,
      pt: (MINF * k) / PT_MM,
      tight: e.tight,
      fixedMm: (e.lw + e.rw) * k,
      rows: e.n
    };
  }
  /** The chart as an SVG at screen size. */
  function screenSvg(e) {
    const cap = exportCaption(),
      w = Math.max(e.lw + e.W + e.rw, 760),
      PAD = 16,
      LF = `11px ${FB}`,
      LHh = 15;
    const SH = state.rep.title !== false && !!cap.title,
      tl = SH ? wrapText(cap.title, w - 2 * PAD, `700 18px ${FB}`) : [];
    const BH = SH ? 14 + tl.length * 24 : 0;
    const txt = (x, y, str, size, ink, wt, anchor) =>
      `<text x="${x}" y="${y}" font-family="${FB}" font-size="${size}"${wt ? ` font-weight="${wt}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''} fill="${ink}">${esc(str)}</text>`;
    const sup = supportBlock(w, PAD, LF, LHh, cap),
      fy = BH + HEAD + e.H,
      h = fy + sup.H + 6,
      t = [];
    if (SH) {
      let y = 30;
      tl.forEach(l => {
        t.push(txt(PAD, y, l, 18, C.ink, 700));
        y += 24;
      });
    }
    t.push(sup.draw(fy, txt));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${C.surface}"/>${t.join('')}<line x1="0" x2="${w}" y1="${Math.max(0.5, BH - 0.5)}" y2="${Math.max(0.5, BH - 0.5)}" stroke="${C.rule}"/><g transform="translate(0,${BH})">${e.corner}</g><g transform="translate(${e.lw},${BH})">${e.head}</g><g transform="translate(${e.lw},${BH + HEAD})">${e.bars}</g><g transform="translate(0,${BH + HEAD})">${e.left}</g><line x1="${e.lw}" x2="${e.lw}" y1="${BH}" y2="${fy}" stroke="${C.rule}"/>${e.rw ? `<g transform="translate(${e.lw + e.W},${BH})">${e.rhead}</g><g transform="translate(${e.lw + e.W},${BH + HEAD})">${e.right}</g><line x1="${e.lw + e.W}" x2="${e.lw + e.W}" y1="${BH}" y2="${fy}" stroke="${C.rule}"/>` : ''}<line x1="0" x2="${w}" y1="${fy + 0.5}" y2="${fy + 0.5}" stroke="${C.rule}"/></svg>`;
    return { pages: [{ svg, w, h, wMm: null, hMm: null }], screen: true, w, h, minUnits: 9.5 };
  }

  /* ========================================================================================================
   * 22. DELAY CURVE: POINTS AND MANUAL MODE
   * --------------------------------------------------------------------------------------------------------
   * Curve points from rows, and the manually picked curve.
   * ====================================================================================================== */
  const FORKCOL = [OI.orange, OI.green, OI.purple, OI.sky, OI.black, OI.yellow];
  /** A delay curve point for a row’s start or finish. */
  function cvPoint(r, kind, on) {
    const S = kind === 's';
    return {
      r,
      kind,
      pk: S ? r.key + '\u0001s' : r.key,
      x: S ? r.bS : r.bF,
      y: S ? r.dS : r.dF,
      fc: S ? !!r.fcS : !!r.fc,
      sel: false,
      seq: 0,
      sub: S ? 0 : 1,
      alt: [],
      on
    };
  }
  /** Whether a row’s start or finish delay can be plotted. */
  function cvAvail(r, kind) {
    return kind === 's'
      ? r.dS != null && r.bS != null && r.aS != null && !r.apMs && !r.abMs
      : r.dF != null && r.bF != null && r.aF != null;
  }
  /** Delay curve data in manual mode (the points the analyst picked and joined). */
  function curveDataManual() {
    const A = curveDataAuto(),
      M = state.cvMan || (state.cvMan = []),
      inLine = new Set(M);
    const base = {
      manual: true,
      ticks: !!A.ticks,
      wbs: A.wbs || null,
      pts: [],
      plot: [],
      cands: [],
      abo: [],
      aboOn: [],
      forks: [],
      forkCands: [],
      omit: [],
      sel: A.sel || null,
      scope: A.scope || '',
      side: A.side || state.opts.logic,
      succ: !!A.succ,
      shown: !!A.shown,
      keys: [],
      nHidden: 0
    };
    if (A.msg) {
      base.msg =
        A.msg +
        ' Manual drawing uses the points on the automatic curve' +
        (A.ticks ? '.' : ' and its forks.');
      return base;
    }
    const C = new Map();
    for (const p of A.plot || [])
      if (!C.has(p.pk))
        C.set(p.pk, { ...cvPoint(p.r, p.kind, false), sel: !!p.sel, succ: !!p.succ, src: 'path' });
    for (const f of A.forks || [])
      for (const q of f.pts) {
        const pk = q.r.key;
        if (!C.has(pk) && cvAvail(q.r, 'f'))
          C.set(pk, {
            ...cvPoint(q.r, 'f', false),
            src: 'fork',
            fork: f.split ? `split of ${f.pkg}` : `fork via ${idOfKey(f.p)} into ${idOfKey(f.at)}`
          });
      }
    const cands = [...C.values()];
    for (const c of cands) c.on = inLine.has(c.pk);
    const line = M.filter(pk => C.has(pk)).map(pk => ({ ...C.get(pk), on: true }));
    Object.assign(base, {
      pts: line,
      plot: line,
      cands,
      keys: line.map(p => p.r.key),
      nHidden: M.length - line.length,
      nFork: cands.filter(c => c.src === 'fork').length
    });
    if (!cands.length)
      base.msg = 'No points are plotted on the automatic curve. Check it in Automatic mode first.';
    return base;
  }
  /** Delay curve data in the chosen mode. */
  function curveData() {
    return state.opts.cvMode === 'manual' ? curveDataManual() : curveDataAuto();
  }

  /* ========================================================================================================
   * 23. DELAY CURVE LABELS
   * --------------------------------------------------------------------------------------------------------
   * The text shown, and manual positions and sizes.
   * ====================================================================================================== */
  /** Which fields the delay curve labels show. */
  function cvLabFields() {
    return Object.assign(
      { id: true, name: true, kind: true, date: true, delay: true },
      state.opts.cvLab || {}
    );
  }
  /** Saves the delay curve label positions and sizes. */
  function saveCL() {
    if (state.clFor) store.set(state.clFor, state.cvLabAdj || {});
  }
  /** Sets the label field tick boxes from the settings. */
  function cvLabSync() {
    const LF = cvLabFields(),
      b = $('#cvLabF');
    if (!b) return;
    b.querySelectorAll('input[data-lf]').forEach(i => {
      i.checked = !!LF[i.dataset.lf];
    });
    const n = Object.keys(state.cvLabAdj || {}).length;
    const r = b.querySelector('[data-cl=reset]');
    r.disabled = !n;
    r.textContent = n
      ? `Reset ${n} moved or resized label${n === 1 ? '' : 's'}`
      : 'No labels moved or resized';
  }
  {
    const P = $('#cvPlot');
    let D = null;
    const pt = (svg, ev) => {
      const q = svg.createSVGPoint();
      q.x = ev.clientX;
      q.y = ev.clientY;
      return q.matrixTransform(svg.getScreenCTM().inverse());
    };
    P.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const g = e.target.closest && e.target.closest('[data-lk]');
      if (!g) return;
      const svg = g.ownerSVGElement,
        r = g.querySelector('rect.lb');
      if (!svg || !r) return;
      e.preventDefault();
      e.stopPropagation();
      g.setPointerCapture(e.pointerId);
      D = {
        g,
        svg,
        rs: !!e.target.closest('[data-lkr]'),
        p0: pt(svg, e),
        b: {
          x: +r.getAttribute('x'),
          y: +r.getAttribute('y'),
          w: +r.getAttribute('width'),
          h: +r.getAttribute('height')
        },
        r,
        key: g.dataset.lk,
        px: +g.dataset.px,
        py: +g.dataset.py,
        fs: +g.dataset.fs,
        moved: false
      };
    });
    P.addEventListener('pointermove', e => {
      if (!D) return;
      const q = pt(D.svg, e),
        dx = q.x - D.p0.x,
        dy = q.y - D.p0.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) D.moved = true;
      if (!D.moved) return;
      if (D.rs) {
        D.r.setAttribute('width', Math.max(D.fs * 4, D.b.w + dx).toFixed(1));
        D.r.setAttribute('height', Math.max(D.fs * 1.6, D.b.h + dy).toFixed(1));
      } else D.g.setAttribute('transform', `translate(${dx.toFixed(1)},${dy.toFixed(1)})`);
    });
    const end = e => {
      if (!D) return;
      const d = D;
      D = null;
      if (!d.moved) return;
      const q = pt(d.svg, e),
        dx = q.x - d.p0.x,
        dy = q.y - d.p0.y,
        A = state.cvLabAdj || (state.cvLabAdj = {}),
        a = A[d.key] || {};
      if (d.rs) {
        const w = Math.max(d.fs * 4, d.b.w + dx);
        a.w = Math.round((w / d.fs) * 100) / 100;
        if (a.dx == null) {
          a.dx = Math.round(((d.b.x + w / 2 - d.px) / d.fs) * 100) / 100;
          a.dy = Math.round(((d.b.y + d.b.h / 2 - d.py) / d.fs) * 100) / 100;
        }
      } else {
        a.dx = Math.round(((d.b.x + dx + d.b.w / 2 - d.px) / d.fs) * 100) / 100;
        a.dy = Math.round(((d.b.y + dy + d.b.h / 2 - d.py) / d.fs) * 100) / 100;
      }
      A[d.key] = a;
      saveCL();
      renderCurve();
      cvLabSync();
    };
    P.addEventListener('pointerup', end);
    P.addEventListener('pointercancel', () => {
      if (D) {
        D.g.removeAttribute('transform');
        D = null;
      }
    });
    P.addEventListener('dblclick', e => {
      const g = e.target.closest && e.target.closest('[data-lk]');
      if (!g) return;
      const A = state.cvLabAdj || {};
      if (A[g.dataset.lk]) {
        delete A[g.dataset.lk];
        saveCL();
        renderCurve();
        cvLabSync();
        toast('Label returned to automatic placement');
      }
    });
  }
  $('#cvPlot').addEventListener('click', e => {
    const g = e.target.closest && e.target.closest('[data-lg]');
    if (!g) return;
    const k = g.dataset.lg,
      H = new Set(state.opts.cvHide || []);
    H.has(k) ? H.delete(k) : H.add(k);
    state.opts.cvHide = [...H];
    saveOpts();
    renderCurve();
  });
  $('#cvLabF').addEventListener('change', e => {
    const k = e.target.dataset.lf;
    if (!k) return;
    const L = cvLabFields();
    L[k] = e.target.checked;
    state.opts.cvLab = L;
    saveOpts();
    renderCurve();
  });
  $('#cvLabF').addEventListener('click', e => {
    const b = e.target.closest('[data-cl]');
    if (!b) return;
    if (b.dataset.cl === 'reset') {
      state.cvLabAdj = {};
      saveCL();
      renderCurve();
      cvLabSync();
      toast('Labels returned to automatic placement');
    }
  });

  /* ========================================================================================================
   * 24. PROSPECTIVE DELAY
   * --------------------------------------------------------------------------------------------------------
   * The delay to a milestone forecast at successive dates (each with its basis), plotted as a separate
   * series.
   * ====================================================================================================== */
  var PDCOLS = [OI.verm, OI.green, OI.purple, OI.orange, OI.sky, OI.black];
  /* a series is either prospective delay to a milestone (kind 'pd', with ms) or a custom series entered by hand with a name and no milestone (kind 'cust') */
  function pdClean(L) {
    return (Array.isArray(L) ? L : [])
      .filter(s => s && (s.kind === 'cust' ? String(s.name || '').trim() : s.ms && s.ms.id))
      .map((s, i) => ({
        id: String(s.id || 'p' + i),
        kind: s.kind === 'cust' ? 'cust' : 'pd',
        name: String(s.name || '').trim(),
        ms: s.kind === 'cust' ? null : { id: String(s.ms.id), name: String(s.ms.name || '') },
        col: /^#[0-9a-f]{6}$/i.test(s.col || '') ? s.col : PDCOLS[i % PDCOLS.length],
        on: s.on !== false,
        lab: s.lab !== false,
        pts: (Array.isArray(s.pts) ? s.pts : [])
          .filter(q => q && q.d && isFinite(+q.v))
          .map((q, k) => ({
            id: String(q.id || 'q' + k),
            d: String(q.d),
            v: Math.round(+q.v * 10) / 10,
            basis: String(q.basis || ''),
            join: q.join !== false
          }))
      }));
  }
  const pdCu = s => !!s && s.kind === 'cust';
  /** Short name of a prospective delay or custom series (milestone ID or series name). */
  function pdShort(s) {
    return pdCu(s) ? s.name : s.ms.id;
  }
  /** Full name of a prospective delay or custom series, for lists and the legend. */
  function pdTitle(s) {
    return pdCu(s) ? s.name : `${s.ms.id}${s.ms.name ? ' — ' + dispName(s.ms.name) : ''}`;
  }
  /** Saves the prospective delay series for these programmes. */
  function savePd() {
    if (state.pdFor) store.set(state.pdFor, pdClean(state.pd));
  }
  /** The prospective delay series to plot. */
  function pdShown() {
    if (state.opts.pdShow === false) return [];
    return (state.pd || [])
      .filter(s => s.on)
      .map(s => ({
        ...s,
        pts: s.pts.map(q => ({ ...q, x: parseDate(q.d), y: q.v })).filter(q => q.x != null)
      }))
      .filter(s => s.pts.length);
  }
  /** Basis of comparison text describing the prospective delay series. */
  function pdBasis() {
    const cd = state.curve;
    if (!state.opts.curve || !cd || !cd.plot) return null;
    const S = pdShown();
    if (!S.length) return null;
    const u = state.opts.basis === 'cal' ? 'calendar days' : 'working days';
    return S.map(s => {
      const P = [...s.pts].sort((a, b) => a.x - b.x),
        J = P.filter(q => q.join).length;
      if (pdCu(s))
        return `The delay curve also shows a series entered by the person preparing this comparison, “${s.name}”, in ${u}: ${P.map(q => `${sg(q.v)} as at ${fD(q.x)}${q.basis ? ` (${q.basis.replace(/[.;\s]+$/, '')})` : ''}`).join('; ')}. These points are shown as diamonds${J > 1 ? `; ${J === P.length ? 'they are' : `the ${numW(J)} shown filled are`} joined by a line in date order` : ''}. They are values entered on the stated bases and are not derived from either programme; the line between two of them is drawn for legibility only.`;
      return `The delay curve also shows the prospective delay to ${s.ms.id}${s.ms.name ? ` “${dispName(s.ms.name)}”` : ''}, being the delay to that milestone expected at the date shown, in ${u}, on the following bases: ${P.map(q => `${sg(q.v)} as at ${fD(q.x)}${q.basis ? ` (${q.basis.replace(/[.;\s]+$/, '')})` : ''}`).join('; ')}. These points are shown as squares${J > 1 ? `; ${J === P.length ? 'they are' : `the ${numW(J)} shown filled are`} joined by a dashed line in date order` : ''}. They are forecasts of the delay to the milestone at those dates and are not derived from the as-built programme; the line between two of them is drawn for legibility only.`;
    }).join(' ');
  }
  /** Milestone choices for a prospective delay series. */
  function pdMsList() {
    const R = state.res && state.res.ab;
    if (!R) return '';
    const A = [...R.recs.values()].filter(r => r.kind !== 'WBS');
    const ms = A.filter(r => r.atype === 'TT_Mile' || r.atype === 'TT_FinMile');
    return `<datalist id="pdml">${ms
      .concat(A.filter(r => !(r.atype === 'TT_Mile' || r.atype === 'TT_FinMile')))
      .slice(0, 3000)
      .map(
        r =>
          `<option value="${esc(r.id)}">${esc(dispName(r.name || ''))}${r.atype === 'TT_Mile' || r.atype === 'TT_FinMile' ? ' (milestone)' : ''}</option>`
      )
      .join('')}</datalist>`;
  }
  /** Opens the prospective delay drawer. */
  function pdOpen(kind) {
    if (!state.res) {
      toast('Load the programmes first.');
      return;
    }
    if (!$('#winDrawer').hidden) winClose();
    if (kind) {
      const L = state.pd || [],
        i = L.findIndex(s => (s.kind || 'pd') === kind);
      state.pdCur = i >= 0 ? i : L.length;
      state.pdNew = kind;
      state.pdEdit = null;
    }
    const D = $('#pdDrawer');
    D.hidden = false;
    document.body.classList.add('pddrawer-on');
    pdRender();
    renderCurve();
  }
  /** Closes the prospective delay drawer. */
  function pdClose(quiet) {
    $('#pdDrawer').hidden = true;
    document.body.classList.remove('pddrawer-on');
    state.pdEdit = null;
    if (!quiet) renderCurve();
  }
  /** Saves and redraws after a prospective delay change. */
  function pdChanged() {
    savePd();
    renderCurve();
    pdSync();
    if (!$('#pdDrawer').hidden) pdRender();
  }
  /** Updates the Prospective delay button’s count. */
  function pdSync() {
    const n = k => (state.pd || []).filter(s => (s.kind || 'pd') === k).reduce((a, s) => a + s.pts.length, 0),
      a = n('pd'),
      b = n('cust');
    $('#pdBtn').textContent = a ? `Prospective delay (${a})…` : 'Prospective delay…';
    $('#cuBtn').textContent = b ? `Custom series (${b})…` : 'Custom series…';
  }
  /** Draws the prospective delay drawer (series, points and the entry form). */
  function pdRender() {
    const D = $('#pdDrawer'),
      L = state.pd || (state.pd = []),
      ci = state.pdCur >= L.length ? L.length : Math.min(state.pdCur || 0, Math.max(0, L.length - 1)),
      S = L[ci] || null,
      CU = S ? pdCu(S) : state.pdNew === 'cust',
      E = state.pdEdit,
      q = S && E != null ? S.pts.find(x => x.id === E) : null,
      u = state.opts.basis === 'cal' ? 'calendar days' : 'working days';
    const P = S ? [...S.pts].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)) : [];
    D.innerHTML = `<div class="wdhead"><h2>${CU ? 'Custom series' : 'Prospective delay'}</h2><button class="btn small" type="button" data-pd="close" title="Close">×</button></div>
  <p class="sub">${CU ? 'A series of values entered by hand, not tied to a milestone (for example the delay claimed, or the extension of time granted, at successive dates), each with its basis. The points are plotted on the delay curve as a separate series (diamonds); tick “Join” to join them, in date order, by a line.' : 'The delay to a milestone expected at successive dates, for example as forecast in each programme update or claim, each with its basis. The points are plotted on the delay curve as a separate series (squares); tick “Join” to join them, in date order, by a dashed line.'} Kept for these programmes in this browser, in saved views and in the work file.</p>
  ${pdMsList()}
  <div class="pdser"><select id="pdSer" aria-label="Series">${L.map((s, i) => `<option value="${i}"${i === ci ? ' selected' : ''}>${pdCu(s) ? 'Custom: ' : 'Prospective: '}${esc(pdTitle(s))} (${s.pts.length})</option>`).join('')}<option value="new"${!S && !CU ? ' selected' : ''}>New prospective delay series (choose a milestone)…</option><option value="newc"${!S && CU ? ' selected' : ''}>New custom series (enter a name)…</option></select>${S ? `<input type="color" id="pdCol" value="${esc(S.col)}" title="Colour of this series"><label class="chk" title="Show this series on the delay curve"><input type="checkbox" id="pdOn"${S.on ? ' checked' : ''}> Show</label><label class="chk" title="Label the points of this series"><input type="checkbox" id="pdLab"${S.lab !== false ? ' checked' : ''}> Labels</label>` : ''}</div>
  ${
    CU
      ? `<form class="winform" id="pdNmF" autocomplete="off" style="margin-top:8px"><label>Name of the series (shown in the legend)<div class="wrow"><input type="text" name="nm" maxlength="80" value="${esc(S ? S.name : '')}" placeholder="e.g. Delay claimed by the Contractor" required><button class="btn small" type="submit">${S ? 'Rename' : 'Create'}</button>${S ? '<button class="btn small" type="button" data-pd="delser">Remove series</button>' : ''}</div></label></form>`
      : `<form class="winform" id="pdMsF" autocomplete="off" style="margin-top:8px"><label>Reference milestone<div class="wrow"><input type="text" name="ms" list="pdml" value="${esc(S ? S.ms.id : '')}" placeholder="Milestone Activity ID" required><button class="btn small" type="submit">${S ? 'Change' : 'Set'}</button>${S ? '<button class="btn small" type="button" data-pd="delser">Remove series</button>' : ''}</div></label><div class="wnote" id="pdMsN">${S ? esc(dispName(S.ms.name)) : ''}</div></form>`
  }
  ${
    S
      ? `<form class="winform" id="pdF" autocomplete="off"><fieldset><legend>${q ? 'Edit point' : 'Add a point'}</legend>
    <div class="wrow"><label style="flex:0 0 auto">Date<input type="date" name="d" value="${esc(q ? q.d : '')}" required></label><label style="flex:0 0 110px">${CU ? 'Delay' : 'Expected delay'} (${u === 'calendar days' ? 'cal. days' : 'work. days'})<input type="number" name="v" step="0.5" value="${q ? q.v : ''}" required></label></div>
    <label>Basis<input type="text" name="basis" list="pdbl" maxlength="160" value="${esc(q ? q.basis : '')}" placeholder="e.g. Update 05 forecast; Contractor's EOT claim 3"></label>
    <datalist id="pdbl">${[...new Set(L.flatMap(s => s.pts.map(x => x.basis)).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join('')}</datalist>
    <div class="wfoot"><button class="btn" type="button" data-pd="reset">${q ? 'Cancel edit' : 'Reset'}</button><button class="btn primary" type="submit">${q ? 'Save point' : 'Add point'}</button></div></fieldset></form>
  <h3>Points for ${esc(pdShort(S))}</h3>${P.length ? `<table class="pdtbl"><thead><tr><th>Date</th><th>Basis</th><th class="n">Delay</th><th title="Join this point into the line">Join</th><th></th></tr></thead><tbody>${P.map(x => `<tr${x.id === E ? ' class="editing"' : ''}><td class="m">${fD(parseDate(x.d))}</td><td>${esc(x.basis)}</td><td class="n">${sg(x.v)}</td><td><input type="checkbox" data-pdj="${esc(x.id)}"${x.join ? ' checked' : ''} aria-label="Join"></td><td><span class="wb"><button class="btn small" type="button" data-pd="edit" data-q="${esc(x.id)}">Edit</button><button class="btn small" type="button" data-pd="del" data-q="${esc(x.id)}" title="Remove">×</button></span></td></tr>`).join('')}</tbody></table><div class="wfoot" style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px"><button class="btn small" type="button" data-pd="joinall">Join all</button><button class="btn small" type="button" data-pd="joinnone">Join none</button></div>` : '<p class="empty">No points yet.</p>'}`
      : ''
  }`;
    const nf = $('#pdNmF');
    if (nf)
      nf.addEventListener('submit', e => {
        e.preventDefault();
        const nm = nf.nm.value.trim();
        if (!nm) return;
        if (S) S.name = nm;
        else {
          L.push({
            id: 'p' + Date.now().toString(36),
            kind: 'cust',
            name: nm,
            ms: null,
            col: PDCOLS[L.length % PDCOLS.length],
            on: true,
            pts: []
          });
          state.pdCur = L.length - 1;
        }
        if (state.opts.pdShow === false) {
          state.opts.pdShow = true;
          saveOpts();
        }
        pdChanged();
        const d = $('#pdF');
        if (d) d.d.focus();
      });
    const mf = $('#pdMsF');
    if (mf)
      mf.addEventListener('submit', e => {
        e.preventDefault();
        const id = mf.ms.value.trim(),
          R = state.res.ab,
          rec = R.recs.get(normId(id));
        if (!rec || rec.kind === 'WBS') {
          $('#pdMsN').textContent =
            `${id} is not an activity in the ${state.single ? '' : 'as-built '}programme.`;
          return;
        }
        if (S) {
          S.ms = { id: rec.id, name: rec.name || '' };
        } else {
          L.push({
            id: 'p' + Date.now().toString(36),
            ms: { id: rec.id, name: rec.name || '' },
            col: PDCOLS[L.length % PDCOLS.length],
            on: true,
            pts: []
          });
          state.pdCur = L.length - 1;
        }
        if (state.opts.pdShow === false) {
          state.opts.pdShow = true;
          saveOpts();
        }
        pdChanged();
        const d = $('#pdF');
        if (d) d.d.focus();
      });
    const f = $('#pdF');
    if (f)
      f.addEventListener('submit', e => {
        e.preventDefault();
        const d = f.d.value,
          v = parseFloat(f.v.value);
        if (!d || !isFinite(v)) {
          toast('Enter the date and the expected delay.');
          return;
        }
        const np = {
          id: q ? q.id : 'q' + Date.now().toString(36),
          d,
          v: Math.round(v * 10) / 10,
          basis: f.basis.value.trim(),
          join: q ? q.join : true
        };
        if (q) S.pts[S.pts.indexOf(q)] = np;
        else S.pts.push(np);
        state.pdEdit = null;
        pdChanged();
        toast(q ? 'Point updated' : `Point added: ${sg(np.v)} as at ${fD(parseDate(d))}`);
        const g = $('#pdF');
        if (g) g.d.focus();
      });
  }
  {
    const tog = k => {
      const D = $('#pdDrawer'),
        S = (state.pd || [])[state.pdCur || 0],
        cur = S ? S.kind || 'pd' : state.pdNew || 'pd';
      if (!D.hidden && cur === k) pdClose();
      else pdOpen(k);
    };
    $('#pdBtn').addEventListener('click', () => tog('pd'));
    $('#cuBtn').addEventListener('click', () => tog('cust'));
  }
  $('#pdDrawer').addEventListener('change', e => {
    const L = state.pd || [],
      S = L[state.pdCur || 0];
    if (e.target.id === 'pdSer') {
      if (e.target.value === 'new' || e.target.value === 'newc') {
        state.pdCur = L.length;
        state.pdNew = e.target.value === 'newc' ? 'cust' : 'pd';
        state.pdEdit = null;
        pdRender();
        const m = $('#pdMsF') || $('#pdNmF');
        if (m) (m.ms || m.nm).focus();
      } else {
        state.pdCur = +e.target.value;
        state.pdEdit = null;
        pdRender();
      }
      return;
    }
    if (!S) return;
    if (e.target.id === 'pdCol') {
      S.col = e.target.value;
      pdChanged();
      return;
    }
    if (e.target.id === 'pdOn') {
      S.on = e.target.checked;
      pdChanged();
      return;
    }
    if (e.target.id === 'pdLab') {
      S.lab = e.target.checked;
      pdChanged();
      return;
    }
    const j = e.target.dataset.pdj;
    if (j != null) {
      const x = S.pts.find(p => p.id === j);
      if (x) {
        x.join = e.target.checked;
        pdChanged();
      }
    }
  });
  $('#pdDrawer').addEventListener('input', e => {
    if (e.target.id === 'pdCol') {
      const S = (state.pd || [])[state.pdCur || 0];
      if (S) {
        S.col = e.target.value;
        renderCurve();
      }
    }
  });
  $('#pdDrawer').addEventListener('click', e => {
    const b = e.target.closest('[data-pd]');
    if (!b) return;
    const a = b.dataset.pd,
      L = state.pd || [],
      S = L[state.pdCur || 0];
    if (a === 'close') {
      pdClose();
      return;
    }
    if (!S) return;
    if (a === 'reset') {
      state.pdEdit = null;
      pdRender();
      return;
    }
    if (a === 'edit') {
      state.pdEdit = b.dataset.q;
      pdRender();
      return;
    }
    if (a === 'del') {
      S.pts = S.pts.filter(x => x.id !== b.dataset.q);
      if (state.pdEdit === b.dataset.q) state.pdEdit = null;
      pdChanged();
      return;
    }
    if (a === 'joinall' || a === 'joinnone') {
      S.pts.forEach(x => {
        x.join = a === 'joinall';
      });
      pdChanged();
      return;
    }
    if (a === 'delser') {
      L.splice(state.pdCur || 0, 1);
      state.pdCur = 0;
      state.pdEdit = null;
      pdChanged();
      toast(
        pdCu(S) ? `Custom series “${S.name}” removed` : `Prospective delay series for ${S.ms.id} removed`
      );
    }
  });

  /* ========================================================================================================
   * 25. WINDOWS OF THE ANALYSIS
   * --------------------------------------------------------------------------------------------------------
   * Named periods from the start of one activity to the start or finish of another (as-built dates).
   * ====================================================================================================== */
  var WINCOLS = [OI.orange, OI.sky, OI.green, OI.yellow, OI.blue, OI.verm, OI.purple, OI.black];
  /** Validates the stored windows. */
  function winClean(L) {
    const act = a => (a && a.id ? { id: String(a.id), kind: a.kind === 'f' ? 'f' : 's' } : null);
    return (Array.isArray(L) ? L : [])
      .filter(w => w && w.s && w.f)
      .map((w, i) => ({
        id: String(w.id || 'w' + i),
        name: String(w.name || ''),
        s: String(w.s),
        f: String(w.f),
        sAct: act(w.sAct),
        fAct: act(w.fAct),
        col: /^#[0-9a-f]{6}$/i.test(w.col || '') ? w.col : WINCOLS[i % WINCOLS.length],
        on: w.on !== false
      }));
  }
  /** Saves the windows for these programmes. */
  function saveWin() {
    if (state.winFor) store.set(state.winFor, winClean(state.win));
  }
  /* windows are numbered in the order defined; the label is "Window n: name" */
  function winLabel(w, i) {
    const n = `Window ${i + 1}`,
      nm = String(w.name || '').trim();
    return nm && nm.toLowerCase() !== n.toLowerCase() ? `${n}: ${nm}` : n;
  }
  /** The windows to show on the delay curve, with their dates. */
  function winShown() {
    if (state.opts.winShow === false) return [];
    return (state.win || [])
      .map((w, i) => ({ ...w, label: winLabel(w, i), sd: parseDate(w.s), fd: parseDate(w.f) }))
      .filter(w => w.on)
      .filter(w => w.sd != null && w.fd != null && w.fd >= w.sd);
  }
  /** Activities that can open or close a window, with their as-built dates. */
  function winActs() {
    if (state._winActsFor === state.rows && state._winActs) return state._winActs;
    const R = state.res && state.res.ab;
    if (!R) return [];
    const byAb = new Map();
    for (const r of state.rows || []) if (r.abKey) byAb.set(r.abKey, r);
    const L = [];
    for (const rec of R.recs.values()) {
      if (rec.kind === 'WBS') continue;
      const r = byAb.get(rec.key);
      L.push({
        id: rec.id,
        key: rec.key,
        name: rec.name || '',
        s: r && r.bS != null ? r.bS : rec.s,
        f: r && r.bF != null ? r.bF : rec.f
      });
    }
    L.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
    state._winActs = L;
    state._winActsFor = state.rows;
    return L;
  }
  /** The window activity with an Activity ID. */
  function winAct(id) {
    const k = normId(id);
    return winActs().find(a => a.key === k || normId(a.id) === k) || null;
  }
  /** Describes a window’s start and end (dates and activities). */
  function winDesc(w) {
    const ad = (a, end) =>
      a ? ` (${state.single ? '' : 'as-built '}${a.kind === 'f' ? 'finish' : 'start'} of ${a.id})` : '';
    return `${fD(parseDate(w.s))}${ad(w.sAct)} to ${fD(parseDate(w.f))}${ad(w.fAct)}`;
  }
  /** Basis of comparison text describing the windows. */
  function winBasis() {
    const cd = state.curve;
    if (!state.opts.curve || !cd || !cd.plot || !cd.plot.length) return null;
    const W = winShown();
    if (!W.length) return null;
    return `The delay curve shows ${W.length === 1 ? 'one window' : numW(W.length) + ' windows'} of the analysis as shaded bands: ${W.map(w => `${w.label}, from ${winDesc(w)}`).join('; ')}. The window dates are taken from the ${state.single ? '' : 'as-built '}dates of the activities named, as the start and end of each window.`;
  }
  /** Updates the Windows button and tick box. */
  function winSyncUI() {
    const n = (state.win || []).length;
    $('#cv-win').checked = state.opts.winShow !== false;
    $('#cv-win').disabled = !n;
    $('#winBtn').textContent = n ? `Windows (${n})…` : 'Windows…';
  }
  /** Saves and redraws after a window change. */
  function winChanged() {
    saveWin();
    state._winActs = null;
    renderCurve();
    winSyncUI();
    if (!$('#winDrawer').hidden) winListRender();
  }
  /** Opens the windows drawer. */
  function winOpen() {
    if (!state.res) {
      toast('Load the programmes first.');
      return;
    }
    if (!$('#pdDrawer').hidden) pdClose(true);
    mmDatalists();
    const D = $('#winDrawer');
    D.hidden = false;
    document.body.classList.add('windrawer-on');
    winDrawerRender();
    renderCurve();
    const n = D.querySelector('input[name=wname]');
    if (n) n.focus();
  }
  /** Closes the windows drawer. */
  function winClose() {
    $('#winDrawer').hidden = true;
    document.body.classList.remove('windrawer-on');
    state.winEdit = null;
    renderCurve();
  }
  /** Activity choices for a window start or end on a date. */
  function winOpts(date, ends) {
    if (date == null) return '<option value="">Enter a date or an Activity ID</option>';
    const L = [];
    for (const a of winActs()) {
      if (a.s === date) L.push({ v: a.id + '|s', t: `${a.id} — ${a.name}${ends ? ' (start)' : ''}` });
      if (ends && a.f === date) L.push({ v: a.id + '|f', t: `${a.id} — ${a.name} (finish)` });
    }
    if (!L.length)
      return `<option value="">No activity ${ends ? 'starts or finishes' : 'starts'} on ${fD(date)}</option>`;
    return (
      `<option value="">— ${L.length} activit${L.length === 1 ? 'y' : 'ies'} ${ends ? 'starting or finishing' : 'starting'} on ${fD(date)}: choose (optional) —</option>` +
      L.map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('')
    );
  }
  /* default start of a new window: the start of the first activity of the project for the first window; the end of the previous window thereafter */
  function winDefaultStart() {
    const L = state.win || [];
    if (L.length) {
      const p = L[L.length - 1];
      return { s: p.f, act: p.fAct ? { ...p.fAct } : null };
    }
    let best = null;
    for (const a of winActs())
      if (
        a.s != null &&
        (best == null ||
          a.s < best.s ||
          (a.s === best.s && String(a.id).localeCompare(String(best.id), undefined, { numeric: true }) < 0))
      )
        best = a;
    return best ? { s: isoD(best.s), act: { id: best.id, kind: 's' } } : { s: '', act: null };
  }
  /** Draws the windows drawer (form and list). */
  function winDrawerRender() {
    const D = $('#winDrawer'),
      E = state.winEdit,
      w = E && E.i != null ? state.win[E.i] : null,
      ni = w ? E.i : (state.win || []).length,
      DS = w ? null : winDefaultStart();
    D.innerHTML = `<div class="wdhead"><h2>Windows</h2><button class="btn small" type="button" data-wd="close" title="Close">×</button></div>
  <p class="sub">A window runs from the start of one activity to the start or finish of another, taken from the ${state.single ? '' : 'as-built '}programme. Enter a date to list the activities that start (or, for the end, start or finish) on it, or enter an Activity ID to take the date from that activity. Windows are shown as shaded bands on the delay curve and are kept for these programmes in this browser, in saved views and in the work file.</p>
  <form class="winform" id="winForm" autocomplete="off">
    <label>Name of Window ${ni + 1}<input type="text" name="wname" maxlength="80" value="${esc(w ? w.name : '')}" placeholder="e.g. Design"></label>
    <fieldset><legend>Start of the window</legend>
      <div class="wrow"><input type="date" name="ws" value="${esc(w ? w.s : DS.s)}" aria-label="Start date"><span>or</span><input type="text" name="wsid" list="mmdl-ab" placeholder="Activity ID" value="${esc(w && w.sAct ? w.sAct.id : DS && DS.act ? DS.act.id : '')}" aria-label="Activity ID for the start"></div>
      <select name="wsact" aria-label="Activity starting on that date">${winOpts(w ? parseDate(w.s) : DS.s ? parseDate(DS.s) : null, !w && !!(DS.act && DS.act.kind === 'f'))}</select><div class="wnote" data-n="s">${!w && DS.s ? (ni ? `From the end of Window ${ni}${DS.act ? ` (${DS.act.kind === 'f' ? 'finish' : 'start'} of ${esc(DS.act.id)})` : ''}.` : `From the start of the first activity in the project${DS.act ? ` (${esc(DS.act.id)})` : ''}.`) : ''}</div></fieldset>
    <fieldset><legend>End of the window</legend>
      <div class="wrow"><input type="date" name="wf" value="${esc(w ? w.f : '')}" aria-label="End date"><span>or</span><input type="text" name="wfid" list="mmdl-ab" placeholder="Activity ID" value="${esc(w && w.fAct ? w.fAct.id : '')}" aria-label="Activity ID for the end"><select name="wfk" aria-label="Start or finish of that activity" style="width:auto"><option value="f"${!w || !w.fAct || w.fAct.kind === 'f' ? ' selected' : ''}>finish</option><option value="s"${w && w.fAct && w.fAct.kind === 's' ? ' selected' : ''}>start</option></select></div>
      <select name="wfact" aria-label="Activity starting or finishing on that date">${winOpts(w ? parseDate(w.f) : null, true)}</select><div class="wnote" data-n="f"></div></fieldset>
    <div class="wrow"><label style="flex-direction:row;align-items:center;gap:6px">Colour <input type="color" name="wcol" value="${esc(w ? w.col : WINCOLS[(state.win || []).length % WINCOLS.length])}"></label></div>
    <div class="wfoot"><button class="btn" type="button" data-wd="reset">${w ? 'Cancel edit' : 'Reset'}</button><button class="btn primary" type="submit">${w ? 'Save changes' : 'Save window'}</button></div>
  </form>
  <h3>Windows defined</h3><div id="winList"></div>`;
    const f = $('#winForm');
    if (w) {
      if (w.sAct) f.wsact.value = w.sAct.id + '|' + w.sAct.kind;
      if (w.fAct) f.wfact.value = w.fAct.id + '|' + w.fAct.kind;
    } else if (DS && DS.act) f.wsact.value = DS.act.id + '|' + DS.act.kind;
    const note = (k, t) => {
      f.querySelector(`[data-n="${k}"]`).textContent = t || '';
    };
    f.ws.addEventListener('change', () => {
      const d = parseDate(f.ws.value);
      f.wsact.innerHTML = winOpts(d, false);
      note('s', '');
      if (f.wsid.value) {
        const a = winAct(f.wsid.value);
        if (!a || a.s !== d) f.wsid.value = '';
      }
    });
    f.wf.addEventListener('change', () => {
      const d = parseDate(f.wf.value);
      f.wfact.innerHTML = winOpts(d, true);
      note('f', '');
      if (f.wfid.value) {
        const a = winAct(f.wfid.value);
        if (!a || a[f.wfk.value] !== d) f.wfid.value = '';
      }
    });
    f.wsact.addEventListener('change', () => {
      const v = f.wsact.value;
      f.wsid.value = v ? v.split('|')[0] : '';
    });
    f.wfact.addEventListener('change', () => {
      const v = f.wfact.value;
      if (v) {
        const [id, k] = v.split('|');
        f.wfid.value = id;
        f.wfk.value = k;
      } else f.wfid.value = '';
    });
    const byId = which => {
      const isS = which === 's',
        inp = isS ? f.wsid : f.wfid,
        id = inp.value.trim();
      if (!id) return;
      const a = winAct(id);
      if (!a) {
        note(which, `${id} is not an activity in the ${state.single ? '' : 'as-built '}programme.`);
        return;
      }
      const k = isS ? 's' : f.wfk.value,
        d = a[k];
      if (d == null) {
        note(
          which,
          `${a.id} has no ${state.single ? '' : 'as-built '}${k === 's' ? 'start' : 'finish'} date.`
        );
        return;
      }
      inp.value = a.id;
      const di = isS ? f.ws : f.wf,
        sel = isS ? f.wsact : f.wfact;
      di.value = isoD(d);
      sel.innerHTML = winOpts(d, !isS);
      sel.value = a.id + '|' + k;
      note(which, `${fD(d)}: ${k === 's' ? 'start' : 'finish'} of ${a.id} ${a.name}`);
    };
    f.wsid.addEventListener('change', () => byId('s'));
    f.wfid.addEventListener('change', () => byId('f'));
    f.wfk.addEventListener('change', () => {
      if (f.wfid.value) byId('f');
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const s = f.ws.value,
        fi = f.wf.value;
      if (!s || !fi) {
        toast('Enter the start and end of the window.');
        return;
      }
      if (fi < s) {
        toast('The end of the window cannot be before its start.');
        return;
      }
      const act = v => {
        if (!v) return null;
        const [id, k] = v.split('|');
        return { id, kind: k === 'f' ? 'f' : 's' };
      };
      const L = state.win || (state.win = []),
        name = f.wname.value.trim();
      const nw = {
        id: w ? w.id : 'w' + Date.now().toString(36),
        name,
        s,
        f: fi,
        sAct: act(f.wsact.value),
        fAct: act(f.wfact.value),
        col: f.wcol.value,
        on: w ? w.on : true
      };
      if (w) L[E.i] = nw;
      else L.push(nw);
      if (state.opts.winShow === false) {
        state.opts.winShow = true;
        saveOpts();
      }
      state.winEdit = null;
      winChanged();
      winDrawerRender();
      toast(`${winLabel(nw, w ? E.i : L.length - 1)} ${w ? 'updated' : 'saved'}`);
    });
    winListRender();
  }
  /** Draws the list of windows in the drawer. */
  function winListRender() {
    const L = state.win || [],
      E = state.winEdit,
      el = $('#winList');
    if (!el) return;
    el.innerHTML = L.length
      ? L.map((w, i) => {
          const sd = parseDate(w.s),
            fd = parseDate(w.f);
          return `<div class="witem${E && E.i === i ? ' editing' : ''}" style="--wc:${esc(w.col)}"><label title="Show this window on the delay curve"><input type="checkbox" data-won="${i}"${w.on ? ' checked' : ''}>${esc(winLabel(w, i))}</label><span class="wb"><button class="btn small" type="button" data-wd="edit" data-i="${i}">Edit</button><button class="btn small" type="button" data-wd="del" data-i="${i}">Remove</button></span><span class="wd">${esc(winDesc(w))}${sd != null && fd != null ? ` · ${fd - sd} d` : ''}</span></div>`;
        }).join('') +
        `<div class="wfoot" style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px"><button class="btn small" type="button" data-wd="all">Show all</button><button class="btn small" type="button" data-wd="none">Hide all</button></div>`
      : '<p class="empty">No windows have been defined.</p>';
  }
  $('#winBtn').addEventListener('click', () => {
    if ($('#winDrawer').hidden) winOpen();
    else winClose();
  });
  $('#cv-win').addEventListener('change', e => {
    state.opts.winShow = e.target.checked;
    saveOpts();
    renderCurve();
  });
  $('#winDrawer').addEventListener('click', e => {
    const b = e.target.closest('[data-wd]');
    if (!b) return;
    const a = b.dataset.wd,
      L = state.win || [];
    if (a === 'close') {
      winClose();
      return;
    }
    if (a === 'reset') {
      state.winEdit = null;
      winDrawerRender();
      return;
    }
    if (a === 'edit') {
      state.winEdit = { i: +b.dataset.i };
      winDrawerRender();
      $('#winForm').wname.focus();
      return;
    }
    if (a === 'del') {
      const i0 = +b.dataset.i,
        w = L.splice(i0, 1)[0];
      if (state.winEdit) state.winEdit = null;
      winChanged();
      winDrawerRender();
      toast(
        `${w ? winLabel(w, i0) : 'Window'} removed${i0 < L.length ? '; the later windows have been renumbered' : ''}`
      );
      return;
    }
    if (a === 'all' || a === 'none') {
      L.forEach(w => {
        w.on = a === 'all';
      });
      winChanged();
    }
  });
  $('#winDrawer').addEventListener('change', e => {
    const i = e.target.dataset.won;
    if (i == null) return;
    const w = (state.win || [])[+i];
    if (w) {
      w.on = e.target.checked;
      winChanged();
    }
  });

  /* ========================================================================================================
   * 26. DELAY CURVE CATEGORIES
   * --------------------------------------------------------------------------------------------------------
   * Categories assigned to curve points; each category can be drawn as its own curve (joined or cumulative).
   * ====================================================================================================== */
  const CATCOLS = [OI.orange, OI.green, OI.purple, OI.sky, OI.verm, OI.black, OI.yellow, OI.blue];
  /** Validates the stored delay curve categories and their assignments. */
  function cvCatClean(v) {
    const c = v && typeof v === 'object' ? v : {};
    const cats = (Array.isArray(c.cats) ? c.cats : [])
      .filter(x => x && x.id)
      .map(x => ({
        id: String(x.id),
        name: String(x.name || 'Category'),
        col: /^#[0-9a-f]{6}$/i.test(x.col || '') ? x.col : OI.orange
      }));
    const ids = new Set(cats.map(x => x.id)),
      of = {};
    for (const [k, v2] of Object.entries(c.of || {})) {
      const a = [...new Set((Array.isArray(v2) ? v2 : [v2]).map(String))].filter(x => ids.has(x));
      if (a.length) of[k] = a;
    }
    return { cats, of };
  }
  /** Saves the delay curve categories for these programmes. */
  function saveCC() {
    if (state.ccFor) store.set(state.ccFor, cvCatClean(state.cvCat));
  }
  $('#oiBtn').addEventListener('click', () => {
    let n = 0;
    cvCats().forEach((c, i) => {
      c.col = CATCOLS[i % CATCOLS.length];
      n++;
    });
    (state.win || []).forEach((w, i) => {
      w.col = WINCOLS[i % WINCOLS.length];
      n++;
    });
    (state.pd || []).forEach((sr, i) => {
      sr.col = PDCOLS[i % PDCOLS.length];
      n++;
    });
    saveCC();
    saveWin();
    savePd();
    renderCurve();
    if (typeof winListRender === 'function' && $('#winDrawer') && !$('#winDrawer').hidden) winListRender();
    toast(
      n
        ? `${n} categor${n === 1 ? 'y, window or series' : 'ies, windows and series'} recoloured in the Okabe-Ito palette`
        : 'The curve already uses the Okabe-Ito palette; there are no categories, windows or prospective delay series to recolour'
    );
  });
  /** The delay curve categories. */
  function cvCats() {
    return (state.cvCat && state.cvCat.cats) || [];
  }
  /* the categories of a point: a point may belong to several, so the category lines link and fork at it */
  function cvCatIds(pk) {
    const c = state.cvCat;
    if (!c || !c.of) return [];
    const v = c.of[pk];
    if (v == null) return [];
    const a = Array.isArray(v) ? v : [v],
      cats = cvCats();
    return cats.filter(x => a.includes(x.id)).map(x => x.id);
  }
  /** Whether a curve point has a category. */
  function cvCatOf(pk) {
    return cvCatIds(pk).length > 0;
  }
  /** Category records assigned to a curve point. */
  function cvCatObjs(pk) {
    const a = cvCatIds(pk);
    return cvCats().filter(x => a.includes(x.id));
  }
  /** Whether any curve point has more than one category. */
  function cvCatShared(cd) {
    return ((cd && cd.plot) || []).some(p => cvCatIds(p.pk).length > 1);
  }
  /** The category curves to draw (joined or cumulative view). */
  function cvCatSeries(cd) {
    const v = state.opts.cvCatView || 'off',
      cats = cvCats(),
      pts = (cd && cd.plot) || [];
    if (v === 'colour') return null;
    if (v === 'off' || !cats.length || !pts.length || !pts.some(p => cvCatOf(p.pk))) return null;
    const S = [];
    if (v === 'joined') {
      for (const c of cats) {
        const a = pts.filter(p => cvCatIds(p.pk).includes(c.id));
        if (a.length) S.push({ c, pts: a.map(p => ({ x: p.x, y: p.y, own: true, p })) });
      }
    } else {
      const U = { id: '', name: 'Uncategorised', col: '#9ca3af', u: true },
        all = [...cats, U],
        acc = new Map(all.map(c => [c.id, 0])),
        ser = new Map(all.map(c => [c.id, []]));
      let prev = 0;
      pts.forEach(p => {
        const d = p.y - prev;
        prev = p.y;
        const ids = cvCatIds(p.pk);
        if (!ids.length) ids.push('');
        for (const id of ids) acc.set(id, acc.get(id) + d);
        for (const c of all)
          ser.get(c.id).push({ x: p.x, y: Math.round(acc.get(c.id) * 10) / 10, own: ids.includes(c.id), p });
      });
      for (const c of all) {
        const a = ser.get(c.id),
          i = a.findIndex(q => q.own);
        if (i < 0 || (c.u && !a.some(q => q.y !== 0))) continue;
        S.push({ c, pts: a.slice(Math.max(0, i - 1)) });
      }
    }
    return { view: v, S, main: state.opts.cvCatMain !== false };
  }
  const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
    numW = n => (n <= 10 ? NUMW[n] : String(n)),
    capW = n => {
      const w = numW(n);
      return w[0].toUpperCase() + w.slice(1);
    };
  /** Basis of comparison text describing the categories. */
  function cvCatBasis() {
    const cd = state.curve;
    if (!state.opts.curve || !cd || !cd.plot || !cd.plot.length) return null;
    const CS = cvCatSeries(cd),
      CO = !CS && cvCatColour(cd);
    if (!CS && !CO) return null;
    const nm = p => (p.r.abId || p.r.id) + (p.kind === 's' ? ' (start)' : '');
    const grp = cvCats()
        .map(c => ({ c, ids: cd.plot.filter(p => cvCatIds(p.pk).includes(c.id)).map(nm) }))
        .filter(g => g.ids.length),
      un = cd.plot.filter(p => !cvCatOf(p.pk)).map(nm);
    const sh = cd.plot.filter(p => cvCatIds(p.pk).length > 1);
    let t = `The points on the delay curve have been assigned, as a matter of judgment, to ${grp.length === 1 ? 'one category' : numW(grp.length) + ' categories'}: ${grp.map(g => `${g.c.name} (${g.ids.join(', ')})`).join('; ')}${un.length ? `; the remaining point${un.length === 1 ? '' : 's'} (${un.join(', ')}) ${un.length === 1 ? 'is' : 'are'} not assigned to a category` : ''}. ${
      sh.length
        ? `${sh.length === 1 ? 'One point has' : capW(sh.length) + ' points have'} been assigned to more than one category (${sh
            .map(
              p =>
                `${nm(p)}: ${cvCatObjs(p.pk)
                  .map(c => c.name)
                  .join(' and ')}`
            )
            .join(
              '; '
            )}), so that the category lines link and fork at ${sh.length === 1 ? 'that point' : 'those points'}. `
        : ''
    }`;
    if (CO)
      return (
        t +
        `The overall curve is drawn in the colour of the category of each point: the segment leading to a point takes the colour of that point's category${sh.length ? ' (striped in each of its colours where the point is in more than one category)' : ''}${un.length ? ', and segments leading to a point not assigned to a category are drawn in the usual colour of the curve' : ''}. The colouring indicates the categories assigned and does not of itself establish the cause of, or responsibility for, the change in delay over a segment.`
      );
    t +=
      CS.view === 'joined'
        ? `The points of each category are also joined, in the order in which they appear on the curve, by a separate line in the colour shown in the legend. Each such line shows the delay recorded at that category's points; the line between two points is drawn for legibility and does not represent the delay at intermediate dates.`
        : `For each category, a separate line shows the cumulative contribution of that category to the delay: the change in delay at each point (from the previous point on the curve or, for the first point, from zero) is attributed to the category of that point and accumulated over the points in the order in which they appear on the curve${CS.S.some(s => s.c.u) ? ', points not assigned to a category being shown as "Uncategorised"' : ''}. ${sh.length ? 'The whole of the change in delay at a point assigned to more than one category is attributed to each of those categories; the category lines therefore do not sum to the overall curve once such a point is reached, and the change at that point is counted more than once across the categories.' : 'At each point, the category lines sum to the overall curve.'} The attribution follows the categories assigned and does not of itself establish the cause of, or responsibility for, the delay.`;
    if (!CS.main) t += ' The overall curve is not shown.';
    return t;
  }
  /* "Overall curve coloured by category": the overall curve itself is drawn segment by segment in the colour of the category of the point each segment runs to */
  function cvCatColour(cd) {
    return (
      state.opts.cvCatView === 'colour' &&
      cvCats().length > 0 &&
      ((cd && cd.plot) || []).some(p => cvCatOf(p.pk))
    );
  }
  /** Table cell of category chips for a curve point. */
  function cvCatSel(pk) {
    const cur = cvCatIds(pk);
    return `<td class="cv-cat"><span class="cvchips">${cvCats()
      .map(c => {
        const on = cur.includes(c.id);
        return `<label class="cvchip${on ? ' on' : ''}" style="--cc:${esc(c.col)}" title="${on ? 'Remove from' : 'Add to'} ${esc(c.name)}"><input type="checkbox" data-cvcat="${esc(pk)}" value="${esc(c.id)}"${on ? ' checked' : ''}>${esc(c.name)}</label>`;
      })
      .join('')}</span></td>`;
  }
  /** Fills the categories dialog. */
  function cvCatRender() {
    const C = state.cvCat || (state.cvCat = { cats: [], of: {} }),
      cnt = id => Object.values(C.of).filter(v => (Array.isArray(v) ? v : [v]).includes(id)).length;
    $('#cvCatBody').innerHTML =
      `<div class="cardhead"><h2>Delay curve categories</h2><span class="mmbtns"><button class="btn small primary" type="button" data-cc="add">Add category</button><button class="btn small" type="button" data-cc="close">Close</button></span></div>
  <p class="sub">Define categories, for example by cause of delay or by party, then assign each point to one or more categories in the Category column of the table under the delay curve. Choose under “Category curves” whether each category's points are joined by their own line, or whether each category's cumulative contribution to the delay is shown. The categories and the assignments are kept for these programmes in this browser and in saved views.</p>
  ${C.cats.length ? `<div class="tbl"><table class="cctbl"><thead><tr><th>Colour</th><th>Name</th><th>Points assigned</th><th></th></tr></thead><tbody>${C.cats.map((c, i) => `<tr><td><input type="color" data-ccf="col" data-i="${i}" value="${esc(c.col)}" aria-label="Colour"></td><td><input type="text" data-ccf="name" data-i="${i}" value="${esc(c.name)}" maxlength="60" aria-label="Category name"></td><td class="m">${cnt(c.id)}</td><td class="mmact"><button class="btn small" type="button" data-cc="del" data-i="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No categories have been defined.</p>'}`;
  }
  /** Opens the categories dialog. */
  function cvCatOpen() {
    cvCatRender();
    const d = $('#cvCatDlg');
    if (!d.open) d.showModal();
  }
  /** Saves and redraws after a category change, keeping the table scroll. */
  function cvCatChanged() {
    saveCC();
    const sc = $('#cvTable .tbl'),
      t = sc ? sc.scrollTop : 0;
    renderCurve();
    const sc2 = $('#cvTable .tbl');
    if (sc2) sc2.scrollTop = t;
    syncCatUI();
  }
  /** Updates the category controls. */
  function syncCatUI() {
    const n = cvCats().length,
      v = state.opts.cvCatView || 'off';
    $('#cv-cat').value = v;
    $('#cv-catmain').checked = state.opts.cvCatMain !== false;
    $('#cv-catmain').disabled = v === 'off' || v === 'colour';
    $('#cvCatBtn').textContent = n ? `Categories (${n})…` : 'Categories…';
  }

  /* ========================================================================================================
   * 27. DELAY CURVE: DATA
   * --------------------------------------------------------------------------------------------------------
   * Curve data from the delays ticked on the chart, from WBS elements at one level (the top-down curve), or
   * automatically from the longest path or traced activities (with forks).
   * ====================================================================================================== */
  /** Delay curve data from the delays ticked on the Gantt chart. */
  function curveDataTicks() {
    const pts = [];
    for (const it of state.items) {
      if (it.t !== 'a') continue;
      const r = it.r;
      if (r.abOnly || r.kind === 'WBS') continue;
      const q = dSel(r.key);
      for (const kd of ['s', 'f'])
        if (q[kd] && cvAvail(r, kd)) pts.push({ ...cvPoint(r, kd, true), seq: pts.length });
    }
    pts.sort((a, b) => a.x - b.x || a.seq - b.seq || a.sub - b.sub);
    const cd = {
      ticks: true,
      pts,
      plot: pts,
      abo: [],
      aboOn: [],
      forks: [],
      forkCands: [],
      forkView: 'split',
      omit: [],
      sel: null,
      scope: 'ticks',
      side: null,
      succ: false,
      shown: true,
      keys: pts.map(p => p.r.key)
    };
    if (!pts.length)
      cd.msg =
        'No logic path is traced, so the curve plots the start and finish delays ticked (S and F) against the activities shown on the Gantt chart, and none is ticked. Tick S or F against activities on the Gantt chart, or select an activity and trace its logic path.';
    return cd;
  }
  /* top-down curve: the WBS summary rows at one level (optionally within one WBS element), each at its as-built finish (or start), in date order */
  function cvWbsRows() {
    return (state.rows || []).filter(r => r.kind === 'WBS' && !r.abOnly && !r.apOnly);
  }
  /** WBS levels present, with element counts. */
  function cvWbsLevels() {
    const m = new Map();
    for (const r of cvWbsRows()) {
      const l = lvlOf(r.path);
      if (l) m.set(l, (m.get(l) || 0) + 1);
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }
  /** The WBS level chosen for the top-down curve. */
  function cvWbsLvl() {
    const L = cvWbsLevels(),
      v = +state.opts.cvWbsLvl;
    if (L.some(x => x[0] === v)) return v;
    const d = L.find(x => x[0] >= 2) || L[0];
    return d ? d[0] : null;
  }
  /** Code and name of a WBS element for the curve. */
  function cvWbsName(r) {
    return `${r.wbsCode || r.id || ''}${r.name ? ' ' + dispName(r.name) : ''}`.trim();
  }
  /** Top-down delay curve data: the WBS elements at one level, by summary finish variance. */
  function curveDataWbs() {
    const o = state.opts;
    if (o.wbsrows === false)
      return {
        wbs: {},
        msg: 'WBS summary rows are not included. Tick “Include WBS summary rows” when loading the programmes, then compare again, to plot WBS elements.'
      };
    const lv = cvWbsLvl();
    if (lv == null)
      return {
        wbs: {},
        msg: 'No WBS elements are matched between the two programmes, so none can be plotted.'
      };
    const par = o.cvWbsPar || '',
      pr = par ? cvWbsRows().find(r => r.path === par) : null,
      P = par && pr && lvlOf(par) < lv ? par : '';
    const W = cvWbsRows().filter(r => lvlOf(r.path) === lv && (!P || r.path.startsWith(P + '.')));
    const pts = [];
    for (const r of W) {
      const q = dSel(r.key);
      for (const kd of ['s', 'f'])
        if (q[kd] && cvAvail(r, kd)) pts.push({ ...cvPoint(r, kd, true), seq: pts.length });
    }
    pts.sort((a, b) => a.x - b.x || a.seq - b.seq || a.sub - b.sub);
    const wb = {
      lv,
      par: P,
      parName: P ? cvWbsName(cvWbsRows().find(r => r.path === P)) : '',
      n: W.length,
      nNo: W.filter(r => !pts.some(q => q.r === r) && !cvAvail(r, 'f')).map(r => r.wbsCode || r.id)
    };
    const cd = {
      ticks: true,
      wbs: wb,
      pts,
      plot: pts,
      abo: [],
      aboOn: [],
      forks: [],
      forkCands: [],
      forkView: 'split',
      omit: [],
      sel: null,
      scope: 'wbs',
      side: null,
      succ: false,
      shown: false,
      keys: pts.map(p => p.r.key)
    };
    if (!pts.length)
      cd.msg = W.length
        ? `None of the ${W.length} WBS element${W.length === 1 ? '' : 's'} at level ${lv}${P ? ' within ' + wb.parName : ''} has both an as-planned and an as-built ${'finish'} with its delay ticked. Tick F (or S) against them in the table, or choose another level.`
        : `There are no WBS elements at level ${lv}${P ? ' within ' + wb.parName : ''}.`;
    return cd;
  }
  /** Updates the WBS level and parent controls of the top-down curve. */
  function cvWbsSync() {
    const o = state.opts,
      on = o.cvSrc === 'wbs';
    $('#cv-src').value = on ? 'wbs' : 'act';
    document.querySelectorAll('.cv-wbsc').forEach(e => {
      e.hidden = !on;
    });
    $('#curveCard').classList.toggle('wbs', on);
    if (!on) return;
    const L = cvWbsLevels(),
      lv = cvWbsLvl();
    $('#cv-wbslvl').innerHTML = L.length
      ? L.map(
          ([l, n]) =>
            `<option value="${l}"${l === lv ? ' selected' : ''}>level ${l} (${n} element${n === 1 ? '' : 's'})</option>`
        ).join('')
      : '<option>no WBS levels</option>';
    const PR = cvWbsRows()
      .filter(r => lvlOf(r.path) < lv)
      .sort((a, b) => pathCmp(a.path, b.path));
    $('#cv-wbspar').innerHTML =
      `<option value="">the whole project</option>` +
      PR.map(
        r =>
          `<option value="${esc(r.path)}"${r.path === o.cvWbsPar ? ' selected' : ''}>${'\u00a0\u00a0'.repeat(Math.max(0, lvlOf(r.path) - 1))}${esc(cvWbsName(r))}</option>`
      ).join('');
    if (o.cvWbsPar && !PR.some(r => r.path === o.cvWbsPar)) $('#cv-wbspar').value = '';
  }
  /** Delay curve data in automatic mode (the longest path or traced activities, with forks). */
  function curveDataAuto() {
    if (state.opts.cvSrc === 'wbs') return curveDataWbs();
    const T = state.trail,
      o = state.opts;
    if (o.logic === 'off' || !T || !T.sel || !T.sel.size) return curveDataTicks();
    if (!/^(path|long|float)$/.test(T.scope) || !T.paths || !T.paths.length)
      return {
        msg: 'Choose a “Selected rows: shortest, longest or lowest float path through project” option under Logic links. The curve follows that path.'
      };
    const selKeys = [...T.sel],
      k = selKeys[0],
      path = T.paths[0],
      idx = path.indexOf(k),
      side = T.side;
    const keys = o.curveSucc ? path : path.slice(0, idx + 1);
    const all = new Map();
    for (const r of state.rows) all.set(r.key, r);
    const pts = [],
      omit = [],
      abo = [],
      abR = state.res && state.res.ab ? state.res.ab.recs : new Map(),
      apN = (state.nodeDates && state.nodeDates.ap) || new Map();
    const aboAdd = (key, r, rec, i) => {
      const f = rec.f ?? rec.s;
      if (f == null) {
        omit.push({ key, r, why: 'as built only, with no as-built date', ab: 1 });
        return;
      }
      abo.push({
        key,
        id: rec.id,
        name: rec.name,
        x: f,
        fc: !(rec.fA || (rec.atype === 'TT_Mile' && rec.sA)),
        onlyStart: rec.f == null,
        seq: i
      });
      omit.push({
        key,
        r,
        why: 'not in the as-planned programme (marked on the date axis)',
        ab: 1,
        marked: 1
      });
    };
    keys.forEach((key, i) => {
      const r = all.get(key);
      if (!r) {
        if (
          o.curveAbo !== false &&
          side === 'ab' &&
          abR.has(key) &&
          !apN.has(key) &&
          abR.get(key).kind !== 'WBS'
        ) {
          aboAdd(key, null, abR.get(key), i);
          return;
        }
        omit.push({ key, why: 'not in both programmes' });
        return;
      }
      if (r.kind === 'WBS') return;
      if (o.curveShown && state.shownKeys && !state.shownKeys.has(key)) {
        omit.push({ key, r, why: 'not shown on the Gantt chart', hid: 1 });
        return;
      }
      if (r.abOnly && o.curveAbo !== false && abR.has(key)) {
        aboAdd(key, r, abR.get(key), i);
        return;
      }
      if (r.abOnly || (r.aF == null && r.aS == null)) {
        omit.push({ key, r, why: 'not in the as-planned programme' });
        return;
      }
      const hasF = r.dF != null && r.bF != null && r.aF != null,
        hasS = r.dS != null && r.bS != null && r.aS != null && !r.apMs && !r.abMs,
        ds = dSel(key),
        alt = ((T.altAt && T.altAt.get(key)) || []).map(a => idOfKey(a.alt));
      if (!hasF && !(hasS && ds.s)) {
        omit.push({
          key,
          r,
          why: hasS ? 'no as-built finish (tick Start to plot its start delay)' : 'no as-built finish'
        });
        return;
      }
      if (hasS && (ds.s || !hasF))
        pts.push({
          r,
          kind: 's',
          pk: key + '\u0001s',
          x: r.bS,
          y: r.dS,
          fc: !!r.fcS,
          sel: key === k && !hasF,
          seq: i,
          sub: 0,
          alt,
          on: ds.s,
          succ: i > idx
        });
      if (hasF)
        pts.push({
          r,
          kind: 'f',
          pk: key,
          x: r.bF,
          y: r.dF,
          fc: !!r.fc,
          sel: key === k,
          seq: i,
          sub: 1,
          alt,
          on: ds.f,
          succ: i > idx
        });
    });
    pts.sort((a, b) => a.x - b.x || a.seq - b.seq || a.sub - b.sub);
    const ex = state.curveExcl || new Set();
    abo.sort((a, b) => a.x - b.x || a.seq - b.seq);
    abo.forEach(a => {
      a.on = !ex.has(a.key);
    });
    {
      const P = pts.filter(p => p.on);
      for (const a of abo) {
        let pv = null,
          nx = null;
        for (const p of P) {
          if (p.x <= a.x) pv = p;
          if (p.x >= a.x && !nx) nx = p;
        }
        a.prev = pv;
        a.next = nx;
        if (pv && nx) {
          a.y = nx.x === pv.x ? pv.y : pv.y + ((nx.y - pv.y) * (a.x - pv.x)) / (nx.x - pv.x);
          a.how = 'interp';
        } else if (pv || nx) {
          a.y = (pv || nx).y;
          a.how = 'held';
        } else {
          a.y = null;
          a.how = null;
        }
        if (a.y != null) a.y = Math.round(a.y * 10) / 10;
      }
    }
    /* forks: other predecessors of activities on the plotted path, each traced back by the same rule until it rejoins the path */
    const onMain = new Set(keys),
      cands = [],
      FK = state.curveForks || new Set(),
      forks = [];
    if (T.inA && T.back) {
      for (let j = 1; j < keys.length; j++) {
        const at = keys[j],
          pr = keys[j - 1];
        for (const p of T.inA.get(at) || []) {
          if (p === pr || onMain.has(p)) continue;
          const r = all.get(p);
          if (!r || r.kind === 'WBS') continue;
          cands.push({
            id: p + ' \u2192 ' + at,
            p,
            at,
            alt: (T.alts || []).some(a => a.alt === p && a.at === at)
          });
        }
      }
      let ci = 0;
      const keep = [];
      for (const c of cands.splice(0, 400)) {
        const chain = T.back(c.p),
          ser = [];
        let join = null;
        for (let i = chain.length - 1; i >= 0; i--) {
          const n = chain[i];
          if (onMain.has(n)) {
            join = n;
            break;
          }
          ser.unshift(n);
        }
        const fp = [];
        for (const n of ser) {
          const r = all.get(n);
          if (!r || r.kind === 'WBS' || r.abOnly || r.aF == null || r.dF == null || r.bF == null) continue;
          if (o.curveShown && state.shownKeys && !state.shownKeys.has(n)) continue;
          fp.push({ r, x: r.bF, y: r.dF, fc: !!r.fc, fork: 1 });
        }
        fp.sort((a, b) => a.x - b.x);
        if (!fp.length || join == null) continue;
        c.join = join;
        keep.push(c);
        if (FK.has(c.id))
          forks.push({ ...c, pts: fp, join, ser, col: FORKCOL[ci++ % FORKCOL.length], n: ci });
      }
      cands.length = 0;
      cands.push(...keep);
    }
    /* split packages: the other as-built parts of a one-to-many manual match whose part lies on the path; each branches off where the package began */
    {
      const plotOK = r =>
        r &&
        r.kind !== 'WBS' &&
        !r.abOnly &&
        r.aF != null &&
        r.dF != null &&
        r.bF != null &&
        !(o.curveShown && state.shownKeys && !state.shownKeys.has(r.key));
      const gk = r => r.grp.kind + ':' + r.grp.ap.join('+') + '>' + r.grp.ab.join('+'),
        seen = new Set(),
        sp = [];
      let ci = forks.length;
      for (let j = 0; j < keys.length; j++) {
        const r = all.get(keys[j]);
        if (!r || !r.grp || r.grp.kind !== 'split' || seen.has(gk(r))) continue;
        seen.add(gk(r));
        const PK = new Set(pts.filter(p => p.on && p.kind === 'f').map(p => p.r.key));
        let join = null;
        for (let i = j - 1; i >= 0; i--)
          if (PK.has(keys[i])) {
            join = keys[i];
            break;
          }
        const parts = state.rows.filter(q => q.grp && gk(q) === gk(r) && !onMain.has(q.key));
        for (const q of parts) {
          if (!plotOK(q)) continue;
          const c = {
            id: 'split ' + q.key,
            split: true,
            p: q.key,
            at: null,
            on: r.key,
            join,
            pkg: r.grp.ap[0],
            alt: false
          };
          sp.push(c);
          if (FK.has(c.id))
            forks.push({
              ...c,
              pts: [{ r: q, x: q.bF, y: q.dF, fc: !!q.fc, fork: 1 }],
              ser: [q.key],
              col: FORKCOL[ci++ % FORKCOL.length],
              n: ci
            });
        }
      }
      cands.unshift(...sp);
    }
    const forkView = state.opts.forkView === 'all' || !cands.some(c => c.split) ? 'all' : 'split';
    if (forkView === 'split') {
      const keepF = forks.filter(f => f.split);
      forks.length = 0;
      forks.push(...keepF);
      forks.forEach((f, i) => {
        f.col = FORKCOL[i % FORKCOL.length];
      });
    }
    const selRow = all.get(k);
    return {
      forks,
      forkView,
      forkCands: cands,
      pts,
      plot: pts.filter(p => p.on),
      abo,
      aboOn: abo.filter(a => a.on),
      omit,
      sel: selRow,
      multi: selKeys.length > 1,
      scope: T.scope,
      side: T.side,
      succ: !!o.curveSucc,
      shown: !!o.curveShown
    };
  }

  /* ========================================================================================================
   * 28. DELAY CURVE: DRAWING
   * --------------------------------------------------------------------------------------------------------
   * drawCurve() draws the curve as SVG for the screen or a report: axes, windows, series, categories, forks,
   * prospective delay, labels and legend, within the extent chosen on the timeline.
   * ====================================================================================================== */
  /** Points of the delay curve that get labels, on the chosen label setting. */
  function curveLabelKeys(cd) {
    const mode = state.opts.curveLab || 'changes',
      pts = cd.plot,
      ab = (cd.aboOn || []).filter(a => a.y != null),
      fk = (cd.forks || []).flatMap(f => f.pts.map((q, i) => ({ k: q.r.key, first: i === 0 })));
    if (mode === 'custom') {
      const L = state.curveLabSet || new Set();
      return new Set([
        ...pts.filter(p => L.has(p.pk)).map(p => p.pk),
        ...ab.filter(a => L.has(a.key)).map(a => a.key),
        ...fk.filter(q => L.has(q.k)).map(q => q.k)
      ]);
    }
    return new Set([
      ...fk.filter(q => mode === 'all' || (mode === 'changes' && q.first)).map(q => q.k),
      ...(mode === 'none' ? [] : ab.map(a => a.key)),
      ...pts
        .filter(
          (p, i) =>
            mode === 'all' ||
            (mode === 'changes' && (i === 0 || i === pts.length - 1 || p.sel || p.y !== pts[i - 1].y)) ||
            (mode === 'none' && p.sel)
        )
        .map(p => p.pk)
    ]);
  }
  /** Title of the delay curve. */
  function curveTitle(cd) {
    const h = (state.opts.curveHead || '').trim();
    return (
      h ||
      (cd && cd.wbs && cd.wbs.lv
        ? `Delay by WBS element, level ${cd.wbs.lv}${cd.wbs.par ? ` within ${cd.wbs.parName}` : ''}`
        : cd && cd.sel
          ? `Delay to ${dispName(cd.sel.name)} (${cd.sel.abId || cd.sel.id})`
          : 'Delay curve')
    );
  }
  /** A round tick step for an axis range. */
  function niceStep(range, maxTicks) {
    const raw = range / Math.max(1, maxTicks),
      p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
    return 10 * p;
  }
  /**
   * Draws the delay curve as SVG: axes, windows, series, categories, forks, prospective delay, labels and
   * legend, at screen or report size.
   */
  function drawCurve(cd, opt) {
    const HITS = [],
      { W, H, FF, fs, report, screen } = opt,
      U = unit(),
      pts = cd.plot,
      MAN = !!cd.manual,
      showOff = MAN && ((screen && state.cvDrawing) || state.opts.cvShowOff !== false),
      OFF = MAN && showOff ? cd.cands.filter(c => !c.on) : [];
    const ttl = wrapText(curveTitle(cd), W - 24, `700 ${fs + 2}px ${FF}`);
    const CS = cvCatSeries(cd),
      CO = !CS && cvCatColour(cd),
      HM = !!CS && !CS.main,
      CJ = !!CS && CS.view === 'joined',
      HX = HM && !CJ,
      AB = HX ? [] : (cd.aboOn || []).filter(a => a.y != null),
      FKS = HX ? [] : (cd.forks || []).filter(f => f.pts.length),
      FP = FKS.flatMap(f => f.pts),
      xs = pts
        .map(p => p.x)
        .concat(
          AB.map(a => a.x),
          FP.map(p => p.x),
          OFF.map(p => p.x)
        ),
      ys = pts
        .map(p => p.y)
        .concat(
          FP.map(p => p.y),
          OFF.map(p => p.y)
        );
    if (CS) for (const s of CS.S) for (const q of s.pts) ys.push(q.y);
    const WS = winShown();
    if (xs.length)
      for (const w of WS) {
        xs.push(w.sd, w.fd);
      }
    const PD = pdShown();
    for (const sr of PD)
      for (const q of sr.pts) {
        xs.push(q.x);
        ys.push(q.y);
      }
    if (!xs.length) {
      const d = state.dataDate || 0;
      xs.push(d - 30, d);
      ys.push(0);
    }
    let x0 = Math.min(...xs),
      x1 = Math.max(...xs);
    const xpad = Math.max(10, Math.round((x1 - x0) * 0.05));
    x0 -= xpad;
    x1 += xpad;
    /* timeline: the extent chosen on the timeline control replaces the full extent; the y axis is fitted to what falls within it */
    const XFULL = [x0, x1];
    let EXT = cvExt();
    if (EXT && (EXT[1] < XFULL[0] || EXT[0] > XFULL[1])) EXT = null;
    if (EXT) {
      const ep = Math.max(0.5, (EXT[1] - EXT[0]) * 0.02);
      x0 = EXT[0] - ep;
      x1 = EXT[1] + ep;
      const inX = x => x >= x0 && x <= x1,
        Y2 = [],
        add = a => {
          for (const p of a) if (inX(p.x)) Y2.push(p.y);
        };
      add(pts);
      add(FP);
      add(OFF);
      if (CS) for (const sr of CS.S) add(sr.pts);
      for (const sr of PD) add(sr.pts);
      const ip = (arr, x) => {
        for (let i = 1; i < arr.length; i++) {
          const a = arr[i - 1],
            b = arr[i];
          if (b.x !== a.x && (a.x - x) * (b.x - x) <= 0) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
        }
        return null;
      };
      for (const arr of [HM ? [] : pts, ...(CS ? CS.S.map(sr => sr.pts) : [])])
        for (const x of [x0, x1]) {
          const v = ip(arr, x);
          if (v != null) Y2.push(v);
        }
      ys.length = 0;
      ys.push(...(Y2.length ? Y2 : [0]));
    }
    if (screen) {
      state.cvFull = XFULL;
      state.cvExtOn = EXT;
    }
    const DD = state.dataDate,
      ddOn = DD != null && DD >= x0 && DD <= x1;
    const hasS = pts.concat(OFF).some(p => p.kind === 's'),
      hasF = pts.concat(OFF).some(p => p.kind === 'f');
    const items = [
      {
        k: 'act',
        t: hasS ? (hasF ? 'Calculated finish delay' : 'Calculated start delay') : 'Calculated delay'
      }
    ];
    if (hasS && hasF) items.push({ k: 'st', t: 'Calculated start delay' });
    if (pts.some(p => p.fc)) items.push({ k: 'fc', t: 'Forecast delay' });
    for (const sr of PD)
      items.push({
        k: 'pd',
        sr,
        t: pdCu(sr)
          ? sr.name
          : `Prospective delay to ${sr.ms.id}${sr.ms.name ? ' ' + dispName(sr.ms.name) : ''}`
      });
    if (!HM && pts.some(p => p.succ))
      items.push({
        k: 'succ',
        t:
          'Successor of the selected activity' +
          (pts.some(p => p.succ && p.fc) ? ' (dashed where forecast)' : '')
      });
    if (ddOn) items.push({ k: 'dd', t: `As-built programme data date (${fD(DD)})` });
    if (AB.length) items.push({ k: 'abo', t: 'As-built-only activity (delay interpolated)' });
    if (OFF.length)
      items.push({ k: 'off', t: 'Other points on the automatic curve and forks (not on the line)' });
    if (HM) {
      for (let i = items.length - 1; i >= 0; i--)
        if (items[i].k === 'act' || items[i].k === 'fc' || items[i].k === 'st') items.splice(i, 1);
    }
    if (CO) {
      const used = cvCats().filter(c => pts.some(p => cvCatIds(p.pk).includes(c.id)));
      const un = pts.some(p => !cvCatOf(p.pk));
      if (un) items[0].t += ' (not assigned to a category)';
      else items.shift();
      for (const c of used) items.push({ k: 'catc', c, t: c.name });
      if (pts.some(p => cvCatIds(p.pk).length > 1))
        items.push({ k: 'catm', t: 'More than one category (striped)' });
    }
    if (CS) {
      if (HM && CJ && pts.some(p => !cvCatOf(p.pk)))
        items.push({ k: 'catu', t: 'Not assigned to a category' });
      for (const s of CS.S)
        items.push({ k: 'cat', s, t: s.c.name + (CS.view === 'cum' ? ' (cumulative contribution)' : '') });
    }
    for (const f of FKS)
      items.push({
        k: 'fork',
        f,
        t: f.split ? `Split of ${f.pkg}: ${idOfKey(f.p)}` : `Fork via ${idOfKey(f.p)} into ${idOfKey(f.at)}`
      });
    const iw = it => 28 + tw(it.t, `${fs}px ${FF}`),
      gap = fs * 1.6,
      legRows = [[]];
    /* series hidden by clicking their legend entries: greyed in the legend on screen, left out of the legend in exports */
    const HD = new Set(state.opts.cvHide || []),
      HG = k => (HD.has(k) ? ' display="none"' : ''),
      legKey = it =>
        it.k === 'abo'
          ? 'abo'
          : it.k === 'off'
            ? 'off'
            : it.k === 'fork'
              ? 'fork:' + FKS.indexOf(it.f)
              : it.k === 'cat'
                ? 'cat:' + it.s.c.id
                : it.k === 'pd'
                  ? 'pd:' + it.sr.id
                  : /^(act|fc|st|succ|catu|catc|catm)$/.test(it.k)
                    ? 'main'
                    : 'dd';
    if (report) for (let i = items.length - 1; i >= 0; i--) if (HD.has(legKey(items[i]))) items.splice(i, 1);
    {
      let wsum = 0;
      const avail = W - fs * 6.2;
      for (const it of items) {
        const w = iw(it);
        if (legRows[legRows.length - 1].length && wsum + gap + w > avail) {
          legRows.push([]);
          wsum = 0;
        }
        wsum += (legRows[legRows.length - 1].length ? gap : 0) + w;
        legRows[legRows.length - 1].push(it);
      }
    }
    const TT = 10 + ttl.length * (fs + 6),
      PL = fs * 4.6,
      PR = fs * 1.6,
      PB = fs * 6.6 + (legRows.length - 1) * fs * 1.5;
    /* window labels sit above the plot area, in as many rows as are needed to keep them apart */
    const WL = [],
      wlf = `600 ${(fs * 0.92).toFixed(1)}px ${FF}`;
    {
      const ends = [],
        Xw = d => PL + ((d - x0) / (x1 - x0)) * (W - PR - PL);
      for (const w of WS) {
        const a = Math.max(PL, Xw(w.sd)),
          b = Math.min(W - PR, Xw(w.fd));
        if (b <= a + 0.5) continue;
        const txt = fitText(w.label, W - PR - a - 14, wlf),
          wd = tw(txt, wlf) + 16;
        let r = 0;
        while (ends[r] != null && ends[r] > a - 4) r++;
        ends[r] = a + wd;
        WL.push({ w, a, b, txt, r });
      }
    }
    const WR = WL.length ? Math.max(...WL.map(l => l.r)) + 1 : 0,
      PT = TT + fs * 1.2 + WR * fs * 1.4;
    const px0 = PL,
      px1 = W - PR,
      py0 = PT,
      py1 = H - PB;
    const yMinD = Math.min(0, ...ys),
      yMaxD = Math.max(0, ...ys);
    let st = niceStep(yMaxD - yMinD || 10, 7);
    let y0 = Math.floor(yMinD / st) * st,
      y1 = Math.max(st, Math.ceil(yMaxD / st) * st + (yMaxD % st === 0 && yMaxD > 0 ? st : 0));
    /* vertical axis set by the analyst (state.opts.cvY): any of minimum, maximum and gridline interval; the rest stay automatic */
    const YA = { y0, y1, st },
      YU = cvYSet();
    let YC = false;
    if (YU) {
      const a = YU.min != null ? YU.min : y0,
        b = YU.max != null ? YU.max : y1;
      if (b > a) {
        y0 = a;
        y1 = b;
        YC = true;
        st = YU.step != null && (b - a) / YU.step <= 200 ? YU.step : niceStep(b - a, 7);
      }
    }
    if (screen) {
      state.cvYAuto = YA;
      state.cvYOut = YC ? ys.filter(v => v < y0 - 1e-9 || v > y1 + 1e-9).length : 0;
    }
    const X = d => px0 + ((d - x0) / (x1 - x0)) * (px1 - px0),
      Y = v => py1 - ((v - y0) / (y1 - y0)) * (py1 - py0);
    const t = [],
      T = (x, y, s, size, ink, extra) =>
        `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${FF}" font-size="${size}" fill="${ink}"${extra || ''}>${esc(s)}</text>`;
    t.push(`<rect width="${W}" height="${H}" fill="${C.surface}"/>`);
    /* windows: shaded bands of the plot area, from the window's start to its end date */
    for (const L of WL) {
      const { w, a, b, txt, r } = L,
        yl = py0 - fs * 0.5 - r * fs * 1.4,
        ink = mixHex(w.col, '#000000', 0.35);
      t.push(
        `<rect x="${a.toFixed(1)}" y="${py0}" width="${(b - a).toFixed(1)}" height="${py1 - py0}" fill="${w.col}" fill-opacity="0.13"/><rect x="${a.toFixed(1)}" y="${py0}" width="${(b - a).toFixed(1)}" height="3" fill="${w.col}" fill-opacity=".8"/><line x1="${a.toFixed(1)}" x2="${a.toFixed(1)}" y1="${(yl - fs * 0.8).toFixed(1)}" y2="${py1}" stroke="${w.col}" stroke-opacity=".6" stroke-width="1"/><line x1="${b.toFixed(1)}" x2="${b.toFixed(1)}" y1="${py0}" y2="${py1}" stroke="${w.col}" stroke-opacity=".6" stroke-width="1"/>`
      );
      if (txt)
        t.push(
          `<text x="${(a + 5).toFixed(1)}" y="${yl.toFixed(1)}" font-family="${FF}" font-size="${(fs * 0.92).toFixed(1)}" font-weight="600" fill="${ink}"><title>${esc(w.label)}: ${fD(w.sd)} to ${fD(w.fd)}</title>${esc(txt)}</text>`
        );
    }
    ttl.forEach((l, i) =>
      t.push(
        T(W / 2, 10 + fs + 2 + i * (fs + 6), l, fs + 2, C.ink, ' font-weight="700" text-anchor="middle"')
      )
    );
    // y grid and labels
    for (let v = YC ? Math.ceil(y0 / st - 1e-9) * st : y0; v <= y1 + 1e-9; v += st) {
      const y = Y(v);
      t.push(
        `<line x1="${px0}" x2="${px1}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${v === 0 ? C.muted : C['rule-soft']}" stroke-width="${v === 0 ? 1 : 0.8}"/>`
      );
      t.push(T(px0 - 6, y + fs * 0.35, String(+v.toFixed(2)), fs, C.muted, ' text-anchor="end"'));
    }
    // x ticks: first of month, step chosen so labels fit
    const span = x1 - x0,
      need = fs * 5.2,
      mo = [1, 2, 3, 6, 12, 24].find(m => (px1 - px0) / (span / (30.44 * m)) >= need) || 24;
    let [yy, mm] = ymd(x0);
    mm = Math.ceil((mm + (ymd(x0)[2] > 1 ? 1 : 0)) / 1) - 0;
    let cur = Math.round(Date.UTC(yy, mm, 1) / 864e5);
    if (cur < x0) {
      mm++;
      cur = Math.round(Date.UTC(yy, mm, 1) / 864e5);
    }
    {
      const a = ymd(cur);
      yy = a[0];
      mm = a[1];
      while (mm % mo !== 0 && mo <= 12) {
        mm++;
        if (mm > 11) {
          mm = 0;
          yy++;
        }
      }
      if (mo === 24 && yy % 2) yy++;
    }
    for (;;) {
      const d = Math.round(Date.UTC(yy, mm, 1) / 864e5);
      if (d > x1) break;
      const x = X(d);
      t.push(
        `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${py0}" y2="${py1}" stroke="${C['rule-soft']}" stroke-width="0.8"/>`
      );
      t.push(T(x, py1 + fs * 1.4, MON[mm] + '-' + String(yy).slice(2), fs, C.muted, ' text-anchor="middle"'));
      mm += mo;
      while (mm > 11) {
        mm -= 12;
        yy++;
      }
    }
    t.push(
      `<rect x="${px0}" y="${py0}" width="${px1 - px0}" height="${py1 - py0}" fill="none" stroke="${C.rule}"/>`
    );
    t.push(
      T(
        px0 + (px1 - px0) / 2,
        py1 + fs * 2.9,
        `Date (as-built ${hasS ? (hasF ? 'start or finish' : 'start') : 'finish'}; forecast where marked)${EXT ? `; shown from ${fD(EXT[0])} to ${fD(EXT[1])}` : ''}${
          YC
            ? (() => {
                const n = ys.filter(v => v < y0 - 1e-9 || v > y1 + 1e-9).length;
                return `; delay axis set from ${+y0.toFixed(2)} to ${+y1.toFixed(2)}${n ? ` (${n} point${n === 1 ? '' : 's'} beyond it not shown)` : ''}`;
              })()
            : ''
        }`,
        fs,
        C.muted,
        ' text-anchor="middle"'
      )
    );
    const ul = state.opts.basis === 'cal' ? 'calendar days' : 'working days';
    t.push(
      T(
        fs * 1.1,
        py0 + (py1 - py0) / 2,
        `Delay (${ul})`,
        fs,
        C.muted,
        ` text-anchor="middle" transform="rotate(-90 ${fs * 1.1} ${(py0 + (py1 - py0) / 2).toFixed(1)})"`
      )
    );
    // calculated (actual) and forecast series; data date (clipped to the plot area where a part of the timeline is shown)
    const CLP = EXT || YC,
      CID = CLP ? 'cvclip' + (report ? 'r' : 's') + Math.random().toString(36).slice(2, 7) : '';
    if (CLP)
      t.push(
        `<defs><clipPath id="${CID}"><rect x="${EXT ? px0 : 0}" y="${YC ? py0 : 0}" width="${EXT ? px1 - px0 : W}" height="${YC ? py1 - py0 : H}"/></clipPath></defs><g clip-path="url(#${CID})">`
      );
    const col = OI.blue,
      fcol = OI.sky,
      lw = report ? 1.6 : 2,
      DDC = OI.black;
    const scol = OI.purple,
      tri = (x, y, r, f, st) =>
        `<path d="M${x.toFixed(1)} ${(y - r * 1.2).toFixed(1)}L${(x + r * 1.1).toFixed(1)} ${(y + r * 0.8).toFixed(1)}L${(x - r * 1.1).toFixed(1)} ${(y + r * 0.8).toFixed(1)}Z" fill="${f}" stroke="${st}" stroke-width="1.5" stroke-linejoin="round"/>`;
    if (ddOn) {
      const xd = X(DD);
      t.push(
        `<line${HG('dd')} x1="${xd.toFixed(1)}" x2="${xd.toFixed(1)}" y1="${py0}" y2="${py1}" stroke="${DDC}" stroke-width="${report ? 1.4 : 1.8}" stroke-dasharray="2 3"/>`
      );
    }
    const poly = (arr, stroke, dash) =>
      arr.length > 1
        ? `<polyline points="${arr.map(p => X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${lw}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
        : '';
    t.push(`<g${HG('off')}>`);
    for (const p of OFF) {
      const x = X(p.x),
        y = Y(p.y),
        r = fs * 0.3,
        g = C.muted;
      const mk =
        p.kind === 's' && hasF
          ? `<rect x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" width="${(2 * r).toFixed(1)}" height="${(2 * r).toFixed(1)}" fill="${C.surface}" stroke="${g}" stroke-width="1.2"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${C.surface}" stroke="${g}" stroke-width="1.2"/>`;
      t.push(mk);
      if (screen)
        HITS.push(
          `<g data-pk="${esc(p.pk)}"><circle class="hl" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 2.5).toFixed(1)}" fill="none" stroke="transparent"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="transparent"/></g>`
        );
    }
    t.push('</g>');
    /* the line, segment by segment: a segment takes the style of the point it runs to (forecast: dashed; successor of the selected activity: successor colour), in automatic and manual modes alike */
    if (!HM && CO) {
      /* coloured by category: each segment in the colour of the category of the point it runs to; a point in several categories gives a striped segment; dashed where forecast */
      const sd = q => (q.fc ? (report ? '5 3' : '7 4') : ''),
        SL = fs * 0.75;
      t.push(`<g${HG('main')}>`);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          K = cvCatObjs(b.pk),
          x1 = X(a.x).toFixed(1),
          y1 = Y(a.y).toFixed(1),
          x2 = X(b.x).toFixed(1),
          y2 = Y(b.y).toFixed(1);
        if (K.length > 1) {
          K.forEach((c, j) =>
            t.push(
              `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c.col}" stroke-width="${lw + 0.4}" stroke-dasharray="${SL.toFixed(1)} ${(SL * (K.length - 1)).toFixed(1)}" stroke-dashoffset="${(-j * SL).toFixed(1)}"${b.fc ? ' stroke-opacity="0.6"' : ''}/>`
            )
          );
        } else
          t.push(
            `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${K.length ? K[0].col : b.fc ? fcol : col}" stroke-width="${lw + (K.length ? 0.4 : 0)}" stroke-linecap="round"${sd(b) ? ` stroke-dasharray="${sd(b)}"` : ''}/>`
          );
      }
      t.push('</g>');
    } else if (!HM) {
      const sc = q => (q.succ ? scol : q.fc ? fcol : col),
        sd = q => (q.fc ? (report ? '5 3' : '7 4') : ''),
        runs = [];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          k = sc(b) + '|' + sd(b),
          L = runs[runs.length - 1];
        if (L && L.k === k && L.arr[L.arr.length - 1] === a) L.arr.push(b);
        else runs.push({ k, arr: [a, b], c: sc(b), d: sd(b) });
      }
      t.push(`<g${HG('main')}>`);
      for (const r of runs) t.push(poly(r.arr, r.c, r.d));
      t.push('</g>');
    }
    if (CS)
      for (const s of CS.S) {
        const q = s.pts;
        t.push(`<g${HG('cat:' + s.c.id)}>`);
        if (q.length > 1)
          t.push(
            `<polyline points="${q.map(p => X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${s.c.col}" stroke-width="${CJ ? lw : lw + 0.4}" stroke-linejoin="round"${s.c.u ? ' stroke-dasharray="5 3"' : ''}/>`
          );
        if (!CJ)
          for (const p of q)
            if (p.own)
              t.push(
                `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${(fs * 0.3).toFixed(1)}" fill="${s.c.col}" stroke="${C.surface}" stroke-width="1"/>`
              );
        t.push('</g>');
      }
    t.push(`<g${HG('main')}>`);
    for (const p of pts) {
      if (HM && !CJ) {
        if (MAN && screen) {
          const x = X(p.x),
            y = Y(p.y);
          HITS.push(
            `<g data-pk="${esc(p.pk)}"><circle class="hl" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(fs * 0.33 + 2).toFixed(1)}" fill="none" stroke="transparent"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="transparent"/></g>`
          );
        }
        continue;
      }
      const CC = CJ || CO ? cvCatObjs(p.pk) : [],
        cc = CC[0] || null,
        x = X(p.x),
        y = Y(p.y),
        r = p.sel ? fs * 0.45 : fs * 0.33,
        SU = !!p.succ && !cc,
        col = cc ? cc.col : HM ? C.muted : SU ? scol : OI.blue,
        c = p.fc && !cc && !SU ? fcol : col;
      if (p.kind === 's' && hasF) {
        const q = r * 1.05;
        t.push(
          `<rect x="${(x - q).toFixed(1)}" y="${(y - q).toFixed(1)}" width="${(2 * q).toFixed(1)}" height="${(2 * q).toFixed(1)}" fill="${C.surface}" stroke="${c}" stroke-width="1.6"/>`
        );
      } else if (SU) {
        t.push(tri(x, y, r * 1.15, p.fc ? mixHex(scol, '#ffffff', 0.6) : scol, scol));
      } else if (CC.length > 1) {
        const R1 = r + 0.8,
          n = CC.length;
        CC.forEach((k, i) => {
          const a0 = -Math.PI / 2 + (2 * Math.PI * i) / n,
            a1 = a0 + (2 * Math.PI) / n;
          t.push(
            `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${(x + R1 * Math.cos(a0)).toFixed(2)} ${(y + R1 * Math.sin(a0)).toFixed(2)}A${R1.toFixed(2)} ${R1.toFixed(2)} 0 0 1 ${(x + R1 * Math.cos(a1)).toFixed(2)} ${(y + R1 * Math.sin(a1)).toFixed(2)}Z" fill="${k.col}"/>`
          );
        });
        t.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R1.toFixed(1)}" fill="none" stroke="${C.surface}" stroke-width=".8"/>`
        );
      } else
        t.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${p.fc ? mixHex(fcol, '#ffffff', 0.55) : col}" stroke="${c}" stroke-width="1.5"/>`
        );
      if (p.sel)
        t.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 3).toFixed(1)}" fill="none" stroke="${c}" stroke-width="1"/>`
        );
      if (MAN && screen)
        HITS.push(
          `<g data-pk="${esc(p.pk)}"><circle class="hl" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 2).toFixed(1)}" fill="none" stroke="transparent"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="transparent"/></g>`
        );
    }
    t.push('</g>');
    // forks: each drawn from where it leaves the path (if plotted) through its activities to the activity it feeds
    {
      const MP = new Map(pts.filter(p => p.kind === 'f').map(p => [p.r.key, p]));
      for (const f of FKS) {
        const seq = [
          ...(f.join && MP.has(f.join) ? [MP.get(f.join)] : []),
          ...f.pts,
          ...(MP.has(f.at) ? [MP.get(f.at)] : [])
        ];
        t.push(`<g${HG('fork:' + FKS.indexOf(f))}>`);
        if (seq.length > 1)
          t.push(
            `<polyline points="${seq.map(p => X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${f.col}" stroke-width="${report ? 1.3 : 1.6}" stroke-linejoin="round"/>`
          );
        for (const p of f.pts)
          t.push(
            `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${(fs * 0.3).toFixed(1)}" fill="${p.fc ? '#ffffff' : f.col}" stroke="${f.col}" stroke-width="1.4"/>`
          );
        t.push('</g>');
      }
    }
    // as-built-only activities: no as-planned finish, so delay read off the line between the adjacent plotted activities
    const dm = fs * 0.5,
      dia = (x, y, fc) =>
        `<path d="M${x.toFixed(1)} ${(y - dm).toFixed(1)}l${dm} ${dm}l${-dm} ${dm}l${-dm} ${-dm}z" fill="${fc ? '#ffffff' : C.muted}" stroke="${fc ? fcol : C.surface}" stroke-width="${fc ? 1.5 : 1}"/>`;
    t.push(`<g${HG('abo')}>`);
    for (const a of AB) t.push(dia(X(a.x), Y(a.y), a.fc));
    t.push('</g>');
    // labels: boxed callouts with leader lines, placed clear of each other and of the points
    const abP = AB.map(a => ({
      x: a.x,
      y: a.y,
      fc: a.fc,
      abo: a,
      r: { key: a.key, id: a.id, abId: a.id, name: a.name || '' }
    }));
    /* prospective delay series: the points entered, as hollow squares; those marked "join" joined by a dashed line in date order; each labelled with its delay */
    const PDS = [];
    for (const sr of PD) {
      const cu = pdCu(sr);
      PDS.push(`<g${HG('pd:' + sr.id)}>`);
      const J = sr.pts.filter(q => q.join).sort((a, b) => a.x - b.x);
      if (J.length > 1)
        PDS.push(
          `<polyline points="${J.map(q => X(q.x).toFixed(1) + ',' + Y(q.y).toFixed(1)).join(' ')}" fill="none" stroke="${sr.col}" stroke-width="${(lw * 0.9).toFixed(2)}"${cu ? '' : ` stroke-dasharray="${report ? '6 3' : '8 4'}"`} stroke-linejoin="round"/>`
        );
      const r = fs * 0.34;
      for (const q of sr.pts) {
        const x = X(q.x),
          y = Y(q.y),
          tt = `<title>${esc(`${cu ? sr.name : 'Prospective delay to ' + sr.ms.id}: ${sg(q.y)} d as at ${fD(q.x)}${q.basis ? ' (' + q.basis + ')' : ''}`)}</title>`,
          R2 = r * 1.3;
        PDS.push(
          cu
            ? `<path d="M${x.toFixed(1)} ${(y - R2).toFixed(1)}L${(x + R2).toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${(y + R2).toFixed(1)}L${(x - R2).toFixed(1)} ${y.toFixed(1)}Z" fill="${q.join ? sr.col : C.surface}" stroke="${sr.col}" stroke-width="1.6">${tt}</path>`
            : `<rect x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" width="${(2 * r).toFixed(1)}" height="${(2 * r).toFixed(1)}" fill="${q.join ? sr.col : C.surface}" stroke="${sr.col}" stroke-width="1.6">${tt}</rect>`
        );
      }
      PDS.push('</g>');
    }
    t.push(...PDS);
    if (CLP) t.push('</g>');
    const allP = pts.concat(abP, FP, OFF),
      placed = [],
      LK = curveLabelKeys(cd),
      kp = p => p.pk || p.r.key,
      want = HM && !CJ ? [] : allP.filter(p => LK.has(kp(p))),
      done = new Set();
    const maxW = (px1 - px0) * 0.36,
      LHt = fs * 1.2,
      PADX = fs * 0.45,
      PADY = fs * 0.3,
      LF = cvLabFields(),
      ADJ = state.cvLabAdj || {},
      lfont = `${fs}px ${FF}`;
    /* labels: what they show follows the Label text choices; each can be dragged to a new position, and resized by its corner handle (the text re-wraps); double-click returns it to automatic placement */
    const cands = [];
    for (const p of want) {
      const l1 = [LF.id ? p.r.abId || p.r.id : '', LF.name ? dispName(p.r.name) : '']
        .filter(Boolean)
        .join(', ');
      let l2;
      if (p.abo) {
        const a = [LF.kind ? 'As built only' : '', LF.date ? `${fD(p.x)}${p.fc ? ' (fcst)' : ''}` : '']
          .filter(Boolean)
          .join(' ');
        l2 =
          a +
          (LF.delay
            ? `${a ? ', ' : ''}${p.abo.how === 'held' ? '' : '≈ '}${sg(p.y)} ${U} ${p.abo.how === 'held' ? '(held)' : '(interpolated)'}`
            : '');
      } else {
        const a = [
          LF.kind
            ? `${p.fc ? 'Forecast' : 'Calculated'} ${hasS && p.kind ? (p.kind === 's' ? 'start ' : 'finish ') : ''}delay`
            : '',
          LF.date ? fD(p.x) : ''
        ]
          .filter(Boolean)
          .join(' ');
        l2 = a + (LF.delay ? `${a ? ', ' : ''}${sg(p.y)} ${U}` : '');
      }
      cands.push({
        key: kp(p),
        p,
        px: X(p.x),
        py: Y(p.y),
        L: [
          { t: l1, c: C.ink },
          {
            t: l2,
            c: p.abo
              ? C.muted
              : p.fork
                ? (FKS.find(f => f.pts.includes(p)) || {}).col || C.muted
                : p.y > 0
                  ? OI.verm
                  : p.y < 0
                    ? OI.green
                    : C.muted
          }
        ].filter(l => l.t)
      });
    }
    for (const sr of PD)
      if (sr.lab !== false)
        for (const q of sr.pts) {
          const l1 = [LF.id ? pdShort(sr) : '', LF.name ? q.basis : ''].filter(Boolean).join(' — ');
          const a = [
            LF.kind && !pdCu(sr) ? 'Prospective delay' : '',
            LF.date ? `${LF.kind ? 'as at ' : ''}${fD(q.x)}` : ''
          ]
            .filter(Boolean)
            .join(' ');
          cands.push({
            key: `pd:${sr.id}:${q.id}`,
            pdq: true,
            px: X(q.x),
            py: Y(q.y),
            L: [
              { t: l1, c: C.ink },
              {
                t: a + (LF.delay ? `${a ? ', ' : ''}${sg(q.y)} ${U}` : ''),
                c: mixHex(sr.col, '#000000', 0.25)
              }
            ].filter(l => l.t)
          });
        }
    const occupied = allP
      .map(q => ({ x: X(q.x), y: Y(q.y) }))
      .concat(PD.flatMap(sr => sr.pts.map(q => ({ x: X(q.x), y: Y(q.y) }))));
    const FPI = new Map();
    FKS.forEach((f, i) => f.pts.forEach(p => FPI.set(p, i)));
    const grpOf = c =>
      c.pdq
        ? 'pd:' + c.key.split(':')[1]
        : c.p.abo
          ? 'abo'
          : FPI.has(c.p)
            ? 'fork:' + FPI.get(c.p)
            : OFF.includes(c.p)
              ? 'off'
              : 'main';
    for (const c of cands) {
      if (
        !c.L.length ||
        HD.has(grpOf(c)) ||
        c.px < px0 - 0.5 ||
        c.px > px1 + 0.5 ||
        c.py < py0 - 0.5 ||
        c.py > py1 + 0.5
      )
        continue;
      const A = ADJ[c.key] || null,
        wrapW = A && A.w ? Math.max(fs * 4, A.w * fs) : null,
        lines = [];
      for (const l of c.L) {
        if (wrapW) for (const x of wrapText(l.t, wrapW - PADX * 2, lfont)) lines.push({ t: x, c: l.c });
        else lines.push({ t: fitText(l.t, maxW, lfont), c: l.c });
      }
      const w = wrapW ? wrapW : Math.max(...lines.map(l => tw(l.t, lfont))) + PADX * 2,
        h = LHt * lines.length + PADY * 2,
        px = c.px,
        py = c.py;
      let b = null,
        off = -1;
      if (A && A.dx != null) {
        b = {
          x: Math.min(px1 - w - 1, Math.max(px0 + 1, px + A.dx * fs - w / 2)),
          y: Math.min(py1 - h - 1, Math.max(py0 + 1, py + A.dy * fs - h / 2)),
          w,
          h
        };
      } else {
        for (const o of [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) {
          const by = o < 0 ? py - 12 - h + (o + 1) * (h + 4) : py + 12 + (o - 1) * (h + 4);
          for (const dx of [0, -0.5, 0.5]) {
            const bx = Math.min(px1 - w - 2, Math.max(px0 + 2, px - w / 2 + dx * w));
            if (by < py0 + 2 || by + h > py1 - 2) continue;
            const box = { x: bx, y: by, w, h };
            if (
              !placed.some(
                q =>
                  q.x < box.x + box.w + 3 &&
                  box.x < q.x + q.w + 3 &&
                  q.y < box.y + box.h + 3 &&
                  box.y < q.y + q.h + 3
              ) &&
              !occupied.some(
                q => q.x > box.x - 4 && q.x < box.x + box.w + 4 && q.y > box.y - 4 && q.y < box.y + box.h + 4
              )
            ) {
              b = box;
              off = o;
              break;
            }
          }
          if (b) break;
        }
      }
      if (!b) continue;
      placed.push(b);
      if (!c.pdq) done.add(c.key);
      else c.shown = true;
      const ex = Math.min(b.x + b.w, Math.max(b.x, px)),
        ey = Math.min(b.y + b.h, Math.max(b.y, py)),
        inside = ex === px && ey === py,
        cx = b.x + b.w / 2;
      t.push(
        `<g${screen ? ` class="cvlab" data-lk="${esc(c.key)}" data-px="${px.toFixed(1)}" data-py="${py.toFixed(1)}" data-fs="${fs}"` : ''}>`
      );
      if (!inside)
        t.push(
          `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${C.muted}" stroke-width="0.7"/>`
        );
      t.push(
        `<rect class="lb" x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" fill="${C.surface}" stroke="${c.pdq ? mixHex(C.muted, '#ffffff', 0.2) : C.muted}" stroke-width="0.6"${c.pdq ? ' stroke-dasharray="3 2"' : ''}/>`
      );
      lines.forEach((l, k) =>
        t.push(T(cx, b.y + PADY + LHt * (k + 0.82), l.t, fs, l.c, ' text-anchor="middle"'))
      );
      if (screen)
        t.push(
          `<rect class="lrz" data-lkr="1" x="${(b.x + b.w - 5).toFixed(1)}" y="${(b.y + b.h - 5).toFixed(1)}" width="7" height="7" fill="${C.muted}" fill-opacity=".55"/>`
        );
      t.push('</g>');
    }
    /* the value beside a prospective delay point, where its label is not shown */
    for (const sr of PD) {
      if (HD.has('pd:' + sr.id)) continue;
      const ON = new Set(cands.filter(c => c.shown && c.key.startsWith(`pd:${sr.id}:`)).map(c => c.key));
      for (const q of sr.pts)
        if (
          !ON.has(`pd:${sr.id}:${q.id}`) &&
          X(q.x) >= px0 - 0.5 &&
          X(q.x) <= px1 + 0.5 &&
          Y(q.y) >= py0 - 0.5 &&
          Y(q.y) <= py1 + 0.5
        ) {
          const r = fs * 0.34,
            x = X(q.x),
            y = Y(q.y);
          t.push(
            `<text x="${(x + r + 3).toFixed(1)}" y="${(y - r - 2).toFixed(1)}" font-family="${FF}" font-size="${(fs * 0.82).toFixed(1)}" fill="${mixHex(sr.col, '#000000', 0.3)}">${sg(q.y)}</text>`
          );
        }
    }
    if (screen) state.cvDrawn = { want: new Set(want.map(kp)), done };
    // legend (centred), then the path description
    legRows.forEach((row, ri) => {
      const tot = row.reduce((s, it) => s + iw(it), 0) + gap * (row.length - 1);
      let lx = Math.max(fs * 0.6, (px0 + px1) / 2 - tot / 2);
      const ly = H - fs * 2.3 - (legRows.length - 1 - ri) * fs * 1.5,
        ym = ly - fs * 0.35;
      for (const it of row) {
        const lk = legKey(it),
          off = HD.has(lk);
        if (screen)
          t.push(
            `<g class="cvleg" data-lg="${esc(lk)}"${off ? ' opacity=".35"' : ''}><title>${off ? 'Hidden: click to show' : 'Click to hide'} this series</title><rect x="${(lx - 3).toFixed(1)}" y="${(ym - fs * 0.8).toFixed(1)}" width="${(iw(it) + 6).toFixed(1)}" height="${(fs * 1.6).toFixed(1)}" fill="transparent"/>`
          );
        if (it.k === 'act')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${col}" stroke-width="2"/><circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.33}" fill="${col}"/>`
          );
        else if (it.k === 'pd' && pdCu(it.sr)) {
          const q = fs * 0.4;
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${it.sr.col}" stroke-width="1.8"/><path d="M${lx + 11} ${ym - q}L${lx + 11 + q} ${ym}L${lx + 11} ${ym + q}L${lx + 11 - q} ${ym}Z" fill="${C.surface}" stroke="${it.sr.col}" stroke-width="1.6"/>`
          );
        } else if (it.k === 'pd')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${it.sr.col}" stroke-width="1.8" stroke-dasharray="6 3"/><rect x="${lx + 11 - fs * 0.3}" y="${ym - fs * 0.3}" width="${fs * 0.6}" height="${fs * 0.6}" fill="${C.surface}" stroke="${it.sr.col}" stroke-width="1.6"/>`
          );
        else if (it.k === 'succ')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${scol}" stroke-width="2"/>${tri(lx + 11, ym, fs * 0.36, scol, scol)}`
          );
        else if (it.k === 'fc')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${fcol}" stroke-width="2" stroke-dasharray="5 3"/><circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.33}" fill="${mixHex(fcol, '#ffffff', 0.55)}" stroke="${fcol}" stroke-width="1.5"/>`
          );
        else if (it.k === 'abo') t.push(dia(lx + 11, ym, false));
        else if (it.k === 'off')
          t.push(
            `<circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.3}" fill="${C.surface}" stroke="${C.muted}" stroke-width="1.2"/>`
          );
        else if (it.k === 'st') {
          const q = fs * 0.35;
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${col}" stroke-width="2"/><rect x="${lx + 11 - q}" y="${ym - q}" width="${2 * q}" height="${2 * q}" fill="${C.surface}" stroke="${col}" stroke-width="1.6"/>`
          );
        } else if (it.k === 'fork')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${it.f.col}" stroke-width="2"/><circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.3}" fill="${it.f.col}"/>`
          );
        else if (it.k === 'catc')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${it.c.col}" stroke-width="2.2"/><circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.32}" fill="${it.c.col}"/>`
          );
        else if (it.k === 'catm') {
          const U = cvCats()
              .filter(c => pts.some(p => cvCatIds(p.pk).length > 1 && cvCatIds(p.pk).includes(c.id)))
              .slice(0, 3),
            L = 4;
          U.forEach((c, i) =>
            t.push(
              `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${c.col}" stroke-width="2.2" stroke-dasharray="${L} ${L * (U.length - 1)}" stroke-dashoffset="${-i * L}"/>`
            )
          );
        } else if (it.k === 'cat')
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${it.s.c.col}" stroke-width="2.2"${it.s.c.u ? ' stroke-dasharray="5 3"' : ''}/><circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.32}" fill="${it.s.c.col}"/>`
          );
        else if (it.k === 'catu')
          t.push(`<circle cx="${lx + 11}" cy="${ym}" r="${fs * 0.33}" fill="${C.muted}"/>`);
        else
          t.push(
            `<line x1="${lx}" x2="${lx + 22}" y1="${ym}" y2="${ym}" stroke="${DDC}" stroke-width="2" stroke-dasharray="2 3"/>`
          );
        t.push(T(lx + 28, ly, it.t, fs, C.muted, off ? ' text-decoration="line-through"' : ''));
        if (screen) t.push('</g>');
        lx += iw(it) + gap;
      }
    });
    const scopeTxt = { path: 'shortest', long: 'longest', float: 'lowest float' }[cd.scope] || '';
    const nx = cd.pts.length - cd.plot.length;
    const lt = cd.wbs
      ? `${hasS ? (hasF ? 'Start and finish' : 'Start') : 'Finish'} variance of the WBS elements at level ${cd.wbs.lv}${cd.wbs.par ? ` within ${cd.wbs.parName}` : ''} (summary dates of the activities within each)${MAN ? `; line drawn manually through ${pts.length} point${pts.length === 1 ? '' : 's'} in the order selected` : ', in date order'}`
      : cd.ticks
        ? `${hasS ? (hasF ? 'Start and finish' : 'Start') : 'Finish'} variance of the activities ticked on the Gantt chart${MAN ? `; line drawn manually through ${pts.length} point${pts.length === 1 ? '' : 's'} in the order selected` : ', in date order'}`
        : MAN
          ? `${hasS ? (hasF ? 'Start and finish' : 'Start') : 'Finish'} variance of activities on the ${scopeTxt} path ${cd.succ ? 'through' : 'to'} ${cd.sel ? cd.sel.abId || cd.sel.id : ''}${cd.nFork ? ' and its forks' : ''}; line drawn manually through ${pts.length} point${pts.length === 1 ? '' : 's'} in the order selected`
          : `${hasS ? (hasF ? 'Start and finish' : 'Start') : 'Finish'} variance of activities on the ${scopeTxt} path ${cd.succ ? 'through' : 'to'} ${cd.sel.abId || cd.sel.id} (${cd.side === 'ap' ? 'as-planned' : 'as-built'} logic)${cd.shown && cd.omit.some(x => x.hid) ? '; activities shown on the Gantt chart only' : ''}${nx ? `; ${nx} excluded by selection` : ''}`;
    t.push(
      T(
        (px0 + px1) / 2,
        H - fs * 0.7,
        fitText(lt, px1 - px0, `${fs}px ${FF}`),
        fs,
        C.muted,
        ' text-anchor="middle"'
      )
    );
    if (screen) state.cvPad = { l: px0, r: W - px1, W };
    return t.join('') + (CLP ? `<g clip-path="url(#${CID})">${HITS.join('')}</g>` : HITS.join(''));
  }
  /** Mixes two hex colours. */
  function mixHex(a, b, t) {
    const p = c => {
      c = String(c || '').trim();
      let m = c.match(/^#([0-9a-f]{6})$/i);
      if (m) return [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16));
      m = c.match(/^#([0-9a-f]{3})$/i);
      if (m) return [0, 1, 2].map(i => parseInt(m[1][i] + m[1][i], 16));
      m = c.match(/rgba?\(([^)]+)\)/i);
      if (m)
        return m[1]
          .split(',')
          .slice(0, 3)
          .map(v => +v);
      return null;
    };
    const A = p(a),
      B = p(b);
    if (!A || !B) return a;
    return (
      '#' +
      A.map((v, i) =>
        Math.round(v + (B[i] - v) * t)
          .toString(16)
          .padStart(2, '0')
      ).join('')
    );
  }
  /** The delay curve SVG for the screen or a report. */
  function curveSvg(cd, report) {
    if (report) {
      const R = state.rep,
        V = (MINF * R.w) / (R.pt * PT_MM),
        Hh = Math.round(V * 0.62),
        k = R.w / V;
      const body = toReportFonts(drawCurve(cd, { W: V, H: Hh, FF: RFONT, fs: MINF, report: true }));
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${R.w.toFixed(2)}mm" height="${(Hh * k).toFixed(2)}mm" viewBox="0 0 ${V.toFixed(1)} ${Hh}">${body}</svg>`,
        w: V,
        h: Hh,
        wMm: R.w,
        hMm: Hh * k
      };
    }
    const W = Math.max(640, $('#cvPlot').clientWidth || 900),
      HA = Math.round(Math.min(520, Math.max(360, W * 0.42))),
      HU = +state.opts.cvPlotH,
      Hh = HU > 0 ? Math.round(Math.min(CVH_MAX, Math.max(CVH_MIN, HU))) : HA;
    state.cvHAuto = HA;
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}">${drawCurve(cd, { W, H: Hh, FF: FB, fs: 12, screen: true })}</svg>`,
      w: W,
      h: Hh
    };
  }
  /** Rows of the delay curve table. */
  function curveRows(cd) {
    const U = unit();
    let prev = null;
    return cd.pts.map((p, i) => {
      const r = p.r,
        S = p.kind === 's';
      let ch = '';
      if (p.on) {
        ch = prev == null ? '' : p.y - prev;
        prev = p.y;
      }
      return {
        key: p.pk,
        akey: r.key,
        kind: p.kind,
        on: p.on,
        sAv: r.dS != null && r.bS != null && r.aS != null && !r.apMs && !r.abMs,
        fAv: r.dF != null && r.bF != null && r.aF != null,
        cells: [
          i + 1,
          S ? 'Start' : 'Finish',
          r.abId || r.id,
          dispName(r.name),
          fD(S ? r.aS : r.aF),
          fD(S ? r.bS : r.bF) + (p.fc ? ' (fcst)' : ''),
          p.y,
          ch,
          p.alt.join(', ')
        ]
      };
    });
  }

  /* ========================================================================================================
   * 29. DELAY CURVE: REDRAW AND TIMELINE CONTROL
   * --------------------------------------------------------------------------------------------------------
   * renderCurve() redraws the curve, the timeline control under it and the windows table. The timeline sets
   * the extent shown (kept as two dates in state.opts.cvX).
   * ====================================================================================================== */
  /** Redraws the delay curve, its timeline control and its windows table. */
  function renderCurve() {
    renderCurve0();
    cvTimeRender();
    winTableRender();
    cvRzSync();
  }
  /* height of the delay curve on screen: set by dragging the bar under the plot (state.opts.cvPlotH, in pixels); none = automatic */
  var CVH_MIN = 240,
    CVH_MAX = 1600;
  /** Shows the height bar under the delay curve and records the current height for assistive technology. */
  function cvRzSync() {
    const b = $('#cvRz');
    if (!b) return;
    const sv = $('#cvPlot svg');
    b.hidden = !sv;
    if (sv) {
      const h = Math.round(+sv.getAttribute('height') || 0);
      b.setAttribute('aria-valuenow', h);
      b.setAttribute('aria-valuemin', CVH_MIN);
      b.setAttribute('aria-valuemax', CVH_MAX);
      b.classList.toggle('set', +state.opts.cvPlotH > 0);
    }
  }
  /** Sets (or clears) the height of the delay curve on screen and redraws. */
  function cvSetH(h) {
    if (h == null) delete state.opts.cvPlotH;
    else state.opts.cvPlotH = Math.round(Math.min(CVH_MAX, Math.max(CVH_MIN, h)));
    saveOpts();
    renderCurve();
  }
  {
    const bar = $('#cvRz');
    bar.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const sv = $('#cvPlot svg');
      if (!sv) return;
      e.preventDefault();
      const y0 = e.clientY,
        h0 = +sv.getAttribute('height') || sv.getBoundingClientRect().height;
      let h = h0,
        raf = 0;
      sv.setAttribute('preserveAspectRatio', 'none');
      bar.classList.add('on');
      document.body.classList.add('cvrz-drag');
      const mv = ev => {
        h = Math.min(CVH_MAX, Math.max(CVH_MIN, h0 + ev.clientY - y0));
        if (!raf)
          raf = requestAnimationFrame(() => {
            raf = 0;
            sv.setAttribute('height', Math.round(h));
            sv.style.height = Math.round(h) + 'px';
          });
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        bar.classList.remove('on');
        document.body.classList.remove('cvrz-drag');
        if (Math.abs(h - h0) >= 2) cvSetH(h);
        else {
          sv.removeAttribute('preserveAspectRatio');
          sv.style.height = '';
        }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
    bar.addEventListener('dblclick', () => cvSetH(null));
    bar.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const sv = $('#cvPlot svg');
      const h = +(sv && sv.getAttribute('height')) || state.cvHAuto || 400;
      cvSetH(h + (e.key === 'ArrowDown' ? 1 : -1) * (e.shiftKey ? 80 : 20));
    });
  }
  /* timeline control: the extent of the delay curve shown, kept as two dates (state.opts.cvX); none = the full extent */
  function cvExt() {
    const e = state.opts.cvX;
    if (!e || !e[0] || !e[1]) return null;
    const a = parseDate(e[0]),
      b = parseDate(e[1]);
    return a != null && b != null && b > a ? [a, b] : null;
  }
  /* vertical axis: the analyst's minimum, maximum and gridline interval (each optional; blank = automatic) */
  function cvYSet() {
    const y = state.opts.cvY;
    if (!y) return null;
    const n = v => (v === '' || v == null || !isFinite(+v) ? null : +v),
      o = { min: n(y.min), max: n(y.max), step: n(y.step) };
    if (o.step != null && o.step <= 0) o.step = null;
    return o.min == null && o.max == null && o.step == null ? null : o;
  }
  /** Sets (or clears) one value of the delay axis scale, after checking it, and redraws. */
  function cvSetY(k, v) {
    const y = Object.assign({}, state.opts.cvY || {});
    if (k == null) {
      delete state.opts.cvY;
    } else {
      y[k] = v === '' ? '' : +v;
      const o = { min: y.min, max: y.max, step: y.step },
        A = state.cvYAuto || { y0: 0, y1: 10 };
      const a = o.min !== '' && o.min != null ? +o.min : A.y0,
        b = o.max !== '' && o.max != null ? +o.max : A.y1;
      if (b <= a) {
        toast('The maximum must be greater than the minimum');
        cvTimeRender();
        return;
      }
      if (o.step !== '' && o.step != null && !(+o.step > 0)) {
        toast('The gridline interval must be greater than zero');
        cvTimeRender();
        return;
      }
      if (o.step !== '' && o.step != null && (b - a) / +o.step > 200) {
        toast('That interval would draw more than 200 gridlines; choose a larger one');
        cvTimeRender();
        return;
      }
      state.opts.cvY = y;
      if (!cvYSet()) delete state.opts.cvY;
    }
    saveOpts();
    renderCurve();
  }
  /** Sets (or clears) the extent shown on the delay curve and redraws. */
  function cvSetExt(a, b) {
    const F = state.cvFull;
    if (a == null || b == null) {
      delete state.opts.cvX;
    } else {
      a = Math.round(a);
      b = Math.round(b);
      if (b < a) [a, b] = [b, a];
      if (b - a < 1) b = a + 1;
      if (F && a <= F[0] && b >= F[1]) delete state.opts.cvX;
      else state.opts.cvX = [isoD(a), isoD(b)];
    }
    saveOpts();
    renderCurve();
  }
  /** Draws the timeline control under the delay curve (overview, chosen extent and handles). */
  function cvTimeRender() {
    const el = $('#cvTime');
    if (!el) return;
    const cd = state.curve,
      F = state.cvFull;
    if (!cd || cd.msg || !F || !$('#cvPlot svg')) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    const E = state.cvExtOn || null,
      S = E || F,
      a0 = Math.min(F[0], S[0]),
      a1 = Math.max(F[1], S[1]);
    state.cvTimeDom = [a0, a1];
    const P = state.cvPad || { l: 55, r: 19, W: 900 },
      pc = d => ((d - a0) / (a1 - a0)) * 100;
    const WS = (state.win || [])
      .map((w, i) => ({ label: winLabel(w, i), sd: parseDate(w.s), fd: parseDate(w.f), col: w.col }))
      .filter(w => w.sd != null && w.fd != null && w.fd >= w.sd);
    /* overview: the plotted points over the whole extent, the windows as bands, and month or year gridlines */
    const pts = (cd.plot || []).filter(p => p.x != null && p.y != null),
      pd = pdShown().flatMap(sr => sr.pts.map(q => ({ x: q.x, y: q.y, col: sr.col }))),
      yy = pts
        .map(p => p.y)
        .concat(
          pd.map(q => q.y),
          [0]
        ),
      ymn = Math.min(...yy),
      ymx = Math.max(...yy),
      VY = v => 36 - ((v - ymn) / (ymx - ymn || 1)) * 30,
      VX = d => ((d - a0) / (a1 - a0)) * 1000;
    const span = a1 - a0,
      mo = [1, 2, 3, 6, 12, 24].find(m => span / (30.44 * m) <= 12) || 24,
      ticks = [];
    {
      let [y, m] = ymd(a0);
      m++;
      if (m > 11) {
        m = 0;
        y++;
      }
      while (m % Math.min(mo, 12)) {
        m++;
        if (m > 11) {
          m = 0;
          y++;
        }
      }
      for (;;) {
        const d = Math.round(Date.UTC(y, m, 1) / 864e5);
        if (d > a1) break;
        ticks.push(d);
        m += mo;
        while (m > 11) {
          m -= 12;
          y++;
        }
      }
    }
    const sv = `<svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true">${WS.map(w => `<rect x="${VX(w.sd).toFixed(1)}" y="0" width="${Math.max(0.5, VX(w.fd) - VX(w.sd)).toFixed(1)}" height="40" fill="${w.col || '#999'}" fill-opacity=".14"/>`).join('')}${ticks.map(d => `<line x1="${VX(d).toFixed(1)}" x2="${VX(d).toFixed(1)}" y1="0" y2="40" stroke="var(--rule-soft)" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('')}<line x1="0" x2="1000" y1="${VY(0).toFixed(1)}" y2="${VY(0).toFixed(1)}" stroke="var(--rule)" stroke-width="1" vector-effect="non-scaling-stroke"/>${pts.length > 1 ? `<polyline points="${pts.map(p => VX(p.x).toFixed(1) + ',' + VY(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${OI.blue}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : ''}${pd.map(q => `<rect x="${(VX(q.x) - 2).toFixed(1)}" y="${(VY(q.y) - 2).toFixed(1)}" width="4" height="4" fill="${q.col}"/>`).join('')}</svg>`;
    const lab = d => {
      const [y, m] = ymd(d);
      return mo >= 12 ? String(y) : MON[m] + '-' + String(y).slice(2);
    };
    el.innerHTML = `${(() => {
      const Y = state.opts.cvY || {},
        A = state.cvYAuto || {},
        U = state.opts.basis === 'cal' ? 'calendar days' : 'working days',
        on = !!cvYSet(),
        v = k => (Y[k] === '' || Y[k] == null ? '' : esc(String(Y[k]))),
        ph = x => (x == null ? 'auto' : 'auto (' + +(+x).toFixed(2) + ')'),
        out = state.cvYOut || 0;
      return `<div class="cvt-bar cvy-bar"><b title="Set the scale of the vertical (delay) axis. Leave a box blank for the automatic value. The exports show the same scale.">Delay axis</b>
     <label>Minimum <input type="number" step="any" data-cvy="min" value="${v('min')}" placeholder="${ph(A.y0)}"></label><label>Maximum <input type="number" step="any" data-cvy="max" value="${v('max')}" placeholder="${ph(A.y1)}"></label><label>Gridline every <input type="number" step="any" min="0" data-cvy="step" value="${v('step')}" placeholder="${ph(A.st)}"></label>
     <button class="btn small" type="button" data-cvt="yauto" title="Return the delay axis to its automatic scale"${on ? '' : ' disabled'}>Automatic</button>
     <span class="mut cvt-st">${on ? `Set by hand, in ${U}.${out ? ` <b class="late">${out} point${out === 1 ? ' lies' : 's lie'} outside the range and ${out === 1 ? 'is' : 'are'} not shown.</b>` : ''}` : `Automatic, in ${U}. Enter a value to fix it.`}</span></div>`;
    })()}
   <div class="cvt-bar"><b title="Choose the part of the delay curve shown: drag across the timeline, drag the shaded extent or its handles, or enter the dates. The exports show the same extent.">Timeline</b>
    <label>From <input type="date" data-cvt="a" value="${isoD(S[0])}"></label><label>To <input type="date" data-cvt="b" value="${isoD(S[1])}"></label>
    ${WS.length ? `<label>Show window <select data-cvt="w"><option value="">Choose…</option>${WS.map((w, i) => `<option value="${i}">${esc(w.label)}</option>`).join('')}</select></label>` : ''}
    <button class="btn small" type="button" data-cvt="zin" title="Show the middle half of the current extent">Zoom in</button><button class="btn small" type="button" data-cvt="zout" title="Show twice the current extent"${E ? '' : ' disabled'}>Zoom out</button>
    <button class="btn small" type="button" data-cvt="full" title="Show the whole delay curve (or double-click the timeline)"${E ? '' : ' disabled'}>Full extent</button>
    <span class="mut cvt-st">${E ? `Showing ${fD(S[0])} to ${fD(S[1])} (${S[1] - S[0]} days) of ${fD(F[0])} to ${fD(F[1])}` : 'Showing the full extent. Drag across the timeline to show part of it.'}</span></div>

   <div class="cvt-wrap" style="margin-left:${((P.l / P.W) * 100).toFixed(2)}%;margin-right:${((P.r / P.W) * 100).toFixed(2)}%">
    <div class="cvt-track" data-cvt="track" title="Drag across to choose the extent shown; drag the shaded extent to move it, or its handles to change its ends; double-click for the full extent">${sv}
     <div class="cvt-sel${E ? '' : ' full'}" style="left:${pc(S[0]).toFixed(3)}%;width:${(pc(S[1]) - pc(S[0])).toFixed(3)}%"><span class="cvt-h l" data-cvh="l"></span><span class="cvt-h r" data-cvh="r"></span></div></div>
    <div class="cvt-ax">${ticks
      .filter((d, i) => ticks.length <= 14 || i % Math.ceil(ticks.length / 14) === 0)
      .map(d => `<span style="left:${pc(d).toFixed(2)}%">${lab(d)}</span>`)
      .join('')}</div></div>`;
  }
  $('#cvTime').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.cvy) {
      cvSetY(t.dataset.cvy, t.value.trim());
      return;
    }
    const k = t.dataset && t.dataset.cvt;
    if (!k) return;
    const F = state.cvFull,
      S = state.cvExtOn || F;
    if (k === 'a' || k === 'b') {
      const v = t.value ? parseDate(t.value) : null;
      if (v == null) return;
      const a = k === 'a' ? v : S[0],
        b = k === 'b' ? v : S[1];
      if (b <= a) {
        toast('The To date must be after the From date');
        cvTimeRender();
        return;
      }
      cvSetExt(a, b);
    } else if (k === 'w' && t.value !== '') {
      const W = (state.win || [])
        .map((w, i) => ({ sd: parseDate(w.s), fd: parseDate(w.f) }))
        .filter(w => w.sd != null && w.fd != null && w.fd >= w.sd)[+t.value];
      if (W) {
        const pad = Math.max(5, Math.round((W.fd - W.sd) * 0.05));
        cvSetExt(W.sd - pad, W.fd + pad);
      }
    }
  });
  $('#cvTime').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-cvt]');
    if (!b) return;
    const F = state.cvFull,
      S = state.cvExtOn || F,
      m = (S[0] + S[1]) / 2,
      h = (S[1] - S[0]) / 2;
    if (b.dataset.cvt === 'yauto') {
      cvSetY(null);
      return;
    }
    if (b.dataset.cvt === 'full') cvSetExt(null, null);
    else if (b.dataset.cvt === 'zin') cvSetExt(m - Math.max(3, h / 2), m + Math.max(3, h / 2));
    else if (b.dataset.cvt === 'zout') cvSetExt(Math.max(F[0], m - h * 2), Math.min(F[1], m + h * 2));
  });
  $('#cvTime').addEventListener('dblclick', e => {
    if (e.target.closest('.cvt-track')) cvSetExt(null, null);
  });
  $('#cvTime').addEventListener('pointerdown', e => {
    const tr = e.target.closest && e.target.closest('.cvt-track');
    if (!tr || e.button !== 0) return;
    e.preventDefault();
    const D = state.cvTimeDom,
      F = state.cvFull,
      S = state.cvExtOn || F,
      rc = tr.getBoundingClientRect(),
      dOf = cx => D[0] + Math.min(1, Math.max(0, (cx - rc.left) / rc.width)) * (D[1] - D[0]);
    const sel = tr.querySelector('.cvt-sel'),
      st = $('#cvTime .cvt-st'),
      h = e.target.dataset && e.target.dataset.cvh,
      inSel = !h && e.target.closest('.cvt-sel') && !sel.classList.contains('full');
    const mode = h || (inSel ? 'move' : 'new'),
      d0 = dOf(e.clientX),
      x0 = e.clientX;
    let a = S[0],
      b = S[1],
      moved = false;
    const show = () => {
      const pc = d => ((d - D[0]) / (D[1] - D[0])) * 100;
      sel.classList.remove('full');
      sel.style.left = pc(a).toFixed(3) + '%';
      sel.style.width = Math.max(0, pc(b) - pc(a)).toFixed(3) + '%';
      if (st)
        st.textContent = `${fD(Math.round(a))} to ${fD(Math.round(b))} (${Math.round(b) - Math.round(a)} days)`;
    };
    const mv = ev => {
      if (Math.abs(ev.clientX - x0) > 2) moved = true;
      if (!moved) return;
      const d = dOf(ev.clientX);
      if (mode === 'l') a = Math.min(d, b - 1);
      else if (mode === 'r') b = Math.max(d, a + 1);
      else if (mode === 'move') {
        const w = S[1] - S[0];
        let na = S[0] + (d - d0);
        na = Math.max(D[0], Math.min(D[1] - w, na));
        a = na;
        b = na + w;
      } else {
        a = Math.min(d0, d);
        b = Math.max(d0, d);
      }
      show();
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      if (moved && b - a >= 1) cvSetExt(a, b);
      else cvTimeRender();
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  });

  /* ========================================================================================================
   * 30. WINDOWS TABLE UNDER THE DELAY CURVE
   * --------------------------------------------------------------------------------------------------------
   * Delay at the start and end of each window, with copy, CSV and Excel export.
   * ====================================================================================================== */
  /** Delay on the curve at a date (interpolated between points). */
  function cvAt(cd, d) {
    const P = ((cd && cd.plot) || [])
      .filter(p => p.y != null && p.x != null)
      .slice()
      .sort((a, b) => a.x - b.x || a.sub - b.sub);
    if (!P.length || d < P[0].x || d > P[P.length - 1].x) return null;
    let i = 0;
    while (i < P.length - 1 && P[i + 1].x <= d) i++;
    const a = P[i];
    if (a.x === d || i === P.length - 1) return a.y;
    const b = P[i + 1];
    return Math.round((a.y + ((b.y - a.y) * (d - a.x)) / (b.x - a.x)) * 10) / 10;
  }
  /** Rows of the windows table under the delay curve. */
  function winTableData() {
    const cd = state.curve,
      W = winShown();
    if (!cd || !cd.plot || !cd.plot.length || !W.length) return null;
    const U = state.opts.basis === 'cal' ? 'calendar days' : 'working days',
      ad = a => (a ? `${a.kind === 'f' ? 'Finish' : 'Start'} of ${a.id}` : '');
    const rows = W.map(w => {
      const ys = cvAt(cd, w.sd),
        ye = cvAt(cd, w.fd),
        n = cd.plot.filter(p => p.x >= w.sd && p.x <= w.fd).length;
      return {
        w,
        label: w.label,
        s: w.sd,
        sBy: ad(w.sAct),
        f: w.fd,
        fBy: ad(w.fAct),
        dur: w.fd - w.sd,
        ys,
        ye,
        ch: ys != null && ye != null ? Math.round((ye - ys) * 10) / 10 : null,
        n
      };
    });
    const tot = rows.every(r => r.ch != null)
      ? Math.round(rows.reduce((a, r) => a + r.ch, 0) * 10) / 10
      : null;
    return {
      rows,
      U,
      tot,
      head: [
        'Window',
        'Start',
        'Start defined by',
        'End',
        'End defined by',
        'Duration (calendar days)',
        `Delay at start (${U})`,
        `Delay at end (${U})`,
        `Change in delay over the window (${U})`,
        'Points on the curve in the window'
      ]
    };
  }
  /** Windows table as rows of values (for copy, CSV and Excel). */
  function winTableAoa(T, dates) {
    return [
      T.head,
      ...T.rows.map(r => [
        r.label,
        dates ? r.s : fD(r.s),
        r.sBy,
        dates ? r.f : fD(r.f),
        r.fBy,
        r.dur,
        r.ys,
        r.ye,
        r.ch,
        r.n
      ])
    ].concat(
      T.tot != null && T.rows.length > 1
        ? [['Total of the windows', '', '', '', '', '', '', '', T.tot, '']]
        : []
    );
  }
  /** Draws the windows table under the delay curve. */
  function winTableRender() {
    const el = $('#cvWinTable');
    if (!el) return;
    const T = state.page === 'curve' || state.page === 'out' || state.opts.curve ? winTableData() : null;
    if (!T) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    const v = n => (n == null ? '—' : sg(n)),
      cls = n => (n == null || n === 0 ? '' : n > 0 ? ' late' : ' early');
    const open = state.opts.winTblOpen !== false;
    if (!open) {
      el.innerHTML = `<div class="cardhead"><button class="wtfold" type="button" data-wt="fold" aria-expanded="false" title="Show the windows table"><span class="car">▸</span><h3>Windows</h3><span class="mut">${T.rows.length} window${T.rows.length === 1 ? '' : 's'}${T.tot != null && T.rows.length > 1 ? ` · total change ${sg(T.tot)} d` : ''}</span></button></div>`;
      el.hidden = false;
      return;
    }
    el.innerHTML = `<div class="cardhead"><button class="wtfold" type="button" data-wt="fold" aria-expanded="true" title="Fold the windows table up"><span class="car">▾</span><h3>Windows</h3></button><span class="mmbtns"><button class="btn small" type="button" data-wt="copy">Copy table</button><button class="btn small" type="button" data-wt="csv">CSV</button><button class="btn small" type="button" data-wt="xlsx">Excel</button></span></div>
  <div class="tbl"><table><thead><tr>${T.head.map((h, i) => `<th${i >= 5 ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${T.rows.map(r => `<tr><td><span class="wsw" style="background:${esc(r.w.col)}"></span>${esc(r.label)}</td><td class="m">${fD(r.s)}</td><td>${esc(r.sBy)}</td><td class="m">${fD(r.f)}</td><td>${esc(r.fBy)}</td><td class="n">${r.dur}</td><td class="n${cls(r.ys)}">${v(r.ys)}</td><td class="n${cls(r.ye)}">${v(r.ye)}</td><td class="n${cls(r.ch)}"><b>${v(r.ch)}</b></td><td class="n">${r.n}</td></tr>`).join('')}</tbody>${T.tot != null && T.rows.length > 1 ? `<tfoot><tr><td colspan="8">Total of the windows</td><td class="n${cls(T.tot)}">${v(T.tot)}</td><td></td></tr></tfoot>` : ''}</table></div>
  <p class="wnote">The delay at the start and end of each window is read off the delay curve as plotted, interpolated linearly between the points on either side of the date where no point falls on it (taking the last point on a date where there are several); “—” where the date is outside the plotted points. The change over the window is the delay at its end less the delay at its start. A point dated on the boundary between two windows is counted in both.${T.rows.some((r, i) => i && r.s < T.rows[i - 1].f) ? ' Some windows overlap, so the total counts the overlapping period more than once.' : ''}</p>`;
    el.hidden = false;
  }
  $('#cvWinTable').addEventListener('click', e => {
    const b = e.target.closest('[data-wt]');
    if (!b) return;
    const T = winTableData();
    if (!T) return;
    const a = b.dataset.wt;
    if (a === 'fold') {
      state.opts.winTblOpen = state.opts.winTblOpen === false;
      saveOpts();
      winTableRender();
      return;
    }
    if (a === 'copy') {
      copyText(
        winTableAoa(T, false)
          .map(r => r.map(x => (x == null ? '' : x)).join('\t'))
          .join('\n'),
        'Windows table copied'
      );
      return;
    }
    const nm = BASEN() + '-windows';
    if (a === 'csv') {
      const q = x => {
        x = x == null ? '' : String(x);
        return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x;
      };
      download(
        new Blob(
          [
            '\ufeff' +
              winTableAoa(T, false)
                .map(r => r.map(q).join(','))
                .join('\r\n')
          ],
          { type: 'text/csv' }
        ),
        nm + '.csv'
      );
      return;
    }
    if (a === 'xlsx') {
      if (typeof XLSX === 'undefined') {
        toast('The Excel library failed to load. Use CSV instead.');
        return;
      }
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, winSheet(T), 'Windows');
      download(
        new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }),
        nm + '.xlsx'
      );
    }
  });
  /** Windows table as an Excel worksheet. */
  function winSheet(T) {
    const A = winTableAoa(T, true),
      ws = XLSX.utils.aoa_to_sheet(
        A.map(r => r.map((x, i) => ((i === 1 || i === 3) && typeof x === 'number' ? null : x)))
      );
    A.forEach((r, ri) => {
      if (!ri) return;
      [1, 3].forEach(ci => {
        if (typeof r[ci] === 'number')
          ws[XLSX.utils.encode_cell({ r: ri, c: ci })] = { t: 'n', v: r[ci] + 25569, z: 'dd-mmm-yy' };
      });
    });
    ws['!cols'] = [34, 11, 18, 11, 18, 12, 14, 14, 16, 12].map(wch => ({ wch }));
    return ws;
  }

  /* ========================================================================================================
   * 31. DELAY CURVE PAGE
   * --------------------------------------------------------------------------------------------------------
   * Draws the page: mode controls, plot, tooltips and the curve table.
   * ====================================================================================================== */
  /** Draws the delay curve page: mode controls, plot and table. */
  function renderCurve0() {
    wfSoon();
    const card = $('#curveCard');
    if (!card) return;
    const on =
      !state.single &&
      state.rows.length > 0 &&
      (!!state.opts.curve || state.page === 'curve' || state.page === 'out');
    const had = !!(state.curve && state.curve.pts && state.curve.pts.length);
    if (!on) {
      state.curve = null;
      if (had) renderLower();
      return;
    }
    cvWbsSync();
    const cd = curveData();
    state.curve = cd;
    renderLower();
    const note = $('#cvNote'),
      plot = $('#cvPlot'),
      tbl = $('#cvTable');
    $('#cv-head').placeholder = curveTitle(Object.assign({}, cd, {})).replace(/^$/, 'Delay curve');
    {
      const MAN = !!cd.manual;
      card.classList.toggle('manual', MAN);
      card.classList.toggle('ticks', !!cd.ticks);
      card.querySelectorAll('[data-cvmode]').forEach(b => {
        const on = b.dataset.cvmode === (MAN ? 'manual' : 'auto');
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      });
      $('#cvManBar').hidden = !MAN;
      if (!MAN) {
        plot.classList.remove('drawing');
      }
    }
    if (cd.msg) {
      plot.innerHTML = `<div class="empty">${esc(cd.msg)}</div>`;
      tbl.innerHTML = '';
      note.textContent = '';
      card.querySelectorAll('[data-cv]').forEach(b => (b.disabled = true));
      return;
    }
    if (cd.manual) {
      renderCurveManual(cd);
      return;
    }
    card
      .querySelectorAll('[data-cv]')
      .forEach(b => (b.disabled = !cd.plot.length && b.dataset.cv !== 'copy'));
    if (!cd.pts.length) {
      plot.innerHTML = `<div class="empty">${cd.shown && cd.omit.some(x => x.hid) ? 'None of the activities on this path that are shown on the Gantt chart has both an as-planned and an as-built finish. Untick “Shown rows only” or widen the filters.' : 'None of the activities on this path has both an as-planned and an as-built finish.'}</div>`;
      tbl.innerHTML = '';
      note.textContent = '';
      return;
    }
    plot.innerHTML = cd.plot.length
      ? curveSvg(cd, false).svg
      : `<div class="empty">No activities are ticked to plot. Tick at least one in the Plot column below.</div>`;
    const U = unit(),
      rows = curveRows(cd),
      nOn = cd.plot.length,
      nAll = cd.pts.length,
      LK = curveLabelKeys(cd),
      DR = state.cvDrawn,
      CATC = cvCats().length > 0;
    tbl.innerHTML = `<div class="tbl"><table><thead><tr>${(() => {
      const AK = [...new Map(rows.map(q => [q.akey, q])).values()],
        h = kd => {
          const av = AK.filter(q => q[kd + 'Av']),
            n = av.filter(q => dSel(q.akey)[kd]).length;
          return `<th class="cv-cb"><input type="checkbox" data-dsall="${kd}" aria-label="${kd === 's' ? 'Start' : 'Finish'} delay for all activities"${av.length && n === av.length ? ' checked' : ''}${n && n < av.length ? ' data-ind="1"' : ''}${av.length ? '' : ' disabled'} title="${kd === 's' ? 'Plot the start delay of every activity, or none (also shows or hides the start variance on the Gantt chart)' : 'Plot the finish delay of every activity, or none (also shows or hides the finish variance on the Gantt chart)'}"> ${kd === 's' ? 'Start' : 'Finish'}</th>`;
        };
      return h('s') + h('f');
    })()}<th class="cv-cb"><input type="checkbox" data-cvlaball="1" aria-label="Label all plotted points"${nOn && LK.size === nOn ? ' checked' : ''}${LK.size && LK.size < nOn ? ' data-ind="1"' : ''}${nOn ? '' : ' disabled'} title="Label all or none of the plotted points"> Label</th><th>#</th><th>Delay at</th><th>Activity ID</th><th>Activity name</th><th>AP date</th><th>AB date</th><th>Delay (${U})</th><th>Change (${U})</th>${cd.pts.some(p => p.alt.length) ? '<th title="Activities equally long or low float as this one, which the trace did not take">Equal alternative</th>' : ''}${CATC ? '<th>Category</th>' : ''}</tr></thead><tbody>${rows
      .map(({ key, akey, kind, on, sAv, fAv, cells: r }) => {
        const q = dSel(akey);
        return `<tr class="${on ? '' : 'cv-off'}${kind === 's' ? ' cv-start' : ''}"><td class="cv-cb"><input type="checkbox" data-dsk="${esc(akey)}|s"${q.s ? ' checked' : ''}${sAv ? '' : ' disabled'} aria-label="Plot the start delay of ${esc(r[2])}" title="${sAv ? 'Plot the start delay (also shows the start variance on the Gantt chart)' : 'No as-planned and as-built start to compare'}"></td><td class="cv-cb"><input type="checkbox" data-dsk="${esc(akey)}|f"${q.f ? ' checked' : ''}${fAv ? '' : ' disabled'} aria-label="Plot the finish delay of ${esc(r[2])}" title="${fAv ? 'Plot the finish delay (also shows the finish variance on the Gantt chart)' : 'No as-planned and as-built finish to compare'}"></td><td class="cv-cb"><input type="checkbox" data-cvl="${esc(key)}"${on && LK.has(key) ? ' checked' : ''}${on ? '' : ' disabled'} aria-label="Label ${esc(r[2])}">${on && LK.has(key) && DR && !DR.done.has(key) ? '<span class="cv-noroom" title="No clear space on the chart for this label">no room</span>' : ''}</td><td class="m">${r[0]}</td><td class="cv-kind">${r[1]}</td><td class="m">${esc(r[2])}</td><td>${esc(r[3])}</td><td class="m">${r[4]}</td><td class="m">${esc(r[5])}</td><td class="m ${cls(r[6])}">${sg(r[6])}</td><td class="m ${r[7] === '' ? '' : cls(r[7])}">${r[7] === '' ? '—' : sg(r[7])}</td>${cd.pts.some(p => p.alt.length) ? `<td class="m cv-alt">${esc(r[8])}</td>` : ''}${CATC ? cvCatSel(key) : ''}</tr>`;
      })
      .join(
        ''
      )}${cd.abo.length ? `<tr class="cv-sep"><td colspan="${11 + (cd.pts.some(p => p.alt.length) ? 1 : 0) + (CATC ? 1 : 0)}">As-built-only activities on the path: not in the as-planned programme, so no delay is calculated; ticked rows are plotted at their as-built date, with the delay read off the line between the adjacent plotted activities.</td></tr>` + cd.abo.map((a, i) => `<tr class="${a.on ? '' : 'cv-off'}"><td class="cv-cb"></td><td class="cv-cb"><input type="checkbox" data-cvk="${esc(a.key)}"${a.on ? ' checked' : ''} aria-label="Plot ${esc(a.id)}"></td><td class="cv-cb"><input type="checkbox" data-cvl="${esc(a.key)}"${a.on && a.y != null && LK.has(a.key) ? ' checked' : ''}${a.on && a.y != null ? '' : ' disabled'} aria-label="Label ${esc(a.id)}">${a.on && LK.has(a.key) && DR && !DR.done.has(a.key) ? '<span class="cv-noroom" title="No clear space on the chart for this label">no room</span>' : ''}</td><td class="m">—</td><td class="cv-kind">Finish</td><td class="m">${esc(a.id)}</td><td>${esc(dispName(a.name || ''))}</td><td class="m">—</td><td class="m">${fD(a.x)}${a.onlyStart ? ' (start)' : ''}${a.fc ? ' (fcst)' : ''}</td><td class="m mut" title="${a.how === 'held' ? 'Before the first or after the last plotted activity: held at its delay' : 'Interpolated between the adjacent plotted activities'}">${a.on && a.y != null ? `≈ ${sg(a.y)} ${a.how === 'held' ? '(held)' : '(interp.)'}` : '—'}</td><td class="m">—</td>${cd.pts.some(p => p.alt.length) ? '<td></td>' : ''}${CATC ? '<td></td>' : ''}</tr>`).join('') : ''}${(
      cd.forks || []
    )
      .filter(f => f.pts.length)
      .map(
        f =>
          `<tr class="cv-sep"><td colspan="${11 + (cd.pts.some(p => p.alt.length) ? 1 : 0) + (CATC ? 1 : 0)}"><i class="fksw" style="background:${f.col}"></i>${f.split ? `Split of as-planned ${esc(f.pkg)}: as-built ${esc(idOfKey(f.p))} (the path follows ${esc(idOfKey(f.on))})${f.join ? `, branching from ${esc(idOfKey(f.join))}` : ''}` : `Fork via ${esc(idOfKey(f.p))} into ${esc(idOfKey(f.at))}${f.join ? `, leaving the path at ${esc(idOfKey(f.join))}` : ''}`}</td></tr>` +
          f.pts
            .map(
              q =>
                `<tr><td class="cv-cb"></td><td class="cv-cb"></td><td class="cv-cb"><input type="checkbox" data-cvl="${esc(q.r.key)}"${LK.has(q.r.key) ? ' checked' : ''} aria-label="Label ${esc(q.r.abId || q.r.id)}">${LK.has(q.r.key) && DR && !DR.done.has(q.r.key) ? '<span class="cv-noroom">no room</span>' : ''}</td><td class="m">—</td><td class="cv-kind">Finish</td><td class="m">${esc(q.r.abId || q.r.id)}</td><td>${esc(dispName(q.r.name))}</td><td class="m">${fD(q.r.aF)}</td><td class="m">${fD(q.x)}${q.fc ? ' (fcst)' : ''}</td><td class="m ${cls(q.y)}">${sg(q.y)}</td><td class="m">—</td>${cd.pts.some(p => p.alt.length) ? '<td></td>' : ''}${CATC ? '<td></td>' : ''}</tr>`
            )
            .join('')
      )
      .join('')}</tbody></table></div>`;
    tbl.querySelectorAll('input[data-ind]').forEach(i => {
      i.indeterminate = true;
    });
    if (cd.wbs)
      tbl.querySelectorAll('th').forEach(th => {
        const t = th.textContent.trim();
        if (t === 'Activity ID') th.textContent = 'WBS code';
        else if (t === 'Activity name') th.textContent = 'WBS name';
      });
    {
      const ALLC = cd.forkCands || [],
        FK = state.curveForks || new Set(),
        el = $('#cvForks'),
        view = cd.forkView,
        FC = ALLC.filter(c => view === 'all' || c.split),
        nS = ALLC.filter(c => c.split).length,
        nR = ALLC.length - nS,
        nOn = (cd.forks || []).length;
      el.innerHTML = ALLC.length
        ? `<details${(state.cvForksOpen ?? FK.size) ? ' open' : ''}><summary><b>Forks</b> · ${[nS ? `${nS} split package part${nS === 1 ? '' : 's'}` : '', nR ? `${nR} fork${nR === 1 ? '' : 's'} leaving and rejoining the path` : ''].filter(Boolean).join(', ')}${nOn ? ` · ${nOn} plotted` : ''}</summary><p class="sub"><label>Show <select data-fkview><option value="split"${view === 'split' ? ' selected' : ''}${nS ? '' : ' disabled'}>Split packages only</option><option value="all"${view === 'all' ? ' selected' : ''}>All forks</option></select></label> A split package is an as-planned activity matched manually to several as-built activities; each part not on the path branches off where the package began. Other forks leave the path at one of its activities and rejoin it at a later one. Only forks with at least one plottable activity are offered. <button class="btn small" type="button" data-fkall="alt"${FC.some(c => c.alt) ? '' : ' disabled'}>Equal alternatives only</button> <button class="btn small" type="button" data-fkall="all">All shown</button> <button class="btn small" type="button" data-fkall="none">None</button></p><div class="cv-fklist">${FC.map(
            c => {
              const f = (cd.forks || []).find(x => x.id === c.id);
              return `<label class="chk"><input type="checkbox" data-fk="${esc(c.id)}"${FK.has(c.id) ? ' checked' : ''}>${f ? `<i class="fksw" style="background:${f.col}"></i>` : ''} ${c.split ? `Split of <b class="m">${esc(c.pkg)}</b>: <b class="m">${esc(idOfKey(c.p))}</b>${c.join ? ` from <b class="m">${esc(idOfKey(c.join))}</b>` : ''}` : `${c.join ? `from <b class="m">${esc(idOfKey(c.join))}</b> ` : ''}via <b class="m">${esc(idOfKey(c.p))}</b> into <b class="m">${esc(idOfKey(c.at))}</b>`}${c.alt ? ' <span class="cv-alt">(equal alternative)</span>' : ''}</label>`;
            }
          ).join('')}</div></details>`
        : '';
    }
    const omx = cd.omit.filter(x => !x.marked),
      om = omx.length,
      nab = cd.abo.length,
      nabOn = cd.aboOn.filter(a => a.y != null).length;
    if (cd.wbs)
      note.textContent = `${cd.plot.length} point${cd.plot.length === 1 ? '' : 's'} plotted from the ${cd.wbs.n} WBS element${cd.wbs.n === 1 ? '' : 's'} at level ${cd.wbs.lv}${cd.wbs.par ? ` within ${cd.wbs.parName}` : ''}: each at its as-built finish (or start, where S is ticked), being the latest finish (earliest start) of the activities within it, against the same summary date of the as-planned programme, in date order.${cd.wbs.nNo.length ? ` ${capW(cd.wbs.nNo.length)} element${cd.wbs.nNo.length === 1 ? ' is' : 's are'} not plotted, having no finish delay (not yet finished in the as-built programme, or no as-planned finish) (${cd.wbs.nNo.slice(0, 8).join(', ')}).` : ''} Untick F against an element to leave it out.`;
    else if (cd.ticks)
      note.textContent = `${cd.plot.length} point${cd.plot.length === 1 ? '' : 's'} plotted: no logic path is traced, so the curve plots the start and finish delays ticked (S and F) against the activities shown on the Gantt chart, in date order. Select an activity on the Gantt chart and trace its logic path to plot the path instead.`;
    else
      note.textContent = `${cd.plot.length} of ${cd.pts.length} point${cd.pts.length === 1 ? '' : 's'} plotted from ${cd.succ ? 'the whole path' : 'the path up to and including the selected activity'}${cd.shown ? ' (rows shown on the Gantt only)' : ''}${nab ? `; ${nabOn} of ${nab} as-built-only activit${nab === 1 ? 'y' : 'ies'} plotted with interpolated delay` : ''}${om ? `; ${om} activit${om === 1 ? 'y' : 'ies'} on the path omitted (${[...new Set(omx.map(x => x.why))].join('; ')})` : ''}${cd.multi ? '. Several rows are selected; the curve uses the first.' : '.'}`;
  }
  /** Draws the delay curve page in manual mode. */
  function renderCurveManual(cd) {
    const card = $('#curveCard'),
      plot = $('#cvPlot'),
      tbl = $('#cvTable'),
      note = $('#cvNote'),
      U = unit(),
      D = !!state.cvDrawing,
      n = cd.plot.length;
    $('#cvForks').innerHTML = '';
    plot.classList.toggle('drawing', D);
    card.querySelectorAll('[data-cv]').forEach(b => (b.disabled = !n));
    $('#cvHint').innerHTML = D
      ? n
        ? `<b>Drawing:</b> click the next point, or a point on the line to take it out.`
        : `<b>Drawing:</b> click the points the line should pass through, in sequence.`
      : `Line drawn through ${n} point${n === 1 ? '' : 's'}.`;
    const bU = card.querySelector('[data-cvm="undo"]'),
      bC = card.querySelector('[data-cvm="clear"]'),
      bD = card.querySelector('[data-cvm="draw"]');
    bU.disabled = !n;
    bC.disabled = !n;
    bD.textContent = D ? 'Finish drawing' : 'Edit line';
    bD.classList.toggle('primary', D);
    $('#cvOffLbl').hidden = D;
    $('#cv-off').checked = state.opts.cvShowOff !== false;
    plot.innerHTML = curveSvg(cd, false).svg;
    const LK = curveLabelKeys(cd),
      pos = new Map(cd.plot.map((p, i) => [p.pk, i])),
      chg = new Map(cd.plot.map((p, i) => [p.pk, i ? p.y - cd.plot[i - 1].y : ''])),
      A = cd.cands.slice().sort((a, b) => a.x - b.x || a.sub - b.sub);
    const nl = A.filter(p => pos.has(p.pk)).length;
    tbl.innerHTML = A.length
      ? `<div class="tbl"><table><thead><tr><th class="cv-cb"><input type="checkbox" data-cvonall="1" aria-label="Put all points on the line, or none"${nl === A.length ? ' checked' : ''}${nl && nl < A.length ? ' data-ind="1"' : ''} title="Put every point on the line in date order, or clear the line"> On line</th><th>Line #</th><th class="cv-cb"><input type="checkbox" data-cvlaball="1" aria-label="Label all or none"${n && cd.plot.every(p => LK.has(p.pk)) ? ' checked' : ''}${n ? '' : ' disabled'} title="Label all or none of the points on the line"> Label</th><th>Delay at</th><th>Activity ID</th><th>Activity name</th><th>AP date</th><th>AB date</th><th>Delay (${U})</th><th>Change (${U})</th><th>Curve</th>${cvCats().length ? '<th>Category</th>' : ''}</tr></thead><tbody>${A.map(
          p => {
            const r = p.r,
              S = p.kind === 's',
              on = pos.has(p.pk),
              c = chg.get(p.pk);
            return `<tr class="${on ? '' : 'cv-off'}"><td class="cv-cb"><input type="checkbox" data-cvon="${esc(p.pk)}"${on ? ' checked' : ''} aria-label="Put ${esc(r.abId || r.id)} on the line"></td><td class="m">${on ? pos.get(p.pk) + 1 : '—'}</td><td class="cv-cb"><input type="checkbox" data-cvl="${esc(p.pk)}"${on && LK.has(p.pk) ? ' checked' : ''}${on ? '' : ' disabled'} aria-label="Label ${esc(r.abId || r.id)}"></td><td class="cv-kind">${S ? 'Start' : 'Finish'}</td><td class="m">${esc(r.abId || r.id)}</td><td>${esc(dispName(r.name || ''))}</td><td class="m">${fD(S ? r.aS : r.aF)}</td><td class="m">${fD(S ? r.bS : r.bF)}${p.fc ? ' (fcst)' : ''}</td><td class="m ${cls(p.y)}">${sg(p.y)}</td><td class="m ${on && c !== '' ? cls(c) : ''}">${on && c !== '' ? sg(c) : '—'}</td><td class="cv-kind">${p.src === 'fork' ? esc(p.fork.replace(/^./, x => x.toUpperCase())) : 'Path'}</td>${cvCats().length ? cvCatSel(p.pk) : ''}</tr>`;
          }
        ).join('')}</tbody></table></div>`
      : '';
    tbl.querySelectorAll('input[data-ind]').forEach(i => {
      i.indeterminate = true;
    });
    note.textContent = `${n} point${n === 1 ? '' : 's'} on the line, chosen from the ${cd.cands.length} point${cd.cands.length === 1 ? '' : 's'} on the automatic curve${cd.ticks ? ' (the delays ticked on the Gantt chart)' : ''}${cd.nFork ? ` and its plotted forks (${cd.nFork} on forks)` : ''}${cd.cands.some(c => c.kind === 's') ? ', start delays included where ticked' : ''}.${cd.nHidden ? ` ${cd.nHidden} point${cd.nHidden === 1 ? ' chosen earlier is' : 's chosen earlier are'} not on the current automatic curve and ${cd.nHidden === 1 ? 'is' : 'are'} left out of the line.` : ''}`;
  }
  {
    const P = $('#cvPlot');
    let tip = null;
    const hide = () => {
      if (tip) {
        tip.remove();
        tip = null;
      }
    };
    P.addEventListener('mousemove', e => {
      const g = e.target.closest && e.target.closest('[data-pk]'),
        cd = state.curve;
      if (!g || !cd || !cd.manual) {
        hide();
        return;
      }
      const pk = g.dataset.pk,
        p = cd.plot.find(q => q.pk === pk) || cd.cands.find(q => q.pk === pk);
      if (!p) {
        hide();
        return;
      }
      if (!tip) {
        tip = document.createElement('div');
        tip.className = 'cvtip';
        document.body.appendChild(tip);
      }
      const on = cd.plot.some(q => q.pk === pk),
        i = cd.plot.findIndex(q => q.pk === pk);
      tip.innerHTML = `<b>${esc(p.r.abId || p.r.id)}</b> ${esc(dispName(p.r.name || ''))}<div>${p.kind === 's' ? 'Start' : 'Finish'} delay ${sg(p.y)} ${unit()} at ${fD(p.x)}${p.fc ? ' (forecast)' : ''}</div>${p.src === 'fork' ? `<div class="h">On the ${esc(p.fork)}</div>` : ''}${state.cvDrawing ? `<div class="h">${on ? `Point ${i + 1} on the line; click to take it out` : 'Click to add to the line'}</div>` : on ? `<div class="h">Point ${i + 1} on the line</div>` : ''}`;
      const x = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14),
        y =
          e.clientY + 16 + tip.offsetHeight > innerHeight
            ? e.clientY - tip.offsetHeight - 10
            : e.clientY + 16;
      tip.style.left = x + 'px';
      tip.style.top = y + 'px';
    });
    P.addEventListener('mouseleave', hide);
    P.addEventListener('click', e => {
      const g = e.target.closest && e.target.closest('[data-pk]'),
        cd = state.curve;
      if (!g || !cd || !cd.manual || !state.cvDrawing) return;
      const pk = g.dataset.pk,
        M = state.cvMan || (state.cvMan = []),
        i = M.indexOf(pk);
      if (i >= 0) M.splice(i, 1);
      else M.push(pk);
      hide();
      renderCurve();
    });
  }
  $('#curveCard').addEventListener('click', e => {
    const mb = e.target.closest('[data-cvmode]');
    if (mb) {
      const m = mb.dataset.cvmode;
      if (m === (state.opts.cvMode || 'auto')) return;
      state.opts.cvMode = m;
      if (m === 'manual' && !(state.cvMan && state.cvMan.length)) state.cvDrawing = true;
      renderCurve();
      return;
    }
    const b = e.target.closest('[data-cvm]');
    if (b && !b.disabled) {
      const a = b.dataset.cvm,
        M = state.cvMan || (state.cvMan = []);
      if (a === 'undo') M.pop();
      else if (a === 'clear') {
        M.length = 0;
        state.cvDrawing = true;
      } else if (a === 'draw') state.cvDrawing = !state.cvDrawing;
      renderCurve();
      return;
    }
    const rm = e.target.closest('[data-cvrm]');
    if (rm) {
      const M = state.cvMan || [],
        i = M.indexOf(rm.dataset.cvrm);
      if (i >= 0) M.splice(i, 1);
      renderCurve();
      return;
    }
  });
  $('#cv-off').addEventListener('change', e => {
    state.opts.cvShowOff = e.target.checked;
    renderCurve();
  });

  /* ========================================================================================================
   * 32. IMAGE AND PDF EXPORT
   * --------------------------------------------------------------------------------------------------------
   * PNG files with resolution metadata, rendering pages and SVGs to canvases, checking report text sizes,
   * and doExport(), which runs every export and copy.
   * ====================================================================================================== */
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  /** CRC-32 checksum (for PNG chunks). */
  function crc32(b) {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  /** Adds a resolution (pHYs) chunk to a PNG so it opens at the stated dpi. */
  function withPhys(buf, dpi) {
    const u = new Uint8Array(buf),
      ppm = Math.round(dpi / 0.0254),
      ch = new Uint8Array(21),
      dv = new DataView(ch.buffer);
    dv.setUint32(0, 9);
    ch.set([112, 72, 89, 115], 4);
    dv.setUint32(8, ppm);
    dv.setUint32(12, ppm);
    ch[16] = 1;
    dv.setUint32(17, crc32(ch.subarray(4, 17)));
    const out = new Uint8Array(u.length + 21);
    out.set(u.subarray(0, 33), 0);
    out.set(ch, 33);
    out.set(u.subarray(33), 54);
    return out;
  }
  /** Renders a report page to a canvas at a given pixel width. */
  function pageCanvas(pg, pxW) {
    return new Promise((res, rej) => {
      const sc = pxW / pg.w,
        cw = Math.round(pg.w * sc),
        chh = Math.round(pg.h * sc);
      if (cw * chh > 2.6e8 || Math.max(cw, chh) > 32000) {
        rej(new Error('large'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = chh;
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, cw, chh);
        g.drawImage(img, 0, 0, cw, chh);
        res(c);
      };
      img.onerror = () => rej(new Error('render'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pg.svg);
    });
  }
  const canvasBlob = (c, t) => new Promise(r => c.toBlob(r, t || 'image/png'));
  /** Checks that the report figure’s text will print at or above the minimum size. */
  function repCheckText() {
    const el = $('#repCheck');
    if (!el) return;
    if (!state.items.some(t => t.t === 'a')) {
      el.textContent = '';
      return;
    }
    try {
      const x = exportSvg();
      if (!x) {
        el.textContent = 'No rows are ticked for export.';
        el.className = 'expnote';
        return;
      }
      if (x.screen) {
        const pt = (x.minUnits * (state.rep.w / x.w)) / PT_MM;
        el.textContent = `Screen-size image (${x.w} px wide). If scaled to ${state.rep.w} mm, the smallest text would print at ${pt.toFixed(1)} pt.`;
        el.className = 'expnote' + (pt < state.rep.pt - 0.05 ? ' bad' : '');
        return;
      }
      const ok = x.pt >= state.rep.pt - 0.05,
        n = x.pages.length;
      el.innerHTML =
        `${state.rep.w} mm wide · smallest text <b>${x.pt.toFixed(1)} pt</b> · ${n} page${n === 1 ? '' : 's'} (each up to ${state.rep.h} mm high) · ${x.rows} row${x.rows === 1 ? '' : 's'}` +
        (ok
          ? ''
          : `<br>Text is below ${state.rep.pt} pt because the columns beside the timeline take ${Math.round(x.fixedMm)} mm of the ${state.rep.w} mm. Untick columns, set the name column to Narrow, choose “None” as the first column, or use a wider figure.`) +
        (ok && x.fixedMm > state.rep.w * 0.6
          ? `<br>The timeline is ${Math.round(state.rep.w - x.fixedMm)} mm wide. For more room, untick columns, set the name column to Narrow, or use the landscape preset.`
          : '');
      el.className = 'expnote' + (ok ? '' : ' bad');
    } catch (err) {
      el.textContent = '';
    }
  }
  /** Renders an SVG to a canvas (for PNG export). */
  function svgCanvas(x, maxDim) {
    return new Promise((res, rej) => {
      const sc = Math.min(2, maxDim / Math.max(x.w, x.h));
      if (sc < 0.4) {
        rej(new Error('large'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = Math.round(x.w * sc);
        c.height = Math.round(x.h * sc);
        const g = c.getContext('2d');
        g.scale(sc, sc);
        g.drawImage(img, 0, 0);
        res(c);
      };
      img.onerror = () => rej(new Error('render'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(x.svg);
    });
  }
  const BASE0 = 'as-planned-v-as-built-xer',
    BASEN = () => (state.single ? 'programme-xer' : BASE0);
  /** Runs an export or copy (PNG, PDF, SVG, Excel, CSV, table or basis). */
  async function doExport(kind) {
    try {
      if ((kind === 'csv' || kind === 'xlsx') && !exportRows().length) {
        toast('No rows are ticked for export.');
        return;
      }
      if (kind === 'csv') {
        const q = v => {
          v = String(v);
          return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        };
        return download(
          new Blob(
            [
              '﻿' +
                tableRows()
                  .map(r => r.map(q).join(','))
                  .join('\r\n')
            ],
            { type: 'text/csv' }
          ),
          BASEN() + '.csv'
        );
      }
      if (kind === 'xlsx') {
        if (typeof XLSX === 'undefined') {
          toast('The Excel library failed to load. Use CSV instead.');
          return;
        }
        const t = tableSpec();
        const ws = XLSX.utils.aoa_to_sheet([
          t.head,
          ...t.rows.map(r => r.map((v, i) => (t.dateCols.includes(i) ? null : v)))
        ]);
        t.rows.forEach((r, ri) =>
          t.dateCols.forEach(ci => {
            if (r[ci] != null)
              ws[XLSX.utils.encode_cell({ r: ri + 1, c: ci })] = { t: 'n', v: r[ci] + 25569, z: 'dd-mmm-yy' };
          })
        );
        ws['!cols'] = [
          16, 44, 36, 22, 16, 12, 9, 10, 18, 11, 11, 12, 11, 11, 12, 12, 12, 12, 24, 26, 14, 22, 12, 14, 16,
          12, 12, 14, 14
        ].map(wch => ({ wch }));
        ws['!autofilter'] = {
          ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: t.rows.length, c: t.head.length - 1 } })
        };
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Comparison');
        const bs = XLSX.utils.aoa_to_sheet([
          ['Basis of comparison'],
          ...basisItems().map((s, i) => [`${i + 1}. ${s}`]),
          [''],
          ...(state.prov
            ? provLine()
                .split('\n')
                .map(l => [l])
            : [['Illustrative example data']]),
          ...(filterDesc() ? [[''], ['Filters applied: ' + filterDesc()]] : [])
        ]);
        bs['!cols'] = [{ wch: 140 }];
        XLSX.utils.book_append_sheet(wb, bs, 'Basis');
        {
          const WT = winTableData();
          if (WT) XLSX.utils.book_append_sheet(wb, winSheet(WT), 'Windows');
        }
        return download(
          new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          }),
          BASEN() + '.xlsx'
        );
      }
      const x = exportSvg();
      if (!x) {
        toast(
          state.items.some(t => t.t === 'a')
            ? 'No rows are ticked for export. Tick at least one row in the Export column.'
            : 'There is no chart to export.'
        );
        return;
      }
      const P = x.pages,
        n = P.length,
        nm = (i, ext) =>
          BASEN() + (x.screen ? '' : `-${state.rep.w}mm`) + (n > 1 ? `-p${i + 1}of${n}` : '') + '.' + ext;
      if (kind === 'svg') {
        for (let i = 0; i < n; i++)
          await download(new Blob([P[i].svg], { type: 'image/svg+xml' }), nm(i, 'svg'));
        return;
      }
      if (kind === 'png') {
        for (let i = 0; i < n; i++) {
          const pg = P[i];
          if (x.screen) {
            const c = await svgCanvas(pg, 16000);
            const b = await canvasBlob(c);
            b && (await download(b, nm(i, 'png')));
            continue;
          }
          const c = await pageCanvas(pg, Math.round((pg.wMm / 25.4) * 300));
          const b = await canvasBlob(c);
          await download(
            new Blob([withPhys(await b.arrayBuffer(), 300)], { type: 'image/png' }),
            nm(i, 'png')
          );
        }
        return;
      }
      if (kind === 'pdf') {
        if (!window.jspdf) {
          toast('The PDF library failed to load. Use PNG or SVG instead.');
          return;
        }
        let doc;
        if (x.screen) {
          const c = await svgCanvas(P[0], 14000);
          let pw = x.w * 0.75,
            ph = x.h * 0.75;
          const k = Math.min(1, 14000 / Math.max(pw, ph));
          pw *= k;
          ph *= k;
          doc = new window.jspdf.jsPDF({
            orientation: pw >= ph ? 'landscape' : 'portrait',
            unit: 'pt',
            format: [pw, ph],
            compress: true
          });
          doc.addImage(c, 'PNG', 0, 0, pw, ph);
        } else {
          const land = state.rep.w > 190,
            pw = land ? 297 : 210,
            ph = land ? 210 : 297;
          doc = new window.jspdf.jsPDF({
            orientation: land ? 'landscape' : 'portrait',
            unit: 'mm',
            format: 'a4',
            compress: true
          });
          for (let i = 0; i < n; i++) {
            if (i) doc.addPage('a4', land ? 'landscape' : 'portrait');
            const pg = P[i],
              c = await pageCanvas(pg, Math.round((pg.wMm / 25.4) * 300));
            doc.addImage(
              c,
              'PNG',
              Math.max(0, (pw - pg.wMm) / 2),
              Math.min(20, Math.max(0, (ph - pg.hMm) / 2)),
              pg.wMm,
              pg.hMm,
              undefined,
              'FAST'
            );
          }
        }
        doc.setProperties({
          title:
            repHeading() ||
            (state.single ? 'Programme (P6 XER)' : 'As-planned v as-built programme comparison (P6 XER)')
        });
        return download(doc.output('blob'), nm(0, 'pdf').replace(/-p1of\d+/, ''));
      }
    } catch (err) {
      toast(
        err && err.message === 'large'
          ? 'The chart is too large for an image. Use SVG, or filter or narrow the timescale.'
          : 'Export failed. Try SVG instead.'
      );
    }
  }

  /* ========================================================================================================
   * 33. MENUS AND REPORT FIGURE SETTINGS
   * --------------------------------------------------------------------------------------------------------
   * Pop-up menus, and the report figure settings (page size, font size, heading) used by the exports.
   * ====================================================================================================== */
  /** Wires a button to its pop-up menu; returns a function that closes it. */
  function menu(btn, pop) {
    const close = () => {
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = pop.hidden;
      document.querySelectorAll('.menu').forEach(m => {
        m.hidden = true;
      });
      document.querySelectorAll('[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (open) {
        pop.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        const f = pop.querySelector('button,select,input');
        f && f.focus();
      }
    });
    pop.addEventListener('click', e => e.stopPropagation());
    document.addEventListener('click', close);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !pop.hidden) {
        close();
        btn.focus();
      }
    });
    return close;
  }
  /** Sets the report figure controls from the settings. */
  function syncRep() {
    const R = state.rep;
    $('#rep-on').checked = !!R.on;
    $('#rep-title').checked = R.title !== false;
    $('#rep-heading').value = R.heading ?? '';
    $('#rep-heading').disabled = R.title === false;
    $('#rep-w').value = R.w;
    $('#rep-pt').value = R.pt;
    $('#rep-h').value = R.h;
    $('#rep-preset').value = R.preset || 'custom';
    $('#repFields').style.opacity = R.on ? 1 : 0.5;
  }
  /** Saves and applies a change to the report figure settings. */
  function repChanged() {
    saveRep();
    syncRep();
    clearTimeout(repT);
    repT = setTimeout(() => {
      repCheckText();
      renderOut();
    }, 120);
  }
  let repT;
  $('#rep-on').addEventListener('change', e => {
    state.rep.on = e.target.checked;
    repChanged();
  });
  $('#rep-title').addEventListener('change', e => {
    state.rep.title = e.target.checked;
    repChanged();
  });
  $('#rep-heading').addEventListener('input', e => {
    state.rep.heading = e.target.value;
    saveRep();
    clearTimeout(repT);
    repT = setTimeout(() => {
      repCheckText();
      renderOut();
    }, 400);
  });
  $('#rep-preset').addEventListener('change', e => {
    const p = REP_PRESETS[e.target.value];
    state.rep.preset = e.target.value;
    if (p) {
      state.rep.w = p.w;
      state.rep.h = p.h;
    }
    repChanged();
  });
  [
    ['rep-w', 'w', 60, 400],
    ['rep-pt', 'pt', 5, 14],
    ['rep-h', 'h', 60, 400]
  ].forEach(([id, k, lo, hi]) =>
    $('#' + id).addEventListener('change', e => {
      const v = +e.target.value;
      if (!(v > 0)) {
        syncRep();
        return;
      }
      state.rep[k] = Math.max(lo, Math.min(hi, v));
      if (k !== 'pt') {
        const p = REP_PRESETS[state.rep.preset];
        if (!p || p.w !== state.rep.w || p.h !== state.rep.h)
          state.rep.preset =
            Object.keys(REP_PRESETS).find(
              q => REP_PRESETS[q].w === state.rep.w && REP_PRESETS[q].h === state.rep.h
            ) || 'custom';
      }
      repChanged();
    })
  );
  syncRep();
  $('#btnExport').addEventListener('click', () => showPage('out'));
  menu($('#btnColours'), $('#colMenu'));
  state.outSel = 'gantt:png';
  $('#pg-out').addEventListener('click', e => {
    const b = e.target.closest('button[data-out]');
    if (!b || b.disabled) return;
    if (state.outSel.split(':')[0] !== b.dataset.out.split(':')[0]) outPg = 0;
    state.outSel = b.dataset.out;
    renderOut();
  });
  $('#btnDoExport').addEventListener('click', () => {
    const [k, f] = state.outSel.split(':');
    if (k === 'gantt' || (k === 'table' && f !== 'copy')) return doExport(f);
    if (k === 'table') {
      const rows = tableRows();
      copyText(rows.map(r => r.join('\t')).join('\n'), `Copied ${rows.length - 1} rows`);
      return;
    }
    if (k === 'curve') {
      const t = $(`#curveCard [data-cv="${f}"]`);
      if (t) t.click();
      return;
    }
    if (k === 'basis') copyBasis();
  });

  /* ========================================================================================================
   * 34. COLOUR SETTINGS
   * --------------------------------------------------------------------------------------------------------
   * Colour presets and custom colours for the Gantt chart (the delay curve uses the Okabe-Ito palette).
   * ====================================================================================================== */
  /** Saves the chosen colours and preset. */
  function saveColours() {
    store.set('xerab-colours', state.colours);
    store.set('xerab-preset', state.preset);
  }
  Object.keys(COLKEYS).forEach(k =>
    $('#col-' + k).addEventListener('input', e => {
      state.colours[k] = e.target.value;
      state.preset = '';
      saveColours();
      render();
    })
  );
  $('#colPreset').addEventListener('change', e => {
    const v = e.target.value;
    state.colours = v && PRESETS[v] ? { ...PRESETS[v] } : {};
    state.preset = v;
    saveColours();
    render();
  });
  $('#opt-band').addEventListener('change', e => {
    state.opts.band = e.target.value;
    saveOpts();
    render();
  });
  $('#colReset').onclick = () => {
    state.colours = {};
    state.preset = '';
    saveColours();
    render();
  };

  /* ========================================================================================================
   * 35. LOAD PROGRAMMES PAGE
   * --------------------------------------------------------------------------------------------------------
   * The programme cards: choosing or dropping XER files, choosing the project and date basis, previews and
   * checks, and running the comparison.
   * ====================================================================================================== */
  /** HTML of a programme card on the Load programmes page. */
  function cardHTML(side) {
    const t = side === 'ap' ? 'As-planned programme (baseline)' : 'As-built programme (update)';
    const hint =
      side === 'ap'
        ? 'Baseline or target programme exported from P6 as an .xer file.'
        : 'Update or as-built programme exported from P6 as an .xer file, holding actual dates.';
    return `<div class="src-head"><span class="tag ${side}"></span><div><h3>${t}</h3><p class="hint">${hint}</p></div></div>
  ${side === 'ab' ? `<label class="chk"><input type="checkbox" id="same-ab"> Same XER file as the as-planned programme (choose a different project)</label>` : ''}
  <label class="file" id="filelbl-${side}"><input type="file" id="file-${side}" accept=".xer,.XER,.txt"><span class="filebtn">Choose XER file…</span><span class="fname" id="fname-${side}">No file selected</span></label>
  <div class="maps"><label>Project<select id="proj-${side}"></select></label><label>Dates to compare<select id="basis-${side}">${Object.entries(
    BASES[side]
  )
    .map(
      ([k, v]) =>
        `<option value="${k}"${v.single ? ' data-single="1" hidden disabled' : ''}>${esc(v.label)}</option>`
    )
    .join('')}</select></label></div>
  <p class="preview" id="prev-${side}"></p>`;
  }
  $('#src-ap').innerHTML = cardHTML('ap');
  $('#src-ab').innerHTML = cardHTML('ab');
  $('#opt-case').checked = state.opts.ci;
  $('#opt-wbsrows').checked = state.opts.wbsrows !== false;
  $('#opt-namematch').value = state.opts.namematch || 'off';
  /** Switches the Load programmes page between one and two programmes. */
  function setSetupMode(single) {
    $('#setup').classList.toggle('single', single);
    $('#mode-single').checked = single;
    $('#mode-cmp').checked = !single;
    $('#btnCompare').textContent = single ? 'Show programme' : 'Compare programmes';
    $('#src-ap h3').textContent = single ? 'Programme' : 'As-planned programme (baseline)';
    $('#src-ap .hint').textContent = single
      ? 'Any Primavera P6 programme exported as an .xer file: a baseline, an update or an as-built programme.'
      : 'Baseline or target programme exported from P6 as an .xer file.';
    $('#basis-ap')
      .querySelectorAll('option[data-single]')
      .forEach(o => {
        o.hidden = !single;
        o.disabled = !single;
      });
    if (!single && BASES.ap[$('#basis-ap').value] && BASES.ap[$('#basis-ap').value].single) {
      $('#basis-ap').value = 'cur';
      if (state.src.ap) {
        state.src.ap.basis = 'cur';
        preview('ap');
      }
    }
    $('#setupMsg').textContent = '';
  }
  document
    .querySelectorAll('input[name="setupmode"]')
    .forEach(r => r.addEventListener('change', () => setSetupMode($('#mode-single').checked)));
  const remBasis = Object.assign({ ap: 'cur', ab: 'act' }, store.get('xerab-basis', {}) || {});
  if (!BASES.ap[remBasis.ap] || BASES.ap[remBasis.ap].single) remBasis.ap = 'cur';
  if (!BASES.ab[remBasis.ab]) remBasis.ab = 'act';
  $('#basis-ap').value = remBasis.ap;
  $('#basis-ab').value = remBasis.ab;

  /** Label of a project in the project list (code, name, activities, data date). */
  function projLabel(p) {
    return `${p.code}${p.name ? ' — ' + p.name : ''} (${p.n} activit${p.n === 1 ? 'y' : 'ies'}${p.dd != null ? ', data date ' + fD(p.dd) : ''})`;
  }
  /** Fills a programme card after its file is read (projects and date bases). */
  function fillCard(side) {
    const s = state.src[side];
    $('#fname-' + side).textContent = s ? s.fileName : 'No file selected';
    const sel = $('#proj-' + side);
    sel.innerHTML = s
      ? s.data.projs.map(p => `<option value="${esc(p.id)}">${esc(projLabel(p))}</option>`).join('')
      : '';
    sel.disabled = !s || s.data.projs.length < 2;
    if (s) sel.value = s.proj;
    $('#basis-' + side).value = s ? s.basis : remBasis[side];
    preview(side);
  }
  /** Shows a summary of the chosen project (counts, checks) on its card. */
  function preview(side) {
    const s = state.src[side],
      p = $('#prev-' + side);
    if (!s) {
      p.textContent = '';
      p.className = 'preview';
      return;
    }
    const res = extractXER(s, $('#opt-case').checked, $('#opt-wbsrows').checked);
    const acts = [...res.recs.values()].filter(r => r.kind !== 'WBS');
    const withS = acts.filter(r => r.s != null).length,
      withF = acts.filter(r => r.f != null).length,
      A = s.basis === 'act' ? 'actual ' : '';
    const ncal = new Set(acts.map(r => r.cal).filter(Boolean)).size;
    p.textContent =
      `${acts.length} activities · ${res.st.wbs} WBS rows · ${res.st.rels} relationships · ${ncal} calendar${ncal === 1 ? '' : 's'} in use · ${withS} with ${A}start · ${withF} with ${A}finish` +
      (res.st.dupes.length ? ` · ${res.st.dupes.length} duplicate IDs` : '');
    p.className =
      'preview' + (acts.length === 0 || (side === 'ap' && withS === 0 && withF === 0) ? ' bad' : '');
  }
  /** Records a loaded XER file for one side and fills its card. */
  function initSrc(side, data) {
    const other = side === 'ab' ? state.src.ap : null;
    let P = data.projs.slice();
    if (side === 'ab' && state.same && other && P.length > 1) P = P.filter(p => p.id !== other.proj);
    if (side === 'ap') P.sort((a, b) => nz(a.dd, 1e9) - nz(b.dd, 1e9) || b.n - a.n);
    else P.sort((a, b) => nz(b.dd, -1e9) - nz(a.dd, -1e9) || b.n - a.n);
    const pick = P[0] || data.projs[0];
    state.src[side] = {
      data,
      fileName: data.fileName,
      proj: pick ? pick.id : '',
      basis: $('#basis-' + side).value || remBasis[side]
    };
    fillCard(side);
  }
  /** Reports an XER file that could not be read. */
  function xerErr(f, err) {
    const m = err && err.message;
    return m === 'notxer'
      ? `${f} is not a Primavera P6 XER file (it does not begin with an ERMHDR header).`
      : m === 'notask'
        ? `${f} contains no activities (no TASK table).`
        : `Could not read ${f}.`;
  }
  /** Reads a chosen or dropped file into one side. */
  async function takeFile(side, f) {
    if (!f) return;
    $('#fname-' + side).textContent = 'Reading ' + f.name + '…';
    try {
      const d = await readXER(f);
      if (!d.projs.length) throw new Error('notask');
      initSrc(side, d);
      if (side === 'ap' && state.same) initSrc('ab', d);
    } catch (err) {
      $('#fname-' + side).textContent = xerErr(f.name, err);
    }
  }
  /* file handles of the XER files, where the browser gives them (Chrome, Edge), so that the work file can be saved beside the as-built programme */
  var XH = { ap: null, ab: null };
  const inFrame = (() => {
    try {
      return window.top !== window;
    } catch (e) {
      return true;
    }
  })();
  ['ap', 'ab'].forEach(side => {
    $('#file-' + side).addEventListener('change', async e => {
      XH[side] = null;
      if (side === 'ap' && state.same) XH.ab = null;
      await takeFile(side, e.target.files[0]);
      e.target.value = '';
    });
    $('#file-' + side).addEventListener('click', async e => {
      if (inFrame || typeof window.showOpenFilePicker !== 'function') return;
      e.preventDefault();
      let h;
      try {
        [h] = await window.showOpenFilePicker({
          types: [
            {
              description: 'Primavera P6 XER file',
              accept: { 'application/octet-stream': ['.xer', '.XER', '.txt'] }
            }
          ],
          multiple: false,
          ...(XH[side] || XH.ab || XH.ap ? { startIn: XH[side] || XH.ab || XH.ap } : {})
        });
      } catch (err) {
        return;
      }
      XH[side] = h;
      if (side === 'ap' && state.same) XH.ab = h;
      await takeFile(side, await h.getFile());
    });
    $('#proj-' + side).addEventListener('change', e => {
      const s = state.src[side];
      if (!s) return;
      s.proj = e.target.value;
      preview(side);
    });
    $('#basis-' + side).addEventListener('change', e => {
      remBasis[side] = e.target.value;
      store.set('xerab-basis', remBasis);
      const s = state.src[side];
      if (s) {
        s.basis = e.target.value;
        preview(side);
      }
    });
    const box = $('#src-' + side);
    box.addEventListener('dragover', e => {
      if (side === 'ab' && state.same) return;
      e.preventDefault();
      box.classList.add('drop');
    });
    box.addEventListener('dragleave', e => {
      if (!box.contains(e.relatedTarget)) box.classList.remove('drop');
    });
    box.addEventListener('drop', e => {
      e.preventDefault();
      box.classList.remove('drop');
      if (side === 'ab' && state.same) return;
      const f = e.dataTransfer && e.dataTransfer.files[0];
      XH[side] = null;
      if (side === 'ap' && state.same) XH.ab = null;
      try {
        const it = e.dataTransfer.items && e.dataTransfer.items[0];
        if (it && typeof it.getAsFileSystemHandle === 'function')
          it.getAsFileSystemHandle()
            .then(h => {
              if (h && h.kind === 'file') {
                XH[side] = h;
                if (side === 'ap' && state.same) XH.ab = h;
              }
            })
            .catch(() => {});
      } catch (err) {}
      if (f) takeFile(side, f);
    });
  });
  /** Uses one file for both programmes (or not). */
  function setSame(on) {
    state.same = on;
    $('#same-ab').checked = on;
    $('#filelbl-ab').style.opacity = on ? 0.45 : 1;
    $('#file-ab').disabled = on;
  }
  $('#same-ab').addEventListener('change', e => {
    setSame(e.target.checked);
    if (state.same && state.src.ap) initSrc('ab', state.src.ap.data);
  });
  ['#opt-case', '#opt-wbsrows'].forEach(s =>
    $(s).addEventListener('change', () => {
      preview('ap');
      preview('ab');
    })
  );

  /** Opens the Load programmes page. */
  function openSetup() {
    if (state.example) {
      state.src = { ap: null, ab: null };
      setSame(false);
      fillCard('ap');
      fillCard('ab');
    }
    showPage('load');
  }
  $('#btnSetup').onclick = openSetup;
  $('#btnSetup2').onclick = openSetup;
  $('#btnCancel').onclick = () => showPage('gantt');
  /** Runs the comparison of the chosen programmes and shows the chart. */
  function runCompare(ap, ab) {
    const apR = extractXER(ap, state.opts.ci, state.opts.wbsrows),
      abR = extractXER(ab, state.opts.ci, state.opts.wbsrows);
    compare(apR, abR);
    return [apR, abR];
  }
  $('#btnCompare').onclick = () => {
    const msg = $('#setupMsg');
    msg.textContent = '';
    const single = $('#mode-single').checked;
    const ap = state.src.ap,
      ab = single ? (ap ? { ...ap } : null) : state.src.ab;
    if (single && !ap) {
      msg.textContent = 'Select an XER file.';
      return;
    }
    if (!ap || !ab) {
      msg.textContent = 'Select both an as-planned and an as-built XER file.';
      return;
    }
    state.single = single;
    if (!single && ap.data === ab.data && ap.proj === ab.proj && !state.sameOk) {
      state.sameOk = true;
      msg.textContent =
        'The same project is selected for both programmes. Press Compare programmes again to proceed regardless.';
      return;
    }
    state.sameOk = false;
    state.opts.ci = $('#opt-case').checked;
    state.opts.wbsrows = $('#opt-wbsrows').checked;
    state.opts.namematch = $('#opt-namematch').value;
    const [apR, abR] = runCompare(ap, ab);
    if (
      ![...apR.recs.values()].some(r => r.kind !== 'WBS') ||
      ![...abR.recs.values()].some(r => r.kind !== 'WBS')
    ) {
      msg.textContent = single
        ? 'No activities were found in the selected project.'
        : 'No activities were found in one of the selected projects.';
      return;
    }
    saveOpts();
    const pv = s => ({ fileName: s.fileName, version: s.data.version, exported: s.data.exported });
    state.prov = { ap: pv(ap), ab: pv(ab) };
    state.example = false;
    $('#exampleNote').hidden = true;
    showPage('gantt', true);
    render();
    if (!single && !state.rows.length) toast('No Activity IDs matched between the two programmes.');
    if ($('#opt-keeplast').checked) keepLast(ap, ab);
    else lastDB('delete').then(syncLastBtn);
  };

  /* ========================================================================================================
   * 36. RELOAD LAST PROGRAMMES
   * --------------------------------------------------------------------------------------------------------
   * Keeps the last two XER files and the choices made, in this browser’s IndexedDB only, for Reload last.
   * ====================================================================================================== */
  /** Reads or writes the last programmes kept in IndexedDB. */
  function lastDB(op, val) {
    return new Promise((res, rej) => {
      let rq;
      try {
        rq = indexedDB.open('apab-xer', 1);
      } catch (e) {
        rej(e);
        return;
      }
      rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
      rq.onerror = () => rej(rq.error);
      rq.onsuccess = () => {
        const db = rq.result,
          tx = db.transaction('kv', op === 'get' ? 'readonly' : 'readwrite'),
          st = tx.objectStore('kv');
        const r = op === 'get' ? st.get('last') : op === 'put' ? st.put(val, 'last') : st.delete('last');
        r.onsuccess = () => {
          res(r.result);
        };
        r.onerror = () => rej(r.error);
        tx.oncomplete = () => db.close();
      };
    });
  }
  /** Keeps the two XER files and choices for Reload last. */
  async function keepLast(ap, ab) {
    if (!ap.data.text || !ab.data.text) return;
    const one = s => ({
      fileName: s.fileName,
      proj: s.proj,
      basis: s.basis,
      lastMod: s.data.lastMod || null
    });
    const rec = {
      saved: Date.now(),
      same: ap.data === ab.data,
      ap: { ...one(ap), text: ap.data.text },
      ab: { ...one(ab), text: ap.data === ab.data ? null : ab.data.text },
      opts: { ci: state.opts.ci, wbsrows: state.opts.wbsrows, namematch: state.opts.namematch },
      single: !!state.single
    };
    try {
      await kvDB('put', 'xh', { ap: XH.ap, ab: XH.ab });
    } catch (e) {}
    try {
      await lastDB('put', rec);
      syncLastBtn();
    } catch (e) {
      toast('Could not keep a copy of these programmes in this browser (storage full or unavailable).');
    }
  }
  /** Enables the Reload last button when programmes are kept. */
  async function syncLastBtn() {
    const b = $('#btnLast');
    let r = null;
    try {
      r = await lastDB('get');
    } catch (e) {}
    b.disabled = !r;
    b.title = r
      ? `Reload ${r.ap.fileName}${r.single ? ' (single programme)' : r.same ? ' (both projects)' : ' and ' + r.ab.fileName}, as last ${r.single ? 'shown' : 'compared'} on ${new Date(r.saved).toLocaleString('en-AU', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' })}. This is the copy kept in this browser, not the file on disk: if a file has changed since, load it again.`
      : 'No programmes have been kept in this browser yet';
  }
  /** Reloads programmes from a kept or embedded record. */
  function loadRec(r) {
    try {
      const apD = loadXERText(r.ap.text, r.ap.fileName),
        abD = r.same ? apD : loadXERText(r.ab.text, r.ab.fileName);
      apD.text = r.ap.text;
      apD.lastMod = r.ap.lastMod;
      abD.text = r.same ? r.ap.text : r.ab.text;
      abD.lastMod = r.same ? r.ap.lastMod : r.ab.lastMod;
      const sa = { data: apD, fileName: r.ap.fileName, proj: r.ap.proj, basis: r.ap.basis },
        sb = { data: abD, fileName: r.ab.fileName, proj: r.ab.proj, basis: r.ab.basis };
      Object.assign(state.opts, r.opts);
      $('#opt-case').checked = state.opts.ci;
      $('#opt-wbsrows').checked = state.opts.wbsrows !== false;
      $('#opt-namematch').value = state.opts.namematch || 'off';
      setSetupMode(!!r.single);
      setSame(!r.single && !!r.same);
      state.src = r.single ? { ap: sa, ab: null } : { ap: sa, ab: sb };
      fillCard('ap');
      fillCard('ab');
      ['ap', 'ab'].forEach(sd => {
        if (!state.src[sd]) return;
        const sel = $('#proj-' + sd),
          bs = $('#basis-' + sd);
        if (sel) sel.value = state.src[sd].proj;
        if (bs) bs.value = state.src[sd].basis;
      });
      state.sameOk = true;
      $('#btnCompare').onclick();
      return !!state.res;
    } catch (e) {
      console.error(e);
      toast('The programmes could not be read. Load them again.');
      return false;
    }
  }
  $('#btnLast').onclick = async () => {
    let r = null;
    try {
      r = await lastDB('get');
    } catch (e) {}
    if (!r) {
      toast('No programmes have been kept in this browser.');
      syncLastBtn();
      return;
    }
    try {
      const x = await kvDB('get', 'xh');
      XH = { ap: (x && x.ap) || null, ab: (x && x.ab) || null };
    } catch (e) {
      XH = { ap: null, ab: null };
    }
    if (loadRec(r))
      toast(
        `Reloaded ${r.ap.fileName}${r.same || r.single ? '' : ' and ' + r.ab.fileName} (copy kept ${new Date(r.saved).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: '2-digit' })})`
      );
  };
  $('#opt-keeplast').checked = store.get('xerab-keeplast', true) !== false;
  $('#opt-keeplast').addEventListener('change', e => {
    store.set('xerab-keeplast', e.target.checked);
    if (!e.target.checked)
      lastDB('delete')
        .then(() => {
          syncLastBtn();
          toast('Stored copy removed from this browser');
        })
        .catch(() => {});
  });
  syncLastBtn();

  /* ========================================================================================================
   * 37. SAVED VIEWS
   * --------------------------------------------------------------------------------------------------------
   * A view holds the analysis set-up (options, matches, overrides, custom activities, windows and the like),
   * optionally with the XER files, and can be saved to and loaded from a file.
   * ====================================================================================================== */
  const VIEW_SKIP = new Set(['ci', 'wbsrows', 'namematch', 'pagew']);
  /** Identifies the programmes loaded (project codes, data dates, files) for views and work files. */
  function viewIdent() {
    const R = state.res;
    if (!R) return null;
    const one = sd => {
      const P = R[sd].proj || {};
      return {
        file: (state.prov && state.prov[sd] && state.prov[sd].fileName) || '',
        code: P.code || '',
        name: P.name || '',
        dataDate: R[sd].dd != null ? fD(R[sd].dd) : ''
      };
    };
    return { single: !!state.single, ap: one('ap'), ab: state.single ? null : one('ab') };
  }
  /**
   * Collects the analysis set-up (options, matches, overrides, custom activities, windows and the like) as a
   * saved view object.
   */
  function buildView(name, withFiles) {
    const A = x => (x ? [...x] : []);
    const j = {
      tool: 'As-Planned v As-Built (P6 XER)',
      type: 'view',
      version: 1,
      saved: new Date().toISOString(),
      name: name || '',
      programmes: viewIdent(),
      setup: { ci: state.opts.ci, wbsrows: state.opts.wbsrows, namematch: state.opts.namematch },
      page: state.page,
      opts: JSON.parse(JSON.stringify(state.opts)),
      fitLock: !!state.fitLock,
      sets: {
        collapsed: A(state.collapsed),
        wsel: A(state.wsel),
        focus: state.focus || null,
        sel: A(state.sel),
        excl: A(state.excl),
        dS: A(state.dS),
        dFoff: A(state.dFoff),
        curveExcl: A(state.curveExcl),
        curveLabSet: A(state.curveLabSet),
        curveForks: A(state.curveForks),
        cvMan: A(state.cvMan),
        cvDrawing: !!state.cvDrawing
      },
      colW: state.colW || {},
      colours: state.colours || {},
      preset: state.preset || '',
      rep: state.rep,
      manual: (state.manual || []).map(m => ({ ap: m.ap, ab: m.ab })),
      userLinks: (state.userLinks || []).map(u => ({
        side: u.side,
        f: u.f,
        t: u.t,
        type: u.type || 'FS',
        lag: +u.lag || 0,
        ...(u.note ? { note: u.note } : {})
      })),
      rel: [...REL.pos].map(([k, p]) => [k, Math.round(p.x), Math.round(p.y)]),
      ovr: state.ovr || {},
      custom: caClean(state.custom),
      cvCat: cvCatClean(state.cvCat),
      win: winClean(state.win),
      pd: pdClean(state.pd),
      labAdj: state.cvLabAdj || {},
      scroll: { top: $('#scroller').scrollTop, left: $('#scroller').scrollLeft }
    };
    delete j.opts.ci;
    delete j.opts.wbsrows;
    delete j.opts.namematch;
    delete j.opts.pagew;
    if (withFiles) {
      const S = state.src,
        one = s =>
          s && s.data && s.data.text
            ? {
                fileName: s.fileName,
                proj: s.proj,
                basis: s.basis,
                lastMod: s.data.lastMod || null,
                text: s.data.text
              }
            : null;
      const same = !state.single && S.ap && S.ab && S.ap.data === S.ab.data;
      j.files = { single: !!state.single, same, ap: one(S.ap), ab: state.single || same ? null : one(S.ab) };
    }
    return j;
  }
  /** Whether the XER text is available to embed in a view or work file. */
  function srcHasText() {
    const S = state.src;
    return (
      !!(
        S &&
        S.ap &&
        S.ap.data &&
        S.ap.data.text &&
        (state.single || (S.ab && S.ab.data && S.ab.data.text))
      ) && !state.example
    );
  }
  /** Differences between the programmes a view was saved for and those loaded. */
  function viewDiffs(j) {
    const P = j.programmes,
      N = viewIdent(),
      d = [];
    if (!P || !N) return d;
    if (!!P.single !== !!N.single)
      d.push(
        P.single
          ? 'The view is for a single programme; two programmes are loaded.'
          : 'The view is for a comparison; a single programme is loaded.'
      );
    for (const sd of ['ap', 'ab']) {
      const a = P[sd],
        b = N[sd];
      if (!a || !b) continue;
      const L = N.single ? 'Programme' : sd === 'ap' ? 'As-planned' : 'As-built';
      if (a.code !== b.code) d.push(`${L} project: view ${a.code || '(none)'}, loaded ${b.code || '(none)'}`);
      else if (a.dataDate !== b.dataDate)
        d.push(`${L} data date: view ${a.dataDate || '—'}, loaded ${b.dataDate || '—'}`);
    }
    return d;
  }
  /** Applies a saved view object to the analysis. */
  function applyView(j) {
    const S = j.sets || {},
      set = a => new Set(Array.isArray(a) ? a : []);
    if (Array.isArray(j.manual)) {
      state.manual = j.manual.map(m => ({ ap: m.ap, ab: m.ab }));
      saveManual();
    }
    if (Array.isArray(j.userLinks)) {
      state.userLinks = j.userLinks.map(u => ({ ...u }));
      saveUL();
    }
    if (j.ovr && typeof j.ovr === 'object') {
      state.ovr = JSON.parse(JSON.stringify(j.ovr));
      saveOvr();
    }
    if (j.labAdj && typeof j.labAdj === 'object') {
      state.cvLabAdj = JSON.parse(JSON.stringify(j.labAdj));
      saveCL();
    }
    if (Array.isArray(j.pd)) {
      state.pd = pdClean(j.pd);
      state.pdEdit = null;
      state.pdCur = 0;
      savePd();
    }
    if (Array.isArray(j.win)) {
      state.win = winClean(j.win);
      state.winEdit = null;
      saveWin();
    }
    if (j.cvCat && typeof j.cvCat === 'object') {
      state.cvCat = cvCatClean(j.cvCat);
      saveCC();
    }
    if (Array.isArray(j.custom)) {
      state.custom = caClean(j.custom);
      saveCA();
      state._mmdlFor = null;
    }
    if (j.opts) {
      for (const [k, v] of Object.entries(j.opts)) if (!VIEW_SKIP.has(k)) state.opts[k] = v;
    }
    if (state.mmEdit != null) mmEditEnd();
    recompare();
    Object.assign(state, {
      collapsed: set(S.collapsed),
      wsel: set(S.wsel),
      focus: S.focus || null,
      sel: set(S.sel),
      excl: set(S.excl),
      dS: set(S.dS),
      dFoff: set(S.dFoff),
      curveExcl: set(S.curveExcl),
      curveLabSet: set(S.curveLabSet),
      curveForks: set(S.curveForks),
      cvMan: Array.isArray(S.cvMan) ? S.cvMan.slice() : [],
      cvDrawing: S.cvDrawing != null ? !!S.cvDrawing : !(S.cvMan && S.cvMan.length)
    });
    if (j.colW) {
      state.colW = j.colW;
      saveColW();
    }
    if (j.colours) {
      state.colours = j.colours;
      state.preset = j.preset || '';
      saveColours();
    }
    if (j.rep) {
      state.rep = Object.assign({}, state.rep, j.rep);
      saveRep();
      syncRep();
    }
    if (Array.isArray(j.rel)) {
      REL.pos = new Map(
        j.rel.filter(x => Array.isArray(x) && x.length === 3).map(([k, x, y]) => [k, { x, y }])
      );
    }
    if (j.fitLock) {
      state.fitLock = true;
      state.fit = true;
    } else {
      state.fitLock = false;
      state.fit = false;
    }
    saveOpts();
    syncToolbar();
    if (typeof syncCols === 'function') syncCols();
    const pg = j.page && document.querySelector(`.page[data-page="${j.page}"]`) ? j.page : 'gantt';
    showPage('gantt', true);
    render();
    if (j.scroll) {
      const sc = $('#scroller');
      sc.scrollTop = +j.scroll.top || 0;
      sc.scrollLeft = +j.scroll.left || 0;
    }
    if (pg !== 'gantt') showPage(pg);
  }
  /** Shows the views dialog with given content. */
  function vDialog(html, onOk) {
    const d = $('#vDlg'),
      f = $('#vForm');
    f.innerHTML = html;
    f.onsubmit = e => {
      const v = e.submitter && e.submitter.value;
      if (v === 'ok') {
        e.preventDefault();
        d.close();
        onOk(f);
      }
    };
    d.showModal();
    const first = f.querySelector('input[type=text],button[value=ok]');
    if (first) first.focus();
  }
  const closeViews = menu($('#btnViews'), $('#viewsMenu'));
  $('#vSave').addEventListener('click', () => {
    closeViews();
    if (!state.res) {
      toast('Load programmes first.');
      return;
    }
    const can = srcHasText(),
      I = viewIdent(),
      nm = I ? (I.single ? I.ap.code : `${I.ap.code} v ${I.ab.code}`) : '';
    vDialog(
      `<h2>Save view</h2><p>Saves the display set-up for ${esc(nm || 'these programmes')} as a file: the page shown, filters, sort, columns, WBS tree, logic and critical path settings, the selection and export ticks, the start and finish delay ticks, delay curve settings, report sizing, colours, manual matches and added relationships.</p>
    <label>Name (optional)<input type="text" name="vname" maxlength="120" placeholder="e.g. Pavements delay, longest path to PC"></label>
    <label class="chk"><input type="checkbox" name="vfiles"${can ? '' : ' disabled'}> Include the programme files${can ? '' : ' (not available for the example programmes)'}</label>
    <p>With the files included, loading the view restores the programmes as well, in one step; the view file is then about the size of the XER files${state.src && state.src.ap && state.src.ap.data && state.src.ap.data.text ? ` (${Math.round((state.src.ap.data.text.length + (state.single || !state.src.ab || state.src.ab.data === state.src.ap.data ? 0 : state.src.ab.data.text.length)) / 1024)} KB)` : ''}.</p>
    <div class="vfoot"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="ok">Save view</button></div>`,
      f => {
        const name = f.vname.value.trim(),
          wf = !!(f.vfiles && f.vfiles.checked && can),
          j = buildView(name, wf),
          I = j.programmes || {};
        const slug = x =>
          String(x || '')
            .replace(/[^\w.-]+/g, '_')
            .replace(/^_+|_+$/g, '');
        const fn = `view-${slug(I.ap && I.ap.code) || 'ap'}${I.ab ? '-' + (slug(I.ab.code) || 'ab') : ''}${name ? '-' + slug(name).slice(0, 40) : ''}.json`;
        download(new Blob([JSON.stringify(j, null, wf ? 0 : 2)], { type: 'application/json' }), fn);
        toast(`View saved${wf ? ' with the programme files' : ''}`);
      }
    );
  });
  $('#vLoad').addEventListener('click', () => {
    closeViews();
    $('#vFile').value = '';
    $('#vFile').click();
  });
  $('#vFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    let j;
    try {
      j = JSON.parse(await f.text());
      if (!j || j.type !== 'view' || !j.opts) throw 0;
    } catch (err) {
      toast('That file is not a saved view.');
      return;
    }
    openViewJson(j, f.name);
  });

  /* ========================================================================================================
   * 38. WORK FILE
   * --------------------------------------------------------------------------------------------------------
   * The view, kept in a file of the analyst's choosing and rewritten after each change. Uses the File System
   * Access API (Chrome, Edge); the file's handle is kept in this browser so that it can be reopened.
   * ====================================================================================================== */
  const APP_VERSION = '86';
  var WF = { h: null, files: false, name: '', ident: '', sig: '', timer: null, at: null, st: '', msg: '' };
  /** Reads or writes a value in the work file IndexedDB store. */
  function kvDB(op, key, val) {
    return new Promise((res, rej) => {
      let rq;
      try {
        rq = indexedDB.open('apab-xer-wf', 1);
      } catch (e) {
        rej(e);
        return;
      }
      rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
      rq.onerror = () => rej(rq.error);
      rq.onsuccess = () => {
        const db = rq.result,
          tx = db.transaction('kv', op === 'get' ? 'readonly' : 'readwrite'),
          st = tx.objectStore('kv');
        const r = op === 'get' ? st.get(key) : op === 'put' ? st.put(val, key) : st.delete(key);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
        tx.oncomplete = () => db.close();
      };
    });
  }
  const wfCan = () => typeof window.showSaveFilePicker === 'function';
  /** Key identifying the programmes, used to offer the last work file. */
  function wfIdentKey() {
    const I = viewIdent();
    return I ? [I.single ? '1' : '2', I.ap.code, I.ab ? I.ab.code : ''].join('|') : '';
  }
  /** Reports that the browser cannot save to a work file. */
  function wfNoSupport(e) {
    toast(
      e && e.name === 'SecurityError'
        ? 'Files cannot be written from this page as it is displayed here. Open the tool from its HTML file in Chrome or Edge.'
        : 'This browser cannot write to a file on disk. Open the tool in Chrome or Edge, or use Save view.'
    );
  }
  /** Updates the work file chip in the top bar. */
  function wfChip() {
    const c = $('#wfChip'),
      on = !!WF.h;
    ['wfNow', 'wfStop'].forEach(id => {
      $('#' + id).hidden = !on;
    });
    if (!on) {
      const R = WF.rem,
        av = !!(R && R.h && state.res && !state.example && R.ident === wfIdentKey());
      c.hidden = !av;
      if (av) {
        c.className = 'tab tabbtn wfchip paused';
        c.textContent = `Reopen ${R.fn || 'work file'}`;
        c.title = `The work file for these programmes, ${R.fn || ''}, can be reopened: click to restore its manual matches, custom activities, overrides and settings and carry on saving to it.`;
      }
      return;
    }
    c.hidden = false;
    const t = WF.at ? WF.at.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' }) : '';
    c.className = 'tab tabbtn wfchip' + (WF.st === 'ok' || !WF.st ? '' : ' ' + WF.st);
    c.textContent =
      WF.st === 'paused'
        ? 'Work file: click to resume saving'
        : WF.st === 'err'
          ? 'Work file not saved'
          : WF.st === 'busy'
            ? 'Saving…'
            : t
              ? `Saved ${t}`
              : 'Work file linked';
    c.title = `Work file: ${WF.h.name}${WF.files ? ' (with the programme files)' : ''}.${WF.st === 'paused' ? ' ' + WF.msg : WF.st === 'err' ? ' ' + WF.msg + ' Click to try again.' : ' Changes are saved to it automatically.'}`;
    $('#wfNowS').textContent = WF.h.name;
  }
  /* the work file is named after the as-built programme (the programme, when only one is shown), and saved beside it where the browser knows its folder */
  function wfBaseFile() {
    const S = state.src;
    return state.single || !S.ab || state.same ? S.ap : S.ab;
  }
  /** Default work file name: the as-built XER’s name with .json. */
  function wfDefaultName() {
    const b = wfBaseFile(),
      n = b && b.fileName ? b.fileName : '';
    return n ? n.replace(/\.[^./\\]+$/, '') + '.json' : 'work-file.json';
  }
  /** Folder to start the work file save dialog in (beside the XER). */
  function wfStartIn() {
    return (state.single || state.same ? XH.ap : XH.ab) || XH.ab || XH.ap || null;
  }
  /** The work file content. */
  function wfBuild() {
    const j = buildView(WF.name, WF.files && srcHasText());
    j.workfile = true;
    return j;
  }
  /** Writes the work file. */
  async function wfWrite(force) {
    if (!WF.h || !state.res || state.example) return;
    if (wfIdentKey() !== WF.ident) {
      if (WF.st !== 'paused') {
        WF.st = 'paused';
        WF.msg =
          'Different programmes are loaded from those in the work file, so it is not being written to. Load its programmes, or open or start another work file.';
        wfChip();
      }
      return;
    }
    let j;
    try {
      j = wfBuild();
    } catch (e) {
      return;
    }
    const { saved, scroll, files, ...core } = j,
      sig = JSON.stringify(core);
    if (!force && sig === WF.sig && WF.st === 'ok') return;
    try {
      const pm = await WF.h.queryPermission({ mode: 'readwrite' });
      if (pm !== 'granted') {
        WF.st = 'paused';
        WF.msg = 'The browser needs permission to save to the file again.';
        wfChip();
        return;
      }
      WF.st = 'busy';
      wfChip();
      const w = await WF.h.createWritable();
      await w.write(JSON.stringify(j, null, WF.files ? 0 : 2));
      await w.close();
      WF.sig = sig;
      WF.at = new Date();
      WF.st = 'ok';
      WF.msg = '';
      wfChip();
    } catch (e) {
      console.error(e);
      WF.st = 'err';
      WF.msg = (e && e.message) || 'The file could not be written.';
      wfChip();
    }
  }
  /** Schedules a work file save and an undo capture after a change. */
  function wfSoon() {
    undoSoon();
    if (!WF.h) {
      if (WF.rem) wfChip();
      return;
    }
    clearTimeout(WF.timer);
    WF.timer = setTimeout(() => wfWrite(), 1200);
  }
  /** Links a file handle as the work file. */
  async function wfLinkHandle(h, o) {
    WF.h = h;
    WF.files = !!o.files;
    WF.name = o.name || '';
    WF.ident = wfIdentKey();
    WF.sig = '';
    WF.st = '';
    WF.at = null;
    WF.rem = { h, ident: WF.ident, fn: h.name };
    try {
      await kvDB('put', 'wf', { h, files: WF.files, name: WF.name, ident: WF.ident, fn: h.name });
    } catch (e) {}
    $('#wfReopen').hidden = true;
    wfChip();
    await wfWrite(true);
  }
  /** Resumes saving to the work file after the browser asks for permission again. */
  async function wfResume() {
    if (!WF.h) return;
    try {
      const p = await WF.h.requestPermission({ mode: 'readwrite' });
      if (p !== 'granted') {
        toast('Saving to the work file was not allowed.');
        return;
      }
    } catch (e) {
      toast('Saving to the work file was not allowed.');
      return;
    }
    if (wfIdentKey() !== WF.ident) {
      toast(
        'Different programmes are loaded from those in the work file. Load its programmes, or open or start another work file.'
      );
      return;
    }
    await wfWrite(true);
    if (WF.st === 'ok') toast('Saving to the work file resumed');
  }
  $('#wfChip').addEventListener('click', () => {
    if (!WF.h) {
      $('#wfReopen').click();
      return;
    }
    if (WF.st === 'paused' || WF.st === 'err') wfResume();
    else $('#btnViews').click();
  });
  $('#wfLink').addEventListener('click', () => {
    closeViews();
    if (!state.res || state.example) {
      toast('Load your programmes first.');
      return;
    }
    if (!wfCan()) {
      wfNoSupport();
      return;
    }
    const can = srcHasText(),
      I = viewIdent(),
      nm = I ? (I.single ? I.ap.code : `${I.ap.code} v ${I.ab.code}`) : '';
    vDialog(
      `<h2>Save to a work file</h2><p>The work file for ${esc(nm)} is named after the ${state.single ? '' : 'as-built '}programme, <b>${esc(wfDefaultName())}</b>, and ${wfStartIn() ? `the Save dialog opens in the folder that holds <b>${esc(wfBaseFile().fileName)}</b>, so that it sits beside it: press Save to accept` : `should be saved beside <b>${esc((wfBaseFile() || {}).fileName || 'the programme')}</b>: the browser was not told where that file is, so go to its folder in the Save dialog (choosing the XER file with the Choose XER file button, rather than dragging it in from some places, lets the dialog open there)`}. Everything a saved view holds (manual matches, custom activities, date overrides, added relationships, delay curve set-up and categories, filters, selections, colours and the other settings) is then written to it automatically a moment after each change, so that the analysis can be reopened in a later session or on another computer with <b>Views → Open work file</b>.</p>
    <label>Description (optional, kept in the file)<input type="text" name="wname" maxlength="120" value="${esc(WF.name || '')}" placeholder="e.g. Pavements delay analysis"></label>
    <label class="chk"><input type="checkbox" name="wfiles"${can ? ' checked' : ' disabled'}> Include the programme files${can ? '' : ' (not available)'}</label>
    <p class="mut">With the files included, opening the work file restores the programmes as well, in one step; the file is then about the size of the XER files and is rewritten in full after each change. Without them, load the programmes first and then open the work file.</p>
    <div class="vfoot"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="ok">Save…</button></div>`,
      async f => {
        const name = f.wname.value.trim(),
          wf = !!(f.wfiles && f.wfiles.checked && can),
          slug = x =>
            String(x || '')
              .replace(/[^\w.-]+/g, '_')
              .replace(/^_+|_+$/g, '');
        const fn = wfDefaultName(),
          at = wfStartIn();
        let h;
        try {
          h = await window.showSaveFilePicker({
            suggestedName: fn,
            types: [{ description: 'Work file (JSON)', accept: { 'application/json': ['.json'] } }],
            ...(at ? { startIn: at } : {})
          });
        } catch (e) {
          if (e && e.name === 'AbortError') return;
          wfNoSupport(e);
          return;
        }
        await wfLinkHandle(h, { files: wf, name });
        if (WF.st === 'ok') toast(`Saving to ${h.name}${wf ? ' (with the programme files)' : ''}`);
      }
    );
  });
  /** Opens a work file from a file handle and restores the analysis. */
  async function wfOpenHandle(h) {
    let j;
    try {
      const f = await h.getFile();
      j = JSON.parse(await f.text());
      if (!j || j.type !== 'view' || !j.opts) throw 0;
    } catch (e) {
      toast('That file is not a work file or saved view.');
      return;
    }
    openViewJson(j, h.name, () => {
      wfLinkHandle(h, { files: !!(j.files && j.files.ap), name: j.name || '' }).then(() => {
        if (WF.st === 'paused')
          toast('Opened. Click “Work file: click to resume saving” at the top to allow saving to it.');
      });
    });
  }
  $('#wfOpen').addEventListener('click', async () => {
    closeViews();
    if (typeof window.showOpenFilePicker !== 'function') {
      wfNoSupport();
      return;
    }
    const at = wfStartIn();
    let h;
    try {
      [h] = await window.showOpenFilePicker({
        types: [{ description: 'Work file or saved view (JSON)', accept: { 'application/json': ['.json'] } }],
        multiple: false,
        ...(at ? { startIn: at } : {})
      });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      wfNoSupport(e);
      return;
    }
    try {
      await h.requestPermission({ mode: 'readwrite' });
    } catch (e) {}
    wfOpenHandle(h);
  });
  $('#wfReopen').addEventListener('click', async () => {
    closeViews();
    let r = null;
    try {
      r = await kvDB('get', 'wf');
    } catch (e) {}
    if (!r || !r.h) {
      toast('No work file is remembered in this browser.');
      $('#wfReopen').hidden = true;
      return;
    }
    try {
      const p = await r.h.requestPermission({ mode: 'readwrite' });
      if (p !== 'granted') {
        toast('Access to the work file was not allowed.');
        return;
      }
    } catch (e) {
      toast('The work file could not be reached. Use Open work file instead.');
      return;
    }
    wfOpenHandle(r.h);
  });
  $('#wfNow').addEventListener('click', () => {
    closeViews();
    if (WF.st === 'paused' || WF.st === 'err') wfResume();
    else
      wfWrite(true).then(() => {
        if (WF.st === 'ok') toast(`Saved to ${WF.h.name}`);
      });
  });
  $('#wfStop').addEventListener('click', async () => {
    closeViews();
    if (!WF.h) return;
    const n = WF.h.name;
    await wfWrite();
    WF.h = null;
    WF.st = '';
    WF.rem = null;
    $('#wfReopen').hidden = true;
    try {
      await kvDB('delete', 'wf');
    } catch (e) {}
    wfChip();
    toast(`No longer saving to ${n}; the file is kept`);
  });
  (async () => {
    if (!wfCan()) return;
    try {
      const r = await kvDB('get', 'wf');
      if (r && r.h) {
        WF.rem = { h: r.h, ident: r.ident || '', fn: r.fn || r.h.name };
        $('#wfReopen').hidden = false;
        $('#wfReopenS').textContent = r.fn || r.h.name;
        wfChip();
      }
    } catch (e) {}
  })();

  /* ========================================================================================================
   * 39. UNDO AND REDO
   * --------------------------------------------------------------------------------------------------------
   * The analysis state (as a saved view holds it) is captured once changes settle; the last ten changes can
   * be undone.
   * ====================================================================================================== */
  var UNDO = { st: [], re: [], sig: null, snap: null, timer: null, busy: false, ident: '' };
  const UNDO_MAX = 10,
    UNDO_LAB = {
      manual: 'manual matching',
      userLinks: 'relationships',
      rel: 'relationship layout',
      ovr: 'date overrides',
      custom: 'custom activities',
      cvCat: 'delay curve categories',
      win: 'windows',
      pd: 'prospective delay',
      labAdj: 'label positions',
      opts: 'settings',
      sets: 'display selections',
      colW: 'column widths',
      colours: 'colours',
      rep: 'output settings',
      fitLock: 'chart fit'
    };
  /** Snapshot of the analysis state for undo, with its signature. */
  function undoCore() {
    const j = buildView('', false);
    const c = { ...j, saved: 0, scroll: 0, page: 0, name: 0, programmes: 0, sets: { ...j.sets, sel: 0 } };
    return { j, sig: JSON.stringify(c) };
  }
  /** Describes what changed between two undo snapshots. */
  function undoWhat(a, b) {
    const ks = Object.keys(UNDO_LAB).filter(
      k =>
        JSON.stringify(k === 'sets' ? { ...a[k], sel: 0 } : a[k]) !==
        JSON.stringify(k === 'sets' ? { ...b[k], sel: 0 } : b[k])
    );
    return ks.length
      ? ks
          .map(k => UNDO_LAB[k])
          .slice(0, 2)
          .join(' and ')
      : 'change';
  }
  /** Updates the Undo and Redo buttons and their tooltips. */
  function undoSync() {
    const u = $('#btnUndo'),
      r = $('#btnRedo');
    if (!u) return;
    const a = UNDO.st[UNDO.st.length - 1],
      b = UNDO.re[UNDO.re.length - 1];
    u.disabled = !a;
    u.title = a
      ? `Undo: ${a.what} (Ctrl+Z) · ${UNDO.st.length} of up to ${UNDO_MAX} changes can be undone`
      : 'Nothing to undo';
    r.disabled = !b;
    r.title = b ? `Redo: ${b.what} (Ctrl+Y)` : 'Nothing to redo';
  }
  /** Records an undo step if the analysis has changed. */
  function undoCapture() {
    clearTimeout(UNDO.timer);
    UNDO.timer = null;
    if (UNDO.busy || !state.res) return;
    const id = wfIdentKey();
    if (id !== UNDO.ident) {
      UNDO.ident = id;
      UNDO.st = [];
      UNDO.re = [];
      UNDO.sig = null;
    }
    let c;
    try {
      c = undoCore();
    } catch (e) {
      return;
    }
    if (UNDO.sig == null) {
      UNDO.sig = c.sig;
      UNDO.snap = c.j;
      undoSync();
      return;
    }
    if (c.sig === UNDO.sig) return;
    UNDO.st.push({ j: UNDO.snap, what: undoWhat(UNDO.snap, c.j) });
    if (UNDO.st.length > UNDO_MAX) UNDO.st.shift();
    UNDO.re = [];
    UNDO.sig = c.sig;
    UNDO.snap = c.j;
    undoSync();
  }
  /** Schedules an undo capture after a change. */
  function undoSoon() {
    if (!UNDO || UNDO.busy) return;
    clearTimeout(UNDO.timer);
    UNDO.timer = setTimeout(undoCapture, 600);
  }
  /** Restores an undo snapshot. */
  function undoApply(j) {
    UNDO.busy = true;
    const sc = $('#scroller'),
      t = sc.scrollTop,
      l = sc.scrollLeft,
      pg = state.page,
      sel = [...(state.sel || [])];
    try {
      const k = JSON.parse(JSON.stringify(j));
      k.page = pg;
      k.sets = { ...k.sets, sel };
      k.scroll = { top: t, left: l };
      applyView(k);
    } catch (e) {
      console.error(e);
    }
    if (state.page !== pg) showPage(pg, true);
    sc.scrollTop = t;
    sc.scrollLeft = l;
    setTimeout(() => {
      try {
        const c = undoCore();
        UNDO.sig = c.sig;
        UNDO.snap = c.j;
      } catch (e) {}
      UNDO.busy = false;
      undoSync();
    }, 0);
  }
  /** Undoes the last change. */
  function undo() {
    if (UNDO.timer) undoCapture();
    const e = UNDO.st.pop();
    if (!e) {
      toast('Nothing to undo');
      return;
    }
    UNDO.re.push({ j: UNDO.snap, what: e.what });
    undoApply(e.j);
    toast(`Undone: ${e.what}`);
    undoSync();
  }
  /** Redoes the last undone change. */
  function redo() {
    if (UNDO.timer) undoCapture();
    const e = UNDO.re.pop();
    if (!e) {
      toast('Nothing to redo');
      return;
    }
    UNDO.st.push({ j: UNDO.snap, what: e.what });
    undoApply(e.j);
    toast(`Redone: ${e.what}`);
    undoSync();
  }
  $('#btnUndo').addEventListener('click', undo);
  $('#btnRedo').addEventListener('click', redo);
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    const a = document.activeElement;
    if (a && (/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) || a.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (k === 'y' || e.shiftKey) redo();
    else undo();
  });
  /** Opens a view or work file’s JSON (loading embedded programmes if needed). */
  function openViewJson(j, fname, after) {
    const label = j.name ? `“${esc(j.name)}”` : esc(fname),
      when = j.saved
        ? new Date(j.saved).toLocaleString('en-AU', {
            day: '2-digit',
            month: 'short',
            year: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
          })
        : '';
    const go = () => {
      try {
        applyView(j);
        toast(`${j.workfile ? 'Work file' : 'View'} ${j.name ? '“' + j.name + '” ' : ''}applied`);
        if (after) after();
      } catch (err) {
        console.error(err);
        toast('The view could not be applied in full.');
      }
    };
    if (j.files && j.files.ap && j.files.ap.text) {
      vDialog(
        `<h2>Load view ${label}</h2><p>Saved ${esc(when)}. This view includes the programme files (${esc(j.files.ap.fileName)}${j.files.ab ? ' and ' + esc(j.files.ab.fileName) : ''}).</p>
      <div class="vfoot"><button class="btn" value="cancel">Cancel</button><button class="btn" value="ok" data-v="view">Apply to the loaded programmes</button><button class="btn primary" value="ok" data-v="files">Load the programmes and view</button></div>`,
        () => {}
      );
      const fm = $('#vForm');
      fm.onsubmit = ev => {
        const b = ev.submitter;
        if (!b || b.value !== 'ok') return;
        ev.preventDefault();
        $('#vDlg').close();
        if (b.dataset.v === 'files') {
          const F = j.files,
            r = { single: !!F.single, same: !!F.same, ap: F.ap, ab: F.ab || F.ap, opts: j.setup || {} };
          if (loadRec(r)) go();
        } else check();
      };
      return;
    }
    check();
    function check() {
      const D = viewDiffs(j);
      if (!state.res) {
        toast('Load the programmes first, then load the view.');
        return;
      }
      if (!D.length) {
        go();
        return;
      }
      vDialog(
        `<h2>Load view ${label}</h2><p>Saved ${esc(when)}. The view was saved for different programmes from those loaded:</p><ul>${D.map(x => `<li class="late">${esc(x)}</li>`).join('')}</ul><p>Settings will still apply, and activities are matched to the view by Activity ID; selections for activities that are not in the loaded programmes are ignored.</p>
      <div class="vfoot"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="ok">Apply anyway</button></div>`,
        go
      );
    }
  }

  /* ========================================================================================================
   * 40. TOOLBAR AND EVENT WIRING
   * --------------------------------------------------------------------------------------------------------
   * Display options (saved in browser storage), the toolbar controls and their events, column resizing, and
   * the Columns menu.
   * ====================================================================================================== */
  /** Applies the page width setting. */
  function applyPageW() {
    const r = document.documentElement.style;
    r.setProperty('--pagew', (+state.opts.pagew || 96) + '%');
    r.setProperty('--treew', Math.max(160, Math.min(700, +state.opts.treew || 280)) + 'px');
  }
  (function () {
    const h = document.getElementById('wtRz');
    if (!h) return;
    let d = null;
    const set = w => {
      state.opts.treew = Math.round(Math.max(160, Math.min(700, w)));
      applyPageW();
    };
    const done = () => {
      saveOpts();
      const sc = $('#scroller'),
        t = sc.scrollTop;
      render();
      sc.scrollTop = t;
    };
    h.addEventListener('pointerdown', e => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      d = { x: e.clientX, w: $('#wbsTree').getBoundingClientRect().width };
      h.classList.add('on');
    });
    h.addEventListener('pointermove', e => {
      if (d) set(d.w + e.clientX - d.x);
    });
    const end = () => {
      if (!d) return;
      d = null;
      h.classList.remove('on');
      done();
    };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
    h.addEventListener('dblclick', () => {
      set(280);
      done();
    });
    h.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      set((+state.opts.treew || 280) + (e.key === 'ArrowRight' ? 20 : -20));
      done();
    });
  })();
  /** Saves the display options. */
  function saveOpts() {
    const o = state.opts;
    store.set('xerab-opts', {
      aponly: !!o.aponly,
      band: o.band,
      basis: o.basis,
      sort: o.sort,
      cols: o.cols,
      group: o.group,
      ci: o.ci,
      wbsrows: o.wbsrows,
      dd: o.dd,
      namematch: o.namematch,
      abonly: o.abonly,
      crit: o.crit,
      critBy: o.critBy,
      critTf: o.critTf,
      curve: o.curve,
      curveLab: o.curveLab,
      curveSucc: o.curveSucc,
      curveShown: o.curveShown,
      curveAbo: o.curveAbo,
      forkView: o.forkView,
      curveHead: o.curveHead,
      wrap: o.wrap,
      strip: o.strip,
      first: o.first,
      qmode: o.qmode,
      tree: o.tree,
      indent: o.indent,
      pagew: o.pagew,
      treew: o.treew,
      logic: o.logic,
      logicScope: o.logicScope,
      trailOnly: o.trailOnly,
      namew: o.namew,
      lvlmode: o.lvlmode,
      mirror: !!o.mirror,
      mirSide: o.mirSide,
      mirW: o.mirW,
      mirCols: o.mirCols,
      mirSync: o.mirSync,
      cvCatView: o.cvCatView,
      cvCatMain: o.cvCatMain,
      winShow: o.winShow,
      winTblOpen: o.winTblOpen,
      pdShow: o.pdShow,
      cvLab: o.cvLab,
      cvHide: o.cvHide,
      cvX: o.cvX,
      cvY: o.cvY,
      cvPlotH: o.cvPlotH,
      cvSrc: o.cvSrc,
      cvWbsLvl: o.cvWbsLvl,
      cvWbsPar: o.cvWbsPar
    });
  }
  /** Sets the toolbar controls from the options. */
  function syncToolbar() {
    const o = state.opts;
    $('#opt-aponly').checked = !!o.aponly;
    $('#opt-sort').value = o.sort;
    $('#opt-filter').value = o.filter;
    $('#opt-thr').value = o.thr;
    $('#opt-basis').value = o.basis;
    $('#opt-band').value = o.band;
    $('#opt-group').checked = o.group;
    $('#opt-dd').checked = o.dd !== false;
    $('#opt-abonly').checked = !!o.abonly;
    $('#opt-crit').value = o.crit || 'off';
    $('#opt-critby').value = o.critBy || 'prog';
    $('#opt-crittf').value = +o.critTf || 0;
    $('#opt-crittf').hidden = o.critBy !== 'tf';
    $('#opt-critby').disabled = $('#opt-crittf').disabled = (o.crit || 'off') === 'off';
    $('#opt-curve').checked = !!o.curve;
    $('#cv-lab').value = o.curveLab || 'changes';
    $('#cv-succ').checked = !!o.curveSucc;
    $('#cv-shown').checked = !!o.curveShown;
    $('#cv-abo').checked = o.curveAbo !== false;
    $('#cv-head').value = o.curveHead || '';
    $('#opt-q').value = o.q;
    $('#opt-qid').value = o.qid || '';
    $('#opt-wrap').checked = o.wrap;
    $('#opt-strip').checked = o.strip;
    $('#opt-qmode').value = o.qmode || 'any';
    $('#opt-pagew').value = String(o.pagew || 96);
    applyPageW();
    $('#opt-indent').checked = o.indent !== false;
    $('#opt-first').value = o.first || 'id';
    $('#opt-logic').value = o.logic || 'ab';
    $('#opt-logicscope').value = o.logicScope || 'all';
    $('#opt-trailonly').checked = !!o.trailOnly;
    $('#opt-namew').value = String(o.namew);
    $('#opt-lvlmode').value = o.lvlmode;
    if ($('#cv-cat')) syncCatUI();
    if ($('#cv-win')) winSyncUI();
    if ($('#pdBtn')) pdSync();
    if ($('#cvLabF')) cvLabSync();
  }
  $('#opt-wrap').addEventListener('change', e => {
    state.opts.wrap = e.target.checked;
    saveOpts();
    render();
  });
  $('#opt-strip').addEventListener('change', e => {
    state.opts.strip = e.target.checked;
    saveOpts();
    render();
  });
  $('#opt-logic').addEventListener('change', e => {
    state.opts.logic = e.target.value;
    saveOpts();
    render();
  });
  $('#opt-logicscope').addEventListener('change', e => {
    state.opts.logicScope = e.target.value;
    saveOpts();
    render();
  });
  $('#opt-trailonly').addEventListener('change', e => {
    state.opts.trailOnly = e.target.checked;
    saveOpts();
    render();
  });
  $('#opt-crit').addEventListener('change', e => {
    state.opts.crit = e.target.value;
    if (e.target.value === 'off' && state.opts.filter === 'crit') state.opts.filter = 'all';
    saveOpts();
    syncToolbar();
    render();
  });
  $('#opt-critby').addEventListener('change', e => {
    state.opts.critBy = e.target.value;
    saveOpts();
    syncToolbar();
    render();
  });
  $('#opt-crittf').addEventListener('change', e => {
    const v = +e.target.value;
    state.opts.critTf = isFinite(v) ? v : 0;
    saveOpts();
    render();
  });
  $('#opt-curve').addEventListener('change', e => {
    state.opts.curve = e.target.checked;
    saveOpts();
    renderCurve();
  });
  $('#cv-lab').addEventListener('change', e => {
    if (e.target.value === 'custom' && state.opts.curveLab !== 'custom' && state.curve && state.curve.plot)
      state.curveLabSet = curveLabelKeys(state.curve);
    state.opts.curveLab = e.target.value;
    saveOpts();
    renderCurve();
  });
  $('#cv-succ').addEventListener('change', e => {
    state.opts.curveSucc = e.target.checked;
    saveOpts();
    renderCurve();
  });
  $('#cv-src').addEventListener('change', e => {
    state.opts.cvSrc = e.target.value;
    saveOpts();
    renderCurve();
  });
  $('#cv-wbslvl').addEventListener('change', e => {
    state.opts.cvWbsLvl = +e.target.value;
    saveOpts();
    renderCurve();
  });
  $('#cv-wbspar').addEventListener('change', e => {
    state.opts.cvWbsPar = e.target.value;
    saveOpts();
    renderCurve();
  });
  $('#cv-cat').addEventListener('change', e => {
    state.opts.cvCatView = e.target.value;
    saveOpts();
    cvCatChanged();
    if (e.target.value !== 'off' && !cvCats().length) cvCatOpen();
  });
  $('#cv-catmain').addEventListener('change', e => {
    state.opts.cvCatMain = e.target.checked;
    saveOpts();
    cvCatChanged();
  });
  $('#cvCatBtn').addEventListener('click', cvCatOpen);
  $('#cvCatDlg').addEventListener('click', e => {
    const b = e.target.closest('[data-cc]');
    if (!b) return;
    const C = state.cvCat || (state.cvCat = { cats: [], of: {} }),
      a = b.dataset.cc;
    if (a === 'close') {
      $('#cvCatDlg').close();
      return;
    }
    if (a === 'add') {
      let n = 1;
      while (C.cats.some(c => c.id === 'c' + n)) n++;
      const used = new Set(C.cats.map(c => c.col));
      C.cats.push({
        id: 'c' + n,
        name: 'Category ' + (C.cats.length + 1),
        col: CATCOLS.find(x => !used.has(x)) || CATCOLS[C.cats.length % CATCOLS.length]
      });
      cvCatRender();
      cvCatChanged();
      const ins = $('#cvCatBody').querySelectorAll('input[data-ccf=name]');
      const last = ins[ins.length - 1];
      if (last) {
        last.focus();
        last.select();
      }
      return;
    }
    if (a === 'del') {
      const c = C.cats.splice(+b.dataset.i, 1)[0];
      if (c)
        for (const k of Object.keys(C.of)) {
          const a = (Array.isArray(C.of[k]) ? C.of[k] : [C.of[k]]).filter(x => x !== c.id);
          if (a.length) C.of[k] = a;
          else delete C.of[k];
        }
      cvCatRender();
      cvCatChanged();
    }
  });
  $('#cvCatDlg').addEventListener('change', e => {
    const f = e.target.dataset.ccf;
    if (!f) return;
    const c = (state.cvCat.cats || [])[+e.target.dataset.i];
    if (!c) return;
    if (f === 'name') c.name = e.target.value.trim() || c.name;
    else c.col = e.target.value;
    cvCatChanged();
  });
  $('#cvCatDlg').addEventListener('input', e => {
    if (e.target.dataset.ccf === 'col') {
      const c = (state.cvCat.cats || [])[+e.target.dataset.i];
      if (c) {
        c.col = e.target.value;
        renderCurve();
      }
    }
  });
  $('#cv-shown').addEventListener('change', e => {
    state.opts.curveShown = e.target.checked;
    saveOpts();
    renderCurve();
  });
  $('#cv-abo').addEventListener('change', e => {
    state.opts.curveAbo = e.target.checked;
    saveOpts();
    renderCurve();
  });
  {
    let hT;
    $('#cv-head').addEventListener('input', e => {
      state.opts.curveHead = e.target.value;
      clearTimeout(hT);
      hT = setTimeout(() => {
        saveOpts();
        renderCurve();
      }, 300);
    });
  }
  $('#cvForks').addEventListener(
    'toggle',
    e => {
      if (e.target.tagName === 'DETAILS') state.cvForksOpen = e.target.open;
    },
    true
  );
  $('#cvForks').addEventListener('change', e => {
    if (e.target.matches('[data-fkview]')) {
      state.opts.forkView = e.target.value;
      saveOpts();
      renderCurve();
      return;
    }
    const k = e.target.dataset.fk;
    if (k == null) return;
    const F = state.curveForks || (state.curveForks = new Set());
    if (e.target.checked) F.add(k);
    else F.delete(k);
    renderCurve();
  });
  $('#cvForks').addEventListener('click', e => {
    const b = e.target.closest('[data-fkall]');
    if (!b) return;
    e.preventDefault();
    const cd = state.curve;
    if (!cd || !cd.forkCands) return;
    const F = (state.curveForks = new Set());
    for (const c of cd.forkCands)
      if (cd.forkView === 'all' || c.split)
        if (b.dataset.fkall === 'all' || (b.dataset.fkall === 'alt' && c.alt)) F.add(c.id);
    renderCurve();
  });
  $('#cvTable').addEventListener('change', e => {
    {
      const cc = e.target.dataset.cvcat;
      if (cc != null) {
        const C = state.cvCat || (state.cvCat = { cats: [], of: {} }),
          a = cvCatIds(cc).filter(x => x !== e.target.value);
        if (e.target.checked) a.push(e.target.value);
        const ord = cvCats()
          .map(x => x.id)
          .filter(x => a.includes(x));
        if (ord.length) C.of[cc] = ord;
        else delete C.of[cc];
        cvCatChanged();
        return;
      }
    }
    {
      const cd = state.curve,
        on = e.target.dataset.cvon,
        all = e.target.dataset.cvonall;
      if (cd && cd.manual && (on != null || all)) {
        const M = state.cvMan || (state.cvMan = []);
        if (on != null) {
          const i = M.indexOf(on);
          if (e.target.checked) {
            if (i < 0) {
              const X = new Map(cd.cands.map(p => [p.pk, p])),
                me = X.get(on),
                k = me ? cd.plot.findIndex(q => q.x > me.x || (q.x === me.x && q.sub > me.sub)) : -1;
              if (k < 0) M.push(on);
              else M.splice(M.indexOf(cd.plot[k].pk), 0, on);
            }
          } else if (i >= 0) M.splice(i, 1);
        } else {
          M.length = 0;
          if (e.target.checked)
            M.push(
              ...cd.cands
                .slice()
                .sort((a, b) => a.x - b.x || a.sub - b.sub)
                .map(p => p.pk)
            );
        }
        const sc = $('#cvTable .tbl'),
          t = sc ? sc.scrollTop : 0;
        renderCurve();
        const sc2 = $('#cvTable .tbl');
        if (sc2) sc2.scrollTop = t;
        return;
      }
    }
    const cd = state.curve;
    if (!cd || !cd.pts) return;
    const ex = state.curveExcl || (state.curveExcl = new Set());
    const lk = e.target.dataset.cvl,
      la = e.target.dataset.cvlaball;
    if (lk != null || la) {
      if (state.opts.curveLab !== 'custom') {
        state.curveLabSet = curveLabelKeys(cd);
        state.opts.curveLab = 'custom';
        $('#cv-lab').value = 'custom';
        saveOpts();
      }
      const L = state.curveLabSet || (state.curveLabSet = new Set());
      if (lk != null) {
        if (e.target.checked) L.add(lk);
        else L.delete(lk);
      } else {
        for (const p of cd.plot) {
          if (e.target.checked) L.add(p.pk);
          else L.delete(p.pk);
        }
        for (const a of cd.aboOn || []) {
          if (e.target.checked) L.add(a.key);
          else L.delete(a.key);
        }
      }
      const sc = $('#cvTable .tbl'),
        t = sc ? sc.scrollTop : 0;
      renderCurve();
      const sc2 = $('#cvTable .tbl');
      if (sc2) sc2.scrollTop = t;
      return;
    }
    const k = e.target.dataset.cvk,
      dk = e.target.dataset.dsk,
      da = e.target.dataset.dsall;
    if (dk != null || da) {
      if (dk != null) {
        const i = dk.lastIndexOf('|');
        dsToggle(dk.slice(0, i), dk.slice(i + 1), e.target.checked);
      } else {
        const R = curveRows(cd);
        for (const q of R) if (q[da + 'Av']) dsToggle(q.akey, da, e.target.checked);
        if (da === 'f')
          for (const a of cd.abo || []) {
            if (e.target.checked) ex.delete(a.key);
            else ex.add(a.key);
          }
      }
      const sc = $('#cvTable .tbl'),
        t = sc ? sc.scrollTop : 0;
      render();
      const sc2 = $('#cvTable .tbl');
      if (sc2) sc2.scrollTop = t;
      return;
    }
    if (k != null) {
      if (e.target.checked) ex.delete(k);
      else ex.add(k);
    } else return;
    const sc = $('#cvTable .tbl'),
      t = sc ? sc.scrollTop : 0;
    renderCurve();
    const sc2 = $('#cvTable .tbl');
    if (sc2) sc2.scrollTop = t;
  });
  $('#curveCard').addEventListener('click', async e => {
    const b = e.target.closest('[data-cv]');
    if (!b || b.disabled) return;
    const cd = state.curve;
    if (!cd || !cd.pts || !cd.pts.length) return;
    if (b.dataset.cv !== 'copy' && !cd.plot.length) return;
    const U = unit(),
      nm = BASEN() + '-delay-curve' + (state.rep.on ? `-${state.rep.w}mm` : '');
    try {
      if (b.dataset.cv === 'copy') {
        const rows = curveRows(cd);
        const LKc = curveLabelKeys(cd);
        copyText(
          [
            [
              'Plotted',
              'Labelled',
              '#',
              'Delay at',
              'Activity ID',
              'Activity name',
              'AP date',
              'AB date',
              `Delay (${U})`,
              `Change (${U})`,
              'Equal alternative',
              ...(cvCats().length ? ['Category'] : [])
            ].join('\t'),
            ...rows.map(r =>
              [
                r.on ? 'Yes' : 'No',
                r.on && LKc.has(r.key) ? 'Yes' : 'No',
                ...r.cells,
                ...(cvCats().length
                  ? [
                      cvCatObjs(r.key)
                        .map(c => c.name)
                        .join(' + ')
                    ]
                  : [])
              ].join('\t')
            ),
            ...(cd.abo || []).map(a =>
              [
                a.on ? 'Yes' : 'No',
                a.on && LKc.has(a.key) ? 'Yes' : 'No',
                '',
                'Finish',
                a.id,
                dispName(a.name || ''),
                '',
                fD(a.x) + (a.onlyStart ? ' (start)' : '') + (a.fc ? ' (fcst)' : ''),
                a.on && a.y != null
                  ? `${a.y} (as built only; ${a.how === 'held' ? 'held' : 'interpolated'})`
                  : 'as built only',
                '',
                ''
              ].join('\t')
            ),
            ...(cd.forks || []).flatMap(f =>
              f.pts.map(q =>
                [
                  f.split
                    ? `Split of ${f.pkg}: ${idOfKey(f.p)}`
                    : `Fork via ${idOfKey(f.p)} into ${idOfKey(f.at)}`,
                  LKc.has(q.r.key) ? 'Yes' : 'No',
                  '',
                  'Finish',
                  q.r.abId || q.r.id,
                  dispName(q.r.name),
                  fD(q.r.aF),
                  fD(q.x) + (q.fc ? ' (fcst)' : ''),
                  q.y,
                  '',
                  ''
                ].join('\t')
              )
            )
          ].join('\n'),
          'Delay curve table copied'
        );
        return;
      }
      const x = curveSvg(cd, state.rep.on);
      if (b.dataset.cv === 'svg') {
        await download(new Blob([x.svg], { type: 'image/svg+xml' }), nm + '.svg');
        return;
      }
      if (state.rep.on) {
        const c = await pageCanvas(x, Math.round((x.wMm / 25.4) * 300));
        const bl = await canvasBlob(c);
        await download(new Blob([withPhys(await bl.arrayBuffer(), 300)], { type: 'image/png' }), nm + '.png');
      } else {
        const c = await pageCanvas(x, x.w * 2);
        const bl = await canvasBlob(c);
        await download(bl, nm + '.png');
      }
    } catch (err) {
      toast('The delay curve could not be exported.');
    }
  });
  $('#opt-first').addEventListener('change', e => {
    state.opts.first = e.target.value;
    state.fit = true;
    saveOpts();
    render();
  });
  $('#opt-namew').addEventListener('change', e => {
    state.opts.namew = +e.target.value;
    delete state.colW.name;
    saveColW();
    saveOpts();
    render();
  });

  /* column resizing */
  (function () {
    const sc = $('#scroller');
    let drag = null;
    const guide = document.createElement('div');
    guide.className = 'rzguide';
    guide.hidden = true;
    sc.appendChild(guide);
    const place = x => {
      const r = sc.getBoundingClientRect();
      guide.style.left = x - r.left + sc.scrollLeft + 'px';
      guide.style.top = sc.scrollTop + 'px';
      guide.style.height = sc.clientHeight + 'px';
    };
    const commit = (k, w) => {
      state.colW[k] = Math.round(w);
      saveColW();
      render();
    };
    $('#grid').addEventListener('pointerdown', e => {
      const h = e.target.closest('.rz');
      if (!h) return;
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      const right = !!h.closest('.rcorner');
      drag = { h, k: h.dataset.k, x: e.clientX, w: +h.dataset.w, min: +h.dataset.min, right };
      h.classList.add('on');
      guide.hidden = false;
      place(e.clientX);
      tip.hidden = true;
    });
    $('#grid').addEventListener('pointermove', e => {
      if (!drag) return;
      const w = Math.max(drag.min, Math.min(900, drag.w + (e.clientX - drag.x)));
      place(drag.x + (w - drag.w));
      drag.nw = w;
    });
    const end = e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      guide.hidden = true;
      d.h.classList.remove('on');
      if (d.nw != null && Math.round(d.nw) !== Math.round(d.w)) commit(d.k, d.nw);
    };
    $('#grid').addEventListener('pointerup', end);
    $('#grid').addEventListener('pointercancel', end);
    $('#grid').addEventListener('dblclick', e => {
      const h = e.target.closest('.rz');
      if (!h) return;
      delete state.colW[h.dataset.k];
      saveColW();
      render();
    });
    $('#grid').addEventListener('keydown', e => {
      const h = e.target.closest('.rz');
      if (!h || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      const k = h.dataset.k;
      commit(k, Math.max(+h.dataset.min, Math.min(900, +h.dataset.w + (e.key === 'ArrowRight' ? 10 : -10))));
      const n = $('#grid').querySelector(`.rz[data-k="${k}"]`);
      n && n.focus();
    });
  })();
  $('#opt-kind').addEventListener('change', e => {
    state.opts.kind = e.target.value;
    render();
  });
  $('#opt-lvl').addEventListener('change', e => {
    state.opts.lvl = +e.target.value;
    render();
  });
  $('#opt-lvlmode').addEventListener('change', e => {
    state.opts.lvlmode = e.target.value;
    saveOpts();
    render();
  });
  syncToolbar();
  let qT;
  $('#opt-qmode').addEventListener('change', e => {
    state.opts.qmode = e.target.value;
    saveOpts();
    if (state.opts.q) render();
  });
  $('#opt-indent').addEventListener('change', e => {
    state.opts.indent = e.target.checked;
    saveOpts();
    render();
  });
  $('#btnTree').addEventListener('click', () => {
    state.opts.tree = state.opts.tree === false;
    saveOpts();
    render();
  });
  $('#wtExpand').addEventListener('click', () => setCollapsed(new Set()));
  $('#wtCollapse').addEventListener('click', () => {
    if (state.tree) setCollapsed(new Set(state.tree.roots.filter(nodeHasKids).map(n => n.path)));
  });
  $('#wtLevel').addEventListener('change', e => {
    state.opts.wtL = +e.target.value || 0;
    state.fit = !!state.spanShown;
    const sc = $('#scroller'),
      t = sc.scrollTop;
    render();
    sc.scrollTop = t;
  });
  $('#wtActs').addEventListener('change', e => {
    state.opts.acts = e.target.checked;
    state.fit = !!state.spanShown;
    const sc = $('#scroller'),
      t = sc.scrollTop;
    render();
    sc.scrollTop = t;
  });
  /** Paths of a WBS node and all the nodes under it. */
  function subtree(n, out = []) {
    out.push(n.path);
    n.children.forEach(c => subtree(c, out));
    return out;
  }
  $('#wbsTree').addEventListener('change', e => {
    const cb = e.target.closest('[data-wt-cb]');
    if (!cb || !state.tree) return;
    const n = state.tree.nodes.get(cb.dataset.wtCb);
    if (!n) return;
    const W = new Set(state.wsel),
      paths = subtree(n),
      all = paths.every(p => W.has(p));
    if (all) paths.forEach(p => W.delete(p));
    else paths.forEach(p => W.add(p));
    state.wsel = W;
    state.fit = !!state.spanShown;
    const sc = $('#scroller'),
      t = sc.scrollTop;
    render();
    sc.scrollTop = t;
  });
  $('#wbsTree').addEventListener('click', e => {
    const t = e.target.closest('[data-wt-tw]');
    if (t) {
      if (!t.classList.contains('leaf')) toggleNode(t.dataset.wtTw);
      return;
    }
    const f = e.target.closest('[data-wt-f]');
    if (f) {
      const p = f.dataset.wtF;
      state.focus = state.focus === p ? null : p;
      state.fit = !!state.spanShown;
      render();
      return;
    }
    if (e.target.id === 'wtClear') {
      state.focus = null;
      state.wsel = new Set();
      state.fit = !!state.spanShown;
      render();
    }
  });
  $('#opt-q').addEventListener('input', e => {
    clearTimeout(qT);
    qT = setTimeout(() => {
      state.opts.q = e.target.value.trim();
      render();
    }, 150);
  });
  {
    let qiT;
    $('#opt-qid').addEventListener('input', e => {
      clearTimeout(qiT);
      qiT = setTimeout(() => {
        state.opts.qid = e.target.value.trim();
        render();
      }, 150);
    });
  }
  $('#opt-sort').addEventListener('change', e => {
    state.opts.sort = e.target.value;
    saveOpts();
    render();
  });
  $('#opt-filter').addEventListener('change', e => {
    state.opts.filter = e.target.value;
    render();
  });
  $('#opt-thr').addEventListener('change', e => {
    state.opts.thr = Math.max(0, +e.target.value || 0);
    render();
  });
  $('#opt-basis').addEventListener('change', e => {
    state.opts.basis = e.target.value;
    saveOpts();
    render();
  });
  var COLNAMES = {
    aS: 'AP start',
    aF: 'AP finish',
    bS: 'AB start',
    bF: 'AB finish',
    apDur: 'AP dur',
    abDur: 'AB dur',
    dS: 'Δ start',
    dF: 'Δ finish',
    dD: 'Δ dur'
  };
  var COLORDER = ['aS', 'aF', 'bS', 'bF', 'apDur', 'abDur', 'dS', 'dF', 'dD'];
  /** Updates the Columns menu from the columns shown. */
  function syncCols() {
    const on = new Set(state.opts.cols);
    document.querySelectorAll('#colsMenu input[data-col]').forEach(cb => {
      cb.checked = on.has(cb.dataset.col);
    });
    const sel = COLORDER.filter(k => on.has(k));
    const CN = k =>
      state.single ? { bS: 'Start', bF: 'Finish', abDur: 'Duration' }[k] || COLNAMES[k] : COLNAMES[k];
    const sum = !sel.length
      ? 'None'
      : sel.length === COLORDER.length
        ? 'All columns'
        : sel.length <= 2
          ? sel.map(CN).join(', ')
          : sel.length + ' columns';
    $('#colsSummary').textContent = sum;
    $('#btnCols').title = sel.length ? sel.map(CN).join(', ') : 'No optional columns shown';
  }
  /** Sets the columns shown and redraws. */
  function setCols(next) {
    state.opts.cols = COLORDER.filter(k => next.has(k));
    syncCols();
    state.fit = true;
    saveOpts();
    render();
  }
  document.querySelectorAll('#colsMenu input[data-col]').forEach(cb =>
    cb.addEventListener('change', () => {
      const on = new Set(state.opts.cols);
      cb.checked ? on.add(cb.dataset.col) : on.delete(cb.dataset.col);
      setCols(on);
    })
  );
  document.querySelectorAll('#colsMenu .lnk').forEach(b =>
    b.addEventListener('click', () => {
      const on = new Set(state.opts.cols),
        keys = (b.dataset.grp === 'L' ? LCOLS : RCOLS).map(c => c.k);
      keys.forEach(k => (b.dataset.v === '1' ? on.add(k) : on.delete(k)));
      setCols(on);
    })
  );
  menu($('#btnCols'), $('#colsMenu'));
  $('#btnRzReset').addEventListener('click', () => {
    state.colW = {};
    saveColW();
    state.fit = true;
    render();
    toast('Column widths reset');
  });
  syncCols();
  $('#opt-group').addEventListener('change', e => {
    state.opts.group = e.target.checked;
    saveOpts();
    render();
  });
  $('#opt-dd').addEventListener('change', e => {
    state.opts.dd = e.target.checked;
    saveOpts();
    render();
  });
  $('#opt-aponly').addEventListener('change', e => {
    state.opts.aponly = e.target.checked;
    syncRows();
    if (!e.target.checked && state.opts.filter === 'aponly') state.opts.filter = 'all';
    saveOpts();
    fillLvl();
    fillKind();
    syncToolbar();
    render();
  });
  $('#opt-abonly').addEventListener('change', e => {
    state.opts.abonly = e.target.checked;
    syncRows();
    if (!e.target.checked && state.opts.filter === 'abonly') state.opts.filter = 'all';
    saveOpts();
    fillLvl();
    fillKind();
    syncToolbar();
    render();
  });
  let zT;
  $('#opt-zoom').addEventListener('input', e => {
    const sc = $('#scroller'),
      lw = state.exp ? state.exp.lw : 0,
      old = state.opts.ppd;
    const centre = (sc.scrollLeft + (sc.clientWidth - lw) / 2) / old;
    state.opts.ppd = ppdFromSlider(+e.target.value);
    state.targetW = null;
    state.autoShown = false;
    state.fitLock = false;
    cancelAnimationFrame(zT);
    zT = requestAnimationFrame(() => {
      render();
      sc.scrollLeft = Math.max(0, centre * state.opts.ppd - (sc.clientWidth - lw) / 2);
    });
  });
  /** Updates the Fit to rows shown button. */
  function syncFitBtn() {
    const b = $('#btnFitShown'),
      on = !!state.spanShown;
    b.setAttribute('aria-pressed', on);
    b.classList.toggle('on', on);
  }
  $('#btnFit').onclick = () => {
    state.spanShown = false;
    state.autoShown = false;
    state.fitLock = true;
    syncFitBtn();
    state.fit = true;
    render();
    $('#scroller').scrollLeft = 0;
  };
  $('#btnFitShown').onclick = () => {
    state.spanShown = true;
    state.autoShown = true;
    state.fitLock = false;
    state.targetW = null;
    syncFitBtn();
    state.fit = true;
    render();
    $('#scroller').scrollLeft = 0;
  };
  $('#opt-width').addEventListener('change', e => {
    const v = Math.round(+e.target.value);
    if (!(v >= 200)) {
      e.target.value = state.exp ? state.exp.W : '';
      toast('Enter a width of at least 200 pixels.');
      return;
    }
    state.targetW = Math.min(20000, v);
    state.autoShown = false;
    state.fitLock = false;
    render();
  });
  $('#opt-width').addEventListener('keydown', e => {
    if (e.key === 'Enter') e.target.blur();
  });

  /* ========================================================================================================
   * 41. EXAMPLE PROGRAMMES
   * --------------------------------------------------------------------------------------------------------
   * The illustrative example programmes loaded at start-up.
   * ====================================================================================================== */
  /** Writes XER text from tables (for the example programmes). */
  function xerText(tables, hdrDate) {
    const L = [
      `ERMHDR\t19.12\t${hdrDate}\tProject\tadmin\tExample User\tdbxDatabaseNoName\tProject Management\tAUD`
    ];
    for (const [name, rows] of tables) {
      const f = Object.keys(rows[0] || {});
      L.push('%T\t' + name, '%F\t' + f.join('\t'));
      for (const r of rows) L.push('%R\t' + f.map(k => (r[k] == null ? '' : String(r[k]))).join('\t'));
    }
    L.push('%E');
    return L.join('\r\n');
  }
  /** Builds the illustrative example programme for one side. */
  function exampleXER(side) {
    const base = Math.round(Date.UTC(2025, 1, 3) / 864e5);
    const iso = (d, t) => {
      if (d == null) return '';
      const [y, m, dd] = ymd(d);
      return `${y}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')} ${t}`;
    };
    const hol = [
      [2025, 3, 10],
      [2025, 4, 18],
      [2025, 4, 21],
      [2025, 4, 25],
      [2025, 6, 9]
    ].map(([y, m, d]) => Math.round(Date.UTC(y, m - 1, d) / 864e5));
    const cd = days =>
      '(0||CalendarData()(\x7f\x7f  (0||DaysOfWeek()(\x7f\x7f' +
      [1, 2, 3, 4, 5, 6, 7]
        .map(d =>
          days.includes(d)
            ? `    (0||${d}()(\x7f\x7f      (0||0(s|07:00|f|15:00)())))\x7f\x7f`
            : `    (0||${d}()())\x7f\x7f`
        )
        .join('') +
      '  ))\x7f\x7f  (0||VIEW(ShowTotal|Y)())\x7f\x7f  (0||Exceptions()(\x7f\x7f' +
      hol.map((h, i) => `    (0||${i}(d|${h + 25569})())\x7f\x7f`).join('') +
      '  ))))';
    const pid = side === 'ap' ? '101' : '202',
      code = side === 'ap' ? 'EX-RD-BL01' : 'EX-RD-U08',
      dd = side === 'ap' ? base : base + 158;
    const cals = [
      {
        clndr_id: '11',
        default_flag: 'Y',
        clndr_name: 'Standard 5 Day (VIC holidays)',
        proj_id: '',
        base_clndr_id: '',
        clndr_type: 'CA_Base',
        day_hr_cnt: 8,
        week_hr_cnt: 40,
        clndr_data: cd([2, 3, 4, 5, 6])
      },
      {
        clndr_id: '12',
        default_flag: 'N',
        clndr_name: '6 Day Earthworks (VIC holidays)',
        proj_id: '',
        base_clndr_id: '',
        clndr_type: 'CA_Base',
        day_hr_cnt: 8,
        week_hr_cnt: 48,
        clndr_data: cd([2, 3, 4, 5, 6, 7])
      }
    ];
    const W = [
      ['ROOT', '', `Example Road Upgrade — Stage 2`, null],
      ['SE', 'SE', 'Site Establishment', 'ROOT'],
      ['SE.MOB', 'MOB', 'Mobilisation', 'SE'],
      ['SE.ENV', 'ENV', 'Survey and environmental controls', 'SE'],
      ['EW', 'EW', 'Earthworks', 'ROOT'],
      ['EW.CUT', 'CUT', 'Clearing and cut', 'EW'],
      ['EW.FILL', 'FILL', 'Fill and subgrade', 'EW'],
      ['DR', 'DR', 'Drainage', 'ROOT'],
      ['DR.CUL', 'CUL', 'Culverts', 'DR'],
      ['DR.SUB', 'SUB', 'Subsoil drainage', 'DR'],
      ['PV', 'PV', 'Pavements', 'ROOT'],
      ['PV.LAY', 'LAY', 'Pavement layers', 'PV'],
      ['PV.FIN', 'FIN', 'Line marking, signage and barriers', 'PV'],
      ['CO', 'CO', 'Completion', 'ROOT']
    ];
    const wid = k => String(W.findIndex(w => w[0] === k) + 1 + (side === 'ap' ? 1000 : 2000));
    const wbs = W.map((w, i) => ({
      wbs_id: wid(w[0]),
      proj_id: pid,
      obs_id: '1',
      seq_num: i * 10,
      proj_node_flag: w[3] ? 'N' : 'Y',
      status_code: 'WS_Open',
      wbs_short_name: w[0] === 'ROOT' ? code : w[1],
      wbs_name: w[2],
      parent_wbs_id: w[3] ? wid(w[3]) : ''
    }));
    // [id, name, wbs, AP start, AP dur ('S' start / 'F' finish milestone), AB start, AB dur, AB state]
    const A = [
      ['A1000', 'Possession of site', 'SE.MOB', 0, 'S', 0, 'S'],
      ['A1010', 'Site establishment and compound', 'SE.MOB', 0, 10, 0, 10],
      ['A1020', 'Survey set-out and service location', 'SE.ENV', 7, 8, 9, 11],
      ['A1030', 'Erosion and sediment controls', 'SE.ENV', 10, 5, 9, 4],
      ['A2000', 'Clear and grub', 'EW.CUT', 15, 10, 19, 13],
      ['A2010', 'Topsoil strip and stockpile', 'EW.CUT', 22, 12, 28, 18],
      ['A2020', 'Bulk excavation, cut to fill', 'EW.CUT', 32, 35, 44, 52],
      ['A2040', 'Embankment construction and compaction', 'EW.FILL', 50, 40, 66, 48],
      ['A2050', 'Subgrade proof roll and testing', 'EW.FILL', 88, 6, 112, 9],
      ['A3000', 'Culvert excavation and bedding', 'DR.CUL', 40, 12, 50, 14],
      ['A3010', 'Precast box culvert installation', 'DR.CUL', 52, 10, 64, 8],
      ['A3020', 'Culvert backfill and headwalls', 'DR.CUL', 62, 14, 72, 20],
      ['A3030', 'Subsoil drainage', 'DR.SUB', 94, 10, 118, 10],
      ['A4000', 'Subbase placement', 'PV.LAY', 100, 14, 126, 16],
      ['A4010', 'Base course and primer seal', 'PV.LAY', 114, 12, 140, 11],
      ['A4020', 'Line marking and signage', 'PV.FIN', 126, 5, 150, 14, 'active'],
      ['A4030', 'Safety barrier installation', 'PV.FIN', 128, 6, 160, 5, 'ns'],
      ['A5000', 'Landscaping and rehabilitation', 'CO', 120, 18, 138, 15],
      ['A5010', 'Defects inspection', 'CO', 138, 3, 152, 4],
      ['A5020', 'Practical completion', 'CO', 141, 'F', 156, 'F']
    ];
    if (side === 'ab')
      A.splice(7, 0, ['A2035', 'Rock breaking, unforeseen ground conditions', 'EW.CUT', null, null, 58, 24]);
    const PRED = {
      A1010: 'A1000',
      A1020: 'A1010:SS:7',
      A1030: 'A1020:SS:3',
      A2000: 'A1030',
      A2010: 'A2000:SS:5',
      A2020: 'A2010:SS:7',
      A2040: 'A2020:SS:14',
      A2050: 'A2040',
      A3000: 'A2020:SS:5',
      A3010: 'A3000',
      A3020: 'A3010',
      A3030: 'A2050',
      A4000: 'A3030',
      A4010: 'A4000',
      A4020: 'A4010',
      A4030: 'A4010',
      A5000: 'A4000:SS:6',
      A5010: 'A5000,A4010',
      A5020: 'A5010'
    };
    if (side === 'ab') {
      PRED.A2035 = 'A2020:SS:10';
      PRED.A2040 = 'A2035';
    }
    const tasks = [],
      tid = id => String((side === 'ap' ? 5000 : 7000) + A.findIndex(a => a[0] === id));
    for (const [id, name, w, s, d, bs, bd, stt] of A) {
      if (side === 'ap' && s == null) continue;
      const ty = d === 'S' ? 'TT_Mile' : d === 'F' ? 'TT_FinMile' : 'TT_Task',
        cal = w.startsWith('EW') ? '12' : '11';
      const fin = (st, du) => (du === 'S' || du === 'F' ? st : st + du - 1),
        dn = du => (du === 'S' || du === 'F' ? 0 : du * 8);
      const CRIT = [
        'A1000',
        'A1010',
        'A1020',
        'A2000',
        'A2010',
        'A2020',
        'A2040',
        'A2050',
        'A3030',
        'A4000',
        'A4010',
        'A5010',
        'A5020'
      ];
      const t = {
        task_id: tid(id),
        proj_id: pid,
        wbs_id: wid(w),
        clndr_id: cal,
        phys_complete_pct: 0,
        driving_path_flag: 'N',
        task_type: ty,
        status_code: 'TK_NotStart',
        task_code: side === 'ab' && id === 'A3030' ? 'A3035' : id,
        task_name: name,
        total_float_hr_cnt: '',
        target_drtn_hr_cnt: dn(d ?? bd),
        remain_drtn_hr_cnt: 0,
        act_start_date: '',
        act_end_date: '',
        restart_date: '',
        reend_date: '',
        target_start_date: '',
        target_end_date: '',
        early_start_date: '',
        early_end_date: '',
        late_start_date: '',
        late_end_date: ''
      };
      if (side === 'ap') {
        const S = base + s,
          F = base + fin(s, d);
        Object.assign(t, {
          target_start_date: iso(S, '07:00'),
          target_end_date: iso(F, '15:00'),
          early_start_date: iso(S, '07:00'),
          early_end_date: iso(F, '15:00'),
          restart_date: iso(S, '07:00'),
          reend_date: iso(F, '15:00'),
          late_start_date: iso(S + 4, '07:00'),
          late_end_date: iso(F + 4, '15:00'),
          total_float_hr_cnt: CRIT.includes(id) ? 0 : 32,
          remain_drtn_hr_cnt: dn(d),
          driving_path_flag: CRIT.includes(id) ? 'Y' : 'N'
        });
      } else {
        const S = base + bs,
          F = base + fin(bs, bd);
        Object.assign(t, {
          target_start_date: iso(s != null ? base + s : S, '07:00'),
          target_end_date: iso(s != null ? base + fin(s, d) : F, '15:00')
        });
        if (stt === 'active')
          Object.assign(t, {
            status_code: 'TK_Active',
            act_start_date: iso(S, '07:00'),
            early_start_date: iso(dd, '07:00'),
            early_end_date: iso(F, '15:00'),
            restart_date: iso(dd, '07:00'),
            reend_date: iso(F, '15:00'),
            remain_drtn_hr_cnt: 40,
            total_float_hr_cnt: 0,
            driving_path_flag: 'Y',
            phys_complete_pct: 60
          });
        else if (stt === 'ns')
          Object.assign(t, {
            early_start_date: iso(S, '07:00'),
            early_end_date: iso(F, '15:00'),
            restart_date: iso(S, '07:00'),
            reend_date: iso(F, '15:00'),
            late_start_date: iso(S + 3, '07:00'),
            late_end_date: iso(F + 3, '15:00'),
            remain_drtn_hr_cnt: dn(bd),
            total_float_hr_cnt: 24
          });
        else
          Object.assign(t, {
            status_code: 'TK_Complete',
            phys_complete_pct: 100,
            act_start_date: ty === 'TT_FinMile' ? '' : iso(S, '07:00'),
            act_end_date: ty === 'TT_Mile' ? '' : iso(F, '15:00')
          });
      }
      tasks.push(t);
    }
    const preds = [];
    let n = 0;
    for (const [id, pp] of Object.entries(PRED)) {
      if (!tasks.some(t => t.task_id === tid(id))) continue;
      for (const e of pp.split(',')) {
        const [p, ty, lag] = e.split(':');
        preds.push({
          task_pred_id: String(9000 + n++),
          task_id: tid(id),
          pred_task_id: tid(p),
          proj_id: pid,
          pred_proj_id: pid,
          pred_type: 'PR_' + (ty || 'FS'),
          lag_hr_cnt: (+lag || 0) * 8
        });
      }
    }
    const proj = [
      {
        proj_id: pid,
        proj_short_name: code,
        clndr_id: '11',
        plan_start_date: iso(base, '07:00'),
        last_recalc_date: iso(dd, '00:00'),
        scd_end_date: '',
        critical_path_type: 'CT_TotFloat',
        critical_drtn_hr_cnt: 0
      }
    ];
    const so = [
      { schedoptions_id: pid, proj_id: pid, sched_calendar_on_relationship_lag: 'rcal_Predecessor' }
    ];
    return xerText(
      [
        ['CALENDAR', cals],
        ['PROJECT', proj],
        ['SCHEDOPTIONS', so],
        ['PROJWBS', wbs],
        ['TASK', tasks],
        ['TASKPRED', preds]
      ],
      iso(side === 'ap' ? base - 3 : base + 158, '').trim()
    );
  }
  /** Loads the illustrative example programmes. */
  function loadExample() {
    const ap = loadXERText(exampleXER('ap'), 'EX-RD-BL01 (illustrative).xer'),
      ab = loadXERText(exampleXER('ab'), 'EX-RD-U08 (illustrative).xer');
    setSame(false);
    const sa = { data: ap, fileName: ap.fileName, proj: ap.projs[0].id, basis: 'cur' },
      sb = { data: ab, fileName: ab.fileName, proj: ab.projs[0].id, basis: remBasis.ab };
    state.opts.ci = true;
    state.opts.wbsrows = true;
    runCompare(sa, sb);
    state.src = { ap: sa, ab: sb };
    fillCard('ap');
    fillCard('ab');
    state.prov = {
      ap: { fileName: ap.fileName, version: ap.version, exported: ap.exported },
      ab: { fileName: ab.fileName, version: ab.version, exported: ab.exported }
    };
    state.example = true;
    state.single = false;
    setSetupMode(false);
    $('#exampleNote').hidden = false;
    if (state.page === 'load') showPage('gantt', true);
    render();
  }
  $('#btnExample').onclick = () => {
    showPage('gantt', true);
    loadExample();
    $('#scroller').scrollLeft = 0;
  };

  /* ========================================================================================================
   * 42. PAGES AND OUTPUTS
   * --------------------------------------------------------------------------------------------------------
   * Switching pages, the top bar height and the Outputs page.
   * ====================================================================================================== */
  state.page = 'gantt';
  /** Shows one page of the tool (Gantt chart, delay curve, outputs and so on). */
  function showPage(pg, quiet) {
    if (pg === 'match') {
      if (!state.single) openMatchDlg();
      return;
    }
    if (state.single && pg === 'curve') pg = 'gantt';
    const prev = state.page;
    state.page = pg;
    if (pg !== 'curve' && !$('#winDrawer').hidden) {
      $('#winDrawer').hidden = true;
      document.body.classList.remove('windrawer-on');
      state.winEdit = null;
    }
    if (pg !== 'curve' && !$('#pdDrawer').hidden) {
      $('#pdDrawer').hidden = true;
      document.body.classList.remove('pddrawer-on');
    }
    document.querySelectorAll('.page').forEach(el => {
      el.hidden = el.dataset.page !== pg;
    });
    document.querySelectorAll('#topbar .tab[data-page]').forEach(b => {
      const on = b.dataset.page === pg;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (prev !== pg) window.scrollTo(0, 0);
    if (quiet) return;
    if (pg === 'gantt' && state.res) {
      const sc = $('#scroller'),
        t = sc.scrollTop,
        l = sc.scrollLeft;
      render();
      sc.scrollTop = t;
      sc.scrollLeft = l;
    } else if (pg === 'curve') renderCurve();
    else if (pg === 'basis') renderLower();
    else if (pg === 'out') {
      renderCurve();
      renderOut();
    } else if (pg === 'rel') {
      if (!REL.pos.size) {
        const C = relCands(),
          sel = state.rows
            .filter(r => state.sel.has(r.id))
            .map(r => r.key)
            .filter(k => C.has(k));
        if (sel.length) {
          relOpen(sel);
          return;
        }
      }
      $('#relList').innerHTML = [...relCands().values()]
        .slice(0, 8000)
        .map(r => `<option value="${esc((r.abId || r.id) + ' — ' + dispName(r.name || ''))}">`)
        .join('');
      relRender();
    }
  }
  showPage(state.page, true);
  $('#topbar').addEventListener('click', e => {
    if (e.target.closest('[data-pop="match"]')) {
      openMatchDlg();
      return;
    }
    const b = e.target.closest('.tab[data-page]');
    if (!b) return;
    if (b.dataset.page === 'load') {
      openSetup();
      return;
    }
    showPage(b.dataset.page);
  });
  {
    const tb = $('#topbar'),
      setH = () => document.documentElement.style.setProperty('--toph', tb.offsetHeight + 'px');
    setH();
    try {
      new ResizeObserver(setH).observe(tb);
    } catch (e) {
      addEventListener('resize', setH);
    }
  }
  let outPg = 0;
  /** Draws the Outputs page and its preview. */
  function renderOut() {
    if (state.page !== 'out') return;
    const vis = state.items.filter(t => t.t === 'a').length,
      n = exportRows().length;
    $('#expNote').textContent =
      n === vis
        ? `Exports include all ${vis} rows shown on the Gantt chart.`
        : `Exports include ${n} of the ${vis} rows shown on the Gantt chart (ticked in the Export column).`;
    repCheckText();
    const cd = state.curve,
      cOk = !!(cd && cd.plot && cd.plot.length),
      cAny = !!(cd && cd.pts && cd.pts.length);
    $('#outCurve')
      .querySelectorAll('[data-out]')
      .forEach(b => (b.disabled = b.dataset.out === 'curve:copy' ? !cAny : !cOk));
    $('#outCurveNote').textContent = cOk
      ? `${curveTitle(cd) || 'Delay curve'}: ${cd.plot.length} point${cd.plot.length === 1 ? '' : 's'} plotted. Settings are on the Delay curve page.`
      : 'No delay curve is available. Select an activity on the Gantt chart and trace its logic, then check the curve on the Delay curve page.';
    {
      const sb = $(`#pg-out button[data-out="${state.outSel}"]`);
      if (!sb || sb.disabled || sb.offsetParent === null) state.outSel = 'gantt:png';
    }
    const [k, f] = state.outSel.split(':');
    $('#pg-out')
      .querySelectorAll('button[data-out]')
      .forEach(b => {
        const on = b.dataset.out === state.outSel;
        b.classList.toggle('sel', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    const what = {
        gantt: 'Gantt chart',
        curve: 'delay curve',
        table: state.single ? 'activity table' : 'variance table',
        basis: state.single ? 'basis of presentation' : 'basis of comparison'
      }[k],
      FM = { png: 'PNG', pdf: 'PDF', svg: 'SVG', xlsx: 'Excel', csv: 'CSV' };
    const ex = $('#btnDoExport');
    ex.textContent =
      f === 'copy'
        ? k === 'basis'
          ? 'Copy statement'
          : k === 'curve'
            ? 'Copy delay curve table'
            : `Copy ${what}`
        : `Export ${what} (${FM[f]})`;
    ex.title = f === 'copy' ? 'Copy to the clipboard' : 'Download the file';
    const box = $('#prevBox'),
      nav = n => {
        $('#prevPg').textContent = n > 1 ? `Page ${outPg + 1} of ${n}` : '';
        $('#prevPrev').hidden = $('#prevNext').hidden = n <= 1;
        $('#prevPrev').disabled = outPg === 0;
        $('#prevNext').disabled = outPg >= n - 1;
      };
    const img = (svg, wmm) =>
      `<img alt="Preview" src="${'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}" style="${wmm ? `width:min(100%,${Math.round((wmm / 25.4) * 96 * 1.25)}px)` : ''}">`;
    box.classList.toggle('doc', k === 'table' || k === 'basis');
    if (k === 'gantt') {
      let x = null;
      try {
        x = exportSvg();
      } catch (e) {
        x = null;
      }
      if (!x || !x.pages || !x.pages.length) {
        box.innerHTML = '<div class="empty">No rows are ticked for export.</div>';
        nav(0);
        $('#prevNote').textContent = '';
        ex.disabled = true;
        return;
      }
      ex.disabled = false;
      const P = x.pages;
      outPg = Math.max(0, Math.min(outPg, P.length - 1));
      nav(P.length);
      $('#prevNote').textContent =
        (x.screen
          ? 'Gantt chart, screen-size image.'
          : `Gantt chart as exported: ${state.rep.w} mm wide${P.length > 1 ? `, in pages no taller than ${state.rep.h} mm` : ''}.`) +
        (f === 'pdf'
          ? ' The PDF holds these pages on A4 sheets.'
          : f === 'png'
            ? ' One PNG file per page.'
            : ' One SVG file per page.');
      box.innerHTML = img(P[outPg].svg, x.screen ? 0 : state.rep.w);
      return;
    }
    nav(1);
    ex.disabled = false;
    if (k === 'curve') {
      let x = null;
      try {
        x = curveSvg(cd, state.rep.on);
      } catch (e) {
        x = null;
      }
      if (f === 'copy') {
        box.classList.add('doc');
        const R = curveRows(cd),
          U = unit();
        box.innerHTML = `<div class="tbl"><table><thead><tr><th>Plotted</th><th>#</th><th>Delay at</th><th>Activity ID</th><th>Activity name</th><th>AP date</th><th>AB date</th><th>Delay (${U})</th><th>Change (${U})</th><th>Equal alternative</th></tr></thead><tbody>${R.map(r => `<tr><td>${r.on ? 'Yes' : 'No'}</td>${r.cells.map(c => `<td>${esc(c == null ? '' : String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        $('#prevNote').textContent =
          `Delay curve table: ${R.length} activities on the path, tab-separated when copied.`;
        return;
      }
      if (!x) {
        box.innerHTML = '<div class="empty">No delay curve is available.</div>';
        ex.disabled = true;
        $('#prevNote').textContent = '';
        return;
      }
      $('#prevNote').textContent = state.rep.on
        ? `Delay curve as exported: ${state.rep.w} mm wide.`
        : 'Delay curve, screen-size image.';
      box.innerHTML = img(x.svg, state.rep.on ? state.rep.w : 0);
      return;
    }
    if (k === 'table') {
      const rows = tableRows(),
        N = Math.min(rows.length - 1, 40);
      $('#prevNote').textContent =
        `${f === 'xlsx' ? 'Excel workbook' : f === 'csv' ? 'CSV file' : 'Copied table'}: ${rows.length - 1} row${rows.length === 2 ? '' : 's'} and ${rows[0].length} columns${rows.length - 1 > N ? `; the first ${N} rows are shown` : ''}.`;
      box.innerHTML = `<div class="tbl"><table><thead><tr>${rows[0].map(h => `<th>${esc(String(h))}</th>`).join('')}</tr></thead><tbody>${rows
        .slice(1, N + 1)
        .map(r => `<tr>${r.map(c => `<td>${esc(c == null ? '' : String(c))}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`;
      return;
    }
    if (k === 'basis') {
      $('#prevNote').textContent = 'Copied as plain text, with numbered paragraphs and the source files.';
      box.innerHTML = `<ol class="prevbasis">${basisItems()
        .map(t => `<li>${esc(t)}</li>`)
        .join(
          ''
        )}</ol>${state.prov ? `<div class="prov">${esc(provLine()).replace(/\n/g, '<br>')}</div>` : ''}`;
    }
  }
  $('#prevPrev').addEventListener('click', () => {
    outPg--;
    renderOut();
  });
  $('#prevNext').addEventListener('click', () => {
    outPg++;
    renderOut();
  });

  /* ========================================================================================================
   * 43. THEME AND START-UP
   * --------------------------------------------------------------------------------------------------------
   * Light and dark theme, and the start-up sequence.
   * ====================================================================================================== */
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => render());
  } catch (e) {}
  new MutationObserver(() => render()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
  let rT,
    lastW = innerWidth;
  addEventListener('resize', () => {
    clearTimeout(rT);
    rT = setTimeout(() => {
      if (innerWidth === lastW && state.exp) return;
      lastW = innerWidth;
      const sc = $('#scroller'),
        t = sc.scrollTop;
      render();
      sc.scrollTop = t;
    }, 150);
  });
  $('#opt-pagew').addEventListener('change', e => {
    state.opts.pagew = +e.target.value;
    applyPageW();
    saveOpts();
    render();
  });

  if (typeof XLSX === 'undefined') {
    $('#setupMsg').textContent =
      'The Excel library failed to load, so Excel export is unavailable. XER reading and the other exports are unaffected.';
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render());
  loadExample();
})();
