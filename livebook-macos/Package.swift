// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "LivebookStudio",
    platforms: [.macOS(.v14)],
    products: [
        .executable(name: "LivebookStudio", targets: ["LivebookStudio"]),
        .library(name: "LivebookCore", targets: ["LivebookCore"])
    ],
    targets: [
        .target(
            name: "LivebookCore",
            dependencies: []
        ),
        .executableTarget(
            name: "LivebookStudio",
            dependencies: ["LivebookCore"],
            resources: [.copy("Resources/web")]
        ),
        .testTarget(
            name: "LivebookCoreTests",
            dependencies: ["LivebookCore"]
        )
    ]
)
