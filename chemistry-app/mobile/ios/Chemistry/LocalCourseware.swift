import Foundation
import WebKit

// A stable origin keeps review history independent of the bundle's installation path.
final class LocalCourseware: NSObject, WKURLSchemeHandler {
    static let scheme = "chemistry"
    static let origin = "review"
    static let start = URL(string: "chemistry://review/index.html")!
    private let root: URL
    private let types = ["html": "text/html", "js": "application/javascript", "css": "text/css",
                         "webp": "image/webp", "png": "image/png", "svg": "image/svg+xml",
                         "woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf"]

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == Self.origin else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let mime = types[file.pathExtension] else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        do {
            let data = try Data(contentsOf: file, options: .mappedIfSafe)
            task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: data.count,
                                        textEncodingName: mime.hasPrefix("text/") || mime == "application/javascript" ? "utf-8" : nil))
            task.didReceive(data)
            task.didFinish()
        } catch {
            task.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        // Each bundled file is served synchronously in the start callback.
    }
}
