import Foundation
import QuestCore

enum PickleballIntegrationChecks {
    static func run() -> Int {
        var failures = 0
        func check(_ condition: Bool, _ name: String) {
            if condition { print("PASS \(name)") } else { failures += 1; print("FAIL \(name)") }
        }
        for mode in [InputMode.camera, .keyboard] {
            var game = GameEngine()
            game.start(mode: mode, intensity: .relaxed, trackingProfile: .upperBody, activity: .pickleball)
            check(game.isPickleball && !game.isCoinRun, "pickleball activity routes independently: \(mode)")
            game.apply(BodyControl(swingCompleted: true)); game.tick(0.1)
            check(game.score == 0, "warmup swing cannot score")
            var rests = 0
            var testedPause = false
            for _ in 0..<12000 {
                if game.state == .finished { break }
                if game.state == .resting {
                    rests += 1; game.loseTracking()
                    let before = game.restRemaining
                    game.tick(0.1)
                    check(game.restRemaining < before && game.state == .resting, "round \(rests) rest ignores missing shoulders")
                    game.pause(); let paused = game.restRemaining; game.tick(0.1)
                    check(game.restRemaining == paused, "manual rest pause freezes clock")
                    game.resume()
                    for _ in 0..<210 { game.tick(0.1) }
                    if mode == .camera {
                        check(game.state == .trackingLost, "next round waits for tracking after rest")
                        game.apply(BodyControl()); game.resume()
                    }
                    continue
                }
                let lane = game.pickleball.targetLane
                if !testedPause && game.pickleball.isHitWindow {
                    let clock = game.pickleball.time
                    let score = game.score
                    game.pause(); game.tick(0.2); game.apply(BodyControl(lane: lane, swingCompleted: true))
                    check(game.pickleball.time == clock && game.score == score, "paused swing cannot hit or advance")
                    game.resume()
                    for _ in 0..<26 { game.tick(0.1) }
                    check(game.pickleball.time <= clock + 0.11, "resume preserves current ball without replay")
                    testedPause = true
                }
                game.apply(BodyControl(lane: lane, swingCompleted: game.pickleball.isHitWindow))
                game.tick(1.0 / 30)
            }
            check(game.state == .finished && rests == 2 && game.pickleballRound == 2, "all three rounds complete: \(mode)")
            check(game.pickleballHits == 36 && game.attempts == 36 && game.successes == 36, "36 hits each count once: \(mode)")
            check(game.score > 3600 && game.totalProgress == 1, "pickleball combo score and complete progress")
            guard let summary = game.summary else { check(false, "pickleball summary exists"); continue }
            check(summary.activity == .pickleball && summary.returns == 36 && summary.coins == nil, "summary records returns independently of coins")
            var archive = QuestArchive(); archive.append(summary); archive.append(summary)
            check(archive.runs.count == 1, "pickleball result never unlocks a city or saves twice")
            do {
                let encoded = try JSONEncoder().encode(archive)
                let decoded = try JSONDecoder().decode(QuestArchive.self, from: encoded)
                check(decoded.runs.first == summary, "pickleball result survives archive roundtrip")
                let legacyEnvelope = try JSONSerialization.data(withJSONObject: ["runs": JSONSerialization.jsonObject(with: JSONEncoder().encode([summary]))])
                let migrated = try JSONDecoder().decode(QuestArchive.self, from: legacyEnvelope)
                check(migrated.exerciseRuns.allSatisfy { $0.activity != .journey }, "missing collectedCities does not infer pickleball unlock")
            } catch { check(false, "pickleball archive: \(error)") }
        }
        var miss = GameEngine()
        var phone = GameEngine()
        phone.start(mode: .camera, intensity: .relaxed, trackingProfile: .upperBody, activity: .pickleball, pickleballStyle: .stationary)
        for _ in 0..<6000 {
            if phone.state == .finished { break }
            if phone.state == .resting { phone.continueAfterRest() }
            phone.apply(BodyControl(lane: 1, swingCompleted: phone.pickleball.isHitWindow))
            phone.tick(0.1)
        }
        check(phone.pickleball.style == .stationary && phone.pickleballHits == 36, "phone stationary mode survives all three rounds")
        miss.start(mode: .keyboard, intensity: .standard, activity: .pickleball)
        for _ in 0..<2000 {
            if miss.state == .resting { miss.continueAfterRest() }
            miss.tick(0.1)
            if miss.state == .finished { break }
        }
        check(miss.state == .finished && miss.score == 0 && miss.attempts == 36, "all missed shots still finish without score")
        return failures
    }
}
