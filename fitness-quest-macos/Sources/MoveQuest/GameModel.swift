import AppKit
import Combine
import SpriteKit
import SwiftUI
import QuestCore
import QuestCapture

enum Screen: String { case journey, expedition, camera, journal }

@MainActor
final class GameModel: ObservableObject {
    @Published var engine = GameEngine()
    @Published var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
    @Published var screen = Screen.journey
    @Published var selectedCity = City.all[0]
    @Published var inputMode = InputMode.camera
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
    @Published var archive = QuestArchive()
    @Published var archiveError: String?
    @Published var showGuide = false
    @Published var soundEnabled = true
    @Published var showQuitConfirmation = false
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
            let direction = engine.pickleball.targetLane == -1 ? "向左" : engine.pickleball.targetLane == 1 ? "向右" : "保持中间"
            return engine.pickleball.isHitWindow ? "\(direction)，现在横向挥臂！" : "\(direction)接球，等球落地"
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
        cancelReady(); trackingProfile = value; interpreter.setProfile(value)
    }
    private var lastReadinessHint = ""
    private var cameraTrace = CameraSessionTrace()
    private var lastReadinessTime = 0.0
    @Published var ready = ReadyCountdown(gracePeriod: 0.35)
    private let voice = QuestVoice()
    private var lastSpokenCount: Int?
    private var lastCoachCue = ""
    var countdownTitle: String {
        if let seconds = ready.seconds { return "\(seconds) 秒后\(engine.isActive ? "继续" : "出发")" }
        return cameraFraming + " · 听倒数自动开始"
    }
    var cameraFraming: String {
        if activeProfile == .head { return "正对镜头，让脸部入镜" }
        if activeActivity != .journey { return activeProfile.readyHint }
        if recognition == .easy && selectedCity.id != "shanghai" { return "让双肩入镜，跟着示范轻轻动起来" }
        if let move = engine.activeTrainingMove { return move.visibilityHint }
        if journeyStyle == .training,
           let move = CityTrainingPlan(cityID: selectedCity.id).sets(stage: .approach, intensity: intensity, includeJumps: includeJumps).first?.move {
            return move.visibilityHint
        }
        switch selectedCity.id {
        case "istanbul": return "侧伸展只需双肩入镜，腿后侧拉伸需拍到髋和膝"
        case "shanghai": return "固定手机或相机，让上半身入镜；留出原地小步跑的空间"
        case "athens", "newyork": return "让肩、髋、膝和脚踝入镜；空间不足可选后置0.5×"
        default: return "让肩、髋和双臂入镜，器材与动作两侧留足空间"
        }
    }
    func armCamera() {
        guard selectedActivity != .journey || selectedUnlocked || engine.isActive else { return }
        screen = .camera; jogAudio.stop(); engine.pause(); interpreter.reset(); ready.arm(seconds: 3); lastSpokenCount = nil; lastReadinessTime = ProcessInfo.processInfo.systemUptime; lastReadinessHint = ""
        if !camera.running && !camera.connecting && !camera.phoneLink.active { camera.connect() }
        speak(cameraFraming + "。站稳后倒数三秒开始，不要为了入镜勉强伸展。")
    }
    func cancelReady() { ready.cancel(); lastSpokenCount = nil; voice.stop() }
    private func speak(_ text: String) { if soundEnabled { voice.say(text) } }
    private func updateHandsFree(_ dt: Double) {
        if engine.state == .trackingLost && screen == .expedition && !ready.armed { ready.arm(seconds: 3); speak("旅程暂停。回到画面后，会倒数三秒继续。") }
        guard ready.armed else { return }
        let readinessNow = ProcessInfo.processInfo.systemUptime
        if ready.seconds == nil && readinessNow-lastReadinessTime > 6 {
            let hint = camera.running ? interpreter.hint : camera.status
            if hint != lastReadinessHint || readinessNow-lastReadinessTime > 12 { speak(hint); lastReadinessHint = hint; lastReadinessTime = readinessNow }
        }
        let oldCount = ready.seconds
        if ready.advance(dt, ready: canStartCamera && NSApp.isActive && !showGuide && !showQuitConfirmation && (screen == .camera || screen == .expedition)) {
            lastSpokenCount = nil
            if engine.isActive { resume() } else { start(mode: .camera) }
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
            let lane = engine.pickleball.targetLane
            speak(engine.pickleball.isHitWindow ? "挥拍" : lane < 0 ? "左边，等球落地" : lane > 0 ? "右边，等球落地" : "中间，等球落地")
        } else { speak(engine.state == .resting ? cue : currentInstruction) }
    }
    let camera = CameraController()
    let scene = ExpeditionScene(size: CGSize(width: 1200, height: 760))
    private var timer: Timer?
    private var keyboardMonitor: Any?
    private var observers: [NSObjectProtocol] = []
    private var keys: Set<UInt16> = []
    private var lastTick = ProcessInfo.processInfo.systemUptime
    private var lastPoseTime = 0.0
    private var savedThisRun = false
    private var archiveNeedsSaving = false
    private var nextSaveAttempt = 0.0
    private var lastKeyboardStep: UInt16?
    private var lastStepTime = 0.0
    private var lastEvent = 0
    private var flightKeyboardHeight = 0.5
    private let archiveURL: URL
    let isUITest: Bool

    init() {
        isUITest = ProcessInfo.processInfo.arguments.contains("--ui-test") || ProcessInfo.processInfo.arguments.contains("--smoke-test")
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        archiveURL = base.appendingPathComponent(isUITest ? "MoveQuest-UITest" : "MoveQuest").appendingPathComponent("history.json")
        if let data = try? Data(contentsOf: archiveURL) {
            do { archive = try JSONDecoder().decode(QuestArchive.self, from: data) }
            catch {
                let backup = archiveURL.deletingLastPathComponent().appendingPathComponent("history-unreadable-\(Int(Date().timeIntervalSince1970)).json")
                do { try data.write(to: backup, options: .atomic); archiveError = "历史记录读取失败，原文件已备份。" }
                catch { archiveError = "历史记录无法读取，请检查存储权限。" }
            }
        }
        camera.onPose = { [weak self] frame in self?.receive(frame) }
        camera.onDisconnect = { [weak self] in
            guard let self else { return }
            self.interpreter.reset()
            if self.engine.mode == .camera { self.engine.loseTracking() }
        }
        #if DEBUG
        if CoachingReview.enabled {
            soundEnabled = false; engine = CoachingReview.engine(); screen = .expedition
            selectedCity = City.all.first(where: { $0.id == engine.cityID }) ?? City.all[0]
            scene.setCity(selectedCity); scene.updateGame(engine)
        }
        if ProcessInfo.processInfo.arguments.contains("--bird-setup") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in self?.openBirdSetup() }
        }
        if ProcessInfo.processInfo.arguments.contains("--smoke-test") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.runSmokeCheck() }
        }
        if isUITest && ProcessInfo.processInfo.arguments.contains("--export-city-openers") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
                self?.exportCoachingPreviews(stage: .approach)
                NSApp.terminate(nil)
            }
        }
        if isUITest && ProcessInfo.processInfo.arguments.contains("--export-city-release") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
                self?.exportCityReleasePreviews()
                NSApp.terminate(nil)
            }
        }
        if isUITest && ProcessInfo.processInfo.arguments.contains("--export-shanghai-jog") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
                self?.exportShanghaiJogPreviews()
                NSApp.terminate(nil)
            }
        }
        #endif
        scene.scaleMode = .resizeFill
        timer = Timer.scheduledTimer(withTimeInterval: 1.0 / 30, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
        keyboardMonitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .keyUp]) { [weak self] event in
            guard let self, NSApp.keyWindow != nil else { return event }
            return self.handleKey(event) ? nil : event
        }
        observers.append(NotificationCenter.default.addObserver(forName: NSApplication.didResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.pause() }
        })
    }

    var selectedUnlocked: Bool { archive.isUnlocked(selectedCity.id, order: City.all.map(\.id)) }
    func choose(_ city: City) {
        guard !engine.isActive else { return }
        cancelReady(); selectedActivity = .journey; selectedCity = city
        if engine.state == .finished { engine = GameEngine() }
        trackingProfile = .upperBody; interpreter.setProfile(.upperBody)
        trainingEquipment = ["giza", "london"].contains(city.id) ? .optionalEquipment : .bodyweight
    }
    func chooseActivity(_ value: QuestActivity) {
        guard value.isAvailable else { return }
        guard !engine.isActive else { screen = .expedition; return }
        cancelReady(); selectedActivity = value
        if engine.state == .finished { engine = GameEngine() }
        if value == .pickleball { trackingProfile = .upperBody; interpreter.setProfile(.upperBody) }
        else if value == .flyingBird { trackingProfile = .head; interpreter.setProfile(.head) }
        else if trackingProfile == .head { trackingProfile = .upperBody; interpreter.setProfile(.upperBody) }
    }
    func openBirdSetup() {
        guard !engine.isActive else { return }
        chooseActivity(.flyingBird); showBirdSetup = true
    }
    func launchBird(_ mode: InputMode) {
        guard !engine.isActive else { return }
        showBirdSetup = false; chooseActivity(.flyingBird)
        if mode == .camera { armCamera() } else { start(mode: .keyboard) }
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
        engine.setBirdViewport(width: scene.size.width, height: scene.size.height, compact: false)
    }
    func swing() {
        guard engine.mode == .keyboard, engine.isPickleball else { return }
        var input = keyboardControl(); input.swingCompleted = true; engine.apply(input)
    }
    func prepare() { if engine.isActive { pause() }; screen = .camera }
    var canStartCamera: Bool { camera.running && interpreter.calibration != nil && interpreter.isTracking && interpreter.control.poseKnown }
    var canResume: Bool { engine.isRestBreak || engine.mode == .keyboard || canStartCamera }
    var formattedTime: String { String(format: "%02d:%02d", Int(engine.elapsed) / 60, Int(engine.elapsed) % 60) }

    func start(mode: InputMode) {
        guard selectedActivity.isAvailable else { return }
        guard !engine.isActive else { screen = .expedition; return }
        if mode == .camera, selectedActivity == .journey, !selectedUnlocked { return }
        ready.cancel(); lastCoachCue = ""
        inputMode = mode; screen = .expedition; keys = []; lastKeyboardStep = nil; flightKeyboardHeight = 0.5
        if mode == .camera, !canStartCamera { screen = .camera; return }
        if mode == .keyboard { camera.disconnect() }
        engine.start(mode: mode, intensity: intensity, cityID: selectedCity.id, trackingProfile: trackingProfile, activity: selectedActivity, birdLevel: birdLevel, birdDifficulty: birdDifficulty, birdAvatar: birdAvatar, birdCollection: birdCollection, trainingEquipment: trainingEquipment, journeyStyle: .training, jogIntervals: jogIntervals, includeJumps: includeJumps)
        scene.setCity(selectedCity)
        syncBirdViewport(); scene.updateGame(engine)
        savedThisRun = false; lastEvent = 0; lastTick = ProcessInfo.processInfo.systemUptime
        if mode == .camera { engine.apply(interpreter.control) }
    }

    func pause() { jogAudio.stop(); cancelReady(); engine.pause(); keys = []; lastKeyboardStep = nil }
    func resume() {
        guard canResume else { armCamera(); return }
        if engine.mode == .camera && !camera.running && !camera.connecting && !camera.phoneLink.active { camera.connect() }
        ready.cancel(); lastCoachCue = ""; engine.resume(); keys = []; screen = .expedition
        if engine.mode == .camera { engine.apply(interpreter.control) }
    }
    func abandon() {
        jogAudio.stop(); cancelReady(); engine = GameEngine(); scene.updateGame(engine); keys = []; savedThisRun = false
        camera.disconnect(); screen = .journey
    }
    func navigate(_ target: Screen) { if target != .expedition { pause() }; screen = target }
    func recalibrate() { pause(); interpreter.reset() }

    private func receive(_ frame: PoseFrame) {
        let controls = interpreter.consume(frame, for: engine, difficulty: recognition)
        lastPoseTime = ProcessInfo.processInfo.systemUptime
        guard engine.mode == .camera else { return }
        if interpreter.isTracking {
            engine.apply(controls)
        } else {
            // Freeze on invalid tracking; the armed recovery countdown runs only with valid frames.
            engine.loseTracking()
        }
        cameraTrace.record(frame, interpreter: interpreter, engine: engine)
    }

    private func tick() {
        #if DEBUG
        if CoachingReview.enabled { scene.updateGame(engine); return }
        #endif
        let now = ProcessInfo.processInfo.systemUptime
        let dt = now - lastTick; lastTick = now
        if archiveNeedsSaving && now >= nextSaveAttempt { saveArchive() }
        if camera.running, now - lastPoseTime > 0.65, interpreter.isTracking {
            interpreter.invalidateTracking()
        }
        if engine.mode == .camera, now - lastPoseTime > 0.65 {
            interpreter.invalidateTracking(); engine.loseTracking()
        }
        updateHandsFree(dt)
        guard engine.isActive else { jogAudio.stop(); return }
        syncBirdViewport()
        if engine.state == .playing, engine.mode == .keyboard {
            updateKeyboard(dt)
        }
        let headUnavailable = engine.mode == .camera && engine.isFlyingBird && (!interpreter.control.poseKnown || now-lastPoseTime > 0.25)
        if !headUnavailable { engine.tick(dt) }
        coach()
        if engine.eventSerial != lastEvent {
            lastEvent = engine.eventSerial
            if soundEnabled, engine.lastSuccess { QuestSound.shared.play(stage: engine.stage) }
            else if engine.isFlyingBird { if soundEnabled { QuestSound.shared.collision() }; NSHapticFeedbackManager.defaultPerformer.perform(.levelChange, performanceTime: .now) }
        }
        jogAudio.update(engine, music: jogAudioEnabled, metronome: metronomeEnabled, audible: soundEnabled)
        scene.updateGame(engine)
        recordFinishedRun()
    }
    private func recordFinishedRun() {
        if engine.state == .finished, !savedThisRun, let summary = engine.summary {
            cancelReady(); savedThisRun = true; archive.append(summary); archiveNeedsSaving = true; saveArchive()
            camera.disconnect()
        }
    }

    private func handleKey(_ event: NSEvent) -> Bool {
        guard screen == .expedition, !showGuide, !showQuitConfirmation else { return false }
        if event.modifierFlags.contains(.command) || event.modifierFlags.contains(.control) || event.modifierFlags.contains(.option) { return false }
        let key = event.keyCode
        let down = event.type == .keyDown
        if key == 53, down, !event.isARepeat, engine.isActive {
            if engine.state == .paused || engine.state == .trackingLost { resume() } else { pause() }
            return true
        }
        guard engine.mode == .keyboard, engine.state == .playing else { return false }
        if engine.isFlyingBird {
            guard [UInt16(13),1,125,126,49].contains(key) else { return false }
            if key == 49 { if down { flightKeyboardHeight = 0.5 } }
            else if down { keys.insert(key) } else { keys.remove(key) }
            applyKeyboard(); return true
        }
        if key == 49, engine.isPickleball {
            if down && !event.isARepeat { swing() }
            return true
        }
        if let move = engine.activeTrainingMove {
            guard key == 49 else { return false }
            if move.isHold { engine.applyTrainingPreview(holding:down) }
            else if down && !event.isARepeat { engine.applyTrainingPreview(repetition:true) }
            return true
        }
        let allowed: Set<UInt16> = [0, 1, 2, 12, 14, 123, 124, 125]
        guard allowed.contains(key) else { return false }
        if down { keys.insert(key) } else { keys.remove(key) }
        if (key == 12 || key == 14), down, !event.isARepeat {
            let now = ProcessInfo.processInfo.systemUptime
            if lastKeyboardStep != key, now - lastStepTime > 0.18 {
                lastKeyboardStep = key; lastStepTime = now
                var input = keyboardControl(); input.stepCompleted = true; engine.apply(input)
            }
        }
        if (key == 1 || key == 125), !down {
            var input = keyboardControl(); input.squatCompleted = engine.control.ducking; engine.apply(input)
        }
        applyKeyboard(); return true
    }
    private func keyboardControl() -> BodyControl {
        if engine.isFlyingBird { return BodyControl(flightHeight: flightKeyboardHeight) }
        let left = keys.contains(0) || keys.contains(123)
        let right = keys.contains(2) || keys.contains(124)
        return BodyControl(lane: left == right ? 0 : (left ? -1 : 1), ducking: keys.contains(1) || keys.contains(125))
    }
    private func applyKeyboard() { engine.apply(keyboardControl()) }
    private func updateKeyboard(_ dt: Double) {
        if engine.isFlyingBird {
            let up = keys.contains(126) || keys.contains(13), down = keys.contains(125) || keys.contains(1)
            if up != down { flightKeyboardHeight = min(0.90, max(0.10, flightKeyboardHeight + (up ? 1 : -1) * min(dt, 0.2) * 0.42)) }
        }
        if engine.activeTrainingMove == nil { applyKeyboard() }
    }
    #if DEBUG
    private func runSmokeCheck() {
        var checks: [String] = []
        var failed: [String] = []
        func check(_ value: Bool, _ name: String) { if value { checks.append(name) } else { failed.append(name) } }
        soundEnabled = false
        let initialCount = archive.runs.count
        let initialExerciseIDs = Set(archive.exerciseRuns.map(\.id))
        check(isUITest, "isolated archive")
        for city in City.all {
            check(Art.image("\(city.id)-scene").size.width > 100, "\(city.id) scene packaged")
            check(Art.image("\(city.id)-card").size.width > 100, "\(city.id) card packaged")
            choose(city); start(mode: .keyboard)
            if city.id == "istanbul" {
                func key(_ code: UInt16, down: Bool) {
                    if let event = NSEvent.keyEvent(with: down ? .keyDown : .keyUp, location: .zero,
                        modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: 0,
                        context: nil, characters: "", charactersIgnoringModifiers: "", isARepeat: false, keyCode: code) { _ = handleKey(event) }
                }
                key(0, down: true); check(engine.control.lane == -1, "A moves left")
                key(0, down: false); check(engine.control.lane == 0, "release returns to center")
                for _ in 0..<20 { engine.tick(0.1) }
                key(1, down: true); check(engine.control.ducking, "S ducks")
                key(1, down: false); check(engine.squats == 0, "duck key cannot log squats in the collection stage")
                key(53, down: true); let elapsed = engine.elapsed; engine.tick(1)
                check(engine.state == .paused && engine.elapsed == elapsed, "Escape freezes progress")
                key(53, down: true); check(engine.state == .playing, "Escape resumes")
            }
            for _ in 0..<10000 {
                if engine.state == .finished { break }
                if engine.state == .resting { engine.continueAfterRest() }
                var control = BodyControl()
                switch engine.challenge {
                case .exercise(let move): control.training = TrainingSignal(move:move,holding:true,completed:true)
                case .lane(let l): control.lane = l
                case .duck: control.ducking = !engine.warmingUp && !engine.needsToStand
                case .steps: control.stepCompleted = !engine.warmingUp
                }
                control.squatCompleted = engine.control.ducking && !control.ducking
                engine.apply(control); engine.tick(0.1)
            }
            check(engine.state == .finished, "\(city.id) reaches result")
            recordFinishedRun(); recordFinishedRun()
        }
        check(archive.runs.count == min(100, initialCount + City.all.count), "one saved run per finish")
        do {
            let recovered = try JSONDecoder().decode(QuestArchive.self, from: Data(contentsOf: archiveURL))
            check(recovered.runs.first?.id == engine.runID, "archive reload matches final run")
            check(recovered.runs.prefix(City.all.count).allSatisfy { $0.mode == .keyboard }, "smoke runs remain keyboard only")
            check(Set(recovered.exerciseRuns.map(\.id)).isSubset(of: initialExerciseIDs), "no simulated fitness unlock")
        } catch { failed.append("archive round trip: \(error)") }
        choose(City.all[0]); start(mode:.keyboard)
        func advanceToMove(_ move: TrainingMove) {
            for _ in 0..<3000 {
                if engine.state == .resting { engine.continueAfterRest() }
                if !engine.warmingUp && engine.activeTrainingMove == move { return }
                if engine.isCoinRun { engine.apply(BodyControl(lane: engine.runner.nextLane)) }
                else { engine.applyTrainingPreview(holding: true, repetition: true) }
                engine.tick(0.1)
            }
            failed.append("Could not reach " + move.rawValue)
        }
        advanceToMove(.sideReach)
        func trainingKey(_ down: Bool, repeatKey: Bool = false) {
            if let event = NSEvent.keyEvent(with:down ? .keyDown : .keyUp,location:.zero,
                modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:0,
                context:nil,characters:" ",charactersIgnoringModifiers:" ",isARepeat:repeatKey,keyCode:49) { _ = handleKey(event) }
        }
        trainingKey(true)
        for _ in 0..<10 { updateKeyboard(0.1); engine.tick(0.1) }
        check(engine.trainingHold > 0.9, "space hold survives keyboard polling")
        trainingKey(false)
        let holdTime = engine.trainingHold
        for _ in 0..<10 { updateKeyboard(0.1); engine.tick(0.1) }
        check(engine.trainingHold == holdTime, "space release stops effective hold")
        advanceToMove(.shoulderCircles)
        let repeats = engine.trainingTotalRepetitions
        trainingKey(true); trainingKey(true,repeatKey:true); trainingKey(false)
        check(engine.trainingTotalRepetitions == repeats+1, "one space press counts once; key repeat is ignored")
        pause(); trainingKey(true)
        check(engine.trainingTotalRepetitions == repeats+1, "paused training ignores keyboard input")
        abandon()
        chooseActivity(.pickleball)
        check(activeActivity == .journey && engine.state == .ready, "retired pickleball entry stays unavailable")
        choose(City.all[1]); start(mode: .keyboard)
        let jogID = engine.runID
        choose(City.all[0]); chooseActivity(.flyingBird); start(mode: .keyboard)
        check(engine.runID == jogID && engine.isSlowJog, "active Shanghai jog cannot be replaced by another entry")
        abandon()
        check(!archiveNeedsSaving, "result persisted without pending retry")
        choose(City.all[0])
        check(engine.state == .ready && activeActivity == .journey, "new city clears previous result context")
        chooseActivity(.flyingBird); start(mode: .keyboard)
        check(engine.isFlyingBird && activeProfile == .head, "bird entry selects head-only profile")
        func birdKey(_ code: UInt16, down: Bool) {
            if let event = NSEvent.keyEvent(with: down ? .keyDown : .keyUp, location: .zero,
                modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: 0,
                context: nil, characters: "", charactersIgnoringModifiers: "", isARepeat: false, keyCode: code) { _ = handleKey(event) }
        }
        birdKey(126, down: true); updateKeyboard(0.2)
        check((engine.control.flightHeight ?? 0) > 0.5, "up arrow raises flight target")
        birdKey(126, down: false); let heldHeight = engine.control.flightHeight; updateKeyboard(0.2)
        check(engine.control.flightHeight == heldHeight, "release holds flight target")
        birdKey(125, down: true); updateKeyboard(0.2); updateKeyboard(0.2)
        check((engine.control.flightHeight ?? 1) < 0.5, "down arrow lowers flight target")
        birdKey(125, down: false); birdKey(49, down: true)
        check(engine.control.flightHeight == 0.5, "space centers flight target")
        birdKey(53, down: true); let flightTime = engine.flight.time; engine.tick(0.2)
        check(engine.state == .paused && engine.flight.time == flightTime, "escape freezes bird")
        birdKey(53, down: true)
        check(engine.state == .playing, "escape resumes bird")
        for _ in 0..<2000 {
            if engine.state == .finished { break }
            flightKeyboardHeight = engine.flight.nextHeight
            updateKeyboard(0.05); engine.tick(0.05); scene.updateGame(engine)
        }
        check(engine.state == .finished && engine.flight.passed == engine.flight.total, "bird model and scene finish selected campaign")
        recordFinishedRun(); recordFinishedRun()
        check(archive.runs.count == min(100, initialCount + City.all.count + 1) && archive.runs.first?.flightGates == engine.flight.total,
              "bird result records once with passed gates")
        check(archive.runs.first?.flightFoodCount == engine.flight.foodCount && engine.flight.foodCount > 0, "bird food persisted")
        retryBird(next: true)
        check(engine.flight.level == .athens && engine.flight.difficulty == .standard, "next city preserves difficulty")
        openBirdSetup(); check(!showBirdSetup, "active flight cannot open setup")
        abandon(); birdLevel = .giza; birdDifficulty = .challenge; birdAvatar = .owl; birdCollection = .coastal
        launchBird(.keyboard)
        check(engine.flight.level == .giza && engine.flight.avatar == .owl && engine.flight.collection == .coastal, "configuration reaches game engine")
        for _ in 0..<2000 {
            if engine.state == .finished { break }; engine.apply(BodyControl(flightHeight: 0.1));engine.tick(0.1)
        }
        check(engine.flight.failed && engine.state == .finished, "challenge collision opens failure result")
        let failedID = engine.runID
        retryBird()
        check(engine.runID != failedID && engine.flight.lostLives == 0 && engine.flight.level == .giza && engine.flight.avatar == .owl, "retry resets lives and retains choices")
        abandon(); birdLevel = .istanbul; birdDifficulty = .standard; birdAvatar = .cockatiel; birdCollection = .mixed
        chooseActivity(.pickleball)
        check(activeActivity == .flyingBird && activeProfile == .head, "retired entry preserves current bird profile")
        chooseActivity(.flyingBird); choose(City.all[0])
        check(activeActivity == .journey && activeProfile == .upperBody, "city restores upper-body profile after bird")
        chooseActivity(.flyingBird); start(mode: .keyboard); pause()
        let report: [String: Any] = ["passed": checks, "failed": failed, "cameraDevices": camera.devices.count,
                                   "cameraCaptureTested": false, "archive": archiveURL.path]
        if let data = try? JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: archiveURL.deletingLastPathComponent().appendingPathComponent("smoke-result.json"), options: .atomic)
        }
        scene.updateGame(engine); screen = .expedition
        exportBirdPreviews()
        exportCoachingPreviews()
        if ProcessInfo.processInfo.arguments.contains("--exit-after-smoke") { NSApp.terminate(nil) }
    }
    private func exportShanghaiJogPreviews() {
        let folder = archiveURL.deletingLastPathComponent().appendingPathComponent("shanghai-jog-0.7.4", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var records: [[String: Any]] = []
        for (label, size) in [("mac", CGSize(width: 1280, height: 720)),
                              ("phone", CGSize(width: 390, height: 844))] {
            var demo = GameEngine()
            demo.start(mode: .keyboard, intensity: .relaxed, cityID: "shanghai")
            while demo.warmingUp { demo.tick(1.0 / 30) }
            let preview = ExpeditionScene(size: size)
            preview.setCity(City.all.first { $0.id == "shanghai" }!)
            let view = SKView(frame: CGRect(origin: .zero, size: size))
            view.presentScene(preview)
            preview.isPaused = true
            for (take, target) in [0.0, 1.25, 4.6, 4.75].enumerated() {
                while demo.jogTotalSeconds + 0.00001 < target {
                    demo.tick(min(1.0 / 120, target - demo.jogTotalSeconds))
                }
                preview.updateGame(demo)
                if let texture = view.texture(from: preview) {
                    let bitmap = NSBitmapImageRep(cgImage: texture.cgImage())
                    try? bitmap.representation(using: .png, properties: [:])?.write(to: folder.appendingPathComponent("\(label)-frame-\(take).png"))
                }
                records.append(["size": label, "time": demo.jogTotalSeconds,
                                "frame": CoachPlayback.slowJog?.filename(at: demo.jogTotalSeconds) ?? "missing"])
            }
            demo.pause()
            let frame = CoachPlayback.slowJog?.filename(at: demo.jogTotalSeconds)
            for _ in 0..<300 { demo.tick(0.1) }
            records.append(["size": label, "pausedFrameUnchanged": frame == CoachPlayback.slowJog?.filename(at: demo.jogTotalSeconds)])
            if ProcessInfo.processInfo.arguments.contains("--export-jog-beat-video") {
                let frames = folder.appendingPathComponent(label + "-motion", isDirectory: true)
                try? FileManager.default.createDirectory(at: frames, withIntermediateDirectories: true)
                var motion = GameEngine()
                motion.start(mode: .keyboard, intensity: .relaxed, cityID: "shanghai")
                while motion.warmingUp { motion.tick(1.0 / 30) }
                for index in 0..<60 {
                    preview.updateGame(motion)
                    if let texture = view.texture(from: preview) {
                        let bitmap = NSBitmapImageRep(cgImage: texture.cgImage())
                        try? bitmap.representation(using: .png, properties: [:])?.write(to: frames.appendingPathComponent(String(format: "%04d.png", index)))
                    }
                    motion.tick(1.0 / 30)
                }
            }
        }
        try? JSONSerialization.data(withJSONObject: records, options: [.prettyPrinted, .sortedKeys]).write(to: folder.appendingPathComponent("scene-review.json"))
    }
    private func exportCityReleasePreviews() {
        let folder = archiveURL.deletingLastPathComponent().appendingPathComponent("city-release-0.7.0",isDirectory:true)
        try? FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        func save<V: View>(_ content: V, _ name: String) {
            let renderer = ImageRenderer(content:content); renderer.scale = 2
            if let cg = renderer.cgImage {
                let bitmap = NSBitmapImageRep(cgImage:cg)
                try? bitmap.representation(using:.png,properties:[:])?.write(to:folder.appendingPathComponent(name+".png"))
            }
        }
        var records: [[String:Any]] = []
        for city in City.all {
            save(CityWorkoutOptions(cityID:city.id,intervals:.constant(2),music:.constant(true),metronome:.constant(true),jumps:.constant(false),recognition:.constant(.easy))
                .frame(width:370).padding(8).background(Color.paper),city.id+"-setup-phone-width")
            for stage in (city.id == "shanghai" ? [QuestStage.approach] : QuestStage.allCases) {
                var demo = GameEngine()
                demo.start(mode:.keyboard,intensity:.relaxed,cityID:city.id)
                for _ in 0..<15000 {
                    if demo.stage == stage && !demo.warmingUp && demo.stageProgress >= 0.2 { break }
                    if demo.state == .resting { demo.continueAfterRest() }
                    if demo.isCoinRun { demo.apply(BodyControl(lane:demo.runner.nextLane)) }
                    else { demo.applyTrainingPreview(holding:true,repetition:true) }
                    demo.tick(0.1)
                }
                let prefix = city.id+"-stage-\(stage.rawValue+1)"
                let size = CGSize(width:1100,height:700)
                let preview = ExpeditionScene(size:size); preview.setCity(city)
                let view = SKView(frame:CGRect(origin:.zero,size:size)); view.presentScene(preview)
                for take in 0..<2 {
                    if take > 0 { for _ in 0..<4 { demo.tick(0.1) } }
                    preview.updateGame(demo)
                    if let texture = view.texture(from:preview) {
                        let bitmap = NSBitmapImageRep(cgImage:texture.cgImage())
                        try? bitmap.representation(using:.png,properties:[:])?.write(to:folder.appendingPathComponent(prefix+"-frame-\(take).png"))
                    }
                }
                if city.id == "istanbul" && stage == .approach {
                    let phoneSize = CGSize(width:390,height:844)
                    let phonePreview = ExpeditionScene(size:phoneSize); phonePreview.setCity(city)
                    let phoneView = SKView(frame:CGRect(origin:.zero,size:phoneSize)); phoneView.presentScene(phonePreview)
                    phonePreview.isPaused = true; phonePreview.updateGame(demo)
                    if let texture = phoneView.texture(from:phonePreview) {
                        let bitmap = NSBitmapImageRep(cgImage:texture.cgImage())
                        try? bitmap.representation(using:.png,properties:[:])?.write(to:folder.appendingPathComponent(prefix+"-phone.png"))
                    }
                }
                save(WorkoutCoachPanel(engine:demo,instruction:demo.activeTrainingMove?.instruction ?? demo.jogLabel,compact:true,showDemonstration:false,showGuide:{})
                    .frame(width:370).background(Color.paper),prefix+"-panel-phone")
                records.append(["city":city.id,"stage":stage.rawValue+1,"actualStage":demo.stage.rawValue+1,"move":demo.activeTrainingMove?.rawValue ?? (demo.isSlowJog ? "slowJog" : "coinRun"),"clip":demo.activeTrainingMove?.lesson.realVideoClip ?? "none","lessonTime":demo.lessonTime,"state":String(describing:demo.state)])
            }
        }
        try? JSONSerialization.data(withJSONObject:records,options:[.prettyPrinted,.sortedKeys]).write(to:folder.appendingPathComponent("scene-review.json"))
    }
    private func exportCoachingPreviews(stage: QuestStage = .generator) {
        let folder = archiveURL.deletingLastPathComponent().appendingPathComponent(stage == .approach ? "city-openers" : "coaching-previews",isDirectory:true)
        try? FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        for profile in [TrackingProfile.upperBody, .fullBody] {
        for city in City.all {
            var demo = GameEngine()
            demo.start(mode:.keyboard,intensity:.relaxed,cityID:city.id,trackingProfile:profile)
            for _ in 0..<15000 {
                if demo.stage == stage && !demo.warmingUp && demo.stageProgress >= 0.4 { break }
                if demo.state == .resting { demo.continueAfterRest() }
                demo.applyTrainingPreview(holding:true,repetition:true); demo.tick(0.1)
            }
            for _ in 0..<12 { demo.tick(0.1) }
            let previewID = city.id + "-" + profile.rawValue
            let size = CGSize(width:1100,height:700)
            let preview = ExpeditionScene(size:size); preview.setCity(city); preview.updateGame(demo)
            let view = SKView(frame:CGRect(origin:.zero,size:size));view.presentScene(preview)
            if let texture = view.texture(from:preview) {
                let bitmap = NSBitmapImageRep(cgImage:texture.cgImage())
                try? bitmap.representation(using:.png,properties:[:])?.write(to:folder.appendingPathComponent(previewID+"-scene.png"))
            }
            for compact in [false,true] {
                let panel = WorkoutCoachPanel(engine:demo,instruction:demo.activeTrainingMove?.instruction ?? "",compact:compact,showGuide:{})
                    .frame(width:compact ? 370 : 640).background(Color.paper)
                let render = ImageRenderer(content:panel); render.scale = 2
                if let cg = render.cgImage {
                    let bitmap = NSBitmapImageRep(cgImage:cg)
                    try? bitmap.representation(using:.png,properties:[:])?.write(to:folder.appendingPathComponent(previewID+(compact ? "-compact.png" : "-panel.png")))
                }
            }
        }
        }
    }
    private func exportBirdPreviews() {
        let folder = archiveURL.deletingLastPathComponent().appendingPathComponent("bird-previews", isDirectory:true)
        try? FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        func save(_ image: NSImage, _ name: String) {
            guard let tiff=image.tiffRepresentation,let bitmap=NSBitmapImageRep(data:tiff),let data=bitmap.representation(using:.png,properties:[:]) else { return }
            try? data.write(to:folder.appendingPathComponent(name+".png"))
        }
        for level in BirdLevel.allCases {
            for compact in [false,true] {
                let size = compact ? CGSize(width:390,height:430) : CGSize(width:1100,height:700)
                let preview = SKScene(size:size); preview.scaleMode = .resizeFill
                let node=BirdFlightScene();preview.addChild(node)
                var run=BirdFlight(level:level,difficulty:.standard,avatar:BirdAvatar.allCases[level.index%3],collection:level.index%2 == 0 ? .mixed : .coastal)
                run.setViewportAspect(BirdViewport(width:size.width,height:size.height,compact:compact).aspect)
                for _ in 0..<96 { run.advance(1/30,targetHeight:0.5) }
                node.draw(run,size:size,compactOverride:compact)
                let view=SKView(frame:CGRect(origin:.zero,size:size));view.presentScene(preview)
                if let texture=view.texture(from:preview) { save(NSImage(cgImage:texture.cgImage(),size:size),"\(level.rawValue)-\(compact ? "phone" : "mac")") }
                if level == .istanbul && !compact {
                    while run.foodCount == 0 { run.advance(1/120,targetHeight:0.5) }
                    node.draw(run,size:size,compactOverride:compact)
                    if let texture=view.texture(from:preview) { save(NSImage(cgImage:texture.cgImage(),size:size),"bite-contact") }
                    for _ in 0..<15 { run.advance(1/30,targetHeight:0.5) }
                    node.draw(run,size:size,compactOverride:compact)
                    if let texture=view.texture(from:preview) { save(NSImage(cgImage:texture.cgImage(),size:size),"sway-later") }
                }
            }
        }

    }
    #endif

    private func saveArchive() {
        nextSaveAttempt = ProcessInfo.processInfo.systemUptime + 5
        do {
            try FileManager.default.createDirectory(at: archiveURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            let encoder = JSONEncoder(); encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            try encoder.encode(archive).write(to: archiveURL, options: .atomic)
            archiveNeedsSaving = false; archiveError = nil
        } catch { archiveError = "本次记录尚未保存，正在重试：\(error.localizedDescription)" }
    }
}
