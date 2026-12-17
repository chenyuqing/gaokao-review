import SwiftUI
import QuestCore

/// Small edge overlays leave the city and the demonstration in the same space.
struct ImmersiveJourneyHeader: View {
    let engine: GameEngine
    let title: String
    let time: String
    var compact = false
    var body: some View {
        let progress = QuestProgress(engine)
        VStack(alignment: .leading, spacing: 7) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).font(.system(size: compact ? 18 : 21, weight: .semibold, design: .serif))
                    .lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 4)
                Text(time).font(.system(size: compact ? 14 : 17, weight: .medium, design: .rounded)).monospacedDigit()
            }
            HStack(spacing: 8) {
                Text(engine.isSlowJog ? (engine.warmingUp ? "准备 · \(engine.countdown)" : engine.jogLabel) : progress.sections[progress.sectionIndex])
                    .lineLimit(1)
                Spacer(minLength: 0)
                Text("\(progress.percentage)%").monospacedDigit()
            }.font(.system(size: compact ? 10 : 11, weight: .medium)).foregroundStyle(.white.opacity(0.85))
            HStack(spacing: 4) {
                ForEach(progress.sections.indices, id: \.self) { index in
                    HUDProgressBar(fraction: progress.fraction(for: index), height: 3)
                }
            }
            if engine.isSlowJog {
                Text("180 步/分 · 小步轻落地 · 段间休息 30 秒")
                    .font(.system(size: compact ? 9 : 10, weight: .medium)).foregroundStyle(.white.opacity(0.85))
                    .lineLimit(1).minimumScaleFactor(0.8)
            }
        }
        .padding(.horizontal, compact ? 12 : 16).padding(.vertical, compact ? 10 : 12)
        .hudGlass(radius: Radius.card)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title)，\(progress.sections[progress.sectionIndex])，整体进度 \(progress.percentage)%，活动时间 \(time)")
    }
}

struct ImmersiveWorkoutCue: View {
    let engine: GameEngine
    let instruction: String
    var compact = false
    var body: some View {
        let progress = QuestProgress(engine)
        VStack(alignment: .leading, spacing: compact ? 6 : 8) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).font(.system(size: compact ? 16 : 20, weight: .semibold))
                    .lineLimit(1).minimumScaleFactor(0.75)
                Spacer(minLength: 0)
                Text(progress.metricValue).font(.system(size: compact ? 15 : 21, weight: .semibold, design: .rounded))
                    .monospacedDigit().lineLimit(1).minimumScaleFactor(0.75)
            }
            Text(hint).font(.system(size: compact ? 12 : 14, weight: .medium))
                .lineLimit(2).fixedSize(horizontal: false, vertical: true).foregroundStyle(.white.opacity(0.9))
            if let fraction = progress.actionFraction {
                HUDProgressBar(fraction: fraction)
            }
        }
        .padding(compact ? 12 : 16)
        .hudGlass(radius: Radius.panel)
        .accessibilityElement(children: .combine)
    }
    private var title: String {
        if engine.warmingUp { return "准备 · \(engine.countdown)" }
        if engine.isSlowJog { return "跟着旅伴，轻轻跑" }
        if engine.isCoinRun { return "收集沿途小物" }
        if engine.isFlyingBird { return "\(engine.score) 分 · 收集 \(engine.flight.foodCount) 件" }
        return engine.activeTrainingMove?.title ?? "跟上节奏"
    }
    private var hint: String {
        if engine.warmingUp { return instruction }
        if engine.isSlowJog { return "180 步/分 · 小步轻落地 · 段间休息 30 秒" }
        if engine.mode == .camera, let signal = engine.control.training, let hint = signal.hint { return hint }
        return instruction
    }
}

struct ImmersiveIconButton: View {
    let symbol: String
    let label: String
    var action: () -> Void
    var body: some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 17, weight: .semibold))
                .frame(width: 44, height: 44)
                .hudGlassCircle()
                .contentShape(Circle())
        }.buttonStyle(.plain).accessibilityLabel(label).help(label)
    }
}

/// Shared by the macOS and iPhone targets. The demo is drawn locally and never
/// opens a camera. Each hand has its own motion so alternation is unmistakable.
struct MotionDemo: View {
    let lesson: MotionLesson
    var compact = false
    var live = false
    var playing = true
    var selectedStep: Int? = nil
    var sourceTime: Double? = nil
    var explicitlyPlaying = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var started = Date()
    @AppStorage(CoachSource.preferenceKey) private var coachSource: CoachSource = .realVideo
    @ViewBuilder var body: some View {
        if CoachPlayback.animation(lesson, source: coachSource) == nil {
            VStack(spacing: compact ? 5 : 9) {
                Image(systemName: "play.rectangle").font(.system(size: compact ? 22 : 34, weight: .light))
                Text(lesson.title).font(.system(size: compact ? 12 : 18, weight: .semibold, design: .rounded))
                Text("暂无匹配的真人视频").font(.system(size: compact ? 10 : 13)).foregroundStyle(Color.muted)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .frame(height: compact ? 126 : 300)
            .background(Color.hex(0xEAE8E1), in: RoundedRectangle(cornerRadius: Radius.panel))
            .accessibilityElement(children: .combine)
            .accessibilityLabel("\(lesson.title)，暂无匹配的真人视频。\(lesson.detail)")
        } else {
            animatedBody
        }
    }
    private var animatedBody: some View {
        let reduceAutomaticMotion = reduceMotion && !explicitlyPlaying
        let real = CoachPlayback.usesReal(lesson, source: coachSource)
        let step = real ? nil : selectedStep
        return TimelineView(.animation(minimumInterval: 1.0 / 24, paused: !playing || reduceAutomaticMotion || step != nil)) { timeline in
            let time = step.map { lesson.renderedStepTimes[$0] } ?? (reduceAutomaticMotion ? 0.95 : sourceTime ?? max(0, timeline.date.timeIntervalSince(started)))
            let pose = lesson.pose(at: time, live: live && selectedStep == nil && !reduceAutomaticMotion)
            VStack(spacing: compact ? 5 : 10) {
                TravelerCoachFigure(lesson: lesson, pose: pose)
                    .frame(width: compact ? 100 : 270, height: compact ? 126 : 300)
                Text(real ? lesson.title : lesson.steps[pose.phase])
                    .font(.system(size: compact ? 12 : 20, weight: .semibold, design: .rounded))
                    .foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.8)
                if !compact && !real {
                    HStack(spacing: 6) {
                        ForEach(lesson.steps.indices, id: \.self) { i in
                            Capsule().fill(i == pose.phase ? Color.lilac : Color.lilac.opacity(0.16)).frame(width: i == pose.phase ? 24 : 8, height: 5)
                        }
                    }
                }
            }
        }
        .onChange(of: lesson) { _, _ in started = Date() }
        .onChange(of: coachSource) { _, _ in started = Date() }
        .onChange(of: playing) { _, value in if value { started = Date() } }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("镜像动作示范：\(lesson.title)。\(lesson.detail)")
    }
}

struct JourneyProgressView: View {
    let engine: GameEngine
    var compact = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var body: some View {
        let progress = QuestProgress(engine)
        VStack(alignment: .leading, spacing: compact ? 5 : 8) {
            HStack(alignment: .firstTextBaseline) {
                Text(engine.isSlowJog ? engine.jogLabel : engine.isFlyingBird ? "飞行行程" : engine.isPickleball ? "三轮练习" : "城市旅程")
                    .font(.system(size: compact ? 11 : 12, weight: .medium)).foregroundStyle(Color.muted)
                Spacer(minLength: 6)
                Text("\(progress.percentage)%")
                    .font(.system(size: compact ? 16 : 21, weight: .semibold, design: .rounded)).monospacedDigit()
            }
            HStack(spacing: 5) {
                ForEach(progress.sections.indices, id: \.self) { i in
                    VStack(alignment: .leading, spacing: 4) {
                        QuestMeter(value: progress.fraction(for: i), height: compact ? 5 : 6)
                        if !compact && (!engine.isSlowJog || progress.sections.count <= 4) {
                            HStack(spacing: 3) {
                                if progress.fraction(for: i) >= 1 { Image(systemName: "checkmark").font(.system(size: 8, weight: .bold)) }
                                Text(progress.sections[i]).font(.system(size: 9, weight: i == progress.sectionIndex ? .semibold : .regular))
                            }.foregroundStyle(i <= progress.sectionIndex ? Color.ink : Color.muted)
                        }
                    }
                }
            }
            if engine.state != .playing {
                Text(progress.status).font(.system(size: 11, weight: .medium)).foregroundStyle(Color.muted)
            }
        }
        .animation(reduceMotion ? nil : .easeOut(duration: 0.22), value: progress.section)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("整体进度 \(progress.percentage)%，\(progress.sections[progress.sectionIndex])，\(progress.status)")
    }
}

struct QuestMeter: View {
    let value: Double
    var height: CGFloat = 7
    var color: Color = .lilac
    var body: some View {
        GeometryReader { geometry in
            ZStack(alignment: .leading) {
                Capsule().fill(color.opacity(0.13))
                Capsule().fill(color).frame(width: geometry.size.width * min(1, max(0, value.isFinite ? value : 0)))
            }
        }.frame(height: height).accessibilityHidden(true)
    }
}

struct ActionProgressView: View {
    let engine: GameEngine
    var compact = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var body: some View {
        let progress = QuestProgress(engine)
        VStack(alignment: .leading, spacing: 7) {
            HStack(alignment: .firstTextBaseline) {
                Text(progress.metricTitle).font(.system(size: 12, weight: .medium)).foregroundStyle(Color.muted)
                Spacer(minLength: 8)
                Text(progress.metricValue).font(.system(size: compact ? 18 : 22, weight: .semibold, design: .rounded)).monospacedDigit()
                    .contentTransition(.numericText())
            }
            QuestMeter(value: progress.section, height: compact ? 6 : 8)
            Text(progress.detail).font(.system(size: compact ? 11 : 12)).foregroundStyle(Color.muted).monospacedDigit()
            if let action = progress.actionLabel {
                HStack(spacing: 8) {
                    if let fraction = progress.actionFraction {
                        ZStack {
                            Circle().stroke(Color.lilac.opacity(0.16), lineWidth: 2.5)
                            Circle().trim(from: 0, to: fraction).stroke(Color.lilac, style: StrokeStyle(lineWidth: 2.5, lineCap: .round)).rotationEffect(.degrees(-90))
                        }.frame(width: 16, height: 16).accessibilityHidden(true)
                    }
                    Text(action).font(.system(size: compact ? 12 : 13, weight: .semibold)).monospacedDigit()
                }.padding(.top, 2)
            }
        }
        .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: progress.section)
        .accessibilityElement(children: .combine)
    }
}

struct WorkoutCoachPanel: View {
    let engine: GameEngine
    let instruction: String
    var compact = false
    var showDemonstration = true
    var showGuide: () -> Void
    private var demonstrationTime: Double? {
        #if DEBUG
        if CoachingReview.enabled { return nil }
        #endif
        if engine.activeTrainingMove != nil { return engine.lessonTime }
        if engine.activity == .journey && engine.challenge == .steps {
            if engine.warmingUp { return 0 }
            if engine.stage == .sentinel {
                // Fit the required raises inside this gate. One raise + lowering
                // takes two phases; this is only the demonstration clock.
                return engine.gateProgress * (Double(engine.gateRepetitionTarget) * 2 + 0.5) * 1.25
            }
        }
        guard engine.isPickleball else { return nil }
        if engine.pickleball.returnProgress != nil || !engine.pickleball.isBallVisible { return 4.7 }
        if engine.pickleball.isHitWindow {
            return 2.5 + min(0.875, (engine.pickleball.ballProgress - 0.62) / 0.35 * 0.875)
        }
        return 2.2
    }
    var body: some View {
        VStack(alignment: .leading, spacing: compact ? 10 : 14) {
            HStack(alignment: .center, spacing: compact ? 12 : 20) {
                if showDemonstration, let lesson = MotionLesson.current(in: engine) {
                    MotionDemo(lesson: lesson, compact: true, live: true, playing: engine.state == .playing, sourceTime: demonstrationTime)
                        .frame(width: compact ? 100 : 114)
                }
                VStack(alignment: .leading, spacing: compact ? 6 : 8) {
                    if showDemonstration && engine.activity == .journey { HStack {
                        Text("正面示范 · 镜像跟做").font(.system(size: 10, weight: .medium)).foregroundStyle(Color.muted)
                        Spacer(minLength: 2)
                        Button(action: showGuide) { Image(systemName: "questionmark.circle").font(.system(size: 17)).frame(minWidth: 32, minHeight: 32) }
                            .accessibilityLabel("查看所有动作示范")
                    } }
                    Text(!showDemonstration ? (engine.activeTrainingMove?.title ?? instruction) : instruction).font(.system(size: compact ? 20 : 25, weight: .semibold, design: .rounded))
                        .fixedSize(horizontal: false, vertical: true)
                    if let move = engine.activeTrainingMove {
                        Text(move.instruction).font(.system(size: compact ? 12 : 13)).foregroundStyle(Color.muted)
                        Text(engine.mode == .camera ? (engine.control.training?.hint ?? move.visibilityHint) : move.isHold ? "有效保持时累计 · 放下可休息" : "完整往返记一次 · 跟着示范做")
                            .font(.system(size: compact ? 12 : 13)).foregroundStyle(Color.muted)
                    } else if showDemonstration && engine.challenge == .steps && engine.activity == .journey {
                        Text(engine.trackingProfile == .upperBody ? "一只手抬起，放下，再换另一只" : "抬膝，落地，再换另一侧")
                            .font(.system(size: compact ? 12 : 13)).foregroundStyle(Color.muted)
                    } else if showDemonstration && engine.mode == .camera && engine.activity == .journey {
                        Text(engine.trackingProfile == .upperBody ? "近距离即可 · 抬手时让手腕入镜" : "跟随示范，小幅度完成动作")
                            .font(.system(size: compact ? 11 : 12)).foregroundStyle(Color.muted)
                    }
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
            Rectangle().fill(Color.ink.opacity(0.07)).frame(height: 1)
            ActionProgressView(engine: engine, compact: compact)
            if engine.usesTraining, let next = engine.trainingSets.dropFirst(engine.completed+1).first {
                Text("下一个：\(next.move.title) · \(next.target)\(next.move.isHold ? "秒" : "次")")
                    .font(.system(size: 12)).foregroundStyle(Color.muted)
            }
        }.padding(compact ? 14 : 20)
            .background(Color.paper.opacity(0.97), in: RoundedRectangle(cornerRadius: compact ? 20 : 24))
    }
}

struct MotionGuideSheet: View {
    let profile: TrackingProfile
    let journeyStyle: JourneyStyle
    var initialLesson: MotionLesson? = nil
    var pausedRun = false
    var done: () -> Void
    @State private var selection: MotionLesson = .alternateHands
    @State private var fullBody = false
    @State private var manualStep: Int? = nil
    @State private var explicitlyPlaying = false
    @AppStorage(CoachSource.preferenceKey) private var coachSource: CoachSource = .realVideo
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    init(profile: TrackingProfile, journeyStyle: JourneyStyle = .training, initialLesson: MotionLesson? = nil, pausedRun: Bool = false, done: @escaping () -> Void) {
        self.profile = profile; self.initialLesson = initialLesson; self.pausedRun = pausedRun; self.done = done
        self.journeyStyle = journeyStyle
        let initialFullBody = profile == .fullBody || initialLesson?.showsLegs == true
        _fullBody = State(initialValue: initialFullBody)
        let catalog = MotionLesson.catalog(activity: .journey, profile: initialFullBody ? .fullBody : profile, journeyStyle: journeyStyle)
        _selection = State(initialValue: initialLesson.flatMap { catalog.contains($0) ? $0 : nil } ?? catalog.first ?? .shoulderCircles)
    }
    private var lessons: [MotionLesson] { MotionLesson.catalog(activity: .journey, profile: fullBody ? .fullBody : .upperBody, journeyStyle: journeyStyle) }
    private var usesReal: Bool { CoachPlayback.usesReal(selection, source: coachSource) }
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("跟着做，一看就会").font(.system(size: 25, weight: .semibold, design: .rounded))
                    Text("正面镜像带练 · 画面左边就是你的左边").font(.system(size: 12)).foregroundStyle(Color.muted)
                }
                Spacer()
                Button(action: done) { Image(systemName: "xmark").frame(width: 36, height: 36).background(Color.ink.opacity(0.06), in: Circle()) }.accessibilityLabel("关闭动作示范")
            }.padding(20)
            ScrollView {
                VStack(spacing: 18) {
                    CoachSourcePicker(lesson: selection)
                    Picker("动作模式", selection: $fullBody) { Text("近距离").tag(false); Text("全身进阶").tag(true) }.pickerStyle(.segmented)
                    ScrollViewReader { proxy in
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(lessons) { lesson in
                                    Button { selection = lesson; manualStep = nil } label: {
                                        Text(lesson.title).font(.system(size: 13, weight: .medium)).padding(.horizontal, 14).padding(.vertical, 10)
                                            .background(selection == lesson ? Color.lilac : Color.lilac.opacity(0.08), in: Capsule())
                                            .foregroundStyle(selection == lesson ? .white : Color.ink)
                                    }.buttonStyle(.plain).id(lesson)
                                }
                            }
                        }
                        .onAppear { proxy.scrollTo(selection, anchor: .center) }
                        .onChange(of: selection) { _, lesson in
                            withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo(lesson, anchor: .center) }
                        }
                    }
                    MotionDemo(lesson: selection, selectedStep: manualStep, explicitlyPlaying: explicitlyPlaying).id(selection)
                    Text(selection.title).font(.system(size: 22, weight: .semibold, design: .rounded))
                    if usesReal {
                        Text("真人动作来自本机提供的训练视频").font(.system(size: 10)).foregroundStyle(Color.muted)
                    }
                    Text(selection.detail).font(.system(size: 16)).lineSpacing(5).frame(maxWidth: 480, alignment: .leading).fixedSize(horizontal: false, vertical: true)
                    if !usesReal { LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                        ForEach(selection.steps.indices, id: \.self) { index in
                            Button { manualStep = index } label: {
                                HStack(spacing: 7) {
                                    Text("\(index+1)").font(.system(size: 12, weight: .bold, design: .rounded)).frame(width: 22, height: 22).background(Color.lilac.opacity(0.14), in: Circle())
                                    Text(selection.steps[index]).font(.system(size: 13, weight: .medium))
                                    Spacer(minLength: 0)
                                }.padding(10).background(manualStep == index ? Color.lilac.opacity(0.15) : Color.white.opacity(0.7), in: RoundedRectangle(cornerRadius: Radius.card))
                            }.buttonStyle(.plain)
                        }
                    } }
                    if usesReal {
                        Button(manualStep == nil && (!reduceMotion || explicitlyPlaying) ? "正在循环播放真人动作" : "播放完整动作") {
                            manualStep = nil; explicitlyPlaying = true
                        }.font(.system(size: 13, weight: .medium))
                    }
                    Text(pausedRun ? "活动已暂停。看完关闭示范，再点继续。休息时可以离开镜头。" : usesReal ? (TrainingMove.allCases.first(where: { $0.lesson == selection })?.visibilityHint ?? "跟着真人镜像完成动作，按当前提示调整取景。") : "本动作暂无匹配的真人示范，不会用其他动作代替。可按上方文字步骤完成；真人视频素材位于旅程页的“真人跟练”。")
                        .font(.system(size: 12)).foregroundStyle(Color.muted).frame(maxWidth: .infinity, alignment: .leading)
                }.padding(.horizontal, 20).padding(.bottom, 24)
            }
        }.background(Color.paper).foregroundStyle(Color.ink)
        .onChange(of: fullBody) { _, _ in selection = lessons[0]; manualStep = nil }
        .onChange(of: coachSource) { _, _ in manualStep = nil }
    }
}

#if DEBUG
/// Deterministic native UI review, with no camera, scoring writes or gameplay clock.
enum CoachingReview {
    static var enabled: Bool { ProcessInfo.processInfo.arguments.contains("--coaching-review") }
    static func engine() -> GameEngine {
        let args = ProcessInfo.processInfo.arguments
        var engine = GameEngine()
        let activity: QuestActivity = args.contains("--review-bird") ? .flyingBird : .journey
        let cityID = args.first(where: { $0.hasPrefix("--review-city=") }).map { String($0.dropFirst(14)) } ?? "istanbul"
        engine.start(mode: .keyboard, intensity: .relaxed, cityID: cityID, trackingProfile: args.contains("--review-full-body") ? .fullBody : .upperBody, activity: activity, birdDifficulty: .practice, journeyStyle: args.contains("--review-classic") ? .classic : .training)
        if activity != .journey {
            for _ in 0..<30 { engine.tick(0.1) }
            return engine
        }
        if engine.isCoinRun, let arg = args.first(where: { $0.hasPrefix("--review-lane=") }),
           let lane = Int(arg.dropFirst("--review-lane=".count)), (-1...1).contains(lane) {
            return streetDemo(lane: lane)
        }
        let stage: QuestStage = args.contains("--review-passage") ? .passage : (args.contains("--review-runner") || args.contains("--review-first")) ? .approach : .generator
        for _ in 0..<15000 {
            if engine.stage == stage && !engine.warmingUp {
                if stage == .generator && engine.stageProgress >= 0.4 { break }
                if stage != .generator && engine.stageProgress >= 0.4 { break }
            }
            if engine.state == .resting { engine.continueAfterRest() }
            var input = BodyControl(stepCompleted: true)
            switch engine.challenge {
            case .lane(let lane): input.lane = lane
            case .duck: input.ducking = !engine.needsToStand && !engine.warmingUp
            case .exercise(let move): input.training = TrainingSignal(move:move,holding:true,completed:true)
            case .steps: break
            }
            engine.apply(input); engine.tick(0.1)
        }
        return engine
    }
    static func streetDemo(lane: Int) -> GameEngine {
        var engine = GameEngine()
        engine.start(mode: .keyboard, intensity: .relaxed, cityID: "istanbul", trackingProfile: .upperBody)
        // Same instant in the first group, with no pickups yet, for all lanes.
        for _ in 0..<150 {
            engine.apply(BodyControl(lane: lane))
            engine.tick(1.0 / 30)
            if engine.runner.time >= 2.72 { break }
        }
        return engine
    }
}
#endif
