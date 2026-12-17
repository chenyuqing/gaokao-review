import SwiftUI
import AppKit

@main
struct MoveQuestApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var model = GameModel()
    var body: some Scene {
        Window("跃境 · MoveQuest", id: "main") {
            RootView(model: model)
                .frame(minWidth: 1060, minHeight: 720)
                .preferredColorScheme(.light)
                .onAppear { NSApp.activate(ignoringOtherApps: true) }
        }
        .defaultSize(width: 1280, height: 820)
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentMinSize)
        .commands {
            CommandGroup(replacing: .newItem) {}
            CommandMenu("旅程") {
                Button("选择城市") { model.navigate(.journey) }.keyboardShortcut("1")
                Button("准备相机") { model.prepare() }.keyboardShortcut("2")
                Button("活动记录") { model.navigate(.journal) }.keyboardShortcut("3")
                Divider()
                Button("暂停") { model.pause() }.keyboardShortcut("p")
            }
        }
        Window("iPhone 游戏投屏", id: "cast") { MacCastPage() }.defaultSize(width: 1280, height: 800)
    }
}
final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
