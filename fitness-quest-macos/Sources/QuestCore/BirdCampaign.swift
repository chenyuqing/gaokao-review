import Foundation

public enum BirdAvatar: String, Codable, CaseIterable, Sendable {
    case cockatiel, kingfisher, owl
    public var title: String { switch self { case .cockatiel: return "奶油玄凤"; case .kingfisher: return "薄荷翠鸟"; case .owl: return "暮色小鸮" } }
    public var asset: String { "bird-\(rawValue)" }
}
public enum BirdDifficulty: String, Codable, CaseIterable, Sendable {
    case practice, standard, challenge
    public var title: String { switch self { case .practice: return "练习"; case .standard: return "标准"; case .challenge: return "挑战" } }
    public var lives: Int? { switch self { case .practice: return nil; case .standard: return 3; case .challenge: return 1 } }
    public var rules: String { switch self { case .practice: return "不限生命 · 宽空隙 · 慢速"; case .standard: return "3 颗心 · 适中速度"; case .challenge: return "1 颗心 · 高速 · 窄空隙 · 摇摆门" } }
    public var spacing: Double { switch self { case .practice: return 4.0; case .standard: return 3.25; case .challenge: return 1.8 } }
    public var baseGap: Double { switch self { case .practice: return 0.52; case .standard: return 0.42; case .challenge: return 0.24 } }
}
public enum BirdFood: String, Codable, CaseIterable, Sendable {
    case orange, peanut, seed, persimmon, envelope, shell, starfish, crab, seaweed, glass
    public var asset: String { "food-\(rawValue)" }
    public var title: String { switch self { case .orange: return "橘子"; case .peanut: return "花生"; case .seed: return "瓜子"; case .persimmon: return "柿饼"; case .envelope: return "红包"; case .shell: return "贝壳"; case .starfish: return "海星"; case .crab: return "寄居蟹"; case .seaweed: return "海草"; case .glass: return "海玻璃" } }
    public var points: Int { self == .envelope || self == .crab ? 50 : 10 }
}
public enum BirdCollection: String, Codable, CaseIterable, Sendable {
    case festive, coastal, mixed
    public var title: String { switch self { case .festive: return "年味零食"; case .coastal: return "海岸拾趣"; case .mixed: return "缤纷混合" } }
    public var foods: [BirdFood] { switch self { case .festive: return [.orange,.peanut,.seed,.persimmon]; case .coastal: return [.shell,.starfish,.seaweed,.glass]; case .mixed: return [.orange,.shell,.peanut,.starfish,.seed,.seaweed,.persimmon,.glass] } }
    public func reward(_ gate: Int) -> BirdFood { self == .coastal || (self == .mixed && gate%2 == 1) ? .crab : .envelope }
}
public enum BirdLevel: String, Codable, CaseIterable, Sendable {
    case istanbul, athens, giza, london, newyork
    public var index: Int { Self.allCases.firstIndex(of: self)! }
    public var city: String { ["伊斯坦布尔", "雅典", "吉萨", "伦敦", "纽约"][index] }
    public var title: String { ["日出启航", "云间阶梯", "晴空波浪", "暮色穿桥", "星夜天际"][index] }
    public var lesson: String { ["保持高度，再练轻微升降", "循着食物，逐级升高再降低", "跟随缓慢的波浪路线", "高低交替，穿过桥塔之间", "将平飞、阶梯与波浪连起来"][index] }
    public var food: BirdFood { [.orange, .peanut, .seed, .persimmon, .orange][index] }
    public var centers: [Double] {
        switch self {
        case .istanbul: return [0.50,0.50,0.57,0.57,0.43,0.43,0.50,0.50]
        case .athens: return [0.50,0.56,0.62,0.68,0.62,0.56,0.50,0.44,0.38,0.50]
        case .giza: return [0.50,0.62,0.68,0.60,0.46,0.34,0.40,0.54,0.66,0.58,0.42,0.50]
        case .london: return [0.50,0.62,0.40,0.60,0.38,0.58,0.42,0.64,0.40,0.60,0.36,0.58,0.44,0.50]
        case .newyork: return [0.50,0.56,0.64,0.58,0.42,0.34,0.42,0.60,0.66,0.50,0.36,0.56,0.64,0.44,0.38,0.50]
        }
    }
    /// Original themes inspired by the user's sky palette reference.
    public var sky: [UInt32] {
        [[0xFFDDB8,0xF4A5AB,0xD87798],[0x9EE1EF,0xB9D9EE,0xC7B5E1],
         [0x39B6ED,0x6ECFF0,0x326CCF],[0x707CD6,0x9A80CE,0xD2A5CA],
         [0x121D48,0x273E78,0x6675AE]][index]
    }
    public var obstacleColor: UInt32 { [0xAB5864,0x458EAC,0x266DA3,0x575383,0x728AC1][index] }
    public var inkColor: UInt32 { index == 4 ? 0xF4F1EB : 0x26364B }
    public var next: BirdLevel? { index + 1 < Self.allCases.count ? Self.allCases[index + 1] : nil }
}
/// Shared world dimensions: the rendered head and collision use the same square bounds.
public struct BirdViewport: Sendable {
    public let width: Double, height: Double, bottom: Double, top: Double
    public var fieldHeight: Double { max(80, height - bottom - top) }
    public var fieldWidth: Double { min(width, fieldHeight * 1.95) }
    public var aspect: Double { fieldWidth / fieldHeight }
    public init(width: Double, height: Double, compact: Bool) {
        self.width = max(1,width); self.height = max(1,height)
        bottom = compact ? 30 : min(240,height * 0.34); top = compact ? 48 : 95
    }
}
