"""Browser smoke test with a fully simulated PVE origin. No server login required."""
from playwright.sync_api import expect, sync_playwright


def check(browser):
    page = browser.new_page(reduced_motion="reduce")
    errors, posts, initial = [], [], []
    status = 200
    guests = [
        dict(type="lxc", node="pve", vmid=112, id="lxc/112", name="Media & <Test>", status="stopped"),
        dict(type="qemu", node="pve", vmid=113, id="qemu/113", name="Lab", status="running"),
    ]
    nodes = [dict(type="node", id="node/"+n, node=n, status="online") for n in ("pve", "newhost")]

    def respond(route):
        request = route.request
        url = request.url.removeprefix("https://reborn.test")
        if request.method == "POST":
            posts.append((url, request.headers.get("csrfpreventiontoken")))
            guests[0]["status"] = "running"
            return route.fulfill(json={"data": "UPID:newhost:1"})
        if url == "/":
            return route.fulfill(content_type="text/html", body="""
                <html><body>
                <div id="classic-ui" style="position:fixed;inset:0;z-index:19000">Proxmox</div>
                <div id="login">Login</div>
                <script>window.Proxmox={UserName:null,CSRFPreventionToken:'fixture'}</script>
                <script defer src="/pve2/js/reborn-control.js"></script>
                <script defer src="/pve2/js/reborn-dashboard.js"></script>
                </body></html>""")
        if url.startswith("/pve2/css/"):
            name = url.split("reborn-")[1].split("?")[0]
            return route.fulfill(path="Reborn.css" if name == "classic.css" else name, content_type="text/css")
        if url.startswith("/pwt/themes/"):
            return route.fulfill(body="", content_type="text/css")
        if url.startswith("/pve2/images/"):
            return route.fulfill(path=url.split("reborn-")[1].split("?")[0], content_type="image/svg+xml")
        if url.startswith("/pve2/js/"):
            return route.fulfill(path="control.js" if "control" in url else "reborn.js", content_type="application/javascript")
        if url.startswith("/?"):
            return route.fulfill(body="mock console", content_type="text/html")
        if url == "/api2/json/cluster/resources":
            storage = dict(type="storage", node="pve", id="storage/pve/local", storage="local",
                           disk=88, maxdisk=100, status="available")
            data = {"data": nodes + guests + [storage]}
            if not initial:
                initial.append((route, data))
                return
            return route.fulfill(json=data, status=status)
        if url == "/api2/json/cluster/tasks":
            return route.fulfill(json={"data": []})
        if "/rrddata?" in url:
            return route.fulfill(json={"data": [{"time": 10, "cpu": .5, "netin": 1024},
                                                {"time": 20, "cpu": .2, "netin": 2048}]})
        if url.startswith("/api2/json/nodes/newhost/tasks/"):
            return route.fulfill(json={"data": {"status": "stopped", "exitstatus": "OK"}})
        errors.append(url)
        route.abort()

    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", respond)
    page.goto("https://reborn.test/")
    # First factor only: Proxmox may already have the username while waiting for 2FA.
    page.evaluate("""() => {
        Object.assign(Proxmox,{UserName:'test@pve',LoggedOut:true});
        document.body.append(document.createElement('div'));
    }""")
    expect(page.locator("#splash")).to_be_hidden()
    assert not initial
    # Simulate the real login callback and stall the first API response. Even the
    # first paint must cover high-z-index native windows until the dashboard opens.
    assert page.evaluate("""() => new Promise(resolve=>{
        Proxmox.LoggedOut=false;
        document.getElementById('login').remove();
        requestAnimationFrame(()=>resolve(document.elementFromPoint(10,10).id));
    })""") == "pve-reborn"
    expect(page.locator("#splash")).to_be_visible()
    page.locator("#classic-ui").evaluate("el=>el.style.zIndex='0'")
    route, data = initial[0]
    route.fulfill(json=data)
    expect(page.locator("#checks")).to_contain_text("88 %")
    expect(page.locator("#splash")).to_be_hidden()
    page.keyboard.press("Escape")
    expect(page.locator("#app")).not_to_be_visible()
    page.locator("#open").click()
    expect(page.locator("#app")).to_be_visible()
    page.locator("#netGraph .track").focus()
    page.keyboard.press("Home")
    expect(page.locator("#netGraph .tooltip")).to_contain_text("1 KiB/s")
    page.keyboard.press("End")
    expect(page.locator("#netGraph .tooltip")).to_contain_text("2 KiB/s")
    page.locator("nav [data-page=settings]").click()
    page.locator('[data-limit="90"]').click()
    page.locator("nav [data-page=home]").click()
    expect(page.locator("#count")).not_to_be_visible()
    page.locator('[data-id="lxc/112"]').click()
    expect(page.locator("h1")).to_contain_text("Media & <Test>")
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.locator("[data-power=start]").click()
    assert not posts

    # A guest migrating after selection must not receive the stale request.
    page.on("dialog", lambda dialog: dialog.accept())
    guests[0]["node"] = "newhost"
    page.locator("[data-power=start]").click()
    expect(page.locator("#notice")).to_contain_text("Ansicht aktualisieren")
    expect(page.locator(".facts")).to_contain_text("newhost")
    assert not posts
    page.locator("[data-power=start]").click()
    expect(page.locator("#notice")).to_contain_text("abgeschlossen")
    assert posts == [("/api2/json/nodes/newhost/lxc/112/status/start", "fixture")], posts

    for kind in ("xtermjs", "novnc"):
        if kind == "novnc":
            page.locator("nav [data-page=qemu]").click()
            page.locator(".guest").click()
        page.locator("[data-console]").click()
        assert kind+"=1" in page.locator("#screen iframe").get_attribute("src")
        if kind == "xtermjs":
            page.locator("#terminals select").select_option("qemu/113")
            expect(page.locator("#screen iframe")).to_have_count(2)
            assert "novnc=1" in page.locator("#screen iframe:visible").get_attribute("src")
            page.locator('[data-tab="lxc/112"]').click()
            assert "xtermjs=1" in page.locator("#screen iframe:visible").get_attribute("src")
            page.locator('[data-end="qemu/113"]').click()
            expect(page.locator("#screen iframe")).to_have_count(1)
        page.locator("[data-close]").click()

    status = 503
    page.locator("#refresh").click()
    expect(page.locator("[data-power=stop]")).to_be_disabled()
    status = 401
    page.locator("#refresh").click()
    expect(page.locator("#app")).not_to_be_visible()
    assert len(posts) == 1 and not errors, (posts, errors)


if __name__ == "__main__":
    with sync_playwright() as pw:
        check(pw.chromium.launch(channel="chrome"))
    print("Mock PVE: OK")
