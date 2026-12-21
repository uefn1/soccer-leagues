let leagues=[];
fetch("./data/leagues.csv",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("CSVの読み込みに失敗");return r.text()}).then(text=>{leagues=parseCSV(text);render()}).catch(error=>{console.error(error);const out=document.getElementById("leagueResults");if(out)out.textContent="リーグデータを読み込めませんでした。再読み込みしてください。";});

// CSV parser supports quoted fields, escaped quotes, and BOM.
function parseCSV(text){
  text=text.replace(/^\uFEFF/,"");
  const rows=[];let row=[],field="",quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'&&text[i+1]==='"'){field+='"';i++}
      else if(c==='"')quoted=false;
      else field+=c;
    }else if(c==='"')quoted=true;
    else if(c===","){row.push(field);field=""}
    else if(c==="\n"||c==="\r"){
      if(c==="\r"&&text[i+1]==="\n")i++;
      row.push(field);field="";
      if(row.some(v=>v.trim()))rows.push(row);
      row=[];
    }else field+=c;
  }
  if(field.length||row.length){row.push(field);rows.push(row)}
  return rows.slice(1).filter(r=>r.length>=2).map(r=>({
    country:(r[0]||"").trim(),league:(r[1]||"").trim(),
    service:(r[2]||"").trim(),url:(r[3]||"").trim()
  }));
}
const input=document.getElementById("leagueSearch"),out=document.getElementById("leagueResults");
function render(){
  const q=input.value.trim().toLowerCase();out.innerHTML="";if(!q)return;
  leagues.filter(x=>(x.country+" "+x.league+" "+x.service).toLowerCase().includes(q)).slice(0,25).forEach(x=>{
    const box=document.createElement("article");box.className="card";
    const h=document.createElement("h3");h.textContent=x.country+"｜"+x.league;box.appendChild(h);
    if(x.service){
      const p=document.createElement("p");p.textContent="配信サービス："+x.service;box.appendChild(p);
      if(x.url){
        try{const parsed=new URL(x.url);if(parsed.protocol==="https:"||parsed.protocol==="http:"){
          const a=document.createElement("a");a.className="link";a.href=parsed.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent="配信サービスを開く ↗";box.appendChild(a);
        }}catch(e){console.warn("CSVのURLが不正です:",x.url)}
      }
    }else{
      ["無料フルマッチ 公式配信","free full match live stream official","full match replay free official"].forEach(term=>{
        const a=document.createElement("a");a.className="link";a.target="_blank";a.rel="noopener noreferrer";a.textContent="検索："+term;
        a.href="https://www.google.com/search?q="+encodeURIComponent('"'+x.league+'" '+term);box.appendChild(a);
      });
      const yt=document.createElement("a");yt.className="link";yt.target="_blank";yt.rel="noopener noreferrer";yt.textContent="YouTubeでリーグ名検索";
      yt.href="https://www.youtube.com/results?search_query="+encodeURIComponent(x.league+" full match official");box.appendChild(yt);
    }
    out.appendChild(box);
  });
}
input.addEventListener("input",render);

// Site version marker. update.txt is checked without HTTP cache on every visit.
const SITE_VERSION="2026-12-21-03";
const versionStatus=document.getElementById("versionStatus");
async function checkSiteVersion(){
  try{
    const response=await fetch("./update.txt?check="+Date.now(),{cache:"no-store"});
    if(!response.ok)throw new Error("更新情報を取得できません");
    const latest=(await response.text()).split(/\r?\n/)[0].trim();
    if(versionStatus)versionStatus.textContent="サイト版: "+SITE_VERSION+" / 最新版: "+latest;
    if(latest!==SITE_VERSION){
      if(versionStatus)versionStatus.textContent="新しいサイト版があります。キャッシュを削除して更新してください。";
      const refresh=document.getElementById("refreshLatest");if(refresh)refresh.hidden=false;
    }
  }catch(error){if(versionStatus)versionStatus.textContent="更新情報を確認できませんでした。";console.warn(error)}
}
async function clearSiteCacheAndReload(){
  if("caches" in window){try{for(const key of await caches.keys())await caches.delete(key)}catch(e){console.warn(e)}}
  if("serviceWorker" in navigator){try{for(const registration of await navigator.serviceWorker.getRegistrations())await registration.unregister()}catch(e){console.warn(e)}}
  const url=new URL(location.href);url.searchParams.set("forceReload",Date.now().toString());location.replace(url.toString());
}
const refreshButton=document.getElementById("refreshLatest");
if(refreshButton)refreshButton.addEventListener("click",clearSiteCacheAndReload);
checkSiteVersion();
