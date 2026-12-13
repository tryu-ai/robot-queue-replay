"""Exercise all public assumptions and a local CSV in a real browser."""

import argparse
import csv
import io
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

HOME = Path(__file__).resolve().parent


def run(base, channel, shots):
    with sync_playwright() as pw:
        b = pw.chromium.launch(**({"channel": channel} if channel else {}))
        for w in (320, 365, 390, 640, 780, 980, 1360):
            for language in ("zh", "en"):
                errors = []
                requests = []
                context = b.new_context(
                    locale="fr-FR",
                    viewport={"width": w, "height": 920},
                    service_workers="block",
                )
                p = context.new_page()
                p.on("pageerror", lambda e: errors.append(str(e)))

                def guard(route):
                    u = route.request.url
                    if u.startswith("http"):
                        requests.append(u)
                        if u != base:
                            return route.abort()
                    route.continue_()

                context.route("**/*", guard)
                p.set_default_timeout(3500)
                p.goto(base + "#" + language)

                def text(k):
                    return p.inner_text("#" + k)

                def click(k):
                    p.click("#" + k)

                def check():
                    assert not errors, errors
                    assert (
                        p.evaluate("document.documentElement.scrollWidth-innerWidth")
                        <= 1
                    ), (w, language)
                    assert p.evaluate(
                        "Array.from(document.querySelectorAll('select:not([hidden])')).every(e=>e.clientWidth+2>=e.scrollWidth)"
                    )

                def upload(data):
                    p.set_input_files(
                        "#upload",
                        dict(name="anonymous.csv", mimeType="text/csv", buffer=data),
                    )

                def gained():
                    return p.locator(".result b").all_text_contents()

                def get(key):
                    with p.expect_download() as box:
                        click(key)
                    return box.value.path().read_bytes()

                assert gained() == ["+12", "+24", "+51"] and "96.618" in text("case")
                assert "78.418" in text("timeline") and "18.2" in text("timeline")
                assert "#" + language in p.locator("#back").get_attribute("href")
                check()
                if shots and w in (390, 1360):
                    shots.mkdir(exist_ok=True, parents=True)
                    p.screenshot(
                        path=shots / f"sequence-{w}-{language}.png", full_page=True
                    )
                click("next")
                assert "96.618" not in text("case")
                click("startHere")
                assert "96.618" in text("case")
                p.locator("#cut").fill("0")
                assert gained() == ["+0"] * 3
                p.locator("#cut").fill("50")
                assert gained() == ["+21", "+50", "+80"]
                click("reset")
                for i, values in enumerate(
                    [(12, 24, 51), (1, 1, 10), (2, 10, 25), (1, 2, 14), (1, 4, 18)]
                ):
                    p.select_option("#part", str(i))
                    assert gained() == ["+" + str(n) for n in values]
                    check()
                click("file")
                assert not p.is_visible("#results")
                p.locator("summary").click()
                check()
                sample = get("example")
                assert len(sample.splitlines()) == 8
                click("demo")
                assert gained() == ["+1", "+2", "+3"]
                check()
                click("lang")
                assert gained() == ["+1", "+2", "+3"]
                check()
                click("clear")
                assert not p.is_visible("#results") and not text("case")
                upload(sample)
                expect(p.locator(".result b")).to_have_text(["+1", "+2", "+3"])
                out = list(csv.DictReader(io.StringIO(get("save").decode())))
                assert len(out) == 3
                assert {r["source"] for r in out} == {"local"}
                assert [r["extra_on_time"] for r in out] == ["1", "2", "3"]
                assert set(out[0]) == set(
                    "source cut_pct step case targets failed recorded_on_time late_successes extra_on_time extra_from_late_start".split()
                )
                for data in [
                    b"\xff\xfe",
                    b"bad header",
                    sample.replace(b"92,142", b"89,142"),
                    sample + b"2,X,0,68,75,,,\n",
                ]:
                    upload(data)
                    expect(p.locator("#status")).to_have_class("warn")
                    assert not p.is_visible("#results") and not text("case")
                    check()
                upload(sample.splitlines()[0] + b"\n1,T,2,2,3,3,0\n")
                expect(p.locator(".result b")).to_have_text(["+0"] * 3)
                check()
                click("lab")
                assert gained() == ["+12", "+24", "+51"]
                assert p.evaluate("input===null && !own")
                click("lang")
                assert "#" + language in p.locator("#parent").get_attribute("href")
                check()
                assert len(requests) == int(base.startswith("http")), requests
                print(w, language, "OK", len(requests), "requests", flush=True)
                context.close()
        b.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default=(HOME / "index.html").as_uri())
    parser.add_argument("--channel")
    parser.add_argument("--shots", type=Path)
    a = parser.parse_args()
    run(a.url, a.channel, a.shots)
