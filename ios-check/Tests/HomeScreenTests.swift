import XCTest

final class HomeScreenTests: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let out = "/tmp/captures"

    override func setUp() { continueAfterFailure = false }

    func testNeuve() throws { try check("Neuve", port: 4201) }
    func testAncienne() throws { try check("Ancienne", port: 4202) }
    func testReference() throws { try check("Reference", port: 4203) }

    func shot(_ name: String) {
        try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/\(name).png"))
    }

    /// Touche le premier élément trouvé parmi ces libellés.
    @discardableResult
    func tap(_ app: XCUIApplication, _ labels: [String], wait: TimeInterval = 6) -> Bool {
        let end = Date().addingTimeInterval(wait)
        repeat {
            for label in labels {
                let hit = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR identifier == %@", label, label))
                    .allElementsBoundByIndex.first { $0.exists && $0.isHittable }
                if let hit { hit.tap(); return true }
            }
            usleep(300_000)
        } while Date() < end
        return false
    }

    func fail(_ name: String, _ app: XCUIApplication, _ step: String) {
        shot("\(name)-ECHEC-\(step)")
        try? app.debugDescription.write(toFile: "\(out)/\(name)-ECHEC-\(step).txt", atomically: true, encoding: .utf8)
        XCTFail("\(name) : \(step)")
    }

    func check(_ name: String, port: Int) throws {
        safari.launch()
        tap(safari, ["Continue", "Not Now"], wait: 3)
        XCUIDevice.shared.system.open(URL(string: "http://localhost:\(port)/")!)
        sleep(5)
        shot("\(name)-0-safari")
        if !tap(safari, ["Share", "ShareButton"], wait: 2) {
            guard tap(safari, ["More", "MoreMenuButton", "Page Menu", "PageFormatMenuButton"], wait: 5) else { return fail(name, safari, "menu") }
            guard tap(safari, ["Share", "ShareButton"], wait: 5) else { return fail(name, safari, "partager") }
        }
        sleep(2)
        if !tap(safari, ["Add to Home Screen"], wait: 2) {
            tap(safari, ["View More", "More", "Edit Actions"], wait: 2)
            for _ in 0..<4 where !tap(safari, ["Add to Home Screen"], wait: 1) { safari.swipeUp() }
        }
        guard tap(safari, ["Add"], wait: 8) else { return fail(name, safari, "ajouter") }
        sleep(3)
        springboard.activate()
        let icon = springboard.icons[name]
        for _ in 0..<4 where !(icon.exists && icon.isHittable) { springboard.swipeLeft(); sleep(1) }
        guard icon.exists else { return fail(name, springboard, "icone") }
        icon.tap()
        sleep(8)
        shot("\(name)-1-accueil")

        let screen = springboard.coordinate(withNormalizedOffset: .zero)
        let size = springboard.frame.size
        let at = { (x: CGFloat, y: CGFloat) in screen.withOffset(CGVector(dx: x, dy: y)) }
        at(size.width / 2, size.height * 0.7).press(forDuration: 0.05, thenDragTo: at(size.width / 2, size.height * 0.3))
        sleep(2)
        shot("\(name)-2-accueil-defile")
        at(size.width / 2, size.height - 62).tap()
        sleep(2)
        shot("\(name)-3-patients")
        at(size.width / 2, size.height * 0.36).tap()
        sleep(2)
        shot("\(name)-4-dossier")
        at(size.width - 38, 92).tap()
        sleep(2)
        shot("\(name)-5-menu")
    }
}
