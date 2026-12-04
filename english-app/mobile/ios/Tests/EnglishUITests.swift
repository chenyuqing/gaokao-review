import XCTest

final class EnglishUITests: XCTestCase {
    func testLaunchAndStudyMap() {
        let app = XCUIApplication()
        app.launch()
        let begin = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "开始今天的进步")).firstMatch
        if begin.waitForExistence(timeout: 8) { begin.tap() }
        let study = app.webViews.buttons["学习"]
        XCTAssertTrue(study.waitForExistence(timeout: 15))
        study.tap()
        XCTAssertTrue(app.webViews.staticTexts["知识地图"].waitForExistence(timeout: 5))
    }
}
