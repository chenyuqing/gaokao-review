import XCTest
final class VocabUITests: XCTestCase {
 func testPracticeModesKeepTheirOwnDrafts() {
  continueAfterFailure = false
  let app = XCUIApplication(); app.launchArguments = ["--ui-test-isolated"]; app.launch()
  let listen = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "听音辨义")).firstMatch
  XCTAssertTrue(listen.waitForExistence(timeout: 20)); app.swipeUp(); listen.tap()
  XCTAssertTrue(app.webViews.staticTexts["听音选义"].waitForExistence(timeout: 5))
  app.webViews.links["暂停并返回首页"].tap()
  let spell = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "拼写练习")).firstMatch
  app.swipeUp(); spell.tap()
  let fields = app.webViews.textFields.matching(NSPredicate(format: "label BEGINSWITH %@", "第 "))
  XCTAssertTrue(fields.element(boundBy: 0).waitForExistence(timeout: 5)); XCTAssertEqual(fields.count, 7)
  fields.element(boundBy: 0).tap(); app.typeText("abi")
  app.webViews.links["暂停并返回首页"].tap()
  let resumeListen = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "继续听音辨义")).firstMatch
  XCTAssertTrue(resumeListen.waitForExistence(timeout: 5)); resumeListen.tap()
  XCTAssertTrue(app.webViews.staticTexts["听音选义"].waitForExistence(timeout: 5))
  app.webViews.links["暂停并返回首页"].tap()
  app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "继续拼写练习")).firstMatch.tap()
  XCTAssertTrue(fields.element(boundBy: 0).waitForExistence(timeout: 5))
  XCTAssertEqual((0..<3).map { fields.element(boundBy: $0).value as? String ?? "" }.joined(), "abi")
  fields.element(boundBy: 3).tap(); app.typeText("lity")
  app.webViews.buttons["检查拼写"].tap()
  XCTAssertTrue(app.webViews.staticTexts["答对了！"].waitForExistence(timeout: 5))
  let shot = XCTAttachment(screenshot: app.screenshot()); shot.name = "mode-switch-keeps-spelling"; shot.lifetime = .keepAlways; add(shot)
 }
 func testLaunchAndVocabulary() {
  let app = XCUIApplication(); app.launchArguments = ["--ui-test-isolated"]; app.launch()
  let begin = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "开始背单词")).firstMatch
  XCTAssertTrue(begin.waitForExistence(timeout: 20)); begin.tap()
  XCTAssertTrue(app.webViews.buttons["揭晓词义"].waitForExistence(timeout: 5))
 }

 func testSpellingInlineLetters() {
  continueAfterFailure = false
  let app = XCUIApplication()
  app.launchArguments = ["--ui-test-isolated"]
  app.launch()
  let practice = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "拼写练习")).firstMatch
  XCTAssertTrue(practice.waitForExistence(timeout: 20))
  app.swipeUp()
  practice.tap()
  let fields = app.webViews.textFields.matching(NSPredicate(format: "label BEGINSWITH %@", "第 "))
  XCTAssertTrue(fields.element(boundBy: 0).waitForExistence(timeout: 5))
  XCTAssertEqual(fields.count, 7)
  XCTAssertFalse(app.webViews.textFields["输入英文单词"].exists)

  fields.element(boundBy: 0).tap()
  app.typeText("abi")
  XCTAssertEqual(fields.element(boundBy: 0).value as? String, "a")
  XCTAssertEqual(fields.element(boundBy: 1).value as? String, "b")
  XCTAssertEqual(fields.element(boundBy: 2).value as? String, "i")
  app.typeText(XCUIKeyboardKey.delete.rawValue)
  XCTAssertEqual(fields.element(boundBy: 2).value as? String, "")
  app.typeText("i")
  fields.element(boundBy: 1).tap()
  app.typeText("x")
  XCTAssertEqual(fields.element(boundBy: 1).value as? String, "x")
  fields.element(boundBy: 1).tap()
  app.typeText("b")
  fields.element(boundBy: 3).tap()
  app.typeText("lity")
  XCTAssertEqual((0..<7).map { fields.element(boundBy: $0).value as? String ?? "" }.joined(), "ability")
  let shot = XCTAttachment(screenshot: app.screenshot())
  shot.name = "ability-typed-on-underlines"; shot.lifetime = .keepAlways; add(shot)
  app.webViews.buttons["检查拼写"].tap()
  XCTAssertTrue(app.webViews.staticTexts["答对了！"].waitForExistence(timeout: 5))
  XCTAssertEqual((0..<7).map { fields.element(boundBy: $0).value as? String ?? "" }.joined(), "ability")
  app.webViews.buttons["下一题"].tap()
  XCTAssertTrue(fields.element(boundBy: 0).waitForExistence(timeout: 5))
  XCTAssertEqual((0..<fields.count).map { fields.element(boundBy: $0).value as? String ?? "" }.joined(), "")
 }
}
