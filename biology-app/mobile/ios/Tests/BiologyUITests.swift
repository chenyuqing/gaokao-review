import XCTest
final class BiologyUITests: XCTestCase {
    func testKnowledgeTreeAndAssistant() {
        let app = XCUIApplication()
        app.launchArguments = ["--biology-ui-test"]
        app.launch()
        let tree = app.webViews.buttons["知识树"]
        XCTAssertTrue(tree.waitForExistence(timeout: 20))
        tree.tap()
        XCTAssertTrue(app.webViews.staticTexts["生物知识树"].waitForExistence(timeout: 5))
        app.webViews.buttons["助教"].tap()
        XCTAssertTrue(app.webViews.buttons["模型设置"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.webViews.staticTexts["对话模型组"].exists)
    }
}
