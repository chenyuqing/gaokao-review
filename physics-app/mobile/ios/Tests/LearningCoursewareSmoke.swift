import AppKit
import WebKit

@main
final class LearningCoursewareSmoke: NSObject, WKNavigationDelegate {
    private var webView: WKWebView!
    private var window: NSWindow!
    private var script = ""
    private var widths = [320, 390, 430]
    private var results: [[String: Any]] = []
    static func main() {
        guard CommandLine.arguments.count == 3 else { exit(2) }
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        let runner = LearningCoursewareSmoke()
        runner.script = try! String(contentsOfFile: CommandLine.arguments[2], encoding: .utf8)
        runner.run(URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true))
        withExtendedLifetime(runner) { app.run() }
    }
    private func run(_ root: URL) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.setURLSchemeHandler(LocalCourseware(root: root), forURLScheme: LocalCourseware.scheme)
        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: config)
        webView.navigationDelegate = self
        window = NSWindow(contentRect: webView.frame, styleMask: .borderless, backing: .buffered, defer: false)
        window.contentView = webView
        webView.load(URLRequest(url: LocalCourseware.start))
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { fputs("WebKit test timed out\n", stderr); exit(1) }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { next() }
    private func next() {
        guard !widths.isEmpty else {
            let data = try! JSONSerialization.data(withJSONObject: results, options: [.prettyPrinted, .sortedKeys])
            print(String(data: data, encoding: .utf8)!)
            exit(results.contains { ($0["failures"] as? [String])?.isEmpty == false } ? 1 : 0)
        }
        let width = widths.removeFirst()
        window.setContentSize(NSSize(width: width, height: 844))
        webView.setFrameSize(NSSize(width: width, height: 844))
        webView.callAsyncJavaScript(script, arguments: ["expectedWidth": width], in: nil, in: .page) { result in
            switch result {
            case .success(let value): self.results.append(value as? [String: Any] ?? ["failures": ["No result"]])
            case .failure(let error):
                let details = (error as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String
                self.results.append(["width": width, "failures": [details ?? error.localizedDescription]])
            }
            self.next()
        }
    }
}
