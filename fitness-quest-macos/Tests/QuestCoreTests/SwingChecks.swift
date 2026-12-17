import Foundation
import QuestCore

/// Parent registers `SwingChecks.run()` and adds the result to its failure count.
enum SwingChecks {
    private struct CheckFailure: Error, CustomStringConvertible {
        let description: String
    }
    private static func check(_ condition: Bool, _ message: String, line: UInt = #line) throws {
        if !condition { throw CheckFailure(description: "line \(line): \(message)") }
    }
    // Wrist X is in shoulder widths from the shoulder centre. No hips, knees or ankles.
    private static func frame(_ time: Double, left: Double? = nil, right: Double? = nil,
                              shift: Double = 0, width: Double = 0.3,
                              wristY: Double = 0.55, people: Int = 1) -> PoseFrame {
        var points: [Joint: BodyPoint] = [
            .leftShoulder: BodyPoint(0.5 + shift - width / 2, 0.65),
            .rightShoulder: BodyPoint(0.5 + shift + width / 2, 0.65)
        ]
        if let left { points[.leftWrist] = BodyPoint(0.5 + shift + left * width, wristY) }
        if let right { points[.rightWrist] = BodyPoint(0.5 + shift + right * width, wristY) }
        return PoseFrame(points: points, timestamp: time, personCount: people)
    }
    private static func armFrame(_ time: Double, leftUp: Bool = false,
                                 rightUp: Bool = false, arms: Bool = true) -> PoseFrame {
        var value = frame(time)
        if arms {
            value.points[.leftWrist] = BodyPoint(0.3, leftUp ? 0.75 : 0.35)
            value.points[.rightWrist] = BodyPoint(0.7, rightUp ? 0.75 : 0.35)
        }
        return value
    }
    static func run() -> Int {
        let cases: [(String, () throws -> Void)] = [
            ("swing either wrist and direction without legs", eitherWrist),
            ("swing rejects static and whole-body translation", translationAndStatic),
            ("swing rejects slow and vertical motion", slowAndVertical),
            ("swing requires chest-level wrist", chestRegion),
            ("swing cooldown and next deliberate stroke", cooldown),
            ("swing wrist occlusion cannot bridge a jump", wristOcclusion),
            ("swing tracking gap and multiple players break continuity", trackingGaps),
            ("swing rejects one-frame wrist relocation", discontinuity),
            ("swing never joins opposite wrists", wristIdentity),
            ("swing ignores duplicate and out-of-order frames", orderedFrames),
            ("swing 30 and 60 Hz recognize the same stroke", frameRates),
            ("phone fast stroke at 10 Hz is recognized once", fastPhoneStroke),
            ("phone calibration survives brief missing detections", phoneOcclusion),
            ("stationary framing needs no lateral lane margin", stationaryFraming),
            ("readiness brief gap freezes without stale start", countdownGrace),
            ("interpreter exposes swing pulses and known-state defaults", interpreterIntegration),
            ("occluded arms never confirm lowering", unknownArms),
            ("close framing stays playable when one shoulder leaves view", closeFraming),
            ("held raise counts once after debounce", heldRaise),
            ("released raise cannot fire after debounce", releasedRaise)
        ]
        var failures = 0
        for (name, body) in cases {
            do { try body(); print("PASS \(name)") }
            catch { failures += 1; print("FAIL \(name): \(error)") }
        }
        return failures
    }

    private static func fastPhoneStroke() throws {
        for fps in [10, 15, 20] {
            var recognizer = SwingRecognizer(), events = 0
            for i in 0...fps {
                let time = Double(i) / Double(fps)
                let x = -0.65 + 6.5 * min(time, 0.2)
                if recognizer.consume(frame(time, left: x)) { events += 1 }
            }
            try check(events == 1, "Fast visible sweep must count once at \(fps) Hz")
        }
    }
    private static func phoneOcclusion() throws {
        var p = PoseInterpreter(profile: .upperBody, requiresLateralRoom: false, occlusionGrace: 0.35)
        for i in 0...30 {
            let t = Double(i) * 0.1
            _ = p.consume(i % 5 == 4 ? PoseFrame(points: [:], timestamp: t, personCount: 0) : frame(t, left: -0.5))
        }
        try check(p.calibration != nil && p.isTracking, "Intermittent dropped detections must not prevent calibration")
        let gap = p.consume(PoseFrame(points: [:], timestamp: 3.1, personCount: 0))
        try check(p.isTracking && !gap.poseKnown && !gap.swingCompleted && !gap.stepCompleted, "Grace retains session but produces no pose or events")
        let recovered = p.consume(frame(3.2, left: 0.5))
        try check(recovered.poseKnown && !recovered.swingCompleted, "Wrist relocation across occlusion cannot score")
        _ = p.consume(PoseFrame(points: [:], timestamp: 3.6, personCount: 0))
        try check(!p.isTracking, "Sustained disappearance still pauses")
        _ = p.consume(frame(3.7))
        _ = p.consume(frame(3.8, people: 2))
        try check(!p.isTracking, "Multiple players invalidate immediately")
    }
    private static func stationaryFraming() throws {
        var p = PoseInterpreter(profile: .upperBody, requiresLateralRoom: false, occlusionGrace: 0.35)
        for i in 0..<15 { _ = p.consume(frame(Double(i) * 0.1, width: 0.972)) }
        try check(p.calibration != nil && p.isTracking, "Stationary phone play does not require space for side lanes")
        p.reset()
        for i in 15..<30 { _ = p.consume(frame(Double(i) * 0.1, width: 0.972)) }
        try check(p.calibration != nil, "Recalibration preserves stationary options")
    }
    private static func countdownGrace() throws {
        var countdown = ReadyCountdown(gracePeriod: 0.35)
        countdown.arm(seconds: 3)
        for _ in 0..<20 { _ = countdown.advance(0.1, ready: true) }
        let remaining = countdown.remaining
        for _ in 0..<3 { try check(!countdown.advance(0.1, ready: false), "Missing observations cannot start") }
        try check(countdown.remaining == remaining && countdown.seconds != nil, "Brief gap freezes the countdown instead of restarting")
        var starts = 0
        for _ in 0..<15 { if countdown.advance(0.1, ready: true) { starts += 1 } }
        try check(starts == 1, "Only fresh readiness completes countdown once")
        countdown.arm(seconds: 3)
        _ = countdown.advance(0.2, ready: true)
        for _ in 0..<4 { _ = countdown.advance(0.1, ready: false) }
        try check(countdown.remaining == 3 && countdown.seconds == nil, "Sustained gap resets countdown")
    }
    private static func eitherWrist() throws {
        for useLeft in [true, false] {
            for direction in [-1.0, 1.0] {
                var recognizer = SwingRecognizer(), count = 0
                for (i, x) in [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].enumerated() {
                    let value = x * direction
                    if recognizer.consume(frame(Double(i) * 0.1, left: useLeft ? value : nil,
                                                right: useLeft ? nil : value)) { count += 1 }
                }
                for i in 6..<20 {
                    if recognizer.consume(frame(Double(i) * 0.1, left: useLeft ? 0.5 * direction : nil,
                                                right: useLeft ? nil : 0.5 * direction)) { count += 1 }
                }
                try check(count == 1, "One horizontal stroke followed by holding must produce one pulse")
            }
        }
    }
    private static func translationAndStatic() throws {
        var recognizer = SwingRecognizer()
        for i in 0..<90 {
            let shift = i < 30 ? 0 : 0.08 * sin(Double(i) * 0.4)
            try check(!recognizer.consume(frame(Double(i) * 0.1, left: -0.4, right: 0.4, shift: shift)),
                      "Moving shoulders and wrists together is not a swing")
        }
    }
    private static func slowAndVertical() throws {
        var slow = SwingRecognizer(), vertical = SwingRecognizer()
        for i in 0..<20 {
            try check(!slow.consume(frame(Double(i) * 0.1, left: -0.5 + Double(i) * 0.04)),
                      "Slow repositioning is not a swing")
            try check(!vertical.consume(frame(Double(i) * 0.1, left: -0.4,
                                               wristY: 0.5 + 0.15 * sin(Double(i) * 0.4))),
                      "Raising an arm without horizontal movement is not a swing")
        }
    }
    private static func chestRegion() throws {
        for y in [0.2, 0.9] {
            var recognizer = SwingRecognizer()
            for (i, x) in [-0.5, -0.3, -0.1, 0.1].enumerated() {
                try check(!recognizer.consume(frame(Double(i) * 0.1, left: x, wristY: y)),
                          "Low or overhead wrist motion must not count as a chest swing")
            }
        }
    }
    private static func cooldown() throws {
        var recognizer = SwingRecognizer()
        var events: [Double] = []
        let samples: [(Double, Double)] = [(0, -0.5), (0.1, -0.3), (0.2, -0.1),
            (0.3, -0.3), (0.4, -0.5), (0.5, -0.5), (0.6, -0.5), (0.7, -0.5),
            (0.8, -0.3), (0.9, -0.1)]
        for (time, x) in samples {
            if recognizer.consume(frame(time, left: x)) { events.append(time) }
        }
        try check(events.count == 2, "Fast follow-through cannot score again; a later new stroke can")
        if events.count == 2 { try check(events[1] - events[0] >= 0.45, "Global cooldown is at least 0.45 seconds") }
    }
    private static func wristOcclusion() throws {
        for lowConfidence in [false, true] {
            var recognizer = SwingRecognizer()
            try check(!recognizer.consume(frame(0, left: -0.5)), "First wrist sample only anchors")
            try check(!recognizer.consume(frame(0.1, left: -0.3)), "Partial stroke does not yet count")
            var hidden = frame(0.2)
            if lowConfidence { hidden.points[.leftWrist] = BodyPoint(0.5, 0.55, confidence: 0.1) }
            try check(!recognizer.consume(hidden), "Missing or low-confidence wrist is unknown")
            for i in 3..<12 {
                try check(!recognizer.consume(frame(Double(i) * 0.1, left: 0.5)),
                          "Reappearing on the other side is not observed motion")
            }
            var count = 0
            for (i, x) in [0.3, 0.1, -0.1].enumerated() {
                if recognizer.consume(frame(1.2 + Double(i) * 0.1, left: x)) { count += 1 }
            }
            try check(count == 1, "A new visible stroke must work after occlusion")
        }
    }
    private static func trackingGaps() throws {
        for interruption in 0..<3 {
            var recognizer = SwingRecognizer()
            _ = recognizer.consume(frame(0, left: -0.5))
            _ = recognizer.consume(frame(0.1, left: -0.3))
            if interruption == 0 {
                _ = recognizer.consume(PoseFrame(points: [:], timestamp: 0.2, personCount: 0))
            } else if interruption == 1 {
                _ = recognizer.consume(frame(0.2, left: -0.1, people: 2))
            }
            let returnTime = interruption == 2 ? 1.0 : 0.3
            for i in 0..<8 {
                try check(!recognizer.consume(frame(returnTime + Double(i) * 0.1, left: 0.1)),
                          "Shoulder loss, another player, or a time gap must discard partial strokes")
            }
        }
    }
    private static func discontinuity() throws {
        var recognizer = SwingRecognizer()
        for (i, x) in [-0.5, -0.5, 0.4, 0.4, 0.4, 0.4].enumerated() {
            try check(!recognizer.consume(frame(Double(i) * 0.1, left: x)),
                      "One-frame relocation is not a continuous sweep")
        }
    }
    private static func wristIdentity() throws {
        var recognizer = SwingRecognizer()
        for i in 0..<20 {
            try check(!recognizer.consume(frame(Double(i) * 0.1, left: i % 2 == 0 ? -0.5 : nil,
                                                right: i % 2 == 0 ? nil : 0.5)),
                      "Alternating visible hands cannot be stitched into a single wrist trajectory")
        }
    }
    private static func orderedFrames() throws {
        var recognizer = SwingRecognizer()
        _ = recognizer.consume(frame(0, left: -0.5))
        _ = recognizer.consume(frame(0.1, left: -0.3))
        for time in [0.05, 0.1, Double.nan, Double.infinity] {
            try check(!recognizer.consume(frame(time, left: 0.5)), "Invalid timestamps cannot emit a swing")
        }
        try check(recognizer.consume(frame(0.2, left: -0.1)), "Ignored frames must not corrupt the valid trajectory")
        try check(!recognizer.consume(frame(0.2, left: -0.1)), "Duplicate event frame must not repeat its pulse")
    }
    private static func frameRates() throws {
        for fps in [30, 60] {
            var recognizer = SwingRecognizer(), count = 0
            for i in 0...fps {
                let time = Double(i) / Double(fps)
                let x = -0.5 + 2 * min(time, 0.5)
                if recognizer.consume(frame(time, left: x)) { count += 1 }
            }
            try check(count == 1, "Same continuous motion must yield one pulse at \(fps) Hz")
        }
    }
    private static func interpreterIntegration() throws {
        let defaults = BodyControl()
        try check(!defaults.swingCompleted && defaults.poseKnown && defaults.duckStateKnown,
                  "Existing keyboard/default controls remain compatible")
        var interpreter = PoseInterpreter(profile: .upperBody)
        for i in 0..<15 { _ = interpreter.consume(frame(Double(i) * 0.1, left: -0.5)) }
        try check(interpreter.calibration != nil, "Shoulder-only calibration must work")
        var swings = 0
        for (i, x) in [-0.5, -0.3, -0.1, 0.1].enumerated() {
            let time = 1.5 + Double(i) * 0.1
            let control = interpreter.consume(frame(time, left: x))
            if control.swingCompleted { swings += 1 }
            try check(control.poseKnown && !control.duckStateKnown, "One wrist is enough to swing, not to confirm both arms")
            let duplicate = interpreter.consume(frame(time, left: x))
            try check(!duplicate.swingCompleted && !duplicate.stepCompleted && !duplicate.squatCompleted,
                      "Duplicate frame must expose no events")
        }
        try check(swings == 1, "PoseInterpreter must forward the wrist swing pulse")
        let lost = interpreter.consume(PoseFrame(points: [:], timestamp: 2.0, personCount: 0))
        try check(!lost.poseKnown && !lost.duckStateKnown && !lost.swingCompleted, "Lost tracking is explicitly unknown")
        interpreter.reset()
        try check(interpreter.calibration == nil && interpreter.profile == .upperBody, "Reset retains profile")
    }
    private static func unknownArms() throws {
        var interpreter = PoseInterpreter(profile: .upperBody)
        for i in 0..<15 { _ = interpreter.consume(armFrame(Double(i) * 0.1)) }
        for i in 15..<25 { _ = interpreter.consume(armFrame(Double(i) * 0.1, leftUp: true, rightUp: true)) }
        try check(interpreter.control.ducking && interpreter.control.duckStateKnown, "Visible raised hands establish a known hold")
        let hidden = interpreter.consume(armFrame(2.5, arms: false))
        try check(hidden.poseKnown && !hidden.duckStateKnown && !hidden.ducking && !hidden.squatCompleted,
                  "Occlusion cannot prove that hands were lowered")
        let stale = interpreter.consume(armFrame(2.4))
        try check(!stale.duckStateKnown && !stale.squatCompleted, "Old visible frame cannot prove lowering after occlusion")
        for i in 26..<36 {
            let control = interpreter.consume(armFrame(Double(i) * 0.1))
            try check(!control.squatCompleted, "Unknown interval must cancel the pending complete-cycle event")
        }
        try check(interpreter.control.duckStateKnown && !interpreter.control.ducking,
                  "Fresh visible lowered arms restore known state")
    }
    private static func closeFraming() throws {
        var interpreter = PoseInterpreter(profile: .upperBody)
        for i in 0..<15 { _ = interpreter.consume(frame(Double(i) * 0.1, width: 0.972)) }
        try check(interpreter.calibration != nil && interpreter.isTracking, "Close framing must permit calibration without stepping back")
        for i in 15..<25 { _ = interpreter.consume(frame(Double(i) * 0.1, shift: 0.035, width: 0.972)) }
        try check(interpreter.control.lane == 1 && interpreter.isTracking, "Right lane works with the right shoulder outside frame")
        for i in 25..<35 { _ = interpreter.consume(frame(Double(i) * 0.1, width: 0.972)) }
        for i in 35..<45 { _ = interpreter.consume(frame(Double(i) * 0.1, shift: -0.035, width: 0.972)) }
        try check(interpreter.control.lane == -1 && interpreter.isTracking, "Left lane works with the left shoulder outside frame")
    }
    private static func heldRaise() throws {
        var interpreter = PoseInterpreter(profile: .upperBody), time = 0.0
        func feed(_ left: Bool, _ right: Bool, count: Int) -> Int {
            var steps = 0
            for _ in 0..<count {
                time += 0.1
                if interpreter.consume(armFrame(time, leftUp: left, rightUp: right)).stepCompleted { steps += 1 }
            }
            return steps
        }
        _ = feed(false, false, count: 15)
        try check(feed(true, false, count: 2) == 1, "Initial left raise counts")
        try check(feed(false, true, count: 2) == 0, "Right raise initially falls inside debounce")
        try check(feed(false, true, count: 10) == 1, "Held right raise counts exactly once when debounce expires")
        _ = feed(false, false, count: 5)
        try check(feed(true, false, count: 10) == 1, "Alternation continues after the deferred right event")
    }
    private static func releasedRaise() throws {
        var interpreter = PoseInterpreter(profile: .upperBody)
        for i in 0..<15 { _ = interpreter.consume(armFrame(Double(i) * 0.1)) }
        _ = interpreter.consume(armFrame(1.5, leftUp: true))
        try check(interpreter.consume(armFrame(1.6, leftUp: true)).stepCompleted, "Set up left event")
        _ = interpreter.consume(armFrame(1.7, rightUp: true))
        try check(!interpreter.consume(armFrame(1.8, rightUp: true)).stepCompleted, "Right is still debounced")
        for i in 19..<30 {
            try check(!interpreter.consume(armFrame(Double(i) * 0.1)).stepCompleted,
                      "A raise released before expiry must never fire later")
        }
    }
}
