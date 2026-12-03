// Run with the production scheme handler and a built app's Web folder.
// swiftc MathReview/LocalCourseware.swift Tests/LocalCoursewareSmoke.swift -o /tmp/math-courseware-smoke
// /tmp/math-courseware-smoke build/ReleaseData/Build/Products/Release-iphoneos/MathReview.app/Web
import AppKit
import WebKit

@main
final class LocalCoursewareSmoke: NSObject, WKNavigationDelegate {
    private var webView: WKWebView!
    private var window: NSWindow!

    static func main() {
        guard CommandLine.arguments.count == 2 else {
            fputs("Expected the built app's Web folder\n", stderr)
            exit(2)
        }
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        let runner = LocalCoursewareSmoke()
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
        DispatchQueue.main.asyncAfter(deadline: .now() + 120) {
            fputs("Timed out loading bundled courseware\n", stderr)
            exit(1)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.callAsyncJavaScript("""
        const results = [];
        const failures = [];
        let figureCount = 0;
        let pageCount = 0, solutionCount = 0;
        for (const [volume, pages] of Object.entries(BookTextIndex.pages)) {
          const selected = Object.entries(pages).find(([,e]) => e.figures.length) || Object.entries(pages)[0];
          const [page, entry] = selected;
          const response = await fetch(entry.path + '?v=' + entry.revision);
          const status = {volume, page, status: response.status, ok: response.ok,
            contentType: response.headers.get('content-type')};
          try {
            const doc = await BookText.load(volume, Number(page));
            const html = BookRender.render(doc);
            if (!html || html.includes('tutor-math-error')) throw Error('Invalid rendered content');
            const root = document.createElement('div');
            root.innerHTML = html;
            document.body.append(root);
            const figures = [...root.querySelectorAll('img')];
            for (const img of figures) { img.loading = 'eager'; await img.decode(); }
            figureCount += figures.length;
            status.loaded = true;
            status.figures = figures.length;
            root.remove();
          } catch (e) { failures.push(volume + '/' + page + ': ' + e.message); }
          results.push(status);
        }
        for (const [volume, pages] of Object.entries(BookTextIndex.pages)) {
          for (const page of Object.keys(pages)) {
            try {
              const doc = await BookText.load(volume, Number(page));
              if (doc.volume !== volume || doc.page !== Number(page) || !doc.markdown) throw Error('Page mismatch');
              pageCount++;
            } catch (e) { failures.push(volume + '/' + page + ': ' + e.message); }
          }
        }
        for (const id of Object.keys(BookTextIndex.solutions)) {
          try {
            const doc = await BookText.solution(id);
            if (doc.unitId !== id || !BookRender.render(doc)) throw Error('Invalid supplementary answer');
            solutionCount++;
          } catch (e) { failures.push(id + ': ' + e.message); }
        }
        await document.fonts.ready;
        const missing = await fetch('book/typeset/main/000-missing.json?v=smoke').then(
          r => ({ok: r.ok, status: r.status}),
          e => ({rejected: true, message: e.message})
        );
        if (missing.ok) failures.push('Missing resource returned success');
        return {origin: location.origin, results, pageCount, solutionCount, figureCount, missing, failures};
        """, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                guard let report = value as? [String: Any],
                      let data = try? JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]),
                      let failures = report["failures"] as? [String] else { exit(1) }
                print(String(decoding: data, as: UTF8.self))
                exit(failures.isEmpty ? 0 : 1)
            case .failure(let error):
                fputs("WebKit smoke test failed: \(error)\n", stderr)
                exit(1)
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fputs("Local navigation failed: \(error)\n", stderr)
        exit(1)
    }
}
