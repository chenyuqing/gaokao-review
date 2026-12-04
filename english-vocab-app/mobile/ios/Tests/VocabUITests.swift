import XCTest
final class VocabUITests: XCTestCase {
 func testLaunchAndVocabulary() {
  let app = XCUIApplication(); app.launch()
  let begin = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "开始背单词")).firstMatch
  XCTAssertTrue(begin.waitForExistence(timeout: 20)); begin.tap()
  XCTAssertTrue(app.webViews.buttons["揭晓词义"].waitForExistence(timeout: 5))
 }
}
