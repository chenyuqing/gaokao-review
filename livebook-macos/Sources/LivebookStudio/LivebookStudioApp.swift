import AppKit
import Foundation
import LivebookCore
import UniformTypeIdentifiers
import WebKit

private final class DropInterceptingWebView: WKWebView {
    var onDropPDF: ((URL) -> Void)?

    override init(frame: CGRect, configuration: WKWebViewConfiguration) {
        super.init(frame: frame, configuration: configuration)
        registerForDraggedTypes([.fileURL])
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    private func firstDroppedPDF(from sender: NSDraggingInfo) -> URL? {
        let urls = sender.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: [
            .urlReadingFileURLsOnly: true
        ]) as? [URL] ?? []
        return urls.first { $0.pathExtension.lowercased() == "pdf" }
    }

    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        if firstDroppedPDF(from: sender) != nil {
            return .copy
        }
        return super.draggingEntered(sender)
    }

    override func draggingUpdated(_ sender: NSDraggingInfo) -> NSDragOperation {
        if firstDroppedPDF(from: sender) != nil {
            return .copy
        }
        return super.draggingUpdated(sender)
    }

    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        if let pdf = firstDroppedPDF(from: sender) {
            onDropPDF?(pdf)
            return true
        }
        return super.performDragOperation(sender)
    }
}

@MainActor
final class LivebookAppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
    private var window: NSWindow?
    private var webView: DropInterceptingWebView?
    private var bridge: NativeBridge?
    private var store: BookLibraryStore!
    private var llm: LLMClient!
    private var pendingOpenURLs: [URL] = []
    private var smokeOutPath: String?
    private var smokeScreenshotPath: String?
    private var smokeBookId: String?
    private var smokeMode: String?
    private var smokeJSPath: String?
    private var webReady = false
    private var readingMic: ReadingMicrophone?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let args = CommandLine.arguments
        var customDataDir: URL?
        for arg in args {
            if arg.hasPrefix("--smoke-test-out=") {
                smokeOutPath = String(arg.dropFirst("--smoke-test-out=".count))
            } else if arg.hasPrefix("--smoke-screenshot=") {
                smokeScreenshotPath = String(arg.dropFirst("--smoke-screenshot=".count))
            } else if arg.hasPrefix("--smoke-book-id=") {
                smokeBookId = String(arg.dropFirst("--smoke-book-id=".count))
            } else if arg.hasPrefix("--smoke-mode=") {
                smokeMode = String(arg.dropFirst("--smoke-mode=".count))
            } else if arg.hasPrefix("--smoke-js=") {
                smokeJSPath = String(arg.dropFirst("--smoke-js=".count))
            } else if arg.hasPrefix("--data-dir=") {
                customDataDir = URL(fileURLWithPath: String(arg.dropFirst("--data-dir=".count)), isDirectory: true)
            }
        }

        store = BookLibraryStore(baseDirectory: customDataDir)
        let keychain = KeychainStore(fallbackFileURL: store.credentialsFile)
        llm = LLMClient(keychain: keychain)

        guard let webRoot = resolveWebRoot() else {
            showFatalAlert("未找到内置网页资源目录（Resources/web）。")
            NSApp.terminate(nil)
            return
        }

        NSApp.setActivationPolicy(.regular)
        setupMenuBar()

        let config = WKWebViewConfiguration()
        let mic = ReadingMicrophone(testing: smokeOutPath != nil)
        config.userContentController.addScriptMessageHandler(mic, contentWorld: .page, name: "readingMic")
        readingMic = mic
        if smokeOutPath != nil { config.websiteDataStore = .nonPersistent() }
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")
        config.mediaTypesRequiringUserActionForPlayback = []
        let schemeHandler = LocalSchemeHandler(webRoot: webRoot, store: store)
        config.setURLSchemeHandler(schemeHandler, forURLScheme: LocalSchemeHandler.scheme)

        let bridge = NativeBridge(store: store, llm: llm)
        config.userContentController.add(bridge, name: "livebook")
        self.bridge = bridge

        let web = DropInterceptingWebView(frame: NSRect(x: 0, y: 0, width: 1400, height: 900), configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.onDropPDF = { [weak self] url in
            self?.bridge?.handleDroppedPDF(url: url)
        }
        bridge.webView = web
        self.webView = web

        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1400, height: 900),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        win.title = "西瓜活页 · 全学科交互立体课本"
        win.minSize = NSSize(width: 980, height: 680)
        win.center()
        win.delegate = self
        win.contentView = web
        win.makeKeyAndOrderFront(nil)
        self.window = win

        if smokeOutPath == nil {
            NSApp.activate(ignoringOtherApps: true)
        }

        var startURL = LocalSchemeHandler.startURL
        if let bookId = smokeBookId,
           var comps = URLComponents(url: startURL, resolvingAgainstBaseURL: false) {
            comps.queryItems = [URLQueryItem(name: "book", value: bookId)]
            if let updated = comps.url { startURL = updated }
        }
        web.load(URLRequest(url: startURL))
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationDidResignActive(_ notification: Notification) {
        readingMic?.suspend()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        readingMic?.cancel()
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        let pdfs = urls.filter { $0.pathExtension.lowercased() == "pdf" }
        guard let first = pdfs.first else { return }
        if webReady {
            bridge?.handleDroppedPDF(url: first)
        } else {
            pendingOpenURLs.append(first)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webReady = true
        if !pendingOpenURLs.isEmpty {
            let queued = pendingOpenURLs
            pendingOpenURLs.removeAll()
            if let first = queued.first {
                bridge?.handleDroppedPDF(url: first)
            }
        }
        if let outPath = smokeOutPath {
            Task { @MainActor [weak self] in
                await self?.runSmokeVerification(outPath: outPath)
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if let outPath = smokeOutPath {
            try? ("{\"ok\":false,\"error\":\"\(error.localizedDescription)\"}\n").write(toFile: outPath, atomically: true, encoding: .utf8)
            NSApp.terminate(nil)
        }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = "西瓜活页"
        alert.informativeText = message
        alert.addButton(withTitle: "确定")
        if let window {
            alert.beginSheetModal(for: window) { _ in completionHandler() }
        } else {
            alert.runModal()
            completionHandler()
        }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (Bool) -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = "西瓜活页"
        alert.informativeText = message
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消")
        if let window {
            alert.beginSheetModal(for: window) { resp in
                completionHandler(resp == .alertFirstButtonReturn)
            }
        } else {
            completionHandler(alert.runModal() == .alertFirstButtonReturn)
        }
    }

    private func runSmokeVerification(outPath: String) async {
        guard let webView else { return }
        try? await Task.sleep(nanoseconds: 1_200_000_000)
        if let mode = smokeMode, !mode.isEmpty {
            let switchJS = """
            (() => {
              const mode = \(String(reflecting: mode));
              if (mode === 'shelf') document.getElementById('btn-shelf')?.click();
              else if (mode === 'endpoint') document.getElementById('btn-endpoint')?.click();
              else if (mode === 'import') document.getElementById('btn-import')?.click();
              else if (mode === 'tutor') document.getElementById('btn-tutor')?.click();
              else if (['film', 'map', 'reader'].includes(mode)) {
                document.querySelector('#modes button[data-mode="' + mode + '"]')?.click();
              }
            })()
            """
            _ = try? await webView.evaluateJavaScript(switchJS)
            try? await Task.sleep(nanoseconds: 1_100_000_000)
        }
        var smokeScriptOutcome: Any?
        if let jsPath = smokeJSPath, let script = try? String(contentsOfFile: jsPath, encoding: .utf8) {
            do {
                smokeScriptOutcome = try await webView.callAsyncJavaScript(
                    script,
                    arguments: [:],
                    in: nil,
                    contentWorld: .page
                )
            } catch {
                smokeScriptOutcome = ["error": error.localizedDescription]
            }
            try? await Task.sleep(nanoseconds: 300_000_000)
        }
        _ = smokeScriptOutcome
        let js = """
        (() => {
          try {
            const h = document.documentElement.innerHTML.length;
            const title = document.title;
            const appState = window.__livebookSmokeInfo ? window.__livebookSmokeInfo() : null;
            const scriptResult = window.__smokeScriptResult ?? null;
            const headerBtns = Array.from(document.querySelectorAll('#studio-bar button, #book-header button')).filter(el => el.offsetParent !== null);
            const rects = headerBtns.map(el => ({ id: el.id || el.textContent.trim(), r: el.getBoundingClientRect() }));
            const overlaps = [];
            for (let i = 0; i < rects.length; i++) {
              for (let j = i + 1; j < rects.length; j++) {
                const a = rects[i].r, b = rects[j].r;
                const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (ox > 2 && oy > 2) overlaps.push([rects[i].id, rects[j].id]);
              }
            }
            return JSON.stringify({ ok: true, title, htmlLen: h, appState, scriptResult, headerOverlaps: overlaps });
          } catch (e) {
            return JSON.stringify({ ok: false, error: String(e) });
          }
        })()
        """
        let result = (try? await webView.evaluateJavaScript(js)) as? String ?? "{\"ok\":false,\"error\":\"no result\"}"
        try? result.write(toFile: outPath, atomically: true, encoding: .utf8)

        if let shotPath = smokeScreenshotPath {
            let snapCfg = WKSnapshotConfiguration()
            if let image = try? await webView.takeSnapshot(configuration: snapCfg),
               let tiff = image.tiffRepresentation,
               let rep = NSBitmapImageRep(data: tiff),
               let png = rep.representation(using: .png, properties: [:]) {
                try? png.write(to: URL(fileURLWithPath: shotPath))
            }
        }
        NSApp.terminate(nil)
    }

    private func resolveWebRoot() -> URL? {
        if let url = Bundle.module.url(forResource: "web", withExtension: nil) {
            return url
        }
        if let res = Bundle.main.resourceURL {
            let candidate1 = res.appendingPathComponent("LivebookStudio_LivebookStudio.bundle/Contents/Resources/web", isDirectory: true)
            if FileManager.default.fileExists(atPath: candidate1.appendingPathComponent("index.html").path) {
                return candidate1
            }
            let candidate2 = res.appendingPathComponent("web", isDirectory: true)
            if FileManager.default.fileExists(atPath: candidate2.appendingPathComponent("index.html").path) {
                return candidate2
            }
        }
        return nil
    }

    private func setupMenuBar() {
        let mainMenu = NSMenu()

        let appMenuItem = NSMenuItem()
        let appMenu = NSMenu(title: "西瓜活页")
        appMenu.addItem(withTitle: "关于西瓜活页", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        let settingsItem = NSMenuItem(title: "模型端点设置…", action: #selector(menuOpenSettings), keyEquivalent: ",")
        settingsItem.target = self
        appMenu.addItem(settingsItem)
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "隐藏西瓜活页", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "退出西瓜活页", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu
        mainMenu.addItem(appMenuItem)

        let fileMenuItem = NSMenuItem()
        let fileMenu = NSMenu(title: "文件")
        let importItem = NSMenuItem(title: "导入 PDF 制作活页…", action: #selector(menuImportPDF), keyEquivalent: "o")
        importItem.target = self
        fileMenu.addItem(importItem)
        let exportItem = NSMenuItem(title: "导出当前活页压缩包…", action: #selector(menuExportBook), keyEquivalent: "e")
        exportItem.target = self
        fileMenu.addItem(exportItem)
        fileMenuItem.submenu = fileMenu
        mainMenu.addItem(fileMenuItem)

        let editMenuItem = NSMenuItem()
        let editMenu = NSMenu(title: "编辑")
        editMenu.addItem(withTitle: "撤销", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "重做", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "剪切", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "拷贝", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "粘贴", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "全选", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenuItem.submenu = editMenu
        mainMenu.addItem(editMenuItem)

        let winMenuItem = NSMenuItem()
        let winMenu = NSMenu(title: "窗口")
        winMenu.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "关闭", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        winMenuItem.submenu = winMenu
        mainMenu.addItem(winMenuItem)

        NSApp.mainMenu = mainMenu
    }

    @objc private func menuImportPDF() {
        bridge?.emitEvent(name: "menuAction", data: ["action": "import"])
    }

    @objc private func menuOpenSettings() {
        bridge?.emitEvent(name: "menuAction", data: ["action": "settings"])
    }

    @objc private func menuExportBook() {
        bridge?.emitEvent(name: "menuAction", data: ["action": "export"])
    }

    private func showFatalAlert(_ message: String) {
        let alert = NSAlert()
        alert.messageText = "启动失败"
        alert.informativeText = message
        alert.alertStyle = .critical
        alert.runModal()
    }
}

@main
enum LivebookStudioEntry {
    @MainActor
    static func main() {
        let app = NSApplication.shared
        let delegate = LivebookAppDelegate()
        app.delegate = delegate
        app.run()
    }
}
