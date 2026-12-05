import SwiftUI
import WebKit
import SafariServices

@main
struct ChineseReviewApp: App {
    var body: some Scene {
        WindowGroup {
            ChineseReviewView()
                .ignoresSafeArea()
                .preferredColorScheme(.light)
        }
    }
}

private struct ChineseReviewView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> ChineseViewController { ChineseViewController() }
    func updateUIViewController(_ controller: ChineseViewController, context: Context) {}
}

final class ChineseViewController: UIViewController, WKNavigationDelegate {
    private let tutor = TutorBridge()
    private var webView: WKWebView!
    private var ready = false
    private var lastViewport = ""
    private var sharingFile: URL?
    private let background = UIColor(red: 255/255, green: 242/255, blue: 232/255, alpha: 1)

    override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = background
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.websiteDataStore = .default()
        let assets = Bundle.main.bundleURL.appendingPathComponent("Web", isDirectory: true)
        config.setURLSchemeHandler(LocalCourseware(root: assets), forURLScheme: LocalCourseware.scheme)
        config.userContentController.add(tutor, name: "tutor")
        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = background
        webView.underPageBackgroundColor = background
        webView.scrollView.backgroundColor = background
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.keyboardDismissMode = .interactive
        webView.scrollView.alwaysBounceHorizontal = false
        #if DEBUG
        webView.isInspectable = true
        #endif
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        // The viewport ends at the keyboard, but reaches the physical bottom when it closes.
        view.keyboardLayoutGuide.usesBottomSafeArea = false
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
        ])
        tutor.shareProgress = { [weak self] text, raw, reply in self?.share(text, raw: raw, reply: reply) }
        webView.load(URLRequest(url: ProcessInfo.processInfo.arguments.contains("--chinese-ui-test") ? URL(string: LocalCourseware.start.absoluteString + "?test=1")! : LocalCourseware.start))
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateViewport()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        updateViewport()
    }

    private func updateViewport() {
        guard ready, webView != nil else { return }
        let keyboard = view.keyboardLayoutGuide.layoutFrame.minY < view.bounds.height - view.safeAreaInsets.bottom - 40
        let insets = view.safeAreaInsets
        let viewport: [String: Any] = ["top": insets.top, "bottom": keyboard ? 0 : insets.bottom,
                                       "left": insets.left, "right": insets.right, "keyboard": keyboard]
        let signature = "\(insets)-\(keyboard)-\(webView.bounds.size)"
        guard signature != lastViewport else { return }
        lastViewport = signature
        webView.callAsyncJavaScript("window.chineseNativeViewport?.(viewport)", arguments: ["viewport": viewport],
                                   in: nil, in: .page, completionHandler: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        lastViewport = ""
        updateViewport()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == LocalCourseware.scheme && url.host == LocalCourseware.origin {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated, ["https", "http"].contains(url.scheme ?? ""), presentedViewController == nil {
            present(SFSafariViewController(url: url), animated: true)
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        webView.load(URLRequest(url: ProcessInfo.processInfo.arguments.contains("--chinese-ui-test") ? URL(string: LocalCourseware.start.absoluteString + "?test=1")! : LocalCourseware.start))
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: "学习页面暂时无法打开", message: "课程已经保存在手机上，请重新加载。", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "重新加载", style: .default) { [weak self] _ in
            self?.webView.load(URLRequest(url: ProcessInfo.processInfo.arguments.contains("--chinese-ui-test") ? URL(string: LocalCourseware.start.absoluteString + "?test=1")! : LocalCourseware.start))
        })
        present(alert, animated: true)
    }

    private func share(_ text: String, raw: Bool, reply: @escaping (Bool, String?) -> Void) {
        guard presentedViewController == nil else { reply(false, "请先关闭当前面板"); return }
        do {
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let file = folder.appendingPathComponent(raw ? "高考语文-原始记录.json" : "高考语文-学习记录.json")
            try Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtection])
            sharingFile = folder
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = webView
            sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.maxY - 100, width: 1, height: 1)
            sheet.completionWithItemsHandler = { [weak self] _, completed, _, error in
                try? FileManager.default.removeItem(at: folder)
                self?.sharingFile = nil
                reply(completed, error == nil ? nil : "导出未完成，请重试")
            }
            present(sheet, animated: true)
        } catch { reply(false, "无法生成学习记录文件，请重试") }
    }

    deinit {
        if let folder = sharingFile { try? FileManager.default.removeItem(at: folder) }
    }
}
