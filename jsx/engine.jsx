(function (globalObj) {
  function isArr(v) {
    return v instanceof Array || Object.prototype.toString.call(v) === "[object Array]";
  }

  function escapeJsonString(str) {
    var out = '"';
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      var code = s.charCodeAt(i);
      if (ch === '"') out += '\\"';
      else if (ch === "\\") out += "\\\\";
      else if (ch === "\b") out += "\\b";
      else if (ch === "\f") out += "\\f";
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "\\r";
      else if (ch === "\t") out += "\\t";
      else if (code < 32) {
        var hex = code.toString(16);
        while (hex.length < 4) hex = "0" + hex;
        out += "\\u" + hex;
      } else {
        out += ch;
      }
    }
    return out + '"';
  }

  function jsonStringify(val) {
    if (val === null || val === undefined) return "null";
    var t = typeof val;
    if (t === "boolean") return val ? "true" : "false";
    if (t === "number") return (isNaN(val) || !isFinite(val)) ? "null" : String(val);
    if (t === "string") return escapeJsonString(val);
    if (isArr(val)) {
      var parts = [];
      for (var i = 0; i < val.length; i++) parts.push(jsonStringify(val[i]));
      return "[" + parts.join(",") + "]";
    }
    if (t === "object") {
      var pairs = [];
      for (var k in val) {
        if (val.hasOwnProperty(k) && val[k] !== undefined && typeof val[k] !== "function") {
          pairs.push(escapeJsonString(k) + ":" + jsonStringify(val[k]));
        }
      }
      return "{" + pairs.join(",") + "}";
    }
    return "null";
  }

  function jsonParse(text) {
    var s = String(text);
    var idx = 0;
    var len = s.length;

    function skipWs() {
      while (idx < len) {
        var c = s.charCodeAt(idx);
        if (c === 32 || c === 9 || c === 10 || c === 13) idx++;
        else break;
      }
    }

    function parseValue() {
      skipWs();
      if (idx >= len) throw new Error("Unexpected end of JSON");
      var ch = s.charAt(idx);
      if (ch === "{") return parseObject();
      if (ch === "[") return parseArray();
      if (ch === '"') return parseString();
      if (ch === "t") {
        if (s.substr(idx, 4) === "true") { idx += 4; return true; }
        throw new Error("Invalid token at " + idx);
      }
      if (ch === "f") {
        if (s.substr(idx, 5) === "false") { idx += 5; return false; }
        throw new Error("Invalid token at " + idx);
      }
      if (ch === "n") {
        if (s.substr(idx, 4) === "null") { idx += 4; return null; }
        throw new Error("Invalid token at " + idx);
      }
      return parseNumber();
    }

    function parseString() {
      idx++;
      var res = "";
      while (idx < len) {
        var ch = s.charAt(idx++);
        if (ch === '"') return res;
        if (ch === "\\") {
          if (idx >= len) throw new Error("Unterminated escape");
          var esc = s.charAt(idx++);
          if (esc === '"' || esc === "\\" || esc === "/") res += esc;
          else if (esc === "b") res += "\b";
          else if (esc === "f") res += "\f";
          else if (esc === "n") res += "\n";
          else if (esc === "r") res += "\r";
          else if (esc === "t") res += "\t";
          else if (esc === "u") {
            var hex = s.substr(idx, 4);
            idx += 4;
            res += String.fromCharCode(parseInt(hex, 16));
          } else {
            res += esc;
          }
        } else {
          res += ch;
        }
      }
      throw new Error("Unterminated string");
    }

    function parseNumber() {
      var start = idx;
      if (s.charAt(idx) === "-") idx++;
      while (idx < len && s.charAt(idx) >= "0" && s.charAt(idx) <= "9") idx++;
      if (idx < len && s.charAt(idx) === ".") {
        idx++;
        while (idx < len && s.charAt(idx) >= "0" && s.charAt(idx) <= "9") idx++;
      }
      if (idx < len && (s.charAt(idx) === "e" || s.charAt(idx) === "E")) {
        idx++;
        if (idx < len && (s.charAt(idx) === "+" || s.charAt(idx) === "-")) idx++;
        while (idx < len && s.charAt(idx) >= "0" && s.charAt(idx) <= "9") idx++;
      }
      var num = parseFloat(s.slice(start, idx));
      if (isNaN(num)) throw new Error("Invalid number at " + start);
      return num;
    }

    function parseArray() {
      idx++;
      var arr = [];
      skipWs();
      if (idx < len && s.charAt(idx) === "]") { idx++; return arr; }
      while (idx < len) {
        arr.push(parseValue());
        skipWs();
        if (idx < len && s.charAt(idx) === ",") { idx++; continue; }
        if (idx < len && s.charAt(idx) === "]") { idx++; return arr; }
        throw new Error("Expected , or ] at " + idx);
      }
      throw new Error("Unterminated array");
    }

    function parseObject() {
      idx++;
      var obj = {};
      skipWs();
      if (idx < len && s.charAt(idx) === "}") { idx++; return obj; }
      while (idx < len) {
        skipWs();
        if (s.charAt(idx) !== '"') throw new Error("Expected object key at " + idx);
        var key = parseString();
        skipWs();
        if (s.charAt(idx) !== ":") throw new Error("Expected : at " + idx);
        idx++;
        obj[key] = parseValue();
        skipWs();
        if (idx < len && s.charAt(idx) === ",") { idx++; continue; }
        if (idx < len && s.charAt(idx) === "}") { idx++; return obj; }
        throw new Error("Expected , or } at " + idx);
      }
      throw new Error("Unterminated object");
    }

    var parsed = parseValue();
    skipWs();
    return parsed;
  }

  function cTID(s) { return app.charIDToTypeID(s); }
  function sTID(s) { return app.stringIDToTypeID(s); }

  function resolveEnum(enumObj, candidates) {
    if (!enumObj) return undefined;
    for (var i = 0; i < candidates.length; i++) {
      try {
        var v = enumObj[candidates[i]];
        if (v !== undefined) return v;
      } catch (e) {}
    }
    return undefined;
  }

  function parseYearFromVersion(ver) {
    var m = String(ver || "").match(/^(\d+)/);
    if (!m) return 0;
    var major = parseInt(m[1], 10);
    return major >= 21 ? (1999 + major) : 0;
  }

  function clamp(v, lo, hi) {
    var n = Number(v);
    if (isNaN(n)) return lo;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function toPx(uv) {
    if (uv === null || uv === undefined) return 0;
    if (typeof uv === "number") return uv;
    try {
      if (typeof uv.as === "function") return Number(uv.as("px"));
    } catch (e) {}
    return Number(uv.value !== undefined ? uv.value : uv) || 0;
  }

  function ensureParentFolder(filePath) {
    var f = new File(String(filePath).replace(/\\/g, "/"));
    if (f.parent && !f.parent.exists) {
      f.parent.create();
    }
    return f;
  }

  function parseRgb(spec) {
    if (spec === null || spec === undefined) return { r: 255, g: 255, b: 255 };
    if (typeof spec === "string") {
      var s = spec.replace(/^\s+|\s+$/g, "");
      if (s.charAt(0) === "#") s = s.slice(1);
      if (s.length === 3) {
        s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
      }
      if (/^[0-9a-fA-F]{6}$/.test(s)) {
        return {
          r: parseInt(s.substr(0, 2), 16),
          g: parseInt(s.substr(2, 2), 16),
          b: parseInt(s.substr(4, 2), 16)
        };
      }
      var named = {
        black: [0, 0, 0], white: [255, 255, 255], red: [239, 68, 68],
        green: [34, 197, 94], blue: [49, 168, 255], yellow: [250, 204, 21],
        cyan: [6, 182, 212], magenta: [236, 72, 153], orange: [249, 115, 22],
        purple: [168, 85, 247], gray: [128, 128, 128], grey: [128, 128, 128]
      };
      var low = s.toLowerCase();
      if (named[low]) return { r: named[low][0], g: named[low][1], b: named[low][2] };
      throw new Error("Invalid color string: " + spec);
    }
    if (isArr(spec) && spec.length >= 3) {
      var r = Number(spec[0]), g = Number(spec[1]), b = Number(spec[2]);
      var isNorm = r <= 1 && g <= 1 && b <= 1 && ((r > 0 && r < 1) || (g > 0 && g < 1) || (b > 0 && b < 1));
      return {
        r: Math.round(clamp(isNorm ? r * 255 : r, 0, 255)),
        g: Math.round(clamp(isNorm ? g * 255 : g, 0, 255)),
        b: Math.round(clamp(isNorm ? b * 255 : b, 0, 255))
      };
    }
    if (typeof spec === "object") {
      if (spec.hex) return parseRgb(spec.hex);
      return {
        r: Math.round(clamp(spec.r !== undefined ? spec.r : 0, 0, 255)),
        g: Math.round(clamp(spec.g !== undefined ? spec.g : 0, 0, 255)),
        b: Math.round(clamp(spec.b !== undefined ? spec.b : 0, 0, 255))
      };
    }
    throw new Error("Unsupported color spec");
  }

  function makeSolidColor(spec) {
    var rgb = parseRgb(spec);
    var sc = new SolidColor();
    sc.rgb.red = rgb.r;
    sc.rgb.green = rgb.g;
    sc.rgb.blue = rgb.b;
    return sc;
  }

  function makeRgbDesc(spec) {
    var rgb = parseRgb(spec);
    var d = new ActionDescriptor();
    d.putDouble(cTID("Rd  "), rgb.r);
    d.putDouble(cTID("Grn "), rgb.g);
    d.putDouble(cTID("Bl  "), rgb.b);
    return d;
  }

  function rgbToHex(r, g, b) {
    function h(n) {
      var x = Math.round(clamp(n, 0, 255)).toString(16).toUpperCase();
      return x.length < 2 ? "0" + x : x;
    }
    return "#" + h(r) + h(g) + h(b);
  }

  function colorToHex(sc) {
    if (!sc) return null;
    try {
      return rgbToHex(sc.rgb.red, sc.rgb.green, sc.rgb.blue);
    } catch (e) {
      return null;
    }
  }

  var BLEND_NAMES = {
    normal: ["NORMAL"],
    dissolve: ["DISSOLVE"],
    darken: ["DARKEN"],
    multiply: ["MULTIPLY"],
    color_burn: ["COLORBURN"],
    linear_burn: ["LINEARBURN"],
    darker_color: ["DARKERCOLOR"],
    lighten: ["LIGHTEN"],
    screen: ["SCREEN"],
    color_dodge: ["COLORDODGE"],
    linear_dodge: ["LINEARDODGE"],
    lighter_color: ["LIGHTERCOLOR"],
    overlay: ["OVERLAY"],
    soft_light: ["SOFTLIGHT"],
    hard_light: ["HARDLIGHT"],
    vivid_light: ["VIVIDLIGHT"],
    linear_light: ["LINEARLIGHT"],
    pin_light: ["PINLIGHT"],
    hard_mix: ["HARDMIX"],
    difference: ["DIFFERENCE"],
    exclusion: ["EXCLUSION"],
    subtract: ["SUBTRACT"],
    divide: ["DIVIDE"],
    hue: ["HUE"],
    saturation: ["SATURATION"],
    color: ["COLORBLEND", "COLOR"],
    luminosity: ["LUMINOSITY"],
    pass_through: ["PASSTHROUGH"]
  };

  var BLEND_AM_IDS = {
    normal: "Nrml",
    dissolve: "Dslv",
    darken: "Drkn",
    multiply: "Mltp",
    color_burn: "CBrn",
    linear_burn: "linearBurn",
    lighten: "Lghn",
    screen: "Scrn",
    color_dodge: "CDdg",
    linear_dodge: "linearDodge",
    overlay: "Ovrl",
    soft_light: "SftL",
    hard_light: "HrdL",
    vivid_light: "vividLight",
    linear_light: "linearLight",
    pin_light: "pinLight",
    hard_mix: "hardMix",
    difference: "Dfrn",
    exclusion: "Xclu",
    hue: "H   ",
    saturation: "Strt",
    color: "Clr ",
    luminosity: "Lmns"
  };

  function resolveBlendMode(name) {
    var k = String(name || "normal").toLowerCase().replace(/\s+/g, "_");
    var c = BLEND_NAMES[k];
    if (!c) return undefined;
    return resolveEnum(BlendMode, c);
  }

  function resolveBlendAmId(name) {
    var k = String(name || "normal").toLowerCase().replace(/\s+/g, "_");
    var code = BLEND_AM_IDS[k] || "Nrml";
    return code.length === 4 ? cTID(code) : sTID(code);
  }

  var JUST_NAMES = {
    left: ["LEFT"],
    center: ["CENTER"],
    right: ["RIGHT"],
    left_justified: ["LEFTJUSTIFIED"],
    center_justified: ["CENTERJUSTIFIED"],
    right_justified: ["RIGHTJUSTIFIED"],
    fully_justified: ["FULLYJUSTIFIED"]
  };

  function resolveJustification(name) {
    var k = String(name || "left").toLowerCase().replace(/\s+/g, "_");
    var c = JUST_NAMES[k];
    if (!c) return undefined;
    return resolveEnum(Justification, c);
  }

  function resolveAnchor(name) {
    var k = String(name || "middle_center").toLowerCase().replace(/\s+/g, "_");
    var map = {
      top_left: ["TOPLEFT"], top_center: ["TOPCENTER"], top_right: ["TOPRIGHT"],
      middle_left: ["MIDDLELEFT"], middle_center: ["MIDDLECENTER"], center: ["MIDDLECENTER"],
      middle_right: ["MIDDLERIGHT"], bottom_left: ["BOTTOMLEFT"],
      bottom_center: ["BOTTOMCENTER"], bottom_right: ["BOTTOMRIGHT"]
    };
    return resolveEnum(AnchorPosition, map[k] || ["MIDDLECENTER"]);
  }

  function activeDoc(ref) {
    if (!app.documents || app.documents.length === 0) {
      throw new Error("No open Photoshop document");
    }
    if (ref === undefined || ref === null || ref === "" || ref === "active") {
      return app.activeDocument;
    }
    if (typeof ref === "number") {
      if (ref < 0 || ref >= app.documents.length) throw new Error("Document index out of range: " + ref);
      app.activeDocument = app.documents[ref];
      return app.activeDocument;
    }
    var name = String(ref);
    for (var i = 0; i < app.documents.length; i++) {
      if (app.documents[i].name === name) {
        app.activeDocument = app.documents[i];
        return app.activeDocument;
      }
    }
    throw new Error("Document not found: " + name);
  }

  function findLayerRecursive(container, predicate) {
    var layers = container.layers;
    for (var i = 0; i < layers.length; i++) {
      var l = layers[i];
      if (predicate(l)) return l;
      if (l.typename === "LayerSet") {
        var nested = findLayerRecursive(l, predicate);
        if (nested) return nested;
      }
    }
    return null;
  }

  function collectAllLayers(container, out) {
    var layers = container.layers;
    for (var i = 0; i < layers.length; i++) {
      var l = layers[i];
      out.push(l);
      if (l.typename === "LayerSet") collectAllLayers(l, out);
    }
    return out;
  }

  function findLayer(doc, ref) {
    if (ref === undefined || ref === null || ref === "" || ref === "active") {
      return doc.activeLayer;
    }
    if (typeof ref === "number") {
      var byId = findLayerRecursive(doc, function (l) { return l.id === ref; });
      if (byId) return byId;
      if (ref >= 0 && ref < doc.layers.length) return doc.layers[ref];
      throw new Error("Layer not found for index/id: " + ref);
    }
    if (typeof ref === "object") {
      if (ref.id !== undefined) {
        var foundId = findLayerRecursive(doc, function (l) { return l.id === Number(ref.id); });
        if (foundId) return foundId;
      }
      if (ref.name !== undefined) ref = String(ref.name);
    }
    var name = String(ref);
    var exact = findLayerRecursive(doc, function (l) { return l.name === name; });
    if (exact) return exact;
    throw new Error("Layer not found: " + name);
  }

  function selectLayer(doc, ref) {
    var l = findLayer(doc, ref);
    doc.activeLayer = l;
    return l;
  }

  function selectLayerById(id, addToSelection) {
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putIdentifier(cTID("Lyr "), Number(id));
    desc.putReference(cTID("null"), ref);
    if (addToSelection) {
      desc.putEnumerated(sTID("selectionModifier"), sTID("selectionModifierType"), sTID("addToSelection"));
    }
    desc.putBoolean(cTID("MkVs"), false);
    executeAction(cTID("slct"), desc, DialogModes.NO);
  }

  function getLayerBoundsPx(layer) {
    var b = layer.bounds;
    var left = toPx(b[0]);
    var top = toPx(b[1]);
    var right = toPx(b[2]);
    var bottom = toPx(b[3]);
    return {
      x: Math.round(left * 100) / 100,
      y: Math.round(top * 100) / 100,
      width: Math.round((right - left) * 100) / 100,
      height: Math.round((bottom - top) * 100) / 100,
      right: Math.round(right * 100) / 100,
      bottom: Math.round(bottom * 100) / 100
    };
  }

  function serializeLayer(l) {
    var row = {
      id: l.id,
      name: l.name,
      typename: l.typename,
      visible: l.visible,
      opacity: Math.round(l.opacity * 100) / 100,
      blendMode: String(l.blendMode),
      locked: Boolean(l.allLocked),
      bounds: getLayerBoundsPx(l)
    };
    if (l.typename === "ArtLayer") {
      row.kind = String(l.kind);
      row.isBackground = Boolean(l.isBackgroundLayer);
      row.fillOpacity = Math.round(l.fillOpacity * 100) / 100;
      row.grouped = Boolean(l.grouped);
      if (String(l.kind).indexOf("TEXT") !== -1) {
        try {
          var ti = l.textItem;
          row.text = {
            contents: ti.contents,
            font: ti.font,
            size: toPx(ti.size),
            color: colorToHex(ti.color)
          };
        } catch (e) {}
      }
    } else if (l.typename === "LayerSet") {
      row.childCount = l.layers.length;
    }
    return row;
  }

  function serializeLayerTree(container) {
    var out = [];
    for (var i = 0; i < container.layers.length; i++) {
      var l = container.layers[i];
      var node = serializeLayer(l);
      if (l.typename === "LayerSet") {
        node.children = serializeLayerTree(l);
      }
      out.push(node);
    }
    return out;
  }

  function resolveFontPostScript(requested) {
    if (!requested) return null;
    var req = String(requested);
    var reqLow = req.toLowerCase();
    try {
      for (var i = 0; i < app.fonts.length; i++) {
        if (app.fonts[i].postScriptName === req) return req;
      }
      for (var j = 0; j < app.fonts.length; j++) {
        var f = app.fonts[j];
        if (String(f.postScriptName).toLowerCase() === reqLow || String(f.name).toLowerCase() === reqLow) {
          return f.postScriptName;
        }
      }
      for (var k = 0; k < app.fonts.length; k++) {
        var f2 = app.fonts[k];
        if (String(f2.name).toLowerCase().indexOf(reqLow) !== -1 || String(f2.family).toLowerCase().indexOf(reqLow) !== -1) {
          return f2.postScriptName;
        }
      }
    } catch (e) {}
    return req;
  }

  function snapshotContext() {
    var docCount = 0;
    var active = null;
    try {
      docCount = app.documents ? app.documents.length : 0;
      if (docCount > 0) {
        var d = app.activeDocument;
        var filePath = null;
        try { if (d.fullName) filePath = d.fullName.fsName; } catch (e) {}
        active = {
          name: d.name,
          file: filePath,
          saved: d.saved,
          width: Math.round(toPx(d.width)),
          height: Math.round(toPx(d.height)),
          resolution: d.resolution,
          mode: String(d.mode),
          bitsPerChannel: String(d.bitsPerChannel),
          layerCount: d.layers.length,
          activeLayer: d.activeLayer ? d.activeLayer.name : null,
          activeLayerId: d.activeLayer ? d.activeLayer.id : null
        };
      }
    } catch (e) {}
    return {
      appVersion: String(app.version || ""),
      year: parseYearFromVersion(app.version),
      documentCount: docCount,
      activeDocument: active
    };
  }

  function parseSvgPathData(dStr) {
    var tokens = [];
    var re = /([a-zA-Z])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
    var m;
    while ((m = re.exec(dStr)) !== null) {
      if (m[1]) tokens.push(m[1]);
      else tokens.push(parseFloat(m[2]));
    }
    var subpaths = [];
    var curSub = null;
    var cx = 0, cy = 0, sx = 0, sy = 0;
    var lastCtrlX = 0, lastCtrlY = 0;
    var lastCmd = "";
    var idx = 0;

    function isNum() { return idx < tokens.length && typeof tokens[idx] === "number"; }
    function nextNum() { return tokens[idx++]; }
    function ensureSub() {
      if (!curSub) {
        curSub = { points: [], closed: false };
        subpaths.push(curSub);
      }
    }

    while (idx < tokens.length) {
      var cmd = typeof tokens[idx] === "string" ? tokens[idx++] : lastCmd;
      var rel = cmd === cmd.toLowerCase();
      var up = cmd.toUpperCase();

      if (up === "M") {
        var first = true;
        while (isNum()) {
          var nx = nextNum();
          var ny = nextNum();
          if (rel && !(first && subpaths.length === 0)) { nx += cx; ny += cy; }
          if (first) {
            curSub = { points: [], closed: false };
            subpaths.push(curSub);
            curSub.points.push({ anchor: [nx, ny], left: [nx, ny], right: [nx, ny], smooth: false });
            sx = nx; sy = ny;
            first = false;
          } else {
            curSub.points.push({ anchor: [nx, ny], left: [nx, ny], right: [nx, ny], smooth: false });
          }
          cx = nx; cy = ny;
          lastCtrlX = cx; lastCtrlY = cy;
        }
        lastCmd = rel ? "l" : "L";
      } else if (up === "L") {
        ensureSub();
        while (isNum()) {
          var lx = nextNum(), ly = nextNum();
          if (rel) { lx += cx; ly += cy; }
          curSub.points.push({ anchor: [lx, ly], left: [lx, ly], right: [lx, ly], smooth: false });
          cx = lx; cy = ly; lastCtrlX = cx; lastCtrlY = cy;
        }
        lastCmd = cmd;
      } else if (up === "H") {
        ensureSub();
        while (isNum()) {
          var hx = nextNum();
          if (rel) hx += cx;
          curSub.points.push({ anchor: [hx, cy], left: [hx, cy], right: [hx, cy], smooth: false });
          cx = hx; lastCtrlX = cx; lastCtrlY = cy;
        }
        lastCmd = cmd;
      } else if (up === "V") {
        ensureSub();
        while (isNum()) {
          var vy = nextNum();
          if (rel) vy += cy;
          curSub.points.push({ anchor: [cx, vy], left: [cx, vy], right: [cx, vy], smooth: false });
          cy = vy; lastCtrlX = cx; lastCtrlY = cy;
        }
        lastCmd = cmd;
      } else if (up === "C") {
        ensureSub();
        while (isNum()) {
          var x1 = nextNum(), y1 = nextNum();
          var x2 = nextNum(), y2 = nextNum();
          var x3 = nextNum(), y3 = nextNum();
          if (rel) { x1 += cx; y1 += cy; x2 += cx; y2 += cy; x3 += cx; y3 += cy; }
          var prevPt = curSub.points[curSub.points.length - 1];
          prevPt.right = [x1, y1];
          curSub.points.push({ anchor: [x3, y3], left: [x2, y2], right: [x3, y3], smooth: true });
          lastCtrlX = x2; lastCtrlY = y2; cx = x3; cy = y3;
        }
        lastCmd = cmd;
      } else if (up === "S") {
        ensureSub();
        while (isNum()) {
          var rx1 = (lastCmd.toUpperCase() === "C" || lastCmd.toUpperCase() === "S") ? (2 * cx - lastCtrlX) : cx;
          var ry1 = (lastCmd.toUpperCase() === "C" || lastCmd.toUpperCase() === "S") ? (2 * cy - lastCtrlY) : cy;
          var sx2 = nextNum(), sy2 = nextNum();
          var sx3 = nextNum(), sy3 = nextNum();
          if (rel) { sx2 += cx; sy2 += cy; sx3 += cx; sy3 += cy; }
          var prevS = curSub.points[curSub.points.length - 1];
          prevS.right = [rx1, ry1];
          curSub.points.push({ anchor: [sx3, sy3], left: [sx2, sy2], right: [sx3, sy3], smooth: true });
          lastCtrlX = sx2; lastCtrlY = sy2; cx = sx3; cy = sy3;
        }
        lastCmd = cmd;
      } else if (up === "Q") {
        ensureSub();
        while (isNum()) {
          var qx = nextNum(), qy = nextNum();
          var qex = nextNum(), qey = nextNum();
          if (rel) { qx += cx; qy += cy; qex += cx; qey += cy; }
          var c1x = cx + (2 / 3) * (qx - cx);
          var c1y = cy + (2 / 3) * (qy - cy);
          var c2x = qex + (2 / 3) * (qx - qex);
          var c2y = qey + (2 / 3) * (qy - qey);
          var prevQ = curSub.points[curSub.points.length - 1];
          prevQ.right = [c1x, c1y];
          curSub.points.push({ anchor: [qex, qey], left: [c2x, c2y], right: [qex, qey], smooth: true });
          lastCtrlX = qx; lastCtrlY = qy; cx = qex; cy = qey;
        }
        lastCmd = cmd;
      } else if (up === "T") {
        ensureSub();
        while (isNum()) {
          var tx = (lastCmd.toUpperCase() === "Q" || lastCmd.toUpperCase() === "T") ? (2 * cx - lastCtrlX) : cx;
          var ty = (lastCmd.toUpperCase() === "Q" || lastCmd.toUpperCase() === "T") ? (2 * cy - lastCtrlY) : cy;
          var tex = nextNum(), tey = nextNum();
          if (rel) { tex += cx; tey += cy; }
          var tc1x = cx + (2 / 3) * (tx - cx);
          var tc1y = cy + (2 / 3) * (ty - cy);
          var tc2x = tex + (2 / 3) * (tx - tex);
          var tc2y = tey + (2 / 3) * (ty - tey);
          var prevT = curSub.points[curSub.points.length - 1];
          prevT.right = [tc1x, tc1y];
          curSub.points.push({ anchor: [tex, tey], left: [tc2x, tc2y], right: [tex, tey], smooth: true });
          lastCtrlX = tx; lastCtrlY = ty; cx = tex; cy = tey;
        }
        lastCmd = cmd;
      } else if (up === "Z") {
        if (curSub) {
          curSub.closed = true;
          if (curSub.points.length > 1) {
            var pFirst = curSub.points[0];
            var pLast = curSub.points[curSub.points.length - 1];
            if (Math.abs(pFirst.anchor[0] - pLast.anchor[0]) < 0.001 && Math.abs(pFirst.anchor[1] - pLast.anchor[1]) < 0.001) {
              pFirst.left = pLast.left;
              curSub.points.pop();
            }
          }
        }
        cx = sx; cy = sy;
        lastCtrlX = cx; lastCtrlY = cy;
        lastCmd = cmd;
      } else {
        while (isNum()) nextNum();
        lastCmd = cmd;
      }
    }
    return subpaths;
  }

  function applyShapeStrokeDesc(strokeSpec, strokeWidth) {
    var st = new ActionDescriptor();
    st.putInteger(sTID("strokeStyleVersion"), 2);
    st.putBoolean(sTID("strokeEnabled"), Boolean(strokeSpec && strokeWidth > 0));
    st.putBoolean(sTID("fillEnabled"), true);
    st.putUnitDouble(sTID("strokeStyleLineWidth"), cTID("#Pxl"), Number(strokeWidth || 0));
    st.putUnitDouble(sTID("strokeStyleLineDashOffset"), cTID("#Pnt"), 0);
    st.putDouble(sTID("strokeStyleMiterLimit"), 100);
    st.putEnumerated(sTID("strokeStyleLineCapType"), sTID("strokeStyleLineCapType"), sTID("strokeStyleButtCap"));
    st.putEnumerated(sTID("strokeStyleLineJoinType"), sTID("strokeStyleLineJoinType"), sTID("strokeStyleMiterJoin"));
    st.putEnumerated(sTID("strokeStyleLineAlignment"), sTID("strokeStyleLineAlignment"), sTID("strokeStyleAlignCenter"));
    st.putBoolean(sTID("strokeStyleScaleLock"), false);
    st.putBoolean(sTID("strokeStyleStrokeAdjust"), false);
    st.putList(sTID("strokeStyleLineDashSet"), new ActionList());
    st.putEnumerated(sTID("strokeStyleBlendMode"), cTID("BlnM"), cTID("Nrml"));
    st.putUnitDouble(sTID("strokeStyleOpacity"), cTID("#Prc"), 100);
    var sc = new ActionDescriptor();
    sc.putObject(cTID("Clr "), cTID("RGBC"), makeRgbDesc(strokeSpec || "#FFFFFF"));
    st.putObject(sTID("strokeStyleContent"), sTID("solidColorLayer"), sc);
    st.putDouble(sTID("strokeStyleResolution"), 72);
    return st;
  }

  function createVectorShapeAm(doc, shapeKey, shapeDesc, a) {
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(sTID("contentLayer"));
    desc.putReference(cTID("null"), ref);
    var layerDesc = new ActionDescriptor();
    var fillDesc = new ActionDescriptor();
    fillDesc.putObject(cTID("Clr "), cTID("RGBC"), makeRgbDesc(a.fill || "#31A8FF"));
    layerDesc.putObject(cTID("Type"), sTID("solidColorLayer"), fillDesc);
    layerDesc.putObject(cTID("Shp "), shapeKey, shapeDesc);
    if (a.stroke && Number(a.strokeWidth || 0) > 0) {
      layerDesc.putObject(sTID("strokeStyle"), sTID("strokeStyle"), applyShapeStrokeDesc(a.stroke, Number(a.strokeWidth || 2)));
    }
    desc.putObject(cTID("Usng"), sTID("contentLayer"), layerDesc);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    var l = doc.activeLayer;
    if (a.name) l.name = String(a.name);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    if (a.blendMode) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    if (a.fill === "none" || a.fill === null) {
      l.fillOpacity = 0;
    }
    return l;
  }

  var HANDLERS = {};

  HANDLERS["doc.new"] = function (a) {
    var w = Number(a.width || 1920);
    var h = Number(a.height || 1080);
    var res = Number(a.resolution || 72);
    var name = String(a.name || "Untitled");
    var modeKey = String(a.mode || "rgb").toLowerCase();
    var modeMap = {
      rgb: ["RGB"], cmyk: ["CMYK"], grayscale: ["GRAYSCALE"], lab: ["LAB"]
    };
    var mode = resolveEnum(NewDocumentMode, modeMap[modeKey] || ["RGB"]);
    var fillKey = String(a.fill || "transparent").toLowerCase();
    var fillMap = {
      white: ["WHITE"], background: ["BACKGROUNDCOLOR"], transparent: ["TRANSPARENT"]
    };
    var initFill = resolveEnum(DocumentFill, fillMap[fillKey] || ["TRANSPARENT"]);
    var bpcNum = Number(a.bitsPerChannel || 8);
    var bpc = bpcNum === 16 ? resolveEnum(BitsPerChannelType, ["SIXTEEN"]) :
              bpcNum === 32 ? resolveEnum(BitsPerChannelType, ["THIRTYTWO"]) :
              resolveEnum(BitsPerChannelType, ["EIGHT"]);
    var doc = app.documents.add(UnitValue(w, "px"), UnitValue(h, "px"), res, name, mode, initFill, 1, bpc);
    return {
      name: doc.name,
      width: Math.round(toPx(doc.width)),
      height: Math.round(toPx(doc.height)),
      resolution: doc.resolution,
      mode: String(doc.mode)
    };
  };

  HANDLERS["doc.open"] = function (a) {
    var f = new File(String(a.path).replace(/\\/g, "/"));
    if (!f.exists) throw new Error("File not found: " + f.fsName);
    var doc = app.open(f);
    return {
      name: doc.name,
      path: f.fsName,
      width: Math.round(toPx(doc.width)),
      height: Math.round(toPx(doc.height)),
      layers: doc.layers.length
    };
  };

  HANDLERS["doc.save"] = function (a) {
    var doc = activeDoc(a && a.doc);
    if (a && a.path) {
      var f = ensureParentFolder(a.path);
      var opts = new PhotoshopSaveOptions();
      opts.layers = a.layers !== false;
      opts.embedColorProfile = a.embedColorProfile !== false;
      doc.saveAs(f, opts, Boolean(a.asCopy));
      return { saved: f.fsName };
    }
    doc.save();
    return { saved: doc.fullName ? doc.fullName.fsName : doc.name };
  };

  HANDLERS["doc.save_as_psd"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var f = ensureParentFolder(a.path);
    var opts = new PhotoshopSaveOptions();
    opts.layers = a.layers !== false;
    opts.alphaChannels = a.alphaChannels !== false;
    opts.embedColorProfile = a.embedColorProfile !== false;
    doc.saveAs(f, opts, Boolean(a.asCopy));
    return { saved: f.fsName };
  };

  HANDLERS["doc.close"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var name = doc.name;
    var mode = (a && a.save) ? SaveOptions.SAVECHANGES : SaveOptions.DONOTSAVECHANGES;
    doc.close(mode);
    return { closed: name };
  };

  HANDLERS["doc.activate"] = function (a) {
    var doc = activeDoc(a.doc);
    return { active: doc.name };
  };

  HANDLERS["doc.list"] = function () {
    var out = [];
    for (var i = 0; i < app.documents.length; i++) {
      var d = app.documents[i];
      var fp = null;
      try { if (d.fullName) fp = d.fullName.fsName; } catch (e) {}
      out.push({
        index: i,
        name: d.name,
        file: fp,
        saved: d.saved,
        width: Math.round(toPx(d.width)),
        height: Math.round(toPx(d.height)),
        resolution: d.resolution,
        layers: d.layers.length
      });
    }
    return { count: out.length, documents: out };
  };

  HANDLERS["doc.info"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var fp = null;
    try { if (doc.fullName) fp = doc.fullName.fsName; } catch (e) {}
    var prof = null;
    try { prof = doc.colorProfileName; } catch (e) {}
    var topLayers = [];
    for (var i = 0; i < doc.layers.length; i++) topLayers.push(serializeLayer(doc.layers[i]));
    return {
      name: doc.name,
      file: fp,
      saved: doc.saved,
      width: Math.round(toPx(doc.width)),
      height: Math.round(toPx(doc.height)),
      resolution: doc.resolution,
      mode: String(doc.mode),
      bitsPerChannel: String(doc.bitsPerChannel),
      colorProfile: prof,
      activeLayer: doc.activeLayer ? doc.activeLayer.name : null,
      layerCount: doc.layers.length,
      channelCount: doc.channels.length,
      pathCount: doc.pathItems.length,
      guideCount: doc.guides.length,
      layers: topLayers
    };
  };

  HANDLERS["doc.resize_image"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var w = a.width !== undefined ? UnitValue(Number(a.width), "px") : null;
    var h = a.height !== undefined ? UnitValue(Number(a.height), "px") : null;
    var res = a.resolution !== undefined ? Number(a.resolution) : null;
    var rmKey = String(a.resample || "bicubic_automatic").toLowerCase();
    var rmMap = {
      nearest: ["NEARESTNEIGHBOR"], bilinear: ["BILINEAR"], bicubic: ["BICUBIC"],
      bicubic_sharper: ["BICUBICSHARPER"], bicubic_smoother: ["BICUBICSMOOTHER"],
      bicubic_automatic: ["BICUBICAUTOMATIC", "BICUBIC"], preserve_details: ["PRESERVEDETAILS", "BICUBIC"]
    };
    var rm = resolveEnum(ResampleMethod, rmMap[rmKey] || ["BICUBIC"]);
    doc.resizeImage(w, h, res, rm);
    return { width: Math.round(toPx(doc.width)), height: Math.round(toPx(doc.height)), resolution: doc.resolution };
  };

  HANDLERS["doc.resize_canvas"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var w = a.width !== undefined ? UnitValue(Number(a.width), "px") : doc.width;
    var h = a.height !== undefined ? UnitValue(Number(a.height), "px") : doc.height;
    doc.resizeCanvas(w, h, resolveAnchor(a.anchor));
    return { width: Math.round(toPx(doc.width)), height: Math.round(toPx(doc.height)) };
  };

  HANDLERS["doc.crop"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x = Number(a.x || 0), y = Number(a.y || 0);
    var w = Number(a.width || toPx(doc.width) - x);
    var h = Number(a.height || toPx(doc.height) - y);
    doc.crop([UnitValue(x, "px"), UnitValue(y, "px"), UnitValue(x + w, "px"), UnitValue(y + h, "px")], Number(a.angle || 0));
    return { width: Math.round(toPx(doc.width)), height: Math.round(toPx(doc.height)) };
  };

  HANDLERS["doc.trim"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var tk = String((a && a.basedOn) || "transparent").toLowerCase();
    var tt = tk === "top_left" ? TrimType.TOPLEFT : tk === "bottom_right" ? TrimType.BOTTOMRIGHT : TrimType.TRANSPARENT;
    doc.trim(tt, a.top !== false, a.left !== false, a.bottom !== false, a.right !== false);
    return { width: Math.round(toPx(doc.width)), height: Math.round(toPx(doc.height)) };
  };

  HANDLERS["doc.rotate_canvas"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.rotateCanvas(Number(a.angle || 90));
    return { width: Math.round(toPx(doc.width)), height: Math.round(toPx(doc.height)) };
  };

  HANDLERS["doc.flip_canvas"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var dir = String(a.direction || "horizontal").toLowerCase() === "vertical" ? Direction.VERTICAL : Direction.HORIZONTAL;
    doc.flipCanvas(dir);
    return { flipped: String(a.direction || "horizontal") };
  };

  HANDLERS["doc.flatten"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.flatten();
    return { layerCount: doc.layers.length };
  };

  HANDLERS["doc.merge_visible"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.mergeVisibleLayers();
    return { layerCount: doc.layers.length };
  };

  HANDLERS["doc.convert_mode"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var mk = String(a.mode || "rgb").toLowerCase();
    var map = { rgb: ["RGB"], cmyk: ["CMYK"], grayscale: ["GRAYSCALE"], lab: ["LAB"] };
    var cm = resolveEnum(ChangeMode, map[mk] || ["RGB"]);
    doc.changeMode(cm);
    if (a.bitsPerChannel) {
      var b = Number(a.bitsPerChannel);
      doc.bitsPerChannel = b === 16 ? BitsPerChannelType.SIXTEEN : b === 32 ? BitsPerChannelType.THIRTYTWO : BitsPerChannelType.EIGHT;
    }
    return { mode: String(doc.mode), bitsPerChannel: String(doc.bitsPerChannel) };
  };

  HANDLERS["doc.duplicate"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var dup = doc.duplicate(a.name ? String(a.name) : undefined, Boolean(a.mergeLayersOnly));
    return { name: dup.name, width: Math.round(toPx(dup.width)), height: Math.round(toPx(dup.height)) };
  };

  HANDLERS["layer.list"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var all = collectAllLayers(doc, []);
    var out = [];
    for (var i = 0; i < all.length; i++) out.push(serializeLayer(all[i]));
    return { count: out.length, layers: out };
  };

  HANDLERS["layer.tree"] = function (a) {
    var doc = activeDoc(a && a.doc);
    return { document: doc.name, layers: serializeLayerTree(doc) };
  };

  HANDLERS["layer.info"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a && a.layer);
    return serializeLayer(l);
  };

  HANDLERS["layer.create"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var container = a && a.group ? findLayer(doc, a.group) : doc;
    var l = container.artLayers.add();
    if (a && a.name) l.name = String(a.name);
    if (a && a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    if (a && a.fillOpacity !== undefined) l.fillOpacity = clamp(a.fillOpacity, 0, 100);
    if (a && a.blendMode) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    if (a && a.visible !== undefined) l.visible = Boolean(a.visible);
    if (a && a.fillColor) {
      doc.activeLayer = l;
      doc.selection.selectAll();
      doc.selection.fill(makeSolidColor(a.fillColor));
      doc.selection.deselect();
    }
    return serializeLayer(l);
  };

  HANDLERS["layer.create_solid_color"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(sTID("contentLayer"));
    desc.putReference(cTID("null"), ref);
    var layerDesc = new ActionDescriptor();
    var typeDesc = new ActionDescriptor();
    typeDesc.putObject(cTID("Clr "), cTID("RGBC"), makeRgbDesc(a.color || "#0B0E14"));
    layerDesc.putObject(cTID("Type"), sTID("solidColorLayer"), typeDesc);
    desc.putObject(cTID("Usng"), sTID("contentLayer"), layerDesc);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    var l = doc.activeLayer;
    if (a.name) l.name = String(a.name);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    if (a.blendMode) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    return serializeLayer(l);
  };

  HANDLERS["layer.create_gradient_fill"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var stops = a.stops || [{ color: "#0B1020", position: 0 }, { color: "#1A2540", position: 100 }];
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(sTID("contentLayer"));
    desc.putReference(cTID("null"), ref);
    var layerDesc = new ActionDescriptor();
    var gradLayer = new ActionDescriptor();
    gradLayer.putUnitDouble(cTID("Angl"), cTID("#Ang"), Number(a.angle !== undefined ? a.angle : -45));
    var gType = String(a.type || "linear").toLowerCase();
    var gTypeId = gType === "radial" ? cTID("Rdl ") : gType === "angle" ? cTID("Angl") : gType === "reflected" ? cTID("Rflc") : gType === "diamond" ? cTID("Dmnd") : cTID("Lnr ");
    gradLayer.putEnumerated(cTID("Type"), cTID("GrdT"), gTypeId);
    gradLayer.putUnitDouble(cTID("Scl "), cTID("#Prc"), Number(a.scale !== undefined ? a.scale : 100));
    gradLayer.putBoolean(cTID("Rvrs"), Boolean(a.reverse));
    gradLayer.putBoolean(cTID("Dthr"), true);

    var grad = new ActionDescriptor();
    grad.putString(cTID("Nm  "), String(a.name || "MCP Gradient"));
    grad.putEnumerated(cTID("GrdF"), cTID("GrdF"), cTID("CstS"));
    grad.putDouble(cTID("Intr"), 4096);
    var clrList = new ActionList();
    var trnList = new ActionList();
    for (var i = 0; i < stops.length; i++) {
      var st = stops[i];
      var loc = Math.round(clamp(st.position !== undefined ? st.position : (i * 100 / Math.max(1, stops.length - 1)), 0, 100) * 40.96);
      var cs = new ActionDescriptor();
      cs.putObject(cTID("Clr "), cTID("RGBC"), makeRgbDesc(st.color || "#000000"));
      cs.putEnumerated(cTID("Type"), cTID("Clry"), cTID("UsrS"));
      cs.putInteger(cTID("Lctn"), loc);
      cs.putInteger(cTID("Mdpn"), Number(st.midPoint || 50));
      clrList.putObject(cTID("Clrt"), cs);

      var ts = new ActionDescriptor();
      ts.putUnitDouble(cTID("Opct"), cTID("#Prc"), Number(st.opacity !== undefined ? st.opacity : 100));
      ts.putInteger(cTID("Lctn"), loc);
      ts.putInteger(cTID("Mdpn"), 50);
      trnList.putObject(cTID("TrnS"), ts);
    }
    grad.putList(cTID("Clrs"), clrList);
    grad.putList(cTID("Trns"), trnList);
    gradLayer.putObject(cTID("Grad"), cTID("Grdn"), grad);
    layerDesc.putObject(cTID("Type"), sTID("gradientLayer"), gradLayer);
    desc.putObject(cTID("Usng"), sTID("contentLayer"), layerDesc);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    var l = doc.activeLayer;
    if (a.name) l.name = String(a.name);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    if (a.blendMode) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    return serializeLayer(l);
  };

  HANDLERS["layer.create_group"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var parent = a && a.parent ? findLayer(doc, a.parent) : doc;
    var grp = parent.layerSets.add();
    grp.name = String((a && a.name) || "Group");
    if (a && a.layers && isArr(a.layers)) {
      for (var i = 0; i < a.layers.length; i++) {
        var child = findLayer(doc, a.layers[i]);
        child.move(grp, ElementPlacement.INSIDE);
      }
    }
    if (a && a.opacity !== undefined) grp.opacity = clamp(a.opacity, 0, 100);
    if (a && a.blendMode) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) grp.blendMode = bm;
    }
    return serializeLayer(grp);
  };

  HANDLERS["layer.ungroup"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var grp = findLayer(doc, a.layer);
    if (grp.typename !== "LayerSet") throw new Error("Target is not a LayerSet");
    var moved = 0;
    while (grp.layers.length > 0) {
      grp.layers[0].move(grp, ElementPlacement.PLACEBEFORE);
      moved++;
    }
    grp.remove();
    return { ungrouped: moved };
  };

  HANDLERS["layer.delete"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var name = l.name;
    l.remove();
    return { deleted: name };
  };

  HANDLERS["layer.duplicate"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var dup = l.duplicate();
    if (a.newName) dup.name = String(a.newName);
    if (a.dx || a.dy) dup.translate(UnitValue(Number(a.dx || 0), "px"), UnitValue(Number(a.dy || 0), "px"));
    return serializeLayer(dup);
  };

  HANDLERS["layer.rename"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    l.name = String(a.name);
    return serializeLayer(l);
  };

  HANDLERS["layer.select"] = function (a) {
    var doc = activeDoc(a && a.doc);
    if (a.layers && isArr(a.layers) && a.layers.length > 0) {
      for (var i = 0; i < a.layers.length; i++) {
        var l = findLayer(doc, a.layers[i]);
        selectLayerById(l.id, i > 0);
      }
      return { selectedCount: a.layers.length };
    }
    var single = selectLayer(doc, a.layer);
    return serializeLayer(single);
  };

  HANDLERS["layer.set_props"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    if (a.name !== undefined) l.name = String(a.name);
    if (a.visible !== undefined) l.visible = Boolean(a.visible);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    if (a.fillOpacity !== undefined && l.typename === "ArtLayer") l.fillOpacity = clamp(a.fillOpacity, 0, 100);
    if (a.blendMode !== undefined) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    if (a.locked !== undefined) l.allLocked = Boolean(a.locked);
    if (a.grouped !== undefined && l.typename === "ArtLayer") l.grouped = Boolean(a.grouped);
    return serializeLayer(l);
  };

  HANDLERS["layer.move_order"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var pos = String(a.position || "front").toLowerCase();
    if (pos === "into_group" && a.target) {
      var g = findLayer(doc, a.target);
      l.move(g, ElementPlacement.INSIDE);
    } else if (pos === "before" && a.target) {
      l.move(findLayer(doc, a.target), ElementPlacement.PLACEBEFORE);
    } else if (pos === "after" && a.target) {
      l.move(findLayer(doc, a.target), ElementPlacement.PLACEAFTER);
    } else if (pos === "front" || pos === "top") {
      l.move(doc, ElementPlacement.PLACEATBEGINNING);
    } else if (pos === "back" || pos === "bottom") {
      var last = doc.layers[doc.layers.length - 1];
      if (last.isBackgroundLayer) {
        l.move(last, ElementPlacement.PLACEBEFORE);
      } else {
        l.move(doc, ElementPlacement.PLACEATEND);
      }
    } else {
      doc.activeLayer = l;
      var d = new ActionDescriptor();
      var r1 = new ActionReference();
      r1.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
      d.putReference(cTID("null"), r1);
      var r2 = new ActionReference();
      r2.putEnumerated(cTID("Lyr "), cTID("Ordn"), pos === "forward" ? cTID("Nxt ") : cTID("Prvs"));
      d.putReference(cTID("T   "), r2);
      executeAction(cTID("move"), d, DialogModes.NO);
    }
    return serializeLayer(l);
  };

  HANDLERS["layer.move_by"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    l.translate(UnitValue(Number(a.dx || 0), "px"), UnitValue(Number(a.dy || 0), "px"));
    return serializeLayer(l);
  };

  HANDLERS["layer.set_bounds"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var cur = getLayerBoundsPx(l);
    if (a.width !== undefined || a.height !== undefined) {
      var sx = a.width !== undefined && cur.width > 0 ? (Number(a.width) / cur.width) * 100 : 100;
      var sy = a.height !== undefined && cur.height > 0 ? (Number(a.height) / cur.height) * 100 : sx;
      if (a.width === undefined && a.height !== undefined) sx = sy;
      l.resize(sx, sy, AnchorPosition.TOPLEFT);
    }
    var after = getLayerBoundsPx(l);
    var tx = a.x !== undefined ? (Number(a.x) - after.x) : 0;
    var ty = a.y !== undefined ? (Number(a.y) - after.y) : 0;
    if (tx !== 0 || ty !== 0) l.translate(UnitValue(tx, "px"), UnitValue(ty, "px"));
    return serializeLayer(l);
  };

  HANDLERS["layer.resize"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var sx = Number(a.scaleX !== undefined ? a.scaleX : (a.scale !== undefined ? a.scale : 100));
    var sy = Number(a.scaleY !== undefined ? a.scaleY : sx);
    l.resize(sx, sy, resolveAnchor(a.anchor));
    return serializeLayer(l);
  };

  HANDLERS["layer.rotate"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    l.rotate(Number(a.angle || 0), resolveAnchor(a.anchor));
    return serializeLayer(l);
  };

  HANDLERS["layer.flip"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var vertical = String(a.axis || "horizontal").toLowerCase() === "vertical";
    l.resize(vertical ? 100 : -100, vertical ? -100 : 100, AnchorPosition.MIDDLECENTER);
    return serializeLayer(l);
  };

  HANDLERS["layer.rasterize"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    l.rasterize(RasterizeType.ENTIRELAYER);
    return serializeLayer(l);
  };

  HANDLERS["layer.merge_down"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var merged = l.merge();
    return serializeLayer(merged);
  };

  HANDLERS["layer.set_clipping_mask"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    l.grouped = a.enabled !== false;
    return serializeLayer(l);
  };

  HANDLERS["smart_object.convert"] = function (a) {
    var doc = activeDoc(a && a.doc);
    selectLayer(doc, a && a.layer);
    executeAction(sTID("newPlacedLayer"), new ActionDescriptor(), DialogModes.NO);
    return serializeLayer(doc.activeLayer);
  };

  HANDLERS["smart_object.place_embedded"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var f = new File(String(a.path).replace(/\\/g, "/"));
    if (!f.exists) throw new Error("Image file not found: " + f.fsName);
    var desc = new ActionDescriptor();
    desc.putPath(cTID("null"), f);
    desc.putEnumerated(cTID("FTcs"), cTID("QCSt"), cTID("Qcsa"));
    executeAction(cTID("Plc "), desc, DialogModes.NO);
    var l = doc.activeLayer;
    if (a.name) l.name = String(a.name);
    if (a.x !== undefined || a.y !== undefined || a.width !== undefined || a.height !== undefined) {
      return HANDLERS["layer.set_bounds"]({ doc: a.doc, layer: l.id, x: a.x, y: a.y, width: a.width, height: a.height });
    }
    return serializeLayer(l);
  };

  HANDLERS["smart_object.place_linked"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var f = new File(String(a.path).replace(/\\/g, "/"));
    if (!f.exists) throw new Error("Image file not found: " + f.fsName);
    var desc = new ActionDescriptor();
    desc.putPath(cTID("null"), f);
    desc.putBoolean(cTID("Lnkd"), true);
    desc.putEnumerated(cTID("FTcs"), cTID("QCSt"), cTID("Qcsa"));
    executeAction(cTID("Plc "), desc, DialogModes.NO);
    var l = doc.activeLayer;
    if (a.name) l.name = String(a.name);
    if (a.x !== undefined || a.y !== undefined || a.width !== undefined || a.height !== undefined) {
      return HANDLERS["layer.set_bounds"]({ doc: a.doc, layer: l.id, x: a.x, y: a.y, width: a.width, height: a.height });
    }
    return serializeLayer(l);
  };

  HANDLERS["smart_object.replace_contents"] = function (a) {
    var doc = activeDoc(a && a.doc);
    selectLayer(doc, a && a.layer);
    var f = new File(String(a.path).replace(/\\/g, "/"));
    if (!f.exists) throw new Error("Replacement file not found: " + f.fsName);
    var desc = new ActionDescriptor();
    desc.putPath(cTID("null"), f);
    executeAction(sTID("placedLayerReplaceContents"), desc, DialogModes.NO);
    return serializeLayer(doc.activeLayer);
  };

  HANDLERS["smart_object.edit_contents"] = function (a) {
    var doc = activeDoc(a && a.doc);
    selectLayer(doc, a && a.layer);
    executeAction(sTID("placedLayerEditContents"), new ActionDescriptor(), DialogModes.NO);
    return { activeDocument: app.activeDocument.name };
  };

  HANDLERS["smart_object.update_modified"] = function (a) {
    activeDoc(a && a.doc);
    executeAction(sTID("placedLayerUpdateAllModified"), new ActionDescriptor(), DialogModes.NO);
    return { updated: true };
  };

  HANDLERS["smart_object.rasterize"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a && a.layer);
    l.rasterize(RasterizeType.ENTIRELAYER);
    return serializeLayer(l);
  };

  function applyTextProps(ti, a) {
    if (a.text !== undefined) ti.contents = String(a.text);
    if (a.font) {
      try { ti.font = resolveFontPostScript(a.font); } catch (e) {}
    }
    if (a.fontSize !== undefined) ti.size = UnitValue(Number(a.fontSize), "px");
    if (a.color !== undefined) ti.color = makeSolidColor(a.color);
    if (a.tracking !== undefined) ti.tracking = Number(a.tracking);
    if (a.leading !== undefined) {
      ti.useAutoLeading = false;
      ti.leading = UnitValue(Number(a.leading), "px");
    }
    if (a.fauxBold !== undefined) ti.fauxBold = Boolean(a.fauxBold);
    if (a.fauxItalic !== undefined) ti.fauxItalic = Boolean(a.fauxItalic);
    if (a.allCaps) {
      var cap = resolveEnum(TextCase, ["ALLCAPS"]);
      if (cap !== undefined) ti.capitalization = cap;
    }
    if (a.justification !== undefined) {
      var j = resolveJustification(a.justification);
      if (j !== undefined) ti.justification = j;
    }
    if (a.antiAlias !== undefined) {
      var aaMap = { none: ["NONE"], sharp: ["SHARP"], crisp: ["CRISP"], strong: ["STRONG"], smooth: ["SMOOTH"] };
      var aa = resolveEnum(AntiAlias, aaMap[String(a.antiAlias).toLowerCase()] || ["SMOOTH"]);
      if (aa !== undefined) ti.antiAliasMethod = aa;
    }
  }

  HANDLERS["text.create_point"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = doc.artLayers.add();
    l.kind = LayerKind.TEXT;
    var ti = l.textItem;
    ti.kind = TextType.POINTTEXT;
    ti.position = [UnitValue(Number(a.x !== undefined ? a.x : 100), "px"), UnitValue(Number(a.y !== undefined ? a.y : 140), "px")];
    ti.contents = String(a.text || "Text");
    applyTextProps(ti, a);
    if (a.name) l.name = String(a.name);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    return serializeLayer(l);
  };

  HANDLERS["text.create_paragraph"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = doc.artLayers.add();
    l.kind = LayerKind.TEXT;
    var ti = l.textItem;
    ti.kind = TextType.PARAGRAPHTEXT;
    ti.position = [UnitValue(Number(a.x || 100), "px"), UnitValue(Number(a.y || 100), "px")];
    ti.width = UnitValue(Number(a.width || 600), "px");
    ti.height = UnitValue(Number(a.height || 300), "px");
    ti.contents = String(a.text || "");
    applyTextProps(ti, a);
    if (a.name) l.name = String(a.name);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    return serializeLayer(l);
  };

  HANDLERS["text.set_content"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    l.textItem.contents = String(a.text);
    return serializeLayer(l);
  };

  HANDLERS["text.set_style"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    applyTextProps(l.textItem, a);
    return serializeLayer(l);
  };

  HANDLERS["text.set_warp"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a.layer);
    var ti = l.textItem;
    var wk = String(a.style || "arc").toLowerCase();
    var wmap = {
      none: ["NONE"], arc: ["ARC"], arc_lower: ["ARCLOWER"], arc_upper: ["ARCUPPER"],
      arch: ["ARCH"], bulge: ["BULGE"], shell_lower: ["SHELLLOWER"], shell_upper: ["SHELLUPPER"],
      flag: ["FLAG"], wave: ["WAVE"], fish: ["FISH"], rise: ["RISE"], fisheye: ["FISHEYE"],
      inflate: ["INFLATE"], squeeze: ["SQUEEZE"], twist: ["TWIST"]
    };
    var ws = resolveEnum(WarpStyle, wmap[wk] || ["ARC"]);
    if (ws !== undefined) ti.warpStyle = ws;
    if (a.bend !== undefined) ti.warpBend = Number(a.bend);
    if (a.horizontalDistortion !== undefined) ti.warpHorizontalDistortion = Number(a.horizontalDistortion);
    if (a.verticalDistortion !== undefined) ti.warpVerticalDistortion = Number(a.verticalDistortion);
    return serializeLayer(l);
  };

  HANDLERS["text.convert_to_shape"] = function (a) {
    var doc = activeDoc(a && a.doc);
    selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(sTID("contentLayer"));
    desc.putReference(cTID("null"), ref);
    var fromRef = new ActionReference();
    fromRef.putEnumerated(cTID("TxLr"), cTID("Ordn"), cTID("Trgt"));
    desc.putReference(cTID("From"), fromRef);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    return serializeLayer(doc.activeLayer);
  };

  HANDLERS["text.rasterize"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a && a.layer);
    l.rasterize(RasterizeType.TEXTCONTENTS);
    return serializeLayer(l);
  };

  HANDLERS["text.list_fonts"] = function (a) {
    var q = a && a.query ? String(a.query).toLowerCase() : "";
    var limit = Number((a && a.limit) || 100);
    var out = [];
    for (var i = 0; i < app.fonts.length && out.length < limit; i++) {
      var f = app.fonts[i];
      if (!q || String(f.name).toLowerCase().indexOf(q) !== -1 || String(f.postScriptName).toLowerCase().indexOf(q) !== -1) {
        out.push({ postScriptName: f.postScriptName, name: f.name, family: f.family, style: f.style });
      }
    }
    return { totalInstalled: app.fonts.length, matched: out.length, fonts: out };
  };

  HANDLERS["text.replace_font"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var from = String(a.fromFont);
    var toPs = resolveFontPostScript(a.toFont);
    var all = collectAllLayers(doc, []);
    var count = 0;
    for (var i = 0; i < all.length; i++) {
      var l = all[i];
      if (l.typename === "ArtLayer" && String(l.kind).indexOf("TEXT") !== -1) {
        if (l.textItem.font === from) {
          l.textItem.font = toPs;
          count++;
        }
      }
    }
    return { replacedLayers: count, toFont: toPs };
  };

  HANDLERS["text.info"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = findLayer(doc, a && a.layer);
    var ti = l.textItem;
    return {
      layer: l.name,
      contents: ti.contents,
      kind: String(ti.kind),
      font: ti.font,
      size: toPx(ti.size),
      color: colorToHex(ti.color),
      tracking: ti.tracking,
      justification: String(ti.justification),
      bounds: getLayerBoundsPx(l)
    };
  };

  HANDLERS["shape.rect"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x = Number(a.x || 0), y = Number(a.y || 0);
    var w = Number(a.width || 300), h = Number(a.height || 200);
    var rectDesc = new ActionDescriptor();
    rectDesc.putUnitDouble(cTID("Top "), cTID("#Pxl"), y);
    rectDesc.putUnitDouble(cTID("Left"), cTID("#Pxl"), x);
    rectDesc.putUnitDouble(cTID("Btom"), cTID("#Pxl"), y + h);
    rectDesc.putUnitDouble(cTID("Rght"), cTID("#Pxl"), x + w);
    return serializeLayer(createVectorShapeAm(doc, cTID("Rctn"), rectDesc, a));
  };

  HANDLERS["shape.rounded_rect"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x = Number(a.x || 0), y = Number(a.y || 0);
    var w = Number(a.width || 300), h = Number(a.height || 200);
    var r = Number(a.radius !== undefined ? a.radius : 24);
    var rectDesc = new ActionDescriptor();
    rectDesc.putInteger(sTID("unitValueQuadVersion"), 1);
    rectDesc.putUnitDouble(cTID("Top "), cTID("#Pxl"), y);
    rectDesc.putUnitDouble(cTID("Left"), cTID("#Pxl"), x);
    rectDesc.putUnitDouble(cTID("Btom"), cTID("#Pxl"), y + h);
    rectDesc.putUnitDouble(cTID("Rght"), cTID("#Pxl"), x + w);
    rectDesc.putUnitDouble(sTID("topRight"), cTID("#Pxl"), Number(a.topRight !== undefined ? a.topRight : r));
    rectDesc.putUnitDouble(sTID("topLeft"), cTID("#Pxl"), Number(a.topLeft !== undefined ? a.topLeft : r));
    rectDesc.putUnitDouble(sTID("bottomLeft"), cTID("#Pxl"), Number(a.bottomLeft !== undefined ? a.bottomLeft : r));
    rectDesc.putUnitDouble(sTID("bottomRight"), cTID("#Pxl"), Number(a.bottomRight !== undefined ? a.bottomRight : r));
    return serializeLayer(createVectorShapeAm(doc, cTID("Rctn"), rectDesc, a));
  };

  HANDLERS["shape.ellipse"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x, y, w, h;
    if (a.cx !== undefined && a.cy !== undefined) {
      var rx = Number(a.rx || a.radius || 100);
      var ry = Number(a.ry || a.radius || rx);
      x = Number(a.cx) - rx;
      y = Number(a.cy) - ry;
      w = rx * 2;
      h = ry * 2;
    } else {
      x = Number(a.x || 0);
      y = Number(a.y || 0);
      w = Number(a.width || 200);
      h = Number(a.height || w);
    }
    var elDesc = new ActionDescriptor();
    elDesc.putUnitDouble(cTID("Top "), cTID("#Pxl"), y);
    elDesc.putUnitDouble(cTID("Left"), cTID("#Pxl"), x);
    elDesc.putUnitDouble(cTID("Btom"), cTID("#Pxl"), y + h);
    elDesc.putUnitDouble(cTID("Rght"), cTID("#Pxl"), x + w);
    return serializeLayer(createVectorShapeAm(doc, cTID("Elps"), elDesc, a));
  };

  HANDLERS["shape.polygon"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var cx = Number(a.cx !== undefined ? a.cx : 300);
    var cy = Number(a.cy !== undefined ? a.cy : 300);
    var r = Number(a.radius || 120);
    var sides = Math.max(3, Math.round(Number(a.sides || 6)));
    var pts = [];
    for (var i = 0; i < sides; i++) {
      var ang = (Math.PI * 2 * i) / sides - Math.PI / 2;
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }
    return HANDLERS["shape.custom_path"]({
      doc: a.doc, points: pts, closed: true, fill: a.fill, stroke: a.stroke,
      strokeWidth: a.strokeWidth, opacity: a.opacity, blendMode: a.blendMode,
      name: a.name || ("Polygon_" + sides)
    });
  };

  HANDLERS["shape.line"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x1 = Number(a.x1 || 0), y1 = Number(a.y1 || 0);
    var x2 = Number(a.x2 || 300), y2 = Number(a.y2 || 0);
    var lineDesc = new ActionDescriptor();
    var startD = new ActionDescriptor();
    startD.putUnitDouble(cTID("Hrzn"), cTID("#Pxl"), x1);
    startD.putUnitDouble(cTID("Vrtc"), cTID("#Pxl"), y1);
    var endD = new ActionDescriptor();
    endD.putUnitDouble(cTID("Hrzn"), cTID("#Pxl"), x2);
    endD.putUnitDouble(cTID("Vrtc"), cTID("#Pxl"), y2);
    lineDesc.putObject(cTID("Strt"), cTID("Pnt "), startD);
    lineDesc.putObject(cTID("End "), cTID("Pnt "), endD);
    lineDesc.putUnitDouble(cTID("Wdth"), cTID("#Pxl"), Number(a.weight || a.strokeWidth || 4));
    return serializeLayer(createVectorShapeAm(doc, cTID("Ln  "), lineDesc, {
      fill: a.color || a.stroke || a.fill || "#FFFFFF",
      name: a.name || "Line",
      opacity: a.opacity,
      blendMode: a.blendMode
    }));
  };

  function buildPathLayerFromSubpaths(doc, subpaths, a) {
    var spiList = [];
    for (var s = 0; s < subpaths.length; s++) {
      var sp = subpaths[s];
      if (!sp.points || sp.points.length < 2) continue;
      var spi = new SubPathInfo();
      spi.operation = ShapeOperation.SHAPEXOR;
      spi.closed = Boolean(sp.closed);
      var arr = [];
      for (var i = 0; i < sp.points.length; i++) {
        var pt = sp.points[i];
        var ppi = new PathPointInfo();
        ppi.kind = pt.smooth ? PointKind.SMOOTHPOINT : PointKind.CORNERPOINT;
        ppi.anchor = pt.anchor;
        ppi.leftDirection = pt.left || pt.anchor;
        ppi.rightDirection = pt.right || pt.anchor;
        arr.push(ppi);
      }
      spi.entireSubPath = arr;
      spiList.push(spi);
    }
    if (spiList.length === 0) throw new Error("No valid subpaths provided");
    var pathName = "__psmcp_path_" + new Date().getTime();
    var pItem = doc.pathItems.add(pathName, spiList);
    if (a.asWorkPathOnly) {
      if (a.name) pItem.name = String(a.name);
      return { pathName: pItem.name, subpathCount: spiList.length };
    }
    pItem.select();
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(sTID("contentLayer"));
    desc.putReference(cTID("null"), ref);
    var layerDesc = new ActionDescriptor();
    var typeDesc = new ActionDescriptor();
    typeDesc.putObject(cTID("Clr "), cTID("RGBC"), makeRgbDesc(a.fill || "#31A8FF"));
    layerDesc.putObject(cTID("Type"), sTID("solidColorLayer"), typeDesc);
    if (a.stroke && Number(a.strokeWidth || 0) > 0) {
      layerDesc.putObject(sTID("strokeStyle"), sTID("strokeStyle"), applyShapeStrokeDesc(a.stroke, Number(a.strokeWidth)));
    }
    desc.putObject(cTID("Usng"), sTID("contentLayer"), layerDesc);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    try { pItem.remove(); } catch (e) {}
    var l = doc.activeLayer;
    if (a.name) l.name = String(a.name);
    if (a.opacity !== undefined) l.opacity = clamp(a.opacity, 0, 100);
    if (a.blendMode) {
      var bm = resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    var res = serializeLayer(l);
    res.subpathCount = spiList.length;
    return res;
  }

  HANDLERS["shape.custom_path"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var pts = [];
    for (var i = 0; i < a.points.length; i++) {
      var p = a.points[i];
      if (isArr(p)) {
        pts.push({ anchor: [Number(p[0]), Number(p[1])], left: [Number(p[0]), Number(p[1])], right: [Number(p[0]), Number(p[1])], smooth: false });
      } else {
        pts.push({ anchor: p.anchor, left: p.left || p.anchor, right: p.right || p.anchor, smooth: Boolean(p.smooth) });
      }
    }
    return buildPathLayerFromSubpaths(doc, [{ points: pts, closed: a.closed !== false }], a);
  };

  HANDLERS["shape.from_svg_d"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var rawSubs = parseSvgPathData(String(a.d || ""));
    if (rawSubs.length === 0) throw new Error("SVG path d string produced no subpaths");
    var ox = Number(a.offsetX || 0);
    var oy = Number(a.offsetY || 0);
    var sc = Number(a.scale !== undefined ? a.scale : 1);
    var subs = [];
    for (var s = 0; s < rawSubs.length; s++) {
      var rSub = rawSubs[s];
      var tPts = [];
      for (var i = 0; i < rSub.points.length; i++) {
        var rp = rSub.points[i];
        tPts.push({
          anchor: [ox + rp.anchor[0] * sc, oy + rp.anchor[1] * sc],
          left: [ox + rp.left[0] * sc, oy + rp.left[1] * sc],
          right: [ox + rp.right[0] * sc, oy + rp.right[1] * sc],
          smooth: rp.smooth
        });
      }
      subs.push({ points: tPts, closed: rSub.closed });
    }
    return buildPathLayerFromSubpaths(doc, subs, a);
  };

  HANDLERS["shape.set_style"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    if (a.fill !== undefined && a.fill !== "none") {
      var desc = new ActionDescriptor();
      var ref = new ActionReference();
      ref.putEnumerated(sTID("contentLayer"), cTID("Ordn"), cTID("Trgt"));
      desc.putReference(cTID("null"), ref);
      var td = new ActionDescriptor();
      td.putObject(cTID("Clr "), cTID("RGBC"), makeRgbDesc(a.fill));
      desc.putObject(cTID("T   "), sTID("solidColorLayer"), td);
      executeAction(cTID("setd"), desc, DialogModes.NO);
    }
    if (a.stroke !== undefined) {
      var sdesc = new ActionDescriptor();
      var sref = new ActionReference();
      sref.putEnumerated(sTID("contentLayer"), cTID("Ordn"), cTID("Trgt"));
      sdesc.putReference(cTID("null"), sref);
      var stWrap = new ActionDescriptor();
      stWrap.putObject(sTID("strokeStyle"), sTID("strokeStyle"), applyShapeStrokeDesc(a.stroke === "none" ? null : a.stroke, Number(a.strokeWidth || 2)));
      sdesc.putObject(cTID("T   "), sTID("shapeStyle"), stWrap);
      executeAction(cTID("setd"), sdesc, DialogModes.NO);
    }
    return serializeLayer(l);
  };

  function makeLayerMaskAm(modeId) {
    var desc = new ActionDescriptor();
    desc.putClass(cTID("Nw  "), cTID("Chnl"));
    var ref = new ActionReference();
    ref.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Msk "));
    desc.putReference(cTID("At  "), ref);
    desc.putEnumerated(cTID("Usng"), cTID("UsrM"), modeId);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
  }

  HANDLERS["mask.add_reveal_all"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    makeLayerMaskAm(cTID("RvlA"));
    return { layer: l.name, mask: "reveal_all" };
  };

  HANDLERS["mask.add_hide_all"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    makeLayerMaskAm(cTID("HdAl"));
    return { layer: l.name, mask: "hide_all" };
  };

  HANDLERS["mask.add_from_selection"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    makeLayerMaskAm(a && a.hide ? cTID("HdSl") : cTID("RvlS"));
    return { layer: l.name, mask: a && a.hide ? "hide_selection" : "reveal_selection" };
  };

  HANDLERS["mask.delete"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Msk "));
    desc.putReference(cTID("null"), ref);
    desc.putBoolean(cTID("Aply"), false);
    executeAction(cTID("Dlt "), desc, DialogModes.NO);
    return { layer: l.name, deleted: true };
  };

  HANDLERS["mask.apply"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Msk "));
    desc.putReference(cTID("null"), ref);
    desc.putBoolean(cTID("Aply"), true);
    executeAction(cTID("Dlt "), desc, DialogModes.NO);
    return { layer: l.name, applied: true };
  };

  HANDLERS["mask.invert"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    var selDesc = new ActionDescriptor();
    var selRef = new ActionReference();
    selRef.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Msk "));
    selDesc.putReference(cTID("null"), selRef);
    selDesc.putBoolean(cTID("MkVs"), false);
    executeAction(cTID("slct"), selDesc, DialogModes.NO);
    executeAction(cTID("Invr"), new ActionDescriptor(), DialogModes.NO);
    return { layer: l.name, inverted: true };
  };

  HANDLERS["mask.set_enabled"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    desc.putReference(cTID("null"), ref);
    var props = new ActionDescriptor();
    props.putBoolean(cTID("UsrM"), a.enabled !== false);
    desc.putObject(cTID("T   "), cTID("Lyr "), props);
    executeAction(cTID("setd"), desc, DialogModes.NO);
    return { layer: l.name, maskEnabled: a.enabled !== false };
  };

  HANDLERS["mask.set_feather_density"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var l = selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    desc.putReference(cTID("null"), ref);
    var props = new ActionDescriptor();
    if (a.feather !== undefined) props.putUnitDouble(sTID("userMaskFeather"), cTID("#Pxl"), Number(a.feather));
    if (a.density !== undefined) props.putUnitDouble(sTID("userMaskDensity"), cTID("#Prc"), clamp(a.density, 0, 100));
    desc.putObject(cTID("T   "), cTID("Lyr "), props);
    executeAction(cTID("setd"), desc, DialogModes.NO);
    return { layer: l.name, feather: a.feather, density: a.density };
  };

  HANDLERS["selection.rect"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x = Number(a.x || 0), y = Number(a.y || 0);
    var w = Number(a.width || 200), h = Number(a.height || 200);
    var stKey = String(a.mode || "replace").toLowerCase();
    var st = stKey === "add" ? SelectionType.EXTEND : stKey === "subtract" ? SelectionType.DIMINISH : stKey === "intersect" ? SelectionType.INTERSECT : SelectionType.REPLACE;
    doc.selection.select([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], st, Number(a.feather || 0), a.antiAlias !== false);
    return { selected: "rect", x: x, y: y, width: w, height: h };
  };

  HANDLERS["selection.ellipse"] = function (a) {
    var doc = activeDoc(a && a.doc);
    var x = Number(a.x || 0), y = Number(a.y || 0);
    var w = Number(a.width || 200), h = Number(a.height || w);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putProperty(cTID("Chnl"), cTID("fsel"));
    desc.putReference(cTID("null"), ref);
    var el = new ActionDescriptor();
    el.putUnitDouble(cTID("Top "), cTID("#Pxl"), y);
    el.putUnitDouble(cTID("Left"), cTID("#Pxl"), x);
    el.putUnitDouble(cTID("Btom"), cTID("#Pxl"), y + h);
    el.putUnitDouble(cTID("Rght"), cTID("#Pxl"), x + w);
    desc.putObject(cTID("T   "), cTID("Elps"), el);
    desc.putUnitDouble(cTID("Fthr"), cTID("#Pxl"), Number(a.feather || 0));
    desc.putBoolean(cTID("AntA"), a.antiAlias !== false);
    executeAction(cTID("setd"), desc, DialogModes.NO);
    return { selected: "ellipse", x: x, y: y, width: w, height: h };
  };

  HANDLERS["selection.polygon"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.select(a.points, SelectionType.REPLACE, Number(a.feather || 0), a.antiAlias !== false);
    return { selected: "polygon", pointCount: a.points.length };
  };

  HANDLERS["selection.all"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.selectAll();
    return { selected: "all" };
  };

  HANDLERS["selection.deselect"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.deselect();
    return { deselected: true };
  };

  HANDLERS["selection.invert"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.invert();
    return { inverted: true };
  };

  HANDLERS["selection.feather"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.feather(UnitValue(Number(a.radius || 10), "px"));
    return { feather: Number(a.radius || 10) };
  };

  HANDLERS["selection.expand"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.expand(UnitValue(Number(a.pixels || 5), "px"));
    return { expanded: Number(a.pixels || 5) };
  };

  HANDLERS["selection.contract"] = function (a) {
    var doc = activeDoc(a && a.doc);
    doc.selection.contract(UnitValue(Number(a.pixels || 5), "px"));
    return { contracted: Number(a.pixels || 5) };
  };

  HANDLERS["selection.select_subject"] = function (a) {
    activeDoc(a && a.doc);
    var desc = new ActionDescriptor();
    desc.putBoolean(sTID("sampleAllLayers"), Boolean(a && a.sampleAllLayers));
    executeAction(sTID("autoCutout"), desc, DialogModes.NO);
    return { selected: "subject" };
  };

  HANDLERS["selection.bounds"] = function (a) {
    var doc = activeDoc(a && a.doc);
    try {
      var b = doc.selection.bounds;
      var l = toPx(b[0]), t = toPx(b[1]), r = toPx(b[2]), bt = toPx(b[3]);
      return { hasSelection: true, x: l, y: t, width: r - l, height: bt - t };
    } catch (e) {
      return { hasSelection: false };
    }
  };

  HANDLERS["selection.fill"] = function (a) {
    var doc = activeDoc(a && a.doc);
    if (a.layer) selectLayer(doc, a.layer);
    var bm = a.blendMode ? resolveBlendMode(a.blendMode) : ColorBlendMode.NORMAL;
    doc.selection.fill(makeSolidColor(a.color || "#FFFFFF"), bm, clamp(a.opacity !== undefined ? a.opacity : 100, 0, 100), Boolean(a.preserveTransparency));
    return { filled: true };
  };

  HANDLERS["selection.stroke"] = function (a) {
    var doc = activeDoc(a && a.doc);
    if (a.layer) selectLayer(doc, a.layer);
    var locKey = String(a.location || "center").toLowerCase();
    var loc = locKey === "inside" ? StrokeLocation.INSIDE : locKey === "outside" ? StrokeLocation.OUTSIDE : StrokeLocation.CENTER;
    doc.selection.stroke(makeSolidColor(a.color || "#FFFFFF"), Number(a.width || 4), loc, ColorBlendMode.NORMAL, clamp(a.opacity !== undefined ? a.opacity : 100, 0, 100), false);
    return { stroked: true, width: Number(a.width || 4) };
  };

  function executeSingle(op, args) {
    var fn = HANDLERS[op];
    if (typeof fn !== "function") throw new Error("Unknown operation: " + op);
    return fn(args || {});
  }

  function handleRequest(payloadStr) {
    var started = new Date().getTime();
    var prevDialogs = null;
    var prevRuler = null;
    var prevType = null;
    try {
      prevDialogs = app.displayDialogs;
      app.displayDialogs = DialogModes.NO;
    } catch (e) {}
    try {
      prevRuler = app.preferences.rulerUnits;
      app.preferences.rulerUnits = Units.PIXELS;
    } catch (e) {}
    try {
      prevType = app.preferences.typeUnits;
      app.preferences.typeUnits = TypeUnits.PIXELS;
    } catch (e) {}

    try {
      var req = jsonParse(payloadStr);
      var mode = req.mode || "single";

      if (mode === "eval") {
        var evalOut = eval(String(req.code || ""));
        return jsonStringify({
          ok: true,
          result: evalOut === undefined ? null : evalOut,
          context: snapshotContext(),
          durationMs: new Date().getTime() - started
        });
      }

      if (mode === "batch") {
        var ops = req.operations || [];
        var stopOnError = req.stopOnError !== false;
        var results = [];
        var failed = 0;
        for (var i = 0; i < ops.length; i++) {
          var step = ops[i];
          try {
            var r = executeSingle(String(step.operation || ""), step.args || {});
            results.push({ index: i, operation: step.operation, ok: true, result: r });
          } catch (stepErr) {
            failed++;
            results.push({
              index: i,
              operation: step.operation,
              ok: false,
              error: String(stepErr && stepErr.message ? stepErr.message : stepErr)
            });
            if (stopOnError) break;
          }
        }
        return jsonStringify({
          ok: failed === 0,
          total: ops.length,
          executed: results.length,
          failed: failed,
          results: results,
          context: snapshotContext(),
          durationMs: new Date().getTime() - started
        });
      }

      var op = String(req.operation || "");
      var singleRes = executeSingle(op, req.args || {});
      return jsonStringify({
        ok: true,
        operation: op,
        result: singleRes,
        context: snapshotContext(),
        durationMs: new Date().getTime() - started
      });
    } catch (err) {
      return jsonStringify({
        ok: false,
        error: String(err && err.message ? err.message : err),
        line: err && err.line ? err.line : null,
        context: snapshotContext(),
        durationMs: new Date().getTime() - started
      });
    } finally {
      try { if (prevRuler !== null) app.preferences.rulerUnits = prevRuler; } catch (e) {}
      try { if (prevType !== null) app.preferences.typeUnits = prevType; } catch (e) {}
      try { if (prevDialogs !== null) app.displayDialogs = prevDialogs; } catch (e) {}
    }
  }

  globalObj.__PSMCP__ = {
    version: "0.1.0",
    handle: handleRequest,
    stringify: jsonStringify,
    parse: jsonParse,
    register: function (name, fn) {
      HANDLERS[name] = fn;
    },
    exec: executeSingle,
    listOps: function () {
      var names = [];
      for (var k in HANDLERS) {
        if (HANDLERS.hasOwnProperty(k)) names.push(k);
      }
      return names;
    },
    util: {
      isArr: isArr,
      cTID: cTID,
      sTID: sTID,
      clamp: clamp,
      toPx: toPx,
      resolveEnum: resolveEnum,
      resolveBlendMode: resolveBlendMode,
      resolveBlendAmId: resolveBlendAmId,
      resolveAnchor: resolveAnchor,
      resolveFontPostScript: resolveFontPostScript,
      ensureParentFolder: ensureParentFolder,
      parseRgb: parseRgb,
      makeSolidColor: makeSolidColor,
      makeRgbDesc: makeRgbDesc,
      rgbToHex: rgbToHex,
      colorToHex: colorToHex,
      activeDoc: activeDoc,
      findLayer: findLayer,
      selectLayer: selectLayer,
      selectLayerById: selectLayerById,
      collectAllLayers: collectAllLayers,
      getLayerBoundsPx: getLayerBoundsPx,
      serializeLayer: serializeLayer
    }
  };
})($.global);
