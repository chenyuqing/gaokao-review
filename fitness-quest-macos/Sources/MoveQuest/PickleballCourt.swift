import SpriteKit
import QuestCore

/// A three-target practice overlay on a perspective court. All motion is sampled
/// from the drill; no actions, wall clock, collision, or scoring live here.
final class PickleballCourt: SKNode {
    private let garden = SKShapeNode()
    private let apron = SKShapeNode()
    private let surface = SKShapeNode()
    private let kitchen = SKShapeNode()
    private let lines = SKShapeNode()
    private let planting = SKShapeNode()
    private let netShadow = SKShapeNode()
    private let net = SKShapeNode()
    private let mesh = SKShapeNode()
    private let tape = SKShapeNode()
    private let posts = SKShapeNode()
    private let targets = (0..<3).map { _ in SKShapeNode() }
    private let numbers = (0..<3).map { _ in SKLabelNode(fontNamed: "AvenirNext-DemiBold") }
    private let targetRing = SKShapeNode()
    private let countdownRing = SKShapeNode()
    private let bounceRing = SKShapeNode()
    private let ballShadow = SKShapeNode()
    private let ball = SKNode()
    private let ballBody = SKShapeNode(circleOfRadius: 1)
    private let perforations = SKShapeNode()
    private let glint = SKShapeNode()
    private let paddle = SKNode()
    private let paddleHandle = SKShapeNode()
    private let paddleFace = SKShapeNode()
    private let paddleInset = SKShapeNode()
    private let hitFlash = SKShapeNode()
    private var layoutSize = CGSize.zero
    private var previousRound: Int?
    private var previousSerial: Int?
    private var previousTime = 0.0
    private var hitTime: Double?
    private var returnLane = 0.0

    private let cream = SKColor(red: 0.99, green: 0.97, blue: 0.88, alpha: 1)
    private let lavender = SKColor(red: 0.53, green: 0.51, blue: 0.73, alpha: 1)
    private let sage = SKColor(red: 0.63, green: 0.74, blue: 0.63, alpha: 1)
    private let ink = SKColor(red: 0.25, green: 0.34, blue: 0.31, alpha: 1)
    private let yellow = SKColor(red: 0.97, green: 0.96, blue: 0.30, alpha: 1)

    override init() {
        super.init()
        install()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        install()
    }

    private func install() {
        func add(_ node: SKShapeNode, _ fill: SKColor, _ stroke: SKColor, _ z: CGFloat) {
            node.fillColor = fill; node.strokeColor = stroke; node.zPosition = z
            node.isAntialiased = true; addChild(node)
        }
        add(garden, cream, .clear, 0)
        add(planting, sage.withAlphaComponent(0.35), .clear, 0.1)
        add(apron, lavender.withAlphaComponent(0.27), .clear, 0.2)
        add(surface, sage, .clear, 0.3)
        add(kitchen, SKColor(red: 0.48, green: 0.65, blue: 0.57, alpha: 1), .clear, 0.4)
        add(lines, .clear, cream, 0.5)
        for (index, node) in targets.enumerated() {
            add(node, cream.withAlphaComponent(0.12), cream.withAlphaComponent(0.65), 1)
            let label = numbers[index]
            label.text = "\(index + 1)"; label.fontColor = cream
            label.verticalAlignmentMode = .center; label.horizontalAlignmentMode = .center
            label.zPosition = 1.1; addChild(label)
        }
        add(targetRing, .clear, yellow, 2)
        add(countdownRing, .clear, cream, 2.1)
        add(bounceRing, .clear, yellow, 2.2)
        add(netShadow, ink.withAlphaComponent(0.14), .clear, 3)
        add(net, ink.withAlphaComponent(0.18), .clear, 4)
        add(mesh, .clear, ink.withAlphaComponent(0.48), 4.1)
        add(posts, .clear, lavender, 4.2)
        add(tape, .clear, cream, 4.3)
        add(ballShadow, ink.withAlphaComponent(0.25), .clear, 5)
        paddle.zPosition = 25; addChild(paddle)
        paddleHandle.fillColor = ink; paddleHandle.strokeColor = cream
        paddleFace.fillColor = lavender; paddleFace.strokeColor = cream
        paddleInset.fillColor = sage; paddleInset.strokeColor = .clear
        for node in [paddleHandle, paddleFace, paddleInset] { paddle.addChild(node) }
        paddleFace.zPosition = 0.1; paddleInset.zPosition = 0.2
        ball.zPosition = 30; addChild(ball)
        ballBody.fillColor = yellow; ballBody.strokeColor = cream; ballBody.lineWidth = 0.12
        ball.addChild(ballBody)
        perforations.fillColor = ink.withAlphaComponent(0.65); perforations.strokeColor = .clear
        perforations.zPosition = 0.1; ball.addChild(perforations)
        let holes = CGMutablePath()
        for point in [CGPoint(x: -0.43, y: 0.28), CGPoint(x: 0.23, y: 0.46),
                      CGPoint(x: 0.48, y: -0.16), CGPoint(x: -0.12, y: -0.39),
                      CGPoint(x: -0.09, y: 0.05)] {
            holes.addEllipse(in: CGRect(x: point.x - 0.12, y: point.y - 0.15, width: 0.24, height: 0.30))
        }
        perforations.path = holes
        glint.fillColor = cream; glint.strokeColor = .clear; glint.zPosition = 0.2
        glint.path = CGPath(ellipseIn: CGRect(x: -0.60, y: 0.49, width: 0.28, height: 0.15), transform: nil)
        ball.addChild(glint)
        add(hitFlash, .clear, cream, 29)
    }

    /// Feet anchor for the parent's traveler (recommended height: 0.32 * height).
    /// Lanes are -1, 0, +1; fractional positions use exactly the same projection.
    func playerPoint(lane: Double, size: CGSize) -> CGPoint {
        project(lane: lane, depth: 1, size: size)
    }

    private func project(lane: Double, depth: Double, size: CGSize) -> CGPoint {
        let d = CGFloat(depth)
        let perspective = d / (1.8 - 0.8 * d)
        return CGPoint(x: size.width * (0.5 + CGFloat(lane) * (0.115 + 0.125 * perspective)),
                       y: size.height * (0.79 - 0.51 * perspective))
    }

    private func polygon(_ points: [CGPoint]) -> CGPath {
        let path = CGMutablePath()
        if let first = points.first {
            path.move(to: first)
            for point in points.dropFirst() { path.addLine(to: point) }
            path.closeSubpath()
        }
        return path
    }

    private func ellipse(_ node: SKShapeNode, width: CGFloat, height: CGFloat) {
        node.path = CGPath(ellipseIn: CGRect(x: -width / 2, y: -height / 2, width: width, height: height), transform: nil)
    }

    private func layout(_ size: CGSize) {
        layoutSize = size
        let w = size.width, h = size.height
        let unit = min(w, h)
        garden.path = CGPath(rect: CGRect(origin: .zero, size: size), transform: nil)
        let leaves = CGMutablePath()
        for side in [CGFloat(0.015), CGFloat(0.985)] {
            for index in 0..<7 {
                let y = h * (0.22 + CGFloat(index) * 0.105)
                leaves.addEllipse(in: CGRect(x: w * side - w * 0.065, y: y, width: w * 0.13, height: h * 0.08))
            }
        }
        planting.path = leaves
        func p(_ lane: Double, _ depth: Double) -> CGPoint { project(lane: lane, depth: depth, size: size) }
        apron.path = polygon([p(-1.85, -0.08), p(1.85, -0.08), p(1.85, 1.08), p(-1.85, 1.08)])
        surface.path = polygon([p(-1.5, 0), p(1.5, 0), p(1.5, 1), p(-1.5, 1)])
        // Kitchen extends seven feet either side of the middle of a 44-foot court.
        let farKitchen = 15.0 / 44, nearKitchen = 29.0 / 44
        kitchen.path = polygon([p(-1.5, farKitchen), p(1.5, farKitchen), p(1.5, nearKitchen), p(-1.5, nearKitchen)])
        let markings = CGMutablePath()
        markings.addPath(surface.path!)
        func line(_ path: CGMutablePath, _ a: CGPoint, _ b: CGPoint) { path.move(to: a); path.addLine(to: b) }
        for d in [farKitchen, nearKitchen] { line(markings, p(-1.5, d), p(1.5, d)) }
        line(markings, p(0, 0), p(0, farKitchen))
        line(markings, p(0, nearKitchen), p(0, 1))
        lines.path = markings; lines.lineWidth = max(1.5, unit * 0.004)
        for index in 0..<3 {
            let point = playerPoint(lane: Double(index - 1), size: size)
            targets[index].position = point
            ellipse(targets[index], width: w * 0.12, height: h * 0.035)
            targets[index].lineWidth = max(1, unit * 0.002)
            numbers[index].position = CGPoint(x: point.x, y: point.y - h * 0.045)
            numbers[index].fontSize = max(10, unit * 0.026)
        }
        ellipse(targetRing, width: w * 0.145, height: h * 0.047)
        ellipse(countdownRing, width: w * 0.145, height: h * 0.047)
        ellipse(bounceRing, width: w * 0.065, height: h * 0.018)
        ellipse(ballShadow, width: unit * 0.038, height: unit * 0.012)
        ellipse(hitFlash, width: unit * 0.06, height: unit * 0.06)
        targetRing.lineWidth = max(2, unit * 0.006)
        targetRing.glowWidth = unit * 0.004
        countdownRing.lineWidth = max(1.5, unit * 0.003)
        bounceRing.lineWidth = max(1, unit * 0.003)
        hitFlash.lineWidth = max(1, unit * 0.003)
        let left = p(-1.62, 0.5), right = p(1.62, 0.5)
        let netHeight = h * 0.055
        func top(_ t: CGFloat) -> CGPoint {
            CGPoint(x: left.x + (right.x - left.x) * t,
                    y: left.y + netHeight * (1 - 0.12 * sin(t * .pi)))
        }
        let outline = CGMutablePath()
        outline.move(to: left); outline.addLine(to: right); outline.addLine(to: top(1))
        for i in stride(from: 19, through: 0, by: -1) { outline.addLine(to: top(CGFloat(i) / 20)) }
        outline.closeSubpath(); net.path = outline
        netShadow.path = polygon([left, right, CGPoint(x: right.x + h * 0.02, y: right.y - h * 0.025),
                                  CGPoint(x: left.x + h * 0.02, y: left.y - h * 0.025)])
        let weave = CGMutablePath(), band = CGMutablePath(), poles = CGMutablePath()
        for i in 0...28 {
            let t = CGFloat(i) / 28
            line(weave, CGPoint(x: top(t).x, y: left.y), top(t))
        }
        for row in 1...4 {
            for i in 0...20 {
                let t = CGFloat(i) / 20, edge = top(t)
                let point = CGPoint(x: edge.x, y: left.y + (edge.y - left.y) * CGFloat(row) / 5)
                if i == 0 { weave.move(to: point) } else { weave.addLine(to: point) }
            }
        }
        for i in 0...20 {
            if i == 0 { band.move(to: top(0)) } else { band.addLine(to: top(CGFloat(i) / 20)) }
        }
        for t in [CGFloat(0), CGFloat(1)] {
            line(poles, CGPoint(x: top(t).x, y: left.y - h * 0.009), CGPoint(x: top(t).x, y: top(t).y + h * 0.008))
        }
        mesh.path = weave; mesh.lineWidth = max(0.6, unit * 0.0012)
        tape.path = band; tape.lineWidth = max(2, unit * 0.005)
        posts.path = poles; posts.lineWidth = max(3, unit * 0.008)
        paddleHandle.path = CGPath(roundedRect: CGRect(x: -h * 0.006, y: -h * 0.01, width: h * 0.012, height: h * 0.042),
                                   cornerWidth: h * 0.004, cornerHeight: h * 0.004, transform: nil)
        paddleFace.path = CGPath(roundedRect: CGRect(x: -h * 0.026, y: h * 0.025, width: h * 0.052, height: h * 0.065),
                                 cornerWidth: h * 0.018, cornerHeight: h * 0.018, transform: nil)
        paddleInset.path = CGPath(roundedRect: CGRect(x: -h * 0.017, y: h * 0.039, width: h * 0.034, height: h * 0.039),
                                  cornerWidth: h * 0.011, cornerHeight: h * 0.011, transform: nil)
        paddleFace.lineWidth = max(1.5, unit * 0.004); paddleHandle.lineWidth = max(1, unit * 0.002)
    }

    func draw(_ drill: PickleballDrill, size: CGSize, round: Int, playing: Bool) {
        guard size.width.isFinite, size.height.isFinite, size.width > 0, size.height > 0 else { return }
        if layoutSize != size { layout(size) }
        let reset = previousRound != round || drill.time < previousTime || drill.eventSerial < (previousSerial ?? 0)
        if reset { hitTime = nil; returnLane = drill.lanePosition }
        if !reset, let serial = previousSerial, serial != drill.eventSerial, drill.lastHit {
            hitTime = drill.time
            returnLane = drill.lanePosition
        }
        previousRound = round; previousSerial = drill.eventSerial; previousTime = drill.time
        let h = size.height, unit = min(size.width, h)
        let lane = Double(drill.targetLane)
        let feet = playerPoint(lane: drill.lanePosition, size: size)
        let target = playerPoint(lane: lane, size: size)
        let progress = min(1, max(0, drill.ballProgress))
        let returning = drill.returnProgress != nil
        let active = drill.isBallVisible
        targetRing.position = target; countdownRing.position = target
        targetRing.isHidden = !active; countdownRing.isHidden = !active
        targetRing.strokeColor = drill.isHitWindow ? yellow : cream
        targetRing.alpha = drill.isHitWindow ? 1 : 0.7
        targetRing.setScale(drill.isHitWindow ? 1.08 : 1)
        countdownRing.setScale(CGFloat(1 + (1 - progress) * 0.8))
        countdownRing.alpha = playing ? 0.85 : 0.45
        for index in 0..<3 {
            targets[index].isHidden = drill.style == .stationary && index != 1
            numbers[index].isHidden = drill.style == .stationary
            let selected = active && index - 1 == drill.targetLane
            targets[index].fillColor = selected ? yellow.withAlphaComponent(0.24) : cream.withAlphaComponent(0.12)
            numbers[index].fontColor = selected ? ink : cream
        }

        // Bounce is positional, not a timed effect: it freezes precisely on pause.
        let bounceAmount = max(0, 1 - abs(progress - 0.62) / 0.075)
        bounceRing.isHidden = !active || bounceAmount == 0
        bounceRing.position = project(lane: lane, depth: 0.10 + 0.90 * 0.62, size: size)
        bounceRing.alpha = CGFloat(bounceAmount)
        bounceRing.setScale(CGFloat(1 + (1 - bounceAmount) * 1.4))

        let age = hitTime.map { max(0, drill.time - $0) } ?? 10
        let swingAge = drill.lastSwingTime.map { max(0, drill.time - $0) } ?? 10
        let swing = swingAge < 0.34 ? sin(swingAge / 0.34 * .pi) : 0
        paddle.position = CGPoint(x: feet.x + h * 0.033, y: feet.y + h * 0.105)
        paddle.zRotation = CGFloat(-0.45 + swing * 1.35)
        hitFlash.isHidden = age >= 0.22 || drill.finished
        hitFlash.position = CGPoint(x: feet.x, y: feet.y + h * 0.16)
        hitFlash.alpha = CGFloat(max(0, 1 - age / 0.22))
        hitFlash.setScale(CGFloat(1 + min(age / 0.22, 1) * 2))

        ball.isHidden = !drill.isBallVisible && !returning; ballShadow.isHidden = ball.isHidden
        var depth: Double
        var flightLane: Double
        var elevation: Double
        if let value = drill.returnProgress {
            let t = min(1, max(0, value))
            let hitProgress = drill.hitBallProgress ?? 0.97
            let startDepth = 0.10 + 0.90 * hitProgress
            let afterBounce = (hitProgress - 0.62) / 0.38
            let startElevation = 0.16 * afterBounce + 0.07 * sin(.pi * afterBounce)
            depth = startDepth * (1 - t) + 0.06 * t
            flightLane = lane * (1 - t) - lane * 0.45 * t
            elevation = startElevation * (1 - t) + 0.035 * t + 0.23 * sin(.pi * t)
        } else {
            depth = 0.10 + 0.90 * progress
            flightLane = lane
            if progress <= 0.62 {
                let t = progress / 0.62
                elevation = 0.10 * (1 - t) + 0.18 * sin(.pi * t)
            } else {
                let t = (progress - 0.62) / 0.38
                elevation = 0.16 * t + 0.07 * sin(.pi * t)
            }
        }
        let ground = project(lane: flightLane, depth: depth, size: size)
        let radius = unit * CGFloat(0.008 + 0.010 * depth)
        ball.position = CGPoint(x: ground.x, y: ground.y + CGFloat(elevation) * h + radius)
        ball.setScale(radius)
        ball.zRotation = CGFloat(returning ? -(drill.returnProgress ?? 0) * 7 : progress * 5)
        ballShadow.position = ground
        ballShadow.setScale(CGFloat((0.55 + depth * 0.45) * (1 + elevation * 2)))
        ballShadow.alpha = CGFloat(max(0.25, 1 - elevation * 2.5))
    }
}
