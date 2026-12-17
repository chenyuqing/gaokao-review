import Foundation

public enum JourneyStyle: String, Codable, CaseIterable, Sendable {
    case training, classic
    public var title: String { self == .training ? "动作训练" : "经典闯关" }
    public var detail: String { self == .training ? "六座城市递进训练，真人示范直接融入关卡" : "换道拾物 → 屈膝或抬手 → 交替踏步或抬手 → 综合路标" }
}

public enum TrainingEquipment: String, Codable, CaseIterable, Sendable {
    case bodyweight, optionalEquipment
    public var title: String { self == .bodyweight ? "空手跟做" : "使用器材" }
    public var detail: String { self == .bodyweight ? "热身与有氧空手完成；器材城市请准备对应器材" : "吉萨使用弹力带，伦敦使用轻哑铃；不要勉强增加阻力" }
}
public enum TrainingMove: String, Codable, CaseIterable, Sendable {
    case stretchLeft, stretchRight, cardio, armJack, ropePull, dumbbellCurl, dumbbellPress
    case squatKick, tTwist, jumpingJack, squatJump
    case shoulderCircles, sideReach, hamstring, heelCurl, punch, sideKneeLeft, sideKneeRight, bandCurl, bandUprightRow, bandRowLeft, bandRowRight, realCurl, hammerCurl, frontRaise, lateralRaise, deadlift
    public var standardClip: String? {
        switch self {
        case .shoulderCircles: return "standing-shoulder-circles"
        case .sideReach: return "standing-side-reach"
        case .hamstring: return "standing-hamstring"
        case .heelCurl: return "standing-heel-curl"
        case .punch: return "standing-punch-combo"
        case .sideKneeLeft: return "standing-side-knee-right"
        case .sideKneeRight: return "standing-side-knee-left"
        case .bandCurl: return "band-curl"
        case .bandUprightRow: return "band-upright-row"
        case .bandRowLeft: return "band-row-left"
        case .bandRowRight: return "band-row-right"
        case .realCurl: return "dumbbell-curl"
        case .hammerCurl: return "hammer-curl"
        case .frontRaise: return "dumbbell-front-raise"
        case .lateralRaise: return "lateral-raise"
        case .deadlift: return "deadlift"
        default: return nil
        }
    }
    public var usesStandardForm: Bool { standardClip != nil }
    public var requiresFullBody: Bool { [.squatKick, .tTwist, .jumpingJack, .squatJump, .heelCurl, .sideKneeLeft, .sideKneeRight, .hamstring, .deadlift].contains(self) }
    public var isHold: Bool { self == .stretchLeft || self == .stretchRight || self == .sideReach || self == .hamstring }
    public var title: String {
        switch self {
        case .shoulderCircles: return "肩肘绕环"
        case .sideReach: return "站姿左右侧伸展"
        case .hamstring: return "站姿腿后侧拉伸"
        case .heelCurl: return "交替后踢腿"
        case .punch: return "站姿直拳组合"
        case .sideKneeLeft: return "左侧抬膝"
        case .sideKneeRight: return "右侧抬膝"
        case .bandCurl: return "弹力带弯举"
        case .bandUprightRow: return "弹力带直立划船"
        case .bandRowLeft: return "左侧俯身弹力带划船"
        case .bandRowRight: return "右侧俯身弹力带划船"
        case .realCurl: return "交替哑铃弯举"
        case .hammerCurl: return "锤式弯举"
        case .frontRaise: return "哑铃前平举"
        case .lateralRaise: return "哑铃侧平举"
        case .deadlift: return "哑铃硬拉"

        case .squatKick: return "深蹲侧踢"
        case .tTwist: return "T 字转体"
        case .jumpingJack: return "开合跳"
        case .squatJump: return "深蹲跳"

        case .stretchLeft: return "左手肩前保持"
        case .stretchRight: return "右手肩前保持"
        case .cardio: return "交替抬手"
        case .armJack: return "双手抬落"
        case .ropePull: return "胸前小幅开合"
        case .dumbbellCurl: return "胸前弯举"
        case .dumbbellPress: return "脸侧轻推"
        }
    }
    public var instruction: String {
        switch self {
        case .shoulderCircles: return "手放肩旁，双肘缓慢绕环，回到起点"
        case .sideReach: return "单臂上伸，身体向一侧轻倾并保持，换边继续"
        case .hamstring: return "一脚前伸、脚尖上勾，屈髋轻折；每组换脚"
        case .heelCurl: return "左右交替屈膝后踢，再落脚站稳"
        case .punch: return "交替向前出拳，收回胸前后再换手"
        case .sideKneeLeft: return "左膝向侧面抬起，再放下站稳"
        case .sideKneeRight: return "右膝向侧面抬起，再放下站稳"
        case .bandCurl: return "踩稳弹力带，上臂贴身弯举，再缓慢放下"
        case .bandUprightRow: return "踩稳弹力带，双肘带动向上提拉，再缓慢放下"
        case .bandRowLeft: return "左侧俯身站稳，手从膝旁拉向腰侧，再伸回"
        case .bandRowRight: return "右侧俯身站稳，手从膝旁拉向腰侧，再伸回"
        case .realCurl: return "双臂自然下垂，左右交替弯举，再缓慢放下"
        case .hammerCurl: return "掌心相对，上臂贴身弯举，再缓慢放下"
        case .frontRaise: return "双臂向前抬至肩高，再缓慢放下"
        case .lateralRaise: return "双臂向两侧抬至肩高，再缓慢放下"
        case .deadlift: return "膝微弯、髋后移，让哑铃沿腿下降，再站直"

        case .squatKick: return "蹲下站起，向一侧踢腿再收回，左右交替"
        case .tTwist: return "双臂平举，转体再回正，左右轮流"
        case .jumpingJack: return "双脚跳开、双手上举，再合拢落地"
        case .squatJump: return "蹲下起跳，再轻轻落地站稳"

        case .stretchLeft: return "弯着左肘，左手抬到肩前保持"
        case .stretchRight: return "弯着右肘，右手抬到肩前保持"
        case .cardio: return "手留胸前，左手抬起收回，再换右手"
        case .armJack: return "手肘弯曲，双手从胸前抬到肩前再收回"
        case .ropePull: return "双手在胸前靠近，小幅打开再收回"
        case .dumbbellCurl: return "手留胸前，一侧弯起到肩前再收回"
        case .dumbbellPress: return "手从肩前轻推到脸颊旁，再回到肩前"
        }
    }
    public var detail: String {
        switch self {
        case .sideReach: return instruction + "。双肩留在画面内就好，双手可以出画。左右侧倾的时间都累计，站直可休息。"
        case .shoulderCircles, .hamstring, .heelCurl, .punch, .sideKneeLeft, .sideKneeRight, .bandCurl, .bandUprightRow, .bandRowLeft, .bandRowRight, .realCurl, .hammerCurl, .frontRaise, .lateralRaise, .deadlift: return instruction + "。跟随真人示范，幅度以舒适为准；复位后才计次。相机只识别游戏动作，不评估健身姿势安全。"
        case .squatKick: return "先屈膝下蹲，再站起向侧面踢腿，收回后记 1 次；下一次换另一侧。双脚及髋部须始终入镜。"
        case .tTwist: return "双臂在肩高展开，胸口和肩膀一起转向一侧，再回正记 1 次。两边轮流做；只转头不计数。"
        case .jumpingJack: return "双脚跳开，同时双臂向上打开，再合脚放下手臂记 1 次。保持手腕、髋部和双脚可见。"
        case .squatJump: return "先屈膝降低，双脚离地起跳，再落地站稳记 1 次。只蹲起或只举手不计数。"
        case .stretchLeft, .stretchRight: return "手肘弯曲并靠近身体，把指定的手放在肩膀前方。手腕留在画面中央区域，不向侧面伸直。识别到保持才累计秒数，放下可休息。"
        case .cardio: return "两只手先放胸前稍停，左手小幅抬到肩前再收回，然后换右手。每侧一次往返记 1 次；双手始终在画面内，不需放到身旁或拍到腿。"
        case .armJack: return "手肘弯曲、双手放在胸前稍停，然后一起小幅抬到肩前，再收回胸前记 1 次。全程不向两侧伸直，也不需举过头顶。"
        case .ropePull: return "双手在胸前靠近但不要重叠，稍停后小幅打开到肩宽以内，再收回记 1 次。全程弯着手肘；近距离空手跟做即可。"
        case .dumbbellCurl: return "手先放胸前稍停，弯着一侧手肘，把手小幅抬到肩前，再回到胸前记 1 次。左右手都可以；不要求手肘入镜或把手垂到画面外。"
        case .dumbbellPress: return "手先在肩前稍停，轻推到脸颊旁，再收回原位记 1 次。左右手都可以，全程不超过头顶、不向两侧伸直。"
        }
    }
    public var visibilityHint: String {
        switch self {
        case .realCurl, .hammerCurl, .bandCurl:
            return "让肩膀和动作侧手腕入镜；手先放低再抬起"
        case .frontRaise, .lateralRaise, .bandUprightRow, .shoulderCircles:
            return "让肩膀和动作侧手肘入镜；手腕可出画"
        case .punch, .bandRowLeft, .bandRowRight:
            return "让动作侧肩、肘、手腕入镜；小幅伸出再收回"
        case .sideReach:
            return "让双肩入镜，双手可以出画"
        case .hamstring, .deadlift:
            return "让一侧肩、髋、膝入镜；脚踝不必入镜"
        case .sideKneeLeft, .sideKneeRight:
            return "让肩、动作侧髋和膝入镜；脚踝不必入镜"
        case .heelCurl:
            return "让肩、动作侧髋、膝、脚踝入镜；必要时用 0.5×"
        case .squatKick: return "先站稳半秒，让双肩、髋、膝和脚踝入镜"
        case .tTwist: return "先正面平举双臂半秒，双肩、髋和双手可见"
        case .jumpingJack: return "先合脚站稳半秒，手腕、髋、膝和双脚入镜"
        case .squatJump: return "先站稳半秒，起跳落地时髋、膝和双脚可见"

        case .stretchLeft: return "把左手收在肩前，让左手腕留在小窗里"
        case .stretchRight: return "把右手收在肩前，让右手腕留在小窗里"
        case .cardio: return "把手收回胸前，让正在动作的手腕留在小窗里"
        case .armJack, .ropePull: return "双手弯肘收在胸前，让两只手腕同时留在小窗里"
        case .dumbbellCurl: return "把任意一只手收回胸前，手腕留在小窗里即可"
        case .dumbbellPress: return "手在肩前到脸颊旁小幅移动，手腕留在小窗里"
        }
    }
    public var lesson: MotionLesson {
        switch self {
        case .shoulderCircles: return .shoulderCircles
        case .sideReach: return .sideReach
        case .hamstring: return .hamstring
        case .heelCurl: return .heelCurl
        case .punch: return .punch
        case .sideKneeLeft: return .sideKneeLeft
        case .sideKneeRight: return .sideKneeRight
        case .bandCurl: return .bandCurl
        case .bandUprightRow: return .bandUprightRow
        case .bandRowLeft: return .bandRowLeft
        case .bandRowRight: return .bandRowRight
        case .realCurl: return .realCurl
        case .hammerCurl: return .hammerCurl
        case .frontRaise: return .frontRaise
        case .lateralRaise: return .lateralRaise
        case .deadlift: return .deadlift

        case .squatKick: return .squatKick
        case .tTwist: return .tTwist
        case .jumpingJack: return .jumpingJack
        case .squatJump: return .squatJump

        case .stretchLeft: return .stretchLeft
        case .stretchRight: return .stretchRight
        case .cardio: return .alternateHands
        case .armJack: return .armJack
        case .ropePull: return .ropePull
        case .dumbbellCurl: return .dumbbellCurl
        case .dumbbellPress: return .dumbbellPress
        }
    }
}
public struct TrainingSet: Equatable, Sendable {
    public let move: TrainingMove
    public let target: Int
}
public struct CityTrainingPlan: Sendable, Equatable {
    public let cityID: String
    public let profile: TrackingProfile
    public static let cityOrder = ["istanbul", "shanghai", "athens", "giza", "london", "newyork"]
    public var index: Int { Self.cityOrder.firstIndex(of: cityID) ?? 0 }
    public init(cityID: String, profile: TrackingProfile = .upperBody) { self.cityID = cityID; self.profile = profile }
    public var title: String { ["热身拉伸", "超慢跑", "站姿有氧协调", "弹力带专题", "哑铃专题", "综合进阶"][index] }
    public var subtitle: String { ["先拾物热身，再舒展全身", "5分钟一段，段间休息30秒", "后踢腿、出拳与侧抬膝", "一条弹力带，练习弯举与划船", "轻哑铃，缓慢控制完整往返", "站姿综合；跳跃进阶可选"][index] }
    public var sections: [String] { [
        ["背包女孩收集小物", "肩肘绕环", "左右侧伸展", "腿后侧拉伸与热身组合"],
        ["超慢跑", "超慢跑", "超慢跑", "超慢跑"],
        ["交替后踢腿", "站姿直拳组合", "左右侧抬膝", "有氧协调循环"],
        ["弹力带弯举", "弹力带直立划船", "左右俯身划船", "弹力带组合"],
        ["弯举与锤式弯举", "哑铃前平举", "哑铃侧平举", "硬拉与弯举组合"],
        ["深蹲侧踢", "有氧协调组合", "可选跳跃进阶", "综合训练与拉伸收尾"]
    ][index] }
    public func sets(stage: QuestStage, intensity: Intensity, includeJumps: Bool = false) -> [TrainingSet] {
        let rows: [[[TrainingMove]]] = [
            [[], [.shoulderCircles], [.sideReach], [.hamstring, .shoulderCircles, .sideReach]],
            [[], [], [], []],
            [[.heelCurl], [.punch], [.sideKneeLeft, .sideKneeRight], [.heelCurl, .punch, .sideKneeLeft, .sideKneeRight]],
            [[.bandCurl], [.bandUprightRow], [.bandRowLeft, .bandRowRight], [.bandCurl, .bandUprightRow, .bandRowLeft, .bandRowRight]],
            [[.realCurl, .hammerCurl], [.frontRaise], [.lateralRaise], [.deadlift, .realCurl]],
            [[.squatKick], [.punch, .sideKneeLeft, .sideKneeRight, .heelCurl], includeJumps ? [.jumpingJack, .squatJump] : [.heelCurl, .sideKneeLeft, .sideKneeRight], [.punch, .squatKick, .sideReach, .hamstring]]
        ]
        return rows[index][stage.rawValue].map { move in
            TrainingSet(move: move, target: move.isHold ? (intensity == .relaxed ? 8 : 12) : (intensity == .relaxed ? 6 : 10))
        }
    }
    public var allMoves: [TrainingMove] {
        var seen: Set<TrainingMove> = []
        return QuestStage.allCases.flatMap { sets(stage: $0, intensity: .relaxed).map(\.move) }.filter { seen.insert($0).inserted }
    }
}
public struct TrainingSignal: Sendable {
    public var move: TrainingMove
    public var visible: Bool
    public var holding: Bool
    public var completed: Bool
    public var hint: String?
    public init(move: TrainingMove, visible: Bool = true, holding: Bool = false, completed: Bool = false, hint: String? = nil) {
        self.move = move; self.visible = visible; self.holding = holding; self.completed = completed; self.hint = hint
    }
    public var withoutEvent: TrainingSignal { var copy = self; copy.completed = false; return copy }
}
