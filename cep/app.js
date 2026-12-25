(function () {
  var STORAGE_KEY = "photoshop_mcp_bridge_port";
  var port = parseInt(localStorage.getItem(STORAGE_KEY) || "48741", 10);
  if (isNaN(port) || port < 1024 || port > 65535) port = 48741;

  var sessionId = "ps-" + Math.random().toString(36).slice(2, 10);
  var jobCount = 0;
  var running = true;
  var hostInfo = { version: "", year: 0, document: "" };

  var statusDot = document.getElementById("statusDot");
  var statusText = document.getElementById("statusText");
  var docText = document.getElementById("docText");
  var versionBadge = document.getElementById("versionBadge");
  var jobCountEl = document.getElementById("jobCount");
  var portInput = document.getElementById("portInput");
  var applyPortBtn = document.getElementById("applyPortBtn");
  var logBox = document.getElementById("logBox");

  portInput.value = String(port);

  function addLog(msg) {
    var ts = new Date().toTimeString().slice(0, 8);
    var div = document.createElement("div");
    div.textContent = "[" + ts + "] " + msg;
    logBox.appendChild(div);
    while (logBox.childNodes.length > 40) logBox.removeChild(logBox.firstChild);
    logBox.scrollTop = logBox.scrollHeight;
  }

  function setStatus(state, text) {
    statusDot.className = "dot " + state;
    statusText.textContent = text;
  }

  function evalHost(script) {
    return new Promise(function (resolve) {
      if (window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === "function") {
        window.__adobe_cep__.evalScript(script, function (res) {
          resolve(res);
        });
      } else {
        resolve('{"ok":false,"error":"CEP host unavailable"}');
      }
    });
  }

  function refreshHostInfo() {
    return evalHost("__PSMCP_HOST_INFO__()").then(function (raw) {
      try {
        var parsed = JSON.parse(raw);
        hostInfo.version = parsed.version || "";
        hostInfo.year = parsed.year || 0;
        hostInfo.document = parsed.document || "";
        versionBadge.textContent = hostInfo.year ? "PS " + hostInfo.year : "PS";
        docText.textContent = hostInfo.document || "No document";
      } catch (e) {}
    });
  }

  function runJob(job) {
    var started = Date.now();
    var chain = Promise.resolve();
    if (job.bootstrap) {
      chain = evalHost(job.bootstrap).then(function () {});
    }
    return chain.then(function () {
      var callCode = "__PSMCP_DISPATCH__(" + JSON.stringify(job.payload) + ")";
      return evalHost(callCode).then(function (raw) {
        var elapsed = Date.now() - started;
        jobCount += 1;
        jobCountEl.textContent = String(jobCount);
        addLog((job.kind || "job") + " (" + elapsed + "ms)");
        return fetch("http://127.0.0.1:" + port + "/result", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: job.id,
            sessionId: sessionId,
            raw: String(raw || ""),
            durationMs: elapsed
          })
        });
      });
    });
  }

  function pollLoop() {
    if (!running) return;
    refreshHostInfo().then(function () {
      var qs =
        "session=" + encodeURIComponent(sessionId) +
        "&year=" + encodeURIComponent(String(hostInfo.year || 0)) +
        "&version=" + encodeURIComponent(hostInfo.version || "") +
        "&document=" + encodeURIComponent(hostInfo.document || "");
      return fetch("http://127.0.0.1:" + port + "/poll?" + qs, { cache: "no-store" });
    }).then(function (res) {
      setStatus("ok", "Live");
      if (res.status === 204) return null;
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (job) {
      if (job && job.id) {
        return runJob(job);
      }
      return null;
    }).then(function () {
      setTimeout(pollLoop, 15);
    }).catch(function () {
      setStatus("err", "Waiting for server");
      setTimeout(pollLoop, 1200);
    });
  }

  applyPortBtn.addEventListener("click", function () {
    var next = parseInt(portInput.value, 10);
    if (!isNaN(next) && next >= 1024 && next <= 65535) {
      port = next;
      localStorage.setItem(STORAGE_KEY, String(port));
      addLog("Switched port to " + port);
    }
  });

  addLog("Bridge ready on 127.0.0.1:" + port);
  pollLoop();
})();
