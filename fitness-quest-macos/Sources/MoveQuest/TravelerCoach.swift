import SwiftUI
import SpriteKit
import QuestCore

struct CoachFrameImage: View {
    let name: String
    var body: some View {
        #if os(iOS)
        Image(uiImage: RenderedCoachFrames.image(name: name)).resizable().scaledToFit()
        #else
        Image(nsImage: RenderedCoachFrames.image(name: name)).resizable().scaledToFit()
        #endif
    }
}

struct TravelerCoachFigure: View {
    let lesson: MotionLesson
    let pose: LessonPose
    var body: some View {
        if let clip = CoachPlayback.animation(lesson) {
            GeometryReader { proxy in
                let rect = clip.canvas(in: proxy.size, guide: true)
                CoachFrameImage(name: clip.filename(at: pose.time))
                    .frame(width: rect.width, height: rect.height)
                    .position(x: rect.midX, y: rect.midY)
            }.clipped()
        } else {
            VStack(spacing: 10) {
                Image(systemName: "text.book.closed").font(.system(size: 30, weight: .light))
                Text("请按文字提示完成").font(.caption)
                Text("此动作暂无真人示范").font(.caption2)
            }.foregroundStyle(Color.muted).multilineTextAlignment(.center)
        }
    }
}

/// The running traveler is separate; workout demos never use its cut-up limbs.
final class TravelerCoachNode: SKNode {
    private let rendered = SKSpriteNode()
    private let instruction = SKLabelNode(fontNamed: "PingFangSC-Medium")
    private var renderedKey = ""
    private var lastPlaybackTrace = -Double.infinity
    private var playbackTraceCount = 0
    override init() {
        super.init()
        rendered.anchorPoint = CGPoint(x: 0.5, y: 0)
        addChild(rendered)
        instruction.text = "请按下方文字提示完成动作"
        instruction.fontSize = 18
        instruction.fontColor = .darkGray
        addChild(instruction)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }
    func draw(clip: CoachAnimation?, time: Double, canvas: CGRect) {
        guard let clip else {
            rendered.isHidden = true; instruction.isHidden = false
            instruction.position = .zero
            return
        }
        showFrame(clip, at: time)
        rendered.size = canvas.size
        rendered.anchorPoint = CGPoint(x: 0.5, y: clip.framing.map { 1-$0.bottom } ?? clip.groundAnchor)
        rendered.position = .zero
    }
    private func showFrame(_ clip: CoachAnimation, at time: Double) {
        instruction.isHidden = true; rendered.isHidden = false
        let key = clip.filename(at: time)
        if key != renderedKey {
            renderedKey = key
            rendered.texture = SKTexture(image: RenderedCoachFrames.image(name: key))
            rendered.texture?.filteringMode = .linear
            let now = ProcessInfo.processInfo.systemUptime
            if playbackTraceCount < 120, now-lastPlaybackTrace >= 5 {
                lastPlaybackTrace = now; playbackTraceCount += 1
                print("[CoachPlayback] frame=\(key) time=\(String(format: "%.2f",time)) loaded=\(rendered.texture?.size().height ?? 0 > 0)")
            }
        }
    }
}

/// Only a few decoded frames stay resident, regardless of library size.
enum RenderedCoachFrames {
    static let cache: NSCache<NSString, PlatformImage> = {
        let cache = NSCache<NSString, PlatformImage>()
        cache.countLimit = 12; cache.totalCostLimit = 32 * 1024 * 1024
        return cache
    }()
    static func image(name: String) -> PlatformImage {
        if let image = cache.object(forKey: name as NSString) { return image }
        #if os(iOS)
        let result = Art.url(name, extension: "png").flatMap { UIImage(contentsOfFile: $0.path) } ?? UIImage()
        #else
        let result = Art.url(name, extension: "png").flatMap { NSImage(contentsOf: $0) } ?? NSImage(size: .zero)
        #endif
        cache.setObject(result, forKey: name as NSString, cost: 720 * 900 * 4)
        return result
    }
}

enum CoachPlayback {
    static var source: CoachSource { .realVideo }
    static var slowJog: CoachAnimation? { realClips["slow-jog"] }
    static let realClips: [String: CoachAnimation] = {
        guard let url = Art.url("real-coach-manifest", extension: "json"),
              let data = try? Data(contentsOf: url),
              let manifest = try? JSONDecoder().decode(RealCoachManifest.self, from: data),
              manifest.schemaVersion == 1 else { return [:] }
        return manifest.clips.filter { _, clip in
            clip.source == .realVideo && clip.isValid && (1...clip.frameCount).allSatisfy {
                Art.url(String(format: "%@-%04d", clip.filePrefix, $0), extension: "png") != nil
            }
        }
    }()
    static func animation(_ lesson: MotionLesson, source: CoachSource? = nil) -> CoachAnimation? {
        lesson.animation(source: .realVideo, realClips: realClips)
    }
    static func usesReal(_ lesson: MotionLesson, source: CoachSource? = nil) -> Bool { animation(lesson) != nil }
    static func label(_ lesson: MotionLesson, source: CoachSource) -> String {
        usesReal(lesson) ? "真人视频 · 原片动作" : "此动作暂无真人示范 · 请按文字提示完成"
    }
}

struct CoachSourcePicker: View {
    var lesson: MotionLesson? = nil
    var body: some View {
        Label(lesson.map { CoachPlayback.label($0, source: .realVideo) } ?? "真人示范已嵌入城市关卡", systemImage: "play.rectangle")
            .font(.caption).foregroundStyle(Color.muted)
            .fixedSize(horizontal: false, vertical: true)
    }
}
