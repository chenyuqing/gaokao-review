// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "MoveQuest",
    platforms: [.macOS(.v14), .iOS(.v17)],
    products: [.executable(name: "MoveQuest", targets: ["MoveQuest"]), .library(name: "QuestCore", targets: ["QuestCore"]), .library(name: "QuestCapture", targets: ["QuestCapture"]), .library(name: "QuestLink", targets: ["QuestLink"])],
    targets: [
        .target(name: "QuestCore"),
        .target(name: "QuestCapture", dependencies: ["QuestCore"]),
        .target(name: "QuestLink", dependencies: ["QuestCore"]),
        .executableTarget(name: "MoveQuest", dependencies: ["QuestCore", "QuestCapture", "QuestLink"], resources: [.copy("Resources/Art")]),
        .executableTarget(name: "QuestLinkChecks", dependencies: ["QuestCore", "QuestCapture", "QuestLink"], path: "Tests/QuestLinkTests"),
        .executableTarget(name: "QuestMotionReplay", dependencies: ["QuestCore"], path: "scripts/qa/QuestMotionReplay"),
        .executableTarget(name: "QuestCoreChecks", dependencies: ["QuestCore"], path: "Tests/QuestCoreTests")
    ]
)
