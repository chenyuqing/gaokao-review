import XCTest
@testable import EnglishReview

final class EnglishRuntimeTests: XCTestCase {
    func testByteRanges() {
        XCTAssertEqual(LocalCourseware.byteRange("bytes=0-1", count: 100), 0..<2)
        XCTAssertEqual(LocalCourseware.byteRange("bytes=20-", count: 100), 20..<100)
        XCTAssertEqual(LocalCourseware.byteRange("bytes=-12", count: 100), 88..<100)
        XCTAssertEqual(LocalCourseware.byteRange("bytes=0-200", count: 100), 0..<100)
        for invalid in ["bytes=-", "bytes=100-", "bytes=8-7", "bytes=-0", "bytes=0-1,4-5"] {
            XCTAssertNil(LocalCourseware.byteRange(invalid, count: 100))
        }
    }
    func testBundledAudioAndRangeResponse() throws {
        let handler = LocalCourseware(root: Bundle.main.bundleURL.appendingPathComponent("Web"))
        var request = URLRequest(url: URL(string: "gaokao-english://review/assets/audio/listening-museum.m4a")!)
        let (full, audio) = try handler.content(for: request)
        XCTAssertEqual(full.statusCode, 200)
        XCTAssertEqual(full.mimeType, "audio/mp4")
        XCTAssertGreaterThan(audio.count, 100)
        request.setValue("bytes=0-31", forHTTPHeaderField: "Range")
        let (partial, bytes) = try handler.content(for: request)
        XCTAssertEqual(partial.statusCode, 206)
        XCTAssertEqual(bytes, audio.prefix(32))
        request.setValue("bytes=999999999-", forHTTPHeaderField: "Range")
        XCTAssertEqual(try handler.content(for: request).0.statusCode, 416)
    }
}
