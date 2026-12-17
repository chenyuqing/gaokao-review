import SpriteKit
import QuestCore

/// All motion uses the simulation clock; tracking loss freezes the whole world.
final class BirdFlightScene: SKNode {
    private let sky = SKSpriteNode()
    private let sun = SKShapeNode()
    private let skyline = SKShapeNode()
    private let floor = SKShapeNode()
    private let clouds = (0..<8).map { _ in SKShapeNode() }
    private let stars = SKShapeNode()
    private let bird = SKSpriteNode()
    private let openBird = SKSpriteNode()
    private let bite = SKSpriteNode()
    private let trail = (0..<5).map { _ in SKShapeNode() }
    private let flash = SKShapeNode()
    private let hitWash = SKShapeNode()
    private let pickup = SKLabelNode(fontNamed: "AvenirNext-DemiBold")
    private let hitLabel = SKLabelNode(fontNamed: "AvenirNext-Bold")
    private let title = SKLabelNode(fontNamed: "AvenirNext-Medium")
    private var pipes: [Int: SKNode] = [:]
    private var foodNodes: [Int: SKSpriteNode] = [:]
    private var textures: [String: SKTexture] = [:]
    private var theme: BirdLevel?
    private let red = SKColor(red: 0.89, green: 0.18, blue: 0.24, alpha: 1)
    private let cream = SKColor(red: 1, green: 0.98, blue: 0.92, alpha: 1)

    override init() {
        super.init()
        sky.anchorPoint = .zero; sky.zPosition = 0; addChild(sky)
        func add(_ shape: SKShapeNode, z: CGFloat) { shape.strokeColor = .clear; shape.zPosition = z; addChild(shape) }
        add(sun,z:1); add(stars,z:1)
        for cloud in clouds { add(cloud,z:2) }
        add(skyline,z:3); add(floor,z:4)
        for dot in trail { add(dot,z:5); dot.fillColor = cream }
        add(flash,z:21); flash.strokeColor = cream; flash.lineWidth = 2; flash.fillColor = .clear
        bird.zPosition = 20; addChild(bird)
        openBird.zPosition = 20.1; addChild(openBird)
        bite.zPosition = 20.2; addChild(bite)
        add(hitWash,z:30); hitWash.fillColor = red
        for label in [title,pickup,hitLabel] { label.horizontalAlignmentMode = .center; label.zPosition = 32; addChild(label) }
        title.alpha = 0.6; hitLabel.fontColor = red
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }
    private func color(_ value: UInt32) -> SKColor {
        SKColor(red: CGFloat((value >> 16)&255)/255, green: CGFloat((value >> 8)&255)/255, blue: CGFloat(value&255)/255, alpha: 1)
    }
    private func texture(_ name: String) -> SKTexture {
        if let old = textures[name] { return old }
        let result = SKTexture(image: Art.image(name)); result.filteringMode = .linear; textures[name] = result; return result
    }
    private func rect(_ node: SKShapeNode, _ rect: CGRect, radius: CGFloat = 0) {
        node.path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    }
    private func oval(_ node: SKShapeNode, _ rect: CGRect) { node.path = CGPath(ellipseIn: rect, transform: nil) }
    private func updateTheme(_ level: BirdLevel) {
        guard theme != level else { return }; theme = level
        let colors = level.sky.reversed().map { color($0).cgColor } as CFArray
        if let context = CGContext(data:nil,width:8,height:512,bitsPerComponent:8,bytesPerRow:32,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue),
           let gradient = CGGradient(colorsSpace:CGColorSpaceCreateDeviceRGB(),colors:colors,locations:[0,0.55,1]) {
            context.drawLinearGradient(gradient,start:.zero,end:CGPoint(x:0,y:512),options:[])
            if let image = context.makeImage() { sky.texture = SKTexture(cgImage:image) }
        }
        sun.fillColor = level.index == 4 ? cream : color(level.index == 3 ? 0xECE5FF : 0xFFF4D0)
        skyline.fillColor = color(level.obstacleColor).withAlphaComponent(0.24)
        floor.fillColor = color(level.sky[2]).withAlphaComponent(0.32)
        title.fontColor = color(level.inkColor); pickup.fontColor = color(level.inkColor)
        stars.fillColor = cream.withAlphaComponent(0.75)
        for (i,cloud) in clouds.enumerated() { cloud.fillColor = cream.withAlphaComponent(level.index == 4 ? 0.08 : i < 6 ? 0.16 : 0.35) }
    }
    func draw(_ run: BirdFlight, size: CGSize, compactOverride: Bool? = nil) {
        guard size.width > 0, size.height > 0 else { return }
        updateTheme(run.level)
        #if os(macOS)
        let viewport = BirdViewport(width:size.width,height:size.height,compact:compactOverride ?? false)
        #else
        let viewport = BirdViewport(width:size.width,height:size.height,compact:compactOverride ?? true)
        #endif
        let w = size.width, h = size.height
        let bottom = CGFloat(viewport.bottom), fieldH = CGFloat(viewport.fieldHeight), fieldW = CGFloat(viewport.fieldWidth)
        let originX = (w-fieldW)/2
        func p(_ x: Double,_ y: Double) -> CGPoint { CGPoint(x:originX+CGFloat(x)*fieldW,y:bottom+CGFloat(y)*fieldH) }
        sky.size = size
        let sunSize = min(w,h)*0.16
        oval(sun,CGRect(x:w*0.76,y:h*0.69,width:sunSize,height:sunSize))
        if run.level.index >= 3 {
            let moon = CGMutablePath(), cx = w*0.81, cy = h*0.76, r = sunSize*0.4
            moon.move(to:CGPoint(x:cx,y:cy+r))
            moon.addCurve(to:CGPoint(x:cx,y:cy-r),control1:CGPoint(x:cx+r*1.35,y:cy+r*0.65),control2:CGPoint(x:cx+r*1.35,y:cy-r*0.65))
            moon.addCurve(to:CGPoint(x:cx,y:cy+r),control1:CGPoint(x:cx+r*0.4,y:cy-r*0.55),control2:CGPoint(x:cx+r*0.4,y:cy+r*0.55))
            moon.closeSubpath(); sun.path = moon; sun.alpha = 0.72
        } else { sun.alpha = 0.85 }
        let starPath = CGMutablePath()
        if run.level.index == 4 {
            for i in 0..<36 {
                let x = CGFloat((i*37+11)%97)/97*w, y = h*(0.38+CGFloat((i*19)%59)/100)
                let r:CGFloat = i%5 == 0 ? 1.7 : 0.8
                starPath.addEllipse(in:CGRect(x:x,y:y,width:r*2,height:r*2))
            }
        }
        stars.path = starPath
        for (i,cloud) in clouds.enumerated() {
            let raw = (Double(i)*0.17-run.time*(i<6 ? 0.004 : 0.009)).truncatingRemainder(dividingBy:1.5)
            let x = CGFloat(raw < -0.3 ? raw+1.5 : raw)*w
            let y = h*(0.23+CGFloat(i%4)*0.15), cw = w*(i<6 ? 0.2 : 0.13)
            let path = CGMutablePath()
            path.move(to:CGPoint(x:x,y:y))
            path.addCurve(to:CGPoint(x:x+cw*0.14,y:y+cw*0.24),control1:CGPoint(x:x-cw*0.05,y:y+cw*0.09),control2:CGPoint(x:x+cw*0.02,y:y+cw*0.25))
            path.addCurve(to:CGPoint(x:x+cw*0.53,y:y+cw*0.31),control1:CGPoint(x:x+cw*0.19,y:y+cw*0.50),control2:CGPoint(x:x+cw*0.49,y:y+cw*0.51))
            path.addCurve(to:CGPoint(x:x+cw*0.86,y:y+cw*0.19),control1:CGPoint(x:x+cw*0.69,y:y+cw*0.42),control2:CGPoint(x:x+cw*0.88,y:y+cw*0.34))
            path.addCurve(to:CGPoint(x:x+cw*0.93,y:y),control1:CGPoint(x:x+cw*1.1,y:y+cw*0.18),control2:CGPoint(x:x+cw*1.12,y:y))
            path.addLine(to:CGPoint(x:x,y:y));path.closeSubpath()
            cloud.path = path
        }
        let landscape = CGMutablePath()
        for i in 0..<16 {
            let raw = (Double(i)*0.085-run.time*0.006).truncatingRemainder(dividingBy:1.4)
            let x = CGFloat(raw < -0.1 ? raw+1.4 : raw)*w
            let bh = h*CGFloat(0.055+Double((i*7)%5)*0.012), bw = w*0.055
            switch run.level {
            case .giza:
                landscape.move(to:CGPoint(x:x,y:bottom));landscape.addLine(to:CGPoint(x:x+bw,y:bottom+bh));landscape.addLine(to:CGPoint(x:x+bw*2,y:bottom));landscape.closeSubpath()
            case .istanbul:
                landscape.move(to:CGPoint(x:x,y:bottom-18))
                landscape.addLine(to:CGPoint(x:x,y:bottom-18+bh))
                landscape.addCurve(to:CGPoint(x:x+bw,y:bottom-18+bh),control1:CGPoint(x:x,y:bottom-18+bh+bw*0.7),control2:CGPoint(x:x+bw,y:bottom-18+bh+bw*0.7))
                landscape.addLine(to:CGPoint(x:x+bw,y:bottom-18));landscape.closeSubpath()
                if i%3 == 0 { landscape.addRect(CGRect(x:x+bw+2,y:bottom-18,width:3,height:bh*1.6)) }
            case .athens:
                landscape.addRect(CGRect(x:x,y:bottom-18,width:bw,height:bh*0.15))
                landscape.addRect(CGRect(x:x,y:bottom-18+bh,width:bw,height:5))
                for c in 0..<3 { landscape.addRect(CGRect(x:x+CGFloat(c)*bw*0.4,y:bottom-18,width:bw*0.13,height:bh)) }
            case .london:
                landscape.addRect(CGRect(x:x,y:bottom-18,width:bw*0.5,height:bh))
                landscape.move(to:CGPoint(x:x-2,y:bottom-18+bh));landscape.addLine(to:CGPoint(x:x+bw*0.25,y:bottom+bh*1.22));landscape.addLine(to:CGPoint(x:x+bw*0.5+2,y:bottom-18+bh));landscape.closeSubpath()
            case .newyork:
                landscape.addRect(CGRect(x:x,y:bottom-18,width:bw,height:bh))
                if i%2 == 0 { landscape.addRect(CGRect(x:x+bw*0.3,y:bottom-18+bh,width:bw*0.4,height:bh*0.35)) }
            }
        }
        skyline.path = landscape; rect(floor,CGRect(x:0,y:0,width:w,height:bottom))
        let visible = Set(run.visibleGates.map(\.id))
        for id in Array(pipes.keys) where !visible.contains(id) { pipes.removeValue(forKey:id)?.removeFromParent() }
        for gate in run.visibleGates {
            let node: SKNode
            if let cached = pipes[gate.id] { node = cached }
            else { node = SKNode(); node.zPosition = 10; for _ in 0..<6 { node.addChild(SKShapeNode()) }; pipes[gate.id] = node; addChild(node) }
            let shapes = node.children.compactMap { $0 as? SKShapeNode }
            let x = p(run.x(of:gate),0).x, pw = CGFloat(run.gateWidth)*fieldW
            let lower = p(0,run.centerY(of:gate)-run.gapHeight/2).y, upper = p(0,run.centerY(of:gate)+run.gapHeight/2).y
            let bumped = run.outcomes[gate.id] == .bumped
            for shape in shapes { shape.fillColor = bumped ? red : color(run.level.obstacleColor); shape.strokeColor = cream.withAlphaComponent(0.6); shape.lineWidth = 1 }
            rect(shapes[0],CGRect(x:x-pw/2,y:bottom,width:pw,height:max(0,lower-bottom)),radius:5)
            rect(shapes[1],CGRect(x:x-pw/2,y:upper,width:pw,height:max(0,bottom+fieldH-upper)),radius:5)
            rect(shapes[2],CGRect(x:x-pw/2,y:lower-10,width:pw,height:10),radius:3)
            rect(shapes[3],CGRect(x:x-pw/2,y:upper,width:pw,height:10),radius:3)
            for j in [4,5] { shapes[j].strokeColor = .clear; shapes[j].fillColor = cream.withAlphaComponent(0.18) }
            rect(shapes[4],CGRect(x:x-pw*0.31,y:bottom+4,width:pw*0.15,height:max(0,lower-bottom-18)),radius:2)
            rect(shapes[5],CGRect(x:x-pw*0.31,y:upper+14,width:pw*0.15,height:max(0,bottom+fieldH-upper-18)),radius:2)
        }
        let visibleFood = Set(run.visibleFoods.map(\.id))
        for id in Array(foodNodes.keys) where !visibleFood.contains(id) { foodNodes.removeValue(forKey:id)?.removeFromParent() }
        for food in run.visibleFoods {
            let node: SKSpriteNode
            if let cached = foodNodes[food.id] { node = cached }
            else { node = SKSpriteNode(); node.zPosition = 14; foodNodes[food.id] = node; addChild(node) }
            node.texture = texture(food.kind.asset)
            let diameter = CGFloat(run.foodRadius)*fieldH*2
            node.size = CGSize(width:diameter,height:diameter); node.position = p(run.foodX(food),run.foodY(food))
            node.zRotation = CGFloat(run.foodTilt(food)); node.setScale(CGFloat(run.foodScale(food)))
        }
        let radius = CGFloat(run.birdHalfHeight)*fieldH
        bird.texture = texture(run.avatar.asset); bird.size = CGSize(width:radius*2,height:radius*2)
        bird.position = p(run.birdX,run.height)
        openBird.texture = texture(run.avatar.asset + "-open")
        openBird.size = bird.size; openBird.position = bird.position
        openBird.alpha = CGFloat(run.mouthOpening)
        let chewAge = run.foodTime.map { run.time - $0 } ?? 10
        bite.isHidden = chewAge >= 0.20 || run.failed
        if !bite.isHidden, let food = run.lastFood {
            bite.texture = texture(food.asset)
            let f = min(1,chewAge/0.20), eased = 1-pow(1-f,2)
            let from = p(run.pickupX,run.pickupY)
            let to = CGPoint(x:bird.position.x+radius*0.52,y:bird.position.y-radius*0.08)
            bite.position = CGPoint(x:from.x+(to.x-from.x)*eased,y:from.y+(to.y-from.y)*eased)
            let d = CGFloat(run.foodRadius)*fieldH*2*CGFloat(1-f*0.9)
            bite.size = CGSize(width:d,height:d);bite.alpha = CGFloat(1-f*0.65)
            bite.zRotation = CGFloat(f*0.5)
        }
        for (i,dot) in trail.enumerated() {
            let r = radius*CGFloat(0.15-Double(i)*0.02)
            oval(dot,CGRect(x:-r,y:-r,width:r*2,height:r*2));dot.position = p(run.birdX-Double(radius/fieldW)-0.025-Double(i)*0.025,run.height)
            dot.alpha = CGFloat(0.5-Double(i)*0.08)
        }
        let hitAge = run.collisionTime.map { run.time-$0 } ?? 100
        let foodAge = run.foodTime.map { run.time-$0 } ?? 100
        rect(hitWash,CGRect(origin:.zero,size:size));hitWash.alpha = hitAge < 0.65 ? CGFloat(0.18*(1-hitAge/0.65)) : 0
        bird.color = red; bird.colorBlendFactor = hitAge < 0.45 ? 0.5 : 0
        openBird.color = red; openBird.colorBlendFactor = bird.colorBlendFactor
        bird.alpha = hitAge < 0.7 ? 0.65+CGFloat(abs(sin(hitAge*22)))*0.35 : 1
        flash.isHidden = min(hitAge,foodAge)>0.65
        let age = min(hitAge,foodAge)
        oval(flash,CGRect(x:-radius*1.25,y:-radius*1.25,width:radius*2.5,height:radius*2.5))
        flash.position = bird.position; flash.strokeColor = hitAge<0.65 ? red : cream
        flash.alpha = CGFloat(max(0,1-age/0.65)); flash.setScale(CGFloat(1+min(1,age)))
        pickup.text = run.lastFood.map { "\($0.title) +\($0.points)" };pickup.fontSize = min(18,max(12,fieldH*0.045))
        pickup.position = CGPoint(x:bird.position.x,y:bird.position.y+radius+12+CGFloat(min(1,foodAge))*25)
        pickup.alpha = foodAge<1.0 && hitAge>0.8 ? CGFloat(1-foodAge) : 0
        hitLabel.text = run.failed ? "生命用完" : run.difficulty == .practice ? "撞到了 · 连击清零" : "生命 −1"
        hitLabel.fontSize = min(23,max(15,fieldH*0.06));hitLabel.position = CGPoint(x:w/2,y:bottom+fieldH*0.83)
        hitLabel.alpha = hitAge < 1 ? CGFloat(1-hitAge*0.5) : 0
        title.text = "\(run.level.city)  /  \(run.level.title)";title.fontSize = min(13,max(10,fieldH*0.03));title.position = CGPoint(x:w/2,y:bottom-20)
    }
}
