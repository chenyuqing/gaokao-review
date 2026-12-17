import Foundation
import QuestCore

/// Parent test entrypoint: add `PickleballChecks.run()` to the aggregate failure count.
/// No @main so this file can coexist with QuestCoreChecks.
enum PickleballChecks {
    private struct CheckFailure: Error, CustomStringConvertible {
        let description: String
    }
    private static func check(_ condition: Bool, _ message: String,
                              line: UInt = #line) throws {
        if !condition { throw CheckFailure(description: "line \(line): \(message)") }
    }
    private static func advance(_ drill: inout PickleballDrill, to time: Double,
                                lane: Int, fps: Int = 60) {
        for _ in 0..<20000 {
            let remaining = time - drill.time
            if remaining <= 0 || drill.finished { return }
            drill.advance(delta: min(1.0 / Double(fps), remaining), lane: lane)
        }
    }

    static func run() -> Int {
        let cases: [(String, () throws -> Void)] = [
            ("pickleball bounce opens a finite hit window", bounceWindow),
            ("pickleball early swing is never queued", earlySwing),
            ("pickleball one hit and return per ball", singleHitAndReturn),
            ("pickleball lane interpolation prevents teleport", laneCollision),
            ("pickleball misses finish all twelve balls", allMisses),
            ("pickleball streak resets on a missed ball", streakAfterMiss),
            ("pickleball pause preserves shot and clock", pausedDrill),
            ("pickleball 30 and 60 Hz agree", frameRates),
            ("pickleball invalid deltas and finished round are inert", clockGuards),
            ("pickleball new round resets independently", independentRounds)
            ,("phone stationary shots ignore side lanes but require timely swings", stationaryShots)
            ,("swing feedback distinguishes early late and wrong lane", swingFeedback)
        ]
        var failures = 0
        for (name, body) in cases {
            do { try body(); print("PASS \(name)") }
            catch { failures += 1; print("FAIL \(name): \(error)") }
        }
        return failures
    }
    private static func stationaryShots() throws {
        var drill = PickleballDrill(intensity: .relaxed, style: .stationary)
        for _ in 0..<4000 {
            if drill.finished { break }
            try check(drill.targetLane == 0 && drill.lanePosition == 0, "Every phone shot stays in front of the player")
            if drill.isHitWindow { _ = drill.swing(lane: drill.ballNumber % 2 == 0 ? -1 : 1) }
            drill.advance(delta: 0.1, lane: 1)
        }
        try check(drill.finished && drill.hits == 12, "Stationary player can return every ball")
        var untouched = PickleballDrill(intensity: .relaxed, style: .stationary)
        advance(&untouched, to: untouched.duration, lane: 0)
        try check(untouched.hits == 0 && untouched.resolved == 12, "Standing alone never awards a hit")
    }
    private static func swingFeedback() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        try check(!drill.swing(lane: 0) && drill.lastSwingResult == .early && drill.swingSerial == 1,
                  "Early gesture is visible without scoring")
        advance(&drill, to: 2.4, lane: 1)
        try check(!drill.swing(lane: 1) && drill.lastSwingResult == .wrongLane, "Wrong lane explains rejection")
        advance(&drill, to: 3.0, lane: 1)
        try check(!drill.swing(lane: 1) && drill.lastSwingResult == .late, "Late gesture explains rejection")
        try check(drill.hits == 0 && drill.swingSerial == 3, "All three attempts animate without awarding hits")
    }

    private static func bounceWindow() throws {
        for intensity in [Intensity.relaxed, .standard] {
            var drill = PickleballDrill(intensity: intensity)
            advance(&drill, to: drill.arrivalTime * 0.61, lane: 0)
            try check(!drill.isHitWindow && !drill.swing(lane: 0), "No hit before the visible bounce")
            advance(&drill, to: drill.arrivalTime * 0.63, lane: 0)
            try check(drill.isHitWindow && drill.swing(lane: 0), "Post-bounce swing should hit")
            var late = PickleballDrill(intensity: intensity)
            advance(&late, to: late.arrivalTime * 0.98, lane: 0)
            try check(!late.isHitWindow && !late.swing(lane: 0), "Window must close before arrival")
            try check(late.resolved == 1 && late.hits == 0 && !late.lastHit, "Deadline must resolve exactly one miss")
        }
    }
    private static func earlySwing() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        advance(&drill, to: 0.9, lane: 0)
        try check(!drill.swing(lane: 0), "Early pulse must be rejected")
        // Holding the physical button produces no further pulses.
        advance(&drill, to: 2.4, lane: 0)
        try check(drill.isHitWindow && drill.hits == 0 && drill.eventSerial == 0, "Early pulse must not fire later")
        advance(&drill, to: 3.1, lane: 0)
        try check(drill.hits == 0 && drill.resolved == 1 && drill.eventSerial == 1, "No swing means one miss")
    }
    private static func singleHitAndReturn() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        advance(&drill, to: 2.4, lane: 0)
        try check(drill.swing(lane: 0), "Expected first hit")
        try check(!drill.isBallVisible && drill.returnProgress == 0, "Hit replaces inbound ball with return")
        for _ in 0..<20 { try check(!drill.swing(lane: 0), "Repeated pulses cannot rescore this ball") }
        var previousReturn = 0.0
        while drill.time < 3.5 {
            let event = drill.advance(delta: 1.0 / 60, lane: 0)
            try check(event.misses == 0, "Hit ball cannot also miss at deadline")
            try check(drill.ballNumber == 1 && !drill.isBallVisible, "No next serve during return")
            guard let returning = drill.returnProgress else { throw CheckFailure(description: "Return disappeared during gap") }
            try check(returning >= previousReturn && returning <= 1, "Return must move monotonically")
            previousReturn = returning
        }
        try check(drill.hits == 1 && drill.resolved == 1 && drill.eventSerial == 1, "Exactly one scoring event")
        advance(&drill, to: 3.7, lane: -1)
        try check(drill.ballNumber == 2 && drill.isBallVisible && drill.returnProgress == nil, "Next serve replaces return after gap")
    }
    private static func laneCollision() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        advance(&drill, to: 2.4, lane: 1)
        try check(drill.lanePosition > 0.9, "Player must be visibly in right lane")
        try check(!drill.swing(lane: 1), "Wrong lane cannot hit centre ball")
        try check(!drill.swing(lane: 0), "Changing requested lane cannot teleport player")
        drill.advance(delta: 1.0 / 60, lane: 0)
        try check(drill.lanePosition > 0.5 && !drill.swing(lane: 0), "One frame is insufficient to cross the court")
        advance(&drill, to: 2.7, lane: 0)
        try check(abs(drill.lanePosition) < 0.5 && drill.swing(lane: 0), "Moving into range before deadline permits hit")
    }
    private static func allMisses() throws {
        for intensity in [Intensity.relaxed, .standard] {
            var drill = PickleballDrill(intensity: intensity)
            var reportedMisses = 0
            for _ in 0..<10000 {
                if drill.finished { break }
                reportedMisses += drill.advance(delta: 1.0 / 60, lane: 0).misses
            }
            try check(drill.finished && drill.resolved == 12, "Misses must not block round completion")
            try check(drill.hits == 0 && reportedMisses == 12 && drill.eventSerial == 12, "Each missed ball emits one event")
            try check(drill.progress == 1 && !drill.isBallVisible && drill.returnProgress == nil, "Completed round has no live ball")
        }
    }
    private static func streakAfterMiss() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        advance(&drill, to: 2.4, lane: 0)
        try check(drill.swing(lane: 0), "First ball hits")
        advance(&drill, to: 6.0, lane: -1)
        try check(drill.swing(lane: -1), "Second ball hits")
        try check(drill.streak == 2 && drill.bestStreak == 2, "Consecutive hits build streak")
        advance(&drill, to: 10.2, lane: 1)
        try check(drill.resolved == 3 && drill.streak == 0 && drill.bestStreak == 2, "Miss resets only current streak")
        advance(&drill, to: 13.2, lane: 0)
        try check(drill.swing(lane: 0) && drill.streak == 1 && drill.bestStreak == 2, "Next hit starts a new streak")
    }
    private static func pausedDrill() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        advance(&drill, to: 2.4, lane: 0)
        try check(drill.swing(lane: 0), "Set up a return in flight")
        let before = drill
        // Parent skips advancing while paused, but reads these properties every render.
        for _ in 0..<300 {
            try check(drill.time == before.time && drill.returnProgress == before.returnProgress &&
                      drill.lanePosition == before.lanePosition && drill.eventSerial == before.eventSerial,
                      "Rendering paused state must not move or repeat events")
        }
        drill.advance(delta: 1.0 / 60, lane: 0)
        try check(drill.time > before.time && drill.hits == 1 && drill.eventSerial == 1,
                  "Resuming progresses the same return without another hit")
    }
    private static func play(fps: Int, intensity: Intensity) -> (PickleballDrill, Int, Int) {
        var drill = PickleballDrill(intensity: intensity)
        var hitEvents = 0, missEvents = 0
        for _ in 0..<(fps * 60) {
            if drill.finished { break }
            let lane = drill.targetLane
            // Deliberately skip every third ball; swing well after bounce on others.
            if drill.ballNumber % 3 != 0 && drill.ballProgress >= 0.8 && drill.swing(lane: lane) { hitEvents += 1 }
            missEvents += drill.advance(delta: 1.0 / Double(fps), lane: lane).misses
        }
        return (drill, hitEvents, missEvents)
    }
    private static func frameRates() throws {
        for intensity in [Intensity.relaxed, .standard] {
            let (thirty, hits30, misses30) = play(fps: 30, intensity: intensity)
            let (sixty, hits60, misses60) = play(fps: 60, intensity: intensity)
            try check(thirty.finished && sixty.finished, "Both frame rates finish")
            try check(hits30 == 8 && hits60 == 8 && misses30 == 4 && misses60 == 4, "Same actions produce eight hits and four misses")
            try check(thirty.hits == sixty.hits && thirty.resolved == sixty.resolved &&
                      thirty.bestStreak == sixty.bestStreak && thirty.eventSerial == sixty.eventSerial,
                      "Scores and streaks must agree across frame rates")
            try check(abs(thirty.time - sixty.time) < 1e-8, "Final simulation times agree")
        }
    }
    private static func clockGuards() throws {
        var drill = PickleballDrill(intensity: .relaxed)
        for delta in [0.0, -1, Double.nan, Double.infinity] {
            try check(drill.advance(delta: delta, lane: 1).misses == 0, "Invalid delta emits no event")
        }
        try check(drill.time == 0 && drill.lanePosition == 0, "Invalid deltas cannot move player or ball")
        drill.advance(delta: 100, lane: 0)
        try check(drill.time <= 0.2 && drill.resolved == 0, "Suspension cannot skip a ball")
        advance(&drill, to: drill.duration, lane: 0)
        let before = drill
        for _ in 0..<30 {
            try check(drill.advance(delta: 0.1, lane: 1).misses == 0 && !drill.swing(lane: 0), "Finished drill emits no events")
        }
        try check(drill.time == before.time && drill.eventSerial == before.eventSerial && drill.hits == 0,
                  "Finished round remains frozen")
    }
    private static func independentRounds() throws {
        var first = PickleballDrill(intensity: .standard)
        advance(&first, to: 2.1, lane: 0)
        try check(first.swing(lane: 0), "First round should record a hit")
        let second = PickleballDrill(intensity: .standard)
        try check(second.time == 0 && second.hits == 0 && second.resolved == 0 && second.eventSerial == 0 &&
                  second.streak == 0 && second.bestStreak == 0 && second.lanePosition == 0 && second.returnProgress == nil,
                  "New round must not inherit previous round state")
        try check(first.hits == 1 && second.total == 12, "Rounds are independent values")
    }
}
