import XCTest

final class OrionTVUITests: XCTestCase {
    private var targetBundleId: String {
        ProcessInfo.processInfo.environment["ORION_BUNDLE_ID"] ?? "com.oriontv.4Q666WUL4W"
    }

    private func targetApp() -> XCUIApplication {
        let app = XCUIApplication(bundleIdentifier: targetBundleId)
        app.activate()
        return app
    }

    private func press(_ button: XCUIRemote.Button, count: Int = 1, delayUs: useconds_t = 350_000) {
        for _ in 0..<count {
            XCUIRemote.shared.press(button)
            usleep(delayUs)
        }
    }

    private func snap(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testWake() throws {
        press(.menu)
        sleep(1)
    }

    func testInspectHierarchy() throws {
        let app = targetApp()
        sleep(2)
        snap("hierarchy")
        print("BUTTONS:", app.buttons.allElementsBoundByIndex.map { "\($0.label) [focus=\($0.hasFocus)]" })
        print("STATICS:", app.staticTexts.allElementsBoundByIndex.prefix(40).map { $0.label })
    }

    func testSmokeHome() throws {
        let app = targetApp()
        sleep(2)
        snap("home")
        XCTAssertTrue(app.staticTexts["首页"].exists || app.buttons.count > 0)
    }

    func testPlaybackAndSeek() throws {
        _ = targetApp()
        sleep(2)
        snap("01_home")

        // Move down from header/tabs to first video card and open player
        press(.down, count: 2)
        snap("02_card_focused")
        press(.select)
        sleep(6)
        snap("03_playing")

        // Open native transport bar
        press(.down)
        sleep(1)
        snap("04_transport_bar")

        // Close transport bar, seek forward 20s (10s x 2), then re-open bar
        press(.menu)
        usleep(600_000)
        press(.right, count: 2)
        sleep(2)
        press(.down)
        sleep(1)
        snap("05_after_seek")

        // Toggle Play/Pause
        press(.menu)
        usleep(500_000)
        press(.playPause)
        sleep(1)
        snap("06_paused")
        press(.playPause)
        sleep(1)

        // Exit player back to previous screen
        press(.menu)
        sleep(2)
        snap("07_after_exit")
    }

    func testInspectDetail() throws {
        let app = XCUIApplication(bundleIdentifier: targetBundleId)
        app.terminate()
        usleep(400_000)
        app.activate()
        sleep(3)
        snap("detail_01_home")

        // Switch to 热门剧集 tab if present so cards open the detail screen instead of direct playback
        press(.down, count: 1)
        usleep(300_000)
        press(.right, count: 1)
        usleep(300_000)
        press(.select)
        sleep(2)
        snap("detail_02_tab")

        // Move down into the poster grid and open the first item's detail page
        press(.down, count: 1)
        usleep(300_000)
        press(.select)

        // Wait up to 8s for detail page sources/episodes to load
        let playlistTitle = app.staticTexts["播放列表"]
        _ = playlistTitle.waitForExistence(timeout: 8)
        sleep(2)
        snap("detail_03_page")

        // Scroll down slightly or move focus into episode list to verify lower section too
        press(.down, count: 2)
        sleep(1)
        snap("detail_04_scrolled")
    }
}
