import SwiftUI

@main
struct MoveQuestIOSApp: App {
    @StateObject private var model = PhoneGameModel()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            PhoneRoot(model: model).preferredColorScheme(.light)
                .onChange(of: phase) { _, value in
                    model.foreground = value == .active
                    if value == .background { model.background() }
                    else if value == .inactive { model.pause() }
                    else if value == .active { model.becameActive() }
                }
        }
    }
}
