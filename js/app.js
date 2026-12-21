const tableBody = document.getElementById("leagueTableBody");
const searchInput = document.getElementById("leagueSearch");
const summary = document.getElementById("leagueSummary");
const continentFilter = document.getElementById("continentFilter");
const statusFilter = document.getElementById("statusFilter");
const clearFilters = document.getElementById("clearFilters");
let leagues = [];

function parseCSV(source, continent) {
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
  const countIndex = headers.indexOf("配信試合数");
  const regionIndex = headers.indexOf("視聴可能地域");
  const serviceIndex = headers.indexOf("配信サービス名");
  const urlIndex = headers.indexOf("url");
  if (countryIndex < 0 || leagueIndex < 0) {
    throw new Error("CSVのヘッダーに country / league がありません");
  }

  return rows.slice(1).map(values => ({
    continent,
    country: (values[countryIndex] || "").trim(),
    league: (values[leagueIndex] || "").trim(),
    freeStatus: freeIndex < 0 ? "" : (values[freeIndex] || "").trim(),
    broadcastCount: countIndex < 0 ? "" : (values[countIndex] || "").trim(),
    region: regionIndex < 0 ? "" : (values[regionIndex] || "").trim(),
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
  const mobileList = document.getElementById("leagueMobileList");
  const query = searchInput.value.trim().toLocaleLowerCase();
  const selectedContinent = continentFilter?.value || "";
  const selectedStatus = statusFilter?.value || "";
  const normalizeStatus = value => {
    const status = (value || "").trim();
    if (["⚪︎", "⚪", "○", "◯", "〇"].includes(status)) return "all";
    if (status === "△") return "partial";
    if (status === "×" || status === "✕" || status.toLowerCase() === "x") return "none";
    return "unknown";
  };
  const filtered = leagues.filter(item => {
    const matchesSearch = [item.country, item.league, item.freeStatus, item.broadcastCount, item.region, item.service, item.url]
      .join(" ").toLocaleLowerCase().includes(query);
    const matchesContinent = !selectedContinent || item.continent === selectedContinent;
    const matchesStatus = !selectedStatus || normalizeStatus(item.freeStatus) === selectedStatus;
    return matchesSearch && matchesContinent && matchesStatus;
  });

  tableBody.replaceChildren();
  if (mobileList) mobileList.replaceChildren();

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.className = "table-message";
    cell.textContent = "該当するリーグはありません。";
    row.appendChild(cell);
    tableBody.appendChild(row);
    if (mobileList) {
      const empty = document.createElement("p");
      empty.className = "mobile-empty";
      empty.textContent = "該当するリーグはありません。";
      mobileList.appendChild(empty);
    }
  } else {
    const fragment = document.createDocumentFragment();
    const mobileFragment = document.createDocumentFragment();
    filtered.forEach(item => {
      const row = document.createElement("tr");
      appendCell(row, item.country);
      appendCell(row, item.league);
      const statusCell = appendCell(row, item.freeStatus);
      statusCell.className = "free-status";
      appendCell(row, item.broadcastCount);
      appendCell(row, item.region);
      appendCell(row, item.service);

      const safeUrl = safeHttpUrl(item.url);
      const urlCell = document.createElement("td");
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
      } else {
        urlCell.textContent = "未登録";
      }
      row.appendChild(urlCell);
      fragment.appendChild(row);

      if (mobileList) {
        const card = document.createElement("article");
        card.className = "league-mobile-card";
        const top = document.createElement("div");
        top.className = "mobile-card-top";
        const country = document.createElement("span");
        country.className = "mobile-country";
        country.textContent = item.country || "国・地域不明";
        const status = document.createElement("span");
        status.className = "mobile-status";
        status.dataset.status = item.freeStatus === "⚪︎" || item.freeStatus === "○" ? "all"
          : item.freeStatus === "△" ? "partial" : item.freeStatus === "×" ? "none" : "unknown";
        status.textContent = item.freeStatus || "未確認";
        top.append(country, status);

        const title = document.createElement("h3");
        title.className = "mobile-league-name";
        title.textContent = item.league || "リーグ名不明";

        const details = document.createElement("dl");
        details.className = "mobile-details";
        [
          ["配信試合数", item.broadcastCount],
          ["視聴可能地域", item.region],
          ["配信サービス", item.service]
        ].forEach(([label, value]) => {
          const group = document.createElement("div");
          group.className = "mobile-detail";
          const dt = document.createElement("dt");
          dt.textContent = label;
          const dd = document.createElement("dd");
          dd.textContent = value || "—";
          group.append(dt, dd);
          details.appendChild(group);
        });

        card.append(top, title, details);
        if (safeUrl) {
          const action = document.createElement("a");
          action.className = "mobile-watch-link";
          action.href = safeUrl;
          action.target = "_blank";
          action.rel = "noopener noreferrer";
          action.textContent = "配信サイトを開く ↗";
          action.setAttribute("aria-label", item.service
            ? item.service + " の公式サイトを開く"
            : item.league + " の配信URLを開く");
          card.appendChild(action);
        } else {
          const unavailable = document.createElement("span");
          unavailable.className = "mobile-no-link";
          unavailable.textContent = "配信URL未登録";
          card.appendChild(unavailable);
        }
        mobileFragment.appendChild(card);
      }
    });
    tableBody.appendChild(fragment);
    if (mobileList) mobileList.appendChild(mobileFragment);
  }

  const hasFilter = query || selectedContinent || selectedStatus;
  summary.textContent = hasFilter
    ? "全" + leagues.length + "件中 " + filtered.length + "件を表示"
    : leagues.length + "件を表示中（2026/2027シーズン）";
}

async function loadLeagues() {
  try {
    const continentFiles = ["asia.csv", "europe.csv", "africa.csv", "north-central-america.csv", "south-america.csv", "oceania.csv"];
    const responses = await Promise.all(continentFiles.map(file => fetch("./data/2026/" + file, { cache: "no-store" })));
    const failed = responses.find(response => !response.ok);
    if (failed) throw new Error("HTTP " + failed.status);
    const sources = await Promise.all(responses.map(response => response.text()));
    leagues = sources.flatMap((source, index) => parseCSV(source, continentFiles[index].replace(".csv", "")));
    renderLeagues();
  } catch (error) {
    console.error("リーグCSVの読み込みに失敗しました:", error);
    summary.textContent = "CSVデータを読み込めませんでした。";
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.className = "table-message";
    cell.textContent = "リーグデータの読み込みに失敗しました。ページを再読み込みしてください。";
    row.appendChild(cell);
    tableBody.replaceChildren(row);
  }
}

if (searchInput) searchInput.addEventListener("input", renderLeagues);
if (continentFilter) continentFilter.addEventListener("change", renderLeagues);
if (statusFilter) statusFilter.addEventListener("change", renderLeagues);
if (clearFilters) clearFilters.addEventListener("click", () => {
  if (searchInput) searchInput.value = "";
  if (continentFilter) continentFilter.value = "";
  if (statusFilter) statusFilter.value = "";
  renderLeagues();
});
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
