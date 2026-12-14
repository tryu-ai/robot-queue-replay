"""Browser acceptance tests. Only a loopback server and invented or public rows."""

# SPDX-License-Identifier: Apache-2.0
import argparse
import csv
import io
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WIDTHS = (320, 360, 390, 430, 620, 680, 820, 821, 980, 1024, 1280, 1680)
HEADER = "release_s,close_s,result\n"


@contextmanager
def loopback():
    pages = {"/" + f: (ROOT / f).read_bytes() for f in ("index.html", "zh/index.html")}

    class Pages(BaseHTTPRequestHandler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path.endswith("/"):
                path += "index.html"
            if path not in pages:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(pages[path])))
            self.end_headers()
            self.wfile.write(pages[path])

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Pages) as server:
        t = Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            yield "http://127.0.0.1:%d/" % server.server_address[1]
        finally:
            server.shutdown()
            t.join()


def download(page, selector, dest=None):
    with page.expect_download() as grab:
        page.click(selector)
    d = grab.value
    assert d.failure() is None
    if dest:
        d.save_as(dest)
    return d.path().read_bytes()


def table(buf):
    return list(csv.DictReader(io.StringIO(buf.decode("utf8"))))


def check_browser(b, base, lang, saved):
    prefix = "zh/" if lang == "zh" else ""
    home = base + prefix
    ctx = b.new_context(service_workers="block", accept_downloads=True)
    errors, calls = [], []
    p = ctx.new_page()
    p.set_default_timeout(6000)
    p.on("pageerror", lambda e: errors.append(str(e)))

    def route(r):
        u = r.request.url
        if u.startswith(("http:", "https:")):
            calls.append(u)
            if u not in (home, home + "index.html"):
                r.abort()
                return
        r.continue_()

    ctx.route("**/*", route)
    p.goto(home)
    assert p.is_visible("#offline")
    raw = download(p, "#offline", saved)
    assert raw == (ROOT / prefix / "index.html").read_bytes()
    assert set(calls).issubset({home, home + "index.html"})
    calls.clear()
    ctx.set_offline(True)
    p.goto(saved.as_uri())
    assert not p.is_visible("#offline")
    expect(p.locator("#cases tr")).to_have_count(9)
    assert p.locator("#cases tr.active").inner_text().startswith("07/30")
    assert not p.locator("#other").get_attribute("href").startswith("file:")

    def widths():
        for width in WIDTHS:
            p.set_viewport_size({"width": width, "height": 844})
            gap = p.evaluate("document.documentElement.scrollWidth-innerWidth")
            assert gap <= 1, (lang, width, gap)
            overflow = p.evaluate(
                """()=>[...document.querySelectorAll('button,th,td,h1,h2,.clock,.focusbox,.hero')].filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+4).map(x=>[x.className,x.id,x.textContent.slice(0,16),x.scrollWidth,x.clientWidth])"""
            )
            assert not overflow, (lang, width, overflow)
        p.set_viewport_size({"width": 390, "height": 844})

    widths()
    for start, count in [(0, 1), (39170, 0), (60000, 1)]:
        p.click(f'[data-start="{start}"]')
        assert p.input_value("#sec") == str(start)
        assert p.inner_text("#n") == str(count)
    p.click('[data-start="39170"]')
    p.focus("#sec")
    p.keyboard.press("ArrowLeft")
    assert p.inner_text("#n") == "1"
    p.keyboard.press("ArrowRight")
    assert p.inner_text("#n") == "0"
    for pos, n in [(44809, 0), (44810, 1)]:
        p.locator("#sec").evaluate(
            "(x,v)=>{x.value=v;x.dispatchEvent(new Event('input'))}", pos
        )
        assert p.inner_text("#n") == str(n)

    def counts():
        return [
            int(s.split("/")[0]) for s in p.locator("#verdicts b").all_inner_texts()
        ]

    assert counts() == [9, 7, 1]
    p.click("#switchRate")
    assert counts() == [9, 9, 8]
    p.click("#switchRate")
    assert counts() == [9, 7, 1]
    for q in csv.DictReader(io.StringIO((ROOT / "data/targets-job.csv").read_text())):
        p.select_option("#rate", q["q"])
        assert counts() == [
            int(q[s]) for s in ("mean_pass", "fixed_pass", "rolling_pass")
        ]
    p.select_option("#rate", "1")
    p.click("#labDetail .ranges summary")
    ranges = table(download(p, "#labDetail .ranges button"))
    misses = [r for r in ranges if int(r["below"])]
    assert len(misses) == 1
    assert [
        misses[0][s]
        for s in (
            "start_from_s",
            "start_to_s",
            "right_inclusive",
            "duration_s",
            "successes_in_60min",
        )
    ] == ["819.170", "824.810", "0", "5.640", "0"]
    assert ranges[-1]["right_inclusive"] == "1"
    assert sum(int(r["right_inclusive"]) for r in ranges) == 1
    assert sum(round(float(r["duration_s"]) * 1000) for r in ranges) == 25200000
    assert all(r["start_to_s"] == v["start_from_s"] for r, v in zip(ranges, ranges[1:]))
    p.select_option("#rate", "12")
    for x in (0, 5, 8, 2, 6):
        p.locator("#cases button").nth(x).click()
        expect(p.locator("#labDetail h3")).to_have_text(
            p.locator("#cases button").nth(x).text_content()
        )
        p.locator("#labDetail .bars button").first.click()
        assert "00:00:00.000" in p.inner_text("#labDetail .focusbox")
        p.focus("#labDetail .focusbox button")
        p.keyboard.press("Enter")
        assert p.evaluate("document.activeElement.closest('.focusbox')!==null")
    july = download(p, "#exampleCsv")
    assert len(table(july)) == 114
    assert july == download(p, "#labDetail .smallrow button")
    fixed_card = download(p, "#card")
    assert fixed_card.startswith(b"\x89PNG")
    assert [int.from_bytes(fixed_card[i : i + 4], "big") for i in (16, 20)] == [
        1200,
        1440,
    ]

    def choose(buf):
        with p.expect_file_chooser() as chooser:
            p.click("#load")
        chooser.value.set_files(dict(name="shift.csv", mimeType="text/csv", buffer=buf))

    def report():
        expect(p.locator("#local h3")).to_be_visible()
        return table(download(p, "#local .smallrow button"))

    choose(july)
    stats = report()
    assert len(stats) == 11 and stats[0]["successes"] == "109"
    assert [stats[i]["successes"] for i in (1, 9, 10)] == ["2", "0", "1"]
    assert stats[9]["start_exclusive_s"] == "819.170" and stats[9]["arrivals"] == "14"
    assert stats[9]["failures"] == "1" and stats[9]["closing"] == "13"
    assert stats[9]["starts_under_target_s"] == "3101.140"
    assert download(p, "#card") == fixed_card
    p.click("#try")
    assert p.input_value("#hours") == "2" and p.input_value("#goal") == "3"
    fiction = download(p, "#model")
    assert fiction.decode() == p.input_value("#raw")
    actual = report()
    assert [v["successes"] for v in actual] == ["6", "3", "3", "2", "2"]
    p.click("#local .ranges summary")
    widths()
    choose(fiction)
    assert report() == actual
    p.fill("#hours", "1")
    assert not p.is_visible("#local h3")
    p.click("#run")
    expect(p.locator("#error")).to_be_visible()
    p.fill("#raw", HEADER + "-2,3600,1\n0,3601,0\n1,,open\n")
    p.fill("#goal", "1")
    p.click("#run")
    single = report()
    assert (
        len(single) == 4 and single[1]["opening"] == "2" and single[1]["closing"] == "2"
    )
    p.click("#local .ranges summary")
    one = table(download(p, "#local .ranges button"))
    assert (
        len(one) == 1
        and one[0]["right_inclusive"] == "1"
        and one[0]["duration_s"] == "0.000"
    )
    p.fill("#goal", "1.4")
    p.click("#run")
    assert p.is_visible("#error") and not p.is_visible("#local h3")
    p.click("#clear")
    for invalid in [
        b"\xff",
        b"0" * (4194304 + 1),
        (HEADER + "0,,0\n").encode(),
        (HEADER + "0,1,1\n" * 50001).encode(),
        (HEADER + "0,1,<mark>invalid</mark>\n").encode(),
    ]:
        choose(invalid)
        expect(p.locator("#error")).to_be_visible()
        assert not p.is_visible("#local h3") and not p.input_value("#raw")
        assert not p.locator("#error mark").count()
    choose((HEADER + "0,1,1\n" * 50000).encode())
    assert report()[1]["successes"] == "50000"
    widths()

    # A late file read must never overwrite a later edit or a clear action.
    p.evaluate("""()=>{const orig=File.prototype.arrayBuffer;
        File.prototype.arrayBuffer=function(){return new Promise((resolve,reject)=>{
        window.finishRead=()=>orig.call(this).then(resolve,reject)})}}""")
    choose(july)
    expect(p.locator("#run")).to_be_disabled()
    p.click("#clear")
    p.evaluate("()=>window.finishRead()")
    assert p.input_value("#raw") == "" and not p.is_visible("#local h3")
    assert not p.is_visible("#error")
    assert not errors and not calls, (errors, calls)
    # Firefox visits the origin during storage_state(). Finish the offline
    # assertions first. The network filter still only allows our two URLs.
    ctx.set_offline(False)
    state = ctx.storage_state()
    assert state["cookies"] == [] and state["origins"] == []
    ctx.close()
    print(
        lang,
        "offline HTML, 30 targets, range/shift exports, file picker, privacy, 50k rows,",
        len(WIDTHS),
        "widths OK",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--engine", choices=["chromium", "firefox", "webkit"], default="chromium"
    )
    parser.add_argument("--channel", help="Pass chrome for an installed Chrome")
    a = parser.parse_args()
    with loopback() as site, TemporaryDirectory() as out, sync_playwright() as api:
        browser = getattr(api, a.engine).launch(
            **({"channel": a.channel} if a.channel else {})
        )
        print(a.engine, browser.version)
        for language in ("en", "zh"):
            check_browser(browser, site, language, Path(out) / (language + ".html"))
        browser.close()
