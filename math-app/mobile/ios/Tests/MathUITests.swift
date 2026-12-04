import XCTest

final class MathUITests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "cn.gaokao.math")

    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testMockExamKeyboardAndNavigation() {
        continueAfterFailure = false
        app.launchArguments = ["--isolated-math-ui-test"]
        app.launch()
        XCTAssertTrue(app.buttons["进入模拟考试"].waitForExistence(timeout: 20))
        app.buttons["进入模拟考试"].tap()
        app.buttons["直接开始内置原创卷"].tap()
        let question = app.buttons["第15题，未答"]
        for _ in 0..<5 {
            if question.isHittable { break }
            app.swipeUp()
        }
        XCTAssertTrue(question.exists)
        question.tap()
        let input = app.textViews.firstMatch
        XCTAssertTrue(input.waitForExistence(timeout: 5))
        input.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        input.typeText("c=sqrt(19)")
        XCTAssertTrue((input.value as? String)?.contains("sqrt(19)") == true)
        capture("mock-written-keyboard")
        if app.buttons["收起键盘"].exists { app.buttons["收起键盘"].tap() }
        let next = app.buttons["下一题"]
        for _ in 0..<3 { if next.isHittable { break }; app.swipeUp() }
        next.tap()
        let previous = app.buttons["上一题"]
        for _ in 0..<3 { if previous.isHittable { break }; app.swipeUp() }
        previous.tap()
        XCTAssertTrue((app.textViews.firstMatch.value as? String)?.contains("sqrt(19)") == true)
        app.buttons["交卷"].tap()
        let submit = app.buttons["确认交卷"]
        for _ in 0..<5 { if submit.isHittable { break }; app.swipeUp() }
        submit.tap()
        XCTAssertTrue(app.staticTexts["模拟卷复盘"].waitForExistence(timeout: 8))
        capture("mock-submitted-phone")
        app.terminate()
        app.launchArguments = []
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
