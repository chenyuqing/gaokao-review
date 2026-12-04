import Foundation
import WebKit

// A stable origin preserves local progress across app upgrades.
final class LocalCourseware: NSObject, WKURLSchemeHandler {
    static let scheme = "gaokao-english-vocab"
    static let origin = "review"
    static let start = URL(string: "gaokao-english-vocab://review/index.html")!
    private let root: URL
    private let types = ["html": "text/html", "js": "application/javascript", "css": "text/css",
                         "json": "application/json", "txt": "text/plain", "webmanifest": "application/manifest+json",
                         "png": "image/png", "svg": "image/svg+xml", "webp": "image/webp",
                         "m4a": "audio/mp4", "mp3": "audio/mpeg", "wav": "audio/wav",
                         "woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf"]

    init(root: URL) { self.root = root.resolvingSymlinksInPath().standardizedFileURL }

    func content(for request: URLRequest) throws -> (HTTPURLResponse, Data) {
        guard let url = request.url, url.scheme == Self.scheme, url.host == Self.origin else {
            throw URLError(.unsupportedURL)
        }
        let file = root.appendingPathComponent(url.path).resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let type = types[file.pathExtension.lowercased()] else {
            throw URLError(.fileDoesNotExist)
        }
        let data = try Data(contentsOf: file, options: .mappedIfSafe)
        var body = data, status = 200
        let text = type.hasPrefix("text/") || ["js", "json", "webmanifest"].contains(file.pathExtension)
        var headers = ["Content-Type": type + (text ? "; charset=utf-8" : ""), "Accept-Ranges": "bytes"]
        if let range = request.value(forHTTPHeaderField: "Range") {
            if let selected = Self.byteRange(range, count: data.count) {
                body = data.subdata(in: selected)
                status = 206
                headers["Content-Range"] = "bytes \(selected.lowerBound)-\(selected.upperBound - 1)/\(data.count)"
            } else {
                status = 416
                body = Data()
                headers["Content-Range"] = "bytes */\(data.count)"
            }
        }
        headers["Content-Length"] = String(body.count)
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else {
            throw URLError(.badServerResponse)
        }
        return (response, request.httpMethod == "HEAD" ? Data() : body)
    }

    static func byteRange(_ value: String, count: Int) -> Range<Int>? {
        guard count > 0, value.hasPrefix("bytes=") else { return nil }
        let parts = value.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2, parts.allSatisfy({ $0.allSatisfy({ $0.isASCII && $0.isNumber }) }) else { return nil }
        if parts[0].isEmpty {
            guard let suffix = Int(parts[1]), suffix > 0 else { return nil }
            return max(0, count - min(suffix, count))..<count
        }
        guard let start = Int(parts[0]), start >= 0, start < count else { return nil }
        let end: Int
        if parts[1].isEmpty { end = count - 1 }
        else { guard let parsed = Int(parts[1]), parsed >= start else { return nil }; end = min(parsed, count - 1) }
        return start..<(end + 1)
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        do {
            let (response, data) = try content(for: task.request)
            task.didReceive(response)
            if !data.isEmpty { task.didReceive(data) }
            task.didFinish()
        } catch { task.didFailWithError(error) }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
