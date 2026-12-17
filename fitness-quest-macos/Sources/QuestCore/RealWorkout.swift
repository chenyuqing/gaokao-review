import Foundation

public enum RealWorkoutGroup: String, CaseIterable, Identifiable {
    case warmup, cardio, dumbbell
    public var id: String { rawValue }
    public var title: String {
        switch self { case .warmup: return "热身拉伸"; case .cardio: return "站姿有氧"; case .dumbbell: return "哑铃训练" }
    }
}

/// A video catalogue, deliberately separate from camera-recognised TrainingMove.
public struct RealWorkout: Identifiable, Equatable {
    public let id: String
    public let title: String
    public let group: RealWorkoutGroup
    public let cue: String
    public let credit: String
    public let excerpt: Bool
    public static let all: [RealWorkout] = [
        .init(id: "standing-side-reach", title: "站姿侧伸展", group: .warmup, cue: "跟随示范左右侧步，单臂向上侧伸，再回正。", credit: "ChuckMeo · 站姿有氧", excerpt: true),
        .init(id: "standing-shoulder-circles", title: "肩肘绕环", group: .warmup, cue: "手轻放肩旁，跟着示范让双肘缓慢绕环。", credit: "ChuckMeo · 热身", excerpt: true),
        .init(id: "standing-hamstring", title: "站姿腿后侧拉伸", group: .warmup, cue: "一脚向前，脚尖抬起，髋部向后轻折，再回正。每组结束换脚。", credit: "ChuckMeo · 热身", excerpt: true),
        .init(id: "standing-heel-curl", title: "交替后踢腿", group: .cardio, cue: "跟着示范左右交替后踢腿，手臂配合开合。", credit: "ChuckMeo · 站姿有氧", excerpt: true),
        .init(id: "standing-punch-combo", title: "站姿直拳组合", group: .cardio, cue: "双脚站稳，交替向前出拳并收回胸前。", credit: "ChuckMeo · 站姿有氧", excerpt: true),
        .init(id: "standing-side-knee-left", title: "侧抬膝 · 画面左侧", group: .cardio, cue: "跟着画面左侧抬膝，手肘向膝盖靠近，再放下。下一组换侧。", credit: "ChuckMeo · 站姿有氧", excerpt: true),
        .init(id: "standing-side-knee-right", title: "侧抬膝 · 画面右侧", group: .cardio, cue: "跟着画面右侧抬膝，手肘向膝盖靠近，再放下。下一组换侧。", credit: "ChuckMeo · 站姿有氧", excerpt: true),
        .init(id: "jumping_jack", title: "开合跳", group: .cardio, cue: "双脚跳开时双臂上举，跳回时双臂放下。", credit: "本地全身训练视频", excerpt: false),
        .init(id: "squat_kick", title: "深蹲侧踢", group: .cardio, cue: "先下蹲，再起身侧踢，收回后换另一侧。", credit: "本地全身训练视频", excerpt: false),
        .init(id: "squat_jump", title: "深蹲跳", group: .cardio, cue: "下蹲后起跳，屈膝轻落地，再开始下一次。", credit: "本地全身训练视频", excerpt: false),
        .init(id: "dumbbell-curl", title: "交替哑铃弯举", group: .dumbbell, cue: "双臂放在身体两侧，左右交替弯举，再缓慢放下。", credit: "本地视频 · 10分钟哑铃练全身", excerpt: true),
        .init(id: "hammer-curl", title: "交替锤式弯举", group: .dumbbell, cue: "掌心相对，左右交替弯举，保持上臂靠近身体。", credit: "本地视频 · 10分钟哑铃练全身", excerpt: true),
        .init(id: "dumbbell-front-raise", title: "哑铃前平举", group: .dumbbell, cue: "双臂向前抬至示范高度，再平稳放回身体前侧。", credit: "ChuckMeo · 哑铃手臂训练", excerpt: true),
        .init(id: "lateral-raise", title: "哑铃侧平举", group: .dumbbell, cue: "双臂向两侧抬起，再缓慢放下；手肘保持微弯。", credit: "本地视频 · 10分钟哑铃练全身", excerpt: true),
        .init(id: "deadlift", title: "哑铃硬拉", group: .dumbbell, cue: "屈髋让哑铃沿腿前下降，站起回正，背部保持自然。", credit: "本地视频 · 10分钟哑铃练全身", excerpt: true)
    ]
}

/// Monotonic active time. Pausing and returning from background require an
/// explicit resume, so no elapsed background interval can complete a workout.
public struct FollowAlongClock {
    public private(set) var duration: Double
    public private(set) var elapsed = 0.0
    public private(set) var running = false
    private var lastTick: Double?
    public init(duration: Double = 60) { self.duration = duration.isFinite ? max(1, duration) : 60 }
    public var complete: Bool { elapsed >= duration }
    public var remaining: Int { max(0, Int(ceil(duration - elapsed))) }
    public mutating func start(at now: Double) {
        guard now.isFinite, !running, !complete else { return }
        running = true; lastTick = now
    }
    public mutating func tick(at now: Double) {
        guard running, now.isFinite, let last = lastTick, now >= last else { return }
        elapsed = min(duration, elapsed + now - last); lastTick = now
        if complete { running = false; lastTick = nil }
    }
    public mutating func pause(at now: Double) {
        tick(at: now); running = false; lastTick = nil
    }
    public mutating func reset(duration: Double? = nil) {
        if let duration, duration.isFinite { self.duration = max(1, duration) }
        elapsed = 0; running = false; lastTick = nil
    }
}
