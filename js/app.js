const tableBody = document.getElementById("leagueTableBody");
const searchInput = document.getElementById("leagueSearch");
const summary = document.getElementById("leagueSummary");
let leagues = [];

function parseCSV(source) {
  const text = source.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some(value => value.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some(value => value.trim() !== "")) rows.push(row);
  }
  if (rows.length < 2) throw new Error("CSVにデータ行がありません");

  const headers = rows[0].map(value => value.trim().toLowerCase());
  const countryIndex = headers.indexOf("country");
  const leagueIndex = headers.indexOf("league");
  const freeIndex = headers.indexOf("無料配信");
  const serviceIndex = headers.indexOf("配信サービス名");
  const urlIndex = headers.indexOf("url");
  if (countryIndex < 0 || leagueIndex < 0) {
    throw new Error("CSVのヘッダーに country / league がありません");
  }

  return rows.slice(1).map(values => ({
    country: (values[countryIndex] || "").trim(),
    league: (values[leagueIndex] || "").trim(),
    freeStatus: freeIndex < 0 ? "" : (values[freeIndex] || "").trim(),
    service: serviceIndex < 0 ? "" : (values[serviceIndex] || "").trim(),
    url: urlIndex < 0 ? "" : (values[urlIndex] || "").trim()
  })).filter(item => item.country || item.league);
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function appendCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "—";
  row.appendChild(cell);
  return cell;
}

function renderLeagues() {
  if (!tableBody || !searchInput) return;
  const query = searchInput.value.trim().toLocaleLowerCase();
  const filtered = leagues.filter(item =>
    [item.country, item.league, item.freeStatus, item.service, item.url]
      .join(" ").toLocaleLowerCase().includes(query)
  );

  tableBody.replaceChildren();
  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.className = "table-message";
    cell.textContent = "該当するリーグはありません。";
    row.appendChild(cell);
    tableBody.appendChild(row);
  } else {
    const fragment = document.createDocumentFragment();
    filtered.forEach(item => {
      const row = document.createElement("tr");
      appendCell(row, item.country);
      appendCell(row, item.league);
      const statusCell = appendCell(row, item.freeStatus);
      statusCell.className = "free-status";
      appendCell(row, item.service);

      const urlCell = document.createElement("td");
      const safeUrl = safeHttpUrl(item.url);
      if (safeUrl) {
        const link = document.createElement("a");
        link.href = safeUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "開く ↗";
        link.setAttribute("aria-label", item.service
          ? item.service + " の公式サイトを開く"
          : item.league + " の配信URLを開く");
        urlCell.appendChild(link);
      } else if (item.league) {
        const googleLink = document.createElement("a");
        googleLink.href = "https://www.google.com/search?q=" +
          encodeURIComponent('"' + item.league + '" free full match official');
        googleLink.target = "_blank";
        googleLink.rel = "noopener noreferrer";
        googleLink.textContent = "Google検索";
        urlCell.appendChild(googleLink);

        const youtubeLink = document.createElement("a");
        youtubeLink.href = "https://www.youtube.com/results?search_query=" +
          encodeURIComponent(item.league + " full match official");
        youtubeLink.target = "_blank";
        youtubeLink.rel = "noopener noreferrer";
        youtubeLink.textContent = "YouTube検索";
        youtubeLink.className = "table-search-link";
        urlCell.appendChild(youtubeLink);
      } else {
        urlCell.textContent = "—";
      }
      row.appendChild(urlCell);
      fragment.appendChild(row);
    });
    tableBody.appendChild(fragment);
  }

  summary.textContent = query
    ? "全" + leagues.length + "件中 " + filtered.length + "件を表示"
    : leagues.length + "件を表示中（data/leagues.csv）";
}

async function loadLeagues() {
  try {
    const response = await fetch("./data/leagues.csv", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    leagues = parseCSV(await response.text());
    renderLeagues();
  } catch (error) {
    console.error("リーグCSVの読み込みに失敗しました:", error);
    summary.textContent = "CSVデータを読み込めませんでした。";
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.className = "table-message";
    cell.textContent = "リーグデータの読み込みに失敗しました。ページを再読み込みしてください。";
    row.appendChild(cell);
    tableBody.replaceChildren(row);
  }
}

if (searchInput) searchInput.addEventListener("input", renderLeagues);
loadLeagues();

// update.txt is the authoritative release manifest; the HTML meta tag
// identifies the version of the currently loaded page.
const versionStatus = document.getElementById("versionStatus");
const refreshButton = document.getElementById("refreshLatest");
const currentVersion = document.querySelector('meta[name="site-version"]')?.content?.trim();

async function checkSiteVersion() {
  try {
    const response = await fetch("./update.txt?check=" + Date.now(), {
      cache: "no-store",
      credentials: "same-origin"
    });
    if (!response.ok) throw new Error("update.txt HTTP " + response.status);

    const manifestText = await response.text();
    const manifest = {};
    manifestText.split(/\r?\n/).forEach(line => {
      const separator = line.indexOf("=");
      if (separator > 0) {
        manifest[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
      }
    });

    const latestVersion = manifest.version;
    if (!latestVersion) throw new Error("update.txtにversionがありません");

    const updatedAt = manifest.updated_at || "記載なし";
    if (latestVersion === currentVersion) {
      versionStatus.textContent = "最新版です · v" + latestVersion + " · 更新日: " + updatedAt;
      refreshButton.hidden = true;
    } else {
      versionStatus.textContent = "新しいバージョンがあります · 現在: " +
        (currentVersion || "不明") + " · 最新: " + latestVersion;
      refreshButton.hidden = false;
    }
  } catch (error) {
    versionStatus.textContent = "更新情報を確認できませんでした。";
    console.warn("サイト更新チェックに失敗しました:", error);
  }
}

async function refreshToLatest() {
  refreshButton.disabled = true;
  refreshButton.textContent = "再読み込み中...";
  try {
    if ("caches" in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map(name => caches.delete(name)));
    }
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map(registration => registration.unregister()));
    }
  } catch (error) {
    console.warn("サイトキャッシュの削除に失敗しました:", error);
  }

  // Cache Storage / service workers are cleared above. A unique page URL
  // plus versioned CSS/JS URLs ensures the browser requests current assets.
  const url = new URL(window.location.href);
  url.searchParams.set("refresh", Date.now().toString());
  window.location.replace(url.toString());
}

if (refreshButton) refreshButton.addEventListener("click", refreshToLatest);
checkSiteVersion();
