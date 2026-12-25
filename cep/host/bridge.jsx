function __PSMCP_HOST_INFO__() {
  var ver = "";
  var year = 0;
  var docName = "";
  try {
    ver = String(app.version || "");
    var m = ver.match(/^(\d+)/);
    if (m) {
      var major = parseInt(m[1], 10);
      if (major >= 21) year = 1999 + major;
    }
    if (app.documents && app.documents.length > 0 && app.activeDocument) {
      docName = String(app.activeDocument.name || "");
    }
  } catch (e) {}
  var escDoc = docName.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  var escVer = ver.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return '{"version":"' + escVer + '","year":' + year + ',"document":"' + escDoc + '"}';
}

function __PSMCP_DISPATCH__(payloadStr) {
  if (!$.global.__PSMCP__ || typeof $.global.__PSMCP__.handle !== "function") {
    return '{"ok":false,"error":"ENGINE_NOT_LOADED"}';
  }
  return $.global.__PSMCP__.handle(payloadStr);
}
