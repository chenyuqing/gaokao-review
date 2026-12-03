import Foundation
import WebKit

// Keep the storage origin stable across app upgrades and installation locations.
final class LocalCourseware: NSObject, WKURLSchemeHandler {
    static let scheme = "gaokao-math"
    static let origin = "review"
    static let start = URL(string: "gaokao-math://review/index.html")!
    private let root: URL
    private let types = ["html": "text/html", "js": "application/javascript", "css": "text/css",
                         "json": "application/json", "webmanifest": "application/manifest+json",
                         "png": "image/png", "svg": "image/svg+xml", "webp": "image/webp",
                         "woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf"]

    init(root: URL) { self.root = root.standardizedFileURL }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.scheme == Self.scheme, url.host == Self.origin else {
            task.didFailWithError(URLError(.unsupportedURL)); return
        }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let type = types[file.pathExtension] else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        do {
            let data = try Data(contentsOf: file, options: .mappedIfSafe)
            let text = type.hasPrefix("text/") || ["js", "json", "webmanifest"].contains(file.pathExtension)
            // Fetch uses this status for response.ok, even on our local scheme.
            // A plain URLResponse exposes status 0 and rejects valid bundled JSON.
            guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": type + (text ? "; charset=utf-8" : ""),
                               "Content-Length": String(data.count)]) else {
                task.didFailWithError(URLError(.badServerResponse)); return
            }
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        } catch { task.didFailWithError(error) }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
