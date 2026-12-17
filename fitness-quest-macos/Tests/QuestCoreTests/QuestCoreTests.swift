import Foundation
import CoreGraphics
import QuestCore

final class QuestCoreTests {
    func frame(_ time: Double, x: Double = 0, drop: Double = 0, leftKnee: Double = 0, rightKnee: Double = 0, people: Int = 1) -> PoseFrame {
        var points: [Joint: BodyPoint] = [:]
        for (joint, px, py) in [(Joint.leftShoulder,0.40,0.78),(.rightShoulder,0.60,0.78),(.leftHip,0.44,0.52),(.rightHip,0.56,0.52),(.leftKnee,0.44,0.30),(.rightKnee,0.56,0.30),(.leftAnkle,0.44,0.10),(.rightAnkle,0.56,0.10)] {
            let lift = joint == .leftKnee ? leftKnee : (joint == .rightKnee ? rightKnee : 0)
            let bodyDrop = (joint == .leftAnkle || joint == .rightAnkle) ? 0 : ((joint == .leftKnee || joint == .rightKnee) ? drop * 0.5 : drop)
            points[joint] = BodyPoint(px + x, py - bodyDrop + lift)
        }
        return PoseFrame(points: points, timestamp: time, personCount: people)
    }
    func calibrated() -> PoseInterpreter {
        var p = PoseInterpreter()
        for i in 0...40 { _ = p.consume(frame(Double(i)/15)) }
        expectNotNil(p.calibration); return p
    }
    func testCalibrationNeedsContinuousSingleFullBody() {
        var p = PoseInterpreter()
        for i in 0...20 { _ = p.consume(frame(Double(i)/15)) }
        expectNil(p.calibration)
        _ = p.consume(frame(1.5, people: 2))
        expectEqual(p.calibrationProgress, 0)
        _ = p.consume(PoseFrame(points: [:], timestamp: 1.6, personCount: 0))
        expectFalse(p.isTracking)
        for i in 25...70 { _ = p.consume(frame(Double(i)/15)) }
        expectNotNil(p.calibration)
        p.reset(); expectNil(p.calibration)
    }
    func testStationaryAndTranslationDoNotCountSteps() {
        var p = calibrated(); var steps = 0
        for i in 41...150 { let c = p.consume(frame(Double(i)/15, x: i > 80 ? 0.13 : 0)); if c.stepCompleted { steps += 1 } }
        expectEqual(steps, 0); expectEqual(p.control.lane, 1)
        for i in 151...180 { _ = p.consume(frame(Double(i)/15, x: -0.14)) }
        expectEqual(p.control.lane, -1)
        for i in 181...210 { _ = p.consume(frame(Double(i)/15)) }
        expectEqual(p.control.lane, 0)
    }
    func testSquatCountsOnceOnlyAfterStanding() {
        var p = calibrated(); var count = 0
        for i in 41...65 {
            let c = p.consume(frame(Double(i)/15, drop: 0.085)); if c.squatCompleted { count += 1 }
        }
        expectTrue(p.control.ducking); expectEqual(count, 0)
        for i in 66...100 { let c = p.consume(frame(Double(i)/15)); if c.squatCompleted { count += 1 } }
        expectFalse(p.control.ducking); expectEqual(count, 1)
    }
    func testStepsRequireAlternationAndLanding() {
        var p = calibrated(); var count = 0
        for i in 41...70 { if p.consume(frame(Double(i)/15, leftKnee: 0.10)).stepCompleted { count += 1 } }
        expectEqual(count, 1)
        for i in 71...85 { _ = p.consume(frame(Double(i)/15)) }
        for i in 86...100 { if p.consume(frame(Double(i)/15, leftKnee: 0.10)).stepCompleted { count += 1 } }
        expectEqual(count, 1, "Repeated same knee must not count")
        for i in 101...115 { _ = p.consume(frame(Double(i)/15)) }
        for i in 116...140 { if p.consume(frame(Double(i)/15, rightKnee: 0.10)).stepCompleted { count += 1 } }
        expectEqual(count, 2)
    }
    func testTrackingLossClearsPendingSquatAndEvents() {
        var p = calibrated()
        for i in 41...65 { _ = p.consume(frame(Double(i)/15, drop: 0.085)) }
        p.invalidateTracking(); expectFalse(p.isTracking)
        let c = p.consume(frame(5)); expectFalse(c.squatCompleted); expectFalse(c.stepCompleted)
        expectFalse(p.consume(frame(4)).stepCompleted, "Out-of-order frame ignored")
    }
    func testCameraPriorityAndLiveSelection() {
        let devices = [CameraCandidate(id: "phone", kind: .continuity), CameraCandidate(id: "usb", kind: .localUSB), CameraCandidate(id: "builtin", kind: .builtIn)]
        expectEqual(CameraPolicy.preferred(devices, current: "phone", manual: false, active: false), "builtin")
        expectEqual(CameraPolicy.preferred(devices, current: "phone", manual: false, active: true), "phone")
        expectEqual(CameraPolicy.preferred(devices, current: "phone", manual: true, active: false), "phone")
        expectEqual(CameraPolicy.preferred(Array(devices.prefix(2)), current: "missing", manual: true, active: false), "usb")
        expectEqual(CameraPolicy.preferred([], current: "phone", manual: false, active: false), "")
    }
    func testPauseAndTrackingLossNeverAdvanceOrPenalize() {
        var engine = GameEngine(); engine.start(mode: .camera, intensity: .relaxed)
        for _ in 0..<30 { engine.tick(0.1) }
        let elapsed = engine.elapsed, progress = engine.gateProgress
        engine.loseTracking()
        for _ in 0..<100 { engine.tick(0.1) }
        expectEqual(engine.elapsed, elapsed); expectEqual(engine.gateProgress, progress); expectEqual(engine.attempts, 0)
        engine.resume(); expectTrue(engine.warmingUp)
        engine.pause(); engine.tick(999); expectEqual(engine.elapsed, elapsed)
    }
    func completedRun(mode: InputMode = .camera, journeyStyle: JourneyStyle = .training) -> GameEngine {
        var engine = GameEngine(); engine.start(mode: mode, intensity: .relaxed, cityID: "istanbul", trackingProfile: .upperBody, journeyStyle: journeyStyle)
        for _ in 0..<10000 {
            if engine.state == .finished { break }
            if engine.state == .resting { engine.continueAfterRest() }
            var c = BodyControl()
            switch engine.challenge {
            case .exercise(let move): c.training = TrainingSignal(move:move,holding:true,completed:true)
            case .lane(let l): c.lane = l
            case .duck: c.ducking = !engine.warmingUp && !engine.needsToStand
            case .steps: c.stepCompleted = !engine.warmingUp
            }
            c.squatCompleted = engine.control.ducking && !c.ducking
            engine.apply(c); engine.tick(0.1)
        }
        expectEqual(engine.state, .finished); return engine
    }
    func testFullJourneyAndStableSummary() throws {
        let e = completedRun()
        expectEqual(e.successes, e.attempts); expectGreaterThan(e.score, 0)
        expectTrue(e.trainingSeconds >= 20); expectTrue(e.trainingTotalRepetitions >= 6)
        expectEqual(e.summary?.id, e.summary?.id); expectEqual(e.summary?.cityID, "istanbul")
        var archive = QuestArchive(); archive.append(try unwrap(e.summary)); archive.append(try unwrap(e.summary))
        expectEqual(archive.runs.count, 1)
        expectTrue(archive.isUnlocked("athens", order: ["istanbul","athens","giza"]))
        expectTrue(archive.isUnlocked("giza", order: ["istanbul","athens","giza"]))
        let decoded = try JSONDecoder().decode(QuestArchive.self, from: JSONEncoder().encode(archive))
        expectEqual(decoded.runs, archive.runs)
    }
    func upperFrame(_ time: Double, x: Double = 0, left: Bool = false, right: Bool = false, arms: Bool = true) -> PoseFrame {
        var points: [Joint:BodyPoint] = [.leftShoulder:BodyPoint(0.35+x,0.65,confidence:0.35),.rightShoulder:BodyPoint(0.65+x,0.65,confidence:0.35)]
        if arms {
            points[.leftWrist] = BodyPoint(0.3+x,left ? 0.75 : 0.35)
            points[.rightWrist] = BodyPoint(0.7+x,right ? 0.75 : 0.35)
        }
        return PoseFrame(points:points,timestamp:time)
    }
    func testUpperBodyNeedsNoLegsOrHead() {
        var p = PoseInterpreter(profile:.upperBody)
        for i in 0...10 { _ = p.consume(upperFrame(Double(i)*0.1,arms:false)) }
        expectNotNil(p.calibration); expectTrue(p.isTracking)
        for i in 11...20 { _ = p.consume(upperFrame(Double(i)*0.1,x:0.09,arms:false)) }
        expectEqual(p.control.lane,1)
        for i in 21...30 { _ = p.consume(upperFrame(Double(i)*0.1,x:-0.09,arms:false)) }
        expectEqual(p.control.lane,-1)
        p.reset(); expectEqual(p.profile,.upperBody)
        var full = PoseInterpreter(profile:.fullBody)
        for i in 0...40 { _ = full.consume(upperFrame(Double(i)*0.1)) }
        expectNil(full.calibration)
    }
    func testCloseFramingAllowsLaneChangesWithoutLosingShoulders() {
        var interpreter = PoseInterpreter(profile: .upperBody)
        var time = 0.0
        func frame(_ shift: Double) -> PoseFrame {
            time += 0.1
            return PoseFrame(points: [.leftShoulder: BodyPoint(0.06+shift,0.6),
                                      .rightShoulder: BodyPoint(0.94+shift,0.6)], timestamp:time)
        }
        for _ in 0..<15 { _ = interpreter.consume(frame(0)) }
        expectNotNil(interpreter.calibration)
        for i in 0..<20 { _ = interpreter.consume(frame(i % 2 == 0 ? 0.003 : -0.003)) }
        expectEqual(interpreter.control.lane,0,"Small camera noise must not switch lanes")
        for _ in 0..<8 { _ = interpreter.consume(frame(0.035)) }
        expectEqual(interpreter.control.lane,1); expectTrue(interpreter.isTracking)
        for _ in 0..<8 { _ = interpreter.consume(frame(0)) }
        expectEqual(interpreter.control.lane,0)
        for _ in 0..<8 { _ = interpreter.consume(frame(-0.035)) }
        expectEqual(interpreter.control.lane,-1); expectTrue(interpreter.isTracking)
    }
    func testUpperArmEventsAndOcclusion() {
        var p = PoseInterpreter(profile:.upperBody); var time = 0.0
        var steps=0, lifts=0
        func feed(_ l: Bool=false,_ r: Bool=false,arms:Bool=true,count:Int=10) {
            for _ in 0..<count {
                time += 0.1
                let c=p.consume(upperFrame(time,left:l,right:r,arms:arms))
                if c.stepCompleted { steps += 1 }; if c.squatCompleted { lifts += 1 }
            }
        }
        feed(count:15); expectNotNil(p.calibration)
        feed(true,false); expectEqual(steps,1)
        feed(); feed(true,false); expectEqual(steps,1)
        feed(); feed(false,true); expectEqual(steps,2)
        feed(); feed(true,true); expectTrue(p.control.ducking); expectEqual(lifts,0)
        feed(); expectEqual(lifts,1)
        feed(true,true); feed(arms:false); expectTrue(p.isTracking); expectEqual(lifts,1)
        feed(); expectEqual(lifts,1,"Invisible arms never fabricate completed lift")
        _ = p.consume(PoseFrame(points:[:],timestamp:time+0.1,personCount:0)); expectFalse(p.isTracking)
    }
    func testUpperBodyCompletesRealInterpreterJourney() throws {
        var p = PoseInterpreter(profile:.upperBody); var e=GameEngine(); var time=0.0
        for _ in 0..<15 { time += 0.1; _ = p.consume(upperFrame(time)) }
        e.start(mode:.camera,intensity:.relaxed,trackingProfile:.upperBody)
        for i in 0..<20000 {
            if e.state == .finished { break }
            if e.state == .resting { e.continueAfterRest() }
            var x=0.0, l=false, r=false
            switch e.challenge {
            case .exercise: break
            case .lane(let lane): x=Double(lane)*0.09
            case .duck: l = !e.warmingUp && !e.needsToStand; r = l
            case .steps:
                let beat=i%24
                l = beat<7; r = beat>=12 && beat<19
            }
            time += 0.1
            p.setTraining(e.warmingUp ? nil : e.activeTrainingMove,context:e.trainingContext)
            let frame = e.activeTrainingMove.map { TrainingFrames.frame($0,time:time,beat:i) } ?? upperFrame(time,x:x,left:l,right:r)
            let controls=p.consume(frame)
            e.apply(controls);e.tick(0.1)
        }
        expectEqual(e.state,.finished); expectTrue(e.trainingSeconds >= 20);expectGreaterThan(e.trainingTotalRepetitions,5)
        expectEqual(e.successes,e.attempts)
        let summary=try unwrap(e.summary)
        expectEqual(summary.trackingProfile,.upperBody)
        let decoded=try JSONDecoder().decode(RunSummary.self,from:JSONEncoder().encode(summary))
        expectEqual(decoded.trackingProfile,.upperBody)
        var json=try JSONSerialization.jsonObject(with:JSONEncoder().encode(summary)) as! [String:Any]
        json.removeValue(forKey:"trackingProfile")
        let legacy=try JSONDecoder().decode(RunSummary.self,from:JSONSerialization.data(withJSONObject:json))
        expectNil(legacy.trackingProfile)
    }
    func testHandsFreeReadiness() {
        var ready = ReadyCountdown()
        expectFalse(ready.advance(1, ready:true), "Cannot start without tapping arm")
        ready.arm()
        for _ in 0..<100 { expectFalse(ready.advance(0.1,ready:false)) }
        expectTrue(ready.armed); expectNil(ready.seconds)
        for _ in 0..<20 { expectFalse(ready.advance(0.1,ready:true)) }
        expectFalse(ready.advance(0.1,ready:false)); expectEqual(ready.remaining,5)
        expectFalse(ready.advance(100,ready:true), "Suspension cannot skip countdown")
        ready.cancel(); expectFalse(ready.advance(0.1,ready:true))
        ready.arm(seconds:3)
        var starts = 0
        for _ in 0..<100 { if ready.advance(0.1,ready:true) { starts += 1 } }
        expectEqual(starts,1); expectFalse(ready.armed)
        var engine = GameEngine(); engine.start(mode:.camera,intensity:.relaxed)
        engine.loseTracking(); engine.pause(); expectEqual(engine.state,.paused)
        engine.resume(); expectEqual(engine.state,.playing)
    }
    // Reach breaks through normal play so these checks also exercise stage transitions.
    func engineAtRest(after stage: QuestStage = .approach) -> GameEngine {
        var engine = GameEngine()
        engine.start(mode: .camera, intensity: .relaxed, trackingProfile: .upperBody)
        for _ in 0..<10000 {
            if engine.state == .resting {
                if engine.stage == stage { return engine }
                engine.continueAfterRest()
            }
            var input = BodyControl()
            switch engine.challenge {
            case .exercise(let move): input.training = TrainingSignal(move:move,holding:true,completed:true)
            case .lane(let lane): input.lane = lane
            case .duck: input.ducking = !engine.warmingUp && !engine.needsToStand
            case .steps: input.stepCompleted = !engine.warmingUp
            }
            input.squatCompleted = engine.control.ducking && !input.ducking
            engine.apply(input)
            engine.tick(0.1)
        }
        expectEqual(engine.state, .resting, "Journey must reach the requested break")
        expectEqual(engine.stage, stage)
        return engine
    }
    func expectExerciseUnchanged(_ engine: GameEngine, from before: GameEngine,
                                 file: StaticString = #filePath, line: UInt = #line) {
        expectEqual(engine.elapsed, before.elapsed, "Exercise clock moved", file: file, line: line)
        expectEqual(engine.score, before.score, "Score changed", file: file, line: line)
        expectEqual(engine.steps, before.steps, file: file, line: line)
        expectEqual(engine.squats, before.squats, file: file, line: line)
        expectEqual(engine.generatorSteps, before.generatorSteps, file: file, line: line)
        expectEqual(engine.attempts, before.attempts, file: file, line: line)
        expectEqual(engine.successes, before.successes, file: file, line: line)
        expectEqual(engine.coins, before.coins, file: file, line: line)
        expectEqual(engine.runner.time, before.runner.time, file: file, line: line)
        expectEqual(engine.runner.visibleCoins, before.runner.visibleCoins, file: file, line: line)
        expectEqual(engine.eventSerial, before.eventSerial, file: file, line: line)
    }
    func testMissingShouldersDoNotStopRestCountdown() {
        var interpreter = PoseInterpreter(profile: .upperBody)
        for i in 0..<15 { _ = interpreter.consume(upperFrame(Double(i) * 0.1)) }
        expectTrue(interpreter.isTracking)
        var engine = engineAtRest()
        let before = engine
        for i in 0..<50 {
            _ = interpreter.consume(PoseFrame(points: [:], timestamp: 2 + Double(i) * 0.1, personCount: 0))
            if !interpreter.isTracking { engine.loseTracking() }
            engine.tick(0.1)
        }
        expectFalse(interpreter.isTracking)
        expectEqual(engine.state, .resting)
        expectTrue(engine.isRestBreak)
        expectTrue(abs(engine.restRemaining - (before.restRemaining - 5)) < 0.000001)
        expectExerciseUnchanged(engine, from: before)
    }
    func testRestIgnoresExerciseInputsInEveryStage() {
        for stage in [QuestStage.approach, .passage, .generator] {
            var engine = engineAtRest(after: stage)
            let before = engine
            for i in 0..<30 {
                engine.apply(BodyControl(lane: i % 3 - 1, ducking: i % 2 == 0,
                                         squatCompleted: true, stepCompleted: true))
                engine.tick(0.1)
            }
            expectEqual(engine.state, .resting)
            expectEqual(engine.stage, stage)
            expectTrue(engine.restRemaining < before.restRemaining)
            expectExerciseUnchanged(engine, from: before)
        }
    }
    func testTrackingReturnsBeforeRestExpires() {
        var engine = engineAtRest()
        engine.loseTracking()
        for _ in 0..<20 { engine.tick(0.1) }
        // A valid camera sample during rest must be remembered without counting its events.
        let before = engine
        engine.apply(BodyControl(squatCompleted: true, stepCompleted: true))
        expectExerciseUnchanged(engine, from: before)
        for _ in 0..<250 {
            if engine.state != .resting { break }
            engine.tick(0.1)
        }
        expectEqual(engine.stage, .passage)
        expectEqual(engine.state, .playing)
        expectFalse(engine.isRestBreak)
        expectExerciseUnchanged(engine, from: before)
        engine.tick(0.1)
        expectGreaterThan(engine.elapsed, before.elapsed)
    }
    func testTrackingAbsentAtRestExpiryFreezesNextStage() {
        var engine = engineAtRest()
        let before = engine
        engine.loseTracking()
        for _ in 0..<250 {
            if engine.state != .resting { break }
            engine.loseTracking()
            engine.tick(0.1)
        }
        expectEqual(engine.stage, .passage)
        expectEqual(engine.state, .trackingLost)
        expectFalse(engine.isRestBreak)
        let progress = engine.stageProgress
        for _ in 0..<100 { engine.tick(0.1) }
        expectEqual(engine.stageProgress, progress)
        expectExerciseUnchanged(engine, from: before)
        engine.apply(BodyControl())
        engine.resume()
        expectEqual(engine.state, .playing)
        expectEqual(engine.stage, .passage)
        engine.tick(0.1)
        expectGreaterThan(engine.elapsed, before.elapsed)
    }
    func testManualPauseFreezesRestAndResumesWithoutCamera() {
        // Camera loss can happen either before or after the user pauses the break.
        for lossBeforePause in [true, false] {
            var engine = engineAtRest()
            if lossBeforePause { engine.loseTracking() }
            engine.pause()
            engine.loseTracking()
            let before = engine
            for _ in 0..<300 { engine.tick(0.1); engine.loseTracking() }
            expectEqual(engine.state, .paused)
            expectTrue(engine.isRestBreak)
            expectEqual(engine.restRemaining, before.restRemaining)
            expectExerciseUnchanged(engine, from: before)
            engine.resume()
            expectEqual(engine.state, .resting)
            expectTrue(engine.isRestBreak)
            engine.tick(0.1)
            expectTrue(engine.restRemaining < before.restRemaining)
            expectExerciseUnchanged(engine, from: before)
        }
    }
    func testCameraReacquiredDuringPausedRestIsRemembered() {
        var engine = engineAtRest()
        engine.pause()
        engine.loseTracking()
        let before = engine
        engine.apply(BodyControl(squatCompleted: true, stepCompleted: true))
        for _ in 0..<250 { engine.tick(0.1) }
        expectEqual(engine.state, .paused)
        expectTrue(engine.isRestBreak)
        expectEqual(engine.restRemaining, before.restRemaining)
        expectExerciseUnchanged(engine, from: before)
        engine.resume()
        expectEqual(engine.state, .resting)
        expectTrue(engine.isRestBreak)
        // No further camera samples: the sample received while paused must be retained.
        for _ in 0..<250 {
            if engine.state != .resting { break }
            engine.tick(0.1)
        }
        expectEqual(engine.stage, .passage)
        expectEqual(engine.state, .playing)
        expectFalse(engine.isRestBreak)
        expectExerciseUnchanged(engine, from: before)
    }
    func testIstanbulStreet() {
        for viewport in [CGSize(width: 320, height: 568), CGSize(width: 390, height: 844),
                         CGSize(width: 1280, height: 720), CGSize(width: 3440, height: 1440)] {
            let street = IstanbulStreet(viewport: viewport)
            let far = street.point(lane: 0, depth: 0)
            let near = street.point(lane: 0, depth: 1)
            expectTrue(abs(far.y / viewport.height - (viewport.width < viewport.height ? 0.61 : 0.52)) < 0.001)
            expectTrue(abs(street.point(lane: -1, depth: 1).x / viewport.width - 0.235) < 0.001)
            expectTrue(abs(street.point(lane: 1, depth: 1).x / viewport.width - 0.765) < 0.001)
            expectTrue(abs(near.x - viewport.width / 2) < 0.01)
            expectTrue(abs(near.y - viewport.height * 0.20) < 0.01)
            var last = far, lastWidth: CGFloat = 0
            for step in 1...100 {
                let d = Double(step) / 100
                let p = street.point(lane: 0, depth: d)
                let left = street.point(lane: -1, depth: d), right = street.point(lane: 1, depth: d)
                expectTrue(p.x == last.x && p.y < last.y, "The center lane stays straight")
                expectTrue(left.x > 0 && right.x < viewport.width && left.x < p.x && p.x < right.x)
                expectTrue(left.y == p.y && right.y == p.y && right.x - left.x > lastWidth)
                last = p
                lastWidth = right.x - left.x
            }
        }
    }
    func testShanghaiPromenade() {
        for size in [CGSize(width: 390, height: 844), CGSize(width: 1280, height: 720)] {
            let scale = max(size.width / 1672, size.height / 941)
            let art = CGSize(width: 1672 * scale, height: 941 * scale)
            let jog = ShanghaiPromenade(viewport: size, scaledBackdrop: art)
            let x = size.width < size.height ? size.width * 0.40 : 460
            expectTrue(abs(jog.feet.x - x) < 0.01)
            expectTrue(abs(jog.feet.y / art.height - 53.0 / 720) < 0.0001)
            expectTrue(abs((jog.feet.x - jog.backdropCenter.x) / art.width + 0.5 - 460.0 / 1280) < 0.0001)
        }
    }
    func testCameraSteering() {
        for difficulty in [RecognitionDifficulty.easy, .hard] {
            for width in [0.15, 0.4, 0.6] {
                var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
                var engine = GameEngine(), time = 0.0
                func feed(_ offset: Double, single: Bool = false) {
                    time += 0.1
                    var points: [Joint: BodyPoint] = [.leftShoulder: BodyPoint(0.5 - width/2 + offset, 0.6)]
                    if !single { points[.rightShoulder] = BodyPoint(0.5 + width/2 + offset, 0.6) }
                    let frame = PoseFrame(points: points, timestamp: time)
                    let input = interpreter.consume(frame, for: engine, difficulty: difficulty)
                    if engine.isActive { engine.apply(input); engine.tick(0.1) }
                }
                for _ in 0..<15 { feed(0) }
                expectNotNil(interpreter.calibration)
                engine.start(mode: .camera, intensity: .relaxed, cityID: "istanbul", trackingProfile: .upperBody)
                for i in 0..<30 {
                    feed(i.isMultiple(of: 2) ? 0.006 : -0.006)
                    expectEqual(engine.control.lane, 0, "Stationary camera jitter cannot move the runner")
                }
                let shift = min(0.19 * width, difficulty == .easy ? 0.035 : 0.055)
                var reached = Set<Int>()
                for _ in 0..<650 {
                    guard engine.state == .playing && engine.isCoinRun else { break }
                    let target = engine.runner.nextLane
                    feed(Double(target) * shift, single: target == 1)
                    if abs(engine.runner.lanePosition - Double(target)) < 0.1 { reached.insert(target) }
                }
                expectEqual(reached, Set([-1, 0, 1]))
                expectEqual(engine.runner.collected, engine.runner.total, "Small shoulder movements must collect all items")
                expectEqual(engine.steps + engine.squats, 0)
            }
            var full = calibrated(), game = GameEngine()
            game.start(mode: .camera, intensity: .relaxed, trackingProfile: .fullBody)
            for (index, lane) in [-1, 0, 1, 0].enumerated() {
                for i in 0..<8 {
                    let pose = frame(2.7 + Double(index*8 + i) * 0.1, x: Double(lane) * 0.035)
                    game.apply(full.consume(pose, for: game, difficulty: difficulty))
                    game.tick(0.1)
                }
                expectEqual(game.control.lane, lane)
            }
        }
    }
    func testRunnerIgnoresExerciseEvents() {
        for mode in [InputMode.keyboard, .camera] {
            var engine = GameEngine()
            engine.start(mode: mode, intensity: .relaxed)
            for _ in 0..<25 {
                engine.apply(BodyControl(lane: -1, squatCompleted: true, stepCompleted: true))
                engine.tick(0.1)
            }
            expectTrue(engine.isCoinRun && engine.runner.lanePosition < -0.9)
            expectEqual(engine.squats, 0)
            expectEqual(engine.steps, 0)
        }
    }
    func testRunnerCollectsEachCoinExactlyOnce() {
        for intensity in [Intensity.relaxed, .standard] {
            var runner = CoinRun(intensity: intensity)
            var pickupEvents = 0
            for _ in 0..<10000 {
                if runner.finished { break }
                pickupEvents += runner.advance(1.0 / 60, lane: runner.nextLane)
            }
            expectTrue(runner.finished)
            expectEqual(runner.collected, runner.total)
            expectEqual(runner.resolved, runner.total)
            expectEqual(pickupEvents, runner.total)
            expectEqual(runner.missed, 0)
            expectTrue(runner.visibleCoins.isEmpty)
            let finishTime = runner.time
            for _ in 0..<120 { expectEqual(runner.advance(1.0 / 60, lane: 0), 0) }
            expectEqual(runner.collected, pickupEvents)
            expectEqual(runner.time, finishTime)
        }
    }
    func testWrongLaneMissesCoinsButStillCompletesStage() {
        var engine = GameEngine()
        engine.start(mode: .camera, intensity: .relaxed, journeyStyle: .classic)
        for _ in 0..<10000 {
            if engine.state != .playing { break }
            let wrongLane = engine.runner.nextLane == -1 ? 1 : -1
            engine.apply(BodyControl(lane: wrongLane))
            engine.tick(1.0 / 60)
        }
        expectEqual(engine.state, .resting)
        expectTrue(engine.runner.finished)
        expectEqual(engine.coins, 0)
        expectEqual(engine.score, 0)
        expectEqual(engine.successes, 0)
        expectEqual(engine.attempts, engine.runner.total)
        expectEqual(engine.runner.missed, engine.runner.total)
        engine.continueAfterRest()
        expectEqual(engine.stage, .passage)
        expectEqual(engine.state, .playing)
    }
    func testLaneChangeAtArrivalCannotTeleportToCoin() {
        var late = CoinRun()
        let arrival = late.arrival(0)
        // Stay in a wrong lane, then request the correct lane only 10ms before pickup.
        for _ in 0..<1000 {
            let remaining = arrival - 0.01 - late.time
            if remaining < 0.0000001 { break }
            late.advance(min(1.0 / 60, remaining), lane: 1)
        }
        var early = late
        expectTrue(late.lanePosition > 0.9)
        expectEqual(late.advance(0.02, lane: 0), 0)
        expectEqual(late.resolved, 1)
        expectEqual(late.missed, 1)
        expectTrue(late.lanePosition > 0.4, "Rendered player cannot jump to the requested lane")
        // The same change with sufficient lead time must collect the following coin.
        for _ in 0..<60 {
            if early.resolved >= 2 { break }
            early.advance(1.0 / 60, lane: 0)
        }
        expectEqual(early.resolved, 2)
        expectEqual(early.collected, 1)
    }
    func testVisibleCoinsApproachMonotonicallyAndDisappearAfterResolution() {
        var runner = CoinRun()
        var depths: [Int: Double] = [:]
        var disappeared: Set<Int> = []
        var previousVisible: Set<Int> = []
        for _ in 0..<10000 {
            let visible = runner.visibleCoins
            let ids = Set(visible.map { $0.id })
            expectEqual(ids.count, visible.count, "A coin must be drawn only once")
            disappeared.formUnion(previousVisible.subtracting(ids))
            expectTrue(ids.isDisjoint(with: disappeared), "Resolved coins must never reappear")
            for coin in visible {
                expectTrue(coin.progress >= 0 && coin.progress <= 1)
                if let previous = depths[coin.id] {
                    expectTrue(coin.progress >= previous, "Coins cannot move back toward the horizon")
                }
                depths[coin.id] = coin.progress
            }
            previousVisible = ids
            if runner.finished { break }
            runner.advance(1.0 / 30, lane: runner.nextLane)
        }
        expectTrue(runner.finished)
        expectEqual(depths.count, runner.total, "Every approaching coin must become visible")
        expectEqual(disappeared.count, runner.total)
        expectTrue(runner.visibleCoins.isEmpty)
    }
    func testRunnerSameInputAtThirtyAndSixtyHz() {
        func play(fps: Int, intensity: Intensity) -> CoinRun {
            var runner = CoinRun(intensity: intensity)
            for frame in 0..<(fps * 180) {
                if runner.finished { break }
                // A fixed recording: hold left, centre, right for three seconds each.
                let lane = [-1, 0, 1][(frame / (fps * 3)) % 3]
                runner.advance(1.0 / Double(fps), lane: lane)
            }
            return runner
        }
        for intensity in [Intensity.relaxed, .standard] {
            let thirty = play(fps: 30, intensity: intensity)
            let sixty = play(fps: 60, intensity: intensity)
            expectTrue(thirty.finished); expectTrue(sixty.finished)
            expectGreaterThan(thirty.collected, 0)
            expectGreaterThan(thirty.missed, 0)
            expectEqual(thirty.collected, sixty.collected)
            expectEqual(thirty.resolved, sixty.resolved)
            expectEqual(thirty.bestStreak, sixty.bestStreak)
            expectTrue(abs(thirty.time - sixty.time) < 0.000001)
        }
    }
    func testRunnerPauseTrackingLossAndResumeDoNotReplayPickups() {
        var engine = GameEngine()
        engine.start(mode: .camera, intensity: .relaxed, journeyStyle: .classic)
        for _ in 0..<1000 {
            if engine.coins >= 2 { break }
            engine.apply(BodyControl(lane: engine.runner.nextLane))
            engine.tick(1.0 / 60)
        }
        expectEqual(engine.coins, 2)
        for trackingLoss in [false, true] {
            let before = engine
            if trackingLoss { engine.loseTracking() } else { engine.pause() }
            expectEqual(engine.state, trackingLoss ? .trackingLost : .paused)
            expectFalse(engine.isRestBreak)
            for _ in 0..<300 { engine.tick(0.1) }
            expectExerciseUnchanged(engine, from: before)
            expectEqual(engine.stage, before.stage)
            expectEqual(engine.runner.resolved, before.runner.resolved)
            engine.apply(BodyControl(lane: engine.runner.nextLane))
            engine.resume()
            expectEqual(engine.state, .playing)
            expectExerciseUnchanged(engine, from: before)
            for _ in 0..<1000 {
                if engine.coins > before.coins { break }
                engine.apply(BodyControl(lane: engine.runner.nextLane))
                engine.tick(1.0 / 60)
            }
            expectEqual(engine.coins, before.coins + 1)
            expectEqual(engine.attempts, before.attempts + 1)
            expectEqual(engine.score, before.score + 10)
            expectEqual(engine.eventSerial, before.eventSerial + 1)
            expectGreaterThan(engine.runner.time, before.runner.time)
            expectEqual(engine.stage, before.stage)
        }
    }
    func testSummaryCoinsRoundTripAndLegacyArchiveMigration() throws {
        let engine = completedRun(journeyStyle: .classic)
        let summary = try unwrap(engine.summary)
        expectEqual(summary.coins, Optional(engine.coins))
        expectGreaterThan(engine.coins, 0)
        let encoded = try JSONEncoder().encode(summary)
        expectEqual(try JSONDecoder().decode(RunSummary.self, from: encoded), summary)
        var json = try JSONSerialization.jsonObject(with: encoded) as! [String: Any]
        json.removeValue(forKey: "coins")
        let legacyData = try JSONSerialization.data(withJSONObject: json)
        let legacy = try JSONDecoder().decode(RunSummary.self, from: legacyData)
        expectNil(legacy.coins)
        var expectedLegacy = summary
        expectedLegacy.coins = nil
        expectEqual(legacy, expectedLegacy, "Migration must preserve all existing summary fields")
        let archiveData = try JSONSerialization.data(withJSONObject: ["runs": [json]])
        let archive = try JSONDecoder().decode(QuestArchive.self, from: archiveData)
        expectEqual(archive.runs, [expectedLegacy])
        expectEqual(archive.exerciseRuns, [expectedLegacy])
        json["coins"] = 0
        let zero = try JSONDecoder().decode(RunSummary.self, from: JSONSerialization.data(withJSONObject: json))
        expectEqual(zero.coins, Optional(0), "Zero collected coins differs from an unknown legacy count")
    }
    func testAllCitiesOpenWithHistoryAndLegacyArchives() throws {
        let cities = ["istanbul", "athens", "giza", "london", "newyork"]
        var archive = QuestArchive()
        for city in cities { expectTrue(archive.isUnlocked(city, order: cities), "A fresh archive must allow \(city)") }
        expectFalse(archive.isUnlocked("unknown", order: cities))
        archive.append(try unwrap(completedRun(mode: .keyboard).summary))
        expectTrue(archive.exerciseRuns.isEmpty)
        let freshLegacy = try JSONDecoder().decode(QuestArchive.self, from: Data("{\"runs\":[]}".utf8))
        let partialLegacy = try JSONDecoder().decode(QuestArchive.self, from: Data("{\"runs\":[],\"collectedCities\":[\"istanbul\"]}".utf8))
        let restored = try JSONDecoder().decode(QuestArchive.self, from: JSONEncoder().encode(archive))
        expectTrue(freshLegacy.runs.isEmpty)
        expectTrue(partialLegacy.runs.isEmpty)
        let rewritten = String(decoding: try JSONEncoder().encode(partialLegacy), as: UTF8.self)
        expectFalse(rewritten.contains("collectedCities"), "Removed rewards must not be written back")
        expectEqual(restored.runs, archive.runs)
        for state in [archive, freshLegacy, partialLegacy, restored] {
            for city in cities { expectTrue(state.isUnlocked(city, order: cities), "Existing progress must not restrict \(city)") }
        }
    }
}

// Runs without XCTest so the same behavioral checks work with Command Line Tools.
private var failures = 0
private func failure(_ message: String, file: StaticString, line: UInt) {
    failures += 1; print("FAIL \(file):\(line) \(message)")
}
private func expectTrue(_ value: Bool, _ message: String = "Expected true", file: StaticString = #filePath, line: UInt = #line) { if !value { failure(message, file: file, line: line) } }
private func expectFalse(_ value: Bool, _ message: String = "Expected false", file: StaticString = #filePath, line: UInt = #line) { if value { failure(message, file: file, line: line) } }
private func expectEqual<T: Equatable>(_ a: T, _ b: T, _ message: String = "Values differ", file: StaticString = #filePath, line: UInt = #line) { if a != b { failure("\(message): \(a) != \(b)", file: file, line: line) } }
private func expectGreaterThan<T: Comparable>(_ a: T, _ b: T, file: StaticString = #filePath, line: UInt = #line) { if !(a > b) { failure("Expected greater than", file: file, line: line) } }
private func expectNil<T>(_ a: T?, file: StaticString = #filePath, line: UInt = #line) { if a != nil { failure("Expected nil", file: file, line: line) } }
private func expectNotNil<T>(_ a: T?, file: StaticString = #filePath, line: UInt = #line) { if a == nil { failure("Expected non-nil", file: file, line: line) } }
private enum CheckError: Error { case missingValue }
private func unwrap<T>(_ value: T?) throws -> T { guard let value else { throw CheckError.missingValue }; return value }
@main struct Checks {
    static func main() {
        let tests = QuestCoreTests()
        let cases: [(String, () throws -> Void)] = [
            ("missing shoulders do not stop rest", tests.testMissingShouldersDoNotStopRestCountdown),
            ("rest ignores exercise events in every stage", tests.testRestIgnoresExerciseInputsInEveryStage),
            ("tracking returns before rest expiry", tests.testTrackingReturnsBeforeRestExpires),
            ("tracking absent at expiry freezes next stage", tests.testTrackingAbsentAtRestExpiryFreezesNextStage),
            ("manual rest pause resumes without camera", tests.testManualPauseFreezesRestAndResumesWithoutCamera),
            ("camera reacquired during paused rest is remembered", tests.testCameraReacquiredDuringPausedRestIsRemembered),
            ("Istanbul restores straight lanes across aspect ratios", tests.testIstanbulStreet),
            ("Shanghai jog stays on the left promenade", tests.testShanghaiPromenade),
            ("Istanbul camera steering collects both sides with small shifts and missing wrists", tests.testCameraSteering),
            ("runner changes lanes without logging exercise gestures", tests.testRunnerIgnoresExerciseEvents),
            ("runner collects each coin exactly once", tests.testRunnerCollectsEachCoinExactlyOnce),
            ("wrong lane misses but still completes", tests.testWrongLaneMissesCoinsButStillCompletesStage),
            ("lane changes cannot teleport at pickup", tests.testLaneChangeAtArrivalCannotTeleportToCoin),
            ("visible coins approach and disappear", tests.testVisibleCoinsApproachMonotonicallyAndDisappearAfterResolution),
            ("runner 30 and 60 Hz consistency", tests.testRunnerSameInputAtThirtyAndSixtyHz),
            ("runner pause and tracking recovery never replay pickups", tests.testRunnerPauseTrackingLossAndResumeDoNotReplayPickups),
            ("summary coins and legacy archive migration", tests.testSummaryCoinsRoundTripAndLegacyArchiveMigration),
            ("upper body shoulders only / no head or legs",tests.testUpperBodyNeedsNoLegsOrHead),
            ("close framing lane changes retain both shoulders",tests.testCloseFramingAllowsLaneChangesWithoutLosingShoulders),
            ("upper arm alternation / hold / occlusion",tests.testUpperArmEventsAndOcclusion),
            ("upper body interpreter complete journey / archive migration",tests.testUpperBodyCompletesRealInterpreterJourney),
            ("hands-free arm / reset / cancel / resume", tests.testHandsFreeReadiness),
            ("continuous calibration", tests.testCalibrationNeedsContinuousSingleFullBody),
            ("no stationary false steps / lane hysteresis", tests.testStationaryAndTranslationDoNotCountSteps),
            ("one squat per complete cycle", tests.testSquatCountsOnceOnlyAfterStanding),
            ("alternating knee raises", tests.testStepsRequireAlternationAndLanding),
            ("tracking loss clears pending events", tests.testTrackingLossClearsPendingSquatAndEvents),
            ("local camera priority / manual choice", tests.testCameraPriorityAndLiveSelection),
            ("pause freezes clock and score", tests.testPauseAndTrackingLossNeverAdvanceOrPenalize),
            ("complete journey / persistent postcard collection", tests.testFullJourneyAndStableSummary),
            ("all cities open / postcard isolation / archive migration", tests.testAllCitiesOpenWithHistoryAndLegacyArchives)
        ]
        for (name, test) in cases {
            let before = failures
            do { try test() } catch { failures += 1; print("FAIL \(name): \(error)") }
            if failures == before { print("PASS \(name)") }
        }
        failures += PickleballChecks.run()
        failures += PickleballIntegrationChecks.run()
        failures += SwingChecks.run()
        failures += BirdChecks.run()
        failures += CloseFramingChecks.run()
        failures += CoachSourceChecks.run()
        failures += CoachingChecks.run() + TrainingChecks.run() + RecognitionToleranceChecks.run() + FullBodyChecks.run() + ClassicJourneyChecks.run()
        print("\(cases.count) journey groups plus pickleball and swing checks; \(failures) failures")
        if failures > 0 { exit(1) }
    }
}
