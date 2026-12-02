import SwiftUI
import WebKit

@main
struct ChemistryReview: App {
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 248/255, green: 249/255, blue: 253/255).ignoresSafeArea()
                ReviewView()
            }
            .preferredColorScheme(.light)
        }
    }
}

private struct ReviewView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        let assets = Bundle.main.bundleURL.appendingPathComponent("互动复习", isDirectory: true)
        configuration.setURLSchemeHandler(LocalCourseware(root: assets), forURLScheme: LocalCourseware.scheme)
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.load(URLRequest(url: LocalCourseware.start))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else {
                decisionHandler(.cancel)
                return
            }
            if url.scheme == LocalCourseware.scheme && url.host == LocalCourseware.origin {
                decisionHandler(.allow)
                return
            }
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated && ["http", "https"].contains(url.scheme ?? "") {
                UIApplication.shared.open(url)
            }
        }

        func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
            view.load(URLRequest(url: LocalCourseware.start))
        }
    }
}
