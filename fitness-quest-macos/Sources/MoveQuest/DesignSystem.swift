import SwiftUI

// 跃境统一设计规范：颜色 / 字号 / 圆角 / 间距 / 沉浸 HUD 样式

extension Color {
    /// 进度与高亮金色（原先硬编码的 1, 0.84, 0.53）
    static let glow = Color.hex(0xFFD687)
    static let success = Color.hex(0x4FA37A)
    static let caution = Color.hex(0xE08A3C)
    static let hudInk = Color.hex(0x10161D)
}

enum Typo {
    static let display = Font.system(size: 38, weight: .medium, design: .serif)
    static let title = Font.system(size: 28, weight: .medium, design: .serif)
    static let headline = Font.system(size: 20, weight: .semibold)
    static let metric = Font.system(size: 21, weight: .semibold, design: .rounded).monospacedDigit()
    static let countdown = Font.system(size: 38, weight: .medium, design: .rounded).monospacedDigit()
    static let body = Font.system(size: 15)
    static let callout = Font.system(size: 13, weight: .medium)
    static let caption = Font.system(size: 11, weight: .medium)
    static let micro = Font.system(size: 10, weight: .medium)
}

enum Radius {
    static let card: CGFloat = 14
    static let panel: CGFloat = 20
    static let sheet: CGFloat = 24
}

enum Space {
    static let xs: CGFloat = 4, s: CGFloat = 8, m: CGFloat = 12, l: CGFloat = 16, xl: CGFloat = 24, xxl: CGFloat = 36
}

struct HUDGlass<S: Shape>: ViewModifier {
    let shape: S
    func body(content: Content) -> some View {
        content
            .foregroundStyle(.white)
            .background(.ultraThinMaterial, in: shape)
            .background(Color.hudInk.opacity(0.38), in: shape)
            .environment(\.colorScheme, .dark)
            .overlay(shape.stroke(.white.opacity(0.14), lineWidth: 0.75))
            .shadow(color: .black.opacity(0.18), radius: 14, y: 6)
    }
}

extension View {
    func hudGlass(radius: CGFloat = Radius.panel) -> some View {
        modifier(HUDGlass(shape: RoundedRectangle(cornerRadius: radius, style: .continuous)))
    }
    func hudGlassCircle() -> some View { modifier(HUDGlass(shape: Circle())) }
}

struct HUDProgressBar: View {
    var fraction: Double
    var height: CGFloat = 4
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.2))
                Capsule().fill(Color.glow)
                    .frame(width: g.size.width * min(1, max(0, fraction)))
                    .animation(.easeOut(duration: 0.25), value: fraction)
            }
        }.frame(height: height)
    }
}


/// 收紧全角逗号/句号的右侧空白（衬线字体下显得像多了空格）
func tightPunct(_ text: String, size: CGFloat) -> AttributedString {
    var a = AttributedString(text)
    for mark in ["，", "、"] {
        var search = a.startIndex..<a.endIndex
        while let r = a[search].range(of: mark) {
            a[r].kern = -size * 0.42
            search = r.upperBound..<a.endIndex
        }
    }
    return a
}
