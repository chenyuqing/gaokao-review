import XCTest

final class MathUITests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "cn.gaokao.math")

    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testPhoneLearningAndKeyboard() {
        continueAfterFailure = false
        app.launch()
        XCTAssertTrue(app.buttons["首页"].waitForExistence(timeout: 20))
        app.buttons["首页"].tap()
        capture("01-home")
        app.buttons["我的与设置"].tap()
        XCTAssertTrue(app.staticTexts["0.3.4 (2)"].waitForExistence(timeout: 8))
        capture("02-native-version")

        app.buttons["知识"].tap()
        let chapter = app.buttons.containing(NSPredicate(format: "label CONTAINS %@", "集合、逻辑与不等式")).firstMatch
        XCTAssertTrue(chapter.waitForExistence(timeout: 5))
        chapter.tap()
        let lesson = app.buttons.containing(NSPredicate(format: "label CONTAINS %@", "集合的基本运算")).firstMatch
        XCTAssertTrue(lesson.waitForExistence(timeout: 5))
        lesson.tap()
        XCTAssertTrue(app.buttons["概念"].waitForExistence(timeout: 5))
        app.buttons["概念"].tap()
        capture("03-offline-concept")
        app.swipeUp()
        app.buttons["看一道例题"].tap()
        if app.buttons["展开第一步"].exists { app.buttons["展开第一步"].tap() }
        for _ in 0..<4 {
            if !app.buttons["继续下一步"].exists { break }
            app.swipeUp()
            app.buttons["继续下一步"].tap()
        }
        app.swipeUp()
        app.buttons["自己试一道"].tap()
        let firstQuestion = app.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", "开始答题", "再练一次")).firstMatch
        XCTAssertTrue(firstQuestion.waitForExistence(timeout: 5))
        firstQuestion.tap()
        capture("04-question")

        app.buttons["助教"].tap()
        XCTAssertTrue(app.staticTexts["已带入：01-01 · 先看全集 · 练习"].waitForExistence(timeout: 5))
        let input = app.textViews.firstMatch
        XCTAssertTrue(input.waitForExistence(timeout: 5))
        input.tap()
        input.typeText("Explain the complement.")
        let dismiss = app.buttons["收起键盘"]
        XCTAssertTrue(dismiss.waitForExistence(timeout: 5))
        capture("05-keyboard")
        XCTAssertTrue(dismiss.isHittable)
        dismiss.tap()
        XCTAssertTrue(app.buttons["首页"].waitForExistence(timeout: 5))
        app.buttons["模型设置"].tap()
        XCTAssertTrue(app.secureTextFields.firstMatch.waitForExistence(timeout: 5))
        capture("06-model-settings")
        app.buttons["首页"].tap()
    }
}
