"""The LG NetCast TV portal: a plain-HTTP page the TV's 2012 WebKit browser can open from the NAS on the LAN.

The owner (Dec 18) wanted his old LG 47LA7400 to feel modern without new hardware: a home-screen-like portal on the
TV itself, cameras and more, that shows up when he turns it on. NetCast can't run a real app and its UDAP API can't
point the browser at a URL, so this is served over plain HTTP (the browser's TLS is frozen at 2012 and can't open
modern HTTPS) and written to 2012 web standards: ES5 only (var/function, no let/const/arrow/class/Promise/template
literals), XMLHttpRequest instead of fetch, CSS 2.1 table/float layout (no flexbox/grid/custom-properties), 1280x720,
driven by the remote's arrow keys + OK. The cameras are shown as JPEGs that refresh every ~1.3 s (the browser can't
play HLS), each made on demand by the NAS from the last seconds it keeps in RAM.
"""

PORTAL_HTML = r"""<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1280">
<title>البيت</title>
<style type="text/css">
/* CSS 2.1 only: the TV browser has no flexbox/grid/custom-properties */
* { margin:0; padding:0; }
html,body { width:1280px; height:720px; overflow:hidden; background:#0a0c10; color:#eef2f7;
  font-family: Arial, "Helvetica Neue", sans-serif; -webkit-user-select:none; }
#top { height:70px; line-height:70px; padding:0 28px; background:#11151c; border-bottom:2px solid #1d2430; }
#top .ttl { font-size:30px; font-weight:bold; }
#top .clock { float:left; font-size:30px; color:#9fb0c3; }
#wrap { padding:20px 24px; }
/* tile row (home): a CSS table so widths are safe on old WebKit */
.tiles { display:table; width:100%; table-layout:fixed; border-spacing:16px; }
.tile { display:table-cell; height:150px; background:#141a24; border:3px solid #141a24;
  text-align:center; vertical-align:middle; border-radius:16px; }
.tile .ic { font-size:52px; line-height:1; }
.tile .nm { font-size:26px; margin-top:12px; color:#dce4ee; }
.tile.on { border-color:#ff5a3c; background:#1b222e; }
.sec { font-size:20px; color:#8aa0b6; margin:10px 4px 6px; }
/* camera grid */
.cams { display:table; width:100%; table-layout:fixed; border-spacing:14px; }
.crow { display:table-row; }
.cam { display:table-cell; background:#0f141b; border:3px solid #0f141b; vertical-align:top; border-radius:14px; overflow:hidden; }
.cam.on { border-color:#ff5a3c; }
.cam .lbl { font-size:22px; padding:8px 12px; background:#151c26; color:#dce4ee; }
.cam .pic { width:100%; display:block; background:#000; }
.cam .off { color:#7f8aa0; font-size:20px; padding:40px 0; text-align:center; }
#full { display:none; position:absolute; top:0; left:0; width:1280px; height:720px; background:#000; z-index:9; }
#full img { position:absolute; top:0; left:0; width:1280px; height:720px; }
#full .cap { position:absolute; top:18px; right:24px; font-size:30px; background:rgba(0,0,0,0.45); padding:6px 16px; border-radius:10px; }
#hint { position:absolute; bottom:12px; right:24px; color:#5f6b7e; font-size:18px; }
#msg { padding:60px; text-align:center; font-size:26px; color:#9fb0c3; }
</style>
</head>
<body>
<div id="top"><span class="ttl">البيت</span><span class="clock" id="clk"></span></div>
<div id="wrap">
  <div class="sec">الكاميرات</div>
  <div class="cams" id="camgrid"><div id="msg">بجيب الكاميرات…</div></div>
</div>
<div id="full"><img id="fullimg" src=""><span class="cap" id="fullcap"></span></div>
<div id="hint">أسهم الريموت للتنقّل · OK يكبّر · رجوع يصغّر · اضغط ٢ للشكل الجديد</div>

<script type="text/javascript">
/* ES5 only. No fetch, no arrow functions, no let/const. */
var cams = [];       /* [{name,label}] */
var focus = 0;       /* focused camera index */
var fullOn = false;  /* a camera is full-screen */
var fullIdx = -1;
var imgs = [];       /* the <img> of each camera cell */
var cells = [];

function two(n){ return (n<10?"0":"")+n; }
function tick(){
  var d = new Date();
  var h = d.getHours(), ap = h<12 ? "ص" : "م"; var h12 = h%12; if(h12===0) h12=12;
  document.getElementById("clk").innerHTML = h12+":"+two(d.getMinutes())+" "+ap;
}

function xhr(url, cb){
  var r = new XMLHttpRequest();
  r.onreadystatechange = function(){ if(r.readyState===4){ cb(r.status===200 ? r.responseText : null); } };
  r.open("GET", url, true); r.send();
}

function camUrl(name){ return "/cam/" + encodeURIComponent(name) + ".jpg?t=" + (new Date()).getTime(); }

/* reload one camera image without flicker: load into a spare Image, swap on success */
function refreshOne(i){
  if(fullOn && i!==fullIdx) return;
  var target = (fullOn && i===fullIdx) ? document.getElementById("fullimg") : imgs[i];
  if(!target) return;
  var pre = new Image();
  pre.onload = function(){ target.src = pre.src; };
  pre.src = camUrl(cams[i].name);
}
function refreshAll(){ for(var i=0;i<cams.length;i++){ refreshOne(i); } }

function drawGrid(){
  var g = document.getElementById("camgrid");
  if(!cams.length){ g.innerHTML = '<div id="msg">مفيش كاميرات</div>'; return; }
  /* up to 2 per row so each is big on a TV */
  var perRow = cams.length <= 2 ? cams.length : (cams.length <= 4 ? 2 : 3);
  var html = "", i;
  for(i=0;i<cams.length;i++){
    if(i % perRow === 0) html += (i===0 ? '' : '</div>') + '<div class="crow">';
    html += '<div class="cam" id="cam'+i+'"><div class="lbl">'+esc(cams[i].label||cams[i].name)+'</div>'
          + '<img class="pic" id="img'+i+'" src="" height="300"></div>';
  }
  html += '</div>';
  g.innerHTML = html;
  cells = []; imgs = [];
  for(i=0;i<cams.length;i++){ cells[i]=document.getElementById("cam"+i); imgs[i]=document.getElementById("img"+i); }
  setFocus(0);
  refreshAll();
}
function esc(s){ s=""+s; return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function setFocus(i){
  if(i<0) i=0; if(i>cams.length-1) i=cams.length-1;
  if(cells[focus]) cells[focus].className = "cam";
  focus = i;
  if(cells[focus]) cells[focus].className = "cam on";
}

function openFull(i){
  fullOn = true; fullIdx = i;
  document.getElementById("fullcap").innerHTML = esc(cams[i].label||cams[i].name);
  document.getElementById("full").style.display = "block";
  refreshOne(i);
}
function closeFull(){ fullOn = false; fullIdx = -1; document.getElementById("full").style.display = "none"; }

function onKey(e){
  var k = e.keyCode;
  if(k===50){ location.href = "/tv2"; if(e.preventDefault) e.preventDefault(); return; }  /* "2" → the new NAS-rendered dashboard */
  if(fullOn){
    if(k===13){ closeFull(); }               /* OK toggles back */
    else if(k===461 || k===8 || k===27){ closeFull(); }  /* Back / Backspace / Esc */
    if(k===461||k===13||k===8||k===27){ if(e.preventDefault) e.preventDefault(); }
    return;
  }
  if(k===37){ setFocus(focus+1); }           /* RTL: left arrow = next */
  else if(k===39){ setFocus(focus-1); }      /* right arrow = previous */
  else if(k===38){ setFocus(focus-2); }      /* up */
  else if(k===40){ setFocus(focus+2); }      /* down */
  else if(k===13){ openFull(focus); }        /* OK = full screen */
  else return;
  if(e.preventDefault) e.preventDefault();
}

function load(){
  tick(); setInterval(tick, 10000);
  xhr("/cams.json", function(t){
    if(t){ try { var j = eval("("+t+")"); cams = j.cams || []; } catch(e){ cams = []; } }
    drawGrid();
  });
  setInterval(refreshAll, 1300);
  if(document.addEventListener) document.addEventListener("keydown", onKey, false);
  else document.onkeydown = onKey;
}
if(window.addEventListener) window.addEventListener("load", load, false); else window.onload = load;
</script>
</body>
</html>
"""
