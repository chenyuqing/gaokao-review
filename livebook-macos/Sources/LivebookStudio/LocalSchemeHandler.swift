import Foundation
import LivebookCore
import WebKit

final class LocalSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "livebook"
    static let appHost = "app"
    static let bookHost = "book"
    static let startURL = URL(string: "livebook://app/index.html")!

    private let webRoot: URL
    private let store: BookLibraryStore
    private let mimeTypes: [String: String] = [
        "html": "text/html",
        "js": "application/javascript",
        "css": "text/css",
        "json": "application/json",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "png": "image/png",
        "svg": "image/svg+xml",
        "webp": "image/webp",
        "m4a": "audio/mp4",
        "mp3": "audio/mpeg",
        "wav": "audio/wav",
        "woff2": "font/woff2",
        "woff": "font/woff",
        "txt": "text/plain"
    ]

    init(webRoot: URL, store: BookLibraryStore) {
        self.webRoot = webRoot.resolvingSymlinksInPath().standardizedFileURL
        self.store = store
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let req = urlSchemeTask.request
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let self else { return }
            do {
                let (response, data) = try self.content(for: req)
                urlSchemeTask.didReceive(response)
                if !data.isEmpty { urlSchemeTask.didReceive(data) }
                urlSchemeTask.didFinish()
            } catch {
                urlSchemeTask.didFailWithError(error)
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func content(for request: URLRequest) throws -> (HTTPURLResponse, Data) {
        guard let url = request.url, url.scheme == Self.scheme else {
            throw URLError(.unsupportedURL)
        }
        let file: URL
        if url.host == Self.appHost {
            let rel = url.path.hasPrefix("/") ? String(url.path.dropFirst()) : url.path
            let resolved = rel.isEmpty ? "index.html" : rel
            file = webRoot.appendingPathComponent(resolved).resolvingSymlinksInPath().standardizedFileURL
            guard file.path.hasPrefix(webRoot.path + "/") else {
                throw URLError(.noPermissionsToReadFile)
            }
        } else if url.host == Self.bookHost {
            let comps = url.pathComponents.filter { $0 != "/" }
            guard comps.count >= 2 else { throw URLError(.fileDoesNotExist) }
            let bookId = comps[0]
            let relPath = comps.dropFirst().joined(separator: "/")
            let bookRoot = store.bookDirectory(for: bookId).resolvingSymlinksInPath().standardizedFileURL
            if comps.count == 3 && comps[1] == "pages",
               let pageNum = parsePageNumber(from: comps[2]) {
                _ = try? store.ensurePageAssets(bookId: bookId, pageNumber: pageNum)
            }
            file = bookRoot.appendingPathComponent(relPath).resolvingSymlinksInPath().standardizedFileURL
            guard file.path.hasPrefix(bookRoot.path + "/") else {
                throw URLError(.noPermissionsToReadFile)
            }
        } else {
            throw URLError(.unsupportedURL)
        }

        let ext = file.pathExtension.lowercased()
        guard let mime = mimeTypes[ext], FileManager.default.fileExists(atPath: file.path) else {
            throw URLError(.fileDoesNotExist)
        }
        let data = try Data(contentsOf: file, options: .mappedIfSafe)
        var body = data
        var status = 200
        let isText = mime.hasPrefix("text/") || ["js", "json"].contains(ext)
        var headers = [
            "Content-Type": mime + (isText ? "; charset=utf-8" : ""),
            "Accept-Ranges": "bytes",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": url.host == Self.bookHost ? "no-cache" : "max-age=3600"
        ]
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

    private func parsePageNumber(from fileName: String) -> Int? {
        guard fileName.hasPrefix("p-"), fileName.hasSuffix(".jpg") else { return nil }
        let numStr = fileName.dropFirst(2).dropLast(4)
        return Int(numStr)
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
        else {
            guard let parsed = Int(parts[1]), parsed >= start else { return nil }
            end = min(parsed, count - 1)
        }
        return start..<(end + 1)
    }
}
