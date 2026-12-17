import SwiftUI
import QuestCore
import SpriteKit
import QuestCapture

@MainActor
final class PhoneGameModel: ObservableObject {
    enum Page: Hashable { case journey, camera, game, history, relay }
    @Published var page = Page.journey
    @Published var city = City.all[0]
    @Published var intensity = Intensity.relaxed
    @Published var recognition = RecognitionDifficulty(rawValue: UserDefaults.standard.string(forKey: RecognitionDifficulty.preferenceKey) ?? "") ?? .easy {
        didSet { UserDefaults.standard.set(recognition.rawValue, forKey: RecognitionDifficulty.preferenceKey) }
    }
    @Published var jogIntervals = 2
    @Published var metronomeEnabled = true
    @Published var jogAudioEnabled = true
    @Published var includeJumps = false
    private let jogAudio = JogAudio()
    @Published var journeyStyle = JourneyStyle.training
    @Published var trainingEquipment = TrainingEquipment.bodyweight
    @Published var engine = GameEngine()
    @Published var interpreter = PoseInterpreter(profile: .upperBody)
    @Published var archive = QuestArchive()
    @Published var error: String?
    @Published var showGuide = false
    @Published var showBirdSetup = false
    @Published var birdLevel = BirdLevel.istanbul
    @Published var birdDifficulty = BirdDifficulty.standard
    @Published var birdAvatar = BirdAvatar.cockatiel
    @Published var birdCollection = BirdCollection.mixed
    @Published var selectedActivity = QuestActivity.journey
    var activeActivity: QuestActivity { engine.isActive || engine.state == .finished ? engine.activity : selectedActivity }
    @Published var trackingProfile = TrackingProfile.upperBody
    var activeProfile: TrackingProfile { engine.isActive || engine.state == .finished ? engine.trackingProfile : trackingProfile }
    var currentInstruction: String {
        if engine.isSlowJog { return engine.warmingUp ? "准备超慢跑 · \(engine.countdown)" : "轻轻跑 · " + engine.jogLabel }
        if engine.isFlyingBird { return engine.warmingUp ? "准备起飞 · \(engine.countdown)" : engine.flight.instruction }
        if engine.isPickleball {
            if engine.warmingUp { return "脸部或一侧肩膀入镜，抬起挥拍手准备接球" }
            if engine.pickleball.returnProgress != nil { return "回球成功，准备下一球" }
            if !engine.pickleball.isBallVisible { return "放松手臂，等待下一球" }
            return engine.pickleball.isHitWindow ? "现在横向挥手！" : "站定接球，等圆环变黄"
        }
        if engine.isCoinRun {
            switch engine.runner.nextLane {
            case -1: return "向左换道，收集小物"
            case 1: return "向右换道，收集小物"
            default: return "保持中间，收集小物"
            }
        }
        if let move = engine.activeTrainingMove { return move.instruction }
        return engine.needsToStand ? activeProfile.resetInstruction : activeProfile.instruction(engine.challenge)
    }
    var currentSymbol: String { engine.isFlyingBird ? "bird.fill" : engine.isPickleball ? "figure.pickleball" : activeProfile.symbol(engine.challenge) }
    func setTrackingProfile(_ value: TrackingProfile) {
        guard !engine.isActive, selectedActivity != .pickleball || value == .upperBody,
              (selectedActivity == .flyingBird) == (value == .head) else { return }
        cancelReady(); trackingProfile = value; configureInterpreter()
    }
    private func configureInterpreter() {
        interpreter = PoseInterpreter(profile: trackingProfile, requiresLateralRoom: activeActivity != .pickleball,
                                      occlusionGrace: trackingProfile == .upperBody ? 0.35 : 0)
    }
    var swingStatus: String {
        if let time = engine.pickleball.lastSwingTime, engine.pickleball.time - time < 1.1,
           let result = engine.pickleball.lastSwingResult { return result.message }
        if !interpreter.control.poseKnown { return "暂时没看到你，球会等你" }
        return interpreter.swingWristVisible ? "手腕已看见 · 胸前左右挥手" : "请把一只手抬到胸前，让手腕入镜"
    }
    private var diagnosticHint = ""
    private var cameraTrace = CameraSessionTrace()
    private var lastReadinessHint = ""
    private var lastReadinessTime = 0.0
    @Published var ready = ReadyCountdown(gracePeriod: 0.35)
    @Published var voiceEnabled = true
    private let voice = QuestVoice()
    private var lastSpokenCount: Int?
    private var lastCoachCue = ""
    var foreground = true
    var countdownTitle: String {
        if let seconds = ready.seconds { return "\(seconds) 秒后\(engine.isActive ? "继续" : "出发")" }
        return cameraFraming + " · 听倒数自动开始"
    }
    var cameraFraming: String {
        if activeProfile == .head { return "正对镜头，让脸部入镜" }
        if activeActivity != .journey { return activeProfile.readyHint }
        if recognition == .easy && city.id != "shanghai" { return "让双肩入镜，跟着示范轻轻动起来" }
        if let move = engine.activeTrainingMove { return move.visibilityHint }
        if journeyStyle == .training,
           let move = CityTrainingPlan(cityID: city.id).sets(stage: .approach, intensity: intensity, includeJumps: includeJumps).first?.move {
            return move.visibilityHint
        }
        switch city.id {
        case "istanbul": return "侧伸展只需双肩入镜，腿后侧拉伸需拍到髋和膝"
        case "shanghai": return "固定手机或相机，让上半身入镜；留出原地小步跑的空间"
        case "athens", "newyork": return "让肩、髋、膝和脚踝入镜；空间不足可选后置0.5×"
        default: return "让肩、髋和双臂入镜，器材与动作两侧留足空间"
        }
    }
    func armCamera() {
        guard selectedActivity != .journey || unlocked || engine.isActive else { return }
        page = .camera; camera.stopSharing()
        print("[CameraPage] city=\(city.id) profile=\(trackingProfile.rawValue) arm")
        if engine.isActive { jogAudio.stop(); engine.pause() }
        configureInterpreter(); ready.arm(seconds: 3); lastSpokenCount = nil; lastReadinessTime = ProcessInfo.processInfo.systemUptime; lastReadinessHint = ""
        camera.connect(); UIApplication.shared.isIdleTimerDisabled = true
        speak(cameraFraming + "。站稳后倒数三秒开始，不要为了入镜勉强伸展。")
    }
    func restartCamera() {
        cancelReady(); engine.pause(); camera.stopCapture()
        configureInterpreter(); camera.connect()
    }
    func cameraPageAppeared() {
        guard foreground else { return }
        print("[CameraPage] city=\(city.id) appeared running=\(camera.running) connecting=\(camera.connecting)")
        camera.connect()
    }
    func becameActive() {
        foreground = true
        camera.resumeFromBackground()
    }
    func cancelReady() { ready.cancel(); lastSpokenCount = nil; voice.stop() }
    private func speak(_ text: String) { if voiceEnabled { voice.say(text) } }
    private func updateHandsFree(_ dt: Double) {
        if engine.state == .trackingLost && page == .game && !ready.armed { ready.arm(seconds: 3); speak("旅程暂停。回到画面后，会倒数三秒继续。") }
        guard ready.armed else { return }
        let readinessNow = ProcessInfo.processInfo.systemUptime
        if ready.seconds == nil && readinessNow-lastReadinessTime > 6 {
            let hint = camera.running ? interpreter.hint : camera.status
            if hint != lastReadinessHint || readinessNow-lastReadinessTime > 12 { speak(hint); lastReadinessHint = hint; lastReadinessTime = readinessNow }
        }
        let oldCount = ready.seconds
        if ready.advance(dt, ready: canStart && foreground && !showGuide && (page == .camera || page == .game)) {
            lastSpokenCount = nil
            if engine.isActive { resume() } else { start(.camera) }
            speak("出发"); return
        }
        if let count = ready.seconds, count != lastSpokenCount { lastSpokenCount = count; speak("\(count)") }
        else if ready.seconds == nil { lastSpokenCount = nil; if oldCount != nil { speak("等你站稳后，再重新倒数。") } }
    }
    private func coach() {
        guard engine.mode == .camera else { return }
        let cue: String
        if engine.state == .resting { cue = engine.isSlowJog ? "休息三十秒，可以离开镜头，放松一下。" : "休息二十秒，可以离开镜头，放松一下。" }
        else if engine.state == .playing && engine.isFlyingBird {
            guard !engine.warmingUp, let gate = engine.flight.nextGate else { return }
            cue = "bird-\(gate.id)"
        }
        else if engine.state == .playing && engine.isPickleball {
            guard !engine.warmingUp, engine.pickleball.isBallVisible else { return }
            cue = "pickleball-\(engine.pickleballRound)-\(engine.pickleball.ballNumber)-\(engine.pickleball.isHitWindow)"
        }
        else if engine.state == .playing && engine.isSlowJog { cue = "jog-\(engine.jogInterval)" }
        else if engine.state == .playing && engine.isCoinRun { cue = "coins-\(engine.runner.nextLane)" }
        else if engine.state == .playing { cue = "\(engine.stage.rawValue)-\(engine.completed)-\(engine.needsToStand)" }
        else { return }
        guard cue != lastCoachCue else { return }; lastCoachCue = cue
        if engine.isFlyingBird { speak(currentInstruction) }
        else if engine.isPickleball && engine.state == .playing {
            speak(engine.pickleball.isHitWindow ? "挥拍" : "准备")
        } else { speak(engine.state == .resting ? cue : currentInstruction) }
    }
    let camera = PhoneCamera()
    let scene = ExpeditionScene(size: CGSize(width: 390, height: 760))
    private var timer: Timer?
    private var lastTime = ProcessInfo.processInfo.systemUptime
    private var lastPose = 0.0
    private var saved = false
    private var archiveNeedsSaving = false
    private var nextSaveAttempt = 0.0
    private var lastTapSide: Bool?
    private var lastTapTime = 0.0
    private var lastEvent = 0
    private let pickupHaptic = UIImpactFeedbackGenerator(style: .light)
    private let archiveURL: URL
    init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        archiveURL = base.appendingPathComponent("MoveQuest/history.json")
        if let bytes = try? Data(contentsOf: archiveURL) {
            do { archive = try JSONDecoder().decode(QuestArchive.self, from: bytes) }
            catch {
                try? bytes.write(to: base.appendingPathComponent("history-backup-\(Int(Date().timeIntervalSince1970)).json"))
                self.error = "旧记录无法读取，已尝试保留备份。"
            }
        }
        camera.onReset = { [weak self] in
            guard let self else { return }
            self.interpreter.reset()
            if self.engine.mode == .camera { self.engine.loseTracking() }
        }
        camera.onPose = { [weak self] frame in
            guard let self else { return }
            self.lastPose = ProcessInfo.processInfo.systemUptime
            let controls = self.interpreter.consume(frame, for: self.engine, difficulty: self.recognition)
            if self.ready.armed && self.diagnosticHint != self.interpreter.hint {
                self.diagnosticHint = self.interpreter.hint
                print("[Readiness] profile=\(self.trackingProfile.rawValue) calibrated=\(self.interpreter.calibration != nil) \(self.interpreter.hint)")
            }
            if self.engine.mode == .camera {
                if self.interpreter.isTracking {
                    // Unknown input during the grace period must replace the
                    // previous pose, not leave a stale hold active in the engine.
                    let previousSwing = self.engine.pickleball.swingSerial
                    self.engine.apply(controls)
                    if self.engine.isPickleball && self.engine.pickleball.swingSerial != previousSwing {
                        print("[Pickleball] swing result=\(self.engine.pickleball.lastSwingResult?.rawValue ?? "warmup") ball=\(self.engine.pickleball.ballNumber) progress=\(String(format: "%.2f", self.engine.pickleball.ballProgress)) hits=\(self.engine.pickleballHits)")
                    }
                } else { self.engine.loseTracking() }
                self.cameraTrace.record(frame, interpreter: self.interpreter, engine: self.engine)
            }
        }
        scene.scaleMode = .resizeFill
        #if DEBUG
        if CoachingReview.enabled {
            voiceEnabled = false; engine = CoachingReview.engine(); page = .game
            city = City.all.first(where: { $0.id == engine.cityID }) ?? City.all[0]
            scene.setCity(city); scene.updateGame(engine)
        }
        #endif
        timer = Timer.scheduledTimer(withTimeInterval: 1/30, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
    }
    // Launch-only navigation for native playback verification. It opens the real
    // guide without starting a session, enabling a camera, or changing history.
    var launchGuideLesson: MotionLesson? {
        ProcessInfo.processInfo.arguments.first(where: { $0.hasPrefix("--motion-guide=") })
            .flatMap { MotionLesson(rawValue: String($0.dropFirst("--motion-guide=".count))) }
    }
    // Native camera verification opens preparation only: no countdown or history.
    var launchCameraCity: City? {
        guard let arg = ProcessInfo.processInfo.arguments.first(where: { $0.hasPrefix("--camera-review=") }) else { return nil }
        return City.all.first { $0.id == String(arg.dropFirst("--camera-review=".count)) }
    }
    var canStart: Bool { camera.running && interpreter.calibration != nil && interpreter.isTracking && interpreter.control.poseKnown }
    var canResume: Bool { engine.isRestBreak || engine.mode == .keyboard || canStart }
    var unlocked: Bool { archive.isUnlocked(city.id, order: City.all.map(\.id)) }
    var time: String { String(format: "%02d:%02d", Int(engine.elapsed)/60, Int(engine.elapsed)%60) }
    func choose(_ selected: City) {
        guard !engine.isActive else { return }
        cancelReady(); selectedActivity = .journey; city = selected
        if engine.state == .finished { engine = GameEngine() }
        trackingProfile = .upperBody
        trainingEquipment = ["giza", "london"].contains(selected.id) ? .optionalEquipment : .bodyweight
        configureInterpreter()
    }
    func chooseActivity(_ value: QuestActivity) {
        guard value.isAvailable else { return }
        guard !engine.isActive else { page = .game; return }
        cancelReady(); selectedActivity = value
        if engine.state == .finished { engine = GameEngine() }
        if value == .pickleball { trackingProfile = .upperBody }
        else if value == .flyingBird { trackingProfile = .head }
        else if trackingProfile == .head { trackingProfile = .upperBody }
        configureInterpreter()
    }
    func openBirdSetup() {
        guard !engine.isActive else { return }
        chooseActivity(.flyingBird); showBirdSetup = true
    }
    func launchBird(_ mode: InputMode) {
        guard !engine.isActive else { return }
        showBirdSetup = false; chooseActivity(.flyingBird)
        if mode == .camera { armCamera() } else { start(.keyboard) }
    }
    func retryBird(next: Bool = false) {
        guard engine.isFlyingBird, engine.state == .finished else { return }
        let mode = engine.mode
        let run = engine.flight
        birdLevel = next && run.completedLevel ? (run.level.next ?? run.level) : run.level
        birdDifficulty = run.difficulty; birdAvatar = run.avatar; birdCollection = run.collection
        chooseActivity(.flyingBird); launchBird(mode)
    }
    private func syncBirdViewport() {
        engine.setBirdViewport(width: scene.size.width, height: scene.size.height, compact: true)
    }
    func swing() {
        guard engine.mode == .keyboard, engine.isPickleball else { return }
        engine.apply(BodyControl(lane: engine.control.lane, swingCompleted: true))
    }
    func fly(to height: Double) {
        guard engine.mode == .keyboard, engine.isFlyingBird else { return }
        engine.apply(BodyControl(flightHeight: height))
    }
    func start(_ mode: InputMode) {
        guard selectedActivity.isAvailable else { return }
        guard !engine.isActive else { page = .game; return }
        guard mode == .keyboard || (canStart && (unlocked || selectedActivity != .journey)) else { page = .camera; return }
        ready.cancel(); lastCoachCue = ""
        camera.stopSharing()
        if mode == .keyboard { camera.stopCapture() }
        print("[Game] start mode=\(mode.rawValue) profile=\(trackingProfile.rawValue)")
        engine.start(mode: mode, intensity: intensity, cityID: city.id, trackingProfile: trackingProfile, activity: selectedActivity, pickleballStyle: .stationary, birdLevel: birdLevel, birdDifficulty: birdDifficulty, birdAvatar: birdAvatar, birdCollection: birdCollection, trainingEquipment: trainingEquipment, journeyStyle: .training, jogIntervals: jogIntervals, includeJumps: includeJumps); scene.setCity(city)
        syncBirdViewport(); scene.updateGame(engine)
        saved = false; lastEvent = 0; lastTapSide = nil; page = .game; lastTime = ProcessInfo.processInfo.systemUptime
        UIApplication.shared.isIdleTimerDisabled = true
    }
    func pause() { jogAudio.stop();
        cancelReady(); engine.pause()
        UIApplication.shared.isIdleTimerDisabled = camera.running || camera.connecting || camera.link.active
    }
    func resume() { guard canResume else { armCamera(); return }; if engine.mode == .camera && !camera.running && !camera.connecting { camera.connect() }; ready.cancel(); engine.resume(); page = .game; lastCoachCue = ""; UIApplication.shared.isIdleTimerDisabled = true }
    func leave() { jogAudio.stop(); cancelReady(); engine = GameEngine(); camera.stop(); page = .journey; UIApplication.shared.isIdleTimerDisabled = false }
    func recalibrate() { pause(); interpreter.reset() }
    func background() { pause(); camera.suspendForBackground(); PhoneCast.shared.stop() }
    func trainingAction() {
        if let move = engine.activeTrainingMove {
            engine.applyTrainingPreview(holding:move.isHold && engine.control.training?.holding != true,repetition:!move.isHold)
        }
    }
    func lane(_ value: Int) { engine.apply(BodyControl(lane: value)) }
    func duck() { let old = engine.control.ducking; engine.apply(BodyControl(lane: engine.control.lane, ducking: !old, squatCompleted: old)) }
    func step(_ left: Bool) {
        let now = ProcessInfo.processInfo.systemUptime
        guard lastTapSide != left, now-lastTapTime > 0.25 else { return }
        lastTapSide = left; lastTapTime = now; engine.apply(BodyControl(stepCompleted: true))
    }
    private func saveArchive() {
        nextSaveAttempt = ProcessInfo.processInfo.systemUptime + 5
        do {
            try FileManager.default.createDirectory(at: archiveURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try JSONEncoder().encode(archive).write(to: archiveURL, options: .atomic)
            archiveNeedsSaving = false; error = nil
        } catch { self.error = "本次记录未保存，正在重试：\(error.localizedDescription)" }
    }
    private func tick() {
        // Keep casting awake even when camera capture is stopped or a run ends.
        // Recompute from current intent so stopping a cast restores auto-lock.
        let keepAwake = foreground && (camera.running || camera.connecting || camera.link.active
            || PhoneCast.shared.link.active || PhoneCast.shared.externalCount > 0
            || engine.state == .playing || ready.armed)
        if UIApplication.shared.isIdleTimerDisabled != keepAwake { UIApplication.shared.isIdleTimerDisabled = keepAwake }
        #if DEBUG
        if CoachingReview.enabled { scene.updateGame(engine); return }
        #endif
        PhoneCast.shared.update(self)
        let now = ProcessInfo.processInfo.systemUptime; let dt = now-lastTime; lastTime = now
        if archiveNeedsSaving && now >= nextSaveAttempt { saveArchive() }
        if camera.running && now-lastPose > 0.65 && interpreter.isTracking { interpreter.invalidateTracking() }
        if engine.mode == .camera && now-lastPose > 0.65 { engine.loseTracking() }
        updateHandsFree(dt)
        guard engine.isActive else { jogAudio.stop(); return }
        syncBirdViewport()
        let briefOcclusion = engine.mode == .camera && engine.state == .playing &&
            (!interpreter.control.poseKnown || (engine.isFlyingBird && now-lastPose > 0.25))
        if !briefOcclusion { engine.tick(dt) }
        jogAudio.update(engine, music: jogAudioEnabled, metronome: metronomeEnabled, audible: voiceEnabled)
        scene.updateGame(engine); coach()
        if engine.eventSerial != lastEvent {
            lastEvent = engine.eventSerial
            if engine.lastSuccess {
                if voiceEnabled { QuestSound.shared.play(stage: engine.stage) }
                pickupHaptic.impactOccurred(intensity: 0.45)
            } else if engine.isFlyingBird {
                UINotificationFeedbackGenerator().notificationOccurred(.error)
            }
        }
        if engine.state == .finished, !saved, let summary = engine.summary {
            saved = true; ready.cancel(); voice.stop(); archive.append(summary); camera.stop(); UIApplication.shared.isIdleTimerDisabled = false
            archiveNeedsSaving = true; saveArchive()
        }
    }
}
