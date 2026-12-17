import SwiftUI
import QuestCore
#if os(iOS)
import UIKit
typealias PlatformImage = UIImage
#else
import AppKit
typealias PlatformImage = NSImage
#endif

struct City: Identifiable {
    let id: String
    let name: String
    let english: String
    let subtitle: String
    let colors: [Color]
    let stops: [String]
    static let all: [City] = [
        City(id: "istanbul", name: "伊斯坦布尔", english: "Istanbul", subtitle: "清晨漫游", colors: [.hex(0x7C83C9),.hex(0xF2B8C6),.hex(0xFBE6D5)], stops: ["加拉塔街巷","石拱回廊","海风步道","晨光塔影"]),
        City(id: "shanghai", name: "上海", english: "Shanghai", subtitle: "滨江超慢跑", colors: [.hex(0x8CABC5), .hex(0xE8BEC2), .hex(0xF6E8D9)], stops: ["外滩起跑", "滨江节拍", "浦江漫跑", "晨光终点"]),
        City(id: "athens", name: "雅典", english: "Athens", subtitle: "晴空石阶", colors: [.hex(0x6FA8E8),.hex(0xD6E9F5),.hex(0xFBF3E4)], stops: ["橄榄小径","卫城拱廊","石阶前行","神庙晨光"]),
        City(id: "giza", name: "吉萨", english: "Giza", subtitle: "沙金之旅", colors: [.hex(0x438CD0),.hex(0xE5D9A4),.hex(0xF6E7C8)], stops: ["沙地步道","砂岩门廊","绿洲前行","金字塔影"]),
        City(id: "london", name: "伦敦", english: "London", subtitle: "沿河漫步", colors: [.hex(0x8FA5BF),.hex(0xDCE3EA),.hex(0xF2F3F2)], stops: ["河畔街巷","桥下拱廊","泰晤士步道","钟楼巡游"]),
        City(id: "newyork", name: "纽约", english: "New York", subtitle: "港湾来信", colors: [.hex(0x2F7FD8),.hex(0xA9D3F2),.hex(0xEAF4F8)], stops: ["港湾公园","林荫廊道","海风长廊","自由之光"])
    ]
    var training: CityTrainingPlan { CityTrainingPlan(cityID:id) }
    var gradient: LinearGradient { LinearGradient(colors: colors, startPoint: .top, endPoint: .bottom) }
    func stop(_ stage: QuestStage) -> String { stops[stage.rawValue] }
}

extension Color {
    static func hex(_ value: UInt32) -> Color {
        Color(red: Double((value >> 16) & 255)/255, green: Double((value >> 8) & 255)/255, blue: Double(value & 255)/255)
    }
    static let paper = Color.hex(0xF7F5F1)
    static let ink = Color.hex(0x28313B)
    static let muted = Color.hex(0x77808B)
    static let lilac = Color.hex(0x7778B5)
}

enum Art {
    static func url(_ name: String, extension suffix: String = "png") -> URL? {
        #if SWIFT_PACKAGE
        return Bundle.module.url(forResource: name, withExtension: suffix, subdirectory: "Art")
        #else
        return Bundle.main.url(forResource: name, withExtension: suffix, subdirectory: "Art")
        #endif
    }
    static func image(_ name: String) -> PlatformImage {
        #if os(iOS)
        guard let url = url(name), let image = UIImage(contentsOfFile: url.path) else { return UIImage() }
        #else
        guard let url = url(name), let image = NSImage(contentsOf: url) else { return NSImage(size: NSSize(width: 1, height: 1)) }
        #endif
        return image
    }
}
