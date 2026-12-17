import SpriteKit
import QuestCore

/// A texture-backed city with reusable live route and character nodes.
final class ExpeditionScene: SKScene {
    private let backdrop = SKSpriteNode()
    private let traveler = SKSpriteNode()
    private let shadow = SKShapeNode(ellipseOf: CGSize(width: 90, height: 18))
    private let route = SKShapeNode()
    private let marker = SKShapeNode(ellipseOf: CGSize(width: 100, height: 28))
    private let arch = SKShapeNode()
    private let coin = SKShapeNode(circleOfRadius: 14)
    private let stepRing = SKShapeNode()
    private let effects = SKNode()
    private let coach = TravelerCoachNode()
    private let jogBeat = JogBeatNode()
    private let runnerRoad = RunnerRoad()
    private let pickleballCourt = PickleballCourt()
    private let birdFlight = BirdFlightScene()
    private var runID: UUID?
    private var seenCoins = 0
    private var engine = GameEngine()
    private var currentCity = ""
    private var eventSerial = 0
    private var textures: [String: SKTexture] = [:]
    private lazy var runFrames: [String] = (0..<12).compactMap { index in
        let name = "run-\(index)"
        return Art.url("traveler-\(name)") == nil ? nil : name
    }
    private var phase = 0.0
    private var lastUpdate = 0.0
    private var installed = false
    private var lastPose = ""
    private let lavender = SKColor(red: 0.51, green: 0.50, blue: 0.73, alpha: 1)
    private let gold = SKColor(red: 1, green: 0.85, blue: 0.51, alpha: 1)

    override init(size: CGSize) { super.init(size: size); backgroundColor = .white; install() }
    required init?(coder: NSCoder) { super.init(coder: coder); install() }
    private func texture(_ name: String) -> SKTexture {
        if let cached = textures[name] { return cached }
        let value = SKTexture(image: Art.image(name)); value.filteringMode = .linear
        textures[name] = value; return value
    }
    private func install() {
        guard !installed else { return }; installed = true
        backdrop.zPosition = 0; addChild(backdrop)
        route.zPosition = 1; route.fillColor = lavender.withAlphaComponent(0.12)
        route.strokeColor = .white.withAlphaComponent(0.65); route.lineWidth = 1.5; addChild(route)
        marker.zPosition = 2; marker.fillColor = lavender.withAlphaComponent(0.25)
        marker.strokeColor = .white.withAlphaComponent(0.9); marker.lineWidth = 3; addChild(marker)
        arch.zPosition = 3; arch.strokeColor = gold; arch.lineWidth = 7; arch.glowWidth = 2; addChild(arch)
        coin.zPosition = 4; coin.fillColor = .clear; coin.strokeColor = .clear; coin.addChild(SKSpriteNode(texture:RunnerRoad.foodTexture(BirdFood.orange.asset), size:CGSize(width:34,height:34))); addChild(coin)
        stepRing.zPosition = 2; stepRing.strokeColor = gold; stepRing.lineWidth = 5; addChild(stepRing)
        shadow.fillColor = .black.withAlphaComponent(0.17); shadow.strokeColor = .clear; shadow.zPosition = 5; addChild(shadow)
        traveler.anchorPoint = CGPoint(x: 0.5, y: 0); traveler.zPosition = 6; addChild(traveler)
        coach.zPosition = 6; addChild(coach); coach.isHidden = true
        jogBeat.zPosition = 20; addChild(jogBeat); jogBeat.isHidden = true
        effects.zPosition = 30; addChild(effects)
        runnerRoad.zPosition = 1; addChild(runnerRoad)
        pickleballCourt.zPosition = 0; pickleballCourt.isHidden = true; addChild(pickleballCourt)
        birdFlight.zPosition = 0; birdFlight.isHidden = true; addChild(birdFlight)
        setCity(City.all[0])
    }
    func setCity(_ city: City) {
        guard city.id != currentCity else { return }
        currentCity = city.id; backdrop.texture = texture("\(city.id)-scene")
        effects.removeAllChildren(); layoutBackdrop(); cityEntrance(city)
    }
    override func didChangeSize(_ oldSize: CGSize) { layoutBackdrop() }
    private func layoutBackdrop() {
        guard let tex = backdrop.texture else { return }
        let ratio = max(size.width / tex.size().width, size.height / tex.size().height)
        backdrop.size = CGSize(width: tex.size().width * ratio, height: tex.size().height * ratio)
        backdrop.position = CGPoint(x: size.width / 2, y: size.height / 2)
        if currentCity == "shanghai" {
            backdrop.position = ShanghaiPromenade(viewport: size, scaledBackdrop: backdrop.size).backdropCenter
        }
    }
    private var street: IstanbulStreet {
        IstanbulStreet(viewport: size)
    }
    func updateGame(_ value: GameEngine) {
        if runID != value.runID {
            // Opening a scene mid-run must not replay the entire pickup history.
            runID = value.runID; eventSerial = 0; seenCoins = value.coins; phase = 0
            effects.removeAllChildren()
        }
        if value.isCoinRun && value.coins > seenCoins {
            pickup(at: street.point(lane: Double(value.runner.lastPickupLane), depth: 1),
                   amount: value.coins - seenCoins)
        } else if value.activity == .journey && !value.isCoinRun && value.eventSerial != eventSerial && value.lastSuccess { burst() }
        seenCoins = value.coins; eventSerial = value.eventSerial; engine = value
        effects.isPaused = value.state != .playing
        syncActivityVisibility()
        if value.isSlowJog { drawJog() } else if value.isFlyingBird { drawBird() } else if value.isPickleball { drawPickleball() } else if !drawCoach() { drawRunner() }
    }
    override func update(_ currentTime: TimeInterval) {
        let dt = lastUpdate == 0 ? 0 : min(currentTime - lastUpdate, 0.05); lastUpdate = currentTime
        if engine.state == .playing { phase += dt }
        syncActivityVisibility()
        if engine.isSlowJog { drawJog(); return }
        if engine.isFlyingBird { drawBird(); return }
        if engine.isPickleball { drawPickleball(); return }
        if engine.isCoinRun && engine.state != .ready {
            drawRunner(); return
        }
        runnerRoad.isHidden = true
        if drawCoach() { return }
        coach.isHidden=true
        traveler.zRotation = 0; traveler.zPosition = 6; shadow.zPosition = 5
        let w = size.width, h = size.height
        let destination = w * (0.5 + CGFloat(engine.control.lane) * 0.18)
        traveler.position.x += (destination - traveler.position.x) * min(1, dt * 12)
        if traveler.position.x < 1 { traveler.position.x = w / 2 }
        let bounce = engine.state == .playing && engine.challenge == .steps ? sin(phase * 8) * 4 : sin(phase * 2) * 1
        traveler.position.y = h * 0.115 + bounce
        let pose = engine.control.ducking && engine.trackingProfile == .fullBody ? "duck" : (engine.control.lane == -1 ? "left" : (engine.control.lane == 1 ? "right" : "idle"))
        if pose != lastPose { lastPose = pose; traveler.texture = texture("traveler-\(pose)") }
        let bodyHeight = h * 0.49
        let texSize = traveler.texture?.size() ?? CGSize(width: 396, height: 992)
        traveler.size = CGSize(width: bodyHeight * texSize.width / texSize.height, height: bodyHeight)
        shadow.position = CGPoint(x: traveler.position.x, y: h * 0.165)
        shadow.xScale = w / 1200; shadow.yScale = h / 760
        let show = engine.state != .ready && engine.state != .finished
        route.isHidden = !show; marker.isHidden = !show; coin.isHidden = !show
        arch.isHidden = true; stepRing.isHidden = true
        let lane: Int
        if case .lane(let l) = engine.challenge { lane = l } else { lane = engine.control.lane }
        let targetX = w * (0.5 + CGFloat(lane) * 0.18)
        let path = CGMutablePath()
        path.move(to: CGPoint(x: w * 0.5 - 12, y: h * 0.49))
        path.addLine(to: CGPoint(x: targetX - w * 0.08, y: h * 0.06))
        path.addLine(to: CGPoint(x: targetX + w * 0.08, y: h * 0.06))
        path.addLine(to: CGPoint(x: w * 0.5 + 12, y: h * 0.49)); path.closeSubpath(); route.path = path
        marker.position = CGPoint(x: targetX, y: h * 0.17); marker.xScale = w / 1050
        marker.alpha = 0.65 + 0.25 * sin(phase * 3)
        let t = CGFloat(engine.gateProgress)
        coin.position = CGPoint(x: w / 2 + (targetX - w / 2) * t, y: h * (0.48 - t * 0.28))
        coin.setScale(0.4 + t * 0.8)
        if engine.challenge == .duck {
            coin.isHidden = true; arch.isHidden = !show
            let lift = engine.trackingProfile == .upperBody && engine.control.ducking ? h * 0.12 : 0
            let y = h * (0.48 - t * 0.12) + lift, half = w * (0.06 + t * 0.19)
            let p = CGMutablePath(); p.move(to: CGPoint(x: w / 2 - half, y: y - 60))
            p.addLine(to: CGPoint(x: w / 2 - half, y: y))
            p.addQuadCurve(to: CGPoint(x: w / 2 + half, y: y), control: CGPoint(x: w / 2, y: y + h * 0.15))
            p.addLine(to: CGPoint(x: w / 2 + half, y: y - 60)); arch.path = p
        }
        if engine.challenge == .steps {
            coin.isHidden = true; stepRing.isHidden = !show
            let p = CGMutablePath()
            p.addArc(center: CGPoint(x: w / 2, y: h * 0.57), radius: h * 0.067, startAngle: .pi / 2,
                     endAngle: .pi / 2 - CGFloat(max(0.01, engine.stage == .generator ? engine.stageProgress : min(1, Double(engine.gateSteps) / Double(engine.gateRepetitionTarget)))) * 2 * .pi, clockwise: true)
            stepRing.path = p
        }
    }
    private func drawJog() {
        traveler.isHidden = true; coach.isHidden = true; shadow.isHidden = true
        runnerRoad.isHidden = true
        for node in [route,marker,coin,arch,stepRing] { node.isHidden = true }
        jogBeat.isHidden = engine.state == .ready || engine.state == .finished
        let compact = size.width < size.height
        jogBeat.setScale(compact ? 0.72 : min(1.05, size.height / 720))
        jogBeat.position = CGPoint(x: size.width - (compact ? 80 : 110),
                                   y: compact ? (engine.mode == .camera ? 205 : 55) : (engine.mode == .camera ? 160 : 30))
        jogBeat.draw(time: engine.jogTotalSeconds,
                     active: engine.state == .playing && !engine.warmingUp &&
                         (engine.mode == .keyboard || engine.control.poseKnown))
        guard engine.state != .ready, let clip = CoachPlayback.slowJog else { return }
        placeCoach(clip, time: engine.jogTotalSeconds)
    }
    private func placeCoach(_ clip: CoachAnimation?, time: Double) {
        let touch = engine.mode == .keyboard && !engine.isSlowJog
        let canvas = clip?.canvas(in: size, touchControls: touch) ?? .zero
        let base = canvas.minY + canvas.height * CGFloat(clip?.framing?.bottom ?? 0.93)
        coach.isHidden = false
        coach.draw(clip: clip, time: time, canvas: canvas)
        if engine.isSlowJog {
            coach.position = ShanghaiPromenade(viewport: size, scaledBackdrop: backdrop.size).feet
        } else {
            coach.position = CGPoint(x: size.width/2, y: clip == nil ? size.height/2 : size.height-base)
        }
        shadow.isHidden = clip == nil
        shadow.position = coach.position
        shadow.zPosition = 5
        shadow.xScale = canvas.height/340
        shadow.yScale = canvas.height/850
    }
    @discardableResult
    private func drawCoach() -> Bool {
        guard engine.activity == .journey, engine.activeTrainingMove != nil, !engine.isCoinRun else { return false }
        if let lesson = MotionLesson.current(in:engine), !engine.isRestBreak {
            traveler.isHidden = true; coach.isHidden = false
            runnerRoad.isHidden = true
            var time = engine.activeTrainingMove == nil ? phase : engine.lessonTime
            #if DEBUG
            if CoachingReview.enabled { time = phase }
            #endif
            placeCoach(CoachPlayback.animation(lesson), time: lesson.pose(at:time,live:true).time)
            for node in [route,marker,coin,arch,stepRing] {node.isHidden=true}
            return true
        }
        return false
    }
    private func syncActivityVisibility() {
        birdFlight.isHidden = !engine.isFlyingBird
        pickleballCourt.isHidden = !engine.isPickleball
        backdrop.isHidden = engine.activity != .journey
        coach.isHidden = true
        jogBeat.isHidden = true
        traveler.isHidden = engine.isFlyingBird; shadow.isHidden = engine.isFlyingBird
        effects.isHidden = engine.isFlyingBird
    }
    private func drawBird() {
        runnerRoad.isHidden = true
        for node in [route, marker, coin, arch, stepRing] { node.isHidden = true }
        birdFlight.draw(engine.flight, size: size)
    }
    private func drawPickleball() {
        pickleballCourt.isHidden = false; backdrop.isHidden = true; runnerRoad.isHidden = true
        for node in [route, marker, coin, arch, stepRing] { node.isHidden = true }
        pickleballCourt.draw(engine.pickleball, size: size, round: engine.pickleballRound, playing: engine.state == .playing && !engine.warmingUp)
        let drill = engine.pickleball
        let feet = pickleballCourt.playerPoint(lane: drill.lanePosition, size: size)
        let pose = engine.control.lane < 0 ? "left" : engine.control.lane > 0 ? "right" : "idle"
        if pose != lastPose { lastPose = pose; traveler.texture = texture("traveler-\(pose)") }
        let height = size.height * 0.32
        let tex = traveler.texture?.size() ?? CGSize(width: 396, height: 992)
        traveler.size = CGSize(width: height * tex.width / tex.height, height: height)
        traveler.position = feet; traveler.zPosition = 20; traveler.zRotation = 0
        shadow.position = feet; shadow.xScale = height / 300; shadow.yScale = 0.6; shadow.zPosition = 19
    }
    private func drawRunner() {
        let active = engine.isCoinRun && engine.state != .ready
        runnerRoad.isHidden = !active
        guard active else { return }
        route.isHidden = true; marker.isHidden = true; coin.isHidden = true; arch.isHidden = true; stepRing.isHidden = true
        let road = street
        runnerRoad.draw(engine.runner, street: road, size: size)
        let runner = engine.runner, h = size.height
        let center = road.point(lane: runner.lanePosition, depth: 1)
        let frame = Int(runner.time * Double(max(1,runFrames.count)) / 0.68)
        let name = runFrames.isEmpty ? "idle" : runFrames[frame % runFrames.count]
        if name != lastPose { lastPose = name; traveler.texture = texture("traveler-\(name)") }
        let bodyHeight = h*0.36
        let tex = traveler.texture?.size() ?? CGSize(width:480,height:992)
        traveler.size = CGSize(width:bodyHeight*tex.width/tex.height,height:bodyHeight)
        // The two contact frames have 119 transparent pixels below the sole.
        let footInset = runFrames.isEmpty ? 0 : bodyHeight * (119.0 / 992)
        traveler.position = CGPoint(x: center.x, y: center.y - footInset)
        traveler.zRotation = CGFloat(Double(engine.control.lane)-runner.lanePosition) * -0.045
        traveler.zPosition = 20
        shadow.position = center
        shadow.xScale = bodyHeight/320; shadow.yScale = 0.65
        shadow.zPosition = 19
    }
    private func cityColor(_ id: String) -> SKColor {
        switch id {
        case "istanbul": return SKColor(red:0.95,green:0.55,blue:0.68,alpha:1)
        case "athens": return SKColor(red:0.50,green:0.68,blue:0.33,alpha:1)
        case "giza": return SKColor(red:0.90,green:0.72,blue:0.40,alpha:1)
        case "london": return SKColor(red:0.55,green:0.70,blue:0.90,alpha:1)
        case "newyork": return SKColor(red:0.20,green:0.95,blue:1.0,alpha:1)
        default: return gold
        }
    }
    private func fx(_ node: SKNode, at point: CGPoint, _ action: SKAction) {
        node.position = point; effects.addChild(node); node.run(.sequence([action,.removeFromParent()]))
    }
    private func pickup(at point: CGPoint, amount: Int) {
        let color = cityColor(currentCity), h = size.height
        let label = SKLabelNode(fontNamed:"AvenirNext-Bold")
        label.text = "+\(amount)"; label.fontColor = color; label.fontSize = max(22,h*0.045)
        fx(label, at:CGPoint(x:point.x,y:point.y+h*0.20), .group([.moveBy(x:0,y:35,duration:0.5),.fadeOut(withDuration:0.5)]))
        switch currentCity {
        case "istanbul": // petals spiral outward
            for i in 0..<10 {
                let petal = SKShapeNode(ellipseOf:CGSize(width:12,height:6)); petal.fillColor = color; petal.strokeColor = .white
                let a = CGFloat(i) / 10 * .pi * 2
                fx(petal, at:point, .group([.moveBy(x:cos(a)*55,y:sin(a)*45+15,duration:0.6),.rotate(byAngle:.pi*2,duration:0.6),.fadeOut(withDuration:0.6)]))
            }
        case "athens": // olive-leaf wreath expands
            for i in 0..<12 {
                let leaf = SKShapeNode(ellipseOf:CGSize(width:14,height:5)); leaf.fillColor = color; leaf.strokeColor = .clear
                let a = CGFloat(i) / 12 * .pi * 2; leaf.zRotation = a + .pi/2
                fx(leaf, at:CGPoint(x:point.x+cos(a)*14,y:point.y+sin(a)*14), .group([.moveBy(x:cos(a)*30,y:sin(a)*30,duration:0.45),.fadeOut(withDuration:0.45)]))
            }
        case "giza": // sand swirls upward
            for i in 0..<14 {
                let grain = SKShapeNode(circleOfRadius:2.5); grain.fillColor = color; grain.strokeColor = .clear
                let dx = CGFloat(i % 7 - 3) * 6
                fx(grain, at:CGPoint(x:point.x+dx,y:point.y), .group([.moveBy(x:-dx*1.5,y:60+CGFloat(i)*4,duration:0.7),.fadeOut(withDuration:0.7)]))
            }
        case "london": // raindrop splash on a puddle
            let puddle = SKShapeNode(circleOfRadius:max(10,h*0.025)); puddle.strokeColor = color; puddle.lineWidth = 2; puddle.yScale = 0.35
            fx(puddle, at:point, .group([.scaleX(to:2.4,duration:0.4),.fadeOut(withDuration:0.4)]))
            for i in 0..<6 {
                let drop = SKShapeNode(circleOfRadius:3); drop.fillColor = color; drop.strokeColor = .white
                let dx = CGFloat(i - 3) * 12 + 6
                fx(drop, at:point, .sequence([.moveBy(x:dx,y:30,duration:0.18),.group([.moveBy(x:dx*0.5,y:-34,duration:0.25),.fadeOut(withDuration:0.25)])]))
            }
        default: // newyork neon flash
            for i in 0..<8 {
                let spark = SKShapeNode(rectOf:CGSize(width:3,height:16)); spark.glowWidth = 4
                spark.fillColor = i % 2 == 0 ? color : SKColor(red:1,green:0.3,blue:0.8,alpha:1); spark.strokeColor = spark.fillColor
                let a = CGFloat(i) * .pi / 4; spark.zRotation = a - .pi/2
                fx(spark, at:point, .group([.moveBy(x:cos(a)*45,y:sin(a)*45,duration:0.3),.fadeOut(withDuration:0.3)]))
            }
        }
    }
    /// Themed entrance each time a new city loads.
    private func cityEntrance(_ city: City) {
        guard size.width > 0 else { return }
        let color = cityColor(city.id), w = size.width, h = size.height
        let title = SKLabelNode(fontNamed:"AvenirNext-Heavy"); title.text = city.name; title.fontSize = max(34,h*0.07)
        title.fontColor = .white; title.alpha = 0; title.zPosition = 40
        let shadowLabel = SKLabelNode(fontNamed:"AvenirNext-Heavy"); shadowLabel.text = city.name; shadowLabel.fontSize = title.fontSize
        shadowLabel.fontColor = color; shadowLabel.position = CGPoint(x:3,y:-3); shadowLabel.zPosition = -1; title.addChild(shadowLabel)
        fx(title, at:CGPoint(x:w/2,y:h*0.78), .sequence([.group([.fadeIn(withDuration:0.3),.moveBy(x:0,y:-20,duration:0.3)]),.wait(forDuration:0.9),.fadeOut(withDuration:0.4)]))
        for i in 0..<18 {
            let bit: SKShapeNode
            var move = SKAction.moveBy(x:w*1.1,y:0,duration:1.2)
            let start: CGPoint
            switch city.id {
            case "london": bit = SKShapeNode(rectOf:CGSize(width:2,height:14)); move = .moveBy(x:-30,y:-h,duration:0.9); start = CGPoint(x:w*CGFloat(i)/18,y:h)
            case "giza": bit = SKShapeNode(circleOfRadius:3); move = .moveBy(x:w*1.1,y:h*0.15,duration:1.3); start = CGPoint(x:-20,y:h*CGFloat(i)/18*0.6)
            case "newyork": bit = SKShapeNode(rectOf:CGSize(width:3,height:3)); bit.glowWidth = 6; move = .moveBy(x:0,y:0,duration:0.8); start = CGPoint(x:w*CGFloat((i*7)%18)/18,y:h*(0.35+CGFloat((i*5)%18)/36))
            case "athens": bit = SKShapeNode(ellipseOf:CGSize(width:14,height:5)); start = CGPoint(x:-20,y:h*(0.2+CGFloat(i)/30))
            default: bit = SKShapeNode(ellipseOf:CGSize(width:12,height:6)); move = .group([move,.rotate(byAngle:.pi*3,duration:1.2)]); start = CGPoint(x:-20,y:h*(0.2+CGFloat(i)/30))
            }
            bit.fillColor = color; bit.strokeColor = .clear; bit.zPosition = 35; bit.alpha = 0
            fx(bit, at:start, .sequence([.wait(forDuration:Double(i)*0.04),.fadeIn(withDuration:0.1),.group([move,.sequence([.wait(forDuration:0.6),.fadeOut(withDuration:0.6)])])]))
        }
    }
    private func burst() {
        for i in 0..<10 {
            let dot = SKShapeNode(circleOfRadius: 3); dot.fillColor = gold; dot.strokeColor = .clear
            dot.position = coach.isHidden ? CGPoint(x: traveler.position.x, y: traveler.position.y + size.height * 0.25) : CGPoint(x:coach.position.x,y:coach.position.y+size.height*0.22)
            effects.addChild(dot)
            let angle = CGFloat(i) / 10 * .pi * 2
            let move = SKAction.moveBy(x: cos(angle) * 65, y: sin(angle) * 65 + 20, duration: 0.65)
            move.timingMode = .easeOut
            dot.run(.sequence([.group([move, .fadeOut(withDuration: 0.65)]), .removeFromParent()]))
        }
    }
}

/// The two capsule-shaped foot cues from the user's Italy jogging reference.
/// Every state is seekable from the same clock used by the audio and coach.
private final class JogBeatNode: SKNode {
    private let fills = [SKShapeNode(), SKShapeNode()]
    private let labels = [SKLabelNode(fontNamed: "PingFangSC-Medium"), SKLabelNode(fontNamed: "PingFangSC-Medium")]
    private let dot = SKShapeNode(ellipseOf: CGSize(width: 11, height: 6))
    private let tempo = SKLabelNode(fontNamed: "AvenirNext-DemiBold")
    override init() {
        super.init()
        for (index, x) in [CGFloat(-43), CGFloat(43)].enumerated() {
            let outline = CGPath(roundedRect: CGRect(x: x - 21, y: 37, width: 42, height: 128),
                                 cornerWidth: 21, cornerHeight: 21, transform: nil)
            let shadow = SKShapeNode(path: outline)
            shadow.lineWidth = 5; shadow.strokeColor = .black.withAlphaComponent(0.28)
            shadow.fillColor = .black.withAlphaComponent(0.15); addChild(shadow)
            let track = SKShapeNode(path: outline)
            track.lineWidth = 1.5; track.strokeColor = .white.withAlphaComponent(0.9)
            track.fillColor = .clear; addChild(track)
            let fill = fills[index]
            fill.path = CGPath(roundedRect: CGRect(x: -13, y: -56, width: 26, height: 112),
                               cornerWidth: 13, cornerHeight: 13, transform: nil)
            fill.strokeColor = .clear
            fill.fillColor = index == 0 ? SKColor(red: 0.03, green: 0.73, blue: 0.66, alpha: 1)
                                        : SKColor(red: 1, green: 0.58, blue: 0.18, alpha: 1)
            fill.position = CGPoint(x: x, y: 101); addChild(fill)
            let label = labels[index]
            label.text = index == 0 ? "左脚" : "右脚"; label.fontSize = 13
            label.position = CGPoint(x: x, y: 1); addChild(label)
        }
        tempo.text = "180 步/分"; tempo.fontSize = 14
        tempo.position = CGPoint(x: 0, y: 186); addChild(tempo)
        dot.fillColor = .white; dot.strokeColor = .clear; addChild(dot)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }
    func draw(time: Double, active: Bool) {
        let rhythm = JogRhythm(elapsed: time)
        let pulse = exp(-rhythm.stepPhase * 2.3)
        for index in 0..<2 {
            let lit = active && (index == 0) == rhythm.leftFootActive
            fills[index].alpha = lit ? 0.65 + pulse * 0.35 : 0
            fills[index].setScale(0.95 + pulse * 0.05)
            labels[index].fontColor = .white.withAlphaComponent(lit ? 1 : 0.55)
        }
        let angle = rhythm.cyclePosition * .pi
        dot.position = CGPoint(x: -43 * cos(angle), y: 24 - 8 * abs(sin(angle)))
        dot.zRotation = sin(angle) * 0.65; dot.alpha = active ? 1 : 0.35
        tempo.alpha = active ? 1 : 0.6
    }
}

/// Original three-lane city road; its motion and coin locations use the same clock as collection.
private final class RunnerRoad: SKNode {
    private let surface = SKShapeNode()
    private var borders: [SKShapeNode] = []
    private var dashes: [SKShapeNode] = []
    private var tiles: [SKShapeNode] = []
    private var coins: [Int: SKNode] = [:]
    private var pool: [SKNode] = []
    override init() {
        super.init()
        surface.fillColor = SKColor(red:0.52,green:0.43,blue:0.42,alpha:0.36)
        surface.strokeColor = .clear; addChild(surface)
        for _ in 0..<4 { let n=SKShapeNode(); n.lineWidth=2; n.strokeColor=SKColor(red:1,green:0.93,blue:0.76,alpha:0.7); borders.append(n);addChild(n) }
        for _ in 0..<28 { let n=SKShapeNode(); n.fillColor=SKColor(red:1,green:0.97,blue:0.88,alpha:0.75); n.strokeColor = .clear;dashes.append(n);addChild(n) }
        for _ in 0..<18 { let n=SKShapeNode(); n.strokeColor=SKColor(red:0.47,green:0.38,blue:0.34,alpha:0.28);n.lineWidth=1;tiles.append(n);addChild(n) }
    }
    required init?(coder:NSCoder) { fatalError("init(coder:) has not been implemented") }
    private func line(_ a:CGPoint,_ b:CGPoint) -> CGPath {
        let p=CGMutablePath();p.move(to:a);p.addLine(to:b);return p
    }
    func draw(_ run: CoinRun, street: IstanbulStreet, size: CGSize) {
        let p=CGMutablePath()
        for (i,point) in [street.point(lane:-1.5,depth:0),street.point(lane:1.5,depth:0),street.point(lane:1.5,depth:1.24),street.point(lane:-1.5,depth:1.24)].enumerated() {
            if i == 0 { p.move(to:point) } else { p.addLine(to:point) }
        }
        p.closeSubpath();surface.path=p
        for (i,lane) in [-1.5,-0.5,0.5,1.5].enumerated() {
            borders[i].path=line(street.point(lane:lane,depth:0),street.point(lane:lane,depth:1.24))
            borders[i].alpha = i == 0 || i == 3 ? 1 : 0.15
        }
        let offset = (run.time*0.28).truncatingRemainder(dividingBy:1)
        for i in 0..<14 {
            let depth=(Double(i)/14+offset).truncatingRemainder(dividingBy:1)*1.25
            for (side,lane) in [-0.5,0.5].enumerated() {
                let q=CGMutablePath();let end=min(1.28,depth+0.035)
                q.move(to:street.point(lane:lane-0.008,depth:depth));q.addLine(to:street.point(lane:lane+0.008,depth:depth))
                q.addLine(to:street.point(lane:lane+0.008,depth:end));q.addLine(to:street.point(lane:lane-0.008,depth:end));q.closeSubpath()
                dashes[i*2+side].path=q
            }
        }
        for i in 0..<18 {
            let depth=(Double(i)/18+offset).truncatingRemainder(dividingBy:1)*1.25
            tiles[i].path=line(street.point(lane:-1.5,depth:depth),street.point(lane:1.5,depth:depth))
        }
        let visible=run.visibleCoins, ids=Set(visible.map(\.id))
        for id in Array(coins.keys) where !ids.contains(id) {
            if let node=coins.removeValue(forKey:id) { node.removeFromParent();pool.append(node) }
        }
        for item in visible {
            let node:SKNode
            if let existing=coins[item.id] { node=existing }
            else { node=pool.popLast() ?? makeCoin();coins[item.id]=node;addChild(node) }
            if let sprite=node as? SKSpriteNode { sprite.texture=RunnerRoad.foodTexture(food(for:item.id).asset) }
            node.position=street.point(lane:Double(item.lane),depth:item.progress)
            let depth=pow(item.progress,2.1)
            let scale=(0.22+0.85*depth)*min(1.25,max(0.65,size.width/850))
            node.xScale=scale*(0.72+0.28*abs(cos(run.time*3+Double(item.id)*0.3)));node.yScale=scale
            node.zPosition=2+CGFloat(item.progress)*10;node.alpha=min(1,item.progress*8+0.15)
        }
    }
    private static var foodTextures:[String:SKTexture]=[:]
    private static let foods=BirdFood.allCases.filter { $0 != .envelope }
    static func foodTexture(_ name:String) -> SKTexture {
        if let t=foodTextures[name] { return t }
        let t=SKTexture(image:Art.image(name)); t.filteringMode = .linear; foodTextures[name]=t; return t
    }
    private func food(for id:Int) -> BirdFood { id % 5 == 4 ? .envelope : RunnerRoad.foods[abs(id) % RunnerRoad.foods.count] }
    private func makeCoin() -> SKNode {
        SKSpriteNode(texture:RunnerRoad.foodTexture(BirdFood.orange.asset), size:CGSize(width:46,height:46))
    }
}
