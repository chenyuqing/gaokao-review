import XCTest

final class PhysicsUITests: XCTestCase {
    private func capture(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func reveal(_ element: XCUIElement, in app: XCUIApplication) {
        for _ in 0..<9 {
            if element.isHittable { return }
            app.swipeUp()
        }
        XCTAssertTrue(element.isHittable, "Control must be reachable without obscuring the bottom bar")
    }

    private func text(_ fragment: String, in app: XCUIApplication) -> XCUIElement {
        app.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", fragment)).firstMatch
    }

    func testLaunchAndStudyMap() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["--physics-ui-test"]
        app.launch()
        let tree = app.webViews.buttons["知识树"]
        XCTAssertTrue(tree.waitForExistence(timeout: 15))
        tree.tap()
        XCTAssertTrue(app.webViews.staticTexts["物理知识树"].waitForExistence(timeout: 5))
    }

    func testPhysicalTimeChartAndFormulaOnPhone() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["--physics-ui-test"]
        app.launch()
        defer { app.terminate() }
        let labTab = app.buttons["实验室"]
        XCTAssertTrue(labTab.waitForExistence(timeout: 20))
        labTab.tap()
        let projectile = app.buttons.containing(NSPredicate(format: "label CONTAINS %@", "平抛运动")).firstMatch
        XCTAssertTrue(projectile.waitForExistence(timeout: 5))
        projectile.tap()
        let half = app.buttons["½ 时刻"]
        reveal(half, in: app)
        half.tap()
        XCTAssertTrue(text("0.50 / 1.00 s", in: app).waitForExistence(timeout: 5))
        capture(app, "iphone-projectile-half-flight")

        let quarterSpeed = app.buttons["0.25倍速"]
        reveal(quarterSpeed, in: app)
        quarterSpeed.tap()
        app.buttons["▶ 播放过程"].tap()
        let clockMoved = NSPredicate { _, _ in
            !self.text("0.50 / 1.00 s", in: app).exists
        }
        XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: clockMoved, object: nil)], timeout: 5), .completed)
        let pause = app.buttons["Ⅱ 暂停过程"]
        XCTAssertTrue(pause.exists)
        pause.tap()

        let chartTime = app.sliders["图表时间"]
        reveal(chartTime, in: app)
        chartTime.adjust(toNormalizedSliderPosition: 0.75)
        XCTAssertTrue(text("当前时刻", in: app).exists)
        capture(app, "iphone-chart-touch-scrub")

        let formula = app.buttons.containing(NSPredicate(format: "label CONTAINS %@", "把图像写成公式")).firstMatch
        reveal(formula, in: app)
        formula.tap()
        let formulaLabel = text("水平方向：匀速", in: app)
        reveal(formulaLabel, in: app)
        capture(app, "iphone-formulas")

        app.buttons["助教"].tap()
        XCTAssertTrue(app.buttons["模型设置"].waitForExistence(timeout: 5))
        capture(app, "iphone-assistant-entry")
    }
}
