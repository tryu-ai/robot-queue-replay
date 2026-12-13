"""Render the preview from the offline example. Requires Playwright and Chromium."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import base64

D = Path(__file__).resolve().parent
ART = """()=>{
 const out=document.createElement('canvas');out.width=1200;out.height=630
 const c=out.getContext('2d')
 function line(t,x,y,size,col,bold=700,mono=false,align='left'){
  c.font=bold+' '+size+'px '+(mono?'Menlo,monospace':'Arial,sans-serif')
  c.fillStyle=col;c.textAlign=align;c.fillText(t,x,y)
 }
 function block(x,y,w,h,r,col){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 block(0,0,1200,630,0,'#f6f7f3')
 const ink='#132838',c0='#69dbf4',c1='#bcf077'
 line('ROBOT QUEUE REPLAY    /    04',44,48,20,'#08675c',700,true)
 line('4,608 SIMULATIONS',1156,48,20,'#08675c',700,true,'right')
 line('Four more robots. More jobs?',41,121,69,ink)
 block(35,155,1130,403,24,'#122232')
 for(let i=0;i<2;i++){
  const off=55+i*555,col=i?c1:c0
  block(off,172,535,370,15,'#1a3045')
  line($( 'name'+i).innerText,off+22,216,29,'white')
  line($( 'done'+i).innerText+' done',off+512,216,29,col,700,false,'right')
  c.drawImage($('canvas'+i),off+40,232,455,299)
 }
 line('Same orders  /  Same clock  /  05:00',46,602,22,ink,700,true)
 line('tryu-ai',1156,602,22,ink,700,true,'right')
 return out.toDataURL('image/png').split(',')[1]
}"""
if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--channel", default=None)
    args = ap.parse_args()
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel=args.channel)
        p = b.new_page(reduced_motion="reduce")
        p.goto((D / "index.html").as_uri() + "#en")
        p.locator("#sim[data-status=ready]").wait_for()
        assert [p.inner_text("#done" + i) for i in "01"] == ["10", "9"]
        (D / "preview.png").write_bytes(
            base64.b64decode(p.evaluate(ART), validate=True)
        )
        b.close()
