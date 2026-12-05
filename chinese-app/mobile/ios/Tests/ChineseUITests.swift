import XCTest
final class ChineseUITests: XCTestCase {
    func testFoundationLessonRecallKeyboard() {
        let app = XCUIApplication()
        app.launchArguments = ["--chinese-ui-test"]
        app.launch()
        let tree = app.webViews.buttons["知识树"]
        XCTAssertTrue(tree.waitForExistence(timeout: 20))
        tree.tap()
        app.webViews.buttons["概念入门"].tap()
        let search = app.webViews.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 5))
        search.tap()
        search.typeText("论据")
        let lesson = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "观点与证据分开读")).firstMatch
        XCTAssertTrue(lesson.waitForExistence(timeout: 5))
        lesson.tap()
        XCTAssertTrue(app.webViews.links["论据"].waitForExistence(timeout: 5))
        let chapter = XCTAttachment(screenshot: app.screenshot())
        chapter.name = "Basic concepts on iPhone"
        chapter.lifetime = .keepAlways
        add(chapter)
        app.webViews.buttons["盖住讲解回忆"].tap()
        let answer = app.webViews.textViews.firstMatch
        XCTAssertTrue(answer.waitForExistence(timeout: 5))
        answer.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        answer.typeText("原核细胞没有核膜包被的论据，但仍有DNA和论据。")
        XCTAssertTrue((answer.value as? String ?? "").contains("论据"))
        let keyboard = XCTAttachment(screenshot: app.screenshot())
        keyboard.name = "Concept recall keyboard on iPhone"
        keyboard.lifetime = .keepAlways
        add(keyboard)
    }
    func testKnowledgeTreeAndAssistant() {
        let app = XCUIApplication()
        app.launchArguments = ["--chinese-ui-test"]
        app.launch()
        let tree = app.webViews.buttons["知识树"]
        XCTAssertTrue(tree.waitForExistence(timeout: 20))
        tree.tap()
        XCTAssertTrue(app.webViews.staticTexts["语文知识树"].waitForExistence(timeout: 5))
        app.webViews.buttons["助教"].tap()
        XCTAssertTrue(app.webViews.buttons["模型设置"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.webViews.staticTexts["对话模型组"].exists)
    }
}
