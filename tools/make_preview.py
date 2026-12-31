"""Build the optional single-file browser edition with esbuild on PATH."""
import base64
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"


def uri(file, mime):
    encoded = base64.b64encode(file.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def build():
    css = (STATIC / "style.css").read_text(encoding="utf-8")
    for font in sorted((STATIC / "type").glob("*.woff2")):
        css = css.replace("/type/" + font.name, uri(font, "font/woff2"))
    if "/type/" in css:
        raise ValueError("A local font is missing")
    assets = {"/art/" + p.name: uri(p, "image/webp")
              for p in sorted((STATIC / "art").glob("*.webp"))}
    assets["/mark.svg"] = uri(STATIC / "mark.svg", "image/svg+xml")
    source = (STATIC / "app.js").read_text(encoding="utf-8")
    # Use object URLs so that a board repaint never copies the image data.
    setup = "const sources=" + json.dumps(assets) + ";\n" + r"""
    const local = {};
    for (const [k,v] of Object.entries(sources)) {
      const [descriptor,data]=v.split(',');
      const bytes=Uint8Array.from(atob(data), c => c.charCodeAt(0));
      local[k]=URL.createObjectURL(new Blob([bytes],{type:descriptor.slice(5,-7)}));
    }
    function embed(html){
      return html.replace(/\/(?:art\/[a-z0-9]+\.webp|mark\.svg)/gi,k=>local[k]||k);
    }
    """
    # Only full views contain art. Favourite and sound buttons use inline SVG.
    source, count = re.subn(
        r"((?:app|area|modal)\.innerHTML|current\.outerHTML|document\.querySelector\(\"\.shelf\"\)\.outerHTML)\s*=\s*([^;]+);",
        lambda m: f"{m[1]}=embed({m[2]});", source
    )
    if count != 6:
        raise ValueError("HTML renderers changed. Check the offline asset mapping.")
    result = subprocess.run(
        ["esbuild", "--bundle", "--minify", "--format=iife", "--target=es2022"],
        input=(setup + source).encode(), cwd=STATIC, check=True, stdout=subprocess.PIPE,
    )
    js = result.stdout.decode().replace("</script", r"<\/script")
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    html = html[:html.index('<link')] + '<link rel="icon" href="' + assets["/mark.svg"] + '"><style>' + css + "</style>\n" + html[html.index("</head>"):]
    html = html.replace("</body>", "<script>" + js + "</script></body>")
    (ROOT / "Bitplay.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build()
