import Foundation
import QuestCore

enum BirdChecks {
    private struct Failure: Error { let message: String }
    private static func check(_ value: Bool, _ message: String) throws { if !value { throw Failure(message: message) } }
    private static func face(_ t: Double, y: Double = 0.6, x: Double = 0.5, count: Int = 1, height: Double = 0.25) -> PoseFrame {
        PoseFrame(points: [:], timestamp: t, personCount: 0,
                  heads: Array(repeating: HeadObservation(x: x, y: y, width: 0.2, height: height), count: count))
    }
    private static func calibrated() -> PoseInterpreter {
        var p = PoseInterpreter(profile: .head)
        for i in 0...12 { _ = p.consume(face(Double(i)/10)) }
        return p
    }
    static func run() -> Int {
        let cases: [(String, () throws -> Void)] = [
            ("head-only calibration needs no body joints", calibration),
            ("head up rises down falls at small displacement", directions),
            ("head jitter and horizontal movement do not flap", jitter),
            ("head occlusion freezes without inventing controls", occlusion),
            ("multiple faces and distance change require readiness", invalidFaces),
            ("head calibration accumulates observed time only", intermittentCalibration),
            ("bird all reachable gaps pass at 30 and 60 Hz", reachableFlight),
            ("bird collisions count once and allow completion", collisions),
            ("bird missing input and invalid clocks cannot advance", invalidClocks),
            ("bird head path completes camera game and archive", headToGame),
            ("bird pause recovery keeps gate and score", pause),
            ("bird legacy summary and frame remain decodable", compatibility),
            ("bird standard and challenge exhaust lives", lives),
            ("bird pickups score once and include final trailing food", pickups),
            ("bird narrow viewport collision matches sprite size", portraitCollision),
            ("bird records stay separate and survive history trimming", records),
            ("bird difficulty increases without expanding head range", campaign),
            ("bird all collectible types sway on the simulation clock", swaying),
            ("bird mouth anticipates nearby food and freezes on loss", mouth),
            ("bird challenge demands active steering", challenge)
        ]
        var failures = 0
        for (name, body) in cases {
            do { try body(); print("PASS \(name)") }
            catch { failures += 1; print("FAIL \(name): \(error)") }
        }
        return failures
    }
    private static func calibration() throws {
        let p = calibrated()
        try check(p.calibration != nil && p.isTracking && p.control.poseKnown, "Face alone must calibrate")
        try check(abs((p.control.flightHeight ?? 0) - 0.5) < 0.01, "Neutral stays at centre")
        var empty = PoseInterpreter(profile: .head)
        for i in 0..<25 { _ = empty.consume(PoseFrame(points: [.nose: BodyPoint(0.5,0.5)],timestamp:Double(i)*0.1)) }
        try check(empty.calibration == nil && !empty.isTracking, "A lone body joint cannot fabricate a face")
    }
    private static func directions() throws {
        var p = calibrated()
        for i in 13..<23 { _ = p.consume(face(Double(i)/10,y:0.66)) }
        try check((p.control.flightHeight ?? 0) > 0.78, "Upward face displacement raises bird")
        for i in 23..<33 { _ = p.consume(face(Double(i)/10,y:0.54)) }
        try check((p.control.flightHeight ?? 1) < 0.22, "Downward face displacement lowers bird")
        try check(!p.control.swingCompleted && !p.control.stepCompleted && !p.control.squatCompleted, "Head input cannot create other activity events")
    }
    private static func jitter() throws {
        var p = calibrated()
        for i in 13..<100 {
            _ = p.consume(face(Double(i)/10,y:0.6+sin(Double(i))*0.002,x:0.5+sin(Double(i))*0.04))
            try check(abs((p.control.flightHeight ?? 0)-0.5) < 0.01, "Small jitter and lateral motion remain neutral")
        }
    }
    private static func occlusion() throws {
        var p = calibrated()
        let missing = p.consume(face(1.3,count:0))
        try check(p.isTracking && !missing.poseKnown && missing.flightHeight == nil, "Short occlusion retains session but supplies no height")
        _ = p.consume(face(1.4))
        try check(p.isTracking && p.control.poseKnown, "Fresh face restores valid height")
        _ = p.consume(face(1.8,count:0))
        try check(!p.isTracking && p.control.flightHeight == nil, "Long disappearance loses tracking")
        p.invalidateTracking()
        try check(!p.isTracking && !p.control.poseKnown, "Explicit camera interruption always invalidates")
    }
    private static func invalidFaces() throws {
        var p = calibrated()
        _ = p.consume(face(1.3,count:2))
        try check(!p.isTracking, "Multiple faces suspend immediately")
        _ = p.consume(face(1.4,height:0.4))
        try check(!p.isTracking && p.calibration == nil, "Major distance change clears neutral calibration")
        var bad = face(1.5); bad.heads?[0].y = .nan
        _ = p.consume(bad)
        try check(!p.isTracking && p.control.flightHeight == nil, "Nonfinite face cannot control flight")
        var clipped = PoseInterpreter(profile: .head)
        for i in 0..<20 { _ = clipped.consume(face(Double(i)*0.1,x:0.04)) }
        try check(clipped.calibration == nil, "Clipped face does not become ready")
    }
    private static func intermittentCalibration() throws {
        var p = PoseInterpreter(profile: .head)
        for i in 0..<7 { _ = p.consume(face(Double(i)*0.1)) }
        _ = p.consume(face(0.7,count:0)); _ = p.consume(face(0.8,count:0))
        try check(p.calibration == nil, "Missing time cannot finish calibration")
        for i in 9..<25 { _ = p.consume(face(Double(i)*0.1,count:i%6 == 0 ? 0 : 1)) }
        try check(p.calibration != nil, "Occasional dropped frames do not endlessly reset setup")
    }
    private static func reachableFlight() throws {
        for level in BirdLevel.allCases { for difficulty in BirdDifficulty.allCases {
            for aspect in [0.55,1.0,1.95] { for fps in [30,60] {
                var run = BirdFlight(level: level, difficulty: difficulty)
                run.setViewportAspect(aspect)
                for _ in 0..<6000 {
                    if run.finished { break }
                    run.advance(1/Double(fps),targetHeight:run.nextHeight)
                }
                try check(run.completedLevel && run.passed == run.total && run.bestStreak == run.total,
                          "\(level)/\(difficulty)/\(aspect)/\(fps): \(run.passed)/\(run.total), lost \(run.lostLives)")
            }}
        }}
    }
    private static func collisions() throws {
        var run = BirdFlight()
        for _ in 0..<1000 { if run.finished { break }; run.advance(0.1,targetHeight:0.10) }
        try check(run.finished && run.passed == 0 && run.resolved == run.total && run.outcomes.count == run.total,
                  "Blocked low flight hits each gate only once and still finishes")
        let before = run.time
        run.advance(0.1,targetHeight:0.9)
        try check(run.time == before && run.resolved == run.total, "Finished flight is inert")
    }
    private static func invalidClocks() throws {
        var run = BirdFlight()
        for dt in [Double.nan,.infinity,-1,0] { run.advance(dt,targetHeight:0.5) }
        for value in [Double?.none,Double.nan,Double.infinity] { run.advance(0.1,targetHeight:value) }
        try check(run.time == 0 && run.height == 0.5, "No valid frame means no progress or score")
        run.advance(100,targetHeight:0.5)
        try check(run.time <= 0.200001 && run.resolved == 0, "Suspension does not skip obstacles")
    }
    private static func headToGame() throws {
        var p = calibrated(), game = GameEngine(), t = 1.3
        game.start(mode:.camera,intensity:.relaxed,activity:.flyingBird)
        for _ in 0..<4000 {
            if game.state == .finished { break }
            let desired = game.flight.nextHeight
            let delta = desired - 0.5
            let y = 0.6 + delta*0.25*0.7 + (delta == 0 ? 0 : (delta > 0 ? 1 : -1)*0.25*0.025)
            game.apply(p.consume(face(t,y:y))); game.tick(1/30); t += 1/30
        }
        try check(game.state == .finished && game.flight.passed == game.flight.total && game.attempts == game.flight.total && game.score > game.flight.total * 100, "Real interpreter input must pass all gates")
        guard let summary = game.summary else { throw Failure(message:"Missing flight summary") }
        try check(summary.trackingProfile == .head && summary.flightGates == game.flight.total && summary.coins == nil && summary.returns == nil, "Summary separates bird results")
        var archive = QuestArchive(); archive.append(summary); archive.append(summary)
        try check(archive.runs.count == 1, "Flight stores once without unlocking any city")
        let data = try JSONEncoder().encode(archive)
        let decoded = try JSONDecoder().decode(QuestArchive.self,from:data)
        try check(decoded.runs.first == summary, "Flight archive roundtrip")
        var object = try JSONSerialization.jsonObject(with:data) as! [String:Any]
        object.removeValue(forKey:"collectedCities")
        let migrated = try JSONDecoder().decode(QuestArchive.self,from:JSONSerialization.data(withJSONObject:object))
        try check(migrated.exerciseRuns.allSatisfy { $0.activity != .journey }, "Legacy archive inference never treats bird as journey")
    }
    private static func pause() throws {
        var game = GameEngine()
        game.start(mode:.camera,intensity:.standard,activity:.flyingBird)
        for _ in 0..<70 { game.apply(BodyControl(flightHeight:0.5)); game.tick(0.1) }
        let before = game.flight.time, score = game.score
        game.apply(BodyControl(poseKnown:false)); game.tick(0.1)
        try check(game.flight.time == before && game.score == score, "Brief lost head does not consume a gate")
        game.loseTracking(); game.pause()
        for _ in 0..<100 { game.tick(0.1); game.apply(BodyControl(flightHeight:0.8)) }
        try check(game.flight.time == before && game.score == score, "Manual pause never moves bird or repeats score")
        game.resume()
        for _ in 0..<20 { game.apply(BodyControl(flightHeight:0.5)); game.tick(0.1) }
        try check(game.flight.time == before, "Resume warmup preserves obstacle")
        for _ in 0..<10 { game.apply(BodyControl(flightHeight:0.5)); game.tick(0.1) }
        try check(game.flight.time > before, "Fresh input resumes same flight after countdown")
    }

    private static func lives() throws {
        for difficulty in [BirdDifficulty.standard,.challenge] {
            var game = GameEngine()
            game.start(mode:.keyboard,intensity:.relaxed,activity:.flyingBird,birdDifficulty:difficulty)
            for _ in 0..<2000 {
                if game.state == .finished { break }
                game.apply(BodyControl(flightHeight:0.1));game.tick(1/30)
            }
            try check(game.flight.failed && game.state == .finished, "Finite lives must end the game")
            try check(game.flight.lostLives == difficulty.lives && game.attempts == difficulty.lives, "One life per obstacle")
            try check(game.summary?.flightStars == 0 && game.summary?.flightCompleted == false, "Failure cannot earn completion")
            let score=game.score, time=game.flight.time
            for _ in 0..<60 { game.apply(BodyControl(flightHeight:0.5));game.tick(0.2) }
            try check(game.score == score && game.flight.time == time, "Death cannot keep scoring or advancing")
        }
    }
    private static func foodTarget(_ run: BirdFlight) -> Double {
        let hold = max(0.72,(run.gateWidth/2+run.birdHalfWidth)/run.speed+0.02)
        return run.gates.first { run.time < $0.crossingTime+hold }?.centerY ?? 0.5
    }
    private static func pickups() throws {
        for theme in BirdCollection.allCases {
            var game=GameEngine()
            game.start(mode:.keyboard,intensity:.standard,activity:.flyingBird,birdLevel:.newyork,birdDifficulty:.standard,birdCollection:theme)
            for _ in 0..<6000 {
                if game.state == .finished { break }
                game.apply(BodyControl(flightHeight:foodTarget(game.flight)));game.tick(1/60)
            }
            let f=game.flight
            try check(f.completedLevel && f.foodCount == f.foods.count, "All food including last trailing pickup reachable in \(theme): \(f.foodCount)/\(f.foods.count)")
            try check(f.foodScore == f.foods.reduce(0) { $0+$1.kind.points }, "Each unique item scores exactly once")
            let gateScore=(1...f.total).reduce(0) { $0 + 100 + min($1,10)*10 }
            try check(game.score == gateScore+f.foodScore && game.summary?.flightFoodScore == f.foodScore, "Engine and archive include collection points")
            try check(Set(f.foods.map(\.kind)).count >= 5, "Theme must vary its objects")
        }
        var f=BirdFlight(); f.advance(0.2,targetHeight:0.5)
        let time=f.time
        f.advance(0.1,targetHeight:nil)
        try check(f.time == time && f.foodCount == 0, "Tracking loss cannot collect")
    }
    private static func portraitCollision() throws {
        var f=BirdFlight(difficulty:.challenge);f.setViewportAspect(0.55)
        let first=f.gates[0]
        let edge=first.centerY-f.gapHeight/2+f.birdHalfHeight-0.01
        while !f.failed && f.time < first.crossingTime { f.advance(1/120,targetHeight:edge) }
        try check(f.failed && f.time < first.crossingTime, "Visible side edge must hit before the centre crosses")
        try check(abs(f.birdHalfWidth*0.55-f.birdHalfHeight)<1e-9, "Head rendered square in portrait")
    }
    private static func records() throws {
        var archive=QuestArchive()
        let run=RunSummary(mode:.camera,score:900,successes:8,attempts:8,steps:0,squats:0,seconds:30,bestCombo:8,activity:.flyingBird,birdLevel:.istanbul,birdDifficulty:.standard,flightFoodCount:24,flightFoodScore:320,flightStars:3,flightCompleted:true)
        archive.append(run);archive.append(run)
        try check(archive.birdBest(level:.istanbul,difficulty:.standard,mode:.camera).completions == 1, "No duplicate best completion")
        try check(archive.birdBest(level:.istanbul,difficulty:.standard,mode:.keyboard).score == 0 && archive.birdBest(level:.istanbul,difficulty:.practice,mode:.camera).score == 0, "Input and difficulty records stay separate")
        for _ in 0..<102 { archive.append(RunSummary(mode:.keyboard,score:0,successes:0,attempts:0,steps:0,squats:0,seconds:1,bestCombo:0)) }
        let decoded=try JSONDecoder().decode(QuestArchive.self,from:JSONEncoder().encode(archive))
        try check(decoded.runs.count == 100 && decoded.birdBest(level:.istanbul,difficulty:.standard,mode:.camera).stars == 3, "Bests persist beyond recent history without unlocking cities")
    }
    private static func swaying() throws {
        var run=BirdFlight(level:.newyork,collection:.mixed)
        let items=run.foods
        try check(Set(items.map(\.kind)).count == 10, "Mixed campaign includes all ten types")
        let before=items.map { (run.foodY($0),run.foodTilt($0),run.foodScale($0)) }
        run.advance(0.2,targetHeight:0.5)
        for (index,item) in items.enumerated() {
            try check(abs(run.foodY(item)-before[index].0)>1e-7 && abs(run.foodTilt(item)-before[index].1)>1e-7, "Each item floats and tilts")
            try check(abs(run.foodY(item)-item.centerY)<=run.foodRadius*0.38+1e-9 && (0.94...1.06).contains(run.foodScale(item)), "Motion stays gentle")
        }
        let y=run.foodY(items[0]), tilt=run.foodTilt(items[0]), scale=run.foodScale(items[0])
        run.advance(0.2,targetHeight:nil)
        try check(run.foodY(items[0]) == y && run.foodTilt(items[0]) == tilt && run.foodScale(items[0]) == scale, "Tracking loss freezes collectible motion")
    }
    private static func mouth() throws {
        var run=BirdFlight(difficulty:.standard)
        try check(run.mouthOpening == 0, "No distant food anticipation")
        while run.time < 3.15 { run.advance(1/60,targetHeight:0.5) }
        try check(run.mouthOpening > 0 && run.foodCount == 0, "Open mouth before contact")
        let mouth=run.mouthOpening;run.advance(0.2,targetHeight:nil)
        try check(run.mouthOpening == mouth, "Mouth shares frozen clock")
        while run.foodCount == 0 { run.advance(1/60,targetHeight:0.5) }
        try check(run.mouthOpening > 0.5, "Confirmed pickup starts chew")
        var away=BirdFlight(difficulty:.standard)
        while away.time < 3.15 { away.advance(1/60,targetHeight:0.1) }
        try check(away.mouthOpening == 0, "Wrong-height food cannot trigger eating")
    }
    private static func challenge() throws {
        for level in BirdLevel.allCases {
            var run=BirdFlight(level:level,difficulty:.challenge)
            let normal=BirdFlight(level:level,difficulty:.standard)
            try check(run.speed > normal.speed*1.7 && run.spacing < normal.spacing*0.6 && run.gapHeight < normal.gapHeight*0.6, "Challenge materially faster, denser and narrower")
            for _ in 0..<2000 { if run.finished { break };run.advance(1/60,targetHeight:0.5) }
            try check(run.failed && run.passed <= 2, "Holding neutral must fail challenge early")
        }
    }
    private static func campaign() throws {
        for level in BirdLevel.allCases {
            let practice=BirdFlight(level:level,difficulty:.practice), normal=BirdFlight(level:level,difficulty:.standard), hard=BirdFlight(level:level,difficulty:.challenge)
            try check(practice.gapHeight > normal.gapHeight && normal.gapHeight > hard.gapHeight, "Difficulty changes gap")
            try check(practice.speed < normal.speed && normal.speed < hard.speed, "Difficulty changes speed")
            try check(level.centers.allSatisfy { (0.34...0.68).contains($0) }, "No exaggerated head range")
            try check(hard.duration > (hard.foods.last?.crossingTime ?? 0), "Last item appears before finish")
        }
    }
    private static func compatibility() throws {
        let frame = PoseFrame(points:[:],timestamp:0,personCount:0)
        let data = try JSONEncoder().encode(frame)
        let decoded = try JSONDecoder().decode(PoseFrame.self,from:data)
        try check(decoded.heads == nil, "Old sender without head rectangles decodes safely")
        let old = RunSummary(mode:.camera,score:10,successes:1,attempts:1,steps:1,squats:0,seconds:1,bestCombo:1)
        let summary = try JSONDecoder().decode(RunSummary.self,from:JSONEncoder().encode(old))
        try check(summary.flightGates == nil && summary.activity == nil, "Existing journey records still decode")
    }
}
