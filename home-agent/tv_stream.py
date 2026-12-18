"""The LG NetCast TV live dashboard, rendered on the NAS and streamed to the TV as video.

The owner (Dec 18) wasn't happy with the plain portal on the TV's frozen 2012 browser, and asked for a genuinely
modern system on the screen. The TV itself can't be re-flashed (LG locks the bootloader and signs the firmware, and no
other OS exists for its chip), so the brain moves to the NAS: ffmpeg composites the cameras — real, smooth video — into
a modern dark "app" frame (a pre-rendered PNG with rounded transparent camera windows, shadows, header/footer bars) and
streams the result to the TV. The TV's browser only shows that image full-screen and draws the dynamic TEXT on top
(clock, labels, selection highlight, hints), so Arabic renders in the browser and the NAS needs no Arabic font, and the
highlight moves instantly (no round-trip). Everything lives in RAM; nothing is written to the NAS disks.

Layout maths (grid_rects / overlay_filter) are shared with tools/tv_chrome_gen.py, which renders the matching PNGs
offline and writes tv_assets.py (the NAS has no SVG rasteriser). ES5 only in STREAM_HTML: the 2012 WebKit has no
let/const/arrow/fetch/flexbox/grid.
"""
import math

W, H = 1280, 720
HEADER = 96
FOOTER = 60
MARGIN = 44
GAP = 28
RADIUS = 18

# colours (ours: easy on the eye, dark; the accent is only the selection highlight, drawn by the browser)
BG = "#0b0e13"
HEADER_TOP = "#141a24"
CARD_BORDER = "#2a3340"
ACCENT = "#ff5a3c"


def grid_rects(n):
    """Window rectangles [(x, y, w, h)] for n cameras: 16:9, in a grid, each row centred."""
    n = int(n)
    if n <= 0:
        return []
    if n == 1:
        cols = 1
    elif n <= 4:
        cols = 2
    else:
        cols = 3
    rows = math.ceil(n / cols)
    cx0, cy0 = MARGIN, HEADER + 16
    cw = W - MARGIN * 2
    ch = H - HEADER - FOOTER - 32
    cell_w = (cw - GAP * (cols - 1)) / cols
    cell_h = (ch - GAP * (rows - 1)) / rows
    aw = cell_w
    ah = aw * 9.0 / 16.0
    if ah > cell_h:
        ah = cell_h
        aw = ah * 16.0 / 9.0
    rects = []
    for i in range(n):
        r = i // cols
        in_row = min(cols, n - r * cols)          # items in this row (last row may be fewer -> centre it)
        row_w = in_row * cell_w + (in_row - 1) * GAP
        row_x0 = (W - row_w) / 2.0
        c = i - r * cols
        x = row_x0 + c * (cell_w + GAP) + (cell_w - aw) / 2.0
        y = cy0 + r * (cell_h + GAP) + (cell_h - ah) / 2.0
        rects.append((int(round(x)), int(round(y)), int(round(aw)), int(round(ah))))
    return rects


def full_rect():
    """The single large window used when one camera is full-screen."""
    return grid_rects(1)[0]


def overlay_filter(nwin):
    """ffmpeg -filter_complex that lays each camera into its window then the chrome PNG on top.
    Inputs, in order: 0 = black base (WxH), 1..nwin = the camera videos (already scaled to each window), nwin+1 = chrome.
    """
    rects = grid_rects(nwin) if nwin != 1 else [full_rect()]
    fc, last = "", "0:v"
    for i, (x, y, w, h) in enumerate(rects):
        fc += "[%d:v]scale=%d:%d,format=yuv420p[c%d];" % (i + 1, w, h, i)
    for i, (x, y, w, h) in enumerate(rects):
        fc += "[%s][c%d]overlay=%d:%d[b%d];" % (last, i, x, y, i)
        last = "b%d" % i
    fc += "[%s][%d:v]overlay=0:0,format=yuvj420p" % (last, nwin + 1)
    return fc


# --- chrome PNGs: rendered offline, base64 in tv_assets.py (the image only ships *.py) ---
def chrome_png(nwin):
    """Bytes of the chrome PNG for nwin windows (nwin==1 is the full-screen frame). Empty if missing."""
    import base64
    try:
        import tv_assets
    except Exception:
        return b""
    b = tv_assets.CHROME_B64.get(int(nwin)) or tv_assets.CHROME_B64.get(str(nwin))
    return base64.b64decode(b) if b else b""


STREAM_HTML = r"""<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1280">
<title>البيت</title>
<style type="text/css">
* { margin:0; padding:0; }
html,body { width:1280px; height:720px; overflow:hidden; background:#0b0e13; color:#eef2f7;
  font-family: Arial, "Helvetica Neue", sans-serif; -webkit-user-select:none; }
#screen { position:absolute; top:0; left:0; width:1280px; height:720px; display:block; }
.ov { position:absolute; }
#ttl { top:0; right:28px; height:96px; line-height:96px; font-size:34px; font-weight:bold; color:#eef2f7; }
#clk { top:0; left:28px; height:96px; line-height:96px; font-size:32px; color:#9fb0c3; }
.chip { position:absolute; font-size:21px; color:#dce4ee; background:rgba(10,13,20,0.62);
  padding:4px 12px; border-radius:9px; }
#hl { position:absolute; border:4px solid #ff5a3c; border-radius:18px; display:none;
  box-shadow:0 0 16px rgba(255,90,60,0.6); }
#hint { bottom:0; left:0; width:1280px; height:60px; line-height:60px; text-align:center;
  font-size:19px; color:#8aa0b6; }
#busy { top:0; left:0; width:1280px; height:720px; background:rgba(11,14,19,0.55); display:none;
  text-align:center; }
#busy span { display:inline-block; margin-top:330px; font-size:26px; color:#cfe0f2; }
</style>
</head>
<body>
<img id="screen" src="" alt="">
<div class="ov" id="clk"></div>
<div class="ov" id="ttl">البيت</div>
<div id="hl"></div>
<div id="busy"><span>لحظة…</span></div>
<div class="ov" id="hint">أسهم الريموت للتنقّل · OK يكبّر · رجوع يرجّع</div>

<script type="text/javascript">
/* ES5 only: no fetch/let/const/arrow/template-literals. */
var cams = [];            /* [{name,label}] */
var gridRects = [];       /* [[x,y,w,h], ...] for the grid */
var fullR = [167,112,946,532];
var focus = 0;
var view = "grid";        /* "grid" | "full" */
var fullCam = "";
var useStream = false;    /* multipart MJPEG if the TV supports it, else poll frames */
var polling = false;

function two(n){ return (n<10?"0":"")+n; }
function tick(){
  var d=new Date(), h=d.getHours(), ap=h<12?"ص":"م", h12=h%12; if(h12===0)h12=12;
  document.getElementById("clk").innerHTML = h12+":"+two(d.getMinutes())+" "+ap;
}
function esc(s){ s=""+s; return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function xhr(method, url, cb){
  var r=new XMLHttpRequest();
  r.onreadystatechange=function(){ if(r.readyState===4){ cb(r.status>=200&&r.status<300?r.responseText:null); } };
  r.open(method, url, true); r.send();
}

/* --- the streamed image --- */
function startStream(){
  var s=document.getElementById("screen");
  if(useStream){
    s.src="/tv2/stream.mjpg?t="+(new Date()).getTime();
    /* if multipart never paints, fall back to polling */
    var painted=false;
    s.onload=function(){ painted=true; };
    setTimeout(function(){ if(!painted){ useStream=false; startPoll(); } }, 2800);
  } else { startPoll(); }
}
function startPoll(){
  if(polling) return; polling=true;
  var s=document.getElementById("screen");
  function next(){
    var pre=new Image();
    pre.onload=function(){ s.src=pre.src; setTimeout(next, 60); };
    pre.onerror=function(){ setTimeout(next, 500); };
    pre.src="/tv2/frame.jpg?t="+(new Date()).getTime();
  }
  next();
}

/* --- overlays positioned from the server's layout rects --- */
function place(el,r){ el.style.left=r[0]+"px"; el.style.top=r[1]+"px"; el.style.width=r[2]+"px"; el.style.height=r[3]+"px"; }
function clearChips(){ var c=document.getElementsByClassName("chip"); while(c.length){ c[0].parentNode.removeChild(c[0]); } }
function drawChips(){
  clearChips();
  if(view!=="grid") return;
  for(var i=0;i<cams.length&&i<gridRects.length;i++){
    var r=gridRects[i], chip=document.createElement("div");
    chip.className="chip"; chip.innerHTML=esc(cams[i].label||cams[i].name);
    chip.style.left=(r[0]+10)+"px"; chip.style.top=(r[1]+10)+"px";
    document.body.appendChild(chip);
  }
}
function drawHL(){
  var hl=document.getElementById("hl");
  if(view==="grid" && gridRects.length){ place(hl, gridRects[focus]); hl.style.display="block"; }
  else { hl.style.display="none"; }
}
function busy(on){ document.getElementById("busy").style.display=on?"block":"none"; }

function setView(v, cam){
  view=v; fullCam=cam||"";
  busy(true);
  xhr("POST", "/tv2/view?v="+v+(cam?("&cam="+encodeURIComponent(cam)):""), function(){
    /* the server has switched the ffmpeg layout; give it a moment, then the stream shows it */
    setTimeout(function(){ busy(false); if(useStream){ startStream(); } }, 1200);
  });
  drawHL(); drawChips();
}

function onKey(e){
  var k=e.keyCode, handled=true;
  if(view==="full"){
    if(k===13||k===461||k===8||k===27){ setView("grid"); }
    else handled=false;
  } else {
    if(k===37){ focus=Math.min(cams.length-1, focus+1); drawHL(); }       /* RTL: left = next */
    else if(k===39){ focus=Math.max(0, focus-1); drawHL(); }              /* right = previous */
    else if(k===38){ focus=Math.max(0, focus-2); drawHL(); }
    else if(k===40){ focus=Math.min(cams.length-1, focus+2); drawHL(); }
    else if(k===13){ if(cams[focus]) setView("full", cams[focus].name); } /* OK = full-screen */
    else handled=false;
  }
  if(handled && e.preventDefault) e.preventDefault();
}

function load(){
  if(location.search.indexOf("s=1")>=0) useStream=true;   /* ?s=1 tries multipart MJPEG (smoothest) */
  tick(); setInterval(tick, 10000);
  xhr("GET", "/tv2/cams.json", function(t){
    if(t){ try{ var j=eval("("+t+")"); cams=j.cams||[]; gridRects=j.grid||[]; if(j.full) fullR=j.full; }catch(e){ cams=[]; } }
    drawChips(); drawHL();
    setView("grid");
    startStream();
  });
  if(document.addEventListener) document.addEventListener("keydown", onKey, false);
  else document.onkeydown=onKey;
}
if(window.addEventListener) window.addEventListener("load", load, false); else window.onload=load;
</script>
</body>
</html>
"""
