let leagues=[];
fetch("./data/leagues.csv").then(r=>r.text()).then(text=>{leagues=parseCSV(text);render()}).catch(console.error);

// CSV parser supports quoted fields and escaped double quotes.
function parseCSV(text){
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
  return rows.slice(1).filter(r=>r.length>=2).map(r=>[r[0].trim(),r[1].trim()]);
}
const input=document.getElementById("leagueSearch"),out=document.getElementById("leagueResults");
function render(){const q=input.value.trim().toLowerCase();out.innerHTML="";if(!q)return;
leagues.filter(x=>(x[0]+" "+x[1]).toLowerCase().includes(q)).slice(0,25).forEach(x=>{
const box=document.createElement("article");box.className="card";const h=document.createElement("h3");h.textContent=x[0]+"｜"+x[1];box.appendChild(h);
["無料フルマッチ 公式配信","free full match live stream official","full match replay free official"].forEach(term=>{const a=document.createElement("a");a.className="link";a.target="_blank";a.rel="noopener";a.textContent="検索："+term;a.href="https://www.google.com/search?q="+encodeURIComponent('"'+x[1]+'" '+term);box.appendChild(a)});
const yt=document.createElement("a");yt.className="link";yt.target="_blank";yt.rel="noopener";yt.textContent="YouTubeでリーグ名検索";yt.href="https://www.youtube.com/results?search_query="+encodeURIComponent(x[1]+" full match official");box.appendChild(yt);out.appendChild(box)})}
input.addEventListener("input",render);
