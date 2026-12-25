(function (globalObj) {
  var PS = globalObj.__PSMCP__;
  if (!PS) return;
  var U = PS.util;
  var reg = PS.register;
  var cTID = U.cTID;
  var sTID = U.sTID;

  function createAdjustmentLayer(doc, typeId, adjDesc, a) {
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(cTID("AdjL"));
    desc.putReference(cTID("null"), ref);
    var layerDesc = new ActionDescriptor();
    layerDesc.putObject(cTID("Type"), typeId, adjDesc);
    desc.putObject(cTID("Usng"), cTID("AdjL"), layerDesc);
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    var l = doc.activeLayer;
    if (a && a.name) l.name = String(a.name);
    if (a && a.opacity !== undefined) l.opacity = U.clamp(a.opacity, 0, 100);
    if (a && a.blendMode) {
      var bm = U.resolveBlendMode(a.blendMode);
      if (bm !== undefined) l.blendMode = bm;
    }
    if (a && a.clipToBelow) l.grouped = true;
    return U.serializeLayer(l);
  }

  reg("adjustment.levels", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putEnumerated(sTID("presetKind"), sTID("presetKindType"), sTID("presetKindCustom"));
    var list = new ActionList();
    var ch = new ActionDescriptor();
    var chRef = new ActionReference();
    chRef.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Cmps"));
    ch.putReference(cTID("Chnl"), chRef);
    var inList = new ActionList();
    inList.putInteger(Math.round(U.clamp(a.inputBlack !== undefined ? a.inputBlack : 0, 0, 253)));
    inList.putInteger(Math.round(U.clamp(a.inputWhite !== undefined ? a.inputWhite : 255, 2, 255)));
    ch.putList(cTID("Inpt"), inList);
    ch.putDouble(cTID("Gmm "), Number(a.gamma !== undefined ? a.gamma : 1.0));
    if (a.outputBlack !== undefined || a.outputWhite !== undefined) {
      var outList = new ActionList();
      outList.putInteger(Math.round(U.clamp(a.outputBlack !== undefined ? a.outputBlack : 0, 0, 255)));
      outList.putInteger(Math.round(U.clamp(a.outputWhite !== undefined ? a.outputWhite : 255, 0, 255)));
      ch.putList(cTID("Otpt"), outList);
    }
    list.putObject(cTID("LvlA"), ch);
    adj.putList(cTID("Adjs"), list);
    return createAdjustmentLayer(doc, cTID("Lvls"), adj, a);
  });

  reg("adjustment.curves", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var pts = a.points || [[0, 0], [64, 54], [192, 206], [255, 255]];
    var adj = new ActionDescriptor();
    adj.putEnumerated(sTID("presetKind"), sTID("presetKindType"), sTID("presetKindCustom"));
    var adjList = new ActionList();
    var curveA = new ActionDescriptor();
    var chRef = new ActionReference();
    var chKey = String(a.channel || "composite").toLowerCase();
    var chId = chKey === "red" ? cTID("Rd  ") : chKey === "green" ? cTID("Grn ") : chKey === "blue" ? cTID("Bl  ") : cTID("Cmps");
    chRef.putEnumerated(cTID("Chnl"), cTID("Chnl"), chId);
    curveA.putReference(cTID("Chnl"), chRef);
    var pList = new ActionList();
    for (var i = 0; i < pts.length; i++) {
      var pd = new ActionDescriptor();
      pd.putDouble(cTID("Hrzn"), Number(pts[i][0]));
      pd.putDouble(cTID("Vrtc"), Number(pts[i][1]));
      pList.putObject(cTID("Pnt "), pd);
    }
    curveA.putList(cTID("Crv "), pList);
    adjList.putObject(cTID("CrvA"), curveA);
    adj.putList(cTID("Adjs"), adjList);
    return createAdjustmentLayer(doc, cTID("Crvs"), adj, a);
  });

  reg("adjustment.hue_saturation", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putEnumerated(sTID("presetKind"), sTID("presetKindType"), sTID("presetKindCustom"));
    adj.putBoolean(cTID("Clrz"), Boolean(a.colorize));
    var list = new ActionList();
    var item = new ActionDescriptor();
    item.putInteger(cTID("H   "), Math.round(U.clamp(a.hue || 0, -180, 180)));
    item.putInteger(cTID("Strt"), Math.round(U.clamp(a.saturation || 0, -100, 100)));
    item.putInteger(cTID("Lght"), Math.round(U.clamp(a.lightness || 0, -100, 100)));
    list.putObject(cTID("Hst2"), item);
    adj.putList(cTID("Adjs"), list);
    return createAdjustmentLayer(doc, cTID("HStr"), adj, a);
  });

  reg("adjustment.brightness_contrast", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putInteger(cTID("Brgh"), Math.round(U.clamp(a.brightness || 0, -150, 150)));
    adj.putInteger(cTID("Cntr"), Math.round(U.clamp(a.contrast || 0, -50, 100)));
    adj.putBoolean(sTID("useLegacy"), Boolean(a.legacy));
    return createAdjustmentLayer(doc, cTID("BrgC"), adj, a);
  });

  reg("adjustment.color_balance", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    function triple(arr) {
      var list = new ActionList();
      var v = U.isArr(arr) ? arr : [0, 0, 0];
      list.putInteger(Math.round(U.clamp(v[0] || 0, -100, 100)));
      list.putInteger(Math.round(U.clamp(v[1] || 0, -100, 100)));
      list.putInteger(Math.round(U.clamp(v[2] || 0, -100, 100)));
      return list;
    }
    adj.putList(cTID("ShdL"), triple(a.shadows));
    adj.putList(cTID("MdtL"), triple(a.midtones));
    adj.putList(cTID("HghL"), triple(a.highlights));
    adj.putBoolean(cTID("PrsL"), a.preserveLuminosity !== false);
    return createAdjustmentLayer(doc, cTID("ClrB"), adj, a);
  });

  reg("adjustment.vibrance", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putInteger(sTID("vibrance"), Math.round(U.clamp(a.vibrance || 0, -100, 100)));
    adj.putInteger(cTID("Strt"), Math.round(U.clamp(a.saturation || 0, -100, 100)));
    return createAdjustmentLayer(doc, sTID("vibrance"), adj, a);
  });

  reg("adjustment.black_and_white", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putEnumerated(sTID("presetKind"), sTID("presetKindType"), sTID("presetKindDefault"));
    adj.putInteger(cTID("Rd  "), Math.round(a.reds !== undefined ? a.reds : 40));
    adj.putInteger(cTID("Yllw"), Math.round(a.yellows !== undefined ? a.yellows : 60));
    adj.putInteger(cTID("Grn "), Math.round(a.greens !== undefined ? a.greens : 40));
    adj.putInteger(cTID("Cyn "), Math.round(a.cyans !== undefined ? a.cyans : 60));
    adj.putInteger(cTID("Bl  "), Math.round(a.blues !== undefined ? a.blues : 20));
    adj.putInteger(cTID("Mgnt"), Math.round(a.magentas !== undefined ? a.magentas : 80));
    adj.putBoolean(sTID("useTint"), Boolean(a.tint));
    return createAdjustmentLayer(doc, sTID("blackAndWhite"), adj, a);
  });

  reg("adjustment.photo_filter", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#EC8A00"));
    adj.putInteger(cTID("Dnst"), Math.round(U.clamp(a.density !== undefined ? a.density : 25, 1, 100)));
    adj.putBoolean(cTID("PrsL"), a.preserveLuminosity !== false);
    return createAdjustmentLayer(doc, sTID("photoFilter"), adj, a);
  });

  reg("adjustment.gradient_map", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var stops = a.stops || [{ color: "#0B1020", position: 0 }, { color: "#31A8FF", position: 50 }, { color: "#F8FAFC", position: 100 }];
    var adj = new ActionDescriptor();
    var grad = new ActionDescriptor();
    grad.putString(cTID("Nm  "), String(a.name || "Gradient Map"));
    grad.putEnumerated(cTID("GrdF"), cTID("GrdF"), cTID("CstS"));
    grad.putDouble(cTID("Intr"), 4096);
    var clrList = new ActionList();
    var trnList = new ActionList();
    for (var i = 0; i < stops.length; i++) {
      var st = stops[i];
      var loc = Math.round(U.clamp(st.position !== undefined ? st.position : (i * 100 / Math.max(1, stops.length - 1)), 0, 100) * 40.96);
      var cs = new ActionDescriptor();
      cs.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(st.color || "#000000"));
      cs.putEnumerated(cTID("Type"), cTID("Clry"), cTID("UsrS"));
      cs.putInteger(cTID("Lctn"), loc);
      cs.putInteger(cTID("Mdpn"), 50);
      clrList.putObject(cTID("Clrt"), cs);
      var ts = new ActionDescriptor();
      ts.putUnitDouble(cTID("Opct"), cTID("#Prc"), 100);
      ts.putInteger(cTID("Lctn"), loc);
      ts.putInteger(cTID("Mdpn"), 50);
      trnList.putObject(cTID("TrnS"), ts);
    }
    grad.putList(cTID("Clrs"), clrList);
    grad.putList(cTID("Trns"), trnList);
    adj.putObject(cTID("Grad"), cTID("Grdn"), grad);
    adj.putBoolean(cTID("Dthr"), true);
    adj.putBoolean(cTID("Rvrs"), Boolean(a.reverse));
    return createAdjustmentLayer(doc, cTID("GdMp"), adj, a);
  });

  reg("adjustment.exposure", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var adj = new ActionDescriptor();
    adj.putEnumerated(sTID("presetKind"), sTID("presetKindType"), sTID("presetKindCustom"));
    adj.putDouble(sTID("exposure"), Number(a.exposure || 0));
    adj.putDouble(cTID("Ofst"), Number(a.offset || 0));
    adj.putDouble(sTID("gammaCorrection"), Number(a.gamma !== undefined ? a.gamma : 1.0));
    return createAdjustmentLayer(doc, sTID("exposure"), adj, a);
  });

  function mergeLayerEffect(doc, layerRef, effectKey, effectClass, effectDesc) {
    var l = U.selectLayer(doc, layerRef);
    var lefx = null;
    try {
      var refGet = new ActionReference();
      refGet.putProperty(cTID("Prpr"), cTID("Lefx"));
      refGet.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
      var cur = executeActionGet(refGet);
      if (cur.hasKey(cTID("Lefx"))) {
        lefx = cur.getObjectValue(cTID("Lefx"));
      }
    } catch (e) {}
    if (!lefx) {
      lefx = new ActionDescriptor();
      lefx.putUnitDouble(cTID("Scl "), cTID("#Prc"), 100);
    }
    lefx.putObject(effectKey, effectClass, effectDesc);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putProperty(cTID("Prpr"), cTID("Lefx"));
    ref.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    desc.putReference(cTID("null"), ref);
    desc.putObject(cTID("T   "), cTID("Lefx"), lefx);
    executeAction(cTID("setd"), desc, DialogModes.NO);
    return l;
  }

  reg("style.drop_shadow", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "multiply"));
    d.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#000000"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 60, 0, 100));
    d.putBoolean(cTID("uglg"), Boolean(a.useGlobalLight));
    d.putUnitDouble(cTID("lagl"), cTID("#Ang"), Number(a.angle !== undefined ? a.angle : 120));
    d.putUnitDouble(cTID("Dstn"), cTID("#Pxl"), Number(a.distance !== undefined ? a.distance : 12));
    d.putUnitDouble(cTID("Ckmt"), cTID("#Pxl"), Number(a.spread || 0));
    d.putUnitDouble(cTID("blur"), cTID("#Pxl"), Number(a.size !== undefined ? a.size : 24));
    d.putUnitDouble(cTID("Nose"), cTID("#Prc"), Number(a.noise || 0));
    d.putBoolean(cTID("AntA"), false);
    d.putBoolean(sTID("layerConceals"), true);
    var l = mergeLayerEffect(doc, a && a.layer, cTID("DrSh"), cTID("DrSh"), d);
    return { layer: l.name, effect: "drop_shadow" };
  });

  reg("style.outer_glow", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "screen"));
    d.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#31A8FF"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 80, 0, 100));
    d.putEnumerated(cTID("GlwT"), cTID("BETE"), cTID("SfBL"));
    d.putUnitDouble(cTID("Ckmt"), cTID("#Pxl"), Number(a.spread || 0));
    d.putUnitDouble(cTID("blur"), cTID("#Pxl"), Number(a.size !== undefined ? a.size : 28));
    d.putUnitDouble(cTID("ShdN"), cTID("#Prc"), Number(a.noise || 0));
    d.putUnitDouble(cTID("Inpr"), cTID("#Prc"), Number(a.range || 50));
    var l = mergeLayerEffect(doc, a && a.layer, cTID("OrGl"), cTID("OrGl"), d);
    return { layer: l.name, effect: "outer_glow" };
  });

  reg("style.inner_glow", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "screen"));
    d.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#FFFFFF"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 50, 0, 100));
    d.putEnumerated(cTID("GlwT"), cTID("BETE"), cTID("SfBL"));
    d.putUnitDouble(cTID("Ckmt"), cTID("#Pxl"), Number(a.choke || 0));
    d.putUnitDouble(cTID("blur"), cTID("#Pxl"), Number(a.size !== undefined ? a.size : 16));
    d.putEnumerated(cTID("glwS"), cTID("IGSr"), String(a.source || "edge").toLowerCase() === "center" ? cTID("SrcC") : cTID("SrcE"));
    var l = mergeLayerEffect(doc, a && a.layer, cTID("IrGl"), cTID("IrGl"), d);
    return { layer: l.name, effect: "inner_glow" };
  });

  reg("style.stroke", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    var posKey = String(a.position || "outside").toLowerCase();
    var posId = posKey === "inside" ? cTID("InsF") : posKey === "center" ? cTID("CtrF") : cTID("OutF");
    d.putEnumerated(cTID("Styl"), cTID("FStl"), posId);
    d.putEnumerated(cTID("PntT"), cTID("FrFl"), cTID("SClr"));
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "normal"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 100, 0, 100));
    d.putUnitDouble(cTID("Sz  "), cTID("#Pxl"), Number(a.size !== undefined ? a.size : 3));
    d.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#FFFFFF"));
    var l = mergeLayerEffect(doc, a && a.layer, cTID("FrFX"), cTID("FrFX"), d);
    return { layer: l.name, effect: "stroke" };
  });

  reg("style.color_overlay", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "normal"));
    d.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#31A8FF"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 100, 0, 100));
    var l = mergeLayerEffect(doc, a && a.layer, cTID("SoFi"), cTID("SoFi"), d);
    return { layer: l.name, effect: "color_overlay" };
  });

  reg("style.gradient_overlay", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var stops = a.stops || [{ color: "#31A8FF", position: 0 }, { color: "#A855F7", position: 100 }];
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "normal"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 100, 0, 100));
    d.putUnitDouble(cTID("Angl"), cTID("#Ang"), Number(a.angle !== undefined ? a.angle : 90));
    d.putEnumerated(cTID("Type"), cTID("GrdT"), String(a.type || "linear").toLowerCase() === "radial" ? cTID("Rdl ") : cTID("Lnr "));
    d.putBoolean(cTID("Rvrs"), Boolean(a.reverse));
    d.putBoolean(cTID("Algn"), true);
    d.putUnitDouble(cTID("Scl "), cTID("#Prc"), Number(a.scale !== undefined ? a.scale : 100));
    var grad = new ActionDescriptor();
    grad.putString(cTID("Nm  "), "OverlayGrad");
    grad.putEnumerated(cTID("GrdF"), cTID("GrdF"), cTID("CstS"));
    grad.putDouble(cTID("Intr"), 4096);
    var clrList = new ActionList();
    var trnList = new ActionList();
    for (var i = 0; i < stops.length; i++) {
      var st = stops[i];
      var loc = Math.round(U.clamp(st.position !== undefined ? st.position : (i * 100 / Math.max(1, stops.length - 1)), 0, 100) * 40.96);
      var cs = new ActionDescriptor();
      cs.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(st.color || "#FFFFFF"));
      cs.putEnumerated(cTID("Type"), cTID("Clry"), cTID("UsrS"));
      cs.putInteger(cTID("Lctn"), loc);
      cs.putInteger(cTID("Mdpn"), 50);
      clrList.putObject(cTID("Clrt"), cs);
      var ts = new ActionDescriptor();
      ts.putUnitDouble(cTID("Opct"), cTID("#Prc"), 100);
      ts.putInteger(cTID("Lctn"), loc);
      ts.putInteger(cTID("Mdpn"), 50);
      trnList.putObject(cTID("TrnS"), ts);
    }
    grad.putList(cTID("Clrs"), clrList);
    grad.putList(cTID("Trns"), trnList);
    d.putObject(cTID("Grad"), cTID("Grdn"), grad);
    var l = mergeLayerEffect(doc, a && a.layer, cTID("GrFl"), cTID("GrFl"), d);
    return { layer: l.name, effect: "gradient_overlay" };
  });

  reg("style.bevel_emboss", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("hglM"), cTID("BlnM"), cTID("Scrn"));
    d.putObject(cTID("hglC"), cTID("RGBC"), U.makeRgbDesc(a.highlightColor || "#FFFFFF"));
    d.putUnitDouble(cTID("hglO"), cTID("#Prc"), U.clamp(a.highlightOpacity !== undefined ? a.highlightOpacity : 65, 0, 100));
    d.putEnumerated(cTID("sdwM"), cTID("BlnM"), cTID("Mltp"));
    d.putObject(cTID("sdwC"), cTID("RGBC"), U.makeRgbDesc(a.shadowColor || "#000000"));
    d.putUnitDouble(cTID("sdwO"), cTID("#Prc"), U.clamp(a.shadowOpacity !== undefined ? a.shadowOpacity : 55, 0, 100));
    d.putEnumerated(cTID("bvlT"), cTID("bvlT"), cTID("SfBL"));
    d.putEnumerated(cTID("bvlS"), cTID("BESl"), cTID("InrB"));
    d.putUnitDouble(cTID("srgR"), cTID("#Prc"), Number(a.depth !== undefined ? a.depth : 150));
    d.putUnitDouble(cTID("blur"), cTID("#Pxl"), Number(a.size !== undefined ? a.size : 8));
    d.putUnitDouble(cTID("Sftn"), cTID("#Pxl"), Number(a.soften || 0));
    d.putEnumerated(cTID("bvlD"), cTID("BESs"), cTID("In  "));
    d.putUnitDouble(cTID("lagl"), cTID("#Ang"), Number(a.angle !== undefined ? a.angle : 120));
    d.putUnitDouble(cTID("Lald"), cTID("#Ang"), Number(a.altitude !== undefined ? a.altitude : 30));
    var l = mergeLayerEffect(doc, a && a.layer, cTID("ebbl"), cTID("ebbl"), d);
    return { layer: l.name, effect: "bevel_emboss" };
  });

  reg("style.satin", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var d = new ActionDescriptor();
    d.putBoolean(cTID("enab"), true);
    d.putBoolean(sTID("present"), true);
    d.putBoolean(sTID("showInDialog"), true);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), U.resolveBlendAmId(a.blendMode || "multiply"));
    d.putObject(cTID("Clr "), cTID("RGBC"), U.makeRgbDesc(a.color || "#000000"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), U.clamp(a.opacity !== undefined ? a.opacity : 45, 0, 100));
    d.putUnitDouble(cTID("lagl"), cTID("#Ang"), Number(a.angle !== undefined ? a.angle : 19));
    d.putUnitDouble(cTID("Dstn"), cTID("#Pxl"), Number(a.distance !== undefined ? a.distance : 11));
    d.putUnitDouble(cTID("blur"), cTID("#Pxl"), Number(a.size !== undefined ? a.size : 14));
    d.putBoolean(cTID("Invr"), a.invert !== false);
    var l = mergeLayerEffect(doc, a && a.layer, cTID("ChFX"), cTID("ChFX"), d);
    return { layer: l.name, effect: "satin" };
  });

  reg("style.clear_effects", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    desc.putReference(cTID("null"), ref);
    executeAction(sTID("disableLayerFX"), desc, DialogModes.NO);
    return { layer: l.name, cleared: true };
  });

  reg("style.copy_effects", function (a) {
    var doc = U.activeDoc(a && a.doc);
    U.selectLayer(doc, a.fromLayer);
    executeAction(cTID("CpFX"), new ActionDescriptor(), DialogModes.NO);
    var toL = U.selectLayer(doc, a.toLayer);
    executeAction(cTID("PaFX"), new ActionDescriptor(), DialogModes.NO);
    return { from: a.fromLayer, to: toL.name };
  });

  reg("filter.gaussian_blur", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyGaussianBlur(Number(a.radius !== undefined ? a.radius : 8));
    return { layer: l.name, filter: "gaussian_blur", radius: Number(a.radius !== undefined ? a.radius : 8) };
  });

  reg("filter.motion_blur", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyMotionBlur(Number(a.angle || 0), Number(a.distance !== undefined ? a.distance : 25));
    return { layer: l.name, filter: "motion_blur" };
  });

  reg("filter.radial_blur", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var m = String(a.method || "spin").toLowerCase() === "zoom" ? RadialBlurMethod.ZOOM : RadialBlurMethod.SPIN;
    var q = String(a.quality || "good").toLowerCase() === "best" ? RadialBlurQuality.BEST : RadialBlurQuality.GOOD;
    l.applyRadialBlur(Number(a.amount || 20), m, q);
    return { layer: l.name, filter: "radial_blur" };
  });

  reg("filter.surface_blur", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    desc.putUnitDouble(cTID("Rds "), cTID("#Pxl"), Number(a.radius || 8));
    desc.putInteger(cTID("Thsh"), Math.round(U.clamp(a.threshold || 15, 2, 255)));
    executeAction(sTID("surfaceBlur"), desc, DialogModes.NO);
    return { layer: l.name, filter: "surface_blur" };
  });

  reg("filter.unsharp_mask", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyUnSharpMask(Number(a.amount !== undefined ? a.amount : 100), Number(a.radius !== undefined ? a.radius : 1.5), Math.round(Number(a.threshold || 0)));
    return { layer: l.name, filter: "unsharp_mask" };
  });

  reg("filter.smart_sharpen", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    desc.putUnitDouble(cTID("Amnt"), cTID("#Prc"), Number(a.amount !== undefined ? a.amount : 120));
    desc.putUnitDouble(cTID("Rds "), cTID("#Pxl"), Number(a.radius !== undefined ? a.radius : 1.5));
    desc.putUnitDouble(sTID("noiseReduction"), cTID("#Prc"), Number(a.reduceNoise || 10));
    desc.putEnumerated(cTID("blur"), sTID("blurType"), cTID("GsnB"));
    executeAction(sTID("smartSharpen"), desc, DialogModes.NO);
    return { layer: l.name, filter: "smart_sharpen" };
  });

  reg("filter.high_pass", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyHighPass(Number(a.radius !== undefined ? a.radius : 4));
    return { layer: l.name, filter: "high_pass" };
  });

  reg("filter.add_noise", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var dist = String(a.distribution || "gaussian").toLowerCase() === "uniform" ? NoiseDistribution.UNIFORM : NoiseDistribution.GAUSSIAN;
    l.applyAddNoise(Number(a.amount !== undefined ? a.amount : 8), dist, a.monochromatic !== false);
    return { layer: l.name, filter: "add_noise" };
  });

  reg("filter.median", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyMedianNoise(Number(a.radius !== undefined ? a.radius : 2));
    return { layer: l.name, filter: "median" };
  });

  reg("filter.dust_scratches", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyDustAndScratches(Number(a.radius || 2), Math.round(Number(a.threshold || 0)));
    return { layer: l.name, filter: "dust_scratches" };
  });

  reg("filter.twirl", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    l.applyTwirl(Number(a.angle !== undefined ? a.angle : 50));
    return { layer: l.name, filter: "twirl" };
  });

  reg("filter.mosaic", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    desc.putUnitDouble(cTID("ClSz"), cTID("#Pxl"), Number(a.cellSize !== undefined ? a.cellSize : 16));
    executeAction(cTID("Msc "), desc, DialogModes.NO);
    return { layer: l.name, filter: "mosaic" };
  });

  reg("filter.emboss", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    var desc = new ActionDescriptor();
    desc.putInteger(cTID("Angl"), Math.round(Number(a.angle !== undefined ? a.angle : 135)));
    desc.putInteger(cTID("Hght"), Math.round(Number(a.height !== undefined ? a.height : 3)));
    desc.putInteger(cTID("Amnt"), Math.round(Number(a.amount !== undefined ? a.amount : 100)));
    executeAction(cTID("Embs"), desc, DialogModes.NO);
    return { layer: l.name, filter: "emboss" };
  });

  reg("color.set_foreground", function (a) {
    app.foregroundColor = U.makeSolidColor(a.color);
    return { foreground: U.colorToHex(app.foregroundColor) };
  });

  reg("color.set_background", function (a) {
    app.backgroundColor = U.makeSolidColor(a.color);
    return { background: U.colorToHex(app.backgroundColor) };
  });

  reg("color.swap", function () {
    var fg = app.foregroundColor;
    app.foregroundColor = app.backgroundColor;
    app.backgroundColor = fg;
    return { foreground: U.colorToHex(app.foregroundColor), background: U.colorToHex(app.backgroundColor) };
  });

  reg("color.reset_default", function () {
    app.foregroundColor = U.makeSolidColor("#000000");
    app.backgroundColor = U.makeSolidColor("#FFFFFF");
    return { foreground: "#000000", background: "#FFFFFF" };
  });

  reg("color.sample_point", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var x = Number(a.x || 0), y = Number(a.y || 0);
    doc.colorSamplers.removeAll();
    var smp = doc.colorSamplers.add([UnitValue(x, "px"), UnitValue(y, "px")]);
    var hex = U.colorToHex(smp.color);
    var r = Math.round(smp.color.rgb.red);
    var g = Math.round(smp.color.rgb.green);
    var b = Math.round(smp.color.rgb.blue);
    smp.remove();
    return { x: x, y: y, hex: hex, r: r, g: g, b: b };
  });

  reg("color.fill_layer", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.selectLayer(doc, a && a.layer);
    doc.selection.selectAll();
    doc.selection.fill(U.makeSolidColor(a.color || "#000000"), ColorBlendMode.NORMAL, U.clamp(a.opacity !== undefined ? a.opacity : 100, 0, 100), Boolean(a.preserveTransparency));
    doc.selection.deselect();
    return { layer: l.name, color: U.colorToHex(U.makeSolidColor(a.color || "#000000")) };
  });

  reg("align.to_canvas", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.findLayer(doc, a && a.layer);
    var cw = U.toPx(doc.width), ch = U.toPx(doc.height);
    var margin = Number(a.margin || 0);
    var b = U.getLayerBoundsPx(l);
    var dx = 0, dy = 0;
    var h = String(a.horizontal || "none").toLowerCase();
    var v = String(a.vertical || "none").toLowerCase();
    if (h === "left") dx = margin - b.x;
    else if (h === "right") dx = (cw - margin - b.width) - b.x;
    else if (h === "center" || h === "center_x") dx = ((cw - b.width) / 2) - b.x;
    if (v === "top") dy = margin - b.y;
    else if (v === "bottom") dy = (ch - margin - b.height) - b.y;
    else if (v === "center" || v === "center_y") dy = ((ch - b.height) / 2) - b.y;
    if (dx !== 0 || dy !== 0) l.translate(UnitValue(dx, "px"), UnitValue(dy, "px"));
    return U.serializeLayer(l);
  });

  reg("align.layers", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var refs = a.layers || [];
    if (refs.length < 2) throw new Error("At least 2 layers required");
    var layers = [];
    var bounds = [];
    for (var i = 0; i < refs.length; i++) {
      var l = U.findLayer(doc, refs[i]);
      layers.push(l);
      bounds.push(U.getLayerBoundsPx(l));
    }
    var minX = bounds[0].x, maxR = bounds[0].right, minY = bounds[0].y, maxB = bounds[0].bottom;
    for (var j = 1; j < bounds.length; j++) {
      if (bounds[j].x < minX) minX = bounds[j].x;
      if (bounds[j].right > maxR) maxR = bounds[j].right;
      if (bounds[j].y < minY) minY = bounds[j].y;
      if (bounds[j].bottom > maxB) maxB = bounds[j].bottom;
    }
    var cx = (minX + maxR) / 2;
    var cy = (minY + maxB) / 2;
    var mode = String(a.mode || "center_x").toLowerCase();
    for (var k = 0; k < layers.length; k++) {
      var bk = bounds[k];
      var dx = 0, dy = 0;
      if (mode === "left") dx = minX - bk.x;
      else if (mode === "right") dx = maxR - bk.right;
      else if (mode === "center_x") dx = (cx - bk.width / 2) - bk.x;
      else if (mode === "top") dy = minY - bk.y;
      else if (mode === "bottom") dy = maxB - bk.bottom;
      else if (mode === "center_y") dy = (cy - bk.height / 2) - bk.y;
      if (dx !== 0 || dy !== 0) layers[k].translate(UnitValue(dx, "px"), UnitValue(dy, "px"));
    }
    return { aligned: layers.length, mode: mode };
  });

  reg("align.distribute", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var refs = a.layers || [];
    if (refs.length < 2) throw new Error("At least 2 layers required");
    var axis = String(a.axis || "horizontal").toLowerCase();
    var items = [];
    for (var i = 0; i < refs.length; i++) {
      var l = U.findLayer(doc, refs[i]);
      items.push({ l: l, b: U.getLayerBoundsPx(l) });
    }
    items.sort(function (p, q) { return axis === "vertical" ? (p.b.y - q.b.y) : (p.b.x - q.b.x); });
    if (a.gap !== undefined) {
      var gap = Number(a.gap);
      var cursor = axis === "vertical" ? items[0].b.bottom + gap : items[0].b.right + gap;
      for (var k = 1; k < items.length; k++) {
        if (axis === "vertical") {
          items[k].l.translate(UnitValue(0, "px"), UnitValue(cursor - items[k].b.y, "px"));
          cursor += items[k].b.height + gap;
        } else {
          items[k].l.translate(UnitValue(cursor - items[k].b.x, "px"), UnitValue(0, "px"));
          cursor += items[k].b.width + gap;
        }
      }
    } else if (items.length >= 3) {
      var startPos = axis === "vertical" ? items[0].b.y : items[0].b.x;
      var endPos = axis === "vertical" ? items[items.length - 1].b.y : items[items.length - 1].b.x;
      var step = (endPos - startPos) / (items.length - 1);
      for (var m = 1; m < items.length - 1; m++) {
        var target = startPos + step * m;
        if (axis === "vertical") items[m].l.translate(UnitValue(0, "px"), UnitValue(target - items[m].b.y, "px"));
        else items[m].l.translate(UnitValue(target - items[m].b.x, "px"), UnitValue(0, "px"));
      }
    }
    return { distributed: items.length, axis: axis };
  });

  reg("align.fit_to_canvas", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = U.findLayer(doc, a && a.layer);
    var cw = U.toPx(doc.width), ch = U.toPx(doc.height);
    var margin = Number(a.margin || 0);
    var tw = Math.max(1, cw - margin * 2);
    var th = Math.max(1, ch - margin * 2);
    var b = U.getLayerBoundsPx(l);
    if (b.width <= 0 || b.height <= 0) throw new Error("Layer has zero bounds");
    var mode = String(a.mode || "contain").toLowerCase();
    var sx = (tw / b.width) * 100;
    var sy = (th / b.height) * 100;
    if (mode === "contain") { var sMin = Math.min(sx, sy); sx = sMin; sy = sMin; }
    else if (mode === "cover") { var sMax = Math.max(sx, sy); sx = sMax; sy = sMax; }
    l.resize(sx, sy, AnchorPosition.MIDDLECENTER);
    var nb = U.getLayerBoundsPx(l);
    l.translate(UnitValue(((cw - nb.width) / 2) - nb.x, "px"), UnitValue(((ch - nb.height) / 2) - nb.y, "px"));
    return U.serializeLayer(l);
  });

  reg("guide.add", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var dir = String(a.orientation || "vertical").toLowerCase() === "horizontal" ? Direction.HORIZONTAL : Direction.VERTICAL;
    doc.guides.add(dir, UnitValue(Number(a.position || 0), "px"));
    return { count: doc.guides.length };
  });

  reg("guide.add_grid", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var cw = U.toPx(doc.width), ch = U.toPx(doc.height);
    var cols = Math.max(1, Number(a.cols || 12));
    var rows = Math.max(1, Number(a.rows || 6));
    var margin = Number(a.margin !== undefined ? a.margin : 64);
    var gutter = Number(a.gutter !== undefined ? a.gutter : 24);
    var colW = (cw - margin * 2 - gutter * (cols - 1)) / cols;
    var rowH = (ch - margin * 2 - gutter * (rows - 1)) / rows;
    for (var c = 0; c < cols; c++) {
      var gx = margin + c * (colW + gutter);
      doc.guides.add(Direction.VERTICAL, UnitValue(gx, "px"));
      doc.guides.add(Direction.VERTICAL, UnitValue(gx + colW, "px"));
    }
    for (var r = 0; r < rows; r++) {
      var gy = margin + r * (rowH + gutter);
      doc.guides.add(Direction.HORIZONTAL, UnitValue(gy, "px"));
      doc.guides.add(Direction.HORIZONTAL, UnitValue(gy + rowH, "px"));
    }
    return { guideCount: doc.guides.length, cols: cols, rows: rows };
  });

  reg("guide.clear", function (a) {
    var doc = U.activeDoc(a && a.doc);
    doc.guides.removeAll();
    return { guideCount: 0 };
  });

  reg("guide.list", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var out = [];
    for (var i = 0; i < doc.guides.length; i++) {
      out.push({ index: i, direction: String(doc.guides[i].direction), coordinate: Math.round(U.toPx(doc.guides[i].coordinate) * 100) / 100 });
    }
    return { count: out.length, guides: out };
  });

  reg("guide.remove", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var idx = Number(a.index);
    if (idx < 0 || idx >= doc.guides.length) throw new Error("Guide index out of range");
    doc.guides[idx].remove();
    return { remaining: doc.guides.length };
  });

  reg("channel.list", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var out = [];
    for (var i = 0; i < doc.channels.length; i++) {
      out.push({ index: i, name: doc.channels[i].name, kind: String(doc.channels[i].kind), visible: doc.channels[i].visible });
    }
    return { count: out.length, channels: out };
  });

  reg("channel.create_alpha", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var ch = doc.channels.add();
    if (a.name) ch.name = String(a.name);
    return { name: ch.name, kind: String(ch.kind) };
  });

  reg("channel.delete", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var ch = doc.channels.getByName(String(a.name));
    ch.remove();
    return { deleted: a.name };
  });

  reg("channel.save_selection", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var ch = doc.channels.add();
    if (a.name) ch.name = String(a.name);
    doc.selection.store(ch);
    return { channel: ch.name };
  });

  reg("history.undo", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var steps = Math.max(1, Number((a && a.steps) || 1));
    var curIdx = -1;
    for (var i = 0; i < doc.historyStates.length; i++) {
      if (doc.historyStates[i] === doc.activeHistoryState) { curIdx = i; break; }
    }
    var target = Math.max(0, curIdx - steps);
    doc.activeHistoryState = doc.historyStates[target];
    return { activeState: doc.activeHistoryState.name, index: target };
  });

  reg("history.redo", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var steps = Math.max(1, Number((a && a.steps) || 1));
    var curIdx = 0;
    for (var i = 0; i < doc.historyStates.length; i++) {
      if (doc.historyStates[i] === doc.activeHistoryState) { curIdx = i; break; }
    }
    var target = Math.min(doc.historyStates.length - 1, curIdx + steps);
    doc.activeHistoryState = doc.historyStates[target];
    return { activeState: doc.activeHistoryState.name, index: target };
  });

  reg("history.snapshot", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putClass(cTID("SnpS"));
    desc.putReference(cTID("null"), ref);
    var fromRef = new ActionReference();
    fromRef.putProperty(cTID("HstS"), cTID("CrnH"));
    desc.putReference(cTID("From"), fromRef);
    if (a && a.name) desc.putString(cTID("Nm  "), String(a.name));
    executeAction(cTID("Mk  "), desc, DialogModes.NO);
    return { snapshot: (a && a.name) || "Snapshot", totalStates: doc.historyStates.length };
  });

  reg("history.list", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var out = [];
    for (var i = 0; i < doc.historyStates.length; i++) {
      var hs = doc.historyStates[i];
      out.push({ index: i, name: hs.name, snapshot: Boolean(hs.snapshot), active: hs === doc.activeHistoryState });
    }
    return { count: out.length, states: out };
  });

  reg("history.revert", function (a) {
    var doc = U.activeDoc(a && a.doc);
    doc.activeHistoryState = doc.historyStates[0];
    return { revertedTo: doc.activeHistoryState.name };
  });

  reg("action.play", function (a) {
    app.doAction(String(a.action), String(a.set));
    return { played: a.action, set: a.set };
  });

  reg("action.list_sets", function () {
    var sets = [];
    var idx = 1;
    while (idx < 200) {
      try {
        var ref = new ActionReference();
        ref.putIndex(cTID("ASet"), idx);
        var desc = executeActionGet(ref);
        var setName = desc.getString(cTID("Nm  "));
        var count = desc.getInteger(cTID("NmbC"));
        var actions = [];
        for (var j = 1; j <= count; j++) {
          var aRef = new ActionReference();
          aRef.putIndex(cTID("Actn"), j);
          aRef.putIndex(cTID("ASet"), idx);
          var aDesc = executeActionGet(aRef);
          actions.push(aDesc.getString(cTID("Nm  ")));
        }
        sets.push({ name: setName, actions: actions });
        idx++;
      } catch (e) {
        break;
      }
    }
    return { count: sets.length, sets: sets };
  });

  reg("action.menu_command", function (a) {
    var id = typeof a.command === "number" ? a.command : sTID(String(a.command));
    app.runMenuItem(id);
    return { executed: a.command };
  });

  reg("export.png", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var f = U.ensureParentFolder(a.outPath);
    var opts = new ExportOptionsSaveForWeb();
    opts.format = SaveDocumentType.PNG;
    opts.PNG8 = false;
    opts.transparency = a.transparency !== false;
    opts.interlaced = false;
    opts.quality = 100;
    doc.exportDocument(f, ExportType.SAVEFORWEB, opts);
    return { path: f.fsName, exists: f.exists };
  });

  reg("export.jpg", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var f = U.ensureParentFolder(a.outPath);
    var opts = new ExportOptionsSaveForWeb();
    opts.format = SaveDocumentType.JPEG;
    opts.optimized = true;
    opts.quality = Math.round(U.clamp(a.quality !== undefined ? a.quality : 92, 1, 100));
    doc.exportDocument(f, ExportType.SAVEFORWEB, opts);
    return { path: f.fsName, exists: f.exists, quality: opts.quality };
  });

  reg("export.webp", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var f = U.ensureParentFolder(a.outPath);
    var desc = new ActionDescriptor();
    var wOpts = new ActionDescriptor();
    wOpts.putEnumerated(sTID("compression"), sTID("WebPCompression"), a.lossless ? sTID("compressionLossless") : sTID("compressionLossy"));
    wOpts.putInteger(cTID("Qlty"), Math.round(U.clamp(a.quality !== undefined ? a.quality : 90, 0, 100)));
    wOpts.putBoolean(sTID("includeXMPData"), false);
    wOpts.putBoolean(sTID("includeEXIFData"), false);
    wOpts.putBoolean(sTID("includePsExtras"), false);
    desc.putObject(cTID("As  "), sTID("WebPFormat"), wOpts);
    desc.putPath(cTID("In  "), f);
    desc.putBoolean(cTID("Cpy "), true);
    desc.putBoolean(cTID("LwCs"), true);
    executeAction(cTID("save"), desc, DialogModes.NO);
    return { path: f.fsName, exists: f.exists };
  });

  reg("export.psd", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var f = U.ensureParentFolder(a.outPath);
    var opts = new PhotoshopSaveOptions();
    opts.layers = a.layers !== false;
    opts.embedColorProfile = true;
    doc.saveAs(f, opts, true);
    return { path: f.fsName, exists: f.exists };
  });

  reg("export.pdf", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var f = U.ensureParentFolder(a.outPath);
    var opts = new PDFSaveOptions();
    opts.preserveEditing = Boolean(a.preserveEditing);
    if (a.preset) opts.presetFile = String(a.preset);
    doc.saveAs(f, opts, true);
    return { path: f.fsName, exists: f.exists };
  });

  reg("export.tiff", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var f = U.ensureParentFolder(a.outPath);
    var opts = new TiffSaveOptions();
    opts.layers = Boolean(a.layers);
    opts.imageCompression = TIFFEncoding.TIFFLZW;
    doc.saveAs(f, opts, true);
    return { path: f.fsName, exists: f.exists };
  });

  reg("export.layer_png", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var target = U.findLayer(doc, a.layer);
    var dup = doc.duplicate("__psmcp_layer_export", false);
    var all = U.collectAllLayers(dup, []);
    var matchName = target.name;
    for (var i = 0; i < all.length; i++) {
      if (all[i].typename === "ArtLayer") {
        all[i].visible = (all[i].name === matchName);
      }
    }
    var cur = dup.layers;
    for (var j = 0; j < cur.length; j++) {
      if (cur[j].typename === "LayerSet") cur[j].visible = true;
    }
    if (a.trim !== false) {
      try { dup.trim(TrimType.TRANSPARENT, true, true, true, true); } catch (e) {}
    }
    var f = U.ensureParentFolder(a.outPath);
    var opts = new ExportOptionsSaveForWeb();
    opts.format = SaveDocumentType.PNG;
    opts.PNG8 = false;
    opts.transparency = true;
    dup.exportDocument(f, ExportType.SAVEFORWEB, opts);
    dup.close(SaveOptions.DONOTSAVECHANGES);
    return { path: f.fsName, layer: target.name, exists: f.exists };
  });

  reg("audit.document", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var all = U.collectAllLayers(doc, []);
    var emptyLayers = [];
    var hiddenLayers = [];
    var smartObjects = [];
    var textLayers = [];
    var fonts = {};
    for (var i = 0; i < all.length; i++) {
      var l = all[i];
      if (!l.visible) hiddenLayers.push(l.name);
      if (l.typename === "LayerSet" && l.layers.length === 0) emptyLayers.push(l.name);
      if (l.typename === "ArtLayer") {
        var b = U.getLayerBoundsPx(l);
        if (b.width === 0 && b.height === 0 && String(l.kind).indexOf("NORMAL") !== -1) {
          emptyLayers.push(l.name);
        }
        if (String(l.kind).indexOf("SMARTOBJECT") !== -1) smartObjects.push(l.name);
        if (String(l.kind).indexOf("TEXT") !== -1) {
          textLayers.push(l.name);
          try {
            var fn = l.textItem.font;
            fonts[fn] = (fonts[fn] || 0) + 1;
          } catch (e) {}
        }
      }
    }
    var fontList = [];
    for (var fk in fonts) {
      if (fonts.hasOwnProperty(fk)) fontList.push({ font: fk, count: fonts[fk] });
    }
    var prof = null;
    try { prof = doc.colorProfileName; } catch (e) {}
    return {
      document: doc.name,
      width: Math.round(U.toPx(doc.width)),
      height: Math.round(U.toPx(doc.height)),
      resolution: doc.resolution,
      mode: String(doc.mode),
      bitsPerChannel: String(doc.bitsPerChannel),
      colorProfile: prof,
      totalLayers: all.length,
      smartObjectCount: smartObjects.length,
      textLayerCount: textLayers.length,
      emptyLayers: emptyLayers,
      hiddenLayers: hiddenLayers,
      fontsUsed: fontList,
      issues: emptyLayers.length
    };
  });

  reg("audit.palette", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var cw = U.toPx(doc.width), ch = U.toPx(doc.height);
    var steps = Math.min(8, Math.max(3, Number((a && a.grid) || 5)));
    var counts = {};
    doc.colorSamplers.removeAll();
    for (var gy = 0; gy < steps; gy++) {
      for (var gx = 0; gx < steps; gx++) {
        var px = Math.round(((gx + 0.5) / steps) * cw);
        var py = Math.round(((gy + 0.5) / steps) * ch);
        try {
          var s = doc.colorSamplers.add([UnitValue(px, "px"), UnitValue(py, "px")]);
          var hex = U.colorToHex(s.color);
          if (hex) counts[hex] = (counts[hex] || 0) + 1;
          s.remove();
        } catch (e) {}
      }
    }
    var list = [];
    for (var k in counts) {
      if (counts.hasOwnProperty(k)) list.push({ hex: k, count: counts[k] });
    }
    list.sort(function (p, q) { return q.count - p.count; });
    return { sampleCount: steps * steps, uniqueColors: list.length, colors: list.slice(0, 12) };
  });

  reg("design.create_thumbnail_template", function (a) {
    var preset = String((a && a.preset) || "youtube").toLowerCase();
    var w = Number((a && a.width) || (preset === "shorts" || preset === "reels" ? 1080 : preset === "square" ? 1080 : preset === "1080p" ? 1920 : 1280));
    var h = Number((a && a.height) || (preset === "shorts" || preset === "reels" ? 1920 : preset === "square" ? 1080 : preset === "1080p" ? 1080 : 720));
    PS.exec("doc.new", { width: w, height: h, resolution: 72, name: (a && a.name) || ("Thumbnail_" + preset), fill: "transparent" });
    PS.exec("layer.create_gradient_fill", {
      name: "Backdrop",
      type: "radial",
      scale: 135,
      stops: (a && a.stops) || [{ color: "#1A2236", position: 0 }, { color: "#090B11", position: 100 }]
    });
    var safeX = Math.round(w * 0.05);
    var safeY = Math.round(h * 0.06);
    var doc = U.activeDoc();
    doc.guides.add(Direction.VERTICAL, UnitValue(safeX, "px"));
    doc.guides.add(Direction.VERTICAL, UnitValue(w - safeX, "px"));
    doc.guides.add(Direction.VERTICAL, UnitValue(w / 2, "px"));
    doc.guides.add(Direction.HORIZONTAL, UnitValue(safeY, "px"));
    doc.guides.add(Direction.HORIZONTAL, UnitValue(h - safeY, "px"));
    doc.guides.add(Direction.HORIZONTAL, UnitValue(h / 2, "px"));
    return { document: doc.name, width: w, height: h, preset: preset, guides: doc.guides.length };
  });

  reg("design.create_vignette", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var cw = U.toPx(doc.width), ch = U.toPx(doc.height);
    var inset = Number((a && a.inset) !== undefined ? a.inset : Math.round(Math.min(cw, ch) * 0.08));
    var feather = Number((a && a.feather) !== undefined ? a.feather : Math.round(Math.min(cw, ch) * 0.16));
    PS.exec("selection.ellipse", { x: inset, y: inset, width: cw - inset * 2, height: ch - inset * 2, feather: feather });
    PS.exec("selection.invert", {});
    var l = PS.exec("layer.create_solid_color", {
      name: (a && a.name) || "Vignette",
      color: (a && a.color) || "#000000",
      opacity: (a && a.opacity) !== undefined ? a.opacity : 65,
      blendMode: "multiply"
    });
    PS.exec("selection.deselect", {});
    return l;
  });

  reg("design.create_cinematic_grade", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var look = String((a && a.look) || "teal_orange").toLowerCase();
    var grp = doc.layerSets.add();
    grp.name = String((a && a.name) || ("Grade_" + look));
    var c1 = PS.exec("adjustment.curves", { name: "Cinema_Contrast", points: [[0, 6], [64, 52], [192, 208], [255, 250]] });
    var l1 = U.findLayer(doc, c1.id);
    l1.move(grp, ElementPlacement.INSIDE);
    var sh = look === "noir" ? [0, 0, 0] : look === "cyberpunk" ? [-16, -6, 22] : [-12, 2, 14];
    var hi = look === "noir" ? [0, 0, 0] : look === "cyberpunk" ? [18, -8, 16] : [14, 4, -12];
    var c2 = PS.exec("adjustment.color_balance", { name: "Cinema_Tone", shadows: sh, midtones: [0, 0, 0], highlights: hi });
    var l2 = U.findLayer(doc, c2.id);
    l2.move(grp, ElementPlacement.INSIDE);
    var c3 = PS.exec("adjustment.vibrance", { name: "Cinema_Vibrance", vibrance: look === "noir" ? -80 : 18, saturation: look === "noir" ? -100 : 4 });
    var l3 = U.findLayer(doc, c3.id);
    l3.move(grp, ElementPlacement.INSIDE);
    if (a && a.opacity !== undefined) grp.opacity = U.clamp(a.opacity, 0, 100);
    return U.serializeLayer(grp);
  });

  reg("design.create_neon_glow_text", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var txt = PS.exec("text.create_point", {
      name: a.name || "NeonTitle",
      text: a.text || "PHOTOSHOP MCP",
      x: a.x !== undefined ? a.x : 120,
      y: a.y !== undefined ? a.y : 220,
      font: a.font || "SegoeUI-Bold",
      fontSize: a.fontSize || 92,
      color: a.color || "#FFFFFF",
      tracking: a.tracking !== undefined ? a.tracking : 30,
      allCaps: Boolean(a.allCaps),
      justification: a.justification || "left"
    });
    PS.exec("style.outer_glow", {
      layer: txt.id,
      color: a.glowColor || "#31A8FF",
      size: a.glowSize || 36,
      opacity: a.glowOpacity || 90,
      blendMode: "screen"
    });
    PS.exec("style.drop_shadow", {
      layer: txt.id,
      color: "#000000",
      distance: 10,
      size: 22,
      opacity: 75
    });
    if (a.strokeColor) {
      PS.exec("style.stroke", { layer: txt.id, color: a.strokeColor, size: a.strokeSize || 3, position: "outside" });
    }
    return U.serializeLayer(U.findLayer(doc, txt.id));
  });

  reg("design.create_glass_card", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var x = Number(a.x || 120), y = Number(a.y || 120);
    var w = Number(a.width || 480), h = Number(a.height || 260);
    var grp = doc.layerSets.add();
    grp.name = String(a.name || "GlassCard");
    var card = PS.exec("shape.rounded_rect", {
      name: "CardSurface",
      x: x, y: y, width: w, height: h,
      radius: a.radius !== undefined ? a.radius : 24,
      fill: a.fill || "#161E2E",
      opacity: a.opacity !== undefined ? a.opacity : 88
    });
    PS.exec("style.stroke", { layer: card.id, color: a.borderColor || "#31A8FF", size: a.borderWidth || 2, opacity: 65, position: "inside" });
    PS.exec("style.drop_shadow", { layer: card.id, color: "#000000", distance: 18, size: 38, opacity: 55 });
    U.findLayer(doc, card.id).move(grp, ElementPlacement.INSIDE);

    if (a.title) {
      var t = PS.exec("text.create_point", {
        name: "CardTitle",
        text: String(a.title),
        x: x + 36,
        y: y + 76,
        font: a.titleFont || "SegoeUI-Bold",
        fontSize: a.titleSize || 34,
        color: a.titleColor || "#F8FAFC"
      });
      U.findLayer(doc, t.id).move(grp, ElementPlacement.INSIDE);
    }
    if (a.subtitle) {
      var s = PS.exec("text.create_point", {
        name: "CardSubtitle",
        text: String(a.subtitle),
        x: x + 36,
        y: y + 124,
        font: a.subtitleFont || "SegoeUI",
        fontSize: a.subtitleSize || 20,
        color: a.subtitleColor || "#94A3B8"
      });
      U.findLayer(doc, s.id).move(grp, ElementPlacement.INSIDE);
    }
    return U.serializeLayer(grp);
  });

  reg("design.create_gradient_backdrop", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = PS.exec("layer.create_gradient_fill", {
      name: (a && a.name) || "Backdrop",
      type: (a && a.type) || "linear",
      angle: a && a.angle !== undefined ? a.angle : -35,
      scale: a && a.scale !== undefined ? a.scale : 100,
      stops: (a && a.stops) || [{ color: "#090D16", position: 0 }, { color: "#15233D", position: 100 }]
    });
    PS.exec("layer.move_order", { layer: l.id, position: "back" });
    return U.serializeLayer(U.findLayer(doc, l.id));
  });

  reg("design.create_film_grain", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var l = doc.artLayers.add();
    l.name = String((a && a.name) || "FilmGrain");
    doc.activeLayer = l;
    doc.selection.selectAll();
    doc.selection.fill(U.makeSolidColor("#808080"));
    doc.selection.deselect();
    l.applyAddNoise(Number((a && a.amount) !== undefined ? a.amount : 10), NoiseDistribution.GAUSSIAN, true);
    var bm = U.resolveBlendMode((a && a.blendMode) || "overlay");
    if (bm !== undefined) l.blendMode = bm;
    l.opacity = U.clamp((a && a.opacity) !== undefined ? a.opacity : 35, 0, 100);
    return U.serializeLayer(l);
  });

  reg("design.create_contact_border", function (a) {
    var doc = U.activeDoc(a && a.doc);
    var border = Number((a && a.border) !== undefined ? a.border : 48);
    var cw = U.toPx(doc.width), ch = U.toPx(doc.height);
    doc.resizeCanvas(UnitValue(cw + border * 2, "px"), UnitValue(ch + border * 2, "px"), AnchorPosition.MIDDLECENTER);
    var bg = PS.exec("layer.create_solid_color", { name: (a && a.name) || "FrameMatte", color: (a && a.color) || "#FFFFFF" });
    PS.exec("layer.move_order", { layer: bg.id, position: "back" });
    return { width: Math.round(U.toPx(doc.width)), height: Math.round(U.toPx(doc.height)), border: border };
  });
})($.global);
